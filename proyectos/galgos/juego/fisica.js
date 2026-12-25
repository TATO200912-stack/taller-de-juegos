// Galgos en la llanura · fisica.js — muñeco articulado (partículas con restricciones, «PBD») del galgo y de la liebre.
// Sin dependencias: recibe THREE solo para devolver cuaterniones. Lo usa animales.js para caídas, tropiezos, empujones y el cobro.
// Cuerpo: cajas rígidas de pecho, pelvis y cabeza (nubes de partículas atadas por distancias), columna y cuello en cadena
// con conos de giro, patas con bisagras de límites anatómicos (nada se dobla del revés) y suelo con rozamiento de Coulomb.
// La masa va repartida como en el animal: pecho y cuartos traseros pesados, cañas y pies ligeros.
// Unidades: metros, segundos; el sistema es el del mundo (de animales.js: dividido por la talla k).
const lim = (x, a, b) => x < a ? a : x > b ? b : x, G = 9.81, RAD = Math.PI / 180;
export const ROCE = { rastrojo: .82, barbecho: .66, siembra: .74, camino: .9, linde: .78, charco: .42 }; // rozamiento del cuerpo con cada suelo

// ---- pequeñas operaciones con vectores [x,y,z]
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = a => Math.sqrt(dot(a, a)), nor = a => { const l = len(a) || 1e-9; return [a[0] / l, a[1] / l, a[2] / l]; };
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// base ortonormal: z = dir exacta, x = lateral ortogonalizada, y = z × x (arriba)
function base(dir, lat) { const z = nor(dir); let x = sub(lat, z.map(v => v * dot(lat, z))); if (len(x) < 1e-6) x = Math.abs(z[0]) < .9 ? [1, 0, 0] : [0, 1, 0]; x = nor(x); return [x, cruz(z, x), z]; }
// lleva v (en la base de reposo B0) a la base actual B
const gira = (B, B0, v) => { const a = dot(v, B0[0]), b = dot(v, B0[1]), c = dot(v, B0[2]); return [B[0][0] * a + B[1][0] * b + B[2][0] * c, B[0][1] * a + B[1][1] * b + B[2][1] * c, B[0][2] * a + B[1][2] * b + B[2][2] * c]; };
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const qnor = q => { const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; };
// columnas de la matriz de giro del cuaternión [x,y,z,w]
const qmat = ([x, y, z, w]) => [[1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y)], [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)], [2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)]];
const angulo = (B, d) => Math.atan2(dot(d, B[2]), -dot(d, B[1])); // 0 = hacia abajo, + = hacia delante (en el plano de la base)
const envuelve = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

