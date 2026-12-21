// Personas de proporciones normales: ropa variada, peinados, y animaciones de andar, bailar y estar de pie.
import * as THREE from 'three';
import { pinta, junta, caja, cil, esf, cap, torno, MAT, azar } from './base.js';

export const PIELES = [0xf1c7a4, 0xe0ac86, 0xc68b62, 0x9a6440, 0x6e4430, 0xf5d2b8];
export const PELOS = [0x1c1410, 0x3a2416, 0x6a3e22, 0xb07a3a, 0xd8b46a, 0x8a2a1a, 0x101010, 0xe8e0d8];
export const ROPAS = [0x1e1e24, 0xf2f2f2, 0xc0392b, 0x2a5aa8, 0x2f8a5a, 0xe8b23a, 0x8a3ab0, 0xe86a9a, 0x3ab0c0, 0x5a5a62, 0xa8743a, 0xff5a3a];
export const PANT = [0x22283a, 0x1a1a1e, 0x3a4a6a, 0x6a5a48, 0xd8d0c0, 0x4a4a52];

/** Datos al azar de una persona. */
export function aspecto(semilla = Math.random()) {
  const chica = semilla < .5;
  return { chica, piel: azar(PIELES), pelo: azar(PELOS), peinado: chica ? azar(['largo', 'coleta', 'media', 'rizos', 'mono']) : azar(['corto', 'rapado', 'tupe', 'rizos', 'gorra']),
    arriba: chica ? azar(['camiseta', 'sudadera', 'vestido', 'chaqueta', 'top']) : azar(['camiseta', 'sudadera', 'chaqueta', 'camisa']), ropa: azar(ROPAS), ropa2: azar(ROPAS), pant: azar(PANT), zap: azar([0xf4f4f4, 0x1a1a1a, 0xc0392b, 0xe8e0d0]) };
}

