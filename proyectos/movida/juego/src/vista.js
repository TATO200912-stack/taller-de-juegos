// Armas y manos en primera persona: modelos con detalle (corredera, miras, cargador, culata) y manos con dedos que las agarran.
// El cañón apunta a -z (hacia donde mira la cámara). Medidas en metros.
import * as THREE from 'three';
import { caja, cil, esf, cap, junta, pinta } from './base.js';

const METAL = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .38, metalness: .45 });
const PIEL = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75, metalness: 0 });
const X = (g, a) => g.rotateX(a), Y = (g, a) => g.rotateY(a), Z = (g, a) => g.rotateZ(a);
/** Cilindro a lo largo de z. */
const tubo = (r, largo, c, x, y, z, s = 14) => X(cil(r, r, largo, c, 0, 0, 0, s), Math.PI / 2).translate(x, y, z);

/** Un brazo: manga desde fuera de la pantalla hasta la muñeca. */
function brazo(desde, hasta, manga, piel) {
  const a = new THREE.Vector3(...desde), b = new THREE.Vector3(...hasta), d = b.clone().sub(a), L = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()), m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(.5), q, new THREE.Vector3(1, 1, 1));
  const manga1 = cil(.042, .05, L * .78, manga, 0, -L * .11, 0, 12), puno = cil(.047, .047, .03, manga, 0, L * .28, 0, 12), muneca = cil(.028, .032, L * .2, piel, 0, L * .4, 0, 10);
  return junta(manga1, puno, muneca).applyMatrix4(m);
}
/** Mano que agarra: palma, cuatro dedos doblados y pulgar. giro = hacia dónde apunta la mano. */
function mano(piel, x, y, z, rx = 0, ry = 0, rz = 0) {
  // palma, nudillos doblados (los dedos cerrados forman un bloque redondeado delante) y pulgar por encima
  const P = [caja(.062, .07, .03, piel, 0, 0, 0), esf(.034, piel, 0, -.005, .003, 1, 1.05, .55, 10)];
  for (let i = 0; i < 4; i++) { const fx = -.022 + i * .0147; P.push(esf(.0095, piel, fx, -.04, .016, 1, 1.3, 1.15, 8), esf(.0085, piel, fx, -.035, .034, 1, 1, 1.2, 8)); }
  P.push(cap(.0095, .03, piel, 0, 0, 0).rotateZ(.5).rotateX(-.4).translate(-.03, .0, .026));
  const g = junta(P); g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); return g.translate(x, y, z);
}

