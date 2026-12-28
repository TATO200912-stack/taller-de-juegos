// Campo de «Galgos en la llanura»: meseta castellana, mañana fría de invierno. Módulo ES autónomo (recibe THREE).
//   const campo = crearCampo(THREE,{scene,renderer,calidad:1,semilla:1234});  await campo.listo;   // listo: texturas subidas y sombreadores compilados
//   en el bucle, con la cámara ya colocada: campo.actualizar(dt,t,camara);
// Cómo integrarlo, extras (Hd, polvo, pisadas) y rendimiento: proyectos/galgos/NOTAS.md. Recursos y licencias: assets_campo/CREDITOS.md
const BASE = new URL('./assets_campo/', import.meta.url).href;

// ================= azar y ruido deterministas =================
let SEM = 0;
function hsh(x, z) { let h = (Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263) + Math.imul(SEM, 1442695041)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
function vn(x, z) { const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf), a = hsh(xi, zi), b = hsh(xi + 1, zi), c = hsh(xi, zi + 1), d = hsh(xi + 1, zi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v }
function rng(s) { s = (s + Math.imul(SEM, 2654435761)) | 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
const sst = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t) };
const lim = (v, a, b) => v < a ? a : v > b ? b : v;

// ================= medidas =================
const L = 700, PASO = 5, NT = 280, LIMITE = 620;            // medio lado dibujado con detalle, paso de la malla, celdas, hasta dónde se juega
const MP = 1000, MM = 2 * L / MP;                            // mapa de parcelas: 1000 px de 1,4 m
const LEJ = 3300, FP = 1024;                                 // terreno lejano y su mapa de color
const TIPOS = ['rastrojo', 'barbecho', 'siembra', 'linde'];
const SURCO = .8, ASURCO = .068, HILERA = .36, HSIEMBRA = .3; // separación y media altura de los surcos; hileras de rastrojo y de siembra
const ELS = 10 * Math.PI / 180, SOL0 = { x: .80 * Math.cos(ELS), y: Math.sin(ELS), z: .60 * Math.cos(ELS) }, SOL = { ...SOL0 }; // SOL0: el sol del cielo horneado; SOL cambia con campo.hora()
const CERRO = { x: 300, z: -1130 }, PUEBLO = { x: -1010, z: -430 };

// ================= fincas y estaciones =================
// crearCampo(THREE, {..., finca: 'dehesa', estacion: 'invierno'}). Sin finca ni estación sale la llanura de otoño de siempre, idéntica.
export const FINCAS = [
  { id: 'llanura', nombre: 'La Llanura', descripcion: 'Rastrojos y barbechos que no se acaban, lindes de monte, palomar y un arroyo con cañas. Llano: carreras largas y limpias.' },
  { id: 'dehesa', nombre: 'La Dehesa', descripcion: 'Encinas sueltas sobre rastrojo y pasto, berrocales de granito y vacas a lo lejos. Lomas suaves; la liebre quiebra entre las encinas.' },
  { id: 'olivar', nombre: 'El Olivar', descripcion: 'Lomas de olivos en marco sobre tierra roja labrada, con viñas y rastrojos entre medias. Cuestas que cansan y calles de olivos.' },
  { id: 'campina', nombre: 'La Campiña', descripcion: 'Parcelas pequeñas de siembra y rastrojo en la vega de un arroyo con chopos, zarzas y cañaverales. La liebre busca el soto.' },
  { id: 'paramo', nombre: 'El Páramo', descripcion: 'Llanura alta, pelada y pedregosa, con majanos de piedra y retamas. Casi sin cobertura: la liebre corre a los majanos.' },
];
export const ESTACIONES = [
  { id: 'otono', nombre: 'Otoño', descripcion: 'Rastrojo, barbecho recién alzado y el cereal apenas nacido. Mañanas frescas con algo de escarcha.' },
  { id: 'invierno', nombre: 'Invierno', descripcion: 'Escarcha que tarda en irse, niebla en los hondos y charcos helados. La siembra, corta y quemada por el frío.' },
  { id: 'primavera', nombre: 'Principio de primavera', descripcion: 'La siembra verde y crecida, barbechos con hierba, almendros en flor y charcos de agua. Sin escarcha.' },
];
// rel: relieve dentro del campo · lomas: [número, distancia mín, más, pendiente mín, más, anchura mín, más] · ax: dónde corre el arroyo (x) · vega: hondo del arroyo
// parc: tamaño de las parcelas · cult: peso de rastrojo, barbecho y siembra · lejos/caida: cerros del horizonte y caída del páramo · suelo: tinte de la tierra
// perd: perdederos [tipo, número, radio, distancia a la linde, clase] · el resto, lo propio de cada finca
const PFINCA = {
  llanura: { rel: 1, lomas: [6, 250, 230, .06, .06, 70, 40], ax: 250, vega: 1, parc: 1, cult: [.44, .24, .32], lejos: 1, caida: 0, suelo: [1, 1, 1], perd: [['monte', 3, 20, 30, 'monte'], ['monte', 2, 22, 10, 'viña'], ['monte', 2, 26, 12, 'olivar'], ['monte', 2, 20, 8, 'chopera'], ['monte', 1, 24, 10, 'girasol'], ['vivar', 3, 5.5, 14], ['linde', 3, 9, 0]], canas: 2 },
  dehesa: { rel: 1.45, lomas: [8, 120, 430, .05, .05, 80, 50], ax: 260, vega: 1, parc: 1.9, cult: [.62, .16, .22], lejos: 1, caida: 0, suelo: [.86, .84, .84], perd: [['monte', 3, 20, 30, 'monte'], ['vivar', 3, 5.5, 14], ['vivar', 3, 9, 14, 'berrocal'], ['linde', 2, 9, 0]], canas: 2, encinas: 2600, berrocal: 1, vacas: 1, chopos: 1 },
  olivar: { rel: 1.15, lomas: [11, 60, 520, .055, .05, 60, 45], ax: 330, vega: 1.2, parc: .8, cult: [.4, .3, .3], lejos: 1.15, caida: 0, suelo: [1.18, .9, .78], perd: [['monte', 3, 20, 30, 'monte'], ['monte', 2, 22, 10, 'viña'], ['monte', 1, 20, 8, 'chopera'], ['vivar', 2, 5.5, 14], ['linde', 3, 9, 0]], canas: 1, olivares: .42, chopos: 2 },
  campina: { rel: .75, lomas: [4, 300, 200, .04, .04, 70, 40], ax: 70, vega: 1.7, parc: .42, cult: [.32, .2, .48], lejos: .8, caida: 0, suelo: [.92, .92, .96], perd: [['monte', 2, 18, 30, 'monte'], ['monte', 2, 20, 8, 'chopera'], ['monte', 1, 22, 10, 'viña'], ['vivar', 2, 5.5, 14], ['linde', 4, 9, 0]], canas: 2, soto: 1, chopos: 6 },
  paramo: { rel: .45, lomas: [3, 260, 220, .03, .03, 80, 40], ax: 1650, vega: 1, parc: 2.3, cult: [.5, .32, .18], lejos: .45, caida: 34, suelo: [1.4, 1.26, 1.08], perd: [['vivar', 5, 5.5, 14], ['vivar', 3, 4.2, 12, 'majano'], ['monte', 2, 15, 20, 'retamar'], ['linde', 2, 9, 0]], canas: 0, piedras: 1, majanos: 18, chopos: 0 },
};
// cult: lo que se ve en cada estación (rastrojo, barbecho, siembra) · esc: escarcha · nie: niebla mínima · charco: charcos de más · hielo: helados (1) o de agua (0)
const PESTACION = {
  otono: { cult: [1, 1, 1], inv: 0, pri: 0 },
  invierno: { cult: [.72, 1, 1.4], inv: 1, pri: 0 },
  primavera: { cult: [.22, .95, 2.2], inv: 0, pri: 1 },
};
let FI = PFINCA.llanura, ES = PESTACION.otono; // como SEM: se fijan al crear cada campo

// ================= mapa: relieve, parcelas, caminos, arroyo =================
function hacerMapa() {
  const FM = FI; // T0 se usa durante la partida: que no dependa del último campo creado
  const r = rng(11), CA = Math.cos(.61), SA = Math.sin(.61), f1 = r() * 6.28, f2 = r() * 6.28, ax = FM.ax + r() * 90;
  const arroyoX = z => ax + 70 * Math.sin(z / 230 + f1) + 24 * Math.sin(z / 83 + f2) + 7 * Math.sin(z / 31 + f1 * 2);
  const dArroyo = (x, z) => { const h = 2, p = (arroyoX(z + h) - arroyoX(z - h)) / (2 * h); return Math.abs(x - arroyoX(z)) / Math.sqrt(1 + p * p) };
  // lomas largas; fuera del campo de juego crecen los cerros
  const rl = rng(13), LOMAS = [], [nl, l0, l1, p0, p1, s0, s1] = FM.lomas; for (let i = 0; i < nl; i++) { const a = (i + rl() * .6) / nl * 6.283, d = l0 + rl() * l1, sg = s0 + rl() * s1; LOMAS.push([Math.cos(a) * d, Math.sin(a) * d, (p0 + rl() * p1) * sg / .607, 1 / (2 * sg * sg)]) } // lomas con laderas del 6-12 % (más el relieve de fondo)
  function T0(x, z) {
    const u = x * CA - z * SA, v = x * SA + z * CA, R = Math.hypot(x, z);
    let h = ((vn(u / 430 + 20, v / 430 + 7) - .5) * 23 + (vn(v / 205 + 3, u / 205 + 31) - .5) * 9 + (vn(u / 88 + 50, v / 88 + 9) - .5) * 1.7) * FM.rel;
    for (const l of LOMAS) { const dx = x - l[0], dz = z - l[1], e = (dx * dx + dz * dz) * l[3]; if (e < 9) h += l[2] * Math.exp(-e) }
    const d = dArroyo(x, z); h -= 6 * FM.vega * Math.exp(-(d * d) / (16000 * FM.vega)) + 1.15 * Math.exp(-(d * d) / 60);
    if (R > 760) {
      const e = sst(760, 1900, R); h += e * ((vn(u / 900 + 5, v / 900 + 2) - .35) * 46 + (vn(u / 330 + 8, v / 330) - .5) * 16) * FM.lejos - FM.caida * sst(800, 1500, R);
      const m = Math.max(0, vn(u / 1150 + 71, v / 1150 + 13) - .42) * 2.4; h += sst(1500, 2700, R) * Math.min(1, m * 1.8) * 88 * FM.lejos; // páramos de cima llana
      const c = Math.hypot(x - CERRO.x, (z - CERRO.z) * 1.5); h += 46 * (1 - sst(60, 400, c));
      const p = Math.hypot(x - PUEBLO.x, z - PUEBLO.z); h += 22 * (1 - sst(60, 330, p));
    }
    return h;
  }
  const W = NT + 1, HH = new Float32Array(W * W); let hmin = 1e9; for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const h = T0(i * PASO - L, j * PASO - L); HH[j * W + i] = h; if (h < hmin) hmin = h }
  const hondo = Float32Array.from(HH).sort()[Math.floor(W * W * .1)]; // altura de los hondos, donde se posa la niebla
  // altura exacta de la malla dibujada, triángulo a triángulo
  function H(x, z) {
    const fx = (x + L) / PASO, fz = (z + L) / PASO, ix = Math.floor(fx), iz = Math.floor(fz); if (!(ix >= 0 && iz >= 0 && ix < NT && iz < NT)) return T0(x, z);
    const u = fx - ix, v = fz - iz, k = iz * W + ix, a = HH[k], b = HH[k + W], c = HH[k + W + 1], d = HH[k + 1]; return u + v <= 1 ? a + (d - a) * u + (b - a) * v : c + (b - c) * (1 - u) + (d - c) * (1 - v);
  }
  // concentración parcelaria: cortes rectos sucesivos, algo torcidos; los primeros son caminos
  const hojas = [], th0 = .2 + r() * .3;
  const area = p => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a.x * b.z - b.x * a.z } return Math.abs(s) / 2 };
  function corta(p, nx, nz, c, s, cam) { // semiplano s*(n·p-c)>=0; e = arista que sale de cada vértice
    const o = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], da = s * (a.x * nx + a.z * nz - c), db = s * (b.x * nx + b.z * nz - c); if (da >= 0) o.push(a); if ((da >= 0) !== (db >= 0)) { const t = da / (da - db); o.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, e: da >= 0 ? { nx, nz, c, cam } : a.e }) } }
    return o;
  }
  function parte(p, prof) {
    let cx = 0, cz = 0; for (const q of p) { cx += q.x / p.length; cz += q.z / p.length } const A = area(p), R = Math.hypot(cx, cz), meta = (R < 900 ? 24000 + r() * 42000 : 90000 + r() * 160000) * FM.parc;
    if (prof > 2 && A < meta || p.length > 9) { hojas.push({ p, cx, cz, A }); return { hoja: hojas.length - 1 } }
    let mejor = 0, th = 0; for (const q of [th0, th0 + Math.PI / 2]) { const c = Math.cos(q), s = Math.sin(q); let a = 1e9, b = -1e9; for (const v of p) { const d = v.x * c + v.z * s; a = Math.min(a, d); b = Math.max(b, d) } if (b - a > mejor) { mejor = b - a; th = q } }
    th += (r() - .5) * .2; const nx = Math.cos(th), nz = Math.sin(th); let a = 1e9, b = -1e9; for (const v of p) { const d = v.x * nx + v.z * nz; a = Math.min(a, d); b = Math.max(b, d) }
    const c = prof === 0 ? -170 + r() * 60 : prof === 1 ? 120 + r() * 60 : a + (b - a) * (.36 + r() * .28), cam = prof < 2 || (prof < 7 && A > 4e5 && r() < .3) ? 1 : 0;
    return { nx, nz, c, a: parte(corta(p, nx, nz, c, 1, cam), prof + 1), b: parte(corta(p, nx, nz, c, -1, cam), prof + 1) };
  }
  const LR = LEJ + 60, raiz = parte([{ x: -LR, z: -LR, e: null }, { x: LR, z: -LR, e: null }, { x: LR, z: LR, e: null }, { x: -LR, z: LR, e: null }], 0);
  const warp = (x, z) => [x + (vn(x / 260 + 3, z / 260) - .5) * 24 + (vn(x / 60, z / 60 + 9) - .5) * 3, z + (vn(x / 260 + 40, z / 260 + 17) - .5) * 24 + (vn(x / 60 + 70, z / 60) - .5) * 3];
  const Q = { d: 0, c: 99, h: null }; // resultado reutilizado: distancia a la linde, distancia con signo al camino, parcela
  function donde(x, z) {
    const [a, b] = warp(x, z); return dondeW(a, b);
  }
  function dondeW(a, b) {
    let n = raiz; while (n.hoja === undefined) n = a * n.nx + b * n.nz >= n.c ? n.a : n.b;
    const h = hojas[n.hoja]; let d = 99, c = 99; for (const v of h.p) { const e = v.e; if (!e) continue; const s = a * e.nx + b * e.nz - e.c, q = Math.abs(s); if (e.cam) { if (q < Math.abs(c)) c = s; d = Math.min(d, Math.max(0, q - 2.2)) } else d = Math.min(d, q) }
    Q.d = d; Q.c = c; Q.h = h; return Q;
  }
  // cultivo, dirección de labor y tinte
  const c0 = FM.cult.map((q, i) => q * ES.cult[i]), sc = c0[0] + c0[1] + c0[2], CULT = Math.abs(sc - 1) < 1e-9 ? c0 : c0.map(q => q / sc);
  const cuenta = [0, 0, 0]; let idx = 0; const centro = donde(0, 0).h;
  hojas.map(h => [Math.hypot(h.cx, h.cz), h]).sort((a, b) => a[0] - b[0]).forEach(([R, h]) => {
    const w = CULT.map((q, i) => q * (1.1 - (cuenta[i] / (cuenta[0] + cuenta[1] + cuenta[2] + 1)) / q * .8) + r() * .22); let t = w.indexOf(Math.max(...w)); if (h === centro) t = 0; cuenta[t]++;
    let ml = 0, an = 0; for (let i = 0; i < h.p.length; i++) { const a = h.p[i], b = h.p[(i + 1) % h.p.length], l = Math.hypot(b.x - a.x, b.z - a.z); if (l > ml) { ml = l; an = Math.atan2(b.z - a.z, b.x - a.x) } }
    h.tipo = t; h.aq = Math.round(((an + Math.PI * 2) % Math.PI) / Math.PI * 256) % 256; h.ang = h.aq / 256 * Math.PI; h.tinte = r() * 255 | 0; h.cos = Math.cos(h.ang); h.sin = Math.sin(h.ang); h.idx = R < 1500 && idx < 250 ? ++idx : 0; h.R = R;
  });
    // recorre una rejilla de n x n píxeles sin calcular el ruido en cada uno (se interpola cada 8)
  function recorrer(n, x0, paso, fn) {
    const G = 8, m = Math.ceil(n / G) + 1, WX = new Float64Array(m * m), WZ = new Float64Array(m * m); for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const [a, b] = warp(x0 + (i * G + .5) * paso, x0 + (j * G + .5) * paso); WX[j * m + i] = a; WZ[j * m + i] = b }
    for (let j = 0; j < n; j++) { const jj = j >> 3, v = (j & 7) / G, z = x0 + (j + .5) * paso, ax = arroyoX(z), p = (arroyoX(z + 2) - arroyoX(z - 2)) / 4, ap = 1 / Math.sqrt(1 + p * p); for (let i = 0; i < n; i++) { const u = (i & 7) / G, k = jj * m + (i >> 3), f = A => (A[k] * (1 - u) + A[k + 1] * u) * (1 - v) + (A[k + m] * (1 - u) + A[k + m + 1] * u) * v, x = x0 + (i + .5) * paso; fn(i, j, x, z, dondeW(f(WX), f(WZ)), Math.abs(x - ax) * ap) } }
  }
  return { hondo, recorrer, T0, H, HH, W, hmin, hojas, donde, arroyoX, dArroyo };
}

