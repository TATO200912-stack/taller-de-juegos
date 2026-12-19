// Maquetas impresas en 3D del taller. Módulo ES sin dependencias: recibe THREE (0.160).
// crearMaqueta(THREE,{id,proyecto,rol,color}) -> THREE.Group dentro de 1x1x1, base en y=0.

const POR_ID = {
  graficos: 'venado', modelos3d: 'jabali', vegetacion: 'encina', sala: 'impresora', maquetas: 'perro',
  mundo: 'barrio', integracion: 'engranajes', barrio2: 'nave', misiones: 'pergamino', misiones2: 'pergamino',
  tienda: 'tienda', sonido: 'altavoz', movil: 'movil', interfaz: 'cuadro', modelos: 'furgoneta',
  portal: 'casa', director: 'bombilla'
};
const POR_PALABRA = [
  [/impresora|taller 3d|\bsala\b/, 'impresora'], [/jabal/, 'jabali'], [/venad|ciervo|corzo|cuerna/, 'venado'],
  [/perr|rehala|animal|fauna/, 'perro'], [/encina|arbol|veget|bosque|planta|terreno|natural/, 'encina'],
  [/furgo|coche|vehic|conduc|transporte/, 'furgoneta'], [/farola|ilumina|alumbr/, 'farola'],
  [/\bnaves?\b|industri|fabrica|almacen/, 'nave'], [/tienda|compra|econom|dinero|mejoras/, 'tienda'],
  [/sonid|audio|music|\bvoz\b|\bvoces\b/, 'altavoz'], [/movil|tactil|android|telefon/, 'movil'],
  [/mision|histori|guion|texto|dialog|encargo/, 'pergamino'], [/electri|interfaz|cuadro|\bhud\b|menu|\bui\b/, 'cuadro'],
  [/barrio|calle|ciudad|mundo|mapa|escenario/, 'barrio'], [/\bcasas?\b|portal|vivienda|edific|\bweb\b/, 'casa'],
  [/integra|motor|fisic|codigo|program|servidor|multijug|\bred\b|prueba|rendim/, 'engranajes'],
  [/direc|\bidea|disen|coordin|\bplan\b/, 'bombilla'], [/grafic|visual|shader|render/, 'venado']
];
export const CATALOGO = ['venado', 'jabali', 'perro', 'encina', 'casa', 'barrio', 'cuadro', 'bombilla', 'furgoneta',
  'farola', 'nave', 'tienda', 'altavoz', 'movil', 'engranajes', 'pergamino', 'impresora', 'generica'];

const limpia = s => String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export function elegir({ id, proyecto, rol } = {}) {
  const i = limpia(id);
  if (Object.prototype.hasOwnProperty.call(POR_ID, i)) return POR_ID[i];
  for (const t of [i.replace(/[-_]/g, ' '), limpia(rol)]) for (const [re, n] of POR_PALABRA) if (t && re.test(t)) return n;
  if (!i) return 'generica';
  let h = 2166136261;
  for (const c of i + '|' + limpia(proyecto)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const libres = ['generica', 'farola', 'engranajes', 'generica', 'casa', 'bombilla'];
  return libres[h % libres.length];
}

const B = 0, C = 1, O = 2; // tonos: base, claro, oscuro
const PI = Math.PI;
const azar = s => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// ---------- utillaje de modelado ----------
class Obra {
  constructor(T) { this.T = T; this.p = [[], [], []]; this.n = [[], [], []]; this.pila = [new T.Matrix4()]; }
  // Ejecuta f con un desplazamiento/giro/escala aplicado a todo lo que añada
  en(x, y, z, ry, f, esc = 1, rx = 0, rz = 0) {
    const T = this.T, m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(esc, esc, esc));
    this.pila.push(this.pila[this.pila.length - 1].clone().multiply(m)); f(); this.pila.pop();
  }
  pon(g, t = B, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) {
    const T = this.T, e = Array.isArray(s) ? s : [s, s, s];
    const m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(...e));
    m.premultiply(this.pila[this.pila.length - 1]);
    const nm = new T.Matrix3().getNormalMatrix(m), v = new T.Vector3();
    const P = g.attributes.position, N = g.attributes.normal, ix = g.index, c = ix ? ix.count : P.count;
    for (let i = 0; i < c; i++) {
      const k = ix ? ix.getX(i) : i;
      v.fromBufferAttribute(P, k).applyMatrix4(m); this.p[t].push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, k).applyMatrix3(nm).normalize(); this.n[t].push(v.x, v.y, v.z);
    }
    g.dispose(); return this;
  }
  caja(w, h, d, x, y, z, t = B, rx = 0, ry = 0, rz = 0) { return this.pon(new this.T.BoxGeometry(w, h, d), t, x, y, z, rx, ry, rz); }
  // Caja de cantos redondeados; (x,y,z) = centro
  bloque(w, h, d, x, y, z, t = B, r = 0.02, rx = 0, ry = 0, rz = 0) {
    const b = Math.min(r * 0.6, d * 0.3, w * 0.3, h * 0.3), fino = r < 0.013;
    const g = new this.T.ExtrudeGeometry(this.rr(w - 2 * b, h - 2 * b, Math.max(r - b, 0.001)), { depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: fino ? 1 : 2, curveSegments: fino ? 1 : 4 });
    g.translate(0, 0, -(d - 2 * b) / 2); return this.pon(g, t, x, y, z, rx, ry, rz);
  }
  rr(w, h, r) {
    const s = new this.T.Shape(), a = w / 2, b = h / 2; r = Math.min(r, a * 0.98, b * 0.98);
    s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.absarc(a - r, -b + r, r, -PI / 2, 0); s.lineTo(a, b - r); s.absarc(a - r, b - r, r, 0, PI / 2);
    s.lineTo(-a + r, b); s.absarc(-a + r, b - r, r, PI / 2, PI); s.lineTo(-a, -b + r); s.absarc(-a + r, -b + r, r, PI, PI * 1.5); return s;
  }
  cil(r1, r2, h, x, y, z, t = B, rx = 0, rz = 0, seg = 24) { return this.pon(new this.T.CylinderGeometry(r1, r2, h, seg), t, x, y, z, rx, 0, rz); }
  bola(r, x, y, z, t = B, s = 1, seg = 14) { return this.pon(new this.T.SphereGeometry(r, seg, Math.ceil(seg * 0.7)), t, x, y, z, 0, 0, 0, s); }
  ico(r, x, y, z, t = B, s = 1) { return this.pon(new this.T.IcosahedronGeometry(r, 1), t, x, y, z, 0, 0, 0, s); }
  torno(pts, x, y, z, t = B, seg = 36, rx = 0, rz = 0) { return this.pon(new this.T.LatheGeometry(pts.map(q => new this.T.Vector2(q[0], q[1])), seg), t, x, y, z, rx, 0, rz); }
  poli(pts) { const s = new this.T.Shape(); pts.forEach((q, i) => i ? s.lineTo(q[0], q[1]) : s.moveTo(q[0], q[1])); s.closePath(); return s; }
  extr(sh, d, x, y, z, t = B, bev = 0, rx = 0, ry = 0, rz = 0, cs = 10) {
    const g = new this.T.ExtrudeGeometry(sh, { depth: d - 2 * bev, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 2, curveSegments: cs });
    g.translate(0, 0, -(d - 2 * bev) / 2); return this.pon(g, t, x, y, z, rx, ry, rz);
  }
  toro(R, r, x, y, z, t = B, rx = 0, ry = 0, rz = 0, s = 1, seg = 32) { return this.pon(new this.T.TorusGeometry(R, r, 8, seg), t, x, y, z, rx, ry, rz, s); }
  // Tubo que se afina de r0 a r1 siguiendo una curva suave
  tubo(pts, r0, r1, t = B, tub = 16, rad = 8) {
    const T = this.T, c = new T.CatmullRomCurve3(pts.map(q => new T.Vector3(...q)));
    const g = new T.TubeGeometry(c, tub, 1, rad), P = g.attributes.position, v = new T.Vector3(), q = new T.Vector3();
    for (let i = 0; i <= tub; i++) {
      c.getPointAt(i / tub, q); const r = r0 + (r1 - r0) * Math.pow(i / tub, 1.15);
      for (let j = 0; j <= rad; j++) { const k = i * (rad + 1) + j; v.fromBufferAttribute(P, k).sub(q).multiplyScalar(r).add(q); P.setXYZ(k, v.x, v.y, v.z); }
    }
    this.pon(g, t);
    for (const [i, r] of [[0, r0], [pts.length - 1, r1]]) this.bola(r, ...pts[i], t, 1, rad);
    return this;
  }
  // Malla orgánica: fusión suave de cápsulas (campo de distancias + «surface nets»)
  // prims: [puntoA, puntoB, radioA, radioB, suavizado, {sz: estrechamiento en z, resta}]
  organico(prims, h, t = B, ruido = null, ky = 1.5) {
    const H = [h, h * ky, h]; // celdas más altas que anchas: menos triángulos sin perder patas finas
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    const L = prims.map(q => {
      const a = q[0], b = q[1], ra = q[2], rb = q[3], k = q[4] || 0.05, o = q[5] || {};
      if (!o.resta) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], a[i] - ra, b[i] - rb); hi[i] = Math.max(hi[i], a[i] + ra, b[i] + rb); }
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      return { a, d, l: d[0] * d[0] + d[1] * d[1] + d[2] * d[2] || 1e-9, ra, dr: rb - ra, k, sz: o.sz || 1, resta: !!o.resta };
    });
    const f = (x, y, z) => {
      let r = 1e3;
      for (let i = 0; i < L.length; i++) {
        const p = L[i], X = x - p.a[0], Y = y - p.a[1], Z = z - p.a[2];
        let u = (X * p.d[0] + Y * p.d[1] + Z * p.d[2]) / p.l; u = u < 0 ? 0 : u > 1 ? 1 : u;
        const ex = X - p.d[0] * u, ey = Y - p.d[1] * u, ez = (Z - p.d[2] * u) * p.sz;
        const d = Math.sqrt(ex * ex + ey * ey + ez * ez) - p.ra - p.dr * u;
        if (p.resta) { const m = Math.max(p.k - Math.abs(r + d), 0) / p.k; r = Math.max(r, -d) + m * m * p.k * 0.25; }
        else { const m = Math.max(p.k - Math.abs(r - d), 0) / p.k; r = Math.min(r, d) - m * m * p.k * 0.25; }
      }
      return ruido ? r + ruido(x, y, z) : r;
    };
    const n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / H[i]) + 6), o = lo.map((v, i) => v - 2.5 * H[i]);
    const [nx, ny, nz] = n, id = (i, j, k) => i + nx * (j + ny * k), val = new Float32Array(nx * ny * nz), vi = new Int32Array(nx * ny * nz).fill(-1);
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) val[id(i, j, k)] = f(o[0] + i * h, o[1] + j * H[1], o[2] + k * h);
    const P = [], N = [], I = [], E = [], w = new Float32Array(8);
    for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) E.push([a, a | b]);
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      let neg = 0;
      for (let c = 0; c < 8; c++) { w[c] = val[id(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]; if (w[c] < 0) neg++; }
      if (!neg || neg === 8) continue;
      let x = 0, y = 0, z = 0, m = 0;
      for (const [a, b] of E) if ((w[a] < 0) !== (w[b] < 0)) {
        const u = w[a] / (w[a] - w[b]); m++;
        x += (a & 1) + u * ((b & 1) - (a & 1)); y += (a >> 1 & 1) + u * ((b >> 1 & 1) - (a >> 1 & 1)); z += (a >> 2) + u * ((b >> 2) - (a >> 2));
      }
      x = o[0] + (i + x / m) * h; y = o[1] + (j + y / m) * H[1]; z = o[2] + (k + z / m) * h;
      const e = h * 0.35, gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e);
      const l = Math.hypot(gx, gy, gz) || 1; vi[id(i, j, k)] = P.length / 3; P.push(x, y, z); N.push(gx / l, gy / l, gz / l);
    }
    const quad = (a, b, c, d, inv) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; inv ? I.push(a, c, b, a, d, c) : I.push(a, b, c, a, c, d); };
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const s = val[id(i, j, k)] < 0;
      if (s !== val[id(i + 1, j, k)] < 0) quad(vi[id(i, j - 1, k - 1)], vi[id(i, j, k - 1)], vi[id(i, j, k)], vi[id(i, j - 1, k)], !s);
      if (s !== val[id(i, j + 1, k)] < 0) quad(vi[id(i - 1, j, k - 1)], vi[id(i - 1, j, k)], vi[id(i, j, k)], vi[id(i, j, k - 1)], !s);
      if (s !== val[id(i, j, k + 1)] < 0) quad(vi[id(i - 1, j - 1, k)], vi[id(i, j - 1, k)], vi[id(i, j, k)], vi[id(i - 1, j, k)], !s);
    }
    return this.pon(this.malla(P, I, N), t);
  }
  malla(P, I, N) {
    const T = this.T, g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I);
    if (N) g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); else g.computeVertexNormals(); return g;
  }
  letras(txt, px, x, y, z, t = C, d = 0.02) {
    const F = { T: '111 010 010 010 010', I: '1 1 1 1 1', E: '111 100 110 100 111', N: '1001 1101 1011 1001 1001', D: '110 101 101 101 110', A: '010 101 111 101 101', M: '10001 11011 10101 10001 10001', S: '011 100 010 001 110', O: '111 101 101 101 111' };
    const fil = [...txt].map(c => F[c].split(' '));
    let X = x - (fil.reduce((s, f) => s + f[0].length + 1, 0) - 1) * px / 2;
    for (const f of fil) {
      f.forEach((r, j) => { for (const m of r.matchAll(/1+/g)) this.caja(px * m[0].length, px * 1.01, d, X + (m.index + m[0].length / 2) * px, y + (2 - j) * px, z, t); });
      X += (f[0].length + 1) * px;
    }
  }
  // Ajusta la pieza a 1x1x1, añade la peana y devuelve los datos de malla por tono
  fin({ redonda = false, margen = 0.05, peana = 0.035 } = {}) {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (const a of this.p) for (let i = 0; i < a.length; i++) { const c = i % 3; if (a[i] < lo[c]) lo[c] = a[i]; if (a[i] > hi[c]) hi[c] = a[i]; }
    const w = hi[0] - lo[0], h = hi[1] - lo[1], d = hi[2] - lo[2], cx = (lo[0] + hi[0]) / 2, cz = (lo[2] + hi[2]) / 2;
    const util = 0.985 - 2 * margen, e = Math.min(util / w, util / d, (0.995 - peana) / h), hun = 0.003, b = 0.01;
    for (const a of this.p) for (let i = 0; i < a.length; i += 3) { a[i] = (a[i] - cx) * e; a[i + 1] = (a[i + 1] - lo[1]) * e + peana - hun; a[i + 2] = (a[i + 2] - cz) * e; }
    if (redonda) { const R = Math.min(0.492, Math.max(w, d) * e / 2 + margen); this.torno([[0, 0], [R - 0.004, 0], [R, 0.004], [R, peana - b], [R - b * 0.3, peana - b * 0.3], [R - b, peana], [0, peana]], 0, 0, 0, O, 64); }
    else {
      const W = Math.min(0.985, w * e + 2 * margen), D = Math.min(0.985, d * e + 2 * margen);
      const g = new this.T.ExtrudeGeometry(this.rr(W - 2 * b, D - 2 * b, 0.05), { depth: peana - b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: 8 });
      const P = g.attributes.position; for (let i = 0; i < P.count; i++) if (P.getZ(i) < 0) P.setZ(i, 0);
      this.pon(g, O, 0, 0, 0, -PI / 2);
    }
    let alto = 0; for (const a of this.p) for (let i = 1; i < a.length; i += 3) if (a[i] > alto) alto = a[i];
    return { p: this.p, n: this.n, alto };
  }
}