// ---- definición del muñeco a partir del esqueleto de reposo (J: nombre -> [x,y,z]; ex: puntos extra; dedo: largo del pie)
export function definirMuneco(J, ex, dedo, tipo) {
  const galgo = tipo === 'galgo', E = J.escI[1] / .64, P = [], id = {}, D = [], B = [], C = [], H = [];
  const pon = (n, p, m, r) => { id[n] = P.length; P.push({ n, p: p.slice(), m: m * (galgo ? 1 : .09), r: r * E }); };
  const Jn = n => J[n] || null, med = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  // tronco
  pon('tor1', J.tor1, 2.6, .060); pon('tor2', J.tor2, 2.4, .055); pon('escI', J.escI, 1.0, .035); pon('escD', J.escD, 1.0, .035);
  const est = [0, med(J.tor1, J.radI, galgo ? .84 : .75)[1], (J.tor1[2] + J.tor2[2]) / 2 + .02 * E]; pon('est', est, 2.2, galgo ? .042 : .04);
  pon('cuerpo', J.cuerpo, 3.0, .058); pon('lum1', J.lum1, 2.4, .052); pon('pelvis', J.pelvis, 2.6, .050); pon('femI', J.femI, 1.6, .045); pon('femD', J.femD, 1.6, .045); pon('cola1', J.cola1, .35, .022);
  // cuello y cabeza
  for (const n of ['cue1', 'cue2', 'cue3']) pon(n, J[n], n === 'cue1' ? .9 : .6, .034); pon('cabeza', J.cabeza, 1.0, .036); pon('nariz', ex.nariz, .35, .02); pon('oreja1I', J.oreja1I, .15, .016); pon('oreja1D', J.oreja1D, .15, .016);
  // patas
  for (const L of ['I', 'D']) {
    const toe = [J['ded' + L][0], .012 * E, J['ded' + L][2] + dedo], toeP = [J['dedp' + L][0], .012 * E, J['dedp' + L][2] + dedo];
    pon('hum' + L, J['hum' + L], 1.2, .040); pon('rad' + L, J['rad' + L], .7, .026); pon('car' + L, J['car' + L], .3, .018); pon('ded' + L, J['ded' + L], .15, .016); pon('pm' + L, toe, .1, .013);
    pon('tib' + L, J['tib' + L], 1.7, .036); pon('met' + L, J['met' + L], .6, .020); pon('dedp' + L, J['dedp' + L], .2, .016); pon('pp' + L, toeP, .1, .013);
  }
  // cola
  const cola = []; for (let i = 1; J['cola' + i]; i++) cola.push('cola' + i); for (let i = 1; i < cola.length; i++) pon(cola[i], J[cola[i]], .2, .016 - .0012 * i); pon('colaF', ex.cola, .15, .01); cola.push('colaF');
  // distancias: [a, b, mínimo, máximo] en fracción del largo de reposo
  const d = (a, b, lo = 1, hi = 1) => D.push([id[a], id[b], lo, hi]), todos = L => { for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) d(L[i], L[j]); };
  // pecho, pelvis y cabeza: sólidos rígidos por «ajuste de forma» (la mejor rotación de cada nube de puntos; nunca se dan la vuelta como un guante)
  const GRP = [['tor1', 'tor2', 'escI', 'escD', 'est'], ['pelvis', 'femI', 'femD', 'cola1'], ['cabeza', 'nariz', 'oreja1I', 'oreja1D']].map(L => L.map(n => id[n]));
  d('tor1', 'cuerpo'); d('cuerpo', 'lum1'); d('lum1', 'pelvis'); d('escI', 'femI', .94, 1.04); d('escD', 'femD', .94, 1.04); d('escI', 'femD', .95, 1.04); d('escD', 'femI', .95, 1.04); d('cuerpo', 'est', .92, 1.08); d('tor1', 'lum1', .86, 1.02);
  d('tor2', 'cue1'); d('cue1', 'cue2'); d('cue2', 'cue3'); d('cue3', 'cabeza'); 
  for (const L of ['I', 'D']) {
    d('esc' + L, 'hum' + L, .985, 1.01); d('hum' + L, 'tor2', .98, 1.02); d('hum' + L, 'est', .975, 1.025); d('hum' + L, 'tor1', .98, 1.02); /* el hombro casi no resbala sobre el pecho: con más holgura la piel del pecho y la axila se estiraba al primer golpe */ 
    d('hum' + L, 'rad' + L); d('rad' + L, 'car' + L); d('car' + L, 'ded' + L); d('ded' + L, 'pm' + L); d('car' + L, 'pm' + L);
    d('fem' + L, 'tib' + L); d('tib' + L, 'met' + L); d('met' + L, 'dedp' + L); d('dedp' + L, 'pp' + L); d('met' + L, 'pp' + L);
  }
  d('cola1', cola[1]); for (let i = 1; i < cola.length - 1; i++) d(cola[i], cola[i + 1]);
  // bisagras de las patas: [cintura 0 pecho / 1 pelvis, articulación, extremo, inicio del hueso padre (-1 = la cintura), menos, más (grados respecto al reposo), lateral máx]
  // lateral: s grados hacia fuera y «si» hacia dentro (si se omite, igual): la pata no se cruza bajo el pecho ni la barriga (eso plegaba la piel de la axila y la ijada)
  const bis = (g, a, b, pa, lo, hi, s, si = s) => { const izq = /I$/.test(a); B.push({ g, a: id[a], b: id[b], pa: pa ? id[pa] : -1, lo: lo * RAD, hi: hi * RAD, sLo: -Math.sin((izq ? si : s) * RAD), sHi: Math.sin((izq ? s : si) * RAD) }); };
  for (const L of ['I', 'D']) {
    bis(0, 'hum' + L, 'rad' + L, null, -60, 74, 26, 14); bis(0, 'rad' + L, 'car' + L, 'hum' + L, -36, 99, 10); bis(0, 'car' + L, 'ded' + L, 'rad' + L, -140, 32, 12);
    bis(1, 'fem' + L, 'tib' + L, null, -94, 56, 30, 10); bis(1, 'tib' + L, 'met' + L, 'fem' + L, -79, 56, 10); bis(1, 'met' + L, 'dedp' + L, 'tib' + L, -31, 106, 12);
  }
  // conos: el hueso a→b no se aparta más de «max» de donde lo llevaría su padre (cintura g o hueso pa0→pa1), con la lateral de la cintura gl
  const cono = (a, b, par, gl, max) => C.push({ a: id[a], b: id[b], g: typeof par === 'number' ? par : -1, p0: typeof par === 'number' ? -1 : id[par[0]], p1: typeof par === 'number' ? -1 : id[par[1]], gl, max: max * RAD });
  cono('tor1', 'cuerpo', 0, 0, 20); cono('cuerpo', 'lum1', ['tor1', 'cuerpo'], 0, 22); cono('lum1', 'pelvis', ['cuerpo', 'lum1'], 1, 22); cono('pelvis', 'cola1', ['lum1', 'pelvis'], 1, 24);
  /* cuello: unos 95° en total, no más (con 34° por vértebra la cabeza quedaba doblada hacia atrás en ángulos imposibles) */
  cono('tor2', 'cue1', 0, 0, 24); cono('cue1', 'cue2', ['tor2', 'cue1'], 0, 24); cono('cue2', 'cue3', ['cue1', 'cue2'], 0, 24); cono('cue3', 'cabeza', ['cue2', 'cue3'], 0, 26); cono('cabeza', 'nariz', ['cue3', 'cabeza'], 0, 30);
  cono('cola1', cola[1], 1, 1, 55); for (let i = 1; i < cola.length - 1; i++) cono(cola[i], cola[i + 1], [cola[i - 1], cola[i]], 1, 50);
  // choques de las patas con el tronco (no atraviesan el pecho ni la barriga)
  for (const L of ['I', 'D']) for (const p of ['rad', 'car', 'ded', 'pm', 'met', 'dedp', 'pp']) for (const t of ['tor1', 'est', 'cuerpo', 'lum1', 'pelvis']) H.push([id[p + L], id[t]]);
  // huesos: [nombre, partícula inicio, fin, cintura de la lateral]; grupos: [nombre, cintura]
  const S = [['cuerpo', 'lum1', 'tor1', 3], ['lum1', 'lum1', 'pelvis', 1], ['cue1', 'cue1', 'cue2', 0], ['cue2', 'cue2', 'cue3', 0], ['cue3', 'cue3', 'cabeza', 2]];
  for (const L of ['I', 'D']) S.push(['esc' + L, 'esc' + L, 'hum' + L, 0], ['hum' + L, 'hum' + L, 'rad' + L, 0], ['rad' + L, 'rad' + L, 'car' + L, 0], ['car' + L, 'car' + L, 'ded' + L, 0], ['ded' + L, 'ded' + L, 'pm' + L, 0], ['fem' + L, 'fem' + L, 'tib' + L, 1], ['tib' + L, 'tib' + L, 'met' + L, 1], ['met' + L, 'met' + L, 'dedp' + L, 1], ['dedp' + L, 'dedp' + L, 'pp' + L, 1]);
  for (let i = 0; i < cola.length - 1; i++) S.push([cola[i], cola[i], cola[i + 1], 1]);
  const GR = [['tor1', 0], ['tor2', 0], ['pelvis', 1], ['cabeza', 2]];
  return { P, id, D, B, C, H, GRP, S: S.map(s => [s[0], id[s[1]], id[s[2]], s[3]]), GR, E, galgo };
}

