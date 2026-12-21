// Utilidades de geometría: pintar piezas de un color, juntarlas en una sola malla y materiales comunes.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Da color de vértice a una geometría entera. */
export function pinta(g, c) {
  const col = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
/** Junta piezas pintadas en una sola geometría. */
export function junta(...L) {
  L = L.flat().filter(Boolean).map((g) => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k); if (!g.attributes.color) pinta(g, 0xffffff); return g; });
  return mergeGeometries(L, false);
}
export const caja = (w, h, d, c, x = 0, y = 0, z = 0) => pinta(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);
export const cil = (r1, r2, h, c, x = 0, y = 0, z = 0, s = 16) => pinta(new THREE.CylinderGeometry(r1, r2, h, s).translate(x, y, z), c);
export const esf = (r, c, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, s = 16) => pinta(new THREE.SphereGeometry(r, s, Math.max(6, s * .7 | 0)).scale(sx, sy, sz).translate(x, y, z), c);
export const cap = (r, h, c, x = 0, y = 0, z = 0) => pinta(new THREE.CapsuleGeometry(r, h, 5, 14).translate(x, y, z), c);
export const torno = (pts, c, s = 24) => pinta(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), s), c);

/** Material de vértices de color, con brillo opcional. */
export const MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72, metalness: .05 });
export const MAT_BRILLO = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .25, metalness: .35 });
export const malla = (g, m = MAT, sombra = true) => { const o = new THREE.Mesh(g, m); o.castShadow = sombra; o.receiveShadow = true; return o; };
/** Material de neón: brilla solo, y el bloom lo hace resplandecer. */
export const neon = (c, k = 4) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: false });

/** Texto o dibujo en una textura de canvas. */
export function textura(w, h, dibuja) { const c = document.createElement('canvas'); c.width = w; c.height = h; dibuja(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
/** Un letrero de neón: texto que brilla, para la fachada. */
export function letrero(txt, color, { alto = 1, fuente = '900 150px "Fredoka", system-ui', borde = null } = {}) {
  const tmp = document.createElement('canvas').getContext('2d'); tmp.font = fuente; const w = Math.ceil(tmp.measureText(txt).width + 120), h = 220;
  const t = textura(w, h, (g) => { g.font = fuente; g.textAlign = 'center'; g.textBaseline = 'middle'; if (borde) { g.strokeStyle = borde; g.lineWidth = 10; g.strokeText(txt, w / 2, h / 2); } g.shadowColor = color; g.shadowBlur = 30; g.fillStyle = color; g.fillText(txt, w / 2, h / 2); g.shadowBlur = 0; g.fillStyle = '#fff'; g.globalAlpha = .55; g.fillText(txt, w / 2, h / 2); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(alto * w / h, alto), new THREE.MeshBasicMaterial({ map: t, transparent: true, color: new THREE.Color(1.5, 1.5, 1.5), toneMapped: false, depthWrite: false }));
  return m;
}
export const azar = (L) => L[Math.random() * L.length | 0];
export const entre = (a, b) => a + Math.random() * (b - a);
export const euros = (v) => (Math.round(v) >= 1e6 ? (v / 1e6).toFixed(2) + ' M' : Math.round(v).toLocaleString('es-ES')) + ' €';
export const $ = (id) => document.getElementById(id);