// ---------- detalles compartidos ----------
// tejado a dos aguas con tejas; cumbrera en x
function tejado(o, w, d, h, y, t = B, n = 14, vuelo = 0.05) {
  const a = Math.atan2(h, d / 2), L = Math.hypot(h, d / 2) + vuelo, W = w + 2 * vuelo;
  for (const s of [1, -1]) o.en(0, y + h, 0, s > 0 ? 0 : PI, () => o.en(0, 0.012, 0, 0, () => {
    o.caja(W, 0.022, L, 0, 0, L / 2, t);
    for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) o.pon(new o.T.CylinderGeometry(W / n * 0.36, W / n * 0.45, L / 3 + 0.012, 8, 1, false, -PI / 2, PI), t, -W / 2 + (i + 0.5) * W / n, 0.013 + (2 - j) * 0.002, (j + 0.5) * L / 3, -PI / 2);
  }, 1, a));
  o.cil(0.02, 0.02, W + 0.01, 0, y + h + 0.026, 0, t, 0, PI / 2, 10);
}
function ventana(o, w, h, x, y, z, flor = false) {
  const g = 0.014;
  o.caja(w, h, 0.012, x, y, z + 0.004, O);
  o.caja(w + 2 * g, g, 0.03, x, y + h / 2 + g / 2, z + 0.008, C); o.caja(w + 3 * g, g * 1.2, 0.045, x, y - h / 2 - g / 2, z + 0.014, C);
  for (const s of [-1, 1]) o.caja(g, h, 0.03, x + s * (w / 2 + g / 2), y, z + 0.008, C);
  o.caja(g * 0.7, h, 0.022, x, y, z + 0.006, C); o.caja(w, g * 0.7, 0.022, x, y + h * 0.12, z + 0.006, C);
  if (flor) { o.bloque(w, 0.03, 0.035, x, y - h / 2 + 0.008, z + 0.035, O, 0.008); for (let i = 0; i < 5; i++) o.bola(0.017, x - w / 2 + (i + 0.5) * w / 5, y - h / 2 + 0.03, z + 0.035, B, 1, 7); }
}
// jarrón de gajos en espiral, macizo
function jarron(o, x, y, z, R, H, t, na = 48, nv = 12, gajos = 6) {
  const P = [], I = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i < na; i++) { const v = j / nv, a = i / na * 2 * PI, r = R * (0.62 + 0.38 * Math.sin(v * 2.9 + 0.25)) * (1 + 0.13 * Math.cos(gajos * a + v * 4)); P.push(Math.cos(a) * r, v * H, Math.sin(a) * r); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < na; i++) { const a = j * na + i, b = j * na + (i + 1) % na, c = a + na, d = b + na; I.push(a, c, b, b, c, d); }
  const f = nv * na * 3, tapa = []; for (let i = 0; i < na; i++) tapa.push([P[f + i * 3], -P[f + i * 3 + 2]]);
  o.pon(o.malla(P, I), t, x, y, z); o.pon(new o.T.ShapeGeometry(o.poli(tapa)), t, x, y + H, z, -PI / 2);
}

