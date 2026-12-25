// Galgos en la llanura · caballo.js — caballo de campo con montura, riendas y jinete.
// Módulo ES sin dependencias: recibe THREE (r160). API: ../NOTAS.md. Créditos: assets_caballo/CREDITOS.md
// Sin clips: en cada fotograma se calculan andadura, dorso, cuello y patas (cinemática inversa con los cascos anclados al
// suelo del mundo), así que el ritmo siempre coincide con la velocidad real.
import { R as MALLA } from './assets_caballo/respaldo.js';
import { aplicarPelo, soloCobertura } from './pelo.js';
import { tinteRopa, vestir, ropaDe, zonasRopa, panuelo } from './personajes.js';
const BASE = new URL('./assets_caballo/', import.meta.url).href;
let T = null;
const TAU = Math.PI * 2, G = 9.81, E = 1.16;
const lim = (x, a, b) => x < a ? a : x > b ? b : x, mez = (a, b, t) => a + (b - a) * t, frac = x => x - Math.floor(x);
const suave = (a, b, x) => { const t = lim((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const dAng = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
const azar = x => frac(Math.sin(x * 127.1 + 311.7) * 43758.5453), onda = (f, c, n = 1) => Math.cos(TAU * n * (f - c));
const LENTO = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
// coordenadas de la malla original -> metros (origen en el suelo, bajo la silla; +z delante, +x izquierda)
const m3 = (x, y, z) => [x * E, (y + .8807) * E, (z + .25) * E];

// ===================== ESQUELETO =====================
const HUESOS = {
  cuerpo: [null, .0, .22, -.20], lomo: ['cuerpo', 0, .30, -.46], pelvis: ['lomo', 0, .28, -.66], torax: ['cuerpo', 0, .30, .0],
  cue1: ['torax', 0, .26, .26], cue2: ['cue1', 0, .42, .41], cue3: ['cue2', 0, .56, .53], cabeza: ['cue3', 0, .69, .66],
  oreI: ['cabeza', .062, .795, .755], oreD: ['cabeza', -.062, .795, .755],
  col1: ['pelvis', 0, .35, -.945], col2: ['col1', 0, .25, -1.005], col3: ['col2', 0, .11, -1.03], col4: ['col3', 0, -.05, -1.04], col5: ['col4', 0, -.21, -1.045],
};
for (const [L, s] of [['I', 1], ['D', -1]]) Object.assign(HUESOS, {
  ['esc' + L]: ['torax', .11 * s, .36, .05], ['hum' + L]: ['esc' + L, .15 * s, .07, .30], ['rad' + L]: ['hum' + L, .148 * s, -.09, .15], ['car' + L]: ['rad' + L, .148 * s, -.45, .172], ['men' + L]: ['car' + L, .15 * s, -.725, .158], ['cas' + L]: ['men' + L, .155 * s, -.80, .208],
  ['fem' + L]: ['pelvis', .12 * s, .20, -.78], ['tib' + L]: ['fem' + L, .15 * s, -.02, -.62], ['met' + L]: ['tib' + L, .148 * s, -.37, -.90], ['pme' + L]: ['met' + L, .15 * s, -.72, -.885], ['pca' + L]: ['pme' + L, .155 * s, -.80, -.828],
  ['est' + L]: ['cuerpo', .235 * s, .23, -.18],
});
const NOMBRES = Object.keys(HUESOS), IDX = Object.fromEntries(NOMBRES.map((n, i) => [n, i]));
// envolventes para repartir el peso de la piel: hueso -> [a, b, radio] (coordenadas de la malla)
const ENV = {
  cuerpo: [[0, .16, -.40], [0, .16, -.02], .42], lomo: [[0, .2, -.46], [0, .2, -.60], .40], pelvis: [[0, .22, -.66], [0, .2, -.93], .36], torax: [[0, .18, .06], [0, .12, .32], .38],
  cue1: [[0, .27, .27], [0, .42, .41], .33], cue2: [[0, .42, .41], [0, .56, .53], .25], cue3: [[0, .56, .53], [0, .67, .63], .22], cabeza: [[0, .69, .68], [0, .45, .92], .20],
};
for (const [L, s] of [['I', 1], ['D', -1]]) {
  const j = n => HUESOS[n + L].slice(1), p = (n, a, b, r) => { ENV[n + L] = [a, b, r, s]; };
  p('esc', [.13 * s, .28, .10], j('hum'), .20); p('hum', j('hum'), j('rad'), .17); p('rad', j('rad'), j('car'), .13); p('car', j('car'), j('men'), .10); p('men', j('men'), j('cas'), .085); p('cas', j('cas'), [.155 * s, -.88, .25], .10);
  p('fem', j('fem'), j('tib'), .22); p('tib', j('tib'), j('met'), .15); p('met', j('met'), j('pme'), .11); p('pme', j('pme'), j('pca'), .085); p('pca', j('pca'), [.155 * s, -.88, -.78], .10);
}
function dSeg(x, y, z, a, b) { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], t = lim(((x - a[0]) * ux + (y - a[1]) * uy + (z - a[2]) * uz) / (ux * ux + uy * uy + uz * uz), 0, 1); return Math.hypot(x - a[0] - ux * t, y - a[1] - uy * t, z - a[2] - uz * t); }
// suaviza los pesos por vecindad (vértices soldados por posición): sin esto la nalga y la babilla se parten al galopar
function difunde(si, sw, P, ind, veces) {
  const n = P.length / 3, K = NOMBRES.length, M = new Map(), r = new Uint32Array(n); for (let i = 0; i < n; i++) { const k = Math.round(P[i * 3] * 2e3) + ',' + Math.round(P[i * 3 + 1] * 2e3) + ',' + Math.round(P[i * 3 + 2] * 2e3); let v = M.get(k); if (v === undefined) M.set(k, v = M.size); r[i] = v; }
  const m = M.size; let A = new Float32Array(m * K), B = new Float32Array(m * K); const g = new Uint8Array(m), y = new Float32Array(m); for (let i = 0; i < n; i++) { y[r[i]] = P[i * 3 + 1]; for (let k = 0; k < 4; k++) if (sw[i * 4 + k]) A[r[i] * K + si[i * 4 + k]] = sw[i * 4 + k]; }
  const ar = new Set(); for (let i = 0; i < ind.length; i += 3) for (let j = 0; j < 3; j++) { const a = r[ind[i + j]], b = r[ind[i + (j + 1) % 3]]; if (a !== b) ar.add(a < b ? a * m + b : b * m + a); }
  const E2 = [...ar].map(k => [Math.floor(k / m), k % m]); for (const [a, b] of E2) { g[a]++; g[b]++; }
  for (let v = 0; v < veces; v++) { B.fill(0); for (const [a, b] of E2) for (let k = 0, p = a * K, q = b * K; k < K; k++, p++, q++) { B[p] += A[q]; B[q] += A[p]; } for (let i = 0; i < m; i++) { const f = g[i] ? .5 * suave(.35, .8, y[i]) + (g[i] ? .12 : 0) : 0, d = f / (g[i] || 1); for (let k = 0, p = i * K; k < K; k++, p++) A[p] = A[p] * (1 - f) + B[p] * d; } }
  for (let i = 0; i < n; i++) { const o = r[i] * K, c = []; for (let k = 0; k < K; k++) if (A[o + k] > .004) c.push([k, A[o + k]]); c.sort((a, b) => b[1] - a[1]); c.length = Math.min(4, c.length); const t = c.reduce((a, q) => a + q[1], 0) || 1; for (let k = 0; k < 4; k++) { si[i * 4 + k] = c[k] ? c[k][0] : 0; sw[i * 4 + k] = c[k] ? c[k][1] / t : 0; } }
}
function pesosPiel(P, modo) { // P en metros
  const n = P.length / 3, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const x = P[i * 3] / E, y = P[i * 3 + 1] / E - .8807, z = P[i * 3 + 2] / E - .25; let c = [];
    if (modo === 'silla') c = [[IDX.cuerpo, 1]]; else if (modo === 'estribos') c = [[IDX[x > 0 ? 'estI' : 'estD'], 1]];
    else {
      for (const k in ENV) { const e = ENV[k]; if (e[3] && e[3] * x < -.01) continue; const d = dSeg(x, y, z, e[0], e[1]); if (d < e[2]) c.push([IDX[k], (1 - d / e[2]) ** 3]); }
      if (modo === 'manta') c = c.filter(q => q[0] === IDX.cuerpo || q[0] === IDX.lomo || q[0] === IDX.torax);
      if (y > .775 && z > .70) { const o = suave(.785, .825, y); for (const q of c) q[1] *= 1 - o; c.push([IDX[x > 0 ? 'oreI' : 'oreD'], o]); }
      if (!c.length) { let b = 1e9, bk = 'cuerpo'; for (const k in ENV) { const e = ENV[k], d = dSeg(x, y, z, e[0], e[1]) / e[2]; if (d < b) { b = d; bk = k; } } c = [[IDX[bk], 1]]; }
    }
    let t = c.reduce((a, q) => a + q[1], 0); if (t < 1e-9) { c = [[IDX.cuerpo, 1]]; t = 1; } for (const q of c) q[1] /= t; c.sort((a, b) => b[1] - a[1]); c.length = Math.min(4, c.length); t = c.reduce((a, q) => a + q[1], 0);
    c.forEach((q, k) => { si[i * 4 + k] = q[0]; sw[i * 4 + k] = q[1] / t; });
  }
  return [si, sw];
}
function ponPiel(g, modo, veces = 0) { const [si, sw] = pesosPiel(g.attributes.position.array, modo); if (veces) difunde(si, sw, g.attributes.position.array, g.index.array, veces); g.setAttribute('skinIndex', new T.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(sw, 4)); return g; }

// ===================== ANDADURAS =====================
// toques: fase en que pisa cada pata [mano I, mano D, pie I, pie D]. Paso: lateral en 4 tiempos. Trote: diagonales.
// Galope: pie de fuera -> pie de dentro + mano de fuera -> mano de dentro (la que guía) -> suspensión; al correr se abre en 4 tiempos.
const ANDAR = [
  v => ({ L: 1.12 + .44 * v, D: .63, toques: [.25, .75, 0, .5], alza: [.085, .075], casco: [.95, .85], rod: .8, bote: .013, dy: -.012, cab: 0, pel: .015, nod: .055, ancho: .88 }),
  v => ({ L: 1.25 + .43 * v, D: mez(.46, .36, suave(2, 5.5, v)), toques: [.5, 0, 0, .5], alza: [.17, .14], casco: [1.35, 1.15], rod: 1.25, bote: .036, dy: -.03, cab: 0, pel: .02, nod: .012, ancho: .8 }),
  v => { const k = suave(6, 14, v); return { L: 1.65 + .33 * v, D: mez(.36, .205, suave(4, 14, v)), toques: [mez(.53, .49, k), mez(.29, .37, k), mez(.27, .115, k), 0], alza: [mez(.22, .32, k), mez(.17, .26, k)], casco: [1.6, 1.5], rod: mez(1.35, 1.75, k), bote: mez(.055, .042, k), dy: mez(-.055, -.10, k), cab: mez(.075, .05, k), pel: mez(.12, .22, k), nod: mez(.085, .13, k), ancho: mez(.7, .55, k) }; },
];
const NUM = ['L', 'D', 'rod', 'bote', 'dy', 'cab', 'pel', 'nod', 'ancho'], PAR = ['alza', 'casco'];
const _a = [], V3 = () => new T.Vector3(), Q4 = () => new T.Quaternion();

class Motor {
  constructor(semilla = 1) {
    this.J = {}; this.loc = {}; for (const n of NOMBRES) this.J[n] = new T.Vector3(...m3(...HUESOS[n].slice(1))); for (const n of NOMBRES) { const p = HUESOS[n][0]; this.loc[n] = p ? this.J[n].clone().sub(this.J[p]) : this.J[n].clone(); }
    this.q = {}; this.p = {}; for (const n of NOMBRES) { this.q[n] = Q4(); this.p[n] = this.J[n].clone(); }
    const ang = v => Math.atan2(v.z, -v.y); this.patas = [];
    for (let i = 0; i < 4; i++) {
      const del = i < 2, L = i % 2 ? 'D' : 'I', n = (del ? ['hum', 'rad', 'car', 'men', 'cas'] : ['fem', 'tib', 'met', 'pme', 'pca']).map(k => k + L), j = n.map(k => this.J[k]), v = [0, 1, 2, 3].map(k => j[k + 1].clone().sub(j[k]));
      const c = { i, del, L, n, l: v.map(q => Math.hypot(q.y, q.z)), r: v.map(ang), casa: new T.Vector3(j[4].x, 0, j[4].z), hc: j[4].y, punta: .105 * E, pos: new T.Vector3(j[4].x, 0, j[4].z), ancla: V3(), ini: V3(), apoyo: true, o: 0, u: 0, h: 0, hp: 0, s: 0, paso: -1, carga: 1, falta: 0 };
      c.largo = del ? j[0].y : j[0].y; this.patas.push(c);
    }
    this.fase = azar(semilla); this.w = [1, 0, 0]; this.v = 0; this.giro = 0; this.pend = 0; this.pos = V3(); this.yaw = null; this.extra = V3(); this.quieto = 0; this.t = semilla * 7.3; this.sem = semilla; this.mano = 1; this.amp = 0; this.ac = 0; this.rol = 0; this.aire = 0; this.tuck = 0; this.sienta = 0; this.vy = 0; this.anda = false; this.g = 0;
    this.pg = 0; this.cuelloL = 0; this.miraL = 0; this.cola = [0, 1, 2, 3, 4].map(() => ({ a: 0, va: 0, l: 0, vl: 0 })); this.crin = V3(); this.crinV = V3(); this.ore = [0, 0]; this.P = null; this.antP = V3(); this.trans = 0; this.dy = 0; this.cabeceo = 0; this.accion = 'quieto'; this.tAcc = 0; this.carne = [0, 0, 0, 0]; this.carneV = [0, 0, 0, 0]; this.barriga = 0; this.barrigaV = 0; this.peso = 0; this.pesoV = 0; this.alien = 0; this.soplo = 0; this.crinB = V3(); this.hunde = 0; this.ini = true;
  }
  suelo(x, z) { if (!this.H) return z * Math.tan(this.pend); return this.H(this.qx + x * this.cy + z * this.sy, this.qz - x * this.sy + z * this.cy) - this.pos.y + this.alto0; }
  aMundo(m, o) { return o.set(this.qx + m.x * this.cy + m.z * this.sy, m.y + this.pos.y, this.qz - m.x * this.sy + m.z * this.cy); }
  aMarco(w, o) { const x = w.x - this.qx, z = w.z - this.qz; return o.set(x * this.cy - z * this.sy, w.y - this.pos.y, x * this.sy + z * this.cy); }

  actualizar(objeto, est, dt) {
    dt = lim(dt || 0, 0, .1); const p1 = objeto.position, e = objeto.quaternion, y1 = Math.atan2(2 * (e.x * e.z + e.w * e.y), 1 - 2 * (e.x * e.x + e.y * e.y));
    if (this.yaw === null || this.pos.distanceTo(p1) > .6 + (est.vel || 0) * dt * 4 || Math.abs(dAng(y1 - this.yaw)) > .5 + 6 * dt) { this.pos.copy(p1); this.yaw = y1; this.ini = true; this.extra.set(0, 0, 0); }
    const p0 = this.p0 || (this.p0 = V3()), y0 = this.yaw; p0.copy(this.pos); const n = dt > 1 / 45 ? Math.ceil(dt * 60) : 1, q = this.p1 || (this.p1 = V3());
    for (let k = 1; k <= n; k++) this.paso(q.copy(p0).lerp(p1, k / n), y0 + dAng(y1 - y0) * k / n, est, dt / n);
  }

  paso(pos, yaw, est, dt) {
    const h = Math.max(dt, 1e-4), ex = (k, r) => 1 - Math.exp(-dt * r), dx = pos.x - this.pos.x, dz = pos.z - this.pos.z, vm = Math.hypot(dx, dz) / h, ve = Math.max(0, est.vel || 0), dyw = pos.y - this.pos.y;
    // el ritmo sale del desplazamiento medido; si el objeto no se mueve pero vel > 0, funciona como en una cinta
    if (dt > 0) this.quieto = vm < ve * .1 && ve > .25 ? this.quieto + dt : 0; const cinta = this.quieto > .05, vr = cinta || Math.abs(vm - ve) > ve * .6 ? ve : vm, v0 = this.v;
    this.v += (vr - this.v) * ex(0, 12); const v = this.v, gm = cinta || dt <= 0 ? (est.giro || 0) : dAng(yaw - this.yaw) / h; this.giro += (lim(gm, -4, 4) - this.giro) * ex(0, 8); this.yaw = yaw; this.pos.copy(pos);
    this.cy = Math.cos(yaw); this.sy = Math.sin(yaw); if (cinta) { this.extra.x += this.sy * ve * dt; this.extra.z += this.cy * ve * dt; } this.qx = pos.x + this.extra.x; this.qz = pos.z + this.extra.z;
    this.t += dt; const t = this.t, ac = this.ac += (lim((this.v - v0) / h, -12, 12) - this.ac) * ex(0, 6);
    // --- terreno
    this.H = est.H || null; this.alto0 = 0; let alto = 0; const zd = .5, zt = -.62;
    if (this.H) { alto = pos.y - this.H(this.qx, this.qz); if (cinta) { this.alto0 = 0; } }
    const pe = this.H ? Math.atan2(this.suelo(0, zd) - this.suelo(0, zt), zd - zt) : lim(est.pendiente || 0, -.6, .6); this.pend = this.ini ? pe : this.pend + (lim(pe, -.6, .6) - this.pend) * ex(0, 9);
    let acc = est.accion || 'quieto'; if (acc !== this.accion) { this.accion = acc; this.tAcc = 0; } this.tAcc += dt;
    this.vy += ((dt > 0 ? dyw / h : 0) - this.vy) * ex(0, 18); const vuela = alto > .1 || (acc === 'saltar' && !this.H && this.tAcc > .15 && this.tAcc < .65); this.aire += ((vuela ? 1 : 0) - this.aire) * ex(0, 13);
    const sube = lim(this.H ? this.vy * .14 : Math.cos(lim((this.tAcc - .15) / .5, 0, 1) * Math.PI) * .5, -.5, .5); this.sube = (this.sube || 0) + (sube - (this.sube || 0)) * ex(0, 10);
    // --- andadura
    const marcha = v > .22 || (this.anda && v > .12); let g = v < 2.3 ? 0 : v < 5 ? 1 : 2; if (acc === 'paso' && v < 2.8) g = 0; if (acc === 'trote' && v > 1.3 && v < 6.2) g = 1; if (acc === 'galope' && v > 2.8) g = 2; if (this.g === 2 && g === 1 && v > 4.4) g = 2; if (this.g === 1 && g === 0 && v > 2) g = 1; this.g = g;
    const ws = this.w; for (let i = 0; i < 3; i++) ws[i] += ((i === g ? 1 : 0) - ws[i]) * (this.ini ? 1 : ex(0, 3.2)); /* cambio de aire en unos tres trancos, sin saltos */ const sw = ws[0] + ws[1] + ws[2], A = [ANDAR[0](Math.min(v, 2.8)), ANDAR[1](lim(v, 1, 6.2)), ANDAR[2](Math.max(v, 2.8))], P = this.P || (this.P = { alza: [0, 0], casco: [0, 0] });
    for (const k of NUM) { P[k] = 0; for (let i = 0; i < 3; i++) P[k] += A[i][k] * ws[i] / sw; } for (const k of PAR) for (let j = 0; j < 2; j++) { P[k][j] = 0; for (let i = 0; i < 3; i++) P[k][j] += A[i][k][j] * ws[i] / sw; }
    if (this.aire < .2 && g !== 2 || this.g2t === undefined) { if (this.giro > .12) this.mano = 1; else if (this.giro < -.12) this.mano = -1; this.g2t = 0; } else { const quiere = this.giro > .22 ? 1 : this.giro < -.22 ? -1 : this.mano; this.g2t = quiere !== this.mano ? this.g2t + dt : 0; if (this.g2t > .35 && frac(this.fase) > .72) { this.mano = quiere; this.g2t = 0; } }
    const tq = A[g].toques, to = g === 2 && this.mano < 0 ? [tq[1], tq[0], tq[3], tq[2]] : tq, D = P.D, f = marcha ? v / P.L : 0; this.f = f;
    if (marcha && !this.anda && dt > 0) { this.fase = .52; } this.fase = frac(this.fase + f * dt * (1 - .75 * this.aire)); const fi = this.fase;
    this.amp += ((marcha ? 1 : 0) - this.amp) * ex(0, marcha ? 7 : 5); this.anda = marcha; const amp = this.amp * (1 - this.aire), W = i => ws[i] / sw * amp;
    // --- frenada: tercio trasero hundido y pies metidos
    const fr = lim(Math.max(acc === 'frenar' && v > .6 ? .75 : 0, -ac / 6 - .25), 0, 1) * lim(v / 2.5, 0, 1); this.sienta += (fr - this.sienta) * ex(0, fr > this.sienta ? 9 : 4); const si = this.sienta;
    const pas = this.pg += ((acc === 'pastar' && v < .3 ? 1 : 0) - this.pg) * ex(0, 2.2);
    // --- tronco
    const midA = D / 2, bob = W(0) * P.bote * onda(fi, .06, 2) - W(1) * P.bote * onda(fi, midA, 2) + W(2) * P.bote * onda(fi, .86), bobn = W(0) * .4 * onda(fi, .06, 2) - W(1) * onda(fi, midA, 2) + W(2) * onda(fi, .86);
    const cab = W(2) * P.cab * onda(fi, .6) + W(0) * .008 * onda(fi, .3, 2) - si * .13 + .085 * pas - lim(ac, -4, 5) * .009 * amp - this.aire * this.sube * .55, resp = Math.sin(t * (1.4 + this.amp * 2)) * .003;
    const rolE = -Math.atan(v * this.giro / G) * .62; this.rol += (lim(rolE, -.34, .34) - this.rol) * ex(0, 5); const vaiv = W(0) * .022 * onda(fi, .3) + W(1) * .008 * onda(fi, .2), rol = this.rol + vaiv;
    for (let i = 0; i < 4; i++) { this.carneV[i] += (-this.carne[i] * 620 - this.carneV[i] * 13) * dt; this.carne[i] = lim(this.carne[i] + this.carneV[i] * dt, -.024, .024); } this.barrigaV += (-this.barriga * 210 - this.barrigaV * 8 - (this.ac * .25)) * dt; this.barriga = lim(this.barriga + this.barrigaV * dt, -.03, .03); this.pesoV += (-this.peso * 380 - this.pesoV * 24) * dt; this.peso += this.pesoV * dt;
    // aliento: al galope va acoplado a la zancada; en reposo, unas 14 veces por minuto y más hondo después de correr
    this.sofoco = (this.sofoco || 0) + (lim(v / 14, 0, 1) - (this.sofoco || 0)) * dt * (v > 6 ? .05 : .025); this.alien = frac(this.alien + dt * (.22 + 1.1 * this.sofoco)); this.soplo = Math.sin(TAU * (W(2) > .5 ? fi - .1 : this.alien)) * (.6 + .9 * this.sofoco);
    // sudor: se moja corriendo (medio minuto de galope tendido lo empapa) y se seca despacio; la espuma sale con mucho sudor
    this.sudor = lim((this.sudor || 0) + dt * (v > 6 ? .024 * v / 14 : v > 2.5 ? .002 : -.0035), 0, 1); if (est.sudor != null) this.sudor = lim(+est.sudor || 0, 0, 1); this.espuma = suave(.5, .9, this.sudor);
    const peso = (1 - this.amp) * Math.sin(t * .23 + this.sem) * .012, dy = this.peso + P.dy * this.amp + bob + resp - si * .075 - .075 * pas; this.bob = bobn; this.dy = dy;
    const q = this.q, p = this.p, eu = this.eu || (this.eu = new T.Euler()), X = (o, x, y = 0, z = 0) => o.setFromEuler(eu.set(x, y, z, 'ZYX')), tmp = this.tq || (this.tq = Q4()), hijo = (n, pa, x, y, z) => { q[n].copy(q[pa]).multiply(X(tmp, x, y, z)); p[n].copy(this.loc[n]).applyQuaternion(q[pa]).add(p[pa]); };
    X(q.cuerpo, cab - this.pend * .92, 0, rol); const hy = (this.suelo(0, zd) * -zt + this.suelo(0, zt) * zd) / (zd - zt), base = this.aire > .02 ? mez(hy, 0, this.aire) : hy;
    p.cuerpo.copy(this.J.cuerpo); p.cuerpo.y += dy; p.cuerpo.x += -Math.sin(this.rol) * p.cuerpo.y * .8 + peso + W(0) * .012 * onda(fi, .28); p.cuerpo.z += -Math.sin(-this.pend) * -.0 - si * .05; p.cuerpo.y = p.cuerpo.y * mez(1, Math.cos(this.pend), .5) + base;
    const flex = W(2) * P.pel * onda(fi, .97), curva = lim(this.giro * .12, -.2, .2);
    hijo('lomo', 'cuerpo', -flex * .45 - si * .10, -curva * .4, W(0) * .02 * onda(fi, .8)); hijo('pelvis', 'lomo', -flex * .55 - si * .14, -curva * .4, W(0) * .028 * onda(fi, .8) + (1 - this.amp) * Math.sin(t * .19 + this.sem) * .02);
    hijo('torax', 'cuerpo', -W(2) * .03 * onda(fi, .1), curva * .3, 0);
    // --- cuello: cabecea contra el dorso, se estira al galope y se dobla hacia la curva
    const nod = W(0) * P.nod * onda(fi, .2, 2) + W(1) * P.nod * onda(fi, .1, 2) + W(2) * P.nod * onda(fi, .56); this.cuelloL += (lim(this.giro * .3 + (est.mira || 0) * .6, -.75, .75) - this.cuelloL) * ex(0, 4); if (this.amp < .3) this.miraL += ((azar(Math.floor(t / 4.7) + this.sem) - .5) * (pas > .3 ? .15 : .9) - this.miraL) * ex(0, 1.3); else this.miraL *= 1 - ex(0, 3);
    const estira = W(2) * mez(.10, .30, suave(6, 15, v)), alza = -.10 * W(1) - si * .28 - .10 * W(2) * (1 - suave(6, 12, v)), cu = nod + estira + alza - cab * .75 + this.pend * .35 - this.aire * .05 + pas * 1.62 + (1 - this.amp) * (Math.sin(t * .31 + this.sem) * .035 + .02), l = this.cuelloL + this.miraL; this.cu = (this.cu ?? cu) + (cu - (this.cu ?? cu)) * ex(0, 22); const c = this.cu;
    hijo('cue1', 'torax', c * .42 + pas * .62, l * .28, -rol * .4); hijo('cue2', 'cue1', c * .30, l * .28, -rol * .3); hijo('cue3', 'cue2', c * .20, l * .24, 0); hijo('cabeza', 'cue3', -c * (.55 - pas * .10) - nod * .3 + si * .22 + W(2) * .06 + pas * (.05 + .05 * Math.sin(t * 5.2)), l * .25, Math.sin(t * .7) * .015 * (1 - this.amp));
    // orejas: juegan de reposo, adelante al trote, algo atrás al galope
    for (let i = 0; i < 2; i++) { const k = Math.floor(t * .55 + i * .37), a = azar(k + i * 17 + this.sem), ob = this.amp > .5 ? mez(-.05, .55, suave(8, 15, v)) + (a > .75 ? .35 : 0) : a > .55 ? .55 : -.12; this.ore[i] += (ob - this.ore[i]) * ex(0, 9); const L = i ? 'D' : 'I', s = i ? -1 : 1; hijo('ore' + L, 'cabeza', -this.ore[i], this.ore[i] > .2 ? s * this.ore[i] * .9 : 0, 0); }
    // --- cola y crin: muelles que arrastran detrás del movimiento; al arrancar se van atrás y al frenar se vienen adelante (inercia)
    { const a0 = (v - (this.vAc ?? v)) / h; this.vAc = v; this.acc = (this.acc || 0) + (lim(a0, -12, 12) - (this.acc || 0)) * ex(0, 8); if (this.ini) this.acc = 0; }
    const lev = .10 + this.amp * (.10 + .75 * suave(2, 13, v)) * (1 + .12 * onda(fi, .3)) + this.aire * .3 + lim(-this.vy, -2, 2) * .15, aba = this.amp < .2 && azar(Math.floor(t / 3.1) + this.sem) > .55 ? Math.sin(t * 5.5) * .35 * suave(0, .5, frac(t / 3.1)) * suave(1, .6, frac(t / 3.1)) : 0; let pa = lev, pl = aba - this.giro * .30 - W(0) * .06 * onda(fi, .3);
    for (let i = 0; i < 5; i++) { const s = this.cola[i], k = 90 - i * 12, d = 9 - i * .8; s.va += ((pa - s.a) * k - s.va * d + (bobn - (this.bAnt || 0)) / h * .35 * i + this.acc * (2.2 + .6 * i)) * dt; s.vl += ((pl - s.l) * k - s.vl * d) * dt; if (this.ini) { s.a = pa; s.va = 0; } s.a = lim(s.a + s.va * dt, -.4, 1.7); s.l = lim(s.l + s.vl * dt, -.8, .8); pa = s.a * .96; pl = s.l * 1.06; } this.bAnt = bobn;
    X(q.col1, this.cola[0].a, 0, 0).premultiply(X(tmp, 0, 0, this.cola[0].l)); q.col1.premultiply(X(tmp, 0, 0, rol * .5)); p.col1.copy(this.loc.col1).applyQuaternion(q.pelvis).add(p.pelvis); for (let i = 2; i < 6; i++) { const s = this.cola[i - 1]; X(q['col' + i], s.a * (1 - .10 * (i - 1)), 0, s.l); p['col' + i].copy(this.loc['col' + i]).applyQuaternion(q['col' + (i - 1)]).add(p['col' + (i - 1)]); }
    const cv = this.crinV, cr = this.crin, tx = -this.giro * .05 * v * .3, ty = lim(-(this.dy - (this.dyA ?? this.dy)) / h, -1.5, 1.5) * .10, tz = -lim(v * .012, 0, .16); this.dyA = this.dy; cv.x += ((tx - cr.x) * 120 - cv.x * 9) * dt; cv.y += ((ty - cr.y) * 160 - cv.y * 9) * dt; cv.z += ((tz - cr.z) * 90 - cv.z * 9 - this.acc * 1.6) * dt; cr.addScaledVector(cv, dt); cr.x = lim(cr.x, -.12, .12); cr.y = lim(cr.y, -.05, .14); cr.z = lim(cr.z, -.2, .1); this.crinB.lerp(cr, ex(0, 9));
    // --- patas
    const Tap = f > 0 ? D / f : 0, Tv = f > 0 ? (1 - D) / f : .4, w = this.wv || (this.wv = V3()), fin = this.fv || (this.fv = V3()); let libre = -1; for (const c of this.patas) if (c.paso >= 0) libre = c.i;
    for (const c of this.patas) {
      const k = c.del ? 0 : 1; if (this.ini || !marcha && this.amp < .05) c.o = to[c.i]; else c.o = frac(c.o + lim(dAng((to[c.i] - c.o) * TAU) / TAU, -.8 * dt * Math.max(1, f), .8 * dt * Math.max(1, f)));
      const s = frac(fi - c.o); c.s = s; const casaZ = c.casa.z + (c.del ? -.03 - .05 * W(2) : -.02) * this.amp + si * (c.del ? .10 : .30), casaX = c.casa.x * mez(1, P.ancho, this.amp);
      const enApoyo = marcha ? s < D : c.paso < 0;
      if (this.ini) { c.pos.set(c.casa.x, 0, c.casa.z + (marcha ? P.L * (D / 2 - Math.min(s, D)) : 0)); c.pos.y = this.suelo(c.pos.x, c.pos.z); this.aMundo(c.pos, c.ancla); c.apoyo = true; c.h = 0; }
      if (this.aire > .35) { // salto: manos recogidas al subir, pies al bajar; al final las manos buscan el suelo
        const su = this.sube, ob = fin.set(casaX * .8, this.J[c.n[4]].y - c.hc, c.casa.z); if (c.del) { ob.z += mez(.38, .12, suave(-.2, .3, su)); ob.y = mez(.10, .58, suave(-.35, .1, su)); } else { ob.z += mez(.28, -.42, suave(-.25, .35, su)); ob.y = mez(.52, .16, suave(-.15, .35, su)); }
        c.pos.lerp(ob, ex(0, 14)); c.h += ((c.del ? mez(.1, 1.7, suave(-.35, .1, su)) : 1.1) - c.h) * ex(0, 12); c.hp = c.h * .8; c.rod = c.del ? mez(.1, 2, suave(-.3, .1, su)) : 0; c.apoyo = false; c.ini.copy(c.pos); c.u0 = 0; c.carga = 0; c.vuelo = true; this.pata(c, ex); continue;
      }
      if (c.vuelo) { c.vuelo = false; this.pisa(c, .9, 'recepcion'); c.pos.y = this.suelo(c.pos.x, c.pos.z); this.aMundo(c.pos, c.ancla); c.apoyo = true; c.h *= .3; c.libre = .12; } if (c.libre > 0) c.libre -= dt;
      if (marcha) {
        c.paso = -1; if (enApoyo || c.libre > 0) { if (!c.apoyo) { c.apoyo = true; const go = Math.min(1, v / 12); this.pisa(c, .2 + .8 * go, 'apoyo'); this.carneV[c.i] -= .10 + .42 * go; this.barrigaV -= .05 + .16 * go; this.pesoV -= .02 + .10 * go; c.pos.y = this.suelo(c.pos.x, c.pos.z); this.aMundo(c.pos, c.ancla); } } else if (c.apoyo) { c.apoyo = false; this.carneV[c.i] += .05 + .012 * v; c.ini.copy(c.pos); c.hi = c.h; c.s0 = s; }
        if (c.apoyo) {
          this.aMarco(c.ancla, c.pos); const r = lim(s / D, 0, 1); c.carga = Math.sin(Math.PI * lim(r * 1.02, 0, 1)) ** .7; c.h += (.62 * suave(.74, 1, r) * (.5 + .5 * lim(v / 6, 0, 1)) - c.h) * ex(0, 40); c.hp = c.h * .5; c.rod = .07; c.u = 0;
        } else {
          const u = lim((s - c.s0) / Math.max(.05, 1 - c.s0), 0, 1); c.u = u; const gi = this.giro * Tap / 2; fin.set(casaX + casaZ * gi + v * this.giro * Tap * Tap / 8, 0, casaZ + v * Tap / 2 - casaX * gi); const m0 = -lim(v * Tv * .30, 0, .75), m1 = -lim(v * Tv * .22, 0, .75), u2 = u * u, u3 = u2 * u;
          c.pos.z = (2 * u3 - 3 * u2 + 1) * c.ini.z + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * fin.z + (u3 - u2) * m1; c.pos.x = mez(c.ini.x, fin.x, suave(0, 1, u)); const pk = c.del ? .46 : .42, sub = u < pk ? Math.sin(Math.PI / 2 * u / pk) : Math.cos(Math.PI / 2 * (u - pk) / (1 - pk)) ** 1.25;
          c.pos.y = this.suelo(c.pos.x, c.pos.z) + P.alza[k] * Math.max(0, sub); const cm = P.casco[k], ho = u < .28 ? mez(c.hi || .4, cm, suave(0, .28, u)) : cm * (1 - suave(.34, .86, u)) - .16 * suave(.75, .9, u) * (1 - suave(.93, 1, u)); c.h = ho; c.hp = ho * .72; c.rod = .07 + P.rod * (u < .42 ? suave(-.05, .42, u) : 1 - suave(.42, .84, u)); c.carga = 0;
        }
      } else { // parado: si un casco ha quedado lejos de su sitio, da un paso corto
        fin.set(c.casa.x + peso * .3, 0, c.casa.z + (pas > .5 && c.del ? (c.i ? .16 : -.10) : 0) + si * .2); if (!c.apoyo && c.paso < 0) { c.paso = 0; c.ini.copy(c.pos); c.pasoY = c.pos.y - this.suelo(c.pos.x, c.pos.z); } if (c.paso < 0) this.aMarco(c.ancla, c.pos);
        const lej = Math.hypot(c.pos.x - fin.x, c.pos.z - fin.z); if (c.paso < 0 && lej > .09 && libre < 0 && c.apoyo) { c.paso = 0; c.pasoY = 0; c.ini.copy(c.pos); libre = c.i; c.apoyo = false; }
        if (c.paso >= 0) { c.paso += dt / .42; const u = Math.min(1, c.paso); c.pos.x = mez(c.ini.x, fin.x, suave(0, 1, u)); c.pos.z = mez(c.ini.z, fin.z, suave(0, 1, u)); c.pos.y = this.suelo(c.pos.x, c.pos.z) + .07 * Math.sin(Math.PI * u) + (c.pasoY || 0) * (1 - suave(0, .8, u)); c.h = mez(c.h, .55 * Math.sin(Math.PI * u), .4); c.rod = .07 + .55 * Math.sin(Math.PI * u); c.apoyo = false; if (u >= 1) { c.paso = -1; c.apoyo = true; this.aMundo(c.pos, c.ancla); this.pisa(c, .12, 'apoyo'); } }
        else { c.h += (0 - c.h) * ex(0, 10); c.rod = .07; } c.hp = c.h * .5; c.carga += (.35 - c.carga) * ex(0, 8);
      }
      this.pata(c, ex);
    }
    for (const L of ['I', 'D']) hijo('est' + L, 'cuerpo', this.monta ? -cab * .5 : lim(ac * .03 - cab * .8 + W(1) * .10 * onda(fi, .1, 2) + W(2) * .16 * onda(fi, .4), -.5, .5), 0, this.monta ? 0 : -rol * .8);
    this.ini = false;
  }

  // pisada: la recoge animar() en api.eventos (mismo formato que los galgos) para el sonido, las huellas y el polvo
  pisa(c, f, tipo) { if (!this.ev || this.ini) return; const w = this.aMundo(c.pos, V3()); w.y = this.H ? this.H(w.x, w.z) : w.y - c.hc; this.ev.push({ tipo, pos: w, fuerza: lim(f, 0, 1), pata: c.i, mano: c.del, lado: c.L === 'I' ? 1 : -1, dir: Math.atan2(this.sy, this.cy), vel: this.v, aire: ['paso', 'trote', 'galope'][this.g] }); }
  // una pata: del casco hacia arriba (casco, cuartilla) y del cuerpo hacia abajo (dos segmentos que cierran en el menudillo)
  pata(c, ex) {
    const q = this.q, p = this.p, L = c.L, X1 = this.X1 || (this.X1 = Q4()), ej = this.ej || (this.ej = new T.Vector3(1, 0, 0)), ez = this.ez || (this.ez = new T.Vector3(0, 0, 1)), rx = (o, a) => o.setFromAxisAngle(ej, a), [a, b, m, cu] = c.l, [ra, rb, rm, rc] = c.r, pend = c.apoyo ? this.pend : 0;
    if (c.del) { const A = lim(Math.atan2(c.pos.z - this.p.torax.z - .30, 1.15), -.7, .7), e = 'esc' + L; q[e].copy(q.torax).multiply(rx(X1, -A * .34)); p[e].copy(this.loc[e]).applyQuaternion(q.torax).add(p.torax); p[c.n[0]].copy(this.loc[c.n[0]]).applyQuaternion(q[e]).add(p[e]); }
    else p[c.n[0]].copy(this.loc[c.n[0]]).applyQuaternion(q.pelvis).add(p.pelvis);
    const S = p[c.n[0]]; let h = c.h, sol = null;
    for (let it = 0; it < 6; it++) {
      const th = h - pend, ch = Math.cos(th), sh = Math.sin(th), Cz = c.pos.z + c.punta - c.punta * ch + c.hc * sh, Cy = c.pos.y + c.punta * sh + c.hc * ch; // el casco pivota sobre la lumbre
      const tc = Math.max(c.hp, h * .5) - .38 * c.carga * lim(.4 + this.v / 9, .4, 1.15), ac = rc - tc, Mz = Cz - Math.sin(ac) * cu, My = Cy + Math.cos(ac) * cu, dx = c.pos.x - S.x, dy = My - S.y, yy = -Math.hypot(dx, dy), zz = Mz - S.z, d = Math.hypot(yy, zz); sol = { tc, d, an: Math.atan2(zz, -yy), ro: Math.atan2(dx, -dy) };
      const dM = c.del ? Math.sqrt(a * a + (b + m) ** 2 - 2 * a * (b + m) * Math.cos(2.72)) : c.dM || (c.dM = this.tras(c, 2.75).d); if (d <= dM || h > 1.25) break; h += .16; }
    if (h > c.h + .01 && c.apoyo) c.h = Math.min(h, c.h + .16);
    let a0, a1, a2; const { d, an } = sol;
    if (c.del) {
      let k = lim(c.rod ?? .07, .03, 2.25), dl = x => Math.sqrt(b * b + m * m + 2 * b * m * Math.cos(x)), D = dl(k); const mn = x => Math.sqrt(a * a + x * x - 2 * a * x * Math.cos(1.0)), mx = x => Math.sqrt(a * a + x * x - 2 * a * x * Math.cos(2.72)); // codo entre 57° y 156°
      if (d > mx(D)) { let lo = .02, hi = k; for (let i = 0; i < 9; i++) { const e = (lo + hi) / 2; if (d > mx(dl(e))) hi = e; else lo = e; } k = lo; } else if (d < mn(D)) { let lo = k, hi = 2.45; for (let i = 0; i < 9; i++) { const e = (lo + hi) / 2; if (d < mn(dl(e))) lo = e; else hi = e; } k = hi; }
      D = dl(k); const dd = lim(d, Math.abs(a - D) + 1e-3, a + D - 1e-3), al = Math.acos(lim((a * a + dd * dd - D * D) / (2 * a * dd), -1, 1)); a0 = an - al; const ez0 = Math.sin(a0) * a, ey0 = -Math.cos(a0) * a, az = Math.sin(an) * dd - ez0, ay = -Math.cos(an) * dd - ey0, ad = Math.atan2(az, -ay), be = Math.acos(lim((b * b + D * D - m * m) / (2 * b * D), -1, 1)); a1 = ad + be; a2 = a1 - k;
    } else {
      let lo = .62, hi = 2.75; const dn = this.tras(c, lo).d, dx = lim(d, dn, this.tras(c, hi).d); for (let i = 0; i < 12; i++) { const e = (lo + hi) / 2; if (this.tras(c, e).d < dx) lo = e; else hi = e; }
      const s = this.tras(c, (lo + hi) / 2), g = an - s.an; a0 = g; a1 = g + s.a1; a2 = g + s.a2;
    }
    const R = this.Rz || (this.Rz = Q4()); R.setFromAxisAngle(ez, sol.ro); const N = c.n, AN = [-(a0 - ra), -(a1 - rb), -(a2 - rm), sol.tc];
    for (let i = 0; i < 4; i++) { q[N[i]].copy(R).multiply(rx(X1, AN[i])); p[N[i + 1]].copy(this.loc[N[i + 1]]).applyQuaternion(q[N[i]]).add(p[N[i]]); } c.falta = Math.max(0, d - (c.dM || 9));
    R.setFromAxisAngle(ez, c.apoyo ? 0 : sol.ro * .6); q[N[4]].copy(R).multiply(rx(X1, h - pend));
  }
  // trasera con el aparato recíproco: babilla y corvejón se abren y cierran juntos
  tras(c, s) { const [a, b, m] = c.l, [ra, rb, rm] = c.r, s0 = Math.PI - (ra - rb), h0 = Math.PI - (rm - rb), co = Math.min(2.93, h0 + (s - s0) * 1.0), a1 = -(Math.PI - s), a2 = a1 + (Math.PI - co), z = Math.sin(a1) * b + Math.sin(a2) * m, y = -a - Math.cos(a1) * b - Math.cos(a2) * m; return { d: Math.hypot(z, y), an: Math.atan2(z, -y), a1, a2 }; }

  aplica(B) { const i = this.iq || (this.iq = Q4()); for (const n of NOMBRES) { const b = B[n], pa = HUESOS[n][0]; if (pa) b.quaternion.copy(i.copy(this.q[pa]).invert()).multiply(this.q[n]); else { b.quaternion.copy(this.q[n]); b.position.copy(this.p[n]); } } }
}

// ===================== CAPAS Y MATERIALES =====================
// alto/bajo: color del cuerpo arriba y abajo · cabo: patas, hocico y puntas · crin · calzado y careta (blancos) · rodado: tordo
const CAPAS = {
  castano: { alto: 0x66361c, bajo: 0x82502c, cabo: 0x130d0a, cabos: 1, crin: [0x0d0907, 0x20150f], calzado: 0, careta: 0, rodado: 0, brillo: .50, lustre: 1.15 },
  tordo: { alto: 0xb4b1ab, bajo: 0xd2cec6, cabo: 0x45434a, cabos: .8, crin: [0x8f9094, 0xe2dfd8], calzado: 0, careta: 0, rodado: 1, brillo: .60, lustre: .7 },
  negro: { alto: 0x17130f, bajo: 0x231a13, cabo: 0x0b0908, cabos: .9, crin: [0x090706, 0x171210], calzado: 0, careta: .25, rodado: 0, brillo: .40, lustre: 1.1 },
  alazan: { alto: 0x74391c, bajo: 0x945a34, cabo: 0x582a14, cabos: .35, crin: [0x7a3d18, 0xa86a36], calzado: 1, careta: 1, rodado: 0, brillo: .48, lustre: 1.25 },
  // más capas de campo: bayo con raya de mulo, isabelo de crin lavada, zaino (castaño muy oscuro) y pío castaño
  bayo: { alto: 0x9c7a48, bajo: 0xbfa274, cabo: 0x16110d, cabos: 1, crin: [0x120d0a, 0x2a1d14], calzado: 0, careta: 0, rodado: 0, brillo: .52, lustre: 1.0, raya: 1 },
  isabelo: { alto: 0xb88a48, bajo: 0xd2b27a, cabo: 0x9a7444, cabos: .25, crin: [0xd9ccb0, 0xf2ead8], calzado: .6, careta: .25, rodado: 0, brillo: .5, lustre: 1.2 },
  zaino: { alto: 0x3a2112, bajo: 0x4e2d18, cabo: 0x0c0907, cabos: 1, crin: [0x0a0806, 0x17110c], calzado: 0, careta: 0, rodado: 0, brillo: .44, lustre: 1.2 },
  pio: { alto: 0x6a3a1e, bajo: 0x86532e, cabo: 0x1a110b, cabos: .7, crin: [0x120c08, 0xd8d0c0], calzado: 1, careta: 1, rodado: 0, brillo: .5, lustre: 1.1, pio: 1 },
};
// el sol del campo es unas cuatro veces más fuerte que una luz de estudio: con estos factores el pelo y el cuero quedan como en una foto
const SOLP = .46, SOLC = .55;
const NCAPAS = Object.keys(CAPAS), col = h => new T.Color(h);
const RUIDO = `float h31(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float rui(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float celu(vec3 x){vec3 i=floor(x),f=fract(x);float d=9.;for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++)for(int c=-1;c<=1;c++){vec3 g=vec3(a,b,c),o=vec3(h31(i+g),h31(i+g+7.7),h31(i+g+13.1));d=min(d,length(g+o*.8-f));}return d;}`;
function matPelo(capa, tx, sem, M) {
  const c = CAPAS[capa], m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0, ...(tx ? { map: tx.map, normalMap: tx.normal, normalScale: new T.Vector2(1.1, 1.1) } : {}) });
  const u = { uAlto: { value: col(c.alto) }, uBajo: { value: col(c.bajo) }, uCabo: { value: col(c.cabo) }, uK: { value: new T.Vector4(c.cabos, c.calzado, c.careta, c.rodado) }, uE: { value: new T.Vector4(c.raya || 0, c.pio || 0, 0, 0) }, uBri: { value: c.brillo }, uSem: { value: sem % 97 }, uCarne: { value: M.carne }, uViva: { value: M.viva || (M.viva = new T.Vector2()) }, uSud: { value: M.sud || (M.sud = new T.Vector2()) }, uCrC: { value: col(c.crin[0]).lerp(col(c.crin[1]), .35) } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vR;varying vec3 vNr;uniform float uCarne[4];uniform vec2 uViva;float bul(vec3 p,vec3 c,vec3 r){vec3 q=(p-c)/r;return exp(-dot(q,q)*2.);}').replace('#include <begin_vertex>', `#include <begin_vertex>
vR=position;vNr=normal;{vec3 p=position;float iz=step(0.,p.x),es=bul(p,vec3(sign(p.x)*.20,1.10,.42),vec3(.22,.34,.34)),gr=bul(p,vec3(sign(p.x)*.22,1.08,-.62),vec3(.24,.38,.36)),ba=bul(p,vec3(0.,.86,-.12),vec3(.32,.20,.52)),fl=bul(p,vec3(sign(p.x)*.26,1.10,-.34),vec3(.18,.26,.30));
 float cf=mix(uCarne[1],uCarne[0],iz),ct=mix(uCarne[3],uCarne[2],iz);transformed.y+=cf*es+ct*gr+uViva.x*ba;transformed+=normal*(uViva.y*.011*(fl+.45*bul(p,vec3(sign(p.x)*.26,1.05,.05),vec3(.2,.34,.36)))+(cf*es+ct*gr)*.35);}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vR;varying vec3 vNr;uniform vec3 uAlto,uBajo,uCabo;uniform vec4 uK,uE;uniform float uBri,uSem;uniform vec3 uCrC;uniform vec2 uSud;float gBri;float bul2(vec3 p,vec3 c,vec3 r){vec3 q=(p-c)/r;return exp(-dot(q,q)*2.);}${RUIDO}`)
      .replace('#include <map_fragment>', `float det=1.;${tx ? `{vec3 tm=texture2D(map,vMapUv).rgb;det=clamp(dot(tm,vec3(.3,.59,.11))/.066,.30,1.5);det=mix(1.,det,.85);}` : ''}
{vec3 p=vR;float ax=abs(p.x),n1=rui(p*7.+uSem),n2=rui(p*31.),pel=rui(vec3(p.x*160.,p.y*42.,p.z*42.));
 vec3 c=mix(uBajo,uAlto,smoothstep(.75,1.45,p.y+n1*.22-.1));c=mix(c,uBajo,.35*(1.-smoothstep(.0,.30,length(vec2(p.y-1.02,p.z+.35)))));
 float pata=1.-smoothstep(.50,.78,p.y+n1*.16-.05),hoc=smoothstep(.20,.05,length(p-vec3(0.,1.46,1.45))+n1*.05-.02);
 if(uK.w>0.){float ce=celu(p*vec3(9.,11.,11.)+uSem),tr=smoothstep(.75,1.1,p.y)*(1.-smoothstep(.75,1.15,p.z));c=mix(c,uCabo,.55*tr*smoothstep(.30,.72,ce+n1*.25-.08));c=mix(c,uCabo,.30*(1.-smoothstep(.55,1.15,p.y)));}
 float ps=max(pata*uK.x,hoc*mix(uK.x,1.,.5)*.92);c=mix(c,uCabo,ps*(.90+.1*n2));c=mix(c,uCabo,.5*uK.x*smoothstep(1.86,1.98,p.y));
 float cal=uK.y*(1.-smoothstep(.0,.03,p.y-.30-.05*n1+(p.z>0.?.14:0.)-(p.x>0.?.05:0.))),car=0.;{float y=clamp((p.y-1.5)/.36,0.,1.);car=uK.z*smoothstep(.012,-.004,ax-mix(.030,.045,y)*(.75+.5*n1)*step(1.42,p.y))*smoothstep(1.90,1.84,p.y)*smoothstep(.94,1.0,p.z)*smoothstep(-.1,.35,vNr.z+vNr.y*.3);if(uK.z<.9)car*=smoothstep(1.74,1.77,p.y);}
 c=mix(c,vec3(.80,.77,.72),max(cal,car));
 if(uE.x>0.)c=mix(c,uCabo,.75*uE.x*smoothstep(.034,.012,ax+(n1-.5)*.01)*smoothstep(1.2,1.32,p.y)*smoothstep(.45,.25,p.z)*smoothstep(-1.02,-.85,p.z));
 if(uE.y>0.){float pi=smoothstep(.50,.54,rui(p*vec3(2.6,2.1,1.7)+uSem*.37)+.18*rui(p*9.)-.12*smoothstep(1.5,1.9,p.y)+.25*(1.-smoothstep(.45,.8,p.y)));c=mix(c,vec3(.82,.79,.74),uE.y*pi*(1.-hoc));car=max(car,uE.y*pi);}
 {float zr=p.z/1.16-.25,yr=p.y/1.16-.8807,yc=.468*(zr-.395)*(zr-.735)/.216125+.677*(zr-.07)*(zr-.735)/-.1105+.805*(zr-.07)*(zr-.395)/.2261;c=mix(c,uCrC,smoothstep(.085,.045,yc-yr+(n1-.5)*.03)*smoothstep(.05,.10,zr)*smoothstep(.80,.75,zr));}
 float cas=1.-smoothstep(.088,.098,p.y+(p.z>.0?p.z-.53:p.z+.66)*.16);vec3 cc=mix(vec3(.055,.047,.04),vec3(.20,.16,.115),cal)*(0.75+.5*rui(vec3(p.x*8.,p.y*130.,p.z*8.)));c=mix(c,cc,cas);
 {float an=length(vec2((p.y-1.772)/.030,(p.z-1.206)/.040));c=mix(c,uCabo*1.4,.62*(1.-smoothstep(.55,1.25,an))*step(.05,ax));}float ojo=smoothstep(1.15,.85,length(vec2((p.y-1.774)/.0135,(p.z-1.206)/.019)))*step(.05,ax);c=mix(c,vec3(.012,.008,.006),ojo);
 c*=mix(det,1.,ojo)*(.90+.20*pel)*(.94+.12*n1);gBri=mix(max(uBri,.62)+.10*pel,.55,cas)+.2*max(cal,car);gBri=mix(gBri,.2,ojo);
 // sudor: oscurece y abrillanta cuello, espalda, codillo, flancos, pecho y entrepierna; con mucho, espuma blanca donde roza
 if(uSud.x>.01){float sx=sign(p.x),zo=max(max(bul2(p,vec3(sx*.12,1.38,.78),vec3(.16,.22,.36))*.9,bul2(p,vec3(sx*.20,1.08,.40),vec3(.18,.24,.26))),max(max(bul2(p,vec3(sx*.25,1.08,-.30),vec3(.16,.22,.34))*.85,bul2(p,vec3(0.,.84,-.58),vec3(.17,.20,.22))),max(bul2(p,vec3(0.,1.02,.74),vec3(.24,.22,.12)),bul2(p,vec3(sx*.18,1.30,-.12),vec3(.20,.12,.46))*.9)));
  float mo=uSud.x*smoothstep(.2,.55,zo*(.55+.6*rui(p*9.+3.))),fo=uSud.y*smoothstep(.62,.9,max(bul2(p,vec3(0.,.84,-.58),vec3(.13,.16,.17)),max(bul2(p,vec3(0.,1.0,.74),vec3(.17,.1,.07)),bul2(p,vec3(sx*.10,1.50,.92),vec3(.06,.10,.12))*.9))*(.45+.7*rui(p*48.)));
  c*=1.-.42*mo;gBri=mix(gBri,.2,mo*.9);fo*=smoothstep(.35,.75,rui(p*90.+7.));c=mix(c,vec3(.80,.78,.73),fo*.6);gBri=mix(gBri,.7,fo);}
 diffuseColor.rgb*=c*${SOLP};}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(gBri,.2,1.);');
  };
  m.customProgramCacheKey = () => 'pelo' + (tx ? 1 : 0); return m;
}
let _txPelo = null;
// lámina de cuatro mechones: pelos sueltos que nacen juntos y se afinan hacia la punta
function texMechon() {
  if (_txPelo) return _txPelo; const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'), W = 256; let k = 5; const r = () => azar(k += 1.37); x.lineCap = 'round';
  x.fillStyle = 'rgba(200,200,200,.008)'; x.fillRect(0, 0, 1024, 1024);
  for (let m = 0; m < 4; m++) for (let i = 0; i < 34; i++) { /* pocos pelos por mechón y más densos en el centro: cada lámina sola casi transparenta y no se ven sus cantos */ const x0 = m * W + W / 2 + (r() + r() + r() - 1.5) * W * .36, ce = m * W + W / 2 + (r() - .5) * 70, y0 = -4 + Math.pow(r(), 1.6) * 330, l = 380 + Math.sqrt(r()) * 610, g = 70 + r() * 185 | 0, a = 1.6 + r() * 3.4, cu = (r() - .5) * 70, N = 26; let px = x0, py = y0; for (let j = 1; j <= N; j++) { const s = j / N, y = y0 + s * l, q = lim(mez(x0, ce, s * s * .8) + Math.sin(s * 5 + i) * cu * s * .5, m * W + 6, m * W + W - 6); x.strokeStyle = `rgba(${g},${g},${g},${1 - .35 * s})`; x.lineWidth = Math.max(.9, a * (1 - s * .85)); x.beginPath(); x.moveTo(px, py); x.lineTo(q, y); x.stroke(); px = q; py = y; } }
  _txPelo = new T.CanvasTexture(c); _txPelo.colorSpace = T.SRGBColorSpace; _txPelo.anisotropy = 8; return _txPelo;
}
function matCrin(u) {
  const m = new T.MeshStandardMaterial({ map: texMechon(), vertexColors: true, side: T.DoubleSide, roughness: .62 }); m.envMapIntensity = .8; m.alphaToCoverage = true; soloCobertura(T, m);
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uC0: u.a, uC1: u.b, uAi: u.t });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 suelto;attribute vec3 tang;varying vec3 vTa;varying float vSu;uniform vec3 uC0,uC1;uniform vec2 uAi;')
      // cada mechón sigue el movimiento con su propio retraso y tiembla con el aire de la carrera
      .replace('#include <skinning_vertex>', `#include <skinning_vertex>
{float s=suelto.x,f=suelto.y,s2=s*s,ai=min(uAi.y,16.)/16.,w=uAi.x*(3.+9.*ai);vSu=s;vec3 o=mix(uC0,uC1,.25+.75*f)*(.7+.6*fract(f*7.3))*s2;o+=vec3(sin(w+f*37.+s*3.),cos(w*1.31+f*51.+s*4.)*.6,sin(w*.83+f*23.+s*2.5))*s2*(.0025+.020*ai);transformed+=o;
 vec3 tt=tang;
#ifdef USE_SKINNING
 tt=(bindMatrixInverse*vec4(mat3(skinMatrix)*(mat3(bindMatrix)*tang),0.)).xyz;
#endif
 vTa=normalMatrix*tt;}`);
    s.vertexShader = s.vertexShader.replace('#include <shadowmap_vertex>', '#include <shadowmap_vertex>\n#if defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>0\n vDirectionalShadowCoord[0].z-=.0003; // que los mechones no se manchen de sombra unos a otros\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTa;varying float vSu;float cobC;')
      .replace('#include <alphatest_fragment>', `{vec2 du=fwidth(vMapUv)*1024.;float mi=max(0.,log2(max(max(du.x,du.y),1.)));float a=diffuseColor.a*(1.+mi*.28);cobC=clamp((a-.38)/max(fwidth(a),.12)+.5,0.,1.);if(cobC<.06)discard;diffuseColor.a=1.;}`)
      .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
      .replace('#include <lights_fragment_end>', `
#if NUM_DIR_LIGHTS>0
{vec3 L=directLight.direction,V=normalize(vViewPosition),H=normalize(L+V),t=normalize(vTa+normal*(diffuseColor.g/max(vColor.g,.004)-.4)*.35);float d1=dot(normalize(t+normal*.05),H),d2=dot(normalize(t-normal*.09),H),nl=saturate(dot(normal,L)*.8+.3);
 reflectedLight.directSpecular*=.12;reflectedLight.directSpecular+=directLight.color*.42*nl*(pow(max(1.-d1*d1,0.),90.)*(.0035+.14*diffuseColor.rgb)+pow(max(1.-d2*d2,0.),16.)*.26*diffuseColor.rgb);
 float tr=pow(saturate(dot(-L,V)),3.);reflectedLight.directDiffuse+=directLight.color*.30*tr*(.15+.85*vSu)*diffuseColor.rgb;}
#endif
#include <lights_fragment_end>`)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a=cobC;');
  };
  m.customProgramCacheKey = () => 'crin2'; return m;
}
// crin, flequillo y cola: mechones estrechos en varias capas, con el peso de los huesos del cuello, la cabeza y la cola
function geoPelo(capa, sem) {
  const P = [], N = [], U = [], C = [], S = [], G = [], I = [], SI = [], SW = [], ca = col(capa.crin[0]), cb = col(capa.crin[1]), t = new T.Color(); let k = sem * 13 + 3; const r = () => azar(k += .731);
  const tira = (pts, an, lat, nor, pes, tono, base = .85) => {
    const b = P.length / 3, n = pts.length, f = r(), u0 = (r() * 4 | 0) / 4 + .006, u1 = u0 + .238, inv = r() < .5; t.copy(ca).lerp(cb, tono).multiplyScalar(SOLP * 1.15);
    pts.forEach((p, i) => { const s = i / (n - 1), w = an * (base + .35 * Math.sin(Math.PI * Math.min(1, s * 1.2)) - .45 * s * s) / 2, a = pts[Math.max(0, i - 1)], d = pts[Math.min(n - 1, i + 1)], l = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]) || 1;
      for (const e of [-1, 1]) { P.push(p[0] + lat[0] * w * e, p[1] + lat[1] * w * e, p[2] + lat[2] * w * e); N.push(...nor(p, e, s)); U.push(e < 0 !== inv ? u0 : u1, 1 - s); const q = .62 + .5 * s; C.push(t.r * q, t.g * q, t.b * q); S.push(s, f); G.push((d[0] - a[0]) / l, (d[1] - a[1]) / l, (d[2] - a[2]) / l); const [x, y, z] = pes(p, s); SI.push(x, y, 0, 0); SW.push(1 - z, z, 0, 0); }
      if (i < n - 1) { const o = b + i * 2; I.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); } });
  };
  const cu = [[190,193,205,207,204,196,174,146,82,0,0,0,0,0,0,0,0],[176,179,185,188,183,176,165,140,90,45,0,0,0,0,0,0,0],[159,161,164,164,163,160,153,134,103,64,0,0,0,0,0,0,0],[140,142,143,146,148,146,139,130,112,77,46,0,0,0,0,0,0],[110,118,125,132,132,128,127,123,116,92,61,0,0,0,0,0,0],[0,74,98,107,111,111,112,114,112,103,76,46,0,0,0,0,0],[0,0,0,55,84,98,103,105,105,105,92,70,39,0,74,80,73],[0,0,0,0,8,73,90,97,99,100,100,90,77,93,103,97,83],[0,0,0,0,0,0,64,84,92,96,99,98,93,105,105,97,81],[0,0,0,0,0,0,0,56,79,90,96,97,97,103,101,89,77],[0,0,0,0,0,0,0,0,34,70,84,89,91,97,100,90,74],[0,0,0,0,0,0,0,0,0,0,47,67,75,85,94,91,62],[0,0,0,0,0,0,0,0,0,0,0,0,27,59,81,88,0],[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,75,0]], hwn = (y, z) => { const a = lim((y - .20) / .62 * 13, 0, 12.999), b = lim(z / .80 * 16, 0, 15.999), i = a | 0, j = b | 0; return mez(mez(cu[i][j], cu[i][j + 1], b - j), mez(cu[i + 1][j], cu[i + 1][j + 1], b - j), a - i) / 1000; }; // semianchura real del cuello
  const cre = [[.468, .07], [.53, .185], [.605, .29], [.677, .395], [.735, .495], [.772, .595], [.795, .68], [.805, .735]], en = (f, j) => { const x = f * (cre.length - 1), i = Math.min(cre.length - 2, x | 0); return mez(cre[i][j], cre[i + 1][j], x - i); };
  const ce = ['torax', 'cue1', 'cue2', 'cue3', 'cabeza'], zc = [.12, .27, .42, .55, .68], pc = z => { let i = 0; while (i < 3 && z > zc[i + 1]) i++; return [IDX[ce[i]], IDX[ce[i + 1]], suave(zc[i], zc[i + 1], z)]; };
  // la crin cae casi toda a la derecha; a la izquierda solo vuelca una parte. Las largas van debajo y las cortas, por encima
  for (const [lado, n, lg, ga] of [[-1, 160, 1, 1], [1, 70, .42, .75], [-1, 190, .45, .42], [1, 100, .24, .42]]) for (let i = 0; i < n; i++) { // las dos últimas: mechones finos y cortos por encima, que de cerca dan pelo y no tablillas
    const f = lim((i + r() * 1.5) / n, .025, 1), y = en(f, 0), z = en(f, 1), capa2 = r(), la = (.17 + .12 * Math.sin(f * 2.7) + r() * .10) * lg * (1 - .35 * capa2), pts = [], hw = mez(.105, .072, f), cae = -.03 + r() * .16, gro = capa2, w = pc(z), on = (r() - .5) * .03, fo = r() * 6.28;
    // la raíz va metida en la cresta y con su anchura a lo largo de ella: así el borde de arriba sigue la curva del cuello y no hace escalones
    const ty = en(Math.min(1, f + .02), 0) - en(Math.max(0, f - .02), 0), tz = en(Math.min(1, f + .02), 1) - en(Math.max(0, f - .02), 1), tl = Math.hypot(ty, tz) || 1, hun = -.012 - .014 * r();
    for (let j = 0; j < 7; j++) { const s = j / 6, d = s ** 1.5 * la, yy = y + (j ? .003 + .008 * suave(.75, .95, f) : hun) + (.004 + .008 * r()) * Math.sin(Math.min(1, s * 5) * Math.PI / 2) - d * .96, zz = z + cae * d + .012 * s + on * Math.sin(s * 4 + fo) * s, x = lado * (Math.max(hw * (1 - Math.exp(-d / .055)) * .8, hwn(yy, zz), hwn(yy - .022, zz), hwn(yy - .05, zz) * .93) + .008 + (.004 + .020 * s) * gro); pts.push(m3(j ? x : -lado * .006, yy, zz)); }
    const tw = (r() - .5) * .6, ct = Math.cos(tw), stw = Math.sin(tw); tira(pts, (.040 + r() * .026) * ga, [lado * stw, ct * ty / tl, ct * tz / tl], /* cada mechón algo girado: desde la silla no se ven tablillas paralelas */ (p, e, s) => [lado * (.80 + .1 * e), .55 - .3 * s, .45 * e + .1], () => w, .1 + .8 * r() * r());
  }
  // manto de la cresta: mechones anchos que nacen al otro lado, pasan por encima y se tumban sobre el cuello.
  // Desde la silla se ve pelo corrido, sin raya en medio ni los cantos de los mechones de debajo
  for (const [lado, n] of [[-1, 150], [1, 70]]) for (let i = 0; i < n; i++) {
    const f = lim((i + r()) / n, .03, .99), y = en(f, 0), z = en(f, 1), ty = en(Math.min(1, f + .02), 0) - en(Math.max(0, f - .02), 0), tz = en(Math.min(1, f + .02), 1) - en(Math.max(0, f - .02), 1), tl = Math.hypot(ty, tz) || 1, la = (lado < 0 ? .10 : .035) + r() * (lado < 0 ? .05 : .03), pts = [], w = pc(z), x0 = -lado * (.012 + .012 * r());
    for (let j = 0; j < 7; j++) { const s = j / 6, zz = z + .01 * s, xa = mez(x0, lado * (.02 + la * .75), s), ax = Math.abs(xa); let yy = y + .02; while (yy > y - .3 && hwn(yy, zz) < ax && hwn(yy - .015, zz) < ax) yy -= .002; yy += .007 + .003 * s; if (j === 0) yy = y + .002; pts.push(m3(xa, yy, zz)); } /* pegado a la piel: baja por el cuello a la altura que da su anchura */
    tira(pts, .055 + r() * .03, [0, ty / tl, tz / tl], (p, e, s) => [lado * (.55 + .1 * e) * suave(0, .4, s), .85 - .5 * s, .3 * e], () => w, .1 + .6 * r() * r(), 1.1);
  }
  for (let i = 0; i < 26; i++) { const x0 = ((i + r()) / 26 - .5) * .075, la = .13 + r() * .13, cx = (r() - .5) * .05, pts = [], g2 = r() * .012; for (let j = 0; j < 7; j++) { const s = j / 6; pts.push(m3(x0 * (1 + s * .5) + cx * s * s, .824 - la * s * .92 + .015 * Math.sin(s * 3.1), .718 + la * s * .72 + .018 + g2 + .024 * Math.sin(s * 3.1))); } tira(pts, .024 + r() * .014, [1, 0, .1], (p, e) => [.4 * e, .4, .85], () => [IDX.cabeza, 0, 0], .15 + .7 * r() * r()); }
  const eje = [[.375, -.93], [.33, -.985], [.25, -1.02], [.11, -1.045], [-.05, -1.055], [-.21, -1.06], [-.40, -1.065], [-.56, -1.07]], cq = ['pelvis', 'col1', 'col2', 'col3', 'col4', 'col5'], yq = [.40, .30, .17, .03, -.12, -.28];
  for (let i = 0; i < 150; i++) {
    const a = r() * TAU, rad = .35 + .65 * Math.sqrt(r()), corta = i < 46 ? .3 + .35 * r() : 1, n = 9, pts = [], fin = mez(4.9, 7, Math.sqrt(r())) * corta, on = (r() - .5) * .035, fo = r() * 6.28, nace = i < 46 ? 0 : r() * .10;
    for (let j = 0; j < n; j++) { const s = j / (n - 1), x = mez(nace, 1, s) * fin, q = Math.min(6, x | 0), y = mez(eje[q][0], eje[q + 1][0], x - q), z = mez(eje[q][1], eje[q + 1][1], x - q), ab = rad * (.016 + .056 * Math.sin(Math.min(1, x / 6 * 1.25) * Math.PI * .74)), o = on * Math.sin(s * 5 + fo) * s; pts.push(m3(Math.cos(a) * ab + o, y + .010 * (1 - s), z + Math.sin(a) * ab * .85 + o * .6)); }
    const la = [-Math.sin(a), 0, Math.cos(a)]; tira(pts, .030 + r() * .024, Math.abs(la[0]) < .3 ? [.5, 0, .86] : la, (p, e) => [Math.cos(a) * .85 + la[0] * .4 * e, .25, Math.sin(a) * .85 + la[2] * .4 * e], p => { const y = p[1] / E - .8807; let q = 0; while (q < 4 && y < yq[q + 1]) q++; return [IDX[cq[q]], IDX[cq[q + 1]], suave(yq[q], yq[q + 1], y)]; }, .05 + .85 * r() * r());
  }
  const g = new T.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new T.Float32BufferAttribute(a, s)); f('position', P, 3); f('normal', N, 3); f('uv', U, 2); f('color', C, 3); f('suelto', S, 2); f('tang', G, 3); f('skinWeight', SW, 4); g.setAttribute('skinIndex', new T.Uint16BufferAttribute(SI, 4)); g.setIndex(I); return g;
}

