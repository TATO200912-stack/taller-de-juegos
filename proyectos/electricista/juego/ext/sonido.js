// Voltio — El electricista del barrio · ext/sonido.js (equipo «Claude 2»)
// Música, ambiente de barrio, Bar Paco, zumbido de los cuadros y tormenta. Todo sintetizado con WebAudio, sin archivos.
// Expone window.VoltioSonido = { silenciado, volumen, silenciar(bool), estado(), motor(), crearMotor(ac, opts) }
(function () {
  'use strict';

  var CLAVE_OPC = 'voltio-opciones';   // compartida con movil.js (campo «volumen», 0..1)
  var CLAVE_MUDO = 'voltio-sonido';
  var SR = 24000;                      // frecuencia de los bucles sintetizados

  function limita(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* =====================================================================
     BUCLES: se generan con cola sobrante y se funden con el principio, para que no haya clic al repetir
     ===================================================================== */
  function bucle(ac, canales, n) {
    var b = ac.createBuffer(canales.length, n, SR);
    canales.forEach(function (x, c) {
      var d = b.getChannelData(c), f = x.length - n;
      for (var i = 0; i < n; i++) {
        if (i < f) { var a = i / f * Math.PI / 2; d[i] = x[i] * Math.sin(a) + x[n + i] * Math.cos(a); }
        else d[i] = x[i];
      }
    });
    return b;
  }
  function normaliza(canales, rms) {
    var s = 0, n = 0;
    canales.forEach(function (x) { for (var i = 0; i < x.length; i++) s += x[i] * x[i]; n += x.length; });
    var k = rms / (Math.sqrt(s / n) || 1);
    canales.forEach(function (x) { for (var i = 0; i < x.length; i++) x[i] *= k; });
    return canales;
  }
  function ruidoGrave(azar, n) {       // ruido marrón sin componente continua: tráfico, coches y truenos
    var x = new Float32Array(n), v = 0, dc = 0;
    for (var i = 0; i < n; i++) { v = v * 0.992 + (azar() * 2 - 1) * 0.1; dc += (v - dc) * 0.002; x[i] = v - dc; }
    return x;
  }
  function ruidoLluvia(azar, n) {      // siseo + gotas sueltas
    var x = new Float32Array(n), a = 0, gota = 0;
    for (var i = 0; i < n; i++) {
      var r = azar() * 2 - 1;
      a += (r - a) * 0.55;
      if (azar() < 0.004) gota = 0.6 + azar() * 1.4;
      gota *= 0.986;
      x[i] = a * 0.55 + r * gota * 0.5;
    }
    return x;
  }
  // Murmullo: varias «voces» (diente de sierra por formantes que cambian en cada sílaba). No se entiende nada, a propósito.
  function creaMurmullo(ac, azar) {
    var OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    var dura = 13, cola = 1.5, oc = new OAC(2, Math.round((dura + cola) * SR), SR);
    var VOCALES = [[700, 1200], [480, 1850], [320, 2200], [500, 950], [350, 800]];
    for (var v = 0; v < 8; v++) voz(v);
    function voz(v) {
      var f0 = v % 2 === 0 ? 95 + azar() * 40 : 170 + azar() * 60;
      var o = oc.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f0;
      var g = oc.createGain(); g.gain.value = 0;
      var p = oc.createStereoPanner ? oc.createStereoPanner() : oc.createGain();
      if (p.pan) p.pan.value = (v / 7 * 2 - 1) * 0.75;
      var F = [0, 1].map(function (k) {
        var b = oc.createBiquadFilter(); b.type = 'bandpass'; b.Q.value = 5 + k * 3; b.frequency.value = VOCALES[0][k];
        var h = oc.createGain(); h.gain.value = k ? 0.45 : 1;
        o.connect(b); b.connect(h); h.connect(g); return b;
      });
      g.connect(p); p.connect(oc.destination);
      var t = azar() * 1.5;
      while (t < dura + cola) {
        var silabas = 4 + Math.floor(azar() * 10), tono = f0 * (0.95 + azar() * 0.2);
        for (var s = 0; s < silabas; s++) {
          var d = 0.11 + azar() * 0.13, voc = VOCALES[Math.floor(azar() * 5)], nivel = 0.4 + azar() * 0.6;
          F[0].frequency.setTargetAtTime(voc[0], t, 0.025); F[1].frequency.setTargetAtTime(voc[1], t, 0.025);
          o.frequency.setTargetAtTime(tono * (1.08 - 0.16 * s / silabas + azar() * 0.08), t, 0.04);
          g.gain.setTargetAtTime(nivel, t, 0.02); g.gain.setTargetAtTime(0.05, t + d * 0.6, 0.03);
          t += d;
        }
        g.gain.setTargetAtTime(0, t, 0.05);
        t += 0.4 + azar() * 2.2;
      }
      o.start(0);
    }
    return new Promise(function (ok, mal) {
      oc.oncomplete = function (e) { ok(e.renderedBuffer); };
      var r = oc.startRendering(); if (r && r.catch) r.catch(mal);
    }).then(function (b) {
      return bucle(ac, normaliza([b.getChannelData(0), b.getChannelData(1)], 0.1), dura * SR);
    });
  }

  /* =====================================================================
     MOTOR: capas continuas + sucesos sueltos programados con antelación.
     Sirve igual con un AudioContext que con un OfflineAudioContext (así se puede medir).
     ===================================================================== */
  var ACORDES_DIA = [[146.83, 220, 277.18, 329.63], [123.47, 185, 220, 293.66], [98, 196, 246.94, 369.99], [110, 220, 246.94, 329.63],
                     [146.83, 220, 277.18, 369.99], [92.5, 185, 220, 329.63], [98, 196, 293.66, 369.99], [110, 196, 246.94, 329.63]];
  var ESCALA_DIA = [293.66, 329.63, 369.99, 440, 493.88, 587.33, 659.26];
  var ACORDES_NOCHE = [[123.47, 185, 220, 293.66], [98, 146.83, 246.94, 293.66], [82.41, 164.81, 196, 293.66], [92.5, 185, 220, 277.18]];
  var ESCALA_NOCHE = [246.94, 293.66, 329.63, 369.99, 440];
  var COMPAS = 6, ANTELACION = 0.6, MAX_SUCESOS = 40;

  function crearMotor(ac, opts) {
    opts = opts || {};
    var azar = opts.azar || Math.random;
    var M = { ac: ac, buses: {}, sucesos: 0, maxSucesos: 0, cuenta: {}, niveles: {} };
    var ultimos = [];

    // Cambia un parámetro con suavidad, y solo si de verdad cambia (para no llenar su línea de tiempo)
    function mover(param, v, tc) {
      for (var i = 0; i < ultimos.length; i++) {
        if (ultimos[i].p !== param) continue;
        var antes = ultimos[i].v;
        if (v === antes || (v !== 0 && Math.abs(antes - v) <= Math.max(0.0005, Math.abs(v) * 0.01))) return;
        ultimos[i].v = v; param.setTargetAtTime(v, ac.currentTime, tc); return;
      }
      ultimos.push({ p: param, v: v }); param.setTargetAtTime(v, ac.currentTime, tc);
    }
    function gan(v, destino) { var g = ac.createGain(); g.gain.value = v; if (destino) g.connect(destino); return g; }
    function filtro(tipo, f, q, destino) {
      var b = ac.createBiquadFilter(); b.type = tipo; b.frequency.value = f; b.Q.value = q; if (destino) b.connect(destino); return b;
    }
    function paneo(v, destino) {
      if (!ac.createStereoPanner) return gan(1, destino);
      var p = ac.createStereoPanner(); p.pan.value = v; p.connect(destino); return p;
    }
    function fuente(buf, destino) {
      var s = ac.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(destino); s.start(0, azar() * buf.duration); return s;
    }
    function osc(tipo, f, destino) { var o = ac.createOscillator(); o.type = tipo; o.frequency.value = f; o.connect(destino); return o; }
    // Los nodos que se quedan van siempre en estéreo: si el número de canales cambia al ir y venir sucesos, Chrome reinicia
    // retardos y filtros y se oye un clic.
    function fijo(n) { n.channelCount = 2; n.channelCountMode = 'explicit'; return n; }
    // Suceso con principio y fin: al acabar se desconecta todo
    function suceso(nombre, fuentes, nodos, t0, t1) {
      var quedan = fuentes.length;
      M.sucesos++; M.maxSucesos = Math.max(M.maxSucesos, M.sucesos); M.cuenta[nombre] = (M.cuenta[nombre] || 0) + 1;
      fuentes.forEach(function (f) {
        f.onended = function () {
          f.onended = null; f.disconnect();
          if (--quedan === 0) { nodos.forEach(function (n) { n.disconnect(); }); M.sucesos--; }
        };
        if (f.buffer) f.start(t0, azar() * f.buffer.duration); else f.start(t0);
        f.stop(t1);
      });
    }

    // ---- salida: mezcla → tope suave (recto hasta 0,5; solo actúa si algo se desmadra) → volumen ----
    var volumen = fijo(gan(opts.volumen == null ? 1 : opts.volumen, opts.destino || ac.destination));
    var tope = ac.createWaveShaper(), curva = new Float32Array(2049);
    for (var i = 0; i < 2049; i++) {
      var x = i / 1024 - 1, a = Math.abs(x);
      curva[i] = a <= 0.5 ? x : (x < 0 ? -1 : 1) * (0.5 + 0.25 * Math.tanh((a - 0.5) / 0.25));
    }
    tope.curve = curva; fijo(tope).connect(volumen);
    var mezcla = fijo(gan(0, tope));         // entra con fundido al empezar; baja con diálogos y pausa
    var exterior = fijo(gan(1, mezcla)), pared = fijo(filtro('lowpass', 16000 * Math.min(1, ac.sampleRate / 44100), 0.5, exterior));   // lo de la calle se apaga al entrar en casa
    var ABIERTO = pared.frequency.value;
    M.volumen = volumen; M.mezcla = mezcla;

    // ---- música ----
    var musica = M.buses.musica = fijo(gan(0.45, mezcla));
    // Eco con cuatro tomas y sin realimentación: en un bucle de nodos, Chrome cambia el orden de cálculo al desconectar sucesos y da un clic
    var envio = fijo(gan(0.45)), brillo = fijo(filtro('lowpass', 1800, 0.3)); envio.connect(brillo);
    [[0.42, 1, -0.5], [0.73, 0.7, 0.5], [1.15, 0.38, -0.5], [1.46, 0.27, 0.5]].forEach(function (x) {
      var d = fijo(ac.createDelay(2)); d.delayTime.value = x[0]; brillo.connect(d); d.connect(gan(x[1], paneo(x[2], musica)));
    });
    var compas = 0, proxCompas = 0;

    function acorde(t, noche) {
      var lista = noche ? ACORDES_NOCHE : ACORDES_DIA, notas = lista[compas % lista.length];
      var f = filtro('lowpass', noche ? 420 : 600, 0.4, musica), g = gan(0, f), fs = [], fin = t + COMPAS + 3;
      f.connect(envio);
      f.frequency.setValueAtTime(noche ? 420 : 600, t); f.frequency.linearRampToValueAtTime(noche ? 620 : 1050, t + 3); f.frequency.linearRampToValueAtTime(450, fin);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.03, t + 2.2); g.gain.setValueAtTime(0.03, t + COMPAS - 0.6); g.gain.linearRampToValueAtTime(0, fin - 0.05);
      notas.forEach(function (n, k) {
        var o1 = osc('triangle', n, g), o2 = osc(k ? 'sawtooth' : 'sine', n, g);
        o1.detune.value = -4; o2.detune.value = 5; fs.push(o1, o2);
      });
      suceso('acorde', fs, [f, g], t, fin);
      // unas pocas notas sueltas encima, con huecos
      var esc = noche ? ESCALA_NOCHE : ESCALA_DIA, grado = Math.floor(azar() * esc.length);
      for (var p = 0; p < 8; p++) {
        if (azar() > (noche ? 0.22 : 0.42)) continue;
        grado = limita(grado + Math.floor(azar() * 5) - 2, 0, esc.length - 1);
        nota(t + p * COMPAS / 8, esc[grado], 0.035 + azar() * 0.02);
      }
      compas++;
    }
    function nota(t, f, v) {
      var pn = paneo(azar() * 0.6 - 0.3, musica), g = gan(0, pn), h = gan(0.18, g), o = osc('sine', f, g), o2 = osc('sine', f * 2, h);
      pn.connect(envio);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.015); g.gain.setTargetAtTime(0, t + 0.015, 0.4);
      g.gain.setValueAtTime(v * Math.exp(-5), t + 2.015); g.gain.linearRampToValueAtTime(0, t + 2.1);
      suceso('nota', [o, o2], [pn, g, h], t, t + 2.15);
    }

    // ---- tráfico lejano y coches que pasan ----
    var nG = Math.round(9 * SR), grave = bucle(ac, normaliza([ruidoGrave(azar, nG + SR)], 0.2), nG);
    var trafico = M.buses.trafico = fijo(gan(0, pared));
    var traF = filtro('lowpass', 260, 0.3, trafico); fuente(grave, traF);
    osc('sine', 0.07, gan(60, traF.frequency)).start();
    var coches = M.buses.coches = fijo(gan(0, pared));
    function coche(t) {
      var d = 6 + azar() * 4, lado = azar() < 0.5 ? -1 : 1, m = t + d * 0.5;
      var pn = paneo(0, coches), g = gan(0, pn), f = filtro('lowpass', 220, 0.5, g), s = ac.createBufferSource();
      s.buffer = grave; s.loop = true; s.connect(f);
      s.playbackRate.setValueAtTime(1.5, t); s.playbackRate.linearRampToValueAtTime(1.2, t + d);
      f.frequency.setValueAtTime(220, t); f.frequency.linearRampToValueAtTime(750 + azar() * 300, m); f.frequency.linearRampToValueAtTime(200, t + d);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05, t + d * 0.3); g.gain.linearRampToValueAtTime(0.2, m);
      g.gain.linearRampToValueAtTime(0.04, t + d * 0.75); g.gain.linearRampToValueAtTime(0, t + d - 0.02);
      if (pn.pan) { pn.pan.setValueAtTime(-0.8 * lado, t); pn.pan.linearRampToValueAtTime(0.8 * lado, t + d); }
      suceso('coche', [s], [pn, g, f], t, t + d);
    }

    // ---- pájaros (de día) y grillos (noche sin tormenta) ----
    var pajaros = M.buses.pajaros = fijo(gan(0, pared)), grillos = M.buses.grillos = fijo(gan(0, pared));
    function pio(g, o, t, d, f1, f2, v) {
      o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + d);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + d * 0.25); g.gain.linearRampToValueAtTime(0, t + d);
    }
    function pajaro(t) {
      var pn = paneo(azar() * 1.7 - 0.85, pajaros), g = gan(0, pn), o = osc('sine', 3000, g), v = 0.02 + azar() * 0.04, u = t, tipo = azar(), k, n, f;
      if (tipo < 0.45) {                // gorrión: píos cortos
        n = 2 + Math.floor(azar() * 5); f = 3600 + azar() * 900;
        for (k = 0; k < n; k++) { pio(g, o, u, 0.07, f * 1.15, f * (0.8 + azar() * 0.1), v); u += 0.13 + azar() * 0.12; }
      } else if (tipo < 0.75) {         // carbonero: dos tonos alternos
        n = 3 + Math.floor(azar() * 3); f = 3300 + azar() * 500;
        for (k = 0; k < n; k++) { pio(g, o, u, 0.1, f * 1.25, f * 1.22, v); pio(g, o, u + 0.13, 0.13, f, f * 0.97, v); u += 0.31; }
      } else {                          // mirlo: frase aflautada
        n = 4 + Math.floor(azar() * 4);
        for (k = 0; k < n; k++) { f = 1700 + azar() * 1100; var d = 0.12 + azar() * 0.18; pio(g, o, u, d, f, f * (0.8 + azar() * 0.5), v); u += d + 0.03; }
      }
      suceso('pajaro', [o], [pn, g], t, u + 0.25);
    }
    function grillo(t) {
      var pn = paneo(azar() * 1.6 - 0.8, grillos), g = gan(0, pn), f = 3900 + azar() * 500, o = osc('sine', f, g), n = 4 + Math.floor(azar() * 5), v = 0.012 + azar() * 0.015, u = t;
      for (var k = 0; k < n; k++) { for (var j = 0; j < 3; j++) pio(g, o, u + j * 0.045, 0.036, f, f * 0.99, v); u += 0.42; }
      suceso('grillo', [o], [pn, g], t, u);
    }

    // ---- Bar Paco ----
    var barPan = paneo(0, mezcla), barF = fijo(filtro('lowpass', 750, 0.4, barPan)), bar = M.buses.bar = fijo(gan(0, barF));
    M.listo = creaMurmullo(ac, azar).then(function (b) { M.buffers.murmullo = b; fuente(b, bar); }).catch(function (e) { console.warn('[sonido] murmullo', e); });
    function tintineo(t) {
      var g = gan(0, bar), f = 2100 + azar() * 900, v = 0.02 + azar() * 0.03;
      var fs = [1, 1.52, 2.43].map(function (r) { return osc('sine', f * r, g); });
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.003); g.gain.setTargetAtTime(0, t + 0.003, 0.07);
      g.gain.setValueAtTime(v * Math.exp(-6), t + 0.423); g.gain.linearRampToValueAtTime(0, t + 0.45);
      suceso('tintineo', fs, [g], t, t + 0.5);
    }

    // ---- zumbido de red (50 Hz y armónicos) ----
    var zumPan = paneo(0, mezcla), zumbido = M.buses.zumbido = gan(0, zumPan), zumF = filtro('lowpass', 900, 0.5, zumbido);
    [['sine', 50, 0.25], ['sine', 100, 0.5], ['sawtooth', 100, 0.12], ['sine', 200, 0.16], ['sine', 300, 0.08]].forEach(function (z) { osc(z[0], z[1], gan(z[2], zumF)).start(); });

    // ---- tormenta ----
    var nL = Math.round(7 * SR), lluBuf = bucle(ac, normaliza([ruidoLluvia(azar, nL + SR), ruidoLluvia(azar, nL + SR)], 0.12), nL);
    var lluvia = M.buses.lluvia = fijo(gan(0, pared)); fuente(lluBuf, filtro('highpass', 250, 0.4, lluvia));
    var truenos = M.buses.truenos = fijo(gan(0, pared));
    function trueno(t) {
      var cerca = azar(), d = 5 + azar() * 3, v = 0.45 + cerca * 0.35;
      var pn = paneo(azar() - 0.5, truenos), g = gan(0, pn), f = filtro('lowpass', 200, 0.4, g), s = ac.createBufferSource();
      s.buffer = grave; s.loop = true; s.playbackRate.value = 0.8; s.connect(f);
      f.frequency.setValueAtTime(250 + cerca * 900, t); f.frequency.exponentialRampToValueAtTime(90, t + d);
      var u = t, n = 4 + Math.floor(azar() * 4), paso = (d - 1.2) / n;
      g.gain.setValueAtTime(0, t);
      for (var k = 0; k < n; k++) {      // retumbos que se van apagando
        var q = v * Math.pow(0.72, k) * (0.7 + azar() * 0.3);
        g.gain.linearRampToValueAtTime(q, u + (k ? paso * 0.35 : 0.06 + (1 - cerca) * 0.3)); g.gain.linearRampToValueAtTime(q * 0.35, u + paso * 0.95); u += paso;
      }
      g.gain.linearRampToValueAtTime(0, t + d - 0.02);
      suceso('trueno', [s], [pn, g, f], t, t + d);
    }

    // ---- reloj: cada capa con su próxima cita ----
    var citas = {};
    function cita(nombre, activa, min, max, primera, hacer) {
      var ahora = ac.currentTime;
      if (!activa) { delete citas[nombre]; return; }
      if (citas[nombre] == null) citas[nombre] = ahora + primera;
      if (citas[nombre] > ahora + ANTELACION) return;
      if (M.sucesos < MAX_SUCESOS) hacer(Math.max(citas[nombre], ahora + 0.03));
      citas[nombre] = Math.max(citas[nombre], ahora) + min + azar() * (max - min);
    }

    // e = { noche, tormenta, dentro, bar 0..1, barDentro, barPan, zumbido 0..1, zumPan, atenua 0..1 }
    M.tick = function (e) {
      var N = M.niveles;
      N.musica = e.tormenta ? 0.32 : 0.45;
      N.trafico = e.tormenta ? 0.05 : e.noche ? 0.06 : 0.1;
      N.coches = e.tormenta ? 0 : e.noche ? 0.4 : 0.8;
      N.pajaros = e.noche ? 0 : 1;
      N.grillos = e.noche && !e.tormenta ? 1 : 0;
      N.bar = 0.4 * e.bar;
      N.zumbido = 0.1 * e.zumbido;
      N.lluvia = e.tormenta ? 0.34 : 0;
      N.truenos = e.tormenta ? 1 : 0;
      mover(mezcla.gain, e.atenua, 0.35);
      mover(pared.frequency, e.dentro ? 850 : ABIERTO, 0.18); mover(exterior.gain, e.dentro ? 0.6 : 1, 0.18);
      mover(musica.gain, N.musica, 1.5); mover(trafico.gain, N.trafico, 1.2); mover(coches.gain, N.coches, 1);
      mover(pajaros.gain, N.pajaros, 0.8); mover(grillos.gain, N.grillos, 1.5);
      mover(bar.gain, N.bar, 0.3); mover(barF.frequency, e.barDentro ? 5000 : 750, 0.25);
      mover(zumbido.gain, N.zumbido, 0.12);
      mover(lluvia.gain, N.lluvia, 1.6); mover(truenos.gain, N.truenos, N.truenos ? 0.05 : 1.5);
      if (barPan.pan) mover(barPan.pan, e.barPan, 0.12);
      if (zumPan.pan) mover(zumPan.pan, e.zumPan, 0.12);

      var ahora = ac.currentTime;
      if (proxCompas < ahora + ANTELACION) { var t = Math.max(proxCompas, ahora + 0.05); acorde(t, e.noche); proxCompas = t + COMPAS; }
      cita('pajaro', !e.noche, 1.2, 5, 1, pajaro);
      cita('grillo', e.noche && !e.tormenta, 1.5, 4, 3, grillo);
      cita('coche', !e.tormenta, e.noche ? 25 : 12, e.noche ? 50 : 28, 6, coche);
      cita('tintineo', e.bar > 0.15, 2, 8, 1, tintineo);
      cita('trueno', e.tormenta, 11, 26, 3, trueno);
    };
    M.buffers = { grave: grave, lluvia: lluBuf };
    return M;
  }

  /* =====================================================================
     QUÉ DEBE SONAR: se mira el juego unas 10 veces por segundo
     ===================================================================== */
  var mot = null, ac = null, ultimo = 0, juego = null;

  function panHacia(dx, dz, yaw) {       // izquierda -, derecha +, según adónde mira el jugador
    var d = Math.hypot(dx, dz); if (d < 0.01) return 0;
    return limita((dx * Math.cos(yaw) - dz * Math.sin(yaw)) / d, -1, 1) * 0.7 * Math.min(1, d / 1.5);
  }
  function observa(ctx) {
    var P = ctx.player, w = ctx.world, st = (ctx.missions && ctx.missions.state) || {}, ui = ctx.ui || {};
    var noche = w.night != null ? !!w.night : !!st.night;
    var e = { noche: noche, tormenta: noche && st.missionIndex === 6, dentro: false, bar: 0, barDentro: false, barPan: 0, zumbido: 0, zumPan: 0, atenua: 1 };
    var b = w.bounds, casa = w.houses && w.houses.casa2, fachada = casa ? casa.door.z : -7;
    var enBarrio1 = !b || (P.x >= b.minX - 3 && P.x <= b.maxX + 3 && P.z >= b.minZ - 3 && P.z <= b.maxZ + 3);
    e.dentro = enBarrio1 && P.z < fachada - 0.1;
    if (casa && enBarrio1) {
      var dx = casa.door.x - P.x, dz = casa.door.z - P.z, d = Math.hypot(dx, dz);
      e.barDentro = e.dentro && Math.abs(dx) < 5;
      if (e.barDentro) e.bar = 1;
      else { var c = limita(1 - d / 13, 0, 1); e.bar = 0.6 * c * c * (e.dentro ? 0.35 : 1); e.barPan = panHacia(dx, dz, P.yaw); }
      if (noche) e.bar *= 0.5;           // con el apagón queda menos gente
    }
    for (var i = 0; i < w.spots.length; i++) {
      var s = w.spots[i];
      if (s.kind !== 'cuadro' && !/_(cuadro|inversor|cargador)$/.test(s.id)) continue;
      var sx = s.x - P.x, sz = s.z - P.z, q = limita(1 - Math.hypot(sx, sz) / 6, 0, 1);
      if (!q) continue;
      q *= q;
      if (/^c\d_/.test(s.id) && !e.dentro) q *= 0.4;                             // al otro lado de la fachada
      var br = st.breakers && st.breakers[s.house]; if (br && !br[0]) q *= 0.4;  // IGA bajado: solo zumba la acometida
      if (q > e.zumbido) { e.zumbido = q; e.zumPan = panHacia(sx, sz, P.yaw); }
    }
    if (ui.isPaused && ui.isPaused()) e.atenua = 0.35;
    else if (ui.isBusy && ui.isBusy()) e.atenua = 0.65;
    return e;
  }

  /* =====================================================================
     VOLUMEN, SILENCIO Y BOTÓN
     ===================================================================== */
  function lee(k) { try { return JSON.parse(localStorage.getItem(k) || 'null') || {}; } catch (e) { return {}; } }
  function guarda(k, o) { try { localStorage.setItem(k, JSON.stringify(o)); } catch (e) {} }
  function volValido(v) { return typeof v === 'number' && isFinite(v) ? limita(v, 0, 1) : null; }
  function calla(p) { if (p && p.catch) p.catch(function () {}); }

  var S = window.VoltioSonido = {
    silenciado: !!lee(CLAVE_MUDO).silenciado,
    volumen: 1,
    silenciar: function (si) { S.silenciado = !!si; guarda(CLAVE_MUDO, { silenciado: S.silenciado }); aplica(); },
    motor: function () { return mot; },
    crearMotor: crearMotor,
    observa: function () { return juego && observa(juego); },
    estado: function () {
      return mot ? { contexto: ac.state, sucesos: mot.sucesos, maxSucesos: mot.maxSucesos, cuenta: mot.cuenta, niveles: mot.niveles } : null;
    }
  };
  var v0 = volValido(lee(CLAVE_OPC).volumen); if (v0 != null) S.volumen = v0;

  function recibeVolumen(v) {
    if (v == null || v === S.volumen) return;
    S.volumen = v;
    if (v > 0 && S.silenciado) { S.silenciado = false; guarda(CLAVE_MUDO, { silenciado: false }); }
    aplica();
  }
  window.addEventListener('voltio-opciones', function (e) { recibeVolumen(volValido(e.detail && e.detail.volumen)); });

  function mudo() { return S.silenciado || S.volumen === 0; }
  function alterna() {                  // con el volumen a cero en Opciones, quitar el silencio no serviría: se abre Opciones
    if (S.volumen === 0 && window.VoltioOpciones && window.VoltioOpciones.abrir) window.VoltioOpciones.abrir();
    else S.silenciar(!S.silenciado);
  }
  var parar = 0;
  function aplica() {
    pinta();
    if (!ac) return;
    mot.volumen.gain.setTargetAtTime(mudo() ? 0 : S.volumen * S.volumen, ac.currentTime, 0.05);
    clearTimeout(parar);
    if (document.hidden) calla(ac.suspend());      // en silencio o con la pestaña oculta el audio se detiene (no gasta batería)
    else if (mudo()) parar = setTimeout(function () { calla(ac.suspend()); }, 500);
    else calla(ac.resume());
  }

  // Los efectos de ui.js tienen su propio audio: con el silencio puesto, simplemente no se lanzan
  function envuelveEfectos(sfx) {
    if (!sfx || sfx.__voltioSonido) return;
    Object.defineProperty(sfx, '__voltioSonido', { value: true });
    Object.keys(sfx).forEach(function (k) {
      var f = sfx[k]; if (typeof f !== 'function') return;
      sfx[k] = function () { if (!mudo()) return f.apply(this, arguments); };
    });
  }

  var caja = null, boton;
  function creaBoton(tactil) {
    if (caja) return;
    var css = document.createElement('style');
    css.textContent =
      '#voltio-sonido{position:fixed;left:14px;bottom:14px;width:44px;height:44px;z-index:46}' +
      // en táctil, encima del joystick (o a su derecha en apaisado), a la izquierda del engranaje de movil.js; --vo-tam es su tamaño de botones
      '#voltio-sonido.tactil{left:18px;bottom:calc(42px + 140px*var(--vo-tam,1))}' +
      '@media (max-height:500px) and (orientation:landscape){#voltio-sonido.tactil{left:calc(42px + 140px*var(--vo-tam,1));bottom:12px}}' +
      '#voltio-sonido button{width:44px;height:44px;padding:9px;border-radius:12px;cursor:pointer;color:#fff;background:rgba(10,16,30,.78);border:1px solid rgba(88,166,255,.35);display:block;touch-action:manipulation}' +
      '#voltio-sonido button:hover,#voltio-sonido button:focus-visible{border-color:#ffd23f;outline:none}' +
      '#voltio-sonido.mudo button{color:#ffd23f}' +
      '#voltio-sonido svg{width:100%;height:100%;display:block}' +
      '#voltio-sonido .no,#voltio-sonido.mudo .si{display:none}#voltio-sonido.mudo .no{display:inline}' +
      '@media (max-width:900px){body.ocupado #voltio-sonido{display:none}}';   // en pantallas estrechas no tapa diálogos ni minijuegos
    document.head.appendChild(css);
    caja = document.createElement('div'); caja.id = 'voltio-sonido'; if (tactil) caja.className = 'tactil';
    caja.innerHTML = '<button type="button"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path class="si" d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/><path class="no" d="M17 9.5l5 5M22 9.5l-5 5"/></svg></button>';
    document.body.appendChild(caja);
    boton = caja.querySelector('button');
    boton.addEventListener('click', function () { alterna(); boton.blur(); });   // sin foco, para que Espacio o Intro no lo vuelvan a pulsar jugando
  }
  function pinta() {
    if (!caja) return;
    caja.classList.toggle('mudo', mudo());
    boton.setAttribute('aria-pressed', String(mudo()));
    boton.title = (mudo() ? 'Activar el sonido' : 'Silenciar') + ' (M)'; boton.setAttribute('aria-label', boton.title);
  }

  /* =====================================================================
     EXTENSIÓN
     ===================================================================== */
  var empezado = false;
  (window.VOLTIO_EXT = window.VOLTIO_EXT || []).push({
    id: 'sonido',
    start: function (ctx) {
      if (empezado) return;
      empezado = true; juego = ctx;
      creaBoton(!!(ctx.ui && ctx.ui.isTouch)); envuelveEfectos(ctx.ui && ctx.ui.sfx); pinta();
      window.addEventListener('keydown', function (e) {
        if (e.code !== 'KeyM' || e.repeat || e.ctrlKey || e.altKey || e.metaKey || (ctx.ui.isBusy && ctx.ui.isBusy())) return;
        alterna();
      });
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try { ac = new AC({ latencyHint: 'playback' }); mot = crearMotor(ac, { volumen: 0 }); }
      catch (err) { console.warn('[sonido] sin audio', err); if (ac) calla(ac.close()); ac = mot = null; return; }
      aplica();
      document.addEventListener('visibilitychange', aplica);
      // si el navegador lo dejó en espera (o el móvil lo interrumpió), el siguiente toque lo despierta
      ['pointerdown', 'keydown'].forEach(function (n) {
        window.addEventListener(n, function () { if (!mudo() && !document.hidden && ac.state !== 'running') calla(ac.resume()); }, true);
      });
    },
    update: function (dt, ctx) {
      var ahora = performance.now();     // reloj real: dt va recortado cuando hay pocos fotogramas
      if (!mot || ahora - ultimo < (ac.state === 'running' ? 100 : 1000)) return;
      ultimo = ahora;
      if (ac.state === 'running') mot.tick(observa(ctx));
      else if (!mudo() && !document.hidden) calla(ac.resume());
    }
  });
})();
