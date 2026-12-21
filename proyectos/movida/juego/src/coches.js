// Coches que se pueden robar y conducir (tecla F), y la policía que te persigue según tus estrellas.
import * as THREE from 'three';
import { caja, cil, junta, malla, MAT, MAT_BRILLO, neon, azar } from './base.js';
import { MUROS } from './ciudad.js';

const HZ = [-40, 0, 40], VX = [-45, 8, 70];
const COLORES = [0xc0392b, 0x2a5aa8, 0xeeeeee, 0x1a1a1e, 0x8a8a94, 0xe8b23a, 0x2f6a4a, 0xff6a1a, 0x6a2a8a];
/** Modelo de coche mirando hacia +z. tipo: 0 turismo, 1 deportivo, 2 todoterreno, 3 superdeportivo. */
const FORMAS = [
  { L: 4.2, W: 1.8, h: .55, y: .55, cab: [.55, .5, -.1], rr: .34, techo: 1 },
  { L: 4.4, W: 1.86, h: .46, y: .47, cab: [.45, .42, -.35], rr: .33, aleron: 1 },
  { L: 4.5, W: 1.96, h: .78, y: .78, cab: [.62, .7, -.15], rr: .42, techo: 1 },
  { L: 4.5, W: 2.0, h: .38, y: .42, cab: [.38, .34, -.25], rr: .33, aleron: 1, bajo: 1 },
];
export function modeloCoche(color, poli = false, tipo = 0) {
  const F = FORMAS[tipo] || FORMAS[0], g = new THREE.Group(), L = F.L, W = F.W, c = poli ? 0xf2f2f2 : color, cristal = 0x141c28;
  const [cl, ch, cz] = F.cab, yb = F.y, P = [];
  P.push(caja(W, F.h, L, c, 0, yb, 0), caja(W - .1, .1, L * .96, c, 0, yb + F.h / 2 + .03, 0));
  P.push(caja(W * .92, ch, L * cl, poli ? 0x1a2a6a : c, 0, yb + F.h / 2 + ch / 2, cz * L / 4));
  P.push(caja(W * .93, ch * .78, L * cl * .92, cristal, 0, yb + F.h / 2 + ch * .48, cz * L / 4), caja(W * .86, ch * .7, .04, cristal, 0, yb + F.h / 2 + ch * .45, cz * L / 4 + L * cl / 2 + .02));
  P.push(caja(W + .04, .16, .2, 0x1a1a1e, 0, yb - F.h / 2 + .12, L / 2), caja(W + .04, .16, .2, 0x1a1a1e, 0, yb - F.h / 2 + .12, -L / 2), caja(W + .02, .1, L * .8, 0x1a1a1e, 0, yb - F.h / 2 + .05, 0));
  P.push(caja(W * .5, .08, .04, 0x2a2a30, 0, yb, L / 2 + .02));
  if (F.aleron) P.push(caja(W * .9, .06, .35, 0x111114, 0, yb + F.h / 2 + .32, -L / 2 + .25), caja(.08, .3, .1, 0x111114, W * .3, yb + F.h / 2 + .15, -L / 2 + .25), caja(.08, .3, .1, 0x111114, -W * .3, yb + F.h / 2 + .15, -L / 2 + .25));
  if (F.techo && !poli) P.push(caja(.06, .06, L * cl * .8, 0x9a9aa0, W * .38, yb + F.h / 2 + ch + .04, cz * L / 4), caja(.06, .06, L * cl * .8, 0x9a9aa0, -W * .38, yb + F.h / 2 + ch + .04, cz * L / 4));
  if (poli) P.push(caja(W + .02, .22, L * .5, 0x1a3aa8, 0, yb + .05, 0), caja(.9, .1, .3, 0x111114, 0, yb + F.h / 2 + ch + .05, cz * L / 4));
  const k = new THREE.Group(); g.add(k); k.add(malla(junta(P), MAT_BRILLO));
  // por dentro: salpicadero, pilares, techo y volante (se ve desde la cámara del conductor)
  const yc = yb + F.h / 2, zc = cz * L / 4, frente = zc + L * cl / 2;
  const D = [caja(W * .9, .2, .55, 0x1a1a1e, 0, yc - .1, frente - .3), caja(W * .9, .04, .3, 0x2a2a30, 0, yc + .0, frente - .2), caja(.06, ch, .06, 0x111114, W * .44, yc + ch / 2, frente - .05), caja(.06, ch, .06, 0x111114, -W * .44, yc + ch / 2, frente - .05),
    caja(.08, .04, L * cl * .95, 0x2a2a2e, W * .42, yc + ch - .02, zc), caja(.08, .04, L * cl * .95, 0x2a2a2e, -W * .42, yc + ch - .02, zc), caja(W * .9, .05, .08, 0x111114, 0, yc + ch - .03, frente - .06), caja(.5, .55, .5, 0x2a2228, W * .22, yc - .05, zc - .2), caja(.5, .55, .5, 0x2a2228, -W * .22, yc - .05, zc - .2), caja(.3, .12, .2, 0x3a3a40, W * .22, yc + .2, frente - .52)];
  const inter = malla(junta(D), MAT, false); inter.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, side: THREE.DoubleSide }); k.add(inter);
  const volante = new THREE.Mesh(new THREE.TorusGeometry(.17, .025, 8, 20), new THREE.MeshStandardMaterial({ color: 0x111114, roughness: .6 })); volante.position.set(W * .22, yc + .08, frente - .62); volante.rotation.x = -.4; k.add(volante);
  const esp = new THREE.Mesh(new THREE.BoxGeometry(.18, .1, .02), neon(0x3ae8ff, 1.2)); esp.position.set(W * .22, yc + .02, frente - .42); esp.rotation.x = -.6; k.add(esp);
  const asiento = new THREE.Vector3(W * .22, yc + ch * .82, zc - .35);
  const ruedas = [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([a, b]) => { const r = malla(junta(cil(F.rr, F.rr, .26, 0x111111, 0, 0, 0, 16), cil(F.rr * .6, F.rr * .6, .27, tipo === 3 || tipo === 1 ? 0xd8d8e0 : 0x8a8a94, 0, 0, 0, 12)).rotateZ(Math.PI / 2)); r.position.set(a * (W / 2 - .05), F.rr, b * L * .31); r.rotation.order = 'YXZ'; r.userData.delante = b > 0; g.add(r); return r; });
  for (const s of [1, -1]) { const f = new THREE.Mesh(new THREE.BoxGeometry(.38, .12, .05), neon(0xfff0d0, 2)); f.position.set(s * W * .33, yb + .08, L / 2 + .02); k.add(f); const t = new THREE.Mesh(new THREE.BoxGeometry(.34, .1, .05), neon(0xff2020, 1.5)); t.position.set(s * W * .34, yb + .12, -L / 2 - .02); k.add(t); }
  let sirena = null; if (poli) { const y = yb + F.h / 2 + ch + .15; sirena = [new THREE.Mesh(new THREE.BoxGeometry(.45, .14, .25), neon(0xff1a1a, 4)), new THREE.Mesh(new THREE.BoxGeometry(.45, .14, .25), neon(0x1a4aff, 4))]; sirena[0].position.set(-.25, y, cz * L / 4); sirena[1].position.set(.25, y, cz * L / 4); k.add(...sirena); }
  const sombra = new THREE.Mesh(new THREE.PlaneGeometry(W + .4, L + .3).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .35, depthWrite: false })); sombra.position.y = .02; g.add(sombra);
  return { g, k, ruedas, sirena, volante, asiento };
}
const libre = (x, z, rad, quien, coches) => { for (const [x0, x1, z0, z1] of MUROS) if (x > x0 - rad && x < x1 + rad && z > z0 - rad && z < z1 + rad) return false; for (const o of coches) if (o !== quien && Math.hypot(o.x - x, o.z - z) < rad + 1) return false; return true; };

