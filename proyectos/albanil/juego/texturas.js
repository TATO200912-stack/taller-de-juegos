// Texturas hechas por código (sin archivos): color, relieve y rugosidad, todas repetibles.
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
  // las piezas van en gris claro: el color lo pone cada pieza
  granito() { const a = ruido(8, 5, 1), g = grano(2), b = ruido(64, 2, 3); return saca(i => { const m = g[i] > .93 ? .55 : g[i] < .08 ? 1.18 : 1, v = (175 + a[i] * 70 + (b[i] - .5) * 60) * m; return [v, v, v]; }, a.map((v, i) => v + b[i] * .5 + g[i] * .06), 5, i => .72 + b[i] * .25, 3); },
  arcilla() { const a = ruido(6, 5, 11), b = ruido(90, 2, 12), g = grano(13); return saca(i => { const p = b[i] > .72 ? .7 : 1, v = (185 + a[i] * 65 + g[i] * 18) * p; return [v, v * .98, v * .96]; }, a.map((v, i) => v * .6 - (b[i] > .7 ? (b[i] - .7) * 4 : 0) + g[i] * .05), 6, i => .85 + g[i] * .12, 3.5); },
  barro() { const a = ruido(4, 5, 21), b = ruido(40, 3, 22), g = grano(23); return saca(i => { const v = 170 + a[i] * 85 + (b[i] - .5) * 30 + g[i] * 8; return [v, v * .985, v * .96]; }, a.map((v, i) => v + b[i] * .25), 3, i => .55 + b[i] * .3, 1.4); },
  piedra() { const a = ruido(5, 5, 31), g = grano(33); return saca(i => { const v = 215 + a[i] * 32 + g[i] * 8; return [v, v, v]; }, a, 1.4, i => .42 + a[i] * .2, 1.6); },
  esmalte() { const a = ruido(5, 3, 41); return saca(i => { const v = 232 + a[i] * 23; return [v, v, v]; }, a, 1.6, i => .1 + a[i] * .1, 2); },
  arena() { const a = ruido(10, 5, 51), g = grano(52), c = hex('#c9ab74'), d = hex('#e6cf9c'); return saca(i => mez(c, d, cl(a[i] * .8 + g[i] * .35)), a.map((v, i) => v * 1.2 + g[i] * .22), 6, () => .97, 1); },
  cola() { const a = ruido(8, 4, 61), c = hex('#9b9b98'), d = hex('#c3c2bc'), h = a.map((v, i) => { const y = Math.floor(i / N), x = i % N; return Math.sin((x + (v - .5) * 34) / N * Math.PI * 2 * 14) * .5 + v * .3; }); return saca(i => mez(c, d, cl(h[i] * .5 + .5)), h, 7, () => .9, 2.2); },
  mortero() { const a = ruido(20, 4, 71), g = grano(72), c = hex('#8f8b82'), d = hex('#b8b3a6'); return saca(i => mez(c, d, cl(a[i] + (g[i] - .5) * .4)), a.map((v, i) => v + g[i] * .2), 6, () => .95, 3); },
  tierra() { const a = ruido(6, 6, 81), g = grano(82), c = hex('#54402d'), d = hex('#8a6b4a'); return saca(i => mez(c, d, cl(a[i] * 1.2 - .1 + (g[i] - .5) * .25)), a.map((v, i) => v * 1.5 + g[i] * .15), 7, () => .98, 1); },
  hierba() { const a = ruido(5, 6, 91), b = ruido(120, 2, 92), g = grano(93), c = hex('#4b5f2a'), d = hex('#8b9446'), e = hex('#a08f58'); return saca(i => mez(mez(c, d, cl(b[i] * 1.3 - .1 + (g[i] - .5) * .3)), e, cl(a[i] * 2.6 - 1.35)), b.map((v, i) => v + g[i] * .3), 5, () => .95, 1); },
  cal() { const a = ruido(4, 5, 101), b = ruido(48, 3, 102); return saca(i => { const v = 222 + a[i] * 26 + (b[i] - .5) * 14; return [v, v * .99, v * .965]; }, b.map((v, i) => v + a[i] * .4), 2.6, () => .93, 1); },
  acero() { const a = ruido(20, 4, 141); return saca(i => { const v = 150 + a[i] * 90; return [v, v * .9, v * .82]; }, a, 2, () => .7, 3); },
  madera() { const a = ruido(4, 4, 111), h = new Float32Array(N * N); for (let i = 0; i < h.length; i++) { const y = Math.floor(i / N), x = i % N, t = y / N * 6; h[i] = (Math.sin((x / N * 8 + a[i] * 2.2) * Math.PI * 2) * .25 + a[(y * 7 % N) * N + x] * .5) - (t % 1 < .03 ? 1 : 0); } return saca(i => mez([92, 62, 38], [168, 124, 80], cl(h[i] + .35)), h, 3, () => .8, 1); },
  teja() { const a = ruido(12, 4, 121), h = new Float32Array(N * N), s = new Float32Array(N * N); for (let i = 0; i < h.length; i++) { const y = Math.floor(i / N), x = i % N, u = x / N * 8, v = y / N * 6; h[i] = Math.abs(Math.sin(u * Math.PI)) * 1.4 + (v % 1) * .7; s[i] = Math.sin(Math.floor(u) * 12.9 + Math.floor(v) * 78.2) * .5 + .5; } return saca(i => mez(mez([128, 62, 40], [196, 116, 76], s[i]), [96, 84, 62], cl(a[i] * 1.6 - .8)).map(v => v * (.55 + Math.min(1, h[i]) * .45)), h, 14, () => .9, 1); },
  losa() { const a = ruido(6, 5, 131), g = grano(132), h = new Float32Array(N * N), s = new Float32Array(N * N); for (let i = 0; i < h.length; i++) { const y = Math.floor(i / N), x = i % N, f = Math.floor(y / 64), u = (x + (f % 2) * 64) % N, dx = Math.min(u % 128, 128 - u % 128), dy = Math.min(y % 64, 64 - y % 64), e = Math.min(dx, dy) + a[i] * 3; h[i] = cl((e - 1.5) / 4) * 1.2 + a[i] * .5 + g[i] * .05; s[i] = Math.sin(Math.floor(u / 128) * 12.9 + f * 37.7) * .5 + .5; } return saca(i => { const t = cl(h[i] - .2), v = 120 + s[i] * 34 + a[i] * 44 + (g[i] - .5) * 26; return mez([92, 82, 66], [v * 1.02, v * .98, v * .91], t); }, h, 7, i => .95 - a[i] * .2, 1); }
};
export function tex(n) { return cache[n] || (cache[n] = H[n]()); }
export function mat(n, op = {}, rep) {
  const t = tex(n), o = { ...t }; if (rep) for (const k in o) { o[k] = o[k].clone(); o[k].repeat.set(rep[0], rep[1]); o[k].needsUpdate = true; }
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
