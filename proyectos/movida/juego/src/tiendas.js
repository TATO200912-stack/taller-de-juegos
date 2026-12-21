// Tiendas en las que se entra: la armería El Calibre, el 24 horas y la Boutique. Cada una con su interior,
// su dependiente y su mostrador. Están lejos de la calle (como el piso) y se entra con un fundido.
import * as THREE from 'three';
import { caja, cil, esf, junta, malla, MAT, MAT_BRILLO, neon, textura, letrero, azar, entre, euros } from './base.js';
import { muro } from './ciudad.js';
import { crearPersona, aspecto, ROPAS } from './gente.js';
import { P, aviso, pagar } from './estado.js';
import { tienda } from './ui.js';
import { ARMAS, arma } from './armas.js';

export const TIENDAS = {
  armeria: { cx: 300, cz: 300, calle: { x: 14.1, z: 12, yaw: -Math.PI / 2 }, puerta: { x: 14.1, z: 12 }, n: 'Armería El Calibre' },
  super: { cx: 400, cz: 300, calle: { x: -6, z: 5.4, yaw: 0 }, puerta: { x: -6, z: 6.4 }, n: '24 horas' },
  ropa: { cx: 500, cz: 300, calle: { x: 22, z: -5.4, yaw: Math.PI }, puerta: { x: 22, z: -6.4 }, n: 'Boutique' },
};

