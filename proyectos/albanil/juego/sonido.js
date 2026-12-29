// Sonidos sintetizados: nada de archivos.
let C, M, R, vol = .7; const lib = {};
export function volumen(v) { vol = v; if (M) M.gain.setTargetAtTime(v, C.currentTime, .05); }
export function despierta() {
  if (C) { C.resume(); return; } C = new (window.AudioContext || window.webkitAudioContext)(); const l = C.createDynamicsCompressor(); l.threshold.value = -12; l.ratio.value = 8; M = C.createGain(); M.gain.value = vol; M.connect(l).connect(C.destination);
  R = C.createBuffer(1, C.sampleRate * 2, C.sampleRate); const d = R.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; pajaros();
}
function soplo(f, q, dur, g, tipo = 'bandpass', f2) { const t = C.currentTime, s = C.createBufferSource(), b = C.createBiquadFilter(), a = C.createGain(); s.buffer = R; s.loop = true; b.type = tipo; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + dur); b.Q.value = q; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + .004); a.gain.exponentialRampToValueAtTime(.0004, t + dur); s.connect(b).connect(a).connect(M); s.start(t, Math.random()); s.stop(t + dur + .02); }
function tono(f, dur, g, tipo = 'sine', f2, ret = 0) { const t = C.currentTime + ret, o = C.createOscillator(), a = C.createGain(); o.type = tipo; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + .003); a.gain.exponentialRampToValueAtTime(.0004, t + dur); o.connect(a).connect(M); o.start(t); o.stop(t + dur + .02); }
const F = {
  poner(m) { const f = { granito: 620, arcilla: 480, barro: 900, piedra: 1100, esmalte: 1700 }[m] || 600; tono(f * (.95 + Math.random() * .1), .09, .16, 'triangle'); tono(110, .12, .35, 'sine', 60); soplo(f * 2.2, 1.2, .07, .22); },
  golpe(p, m) { const f = { granito: 780, arcilla: 560, barro: 1150, piedra: 1300, esmalte: 2100 }[m] || 700; tono(150 + p * 40, .1, .3 + p * .3, 'sine', 65); tono(f * (.97 + Math.random() * .06), .06 + p * .04, .08 + p * .08, 'triangle'); soplo(900, .8, .05, .15 + p * .15); },
  bien() { tono(1320, .16, .07, 'sine'); tono(1980, .2, .04, 'sine', 0, .05); },
  romper() { soplo(2600, .6, .25, .5, 'highpass'); for (let i = 0; i < 4; i++) tono(1400 + Math.random() * 1800, .08, .08, 'triangle', 0, i * .03); },
  coger() { soplo(420, 1, .1, .25); tono(260, .07, .12, 'triangle'); }, mezcla() { soplo(260, 1, .5, .45, 'lowpass'); }, agua() { soplo(900, .8, .5, .3, 'bandpass', 420); soplo(2600, .5, .3, .12); }, pala() { soplo(1500, .7, .22, .4, 'bandpass', 700); tono(520, .06, .06, 'triangle'); }, saco() { soplo(500, .6, .5, .4, 'lowpass'); soplo(2200, .4, .4, .1); }, quitar() { soplo(700, 2, .16, .3, 'bandpass', 300); },
  paso() { soplo(260 + Math.random() * 120, .8, .07, .11, 'lowpass'); }, papel() { soplo(3800, .5, .09, .1, 'highpass'); }, mal() { tono(190, .16, .12, 'triangle', 130); },
  corte() { soplo(3400, 3, .55, .35, 'bandpass', 2500); tono(420, .5, .06, 'sawtooth', 350); },
  dinero() { [880, 1175, 1568].forEach((f, i) => tono(f, .22, .07, 'triangle', 0, i * .07)); }, fin() { [523, 659, 784, 1047].forEach((f, i) => tono(f, .5, .08, 'triangle', 0, i * .13)); }
};
export function suena(n, ...a) { if (C && C.state === 'running') F[n](...a); }
const bucles = {}; // roce continuo: extender, barrer, vibrar
export function roce(n, on) {
  if (!C) return; let b = bucles[n];
  if (!b) { if (!on) return; const [tipo, f, q] = { base: ['bandpass', 900, .7], barrer: ['highpass', 2600, .5], vibra: ['lowpass', 180, 3], motor: ['lowpass', 210, 5], rodillo: ['bandpass', 1500, .6] }[n], s = C.createBufferSource(), k = C.createBiquadFilter(), g = C.createGain(), l = C.createOscillator(), lg = C.createGain(); s.buffer = R; s.loop = true; k.type = tipo; k.frequency.value = f; k.Q.value = q; g.gain.value = 0; l.frequency.value = n === 'vibra' ? 27 : n === 'motor' ? 13 : 2.6; lg.gain.value = n === 'vibra' ? 120 : f * .35; l.connect(lg).connect(k.frequency); s.connect(k).connect(g).connect(M); s.start(); l.start(); b = bucles[n] = { g, v: { base: .16, barrer: .09, vibra: .7, motor: .5, rodillo: .1 }[n] }; }
  if (b.on !== on) { b.on = on; b.g.gain.setTargetAtTime(on ? b.v : 0, C.currentTime, .04); }
}
function pajaros() { setTimeout(() => { if (C.state === 'running' && !document.hidden) { const f = 2600 + Math.random() * 1800, n = 2 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) tono(f * (1 + Math.random() * .15), .09, .012, 'sine', f * (.8 + Math.random() * .5), i * .13); } pajaros(); }, 2500 + Math.random() * 7000); }
