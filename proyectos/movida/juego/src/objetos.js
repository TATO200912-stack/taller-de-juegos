// Lo que se compra y se revende: catálogo, estado (sucio, roto, falso), valor de mercado y modelos 3D.
import { ico } from './iconos.js';
import * as THREE from 'three';
import { pinta, junta, caja, cil, esf, cap, torno, MAT, MAT_BRILLO, azar, entre } from './base.js';

/** Catálogo. v: valor medio como nuevo; lujo: puede ser falso (o una joya). */
export const CATALOGO = [
  { id: 'movil', n: 'Móvil', i: '', v: 140, var: ['Móvil viejo', 'Móvil plegable', 'Móvil gama alta'], m: [1, 2.4, 4.2] },
  { id: 'cascos', n: 'Cascos', i: '', v: 60, var: ['Cascos', 'Cascos inalámbricos', 'Cascos de estudio'], m: [1, 2, 3.4] },
  { id: 'zapas', n: 'Zapatillas', i: '', v: 80, var: ['Zapatillas', 'Zapatillas retro', 'Zapatillas edición limitada'], m: [1, 1.8, 6], lujo: 1 },
  { id: 'consola', n: 'Consola', i: '', v: 220, var: ['Consola portátil', 'Consola', 'Consola retro de colección'], m: [.7, 1, 2.6] },
  { id: 'reloj', n: 'Reloj', i: '', v: 90, var: ['Reloj', 'Reloj inteligente', 'Reloj de oro'], m: [1, 2.2, 12], lujo: 1 },
  { id: 'gafas', n: 'Gafas de sol', i: '', v: 45, var: ['Gafas de sol', 'Gafas de marca', 'Gafas de diseñador'], m: [1, 2.5, 5], lujo: 1 },
  { id: 'camara', n: 'Cámara', i: '', v: 240, var: ['Cámara compacta', 'Cámara réflex', 'Cámara de carrete antigua'], m: [.5, 1, 1.8] },
  { id: 'guitarra', n: 'Guitarra', i: '', v: 170, var: ['Guitarra española', 'Guitarra eléctrica', 'Guitarra firmada'], m: [.7, 1.3, 7], lujo: 1 },
  { id: 'portatil', n: 'Portátil', i: '', v: 420, var: ['Portátil viejo', 'Portátil', 'Portátil gamer'], m: [.45, 1, 2] },
  { id: 'patinete', n: 'Patinete', i: '', v: 300, var: ['Patinete', 'Patinete eléctrico', 'Patinete eléctrico pro'], m: [.3, 1, 1.7] },
  { id: 'chaqueta', n: 'Chaqueta', i: '', v: 55, var: ['Chaqueta vaquera', 'Chaqueta de cuero', 'Chaqueta vintage de marca'], m: [1, 2.6, 6], lujo: 1 },
  { id: 'vinilo', n: 'Vinilo', i: '', v: 25, var: ['Vinilo', 'Vinilo de los 80', 'Vinilo primera edición'], m: [1, 2.4, 16] },
  { id: 'cuadro', n: 'Cuadro', i: '', v: 30, var: ['Cuadro', 'Cuadro antiguo', 'Cuadro de autor'], m: [1, 3, 40], lujo: 1 },
  { id: 'bolso', n: 'Bolso', i: '', v: 50, var: ['Bolso', 'Bolso de piel', 'Bolso de lujo'], m: [1, 2.2, 18], lujo: 1 },
];
export const porId = Object.fromEntries(CATALOGO.map((c) => [c.id, c]));
export const ESTADO = ['Roto', 'Muy sucio', 'Usado', 'Como nuevo'];

let cont = 0;
/** Un objeto concreto, con variante, estado y (a veces) falso. */
export function nuevoObjeto(raro = 0) {
  const c = azar(CATALOGO), r = Math.random() + raro * .25, vr = r > .97 ? 2 : r > .72 ? 1 : 0;
  const roto = Math.random() < .28, suc = roto ? entre(.3, 1) : Math.random() < .75 ? entre(.15, 1) : 0;
  const falso = c.lujo && vr > 0 && Math.random() < (vr === 2 ? .45 : .25);
  return { uid: Date.now().toString(36) + (cont++), id: c.id, vr, roto, suc, falso, visto: false, k: Math.random() };
}
export const nombre = (o) => porId[o.id].var[o.vr];
export const icono = (o) => ico(o.id, porId[o.id].n);
/** Precio de mercado si estuviera perfecto (lo que «se suele pagar»). */
export const valorTope = (o, mercado = 1) => porId[o.id].v * porId[o.id].m[o.vr] * (.85 + o.k * .3) * mercado;
/** Lo que vale de verdad según su estado. Un falso apenas vale nada. */
export function valorReal(o, mercado = 1) { let v = valorTope(o, mercado) * (o.roto ? .3 : 1) * (1 - .5 * o.suc); if (o.falso) v *= .08; return v; }
export function estadoTxt(o) { if (o.roto) return 'Roto'; if (o.suc > .6) return 'Muy sucio'; if (o.suc > .1) return 'Usado'; return 'Como nuevo'; }