// ===================== CABALLO =====================
const b64 = (s, C) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < u.length; i++) u[i] = b.charCodeAt(i); return new C(u.buffer); };
let _resp = null; const MODO = { silla: 'silla', manta: 'manta', estribos: 'estribos' };
function piezasRespaldo() {
  if (_resp) return _resp; _resp = {};
  for (const n in MALLA) { const p = b64(MALLA[n][0], Int16Array), P = new Float32Array(p.length); for (let i = 0; i < P.length; i++) P[i] = p[i] / 10000; const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setIndex(new T.BufferAttribute(b64(MALLA[n][1], Uint16Array), 1)); g.computeVertexNormals(); _resp[n] = ponPiel(g, MODO[n], n === 'cuerpo' ? 4 : 0); }
  return _resp;
}
const CUERO = 0x4a2a18, NR = 12;
// ---- pelo corto: 7 mm, tumbado; más corto en cara y cañas, nada bajo los arreos, en los cascos, los ollares y los ojos
const REMOLINOS = [{ p: [.09, 1.13, .72], r: .16, giro: .9 }, { p: [.25, 1.10, -.43], r: .20, giro: -.6, k: .5 }, { p: [0, 1.80, 1.235], r: .10, giro: .7 }];
function cercaDe(gs, r) { const M = new Map(), k = (a, b, c) => (a + 200) * 160000 + (b + 200) * 400 + c + 200; for (const g of gs) { const p = g.attributes.position, ix = g.index; for (let i = 0; i < ix.count; i += 3) { const v = [0, 1, 2].map(j => { const n = ix.getX(i + j); return [p.getX(n), p.getY(n), p.getZ(n)]; }), l = Math.max(...[0, 1, 2].map(j => Math.hypot(...v[j].map((x, q) => x - v[(j + 1) % 3][q])))), m = Math.min(12, Math.ceil(l / r)); for (let a = 0; a <= m; a++) for (let b = 0; b <= m - a; b++) { const c = m - a - b, q = v[0].map((x, h) => (x * a + v[1][h] * b + v[2][h] * c) / m), h = k(...q.map(x => Math.floor(x / r))); let z = M.get(h); if (!z) M.set(h, z = []); z.push(q); } } }
  return p => { const c = [p.x, p.y, p.z].map(x => Math.floor(x / r)); let d = r; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let e = -1; e < 2; e++) for (const q of M.get(k(c[0] + a, c[1] + b, c[2] + e)) || []) d = Math.min(d, Math.hypot(q[0] - p.x, q[1] - p.y, q[2] - p.z)); return d / r; }; }