function sala(G, cx, cz, w, d, h, suelo, pared, techo) {
  const f = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), suelo); f.position.set(cx, 0, cz); f.receiveShadow = true; G.add(f);
  const t = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: techo, roughness: 1 })); t.position.set(cx, h, cz); G.add(t);
  for (const [x, z, ry, l] of [[cx, cz - d / 2, 0, w], [cx, cz + d / 2, Math.PI, w], [cx - w / 2, cz, Math.PI / 2, d], [cx + w / 2, cz, -Math.PI / 2, d]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(l, h), pared); p.position.set(x, h / 2, z); p.rotation.y = ry; G.add(p); }
  muro(cx - w / 2 - 1, cx + w / 2 + 1, cz - d / 2 - 1, cz - d / 2 + .3); muro(cx - w / 2 - 1, cx + w / 2 + 1, cz + d / 2 - .3, cz + d / 2 + 1); muro(cx - w / 2 - 1, cx - w / 2 + .3, cz - d / 2, cz + d / 2); muro(cx + w / 2 - .3, cx + w / 2 + 1, cz - d / 2, cz + d / 2);
  // fluorescentes y puerta de cristal
  for (const x of [-w / 4, w / 4]) for (const z of [-d / 4, d / 4]) { const l = new THREE.Mesh(new THREE.BoxGeometry(1.6, .05, .3), neon(0xffffff, 1.6)); l.position.set(cx + x, h - .03, cz + z); G.add(l); }
  const pl = new THREE.PointLight(0xfff4e8, 18, 16, 1.3); pl.position.set(cx, h - .4, cz); G.add(pl);
  G.add(malla(junta(caja(1.8, 2.4, .08, 0x9ac8e8, cx, 1.2, cz + d / 2 - .05), caja(2, .1, .12, 0x2a2a30, cx, 2.45, cz + d / 2 - .05)), MAT_BRILLO));
}
const suelo = (c1, c2) => { const t = textura(256, 256, (g) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { g.fillStyle = (i + j) % 2 ? c1 : c2; g.fillRect(i * 32, j * 32, 32, 32); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); return new THREE.MeshStandardMaterial({ map: t, roughness: .35 }); };

export function crearTiendas(escena, R, mapaG, { armas, kiosco, boutique, rehacer }) {
  const anim = [];
  const dependiente = (G, x, z, A) => { const p = crearPersona({ ...aspecto(), ...A }); p.g.position.set(x, 0, z); G.add(p.g); anim.push((t) => p.animar(0, 0, 0, t)); return p; };
  /* ---------- armería ---------- */
  { const { cx, cz } = TIENDAS.armeria, G = new THREE.Group(); escena.add(G); R.armeria = { G };
    sala(G, cx, cz, 12, 9, 3.2, suelo('#3a3a40', '#2e2e34'), new THREE.MeshStandardMaterial({ color: 0x5a4a3a, roughness: .9 }), 0x1a1a1e);
    // mostrador de cristal, panel de armas en la pared, cajas de munición y un cartel
    G.add(malla(junta(caja(6, 1, .8, 0x2a2a30, cx, .5, cz - 2), caja(6, .05, .82, 0x9ac8e8, cx, 1.02, cz - 2), caja(11.6, 2.2, .1, 0x6a5a48, cx, 1.8, cz - 4.4), ...Array.from({ length: 8 }, (_, i) => caja(.6, .4, .4, i % 2 ? 0x4a5a3a : 0x6a4a2a, cx - 5.2, .2 + (i >> 1) * .42, cz - 1 + (i % 2) * .45)), caja(.1, 2, 3, 0x3a3a40, cx + 5.8, 1.3, cz)), MAT_BRILLO));
    ARMAS.slice(1).forEach((a, i) => { const m = new THREE.Group(); const pz = new THREE.Mesh(new THREE.BoxGeometry(a.id === 'navaja' ? .3 : a.cuerpo ? .9 : .7, .12, .06), new THREE.MeshStandardMaterial({ color: a.id === 'bate' ? 0xc89a5a : 0x1a1a1e, metalness: .6, roughness: .3 })); m.add(pz); m.position.set(cx - 4.5 + i * 1.5, 1.9 + (i % 2) * .5, cz - 4.3); G.add(m); });
    const l = letrero('EL CALIBRE', '#ff8a3a', { alto: .6 }); l.position.set(cx, 2.85, cz - 4.3); G.add(l);
    dependiente(G, cx, cz - 3, { chica: false, arriba: 'camisa', ropa: 0x4a5a3a, peinado: 'rapado', pant: 0x2a2a22 });
    muro(cx - 3, cx + 3, cz - 2.4, cz - 1.6); muro(cx - 5.8, cx - 4.6, cz - 1.4, cz - .2);
    // fachada en la calle
    const f = letrero('ARMERÍA', '#ff8a3a', { alto: .9 }); f.position.set(15.45, 4.2, 12); f.rotation.y = -Math.PI / 2; mapaG.add(f);
    mapaG.add(malla(junta(caja(.1, 2.6, 1.8, 0x2a1a14, 15.5, 1.3, 12), caja(.12, .2, 5, 0x1a1a1e, 15.5, 3.3, 12)))); }
  /* ---------- 24 horas ---------- */
  { const { cx, cz } = TIENDAS.super, G = new THREE.Group(); escena.add(G); R.super = { G };
    sala(G, cx, cz, 12, 9, 3, suelo('#e8e8e8', '#d0d0d4'), new THREE.MeshStandardMaterial({ color: 0xf0f0ea, roughness: .9 }), 0xf4f4f4);
    const S = []; for (const x of [-3.5, 0, 3.5]) { S.push(caja(.6, 1.8, 4.5, 0xe8e8ec, cx + x, .9, cz + .3)); for (let y = 0; y < 4; y++) for (let k = 0; k < 9; k++) for (const s of [-1, 1]) S.push(caja(.22, .3, .4, azar([0xe83a2a, 0x2a8ae8, 0xf2c12e, 0x3ac86a, 0xff8a2a, 0xe86ab0]), cx + x + s * .4, .35 + y * .45, cz - 1.6 + k * .48)); muro(cx + x - .45, cx + x + .45, cz - 2, cz + 2.6); }
    S.push(caja(3, 1, .8, 0x3a6ac8, cx - 3.5, .5, cz - 3.6), caja(.5, .4, .4, 0x2a2a30, cx - 3, 1.2, cz - 3.6)); muro(cx - 5, cx - 2, cz - 4, cz - 3.2);
    G.add(malla(junta(...S), MAT)); for (let i = 0; i < 3; i++) { const fr = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.2, .1), neon(0xbfe8ff, .9)); fr.position.set(cx + 1 + i * 1.5, 1.2, cz - 4.4); G.add(fr); }
    dependiente(G, cx - 3.5, cz - 4.2, { arriba: 'camiseta', ropa: 0x3a8a3a });
    G.add(letrero('24 HORAS', '#3aff6a', { alto: .5 }).translateX(cx).translateY(2.6).translateZ(cz - 4.35)); }
  /* ---------- boutique ---------- */
  { const { cx, cz } = TIENDAS.ropa, G = new THREE.Group(); escena.add(G); R.ropa = { G };
    sala(G, cx, cz, 12, 9, 3.4, new THREE.MeshStandardMaterial({ color: 0xd8c8b0, roughness: .3 }), new THREE.MeshStandardMaterial({ color: 0xf4e8f0, roughness: .9 }), 0xfaf0f4);
    const S = []; for (const z of [-1, 2]) for (const s of [-1, 1]) { const x = cx + s * 3.5; S.push(cil(.03, .03, 3, 0xc8c8d0, x, 1.5, z + cz).rotateZ(0), caja(3, .04, .04, 0xc8c8d0, x, 1.6, cz + z)); for (let i = 0; i < 9; i++) S.push(caja(.08, .7, .45, azar(ROPAS), x - 1.3 + i * .32, 1.2, cz + z)); muro(x - 1.5, x + 1.5, cz + z - .3, cz + z + .3); }
    S.push(caja(2.6, 1, .7, 0xf2f2f2, cx, .5, cz - 3.4), caja(1.4, 2.4, .08, 0xb8c8d8, cx + 5.9, 1.3, cz - 2)); muro(cx - 1.3, cx + 1.3, cz - 3.8, cz - 3); G.add(malla(junta(...S), MAT_BRILLO));
    for (const [x, z] of [[-4.6, -3.6], [4.6, -3.6]]) { const m = crearPersona({ ...aspecto(x < 0 ? .1 : .9), piel: 0xf2f2f2, pelo: 0xf2f2f2, peinado: 'rapado' }); m.g.position.set(cx + x, 0, cz + z); G.add(m.g); m.animar(0, 0, 0, 0); muro(cx + x - .3, cx + x + .3, cz + z - .3, cz + z + .3); }
    dependiente(G, cx, cz - 4.1, { chica: true, arriba: 'vestido', ropa: 0x1a1a1e, peinado: 'mono' });
    G.add(letrero('BOUTIQUE', '#ff8ad8', { alto: .55 }).translateX(cx).translateY(2.9).translateZ(cz - 4.35)); }

  function armeria() {
    const L = [];
    for (const a of ARMAS.slice(1)) { const tiene = P.armas[a.id] !== undefined;
      if (!tiene) L.push({ id: a.id, n: a.n, i: a.i, precio: a.precio, txt: a.cuerpo ? `Cuerpo a cuerpo · daño ${a.dano}` : `Daño ${a.dano}${a.perdigones ? ' ×' + a.perdigones : ''} · cargador ${a.cargador}${a.auto ? ' · automática' : ''}`, compra: () => armas.dar(a.id, a.caja || 0) });
      else if (!a.cuerpo) L.push({ id: a.id + 'b', n: `Munición de ${a.n.toLowerCase()}`, i: '', precio: a.bala, txt: `+${a.caja} balas · tienes ${P.armas[a.id] + (P.cargador[a.id] || 0)}`, compra: () => { P.armas[a.id] += a.caja; armas.rehacer(); } }); }
    L.push({ id: 'chaleco', n: 'Chaleco antibalas', i: '', precio: 600, txt: `Para la mitad de los golpes · tienes ${Math.round(P.chaleco)}%`, ok: () => (P.chaleco >= 100 ? 'Ya lo llevas puesto' : true), compra: () => { P.chaleco = 100; } });
    L.push({ id: 'botiquin', n: 'Botiquín', i: '', precio: 80, txt: 'Vida al máximo', ok: () => (P.vida >= 100 ? 'Estás perfectamente' : true), compra: () => { P.vida = 100; } });
    tienda('Armería El Calibre', 'Todo legal, con papeles... más o menos. 1-7 o la rueda para cambiar de arma, R para recargar.', L, pagar);
  }

  return {
    sitios: (salir) => [
      { zona: 'calle', x: 14.1, z: 12, r: 2, txt: () => 'Entrar en la armería', sub: () => 'Armas, munición y chalecos', usar: () => salir('armeria', true) },
      { zona: 'calle', x: -6, z: 6.4, r: 2.4, txt: () => 'Entrar en el 24 horas', sub: () => 'Bebidas, comida, herramientas', usar: () => salir('super', true) },
      { zona: 'calle', x: 22, z: -6.4, r: 2.6, txt: () => 'Entrar en la Boutique', sub: () => `Ropa para entrar en NOVA · tu estilo: ${P.estilo}`, usar: () => salir('ropa', true) },
      { zona: 'armeria', x: 300, z: 304, r: 1.5, txt: () => 'Salir a la calle', usar: () => salir('armeria') },
      { zona: 'armeria', x: 300, z: 298.9, r: 2.2, txt: () => 'Mostrador', sub: () => 'Armas y munición', usar: armeria },
      { zona: 'super', x: 400, z: 304, r: 1.5, txt: () => 'Salir a la calle', usar: () => salir('super') },
      { zona: 'super', x: 396.5, z: 297.6, r: 2, txt: () => 'Caja', sub: () => 'Bebidas, comida, herramientas', usar: kiosco },
      { zona: 'ropa', x: 500, z: 304, r: 1.5, txt: () => 'Salir a la calle', usar: () => salir('ropa') },
      { zona: 'ropa', x: 500, z: 298.1, r: 2.2, txt: () => 'Probador y caja', sub: () => `Tu estilo: ${P.estilo}`, usar: () => boutique(rehacer) },
    ],
    actualizar(t) { for (const a of anim) a(t); } };
}