export function crearCoches(escena, aparcados) {
  const L = [];
  const nuevo = (x, z, r, color, poli = false, tipo = 0) => { const m = modeloCoche(color, poli, tipo); escena.add(m.g); const c = { ...m, x, z, r, v: 0, giro: 0, poli, color, tipo, rueda: 0 }; L.push(c); colocar(c); return c; };
  const colocar = (c) => { c.g.position.set(c.x, 0, c.z); c.g.rotation.y = c.r; for (const w of c.ruedas) { w.rotation.x = c.rueda; w.rotation.y = w.userData.delante ? c.giro * .45 : 0; } if (c.volante) c.volante.rotation.z = c.giro * 1.6;
    // la carrocería se inclina en las curvas y al frenar
    const ac = c.acc || 0; c.k.rotation.z += ((-c.giro * Math.min(1, Math.abs(c.v) / 15) * .06) - c.k.rotation.z) * .2; c.k.rotation.x += ((-ac * .004) - c.k.rotation.x) * .15; };
  for (const a of aparcados) { const tipo = Math.random() < .15 ? 2 : Math.random() < .08 ? 1 : 0; const c = nuevo(a.x, a.z, a.r, azar(COLORES), false, tipo); c.max = [20, 27, 21, 34][tipo]; }
  /** Mueve un coche: acel (-1 a 1), gira (-1 a 1). Devuelve la fuerza del golpe si choca. */
  function mover(c, dt, acel, gira, freno = false) {
    const max = c.max || (c.poli ? 25 : 20), v0 = c.v; c.v += acel * (acel * c.v < 0 ? 22 : 11) * dt; if (freno) c.v *= 1 - Math.min(1, dt * 3); c.v -= c.v * dt * (acel ? .25 : .9); c.v = Math.max(-8, Math.min(max, c.v));
    c.giro += (gira - c.giro) * Math.min(1, dt * 6); c.r += c.giro * dt * Math.max(-1, Math.min(1, c.v / 5)) * 1.9;
    const nx = c.x + Math.sin(c.r) * c.v * dt, nz = c.z + Math.cos(c.r) * c.v * dt, fx = Math.sin(c.r) * 1.5, fz = Math.cos(c.r) * 1.5;
    let golpe = 0; const atrapado = !(libre(c.x + fx, c.z + fz, .9, c, L) && libre(c.x - fx, c.z - fz, .9, c, L)); if (atrapado || (libre(nx + fx, nz + fz, .9, c, L) && libre(nx - fx, nz - fz, .9, c, L))) { c.x = nx; c.z = nz; } else { golpe = Math.abs(c.v); c.v *= -.25; }
    c.acc = dt ? (c.v - v0) / dt : 0; c.rueda += c.v * dt / .34; colocar(c); return golpe;
  }
  /** Coche de policía que va hacia un punto. */
  /** Siguiente punto por las calles para llegar a (tx, tz): por la calle en la que estás hasta el cruce que más acerca. */
  function rumbo(c, tx, tz) {
    const onH = HZ.find((z) => Math.abs(c.z - z) < 5), onV = VX.find((x) => Math.abs(c.x - x) < 5 && Math.abs(c.z) < 84);
    if (Math.hypot(tx - c.x, tz - c.z) < 16 || (onH === undefined && onV === undefined)) return [tx, tz];
    const tH = HZ.find((z) => Math.abs(tz - z) < 9), tV = VX.find((x) => Math.abs(tx - x) < 9);
    if ((onH !== undefined && tH === onH) || (onV !== undefined && tV === onV)) return [tx, tz];
    const cand = []; if (onH !== undefined) for (const x of VX) cand.push([x, onH]); if (onV !== undefined) for (const z of HZ) cand.push([onV, z]);
    let best = null, bd = 1e9; for (const [ix, iz] of cand) { const d1 = Math.hypot(ix - c.x, iz - c.z); if (d1 < 4) continue; const v = d1 + Math.abs(tx - ix) + Math.abs(tz - iz); if (v < bd) { bd = v; best = [ix, iz]; } }
    return best || [tx, tz]; }
  function perseguir(c, dt, tx0, tz0, t) {
    const d = Math.hypot(tx0 - c.x, tz0 - c.z), [tx, tz] = rumbo(c, tx0, tz0), dx = tx - c.x, dz = tz - c.z, quiere = Math.atan2(dx, dz); let dif = quiere - c.r; dif = ((dif + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    const atras = c.atascado > 0; if (atras) c.atascado -= dt; const curva = Math.abs(dif) > .8 && c.v > 9;
    const golpe = mover(c, dt, atras ? -1 : curva ? -.3 : d > 7 ? 1 : d > 3.5 ? .3 : -.4, atras ? -Math.sign(dif) : Math.max(-1, Math.min(1, dif * 2)), d < 4);
    if (golpe > 3 || (Math.abs(c.v) < .5 && d > 6 && !atras && (c.quieto = (c.quieto || 0) + dt) > 1)) { c.atascado = .9; c.quieto = 0; }
    const on = Math.floor(t * 6) % 2; c.sirena[0].visible = on; c.sirena[1].visible = !on;
  }
  function quitar(c) { escena.remove(c.g); L.splice(L.indexOf(c), 1); }
  /** El coche libre más cercano a (x, z), a menos de d metros. */
  const cerca = (x, z, d = 3.4) => { let m = null, md = d; for (const c of L) { const k = Math.hypot(c.x - x, c.z - z); if (k < md && !c.ocupado) { md = k; m = c; } } return m; };
  /** Saca un punto de dentro de paredes y coches (para gente a pie). */
  function empuja(x, z, r) { for (const [x0, x1, z0, z1] of MUROS) if (x > x0 - r && x < x1 + r && z > z0 - r && z < z1 + r) { const a = x - (x0 - r), b = x1 + r - x, c = z - (z0 - r), d = z1 + r - z, m = Math.min(a, b, c, d); if (m === a) x = x0 - r; else if (m === b) x = x1 + r; else if (m === c) z = z0 - r; else z = z1 + r; } return { x, z }; }
  function repintar(c, col) { escena.remove(c.g); const m = modeloCoche(col, c.poli, c.tipo); Object.assign(c, m); c.color = col; escena.add(c.g); colocar(c); }
  return { L, nuevo, mover, empuja, repintar, perseguir, rumbo, quitar, cerca, libre: (x, z, r) => libre(x, z, r, null, L) };
}
