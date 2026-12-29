// Materiales: fotografías libres de ambientCG y dos dibujados por código.
import * as THREE from 'three';
const N = 512, cache = {};
function ruido(per, oct, sem) { // valor suave repetible, 0..1
  const o = new Float32Array(N * N); let amp = 1, tot = 0;
  for (let k = 0; k < oct; k++, per *= 2, amp *= .5) {
    const g = new Float32Array(per * per); let s = sem * 991 + k * 77 + 1; for (let i = 0; i < g.length; i++) { s = (s * 48271) % 2147483647; g[i] = s / 2147483647; }
    tot += amp; const X0 = new Int32Array(N), X1 = new Int32Array(N), T = new Float32Array(N);
    for (let i = 0; i < N; i++) { const f = i * per / N, a = Math.floor(f), t = f - a; X0[i] = a % per; X1[i] = (a + 1) % per; T[i] = t * t * (3 - 2 * t); }
    for (let y = 0; y < N; y++) { const a = X0[y] * per, b = X1[y] * per, ty = T[y]; for (let x = 0; x < N; x++) { const p = g[a + X0[x]], q = g[a + X1[x]], r = g[b + X0[x]], u = g[b + X1[x]], tx = T[x], m = p + (q - p) * tx; o[y * N + x] += amp * (m + (r + (u - r) * tx - m) * ty); } }
  }
  for (let i = 0; i < o.length; i++) o[i] /= tot; return o;
}
const hex = h => { const c = parseInt(h.slice(1), 16); return [c >> 16, c >> 8 & 255, c & 255]; };
function saca(px, h, fuerza, rug, rep) {
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'); return [c, x, x.createImageData(N, N)]; };
  const [c1, x1, d1] = mk(), [c2, x2, d2] = mk(), [c3, x3, d3] = mk();
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
    const j = i * 4, [r, g, b] = px(i, x, y); d1.data[j] = r; d1.data[j + 1] = g; d1.data[j + 2] = b; d1.data[j + 3] = 255;
    const dx = (h[y * N + (x + 1) % N] - h[y * N + (x + N - 1) % N]) * fuerza, dy = (h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x]) * fuerza, l = 1 / Math.hypot(dx, dy, 1);
    d2.data[j] = (-dx * l * .5 + .5) * 255; d2.data[j + 1] = (dy * l * .5 + .5) * 255; d2.data[j + 2] = (l * .5 + .5) * 255; d2.data[j + 3] = 255;
    const q = Math.max(0, Math.min(1, rug(i))) * 255; d3.data[j] = d3.data[j + 1] = d3.data[j + 2] = q; d3.data[j + 3] = 255;
  }
  x1.putImageData(d1, 0, 0); x2.putImageData(d2, 0, 0); x3.putImageData(d3, 0, 0);
  const t = (c, srgb) => { const k = new THREE.CanvasTexture(c); k.wrapS = k.wrapT = THREE.RepeatWrapping; k.repeat.set(rep, rep); k.anisotropy = 8; if (srgb) k.colorSpace = THREE.SRGBColorSpace; return k; };
  return { map: t(c1, true), normalMap: t(c2), roughnessMap: t(c3) };
}
const grano = sem => { const g = new Float32Array(N * N); let s = sem * 131 + 7; for (let i = 0; i < g.length; i++) { s = (s * 48271) % 2147483647; g[i] = s / 2147483647; } return g; };
const mez = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const H = {
  cola() { const a = ruido(8, 4, 61), c = hex('#9b9b98'), d = hex('#c3c2bc'), h = a.map((v, i) => { const y = Math.floor(i / N), x = i % N; return Math.sin((x + (v - .5) * 34) / N * Math.PI * 2 * 14) * .5 + v * .3; }); return saca(i => mez(c, d, cl(h[i] * .5 + .5)), h, 7, () => .9, 2.2); },
  acero() { const a = ruido(20, 4, 141); return saca(i => { const v = 150 + a[i] * 90; return [v, v * .9, v * .82]; }, a, 2, () => .7, 3); }
};
// materiales fotografiados (ambientCG, CC0); METRO: cuántas veces se repite por metro
// lo mate no brilla de refilón (si no, la tierra lejana parece agua)
THREE.ShaderChunk.lights_physical_fragment += '\nmaterial.specularF90 *= mix(1.,.2,smoothstep(.55,.9,material.roughness));\n';
const FOTO = ['losa', 'granito', 'arcilla', 'barro', 'piedra', 'esmalte', 'arena', 'mortero', 'liso', 'tierra', 'hierba', 'cal', 'madera', 'puerta', 'teja', 'grava', 'corteza', 'sillar', 'adobe'], METRO = { granito: 2.2, arcilla: 2, barro: 1.1, piedra: .9, esmalte: 1.6, arena: .8, mortero: 1, liso: .9 };
export async function precarga(avisa) { const L = new THREE.TextureLoader(); let n = 0; await Promise.all(FOTO.map(async k => { const [c, d, r] = await Promise.all(['c', 'n', 'r'].map(q => L.loadAsync(`tex/${k}_${q}.webp`))); c.colorSpace = THREE.SRGBColorSpace; for (const t of [c, d, r]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.repeat.setScalar(METRO[k] || 1); } cache[k] = { map: c, normalMap: d, roughnessMap: r, aoMap: r }; avisa?.(++n / FOTO.length); })); }
export let RAMA = null;
export async function precargaRama() { RAMA = await new THREE.TextureLoader().loadAsync('tex/rama.webp'); RAMA.colorSpace = THREE.SRGBColorSpace; RAMA.anisotropy = 8; }
export function tex(n) { return cache[n] || (cache[n] = H[n]()); }
export function mat(n, op = {}, rep) {
  const t = tex(n), o = { ...t }; if (o.aoMap) { op = { roughness: 1, ...op }; } if (rep) for (const k in o) { o[k] = o[k].clone(); o[k].repeat.set(rep[0], rep[1]); o[k].needsUpdate = true; }
  return new THREE.MeshStandardMaterial({ ...o, ...op });
}
// caja con cantos redondeados y textura en metros
export function caja(w, h, d, r) {
  const g = new THREE.BoxGeometry(1, 1, 1, 6, 6, 6), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, S = [w / 2, h / 2, d / 2], v = [0, 0, 0], o = [0, 0, 0];
  for (let i = 0; i < p.count; i++) {
    const cara = [n.getX(i), n.getY(i), n.getZ(i)]; let L = 0;
    for (let k = 0; k < 3; k++) { const c = [p.getX(i), p.getY(i), p.getZ(i)][k], s = Math.sign(c), a = Math.round(Math.abs(c) * 6), q = a === 3 ? S[k] : a === 2 ? S[k] - r * .4 : a === 1 ? S[k] - r : 0; v[k] = s * q; const e = Math.max(-(S[k] - r), Math.min(S[k] - r, v[k])); o[k] = v[k] - e; v[k] = e; L += o[k] * o[k]; }
    L = Math.sqrt(L) || 1; const x = v[0] + o[0] / L * r, y = v[1] + o[1] / L * r, z = v[2] + o[2] / L * r; p.setXYZ(i, x, y, z); n.setXYZ(i, o[0] / L, o[1] / L, o[2] / L);
    Math.abs(cara[0]) > .5 ? uv.setXY(i, z, y) : Math.abs(cara[1]) > .5 ? uv.setXY(i, x, z) : uv.setXY(i, x, y);
  }
  g.computeBoundingSphere(); return g;
}
