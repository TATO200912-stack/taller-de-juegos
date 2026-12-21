// La ciudad grande alrededor de la avenida: avenidas norte y sur, tres calles que cruzan, callejones,
// el parque, el concesionario, el polígono con las naves, la gasolinera y los bordes con rascacielos.
import * as THREE from 'three';
import { pinta, caja, cil, esf, cap, junta, malla, MAT, MAT_BRILLO, neon, textura, letrero, azar, entre, euros } from './base.js';
import { muro, CRUCES, fachada, T_ASF, T_ACERA } from './ciudad.js';
import { crearPersona, aspecto } from './gente.js';
import { modeloCoche } from './coches.js';
import { P, aviso, pagar, cobrar, entreHoras } from './estado.js';
import { abrir, cerrar, tienda, UI } from './ui.js';
import { fama } from './noche.js';
import { sonido } from './audio.js';
import { nuevoObjeto, nombre, icono, valorReal, valorTope, porId, estadoTxt } from './objetos.js';
import { retrato } from './iconos.js';
import { mercado } from './mercado.js';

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
  acera(-156, -104, 44, 84); rellena(-136, -104, 47.5, 84, 4, 6); rellena(-156, -136, 64, 84, 4, 6); acera(-156, -104, -84, -44); rellena(-156, -104, -84, -66, 4, 6); rellena(-156, -147, -33, 33, 3, 5); acera(-156, -146, -36, 36);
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
  muro(-176, 112, -128, -126.8); muro(-178, -176, -127, 166); muro(152, 154, 92, 166); muro(-176, 152, 161.4, 162.2);
  LUGARES.puerto = { x: 35, z: -94 };

  /* ---------- la playa (este): paseo, arena, chiringuito y muelle ---------- */
  acera(110, 116, -88, 92); plano(116, 152, -127, 150, new THREE.MeshStandardMaterial({ map: tex('#e8d4a0', '#c8b080', 5000, [8, 40]), roughness: 1 }), .02);
  const palmera = (x, z) => { B.push(cil(.15, .25, 6, 0x8a6a3a, x, 3, z, 8)); for (let i = 0; i < 6; i++) B.push(caja(2.8, .08, .6, 0x2f7a2f, 0, 0, 0).rotateZ(-.4).translate(1.3, 0, 0).rotateY(i / 6 * Math.PI * 2).translate(x, 6, z)); muro(x - .3, x + .3, z - .3, z + .3); };
  for (let z = -84; z < 90; z += 12) { palmera(113, z); farola(116.5, z + 6, 1, 0); }
  for (let i = 0; i < 18; i++) { const x = entre(122, 146), z = entre(-80, 140); if ((Math.abs(z - 20) < 13 && x < 138) || Math.abs(z - 50) < 12) continue; const c = azar([0xe83a2a, 0x2a8ae8, 0xf2c12e, 0x3ac86a, 0xffffff]); B.push(cil(.04, .04, 2.4, 0xdddddd, x, 1.2, z, 6), pinta(new THREE.ConeGeometry(1.3, .5, 10).translate(x, 2.45, z), c), caja(.7, .12, 1.8, 0xf2f2f2, x + 1.1, .25, z)); }
  B.push(caja(40, .4, 4, 0x8a6a4a, 170, .9, -30), ...Array.from({ length: 10 }, (_, i) => cil(.15, .15, 3, 0x5a4a3a, 152 + i * 4, -.5, -32, 6)), ...Array.from({ length: 10 }, (_, i) => cil(.15, .15, 3, 0x5a4a3a, 152 + i * 4, -.5, -28, 6)), caja(3, 6, 3, 0xf2f2f2, 188, 3, -30), caja(3.2, 1, 3.2, 0xc0392b, 188, 6.4, -30));
  muro(152, 154, -127, 92); muro(152, 192, -32.4, -32); muro(152, 192, -28, -27.6);
  LUGARES.playa = { x: 130, z: 0 };
  /* ---------- el mar y las montañas del fondo ---------- */
  const marT = tex('#1a5a8a', '#3a8ac8', 4000, [30, 30]); const mar = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: marT, color: 0x6aa8d8, roughness: .15, metalness: .35 })); mar.position.set(852, -.4, 0); G.add(mar);
  const mar2 = new THREE.Mesh(new THREE.PlaneGeometry(1200, 800).rotateX(-Math.PI / 2), mar.material); mar2.position.set(-448, -.4, -527); G.add(mar2); anim.push((t) => { marT.offset.set(t * .004, t * .002); });
  for (let i = 0; i < 26; i++) { const x = -260 + i * 22 + entre(-8, 8), z = entre(285, 315), h = entre(70, 120); B.push(pinta(new THREE.ConeGeometry(entre(45, 75), h, 7).translate(x, h / 2 - 30, z), azar([0x3a5a3a, 0x4a6a3a, 0x2f4f32]))); }
  for (let i = 0; i < 12; i++) { const z = -100 + i * 25, h = entre(30, 70); B.push(pinta(new THREE.ConeGeometry(entre(40, 60), h, 7).translate(-250 + entre(-20, 20), h / 2 - 2, z), azar([0x3a5a3a, 0x4a6a3a]))); }
  plano(-400, -176, -127, 164, cesped, 0); plano(-176, 152, 160, 164, cesped, 0); plano(-176, -164, -92, 92, cesped, .008);
  const lug = crearLugares(G, escena, { arbol, farola, plano, tex, cesped, agua, B, MATS_LUZ });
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

  return { G, aparcados, ACERA, sitios: lug.sitios, lugares: lug,
    actualizar(t, noche) { for (const m of MATS_LUZ) m.emissiveIntensity = noche * .85; matPozo.opacity = noche * .4; bombilla.color.setRGB(3 * noche + .6, 2.4 * noche + .5, 1.4 * noche + .4); for (const a of anim) a(t); lug.actualizar(t, noche); } };
}

/* ==================== LUGARES: sitios con gente y cosas que hacer ==================== */
/** Dibujos de línea (24×24) para el minimapa y las fichas. Sin emojis. */
export const DIBUJOS = {
  copa: 'M5 4h14l-7 8z M12 12v7 M8 20h8 M15 4l3-2',
  moto: 'M3 19c2 0 2-1.5 4-1.5s2 1.5 4 1.5 2-1.5 4-1.5 2 1.5 4 1.5 M4 14h11l4-3 M8 14l2-4h4l1 4 M12 10l1-3h3',
  pez: 'M3 12c3-5 9-6 13-2l5-3v10l-5-3c-4 4-10 3-13-2z M8 11.5v0',
  contenedor: 'M2 7h20v11H2z M6 9.5v6 M10 9.5v6 M14 9.5v6 M18 9.5v6',
  mirador: 'M3 16a3 3 0 1 0 6 0a3 3 0 1 0-6 0 M15 16a3 3 0 1 0 6 0a3 3 0 1 0-6 0 M4 14l2-8h3l1 6 M20 14l-2-8h-3l-1 6 M10 12h4',
  mansion: 'M3 9l9-5 9 5z M5 9v9 M9.5 9v9 M14.5 9v9 M19 9v9 M3 20h18',
  llave: 'M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z',
  balon: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18 M3 12h18 M12 3v18 M5.6 5.6c3 3 3 9.8 0 12.8 M18.4 5.6c-3 3-3 9.8 0 12.8',
  rastro: 'M3 9l2-5h14l2 5z M4 9c0 2 3.5 2 3.5 0 0 2 3.5 2 3.5 0 0 2 3.5 2 3.5 0 0 2 3.5 2 3.5 0 M5 11v9h14v-9',
  casa: 'M3 11l9-7 9 7 M5 10v10h14V10 M10 20v-6h4v6',
  nota: 'M9 18V5l11-2v13 M9 18a3 3 0 1 1-6 0a3 3 0 0 1 6 0z M20 16a3 3 0 1 1-6 0a3 3 0 0 1 6 0z',
  diamante: 'M6 4h12l3 5-9 11L3 9z M3 9h18 M9 4l3 5 3-5',
  percha: 'M12 7a2 2 0 1 1 2-2 M12 7v2l9 7H3l9-7',
  cesta: 'M3 9h18l-2 11H5z M8 9l3-5 M16 9l-3-5 M9 13v4 M15 13v4',
  pistola: 'M3 8h16v4H11l-1 6H6l1-6H3z M19 8V6',
  coche: 'M3 13l2-5h14l2 5v5H3z M6 18v2 M18 18v2 M7 14.5h1 M16 14.5h1',
  nave: 'M3 21V9l5 3V9l5 3V9l5 3V4h3v17z',
  surtidor: 'M4 20V5a1 1 0 0 1 1-1h7a1 1 0 0 1 1 1v15 M3 20h11 M6 7h5v4H6z M13 9h3l2 2v6a1.5 1.5 0 0 0 3 0V8l-3-3',
  euro: 'M17 6.5a6.5 6.5 0 1 0 0 11 M4 10h10 M4 14h10',
  foto: 'M3 8h4l2-3h6l2 3h4v12H3z M12 17a3.5 3.5 0 1 0 0-7a3.5 3.5 0 0 0 0 7z',
  banco: 'M3 12h18 M5 12V9h14v3 M5 12v6 M19 12v6 M4 15h16',
  fiesta: 'M4 20l5-14 9 9z M13 4l1 2 M19 9l2-1 M16 3l-1 3 M20 13l-2-1',
};
/** Sitios del minimapa: { x, z, c (color), k (dibujo), n (nombre) }. */
export const MARCAS = [];
const COLN = { Lola: '#ff6aa8', Kike: '#2fb8e0', Paco: '#3a7aff', Montse: '#e8a23a', Benito: '#8a8ab8', Manolo: '#ff7a3a', Yeray: '#2fbf71', Charo: '#c86ad8' };
const BX = () => (P.barrios ||= {});
const hito = (t) => window.dispatchEvent(new CustomEvent('hito', { detail: t }));
const energia = (v) => { P.energia = Math.max(0, Math.min(100, P.energia + v)); };
const minuto = () => P.dia * 1440 + P.hora;
const noDe = () => (P.hora < 6 * 60 ? P.dia - 1 : P.dia);
const dib = (k, tam = 26) => `<svg class="svgi" viewBox="0 0 24 24" width="${tam}" height="${tam}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${DIBUJOS[k] || ''}"/></svg>`;
const azarDe = (n) => { let a = n >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const dinero = (v) => euros(v).replace(' €', '\u00a0€');
const coma = (v) => v.toFixed(1).replace('.', ',');
let cssHecho = false;
function estilos() { if (cssHecho) return; cssHecho = true; const s = document.createElement('style'); s.textContent = `
.lgCab{display:flex;gap:14px;align-items:center;margin:0 44px 12px 0}.lgCab h2{margin:0!important}.lgCab .sub{margin:2px 0 0!important}
.lgFrase{background:rgba(255,255,255,.07);border-left:3px solid var(--lc,#ffd23a);border-radius:10px;padding:10px 14px;margin:0 0 14px;font-style:italic;max-width:520px}
.lgFrase.mal{border-color:#ff5a5a;color:#ffc0c0}.lgFrase.bien{border-color:#3ae89a;color:#c8ffe4}
.art .ic .svgi{margin:0 auto;color:var(--lc,#fff)}
.lgJuego{display:block;margin:4px auto 0;border-radius:14px;max-width:100%;touch-action:none}
.lgMarc{display:flex;justify-content:space-between;gap:18px;font:600 16px Fredoka;margin:10px 4px 0}.lgMarc b{color:var(--oro,#ffd23a)}
.lgGrande{font:700 68px Fredoka;text-align:center;color:var(--oro,#ffd23a);line-height:1;margin:6px 0 2px;font-variant-numeric:tabular-nums}
.lgDatos{display:grid;grid-template-columns:1fr auto;gap:4px 18px;background:rgba(0,0,0,.25);border-radius:12px;padding:10px 14px;margin:8px 0 12px}
.lgDatos b{text-align:right}.lgVerde{color:#3ae89a!important}.lgRojo{color:#ff6a6a!important}
.lgBtn{display:block;width:100%;border:0;border-radius:14px;padding:16px;background:var(--rosa,#ff3aa8);color:#fff;font:700 24px Fredoka;cursor:pointer;margin-top:6px}
.lgBtn:disabled{opacity:.4}.lgBtn.sec{background:rgba(255,255,255,.14);font-size:17px;padding:12px}
.lgFila{display:flex;gap:8px;justify-content:center;margin-top:8px}.lgFila button{flex:1;border:0;border-radius:12px;padding:12px 8px;background:rgba(255,255,255,.14);color:#fff;font:600 17px Fredoka;cursor:pointer}
.lgObjs{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:6px 0 10px}
.lgObj{background:rgba(255,255,255,.07);border-radius:12px;padding:10px 6px;text-align:center;animation:lgSale .45s both}
.lgObj .fichaI,.lgObj .svgi{margin:0 auto 4px}.lgObj b{display:block;font-size:14px}.lgObj small{opacity:.7;font-size:12px}
@keyframes lgSale{from{opacity:0;transform:translateY(12px) scale(.9)}}
.lgPola{background:#f4f0e8;padding:12px 12px 8px;border-radius:4px;box-shadow:0 12px 30px rgba(0,0,0,.5);transform:rotate(-2deg);margin:4px auto 14px;width:max-content;animation:lgSale .6s both}
.lgPola canvas{display:block;border-radius:2px}.lgPola p{margin:8px 0 2px;color:#2a2230;font:600 16px Fredoka;text-align:center}.lgPola small{display:block;color:#6a6070;text-align:center;font-size:12px}
.lgPie{opacity:.6;font-size:13px;text-align:center;margin-top:12px}`; document.head.append(s); }

/** Ficha de un sitio: quién te atiende, qué te dice y qué puedes hacer. ops: [{ k, n, txt, pr, no, f }] */
function ficha(id, { quien, rol, titulo, frase, tono = '', ops = [], pie = '' }) {
  estilos(); const c = COLN[quien] || '#ffd23a';
  const p = abrir(id, `<div style="--lc:${c};max-width:560px"><div class="lgCab">${retrato(quien, c)}<div><h2>${titulo}</h2><p class="sub">${quien} · ${rol}</p></div></div>
    ${frase ? `<p class="lgFrase ${tono}">«${frase}»</p>` : ''}<div class="lista">${ops.map((o, k) => `<button class="art ${o.no ? 'bloq' : ''}" data-k="${k}"><span class="ic">${dib(o.k, 28)}</span><span class="tx"><b>${o.n}</b><small>${o.no || o.txt}</small></span><span class="pr">${o.pr ?? ''}</span></button>`).join('')}</div>${pie ? `<p class="lgPie">${pie}</p>` : ''}</div>`, 'tiendaP');
  p.querySelectorAll('.art').forEach((b) => { b.onclick = () => { const o = ops[+b.dataset.k]; if (o.no) { sonido('mal'); return; } o.f(); }; });
  return p;
}
/** Bucle de un minijuego: llama a paso(dt) mientras su ventana siga abierta. */
function bucle(id, paso, alSalir) { let u = performance.now(); const f = () => { if (UI.abierto !== id) { alSalir?.(); return; } const a = performance.now(), dt = Math.min(.05, (a - u) / 1000); u = a; if (paso(dt) !== false) requestAnimationFrame(f); else alSalir?.(); }; requestAnimationFrame(f); }
/** Teclas mientras dura un minijuego. */
function teclado(id) { const T = {}, d = (e) => { if (UI.abierto !== id) return; T[e.code] = true; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); }, u = (e) => { T[e.code] = false; };
  addEventListener('keydown', d, true); addEventListener('keyup', u, true); T.fin = () => { removeEventListener('keydown', d, true); removeEventListener('keyup', u, true); }; return T; }

