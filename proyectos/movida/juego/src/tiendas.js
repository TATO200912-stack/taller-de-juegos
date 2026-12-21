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
  super: { cx: 400, cz: 300, calle: { x: -2, z: 5.4, yaw: 0 }, puerta: { x: -2, z: 6.4 }, n: '24 horas' },
  ropa: { cx: 500, cz: 300, calle: { x: 25.8, z: -5.4, yaw: Math.PI }, puerta: { x: 25.8, z: -6.4 }, n: 'Boutique' },
};

function sala(G, cx, cz, w, d, h, suelo, pared, techo) {
  const f = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), suelo); f.position.set(cx, 0, cz); f.receiveShadow = true; G.add(f);
  const t = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: new THREE.Color(techo).multiplyScalar(.55), roughness: 1 })); t.position.set(cx, h, cz); G.add(t);
  for (const [x, z, ry, l] of [[cx, cz - d / 2, 0, w], [cx, cz + d / 2, Math.PI, w], [cx - w / 2, cz, Math.PI / 2, d], [cx + w / 2, cz, -Math.PI / 2, d]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(l, h), pared); p.position.set(x, h / 2, z); p.rotation.y = ry; G.add(p); }
  muro(cx - w / 2 - 1, cx + w / 2 + 1, cz - d / 2 - 1, cz - d / 2 + .3); muro(cx - w / 2 - 1, cx + w / 2 + 1, cz + d / 2 - .3, cz + d / 2 + 1); muro(cx - w / 2 - 1, cx - w / 2 + .3, cz - d / 2, cz + d / 2); muro(cx + w / 2 - .3, cx + w / 2 + 1, cz - d / 2, cz + d / 2);
  // fluorescentes y puerta de cristal
  for (const x of [-w / 4, w / 4]) for (const z of [-d / 4, d / 4]) { const l = new THREE.Mesh(new THREE.BoxGeometry(1.6, .05, .3), neon(0xffffff, 1.6)); l.position.set(cx + x, h - .03, cz + z); G.add(l); }
  const pl = new THREE.PointLight(0xfff4e8, 5, 16, 1.2); pl.position.set(cx, h * .5, cz + .5); G.add(pl);
  G.add(malla(junta(caja(w, .1, .03, 0x2a2a30, cx, .05, cz - d / 2 + .015), caja(.03, .1, d, 0x2a2a30, cx - w / 2 + .015, .05, cz), caja(.03, .1, d, 0x2a2a30, cx + w / 2 - .015, .05, cz)), MAT, false));
  G.add(malla(junta(caja(1.8, 2.4, .08, 0x9ac8e8, cx, 1.2, cz + d / 2 - .05), caja(2, .1, .12, 0x2a2a30, cx, 2.45, cz + d / 2 - .05)), MAT_BRILLO));
}
/** Cartel o póster dibujado en la pared. */
const cartel = (G, dibuja, w, h, x, y, z, ry = 0) => { const t = textura(256, Math.round(256 * h / w), dibuja); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: .7 })); m.position.set(x, y, z); m.rotation.y = ry; G.add(m); return m; };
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
    { const D = [caja(6, .05, .7, 0x1a1a1e, cx, .1, cz - 2), ...[-2.5, 0, 2.5].map((a) => caja(.04, .9, .04, 0xb8b8c4, cx + a, .55, cz - 1.62)), caja(6, .04, .04, 0xb8b8c4, cx, 1.0, cz - 1.62),
        ...Array.from({ length: 10 }, (_, i) => caja(.35, .18, .25, i % 3 ? 0x8a6a2a : 0x3a4a2a, cx - 2.5 + i * .55, .3, cz - 2)), ...Array.from({ length: 6 }, (_, i) => caja(.5, .08, .12, 0x1a1a1e, cx - 2.2 + i * .9, .72, cz - 2.05)),
        // estantería de munición en la pared derecha
        caja(.45, 2.4, 3.2, 0x3a3a40, cx + 5.7, 1.2, cz + 2), ...[0, 1, 2, 3].flatMap((k) => Array.from({ length: 6 }, (_, i) => caja(.3, .25, .4, azar([0x8a6a2a, 0x3a4a2a, 0xa83a2a, 0x2a3a5a]), cx + 5.6, .35 + k * .55, cz + .7 + i * .5))),
        // banco con diana y taburetes, y felpudo en la entrada
        caja(.08, 1.6, 1.6, 0xe8e0d0, cx - 5.94, 1.6, cz + 2.5), cil(.6, .6, .02, 0xc0392b, cx - 5.9, 1.6, cz + 2.5, 24).rotateZ(Math.PI / 2).translate(0, 0, 0), cil(.4, .4, .025, 0xf4f4f4, 0, 0, 0, 24).rotateZ(Math.PI / 2).translate(cx - 5.89, 1.6, cz + 2.5), cil(.2, .2, .03, 0xc0392b, 0, 0, 0, 20).rotateZ(Math.PI / 2).translate(cx - 5.88, 1.6, cz + 2.5),
        ...[-1.5, 1.5].map((a) => cil(.2, .2, .06, 0x1a1a1e, cx + a, .7, cz - .9, 12)), ...[-1.5, 1.5].map((a) => cil(.03, .03, .7, 0xb8b8c4, cx + a, .35, cz - .9, 6)),
        caja(2, .02, 1.2, 0x3a2a22, cx, .01, cz + 3.6), caja(11.9, .3, .3, 0x2a2a30, cx, 3.05, cz - 4.3)];
      G.add(malla(junta(D), MAT_BRILLO)); muro(cx + 5.4, cx + 6, cz + .3, cz + 3.6);
      G.add(new THREE.Mesh(junta(caja(6, .03, .05, 0xffffff, cx, .96, cz - 1.64)), neon(0xffb070, 2)));
      cartel(G, (g, w, h) => { g.fillStyle = '#e8dcc0'; g.fillRect(0, 0, w, h); g.fillStyle = '#2a2a30'; g.beginPath(); g.ellipse(w / 2, h * .45, w * .28, h * .36, 0, 0, 7); g.fill(); g.strokeStyle = '#e8dcc0'; g.lineWidth = 3; for (let i = 1; i < 5; i++) { g.beginPath(); g.ellipse(w / 2, h * .45, w * .07 * i, h * .09 * i, 0, 0, 7); g.stroke(); } g.fillStyle = '#c0392b'; g.font = '700 26px Fredoka'; g.textAlign = 'center'; g.fillText('CAMPO DE TIRO', w / 2, h * .93); }, .9, 1.25, cx - 5.97, 1.7, cz - 1.5, Math.PI / 2);
      cartel(G, (g, w, h) => { g.fillStyle = '#1a1a1e'; g.fillRect(0, 0, w, h); g.fillStyle = '#ff8a3a'; g.font = '700 30px Fredoka'; g.textAlign = 'center'; g.fillText('SOLO MAYORES', w / 2, h * .4); g.fillStyle = '#e8e8e8'; g.font = '500 20px Fredoka'; g.fillText('Licencia en vigor', w / 2, h * .65); }, 1.1, .6, cx + 3.2, 2.2, cz + 4.47, Math.PI); }
    // fachada en la calle
    const f = letrero('ARMERÍA', '#ff8a3a', { alto: .9 }); f.position.set(15.45, 4.2, 12); f.rotation.y = -Math.PI / 2; mapaG.add(f);
    mapaG.add(malla(junta(caja(.1, 2.6, 1.8, 0x2a1a14, 15.5, 1.3, 12), caja(.12, .2, 5, 0x1a1a1e, 15.5, 3.3, 12)))); }
  /* ---------- 24 horas ---------- */
  { const { cx, cz } = TIENDAS.super, G = new THREE.Group(); escena.add(G); R.super = { G };
    sala(G, cx, cz, 12, 9, 3, suelo('#e8e8e8', '#d0d0d4'), new THREE.MeshStandardMaterial({ color: 0xf0f0ea, roughness: .9 }), 0xf4f4f4);
    const S = []; for (const x of [-3.5, 0, 3.5]) { S.push(caja(.6, 1.8, 4.5, 0xe8e8ec, cx + x, .9, cz + .3)); for (let y = 0; y < 4; y++) for (let k = 0; k < 9; k++) for (const s of [-1, 1]) S.push(caja(.22, .3, .4, azar([0xe83a2a, 0x2a8ae8, 0xf2c12e, 0x3ac86a, 0xff8a2a, 0xe86ab0]), cx + x + s * .4, .35 + y * .45, cz - 1.6 + k * .48)); muro(cx + x - .45, cx + x + .45, cz - 2, cz + 2.6); }
    S.push(caja(3, 1, .8, 0x3a6ac8, cx - 3.5, .5, cz - 3.6), caja(.5, .4, .4, 0x2a2a30, cx - 3, 1.2, cz - 3.6)); muro(cx - 5, cx - 2, cz - 4, cz - 3.2);
    G.add(malla(junta(...S), MAT)); for (let i = 0; i < 3; i++) { const fr = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.2, .05), neon(0xbfe8ff, .9)); fr.position.set(cx + 1.6 + i * 1.45, 1.25, cz - 4.45); G.add(fr); }
    dependiente(G, cx - 3.5, cz - 4.2, { arriba: 'camiseta', ropa: 0x3a8a3a });
    { const D = [];
      // neveras: marco, baldas y botellas detrás del cristal
      for (let i = 0; i < 3; i++) { const x = cx + 1.6 + i * 1.45; D.push(...[-.7, .7].map((a) => caja(.08, 2.5, .6, 0xd8d8dc, x + a, 1.25, cz - 4.2)), caja(1.48, .22, .6, 0xd8d8dc, x, 2.39, cz - 4.2), caja(1.48, .3, .6, 0xd8d8dc, x, .15, cz - 4.2), caja(.03, 2, .03, 0xb8b8c0, x + .62, 1.25, cz - 3.9), ...[.5, 1, 1.5, 2].map((y) => caja(1.3, .03, .4, 0xb8b8c0, x, y, cz - 4.15)));
        for (const y of [.5, 1, 1.5, 2]) for (let k = 0; k < 7; k++) D.push(cil(.05, .05, .32, azar([0xc0392b, 0x2a6ac8, 0x3ac86a, 0xf2c12e, 0xff8a2a, 0x1a1a1e]), x - .54 + k * .18, y + .17, cz - 4.1, 8)); }
      // caja registradora, expositor de chicles, revistero y arcón de helados
      D.push(caja(.5, .3, .4, 0x2a2a30, cx - 4.1, 1.15, cz - 3.6), caja(.4, .2, .03, 0x111111, cx - 4.1, 1.42, cz - 3.4), caja(.6, .5, .3, 0xe83a2a, cx - 2.4, 1.25, cz - 3.45), ...Array.from({ length: 8 }, (_, i) => caja(.12, .1, .05, azar([0xf2c12e, 0x3ac86a, 0xe86ab0]), cx - 2.6 + (i % 4) * .14, 1.15 + (i >> 2) * .15, cz - 3.29)),
        caja(.4, 1.5, 1.2, 0xe8e8ec, cx - 5.75, .75, cz + 2.6), ...Array.from({ length: 8 }, (_, i) => caja(.04, .35, .28, azar([0xe83a2a, 0x2a8ae8, 0xf2c12e, 0x222222]), cx - 5.5, .45 + (i >> 1) * .32, cz + 2.2 + (i % 2) * .55).rotateZ(0)),
        caja(2.2, .85, .9, 0xf4f4f4, cx + 4.4, .43, cz + 3.4), caja(2.1, .02, .8, 0x9ac8e8, cx + 4.4, .87, cz + 3.4),
        ...[-3.5, 0, 3.5].map((x) => caja(1.2, .32, .02, 0x2a8a3a, cx + x, 2.5, cz - 2.22)), ...[-3.5, 0, 3.5].map((x) => cil(.01, .01, .45, 0x8a8a94, cx + x, 2.78, cz - 2.2, 4)));
      G.add(malla(junta(D), MAT_BRILLO)); muro(cx - 6, cx - 5.4, cz + 1.9, cz + 3.3); muro(cx + 3.2, cx + 5.6, cz + 2.9, cz + 4);
      ['BEBIDAS', 'SNACKS', 'HOGAR'].forEach((n, i) => { const l = letrero(n, '#ffffff', { alto: .26, fuente: '700 110px "Fredoka", system-ui' }); l.position.set(cx - 3.5 + i * 3.5, 2.5, cz - 2.18); G.add(l); }); }
    G.add(letrero('24 HORAS', '#3aff6a', { alto: .5 }).translateX(cx).translateY(2.6).translateZ(cz - 4.35)); }
  /* ---------- boutique ---------- */
  { const { cx, cz } = TIENDAS.ropa, G = new THREE.Group(); escena.add(G); R.ropa = { G };
    sala(G, cx, cz, 12, 9, 3.4, new THREE.MeshStandardMaterial({ color: 0xd8c8b0, roughness: .3 }), new THREE.MeshStandardMaterial({ color: 0xf4e8f0, roughness: .9 }), 0xfaf0f4);
    const S = []; for (const z of [-1, 2]) for (const s of [-1, 1]) { const x = cx + s * 3.5; S.push(cil(.03, .03, 3, 0xc8c8d0, x, 1.5, z + cz).rotateZ(0), caja(3, .04, .04, 0xc8c8d0, x, 1.6, cz + z)); for (let i = 0; i < 9; i++) S.push(caja(.08, .7, .45, azar(ROPAS), x - 1.3 + i * .32, 1.2, cz + z)); muro(x - 1.5, x + 1.5, cz + z - .3, cz + z + .3); }
    S.push(caja(2.6, 1, .7, 0xf2f2f2, cx, .5, cz - 3.4)); muro(cx - 1.3, cx + 1.3, cz - 3.8, cz - 3); G.add(malla(junta(...S), MAT_BRILLO));
    for (const [x, z] of [[-4.6, -3.6], [4.6, -3.6]]) { const m = crearPersona({ ...aspecto(x < 0 ? .1 : .9), piel: 0xf2f2f2, pelo: 0xf2f2f2, peinado: 'rapado' }); m.g.position.set(cx + x, 0, cz + z); G.add(m.g); m.animar(0, 0, 0, 0); muro(cx + x - .3, cx + x + .3, cz + z - .3, cz + z + .3); }
    dependiente(G, cx, cz - 4.1, { chica: true, arriba: 'vestido', ropa: 0x1a1a1e, peinado: 'mono' });
    { const D = [];
      // alfombra redonda, puf, plantas, zapatero y baldas con bolsos
      D.push(cil(2.2, 2.2, .02, 0xe8c8d8, cx, .01, cz + .6, 40), cil(.55, .55, .45, 0xff8ad8, cx, .23, cz + .6, 24), cil(.5, .5, .04, 0xffb8e8, cx, .47, cz + .6, 24));
      for (const x of [-5.5, 5.5]) D.push(cil(.28, .22, .55, 0xf4f4f4, cx + x, .28, cz + 4, 14), esf(.45, 0x3a6a3a, cx + x, .95, cz + 4, 1, 1.4, 1, 10));
      for (let k = 0; k < 4; k++) { D.push(caja(3, .04, .4, 0xf4f4f4, cx - 3.6, .5 + k * .5, cz - 4.25)); for (let i = 0; i < 6; i++) D.push(k < 2 ? caja(.3, .12, .14, azar([0x1a1a1e, 0xf4f4f4, 0xc0392b, 0xd8b45a]), cx - 4.8 + i * .48, .58 + k * .5, cz - 4.2) : caja(.32, .26, .14, azar([0xff8ad8, 0x1a1a1e, 0xd8b45a, 0x8a3a3a]), cx - 4.8 + i * .48, .65 + k * .5, cz - 4.2)); }
      // espejo de cuerpo entero con marco dorado y riel de focos en el techo
      D.push(caja(.06, 2.5, 1.5, 0xd8b45a, cx + 5.93, 1.3, cz - 2), caja(12, .06, .06, 0x2a2a30, cx, 3.3, cz - 1), ...Array.from({ length: 6 }, (_, i) => cil(.07, .09, .2, 0x2a2a30, cx - 5 + i * 2, 3.17, cz - 1, 10)));
      D.push(caja(2.8, .06, .8, 0xd8b45a, cx, 1.03, cz - 3.4));
      G.add(malla(junta(D), MAT_BRILLO)); muro(cx - .6, cx + .6, cz, cz + 1.2);
      const espT = textura(128, 256, (g, w, h) => { const r = g.createLinearGradient(0, 0, w, h); r.addColorStop(0, '#c8d4e0'); r.addColorStop(.5, '#eef4fa'); r.addColorStop(1, '#a8b8c8'); g.fillStyle = r; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.moveTo(20, 0); g.lineTo(50, 0); g.lineTo(0, 80); g.lineTo(0, 30); g.fill(); });
      const esp = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2.3), new THREE.MeshBasicMaterial({ map: espT, color: 0xd0d0d0 })); esp.position.set(cx + 5.84, 1.3, cz - 2); esp.rotation.y = -Math.PI / 2; G.add(esp);
      G.add(new THREE.Mesh(junta(...Array.from({ length: 6 }, (_, i) => cil(.06, .06, .01, 0xffffff, cx - 5 + i * 2, 3.06, cz - 1, 10))), neon(0xfff0e0, 3)));
      const L2 = letrero('NUEVA COLECCIÓN', '#ff8ad8', { alto: .3, fuente: '700 110px "Fredoka", system-ui' }); L2.position.set(cx - 3.6, 2.7, cz - 4.4); G.add(L2); }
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
      { zona: 'calle', x: -2, z: 6.4, r: 2, txt: () => 'Entrar en el 24 horas', sub: () => 'Bebidas, comida, herramientas', usar: () => salir('super', true) },
      { zona: 'calle', x: 25.8, z: -6.4, r: 2, txt: () => 'Entrar en la Boutique', sub: () => `Ropa para entrar en NOVA · tu estilo: ${P.estilo}`, usar: () => salir('ropa', true) },
      { zona: 'armeria', x: 300, z: 304, r: 1.5, txt: () => 'Salir a la calle', usar: () => salir('armeria') },
      { zona: 'armeria', x: 300, z: 298.9, r: 2.2, txt: () => 'Mostrador', sub: () => 'Armas y munición', usar: armeria },
      { zona: 'super', x: 400, z: 304, r: 1.5, txt: () => 'Salir a la calle', usar: () => salir('super') },
      { zona: 'super', x: 396.5, z: 297.6, r: 2, txt: () => 'Caja', sub: () => 'Bebidas, comida, herramientas', usar: kiosco },
      { zona: 'ropa', x: 500, z: 304, r: 1.5, txt: () => 'Salir a la calle', usar: () => salir('ropa') },
      { zona: 'ropa', x: 500, z: 298.1, r: 2.2, txt: () => 'Probador y caja', sub: () => `Tu estilo: ${P.estilo}`, usar: () => boutique(rehacer) },
    ],
    actualizar(t) { for (const a of anim) a(t); } };
}