// ---------- piezas (x = largo, y = arriba, z = frente) ----------
const PIEZAS = {
  venado(o) {
    const q = [];
    q.push([[0.27, 0.8, 0], [0, 0.79, 0], 0.2, 0.18, 0.12, { sz: 1.22 }], [[0, 0.79, 0], [-0.34, 0.84, 0], 0.18, 0.17, 0.12, { sz: 1.15 }],
      [[0.33, 0.9, 0], [0.53, 1.2, 0], 0.16, 0.095, 0.1, { sz: 1.3 }], [[0.36, 0.78, 0], [0.56, 1.1, 0], 0.11, 0.07, 0.08, { sz: 1.2 }],
      [[0.57, 1.28, 0], [0.66, 1.25, 0], 0.085, 0.072, 0.06, { sz: 1.1 }], [[0.66, 1.25, 0], [0.84, 1.16, 0], 0.062, 0.04, 0.05],
      [[-0.48, 0.92, 0], [-0.55, 0.8, 0], 0.035, 0.022, 0.04]);
    const pata = (s, dx, dh) => {
      const z = 0.1 * s;
      q.push([[0.28, 0.76, z], [0.24 + dx * 0.3, 0.55, z], 0.11, 0.06, 0.08, { sz: 1.3 }], [[0.24 + dx * 0.3, 0.55, z], [0.27 + dx, 0.32, z], 0.055, 0.036, 0.04],
        [[0.27 + dx, 0.32, z], [0.25 + dx * 1.2, 0.08, z], 0.034, 0.026, 0.03], [[0.25 + dx * 1.2, 0.08, z], [0.28 + dx * 1.2, 0.04, z], 0.028, 0.032, 0.03]);
      q.push([[-0.34, 0.82, z * 0.8], [-0.27 + dh * 0.4, 0.58, z], 0.15, 0.085, 0.09, { sz: 1.35 }], [[-0.27 + dh * 0.4, 0.58, z], [-0.44 + dh, 0.37, z], 0.075, 0.038, 0.04],
        [[-0.44 + dh, 0.37, z], [-0.4 + dh * 1.1, 0.08, z], 0.036, 0.027, 0.03], [[-0.4 + dh * 1.1, 0.08, z], [-0.37 + dh * 1.1, 0.04, z], 0.029, 0.033, 0.03]);
      for (const x of [0.29 + dx * 1.2, -0.36 + dh * 1.1]) o.cil(0.032, 0.044, 0.055, x, 0.0275, z, O, 0, 0, 12);
      q.push([[0.56, 1.34, 0.06 * s], [0.49, 1.39, 0.2 * s], 0.026, 0.036, 0.03], [[0.49, 1.39, 0.2 * s], [0.46, 1.4, 0.25 * s], 0.034, 0.008, 0.02]);
      o.bola(0.016, 0.69, 1.285, 0.06 * s, O);
      // cuerna
      const A = (p, a, b) => o.tubo(p.map(v => [v[0], v[1], v[2] * s]), a, b, C, 12, 7);
      A([[0.6, 1.33, 0.04], [0.52, 1.47, 0.15], [0.44, 1.63, 0.27], [0.46, 1.81, 0.33], [0.54, 1.97, 0.28]], 0.032, 0.013);
      A([[0.59, 1.36, 0.06], [0.71, 1.4, 0.11], [0.79, 1.53, 0.13]], 0.022, 0.007);
      A([[0.54, 1.44, 0.12], [0.67, 1.5, 0.19], [0.73, 1.62, 0.2]], 0.02, 0.007);
      A([[0.445, 1.63, 0.265], [0.57, 1.67, 0.33], [0.63, 1.78, 0.33]], 0.02, 0.007);
      A([[0.46, 1.81, 0.33], [0.39, 1.9, 0.38], [0.37, 2.0, 0.38]], 0.018, 0.007);
      A([[0.48, 1.86, 0.32], [0.57, 1.89, 0.38], [0.63, 1.97, 0.38]], 0.017, 0.007);
    };
    pata(1, 0.07, -0.05); pata(-1, -0.05, 0.08);
    o.bola(0.026, 0.872, 1.162, 0, O, [0.8, 0.9, 1.2]);
    o.organico(q, 0.0232); return { margen: 0.04 };
  },
  jabali(o) {
    const q = [];
    q.push([[0.2, 0.66, 0], [-0.05, 0.6, 0], 0.27, 0.25, 0.12, { sz: 1.3 }], [[-0.05, 0.6, 0], [-0.42, 0.56, 0], 0.25, 0.2, 0.12, { sz: 1.22 }],
      [[0.3, 0.66, 0], [0.52, 0.55, 0], 0.24, 0.175, 0.1, { sz: 1.25 }], [[0.52, 0.55, 0], [0.7, 0.42, 0], 0.16, 0.1, 0.08, { sz: 1.2 }],
      [[0.7, 0.42, 0], [0.92, 0.32, 0], 0.085, 0.062, 0.06], [[0.6, 0.36, 0], [0.84, 0.275, 0], 0.07, 0.036, 0.04]);
    const pata = (s, dx, dh) => {
      const z = 0.135 * s;
      q.push([[0.25, 0.52, z], [0.22 + dx * 0.5, 0.32, z], 0.13, 0.075, 0.08, { sz: 1.2 }], [[0.22 + dx * 0.5, 0.32, z], [0.24 + dx, 0.17, z], 0.065, 0.044, 0.04], [[0.24 + dx, 0.17, z], [0.23 + dx, 0.06, z], 0.042, 0.037, 0.03]);
      q.push([[-0.4, 0.54, z * 0.9], [-0.35 + dh * 0.5, 0.35, z], 0.17, 0.095, 0.09, { sz: 1.25 }], [[-0.35 + dh * 0.5, 0.35, z], [-0.47 + dh, 0.21, z], 0.08, 0.046, 0.04], [[-0.47 + dh, 0.21, z], [-0.44 + dh, 0.06, z], 0.043, 0.037, 0.03]);
      for (const x of [0.25 + dx, -0.42 + dh]) for (const e of [-1, 1]) o.cil(0.018, 0.028, 0.06, x, 0.03, z + e * 0.02, O, 0, 0, 10);
      q.push([[0.46, 0.72, 0.1 * s], [0.43, 0.85, 0.16 * s], 0.05, 0.034, 0.04], [[0.43, 0.85, 0.16 * s], [0.44, 0.92, 0.18 * s], 0.03, 0.008, 0.02]);
      o.bola(0.018, 0.655, 0.53, 0.098 * s, O);
      o.tubo([[0.8, 0.31, 0.05 * s], [0.835, 0.33, 0.1 * s], [0.825, 0.4, 0.125 * s], [0.78, 0.455, 0.125 * s]], 0.022, 0.005, C, 10, 7);
      o.bola(0.013, 0.985, 0.335, 0.022 * s, O);
    };
    pata(1, 0.08, -0.05); pata(-1, -0.05, 0.07);
    o.organico(q, 0.0235);
    o.cil(0.068, 0.072, 0.035, 0.965, 0.325, 0, C, 0, -PI / 2 - 0.15, 20);
    // crin erizada del lomo
    const r = azar(7), lomo = [[0.5, 0.715], [0.38, 0.87], [0.22, 0.925], [0.02, 0.865], [-0.2, 0.81], [-0.42, 0.755], [-0.54, 0.7]];
    const c = new o.T.CatmullRomCurve3(lomo.map(p => new o.T.Vector3(p[0], p[1], 0)));
    for (let i = 0; i < 64; i++) { const u = i / 63, p = c.getPointAt(u), h = (0.12 + 0.05 * r()) * (0.55 + 0.75 * Math.sin(PI * Math.min(1, u * 1.1 + 0.12))); o.pon(new o.T.ConeGeometry(0.02, h, 5), O, p.x - 0.02, p.y + h * 0.27 - 0.005, (r() - 0.5) * 0.045, 0, 0, 0.55 + r() * 0.25); }
    o.tubo([[-0.6, 0.62, 0], [-0.68, 0.55, 0.01], [-0.69, 0.44, 0.03], [-0.67, 0.38, 0.02]], 0.022, 0.012, B, 10, 7); o.bola(0.024, -0.668, 0.365, 0.02, O, [0.8, 1.5, 0.8], 8);
    return { margen: 0.04 };
  },
  perro(o) {
    const q = [];
    q.push([[0.24, 0.66, 0], [0, 0.68, 0], 0.18, 0.15, 0.1, { sz: 1.2 }], [[0, 0.68, 0], [-0.32, 0.72, 0], 0.145, 0.125, 0.1, { sz: 1.12 }],
      [[0.28, 0.76, 0], [0.44, 0.98, 0], 0.125, 0.092, 0.08, { sz: 1.1 }], [[0.47, 1.06, 0], [0.53, 1.05, 0], 0.105, 0.095, 0.06, { sz: 1.05 }],
      [[0.6, 1.02, 0], [0.75, 0.99, 0], 0.062, 0.05, 0.045], [[0.58, 0.965, 0], [0.72, 0.935, 0], 0.04, 0.028, 0.02]);
    const pata = (s, dx, dh) => {
      const z = 0.1 * s;
      q.push([[0.25, 0.64, z], [0.2 + dx * 0.3, 0.42, z], 0.105, 0.056, 0.07, { sz: 1.25 }], [[0.2 + dx * 0.3, 0.42, z], [0.24 + dx, 0.2, z], 0.052, 0.04, 0.04], [[0.24 + dx, 0.2, z], [0.24 + dx, 0.05, z], 0.038, 0.037, 0.03], [[0.24 + dx, 0.035, z], [0.295 + dx, 0.03, z], 0.042, 0.037, 0.03]);
      q.push([[-0.32, 0.7, z * 0.85], [-0.24 + dh * 0.4, 0.46, z], 0.125, 0.07, 0.08, { sz: 1.3 }], [[-0.24 + dh * 0.4, 0.46, z], [-0.42 + dh, 0.26, z], 0.062, 0.037, 0.04], [[-0.42 + dh, 0.26, z], [-0.38 + dh, 0.05, z], 0.036, 0.035, 0.03], [[-0.38 + dh, 0.035, z], [-0.325 + dh, 0.03, z], 0.041, 0.037, 0.03]);
      o.bola(0.018, 0.612, 1.085, 0.06 * s, O);
      o.organico([[[0.43, 1.13, 0.085 * s], [0.43, 1.02, 0.135 * s], 0.032, 0.05, 0.04, { sz: 1.9 }], [[0.43, 1.02, 0.135 * s], [0.455, 0.9, 0.135 * s], 0.05, 0.024, 0.03, { sz: 1.9 }]], 0.017, O);
    };
    pata(1, 0.06, -0.06); pata(-1, -0.06, 0.08);
    q.push([[-0.41, 0.79, 0], [-0.53, 0.88, 0], 0.045, 0.034, 0.05], [[-0.53, 0.88, 0], [-0.59, 1.02, 0], 0.034, 0.026, 0.03], [[-0.59, 1.02, 0], [-0.55, 1.16, 0], 0.026, 0.013, 0.03]);
    o.organico(q, 0.0195);
    o.bola(0.033, 0.795, 1.012, 0, O, [0.8, 0.85, 1.1]);
    o.en(0.375, 0.895, 0, 0, () => o.torno([[0.07, -0.026], [0.119, -0.024], [0.122, 0], [0.114, 0.024], [0.07, 0.026]], 0, 0, 0, C, 32), 1, 0, -0.63);
    o.cil(0.033, 0.033, 0.016, 0.492, 0.802, 0, C, 0, PI / 2 + 0.35, 18);
    return { margen: 0.045 };
  },
  encina(o) {
    const r = azar(21), q = [];
    o.organico([[[0, 0, 0], [0.02, 0.3, 0], 0.115, 0.08, 0.05], [[0.02, 0.3, 0], [0, 0.45, 0], 0.085, 0.085, 0.05], [[0, 0.42, 0], [0.27, 0.68, 0.06], 0.065, 0.04, 0.05], [[0, 0.42, 0], [-0.26, 0.7, 0.05], 0.065, 0.04, 0.05], [[0, 0.44, 0], [0.02, 0.75, -0.18], 0.06, 0.04, 0.05], [[0, 0.44, 0], [0.04, 0.72, 0.2], 0.05, 0.035, 0.05],
      [[0.05, 0.05, 0.03], [0.21, 0, 0.1], 0.05, 0.03, 0.06], [[-0.05, 0.05, 0.03], [-0.2, 0, 0.11], 0.05, 0.03, 0.06], [[0.02, 0.05, -0.05], [0.07, 0, -0.2], 0.05, 0.03, 0.06], [[0, 0.05, 0.05], [0.03, 0, 0.2], 0.045, 0.028, 0.06], [[-0.04, 0.05, -0.04], [-0.17, 0, -0.12], 0.045, 0.03, 0.06]],
      0.022, O, (x, y, z) => y < 0.55 ? 0.006 * Math.sin(Math.atan2(z, x) * 11 + y * 9) : 0, 1.8);
    q.push([[-0.2, 0.83, 0], [0.2, 0.83, 0], 0.2, 0.2, 0.08]);
    for (let i = 0; i < 40; i++) { const a = i * 2.39996, u = i / 39, h = 0.72 + 0.36 * u, R = 0.46 * Math.sqrt(Math.max(0, 1 - Math.pow(u, 2.2))) + 0.03, rr = 0.115 + r() * 0.05, p = [Math.cos(a) * R, h + (r() - 0.5) * 0.07, Math.sin(a) * R * 0.86]; q.push([p, p, rr, rr, 0.025]); }
    o.organico(q, 0.0345, B, (x, y, z) => 0.011 * (Math.sin(x * 47 + y * 13) * Math.sin(y * 43 + z * 17) * Math.sin(z * 45 + x * 19) + 0.6 * Math.sin(x * 83) * Math.sin(y * 79 + 1) * Math.sin(z * 81 + 2)), 1);
    for (const [x, z, a] of [[0.3, 0.24, 0.5], [-0.3, 0.22, -0.8]]) o.en(x, -0.015, z, a, () => { o.bola(0.027, 0, 0, 0, C, [1, 1, 1.6], 10); o.bola(0.031, 0, 0, -0.022, O, [1, 1, 0.8], 10); });
    return { redonda: true, margen: 0.02 };
  },
  casa(o) {
    const w = 0.78, d = 0.56, h = 0.44, t = 0.24, z = d / 2;
    o.extr(o.poli([[-d / 2, 0], [d / 2, 0], [d / 2, h], [0, h + t], [-d / 2, h]]), w, 0, 0, 0, C, 0, 0, PI / 2);
    o.caja(w + 0.025, 0.06, d + 0.025, 0, 0.03, 0, B);
    tejado(o, w, d, t, h, B, 15, 0.06);
    const s = new o.T.Shape(); s.moveTo(-0.07, 0); s.lineTo(0.07, 0); s.lineTo(0.07, 0.22); s.absarc(0, 0.22, 0.07, 0, PI); s.closePath();
    o.extr(s, 0.03, -0.02, 0.03, z + 0.012, O, 0.004);
    o.toro(0.08, 0.012, -0.02, 0.25, z + 0.015, B, 0, 0, 0, 1, 24); for (const e of [-1, 1]) o.caja(0.022, 0.225, 0.03, -0.02 + e * 0.08, 0.14, z + 0.012, B);
    for (let i = 1; i < 4; i++) o.caja(0.006, 0.2, 0.006, -0.09 + i * 0.035, 0.14, z + 0.028, B); o.bola(0.01, 0.026, 0.15, z + 0.032, C, 1, 8);
    o.bloque(0.24, 0.035, 0.12, -0.02, 0.016, z + 0.06, B, 0.008); o.bloque(0.3, 0.018, 0.17, -0.02, 0.008, z + 0.08, O, 0.006);
    for (const x of [-0.265, 0.24]) ventana(o, 0.13, 0.15, x, 0.25, z, true);
    for (const e of [-1, 1]) o.en(0, 0, 0, e * PI / 2, () => { ventana(o, 0.12, 0.14, 0.12, 0.24, w / 2); ventana(o, 0.12, 0.14, -0.12, 0.24, w / 2); o.cil(0.045, 0.045, 0.02, 0, 0.5, w / 2, O, PI / 2, 0, 20); o.toro(0.047, 0.01, 0, 0.5, w / 2 + 0.008, B, 0, 0, 0, 1, 20); });
    o.en(0, 0, 0, PI, () => { for (const x of [-0.22, 0.02, 0.26]) ventana(o, 0.12, 0.14, x, 0.25, z); });
    o.bloque(0.1, 0.3, 0.1, 0.23, 0.68, -0.1, C, 0.008); o.bloque(0.13, 0.025, 0.13, 0.23, 0.83, -0.1, B, 0.006); for (const e of [-1, 1]) o.cil(0.02, 0.023, 0.05, 0.23 + e * 0.027, 0.86, -0.1, O, 0, 0, 12);
    for (const [x, zz, r] of [[-0.35, 0.36, 0.05], [-0.26, 0.37, 0.04], [0.2, 0.36, 0.045], [0.3, 0.37, 0.055]]) o.ico(r, x, r * 0.75, zz);
    return { margen: 0.03 };
  },
  barrio(o) { // una calle con dos aceras
    o.bloque(1.6, 0.03, 0.4, 0, 0.005, 0, O, 0.005);
    for (const s of [-1, 1]) o.bloque(1.6, 0.05, 0.62, 0, 0.015, s * 0.5, C, 0.008);
    for (let i = 0; i < 8; i++) o.caja(0.1, 0.008, 0.02, -0.7 + i * 0.2, 0.022, 0, C);
    for (let i = 0; i < 6; i++) o.caja(0.14, 0.008, 0.026, 0.06, 0.0225, -0.15 + i * 0.06, C);
    const casa = (x, w, h, tono, plana, n) => {
      const d = 0.4; o.en(x, 0.04, 0, 0, () => {
        o.caja(w, h, d, 0, h / 2, 0, tono); o.caja(w + 0.01, 0.05, d + 0.012, 0, 0.025, 0, O);
        if (plana) { o.caja(w + 0.03, 0.025, d + 0.03, 0, h, 0, O); o.caja(w * 0.35, 0.09, d * 0.4, 0.03, h + 0.05, -0.05, tono); o.cil(0.035, 0.035, 0.08, -w * 0.3, h + 0.06, 0.06, C, 0, 0, 12); }
        else { const t = 0.14; o.extr(o.poli([[-d / 2, 0], [d / 2, 0], [0, t]]), w, 0, h, 0, tono, 0, 0, PI / 2); tejado(o, w, d, t, h, tono === B ? O : B, 7, 0.025); o.caja(0.05, 0.14, 0.05, w * 0.25, h + 0.12, -0.08, C); }
        const pisos = Math.round((h - 0.1) / 0.17), otro = tono === B ? C : B;
        for (const cara of [0, PI]) o.en(0, 0, 0, cara, () => {
          for (let p = 0; p < pisos; p++) for (let i = 0; i < n; i++) {
            const X = (i - (n - 1) / 2) * w / n, Y = 0.13 + p * 0.17;
            if (!p && i === 0) { o.caja(0.075, 0.15, 0.02, X, 0.075, d / 2 + 0.004, otro); o.caja(0.1, 0.015, 0.06, X, 0.16, d / 2 + 0.02, otro); continue; }
            o.caja(0.07, 0.085, 0.014, X, Y, d / 2 + 0.002, O); o.caja(0.09, 0.014, 0.034, X, Y - 0.05, d / 2 + 0.008, otro); o.caja(0.01, 0.085, 0.02, X, Y, d / 2 + 0.002, otro);
          }
        });
      });
    };
    o.en(0, 0, -0.52, 0, () => { casa(-0.6, 0.36, 0.42, B, false, 3); casa(-0.2, 0.38, 0.78, C, true, 3); casa(0.2, 0.36, 0.56, B, false, 3); casa(0.6, 0.38, 0.68, C, false, 3); });
    o.en(0, 0, 0.52, PI, () => { casa(-0.58, 0.4, 0.26, C, false, 3); casa(0.16, 0.36, 0.26, B, false, 3); casa(0.6, 0.36, 0.26, C, false, 3); });
    for (const [x, z] of [[-0.4, -0.24], [0.4, -0.24], [0.21, 0.5], [0.21, 0.3]]) { o.cil(0.012, 0.016, 0.12, x, 0.1, z, O, 0, 0, 8); o.ico(0.065, x, 0.2, z, B, [1, 1.25, 1]); }
    const coche = (x, z, ry, t) => o.en(x, 0.02, z, ry, () => { o.bloque(0.2, 0.045, 0.09, 0, 0.045, 0, t, 0.015); o.extr(o.poli([[-0.07, 0], [0.055, 0], [0.025, 0.045], [-0.05, 0.045]]), 0.078, 0, 0.065, 0, t === B ? C : B, 0.006); for (const a of [-0.06, 0.06]) for (const s of [-1, 1]) o.cil(0.022, 0.022, 0.018, a, 0.022, s * 0.042, O, PI / 2, 0, 12); });
    coche(-0.35, 0.1, 0, B); coche(0.42, -0.1, PI, C);
    for (const x of [-0.05, 0.75]) { o.cil(0.008, 0.012, 0.3, x, 0.19, -0.22, O, 0, 0, 8); o.caja(0.016, 0.012, 0.1, x, 0.34, -0.18, O); o.bloque(0.03, 0.018, 0.05, x, 0.335, -0.13, C, 0.005); }
    return { margen: 0.015 };
  },
  cuadro(o) {
    const w = 0.66, h = 0.98, d = 0.2, g = 0.03;
    o.bloque(w, h, 0.04, 0, h / 2, -d / 2, C, 0.02);
    for (const s of [-1, 1]) { o.bloque(g, h, d, s * (w - g) / 2, h / 2, 0, B, 0.01); o.bloque(w, g, d, 0, h / 2 + s * (h - g) / 2, 0, B, 0.01); }
    for (let f = 0; f < 3; f++) {
      const y = 0.79 - f * 0.25, a = 0.085; o.caja(w - 0.07, 0.035, 0.02, 0, y, -0.06, O);
      let n = 6, x0 = -0.255;
      if (!f) { o.bloque(0.17, 0.17, 0.11, -0.2, y, -0.005, C, 0.012); o.bloque(0.12, 0.05, 0.03, -0.2, y + 0.01, 0.055, O, 0.01); o.cil(0.013, 0.013, 0.02, -0.14, y - 0.05, 0.055, O, PI / 2, 0, 12); x0 = -0.085; n = 4; }
      for (let i = 0; i < n; i++) {
        const x = x0 + a / 2 + i * a, on = !(f === 1 && i === 3);
        o.bloque(a * 0.93, 0.17, 0.085, x, y, -0.015, C, 0.008); o.bloque(a * 0.93, 0.085, 0.03, x, y, 0.035, B, 0.006);
        o.bloque(a * 0.5, 0.05, 0.035, x, y + (on ? 0.012 : -0.012), 0.062, O, 0.006, on ? -0.5 : 0.5); for (const s of [-1, 1]) o.cil(0.011, 0.011, 0.01, x, y + s * 0.067, 0.03, O, PI / 2, 0, 8);
      }
    }
    for (let i = 0; i < 6; i++) { const x = -0.2 + i * 0.08; o.tubo([[x, 0.2, -0.02], [x + 0.01, 0.14, 0.02], [x * 0.75, 0.09, 0], [x * 0.6, 0.03, -0.02]], 0.011, 0.011, i % 2 ? O : B, 8, 6); }
    // puerta abierta con el rayo
    o.en(w / 2, 0, d / 2, -0.68, () => {
      o.bloque(w, h, 0.03, w / 2, h / 2, 0, B, 0.02); for (const z of [0.018, -0.018]) o.bloque(w - 0.12, h - 0.12, 0.01, w / 2, h / 2, z, C, 0.02);
      const rayo = [[0.05, 0.2], [-0.11, -0.03], [-0.01, -0.03], [-0.05, -0.2], [0.11, 0.05], [0.015, 0.05]]; for (const s of [1, -1]) o.extr(o.poli(rayo), 0.03, w / 2, h / 2 + 0.02, 0.022 * s, O, 0.003);
      o.bloque(0.03, 0.12, 0.05, w - 0.05, h / 2, 0, O, 0.01);
    });
    for (const y of [0.2, 0.78]) o.cil(0.014, 0.014, 0.1, w / 2, y, d / 2, O, 0, 0, 12);
    return { margen: 0.04 };
  },
  bombilla(o) {
    o.torno([[0, 0], [0.2, 0], [0.215, 0.015], [0.215, 0.05], [0.19, 0.075], [0.13, 0.085], [0.118, 0.1], [0, 0.1]], 0, 0, 0, B, 48);
    o.torno([[0, 0.09], [0.1, 0.09], [0.112, 0.12], [0.112, 0.36], [0.135, 0.385], [0.14, 0.42], [0, 0.42]], 0, 0, 0, O, 32);
    const pts = []; for (let i = 0; i <= 72; i++) { const a = i / 72 * PI * 8; pts.push([Math.cos(a) * 0.112, 0.135 + i / 72 * 0.2, Math.sin(a) * 0.112]); } o.tubo(pts, 0.017, 0.017, O, 130, 6); // rosca
    const c = new o.T.SplineCurve([[0.128, 0.41], [0.135, 0.47], [0.175, 0.58], [0.255, 0.71], [0.31, 0.83], [0.325, 0.95], [0.295, 1.08], [0.22, 1.18], [0.115, 1.235], [0, 1.25]].map(p => new o.T.Vector2(...p)));
    const perfil = c.getPoints(40).map(p => [Math.max(0, p.x), p.y]); perfil[40] = [0, 1.25]; o.torno(perfil, 0, 0, 0, C, 56);
    // filamento en relieve, delante y detrás
    const R = y => { let k = 0; while (k < 39 && perfil[k + 1][1] < y) k++; const a = perfil[k], b = perfil[k + 1]; return a[0] + (b[0] - a[0]) * Math.min(1, Math.max(0, (y - a[1]) / (b[1] - a[1]))); };
    const pt = (x, y) => [x, y, Math.sqrt(Math.max(0.001, R(y) ** 2 - x * x)) + 0.002];
    for (const cara of [0, PI]) o.en(0, 0, 0, cara, () => o.tubo([[-0.05, 0.46], [-0.06, 0.6], [-0.11, 0.76], [-0.12, 0.88], [-0.06, 0.95], [-0.035, 0.86], [0, 0.8], [0.035, 0.86], [0.06, 0.95], [0.12, 0.88], [0.11, 0.76], [0.06, 0.6], [0.05, 0.46]].map(p => pt(...p)), 0.015, 0.015, O, 70, 8));
    return { redonda: true, margen: 0.05 };
  },
  furgoneta(o) {
    const T = o.T, s = new T.Shape(), R = 0.125, W = 0.52;
    s.moveTo(-0.72, 0.16); s.lineTo(-0.43 - R, 0.16); s.absarc(-0.43, 0.16, R, PI, 0, true); s.lineTo(0.45 - R, 0.16); s.absarc(0.45, 0.16, R, PI, 0, true); s.lineTo(0.71, 0.16);
    s.quadraticCurveTo(0.75, 0.17, 0.745, 0.27); s.quadraticCurveTo(0.74, 0.41, 0.69, 0.43); s.quadraticCurveTo(0.6, 0.46, 0.53, 0.485); s.lineTo(0.35, 0.72); s.quadraticCurveTo(0.31, 0.775, 0.22, 0.78);
    s.lineTo(-0.67, 0.78); s.quadraticCurveTo(-0.73, 0.775, -0.735, 0.71); s.lineTo(-0.745, 0.22); s.closePath();
    o.extr(s, W, 0, 0, 0, B, 0.03, 0, 0, 0, 12);
    o.bloque(1.36, 0.1, W - 0.1, 0, 0.2, 0, O, 0.01);
    for (const z of [1, -1]) {
      const Z = z * W / 2;
      for (const x of [-0.43, 0.45]) {
        o.torno([[0, -0.05], [0.07, -0.05], [0.105, -0.045], [0.112, -0.03], [0.112, 0.03], [0.105, 0.045], [0.075, 0.05], [0.07, 0.035], [0, 0.035]], x, 0.112, z * (W / 2 - 0.05), O, 28, z * PI / 2);
        o.torno([[0, 0.052], [0.03, 0.052], [0.035, 0.04], [0.066, 0.04], [0.068, 0.03]], x, 0.112, z * (W / 2 - 0.05), C, 20, z * PI / 2);
        for (let i = 0; i < 5; i++) o.en(x, 0.112, Z, 0, () => o.caja(0.016, 0.05, 0.016, 0, 0.04, -z * 0.006, C), 1, 0, i * PI * 0.4);
      }
      o.extr(o.poli([[0.12, 0.49], [0.475, 0.49], [0.325, 0.695], [0.12, 0.695]]), 0.02, 0, 0, Z, O, 0.004);
      for (const x of [0.085, -0.3]) o.caja(0.007, 0.5, 0.01, x, 0.47, Z, O); o.caja(0.8, 0.012, 0.014, -0.31, 0.6, Z, O);
      for (const x of [0.15, 0.03]) o.bloque(0.06, 0.018, 0.022, x, 0.42, Z, C, 0.005); o.bloque(0.62, 0.03, 0.018, 0.01, 0.2, Z, C, 0.006);
      o.bloque(0.04, 0.09, 0.05, 0.43, 0.54, Z + z * 0.045, O, 0.012);
      o.extr(o.poli([[0.05, 0.11], [-0.07, -0.02], [-0.01, -0.02], [-0.05, -0.11], [0.07, 0.03], [0.01, 0.03]]), 0.02, -0.51, 0.45, Z, C, 0.003);
      o.bloque(0.03, 0.075, 0.1, 0.728, 0.37, z * 0.175, C, 0.014); o.bloque(0.02, 0.12, 0.035, -0.742, 0.42, z * 0.225, O, 0.006); o.bloque(0.02, 0.17, 0.17, -0.737, 0.61, z * 0.11, O, 0.014);
    }
    o.extr(o.poli([[0.515, 0.497], [0.53, 0.505], [0.372, 0.713], [0.355, 0.705]]), W - 0.1, 0, 0, 0, O);
    o.bloque(0.05, 0.085, W + 0.01, 0.735, 0.2, 0, O, 0.02); o.bloque(0.05, 0.07, W + 0.01, -0.74, 0.19, 0, O, 0.02);
    for (let i = 0; i < 3; i++) o.caja(0.02, 0.014, 0.2, 0.737, 0.34 + i * 0.028, 0, O); o.caja(0.01, 0.5, 0.008, -0.744, 0.47, 0, O);
    // baca, escalera y tubo portacables
    for (const x of [-0.58, -0.2, 0.14]) { o.caja(0.025, 0.02, W - 0.06, x, 0.83, 0, O); for (const z of [1, -1]) o.caja(0.025, 0.06, 0.02, x, 0.8, z * (W / 2 - 0.05), O); }
    for (const z of [0.03, 0.17]) o.bloque(0.95, 0.03, 0.02, -0.22, 0.855, z, C, 0.004); for (let i = 0; i < 9; i++) o.cil(0.009, 0.009, 0.14, -0.65 + i * 0.107, 0.855, 0.1, C, PI / 2, 0, 8);
    o.cil(0.035, 0.035, 0.75, -0.22, 0.875, -0.12, B, 0, PI / 2, 16);
    return { margen: 0.02 };
  },
  farola(o) {
    o.torno([[0, 0], [0.15, 0], [0.155, 0.03], [0.13, 0.05], [0.11, 0.1], [0.085, 0.2], [0.09, 0.23], [0.06, 0.26], [0.042, 0.32], [0.035, 0.6], [0.05, 0.62], [0.05, 0.65], [0.032, 0.67], [0.027, 1.18], [0.045, 1.2], [0.045, 1.23], [0.025, 1.25], [0.022, 1.36], [0, 1.36]], 0, 0, 0, B, 28);
    for (let i = 0; i < 8; i++) o.en(0, 0, 0, i * PI / 4, () => o.tubo([[0.125, 0.06, 0], [0.1, 0.14, 0], [0.085, 0.21, 0]], 0.011, 0.009, O, 6, 6));
    const faro = (x, y, e) => o.en(x, y, 0, 0, () => {
      o.torno([[0, -0.05], [0.02, -0.04], [0.03, -0.01], [0.07, 0], [0.075, 0.02], [0, 0.02]], 0, 0, 0, O, 6);
      o.cil(0.105, 0.062, 0.2, 0, 0.12, 0, C, 0, 0, 6);
      for (let i = 0; i < 6; i++) { const a = i * PI / 3; o.tubo([[Math.sin(a) * 0.066, 0.02, Math.cos(a) * 0.066], [Math.sin(a) * 0.088, 0.12, Math.cos(a) * 0.088], [Math.sin(a) * 0.11, 0.22, Math.cos(a) * 0.11]], 0.009, 0.009, O, 4, 6); }
      o.torno([[0, 0.21], [0.13, 0.21], [0.135, 0.235], [0.09, 0.28], [0.05, 0.32], [0.045, 0.34], [0.02, 0.36], [0, 0.36]], 0, 0, 0, O, 6); o.bola(0.02, 0, 0.375, 0, O, 1, 10);
    }, e);
    faro(0, 1.4, 1.15);
    for (const s of [-1, 1]) { faro(s * 0.33, 1.13, 0.9); o.tubo([[0, 0.98, 0], [s * 0.14, 0.93, 0], [s * 0.28, 0.97, 0], [s * 0.33, 1.1, 0]], 0.02, 0.017, B, 16, 8); o.tubo([[s * 0.02, 1.17, 0], [s * 0.13, 1.15, 0], [s * 0.18, 1.07, 0], [s * 0.12, 1.02, 0], [s * 0.09, 1.07, 0], [s * 0.13, 1.085, 0]], 0.013, 0.009, B, 22, 7); }
    // banco de parque
    o.en(0, 0, 0.27, 0, () => {
      for (const s of [-1, 1]) { o.tubo([[s * 0.2, 0, 0.07], [s * 0.2, 0.12, 0.06], [s * 0.2, 0.13, -0.04], [s * 0.2, 0.28, -0.09]], 0.013, 0.011, O, 14, 6); o.tubo([[s * 0.2, 0.12, -0.03], [s * 0.2, 0, -0.07]], 0.013, 0.013, O, 4, 6); }
      for (let i = 0; i < 3; i++) { o.bloque(0.5, 0.014, 0.032, 0, 0.143, 0.05 - i * 0.04, C, 0.005); o.bloque(0.5, 0.032, 0.012, 0, 0.19 + i * 0.04, -0.047 - i * 0.013, C, 0.004, -0.32); }
    });
    return { margen: 0.04 };
  },
  nave(o) {
    const w = 1.1, d = 0.7, h = 0.36, n = 4, p = w / n, t = 0.19, s = [[-w / 2, 0], [w / 2, 0]], z = d / 2;
    for (let i = n - 1; i >= 0; i--) { s.push([-w / 2 + (i + 1) * p, h], [-w / 2 + i * p + 0.02, h + t], [-w / 2 + i * p, h + t]); }
    o.extr(o.poli(s), d, 0, 0, 0, B);
    const a = Math.atan2(t, p - 0.02), L = Math.hypot(t, p - 0.02);
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + i * p;
      o.bloque(0.014, t * 0.72, d - 0.08, x - 0.002, h + t * 0.5, 0, O, 0.004); for (let j = 1; j < 6; j++) o.caja(0.02, t * 0.72, 0.01, x - 0.003, h + t * 0.5, -d / 2 + 0.04 + j * (d - 0.08) / 6, C);
      o.caja(L + 0.02, 0.016, d + 0.04, x + 0.01 + p / 2, h + t / 2 + 0.005, 0, C, 0, 0, -a);
      for (let j = 0; j < 12; j++) o.caja(L + 0.02, 0.014, 0.014, x + 0.01 + p / 2 + Math.sin(a) * 0.012, h + t / 2 + 0.005 + Math.cos(a) * 0.012, -d / 2 + (j + 0.5) * d / 12, C, 0, 0, -a);
    }
    o.caja(w + 0.02, 0.05, d + 0.02, 0, 0.025, 0, O);
    for (let i = 0; i < 44; i++) for (const q of [1, -1]) o.caja(0.011, h - 0.06, 0.012, -w / 2 + (i + 0.5) * w / 44, h / 2 + 0.03, q * z, B);
    for (const x of [-0.3, 0.06]) { o.bloque(0.27, 0.28, 0.03, x, 0.14, z + 0.008, C, 0.005); for (let i = 0; i < 9; i++) o.cil(0.013, 0.013, 0.23, x, 0.018 + i * 0.027, z + 0.02, O, 0, PI / 2, 8); o.bloque(0.31, 0.02, 0.11, x, 0.3, z + 0.055, O, 0.005); }
    o.bloque(0.1, 0.2, 0.03, 0.32, 0.1, z + 0.006, C, 0.005); o.bloque(0.075, 0.175, 0.03, 0.32, 0.09, z + 0.012, O, 0.005); ventana(o, 0.1, 0.09, 0.46, 0.16, z + 0.004);
    for (const [x, zz, H] of [[0.42, -0.5, 0.95], [0.22, -0.5, 0.8]]) { o.torno([[0, 0], [0.085, 0], [0.085, 0.05], [0.065, 0.07], [0.045, H - 0.05], [0.057, H - 0.04], [0.057, H], [0.035, H], [0.03, H - 0.1], [0, H - 0.1]], x, 0, zz, B, 24); for (const y of [0.7, 0.8]) o.cil(0.056, 0.057, 0.035, x, y * H, zz, C); }
    o.cil(0.11, 0.11, 0.34, -0.32, 0.17, -0.5, C, 0, 0, 28); o.bola(0.11, -0.32, 0.34, -0.5, C, [1, 0.45, 1], 20); for (const y of [0.1, 0.25]) o.toro(0.111, 0.008, -0.32, y, -0.5, O, PI / 2); o.tubo([[-0.22, 0.28, -0.5], [0, 0.28, -0.5], [0.04, 0.24, -0.46], [0.04, 0.22, -0.34]], 0.018, 0.018, O, 18, 8);
    for (const [x, y, zz, g] of [[0.36, 0.045, 0.5, 0.2], [0.47, 0.045, 0.48, 0], [0.42, 0.13, 0.49, 0.5]]) { o.bloque(0.085, 0.085, 0.085, x, y, zz, C, 0.006, 0, g); o.caja(0.09, 0.014, 0.09, x, y, zz, O, 0, g); }
    return { margen: 0.02 };
  },
  tienda(o) {
    const w = 0.94, d = 0.56, h = 0.74, z = d / 2;
    o.bloque(w, h, d, 0, h / 2, 0, B, 0.012); o.bloque(w + 0.04, 0.04, d + 0.04, 0, h, 0, O, 0.01); o.caja(w + 0.02, 0.07, d + 0.02, 0, 0.035, 0, O);
    // escaparate con género
    o.bloque(0.5, 0.31, 0.03, -0.16, 0.26, z + 0.005, C, 0.01); o.bloque(0.45, 0.26, 0.03, -0.16, 0.26, z + 0.01, O, 0.006);
    o.caja(0.45, 0.012, 0.035, -0.16, 0.21, z + 0.02, C);
    o.torno([[0, 0], [0.03, 0], [0.045, 0.03], [0.02, 0.08], [0.025, 0.1], [0, 0.1]], -0.32, 0.215, z + 0.025, C, 14); o.bloque(0.07, 0.09, 0.03, -0.2, 0.262, z + 0.03, C, 0.01); o.bola(0.035, -0.08, 0.25, z + 0.028, C, 1, 12); o.pon(new o.T.ConeGeometry(0.035, 0.1, 14), C, 0.01, 0.265, z + 0.025); for (let i = 0; i < 5; i++) o.bola(0.022, -0.33 + i * 0.085, 0.155, z + 0.026, C, 1, 8);
    // puerta
    o.bloque(0.21, 0.4, 0.03, 0.28, 0.2, z + 0.005, C, 0.01); o.bloque(0.165, 0.36, 0.03, 0.28, 0.185, z + 0.012, B, 0.008); o.bloque(0.115, 0.2, 0.03, 0.28, 0.24, z + 0.016, O, 0.008); o.tubo([[0.215, 0.2, z + 0.04], [0.21, 0.16, z + 0.05], [0.215, 0.12, z + 0.04]], 0.009, 0.009, C, 8, 6); o.bloque(0.26, 0.025, 0.1, 0.28, 0.012, z + 0.05, O, 0.006);
    // toldo a rayas con faldón festoneado
    const n = 11, W = w + 0.06, a = W / n, pr = 0.25, y0 = 0.56, y1 = 0.44, c = [];
    for (let i = 0; i <= 6; i++) { const u = i / 6; c.push([u * pr, y0 - (y0 - y1) * (0.35 * u + 0.65 * u * u)]); }
    const perfil = [...c, ...c.slice().reverse().map(q => [q[0], q[1] - 0.018])];
    for (let i = 0; i < n; i++) {
      const x = -W / 2 + (i + 0.5) * a, t = i % 2 ? O : C; o.extr(o.poli(perfil), a, x, 0, z, t, 0, 0, -PI / 2);
      const f = new o.T.Shape(); f.moveTo(-a / 2, 0); f.lineTo(-a / 2, -0.035); f.absarc(0, -0.035, a / 2, PI, 2 * PI, false); f.lineTo(a / 2, 0); f.closePath(); o.extr(f, 0.014, x, y1, z + pr - 0.007, t);
    }
    o.bloque(0.8, 0.17, 0.05, 0, 0.645, z + 0.015, O, 0.02); o.letras('TIENDA', 0.0235, 0, 0.645, z + 0.045, C, 0.022);
    for (const s of [-1, 1]) o.en(0, 0, 0, s * PI / 2, () => ventana(o, 0.16, 0.16, 0, 0.32, w / 2));
    o.bloque(0.18, 0.09, 0.16, 0.22, h + 0.06, -0.06, C, 0.01); for (let i = 0; i < 4; i++) o.caja(0.15, 0.008, 0.012, 0.22, h + 0.035 + i * 0.017, 0.022, O);
    for (const x of [0.44, -0.46]) { o.torno([[0, 0], [0.035, 0], [0.05, 0.08], [0.04, 0.08], [0, 0.07]], x, 0, z + 0.07, O, 14); o.ico(0.055, x, 0.12, z + 0.07); }
    return { margen: 0.02 };
  },
  altavoz(o) {
    const w = 0.58, h = 1.02, d = 0.46, z = d / 2;
    for (const x of [-1, 1]) for (const q of [-1, 1]) o.cil(0.035, 0.028, 0.05, x * 0.2, 0.025, q * 0.14, O, 0, 0, 14);
    o.bloque(w, h, d, 0, h / 2 + 0.04, 0, B, 0.05); o.bloque(w - 0.06, h - 0.06, 0.02, 0, h / 2 + 0.04, z, O, 0.04);
    const cono = (y, R) => {
      o.torno([[R * 1.13, -0.005], [R * 1.13, 0.022], [R * 1.08, 0.032], [R * 0.99, 0.032], [R * 0.97, 0.01]], 0, y, z + 0.005, C, 44, PI / 2);
      o.torno([[R * 0.98, 0.014], [R * 0.93, 0.036], [R * 0.86, 0.04], [R * 0.8, 0.028], [R * 0.78, 0.018], [R * 0.36, 0.006]], 0, y, z + 0.005, B, 44, PI / 2);
      o.torno([[R * 0.4, 0.004], [R * 0.36, 0.02], [R * 0.25, 0.04], [R * 0.12, 0.05], [0, 0.053]], 0, y, z + 0.005, C, 30, PI / 2);
      for (let i = 0; i < 8; i++) { const a = i * PI / 4 + 0.2; o.cil(0.009, 0.009, 0.01, Math.cos(a) * R * 1.06, y + Math.sin(a) * R * 1.06, z + 0.036, O, PI / 2, 0, 8); }
    };
    cono(0.34, 0.205); cono(0.755, 0.125);
    for (const s of [-1, 1]) o.cil(0.035, 0.035, 0.02, s * 0.2, 0.96, z + 0.01, C, PI / 2, 0, 18); for (let i = 0; i < 3; i++) o.bola(0.011, -0.04 + i * 0.04, 0.97, z + 0.012, C, 1, 8);
    // ondas sonoras a ambos lados, con varilla de apoyo
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const R = 0.1 + i * 0.085, p = []; for (let j = -5; j <= 5; j++) { const a = j / 5 * 0.85; p.push([s * (w / 2 - 0.03 + Math.cos(a) * R), 0.6 + Math.sin(a) * R, 0]); } const H = p[0][1]; o.tubo(p, 0.019, 0.019, i % 2 ? O : C, 18, 8); if (i) o.cil(0.009, 0.012, H, p[0][0], H / 2, 0, B, 0, 0, 8); }
    return { margen: 0.03 };
  },
  movil(o) {
    const w = 0.5, h = 1, d = 0.06;
    o.en(0, 0.075, 0.03, 0, () => {
      o.bloque(w, h, d, 0, h / 2, 0, B, 0.075); o.bloque(w - 0.035, h - 0.035, 0.012, 0, h / 2, d / 2, O, 0.06);
      const z = d / 2 + 0.008; o.bloque(0.13, 0.026, 0.012, 0, h - 0.05, z, B, 0.012);
      o.bloque(0.4, 0.17, 0.014, 0, h - 0.19, z, C, 0.025); o.bola(0.035, -0.13, h - 0.19, z + 0.006, B, [1, 1, 0.5], 14); for (let i = 0; i < 3; i++) o.bloque([0.2, 0.15, 0.18][i], 0.018, 0.012, [0.04, 0.015, 0.03][i], h - 0.15 - i * 0.04, z + 0.01, B, 0.005);
      for (let f = 0; f < 4; f++) for (let c = 0; c < 4; c++) {
        const x = -0.15 + c * 0.1, y = 0.64 - f * 0.11 - (f === 3 ? 0.04 : 0), t = (f + c) % 3 ? C : B, u = t === C ? O : C;
        o.bloque(0.076, 0.076, 0.02, x, y, z, t, 0.018);
        switch ((f * 3 + c) % 4) {
          case 0: o.toro(0.018, 0.005, x, y, z + 0.011, u, 0, 0, 0, 1, 14); break;
          case 1: o.extr(o.poli([[-0.015, -0.02], [0.022, 0], [-0.015, 0.02]]), 0.01, x, y, z + 0.011, u); break;
          case 2: for (let i = -1; i < 2; i++) o.caja(0.036, 0.006, 0.01, x, y + i * 0.013, z + 0.011, u); break;
          default: for (let i = 0; i < 3; i++) o.caja(0.009, 0.015 + i * 0.011, 0.01, x - 0.014 + i * 0.014, y - 0.02 + (0.015 + i * 0.011) / 2, z + 0.011, u);
        }
      }
      o.bloque(0.15, 0.014, 0.012, 0, 0.13, z, C, 0.005);
      o.bloque(0.018, 0.12, 0.028, w / 2 + 0.002, 0.68, 0, O, 0.006); for (const y of [0.74, 0.6]) o.bloque(0.018, 0.1, 0.028, -w / 2 - 0.002, y, 0, O, 0.006);
      o.bloque(0.2, 0.2, 0.025, -0.11, h - 0.14, -d / 2 - 0.008, C, 0.04); for (const [x, y] of [[-0.155, 0.905], [-0.065, 0.905], [-0.155, 0.815]]) o.cil(0.035, 0.035, 0.025, x, y, -d / 2 - 0.022, O, PI / 2, 0, 18);
    }, 1, -0.23);
    o.bloque(0.42, 0.05, 0.42, 0, 0.025, -0.08, C, 0.02); o.bloque(0.4, 0.085, 0.035, 0, 0.08, 0.1, C, 0.012); o.bloque(0.22, 0.46, 0.035, 0, 0.25, -0.1, C, 0.02, -0.23);
    o.extr(o.poli([[0, 0], [0.17, 0], [0.1, 0.36]]), 0.03, 0, 0.03, -0.1, C, 0.004, 0, PI / 2);
    return { margen: 0.07 };
  },
  engranajes(o) {
    const M = 0.052, g = 0.13, T = o.T; // M = módulo del diente
    const rueda = (n, x, y, fase, t, radios) => {
      const s = new T.Shape(), R = n * M / 2, re = R + M * 0.9, ri = R - M * 1.05, u = 2 * PI / n, pt = (r, a, p) => s[p ? 'moveTo' : 'lineTo'](Math.cos(a) * r, Math.sin(a) * r);
      for (let i = 0; i < n; i++) { const a = fase + i * u; pt(ri, a - u * 0.31, !i); pt(R, a - u * 0.235); pt(re - 0.006, a - u * 0.13); pt(re, a - u * 0.09); pt(re, a + u * 0.09); pt(re - 0.006, a + u * 0.13); pt(R, a + u * 0.235); pt(ri, a + u * 0.31); }
      s.closePath(); const r1 = ri - 0.045, r0 = r1 * 0.42;
      for (let i = 0; i < radios; i++) { const a = fase + i * 2 * PI / radios, h = new T.Path(), v = PI / radios, A = v - 0.024 / r1, D = Math.max(0.05, v - 0.024 / r0); h.absarc(0, 0, r1, a - A, a + A, false); h.absarc(0, 0, r0, a + D, a - D, true); h.closePath(); s.holes.push(h); }
      o.extr(s, g, x, y, 0, t, 0.007, 0, 0, 0, 12);
      o.cil(r0 * 0.75 + 0.012, r0 * 0.75 + 0.012, g + 0.05, x, y, 0, t === B ? C : B, PI / 2, 0, 28); o.cil(0.032, 0.032, g + 0.1, x, y, 0, O, PI / 2, 0, 6);
      o.bloque(0.085, y, 0.04, x, y / 2, -0.13, O, 0.012); o.cil(0.06, 0.06, 0.04, x, y, -0.13, O, PI / 2); o.cil(0.03, 0.03, 0.12, x, y, -0.09, O, PI / 2, 0, 12); // soporte
    };
    const xa = -0.16, ya = 0.5, na = 16;
    rueda(na, xa, ya, 0, B, 5);
    // la fase hace que cada diente caiga en un hueco de la rueda grande
    for (const [m, dir, t] of [[10, 0.72, C], [9, -0.34, O]]) { const D = (na + m) * M / 2; rueda(m, xa + Math.cos(dir) * D, ya + Math.sin(dir) * D, dir + PI + PI / m + dir * na / m, t, 0); }
    o.bloque(0.95, 0.05, 0.3, 0.08, 0, -0.03, O, 0.015);
    return { margen: 0.03 };
  },
  pergamino(o) {
    const w = 0.66, h0 = 0.14, h1 = 0.94, nx = 24, ny = 30;
    const z = (u, v) => 0.018 * Math.sin(v * PI * 2 + 0.4) + 0.01 * Math.sin(u * PI), bor = v => 0.008 * Math.sin(v * 31) + 0.006 * Math.sin(v * 57 + 1);
    // hoja ondulada con grosor
    for (const s of [1, -1]) {
      const P = [], I = [];
      for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const u = i / nx, v = j / ny; P.push((u - 0.5) * (w + 2 * bor(v)), h0 + v * (h1 - h0), z(u, v) + s * 0.012); }
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 2, d = a + nx + 1; s > 0 ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c); }
      o.pon(o.malla(P, I), C);
      const Q = [], J = [];
      for (let j = 0; j <= ny; j++) { const v = j / ny, x = s * (w / 2 + bor(v)), y = h0 + v * (h1 - h0), q = z(0, v); Q.push(x, y, q + 0.012, x, y, q - 0.012); if (j < ny) { const a = j * 2; s > 0 ? J.push(a, a + 1, a + 3, a, a + 3, a + 2) : J.push(a, a + 3, a + 1, a, a + 2, a + 3); } }
      o.pon(o.malla(Q, J), C);
    }
    // rollos en espiral con varilla torneada
    for (const [y, dir] of [[h1 + 0.03, 1], [h0 - 0.03, -1]]) {
      const a = [], n = 44; for (let i = 0; i <= n; i++) { const u = i / n, g = u * PI * 4.2, r = 0.088 - 0.045 * u; a.push([Math.cos(g) * r, Math.sin(g) * r]); }
      const b = a.map(q => { const l = Math.hypot(...q); return [q[0] * (l - 0.014) / l, q[1] * (l - 0.014) / l]; }).reverse();
      o.extr(o.poli([...a, ...b]), w + 0.03, 0, y, 0, C, 0, dir > 0 ? 0 : PI, PI / 2);
      o.cil(0.03, 0.03, w + 0.16, 0, y, 0, O, 0, PI / 2, 16); for (const s of [-1, 1]) o.torno([[0, 0], [0.045, 0], [0.05, 0.015], [0.03, 0.03], [0.045, 0.055], [0.035, 0.085], [0, 0.095]], s * (w / 2 + 0.065), y, 0, O, 18, 0, -s * PI / 2);
    }
    const Z = (x, y) => z(x / w + 0.5, (y - h0) / (h1 - h0)) + 0.014;
    o.letras('MISIONES', 0.0135, 0, 0.8, Z(0, 0.8) + 0.002, O, 0.02);
    for (let i = 0; i < 3; i++) { const y = 0.68 - i * 0.095, k = Z(0, y); o.bloque(0.055, 0.055, 0.02, -0.23, y, k, O, 0.008); if (i < 2) o.tubo([[-0.25, y + 0.002, k + 0.016], [-0.234, y - 0.015, k + 0.016], [-0.2, y + 0.035, k + 0.016]], 0.0075, 0.0075, B, 8, 6); for (const q of [0.014, -0.016]) o.bloque(q > 0 ? 0.36 : 0.27, 0.014, 0.014, q > 0 ? 0.03 : -0.015, y + q, k, B, 0.004); }
    for (const [a, l] of [[0.385, 0.2], [0.34, 0.26], [0.295, 0.17]]) o.bloque(l, 0.013, 0.014, -0.26 + l / 2, a, Z(0, a), B, 0.004);
    // lacre con cinta
    const k = Z(0.2, 0.33); for (const s of [-1, 1]) o.extr(o.poli([[-0.022, 0], [0.022, 0], [0.022, -0.13], [0, -0.11], [-0.022, -0.13]]), 0.012, 0.19 + s * 0.022, 0.32, k + 0.008, B, 0, 0, 0, s * 0.22);
    o.torno([[0, 0.03], [0.04, 0.03], [0.045, 0.022], [0.055, 0.022], [0.062, 0.028], [0.07, 0.02], [0.072, 0]], 0.19, 0.335, k, O, 22, PI / 2);
    const es = []; for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.013 : 0.033, a = PI / 2 + i * PI / 5; es.push([Math.cos(a) * r, Math.sin(a) * r]); } o.extr(o.poli(es), 0.014, 0.19, 0.335, k + 0.033, C);
    for (const s of [-1, 1]) o.bloque(0.06, 0.12, 0.2, s * 0.36, 0.04, 0, B, 0.015);
    return { margen: 0.05 };
  },
  impresora(o) {
    const w = 0.86;
    for (const x of [-1, 1]) for (const z of [-1, 1]) { o.cil(0.04, 0.045, 0.04, x * 0.3, 0.02, z * 0.3, O, 0, 0, 16); o.cil(0.012, 0.022, 0.03, x * 0.24, 0.168, 0.02 + z * 0.24, C, 0, 0, 10); }
    o.bloque(0.72, 0.11, 0.72, 0, 0.09, 0, B, 0.03); for (const s of [-1, 1]) o.bloque(0.07, 0.03, 0.72, s * 0.14, 0.155, 0, O, 0.008);
    o.bloque(0.56, 0.02, 0.56, 0, 0.185, 0.02, O, 0.012); o.bloque(0.52, 0.016, 0.52, 0, 0.2, 0.02, C, 0.01);
    for (const s of [-1, 1]) { o.bloque(0.07, 0.95, 0.08, s * (w / 2 - 0.035), 0.53, -0.08, B, 0.014); o.caja(0.016, 0.84, 0.01, s * (w / 2 - 0.035), 0.55, -0.038, O); o.cil(0.012, 0.012, 0.8, s * (w / 2 - 0.1), 0.56, -0.08, C, 0, 0, 10); o.bloque(0.1, 0.09, 0.1, s * (w / 2 - 0.085), 0.16, -0.08, O, 0.012); o.bloque(0.1, 0.11, 0.12, s * (w / 2 - 0.06), 0.6, -0.07, O, 0.014); o.bloque(0.12, 0.1, 0.16, s * (w / 2 - 0.04), 0.07, -0.08, B, 0.02); }
    o.bloque(w, 0.07, 0.08, 0, 1.01, -0.08, B, 0.014); o.bloque(w - 0.12, 0.05, 0.05, 0, 0.6, -0.05, C, 0.008); o.caja(w - 0.16, 0.012, 0.01, 0, 0.6, -0.022, O);
    // cabezal con ventilador y boquilla
    o.bloque(0.15, 0.17, 0.09, 0, 0.6, 0.02, B, 0.02); o.cil(0.048, 0.048, 0.02, 0, 0.62, 0.068, O, PI / 2); o.cil(0.016, 0.016, 0.026, 0, 0.62, 0.07, C, PI / 2, 0, 14); for (let i = 0; i < 6; i++) o.en(0, 0.62, 0.08, 0, () => o.caja(0.011, 0.032, 0.006, 0, 0.027, 0, C, 0, 0.5), 1, 0, i * PI / 3);
    o.bloque(0.07, 0.03, 0.06, 0, 0.5, 0.02, O, 0.006); o.torno([[0, 0], [0.008, 0], [0.026, 0.03], [0.026, 0.045], [0, 0.045]], 0, 0.443, 0.02, C, 14);
    jarron(o, 0, 0.208, 0.02, 0.125, 0.232, B); // pieza a medio imprimir
    // bobina y filamento
    o.en(0, 1.22, -0.08, 0, () => {
      for (const s of [-1, 1]) { o.cil(0.165, 0.165, 0.016, 0, 0, s * 0.055, C, PI / 2, 0, 40); for (let i = 0; i < 5; i++) { const a = i * PI * 0.4; o.cil(0.028, 0.028, 0.02, Math.cos(a) * 0.095, Math.sin(a) * 0.095, s * 0.056, O, PI / 2, 0, 14); } }
      for (let i = 0; i < 6; i++) o.toro(0.125, 0.011, 0, 0, -0.042 + i * 0.0168, B, 0, 0, 0, 1, 32); o.cil(0.12, 0.12, 0.1, 0, 0, 0, B, PI / 2, 0, 32); o.cil(0.025, 0.025, 0.2, 0, 0, 0, O, PI / 2, 0, 14);
    });
    for (const s of [-1, 1]) o.extr(o.poli([[-0.06, 0], [0.06, 0], [0.022, 0.2], [-0.022, 0.2]]), 0.02, 0, 1.04, -0.08 + s * 0.085, B, 0.003);
    o.tubo([[0.125, 1.22, -0.08], [0.2, 1, 0], [0.15, 0.8, 0.05], [0.02, 0.68, 0.02]], 0.01, 0.01, C, 22, 7);
    o.bloque(0.2, 0.1, 0.03, 0.2, 0.1, 0.375, O, 0.012, -0.35); o.bloque(0.12, 0.065, 0.012, 0.175, 0.106, 0.394, C, 0.006, -0.35); o.cil(0.02, 0.022, 0.03, 0.27, 0.105, 0.4, C, PI / 2 - 0.35, 0, 16);
    return { margen: 0.04 };
  },
  // genérica: cohete de juguete sobre su nube de despegue
  generica(o) {
    const c = new o.T.SplineCurve([[0.1, 0.27], [0.15, 0.32], [0.2, 0.5], [0.205, 0.68], [0.165, 0.9], [0.09, 1.06], [0, 1.16]].map(p => new o.T.Vector2(...p))), pf = c.getPoints(36).map(p => [Math.max(0, p.x), p.y]); pf[36] = [0, 1.16];
    const corte = pf.findIndex(p => p[1] > 0.88), y2 = pf[corte][1]; o.torno([[0, 0.27], ...pf.slice(0, corte + 1)], 0, 0, 0, C, 48); o.torno(pf.slice(corte).map(p => [p[0] * 1.02, p[1]]), 0, 0, 0, B, 48);
    const R = y => pf.reduce((b, p) => p[1] <= y ? p[0] : b, 0.1); for (const y of [0.4, y2]) o.toro(R(y), 0.013, 0, y, 0, O, PI / 2, 0, 0, 1, 40);
    o.torno([[0, 0.28], [0.085, 0.28], [0.12, 0.2], [0.1, 0.2], [0, 0.24]], 0, 0, 0, O, 30);
    for (const a of [0, PI]) o.en(0, 0.68, 0, a, () => { o.toro(0.075, 0.02, 0, 0, 0.195, B, -0.05, 0, 0, 1, 30); o.bola(0.07, 0, 0, 0.185, O, [1, 1, 0.45], 18); });
    const al = new o.T.Shape(); al.moveTo(0.12, 0.34); al.lineTo(0.18, 0.58); al.quadraticCurveTo(0.36, 0.5, 0.37, 0.16); al.quadraticCurveTo(0.28, 0.3, 0.12, 0.34);
    for (let i = 0; i < 4; i++) o.en(0, 0, 0, PI / 4 + i * PI / 2, () => o.extr(al, 0.04, 0, 0, 0, B, 0.01));
    const r = azar(3), q = [[[0, 0.02, 0], [0, 0.24, 0], 0.15, 0.065, 0.05]]; for (let i = 0; i < 13; i++) { const a = i * 2 * PI / 13, k = 0.2 + r() * 0.08, s = 0.07 + r() * 0.035, p = [Math.cos(a) * k, s * 0.55, Math.sin(a) * k]; q.push([p, p, s, s, 0.03]); } o.organico(q, 0.024, C, null, 1);
    return { redonda: true, margen: 0.02 };
  }
};