/* ---------- CHIRINGUITO EL FARO (playa) ---------- */
function chiringuito() {
  if (!entreHoras(10, 3)) return ficha('chiri', { quien: 'Lola', rol: 'camarera', titulo: 'Chiringuito El Faro', frase: 'Estamos recogiendo. Abrimos a las 10:00 y no cerramos hasta las 3:00.', tono: 'mal' });
  const n = entreHoras(21, 3), compra = (v, nom, hecho) => { if (!pagar(v, nom)) return; sonido('pagar'); hecho(); chiringuito(); };
  ficha('chiri', { quien: 'Lola', rol: 'camarera', titulo: 'Chiringuito El Faro', frase: n ? 'De noche esto se pone bueno. ¿Qué te pongo?' : '¿Mesa al sol o a la sombra? Te pongo algo fresquito.',
    ops: [
      { k: 'copa', n: 'Granizado de limón', txt: '+20 de energía', pr: '4 €', f: () => compra(4, 'Granizado', () => energia(20)) },
      { k: 'copa', n: 'Tinto de verano', txt: '+25 de energía y +3 de fama', pr: '6 €', f: () => compra(6, 'Tinto de verano', () => { energia(25); fama(3); }) },
      { k: 'cesta', n: 'Bocadillo de calamares', txt: '+45 de energía', pr: '9 €', f: () => compra(9, 'Bocadillo de calamares', () => energia(45)) },
      { k: 'cesta', n: 'Paella para la mesa', txt: 'Energía a tope y +10 de fama. Mejor con amigos.', pr: '28 €', f: () => compra(28, 'Paella', () => { energia(100); fama(10, 'Paella en El Faro'); }) },
      { k: 'fiesta', n: n ? 'Ronda para toda la playa' : 'Ronda para la terraza', txt: n ? '+45 de fama. Toda la arena brinda por ti.' : '+30 de fama', pr: n ? '180 €' : '120 €',
        f: () => compra(n ? 180 : 120, 'Ronda', () => { fama(n ? 45 : 30, 'Has invitado a una ronda en El Faro'); hito('invita a una ronda en el Chiringuito El Faro'); }) },
    ], pie: 'Abierto de 10:00 a 03:00' });
}

/* ---------- MOTOS DE AGUA (playa) ---------- */
function motos() {
  const b = BX(), abierto = entreHoras(10, 20);
  ficha('motos', { quien: 'Kike', rol: 'alquiler de motos de agua', titulo: 'Motos de agua', tono: abierto ? '' : 'mal',
    frase: abierto ? (b.motos ? `Tu mejor carrera: ${coma(b.motos)} s. ¿La mejoras?` : 'Tres vueltas al circuito de boyas. Si bajas del minuto, te devuelvo el alquiler y algo más.') : 'Con poca luz no salgo al agua. Vuelve entre las 10:00 y las 20:00.',
    ops: [{ k: 'moto', n: 'Carrera de boyas', txt: 'W acelera, A y D giran. 3 vueltas. Premio si bajas del minuto.', pr: '30 €', no: abierto ? '' : 'Cerrado ahora', f: () => { if (!pagar(30, 'Moto de agua')) return; carreraMotos(); } }],
    pie: b.motos ? `Tu récord: ${coma(b.motos)} s · cuanto menos tardas, más ganas` : 'Cuanto menos tardas, más ganas' });
}
function carreraMotos() {
  estilos(); const W = 600, H = 360, id = 'motosJ';
  const p = abrir(id, `<h2>Carrera de boyas</h2><p class="sub"><b>W</b> acelera · <b>A</b> y <b>D</b> giran · pasa por las boyas en orden</p><canvas class="lgJuego" width="${W}" height="${H}"></canvas><div class="lgMarc"><span>Vuelta <b data-v>1/3</b></span><span>Boya <b data-b>1/8</b></span><span>Tiempo <b data-t>0,0 s</b></span></div>`, 'tiendaP');
  const cv = p.querySelector('canvas'), g = cv.getContext('2d'), T = teclado(id), VUELTAS = 3;
  const boyas = Array.from({ length: 8 }, (_, i) => { const a = -Math.PI / 2 + i / 8 * Math.PI * 2; return { x: W / 2 + 14 + Math.cos(a) * (215 + (i % 2) * 18), y: H / 2 + Math.sin(a) * (118 - (i % 3) * 12) }; });
  const m = { x: boyas[0].x - 70, y: boyas[0].y + 4, a: 0, vx: 0, vy: 0 }, estela = [], olas = Array.from({ length: 70 }, () => ({ x: Math.random() * W, y: Math.random() * H, k: Math.random() }));
  let sig = 1, pasadas = 0, t = -2.2, fin = null, eT = 0;
  const total = VUELTAS * 8;
  const pinta = () => {
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#0d5a8a'); gr.addColorStop(1, '#0a3f68'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(255,255,255,.10)'; g.lineWidth = 2; for (const o of olas) { const x = (o.x + performance.now() * .01 * (o.k + .3)) % (W + 40) - 20; g.beginPath(); g.moveTo(x, o.y); g.quadraticCurveTo(x + 8, o.y - 4, x + 16, o.y); g.stroke(); }
    g.fillStyle = '#e8d4a0'; g.beginPath(); g.moveTo(0, 0); g.lineTo(34, 0); for (let y = 0; y <= H; y += 20) g.lineTo(30 + Math.sin(y * .05) * 6, y); g.lineTo(0, H); g.fill(); g.fillStyle = 'rgba(255,255,255,.55)'; for (let y = 0; y <= H; y += 4) g.fillRect(32 + Math.sin(y * .05) * 6 + Math.sin(performance.now() * .003 + y * .1) * 2, y, 3, 3);
    for (const e of estela) { g.fillStyle = `rgba(255,255,255,${e.v * .5})`; g.beginPath(); g.ellipse(e.x, e.y, 3 + (1 - e.v) * 9, 2 + (1 - e.v) * 5, e.a, 0, 7); g.fill(); }
    boyas.forEach((b, i) => { if (i === sig % 8 && !fin) { const r = 18 + Math.sin(performance.now() * .008) * 4; g.strokeStyle = '#ffd23a'; g.lineWidth = 3; g.beginPath(); g.arc(b.x, b.y, r, 0, 7); g.stroke(); }
      g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(b.x + 2, b.y + 4, 10, 5, 0, 0, 7); g.fill(); g.fillStyle = i === 0 ? '#f2f2f2' : '#ff6a1a'; g.beginPath(); g.arc(b.x, b.y, 9, 0, 7); g.fill(); g.fillStyle = i === 0 ? '#c0392b' : '#fff'; g.font = '700 11px Fredoka'; g.textAlign = 'center'; g.fillText(i + 1, b.x, b.y + 4); });
    if (!fin) { const b = boyas[sig % 8], an = Math.atan2(b.y - m.y, b.x - m.x); g.save(); g.translate(m.x + Math.cos(an) * 34, m.y + Math.sin(an) * 34); g.rotate(an); g.fillStyle = 'rgba(255,210,58,.9)'; g.beginPath(); g.moveTo(8, 0); g.lineTo(-5, -6); g.lineTo(-5, 6); g.fill(); g.restore(); }
    g.save(); g.translate(m.x, m.y); g.rotate(m.a); g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(2, 4, 17, 8, 0, 0, 7); g.fill();
    g.fillStyle = '#f2f2f2'; g.beginPath(); g.moveTo(18, 0); g.quadraticCurveTo(10, -8, -14, -7); g.lineTo(-15, 7); g.quadraticCurveTo(10, 8, 18, 0); g.fill(); g.fillStyle = '#e83a3a'; g.fillRect(-12, -7, 14, 3); g.fillRect(-12, 4, 14, 3);
    g.fillStyle = '#1a1a22'; g.fillRect(-8, -3, 12, 6); g.fillStyle = '#ff8a1a'; g.beginPath(); g.arc(-3, 0, 4.5, 0, 7); g.fill(); g.fillStyle = '#3a2416'; g.beginPath(); g.arc(-1, 0, 2.6, 0, 7); g.fill(); g.restore();
    if (t < 0) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.font = '700 90px Fredoka'; g.textAlign = 'center'; g.fillText(t < -1.5 ? '3' : t < -.8 ? '2' : '1', W / 2, H / 2 + 30); }
    else if (t < .7 && !fin) { g.fillStyle = '#ffd23a'; g.font = '700 80px Fredoka'; g.textAlign = 'center'; g.fillText('¡YA!', W / 2, H / 2 + 28); }
    if (fin) { g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(0, 0, W, H); g.textAlign = 'center'; g.fillStyle = fin.ok ? '#ffd23a' : '#ff6a6a'; g.font = '700 54px Fredoka'; g.fillText(fin.tit, W / 2, H / 2 - 10); g.fillStyle = '#fff'; g.font = '600 22px Fredoka'; g.fillText(fin.sub, W / 2, H / 2 + 30); }
  };
  const acabar = (ok) => { const b = BX(), tt = Math.round(t * 10) / 10; let premio = 0, sub = '';
    if (ok) { premio = tt < 60 ? 30 + Math.round((60 - tt) * 3.2) : 0; const rec = !b.motos || tt < b.motos; if (rec) b.motos = tt; sub = premio ? `${dinero(premio)} de premio${rec ? ' · ¡récord!' : ''}` : 'Sin premio: baja del minuto'; if (premio) cobrar(premio, 'Carrera de boyas'); sonido(premio ? 'premio' : 'tic'); fama(rec ? 12 : 4, rec ? 'Nuevo récord en las motos de agua' : 'Carrera de boyas'); if (rec) hito(`ha hecho su récord en las motos de agua: ${coma(tt)} s`); }
    else { sub = 'Se acabó el alquiler: 90 segundos'; sonido('mal'); }
    fin = { ok, tit: ok ? `${coma(tt)} s` : 'Tiempo', sub }; setTimeout(() => { if (UI.abierto === id) cerrar(); }, 2600); };
  bucle(id, (dt) => {
    if (!fin) { t += dt;
      if (t > 0) { let gi = (T.KeyD || T.ArrowRight ? 1 : 0) - (T.KeyA || T.ArrowLeft ? 1 : 0), ac = T.KeyW || T.ArrowUp ? 1 : 0;
        if (window.prueba && window.pilotoMotos) { const b = boyas[sig % 8], d = Math.atan2(b.y - m.y, b.x - m.x) - m.a, dd = Math.atan2(Math.sin(d), Math.cos(d)); gi = Math.max(-1, Math.min(1, dd * 3)); ac = Math.abs(dd) < 1.2 ? 1 : .3; }
        const fx = Math.cos(m.a), fy = Math.sin(m.a), vel = Math.hypot(m.vx, m.vy); m.a += gi * dt * (1.6 + Math.min(1.6, vel / 80));
        let f = m.vx * fx + m.vy * fy, l = -m.vx * fy + m.vy * fx; f += ac * 330 * dt; f *= Math.exp(-1.5 * dt); l *= Math.exp(-3.2 * dt); m.vx = f * fx - l * fy; m.vy = f * fy + l * fx;
        m.x += m.vx * dt; m.y += m.vy * dt; if (m.x < 44 || m.x > W - 12) { m.vx *= -.4; m.x = Math.max(44, Math.min(W - 12, m.x)); sonido('golpe'); } if (m.y < 12 || m.y > H - 12) { m.vy *= -.4; m.y = Math.max(12, Math.min(H - 12, m.y)); sonido('golpe'); }
        eT += dt; if (eT > .03 && vel > 30) { eT = 0; estela.push({ x: m.x - Math.cos(m.a) * 14, y: m.y - Math.sin(m.a) * 14, a: m.a, v: 1 }); }
        const b = boyas[sig % 8]; if (Math.hypot(b.x - m.x, b.y - m.y) < 27) { pasadas++; sig++; sonido('tic'); if (pasadas >= total) acabar(true); }
        if (t > 90 && !fin) acabar(false); } }
    for (const e of estela) e.v -= dt * .8; while (estela.length && estela[0].v <= 0) estela.shift();
    pinta(); p.querySelector('[data-v]').textContent = `${Math.min(VUELTAS, Math.floor(pasadas / 8) + 1)}/${VUELTAS}`; p.querySelector('[data-b]').textContent = `${(sig % 8) + 1}/8`; p.querySelector('[data-t]').textContent = `${coma(Math.max(0, t))} s`;
  }, () => T.fin());
}

