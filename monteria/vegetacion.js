// Vegetación y suelo de la Montería: monte mediterráneo (encina, alcornoque, jara, lentisco, zarza, retama, romero y pasto).
// Módulo ES autónomo: no importa three, lo recibe. Todo el arte es procedural y propio; el suelo usa assets/texturas si existen.
//
//   const suelo = crearMaterialSuelo(THREE,{texturas:'assets/texturas/',renderer});            // material del terreno
//   const veg   = crearVegetacion(THREE,{scene,H,TREES,ARM,renderer,calidad:'media',suelo});   // suelo es opcional
//   en el bucle: veg.actualizar(dt, t, camera, sun)

// ================= zonas del mapa (mismas fórmulas que el juego) =================
const CORT = { x: 0, z: -335 }, LADO = 800;
function hsh(x, z) { let h = (Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
function vn(x, z) { const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf), a = hsh(xi, zi), b = hsh(xi + 1, zi), c = hsh(xi, zi + 1), d = hsh(xi + 1, zi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v }
function fbm(x, z) { let s = 0, a = 1, f = 1, n = 0; for (let i = 0; i < 4; i++) { s += a * vn(x * f, z * f); n += a; a *= .5; f *= 2 } return s / n }
function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
const sst = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t) };
const lim = (v, a, b) => v < a ? a : v > b ? b : v;
const ARR = z => -38 + 34 * Math.sin(z / 57) + 13 * Math.sin(z / 21 + 1);
const enMancha = (x, z, ARM) => Math.abs(x) < ARM - 12 && Math.abs(z) < 300;
function vedado(x, z, m, ARM) { return Math.hypot(x, z) > 372 || (Math.abs(Math.abs(x) - ARM) < m && Math.abs(z) < 262) || (Math.abs(z + 256) < m && Math.abs(x) < ARM + 8) || (Math.abs(x) < m && z < -250) || Math.hypot(x - CORT.x, z - CORT.z) < 32 }
function camino(x, z, ARM) { // 1 en el centro de armadas, pistas y era del cortijo
  let c = 0;
  if (Math.abs(z) < 264) c = Math.max(c, 1 - sst(4.2, 7.2, Math.abs(Math.abs(x) - ARM)));
  if (Math.abs(x) < ARM + 7) c = Math.max(c, 1 - sst(2.8, 5, Math.abs(z + 256)));
  if (z < -252 && z > -342) c = Math.max(c, 1 - sst(2.3, 4.2, Math.abs(x)));
  return Math.max(c, (1 - sst(9, 17, Math.hypot(x - CORT.x, z - CORT.z - 14))) * .9);
}
const seco = (x, z) => sst(.36, .64, fbm(x / 70 + 9, z / 70 + 3));

// ================= calidades =================
// arbol/mata: [inicio del aclareo, paso a versión media, paso a impostor, banda de fundido] en metros
const CALIDAD = {
  baja: { arbol: [7, 20, 62, 8], mata: [5, 14, 40, 6], sombraMata: false, rSombra: 45, hierba: 20, dens: 2.2, sombraF: .3 },
  media: { arbol: [10, 30, 92, 12], mata: [7, 20, 62, 9], sombraMata: true, rSombra: 85, hierba: 34, dens: 3.6, sombraF: .38 },
  alta: { arbol: [15, 42, 130, 16], mata: [10, 28, 88, 12], sombraMata: true, rSombra: 95, hierba: 46, dens: 4.6, sombraF: .5 },
};
const FRAC = .3, DLEJOS = .16; // fracción de ramilletes en la versión media y en su extremo lejano

