// Sonido hecho con el navegador: música de discoteca a 124 pulsaciones (bombo, charles, bajo) y efectos cortos.
let A = null, musica = null, master = null, sirena = null;
export const BPM = 124;
export function iniciarAudio() {
  if (A) { A.resume(); return; }
  A = new AudioContext(); master = A.createGain(); master.gain.value = .5; master.connect(A.destination);
  musica = A.createGain(); musica.gain.value = 0; const filtro = A.createBiquadFilter(); filtro.type = 'lowpass'; filtro.frequency.value = 900; musica.connect(filtro).connect(master); musica.filtro = filtro;
  { const o = A.createOscillator(), g = A.createGain(); o.type = 'square'; o.frequency.value = 700; g.gain.value = 0; const f = A.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1800; o.connect(f).connect(g).connect(master); o.start(); sirena = g; let k = 0; setInterval(() => { o.frequency.setTargetAtTime(k++ % 2 ? 960 : 640, A.currentTime, .05); }, 420); }
  const paso = 60 / BPM / 2, BAJO = [55, 55, 65.4, 49, 55, 55, 73.4, 65.4]; let n = 0, t = A.currentTime + .1;
  setInterval(() => { while (t < A.currentTime + .3) { const k = n % 2 === 0, b = n >> 1;
    if (k) { const o = A.createOscillator(), g = A.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + .12); g.gain.setValueAtTime(1, t); g.gain.exponentialRampToValueAtTime(.001, t + .28); o.connect(g).connect(musica); o.start(t); o.stop(t + .3); }
    else { const r = A.createBufferSource(), buf = A.createBuffer(1, 2205, 44100), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3; r.buffer = buf; const h = A.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = 7000; const g = A.createGain(); g.gain.value = .35; r.connect(h).connect(g).connect(musica); r.start(t); }
    if (!k) { const o = A.createOscillator(), g = A.createGain(); o.type = 'sawtooth'; o.frequency.value = BAJO[b % 8]; g.gain.setValueAtTime(.22, t); g.gain.exponentialRampToValueAtTime(.001, t + paso * .9); o.connect(g).connect(musica); o.start(t); o.stop(t + paso); }
    if (n % 16 === 4 || n % 16 === 12) { for (const f of [440, 554, 659]) { const o = A.createOscillator(), g = A.createGain(); o.type = 'triangle'; o.frequency.value = f * (b % 16 < 8 ? 1 : .89); g.gain.setValueAtTime(.05, t); g.gain.exponentialRampToValueAtTime(.001, t + .4); o.connect(g).connect(musica); o.start(t); o.stop(t + .45); } }
    t += paso; n++; } }, 50);
}
/** Volumen de la música (0 a 1) y si suena «a través de la pared» (apagada). */
export function musicaVol(v, dentro) { if (!A) return; musica.gain.setTargetAtTime(v, A.currentTime, .25); musica.filtro.frequency.setTargetAtTime(dentro ? 12000 : 500, A.currentTime, .25); }
export function sonido(tipo) {
  if (!A) return; const t = A.currentTime, nota = (f, d, tipo_ = 'sine', v = .2, cuando = 0) => { const o = A.createOscillator(), g = A.createGain(); o.type = tipo_; o.frequency.value = f; g.gain.setValueAtTime(v, t + cuando); g.gain.exponentialRampToValueAtTime(.001, t + cuando + d); o.connect(g).connect(master); o.start(t + cuando); o.stop(t + cuando + d + .05); };
  if (tipo === 'dinero') { nota(1318, .12, 'square', .06); nota(1760, .25, 'square', .06, .07); }
  if (tipo === 'pagar') nota(330, .12, 'triangle', .15);
  if (tipo === 'tic') nota(900, .05, 'square', .05);
  if (tipo === 'giro') for (let i = 0; i < 10; i++) nota(600 + i * 40, .04, 'square', .03, i * .08);
  if (tipo === 'premio') [523, 659, 784, 1046].forEach((f, i) => nota(f, .2, 'triangle', .14, i * .09));
  if (tipo === 'gordo') for (let i = 0; i < 14; i++) nota([523, 659, 784, 1046][i % 4] * (1 + (i >> 2) * .5), .18, 'square', .07, i * .07);
  if (tipo === 'mal') nota(160, .35, 'sawtooth', .1);
  if (tipo === 'mensaje') { nota(880, .08, 'sine', .15); nota(1320, .15, 'sine', .15, .1); }
  if (tipo === 'puerta') nota(120, .25, 'triangle', .2);
  if (tipo === 'meta') [659, 784, 988, 1318].forEach((f, i) => nota(f, .3, 'triangle', .12, i * .1));
  if (tipo === 'golpe') nota(220, .08, 'square', .1);
  if (tipo === 'disparo' || tipo === 'disparo2') { const r = A.createBufferSource(), n = 4410, buf = A.createBuffer(1, n, 44100), d = buf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 4; r.buffer = buf; const f = A.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = tipo === 'disparo' ? 2400 : 1300; const g = A.createGain(); g.gain.value = tipo === 'disparo' ? .9 : .4; r.connect(f).connect(g).connect(master); r.start(t); nota(90, .12, 'sine', tipo === 'disparo' ? .5 : .2); }
}

export function sirenaVol(v) { if (sirena) sirena.gain.setTargetAtTime(v, A.currentTime, .2); }