/* ---------- LA LONJA (puerto): subasta a la baja de pescado ---------- */
const ESPECIES = [['Sardinas', 5.5, 18, 40], ['Boquerones', 7, 12, 30], ['Merluza', 13, 8, 24], ['Lubina', 16, 6, 18], ['Pulpo', 17, 6, 18], ['Rape', 21, 5, 14], ['Gamba roja', 58, 3, 9]];
const RIVALES_LONJA = ['Marisquería Ruiz', 'Casa Paca', 'el de la furgoneta', 'Restaurante El Ancla', 'la pescadería del mercado'];
function lotesLonja() { const r = azarDe(P.dia * 7919 + 13); return Array.from({ length: 5 }, (_, i) => { const [n, pr, a, b] = ESPECIES[(r() * ESPECIES.length) | 0], kg = Math.round(a + r() * (b - a)); return { i, n, kg, v: Math.round(kg * pr * (.9 + r() * .3) * mercado()) }; }); }
function lonja(msg = '', tono = '') {
  const b = BX(); if (!b.lonja || b.lonja.dia !== P.dia) b.lonja = { dia: P.dia, hechos: {} };
  const abierta = entreHoras(6, 14), L = lotesLonja();
  ficha('lonja', { quien: 'Paco', rol: 'subastador de la lonja', titulo: 'Lonja del Puerto', tono, frase: msg || (abierta ? 'Aquí se subasta a la baja: el precio cae hasta que alguien grita «¡mío!». Si esperas mucho, se lo lleva otro.' : 'La lonja abre a las 6:00 y a las 14:00 ya no queda ni una espina. Vuelve mañana temprano.'),
    ops: L.map((l) => { const h = b.lonja.hechos[l.i]; return { k: 'pez', n: `${l.n} · ${l.kg} kg`, txt: `El Faro te lo compra a ${dinero(l.v)}`, pr: h ? (h > 0 ? 'Tuyo' : 'Vendido') : 'Pujar', no: !abierta ? 'Lonja cerrada' : h ? (h > 0 ? 'Ya lo compraste y revendiste' : 'Se lo llevó otro comprador') : '', f: () => subasta(l) }; }),
    pie: 'Los mismos lotes para todos los amigos de la sala · abierta de 6:00 a 14:00' });
}
function subasta(l) {
  estilos(); const id = 'subasta', rival = RIVALES_LONJA[(Math.random() * RIVALES_LONJA.length) | 0], umbral = l.v * (.6 + Math.random() * .42);
  const p = abrir(id, `<div style="--lc:${COLN.Paco};min-width:440px;max-width:520px"><div class="lgCab">${retrato('Paco', COLN.Paco)}<div><h2>${l.n} · ${l.kg} kg</h2><p class="sub">Subasta a la baja · lote ${l.i + 1} de 5</p></div></div>
    <div class="lgGrande" data-p>—</div><div class="lgDatos"><span>El Faro te lo paga a</span><b>${dinero(l.v)}</b><span>Ganarías</span><b data-g>—</b></div>
    <button class="lgBtn" data-a="mio">¡MÍO! <small style="font-size:14px;opacity:.8">(Espacio)</small></button><p class="lgPie" data-m>El precio empieza alto y baja deprisa...</p></div>`, 'tiendaP');
  const ini = Math.round(l.v * 1.45), T = teclado(id); let t = -.8, precio = ini, fin = false;
  const cierra = (ok, txt, tono) => { fin = true; BX().lonja.hechos[l.i] = ok ? 1 : -1; setTimeout(() => { if (UI.abierto === id) lonja(txt, tono); }, 1600); };
  const mio = () => { if (fin || t < 0) return; const v = Math.round(precio); if (P.dinero < v) { aviso(`No te llega: te faltan <b>${euros(v - P.dinero)}</b>`, 2, 'mal'); return; }
    pagar(v, `${l.n} en la lonja`); cobrar(l.v, 'Lo revendes a El Faro'); const gan = l.v - v; sonido(gan > 0 ? 'dinero' : 'mal');
    p.querySelector('[data-m]').innerHTML = gan > 0 ? `<b class="lgVerde">¡Tuyo por ${dinero(v)}! Ganas ${dinero(gan)}</b>` : `<b class="lgRojo">Lo has pagado caro: pierdes ${dinero(-gan)}</b>`;
    if (gan >= 80) hito(`ha sacado ${euros(gan)} en la lonja con ${l.kg} kg de ${l.n.toLowerCase()}`);
    cierra(true, gan > 0 ? `Buen ojo. ${l.n} a ${dinero(v)}, y El Faro te lo paga a ${dinero(l.v)}.` : 'Te has precipitado: lo has pagado por encima de lo que vale. Paciencia, que el precio baja.', gan > 0 ? 'bien' : 'mal'); };
  p.querySelector('[data-a="mio"]').onclick = mio;
  bucle(id, (dt) => { if (T.Space || T.Enter) { T.Space = T.Enter = false; mio(); }
    if (!fin) { t += dt; if (t > 0) precio = Math.max(l.v * .3, ini * Math.exp(-t * .16));
      p.querySelector('[data-p]').textContent = dinero(precio); const g = Math.round(l.v - precio), e = p.querySelector('[data-g]'); e.textContent = (g >= 0 ? '+' : '−') + dinero(Math.abs(g)); e.className = g >= 0 ? 'lgVerde' : 'lgRojo';
      if (t > 0 && precio <= umbral) { sonido('mal'); p.querySelector('[data-p]').classList.add('lgRojo'); p.querySelector('[data-m]').innerHTML = `<b class="lgRojo">«¡Mío!», grita ${rival}. Se lo lleva por ${dinero(precio)}.</b>`; p.querySelector('[data-a="mio"]').disabled = true; cierra(false, `Se te ha adelantado ${rival}. Hay que ser más rápido.`, 'mal'); } } }, () => T.fin());
}

/* ---------- SUBASTA DE CONTENEDORES (puerto, aduana) ---------- */
const ORIGEN = ['Rotterdam', 'Génova', 'Tánger', 'Hamburgo', 'Shanghái', 'Valencia', 'Marsella', 'Lisboa'];
const PISTAS = [['Huele a humedad', 'Se oye algo roto al moverlo', 'Puertas oxidadas'], ['Cajas bien embaladas', 'Etiquetas de electrónica', 'Lleva un mes sin reclamar'], ['Precinto de una mudanza de lujo', 'Huele a cuero nuevo', 'Lleva tres años sin reclamar']];
function lotesAduana() { const b = BX(); if (b.cont && b.cont.dia === P.dia) return b.cont.lotes; const r = azarDe(P.dia * 104729 + 7);
  const lotes = [0, 1, 2].map((i) => { const x = r(), tier = x < .35 ? 0 : x < .8 ? 1 : 2, n = 2 + tier + ((r() * 2.5) | 0), cosas = Array.from({ length: n }, () => nuevoObjeto(tier * .9 + P.dia * .01)); if (tier === 0) cosas.forEach((o) => { if (r() < .5) o.roto = true; });
    const valor = cosas.reduce((s, o) => s + valorReal(o, mercado()), 0), pista = PISTAS[r() < .7 ? tier : (r() * 3) | 0][(r() * 3) | 0];
    return { i, tier, cosas, valor: Math.round(valor), pista, origen: ORIGEN[(r() * ORIGEN.length) | 0], peso: (1.2 + r() * 2.4).toFixed(1).replace('.', ','), salida: Math.max(40, Math.round((valor * .22 + 30) / 10) * 10), estado: 0 }; });
  b.cont = { dia: P.dia, lotes }; return lotes; }
function aduana(msg = '', tono = '') {
  const abierta = entreHoras(8, 20), L = lotesAduana();
  ficha('aduana', { quien: 'Montse', rol: 'aduana del puerto', titulo: 'Subasta de contenedores', tono, frase: msg || (abierta ? 'Contenedores que nadie ha reclamado. Se subastan cerrados: lo que haya dentro, para ti. Fíjate en las pistas.' : 'La subasta es de 8:00 a 20:00. Ahora solo están las grúas.'),
    ops: L.map((c) => ({ k: 'contenedor', n: `Lote ${c.i + 1} · desde ${c.origen}`, txt: `${c.peso} t · «${c.pista}»`, pr: c.estado ? (c.estado > 0 ? 'Tuyo' : 'Vendido') : `desde ${dinero(c.salida)}`, no: !abierta ? 'Subasta cerrada' : c.estado ? (c.estado > 0 ? 'Ya lo abriste' : 'Se lo llevó otro') : '', f: () => pujarContenedor(c) })),
    pie: 'Lo que sacas va a tu mochila para limpiarlo y venderlo · tres lotes cada día' });
}
function pujarContenedor(c) {
  estilos(); const id = 'pujaC', rivales = [{ n: 'Los hermanos Ruiz', max: c.valor * (.55 + Math.random() * .6) }, { n: 'Doña Pura', max: c.valor * (.45 + Math.random() * .7) }];
  let precio = c.salida, lider = null, cuenta = 0, reloj = 1.6, fin = false, msg = 'Empieza la puja. ¿Quién da más?';
  const p = abrir(id, `<div style="--lc:${COLN.Montse};min-width:460px;max-width:540px"><div class="lgCab">${retrato('Montse', COLN.Montse)}<div><h2>Lote ${c.i + 1} · ${c.origen}</h2><p class="sub">${c.peso} t · «${c.pista}»</p></div></div>
    <div class="lgGrande" data-p></div><p style="text-align:center;margin:0 0 6px;font-weight:600" data-l></p><p class="lgFrase" data-m style="margin:10px 0"></p>
    <div class="lgFila"><button data-d="10">+10 €</button><button data-d="50">+50 €</button><button data-d="100">+100 €</button></div><button class="lgBtn sec" data-a="no">Retirarse</button></div>`, 'tiendaP');
  const pinta = () => { p.querySelector('[data-p]').textContent = dinero(precio); p.querySelector('[data-l]').innerHTML = lider === 'tu' ? '<span class="lgVerde">Vas ganando tú</span>' : lider ? `Puja más alta: <b>${lider}</b>` : 'Precio de salida'; p.querySelector('[data-m]').textContent = msg; };
  const pujar = (d) => { if (fin) return; const v = (lider ? precio : precio - 10) + d; if (v > P.dinero) { aviso(`No llevas tanto: tienes ${euros(P.dinero)}`, 2, 'mal'); return; } precio = v; lider = 'tu'; cuenta = 0; reloj = 1.2 + Math.random() * .8; msg = 'Tú pujas. ¿Alguien da más?'; sonido('tic'); pinta(); };
  p.querySelectorAll('[data-d]').forEach((b) => { b.onclick = () => pujar(+b.dataset.d); });
  p.querySelector('[data-a="no"]').onclick = () => { if (fin) return; if (!lider || lider === 'tu') lider = rivales.slice().sort((a, b) => b.max - a.max)[0].n; adjudicar(); };
  const abrirlo = () => { c.estado = 1; const mete = [], sobra = []; for (const o of c.cosas) (P.inv.length + mete.length < P.cap ? mete : sobra).push(o);
    for (const o of mete) P.inv.push({ ...o, pagado: Math.round(precio / c.cosas.length) }); const extra = Math.round(sobra.reduce((s, o) => s + valorReal(o, mercado()) * .45, 0)); if (extra) cobrar(extra, 'Montse se queda lo que no cabe');
    const val = c.cosas.reduce((s, o) => s + valorReal(o, mercado()), 0), bueno = val > precio * 1.15;
    abrir(id + 'A', `<div style="--lc:${COLN.Montse};min-width:460px;max-width:560px"><h2>Lote ${c.i + 1}: ¡abierto!</h2><p class="sub">Pagaste ${dinero(precio)} · ahora vale unos ${dinero(val)} (limpio y arreglado, mucho más)</p>
      <div class="lgObjs">${c.cosas.map((o, k) => `<div class="lgObj" style="animation-delay:${.25 + k * .35}s"><div style="font-size:30px">${icono(o)}</div><b>${nombre(o)}</b><small>${estadoTxt(o)}</small></div>`).join('')}</div>
      ${sobra.length ? `<p class="lgFrase">No te cabe todo en la mochila: Montse se queda ${sobra.length} cosa${sobra.length > 1 ? 's' : ''} por ${dinero(extra)}.</p>` : ''}<button class="lgBtn" data-a="ok">${bueno ? '¡Buen lote!' : 'Vale'}</button></div>`, 'tiendaP').querySelector('[data-a="ok"]').onclick = () => aduana(bueno ? '¡Menudo ojo tienes! Límpialo todo y lo vendes por Chollazo.' : 'A veces sale rana. Mañana hay más lotes.', bueno ? 'bien' : '');
    sonido(bueno ? 'premio' : 'tic'); if (val - precio > 250) hito(`ha ganado una subasta de contenedores en el puerto: ${c.cosas.length} cosas por ${euros(precio)}`); };
  const adjudicar = () => { fin = true; if (lider === 'tu') { if (!pagar(precio, `Lote ${c.i + 1}`)) { c.estado = -1; return aduana('Sin dinero no hay contenedor. Se lo queda el siguiente.', 'mal'); } msg = '¡Adjudicado! Abriendo las puertas...'; pinta(); sonido('dinero'); setTimeout(() => { if (UI.abierto === id) abrirlo(); }, 1100); }
    else { c.estado = -1; msg = `Adjudicado a ${lider} por ${dinero(precio)}.`; pinta(); sonido('mal'); setTimeout(() => { if (UI.abierto === id) aduana(`${lider} se lo lleva por ${dinero(precio)}. Otra vez será.`, 'mal'); }, 1500); } };
  pinta();
  bucle(id, (dt) => { if (fin) return; reloj -= dt; if (reloj > 0) return;
    const otros = rivales.filter((r) => r.n !== lider && r.max >= precio + 10); if (otros.length && Math.random() < .9) { const r = otros[(Math.random() * otros.length) | 0], paso = r.max - precio > 200 ? 50 : r.max - precio > 60 ? 20 : 10; precio = Math.min(Math.round(r.max), precio + paso); lider = r.n; cuenta = 0; reloj = 1.3 + Math.random(); msg = `${r.n}: «${precio > c.salida * 2 ? 'Esto vale la pena' : 'Ahí va mi puja'}».`; sonido('tic'); pinta(); return; }
    if (!lider) { const r = rivales.slice().sort((a, b) => b.max - a.max)[0]; if (r.max >= precio) { lider = r.n; msg = `${r.n} abre la puja.`; reloj = 1.4; pinta(); return; } }
    cuenta++; reloj = 1.1; msg = ['¿Nadie da más? A la una...', 'A las dos...', 'A las tres...'][cuenta - 1] || ''; pinta(); if (cuenta >= 3) adjudicar(); });
}

/* ---------- EL MIRADOR (Las Colinas) ---------- */
function mirador() {
  const b = BX(), h = P.hora / 60, atard = h >= 19 && h < 21.5, noc = h >= 21.5 || h < 6.5, foto = b.foto === P.dia, banco = b.banco === P.dia;
  ficha('mirador', { quien: 'Charo', rol: 'vecina de Las Colinas', titulo: 'Mirador de Las Colinas', frase: atard ? 'Mira qué atardecer sobre el valle. Ahora es cuando hay que hacerse la foto.' : noc ? 'De noche se ven todas las estrellas desde aquí arriba.' : 'Desde aquí se ve todo el valle. Al atardecer se pone precioso.',
    ops: [
      { k: 'foto', n: 'Hacerte una foto', txt: atard ? 'Al atardecer: +15 de fama' : noc ? 'Con estrellas: +8 de fama' : '+4 de fama (al atardecer, mucho más)', no: foto ? 'Ya te hiciste la foto de hoy' : '', f: () => fotoMirador(atard, noc) },
      { k: 'banco', n: 'Sentarte a mirar el valle', txt: '+25 de energía · pasan 40 minutos', no: banco ? 'Hoy ya descansaste aquí' : '', f: () => { b.banco = P.dia; energia(25); if (P.hora < 1440 - 41) P.hora += 40; aviso('Un rato mirando el valle. Se está en la gloria. <b>+25 de energía</b>', 3, 'bien'); cerrar(); } },
    ], pie: 'Una foto y un descanso al día' });
}
function fotoMirador(atard, noc) {
  estilos(); const b = BX(); b.foto = P.dia; const premio = atard ? 15 : noc ? 8 : 4;
  const p = abrir('foto', `<h2>¡Foto!</h2><p class="sub">${atard ? 'Atardecer sobre el valle' : noc ? 'Noche estrellada en Las Colinas' : 'El valle a pleno sol'}</p><div class="lgPola"><canvas width="380" height="240"></canvas><p>${P.nombre || 'Tú'} en el Mirador de Las Colinas</p><small>Día ${P.dia}</small></div><button class="lgBtn" data-a="ok">Subirla al móvil</button>`, 'tiendaP');
  const cv = p.querySelector('canvas'), g = cv.getContext('2d'), w = cv.width, hh = cv.height, r = azarDe(P.dia * 31 + 5);
  const cielo = atard ? ['#2a2a6a', '#e8607a', '#ffb05a'] : noc ? ['#050818', '#0e1638', '#1a2450'] : ['#3a8ad8', '#8ac4f0', '#d8ecff'], gr = g.createLinearGradient(0, 0, 0, hh * .75);
  cielo.forEach((c, i) => gr.addColorStop(i / 2, c)); g.fillStyle = gr; g.fillRect(0, 0, w, hh);
  if (noc) { for (let i = 0; i < 140; i++) { g.fillStyle = `rgba(255,255,255,${.3 + r() * .7})`; g.fillRect(r() * w, r() * hh * .6, r() < .1 ? 2 : 1, r() < .1 ? 2 : 1); } g.fillStyle = '#f4f0dc'; g.beginPath(); g.arc(w * .78, hh * .2, 14, 0, 7); g.fill(); g.fillStyle = '#0e1638'; g.beginPath(); g.arc(w * .78 + 6, hh * .2 - 3, 12, 0, 7); g.fill(); }
  else { const sx = atard ? w * .32 : w * .7, sy = atard ? hh * .52 : hh * .16, sg = g.createRadialGradient(sx, sy, 0, sx, sy, atard ? 90 : 50); sg.addColorStop(0, atard ? 'rgba(255,230,150,1)' : 'rgba(255,255,230,1)'); sg.addColorStop(.25, atard ? 'rgba(255,170,90,.8)' : 'rgba(255,255,220,.5)'); sg.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = sg; g.fillRect(0, 0, w, hh); }
  const capa = (base, alto, col, n) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, hh); for (let x = 0; x <= w + 1; x += w / n) g.lineTo(x, base - r() * alto); g.lineTo(w, hh); g.fill(); };
  const tonos = atard ? ['#6a3a6a', '#4a2a50', '#2a1a34'] : noc ? ['#141c38', '#0e1428', '#080c1a'] : ['#7a9ab8', '#5a7a6a', '#3a5a3a'];
  capa(hh * .55, 50, tonos[0], 9); capa(hh * .68, 40, tonos[1], 14);
  g.fillStyle = atard ? 'rgba(255,150,110,.55)' : noc ? 'rgba(60,80,140,.5)' : 'rgba(120,180,230,.7)'; g.beginPath(); g.ellipse(w * .55, hh * .8, w * .3, 12, 0, 0, 7); g.fill();
  capa(hh * .95, 30, tonos[2], 22); g.fillStyle = tonos[2]; g.fillRect(0, hh * .93, w, hh);
  g.fillStyle = noc ? '#05060c' : '#2a1e16'; g.fillRect(0, hh - 34, w, 5); g.fillRect(0, hh - 14, w, 4); for (let x = 8; x < w; x += 46) g.fillRect(x, hh - 36, 5, 36);
  p.querySelector('[data-a="ok"]').onclick = () => { cerrar(); fama(premio, atard ? 'Foto al atardecer en el mirador' : 'Foto en el mirador'); if (atard) hito('ha subido una foto del atardecer desde el Mirador de Las Colinas'); };
  sonido('tic');
}

