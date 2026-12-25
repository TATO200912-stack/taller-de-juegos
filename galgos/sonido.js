/* Galgos en la llanura · sonido.js — agente «Sonido» (equipo Claude 1). Ronda profesional.
   Todo es síntesis propia: los sonidos se fabrican en JS (DSP en Float32Array) la primera vez que hacen falta y
   se reproducen con WebAudio. Sin muestras ajenas (ver assets_sonido/CREDITOS.md). Script clásico.

   Mezcla:  fuentes -> emisor (filtro de aire/oclusión -> PannerNode HRTF) -> bus -> general -> compresor -> limitador -> recorte suave (< 0,9)
            buses: musica, ambiente, efectos, voces (cada uno con envío a una reverberación de llanura)

   window.GalgosSonido:
     iniciar()                       crea o reanuda el audio (tras un gesto del usuario)
     volumen(0..1)                   volumen general
     bus(nombre, 0..1) / buses()     volumen de 'musica' | 'ambiente' | 'efectos' | 'voces' (se guardan en localStorage)
     musica('menu' | 'victoria' | null)   guitarra española sintetizada; null la apaga con fundido
     calidad(0..2)                   0: paneo simple; 1-2: HRTF
     campo(W)                        W con H(x,z) y obstaculos:[{x,z,r}] para la oclusión (opcional)
     actualizar(dt, st)              cada fotograma. st:{x,y?,z,yaw, vcam, viento, hora?, pueblo?:{x,z}, perros:[{x,z,v,jad,suelo}],
                                     liebre?:{x,z,v}, pasos:0|1|2, suelo, trailla?, sucesos, caballo:{x,z,v,mon,ag,suelo,al?}}
     suelta() golpeTrailla() voz(q, {x,z}?) salta({x,z}) derrape({x,z},fuerza) lance({x,z},acierto) cobro() salva() aviso() boton()
     mordida(pos, fuerza)            el galgo muerde la liebre (sobrio: chasquido, golpe, rodar, gruñido, chillido breve, jadeo)
     cobro(pos)                      con posición: el galgo sujeta la liebre, jadeo fuerte y voz de ánimo del galguero (sin posición: aviso de guitarra)
       voz q: 'eh' 'anima' 'llama' 'canta' 'celebra' 'silba' (galguero) · 'soltador' · 'juez' · 'pito' (silbato del juez)
     pisa(pos, fuerza, suelo, quien?)  una pisada (quien 'galgo' por defecto, 'liebre', 'caballo', 'humano')
     casco(pos, fuerza, suelo)       un casco del caballo desde un evento (si llega, se apaga el ritmo interno)
     cascos(cab.eventos, W.suelo)    todos los eventos 'apoyo'/'recepcion' del caballo de este fotograma
     ladrido(pos) gemido(pos) relincho(pos) resoplido(pos,k) montar() arranque(pos)  (arranque: bando de perdices)
     suelos: 'barbecho' 'siembra' 'rastrojo' 'camino' 'linde' 'charco' (y 'helada'/'agua' como charco)
     medir()                         Promise con pico y RMS de cada sonido (OfflineAudioContext)
     muestra(seg)                    Promise<AudioBuffer> con una escena de prueba renderizada sin altavoces; wav(buffer) -> ArrayBuffer
   Sin AudioContext las funciones existen y no hacen nada. */