function peloDe(malla, piezas, montura, capa, calidad) {
  const bajo = montura && !(malla.geometry.userData.pelo) ? cercaDe([piezas.silla, piezas.manta, piezas.arnes], .020) : null; malla.geometry.userData.pelo = 1;
  return aplicarPelo(T, malla, { clave: 'caballo', largo: .0085, alto: .30, densidad: .75, brillo: CAPAS[capa].lustre ?? 1, calidad, suciedad: .34, barro: 0x4c3826, patas: .80, cabeza: 1.12, remolinos: REMOLINOS,
    direccion(p, n, d) { const cara = suave(1.10, 1.22, p.z - (p.y - 1.75) * .3), cue = suave(.35, .6, p.z) * (1 - cara) * suave(1.0, 1.2, p.y); d.x += -Math.sign(p.x) * 0; if (cue) { d.y -= .55 * cue; } if (cara) { d.multiplyScalar(1 - cara); d.y -= .75 * cara; d.z += .65 * cara; } return d; },
    largoEn(p, n) { const hoc = suave(.17, .07, Math.hypot(p.x * .7, p.y - 1.47, p.z - 1.44)), ojo = suave(.056, .040, Math.hypot(p.y - 1.774, (p.z - 1.206) * .8)) * (Math.abs(p.x) > .05 ? 1 : 0), pata = suave(.80, .45, p.y), cara = suave(1.10, 1.25, p.z), mb = suave(.19, .14, p.y) * suave(.09, .115, p.y) * .9; return (1 - .4 * pata - .5 * cara + mb) * (1 - hoc) * (1 - ojo) * suave(.085, .115, p.y) * (bajo ? .22 + .78 * suave(.3, 1, bajo(p)) : 1); },
    pielEn(p, n) { const pata = suave(.98, .80, p.y) * suave(.15, .35, p.y), cara = suave(1.12, 1.25, p.z) * suave(1.80, 1.70, p.y), ij = suave(.75, .9, p.y) * suave(1.08, .95, p.y) * suave(.12, .2, Math.abs(p.x)) * suave(-.55, -.3, p.z) * suave(.15, 0, p.z), esp = suave(1.25, 1.05, p.y) * suave(.85, 1, p.y) * suave(.15, .3, p.z) * suave(.6, .45, p.z); const den = n ? suave(.15, -.55, n.x * Math.sign(p.x || 1)) : 0; /* venas de las patas casi solo por dentro (safena), poco en corvejón y caña: con .75 por todo el contorno salían rayitas en zigzag de cerca */ return [Math.min(1, pata * (.06 + .26 * den) + cara * .8 + ij * .5 + esp * .55), 0]; } });
}

