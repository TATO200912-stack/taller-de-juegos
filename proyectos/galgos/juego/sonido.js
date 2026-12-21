/* Galgos en la llanura · sonido.js — agente «Juego» (equipo Claude 1)
   Todo sintetizado con WebAudio, sin archivos. Script clásico.
   window.GalgosSonido:
     iniciar()                       crea o reanuda el audio (tras un gesto del usuario)
     volumen(0..1)
     actualizar(dt, st)              cada fotograma. st:{x,y,z,yaw, vcam, viento, perros:[{x,z,v,jad,derr,suelo}], pasos:0|1|2, suelo, juego}
     suelta() golpeTrailla() voz('eh'|'anima'|'llama'|'canta', {x,z}) salta({x,z}) derrape({x,z},fuerza)
     lance({x,z},acierto) cobro() salva() aviso() boton()
     medir()                         Promise con pico y RMS de cada sonido (OfflineAudioContext)
   Sin AudioContext las funciones existen y no hacen nada. */
(function () {
  'use strict';
  const R = Math.random, rr = (a, b) => a + R() * (b - a), cl = (v, a, b) => v < a ? a : v > b ? b : v;

  // Un «motor» por contexto: así se mide exactamente el mismo sonido que se oye.
  function motor(c) {
    const M = { c, oy: { x: 0, z: 0, yaw: 0 } };
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -9; lim.ratio.value = 8; lim.attack.value = .004; lim.release.value = .18;
    M.sal = c.createGain(); M.sal.gain.value = .9; M.sal.connect(lim); lim.connect(c.destination);
    M.sfx = c.createGain(); M.sfx.gain.value = 1.8; M.sfx.connect(M.sal); M.amb = c.createGain(); M.amb.gain.value = .5; M.amb.connect(M.sal);
    const n = c.sampleRate * 2, F = 2000; M.rb = c.createBuffer(1, n, c.sampleRate); M.rm = c.createBuffer(1, n, c.sampleRate);
    for (const [b, m] of [[M.rb, 0], [M.rm, 1]]) { const d = b.getChannelData(0), t = new Float32Array(n + F); let l = 0; for (let i = 0; i < n + F; i++) { const w = R() * 2 - 1; l = (l + .02 * w) / 1.02; t[i] = m ? l * 3.5 : w } for (let i = 0; i < n; i++) d[i] = i < F ? t[i] * i / F + t[n + i] * (1 - i / F) : t[i] }

    const T = () => c.currentTime;
    // destino con distancia y paneo respecto a la escucha
    function sitio(p, ref) {
      const g = c.createGain(); let k = 1, pan = 0;
      if (p) { const dx = p.x - M.oy.x, dz = p.z - M.oy.z, d = Math.hypot(dx, dz); k = 1 / (1 + Math.pow(d / (ref || 14), 1.35)); const a = Math.atan2(dx, dz) - M.oy.yaw; pan = -Math.sin(a) * cl(d / 6, 0, .85) }
      g.gain.value = k; if (c.createStereoPanner) { const q = c.createStereoPanner(); q.pan.value = pan; g.connect(q); q.connect(M.sfx) } else g.connect(M.sfx);
      g.k = k; return g;
    }
    function ruido(dst, o) { // o: t0, dur, tipo, f0, f1, Q, v, at, marron
      const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = (o.t0 || 0) + T();
      s.buffer = o.marron ? M.rm : M.rb; f.type = o.tipo || 'bandpass'; f.Q.value = o.Q || .8; f.frequency.setValueAtTime(o.f0, t); if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1, t + o.dur);
      g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(o.v, t + (o.at || .004)); g.gain.exponentialRampToValueAtTime(.0001, t + o.dur);
      s.connect(f); f.connect(g); g.connect(dst); s.start(t, R() * 1.5); s.stop(t + o.dur + .03);
    }
    function tono(dst, o) { // o: t0,dur,tipo,f:[..],v,at
      const s = c.createOscillator(), g = c.createGain(), t = (o.t0 || 0) + T(); s.type = o.tipo || 'sine';
      s.frequency.setValueAtTime(o.f[0], t); o.f.slice(1).forEach((f, i) => s.frequency.exponentialRampToValueAtTime(f, t + o.dur * (i + 1) / (o.f.length - 1)));
      g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(o.v, t + (o.at || .008)); g.gain.exponentialRampToValueAtTime(.0001, t + o.dur);
      s.connect(g); g.connect(dst); s.start(t); s.stop(t + o.dur + .03);
    }
    // voz corta por formantes: garganta (sierra + soplo) y tres filtros que se mueven; no dice palabras
    function garganta(dst, o) {
      const t = T() + (o.t0 || 0), s = c.createOscillator(), s2 = c.createOscillator(), vib = c.createOscillator(), vg = c.createGain(), g = c.createGain(), so = c.createBufferSource(), sg = c.createGain();
      s.type = 'sawtooth'; s2.type = 'triangle'; vib.frequency.value = 5.6; vg.gain.value = o.p[0] * .012; vib.connect(vg); vg.connect(s.frequency); vg.connect(s2.frequency);
      for (const q of [s, s2]) { q.frequency.setValueAtTime(o.p[0], t); o.p.slice(1).forEach((f, i) => q.frequency.linearRampToValueAtTime(f, t + o.dur * (i + 1) / (o.p.length - 1))) }
      so.buffer = M.rb; sg.gain.value = .06; so.connect(sg);
      g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(o.v, t + .035); g.gain.setValueAtTime(o.v, t + o.dur * .55); g.gain.exponentialRampToValueAtTime(.0001, t + o.dur);
      o.fm.forEach(([a, b, Q, v]) => { const f = c.createBiquadFilter(), k = c.createGain(); f.type = 'bandpass'; f.Q.value = Q; f.frequency.setValueAtTime(a, t); f.frequency.linearRampToValueAtTime(b, t + o.dur * .7); k.gain.value = v; s.connect(f); s2.connect(f); sg.connect(f); f.connect(k); k.connect(g) });
      g.connect(dst); for (const q of [s, s2, vib, so]) { q.start(t); q.stop(t + o.dur + .05) }
      ruido(g, { t0: o.t0, dur: .06, f0: 1400, v: .10 });
    }
    const E = [[480, 520, 7, 1.5], [1750, 1800, 9, .9], [2500, 2500, 9, .35]], A = [[560, 760, 6, 1.5], [1500, 1200, 8, .9], [2500, 2600, 9, .3]], O = [[620, 460, 7, 1.5], [1150, 820, 8, .8], [2400, 2400, 9, .22]];
    const S = {
      suelta() { const d = sitio(); ruido(d, { dur: .05, f0: 3200, Q: 2, v: .55 }); ruido(d, { t0: .03, dur: .16, f0: 900, f1: 260, v: .7 }); tono(d, { dur: .14, f: [190, 70], v: .5 }); for (let i = 0; i < 5; i++) ruido(d, { t0: .1 + i * .075, dur: .07, f0: 420 - i * 30, v: .42 - i * .06, marron: 1, tipo: 'lowpass' }); tono(d, { t0: .015, dur: .22, f: [2350, 2280], v: .07 }) },
      golpeTrailla() { const d = sitio(); ruido(d, { dur: .09, f0: 700, f1: 300, v: .34 }); tono(d, { dur: .06, f: [150, 90], v: .2 }) },
      voz(q, p) { const d = sitio(p, 30), v = .34, b = rr(.92, 1.08), n = R() * 3 | 0;
        // varias maneras de decir lo mismo, sin palabras: el galguero no suena siempre igual
        if (q === 'silba') { for (const [t0, a, z, du] of [[0, 1900, 2350, .22], [.3, 2350, 1700, .36]]) tono(d, { t0, dur: du, f: [a * b, z * b], v: .1, at: .02 }); return }
        if (q === 'celebra') { garganta(d, { dur: .22, p: [210 * b, 300 * b], fm: A, v }); garganta(d, { t0: .28, dur: .48, p: [250 * b, 340 * b, 260 * b], fm: E, v: v * 1.1 }); if (n) garganta(d, { t0: .85, dur: .3, p: [230 * b, 290 * b], fm: A, v: v * .9 }); return }
        if (n === 1 && q === 'anima') { garganta(d, { dur: .14, p: [230 * b, 280 * b], fm: E, v }); garganta(d, { t0: .2, dur: .14, p: [230 * b, 290 * b], fm: E, v }); garganta(d, { t0: .4, dur: .3, p: [250 * b, 330 * b, 240 * b], fm: A, v }); return }
        if (n === 2 && q === 'anima') { garganta(d, { dur: .5, p: [190 * b, 280 * b, 300 * b, 220 * b], fm: O, v }); return }
        if (n === 1 && q === 'llama') { tono(d, { dur: .25, f: [1800 * b, 2400 * b], v: .1, at: .02 }); garganta(d, { t0: .35, dur: .5, p: [220 * b, 280 * b, 200 * b], fm: O, v }); return }
        if (n === 2 && q === 'eh') { garganta(d, { dur: .2, p: [200 * b, 260 * b], fm: A, v }); garganta(d, { t0: .24, dur: .2, p: [200 * b, 250 * b], fm: A, v: v * .9 }); return }
        if (q === 'eh') garganta(d, { dur: .26, p: [175 * b, 235 * b, 190 * b], fm: E, v }); else if (q === 'anima') { garganta(d, { dur: .17, p: [205 * b, 265 * b], fm: A, v }); garganta(d, { t0: .23, dur: .34, p: [235 * b, 315 * b, 230 * b], fm: A, v: v * 1.05 }) } else if (q === 'llama') { garganta(d, { dur: .62, p: [215 * b, 300 * b, 285 * b, 205 * b], fm: O, v }); garganta(d, { t0: .78, dur: .5, p: [235 * b, 290 * b, 200 * b], fm: O, v: v * .9 }) } else garganta(d, { dur: .42, p: [190 * b, 290 * b, 270 * b], fm: E, v }) },
      salta(p) { const d = sitio(p, 22); for (let i = 0; i < 7; i++) ruido(d, { t0: i * .07, dur: .09, f0: rr(1500, 3200), v: .5 - i * .05 }); ruido(d, { dur: .3, f0: 500, f1: 1800, v: .4 }) },
      derrape(p, f) { const d = sitio(p, 16); f = f || 1; ruido(d, { dur: .42, f0: 1300, f1: 380, Q: .6, v: .5 * f, at: .03 }); ruido(d, { dur: .3, f0: 200, v: .55 * f, marron: 1, tipo: 'lowpass' }) },
      lance(p, ok) { const d = sitio(p, 18); ruido(d, { dur: .16, f0: 600, f1: 1700, v: .38, at: .05 }); ruido(d, { t0: .16, dur: .16, f0: 260, v: .85, marron: 1, tipo: 'lowpass' }); if (ok) ruido(d, { t0: .2, dur: .25, f0: 900, f1: 400, v: .3 }) },
      cobro() { const d = sitio(); [294, 370, 440].forEach((f, i) => { tono(d, { t0: i * .13, dur: .9, f: [f, f], v: .15, tipo: 'triangle', at: .02 }); tono(d, { t0: i * .13, dur: .6, f: [f * 2, f * 2], v: .035 }) }) },
      salva() { const d = sitio();[392, 330].forEach((f, i) => tono(d, { t0: i * .2, dur: .8, f: [f, f * .995], v: .13, tipo: 'triangle', at: .03 })) },
      aviso() { const d = sitio(); tono(d, { dur: .16, f: [523, 523], v: .16, tipo: 'triangle' }); tono(d, { t0: .12, dur: .22, f: [659, 659], v: .14, tipo: 'triangle' }) },
      boton() { const d = sitio(); tono(d, { dur: .05, f: [330, 260], v: .12, tipo: 'triangle' }) },
      zancada(p, v, suelo) { const d = sitio(p, 9); if (d.k < .02) return; const k = cl(v / 16, .25, 1), seco = suelo === 'rastrojo' ? 1 : suelo === 'camino' ? .7 : .45; for (let i = 0; i < 2; i++) { const t0 = i * .055; ruido(d, { t0, dur: .085, f0: 170 * rr(.85, 1.15), v: .75 * k, marron: 1, tipo: 'lowpass' }); ruido(d, { t0: t0 + .008, dur: .055, f0: rr(1700, 2900), v: .22 * k * seco }) } },
      pisa(p, k, suelo) { const d = sitio(p, 9); if (d.k < .025) return; k = cl(k, .15, 1.2); const seco = suelo === 'rastrojo' ? 1 : suelo === 'camino' ? .7 : .45; ruido(d, { dur: .08, f0: 175 * rr(.82, 1.2), v: .62 * k, marron: 1, tipo: 'lowpass' }); ruido(d, { t0: .006, dur: .05, f0: rr(1700, 2900), v: .17 * k * seco }) },
      jadeo(p, k) { const d = sitio(p, 7); if (d.k < .03) return; ruido(d, { dur: .13, f0: 900, f1: 1500, Q: 1.6, v: .17 * k, at: .03 }); ruido(d, { t0: .15, dur: .15, f0: 1100, f1: 650, Q: 1.4, v: .24 * k, at: .03 }) },
      casco(p, k, suelo) { const d = sitio(p, 12); if (d.k < .02) return; const du = suelo === 'camino' ? 1 : suelo === 'rastrojo' ? .5 : .28; ruido(d, { dur: .11, f0: 125 * rr(.88, 1.12), v: 1.0 * k, marron: 1, tipo: 'lowpass' }); tono(d, { dur: .055, f: [rr(190, 230), 95], v: .22 * k }); ruido(d, { t0: .004, dur: .035, f0: rr(850, 1250), Q: 2.5, v: .5 * k * du }); if (du < .9) ruido(d, { t0: .012, dur: .08, f0: rr(1900, 2700), v: .1 * k }) },
      resoplido(p, k) { const d = sitio(p, 9); for (let i = 0; i < 7; i++) ruido(d, { t0: i * .055, dur: .07, f0: 420 - i * 22, Q: 1.3, v: .34 * k * (1 - i * .1), at: .012 }); ruido(d, { dur: .5, f0: 1500, f1: 700, v: .1 * k, at: .05 }) },
      montar() { const d = sitio(); ruido(d, { dur: .22, f0: 340, f1: 520, Q: 4, v: .3, at: .06 }); ruido(d, { t0: .32, dur: .28, f0: 480, f1: 300, Q: 5, v: .28, at: .08 }); ruido(d, { t0: .62, dur: .12, f0: 180, v: .5, marron: 1, tipo: 'lowpass' }) },
      paso(suelo, r) { const d = sitio(); ruido(d, { dur: .1, f0: 210, v: .3 * r, marron: 1, tipo: 'lowpass' }); ruido(d, { dur: .11, f0: rr(1600, 2700), v: (suelo === 'rastrojo' ? .13 : .06) * r, at: .012 }) },
      alondra(k) { const g = c.createGain(), pn = c.createStereoPanner ? c.createStereoPanner() : null; g.gain.value = k; if (pn) { pn.pan.value = rr(-.8, .8); g.connect(pn); pn.connect(M.amb) } else g.connect(M.amb); let t = 0; const n = 14 + R() * 16 | 0; let f = rr(3100, 4000); for (let i = 0; i < n; i++) { if (R() < .25) f = rr(2900, 4600); const du = rr(.045, .1); tono(g, { t0: t, dur: du, f: [f * rr(.9, 1), f * rr(1.02, 1.2), f * rr(.88, 1)], v: .17, at: .01 }); t += du + rr(.012, .05) } },
      perdiz(k) { const g = c.createGain(), pn = c.createStereoPanner ? c.createStereoPanner() : null; g.gain.value = k; if (pn) { pn.pan.value = rr(-.9, .9); g.connect(pn); pn.connect(M.amb) } else g.connect(M.amb); let t = 0; const n = 4 + R() * 4 | 0; for (let i = 0; i < n; i++) { for (const [q, u, w] of [[0, .05, .7], [.075, .05, .7], [.16, .15, 1]]) { ruido(g, { t0: t + q, dur: u, f0: 1750, f1: 1250, Q: 5, v: .7 * w, at: .012 }); tono(g, { t0: t + q, dur: u, f: [980, 760], v: .12 * w, tipo: 'sawtooth', at: .01 }) } t += rr(.4, .5) } }
    };
    // capas continuas: brisa del llano y aire de la carrera
    function capa(b, tipo, f0, Q) { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; s.loop = true; f.type = tipo; f.frequency.value = f0; f.Q.value = Q; g.gain.value = 0; s.connect(f); f.connect(g); g.connect(M.amb); s.start(); return { f, g } }
    M.brisa = capa(M.rm, 'lowpass', 420, .3); M.silbo = capa(M.rb, 'bandpass', 700, 1.2); M.carr = capa(M.rb, 'bandpass', 480, .5);
    M.S = S; return M;
  }

  let M = null, vol = .8, tA = 3, tP = 9, tPaso = 0, ra = 0, cas = 0, tR = 6; const fase = [];
  const N = { ctx: null };
  N.iniciar = () => { try { if (!M) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; N.ctx = new C(); M = motor(N.ctx); N.volumen(vol) } if (N.ctx.state === 'suspended') N.ctx.resume() } catch (e) { M = null } };
  N.volumen = v => { vol = cl(+v || 0, 0, 1); if (M) M.sal.gain.setTargetAtTime(vol * 1.1, M.c.currentTime, .05) };
  const listo = () => M && M.c.state === 'running';
  for (const k of ['suelta', 'golpeTrailla', 'voz', 'salta', 'derrape', 'lance', 'cobro', 'salva', 'aviso', 'boton', 'montar', 'resoplido', 'pisa']) N[k] = (...a) => { if (listo()) try { M.S[k](...a) } catch (e) { } };
  N.actualizar = (dt, st) => {
    if (!listo() || !st) return; try {
      const t = M.c.currentTime; M.oy.x = st.x; M.oy.z = st.z; M.oy.yaw = st.yaw; ra += (R() - .5) * dt * 1.6; ra = cl(ra, -.4, .4);
      const w = cl(st.viento || .4, 0, 1), vc = cl((st.vcam || 0) / 16, 0, 1.1);
      M.brisa.g.gain.setTargetAtTime(.16 + .22 * w * (1 + ra), t, .4); M.silbo.g.gain.setTargetAtTime(.008 + .018 * w * (1 + ra * 2), t, .5); M.silbo.f.frequency.setTargetAtTime(620 + 260 * ra, t, .6);
      M.carr.g.gain.setTargetAtTime(.13 * vc * vc, t, .15); M.carr.f.frequency.setTargetAtTime(380 + 520 * vc, t, .2);
      tA -= dt; if (tA < 0) { tA = rr(4, 11); M.S.alondra(rr(.35, .9)) } tP -= dt; if (tP < 0) { tP = rr(14, 32); M.S.perdiz(rr(.25, .7)) }
      if (st.pasos) { tPaso -= dt * (st.pasos === 2 ? 1.75 : 1); if (tPaso < 0) { tPaso = .5; M.S.paso(st.suelo, st.pasos === 2 ? 1.2 : .8) } }
      // cascos: cuatro golpes al paso, dos dobles al trote y tres seguidos al galope
      if (st.caballo) { const q = st.caballo, v = q.v, B = v > 6.5 ? [0, .17, .34, .37] : v > 2.8 ? [0, .03, .5, .53] : [0, .25, .5, .75], a = cas % 1; if (v > .25) { cas += dt * (v > 6.5 ? 1.25 + v * .055 : v > 2.8 ? 1.05 + v * .09 : .35 + v * .33); const b = cas % 1; for (const g of B) if (a <= b ? g >= a && g < b : g >= a || g < b) M.S.casco(q, cl(.35 + v * .045, 0, 1), q.suelo) } tR -= dt * (v > 8 ? 1.8 : 1) * (q.ag < 40 ? 1.8 : 1); if (tR < 0) { tR = rr(9, 22); M.S.resoplido(q, v > 8 ? .7 : 1) } }
      (st.perros || []).slice(0, 4).forEach((p, i) => {
        const f = fase[i] || (fase[i] = { z: 0, j: R() }); if (p.v > 2 && !st.sucesos) { f.z += dt * (1.2 + p.v * .135); if (f.z > 1) { f.z %= 1; M.S.zancada(p, p.v, p.suelo) } }
        if (p.jad > .15) { f.j += dt * (2 + p.jad * 1.5); if (f.j > 1) { f.j = 0; M.S.jadeo(p, .4 + p.jad * .6) } }
      });
    } catch (e) { }
  };
  N.medir = async () => {
    const O = window.OfflineAudioContext, sal = {}, casos = { suelta: s => s.suelta(), golpeTrailla: s => s.golpeTrailla(), voz_eh: s => s.voz('eh'), voz_anima: s => s.voz('anima'), voz_llama: s => s.voz('llama'), voz_canta: s => s.voz('canta'), salta_10m: s => s.salta({ x: 0, z: 10 }), derrape_5m: s => s.derrape({ x: 0, z: 5 }, 1), lance_5m: s => s.lance({ x: 0, z: 5 }, true), cobro: s => s.cobro(), salva: s => s.salva(), aviso: s => s.aviso(), zancada_4m: s => s.zancada({ x: 0, z: 4 }, 16, 'rastrojo'), jadeo_4m: s => s.jadeo({ x: 0, z: 4 }, 1), paso: s => s.paso('rastrojo', 1), casco_2m: s => s.casco({ x: 0, z: 2 }, 1, 'rastrojo'), resoplido: s => s.resoplido({ x: 0, z: 1 }, 1), montar: s => s.montar(), alondra: s => s.alondra(.8), perdiz: s => s.perdiz(.6), ambiente: (s, m) => { m.brisa.g.gain.value = .3; m.silbo.g.gain.value = .017 }, viento_carrera: (s, m) => { m.brisa.g.gain.value = .3; m.carr.g.gain.value = .13 } };
    for (const k in casos) { const c = new O(1, 44100 * 2, 44100), m = motor(c); m.sal.gain.value = .88; casos[k](m.S, m); const d = (await c.startRendering()).getChannelData(0); let p = 0, e = 0, n = 0; for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > p) p = a; if (a > .002) { e += a * a; n++ } } const dB = v => +(20 * Math.log10(v || 1e-6)).toFixed(1); sal[k] = { pico: dB(p), rms: dB(Math.sqrt(e / (n || 1))) } }
    return sal;
  };
  window.GalgosSonido = N;
})();