(function () {
  'use strict';
  const R = Math.random, rr = (a, b) => a + R() * (b - a), cl = (v, a, b) => v < a ? a : v > b ? b : v, TAU = Math.PI * 2;
  const ex = Math.exp, sin = Math.sin, cos = Math.cos, pick = a => a[R() * a.length | 0], no = () => R() * 2 - 1;

  // =====================================================================================================
  // DSP en JS
  // =====================================================================================================
  function bq(t, f, Q, sr, g) {
    const w = TAU * Math.min(f, sr * .45) / sr, cs = cos(w), sn = sin(w), al = sn / (2 * (Q || .707)), A = Math.pow(10, (g || 0) / 40);
    let b0, b1, b2, a0, a1, a2;
    if (t === 'lp') { b0 = (1 - cs) / 2; b1 = 1 - cs; b2 = b0; a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al }
    else if (t === 'hp') { b0 = (1 + cs) / 2; b1 = -(1 + cs); b2 = b0; a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al }
    else if (t === 'bp') { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al }
    else { b0 = 1 + al * A; b1 = -2 * cs; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * cs; a2 = 1 - al / A } // pico
    return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0, x1: 0, x2: 0, y1: 0, y2: 0 };
  }
  function bqr(q, t, f, Q, sr, g) { const n = bq(t, f, Q, sr, g); q.b0 = n.b0; q.b1 = n.b1; q.b2 = n.b2; q.a1 = n.a1; q.a2 = n.a2 }
  function bqs(q, x) { const y = q.b0 * x + q.b1 * q.x1 + q.b2 * q.x2 - q.a1 * q.y1 - q.a2 * q.y2; q.x2 = q.x1; q.x1 = x; q.y2 = q.y1; q.y1 = y; return y }
  function filtra(x, t, f, Q, sr, g) { const q = bq(t, f, Q, sr, g); for (let i = 0; i < x.length; i++) x[i] = bqs(q, x[i]); return x }
  // resonador de Klatt (ganancia 1 en continua)
  function rso() { return { A: 0, B: 0, C: 0, y1: 0, y2: 0 } }
  function rsoSet(r, F, BW, sr) { r.C = -ex(-TAU * BW / sr); r.B = 2 * ex(-Math.PI * BW / sr) * cos(TAU * F / sr); r.A = 1 - r.B - r.C }
  function rsoS(r, x) { const y = r.A * x + r.B * r.y1 + r.C * r.y2; r.y2 = r.y1; r.y1 = y; return y }
  const nuevo = (sr, d) => new Float32Array(Math.max(8, Math.ceil(sr * d)));
  function pico(x) { let p = 0; for (let i = 0; i < x.length; i++) { const a = x[i] < 0 ? -x[i] : x[i]; if (a > p) p = a } return p }
  function escala(x, k) { for (let i = 0; i < x.length; i++) x[i] *= k; return x }
  function norma(x, p) { const m = pico(x); return m > 1e-9 ? escala(x, (p || 1) / m) : x }
  // quita continua, funde los extremos (sin clics) y normaliza
  function acaba(x, sr, p, fi) {
    let x1 = 0, y1 = 0; const k = 1 - TAU * 18 / sr; for (let i = 0; i < x.length; i++) { const y = x[i] - x1 + k * y1; x1 = x[i]; y1 = y; x[i] = y }
    const a = Math.min(x.length >> 2, Math.round(sr * (fi == null ? .0008 : fi))), b = Math.min(x.length >> 1, Math.round(sr * .006));
    for (let i = 0; i < a; i++) x[i] *= i / a; for (let i = 0; i < b; i++) x[x.length - 1 - i] *= i / b;
    return norma(x, p || .8);
  }
  function suma(n, partes) { const x = new Float32Array(n); for (const [c, w] of partes) if (c && w > 0) for (let i = 0, m = Math.min(n, c.length); i < m; i++) x[i] += c[i] * w; return x }
  function comp(n, f) { const x = new Float32Array(n); f(x); return norma(x, 1) }
  const env = (t, at, de) => t < 0 ? 0 : t < at ? t / at : ex(-(t - at) / de);
  // chasquidos: impulsos breves de ruido repartidos en el tiempo y filtrados
  function chasquidos(sr, n, num, dur, f, Q, largo, t0) {
    const x = new Float32Array(n); for (let k = 0; k < num; k++) { const t = (t0 || .002) + dur * Math.pow(R(), 1.6), a = (.25 + .75 * R()) * ex(-t / (dur * .45 + .001)), L = Math.max(2, sr * rr(.0002, largo || .0012) | 0), o = t * sr | 0; for (let j = 0; j < L && o + j < n; j++) x[o + j] += no() * a * (1 - j / L) }
    const q = bq('bp', f, Q, sr), h = bq('hp', f * .45, .7, sr); for (let i = 0; i < n; i++) x[i] = bqs(h, bqs(q, x[i])); return norma(x, 1);
  }
  // pulso glotal de Rosenberg
  function glotal(ph, oq) { const a = oq * .62; return ph < a ? .5 * (1 - cos(Math.PI * ph / a)) : ph < oq ? cos(Math.PI * .5 * (ph - a) / (oq - a)) : 0 }
  // voz genérica: fuente glotal con temblor (jitter/shimmer) + aspiración por cuatro resonadores en cascada
  function sintVoz(sr, d, o) {
    const n = Math.ceil(sr * d), x = new Float32Array(n), rs = [rso(), rso(), rso(), rso()], B = o.B || [90, 110, 170, 250], bw = o.bw || 1;
    let ph = 0, pf = o.f0(0), pa = 1, prev = 0, a = 0, h = 0; const ka = 1 - ex(-1 / (sr * (o.suave || .009))), tilt = bq('lp', o.tilt || 5200, .6, sr);
    const Fs = o.F(0).slice();
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      if ((i & 31) === 0) { const F = o.F(t); for (let k = 0; k < 4; k++) { Fs[k] += (F[k] - Fs[k]) * (o.fF || .25); rsoSet(rs[k], Fs[k], B[k] * bw, sr) } }
      ph += pf / sr; if (ph >= 1) { ph -= 1; pf = o.f0(t) * (1 + no() * (o.jit || .01)); pa = 1 + no() * (o.shim || .04) }
      const g = glotal(ph, o.oq || .6), dg = (g - prev) * sr / (pf * 4 + 1); prev = g;
      a += (o.amp(t) - a) * ka; h += ((o.asp ? o.asp(t) : 0) - h) * ka;
      let y = bqs(tilt, dg * pa * a) + no() * (h * .5 + a * g * (o.soplo || .05));
      for (let k = 0; k < 4; k++) y = rsoS(rs[k], y);
      x[i] = y;
    }
    return x;
  }
  // frases y gritos sin palabras: segmentos "a.12 l.05 h.04 _.06" con formantes de voz de hombre
  const VOC = { a: [800, 1250, 2600, 3500], e: [520, 1800, 2550, 3500], i: [320, 2200, 2950, 3600], o: [580, 920, 2500, 3400], u: [380, 780, 2400, 3300], l: [380, 1150, 2600, 3400], m: [280, 1100, 2300, 3300], n: [300, 1500, 2500, 3400], b: [260, 900, 2300, 3300], y: [300, 2100, 2900, 3500] };
  const AMP = { a: 1, e: .95, i: .85, o: 1, u: .8, l: .45, m: .32, n: .32, b: .22, y: .7 };
  function frase(sr, txt, o) {
    const S = txt.trim().split(/\s+/).map(s => ({ k: s[0], d: +s.slice(1) })); let acc = .015; for (const s of S) { s.t0 = acc; acc += s.d; s.t1 = acc } const D = acc + .14;
    for (let i = 0; i < S.length; i++) if (!VOC[S[i].k]) { let j = i; while (j < S.length && !VOC[S[j].k]) j++; if (j >= S.length) { j = i; while (j >= 0 && !VOC[S[j].k]) j-- } S[i].F = j >= 0 && j < S.length ? VOC[S[j].k] : VOC.a } else S[i].F = VOC[S[i].k];
    let ci = 0; const seg = t => { while (ci < S.length - 1 && t >= S[ci].t1) ci++; while (ci > 0 && t < S[ci].t0) ci--; return S[ci] };
    const tr = o.tracto || 1, f1 = o.grito ? 1.12 : 1, ult = S.length - 1 - [...S].reverse().findIndex(s => VOC[s.k]), P = o.P, pts = o.f0 || [[0, 1], [1, .9]], fase = R() * 6;
    const curva = u => { for (let i = 1; i < pts.length; i++) if (u <= pts[i][0]) { const a = pts[i - 1], b = pts[i], k = (u - a[0]) / (b[0] - a[0] || 1); return a[1] + (b[1] - a[1]) * k } return pts[pts.length - 1][1] };
    const fri = new Float32Array(Math.ceil(sr * D)), hs = bq('hp', 3800, .7, sr), bs = bq('bp', 6200, 1.2, sr);
    const v = sintVoz(sr, D, {
      f0: t => P * curva(t / acc) * (1 + .014 * sin(TAU * 4.7 * t + fase) + .006 * sin(TAU * 1.3 * t + fase * 2)),
      F: t => { const s = seg(t), F = s.F; return [F[0] * f1 * tr, F[1] * tr, F[2] * tr, F[3] * tr] },
      amp: t => { if (t < S[0].t0 || t > acc) return 0; const s = seg(t), i = S.indexOf(s); let a = AMP[s.k] || 0; if (i === ult) a *= 1 - .55 * cl((t - s.t0) / s.d, 0, 1); return a },
      asp: t => { if (t > acc) return 0; const s = seg(t); return s.k === 'h' ? .9 : s.k === 't' ? (t - s.t0 > .012 ? .5 : 0) : 0 },
      oq: o.grito ? .48 : .6, jit: o.jit || .012, shim: o.shim || .05, soplo: o.soplo || .06, bw: o.grito ? 1.25 : 1, tilt: o.grito ? 6500 : 4500
    });
    norma(v, 1);
    for (const s of S) if (s.k === 's' || s.k === 't') { const a = s.t0 * sr | 0, b = Math.min(fri.length, s.t1 * sr | 0); for (let i = a; i < b; i++) { const u = (i - a) / (b - a); fri[i] = (s.k === 's' ? Math.sin(Math.PI * u) : (u < .25 ? 1 - u * 3 : .1)) * no() } }
    for (let i = 0; i < fri.length; i++) fri[i] = bqs(bs, bqs(hs, fri[i]));
    return acaba(suma(v.length, [[v, 1], [norma(fri, 1), .3]]), sr, .8);
  }

  // ---------------------------------------- pisadas ----------------------------------------
  const ANIM = { galgo: { d: .15, f: 118, th: 1, td: .02, tx: .65, w: .6 }, liebre: { d: .1, f: 180, th: .8, td: .011, tx: .4, w: .3 }, caballo: { d: .3, f: 72, th: 1, td: .034, tx: .8, w: 1, casco: 1 }, humano: { d: .26, f: 98, th: .9, td: .024, tx: .75, w: .7, talon: 1 } };
  const SUELO = {
    rastrojo: { lo: .8, ck: 1, cf: 4300, cq: .7, cn: 46, gr: .12, sw: .3, du: .35 },
    barbecho: { lo: 1.15, ck: .35, cf: 5200, cq: .8, cn: 10, gr: .12, sw: 0, du: .2, te: 1 },
    siembra: { lo: .85, ck: .28, cf: 6500, cq: .8, cn: 26, gr: 0, sw: .5, du: .15 },
    camino: { lo: .9, ck: .18, cf: 3200, cq: .8, cn: 16, gr: .9, sw: 0, du: 1 },
    linde: { lo: .65, ck: .35, cf: 3600, cq: .7, cn: 18, gr: 0, sw: 1, du: .2 },
    charco: { lo: .5, ck: 0, cf: 3000, cq: 1, cn: 0, gr: 0, sw: 0, du: .3, hi: 1 }
  };
  const ALIAS = { helada: 'charco', agua: 'charco', hielo: 'charco', arroyo: 'charco', monte: 'linde', vivar: 'linde', hierba: 'linde', pradera: 'siembra' };
  const suelo = s => SUELO[s] ? s : ALIAS[s] || 'rastrojo';
  function genPisada(sr, a, s) {
    const A = ANIM[a], S = SUELO[s], d = A.d + (S.hi ? .22 : 0) + (S.te ? .06 : 0), n = Math.ceil(sr * d), f0 = A.f * rr(.88, 1.12);
    const golpe = comp(n, x => { const lp = bq('lp', A.f * 2.8, .7, sr); let ph = 0; for (let i = 0; i < n; i++) { const t = i / sr, e = env(t, .0025, A.td); ph += TAU * f0 * (1 + .8 * ex(-t / .007)) / sr; x[i] = (sin(ph) * .55 + bqs(lp, no()) * 2.2) * e } });
    const P = [[golpe, A.th * S.lo]];
    if (A.talon) { const o = (rr(.05, .085) * sr) | 0; P.push([comp(n, x => { const lp = bq('lp', A.f * 3.4, .7, sr); for (let i = o; i < n; i++) x[i] = bqs(lp, no()) * env((i - o) / sr, .002, .02) }), .6 * S.lo]) }
    if (S.du > .3 && !A.casco) P.push([comp(n, x => { const q = bq('bp', rr(1500, 2600), 1.3, sr); for (let i = 0; i < n; i++) x[i] = bqs(q, no() * env(i / sr, .0004, .003)) }), S.du * .45]);
    if (a === 'galgo' && S.du > .5) P.push([comp(n, x => { const q = bq('hp', 3500, 1, sr); for (const o of [rr(.004, .01), rr(.014, .03)]) { const k = o * sr | 0; for (let j = 0; j < sr * .002 && k + j < n; j++) x[k + j] += no() * (1 - j / (sr * .002)) } for (let i = 0; i < n; i++) x[i] = bqs(q, x[i]) }), .3]);
    if (A.casco) P.push([comp(n, x => { const q = bq('bp', rr(620, 880), 16, sr), q2 = bq('bp', rr(1300, 1700), 10, sr); for (let i = 0; i < n; i++) { const e = i < sr * .0015 ? no() : 0; x[i] = bqs(q, e) + .5 * bqs(q2, e) } }), .18 + S.du * .75]);
    if (S.ck) P.push([chasquidos(sr, n, S.cn * (A.w < .5 ? .6 : 1), d * .55, S.cf * rr(.8, 1.25), S.cq), S.ck * A.tx * .55]);
    if (S.gr) P.push([comp(n, x => { const q = bq('bp', rr(2600, 3800), .7, sr); let am = 0; for (let i = 0; i < n; i++) { if (i % 40 === 0) am = Math.pow(R(), 3); x[i] = bqs(q, no() * am) * env(i / sr, .001, .022 + A.w * .02) } }), S.gr * A.tx * .55]);
    if (S.sw) P.push([comp(n, x => { const q = bq('bp', rr(3800, 5200), .55, sr); for (let i = 0; i < n; i++) x[i] = bqs(q, no()) * env(i / sr, .008, .045) }), S.sw * A.tx * .4]);
    if (S.te) P.push([chasquidos(sr, n, 9 + A.w * 10, .11, rr(420, 700), 1.1, .004, .006), .55 * A.tx]);
    if (S.hi) {
      P.push([comp(n, x => { const m = 3 + R() * 4 | 0; for (let k = 0; k < m; k++) { const o = rr(.002, .09) * sr | 0, f = rr(2400, 7200), de = rr(.012, .05), a = rr(.4, 1); for (let i = o; i < n; i++) { const t = (i - o) / sr; x[i] += a * (sin(TAU * f * t) * ex(-t / de) + (t < .0007 ? no() * 2 : 0)) } } }), .55]);
      P.push([comp(n, x => { const q = bq('bp', 1300, .6, sr); for (let i = 0; i < n; i++) x[i] = bqs(q, no()) * env(i / sr - .01, .006, .07); const m = 3 + R() * 5 | 0; for (let k = 0; k < m; k++) { const o = rr(.02, .18) * sr | 0, fa = rr(600, 1100), L = sr * rr(.008, .018) | 0; let ph = 0; for (let j = 0; j < L && o + j < n; j++) { const u = j / L; ph += TAU * fa * (1 + u * 1.2) / sr; x[o + j] += sin(ph) * Math.sin(Math.PI * u) * .9 } } }), .6]);
    }
    return acaba(suma(n, P), sr, .8);
  }
  const VSUELO = { rastrojo: .9, barbecho: .85, siembra: .7, camino: 1, linde: .72, charco: .5 };

  // ---------------------------------------- animales ----------------------------------------
  function genLadrido(sr, gr) { // gr: 0 galgo, 1 perro grande del pueblo
    const d = gr ? rr(.24, .32) : rr(.15, .22), b = (gr ? .62 : 1) * rr(.9, 1.1), tr = gr ? .8 : 1;
    const x = sintVoz(sr, d + .05, { f0: t => b * (t < .03 ? 360 + 5200 * t : Math.max(260, 520 - (t - .03) * 900)), F: t => { const o = cl(t / .04, 0, 1); return [(400 + 480 * o) * tr, (1250 + 450 * o) * tr, 2700 * tr, 3700 * tr] }, amp: t => t < d * .75 ? 1 : Math.max(0, 1 - (t - d * .75) / (d * .25)), asp: () => .35, oq: .42, jit: .05, shim: .14, soplo: .12, bw: 1.6, tilt: 7000, suave: .004, fF: .5 });
    return acaba(x, sr, .8, .003);
  }
  function genGanido(sr) { const d = rr(.1, .16), b = rr(.9, 1.15); return acaba(sintVoz(sr, d + .04, { f0: t => b * (950 + 1800 * Math.sin(Math.PI * cl(t / d, 0, 1)) * .3), F: () => [1100, 2300, 3300, 4300], amp: t => t < d ? 1 : 0, asp: () => .2, oq: .7, jit: .02, shim: .06, bw: 1.2, tilt: 6000, suave: .004 }), sr, .8, .003) }
  function genGemido(sr) {
    const d = rr(.5, .95), b = rr(.85, 1.15), f = rr(5, 8);
    return acaba(sintVoz(sr, d + .05, { f0: t => { const u = cl(t / d, 0, 1); return b * (680 + 520 * Math.sin(Math.PI * Math.pow(u, .7)) - 120 * u) * (1 + .025 * sin(TAU * f * t)) }, F: () => [1050, 2250, 3300, 4200], B: [70, 90, 140, 200], amp: t => t < d ? Math.min(1, t / .06) * (1 - .4 * t / d) : 0, asp: () => .18, oq: .8, jit: .008, shim: .03, soplo: .1, tilt: 3500 }), sr, .8, .01);
  }
  function genJadeo(sr, fu) { // fu: 0 suave .. 1 agotado. Una espiración y una inspiración
    const n = Math.ceil(sr * .3), x = new Float32Array(n), rs = [rso(), rso(), rso()], e1 = rr(.09, .12), g = rr(.02, .04), e2 = rr(.07, .09), b = rr(.9, 1.1);
    let ph = 0; for (let i = 0; i < n; i++) {
      const t = i / sr, ins = t > e1 + g, u = ins ? (t - e1 - g) / e2 : t / e1, a = u >= 0 && u <= 1 ? Math.pow(Math.sin(Math.PI * Math.pow(u, ins ? .6 : .45)), 1.4) * (ins ? .55 : 1) : 0;
      if ((i & 31) === 0) { const F = ins ? [950, 1700, 2800] : [680, 1300, 2500]; rsoSet(rs[0], F[0] * b, 260, sr); rsoSet(rs[1], F[1] * b, 320, sr); rsoSet(rs[2], F[2] * b, 450, sr) }
      ph += TAU * 190 * b / sr; let y = no() * a + (ins ? 0 : sin(ph) * a * .25 * fu);
      y = rsoS(rs[0], y) * .6 + rsoS(rs[1], y) * .5 + rsoS(rs[2], y) * .3; x[i] = y;
    }
    return acaba(filtra(x, 'hp', 300, .7, sr), sr, .8, .004);
  }
  function genRelincho(sr) {
    const d = rr(1.2, 1.6), b = rr(.9, 1.1), cola = .35;
    const x = sintVoz(sr, d + cola + .1, {
      f0: t => { if (t < .14) return b * (420 + 4300 * t); if (t < d) { const u = (t - .14) / (d - .14); return b * (1020 - 520 * u) * (1 + .07 * sin(TAU * (13 - 5 * u) * t)) } return b * 150 },
      F: t => t < d ? [900, 1950, 3000, 4000] : [520, 1250, 2500, 3500],
      amp: t => { if (t < d) { const u = t / d, r = 11 - 4 * u; return Math.min(1, t / .05) * (1 - .55 * u) * (1 - .55 * (.5 + .5 * cos(TAU * r * t)) * cl(u * 3, 0, 1)) } if (t < d + cola) return .5 * Math.pow(Math.sin(Math.PI * 9 * (t - d)), 2) * (1 - (t - d) / cola); return 0 },
      asp: t => t < d ? .3 : .7, oq: .5, jit: .03, shim: .1, soplo: .1, bw: 1.3, tilt: 6500, suave: .006
    });
    return acaba(x, sr, .8, .01);
  }
  function genResoplido(sr) { const d = rr(.38, .55), n = Math.ceil(sr * (d + .05)), x = new Float32Array(n), q = bq('bp', rr(330, 480), 1.1, sr), h = bq('hp', 1800, .7, sr), fl = rr(28, 40); for (let i = 0; i < n; i++) { const t = i / sr, e = env(t, .015, d * .35), am = .55 + .45 * sin(TAU * fl * t + 2 * sin(TAU * 3 * t)); x[i] = bqs(q, no()) * e * am * 1.6 + bqs(h, no()) * e * .25 } return acaba(x, sr, .8, .004) }
  function genAliento(sr) { const d = rr(.13, .2), n = Math.ceil(sr * (d + .05)), x = new Float32Array(n), q = bq('lp', rr(800, 1100), .8, sr), q2 = bq('bp', 380, 1.4, sr); for (let i = 0; i < n; i++) { const t = i / sr, e = Math.pow(Math.sin(Math.PI * cl(t / d, 0, 1)), 1.5), am = .75 + .25 * sin(TAU * 22 * t); const w = no(); x[i] = (bqs(q, w) + bqs(q2, w) * .8) * e * am } return acaba(x, sr, .8, .004) }
  function genCuero(sr) { const d = rr(.16, .28), n = Math.ceil(sr * (d + .03)), x = new Float32Array(n), f = rr(480, 900); let t = .004; while (t < d) { const u = t / d, per = .009 - .0055 * Math.sin(Math.PI * u), k = t * sr | 0; if (k < n) x[k] += (.5 + .5 * Math.sin(Math.PI * u)) * (R() < .85 ? 1 : .3); t += per * rr(.7, 1.3) } const q = bq('bp', f, 9, sr), q2 = bq('bp', f * 2.3, 7, sr); for (let i = 0; i < n; i++) { const v = x[i]; x[i] = bqs(q, v) + .45 * bqs(q2, v) } return acaba(x, sr, .8, .003) }
  function metal(sr, n, o, P, de, a) { for (const [r, w] of P) { const f = o.f * r * rr(.98, 1.02), dd = de * rr(.7, 1.2) / Math.sqrt(r); for (let i = o.i; i < n; i++) { const t = (i - o.i) / sr; o.x[i] += a * w * sin(TAU * f * t) * ex(-t / dd) } } }
  function genEstribo(sr) { const n = Math.ceil(sr * .3), x = new Float32Array(n), m = 1 + R() * 3 | 0; for (let k = 0; k < m; k++) metal(sr, n, { x, i: (k * rr(.025, .06) * sr) | 0, f: rr(2000, 2500) }, [[1, 1], [1.62, .7], [2.43, .5], [3.27, .35]], .06, 1 - k * .25); return acaba(x, sr, .8, .002) }
  function genCencerro(sr) { const n = Math.ceil(sr * .9), x = new Float32Array(n), f = rr(520, 980), m = R() < .5 ? 2 : 1; for (let k = 0; k < m; k++) { const o = (k * rr(.05, .12) * sr) | 0; metal(sr, n, { x, i: o, f }, [[1, 1], [1.58, .8], [2.37, .65], [3.11, .4], [4.23, .3], [5.4, .2]], .32, k ? .5 : 1); for (let j = 0; j < sr * .002; j++) x[o + j] += no() * .6 } return acaba(filtra(x, 'pk', 1800, 1, sr, -4), sr, .8, .002) }
  function genCampana(sr, f) { // campana de iglesia: zumbido, fundamental, tercera menor, quinta, nominal...
    const d = 7.5, n = Math.ceil(sr * d), x = new Float32Array(n), P = [[.5, .55, 7], [1, .6, 5.5], [1.19, .5, 4], [1.5, .3, 3.4], [2, .45, 3], [2.5, .22, 2], [3, .16, 1.6], [4.1, .1, 1.1]];
    for (const [r, a, de] of P) for (const dt of [0, rr(.4, 1.2)]) { const fr = f * r + dt, ph = R() * TAU; for (let i = 0; i < n; i++) { const t = i / sr; x[i] += a * .5 * sin(TAU * fr * t + ph) * ex(-t / de) } }
    for (let i = 0; i < sr * .01; i++) x[i] += no() * .4 * (1 - i / (sr * .01)); return acaba(x, sr, .8, .002);
  }
  function genAlondra(sr) { // calandria/cogujada: sílabas cortas y gorjeos agudos
    const d = rr(2.5, 5), n = Math.ceil(sr * d), x = new Float32Array(n); let t = .02, ph = 0, base = rr(2800, 3800);
    while (t < d - .2) { const tipo = R(), du = tipo < .2 ? rr(.12, .25) : rr(.03, .09), a0 = base * rr(.85, 1.15), a1 = base * rr(.8, 1.4), tr = tipo < .2 ? rr(30, 55) : 0, o = t * sr | 0, L = du * sr | 0, am = rr(.5, 1);
      for (let j = 0; j < L && o + j < n; j++) { const u = j / L, f = a0 + (a1 - a0) * u + (tr ? 500 * sin(TAU * tr * j / sr) : 0); ph += TAU * f / sr; x[o + j] += (sin(ph) + .12 * sin(2 * ph)) * Math.pow(Math.sin(Math.PI * u), 2) * am }
      t += du + rr(.01, .06); if (R() < .1) t += rr(.1, .3); if (R() < .15) base = rr(2600, 4400) }
    return acaba(x, sr, .7, .01);
  }
  function genPerdiz(sr) { // perdiz roja: «chuk-chuk-chukar»
    const m = 3 + R() * 4 | 0, d = m * .46 + .3, n = Math.ceil(sr * d), x = new Float32Array(n), b = rr(.92, 1.08);
    for (let k = 0; k < m; k++) for (const [q, u, f0, f1, w] of [[0, .045, 1150, 1050, .7], [.08, .045, 1150, 1050, .7], [.17, .06, 1250, 1500, .8], [.23, .13, 1700, 1250, 1]]) {
      const o = ((k * .46 + q) * sr) | 0, L = u * sr | 0; let ph = 0; for (let j = 0; j < L && o + j < n; j++) { const v = j / L, f = b * (f0 + (f1 - f0) * v); ph += TAU * f / sr; const r = .55 + .45 * sin(TAU * 140 * j / sr); x[o + j] += (sin(ph) + .5 * sin(2 * ph) + .25 * sin(3 * ph) + no() * .35) * r * Math.sin(Math.PI * v) * w }
    }
    return acaba(filtra(x, 'bp', 1600, .6, sr), sr, .7, .005);
  }
  function genArranque(sr) { // bando de perdices: zumbido de alas y gritos de alarma
    const d = 1.8, n = Math.ceil(sr * d), x = new Float32Array(n), m = 3 + R() * 5 | 0;
    for (let k = 0; k < m; k++) { const o = rr(0, .35), du = rr(.7, 1.3), fb = rr(16, 23), q = bq('bp', rr(500, 1100), .8, sr); for (let i = o * sr | 0; i < n; i++) { const t = i / sr - o; if (t > du) break; const ph = (t * fb) % 1, e = (ph < .45 ? Math.sin(Math.PI * ph / .45) : 0) * Math.min(1, t / .05) * (1 - t / du); x[i] += bqs(q, no()) * e * 1.5 } }
    for (let k = 0; k < 2; k++) { const o = rr(.05, .5) * sr | 0, L = .09 * sr | 0; let ph = 0; for (let j = 0; j < L && o + j < n; j++) { const u = j / L; ph += TAU * (2100 - 600 * u) / sr; x[o + j] += (sin(ph) + .4 * sin(2 * ph)) * Math.sin(Math.PI * u) * .5 } }
    return acaba(x, sr, .8, .005);
  }
  function genGrajo(sr) { const d = rr(.28, .4), b = rr(.9, 1.1); return acaba(sintVoz(sr, d + .05, { f0: t => b * (430 + 80 * Math.sin(Math.PI * t / d)), F: () => [1150, 1750, 2700, 3500], amp: t => t < d ? Math.min(1, t / .02) * (1 - .4 * t / d) : 0, asp: () => .3, oq: .4, jit: .08, shim: .2, soplo: .2, bw: 1.6, tilt: 6000 }), sr, .8, .005) }

  // ---------------------------------------- golpes y sucesos ----------------------------------------
  function genSuelta(sr) {
    const n = Math.ceil(sr * .75), x = new Float32Array(n);
    metal(sr, n, { x, i: 0, f: rr(2600, 3100) }, [[1, 1], [1.47, .6], [2.2, .5], [2.9, .3]], .05, 1);           // mosquetón
    for (let k = 0; k < 4; k++) metal(sr, n, { x, i: ((.04 + k * rr(.035, .06)) * sr) | 0, f: rr(3200, 4600) }, [[1, 1], [1.53, .6], [2.31, .4]], .03, .5 - k * .08); // cadenilla
    const golpes = comp(n, y => { const lp = bq('lp', 260, .7, sr); for (const o of [.08, .14, .2, .27, .33, .41]) { const k = o * sr | 0; for (let i = k; i < n; i++) { const t = (i - k) / sr; if (t > .06) break; y[i] += bqs(lp, no()) * env(t, .002, .015) * rr(.6, 1) } } });
    const tierra = chasquidos(sr, n, 60, .5, 3000, .7, .0015, .08), soplo = comp(n, y => { const q = bq('bp', 700, .7, sr); for (let i = 0; i < n; i++) { const t = i / sr; bqr(q, 'bp', 500 + 2200 * cl(t / .4, 0, 1), .8, sr); y[i] = bqs(q, no()) * env(t - .05, .12, .2) } });
    return acaba(suma(n, [[norma(x, 1), .55], [golpes, 1], [tierra, .35], [soplo, .25]]), sr, .8);
  }
  function genTrailla(sr) { const n = Math.ceil(sr * .2), x = comp(n, y => { const q = bq('bp', rr(700, 1000), 1.2, sr); for (let i = 0; i < n; i++) y[i] = bqs(q, no()) * env(i / sr, .002, .025) }), m = new Float32Array(n); metal(sr, n, { x: m, i: (.01 * sr) | 0, f: rr(2800, 3600) }, [[1, 1], [1.5, .5], [2.3, .3]], .04, 1); const g = comp(n, y => { let ph = 0; for (let i = 0; i < n; i++) { const t = i / sr; ph += TAU * (150 - 60 * t / .2) / sr; y[i] = sin(ph) * env(t, .003, .03) } }); return acaba(suma(n, [[x, 1], [norma(m, 1), .35], [g, .6]]), sr, .8) }
  function genDerrape(sr) {
    const d = rr(.38, .5), n = Math.ceil(sr * (d + .1)), ra = comp(n, y => { const q = bq('bp', 1800, .8, sr); let am = 0; for (let i = 0; i < n; i++) { const t = i / sr; if ((i & 31) === 0) { bqr(q, 'bp', 1800 - 1400 * cl(t / d, 0, 1), .8, sr); am = .4 + .6 * Math.pow(R(), 2) } y[i] = bqs(q, no()) * am * env(t, .03, d * .55) } });
    const sp = chasquidos(sr, n, 90, d, 3500, .6, .0012, .02), lo = comp(n, y => { const lp = bq('lp', 200, .7, sr); for (let i = 0; i < n; i++) y[i] = bqs(lp, no()) * env(i / sr, .02, d * .4) });
    return acaba(suma(n, [[ra, 1], [sp, .4], [lo, .9]]), sr, .8);
  }
  function genLance(sr) {
    const n = Math.ceil(sr * .55), so = comp(n, y => { const q = bq('bp', 400, .9, sr); for (let i = 0; i < n; i++) { const t = i / sr; if ((i & 31) === 0) bqr(q, 'bp', 400 + 1400 * cl(t / .16, 0, 1), .9, sr); y[i] = t < .17 ? bqs(q, no()) * Math.pow(t / .17, 2) : bqs(q, no()) * ex(-(t - .17) / .02) } });
    const go = comp(n, y => { const lp = bq('lp', 190, .7, sr); let ph = 0; for (let i = 0; i < n; i++) { const t = i / sr - .16; if (t < 0) continue; ph += TAU * (110 - 40 * Math.min(1, t / .1)) / sr; y[i] = (bqs(lp, no()) * 2 + sin(ph)) * env(t, .003, .05) } });
    return acaba(suma(n, [[so, .55], [go, 1], [chasquidos(sr, n, 40, .2, 2800, .7, .0012, .17), .35]]), sr, .8);
  }
  function genSalta(sr) {
    const n = Math.ceil(sr * .6), cr = chasquidos(sr, n, 140, .35, 3800, .6, .0015, .003), sw = comp(n, y => { const q = bq('bp', 2500, .5, sr); for (let i = 0; i < n; i++) y[i] = bqs(q, no()) * env(i / sr, .02, .12) }), pa = comp(n, y => { const lp = bq('lp', 380, .7, sr); for (const o of [.03, .1, .17, .25]) { const k = o * sr | 0; for (let i = k; i < n && i < k + sr * .05; i++) y[i] += bqs(lp, no()) * env((i - k) / sr, .002, .012) } });
    return acaba(suma(n, [[cr, 1], [sw, .45], [pa, .7]]), sr, .8);
  }
  function genMontar(sr) { const n = Math.ceil(sr * 1), c1 = genCuero(sr), c2 = genCuero(sr), e = genEstribo(sr), go = comp(n, y => { const lp = bq('lp', 170, .7, sr), k = .62 * sr | 0; for (let i = k; i < n; i++) y[i] = bqs(lp, no()) * env((i - k) / sr, .004, .05) }), x = new Float32Array(n); for (let i = 0; i < c1.length && i < n; i++) x[i] += c1[i] * .9; const o2 = .3 * sr | 0; for (let i = 0; i < c2.length && i + o2 < n; i++) x[i + o2] += c2[i] * .8; const o3 = .1 * sr | 0; for (let i = 0; i < e.length && i + o3 < n; i++) x[i + o3] += e[i] * .35; return acaba(suma(n, [[x, 1], [go, .9]]), sr, .8) }
  // mordida: chasquido de mandíbula (dientes que cierran) con golpe sordo de hocico
  function genMordida(sr) { const n = Math.ceil(sr * .14), cl1 = comp(n, y => { const q = bq('bp', rr(2300, 3200), 3, sr), q2 = bq('bp', rr(900, 1300), 4, sr); for (const o of [0, rr(.006, .012)]) { const k = o * sr | 0; for (let j = 0; j < sr * .0012; j++) y[k + j] += no() * (1 - j / (sr * .0012)) } for (let i = 0; i < n; i++) { const v = y[i]; y[i] = bqs(q, v) + .7 * bqs(q2, v) } }), go = comp(n, y => { const lp = bq('lp', 320, .7, sr); for (let i = 0; i < n; i++) y[i] = bqs(lp, no()) * env(i / sr, .002, .02) }); return acaba(suma(n, [[cl1, 1], [go, .6]]), sr, .8, .0002) }
  function genGrunido(sr) { const d = rr(.3, .45), b = rr(.9, 1.1); return acaba(sintVoz(sr, d + .05, { f0: t => b * (105 + 25 * Math.sin(Math.PI * t / d)) * (1 + .08 * sin(TAU * 23 * t)), F: () => [520, 1150, 2400, 3400], amp: t => t < d ? Math.min(1, t / .03) * (1 - .3 * t / d) * (.7 + .3 * sin(TAU * 18 * t)) : 0, asp: () => .45, oq: .45, jit: .07, shim: .2, soplo: .2, bw: 1.5, tilt: 3500 }), sr, .8, .006) }
  function genChillido(sr) { const d = rr(.16, .24), b = rr(.92, 1.08); return acaba(sintVoz(sr, d + .04, { f0: t => b * (1500 + 500 * Math.sin(Math.PI * cl(t / d, 0, 1))), F: () => [1700, 3000, 4200, 5200], amp: t => t < d ? Math.min(1, t / .015) * (1 - t / d) : 0, asp: () => .35, oq: .55, jit: .04, shim: .1, soplo: .15, bw: 1.6, tilt: 7000, suave: .004 }), sr, .7, .004) }
  function genRueda(sr) { const d = rr(.55, .75), n = Math.ceil(sr * d), go = comp(n, y => { const lp = bq('lp', 240, .7, sr); for (const o of [0, rr(.12, .18), rr(.28, .36), rr(.42, .5)]) { const k = o * sr | 0, a = rr(.5, 1); for (let i = k; i < n && i < k + sr * .07; i++) y[i] += bqs(lp, no()) * env((i - k) / sr, .003, .02) * a } }), ra = comp(n, y => { const q = bq('bp', 1300, .7, sr); let am = 0; for (let i = 0; i < n; i++) { if ((i & 63) === 0) am = .3 + .7 * Math.pow(R(), 2); y[i] = bqs(q, no()) * am * env(i / sr, .03, d * .45) } }); return acaba(suma(n, [[go, 1], [ra, .55], [chasquidos(sr, n, 70, d * .8, 3200, .6, .0012, .01), .35]]), sr, .8) }
  function genTic(sr) { const n = Math.ceil(sr * .06), x = comp(n, y => { const q = bq('bp', 1900, 4, sr), q2 = bq('bp', 520, 3, sr); for (let i = 0; i < n; i++) { const e = i < sr * .0008 ? no() : 0; y[i] = bqs(q, e) + .7 * bqs(q2, e) } }); return acaba(x, sr, .8, .0002) }
  function genSilbido(sr) { const n = Math.ceil(sr * .8), x = new Float32Array(n), b = rr(.94, 1.06), q = bq('bp', 2200, 2, sr); let ph = 0; for (let i = 0; i < n; i++) { const t = i / sr, f = b * (t < .24 ? 1900 + 450 * t / .24 : t < .32 ? 0 : 2350 - 650 * (t - .32) / .38), a = t < .24 ? Math.sin(Math.PI * t / .24) : t > .32 && t < .7 ? Math.sin(Math.PI * (t - .32) / .38) : 0; if (f) ph += TAU * f * (1 + .006 * sin(TAU * 6 * t)) / sr; x[i] = (sin(ph) + .04 * sin(2 * ph)) * a + bqs(q, no()) * a * .08 } return acaba(x, sr, .7, .005) }
  function genPito(sr, largo) { const d = largo ? rr(.55, .75) : rr(.18, .26), n = Math.ceil(sr * (d + .05)), x = new Float32Array(n), f = rr(2850, 3150), q = bq('bp', f, 3, sr); let ph = 0; for (let i = 0; i < n; i++) { const t = i / sr, a = t < d ? Math.min(1, t / .015) * Math.min(1, (d - t) / .03) : 0, bo = sin(TAU * rr(45, 52) * t); ph += TAU * f * (1 + .03 * bo) / sr; x[i] = (sin(ph) * (.7 + .3 * bo) + .15 * sin(2 * ph)) * a + bqs(q, no()) * a * .15 } return acaba(x, sr, .7, .003) }
  // reverberación de llanura: pocas reflexiones (lomas, linderos) y cola corta y oscura
  function genSala(sr) {
    const d = 1.9, n = Math.ceil(sr * d), L = new Float32Array(n), Rr = new Float32Array(n);
    for (const ch of [L, Rr]) { for (let k = 0; k < 9; k++) { const o = rr(.012, .16) * sr | 0; ch[o] += (R() < .5 ? -1 : 1) * rr(.2, .55) } const lp = bq('lp', 6000, .7, sr); for (let i = 0; i < n; i++) { const t = i / sr; if ((i & 63) === 0) bqr(lp, 'lp', 6500 * ex(-t / .5) + 400, .7, sr); ch[i] += bqs(lp, no()) * .28 * ex(-t / .42) * Math.min(1, t / .02) } }
    let e = 0; for (let i = 0; i < n; i++) e += L[i] * L[i] + Rr[i] * Rr[i]; const k = 1 / Math.sqrt(e / 2); escala(L, k); escala(Rr, k); return [L, Rr];
  }

  // ---------------------------------------- guitarra (Karplus-Strong ampliado) ----------------------------------------
  function cuerda(sr, f, d, o) {
    const n = Math.ceil(sr * d), y = new Float32Array(n), P = sr / f - .5; let N = Math.floor(P), fr = P - N; if (fr < .15) { N -= 1; fr += 1 }
    const C = (1 - fr) / (1 + fr), b = new Float32Array(N), lp = bq('lp', o.blando ? 1700 : 3800, .7, sr);
    for (let i = 0; i < N; i++) b[i] = bqs(lp, no()); let m = 0; for (let i = 0; i < N; i++) m += b[i]; m /= N;
    const pp = Math.max(1, Math.round(N * (o.pos || .14))), t = b.slice(); for (let i = 0; i < N; i++) b[i] = (t[i] - m) - (i >= pp ? (t[i - pp] - m) : 0);
    const T60 = o.T60 || cl(4.6 * Math.pow(110 / f, .5), 1.1, 5.5), rho = ex(-6.91 / (T60 * f)); let k = 0, prev = 0, ax = 0, ay = 0;
    for (let i = 0; i < n; i++) { const cur = b[k], av = rho * (.5 * cur + .5 * prev); prev = cur; const ap = C * av + ax - C * ay; ax = av; ay = ap; b[k] = ap; y[i] = cur; if (++k >= N) k = 0 }
    const r = Math.min(n, sr * .004 | 0); for (let i = 0; i < r; i++) y[i] *= i / r; return y;
  }
  const mf = m => 440 * Math.pow(2, (m - 69) / 12);
  function nota(L, Rr, sr, t, m, v, o) { o = o || {}; const f = mf(m), d = Math.min(o.d || 3.2, cl(4.6 * Math.pow(110 / f, .5), 1.1, 5.5) * .9), y = cuerda(sr, f, d, o), s = Math.round(t * sr), p = cl((m - 57) / 30, -.5, .5) * (o.ancho == null ? 1 : o.ancho), gl = v * Math.sqrt(.5 - p * .5), gr = v * Math.sqrt(.5 + p * .5), Lb = L.length; for (let i = 0; i < y.length; i++) { const j = s + i; if (j >= Lb) break; if (j >= 0) { L[j] += y[i] * gl; Rr[j] += y[i] * gr } } }
  function rasgueo(L, Rr, sr, t, ch, v, o) { o = o || {}; const ab = o.arriba, s = ab ? ch.slice().reverse() : ch; s.forEach((m, i) => nota(L, Rr, sr, t + i * (o.sep || .016) * rr(.8, 1.2), m, v * (ab ? .7 : 1) * rr(.85, 1.05), { pos: .2, blando: o.blando })) }
  function golpeCaja(L, Rr, sr, t, v) { const s = Math.round(t * sr), lp = bq('lp', 300, .7, sr), q = bq('bp', 1800, 2, sr); for (let i = 0; i < sr * .08; i++) { const j = s + i; if (j >= L.length) break; const e = ex(-i / sr / .018), w = no(), y = (bqs(lp, w) * 2.5 + bqs(q, w) * .6) * e * v; L[j] += y; Rr[j] += y } }
  function cuerpo(ch, sr) { for (const x of ch) { filtra(x, 'hp', 70, .7, sr); filtra(x, 'pk', 105, 1.4, sr, 5); filtra(x, 'pk', 230, 1.8, sr, 2.5); filtra(x, 'pk', 2900, 1, sr, -2); filtra(x, 'lp', 7500, .7, sr) } const p = Math.max(pico(ch[0]), pico(ch[1])); for (const x of ch) escala(x, .8 / (p || 1)); return ch }
  const AC = { Am: [45, 52, 57, 60, 64], G: [43, 50, 55, 59, 62], F: [41, 48, 53, 57, 60], E: [40, 47, 52, 56, 59, 64], Dm: [50, 57, 62, 65], E7: [40, 47, 50, 56, 59, 64], C: [48, 52, 55, 60, 64], Bb: [46, 53, 58, 62, 65], A: [45, 52, 57, 61, 64] };
  function genMenu(sr) { // por soleá lenta, cadencia andaluza en La frigio. 12 compases de 3/4 que se repiten sin costura
    const neg = .9, comp_ = neg * 3, bars = ['Am', 'G', 'F', 'E', 'Am', 'G', 'F', 'E', 'Dm', 'Am', 'E', 'E'], Lp = bars.length * comp_, cola = 4, n = Math.ceil(sr * (Lp + cola)), L = new Float32Array(n), Rr = new Float32Array(n);
    const MEL = { 4: [[0, 76], [1, 74], [2, 72]], 5: [[0, 71], [1.5, 72], [2, 74]], 6: [[0, 72], [1, 71], [2, 69]], 7: [[0, 68], [2, 71]], 8: [[0, 77], [1, 76], [2, 74]], 9: [[0, 76], [1, 72], [2, 69]], 10: [[0, 71], [1, 68], [2, 71]], 11: [[0, 64]] };
    bars.forEach((b, k) => {
      const ch = AC[b], t0 = k * comp_, mel = MEL[k], pat = [0, 2, 3, 4, 3, 2], baja = mel ? .7 : 1, hum = () => rr(-.012, .012);
      if (k === 3 || k === 11) rasgueo(L, Rr, sr, t0, ch, .55, { sep: .022, blando: 1 }); else nota(L, Rr, sr, t0 + hum(), ch[0], .8, { blando: 1, pos: .18 });
      for (let e = 1; e < 6; e++) { const i = Math.min(pat[e], ch.length - 1); nota(L, Rr, sr, t0 + e * neg / 2 + hum(), ch[i], (e === 3 ? .38 : .32) * baja * rr(.85, 1.1), { blando: 1, d: 2.2 }) }
      if (k % 2 === 1) nota(L, Rr, sr, t0 + neg * 2 + hum(), ch[1], .45, { blando: 1 });
      if (mel) for (const [bt, m] of mel) nota(L, Rr, sr, t0 + bt * neg + rr(.0, .02), m, .62 * rr(.92, 1.05), { pos: .12, d: 3 });
    });
    const s = Math.round(Lp * sr), m = n - s; for (let i = 0; i < m; i++) { L[i] += L[s + i]; Rr[i] += Rr[s + i] }
    return cuerpo([L.slice(0, s), Rr.slice(0, s)], sr);
  }
  function genVictoria(sr) { // Re menor, Do, Si bemol y La mayor rasgueados, con golpe y floreo final
    const n = Math.ceil(sr * 8.2), L = new Float32Array(n), Rr = new Float32Array(n), q = .42;
    const sec = [['Dm', 0], ['C', 1], ['Bb', 2], ['A', 3]]; for (const [c, k] of sec) { rasgueo(L, Rr, sr, k * q * 2, AC[c], .62, { sep: .014 }); rasgueo(L, Rr, sr, k * q * 2 + q, AC[c], .5, { sep: .012, arriba: 1 }); golpeCaja(L, Rr, sr, k * q * 2 + q * 1.5, .35) }
    const t1 = 8 * q; [45, 52, 57, 61, 64, 69, 73, 76].forEach((m, i) => nota(L, Rr, sr, t1 + i * .085, m, .55, { pos: .12, d: 3.6 }));
    rasgueo(L, Rr, sr, t1 + 1.05, [45, 52, 57, 61, 64, 69], .75, { sep: .024 }); golpeCaja(L, Rr, sr, t1 + 1.05, .5);
    return cuerpo([L, Rr], sr);
  }
  function genArmonicos(sr) { const n = Math.ceil(sr * 1.4), L = new Float32Array(n), Rr = new Float32Array(n); nota(L, Rr, sr, 0, 76, .5, { pos: .5, T60: 1.4, d: 1.3 }); nota(L, Rr, sr, .11, 83, .45, { pos: .5, T60: 1.2, d: 1.2 }); return cuerpo([L, Rr], sr) }
  function genCobro(sr) { const n = Math.ceil(sr * 2.6), L = new Float32Array(n), Rr = new Float32Array(n); [50, 57, 62, 66, 69, 74].forEach((m, i) => nota(L, Rr, sr, i * .07, m, .6, { pos: .14, d: 2.5 })); return cuerpo([L, Rr], sr) }
  function genSalva(sr) { const n = Math.ceil(sr * 2.2), L = new Float32Array(n), Rr = new Float32Array(n); nota(L, Rr, sr, 0, 69, .6, { blando: 1, d: 2 }); nota(L, Rr, sr, .26, 64, .6, { blando: 1, d: 2 }); nota(L, Rr, sr, .26, 52, .45, { blando: 1, d: 2 }); return cuerpo([L, Rr], sr) }

  // ---------------------------------------- voces (gritos sin palabras de máquina) ----------------------------------------
  const PAPEL = { galguero: { P: 205, tr: 1, jit: .012, shim: .05 }, soltador: { P: 178, tr: .965, jit: .02, shim: .08, soplo: .09 }, juez: { P: 142, tr: .935, jit: .015, shim: .06 } };
  const GRITOS = {
    eh: [['h.05 e.36', [[0, 1], [.25, 1.22], [1, 1.05]]], ['a.12 h.04 i.2 b.05 a.34', [[0, 1.05], [.3, 1.25], [.55, 1.2], [1, .92]]], ['e.2 _.07 h.03 e.3', [[0, 1.05], [.3, 1.15], [.45, 1.1], [1, .95]]]],
    anima: [['h.05 a.11 l.05 a.16 _.06 h.04 a.1 l.05 a.3', [[0, 1], [.3, 1.2], [.45, 1.05], [.7, 1.28], [1, 1]]], ['t.04 o.14 m.05 a.2 _.05 t.04 o.12 m.05 a.3', [[0, 1.1], [.4, 1.25], [.5, 1.1], [1, 1.15]]], ['b.04 a.13 m.06 o.18 s.09', [[0, 1], [.5, 1.3], [1, 1.1]]]],
    llama: [['e.3 o.55', [[0, 1.05], [.35, 1.3], [1, 1.05]]], ['b.05 e.42 n.1', [[0, 1], [.4, 1.25], [1, 1]]], ['e.2 _.05 h.03 o.6', [[0, 1], [.4, 1.2], [1, .95]]]],
    canta: [['a.12 h.04 i.2 b.05 a.4', [[0, 1.05], [.3, 1.25], [.55, 1.22], [1, .9]]], ['h.05 a.12 l.05 a.4', [[0, 1], [.4, 1.25], [1, .95]]]],
    celebra: [['b.05 i.08 e.5 n.1', [[0, 1], [.3, 1.3], [1, 1.05]]], ['o.16 l.05 e.5', [[0, 1.05], [.3, 1.1], [.45, 1.35], [1, 1.05]]], ['e.15 s.08 o.5', [[0, 1], [.4, 1.2], [1, 1]]]],
    soltador: [['y.06 a.42', [[0, 1.1], [.3, 1.3], [1, 1]]], ['a.12 h.04 i.2 b.05 a.42', [[0, 1], [.3, 1.2], [.55, 1.18], [1, .9]]], ['s.08 u.05 e.12 l.04 t.04 a.35', [[0, 1], [.5, 1.25], [1, 1]]]],
    juez: [['h.05 o.42', [[0, 1.05], [.3, 1.15], [1, .9]]], ['b.05 a.15 l.05 e.3', [[0, 1], [.45, 1.15], [1, .9]]]]
  };
  function genGrito(sr, q, papel) { const P = PAPEL[papel] || PAPEL.galguero, [txt, f0] = pick(GRITOS[q] || GRITOS.eh); return frase(sr, txt, { P: P.P * rr(.94, 1.07), f0, tracto: P.tr * rr(.97, 1.03), grito: 1, jit: P.jit, shim: P.shim, soplo: P.soplo }) }

  // ---------------------------------------- banco ----------------------------------------
  const GEN = {
    ladrido: [4, sr => genLadrido(sr, 0)], perrolejos: [4, sr => genLadrido(sr, 1)], ganido: [3, genGanido], gemido: [4, genGemido], jadeo: [4, sr => genJadeo(sr, .3)], jadeoF: [4, sr => genJadeo(sr, 1)],
    relincho: [2, genRelincho], resoplido: [3, genResoplido], aliento: [4, genAliento], cuero: [5, genCuero], estribo: [4, genEstribo], cencerro: [6, genCencerro],
    campana: [1, sr => genCampana(sr, 233)], campanilla: [1, sr => genCampana(sr, 349)], alondra: [3, genAlondra], perdiz: [3, genPerdiz], arranque: [2, genArranque], grajo: [3, genGrajo],
    suelta: [2, genSuelta], trailla: [3, genTrailla], derrape: [3, genDerrape], lance: [2, genLance], salta: [2, genSalta], montar: [1, genMontar], mordida: [4, genMordida], grunido: [3, genGrunido], chillido: [3, genChillido], rueda: [3, genRueda], tic: [1, genTic], silba: [2, genSilbido], pito: [2, sr => genPito(sr, 1)], pitoC: [2, sr => genPito(sr, 0)],
    sala: [1, genSala], menu: [1, genMenu], victoria: [1, genVictoria], armonicos: [1, genArmonicos], cobro: [1, genCobro], salva: [1, genSalva]
  };
  const BANCO = {};
  function datos(sr, k) {
    const c = sr + '|' + k; if (BANCO[c]) return BANCO[c];
    let nv, g; if (k.startsWith('pisa:')) { const [, a, s] = k.split(':'); nv = a === 'caballo' ? 6 : 5; g = s2 => genPisada(s2, a, s) } else { const e = GEN[k]; if (!e) return null;[nv, g] = e }
    const L = []; for (let i = 0; i < nv; i++) L.push(g(sr)); return BANCO[c] = L;
  }

  // =====================================================================================================
  // Motor WebAudio: uno por contexto, así se mide exactamente lo mismo que se oye
  // =====================================================================================================
  const TRIM = { musica: .42, ambiente: .6, efectos: 1.5, voces: 1.15 }, BUSES = Object.keys(TRIM);
  function curvaRecorte() { const N = 2048, c = new Float32Array(N), u = .62, m = .89; for (let i = 0; i < N; i++) { const x = i / (N - 1) * 2 - 1, a = Math.abs(x), y = a <= u ? a : u + (m - u) * Math.tanh((a - u) / (m - u)); c[i] = Math.sign(x) * y } return c }
  function motor(c, cal, vols) {
    const M = { c, sr: c.sampleRate, oy: { x: 0, y: 1.6, z: 0, yaw: 0, fx: 0, fz: 1 }, cal: cal == null ? 2 : cal, ab: {}, perros: [], liebre: null, cab: null, H: null, obs: null };
    const T = () => c.currentTime;
    // salida: general -> compresor de pegamento -> limitador -> ganancia -> recorte suave
    M.gen = c.createGain(); const glue = c.createDynamicsCompressor(), lim = c.createDynamicsCompressor(), fin = c.createGain(), rec = c.createWaveShaper();
    glue.threshold.value = -16; glue.knee.value = 10; glue.ratio.value = 2.5; glue.attack.value = .008; glue.release.value = .25;
    lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = .0015; lim.release.value = .12;
    fin.gain.value = .9; rec.curve = curvaRecorte(); rec.oversample = '2x';
    M.gen.connect(glue); glue.connect(lim); lim.connect(fin); fin.connect(rec); rec.connect(c.destination);
    // reverberación compartida
    M.rev = c.createConvolver(); M.rev.normalize = false; const ir = datos(M.sr, 'sala')[0], b = c.createBuffer(2, ir[0].length, M.sr); b.copyToChannel(ir[0], 0); b.copyToChannel(ir[1], 1); M.rev.buffer = b;
    const revS = c.createGain(); revS.gain.value = .55; M.rev.connect(revS); revS.connect(M.gen);
    M.bus = {}; M.env = {}; M.dir = {};
    for (const k of BUSES) { const g = c.createGain(), e = c.createGain(), d = c.createGain(), de = c.createGain(); const v = vols ? vols[k] : 1; g.gain.value = v * TRIM[k]; e.gain.value = v * TRIM[k]; g.connect(M.gen); e.connect(M.rev); d.connect(g); de.gain.value = k === 'musica' ? .25 : .12; d.connect(de); de.connect(e); M.bus[k] = g; M.env[k] = e; M.dir[k] = d }
    M.ponBus = (k, v) => { if (!M.bus[k]) return; const t = T(); M.bus[k].gain.setTargetAtTime(v * TRIM[k], t, .05); M.env[k].gain.setTargetAtTime(v * TRIM[k], t, .05) };
    // ruido continuo en estéreo para el viento (bucles largos y fundidos)
    function bucle(seg, marron) { const n = Math.ceil(M.sr * seg), F = 4000, bf = c.createBuffer(2, n, M.sr); for (let ch = 0; ch < 2; ch++) { const d = bf.getChannelData(ch), t = new Float32Array(n + F); let l = 0; for (let i = 0; i < n + F; i++) { const w = no(); l = (l + .02 * w) / 1.02; t[i] = marron ? l * 3.5 : w } for (let i = 0; i < n; i++) d[i] = i < F ? t[i] * i / F + t[n + i] * (1 - i / F) : t[i] } return bf }
    M.rb = bucle(4.3, 0); M.rm = bucle(6.1, 1);
    // ---------- emisores con posición ----------
    const pos = (P, x, y, z, s) => { const t = T(); if (P.positionX) { if (s) { P.positionX.setTargetAtTime(x, t, .03); P.positionY.setTargetAtTime(y, t, .03); P.positionZ.setTargetAtTime(z, t, .03) } else { P.positionX.setValueAtTime(x, t); P.positionY.setValueAtTime(y, t); P.positionZ.setValueAtTime(z, t) } } else P.setPosition(x, y, z) };
    function emisor(bus) {
      const f = c.createBiquadFilter(), o = c.createGain(), p = c.createPanner(), s = c.createGain(); f.type = 'lowpass'; f.frequency.value = 18000; f.Q.value = .5;
      p.panningModel = M.cal >= 1 ? 'HRTF' : 'equalpower'; p.distanceModel = 'linear'; p.rolloffFactor = 0; p.refDistance = 1; p.maxDistance = 1e5;
      f.connect(o); o.connect(p); p.connect(M.bus[bus]); o.connect(s); s.connect(M.env[bus]); return { in: f, f, o, p, s, bus, hasta: 0, x: 0, y: 0, z: 0, ocF: 1, ocG: 1, tOc: 0 };
    }
    const POOL = { efectos: [], voces: [], ambiente: [] }, NP = { efectos: 14, voces: 4, ambiente: 8 }, CLAVE = {};
    function toma(bus, hasta) { const L = POOL[bus] || POOL.efectos, now = T(); let e = L.find(q => q.hasta < now); if (!e) { if (L.length < (NP[bus] || 8)) { e = emisor(bus); L.push(e) } else e = L.reduce((a, q) => q.hasta < a.hasta ? q : a, L[0]) } e.hasta = hasta; return e }
    M.clave = k => CLAVE[k] || (CLAVE[k] = emisor('efectos'));
    // oclusión: lomas del terreno entre oyente y fuente, y arbolado/monte (obstaculos) atravesado
    function oclusion(x, y, z) {
      const o = M.oy, dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz); let F = 1, G = 1; if (d < 6) return [1, 1];
      if (M.H) { try { for (let j = 1; j < 8; j++) { const u = j / 8, px = o.x + dx * u, pz = o.z + dz * u, ly = o.y + (y - o.y) * u; if (M.H(px, pz) > ly + .3) { F = .22; G = .5; break } } } catch (e) { } }
      if (M.obs && M.obs.length) { let k = 0; for (const q of M.obs) { const ux = q.x - o.x, uz = q.z - o.z, s = (ux * dx + uz * dz) / (d * d); if (s < .08 || s > .92) continue; const ex_ = ux - dx * s, ez = uz - dz * s; if (ex_ * ex_ + ez * ez < q.r * q.r) { if (++k >= 2) break } } F *= Math.pow(.6, k); G *= Math.pow(.86, k) }
      return [F, G];
    }
    const aire = d => cl(20000 * ex(-d / 230), 650, 20000);
    function geo(p, alto) {
      let y = p.y; if (!Number.isFinite(y)) { y = M.H ? (() => { try { return M.H(p.x, p.z) } catch (e) { return M.oy.y - 1.6 } })() + .35 : M.oy.y - 1.25 } y += alto || 0;
      const d = Math.hypot(p.x - M.oy.x, y - M.oy.y, p.z - M.oy.z); return { x: p.x, y, z: p.z, d };
    }
    // reproduce un búfer: p con posición (o null = sin posición, en la cabeza del oyente)
    function suena(buf, p, o) {
      if (!buf) return null; o = o || {}; const bus = o.bus || 'efectos', t = T() + (o.t0 || 0) + .004, rate = o.rate || 1, dur = buf.duration / rate;
      const s = c.createBufferSource(); s.buffer = buf; s.playbackRate.value = rate; const g = c.createGain(); let v = o.v == null ? 1 : o.v, dst;
      if (p || o.em) {
        const em = o.em, G = em ? { x: em.x, y: em.y, z: em.z, d: Math.hypot(em.x - M.oy.x, em.y - M.oy.y, em.z - M.oy.z) } : geo(p, o.alto);
        const k = 1 / (1 + Math.pow(G.d / (o.ref || 14), 1.35)); let F = 1, Go = 1; if (em) { F = em.ocF; Go = em.ocG } else[F, Go] = oclusion(G.x, G.y, G.z);
        v *= k * Go; if (v < .002) return null;
        const e = em || toma(bus, t + dur + .15); if (!em) { pos(e.p, G.x, G.y, G.z, false); e.f.frequency.setValueAtTime(aire(G.d) * F, t); e.s.gain.setValueAtTime(cl(.1 + G.d / 140, .1, .6) * (o.seco ? .3 : 1), t) } else e.hasta = Math.max(e.hasta, t + dur);
        dst = e.in;
      } else dst = M.dir[bus];
      g.gain.value = v; s.connect(g); g.connect(dst); s.start(t); s.onended = () => { try { g.disconnect() } catch (e) { } }; return { s, g, t, dur };
    }
    function ab(k) { // AudioBuffer (variante al azar) de una clave del banco
      let L = M.ab[k]; if (!L) { const D = datos(M.sr, k); if (!D) return null; L = M.ab[k] = D.map(d => { const ch = d instanceof Float32Array ? [d] : d, bf = c.createBuffer(ch.length, ch[0].length, M.sr); ch.forEach((x, i) => bf.copyToChannel(x, i)); return bf }) }
      return pick(L);
    }
    const unico = d => { const bf = c.createBuffer(1, d.length, M.sr); bf.copyToChannel(d, 0); return bf };
    M.ab_ = ab; M.suena = suena;
    // la pisada se pega al animal más cercano (su emisor sigue al animal)
    function quienEs(p, quien) {
      let best = null, bd = 2.6; if (quien !== 'liebre') M.perros.forEach((q, i) => { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; best = 'perro' + i } });
      if ((quien === 'liebre' || !best) && M.liebre && Math.hypot(M.liebre.x - p.x, M.liebre.z - p.z) < 2.6) best = 'liebre';
      return best ? M.clave(best) : null;
    }
    const S = M.S = {
      suelta() { suena(ab('suelta'), null, { v: .9 }) },
      golpeTrailla() { suena(ab('trailla'), null, { v: 1.3, rate: rr(.92, 1.08) }) },
      voz(q, p) {
        if (q === 'silba') return suena(ab('silba'), p, { bus: 'voces', v: .5, ref: 40 });
        if (q === 'pito') return suena(ab('pito'), p || { x: M.oy.x + 40, z: M.oy.z + 25 }, { bus: 'voces', v: .7, ref: 45, alto: 1.2 });
        const papel = q === 'soltador' ? 'soltador' : q === 'juez' ? 'juez' : 'galguero', gq = papel === 'galguero' ? q : q;
        const d = genGrito(M.sr, gq, papel), bf = unico(d);
        if (!p && papel !== 'galguero') p = papel === 'juez' ? { x: M.oy.x + 35, z: M.oy.z + 30 } : { x: M.oy.x - M.oy.fx * 4 + M.oy.fz * 3, z: M.oy.z - M.oy.fz * 4 - M.oy.fx * 3 };
        return suena(bf, p, { bus: 'voces', v: p ? .95 : .5, ref: 30, alto: p ? 1.3 : 0 });
      },
      salta(p) { suena(ab('salta'), p, { v: .9, ref: 22 }); M.ansia(.25) },
      derrape(p, f) { suena(ab('derrape'), p, { v: .75 * (f || 1), ref: 16, rate: rr(.9, 1.1) }) },
      lance(p, ok) { suena(ab('lance'), p, { v: .85, ref: 18 }); if (ok) suena(ab('ganido'), p, { v: .25, ref: 14, t0: .25 }) },
      // cobro(): aviso de guitarra (sin posición, como antes). cobro(pos): el galgo sujeta la liebre, jadea fuerte y el galguero le anima
      cobro(p) { if (!p || !Number.isFinite(p.x)) return suena(ab('cobro'), null, { bus: 'efectos', v: .36 }); suena(ab('grunido'), p, { v: .35, ref: 10, t0: .1 }); for (let i = 0; i < 4; i++) suena(ab('jadeoF'), p, { v: .55, ref: 8, t0: .7 + i * .34, rate: rr(.94, 1.06) }); suena(unico(genGrito(M.sr, 'celebra', 'galguero')), null, { bus: 'voces', v: .5, t0: .9 }) },
      // mordida: chasquido de mandíbula, golpe y rodar juntos por el suelo, gruñido corto al sacudir, chillido breve y discreto, y jadeo fuerte
      mordida(p, f) { if (!p || !Number.isFinite(p.x)) return; f = cl(f == null ? .8 : f, .2, 1.3); suena(ab('mordida'), p, { v: .9 * f, ref: 14, rate: rr(.95, 1.05) }); suena(ab('lance'), p, { v: .45 * f, ref: 16, t0: .02 }); if (f > .5) suena(ab('rueda'), p, { v: .75 * f, ref: 16, t0: .08 }); suena(ab('chillido'), p, { v: .16, ref: 10, t0: .12 }); suena(ab('grunido'), p, { v: .4, ref: 10, t0: .55 }); for (let i = 0; i < 3; i++) suena(ab('jadeoF'), p, { v: .5, ref: 8, t0: 1.3 + i * .33, rate: rr(.94, 1.06) }) },
      salva() { suena(ab('salva'), null, { bus: 'efectos', v: .32 }) },
      aviso() { suena(ab('armonicos'), null, { v: .45 }) },
      boton() { suena(ab('tic'), null, { v: .4, rate: rr(.95, 1.05) }) },
      pisa(p, k, sl, quien, t0) {
        if (!p) return; quien = quien || 'galgo'; const em = quien === 'humano' ? null : quienEs(p, quien);
        const s = suelo(sl), a = ANIM[quien] ? quien : 'galgo', kk = cl(k == null ? .8 : k, .15, 1.25), base = a === 'liebre' ? .8 : a === 'caballo' ? 1 : 1.5;
        suena(ab('pisa:' + a + ':' + s), em ? null : p, { em: em || undefined, v: base * kk * VSUELO[s], ref: a === 'caballo' ? 12 : 9, rate: rr(.93, 1.07), t0, seco: 1 });
      },
      casco(p, k, sl, t0) { M.tCascoExt = T(); casco(p, k, sl, t0) },
      jadeo(p, k, fu) { suena(ab(fu ? 'jadeoF' : 'jadeo'), p, { v: .5 * k, ref: 7, rate: rr(.94, 1.06), em: p && p.em }) },
      ladrido(p, k) { suena(ab('ladrido'), p, { v: .8 * (k || 1), ref: 30, rate: rr(.95, 1.05) }) },
      gemido(p, k) { suena(ab('gemido'), p, { v: .22 * (k || 1), ref: 12, rate: rr(.95, 1.05) }) },
      relincho(p) { suena(ab('relincho'), p || M.cab, { v: .55, ref: 35, alto: .9 }) },
      resoplido(p, k) { suena(ab('resoplido'), p || M.cab, { v: .55 * (k == null ? 1 : k), ref: 10, alto: .8 }) },
      montar() { suena(ab('montar'), null, { v: .7 }) },
      arranque(p) { const q = p && Number.isFinite(p.x) ? p : { x: M.oy.x + rr(-60, 60), z: M.oy.z + rr(-60, 60) }; suena(ab('arranque'), q, { bus: 'ambiente', v: 1, ref: 30 }); suena(ab('perdiz'), { x: q.x + 6, z: q.z + 4, y: q.y }, { bus: 'ambiente', v: .5, ref: 40, t0: .5 }) },
      campana(n, ch) { const p = M.pueblo(); for (let i = 0; i < (n || 1); i++) suena(ab(ch ? 'campanilla' : 'campana'), p, { bus: 'ambiente', v: 1.6, ref: 400, t0: i * 2.6, alto: 25 }) },
      // compatibilidad con la versión anterior
      zancada(p, v, sl) { const k = cl(v / 16, .25, 1); S.pisa(p, k, sl, 'galgo'); S.pisa(p, k * .9, sl, 'galgo', .055) },
      paso(sl, r) { suena(ab('pisa:humano:' + suelo(sl)), null, { v: .62 * r * VSUELO[suelo(sl)], rate: rr(.93, 1.07) }) },
      alondra(k) { const a = rr(0, TAU), d = rr(35, 90); suena(ab('alondra'), { x: M.oy.x + sin(a) * d, z: M.oy.z + cos(a) * d, y: M.oy.y + rr(15, 35) }, { bus: 'ambiente', v: .5 * k, ref: 45 }) },
      perdiz(k) { const a = rr(0, TAU), d = rr(60, 180); suena(ab('perdiz'), { x: M.oy.x + sin(a) * d, z: M.oy.z + cos(a) * d }, { bus: 'ambiente', v: .9 * k, ref: 50 }) }
    };
    function casco(p, k, sl, t0) {
      const mon = M.cab && M.cab.mon, em = M.clave('caballo'); const s = suelo(sl);
      suena(ab('pisa:caballo:' + s), mon ? null : (p || M.cab), { em: mon ? undefined : em, v: (mon ? .55 : 1) * k * VSUELO[s], ref: 12, rate: rr(.94, 1.06), t0, seco: 1 });
    }
    M.casco = casco;
    M.pueblo = () => { const q = M.pue || { x: 1400, z: -900 }; return { x: q.x, z: q.z, y: M.oy.y + 30 } };
    // ansia: los galgos atraillados ven la liebre y gimen
    M.ansia = k => { M.perros.forEach((q, i) => { if (q.v < 3 && R() < .8) { suena(ab('gemido'), null, { em: M.clave('perro' + i), v: .2, t0: rr(.1, .5) + k }); if (R() < .4) suena(ab('ganido'), null, { em: M.clave('perro' + i), v: .3, t0: rr(.7, 1.1) }) } }) };

    // ---------- capas continuas de ambiente ----------
    function capa(bf, tipo, f0, Q, bus) { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = bf; s.loop = true; f.type = tipo; f.frequency.value = f0; f.Q.value = Q; g.gain.value = 0; s.connect(f); f.connect(g); g.connect(M.bus[bus || 'ambiente']); s.start(0, R() * 3); return { f, g } }
    M.brisa = capa(M.rm, 'lowpass', 380, .3); M.aire = capa(M.rb, 'bandpass', 900, .7); M.hierba = capa(M.rb, 'highpass', 3600, .5); M.silbo = capa(M.rb, 'bandpass', 700, 6);
    M.carr = capa(M.rb, 'bandpass', 450, .5); M.golpe = capa(M.rm, 'lowpass', 140, .7);
    // ---------- estado del paso por fotograma ----------
    const E = M.E = { tA: rr(3, 8), tP: rr(10, 25), tC: rr(20, 50), tL: rr(25, 70), tG: rr(15, 45), tPaso: 0, pie: 0, cas: 0, tR: rr(8, 20), tRel: rr(80, 200), tAl: 2, alPrev: 0, ra: 0, raT: 0, raN: 0, fase: [], hora: null, horaSim: 10.4 + R() * .4, rebano: null, tCencerro: 0, cenc: 0 };
    M.tCascoExt = -10;
    M.paso = (dt, st) => {
      dt = cl(dt || 0, 0, .1); const t = T(), o = M.oy;
      // oyente
      o.x = +st.x || 0; o.z = +st.z || 0; o.yaw = +st.yaw || 0; o.fx = sin(o.yaw); o.fz = cos(o.yaw);
      o.y = Number.isFinite(st.y) ? st.y : (M.H ? (() => { try { return M.H(o.x, o.z) + 1.6 } catch (e) { return 1.6 } })() : 1.6);
      const Ls = c.listener; if (Ls.positionX) { Ls.positionX.setTargetAtTime(o.x, t, .02); Ls.positionY.setTargetAtTime(o.y, t, .02); Ls.positionZ.setTargetAtTime(o.z, t, .02); Ls.forwardX.setTargetAtTime(o.fx, t, .02); Ls.forwardY.setValueAtTime(0, t); Ls.forwardZ.setTargetAtTime(o.fz, t, .02); Ls.upX.setValueAtTime(0, t); Ls.upY.setValueAtTime(1, t); Ls.upZ.setValueAtTime(0, t) } else { Ls.setPosition(o.x, o.y, o.z); Ls.setOrientation(o.fx, 0, o.fz, 0, 1, 0) }
      if (st.pueblo && Number.isFinite(st.pueblo.x)) M.pue = st.pueblo;
      // emisores que siguen a los animales
      M.perros = (st.perros || []).slice(0, 6); M.liebre = st.liebre || null; M.cab = st.caballo || null;
      const sigue = (k, q, alto) => { const e = M.clave(k), y = (Number.isFinite(q.y) ? q.y : (M.H ? (() => { try { return M.H(q.x, q.z) } catch (er) { return o.y - 1.6 } })() : o.y - 1.6)) + alto; e.x = q.x; e.y = y; e.z = q.z; pos(e.p, q.x, y, q.z, true); e.tOc -= dt; if (e.tOc < 0) { e.tOc = .2; const d = Math.hypot(q.x - o.x, y - o.y, q.z - o.z);[e.ocF, e.ocG] = oclusion(q.x, y, q.z); e.f.frequency.setTargetAtTime(aire(d) * e.ocF, t, .08); e.s.gain.setTargetAtTime(cl(.1 + d / 140, .1, .6) * .3, t, .1) } };
      M.perros.forEach((q, i) => sigue('perro' + i, q, .35)); if (M.liebre) sigue('liebre', M.liebre, .2);
      if (M.cab) { const q = M.cab.mon ? { x: o.x + o.fx * .5, z: o.z + o.fz * .5, y: o.y - 1.9 } : M.cab; sigue('caballo', q, M.cab.mon ? 0 : .6) }
      // viento por capas: brisa y aire según el viento y las rachas; en los oídos según la velocidad
      E.raT -= dt; if (E.raT < 0) { E.raT = rr(1.5, 5); E.raN = rr(-.45, .55) } E.ra += (E.raN - E.ra) * (1 - ex(-dt / 1.6));
      const w = cl(st.viento == null ? .4 : st.viento, 0, 1), ra = E.ra, vel = M.cab && M.cab.mon ? M.cab.v : (st.vcam || 0), vc = cl(vel / 16, 0, 1.15);
      M.brisa.g.gain.setTargetAtTime(.12 + .2 * w * (1 + ra), t, .4); M.brisa.f.frequency.setTargetAtTime(320 + 160 * w + 120 * ra, t, .5);
      M.aire.g.gain.setTargetAtTime(.02 + .05 * w * (1 + ra * 1.5), t, .5); M.hierba.g.gain.setTargetAtTime(.004 + .022 * w * cl(1 + ra * 2, 0, 2), t, .3);
      M.silbo.g.gain.setTargetAtTime(.002 + .01 * w * cl(ra * 2 + .3, 0, 1.6), t, .6); M.silbo.f.frequency.setTargetAtTime(620 + 300 * ra, t, .8);
      M.carr.g.gain.setTargetAtTime(.14 * vc * vc, t, .15); M.carr.f.frequency.setTargetAtTime(380 + 600 * vc, t, .2); M.golpe.g.gain.setTargetAtTime(.35 * vc * vc * (.7 + .3 * R()), t, .08);
      // vida del llano en invierno
      E.tA -= dt; if (E.tA < 0) { E.tA = rr(5, 14); S.alondra(rr(.35, .9)) }
      E.tP -= dt; if (E.tP < 0) { E.tP = rr(16, 40); S.perdiz(rr(.3, .8)) }
      E.tG -= dt; if (E.tG < 0) { E.tG = rr(25, 70); const a = rr(0, TAU), d = rr(80, 220), p = { x: o.x + sin(a) * d, z: o.z + cos(a) * d, y: o.y + rr(20, 50) }; for (let i = 0, m = 1 + R() * 3 | 0; i < m; i++) suena(ab('grajo'), p, { bus: 'ambiente', v: .55, ref: 50, t0: i * rr(.45, .8) }) }
      E.tL -= dt; if (E.tL < 0) { E.tL = rr(35, 90); const a = rr(0, TAU), d = rr(350, 700), p = { x: o.x + sin(a) * d, z: o.z + cos(a) * d, y: o.y }; for (let i = 0, m = 2 + R() * 6 | 0; i < m; i++) suena(ab('perrolejos'), p, { bus: 'ambiente', v: 2.2, ref: 120, t0: i * rr(.35, .9) + (R() < .2 ? 1 : 0), rate: rr(.97, 1.03) }) }
      if (!E.rebano) { const a = rr(0, TAU), d = rr(260, 480); E.rebano = { x: o.x + sin(a) * d, z: o.z + cos(a) * d, y: o.y } }
      E.tC -= dt; if (E.tC < 0) { E.tC = rr(40, 100); E.cenc = rr(8, 18); E.rebano.x += rr(-25, 25); E.rebano.z += rr(-25, 25) }
      if (E.cenc > 0) { E.cenc -= dt; E.tCencerro -= dt; if (E.tCencerro < 0) { E.tCencerro = rr(.15, .7); suena(ab('cencerro'), { x: E.rebano.x + rr(-15, 15), z: E.rebano.z + rr(-15, 15), y: E.rebano.y }, { bus: 'ambiente', v: 1.5 * rr(.4, 1), ref: 90, rate: rr(.97, 1.03) }) } }
      // campanas del pueblo según la hora (st.hora en horas; si no llega, el reloj corre un minuto por minuto)
      const h0 = E.hora; let h = Number.isFinite(st.hora) ? st.hora : (E.horaSim += dt / 3600); E.hora = h;
      if (h0 != null && h > h0 && h - h0 < .5) { if (Math.floor(h) > Math.floor(h0)) { const n = (Math.floor(h) % 12) || 12; S.campana(1, 1); suena(ab('campanilla'), M.pueblo(), { bus: 'ambiente', v: 1.3, ref: 400, t0: 1.3, alto: 25 }); for (let i = 0; i < n; i++) suena(ab('campana'), M.pueblo(), { bus: 'ambiente', v: 1.6, ref: 400, t0: 4 + i * 2.6, alto: 25 }) } else if (Math.floor(h * 2) > Math.floor(h0 * 2)) S.campana(1, 1) }
      // pasos del galguero según el suelo (con la cadena de la traílla si lleva los perros)
      if (st.pasos) { E.tPaso -= dt * (st.pasos === 2 ? 1.6 : 1); if (E.tPaso < 0) { E.tPaso = .52 * rr(.95, 1.05); const r = st.pasos === 2 ? 1.2 : .8; S.paso(st.suelo, r); if (st.trailla && R() < .35) suena(ab('estribo'), null, { v: .08, rate: rr(1.3, 1.5) }) } }
      // caballo: cascos con su andadura (si no llegan eventos), cuero, estribos y respiración acoplada al galope
      const q = M.cab; if (q) {
        const v = q.v || 0, B = v > 6.5 ? [0, .17, .34, .37] : v > 2.8 ? [0, .03, .5, .53] : [0, .25, .5, .75], a = E.cas % 1, ext = t - M.tCascoExt < 1.5;
        if (v > .25) { E.cas += dt * (v > 6.5 ? 1.25 + v * .055 : v > 2.8 ? 1.05 + v * .09 : .35 + v * .33); const b2 = E.cas % 1, cruza = g => a <= b2 ? g >= a && g < b2 : g >= a || g < b2;
          if (!ext) for (const g of B) if (cruza(g)) casco(q, cl(.35 + v * .045, 0, 1), q.suelo);
          if (cruza(0) && q.mon && v > 2.8) { suena(ab('cuero'), null, { v: .12 + .1 * cl(v / 12, 0, 1), rate: rr(.9, 1.1), t0: .03 }); if (R() < .3) suena(ab('estribo'), null, { v: .07, t0: .05 }) }
          if (cruza(.1) && v > 6.5 && q.al == null) suena(ab('aliento'), null, { em: M.clave('caballo'), v: .45 * cl(v / 14, .5, 1), rate: rr(.95, 1.05) }) }
        if (q.al != null) { if (q.al > .35 && E.alPrev <= .35) suena(ab('aliento'), null, { em: M.clave('caballo'), v: v > 6.5 ? .45 : .2, rate: rr(.9, 1.05) }); E.alPrev = q.al }
        else if (v < 2.8) { E.tAl -= dt; if (E.tAl < 0) { E.tAl = (q.ag < 40 ? 2.4 : 4.3) * rr(.85, 1.15); suena(ab('aliento'), null, { em: M.clave('caballo'), v: q.ag < 40 ? .22 : .1, rate: rr(.8, .9) }) } }
        E.tR -= dt * (v > 8 ? 1.8 : 1) * (q.ag < 40 ? 1.8 : 1); if (E.tR < 0) { E.tR = rr(10, 24); suena(ab('resoplido'), null, { em: M.clave('caballo'), v: v > 8 ? .4 : .55 }) }
        if (!q.mon && v < .5) { E.tRel -= dt; if (E.tRel < 0) { E.tRel = rr(120, 260); suena(ab('relincho'), null, { em: M.clave('caballo'), v: .7 }) } }
      }
      // galgos: zancadas de respaldo (si no hay sucesos de animales.js) y jadeo
      M.perros.forEach((p, i) => {
        const f = E.fase[i] || (E.fase[i] = { z: 0, j: R() }), em = M.clave('perro' + i);
        if (p.v > 2 && !st.sucesos) { f.z += dt * (1.2 + p.v * .135); if (f.z > 1) { f.z %= 1; const k = cl(p.v / 16, .25, 1), s = suelo(p.suelo); suena(ab('pisa:galgo:' + s), null, { em, v: .62 * k * VSUELO[s], seco: 1 }); suena(ab('pisa:galgo:' + s), null, { em, v: .55 * k * VSUELO[s], t0: .055, seco: 1 }) } }
        if (p.jad > .15) { f.j += dt * (2 + p.jad * 1.6); if (f.j > 1) { f.j = 0; suena(ab(p.jad > .6 ? 'jadeoF' : 'jadeo'), null, { em, v: .45 * (.4 + p.jad * .6), rate: rr(.94, 1.06) }) } }
      });
    };
    // ---------- música ----------
    M.mus = null;
    M.musica = (k, t0) => {
      const t = T() + (t0 || 0); if (M.mus) { const m = M.mus; m.g.gain.cancelScheduledValues(t); m.g.gain.setValueAtTime(m.g.gain.value, t); m.g.gain.linearRampToValueAtTime(0, t + 1.4); try { m.s.stop(t + 1.5) } catch (e) { } M.mus = null }
      if (!k || !GEN[k]) return; const s = c.createBufferSource(), g = c.createGain(); s.buffer = ab(k); s.loop = k === 'menu'; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + (k === 'menu' ? 1.5 : .05)); s.connect(g); g.connect(M.dir.musica); s.start(t); M.mus = { s, g, k };
      if (k !== 'menu') s.onended = () => { if (M.mus && M.mus.s === s) M.mus = null };
    };
    return M;
  }

  // =====================================================================================================
  // Fachada pública
  // =====================================================================================================
  const LSg = (k, d) => { try { const v = localStorage.getItem('galgos-snd-' + k); return v == null ? d : +v } catch (e) { return d } }, LSs = (k, v) => { try { localStorage.setItem('galgos-snd-' + k, v) } catch (e) { } };
  let M = null, vol = .8, cal = 2, W = null; const vols = {}; for (const k of BUSES) vols[k] = cl(LSg(k, 1), 0, 1);
  const N = { ctx: null };
  N.iniciar = () => {
    try {
      if (!M) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; N.ctx = new C({ latencyHint: 'interactive' }); M = motor(N.ctx, cal, vols); if (W) N.campo(W); N.volumen(vol); precalienta() }
      if (N.ctx.state === 'suspended') N.ctx.resume();
    } catch (e) { M = null }
  };
  N.volumen = v => { vol = cl(+v || 0, 0, 1); if (M) M.gen.gain.setTargetAtTime(vol * 1.15, M.c.currentTime, .05) };
  N.bus = (k, v) => { if (!(k in vols)) return; vols[k] = cl(+v || 0, 0, 1); LSs(k, vols[k]); if (M) M.ponBus(k, vols[k]) };
  N.buses = () => ({ ...vols });
  N.calidad = n => { cal = cl(n | 0, 0, 2) };
  N.campo = w => { W = w; if (M && w) { M.H = typeof w.H === 'function' ? w.H : null; M.obs = Array.isArray(w.obstaculos) ? w.obstaculos.filter(q => q && q.r > 1.5) : null } };
  N.musica = k => { if (!M) N.iniciar(); if (M) try { M.musica(k) } catch (e) { } };
  const listo = () => M && M.c.state === 'running';
  for (const k of ['suelta', 'golpeTrailla', 'voz', 'salta', 'derrape', 'lance', 'cobro', 'salva', 'aviso', 'boton', 'montar', 'resoplido', 'pisa', 'casco', 'ladrido', 'gemido', 'relincho', 'arranque', 'campana', 'jadeo', 'mordida']) N[k] = (...a) => { if (listo()) try { M.S[k](...a) } catch (e) { } };
  // eventos del caballo (cab.eventos de caballo.js): cada 'apoyo' o 'recepcion' es un casco; al llegar se apaga el ritmo simulado
  N.cascos = (ev, sueloDe) => { if (!listo() || !ev || !ev.length) return; try { for (const q of ev) { const p = q && q.pos; if (!p || !Number.isFinite(p.x) || (q.tipo !== 'apoyo' && q.tipo !== 'recepcion')) continue; const f = cl((q.fuerza == null ? .7 : q.fuerza) * (q.tipo === 'recepcion' ? 1.2 : 1), .2, 1.2), sl = q.suelo || (sueloDe ? sueloDe(p.x, p.z) : M.cab && M.cab.suelo); M.S.casco(p, f, sl) } } catch (e) { } };
  N.actualizar = (dt, st) => { if (!listo() || !st) return; try { M.paso(dt, st) } catch (e) { } };
  // fabrica en ratos libres lo que suena enseguida, para que no haya tirones la primera vez
  function precalienta() {
    const L = ['tic', 'armonicos', 'menu', 'trailla', 'suelta', 'salta', 'jadeo', 'jadeoF', 'gemido', 'ganido', 'alondra', 'perdiz', 'cuero', 'estribo', 'aliento', 'resoplido', 'derrape', 'lance', 'cobro', 'salva', 'cencerro', 'grajo', 'perrolejos', 'campana', 'campanilla', 'arranque', 'relincho', 'ladrido', 'silba', 'pito', 'montar', 'victoria'];
    for (const a of ['galgo', 'humano', 'caballo', 'liebre']) for (const s of Object.keys(SUELO)) L.push('pisa:' + a + ':' + s);
    const sr = M.sr, paso = () => { const t0 = performance.now(); while (L.length && performance.now() - t0 < 8) { try { datos(sr, L.shift()) } catch (e) { } } if (L.length) setTimeout(paso, 30) }; setTimeout(paso, 60);
  }
  // ---------- medidas y muestra sin altavoces ----------
  N.medir = async () => {
    const O = window.OfflineAudioContext, sal = {}, P = (x, z) => ({ x, z, y: 0 }), casos = {
      suelta: s => s.suelta(), golpeTrailla: s => s.golpeTrailla(), voz_eh: s => s.voz('eh'), voz_anima: s => s.voz('anima'), voz_llama: s => s.voz('llama'), voz_celebra: s => s.voz('celebra'), voz_soltador: s => s.voz('soltador'), voz_juez: s => s.voz('juez'), pito: s => s.voz('pito'),
      salta_10m: s => s.salta(P(0, 10)), derrape_5m: s => s.derrape(P(0, 5), 1), lance_5m: s => s.lance(P(0, 5), true), cobro: s => s.cobro(), mordida_5m: s => s.mordida(P(0, 5), 1), cobro_5m: s => s.cobro(P(0, 5)), salva: s => s.salva(), aviso: s => s.aviso(), boton: s => s.boton(),
      pisa_galgo_rastrojo_3m: s => s.pisa(P(0, 3), 1, 'rastrojo'), pisa_galgo_camino_3m: s => s.pisa(P(0, 3), 1, 'camino'), pisa_galgo_charco_3m: s => s.pisa(P(0, 3), 1, 'charco'), pisa_liebre_barbecho_3m: s => s.pisa(P(0, 3), 1, 'barbecho', 'liebre'),
      casco_camino_3m: s => s.casco(P(0, 3), 1, 'camino'), paso_siembra: s => s.paso('siembra', 1), jadeo_3m: s => s.jadeo(P(0, 3), 1, 1), ladrido_10m: s => s.ladrido(P(0, 10)), gemido_3m: s => s.gemido(P(0, 3)),
      relincho_5m: s => s.relincho(P(0, 5)), resoplido_2m: s => s.resoplido(P(0, 2), 1), montar: s => s.montar(), alondra: s => s.alondra(.8), perdiz: s => s.perdiz(.6), arranque_30m: s => s.arranque(P(20, 22)), campana: s => s.campana(1),
      musica_menu: (s, m) => m.musica('menu'), musica_victoria: (s, m) => m.musica('victoria'), ambiente: (s, m) => m.paso(.05, { x: 0, z: 0, yaw: 0, viento: .6 }), viento_carrera: (s, m) => m.paso(.05, { x: 0, z: 0, yaw: 0, viento: .6, vcam: 16 })
    };
    for (const k in casos) {
      const c = new O(2, 44100 * 4, 44100), m = motor(c, 2, { musica: 1, ambiente: 1, efectos: 1, voces: 1 }); m.gen.gain.value = 1.15 * .8; m.paso(0, { x: 0, z: 0, yaw: 0, viento: 0 }); for (const L of [m.brisa, m.aire, m.hierba, m.silbo, m.carr, m.golpe]) L.g.gain.cancelScheduledValues(0), L.g.gain.value = 0;
      m.E.tA = m.E.tP = m.E.tG = m.E.tL = m.E.tC = 1e9; casos[k](m.S, m); const b = await c.startRendering(); let p = 0, e = 0, n = 0;
      for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > p) p = a; if (a > .002) { e += a * a; n++ } } }
      const dB = v => +(20 * Math.log10(v || 1e-6)).toFixed(1); sal[k] = { pico: dB(p), rms: dB(Math.sqrt(e / (n || 1))) };
    }
    return sal;
  };
  // escena de prueba (36 s): menú, mano en el rastrojo, la liebre salta, suelta, carrera a caballo, juez, cobro y victoria
  N.muestra = async (seg) => {
    seg = seg || 36; const sr = 44100, c = new OfflineAudioContext(2, sr * seg, sr), m = motor(c, 2, { musica: .8, ambiente: 1, efectos: 1, voces: 1 }), S = m.S; m.gen.gain.value = .8 * 1.15;
    const fps = 20, hechos = {}, una = (t, k, f) => { if (t >= k && !hechos[k]) { hechos[k] = 1; f() } };
    let yo = { x: 0, z: 0, yaw: 0 }, perros = [{ x: 1, z: 1, v: 0, jad: .3 }, { x: -1, z: 1, v: 0, jad: .3 }], cab = { x: 3, z: -2, v: 0, mon: false, ag: 80, suelo: 'rastrojo' }, fasePie = [0, .3];
    const escena = t => {
      const dt = 1 / fps; let suelo = t < 9 ? 'rastrojo' : t < 10.5 ? 'camino' : 'siembra';
      una(t, .2, () => m.musica('menu')); una(t, 7.5, () => m.musica(null));
      una(t, 3, () => S.alondra(.9));
      const pasos = t > 7 && t < 12 ? 1 : 0; if (pasos) { yo.z += 1.3 * dt } if (t > 10.2 && t < 10.3) suelo = 'charco';
      una(t, 11, () => { S.salta({ x: 6, z: yo.z + 14 }); S.voz('eh') }); una(t, 12.2, () => { S.voz('soltador'); S.suelta(); S.voz('anima') });
      // los galgos salen y corren en un arco amplio alrededor del oyente
      if (t > 12.3 && t < 24) { const u = t - 12.3; perros.forEach((p, i) => { const r = 6 + u * 2.2, a = u * .35 + i * .25 - .3, v = Math.min(16, u * 9); const nx = sin(a) * r, nz = yo.z + cos(a) * r; p.v = v; p.x = nx; p.z = nz; p.jad = .2 + u / 20; p.suelo = u > 6 ? 'barbecho' : 'rastrojo';
        // pisadas de galope rotatorio: cuatro apoyos por ciclo
        const per = 1 / (1.2 + v * .135); fasePie[i] += dt / per; for (const off of [0, .1, .45, .55]) { const prev = (fasePie[i] - dt / per - off + 10) % 1, now = (fasePie[i] - off + 10) % 1; if (now < prev) S.pisa({ x: nx, z: nz }, cl(v / 15, .2, 1), p.suelo, 'galgo', Math.max(0, dt - now * per)) } }) }
      if (t >= 24) perros.forEach(p => { p.v = Math.max(0, p.v - 6 * dt); p.jad = .9 });
      una(t, 17, () => S.derrape({ x: perros[0].x, z: perros[0].z }, 1)); una(t, 20.5, () => S.lance({ x: perros[1].x, z: perros[1].z }, true));
      // a caballo desde los 13 s
      una(t, 12.8, () => S.montar()); if (t > 13.6 && t < 25) { cab.mon = true; cab.v = Math.min(11, (t - 13.6) * 3); cab.suelo = t < 19 ? 'rastrojo' : 'camino' } else if (t >= 25) { cab.v = Math.max(0, cab.v - 5 * dt) }
      if (cab.mon) { yo.z += cab.v * dt * .2; cab.x = yo.x; cab.z = yo.z }
      una(t, 22.5, () => S.voz('pito')); una(t, 23.3, () => S.voz('juez'));
      una(t, 23.9, () => S.mordida({ x: perros[1].x, z: perros[1].z }, 1)); una(t, 24.2, () => S.cobro()); una(t, 24.9, () => S.voz('celebra')); una(t, 25.6, () => m.musica('victoria'));
      una(t, 26, () => S.ladrido({ x: perros[0].x, z: perros[0].z })); una(t, 27, () => S.arranque({ x: yo.x + 30, z: yo.z + 25 }));
      una(t, 28, () => { m.E.cenc = 6; m.E.tCencerro = 0 }); una(t, 29, () => { m.E.tL = 0 }); una(t, 30.2, () => { m.E.tG = 0 }); una(t, 31.5, () => { cab.mon = false; S.relincho({ x: yo.x + 4, z: yo.z - 3 }) }); una(t, 33, () => S.voz('llama'));
      m.paso(dt, { x: yo.x, z: yo.z, yaw: yo.yaw, viento: .55, vcam: 0, pasos, suelo, trailla: t < 12.2, sucesos: true, perros: perros.map(p => ({ ...p })), caballo: { ...cab }, hora: t > 5 ? 14.01 : 13.98 });
    };
    m.E.tA = m.E.tP = m.E.tG = m.E.tL = m.E.tC = 1e9; m.E.tRel = 1e9; escena(0);
    for (let f = 1; f < seg * fps; f++) { const tt = f / fps; c.suspend(tt).then(() => { escena(tt); c.resume() }) }
    return c.startRendering();
  };
  N.wav = b => { const nc = b.numberOfChannels, n = b.length, ab = new ArrayBuffer(44 + n * nc * 2), v = new DataView(ab), w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)) }; w(0, 'RIFF'); v.setUint32(4, 36 + n * nc * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, nc, true); v.setUint32(24, b.sampleRate, true); v.setUint32(28, b.sampleRate * nc * 2, true); v.setUint16(32, nc * 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * nc * 2, true); const ch = []; for (let k = 0; k < nc; k++) ch.push(b.getChannelData(k)); let o = 44; for (let i = 0; i < n; i++) for (let k = 0; k < nc; k++) { const s = cl(ch[k][i], -1, 1); v.setInt16(o, s < 0 ? s * 32768 : s * 32767, true); o += 2 } return ab };
  N._banco = (k, sr) => datos(sr || 44100, k); N._grito = (q, papel, sr) => genGrito(sr || 44100, q, papel); // para pruebas
  window.GalgosSonido = N;
})();
