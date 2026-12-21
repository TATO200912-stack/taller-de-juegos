// La ciudad grande alrededor de la avenida: avenidas norte y sur, tres calles que cruzan, callejones,
// el parque, el concesionario, el polígono con las naves, la gasolinera y los bordes con rascacielos.
import * as THREE from 'three';
import { pinta, caja, cil, esf, junta, malla, MAT, MAT_BRILLO, neon, textura, letrero, azar, entre } from './base.js';
import { muro, CRUCES, fachada, T_ASF, T_ACERA } from './ciudad.js';
import { crearPersona } from './gente.js';

export const AVENIDAS = [-40, 40];
export const LIMITE = { x0: -100, x1: 100, z0: -84, z1: 84 };
/** Tramos de carretera (para la policía y el minimapa). */
export const RING = { x0: -160, x1: 106, z0: -88, z1: 88 };
export const CALLES = [{ x0: -98, x1: 106, z0: -3, z1: 3 }, ...AVENIDAS.map((z) => ({ x0: -160, x1: 106, z0: z - 3, z1: z + 3 })), ...CRUCES.map((x) => ({ x0: x - 3, x1: x + 3, z0: -88, z1: 88 })),
  { x0: -160, x1: 106, z0: -91, z1: -85 }, { x0: -160, x1: 106, z0: 85, z1: 91 }, { x0: -163, x1: -157, z0: -88, z1: 88 }, { x0: 103, x1: 109, z0: -88, z1: 88 }];
export const LUGARES = {};
const X_INT = [[-100, -49], [-41, 4], [12, 66], [74, 100]], Z_INT = [[-84, -44], [-36, -4], [4, 36], [44, 84]];

