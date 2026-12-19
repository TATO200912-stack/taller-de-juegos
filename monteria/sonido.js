/* Montería · sonido.js — agente «Sonido» (equipo Claude 1)
   Todo sintetizado con WebAudio (sin archivos). Script clásico, sin import.
   API: window.MonteriaSonido
     init(audioContext|null)        prepara el audio (crea su AudioContext si no recibe uno)
     iniciar(st)                    lo llama el juego una vez: init + ambiente
     actualizar(dt, st)             cada fotograma: pasos del jugador y rehala lejana durante la suelta
     ambiente(hora)                 monte mediterráneo (viento, pájaros, grillos, chicharras). hora 0-24
     ladra(dist, tipo) / ladrido    ladra de rehala: tipo 0 podenco (agudo), 1 mastín (grave), 2 sabueso
     latido(dist)                   rehala latiendo en persecución
     disparo(dist)                  rifle con eco en la sierra
     gruñido(dist, chillido) / grunido
     caracola()                     toque de caracola (suelta / fin)
     pasos(superficie)              'tierra' | 'hojas' | 'piedra' | 'hierba' | 'agua'
     volumen(v 0..1), silencio(bool)
   FAUNA (se puede llamar en cada fotograma con el estado actual: cada animal lleva su propio ritmo)
     animal(tipo, accion, {id, pos, grande})
        'jabali': hozar, bufido, colmillos (castañeteo, antes de embestir), carrera, chillido (herido), agarrado, resuello
        'venado': berrido (agarre), alarma, carrera, herido, resuello
     perro(accion, {id, pos, res, raza})
        rastro, persecucion (se acelera según res = metros hasta la res), parado, morder, gemido, jadeo
        raza opcional: 0 podenco, 1 mastín, 2 sabueso; sin ella sale del id. Mismo id = misma voz.
     pos: {x,z} o Vector3 (si es el del modelo, la voz lo sigue). grande: navajero / venado grande, más grave.
     relieve(fn)                    fn(x,z) = altura del suelo; las lomas tapan el sonido. También vale st.altura
     berrido(dist)                  berrido suelto, sin posición
     La escucha (posición y giro) sale de actualizar(dt, st).
   Si no hay AudioContext, todas las funciones existen y no hacen nada (nunca lanzan errores). */