// ---------- materiales y montaje ----------
let tex = null;
function texturaCapas(T) {
  if (tex) return tex;
  // 8 cordones por textura, cada uno con una ligera variación como en una impresión real
  const hacer = (f, srgb) => {
    const c = document.createElement('canvas'); c.width = 8; c.height = 256; const g = c.getContext('2d');
    for (let y = 0; y < 256; y++) { const v = Math.round(255 * Math.min(1, f(y))); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(0, y, 8, 1); }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = T.SRGBColorSpace; return t;
  };
  const va = [0, 0.5, 0.2, 0.9, 0.35, 0.1, 0.7, 0.4], cor = y => Math.sqrt(Math.max(0, 1 - Math.pow(((y + 0.5) % 32) / 16 - 1, 2)));
  return tex = { bump: hacer(y => 0.12 + 0.75 * cor(y) + 0.1 * va[y >> 5]), mapa: hacer(y => 0.86 + 0.11 * Math.sqrt(cor(y)) + 0.03 * va[y >> 5], true) };
}
const CAPAS = 112, cache = new Map();

// `pieza` (opcional) fuerza un nombre de CATALOGO
export function crearMaqueta(THREE, { id, proyecto, rol, color, pieza } = {}) {
  const nombre = CATALOGO.includes(pieza) ? pieza : elegir({ id, proyecto, rol });
  let m = cache.get(nombre);
  if (!m) {
    const o = new Obra(THREE), op = PIEZAS[nombre](o) || {}, r = o.fin(op);
    m = { alto: r.alto, geos: r.p.map((p, i) => {
      if (!p.length) return null;
      const g = new THREE.BufferGeometry(), uv = new Float32Array(p.length / 3 * 2);
      for (let k = 0, j = 0; k < p.length; k += 3) { uv[j++] = p[k] + p[k + 2]; uv[j++] = p[k + 1] * CAPAS / 8; }
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(r.n[i], 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      g.computeBoundingSphere(); g.computeBoundingBox(); return g;
    }) };
    cache.set(nombre, m);
  }
  const base = new THREE.Color(color == null ? 0x3fa7d6 : color), hsl = base.getHSL({ h: 0, s: 0, l: 0 }), t = texturaCapas(THREE);
  const tonos = [base, new THREE.Color().setHSL(hsl.h, hsl.s * 0.75, Math.min(0.86, hsl.l + (1 - hsl.l) * 0.48)), new THREE.Color().setHSL(hsl.h, hsl.s * 0.85, hsl.l * 0.42)];
  const G = new THREE.Group(); G.name = 'maqueta-' + nombre; let tri = 0;
  m.geos.forEach((g, i) => {
    if (!g) return;
    const mat = new THREE.MeshStandardMaterial({ color: tonos[i], roughness: 0.55, metalness: 0, map: t.mapa, bumpMap: t.bump, bumpScale: 0.55, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide });
    const k = new THREE.Mesh(g.clone(), mat); k.castShadow = k.receiveShadow = true; G.add(k); tri += g.attributes.position.count / 3;
  });
  G.userData = { nombre, alto: m.alto, triangulos: tri };
  return G;
}