// ================= qué hay en el campo (todo por semilla) =================
function poblar(M) {
  const { H, donde, arroyoX, dArroyo } = M, r = rng(29), perdederos = [], obstaculos = [], plantas = [], camas = [], cosas = { majanos: [], pacas: [], postes: [], palomar: null, nave: null, piedras: [] };
  const lejos = (l, x, z, d) => l.every(p => Math.hypot(p.x - x, p.z - z) > d), pon = (e, x, z, s, sy, ex) => plantas.push({ e, x, z, s, sy: sy || s, ry: r() * 6.283, c: .84 + r() * .32, t: r(), ...ex });
  const azar = R => [(r() - .5) * 2 * R, (r() - .5) * 2 * R];
  const busca = (R, ok, n = 4000) => { for (let i = 0; i < n; i++) { const [x, z] = azar(R); if (ok(x, z)) return [x, z] } return null };
  const linde = (x, z) => { for (let i = 0; i < 14; i++) { const h = 1.5, q = donde(x, z).d; if (q < .35) break; const gx = donde(x + h, z).d - q, gz = donde(x, z + h).d - q, g = Math.hypot(gx, gz) || 1; x -= gx / g * q; z -= gz / g * q } return [x, z] };
  // olivar: muchas parcelas del campo, labradas y con olivos en marco (se plantan más abajo)
  const marcoOl = (h, q, e, ok) => { let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (const p of h.p) { const u = p.x * h.cos + p.z * h.sin, v = -p.x * h.sin + p.z * h.cos; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v) }
    for (let u = u0 + e / 2; u < u1; u += e) for (let v = v0 + e / 2; v < v1; v += e) { const x = u * h.cos - v * h.sin + (q() - .5) * .8, z = u * h.sin + v * h.cos + (q() - .5) * .8, d = donde(x, z); if (d.h !== h || d.d < 4 || q() < .04 || (ok && !ok(x, z))) continue; plantas.push({ e: 'olivo', x, z, s: .62 + q() * .2, sy: .5 + q() * .14, ry: q() * 6.283, c: .86 + q() * .24, t: q() }) } };
  const olCampo = []; if (FI.olivares) { const q = rng(43), l = M.hojas.filter(h => h.R < 760 && h.A < 400000).sort((a, b) => a.R - b.R); for (const h of l) if (q() < FI.olivares) { h.tipo = 1; h.olivar = 1; olCampo.push(h) } }
  // perdederos: monte bajo, cañaveral, vivar en majano y linde espesa
  const sep = 200, libre = (x, z, d = sep) => Math.hypot(x, z) > 430 && Math.hypot(x, z) < 600 && lejos(perdederos, x, z, d);
  for (const z0 of [-480, 480].slice(0, FI.canas)) { for (let i = 0; i < 60; i++) { const z = z0 + (r() - .5) * 190, x = arroyoX(z); if (Math.hypot(x, z) < 575 && libre(x, z, 260)) { perdederos.push({ x, z, r: 11, tipo: 'monte', clase: 'cañaveral' }); break } } }
  for (const [tipo, n, R, D, cl] of FI.perd) for (let k = 0; k < n; k++) {
    let p = null; for (let s = 1; s > .5 && !p; s -= .12) p = busca(590, (x, z) => { if (Math.hypot(x, z) > 585 || !libre(x, z, sep * s) || dArroyo(x, z) < 45) return false; const q = donde(x, z); return Math.abs(q.c) > 24 && (tipo === 'linde' ? q.d < 5 : q.d > D && (q.h.tipo !== 1 || cl !== 'monte')) });
    if (!p) continue; if (tipo === 'linde') p = linde(...p); perdederos.push({ x: p[0], z: p[1], r: tipo === 'monte' ? R + r() * 6 : R, tipo, clase: cl || tipo });
  }
  const enP = (x, z, m) => perdederos.some(p => Math.hypot(p.x - x, p.z - z) < p.r + m);
  for (const p of perdederos) {
    if (['viña', 'olivar', 'chopera', 'girasol'].includes(p.clase)) { // plantíos en marco: cepas, olivos, chopos o tallos secos de girasol
      const an = donde(p.x, p.z).h.ang, ca = Math.cos(an), sa = Math.sin(an), [e1, e2] = { viña: [2.6, 2.6], olivar: [7.5, 7.5], chopera: [5, 5], girasol: [1.8, .75] }[p.clase];
      for (let u = -p.r; u <= p.r; u += e1) for (let v = -p.r; v <= p.r; v += e2) { const k = u * u + v * v, x = p.x + u * ca - v * sa, z = p.z + u * sa + v * ca; if (k > p.r * p.r * (.9 + .2 * vn(x / 9, z / 9)) || Math.abs(donde(x, z).c) < 4 || r() < .05) continue;
        if (p.clase === 'viña') pon('cepa', x + (r() - .5) * .2, z + (r() - .5) * .2, .42 + r() * .1, .5 + r() * .12); else if (p.clase === 'olivar') pon('olivo', x + (r() - .5) * .5, z + (r() - .5) * .5, .62 + r() * .2, .5 + r() * .14); else if (p.clase === 'chopera') pon('chopo', x + (r() - .5) * .6, z + (r() - .5) * .6, .75 + r() * .3); else if (r() < .55) pon('girasol', x + (r() - .5) * .2, z + (r() - .5) * .1, .9 + r() * .25, .85 + r() * .3, { ry: -an + (r() - .5) * .12 })}
    }
    if (p.clase === 'retamar') { const n = Math.round(p.r * p.r * .3); for (let i = 0; i < n; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * p.r * .98, k = r(); pon(k < .62 ? 'retama' : k < .85 ? 'romero' : 'jara', p.x + Math.cos(a) * d, p.z + Math.sin(a) * d * .85, .7 + r() * .6) } }
    if (p.clase === 'monte') { const n = Math.round(p.r * p.r * .27); for (let i = 0; i < n; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * p.r * .98, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d * .85, k = r(); if (k < .1) pon('chaparro', x, z, .42 + r() * .22, .34 + r() * .2); else pon(k < .38 ? 'lentisco' : k < .58 ? 'retama' : k < .8 ? 'jara' : 'romero', x, z, .8 + r() * .6) } for (let i = 0; i < 2; i++) { const a = r() * 6.28; pon('encina', p.x + Math.cos(a) * p.r * .5, p.z + Math.sin(a) * p.r * .5, .8 + r() * .35) } }
    if (p.tipo === 'linde') { const [x1, z1] = linde(p.x + 6, p.z + 6), l = Math.hypot(x1 - p.x, z1 - p.z) || 1, dx = (x1 - p.x) / l, dz = (z1 - p.z) / l; for (let i = -11; i <= 11; i++) { const [x, z] = linde(p.x + dx * i * 1.15, p.z + dz * i * 1.15), k = r(); pon(k < .62 ? 'zarza' : k < .85 ? 'lentisco' : 'retama', x + (r() - .5) * 1.6, z + (r() - .5) * 1.6, .75 + r() * .5); if (i % 5 === 0) pon('almendro', x + (r() - .5), z + (r() - .5), .5 + r() * .25) } }
    if (p.clase === 'cañaveral') for (let i = 0; i < 86; i++) { const z = p.z + (r() - .5) * 2 * p.r, x = arroyoX(z) + (r() - .5) * 11; if (Math.abs(x - arroyoX(z)) < 1.1) continue; pon('cana', x, z, .85 + r() * .4, .85 + r() * .4) }
    if (p.clase === 'majano') { cosas.majanos.push({ x: p.x, z: p.z, r: 3.4 + r() * 1.2, h: 1.5 + r() * .5 }); for (let i = 0; i < 5; i++) { const a = r() * 6.28, d = 4.2 + r() * 2.5; pon(r() < .6 ? 'retama' : 'romero', p.x + Math.cos(a) * d, p.z + Math.sin(a) * d, .5 + r() * .4) } }
    else if (p.clase === 'berrocal') { for (let i = 0; i < 26; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * p.r, s = (.45 + r() * r() * 1.5) * (1.15 - d / p.r * .5); cosas.piedras.push({ x: p.x + Math.cos(a) * d, z: p.z + Math.sin(a) * d, s, g: 1 }) } for (let i = 0; i < 8; i++) { const a = r() * 6.28, d = r() * p.r; pon(r() < .5 ? 'retama' : 'zarza', p.x + Math.cos(a) * d, p.z + Math.sin(a) * d, .5 + r() * .4) } }
    else if (p.tipo === 'vivar') { cosas.majanos.push({ x: p.x, z: p.z, r: 3 + r() * .8, h: 1.25 + r() * .35, vivar: 1 }); for (let i = 0; i < 7; i++) { const a = r() * 6.28, d = 3.2 + r() * 2; pon(r() < .5 ? 'zarza' : 'retama', p.x + Math.cos(a) * d, p.z + Math.sin(a) * d, .45 + r() * .35) } }
  }
  for (let i = 0; i < (FI.majanos || 5); i++) { const p = busca(630, (x, z) => { const q = donde(x, z); return q.d < 3 && Math.abs(q.c) > 8 && dArroyo(x, z) > 20 && !enP(x, z, 40) && lejos(cosas.majanos, x, z, FI.majanos ? 70 : 120) && Math.hypot(x, z) > 60 }); if (p) { const [x, z] = linde(...p); cosas.majanos.push({ x, z, r: 1.7 + r(), h: .8 + r() * .4 }) } }
  // edificios sueltos
  { const p = busca(420, (x, z) => { const q = donde(x, z), R = Math.hypot(x, z); return R > 190 && Math.abs(q.c) > 16 && Math.abs(q.c) < 26 && q.d > 9 && dArroyo(x, z) > 60 && !enP(x, z, 50) }); if (p) cosas.palomar = { x: p[0], z: p[1] } }
  { const pl = cosas.palomar || { x: 0, z: 0 }, p = busca(640, (x, z) => { const q = donde(x, z), R = Math.hypot(x, z); return R > 400 && Math.abs(q.c) > 20 && Math.abs(q.c) < 34 && q.d > 14 && dArroyo(x, z) > 60 && !enP(x, z, 60) && Math.hypot(x - pl.x, z - pl.z) > 300 }); if (p) cosas.nave = { x: p[0], z: p[1], ang: donde(...p).h.ang } }
  const edif = (x, z, m) => [cosas.palomar, cosas.nave].some(e => e && Math.hypot(e.x - x, e.z - z) < m);
  // línea eléctrica junto al camino principal
  const seguir = (x, z, c0, paso) => { for (let k = 0; k < 4; k++) { const e = paso / 4, c = donde(x, z).c, gx = donde(x + 1, z).c - c, gz = donde(x, z + 1).c - c, g = Math.hypot(gx, gz); if (g > 3 || g < .3) return null; x += (-gz / g * e + gx / g * (c0 - c)); z += (gx / g * e + gz / g * (c0 - c)) } return Math.abs(donde(x, z).c - c0) < 1.2 ? [x, z] : null };
  for (let k = 0; k < 8; k++) { const p = busca(300, (x, z) => Math.abs(donde(x, z).c - 5.4) < .4), P = []; if (p) for (const s of [1, -1]) { let q = p; const l = []; while (q && Math.max(Math.abs(q[0]), Math.abs(q[1])) < 690) { if (l.length || s > 0) l.push({ x: q[0], z: q[1] }); q = seguir(q[0], q[1], 5.4, 54 * s) } if (s > 0) P.push(...l); else P.unshift(...l.reverse()) } if (P.length > cosas.postes.length) cosas.postes = P }
  // pacas redondas olvidadas en algunos rastrojos
  { const ra = M.hojas.filter(h => h.tipo === 0 && h.idx && h.R < 560 && h.R > 130); for (let k = 0; k < 6 && ra.length; k++) { const h = ra.splice(r() * ra.length | 0, 1)[0]; for (let i = 0; i < 40 && cosas.pacas.filter(p => p.h === h).length < 7; i++) { const x = h.cx + (r() - .5) * 260, z = h.cz + (r() - .5) * 260, q = donde(x, z); if (q.h !== h || q.d < 9 || Math.max(Math.abs(x), Math.abs(z)) > 650 || !lejos(cosas.pacas, x, z, 22) || enP(x, z, 12) || edif(x, z, 24) || dArroyo(x, z) < 20) continue; cosas.pacas.push({ x, z, a: h.ang + (r() - .5) * .5, h }) } } }
  if (cosas.nave) for (let i = 0; i < 9; i++) { const n = cosas.nave, a = n.ang, u = -7 + (i % 5) * 1.62 + (i > 4 ? .8 : 0), v = 13; cosas.pacas.push({ x: n.x + Math.cos(a) * u - Math.sin(a) * v, z: n.z + Math.sin(a) * u + Math.cos(a) * v, a: a + Math.PI / 2, y: i > 4 ? 1.12 : 0, h: null }) }
  // árboles
  const arb = []; const planta = (e, x, z, s, sy) => { arb.push({ x, z }); pon(e, x, z, s, sy) };
  for (let i = 0; i < 1200 && arb.length < (FI.piedras ? 9 : 52); i++) { const [x, z] = azar(660), q = donde(x, z), d = q.d; if (d > 2.2 && d < 14 || Math.abs(q.c) < 5 || dArroyo(x, z) < 26 || enP(x, z, 12) || edif(x, z, 22) || Math.hypot(x, z) < 34 || !lejos(arb, x, z, 26) || !lejos(cosas.pacas, x, z, 8) || !lejos(cosas.postes, x, z, 9) || !lejos(cosas.majanos, x, z, 8)) continue; if (d > 14 && r() > .35) continue; planta('encina', x, z, 1.1 + r() * .65) }
  { // dehesa: un rincón de encinas viejas sobre una parcela
    const p = busca(520, (x, z) => Math.hypot(x, z) > 230 && dArroyo(x, z) > 130 && !enP(x, z, 60) && !edif(x, z, 90)); if (p) for (let i = 0, n = 0; i < 500 && n < 20; i++) { const x = p[0] + (r() - .5) * 170, z = p[1] + (r() - .5) * 170, q = donde(x, z); if (Math.hypot(x - p[0], z - p[1]) > 85 || Math.abs(q.c) < 6 || enP(x, z, 8) || !lejos(arb, x, z, 17) || !lejos(cosas.pacas, x, z, 8) || !lejos(cosas.postes, x, z, 8)) continue; planta('encina', x, z, 1.15 + r() * .7); n++ } }
  for (let k = 0; k < (FI.chopos ?? 4); k++) { // hileras de chopos en las lindes
    const p = busca(560, (x, z) => { const q = donde(x, z); return q.d < 4 && Math.abs(q.c) > 20 && Math.hypot(x, z) > 120 && dArroyo(x, z) > 60 && !enP(x, z, 25) && !edif(x, z, 25) }); if (!p) continue; const [x0, z0] = linde(...p), [x1, z1] = linde(x0 + 7, z0 + 7), l = Math.hypot(x1 - x0, z1 - z0); if (l < 2) continue; for (let i = -9; i <= 9; i++) { const [x, z] = linde(x0 + (x1 - x0) / l * i * 7.5, z0 + (z1 - z0) / l * i * 7.5), q = donde(x, z); if (q.d > 1 || Math.abs(q.c) < 6 || Math.max(Math.abs(x), Math.abs(z)) > 690 || dArroyo(x, z) < 12 || enP(x, z, 5) || edif(x, z, 18) || !lejos(arb, x, z, 4.5) || !lejos(cosas.majanos, x, z, 5) || r() < .1) continue; planta('chopo', x, z, .85 + r() * .4) } }
  for (let k = 0; k < 2; k++) { const p = busca(500, (x, z) => { const q = donde(x, z); return Math.abs(Math.abs(q.c) - 5) < 1 && dArroyo(x, z) > 50 && !enP(x, z, 30) && !edif(x, z, 30) }); if (!p) continue; let [x, z] = p; const c0 = donde(x, z).c > 0 ? -5.4 : 5.4; for (let i = 0; i < 15; i++) { const e = donde(x, z), cc = e.c, gx = donde(x + 1, z).c - cc, gz = donde(x, z + 1).c - cc, g = Math.hypot(gx, gz) || 1; x += -gz / g * 7 + gx / g * (c0 - cc); z += gx / g * 7 + gz / g * (c0 - cc); if (Math.abs(donde(x, z).c - c0) > 2 || enP(x, z, 5) || edif(x, z, 16) || dArroyo(x, z) < 12 || Math.max(Math.abs(x), Math.abs(z)) > 670 || !lejos(cosas.postes, x, z, 3)) continue; planta('almendro', x, z, .8 + r() * .4) } }
  for (let z = -690; z < 690; z += (6 + r() * 15) / (1 + (FI.soto || 0))) { if (vn(z / 70, 4) < .4 - .32 * (FI.soto || 0)) continue; for (const s of [-1, 1]) { if (r() < .4 - .3 * (FI.soto || 0)) continue; const x = arroyoX(z) + s * (3.2 + r() * 3.4), q = donde(x, z); if (Math.abs(q.c) < 6 || Math.abs(x) > 690) continue; const ch = r() < .8; planta(ch ? 'chopo' : 'almendro', x, z + (r() - .5) * 4, ch ? .7 + r() * .5 : .8 + r() * .4) } }
  for (let z = -690; z < 690; z += (3 + r() * 9) / (1 + 1.5 * (FI.soto || 0))) { const x = arroyoX(z) + (r() < .5 ? -1 : 1) * (2.2 + r() * 4), k = r(); if (Math.abs(donde(x, z).c) < 5 || Math.abs(x) > 690) continue; pon(k < .5 ? 'zarza' : k < .8 ? 'cana' : 'retama', x, z, .6 + r() * .5) }
  for (let i = 0; i < 2600 && i < (FI.piedras ? 900 : 420); i++) { const [a, b] = azar(680), [x, z] = linde(a, b), q = donde(x, z), k = r(); if (Math.abs(q.c) < 3.4 || q.d > 1 || Math.abs(x) > 690 || Math.abs(z) > 690 || dArroyo(x, z) < 6 || !lejos(cosas.postes, x, z, 2)) continue; if (vn(x / 45 + 9, z / 45) < .45) continue; pon(k < .35 ? 'retama' : k < .6 ? 'romero' : k < .8 ? 'zarza' : 'lentisco', x, z, .45 + r() * .5) }
  { // lo propio de cada finca (con su propio azar: la llanura queda igual)
    const q = rng(47), G = new Map(), gk = (x, z) => Math.floor(x / 20) * 4096 + Math.floor(z / 20), gpon = (x, z) => { const k = gk(x, z); let a = G.get(k); if (!a) G.set(k, a = []); a.push(x, z) }, glibre = (x, z, d) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const a = G.get(gk(x + i * 20, z + j * 20)); if (a) for (let k = 0; k < a.length; k += 2) if (Math.hypot(a[k] - x, a[k + 1] - z) < d) return false } return true };
    for (const a of arb) gpon(a.x, a.z);
    if (FI.encinas) for (let i = 0; i < FI.encinas * 4; i++) { // dehesa: encinas sueltas por todo el campo, más claras en las parcelas grandes de labor
      const x = (q() - .5) * 2800, z = (q() - .5) * 2800, R = Math.max(Math.abs(x), Math.abs(z)), dd = q(); if (R > 1400 || Math.hypot(x, z) < 40) continue; const e = donde(x, z), dmin = 19 + 16 * vn(x / 300 + 4, z / 300 + 8);
      if (Math.abs(e.c) < 6 || e.d < 3 || dArroyo(x, z) < 10 || enP(x, z, 9) || edif(x, z, 20) || !lejos(cosas.pacas, x, z, 8) || !lejos(cosas.postes, x, z, 6) || !lejos(cosas.majanos, x, z, 7) || !glibre(x, z, dmin)) continue;
      gpon(x, z); arb.push({ x, z }); pon('encina', x, z, 1.05 + q() * .75 * (.6 + dd * .4), 0, R > L ? { lej: 1 } : undefined);
    }
    if (FI.berrocal) for (let i = 0; i < 40; i++) { const x = (q() - .5) * 1300, z = (q() - .5) * 1300; if (Math.hypot(x, z) < 80) continue; const e = donde(x, z); if (Math.abs(e.c) < 8 || e.d < 4 || enP(x, z, 12) || edif(x, z, 20) || !glibre(x, z, 6)) continue; const n = 2 + (q() * 4 | 0); for (let k = 0; k < n; k++) cosas.piedras.push({ x: x + (q() - .5) * 5, z: z + (q() - .5) * 5, s: .35 + q() * q() * 1.1, g: 1 }) } // bolos de granito sueltos
    if (FI.piedras) for (let i = 0; i < 700; i++) { const x = (q() - .5) * 1360, z = (q() - .5) * 1360; if (Math.hypot(x, z) < 50) continue; const e = donde(x, z); if (Math.abs(e.c) < 4 || enP(x, z, 6) || edif(x, z, 12) || !glibre(x, z, 2.5)) continue; cosas.piedras.push({ x, z, s: .18 + q() * q() * .55, g: 0 }) } // cantos de caliza por el páramo
    for (const o of olCampo) marcoOl(o, q, 9, (x, z) => !enP(x, z, 3) && !edif(x, z, 14) && lejos(cosas.postes, x, z, 3) && lejos(cosas.majanos, x, z, 5) && lejos(cosas.pacas, x, z, 4) && Math.hypot(x, z) > 25);
  }
  // arbolado lejano, solo siluetas
  for (let i = 0; i < 6500; i++) { const [x, z] = azar(2200), R = Math.max(Math.abs(x), Math.abs(z)); if (R < 730) continue; const q = donde(x, z), bosque = vn(x / 260 + 60, z / 260 + 4) > (FI.encinas ? .5 : FI.piedras ? .78 : .66); if (dArroyo(x, z) < 9) { pon('chopo', x, z, .8 + r() * .5); continue } if (!bosque && !(q.d < 5 && r() < .55) || Math.hypot(x - PUEBLO.x, z - PUEBLO.z) < 210) continue; pon(!bosque && vn(x / 170, z / 170 + 30) > .6 ? 'chopo' : 'encina', x, z, 1.05 + r() * .7, 0, { lej: 1 }) }
  for (const p of plantas) if (Math.max(Math.abs(p.x), Math.abs(p.z)) < L) { const t = { encina: .4, chopo: .22, almendro: .17, olivo: .3 }[p.e]; if (t) obstaculos.push({ x: p.x, z: p.z, r: t * p.s + .05, tipo: 'arbol', especie: p.e }) }
  for (const m of cosas.majanos) obstaculos.push({ x: m.x, z: m.z, r: m.r * .92, tipo: 'majano' }); for (const p of cosas.piedras) if (p.s > .4) obstaculos.push({ x: p.x, z: p.z, r: p.s * .85, tipo: 'piedra', alto: p.s > .8 }); for (const p of cosas.pacas) if (!p.y) obstaculos.push({ x: p.x, z: p.z, r: .85, tipo: 'paca', alto: true }); for (const p of cosas.postes) obstaculos.push({ x: p.x, z: p.z, r: .2, tipo: 'poste' });
  if (cosas.palomar) obstaculos.push({ x: cosas.palomar.x, z: cosas.palomar.z, r: 4.8, tipo: 'edificio', alto: true });
  if (cosas.nave) { const n = cosas.nave; for (let u = -9; u <= 9; u += 4.5) for (const v of [-3.4, 3.4]) obstaculos.push({ x: n.x + Math.cos(n.ang) * u - Math.sin(n.ang) * v, z: n.z + Math.sin(n.ang) * u + Math.cos(n.ang) * v, r: 3.2, tipo: 'edificio', alto: true }) }
  // camas: en la hoja, lejos de los perdederos para que haya carrera
  const GO = new Map(); for (const o of obstaculos) { const k = Math.floor(o.x / 16) * 4096 + Math.floor(o.z / 16); let a = GO.get(k); if (!a) GO.set(k, a = []); a.push(o) }
  const obsLibre = (x, z, d) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const a = GO.get(Math.floor(x / 16 + i) * 4096 + Math.floor(z / 16 + j)); if (a) for (const o of a) if (Math.hypot(o.x - x, o.z - z) <= d) return false } return true }, dObs = FI.olivares ? 3.2 : 6;
  for (let s = 52; s > 22 && camas.length < 72; s -= 8) for (let i = 0; i < 1800 && camas.length < 72; i++) { const [x, z] = azar(360), q = donde(x, z), R = Math.hypot(x, z), cl = i % 3, da = dArroyo(x, z); if (R > (cl === 2 ? 370 : 330) || R < 70 || (cl === 1 ? q.d < 2.2 || q.d > 6 || Math.abs(q.c) < 9 : q.d < 13 || Math.abs(q.c) < 15) || (cl === 2 ? da < 8 || da > 22 : da < 34) || enP(x, z, 75) || edif(x, z, 45) || !lejos(camas, x, z, s) || !obsLibre(x, z, dObs)) continue; camas.push({ x, z }) }
  { // olivares fuera del campo de juego, en marco real de 8 m, con la tierra labrada entre los pies
    const q = rng(41), l = M.hojas.filter(h => !h.olivar && h.R > 700 && h.R < 1400 && h.A > 14000 && h.A < 170000 && h.p.every((p, i) => { const b = h.p[(i + 1) % h.p.length]; return Math.hypot(p.x, p.z) > 680 && Math.hypot((p.x + b.x) / 2, (p.z + b.z) / 2) > 680 }) && Math.hypot(h.cx - PUEBLO.x, h.cz - PUEBLO.z) > 240 && Math.hypot(h.cx - CERRO.x, h.cz - CERRO.z) > 300);
    for (let k = 0; k < (FI.olivares ? 14 : 6) && l.length; k++) { const h = l.splice(q() * l.length | 0, 1)[0]; h.tipo = 1; h.olivar = 1; (cosas.olivares = cosas.olivares || []).push({ x: h.cx, z: h.cz }); marcoOl(h, q, 8) }
  }
  for (const h of olCampo) (cosas.olivares = cosas.olivares || []).push({ x: h.cx, z: h.cz });
  return { perdederos, obstaculos, plantas, camas, cosas };
}
// ================= plantas (geometría propia, adaptada de la Montería) =================
const NC = 4, FRAC = .3, DLEJOS = .16;
const CEL = { encina: [0, 0], encina2: [1, 0], lentisco: [2, 0], jara: [3, 0], retama: [0, 1], romero: [1, 1], zarza: [2, 1], ramas: [3, 1], ramas2: [0, 2], cana: [1, 2], hierba: [2, 2], hierba2: [3, 2], densa: [0, 3], seco: [1, 3], rastrojo: [2, 3], siembra: [3, 3] };
// aC: base del ramillete (o uv de corteza en la madera). aD: orden, oclusión, flexión, material (0 hoja, 1-5 cortezas)
function malla() {
  const P = [], N = [], U = [], C = [], D = [], I = [];
  const v = (p, n, u, w, c, d) => { P.push(p[0], p[1], p[2]); N.push(n[0], n[1], n[2]); U.push(u, w); C.push(c[0], c[1], c[2]); D.push(d[0], d[1], d[2], d[3]); return P.length / 3 - 1 };
  return { v, I, cerrar(THREE) { const g = new THREE.BufferGeometry(), s = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); s('position', P, 3); s('normal', N, 3); s('uv', U, 2); s('aC', C, 3); s('aD', D, 4); g.setIndex(I); return g } };
}
const sum = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const uni = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l] };
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const esf = r => { let x, y, z, l; do { x = r() * 2 - 1; y = r() * 2 - 1; z = r() * 2 - 1; l = x * x + y * y + z * z } while (l > 1 || l < .01); l = Math.sqrt(l); return [x / l, y / l, z / l] };
// tubo por puntos; corteza: 1 encina, 2 corcho, 3 descorchado, 4 tallo pardo, 5 sarmiento de zarza
function tubo(G, pts, rad, seg, tipo, ao, rep, flex = 0) {
  let L = 0, base = -1; const n = pts.length, ref = [1, 0, .13];
  for (let i = 0; i < n; i++) {
    const d = uni(sum(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)], -1)), s = uni(cruz(d, ref)), t = cruz(s, d); let ini = -1; if (i) L += Math.hypot(...sum(pts[i], pts[i - 1], -1));
    for (let k = 0; k <= seg; k++) {
      const a = k / seg * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), nn = [s[0] * ca + t[0] * sa, s[1] * ca + t[1] * sa, s[2] * ca + t[2] * sa];
      const id = G.v(sum(pts[i], nn, rad[i] * (1 + (rep > 1 ? .09 * Math.sin(a * 3 + i * 1.7) : 0))), nn, 3.5 / 4, 3.5 / 4, [k / seg * rep, L / 1.1, 0], [-1, ao(pts[i]), flex * i / n, typeof tipo === 'function' ? tipo(pts[i]) : tipo]); if (!k) ini = id;
    }
    if (i) for (let k = 0; k < seg; k++) { const p = base + k, q = ini + k; G.I.push(p, p + 1, q, q, p + 1, q + 1) }
    base = ini;
  }
}
// ramillete: tarjeta curvada que nace en B y crece hacia D; normal = normal de volumen
function carta(G, B, D, S, lar, anc, cel, orden, ao, flex, normal, r, comba) {
  const Nc = uni(cruz(S, D)), e = .022, u0 = (cel[0] + e) / NC, u1 = (cel[0] + 1 - e) / NC, v0 = (cel[1] + e) / NC, v1 = (cel[1] + 1 - e) / NC, ids = [], inv = r() < .5;
  for (let i = 0; i < 3; i++) { const t = i / 2, p = sum(sum(B, D, lar * t), Nc, -comba * lar * t * t); for (const s of [-1, 1]) ids.push(G.v(sum(p, S, s * anc * .5), uni(sum(normal, S, s * .22)), (s < 0) === inv ? u0 : u1, v1 + (v0 - v1) * t, B, [orden, ao, flex * (.35 + t), 0])) }
  for (let k = 0; k < 4; k += 2) G.I.push(ids[k], ids[k + 1], ids[k + 2], ids[k + 2], ids[k + 1], ids[k + 3]);
}
// relleno oscuro interior: tapa la luz y ahorra repintado
function nucleo(G, c, rx, ry, cel, det, semilla, ao) {
  const t = (1 + Math.sqrt(5)) / 2, V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(uni); let F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  for (let d = 0; d < det; d++) { const F2 = [], m = (p, q) => { V.push(uni(sum(V[p], V[q]))); return V.length - 1 }; for (const [a, b, e] of F) { const x = m(a, b), y = m(b, e), z = m(e, a); F2.push([a, x, z], [b, y, x], [e, z, y], [x, y, z]) } F = F2 }
  for (const f of F) G.I.push(...f.map((k, i) => { const n = V[k], h = .78 + .44 * hsh(Math.round(n[0] * 50) + semilla, Math.round(n[1] * 50) * 77 + Math.round(n[2] * 50)), p = [c[0] + n[0] * rx * h, c[1] + n[1] * ry * h, c[2] + n[2] * rx * h]; return G.v(p, n, (cel[0] + [.04, .96, .5][i]) / NC, (cel[1] + [.04, .1, .96][i]) / NC, p, [-1, ao, 0, 0]) }));
}
const NA = 760, nMedia = n => Math.round(n * FRAC * 1.1);
function arbol(THREE, semilla, corcho, cerca) {
  const r = rng(semilla), G = malla(), lx = (r() - .5) * .42, lz = (r() - .5) * .42, hf = 1.95 + r() * .3;
  const tipo = corcho ? p => p[1] < 1.72 && Math.hypot(p[0], p[2]) < .6 ? 3 : 2 : 1, aoM = p => lim(1.05 - sst(1.5, 3.4, p[1]) * .6, .3, 1) * (.72 + .28 * sst(0, .5, p[1]));
  // tronco: pie ensanchado y derecho hasta la cruz (la colisión del juego es un cilindro vertical)
  const T = [[0, -.45, 0], [0, 0, 0], [lx * .12, .35, lz * .12], [lx * .35 + (r() - .5) * .07, .95, lz * .35 + (r() - .5) * .07], [lx * .7, 1.5, lz * .7], [lx, hf, lz]];
  tubo(G, T, [.56, .43, .335, .295, .28, .29], cerca ? 11 : 6, tipo, aoM, 3);
  const cm = [], nb = 4 + (r() * 2 | 0), a0 = r() * 6.28;
  for (let i = 0; i < nb; i++) {
    const a = a0 + (i + (r() - .5) * .5) / nb * 6.283, R = 1.35 + r() * .75, h = 3.0 + r() * .75, ca = Math.cos(a), sa = Math.sin(a), c = [lx + ca * R, h, lz + sa * R];
    const m1 = [lx + ca * R * .28, hf + .42 + r() * .15, lz + sa * R * .28], m2 = [lx + ca * R * .66 + (r() - .5) * .25, hf + (h - hf) * .72, lz + sa * R * .66 + (r() - .5) * .25];
    tubo(G, [[lx * .9, hf - .22, lz * .9], m1, m2, c], [.21, .155, .1, .045], cerca ? 7 : 4, corcho ? 2 : 1, aoM, 1); cm.push([c, 1.02 + r() * .3, .95 + r() * .25]);
    const b = a + (i % 2 ? .62 : -.62), c2 = [lx + Math.cos(b) * R * 1.12, h - .35 + r() * .75, lz + Math.sin(b) * R * 1.12], rr = r();
    if (cerca) tubo(G, [m1, [(m1[0] + c2[0]) / 2, (m1[1] + c2[1]) / 2 + .12, (m1[2] + c2[2]) / 2], c2], [.1, .07, .03], 5, 1, aoM, 1); cm.push([c2, .78 + rr * .3, .7 + rr * .25]);
    for (let k = 0; k < 3; k++) { const q = sum(m2, [(r() - .5) * 1.3, .3 + r() * .6, (r() - .5) * 1.3]); if (cerca) tubo(G, [m2, q], [.05, .018], 4, 1, aoM, 1) }
  }
  cm.push([[lx + (r() - .5) * .5, 4.3 + r() * .35, lz + (r() - .5) * .5], 1.25, 1.0], [[lx, 3.55, lz], 1.4, .95], [[lx + Math.cos(a0 + .8) * .95, 4.05 + r() * .3, lz + Math.sin(a0 + .8) * .95], 1.0, .9], [[lx + Math.cos(a0 + 3.6) * .95, 4.0 + r() * .3, lz + Math.sin(a0 + 3.6) * .95], 1.0, .9]);
  tubo(G, [[lx, hf - .2, lz], [lx * 1.1, 3.2, lz], cm[cm.length - 4][0]], [.2, .12, .04], cerca ? 6 : 4, corcho ? 2 : 1, aoM, 1);
  cm.forEach(([c, a, b], i) => nucleo(G, c, a * .4, b * .38, CEL.densa, cerca ? 1 : 0, semilla * 13 + i, .4));
  const q = rng(semilla + 900), cen = [lx, 3.05, lz], total = cm.reduce((s, c) => s + c[1] * c[1], 0), n = cerca ? NA : nMedia(NA);
  for (let k = 0; k < n; k++) {
    let w = q() * total, i = 0; while (i < cm.length - 1 && (w -= cm[i][1] * cm[i][1]) > 0) i++;
    const [c, a, b] = cm[i], o = esf(q); if (o[1] < -.7) o[1] *= -.8; const f = .62 + .36 * Math.sqrt(q()), p = [c[0] + o[0] * a * f, c[1] + o[1] * b * f, c[2] + o[2] * a * f];
    const D = uni(sum(sum([o[0] * .75, o[1] * .55 + .12, o[2] * .75], esf(q), .85), [0, -.12, 0])), S = uni(cruz(D, sum(o, esf(q), .55))), lar = .68 + q() * .38, B = sum(p, D, -lar * .5);
    const fue = uni([p[0] - cen[0], (p[1] - cen[1]) * 1.25, p[2] - cen[2]]), no = uni(sum(sum(o, fue, 1.1), [0, .25, 0]));
    const rr = Math.hypot(p[0] - cen[0], (p[1] - cen[1]) * 1.6, p[2] - cen[2]) / 2.5, ao = lim((.34 + .66 * sst(.45, 1, rr)) * (.55 + .45 * sst(2.5, 4, p[1])) * (.62 + .38 * sst(.65, .95, f)), .12, 1);
    carta(G, B, D, S, lar, lar * .98, q() < .55 ? CEL.encina : CEL.encina2, k / NA, ao, .035, no, q, .12);
  }
  return G.cerrar(THREE);
}
const MATAS = {
  jara: { rx: .78, ry: .86, n: 190, lar: .56, cel: ['jara'], alza: .95, tallos: 11, tipo: 4, flex: .05, nuc: 0 },
  lentisco: { rx: 1.2, ry: .92, n: 260, lar: .55, cel: ['lentisco'], alza: .3, tallos: 7, tipo: 4, flex: .03, nuc: .52 },
  zarza: { rx: 1.75, ry: .95, n: 330, lar: .68, cel: ['zarza'], alza: .12, tallos: 15, tipo: 5, flex: .04, nuc: .5, arcos: 1 },
  retama: { rx: .62, ry: 1.0, n: 64, lar: 1.45, cel: ['retama'], alza: 1, tallos: 9, tipo: 4, flex: .11, nuc: 0, haz: 1 },
  romero: { rx: .48, ry: .42, n: 70, lar: .5, cel: ['romero'], alza: .9, tallos: 4, tipo: 4, flex: .03, nuc: 0 },
};
function mata(THREE, semilla, o, cerca) {
  const r = rng(semilla), G = malla(), cy = o.ry * .72, lob = []; for (let i = 0; i < 6; i++) lob.push([r() * 6.28, .78 + r() * .44, .8 + r() * .38]);
  const bulto = (a, i) => { let s = 0, t = 0; for (const l of lob) { const w = Math.pow(.5 + .5 * Math.cos(a - l[0]), 6) + .02; s += w * l[i]; t += w } return s / t };
  for (let i = 0; i < o.tallos; i++) {
    const a = r() * 6.28, f = .45 + r() * .5, ca = Math.cos(a) * bulto(a, 1), sa = Math.sin(a) * bulto(a, 1), h = o.ry * (o.arcos ? .95 + r() * .4 : .6 + r() * .35), R = o.rx * (.75 + r() * .5), q = [];
    if (o.arcos) for (let k = 0; k <= 11; k++) { const t = k / 11; q.push([ca * R * t, Math.sin(Math.PI * Math.min(1, t * .86 + .02)) * h, sa * R * t]) }
    else for (let k = 0; k <= 3; k++) { const t = k / 3, e = .08 + o.rx * f * Math.pow(t, .8); q.push([ca * e, -.08 + h * t, sa * e]) }
    if (cerca || i < 5) tubo(G, cerca ? q : [q[0], q[q.length >> 1], q[q.length - 1]], cerca ? q.map((_, k) => (o.arcos ? .008 : .015) * (1.15 - k / q.length)) : [.02, .016, .008], cerca ? 4 : 3, o.tipo, p => .35 + .6 * sst(.1, 1.2, p[1] / o.ry), 1, o.flex);
  }
  if (o.nuc) nucleo(G, [0, cy * .9, 0], o.rx * o.nuc, o.ry * o.nuc, CEL.densa, cerca ? 1 : 0, semilla, .3);
  const q = rng(semilla + 900), n = cerca ? o.n : nMedia(o.n);
  for (let k = 0; k < n; k++) {
    let B, D, S, no, ao, lar = o.lar * (.78 + q() * .45);
    if (o.haz) { // varillas que salen de la cepa
      const a = q() * 6.28, f = Math.sqrt(q()), inc = .62 * f * f + .08, g = q() * 6.28; D = uni([Math.cos(a) * inc, 1, Math.sin(a) * inc]); B = [Math.cos(a) * .2 * f, -.06 + q() * .22, Math.sin(a) * .2 * f];
      S = uni(cruz(D, [Math.cos(g), .05, Math.sin(g)])); no = uni([Math.cos(a) * (.4 + f), .7, Math.sin(a) * (.4 + f)]); ao = .5 + .5 * f;
    } else {
      const e = esf(q); if (e[1] < 0) e[1] *= .75; const a = Math.atan2(e[2], e[0]), f = .6 + .4 * Math.sqrt(q()), bx = bulto(a, 1), by = bulto(a, 2), p = [e[0] * o.rx * .92 * bx * f, Math.max(.06, cy + e[1] * o.ry * .78 * by * f), e[2] * o.rx * .92 * bx * f];
      D = uni(sum([e[0] * .8, e[1] * .5 + o.alza, e[2] * .8], esf(q), .6)); S = uni(cruz(D, sum(e, esf(q), .6))); B = sum(p, D, -lar * .5); if (B[1] < -.1) B[1] = -.1;
      no = uni([p[0] / o.rx, (p[1] - cy * .35) / o.ry, p[2] / o.rx]); ao = lim((.3 + .7 * sst(.05, 1.25, p[1] / o.ry)) * (.5 + .5 * sst(.62, .95, f)), .12, 1);
    }
    carta(G, B, D, S, lar, lar * (o.haz ? .8 : .95), CEL[o.cel[q() * o.cel.length | 0]], k / o.n, ao, o.flex, no, q, o.haz ? .1 : .14);
  }
  return G.cerrar(THREE);
}

// árbol sin hoja: chopo (alto, ramas pegadas al tronco) o almendro (bajo, copa abierta)
function pelado(THREE, semilla, o, cerca) {
  const r = rng(semilla), G = malla(), puntas = [], ao = p => .55 + .45 * sst(0, 1.2, p[1]);
  const rama = (p, d, l, w, prof) => {
    const n = cerca ? 4 : 2, q = [p], rd = [w]; let a = p, e = d; for (let i = 1; i <= n; i++) { e = uni(sum(sum(e, esf(r), o.nudo), [0, o.sube, 0])); a = sum(a, e, l / n); q.push(a); rd.push(w * (1 - .62 * i / n)) }
    if (cerca || prof < 2) tubo(G, q, rd, cerca ? (prof ? 4 : 7) : 3, o.tipo, ao, prof ? 1 : 2, prof * .4);
    if (prof >= o.prof) { for (let i = 1; i <= n; i++) puntas.push([q[i], e, prof]); return }
    const m = o.hijas - prof; for (let i = 0; i < m; i++) { const k = Math.min(n, 1 + Math.floor(n * (i + r()) / m)), b = uni(sum(e, uni([r() - .5, (r() - .5) * .4 + o.alza, r() - .5]), o.abre)); rama(q[k], b, l * (.55 + r() * .25), rd[k] * .72, prof + 1) }
    puntas.push([a, e, prof]);
  };
  if (o.chopo) { // guía única con ramas por todo lo alto
    const T = [], R = [], n = cerca ? 9 : 5; for (let i = 0; i <= n; i++) { const t = i / n; T.push([Math.sin(t * 3 + semilla) * .16, -.3 + t * o.alto, Math.cos(t * 2.3 + semilla) * .16 - .16]); R.push(.2 * (1 - t * .93) + .012) } tubo(G, T, R, cerca ? 8 : 5, o.tipo, ao, 2);
    const m = 30; for (let i = 0; i < m; i++) { const t = .2 + .74 * (i + r()) / m, a = i * 2.4 + r(), y = -.3 + t * o.alto, l = (1.9 - 1.25 * t) * (.8 + r() * .5), d = uni([Math.cos(a) * .62, 1, Math.sin(a) * .62]), p = [Math.sin(t * 3 + semilla) * .16, y, Math.cos(t * 2.3 + semilla) * .16 - .16], q = sum(p, d, l); if (cerca) tubo(G, [p, sum(p, d, l * .5), sum(q, [0, .15, 0])], [.045 * (1.25 - t), .03 * (1.25 - t), .008], 4, o.tipo, ao, 1, .4); for (let k = 1; k <= 3; k++) puntas.push([sum(p, d, l * k / 3), d, 2]) }
    puntas.push([[0, o.alto - .3, 0], [0, 1, 0], 2], [[0, o.alto - .9, 0], [0, 1, 0], 2]);
  } else { const inc = r() * .3; tubo(G, [[0, -.3, 0], [0, .05, 0], [inc * .3, .7, 0], [inc, o.tronco, 0]], [.27, .19, .15, .145], cerca ? 8 : 5, o.tipo, ao, 2); const a0 = r() * 6; for (let i = 0; i < 5; i++) { const a = a0 + i * 1.257 + r() * .4; rama([inc, o.tronco - .1, 0], uni([Math.cos(a), .75 + r() * .5, Math.sin(a)]), 1.35 + r() * .4, .1, 0) } }
  const q = rng(semilla + 900), n = cerca ? o.n : nMedia(o.n);
  for (let k = 0; k < n; k++) { const [p, e] = puntas[q() * puntas.length | 0], D = uni(sum(sum(e, esf(q), o.chopo ? .35 : .8), [0, .15, 0])), S = uni(cruz(D, esf(q))), lar = o.lar * (.7 + q() * .55); carta(G, sum(p, D, -lar * .12), D, S, lar, lar, o.chopo ? CEL.ramas2 : CEL.ramas, k / o.n, .85, .05, uni(sum(D, [0, .6, 0])), q, .05) }
  return G.cerrar(THREE);
}
const PELADOS = {
  chopo: { chopo: 1, alto: 12.5, n: 210, lar: 1.55, tipo: 2, prof: 1 },
  cepa: { tronco: .7, n: 34, lar: .42, tipo: 4, prof: 1, hijas: 2, abre: .8, alza: .55, nudo: .45, sube: .12 },
  almendro: { tronco: 1.15, n: 230, lar: .95, tipo: 4, prof: 2, hijas: 4, abre: .85, alza: .15, nudo: .3, sube: .06 },
};
// olivo: dos o tres troncos retorcidos que salen de una cepa ancha y copa abierta, de hoja pequeña
const NO = 680;
function olivo(THREE, semilla, cerca) {
  const r = rng(semilla), G = malla(), aoM = p => lim(1.05 - sst(1.3, 3.1, p[1]) * .55, .3, 1) * (.68 + .32 * sst(0, .45, p[1])), nt = 2 + (r() * 2 | 0), a0 = r() * 6.28, cm = [], tope = [];
  tubo(G, [[0, -.4, 0], [0, .02, 0], [0, .22, 0]], [.62, .5, .36], cerca ? 12 : 6, 1, aoM, 4); // cepa
  for (let t = 0; t < nt; t++) {
    const a = a0 + t / nt * 6.283 + (r() - .5) * .7, inc = .32 + r() * .3, alto = 1.25 + r() * .55, n = cerca ? 9 : 4, fz = r() * 6.28, P = [], R = [];
    for (let i = 0; i <= n; i++) { const q = i / n, d = inc * q * 1.25; P.push([Math.cos(a) * d + Math.sin(q * 5.2 + fz) * .13 * q, .1 + q * alto, Math.sin(a) * d + Math.cos(q * 4.3 + fz) * .13 * q]); R.push((.27 - .12 * q) * (1 + .2 * Math.sin(q * 11 + t * 3 + fz)) * (nt > 2 ? .85 : 1)) }
    tubo(G, P, R, cerca ? 9 : 5, 1, aoM, 3); tope.push([P[n], a]);
  }
  for (const [b, a] of tope) for (let k = 0; k < 3; k++) {
    const g = a + (k - 1) * .85 + (r() - .5) * .4, R = .9 + r() * .8, h = 2.35 + r() * .9, c = [Math.cos(g) * R, h, Math.sin(g) * R], m = [(b[0] + c[0]) * .5 + (r() - .5) * .25, (b[1] + c[1]) * .5 + .2, (b[2] + c[2]) * .5 + (r() - .5) * .25];
    tubo(G, [b, m, c], [.11, .07, .03], cerca ? 6 : 4, 1, aoM, 1); cm.push([c, .62 + r() * .3, .5 + r() * .2]);
    if (cerca) for (let j = 0; j < 2; j++) { const q = sum(c, [(r() - .5) * 1.1, .2 + r() * .4, (r() - .5) * 1.1]); tubo(G, [m, c, q], [.04, .025, .01], 4, 1, aoM, 1) }
  }
  cm.push([[(r() - .5) * .4, 3.35 + r() * .3, (r() - .5) * .4], .85, .55]);
  cm.forEach(([c, a, b], i) => nucleo(G, c, a * .3, b * .3, CEL.densa, 0, semilla * 17 + i, .45));
  const q = rng(semilla + 900), cen = [0, 2.7, 0], total = cm.reduce((s, c) => s + c[1] * c[1], 0), n = cerca ? NO : nMedia(NO);
  for (let k = 0; k < n; k++) {
    let w = q() * total, i = 0; while (i < cm.length - 1 && (w -= cm[i][1] * cm[i][1]) > 0) i++;
    const [c, a, b] = cm[i], o = esf(q); if (o[1] < -.6) o[1] *= -.7; const f = .55 + .45 * Math.sqrt(q()), p = [c[0] + o[0] * a * f, c[1] + o[1] * b * f, c[2] + o[2] * a * f];
    const D = uni(sum(sum([o[0] * .8, o[1] * .5 + .05, o[2] * .8], esf(q), .9), [0, -.18, 0])), S = uni(cruz(D, sum(o, esf(q), .55))), lar = .42 + q() * .26, B = sum(p, D, -lar * .5);
    const no = uni(sum(sum(o, uni([p[0] - cen[0], (p[1] - cen[1]) * 1.3, p[2] - cen[2]]), 1.1), [0, .3, 0])), rr = Math.hypot(p[0], (p[1] - cen[1]) * 1.6, p[2]) / 2.2, ao = lim((.4 + .6 * sst(.4, 1, rr)) * (.6 + .4 * sst(2.2, 3.4, p[1])), .15, 1);
    carta(G, B, D, S, lar, lar * .56, q() < .5 ? CEL.encina : CEL.encina2, k / NO, ao, .045, no, q, .1); // ramillete estrecho: la hoja de encina estirada parece la hoja larga y fina del olivo
  }
  return G.cerrar(THREE);
}
// girasol cosechado: tallos secos de una fila, unos rectos y otros quebrados, con alguna cabeza caída
const NGI = 3;
function girasol(THREE, semilla, cerca) {
  const r = rng(semilla), G = malla(), ao = p => .5 + .5 * sst(0, .9, p[1]);
  for (let i = 0; i < 6; i++) {
    const x = -.85 + i * .34 + (r() - .5) * .1, z = (r() - .5) * .08, h = .3 + r() * .5, ti = (r() - .5) * .5, tz = (r() - .5) * .35, roto = r() < .35, P = [[x, -.05, z]], n = cerca ? 4 : 2;
    for (let k = 1; k <= n; k++) { const t = k / n; let p = [x + ti * h * t, h * t, z + tz * h * t]; if (roto && t > .6) { const e = (t - .6) * h; p = [x + ti * h * .6 + e * .9, h * .6 + e * -.35, z + tz * h * .6 + e * .2] } P.push(p) }
    tubo(G, P, P.map((_, k) => (.011 - .005 * k / n) * (1 + r() * .3)), cerca ? 5 : 3, 4, ao, 1, .04);
    if (h > .62 && r() < .5) { const c = P[n], d = uni([ti * .3 + (r() - .5) * .3, -1.6, tz * .3 + (r() - .5) * .3]), rc = .045 + r() * .035; tubo(G, [sum(c, d, -.015), sum(c, d, .012), sum(c, d, .035)], [.006, rc, .004], cerca ? 9 : 5, 4, ao, 1, .05) }
  }
  const q = rng(semilla + 900); for (let k = 0; k < NGI; k++) { const B = [(q() - .5) * 1.6, -.04, (q() - .5) * .3], D = uni([(q() - .5) * .8, .35, (q() - .5) * .8]), S = uni(cruz(D, [0, 1, .2])); carta(G, B, D, S, .22, .3, CEL.rastrojo, k / NGI, .45, .02, [0, 1, 0], q, .05) }
  return G.cerrar(THREE);
}
// mata de cañas: tarjetas casi verticales
function canas(THREE, semilla, cerca) {
  const G = malla(), q = rng(semilla), N = 26, n = cerca ? N : nMedia(N);
  for (let k = 0; k < n; k++) { const a = q() * 6.283, d = Math.sqrt(q()) * .8, B = [Math.cos(a) * d, -.08, Math.sin(a) * d], D = uni([Math.cos(a) * .12 * d + (q() - .5) * .16, 1, Math.sin(a) * .12 * d + (q() - .5) * .16]), g = q() * 6.283, S = uni(cruz(D, [Math.cos(g), 0, Math.sin(g)])), l = 2.5 + q() * .9; carta(G, B, D, S, l, 1.5, CEL.cana, k / N, .7 + .3 * d, .09, uni([Math.cos(a) * .3, 1, Math.sin(a) * .3]), q, .06) }
  return G.cerrar(THREE);
}