(function () {
  'use strict';
  var W = window;
  var S = {
    ctx: null, master: null, sfx: null, amb: null, convIn: null,
    white: null, brown: null, vol: 0.85, mudo: false, voces: 0,
    ambOn: false, hora: 9, ambN: null, fase: 'espera',
    px: null, pz: null, paso: 0, rehalaT: 4, avisado: false
  };
  var R = Math.random;
  function rr(a, b) { return a + R() * (b - a); }
  function ri(a, b) { return Math.floor(rr(a, b + 1)); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function num(v, d) { v = +v; return isFinite(v) ? v : d; }

  // ---------- montaje ----------
  function crearCtx() {
    var C = W.AudioContext || W.webkitAudioContext;
    if (!C) return null;
    try { return new C(); } catch (e) { return null; }
  }
  function esCtx(a) { return a && typeof a.createGain === 'function' && typeof a.createOscillator === 'function'; }

  function ruido(sec, marron) {
    var c = S.ctx, sr = c.sampleRate, F = Math.floor(sr * 0.08), n = Math.floor(sr * sec);
    var tmp = new Float32Array(n + F), last = 0, i;
    for (i = 0; i < n + F; i++) {
      var w = R() * 2 - 1;
      if (marron) { last = (last + 0.02 * w) / 1.02; tmp[i] = last * 3.5; } else tmp[i] = w;
    }
    // fundido cruzado para que el bucle no haga clic
    for (i = 0; i < F; i++) { var k = i / F; tmp[i] = tmp[i] * k + tmp[n + i] * (1 - k); }
    var b = c.createBuffer(1, n, sr); b.getChannelData(0).set(tmp.subarray(0, n));
    return b;
  }
  // respuesta al impulso: cola difusa + ecos discretos de las laderas de la sierra
  function impulso(sec) {
    var c = S.ctx, sr = c.sampleRate, n = Math.floor(sr * sec), b = c.createBuffer(2, n, sr);
    var ecos = [[0.11, 0.45], [0.34, 0.5], [0.71, 0.38], [1.18, 0.26], [1.85, 0.15], [2.6, 0.08]];
    for (var ch = 0; ch < 2; ch++) {
      var d = b.getChannelData(ch), off = ch * 0.017;
      for (var i = 0; i < n; i++) {
        var t = i / sr, e = 0.5 * Math.exp(-t * 3.4);
        for (var j = 0; j < ecos.length; j++) {
          var x = (t - ecos[j][0] - off * (j + 1)) / 0.05;
          if (x > -3 && x < 4) e += ecos[j][1] * (x < 0 ? Math.exp(-x * x * 2) : Math.exp(-x));
        }
        d[i] = (R() * 2 - 1) * e * (t < 0.003 ? t / 0.003 : 1);
      }
    }
    return b;
  }

  function curvaLimite() {
    var n = 8193, k = new Float32Array(n);
    for (var i = 0; i < n; i++) {
      var x = (i / (n - 1) * 2 - 1) * 4, a = Math.abs(x);
      k[i] = a <= 0.6 ? x : (x < 0 ? -1 : 1) * (0.6 + 0.28 * Math.tanh((a - 0.6) / 0.28));
    }
    return k;
  }
  function init(ac) {
    if (S.ctx) return true;
    var c = esCtx(ac) ? ac : crearCtx();
    if (!c) return false;
    try {
      S.ctx = c;
      S.master = gain(S.mudo ? 0 : S.vol); S.master.connect(c.destination);
      // mezcla → limitador suave (recto hasta 0,6 y nunca pasa de 0,88) → volumen
      S.mezcla = gain(1);
      var pre = gain(0.25), lim = c.createWaveShaper(); lim.curve = curvaLimite();
      S.mezcla.connect(pre); pre.connect(lim); lim.connect(S.master);
      // los animales pasan antes por un compresor: con la rehala entera no se comen lo demás
      var com = c.createDynamicsCompressor(), post = gain(0.5);
      com.threshold.value = -16; com.knee.value = 10; com.ratio.value = 4; com.attack.value = 0.004; com.release.value = 0.18;
      S.ani = gain(1); S.ani.connect(com); com.connect(post); post.connect(S.mezcla);
      S.sfx = gain(1); S.sfx.connect(S.mezcla);
      S.amb = gain(0.55); S.amb.connect(S.mezcla);
      S.white = ruido(3, false);
      S.brown = ruido(5, true);
      S.convIn = gain(1);
      if (typeof c.createConvolver === 'function') {
        var conv = c.createConvolver(); conv.buffer = impulso(3.4);
        var lp = filt('lowpass', 3200, 0.5), cg = gain(0.55);
        S.convIn.connect(conv); conv.connect(lp); lp.connect(cg); cg.connect(S.mezcla);
      }
      gesto();
      return true;
    } catch (e) {
      S.ctx = null; aviso(e); return false;
    }
  }
  function gesto() {
    if (!W.document || !W.document.addEventListener) return;
    var f = function () { reanudar(); };
    ['pointerdown', 'keydown', 'touchstart', 'mousedown'].forEach(function (ev) {
      W.document.addEventListener(ev, f, true);
    });
  }
  function reanudar() {
    try {
      if (S.ctx && S.ctx.state === 'suspended') { var p = S.ctx.resume(); if (p && p.catch) p.catch(function () {}); }
    } catch (e) {}
  }
  function listo() { if (!S.ctx) init(null); if (!S.ctx) return false; reanudar(); return true; }
  function suena() { return S.ctx && S.ctx.state === 'running'; }
  function aviso(e) { if (!S.avisado && W.console) { S.avisado = true; console.warn('MonteriaSonido:', e && e.message ? e.message : e); } }

  // ---------- piezas ----------
  function gain(v) { var g = S.ctx.createGain(); g.gain.value = v; return g; }
  function filt(type, f, q) { var b = S.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q != null) b.Q.value = q; return b; }
  function osc(type, f) { var o = S.ctx.createOscillator(); o.type = type; o.frequency.value = f; return o; }
  function pan(v) {
    if (typeof S.ctx.createStereoPanner === 'function') { var p = S.ctx.createStereoPanner(); p.pan.value = clamp(v, -1, 1); return p; }
    return gain(1);
  }
  function ahora() { return S.ctx.currentTime + 0.02; }
  function toca(o, t, d) { o.start(t); o.stop(t + d + 0.05); }
  function ruidoEn(t, d, buf) {
    var s = S.ctx.createBufferSource(); s.buffer = buf || S.white;
    var max = s.buffer.duration - d - 0.05;
    s.start(t, max > 0 ? R() * max : 0); s.stop(t + d + 0.05); return s;
  }
  // envolvente ataque-mantener-caída (exponencial)
  function env(p, t, a, h, r, v) {
    v = Math.max(v, 0.0002);
    p.setValueAtTime(0.0001, t); p.exponentialRampToValueAtTime(v, t + a);
    p.setValueAtTime(v, t + a + h); p.exponentialRampToValueAtTime(0.0001, t + a + h + r);
  }
  // límite de voces simultáneas (la rehala entera ladrando no debe saturar)
  function hueco(sec) {
    if (S.voces > 70) return false;
    S.voces++; setTimeout(function () { S.voces--; }, sec * 1000 + 150); return true;
  }
  // cadena por distancia: atenuación + filtro de aire + envío al eco de la sierra
  function voz(dist, o) {
    o = o || {};
    dist = Math.max(0, num(dist, 0));
    var amp = o.amp || 1, k = o.k || 25;
    var inp = gain(1);
    var lp = filt('lowpass', clamp(17000 * Math.exp(-dist / 55), 280, 17000), 0.5);
    var dry = gain(amp / (1 + dist / k));
    var wet = gain(amp * (o.wet == null ? 0.25 : o.wet) * (0.4 + Math.min(1, dist / 150)) / (1 + dist / (k * 3)));
    var p = pan(o.pan != null ? o.pan : rr(-0.55, 0.55));
    inp.connect(lp); lp.connect(dry); dry.connect(p); p.connect(o.bus || S.sfx);
    lp.connect(wet); wet.connect(S.convIn);
    return inp;
  }

  // ---------- perros ----------
  var RAZAS = [
    { n: 'podenco', f: [680, 900], d: [0.07, 0.12], fo: [1500, 3000], q: 5, amp: 0.9, rough: 0.15, num: [1, 3], gap: 0.12 },
    { n: 'mastin', f: [140, 200], d: [0.2, 0.3], fo: [450, 1050], q: 2.5, amp: 1.25, rough: 0.45, num: [1, 2], gap: 0.4 },
    { n: 'sabueso', f: [350, 470], d: [0.13, 0.2], fo: [850, 2000], q: 3.5, amp: 1, rough: 0.25, num: [1, 2], gap: 0.22 }
  ];
  function contorno(p, t, f0, d, aullido) {
    p.setValueAtTime(f0 * 0.8, t);
    p.linearRampToValueAtTime(f0 * 1.12, t + d * 0.22);
    if (aullido) { p.linearRampToValueAtTime(f0 * 1.25, t + d * 0.45); p.exponentialRampToValueAtTime(f0 * 0.72, t + d); }
    else p.exponentialRampToValueAtTime(f0 * 0.62, t + d);
  }
  function unLadrido(t, dest, r, amp, aullido) {
    var f0 = rr(r.f[0], r.f[1]), d = rr(r.d[0], r.d[1]) * (aullido ? 4 : 1);
    var o = osc('sawtooth', f0), o2 = osc(r.n === 'mastin' ? 'square' : 'triangle', f0);
    contorno(o.frequency, t, f0, d, aullido); contorno(o2.frequency, t, f0 * 1.007, d, aullido);
    var sum = gain(1), o2g = gain(r.n === 'mastin' ? 0.35 : 0.5);
    o.connect(sum); o2.connect(o2g); o2g.connect(sum);
    // aspereza de garganta
    var rg = gain(1 - r.rough), lfo = osc('sine', rr(24, 46)), lg = gain(r.rough);
    lfo.connect(lg); lg.connect(rg.gain); sum.connect(rg);
    // formantes de la boca
    var b1 = filt('bandpass', r.fo[0] * rr(0.9, 1.1), r.q), b2 = filt('bandpass', r.fo[1] * rr(0.9, 1.1), r.q), body = filt('lowpass', f0 * 4, 0.7);
    var g1 = gain(2.4), g2 = gain(1.4), gb = gain(0.5), e = gain(0.0001);
    rg.connect(b1); rg.connect(b2); rg.connect(body);
    b1.connect(g1); b2.connect(g2); body.connect(gb); g1.connect(e); g2.connect(e); gb.connect(e);
    env(e.gain, t, 0.008, d * 0.25, d * 0.75, 0.32 * amp * r.amp);
    e.connect(dest);
    // aliento
    var ns = ruidoEn(t, d * 0.6), nb = filt('bandpass', r.fo[0] * 1.3, 1.2), ng = gain(0.0001);
    env(ng.gain, t, 0.005, 0.01, d * 0.45, 0.22 * amp);
    ns.connect(nb); nb.connect(ng); ng.connect(dest);
    toca(o, t, d); toca(o2, t, d); toca(lfo, t, d);
  }
  function ladra(dist, tipo) {
    if (!listo()) return;
    dist = Math.max(0, num(dist, 30)); if (dist > 330) return;
    tipo = (tipo == null || !isFinite(+tipo)) ? ri(0, 2) : Math.abs(Math.floor(+tipo)) % 3;
    var r = RAZAS[tipo], n = ri(r.num[0], r.num[1]);
    if (!hueco(n * 0.45)) return;
    var dest = voz(dist, { k: 22, wet: 0.3 }), t = ahora(), tt = t;
    for (var k = 0; k < n; k++) {
      unLadrido(tt, dest, r, rr(0.8, 1), tipo === 2 && k === n - 1 && R() < 0.3);
      tt += r.gap * rr(0.85, 1.2);
    }
  }
  function latido(dist) {
    if (!listo()) return;
    dist = Math.max(0, num(dist, 80)); if (dist > 450) return;
    if (!hueco(3)) return;
    var t = ahora(), dur = rr(2, 3), i, dest = voz(dist, { k: 25, wet: 0.35 });
    // el perro de cabeza: «ay-ay-ay» rítmico de podenco en el rastro
    var ritmo = rr(0.2, 0.28), n = ri(5, 9);
    for (i = 0; i < n; i++) unLadrido(t + i * ritmo * rr(0.9, 1.1), dest, RAZAS[0], rr(0.75, 1), false);
    // el resto de la rehala, desordenada
    var m = ri(5, 10);
    for (i = 0; i < m; i++) {
      var x = R(), tp = x < 0.55 ? 0 : x < 0.82 ? 2 : 1;
      var d2 = dist * rr(0.85, 1.25), dd = voz(d2, { k: 25, wet: 0.35 });
      unLadrido(t + R() * dur, dd, RAZAS[tp], rr(0.6, 1), tp === 2 && R() < 0.25);
    }
  }

  // ---------- disparo ----------
  function disparo(dist) {
    if (!listo()) return;
    dist = Math.max(0, num(dist, 0)); if (dist > 1000) return;
    if (!hueco(4)) return;
    var t = ahora() + Math.min(0.6, dist / 343);           // el sonido tarda en llegar
    var dest = voz(dist, { k: 70, wet: 1.5, amp: 1.2, pan: rr(-0.3, 0.3) });
    // chasquido supersónico (solo se oye cerca)
    var cs = ruidoEn(t, 0.04), ch = filt('highpass', 1800, 0.7), cg = gain(0.0001);
    env(cg.gain, t, 0.001, 0.004, 0.03, 0.9 * Math.exp(-dist / 40));
    cs.connect(ch); ch.connect(cg); cg.connect(dest);
    // estampido
    var bs = ruidoEn(t, 0.6), bl = filt('lowpass', 2600, 0.8), bg = gain(0.0001);
    bl.frequency.setValueAtTime(2600, t); bl.frequency.exponentialRampToValueAtTime(260, t + 0.35);
    env(bg.gain, t, 0.002, 0.02, 0.4, 0.85);
    bs.connect(bl); bl.connect(bg); bg.connect(dest);
    // golpe grave en el pecho
    var th = osc('sine', 90), tg = gain(0.0001);
    th.frequency.setValueAtTime(95, t); th.frequency.exponentialRampToValueAtTime(36, t + 0.28);
    env(tg.gain, t, 0.002, 0.01, 0.32, 0.9);
    th.connect(tg); tg.connect(dest); toca(th, t, 0.4);
    // retumbo que rueda por los barrancos
    var rs = ruidoEn(t + 0.12, 2.2, S.brown), rl = filt('lowpass', 420, 0.6), rgn = gain(0.0001);
    rgn.gain.setValueAtTime(0.0001, t + 0.12); rgn.gain.exponentialRampToValueAtTime(0.18 / (1 + dist / 300), t + 0.4);
    rgn.gain.exponentialRampToValueAtTime(0.0001, t + 2.3);
    rs.connect(rl); rl.connect(rgn); rgn.connect(S.convIn); rgn.connect(S.sfx);
  }

  // ---------- jabalí ----------
  function grunido(dist, chillido) {
    if (!listo()) return;
    dist = Math.max(0, num(dist, 20)); if (dist > 190) return;
    if (!hueco(1.5)) return;
    var dest = voz(dist, { k: 15, wet: 0.2 }), t = ahora(), n = ri(2, 4), tt = t;
    for (var k = 0; k < n; k++) {
      var d = rr(0.1, 0.19), f = rr(72, 105);
      var o = osc('sawtooth', f); o.frequency.setValueAtTime(f, tt); o.frequency.exponentialRampToValueAtTime(f * 0.68, tt + d);
      var rg = gain(0.3), lfo = osc('square', rr(22, 32)), lg = gain(0.7);
      lfo.connect(lg); lg.connect(rg.gain); o.connect(rg);
      var lp = filt('lowpass', 650, 1.5), e = gain(0.0001);
      rg.connect(lp); lp.connect(e); env(e.gain, tt, 0.012, d * 0.3, d * 0.7, 0.6);
      e.connect(dest);
      var ns = ruidoEn(tt, d), nb = filt('bandpass', 340, 2), ng = gain(0.0001);
      env(ng.gain, tt, 0.01, d * 0.3, d * 0.7, 0.25);
      ns.connect(nb); nb.connect(ng); ng.connect(dest);
      toca(o, tt, d); toca(lfo, tt, d);
      tt += d + rr(0.05, 0.12);
    }
    if (chillido || R() < 0.2) {          // chillido del cochino agarrado
      var sd = rr(0.35, 0.55), so = osc('sawtooth', 1100), vib = osc('sine', 9), vg = gain(60);
      so.frequency.setValueAtTime(1050, tt); so.frequency.linearRampToValueAtTime(1500, tt + sd * 0.3);
      so.frequency.linearRampToValueAtTime(900, tt + sd);
      vib.connect(vg); vg.connect(so.frequency);
      var sb = filt('bandpass', 1600, 2), se = gain(0.0001);
      so.connect(sb); sb.connect(se); env(se.gain, tt, 0.03, sd * 0.5, sd * 0.5, 0.5); se.connect(dest);
      toca(so, tt, sd); toca(vib, tt, sd);
    }
  }

  // ---------- fauna con posición: jabalíes, venados y perros ----------
  // Cada voz se coloca respecto a la cámara (izquierda/derecha, delante/detrás), se atenúa y apaga con la
  // distancia y el relieve, y compite por un tope de voces según su prioridad y cercanía.
  var TOPE = 22;
  var F = { voces: [], oido: { x: 0, y: null, z: 0, rx: 1, rz: 0 }, ritmo: {}, altura: null, usaPerros: false };

  function ponOido(st) {
    var o = F.oido, x = +st.x, z = +st.z, yaw = num(st.yaw, 0);
    if (isFinite(x) && isFinite(z)) { o.x = x; o.z = z; }
    if (typeof st.altura === 'function') F.altura = st.altura;
    o.rx = Math.cos(yaw); o.rz = -Math.sin(yaw); o.y = null;
    var m = st.camera && st.camera.matrixWorld && st.camera.matrixWorld.elements;
    if (m) {                                // eje «derecha» real de la cámara
      var l = Math.hypot(m[0], m[2]);
      if (st.yaw == null && l > 0.01) { o.rx = m[0] / l; o.rz = m[2] / l; }
      if (st.camera.position) o.y = num(st.camera.position.y, null);
    }
  }
  function xz(pos) {
    if (!pos) return null;
    var x = Array.isArray(pos) ? +pos[0] : +pos.x, z = Array.isArray(pos) ? +pos[pos.length - 1] : +pos.z;
    return isFinite(x) && isFinite(z) ? [x, z] : null;
  }
  // cuánto tapa el monte la línea entre el oído y el animal: 0 nada, 1 del todo
  function tapado(x, z, d) {
    if (!F.altura || d < 12) return 0;
    var o = F.oido, y0 = o.y == null ? F.altura(o.x, o.z) + 1.65 : o.y, y1 = F.altura(x, z) + 0.7, peor = 0;
    for (var i = 1; i < 8; i++) {
      var k = i / 8, ex = F.altura(o.x + (x - o.x) * k, o.z + (z - o.z) * k) - (y0 + (y1 - y0) * k);
      if (ex > peor) peor = ex;
    }
    return isFinite(peor) ? clamp(peor / 6, 0, 1) : 0;
  }
  function punto(pos, dist) {
    var p = xz(pos), o = F.oido;
    if (!p) return { d: Math.max(0, num(dist, 25)), pan: rr(-0.5, 0.5), detras: 0, x: null };
    var dx = p[0] - o.x, dz = p[1] - o.z, d = Math.hypot(dx, dz), n = Math.max(d, 0.001);
    var lado = (dx * o.rx + dz * o.rz) / n, frente = (dx * o.rz - dz * o.rx) / n;
    // muy cerca, la dirección se suaviza para que no salte de un oído a otro
    return { d: d, pan: lado * 0.9 * Math.min(1, d / 3), detras: Math.max(0, -frente), x: p[0], z: p[1] };
  }
  function nivel(p, v) { return v.amp / (1 + p.d / v.k) * (1 - 0.55 * v.tapa) * (1 - 0.18 * p.detras); }
  function corte(p, v) { return clamp(17000 * Math.exp(-p.d / 70) * (1 - 0.75 * v.tapa) * (1 - 0.45 * p.detras), 320, 17000); }

  function cortar(v, t) {
    if (v.fin <= t) return;
    v.out.gain.setTargetAtTime(0, t, 0.012); v.fin = t + 0.07;
  }
  function limpiar() {
    var t = S.ctx.currentTime;
    F.voces = F.voces.filter(function (v) {
      if (v.suelta + 0.3 > t) return true;
      try { v.pan.disconnect(); v.wet.disconnect(); } catch (e) {}
      return false;
    });
  }
  // abre una voz; devuelve el nodo donde tocar, o null si está lejos o hay otras más importantes
  function abrir(id, o, t, dur, a) {
    var p = punto(o.pos, o.dist);
    if (p.d > a.max) return null;
    limpiar();
    var v = { id: id, ini: t, fin: t + dur, suelta: t + dur, amp: a.amp, k: a.k, pos: o.pos, tapa: p.x == null ? 0 : tapado(p.x, p.z, p.d) };
    v.punt = a.pri + 5 / (1 + p.d / 25);
    var vivas = F.voces.filter(function (w) { return w.ini < v.fin && w.fin > t; });
    // cada animal tiene una sola garganta
    if (id != null) vivas = vivas.filter(function (w) { if (w.id !== id) return true; cortar(w, t); return false; });
    if (vivas.length >= TOPE) {
      vivas.sort(function (x, y) { return x.punt - y.punt; });
      if (vivas[0].punt >= v.punt) return null;
      for (var i = 0; i <= vivas.length - TOPE; i++) cortar(vivas[i], t);
    }
    var inp = gain(1), n = nivel(p, v);
    v.lp = filt('lowpass', corte(p, v), 0.5); v.out = gain(1); v.dry = gain(n);
    v.wet = gain(n * a.wet * (0.35 + Math.min(1.4, p.d / 110)));
    v.pan = pan(p.pan);
    inp.connect(v.lp); v.lp.connect(v.out); v.out.connect(v.dry); v.dry.connect(v.pan); v.pan.connect(S.ani);
    v.out.connect(v.wet); v.wet.connect(S.convIn);
    F.voces.push(v);
    return inp;
  }
  // al girar la cámara o moverse el animal, la voz que está sonando lo sigue
  function recolocar() {
    var t = S.ctx.currentTime;
    for (var i = 0; i < F.voces.length; i++) {
      var v = F.voces[i];
      if (v.fin < t || !v.pos) continue;
      var p = punto(v.pos);
      if (p.x == null) continue;
      if (v.pan.pan) v.pan.pan.setTargetAtTime(p.pan, t, 0.03);
      v.dry.gain.setTargetAtTime(nivel(p, v), t, 0.05);
      v.lp.frequency.setTargetAtTime(corte(p, v), t, 0.05);
    }
  }

  // piezas: un tono de garganta y un soplo de aire
  function cola(p, t, d, o) {
    var a = Math.min(o.a || 0.02, d * 0.4), h = (d - a) * (o.h == null ? 0.4 : o.h);
    env(p, t, a, h, d - a - h, o.amp);
  }
  function tono(dest, t, d, o) {
    var s = osc(o.tipo || 'sawtooth', o.f[0][1]), i;
    s.frequency.setValueAtTime(o.f[0][1], t);
    for (i = 1; i < o.f.length; i++) s.frequency.exponentialRampToValueAtTime(o.f[i][1], t + d * o.f[i][0]);
    if (o.vib) { var v = osc('sine', o.vib[0]), vg = gain(o.vib[1]); v.connect(vg); vg.connect(s.frequency); toca(v, t, d); }
    var n = s;
    if (o.asp) {                            // aspereza: la garganta «rompe» la voz
      var rg = gain(1 - o.asp[1] / 2), l = osc('triangle', o.asp[0]), lg = gain(o.asp[1] / 2);
      l.connect(lg); lg.connect(rg.gain); s.connect(rg); toca(l, t, d); n = rg;
    }
    var e = gain(0.0001); cola(e.gain, t, d, o); e.connect(dest);
    (o.bp || [[o.f[0][1] * 3, 0.7, 1]]).forEach(function (b) {
      var fl = filt(b[3] || 'bandpass', b[0], b[1]), g = gain(b[2]); n.connect(fl); fl.connect(g); g.connect(e);
    });
    toca(s, t, d);
  }
  function soplo(dest, t, d, o) {
    var s = ruidoEn(t, d), f = filt(o.tipo || 'bandpass', o.f[0], o.q == null ? 1 : o.q), e = gain(0.0001);
    f.frequency.setValueAtTime(o.f[0], t);
    if (o.f[1]) f.frequency.exponentialRampToValueAtTime(o.f[1], t + d);
    cola(e.gain, t, d, o); s.connect(f); f.connect(e); e.connect(dest);
  }
  function casco(dest, t, amp, peso) {
    tono(dest, t, 0.1, { tipo: 'sine', f: [[0, 95 * peso], [1, 48 * peso]], a: 0.004, h: 0.1, amp: 0.6 * amp, bp: [[300, 0.7, 1, 'lowpass']] });
    soplo(dest, t, 0.07, { tipo: 'lowpass', f: [900], a: 0.003, h: 0.1, amp: 0.4 * amp });
    if (R() < 0.6) soplo(dest, t + rr(0, 0.04), 0.03, { f: [rr(2200, 4200)], q: 1.5, a: 0.002, h: 0.1, amp: 0.25 * amp });
  }

  // --- voz propia según el id: siempre la misma para el mismo animal ---
  function semilla(id) {
    var n = +id;
    if (id == null || !isFinite(n)) { n = 7; var s = String(id); for (var i = 0; i < s.length; i++) n = (n * 31 + s.charCodeAt(i)) % 100003; }
    return Math.abs(n) + 1;
  }
  function frac(n, k) { var x = n * k; return x - Math.floor(x); }
  var cachePerro = {};
  var TONOS = [[590, 980], [130, 220], [320, 540]];
  function vozPerro(id, raza) {
    var cl = id + '|' + raza;
    if (cachePerro[cl]) return cachePerro[cl];
    // pasos áureos: los perros de una misma rehala (ids seguidos) caen lejos unos de otros
    var n = semilla(id), a = frac(n, 0.6180339), b = frac(n, 0.7548777), c = frac(n, 0.5698403);
    var tp = raza == null || !isFinite(+raza) ? (b < 0.5 ? 0 : b < 0.8 ? 2 : 1) : Math.abs(Math.floor(+raza)) % 3;
    var B = RAZAS[tp], f = TONOS[tp][0] * Math.pow(TONOS[tp][1] / TONOS[tp][0], a), g = 0.84 + 0.36 * c;
    return (cachePerro[cl] = {
      n: B.n, tp: tp, f: [f * 0.975, f * 1.025], d: [B.d[0] * (0.9 + 0.3 * b), B.d[1] * (0.9 + 0.3 * b)],
      fo: [B.fo[0] * g, B.fo[1] * g], q: B.q * (0.8 + 0.5 * a), amp: B.amp, rough: clamp(B.rough * (0.6 + 0.9 * c), 0.05, 0.6), ritmo: 0.9 + 0.25 * c
    });
  }
  function variante(r, tonoK, durK, ampK) {
    return { n: r.n, f: [r.f[0] * tonoK, r.f[1] * tonoK], d: [r.d[0] * durK, r.d[1] * durK], fo: r.fo, q: r.q, amp: r.amp * ampK, rough: r.rough };
  }

  // --- acciones. cada(o) = segundos entre sonidos si se llama en cada fotograma; una = solo una vez seguida ---
  // pri: prioridad 1-9 · max: alcance en metros · k: distancia a la que cae a la mitad · dur: segundos
  var JABALI = {
    hozar: { pri: 1, max: 55, k: 9, amp: 0.5, wet: 0.05, dur: 1.5, cada: function () { return rr(3, 8); }, toca: function (D, t, g) {
      var n = ri(2, 4), tt = t;
      for (var i = 0; i < n; i++) {
        var d = rr(0.12, 0.24);
        tono(D, tt, d, { f: [[0, 78 * g], [0.4, 92 * g], [1, 60 * g]], asp: [24, 0.8], amp: 0.5, bp: [[420, 1, 1, 'lowpass'], [700 * g, 3, 0.8]] });
        soplo(D, tt + 0.03, d, { tipo: 'lowpass', f: [900, 400], a: 0.04, amp: 0.2 });       // hocico en la tierra
        tt += d + rr(0.08, 0.2);
      }
    } },
    bufido: { pri: 6, max: 130, k: 18, amp: 1, wet: 0.2, dur: 0.55, cada: function () { return rr(2.2, 4); }, toca: function (D, t, g) {
      soplo(D, t, 0.42, { f: [950 * g, 380 * g], q: 0.8, a: 0.012, h: 0.25, amp: 1.1 });
      soplo(D, t, 0.1, { tipo: 'highpass', f: [2400], a: 0.006, h: 0.2, amp: 0.18 });
      tono(D, t + 0.02, 0.45, { f: [[0, 85 * g], [1, 52 * g]], asp: [30, 0.9], amp: 0.55, bp: [[500, 1, 1, 'lowpass']] });
    } },
    colmillos: { pri: 7, max: 90, k: 15, amp: 1, wet: 0.15, dur: 1.35, cada: function () { return rr(1.8, 3); }, toca: function (D, t, g) {
      var n = ri(8, 12), tt = t;
      for (var i = 0; i < n; i++) {        // golpes de hueso, irregulares, acelerando
        var a = rr(0.6, 1);
        soplo(D, tt, 0.028, { f: [2300 * Math.sqrt(g) * rr(0.9, 1.1)], q: 5, a: 0.0015, h: 0.1, amp: 1.5 * a });
        tono(D, tt, 0.035, { tipo: 'triangle', f: [[0, 1150 * g], [1, 850 * g]], a: 0.0015, h: 0.05, amp: 0.4 * a, bp: [[1000 * g, 1.5, 1]] });
        tt += rr(0.085, 0.13) * (1 - i / n * 0.35);
      }
      tono(D, t, 1.1, { f: [[0, 58 * g], [1, 66 * g]], asp: [21, 0.9], a: 0.15, amp: 0.3, bp: [[380, 1, 1, 'lowpass']] });
    } },
    carrera: { pri: 4, max: 110, k: 15, amp: 0.85, wet: 0.15, dur: 1.1, cada: function () { return rr(1.05, 1.3); }, toca: function (D, t, g) {
      var z = rr(0.24, 0.29);
      for (var i = 0; i < 4; i++) {        // un gruñido corto por tranco
        var tt = t + i * z;
        casco(D, tt, 0.55, g); casco(D, tt + 0.07, 0.45, g);
        if (i === 0 || R() < 0.75) tono(D, tt + 0.03, 0.14, { f: [[0, 105 * g], [0.3, 125 * g], [1, 78 * g]], asp: [32, 0.8], a: 0.01, amp: 0.65, bp: [[600, 1, 1, 'lowpass'], [900 * g, 2.5, 0.7]] });
      }
    } },
    chillido: { pri: 8, max: 320, k: 24, amp: 0.85, wet: 0.35, dur: 0.95, cada: function () { return rr(1.3, 2.4); }, toca: function (D, t, g) {
      var d = rr(0.6, 0.9), f = 1000 * g * rr(0.93, 1.07);
      tono(D, t, d, { f: [[0, f * 0.8], [0.15, f * 1.45], [0.5, f * 1.3], [1, f * 0.7]], vib: [11, 45 * g], asp: [58, 0.55], a: 0.02, h: 0.55, amp: 0.6, bp: [[1500 * g, 1.6, 1.1], [3100 * g, 2.5, 0.7]] });
      soplo(D, t, d, { f: [2600 * g], q: 1.2, a: 0.03, h: 0.5, amp: 0.12 });
    } },
    agarrado: { pri: 8, max: 320, k: 24, amp: 0.85, wet: 0.3, dur: 1.6, cada: function () { return rr(1.8, 3); }, toca: function (D, t, g) {
      var n = ri(2, 3), tt = t;
      for (var i = 0; i < n; i++) {
        var d = rr(0.28, 0.45), f = 900 * g * rr(0.9, 1.15);
        tono(D, tt, d, { f: [[0, f * 0.85], [0.3, f * 1.4], [1, f * 0.8]], vib: [13, 50 * g], asp: [64, 0.6], a: 0.015, h: 0.5, amp: 0.55, bp: [[1400 * g, 1.6, 1.1], [2900 * g, 2.5, 0.6]] });
        tt += d + rr(0.03, 0.1);
      }
      tono(D, Math.min(tt, t + 1.2), 0.3, { f: [[0, 95 * g], [1, 60 * g]], asp: [26, 0.9], amp: 0.8, bp: [[600, 1, 1, 'lowpass']] });
    } },
    resuello: { pri: 6, max: 45, k: 9, amp: 0.65, wet: 0.08, dur: 5, una: true, toca: function (D, t, g) { resuello(D, t, 430 * g, 62 * g); } }
  };
  function resuello(D, t, f, gr) {          // respiración que se va espaciando y apagando
    var tt = t;
    [1, 0.75, 0.5, 0.28].forEach(function (a, i) {
      var d = 0.6 + i * 0.1;
      soplo(D, tt, d, { f: [f * 1.3, f * 0.8], q: 1.1, a: 0.12, h: 0.2, amp: 0.8 * a });
      tono(D, tt + 0.05, d * 0.8, { f: [[0, gr], [1, gr * 0.75]], asp: [15, 1], a: 0.08, h: 0.2, amp: 0.35 * a, bp: [[350, 1, 1, 'lowpass']] });
      tt += d + 0.35 + i * 0.2;
    });
  }
  var VENADO = {
    berrido: { pri: 8, max: 320, k: 26, amp: 0.95, wet: 0.35, dur: 1.5, cada: function () { return rr(2.4, 4.2); }, toca: function (D, t, g) {
      var d = rr(0.95, 1.4), f = 235 * g;
      tono(D, t, d, { f: [[0, f * 0.75], [0.2, f * 1.3], [0.6, f * 1.15], [1, f * 0.7]], vib: [6.5, 9 * g], asp: [34, 0.5], a: 0.05, h: 0.5, amp: 0.65, bp: [[620 * g, 1.8, 1.4], [1350 * g, 2.5, 0.9], [300, 0.7, 0.5, 'lowpass']] });
      soplo(D, t, d, { f: [1100 * g, 700 * g], q: 1, a: 0.06, h: 0.4, amp: 0.13 });
    } },
    alarma: { pri: 6, max: 280, k: 26, amp: 0.95, wet: 0.4, dur: 0.32, cada: function () { return rr(2.5, 5); }, toca: function (D, t, g) {
      tono(D, t, 0.25, { f: [[0, 310 * g], [0.15, 440 * g], [1, 190 * g]], asp: [48, 0.5], a: 0.008, h: 0.2, amp: 0.75, bp: [[750 * g, 1.5, 1.3], [1600 * g, 2, 0.8]] });
      soplo(D, t, 0.18, { f: [1300 * g, 800 * g], q: 0.9, a: 0.005, h: 0.15, amp: 0.35 });
    } },
    carrera: { pri: 3, max: 90, k: 14, amp: 0.85, wet: 0.12, dur: 1.15, cada: function () { return rr(1.05, 1.15); }, toca: function (D, t, g) {
      for (var i = 0; i < 2; i++) {        // galope: cuatro cascos y un vuelo
        var b = t + i * 0.52;
        casco(D, b, 0.8, 1.15 * g); casco(D, b + 0.07, 0.65, 1.2 * g); casco(D, b + 0.2, 0.9, 1.05 * g); casco(D, b + 0.28, 0.7, 1.1 * g);
      }
    } },
    herido: { pri: 8, max: 250, k: 22, amp: 0.9, wet: 0.3, dur: 0.6, cada: function () { return rr(2, 3.5); }, toca: function (D, t, g) {
      tono(D, t, 0.5, { f: [[0, 380 * g], [0.25, 560 * g], [1, 260 * g]], vib: [9, 14], asp: [42, 0.5], a: 0.02, h: 0.35, amp: 0.65, bp: [[900 * g, 1.6, 1.3], [1900 * g, 2.5, 0.8]] });
    } },
    resuello: { pri: 6, max: 45, k: 9, amp: 0.6, wet: 0.08, dur: 5, una: true, toca: function (D, t, g) { resuello(D, t, 560 * g, 80 * g); } }
  };
  var PERRO = {
    rastro: { pri: 3, max: 300, k: 22, amp: 0.8, wet: 0.35, cada: function () { return rr(1.4, 3.4); }, dur: 1, toca: function (D, t, r) {
      var l = r.n !== 'mastin' && R() < 0.3;   // a veces «llora» el rastro con un latido largo
      unLadrido(t, D, l ? variante(r, 1, 0.9, 0.9) : r, rr(0.8, 1), l);
      if (!l && R() < 0.4) unLadrido(t + r.d[1] + rr(0.1, 0.2), D, r, 0.8, false);
    } },
    persecucion: { pri: 5, max: 380, k: 25, amp: 0.85, wet: 0.35, dur: 0.4, cada: function (o, r) {
      return (0.85 - 0.55 * cercania(o)) * r.ritmo * rr(0.85, 1.15) + (R() < 0.1 ? rr(0.4, 0.9) : 0);   // de vez en cuando coge aire
    }, toca: function (D, t, r, o) { unLadrido(t, D, variante(r, 1 + 0.14 * cercania(o), 1, 1), rr(0.8, 1), false); } },
    parado: { pri: 7, max: 380, k: 27, amp: 1, wet: 0.35, dur: 0.55, cada: function (o, r) { return rr(0.4, 0.52) * r.ritmo; }, toca: function (D, t, r) {
      unLadrido(t, D, variante(r, 0.78, 1.35, 1.1), rr(0.9, 1), false);
    } },
    morder: { pri: 6, max: 70, k: 12, amp: 0.8, wet: 0.1, dur: 1.1, cada: function () { return rr(1.2, 2.2); }, toca: function (D, t, r) {
      var f = Math.pow(r.f[0], 0.45) * 7, d = rr(0.7, 1.05);
      tono(D, t, d, { f: [[0, f], [0.4, f * 1.25], [1, f * 0.9]], asp: [27 + r.ritmo * 6, 0.85], vib: [7, 8], a: 0.05, h: 0.6, amp: 0.6, bp: [[r.fo[0] * 0.5, 1.5, 1.2], [r.fo[1] * 0.6, 2, 0.6], [350, 0.7, 0.6, 'lowpass']] });
      soplo(D, t, d, { f: [r.fo[0]], q: 1, a: 0.06, h: 0.5, amp: 0.1 });
    } },
    gemido: { pri: 8, max: 160, k: 18, amp: 0.8, wet: 0.25, dur: 1.5, cada: function () { return rr(2, 4); }, toca: function (D, t, r) {
      var f = 420 + r.f[0] * 0.75, tt = t, n = ri(2, 4);
      for (var i = 0; i < n; i++) {
        var d = i ? rr(0.18, 0.32) : 0.22, a = i ? 0.35 : 0.65;   // primero el grito, luego gime
        tono(D, tt, d, { tipo: 'triangle', f: [[0, f * 1.1], [0.2, f * (i ? 1.25 : 1.6)], [1, f * 0.75]], vib: [10, 18], a: 0.015, h: 0.35, amp: a, bp: [[f * 1.5, 0.8, 1.3]] });
        tt += d + rr(0.06, 0.14);
      }
    } },
    jadeo: { pri: 1, max: 22, k: 5, amp: 0.5, wet: 0.02, dur: 1.3, cada: function () { return rr(1.3, 2); }, toca: function (D, t, r) {
      var p = 0.15 * r.ritmo, f = r.fo[0];
      for (var i = 0; i < 8; i++) soplo(D, t + i * p, p * 0.85, { f: [i % 2 ? f * 0.8 : f * 1.25], q: 1.3, a: 0.03, h: 0.2, amp: i % 2 ? 0.45 : 0.28 });
    } }
  };
  function cercania(o) { return 1 - clamp((num(o.res, 30) - 3) / 42, 0, 1); }   // 0 lejos de la res, 1 encima

  // otros nombres que también valen
  var ALIAS = {
    jabali: { tranquilo: 'hozar', grunir: 'hozar', aviso: 'bufido', castaneteo: 'colmillos', embestir: 'colmillos', acorralado: 'colmillos', huye: 'carrera', correr: 'carrera', herido: 'chillido', agarre: 'agarrado', muerte: 'resuello', muerto: 'resuello' },
    venado: { agarre: 'berrido', agarrado: 'berrido', ladrido: 'alarma', aviso: 'alarma', huye: 'carrera', correr: 'carrera', muerte: 'resuello', muerto: 'resuello' },
    perro: { busca: 'rastro', ladra: 'rastro', persigue: 'persecucion', latido: 'persecucion', agarra: 'parado', aparado: 'parado', mordiendo: 'morder', grunido: 'morder', herido: 'gemido', vuelve: 'jadeo', sigue: 'jadeo' }
  };
  function llano(s) {
    s = String(s == null ? '' : s).toLowerCase();
    if (s.normalize) s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return s.replace(/[^a-z]/g, '');
  }
  function emitir(clase, tabla, accion, o, perfil) {
    if (!listo()) return false;
    o = o || {};
    var nombre = llano(accion); nombre = tabla[nombre] ? nombre : ALIAS[clase][nombre];
    var a = tabla[nombre]; if (!a) return false;
    var directo = o.cuando != null;         // «cuando»: instante exacto del AudioContext (para pruebas)
    if (!directo && !suena()) return false; // sin permiso de audio todavía: no acumular sonidos
    var t = directo ? Math.max(0, +o.cuando) : ahora();
    var id = o.id == null ? null : clase + o.id, q = id && F.ritmo[id];
    if (id) {
      if (q && q.accion === nombre) { if (t < q.sig) return false; }
      else {
        // al cambiar de estado suena pronto; lo repetitivo se desfasa para que no arranquen todos a la vez
        var espera = !a.una && a.pri < 8 && a.pri !== 6 ? R() * Math.min(0.5, a.cada(o, perfil) * 0.5) : 0;
        q = F.ritmo[id] = { accion: nombre, sig: t + espera };
        if (espera > 0) return false;
      }
      q.sig = a.una ? Infinity : t + a.cada(o, perfil);
    }
    var D = abrir(id, o, t, a.dur, a);
    if (!D) return false;
    a.toca(D, t, perfil, o);
    return true;
  }
  function animal(tipo, accion, o) {
    o = o || {};
    var T = llano(tipo), venado = /^(v$|ven|cier|gam|corz)/.test(T), n = semilla(o.id);
    var g = (venado ? (o.grande ? 0.82 : 1) : (o.grande ? 0.68 : 1)) * (o.id == null ? rr(0.95, 1.05) : 0.93 + 0.14 * frac(n, 0.6180339));
    return emitir(venado ? 'venado' : 'jabali', venado ? VENADO : JABALI, accion, o, g);
  }
  function perro(accion, o) {
    o = o || {}; F.usaPerros = true;
    return emitir('perro', PERRO, accion, o, vozPerro(o.id == null ? ri(0, 50) : o.id, o.raza));
  }
  function berrido(dist) { return animal('venado', 'berrido', { dist: dist }); }

  // ---------- caracola ----------
  function toque(t0, dur, f, dest) {
    var o = osc('sawtooth', f), o2 = osc('sawtooth', f * 2.003), vib = osc('sine', 4.8), vg = gain(f * 0.012);
    o.frequency.setValueAtTime(f * 0.9, t0); o.frequency.exponentialRampToValueAtTime(f, t0 + 0.25);
    o.frequency.setValueAtTime(f, t0 + dur - 0.35); o.frequency.exponentialRampToValueAtTime(f * 0.86, t0 + dur);
    vib.connect(vg); vg.connect(o.frequency);
    var g2 = gain(0.25); o2.connect(g2);
    var bp = filt('bandpass', 650, 1.2), lp = filt('lowpass', 2200, 0.7), gb = gain(1.3), gl = gain(0.45), e = gain(0.0001);
    o.connect(bp); o.connect(lp); g2.connect(bp); bp.connect(gb); lp.connect(gl); gb.connect(e); gl.connect(e);
    e.gain.setValueAtTime(0.0001, t0); e.gain.exponentialRampToValueAtTime(0.2, t0 + 0.3);
    e.gain.linearRampToValueAtTime(0.25, t0 + dur * 0.6); e.gain.linearRampToValueAtTime(0.2, t0 + dur - 0.3);
    e.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    e.connect(dest);
    var ns = ruidoEn(t0, dur), nb = filt('bandpass', 1300, 0.8), ng = gain(0.0001);
    env(ng.gain, t0, 0.2, dur - 0.5, 0.3, 0.03);
    ns.connect(nb); nb.connect(ng); ng.connect(dest);
    toca(o, t0, dur); toca(o2, t0, dur); toca(vib, t0, dur);
  }
  function caracola() {
    if (!listo()) return;
    if (!hueco(5)) return;
    var dest = voz(10, { k: 25, wet: 1.1, pan: 0 }), t = ahora(), f = rr(218, 228);
    toque(t, 2.6, f, dest);
    toque(t + 3.1, 1.3, f, dest);
  }

  // ---------- pasos ----------
  function tierra(t, dest, amp) {
    var ns = ruidoEn(t, 0.14), lp = filt('lowpass', 700, 0.7), g = gain(0.0001);
    env(g.gain, t, 0.004, 0.02, 0.1, 0.35 * amp); ns.connect(lp); lp.connect(g); g.connect(dest);
    var o = osc('sine', 80), og = gain(0.0001); env(og.gain, t, 0.003, 0.01, 0.07, 0.2 * amp);
    o.connect(og); og.connect(dest); toca(o, t, 0.1);
  }
  function pasos(sup) {
    if (!listo()) return;
    if (!hueco(0.4)) return;
    var s = String(sup == null ? 'tierra' : sup).toLowerCase(), t = ahora(), dest = gain(0.45), i;
    dest.connect(S.sfx);
    if (/hoja|seco|seca|rama/.test(s)) {
      tierra(t, dest, 0.5);
      var n = ri(6, 11);
      for (i = 0; i < n; i++) {
        var tc = t + R() * 0.15, cs = ruidoEn(tc, 0.015), hp = filt('highpass', rr(2500, 5000), 0.8), cg = gain(0.0001);
        env(cg.gain, tc, 0.001, 0.002, 0.012, rr(0.05, 0.22)); cs.connect(hp); hp.connect(cg); cg.connect(dest);
      }
    } else if (/piedra|roca|camino|grava/.test(s)) {
      for (i = 0; i < 2; i++) {
        var tk = t + i * rr(0.02, 0.04), ks = ruidoEn(tk, 0.03), kb = filt('bandpass', rr(1800, 2800), 3), kg = gain(0.0001);
        env(kg.gain, tk, 0.001, 0.003, 0.025, 0.4); ks.connect(kb); kb.connect(kg); kg.connect(dest);
      }
      var ko = osc('sine', 150), kog = gain(0.0001); env(kog.gain, t, 0.002, 0.005, 0.05, 0.2);
      ko.connect(kog); kog.connect(dest); toca(ko, t, 0.08);
    } else if (/hierba|jara|monte|mata|escoba|zarza|retama/.test(s)) {
      tierra(t, dest, 0.5);
      var ws = ruidoEn(t, 0.3), wb = filt('bandpass', 2500, 0.8), wg = gain(0.0001);
      env(wg.gain, t, 0.06, 0.03, 0.18, 0.25); ws.connect(wb); wb.connect(wg); wg.connect(dest);
    } else if (/agua|charco|barro/.test(s)) {
      var as = ruidoEn(t, 0.2), ab = filt('bandpass', 600, 3), ag = gain(0.0001);
      ab.frequency.setValueAtTime(600, t); ab.frequency.exponentialRampToValueAtTime(1600, t + 0.15);
      env(ag.gain, t, 0.01, 0.03, 0.15, 0.4); as.connect(ab); ab.connect(ag); ag.connect(dest);
    } else tierra(t, dest, 1);
  }

  // ---------- ambiente: monte mediterráneo ----------
  function ambVoz(dist, p) { return voz(dist, { bus: S.amb, k: 30, wet: 0.15, pan: p }); }
  function perdiz() {      // «cha-cha-chachá» áspero de la perdiz roja
    var dest = ambVoz(rr(40, 140), rr(-0.9, 0.9)), t = ahora(), fr = ri(1, 3);
    var notas = [[0, 0.06, 0.6], [0.13, 0.06, 0.7], [0.26, 0.08, 0.85], [0.38, 0.16, 1]];
    for (var f = 0; f < fr; f++) {
      var b = t + f * rr(0.9, 1.3);
      for (var i = 0; i < notas.length; i++) {
        var nt = b + notas[i][0], d = notas[i][1], o = osc('sawtooth', 900);
        o.frequency.setValueAtTime(rr(850, 950), nt); o.frequency.exponentialRampToValueAtTime(1500, nt + d * 0.6);
        o.frequency.exponentialRampToValueAtTime(1100, nt + d);
        var bp = filt('bandpass', 1600, 2.5), e = gain(0.0001);
        o.connect(bp); bp.connect(e); env(e.gain, nt, 0.01, d * 0.4, d * 0.6, 0.3 * notas[i][2]); e.connect(dest);
        toca(o, nt, d);
      }
    }
  }
  function rabilargo() {   // «zriii» rasposo del rabilargo
    var dest = ambVoz(rr(25, 110), rr(-0.9, 0.9)), t = ahora(), n = ri(2, 4);
    for (var k = 0; k < n; k++) {
      var tt = t + k * rr(0.35, 0.55), d = rr(0.18, 0.3);
      var ns = ruidoEn(tt, d), f = rr(2400, 3000), bp = filt('bandpass', f, 4);
      bp.frequency.setValueAtTime(f, tt); bp.frequency.linearRampToValueAtTime(f * 1.15, tt + d);
      var am = gain(0.5), lfo = osc('square', rr(45, 65)), lg = gain(0.5);
      lfo.connect(lg); lg.connect(am.gain);
      var e = gain(0.0001); env(e.gain, tt, 0.02, d * 0.5, d * 0.5, 0.5);
      ns.connect(bp); bp.connect(am); am.connect(e); e.connect(dest); toca(lfo, tt, d);
    }
  }
  function abubilla() {    // «up-up-up» suave y hueco
    var dest = ambVoz(rr(50, 120), rr(-0.9, 0.9)), t = ahora(), fr = ri(2, 3), f0 = rr(440, 500);
    for (var f = 0; f < fr; f++) for (var i = 0; i < 3; i++) {
      var nt = t + f * 1.4 + i * 0.21, o = osc('sine', f0), o2 = osc('sine', f0 * 2), g2 = gain(0.15);
      o.frequency.setValueAtTime(f0 * 1.03, nt); o.frequency.linearRampToValueAtTime(f0 * 0.94, nt + 0.11);
      o2.connect(g2);
      var e = gain(0.0001); env(e.gain, nt, 0.02, 0.04, 0.06, 0.22);
      o.connect(e); g2.connect(e); e.connect(dest); toca(o, nt, 0.12); toca(o2, nt, 0.12);
    }
  }
  function pajarillo() {   // curruca / jilguero: gorjeo rápido
    var dest = ambVoz(rr(15, 60), rr(-0.9, 0.9)), t = ahora(), n = ri(6, 14), tt = t;
    for (var i = 0; i < n; i++) {
      var d = rr(0.04, 0.09), f = rr(2800, 6000), o = osc('sine', f);
      o.frequency.setValueAtTime(f, tt); o.frequency.exponentialRampToValueAtTime(f * rr(0.7, 1.4), tt + d);
      var e = gain(0.0001); env(e.gain, tt, 0.005, d * 0.3, d * 0.7, 0.09);
      o.connect(e); e.connect(dest); toca(o, tt, d);
      tt += d + rr(0.02, 0.06);
    }
  }
  function autillo() {     // «tiú» del autillo por la noche
    var dest = ambVoz(rr(60, 130), rr(-0.9, 0.9)), t = ahora(), n = ri(3, 5);
    for (var k = 0; k < n; k++) {
      var nt = t + k * rr(2.4, 2.8), o = osc('sine', 1180), e = gain(0.0001);
      env(e.gain, nt, 0.03, 0.06, 0.08, 0.16); o.connect(e); e.connect(dest); toca(o, nt, 0.18);
    }
  }
  var GRILLOS = [{ f: 4350, p: -0.6 }, { f: 4720, p: 0.5 }, { f: 4100, p: 0.1 }];
  function grillo(nivel) {
    var g = GRILLOS[ri(0, GRILLOS.length - 1)], t = ahora(), n = ri(3, 4), p = pan(g.p + rr(-0.1, 0.1));
    p.connect(S.amb);
    for (var i = 0; i < n; i++) {
      var tt = t + i * 0.04, o = osc('sine', g.f * rr(0.99, 1.01)), e = gain(0.0001);
      env(e.gain, tt, 0.004, 0.008, 0.01, 0.05 * nivel); o.connect(e); e.connect(p); toca(o, tt, 0.03);
    }
  }
  function momento() {
    var h = S.hora;
    return { noche: h >= 21.5 || h < 6, calor: h >= 11 && h < 19, crepusculo: (h >= 6 && h < 9) || (h >= 19 && h < 21.5) };
  }
  function ciclo(fn) {
    var gen = S.gen;
    var tick = function () {
      if (!S.ambOn || gen !== S.gen) return;
      var sig = 2;
      try { sig = fn(); } catch (e) { aviso(e); }
      setTimeout(tick, Math.max(0.1, sig) * 1000);
    };
    setTimeout(tick, rr(0.2, 1.2) * 1000);
  }
  function mezclaHora() {
    if (!S.ambN) return;
    var m = momento(), t = S.ctx.currentTime, h = S.hora;
    var ch = m.calor ? 0.06 : (h >= 10 && h < 20 && !m.noche ? 0.015 : 0);
    S.ambN.chG.gain.setTargetAtTime(ch, t, 1.5);
    S.ambN.base = m.noche ? 0.08 : 0.13;
  }
  function arrancarAmbiente() {
    var c = S.ctx, N = { base: 0.13 };
    S.gen = (S.gen || 0) + 1;
    // viento entre encinas: rumor grave + susurro de hojas, con rachas
    var wsrc = c.createBufferSource(); wsrc.buffer = S.brown; wsrc.loop = true;
    N.wLp = filt('lowpass', 500, 0.4); N.wG = gain(0.1);
    wsrc.connect(N.wLp); N.wLp.connect(N.wG); N.wG.connect(S.amb);
    var hsrc = c.createBufferSource(); hsrc.buffer = S.white; hsrc.loop = true;
    var hb = filt('bandpass', 3200, 0.6); N.hG = gain(0.02);
    var hp = pan(0.3); hsrc.connect(hb); hb.connect(N.hG); N.hG.connect(hp); hp.connect(S.amb);
    wsrc.start(); hsrc.start();
    // chicharras: zumbido agudo pulsado que crece y mengua
    var csrc = c.createBufferSource(); csrc.buffer = S.white; csrc.loop = true;
    var cb = filt('bandpass', 5800, 6), am = gain(0.5), al = osc('square', 95), alg = gain(0.5);
    var sw = gain(0.7), sl = osc('sine', 0.07), slg = gain(0.3);
    al.connect(alg); alg.connect(am.gain); sl.connect(slg); slg.connect(sw.gain);
    N.chG = gain(0); var cp = pan(-0.35);
    csrc.connect(cb); cb.connect(am); am.connect(sw); sw.connect(N.chG); N.chG.connect(cp); cp.connect(S.amb);
    csrc.start(); al.start(); sl.start();
    N.src = [wsrc, hsrc, csrc, al, sl];
    S.ambN = N;
    mezclaHora();
    // rachas de viento
    ciclo(function () {
      var t = S.ctx.currentTime, g = N.base * rr(0.35, 1.7), tc = rr(0.6, 1.6);
      N.wG.gain.setTargetAtTime(g, t, tc);
      N.wLp.frequency.setTargetAtTime(280 + (g / N.base) * 420, t, tc);
      N.hG.gain.setTargetAtTime(g * 0.3, t, tc);
      return rr(1.5, 4.5);
    });
    // pájaros
    ciclo(function () {
      var m = momento();
      if (!suena()) return 2;
      if (m.noche) { if (R() < 0.45) autillo(); return rr(5, 11); }
      var x = R();
      var pPerdiz = m.crepusculo ? 0.4 : 0.22;
      if (x < pPerdiz) perdiz();
      else if (x < pPerdiz + 0.28) rabilargo();
      else if (x < pPerdiz + 0.48) abubilla();
      else pajarillo();
      return rr(2, 6) * (m.calor ? 1.6 : 1);
    });
    // grillos
    ciclo(function () {
      var m = momento();
      if (!suena()) return 1;
      var nivel = m.noche ? 1 : m.crepusculo ? 0.6 : 0.2;
      if (R() < nivel) grillo(nivel);
      return rr(0.4, 0.8);
    });
  }
  function ambiente(hora) {
    if (!listo()) return;
    if (hora === false) { S.ambOn = false; if (S.amb) S.amb.gain.setTargetAtTime(0, S.ctx.currentTime, 0.3); return; }
    var h = num(hora, S.hora);
    S.hora = ((h % 24) + 24) % 24;
    S.amb.gain.setTargetAtTime(0.55, S.ctx.currentTime, 0.5);
    if (!S.ambOn) {             // primera vez, o reanudar tras ambiente(false)
      if (S.ambN) { try { S.ambN.src.forEach(function (s) { s.stop(); }); } catch (e) {} S.ambN = null; }
      S.ambOn = true; arrancarAmbiente();
    }
    mezclaHora();
  }

  // ---------- volumen ----------
  function aplicarVol() {
    if (!S.master) return;
    S.master.gain.setTargetAtTime(S.mudo ? 0 : S.vol, S.ctx.currentTime, 0.05);
  }
  function volumen(v) {
    if (v != null && isFinite(+v)) S.vol = clamp(+v, 0, 1);
    aplicarVol(); return S.vol;
  }
  function silencio(b) {
    S.mudo = b === undefined ? !S.mudo : !!b;
    aplicarVol(); return S.mudo;
  }

  // ---------- enganche con el juego (index.html) ----------
  function iniciar(st) {
    if (!init(null)) return;
    var h = st && isFinite(+st.hora) ? +st.hora : 9;
    ambiente(h);
  }
  function actualizar(dt, st) {
    if (!S.ctx || !st) return;
    dt = clamp(num(dt, 0), 0, 0.5);
    ponOido(st); recolocar();
    // pasos del jugador
    var x = num(st.x, null), z = num(st.z, null);
    if (x != null && z != null) {
      if (S.px != null) {
        var d = Math.hypot(x - S.px, z - S.pz);
        if (d < 5) {                       // saltos grandes = teletransporte, no pasos
          S.paso += d;
          if (S.paso > 1.7) { S.paso = 0; var r = R(); pasos(r < 0.45 ? 'tierra' : r < 0.75 ? 'hojas' : r < 0.92 ? 'hierba' : 'piedra'); }
        }
      }
      S.px = x; S.pz = z;
    }
    // la rehala se oye latiendo por la mancha durante la suelta
    var fase = st.fase || 'espera';
    if (fase !== S.fase) { S.fase = fase; if (fase === 'espera') F.ritmo = {}; S.rehalaT = fase === 'suelta' ? rr(3, 6) : 1e9; }
    if (fase === 'suelta' && suena() && !F.usaPerros) {   // con perro() ya suenan los de verdad
      S.rehalaT -= dt;
      if (S.rehalaT <= 0) { S.rehalaT = rr(5, 12); latido(rr(140, 380)); }
    }
  }

  // todas las funciones públicas van protegidas: nunca lanzan errores
  function seguro(fn) {
    return function () { try { return fn.apply(null, arguments); } catch (e) { aviso(e); } };
  }
  var api = {
    init: seguro(init), iniciar: seguro(iniciar), actualizar: seguro(actualizar),
    ambiente: seguro(ambiente), ladra: seguro(ladra), latido: seguro(latido), disparo: seguro(disparo),
    'gruñido': seguro(grunido), grunido: seguro(grunido), caracola: seguro(caracola), pasos: seguro(pasos),
    animal: seguro(animal), perro: seguro(perro), berrido: seguro(berrido),
    relieve: seguro(function (fn) { F.altura = typeof fn === 'function' ? fn : null; }),
    vozPerro: seguro(function (id, raza) { var r = vozPerro(id, raza); return { raza: r.n, tono: (r.f[0] + r.f[1]) / 2, timbre: r.fo[0] }; }),
    volumen: seguro(volumen), silencio: seguro(silencio),
    estado: function () { return { ctx: S.ctx ? S.ctx.state : 'sin audio', voces: S.voces, fauna: F.voces.length, ambiente: S.ambOn, hora: S.hora, volumen: S.vol, silencio: S.mudo, fase: S.fase }; }
  };
  api.ladrido = function (dist, tipo) { return api.ladra(dist, tipo); };
  // alias en inglés que también acepta el puente de index.html
  api.shot = api.disparo; api.bark = api.ladrido; api.grunt = api.grunido; api.horn = api.caracola;
  api.update = api.actualizar; api.start = api.iniciar;
  W.MonteriaSonido = api;
})();