export function crearPersona(A = aspecto()) {
  const g = new THREE.Group(), M = (geo) => { const m = new THREE.Mesh(geo, MAT); m.castShadow = true; m.receiveShadow = true; return m; };
  const { chica, piel, pelo } = A, traje = A.arriba === 'traje', ancho = chica ? .9 : 1;
  const cadera = new THREE.Group(); cadera.position.y = .94; g.add(cadera);
  const torso = new THREE.Group(); torso.position.y = .04; cadera.add(torso);
  // pelvis
  cadera.add(M(junta(esf(.15, A.arriba === 'vestido' ? A.ropa : A.pant, 0, 0, 0, 1.08 * ancho + (chica ? .08 : 0), .62, .78), caja(.3 * ancho + (chica ? .03 : 0), .05, .19, A.arriba === 'vestido' ? A.ropa : 0x2a2018, 0, .06, 0))));
  // tronco según la ropa
  const T = [], R = A.ropa;
  const pecho = (c) => [cap(.15, .22, c, 0, .28, 0).scale(1.18 * ancho, 1, .72), esf(.14, c, 0, .44, 0, 1.45 * ancho, .5, .78)];
  if (A.arriba === 'vestido') T.push(...pecho(R), torno([[0, .2], [.16, .2], [.2, .05], [.3, -.32], [.31, -.36], [0, -.36]], R, 20).scale(1, 1, .8));
  else if (A.arriba === 'top') T.push(...pecho(R).map((x) => x), cap(.135, .08, piel, 0, .12, 0).scale(1.1 * ancho, 1, .7));
  else T.push(...pecho(R));
  if (A.arriba === 'sudadera') T.push(torno([[.11, .5], [.17, .55], [.15, .62], [.08, .6]], R, 16).translate(0, 0, -.06), cil(.006, .006, .14, 0xf4f4f4, .04, .44, .1), cil(.006, .006, .14, 0xf4f4f4, -.04, .44, .1), caja(.22, .1, .02, A.ropa2, 0, .2, .105));
  if (A.arriba === 'chaqueta' || traje) T.push(caja(.08, .38, .02, traje ? 0xf2f2f2 : A.ropa2, 0, .3, .1), ...[1, -1].map((s) => caja(.1, .4, .03, R, s * .1, .3, .095).rotateZ(s * .05)));
  if (traje) T.push(caja(.07, .03, .02, 0x101010, 0, .48, .115));
  if (A.arriba === 'camisa') T.push(caja(.015, .36, .01, 0xf4f4f4, 0, .3, .107), ...[.42, .32, .22].map((y) => esf(.008, 0xf4f4f4, 0, y, .112)), caja(.16, .03, .06, R, 0, .52, .07));
  T.push(cap(.045, .05, piel, 0, .56, 0)); // cuello
  torso.add(M(junta(...T)));
  // cabeza: proporción normal, cara con nariz, ojos y cejas
  const cabeza = new THREE.Group(); cabeza.position.y = .67; torso.add(cabeza);
  const C = [esf(.105, piel, 0, .06, 0, .92, 1.12, 1.02, 22), esf(.07, piel, 0, -.02, .03, 1, .8, 1), esf(.017, piel, 0, .045, .1, 1, 1.2, 1.1), esf(.022, piel, .095, .05, -.005, .5, 1, .8), esf(.022, piel, -.095, .05, -.005, .5, 1, .8)];
  for (const s of [1, -1]) C.push(esf(.016, 0xf8f8f8, s * .038, .08, .085, 1, .75, .55), esf(.01, 0x2a1e18, s * .038, .08, .093, 1, 1, .5), caja(.035, .008, .012, pelo, s * .04, .108, .088).rotateZ(s * -.08));
  C.push(caja(.04, .008, .01, chica ? 0xb5463a : 0x9a5a4a, 0, -.005, .094));
  const P = { largo: () => [esf(.112, pelo, 0, .09, -.012, .97, 1.05, 1.02), caja(.2, .26, .07, pelo, 0, -.05, -.06), ...[1, -1].map((s) => caja(.04, .2, .07, pelo, s * .09, -.02, .0))],
    coleta: () => [esf(.112, pelo, 0, .09, -.012, .97, 1.03, 1.02), esf(.035, pelo, 0, .1, -.12), cap(.035, .16, pelo, 0, -.02, -.14).rotateX(.2)],
    media: () => [esf(.112, pelo, 0, .09, -.012, .97, 1.05, 1.02), caja(.2, .12, .06, pelo, 0, .0, -.06), ...[1, -1].map((s) => caja(.035, .12, .06, pelo, s * .09, .01, .01))],
    mono: () => [esf(.112, pelo, 0, .09, -.012, .97, 1.03, 1.02), esf(.055, pelo, 0, .2, -.04)],
    rizos: () => Array.from({ length: 22 }, (_, i) => { const a = i * 2.4, y = .06 + (i % 5) * .03; return esf(.045, pelo, Math.cos(a) * .09, y + .05, Math.sin(a) * .08 - .015); }),
    corto: () => [esf(.11, pelo, 0, .1, -.01, .97, .98, 1.03).translate(0, .005, 0), caja(.15, .04, .05, pelo, 0, .145, .065).rotateX(-.3)],
    rapado: () => [esf(.108, pelo, 0, .085, -.008, .965, 1.05, 1.03)],
    tupe: () => [esf(.11, pelo, 0, .1, -.01, .97, .98, 1.03), esf(.06, pelo, 0, .18, .05, 1.2, .7, 1)],
    gorra: () => [esf(.113, A.ropa2, 0, .1, -.005, .98, .9, 1.04, 20), caja(.16, .012, .1, A.ropa2, 0, .12, .1).rotateX(-.08), caja(.03, .03, .03, A.ropa2, 0, .2, 0)] };
  C.push(...(P[A.peinado] || P.corto)());
  cabeza.add(M(junta(...C)));
  // brazos
  const manga = A.arriba === 'top' || A.arriba === 'vestido' ? piel : R, mangaLarga = A.arriba === 'sudadera' || A.arriba === 'chaqueta' || A.arriba === 'camisa' || traje;
  const brazo = (s) => { const hombro = new THREE.Group(); hombro.position.set(s * .2 * ancho, .5, 0); torso.add(hombro); hombro.add(M(junta(esf(.06, manga, 0, 0, 0), cap(.05, .19, manga, 0, -.14, 0))));
    const codo = new THREE.Group(); codo.position.y = -.29; hombro.add(codo); codo.add(M(junta(cap(.043, .17, mangaLarga ? R : piel, 0, -.12, 0), esf(.045, piel, 0, -.27, .005, .8, 1.15, .6), cap(.012, .03, piel, s * -.03, -.25, .025))));
    return { hombro, codo }; };
  const bI = brazo(1), bD = brazo(-1);
  // piernas
  const piernaC = A.arriba === 'vestido' ? piel : A.pant;
  const pierna = (s) => { const mus = new THREE.Group(); mus.position.set(s * .09, -.04, 0); cadera.add(mus); mus.add(M(cap(.07, .3, piernaC, 0, -.21, 0)));
    const rod = new THREE.Group(); rod.position.y = -.44; mus.add(rod); rod.add(M(junta(cap(.055, .3, piernaC, 0, -.2, 0), caja(.1, .07, .25, A.zap, 0, -.42, .04).translate(0, 0, 0), caja(.105, .02, .26, 0xf4f4f4, 0, -.455, .04))));
    return { mus, rod }; };
  const pI = pierna(1), pD = pierna(-1);
  const sombra = new THREE.Mesh(new THREE.CircleGeometry(.35, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .28, depthWrite: false })); sombra.position.y = .015; g.add(sombra);
  const fase = Math.random() * 9, estilo = Math.random() * 3 | 0;
  return { g, A, cabeza, bD, bI,
    /** f: fase de paso; v: 0-1 velocidad; baile: 0-1; t: tiempo. */
    animar(f, v, baile = 0, t = 0) {
      const s = Math.sin(f) * .6 * v, k = Math.max(0, Math.sin(f + 1.4)) * v, k2 = Math.max(0, Math.sin(f + 1.4 + Math.PI)) * v;
      const tb = t * (124 / 60) * Math.PI + fase, b = baile, rb = Math.sin(tb), ab = Math.abs(Math.sin(tb));
      pI.mus.rotation.x = s - b * (estilo === 1 ? ab * .5 : 0); pD.mus.rotation.x = -s; pI.rod.rotation.x = k * 1.1 + b * ab * .4; pD.rod.rotation.x = k2 * 1.1 + b * (estilo === 1 ? 0 : (1 - ab) * .4);
      cadera.position.y = .94 + Math.abs(Math.cos(f)) * .03 * v - b * ab * .06 + Math.sin(t * 1.7 + fase) * .004; cadera.rotation.y = b * rb * .25; cadera.rotation.z = b * rb * .06;
      torso.rotation.x = v * .05 + b * ab * .1; torso.rotation.y = Math.sin(f) * .06 * v - b * rb * .2;
      const arriba = estilo === 2 ? 1 : 0;
      bI.hombro.rotation.set(-s * .7 - b * (arriba ? 2.6 + rb * .3 : .6 + ab * .7), 0, .08 + b * (arriba ? -.3 : .2)); bI.codo.rotation.x = -.2 - v * .3 - b * (arriba ? .3 : 1.4);
      bD.hombro.rotation.set(s * .7 - b * (arriba ? 2.6 - rb * .3 : .6 + (1 - ab) * .7), 0, -.08 - b * (arriba ? -.3 : .2)); bD.codo.rotation.x = -.2 - v * .3 - b * (arriba ? .3 : 1.4);
      cabeza.rotation.set(b * ab * .15, b * rb * .2, 0);
    } };
}