/* ---------- VILLA SALGADO (Las Colinas): Don Ernesto compra cosas buenas; fiesta en la piscina ---------- */
function mansion(msg = '', tono = '') {
  const b = BX(), veto = b.veto === P.dia, fiestaH = entreHoras(22, 3), fueFiesta = b.fiesta === noDe();
  const buenas = P.inv.map((o, k) => ({ o, k })).filter(({ o }) => !o.roto && o.suc <= .1 && o.vr >= 1), ops = [];
  if (fiestaH) ops.push({ k: 'fiesta', n: 'Fiesta en la piscina', txt: '+60 de fama · hace falta ser Popular (150) y estilo 8', no: fueFiesta ? 'Ya estuviste esta noche' : veto ? 'Hoy no eres bienvenido' : P.fama < 150 ? `Te falta fama: ${Math.round(P.fama)} / 150` : P.estilo < 8 ? `Te falta estilo: ${P.estilo} / 8` : '', f: fiesta });
  for (const { o, k } of buenas) ops.push({ k: 'diamante', n: `Vender ${nombre(o)}`, txt: 'Don Ernesto paga un 40 % más que Chollazo... si es auténtico', pr: dinero(valorTope(o, mercado()) * 1.4), no: veto ? 'Hoy no te compran nada' : '', f: () => venderErnesto(o, k) });
  if (!buenas.length) ops.push({ k: 'diamante', n: 'Vender a Don Ernesto', txt: '', no: 'Solo compra cosas buenas (no las normales), limpias y sin romper', f: () => {} });
  ficha('mansion', { quien: 'Benito', rol: 'mayordomo de Villa Salgado', titulo: 'Villa Salgado', tono: msg ? tono : veto ? 'mal' : '', frase: msg || (veto ? 'Después de lo de hoy, el señor no quiere verle por aquí. Vuelva mañana.' : fiestaH ? 'Esta noche hay fiesta en la piscina. Solo para gente de la que se habla.' : 'Don Ernesto colecciona cosas buenas. Si trae algo de calidad y como nuevo, se lo paga bien. Las imitaciones, ni se le ocurra.'),
    ops, pie: 'Las fiestas en la piscina son de 22:00 a 03:00' });
}
function venderErnesto(o, k) {
  const b = BX(); if (P.inv[k] !== o) return mansion();
  if (o.falso) { b.veto = P.dia; sonido('mal'); return mansion('Esto es una imitación. Don Ernesto no olvida estas cosas. Hoy no vuelva por aquí.', 'mal'); }
  const v = Math.round(valorTope(o, mercado()) * 1.4); P.inv.splice(k, 1); cobrar(v, 'Lo compra Don Ernesto'); sonido('dinero');
  window.dispatchEvent(new CustomEvent('venta', { detail: { o, v } })); window.dispatchEvent(new CustomEvent('meta', { detail: 'vender' }));
  mansion(`Excelente pieza. Aquí tiene ${dinero(v)}. El señor estará encantado.`, 'bien');
}
function fiesta() { BX().fiesta = noDe(); energia(-10); cerrar(); fama(60, 'Fiesta en la piscina de Villa Salgado'); hito('está en la fiesta de la piscina de Villa Salgado'); sonido('meta'); }

/* ---------- TALLERES MANOLO (La Colonia) ---------- */
function tallerColonia(msg = '', tono = '') {
  const b = BX(), abierto = entreHoras(9, 20), espera = b.manoT ? b.manoT + 180 - minuto() : 0, rotos = P.inv.map((o, k) => ({ o, k })).filter(({ o }) => o.roto);
  ficha('tallerC', { quien: 'Manolo', rol: 'mecánico de La Colonia', titulo: 'Talleres Manolo', tono, frase: msg || (abierto ? '¿Sabes apretar una rueda en estrella? Échame una mano y te pago. Y si traes algo roto, te lo arreglo en un momento.' : 'Cerrado. Abro de 9:00 a 20:00, que también tengo vida.'),
    ops: [
      { k: 'llave', n: 'Echar una mano', txt: 'Aprieta las tuercas en el orden que te diga · hasta 70 €', pr: 'Trabajo', no: !abierto ? 'Cerrado ahora' : espera > 0 ? `Vuelve en ${Math.ceil(espera / 60)} h: ya no hay coches` : P.energia < 15 ? 'Estás sin energía' : '', f: tuercas },
      ...rotos.map(({ o, k }) => ({ k: 'llave', n: `Arreglar ${nombre(o)}`, txt: `Reparación exprés · arreglado valdrá más que ahora (~${dinero(valorReal(o, mercado()))})`, pr: dinero(Math.max(8, valorTope(o) * .3)), no: abierto ? '' : 'Cerrado ahora',
        f: () => { const v = Math.round(Math.max(8, valorTope(o) * .3)); if (P.inv[k] !== o) return tallerColonia(); if (!pagar(v, 'Reparación')) return; o.roto = false; sonido('premio'); tallerColonia(`Listo: ${nombre(o)} funciona como un reloj. Ahora límpialo y véndelo.`, 'bien'); } })),
    ], pie: rotos.length ? '' : 'Si compras algo roto en el rastro, Manolo te lo arregla sin herramientas' });
}
function tuercas() {
  estilos(); const id = 'tuercas', W = 440, H = 300; let ronda = 0, bien = 0, fase = 'ver', sec = [], paso = 0, tt = 0, marca = -1, error = -1, n = 5, msgT = '';
  const p = abrir(id, `<div style="--lc:${COLN.Manolo}"><h2>Aprieta en estrella</h2><p class="sub">Mira el orden en que Manolo señala las tuercas y repítelo con clics</p><canvas class="lgJuego" width="${W}" height="${H}"></canvas><div class="lgMarc"><span>Rueda <b data-r>1/3</b></span><span data-e>Mira bien...</span><span>Bien <b data-b>0</b></span></div></div>`, 'tiendaP');
  const cv = p.querySelector('canvas'), g = cv.getContext('2d'), cx = W / 2, cy = H / 2, R = 64, hechas = new Set();
  const pos = (i) => ({ x: cx + Math.cos(-Math.PI / 2 + i / n * Math.PI * 2) * R, y: cy + Math.sin(-Math.PI / 2 + i / n * Math.PI * 2) * R });
  const nueva = () => { n = 5 + ronda; const L = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [L[i], L[j]] = [L[j], L[i]]; } sec = L; paso = 0; tt = -.6; fase = 'ver'; error = -1; msgT = 'Mira bien...'; };
  nueva();
  const toca = (i) => { if (fase !== 'tu' || hechas.has(i)) return; if (sec[paso] === i) { hechas.add(i); paso++; sonido('tic'); if (paso >= n) { bien++; fase = 'ok'; tt = 0; msgT = '¡Perfecto!'; sonido('premio'); } } else { error = i; fase = 'mal'; tt = 0; msgT = 'Esa no era'; sonido('mal'); } };
  cv.onpointerdown = (e) => { const rc = cv.getBoundingClientRect(), x = (e.clientX - rc.left) * W / rc.width, y = (e.clientY - rc.top) * H / rc.height; for (let i = 0; i < n; i++) { const q = pos(i); if (Math.hypot(q.x - x, q.y - y) < 20) return toca(i); } };
  if (window.prueba) window.tuercasPrueba = { toca, get sec() { return sec; }, get fase() { return fase; } };
  const acabar = () => { const pago = bien * 20 + (bien === 3 ? 10 : 0); BX().manoT = minuto(); energia(-8); if (pago) cobrar(pago, 'Sueldo del taller'); tallerColonia(pago ? `${bien === 3 ? '¡Eres un crack! ' : ''}Toma ${dinero(pago)}. Vuelve cuando quieras.` : 'Mejor que no toques más coches hoy, ¿eh?', pago ? 'bien' : 'mal'); };
  bucle(id, (dt) => { tt += dt;
    if (fase === 'ver') { const k = Math.floor(tt / .62); marca = tt > 0 && k < n && (tt % .62) < .45 ? sec[k] : -1; if (tt > 0 && (tt % .62) < dt && k < n) sonido('tic'); if (tt > n * .62 + .2) { fase = 'tu'; hechas.clear(); msgT = 'Tu turno'; } }
    if ((fase === 'ok' || fase === 'mal') && tt > 1.1) { ronda++; hechas.clear(); if (ronda >= 3) { acabar(); return false; } nueva(); }
    g.fillStyle = '#2a2420'; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(255,255,255,.04)'; for (let i = 0; i < 12; i++) g.fillRect(i * 40, 0, 2, H);
    g.fillStyle = '#121212'; g.beginPath(); g.arc(cx, cy, 128, 0, 7); g.fill(); g.strokeStyle = '#2a2a2a'; g.lineWidth = 3; for (let a = 0; a < 40; a++) { const an = a / 40 * Math.PI * 2; g.beginPath(); g.moveTo(cx + Math.cos(an) * 112, cy + Math.sin(an) * 112); g.lineTo(cx + Math.cos(an) * 126, cy + Math.sin(an) * 126); g.stroke(); }
    const ll = g.createRadialGradient(cx - 20, cy - 30, 10, cx, cy, 100); ll.addColorStop(0, '#e8e8f0'); ll.addColorStop(1, '#7a7a88'); g.fillStyle = ll; g.beginPath(); g.arc(cx, cy, 100, 0, 7); g.fill();
    g.fillStyle = '#5a5a66'; for (let i = 0; i < 5; i++) { g.save(); g.translate(cx, cy); g.rotate(i / 5 * Math.PI * 2 + Math.PI / 5); g.beginPath(); g.ellipse(0, -76, 12, 18, 0, 0, 7); g.fill(); g.restore(); }
    g.fillStyle = '#b8b8c4'; g.beginPath(); g.arc(cx, cy, 30, 0, 7); g.fill(); g.fillStyle = '#3a3a44'; g.beginPath(); g.arc(cx, cy, 10, 0, 7); g.fill();
    for (let i = 0; i < n; i++) { const q = pos(i), on = marca === i, ok = hechas.has(i), mal = error === i; g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.arc(q.x + 2, q.y + 3, 15, 0, 7); g.fill();
      g.fillStyle = mal ? '#ff4a4a' : ok ? '#3ae89a' : on ? '#ffd23a' : '#d0d0d8'; g.beginPath(); for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + (ok ? .5 : 0); g.lineTo(q.x + Math.cos(a) * 14, q.y + Math.sin(a) * 14); } g.closePath(); g.fill(); g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.arc(q.x, q.y, 6, 0, 7); g.fill();
      if (on) { g.strokeStyle = '#ffd23a'; g.lineWidth = 3; g.beginPath(); g.arc(q.x, q.y, 21, 0, 7); g.stroke(); } }
    p.querySelector('[data-r]').textContent = `${Math.min(3, ronda + 1)}/3`; p.querySelector('[data-b]').textContent = bien; p.querySelector('[data-e]').textContent = msgT;
  });
}