// ---- arreos de campo: zalea de borrego sobre el asiento y estribos vaqueros de cajón
let _txLana = null;
function texLana() { // rizos de lana: manchitas claras con su sombra, en mosaico
  if (_txLana) return _txLana; const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); let k = 3; const r = () => azar(k += 1.13);
  x.fillStyle = '#b3a283'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1400; i++) { const px = r() * 256, py = r() * 256, ra = 3 + r() * 6, g = 150 + r() * 90 | 0; for (const [dx, dy] of [[0, 0], [256, 0], [-256, 0], [0, 256], [0, -256]]) { const gr = x.createRadialGradient(px + dx - ra * .3, py + dy - ra * .3, 0, px + dx, py + dy, ra); gr.addColorStop(0, `rgba(${g},${g - 8},${g - 22},.95)`); gr.addColorStop(.7, `rgba(${g - 40},${g - 50},${g - 70},.6)`); gr.addColorStop(1, 'rgba(60,50,40,0)'); x.fillStyle = gr; x.beginPath(); x.arc(px + dx, py + dy, ra, 0, TAU); x.fill(); } }
  _txLana = new T.CanvasTexture(c); _txLana.wrapS = _txLana.wrapT = T.RepeatWrapping; _txLana.repeat.set(3, 3); _txLana.colorSpace = T.SRGBColorSpace; _txLana.anisotropy = 4; return _txLana;
}
const _zalea = new WeakMap();
function geoZalea(silla) { // sigue la forma del asiento (mapa de alturas de la propia silla) y cae un poco por los lados
  if (_zalea.has(silla)) return _zalea.get(silla);
  const P = silla.attributes.position, ix = silla.index, NX = 40, NZ = 60, X0 = -.32, X1 = .32; silla.computeBoundingBox(); const bb = silla.boundingBox, Z0 = bb.min.z, Z1 = bb.max.z, top = new Float32Array(NX * NZ).fill(-9), a = V3(), b = V3(), c = V3(), q = V3();
  const celda = (x, z) => [lim(Math.round((x - X0) / (X1 - X0) * (NX - 1)), 0, NX - 1), lim(Math.round((z - Z0) / (Z1 - Z0) * (NZ - 1)), 0, NZ - 1)];
  for (let i = 0; i < ix.count; i += 3) { a.fromBufferAttribute(P, ix.getX(i)); b.fromBufferAttribute(P, ix.getX(i + 1)); c.fromBufferAttribute(P, ix.getX(i + 2)); const m = Math.min(10, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / .008)); for (let u = 0; u <= m; u++) for (let v = 0; v <= m - u; v++) { q.set(0, 0, 0).addScaledVector(a, u / m).addScaledVector(b, v / m).addScaledVector(c, (m - u - v) / m); const [gx, gz] = celda(q.x, q.z), k = gz * NX + gx; if (q.y > top[k]) top[k] = q.y; } }
  for (let pasada = 0; pasada < 6; pasada++) for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++) { const k = z * NX + x; if (top[k] > -9) continue; let s = 0, n = 0; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, zz = z + dz; if (xx >= 0 && xx < NX && zz >= 0 && zz < NZ && top[zz * NX + xx] > -9) { s += top[zz * NX + xx]; n++; } } if (n) top[k] = s / n - .01; }
  const alt = (x, z) => { const fx = lim((x - X0) / (X1 - X0) * (NX - 1), 0, NX - 1.001), fz = lim((z - Z0) / (Z1 - Z0) * (NZ - 1), 0, NZ - 1.001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, g = (x, z) => top[z * NX + x]; return mez(mez(g(i, j), g(i + 1, j), u), mez(g(i, j + 1), g(i + 1, j + 1), u), v); };
  // el asiento: lo más bajo de la línea central entre el borrén y la perilla
  let zs = 0, ys = 9; for (let z = Z0 + .1; z < Z1 - .1; z += .01) { const y = alt(0, z); if (y < ys) { ys = y; zs = z; } }
  let zt = zs, zd = zs; while (zt > Z0 + .02 && alt(0, zt) < ys + .045) zt -= .01; while (zd < Z1 - .02 && alt(0, zd) < ys + .035) zd += .01;
  const nu = 22, nv = 26, Pz = [], U = [], I = [], C = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu, v = j / nv, ru = azar(i * 7.1 + 3), rv = azar(j * 3.7 + 11), hw = .235 + .015 * Math.sin(v * 9.4) + .014 * rv, z = mez(zt - .04 - .015 * ru, zd + .035 + .015 * azar(i * 2.3), v), x = (u - .5) * 2 * hw, ax = Math.abs(x);
    let y = alt(x, z) + .024 - .008 * suave(.16, .25, ax); const borde = Math.min(u, 1 - u, v, 1 - v) * nu; y -= .012 * Math.max(0, 1 - borde);
    y += (azar(i * 13.1 + j * 7.7) - .5) * .004; Pz.push(x, y, z); U.push(u * 2.2, v * 2.2); const s = .8 + .25 * azar(i * 5.3 + j * 1.9); C.push(s, s, s);
    if (i < nu && j < nv) { const o = j * (nu + 1) + i; I.push(o, o + nu + 1, o + 1, o + 1, o + nu + 1, o + nu + 2); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(Pz, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals();
  const n = Pz.length / 3; g.setAttribute('skinIndex', new T.Uint16BufferAttribute(new Uint16Array(n * 4).fill(0).map((_, k) => k % 4 ? 0 : IDX.cuerpo), 4)); g.setAttribute('skinWeight', new T.Float32BufferAttribute(new Float32Array(n * 4).map((_, k) => k % 4 ? 0 : 1), 4));
  _zalea.set(silla, g); return g;
}
let _cajon = null;
function geoCajon() { // estribo vaquero: suelo ancho, dos costados de chapa y el frente cerrado; el pie entra por detrás. Origen en la pisada
  if (_cajon) return _cajon; const gs = [], L = .25, W = .135, Hf = .17, z0 = -.09, z1 = z0 + L;
  const lado = s => { const sh = new T.Shape(); sh.moveTo(z0, 0); sh.lineTo(z1, 0); sh.quadraticCurveTo(z1 + .012, Hf * .7, z1 - .03, Hf); sh.lineTo(.02, Hf + .05); sh.quadraticCurveTo(-.03, Hf * .55, z0, .035); sh.lineTo(z0, 0); const g = new T.ExtrudeGeometry(sh, { depth: .008, bevelEnabled: true, bevelThickness: .003, bevelSize: .003, bevelSegments: 1, curveSegments: 6 }); g.rotateY(-Math.PI / 2); g.translate(s * W / 2 + (s > 0 ? .004 : -.004), 0, 0); return g; };
  gs.push(lado(1), lado(-1)); const su = new T.BoxGeometry(W + .01, .012, L); su.translate(0, -.004, z0 + L / 2); gs.push(su);
  const fr = new T.BoxGeometry(W + .01, Hf * .95, .01); fr.rotateX(.12); fr.translate(0, Hf * .47, z1 - .012); gs.push(fr); const ar = new T.TorusGeometry(.03, .008, 6, 12, Math.PI); ar.translate(0, Hf + .045, .02); gs.push(ar);
  const P = [], N = [], I = []; let o = 0; for (const g0 of gs) { const g = g0.index ? g0.toNonIndexed() : g0; const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); I.push(o + i); } o += p.count; g0.dispose(); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setIndex(I); return _cajon = g;
}

const SILLAS = ['vaquera', 'campera', 'vaquera'], MANTAS = [0x7a2a1e, 0x2f4a33, 0x2b3a5a, 0x7a5a22, 0x4a4440, 0x5a1e2e];
function hazCaballo(piezas, tex, { capa = 'castano', semilla = 1, montura = true, manta, silla, calidad = 1 } = {}) {
  const sg = Math.abs(Math.floor(semilla)); if (manta === undefined) manta = MANTAS[(sg * 7 + 3) % MANTAS.length]; if (!SILLAS.includes(silla)) silla = SILLAS[(sg * 5 + 1) % SILLAS.length];
  if (!CAPAS[capa]) capa = NCAPAS[Math.abs(Math.floor(semilla)) % NCAPAS.length];
  const c = CAPAS[capa], objeto = new T.Group(), M = new Motor(semilla), B = {}, lista = []; objeto.name = 'caballo';
  for (const n of NOMBRES) { const b = new T.Bone(); b.name = n; b.position.copy(M.loc[n]); B[n] = b; lista.push(b); const p = HUESOS[n][0]; (p ? B[p] : objeto).add(b); }
  objeto.updateMatrixWorld(true);
  const esq = new T.Skeleton(lista, NOMBRES.map(n => new T.Matrix4().makeTranslation(-M.J[n].x, -M.J[n].y, -M.J[n].z))), mats = [], geos = [], uCrin = { a: { value: M.crin }, b: { value: M.crinB }, t: { value: new T.Vector2() } };
  const pon = (g, m) => { const s = new T.SkinnedMesh(g, m); s.bind(esq, new T.Matrix4()); s.boundingSphere = new T.Sphere(new T.Vector3(0, 1, 0), 2.1); s.boundingBox = new T.Box3(new T.Vector3(-1, 0, -2), new T.Vector3(1, 2.6, 2)); s.castShadow = s.receiveShadow = true; mats.push(m); objeto.add(s); return s; };
  const std = (color, rough, t, tinte = 0xffffff) => new T.MeshStandardMaterial({ color: col(t ? tinte : color).multiplyScalar(SOLC), roughness: t ? 1 : rough, side: T.DoubleSide, ...(t ? { map: t.map, normalMap: t.normal, roughnessMap: t.orm, metalnessMap: t.orm, metalness: 1 } : {}) });
  const cuerpo = pon(piezas.cuerpo, matPelo(capa, tex?.cuerpo, semilla, M)); const gp = geoPelo(c, semilla); geos.push(gp); { const mp = pon(gp, matCrin(uCrin)); mp.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: texMechon(), alphaTest: .4, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: 4, polygonOffsetUnits: 300 }); mats.push(mp.customDepthMaterial); } const arreo = [];
  if (montura) {
    // silla de campo: cuero color tabaco, zalea de borrego encima y estribos vaqueros de cajón
    arreo.push(pon(piezas.silla, std(CUERO, .55, tex?.silla, silla === 'campera' ? 0xb88866 : 0xf2b98a)), pon(piezas.manta, tex?.manta ? tex.manta(manta) : std(manta, .95)), pon(piezas.arnes, std(CUERO, .6, tex?.arnes, 0xe8b088)), pon(piezas.estribos, std(0x3a2618, .5, tex?.arnes)));
    const lana = col([0xeee2c8, 0xd9c19a, 0xe6d6b4, 0x9c7a55][Math.abs(semilla | 0) % 4]).multiplyScalar(SOLC * 1.25), zm = new T.MeshStandardMaterial({ color: lana, map: texLana(), bumpMap: texLana(), bumpScale: 2.2, roughness: 1, vertexColors: true, side: T.DoubleSide }); zm.envMapIntensity = .7;
    if (silla === 'vaquera') arreo.push(pon(geoZalea(piezas.silla), zm)); else mats.push(zm);
    const hierro = new T.MeshStandardMaterial({ color: col(0x3b332c).multiplyScalar(SOLC), metalness: .55, roughness: .58 }); mats.push(hierro);
    if (silla === 'vaquera') for (const [L, s] of [['I', 1], ['D', -1]]) { const e = new T.Mesh(geoCajon(), hierro); e.position.set(...m3(.268 * s, -.198, -.18)).sub(M.J['est' + L]); e.position.y -= .012; e.castShadow = true; B['est' + L].add(e); arreo.push(e); }
  }
  const pelo = peloDe(cuerpo, piezas, montura, capa, calidad), velo = V3();
  // riendas: dos correas del bocado a la mano, con su comba
  const gr = new T.BufferGeometry(), pr = new Float32Array(2 * (NR + 1) * 9), ir = []; for (let l = 0; l < 2; l++) for (let i = 0; i < NR; i++) for (let j = 0; j < 3; j++) { const o = (l * (NR + 1) + i) * 3, a = o + j, b = o + (j + 1) % 3; ir.push(a, b, a + 3, b, b + 3, a + 3); }
  gr.setAttribute('position', new T.BufferAttribute(pr, 3)); gr.setAttribute('normal', new T.BufferAttribute(new Float32Array(pr.length), 3)); gr.setIndex(ir); geos.push(gr);
  const riendas = new T.Mesh(gr, std(0x3a2013, .6)); mats.push(riendas.material); riendas.frustumCulled = false; riendas.castShadow = true; riendas.visible = montura; objeto.add(riendas);
  const boc = [1, -1].map(s => V3().set(...m3(.066 * s, .41, .885)).sub(M.J.cabeza)), asiento = new T.Object3D(), cabeza = new T.Object3D(), ojos = new T.Object3D();
  asiento.name = 'asiento'; asiento.position.set(...m3(0, .458, -.20)).sub(M.J.cuerpo); B.cuerpo.add(asiento); cabeza.position.set(...m3(0, .62, .80)).sub(M.J.cabeza); B.cabeza.add(cabeza); ojos.position.set(0, INFO.ojos.y, INFO.ojos.z); objeto.add(ojos);
  const A1 = V3(), B1 = V3(), P1 = V3(), dir = V3(), lt = V3(), up = V3(), mi = new T.Matrix4(), balanceo = { x: 0, y: 0, z: 0, cabeceo: 0, alabeo: 0 };
  function tiendeRiendas() {
    mi.copy(objeto.matrixWorld).invert(); const n = gr.attributes.normal, po = gr.attributes.position;
    for (let l = 0; l < 2; l++) {
      const sg = l ? -1 : 1; A1.copy(boc[l]).applyMatrix4(B.cabeza.matrixWorld).applyMatrix4(mi); if (api.jinete?.manoMundo?.(l, B1)) B1.applyMatrix4(mi); else B1.set(.05 * sg, .06, .36).applyMatrix4(asiento.matrixWorld).applyMatrix4(mi);
      const d = A1.distanceTo(B1), tn = M.ten || 0, cm = lim((1.12 - d) * .55 + .05, .015, .30) * (1 - .8 * tn) + .035 * (1 - tn), jg = (1 - tn) * M.amp * .3; // tensas al frenar y al galope; flojas y con su vaivén al paso
      for (let i = 0; i <= NR; i++) {
        const s = i / NR; P1.lerpVectors(A1, B1, s); P1.y -= cm * 4 * s * (1 - s) * (1 + jg * Math.sin(M.alien * 40 + M.fase * TAU * 2 + s * 2.5)); P1.x += sg * .055 * Math.sin(Math.PI * s) * (1 - s * .3); dir.subVectors(B1, A1); dir.y -= cm * 4 * (1 - 2 * s); dir.normalize(); lt.set(1, 0, 0).addScaledVector(dir, -dir.x).normalize(); up.crossVectors(dir, lt);
        for (let j = 0; j < 3; j++) { const a = j / 3 * TAU + Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a), o = (l * (NR + 1) + i) * 3 + j; po.setXYZ(o, P1.x + lt.x * ca * .003 + up.x * sa * .009, P1.y + lt.y * ca * .003 + up.y * sa * .009, P1.z + lt.z * ca * .003 + up.z * sa * .009); n.setXYZ(o, lt.x * ca + up.x * sa, lt.y * ca + up.y * sa, lt.z * ca + up.z * sa); }
      }
    }
    po.needsUpdate = n.needsUpdate = true;
  }
  const api = { objeto, asiento, cabeza, ojos, balanceo, motor: M, eventos: [], silla, huesos: B, capa, jinete: null, INFO, tiendeRiendas, pelo, get aliento() { return Math.max(0, M.soplo); }, calidad(n) { pelo.nivel(n); },
    animar(est = {}, dt = 1 / 60) {
      M.monta = !!api.jinete; api.eventos.length = 0; M.ev = api.eventos; M.actualizar(objeto, est, dt); { const W = M.w, sw = W[0] + W[1] + W[2] || 1, tt = est.tension != null ? lim(+est.tension || 0, 0, 1) : Math.max(lim(M.sienta * 1.4, 0, 1), M.amp * (W[0] * .15 + W[1] * .45 + W[2] * .72) / sw); M.ten = (M.ten || 0) + (tt - (M.ten || 0)) * (1 - Math.exp(-dt * 6)); } M.aplica(B); objeto.updateMatrixWorld(true); M.viva.set(M.barriga, M.soplo); M.sud.set(M.sudor || 0, M.espuma || 0); uCrin.t.value.set(M.t % 1e3, M.v); pelo.actualizar(dt, est.viento || null, velo.set(M.sy * M.v, 0, M.cy * M.v)); if (riendas.visible && !api.jinete) tiendeRiendas(); // con jinete las tiende él, cuando ya ha puesto las manos
      // balanceo suave para la primera persona: un tercio del movimiento real del dorso y sin tirones (cero con movimiento reducido)
      const b = balanceo, k = 1 - Math.exp(-dt * 9), kk = LENTO ? 0 : 1; b.y += (kk * lim(M.dy * .34, -.03, .03) - b.y) * k; b.x += (kk * lim(-M.rol * .25, -.08, .08) - b.x) * k; b.cabeceo += (kk * lim(M.bob * .006, -.008, .008) - b.cabeceo) * k; b.alabeo += (kk * lim(M.rol * .18, -.05, .05) - b.alabeo) * k; b.z += (kk * lim(M.w[2] * M.amp * .10, 0, .10) - b.z) * k;
      ojos.position.set(b.x, INFO.ojos.y + b.y, INFO.ojos.z + b.z); return api;
    },
    punto(n, v) { return n === 'boca' ? v.copy(boc[0]).setX(0).applyMatrix4(B.cabeza.matrixWorld) : (n === 'asiento' ? asiento : cabeza).getWorldPosition(v); },
    montura(b) { arreo.forEach(o => { o.visible = b; }); riendas.visible = b && montura; },
    liberar() { pelo.liberar(); objeto.removeFromParent(); mats.forEach(m => m.dispose()); geos.forEach(g => g.dispose()); esq.dispose(); } };
  asiento.userData.caballo = api; api.animar({ vel: 0, accion: 'quieto' }, 0); return api;
}

