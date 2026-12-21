// Galgos en la llanura · caballo.js — caballo de campo con montura, riendas y jinete.
// Módulo ES sin dependencias: recibe THREE (r160). API: ../NOTAS.md. Créditos: assets_caballo/CREDITOS.md
// Sin clips: en cada fotograma se calculan andadura, dorso, cuello y patas (cinemática inversa con los cascos anclados al
// suelo del mundo), así que el ritmo siempre coincide con la velocidad real.
import { R as MALLA } from './assets_caballo/respaldo.js';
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
function ponPiel(g, modo) { const [si, sw] = pesosPiel(g.attributes.position.array, modo); g.setAttribute('skinIndex', new T.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(sw, 4)); return g; }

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
    this.pg = 0; this.cuelloL = 0; this.miraL = 0; this.cola = [0, 1, 2, 3, 4].map(() => ({ a: 0, va: 0, l: 0, vl: 0 })); this.crin = V3(); this.crinV = V3(); this.ore = [0, 0]; this.P = null; this.antP = V3(); this.trans = 0; this.dy = 0; this.cabeceo = 0; this.accion = 'quieto'; this.tAcc = 0; this.hunde = 0; this.ini = true;
  }
  suelo(x, z) { if (!this.H) return z * Math.tan(this.pend); return this.H(this.qx + x * this.cy + z * this.sy, this.qz - x * this.sy + z * this.cy) - this.pos.y + this.alto0; }
  aMundo(m, o) { return o.set(this.qx + m.x * this.cy + m.z * this.sy, m.y + this.pos.y, this.qz - m.x * this.sy + m.z * this.cy); }
  aMarco(w, o) { const x = w.x - this.qx, z = w.z - this.qz; return o.set(x * this.cy - z * this.sy, w.y - this.pos.y, x * this.sy + z * this.cy); }

  actualizar(objeto, est, dt) {
    dt = lim(dt || 0, 0, .1); const p1 = objeto.position, e = objeto.quaternion, y1 = Math.atan2(2 * (e.x * e.z + e.w * e.y), 1 - 2 * (e.x * e.x + e.y * e.y));
    if (this.yaw === null || this.pos.distanceTo(p1) > 3 + (est.vel || 0) * dt * 4) { this.pos.copy(p1); this.yaw = y1; this.ini = true; this.extra.set(0, 0, 0); }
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
    const ws = this.w; for (let i = 0; i < 3; i++) ws[i] += ((i === g ? 1 : 0) - ws[i]) * (this.ini ? 1 : ex(0, 6)); const sw = ws[0] + ws[1] + ws[2], A = [ANDAR[0](Math.min(v, 2.8)), ANDAR[1](lim(v, 1, 6.2)), ANDAR[2](Math.max(v, 2.8))], P = this.P || (this.P = { alza: [0, 0], casco: [0, 0] });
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
    const cab = W(2) * P.cab * onda(fi, .6) + W(0) * .008 * onda(fi, .3, 2) - si * .13 + .05 * pas - lim(ac, -4, 5) * .009 * amp - this.aire * this.sube * .55, resp = Math.sin(t * (1.4 + this.amp * 2)) * .003;
    const rolE = -Math.atan(v * this.giro / G) * .62; this.rol += (lim(rolE, -.34, .34) - this.rol) * ex(0, 5); const vaiv = W(0) * .022 * onda(fi, .3) + W(1) * .008 * onda(fi, .2), rol = this.rol + vaiv;
    const peso = (1 - this.amp) * Math.sin(t * .23 + this.sem) * .012, dy = P.dy * this.amp + bob + resp - si * .075 - .035 * pas; this.bob = bobn; this.dy = dy;
    const q = this.q, p = this.p, eu = this.eu || (this.eu = new T.Euler()), X = (o, x, y = 0, z = 0) => o.setFromEuler(eu.set(x, y, z, 'ZYX')), tmp = this.tq || (this.tq = Q4()), hijo = (n, pa, x, y, z) => { q[n].copy(q[pa]).multiply(X(tmp, x, y, z)); p[n].copy(this.loc[n]).applyQuaternion(q[pa]).add(p[pa]); };
    X(q.cuerpo, cab - this.pend * .92, 0, rol); const hy = (this.suelo(0, zd) * -zt + this.suelo(0, zt) * zd) / (zd - zt), base = this.aire > .02 ? mez(hy, 0, this.aire) : hy;
    p.cuerpo.copy(this.J.cuerpo); p.cuerpo.y += dy; p.cuerpo.x += -Math.sin(this.rol) * p.cuerpo.y * .8 + peso + W(0) * .012 * onda(fi, .28); p.cuerpo.z += -Math.sin(-this.pend) * -.0 - si * .05; p.cuerpo.y = p.cuerpo.y * mez(1, Math.cos(this.pend), .5) + base;
    const flex = W(2) * P.pel * onda(fi, .97), curva = lim(this.giro * .12, -.2, .2);
    hijo('lomo', 'cuerpo', -flex * .45 - si * .10, -curva * .4, W(0) * .02 * onda(fi, .8)); hijo('pelvis', 'lomo', -flex * .55 - si * .14, -curva * .4, W(0) * .028 * onda(fi, .8) + (1 - this.amp) * Math.sin(t * .19 + this.sem) * .02);
    hijo('torax', 'cuerpo', -W(2) * .03 * onda(fi, .1), curva * .3, 0);
    // --- cuello: cabecea contra el dorso, se estira al galope y se dobla hacia la curva
    const nod = W(0) * P.nod * onda(fi, .2, 2) + W(1) * P.nod * onda(fi, .1, 2) + W(2) * P.nod * onda(fi, .56); this.cuelloL += (lim(this.giro * .3 + (est.mira || 0) * .6, -.75, .75) - this.cuelloL) * ex(0, 4); if (this.amp < .3) this.miraL += ((azar(Math.floor(t / 4.7) + this.sem) - .5) * (pas > .3 ? .15 : .9) - this.miraL) * ex(0, 1.3); else this.miraL *= 1 - ex(0, 3);
    const estira = W(2) * mez(.10, .30, suave(6, 15, v)), alza = -.10 * W(1) - si * .28 - .10 * W(2) * (1 - suave(6, 12, v)), cu = nod + estira + alza - cab * .75 + this.pend * .35 - this.aire * .05 + pas * 1.72 + (1 - this.amp) * (Math.sin(t * .31 + this.sem) * .035 + .02), l = this.cuelloL + this.miraL; this.cu = (this.cu ?? cu) + (cu - (this.cu ?? cu)) * ex(0, 22); const c = this.cu;
    hijo('cue1', 'torax', c * .42, l * .28, -rol * .4); hijo('cue2', 'cue1', c * .30, l * .28, -rol * .3); hijo('cue3', 'cue2', c * .20, l * .24, 0); hijo('cabeza', 'cue3', -c * (.55 - pas * .52) - nod * .3 + si * .22 + W(2) * .06 + pas * (.05 + .05 * Math.sin(t * 5.2)), l * .25, Math.sin(t * .7) * .015 * (1 - this.amp));
    // orejas: juegan de reposo, adelante al trote, algo atrás al galope
    for (let i = 0; i < 2; i++) { const k = Math.floor(t * .55 + i * .37), a = azar(k + i * 17 + this.sem), ob = this.amp > .5 ? mez(-.05, .55, suave(8, 15, v)) + (a > .75 ? .35 : 0) : a > .55 ? .55 : -.12; this.ore[i] += (ob - this.ore[i]) * ex(0, 9); const L = i ? 'D' : 'I', s = i ? -1 : 1; hijo('ore' + L, 'cabeza', -this.ore[i], this.ore[i] > .2 ? s * this.ore[i] * .9 : 0, 0); }
    // --- cola y crin: muelles que arrastran detrás del movimiento
    const lev = .10 + this.amp * (.10 + .75 * suave(2, 13, v)) * (1 + .12 * onda(fi, .3)) + this.aire * .3 + lim(-this.vy, -2, 2) * .15, aba = this.amp < .2 && azar(Math.floor(t / 3.1) + this.sem) > .55 ? Math.sin(t * 5.5) * .35 * suave(0, .5, frac(t / 3.1)) * suave(1, .6, frac(t / 3.1)) : 0; let pa = lev, pl = aba - this.giro * .30 - W(0) * .06 * onda(fi, .3);
    for (let i = 0; i < 5; i++) { const s = this.cola[i], k = 90 - i * 12, d = 9 - i * .8; s.va += ((pa - s.a) * k - s.va * d + (bobn - (this.bAnt || 0)) / h * .35 * i) * dt; s.vl += ((pl - s.l) * k - s.vl * d) * dt; if (this.ini) { s.a = pa; s.va = 0; } s.a = lim(s.a + s.va * dt, -.4, 1.7); s.l = lim(s.l + s.vl * dt, -.8, .8); pa = s.a * .96; pl = s.l * 1.06; } this.bAnt = bobn;
    X(q.col1, this.cola[0].a, 0, 0).premultiply(X(tmp, 0, 0, this.cola[0].l)); q.col1.premultiply(X(tmp, 0, 0, rol * .5)); p.col1.copy(this.loc.col1).applyQuaternion(q.pelvis).add(p.pelvis); for (let i = 2; i < 6; i++) { const s = this.cola[i - 1]; X(q['col' + i], s.a * (1 - .10 * (i - 1)), 0, s.l); p['col' + i].copy(this.loc['col' + i]).applyQuaternion(q['col' + (i - 1)]).add(p['col' + (i - 1)]); }
    const cv = this.crinV, cr = this.crin, tx = -this.giro * .05 * v * .3, ty = lim(-(this.dy - (this.dyA ?? this.dy)) / h, -1.5, 1.5) * .10, tz = -lim(v * .012, 0, .16); this.dyA = this.dy; cv.x += ((tx - cr.x) * 120 - cv.x * 9) * dt; cv.y += ((ty - cr.y) * 160 - cv.y * 9) * dt; cv.z += ((tz - cr.z) * 90 - cv.z * 9) * dt; cr.addScaledVector(cv, dt); cr.x = lim(cr.x, -.12, .12); cr.y = lim(cr.y, -.05, .14); cr.z = lim(cr.z, -.2, .1);
    // --- patas
    const Tap = f > 0 ? D / f : 0, Tv = f > 0 ? (1 - D) / f : .4, w = this.wv || (this.wv = V3()), fin = this.fv || (this.fv = V3()); let libre = -1; for (const c of this.patas) if (c.paso >= 0) libre = c.i;
    for (const c of this.patas) {
      const k = c.del ? 0 : 1; if (this.ini || !marcha && this.amp < .05) c.o = to[c.i]; else c.o = frac(c.o + lim(dAng((to[c.i] - c.o) * TAU) / TAU, -1.3 * dt * Math.max(1, f), 1.3 * dt * Math.max(1, f)));
      const s = frac(fi - c.o); c.s = s; const casaZ = c.casa.z + (c.del ? -.03 : -.02) * this.amp + si * (c.del ? .10 : .30), casaX = c.casa.x * mez(1, P.ancho, this.amp);
      const enApoyo = marcha ? s < D : c.paso < 0;
      if (this.ini) { c.pos.set(c.casa.x, 0, c.casa.z + (marcha ? P.L * (D / 2 - Math.min(s, D)) : 0)); c.pos.y = this.suelo(c.pos.x, c.pos.z); this.aMundo(c.pos, c.ancla); c.apoyo = true; c.h = 0; }
      if (this.aire > .35) { // salto: manos recogidas al subir, pies al bajar; al final las manos buscan el suelo
        const su = this.sube, ob = fin.set(casaX * .8, this.J[c.n[4]].y - c.hc, c.casa.z); if (c.del) { ob.z += mez(.38, .12, suave(-.2, .3, su)); ob.y = mez(.10, .58, suave(-.35, .1, su)); } else { ob.z += mez(.28, -.42, suave(-.25, .35, su)); ob.y = mez(.52, .16, suave(-.15, .35, su)); }
        c.pos.lerp(ob, ex(0, 14)); c.h += ((c.del ? mez(.1, 1.7, suave(-.35, .1, su)) : 1.1) - c.h) * ex(0, 12); c.hp = c.h * .8; c.rod = c.del ? mez(.1, 2, suave(-.3, .1, su)) : 0; c.apoyo = false; c.ini.copy(c.pos); c.u0 = 0; c.carga = 0; c.vuelo = true; this.pata(c, ex); continue;
      }
      if (c.vuelo) { c.vuelo = false; c.pos.y = this.suelo(c.pos.x, c.pos.z); this.aMundo(c.pos, c.ancla); c.apoyo = true; c.h *= .3; c.libre = .12; } if (c.libre > 0) c.libre -= dt;
      if (marcha) {
        c.paso = -1; if (enApoyo || c.libre > 0) { if (!c.apoyo) { c.apoyo = true; c.pos.y = this.suelo(c.pos.x, c.pos.z); this.aMundo(c.pos, c.ancla); } } else if (c.apoyo) { c.apoyo = false; c.ini.copy(c.pos); c.hi = c.h; c.s0 = s; }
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
        if (c.paso >= 0) { c.paso += dt / .42; const u = Math.min(1, c.paso); c.pos.x = mez(c.ini.x, fin.x, suave(0, 1, u)); c.pos.z = mez(c.ini.z, fin.z, suave(0, 1, u)); c.pos.y = this.suelo(c.pos.x, c.pos.z) + .07 * Math.sin(Math.PI * u) + (c.pasoY || 0) * (1 - suave(0, .8, u)); c.h = mez(c.h, .55 * Math.sin(Math.PI * u), .4); c.rod = .07 + .55 * Math.sin(Math.PI * u); c.apoyo = false; if (u >= 1) { c.paso = -1; c.apoyo = true; this.aMundo(c.pos, c.ancla); } }
        else { c.h += (0 - c.h) * ex(0, 10); c.rod = .07; } c.hp = c.h * .5; c.carga += (.35 - c.carga) * ex(0, 8);
      }
      this.pata(c, ex);
    }
    for (const L of ['I', 'D']) hijo('est' + L, 'cuerpo', this.monta ? -cab * .5 : lim(ac * .03 - cab * .8 + W(1) * .10 * onda(fi, .1, 2) + W(2) * .16 * onda(fi, .4), -.5, .5), 0, this.monta ? 0 : -rol * .8);
    this.ini = false;
  }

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
