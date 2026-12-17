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

  function init(ac) {
    if (S.ctx) return true;
    var c = esCtx(ac) ? ac : crearCtx();
    if (!c) return false;
    try {
      S.ctx = c;
      S.master = gain(S.mudo ? 0 : S.vol); S.master.connect(c.destination);
      S.sfx = gain(1); S.sfx.connect(S.master);
      S.amb = gain(0.55); S.amb.connect(S.master);
      S.white = ruido(3, false);
      S.brown = ruido(5, true);
      S.convIn = gain(1);
      if (typeof c.createConvolver === 'function') {
        var conv = c.createConvolver(); conv.buffer = impulso(3.4);
        var lp = filt('lowpass', 3200, 0.5), cg = gain(0.55);
        S.convIn.connect(conv); conv.connect(lp); lp.connect(cg); cg.connect(S.master);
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
    if (fase !== S.fase) { S.fase = fase; S.rehalaT = fase === 'suelta' ? rr(3, 6) : 1e9; }
    if (fase === 'suelta' && suena()) {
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
    volumen: seguro(volumen), silencio: seguro(silencio),
    estado: function () { return { ctx: S.ctx ? S.ctx.state : 'sin audio', voces: S.voces, ambiente: S.ambOn, hora: S.hora, volumen: S.vol, silencio: S.mudo, fase: S.fase }; }
  };
  api.ladrido = function (dist, tipo) { return api.ladra(dist, tipo); };
  // alias en inglés que también acepta el puente de index.html
  api.shot = api.disparo; api.bark = api.ladrido; api.grunt = api.grunido; api.horn = api.caracola;
  api.update = api.actualizar; api.start = api.iniciar;
  W.MonteriaSonido = api;
})();