/* ---------- CANCHA DE LA COLONIA: reto de triples ---------- */
function cancha(msg = '', tono = '') {
  const abierta = entreHoras(9, 24);
  ficha('cancha', { quien: 'Yeray', rol: 'el que manda en la cancha', titulo: 'Reto de triples', tono, frase: msg || (abierta ? 'Diez tiros desde la línea de tres. Si metes más que yo, te llevas el doble. ¿Te atreves?' : 'A estas horas no se ve el aro. Mañana.'),
    ops: [20, 50, 100].map((v) => ({ k: 'balon', n: `Apostar ${v} €`, txt: `Si ganas te llevas ${v * 2} €${v >= 100 ? ' y mucha fama' : ''}`, pr: `${v} €`, no: abierta ? '' : 'Cancha cerrada', f: () => { if (!pagar(v, 'Reto de triples')) return; triples(v); } })),
    pie: 'Espacio o clic para tirar cuando la marca esté en la zona verde' });
}
function triples(apuesta) {
  estilos(); const id = 'triples', W = 520, H = 320, rival = 4 + ((Math.random() * 4) | 0); let tiro = 0, dentro = 0, x = 0, dir = 1, vel = 1.1, zona = { a: .4, b: .66 }, bola = null, fin = null, msgT = 'Tu turno';
  const p = abrir(id, `<div style="--lc:${COLN.Yeray}"><h2>Reto de triples</h2><p class="sub">Yeray ha metido <b>${rival}</b> de 10 · apuesta ${dinero(apuesta)}</p><canvas class="lgJuego" width="${W}" height="${H}"></canvas><div class="lgMarc"><span>Tiro <b data-t>1/10</b></span><span data-e></span><span>Canastas <b data-c>0</b></span></div></div>`, 'tiendaP');
  const cv = p.querySelector('canvas'), g = cv.getContext('2d'), T = teclado(id);
  const nuevaZona = () => { const w = .26 - tiro * .012, c = .2 + Math.random() * (.6 - w); zona = { a: c, b: c + w }; vel = 1.1 + tiro * .09; };
  nuevaZona();
  const tirar = () => { if (bola || fin) return; const ok = x >= zona.a && x <= zona.b, casi = !ok && (Math.abs(x - zona.a) < .05 || Math.abs(x - zona.b) < .05); bola = { t: 0, ok, casi, corto: x < zona.a }; sonido('tic'); };
  cv.onpointerdown = tirar;
  if (window.prueba) window.triplesPrueba = { tirar, get x() { return x; }, set x(v) { x = v; }, get zona() { return zona; } };
  const acabar = () => { let r; if (dentro > rival) { cobrar(apuesta * 2, 'Ganas el reto de triples'); fama(apuesta >= 100 ? 20 : 6, 'Le has ganado a Yeray'); sonido('premio'); r = ['¡Ganas!', `${dentro} a ${rival} · te llevas ${dinero(apuesta * 2)}`]; }
    else if (dentro === rival) { cobrar(apuesta, 'Empate: te devuelve la apuesta'); r = ['Empate', `${dentro} a ${rival} · recuperas tu apuesta`]; } else { sonido('mal'); r = ['Gana Yeray', `${dentro} a ${rival} · pierdes ${dinero(apuesta)}`]; }
    if (dentro >= 9) hito(`ha metido ${dentro} de 10 triples en la cancha de La Colonia`); fin = r;
    setTimeout(() => { if (UI.abierto === id) cancha(dentro > rival ? 'Vale, vale... hoy estás fino. La revancha mañana.' : dentro === rival ? 'Empate. Nadie paga a nadie.' : 'Lo que yo decía: la cancha es mía.', dentro > rival ? 'bien' : dentro === rival ? '' : 'mal'); }, 2400); };
  const aro = { x: 410, y: 128 }, mano = { x: 110, y: 228 };
  bucle(id, (dt) => {
    if (T.Space) { T.Space = false; tirar(); }
    if (!bola && !fin) { x += dir * vel * dt; if (x > 1) { x = 1; dir = -1; } if (x < 0) { x = 0; dir = 1; } }
    if (bola) { bola.t += dt * 1.25; if (bola.t >= 1.35) { tiro++; if (bola.ok) dentro++; msgT = bola.ok ? '¡Dentro!' : bola.casi ? '¡Uy, por poco!' : bola.corto ? 'Corto' : 'Largo'; bola = null; if (tiro >= 10) acabar(); else nuevaZona(); } else if (bola.t >= 1 && !bola.sono) { bola.sono = 1; sonido(bola.ok ? 'dinero' : 'golpe'); } }
    const cielo = g.createLinearGradient(0, 0, 0, H); cielo.addColorStop(0, '#2a3a5a'); cielo.addColorStop(1, '#4a6a8a'); g.fillStyle = cielo; g.fillRect(0, 0, W, H);
    g.fillStyle = '#8a7a6a'; g.fillRect(0, 96, W, 74); g.fillStyle = 'rgba(0,0,0,.12)'; for (let i = 0; i < 9; i++) g.fillRect(i * 64 + 10, 106, 30, 22);
    g.strokeStyle = 'rgba(30,30,40,.7)'; g.lineWidth = 1.5; for (let i = 0; i < 40; i++) { g.beginPath(); g.moveTo(i * 14, 60); g.lineTo(i * 14 + 110, 170); g.moveTo(i * 14, 60); g.lineTo(i * 14 - 110, 170); g.stroke(); } g.fillStyle = '#3a3a44'; g.fillRect(0, 58, W, 3);
    g.fillStyle = '#2a6a4a'; g.fillRect(0, 170, W, H - 170); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 3; g.beginPath(); g.ellipse(430, 200, 290, 74, 0, Math.PI * .5, Math.PI * 1.05); g.stroke();
    g.fillStyle = '#8a8a94'; g.fillRect(452, 80, 8, 160); g.fillStyle = '#f2f2f2'; g.fillRect(424, 62, 14, 66); g.strokeStyle = '#c0392b'; g.lineWidth = 2; g.strokeRect(424, 88, 14, 22);
    g.strokeStyle = '#ff6a1a'; g.lineWidth = 4; g.beginPath(); g.moveTo(aro.x - 20, aro.y); g.lineTo(aro.x + 14, aro.y); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1.5; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(aro.x - 18 + i * 8, aro.y); g.lineTo(aro.x - 13 + i * 5, aro.y + 22); g.stroke(); }
    g.fillStyle = '#1a1a22'; g.beginPath(); g.arc(98, 188, 11, 0, 7); g.fill(); g.fillRect(90, 199, 16, 42); g.fillRect(90, 241, 6, 34); g.fillRect(100, 241, 6, 34); g.save(); g.translate(104, 204); g.rotate(bola ? -1.2 : -.5); g.fillRect(0, -3, 22, 6); g.restore();
    let bx = mano.x + 6, by = mano.y - 40; if (bola) { const k = Math.min(1, bola.t), fx = bola.ok ? aro.x - 3 : bola.corto ? aro.x - 34 : aro.x + 22; bx = mano.x + 6 + (fx - mano.x - 6) * k; by = mano.y - 40 + (aro.y - 6 - (mano.y - 40)) * k - Math.sin(k * Math.PI) * 120;
      if (bola.t > 1) { const k2 = bola.t - 1; if (bola.ok) { bx = aro.x - 3; by = aro.y - 6 + k2 * 160; } else { bx = fx + (bola.corto ? -1 : 1) * k2 * 120; by = aro.y - 6 - Math.sin(k2 * 6) * 30 + k2 * 120; } } }
    g.fillStyle = '#e8701a'; g.beginPath(); g.arc(bx, by, 9, 0, 7); g.fill(); g.strokeStyle = '#3a1a0a'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(bx - 9, by); g.lineTo(bx + 9, by); g.moveTo(bx, by - 9); g.lineTo(bx, by + 9); g.stroke();
    const bxp = 22, byp = 40, bh = 220; g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(bxp - 4, byp - 4, 26, bh + 8); g.fillStyle = '#3a3a44'; g.fillRect(bxp, byp, 18, bh); g.fillStyle = '#3ae89a'; g.fillRect(bxp, byp + bh * (1 - zona.b), 18, bh * (zona.b - zona.a));
    g.fillStyle = '#fff'; g.fillRect(bxp - 6, byp + bh * (1 - x) - 2, 30, 4);
    if (fin) { g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(0, 0, W, H); g.textAlign = 'center'; g.fillStyle = dentro > rival ? '#ffd23a' : '#fff'; g.font = '700 56px Fredoka'; g.fillText(fin[0], W / 2, H / 2 - 4); g.font = '600 22px Fredoka'; g.fillStyle = '#fff'; g.fillText(fin[1], W / 2, H / 2 + 34); g.textAlign = 'left'; }
    p.querySelector('[data-t]').textContent = `${Math.min(10, tiro + 1)}/10`; p.querySelector('[data-c]').textContent = dentro; p.querySelector('[data-e]').textContent = msgT;
  }, () => T.fin());
}