// ================= calidades =================
// briznas: [radio, por m²] · tarjetas: [radio, por m²] · lindes: radio de la hierba alta · surcos: radio del relieve
const CALIDAD = [
  { briznas: [8, 9], tarjetas: [34, 1.7], lindes: 110, surcos: 24, terrones: [8, 4], arbol: [9, 26, 70, 10], mata: [6, 14, 40, 8], sombraMata: false, rSombra: 55, sombraF: .3, mapa: 1024, aniso: 2 },
  { briznas: [15, 12], tarjetas: [70, 2.6], lindes: 190, surcos: 38, terrones: [12, 6], arbol: [14, 42, 120, 16], mata: [8, 24, 70, 12], sombraMata: true, rSombra: 90, sombraF: .4, mapa: 2048, aniso: 4 },
  { briznas: [18, 13], tarjetas: [110, 2.5], lindes: 380, surcos: 64, terrones: [20, 9], arbol: [20, 60, 170, 22], mata: [12, 36, 100, 16], sombraMata: true, rSombra: 120, sombraF: .55, mapa: 4096, aniso: 8 },
];
const NIVEL = c => { const n = typeof c === 'string' ? { baja: 0, media: 1, alta: 2 }[c] : c; return n >= 0 && n <= 2 ? Math.round(n) : 1 };

// ================= trozos de sombreador =================
const F = v => { const s = (+v).toFixed(5); return v < 0 ? '(' + s + ')' : s }, V3 = a => `vec3(${a.map(F).join()})`;
const ORO = [.40, .318, .198], TIE = [.185, .130, .084], VER = [.088, .128, .042], HIE = [.285, .225, .125], CAM = [.33, .262, .18];
const GL_COL = `const vec3 ORO=${V3(ORO)},TIE=${V3(TIE)},VER=${V3(VER)},HIE=${V3(HIE)},CAM=${V3(CAM)},ZZ=vec3(0.);
uniform vec3 uSol; uniform vec4 uTie; uniform float uEsc; uniform vec4 uEst; uniform vec3 uSue; uniform float uPied; /* uEst: invierno, primavera, charcos de más, hielo · uSue: tinte de la tierra de la finca */
#define SOL uSol
#define SOLH normalize(vec3(uSol.x,0.,uSol.z))
const float SURCO=${F(SURCO)},ASUR=${F(ASURCO)},HIL=${F(HILERA)},HSI=${F(HSIEMBRA)},DPI=6.2831853;
vec3 invierno(vec3 c,float k){ k=clamp(k+.14*uEst.x-.12*uEst.y,0.,1.); float l=dot(c,vec3(.3,.55,.15)); return mix(vec3(l),c,1.-k)*mix(vec3(.98,.985,1.03),vec3(.95,.97,1.05),uEst.x); }
vec3 tonoP(float T,float ti){ float f=fract(ti*5.37); return T==0.?mix(vec3(1.10,1.06,1.),vec3(.80,.69,.54),f):T==1.?mix(vec3(1.40,1.,.76),vec3(.74,.76,.80),f):T==2.?mix(vec3(.72,.90,.72),vec3(1.28,1.16,.84),f):vec3(1.); }`;
const tonoJS = (T, ti) => { const f = (ti * 5.37) % 1, m = (a, c) => a.map((v, i) => v + (c[i] - v) * f); return T === 0 ? m([1.10, 1.06, 1], [.80, .69, .54]) : T === 1 ? m([1.40, 1, .76], [.74, .76, .80]) : m([.72, .90, .72], [1.28, 1.16, .84]) };
// Bruma: fina en todo el campo y espesa en los hondos (exponencial con la altura), del color del horizonte en esa dirección.
// Sustituye los trozos de niebla de three, así que la usan todos los materiales de la escena, también los animales.
function ponerNiebla(THREE, y0) {
  const C = THREE.ShaderChunk;
  C.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vNie;\n#endif';
  C.fog_vertex = '#ifdef USE_FOG\n vNie=transpose(mat3(viewMatrix))*mvPosition.xyz;\n#endif';
  C.fog_pars_fragment = `#ifdef USE_FOG
 varying vec3 vNie; uniform vec3 fogColor;
#ifdef FOG_EXP2
 uniform float fogDensity;
#define SOLNIE vec3(.788,.174,.591)
#define TIEN vec2(0.)
#else
 uniform float fogNear,fogFar;
 vec3 solDeNiebla(){ if(fogNear>=0.)return vec3(.788,.174,.591); float c=-fogNear,a=floor(c/8.),g=c-a*8.-4.,e=a*.1*.01745329; return vec3(cos(g)*cos(e),sin(e),sin(g)*cos(e)); }
 vec2 tiempoN(){ if(fogFar>=0.)return vec2(0.); float c=-fogFar-1.,b=floor(c/1000.); return vec2(c-b*1000.,b)*.01; }
#define SOLNIE solDeNiebla()
#define TIEN tiempoN()
#endif
${GL_NIE}
 float nieblaF(vec3 v){ vec2 tn=TIEN; float d=length(v),hn=4.+30.*tn.x,y=cameraPosition.y-${F(y0)},q=v.y/hn; float baja=exp(-max(y,0.)/hn)*(abs(q)>.001?(1.-exp(-clamp(q,-30.,30.)))/q:1.);
  float k=max(dot(normalize(v.xz+1e-5),normalize(SOLNIE.xz+1e-5)),0.),m=1.-.32*k*k*k*k*(1.-smoothstep(350.,1800.,d))*(1.-tn.x); return 1.-exp(-(pow(d/2500.,1.35)*(1.+38.*tn.x+1.5*tn.y)+max(d-14.,0.)*.0072*(1.+2.*tn.x)*min(baja,3.))*m); }
#endif`;
  C.fog_fragment = `#ifdef USE_FOG
 {vec3 cn=nieblaC(normalize(vNie));
#ifdef TONE_MAPPING
 cn=toneMapping(cn);
#endif
 cn=linearToOutputTexel(vec4(cn,1.)).rgb; gl_FragColor.rgb=mix(gl_FragColor.rgb,cn,nieblaF(vNie));}
#endif`;
}
const GL_NIE = `vec3 nieblaC(vec3 d){ vec3 so=SOLNIE; vec2 tn=TIEN; float k=.5+.5*dot(normalize(d.xz+1e-5),normalize(so.xz+1e-5)),k2=k*k,w=clamp(1.+(.174-so.y)*2.6,.45,1.3)*(1.-.8*tn.y); vec3 c=vec3(.44,.54,.70)+(vec3(.36,.19,.0)*k2+vec3(.66,.34,.05)*k2*k2*k2)*w;
 c=mix(c,vec3(.64,.67,.70)*(.85+.45*k2*k2*(1.-tn.y)),.7*tn.x); return mix(c,vec3(.45,.49,.54),.75*tn.y); }`;
// nubes de invierno: bancos de estratocúmulos grises con el borde encendido del lado del sol (cielo y reflejos)
const GL_NUBES = `uniform float uCob,uAz;
#ifndef NUBT
#define NUBT
uniform float uNubT;
#endif
float rsN(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return textureLod(uN0,(i+f+.5)/256.,0.).r; }
float fbmN(vec2 p){ return rsN(p)*.5+rsN(p*2.02+17.3)*.25+rsN(p*4.07+31.7)*.125+rsN(p*8.13+7.1)*.07+rsN(p*16.3+3.9)*.055; }
vec4 nubesC(vec3 d,vec3 nb){ if(d.y<=0.)return vec4(nb,0.); vec2 cp=d.xz/(d.y+.06)*.42+vec2(uNubT*.006,uNubT*.0025),sd=normalize(SOL.xz+1e-5); vec2 wq=vec2(fbmN(cp*.6+3.),fbmN(cp*.6+11.)); float n=fbmN(cp+wq*.9)+.16*(fbmN(cp*4.7+wq*2.)-.5),cov=uCob+.08*(rsN(cp*.09)-.5);
 float dn=smoothstep(cov,cov+.075,n)*smoothstep(0.,.05,d.y),n2=fbmN(cp+wq*.9+sd*.18),lu=clamp(.5+(n-n2)*4.5,0.,1.),as2=max(dot(d,SOL),0.),al=smoothstep(.05,.4,SOL.y);
 vec3 cl=mix(nb*vec3(.50,.53,.60),nb*vec3(1.10,1.04,.98)+mix(vec3(.30,.18,.06),vec3(.2,.19,.17),al)*pow(as2,5.),lu*lu); cl*=1.-.42*smoothstep(cov+.05,cov+.32,n);
 cl+=mix(vec3(1.,.72,.38),vec3(1.,.95,.88),al)*pow(as2,14.)*(1.-smoothstep(cov,cov+.12,n))*2.5; cl=mix(cl,nb,.7*exp(-d.y*7.)); return vec4(cl,dn); }`;
// sol, luz del cielo (armónicos) y sombra; para los materiales propios
const GL_SOMV = `
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS>0
 vDirectionalShadowCoord[0]=directionalShadowMatrix[0]*vec4(wp+nw*.05,1.);
#endif`;
const GL_NUB = `
#ifndef NUBT
#define NUBT
uniform float uNubT;
#endif
float ruS(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return textureLod(uN0,(i+f+.5)/256.,0.).r; }
float nube(vec2 p,float d){ if(d<45.)return 1.; vec2 q=p+vec2(7.,3.)*uNubT; float n=ruS(q/390.)*.62+ruS(q/150.+40.)*.26+ruS(q/55.+90.)*.12; return mix(1.,.5,smoothstep(.45,.62,n)*smoothstep(45.,170.,d)); }`;
const GL_LUZ = `#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
uniform vec3 uSH[9]; uniform vec3 uSolC;
vec3 irr(vec3 n){ vec3 e=max(uSH[0]+uSH[1]*n.y+uSH[2]*n.z+uSH[3]*n.x+uSH[4]*n.x*n.y+uSH[5]*n.y*n.z+uSH[6]*(3.*n.z*n.z-1.)+uSH[7]*n.x*n.z+uSH[8]*(n.x*n.x-n.y*n.y),vec3(0.)); return mix(vec3(dot(e,vec3(.3,.5,.2))),e,.82); }
// sombras de nubes a la deriva, solo a media distancia (cerca molestarían y los animales no las reciben)
uniform sampler2D uN0; uniform float uTn;
${GL_NUB}
// sombra real cerca y, fuera de su alcance, la sombra larga pintada en el mapa
// el mapa de sombras de three 0.160 es profundidad empaquetada en RGBA: se compara a mano, con nivel fijo (sin derivadas)
#define SOMB(u,z) step(z,unpackRGBAToDepth(textureLod(directionalShadowMap[0],u,0.)))
float sombraSol(float lejana){
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS>0
 vec3 s=vDirectionalShadowCoord[0].xyz/vDirectionalShadowCoord[0].w; vec2 e=min(s.xy,1.-s.xy); float b=smoothstep(0.,.05,min(e.x,e.y))*step(s.z,1.);
 if(b<=0.)return lejana; vec2 o=1./directionalLightShadows[0].shadowMapSize; float z=s.z+directionalLightShadows[0].shadowBias;
 // 8 muestras en disco de Poisson girado por píxel: borde suave, sin dientes
 const vec2 PO[8]=vec2[8](vec2(-.326,-.406),vec2(-.840,-.074),vec2(-.696,.457),vec2(-.203,.621),vec2(.962,-.195),vec2(.473,-.480),vec2(.519,.767),vec2(.185,-.893));
 float ag=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831853; mat2 G=mat2(cos(ag),sin(ag),-sin(ag),cos(ag)); float r=0.;
 // desenrollado y con nivel fijo: sin derivadas dentro de un bucle
r+=SOMB(s.xy+G*PO[0]*o*1.6,z); r+=SOMB(s.xy+G*PO[1]*o*1.6,z); r+=SOMB(s.xy+G*PO[2]*o*1.6,z); r+=SOMB(s.xy+G*PO[3]*o*1.6,z); r+=SOMB(s.xy+G*PO[4]*o*1.6,z); r+=SOMB(s.xy+G*PO[5]*o*1.6,z); r+=SOMB(s.xy+G*PO[6]*o*1.6,z); r+=SOMB(s.xy+G*PO[7]*o*1.6,z); r*=.125;
 return mix(lejana,r,b);
#else
 return lejana;
#endif
}
// tallos y hojas a ras de suelo: iluminados con el sol detrás del que mira, encendidos al trasluz
float luzTallo(vec3 v){ float k=dot(normalize(v.xz+1e-5),SOLH.xz); return .24+.26*(.5-.5*k)+.34*pow(max(k,0.),5.); }`;
const GL_FIN = `
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 #include <fog_fragment>
`;
// mapas del campo, leídos igual en vértices y en píxeles
const GL_MAPA = `uniform sampler2D tD,tI,uR; uniform highp sampler2D tH;
vec4 mapaD(vec2 p){ return textureLod(tD,(p+${F(L)})/${F(2 * L)},0.); }
vec4 mapaI(vec2 p){ return floor(texelFetch(tI,clamp(ivec2((p+${F(L)})/${F(MM)}),ivec2(0),ivec2(${MP - 1})),0)*255.+.5); }
float alt(vec2 p){ vec2 q=clamp((p+${F(L)})/${F(PASO)},vec2(0.),vec2(${NT - 1}.999)); ivec2 i=ivec2(q); vec2 f=q-vec2(i); float b=texelFetch(tH,i+ivec2(0,1),0).r,d=texelFetch(tH,i+ivec2(1,0),0).r,k=step(f.x+f.y,1.),e=texelFetch(tH,i+(k>.5?ivec2(0):ivec2(1)),0).r;
 return e+(k>.5?(d-e)*f.x+(b-e)*f.y:(b-e)*(1.-f.x)+(d-e)*(1.-f.y)); }
// lomo del surco: afilado arriba, redondo abajo
float lomo(float u){ float c=cos(u*${F(2 * Math.PI / SURCO)}); return ASUR*(c*.82+.18*c*abs(c)); }`;
const lomoJS = u => { const c = Math.cos(u * 2 * Math.PI / SURCO); return ASURCO * (c * .82 + .18 * c * Math.abs(c)) };
const GL_VS0 = '#include <common>\n#include <shadowmap_pars_vertex>\n#include <fog_pars_vertex>\n' + GL_COL + GL_MAPA;

// ---------- suelo ----------
const GL_SUELO = `#include <common>
${'#include <fog_pars_fragment>'}
varying vec3 vW,vN; ${GL_COL}
#ifdef SURCOS
varying float vIx;
#endif
${GL_LUZ}
${GL_MAPA}
uniform highp sampler2DArray uCo,uNo; uniform sampler2D tF; uniform vec4 uZona; uniform float uListo,uRad;
${GL_NUBES}
vec3 cieloR(vec3 R){ vec3 nb=nieblaC(R),c=mix(vec3(.30,.42,.62),nb,exp(-R.y*4.)); vec4 nu=nubesC(R,nb); return mix(c,nu.rgb,nu.a*.9); }
const mat2 RO=mat2(.819,.574,-.574,.819); vec2 WARP=vec2(0.); // desplazamiento suave que rompe la repetición de las texturas
// interpolación hecha aquí y no por la tarjeta: la tarjeta mezcla los texels con solo 8 bits de peso y, con el ruido muy estirado (P/1700), el desplazamiento
// de las texturas iba a saltos cada 2-3 cm: de cerca el suelo se veía hecho de cuadraditos
vec4 rLiso(vec2 q){ q=q*256.-.5; vec2 i=floor(q),f=q-i; ivec2 a=ivec2(mod(i,256.)),b=ivec2(mod(i+1.,256.)); return mix(mix(texelFetch(uR,a,0),texelFetch(uR,ivec2(b.x,a.y),0),f.x),mix(texelFetch(uR,ivec2(a.x,b.y),0),texelFetch(uR,b,0),f.x),f.y); }
vec4 capa(float l,vec2 p,float e,vec2 gx,vec2 gy,float mz,out vec3 n){ vec2 a=p/e+WARP,b=RO*p/(e*3.1)+.37-WARP*.43; vec3 na=textureGrad(uNo,vec3(a,l),gx/e,gy/e).xyz,nb=textureGrad(uNo,vec3(b,l),RO*gx/(e*3.1),RO*gy/(e*3.1)).xyz; vec3 ca=textureGrad(uCo,vec3(a,l),gx/e,gy/e).rgb,cb=textureGrad(uCo,vec3(b,l),RO*gx/(e*3.1),RO*gy/(e*3.1)).rgb;
 vec2 q=nb.xy*2.-1.; q=vec2(q.x*RO[0][0]-q.y*RO[0][1],q.x*RO[0][1]+q.y*RO[0][0]); n=vec3(mix(na.xy*2.-1.,q,mz),mix(na.z,nb.z,mz)); return vec4(mix(ca,cb,mz),1.); }
void main(){
 vec3 V=vW-cameraPosition; float dis=length(V); V/=dis; vec2 P=vW.xz,gx=dFdx(P),gy=dFdy(P); vec3 N=normalize(vN); float pie=max(length(gx),length(gy)),lej=smoothstep(12.,70.,dis);
 vec4 r1,r2,r3; if(dis<45.){ r1=rLiso(P/11000.); r2=rLiso(P/1700.+.3); } else { r1=texture2D(uR,P/11000.); r2=texture2D(uR,P/1700.+.3); } r3=texture2D(uR,P/260.+.7); WARP=(r2.ba-.5)*1.1+(r1.gb-.5)*4.; /* poco: con más, al interpolar bien, la textura se estira (antes no se notaba porque iba a saltos) */ float n1=r1.r,n2=r2.g,n3=mix(r3.b,.5,smoothstep(20.,120.,dis)),mz=smoothstep(.35,.65,n2)*.8+.1,rel=smoothstep(.22,.92,dis/uRad),hielo=0.;
 vec3 col,nt=vec3(0.,0.,.6); float fv=0.,som=0.,ao=1.,esc=0.,propia=1.;
 if(max(abs(P.x),abs(P.y))<${F(L)}){
  vec4 D=texture2D(tD,(P+${F(L)})/${F(2 * L)}),I=mapaI(P); float d=D.r*12.75,c=(D.g*255.-127.)/10.,T=I.r,an=I.g/256.*PI,ti=I.b/255.; vec2 t=vec2(cos(an),sin(an)),n=vec2(-t.y,t.x); som=D.a;
#ifdef SURCOS
  if(T!=1.||abs(I.a-vIx)>.5||d<1.0)discard;
#else
  if(T==1.&&d>1.12&&distance(P,uZona.xy)<uZona.z&&D.b<.5)discard;
#endif
  float u=dot(P,n),v=dot(P,t),fu=length(vec2(dot(gx,n),dot(gy,n)));
  if(T==0.){ // rastrojo: hileras segadas, paja suelta y pasadas de la cosechadora
   col=capa(1.,P,1.55,gx,gy,mz*(1.-lej)+lej*.7,nt).rgb*(.86+.3*ti); float kr=1.-smoothstep(.2,.6,fu/HIL),b=.5-.5*cos(u/HIL*DPI),p=abs(fract(u/5.4+n2*.04)-.5),cor=smoothstep(.13,.05,p),kp=1.-smoothstep(.15,.5,fu/5.4),rod=smoothstep(.03,.012,abs(p-.3))*kp;
   col*=mix(.9,mix(.62,1.12,b),kr); fv=mix(.25+.35*b*kr,.95,rel); col=mix(col,ORO*(.72+.36*ti)*(.8+.4*n3)*mix(1.,.72+.5*b,kr),rel*(.5+.45*(1.-abs(V.y)))); col=mix(col,vec3(.62,.47,.26),cor*kp*.32); col*=1.-rod*(.26+.22*step(.5,fract(v*2.7+abs(p-.3)*24.))*(1.-smoothstep(5.,22.,dis))); ao=mix(1.,.72+.28*(1.-b),kr*(1.-lej)); { vec2 sh2=normalize(SOL.xz); float us2=dot(P,vec2(-sh2.y,sh2.x)),vs2=dot(P,sh2),q=ruS(vec2(us2*26.+(ruS(P*2.3+17.)-.5)*5.,vs2*2.1))*.62+ruS(vec2(us2*43.+3.7,vs2*3.4+11.))*.38; propia=mix(1.,.5+.62*smoothstep(.28,.68,q),(1.-smoothstep(4.,22.,dis))); /* sombras de los tallos: dos octavas y con la fila torcida, que con una sola se veía la rejilla del ruido (cuadraditos de cerca) */ } esc=.35;
  }else if(T==1.){ // barbecho alzado: surcos hondos
   col=capa(0.,P,1.35,gx,gy,mz*.7+lej*.25,nt).rgb*(.8+.34*ti)*vec3(.84,.93,1.04)*uSue; float kr=1.-smoothstep(.22,.7,fu/SURCO),h=lomo(u),hp=0.,su=dot(SOL.xz,n);
#ifndef SURCOS
   N=normalize(N+vec3(n.x,0.,n.y)*sin(u/SURCO*DPI)*ASUR*DPI/SURCO*kr);
#endif
   for(int i=1;i<5;i++){float q=float(i)*.13; hp=max(hp,lomo(u+su*q)-h-q*SOL.y);} propia=mix(.72,1.-.88*smoothstep(0.,.035,hp),kr); ao=mix(1.,.86+.3*smoothstep(-ASUR,ASUR,h),kr); col*=mix(.92,.74+.4*smoothstep(-ASUR,ASUR*.7,h),kr);
   float pa=abs(fract(u/6.4)-.5); col*=1.-.16*smoothstep(.05,.0,pa)*(1.-smoothstep(.2,.6,fu/6.4)); esc=.25*smoothstep(-.02,ASUR,h); float mo=max(uTie.z,uEst.z); hielo=mo*kr*smoothstep(-ASUR*.3,-ASUR*.85,h)*smoothstep(.62,.5,ruS(P/3.1+9.)*.7+n2*.3-mo*.22);
   if(uEst.y>0.){ float hv=smoothstep(.42,.75,n2*.55+r3.g*.45)*uEst.y; col=mix(col,VER*(.9+.5*n3)*vec3(1.05,1.12,.9),hv*.55*kr+hv*.3*(1.-kr)); fv=max(fv,hv*.4); } /* primavera: hierba que nace en el barbecho */
  }else if(T==2.){ // cereal recién nacido
   vec3 so=capa(0.,P,1.7,gx,gy,mz*.7+lej*.25,nt).rgb*vec3(.74,.82,.90)*uSue; nt.xy*=.7; float kr=1.-smoothstep(.2,.6,fu/HSI),b=.5-.5*cos(u/HSI*DPI),man=.62+.76*smoothstep(.2,.8,n1*.5+n2*.5),p=abs(abs(fract(u/14.)-.5)-.066),rod=smoothstep(.016,.007,p)*(1.-smoothstep(.12,.4,fu/14.)); b=pow(b,2.5);
   vec3 ve=VER*(.8+.5*ti)*(.75+.5*n3)*mix(vec3(1.),vec3(1.05,1.16,.88),uEst.y)*mix(vec3(1.),vec3(.9,.86,.92),uEst.x); float cob=mix(.40+.34*(1.-abs(V.y)),b*mix(.34,.7,smoothstep(8.,30.,dis))*(.4+.8*r3.g),kr)*man; cob=mix(cob*.8,cob*1.15,rel)*(1.-rod*.85); cob=mix(cob,min(1.,cob*1.9+.25)*(1.-rod*.7),uEst.y)*(1.-.25*uEst.x); so*=1.-rod*(.2+.3*step(.5,fract(v*2.7+p*32.))*(1.-smoothstep(5.,22.,dis))); float mo=max(uTie.z,uEst.z); hielo=rod*smoothstep(.70-.2*mo,.78-.2*mo,ruS(P/1.7)*.8+n2*.2); col=mix(so*mix(1.,.82,b*kr),ve,clamp(cob,0.,.92)); fv=clamp(cob,0.,1.)*.85; esc=.55;
  }else{ col=capa(3.,P,1.9,gx,gy,mz,nt).rgb; fv=.4; esc=.4; }
  col*=tonoP(T,ti); if(T==0.)col=invierno(col,.28); else if(T==1.)col=invierno(col,.16);
  if(uPied>0.){ float pq=mix((smoothstep(.74,.8,ruS(P*11.+vec2(3.,9.)))*.8+smoothstep(.78,.84,ruS(P*29.+17.))*.6)*(.5+.5*smoothstep(.3,.6,ruS(P*.9))),.14,lej); col=mix(col,vec3(.5,.48,.43)*(.75+.4*n2),clamp(pq,0.,1.)*uPied*.6); } /* páramo: cantos blancos de caliza por toda la tierra */
  float wl=max(1.-smoothstep(.75,1.75,d+(n3-.5)*1.3),smoothstep(.35,.65,D.b+(n3-.5)*.5)); 
  if(wl>.003){ vec3 n4; vec3 q=capa(3.,P,1.9,gx,gy,mz,n4).rgb*mix(vec3(1.),vec3(.8,.92,.62),n2*.7); q=mix(q,HIE*(.7+.5*n3),lej*.7); col=mix(col,q,wl); nt=mix(nt,n4,wl); fv=mix(fv,.35+.5*lej,wl); ao=mix(ao,.85,wl); propia=mix(propia,1.,wl); esc=mix(esc,.5,wl); }
  float ac=abs(c),wc=1.-smoothstep(1.75,2.35,ac+(n3-.5)*.7);
  if(wc>.003){ vec3 n4; vec3 q=capa(2.,P,2.1,gx,gy,mz,n4).rgb*(.86+.22*n2); float rr=exp(-pow((ac-.8)/.24,2.)),ce=1.-smoothstep(.12,.42,ac+(n3-.5)*.5); q*=1.-.24*rr; q=mix(q,HIE*vec3(.62,.72,.5)*(.8+.5*n3),ce*.65); n4.xy*=1.-.6*rr; col=mix(col,q,wc); nt=mix(nt,n4,wc); fv=mix(fv,ce*.3,wc); ao=mix(ao,1.-.12*rr,wc); propia=mix(propia,1.,wc); esc=mix(esc,.12+.3*ce,wc); float mo=max(uTie.z,uEst.z); hielo=max(hielo,wc*smoothstep(.25,.6,rr)*smoothstep(.62-.22*mo,.72-.22*mo,ruS(P/2.7+30.)*.7+n2*.3)); }
 }else{ vec4 q=texture2D(tF,(P+${F(LEJ)})/${F(2 * LEJ)}); col=q.rgb*(.86+.28*n2); fv=q.a*.95; float md=smoothstep(.10,.3,1.-N.y); col=mix(col,vec3(.25,.20,.13)*(.8+.4*n2),md); }
 col*=(.86+.28*n1)*(1.-.24*uTie.z); ao*=mix(.62+.48*nt.z,1.,lej);
 // escarcha: aguanta donde no ha dado el sol y en los hondos
 float he=smoothstep(.4-.3*uEst.x,1.05-.2*uEst.x,esc*.7+som*.38+(r3.b-.5)*.3+(n2-.5)*.22+(nt.z-.5)*1.1)*(1.-.5*lej)*clamp(uEsc*1.6-(1.-som)*.6,0.,1.)*(1.-uTie.z); col=mix(col,vec3(.42,.43,.44)*(1.+.3*uEst.x),he*(.5+.3*uEst.x));
 N=normalize(N+vec3(nt.x,0.,-nt.y)*mix(.95,.18,lej));
 float ndl=max(dot(N,SOL),0.),sh=sombraSol(1.-som*.85)*propia; ndl=mix(ndl,luzTallo(V)*(.7+.6*nt.z),fv);
 sh*=nube(P,dis); vec3 sal=col*(uSolC*ndl*sh+irr(N)*ao+uSolC*SOL.y*.09*(1.-sh)*ao);
 if(hielo>.01){ vec3 Nh=normalize(vN+vec3(nt.x,0.,-nt.y)*.05),R=reflect(V,Nh); R.y=abs(R.y); float fr=.05+.95*pow(1.-max(dot(-V,Nh),0.),5.); vec3 Lh=uSolC*.17*sh+irr(N);
  vec3 ag=col*.35*Lh+cieloR(R)*fr+uSolC*pow(max(dot(R,SOL),0.),300.)*3.*sh; /* agua: espejo oscuro */
  float cg=clamp(max(uEst.w,smoothstep(.2,.7,uEsc)*(1.-uTie.z)),0.,1.)*(1.-uEst.y); vec3 hi=ag;
  if(cg>.01){ /* hielo: placa casi blanca en el borde (poca agua y aire debajo), oscura y transparente en el centro, con grietas, burbujas y escarcha en granos */
   float vis=1.-smoothstep(5.,24.,dis),f1=9.,f2=9.; vec2 cq=P*1.15+vec2(n2,n1)*2.2+(vec2(ruS(P*3.1),ruS(P*3.1+40.))-.5)*.5,ci=floor(cq),cf=cq-ci;
   for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 o=vec2(float(i),float(j)),hh=fract(sin(vec2(dot(ci+o,vec2(127.1,311.7)),dot(ci+o,vec2(269.5,183.3))))*43758.5453); float d=length(o+hh-cf); if(d<f1){f2=f1;f1=d;}else if(d<f2)f2=d; }
   float rq=ruS(P*.8+vec2(20.,7.)),gri=(1.-smoothstep(0.,.012+pie*1.6+.02*ruS(P*9.),f2-f1))*vis*smoothstep(.4,.75,hielo)*smoothstep(.5,.62,rq); /* grietas largas y sueltas, no una red entera */
   float lec=ruS(P*2.3+vec2(5.,3.))*.5+ruS(P*7.7+11.)*.3+ruS(P*23.+3.)*.2*vis; lec=smoothstep(.36,.72,lec); /* hielo lechoso (aire atrapado) a manchas */
   float bor=1.-smoothstep(.1+.25*ruS(P*4.3+9.),.92,hielo),lin=smoothstep(.75,1.,sin(hielo*34.+ruS(P*5.)*3.))*smoothstep(.2,.4,hielo)*(1.-smoothstep(.6,.95,hielo))*vis*.6; /* cerco blanco y líneas de crecimiento junto al borde */
   vec2 bq=P*7.,bi=floor(bq),bh=fract(sin(vec2(dot(bi,vec2(41.3,289.1)),dot(bi,vec2(173.9,57.7))))*43758.5453); float bur=step(.975,bh.x)*smoothstep(.09+.08*bh.y,.02,length(bq-bi-.15-bh.yx*.7))*vis*.7;
   float gra=step(.975,fract(sin(dot(floor(P*90.+ruS(P*2.)*7.),vec2(12.9898,78.233)))*43758.5453))*vis*smoothstep(.3,.9,uEsc)*.25*(1.-lec);
   float bl=clamp(max(max(max(bor*.92,lec*.78),max(max(gri*.7,lin),bur))+gra,.55*smoothstep(12.,60.,dis)),0.,1.); vec3 Rg=normalize(R+vec3(ruS(P*13.)-.5,0.,ruS(P*13.+5.)-.5)*.18*lec);
   vec3 cla=col*vec3(.22,.25,.29)*Lh+vec3(.014,.018,.025)*Lh,bla=vec3(.60,.635,.67)*(.85+.3*ruS(P*17.))*Lh;
   hi=mix(cla,bla,bl)+cieloR(Rg)*fr*.5*(1.-.85*bl)+uSolC*pow(max(dot(Rg,SOL),0.),500.)*2.5*sh*(1.-bl); }
  sal=mix(sal,mix(ag,hi,cg),hielo); }
 gl_FragColor=vec4(sal,1.);
 ${GL_FIN}
}`;
const VS_TERRENO = `${GL_VS0}
varying vec3 vW,vN; void main(){ vec3 wp=position,nw=normal; vW=wp; vN=nw; vec4 mvPosition=viewMatrix*vec4(wp,1.); gl_Position=projectionMatrix*mvPosition; ${GL_SOMV}
#include <fog_vertex>
}`;
// bloque de surcos: rejilla (u,v) de la parcela, colocada por su centro
const VS_SURCOS = `${GL_VS0}
attribute vec4 aP; varying vec3 vW,vN; varying float vIx; uniform vec4 uZona;
void main(){ float an=aP.z/256.*PI; vec2 t=vec2(cos(an),sin(an)),n=vec2(-t.y,t.x); float u=aP.x+position.x,v=aP.y+position.z; vec2 p=n*u+t*v; vIx=aP.w;
 float d=mapaD(p).r*12.75,k=smoothstep(1.1,2.4,d)*(1.-smoothstep(uZona.z*.72,uZona.z*.97,distance(p,uZona.xy))); vec4 r=textureLod(uR,vec2(u*.9,v*.55)/64.,0.); float h=lomo(u)*(.8+.4*r.r)+(r.g-.5)*.045;
 vec3 wp=vec3(p.x,alt(p)+h*k+.006,p.y); float s=sin(u/SURCO*DPI)*ASUR*DPI/SURCO*k; vec3 nw=normalize(vec3(n.x*s,1.,n.y*s)); vec2 e=vec2(.8,0.); nw=normalize(nw+vec3(alt(p-e)-alt(p+e),0.,alt(p-e.yx)-alt(p+e.yx))/1.6);
 vW=wp; vN=nw; vec4 mvPosition=viewMatrix*vec4(wp,1.); gl_Position=projectionMatrix*mvPosition; ${GL_SOMV}
 if(distance(p,uZona.xy)>uZona.z+9.)gl_Position=vec4(2.,2.,2.,1.);
#include <fog_vertex>
}`;