// ================= atlas de hojas: color + normales =================
const NC = 4;
const CEL = { encina: [0, 0], encina2: [1, 0], alcornoque: [2, 0], jara: [3, 0], lentisco: [0, 1], zarza: [1, 1], zarza2: [2, 1], retama: [3, 1], retama2: [0, 2], romero: [1, 2], hierba: [2, 2], pasto: [3, 2], densa: [0, 3], densaMata: [1, 3], hierba2: [2, 3], solido: [3, 3] };
// Ramas fotografiadas (Poly Haven, CC0) sacadas de assets/modelos/*.glb: 4 por imagen, limpias y con su mapa de normales.
async function ramasFoto(archivo) {
  const b = await (await fetch(new URL('./assets/modelos/' + archivo, import.meta.url))).arrayBuffer(), dv = new DataView(b), l = dv.getUint32(12, true), j = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 20, l)));
  const v = j.bufferViews[j.images[0].bufferView], im = await createImageBitmap(new Blob([new Uint8Array(b, 28 + l + (v.byteOffset || 0), v.byteLength)], { type: j.images[0].mimeType })), q = 512, out = [];
  for (let k = 0; k < 4; k++) {
    const c = document.createElement('canvas'), n = document.createElement('canvas'); c.width = c.height = n.width = n.height = q; const x = c.getContext('2d', { willReadFrequently: true }), y = n.getContext('2d'); x.drawImage(im, (k % 2) * im.width / 2, (k >> 1) * im.height / 2, im.width / 2, im.height / 2, 0, 0, q, q);
    const I = x.getImageData(0, 0, q, q), D = I.data, et = new Int32Array(q * q), pila = new Int32Array(q * q); let num = 0, mejor = 0, may = 0; // se queda el trozo conectado más grande
    for (let i = 0; i < q * q; i++) { if (et[i] || D[i * 4 + 3] < 40) continue; num++; let p = 0, t = 0; pila[p++] = i; et[i] = num; while (p) { const e = pila[--p], ex = e % q; t++; for (const [w, ok] of [[e - 1, ex > 0], [e + 1, ex < q - 1], [e - q, e >= q], [e + q, e < q * q - q]]) if (ok && !et[w] && D[w * 4 + 3] >= 40) { et[w] = num; pila[p++] = w } } if (t > may) { may = t; mejor = num } }
    const L = new Float32Array(q * q); for (let i = 0; i < q * q; i++) { if (et[i] !== mejor) D[i * 4 + 3] = 0; L[i] = D[i * 4 + 3] ? D[i * 4] * .3 + D[i * 4 + 1] * .6 + D[i * 4 + 2] * .1 : 0 }
    x.putImageData(I, 0, 0); const N = y.createImageData(q, q); let bx = 0, bn = 0;
    for (let r = 2; r < q - 2; r++) for (let i = 2; i < q - 2; i++) { const e = r * q + i, a = D[e * 4 + 3]; if (!a) continue; if (r > q - 14) { bx += i; bn++ } const dx = L[e - 2] - L[e + 2], dy = L[e - 2 * q] - L[e + 2 * q]; N.data[e * 4] = lim(128 + dx * 1.1, 45, 210); N.data[e * 4 + 1] = lim(128 + dy * 1.1, 45, 210); N.data[e * 4 + 2] = 225; N.data[e * 4 + 3] = a }
    y.putImageData(N, 0, 0); out.push({ c, n, bx: bn ? bx / bn : q / 2 });
  }
  return out;
}
// color medio (sRGB) de las celdas hechas con fotos
const TONO = { encina: [80, 88, 52], encina2: [88, 95, 60], alcornoque: [96, 105, 62], lentisco: [80, 89, 48], jara: [78, 90, 52] };
function pintarAtlas(THREE, renderer, lado, fotos) {
  const C = lado / NC, K = C / 512, mk = () => { const c = document.createElement('canvas'); c.width = c.height = lado; return c.getContext('2d', { willReadFrequently: true }) };
  const a = mk(), b = mk(), r = rng(20261);
  b.fillStyle = 'rgb(128,128,255)'; b.fillRect(0, 0, lado, lado);
  const hsl = (h, s, l, o = 1) => `hsla(${h},${s}%,${l}%,${o})`;
  const nor = (x, y) => { const z = Math.sqrt(Math.max(.05, 1 - x * x - y * y)); return `rgb(${128 + 127 * x | 0},${128 + 127 * y | 0},${128 + 127 * z | 0})` };
  let celda = (n, fn) => { const [i, j] = CEL[n]; for (const c of [a, b]) { c.save(); c.beginPath(); c.rect(i * C, j * C, C, C); c.clip(); c.translate(i * C, j * C); c.scale(K, K) } fn(); for (const c of [a, b]) c.restore() };
  // media hoja a lo largo de +x (s = lado), con dientes opcionales
  function borde(c, L, W, p, d, s) {
    c.beginPath(); c.moveTo(0, 0);
    if (d) { const n = 5, f = t => W * Math.pow(Math.sin(Math.PI * Math.pow(t * .97, p)), .8); for (let i = 1; i <= n; i++) { const t = i / n, tp = (i - .55) / n; c.lineTo(L * tp, s * f(tp) * .86); c.lineTo(L * (i === n ? 1 : t - .05), s * (i === n ? 0 : f(t))) } }
    else { c.quadraticCurveTo(L * p * .55, s * W * 1.25, L * (p * .5 + .35), s * W * .78); c.quadraticCurveTo(L * .93, s * W * .28, L, 0) }
    c.closePath();
  }
  function hoja(x, y, L, W, ang, col, o = {}) {
    const [h, s, l] = col, p = o.p || .8, d = o.d, tx = (r() - .5) * .9, ty = (r() - .5) * .9, px = -Math.sin(ang), py = Math.cos(ang);
    for (const c of [a, b]) { c.save(); c.translate(x, y); c.rotate(ang) }
    a.fillStyle = hsl(h, s, l); borde(a, L, W, p, d, 1); a.fill(); a.fillStyle = hsl(h - 3, s, l * 1.16); borde(a, L, W, p, d, -1); a.fill();
    a.strokeStyle = hsl(h - 14, s * .8, Math.min(80, l * 1.55), .75); a.lineWidth = Math.max(.8, W * .1); a.beginPath(); a.moveTo(0, 0); a.lineTo(L * .9, 0); a.stroke();
    if (o.nervios) { a.lineWidth = .7; a.strokeStyle = hsl(h - 10, s * .8, l * 1.35, .5); for (let i = 1; i < 5; i++) for (const q of [-1, 1]) { a.beginPath(); a.moveTo(L * i / 6, 0); a.lineTo(L * (i / 6 + .16), q * W * .66); a.stroke() } }
    for (const q of [1, -1]) { b.fillStyle = nor(lim(tx + q * px * .34, -.65, .65), lim(ty + q * py * .34, -.65, .65)); borde(b, L, W, p, d, q); b.fill() }
    a.restore(); b.restore();
  }
  function tallo(pts, w0, w1, col) { // polilínea que adelgaza
    for (let i = 1; i < pts.length; i++) { const t = i / pts.length; for (const c of [a, b]) { c.lineCap = 'round'; c.lineWidth = w0 + (w1 - w0) * t; c.strokeStyle = c === a ? hsl(col[0], col[1], col[2] * (.85 + r() * .3)) : 'rgb(128,128,255)'; c.beginPath(); c.moveTo(pts[i - 1][0], pts[i - 1][1]); c.lineTo(pts[i][0], pts[i][1]); c.stroke() } }
  }
  function curva(x, y, ang, L, giro, n = 10) { const P = [[x, y]]; let g = ang; for (let i = 0; i < n; i++) { g += giro / n + (r() - .5) * .16; x += Math.cos(g) * L / n; y += Math.sin(g) * L / n; P.push([x, y]) } P.ang = g; return P }
  // ramillete genérico: tallo central, ramitas laterales y hojas ordenadas de atrás a delante
  function ramillete(o) {
    const hs = [], ramas = [], tr = curva(256, 508, -Math.PI / 2 + (r() - .5) * .2, o.alto, (r() - .5) * .5, 14); ramas.push([tr, o.w || 5]);
    for (let i = 0; i < o.n; i++) {
      const t = .06 + .9 * (i + r() * .6) / o.n, k = Math.min(13, t * 14 | 0), [x, y] = tr[k], s = i % 2 ? 1 : -1, L = o.lat * (1.12 - .62 * t) * (.75 + r() * .4), q = curva(x, y, -Math.PI / 2 + s * (o.abre * (1.15 - .5 * t) + (r() - .5) * .35), L, -s * .35, 9); ramas.push([q, o.w2 || 2.6]);
      if (o.sub) for (let j = 2; j < 8; j += 2) { const ss = j % 4 ? 1 : -1; ramas.push([curva(q[j][0], q[j][1], q.ang + ss * (.6 + r() * .4), L * .42, 0, 5), 1.6]) }
    }
    for (const [q, w] of ramas) {
      tallo(q, w, 1.2, o.madera); const n = q.length;
      for (let i = 1; i < n; i++) { const [x0, y0] = q[i - 1], [x, y] = q[i], g = Math.atan2(y - y0, x - x0), L = Math.hypot(x - x0, y - y0), m = Math.max(1, Math.round(L / o.paso)); for (let k = 0; k < m; k++) for (const s of [-1, 1]) if (r() < o.llena) { const t = k / m; hs.push([x0 + (x - x0) * t, y0 + (y - y0) * t, g + s * (o.ang + (r() - .5) * .9), r()]) } }
      hs.push([q[n - 1][0], q[n - 1][1], q.ang, 1]);
    }
    hs.sort((p, q) => p[3] - q[3]);
    for (const [x, y, g, z] of hs) { const L = o.L * (.7 + r() * .5); if (x < L * .9 + 4 || x > 508 - L * .9 || y < L * .9 + 4) continue; o.hoja(x, y, L, g, .62 + .5 * z) }
  }
  const encina = gris => (x, y, L, g, z) => { const e = r() < gris; hoja(x, y, L, L * (.25 + r() * .07), g, e ? [74, 13, (32 + r() * 9) * z] : [76 + r() * 22, 24 + r() * 15, (15 + r() * 9) * z], { p: .85 }) };
  function conFotos(l, o) { // ramillete compuesto en tres planos; el de atrás, más oscuro
    const tr = curva(256, 510, -Math.PI / 2, o.alto, (r() - .5) * .3, 14); tallo(tr, 5, 2, [26, 20, 26]);
    for (let p = 0; p < 3; p++) {
      for (let i = 0; i < o.n; i++) { const t = (i + r()) / o.n * .92, [x, y] = tr[t * 14 | 0], s = (i + p) % 2 ? 1 : -1, g = s * (o.abre * (1.1 - .75 * t) + (r() - .5) * .35), e = o.esc * (1.12 - .35 * t) * (.85 + r() * .3), q = l[r() * l.length | 0], m = r() < .5 ? -1 : 1; for (const [c, im] of [[a, q.c], [b, q.n]]) { c.save(); c.translate(x, y); c.rotate(g); c.scale(e * m, e); c.drawImage(im, -q.bx, -508); c.restore() } }
      if (p < 2) { a.save(); a.globalCompositeOperation = 'source-atop'; a.fillStyle = `rgba(8,10,3,${p ? .28 : .42})`; a.fillRect(0, 0, 512, 512); a.restore() }
    }
  }
  const FA = fotos && fotos.arbusto, FJ = fotos && fotos.jara, dib = celda, hechas = new Set(); // con fotos manda la foto; si no, el dibujo
  if (FA) { const pon = (n, o, l) => { dib(n, () => conFotos(l, o)); hechas.add(n) }; pon('encina', { alto: 330, n: 8, abre: 1.0, esc: .4 }, FA); pon('encina2', { alto: 300, n: 7, abre: 1.3, esc: .42 }, FA); pon('alcornoque', { alto: 330, n: 7, abre: 1.05, esc: .47 }, FA); pon('lentisco', { alto: 280, n: 5, abre: .9, esc: .58 }, FA); if (FJ) pon('jara', { alto: 190, n: 6, abre: .5, esc: .68 }, FJ) }
  celda = (n, fn) => { if (!hechas.has(n)) dib(n, fn) };
  celda('encina', () => ramillete({ alto: 430, n: 13, lat: 215, abre: .95, sub: 1, paso: 15, llena: .86, ang: .85, L: 31, madera: [32, 16, 26], hoja: encina(.13) }));
  celda('encina2', () => ramillete({ alto: 400, n: 11, lat: 235, abre: 1.15, sub: 1, paso: 15, llena: .8, ang: .95, L: 30, madera: [32, 14, 28], hoja: encina(.2) }));
  celda('alcornoque', () => ramillete({ alto: 430, n: 11, lat: 215, abre: .95, sub: 1, paso: 18, llena: .78, ang: .85, L: 37, madera: [28, 20, 28], hoja: (x, y, L, g, z) => { const e = r() < .16; hoja(x, y, L, L * (.27 + r() * .07), g, e ? [72, 15, (36 + r() * 8) * z] : [72 + r() * 20, 27 + r() * 14, (19 + r() * 10) * z], { p: .8, d: r() < .35 }) } }));
  celda('jara', () => ramillete({ alto: 455, n: 12, lat: 190, abre: .52, paso: 19, llena: .95, ang: .62, L: 58, w: 5, w2: 3, madera: [14, 34, 24], hoja: (x, y, L, g, z) => { const s = r() < .07; hoja(x, y, L, L * (.1 + r() * .035), g, s ? [38, 38, 30 * z] : [84 + r() * 22, 24 + r() * 14, (17 + r() * 11) * z], { p: .95 }) } }));
  celda('lentisco', () => {
    const tr = []; ramillete({ alto: 420, n: 12, lat: 205, abre: .95, paso: 38, llena: .8, ang: .9, L: 70, w: 4, madera: [12, 26, 26], hoja: (x, y, L, g, z) => tr.push([x, y, L, g, z]) });
    for (const [x, y, L, g, z] of tr) {
      const rj = r() < .06, c = () => rj ? [18 + r() * 20, 42, 30 * z] : [76 + r() * 20, 30 + r() * 13, (17 + r() * 10) * z]; tallo([[x, y], [x + Math.cos(g) * L, y + Math.sin(g) * L]], 1.6, 1, [16, 30, 30]);
      for (let i = 1; i <= 4; i++) for (const s of [-1, 1]) hoja(x + Math.cos(g) * L * i / 4.6, y + Math.sin(g) * L * i / 4.6, 21 + r() * 6, 6, g + s * .95, c(), { p: .9 });
      if (r() < .22) for (let k = 0; k < 7; k++) { const q = r() < .7; a.fillStyle = hsl(q ? 356 : 250, q ? 52 : 14, 18 + r() * 14); a.beginPath(); a.arc(x + (r() - .5) * 15, y + (r() - .5) * 15, 2.6, 0, 7); a.fill() }
    }
  });
  const zarza = sd => () => {
    const L0 = []; ramillete({ alto: 440, n: 10 + sd, lat: 235, abre: 1.0 + sd * .1, paso: 30, llena: .8, ang: 1, L: 43, w: 6, w2: 4, madera: [350, 30, 27], hoja: (x, y, L, g, z) => L0.push([x, y, L, g, z]) });
    for (const [x, y, L, g, z] of L0) { const k = r(), c = k < .05 ? [16 + r() * 14, 34, 25 * z] : k < .11 ? [54, 30, 31 * z] : [76 + r() * 18, 22 + r() * 13, (17 + r() * 9) * z], q = L * .3, px = x + Math.cos(g) * q, py = y + Math.sin(g) * q; tallo([[x, y], [px + Math.cos(g) * q, py + Math.sin(g) * q]], 1.8, 1.2, [350, 24, 28]); for (const [da, e, m] of [[-1.25, .74, 0], [1.25, .74, 0], [0, .95, 1]]) hoja(px + Math.cos(g) * q * m, py + Math.sin(g) * q * m, L * e, L * .25 * e, g + da, [c[0], c[1], c[2] * (.88 + r() * .24)], { p: .86, d: 1, nervios: 1 }) }
    for (let i = 0; i < 5; i++) { const x = 90 + r() * 330, y = 70 + r() * 250; for (let k = 0; k < 11; k++) { a.fillStyle = hsl(r() < .75 ? 285 : 345, 22, 8 + r() * 10); a.beginPath(); a.arc(x + (r() - .5) * 12, y + (r() - .5) * 14, 3, 0, 7); a.fill() } }
  };
  celda('zarza', zarza(0)); celda('zarza2', zarza(1));
  const retama = (n, ab) => () => { for (let i = 0; i < n; i++) { const g = -Math.PI / 2 + (r() - .5) * ab, x = 256 + (r() - .5) * 46, L = 290 + r() * 210, q = curva(x, 508, g, L, (r() - .5) * .5, 12), z = .6 + .5 * i / n; tallo(q, 2.7, 1.3, [66 + r() * 18, 22 + r() * 16, (25 + r() * 15) * z]); for (let k = 4; k < 11; k++) if (r() < .45) { const p = q[k]; tallo(curva(p[0], p[1], q.ang + (r() - .5) * .9, 60 + r() * 70, 0, 4), 1.7, 1, [68 + r() * 16, 22 + r() * 14, (27 + r() * 15) * z]) } } };
  celda('retama', retama(62, 1.05)); celda('retama2', retama(48, 1.5));
  celda('romero', () => {
    for (let i = 0; i < 24; i++) {
      const q = curva(256 + (r() - .5) * 120, 508, -Math.PI / 2 + (r() - .5) * 1.15, 260 + r() * 210, (r() - .5) * .4, 16), z = .65 + .45 * i / 24; tallo(q, 3.4, 1.5, [26, 18, 28 * z]);
      for (let k = 2; k < 17; k++) for (let m = 0; m < 5; m++) { const [x0, y0] = q[k - 1], [x1, y1] = q[k], t = r(), g = Math.atan2(y1 - y0, x1 - x0) + (m % 2 ? 1 : -1) * (.55 + r() * .4); hoja(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, 22 + r() * 9, 2.1, g, [74 + r() * 24, 13 + r() * 9, (25 + r() * 15) * z], { p: .9 }) }
      if (r() < .22) for (let k = 12; k < 16; k++) { a.fillStyle = hsl(236 + r() * 18, 32, 66); a.beginPath(); a.arc(q[k][0] + (r() - .5) * 13, q[k][1] + (r() - .5) * 10, 2.6, 0, 7); a.fill() }
    }
  });
  // hierba: se pinta clara y se tiñe por instancia
  function brizna(x, L, w, g, com, h, s, l0, l1) {
    const q = curva(x, 512, g, L, com, 9), n1 = nor((r() - .5) * .8, (r() - .5) * .5);
    for (const c of [a, b]) { const G = c.createLinearGradient(0, 512, 0, 512 - L); G.addColorStop(0, c === a ? hsl(h, s, l0) : 'rgb(128,128,255)'); G.addColorStop(1, c === a ? hsl(h - 6, s, l1) : n1); c.fillStyle = G; c.beginPath(); c.moveTo(q[0][0] - w, 512); for (let i = 1; i < q.length; i++) c.lineTo(q[i][0] - w * (1 - i / 9), q[i][1]); for (let i = q.length - 1; i >= 0; i--) c.lineTo(q[i][0] + w * (1 - i / 9), q[i][1]); c.fill() }
    return q;
  }
  const hierba = (n, Lm) => () => { for (let i = 0; i < n; i++) { const x = 60 + r() * 392, f = 1 - Math.abs(x - 256) / 260; brizna(x, (Lm * .35 + r() * Lm * .65) * (.5 + .6 * f), 2.6 + r() * 2.6, -Math.PI / 2 + (r() - .5) * .7, (r() - .5) * 1.5, 72 + r() * 18, 22 + r() * 10, 20 + r() * 12, 48 + r() * 24) } };
  celda('hierba', hierba(120, 430)); celda('hierba2', hierba(75, 360));
  celda('pasto', () => {
    for (let i = 0; i < 70; i++) brizna(70 + r() * 372, 110 + r() * 170, 2.2 + r() * 1.6, -Math.PI / 2 + (r() - .5) * .9, (r() - .5) * 1.6, 44, 26 + r() * 10, 32, 55 + r() * 16);
    for (let i = 0; i < 30; i++) { const q = brizna(100 + r() * 312, 250 + r() * 200, 2.6, -Math.PI / 2 + (r() - .5) * .42, (r() - .5) * .8, 43, 32, 40, 64 + r() * 12), p = q[9], g = q.ang; for (let k = 0; k < 11; k++) hoja(p[0] - Math.cos(g) * k * 4.2, p[1] - Math.sin(g) * k * 4.2, 10, 1.7, g + (k % 2 ? .4 : -.4), [42, 30, 50 + r() * 14], { p: .9 }) }
  });
  const densa = (fn, n, L) => () => { a.fillStyle = hsl(90, 20, 6); a.fillRect(0, 0, 512, 512); for (let i = 0; i < n; i++) { const z = .35 + .5 * i / n; fn(r() * 512, r() * 512, L * (.8 + r() * .5), r() * 6.28, z) } };
  celda('densa', densa(encina(.08), 1500, 30));
  celda('densaMata', densa((x, y, L, g, z) => hoja(x, y, L, L * .2, g, [82 + r() * 24, 24 + r() * 12, (16 + r() * 8) * z]), 1300, 38));
  celda('solido', () => { a.fillStyle = '#fff'; a.fillRect(0, 0, 512, 512) });
  // a texturas, sangrando el color medio por debajo de la transparencia (sin halos)
  const A = a.getImageData(0, 0, lado, lado).data, B = b.getImageData(0, 0, lado, lado).data;
  for (let j = 0; j < NC; j++) for (let i = 0; i < NC; i++) {
    const x0 = i * C, y0 = j * C; let R = 0, G = 0, Z = 0, n = 0;
    for (let y = y0; y < y0 + C; y += 3) for (let x = x0; x < x0 + C; x += 3) { const k = (y * lado + x) * 4; if (A[k + 3] > 200) { R += A[k]; G += A[k + 1]; Z += A[k + 2]; n++ } }
    if (n) { R /= n; G /= n; Z /= n }
    const no = Object.keys(CEL).find(k => CEL[k][0] === i && CEL[k][1] === j), T = hechas.has(no) && TONO[no];
    if (T) { const f = [T[0] / R, T[1] / G, T[2] / Z]; for (let y = y0; y < y0 + C; y++) for (let x = x0; x < x0 + C; x++) { const k = (y * lado + x) * 4; if (A[k + 3]) for (let c = 0; c < 3; c++) A[k + c] = Math.min(255, A[k + c] * f[c]) } [R, G, Z] = T }
    for (let y = y0; y < y0 + C; y++) for (let x = x0; x < x0 + C; x++) { const k = (y * lado + x) * 4, q = A[k + 3]; if (q < 250) { const t = q / 250; A[k] = R + (A[k] - R) * t; A[k + 1] = G + (A[k + 1] - G) * t; A[k + 2] = Z + (A[k + 2] - Z) * t } }
  }
  const tex = (D, srgb) => { const t = new THREE.DataTexture(new Uint8Array(D.buffer), lado, lado, THREE.RGBAFormat); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy()); t.needsUpdate = true; return t };
  return { hojas: tex(A, true), normales: tex(B, false) };
}
// corteza en escala de grises
function pintarCorteza(THREE, renderer) {
  const w = 512, c = document.createElement('canvas'); c.width = c.height = w; const x = c.getContext('2d'), r = rng(771);
  x.fillStyle = '#9a9a9a'; x.fillRect(0, 0, w, w);
  const rep = (f, X, Y, m) => { for (const dx of [-w, 0, w]) for (const dy of [-w, 0, w]) if (X + dx > -m && X + dx < w + m && Y + dy > -m && Y + dy < w + m) { x.save(); x.translate(X + dx, Y + dy); f(); x.restore() } };
  for (let i = 0; i < 900; i++) { const L = 20 + r() * 50, W = 7 + r() * 13, v = 120 + r() * 95 | 0, g = (r() - .5) * .35; rep(() => { x.rotate(g); x.fillStyle = 'rgba(28,28,28,.75)'; x.beginPath(); x.ellipse(0, 0, W * .62 + 2.5, L * .55 + 3, 0, 0, 7); x.fill(); x.fillStyle = `rgb(${v},${v},${v})`; x.beginPath(); x.ellipse(-.8, -.8, W * .56, L * .5, 0, 0, 7); x.fill() }, r() * w, r() * w, 80) }
  for (let i = 0; i < 420; i++) { const L = 30 + r() * 90, q = (r() - .5) * 22, o = .35 + r() * .4, g = 1 + r() * 2.6; rep(() => { x.strokeStyle = `rgba(20,20,20,${o})`; x.lineWidth = g; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(q, L / 2, q * .3, L); x.stroke() }, r() * w, r() * w, 130) }
  for (let i = 0; i < 12000; i++) { const v = r() * 255 | 0; x.fillStyle = `rgba(${v},${v},${v},.16)`; x.fillRect(r() * w, r() * w, 1 + r() * 2, 1 + r() * 3) }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); return t;
}