/* ==================== LOS SITIOS EN 3D: edificios, gente y vida ==================== */
const angHacia = (a, b, k) => { let d = b - a; d = ((d + Math.PI * 3) % (Math.PI * 2)) - Math.PI; return a + d * k; };
function crearLugares(G, escena, { arbol, farola, plano, tex, B }) {
  const L = [], LB = [], LUZ = [], npcs = [], sitios = [], anim = [];
  const rotulo = (txt, color, alto, x, y, z, ry = 0) => { const l = letrero(txt, color, { alto }); l.position.set(x, y, z); l.rotation.y = ry; G.add(l); return l; };
  const etiqueta = (nom, rol, col) => { const t = textura(512, 140, (g, w, h) => { g.fillStyle = 'rgba(14,10,24,.82)'; g.beginPath(); g.roundRect(6, 10, w - 12, h - 20, 26); g.fill(); g.fillStyle = col; g.fillRect(6, 10, 10, h - 20);
      g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = '700 50px Fredoka, sans-serif'; g.fillText(nom, w / 2 + 4, 62); g.fillStyle = col; g.font = '600 30px Fredoka, sans-serif'; g.fillText(rol, w / 2 + 4, 104); });
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); s.scale.set(1.9, .52, 1); s.visible = false; G.add(s); return s; };
  const persona = (A, x, z, ry, nom, rol, { y = 0, baile = 0, mira = !!nom } = {}) => { const p = crearPersona({ ...aspecto(A.chica ? .1 : .9), ...A }); p.g.position.set(x, y, z); p.g.rotation.y = ry; G.add(p.g);
    const o = { p, x, z, r0: ry, baile, mira, fase: Math.random() * 9, vis: true }; if (nom) { o.et = etiqueta(nom, rol, COLN[nom] || '#ffd23a'); o.et.position.set(x, y + 2.28, z); } npcs.push(o); return o; };
  const sitio = (x, z, r, txt, sub, usar) => sitios.push({ zona: 'calle', x, z, r, txt, sub, usar });
  const tablas = (c1, c2) => { const t = textura(256, 256, (g, w, h) => { g.fillStyle = c1; g.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? 'rgba(0,0,0,.07)' : 'rgba(255,255,255,.05)'; g.fillRect(0, i * 32, w, 32); g.fillStyle = c2; g.fillRect(0, i * 32, w, 2); for (let k = 0; k < 3; k++) g.fillRect(((i * 97 + k * 89) % 256), i * 32, 2, 32); } for (let i = 0; i < 500; i++) { g.fillStyle = 'rgba(60,30,10,.10)'; g.fillRect(Math.random() * w, Math.random() * h, 14 + Math.random() * 30, 1); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  const BOMB = [];

  /* ---------- CHIRINGUITO EL FARO ---------- */
  { const cx = 128, cz = 20, tm = tablas('#a8784a', 'rgba(50,25,10,.55)'); tm.repeat.set(4, 4); plano(cx - 8, cx + 8, cz - 13.5, cz + 4.5, new THREE.MeshStandardMaterial({ map: tm, roughness: .85 }), .05);
    L.push(caja(10, 3, 3, 0xf2ece0, cx, 1.5, cz + 2.4), caja(10.06, .35, 3.06, 0x2a7ac8, cx, 2.55, cz + 2.4), caja(10.06, .12, 3.06, 0x2a7ac8, cx, .06, cz + 2.4));
    L.push(caja(7.4, .08, .38, 0x6a4a2a, cx - .6, 1.55, cz + .72), caja(7.4, .08, .38, 0x6a4a2a, cx - .6, 2.12, cz + .72));
    for (let i = 0; i < 34; i++) { const sh = i < 17, x = cx - 4 + (i % 17) * .42; LB.push(cil(.055, .065, .28 + (i * 7 % 3) * .04, [0x2a7a3a, 0x8a2a1a, 0xe8c85a, 0x3a5aa8, 0xf2f2f2, 0x5a3a1a][i * 5 % 6], x, sh ? 1.74 : 2.31, cz + .72, 8)); }
    LB.push(caja(1.3, 1.9, .7, 0xdadae2, cx + 4.1, .95, cz + .55), caja(1.1, .9, .02, 0x9ac8e8, cx + 4.1, 1.35, cz + .19));
    L.push(caja(9, 1.05, .7, 0x6a4a2a, cx, .53, cz - 1.6), caja(9.4, .08, .95, 0xf2ece0, cx, 1.1, cz - 1.6));
    for (let i = 0; i < 30; i++) L.push(cil(.06, .06, 1, i % 2 ? 0xc8a060 : 0xb89050, cx - 4.35 + i * .3, .5, cz - 1.98, 6));
    for (const s of [-1, 1]) { L.push(caja(.1, 1.05, 2.3, 0x6a4a2a, cx + s * 4.55, .53, cz - .2)); muro(cx + s * 4.55 - .1, cx + s * 4.55 + .1, cz - 1.3, cz + .9); }
    LB.push(cil(.04, .04, .3, 0xd8d8e0, cx + 1.4, 1.3, cz - 1.5, 8), cil(.04, .04, .3, 0xd8d8e0, cx + 1.7, 1.3, cz - 1.5, 8), caja(.6, .05, .15, 0xd8d8e0, cx + 1.55, 1.45, cz - 1.5));
    for (const [a, b] of [[-5.6, -4.6], [5.6, -4.6], [-5.6, 3.8], [5.6, 3.8]]) { L.push(cil(.14, .16, 3.7, 0x7a5a3a, cx + a, 1.85, cz + b, 8)); muro(cx + a - .2, cx + a + .2, cz + b - .2, cz + b + .2); }
    L.push(pinta(new THREE.ConeGeometry(8.6, 1.9, 4, 1).rotateY(Math.PI / 4).scale(1.06, 1, .82).translate(cx, 4.6, cz - .4), 0xc8a868), caja(12.9, .14, .14, 0x6a4a2a, cx, 3.66, cz - 5.38), caja(12.9, .14, .14, 0x6a4a2a, cx, 3.66, cz + 4.58));
    for (let x = -6.3; x <= 6.3; x += .26) for (const z of [-5.45, 4.65]) L.push(caja(.2, .42, .04, (x * 10 | 0) % 2 ? 0xb89858 : 0xc8a868, cx + x, 3.43, cz + z));
    for (let z = -5.3; z <= 4.5; z += .26) for (const x of [-6.45, 6.45]) L.push(caja(.04, .42, .2, (z * 10 | 0) % 2 ? 0xb89858 : 0xc8a868, cx + x, 3.43, cz + z));
    for (let i = 0; i <= 16; i++) { const x = cx - 6.2 + i * .775, y = 3.3 - Math.sin(i / 16 * Math.PI * 4) ** 2 * .22; BOMB.push(esf(.075, 0xffffff, x, y, cz - 5.5, 1, 1, 1, 8)); }
    L.push(caja(7.6, 1.05, .12, 0x3a2416, cx, 4.25, cz - 5.55)); rotulo('CHIRINGUITO EL FARO', '#ff8ad8', .62, cx, 4.25, cz - 5.63, Math.PI);
    for (let i = 0; i < 6; i++) { const x = cx - 3.6 + i * 1.44, z = cz - 2.55; L.push(cil(.24, .24, .07, 0xd84a3a, x, .8, z, 12), cil(.035, .045, .78, 0x2a2a2e, x, .4, z, 6), cil(.2, .22, .03, 0x2a2a2e, x, .03, z, 10)); }
    for (const [x, z] of [[cx - 6, cz - 7.5], [cx + 6, cz - 7.5], [cx - 4.5, cz - 11.5], [cx + 4.5, cz - 11.5], [cx + 1, cz - 13]]) {
      L.push(cil(.55, .55, .05, 0xf2f2f2, x, .76, z, 16), cil(.05, .05, .76, 0x2a2a2e, x, .38, z, 6), cil(.04, .04, 2.6, 0x8a6a4a, x, 1.3, z, 6), pinta(new THREE.ConeGeometry(1.5, .55, 12).translate(x, 2.7, z), 0xc8a868));
      for (const [a, b] of [[.9, 0], [-.9, 0], [0, .9], [0, -.9]]) L.push(caja(.42, .05, .42, 0x2a7ac8, x + a, .46, z + b), caja(Math.abs(b) ? .42 : .05, .45, Math.abs(a) ? .42 : .05, 0x2a7ac8, x + a * 1.22, .7, z + b * 1.22), cil(.02, .02, .45, 0xd8d8e0, x + a, .23, z + b, 4));
      muro(x - .6, x + .6, z - .6, z + .6); }
    muro(cx - 5, cx + 5, cz + .9, cz + 3.9); muro(cx - 4.5, cx + 4.5, cz - 1.95, cz - 1.25);
    const luz = new THREE.PointLight(0xffa8d8, 0, 18, 1.5); luz.position.set(cx, 3, cz - 5); G.add(luz); LUZ.push((n) => { luz.intensity = n * 12; });
    persona({ chica: true, peinado: 'coleta', arriba: 'camiseta', ropa: 0xf2f2f2, ropa2: 0x2a7ac8, pant: 0x22283a }, cx - .6, cz - .7, Math.PI, 'Lola', 'camarera');
    persona({ chica: false, arriba: 'camisa', ropa: 0xe86a9a }, cx + 2.7, cz - 2.95, 0, '', '', { mira: false }); persona({ chica: true, arriba: 'top', ropa: 0x3ab0c0 }, cx - 2.2, cz - 3.0, .2, '', '', { mira: false });
    sitio(cx, cz - 3.3, 2.8, () => 'Chiringuito El Faro', () => (entreHoras(10, 3) ? 'Habla con Lola: bebidas, paella y rondas' : 'Cerrado · abre a las 10:00'), () => chiringuito());
    LUGARES.chiringuito = { x: cx, z: cz - 5 }; MARCAS.push({ x: cx, z: cz - 1, c: '#ff6aa8', k: 'copa', n: 'Chiringuito El Faro' }); }

  /* ---------- MOTOS DE AGUA ---------- */
  const motoGeo = (col, rot = 0, x = 0, y = 0, z = 0) => junta(esf(.5, 0xf2f2f2, 0, .3, 0, 2.5, .55, .95, 16), esf(.46, col, -.1, .42, 0, 2.05, .42, .86, 14), caja(.95, .18, .42, 0x1a1a22, -.38, .66, 0), caja(.12, .38, .12, 0x1a1a22, .42, .7, 0), cil(.03, .03, .74, 0x1a1a22, .46, .9, 0, 6).rotateX(Math.PI / 2).translate(0, 0, 0), caja(.3, .1, .5, 0x1a1a22, .8, .55, 0)).rotateY(rot).translate(x, y, z);
  { const kx = 144, kz = 50;
    L.push(caja(2.6, 2.3, 3.2, 0x2a7ac8, kx, 1.15, kz), caja(.5, .08, 2.8, 0xf2f2f2, kx - 1.5, 1.1, kz), caja(.06, .9, 2.6, 0x1a2a3a, kx - 1.31, 1.7, kz), caja(2.7, .14, 3.3, 0xf2f2f2, kx, 2.36, kz));
    for (let i = 0; i < 8; i++) L.push(caja(1.4, .05, .42, i % 2 ? 0xf2f2f2 : 0xe83a3a, kx - 1.9, 2.25 - .06, kz - 1.5 + i * .43).rotateZ(0));
    for (let i = 0; i < 4; i++) L.push(caja(.5, .62, .14, 0xff7a1a, kx - .6 + i * .55, 1.3, kz + 1.68), caja(.3, .08, .15, 0x1a1a22, kx - .6 + i * .55, 1.2, kz + 1.69));
    L.push(caja(.12, .9, 3.6, 0x10202e, kx - 1.36, 3.0, kz)); rotulo('MOTOS DE AGUA', '#3ad8ff', .55, kx - 1.44, 3.0, kz, -Math.PI / 2);
    { const t = textura(256, 320, (g, w, h) => { g.fillStyle = '#f4efe2'; g.fillRect(0, 0, w, h); g.fillStyle = '#2a7ac8'; g.fillRect(0, 0, w, 70); g.fillStyle = '#fff'; g.font = '700 40px Fredoka, sans-serif'; g.textAlign = 'center'; g.fillText('ALQUILER', w / 2, 50);
        g.fillStyle = '#1a2a3a'; g.font = '600 30px Fredoka, sans-serif'; g.fillText('Carrera de boyas', w / 2, 120); g.fillText('3 vueltas', w / 2, 158); g.fillStyle = '#e83a3a'; g.font = '700 84px Fredoka, sans-serif'; g.fillText('30 €', w / 2, 250); g.fillStyle = '#6a6a72'; g.font = '600 22px Fredoka, sans-serif'; g.fillText('10:00 - 20:00', w / 2, 296); });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.25), new THREE.MeshStandardMaterial({ map: t, roughness: .8 })); m.position.set(kx - 3.3, 1.35, kz - 2.6); m.rotation.y = -Math.PI / 2; G.add(m); L.push(cil(.04, .04, 1.9, 0x5a5a62, kx - 3.26, .95, kz - 2.6, 6)); }
    LB.push(motoGeo(0xe83a3a, .15, 148.6, .02, kz - 3), motoGeo(0x2a7ac8, -.1, 148.8, .02, kz + 3)); muro(147.3, 149.9, kz - 3.6, kz - 2.4); muro(147.3, 149.9, kz + 2.4, kz + 3.6); muro(kx - 1.3, kx + 1.3, kz - 1.6, kz + 1.6);
    persona({ chica: false, peinado: 'rapado', arriba: 'camiseta', ropa: 0xff7a1a, ropa2: 0x1a1a1e, pant: 0x2a5aa8, piel: 0xc68b62 }, kx - 2.1, kz - 1, -Math.PI / 2, 'Kike', 'motos de agua');
    sitio(kx - 2.4, kz, 2.8, () => 'Motos de agua', () => (entreHoras(10, 20) ? 'Habla con Kike: carrera de boyas, 30 €' : 'Cerrado · de 10:00 a 20:00'), () => motos());
    LUGARES.motos = { x: kx - 2.4, z: kz }; MARCAS.push({ x: kx, z: kz, c: '#2fb8e0', k: 'moto', n: 'Motos de agua' });
    // en el mar: circuito de boyas y dos motos dando vueltas
    const cxm = 172, czm = 50, boyas = new THREE.Mesh(junta(...Array.from({ length: 12 }, (_, i) => { const a = i / 12 * Math.PI * 2; return junta(esf(.38, 0xff6a1a, cxm + Math.cos(a) * 19, 0, czm + Math.sin(a) * 12, 1, .8, 1, 10), cil(.05, .05, .5, 0xf2f2f2, cxm + Math.cos(a) * 19, .4, czm + Math.sin(a) * 12, 6)); })), MAT_BRILLO); boyas.position.y = -.4; G.add(boyas);
    const estelaT = textura(128, 64, (g, w, h) => { const r = g.createLinearGradient(0, 0, w, 0); r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(1, 'rgba(255,255,255,.75)'); g.fillStyle = r; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, h * .35); g.lineTo(w, h * .65); g.lineTo(0, h); g.fill(); });
    const motosMar = [[0xe8b23a, 1, 0, 16, 9.5, .55], [0x3ac86a, -1, 2.2, 22, 14, .45]].map(([col, dir, f, rx, rz, w]) => { const g = new THREE.Group(), cuerpo = new THREE.Group(); g.add(cuerpo);
      cuerpo.add(new THREE.Mesh(motoGeo(col), MAT_BRILLO), new THREE.Mesh(junta(cap(.17, .34, 0xff7a1a, -.35, 1.12, 0).rotateZ(-.35), esf(.13, 0xe0ac86, -.18, 1.56, 0), caja(.5, .09, .09, 0xff7a1a, .1, 1.18, .17).rotateZ(-.2), caja(.5, .09, .09, 0xff7a1a, .1, 1.18, -.17).rotateZ(-.2), caja(.5, .12, .12, 0x22283a, -.3, .78, .14), caja(.5, .12, .12, 0x22283a, -.3, .78, -.14), esf(.14, 0x1a1a1e, -.2, 1.62, 0, 1, .6, 1, 10)), MAT));
      const es = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.6).rotateX(-Math.PI / 2).translate(-4.4, .12, 0), new THREE.MeshBasicMaterial({ map: estelaT, transparent: true, depthWrite: false })); g.add(es); G.add(g); return { g, cuerpo, dir, f, rx, rz, w }; });
    anim.push((t) => { const ver = entreHoras(9, 21); boyas.position.y = -.42 + Math.sin(t * 1.6) * .06; for (const m of motosMar) { m.g.visible = ver; if (!ver) continue; const a = t * m.w * m.dir + m.f, x = cxm + Math.cos(a) * m.rx, z = czm + Math.sin(a) * m.rz, dx = -Math.sin(a) * m.rx * m.dir, dz = Math.cos(a) * m.rz * m.dir;
      m.g.position.set(x, -.55 + Math.sin(t * 3 + m.f) * .05, z); m.g.rotation.y = Math.atan2(-dz, dx); m.cuerpo.rotation.x = -.28 * m.dir; m.cuerpo.rotation.z = Math.sin(t * 5 + m.f) * .04 + .06; } }); }

  /* ---------- LONJA DEL PUERTO ---------- */
  let tablero = null;
  { const cx = 81, cz = -106, baldosa = textura(256, 256, (g, w, h) => { g.fillStyle = '#b8c0c4'; g.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { g.fillStyle = `rgba(${(i + j) % 2 ? '255,255,255,.08' : '0,0,0,.05'})`; g.fillRect(i * 32 + 1, j * 32 + 1, 30, 30); } for (let i = 0; i < 18; i++) { g.fillStyle = 'rgba(90,110,130,.18)'; g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, 10 + Math.random() * 30, 6 + Math.random() * 14, Math.random() * 3, 0, 7); g.fill(); } }); baldosa.wrapS = baldosa.wrapT = THREE.RepeatWrapping; baldosa.repeat.set(8, 5);
    plano(68, 94, -113.5, -98.4, new THREE.MeshStandardMaterial({ map: baldosa, roughness: .25, metalness: .1 }), .03);
    L.push(caja(26, 4.6, .3, 0xe8e8e0, cx, 2.3, -113.35), caja(26.02, 1.3, .32, 0x3a6a9a, cx, .65, -113.35), caja(.3, 4.6, 7, 0xe8e8e0, 68.15, 2.3, -110), caja(.3, 4.6, 7, 0xe8e8e0, 93.85, 2.3, -110), caja(.32, 1.3, 7.02, 0x3a6a9a, 68.15, .65, -110), caja(.32, 1.3, 7.02, 0x3a6a9a, 93.85, .65, -110));
    for (const x of [68.5, 75, 81, 87, 93.5]) { L.push(cil(.22, .22, 4.9, 0xd8d8d0, x, 2.45, -98.9, 10)); muro(x - .25, x + .25, -99.15, -98.65); }
    L.push(caja(27, .35, 15.8, 0x2a5a8a, cx, 5.05, -106), caja(27.2, 1, .2, 0x2a5a8a, cx, 4.55, -98.2), caja(27.2, .14, .26, 0xf2f2f2, cx, 4.02, -98.15));
    { const te = new THREE.Mesh(new THREE.PlaneGeometry(26.4, 15.4).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xd8dce0, emissive: 0x5a6470, roughness: .9 })); te.position.set(cx, 4.86, -106); G.add(te); }
    rotulo('LONJA DEL PUERTO', '#8ae0ff', .72, cx, 4.58, -98.05);
    const tubos = []; for (const x of [73, 81, 89]) for (const z of [-102, -108]) tubos.push(caja(3, .07, .2, 0xffffff, x, 4.82, z)); G.add(new THREE.Mesh(junta(tubos), neon(0xe8f4ff, 1.6)));
    L.push(caja(3.2, 1.1, 1, 0x5a3a2a, cx, .55, -103.4), caja(3.4, .08, 1.15, 0x3a2416, cx, 1.12, -103.4), cil(.015, .015, .4, 0x1a1a1e, cx + .5, 1.35, -103.2, 4), esf(.05, 0x1a1a1e, cx + .5, 1.56, -103.15, 1, 1, 1, 8)); muro(cx - 1.6, cx + 1.6, -103.9, -102.9);
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 160; const tt = new THREE.CanvasTexture(cv); tt.colorSpace = THREE.SRGBColorSpace;
    const pan = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 2), new THREE.MeshBasicMaterial({ map: tt, toneMapped: false })); pan.position.set(cx, 3.2, -113.18); G.add(pan); L.push(caja(6.7, 2.3, .1, 0x1a1a1e, cx, 3.2, -113.24));
    tablero = { cv, tt, t: 0 };
    const pez = (x, y, z, c, s = 1) => esf(.085 * s, c, x, y, z, 3.2, 1, 1.3, 8);
    const ESPEC = [[0xb8c4cc, 1], [0xc87a8a, 1.3], [0xd85a4a, .7], [0x9aa4b0, 1.5], [0x8a7a6a, 1.6]];
    for (const z of [-108, -111]) for (const x of [72, 78, 84, 90]) { L.push(caja(5, .08, 1.4, 0xd8dce0, x, .86, z), ...[[-2.3, -.6], [2.3, -.6], [-2.3, .6], [2.3, .6]].map(([a, b]) => cil(.04, .04, .84, 0x9aa0a8, x + a, .42, z + b, 6))); muro(x - 2.5, x + 2.5, z - .7, z + .7);
      for (let k = 0; k < 3; k++) { const bx = x - 1.6 + k * 1.6, [c, s] = ESPEC[(x + k * 3 + z) % 5 | 0] || ESPEC[0]; L.push(caja(1.4, .3, 1, k % 2 ? 0xf2f2f2 : 0x2a6ac8, bx, 1.05, z), caja(1.28, .04, .88, 0xeaf6ff, bx, 1.19, z));
        for (let f = 0; f < 4; f++) LB.push(pez(bx - .35 + (f % 2) * .66, 1.25, z - .26 + f * .17, c, s).rotateY(0)); } }
    for (const [x, z, n] of [[96, -100.5, 3], [97.4, -100.5, 2], [96.6, -102, 4], [96, -104, 2]]) for (let k = 0; k < n; k++) L.push(caja(1.2, .14, 1, 0x8a6a3a, x, .07 + k * .02, z), caja(1.1, .32, .8, k % 2 ? 0x2a6ac8 : 0xf2f2f2, x, .3 + k * .34, z));
    muro(95.3, 98, -104.6, -99.9);
    persona({ chica: false, peinado: 'corto', arriba: 'chaqueta', ropa: 0x2a3a5a, ropa2: 0xf2f2f2, pant: 0x22283a, pelo: 0x8a8a8a }, cx, -104.3, 0, 'Paco', 'subastador');
    for (const [x, z, r, A] of [[cx - 4.2, -101.6, Math.PI - .3, { arriba: 'chaqueta', ropa: 0x3a4a3a }], [cx - 5.8, -100.6, Math.PI - .5, { arriba: 'camisa', ropa: 0xf2f2f2, chica: true, peinado: 'mono' }], [cx + 4.3, -101.3, Math.PI + .3, { arriba: 'sudadera', ropa: 0x2a5aa8 }], [cx + 6, -101.9, Math.PI + .4, { arriba: 'camiseta', ropa: 0xf2f2f2, peinado: 'gorra' }], [77, -109.5, 0, { arriba: 'camiseta', ropa: 0xf2f2f2, pant: 0x2a5a8a }], [86, -109.6, Math.PI, { chica: true, arriba: 'chaqueta', ropa: 0x2a6ac8 }]]) persona(A, x, z, r, '', '', { mira: false });
    sitio(cx, -101.6, 2.8, () => 'Lonja del Puerto', () => (entreHoras(6, 14) ? 'Habla con Paco: subasta de pescado a la baja' : 'Cerrada · abre a las 6:00'), () => lonja());
    LUGARES.lonja = { x: cx, z: -100 }; MARCAS.push({ x: cx, z: -106, c: '#3a7aff', k: 'pez', n: 'Lonja del Puerto' }); }

  /* ---------- ADUANA: subasta de contenedores ---------- */
  { const ox = 59, oz = -100.5;
    L.push(caja(6, 2.7, 2.6, 0xe8e8e0, ox, 1.5, oz), caja(6.06, .32, 2.66, 0x2a5aa8, ox, 2.62, oz), caja(6.3, .15, 2.9, 0x8a8a90, ox, 2.95, oz), caja(.95, 2.05, .06, 0x3a4a5a, ox - 1.9, 1.17, oz + 1.31), ...[0, 1, 2, 3].map((i) => caja(.4, .14, .4, 0x5a5a62, ox - 2.6 + i * 1.73, .07, oz)));
    LB.push(caja(1.5, .85, .05, 0x9ac8e8, ox + .2, 1.65, oz + 1.31), caja(1.5, .85, .05, 0x9ac8e8, ox + 2, 1.65, oz + 1.31));
    L.push(caja(5.6, .7, .08, 0x1a1a22, ox, 3.4, oz + 1.25), cil(.05, .05, .8, 0x5a5a62, ox - 2.5, 3.1, oz + 1.2, 6), cil(.05, .05, .8, 0x5a5a62, ox + 2.5, 3.1, oz + 1.2, 6)); rotulo('ADUANA · SUBASTAS', '#ffd23a', .48, ox, 3.4, oz + 1.31);
    muro(ox - 3, ox + 3, oz - 1.3, oz + 1.3);
    [0xc0392b, 0x2a5aa8, 0x2f8a4a].forEach((c, i) => { const x = 54.5 + i * 5, z = -114, osc = new THREE.Color(c).multiplyScalar(.72).getHex();
      L.push(caja(2.6, 2.6, 6, c, x, 1.3, z), ...[-2, -1, 0, 1, 2].map((k) => caja(2.66, 2.45, .07, osc, x, 1.3, z + k * 1.1)), caja(1.26, 2.45, .05, osc, x - .64, 1.3, z + 3.02), caja(1.26, 2.45, .05, osc, x + .64, 1.3, z + 3.02));
      for (const a of [-.95, -.35, .35, .95]) LB.push(cil(.03, .03, 2.4, 0x8a8a90, x + a, 1.3, z + 3.07, 6)); LB.push(caja(.16, .22, .08, 0xd8b23a, x, 1.15, z + 3.1));
      const t = textura(128, 64, (g, w, h) => { g.fillStyle = '#f4f0e2'; g.fillRect(0, 0, w, h); g.strokeStyle = '#1a1a1e'; g.lineWidth = 4; g.strokeRect(3, 3, w - 6, h - 6); g.fillStyle = '#1a1a1e'; g.font = '700 34px Fredoka, sans-serif'; g.textAlign = 'center'; g.fillText('LOTE ' + (i + 1), w / 2, 44); });
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(1, .5), new THREE.MeshStandardMaterial({ map: t, roughness: .7 })); pl.position.set(x - .64, 1.85, z + 3.06); G.add(pl);
      for (const s of [-1, 1]) L.push(pinta(new THREE.ConeGeometry(.17, .5, 10).translate(x + s * 1.45, .25, z + 4.3), 0xff6a1a), cil(.2, .2, .03, 0x1a1a1e, x + s * 1.45, .015, z + 4.3, 10));
      muro(x - 1.3, x + 1.3, z - 3, z + 3); });
    persona({ chica: true, peinado: 'coleta', arriba: 'chaqueta', ropa: 0xff8a1a, ropa2: 0xf2f2f2, pant: 0x22283a }, ox + 1.6, oz + 2.1, 0, 'Montse', 'aduana');
    sitio(ox + .6, oz + 2.6, 2.8, () => 'Subasta de contenedores', () => (entreHoras(8, 20) ? 'Habla con Montse: lotes cerrados, puja y ábrelos' : 'Cerrada · de 8:00 a 20:00'), () => aduana());
    LUGARES.aduana = { x: ox, z: oz + 2.6 }; MARCAS.push({ x: ox, z: -106, c: '#e8a23a', k: 'contenedor', n: 'Subasta de contenedores' }); }

  /* ---------- MIRADOR DE LAS COLINAS y el valle ---------- */
  { const mx = -18.5, tm = tablas('#8a6040', 'rgba(40,20,8,.55)'); tm.repeat.set(5, 2); plano(mx - 9, mx + 9, 154.2, 161.4, new THREE.MeshStandardMaterial({ map: tm, roughness: .9 }), .04);
    for (let x = -175; x <= 151; x += 2.5) L.push(cil(.05, .05, 1.1, 0x3a3a40, x, .55, 161.9, 6)); L.push(caja(326, .06, .06, 0x3a3a40, -12, 1.08, 161.9), caja(326, .04, .04, 0x3a3a40, -12, .62, 161.9));
    L.push(caja(18.2, .14, .2, 0x6a4a2a, mx, 1.12, 161.75)); for (let x = mx - 9; x <= mx + 9; x += 1.5) L.push(caja(.14, 1.1, .14, 0x6a4a2a, x, .55, 161.75));
    for (const s of [-1, 1]) { const x = mx + s * 4, z = 158.4; L.push(caja(2.2, .08, .5, 0x8a5a3a, x, .5, z), caja(2.2, .5, .08, 0x8a5a3a, x, .82, z - .27).rotateX(0), ...[-.95, .95].map((a) => caja(.08, .5, .5, 0x2a2a2e, x + a, .25, z))); muro(x - 1.1, x + 1.1, z - .3, z + .3);
      const tx = mx + s * 7.2, tz = 160.7; L.push(cil(.06, .1, 1.1, 0x2a5a3a, tx, .55, tz, 8), cil(.14, .16, .14, 0x2a5a3a, tx, 1.14, tz, 10)); LB.push(cil(.09, .12, .6, 0x3a7a4a, 0, 0, 0, 10).rotateX(Math.PI / 2 - .25).translate(tx, 1.32, tz + .05), cil(.05, .05, .14, 0x1a1a1e, 0, 0, 0, 8).rotateX(Math.PI / 2 - .25).translate(tx, 1.25, tz - .3)); muro(tx - .2, tx + .2, tz - .2, tz + .2); }
    L.push(caja(7.6, .82, .12, 0x5a3a22, mx, 2.7, 154.2), cil(.08, .08, 3, 0x5a3a22, mx - 3.9, 1.5, 154.2, 6), cil(.08, .08, 3, 0x5a3a22, mx + 3.9, 1.5, 154.2, 6)); rotulo('MIRADOR DE LAS COLINAS', '#ffe28a', .52, mx, 2.7, 154.12, Math.PI);
    muro(mx - 4.05, mx - 3.75, 154.05, 154.35); muro(mx + 3.75, mx + 4.05, 154.05, 154.35); farola(mx - 9.6, 155, 1, 0); farola(mx + 9.6, 155, -1, 0);
    persona({ chica: true, peinado: 'mono', arriba: 'chaqueta', ropa: 0x8a3ab0, pant: 0x3a4a6a, pelo: 0xe8e0d8 }, mx + 2.2, 160.3, .3, 'Charo', 'vecina de Las Colinas');
    persona({ chica: false, arriba: 'sudadera', ropa: 0x2f8a5a }, mx - 7.2, 160.0, 0, '', '', { mira: false });
    // el perro de Charo
    const perro = new THREE.Group(), cola = new THREE.Mesh(cil(.03, .02, .3, 0x8a5a2a, 0, .15, 0, 6), MAT); perro.add(new THREE.Mesh(junta(esf(.16, 0x8a5a2a, 0, .32, 0, 1, .9, 2), esf(.12, 0x8a5a2a, 0, .48, .3, 1, 1, 1.1), esf(.06, 0x5a3a1a, 0, .45, .44, 1, .8, 1), esf(.05, 0x5a3a1a, .08, .56, .27, .6, 1.2, .8), esf(.05, 0x5a3a1a, -.08, .56, .27, .6, 1.2, .8), ...[[.09, .2], [-.09, .2], [.09, -.2], [-.09, -.2]].map(([a, b]) => cil(.035, .03, .26, 0x8a5a2a, a, .13, b, 6))), MAT)); cola.position.set(0, .38, -.3); cola.rotation.x = -.8; perro.add(cola); perro.position.set(mx + 3, 0, 159.6); perro.rotation.y = -.6; G.add(perro);
    anim.push((t) => { cola.rotation.z = Math.sin(t * 12) * .6; });
    sitio(mx, 159.2, 3.2, () => 'Mirador de Las Colinas', () => 'Hazte una foto o descansa mirando el valle', () => mirador());
    LUGARES.mirador = { x: mx, z: 157 }; MARCAS.push({ x: mx, z: 158, c: '#8ad8ff', k: 'mirador', n: 'Mirador' });
    // la ladera que baja al valle, el lago y los bosques
    const lad = new THREE.PlaneGeometry(580, 44, 116, 14).rotateX(-Math.PI / 2).translate(-110, 0, 184), pp = lad.attributes.position, col = new Float32Array(pp.count * 3), c = new THREE.Color();
    for (let i = 0; i < pp.count; i++) { const x = pp.getX(i), z = pp.getZ(i), k = Math.max(0, Math.min(1, (z - 162.5) / 42)), s = k * k * (3 - 2 * k), ru = Math.sin(x * .21) * Math.cos(z * .33) * 1.6 + Math.sin(x * .07 + z * .11) * 2.4;
      pp.setY(i, -33 * s + (k > .02 && k < .98 ? ru * Math.sin(k * Math.PI) : 0)); const roca = Math.sin(k * Math.PI) * (.5 + .5 * Math.sin(x * .3 + z * .2)); c.setRGB(.26 - roca * .02, .46 - roca * .14, .2 - roca * .02).lerp(new THREE.Color(0x6a6458), roca * .55); col.set([c.r, c.g, c.b], i * 3); }
    lad.setAttribute('color', new THREE.BufferAttribute(col, 3)); lad.computeVertexNormals(); const ladera = new THREE.Mesh(lad, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true })); ladera.receiveShadow = true; G.add(ladera);
    plano(-400, 400, 205.5, 560, new THREE.MeshStandardMaterial({ map: tex('#3e7a34', '#2a5a22', 3000, [40, 20]), roughness: 1 }), -33);
    const lago = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2).scale(60, 1, 20), new THREE.MeshStandardMaterial({ color: 0x3a7ab8, roughness: .06, metalness: .45 })); lago.position.set(-30, -32.9, 236); G.add(lago);
    for (let i = 0; i < 140; i++) { const x = entre(-300, 160), z = entre(190, 290); if (Math.hypot((x + 30) / 64, (z - 236) / 23) < 1) continue; const y = z < 205 ? -33 * (((z - 162.5) / 42) ** 2 * (3 - 2 * (z - 162.5) / 42)) : -33, h = entre(5, 10);
      B.push(cil(.25, .35, 2, 0x5a3e2a, x, y + 1, z, 5), pinta(new THREE.ConeGeometry(entre(1.8, 2.8), h, 7).translate(x, y + 1.5 + h / 2, z), azar([0x2a5a2a, 0x2f4f2a, 0x3a6a32, 0x24502a]))); } }

  /* ---------- VILLA SALGADO: Benito en la verja y fiesta en la piscina ---------- */
  const fiestaG = new THREE.Group(); G.add(fiestaG); let luzFiesta = null; const bailan = [];
  { const cx = -18.5;
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) LB.push(cil(.03, .03, 2.3, 0x1a1a1e, cx + s * (3 + .02 * i), 1.15, 94.9 + i * .32, 6)); for (const s of [-1, 1]) LB.push(caja(.06, .08, 2.8, 0x1a1a1e, cx + s * 3.05, 2.25, 96.2), caja(.06, .08, 2.8, 0x1a1a1e, cx + s * 3.05, .3, 96.2), esf(.07, 0xd8b23a, cx + s * 3.05, 2.4, 97.4, 1, 1, 1, 8));
    persona({ chica: false, peinado: 'corto', arriba: 'traje', ropa: 0x1a1a22, ropa2: 0xf2f2f2, pant: 0x1a1a22, pelo: 0x8a8a8a, piel: 0xf1c7a4 }, cx + 1.4, 95.9, Math.PI, 'Benito', 'mayordomo');
    sitio(cx, 93.4, 2.9, () => 'Villa Salgado', () => (entreHoras(22, 3) ? 'Fiesta en la piscina · habla con Benito' : 'Habla con Benito: Don Ernesto compra cosas buenas'), () => mansion());
    MARCAS.push({ x: cx, z: 108, c: '#c8a8ff', k: 'mansion', n: 'Villa Salgado' });
    for (let i = 0; i < 6; i++) { const x = cx - 9 + i * 3.6, z = 136.2; L.push(caja(.75, .12, 1.7, 0xf2f2f2, x, .38, z + .2), caja(.75, .1, .8, 0xf2f2f2, 0, 0, 0).rotateX(-.9).translate(x, .62, z - .82), ...[[-.3, .9], [.3, .9], [-.3, -.6], [.3, -.6]].map(([a, b]) => cil(.03, .03, .34, 0xd8d8e0, x + a, .17, z + b, 4)), caja(.7, .06, 1.5, i % 2 ? 0x2a7ac8 : 0xf2c12e, x, .47, z + .25)); }
    for (const x of [cx - 12, cx + 12]) L.push(cil(.05, .05, 2.6, 0xd8d8e0, x, 1.3, 135.4, 6), pinta(new THREE.ConeGeometry(1.6, .5, 14).translate(x, 2.7, 135.4), 0xf2f2f2));
    L.push(caja(20.6, .14, .6, 0xe8e0d0, cx, .08, 126.8), caja(20.6, .14, .6, 0xe8e0d0, cx, .08, 133.3), caja(.6, .14, 7, 0xe8e0d0, cx - 10.3, .08, 130), caja(.6, .14, 7, 0xe8e0d0, cx + 10.3, .08, 130));
    // lo de la fiesta: cabina del DJ, altavoces, luces en el borde de la piscina y gente bailando
    fiestaG.add(new THREE.Mesh(junta(caja(2.6, 1.05, 1, 0x1a1a22, cx, .53, 138.6), caja(2.7, .06, 1.1, 0x2a2a30, cx, 1.08, 138.6), cil(.24, .24, .05, 0x3a3a40, cx - .6, 1.12, 138.6, 16), cil(.24, .24, .05, 0x3a3a40, cx + .6, 1.12, 138.6, 16), caja(.7, 1.6, .6, 0x1a1a1e, cx - 2.2, .8, 138.6), caja(.7, 1.6, .6, 0x1a1a1e, cx + 2.2, .8, 138.6), cil(.22, .22, .05, 0x5a5a62, 0, 0, 0, 14).rotateX(Math.PI / 2).translate(cx - 2.2, 1.1, 138.28), cil(.22, .22, .05, 0x5a5a62, 0, 0, 0, 14).rotateX(Math.PI / 2).translate(cx + 2.2, 1.1, 138.28)), MAT));
    fiestaG.add(new THREE.Mesh(junta(caja(20.2, .05, .06, 0xffffff, cx, .17, 127.05), caja(20.2, .05, .06, 0xffffff, cx, .17, 133.05), caja(.06, .05, 6, 0xffffff, cx - 10.05, .17, 130), caja(.06, .05, 6, 0xffffff, cx + 10.05, .17, 130), caja(2.5, .06, .06, 0xffffff, cx, 1.04, 138.08)), neon(0xc04aff, 3)));
    const bf = []; for (let i = 0; i <= 20; i++) { const x = cx - 11 + i * 1.1, y = 3.1 - Math.sin(i / 20 * Math.PI) * .6; bf.push(esf(.08, 0xffffff, x, y, 130, 1, 1, 1, 8)); } L.push(cil(.05, .05, 3.2, 0x2a2a2e, cx - 11.2, 1.6, 130, 6), cil(.05, .05, 3.2, 0x2a2a2e, cx + 11.2, 1.6, 130, 6)); fiestaG.add(new THREE.Mesh(junta(bf), neon(0xffd0a0, 2.6)));
    luzFiesta = new THREE.PointLight(0xc04aff, 0, 26, 1.6); luzFiesta.position.set(cx, 3.2, 130); G.add(luzFiesta);
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, x = cx + (i % 2 ? -1 : 1) * (11.6 + (i % 3) * .8), z = 128 + (i % 4) * 2.2 + (i > 4 ? 6 : 0); bailan.push(persona({ chica: i % 2 === 0, arriba: i % 2 ? 'camisa' : 'vestido', ropa: azar([0xe86a9a, 0x8a3ab0, 0xf2f2f2, 0x1e1e24, 0xe8b23a, 0x3ab0c0]) }, x, z, a, '', '', { baile: .9, mira: false })); } }

  /* ---------- TALLERES MANOLO (La Colonia) ---------- */
  let focos = null;
  { const tcx = -146, y0 = .15, man = textura(256, 256, (g, w, h) => { g.fillStyle = '#6a6a6e'; g.fillRect(0, 0, w, h); for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '255,255,255' : '0,0,0'},${Math.random() * .06})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(20,18,16,${.2 + Math.random() * .25})`; g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, 10 + Math.random() * 30, 6 + Math.random() * 18, Math.random() * 3, 0, 7); g.fill(); } }); man.wrapS = man.wrapT = THREE.RepeatWrapping; man.repeat.set(3, 2);
    plano(-153.8, -138.2, 48, 59.8, new THREE.MeshStandardMaterial({ map: man, roughness: .6 }), .16);
    L.push(caja(16, 5, .3, 0xd8d0c0, tcx, y0 + 2.5, 59.85), caja(.3, 5, 12, 0xd8d0c0, -153.85, y0 + 2.5, 54), caja(.3, 5, 12, 0xd8d0c0, -138.15, y0 + 2.5, 54), caja(16.02, 1.2, .32, 0x5a5a62, tcx, y0 + .6, 59.85), caja(16.6, .3, 12.6, 0x6a6a70, tcx, y0 + 5.15, 54));
    L.push(caja(16.6, 1.3, .35, 0x1a2a4a, tcx, y0 + 4.4, 48.05), cil(.35, .35, 15.6, 0x9a9aa2, 0, 0, 0, 14).rotateZ(Math.PI / 2).translate(tcx, y0 + 3.5, 48.3)); rotulo('TALLERES MANOLO', '#ff9a3a', .8, tcx, y0 + 4.42, 47.85, Math.PI);
    for (const z of [52, 56]) L.push(caja(.35, 3.2, .35, 0xd83a2a, -152.2, y0 + 1.6, z), caja(2.4, .12, .25, 0xd83a2a, -151, y0 + 1.25, z)); muro(-152.5, -151.9, 51.8, 52.2); muro(-152.5, -151.9, 55.8, 56.2);
    const c1 = modeloCoche(0x2a5aa8, false, 0); c1.g.position.set(-150, y0 + 1.33, 54); G.add(c1.g); muro(-151.1, -148.9, 51.9, 56.1);
    const c2 = modeloCoche(0xc0392b, false, 1); c2.g.position.set(-142.3, y0, 55.2); c2.g.rotation.y = .12; G.add(c2.g); muro(-143.5, -141.1, 53, 57.4);
    { const t = textura(512, 192, (g, w, h) => { g.fillStyle = '#b83a2a'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,.25)'; for (let x = 8; x < w; x += 16) for (let y = 8; y < h; y += 16) g.fillRect(x, y, 3, 3); g.strokeStyle = '#f2f2f2'; g.lineWidth = 5; g.lineCap = 'round';
        for (let i = 0; i < 9; i++) { const x = 40 + i * 52, l = 70 + (i % 3) * 20; g.beginPath(); g.moveTo(x, 40); g.lineTo(x, 40 + l); g.stroke(); g.beginPath(); g.arc(x, 34, 10, Math.PI * .2, Math.PI * 1.8); g.stroke(); } });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(5, 1.9), new THREE.MeshStandardMaterial({ map: t, roughness: .7 })); m.position.set(-144, y0 + 2.4, 59.68); m.rotation.y = Math.PI; G.add(m); }
    L.push(caja(5, .9, .8, 0x5a4a3a, -144, y0 + .45, 59.1), caja(5.1, .08, .9, 0x3a3a40, -144, y0 + .93, 59.1), caja(.3, .25, .2, 0x3a5aa8, -142.4, y0 + 1.1, 59.1)); muro(-146.5, -141.5, 58.7, 59.7);
    for (const [x, z, n] of [[-139.2, 58.6, 4], [-139.2, 57.5, 3], [-140.3, 58.7, 2]]) for (let k = 0; k < n; k++) L.push(cil(.42, .42, .26, 0x1a1a1a, x, y0 + .13 + k * .27, z, 16), cil(.22, .22, .27, 0x6a6a70, x, y0 + .13 + k * .27, z, 12)); muro(-140.8, -138.7, 57, 59.1);
    L.push(cil(.3, .3, .9, 0x2a5aa8, -139.1, y0 + .45, 50.2, 12), cil(.3, .3, .9, 0xc0392b, -139.1, y0 + .45, 50.9, 12), cil(.31, .31, .05, 0x8a8a90, -139.1, y0 + .91, 50.2, 12)); muro(-139.5, -138.6, 49.8, 51.3);
    G.add(new THREE.Mesh(junta(caja(3, .07, .2, 0xffffff, -149, y0 + 4.95, 54), caja(3, .07, .2, 0xffffff, -142, y0 + 4.95, 54)), neon(0xf2f8ff, 1.8)));
    muro(-154, -138, 59.7, 60); muro(-154, -153.7, 48, 60); muro(-138.3, -138, 48, 60);
    persona({ chica: false, peinado: 'gorra', arriba: 'camiseta', ropa: 0x2a4a8a, ropa2: 0xc0392b, pant: 0x2a4a8a, piel: 0xe0ac86 }, -145, 49.8, Math.PI, 'Manolo', 'mecánico', { y: y0 });
    persona({ chica: false, arriba: 'camiseta', ropa: 0x5a5a62, pant: 0x2a4a8a, peinado: 'rapado' }, -147.6, 54, Math.PI / 2, '', '', { y: y0, mira: false });
    sitio(tcx, 48.6, 3, () => 'Talleres Manolo', () => (entreHoras(9, 20) ? 'Habla con Manolo: trabajo y arreglos exprés' : 'Cerrado · de 9:00 a 20:00'), () => tallerColonia());
    LUGARES.taller = { x: tcx, z: 47.5 }; MARCAS.push({ x: tcx, z: 54, c: '#ff7a3a', k: 'llave', n: 'Talleres Manolo' }); }

  /* ---------- CANCHA DE LA COLONIA: Yeray y los suyos ---------- */
  let bola = null;
  { const y0 = .16;
    persona({ chica: false, peinado: 'tupe', arriba: 'camiseta', ropa: 0x2f8a5a, ropa2: 0xf2f2f2, pant: 0x1a1a1e, piel: 0x9a6440 }, -142.2, -53.4, Math.PI / 2, 'Yeray', 'reto de triples', { y: y0 });
    persona({ chica: false, arriba: 'sudadera', ropa: 0x1e1e24, peinado: 'gorra' }, -138.4, -58.8, -2.4, '', '', { y: y0, mira: false }); persona({ chica: true, arriba: 'top', ropa: 0xe8b23a, peinado: 'coleta' }, -127.6, -61.2, .1, '', '', { y: y0, mira: false });
    persona({ chica: false, arriba: 'camiseta', ropa: 0xc0392b }, -135.8, -51.6, -1.9, '', '', { y: y0, mira: false });
    bola = new THREE.Mesh(junta(esf(.12, 0xe8701a, 0, 0, 0, 1, 1, 1, 12)), MAT); bola.position.set(-135.3, .3, -52.1); G.add(bola);
    L.push(caja(3, .08, .4, 0x8a5a3a, -130, y0 + .45, -62.1), caja(.08, .45, .4, 0x2a2a2e, -131.4, y0 + .22, -62.1), caja(.08, .45, .4, 0x2a2a2e, -128.6, y0 + .22, -62.1), caja(.4, .35, .25, 0x2a5aa8, -130.6, y0 + .66, -62.1), cil(.05, .05, .22, 0x9ad8f8, -129.4, y0 + .6, -62.1, 8)); muro(-131.5, -128.5, -62.4, -61.8);
    const fm = new THREE.MeshStandardMaterial({ color: 0x2a2a30, emissive: 0xfff4d8, emissiveIntensity: 0, roughness: .4 }); focos = fm;
    for (const [x, z, r] of [[-150.8, -63.6, .6], [-109.2, -46.4, -2.5]]) { L.push(cil(.1, .14, 8, 0x5a5a62, x, 4, z, 8)); const f = new THREE.Mesh(new THREE.BoxGeometry(1.3, .55, .25), fm); f.position.set(x, 8, z); f.rotation.y = r; f.rotation.x = -.5; G.add(f); muro(x - .15, x + .15, z - .15, z + .15); }
    const gt = textura(512, 160, (g, w, h) => { g.clearRect(0, 0, w, h); g.font = '900 104px Fredoka, sans-serif'; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = 26; g.strokeStyle = '#1a1a2e'; g.strokeText('COLONIA', w / 2, 118); g.lineWidth = 12; g.strokeStyle = '#ff3aa8'; g.strokeText('COLONIA', w / 2, 118);
      const gr = g.createLinearGradient(0, 30, 0, 130); gr.addColorStop(0, '#ffe23a'); gr.addColorStop(1, '#ff7a1a'); g.fillStyle = gr; g.fillText('COLONIA', w / 2, 118); g.fillStyle = '#3ad8ff'; for (let i = 0; i < 14; i++) { g.beginPath(); g.arc(30 + Math.random() * (w - 60), 20 + Math.random() * 120, 3 + Math.random() * 5, 0, 7); g.fill(); } });
    const gm = new THREE.Mesh(new THREE.PlaneGeometry(11, 3.4), new THREE.MeshStandardMaterial({ map: gt, transparent: true, roughness: .9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); gm.position.set(-130, 2.6, -65.95); G.add(gm);
    sitio(-140.6, -54.6, 3, () => 'Reto de triples', () => (entreHoras(9, 24) ? 'Habla con Yeray: apuestas de 20 a 100 €' : 'Cerrada · de 9:00 a 24:00'), () => cancha());
    LUGARES.cancha = { x: -140.6, z: -54.6 }; MARCAS.push({ x: -141, z: -55, c: '#2fbf71', k: 'balon', n: 'Cancha' }); }

  G.add(malla(junta(L), MAT)); if (LB.length) G.add(malla(junta(LB), MAT_BRILLO)); G.add(new THREE.Mesh(junta(BOMB), neon(0xffd8a0, 2.6)));

  let cam = null, tabT = 0;
  const pintaTablero = (t) => { const L5 = lotesLonja(), k = Math.floor(t / 9) % 5, l = L5[k], kg = (l.v / l.kg) * (1.45 - ((t % 9) / 9) * .9), g = tablero.cv.getContext('2d'), w = 512, h = 160;
    g.fillStyle = '#0a0c10'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,140,40,.07)'; for (let x = 0; x < w; x += 6) for (let y = 0; y < h; y += 6) g.fillRect(x, y, 3, 3);
    g.font = '700 30px Fredoka, sans-serif'; g.textAlign = 'left'; g.fillStyle = '#ffae3a'; g.fillText(`LOTE ${k + 1} · ${l.n.toUpperCase()}`, 22, 48); g.fillStyle = '#7ad8ff'; g.textAlign = 'right'; g.fillText(`${l.kg} kg`, w - 22, 48);
    g.textAlign = 'center'; g.font = '700 70px Fredoka, sans-serif'; g.fillStyle = entreHoras(6, 14) ? '#3aff7a' : '#4a5a50'; g.fillText(entreHoras(6, 14) ? `${kg.toFixed(2).replace('.', ',')} €/kg` : 'CERRADO', w / 2, 132); tablero.tt.needsUpdate = true; };
  return { sitios,
    actualizar(t, noche) {
      if (G.parent && !G.parent.visible) return;
      cam ||= escena.children.find((o) => o.isCamera); const px = cam ? cam.position.x : 0, pz = cam ? cam.position.z : 0;
      const fiesta = entreHoras(22, 3); fiestaG.visible = fiesta; luzFiesta.intensity = fiesta ? 16 + Math.sin(t * 8.3) * 6 : 0; luzFiesta.color.setHSL((t * .08) % 1, .9, .55); for (const o of bailan) o.vis = fiesta;
      for (const f of LUZ) f(noche); focos.emissiveIntensity = noche * 2.2;
      for (const o of npcs) { const d = Math.hypot(o.x - px, o.z - pz), ver = o.vis && d < 80; o.p.g.visible = ver; if (o.et) o.et.visible = ver && d < 13; if (!ver) continue;
        o.p.animar(0, 0, o.baile, t + o.fase); const a = o.mira && d < 6.5 ? Math.atan2(px - o.x, pz - o.z) : o.r0; o.p.g.rotation.y = angHacia(o.p.g.rotation.y, a, .08); }
      if (bola) bola.position.y = .28 + Math.abs(Math.sin(t * 4.2)) * .75;
      for (const a of anim) a(t);
      tabT -= 1 / 60; if (tablero && tabT <= 0 && Math.hypot(81 - px, -106 - pz) < 60) { tabT = .2; pintaTablero(t); }
    } };
}