// ===================== JINETE =====================
// Marco del asiento: origen en el centro de la silla. La postura de reposo ya es sentada, así la ropa casi no se deforma.
const JH = { pel: [null, 0, .10, -.02], tor: ['pel', 0, .25, -.03], pec: ['tor', 0, .42, -.025], cue: ['pec', 0, .60, -.02], cab: ['cue', 0, .69, .005] };
for (const [L, s] of [['I', 1], ['D', -1]]) Object.assign(JH, { ['hom' + L]: ['pec', .185 * s, .545, -.02], ['cod' + L]: ['hom' + L, .245 * s, .275, -.07], ['man' + L]: ['cod' + L, .07 * s, .20, .125], ['cad' + L]: ['pel', .095 * s, .085, -.01], ['rod' + L]: ['cad' + L, .285 * s, -.215, .235], ['tob' + L]: ['rod' + L, .315 * s, -.655, .015], ['pie' + L]: ['tob' + L, .33 * s, -.725, .13] });
const JN = Object.keys(JH), JI = Object.fromEntries(JN.map((n, i) => [n, i]));
function tubo(o, an, seg, color) { // an: [punto, radioX, radioZ, [hueso, hueso2, mezcla], color?]
  const b = o.P.length / 3, D = V3(), X = V3(), Y = V3(), c = col(color);
  an.forEach((r, i) => {
    const a = an[Math.max(0, i - 1)][0], d = an[Math.min(an.length - 1, i + 1)][0]; D.set(d[0] - a[0], d[1] - a[1], d[2] - a[2]).normalize(); X.set(1, 0, 0).addScaledVector(D, -D.x).normalize(); if (Math.abs(D.x) > .93) X.set(0, 0, 1); Y.crossVectors(D, X); const kc = r[4] ? col(r[4]) : c;
    for (let j = 0; j < seg; j++) { const t = j / seg * TAU, x = Math.cos(t) * r[1], y = Math.sin(t) * r[2]; o.P.push(r[0][0] + X.x * x + Y.x * y, r[0][1] + X.y * x + Y.y * y, r[0][2] + X.z * x + Y.z * y); o.C.push(kc.r, kc.g, kc.b); o.SI.push(JI[r[3][0]], JI[r[3][1] || r[3][0]], 0, 0); o.SW.push(1 - (r[3][2] || 0), r[3][2] || 0, 0, 0); }
    if (i) for (let j = 0; j < seg; j++) { const k = (j + 1) % seg, p = b + (i - 1) * seg, q = b + i * seg; o.I.push(p + j, p + k, q + j, p + k, q + k, q + j); }
  });
  for (const [i, inv] of [[0, 1], [an.length - 1, 0]]) { const p = b + i * seg; for (let j = 1; j < seg - 1; j++) inv ? o.I.push(p, p + j + 1, p + j) : o.I.push(p, p + j, p + j + 1); }
}
const nuevo = () => ({ P: [], C: [], SI: [], SW: [], I: [] });
const cierra = o => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(o.P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(o.C, 3)); g.setAttribute('skinIndex', new T.Uint16BufferAttribute(o.SI, 4)); g.setAttribute('skinWeight', new T.Float32BufferAttribute(o.SW, 4)); g.setIndex(o.I); g.computeVertexNormals(); return g; };
const L3 = (a, b, t, o = [0, 0, 0]) => [mez(a.x, b.x, t) + o[0], mez(a.y, b.y, t) + o[1], mez(a.z, b.z, t) + o[2]];

