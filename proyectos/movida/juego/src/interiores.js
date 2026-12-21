// Interiores, lejos de la calle: tu piso, la discoteca NOVA y el Gran Casino. Se entra por la puerta con un fundido.
import * as THREE from 'three';
import { pinta, junta, caja, cil, esf, torno, MAT, MAT_BRILLO, malla, neon, textura, letrero, azar, entre } from './base.js';
import { crearPersona, aspecto } from './gente.js';
import { muro } from './ciudad.js';

const sala = (G, cx, cz, w, d, h, suelo, pared, techo = 0x1a1a1e) => {
  const f = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), suelo); f.position.set(cx, 0, cz); f.receiveShadow = true; G.add(f);
  const t = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: techo, roughness: 1 })); t.position.set(cx, h, cz); G.add(t);
  for (const [x, z, ry, l] of [[cx, cz - d / 2, 0, w], [cx, cz + d / 2, Math.PI, w], [cx - w / 2, cz, Math.PI / 2, d], [cx + w / 2, cz, -Math.PI / 2, d]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(l, h), pared); p.position.set(x, h / 2, z); p.rotation.y = ry; p.receiveShadow = true; G.add(p); }
  muro(cx - w / 2 - 1, cx + w / 2 + 1, cz - d / 2 - 1, cz - d / 2 + .3); muro(cx - w / 2 - 1, cx + w / 2 + 1, cz + d / 2 - .3, cz + d / 2 + 1); muro(cx - w / 2 - 1, cx - w / 2 + .3, cz - d / 2, cz + d / 2); muro(cx + w / 2 - .3, cx + w / 2 + 1, cz - d / 2, cz + d / 2);
};
/** Cuadro o póster en la pared: un lienzo dibujado con marco. */
const cuadro = (G, dibuja, w, h, x, y, z, ry = 0, marco = 0x1a1a1e) => { const t = textura(256, Math.round(256 * h / w), (g, W, H) => dibuja(g, W, H)); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: .6 })); m.position.set(x, y, z); m.rotation.y = ry; G.add(m); const f = malla(caja(w + .08, h + .08, .03, marco).rotateY(ry).translate(x - Math.sin(ry) * .012, y, z - Math.cos(ry) * .012)); G.add(f); return m; };
/** Rodapié alrededor de una sala rectangular. */
const rodapie = (cx, cz, w, d, c, alto = .1) => [caja(w, alto, .03, c, cx, alto / 2, cz - d / 2 + .015), caja(w, alto, .03, c, cx, alto / 2, cz + d / 2 - .015), caja(.03, alto, d, c, cx - w / 2 + .015, alto / 2, cz), caja(.03, alto, d, c, cx + w / 2 - .015, alto / 2, cz)];
const luz = (G, c, i, x, y, z, d = 14) => { const l = new THREE.PointLight(c, i, d, 1.6); l.position.set(x, y, z); G.add(l); return l; };