const MODELOS = {
  pistola: () => {
    const c = 0x3a3d44, o = 0x23252a;
    return { g: junta(caja(.032, .036, .19, c, 0, .035, -.05), caja(.028, .006, .17, 0x51555e, 0, .055, -.05),
      ...[0, 1, 2, 3, 4].map((i) => caja(.034, .028, .003, 0x2c2e33, 0, .036, .02 + i * .008)),
      caja(.028, .028, .15, o, 0, .005, -.04), X(caja(.03, .105, .046, 0x2a2622, 0, -.05, .02), -.25), caja(.032, .09, .04, 0x1e1d1b, 0, -.055, .025).rotateX(-.25),
      caja(.006, .03, .045, o, 0, -.02, -.03), caja(.006, .008, .05, o, 0, -.036, -.04), tubo(.007, .02, 0x15161a, 0, .035, -.148, 10),
      caja(.006, .01, .006, 0xd8d8d0, 0, .063, -.135), caja(.022, .01, .008, 0x15161a, 0, .062, .035), caja(.004, .004, .004, 0xd8d8d0, -.006, .065, .036), caja(.004, .004, .004, 0xd8d8d0, .006, .065, .036)),
      der: [0, -.05, .03, -.25, 1.57, 0], izq: [-.02, -.06, .015, -.25, 1.2, .5], dosManos: true, boca: [0, .035, -.16], pos: [.1, -.115, -.3] };
  },
  subfusil: () => {
    const c = 0x3a3d44, o = 0x23252a;
    return { g: junta(caja(.045, .06, .26, c, 0, .02, -.04), tubo(.012, .12, 0x1c1d21, 0, .03, -.23), tubo(.016, .07, o, 0, .03, -.2),
      X(caja(.03, .16, .035, 0x1c1d21, 0, -.1, -.08), .1), X(caja(.032, .09, .04, 0x2a2622, 0, -.06, .06), -.3), caja(.006, .03, .04, o, 0, -.02, .01),
      caja(.02, .02, .14, o, 0, .02, .14), caja(.012, .06, .02, o, 0, -.005, .21), caja(.008, .018, .008, o, 0, .06, -.14), caja(.02, .016, .01, o, 0, .058, .05)),
      der: [0, -.06, .07, -.3, 1.57, 0], izq: [-.01, -.07, -.08, -.1, 1.3, .6], dosManos: true, boca: [0, .03, -.29], pos: [.14, -.15, -.36] };
  },
  escopeta: () => {
    const m = 0x7a4e2a, m2 = 0x5c3a20, c = 0x34373d;
    return { g: junta(caja(.04, .05, .2, c, 0, .02, -.02), tubo(.013, .62, 0x2a2c31, 0, .035, -.42), tubo(.011, .5, 0x23252a, 0, .008, -.36),
      caja(.05, .045, .17, m, 0, .008, -.27), ...[0, 1, 2, 3, 4, 5].map((i) => caja(.052, .004, .004, m2, 0, .008, -.33 + i * .022)),
      X(caja(.034, .1, .045, m, 0, -.04, .1), -.35), caja(.04, .07, .26, m, 0, -.03, .24).rotateX(-.08), caja(.042, .075, .02, 0x1a1a1a, 0, -.04, .375),
      caja(.006, .028, .04, 0x23252a, 0, -.015, .04), esf(.006, 0xd8c070, 0, .052, -.72, 1, 1, 1, 8)),
      der: [0, -.06, .1, -.35, 1.57, 0], izq: [-.01, -.04, -.27, -.15, 1.3, .8], dosManos: true, boca: [0, .035, -.74], pos: [.14, -.15, -.32] };
  },
  rifle: () => {
    const c = 0x3d4239, o = 0x262a24, n = 0x1c1d1f;
    return { g: junta(caja(.045, .07, .3, c, 0, .02, -.02), tubo(.011, .3, n, 0, .035, -.42), tubo(.022, .2, o, 0, .035, -.25), ...[0, 1, 2, 3, 4].map((i) => caja(.048, .006, .012, n, 0, .035, -.32 + i * .035)),
      caja(.01, .05, .01, n, 0, .07, -.33), caja(.03, .012, .03, n, 0, .095, -.33), tubo(.011, .14, 0x2a2c31, 0, .088, -.02), tubo(.014, .025, 0x2a2c31, 0, .088, -.09), tubo(.013, .02, 0x2a2c31, 0, .088, .055), caja(.012, .022, .08, n, 0, .07, -.02),
      X(caja(.032, .15, .05, n, 0, -.09, -.08), .25), X(caja(.032, .1, .04, o, 0, -.06, .09), -.35), caja(.006, .03, .04, n, 0, -.025, .04),
      caja(.04, .08, .22, o, 0, -.005, .25), caja(.042, .09, .02, n, 0, -.01, .36), tubo(.014, .05, n, 0, .035, -.59)),
      der: [0, -.07, .1, -.35, 1.57, 0], izq: [-.01, -.03, -.24, -.15, 1.3, .8], dosManos: true, boca: [0, .035, -.62], pos: [.14, -.16, -.34] };
  },
  bate: () => ({ g: junta(X(cil(.018, .036, .72, 0xc89a5a, 0, .36, 0, 14), 0), cil(.02, .02, .12, 0x1a1a1a, 0, .02, 0, 10), cil(.026, .026, .015, 0x1a1a1a, 0, -.045, 0, 10)).rotateX(-.9),
    der: [0, 0, 0, -.9, 0, 0], dosManos: false, pos: [.24, -.26, -.4] }),
  navaja: () => ({ g: junta(caja(.022, .09, .016, 0x2a2622, 0, 0, 0), caja(.024, .01, .018, 0xb8b8c0, 0, .048, 0), caja(.004, .11, .02, 0xd8dce4, 0, .11, .002), pinta(new THREE.ConeGeometry(.012, .03, 4).scale(.35, 1, 1).translate(0, .18, .002), 0xd8dce4)).rotateX(-1.1),
    der: [0, 0, 0, -1.1, 0, 0], dosManos: false, pos: [.2, -.22, -.4] }),
};

/**
 * Crea el conjunto de primera persona para un arma: arma + manos + brazos. Devuelve { g, boca (Vector3 local), pos }.
 * Para los puños devuelve null (los pinta juego.js con puños()).
 */
export function vistaArma(id, piel = 0xe0ac86, manga = 0x333333) {
  const f = MODELOS[id]; if (!f) return null; const m = f(), g = new THREE.Group();
  const arma = new THREE.Mesh(m.g, METAL); arma.castShadow = false; g.add(arma);
  const [dx, dy, dz, rx, ry, rz] = m.der, P = [mano(piel, dx, dy, dz, rx, ry, rz), brazo([dx + .08, dy - .3, dz + .42], [dx, dy - .02, dz + .03], manga, piel)];
  if (m.dosManos) { const [ix, iy, iz, a, b, c] = m.izq; P.push(mano(piel, ix, iy, iz, a, b, c), brazo([ix - .16, iy - .34, iz + .5], [ix - .005, iy - .03, iz + .03], manga, piel)); }
  g.add(new THREE.Mesh(junta(P), PIEL));
  return { g, boca: new THREE.Vector3(...(m.boca || [0, 0, -.3])), pos: m.pos };
}
/** Un puño para los golpes a mano limpia. */
export function puno(piel = 0xe0ac86, manga = 0x333333, s = 1) {
  return new THREE.Mesh(junta(mano(piel, 0, 0, 0, 1.3, s * .2, s * -.25), brazo([s * .06, -.3, .36], [0, -.02, .05], manga, piel)), PIEL);
}