function cuerpoJinete(J, cha) {
  const piel = 0xb98362, pelo = 0x2a1c12, panta = 0x4b4336, bota = 0x3a2213, zah = 0x6b4526, cam = 0xd8d2c2, t = nuevo(), br = nuevo(), pi = nuevo(), ca = nuevo();
  // chaqueta: cadera, cintura, pecho, hombros y cuello
  tubo(t, [[[0, .045, -.02], .165, .125, ['pel']], [[0, .10, -.025], .172, .13, ['pel']], [[0, .19, -.03], .158, .115, ['pel', 'tor', .5]], [[0, .27, -.03], .155, .11, ['tor']], [[0, .36, -.025], .172, .118, ['tor', 'pec', .5]], [[0, .45, -.02], .184, .122, ['pec']], [[0, .51, -.022], .186, .110, ['pec']], [[0, .553, -.022], .160, .092, ['pec']], [[0, .578, -.020], .115, .080, ['pec']], [[0, .595, -.018], .078, .07, ['pec', 'cue', .3]], [[0, .625, -.014], .064, .062, ['cue'], cam], [[0, .632, -.012], .055, .055, ['cue'], cam]], 18, cha);
  tubo(t, [[[0, .59, -.014], .052, .054, ['cue']], [[0, .68, .0], .050, .054, ['cue', 'cab', .5]], [[0, .72, .01], .048, .05, ['cab']]], 12, piel);
  // cabeza: mentón, pómulos, sien y nuca
  tubo(ca, [[.655, .030, .028, .072], [.668, .046, .052, .052], [.690, .058, .072, .034], [.720, .066, .086, .020], [.750, .071, .093, .013], [.785, .074, .097, .006], [.820, .075, .099, 0], [.850, .072, .095, -.002], [.880, .060, .080, -.004], [.898, .035, .05, -.006]].map(([y, a, b, z]) => [[0, y, z], a, b, ['cab'], y > .83 ? pelo : piel]), 18, piel);
  { const q = ca.P, n = q.length / 3, c = col(pelo); for (let i = 0; i < n; i++) { const x = q[i * 3], y = q[i * 3 + 1], z = q[i * 3 + 2]; if (z > .06) { q[i * 3 + 2] += Math.exp(-((x / .012) ** 2) - (((y - .765) / .022) ** 2)) * .012; if (Math.abs(y - .785) < .02) q[i * 3 + 2] -= Math.exp(-(((Math.abs(x) - .032) / .014) ** 2)) * .010; } if (z < -.02 && y > .72) { ca.C[i * 3] = c.r; ca.C[i * 3 + 1] = c.g; ca.C[i * 3 + 2] = c.b; } } }
  tubo(ca, [[[0, .795, .098], .008, .006, ['cab']], [[0, .775, .110], .011, .010, ['cab']], [[0, .757, .114], .015, .012, ['cab']], [[0, .746, .102], .010, .008, ['cab']]], 8, piel);
  for (const s of [1, -1]) { tubo(ca, [[[.071 * s, .745, -.005], .006, .010, ['cab']], [[.079 * s, .772, -.010], .008, .018, ['cab']], [[.078 * s, .797, -.013], .006, .014, ['cab']]], 7, piel); tubo(ca, [[[.031 * s, .780, .089], .012, .004, ['cab']], [[.031 * s, .787, .090], .013, .005, ['cab']]], 8, 0x1a120c); tubo(ca, [[[.018 * s, .802, .094], .008, .004, ['cab']], [[.034 * s, .806, .092], .008, .005, ['cab']], [[.05 * s, .800, .081], .005, .004, ['cab']]], 6, pelo); }
  tubo(ca, [[[0, .724, .098], .026, .004, ['cab']], [[0, .730, .100], .024, .005, ['cab']]], 8, 0x8e5644);
  // gorra de paño con visera
  tubo(ca, [[[0, .822, .0], .080, .104, ['cab']], [[0, .848, -.002], .090, .115, ['cab']], [[0, .880, -.004], .088, .113, ['cab']], [[0, .905, -.008], .062, .083, ['cab']], [[0, .913, -.010], .02, .03, ['cab']]], 18, 0x4a4438);
  { const b = ca.P.length / 3, c = col(0x3a352b); for (let i = 0; i <= 8; i++) { const a = (i / 8 - .5) * 2.1, x = Math.sin(a), z = Math.cos(a); for (const [r, y] of [[.098, .838], [.158, .812], [.098, .830]]) { ca.P.push(x * .076 * (r > .1 ? 1.1 : 1), y - (r > .1 ? .012 * x * x : 0), z * r); ca.C.push(c.r, c.g, c.b); ca.SI.push(JI.cab, 0, 0, 0); ca.SW.push(1, 0, 0, 0); } if (i < 8) { const o = b + i * 3; ca.I.push(o, o + 1, o + 3, o + 1, o + 4, o + 3, o + 1, o + 2, o + 4, o + 2, o + 5, o + 4); } } }
  for (const L of ['I', 'D']) {
    const s = L === 'I' ? 1 : -1, h = J['hom' + L], c = J['cod' + L], m = J['man' + L], q = J['cad' + L], r = J['rod' + L], b = J['tob' + L], H = 'hom' + L, K = 'cod' + L, W = 'man' + L, Q = 'cad' + L, R = 'rod' + L, F = 'tob' + L, Z = 'pie' + L;
    tubo(br, [[L3(h, c, -.10, [-.055 * s, -.012, 0]), .040, .058, ['pec', H, .2]], [L3(h, c, .0, [-.012 * s, -.004, 0]), .056, .064, ['pec', H, .5]], [L3(h, c, .12), .058, .062, ['pec', H, .85]], [L3(h, c, .3), .056, .058, [H]], [L3(h, c, .72), .049, .05, [H]], [L3(h, c, .94, [.004 * s, 0, -.006]), .048, .049, [H, K, .35]], [L3(c, m, .07, [.002 * s, -.004, 0]), .046, .047, [H, K, .7]], [L3(c, m, .35), .043, .043, [K]], [L3(c, m, .78), .036, .036, [K]], [L3(c, m, .92), .037, .037, [K]]], 12, cha);
    tubo(br, [[L3(c, m, .88), .027, .024, [K]], [L3(c, m, 1.02), .026, .022, [K, W, .6]], [[m.x - .004 * s, m.y + .004, m.z + .035], .020, .038, [W]], [[m.x - .010 * s, m.y - .004, m.z + .075], .021, .042, [W]], [[m.x - .016 * s, m.y - .030, m.z + .092], .020, .034, [W]], [[m.x - .022 * s, m.y - .046, m.z + .070], .017, .028, [W]]], 10, piel);
    tubo(br, [[[m.x - .004 * s, m.y + .022, m.z + .03], .010, .011, [W]], [[m.x - .014 * s, m.y + .034, m.z + .062], .010, .011, [W]], [[m.x - .022 * s, m.y + .030, m.z + .088], .008, .008, [W]]], 7, piel);
    tubo(pi, [[L3(q, r, -.14, [-.02 * s, .03, -.03]), .080, .105, ['pel']], [L3(q, r, .06, [0, .0, -.01]), .092, .098, ['pel', Q, .6]], [L3(q, r, .35), .086, .084, [Q]], [L3(q, r, .7), .073, .070, [Q]], [L3(q, r, .92, [0, .006, .008]), .066, .063, [Q, R, .3]], [L3(r, b, .05, [0, .002, .010]), .063, .062, [Q, R, .65]], [L3(r, b, .22, [0, 0, -.012]), .060, .064, [R]]], 14, panta);
    tubo(pi, [[L3(r, b, .16, [0, 0, -.006]), .066, .070, [R]], [L3(r, b, .19, [0, 0, -.010]), .067, .071, [R]], [L3(r, b, .38, [0, 0, -.016]), .062, .067, [R]], [L3(r, b, .7, [0, 0, -.006]), .048, .052, [R]], [L3(r, b, .92), .043, .050, [R, F, .3]], [[b.x, b.y - .02, b.z - .004], .042, .056, [F]], [[b.x, b.y - .055, b.z - .004], .040, .058, [F]]], 12, bota); // caña de la bota
    tubo(pi, [[[b.x, b.y - .035, b.z - .062], .030, .036, [F]], [[b.x, b.y - .032, b.z - .02], .039, .046, [F]], [[b.x + .004 * s, b.y - .040, b.z + .05], .040, .040, [F]], [[b.x + .010 * s, b.y - .055, b.z + .115], .043, .028, [F, Z, .5]], [[b.x + .014 * s, b.y - .062, b.z + .165], .034, .020, [Z]], [[b.x + .015 * s, b.y - .064, b.z + .19], .016, .012, [Z]]], 12, bota);
    tubo(pi, [[[b.x, b.y - .098, b.z - .065], .034, .012, [F]], [[b.x, b.y - .086, b.z - .01], .036, .014, [F]], [[b.x + .012 * s, b.y - .083, b.z + .12], .042, .007, [F, Z, .5]], [[b.x + .015 * s, b.y - .078, b.z + .19], .018, .005, [Z]]], 8, 0x17100a);
    // zahones de cuero abiertos por detrás
    const base = pi.P.length / 3, cc = col(zah), f = [q, r, b], nu = 7, na = 8;
    for (let i = 0; i <= nu; i++) {
      const u = i / nu, e = u < .52 ? 0 : 1, tt = e ? (u - .52) / .48 * .78 : u / .52, rr = e ? mez(.090, .076, tt) : mez(.100, .088, tt);
      for (let j = 0; j <= na; j++) { const w = (j / na - .5) * 3.5 + (e ? .5 : .25), ab = e ? 1 + .22 * tt : 1, hx = Math.sin(w) * s, hz = Math.cos(w), k2 = j === 0 || j === na ? .75 : 1; pi.P.push(...L3(f[e], f[e + 1], tt, e ? [hx * rr * ab, 0, hz * rr * ab] : [hx * rr, hz * rr * .8 + .004, hz * rr * .62])); pi.C.push(cc.r * k2, cc.g * k2, cc.b * k2); const wq = e ? suave(-.1, .22, tt) * .5 + .5 : suave(.78, 1.05, tt) * .5; pi.SI.push(JI[Q], JI[R], 0, 0); pi.SW.push(1 - wq, wq, 0, 0); if (i < nu && j < na) { const o = base + i * (na + 1) + j; s > 0 ? pi.I.push(o, o + na + 1, o + 1, o + 1, o + na + 1, o + na + 2) : pi.I.push(o, o + 1, o + na + 1, o + 1, o + na + 2, o + na + 1); } }
    }
  }
  return [t, br, pi, ca];
}

