// La Movida · sonido. Todo sintetizado con WebAudio, sin archivos ni canciones con derechos.
// - Radio del coche: 4 emisoras con estilo propio (pop, electrónica, rumba, rock) y sintonías sin voz. N cambia de
//   emisora (Mayús+N, hacia atrás) y al bajar del coche la radio sigue sonando y se apaga poco a poco.
// - Música por zonas: paseo (lo-fi), chiringuito de la playa, casino (jazz) y NOVA con graves (musicaVol).
// - Ambiente por zonas: tráfico, gente, olas y gaviotas, puerto, pájaros, grillos de noche y viento.
// - Motor de cada tipo de coche según revoluciones y marchas, derrape, claxon (H), puertas y arranque.
// - Disparos por arma con eco según el sitio (calle, puerto, colinas, playa, interiores) y explosiones.
// - Mezcla con prioridades (tiros y golpes bajan lo demás), limitador sin picos, volumen guardado y silencio (M).
// El estado del juego llega con actualizarAudio(e) o, si nadie la llama, leyendo window.pe.
export const BPM = 124;
const CLAVE = 'movida.audio';
export const EMISORAS = [
  { nombre: 'Movida FM', frec: '91.2', estilo: 'Éxitos pop' },
  { nombre: 'Pulso 98.4', frec: '98.4', estilo: 'Electrónica' },
  { nombre: 'Radio Duende', frec: '102.7', estilo: 'Rumba y flamenquito' },
  { nombre: 'Rock 103', frec: '103.0', estilo: 'Rock de siempre' },
];

/* ---------- utilidades ---------- */
const lim = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const azar = (a, b) => a + Math.random() * (b - a);
const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
const hash = (...n) => n.reduce((h, x) => Math.imul(h ^ (x | 0), 2654435761) >>> 0, 2166136261) || 1;
function rng(s) { s = s >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
const MAYOR = [0, 2, 4, 5, 7, 9, 11], MENOR = [0, 2, 3, 5, 7, 8, 10], PENTA = [0, 2, 4, 7, 9], PENTA_M = [0, 3, 5, 7, 10], FRIGIO = [0, 1, 4, 5, 7, 8, 10], FRIGIO_N = [0, 1, 3, 5, 7, 8, 10];
const grado = (esc, g) => esc[((g % esc.length) + esc.length) % esc.length] + 12 * Math.floor(g / esc.length);
const triada = (raiz, esc, g, septima = 0) => [raiz + grado(esc, g), raiz + grado(esc, g + 2), raiz + grado(esc, g + 4), ...(septima ? [raiz + grado(esc, g + 6)] : [])];
const cerca = (m, notas) => { let r = m, d = 99; for (const n of notas) for (let o = -24; o <= 24; o += 12) { const k = Math.abs(n + o - m); if (k < d) { d = k; r = n + o; } } return r; };
const curva = (k) => { const n = 1024, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = Math.tanh(x * k) / Math.tanh(k); } return c; };
// melodía de 2 compases en semicorcheas: null = silencio; g = grado de la escala; d = duración en semicorcheas
const motivo = (r, densidad = .6) => { const m = []; let g = 2 + ((r() * 3) | 0); for (let i = 0; i < 32; i++) { if (i % 2 || r() > densidad) { m.push(null); continue; } g = lim(g + [-2, -1, -1, 0, 1, 1, 2, 3][(r() * 8) | 0], -1, 8); m.push({ g, d: r() < .35 ? 4 : r() < .5 ? 3 : 2 }); } return m; };
// Cada canción de la radio dura 26 compases y el compás 0 es la sintonía de la emisora.
const seccion = (c) => (c === 0 ? 'sint' : c < 3 ? 'intro' : c < 11 ? 'estrofa' : c < 19 ? 'estribillo' : c < 21 ? 'puente' : c < 25 ? 'estribillo' : 'final');
const subzona = (x, z) => (x > 108 ? 'playa' : z < -88 ? 'puerto' : z > 90 ? 'colinas' : x < -100 ? 'colonia' : x > -41 && x < 4 && z > 44 && z < 84 ? 'parque' : 'centro');
const esTienda = (z) => !['calle', 'piso', 'disco', 'casino'].includes(z);
function leerPref() { const d = { vol: .8, mudo: false, emisora: -2 }; try { return { ...d, ...JSON.parse(localStorage.getItem(CLAVE) || '{}') }; } catch { return d; } }
function guardarPref(p) { try { localStorage.setItem(CLAVE, JSON.stringify(p)); } catch { /* sin almacenamiento */ } }

/**
 * Crea todo el sonido sobre un contexto (AudioContext o OfflineAudioContext). No pone temporizadores: quien lo usa
 * llama a tick() unas 25 veces por segundo y a programar(hasta) para dejar la música preparada por delante.
 */