// ================= geometría =================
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
const NA = 900, nMedia = n => Math.round(n * FRAC * 1.1);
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
    carta(G, B, D, S, lar, lar * .98, corcho ? (q() < .8 ? CEL.alcornoque : CEL.encina) : q() < .55 ? CEL.encina : CEL.encina2, k / NA, ao, .035, no, q, .12);
  }
  return G.cerrar(THREE);
}
const MATAS = {
  jara: { rx: .78, ry: .86, n: 190, lar: .56, cel: ['jara'], alza: .95, tallos: 11, tipo: 4, flex: .05, nuc: 0 },
  lentisco: { rx: 1.2, ry: .92, n: 260, lar: .55, cel: ['lentisco'], alza: .3, tallos: 7, tipo: 4, flex: .03, nuc: .52 },
  zarza: { rx: 1.75, ry: .95, n: 330, lar: .68, cel: ['zarza', 'zarza2'], alza: .12, tallos: 15, tipo: 5, flex: .04, nuc: .5, arcos: 1 },
  retama: { rx: .62, ry: 1.0, n: 64, lar: 1.45, cel: ['retama', 'retama2'], alza: 1, tallos: 9, tipo: 4, flex: .11, nuc: 0, haz: 1 },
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
  if (o.nuc) nucleo(G, [0, cy * .9, 0], o.rx * o.nuc, o.ry * o.nuc, CEL.densaMata, cerca ? 1 : 0, semilla, .3);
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

// ================= trozos de sombreador =================
const F = v => v.toFixed(3);
const GL_VERT = `
attribute vec3 aC; attribute vec4 aD; uniform float uT; uniform vec3 uCam; uniform float uZoom; uniform vec4 uL; uniform float uFijo;
varying vec4 vV; varying vec2 vB;`;
const GL_POS = `
 vec3 transformed=position; vec3 org=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;
 float dis=distance(uCam,org)*uZoom;
 float den=dis<uL.y?mix(1.1,${F(FRAC)},smoothstep(uL.x,uL.y,dis)):mix(${F(FRAC)},${F(DLEJOS)},smoothstep(uL.y,uL.z,dis));
 if(uFijo>0.)den=uFijo;
 if(aD.w<.5&&aD.x>=0.)transformed=aC+(position-aC)*clamp((den-aD.x)*14.,0.,1.)*min(2.1,pow(1.1/den,.46));
 float rac=.55+.45*sin(uT*.37+org.x*.021+org.z*.017),fa=org.x*.31+org.z*.23;
 float am=aD.z*rac+max(position.y,0.)*.004*rac;
 transformed+=vec3(sin(uT*1.5+fa+position.y*.8),.35*sin(uT*2.9+fa+position.x*3.),cos(uT*1.23+fa*1.3+position.z*.9))*am;
 if(aD.w<.5)transformed+=sin(uT*vec3(5.1,6.3,4.7)+position.zxy*9.+fa)*aD.z*.16*rac;
 vV=vec4(aD.y,aD.w,1.-smoothstep(uL.z-uL.w,uL.z,dis),dis); vB=aC.xy;`;
const GL_UTIL = `
float ruidoPx(){return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));}
float nivel(vec2 p){vec2 a=dFdx(p),b=dFdy(p);return max(0.,.5*log2(max(dot(a,a),dot(b,b))+1e-8));}`;
const GL_ALFA = a2c => a2c
  ? ' float cob=clamp((diffuseColor.a-.45)/max(fwidth(diffuseColor.a),.02)+.5,0.,1.); if(cob<.04)discard;'
  : ' float cob=1.; if(diffuseColor.a<.42)discard;';
// luz que atraviesa la hoja: se añade dentro del bucle de luces direccionales, ya con su sombra
function conTraslucidez(THREE, color) {
  const s = THREE.ShaderChunk.lights_fragment_begin, i = s.lastIndexOf('RE_Direct( directLight'); if (i < 0) return s; const f = s.indexOf(';', i) + 1;
  return s.slice(0, f) + `
 {float esp=pow(saturate(dot(-geometryViewDir,directLight.direction)),4.),det=saturate(.55-.6*dot(geometryNormal,directLight.direction));
  vec3 luz=mix(directLight.color,directionalLight.color,.2*aoV*aoV);
  reflectedLight.directDiffuse+=luz*RECIPROCAL_PI*diffuseColor.rgb*${color}*(.5*det+1.7*esp)*aoV*esHoja;}` + s.slice(f);
}
const SALIDA = '#include <opaque_fragment>\n gl_FragColor.a=cob;';
const sinVolteo = THREE => THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', '');

const NIVEL = c => typeof c === 'number' ? ['baja', 'media', 'alta'][c] || 'media' : CALIDAD[c] ? c : 'media';
let ultimoSuelo = null; // para pasarle la máscara de umbría aunque no se indique
// Devuelve una promesa: { grupo, actualizar(dt,t,camara,sol), calidad(nivel), liberar() }
export async function crearVegetacion(THREE, o) {
  let fotos = null; try { const [arbusto, jara] = await Promise.all([ramasFoto('arbusto.glb'), ramasFoto('jara.glb')]); fotos = { arbusto, jara } } catch (e) { console.warn('Vegetación: ramas dibujadas (' + e.message + ')') }
  return montar(THREE, { suelo: ultimoSuelo, ...o, fotos });
}
function montar(THREE, { scene, H, TREES, ARM = 165, renderer, calidad = 'media', suelo = null, PUESTOS = null, msaa = null, terreno = { n: 256, lado: LADO }, fotos = null, tiempos = false }) {
  const grupo = new THREE.Group(); grupo.name = 'vegetacion'; scene.add(grupo);
  const desechar = [], at = renderer.getContext().getContextAttributes(), a2c = msaa == null ? !!(at && at.antialias) : msaa;
  let nivelQ = NIVEL(calidad), Q = CALIDAD[nivelQ];
  // altura exacta de la malla del terreno (por triángulos), no la de la función continua
  const TN = terreno.n, TL = terreno.lado / 2, TS = terreno.lado / TN, W = TN + 1, TH = new Float32Array(W * W); for (let j = 0; j <= TN; j++) for (let i = 0; i <= TN; i++) TH[j * W + i] = H(i * TS - TL, j * TS - TL);
  const Hm = (x, z) => { const fx = (x + TL) / TS, fz = (z + TL) / TS, ix = Math.floor(fx), iz = Math.floor(fz); if (ix < 0 || iz < 0 || ix >= TN || iz >= TN) return H(x, z); const u = fx - ix, v = fz - iz, a = TH[iz * W + ix], b = TH[(iz + 1) * W + ix], c = TH[(iz + 1) * W + ix + 1], d = TH[iz * W + ix + 1]; return u + v <= 1 ? a + (d - a) * u + (b - a) * v : c + (b - c) * (1 - u) + (d - c) * (1 - v) };
  const puestos = PUESTOS || [-1, 1].flatMap(s => Array.from({ length: 8 }, (_, i) => ({ x: s * ARM + (vn(i * 3, s * 7) - .5) * 6, z: -210 + i * 60 })));

  const T0 = performance.now(), hito = n => { if (tiempos) console.log('VEG', n, Math.round(performance.now() - T0), 'ms') };
  const atlas = pintarAtlas(THREE, renderer, 2048, fotos), corteza = pintarCorteza(THREE, renderer); desechar.push(atlas.hojas, atlas.normales, corteza);
  const U = { uT: { value: 0 }, uCam: { value: new THREE.Vector3() }, uZoom: { value: 1 }, uN: { value: atlas.normales }, uBk: { value: corteza } };
  const UL = { arbol: { value: new THREE.Vector4() }, mata: { value: new THREE.Vector4() }, hierba: { value: new THREE.Vector4() } };

  hito('atlas');
  // ---------- materiales ----------
  const base = o => { const m = new THREE.MeshStandardMaterial(Object.assign({ roughness: .78, metalness: 0, side: THREE.DoubleSide, alphaTest: .42 }, o)); m.alphaToCoverage = a2c; desechar.push(m); return m };
  function matPlanta(tipo) {
    const m = base({ map: atlas.hojas });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, U, { uL: UL[tipo], uFijo: { value: 0 } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + GL_VERT).replace('#include <begin_vertex>', GL_POS);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uN,uBk; varying vec4 vV; varying vec2 vB; float aoV,esHoja,reliB;' + GL_UTIL)
        .replace('#include <map_fragment>', `
 if(vV.z<ruidoPx())discard;
 aoV=vV.x; esHoja=vV.y<.5?1.:0.; reliB=0.;
 if(esHoja>.5){ vec4 tx=texture2D(map,vMapUv); tx.a*=1.+.22*nivel(vMapUv*2048.); if(vV.w<60.)tx.a*=smoothstep(.1,.42,abs(dot(normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition))),normalize(vViewPosition)))); diffuseColor*=tx; diffuseColor.rgb*=mix(.55,1.12,aoV); }
 else{ float bk=texture2D(uBk,vB).r; reliB=bk;
  vec3 t=vV.y<1.5?vec3(.30,.265,.225):vV.y<2.5?vec3(.40,.345,.275):vV.y<3.5?vec3(.33,.135,.066):vV.y<4.5?vec3(.16,.10,.07):vec3(.20,.085,.075);
  float k=vV.y>2.5&&vV.y<3.5?mix(.75,1.1,bk):mix(.22,1.25,bk*bk);
  diffuseColor=vec4(t*k*mix(.45,1.,aoV),1.);
  if(vV.y<2.5)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.15,.05)*k,.35*smoothstep(.5,.8,texture2D(uBk,vB*.21+.3).r)); }`)
        .replace('#include <alphatest_fragment>', GL_ALFA(a2c))
        .replace('#include <normal_fragment_begin>', sinVolteo(THREE))
        .replace('#include <normal_fragment_maps>', `
 if(esHoja>.5){vec3 nt=texture2D(uN,vMapUv).xyz*2.-1.; normal=normalize(normal+vec3(nt.xy,0.)*mix(.85,.3,smoothstep(8.,45.,vV.w)));}
 else{ vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition); float hx=dFdx(reliB),hy=dFdy(reliB); vec3 r1=cross(py,normal),r2=cross(normal,px); float de=dot(px,r1); normal=normalize(abs(de)*normal-.022*sign(de)*(hx*r1+hy*r2)); }`)
        .replace('#include <lights_fragment_begin>', conTraslucidez(THREE, 'vec3(1.3,1.4,.55)'))
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.indirectDiffuse*=mix(.5,1.,aoV); reflectedLight.directSpecular*=aoV*.55; reflectedLight.indirectSpecular*=aoV*aoV*.35;')
        .replace('#include <opaque_fragment>', SALIDA);
    };
    m.customProgramCacheKey = () => 'veg-planta' + a2c;
    const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: atlas.hojas, alphaTest: .42, side: THREE.DoubleSide }); desechar.push(d);
    const uFijo = { value: .35 };
    d.onBeforeCompile = s => { Object.assign(s.uniforms, U, { uL: UL[tipo], uFijo }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + GL_VERT).replace('#include <begin_vertex>', GL_POS) };
    d.customProgramCacheKey = () => 'veg-sombra';
    return { m, d, uFijo };
  }
  const MAT = { arbol: matPlanta('arbol'), mata: matPlanta('mata') };

  // ---------- especies ----------
  const ESP = [];
  const especie = (nombre, tipo, nc, capCerca, fn) => { const g = [fn(true), fn(false)]; for (const q of g) { q.computeBoundingBox(); desechar.push(q) } const e = { nombre, tipo, geo: g, nc, items: [], capCerca }; ESP.push(e); return e };
  const A = [[11, 0], [23, 0], [37, 0], [41, 1], [59, 1]].map(([s, c], i) => especie((c ? 'alcornoque' : 'encina') + i, 'arbol', NA, 90, q => arbol(THREE, s, !!c, q)));
  const M = {}; for (const [n, k, s] of [['jara', 2, 101], ['lentisco', 2, 103], ['zarza', 2, 105], ['retama', 2, 107], ['romero', 1, 109]]) M[n] = Array.from({ length: k }, (_, i) => especie(n + i, 'mata', MATAS[n].n, 160, q => mata(THREE, s + i, Object.assign({}, MATAS[n], { rx: MATAS[n].rx * (1 + .12 * i), ry: MATAS[n].ry * (1 - .08 * i) }), q)));

  hito('especies');
  // ---------- colocación ----------
  { const rr = rng(8); TREES.forEach(t => { const cork = rr() < (enMancha(t.x, t.z, ARM) ? .4 : .25), v = cork ? 3 + (rr() * 2 | 0) : rr() * 3 | 0, ry = rr() * 6.28, g = .84 + rr() * .34, c = rr(); rr(); rr(); A[v].items.push({ x: t.x, y: Hm(t.x, t.z) - .05, z: t.z, ry, s: t.s, sy: t.s, c: [g * (.93 + c * .18), g, g * (1.06 - c * .22)] }) }) }
  const cuenta = { arboles: TREES.length, matasAntes: 0, matas: 0 };
  { // misma siembra que la versión anterior, aclarada un 22 %
    const R2 = rng(77), R3 = rng(5150), col = () => { const k = .85 + R2() * .3; R2(); R2(); R2(); return k };
    const put = (n, x, z, s, sy) => { const ry = R2() * 6.28, k = col(); cuenta.matasAntes++; if (R3() < .22) return; const t = R3(), v = M[n][R3() * M[n].length | 0]; cuenta.matas++; v.items.push({ x, y: Hm(x, z) - .05, z, ry, s, sy: sy || s, c: [k * (.92 + t * .22), k, k * (1.08 - t * .28)] }) };
    for (let i = 0; i < 14800; i++) {
      const x = (R2() - .5) * 2 * (ARM - 12), z = (R2() - .5) * 600; if (vedado(x, z, 9, ARM) || Math.abs(x - ARR(z)) < 5) continue; const q = fbm(x / 26 + 5, z / 26 + 9), k = R2();
      if (q < .36 && k < .55) { if (k < .3) put('romero', x, z, .8 + R2() * .8); continue }
      if (k < .13) { R2(); put('retama', x, z, .8 + R2() * .6, .8 + R2() * .7) } else if (q > .56 || k < .33) { R2(); put('lentisco', x, z, .85 + R2() * .6, .95 + R2() * .6) } else { R2(); put('jara', x, z, 1.05 + R2() * .55, 1.1 + R2() * .65) }
    }
    for (let i = 0; i < 10900; i++) { const x = (R2() - .5) * 744, z = (R2() - .5) * 744; if (enMancha(x, z, ARM) || vedado(x, z, 9, ARM) || R2() > .42) continue; const k = R2(); if (k < .7) R2(); if (k < .38) put('retama', x, z, .8 + R2() * .7, .8 + R2() * .8); else if (k < .55) put('jara', x, z, .8 + R2() * .5); else if (k < .7) put('lentisco', x, z, .7 + R2() * .6); else put('romero', x, z, .7 + R2() * .9) }
    const zz = (cx, cz, n, rad) => { for (let k = 0; k < n; k++) { const x = cx + (R2() - .5) * rad * 2, z = cz + (R2() - .5) * rad * 2; if (vedado(x, z, 8, ARM) || puestos.some(p => Math.hypot(p.x - x, p.z - z) < 15)) continue; R2(); put('zarza', x, z, .8 + R2() * .7, .8 + R2() * .5) } };
    for (let z = -292; z < 292; z += 6.4 + R2() * 9) zz(ARR(z), z, 2 + (R2() * 3 | 0), 4);
    for (let i = 0; i < 55; i++) zz((R2() - .5) * 2 * (ARM - 25), (R2() - .5) * 560, 3 + (R2() * 4 | 0), 5);
    for (let i = 0; i < 31; i++) { const x = (R2() - .5) * 720, z = (R2() - .5) * 720; if (!enMancha(x, z, ARM)) zz(x, z, 2 + (R2() * 3 | 0), 4) }
    for (let i = 0; i < 20; i++) zz((R2() - .5) * 2 * ARM, -256 + (R2() < .5 ? -1 : 1) * (9 + R2() * 4), 2, 2.5);
  }
  // máscara de umbría y hojarasca bajo copas y matas, para el suelo
  const MS = 1024, mk = new Uint8Array(MS * MS * 4);
  const umbria = (x, z, R, f) => { const k = MS / LADO, cx = (x + LADO / 2) * k, cz = (z + LADO / 2) * k, r = R * k; for (let j = Math.max(0, Math.floor(cz - r)); j <= Math.min(MS - 1, cz + r); j++) for (let i = Math.max(0, Math.floor(cx - r)); i <= Math.min(MS - 1, cx + r); i++) { const d = Math.hypot(i + .5 - cx, j + .5 - cz) / r; if (d >= 1) continue; const q = (j * MS + i) * 4; mk[q] = 255 - (255 - mk[q]) * (1 - f * (1 - d * d)) } };
  for (const e of ESP) for (const it of e.items) if (e.tipo === 'arbol') umbria(it.x, it.z, 3.3 * it.s, .62); else umbria(it.x, it.z, (e.geo[0].boundingBox.max.x + .35) * it.s, .72);
  const mascara = new THREE.DataTexture(mk, MS, MS, THREE.RGBAFormat); mascara.minFilter = mascara.magFilter = THREE.LinearFilter; mascara.needsUpdate = true; desechar.push(mascara);
  if (suelo && suelo.userData.ponerMascara) suelo.userData.ponerMascara(mascara);

  // ---------- instancias ----------
  const O = new THREE.Object3D();
  for (const e of ESP) {
    const n = e.n = e.items.length, b = e.geo[0].boundingBox; e.X = new Float32Array(n * 4); e.MT = new Float32Array(n * 16); e.CO = new Float32Array(n * 3); e.alto = b.max.y; e.radio = Math.max(b.max.x, -b.min.x, b.max.z, -b.min.z);
    e.items.forEach((it, i) => { O.position.set(it.x, it.y, it.z); O.rotation.set(0, it.ry, 0); O.scale.set(it.s, it.sy, it.s); O.updateMatrix(); O.matrix.toArray(e.MT, i * 16); e.CO.set(it.c, i * 3); e.X.set([it.x, it.y + e.alto * it.sy * .5, it.z, Math.max(e.alto * it.sy * .55, e.radio * it.s)], i * 4) });
    e.mesh = e.geo.map((g, k) => {
      const cap = Math.max(1, k ? n : Math.min(n, e.capCerca)), m = new THREE.InstancedMesh(g, MAT[e.tipo].m, cap); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
      m.count = 0; m.frustumCulled = false; m.receiveShadow = true; m.customDepthMaterial = MAT[e.tipo].d; m.name = e.nombre + (k ? '-media' : '-cerca'); m.userData.sombra = 0;
      // en el mapa de sombras: solo las plantas próximas y solo parte de los ramilletes, algo más grandes
      const total = g.index.count, madera = total - (k ? nMedia(e.nc) : e.nc) * 12;
      m.onBeforeShadow = () => { m.userData.vis = m.count; m.count = m.userData.sombra; g.setDrawRange(0, Math.min(total, madera + Math.ceil(e.nc * Q.sombraF) * 12)) };
      m.onAfterShadow = () => { m.count = m.userData.vis; g.setDrawRange(0, Infinity) };
      grupo.add(m); return m;
    });
    e.items = null;
  }

  hito('siembra');
  // ---------- impostores: cada especie fotografiada desde 8 lados (color+alfa y normal+oclusión) ----------
  const LI = 2048, rt = () => { const t = new THREE.WebGLRenderTarget(LI, LI, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); desechar.push(t); return t }, RA = rt(), RB = rt();
  {
    const mat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms: { map: { value: atlas.hojas }, uBk: U.uBk, uN: U.uN, uQ: { value: 0 } },
      vertexShader: 'attribute vec3 aC;attribute vec4 aD;varying vec2 vu,vB;varying vec4 vV;varying vec3 vN,vP;void main(){vP=(modelViewMatrix*vec4(position,1.)).xyz;vu=uv;vB=aC.xy;vV=aD;vN=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform sampler2D map,uBk,uN;uniform float uQ;varying vec2 vu,vB;varying vec4 vV;varying vec3 vN,vP;void main(){vec4 c;vec3 n=normalize(vN);
       if(vV.w<.5){c=texture2D(map,vu);c.a*=smoothstep(.1,.42,abs(normalize(cross(dFdx(vP),dFdy(vP))).z));if(c.a<.4)discard;c.rgb*=mix(.55,1.12,vV.y);vec3 q=texture2D(uN,vu).xyz*2.-1.;n=normalize(n+vec3(q.x,0.,q.y)*.45);}
       else{float b=texture2D(uBk,vB).r;vec3 t=vV.w<1.5?vec3(.30,.265,.225):vV.w<2.5?vec3(.40,.345,.275):vV.w<3.5?vec3(.33,.135,.066):vec3(.16,.10,.07);c=vec4(t*mix(.3,1.2,b*b)*mix(.45,1.,vV.y),1.);}
       gl_FragColor=uQ<.5?vec4(sqrt(c.rgb),1.):vec4(n*.5+.5,vV.y);}` });
    const es = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 60), me = new THREE.Mesh(ESP[0].geo[0], mat); me.frustumCulled = false; es.add(me);
    const ant = renderer.getRenderTarget(), cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha(), ac = renderer.autoClear, sa = renderer.shadowMap.autoUpdate; renderer.autoClear = false; renderer.shadowMap.autoUpdate = false;
    [RA, RB].forEach((R, k) => {
      R.scissorTest = true; R.viewport.set(0, 0, LI, LI); R.scissor.set(0, 0, LI, LI); R.texture.generateMipmaps = false; renderer.setRenderTarget(R); renderer.setClearColor(new THREE.Color().setRGB(.62, .92, .62), k ? .8 : 0); renderer.clear(); mat.uniforms.uQ.value = k;
      ESP.forEach((e, i) => {
        const arb = i < A.length, t = arb ? 256 : 128, j = i - A.length, x0 = arb ? 0 : (j % 2) * 8 * t, y0 = arb ? i * t : A.length * 256 + (j >> 1) * t, y1 = e.alto * 1.02, b = t / 64; e.imp = [x0 / LI, y0 / LI, t / LI]; e.quad = [e.radio * 2.3, y1 * 1.08 + .25, -.25]; me.geometry = e.geo[0];
        cam.right = e.quad[0] / 2; cam.left = -cam.right; cam.top = e.quad[1] / 2; cam.bottom = -cam.top; cam.updateProjectionMatrix(); const cy = e.quad[1] / 2 - .25;
        for (let v = 0; v < 8; v++) { const a = v * Math.PI / 4; cam.position.set(Math.sin(a) * 25, cy, Math.cos(a) * 25); cam.lookAt(0, cy, 0); R.viewport.set(x0 + v * t + b, y0 + b, t - 2 * b, t - 2 * b); R.scissor.copy(R.viewport); if (v === 7 && i === ESP.length - 1) R.texture.generateMipmaps = true; renderer.setRenderTarget(R); renderer.render(es, cam) }
      });
      R.viewport.set(0, 0, LI, LI); R.scissor.set(0, 0, LI, LI);
    });
    renderer.setRenderTarget(ant); renderer.setClearColor(cc, ca); renderer.autoClear = ac; renderer.shadowMap.autoUpdate = sa; mat.dispose();
  }
  {
    const g = new THREE.PlaneGeometry(1, 1), n = ESP.reduce((s, e) => s + e.n, 0), I1 = new Float32Array(n * 4), I2 = new Float32Array(n * 4); g.translate(0, .5, 0);
    const m = base({ roughness: .9 }), im = new THREE.InstancedMesh(g, m, n), mx = new THREE.Matrix4(); im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); let k = 0;
    for (const e of ESP) for (let i = 0; i < e.n; i++, k++) { const q = e.MT.subarray(i * 16, i * 16 + 16), s = Math.hypot(q[0], q[2]), yaw = Math.atan2(q[8], q[10]); mx.makeScale(s, q[5], s).setPosition(q[12], q[13], q[14]); im.setMatrixAt(k, mx); im.instanceColor.array.set(e.CO.subarray(i * 3, i * 3 + 3), k * 3); I1.set([e.imp[0], e.imp[1], e.imp[2], yaw], k * 4); I2.set([e.quad[0], e.quad[1], e.quad[2], e.tipo === 'arbol' ? 0 : 1], k * 4) }
    g.setAttribute('aI', new THREE.InstancedBufferAttribute(I1, 4)); g.setAttribute('aQ', new THREE.InstancedBufferAttribute(I2, 4));
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, U, { uLA: UL.arbol, uLM: UL.mata, tA: { value: RA.texture }, tB: { value: RB.texture } });
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 aI,aQ; uniform vec3 uCam; uniform float uZoom,uT; uniform vec4 uLA,uLM; varying vec4 vU; varying vec2 vF;`)
        .replace('#include <begin_vertex>', `
 vec3 org=instanceMatrix[3].xyz; vec3 ha=uCam-org; float dis=length(ha)*uZoom; ha.y=0.; ha=normalize(ha+vec3(1e-4,0.,0.));
 vec4 lm=aQ.w<.5?uLA:uLM; float ap=smoothstep(lm.z-lm.w,lm.z,dis);
 vec3 transformed=vec3(ha.z,0.,-ha.x)*position.x*aQ.x+vec3(0.,position.y*aQ.y+aQ.z,0.);
 transformed.xz+=vec2(sin(uT*1.5+org.x*.31+org.z*.23),cos(uT*1.2+org.x*.4))*.01*max(transformed.y,0.);
 if(ap<=0.)transformed=vec3(0.,-1e4,0.);
 float vi=mod((atan(ha.x,ha.z)-aI.w)/.78539816+16.,8.); vec2 q=(vec2(position.x+.5,position.y)*.96875+.015625)*aI.z;
 vU=vec4(aI.xy+q,vi,aI.z); vF=vec2(ap,aI.w);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tA,tB; varying vec4 vU; varying vec2 vF; float aoV,esHoja; vec4 nB;' + GL_UTIL)
        .replace('#include <map_fragment>', `
 float rp=ruidoPx(); if(rp<=1.-vF.x)discard; float ve=mod(floor(vU.z+fract(rp*7.31)),8.); vec2 iu=vU.xy+vec2(ve*vU.w,0.),gx=dFdx(vU.xy),gy=dFdy(vU.xy); float gm=max(length(gx),length(gy)),gl=vU.w/14.; if(gm>gl){gx*=gl/gm;gy*=gl/gm;}
 vec4 tx=textureGrad(tA,iu,gx,gy); nB=textureGrad(tB,iu,gx,gy); tx.rgb/=max(tx.a,.08); tx.a*=1.+.16*nivel(vU.xy*${F(LI)});
 diffuseColor*=vec4(tx.rgb*tx.rgb,tx.a); aoV=nB.a; esHoja=1.;`)
        .replace('#include <alphatest_fragment>', GL_ALFA(false))
        .replace('#include <normal_fragment_maps>', ' vec3 no=nB.xyz*2.-1.; float cy=cos(vF.y),sy=sin(vF.y); no=vec3(no.x*cy+no.z*sy,no.y,-no.x*sy+no.z*cy); normal=normalize((viewMatrix*vec4(no,0.)).xyz);')
        .replace('#include <lights_fragment_begin>', conTraslucidez(THREE, 'vec3(1.3,1.4,.55)*.55'))
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directDiffuse*=mix(.55,1.,aoV); reflectedLight.indirectDiffuse*=mix(.5,1.,aoV); reflectedLight.directSpecular*=0.; reflectedLight.indirectSpecular*=.1*aoV;')
        .replace('#include <opaque_fragment>', SALIDA);
    };
    m.customProgramCacheKey = () => 'veg-imp'; im.frustumCulled = false; im.name = 'impostores'; desechar.push(g); grupo.add(im);
  }

  hito('impostores');
  // ---------- hierba y pasto por bloques reciclados ----------
  const TC = 6, DH = 4.8, celdas = new Map(); let hierba = null, hk = '';
  function denHierba(x, z) { if (Math.hypot(x, z) > 385) return 0; let d = enMancha(x, z, ARM) ? .62 : 1; if (Math.abs(z) < 300 && Math.abs(x - ARR(z)) < 6) d = 1.25; const c = camino(x, z, ARM), lomo = Math.abs(Math.abs(x) - ARM) < .8 ? .34 : .08; return d * (1 - c * (1 - lomo)) * (.35 + .95 * sst(.3, .62, vn(x / 3.1 + 40, z / 3.1))) }
  function celdaH(i, j) {
    const k = i * 10007 + j; let e = celdas.get(k); if (e) { celdas.delete(k); celdas.set(k, e); return e }
    const r = rng(501 + i * 7919 + j * 104729), n = Math.round(TC * TC * DH), a = [];
    for (let q = 0; q < n; q++) { const x = (i + r()) * TC, z = (j + r()) * TC, o = r(), p = r(), s = r(), u = r(); if (r() > denHierba(x, z)) continue; const sq = seco(x, z), pa = p < .16 + .3 * sq, t = pa ? [.78 + .2 * u, .8 + .16 * u, .78] : [(.82 + .4 * sq) * (.85 + .3 * u), (.84 + .1 * sq) * (.85 + .3 * u), .4 + .14 * u]; a.push([o, x, Hm(x, z) - .03, z, r() * 6.28, pa ? .42 + s * .3 : .42 + s * .34, pa ? .34 + s * .42 : .13 + s * s * .3, pa ? 3 : s < .5 ? 0 : 1, ...t]) }
    a.sort((p, q) => p[0] - q[0]); e = { n: a.length, P: new Float32Array(a.flatMap(v => v.slice(1, 5))), S: new Float32Array(a.flatMap(v => [v[5], v[6], v[7], v[0]])), C: new Float32Array(a.flatMap(v => v.slice(8, 11))) };
    celdas.set(k, e); if (celdas.size > 700) celdas.delete(celdas.keys().next().value); return e;
  }
  const matH = base({ map: atlas.hojas, roughness: .85 });
  matH.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, { uL: UL.hierba });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 iP,iS; attribute vec3 iC; uniform float uT; uniform vec3 uCam; uniform vec4 uL; varying vec4 vV; varying vec3 vT; varying vec2 vH;`)
      .replace('#include <begin_vertex>', `
 float di=distance(uCam.xz,iP.xz),k=(1.-smoothstep(uL.x*.72,uL.x*.98,di+iS.w*uL.x*.12))*clamp((mix(1.1,.4,smoothstep(uL.x*.2,uL.x*.5,di))*uL.y-iS.w)*12.,0.,1.);
 float ca=cos(iP.w),sa=sin(iP.w); vec3 p=position*vec3(iS.x,iS.y*k,iS.x); p=vec3(p.x*ca+p.z*sa,p.y,-p.x*sa+p.z*ca);
 float ra=.5+.5*sin(uT*.9-iP.x*.16-iP.z*.11),fl=position.y*iS.y; p.x+=(sin(uT*2.3+iP.x*.9+iP.z*.7)*.1+.16*ra)*fl; p.z+=cos(uT*1.9+iP.x*.6)*.09*fl;
 vec3 transformed=k<=0.?vec3(0.,-1e4,0.):p+iP.xyz; vH=vec2(uv.x+(iS.z>2.5?3.:2.),uv.y+(iS.z>.5&&iS.z<1.5?3.:2.))*.25; vV=vec4(mix(.3,1.,smoothstep(0.,.75,position.y)),0.,1.,di); vT=iC;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vV; varying vec3 vT; varying vec2 vH; float aoV,esHoja;' + GL_UTIL)
      .replace('#include <map_fragment>', ' vec4 tx=texture2D(map,vH); tx.a*=1.+.25*nivel(vH*2048.); diffuseColor*=tx; diffuseColor.rgb*=vT*mix(.6,1.,vV.x); aoV=vV.x; esHoja=1.;')
      .replace('#include <alphatest_fragment>', GL_ALFA(a2c)).replace('#include <normal_fragment_begin>', sinVolteo(THREE))
      .replace('#include <lights_fragment_begin>', conTraslucidez(THREE, 'vec3(1.2,1.2,.6)*.6'))
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.indirectDiffuse*=mix(.5,1.,aoV); reflectedLight.directSpecular*=.2; reflectedLight.indirectSpecular*=.15;').replace('#include <opaque_fragment>', SALIDA);
  };
  matH.customProgramCacheKey = () => 'veg-hierba' + a2c;
  const ATRH = [['iP', 4], ['iS', 4], ['iC', 3]];
  function crearHierba() {
    if (hierba) { grupo.remove(hierba); hierba.geometry.dispose() } hk = '';
    const g = new THREE.InstancedBufferGeometry(), P = [], N = [], V = [], I = []; for (let c = 0; c < 3; c++) { const a = c * Math.PI * 2 / 3 + .2, ca = Math.cos(a), sa = Math.sin(a), b = P.length / 3; for (let i = 0; i < 2; i++) for (const s of [-.5, .5]) { const of = .06 + i * .34; const e = s * (i ? 1 : .6); P.push(ca * e - sa * of, i, sa * e + ca * of); N.push(-sa * .18, 1, ca * .18); V.push(.02 + (s + .5) * .96, 1 - i * .96) } I.push(b, b + 1, b + 2, b + 2, b + 1, b + 3) }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(V, 2)); g.setIndex(I);
    const cap = Math.ceil(Math.PI * (Q.hierba + TC) ** 2 * DH); for (const [n, k] of ATRH) { const t = new THREE.InstancedBufferAttribute(new Float32Array(cap * k), k); t.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, t) }
    g.instanceCount = 0; hierba = new THREE.Mesh(g, matH); hierba.frustumCulled = false; hierba.receiveShadow = true; hierba.name = 'hierba'; hierba.userData.cap = cap; grupo.add(hierba);
  }
  function llenarHierba(px, pz) {
    const ci = Math.floor(px / TC), cj = Math.floor(pz / TC), k = ci + ',' + cj; if (k === hk) return; hk = k; const g = hierba.geometry, a = g.attributes, R = Math.ceil(Q.hierba / TC), dens = Q.dens / DH; let n = 0;
    for (let q = 0; q <= R; q++) for (let dj = -q; dj <= q; dj++) for (let di = -q; di <= q; di++) {
      if (Math.max(Math.abs(di), Math.abs(dj)) !== q) continue; const D = Math.hypot(di, dj) * TC; if (D > Q.hierba + TC * .7) continue;
      const e = celdaH(ci + di, cj + dj), m = Math.min(Math.ceil(e.n * Math.min(1, 1.12 * dens * (D - TC * 1.5 > Q.hierba * .5 ? .42 : 1))), hierba.userData.cap - n); if (m <= 0) continue;
      a.iP.array.set(e.P.subarray(0, m * 4), n * 4); a.iS.array.set(e.S.subarray(0, m * 4), n * 4); a.iC.array.set(e.C.subarray(0, m * 3), n * 3); n += m;
    }
    g.instanceCount = n; for (const [q, w] of ATRH) { const t = a[q]; t.clearUpdateRanges(); t.addUpdateRange(0, n * w); t.needsUpdate = true }
  }

  // ---------- reparto por distancia ----------
  const fr = new THREE.Frustum(), pm = new THREE.Matrix4(), cam2 = new THREE.PerspectiveCamera(), p0 = new THREE.Vector3(1e9, 0, 0), q0 = new THREE.Quaternion(), p1 = new THREE.Vector3(), q1 = new THREE.Quaternion(), e1 = new THREE.Vector3(), sp = new THREE.Sphere(); let z0 = 0, sucio = true;
  const listas = [[], []], porD = (a, b) => a[0] - b[0], bolsa = [];
  function repartir() {
    fr.setFromProjectionMatrix(pm.multiplyMatrices(cam2.projectionMatrix, cam2.matrixWorldInverse)); const z = U.uZoom.value; let nb = 0;
    for (const e of ESP) {
      const L = UL[e.tipo].value, d1 = L.y / z, d2 = L.z / z, X = e.X; listas[0].length = listas[1].length = 0;
      for (let i = 0; i < e.n; i++) {
        const k = i * 4, dx = X[k] - p1.x, dz = X[k + 2] - p1.z, h = dx * dx + dz * dz; if (h > d2 * d2) continue; const oy = e.MT[i * 16 + 13] - p1.y, d = Math.sqrt(h + oy * oy); if (d > d2) continue;
        if (h > 100) { sp.center.set(X[k], X[k + 1], X[k + 2]); sp.radius = X[k + 3] + (h < 2500 ? 7 : 1.5); if (!fr.intersectsSphere(sp)) continue }
        const t = bolsa[nb] || (bolsa[nb] = [0, 0]); nb++; t[0] = d; t[1] = i; listas[d < d1 ? 0 : 1].push(t);
      }
      listas[0].sort(porD); const tope = e.mesh[0].instanceMatrix.count; while (listas[0].length > tope) listas[1].push(listas[0].pop()); listas[1].sort(porD);
      for (let c = 0; c < 2; c++) {
        const l = listas[c], m = e.mesh[c], n = l.length, a = m.instanceMatrix.array, b = m.instanceColor.array; let ns = 0;
        for (let i = 0; i < n; i++) { const s = l[i][1] * 16, o = i * 16, s3 = l[i][1] * 3, o3 = i * 3; for (let j = 0; j < 16; j++) a[o + j] = e.MT[s + j]; b[o3] = e.CO[s3]; b[o3 + 1] = e.CO[s3 + 1]; b[o3 + 2] = e.CO[s3 + 2]; if (l[i][0] < Q.rSombra) ns = i + 1 }
        m.count = n; m.visible = n > 0; m.userData.sombra = ns; m.castShadow = ns > 0 && (e.tipo === 'arbol' || (Q.sombraMata && !c));
        if (n) for (const [t, w] of [[m.instanceMatrix, 16], [m.instanceColor, 3]]) { t.clearUpdateRanges(); t.addUpdateRange(0, n * w); t.needsUpdate = true }
      }
    }
  }
  function actualizar(dt, t, camara) { // también vale actualizar(t, camara)
    if (t && t.isCamera) { camara = t; t = dt }
   
    U.uT.value = t; camara.updateWorldMatrix(true, false); camara.matrixWorld.decompose(p1, q1, e1); U.uCam.value.copy(p1); const fov = camara.fov || 70, zo = Math.min(1.25, Math.tan(fov * Math.PI / 360) / Math.tan(35 * Math.PI / 180)); U.uZoom.value = zo;
    if (sucio || p1.distanceToSquared(p0) > 1 || q1.angleTo(q0) > .07 || Math.abs(zo - z0) > .02) {
      sucio = false; p0.copy(p1); q0.copy(q1); z0 = zo; cam2.fov = Math.min(150, fov + 12); cam2.aspect = (camara.aspect || 1.7) * 1.08; cam2.near = .05; cam2.far = 900; cam2.updateProjectionMatrix(); cam2.matrixWorld.copy(camara.matrixWorld); cam2.matrixWorldInverse.copy(cam2.matrixWorld).invert(); repartir();
    }
    llenarHierba(p1.x, p1.z);
  }
  function ponerCalidad(n) { n = NIVEL(n); if (hierba && n === nivelQ) return n; nivelQ = n; Q = CALIDAD[n]; UL.arbol.value.fromArray(Q.arbol); UL.mata.value.fromArray(Q.mata); UL.hierba.value.set(Q.hierba, Q.dens / DH, 0, 0); MAT.arbol.uFijo.value = MAT.mata.uFijo.value = Q.sombraF; crearHierba(); sucio = true; return n }
  ponerCalidad(nivelQ);
  return { grupo, actualizar, calidad: ponerCalidad, mascara, cuenta, atlas, liberar() { scene.remove(grupo); hierba.geometry.dispose(); for (const e of ESP) for (const m of e.mesh) m.dispose(); for (const d of desechar) d.dispose(); celdas.clear() } };
}

// ================= suelo =================
const CAPAS = ['tierra', 'hojarasca', 'pasto', 'roca'];
export function crearMaterialSuelo(THREE, { texturas = new URL('./assets/texturas/', import.meta.url).href, renderer, ARM = 165 } = {}) {
  const aniso = renderer ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 4;
  const arr = (D, w, srgb) => { const t = new THREE.DataArrayTexture(D, w, w, 4); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; return t };
  // respaldo propio, por si no llegan las fotos
  const w = 256, A = new Uint8Array(w * w * 16), B = new Uint8Array(w * w * 16);
  const pv = (x, y, P, s) => { const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi, m = q => q % P, f = (i, j) => hsh(m(i) + s * 997, m(j)), a = f(xi, yi), b = f(xi + 1, yi), c = f(xi, yi + 1), d = f(xi + 1, yi + 1), p = u * u * (3 - 2 * u), q = v * v * (3 - 2 * v); return a + (b - a) * p + (c - a) * q + (a - b - c + d) * p * q };
  const PAL = [[[96, 78, 56], [142, 120, 90]], [[62, 44, 28], [134, 94, 58]], [[70, 72, 34], [134, 124, 72]], [[92, 88, 80], [166, 158, 144]]];
  for (let L = 0; L < 4; L++) {
    const h = new Float32Array(w * w); for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) h[j * w + i] = pv(i / 32, j / 32, 8, L) * .35 + pv(i / 8, j / 8, 32, L + 9) * .3 + pv(i / 2, j / 2, 128, L + 19) * .35;
    for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { const k = (L * w * w + j * w + i) * 4, v = h[j * w + i]; for (let c = 0; c < 3; c++) A[k + c] = PAL[L][0][c] + (PAL[L][1][c] - PAL[L][0][c]) * v; A[k + 3] = 225; const dx = h[j * w + (i + 1) % w] - h[j * w + (i + w - 1) % w], dy = h[((j + 1) % w) * w + i] - h[((j + w - 1) % w) * w + i]; B[k] = lim(128 - dx * 160, 0, 255); B[k + 1] = lim(128 + dy * 160, 0, 255); B[k + 2] = 235; B[k + 3] = 255 }
  }
  const uC = { value: arr(A, w, true) }, uNo = { value: arr(B, w, false) };
  // mapa de zonas: hojarasca, sequedad, caminos, vaguada
  const ZN = 512, Z = new Uint8Array(ZN * ZN * 4); for (let j = 0; j < ZN; j++) for (let i = 0; i < ZN; i++) { const x = (i + .5) / ZN * LADO - LADO / 2, z = (j + .5) / ZN * LADO - LADO / 2, k = (j * ZN + i) * 4; Z[k] = 255 * (1 - sst(-8, 10, Math.max(Math.abs(x) - ARM + 12, Math.abs(z) - 300))); Z[k + 1] = 255 * seco(x, z); Z[k + 2] = 255 * camino(x, z, ARM); Z[k + 3] = 255 * (Math.abs(z) < 305 ? 1 - sst(2, 10, Math.abs(x - ARR(z))) : 0) }
  const zona = new THREE.DataTexture(Z, ZN, ZN, THREE.RGBAFormat); zona.minFilter = zona.magFilter = THREE.LinearFilter; zona.needsUpdate = true;
  const vacia = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); vacia.needsUpdate = true; const uM = { value: vacia };
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uC, uNo, uZ: { value: zona }, uM });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPM,vNM;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vPM=(modelMatrix*vec4(position,1.)).xyz; vNM=normalize(mat3(modelMatrix)*normal);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform highp sampler2DArray uC,uNo; uniform sampler2D uZ,uM; varying vec3 vPM,vNM; float rugo,aoS; vec3 nS;
float hh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float rv(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1.,0.)),f.x),mix(hh(i+vec2(0.,1.)),hh(i+1.),f.x),f.y);}
const mat2 RO=mat2(.819,.574,-.574,.819); const vec3 LU=vec3(.35,.5,.15);
void capa(float l,vec2 p,float mz,float lej,out vec4 c,out vec3 n){ float e=l<.5?2.3:l<1.5?2.3:l<2.5?3.6:4.2; vec2 a=p/e,b=RO*p/(e*2.37)+.37;
 vec4 ca=texture(uC,vec3(a,l)),cb=texture(uC,vec3(b,l)); vec3 na=texture(uNo,vec3(a,l)).xyz*2.-1.,nb=texture(uNo,vec3(b,l)).xyz*2.-1.; nb.xy=vec2(nb.x*RO[0][0]-nb.y*RO[0][1],nb.x*RO[0][1]+nb.y*RO[0][0]);
 float k=mix(mz,.6,lej*.6); c=mix(ca,cb,k); n=mix(na,nb,k); vec4 md=textureLod(uC,vec3(.5,.5,l),9.); c=mix(c,md,l<.5?mix(.5,.85,lej):lej*.75); if(l<.5)n.xy*=.55; }
vec3 tono(float l,vec3 c,vec4 zo){ float y=dot(c,LU); if(l<.5)return c*mix(vec3(1.06,.88,.7),vec3(1.25,.86,.62),zo.b*.6); if(l<1.5)return mix(c,vec3(y),.25)*vec3(.74,.66,.6);
 if(l<2.5)return mix(mix(c,vec3(y),.45)*vec3(.86,1.,.95),y*vec3(1.6,1.38,.86),zo.g*.6)*1.18; return c*vec3(.58,.56,.53); }`)
      .replace('#include <map_fragment>', `
 vec2 P=vPM.xz,zu=(P+${F(LADO / 2)})/${F(LADO)}; vec4 zo=texture2D(uZ,zu); float um=texture2D(uM,zu).r,dis=length(vViewPosition),lej=smoothstep(15.,90.,dis);
 float g1=rv(P*.11),g2=rv(P*.43+7.),g3=rv(P*1.9+3.),pen=1.-clamp(vNM.y,0.,1.);
 vec4 W; W.x=clamp(zo.b*1.5-.25+(g3-.5)*.6*step(.02,zo.b),0.,1.)*mix(.75,1.6,smoothstep(.3,.6,g2*.6+g3*.4))+smoothstep(.56,.8,g1*.6+g2*.4)*.75;
 W.y=zo.r*(.5+.5*g2)+um*1.1*(1.-zo.b)+zo.a*.3; W.z=(1.-zo.r*.55)*(.45+.75*smoothstep(.25,.65,g1*.5+g2*.5))*(1.-.6*clamp(W.x,0.,1.)); W.w=smoothstep(.07,.2,pen+(g2-.5)*.09)*1.1+smoothstep(.83,.92,g2*.55+g1*.45)*(1.-zo.b);
 float i0=0.,i1=1.,a0=-1.,a1=-1.,a2=-1.; for(int i=0;i<4;i++){float v=W[i]; if(v>a0){a2=a1;a1=a0;i1=i0;a0=v;i0=float(i);}else if(v>a1){a2=a1;a1=v;i1=float(i);}else if(v>a2)a2=v;}
 float mz=smoothstep(.3,.7,rv(P*.27+19.)); vec4 c0,c1; vec3 n0,n1; capa(i0,P,mz,lej,c0,n0); capa(i1,P,mz,lej,c1,n1);
 float h0=sqrt(dot(c0.rgb,LU)),h1=sqrt(dot(c1.rgb,LU)),b0=a0-a2+.001,b1=max(a1-a2,0.),t=b1/(b0+b1); t=smoothstep(.38,.62,t+(h1-h0)*.55*(1.-abs(2.*t-1.)))*step(1e-4,b1);
 vec4 cs=mix(vec4(tono(i0,c0.rgb,zo),c0.a),vec4(tono(i1,c1.rgb,zo),c1.a),t); nS=mix(n0,n1,t);
 float fino=1.-smoothstep(3.,11.,dis); {vec3 uf=vec3(P*1.37,t>.5?i1:i0); vec4 f=texture(uC,uf); vec3 fn=texture(uNo,uf).xyz*2.-1.; cs.rgb*=mix(1.,.55+sqrt(dot(f.rgb,LU))*1.15,fino*.55); nS.xy+=fn.xy*.55*fino;}
 cs.rgb*=(.78+.44*rv(P*.035+5.))*(.9+.2*g2); aoS=1.-.5*um; cs.rgb*=mix(1.,.72,um)*mix(vec3(1.),vec3(.72,.78,.66),zo.a*.6);
 diffuseColor.rgb*=cs.rgb; rugo=clamp(cs.a*.35+.65,.6,1.);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rugo;')
      .replace('#include <normal_fragment_maps>', ' {vec3 nm=normalize(vNM); nm=normalize(nm+vec3(nS.x,0.,-nS.y)*mix(1.1,.35,lej)); normal=normalize((viewMatrix*vec4(nm,0.)).xyz);}')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.indirectDiffuse*=aoS; reflectedLight.indirectSpecular*=.3*aoS; reflectedLight.directSpecular*=.35;');
  };
  m.customProgramCacheKey = () => 'veg-suelo';
  m.userData.ponerMascara = t => { uM.value = t };
  // admite una carpeta, {tierra:{color,normal,rough}} o {tierra_color:...} con URL, imagen o textura de three
  const ref = (n, k) => { if (typeof texturas === 'string') return texturas.replace(/\/?$/, '/') + n + '_' + k + '.jpg'; const o = texturas || {}, g = o[n]; return (g && (g[k] || (k === 'color' && g.map))) || o[n + '_' + k] || null };
  const img = v => new Promise((ok, no) => {
    if (!v) return no(new Error('sin textura'));
    if (v.isTexture) { let n = 0; const f = () => v.image && v.image.width ? ok(v.image) : ++n > 100 ? no(new Error('textura sin cargar')) : setTimeout(f, 100); return f() }
    if (typeof v !== 'string') return ok(v); const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('no carga ' + v)); i.src = v;
  });
  m.userData.listo = (async () => {
    try {
      const T = 1024, I = await Promise.all(CAPAS.flatMap(n => ['color', 'normal', 'rough'].map(k => img(ref(n, k)).catch(e => { if (k === 'rough') return null; throw e })))), c = document.createElement('canvas'); c.width = c.height = T;
      const x = c.getContext('2d', { willReadFrequently: true }), leer = i => { x.drawImage(i, 0, 0, T, T); return x.getImageData(0, 0, T, T).data }, C = new Uint8Array(T * T * 16), N = new Uint8Array(T * T * 16);
      for (let l = 0; l < 4; l++) { const o = l * T * T * 4, R = I[l * 3 + 2] && leer(I[l * 3 + 2]); C.set(leer(I[l * 3]), o); N.set(leer(I[l * 3 + 1]), o); for (let i = 0; i < T * T; i++) C[o + i * 4 + 3] = R ? R[i * 4] : 230 }
      const a = uC.value, b = uNo.value; uC.value = arr(C, T, true); uNo.value = arr(N, T, false); a.dispose(); b.dispose(); return true;
    } catch (e) { console.warn('Suelo: uso el respaldo propio (' + e.message + ')'); return false }
  })();
  m.addEventListener('dispose', () => { uC.value.dispose(); uNo.value.dispose(); zona.dispose(); vacia.dispose() });
  return ultimoSuelo = m;
}

// Puente con index.html (contrato de proyectos/monteria/NOTAS.md)
if (typeof window !== 'undefined') window.MonteriaVegetacion = { crearVegetacion: c => crearVegetacion(c.THREE, c), crearMaterialSuelo: async c => { const m = crearMaterialSuelo(c.THREE, { renderer: c.renderer, ARM: c.ARM }); await m.userData.listo; return m } };