export function crearMapa(escena, G0) {
  const G = new THREE.Group(); G0.add(G); const MATS_LUZ = [], aparcados = [], anim = [], ACERA = [];
  // suelo de asfalto para toda la ciudad
  const ta = T_ASF.clone(); ta.needsUpdate = true; ta.repeat.set(38, 24);
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(300, 190).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: ta, roughness: .55, color: 0xc8c8cc })); suelo.position.set(-27, -.012, 0); suelo.receiveShadow = true; G.add(suelo);
  // materiales de fachada (los comparten muchos edificios)
  const COL = ['#b8826a', '#c8b08a', '#8a6a5a', '#d8c8b0', '#a85a4a', '#9aa0a8', '#c89a6a', '#7a8a9a', '#e0d4c0', '#6a5a6a'];
  const techo = new THREE.MeshStandardMaterial({ color: 0x4a4a50, roughness: .9 }), pool = {};
  const matFachada = (pisos, k) => { const key = pisos + '-' + k; if (!pool[key]) { const { map, luz } = fachada(COL[k], pisos, 4, 900 + pisos * 31 + k * 7); const m = new THREE.MeshStandardMaterial({ map, emissiveMap: luz, emissive: 0xffffff, emissiveIntensity: 0, roughness: .85 }); MATS_LUZ.push(m); pool[key] = m; } return pool[key]; };
  const TECHOS = [];
  const edificio = (x0, x1, z0, z1, pisos) => { const w = x1 - x0, d = z1 - z0, h = pisos * 3.2 + 1.2, m = matFachada(pisos, Math.random() * COL.length | 0);
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [m, m, techo, techo, m, m]); b.position.set((x0 + x1) / 2, h / 2, (z0 + z1) / 2); b.castShadow = b.receiveShadow = true; G.add(b); muro(x0, x1, z0, z1);
    // planta baja oscura con escaparate y detalles en el tejado
    TECHOS.push(caja(w + .1, 3.2, d + .1, azar([0x5a5a62, 0x6a5a52, 0x4e5e5e, 0x6a6258]), (x0 + x1) / 2, 1.6, (z0 + z1) / 2), caja(w + .3, .25, d + .3, 0xd8d0c0, (x0 + x1) / 2, 3.3, (z0 + z1) / 2));
    if (w > 6 && d > 6) TECHOS.push(caja(1.6, 1, 1.2, 0x8a8a90, x0 + w * .3, h + .5, z0 + d * .4), caja(1, 1.6, 1, 0x6a6a70, x0 + w * .7, h + .8, z0 + d * .6), cil(.6, .6, 1.4, 0x9a9aa0, x0 + w * .55, h + .7, z0 + d * .25, 10));
    return b; };
  const acera = (x0, x1, z0, z1) => { const t = T_ACERA.clone(); t.needsUpdate = true; t.repeat.set((x1 - x0) / 3.3, (z1 - z0) / 3.3); ACERA.push([x0, x1, z0, z1]); const a = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, .15, z1 - z0), new THREE.MeshStandardMaterial({ map: t, roughness: .75 })); a.position.set((x0 + x1) / 2, .075, (z0 + z1) / 2); a.receiveShadow = true; G.add(a); };
  /** Rellena un rectángulo con edificios de varias alturas. */
  const rellena = (x0, x1, z0, z1, pmin = 3, pmax = 9) => { const pz = z1 - z0 > 24 ? [z0, (z0 + z1) / 2, z1] : [z0, z1];
    for (let j = 0; j < pz.length - 1; j++) { let x = x0; while (x < x1 - .5) { let w = entre(9, 17); if (x + w > x1 - 5) w = x1 - x; edificio(x, x + w, pz[j], pz[j + 1], pmin + (Math.random() * (pmax - pmin + 1) | 0)); x += w; } } };

  /* ---------- manzanas ---------- */
  for (const [bx0, bx1] of X_INT) for (const [bz0, bz1] of Z_INT) {
    const principal = bz0 === -36 || bz0 === 4, ix0 = bx0 + (bx0 > -100 ? 3.5 : 0), ix1 = bx1 - (bx1 < 100 ? 3.5 : 0);
    if (principal) { // detrás de la avenida: callejón y edificios que dan a la avenida norte o sur
      const s = bz0 > 0 ? 1 : -1, zA = s * 17.5, zB = s * 22.5, zC = s * 32.5, zD = s * 36; acera(bx0, bx1, Math.min(zA, zD), Math.max(zA, zD));
      rellena(ix0, ix1, Math.min(zB, zC), Math.max(zB, zC), 3, 8);
      // en el callejón: contenedores y una farola pobre
      const zc = s * 20; G.add(malla(junta(caja(1.8, 1.2, 1, 0x2a5a3a, ix0 + 6, .75, zc + s * 1.6), caja(1.9, .1, 1.1, 0x1a3a2a, ix0 + 6, 1.4, zc + s * 1.6), caja(1.4, .9, 1, 0x5a5a62, ix1 - 8, .6, zc - s * 1.6))));
      muro(ix0 + 5.1, ix0 + 6.9, zc + s * 1.6 - .5, zc + s * 1.6 + .5);
      continue;
    }
    acera(bx0, bx1, bz0, bz1);
    const iz0 = bz0 + (bz0 > -84 ? 3.5 : 0), iz1 = bz1 - (bz1 < 84 ? 3.5 : 0);
    if (bx0 === 12 && bz0 === 44) continue; // concesionario
    if (bx0 === -41 && bz0 === 44) continue; // parque
    if (bx0 === 12 && bz0 === -84) continue; // polígono
    if (bx0 === -41 && bz0 === -84) continue; // gasolinera
    rellena(ix0, ix1, iz0, iz1, bz0 === -84 || bz0 === 44 ? 4 : 3, bz0 === 44 ? 12 : 9);
  }
  // los barrios de fuera de la circunvalación se crean más abajo (crearBarrios)

  /* ---------- farolas, árboles y marcas en las calles nuevas ---------- */
  const FAR = [], ARB = [], MARCAS = [], bombilla = neon(0xffd090, 3), pozos = [];
  const pozoT = textura(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,200,130,.55)'); r.addColorStop(1, 'rgba(255,200,130,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
  const matPozo = new THREE.MeshBasicMaterial({ map: pozoT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
  const BOMB = [];
  const farola = (x, z, nx, nz) => { FAR.push(cil(.07, .1, 5.5, 0x2a2e34, x, 2.75, z), cil(.13, .13, .3, 0x2a2e34, x, .15, z)); BOMB.push(esf(.2, 0xffffff, x + nx * 1.1, 5.3, z + nz * 1.1, 1, .6, 1, 10)); FAR.push(caja(Math.abs(nx) * 1.2 + .06, .06, Math.abs(nz) * 1.2 + .06, 0x2a2e34, x + nx * .55, 5.4, z + nz * .55)); const p = new THREE.Mesh(new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), matPozo); p.position.set(x + nx * 1.1, .17, z + nz * 1.1); G.add(p); muro(x - .15, x + .15, z - .15, z + .15); };
  const arbol = (x, z) => { ARB.push(caja(1.2, .12, 1.2, 0x5a4a3a, x, .16, z), cil(.08, .12, 3, 0x5a3e2a, x, 1.6, z)); const k = Math.random(); ARB.push(esf(1.1, 0x2f5a2f, x, 3.6, z, 1, .9, 1, 10), esf(.8, k < .5 ? 0x3a6a32 : 0x2a5a2a, x + .5, 4.1, z + .3, 1, 1, 1, 9), esf(.7, 0x2a4a28, x - .5, 3.9, z - .3, 1, 1, 1, 9)); muro(x - .3, x + .3, z - .3, z + .3); };
  for (const zc of AVENIDAS) { for (let x = -92; x < 96; x += 14) { if (CRUCES.some((c) => Math.abs(x - c) < 8)) continue; for (const s of [1, -1]) { farola(x, zc + s * 4.5, 0, -s); if ((x / 14 | 0) % 2) arbol(x + 7, zc + s * 4.7); } }
    for (let x = -96; x < 100; x += 6) if (!CRUCES.some((c) => Math.abs(x - c) < 4.5)) MARCAS.push(caja(3, .01, .15, 0xd8d4c8, x, .005, zc)); }
  for (const xc of CRUCES) for (let z = -80; z < 82; z += 14) { if ([0, ...AVENIDAS].some((a) => Math.abs(z - a) < 8)) continue; for (const s of [1, -1]) farola(xc + s * 4.5, z, -s, 0);
    for (let z2 = z; z2 < z + 14; z2 += 6) if (![0, ...AVENIDAS].some((a) => Math.abs(z2 - a) < 4.5)) MARCAS.push(caja(.15, .01, 3, 0xd8d4c8, xc, .005, z2)); }
  // pasos de cebra en todos los cruces
  for (const xc of CRUCES) for (const zc of [0, ...AVENIDAS]) for (const s of [1, -1]) { for (let i = 0; i < 7; i++) MARCAS.push(caja(.5, .012, 2.6, 0xe8e4d8, xc - 3 + i, .006, zc + s * 5.6)); for (let i = 0; i < 7; i++) MARCAS.push(caja(2.6, .012, .5, 0xe8e4d8, xc + s * 5.6, .006, zc - 3 + i)); }
  /* ==================== LOS BARRIOS DE FUERA ==================== */
  const plano = (x0, x1, z0, z1, mat, y = .005) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), mat); m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); m.receiveShadow = true; G.add(m); return m; };
  const tex = (c1, c2, n, rep) => { const t = textura(256, 256, (g, w, h) => { g.fillStyle = c1; g.fillRect(0, 0, w, h); for (let i = 0; i < n; i++) { g.fillStyle = c2; g.globalAlpha = Math.random() * .5; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 3, 2 + Math.random() * 3); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); return t; };
  const B = [];
  // líneas y farolas de la circunvalación
  for (let x = -156; x < 104; x += 6) { if (!CRUCES.some((c) => Math.abs(x - c) < 5)) for (const z of [-88, 88]) MARCAS.push(caja(3, .01, .15, 0xd8d4c8, x, .006, z)); }
  for (let z = -84; z < 86; z += 6) { if (![0, ...AVENIDAS].some((a) => Math.abs(z - a) < 5)) for (const x of [-160, 106]) MARCAS.push(caja(.15, .01, 3, 0xd8d4c8, x, .006, z)); }
  for (const x of [-140, -110, -80, -20, 30, 90]) for (const z of [-92.5, 92.5]) farola(x, z, 0, z > 0 ? -1 : 1);

  /* ---------- La Colonia (oeste): bloques de pisos y una cancha ---------- */
  acera(-156, -104, 44, 84); rellena(-156, -104, 47.5, 84, 4, 6); acera(-156, -104, -84, -44); rellena(-156, -104, -84, -66, 4, 6); rellena(-156, -147, -33, 33, 3, 5); acera(-156, -146, -36, 36);
  { const cx = -130, cz = -55; plano(-150, -110, -63, -47, new THREE.MeshStandardMaterial({ color: 0x2a6a4a, roughness: .8 }), .16);
    B.push(caja(32, .02, .15, 0xf2f2f2, cx, .17, cz - 6), caja(32, .02, .15, 0xf2f2f2, cx, .17, cz + 6), caja(.15, .02, 12, 0xf2f2f2, cx, .17, cz), caja(.15, .02, 12, 0xf2f2f2, cx - 16, .17, cz), caja(.15, .02, 12, 0xf2f2f2, cx + 16, .17, cz));
    for (const s of [-1, 1]) { B.push(cil(.08, .08, 3.2, 0x8a8a90, cx + s * 15, 1.6, cz), caja(.1, 1, 1.6, 0xf2f2f2, cx + s * 14.6, 3.1, cz), cil(.25, .25, .05, 0xff6a1a, cx + s * 14.2, 2.8, cz, 12)); muro(cx + s * 15 - .1, cx + s * 15 + .1, cz - .1, cz + .1); }
    for (let x = -150; x <= -110; x += 2) B.push(cil(.04, .04, 3, 0x6a6a70, x, 1.5, -63), cil(.04, .04, 3, 0x6a6a70, x, 1.5, -47)); B.push(caja(40, .05, .05, 0x6a6a70, cx, 3, -63), caja(40, .05, .05, 0x6a6a70, cx, 3, -47));
    muro(-150, -110, -63.2, -62.8); muro(-150, -136, -47.2, -46.8); muro(-124, -110, -47.2, -46.8);
    const l = letrero('LA COLONIA', '#ffb03a', { alto: .9 }); l.position.set(-130, 4, -46.6); l.rotation.y = Math.PI; G.add(l); }
  LUGARES.colonia = { x: -130, z: -45 };

  /* ---------- Las Colinas (norte): chalets, piscinas y la mansión ---------- */
  const cesped = new THREE.MeshStandardMaterial({ map: tex('#4a8a3a', '#2a5a22', 5000, [40, 12]), roughness: 1 }); plano(-176, 152, 92, 160, cesped, .01);
  const calleN = new THREE.MeshStandardMaterial({ map: T_ASF, roughness: .55, color: 0xc8c8cc }); for (const x of CRUCES) plano(x - 4, x + 4, 92, 150, calleN, .02); plano(-160, 106, 146, 154, calleN, .02);
  const agua = new THREE.MeshStandardMaterial({ color: 0x3ab0e8, roughness: .05, metalness: .2, emissive: 0x0a3a5a, emissiveIntensity: .4 });
  const chalet = (cx, cz, giro) => { const w = entre(9, 13), d = entre(8, 10), c = azar([0xf2ece0, 0xe8d8c0, 0xf8f4ee, 0xd8e0e8, 0xf0d8c8]), teja = azar([0xb8582a, 0x8a3a2a, 0x5a5a62]);
    const P2 = [caja(w, 3.2, d, c, 0, 1.6, 0), caja(w * .6, 3, d * .8, c, -w * .15, 4.6, 0), caja(w + .3, .2, d + .3, 0xffffff, 0, 3.2, 0), caja(1.4, 2.2, .1, 0x5a3a2a, 0, 1.1, d / 2 + .02), caja(2.4, 1.2, .1, 0x9ac8e8, w * .3, 1.8, d / 2 + .02), caja(2.4, 1.2, .1, 0x9ac8e8, -w * .3, 1.8, d / 2 + .02), caja(1.8, 1.1, .1, 0x9ac8e8, -w * .15, 4.8, d * .4 + .02)];
    P2.push(pinta(new THREE.CylinderGeometry(d * .48, d * .48, w * .64, 3, 1).rotateZ(Math.PI / 2).scale(1, .5, 1).translate(-w * .15, 6.6, 0), teja));
    P2.push(...Array.from({ length: 12 }, (_, i) => caja(.9, .9, .9, 0x2a6a2a, -w / 2 - 3 + i * ((w + 6) / 11), .45, d / 2 + 6)));
    B.push(junta(...P2).rotateY(giro).translate(cx, 0, cz)); const s = Math.cos(giro) > 0 ? 1 : -1; plano(cx + w * .25 - 3.5, cx + w * .25 + 3.5, cz + s * (d / 2 + 3.2) - 2, cz + s * (d / 2 + 3.2) + 2, agua, .03);
    muro(cx - w / 2, cx + w / 2, cz - d / 2, cz + d / 2); };
  for (const [x0, x1] of [[-156, -49], [12, 66], [74, 104]]) for (let x = x0 + 9; x < x1 - 6; x += 18) { chalet(x, 104, 0); chalet(x, 133, Math.PI); arbol(x + 9, 118); }
  { const cx = -18.5, cz = 118; // la mansión de Don Ernesto
    B.push(caja(30, 7, 16, 0xf8f4ee, cx, 3.5, cz), caja(20, 3.5, 12, 0xf8f4ee, cx, 8.75, cz), caja(31, .5, 17, 0xd8d0c0, cx, 7.2, cz), caja(21, .5, 13, 0x5a5a62, cx, 10.7, cz), ...[-8, -4, 0, 4, 8].map((o) => cil(.45, .45, 7, 0xffffff, cx + o, 3.5, cz - 9.5, 14)), caja(20, .4, 3, 0xf2f2f2, cx, 7.1, cz - 9.6), caja(3, 3.4, .15, 0x3a2a1a, cx, 1.7, cz - 8.05));
    for (let i = 0; i < 6; i++) B.push(caja(2.6, 1.8, .1, 0x9ac8e8, cx - 12 + i * 4.8, 4.6, cz - 8.05), caja(2.6, 1.6, .1, 0x9ac8e8, cx - 12 + i * 4.8, 1.8, cz - 8.05));
    for (const s of [-1, 1]) B.push(caja(19, 2.4, .6, 0xe8e0d0, cx + s * 12.5, 1.2, 94.5), caja(19, .3, .8, 0xd8d0c0, cx + s * 12.5, 2.5, 94.5)); muro(cx - 22, cx - 3, 94.2, 94.8); muro(cx + 3, cx + 22, 94.2, 94.8); muro(cx - 15, cx + 15, cz - 8, cz + 8);
    for (const s of [-1, 1]) B.push(caja(1, 3.4, 1, 0xd8d0c0, cx + s * 3.2, 1.7, 94.5), esf(.5, 0xffd23a, cx + s * 3.2, 3.7, 94.5));
    B.push(cil(3, 3.2, .6, 0xe8e0d0, cx, .3, 102, 24), cil(.4, .5, 2.2, 0xe8e0d0, cx, 1.4, 102, 12)); plano(cx - 2.6, cx + 2.6, 99.4, 104.6, agua, .62); muro(cx - 3.2, cx + 3.2, 98.8, 105.2);
    plano(cx - 10, cx + 10, cz + 9, cz + 15, agua, .04);
    const l = letrero('VILLA SALGADO', '#ffd23a', { alto: .7 }); l.position.set(cx, 3.4, 94.1); l.rotation.y = Math.PI; G.add(l);
    for (const [x, z] of [[-38, 100], [1, 100], [-38, 136], [1, 136], [-30, 108], [-7, 108]]) arbol(x, z);
    LUGARES.mansion = { x: cx, z: 96 }; }

  /* ---------- el puerto (sur): contenedores, grúas y un barco ---------- */
  plano(-176, 112, -127, -92, new THREE.MeshStandardMaterial({ map: tex('#7a7a80', '#5a5a60', 6000, [30, 4]), roughness: .9 }), .01);
  for (let x = -150; x < -10; x += 7.5) for (let z = -120; z < -98; z += 3.2) { if ((z > -111 && z < -107) || Math.random() < .15) continue; const n = 1 + (Math.random() * 3 | 0), c = azar([0xc0392b, 0x2a5aa8, 0x2f8a4a, 0xe8b23a, 0xe86a1a, 0x8a8a94, 0x6a2a8a]);
    for (let k = 0; k < n; k++) B.push(caja(6, 2.5, 2.6, k ? azar([c, 0x2a5aa8, 0xc0392b, 0xe8b23a]) : c, x, 1.25 + k * 2.55, z), ...[-2, -1, 0, 1, 2].map((o) => caja(.08, 2.3, 2.62, 0x111111, x + o * 1.1, 1.25 + k * 2.55, z))); muro(x - 3, x + 3, z - 1.3, z + 1.3); }
  for (const gx of [10, 45, 80]) { const am = 0xf2c12e; B.push(caja(1, 26, 1, am, gx - 6, 13, -118), caja(1, 26, 1, am, gx + 6, 13, -118), caja(1, 26, 1, am, gx - 6, 13, -128), caja(1, 26, 1, am, gx + 6, 13, -128), caja(14, 2, 2, am, gx, 26, -118), caja(14, 2, 2, am, gx, 26, -128), caja(3, 2, 40, am, gx, 28, -132), caja(4, 3, 4, 0x2a2a30, gx, 26.5, -126)); for (const a of [-6, 6]) muro(gx + a - .5, gx + a + .5, -118.5, -117.5); }
  B.push(caja(34, 9, 14, 0x8a9098, 35, 4.5, -103), caja(34.4, .6, 14.4, 0x5a6068, 35, 9.2, -103), caja(6, 5, .1, 0x3a3a40, 35, 2.5, -95.9)); muro(18, 52, -110, -96);
  { const sl = letrero('PUERTO', '#3ad8ff', { alto: 1.1 }); sl.position.set(35, 7.5, -95.8); G.add(sl); }
  for (let x = -170; x < 112; x += 8) B.push(cil(.25, .3, .6, 0x2a2a2e, x, .3, -126.4, 8));
  B.push(caja(70, 7, 14, 0x8a1a1a, 45, 1, -136), caja(16, 9, 12, 0xf2f2f2, 70, 9, -136), caja(4, 5, 4, 0x1a1a1e, 70, 16, -136)); for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) B.push(caja(6, 2.5, 2.6, azar([0xc0392b, 0x2a5aa8, 0xe8b23a]), 22 + i * 9, 5.8 + k * 2.6, -136));
  muro(-176, 112, -128, -126.8); muro(-178, -176, -127, 160); muro(152, 154, 92, 160);
  LUGARES.puerto = { x: 35, z: -94 };

  /* ---------- la playa (este): paseo, arena, chiringuito y muelle ---------- */
  acera(110, 116, -88, 92); plano(116, 152, -127, 150, new THREE.MeshStandardMaterial({ map: tex('#e8d4a0', '#c8b080', 5000, [8, 40]), roughness: 1 }), .02);
  const palmera = (x, z) => { B.push(cil(.15, .25, 6, 0x8a6a3a, x, 3, z, 8)); for (let i = 0; i < 6; i++) B.push(caja(2.8, .08, .6, 0x2f7a2f, 0, 0, 0).rotateZ(-.4).translate(1.3, 0, 0).rotateY(i / 6 * Math.PI * 2).translate(x, 6, z)); muro(x - .3, x + .3, z - .3, z + .3); };
  for (let z = -84; z < 90; z += 12) { palmera(113, z); farola(116.5, z + 6, 1, 0); }
  for (let i = 0; i < 18; i++) { const x = entre(122, 146), z = entre(-80, 140); if (Math.abs(z - 20) < 12 && x < 136) continue; const c = azar([0xe83a2a, 0x2a8ae8, 0xf2c12e, 0x3ac86a, 0xffffff]); B.push(cil(.04, .04, 2.4, 0xdddddd, x, 1.2, z, 6), pinta(new THREE.ConeGeometry(1.3, .5, 10).translate(x, 2.45, z), c), caja(.7, .12, 1.8, 0xf2f2f2, x + 1.1, .25, z)); }
  { const cx = 128, cz = 20; B.push(caja(10, 3.2, 7, 0xc89a5a, cx, 1.6, cz), caja(11, .3, 8, 0x8a5a2a, cx, 3.35, cz), caja(9, 1.1, .6, 0x6a4a2a, cx, .55, cz - 3.8), ...[[-5, -4], [5, -4], [-5, 4], [5, 4]].map(([a, b]) => cil(.15, .15, 3.3, 0x6a4a2a, cx + a, 1.65, cz + b, 8)));
    for (const [a, b] of [[-3, -7], [0, -8], [3, -7], [-2, -10], [2, -10]]) B.push(cil(.5, .5, .06, 0xf2f2f2, cx + a, .9, cz + b, 12), cil(.05, .05, .9, 0x2a2a2e, cx + a, .45, cz + b, 6));
    muro(cx - 5, cx + 5, cz - 3.5, cz + 3.5); const l = letrero('CHIRINGUITO EL FARO', '#ff8ad8', { alto: .6 }); l.position.set(cx, 4, cz - 4.1); G.add(l);
    const luzC = new THREE.PointLight(0xff8ad8, 10, 16, 1.5); luzC.position.set(cx, 3, cz - 6); G.add(luzC); LUGARES.chiringuito = { x: cx, z: cz - 5 }; }
  B.push(caja(40, .4, 4, 0x8a6a4a, 170, .9, -30), ...Array.from({ length: 10 }, (_, i) => cil(.15, .15, 3, 0x5a4a3a, 152 + i * 4, -.5, -32, 6)), ...Array.from({ length: 10 }, (_, i) => cil(.15, .15, 3, 0x5a4a3a, 152 + i * 4, -.5, -28, 6)), caja(3, 6, 3, 0xf2f2f2, 188, 3, -30), caja(3.2, 1, 3.2, 0xc0392b, 188, 6.4, -30));
  muro(152, 154, -127, 92); muro(152, 192, -32.4, -32); muro(152, 192, -28, -27.6);
  LUGARES.playa = { x: 130, z: 0 };
  /* ---------- el mar y las montañas del fondo ---------- */
  const marT = tex('#1a5a8a', '#3a8ac8', 4000, [30, 30]); const mar = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: marT, color: 0x6aa8d8, roughness: .15, metalness: .35 })); mar.position.set(852, -.4, 0); G.add(mar);
  const mar2 = new THREE.Mesh(new THREE.PlaneGeometry(1200, 800).rotateX(-Math.PI / 2), mar.material); mar2.position.set(-448, -.4, -527); G.add(mar2); anim.push((t) => { marT.offset.set(t * .004, t * .002); });
  for (let i = 0; i < 26; i++) { const x = -260 + i * 22 + entre(-8, 8), z = entre(190, 260), h = entre(30, 80); B.push(pinta(new THREE.ConeGeometry(entre(40, 70), h, 7).translate(x, h / 2 - 2, z), azar([0x3a5a3a, 0x4a6a3a, 0x2f4f32]))); }
  for (let i = 0; i < 12; i++) { const z = -100 + i * 25, h = entre(30, 70); B.push(pinta(new THREE.ConeGeometry(entre(40, 60), h, 7).translate(-250 + entre(-20, 20), h / 2 - 2, z), azar([0x3a5a3a, 0x4a6a3a]))); }
  plano(-400, -176, -127, 300, cesped, 0); plano(-176, 152, 160, 400, cesped, 0); plano(-176, -164, -92, 92, cesped, .008);
  G.add(malla(junta(...B), MAT));
  G.add(malla(junta(TECHOS), MAT));
  G.add(malla(junta(FAR), MAT_BRILLO)); G.add(malla(junta(ARB), MAT)); G.add(malla(junta(MARCAS), MAT, false)); const bm = new THREE.Mesh(junta(BOMB), bombilla); G.add(bm);
  // coches aparcados por las calles nuevas
  for (const zc of AVENIDAS) for (let x = -88; x < 92; x += entre(16, 30)) { if (CRUCES.some((c) => Math.abs(x - c) < 9)) continue; const s = Math.random() < .5 ? 1 : -1; aparcados.push({ x, z: zc + s * 2.9, r: s > 0 ? Math.PI / 2 : -Math.PI / 2 }); }
  for (const xc of CRUCES) for (let z = -76; z < 78; z += entre(18, 32)) { if ([0, ...AVENIDAS].some((a) => Math.abs(z - a) < 9)) continue; const s = Math.random() < .5 ? 1 : -1; aparcados.push({ x: xc + s * 2.9, z, r: s > 0 ? 0 : Math.PI }); }

  /* ---------- el parque (norte, x -41..4) ---------- */
  { const x0 = -41, x1 = 4, z0 = 44, z1 = 84; const cesped = textura(256, 256, (g, w, h) => { g.fillStyle = '#4a8a3a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '90,150,60' : '40,90,30'},.5)`; g.fillRect(Math.random() * w, Math.random() * h, 2, 3); } }); cesped.wrapS = cesped.wrapT = THREE.RepeatWrapping; cesped.repeat.set(8, 8);
    const c = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 - 7, .2, z1 - z0 - 3.5), new THREE.MeshStandardMaterial({ map: cesped, roughness: 1 })); c.position.set((x0 + x1) / 2, .1, (z0 + z1) / 2 + 1.75); c.receiveShadow = true; G.add(c);
    const P = []; P.push(caja(3, .02, z1 - z0 - 4, 0xc8b490, -18.5, .21, 64), caja(x1 - x0 - 8, .02, 3, 0xc8b490, -18.5, .21, 62));
    P.push(cil(3.2, 3.4, .7, 0xb8b0a0, -18.5, .45, 62, 28), cil(2.8, 2.8, .2, 0x3a7aa8, -18.5, .75, 62, 28), cil(.3, .45, 2, 0xb8b0a0, -18.5, 1.6, 62, 12), cil(.9, .5, .3, 0xb8b0a0, -18.5, 2.6, 62, 16)); muro(-21.8, -15.2, 58.7, 65.3);
    for (const [x, z] of [[-30, 52], [-8, 52], [-34, 72], [-6, 76], [-26, 80], [-12, 68], [-36, 60], [0, 60], [-22, 74]]) arbol(x, z);
    for (const [x, z, r] of [[-24, 62, 0], [-13, 62, 0], [-18.5, 55, 1], [-18.5, 69, 1]]) { const b = r ? junta(caja(.5, .08, 2, 0x8a5a3a, x, .55, z), caja(.08, .5, 2, 0x8a5a3a, x + .22, .85, z)) : junta(caja(2, .08, .5, 0x8a5a3a, x, .55, z), caja(2, .5, .08, 0x8a5a3a, x, .85, z + .22)); P.push(b); }
    G.add(malla(junta(P), MAT)); const agua = new THREE.Mesh(new THREE.CircleGeometry(2.7, 28).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3a8ac8, roughness: .1, metalness: .3, transparent: true, opacity: .85 })); agua.position.set(-18.5, .86, 62); G.add(agua);
    const ch = letrero('PARQUE', '#7aff7a', { alto: .8 }); ch.position.set(-18.5, 3.2, 46.2); G.add(ch); G.add(malla(junta(cil(.08, .08, 3.4, 0x2a2e34, -21, 1.7, 46.2), cil(.08, .08, 3.4, 0x2a2e34, -16, 1.7, 46.2))));
    LUGARES.parque = { x: -18.5, z: 56 };
    // gente en el parque
    for (let i = 0; i < 6; i++) { const p = crearPersona(); const a = Math.random() * 7; p.g.position.set(-18.5 + Math.cos(a) * 9, .2, 64 + Math.sin(a) * 9); p.g.rotation.y = Math.random() * 7; G.add(p.g); anim.push((t) => p.animar(0, 0, 0, t + i)); }
  }

  /* ---------- concesionario (norte, x 12..66) ---------- */
  { const cx = 30, cz = 56, vidrio = new THREE.MeshStandardMaterial({ color: 0xc8e4f4, transparent: true, opacity: .22, roughness: .05, metalness: .1, depthWrite: false });
    const suelo2 = new THREE.Mesh(new THREE.BoxGeometry(28, .2, 18), new THREE.MeshStandardMaterial({ color: 0xe8e8ec, roughness: .15, metalness: .2 })); suelo2.position.set(cx, .1, cz); suelo2.receiveShadow = true; G.add(suelo2);
    const caj = new THREE.Mesh(new THREE.BoxGeometry(28, 7, 18), vidrio); caj.position.set(cx, 3.6, cz); G.add(caj);
    G.add(malla(junta(caja(28.4, .5, 18.4, 0x1a1a1e, cx, 7.2, cz), ...[-14, -7, 0, 7, 14].map((x) => caja(.25, 7, .25, 0x1a1a1e, cx + x, 3.5, cz - 9)), ...[-14, 14].map((x) => caja(.25, 7, .25, 0x1a1a1e, cx + x, 3.5, cz + 9))), MAT_BRILLO));
    const l = letrero('AUTOS LA MOVIDA', '#ff4a4a', { alto: 1.5 }); l.position.set(cx, 8.4, cz - 9.3); l.rotation.y = Math.PI; G.add(l);
    muro(cx - 14, cx + 14, cz + 8.6, cz + 9.4); muro(cx - 14.4, cx - 13.6, cz - 9, cz + 9); muro(cx + 13.6, cx + 14.4, cz - 9, cz + 9); muro(cx - 14, cx - 3, cz - 9.4, cz - 8.6); muro(cx + 3, cx + 14, cz - 9.4, cz - 8.6);
    LUGARES.concesionario = { x: cx, z: cz - 3, expo: [[cx - 8, cz + 3], [cx, cz + 4], [cx + 8, cz + 3]] };
    const luces = [new THREE.PointLight(0xffffff, 14, 20, 1.4)]; luces[0].position.set(cx, 6, cz); G.add(luces[0]);
    // aparcamiento con coches de segunda mano
    G.add(malla(junta(...Array.from({ length: 6 }, (_, i) => caja(.12, .01, 5, 0xffffff, 47 + i * 3, .2, 70))), MAT, false));
  }

  /* ---------- polígono: naves (sur, x 12..66) ---------- */
  { const chapa = textura(256, 256, (g, w, h) => { g.fillStyle = '#8a9098'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 16) { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x, 0, 4, h); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x + 6, 0, 3, h); } }); chapa.wrapS = chapa.wrapT = THREE.RepeatWrapping; chapa.repeat.set(4, 1);
    const nave = (x0, x1, z0, z1, color, puerta) => { const m = new THREE.MeshStandardMaterial({ map: chapa, color, roughness: .6, metalness: .3 }), h = 8, b = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, h, z1 - z0), [m, m, techo, techo, m, m]); b.position.set((x0 + x1) / 2, h / 2, (z0 + z1) / 2); b.castShadow = b.receiveShadow = true; G.add(b); muro(x0, x1, z0, z1);
      const tj = new THREE.Mesh(new THREE.CylinderGeometry((x1 - x0) / 2, (x1 - x0) / 2, z1 - z0, 20, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).scale(1, .25, 1), new THREE.MeshStandardMaterial({ map: chapa, color, roughness: .6, metalness: .3 })); tj.position.set((x0 + x1) / 2, h, (z0 + z1) / 2); tj.castShadow = true; G.add(tj);
      if (puerta) G.add(malla(junta(caja(5, 5, .15, 0x5a5a62, puerta, 2.5, z1 + .05), ...Array.from({ length: 10 }, (_, i) => caja(5, .05, .18, 0x3a3a40, puerta, .3 + i * .5, z1 + .06))))); };
    nave(16, 34, -76, -56, 0xffffff, 25); nave(38, 62, -78, -60, 0xc8d8e8, 50); nave(40, 62, -56, -48, 0xe8d8c8, null);
    const l = letrero('NAVE 3', '#ffd23a', { alto: .9 }); l.position.set(25, 6.2, -55.85); l.rotation.y = 0; G.add(l);
    LUGARES.nave = { x: 25, z: -54.4 };
    G.add(malla(junta(caja(1.2, 1.2, 1.2, 0x8a6a3a, 36, .6, -52), caja(1.2, 1.2, 1.2, 0x8a6a3a, 36.3, 1.8, -52.2), caja(1.2, .2, 1.2, 0x6a4a2a, 18, .1, -52), caja(2.4, 1.6, 1.2, 0x2a5a8a, 14.5, .8, -50))));
  }

  /* ---------- gasolinera (sur, x -41..4) ---------- */
  { const cx = -18.5, cz = -62; G.add(malla(junta(caja(18, .4, 10, 0xf2f2f2, cx, 6, cz), caja(18.2, .7, 10.2, 0xe83a2a, cx, 5.6, cz), ...[[-6, -3], [6, -3], [-6, 3], [6, 3]].map(([a, b]) => caja(.4, 5.6, .4, 0xf2f2f2, cx + a, 2.8, cz + b)), ...[-3, 3].map((a) => junta(caja(1, 1.6, .7, 0xe83a2a, cx + a, .8, cz), caja(.8, .4, .72, 0x1a1a1e, cx + a, 1.3, cz))), caja(12, 4, 7, 0xe8e0d0, cx, 2, cz - 13), caja(12.2, .6, 7.2, 0xe83a2a, cx, 4.2, cz - 13)), MAT_BRILLO));
    for (const [a, b] of [[-6, -3], [6, -3], [-6, 3], [6, 3]]) muro(cx + a - .3, cx + a + .3, cz + b - .3, cz + b + .3); for (const a of [-3, 3]) muro(cx + a - .6, cx + a + .6, cz - .5, cz + .5); muro(cx - 6, cx + 6, cz - 16.5, cz - 9.5);
    const l = letrero('GASOLINERA 24H', '#ff5a3a', { alto: .8 }); l.position.set(cx, 4.4, cz - 9.3); l.rotation.y = 0; G.add(l);
    const luzG = new THREE.Mesh(new THREE.PlaneGeometry(17, 9).rotateX(Math.PI / 2), neon(0xffffff, 1.4)); luzG.position.set(cx, 5.38, cz); G.add(luzG);
    LUGARES.gasolinera = { x: cx, z: cz - 8.6 };
  }

  return { G, aparcados, ACERA,
    actualizar(t, noche) { for (const m of MATS_LUZ) m.emissiveIntensity = noche * .85; matPozo.opacity = noche * .4; bombilla.color.setRGB(3 * noche + .6, 2.4 * noche + .5, 1.4 * noche + .4); for (const a of anim) a(t); } };
}
