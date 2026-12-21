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
    R.piso.luces = [luz(G, 0xffe0b8, 9, cx, 2.5, cz, 12), luz(G, 0xffc890, 3, cx - 4.1, 1, cz - 1.3, 5)];
  }
  /* ---------- discoteca NOVA ---------- */
  { const G = new THREE.Group(); escena.add(G); const cx = 100, cz = 300; R.disco = { G, entrada: new THREE.Vector3(cx, 0, cz + 9.5), mira: Math.PI, cx, cz };
    sala(G, cx, cz, 26, 22, 6, new THREE.MeshStandardMaterial({ color: 0x14141a, roughness: .25, metalness: .3 }), new THREE.MeshStandardMaterial({ color: 0x1a1222, roughness: .9 }), 0x08080c);
    // pista de baldosas de luz
    const BAL = []; for (let i = -4; i <= 4; i++) for (let j = -3; j <= 3; j++) { const m = new THREE.Mesh(new THREE.BoxGeometry(1.15, .06, 1.15), neon(0xffffff, 1)); m.position.set(cx + i * 1.2, .03, cz + 1 + j * 1.2); G.add(m); BAL.push({ m, i, j }); }
    anim.push((t, beat) => { for (const b of BAL) { const k = (Math.sin(b.i * .9 + t * 2) + Math.cos(b.j * 1.1 - t * 1.6) + (beat > .7 && (b.i + b.j + Math.floor(t * 2)) % 3 === 0 ? 2 : 0)); b.m.material.color.setHSL(((b.i + b.j) * .06 + t * .08) % 1, 1, .1 + Math.max(0, k) * .12); } });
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
  }
  for (const k of ['piso', 'disco', 'casino']) R[k].luces.forEach((l) => { l.userData.i = l.intensity; });
  return { R, actualizar(t, beat, zona) { for (const a of anim) a(t, beat); for (const k of ['piso', 'disco', 'casino']) R[k].luces.forEach((l) => { l.visible = zona === k; }); } };
}