// ---------- huellas: calcos en el suelo que siguen el relieve de los surcos ----------
const VS_HUELLA = `${GL_VS0}
attribute vec4 h0,h1; uniform float uT,uSangre; uniform vec4 uZona; varying vec2 vQ; varying float vA,vK,vE,vS;
void main(){ gl_Position=vec4(2.,2.,2.,1.); float e=uT-h0.w; if(e<0.||e>240.||h1.y<=0.)return; float s=h1.y,ca=cos(h0.z),sa=sin(h0.z); vec2 q=position.xz*s*vec2(1.,1.+h1.z); vQ=position.xz; vK=h1.x; vE=e; vS=fract(h0.w*7.31+h0.x*.137+h0.y*.291); if(vK>3.5&&uSangre<.5)return;
 vec2 p=h0.xy+vec2(q.x*ca-q.y*sa,q.x*sa+q.y*ca); float di=distance(p,cameraPosition.xz); if(di>90.)return; vec4 D=mapaD(p),I=mapaI(p); float d=D.r*12.75,c=abs((D.g*255.-127.)/10.),y=alt(p),bl;
 if(I.r==1.&&d>1.1){ float an=I.g/256.*PI; vec2 t=vec2(cos(an),sin(an)),n=vec2(-t.y,t.x); float u=dot(p,n),v=dot(p,t),k=smoothstep(1.1,2.4,d)*(1.-smoothstep(uZona.z*.72,uZona.z*.97,distance(p,uZona.xy))); vec4 r=textureLod(uR,vec2(u*.9,v*.55)/64.,0.); y+=(lomo(u)*(.8+.4*r.r)+(r.g-.5)*.045)*k; }
 bl=h1.x>3.5?(c<2.3?.7:d<1.25?.6:I.r==1.?.45:I.r==2.?.75:I.r==0.?.95:.7):c<2.3?.75:d<1.25?.3:I.r==1.?1.:I.r==2.?.85:I.r==0.?.35:.5; vA=bl*h1.w*(1.-smoothstep(150.,240.,e))*(1.-smoothstep(60.,90.,di));
 vec4 mvPosition=viewMatrix*vec4(p.x,y+.03,p.y,1.); gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`;
const FS_HUELLA = `#include <common>
#include <fog_pars_fragment>
uniform float uEsc; uniform vec4 uTie; varying vec2 vQ; varying float vA,vK,vE,vS;
float el(vec2 p,vec2 c,vec2 r){ vec2 d=(p-c)/r; return smoothstep(1.,.55,dot(d,d)); }
void main(){ vec2 p=vQ; float m;
 if(vK<.5){ m=max(el(p,vec2(0.,-.12),vec2(.25,.19)),max(max(el(p,vec2(-.1,.24),vec2(.085,.1)),el(p,vec2(.1,.24),vec2(.085,.1))),max(el(p,vec2(-.27,.08),vec2(.08,.1)),el(p,vec2(.27,.08),vec2(.08,.1))))); }
 else if(vK<1.5){ m=max(el(p,vec2(0.,.05),vec2(.17,.42)),el(p,vec2(0.,-.33),vec2(.11,.1))*.8); }
 else if(vK<2.5){ float r=length(p*vec2(1.,.92)); m=smoothstep(.07,.0,abs(r-.36))*step(-.18,p.y)+el(p,vec2(0.),vec2(.3,.3))*.35; }
 else if(vK<3.5){ m=max(el(p,vec2(0.,.17),vec2(.17,.28)),el(p,vec2(0.,-.3),vec2(.14,.15))); }
 else { // sangre: mancha irregular con gotitas alrededor (4) o arrastre roto (5)
  float g=atan(p.y,p.x),r=length(p)*2.,w=vS*40.;
  if(vK<4.5) m=smoothstep(1.,.72,r*(1.+.28*sin(g*5.+w)+.16*sin(g*11.+w*1.7)))+.8*smoothstep(.13,.06,length(p-.36*vec2(cos(w),sin(w))))+.7*smoothstep(.09,.04,length(p+.3*vec2(sin(w*1.3),cos(w*.7))));
  else m=smoothstep(.5,.2,abs(p.x)*(1.6+.9*sin(p.y*23.+w)))*smoothstep(.5,.38,abs(p.y))*(.45+.55*smoothstep(.3,.6,fract(sin(floor(p.y*14.+w)*43.7)*917.)));
  float a=clamp(m,0.,1.)*vA*(.8+.25*uEsc); if(a<.01)discard; vec3 c=mix(vec3(.16,.012,.008),vec3(.055,.02,.012),smoothstep(10.,140.,vE)); gl_FragColor=vec4(c*(1.+.6*uEsc),a);
#include <fog_fragment>
  return; }
 float a=m*vA*(.38+.4*uEsc+.25*uTie.z); if(a<.01)discard; gl_FragColor=vec4(vec3(.045,.032,.02)*(1.-.5*uTie.z),a);
#include <fog_fragment>
}`;

// ---------- hierba, rastrojo y siembra: todo lo coloca la tarjeta gráfica ----------
// Cada instancia es una casilla fija del mundo alrededor de la cámara: ni una operación en JavaScript al correr.
const VS_HIERBA = `${GL_VS0}
uniform vec2 uC0,uCam2; uniform vec4 uG; uniform int uN; uniform float uT; uniform vec4 uPis[8]; uniform sampler2D uPisT; uniform vec3 uPisC; // uG: paso, radio, radio interior, solo lindes · uPisT: hierba pisada (rg: hacia dónde cae, b: cuánto)
varying vec4 vC; varying vec4 vU; varying vec3 vW; varying float vNu; uniform sampler2D uN0; uniform float uTn;
${GL_NUB}
#ifdef BRIZNAS
attribute vec4 aB;
#endif
void main(){
 ivec2 ce=ivec2(gl_InstanceID%uN,gl_InstanceID/uN); vec2 cel=uC0+vec2(ce); ivec2 q=ivec2(mod(cel,256.)); vec4 h=texelFetch(uR,q,0),h2=texelFetch(uR,(q+ivec2(57,113))%256,0);
 vec2 p=(cel+h.xy)*uG.x; float di=distance(p,uCam2),k=1.-smoothstep(0.,.14,di/uG.y-mix(.36,.86,h2.x)); float k0=k; if(uG.z>0.)k*=smoothstep(0.,.2,di/uG.z-mix(.3,.8,h2.y));
 gl_Position=vec4(2.,2.,2.,1.); if(k0<=.02||max(abs(p.x),abs(p.y))>${F(L - 2)})return;
 vec4 D=mapaD(p); float d=D.r*12.75,c=(D.g*255.-127.)/10.; bool li=d<1.25+(h.z-.5)*.9||D.b>.5; if(abs(c)<2.3+(h.z-.5)*.5)li=abs(c)<.34&&h.z<.7; bool sec=uG.w<.5&&abs(c)>2.6&&(li?h.z>.915:h.z>.993);
#ifdef BRIZNAS
 if(sec)return;
#endif
 float alto,ancho=1.,tipo; vec3 tin; vec2 t=vec2(cos(h.w*DPI),sin(h.w*DPI)); float fl=1.,cor=abs(c)<2.3?.3:1.;
 if(uG.w>.5&&!li)return; if((li||sec)&&uG.w<.5)k=uG.z>0.?k0*smoothstep(.6,1.7,di):k0; if(k<=.02)return;
 if(sec){ vec4 I=mapaI(p); if(!li&&(I.r!=0.||d<1.6))return; k*=1.-smoothstep(4.,10.,cameraPosition.y-alt(uCam2)); if(k<=.02)return; tipo=4.; alto=h2.z<.5?.42+.5*h2.w:.3+.22*h2.w; ancho=alto*(h2.z<.5?.62:.75); tin=vec3(.78,.72,.66)*(.8+.4*h2.y); fl=.35; }
 else if(li){ alto=(D.b>.5?.34:.42)+h2.z*h2.z*.6; alto*=cor; tipo=h2.w<.55?0.:1.; if(tipo>.5)alto*=.75; ancho=.8+h.z*.5; tin=mix(vec3(1.),vec3(.72,.92,.55),step(.78,h2.y)*.8)*(.8+.4*h2.w)*mix(vec3(1.),vec3(.8,1.04,.66),uEst.y*(.55+.45*h2.y))*mix(vec3(1.),vec3(.93,.92,.92),uEst.x); if(uG.w<.5&&uG.z>0.&&h.z>.75)return; if(uG.z<=0.)alto=min(alto,.55)*.8; }
 else{ if(uG.w>.5||abs(c)<2.4)return; vec4 I=mapaI(p); float T=I.r,ti=I.b/255.; t=vec2(cos(I.g/256.*PI),sin(I.g/256.*PI)); vec2 n=vec2(-t.y,t.x); float u=dot(p,n),pa=T==0.?HIL:HSI;
  if(T==1.||T==3.){ if(T==1.?h.z>.035+.2*uEst.y:h.z>.7)return; alto=(.12+.22*h2.z)*(1.-.25*uEst.x); tipo=1.; tin=mix(vec3(.75,.85,.6),vec3(.5,.9,.4),uEst.y); }
  else{ float us=(floor(u/pa)+.5)*pa; p+=n*(us-u+(h2.y-.5)*.05);
   if(uG.z>0.)k*=1.-smoothstep(3.,8.,cameraPosition.y-alt(uCam2)); if(k<=.02)return;
   if(T==0.){ alto=(.135+.075*h.z)*(.86+.3*ti); tipo=2.; tin=mix(vec3(.86,.78,.68),vec3(1.12,1.02,.86),h2.z)*(.86+.3*ti)*tonoP(0.,ti); fl=.12; float pp=abs(fract(u/5.4)-.5); if(abs(pp-.3)<.022)alto*=.35; if(h2.w<.07+.16*uEst.y){ if(textureLod(uR,p/70.+.6,0.).r+h.z*.3<.72-.3*uEst.y)return; tipo=3.; alto=.05+.06*h2.z; tin=vec3(.78,.98,.74)*(.85+.3*h2.y); fl=.7; } }
   else{ float man=.62+.76*smoothstep(.2,.8,textureLod(uR,p/1700.+.3,0.).g); alto=(.085+.075*h.z)*man*(1.+1.5*uEst.y-.2*uEst.x); tipo=3.; tin=mix(vec3(.8,.95,.8),vec3(1.2,1.1,.8),h2.z)*(.85+.4*ti)*tonoP(2.,ti)*mix(vec3(1.),vec3(1.05,1.18,.9),uEst.y); fl=.7+.4*uEst.y; float pp=abs(abs(fract(u/14.)-.5)-.066); if(pp<.013||h2.w>.75+.5*man+.4*uEst.y)return; } } }
 float y=alt(p); vec3 wp=vec3(p.x,y-.012,p.y),V=vec3(uCam2.x-p.x,0.,uCam2.y-p.y); vec3 lat=normalize(vec3(-V.z,0.,V.x)+1e-5);
 // viento a rachas y tallos que ceden al paso
 float ra=.35+.65*sin(uT*.7-p.x*.09-p.y*.05+sin(p.y*.07)); vec2 emp=(vec2(.8,.45)*ra*.16+vec2(sin(uT*2.6+p.x*2.1+p.y*1.7),cos(uT*2.1+p.x*1.3))*.05)*(.45+2.*uTie.w); float cede=0.;
 for(int i=0;i<8;i++){ vec2 e=p-uPis[i].xy; float w=uPis[i].z*(1.-smoothstep(.12,uPis[i].w,length(e))); emp+=normalize(e+1e-4)*w*(tipo==2.?5.:1.4); cede=max(cede,w); }
 float pis=0.; vec2 pd=vec2(0.); if(uPisC.z>0.){ vec2 dc=abs(p-uPisC.xy); float dm=max(dc.x,dc.y); if(dm<15.5){ vec4 tp=textureLod(uPisT,p/32.,0.); // pisada que dura: los tallos quedan tumbados hacia donde iba el animal y se levantan poco a poco
  pis=smoothstep(.02,.5,tp.b)*(1.-smoothstep(13.,15.5,dm))*(.7+.6*h2.y)*(tipo==4.?.4:1.); pd=tp.rg*2.-1.; pd=pd*(.8+.4*h.z)+vec2(-pd.y,pd.x)*(h2.w-.5)*.9; tin*=1.+.3*pis; } }
#ifdef BRIZNAS
 float s=position.y; if(tipo<1.5){ alto*=.55+.75*aB.z; } else alto*=.78+.44*aB.z; alto*=k*(1.-.6*cede)*(1.-.6*pis);
 vec2 of=tipo>1.5?t*aB.x*.13+vec2(-t.y,t.x)*aB.y*.028:aB.xy*.12; float w=max(tipo==2.?.0026:tipo==3.?.0042:.0034,di*.00062); w*=tipo==2.?1.:1.-s*s*.92;
 vec2 inc=vec2(cos(aB.w*DPI+h.w*9.),sin(aB.w*DPI+h.w*9.))*(tipo==2.?.12:tipo==3.?.5:.2); inc=(inc*mix(s,s*s,tipo==2.?0.:.8)*(1.-pis)+emp*fl*s*s+pd*pis*mix(s,s*s,.5)*(tipo==2.?1.9:1.3))*alto;
 wp+=vec3(of.x+inc.x,s*alto*(tipo==2.?1.:1.-.18*s),of.y+inc.y)+lat*position.x*w; vU=vec4(position.x,s,tipo,s*alto);
#else
 float s=position.y,al=tipo==2.?alto*1.3:tipo==3.?alto*1.35:alto*1.35; al*=k*(1.-.6*cede)*(1.-.45*pis); float g=tipo>1.5?(h.w-.5)*.35:0.; vec2 dd=tipo>1.5?vec2(t.x*cos(g)-t.y*sin(g),t.x*sin(g)+t.y*cos(g)):t; if(tipo<1.5||tipo>3.5)dd=normalize(mix(dd,lat.xz*sign(dot(dd,lat.xz)),.55)); ancho*=tipo==2.?.8:tipo==3.?.72:1.; if(uG.w>.5){ancho*=1.35;}
 wp+=vec3(dd.x,0.,dd.y)*position.x*ancho; wp.y=alt(wp.xz)-.015+s*al; wp.xz+=emp*fl*s*s*al+pd*pis*s*al*1.3;
 vec2 ce2=tipo==0.?vec2(2.,2.):tipo==1.?vec2(3.,2.):tipo==2.?vec2(2.,3.):tipo==3.?vec2(3.,3.):vec2(1.,3.); float ux=h2.z<.5?position.x+.5:.5-position.x; if(tipo>3.5)ux=(h2.y<.5?position.x+.5:.5-position.x)*.5+(h2.z<.5?0.:.5); vU=vec4((ce2+vec2(.015+ux*.97,.985-s*.965))*.25,tipo,s*al);
#endif
 vC=vec4(tin,D.a); vW=wp; vNu=nube(p,di); vec3 nw=vec3(0.,1.,0.); vec4 mvPosition=viewMatrix*vec4(wp,1.); gl_Position=projectionMatrix*mvPosition;
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS>0
 vDirectionalShadowCoord[0]=directionalShadowMatrix[0]*vec4(vec3(p.x,y+.04,p.y)+SOL*.08,1.); // la sombra se lee en la base del tallo: todo el tallo a la vez, sin dientes
#endif
#include <fog_vertex>
}`;
const FS_HIERBA = a2c => `#include <common>
#include <fog_pars_fragment>
varying vec4 vC,vU; varying vec3 vW; varying float vNu; uniform sampler2D uPl,uPn; ${GL_COL}
${GL_LUZ}
void main(){ vec3 V=normalize(vW-cameraPosition),col; float a=1.,ti=vU.z,s;
#ifdef BRIZNAS
 s=vU.y; col=ti<1.5?mix(vec3(.16,.12,.06),HIE*1.15,s):ti<2.5?mix(vec3(.25,.175,.09),vec3(.56,.43,.24),s):mix(vec3(.05,.072,.022),vec3(.115,.172,.05),s); if(ti==2.)col*=1.+.35*smoothstep(.93,.97,s); col*=1.-.22*abs(vU.x)*vU.x;
#else
 vec2 uv=vU.xy; vec4 tx=texture2D(uPl,uv); vec2 g=vec2(dFdx(uv.x),dFdy(uv.x))*2048.,g2=vec2(dFdx(uv.y),dFdy(uv.y))*2048.; float ni=max(0.,.5*log2(max(dot(g,g),dot(g2,g2))+1e-8)); a=texture2D(uPn,uv).b*(1.+.3*ni); float le=smoothstep(12.,45.,distance(vW,cameraPosition)); s=clamp(vU.w/(ti<1.5?.35:.15),0.,1.); col=ti>3.5?tx.rgb*.8:ti>2.5?tx.rgb*vec3(.84,.66,.66):ti>1.5?mix(vec3(dot(tx.rgb,vec3(.4,.5,.1))),tx.rgb,.75)*.92:mix(vec3(dot(tx.rgb,vec3(.4,.5,.1))),tx.rgb,.85)*.74; if(ti>1.5&&ti<2.5){a*=.92; col=mix(col,ORO*.95,le*.55); s=mix(s,.8,le*.6);} else if(ti>2.5&&ti<3.5){col=mix(col,VER*.95,le*.7); s=mix(s,.72,le*.7);}
 ${a2c ? 'a=clamp((a-.42)/max(fwidth(a),.03)+.5,0.,1.); if(a<.05)discard;' : 'if(a<.4)discard; a=1.;'}
#endif
 col*=vC.rgb; col=invierno(col,ti>1.5&&ti<2.5?.3:ti>3.5?.15:ti<1.5?.12:0.); float oc=mix(.42,1.,smoothstep(0.,.75,s)),sh=sombraSol(1.-vC.a*.85)*vNu,es=smoothstep(.55-.2*uEst.x,1.,s)*(.10+.35*vC.a+.3*uEst.x)*(ti==2.?.5:1.)*clamp(uEsc*1.6-(1.-vC.a)*.6,0.,1.)*(1.-uTie.z); col*=1.-.2*uTie.z; col=mix(col,vec3(.46,.47,.48)*(1.+.3*uEst.x),es*(.5+.3*uEst.x));
 gl_FragColor=vec4(col*(uSolC*luzTallo(V)*(.45+.75*s)*sh+irr(vec3(0.,1.,0.))*oc+uSolC*SOL.y*.09*(1.-sh)*oc),a);
 ${GL_FIN}
}`;
// terrones del barbecho y piedras sueltas
const VS_TERRON = `${GL_VS0}
uniform vec2 uC0,uCam2; uniform vec4 uG; uniform int uN; varying vec3 vW,vN,vC; varying float vS;
void main(){ ivec2 ce=ivec2(gl_InstanceID%uN,gl_InstanceID/uN); vec2 cel=uC0+vec2(ce); ivec2 q=ivec2(mod(cel,256.)); vec4 h=texelFetch(uR,(q+ivec2(31,7))%256,0),h2=texelFetch(uR,(q+ivec2(131,71))%256,0); vec2 p=(cel+h.xy)*uG.x;
 float k=1.-smoothstep(.7,1.,distance(p,uCam2)/uG.y+h2.x*.25); gl_Position=vec4(2.,2.,2.,1.); if(k<=.02)return; vec4 D=mapaD(p),I=mapaI(p); float d=D.r*12.75,c=(D.g*255.-127.)/10.,s; bool ba=I.r==1.&&d>1.6;
 if(ba)s=.012+.036*h.z*h.z*h.z; else if(abs(c)<2.6){ if(h2.w>.3||abs(abs(c)-.8)<.3)return; s=.012+.022*h.z*h.z; } else if(I.r==2.){ if(h2.w>.35)return; s=.008+.016*h.z*h.z; } else { if(h2.w>.14+.4*uPied)return; s=(.012+.055*h.z*h.z*h.z)*(1.+.8*uPied); }
 float an=I.g/256.*PI; vec2 n=vec2(-sin(an),cos(an)); float y=alt(p)+(ba?lomo(dot(p,n)):0.),g=h.w*DPI; vec3 b=position*(.72+.56*fract(sin(dot(position,vec3(12.9,78.2,37.7))+h.w*40.)*437.5)); b*=vec3(1.,.72,.8+.4*h2.y); vec2 cs=vec2(cos(g),sin(g)); b.xz=vec2(b.x*cs.x-b.z*cs.y,b.x*cs.y+b.z*cs.x); vec3 m=normalize(mix(normal,position,.75)); m.xz=vec2(m.x*cs.x-m.z*cs.y,m.x*cs.y+m.z*cs.x);
 vec3 wp=vec3(p.x,y+s*.25*k,p.y)+b*s*k,nw=normalize(m); vW=wp; vN=nw; vC=(ba||I.r==2.?TIE*vec3(1.1,1.02,.94)*uSue:mix(vec3(.27,.225,.165),vec3(.46,.43,.38),uPied*step(.4,h2.y)))*(.7+.6*h2.z); vS=D.a; vec4 mvPosition=viewMatrix*vec4(wp,1.); gl_Position=projectionMatrix*mvPosition; ${GL_SOMV}
#include <fog_vertex>
}`;
const FS_TERRON = `#include <common>
#include <fog_pars_fragment>
varying vec3 vW,vN,vC; varying float vS; ${GL_COL}
${GL_LUZ}
uniform highp sampler2DArray uCo,uNo; void main(){ vec3 N=normalize(vN),c=vC*(.45+3.4*texture(uCo,vec3(vW.xz*2.3+vW.y,0.)).g); N=normalize(N+(texture(uNo,vec3(vW.xz*2.3+vW.y,0.)).xzy-.5)*vec3(1.6,0.,-1.6)); float e=smoothstep(.55,1.,N.y)*.12*uEsc; c=mix(c,vec3(.5,.56,.64),e*.5);
 gl_FragColor=vec4(c*(uSolC*max(dot(N,SOL)*.85+.15,0.)*sombraSol(1.-vS*.85)+irr(N)*(.55+.45*N.y)),1.); ${GL_FIN} }`;
// edificios, majanos, pacas y postes: capa de textura y tinte por vértice
const VS_COSA = `${GL_VS0}
attribute vec3 color; attribute float aK; varying vec3 vW,vN,vC; varying vec2 vUv; varying float vK; void main(){ vec3 wp=position,nw=normal; vW=wp; vN=nw; vC=color; vUv=uv; vK=aK; vec4 mvPosition=viewMatrix*vec4(wp,1.); gl_Position=projectionMatrix*mvPosition; ${GL_SOMV}
#include <fog_vertex>
}`;
const FS_COSA = `#include <common>
#include <fog_pars_fragment>
varying vec3 vW,vN,vC; varying vec2 vUv; varying float vK; ${GL_COL}
${GL_LUZ}
uniform highp sampler2DArray uCo,uNo; void main(){ vec3 N=normalize(vN),c=vC; float ao=1.; if(vK>-.5){ vec3 q=vec3(vUv,floor(vK+.5)); c*=texture(uCo,q).rgb; vec3 n=texture(uNo,q).xyz; ao=.55+.5*n.z; vec3 dx=dFdx(vW),dy=dFdy(vW); vec2 a=dFdx(vUv),b=dFdy(vUv); vec3 t=dx*b.y-dy*a.y,bt=dy*a.x-dx*b.x; float l=max(dot(t,t),dot(bt,bt)); n.xy=n.xy*2.-1.; if(l>0.)N=normalize(N+(t*n.x-bt*n.y)*inversesqrt(l)*.75*sign(a.x*b.y-a.y*b.x+1e-9)); }
 gl_FragColor=vec4(c*(uSolC*max(dot(N,SOL),0.)*sombraSol(1.)*nube(vW.xz,distance(vW,cameraPosition))+irr(N)*ao),1.); ${GL_FIN} }`;