export function crearSonido(A) {
  const sr = A.sampleRate, ahora = () => A.currentTime, pref = leerPref();
  const G = (v = 1, dest) => { const g = A.createGain(); g.gain.value = v; if (dest) g.connect(dest); return g; };
  const F = (tipo, f, q = .7, dest) => { const b = A.createBiquadFilter(); b.type = tipo; b.frequency.value = f; b.Q.value = q; if (dest) b.connect(dest); return b; };
  const Pan = (p, dest) => { const s = A.createStereoPanner(); s.pan.value = lim(p, -1, 1); if (dest) s.connect(dest); return s; };
  const O = (tipo, f, dest) => { const o = A.createOscillator(); if (typeof tipo === 'string') o.type = tipo; else o.setPeriodicWave(tipo); o.frequency.value = f; if (dest) o.connect(dest); return o; };
  // mueve un parámetro con suavidad, solo si cambia (para no llenar la cola de eventos)
  const ir = (p, v, tc = .1) => { if (p._v !== undefined && Math.abs(p._v - v) < 1e-4) return; p._v = v; p.setTargetAtTime(v, ahora(), tc); };
  // envolvente sin clics: sube en «a», cae en «d» y termina exactamente en 0
  const env = (p, t, v, a, d) => { p.setValueAtTime(0, t); p.linearRampToValueAtTime(v, t + a); p.exponentialRampToValueAtTime(Math.max(v * .001, 1e-6), t + a + d); p.linearRampToValueAtTime(0, t + a + d + .02); return t + a + d + .03; };

  /* ---------- ruidos en bucle sin costura ---------- */
  const bucle = (seg, gen, can = 2) => { const n = Math.floor(seg * sr), f = Math.floor(sr * .1), b = A.createBuffer(can, n, sr);
    for (let c = 0; c < can; c++) { const x = new Float32Array(n + f); gen(x); const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = x[i]; for (let i = 0; i < f; i++) { const k = i / f; d[i] = x[i] * Math.sqrt(k) + x[n + i] * Math.sqrt(1 - k); } }
    return b; };
  const blanco = (x) => { for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; };
  const rosa = (x) => { let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0; for (let i = 0; i < x.length; i++) { const w = Math.random() * 2 - 1; b0 = .99886 * b0 + w * .0555179; b1 = .99332 * b1 + w * .0750759; b2 = .969 * b2 + w * .153852; b3 = .8665 * b3 + w * .3104856; b4 = .55 * b4 + w * .5329522; b5 = -.7616 * b5 - w * .016898; x[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * .5362) * .11; b6 = w * .115926; } };
  const marron = (x) => { let u = 0; for (let i = 0; i < x.length; i++) { u = (u + .02 * (Math.random() * 2 - 1)) / 1.02; x[i] = u * 3.5; } };
  const BLANCO = bucle(1.5, blanco, 1), ROSA = bucle(4, rosa), MARRON = bucle(4, marron);
  const ruido = (b, dest, rate = 1, t = ahora()) => { const s = A.createBufferSource(); s.buffer = b; s.loop = true; s.playbackRate.value = rate; if (dest) s.connect(dest); s.start(t, Math.random() * b.duration * .9); return s; };

  /* ---------- mezcla: buses, prioridades y limitador ---------- */
  const salida = G(0, A.destination);
  const recorte = A.createWaveShaper(); { const n = 4096, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1, a = Math.abs(x); c[i] = Math.sign(x) * (a < .6 ? a : .6 + .28 * Math.tanh((a - .6) / .28)); } recorte.curve = c; recorte.oversample = '2x'; }
  recorte.connect(salida);
  const limitador = A.createDynamicsCompressor(); for (const [k, v] of Object.entries({ threshold: -12, knee: 6, ratio: 12, attack: .003, release: .25 })) limitador[k].value = v;
  limitador.connect(recorte);
  const mezcla = G(.75, limitador), duck = G(1, mezcla); // duck: lo que baja cuando suena algo importante
  const busMusica = G(.5, duck);
  const radioSal = G(0, duck), radioLP = F('lowpass', 15000, .5, radioSal), busRadio = G(.55, F('highpass', 55, .7, radioLP));
  const discoSal = G(0, duck), discoLP = F('lowpass', 12000, .7, discoSal), busDisco = G(.7, discoLP);
  const ambSal = G(1, duck), ambLP = F('lowpass', 18000, .5, ambSal), ambExt = G(.7, ambLP), ambInt = G(.7, duck);
  const busMotor = G(.5, mezcla), busFx = G(.8, mezcla), busUi = G(.42, mezcla);
  const ecoEnt = G(1), ecoSal = G(.75, mezcla);
  const volumenFinal = () => (pref.mudo ? 0 : pref.vol * pref.vol);
  salida.gain.setValueAtTime(0, ahora()); salida.gain.setTargetAtTime(volumenFinal(), ahora() + .05, .15); salida.gain._v = volumenFinal();
  /** Prioridad: lo importante baja la música, la radio y el ambiente un momento. */
  function prioridad(cuanto, dur) { const t = ahora(), g = duck.gain; g.cancelScheduledValues(t); g.setTargetAtTime(1 - cuanto, t, .012); g.setTargetAtTime(1, t + dur, .25); }

  /* ---------- eco según el sitio (respuestas al impulso hechas a mano) ---------- */
  const IRS = {
    calle: { dur: 1.8, cola: 1.1, ecos: [[.07, .5], [.13, .4], [.21, .3], [.34, .22], [.52, .12]], brillo: 5000, nivel: .55 },
    parque: { dur: 1.5, cola: .6, ecos: [[.18, .22], [.45, .12]], brillo: 3500, nivel: .32 },
    playa: { dur: 1.4, cola: .25, ecos: [[.7, .1]], brillo: 2500, nivel: .2 },
    puerto: { dur: 2.4, cola: 1.5, ecos: [[.05, .45], [.09, .4], [.16, .35], [.27, .3], [.45, .2], [.8, .14]], brillo: 7000, nivel: .62 },
    colinas: { dur: 2.6, cola: .7, ecos: [[.42, .38], [.86, .22], [1.35, .1]], brillo: 2500, nivel: .5 },
    interior: { dur: .7, cola: .35, ecos: [[.012, .6], [.021, .5], [.034, .3]], brillo: 6000, nivel: .4 },
    sala: { dur: 1.6, cola: .95, ecos: [[.03, .5], [.05, .4], [.08, .3]], brillo: 5000, nivel: .45 },
  };
  const ecos = {}; let entornoAct = null;
  function crearIR(e) { const n = Math.floor(e.dur * sr), b = A.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let y = 0;
      for (let i = 0; i < n; i++) { const t = i / sr; d[i] = (Math.random() * 2 - 1) * Math.exp((-6.9 * t) / e.cola) * Math.min(1, t / .004) * .35; }
      for (const [te, a] of e.ecos) { const i0 = Math.floor((te + (c ? .0035 : 0) + azar(-.002, .002)) * sr), L = Math.floor(sr * .006); for (let i = 0; i < L && i0 + i < n; i++) d[i0 + i] += (Math.random() * 2 - 1) * a * Math.sin((Math.PI * i) / L); }
      for (let i = 0; i < n; i++) { const fc = 400 + e.brillo * Math.exp((-i / sr) * 1.6), k = Math.exp((-2 * Math.PI * fc) / sr); y = (1 - k) * d[i] + k * y; d[i] = y; }
      for (let i = 0; i < 256; i++) d[n - 1 - i] *= i / 256; }
    return b; }
  function entorno(nombre) { if (!nombre || nombre === entornoAct) return; entornoAct = nombre;
    if (!ecos[nombre]) { const cv = A.createConvolver(); cv.buffer = crearIR(IRS[nombre]); const g = G(0); ecoEnt.connect(g); g.connect(cv); cv.connect(ecoSal); ecos[nombre] = g; }
    for (const [k, g] of Object.entries(ecos)) ir(g.gain, k === nombre ? IRS[k].nivel : 0, .15); }

  /* ---------- percusión ---------- */
  const golpeRuido = (t, d, v, tipo, f, dec, q = .7, a = .001) => { const s = A.createBufferSource(); s.buffer = BLANCO; s.loop = true; const b = F(tipo, f, q), g = G(0, d); s.connect(b).connect(g); s.start(t, Math.random()); s.stop(env(g.gain, t, v, a, dec)); return b; };
  const bombo = (t, d, v = 1, f0 = 150, f1 = 46, dec = .3) => { const o = O('sine', f0), g = G(0, d); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + .08); o.connect(g); o.start(t); o.stop(env(g.gain, t, v, .002, dec)); golpeRuido(t, d, v * .16, 'highpass', 2500, .008); };
  const tom = (t, d, v, f) => bombo(t, d, v, f * 1.7, f, .22);
  const caja = (t, d, v = 1, tono = 185, dec = .17, brillo = 3000) => { const o = O('triangle', tono * 1.6), g = G(0, d); o.frequency.setValueAtTime(tono * 1.6, t); o.frequency.exponentialRampToValueAtTime(tono, t + .03); o.connect(g); o.start(t); o.stop(env(g.gain, t, v * .5, .001, .08)); golpeRuido(t, d, v * .6, 'bandpass', brillo, dec, .6); golpeRuido(t, d, v * .25, 'highpass', 7000, dec * .6); };
  const palmas = (t, d, v = 1, f = 1300) => { for (let i = 0; i < 3; i++) golpeRuido(t + i * .01, d, v * .45, 'bandpass', f, .01, 1.5); golpeRuido(t + .03, d, v * .55, 'bandpass', f * .95, .1, 1.3); };
  const metal = (t, d, v, dec, base = 330, corte = 7000) => { const g = G(0, F('highpass', corte, .7, d)), fin = env(g.gain, t, v, .001, dec); for (const r of [2, 3, 4.16, 5.43, 6.79, 8.21]) { const o = O('square', base * r, g); o.start(t); o.stop(fin); } };
  const charles = (t, d, v = 1, abierto = false) => { golpeRuido(t, d, v * .3, 'highpass', 8000, abierto ? .2 : .03); metal(t, d, v * .1, abierto ? .25 : .035); };
  const platillo = (t, d, v = 1, dec = 1.4) => { golpeRuido(t, d, v * .35, 'highpass', 4500, dec); metal(t, d, v * .12, dec * .8, 410, 5000); };
  const ride = (t, d, v = 1) => { metal(t, d, v * .07, .45, 520, 4000); golpeRuido(t, d, v * .08, 'bandpass', 6500, .3, 1.2); };
  const cajon = (t, d, v = 1, grave = true) => { if (grave) { bombo(t, d, v * .8, 130, 75, .16); golpeRuido(t, d, v * .12, 'lowpass', 1200, .05); } else { golpeRuido(t, d, v * .5, 'bandpass', 2200, .06, 1); const o = O('triangle', 260), g = G(0, d); o.connect(g); o.start(t); o.stop(env(g.gain, t, v * .25, .001, .05)); } };
  const shaker = (t, d, v = 1) => golpeRuido(t, d, v * .2, 'highpass', 6000, .045, .7, .012);
  const escobilla = (t, d, v = 1) => golpeRuido(t, d, v * .12, 'bandpass', 4500, .14, .5, .03);
  const barrido = (t, dur, d, v = .1, f0 = 400, f1 = 6000) => { const s = A.createBufferSource(); s.buffer = BLANCO; s.loop = true; const f = F('bandpass', f0, 1.5), g = G(0, d); s.connect(f).connect(g); f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + dur * .7); g.gain.linearRampToValueAtTime(0, t + dur); s.start(t, Math.random()); s.stop(t + dur + .02); };

  /* ---------- instrumentos con nota ---------- */
  const nota = (t, dur, m, d, { tipo = 'sawtooth', v = .15, a = .005, rel = .08, corte = 0, q = .8, fenv = 0, fdec = .2, vib = 0, det = 0 } = {}) => {
    const o = O(tipo, mtof(m)), fin = t + Math.max(a, dur); o.detune.value = det; let x = o;
    if (corte) { const f = F('lowpass', corte, q); if (fenv) { f.frequency.setValueAtTime(corte * (1 + fenv), t); f.frequency.exponentialRampToValueAtTime(corte, t + fdec); } o.connect(f); x = f; }
    if (vib) { const l = O('sine', 5.5), lg = G(mtof(m) * .006 * vib); l.connect(lg).connect(o.frequency); l.start(t + .12); l.stop(fin + rel + .05); }
    const g = G(0, d); x.connect(g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, fin); g.gain.linearRampToValueAtTime(0, fin + rel); o.start(t); o.stop(fin + rel + .02); };
  const fm = (t, m, d, v, dur, ratio, ind0, ind1, a = .003) => { const f = mtof(m), c = O('sine', f), mo = O('sine', f * ratio), mg = G(0), g = G(0, d); mg.gain.setValueAtTime(f * ind0, t); mg.gain.exponentialRampToValueAtTime(Math.max(.01, f * ind1), t + Math.min(dur, .5)); mo.connect(mg).connect(c.frequency); c.connect(g); const fin = env(g.gain, t, v, a, dur); c.start(t); mo.start(t); c.stop(fin); mo.stop(fin); };
  const epiano = (t, m, d, v = .1, dur = 1) => fm(t, m, d, v, dur, 1, 1.6, .1);
  const marimba = (t, m, d, v = .12, dur = .35) => fm(t, m, d, v, dur, 4, 2.5, .02, .002);
  const campana = (t, m, d, v = .08, dur = 1.5) => fm(t, m, d, v, dur, 3.5, 2, .2, .002);
  const pad = (t, dur, notas, d, v = .04, corte = 1600) => { const f = F('lowpass', corte, .6), g = G(0, d); f.connect(g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + Math.min(.4, dur * .3)); g.gain.setValueAtTime(v, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + .5); for (const m of notas) for (const det of [-10, 0, 10]) { const o = O('sawtooth', mtof(m), f); o.detune.value = det; o.start(t); o.stop(t + dur + .55); } };
  const bajo = (t, dur, m, d, v = .25, { tipo = 'sawtooth', corte = 500, q = 1, fenv = 2.5, fdec = .12 } = {}) => nota(t, dur, m, d, { tipo, v, a: .004, rel: .05, corte, q, fenv, fdec });
  // cuerda pulsada (Karplus-Strong), calculada una vez por nota
  const KS = new Map();
  function cuerda(m, brillo = .5, decay = .996) { const k = `${m}|${brillo}|${decay}`; let b = KS.get(k); if (b) return b;
    const N = Math.max(2, Math.round(sr / mtof(m))), n = Math.floor(sr * 2.2), y = new Float32Array(N); b = A.createBuffer(1, n, sr); const d = b.getChannelData(0);
    for (let i = 0; i < N; i++) y[i] = Math.random() * 2 - 1;
    for (let r = 0; r < Math.round((1 - brillo) * 5); r++) for (let i = 1; i < N; i++) y[i] = (y[i] + y[i - 1]) * .5;
    let med = 0; for (let i = 0; i < N; i++) med += y[i]; med /= N; for (let i = 0; i < N; i++) y[i] -= med;
    let p = 0, pico = 1e-6; for (let i = 0; i < n; i++) { const a = y[p], q = p + 1 === N ? 0 : p + 1; y[p] = decay * .5 * (a + y[q]); d[i] = a; if (Math.abs(a) > pico) pico = Math.abs(a); p = q; }
    for (let i = 0; i < n; i++) { d[i] *= .8 / pico; if (i < 64) d[i] *= i / 64; if (i > n - 2000) d[i] *= (n - i) / 2000; }
    KS.set(k, b); return b; }
  const pulsar = (t, m, d, v = .3, { brillo = .5, decay = .996, corte = 2.15 } = {}) => { const s = A.createBufferSource(); s.buffer = cuerda(m, brillo, decay); const g = G(v, d), fin = t + lim(corte, .06, 2.15); s.connect(g); g.gain.setValueAtTime(v, fin - .04); g.gain.linearRampToValueAtTime(0, fin); s.start(t); s.stop(fin + .01); };
  const vozGuitarra = (ac) => { const r = 40 + ((((ac[0] - 40) % 12) + 12) % 12), t3 = ac[1] - ac[0], t5 = ac[2] - ac[0]; return [r, r + t5, r + 12, r + 12 + t3, r + 12 + t5, r + 24].filter((x) => x <= 76); };
  const rasgueo = (t, notas, d, v = .2, arriba = false, sep = .012, op) => { (arriba ? [...notas].reverse() : notas).forEach((m, i) => pulsar(t + i * sep, m, d, v * (arriba ? .7 : 1) * (1 - i * .04), op)); };
  const acorde5 = (t, dur, m, d, v, apagado) => { for (const k of [0, 7, 12]) for (const det of [-7, 8]) { const o = O('sawtooth', mtof(m + k)), g = G(0, d); o.detune.value = det; o.connect(g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .003); g.gain.setTargetAtTime(v * (apagado ? .05 : .55), t + .005, apagado ? .04 : .5); g.gain.setTargetAtTime(0, t + dur, .02); o.start(t); o.stop(t + dur + .3); } };

  /* ---------- pistas de música (cada una sigue su propio reloj: la radio está «en directo») ---------- */
  const pistas = [];
  function crearPista(def, dest) {
    const p = { def, sal: G(0, dest), activo: false, n: null, dur: 60 / def.bpm / 4, canciones: new Map(), apagar: 0, err: 0 };
    p.cancion = (s) => { let c = p.canciones.get(s); if (!c) { c = def.cancion(rng(hash(def.sem, s))); p.canciones.set(s, c); if (p.canciones.size > 4) p.canciones.delete(p.canciones.keys().next().value); } return c; };
    def.init?.(p);
    p.programar = (hasta) => {
      if (!p.activo) { p.n = null; return; }
      if (p.n == null) p.n = Math.ceil((ahora() + .03) / p.dur);
      const pc = (def.compases || 16) * 16;
      while (p.n * p.dur < hasta) { const n = p.n++, t = n * p.dur + (def.swing && n % 2 ? def.swing * p.dur : 0); if (t < ahora()) continue; const s = Math.floor(n / pc), k = n - s * pc;
        try { def.paso(p, { n, t, s, c: k >> 4, q: k & 15, C: p.cancion(s), d: p.dur, o: p.out || p.sal }); } catch (e) { if (!p.err++) console.warn('audio', def.sem, e); } } };
    pistas.push(p); return p; }
  const nivelPista = (p, v, tc = .4) => { ir(p.sal.gain, v, tc); if (v > .001) { p.activo = true; p.apagar = 0; } else if (p.activo) { p.apagar = p.apagar || ahora() + Math.max(1.5, tc * 6); if (ahora() > p.apagar) p.activo = false; } };

  /* ---------- sintonías de las emisoras (sin voz) ---------- */
  function sintonia(i, t, d) { const b = 60 / [112, 126, 104, 138][i] / 4; barrido(t, .45, d, .08, 500, 7000);
    if (i === 0) { [72, 76, 79, 84].forEach((m, k) => { marimba(t + .3 + k * b * 2, m, d, .13, .6); epiano(t + .3 + k * b * 2, m - 12, d, .05, .8); }); const T = t + .3 + 8 * b; for (const m of [60, 64, 67, 72]) epiano(T, m, d, .06, 1.6); bombo(T, d, .8); platillo(T, d, .35); campana(T + .18, 96, d, .035, 1); }
    if (i === 1) { const o = O('sawtooth', 200), f = F('lowpass', 900, 8), g = G(0, d); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(1760, t + .45); f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(5000, t + .45); o.connect(f).connect(g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.06, t + .05); g.gain.linearRampToValueAtTime(0, t + .5); o.start(t); o.stop(t + .52);
      for (const k of [0, 3, 6]) { const T = t + .5 + k * b; bombo(T, d, .9, 170, 42, .35); for (const m of [57, 60, 64, 69]) nota(T, b * 1.6, m + (k === 6 ? 2 : 0), d, { tipo: 'square', v: .035, corte: 2200, fenv: 2, fdec: .1, rel: .06 }); }
      platillo(t + .5 + 6 * b, d, .3, 1); }
    if (i === 2) { const voz = [52, 59, 64, 68, 71, 76]; for (let k = 0; k < 4; k++) rasgueo(t + .25 + k * b, voz, d, .14, k % 2 === 1, .007); [6, 8, 10].forEach((k) => palmas(t + .25 + k * b, d, .5, 2300)); const T = t + .25 + 12 * b; rasgueo(T, voz, d, .2, false, .018); cajon(T, d, .9, true); }
    if (i === 3) { [0, 1, 2, 3, 4, 5].forEach((k) => tom(t + .3 + k * b, d, .55, [200, 170, 150, 120, 100, 85][k])); const T = t + .3 + 8 * b, gtr = G(1), sat = A.createWaveShaper(); sat.curve = curva(7); gtr.connect(F('highpass', 110)).connect(sat).connect(F('lowpass', 3600)).connect(G(.12, d)); acorde5(T, b * 10, 40, gtr, .3, false); bombo(T, d, 1, 140, 50, .3); platillo(T, d, .6, 1.8); } }

  /* ---------- las 4 emisoras ---------- */
  const POP = { sem: 11, bpm: 112, compases: 26,
    cancion: (r) => ({ raiz: 57 + [0, 2, 3, 5, 7][(r() * 5) | 0], prog: [[0, 4, 5, 3], [0, 5, 3, 4], [5, 3, 0, 4], [3, 4, 0, 5]][(r() * 4) | 0], A: motivo(r, .5), B: motivo(r, .7) }),
    paso(p, { t, c, q, C, d, o }) {
      const sec = seccion(c); if (sec === 'sint') { if (q === 0) sintonia(0, t, o); return; }
      const ac = triada(C.raiz, MAYOR, C.prog[(c - 1) % 4]), lleno = sec === 'estribillo', fin = sec === 'final';
      if (sec !== 'puente' && !fin) { if (q === 0 || q === 8 || (lleno && q % 4 === 0) || (!lleno && q === 10)) bombo(t, o, .85); if (q === 4 || q === 12) { caja(t, o, .55); if (lleno) palmas(t, o, .35); } if (q % 2 === 0 && (sec !== 'intro' || q % 4 === 2)) charles(t, o, q % 4 === 2 ? .45 : .28, lleno && q % 4 === 2); }
      if ((c === 10 || c === 20) && q >= 12) caja(t, o, .2 + (q - 12) * .1);
      if ((c === 11 || c === 21) && q === 0) platillo(t, o, .6);
      if (sec !== 'intro' && sec !== 'puente' && q % 2 === 0 && !fin) bajo(t, d * 1.7, ac[0] - 24 + (q % 8 === 6 ? 12 : 0), o, .2, { corte: 700, fenv: 1.5 });
      if (q === 0 || (!fin && (q === 6 || q === 10))) for (const m of ac) epiano(t, m, o, .055, fin ? 2.5 : .9);
      if (q === 0 && (lleno || sec === 'puente')) pad(t, d * 16, ac.map((m) => m + 12), o, .02, 2200);
      const M = lleno ? C.B : sec === 'estrofa' || sec === 'puente' ? C.A : null;
      if (M) { const e = M[((c - 1) % 2) * 16 + q]; if (e) { let m = C.raiz + 12 + grado(MAYOR, e.g); if (q % 8 === 0) m = cerca(m, ac.map((x) => x + 12)); if (lleno) { nota(t, d * e.d * .9, m, o, { tipo: 'square', v: .045, corte: 2600, a: .01, rel: .12, vib: 1 }); nota(t, d * e.d * .9, m + 12, o, { tipo: 'triangle', v: .03, a: .01, rel: .12 }); } else marimba(t, m, o, .09, .5); } } } };

  const ELECTRO = { sem: 23, bpm: 126, compases: 26, init(p) { p.bombeo = G(1, p.sal); },
    cancion: (r) => ({ raiz: 45 + ((r() * 6) | 0), prog: [[0, 5, 2, 6], [0, 3, 5, 4], [0, 6, 5, 6], [0, 2, 3, 4]][(r() * 4) | 0], acid: Array.from({ length: 16 }, () => ({ on: r() < .75, oct: r() < .25 ? 12 : 0, acento: r() < .3, quinta: r() < .12 })), arp: r() < .5 }),
    paso(p, { n, t, c, q, C, d, o }) {
      const sec = seccion(c); if (sec === 'sint') { if (q === 0) sintonia(1, t, o); return; }
      const ac = triada(C.raiz + 12, MENOR, C.prog[((c - 1) >> 1) % 4]), drop = sec === 'estribillo', B = p.bombeo, fin = sec === 'final';
      if (sec !== 'puente') { if (q % 4 === 0 && !(fin && q > 0)) { bombo(t, o, 1, 170, 44, .38); B.gain.setValueAtTime(.25, t); B.gain.setTargetAtTime(1, t + .03, .07); } if (!fin) { if (q % 4 === 2) charles(t, o, .4, true); if (drop && q % 2 === 1) charles(t, o, .16); if ((q === 4 || q === 12) && sec !== 'intro') palmas(t, o, .5, 1500); } }
      if ((sec === 'estrofa' || drop) && C.acid[q].on) { const a = C.acid[q], fc = 250 + 1700 * (.5 - .5 * Math.cos(((n % 128) / 128) * Math.PI * 2)); bajo(t, d * .9, ac[0] - 24 + a.oct + (a.quinta ? 7 : 0), o, a.acento ? .19 : .13, { corte: fc, q: 9, fenv: a.acento ? 3 : 1.6, fdec: .1 }); }
      if (q === 0 && (drop || sec === 'puente') && c % 2 === 1) pad(t, d * 32, ac, B, .028, drop ? 2600 : 1200);
      if (sec === 'puente' || (drop && C.arp)) nota(t, d * .5, ac[q % 3] + 12 * ((q >> 2) % 2) + 12, B, { tipo: 'sawtooth', v: .04, a: .002, rel: .05, corte: 3000, fenv: 1, fdec: .06 });
      if (drop && !C.arp && (q === 3 || q === 6 || q === 11 || q === 14)) for (const m of ac) nota(t, d * .8, m + 12, B, { tipo: 'square', v: .028, corte: 1800, fenv: 2, fdec: .08, rel: .04 });
      if ((c === 10 || c === 20) && q === 0) barrido(t, d * 16, o, .09, 300, 8000);
      if ((c === 10 || c === 20) && q >= 8) caja(t, o, .1 + (q - 8) * .05, 200, .08);
      if ((c === 11 || c === 21) && q === 0) platillo(t, o, .55);
      if (fin && q === 0) pad(t, d * 16, ac, o, .03, 900); } };

  // acordes de la rumba en semitonos sobre Mi (cadencia andaluza y compañía)
  const PROG_RUMBA = [[[5, 8, 12], [3, 7, 10], [1, 5, 8], [0, 4, 7]], [[5, 8, 12], [0, 4, 7], [5, 8, 12], [0, 4, 7]], [[8, 12, 15], [1, 5, 8], [3, 7, 10], [8, 12, 15]], [[5, 8, 12], [1, 5, 8], [0, 4, 7], [0, 4, 7]]];
  const RUMBA = { sem: 37, bpm: 104, compases: 26,
    cancion: (r) => ({ R: 52 + [0, 5, 2][(r() * 3) | 0], prog: PROG_RUMBA[(r() * 4) | 0], A: motivo(r, .6), B: motivo(r, .5), falseta: r() < .65 }),
    paso(p, { t, c, q, C, d, o }) {
      const sec = seccion(c); if (sec === 'sint') { if (q === 0) sintonia(2, t, o); return; }
      const rel = C.prog[(c - 1) % 4], ac = rel.map((x) => C.R + x), voz = vozGuitarra(ac), lleno = sec === 'estribillo', fin = sec === 'final';
      if (fin) { if (q === 0) { rasgueo(t, voz, o, .2, false, .02); cajon(t, o, .9); } if (q === 4) palmas(t, o, .4, 2300); return; }
      // guitarra: rasgueo de rumba con golpe apagado en 2 y 4
      if (q === 0 || q === 8) rasgueo(t, voz, o, .16);
      else if (q % 4 === 2 || q === 15) rasgueo(t, voz.slice(2), o, .1, true);
      else if (q === 4 || q === 12) { golpeRuido(t, o, .22, 'bandpass', 1900, .035, .9); rasgueo(t, voz.slice(1, 5), o, .06, false, .006, { corte: .07 }); }
      if (sec !== 'intro') { if (q === 4 || q === 12) palmas(t, o, .42, 2300); if (q % 4 === 2) palmas(t, o, .16, 900); }
      if (sec !== 'intro' || c === 2) { if (q === 0 || q === 6 || q === 8) cajon(t, o, q === 6 ? .5 : .8, true); if (q === 4 || q === 12) cajon(t, o, .7, false); if (q === 14) cajon(t, o, .25, false); }
      if (sec !== 'intro' && (q === 0 || q === 6 || q === 8 || q === 14)) { let m = ac[0] - 12; while (m > 47) m -= 12; nota(t, d * 2.5, q === 14 ? m + 7 : m, o, { tipo: 'triangle', v: .22, a: .005, rel: .1, corte: 650 }); }
      const M = lleno ? C.B : (sec === 'estrofa' && C.falseta) || sec === 'puente' ? C.A : null;
      if (M) { const e = M[((c - 1) % 2) * 16 + q]; if (e) { let m = C.R + 12 + grado(rel[0] === 0 ? FRIGIO : FRIGIO_N, e.g); if (q % 8 === 0) m = cerca(m, ac.map((x) => x + 12)); if (lleno) nota(t, d * e.d * .95, m + 12, o, { tipo: 'sawtooth', v: .04, a: .05, rel: .15, corte: 2400, vib: 1.4 }); else pulsar(t, m + 12, o, .2, { brillo: .8, decay: .994 }); } }
      if ((c === 11 || c === 21) && q === 0) platillo(t, o, .25, 1); } };

  const ROCK = { sem: 41, bpm: 138, compases: 26,
    init(p) { const gin = G(1), sat = A.createWaveShaper(), pk = F('peaking', 1500, 1.1); sat.curve = curva(7); sat.oversample = '2x'; pk.gain.value = 3; gin.connect(F('highpass', 110, .7)).connect(sat).connect(pk).connect(F('lowpass', 3600, .8)).connect(G(.1, p.sal)); p.gtr = gin; },
    cancion: (r) => ({ raiz: 40 + [0, 2, 5, 7][(r() * 4) | 0], prog: [[0, 10, 5, 7], [0, 8, 10, 0], [0, 5, 10, 7], [0, 3, 5, 3]][(r() * 4) | 0], A: motivo(r, .65), menor: r() < .5 }),
    paso(p, { t, c, q, C, d, o }) {
      const sec = seccion(c); if (sec === 'sint') { if (q === 0) sintonia(3, t, o); return; }
      const R = C.raiz + C.prog[(c - 1) % 4], lleno = sec === 'estribillo', solo = sec === 'puente', fin = sec === 'final';
      if (fin) { if (q === 0) { acorde5(t, d * 15, C.raiz, p.gtr, .3, false); bombo(t, o, 1, 140, 50, .3); platillo(t, o, .7, 2); } return; }
      if (sec === 'intro') { if (q % 2 === 0) charles(t, o, .3); if (c === 1 && q === 0) acorde5(t, d * 14, R, p.gtr, .3, false); if (c === 2 && q >= 8 && q % 2 === 0) tom(t, o, .6, [190, 150, 120, 95][(q - 8) >> 1]); }
      else { if (q === 0 || q === 8 || (!solo && (q === 6 || (lleno && q === 10)))) bombo(t, o, .95, 140, 50, .25); if (q === 4 || q === 12) caja(t, o, .8, 200, .2, 2600); if (q % 2 === 0) (lleno ? ride : charles)(t, o, lleno ? .6 : .32); }
      if ((c === 10 || c === 20) && q >= 12) caja(t, o, .3 + (q - 12) * .12, 210, .12, 2600);
      if ((c === 3 || c === 11 || c === 21) && q === 0) platillo(t, o, .7, 1.6);
      if (sec === 'estrofa' && q % 2 === 0) acorde5(t, d * 1.8, R, p.gtr, .3, true);
      if (lleno && (q === 0 || q === 6 || q === 8)) acorde5(t, d * (q === 6 ? 1.8 : q === 0 ? 5.5 : 7.5), R, p.gtr, .3, false);
      if (solo) { if (q === 0) acorde5(t, d * 15, R, p.gtr, .14, false); const e = C.A[((c - 1) % 2) * 16 + q]; if (e) nota(t, d * e.d, R + 24 + grado(C.menor ? PENTA_M : PENTA, e.g), p.gtr, { tipo: 'sawtooth', v: .11, a: .005, rel: .06, vib: 2 }); }
      if (sec !== 'intro' && q % 2 === 0) bajo(t, d * 1.7, R - 12, o, .22, { corte: 900, fenv: 1, q: .7 }); } };

  /* ---------- música de las zonas ---------- */
  const PASEO = { sem: 53, bpm: 84, compases: 16, swing: .3, init(p) { p.out = F('lowpass', 3000, .5, p.sal); },
    cancion: (r) => ({ raiz: 50 + ((r() * 7) | 0), prog: [[1, 4, 0, 5], [0, 5, 1, 4], [3, 2, 1, 0]][(r() * 3) | 0], A: motivo(r, .35) }),
    paso(p, { t, c, q, C, d, o }) {
      const ac = triada(C.raiz, MAYOR, C.prog[c % 4], 1);
      if (q === 0 || q === 7 || q === 10) bombo(t, o, .55, 110, 45, .25);
      if (q === 4 || q === 12) caja(t, o, .3, 170, .2, 1800);
      if (q % 2 === 0) charles(t, o, q % 4 === 0 ? .12 : .2);
      if (q === 0 || (q === 6 && c % 2)) for (const m of ac) epiano(t + Math.random() * .015, m, o, .045, 1.8);
      if (q === 0 || q === 8 || q === 11) nota(t, d * 3, ac[0] - 24, o, { tipo: 'sine', v: .2, a: .01, rel: .1 });
      const e = C.A[(c % 2) * 16 + q]; if (e && c % 4 >= 2) marimba(t, cerca(C.raiz + 12 + grado(PENTA, e.g), q % 8 ? [C.raiz + 12 + grado(PENTA, e.g)] : ac), o, .06, .6);
      if (Math.random() < .3) golpeRuido(t + Math.random() * d, o, azar(.01, .03), 'highpass', 2500, .003); } };
  const PLAYA = { sem: 67, bpm: 116, compases: 16, init(p) { p.bombeo = G(1, p.sal); },
    cancion: (r) => ({ raiz: 55 + ((r() * 5) | 0), prog: [[0, 3, 5, 4], [0, 5, 3, 4], [5, 3, 0, 4]][(r() * 3) | 0], arp: Array.from({ length: 16 }, () => (r() < .55 ? (r() * 4) | 0 : -1)) }),
    paso(p, { t, c, q, C, d, o }) {
      const ac = triada(C.raiz, MAYOR, C.prog[(c >> 1) % 4], 1), B = p.bombeo;
      if (q % 4 === 0) { bombo(t, o, .7, 120, 48, .3); B.gain.setValueAtTime(.4, t); B.gain.setTargetAtTime(1, t + .03, .09); }
      shaker(t, o, q % 2 ? .5 : .8);
      if (q === 4 || q === 12) cajon(t, o, .35, false);
      if (q % 4 === 2) { nota(t, d * 1.5, ac[0] - 24, B, { tipo: 'sine', v: .24, a: .006, rel: .06 }); nota(t, d * 1.5, ac[0] - 12, B, { tipo: 'triangle', v: .05, a: .006, rel: .06 }); }
      const a = C.arp[q]; if (a >= 0) marimba(t, ac[a] + 12, o, .07, .4);
      if (q === 0 && c % 2 === 0) pad(t, d * 32, ac, B, .016, 1400); } };
  const CASINO = { sem: 79, bpm: 100, compases: 16, swing: .33,
    cancion: (r) => ({ raiz: 53 + ((r() * 5) | 0), A: motivo(r, .45) }),
    paso(p, { t, c, q, C, d, o }) {
      const g = [1, 4, 0, 5][c % 4], ac = triada(C.raiz, MAYOR, g, 1), sig = C.raiz + grado(MAYOR, [1, 4, 0, 5][(c + 1) % 4]);
      if (q % 4 === 0 || q === 7 || q === 15) ride(t, o, q % 4 ? .35 : .5);
      if (q === 4 || q === 12) escobilla(t, o, .9);
      if (q % 4 === 0) { const k = q >> 2, m = [ac[0], ac[1], ac[2], sig + (k % 2 ? -1 : 1)][k]; pulsar(t, m - 24, o, .35, { brillo: .2, decay: .99, corte: d * 4 }); }
      if (q === 2 || q === 7 || (q === 10 && c % 2)) for (const m of [ac[1], ac[3], ac[0] + 14]) epiano(t, m, o, .035, .7);
      if (c % 8 >= 4) { const e = C.A[(c % 2) * 16 + q]; if (e) marimba(t, cerca(C.raiz + 12 + grado(MAYOR, e.g), q % 8 ? [C.raiz + 12 + grado(MAYOR, e.g)] : ac.map((x) => x + 12)), o, .07, .8); } } };
  const DISCO = { sem: 97, bpm: BPM, compases: 32, init(p) { p.bombeo = G(1, p.sal); },
    cancion: (r) => ({ raiz: 45 + ((r() * 5) | 0), prog: [[0, 5, 2, 6], [0, 3, 5, 6], [0, 6, 5, 4]][(r() * 3) | 0], stab: Array.from({ length: 16 }, (_, i) => i % 4 === 2 || (r() < .2 && i % 2 === 1)), sub: Array.from({ length: 16 }, (_, i) => (i % 4 === 2 ? 1 : r() < .25 ? 2 : 0)) }),
    paso(p, { t, c, q, C, d, o }) {
      const parte = c < 4 ? 'intro' : c < 12 ? 'groove' : c < 16 ? 'pausa' : c < 20 ? 'subida' : c < 28 ? 'pico' : 'salida';
      const ac = triada(C.raiz + 12, MENOR, C.prog[(c >> 1) % 4], 1), B = p.bombeo, golpea = parte !== 'pausa' && parte !== 'subida';
      if ((golpea && q % 4 === 0) || (parte === 'subida' && c >= 18 && q % (c === 19 ? 2 : 4) === 0)) { bombo(t, o, 1, 165, 40, .45); B.gain.setValueAtTime(.2, t); B.gain.setTargetAtTime(1, t + .04, .09); }
      if (parte !== 'intro' || c >= 2) { if (q % 4 === 2 && parte !== 'pausa') charles(t, o, .45, true); if ((parte === 'pico' || parte === 'groove') && q % 2 === 1) charles(t, o, .14); }
      if ((q === 4 || q === 12) && parte !== 'intro' && parte !== 'pausa') palmas(t, o, .55, 1400);
      if (golpea && parte !== 'intro') { const s = C.sub[q]; if (s) { nota(t, d * (s === 1 ? 1.8 : .9), ac[0] - 24, B, { tipo: 'sine', v: .42, a: .004, rel: .05 }); nota(t, d * (s === 1 ? 1.8 : .9), ac[0] - 24, B, { tipo: 'sawtooth', v: .06, a: .004, rel: .05, corte: 320 }); } }
      if ((parte === 'pico' || (parte === 'groove' && c % 4 >= 2)) && C.stab[q]) for (const m of ac) nota(t, d * .7, m + 12, B, { tipo: 'sawtooth', v: .026, corte: 2200, fenv: 1.5, fdec: .1, rel: .05 });
      if (q === 0 && c % 2 === 0 && (parte === 'pausa' || parte === 'subida')) pad(t, d * 32, ac, o, .03, 900 + (c - 12) * 250);
      if (parte === 'pausa' || parte === 'subida') nota(t, d * .5, ac[q % 4] + 12 * ((q >> 3) % 2) + 12, o, { tipo: 'square', v: .022, a: .002, rel: .04, corte: 2400, fenv: 1, fdec: .05 });
      if (c === 16 && q === 0) barrido(t, d * 64, o, .13, 200, 9000);
      if (c === 19) caja(t, o, .1 + q * .04, 210, .07);
      if ((c === 20 || c === 4) && q === 0) platillo(t, o, .7, 2); } };

  const EST = [POP, ELECTRO, RUMBA, ROCK].map((def) => crearPista(def, busRadio));
  const ZP = { paseo: crearPista(PASEO, busMusica), playa: crearPista(PLAYA, busMusica), casino: crearPista(CASINO, busMusica) };
  const discoP = crearPista(DISCO, busDisco);

  /* ---------- estado que llega del juego ---------- */
  const est = { jugando: false, zona: 'calle', hora: 720, x: 0, z: 0, yaw: 0, coche: null, arma: 'punos' };
  const tk = { gas: 0, atras: 0, freno: 0 };
  const radio = { sel: -1, apagarEn: 0, jingleHasta: 0, memo: new WeakMap() };
  let recienSubido = false;
  const api = { A, est, teclas: tk, pref, alSintonizar: null };

  function posicion(op) {
    if (op && op.x != null) { const dx = op.x - est.x, dz = op.z - est.z, dist = Math.hypot(dx, dz) || .01, rx = Math.cos(est.yaw || 0), rz = -Math.sin(est.yaw || 0); return { pan: ((dx * rx + dz * rz) / dist) * .8, v: 1 / (1 + dist / 10), corte: 12000 / (1 + dist / 25), lejos: dist > 15 }; }
    if (op && op.dist != null) return { pan: 0, v: 1 / (1 + op.dist / 10), corte: 12000 / (1 + op.dist / 25), lejos: op.dist > 15 };
    return { pan: 0, v: 1, corte: 0, lejos: false }; }
  const destino = (pos, eco = 0) => { const p = Pan(pos.pan, busFx), g = G(pos.v); if (pos.corte) g.connect(F('lowpass', pos.corte, .6, p)); else g.connect(p); if (eco) g.connect(G(eco, ecoEnt)); return g; };

  /* ---------- disparos, golpes y explosiones ---------- */
  const ARMAS = { pistola: { crack: .9, f: 3200, cuerpo: 150, dec: .09, cola: .22, eco: 1 }, subfusil: { crack: .7, f: 3800, cuerpo: 180, dec: .055, cola: .14, eco: .8 }, escopeta: { crack: 1, f: 1700, cuerpo: 85, dec: .22, cola: .5, eco: 1.3, bombeo: 1 }, rifle: { crack: 1.05, f: 2800, cuerpo: 120, dec: .12, cola: .3, eco: 1.15 } };
  function casquillo(t) { for (const [k, v] of [[0, .05], [.11, .025]]) for (const f of [3900, 5300, 7200]) { const o = O('sine', f * azar(.97, 1.03)), g = G(0, busFx); o.connect(g); o.start(t + k); o.stop(env(g.gain, t + k, v / 3, .001, .07)); } }
  function disparo(arma, op) {
    const W = ARMAS[arma] || ARMAS.pistola, t = ahora() + .003, pos = posicion(op), x = destino(pos, W.eco * (pos.lejos ? 1.4 : 1));
    golpeRuido(t, x, W.crack * .85, 'highpass', 1000, .025, .7, .0008);
    golpeRuido(t, x, W.crack * .75, 'bandpass', W.f, .05, .9, .001);
    golpeRuido(t, x, .85, 'lowpass', W.f * .5, W.dec + W.cola * .4, .6, .002);
    { const o = O('sine', W.cuerpo * 2), g = G(0, x); o.frequency.setValueAtTime(W.cuerpo * 2, t); o.frequency.exponentialRampToValueAtTime(40, t + W.dec + .05); o.connect(g); o.start(t); o.stop(env(g.gain, t, .85, .001, W.dec + .08)); }
    if (!op || op.x == null) { golpeRuido(t + .035, busFx, .1, 'bandpass', 4200, .015, 2); if (W.bombeo) { golpeRuido(t + .42, busFx, .22, 'bandpass', 1500, .04, 1.5); golpeRuido(t + .58, busFx, .26, 'bandpass', 2200, .035, 1.5); } if (arma !== 'escopeta') casquillo(t + azar(.35, .55)); }
    prioridad(pos.lejos ? .2 : .45, .35); }
  function explosion(op) { const t = ahora() + .003, pos = posicion(op), x = destino(pos, 1.2); golpeRuido(t, x, 1, 'lowpass', 900, 1.6, .7, .004); golpeRuido(t, x, .6, 'lowpass', 300, 2.5, .7, .01); bombo(t, x, 1, 90, 28, .9); for (let i = 0; i < 8; i++) golpeRuido(t + .2 + Math.random() * 1.5, x, azar(.03, .1), 'highpass', 2500, .02); prioridad(.6, .8); }
  function choque(fuerza = 1) { const t = ahora() + .003, x = destino({ pan: 0, v: lim(.5 + fuerza * .25, .5, 1) }, .6); golpeRuido(t, x, .7, 'bandpass', 1400, .3, .5); golpeRuido(t, x, .6, 'lowpass', 400, .25); bombo(t, x, .8, 110, 40, .2);
    for (const f of [310, 760, 1340, 2210]) { const o = O('sine', f * azar(.95, 1.05)), g = G(0, x); o.connect(g); o.start(t); o.stop(env(g.gain, t, .05, .002, .5)); }
    if (fuerza > 1.5) for (let i = 0; i < 6; i++) { const ti = t + .05 + Math.random() * .3, o = O('sine', azar(3000, 6000)), g = G(0, x); o.connect(g); o.start(ti); o.stop(env(g.gain, ti, .03, .001, .08)); }
    prioridad(.35, .3); }
  function puertaCoche(t, abre) { if (abre) { golpeRuido(t, busFx, .3, 'highpass', 2500, .02); golpeRuido(t + .02, busFx, .1, 'bandpass', 900, .15, 2); return; }
    const o = O('sine', 95), g = G(0, busFx); o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(50, t + .15); o.connect(g); o.start(t); o.stop(env(g.gain, t, .5, .002, .16)); golpeRuido(t, busFx, .3, 'lowpass', 700, .12); golpeRuido(t + .015, busFx, .18, 'highpass', 3000, .02); }
  function arranqueMotor(t) { const o = O('sawtooth', 14), g = G(0, F('bandpass', 380, 1.2, busMotor)); o.frequency.setValueAtTime(14, t); o.frequency.linearRampToValueAtTime(24, t + .4); o.connect(g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.35, t + .03); g.gain.setValueAtTime(.35, t + .38); g.gain.linearRampToValueAtTime(0, t + .45); o.start(t); o.stop(t + .47); golpeRuido(t, busMotor, .06, 'bandpass', 1200, .4, 1.5, .02); }

  /* ---------- claxon ---------- */
  let bocina = null;
  function claxon(on) {
    if (on && !bocina && est.coche) { const tp = est.coche.tipo, fs = tp === 4 ? [520] : tp === 5 ? [330, 415] : tp === 3 ? [470, 590] : [410, 512], t = ahora(), g = G(0, busFx), sat = A.createWaveShaper(); g.connect(G(.4, ecoEnt)); sat.curve = curva(2.5); sat.connect(F('bandpass', 1000, .7, g)); const os = fs.map((f) => { const o = O('square', f); o.connect(G(.4, sat)); o.start(t); return o; }); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.3, t + .015); bocina = { g, os }; }
    else if (!on && bocina) { const t = ahora(), b = bocina; bocina = null; b.g.gain.cancelScheduledValues(t); b.g.gain.setTargetAtTime(0, t, .012); b.os.forEach((o) => o.stop(t + .2)); } }

  /* ---------- sirena de la policía ---------- */
  const sir = { g: G(0, busFx), on: false, t: null, k: 0 }; { const sat = A.createWaveShaper(); sat.curve = curva(2); sat.connect(F('bandpass', 1100, .8, sir.g)); sir.o1 = O('sawtooth', 660, sat); sir.o2 = O('square', 660); sir.o2.connect(G(.25, sat)); sir.o1.start(); sir.o2.start(); sir.g.connect(G(.3, ecoEnt)); }

  /* ---------- motor del coche ---------- */
  const TM = [
    { cil: 4, ral: 850, corte: 6300, arm: [1, .55, .4, .22, .15, .1, .06], ronco: .25, brillo: 1300, ruido: .2, marchas: 5 }, // turismo
    { cil: 6, ral: 950, corte: 7800, arm: [1, .7, .5, .45, .3, .2, .15, .1], ronco: .2, brillo: 2200, ruido: .25, marchas: 6 }, // deportivo
    { cil: 6, ral: 750, corte: 5200, arm: [1, .45, .35, .2, .1, .06], ronco: .4, brillo: 1000, ruido: .25, marchas: 5 }, // todoterreno
    { cil: 12, ral: 1100, corte: 9000, arm: [1, .8, .65, .5, .45, .35, .3, .2, .15], ronco: .1, brillo: 3200, ruido: .3, marchas: 7 }, // superdeportivo
    { cil: 2, ral: 1300, corte: 11000, arm: [1, .9, .7, .6, .5, .35, .25, .2], ronco: .35, brillo: 3000, ruido: .35, marchas: 6 }, // moto
    { cil: 4, ral: 700, corte: 4300, arm: [1, .4, .5, .3, .25, .2, .15], ronco: .45, brillo: 900, ruido: .45, marchas: 5, diesel: 1 }, // furgoneta
    { cil: 8, ral: 750, corte: 6200, arm: [1, .6, .45, .3, .2, .12], ronco: .7, brillo: 1500, ruido: .2, marchas: 4 }, // clásico V8
  ];
  let mv = null, mCoche = null;
  function vozMotor(c) {
    const T = TM[c.tipo] || TM[0], v = { T, rpm: T.ral, marcha: 0, cambio: 0, arranque: 0, gas: 0 }, re = new Float32Array(T.arm.length + 1), im = new Float32Array(T.arm.length + 1); T.arm.forEach((a, i) => { im[i + 1] = a; });
    v.sal = G(0, busMotor); v.lp = F('lowpass', T.brillo, .9, v.sal); v.sat = A.createWaveShaper(); v.sat.curve = curva(2.2); v.sat.connect(v.lp); v.mix = G(.5, v.sat);
    v.o1 = O(A.createPeriodicWave(re, im), 30, v.mix);
    v.gAM = G(.5, v.mix); v.gSub = G(T.ronco, v.gAM); v.o2 = O('triangle', 15, v.gSub); v.lfo = O('sine', 7); v.lfo.connect(G(.5, v.gAM.gain)); // borboteo (V8)
    v.nbp = F('bandpass', 200, 1.6); v.nAM = G(.5); v.fuentes = [ruido(ROSA, v.nbp)]; v.nbp.connect(v.nAM).connect(G(T.ruido, v.mix)); v.tq = O('square', 30); v.tq.connect(G(T.diesel ? .5 : .2, v.nAM.gain)); // traqueteo
    v.vlp = F('lowpass', 300, .5); v.vg = G(0, busMotor); v.fuentes.push(ruido(MARRON, v.vlp)); v.vlp.connect(v.vg); // viento y rodadura
    v.dbp = F('bandpass', 950, 9); v.dg = G(0, busMotor); const dz = ruido(ROSA, null); dz.connect(v.dbp).connect(v.dg); dz.connect(F('bandpass', 1900, 6)).connect(v.dg); v.fuentes.push(dz); // derrape
    for (const o of [v.o1, v.o2, v.lfo, v.tq]) { o.start(); v.fuentes.push(o); }
    return v; }
  function apagarMotor() { const t = ahora(); for (const p of [mv.sal.gain, mv.vg.gain, mv.dg.gain]) { p.cancelScheduledValues(t); p.setTargetAtTime(0, t, .08); } for (const s of mv.fuentes) s.stop(t + .8); mv = null; }
  function petardeo() { const t = ahora(); for (let i = 0, k = 2 + ((Math.random() * 4) | 0); i < k; i++) { const ti = t + .05 + i * azar(.05, .14); golpeRuido(ti, busMotor, azar(.2, .4), 'bandpass', azar(300, 700), .03, 1.2); bombo(ti, busMotor, .22, 120, 60, .05); } }
  function motorTick(dt) {
    const c = est.coche && !est.coche.quemado && est.jugando ? est.coche : null;
    if (c !== mCoche) { if (mv) apagarMotor(); mCoche = c; if (c) { mv = vozMotor(c); if (recienSubido) { mv.arranque = c.moto ? .75 : 1.2; arranqueMotor(ahora() + (c.moto ? 0 : .5)); } } recienSubido = false; }
    if (!mv) return;
    const T = mv.T, va = Math.abs(c.v || 0), max = c.max || 20, nm = T.marchas, atras = (c.v || 0) < -.4, gas = tk.gas || (tk.atras && atras) || (c.acc || 0) > 1.5 ? 1 : 0, tope = (k) => (max * 1.04 * (k + 1)) / nm;
    let r;
    if (atras) { mv.marcha = 0; r = T.ral + T.corte * .5 * Math.min(1, va / 8); }
    else if (va < .8) { mv.marcha = 0; r = gas ? T.ral + (T.corte - T.ral) * .5 : T.ral; }
    else { r = (T.corte * va) / tope(mv.marcha); if (r > T.corte * .94 && mv.marcha < nm - 1) { mv.marcha++; mv.cambio = .15; } else if (r < T.corte * .36 && mv.marcha > 0) { mv.marcha--; mv.cambio = .08; } r = Math.max(T.ral * 1.05, (T.corte * va) / tope(mv.marcha)); if (!gas) r = Math.max(T.ral, r * .97); }
    r = Math.min(r, T.corte); let vivo = 1;
    if (mv.arranque > 0) { mv.arranque -= dt; if (mv.arranque > .25) { vivo = 0; r = T.ral * .5; } else r = T.ral * (1 + 1.8 * (Math.max(0, mv.arranque) / .25)); }
    const carga = mv.cambio > 0 ? .1 : gas ? 1 : .2; mv.cambio -= dt;
    if (mv.gas && !gas && mv.rpm > T.corte * .6 && [1, 3, 4, 6].includes(c.tipo)) petardeo();
    mv.gas = gas; mv.rpm += (r - mv.rpm) * Math.min(1, dt * (mv.cambio > 0 ? 14 : 7));
    const f = ((mv.rpm / 60) * T.cil) / 2, nr = mv.rpm / T.corte, roto = (c.dano || 0) > 70 ? 1 : 0;
    ir(mv.o1.frequency, f, .03); ir(mv.o2.frequency, f * .5, .03); ir(mv.lfo.frequency, f * .25, .03); ir(mv.tq.frequency, f, .03); ir(mv.nbp.frequency, Math.min(8000, f * 3.5), .03);
    ir(mv.lp.frequency, T.brillo * (.55 + carga * .7) * (.7 + nr * .9) * (roto ? .7 : 1), .05);
    ir(mv.sal.gain, vivo * (.28 + .5 * nr) * (.45 + .55 * carga), vivo ? .04 : .01);
    ir(mv.vlp.frequency, 180 + va * 35, .1); ir(mv.vg.gain, lim(va / 30) ** 1.5 * .55, .1);
    const der = Math.max(lim((Math.abs(c.vl || 0) - 2.2) / 5), tk.freno && va > 4 ? .8 : 0, tk.atras && (c.v || 0) > 11 ? .6 : 0) * (va > 2 ? 1 : 0) * (c.moto ? .5 : 1);
    ir(mv.dg.gain, der * 2.2, .05); ir(mv.dbp.frequency, 850 + Math.random() * 250 + va * 6, .04); }

  /* ---------- radio ---------- */
  function estatica(t) { const s = A.createBufferSource(); s.buffer = BLANCO; s.loop = true; const g = G(0, busRadio); s.connect(F('bandpass', 2000, .6)).connect(g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.22, t + .02); g.gain.setValueAtTime(.22, t + .2); g.gain.linearRampToValueAtTime(0, t + .3); s.start(t, Math.random()); s.stop(t + .32);
    const o = O('sine', 3200), og = G(0, busRadio); o.frequency.setValueAtTime(3200, t); o.frequency.exponentialRampToValueAtTime(900, t + .28); o.connect(og); og.gain.setValueAtTime(0, t); og.gain.linearRampToValueAtTime(.025, t + .03); og.gain.linearRampToValueAtTime(0, t + .29); o.start(t); o.stop(t + .3); }
  function sintonizar(i, conSintonia = true) { radio.sel = lim(i | 0, -1, EST.length - 1); const t = ahora() + .02; estatica(t);
    if (radio.sel >= 0 && conSintonia) { sintonia(radio.sel, t + .25, EST[radio.sel].sal); radio.jingleHasta = t + 1.9; } else radio.jingleHasta = t + .3;
    if (est.coche) radio.memo.set(est.coche, radio.sel); api.alSintonizar?.(radio.sel); }
  function siguienteEmisora(dir = 1) { const n = EST.length + 1; pref.emisora = ((((radio.sel + 1 + dir) % n) + n) % n) - 1; guardarPref(pref); sintonizar(pref.emisora); }
  const radioSuena = () => radio.sel >= 0 && ((!!est.coche && est.jugando) || ahora() < radio.apagarEn);
  function radioTick() { const enC = !!est.coche && est.jugando; ir(radioSal.gain, enC ? 1 : 0, enC ? .15 : 1.4); ir(radioLP.frequency, enC ? 15000 : 1100, enC ? .1 : .5);
    EST.forEach((p, i) => nivelPista(p, i === radio.sel && radioSuena() ? (ahora() < radio.jingleHasta ? .3 : 1) : 0, .1)); }
  function cambioCoche(antes, nuevo) { const t = ahora();
    if (antes && !antes.moto) { puertaCoche(t, true); puertaCoche(t + .55, false); }
    if (nuevo) { if (!nuevo.moto && !antes) { puertaCoche(t, true); puertaCoche(t + .5, false); } recienSubido = true;
      const memo = radio.memo.get(nuevo), sel = memo !== undefined ? memo : pref.emisora >= -1 ? pref.emisora : (Math.random() * EST.length) | 0; radio.memo.set(nuevo, sel); sintonizar(sel, false); }
    else { radio.apagarEn = t + 7; claxon(false); } }

  /* ---------- ambiente ---------- */
  const capa = (b, tipo, f, q, dest) => { const g = G(0, dest), fl = F(tipo, f, q, g); ruido(b, fl); return { g, f: fl }; };
  const CA = { trafico: capa(MARRON, 'lowpass', 380, .5, ambExt), siseo: capa(ROSA, 'bandpass', 1100, .4, ambExt), mar: capa(MARRON, 'lowpass', 260, .5, ambExt), viento: capa(ROSA, 'bandpass', 450, .5, ambExt), murmullo: capa(ROSA, 'bandpass', 650, 1.1, ambExt), murmInt: capa(ROSA, 'bandpass', 700, 1, ambInt) };
  { const l = O('sine', .07); l.connect(G(250, CA.viento.f.frequency)); l.start(); }
  CA.agua = { g: G(0, ambExt) }; { const am = G(.5, CA.agua.g), bp = F('bandpass', 520, 1.5, am); ruido(ROSA, bp); const l = O('sine', .55); l.connect(G(.45, am.gain)); l.start(); }
  CA.zumbido = { g: G(0, ambInt) }; for (const [f, v] of [[100, .5], [50, .3], [200, .15]]) { const o = O('sine', f); o.connect(G(v, CA.zumbido.g)); o.start(); }
  function voz(dest, v) { const t = ahora() + Math.random() * .05, dur = azar(.25, .9), f0 = Math.random() < .5 ? azar(95, 140) : azar(170, 250), o = O('sawtooth', f0), f1 = F('bandpass', azar(450, 800), 5), f2 = F('bandpass', azar(1100, 2200), 7), g = G(0);
    o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f0 * azar(.8, 1.2), t + dur); f1.frequency.setValueAtTime(f1.frequency.value, t); f1.frequency.linearRampToValueAtTime(azar(350, 850), t + dur); f2.frequency.setValueAtTime(f2.frequency.value, t); f2.frequency.linearRampToValueAtTime(azar(900, 2400), t + dur);
    o.connect(f1); o.connect(f2); f1.connect(g); f2.connect(G(.6, g)); g.connect(F('lowpass', 2400, .5)).connect(G(v, Pan(azar(-.9, .9), dest)));
    g.gain.setValueAtTime(0, t); let x = t; while (x < t + dur) { const s = azar(.07, .16); g.gain.linearRampToValueAtTime(azar(.5, 1), x + s * .3); g.gain.linearRampToValueAtTime(azar(.05, .2), x + s); x += s; } g.gain.linearRampToValueAtTime(0, x + .03); o.start(t); o.stop(x + .05); }
  function cochePasa(dest, v = .25) { const t = ahora() + .02, dur = azar(2.5, 4.5), lado = Math.random() < .5 ? -1 : 1, f = azar(40, 75), o = O('sawtooth', f), lp = F('lowpass', 400, .7), g = G(0), p = Pan(lado * .9, dest), n = ruido(ROSA, null, 1, t);
    o.frequency.setValueAtTime(f * 1.12, t); o.frequency.linearRampToValueAtTime(f * 1.06, t + dur * .45); o.frequency.linearRampToValueAtTime(f * .9, t + dur * .55); o.frequency.linearRampToValueAtTime(f * .86, t + dur);
    o.connect(lp); n.connect(F('bandpass', 700, .8)).connect(G(.8, lp)); lp.connect(g).connect(p);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * .12, t + dur * .3); g.gain.linearRampToValueAtTime(v, t + dur * .5); g.gain.linearRampToValueAtTime(v * .12, t + dur * .7); g.gain.linearRampToValueAtTime(0, t + dur);
    p.pan.setValueAtTime(lado * .9, t); p.pan.linearRampToValueAtTime(-lado * .9, t + dur); lp.frequency.setValueAtTime(400, t); lp.frequency.linearRampToValueAtTime(1500, t + dur * .5); lp.frequency.linearRampToValueAtTime(400, t + dur); o.start(t); o.stop(t + dur + .02); n.stop(t + dur + .02); }
  function claxonLejos(dest) { const t = ahora() + .02, d = azar(.2, .5), g = G(0, Pan(azar(-.9, .9), dest)), lp = F('lowpass', 900, .7, g); for (const f of [400, 500]) { const o = O('square', f * azar(.9, 1.1), lp); o.start(t); o.stop(t + d + .05); } g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.025, t + .02); g.gain.setValueAtTime(.025, t + d); g.gain.linearRampToValueAtTime(0, t + d + .04); }
  function gaviota(dest) { const t0 = ahora() + .02, k = 2 + ((Math.random() * 4) | 0), bp = F('bandpass', 1900, 1.5, G(azar(.05, .09), Pan(azar(-.8, .8), dest))), b = azar(.9, 1.15);
    for (let i = 0; i < k; i++) { const t = t0 + i * azar(.22, .34), d = azar(.16, .26), o = O('sawtooth', 1300 * b), g = G(0, bp); o.frequency.setValueAtTime(1250 * b, t); o.frequency.linearRampToValueAtTime(2100 * b, t + d * .25); o.frequency.exponentialRampToValueAtTime(1100 * b, t + d); o.connect(g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + .02); g.gain.setValueAtTime(1, t + d * .6); g.gain.linearRampToValueAtTime(0, t + d); o.start(t); o.stop(t + d + .02); } }
  function pajaro(dest) { const t0 = ahora() + .02, out = G(azar(.02, .045), Pan(azar(-.9, .9), dest)), tipo = (Math.random() * 3) | 0, k = 3 + ((Math.random() * 6) | 0), f = azar(2800, 4800);
    for (let i = 0; i < k; i++) { const t = t0 + i * (tipo === 0 ? .09 : tipo === 1 ? .16 : azar(.06, .2)), d = tipo === 1 ? .12 : .06, o = O('sine', f), g = G(0, out); o.frequency.setValueAtTime(f * (tipo === 2 ? 1.3 : .8), t); o.frequency.exponentialRampToValueAtTime(f * (tipo === 2 ? .7 : 1.25), t + d); o.connect(g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + .008); g.gain.linearRampToValueAtTime(0, t + d); o.start(t); o.stop(t + d + .01); } }
  function grillo(dest) { const t0 = ahora() + .02, o = O('sine', azar(4200, 4900)), g = G(0, G(azar(.012, .025), Pan(azar(-.9, .9), dest))); o.connect(g); let t = t0; g.gain.setValueAtTime(0, t); for (let r = 0, n = 4 + ((Math.random() * 6) | 0); r < n; r++) { for (let i = 0; i < 3; i++) { const x = t + i * .028; g.gain.setValueAtTime(0, x); g.gain.linearRampToValueAtTime(1, x + .004); g.gain.linearRampToValueAtTime(0, x + .016); } t += .32; } o.start(t0); o.stop(t + .05); }
  function perro(dest) { const t0 = ahora() + .02, lp = F('lowpass', 1600, .7, G(azar(.04, .07), Pan(azar(-.9, .9), dest))), f = azar(280, 420); for (let i = 0, k = 1 + ((Math.random() * 3) | 0); i < k; i++) { const t = t0 + i * azar(.25, .4), o = O('sawtooth', f), g = G(0, F('bandpass', 900, 2.5, lp)); o.frequency.setValueAtTime(f * 1.25, t); o.frequency.exponentialRampToValueAtTime(f * .7, t + .13); o.connect(g); o.start(t); o.stop(env(g.gain, t, 1, .01, .12)); golpeRuido(t, lp, .4, 'bandpass', 1200, .08, 1); } }
  function ola(dest, v) { const t = ahora() + .02, d = azar(5, 8), s = ruido(ROSA, null, 1, t), lp = F('lowpass', 250, .5), g = G(0, Pan(azar(-.5, .5), dest)); s.connect(lp).connect(g);
    lp.frequency.setValueAtTime(250, t); lp.frequency.linearRampToValueAtTime(azar(1800, 3000), t + d * .38); lp.frequency.exponentialRampToValueAtTime(400, t + d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * .25, t + d * .3); g.gain.linearRampToValueAtTime(v * .5, t + d * .4); g.gain.exponentialRampToValueAtTime(v * .08, t + d * .85); g.gain.linearRampToValueAtTime(0, t + d); s.stop(t + d + .05); }
  function bocinaBarco(dest) { const t = ahora() + .02, d = azar(2, 3.2), g = G(0, Pan(azar(-.6, .6), dest)), lp = F('lowpass', 500, .8, g); for (const f of [65, 98, 131]) { const o = O('sawtooth', f, lp); o.start(t); o.stop(t + d + 1.3); } g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.1, t + .3); g.gain.setValueAtTime(.1, t + d); g.gain.linearRampToValueAtTime(0, t + d + 1.2); g.connect(G(.6, ecoEnt)); }
  function grua(dest) { const t = ahora() + .02, g = G(0, Pan(azar(-.8, .8), dest)), o = O('square', 1040); o.connect(F('lowpass', 2500, .7)).connect(g); for (let i = 0; i < 4; i++) { const x = t + i * .5; g.gain.setValueAtTime(0, x); g.gain.linearRampToValueAtTime(.01, x + .01); g.gain.setValueAtTime(.01, x + .24); g.gain.linearRampToValueAtTime(0, x + .25); } o.start(t); o.stop(t + 2.1); }
  function contenedor(dest) { const t = ahora() + .02, out = G(azar(.03, .06), Pan(azar(-.8, .8), dest)), lp = F('lowpass', 2500, .7, out); out.connect(G(.8, ecoEnt)); bombo(t, lp, .8, 90, 45, .3); for (const f of [180, 413, 701, 1033]) { const o = O('sine', f * azar(.95, 1.05)), g = G(0, lp); o.connect(g); o.start(t); o.stop(env(g.gain, t, .3, .002, .9)); } }
  function tragaperras(dest) { const t = ahora() + .02, out = G(azar(.012, .025), Pan(azar(-.9, .9), dest)); for (let i = 0, k = 3 + ((Math.random() * 5) | 0); i < k; i++) campana(t + i * .09, [84, 88, 91, 96][i % 4], out, 1, .25); }
  function fichas(dest) { const t = ahora() + .02, p = Pan(azar(-.9, .9), dest); for (let i = 0, k = 2 + ((Math.random() * 3) | 0); i < k; i++) golpeRuido(t + i * azar(.03, .07), p, azar(.03, .06), 'bandpass', azar(3000, 4500), .02, 3); }
  let olaT = 0;
  function ambienteTick(dt) {
    const e = est, juega = e.jugando, dentro = e.zona !== 'calle', sub = dentro ? null : subzona(e.x, e.z), h = (e.hora ?? 720) / 60, noche = h < 7 || h > 21.5, coche = !!e.coche, ev = (r) => r > 0 && Math.random() < r * dt;
    const L = { trafico: 0, gente: 0, mar: 0, viento: 0, agua: 0, zumbido: 0, gInt: 0 };
    if (!dentro) { L.trafico = { centro: .8, colonia: .5, colinas: .2, playa: .4, parque: .5, puerto: .35 }[sub] * (noche ? .55 : 1); L.gente = { centro: .45, playa: .5, parque: .4, colonia: .25, puerto: .12, colinas: .05 }[sub] * (noche ? (sub === 'centro' ? .6 : .3) : 1);
      L.mar = lim((e.x - 95) / 45) * .9 + lim((-e.z - 100) / 25) * .5; L.viento = sub === 'colinas' || sub === 'playa' || sub === 'puerto' ? .5 : .15; L.agua = sub === 'puerto' ? lim((-e.z - 92) / 20) : 0; }
    else { L.trafico = e.zona === 'piso' ? .25 : e.zona === 'casino' || e.zona === 'disco' ? 0 : .2; L.gInt = e.zona === 'disco' ? .5 : e.zona === 'casino' ? .55 : e.zona === 'piso' ? 0 : .3; L.zumbido = e.zona === 'piso' || esTienda(e.zona) ? .5 : 0; }
    if (!juega) for (const k in L) L[k] = 0;
    entorno(dentro ? (e.zona === 'disco' || e.zona === 'casino' ? 'sala' : 'interior') : { centro: 'calle', colonia: 'calle', parque: 'parque', playa: 'playa', puerto: 'puerto', colinas: 'colinas' }[sub]);
    ir(ambLP.frequency, dentro ? 650 : coche ? 1600 : 18000, .3); ir(ambSal.gain, coche ? .55 : 1, .4);
    ir(CA.trafico.g.gain, L.trafico * .55, .8); ir(CA.siseo.g.gain, L.trafico * .05, .8); ir(CA.mar.g.gain, L.mar * .5, .8); ir(CA.viento.g.gain, L.viento * .1, 1); ir(CA.agua.g.gain, L.agua * .25, .8);
    ir(CA.murmullo.g.gain, L.gente * .1, .8); ir(CA.murmInt.g.gain, L.gInt * .12, .6); ir(CA.zumbido.g.gain, L.zumbido * .006, .6);
    if (!juega) return;
    if (ev(L.gente * 6)) voz(ambExt, azar(.25, .6)); if (ev(L.gInt * 9)) voz(ambInt, azar(.25, .6));
    if (!dentro) {
      if (ev(L.trafico * .35)) cochePasa(ambExt, azar(.15, .3)); if (ev(L.trafico * .03 * (noche ? .3 : 1))) claxonLejos(ambExt);
      if (!noche && ev({ playa: .25, puerto: .15 }[sub] || 0)) gaviota(ambExt);
      if (!noche && ev({ parque: .7, colinas: .5, centro: .08, colonia: .15 }[sub] || 0)) pajaro(ambExt);
      if (noche && ev({ colinas: .9, parque: .7, colonia: .4, playa: .15, centro: .05 }[sub] || 0)) grillo(ambExt);
      if (ev({ colonia: .04, colinas: .03 }[sub] || 0)) perro(ambExt);
      if (sub === 'puerto') { if (ev(.015)) bocinaBarco(ambExt); if (ev(.03)) grua(ambExt); if (ev(.06)) contenedor(ambExt); }
      if (L.mar > .1 && ahora() > olaT) { ola(ambExt, L.mar); olaT = ahora() + azar(4.5, 8); } }
    else if (e.zona === 'casino') { if (ev(.5)) tragaperras(ambInt); if (ev(.6)) fichas(ambInt); } }
  function musicaTick() {
    const e = est, dentro = e.zona !== 'calle', sub = dentro ? null : subzona(e.x, e.z), k = (e.jugando ? 1 : 0) * (e.coche ? (radioSuena() ? 0 : .2) : radioSuena() ? .1 : 1), h = (e.hora ?? 720) / 60, noche = h < 7 || h > 21.5;
    let paseo = 0, playa = 0, casino = 0;
    if (!dentro) { paseo = ({ centro: .2, parque: .38, colonia: .14 }[sub] || 0) * (noche ? .7 : 1); playa = lim(1 - (Math.hypot(e.x - 128, e.z - 15) - 10) / 60) * .85; paseo *= 1 - playa; }
    else if (e.zona === 'casino') casino = .8; else if (esTienda(e.zona)) paseo = .28;
    nivelPista(ZP.paseo, paseo * k, .8); nivelPista(ZP.playa, playa * k, .8); nivelPista(ZP.casino, casino * k, .6); }

  /* ---------- efectos de interfaz y sonido(tipo) ---------- */
  const tono = (f, dur, tipo, v, cuando = 0) => { const t = ahora() + cuando, o = O(tipo, f), g = G(0, busUi); o.connect(g); o.start(t); o.stop(env(g.gain, t, v, .004, dur)); };
  function sonido(tipo, op) {
    switch (tipo) {
      case 'dinero': campana(ahora(), 96, busUi, .08, .25); campana(ahora() + .07, 100, busUi, .08, .4); break;
      case 'pagar': tono(330, .12, 'triangle', .15); break;
      case 'tic': tono(900, .05, 'square', .04); break;
      case 'giro': for (let i = 0; i < 10; i++) tono(600 + i * 40, .04, 'square', .03, i * .08); break;
      case 'premio': [523, 659, 784, 1046].forEach((f, i) => tono(f, .22, 'triangle', .14, i * .09)); break;
      case 'gordo': for (let i = 0; i < 14; i++) tono([523, 659, 784, 1046][i % 4] * (1 + (i >> 2) * .5), .18, 'square', .06, i * .07); break;
      case 'mal': tono(160, .35, 'sawtooth', .09); tono(120, .4, 'triangle', .1, .05); break;
      case 'mensaje': tono(880, .08, 'sine', .15); tono(1320, .15, 'sine', .15, .1); break;
      case 'meta': [659, 784, 988, 1318].forEach((f, i) => tono(f, .3, 'triangle', .12, i * .1)); break;
      case 'puerta': { const pe = typeof window !== 'undefined' && window.pe; if (pe && pe.J && (pe.J.coche || null) !== (est.coche || null)) break; /* subir o bajar del coche: ya suenan sus puertas */ const t = ahora(), o = O('sawtooth', 70), g = G(0, F('bandpass', 1300, 6, busFx)); o.frequency.setValueAtTime(70, t); o.frequency.linearRampToValueAtTime(95, t + .3); o.connect(g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.12, t + .05); g.gain.linearRampToValueAtTime(0, t + .32); o.start(t); o.stop(t + .34); bombo(t + .32, busFx, .4, 100, 55, .15); golpeRuido(t + .32, busFx, .15, 'lowpass', 800, .1); break; }
      case 'golpe': if (est.coche) choque(op?.fuerza ?? 1); else { bombo(ahora(), busFx, .45, 140, 55, .09); golpeRuido(ahora(), busFx, .25, 'lowpass', 1200, .06); prioridad(.15, .15); } break;
      case 'disparo': disparo(op?.arma || est.arma, op); break;
      case 'disparo2': disparo(op?.arma || 'pistola', op || { dist: 25 }); break;
      case 'explosion': explosion(op); break;
      case 'choque': choque(op?.fuerza ?? 1); break;
      case 'claxon': claxon(true); setTimeout(() => claxon(false), 350); break;
      case 'puertaCoche': puertaCoche(ahora(), true); puertaCoche(ahora() + .5, false); break;
      default: break; } }

  /* ---------- reloj: lo llama quien usa el sonido ---------- */
  let ultT = null;
  function tick() { const t = ahora(), dt = ultT == null ? .04 : lim(t - ultT, 0, .5); ultT = t; ambienteTick(dt); musicaTick(); radioTick(); motorTick(dt); if (!est.coche && bocina) claxon(false); }
  function programar(hasta) { for (const p of pistas) p.programar(hasta);
    if (sir.on) { if (sir.t == null || sir.t < ahora()) sir.t = ahora() + .02; while (sir.t < hasta) { const f = sir.k ? 880 : 660; sir.o1.frequency.setTargetAtTime(f, sir.t, .012); sir.o2.frequency.setTargetAtTime(f, sir.t, .012); sir.k ^= 1; sir.t += .46; } } else sir.t = null; }
  function estado(e) { const antes = est.coche || null; Object.assign(est, e); const nuevo = est.coche || null; if ('coche' in e && nuevo !== antes) cambioCoche(antes, nuevo); }
  return Object.assign(api, {
    estado, tick, programar, sonido, claxon, sintonizar, siguienteEmisora,
    musicaVol(v, dentro) { nivelPista(discoP, v > .001 ? 1 : 0, .25); ir(discoSal.gain, v, .25); ir(discoLP.frequency, dentro ? 14000 : 450, .25); },
    sirenaVol(v) { sir.on = v > .002; ir(sir.g.gain, v, .2); },
    volumen(v) { pref.vol = lim(+v || 0); guardarPref(pref); ir(salida.gain, volumenFinal(), .05); },
    silencio(on) { pref.mudo = !!on; guardarPref(pref); ir(salida.gain, volumenFinal(), .05); },
    info: () => ({ emisora: radio.sel, nombre: EMISORAS[radio.sel]?.nombre || 'Apagada', vol: pref.vol, mudo: pref.mudo, entorno: entornoAct, zona: est.zona === 'calle' ? subzona(est.x, est.z) : est.zona, rpm: mv ? Math.round(mv.rpm) : 0, marcha: mv ? mv.marcha + 1 : 0, pistas: pistas.filter((p) => p.activo).map((p) => p.def.sem) }),
  }); }

