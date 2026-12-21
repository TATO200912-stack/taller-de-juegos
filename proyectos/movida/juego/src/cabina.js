// Vista desde dentro del coche: salpicadero, capó del color del coche, pilares, techo, puertas, retrovisor y volante que gira.
// Se monta sobre la carrocería (grupo k) del coche en el que vas y, mientras estás dentro, se oculta la carrocería por fuera.
import * as THREE from 'three';
import { caja, cil, junta, pinta, textura } from './base.js';

const MAT_C = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, metalness: .15, side: THREE.DoubleSide });
const MAT_CAPO = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .25, metalness: .45 });

/** Color de la carrocería: el del primer vértice del cuerpo que no sea casi negro. */
function colorDe(c) { const m = c.k.children.find((o) => o.isMesh && o.geometry?.attributes?.color); const a = m?.geometry.attributes.color; if (!a) return 0x8a8a94;
  for (let i = 0; i < a.count; i += 7) { const r = a.getX(i), g = a.getY(i), b = a.getZ(i); if (r + g + b > .5) return new THREE.Color(r, g, b).getHex(); } return 0x8a8a94; }

export function crearCabina() {
  let coche = null, g = null, volante = null, ocultos = [], agujas = [];
  const relojes = textura(256, 96, (x, w, h) => { x.fillStyle = '#0c0c10'; x.fillRect(0, 0, w, h); for (const cx of [64, 192]) { x.strokeStyle = '#3a3a44'; x.lineWidth = 6; x.beginPath(); x.arc(cx, 52, 38, 0, Math.PI * 2); x.stroke(); x.strokeStyle = '#ffb03a'; x.lineWidth = 2; for (let i = 0; i <= 10; i++) { const a = Math.PI * .75 + i / 10 * Math.PI * 1.5; x.beginPath(); x.moveTo(cx + Math.cos(a) * 30, 52 + Math.sin(a) * 30); x.lineTo(cx + Math.cos(a) * 36, 52 + Math.sin(a) * 36); x.stroke(); } } });

  function montar(c) {
    quitar(); coche = c; if (c.moto) return; // en moto no hay cabina: se ve el manillar
    const bb = new THREE.Box3(); for (const o of c.k.children) if (o.isMesh) { o.geometry.computeBoundingBox(); bb.union(o.geometry.boundingBox); }
    const W = Math.min(2.1, bb.max.x - bb.min.x), S = c.asiento, col = colorDe(c), oscuro = 0x1c1c20, tapiz = 0x2e2a2c, plastico = 0x3a3a42;
    g = new THREE.Group(); c.k.add(g);
    const yd = S.y - .52, zd = S.z + .92;
    const piezas = [
      caja(W * .96, .26, .55, oscuro, 0, yd, zd + .1), caja(W * .96, .05, .62, plastico, 0, yd + .14, zd + .06), caja(W * .5, .12, .3, plastico, 0, yd - .1, zd - .25),
      caja(.48, .035, .16, 0x101014, S.x, yd + .27, zd - .1), // visera de los relojes
      caja(.06, .5, .06, tapiz, 0, yd - .35, zd - .55), // palanca
      // puertas con su ventanilla y la chapa del color del coche en el borde
      ...[-1, 1].flatMap((s) => [caja(.08, .5, 1.6, tapiz, s * W * .49, yd - .1, S.z + .05), caja(.1, .06, 1.6, col, s * W * .5, yd + .18, S.z + .05), caja(.06, .03, .5, plastico, s * W * .46, yd + .02, S.z + .1)]),
      // techo y su borde delantero
      caja(W * .98, .05, 1.6, 0x4a4648, 0, S.y + .46, S.z - .15), caja(W * .98, .08, .08, oscuro, 0, S.y + .43, S.z + .62),
      // retrovisor
      caja(.2, .06, .03, 0x111114, 0, S.y + .36, S.z + .6), caja(.18, .045, .01, 0x8ab0c8, 0, S.y + .36, S.z + .585), caja(.02, .08, .02, 0x111114, 0, S.y + .38, S.z + .58),
    ];
    // pilares delanteros inclinados
    for (const s of [-1, 1]) { const p = caja(.055, 1.05, .07, col, 0, 0, 0); p.rotateX(-.78); p.translate(s * W * .485, yd + .52, zd - .02); piezas.push(p); }
    g.add(new THREE.Mesh(junta(piezas), MAT_C));
    // capó: un poco inclinado hacia delante, con la junta central
    const capo = junta(caja(W * .94, .06, 1.5, col, 0, 0, .75), caja(.03, .065, 1.5, new THREE.Color(col).multiplyScalar(.7).getHex(), 0, .005, .75)); capo.rotateX(.07); capo.translate(0, yd + .02, zd + .3); g.add(new THREE.Mesh(capo, MAT_CAPO));
    // relojes
    const r = new THREE.Mesh(new THREE.PlaneGeometry(.42, .16), new THREE.MeshBasicMaterial({ map: relojes, toneMapped: false })); r.position.set(S.x, yd + .155, zd - .16); r.rotation.x = -.35; r.rotation.y = Math.PI; g.add(r);
    agujas = [-1, 1].map((s) => { const a = new THREE.Mesh(new THREE.BoxGeometry(.004, .055, .004), new THREE.MeshBasicMaterial({ color: 0xff3a2a, toneMapped: false })); a.geometry.translate(0, .027, 0); const p = new THREE.Group(); p.position.set(S.x + s * .105, yd + .157, zd - .158); p.rotation.x = -.35; p.add(a); g.add(p); return a; });
    // volante con radios
    volante = new THREE.Group(); volante.position.set(S.x, yd + .06, zd - .5); volante.rotation.x = -.38; g.add(volante);
    volante.add(new THREE.Mesh(new THREE.TorusGeometry(.18, .022, 10, 28), new THREE.MeshStandardMaterial({ color: 0x141416, roughness: .5 })));
    volante.add(new THREE.Mesh(junta(caja(.32, .03, .02, 0x2a2a2e, 0, -.02, 0), caja(.03, .16, .02, 0x2a2a2e, 0, -.09, 0), cil(.05, .05, .04, 0x2a2a2e, 0, 0, 0, 14).rotateX(Math.PI / 2)), MAT_C));
    // se oculta la carrocería de fuera (si no, se ve por dentro)
    ocultos = []; for (const o of c.k.children) if (o !== g && o.isMesh && o.visible) { ocultos.push(o); o.visible = false; }
    if (c.volante) { c.volante.visible = false; }
  }
  function quitar() { if (g) { g.parent?.remove(g); g = null; } for (const o of ocultos) o.visible = true; ocultos = []; if (coche?.volante) coche.volante.visible = true; coche = null; volante = null; }
  return {
    /** Cada cuadro: activa = vas dentro con la vista interior. */
    actualizar(c, activa) {
      if (!activa || !c) { if (coche) quitar(); return; } if (coche !== c) montar(c); if (!g) return;
      if (volante) volante.rotation.z = -(c.giro || 0) * 1.8;
      const v = Math.abs(c.v || 0); if (agujas[0]) { agujas[0].parent.rotation.z = Math.PI * .75 - Math.min(1, v / 40) * Math.PI * 1.5 - Math.PI / 2; agujas[1].parent.rotation.z = Math.PI * .75 - Math.min(1, .15 + v / 30 + Math.sin(performance.now() / 90) * .02) * Math.PI * 1.5 - Math.PI / 2; }
    },
    get activa() { return !!coche; },
  };
}