// Cuerpo humano con texturas (assets/galguero.glb, CC0): huesos sin giro en reposo, así que cada uno se orienta en absoluto
let _persona = null; const EJX = [1, 0, 0];
function preparaPersona(g) {
  const J = {}, padre = {}, orden = [], mallas = []; g.scene.updateMatrixWorld(true); g.scene.traverse(o => { if (o.isSkinnedMesh) mallas.push(o); }); const sk = mallas[0].skeleton;
  for (const b of sk.bones) { J[b.name] = V3().setFromMatrixPosition(b.matrixWorld); padre[b.name] = b.parent?.isBone ? b.parent.name : null; orden.push(b.name); }
  for (const n of ['cadera', 'esp1', 'esp2', 'cuello', 'cabeza', 'clavI', 'brazoI', 'anteI', 'giroI', 'manoI', 'd3aI', 'musloI', 'piernaI', 'pieI', 'puntaI', 'manoD', 'pieD']) if (!J[n]) throw new Error('hueso ' + n);
  const loc = {}; for (const n of orden) loc[n] = padre[n] ? J[n].clone().sub(J[padre[n]]) : J[n].clone(); return { J, padre, orden, loc, inv: sk.boneInverses, mallas: mallas.map(m => [m.geometry, m.material]) };
}
// zahones de cuero sobre el pantalón: muslo y pierna, abiertos por detrás. Se ajustan a la malla del pantalón (radio por sectores)
function geoZahones(r) {
  if (r.zah) return r.zah; const pts = []; for (const [g, m] of r.mallas) { if (/ojos|gorra/.test(m.name || '')) continue; const p = g.attributes.position; for (let i = 0; i < p.count; i++) pts.push(p.getX(i), p.getY(i), p.getZ(i)); }
  const P = [], C = [], SI = [], SW = [], I = [], S = 16, NA = 14, D = V3(), F = V3(), X = V3(), c0 = V3(), v = V3(), cc = col(0xffffff), cs = col(0x5a3a22);
  const pieza = (A, B, t0, t1, hu, hu2, nr) => {
    D.subVectors(B, A); const len = D.length(); D.divideScalar(len); F.set(0, 0, 1).addScaledVector(D, -D.z).normalize(); X.crossVectors(D, F).normalize(); const b0 = P.length / 3, sx = Math.sign(A.x) || 1;
    for (let i = 0; i <= nr; i++) {
      const t = mez(t0, t1, i / nr); c0.copy(A).addScaledVector(D, t * len); const R = new Float32Array(S); let suma = 0, n = 0;
      for (let k = 0; k < pts.length; k += 3) { v.set(pts[k] - c0.x, pts[k + 1] - c0.y, pts[k + 2] - c0.z); const ax = v.dot(D); if (Math.abs(ax) > .03 || (pts[k] * sx) < .01) continue; v.addScaledVector(D, -ax); const d = v.length(); if (d > .16) continue; const an = Math.atan2(v.dot(X), v.dot(F)), si = ((an / TAU + 1) * S | 0) % S; if (d > R[si]) R[si] = d; }
      for (const x of R) if (x) { suma += x; n++; } const med = n ? suma / n : .07; for (let k = 0; k < S; k++) if (!R[k]) R[k] = med;
      for (let j = 0; j <= NA; j++) {
        const an = (j / NA - .5) * TAU * .80 + sx * .25, f = (an / TAU + 1) * S, k0 = Math.floor(f) % S, k1 = (k0 + 1) % S, rr = Math.max(R[k0], R[k1], R[(k0 + S - 1) % S] * .96, R[(k1 + 1) % S] * .96) + .011 + .003 * Math.sin(j * 1.7 + i);
        P.push(c0.x + (F.x * Math.cos(an) + X.x * Math.sin(an)) * rr, c0.y + (F.y * Math.cos(an) + X.y * Math.sin(an)) * rr, c0.z + (F.z * Math.cos(an) + X.z * Math.sin(an)) * rr);
        const borde = j < 1 || j > NA - 1 || i === nr, q = borde ? cs : cc, ru = .9 + .18 * azar(i * 3.1 + j * 7.3); C.push(q.r * ru, q.g * ru, q.b * ru); const w = hu2 >= 0 && i === nr ? .5 : 1; SI.push(hu, Math.max(0, hu2), 0, 0); SW.push(w, 1 - w, 0, 0);
        if (i < nr && j < NA) { const o = b0 + i * (NA + 1) + j; I.push(o, o + 1, o + NA + 1, o + 1, o + NA + 2, o + NA + 1); }
      }
    }
  };
  const ix = n => r.orden.indexOf(n);
  for (const L of ['I', 'D']) { pieza(r.J['muslo' + L], r.J['pierna' + L], .10, 1.03, ix('muslo' + L), ix('pierna' + L), 9); pieza(r.J['pierna' + L], r.J['pie' + L], -.03, .97, ix('pierna' + L), -1, 8); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setAttribute('skinIndex', new T.Uint16BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new T.Float32BufferAttribute(SW, 4)); g.setIndex(I); g.computeVertexNormals(); return r.zah = g;
}
class Persona {
  constructor(r, color, semilla, ropa) {
    this.r = r; this.q = {}; this.p = {}; this.h = {}; for (const n of r.orden) { this.q[n] = Q4(); this.p[n] = r.J[n].clone(); const b = new T.Bone(); b.name = n; b.position.copy(r.loc[n]); this.h[n] = b; if (r.padre[n]) this.h[r.padre[n]].add(b); }
    this.raiz = this.h[r.orden[0]]; this.sk = new T.Skeleton(r.orden.map(n => this.h[n]), r.inv); this.mats = []; this.mallas = []; const c = col(color);
    for (const [g, m0] of r.mallas) { const m = m0.clone(); if (m.name === 'ropa') { zonasRopa(g, r.orden, T); tinteRopa(T, m, ropa); } if (m.name === 'gorra') m.color.set(ropa.fieltro).multiplyScalar(1.6); this.mats.push(m); const s = new T.SkinnedMesh(g, m); s.castShadow = s.receiveShadow = true; s.boundingSphere = new T.Sphere(V3(), 1.8); s.boundingBox = new T.Box3(new T.Vector3(-1, -1, -1), new T.Vector3(1, 1.2, 1)); s.bind(this.sk, new T.Matrix4()); this.mallas.push(s); }
    { const zm = new T.MeshStandardMaterial({ color: col([0x9a6438, 0x7c4c2a, 0xa8744a, 0x6a4026][Math.abs(semilla | 0) % 4]).multiplyScalar(.5), vertexColors: true, roughness: .8, bumpMap: texLana(), bumpScale: .5, side: T.DoubleSide }); this.mats.push(zm); try { const z = new T.SkinnedMesh(geoZahones(r), zm); z.castShadow = z.receiveShadow = true; z.boundingSphere = new T.Sphere(V3(), 1.8); z.boundingBox = new T.Box3(new T.Vector3(-1, -1, -1), new T.Vector3(1, 1.2, 1)); z.bind(this.sk, new T.Matrix4()); this.mallas.push(z); } catch (e) { console.warn('caballo: sin zahones', e); } }
    this.pan = new T.Mesh(new T.TorusGeometry(.078, .017, 8, 20), new T.MeshStandardMaterial({ color: c, roughness: .85 })); this.pan.rotation.x = Math.PI / 2 - .35; this.pan.position.set(0, -.028, .004); this.pan.scale.set(1, 1.12, 1.5); this.h.cuello.add(this.pan); this.mats.push(this.pan.material);
    this.mano = {}; const J = r.J; for (const L of ['I', 'D']) { const m = J['mano' + L], f = J['d3a' + L].clone().sub(m).normalize(), pl = V3().crossVectors(J['d2a' + L].clone().sub(m), J['d5a' + L].clone().sub(m)).normalize(); if (pl.y > 0) pl.negate(); pl.addScaledVector(f, -pl.dot(f)).normalize(); const ejes = {};
      for (let d = 1; d < 6; d++) for (const k of 'abc') { const n = `d${d}${k}${L}`, v = k === 'c' ? r.loc[n].clone() : r.loc[`d${d}${k === 'a' ? 'b' : 'c'}${L}`].clone(); v.normalize(); ejes[n] = V3().crossVectors(v, d === 1 ? J['d4a' + L].clone().sub(J[n]).addScaledVector(pl, .05).normalize() : pl).normalize(); }
      this.mano[L] = { inv: new T.Matrix4().makeBasis(f, pl, V3().crossVectors(f, pl)).transpose(), puno: J['d3a' + L].clone().sub(m).multiplyScalar(.8).addScaledVector(pl, .03), ejes }; }
    this.a = V3(); this.b = V3(); this.u1 = V3(); this.u2 = V3(); this.e0 = V3(); this.e1 = V3(); this.M = V3(); this.x = V3(); this.z = V3(); this.m1 = new T.Matrix4(); this.m2 = new T.Matrix4(); this.qt = Q4(); this.qu = Q4();
  }
  fija(n) { const pa = this.r.padre[n]; return this.p[n].copy(this.r.loc[n]).applyQuaternion(this.q[pa]).add(this.p[pa]); }
  // gira un hueso para que su dirección r y su eje e0 (reposo) pasen a u y e1
  lleva(n, r, e0, u, e1) { const y = this.a.copy(r).normalize(), x = this.x.copy(e0).addScaledVector(y, -e0.dot(y)).normalize(); this.m1.makeBasis(x, y, this.z.crossVectors(x, y)).transpose(); this.x.copy(e1).addScaledVector(u, -e1.dot(u)).normalize(); this.m2.makeBasis(this.x, u, this.z.crossVectors(this.x, u)); this.q[n].setFromRotationMatrix(this.m2.multiply(this.m1)); }
  dos(n0, n1, n2, l1, l2, meta, polo) { const S = this.fija(n0), d = this.b.subVectors(meta, S); let D = d.length(); d.divideScalar(D || 1); D = lim(D, Math.abs(l1 - l2) + .05, (l1 + l2) * .994); const po = this.a.copy(polo).addScaledVector(d, -polo.dot(d)).normalize(), co = lim((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1), si = Math.sqrt(1 - co * co); this.e1.crossVectors(po, d).normalize(); this.u1.copy(d).multiplyScalar(co).addScaledVector(po, si); this.u2.copy(d).multiplyScalar(D).addScaledVector(this.u1, -l1).normalize(); }
  pierna(L, meta, polo, qp) { const l = this.r.loc, a = 'muslo' + L, b = 'pierna' + L, c = 'pie' + L; this.dos(a, b, c, l[b].length(), l[c].length(), meta, polo); this.e0.set(...EJX); this.lleva(a, l[b], this.e0, this.u1, this.e1); this.lleva(b, l[c], this.e0, this.u2, this.e1); this.fija(b); this.fija(c); this.q[c].copy(qp); this.fija('punta' + L); this.q['punta' + L].copy(qp); }
  brazo(L, s, puno, polo, cierra) { // puno: centro del puño cerrado sobre las riendas; pulgar arriba y palma hacia dentro
    const r = this.r, l = r.loc, a = 'brazo' + L, b = 'ante' + L, g = 'giro' + L, h = 'mano' + L, K = this.mano[L], f = this.x.set(-.22 * s, -.22, .95).normalize(), pl = this.a.set(-s, -.12, -.15); pl.addScaledVector(f, -pl.dot(f)).normalize(); this.m2.makeBasis(f, pl, this.z.crossVectors(f, pl)).multiply(K.inv); const qm = this.q[h].setFromRotationMatrix(this.m2); this.M.copy(K.puno).applyQuaternion(qm).negate().add(puno);
    this.dos(a, b, h, l[b].length(), l[g].length() + l[h].length(), this.M, polo); this.e0.crossVectors(l[b], l[g]).normalize(); this.e1.negate(); if (this.e2 === undefined) this.e2 = V3(); this.e2.crossVectors(this.u1, this.u2); if (this.e2.lengthSq() > 1e-6) this.e1.copy(this.e2).normalize(); this.lleva(a, l[b], this.e0, this.u1, this.e1); this.lleva(b, l[g], this.e0, this.u2, this.e1); this.fija(b); this.fija(g);
    this.qt.copy(this.q[b]).invert().multiply(qm); const ax = this.a.copy(l[h]).normalize(), tw = dAng(2 * Math.atan2(this.qt.x * ax.x + this.qt.y * ax.y + this.qt.z * ax.z, this.qt.w)); this.q[g].copy(this.q[b]).multiply(this.qu.setFromAxisAngle(ax, tw * .55)); this.fija(h);
    for (let d = 1; d < 6; d++) for (let k = 0; k < 3; k++) { const n = `d${d}${'abc'[k]}${L}`; this.q[n].copy(this.q[r.padre[n]]).multiply(this.qt.setFromAxisAngle(K.ejes[n], (d === 1 ? [.25, .45, .45][k] * 1.1 : [1.05, 1.45, .95][k]) * cierra)); }
  }
  aplica() { for (const n of this.r.orden) { const pa = this.r.padre[n]; if (pa) this.h[n].quaternion.copy(this.q[pa]).invert().multiply(this.q[n]); else { this.h[n].quaternion.copy(this.q[n]); this.h[n].position.copy(this.p[n]); } } }
}

// la carrera vista desde la silla: la liebre lanzada o, si no, los galgos que corren (objetos de la escena con ese nombre)
function buscaCarrera(objeto, st) {
  let sc = objeto; while (sc.parent) sc = sc.parent; if (!sc.isScene) return null; const pr = st.prev || (st.prev = new WeakMap()), w = objeto.matrixWorld.elements, ahora = performance.now() / 1000; let mejor = null, pm = 0;
  for (const o of sc.children) { if (!o.visible || (o.name !== 'liebre' && o.name !== 'galgo')) continue; const p = o.position, a = pr.get(o); pr.set(o, { x: p.x, z: p.z, t: ahora }); if (!a || ahora - a.t > 1 || ahora - a.t < .05) continue;
    const vel = Math.hypot(p.x - a.x, p.z - a.z) / (ahora - a.t), d = Math.hypot(p.x - w[12], p.z - w[14]); if (vel < 4 || d > 400) continue; const pu = vel * (o.name === 'liebre' ? 2 : 1) / (1 + d / 150); if (pu > pm) { pm = pu; mejor = p; } }
  return mejor ? { x: mejor.x, z: mejor.z } : null;
}
function hazJinete({ color = 0x3f5a3a, semilla = 1, ropa: ropaOp } = {}) {
  const ropa = ropaDe(semilla * 3 + 11, Object.assign({ capa: 'chaqueton', bufanda: null }, ropaOp || {}));
  const objeto = new T.Group(); objeto.name = 'jinete'; const J = {}, loc = {}, B = {}, li = []; for (const n of JN) J[n] = new T.Vector3(...JH[n].slice(1));
  for (const n of JN) { const b = new T.Bone(), p = JH[n][0]; loc[n] = p ? J[n].clone().sub(J[p]) : J[n].clone(); b.position.copy(loc[n]); B[n] = b; li.push(b); (p ? B[p] : objeto).add(b); }
  const esq = new T.Skeleton(li, JN.map(n => new T.Matrix4().makeTranslation(-J[n].x, -J[n].y, -J[n].z))), mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .85, side: T.DoubleSide });
  const per = _persona ? new Persona(_persona, color, semilla, ropa) : null; let vest = null, pnl = null; if (per) { if (!_persona.caja) { for (const [g, m] of _persona.mallas) if (m.name === 'gorra') { g.computeBoundingBox(); _persona.caja = g.boundingBox.clone(); } } if (_persona.caja) { vest = vestir(T, per.h, _persona.J, ropa, _persona.caja); per.mallas.forEach(s => { if (s.material.name === 'gorra' && ropa.gorro !== 'gorra') s.visible = false; }); } pnl = panuelo(T); per.h.manoD.add(pnl.o); pnl.o.position.copy(per.mano.D.puno); pnl.o.visible = false; } if (per) { objeto.add(per.raiz, ...per.mallas); objeto.updateMatrixWorld(true); }
  const ms = per ? [] : cuerpoJinete(J, color).map(o => { const s = new T.SkinnedMesh(cierra(o), mat); s.bind(esq, new T.Matrix4()); s.boundingSphere = new T.Sphere(V3(), 1.8); s.boundingBox = new T.Box3(new T.Vector3(-1, -1, -1), new T.Vector3(1, 1.2, 1)); s.castShadow = s.receiveShadow = true; objeto.add(s); return s; });
  const q = {}, p = {}; for (const n of JN) { q[n] = Q4(); p[n] = J[n].clone(); }
  const eu = new T.Euler(), tm = Q4(), X = (o, x, y = 0, z = 0) => o.setFromEuler(eu.set(x, y, z, 'YXZ')), sig = (n, x, y, z) => { const pa = JH[n][0]; q[n].copy(q[pa]).multiply(X(tm, x, y, z)); p[n].copy(loc[n]).applyQuaternion(q[pa]).add(p[pa]); };
  const st = { t: semilla * 3, inc: 0, alt: 0, ade: 0, mon: 1, pri: false, cab: null, acc: '', ta: 0 }, a = V3(), b = V3(), c = V3(), d = V3(), e = V3(), f = V3(), qa = Q4(), mm = new T.Matrix4(), metas = [V3(), V3()], pies = [V3(), V3()];
  // dos huesos: del origen a la meta M con el codo o la rodilla hacia el polo
  const dos = (n0, n1, n2, M, polo) => {
    const S = p[n0], l1 = loc[n1].length(), l2 = loc[n2].length(); a.subVectors(M, S); let D = a.length(); const mx = (l1 + l2) * .995; if (D > mx) { M.copy(S).addScaledVector(a, mx / D); a.subVectors(M, S); D = mx; } a.divideScalar(D || 1); b.copy(polo).addScaledVector(a, -polo.dot(a)).normalize();
    const co = lim((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1), si = Math.sqrt(1 - co * co); p[n1].copy(S).addScaledVector(a, l1 * co).addScaledVector(b, l1 * si); p[n2].copy(M); for (const [x, y] of [[n0, n1], [n1, n2]]) { c.copy(loc[y]).normalize(); d.subVectors(p[y], p[x]).normalize(); q[x].setFromUnitVectors(c, d); }
  };
  const api = { objeto, huesos: B, primeraPersona(v = true) { st.pri = v; if (per) { per.h.cuello.scale.setScalar(v ? .001 : 1); per.pan.visible = !v; } else ms[3].visible = ms[0].visible = !v; },
    manoMundo(l, v) { if (l && (st.pn || 0) > .3) l = 0; const L = l ? 'D' : 'I', m = per ? per.h['mano' + L] : B['man' + L]; return st.mon < .6 ? null : (per ? v.copy(per.mano[L].puno) : v.set(0, -.012, .062)).applyMatrix4(m.matrixWorld); },
    animar(est = {}, dt = 1 / 60) {
      dt = lim(dt, 0, .1); st.t += dt; const ex = r => 1 - Math.exp(-dt * r), as = objeto.parent, cb = as?.userData?.caballo || null; if (cb !== st.cab) { if (st.cab && st.cab.jinete === api) st.cab.jinete = null; st.cab = cb; if (cb) cb.jinete = api; }
      const M = cb?.motor, v = M ? M.v : est.vel || 0, ga = M ? M.w[2] * M.amp : v > 5 ? 1 : 0, tr = M ? M.w[1] * M.amp : v > 2.3 && v < 5 ? 1 : 0, pa = M ? M.w[0] * M.amp : 0, fi = M ? M.fase : 0, si = M ? M.sienta : 0, ai = M ? M.aire : 0, bo = M ? M.bob : 0, su = M ? M.sube || 0 : 0, gi = M ? M.giro : 0, ro = M ? M.rol : 0;
      // montar y desmontar: gesto de 1,6 s por el lado izquierdo, pasando la pierna derecha por la grupa
      const acc = est.accion || 'quieto'; if (acc !== st.acc) { st.acc = acc; st.ta = 0; } st.ta += dt; st.pn = (st.pn || 0) + ((acc === 'panuelo' ? 1 : 0) - (st.pn || 0)) * ex(5); if (pnl) { pnl.o.visible = st.pn > .3; pnl.u.uT.value = st.t; pnl.u.uA.value = .4 + .6 * st.pn; } if (acc === 'montar') st.mon = lim(st.ta / 1.6, 0, 1); else if (acc === 'desmontar') st.mon = 1 - lim(st.ta / 1.5, 0, 1); else st.mon += (1 - st.mon) * ex(8);
      const mo = suave(0, 1, st.mon), fuera = 1 - mo, arco = Math.sin(Math.PI * st.mon) * (st.mon > .001 && st.mon < .999 ? 1 : 0);
      const k = suave(7, 14, v), inc = .02 + tr * .14 + ga * mez(.22, .62, k) - si * .42 + ai * (.38 * su + .14) + (M ? M.pend * .55 : 0) - (st.pri ? ga * mez(.10, .34, k) : 0), alt = tr * .085 * Math.max(0, onda(fi, .25)) + ga * mez(.03, .135, suave(6, 12, v)) + ai * .07 - ga * bo * .022, ade = ga * mez(.02, .10, k) + tr * .03 - si * .06;
      st.inc += (inc - st.inc) * ex(7); st.alt += (alt - st.alt) * ex(20); st.ade += (ade - st.ade) * ex(7); const resp = Math.sin(st.t * 1.6) * .006;
      // adónde mira: est.mira (ángulo, o punto {x, z} del mundo); si no viene, busca él solo la carrera (liebre o galgos lanzados)
      { let m = null; const mi = est.mira, w = objeto.matrixWorld.elements; if (typeof mi === 'number' && Number.isFinite(mi)) m = mi; else { let bx = null, bz = 0; if (mi && Number.isFinite(mi.x) && Number.isFinite(mi.z)) { bx = mi.x; bz = mi.z; } else { st.tb = (st.tb || 0) - dt; if (st.tb <= 0) { st.tb = .25; st.blanco = buscaCarrera(objeto, st); } if (st.blanco) { bx = st.blanco.x; bz = st.blanco.z; } }
          if (bx !== null) { const dx = bx - w[12], dz = bz - w[14]; if (dx * dx + dz * dz > 4) m = dAng(Math.atan2(dx, dz) - Math.atan2(w[8], w[10])); } }
        if (m === null) m = gi * .35 + (1 - ga) * (azar(Math.floor(st.t / 5.3) + semilla) - .5) * .9; else if (Math.abs(m) > 1.55) m = Math.sign(m) * 1.55; if (st.pri) m = 0;
        st.mira = (st.mira || 0) + (m - (st.mira || 0)) * ex(3.5); }
      const mr = st.mira;
      X(q.pel, st.inc * .45 + pa * .03 * onda(fi, .1, 2), 0, pa * .035 * onda(fi, .3) - ro * .25); p.pel.copy(J.pel); p.pel.x += fuera * .50; p.pel.y += st.alt - fuera * .52 + arco * .34; p.pel.z += st.ade; q.pel.premultiply(X(tm, .5 * arco, fuera * -1.3, 0));
      sig('tor', st.inc * .35 - pa * .02 * onda(fi, .2, 2) + resp, mr * .12, 0); sig('pec', st.inc * .22 + resp, mr * .22, 0); sig('cue', -st.inc * .38, mr * .30, 0); sig('cab', -st.inc * .46 + tr * .02 * onda(fi, .1, 2), mr * .36, ro * .4);
      if (cb) { cb.objeto.updateMatrixWorld(true); mm.copy(as.matrixWorld).invert(); }
      for (let l = 0; l < 2; l++) {
        const L = l ? 'D' : 'I', s = l ? -1 : 1, H = 'hom' + L, Q = 'cad' + L; p[H].copy(loc[H]).applyQuaternion(q.pec).add(p.pec); p[Q].copy(loc[Q]).applyQuaternion(q.pel).add(p.pel);
        const h = metas[l].copy(J['man' + L]); h.y += .015 + ga * .015 + si * .05; h.z += .03 + ga * mez(.06, .16, k) - si * .10 + (M ? ga * .03 * onda(fi, .56) + pa * .012 * onda(fi, .2, 2) : 0); if (fuera > .01) h.lerp(e.set(l ? .10 : .02, .10, l ? -.18 : .28), Math.min(1, fuera * 2.2)); if (l && st.pn > .001) h.lerp(e.set(-.24 + Math.sin(st.t * 5.5) * .07, 1.12, .12), st.pn); /* el juez levanta el pañuelo */
        dos(H, 'cod' + L, 'man' + L, h, e.set(.62 * s, -.75, -.55)); q['man' + L].copy(q['cod' + L]);
        const t2 = pies[l].copy(J['tob' + L]); t2.z += si * .10; if (cb) { f.set(...m3(.268 * s, -.198, -.18)).sub(cb.motor.J['est' + L]).applyMatrix4(cb.huesos['est' + L].matrixWorld).applyMatrix4(mm); t2.set(f.x + .012 * s, f.y + .108, f.z - .085); }
        if (l && mo < 1) { t2.x = mez(.62, t2.x, suave(.45, 1, st.mon)); t2.y = mez(-1.35, t2.y, suave(.1, .55, st.mon)) + Math.sin(Math.PI * lim((st.mon - .25) / .75, 0, 1)) * .95; t2.z = mez(-.1, t2.z, mo) - arco * .80; }
        dos(Q, 'rod' + L, 'tob' + L, t2, e.set(.50 * s, .12 - (l ? arco : 0), .86)); X(q['tob' + L], -.12 + (tr * .05 + ga * .04) * onda(fi, .4), .20 * s, 0); q['pie' + L].copy(q['tob' + L]);
      }
      if (per) { // el mismo gesto llevado al cuerpo con texturas
        const Q = per.q, P = per.p; P.cadera.copy(p.pel); P.cadera.y += .025; for (let l = 0; l < 2; l++) { pies[l].y -= .022; if (mo < 1) continue; f.copy(per.r.loc[l ? 'musloD' : 'musloI']).applyQuaternion(q.pel).add(P.cadera); const hx = f.x - pies[l].x, hz = f.z - pies[l].z, my = Math.sqrt(Math.max(.1, .832 ** 2 - hx * hx - hz * hz)); P.cadera.y = Math.max(.085, Math.min(P.cadera.y, P.cadera.y - (f.y - pies[l].y - my))); } Q.cadera.copy(q.pel); per.fija('esp1'); Q.esp1.copy(q.tor); per.fija('esp2'); Q.esp2.copy(q.pec); per.fija('cuello'); Q.cuello.copy(q.cue); per.fija('cabeza'); Q.cabeza.copy(q.cab);
        for (let l = 0; l < 2; l++) { const L = l ? 'D' : 'I', s = l ? -1 : 1; per.fija('clav' + L); Q['clav' + L].copy(q.pec).multiply(X(tm, .05, -.10 * s, -.10 * s)); f.copy(metas[l]); f.x -= .012 * s; f.y -= .002; f.z += .06; per.brazo(L, s, f, e.set(.55 * s, -.75, -.60), st.mon < .6 ? .35 : .92); f.copy(pies[l]); per.pierna(L, f, e.set(.46 * s, .12 - (l ? arco : 0), .86), q['tob' + L]); } per.aplica();
      }
      for (const n of JN) { const pd = JH[n][0]; if (pd) B[n].quaternion.copy(qa.copy(q[pd]).invert()).multiply(q[n]); else { B[n].quaternion.copy(q[n]); B[n].position.copy(p[n]); } }
      objeto.updateMatrixWorld(true); if (pnl) pnl.orienta(cb ? cb.objeto : objeto); if (cb) cb.tiendeRiendas(); return api;
    },
    punto(n, v) { return n === 'cabeza' ? v.set(0, .09, .09).applyMatrix4((per ? per.h.cabeza : B.cab).matrixWorld) : B.manI.getWorldPosition(v); },
    liberar() { if (st.cab?.jinete === api) st.cab.jinete = null; objeto.removeFromParent(); if (vest) { vest.mats.forEach(m => m.dispose()); vest.geos.forEach(g => g.dispose()); } if (pnl) pnl.liberar(); ms.forEach(m => m.geometry.dispose()); if (per) { per.mats.forEach(m => m.dispose()); per.pan.geometry.dispose(); per.sk.dispose(); } mat.dispose(); esq.dispose(); } };
  return api;
}

// ===================== PÚBLICO =====================
const YS = (.8807 + .458) * E;
export const INFO = {
  alzada: 1.57, largo: 2.3, radio: .55, asiento: { x: 0, y: YS, z: .05 * E }, ojos: { x: 0, y: YS + .80, z: .10 },
  vel: { paso: 1.7, trote: 3.6, galope: 8, carrera: 14.5 }, acel: 3.2, frenada: 5.5, giroMax: v => lim(6.5 / Math.max(v, 1.2), .35, 2.2), salto: { vy: 3.4, velMin: 3.5 }, montar: 1.6, desmontar: 1.5, capas: NCAPAS, reducido: LENTO,
};
const fabrica = (piezas, tex, respaldo) => ({ crear: (o = {}) => hazCaballo(piezas, tex, o), crearJinete: (o = {}) => hazJinete(o), INFO, respaldo });
export function caballoRespaldo(THREE) { T = THREE; return fabrica(piezasRespaldo(), null, true); }
// Modelo con texturas; si algo falla se devuelve el de respaldo, que comparte esqueleto y animación
let _real = null;
export async function cargarCaballo(THREE, { GLTFLoader } = {}, onProgreso = () => { }) {
  T = THREE; if (_real) { onProgreso(1); return _real; }
  try {
    if (!_persona) var cuerpoH = new Promise((ok, mal) => new GLTFLoader().load(new URL('./assets/galguero.glb', import.meta.url).href, ok, undefined, mal)).then(g => { _persona = preparaPersona(g); }).catch(e => console.warn('caballo: jinete sencillo (' + (e?.message || e) + ')'));
    const gl = await new Promise((ok, mal) => new GLTFLoader().load(BASE + 'caballo.glb', ok, e => e.total && onProgreso(.9 * e.loaded / e.total), mal)), piezas = {}, mt = {};
    gl.scene.traverse(o => { if (o.isMesh) { piezas[o.name] = o.geometry; mt[o.name] = o.material; } }); for (const n of ['cuerpo', 'silla', 'manta', 'arnes', 'estribos']) if (!piezas[n]) throw new Error('falta ' + n);
    for (const n in piezas) ponPiel(piezas[n], MODO[n], n === 'cuerpo' ? 9 : 0);
    const de = m => { for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t) t.anisotropy = 8; return { map: m.map, normal: m.normalMap, orm: m.roughnessMap }; }, tc = de(mt.cuerpo);
    const tex = { cuerpo: tc, silla: de(mt.silla), arnes: de(mt.arnes), manta(color) { // la manta comparte lámina con el cuerpo: se queda el tejido y se tiñe
      const m = new T.MeshStandardMaterial({ color: col(color).multiplyScalar(SOLC), map: tc.map, normalMap: tc.normal, roughness: .95, side: T.DoubleSide }); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '{vec3 tm=texture2D(map,vMapUv).rgb;float l=dot(tm,vec3(.35,.5,.15))/.045;diffuseColor.rgb=mix(diffuseColor.rgb*clamp(l,.3,1.25),vec3(.26,.20,.12),smoothstep(2.2,4.,l));}'); }; m.customProgramCacheKey = () => 'manta'; return m; } };
    await cuerpoH; onProgreso(1); return _real = fabrica(piezas, tex, false);
  } catch (e) { console.warn('caballo: uso el de respaldo (' + (e?.message || e) + ')'); onProgreso(1); return caballoRespaldo(THREE); }
}