/* ---------- modelos 3D ---------- */
const NEG = 0x1c1c22, GRIS = 0x8a8a94, BLANCO = 0xeeeeee;
function geo(o) {
  const c = [0xc0392b, 0x2a5aa8, 0xe8b23a, 0x2f8a5a, 0x8a3ab0, NEG, BLANCO][o.k * 7 | 0], oro = o.vr === 2;
  switch (o.id) {
    case 'movil': return junta(caja(.075, .15, .009, NEG, 0, .075, 0), caja(.068, .14, .002, o.roto ? 0x5a6a7a : 0x1a2a4a, 0, .075, .005), esf(.006, GRIS, .02, .13, -.006));
    case 'cascos': return junta(pinta(new THREE.TorusGeometry(.08, .012, 8, 20, Math.PI).translate(0, .1, 0), c), ...[1, -1].map((s) => cil(.04, .04, .03, NEG, s * .08, .09, 0).rotateZ(Math.PI / 2).translate(s * .0, 0, 0)));
    case 'zapas': return junta(...[1, -1].map((s) => junta(caja(.09, .05, .26, BLANCO, s * .06, .025, 0), caja(.085, .06, .16, c, s * .06, .07, -.04), caja(.09, .02, .27, oro ? 0xe8b23a : 0xdddddd, s * .06, .005, 0), caja(.06, .03, .08, c, s * .06, .055, .08))));
    case 'consola': return junta(caja(.3, .06, .2, o.vr === 2 ? 0xd0c8b8 : NEG, 0, .03, 0), caja(.28, .004, .18, 0x2a2a30, 0, .062, 0), caja(.12, .03, .07, NEG, .05, .08, .1), esf(.012, 0x3a8adf, .02, .1, .1), esf(.012, 0xdf3a3a, .08, .1, .1));
    case 'reloj': return junta(cil(.03, .03, .012, oro ? 0xe8b23a : GRIS, 0, .03, 0, 24).rotateX(Math.PI / 2).translate(0, 0, 0), cil(.025, .025, .002, BLANCO, 0, .03, .007, 20).rotateX(Math.PI / 2).translate(0, 0, .0), caja(.025, .002, .1, NEG, 0, .0, 0));
    case 'gafas': return junta(...[1, -1].map((s) => cil(.028, .028, .006, NEG, s * .035, .03, 0, 18).rotateX(Math.PI / 2)), caja(.02, .004, .004, NEG, 0, .035, 0), ...[1, -1].map((s) => caja(.004, .004, .12, NEG, s * .065, .035, -.06)));
    case 'camara': return junta(caja(.13, .08, .06, NEG, 0, .04, 0), cil(.03, .03, .05, GRIS, .015, .04, .05).rotateX(Math.PI / 2).translate(0, 0, 0), caja(.04, .02, .03, NEG, -.04, .09, 0));
    case 'guitarra': return junta(esf(.12, oro ? 0xc0392b : 0xb07a3a, 0, .14, 0, 1, 1.15, .35), esf(.09, oro ? 0xc0392b : 0xb07a3a, 0, .32, 0, 1, 1.1, .35), cil(.035, .035, .01, 0x2a1a10, 0, .22, .04).rotateX(Math.PI / 2).translate(0, 0, 0), caja(.04, .4, .02, 0x3a2416, 0, .55, 0), caja(.06, .09, .025, 0x2a1a10, 0, .78, 0));
    case 'portatil': return junta(caja(.32, .015, .22, GRIS, 0, .008, 0), caja(.32, .21, .01, GRIS, 0, .11, -.11).rotateX(-.3).translate(0, .03, .03), caja(.29, .18, .002, o.roto ? 0x3a3a4a : 0x1a3a6a, 0, .14, -.1).rotateX(-.3).translate(0, .0, .03));
    case 'patinete': return junta(caja(.12, .03, .5, NEG, 0, .07, 0), cil(.06, .06, .04, NEG, 0, .06, .26).rotateZ(Math.PI / 2), cil(.06, .06, .04, NEG, 0, .06, -.26).rotateZ(Math.PI / 2), cil(.015, .015, .75, GRIS, 0, .45, .25), caja(.4, .025, .025, NEG, 0, .82, .25));
    case 'chaqueta': return junta(caja(.42, .5, .06, c === BLANCO ? 0x3a5a8a : c, 0, .25, 0), ...[1, -1].map((s) => caja(.12, .45, .06, c === BLANCO ? 0x3a5a8a : c, s * .26, .25, 0).rotateZ(s * .15)), caja(.04, .4, .065, 0x2a2a30, 0, .28, 0));
    case 'vinilo': return junta(caja(.3, .3, .006, c, 0, .15, 0), cil(.14, .14, .004, NEG, .04, .15, .005, 28).rotateX(Math.PI / 2).translate(0, 0, 0));
    case 'cuadro': return junta(caja(.5, .4, .03, 0x6a4a2a, 0, .2, 0), caja(.44, .34, .005, c, 0, .2, .016), esf(.08, 0xe8b23a, -.08, .24, .02, 1, 1, .1), caja(.2, .08, .006, 0x2f8a5a, .08, .1, .02));
    case 'bolso': return junta(caja(.26, .18, .1, c, 0, .09, 0), pinta(new THREE.TorusGeometry(.08, .01, 6, 16, Math.PI).translate(0, .18, 0), c), caja(.05, .03, .005, 0xe8b23a, 0, .13, .052));
  }
}
/** Modelo 3D del objeto, con manchas si está sucio y grieta si está roto. */
export function modelo(o) {
  const g = new THREE.Group(), m = new THREE.Mesh(geo(o), o.vr === 2 && !o.falso ? MAT_BRILLO : MAT); m.castShadow = true; g.add(m);
  if (o.suc > .1 || o.roto) { const b = new THREE.Box3().setFromObject(m), s = b.getSize(new THREE.Vector3()), mm = new THREE.MeshStandardMaterial({ color: o.roto ? 0x3a3028 : 0x5a4a30, roughness: 1, transparent: true, opacity: .75 });
    for (let i = 0; i < 3 + o.suc * 8; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(Math.max(s.x, s.z) * entre(.06, .14), 6, 4), mm); d.scale.y = .3; d.position.set(b.min.x + Math.random() * s.x, b.min.y + Math.random() * s.y, b.max.z * .9); g.add(d); } }
  return g;
}