// ---- el muñeco
export class Muneco {
  constructor(THREE, def) {
    this.T = THREE; this.def = def; const n = def.P.length; this.n = n; this.E = def.E;
    this.x = new Float64Array(n * 3); this.o = new Float64Array(n * 3); this.w = new Float64Array(n); this.r = new Float64Array(n); this.rest = new Float64Array(n * 3); this.tgt = new Float64Array(n * 3); this.vg = new Float64Array(n); this.tc = new Float64Array(n); this.pen0 = new Float64Array(n); this.amort = (globalThis.GXP || {}).am || 1; this.topeQ = .2; // giro máximo de un sólido en cada ajuste (rad; ~3 ajustes por subpaso de 1/240 s)
    let M = 0; def.P.forEach((p, i) => { this.w[i] = 1 / p.m; this.r[i] = p.r; M += p.m; for (let k = 0; k < 3; k++) this.rest[i * 3 + k] = p.p[k]; }); this.M = M;
    this.L = def.D.map(([a, b]) => len(sub(this.pr(a), this.pr(b)))); this.D = def.D;
    this.grp = def.GRP.map(L => { let m = 0; const c = [0, 0, 0]; for (const i of L) { const k = 1 / this.w[i]; m += k; for (let j = 0; j < 3; j++) c[j] += this.rest[i * 3 + j] * k; } for (let j = 0; j < 3; j++) c[j] /= m; return { L, c0: c, x0: L.map(i => sub(this.pr(i), c)), q: [0, 0, 0, 1], R: [[1, 0, 0], [0, 1, 0], [0, 0, 1]] }; });
    this.enG = new Uint8Array(n); for (const L of def.GRP) for (const i of L) this.enG[i] = 1;
    this.B0 = [0, 1, 2].map(g => this.cintura(g, true)); this.B0[3] = this.cintura(3, true); // bases de reposo de pecho, pelvis y cabeza
    // reposo de bisagras y conos
    this.bis = def.B.map(b => { const B = this.B0[b.g], d = nor(sub(this.pr(b.b), this.pr(b.a))), dp = b.pa < 0 ? null : nor(sub(this.pr(b.a), this.pr(b.pa))), r0 = envuelve(angulo(B, d) - (dp ? angulo(B, dp) : 0)); return { ...b, lo: r0 + b.lo, hi: r0 + b.hi, L: len(sub(this.pr(b.b), this.pr(b.a))) }; });
    this.con = def.C.map(c => { const P0 = c.g >= 0 ? this.B0[c.g] : base(sub(this.pr(c.p1), this.pr(c.p0)), this.B0[c.gl][0]); return { ...c, v0: nor(sub(this.pr(c.b), this.pr(c.a))), P0 }; });
    // pecho, pelvis y cabeza siguen a su tramo de columna o cuello: [sólido, partícula de antes, partícula del sólido, máx. (rad)]
    const id = def.id; this.ali = [[1, id.lum1, id.pelvis, 26 * RAD], [0, id.cuerpo, id.tor1, 22 * RAD], [2, id.cue3, id.cabeza, def.galgo ? 38 * RAD : 34 * RAD]].map(([g, a, b, max]) => { const d0 = nor(sub(this.pr(b), this.pr(a))); return { g, a, b, max, Bs0: base(d0, this.B0[g][0]) }; });
    // el cuello entero no se dobla más de «max» respecto a su dirección de reposo en el pecho (la cabeza no queda del revés)
    this.cuF = def.galgo !== undefined ? [{ a: id.tor2, b: id.cabeza, L: ['cue1', 'cue2', 'cue3', 'cabeza', 'nariz', 'oreja1I', 'oreja1D'].map(k => id[k]), max: 58 * RAD }].map(c => ({ ...c, v0: nor(sub(this.pr(c.b), this.pr(c.a))) })) : [];
    this.hue = def.S.map(([nom, a, b, g]) => ({ nom, a, b, g, B0: base(sub(this.pr(b), this.pr(a)), [1, 0, 0]) }));
    this.ev = []; this.t = 0; this.k = 0; this.motor = 0; this.mu = .8; this.cont = new Uint8Array(n); this.tg = new Float64Array(n); this._m = new THREE.Matrix4(); this.q = {}; for (const h of this.hue) this.q[h.nom] = new THREE.Quaternion(); for (const [g] of def.GR) this.q[g] = new THREE.Quaternion();
  }
  pr(i) { return [this.rest[i * 3], this.rest[i * 3 + 1], this.rest[i * 3 + 2]]; }
  p(i) { return [this.x[i * 3], this.x[i * 3 + 1], this.x[i * 3 + 2]]; }
  // rotación de un grupo por ajuste de forma (método de Müller et al. 2016, con cuaternión: siempre una rotación propia)
  forma(rig = 1, tope = this.topeQ) {
    const x = this.x;
    for (const g of this.grp) {
      let m = 0; const c = [0, 0, 0]; for (const i of g.L) { const k = 1 / this.w[i]; m += k; for (let j = 0; j < 3; j++) c[j] += x[i * 3 + j] * k; } for (let j = 0; j < 3; j++) c[j] /= m;
      const A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; g.L.forEach((i, n) => { const k = 1 / this.w[i], p = [x[i * 3] - c[0], x[i * 3 + 1] - c[1], x[i * 3 + 2] - c[2]], r = g.x0[n]; for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) A[b][a] += k * p[a] * r[b]; }); // A[b] = columna b
      let q = g.q;
      for (let it = 0; it < 8; it++) {
        const R = qmat(q), om = [0, 0, 0]; let dn = 0; for (let b = 0; b < 3; b++) { const cr = cruz(R[b], A[b]); om[0] += cr[0]; om[1] += cr[1]; om[2] += cr[2]; dn += dot(R[b], A[b]); }
        const f = 1 / (Math.abs(dn) + 1e-9); om[0] *= f; om[1] *= f; om[2] *= f; const wv = len(om); if (wv < 1e-9) break; const s = Math.sin(wv / 2) / wv; q = qnor(qmul([om[0] * s, om[1] * s, om[2] * s, Math.cos(wv / 2)], q));
      }
      // un sólido de verdad no gira media vuelta en un subpaso: si el ajuste salta a la otra solución (la pelvis, una nube pequeña, se «volteaba»), se queda en el giro máximo
      if (tope < Math.PI) { const o_ = g.q, d_ = Math.abs(o_[0] * q[0] + o_[1] * q[1] + o_[2] * q[2] + o_[3] * q[3]), an = 2 * Math.acos(Math.min(1, d_)); if (an > tope) { const sg = o_[0] * q[0] + o_[1] * q[1] + o_[2] * q[2] + o_[3] * q[3] < 0 ? -1 : 1, t_ = tope / an, th = Math.acos(Math.min(1, d_)), s0 = Math.sin((1 - t_) * th) / Math.sin(th), s1 = Math.sin(t_ * th) / Math.sin(th) * sg; q = qnor([o_[0] * s0 + q[0] * s1, o_[1] * s0 + q[1] * s1, o_[2] * s0 + q[2] * s1, o_[3] * s0 + q[3] * s1]); } }
      g.q = q; g.R = qmat(q); g.c = c;
      if (rig > 0) g.L.forEach((i, n) => { const r = g.x0[n], R = g.R, gx = c[0] + R[0][0] * r[0] + R[1][0] * r[1] + R[2][0] * r[2], gy = c[1] + R[0][1] * r[0] + R[1][1] * r[1] + R[2][1] * r[2], gz = c[2] + R[0][2] * r[0] + R[1][2] * r[1] + R[2][2] * r[2]; x[i * 3] += (gx - x[i * 3]) * rig; x[i * 3 + 1] += (gy - x[i * 3 + 1]) * rig; x[i * 3 + 2] += (gz - x[i * 3 + 2]) * rig; });
    }
  }
  // cuerpo inerte que se acomoda: lleva todo el cuerpo, poco a poco y sin darle impulso, a la postura animada de echado de costado (tgt),
  // girada solo sobre la vertical hasta el rumbo con el que ha caído y puesta del lado que tenga más cerca (la postura o su reflejo).
  // Así no se queda estirada, ni panza arriba, ni con el cuello doblado
  posa(f) {
    const x = this.x, o = this.o, T = this.tgt, id = this.def.id, n = this.n, P = this.def.P, L = this.troncoI || (this.troncoI = ['tor1', 'tor2', 'escI', 'escD', 'est', 'cuerpo', 'lum1', 'pelvis', 'femI', 'femD'].map(k => id[k]));
    const par = this.parI || (this.parI = P.map((p, i) => { const m = /^(.*)([ID])$/.exec(p.n); if (!m) return i; const q = id[m[1] + (m[2] === 'I' ? 'D' : 'I')]; return q === undefined ? i : q; }));
    const c = [0, 0, 0], ct = [0, 0, 0]; let m = 0; for (const i of L) { const k = 1 / this.w[i]; m += k; for (let j = 0; j < 3; j++) { c[j] += x[i * 3 + j] * k; ct[j] += T[i * 3 + j] * k; } } for (let j = 0; j < 3; j++) { c[j] /= m; ct[j] /= m; }
    const yaw = (A, i, k) => Math.atan2(A[i * 3] - A[k * 3], A[i * 3 + 2] - A[k * 3 + 2]), dy = yaw(x, id.tor1, id.pelvis) - yaw(T, id.tor1, id.pelvis), cs = Math.cos(dy), sn = Math.sin(dy);
    const yt = yaw(T, id.tor1, id.pelvis), lx = Math.cos(yt), lz = -Math.sin(yt); // normal del plano medio de la postura
    const meta = (i, espejo) => { const s_ = espejo ? par[i] : i; let rx = T[s_ * 3] - ct[0], ry = T[s_ * 3 + 1] - ct[1], rz = T[s_ * 3 + 2] - ct[2]; if (espejo) { const d = rx * lx + rz * lz; rx -= 2 * d * lx; rz -= 2 * d * lz; } return [c[0] + rx * cs + rz * sn, ct[1] + ry, c[2] - rx * sn + rz * cs]; };
    if (this.ladoPosa === undefined || this.ladoPosa === null) { let d0 = 0, d1 = 0; for (const i of L) for (const e of [0, 1]) { const g = meta(i, e), d = (g[0] - x[i * 3]) ** 2 + (g[1] - x[i * 3 + 1]) ** 2 + (g[2] - x[i * 3 + 2]) ** 2; if (e) d1 += d; else d0 += d; } this.ladoPosa = d1 < d0 ? 1 : 0; }
    let dd_ = 0; for (let i = 0; i < n; i++) { const g = meta(i, this.ladoPosa); dd_ += Math.hypot(g[0] - x[i * 3], g[1] - x[i * 3 + 1], g[2] - x[i * 3 + 2]) / n; for (let j = 0; j < 3; j++) { const d = (g[j] - x[i * 3 + j]) * f; x[i * 3 + j] += d; o[i * 3 + j] += d; } } this._dPosa = dd_; /* sin impulso: se acomoda, no rueda ni salta */
  }
  // torsión entre dos sólidos (pecho y pelvis, pecho y cabeza) alrededor del eje que los une: como mucho «max» radianes
  torsion(ga, gb, max) {
    const A = this.grp[ga], Bg = this.grp[gb], x = this.x; if (!A.c || !Bg.c) return; const ax = nor(sub(A.c, Bg.c)), la = this.cintura(ga)[0], lb = this.cintura(gb)[0];
    const pa = nor(sub(la, ax.map(v => v * dot(la, ax)))), pb = nor(sub(lb, ax.map(v => v * dot(lb, ax)))), th = Math.atan2(dot(cruz(pb, pa), ax), dot(pa, pb)); if (Math.abs(th) <= max) return;
    const ex = (Math.abs(th) - max) * Math.sign(th) * .35, giraG = (g, an) => { const c = Math.cos(an), s_ = Math.sin(an); for (const i of g.L) { const p = sub(this.p(i), g.c), k = dot(ax, p), cr = cruz(ax, p); for (let j = 0; j < 3; j++) { const nv = g.c[j] + p[j] * c + cr[j] * s_ + ax[j] * k * (1 - c), d = nv - x[i * 3 + j]; x[i * 3 + j] = nv; this.o[i * 3 + j] += d * this.amort; } } };
    giraG(A, -ex * .5); giraG(Bg, ex * .5); this.forma(0);
  }
  // el sólido (pelvis, pecho, cabeza) no se aparta más de «max» de la dirección de su tramo: sin esto la pelvis, que es una nube pequeña
  // arrastrada por los fémures, podía dar una vuelta de campana sobre el eje lateral al primer golpe (el cuerpo se veía «enredado»)
  alinea() {
    const x = this.x, o = this.o, q = this.amort; let toca = false;
    for (const A of this.ali) {
      const G_ = this.grp[A.g]; if (!G_.c) continue; const Bc = this.cintura(A.g), d = nor(sub(this.p(A.b), this.p(A.a))), ze = gira(base(d, Bc[0]), A.Bs0, this.B0[A.g][2]), z = Bc[2], cs = lim(dot(z, ze), -1, 1), an = Math.acos(cs); if (an <= A.max) continue;
      let ax = cruz(z, ze); const la = len(ax); if (la < 1e-6) ax = Bc[0]; else ax = [ax[0] / la, ax[1] / la, ax[2] / la];
      const ex = an - A.max, rot = (P, c, th) => { const cs_ = Math.cos(th), sn = Math.sin(th), k = dot(ax, P), cr = cruz(ax, P); return [c[0] + P[0] * cs_ + cr[0] * sn + ax[0] * k * (1 - cs_), c[1] + P[1] * cs_ + cr[1] * sn + ax[1] * k * (1 - cs_), c[2] + P[2] * cs_ + cr[2] * sn + ax[2] * k * (1 - cs_)]; };
      // el sólido gira hacia el tramo (el 65 %) y el tramo hacia el sólido (el resto), girando la partícula de antes sobre la del sólido
      for (const i of G_.L) { const nv = rot(sub(this.p(i), G_.c), G_.c, ex * .65); for (let k = 0; k < 3; k++) { const dd = nv[k] - x[i * 3 + k]; x[i * 3 + k] = nv[k]; o[i * 3 + k] += dd * q; } }
      const pb = this.p(A.b), nv = rot(sub(this.p(A.a), pb), pb, ex * .35), ja = A.a * 3; for (let k = 0; k < 3; k++) { const dd = nv[k] - x[ja + k]; x[ja + k] = nv[k]; o[ja + k] += dd * q; }
      toca = true;
    }
    for (const C of this.cuF) { // cuello: giro directo de toda la cadena sobre la cruz
      const B = this.cintura(0), A0 = this.p(C.a), d = nor(sub(this.p(C.b), A0)), e = gira(B, this.B0[0], C.v0), an = Math.acos(lim(dot(d, e), -1, 1)); if (an <= C.max) continue;
      let ax = cruz(d, e); const la = len(ax); if (la < 1e-6) continue; ax = [ax[0] / la, ax[1] / la, ax[2] / la]; const th = (an - C.max) * .6, cs_ = Math.cos(th), sn = Math.sin(th);
      for (const i of C.L) { const P = sub(this.p(i), A0), k = dot(ax, P), cr = cruz(ax, P); for (let j = 0; j < 3; j++) { const nv = A0[j] + P[j] * cs_ + cr[j] * sn + ax[j] * k * (1 - cs_), dd = nv - x[i * 3 + j]; x[i * 3 + j] = nv; o[i * 3 + j] += dd * q; } }
      toca = true;
    }
    if (toca) this.forma(0);
  }
  cintura(g, reposo) { const id = this.def.id, P = reposo ? i => this.pr(i) : i => this.p(i);
    if (!reposo && g < 3) { const R = this.grp[g].R, B = this.B0[g], rot = v => [R[0][0] * v[0] + R[1][0] * v[1] + R[2][0] * v[2], R[0][1] * v[0] + R[1][1] * v[1] + R[2][1] * v[2], R[0][2] * v[0] + R[1][2] * v[1] + R[2][2] * v[2]]; return [rot(B[0]), rot(B[1]), rot(B[2])]; }
    if (g === 0) return base(sub(P(id.tor2), P(id.tor1)), sub(P(id.escI), P(id.escD)));
    if (g === 1) return base(sub(P(id.pelvis), P(id.cola1)), sub(P(id.femI), P(id.femD)));
    if (g === 2) return base(sub(P(id.nariz), P(id.cabeza)), sub(P(id.oreja1I), P(id.oreja1D)));
    const a = this.cintura(0, reposo), b = this.cintura(1, reposo); return base(sub(P(id.tor1), P(id.lum1)), [a[0][0] + b[0][0], a[0][1] + b[0][1], a[0][2] + b[0][2]]);
  }
  // posiciones (y velocidad común) de arranque: pos(nombre) -> [x,y,z] del mundo
  empieza(pos, vel, vAnt) { for (let i = 0; i < this.n; i++) { const p = pos(i); for (let k = 0; k < 3; k++) { this.x[i * 3 + k] = p[k]; this.o[i * 3 + k] = p[k] - (vAnt ? vAnt(i)[k] : vel[k]) * (1 / 240); } } this.t = 0; this.ultG = -1; this.sgE = 0; this.ladoPosa = null; this.h = 1 / 240; this.ev.length = 0; this.tc.fill(0); for (const g of this.grp) g.q = [0, 0, 0, 1]; for (let i = 0; i < 4; i++) this.forma(0, 9); }
  impulso(i, v) { const h = this.h || 1 / 240; for (let k = 0; k < 3; k++) this.o[i * 3 + k] -= v[k] * h; }
  vel(i) { const h = this.h || 1 / 240; return [(this.x[i * 3] - this.o[i * 3]) / h, (this.x[i * 3 + 1] - this.o[i * 3 + 1]) / h, (this.x[i * 3 + 2] - this.o[i * 3 + 2]) / h]; }
  centro() { const c = [0, 0, 0], v = [0, 0, 0]; for (let i = 0; i < this.n; i++) { const m = 1 / this.w[i], u = this.vel(i); for (let k = 0; k < 3; k++) { c[k] += this.x[i * 3 + k] * m; v[k] += u[k] * m; } } for (let k = 0; k < 3; k++) { c[k] /= this.M; v[k] /= this.M; } return [c, v]; }
  // un fotograma: entorno = { H(x,z), mu, motor: 0.. (rigidez hacia tgt), tira: {x,z,vx,vz,k} correa suave del centro hacia la posición lógica, agita: 0..1 }
  paso(dt, ent) {
    dt = lim(dt, 0, .05); if (dt <= 0) return; const ns = Math.max(1, Math.ceil(dt * 240)), h = dt / ns, x = this.x, o = this.o, w = this.w, r = this.r, n = this.n, Hf = ent.H || (() => 0), mu = ent.mu || .8;
    const kM = ent.motor ? 1 - Math.exp(-ent.motor * h) : 0;
    for (let s = 0; s < ns; s++) {
      this.h = h; this.t += h;
      // correa: el centro del muñeco no se aleja demasiado de donde la carrera dice que está el perro
      if (ent.tira && ent.tira.k > 0) { const [c, v] = this.centro(), T = ent.tira, ax = (T.x - c[0]) * T.k * T.k - (v[0] - T.vx) * 2 * T.k * .7, az = (T.z - c[2]) * T.k * T.k - (v[2] - T.vz) * 2 * T.k * .7; for (let i = 0; i < n; i++) { o[i * 3] -= ax * h * h; o[i * 3 + 2] -= az * h * h; } }
      // integración de Verlet con algo de amortiguación del aire
      if (s === 0) { const [, vc] = this.centro(), sp = Math.hypot(vc[0], vc[1], vc[2]); this.amAire = sp < 1.2 ? .985 + .0135 * sp / 1.2 : .9985; if (ent.pin) this.amAire = Math.min(this.amAire, .993); if (ent.frena > 0) this.amAire *= Math.exp(-ent.frena * h); } /* frena: cuerpo inerte que se asienta (sin el temblor de restricciones que se contradicen) */ // quieto: se apaga el temblor
      for (let i = 0; i < n; i++) { const j = i * 3; for (let k = 0; k < 3; k++) { const v = (x[j + k] - o[j + k]) * this.amAire; o[j + k] = x[j + k]; x[j + k] += v + (k === 1 ? -G * h * h : 0); } }
      if (ent.rumbo && !((globalThis.GXP || {}).no || '').includes('rum')) this.rumbo(ent.rumbo, h);
      // agarrada: lo que no está sujeto va perdiendo su velocidad propia y toma la de la boca (sin tirones ni vuelos)
      if (ent.pinV && ent.amortPin > 0) { const V = ent.pinV, k = ent.amortPin; for (let i = 0; i < n; i++) { const j = i * 3; for (let q = 0; q < 3; q++) { const v = x[j + q] - o[j + q]; o[j + q] = x[j + q] - (v + (V[q] * h - v) * k); } } }
      // patas que se agitan (pataleo) al rodar
      if (ent.agita > 0) for (const L of ['I', 'D']) for (const nm of ['car', 'met', 'pm', 'pp']) { const i = this.def.id[nm + L], j = i * 3, f = ent.agita * 9 * h * h, t = this.t * (nm === 'car' || nm === 'pm' ? 13 : 11) + i; x[j + 1] += (Math.sin(t) - .6) * f * 1.2; x[j + 2] += Math.cos(t * 1.3) * f; }
      const xp = ent.sinRebote ? (this.xp || (this.xp = new Float64Array(n * 3))) : null; if (xp) xp.set(x); // lo predicho, antes de las restricciones
      const gy = this.gy || (this.gy = new Float64Array(n)); for (let i = 0; i < n; i++) gy[i] = Hf(x[i * 3], x[i * 3 + 2]) + r[i]; // altura del suelo bajo cada partícula, una vez por subpaso
      for (let it = 0; it < 3; it++) {
        // motores: suben el muñeco hacia la postura animada
        if (ent.pose > 0 && it === 0) this.posa(1 - Math.exp(-ent.pose * h));
        if (kM > 0 && it === 0) { const km = this.km; for (let i = 0; i < n; i++) { const j = i * 3, f = kM * (km ? km[i] : 1); for (let k = 0; k < 3; k++) x[j + k] += (this.tgt[j + k] - x[j + k]) * f; } }
        const NO_ = (globalThis.GXP || {}).no || ''; this.forma(); if (!NO_.includes('ali')) this.alinea(); if (!NO_.includes('tor')) { this.torsion(0, 1, .22); this.torsion(2, 0, .9); } this.distancias(); if (!NO_.includes('bis')) this.bisagras(); if (!NO_.includes('con')) this.conos(); if (!NO_.includes('cho')) this.choques();
        if (ent.pin) for (const P of ent.pin) { const j = P.i * 3, u = (s + 1) / ns; x[j] = P.x0 + (P.x - P.x0) * u; x[j + 1] = P.y0 + (P.y - P.y0) * u; x[j + 2] = P.z0 + (P.z - P.z0) * u; if (it === 2) { o[j] = x[j] - (P.x - P.x0) / ns; o[j + 1] = x[j + 1] - (P.y - P.y0) / ns; o[j + 2] = x[j + 2] - (P.z - P.z0) / ns; } } // agarrada: va donde va la boca
        for (let i = 0; i < n; i++) { const j = i * 3, g = gy[i]; if (x[j + 1] < g) { if (it === 0) this.pen0[i] = g - x[j + 1]; x[j + 1] = g; } else if (it === 0) this.pen0[i] = 0; }
      }
      // suelo: no se atraviesa nunca; rozamiento de Coulomb con lo que se ha hundido en este subpaso
      for (let i = 0; i < n; i++) {
        const j = i * 3, g = gy[i], pen = Math.max(g - x[j + 1], this.pen0[i]); if (pen <= 1e-7 && x[j + 1] > g + 1e-5) { this.cont[i] = 0; continue; } if (x[j + 1] < g) x[j + 1] = g;
        const vn = (o[j + 1] - (x[j + 1] - pen)) / h; const tx = x[j] - o[j], tz = x[j + 2] - o[j + 2], tl = Math.hypot(tx, tz), f = tl > 1e-9 ? Math.min(1, mu * (pen + Math.max(0, vn) * h * .6) / tl) : 0; x[j] -= tx * f; x[j + 2] -= tz * f;
        if (o[j + 1] < g - 1e-9 && vn < 0) o[j + 1] = x[j + 1]; // sin rebote
        // sucesos: golpe contra el suelo (fuerza = masa · velocidad) y arrastre del cuerpo
        this.tc[i] -= h; if (vn > 1.1 && this.tc[i] <= 0 && this.t - (this.ultG || -1) > .07) { this.tc[i] = .18; this.ultG = this.t; const m = 1 / w[i]; this.ev.push({ tipo: 'golpe', x: x[j], y: x[j + 1] - r[i], z: x[j + 2], fuerza: lim(m * vn / (this.def.galgo ? 9 : .8), .05, 1.5), pata: /^(car|ded|pm|met|dedp|pp|rad|tib)/.test(this.def.P[i].n) }); }
        else if (!this.cont[i] && tl / h > 3 && 1 / w[i] > (this.def.galgo ? 1 : .1) && this.tc[i] <= 0) { this.tc[i] = .09; this.ev.push({ tipo: 'arrastre', x: x[j], y: x[j + 1] - r[i], z: x[j + 2], fuerza: lim(tl / h / 12, .1, 1.3), vx: tx / h, vz: tz / h }); }
        this.cont[i] = 1;
      }
      // sin rebote: las restricciones (topes de las patas, sólidos, suelo) pueden parar el cuerpo pero no lanzarlo hacia arriba. Al caer el pecho
      // sobre las manos dobladas, la suma de correcciones se volvía velocidad y el perro salía despedido medio metro y daba la vuelta en el aire
      if (xp) { const ex = G * h * ent.sinRebote; for (let i = 0; i < n; i++) { const j = i * 3 + 1, vp = (xp[j] - o[j]) / h, vy = (x[j] - o[j]) / h, tope = Math.max(vp, 0) + ex; if (vy > tope) o[j] = x[j] - tope * h; } }
      const vt = 28 * h; for (let i = 0; i < n; i++) { const j = i * 3, dx = x[j] - o[j], dy = x[j + 1] - o[j + 1], dz = x[j + 2] - o[j + 2], v2 = dx * dx + dy * dy + dz * dz; if (v2 > vt * vt) { const k = vt / Math.sqrt(v2); o[j] = x[j] - dx * k; o[j + 1] = x[j + 1] - dy * k; o[j + 2] = x[j + 2] - dz * k; } }
      for (let i = 0; i < n * 3; i++) if (!isFinite(x[i])) { x[i] = o[i] = 0; this.roto = true; }
    }
  }
  // caída sin peonza ni voltereta: frena el giro del cuerpo alrededor de la vertical (ky) y del eje lateral (kp); deja libre el
  // giro sobre el propio espinazo (rodar de costado). Y si el espinazo se aparta del rumbo más de «max», lo vuelve poco a poco.
  rumbo(R, h) {
    const x = this.x, o = this.o, n = this.n, [c, v] = this.centro(), lat = [Math.cos(R.yaw), 0, -Math.sin(R.yaw)]; let Ly = 0, Iy = 0, Ll = 0, Il = 0;
    for (let i = 0; i < n; i++) { const j = i * 3, m = 1 / this.w[i], r = [x[j] - c[0], x[j + 1] - c[1], x[j + 2] - c[2]], u = [(x[j] - o[j]) / h - v[0], (x[j + 1] - o[j + 1]) / h - v[1], (x[j + 2] - o[j + 2]) / h - v[2]], L = cruz(r, u), rl = dot(r, lat);
      Ly += m * L[1]; Iy += m * (r[0] * r[0] + r[2] * r[2]); Ll += m * dot(L, lat); Il += m * (dot(r, r) - rl * rl); }
    const wy = Ly / (Iy || 1) * (1 - Math.exp(-(R.ky || 0) * h)), wl = Ll / (Il || 1) * (1 - Math.exp(-(R.kp || 0) * h)), W = [lat[0] * wl, wy, lat[2] * wl];
    if (R.kr && this.grp[0].R) { const up = this.cintura(0)[1]; if (up[1] < .25) { /* pasado el costado: el rodar se frena (queda de lado, no patas arriba) */ const f = [-lat[2], 0, lat[0]]; let Lf = 0, If = 0; for (let i = 0; i < n; i++) { const j = i * 3, m = 1 / this.w[i], r = [x[j] - c[0], x[j + 1] - c[1], x[j + 2] - c[2]], u = [(x[j] - o[j]) / h - v[0], (x[j + 1] - o[j + 1]) / h - v[1], (x[j + 2] - o[j + 2]) / h - v[2]], rf = dot(r, f); Lf += m * dot(cruz(r, u), f); If += m * (dot(r, r) - rf * rf); } const wf = Lf / (If || 1) * (1 - Math.exp(-R.kr * (.25 - up[1]) * 4 * h)); W[0] += f[0] * wf; W[2] += f[2] * wf; } }
    for (let i = 0; i < n; i++) { const j = i * 3, dv = cruz(W, [x[j] - c[0], x[j + 1] - c[1], x[j + 2] - c[2]]); o[j] += dv[0] * h; o[j + 1] += dv[1] * h; o[j + 2] += dv[2] * h; }
    if (R.ki > 0) { const f = 1 - Math.exp(-R.ki * h); for (let i = 0; i < n; i++) { const j = i * 3; for (let k = 0; k < 3; k++) { const u = (x[j + k] - o[j + k]) / h - v[k]; o[j + k] += u * f * h; } } } // el movimiento propio de las partes se apaga (lo que los topes meten de más no se acumula)
    const id = this.def.id, a = this.p(id.tor1), b = this.p(id.pelvis), ps = Math.atan2(a[0] - b[0], a[2] - b[2]), dev = envuelve(ps - R.yaw), ex = Math.abs(dev) - (R.max || .5);
    if (ex > 0 && Math.hypot(a[0] - b[0], a[2] - b[2]) > .3 * len(sub(a, b))) { const an = -Math.sign(dev) * ex * Math.min(1, 14 * h), cs = Math.cos(an), sn = Math.sin(an);
      for (let i = 0; i < n; i++) { const j = i * 3; for (const P of [x, o]) { const dx = P[j] - c[0], dz = P[j + 2] - c[2]; P[j] = c[0] + dx * cs + dz * sn; P[j + 2] = c[2] - dx * sn + dz * cs; } } }
  }
  // antes de levantarse: rueda sobre el espinazo hasta quedar echado sobre el pecho (un perro no se levanta desde boca arriba). Devuelve lo erguido (−1..1)
  endereza(w) { // w: rapidez del giro (rad/s); con 0 solo mide
    const x = this.x, o = this.o, n = this.n, id = this.def.id, h = this.h || 1 / 240; this.forma(0); const up = this.cintura(0)[1], up1 = this.cintura(1)[1], u = (up[1] + up1[1]) / 2; if (w <= 0 || u > .9) return u;
    const f = nor(sub(this.p(id.tor1), this.p(id.pelvis))), sl = dot(cruz([up[0] + up1[0], up[1] + up1[1], up[2] + up1[2]], [0, 1, 0]), f);
    /* el lado hacia el que rueda se elige una vez (el más cercano) y se mantiene: boca arriba el signo dudaba y rodaba a un lado y al otro sin acabar */
    /* rueda con velocidad, no moviendo posiciones: al girar las posiciones, las patas entraban en el suelo y el suelo, al sacarlas, lanzaba el cuerpo por el aire */
    const [c, v] = this.centro(); let L = 0, I = 0;
    for (let i = 0; i < n; i++) { const j = i * 3, m = 1 / this.w[i], r = [x[j] - c[0], x[j + 1] - c[1], x[j + 2] - c[2]], uu = [(x[j] - o[j]) / h - v[0], (x[j + 1] - o[j + 1]) / h - v[1], (x[j + 2] - o[j + 2]) / h - v[2]], rf = dot(r, f); L += m * dot(cruz(r, uu), f); I += m * (dot(r, r) - rf * rf); }
    const w0 = L / (I || 1); if (Math.abs(sl) > .25) this.sgE = Math.sign(sl); else if (!this.sgE || Math.abs(w0) > 1) this.sgE = Math.sign(w0) || this.sgE || 1; /* boca arriba: sigue hacia donde ya rodaba */
    const wd = this.sgE * Math.min(w, Math.acos(lim(u, -1, 1)) * 5 + .5), dw = (wd - w0) * .35, W = [f[0] * dw, f[1] * dw, f[2] * dw];
    for (let i = 0; i < n; i++) { const j = i * 3, dv = cruz(W, [x[j] - c[0], x[j + 1] - c[1], x[j + 2] - c[2]]); o[j] -= dv[0] * h; o[j + 1] -= dv[1] * h; o[j + 2] -= dv[2] * h; }
    return u;
  }

  // giro directo (de posición) sobre el espinazo, hacia el lado que eligió endereza(): para un cuerpo inerte que no consigue rodar solo
  rueda(a) {
    const x = this.x, o = this.o, id = this.def.id; if (!this.sgE) return; const f = nor(sub(this.p(id.tor1), this.p(id.pelvis))), [c] = this.centro(), an = this.sgE * a, cs = Math.cos(an), sn = Math.sin(an);
    for (let i = 0; i < this.n; i++) for (const P of [x, o]) { const j = i * 3, p = [P[j] - c[0], P[j + 1] - c[1], P[j + 2] - c[2]], k = dot(f, p), cr = cruz(f, p); for (let q = 0; q < 3; q++) P[j + q] = c[q] + p[q] * cs + cr[q] * sn + f[q] * k * (1 - cs); }
  }
  distancias() {
    const x = this.x, w = this.w, D = this.D, L = this.L;
    for (let c = 0; c < D.length; c++) {
      const [a, b, lo, hi] = D[c], ja = a * 3, jb = b * 3, dx = x[jb] - x[ja], dy = x[jb + 1] - x[ja + 1], dz = x[jb + 2] - x[ja + 2], l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-9, l0 = L[c], m = l < l0 * lo ? l0 * lo : l > l0 * hi ? l0 * hi : l; if (m === l) continue;
      const k = (l - m) / l / (w[a] + w[b]); x[ja] += dx * k * w[a]; x[ja + 1] += dy * k * w[a]; x[ja + 2] += dz * k * w[a]; x[jb] -= dx * k * w[b]; x[jb + 1] -= dy * k * w[b]; x[jb + 2] -= dz * k * w[b];
    }
  }
  mueve(a, b, nuevo, rig = .5) { // lleva b hacia «nuevo» girando sobre a, repartido por masas, con paso limitado (nada salta)
    const x = this.x, w = this.w, ja = a * 3, jb = b * 3, d = [nuevo[0] - x[jb], nuevo[1] - x[jb + 1], nuevo[2] - x[jb + 2]], s = w[a] + w[b], ka = w[a] / s, kb = w[b] / s, l = len(d), tope = .012 * this.E; let f = rig; if (l * f > tope) f = tope / l; d[0] *= f; d[1] *= f; d[2] *= f;
    const o = this.o, q = this.amort; for (let k = 0; k < 3; k++) { x[jb + k] += d[k] * kb; x[ja + k] -= d[k] * ka; o[jb + k] += d[k] * kb * q; o[ja + k] -= d[k] * ka * q; } // parte del arreglo no se vuelve velocidad: los topes frenan sin dar latigazos
  }
  bisagras() {
    const Bc = [this.cintura(0), this.cintura(1)];
    for (const b of this.bis) {
      const B = Bc[b.g], A = this.p(b.a), d = sub(this.p(b.b), A), l = len(d) || 1e-9, u = [d[0] / l, d[1] / l, d[2] / l], ap = b.pa < 0 ? 0 : angulo(B, nor(sub(A, this.p(b.pa))));
      let rel = envuelve(angulo(B, u) - ap), s = dot(u, B[0]); const sp = b.pa < 0 ? 0 : dot(nor(sub(A, this.p(b.pa))), B[0]), r2 = rel >= b.lo && rel <= b.hi ? rel : Math.abs(envuelve(rel - b.lo)) < Math.abs(envuelve(rel - b.hi)) ? b.lo : b.hi, s2 = lim(s, sp + b.sLo, sp + b.sHi); if (r2 === rel && s2 === s) continue;
      const an = ap + r2, c = Math.sqrt(Math.max(0, 1 - s2 * s2)), nd = [0, 1, 2].map(k => B[2][k] * Math.sin(an) * c - B[1][k] * Math.cos(an) * c + B[0][k] * s2);
      this.mueve(b.a, b.b, [A[0] + nd[0] * l, A[1] + nd[1] * l, A[2] + nd[2] * l]);
    }
  }
  conos() {
    const Bc = [this.cintura(0), this.cintura(1), this.cintura(2)];
    for (const c of this.con) {
      const A = this.p(c.a), d = sub(this.p(c.b), A), l = len(d) || 1e-9, u = [d[0] / l, d[1] / l, d[2] / l];
      const Bp = c.g >= 0 ? Bc[c.g] : base(sub(this.p(c.p1), this.p(c.p0)), Bc[c.gl][0]), e = gira(Bp, c.P0, c.v0), cs = lim(dot(u, e), -1, 1), a = Math.acos(cs); if (a <= c.max) continue;
      // gira u hacia e hasta quedar en el borde del cono
      const t = (a - c.max) / a, m = nor([u[0] + (e[0] - u[0]) * t, u[1] + (e[1] - u[1]) * t, u[2] + (e[2] - u[2]) * t]); this.mueve(c.a, c.b, [A[0] + m[0] * l, A[1] + m[1] * l, A[2] + m[2] * l]);
    }
  }
  // patas contra el tronco: la corrección no se convierte en velocidad (si no, al caer el pecho sobre las manos dobladas el cuerpo salía rebotado hacia arriba)
  choques() { const x = this.x, o = this.o, w = this.w, r = this.r, q = this.amort; for (const [a, b] of this.def.H) { const ja = a * 3, jb = b * 3, dx = x[ja] - x[jb], dy = x[ja + 1] - x[jb + 1], dz = x[ja + 2] - x[jb + 2], d2 = dx * dx + dy * dy + dz * dz, rr = r[a] + r[b]; if (d2 >= rr * rr || d2 < 1e-12) continue; const d = Math.sqrt(d2), k = (rr - d) / d / (w[a] + w[b]), ka = k * w[a], kb = k * w[b]; x[ja] += dx * ka; x[ja + 1] += dy * ka; x[ja + 2] += dz * ka; x[jb] -= dx * kb; x[jb + 1] -= dy * kb; x[jb + 2] -= dz * kb; o[ja] += dx * ka * q; o[ja + 1] += dy * ka * q; o[ja + 2] += dz * ka * q; o[jb] -= dx * kb * q; o[jb + 1] -= dy * kb * q; o[jb + 2] -= dz * kb * q; } }
  // empuje contra otro muñeco (galgos que se cierran): esferas del tronco de los dos
  static separa(A, B) { const T = ['tor1', 'est', 'cuerpo', 'lum1', 'pelvis', 'femI', 'femD', 'escI', 'escD']; let f = 0; for (const na of T) for (const nb of T) { const a = A.def.id[na], b = B.def.id[nb], ja = a * 3, jb = b * 3, dx = A.x[ja] - B.x[jb], dy = A.x[ja + 1] - B.x[jb + 1], dz = A.x[ja + 2] - B.x[jb + 2], d2 = dx * dx + dy * dy + dz * dz, rr = A.r[a] + B.r[b] + .01; if (d2 >= rr * rr || d2 < 1e-12) continue; const d = Math.sqrt(d2), k = (rr - d) / d / (A.w[a] + B.w[b]); f = Math.max(f, rr - d); A.x[ja] += dx * k * A.w[a]; A.x[ja + 1] += dy * k * A.w[a]; A.x[ja + 2] += dz * k * A.w[a]; B.x[jb] -= dx * k * B.w[b]; B.x[jb + 1] -= dy * k * B.w[b]; B.x[jb + 2] -= dz * k * B.w[b]; } return f; }
  // giros de los huesos en el sistema que da «aSist» (del mundo a ese sistema, solo direcciones)
  huesos(aSist) {
    this.forma(0); const T = this.T, m = this._m, Bc = [0, 1, 2, 3].map(g => this.cintura(g).map(aSist)), B0 = this.B0;
    const pon = (q, B, R) => { // R: base de reposo; q = B · Rᵀ
      const e = (i, j) => B[0][i] * R[0][j] + B[1][i] * R[1][j] + B[2][i] * R[2][j]; m.set(e(0, 0), e(0, 1), e(0, 2), 0, e(1, 0), e(1, 1), e(1, 2), 0, e(2, 0), e(2, 1), e(2, 2), 0, 0, 0, 0, 1); q.setFromRotationMatrix(m); };
    for (const h of this.hue) { const B = base(aSist(sub(this.p(h.b), this.p(h.a))), Bc[h.g][0]); pon(this.q[h.nom], B, h.B0); }
    for (const [g, c] of this.def.GR) pon(this.q[g], Bc[c], this.B0[c]);
    return this.q;
  }
}