export function crearInteriores(escena) {
  const anim = [], R = {};
  /* ---------- tu piso ---------- */
  { const G = new THREE.Group(); escena.add(G); const cx = 0, cz = 300; R.piso = { G, entrada: new THREE.Vector3(cx, 0, cz + 2.6), mira: Math.PI, cx, cz };
    const parquet = textura(256, 256, (g) => { for (let i = 0; i < 8; i++) { g.fillStyle = azar(['#9a6a42', '#8a5e3a', '#a8744a', '#946640']); g.fillRect(0, i * 32, 256, 31); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect((i * 97) % 256, i * 32, 2, 32); } }); parquet.wrapS = parquet.wrapT = THREE.RepeatWrapping; parquet.repeat.set(3, 3);
    sala(G, cx, cz, 9, 7, 2.8, new THREE.MeshStandardMaterial({ map: parquet, roughness: .5 }), new THREE.MeshStandardMaterial({ color: 0xd8d0c4, roughness: .95 }), 0xeeeeee);
    // cama, mesita, taller, estantería, sofá, tele, ventana con la ciudad
    G.add(malla(junta(caja(2, .35, 1.5, 0x4a3a2e, cx - 3.2, .18, cz - 2.4), caja(1.95, .2, 1.45, 0xf2f0ea, cx - 3.2, .45, cz - 2.4), caja(1.2, .2, 1.46, 0x3a5a8a, cx - 2.8, .5, cz - 2.4), caja(.45, .14, 1.2, 0xffffff, cx - 4, .6, cz - 2.4), caja(.1, .9, 1.5, 0x4a3a2e, cx - 4.2, .45, cz - 2.4), caja(.5, .5, .5, 0x5a4a3a, cx - 4.1, .25, cz - 1.3), cil(.08, .12, .3, 0xe8d8b0, cx - 4.1, .65, cz - 1.3))));
    G.add(malla(junta(caja(2.2, .08, .9, 0x8a6a4a, cx + 3, 1, cz - 3), ...[[-1, -.4], [1, -.4], [-1, .4], [1, .4]].map(([a, b]) => caja(.07, 1, .07, 0x3a3a40, cx + 3 + a, .5, cz - 3 + b)), caja(2.2, 1.2, .05, 0x6a5a4a, cx + 3, 1.8, cz - 3.45), ...[0, 1, 2, 3, 4].map((i) => caja(.06, .25, .03, azar([0xc0392b, 0x8a8a94, 0xe8b23a]), cx + 2.2 + i * .35, 1.9, cz - 3.4)), cil(.05, .08, .5, 0x2a2a30, cx + 3.8, 1.3, cz - 3.1))));
    R.piso.taller = new THREE.Vector3(cx + 3, 1.05, cz - 3);
    const est = new THREE.Group(); G.add(est); est.add(malla(junta(...[0, 1, 2, 3].map((i) => caja(2.6, .05, .45, 0xc8b090, 0, .4 + i * .55, 0)), caja(.05, 2.2, .45, 0xc8b090, -1.3, 1.1, 0), caja(.05, 2.2, .45, 0xc8b090, 1.3, 1.1, 0)))); est.position.set(cx + 4.25, 0, cz + .5); est.rotation.y = -Math.PI / 2; R.piso.estante = est; muro(cx + 3.9, cx + 4.6, cz - .9, cz + 1.9);
    G.add(malla(junta(caja(2.2, .45, .9, 0x5a6a7a, cx - 3.3, .3, cz + 1.8), caja(2.2, .6, .2, 0x5a6a7a, cx - 3.3, .75, cz + 2.2), caja(.2, .35, .9, 0x5a6a7a, cx - 4.35, .6, cz + 1.8), caja(.2, .35, .9, 0x5a6a7a, cx - 2.25, .6, cz + 1.8), caja(1.1, .35, .6, 0x3a2a22, cx - 3.3, .2, cz + .6))));
    G.add(malla(junta(caja(1.6, .5, .4, 0x2a2a30, cx - 3.3, .25, cz - .4), caja(1.5, .85, .06, 0x111111, cx - 3.3, 1.05, cz - .45))));
    const tele = new THREE.Mesh(new THREE.PlaneGeometry(1.4, .76), neon(0x3a6aff, 1.2)); tele.position.set(cx - 3.3, 1.05, cz - .41); G.add(tele); anim.push((t) => tele.material.color.setHSL((t * .05) % 1, .6, .35 + Math.sin(t * 3) * .05));
    muro(cx - 4.5, cx - 2.2, cz - 3.2, cz - 1.6); muro(cx + 1.8, cx + 4.2, cz - 3.5, cz - 2.5); muro(cx - 4.5, cx - 2.2, cz + 1.3, cz + 2.4); muro(cx - 4.2, cx - 2.4, cz - .7, cz - .2);
    const vista = textura(512, 256, (g, w, h) => { const r = g.createLinearGradient(0, 0, 0, h); r.addColorStop(0, '#0a0e24'); r.addColorStop(1, '#3a2a5a'); g.fillStyle = r; g.fillRect(0, 0, w, h); for (let i = 0; i < 30; i++) { const x = Math.random() * w, bw = entre(20, 60), bh = entre(60, 200); g.fillStyle = '#0c0c18'; g.fillRect(x, h - bh, bw, bh); for (let k = 0; k < 20; k++) if (Math.random() < .4) { g.fillStyle = azar(['#ffd08a', '#ffe8c0', '#a8c8ff']); g.fillRect(x + 4 + (k % 3) * bw / 3, h - bh + 8 + (k / 3 | 0) * 14, 6, 7); } } });
    const ven = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.3), new THREE.MeshBasicMaterial({ map: vista })); ven.position.set(cx, 1.6, cz - 3.48); G.add(ven); G.add(malla(junta(caja(2.6, .08, .1, 0xf4f4f4, cx, .92, cz - 3.45), caja(2.6, .08, .1, 0xf4f4f4, cx, 2.28, cz - 3.45), caja(.06, 1.4, .1, 0xf4f4f4, cx, 1.6, cz - 3.45))));
    G.add(malla(junta(caja(1.1, 2.2, .08, 0x5a3e2a, cx, 1.1, cz + 3.46), cil(.04, .04, .1, 0xd8c8a0, cx + .4, 1.1, cz + 3.4))));
    G.add(malla(junta(caja(3, .02, 2, 0x8a3a3a, cx - .5, .01, cz))));
    // cocina pequeña junto a la puerta, planta, lámpara de pie, cortinas, rodapié y plafón
    const K = [caja(2.2, .9, .6, 0xe8e4dc, cx + 3.2, .45, cz + 3.15), caja(2.24, .05, .64, 0x3a3a40, cx + 3.2, .92, cz + 3.15), caja(.5, .02, .36, 0xb8bcc4, cx + 2.8, .95, cz + 3.15), caja(.4, .03, .4, 0x1a1a1e, cx + 3.7, .95, cz + 3.15),
      ...[0, 1, 2].map((i) => caja(.66, .7, .02, 0xd8d4cc, cx + 2.45 + i * .72, .45, cz + 2.84)), ...[0, 1, 2].map((i) => caja(.2, .02, .02, 0x8a8a94, cx + 2.45 + i * .72, .72, cz + 2.82)),
      caja(2.2, .6, .35, 0xe8e4dc, cx + 3.2, 1.9, cz + 3.3), caja(.7, 1.9, .65, 0xd8dce4, cx + 4.1, .95, cz + 2.3), caja(.02, .5, .03, 0x8a8a94, cx + 3.74, 1.3, cz + 2.05), cil(.07, .05, .14, 0xc0392b, cx + 3.3, 1.02, cz + 3.1), cil(.04, .04, .22, 0x3a8a5a, cx + 3.5, 1.06, cz + 3.2),
      cil(.18, .14, .4, 0xd8c8b0, cx - 1.7, .2, cz - 3.1, 14), esf(.36, 0x2f6a34, cx - 1.7, .75, cz - 3.1, 1, 1.2, 1, 10), esf(.24, 0x3a7a3a, cx - 1.6, 1.1, cz - 3.05, 1, 1, 1, 9),
      cil(.18, .18, .03, 0x1a1a1e, cx - 1.9, .015, cz + 2.9), cil(.02, .02, 1.6, 0x1a1a1e, cx - 1.9, .8, cz + 2.9), cil(.16, .22, .28, 0xf2e8d0, cx - 1.9, 1.62, cz + 2.9),
      caja(.5, 1.6, .06, 0x6a2a3a, cx - 1.45, 1.5, cz - 3.4), caja(.5, 1.6, .06, 0x6a2a3a, cx + 1.45, 1.5, cz - 3.4), caja(3.6, .04, .04, 0x2a2a30, cx, 2.32, cz - 3.38),
      ...[0, 1, 2, 3].map((i) => caja(.05, .22, .16, azar([0xc0392b, 0x2a6ac8, 0xe8b23a, 0x3a8a5a]), cx - 4.25 + i * .07, .64, cz - 1.3)),
      cil(.5, .5, .04, 0xf4f0e8, cx, 2.77, cz), ...rodapie(cx, cz, 9, 7, 0xf4f0ea)];
    G.add(malla(junta(K))); muro(cx + 2, cx + 4.5, cz + 2.8, cz + 3.5); muro(cx + 3.7, cx + 4.5, cz + 1.9, cz + 2.7); muro(cx - 2, cx - 1.4, cz - 3.4, cz - 2.8);
    G.add(new THREE.Mesh(junta(cil(.47, .47, .02, 0xffffff, cx, 2.75, cz)), neon(0xfff0d8, 1.6)));
    cuadro(G, (g, w, h) => { const r = g.createLinearGradient(0, 0, 0, h); r.addColorStop(0, '#ff3aa8'); r.addColorStop(1, '#3a1a6a'); g.fillStyle = r; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd23a'; g.beginPath(); g.arc(w / 2, h * .45, w * .26, 0, 7); g.fill(); g.fillStyle = '#1a0e2a'; for (let i = 0; i < 6; i++) g.fillRect(0, h * .45 + i * 9, w, 4); g.fillStyle = '#fff'; g.font = '700 34px Fredoka'; g.textAlign = 'center'; g.fillText('NOVA', w / 2, h * .86); }, .8, 1.1, cx - 4.47, 1.65, cz + .9, Math.PI / 2);
    cuadro(G, (g, w, h) => { g.fillStyle = '#e8e0d0'; g.fillRect(0, 0, w, h); g.fillStyle = '#2a6ac8'; g.fillRect(w * .1, h * .55, w * .8, h * .35); g.fillStyle = '#e84a3a'; g.beginPath(); g.arc(w * .3, h * .35, w * .16, 0, 7); g.fill(); g.fillStyle = '#2a2a30'; g.fillRect(w * .55, h * .15, w * .3, h * .4); }, .9, .7, cx - 2.2, 1.75, cz + 3.47, Math.PI, 0x8a6a4a);
    cuadro(G, (g, w, h) => { g.fillStyle = '#111'; g.fillRect(0, 0, w, h); g.strokeStyle = '#3ad8ff'; g.lineWidth = 6; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(w / 2, h / 2, 20 + i * 22, 0, 7); g.stroke(); } g.fillStyle = '#fff'; g.font = '700 28px Fredoka'; g.textAlign = 'center'; g.fillText('VINILO', w / 2, h - 20); }, .7, .7, cx + 4.47, 1.9, cz + 2.4, -Math.PI / 2);
    R.piso.luces = [luz(G, 0xfff2e2, 2.4, cx, 2.5, cz, 12), luz(G, 0xffd8b0, 1.4, cx - 4.1, 1, cz - 1.3, 5), luz(G, 0xffd8a8, 3, cx - 1.9, 1.5, cz + 2.8, 5)];
  }
  /* ---------- discoteca NOVA ---------- */
  { const G = new THREE.Group(); escena.add(G); const cx = 100, cz = 300; R.disco = { G, entrada: new THREE.Vector3(cx, 0, cz + 9.5), mira: Math.PI, cx, cz };
    sala(G, cx, cz, 26, 22, 6, new THREE.MeshStandardMaterial({ color: 0x14141a, roughness: .25, metalness: .3 }), new THREE.MeshStandardMaterial({ color: 0x1a1222, roughness: .9 }), 0x08080c);
    // pista de baldosas de luz
    const BAL = [], baldosas = new THREE.InstancedMesh(new THREE.BoxGeometry(1.15, .06, 1.15), neon(0xffffff, 1), 63), mt = new THREE.Matrix4(), col = new THREE.Color();
    for (let i = -4; i <= 4; i++) for (let j = -3; j <= 3; j++) { mt.makeTranslation(cx + i * 1.2, .03, cz + 1 + j * 1.2); baldosas.setMatrixAt(BAL.length, mt); baldosas.setColorAt(BAL.length, col.setRGB(0, 0, 0)); BAL.push({ i, j }); }
    G.add(baldosas); G.add(malla(caja(11, .04, 8.6, 0x2a2a30, cx, .01, cz + 1), MAT_BRILLO, false));
    anim.push((t, beat) => { if (!G.visible) return; BAL.forEach((b, n) => { const k = (Math.sin(b.i * .9 + t * 2) + Math.cos(b.j * 1.1 - t * 1.6) + (beat > .7 && (b.i + b.j + Math.floor(t * 2)) % 3 === 0 ? 2 : 0)); baldosas.setColorAt(n, col.setHSL(((b.i + b.j) * .06 + t * .08) % 1, 1, .1 + Math.max(0, k) * .12)); }); baldosas.instanceColor.needsUpdate = true; });
    // cabina del DJ
    G.add(malla(junta(caja(5, 1.2, 1.6, 0x101014, cx, .6, cz - 8.5), caja(5.1, .06, 1.7, 0x2a2a30, cx, 1.22, cz - 8.5), cil(.25, .25, .05, 0x222222, cx - 1, 1.27, cz - 8.5), cil(.25, .25, .05, 0x222222, cx + 1, 1.27, cz - 8.5), caja(.7, .06, .4, 0x333338, cx, 1.27, cz - 8.5), ...[-11, 11].map((x) => caja(1.4, 3, 1.2, 0x111114, cx + x, 1.5, cz - 9.5))), MAT_BRILLO));
    const frente = new THREE.Mesh(new THREE.PlaneGeometry(5, 1.1), neon(0xff2ad8, 1.5)); frente.position.set(cx, .6, cz - 7.69); G.add(frente);
    const dj = crearPersona({ ...aspecto(.8), peinado: 'gorra', arriba: 'sudadera', ropa: 0x111111 }); dj.g.position.set(cx, 0, cz - 9.6); G.add(dj.g); anim.push((t) => dj.animar(0, 0, .6, t));
    const pantalla = textura(1024, 256, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.font = '900 200px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = '#c04aff'; g.shadowBlur = 40; g.fillStyle = '#e8a8ff'; g.fillText('N O V A', w / 2, h / 2); });
    const pan = new THREE.Mesh(new THREE.PlaneGeometry(12, 3), new THREE.MeshBasicMaterial({ map: pantalla, color: new THREE.Color(2, 2, 2), toneMapped: false })); pan.position.set(cx, 4, cz - 10.95); G.add(pan);
    // barra
    G.add(malla(junta(caja(1.2, 1.15, 8, 0x1a1a22, cx + 11, .58, cz + 2), caja(1.4, .06, 8.2, 0xd8d8e0, cx + 11, 1.18, cz + 2), caja(.6, 2.2, 8, 0x111116, cx + 12.6, 1.6, cz + 2), ...Array.from({ length: 14 }, (_, i) => cil(.05, .06, .3, azar([0x3a8a5a, 0xa83a3a, 0xd8b45a, 0x88aacc]), cx + 12.4, 2.4 + (i % 2) * .5, cz - 1.2 + i * .45))), MAT_BRILLO));
    const barraLuz = new THREE.Mesh(new THREE.BoxGeometry(.04, .04, 8), neon(0x3ad8ff, 4)); barraLuz.position.set(cx + 10.38, 1.1, cz + 2); G.add(barraLuz); muro(cx + 10.3, cx + 13, cz - 2.2, cz + 6.2);
    const camarera = crearPersona({ ...aspecto(.2), arriba: 'top', ropa: 0x111111 }); camarera.g.position.set(cx + 12, 0, cz + 2); camarera.g.rotation.y = -Math.PI / 2; G.add(camarera.g); anim.push((t) => camarera.animar(0, 0, .15, t));
    R.disco.barra = new THREE.Vector3(cx + 10, 0, cz + 2);
    // zona VIP elevada con sofás, al fondo izquierda
    G.add(malla(junta(caja(7, .5, 6, 0x221a2a, cx - 9, .25, cz - 7), ...[0, 1, 2].map((i) => caja(2, .45, .8, 0x6a1a3a, cx - 11 + i * 2.1, .72, cz - 9.4)), caja(1.4, .5, .8, 0x111111, cx - 9, .75, cz - 7.5), cil(.12, .12, .3, 0xd8b45a, cx - 9, 1.15, cz - 7.5)), MAT_BRILLO));
    const vipL = letrero('VIP', '#ffd23a', { alto: 1 }); vipL.position.set(cx - 9, 3.4, cz - 9.95); G.add(vipL);
    const cuer = new THREE.Mesh(new THREE.BoxGeometry(.04, .04, 6), neon(0xffd23a, 2)); cuer.position.set(cx - 5.5, .95, cz - 7); G.add(cuer);
    R.disco.vip = { x0: cx - 12.5, x1: cx - 5.5, z0: cz - 10, z1: cz - 4 };
    const porteroVip = crearPersona({ ...aspecto(.9), arriba: 'traje', ropa: 0x111114, pant: 0x111114, peinado: 'rapado' }); porteroVip.g.position.set(cx - 5, 0, cz - 3.6); porteroVip.g.rotation.y = Math.PI * .8; porteroVip.g.scale.setScalar(1.1); G.add(porteroVip.g); anim.push((t) => porteroVip.animar(0, 0, 0, t));
    R.disco.porteroVip = new THREE.Vector3(cx - 5, 0, cz - 3.6);
    // gente bailando
    R.disco.gente = Array.from({ length: 22 }, (_, i) => { const p = crearPersona(); const a = Math.random() * 7, r = Math.sqrt(Math.random()) * 4.5; p.g.position.set(cx + Math.cos(a) * r * 1.1, .06, cz + 1 + Math.sin(a) * r * .8); p.g.rotation.y = entre(-.6, .6) + Math.PI * (Math.random() < .2 ? 1 : 0); G.add(p.g); const vel = entre(.8, 1.2); anim.push((t) => p.animar(0, 0, .8 + Math.sin(t * .3 + i) * .2, t * vel)); return p; });
    for (let i = 0; i < 4; i++) { const p = crearPersona(); p.g.position.set(cx - 11 + i * 1.6, .5, cz - 8.6); G.add(p.g); anim.push((t) => p.animar(0, 0, .35, t + i)); }
    // láseres y focos de colores que giran
    const LAS = []; for (let i = 0; i < 10; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(.015, .015, 26, 4).translate(0, -13, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(azar([0x3aff6a, 0xff2ad8, 0x3ad8ff])).multiplyScalar(3), transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); m.position.set(cx + (i - 4.5) * 2.2, 5.8, cz - 9); G.add(m); LAS.push(m); }
    anim.push((t, beat) => LAS.forEach((m, i) => { m.rotation.x = -1.2 + Math.sin(t * .9 + i) * .5; m.rotation.z = Math.sin(t * 1.3 + i * 1.7) * .7; m.visible = beat > .3 || i % 2 === 0; }));
    const BOLA = new THREE.Mesh(new THREE.IcosahedronGeometry(.6, 2), new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: .1, flatShading: true })); BOLA.position.set(cx, 5, cz + 1); G.add(BOLA); anim.push((t) => { BOLA.rotation.y = t * .6; });
    const focos = [luz(G, 0xff2ad8, 30, cx - 4, 5, cz + 1, 18), luz(G, 0x3ad8ff, 30, cx + 4, 5, cz + 1, 18), luz(G, 0x9a3aff, 20, cx, 4, cz - 8, 14), luz(G, 0x3ad8ff, 8, cx + 11, 2.5, cz + 2, 8), luz(G, 0xffc860, 10, cx - 9, 3, cz - 7, 9)];
    anim.push((t, beat) => { focos[0].position.x = cx + Math.sin(t * .7) * 6; focos[1].position.x = cx + Math.cos(t * .8) * 6; focos[0].intensity = 20 + beat * 40; focos[1].intensity = 20 + (1 - beat) * 40; });
    R.disco.luces = focos;
    G.add(malla(junta(caja(2, 2.6, .1, 0x2a1e18, cx, 1.3, cz + 10.95))));
    { const D = [];
      for (const [x, z] of [[-10.5, 1], [-10.5, 4.5], [-7.5, 7.5], [6.5, 8.5]]) { D.push(cil(.4, .4, .05, 0x2a2a34, cx + x, 1.08, cz + z, 20), cil(.05, .05, 1.05, 0xb8b8c4, cx + x, .53, cz + z, 8), cil(.25, .25, .03, 0x2a2a34, cx + x, .02, cz + z, 16));
        for (const a of [0, 2.1, 4.2]) D.push(cil(.18, .18, .06, 0x6a1a3a, cx + x + Math.cos(a) * .7, .75, cz + z + Math.sin(a) * .7, 14), cil(.03, .03, .72, 0xb8b8c4, cx + x + Math.cos(a) * .7, .37, cz + z + Math.sin(a) * .7, 6));
        muro(cx + x - .45, cx + x + .45, cz + z - .45, cz + z + .45); }
      for (let i = 0; i < 6; i++) D.push(cil(.2, .2, .07, 0x1a1a22, cx + 9.9, .8, cz - 1 + i * 1.3, 14), cil(.03, .03, .78, 0xb8b8c4, cx + 9.9, .4, cz - 1 + i * 1.3, 6));
      // reservados en la pared izquierda
      for (const z of [2, 6.5]) { D.push(caja(1, .45, 3.4, 0x3a1a4a, cx - 12.4, .23, cz + z), caja(.3, 1.1, 3.4, 0x3a1a4a, cx - 12.85, .6, cz + z), caja(.9, .06, 1.6, 0x1a1a22, cx - 11.4, .55, cz + z), cil(.05, .05, .5, 0xb8b8c4, cx - 11.4, .27, cz + z)); muro(cx - 13, cx - 11.8, cz + z - 1.7, cz + z + 1.7); }
      // altavoces grandes junto a la cabina y estructura de focos sobre la pista
      for (const s of [-1, 1]) { D.push(caja(1.4, 1.6, 1.1, 0x101014, cx + s * 4, .8, cz - 9.2), ...[.45, 1.15].map((y) => cil(.38, .38, .05, 0x2a2a30, cx + s * 4, y, cz - 8.63, 20).rotateX(Math.PI / 2).translate(0, 0, 0))); muro(cx + s * 4 - .7, cx + s * 4 + .7, cz - 9.8, cz - 8.6); }
      for (const z of [-3, 5]) D.push(caja(13, .12, .12, 0x3a3a44, cx, 5.2, cz + z));
      for (const x of [-6.4, 6.4]) D.push(caja(.12, .12, 8, 0x3a3a44, cx + x, 5.2, cz + 1));
      for (let i = 0; i < 8; i++) D.push(cil(.12, .16, .3, 0x1a1a1e, cx - 5.6 + i * 1.6, 5, cz - 3, 10), cil(.12, .16, .3, 0x1a1a1e, cx - 5.6 + i * 1.6, 5, cz + 5, 10));
      D.push(...rodapie(cx, cz, 26, 22, 0x2a2238, .3));
      G.add(malla(junta(D), MAT_BRILLO));
      // neones en las paredes y bajo la barra
      const N = []; for (const [x0, x1, z, rz] of [[-13, 13, -10.97, 0], [-13, 13, 10.97, 0]]) N.push(caja(x1 - x0, .05, .03, 0xffffff, cx, 3.2, cz + z), caja(x1 - x0, .05, .03, 0xffffff, cx, .32, cz + z));
      for (const s of [-1, 1]) N.push(caja(.03, .05, 22, 0xffffff, cx + s * 12.97, 3.2, cz), caja(.03, .05, 22, 0xffffff, cx + s * 12.97, .32, cz));
      const neonPared = new THREE.Mesh(junta(N), neon(0xc04aff, 2.2)); G.add(neonPared); anim.push((t) => neonPared.material.color.setHSL((.78 + Math.sin(t * .2) * .1) % 1, 1, .5).multiplyScalar(2.2));
      const focosP = new THREE.Mesh(junta(...Array.from({ length: 16 }, (_, i) => cil(.1, .1, .02, 0xffffff, cx - 5.6 + (i % 8) * 1.6, 4.84, cz + (i < 8 ? -3 : 5), 10))), neon(0xfff0d0, 3)); G.add(focosP); }
  }
  /* ---------- Gran Casino ---------- */
  { const G = new THREE.Group(); escena.add(G); const cx = 200, cz = 300; R.casino = { G, entrada: new THREE.Vector3(cx, 0, cz + 10.5), mira: Math.PI, cx, cz };
    const moq = textura(256, 256, (g) => { g.fillStyle = '#5a0e1a'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#b8862a'; g.lineWidth = 3; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.beginPath(); g.moveTo(i * 64 + 32, j * 64 + 8); g.lineTo(i * 64 + 56, j * 64 + 32); g.lineTo(i * 64 + 32, j * 64 + 56); g.lineTo(i * 64 + 8, j * 64 + 32); g.closePath(); g.stroke(); } }); moq.wrapS = moq.wrapT = THREE.RepeatWrapping; moq.repeat.set(8, 7);
    sala(G, cx, cz, 30, 24, 6.5, new THREE.MeshStandardMaterial({ map: moq, roughness: .95 }), new THREE.MeshStandardMaterial({ color: 0x2a1418, roughness: .8 }), 0x1a0e10);
    // columnas doradas y molduras
    G.add(malla(junta(...[[-8, -5], [8, -5], [-8, 5], [8, 5]].map(([a, b]) => junta(cil(.4, .4, 6.5, 0xd8b45a, cx + a, 3.25, cz + b, 20), cil(.55, .55, .3, 0xd8b45a, cx + a, .15, cz + b, 20))), ...[-15, 15].map((x) => caja(.2, .3, 24, 0xd8b45a, cx + x * .99, 5.5, cz))), MAT_BRILLO));
    for (const [a, b] of [[-8, -5], [8, -5], [-8, 5], [8, 5]]) muro(cx + a - .5, cx + a + .5, cz + b - .5, cz + b + .5);
    // lámparas de araña
    const AR = []; for (const [a, b] of [[-5, 0], [5, 0], [0, -6]]) { AR.push(cil(.02, .02, 1.5, 0xd8b45a, cx + a, 5.7, cz + b)); for (let i = 0; i < 16; i++) AR.push(esf(.09, 0xffffff, cx + a + Math.cos(i / 16 * 6.28) * (.6 + (i % 2) * .25), 4.9 - (i % 2) * .25, cz + b + Math.sin(i / 16 * 6.28) * (.6 + (i % 2) * .25))); }
    G.add(new THREE.Mesh(junta(AR), neon(0xffe8c0, 2.5)));
    // tragaperras en la pared izquierda
    R.casino.tragas = []; const pantallas = [];
    for (let i = 0; i < 6; i++) { const x = cx - 14, z = cz - 8 + i * 2.2, m = new THREE.Group();
      m.add(malla(junta(caja(1.1, 1.9, .9, 0x2a1a3a, 0, .95, 0), caja(1.15, .5, .95, 0xd8b45a, 0, 2.05, 0), caja(.9, .1, .5, 0x111111, 0, 1.0, .35), esf(.07, 0xff2020, .45, 2.4, 0), cil(.02, .02, .6, 0xc8c8c8, .62, 1.5, 0)), MAT_BRILLO));
      const p = new THREE.Mesh(new THREE.PlaneGeometry(.8, .6), neon(0xffffff, 1)); p.position.set(0, 1.5, .46); m.add(p); pantallas.push(p);
      const t = new THREE.Mesh(new THREE.PlaneGeometry(1, .35), neon(azar([0xff2ad8, 0x3ad8ff, 0xffd23a]), 2)); t.position.set(0, 2.05, .48); m.add(t);
      m.position.set(x, 0, z); m.rotation.y = Math.PI / 2; G.add(m); R.casino.tragas.push(new THREE.Vector3(x + 1.2, 0, z)); }
    muro(cx - 15, cx - 13.4, cz - 9, cz + 5);
    const simb = textura(256, 192, (g) => { g.fillStyle = '#fff8e8'; g.fillRect(0, 0, 256, 192); g.font = '80px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; ['', '7', ''].forEach((s, i) => g.fillText(s, 45 + i * 83, 96)); });
    pantallas.forEach((p) => { p.material = new THREE.MeshBasicMaterial({ map: simb, color: new THREE.Color(1.4, 1.4, 1.4), toneMapped: false }); });
    // ruleta (mesa verde con rueda)
    const ruleta = new THREE.Group(); ruleta.add(malla(junta(caja(4.2, .85, 2.2, 0x3a2416, 0, .42, 0), caja(4.3, .08, 2.3, 0x5a3a22, 0, .88, 0)), MAT_BRILLO));
    const pano = textura(512, 256, (g, w, h) => { g.fillStyle = '#0e6a3a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 12; i++) for (let j = 0; j < 3; j++) { const n = i * 3 + (3 - j); g.fillStyle = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36].includes(n) ? '#b81a1a' : '#111'; g.fillRect(150 + i * 28, 20 + j * 46, 26, 44); g.fillStyle = '#fff'; g.font = '700 16px sans-serif'; g.textAlign = 'center'; g.fillText(n, 163 + i * 28, 48 + j * 46); } g.fillStyle = '#1a8a4a'; g.fillRect(150, 160, 336, 60); g.strokeStyle = '#f4f4f4'; g.lineWidth = 2; g.strokeRect(150, 20, 336, 200); });
    const pm = new THREE.Mesh(new THREE.PlaneGeometry(4, 2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: pano, roughness: .95 })); pm.position.y = .93; ruleta.add(pm);
    const rueda = new THREE.Group(); rueda.add(malla(junta(torno([[0, 0], [.75, 0], [.78, .12], [.6, .12], [.55, .06], [0, .06]], 0x5a3a22, 37)))); const disco = textura(256, 256, (g) => { for (let i = 0; i < 37; i++) { g.fillStyle = i === 0 ? '#1a8a3a' : i % 2 ? '#b81a1a' : '#111'; g.beginPath(); g.moveTo(128, 128); g.arc(128, 128, 128, i / 37 * 6.283, (i + 1) / 37 * 6.283); g.fill(); } g.fillStyle = '#d8b45a'; g.beginPath(); g.arc(128, 128, 50, 0, 7); g.fill(); });
    const dm = new THREE.Mesh(new THREE.CircleGeometry(.56, 37).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: disco, roughness: .4, metalness: .2 })); dm.position.y = .065; rueda.add(dm); rueda.position.set(-1.35, .92, 0); ruleta.add(rueda);
    ruleta.position.set(cx - 2, 0, cz - 1); G.add(ruleta); R.casino.rueda = dm; R.casino.ruleta = new THREE.Vector3(cx - 2, 0, cz + .6); muro(cx - 4.2, cx + .2, cz - 2.2, cz + .2);
    const cr1 = crearPersona({ ...aspecto(.1), arriba: 'traje', ropa: 0x111114, ropa2: 0xffffff, pant: 0x111114 }); cr1.g.position.set(cx - 2, 0, cz - 2.6); G.add(cr1.g); anim.push((t) => cr1.animar(0, 0, 0, t));
    // blackjack (mesa en media luna)
    const bj = new THREE.Group(); bj.add(malla(junta(cil(1.6, 1.6, .85, 0x3a2416, 0, .42, 0, 32), cil(1.65, 1.65, .08, 0x5a3a22, 0, .88, 0, 32)), MAT_BRILLO)); const bjm = new THREE.Mesh(new THREE.CircleGeometry(1.5, 32).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x0e5a34, roughness: .95 })); bjm.position.y = .93; bj.add(bjm);
    bj.position.set(cx + 5, 0, cz - 1); G.add(bj); R.casino.bj = new THREE.Vector3(cx + 5, 0, cz + 1); muro(cx + 3.5, cx + 6.5, cz - 2.5, cz + .4);
    const cr2 = crearPersona({ ...aspecto(.7), arriba: 'traje', ropa: 0x111114, ropa2: 0xffffff, pant: 0x111114 }); cr2.g.position.set(cx + 5, 0, cz - 2.2); G.add(cr2.g); anim.push((t) => cr2.animar(0, 0, 0, t));
    // jugadores sentados alrededor (de pie, mirando las mesas)
    for (let i = 0; i < 8; i++) { const p = crearPersona({ ...aspecto(), arriba: azar(['camisa', 'chaqueta', 'vestido', 'traje']), ropa: azar([0x111114, 0x6a1a3a, 0x1a2a5a, 0xf2f2f2, 0xc0392b]) }); const a = (i % 4) / 3 * 2 - 1, mesa = i < 4 ? [cx - 2, cz - 1] : [cx + 5, cz - 1]; p.g.position.set(mesa[0] + a * 1.8 + (i < 4 ? 0 : 0), 0, mesa[1] + (i < 4 ? 1.8 : 2) + Math.abs(a) * -.3); p.g.rotation.y = Math.PI + a * .4; if (i % 4 === 1) continue; G.add(p.g); anim.push((t) => p.animar(0, 0, 0, t + i)); }
    // caja (cambio de fichas) y barra al fondo
    G.add(malla(junta(caja(6, 1.2, 1, 0x2a1a14, cx + 8, .6, cz - 10.6), caja(6.2, .08, 1.1, 0xd8b45a, cx + 8, 1.22, cz - 10.6), caja(6, 1.8, .06, 0xd8b45a, cx + 8, 2.3, cz - 11.2)), MAT_BRILLO)); muro(cx + 4.8, cx + 11.2, cz - 12, cz - 10);
    const cajaL = letrero('CAJA', '#ffd23a', { alto: .7 }); cajaL.position.set(cx + 8, 3.6, cz - 11.9); G.add(cajaL);
    const casL = letrero('GRAN CASINO', '#ffd23a', { alto: 1.4 }); casL.position.set(cx - 4, 4.6, cz - 11.9); G.add(casL);
    R.casino.luces = [luz(G, 0xffd8a0, 26, cx - 5, 4.6, cz, 18), luz(G, 0xffd8a0, 26, cx + 5, 4.6, cz, 18), luz(G, 0xffd8a0, 16, cx, 4.6, cz - 6, 14), luz(G, 0xff2ad8, 8, cx - 13, 2.5, cz - 2, 8)];
    G.add(malla(junta(caja(2.4, 2.8, .1, 0x2a1e18, cx, 1.4, cz + 11.95), caja(2.6, .15, .15, 0xd8b45a, cx, 2.85, cz + 11.9))));
    { const D = [];
      // mesa de póker ovalada con sillas
      D.push(cil(1.5, 1.5, .8, 0x3a2416, 0, .4, 0, 32).scale(1.4, 1, 1).translate(cx - 4, 0, cz + 6.5), cil(1.55, 1.55, .1, 0x5a3a22, 0, .85, 0, 32).scale(1.4, 1, 1).translate(cx - 4, 0, cz + 6.5), cil(1.35, 1.35, .04, 0x0e5a34, 0, .91, 0, 32).scale(1.4, 1, 1).translate(cx - 4, 0, cz + 6.5));
      for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283, x = cx - 4 + Math.cos(a) * 2.7, z = cz + 6.5 + Math.sin(a) * 1.95; D.push(caja(.5, .08, .5, 0x8a1020, x, .5, z), caja(.5, .6, .08, 0x8a1020, 0, 0, 0).rotateY(-a + Math.PI / 2).translate(x + Math.cos(a) * .25, .82, z + Math.sin(a) * .25), cil(.04, .04, .5, 0xd8b45a, x, .25, z, 6)); }
      for (let i = 0; i < 9; i++) D.push(cil(.06, .06, .02 + (i % 3) * .03, azar([0xc0392b, 0x2a6ac8, 0xf4f4f4, 0x1a1a1e]), cx - 5 + (i % 5) * .45, .94, cz + 6 + (i / 5 | 0) * .5, 12));
      muro(cx - 6.3, cx - 1.7, cz + 5, cz + 8);
      // zona de descanso a la derecha: sofás capitoné y mesitas
      for (const z of [2, 7]) { D.push(caja(1, .45, 3, 0x6a1020, cx + 13.8, .23, cz + z), caja(.3, 1, 3, 0x6a1020, cx + 14.4, .55, cz + z), caja(1.2, .4, .9, 0x1a0e10, cx + 12.4, .2, cz + z), caja(1.25, .04, .95, 0xd8b45a, cx + 12.4, .42, cz + z), cil(.07, .07, .2, 0xe8d8b0, cx + 12.4, .54, cz + z)); muro(cx + 11.7, cx + 15, cz + z - 1.6, cz + z + 1.6); }
      // paneles dorados en las paredes y rodapié
      for (let i = 0; i < 9; i++) D.push(caja(2.6, .04, .04, 0xd8b45a, cx - 12 + i * 3, 2.6, cz - 11.97), caja(2.6, .04, .04, 0xd8b45a, cx - 12 + i * 3, .6, cz - 11.97), caja(.04, 2, .04, 0xd8b45a, cx - 13.3 + i * 3, 1.6, cz - 11.97), caja(.04, 2, .04, 0xd8b45a, cx - 10.7 + i * 3, 1.6, cz - 11.97));
      D.push(...rodapie(cx, cz, 30, 24, 0xb8862a, .18), caja(30, .2, .1, 0xd8b45a, cx, 4, cz - 11.95), caja(30, .2, .1, 0xd8b45a, cx, 4, cz + 11.95));
      // artesonado del techo
      for (let i = -2; i <= 2; i++) D.push(caja(.25, .2, 24, 0x3a1a1e, cx + i * 6, 6.38, cz), caja(30, .2, .25, 0x3a1a1e, cx, 6.38, cz + i * 5));
      // plantas en macetas doradas y cordones de terciopelo en la entrada
      for (const [x, z] of [[-13.6, 10.6], [13.6, 10.6], [-13.6, -10.6], [3, -10.6]]) { D.push(cil(.35, .28, .7, 0xd8b45a, cx + x, .35, cz + z, 16), esf(.6, 0x2a5a2a, cx + x, 1.2, cz + z, 1, 1.3, 1, 10), esf(.45, 0x3a6a32, cx + x + .2, 1.7, cz + z, 1, 1, 1, 9)); muro(cx + x - .4, cx + x + .4, cz + z - .4, cz + z + .4); }
      for (const s of [-1, 1]) for (const k of [0, 1]) D.push(cil(.05, .05, .9, 0xd8b45a, cx + s * (1.8 + k * 2), .45, cz + 9.5), cil(.15, .15, .05, 0xd8b45a, cx + s * (1.8 + k * 2), .03, cz + 9.5), esf(.07, 0xd8b45a, cx + s * (1.8 + k * 2), .93, cz + 9.5));
      G.add(malla(junta(D), MAT_BRILLO));
      const cu = new THREE.Mesh(junta(...[-1, 1].map((s) => new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(cx + s * 1.8, .85, cz + 9.5), new THREE.Vector3(cx + s * 2.8, .55, cz + 9.5), new THREE.Vector3(cx + s * 3.8, .85, cz + 9.5)), 10, .03, 6))), new THREE.MeshStandardMaterial({ color: 0x8a1020, roughness: .5 })); G.add(cu);
      const PO = letrero('PÓKER', '#ff4a6a', { alto: .5 }); PO.position.set(cx - 4, 3.4, cz + 6.5); G.add(PO);
      cuadro(G, (g, w, h) => { g.fillStyle = '#1a0e10'; g.fillRect(0, 0, w, h); g.strokeStyle = '#d8b45a'; g.lineWidth = 6; g.strokeRect(10, 10, w - 20, h - 20); g.fillStyle = '#d8b45a'; g.font = '700 120px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('♠ ♥', w / 2, h * .4); g.fillStyle = '#c0392b'; g.fillText('♦ ♣', w / 2, h * .75); }, 1.4, 1.4, cx + 14.97, 2.2, cz - 4, -Math.PI / 2, 0xd8b45a); }
  }
  for (const k of ['piso', 'disco', 'casino']) R[k].luces.forEach((l) => { l.userData.i = l.intensity; });
  return { R, actualizar(t, beat, zona) { for (const a of anim) a(t, beat); for (const k of ['piso', 'disco', 'casino']) R[k].luces.forEach((l) => { l.visible = zona === k; }); } };
}