// cielo: fotografía recodificada (x/(1+x), filas = raíz de la altura) que se funde con la bruma en el horizonte
const VS_CIELO = 'varying vec3 vD; void main(){ vD=position; gl_Position=(projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.)).xyww; }';
const FS_CIELO = `#include <common>
${GL_COL}
varying vec3 vD; uniform sampler2D tC,uN0; uniform float uListo,uTn;
#define SOLNIE SOL
#define TIEN uTie.xy
${GL_NIE}
${GL_NUBES}
float rs(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return textureLod(uN0,(i+f+.5)/256.,0.).r; }
float fbm(vec2 p){ return rs(p)*.5+rs(p*2.02+17.3)*.25+rs(p*4.07+31.7)*.125+rs(p*8.13+7.1)*.07+rs(p*16.3+3.9)*.055; }
float cres(vec2 a,float s){ return rs(a*s+40.)*.5+rs(a*s*2.7+9.)*.27+rs(a*s*7.1+70.)*.14+rs(a*s*19.+20.)*.06+rs(a*s*47.)*.03; }
void main(){ vec3 d=normalize(vD); float e=asin(clamp(d.y,0.,1.))*57.29578,ea=asin(SOL.y)*57.29578-10.,ca=dot(normalize(d.xz+1e-5),normalize(SOL.xz+1e-5)),w=pow(max(ca,0.),3.)*(1.-smoothstep(ea+30.,ea+60.,e)); float e2=clamp(e-ea*w,0.,90.); vec3 q=textureLod(tC,vec2(fract((atan(d.z,d.x)-uAz)/6.2831853+.5),sqrt(e2/90.)),0.).rgb; q=pow(q,vec3(2.2)); vec3 c=q/max(1.-q,.02); c=mix(vec3(.12,.24,.46),c,uListo); vec3 nb=nieblaC(d);
 c=mix(vec3(dot(c,vec3(.3,.5,.2))),c,.88); float as=.5+.5*dot(normalize(d.xz+1e-5),normalize(SOL.xz)); c*=mix(vec3(1.),vec3(1.14,.98,.78),as*as*exp(-max(d.y,0.)*2.2)); c=mix(c,nb,.55*exp(-max(d.y,0.)*5.)+.45*exp(-max(d.y,0.)*24.)); if(d.y<0.)c=nb; float dn=0.;
 // nubes de invierno: bancos de estratocúmulos grises con el borde encendido del lado del sol
 if(d.y>0.){ vec4 nu=nubesC(d,nb); dn=nu.a; c=mix(c,nu.rgb,dn*.96); }
 { vec2 a=normalize(d.xz+1e-5); float tr=1.-.6*pow(max(dot(a,normalize(SOL.xz)),0.),3.),h1=.012+.092*smoothstep(.34,.80,cres(a,2.2)),h2=.006+.056*smoothstep(.3,.8,cres(a+5.,3.4)),w=fwidth(d.y)*1.2+1e-5;
  float nieve=smoothstep(.048,.066,d.y+(rs(a*90.)-.5)*.018)*(.55+.45*step(.45,rs(a*60.+d.y*300.))); vec3 le=mix(mix(nb,vec3(.27,.36,.55),.52*tr),vec3(.92,.88,.90),nieve*.5*tr); c=mix(c,mix(nb,le,smoothstep(0.,.024,d.y)),smoothstep(-w,w,h1-d.y)); c=mix(c,mix(nb,mix(nb,vec3(.20,.29,.43),.6*tr),smoothstep(-.004,.02,d.y)),smoothstep(-w,w,h2-d.y)*step(0.,d.y)); }
 c=mix(c,mix(nb,vec3(.40,.44,.50),smoothstep(0.,.55,d.y)),uTie.y*.8); c=mix(c,nb,uTie.x*exp(-max(d.y,0.)*2.)*.95);
 float s=dot(d,SOL),cub=(1.-uTie.y*.9)*(1.-.7*uTie.x); dn=max(dn,1.-cub); c+=vec3(1.,.50,.14)*(pow(max(s,0.),5.)*.28+pow(max(s,0.),30.)*.5)*(1.-.5*dn); c+=vec3(1.,.9,.7)*(smoothstep(.99985,.99995,s)*18.+pow(max(s,0.),900.)*1.2)*(1.-.85*dn);
 gl_FragColor=vec4(c+(fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))-.5)/160.*c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
// aves: cuerpo y alas que baten; el color y las proporciones van por ave
const VS_AVE = `${GL_VS0}
attribute float ala; attribute vec4 b0,b1,b2; varying vec3 vCo; void main(){ gl_Position=vec4(2.,2.,2.,1.); if(b1.z<=0.)return; vec3 p=position; float s=abs(ala),g=b1.y*sin(b1.x-s*.7)*s+b2.w*s; p.x*=mix(1.,b2.x,step(.001,s)); if(s>.001){p.z*=b2.y; float w=abs(p.x); p.x=sign(p.x)*w*cos(g); p.y+=w*sin(g);} p.x+=0.; float c=cos(b0.w),n=sin(b0.w); float la=b2.z; p=vec3(p.x*cos(la)-p.y*sin(la),p.x*sin(la)+p.y*cos(la),p.z); vec3 wp=b0.xyz+vec3(p.x*c+p.z*n,p.y,-p.x*n+p.z*c)*b1.z,nw=vec3(0.,1.,0.); float k=b1.w; vCo=k<.5?vec3(.10,.055,.03):k<1.5?vec3(.20,.20,.21):k<2.5?vec3(.24,.17,.10):vec3(.23,.16,.115); if(k<.5&&s>.55&&s<.8)vCo*=2.2; if(s>.9)vCo*=.45;
 vec4 mvPosition=viewMatrix*vec4(wp,1.); gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`;
const FS_AVE = `#include <common>
#include <fog_pars_fragment>
varying vec3 vCo; void main(){ gl_FragColor=vec4(vCo,1.); ${GL_FIN} }`;
// humo de chimenea: columna que se inclina y se deshace
const VS_HUMO = `${GL_VS0}
attribute vec4 b0; varying vec3 vH; void main(){ vec3 V=cameraPosition-b0.xyz; vec3 la=normalize(vec3(-V.z,0.,V.x)); float s=position.y; vec3 wp=b0.xyz+la*(position.x*(1.6+15.*s))+vec3(24.*s*s+8.*s,38.*s*(1.-.35*s),10.*s*s); vH=vec3(position.x+.5,s,b0.w); vec4 mvPosition=viewMatrix*vec4(wp,1.); gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`;
const FS_HUMO = `#include <common>
#include <fog_pars_fragment>
varying vec3 vH; uniform sampler2D uN0; uniform float uTn; float r2(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return textureLod(uN0,(i+f+.5)/256.,0.).r; } void main(){ float s=vH.y,x=vH.x*2.-1.,n=r2(vec2(x*1.6*(1.+s)+vH.z*9.,s*9.-uTn*.55))*.6+r2(vec2(x*4.+vH.z*31.,s*22.-uTn*.9))*.4; float a=smoothstep(1.,.25,abs(x)+(n-.5)*.9)*smoothstep(0.,.05,s)*pow(clamp(1.-s,0.,1.),1.3)*(.35+.6*n)*.75; gl_FragColor=vec4(vec3(.66,.66,.70),a); ${GL_FIN} }`;
const VS_POLVO = `${GL_VS0}
attribute vec4 p0,p1,p2; uniform float uT; varying vec4 vC; varying vec2 vQ; varying float vK; void main(){ float e=uT-p0.w,du=p1.w<.5?1.5:.95,s=e/du; gl_Position=vec4(2.,2.,2.,1.); if(e<0.||s>=1.)return; vec3 wp=p0.xyz,nw=vec3(0.,1.,0.); float ta=p2.w; vec2 q=position.xy-vec2(0.,.5);
 if(p1.w<.5){ wp+=p1.xyz*(1.-exp(-e*3.2))/3.2+vec3(.35,.12,.2)*e; ta*=.5+2.6*sqrt(s); vC=vec4(p2.rgb,smoothstep(0.,.07,s)*(1.-s)*(1.-s)*.27); }
 else{ wp+=p1.xyz*e-vec3(0.,4.6*e*e,0.); float y=alt(p0.xz)+.01; if(wp.y<y){wp.y=y; ta*=max(0.,1.-(s-.5)*1.6);} float g=e*9.*(fract(p0.w*31.)-.5)+p0.w*50.; if(p1.w>1.5&&p1.w<2.5)q.x*=.13; q=vec2(q.x*cos(g)-q.y*sin(g),q.x*sin(g)+q.y*cos(g)); vC=vec4(p2.rgb,1.); }
 vQ=position.xy*2.-vec2(0.,1.); vK=p1.w; vec4 mvPosition=viewMatrix*vec4(wp,1.); mvPosition.xy+=q*ta; gl_Position=projectionMatrix*mvPosition; ${GL_SOMV}
#include <fog_vertex>
}`;
const FS_POLVO = `#include <common>
#include <fog_pars_fragment>
varying vec4 vC; varying vec2 vQ; varying float vK; ${GL_COL}
${GL_LUZ}
uniform sampler2D uR; void main(){ float lz=.42; if(vK<.5)lz=.24+1.1*pow(max(dot(normalize(vNie),SOL),0.),4.); float a=vC.a,r=length(vQ); if(vK<.5)a*=smoothstep(1.,.1,r+(texture2D(uR,vQ*.012+vC.rg).r-.5)*.7)*smoothstep(-.95,-.1,vQ.y); else if((vK<1.5||vK>2.5)&&r>.8)discard; if(vK>2.5)lz=.42+1.6*pow(max(dot(reflect(normalize(vNie),vec3(0.,1.,0.)),SOL),0.),6.); gl_FragColor=vec4(vC.rgb*(uSolC*lz*sombraSol(1.)+irr(vec3(0.,1.,0.))),a); ${GL_FIN} }`;
const GL_VERT = `
attribute vec3 aC; attribute vec4 aD; uniform float uT; uniform vec4 uTie; uniform vec3 uCam; uniform float uZoom; uniform vec4 uL; uniform float uFijo; varying vec4 vV; varying vec2 vB; varying float vNub,vNuc; uniform sampler2D uN0; uniform float uTn;
${GL_NUB}`;
const GL_POS = `
 vec3 transformed=position; vec3 org=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz; float dis=distance(uCam,org)*uZoom;
 float den=dis<uL.y?mix(1.1,${F(FRAC)},smoothstep(uL.x,uL.y,dis)):mix(${F(FRAC)},${F(DLEJOS)},smoothstep(uL.y,uL.z,dis)); if(uFijo>0.)den=uFijo;
 if(aD.w<.5&&aD.x>=0.)transformed=aC+(position-aC)*clamp((den-aD.x)*14.,0.,1.)*min(2.1,pow(1.1/den,.46));
 float rac=.55+.45*sin(uT*.37+org.x*.021+org.z*.017),fa=org.x*.31+org.z*.23,am=(aD.z*rac+max(position.y,0.)*.003*rac)*(.5+1.6*uTie.w);
 transformed+=vec3(sin(uT*1.5+fa+position.y*.8),.35*sin(uT*2.9+fa+position.x*3.),cos(uT*1.23+fa*1.3+position.z*.9))*am; if(aD.w<.5)transformed+=sin(uT*vec3(5.1,6.3,4.7)+position.zxy*9.+fa)*aD.z*.16*rac;
 vV=vec4(aD.y,aD.w,1.-smoothstep(uL.z-uL.w,uL.z,dis),dis); vB=aC.xy; vNub=nube(org.xz,dis); vNuc=aD.w<.5&&aD.x<0.?1.:0.;`;
const GL_UTIL = `
float ruidoPx(){return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));}
float nivel(vec2 p){vec2 a=dFdx(p),b=dFdy(p);return max(0.,.5*log2(max(dot(a,a),dot(b,b))+1e-8));}`;
const GL_ALFA = a2c => a2c ? ' float cob=clamp((diffuseColor.a-.45)/max(fwidth(diffuseColor.a),.02)+.5,0.,1.); if(cob<.04)discard;' : ' float cob=1.; if(diffuseColor.a<.42)discard;';
const GL_CORT = 'vec3 t=q.x<1.5?vec3(.27,.245,.215):q.x<2.5?vec3(.40,.375,.31):q.x<4.5?vec3(.22,.165,.125):vec3(.20,.085,.075);';
function conTraslucidez(THREE, color) {
  const s = THREE.ShaderChunk.lights_fragment_begin, i = s.lastIndexOf('RE_Direct( directLight'); if (i < 0) return s; const f = s.indexOf(';', i) + 1;
  return s.slice(0, f) + `
 {float esp=pow(saturate(dot(-geometryViewDir,directLight.direction)),4.),det=saturate(.55-.6*dot(geometryNormal,directLight.direction)); vec3 luz=mix(directLight.color,directionalLight.color,.2*aoV*aoV);
  reflectedLight.directDiffuse+=luz*RECIPROCAL_PI*diffuseColor.rgb*${color}*(.4*det+.85*esp)*aoV*esHoja;}` + s.slice(f);
}

// ================= obra: edificios, majanos, pacas, postes, pueblo y molinos =================
function obra(THREE, r) {
  const P = [], N = [], U = [], C = [], K = [], I = [];
  const v = (p, n, u, w, k, c) => { P.push(p[0], p[1], p[2]); N.push(n[0], n[1], n[2]); U.push(u, w); C.push(c[0], c[1], c[2]); K.push(k); return P.length / 3 - 1 };
  // polígono plano de 3 o 4 vértices, antihorario visto desde fuera; k = capa de textura (-1 color liso), e = metros por repetición
  const cara = (q, k, c, e) => {
    const a = q[0], b = q[1], d = q[3] || q[2], n = uni(cruz(sum(b, a, -1), sum(d, a, -1))), h = uni(sum(b, a, -1)), w = cruz(n, h);
    const ids = q.map(p => { const s = sum(p, a, -1); return v(p, n, (s[0] * h[0] + s[1] * h[1] + s[2] * h[2]) / e, -(s[0] * w[0] + s[1] * w[1] + s[2] * w[2]) / e, k, c) });
    I.push(ids[0], ids[1], ids[2]); if (q[3]) I.push(ids[0], ids[2], ids[3]);
  };
  const marco = (x, y, z, a) => { const ca = Math.cos(a), sa = Math.sin(a); return (u, h, w) => [x + ca * u - sa * w, y + h, z + sa * u + ca * w] };
  const caja = (m, u0, u1, h0, h1, w0, w1, k, c, e, tapa = 1) => {
    cara([m(u1, h0, w1), m(u1, h0, w0), m(u1, h1, w0), m(u1, h1, w1)], k, c, e); cara([m(u0, h0, w0), m(u0, h0, w1), m(u0, h1, w1), m(u0, h1, w0)], k, c, e);
    cara([m(u0, h0, w1), m(u1, h0, w1), m(u1, h1, w1), m(u0, h1, w1)], k, c, e); cara([m(u1, h0, w0), m(u0, h0, w0), m(u0, h1, w0), m(u1, h1, w0)], k, c, e);
    if (tapa) cara([m(u0, h1, w1), m(u1, h1, w1), m(u1, h1, w0), m(u0, h1, w0)], k, c, e);
  };
  const tejado = (m, u0, u1, h, f, w0, w1, k, c, e, km, cm, em, al = .35) => {
    const w = (w0 + w1) / 2, p = f / (w1 - w);
    cara([m(u0 - al, h - al * p, w1 + al), m(u1 + al, h - al * p, w1 + al), m(u1 + al, h + f, w), m(u0 - al, h + f, w)], k, c, e); cara([m(u1 + al, h - al * p, w0 - al), m(u0 - al, h - al * p, w0 - al), m(u0 - al, h + f, w), m(u1 + al, h + f, w)], k, c, e);
    cara([m(u1, h, w1), m(u1, h, w0), m(u1, h + f, w)], km, cm, em); cara([m(u0, h, w0), m(u0, h, w1), m(u0, h + f, w)], km, cm, em);
  };
  const cono = (x, z, r0, y0, r1, y1, n, k, c, e) => { // tronco de cono; con r1 pequeño, tejado
    const inc = Math.atan2(r0 - r1, y1 - y0), ci = Math.cos(inc), si = Math.sin(inc), l = Math.hypot(r0 - r1, y1 - y0); let q = null;
    for (let i = 0; i <= n; i++) { const a = -i / n * 6.283185, ca = Math.cos(a), sa = Math.sin(a), nn = [ca * ci, si, sa * ci], s = i / n * 6.283 * r0 / e, A = v([x + ca * r0, y0, z + sa * r0], nn, s, 0, k, c), B = v([x + ca * r1, y1, z + sa * r1], nn, s, -l / e, k, c); if (q) I.push(q[0], A, B, q[0], B, q[1]); q = [A, B] }
  };
  const piedra = (x, y, z, s, c, det = 1) => { // canto con caras planas
    const t = 1.618, V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(uni);
    let Fz = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    if (det) { const Mm = new Map(), m = (a, b) => { const q = a < b ? a * 99 + b : b * 99 + a; if (!Mm.has(q)) { V.push(uni(sum(V[a], V[b]))); Mm.set(q, V.length - 1) } return Mm.get(q) }, G2 = []; for (const [a, b, d] of Fz) { const e = m(a, b), f = m(b, d), g = m(d, a); G2.push([a, e, g], [b, f, e], [d, g, f], [e, f, g]) } Fz = G2 }
    const pl = Array.from({ length: 6 }, () => [esf(r), .58 + r() * .3]), g = r() * 6.28, cg = Math.cos(g), sg = Math.sin(g), ex = [1, .62 + r() * .25, .7 + r() * .3];
    const W = V.map(p => { let q = 1; for (const [d, l] of pl) { const e = p[0] * d[0] + p[1] * d[1] + p[2] * d[2]; if (e > l) q = Math.min(q, l / e) } const a = [p[0] * q * ex[0] * s, p[1] * q * ex[1] * s, p[2] * q * ex[2] * s]; return [a[0] * cg - a[2] * sg, a[1], a[0] * sg + a[2] * cg] });
    const nn = W.map(() => [0, 0, 0]); for (const [a, b, d] of Fz) { const n = cruz(sum(W[b], W[a], -1), sum(W[d], W[a], -1)); for (const i of [a, b, d]) nn[i] = sum(nn[i], n) }
    const k0 = c || [1, 1, 1], q = .75 + r() * .45, ids = W.map((p, i) => { const n = uni(nn[i]), an = Math.abs(n[1]) > .6 ? [p[0], p[2]] : [p[2] * n[0] - p[0] * n[2], p[1]]; return v([x + p[0], y + p[1], z + p[2]], n, an[0] * .8 + x, an[1] * .8 + z, 6, k0.map(e => e * q * (.72 + .28 * lim(p[1] / s + .6, 0, 1)))) });
    for (const f of Fz) I.push(ids[f[0]], ids[f[1]], ids[f[2]]);
  };
  return { cara, marco, caja, tejado, cono, piedra, cerrar() { const g = new THREE.BufferGeometry(), s = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); s('position', P, 3); s('normal', N, 3); s('uv', U, 2); s('color', C, 3); s('aK', K, 1); g.setIndex(I); return g } };
}
function levantar(THREE, M, cosas) {
  const { H, T0 } = M, r = rng(313), O = obra(THREE, r), G = obra(THREE, r);
  for (const m of cosas.majanos) {
    const n = Math.round(34 + m.r * m.r * 6);
    const y0 = H(m.x, m.z), alt = d => m.h * .8 * lim((.95 - d) / .7, 0, 1); O.cono(m.x, m.z, m.r * .95, y0 - .25, m.r * .25, y0 + m.h * .8, 12, 6, [.3, .27, .24], 1.5); O.cono(m.x, m.z, m.r * .26, y0 + m.h * .79, .02, y0 + m.h * .86, 12, 6, [.3, .27, .24], 1.5); // relleno: las piedras se apoyan en él
    for (let i = 0; i < n; i++) { const a = r() * 6.283, d = Math.sqrt(r()), x = m.x + Math.cos(a) * d * m.r, z = m.z + Math.sin(a) * d * m.r, s = (.17 + r() * r() * .4) * (1.1 - d * .25); O.piedra(x, H(x, z) + alt(d) + s * .05, z, s, null, s > .28) }
    for (let i = 0; i < 9; i++) { const a = r() * 6.28, d = m.r * (1.05 + r() * .5), x = m.x + Math.cos(a) * d, z = m.z + Math.sin(a) * d; O.piedra(x, H(x, z) + .03, z, .09 + r() * .13, null, 0) }
    if (m.vivar) for (let i = 0; i < 5; i++) { // bocas: montón de tierra sacada, con el agujero mirando hacia fuera
      const a = i * 1.257 + r() * .5, ca = Math.cos(a), sa = Math.sin(a), d = m.r * 1.08, x = m.x + ca * d, z = m.z + sa * d, y = H(x, z), f = O.marco(x, y, z, a), ti = [.62, .66, .70], R = .12 + r() * .03;
      O.cono(x, z, .56, y - .1, .22, y + .33, 14, 0, ti, 1.2); O.cono(x, z, .225, y + .327, .02, y + .39, 14, 0, ti, 1.2);
      const h = k => { const t = k / 14 * 6.2832, c = Math.cos(t) * R, w = Math.sin(t) * R * 1.15 * (1 + .1 * Math.sin(t * 3 + i)); return f(.405 - .62 * c, .13 + .78 * c, w) }; for (let k = 0; k < 14; k++) O.cara([f(.405, .13, 0), h(k), h(k + 1)], -1, [.006, .004, .003], 1);
      const p = (t, q) => { const e = .75 + Math.cos(t) * .5 * q; return f(e, H(x + ca * e - sa * Math.sin(t) * .5 * q, z + sa * e + ca * Math.sin(t) * .5 * q) - y + (q < .1 ? .1 : -.02), Math.sin(t) * .5 * q) }; for (let k = 0; k < 10; k++) O.cara([p(0, 0), p((k + 1) * .6283, 1), p(k * .6283, 1)], 0, [.72, .74, .76], 1.3);
    }
  }
  for (const p of cosas.piedras) { const y = H(p.x, p.z), s = p.s; O.piedra(p.x, y + s * (p.g ? .18 : .1), p.z, s, p.g ? [.98, .97, .95] : [1.25, 1.18, 1.02], s > .3) } // bolos de granito (g) o cantos de caliza
  for (const p of cosas.pacas) { // rollo de 1,2 m tumbado
    const y = H(p.x, p.z) + .57 + (p.y || 0), f = O.marco(p.x, y, p.z, p.a), n = 20, R = .6, c = [1.02 + r() * .2, .98 + r() * .16, .9 + r() * .1], q = t => [Math.cos(t) * R, Math.max(Math.sin(t) * R, -R * .955)];
    for (let k = 0; k < n; k++) {
      const [x0, y0] = q(k / n * 6.2832), [x1, y1] = q((k + 1) / n * 6.2832); O.cara([f(x0, y0, .6), f(x0, y0, -.6), f(x1, y1, -.6), f(x1, y1, .6)], 7, c, 1.1);
      for (const s of [1, -1]) for (const [e0, e1, z] of [[1, .55, .85], [.55, 0, .62]]) { const w = s * .6, l = [f(x0 * e0, y0 * e0, w), f(x1 * e0, y1 * e0, w), f(x1 * e1, y1 * e1, w + s * .02), f(x0 * e1, y0 * e1, w + s * .02)]; if (!e1) l.pop(); O.cara(s > 0 ? l : l[3] ? [l[1], l[0], l[3], l[2]] : [l[1], l[0], l[2]], 7, c.map(e => e * z), .8) }
    }
  }
  const cab = []; // línea eléctrica de madera con tres hilos
  cosas.postes.forEach((p, i, l) => {
    const a = l[Math.min(i + 1, l.length - 1)], b = l[Math.max(i - 1, 0)], y = H(p.x, p.z), m = O.marco(p.x, y, p.z, Math.atan2(a.z - b.z, a.x - b.x)), w = [.62, .5, .38];
    O.cono(p.x, p.z, .15, y - .3, .095, y + 8.2, 8, 0, w, 1.4); O.caja(m, -.05, .05, 7.7, 7.8, -.85, .85, 0, w, 1);
    for (const s of [-.75, 0, .75]) { const q = m(0, 7.9 + (s ? 0 : .4), s); O.cono(q[0], q[2], .045, q[1] - .1, .03, q[1] + .08, 6, -1, [.32, .36, .34], 1) }
    cab.push([-.75, 0, .75].map(s => m(0, 7.99 + (s ? 0 : .4), s)));
  });
  const AD = [1.12, 1.03, .92], TE = [1, 1, 1];
  if (cosas.palomar) { // palomar redondo de adobe, de dos cuerpos
    const { x, z } = cosas.palomar, y = H(x, z), m = O.marco(x, y, z, 2.2);
    O.cono(x, z, 4.7, y - .8, 4.6, y + 3.5, 28, 4, AD, 2.6); O.cono(x, z, 5.0, y + 3.35, 2.55, y + 4.75, 28, 5, TE, 2.6); O.cono(x, z, 2.6, y + 4.4, 2.6, y + 6.2, 22, 4, AD, 2.6); O.cono(x, z, 2.95, y + 6.05, .05, y + 7.5, 22, 5, TE, 2.6);
    O.caja(m, 4.3, 4.72, 0, 1.55, -.45, .45, -1, [.10, .065, .04], 1); O.caja(m, 4.3, 4.78, 1.55, 1.72, -.62, .62, 0, [.6, .5, .4], 1);
    for (let k = 0; k < 14; k++) O.caja(O.marco(x, y, z, k / 14 * 6.283), 2.4, 2.63, 5.2, 5.42, -.09, .09, -1, [.015, .012, .01], 1);
  }
  if (cosas.nave) { // nave agrícola
    const { x, z, ang } = cosas.nave, m = O.marco(x, H(x, z) - .1, z, ang), pa = [1.3, 1.28, 1.24];
    O.caja(m, -11, 11, -.6, 4.6, -6, 6, 4, pa, 3.2, 0); O.tejado(m, -11, 11, 4.6, 1.7, -6, 6, 5, [.78, .95, 1.12], 2.4, 4, pa, 3.2); O.caja(m, 10.9, 11.05, 0, 3.7, -2.1, 2.1, -1, [.2, .22, .24], 1);
    for (let k = -8; k <= 8; k += 4) O.caja(m, k - .6, k + .6, 3.1, 3.8, 5.9, 6.04, -1, [.05, .06, .07], 1);
  }
  // pueblo con iglesia y molinos en el cerro (lejos: sin detalle fino)
  const casa = (x, z, a, w, d, h) => {
    const m = G.marco(x, T0(x, z), z, a), c = r(), q = c < .45 ? [1.75, 1.8, 1.85] : c < .8 ? [1.25, 1.12, .95] : [1.1, .9, .72]; G.caja(m, -w / 2, w / 2, -2, h, -d / 2, d / 2, 4, q, 4, 0); G.tejado(m, -w / 2, w / 2, h, d * .24, -d / 2, d / 2, 5, [1.05, .95, .9], 4, 4, q, 4);
    for (let k = -w / 2 + 1.6; k < w / 2 - 1; k += 2.8) for (const s of [-1, 1]) if (r() < .75) G.caja(m, k - .4, k + .4, 1 + (h > 4 && r() < .5 ? 2.4 : 0), 2.2 + (h > 4 ? .4 : 0), s * d / 2 - .04, s * d / 2 + .04, -1, [.05, .045, .04], 1, 0);
  };
  for (let i = 0; i < 62; i++) { const a = r() * 6.283, d = 24 + Math.sqrt(r()) * 135; casa(PUEBLO.x + Math.cos(a) * d * .75, PUEBLO.z + Math.sin(a) * d * 1.25, Math.round(r() * 2) * Math.PI / 2 + .3 + (r() - .5) * .2, 9 + r() * 8, 7 + r() * 3, r() < .5 ? 3.4 : 6) }
  {
    const y = T0(PUEBLO.x, PUEBLO.z), m = G.marco(PUEBLO.x, y, PUEBLO.z, 1.9), pi = [1.5, 1.34, 1.1], ng = [.03, .03, .03], c = m(16.25, 0, 0);
    G.caja(m, -15, 13, -2, 11, -6, 6, 4, pi, 4, 0); G.tejado(m, -15, 13, 11, 3.4, -6, 6, 5, TE, 4, 4, pi, 4); G.caja(m, 13, 19.5, -2, 23, -3.3, 3.3, 4, pi, 4); G.caja(m, 12.6, 19.9, 23, 23.7, -3.7, 3.7, 4, [1.2, 1.1, .9], 4); G.caja(m, 13.6, 18.9, 23.7, 27.5, -2.7, 2.7, 4, pi, 4);
    for (const s of [-1, 1]) for (const u of [15, 17.4]) G.caja(m, u - .5, u + .5, 24.4, 26.6, s * 2.72 - .05, s * 2.72 + .05, -1, ng, 1); for (const s of [-1.3, 1.3]) G.caja(m, 18.88, 18.98, 24.4, 26.6, s - .5, s + .5, -1, ng, 1);
    G.cono(c[0], c[2], 3.9, y + 27.5, .1, y + 33, 4, 5, [.8, .85, .95], 4); G.cono(c[0], c[2], .1, y + 33, .05, y + 35.5, 4, -1, [.05, .05, .05], 1);
  }
  for (let i = 0; i < 6; i++) { // molinos encalados
    const x = CERRO.x - 165 + i * 62 + (r() - .5) * 22, z = CERRO.z + (r() - .5) * 26, y = T0(x, z), m = G.marco(x, y, z, 1.25 + (r() - .5) * .3), a0 = r() * 1.57; G.cono(x, z, 4.1, y - 2, 3.6, y + 8.6, 14, 4, [2.1, 2.2, 2.35], 6); G.cono(x, z, 4.1, y + 8.5, .1, y + 12.4, 14, -1, [.06, .055, .05], 1);
    for (let k = 0; k < 4; k++) { const a = a0 + k * Math.PI / 2, c = Math.cos(a), s = Math.sin(a), p = (l, w) => m(4.8, 9.2 + s * l + c * w, c * l - s * w); for (const [w0, w1, l0] of [[-.12, .12, 0], [.12, 1.55, 1.8]]) for (const q of [0, 1]) { const f = [p(l0, w0), p(8.6, w0), p(8.6, w1), p(l0, w1)]; G.cara(q ? f : f.reverse(), -1, w1 > 1 ? [.34, .32, .29] : [.10, .075, .05], 1) } }
  }
  return { cerca: O.cerrar(), lejos: G.cerrar(), cab };
}
function corteza(THREE) { // relieve de corteza en gris
  const w = 256, c = document.createElement('canvas'); c.width = c.height = w * 2; const x = c.getContext('2d'), r = rng(771); x.scale(2, 2); x.fillStyle = '#9a9a9a'; x.fillRect(0, 0, w, w);
  const rep = f => { const X = r() * w, Y = r() * w; for (const a of [-w, 0, w]) for (const b of [-w, 0, w]) { x.save(); x.translate(X + a, Y + b); f(); x.restore() } };
  for (let i = 0; i < 260; i++) { const l = 10 + r() * 25, W = 4 + r() * 7, v = 120 + r() * 95 | 0, g = (r() - .5) * .35; rep(() => { x.rotate(g); x.fillStyle = 'rgba(28,28,28,.75)'; x.beginPath(); x.ellipse(0, 0, W * .62 + 1.5, l * .55 + 1.5, 0, 0, 7); x.fill(); x.fillStyle = `rgb(${v},${v},${v})`; x.beginPath(); x.ellipse(-.5, -.5, W * .56, l * .5, 0, 0, 7); x.fill() }) }
  for (let i = 0; i < 140; i++) { const l = 15 + r() * 45, q = (r() - .5) * 11; rep(() => { x.strokeStyle = 'rgba(20,20,20,.6)'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(q, l / 2, q * .3, l); x.stroke() }) }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}

// ================= el campo =================
export function crearCampo(THREE, { scene, renderer, calidad = 1, semilla = 1, onProgreso, finca, estacion } = {}) {
  const T00 = performance.now(), tiempos = {}, hito = n => { tiempos[n] = Math.round(performance.now() - T00) };
  const fiId = PFINCA[finca] ? finca : 'llanura', esId = PESTACION[estacion] ? estacion : 'otono'; FI = PFINCA[fiId]; ES = PESTACION[esId]; const EST = ES;
  Object.assign(SOL, SOL0); SEM = (typeof semilla === 'string' ? [...semilla].reduce((a, c) => Math.imul(a, 31) + c.charCodeAt(0) | 0, 7) : semilla) | 0; const SEMI = SEM;
  const M = hacerMapa(), PB = poblar(M), { H, donde } = M, grupo = new THREE.Group(), des = []; grupo.name = 'campo'; scene.add(grupo); hito('mapa');
  const attr = renderer.getContext().getContextAttributes(), a2c = !!(attr && attr.antialias), cap = renderer.capabilities; let nq = NIVEL(calidad), Q = CALIDAD[nq];
  const enMonte = (x, z) => { for (const p of PB.perdederos) if (p.tipo !== 'linde' && Math.hypot(p.x - x, p.z - z) < p.r) return true; return false };
  function tipoSuelo(x, z, detalle) { SEM = SEMI; const q = donde(x, z); if (detalle && charco(x, z) > .5) return 'charco'; if (Math.abs(q.c) < 2.25) return 'camino'; if (q.d < 1.25 || M.dArroyo(x, z) < 5 || enMonte(x, z)) return 'linde'; return TIPOS[q.h.tipo] }
  // ¿hay charco (helado o de agua) en x,z? 0..1, con el mismo ruido que pinta el suelo (para el sonido de las pisadas)
  const bil = (A, u, v, c) => { const x0 = Math.floor(u), y0 = Math.floor(v), fx = u - x0, fy = v - y0, g = (i, j) => A[(((j & 255) * 256) + (i & 255)) * 4 + c] / 255; return (g(x0, y0) * (1 - fx) + g(x0 + 1, y0) * fx) * (1 - fy) + (g(x0, y0 + 1) * (1 - fx) + g(x0 + 1, y0 + 1) * fx) * fy };
  const ruJ = (x, z) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j; return bil(RU, i + f * f * (3 - 2 * f), j + g * g * (3 - 2 * g), 0) };
  function charco(x, z) {
    if (!(Math.abs(x) < L && Math.abs(z) < L)) return 0; SEM = SEMI; const q = donde(x, z), n2 = bil(RU, (x / 1700 + .3) * 256 - .5, (z / 1700 + .3) * 256 - .5, 1), M = Math.max(U.uTie.value.z, U.uEst.value.z), ac = Math.abs(q.c); let h = 0;
    if (ac < 2.4) { const rr = Math.exp(-(((ac - .8) / .24) ** 2)), wc = 1 - sst(1.75, 2.35, ac); h = wc * sst(.25, .6, rr) * sst(.62 - .22 * M, .72 - .22 * M, ruJ(x / 2.7 + 30, z / 2.7 + 30) * .7 + n2 * .3) }
    else if (q.d > 1.25 && q.h.tipo === 2) { const u = -x * Math.sin(q.h.aq / 256 * Math.PI) + z * Math.cos(q.h.aq / 256 * Math.PI), p = Math.abs(Math.abs(((u / 14) % 1 + 1) % 1 - .5) - .066); h = sst(.016, .007, p) * sst(.70 - .2 * M, .78 - .2 * M, ruJ(x / 1.7, z / 1.7) * .8 + n2 * .2) }
    else if (q.d > 1.25 && q.h.tipo === 1 && M > 0) { /* mismo umbral que el sombreador: M ya cuenta los charcos de la estación */ const u = -x * q.h.sin + z * q.h.cos, hh = lomoJS(u); h = M * sst(-ASURCO * .3, -ASURCO * .85, hh) * sst(.62, .5, ruJ(x / 3.1 + 9, z / 3.1 + 9) * .7 + n2 * .3 - M * .22) }
    return h;
  }
  const Hf = (x, z) => { SEM = SEMI; return H(x, z) };
  const Hd = (x, z) => { SEM = SEMI; const q = donde(x, z), y = H(x, z); if (q.h.tipo !== 1) return y; const k = sst(1.1, 2.4, Math.min(q.d, M.dArroyo(x, z) - 3.4)); return k ? y + lomoJS(z * q.h.cos - x * q.h.sin) * k : y };

  // ---------- mapas para la tarjeta gráfica ----------
  const dat = (D, w, h, o = {}) => { const t = new THREE.DataTexture(D, w, h, o.f || THREE.RGBAFormat, o.t || THREE.UnsignedByteType); t.minFilter = t.magFilter = o.n ? THREE.NearestFilter : THREE.LinearFilter; if (o.rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; if (o.mip) { t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter } t.needsUpdate = true; des.push(t); return t };
  const DA = new Uint8Array(MP * MP * 4), ID = new Uint8Array(MP * MP * 4);
  M.recorrer(MP, -L, MM, (i, j, x, z, q, ar) => {
    const k = (j * MP + i) * 4; let mb = 0;
    for (const p of PB.perdederos) { if (p.clase === 'viña' || p.clase === 'olivar' || p.clase === 'girasol') continue; const d = Math.hypot(p.x - x, p.z - z); if (d < p.r + 4) mb = Math.max(mb, 1 - sst(p.r * (p.clase === 'monte' ? .9 : p.clase === 'cañaveral' ? .75 : p.clase === 'vivar' ? .3 : .45), p.clase === 'vivar' ? p.r * .75 : p.r + (p.clase === 'monte' ? 4 : 1), d)) }
    DA[k] = lim(Math.min(q.d, Math.max(0, ar - 3.4)) * 20, 0, 255); DA[k + 1] = lim(Math.round(q.c * 10 + 127), 0, 255); DA[k + 2] = 255 * mb; ID[k] = q.h.tipo; ID[k + 1] = q.h.aq; ID[k + 2] = q.h.tinte; ID[k + 3] = q.h.idx;
  });
  function sombrasLargas() { // sombras largas de árboles y edificios: se ven a cualquier distancia sin mapa de sombras
    for (let k = 3; k < DA.length; k += 4) DA[k] = 0; const hz = Math.hypot(SOL.x, SOL.z), cot = Math.min(19, hz / Math.max(SOL.y, .05)), dx = -SOL.x / hz, dz = -SOL.z / hz, som = (x, z, h0, h1, R, f) => {
      const m = (h0 + h1) / 2 * cot, a = (h1 - h0) / 2 * cot + R * .4, cx = x + dx * m, cz = z + dz * m, b = Math.max(a, R) * 1.25 + 2;
      for (let j = Math.max(0, Math.floor((cz - b + L) / MM)); j <= Math.min(MP - 1, (cz + b + L) / MM); j++) for (let i = Math.max(0, Math.floor((cx - b + L) / MM)); i <= Math.min(MP - 1, (cx + b + L) / MM); i++) { const px = (i + .5) * MM - L - cx, pz = (j + .5) * MM - L - cz, u = (px * dx + pz * dz) / a, w = (px * dz - pz * dx) / R, d = Math.sqrt(u * u + w * w); if (d < 1.25) { const k = (j * MP + i) * 4 + 3; DA[k] = 255 - (255 - DA[k]) * (1 - f * (1 - sst(.62, 1.2, d))) } }
    };
    for (const p of PB.plantas) { if (Math.max(Math.abs(p.x), Math.abs(p.z)) > L + 60) continue; const s = p.s; if (p.e === 'encina') som(p.x, p.z, 1.9 * s, 5.3 * s, 2.7 * s, .92); else if (p.e === 'chopo') som(p.x, p.z, 0, 12 * s, .9 * s, .38); else if (p.e === 'almendro') som(p.x, p.z, .8 * s, 3.4 * s, 1.5 * s, .36); else som(p.x, p.z, 0, 1.3 * p.sy, .95 * s, .55) }
    const c = PB.cosas; for (const m of c.majanos) som(m.x, m.z, 0, m.h, m.r, .8); for (const p of c.piedras) if (p.s > .5) som(p.x, p.z, 0, p.s * 1.1, p.s, .7); for (const p of c.pacas) som(p.x, p.z, 0, 1.15, .75, .85); if (c.palomar) som(c.palomar.x, c.palomar.z, 0, 6.6, 4.2, .95); if (c.nave) som(c.nave.x, c.nave.z, 0, 5.4, 9, .95);
  }
  sombrasLargas();
  const FA = new Uint8Array(FP * FP * 4), pal = [ORO.map((v, i) => v * (EST.pri ? [.8, .78, .74][i] : 1)), TIE.map((v, i) => v * FI.suelo[i]), VER.map((v, i) => v * (EST.pri ? [1.0, 1.1, .85][i] : EST.inv ? [.95, .9, .95][i] : 1))], s8 = v => 255 * Math.pow(lim(v, 0, 1), 1 / 2.2);
  M.recorrer(FP, -LEJ, 2 * LEJ / FP, (i, j, x, z, q) => {
    const k = (j * FP + i) * 4, t = q.h.tipo, f = .78 + .4 * q.h.tinte / 255, c = Math.abs(q.c) < 4 ? CAM : q.d < 4 ? HIE.map(e => e * .8) : pal[t].map((e, i) => e * f * tonoJS(t, q.h.tinte / 255)[i]); for (let e = 0; e < 3; e++) FA[k + e] = s8(c[e]); FA[k + 3] = 255 * [.95, 0, .6][t];
  });
  const RU = new Uint8Array(256 * 256 * 4); { const r = rng(5); for (let i = 0; i < RU.length; i++) RU[i] = r() * 256 }
  hito('mapas');
  const tF = dat(FA, FP, FP, { mip: 1 }); tF.colorSpace = THREE.SRGBColorSpace; tF.anisotropy = 4;
  const capas = (D, w, n, srgb) => { const t = new THREE.DataArrayTexture(D, w, w, n); t.format = THREE.RGBAFormat; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(Q.aniso, cap.getMaxAnisotropy()); t.needsUpdate = true; des.push(t); return t };
  const liso = f => { const a = new Uint8Array(4 * 4 * 8 * 4); for (let l = 0; l < 8; l++) for (let i = 0; i < 16; i++) a.set(f(l), (l * 16 + i) * 4); return a };
  const gris = dat(new Uint8Array([90, 100, 60, 255]), 1, 1), COL0 = [TIE, HIE, CAM, HIE, [.45, .29, .15], [.29, .14, .08], [.32, .27, .21], [.48, .32, .12]], vec = a => a.map(v => new THREE.Vector3(...v));
  const RELOJ = { value: 0 }, tR = dat(RU, 256, 256, { rep: 1, mip: 1 }), NPT = 128, CPT = .25; // hierba pisada: 128×128 casillas de 25 cm (32 m) que siguen a la cámara
  const U = {
    tD: { value: dat(DA, MP, MP) }, tI: { value: dat(ID, MP, MP, { n: 1 }) }, uR: { value: tR }, uN0: { value: tR }, tH: { value: dat(M.HH, NT + 1, NT + 1, { n: 1, f: THREE.RedFormat, t: THREE.FloatType }) }, tF: { value: tF },
    uCo: { value: capas(liso(l => [...COL0[l].map(s8), 255]), 4, 8, 1) }, uNo: { value: capas(liso(() => [128, 128, 150, 255]), 4, 8) }, uPl: { value: gris }, uPn: { value: dat(new Uint8Array([128, 128, 255, 255]), 1, 1) }, uBk: { value: null }, tC: { value: gris }, uListo: { value: 0 },
    uSH: { value: vec([[.45, .54, .66], [.10, .15, .24], [.07, .05, .02], [.10, .07, .03], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]]) }, uSolC: { value: new THREE.Vector3(4.1, 3.075, 2.01) }, uZona: { value: new THREE.Vector4(1e6, 0, 30, 0) }, uT: RELOJ, uTn: RELOJ, uRad: { value: 50 }, uCob: { value: .43 }, uTie: { value: new THREE.Vector4(0, 0, 0, .3) }, uSangre: { value: 1 }, uEsc: { value: 1 }, uEst: { value: new THREE.Vector4(ES.inv, ES.pri, ES.inv ? .3 : ES.pri ? .3 : 0, ES.inv) }, uSue: { value: new THREE.Vector3(...FI.suelo) }, uPied: { value: FI.piedras ? 1 : 0 }, uNubT: { value: 0 }, uLlu: { value: 0 }, uAz: { value: 0 }, uSol: { value: new THREE.Vector3(SOL.x, SOL.y, SOL.z) }, uCam: { value: new THREE.Vector3() }, uCam2: { value: new THREE.Vector2() }, uZoom: { value: 1 }, uPis: { value: Array.from({ length: 8 }, () => new THREE.Vector4(1e6, 0, 0, .7)) }, uPisT: { value: dat(new Uint8Array(NPT * NPT * 4).map((_, i) => i % 4 === 2 ? 0 : 128), NPT, NPT, { rep: 1 }) }, uPisC: { value: new THREE.Vector3(1e6, 0, 0) },
  };
  const UL = { arbol: { value: new THREE.Vector4() }, mata: { value: new THREE.Vector4() } };

  // ---------- luz, bruma y cielo ----------
  ponerNiebla(THREE, M.hondo); const nieblaAntes = scene.fog; scene.fog = new THREE.Fog(0xaab6c2, -1, -1); // near y far no son distancias: llevan el sol y el tiempo a la bruma de todos los materiales
  const sol = new THREE.DirectionalLight(new THREE.Color().setRGB(1, .75, .49), 4.1 * Math.PI); sol.name = 'sol'; sol.castShadow = true; sol.shadow.bias = -.0006; sol.shadow.normalBias = .05; sol.shadow.radius = 1.6;
  { const c = sol.shadow.camera; c.left = -56; c.right = 56; c.top = 16; c.bottom = -16; c.near = 10; c.far = 420 }
  grupo.add(sol, sol.target); if (!renderer.shadowMap.enabled) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap }
  const sm = (vs, fs, o = {}, un = {}) => { const m = new THREE.ShaderMaterial({ uniforms: Object.assign(THREE.UniformsUtils.merge([THREE.UniformsLib.lights, THREE.UniformsLib.fog]), U, un), vertexShader: vs, fragmentShader: fs, lights: true, fog: true, ...o }); des.push(m); return m };
  const malla1 = (g, m, n, o = {}) => { const e = new THREE.Mesh(g, m); e.name = n; e.receiveShadow = true; Object.assign(e, o); des.push(g); grupo.add(e); return e };
  malla1(new THREE.SphereGeometry(1, 48, 32), sm(VS_CIELO, FS_CIELO, { side: THREE.BackSide, depthWrite: false, lights: false, fog: false }), 'cielo', { frustumCulled: false, renderOrder: 5, receiveShadow: false });

  // ---------- terreno ----------
  const matS = sm(VS_TERRENO, GL_SUELO), geo = (P, N, I) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return g };
  {
    const TC = 56, W = M.W, NV = new Float32Array(W * W * 3), h = (a, b) => a >= 0 && b >= 0 && a < W && b < W ? M.HH[b * W + a] : M.T0(a * PASO - L, b * PASO - L);
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const a = h(i - 1, j) - h(i + 1, j), b = h(i, j - 1) - h(i, j + 1), l = Math.hypot(a, b, 2 * PASO); NV.set([a / l, 2 * PASO / l, b / l], (j * W + i) * 3) }
    for (let cj = 0; cj < 5; cj++) for (let ci = 0; ci < 5; ci++) {
      const P = [], N = [], I = [], w = TC + 1;
      for (let j = 0; j <= TC; j++) for (let i = 0; i <= TC; i++) { const a = ci * TC + i, b = cj * TC + j, k = b * W + a; P.push(a * PASO - L, M.HH[k], b * PASO - L); N.push(NV[k * 3], NV[k * 3 + 1], NV[k * 3 + 2]); if (i < TC && j < TC) { const q = j * w + i; I.push(q, q + w, q + 1, q + 1, q + w, q + w + 1) } }
      const falda = (f, inv) => { const b = P.length / 3; for (let k = 0; k <= TC; k++) { const q = f(k); P.push(P[q * 3], P[q * 3 + 1] - 2, P[q * 3 + 2]); N.push(N[q * 3], N[q * 3 + 1], N[q * 3 + 2]); if (k) { const a = f(k - 1); inv ? I.push(a, b + k - 1, q, q, b + k - 1, b + k) : I.push(a, q, b + k - 1, q, b + k, b + k - 1) } } };
      if (!ci) falda(k => k * w, 1); if (ci === 4) falda(k => k * w + TC, 0); if (!cj) falda(k => k, 0); if (cj === 4) falda(k => TC * w + k, 1); malla1(geo(P, N, I), matS, 'suelo').renderOrder = 2;
    }
    const X = []; for (let x = -L; x <= L; x += 25) X.push(x); { let x = L, p = 25; while (x < LEJ - 60) { p *= 1.16; x = Math.min(LEJ, x + Math.min(p, 190)); X.push(x); X.unshift(-x) } }
    const n = X.length, P = [], N = [], I = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const e = Math.max(5, (Math.max(Math.abs(X[i]), Math.abs(X[j])) - L) * .03); P.push(X[i], M.T0(X[i], X[j]), X[j]); const a = M.T0(X[i] - e, X[j]) - M.T0(X[i] + e, X[j]), b = M.T0(X[i], X[j] - e) - M.T0(X[i], X[j] + e), l = Math.hypot(a, b, 2 * e); N.push(a / l, 2 * e / l, b / l); if (i < n - 1 && j < n - 1 && !(X[i] >= -L && X[i + 1] <= L && X[j] >= -L && X[j + 1] <= L)) { const q = j * n + i; I.push(q, q + n, q + 1, q + 1, q + n, q + n + 1) } }
    malla1(geo(P, N, I), matS, 'lejos').renderOrder = 2;
  }
  hito('terreno');

  // ---------- surcos con relieve: bloques que van y vienen con la cámara, encajados en la labor de cada parcela ----------
  const TS = SURCO * 8, barb = M.hojas.filter(h => h.tipo === 1 && h.idx && h.R < 1200).map(h => { let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (const p of h.p) { const u = -p.x * h.sin + p.z * h.cos, v = p.x * h.cos + p.z * h.sin; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v) } return { h, u0: u0 - 16, u1: u1 + 16, v0: v0 - 16, v1: v1 + 16 } });
  const matR = sm(VS_SURCOS, GL_SUELO, { defines: { SURCOS: 1 }, side: THREE.DoubleSide }), NSU = 500, surcos = [[80, 8], [40, 3]].map(([nu, nv], k) => {
    const P = [], I = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { P.push((i / nu - .5) * TS, 0, (j / nv - .5) * TS); if (i < nu && j < nv) { const q = j * (nu + 1) + i; I.push(q, q + 1, q + nu + 1, q + 1, q + nu + 2, q + nu + 1) } }
    const g = new THREE.InstancedBufferGeometry(), a = new THREE.InstancedBufferAttribute(new Float32Array(NSU * 4), 4); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aP', a); g.instanceCount = 0; return malla1(g, matR, 'surcos' + k, { frustumCulled: false, visible: false, renderOrder: 1 });
  });
  let sx = 1e9, sz = 0; const cs = [0, 0];
  function ponSurcos(cx, cz, px, pz) { // cx,cz: centro del relieve, adelantado; px,pz: cámara
    if (Math.hypot(cx - sx, cz - sz) < 1.5) return; sx = cx; sz = cz; U.uZona.value.set(cx, cz, Q.surcos, 0); const R = Q.surcos + TS * .75; cs[0] = cs[1] = 0;
    for (const b of barb) {
      const h = b.h, u = -cx * h.sin + cz * h.cos, v = cx * h.cos + cz * h.sin; if (u < b.u0 - R || u > b.u1 + R || v < b.v0 - R || v > b.v1 + R) continue; const pu = -px * h.sin + pz * h.cos, pv = px * h.cos + pz * h.sin;
      for (let i = Math.floor(Math.max(b.u0, u - R) / TS); i <= Math.min(b.u1, u + R) / TS; i++) for (let j = Math.floor(Math.max(b.v0, v - R) / TS); j <= Math.min(b.v1, v + R) / TS; j++) { const u0 = (i + .5) * TS, v0 = (j + .5) * TS; if ((u0 - u) ** 2 + (v0 - v) ** 2 > R * R) continue; const k = (u0 - pu) ** 2 + (v0 - pv) ** 2 < 200 ? 0 : 1; if (cs[k] >= NSU) continue; const a = surcos[k].geometry.attributes.aP.array, o = cs[k]++ * 4; a[o] = u0; a[o + 1] = v0; a[o + 2] = h.aq; a[o + 3] = h.idx }
    }
    for (let k = 0; k < 2; k++) { const m = surcos[k], a = m.geometry.attributes.aP; m.geometry.instanceCount = cs[k]; m.visible = cs[k] > 0; if (cs[k]) { a.clearUpdateRanges(); a.addUpdateRange(0, cs[k] * 4); a.needsUpdate = true } }
  }

  // ---------- hierba, rastrojo, siembra y terrones ----------
  const HB = [], capaH = (g, vs, fs, nombre, def, o) => { const gi = new THREE.InstancedBufferGeometry(); gi.index = g.index; for (const k in g.attributes) gi.setAttribute(k, g.attributes[k]); const un = { uC0: { value: new THREE.Vector2() }, uG: { value: new THREE.Vector4() }, uN: { value: 1 } }; HB.push({ g: gi, un, mesh: malla1(gi, sm(vs, fs, { side: THREE.DoubleSide, defines: def, ...o }, un), nombre, { frustumCulled: false, renderOrder: -1 }) }) };
  {
    const r = rng(91), P = [], B = [], I = []; for (let k = 0; k < 6; k++) { const b = P.length / 3, q = [(k + r()) / 3 - 1, r() * 2 - 1, r(), r()]; for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { P.push(s, i / 2, 0); B.push(...q) } I.push(b, b + 1, b + 2, b + 2, b + 1, b + 3, b + 2, b + 3, b + 4, b + 4, b + 3, b + 5) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(B, 4)); g.setIndex(I); capaH(g, VS_HIERBA, FS_HIERBA(false), 'briznas', { BRIZNAS: 1 });
  }
  const tar = new THREE.BufferGeometry(); tar.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, -.5, 1, 0, .5, 1, 0], 3)); tar.setIndex([0, 1, 2, 2, 1, 3]);
  capaH(tar, VS_HIERBA, FS_HIERBA(a2c), 'tarjetas', {}, { alphaToCoverage: a2c }); capaH(tar, VS_HIERBA, FS_HIERBA(a2c), 'lindes', {}, { alphaToCoverage: a2c }); capaH(new THREE.IcosahedronGeometry(1, 0), VS_TERRON, FS_TERRON, 'terrones', {});
  function calHierba() { const f = (h, R, d, r0, solo) => { const s = 1 / Math.sqrt(d), hs = R * .78; h.ad = R * .52; h.s = s; h.N = Math.ceil(2 * hs / s); h.g.instanceCount = h.N * h.N; h.un.uG.value.set(s, R, r0, solo); h.un.uN.value = h.N }; U.uRad.value = Q.tarjetas[0]; f(HB[0], ...Q.briznas, 0, 0); f(HB[1], ...Q.tarjetas, Q.briznas[0], 0); f(HB[2], Q.lindes, .16, Q.tarjetas[0], 1); f(HB[3], ...Q.terrones, 0, 0) }

  { // ---------- agua del arroyo ----------
    const P = [], N = [], I = []; let k = 0; for (let z = -L; z <= L; z += 2.5, k++) { const x = M.arroyoX(z), v = Math.abs(donde(x, z).c) < 2.6, w = v ? .02 : .55 + .75 * vn(z / 9, 3), y = H(x, z) + (v ? -1 : .1); P.push(x - w, y, z, x + w, y, z); N.push(0, 1, 0, 0, 1, 0); if (k) { const b = k * 2; I.push(b - 2, b, b - 1, b - 1, b, b + 1) } }
    const m = new THREE.MeshStandardMaterial({ color: 0x2b2a22, roughness: .1, metalness: 0 }); des.push(m); malla1(geo(P, N, I), m, 'agua');
  }
  const ob = levantar(THREE, M, PB.cosas), matC = sm(VS_COSA, FS_COSA); malla1(ob.cerca, matC, 'obra').castShadow = true; malla1(ob.lejos, matC, 'pueblo');
  { const P = []; for (let i = 1; i < ob.cab.length; i++) for (let c = 0; c < 3; c++) { const a = ob.cab[i - 1][c], b = ob.cab[i][c]; if (Math.hypot(a[0] - b[0], a[2] - b[2]) > 75) continue; for (let k = 0; k < 10; k++) for (const t of [k / 10, (k + 1) / 10]) P.push(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 3.6 * t * (1 - t), a[2] + (b[2] - a[2]) * t) }
    if (P.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); const m = new THREE.LineBasicMaterial({ color: 0x1c1d20, transparent: true, opacity: .3 }), l = new THREE.LineSegments(g, m); l.name = 'cables'; des.push(g, m); grupo.add(l) } }
  hito('obra');

  // ---------- árboles y matas ----------
  const base = o => { const m = new THREE.MeshStandardMaterial(Object.assign({ roughness: .8, metalness: 0, side: THREE.DoubleSide }, o)); m.alphaToCoverage = a2c; des.push(m); return m };
  function matPlanta(tipo) {
    const m = base(); m.defines = { STANDARD: '', USE_UV: '' };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, U, { uL: UL[tipo], uFijo: { value: 0 } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + GL_VERT).replace('#include <begin_vertex>', GL_POS);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uPl,uPn,uBk; varying vec4 vV; varying vec2 vB; varying float vNub,vNuc; float aoV,esHoja,reliB,tras=0.; vec3 ntx; vec2 gB=vec2(0.);' + GL_UTIL)
        .replace('#include <map_fragment>', `
 if(vV.z<ruidoPx())discard; aoV=vV.x; esHoja=vV.y<.5?1.:0.; reliB=0.; ntx=vec3(0.); float lam=vUv.y<.25||(vUv.y<.5&&vUv.x<.75)||vUv.y>.75?1.:.12;
 if(esHoja>.5){ vec4 tx=texture2D(uPl,vUv),nx=texture2D(uPn,vUv); ntx=nx.xyz*2.-1.; tx.a=nx.b*(1.+.22*nivel(vUv*2048.)); if(vV.w<60.)tx.a*=smoothstep(.1,.42,abs(dot(normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition))),normalize(vViewPosition)))); if(vNuc>.5)tx.a*=mix(smoothstep(.12,.62,abs(dot(normalize(vNormal),normalize(vViewPosition)))),1.,smoothstep(25.,45.,vV.w))*smoothstep(6.,15.,vV.w); diffuseColor*=tx; diffuseColor.rgb*=mix(.55,1.12,aoV); esHoja=.55; tras=lam; }
 else{ float bk=texture2D(uBk,vB).r; reliB=bk; float eB=max(1./512.,.5*max(length(fwidth(vB)),1e-5)); gB=vec2(texture2D(uBk,vB+vec2(eB,0.)).r-texture2D(uBk,vB-vec2(eB,0.)).r,texture2D(uBk,vB+vec2(0.,eB)).r-texture2D(uBk,vB-vec2(0.,eB)).r)/(2.*eB); vec2 q=vV.yy; ${GL_CORT} diffuseColor=vec4(t*mix(.25,1.25,bk*bk)*mix(.45,1.,aoV),1.); }`)
        .replace('#include <color_fragment>', '#include <color_fragment>\n if(vColor.r>2.5){ vec3 tw=diffuseColor.rgb/max(vColor,vec3(.01))*.62; if(esHoja>.5){ float fm=step(.28,fract(sin(dot(floor(vUv*900.),vec2(12.9898,78.233)))*43758.5453)); diffuseColor.rgb=mix(tw,vec3(.9,.74,.78)*(.7+.3*aoV),fm); } else diffuseColor.rgb=tw; }\n else if(vColor.g>1.2){ if(esHoja>.5){ float l=dot(diffuseColor.rgb,vec3(.3,.55,.15)); diffuseColor.rgb=mix(vec3(l)*vec3(.97,1.,1.02),diffuseColor.rgb,.42)*.5; } else diffuseColor.rgb*=.5; }').replace('#include <alphatest_fragment>', GL_ALFA(a2c)).replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''))
        .replace('#include <normal_fragment_maps>', `
 if(esHoja>.5)normal=normalize(normal+vec3(ntx.xy,0.)*mix(.85,.3,smoothstep(8.,45.,vV.w)));
 else{ vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition); float hx=dot(gB,dFdx(vB)),hy=dot(gB,dFdy(vB)); vec3 r1=cross(py,normal),r2=cross(normal,px); float de=dot(px,r1); normal=normalize(abs(de)*normal-.022*sign(de)*(hx*r1+hy*r2)); }`)
        .replace('#include <lights_fragment_begin>', conTraslucidez(THREE, 'vec3(1.2,1.25,.6)*tras'))
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.indirectDiffuse*=mix(.5,1.,aoV); reflectedLight.directDiffuse*=vNub; reflectedLight.directSpecular*=aoV*.1*vNub; reflectedLight.indirectSpecular*=aoV*aoV*.25;').replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.a=cob;');
    };
    m.customProgramCacheKey = () => 'galgos-planta' + a2c;
    const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), uFijo = { value: .35 }; d.defines = { USE_UV: '' }; des.push(d);
    d.onBeforeCompile = s => { Object.assign(s.uniforms, U, { uL: UL[tipo], uFijo }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + GL_VERT).replace('#include <begin_vertex>', GL_POS); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uPn; varying vec4 vV;').replace('#include <map_fragment>', ' if(vV.y<.5&&texture2D(uPn,vUv).b<.42)discard;') };
    d.customProgramCacheKey = () => 'galgos-sombra'; return { m, d, uFijo };
  }
  const MAT = { arbol: matPlanta('arbol'), mata: matPlanta('mata') }, ESP = [], porN = {};
  const especie = (nombre, tipo, nc, capCerca, fn) => { const g = [fn(true), fn(false)]; for (const q of g) { q.computeBoundingBox(); des.push(q) } const e = { nombre, tipo, geo: g, nc, items: [], capCerca }, k = nombre.replace(/\d$/, ''); ESP.push(e); (porN[k] = porN[k] || []).push(e) };
  SEM = 0; // la forma de cada especie no depende de la partida
  [11, 23].forEach((s, i) => especie('encina' + i, 'arbol', NA, 40, q => arbol(THREE, s, false, q))); [51, 57].forEach((s, i) => especie('chopo' + i, 'arbol', PELADOS.chopo.n, 40, q => pelado(THREE, s, PELADOS.chopo, q))); especie('almendro0', 'arbol', PELADOS.almendro.n, 40, q => pelado(THREE, 63, PELADOS.almendro, q)); especie('olivo0', 'arbol', NO, 40, q => olivo(THREE, 41, q));
  for (const [n, s] of [['jara', 101], ['lentisco', 103], ['zarza', 105], ['retama', 107], ['romero', 109]]) especie(n + '0', 'mata', MATAS[n].n, 160, q => mata(THREE, s, MATAS[n], q)); especie('cana0', 'mata', 26, 160, q => canas(THREE, 111, q)); especie('cepa0', 'mata', PELADOS.cepa.n, 160, q => pelado(THREE, 113, PELADOS.cepa, q)); especie('girasol0', 'mata', NGI, 700, q => girasol(THREE, 117, q)); SEM = SEMI; hito('especies');
  const NARB = 6, TIN0 = { olivo: [1.62, 1.72, 1.56], cepa: [.5, .4, .34], girasol: [1.1, 1.05, 1], encina: [.50, .53, .56], jara: [.72, .66, .58], lentisco: [.62, .64, .56], zarza: [.8, .7, .62], retama: [.66, .62, .5], romero: [.8, .76, .8], chopo: [.5, .46, .42], almendro: [.62, .56, .54], cana: [.86, .8, .72] };
  const TIN = EST.pri ? { ...TIN0, almendro: [3.6, 1, 1] } : TIN0; // r > 2,5: almendro en flor (lo leen los sombreadores)
  for (const p of PB.plantas) { const ch = p.e === 'chaparro', l = porN[{ chaparro: 'encina' }[p.e] || p.e], e = l[Math.floor(p.t * l.length * .999)], t = TIN[p.e] || TIN.encina, g = p.c; e.items.push({ x: p.x, y: H(p.x, p.z) - (ch ? 1.9 * p.sy : .05), z: p.z, ry: p.ry, s: p.s * (ch ? 1.25 : 1), sy: p.sy, c: [g * t[0] * (.94 + p.t * .16), g * t[1], g * t[2] * (1.06 - p.t * .2)] }) }
  const OB = new THREE.Object3D();
  for (const e of ESP) {
    const n = e.n = e.items.length, b = e.geo[0].boundingBox; e.X = new Float32Array(n * 4); e.MT = new Float32Array(n * 16); e.CO = new Float32Array(n * 3); e.alto = b.max.y; e.radio = Math.max(b.max.x, -b.min.x, b.max.z, -b.min.z);
    e.items.forEach((it, i) => { OB.position.set(it.x, it.y, it.z); OB.rotation.set(0, it.ry, 0); OB.scale.set(it.s, it.sy, it.s); OB.updateMatrix(); OB.matrix.toArray(e.MT, i * 16); e.CO.set(it.c, i * 3); e.X.set([it.x, it.y + e.alto * it.sy * .5, it.z, Math.max(e.alto * it.sy * .55, e.radio * it.s)], i * 4) });
    e.G = new Map(); for (let i = 0; i < n; i++) { const k = Math.floor(e.X[i * 4] / 64) * 4096 + Math.floor(e.X[i * 4 + 2] / 64); let a = e.G.get(k); if (!a) e.G.set(k, a = []); a.push(i) } // rejilla de 64 m: con miles de olivos o encinas no se recorren todos
    e.mesh = e.geo.map((g, k) => {
      const cp = Math.max(1, Math.min(n, k ? Math.max(420, e.capCerca) : e.capCerca)), m = new THREE.InstancedMesh(g, MAT[e.tipo].m, cp); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cp * 3), 3); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
      m.count = 0; m.visible = false; m.frustumCulled = false; m.receiveShadow = true; m.customDepthMaterial = MAT[e.tipo].d; m.name = e.nombre + (k ? '-media' : '-cerca'); m.userData.sombra = 0;
      const total = g.index.count, madera = total - (k ? nMedia(e.nc) : e.nc) * 12; // en el mapa de sombras, solo las próximas y parte de los ramilletes, más grandes
      m.onBeforeShadow = () => { m.userData.vis = m.count; m.count = m.userData.sombra; g.setDrawRange(0, Math.min(total, madera + Math.ceil(e.nc * Q.sombraF) * 12)) }; m.onAfterShadow = () => { m.count = m.userData.vis; g.setDrawRange(0, Infinity) }; grupo.add(m); return m;
    });
    e.items = null;
  }
  hito('siembra');

  // ---------- impostores: cada especie fotografiada desde 8 lados ----------
  const LI = 2048; let impo = null;
  function impostores() {
    const rt = () => { const t = new THREE.WebGLRenderTarget(LI, LI, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); des.push(t); return t }, RA = rt(), RB = rt();
    const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uPl: U.uPl, uPn: U.uPn, uBk: U.uBk, uQ: { value: 0 } }, vertexShader: 'attribute vec3 aC;attribute vec4 aD;varying vec2 vu,vB;varying vec4 vV;varying vec3 vN,vP;void main(){vP=(modelViewMatrix*vec4(position,1.)).xyz;vu=uv;vB=aC.xy;vV=aD;vN=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform sampler2D uPl,uBk,uPn;uniform float uQ;varying vec2 vu,vB;varying vec4 vV;varying vec3 vN,vP;void main(){vec4 c;vec3 n=normalize(vN);
       if(vV.w<.5){c=texture2D(uPl,vu);vec3 q=texture2D(uPn,vu).xyz;c.a=q.b*smoothstep(.1,.42,abs(normalize(cross(dFdx(vP),dFdy(vP))).z));if(c.a<.36)discard;c.rgb*=mix(.55,1.12,vV.y);q=q*2.-1.;n=normalize(n+vec3(q.x,0.,q.y)*.45);}
       else{float b=texture2D(uBk,vB).r;vec2 q=vV.ww;${GL_CORT}c=vec4(t*mix(.3,1.2,b*b)*mix(.45,1.,vV.y),1.);} gl_FragColor=uQ<.5?vec4(sqrt(c.rgb),1.):vec4(n*.5+.5,vV.y);}` });
    const es = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 60), me = new THREE.Mesh(ESP[0].geo[0], mat); me.frustumCulled = false; es.add(me);
    const ant = renderer.getRenderTarget(), cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha(), ac = renderer.autoClear, sa = renderer.shadowMap.autoUpdate; renderer.autoClear = false; renderer.shadowMap.autoUpdate = false;
    [RA, RB].forEach((R, k) => {
      R.scissorTest = true; R.viewport.set(0, 0, LI, LI); R.scissor.set(0, 0, LI, LI); R.texture.generateMipmaps = false; renderer.setRenderTarget(R); renderer.setClearColor(new THREE.Color().setRGB(.6, .75, .6), k ? .8 : 0); renderer.clear(); mat.uniforms.uQ.value = k;
      ESP.forEach((e, i) => {
        const arb = i < NARB, t = arb ? 256 : 128, j = i - NARB, x0 = arb ? 0 : (j % 2) * 8 * t, y0 = arb ? i * t : NARB * 256 + (j >> 1) * t, y1 = e.alto * 1.02, b = t / 64; e.imp = [x0 / LI, y0 / LI, t / LI]; e.quad = [e.radio * 2.3, y1 * 1.08 + .25, -.25]; me.geometry = e.geo[0];
        cam.right = e.quad[0] / 2; cam.left = -cam.right; cam.top = e.quad[1] / 2; cam.bottom = -cam.top; cam.updateProjectionMatrix(); const cy = e.quad[1] / 2 - .25;
        for (let v = 0; v < 8; v++) { const a = v * Math.PI / 4; cam.position.set(Math.sin(a) * 25, cy, Math.cos(a) * 25); cam.lookAt(0, cy, 0); R.viewport.set(x0 + v * t + b, y0 + b, t - 2 * b, t - 2 * b); R.scissor.copy(R.viewport); if (v === 7 && i === ESP.length - 1) R.texture.generateMipmaps = true; renderer.setRenderTarget(R); renderer.render(es, cam) }
      });
      R.viewport.set(0, 0, LI, LI); R.scissor.set(0, 0, LI, LI);
    });
    renderer.setRenderTarget(ant); renderer.setClearColor(cc, ca); renderer.autoClear = ac; renderer.shadowMap.autoUpdate = sa; mat.dispose();
    const g = new THREE.PlaneGeometry(1, 1), n = ESP.reduce((s, e) => s + e.n, 0), I1 = new Float32Array(n * 4), I2 = new Float32Array(n * 4); g.translate(0, .5, 0); const m = base({ roughness: .9 }), im = new THREE.InstancedMesh(g, m, n), mx = new THREE.Matrix4(); im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); let k = 0;
    for (const e of ESP) for (let i = 0; i < e.n; i++, k++) { const q = e.MT.subarray(i * 16, i * 16 + 16), s = Math.hypot(q[0], q[2]); mx.makeScale(s, q[5], s).setPosition(q[12], q[13], q[14]); im.setMatrixAt(k, mx); im.instanceColor.array.set(e.CO.subarray(i * 3, i * 3 + 3), k * 3); I1.set([...e.imp, Math.atan2(q[8], q[10])], k * 4); I2.set([...e.quad, (e.tipo === 'arbol' ? 0 : 1) + (/chopo|almendro|cana|cepa|girasol/.test(e.nombre) ? 2 : 0)], k * 4) }
    g.setAttribute('aI', new THREE.InstancedBufferAttribute(I1, 4)); g.setAttribute('aQ', new THREE.InstancedBufferAttribute(I2, 4));
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, U, { uLA: UL.arbol, uLM: UL.mata, tA: { value: RA.texture }, tB: { value: RB.texture } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aI,aQ; uniform vec3 uCam; uniform float uZoom,uT; uniform vec4 uLA,uLM; varying vec4 vU; varying vec2 vF; varying float vF2,vNub; uniform sampler2D uN0; uniform float uTn;\n' + GL_NUB).replace('#include <begin_vertex>', `
 vec3 org=instanceMatrix[3].xyz; vec3 ha=uCam-org; float dis=length(ha)*uZoom; ha.y=0.; ha=normalize(ha+vec3(1e-4,0.,0.)); vec4 lm=mod(aQ.w,2.)<.5?uLA:uLM; vF2=aQ.w>1.5?.03:.22; vNub=nube(org.xz,dis); float ap=smoothstep(lm.z-lm.w,lm.z,dis);
 vec3 transformed=vec3(ha.z,0.,-ha.x)*position.x*aQ.x+vec3(0.,position.y*aQ.y+aQ.z,0.); if(ap<=0.)transformed=vec3(0.,-1e4,0.);
 float vi=mod((atan(ha.x,ha.z)-aI.w)/.78539816+16.,8.); vec2 q=(vec2(position.x+.5,position.y)*.96875+.015625)*aI.z; vU=vec4(aI.xy+q,vi,aI.z); vF=vec2(ap,aI.w);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tA,tB; varying vec4 vU; varying vec2 vF; varying float vF2,vNub; float aoV,esHoja; vec4 nB;' + GL_UTIL).replace('#include <map_fragment>', `
 float rp=ruidoPx(); if(rp<=1.-vF.x)discard; float ve=mod(floor(vU.z+fract(rp*7.31)),8.); vec2 iu=vU.xy+vec2(ve*vU.w,0.),gx=dFdx(vU.xy),gy=dFdy(vU.xy); float gm=max(length(gx),length(gy)),gl=vU.w/14.; if(gm>gl){gx*=gl/gm;gy*=gl/gm;}
 vec4 tx=textureGrad(tA,iu,gx,gy); nB=textureGrad(tB,iu,gx,gy); tx.rgb/=max(tx.a,.08); tx.a*=1.+.16*nivel(vU.xy*${F(LI)}); diffuseColor*=vec4(tx.rgb*tx.rgb,tx.a); aoV=nB.a; esHoja=1.;`)
        .replace('#include <color_fragment>', '#include <color_fragment>\n if(vColor.r>2.5){ vec3 tw=diffuseColor.rgb/max(vColor,vec3(.01)); diffuseColor.rgb=mix(tw*.6,vec3(.88,.73,.77),.62); } else if(vColor.g>1.2){ float l=dot(diffuseColor.rgb,vec3(.3,.55,.15)); diffuseColor.rgb=mix(vec3(l)*vec3(.97,1.,1.02),diffuseColor.rgb,.42)*.5; }').replace('#include <alphatest_fragment>', GL_ALFA(false)).replace('#include <normal_fragment_maps>', ' vec3 no=nB.xyz*2.-1.; float cy=cos(vF.y),sy=sin(vF.y); no=vec3(no.x*cy+no.z*sy,no.y,-no.x*sy+no.z*cy); normal=normalize((viewMatrix*vec4(no,0.)).xyz);')
        .replace('#include <lights_fragment_begin>', conTraslucidez(THREE, 'vec3(1.2,1.25,.6)*vF2')).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directDiffuse*=mix(.55,1.,aoV)*vNub; reflectedLight.indirectDiffuse*=mix(.5,1.,aoV); reflectedLight.directSpecular*=0.; reflectedLight.indirectSpecular*=.1*aoV;').replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.a=cob;');
    };
    m.customProgramCacheKey = () => 'galgos-imp'; im.frustumCulled = false; im.name = 'impostores'; des.push(g); grupo.add(im); impo = im;
  }

  // ---------- polvo y barro del derrape ----------
  const NPO = 900, po = { i: 0, t: 0, g: new THREE.InstancedBufferGeometry() }; po.g.setAttribute('position', tar.attributes.position); po.g.setIndex([0, 1, 2, 2, 1, 3]); po.g.instanceCount = NPO;
  po.A = [0, 1, 2].map(k => { const a = new THREE.InstancedBufferAttribute(new Float32Array(NPO * 4).fill(k ? 0 : -99), 4); a.setUsage(THREE.DynamicDrawUsage); po.g.setAttribute('p' + k, a); return a });
  // p0: origen y nacimiento · p1: velocidad y clase (0 polvo, 1 terrón, 2 brizna) · p2: color y tamaño
  po.m = malla1(po.g, sm(VS_POLVO, FS_POLVO, { transparent: true, depthWrite: false, side: THREE.DoubleSide }), 'polvo', { frustumCulled: false, renderOrder: 8 }); po.m.visible = false;
  // por suelo: [parte de polvo, parte de pajitas, color del polvo]; el resto son terrones
  const POL = { barbecho: [.7, 0, [.34, .235, .145]], rastrojo: [.35, .45, [.50, .39, .24]], siembra: [.15, .2, [.27, .19, .115]], camino: [1, 0, [.52, .41, .28]], linde: [.3, .6, [.44, .35, .2]] }, BARRO = [.085, .062, .042];
  const vdir = d => typeof d === 'object' && d ? [d.x, d.z] : [Math.sin(+d || 0), Math.cos(+d || 0)]; // número: rumbo en radianes como los animales (0 = +Z, x = sin, z = cos)
  // polvo(x, z, dir, fuerza, {n, barro}): dir es hacia dónde sale despedido (vector {x,z} o rumbo). En tierra seca más polvo; mojada o en un charco, barro y gotas
  function polvo(x, z, dir = 0, fuerza = 1, o) {
    const [dx, dz] = vdir(dir), l = Math.hypot(dx, dz) || 1, f = lim(fuerza, 0, 1.5), y = Hd(x, z), R = Math.random, ch = (o && o.barro != null) ? o.barro : charco(x, z), su = tipoSuelo(x, z), P = POL[su] || POL.rastrojo;
    const moj = Math.max(TI.M, lim((ch - .25) * 2, 0, 1)), seco = (1 - .85 * moj) * (1 - .5 * TI.E * (1 - TI.D)), n = o && o.n ? o.n : Math.round(4 + 12 * f), pPol = P[0] * .6 * seco, pPaja = P[1] * .6 * (1 - .5 * moj);
    for (let i = 0; i < n; i++) {
      const k = po.i++ % NPO * 4, u = R(), cl = u < pPol ? 0 : u > 1 - pPaja ? 2 : (ch > .5 && R() < .45 ? 3 : 1), v = f * (cl ? 1.6 + R() * 2.8 : 1 + R() * 1.6) * (cl === 3 ? .8 : 1), a = (R() - .5) * 1.1, ca = Math.cos(a), sa = Math.sin(a);
      const c = cl === 0 ? P[2] : cl === 1 ? (moj > .3 ? BARRO.map(e => e * (.7 + .6 * u)) : TIE.map(e => e * (.55 + u))) : cl === 3 ? [.5, .52, .5] : [.62, .45, .2];
      const ta = cl === 0 ? .28 + .3 * R() * f : cl === 1 ? (.018 + R() * R() * .055) * (moj > .3 ? .8 : 1) : cl === 3 ? .008 + R() * .012 : .11 + R() * .1;
      po.A[0].array.set([x + (R() - .5) * .2, y + .03, z + (R() - .5) * .2, U.uT.value + R() * .05], k); po.A[1].array.set([(dx * ca - dz * sa) / l * v, (cl ? 1.1 + R() * 2 : .3 + R() * .6) * f, (dx * sa + dz * ca) / l * v, cl], k); po.A[2].array.set([...c, ta], k);
    }
    for (const a of po.A) a.needsUpdate = true; po.t = U.uT.value + 1.7; po.m.visible = true;
  }

  // ---------- huellas y terrones al pisar ----------
  const NHU = 3000, hu = { i: 0, g: new THREE.InstancedBufferGeometry(), sucio: 0, lo: 1e9, hi: -1 }; {
    const P = [], I = [], n = 4; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { P.push(i / n - .5, 0, j / n - .5); if (i < n && j < n) { const a = j * (n + 1) + i; I.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2) } }
    hu.g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); hu.g.setIndex(I); hu.A = ['h0', 'h1'].map(k => { const a = new THREE.InstancedBufferAttribute(new Float32Array(NHU * 4), 4); a.setUsage(THREE.DynamicDrawUsage); hu.g.setAttribute(k, a); return a }); hu.g.instanceCount = 0;
    hu.m = malla1(hu.g, sm(VS_HUELLA, FS_HUELLA, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, lights: false }), 'huellas', { frustumCulled: false, renderOrder: 3, receiveShadow: false });
  }
  const TIPOH = { galgo: [0, .085], liebre: [1, .11], caballo: [2, .2], galguero: [3, .3], jinete: [3, .3] };
  function huella(x, z, dir = 0, tipo = 'galgo', fuerza = 1) { // dir: hacia dónde avanza ({x,z} o rumbo en radianes como los animales: 0 = +Z, x = sin, z = cos)
    if (!(Math.abs(x) < L - 2 && Math.abs(z) < L - 2)) return; const a = typeof dir === 'object' && dir ? Math.atan2(dir.z, dir.x) : Math.PI / 2 - (+dir || 0), t = TIPOH[tipo] || TIPOH.galgo, k = hu.i++ % NHU;
    hu.A[0].array.set([x, z, a - Math.PI / 2, U.uT.value], k * 4); hu.g.instanceCount = Math.min(NHU, hu.i); hu.A[1].array.set([t[0], t[1] * (.92 + Math.random() * .16), 0, lim(.55 + .45 * fuerza, .3, 1.2)], k * 4); hu.lo = Math.min(hu.lo, k); hu.hi = Math.max(hu.hi, k);
  }
  // sangre del lance: manchitas que se embeben en el barbecho y se ven más en escarcha y rastrojo; se borran como las huellas
  function sangre(x, z, cantidad = 1) {
    if (!sangre.activa || !(Math.abs(x) < L - 2 && Math.abs(z) < L - 2)) return; const q = lim(cantidad, 0, 3), n = 1 + Math.round(q * 3), R = Math.random;
    for (let i = 0; i < n; i++) { const a = R() * 6.283, d = i ? Math.sqrt(R()) * (.05 + .18 * q) : 0, k = hu.i++ % NHU; hu.A[0].array.set([x + Math.cos(a) * d, z + Math.sin(a) * d, R() * 6.283, U.uT.value], k * 4); hu.A[1].array.set([4, (i ? .025 + R() * .05 : .05 + .07 * Math.min(q, 1.5)) * (.8 + R() * .4), R() * .4, 1], k * 4); hu.lo = Math.min(hu.lo, k); hu.hi = Math.max(hu.hi, k) }
    hu.g.instanceCount = Math.min(NHU, hu.i);
  }
  sangre.activa = true;
  function arrastre(x0, z0, x1, z1, cantidad = 1) { // rastro alargado si la liebre rueda o la arrastran
    if (!sangre.activa) return; const l = Math.hypot(x1 - x0, z1 - z0); if (l < .05 || !(Math.abs(x0) < L - 2 && Math.abs(z0) < L - 2)) return; const k = hu.i++ % NHU, w = .05 + .05 * lim(cantidad, 0, 2);
    hu.A[0].array.set([(x0 + x1) / 2, (z0 + z1) / 2, Math.atan2(z1 - z0, x1 - x0) - Math.PI / 2, U.uT.value], k * 4); hu.A[1].array.set([5, w, Math.min(l, 3) / w - 1, 1], k * 4); hu.lo = Math.min(hu.lo, k); hu.hi = Math.max(hu.hi, k); hu.g.instanceCount = Math.min(NHU, hu.i);
  }
  function verSangre(v) { sangre.activa = !!v; U.uSangre.value = v ? 1 : 0; return sangre.activa }
  const vd = { x: 0, z: 0 }, atras = { x: 0, z: 0 };
  // sucesos de animales.js / caballo.js: apoyo, derrape, caida, recepcion, tropiezo, salto... Traen pos, fuerza y dir (rumbo) o dx,dz
  function evento(e, tipo = 'galgo') {
    if (!e || !e.pos) return; const x = e.pos.x, z = e.pos.z, f = e.fuerza == null ? 1 : e.fuerza, d = e.dir;
    if (e.dx != null && e.dz != null) { vd.x = e.dx; vd.z = e.dz } else if (d && typeof d === 'object') { vd.x = d.x; vd.z = d.z } else { vd.x = Math.sin(+d || 0); vd.z = Math.cos(+d || 0) }
    atras.x = -vd.x; atras.z = -vd.z; const cab = tipo === 'caballo', lie = tipo === 'liebre', R = Math.random;
    if (e.tipo === 'apoyo') {
      huella(x, z, vd, tipo, f); if (e.aire === 'paso') return;
      // cada apoyo fuerte suelta tierra hacia atrás: poco en la paja, más en tierra suelta y caminos; barro si está mojado o en un charco
      const k = cab ? f * 1.35 : lie ? f * .55 : f; if (k < .45 || Math.hypot(x - p1.x, z - p1.z) > 70) return; const s = tipoSuelo(x, z), sue = s === 'barbecho' || s === 'siembra' || s === 'camino' ? 1 : s === 'rastrojo' ? .6 : .35, ch = charco(x, z);
      if (R() < (ch > .5 ? 1 : .45 + .45 * sue)) polvo(x, z, atras, (.12 + .16 * k) * (ch > .5 ? 1.3 : 1), { n: Math.max(1, Math.round((cab ? 3 : 1.5) + 4 * k * sue + (ch > .5 ? 4 : 0))), barro: ch });
    }
    else if (e.tipo === 'derrape') { // al frenar y girar, la tierra sale por delante y hacia fuera
      const ch = charco(x, z); polvo(x, z, vd, Math.min(1.25, f * .75 + .1), { n: Math.round(6 + 10 * Math.min(1, f) + (cab ? 4 : 0)), barro: ch }); huella(x, z, vd, tipo, 1.1);
    }
    else if (e.tipo === 'caida' || e.tipo === 'recepcion' || e.tipo === 'tropiezo') polvo(x, z, vd, Math.min(1.3, f), { barro: charco(x, z) });
    else if (e.tipo === 'salto' && f > .5) polvo(x, z, atras, .2 + .2 * f, { n: Math.round(3 + 4 * f), barro: charco(x, z) });
  }

  // ---------- fauna: solo adorno, no cuenta para el juego ----------
  // aves.alArrancar=({x,y,z,tipo})=>{} avisa cuando salta un bando de perdices, por si se quiere sonido
  const NAV = 2 + 11 + 6 + 40, aves = { alArrancar: null, bandos: [] }, avG = new THREE.InstancedBufferGeometry(), AV = []; {
    const P = [], A = [], tri = (...v) => { for (const [x, y, z, a] of v) { P.push(x, y, z); A.push(a) } }, an = [[0, 0, .5], [.075, .0, .12], [0, .075, .12], [-.075, 0, .12], [0, -.075, .12], [0, 0, -.32]];
    for (let k = 0; k < 4; k++) { const a = an[1 + k], b = an[1 + (k + 1) % 4]; tri([...an[0], 0], [...a, 0], [...b, 0]); tri([...an[5], 0], [...b, 0], [...a, 0]) } tri([0, 0, -.2, 0], [.1, 0, -.52, 0], [-.1, 0, -.52, 0]);
    for (const s of [-1, 1]) { tri([0, 0, .16, 0], [s * .5, 0, .16, .5], [0, 0, -.14, 0]); tri([0, 0, -.14, 0], [s * .5, 0, .16, .5], [s * .5, 0, -.12, .5]); tri([s * .5, 0, .16, .5], [s, 0, -.02, 1], [s * .5, 0, -.12, .5]); tri([s * .5, 0, -.12, .5], [s, 0, -.02, 1], [s * .92, 0, -.13, 1]) }
    avG.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); avG.setAttribute('ala', new THREE.Float32BufferAttribute(A, 1)); for (const n of ['b0', 'b1', 'b2']) { const a = new THREE.InstancedBufferAttribute(new Float32Array(NAV * 4), 4); a.setUsage(THREE.DynamicDrawUsage); avG.setAttribute(n, a) } avG.instanceCount = NAV; malla1(avG, sm(VS_AVE, FS_AVE, { side: THREE.DoubleSide, lights: false }), 'aves', { frustumCulled: false });
    const r = rng(717); for (let i = 0; i < 2; i++) AV.push({ t: 'milano', cx: (r() - .5) * 500, cz: (r() - .5) * 500, R: 38 + r() * 40, h: 34 + r() * 22, f: r() * 6 }); for (let i = 0; i < 11; i++) AV.push({ t: 'grulla', i }); for (let i = 0; i < 6; i++) AV.push({ t: 'alondra', cx: (r() - .5) * 700, cz: (r() - .5) * 700, h: 7 + r() * 16, f: r() * 60, v: .8 + r() * .5 });
    const pe = PB.perdederos.filter((_, i) => i % 3 === 0).slice(0, 5); for (const p of pe) { const a = r() * 6.28, b = { x: p.x + Math.cos(a) * (p.r + 14), z: p.z + Math.sin(a) * (p.r + 14), est: 0, t0: 0, a: 0 }; aves.bandos.push(b); for (let i = 0; i < 8; i++) AV.push({ t: 'perdiz', b, dx: (r() - .5) * 5, dz: (r() - .5) * 5, f: r() * 6, ret: r() * .7, da: (r() - .5) * .5, v: 13 + r() * 3 }) }
  }
  function moverAves(dt, t) {
    const [B0, B1, B2] = ['b0', 'b1', 'b2'].map(n => avG.attributes[n]), px = U.uCam.value.x, pz = U.uCam.value.z;
    for (let k = 0; k < NAV; k++) {
      const e = AV[k], o = k * 4; if (!e) { B1.array[o + 2] = 0; continue } let x, y, z, yaw, fase = 0, amp = 0, esc = 1, col = 0, env = 1, cue = 1, lad = 0, die = 0;
      if (e.t === 'milano') { const a = t * .13 + e.f, R = e.R; x = e.cx + Math.cos(a) * R; z = e.cz + Math.sin(a) * R; y = Hf(lim(x, -690, 690), lim(z, -690, 690)) + e.h + Math.sin(t * .11 + e.f) * 6; yaw = -a; lad = .32; die = .12; amp = Math.max(0, Math.sin(t * .23 + e.f * 3) - .75) * 1.6; fase = t * 9; esc = .75; env = 1.15; cue = 1.25 }
      else if (e.t === 'grulla') { const i = e.i, l = i % 2 ? 1 : -1, n = (i + 1) >> 1, u = (t * 11 + 500) % 2600 - 1300; x = u - n * 4.2; z = -260 + n * l * 3.6 + u * .12; y = 95 + Math.sin(t * .7 + i) * .8; yaw = Math.PI / 2 - .12; fase = t * 4.6 - n * .5; amp = .42; esc = 1.25; env = .95; cue = .8; col = 1 }
      else if (e.t === 'alondra') { const q = t * .16 * e.v + e.f; x = e.cx + Math.sin(q * 1.7) * 38 + Math.sin(q * 5) * 7; z = e.cz + Math.cos(q * 1.3) * 38 + Math.cos(q * 4.1) * 7; const q2 = q + .02, x2 = e.cx + Math.sin(q2 * 1.7) * 38 + Math.sin(q2 * 5) * 7, z2 = e.cz + Math.cos(q2 * 1.3) * 38 + Math.cos(q2 * 4.1) * 7; yaw = Math.atan2(x2 - x, z2 - z); y = Hf(lim(x, -690, 690), lim(z, -690, 690)) + e.h * (.7 + .3 * Math.sin(q * 3)); fase = t * 34; amp = .8 * (Math.sin(t * 3.1 * e.v + e.f) > -.2 ? 1 : .1); esc = .17; env = .95; cue = 1.1; col = 2 }
      else { // perdiz: aplastada en el suelo hasta que alguien se acerca; vuelo raso, planeo y otra vez al suelo
        const b = e.b; if (!b.est && Math.hypot(b.x - px, b.z - pz) < 17) { b.est = 1; b.t0 = t; b.a = Math.atan2(b.z - pz, b.x - px) + (Math.sin(b.x) * .5); if (Math.hypot(b.x + Math.cos(b.a) * 130, b.z + Math.sin(b.a) * 130) > 640) b.a = Math.atan2(-b.z, -b.x); if (aves.alArrancar) aves.alArrancar({ x: b.x, y: Hf(b.x, b.z), z: b.z, tipo: 'perdiz' }) }
        const s = b.est ? Math.max(0, t - b.t0 - e.ret) : 0, D = 8.6, q = Math.min(s, D), rec = e.v * (q - q * q * .042), a = b.a + e.da * Math.min(1, q / 4); x = b.x + e.dx + Math.cos(a) * rec; z = b.z + e.dz + Math.sin(a) * rec; const su = Hf(lim(x, -699, 699), lim(z, -699, 699)); esc = .34; col = 3; env = .82; cue = 1.15; yaw = b.est ? Math.PI / 2 - a : e.f;
        if (s > 0 && s < D) { y = su + .1 + 2.6 * sst(0, 1.3, s) * (1 - sst(5.2, D, s)); fase = t * 62; amp = s < 2.6 ? 1.05 : (s % 1.9 < .6 && s < 7.4 ? .8 : .05); die = s < 2.6 ? .1 : -.12 } else { y = su + .06; env = .12 } if (b.est && t - b.t0 > D + 1.4) { b.x += Math.cos(b.a) * e.v * (D - D * D * .042); b.z += Math.sin(b.a) * e.v * (D - D * D * .042); b.est = 0 } if (b.est && t < b.t0) b.est = 0 }
      B0.array[o] = x; B0.array[o + 1] = y; B0.array[o + 2] = z; B0.array[o + 3] = yaw; B1.array[o] = fase % 628.3185; B1.array[o + 1] = amp; B1.array[o + 2] = esc; B1.array[o + 3] = col; B2.array[o] = env; B2.array[o + 1] = cue; B2.array[o + 2] = lad; B2.array[o + 3] = die;
    }
    B0.needsUpdate = B1.needsUpdate = B2.needsUpdate = true;
  }
  { const g = new THREE.InstancedBufferGeometry(), P = [], I = [], n = 10; for (let j = 0; j <= n; j++) for (const x of [-.5, .5]) P.push(x, j / n, 0); for (let j = 0; j < n; j++) { const q = j * 2; I.push(q, q + 1, q + 2, q + 2, q + 1, q + 3) } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); const H4 = [[-30, 45], [38, -20], [10, 88], [-62, -35], [72, 40], [-18, -96], [55, 112]].flatMap(([x, z], i) => [PUEBLO.x + x, M.T0(PUEBLO.x + x, PUEBLO.z + z) + 7, PUEBLO.z + z, i * .37 + .1]); g.setAttribute('b0', new THREE.InstancedBufferAttribute(new Float32Array(H4), 4)); g.instanceCount = 7; malla1(g, sm(VS_HUMO, FS_HUMO, { side: THREE.DoubleSide, transparent: true, depthWrite: false, lights: false }), 'humo', { frustumCulled: false, renderOrder: 7 }) }

  let lluvia = null; { // llovizna: trazos finos en una caja de 30 m que acompaña a la cámara
    const n = 2600, g = new THREE.InstancedBufferGeometry(), a = new Float32Array(n * 4), r = rng(1234); for (let i = 0; i < n * 4; i++) a[i] = r(); g.setAttribute('position', tar.attributes.position); g.setIndex([0, 1, 2, 2, 1, 3]); g.setAttribute('aL', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
    lluvia = malla1(g, sm(`attribute vec4 aL; uniform float uT,uLlu; uniform vec4 uTie; varying float vA; void main(){ vec3 c=cameraPosition,vel=vec3(.9,-6.5,.5)*vec3(uTie.w,1.,uTie.w)+vec3(0.,-aL.w*1.5,0.); vec3 p=aL.xyz*30.+vel*uT; p=mod(p-c+15.,30.)+c-15.; vec3 V=normalize(c-p),s=normalize(cross(normalize(vel),V));
      vec3 wp=p+s*position.x*.007+normalize(vel)*(position.y-.5)*.42; vA=smoothstep(15.,3.,distance(p,c))*smoothstep(.6,1.5,distance(p,c))*uLlu*step(aL.w,.25+.75*uLlu); gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.); }`,
      'varying float vA; void main(){ gl_FragColor=vec4(.72,.75,.8,.3*vA); }', { transparent: true, depthWrite: false, lights: false, fog: false, side: THREE.DoubleSide }), 'llovizna', { frustumCulled: false, renderOrder: 9, visible: false, receiveShadow: false });
  }
  // ---------- vida lejana: rebaño con pastor y perro, tractor arando con su polvareda (solo adorno) ----------
  const vida = (() => {
    const junta = (partes) => { const P = [], N = [], C = []; for (const [g, c] of partes) { const q = g.index ? g.toNonIndexed() : g; q.computeVertexNormals(); P.push(...q.attributes.position.array); N.push(...q.attributes.normal.array); for (let i = 0; i < q.attributes.position.count; i++) C.push(...c) } const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); b.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); des.push(b); return b };
    const Ico = (d, sx, sy, sz, x, y, z) => new THREE.IcosahedronGeometry(1, d).scale(sx, sy, sz).translate(x, y, z), Cj = (sx, sy, sz, x, y, z) => new THREE.BoxGeometry(sx, sy, sz).translate(x, y, z), Ci = (r0, r1, h, x, y, z, n = 8) => new THREE.CylinderGeometry(r1, r0, h, n).translate(x, y + h / 2, z);
    const LANA = [.62, .58, .5], OSC = [.09, .075, .065];
    const gOveja = junta([[Ico(1, .3, .28, .5, 0, .62, 0), LANA], [Ico(0, .1, .12, .17, 0, .78, .55), OSC], ...[[-.14, -.3], [.14, -.3], [-.14, .3], [.14, .3]].map(([x, z]) => [Cj(.07, .46, .07, x, .23, z), OSC])]);
    const gPastor = junta([[Ci(.24, .17, 1.05, 0, .4, 0), [.2, .16, .12]], [Ci(.08, .08, .42, -.1, 0, 0, 5), [.12, .11, .1]], [Ci(.08, .08, .42, .1, 0, 0, 5), [.12, .11, .1]], [Ico(1, .11, .13, .11, 0, 1.6, 0), [.55, .4, .32]], [Ci(.2, .2, .04, 0, 1.68, 0, 10), [.08, .07, .06]], [Ci(.11, .1, .14, 0, 1.7, 0, 10), [.08, .07, .06]], [new THREE.CylinderGeometry(.018, .018, 1.6, 4).rotateX(.18).translate(.32, .8, .1), [.3, .22, .14]],
      [Ico(1, .14, .15, .34, 1.4, .42, .6), [.1, .08, .07]], [Ico(0, .08, .09, .12, 1.4, .55, .98), [.1, .08, .07]], ...[[-.08, -.22], [.08, -.22], [-.08, .22], [.08, .22]].map(([x, z]) => [Cj(.05, .3, .05, 1.4 + x, .15, .6 + z), [.1, .08, .07]])]);
    const AZ = [.13, .27, .55], RU = (r, w, x, z) => new THREE.CylinderGeometry(r, r, w, 14).rotateZ(Math.PI / 2).translate(x, r, z);
    const gTractor = junta([[Cj(.95, .85, 2.3, 0, 1.05, .25), AZ], [Cj(.8, .5, .9, 0, 1.2, 1.55), AZ], [Cj(1.25, .1, 1.3, 0, 2.62, -.35), [.85, .85, .85]], [Cj(1.15, 1.1, 1.15, 0, 2.03, -.35), [.04, .05, .06]], ...[-1, 1].map(s => [Cj(.06, 1.1, .06, s * .58, 2.03, .22), AZ]),
      [RU(.78, .48, -.78, -.45), [.05, .05, .05]], [RU(.78, .48, .78, -.45), [.05, .05, .05]], [RU(.46, .3, -.66, 1.45), [.05, .05, .05]], [RU(.46, .3, .66, 1.45), [.05, .05, .05]], [Cj(2.6, .35, .9, 0, .38, -2.45), [.3, .3, .32]], [Cj(.2, .2, 1.2, 0, .55, -1.65), [.25, .25, .25]], [Ci(.05, .05, .7, .35, 2.2, .9, 6), [.1, .1, .1]]]);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, metalness: 0 }); des.push(mat);
    const r = rng(77), NOV = 48, base = (() => { for (let i = 0; i < 200; i++) { const a = r() * 6.283, d = 690 + r() * 90, x = Math.cos(a) * d, z = Math.sin(a) * d, q = donde(x, z); if (Math.abs(q.c) > 12 && M.dArroyo(x, z) > 40 && !PB.perdederos.some(p => Math.hypot(p.x - x, p.z - z) < 90)) return { x, z, a } } return { x: 700, z: 0, a: 0 } })();
    let va = null, VA = null; if (FI.vacas) { // vacas retintas pastando entre las encinas, fuera del cazadero
      const PIEL = [1, 1, 1], gVaca = junta([[Ico(1, .36, .46, .86, 0, 1.02, 0), PIEL], [Ico(1, .3, .38, .3, 0, 1.12, .62), PIEL], [Ico(1, .15, .17, .3, 0, 1.02, 1.08), PIEL], [Ico(0, .1, .1, .1, 0, .92, 1.34), [.25, .22, .2]], ...[[-.11, 1.2], [.11, 1.2]].map(([x, y]) => [new THREE.ConeGeometry(.035, .22, 5).rotateZ(x < 0 ? .9 : -.9).translate(x * 1.6, y, 1.0), [2.2, 2.1, 1.9]]), ...[[-.2, -.55], [.2, -.55], [-.2, .5], [.2, .5]].map(([x, z]) => [Cj(.13, .72, .13, x, .36, z), PIEL]), [new THREE.CylinderGeometry(.025, .02, .8, 4).rotateX(.15).translate(0, .78, -.88), PIEL]]);
      va = new THREE.InstancedMesh(gVaca, mat, 26); va.name = 'vacas'; va.frustumCulled = false; va.castShadow = false; va.receiveShadow = true; va.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(26 * 3), 3); grupo.add(va);
      const b = (() => { for (let i = 0; i < 300; i++) { const a = r() * 6.283, d = 660 + r() * 110, x = Math.cos(a) * d, z = Math.sin(a) * d, q = donde(x, z); if (Math.abs(q.c) > 12 && M.dArroyo(x, z) > 30 && Math.hypot(x - base.x, z - base.z) > 300) return { x, z } } return { x: -base.x, z: -base.z } })();
      VA = Array.from({ length: 26 }, (_, i) => { const a = r() * 6.283, d = Math.sqrt(r()) * 26, k = r(), c = k < .72 ? [.2, .075, .035] : k < .9 ? [.035, .03, .028] : [.3, .2, .12]; va.instanceColor.array.set(c.map(e => e * (.85 + r() * .3)), i * 3); return { x: b.x + Math.cos(a) * d, z: b.z + Math.sin(a) * d * .7, ry: r() * 6.28, f: r() * 100, s: .92 + r() * .16, cx: b.x, cz: b.z } }); va.instanceColor.needsUpdate = true;
    }
    const ov = new THREE.InstancedMesh(gOveja, mat, NOV), pa = new THREE.Mesh(gPastor, mat), tr = new THREE.Mesh(gTractor, mat); ov.name = 'ovejas'; pa.name = 'pastor'; tr.name = 'tractor'; for (const m of [ov, pa, tr]) { m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true; grupo.add(m) }
    const O = Array.from({ length: NOV }, () => { const a = r() * 6.283, d = Math.sqrt(r()); return { ox: Math.cos(a) * d * 16, oz: Math.sin(a) * d * 9, x: 0, z: 0, ry: r() * 6.28, f: r() * 100, s: .9 + r() * .2, v: .5 + r() } });
    // tractor: va y viene por una parcela labrada lejana, corriéndose 3 m en cada pasada
    const tp = (() => { const l = M.hojas.filter(h => (h.tipo === 1 || h.tipo === 0) && !h.olivar && h.R > 720 && h.R < 1150 && h.A > 50000 && Math.hypot(h.cx - PUEBLO.x, h.cz - PUEBLO.z) > 300); return l.length ? l[r() * l.length | 0] : null })();
    const NPF = 16, pf = new Float32Array(NPF * 4).fill(-1e4), gp = new THREE.InstancedBufferGeometry(); gp.setAttribute('position', tar.attributes.position); gp.setIndex([0, 1, 2, 2, 1, 3]); const apf = new THREE.InstancedBufferAttribute(pf, 4); apf.setUsage(THREE.DynamicDrawUsage); gp.setAttribute('pf', apf); gp.instanceCount = NPF;
    const mp = malla1(gp, sm(`${GL_VS0}\nattribute vec4 pf; uniform float uT; varying vec2 vQ; varying float vA; void main(){ float e=uT-pf.w; gl_Position=vec4(2.,2.,2.,1.); if(e<0.||e>7.)return; vQ=position.xy*2.-vec2(0.,1.); vec3 wp=pf.xyz+vec3(.9,1.,.5)*e*vec3(1.,.45,1.); vA=smoothstep(0.,.6,e)*(1.-e/7.); vec4 mvPosition=viewMatrix*vec4(wp,1.); mvPosition.xy+=(position.xy-vec2(0.,.5))*(2.5+e*1.1); gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}`,
      `#include <common>\n#include <fog_pars_fragment>\nvarying vec2 vQ; varying float vA; uniform vec3 uSolC; void main(){ float a=smoothstep(1.,.2,length(vQ))*vA*.32; if(a<.01)discard; gl_FragColor=vec4(vec3(.42,.34,.25)*(uSolC*.11+.35),a);\n#include <fog_fragment>\n}`, { transparent: true, depthWrite: false, lights: false }), 'polvareda', { frustumCulled: false, renderOrder: 7, receiveShadow: false });
    let ipf = 0, tpf = 0; const OB = new THREE.Object3D();
    function mover(dt, t) {
      const cx = base.x + Math.cos(t * .011 + base.a) * 30, cz = base.z + Math.sin(t * .008 + base.a * 2) * 30, mx = -Math.sin(t * .011 + base.a) * .33, mz = Math.cos(t * .008 + base.a * 2) * .24, ml = Math.hypot(mx, mz) || 1, d0 = Math.atan2(mx / ml, mz / ml);
      O.forEach((o, i) => { const pace = Math.sin(t * .05 * o.v + o.f) > .55, tx = cx + o.ox + Math.sin(t * .03 + o.f) * 2, tz = cz + o.oz + Math.cos(t * .027 + o.f) * 2, dx = tx - o.x, dz = tz - o.z, dd = Math.hypot(dx, dz); if (!o.x && !o.z) { o.x = tx; o.z = tz }
        const v = dd > 3 || pace ? Math.min(dd, 1.1 * dt) : 0; if (v > 0 && dd > .01) { o.x += dx / dd * v; o.z += dz / dd * v; o.ry += (Math.atan2(dx, dz) - o.ry + Math.PI * 3) % (Math.PI * 2) - Math.PI > 0 ? Math.min(dt, .5) : -Math.min(dt, .5) }
        OB.position.set(o.x, Hf(o.x, o.z) + (v > 0 ? Math.abs(Math.sin(t * 9 + o.f)) * .04 : 0), o.z); OB.rotation.set(v > 0 ? 0 : .25, o.ry, 0); OB.scale.setScalar(o.s); OB.updateMatrix(); ov.setMatrixAt(i, OB.matrix) }); ov.instanceMatrix.needsUpdate = true;
      const px = cx - mx / ml * 20 + 6, pz = cz - mz / ml * 20; pa.position.set(px, Hf(px, pz), pz); pa.rotation.y = d0;
      if (va) { VA.forEach((o, i) => { const an = Math.sin(t * .02 * o.s + o.f) > .6, v = an ? .35 * dt : 0; if (v) { o.x += Math.sin(o.ry) * v; o.z += Math.cos(o.ry) * v; const dx = o.cx - o.x, dz = o.cz - o.z; if (dx * dx + dz * dz > 1200) o.ry += (Math.atan2(dx, dz) - o.ry + Math.PI * 3) % (Math.PI * 2) - Math.PI > 0 ? dt * .4 : -dt * .4; else o.ry += Math.sin(t * .05 + o.f) * dt * .08 }
        OB.position.set(o.x, Hf(o.x, o.z), o.z); OB.rotation.set(an ? 0 : .12, o.ry, 0); OB.scale.setScalar(o.s); OB.updateMatrix(); va.setMatrixAt(i, OB.matrix) }); va.instanceMatrix.needsUpdate = true }
      if (tp) { const L2 = 170, vel = 2.3, per = 2 * L2 / vel + 12, k = t % (per * 20), pas = Math.floor(k / (per / 2)), e = k % (per / 2), ida = pas % 2 === 0, u = ida ? Math.min(e * vel, L2) - L2 / 2 : L2 / 2 - Math.min(e * vel, L2), w = (pas * 3) % 90 - 45, x = tp.cx + tp.cos * u - tp.sin * w, z = tp.cz + tp.sin * u + tp.cos * w, gira = e * vel > L2;
        tr.position.set(x, Hf(x, z) - .05, z); tr.rotation.y = Math.atan2(tp.cos, tp.sin) + (ida ? 0 : Math.PI) + (gira ? (e - L2 / vel) / 6 * Math.PI : 0); tr.visible = true;
        if (!gira && t - tpf > .7) { tpf = t; const bx = x - Math.sin(tr.rotation.y) * 2.6, bz = z - Math.cos(tr.rotation.y) * 2.6; pf.set([bx, Hf(bx, bz) + .6, bz, U.uT.value], (ipf++ % NPF) * 4); apf.needsUpdate = true } } else tr.visible = mp.visible = false;
    }
    return { mover, base, tractor: tp ? { x: tp.cx, z: tp.cz } : null, vacas: VA ? { x: VA[0].cx, z: VA[0].cz } : null };
  })();

  // ---------- cada fotograma ----------
  const fr = new THREE.Frustum(), pm = new THREE.Matrix4(), cam2 = new THREE.PerspectiveCamera(), p0 = new THREE.Vector3(1e9, 0, 0), q0 = new THREE.Quaternion(), p1 = new THREE.Vector3(), q1 = new THREE.Quaternion(), e1 = new THREE.Vector3(), sp = new THREE.Sphere(), fw = new THREE.Vector3(), nb = [0, 0], ns = [0, 0]; let z0 = 0, sucio = true, fx = 0, fz = -1;
  function repartir() { // qué árboles van con detalle, con medio detalle o como impostor
    fr.setFromProjectionMatrix(pm.multiplyMatrices(cam2.projectionMatrix, cam2.matrixWorldInverse)); const z = U.uZoom.value;
    for (const e of ESP) {
      const l = UL[e.tipo].value, d1 = l.y / z, d2 = l.z / z, X = e.X; nb[0] = nb[1] = ns[0] = ns[1] = 0;
      const gx0 = Math.floor((p1.x - d2) / 64), gx1 = Math.floor((p1.x + d2) / 64), gz0 = Math.floor((p1.z - d2) / 64), gz1 = Math.floor((p1.z + d2) / 64), lc = []; for (let gx = gx0; gx <= gx1; gx++) for (let gz = gz0; gz <= gz1; gz++) { const a = e.G.get(gx * 4096 + gz); if (a) lc.push(a) }
      for (let paso = 0; paso < 2; paso++) for (const cel of lc) for (const i of cel) { // primero las que dan sombra cerca
        const k = i * 4, dx = X[k] - p1.x, dz = X[k + 2] - p1.z, h = dx * dx + dz * dz; if (h > d2 * d2) continue; const d = Math.sqrt(h), sb = d < Q.rSombra; if (sb !== !paso) continue;
        if (h > 144) { const s = sb ? X[k + 3] * 2.2 : 0; sp.center.set(X[k] - SOL.x * s, X[k + 1], X[k + 2] - SOL.z * s); sp.radius = X[k + 3] * (sb ? 3 : 1) + 1; if (!fr.intersectsSphere(sp)) continue }
        const c = d < d1 && nb[0] < e.mesh[0].instanceMatrix.count ? 0 : 1, m = e.mesh[c], n = nb[c]; if (n >= m.instanceMatrix.count) continue; const a = m.instanceMatrix.array, b = m.instanceColor.array;
        for (let j = 0; j < 16; j++) a[n * 16 + j] = e.MT[i * 16 + j]; b[n * 3] = e.CO[i * 3]; b[n * 3 + 1] = e.CO[i * 3 + 1]; b[n * 3 + 2] = e.CO[i * 3 + 2]; nb[c]++; if (!paso) ns[c] = nb[c];
      }
      for (let c = 0; c < 2; c++) { const m = e.mesh[c], n = nb[c]; m.count = n; m.visible = n > 0; m.userData.sombra = ns[c]; m.castShadow = ns[c] > 0 && (e.tipo === 'arbol' || Q.sombraMata); if (n) { m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, n * 16); m.instanceMatrix.needsUpdate = true; m.instanceColor.clearUpdateRanges(); m.instanceColor.addUpdateRange(0, n * 3); m.instanceColor.needsUpdate = true } }
    }
  }
  const ex = new THREE.Vector3(), ey = new THREE.Vector3(), tg = new THREE.Vector3(), dirSol = new THREE.Vector3(), AZ0 = Math.atan2(SOL0.z, SOL0.x);
  // hora del día: sol = { alt (grados), az, dir:[x,y,z] } (norte -Z, este +X), p. ej. solDeInvierno(h) de graficos.js. Mueve el sol, su color, las sombras, el cielo y la bruma; nada del juego cambia
  const TSOL = [[2, [1, .5, .25], 2.3], [5, [1, .62, .36], 3.2], [10, [1, .75, .49], 4.1], [18, [1, .83, .63], 4.5], [30, [1, .9, .75], 4.8]];
  function ponSol(d, repinta) {
    let l = Math.hypot(d[0], d[1], d[2]) || 1, y = Math.max(.035, d[1] / l), hz = Math.hypot(d[0], d[2]) / l || 1; SOL.x = d[0] / l / hz * Math.sqrt(1 - y * y); SOL.z = d[2] / l / hz * Math.sqrt(1 - y * y); SOL.y = y;
    U.uSol.value.set(SOL.x, SOL.y, SOL.z); dirSol.set(SOL.x, SOL.y, SOL.z); ex.set(-SOL.z, 0, SOL.x).normalize(); ey.set(SOL.x, SOL.y, SOL.z).cross(ex).normalize();
    const az = Math.atan2(SOL.z, SOL.x), alt = Math.asin(SOL.y) * 180 / Math.PI; U.uAz.value = az - AZ0; scene.fog.near = -(8 * Math.round(alt * 10) + az + 4);
    let i = 0; while (i < TSOL.length - 2 && alt > TSOL[i + 1][0]) i++; const a = TSOL[i], b = TSOL[i + 1], k = lim((alt - a[0]) / (b[0] - a[0]), 0, 1), c = a[1].map((v, j) => v + (b[1][j] - v) * k), n = a[2] + (b[2] - a[2]) * k;
    sol.color.setRGB(c[0], c[1], c[2]); SB.c = c; SB.n = n; aplicaTiempo();
    const sc = sol.shadow.camera, e = lim(SOL.y / .174, 1, 2); sc.top = 16 * e; sc.bottom = -16 * e; sc.updateProjectionMatrix(); sx = 1e9; sucio = true;
    if (repinta) { sombrasLargas(); U.tD.value.needsUpdate = true }
  }
  // ---------- tiempo de la jornada: solo imagen ----------
  const TIEMPOS = { despejado: { N: 0, D: 0, L: 0, W: .3, E: 1 }, niebla: { N: 1, D: .12, L: 0, W: .08, E: .9, lev: 1 }, nublado: { N: .12, D: .85, L: 0, W: .45, E: .25 }, llovizna: { N: .3, D: 1, L: 1, W: .5, E: 0 }, ventoso: { N: 0, D: .3, L: 0, W: 1, E: .4 } };
  const SB = { c: [1, .75, .49], n: 4.1 }, TI = { tipo: 'despejado', o: TIEMPOS.despejado, N: 0, D: 0, L: 0, M: 0, W: .3, E: 1, ta: 0 }, viento = { x: .871, z: .49, fuerza: .3 }; let horaH = 9.75, SH0 = null;
  function aplicaTiempo() {
    U.uTie.value.set(TI.N, TI.D, TI.M, TI.W); if (!SH0) SH0 = U.uSH.value.map(v => v.clone()); { const k = 1 + .55 * TI.D + .25 * TI.N; U.uSH.value.forEach((v, i) => v.copy(SH0[i]).multiplyScalar(k)) } U.uEsc.value = TI.E; U.uLlu.value = TI.L; U.uCob.value = .43 - .55 * TI.D; viento.fuerza = TI.W; if (scene.fog && scene.fog.isFog) scene.fog.far = -(1 + Math.round(TI.N * 100) + 1000 * Math.round(TI.D * 100));
    const k = (1 - .82 * TI.D) * (1 - .55 * TI.N), c = SB.c, n = SB.n * k; sol.intensity = n * Math.PI; U.uSolC.value.set(c[0] * n, c[1] * n, c[2] * n); if (lluvia) lluvia.visible = TI.L > 0;
  }
  function tiempo(tipo) {
    if (tipo === 'azar') { const l = ['despejado', 'despejado', 'niebla', 'nublado', 'llovizna', 'ventoso']; tipo = l[(Math.imul(SEMI ^ 0x5bd1, 2654435761) >>> 0) % l.length] }
    const o = TIEMPOS[tipo] || TIEMPOS.despejado; TI.tipo = TIEMPOS[tipo] ? tipo : 'despejado'; TI.o = o; TI.ta = 0; TI.N0 = Math.max(o.N, EST.inv ? .3 : 0); TI.lev = o.lev || EST.inv; TI.N = TI.N0; TI.D = o.D; TI.L = o.L; TI.W = o.W; TI.M = o.L ? .3 : tipo === 'nublado' ? .1 : 0; TI.E = o.E * (horaH > 12.5 ? .3 : horaH > 11 ? .6 : 1) * (EST.pri ? 0 : EST.inv ? 1.35 : 1); aplicaTiempo(); return estadoTiempo();
  }
  function pasoTiempo(dt) { // la niebla se levanta, la escarcha se funde al sol y los charcos crecen con la llovizna
    if (!(dt > 0)) return; dt = Math.min(dt, .1); TI.ta += dt; const o = TI.o, N0 = TI.N0 ?? o.N, lev = TI.N0 == null ? o.lev : TI.lev; TI.N = lev ? N0 * (EST.inv ? .45 + .55 * (1 - sst(60, 600, TI.ta)) : .1 + .9 * (1 - sst(45, 420, TI.ta))) : N0; /* en invierno la niebla de los hondos no se va del todo */ TI.M = lim(TI.M + (o.L ? dt / 240 : -dt / 1200), 0, 1); TI.E = Math.max(0, TI.E - dt * (1 - TI.D) * (1 - .6 * TI.N) / (EST.inv ? 1700 : 540)); U.uNubT.value += dt * (1 + 4 * TI.W); aplicaTiempo();
  }
  const estadoTiempo = () => ({ tipo: TI.tipo, niebla: TI.N, nubes: TI.D, lluvia: TI.L, mojado: TI.M, viento: TI.W, escarcha: TI.E });
  function hora(h, s) {
    if (typeof h === 'number') horaH = h;
    let d = s && (s.dir || (s.isVector3 && [s.x, s.y, s.z])); if (!d && typeof h === 'number') { const r = Math.PI / 180, de = -23.44 * r, f = 40.4 * r, H = (h - 13.2) * 15 * r, sa = Math.sin(f) * Math.sin(de) + Math.cos(f) * Math.cos(de) * Math.cos(H), al = Math.asin(sa); let az = Math.acos(lim((Math.sin(de) - sa * Math.sin(f)) / (Math.cos(al) * Math.cos(f)), -1, 1)); if (H > 0) az = 2 * Math.PI - az; const fi = az - Math.PI / 2; d = [Math.cos(al) * Math.cos(fi), sa, Math.cos(al) * Math.sin(fi)] }
    if (!d) d = [SOL0.x, SOL0.y, SOL0.z]; ponSol(d, true); return { x: SOL.x, y: SOL.y, z: SOL.z };
  }
  function actualizar(dt, t, camara) {
    if (t && t.isCamera) { camara = t; t = dt; dt = 0 } if (!camara) return; U.uT.value = t; if (po.m.visible && t > po.t) po.m.visible = false;
    camara.updateWorldMatrix(true, false); camara.matrixWorld.decompose(p1, q1, e1); if (camara.far < 4200) { camara.far = 4200; camara.updateProjectionMatrix() }
    pasoTiempo(dt); muevePT(p1.x, p1.z); pasoPT(dt); if (PT.sucio) { PT.sucio = 0; U.uPisT.value.needsUpdate = true } if (hu.hi >= 0) { for (const a of hu.A) { a.clearUpdateRanges(); a.addUpdateRange(hu.lo * 4, (hu.hi - hu.lo + 1) * 4); a.needsUpdate = true } hu.lo = 1e9; hu.hi = -1 } U.uCam.value.copy(p1); U.uCam2.value.set(p1.x, p1.z); const fov = camara.fov || 70, zo = Math.min(1.25, Math.tan(fov * Math.PI / 360) / Math.tan(35 * Math.PI / 180)); U.uZoom.value = zo;
    fw.set(0, 0, -1).applyQuaternion(q1); const lh = Math.hypot(fw.x, fw.z), ah = Math.min(1, lh * 1.4); if (lh > .05) { fx = fw.x / lh; fz = fw.z / lh }
    moverAves(dt, t); vida.mover(dt, t); for (const h of HB) h.un.uC0.value.set(Math.floor((p1.x + fx * h.ad * ah) / h.s) - (h.N >> 1), Math.floor((p1.z + fz * h.ad * ah) / h.s) - (h.N >> 1));
    const sf = Q.surcos * .72 * ah; ponSurcos(p1.x + fx * sf, p1.z + fz * sf, p1.x, p1.z);
    { // sombra: caja baja y ancha (el sol rasante la estira 4 veces en el suelo), sujeta a la rejilla del mapa para que no tiemble
      const a = 30 * ah, cx = p1.x + fx * a, cz = p1.z + fz * a, c = sol.shadow.camera; tg.set(cx, Hf(lim(cx, 1 - L, L - 1), lim(cz, 1 - L, L - 1)) + 1.5, cz);
      const px = (c.right - c.left) / sol.shadow.mapSize.x, py = (c.top - c.bottom) / sol.shadow.mapSize.y, u = tg.dot(ex), v = tg.dot(ey); tg.addScaledVector(ex, Math.round(u / px) * px - u).addScaledVector(ey, Math.round(v / py) * py - v);
      sol.target.position.copy(tg); sol.position.set(tg.x + SOL.x * 220, tg.y + SOL.y * 220, tg.z + SOL.z * 220); sol.target.updateMatrixWorld(); sol.updateMatrixWorld();
    }
    if (sucio || p1.distanceToSquared(p0) > 1 || q1.angleTo(q0) > .07 || Math.abs(zo - z0) > .02) { sucio = false; p0.copy(p1); q0.copy(q1); z0 = zo; cam2.fov = Math.min(150, fov + 12); cam2.aspect = (camara.aspect || 1.7) * 1.08; cam2.near = .05; cam2.far = 900; cam2.updateProjectionMatrix(); cam2.matrixWorld.copy(camara.matrixWorld); cam2.matrixWorldInverse.copy(cam2.matrixWorld).invert(); repartir() }
  }
  // quién aplasta la hierba: [{x,z,r?,f?}] (galgos, liebre, galgueros), hasta 8
  // hierba pisada que se recupera: cada casilla guarda hacia dónde quedaron tumbados los tallos y cuánto; se levantan solos en unos segundos
  const PT = { D: U.uPisT.value.image.data, A: new Float32Array(NPT * NPT), ox: null, oz: 0, ant: [], t0: 0, vivo: 0, sucio: 0 }, md = i => (i % NPT + NPT) % NPT;
  function limpiaPT(i0, n, col) { const { D, A } = PT; for (let k = 0; k < Math.min(n, NPT); k++) { const i = md(i0 + k); for (let j = 0; j < NPT; j++) { const c = col ? j * NPT + i : i * NPT + j; A[c] = 0; D[c * 4] = D[c * 4 + 1] = 128; D[c * 4 + 2] = 0 } } }
  function muevePT(x, z) { // la ventana sigue a la cámara; las casillas que entran por un lado se vacían
    const ox = Math.floor(x / CPT) - NPT / 2, oz = Math.floor(z / CPT) - NPT / 2; if (PT.ox === null) { PT.ox = ox; PT.oz = oz } const dx = ox - PT.ox, dz = oz - PT.oz;
    if (dx > 0) limpiaPT(PT.ox + NPT, dx, 1); else if (dx < 0) limpiaPT(ox, -dx, 1); if (dz > 0) limpiaPT(PT.oz + NPT, dz, 0); else if (dz < 0) limpiaPT(oz, -dz, 0); if (dx || dz) PT.sucio = 1;
    PT.ox = ox; PT.oz = oz; U.uPisC.value.set((ox + NPT / 2) * CPT, (oz + NPT / 2) * CPT, 1);
  }
  function pisaPT(x, z, r, vx, vz, f) {
    if (PT.ox === null) return; const R = r + CPT * .7, vl = Math.hypot(vx, vz), mv = Math.min(1, vl / 2.5), mx = vl > .05 ? vx / vl : 0, mz = vl > .05 ? vz / vl : 0, { D, A } = PT;
    const a0 = Math.max(PT.ox, Math.ceil((x - R) / CPT - .5)), a1 = Math.min(PT.ox + NPT - 1, Math.floor((x + R) / CPT - .5)), b0 = Math.max(PT.oz, Math.ceil((z - R) / CPT - .5)), b1 = Math.min(PT.oz + NPT - 1, Math.floor((z + R) / CPT - .5));
    for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) {
      const cx = (a + .5) * CPT - x, cz = (b + .5) * CPT - z, d = Math.hypot(cx, cz), w = f * (1 - sst(r * .3, R, d)); if (w < .03) continue;
      // tumbados hacia fuera del cuerpo y, si corre, sobre todo hacia donde va
      let ex = cx / (d || 1) * (1 - .7 * mv) + mx * 1.2 * mv, ez = cz / (d || 1) * (1 - .7 * mv) + mz * 1.2 * mv; const el = Math.hypot(ex, ez) || 1; ex /= el; ez /= el;
      const c = md(b) * NPT + md(a), o = c * 4, ac = A[c], k = w / (w + ac + 1e-3), qx = (D[o] / 127.5 - 1) * (1 - k) + ex * k, qz = (D[o + 1] / 127.5 - 1) * (1 - k) + ez * k, ql = Math.max(1, Math.hypot(qx, qz));
      D[o] = 128 + qx / ql * 127 | 0; D[o + 1] = 128 + qz / ql * 127 | 0; if (w > ac) { A[c] = w; D[o + 2] = w * 255 | 0 } PT.vivo = PT.sucio = 1;
    }
  }
  function pasoPT(dt) { // se levantan: deprisa al principio y luego despacio (la paja rota queda algo tumbada)
    if (!PT.vivo || !(dt > 0)) return; const k = Math.exp(-Math.min(dt, .1) / 3.2), { D, A } = PT; let vivo = 0;
    for (let c = 0; c < A.length; c++) { const a = A[c]; if (!a) continue; const n = a * k - .0008; if (n <= .004) { A[c] = 0; D[c * 4 + 2] = 0 } else { A[c] = n; D[c * 4 + 2] = n * 255 | 0; vivo = 1 } }
    PT.vivo = vivo; PT.sucio = 1;
  }
  // quién aplasta la hierba: [{x,z,r?,f?}] (galgos, liebre, galgueros, caballo), hasta 8. La velocidad sale de comparar con la llamada anterior
  function pisadas(l) {
    const t = performance.now() / 1000, dt = Math.min(.25, Math.max(.001, t - PT.t0)), ant = PT.ant, nue = []; PT.t0 = t;
    for (let i = 0; i < 8; i++) {
      const p = l && l[i], v = U.uPis.value[i]; if (!p) { v.set(1e6, 0, 0, .5); continue } const f = p.f == null ? 1 : p.f, r = p.r || .55; v.set(p.x, p.z, f, r);
      let q = null, dq = 2.5; for (const a of ant) { const d = Math.hypot(a.x - p.x, a.z - p.z); if (d < dq) { dq = d; q = a } } const vx = q ? (p.x - q.x) / dt : 0, vz = q ? (p.z - q.z) / dt : 0; nue.push({ x: p.x, z: p.z });
      if (f > .05 && Number.isFinite(p.x) && Number.isFinite(p.z)) pisaPT(p.x, p.z, r * .9, vx, vz, Math.min(1, f));
    }
    PT.ant = nue;
  }
  function ponCalidad(n) {
    nq = NIVEL(n); Q = CALIDAD[nq]; UL.arbol.value.fromArray(Q.arbol); UL.mata.value.fromArray(Q.mata); MAT.arbol.uFijo.value = MAT.mata.uFijo.value = Q.sombraF; calHierba(); sx = 1e9; sucio = true;
    sol.shadow.mapSize.set(Q.mapa, Q.mapa >> 1); if (sol.shadow.map) { sol.shadow.map.dispose(); sol.shadow.map = null } return nq;
  }
  U.uBk.value = corteza(THREE); des.push(U.uBk.value); ponCalidad(nq); ponSol([SOL0.x, SOL0.y, SOL0.z], false); if (EST !== PESTACION.otono) tiempo('despejado'); hito('montado');

  // ---------- recursos ----------
  const img = n => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(n)); i.src = BASE + n }), av = f => onProgreso && onProgreso(f), pausa = () => new Promise(r => setTimeout(r, 0)); let env = null, vivo = true;
  const listo = (async () => {
    try {
      const bin = fetch(BASE + 'entorno.bin').then(r => { if (!r.ok) throw new Error('entorno.bin'); return r.arrayBuffer() }), [cc, cn, pc, pn, ci, eb] = await Promise.all([img('capas_c.jpg'), img('capas_n.jpg'), img('plantas_c.webp'), img('plantas_n.webp'), img('cielo.jpg'), bin]); if (!vivo) return false; hito('bajado'); av(.4);
      const T = nq ? 1024 : 512, cv = document.createElement('canvas'); cv.width = cv.height = T; const x = cv.getContext('2d', { willReadFrequently: true });
      const leer = async (im, s) => { const n = im.height / im.width, D = new Uint8Array(T * T * 4 * n); for (let l = 0; l < n; l++) { x.drawImage(im, 0, l * im.width, im.width, im.width, 0, 0, T, T); D.set(x.getImageData(0, 0, T, T).data, l * T * T * 4); await pausa() } return capas(D, T, n, s) };
      const A = await leer(cc, 1), B = await leer(cn, 0); av(.6);
      const tx = (i, s, rep) => { const t = new THREE.Texture(i); t.flipY = false; if (s) t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = THREE.RepeatWrapping; t.anisotropy = Math.min(4, cap.getMaxAnisotropy()); t.needsUpdate = true; des.push(t); return t }, cie = tx(ci, 0, 1), f1 = tx(pc, 1), f2 = tx(pn, 0); cie.generateMipmaps = false; cie.minFilter = THREE.LinearFilter;
      // luz del cielo: entorno para los materiales de three y armónicos esféricos para los propios
      const h16 = new Uint16Array(eb), te = new THREE.DataTexture(h16, 256, 128, THREE.RGBAFormat, THREE.HalfFloatType); te.mapping = THREE.EquirectangularReflectionMapping; te.minFilter = te.magFilter = THREE.LinearFilter; te.needsUpdate = true; const pg = new THREE.PMREMGenerator(renderer); env = pg.fromEquirectangular(te); pg.dispose(); te.dispose(); scene.environment = env.texture;
      const c = Array.from({ length: 9 }, () => [0, 0, 0]), fh = THREE.DataUtils.fromHalfFloat;
      for (let j = 0; j < 128; j += 2) for (let i = 0; i < 256; i += 2) { const el = ((j + 1) / 128 - .5) * Math.PI, az = ((i + 1) / 256 - .5) * 2 * Math.PI, w = Math.cos(el) * (Math.PI / 64) * (Math.PI / 64), X = Math.cos(el) * Math.cos(az), Y = Math.sin(el), Z = Math.cos(el) * Math.sin(az), b = [.282095, .488603 * Y, .488603 * Z, .488603 * X, 1.092548 * X * Y, 1.092548 * Y * Z, .315392 * (3 * Z * Z - 1), 1.092548 * X * Z, .546274 * (X * X - Y * Y)]; for (let q = 0; q < 3; q++) { const v = fh(h16[(j * 256 + i) * 4 + q]) * w; for (let k = 0; k < 9; k++) c[k][q] += v * b[k] } }
      const a = [1, 2 / 3, 2 / 3, 2 / 3, .25, .25, .25, .25, .25], y = [.282095, .488603, .488603, .488603, 1.092548, 1.092548, .315392, 1.092548, .546274]; c.forEach((v, k) => U.uSH.value[k].set(...v.map(e => e * a[k] * y[k]))); SH0 = null; aplicaTiempo();
      U.uCo.value = A; U.uNo.value = B; U.uPl.value = f1; U.uPn.value = f2; U.tC.value = cie; for (const t of [A, B, f1, f2, cie]) { renderer.initTexture(t); await pausa(); if (!vivo) return false } U.uListo.value = 1; hito('texturas'); av(.8);
    } catch (e) { console.warn('Campo: falta algún recurso (' + e.message + '); sigo con colores lisos') }
    if (!vivo) return false; try { impostores() } catch (e) { console.warn('Campo: sin árboles lejanos', e) } hito('impostores'); await pausa(); if (!vivo) return false;
    try { // compila todo antes de jugar, para que nada dé un tirón al aparecer por primera vez
      const c = new THREE.PerspectiveCamera(70, 1.7, .1, 4200), v = []; grupo.traverse(o => { if (o.isMesh || o.isLine) { v.push([o, o.visible]); o.visible = true } }); renderer.compile(scene, c); v.forEach(([o, s]) => { o.visible = s });
    } catch (e) { console.warn('Campo: compilación', e) } hito('listo'); av(1); return true;
  })();
  function liberar() { vivo = false; scene.remove(grupo); if (env) { if (scene.environment === env.texture) scene.environment = null; env.dispose() } scene.fog = nieblaAntes; for (const e of ESP) for (const m of e.mesh) m.dispose(); if (impo) impo.dispose(); if (sol.shadow.map) sol.shadow.map.dispose(); for (const d of des) d.dispose() }
  return { H: Hf, Hd, tipoSuelo, charco, obstaculos: PB.obstaculos, perdederos: PB.perdederos, camas: PB.camas, limite: LIMITE, sol, dirSol, hora, tiempo, get estadoTiempo() { return estadoTiempo() }, viento, actualizar, calidad: ponCalidad, liberar, listo, polvo, pisadas, huella, evento, sangre, arrastre, verSangre, aves, vida: { rebano: vida.base, tractor: vida.tractor, vacas: vida.vacas }, grupo, tiempos, cosas: PB.cosas, finca: fiId, estacion: esId, fincas: FINCAS, estaciones: ESTACIONES, parcelas: M.hojas.filter(h => h.R < 900).map(h => ({ x: h.cx, z: h.cz, tipo: TIPOS[h.tipo], ang: h.ang })) };
}