/* ---------- en el navegador: un solo motor de sonido para el juego ---------- */
let S = null, ultExterno = 0;
export function iniciarAudio() {
  if (S) { if (S.A.state !== 'running') S.A.resume(); return; }
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
  S = crearSonido(new C({ latencyHint: 'interactive' })); enVivo(S);
}
function enVivo(S) {
  const leerJuego = () => { if (performance.now() - ultExterno < 400) return; const pe = window.pe; if (!pe || !pe.P || !pe.J) return; const { P, J } = pe; S.estado({ jugando: !!pe.jugando, zona: P.zona, hora: P.hora, x: J.x, z: J.z, yaw: J.yaw, coche: J.coche || null, arma: P.arma }); };
  // rótulo de la emisora y botón de silencio con su volumen
  const rotulo = document.createElement('div'); rotulo.id = 'radioRotulo';
  Object.assign(rotulo.style, { position: 'fixed', left: '50%', top: '96px', transform: 'translate(-50%,-8px)', textAlign: 'center', zIndex: 31, pointerEvents: 'none', opacity: 0, transition: 'opacity .3s, transform .3s', fontFamily: 'Fredoka,system-ui,sans-serif', color: '#fff', textShadow: '0 2px 10px rgba(0,0,0,.85)', background: 'rgba(16,12,28,.72)', border: '1px solid rgba(255,255,255,.12)', borderRadius: '16px', padding: '10px 26px' });
  S.alSintonizar = (i) => { const E = EMISORAS[i], cab = (s) => `<small style="display:block;font-size:12px;letter-spacing:4px;color:#3ad8ff;font-weight:700">${s}</small>`;
    rotulo.innerHTML = E ? `${cab(`RADIO · ${E.frec} FM`)}<b style="display:block;font-size:32px;font-weight:700;line-height:1.15">${E.nombre}</b><span style="font-size:13px;opacity:.75">${E.estilo} · N cambia de emisora</span>` : `${cab('RADIO')}<b style="display:block;font-size:32px;font-weight:700;line-height:1.15">Apagada</b><span style="font-size:13px;opacity:.75">N para encenderla</span>`;
    rotulo.style.opacity = 1; rotulo.style.transform = 'translate(-50%,0)'; clearTimeout(rotulo.t); rotulo.t = setTimeout(() => { rotulo.style.opacity = 0; rotulo.style.transform = 'translate(-50%,-8px)'; }, 2600); };
  const caja = document.createElement('div'); caja.id = 'sonidoCaja';
  Object.assign(caja.style, { position: 'fixed', right: '156px', bottom: '20px', display: 'flex', flexDirection: 'row-reverse', alignItems: 'center', gap: '8px', zIndex: 25 });
  const bt = document.createElement('button'); bt.title = 'Silencio (M)';
  Object.assign(bt.style, { width: '42px', height: '42px', borderRadius: '50%', background: 'rgba(16,12,28,.86)', border: '1px solid rgba(255,255,255,.12)', color: '#fff', cursor: 'pointer', display: 'grid', placeItems: 'center', padding: 0 });
  const barra = document.createElement('input'); barra.type = 'range'; barra.min = 0; barra.max = 100; barra.value = Math.round(S.pref.vol * 100); barra.title = 'Volumen';
  Object.assign(barra.style, { width: '0px', opacity: 0, transition: 'width .25s, opacity .25s', accentColor: '#ffd23a', cursor: 'pointer' });
  const pintarBoton = () => { const m = S.pref.mudo || S.pref.vol === 0; bt.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" stroke="none"/>${m ? '<path d="M16 9l5 6M21 9l-5 6"/>' : '<path d="M16 8.5a5 5 0 0 1 0 7"/><path d="M18.5 6a8.5 8.5 0 0 1 0 12"/>'}</svg>`; bt.style.color = m ? '#ff5a5a' : '#fff'; };
  bt.onclick = (ev) => { ev.stopPropagation(); S.silencio(!S.pref.mudo); pintarBoton(); bt.blur(); };
  barra.oninput = () => { S.volumen(barra.value / 100); if (S.pref.mudo && barra.value > 0) S.silencio(false); pintarBoton(); };
  caja.onmouseenter = () => { barra.style.width = '110px'; barra.style.opacity = 1; }; caja.onmouseleave = () => { barra.style.width = '0px'; barra.style.opacity = 0; barra.blur(); };
  caja.append(bt, barra); document.body.append(rotulo, caja); pintarBoton();
  // teclas: N emisora, H claxon, M silencio; y el acelerador para el motor
  const COD = { KeyW: 'gas', ArrowUp: 'gas', KeyS: 'atras', ArrowDown: 'atras', Space: 'freno' };
  addEventListener('keydown', (ev) => { const tg = ev.target?.tagName; if (tg === 'INPUT' && ev.target !== barra || tg === 'TEXTAREA') return; if (COD[ev.code]) S.teclas[COD[ev.code]] = 1; if (ev.repeat) return;
    if (ev.code === 'KeyM') { S.silencio(!S.pref.mudo); pintarBoton(); }
    if (ev.code === 'KeyN' && S.est.coche) S.siguienteEmisora(ev.shiftKey ? -1 : 1);
    if (ev.code === 'KeyH' && S.est.coche) S.claxon(true); });
  addEventListener('keyup', (ev) => { if (COD[ev.code]) S.teclas[COD[ev.code]] = 0; if (ev.code === 'KeyH') S.claxon(false); });
  addEventListener('blur', () => { S.teclas.gas = S.teclas.atras = S.teclas.freno = 0; S.claxon(false); });
  addEventListener('pointerdown', () => { if (S.A.state === 'suspended') S.A.resume(); });
  addEventListener('cocheQuemado', (ev) => { const c = ev.detail; S.sonido('explosion', c ? { x: c.x, z: c.z } : undefined); });
  let fallo = 0;
  setInterval(() => { try { leerJuego(); S.tick(); S.programar(S.A.currentTime + (document.hidden ? 1.5 : .3)); caja.style.display = document.body.classList.contains('fuera') ? 'none' : 'flex'; } catch (e) { if (!fallo++) console.warn('audio', e); } }, 40);
}
/** Volumen de NOVA (0 a 1); «dentro» = en la sala; fuera suena apagada, a través de la pared. */
export function musicaVol(v, dentro) { S?.musicaVol(v, dentro); }
/** Efectos: dinero, pagar, tic, giro, premio, gordo, mal, mensaje, puerta, meta, golpe, disparo, disparo2, explosion, choque, claxon, puertaCoche. op = { x, z } para que suene desde un sitio (y op.arma, op.fuerza). */
export function sonido(tipo, op) { S?.sonido(tipo, op); }
export function sirenaVol(v) { S?.sirenaVol(v); }
/** Estado del juego cada cuadro: { jugando, zona, hora, x, z, yaw, coche, arma }. Si nadie la llama, se lee window.pe. */
export function actualizarAudio(e) { if (!S) return; ultExterno = performance.now(); S.estado(e); }
export function siguienteEmisora(dir = 1) { S?.siguienteEmisora(dir); }
/** Pone una emisora (0 a 3) o -1 para apagar la radio. */
export function emisora(i) { S?.sintonizar(i, true); }
export function volumen(v) { S?.volumen(v); }
export function silencio(on) { S?.silencio(on); }
export function estadoAudio() { return S ? S.info() : null; }
