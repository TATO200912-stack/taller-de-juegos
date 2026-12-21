// Coches que se pueden robar y conducir (tecla F), y la policía que te persigue según tus estrellas.
// Conducción: inercia, frenada, derrape con el freno de mano (Espacio), golpes que abollan, humo y fuego.
import * as THREE from 'three';
import { caja, cil, esf, cap, pinta, junta, malla, textura, MAT, MAT_BRILLO, neon, azar } from './base.js';
import { MUROS } from './ciudad.js';
import { aviso } from './estado.js';

const HZ = [-40, 0, 40], VX = [-45, 8, 70];
const COLORES = [0xc0392b, 0x2a5aa8, 0xeeeeee, 0x1a1a1e, 0x8a8a94, 0xe8b23a, 0x2f6a4a, 0xff6a1a, 0x6a2a8a];
/** Modelo mirando hacia +z. tipo: 0 turismo, 1 deportivo, 2 todoterreno, 3 superdeportivo, 4 moto, 5 furgoneta, 6 deportivo clásico. */
const FORMAS = [
  { L: 4.2, W: 1.8, h: .55, y: .55, cab: [.55, .5, -.1], rr: .34, techo: 1 },
  { L: 4.4, W: 1.86, h: .46, y: .47, cab: [.45, .42, -.35], rr: .33, aleron: 1 },
  { L: 4.5, W: 1.96, h: .78, y: .78, cab: [.62, .7, -.15], rr: .42, techo: 1 },
  { L: 4.5, W: 2.0, h: .38, y: .42, cab: [.38, .34, -.25], rr: .33, aleron: 1, bajo: 1 },
  { L: 2.15, W: .8, h: .3, y: .62, cab: [0, 0, 0], rr: .33, moto: 1 },
  { L: 4.9, W: 2.0, h: .9, y: .9, cab: [.94, .95, 0], rr: .4, furgo: 1 },
  { L: 4.7, W: 1.96, h: .48, y: .48, cab: [.4, .4, -.4], rr: .36, rayas: 1, toma: 1 },
];
/** Cómo va cada modelo: aceleración, frenada, giro, agarre (menos = derrapa más), peso, velocidad máxima y lo que le afectan los golpes. */
export const MANEJO = [
  { acc: 9, frena: 22, giro: 1.9, agarre: 9, suelta: .2, peso: 1, max: 20, fragil: 1 },
  { acc: 13, frena: 26, giro: 2.1, agarre: 11, suelta: .2, peso: 1, max: 27, fragil: 1.1 },
  { acc: 8.5, frena: 18, giro: 1.6, agarre: 7, suelta: .22, peso: 1.7, max: 21, fragil: .7 },
  { acc: 17, frena: 30, giro: 2.2, agarre: 12.5, suelta: .18, peso: 1.1, max: 34, fragil: 1.15 },
  { acc: 15, frena: 24, giro: 2.4, agarre: 13, suelta: .5, peso: .4, max: 29, fragil: 1.5 },
  { acc: 7, frena: 16, giro: 1.45, agarre: 6.5, suelta: .25, peso: 2.2, max: 17, fragil: .6 },
  { acc: 15, frena: 26, giro: 2.0, agarre: 7.5, suelta: .14, peso: 1.25, max: 31, fragil: 1 },
];
const HUMO = 70, FUEGO = 125; // daño a partir del que sale humo y empieza a arder

function modeloMoto(c, poli) {
  const g = new THREE.Group(), k = new THREE.Group(); g.add(k); const P = [], oscuro = 0x16161a, cromo = 0xb8bcc4, col = poli ? 0xf2f2f2 : c;
  P.push(caja(.3, .3, .5, 0x2a2a30, 0, .58, -.02), cil(.11, .11, .5, 0x3a3a40, 0, .5, .1).rotateX(Math.PI / 2));
  P.push(caja(.36, .24, .56, col, 0, .92, .2), caja(.3, .08, .5, col, 0, 1.05, .18));
  P.push(caja(.44, .36, .3, col, 0, .96, .62), caja(.38, .18, .1, 0x141c28, 0, 1.16, .72).rotateX(-.5), caja(.3, .14, .2, col, 0, 1.12, .62));
  P.push(caja(.3, .1, .56, oscuro, 0, 1.0, -.28), caja(.26, .16, .42, col, 0, 1.03, -.66), caja(.2, .08, .3, oscuro, 0, .94, -.86));
  P.push(caja(.05, .62, .05, cromo, .1, .78, .74).rotateX(.35), caja(.05, .62, .05, cromo, -.1, .78, .74).rotateX(.35));
  P.push(caja(.05, .05, .7, oscuro, .1, .52, -.45).rotateX(-.25), caja(.05, .05, .7, oscuro, -.1, .52, -.45).rotateX(-.25));
  P.push(cil(.06, .08, .5, cromo, .2, .5, -.5).rotateX(Math.PI / 2 - .15), caja(.42, .05, .22, oscuro, 0, .34, .74), caja(.3, .05, .3, oscuro, 0, .36, -.72));
  if (poli) P.push(caja(.37, .1, .57, 0x1a3aa8, 0, .86, .2));
  k.add(malla(junta(P), MAT_BRILLO));
  // manillar (gira con la dirección)
  const volante = new THREE.Group(); volante.position.set(0, 1.18, .55); volante.userData.moto = 1;
  volante.add(malla(junta(caja(.62, .04, .04, oscuro), caja(.08, .06, .12, 0x2a2a30, .3, 0, -.02), caja(.08, .06, .12, 0x2a2a30, -.3, 0, -.02)), MAT)); k.add(volante);
  // piloto con casco: solo se ve cuando alguien la conduce
  const piloto = new THREE.Group(), cuerpo = poli ? 0x1a2a6a : 0x3a3530, casco = poli ? 0xf2f2f2 : c;
  const m = (r, a, b, cc) => miembro(r, a, b, cc);
  piloto.add(malla(junta(m(.17, [0, 1.2, -.34], [0, 1.62, -.04], cuerpo), caja(.36, .16, .3, cuerpo, 0, 1.1, -.34),
    m(.065, [.21, 1.56, -.06], [.3, 1.2, .5], cuerpo), m(.065, [-.21, 1.56, -.06], [-.3, 1.2, .5], cuerpo),
    m(.085, [.16, 1.1, -.3], [.24, .98, .14], 0x2a3550), m(.085, [-.16, 1.1, -.3], [-.24, .98, .14], 0x2a3550),
    m(.07, [.24, .98, .14], [.22, .52, -.04], 0x2a3550), m(.07, [-.24, .98, .14], [-.22, .52, -.04], 0x2a3550),
    caja(.1, .08, .24, 0x0e0e10, .22, .48, 0), caja(.1, .08, .24, 0x0e0e10, -.22, .48, 0),
    esf(.17, casco, 0, 1.8, .06, 1, 1.02, 1.12), caja(.26, .09, .1, 0x141c28, 0, 1.81, .22)), MAT_BRILLO)); k.add(piloto);
  const ruedas = [1, -1].map((b) => { const r = malla(junta(cil(.33, .33, .14, 0x111111, 0, 0, 0, 18), cil(.2, .2, .15, 0x8a8a94, 0, 0, 0, 10)).rotateZ(Math.PI / 2)); r.position.set(0, .33, b * .74); r.rotation.order = 'YXZ'; r.userData.delante = b > 0; g.add(r); return r; });
  const faro = new THREE.Mesh(new THREE.BoxGeometry(.2, .12, .05), neon(0xfff0d0, 2)); faro.position.set(0, 1.0, .79); k.add(faro);
  const piloto2 = new THREE.Mesh(new THREE.BoxGeometry(.18, .06, .04), neon(0xff2020, 1.5)); piloto2.position.set(0, 1.04, -.88); k.add(piloto2);
  let sirena = null; if (poli) { sirena = [new THREE.Mesh(new THREE.BoxGeometry(.1, .1, .08), neon(0xff1a1a, 4)), new THREE.Mesh(new THREE.BoxGeometry(.1, .1, .08), neon(0x1a4aff, 4))]; sirena[0].position.set(.12, 1.26, .7); sirena[1].position.set(-.12, 1.26, .7); k.add(...sirena); }
  const sombra = new THREE.Mesh(new THREE.PlaneGeometry(.9, 2.3).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .35, depthWrite: false })); sombra.position.y = .02; g.add(sombra);
  return { g, k, ruedas, sirena, volante, piloto, faros: [faro], traseras: [piloto2], asiento: new THREE.Vector3(0, 1.3, -.3), moto: true };
}

export function modeloCoche(color, poli = false, tipo = 0) {
  const F = FORMAS[tipo] || FORMAS[0];
  if (F.moto) return modeloMoto(color, poli);
  const g = new THREE.Group(), L = F.L, W = F.W, c = poli ? 0xf2f2f2 : color, cristal = 0x141c28;
  const [cl, ch, cz] = F.cab, yb = F.y, P = [], arriba = yb + F.h / 2;
  // chapa con más vértices para que se pueda abollar
  const chapa = (w, h, d, cc, x, y, z) => pinta(new THREE.BoxGeometry(w, h, d, 4, 2, Math.max(4, Math.round(d * 2.2))).translate(x, y, z), cc);
  P.push(chapa(W, F.h, L, c, 0, yb, 0), chapa(W - .1, .1, L * .96, c, 0, arriba + .03, 0));
  if (F.furgo) {
    // furgoneta: caja de carga sin ventanas detrás y cabina con lunas delante
    const zf = L / 2 - .55;
    P.push(chapa(W * .97, ch, L * .7, c, 0, arriba + ch / 2, -L * .13), chapa(W * .97, ch * .82, .9, c, 0, arriba + ch * .41, zf - .2));
    P.push(caja(W * .98, ch * .5, .7, cristal, 0, arriba + ch * .52, zf - .35), caja(W * .9, ch * .62, .05, cristal, 0, arriba + ch * .4, zf + .26).rotateX(0));
    P.push(caja(W * .99, .05, L * .62, 0x111114, 0, arriba + ch * .1, -L * .13), caja(.02, ch * .9, .05, 0x111114, W * .49, arriba + ch * .45, -.1), caja(.02, ch * .9, .05, 0x111114, -W * .49, arriba + ch * .45, -.1));
    P.push(caja(.04, ch + F.h * .8, .04, 0x111114, 0, arriba + ch * .1, -L / 2 - .005), caja(W * .97, .06, .06, 0x9a9aa0, 0, arriba + ch + .06, -L * .3), caja(W * .97, .06, .06, 0x9a9aa0, 0, arriba + ch + .06, L * .05));
    P.push(caja(.1, .3, .06, 0x111114, W / 2 + .05, arriba + ch * .45, zf - .05), caja(.1, .3, .06, 0x111114, -W / 2 - .05, arriba + ch * .45, zf - .05));
  } else {
    P.push(chapa(W * .92, ch, L * cl, poli ? 0x1a2a6a : c, 0, arriba + ch / 2, cz * L / 4));
    P.push(caja(W * .93, ch * .78, L * cl * .92, cristal, 0, arriba + ch * .48, cz * L / 4), caja(W * .86, ch * .7, .04, cristal, 0, arriba + ch * .45, cz * L / 4 + L * cl / 2 + .02));
  }
  P.push(caja(W + .04, .16, .2, 0x1a1a1e, 0, yb - F.h / 2 + .12, L / 2), caja(W + .04, .16, .2, 0x1a1a1e, 0, yb - F.h / 2 + .12, -L / 2), caja(W + .02, .1, L * .8, 0x1a1a1e, 0, yb - F.h / 2 + .05, 0));
  P.push(caja(W * .5, .08, .04, 0x2a2a30, 0, yb, L / 2 + .02));
  if (F.aleron) P.push(caja(W * .9, .06, .35, 0x111114, 0, arriba + .32, -L / 2 + .25), caja(.08, .3, .1, 0x111114, W * .3, arriba + .15, -L / 2 + .25), caja(.08, .3, .1, 0x111114, -W * .3, arriba + .15, -L / 2 + .25));
  if (F.techo && !poli) P.push(caja(.06, .06, L * cl * .8, 0x9a9aa0, W * .38, arriba + ch + .04, cz * L / 4), caja(.06, .06, L * cl * .8, 0x9a9aa0, -W * .38, arriba + ch + .04, cz * L / 4));
  if (F.rayas && !poli) { const cr = new THREE.Color(c), clara = cr.r * .3 + cr.g * .59 + cr.b * .11 > .45, rc = clara ? 0x16161a : 0xf2f2f2; for (const x of [.22, -.22]) P.push(caja(.18, .02, L * .99, rc, x, arriba + .085, 0), caja(.18, .02, L * cl * .96, rc, x, arriba + ch + .005, cz * L / 4)); }
  if (F.toma) P.push(caja(.7, .14, .9, 0x111114, 0, arriba + .12, L * .2), caja(.6, .06, .05, 0x2a2a30, 0, arriba + .14, L * .2 + .46), caja(W * .7, .08, .3, 0x111114, 0, yb - F.h / 2 + .05, -L / 2 + .05), cil(.06, .06, .2, 0xb8bcc4, W * .3, yb - F.h / 2 + .1, -L / 2).rotateX(Math.PI / 2), cil(.06, .06, .2, 0xb8bcc4, -W * .3, yb - F.h / 2 + .1, -L / 2).rotateX(Math.PI / 2));
  if (poli) P.push(caja(W + .02, .22, L * .5, 0x1a3aa8, 0, yb + .05, 0), caja(.9, .1, .3, 0x111114, 0, arriba + ch + .05, cz * L / 4));
  const k = new THREE.Group(); g.add(k); k.add(malla(junta(P), MAT_BRILLO));
  // por dentro: salpicadero, pilares, techo y volante (se ve por las lunas)
  const yc = arriba, zc = F.furgo ? L / 2 - .9 : cz * L / 4, frente = F.furgo ? L / 2 - .28 : zc + L * cl / 2;
  const D = [caja(W * .9, .2, .55, 0x1a1a1e, 0, yc - .1, frente - .3), caja(W * .9, .04, .3, 0x2a2a30, 0, yc + .0, frente - .2), caja(.5, .55, .5, 0x2a2228, W * .22, yc - .05, zc - .35), caja(.5, .55, .5, 0x2a2228, -W * .22, yc - .05, zc - .35), caja(.3, .12, .2, 0x3a3a40, W * .22, yc + .2, frente - .52)];
  const inter = malla(junta(D), MAT, false); inter.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, side: THREE.DoubleSide }); k.add(inter);
  const volante = new THREE.Mesh(new THREE.TorusGeometry(.17, .025, 8, 20), new THREE.MeshStandardMaterial({ color: 0x111114, roughness: .6 })); volante.position.set(W * .22, yc + .08, frente - .62); volante.rotation.x = -.4; k.add(volante);
  const asiento = new THREE.Vector3(W * .22, yc + ch * .82, zc - .35);
  const llanta = tipo === 3 || tipo === 1 || tipo === 6 ? 0xd8d8e0 : 0x8a8a94;
  const ruedas = [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([a, b]) => { const r = malla(junta(cil(F.rr, F.rr, .26, 0x111111, 0, 0, 0, 16), cil(F.rr * .6, F.rr * .6, .27, llanta, 0, 0, 0, 12)).rotateZ(Math.PI / 2)); r.position.set(a * (W / 2 - .05), F.rr, b * L * (F.furgo ? .33 : .31)); r.rotation.order = 'YXZ'; r.userData.delante = b > 0; g.add(r); return r; });
  const faros = [], traseras = [];
  for (const s of [1, -1]) { const f = new THREE.Mesh(new THREE.BoxGeometry(.38, .12, .05), neon(0xfff0d0, 2)); f.position.set(s * W * .33, yb + .08, L / 2 + .02); k.add(f); faros.push(f); const t = new THREE.Mesh(new THREE.BoxGeometry(.34, .1, .05), neon(0xff2020, 1.5)); t.position.set(s * W * .34, yb + .12, -L / 2 - .02); k.add(t); traseras.push(t); }
  let sirena = null; if (poli) { const y = arriba + ch + .15; sirena = [new THREE.Mesh(new THREE.BoxGeometry(.45, .14, .25), neon(0xff1a1a, 4)), new THREE.Mesh(new THREE.BoxGeometry(.45, .14, .25), neon(0x1a4aff, 4))]; sirena[0].position.set(-.25, y, cz * L / 4); sirena[1].position.set(.25, y, cz * L / 4); k.add(...sirena); }
  const sombra = new THREE.Mesh(new THREE.PlaneGeometry(W + .4, L + .3).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .35, depthWrite: false })); sombra.position.y = .02; g.add(sombra);
  return { g, k, ruedas, sirena, volante, asiento, faros, traseras, piloto: null, moto: false };
}

const MURO = 'muro';
/** Cápsula de a hasta b (brazos y piernas). */
function miembro(r, a, b, c) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), n = d.length(); return cap(r, Math.max(.01, n - r), c).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); }
/** Huella del coche: dos círculos (delante y detrás). */
const huella = (c) => { const F = FORMAS[c.tipo] || FORMAS[0]; c.cr = F.moto ? .42 : F.W / 2 - .02; c.cf = Math.max(.3, F.L / 2 - c.cr - .05); };
const libre = (x, z, rad, quien, coches) => { for (const [x0, x1, z0, z1] of MUROS) if (x > x0 - rad && x < x1 + rad && z > z0 - rad && z < z1 + rad) return false; for (const o of coches) if (o !== quien && Math.abs(o.x - x) < 6 && Math.abs(o.z - z) < 6) { const fx = Math.sin(o.r) * o.cf, fz = Math.cos(o.r) * o.cf; if (Math.hypot(o.x + fx - x, o.z + fz - z) < rad + o.cr || Math.hypot(o.x - fx - x, o.z - fz - z) < rad + o.cr) return false; } return true; };

export function crearCoches(escena, aparcados) {
  const L = [];
  const nuevo = (x, z, r, color, poli = false, tipo = 0) => { const m = modeloCoche(color, poli, tipo); escena.add(m.g); const c = { ...m, x, z, r, v: 0, vl: 0, giro: 0, poli, color, tipo, rueda: 0, dano: 0 }; huella(c); L.push(c); colocar(c); return c; };
  const colocar = (c) => {
    c.g.position.set(c.x, 0, c.z); c.g.rotation.y = c.r;
    for (const w of c.ruedas) { w.rotation.x = c.rueda; w.rotation.y = w.userData.delante ? c.giro * (c.moto ? .3 : .45) : 0; }
    if (c.volante) { if (c.moto) c.volante.rotation.y = c.giro * .3; else c.volante.rotation.z = c.giro * 1.6; }
    if (c.piloto) c.piloto.visible = !!c.ocupado;
    // la carrocería se inclina en las curvas, al derrapar y al frenar; las motos se tumban hacia dentro
    const ac = c.acc || 0, rapido = Math.min(1, Math.abs(c.v) / 14), dk = c.ladeo || 0;
    const zObj = c.moto ? -c.giro * rapido * .42 * Math.sign(c.v || 1) : -c.giro * rapido * .05 - (c.vl || 0) * .006 + dk;
    c.k.rotation.z += (zObj - c.k.rotation.z) * (c.moto ? .12 : .2); c.k.rotation.x += ((-ac * .004 + (c.cabeceo || 0)) - c.k.rotation.x) * .15;
  };
  const MOD = [[0, .66], [2, .12], [5, .1], [1, .06], [4, .06]];
  for (const a of aparcados) { let q = Math.random(), tipo = 0; for (const [t, p] of MOD) { if (q < p) { tipo = t; break; } q -= p; } const c = nuevo(a.x, a.z, a.r, azar(COLORES), false, tipo); c.max = MANEJO[tipo].max; }

  /* ---------- efectos: humo, fuego y marcas de frenada ---------- */
  const NH = 260, NF = 120, NM = 700, m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), qz = new THREE.Quaternion(), v3 = new THREE.Vector3(), e3 = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), col = new THREE.Color(), cero = new THREE.Matrix4().makeScale(0, 0, 0);
  // bocanada suave (degradado con grumos), vista siempre de frente
  const bocanada = textura(128, 128, (g, w) => { for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28, r = i ? 22 : 0, x = w / 2 + Math.cos(a) * r, y = w / 2 + Math.sin(a) * r, gr = g.createRadialGradient(x, y, 0, x, y, i ? 34 : 50); gr.addColorStop(0, `rgba(255,255,255,${i ? .5 : .85})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); } });
  const llama = textura(64, 64, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.35, 'rgba(255,255,255,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); });
  const matHumo = new THREE.MeshLambertMaterial({ map: bocanada, transparent: true, depthWrite: false });
  // transparencia por partícula: atributo «alfa»
  matHumo.onBeforeCompile = (sh) => { sh.vertexShader = 'attribute float alfa;\nvarying float vAlfa;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvAlfa = alfa;'); sh.fragmentShader = 'varying float vAlfa;\n' + sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a *= vAlfa;'); };
  const geoHumo = new THREE.PlaneGeometry(1, 1), alfa = new THREE.InstancedBufferAttribute(new Float32Array(NH), 1); geoHumo.setAttribute('alfa', alfa);
  const humo = new THREE.InstancedMesh(geoHumo, matHumo, NH);
  const fuego = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: llama, toneMapped: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), NF);
  const marcas = new THREE.InstancedMesh(new THREE.PlaneGeometry(.24, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x0c0c0e, transparent: true, opacity: .42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), NM);
  for (const [o, n] of [[humo, NH], [fuego, NF], [marcas, NM]]) { o.frustumCulled = false; o.castShadow = false; o.receiveShadow = false; for (let i = 0; i < n; i++) { o.setMatrixAt(i, cero); if (o !== marcas) o.setColorAt(i, col.setRGB(1, 1, 1)); } escena.add(o); }
  marcas.renderOrder = 1; fuego.renderOrder = 3; humo.renderOrder = 2;
  const PH = Array.from({ length: NH }, () => ({ t: 0, vida: 0 })), PF = Array.from({ length: NF }, () => ({ t: 0, vida: 0 })); let ih = 0, iff = 0, im = 0;
  const echaHumo = (x, y, z, gris, grande = 1, vida = 2, sube = 1.2) => { const p = PH[ih]; ih = (ih + 1) % NH; Object.assign(p, { x, y, z, vx: (Math.random() - .5) * .6 + .35, vy: sube * (.7 + Math.random() * .6), vz: (Math.random() - .5) * .6, t: 0, vida: vida * (.8 + Math.random() * .4), s0: .7 * grande, s1: 2.6 * grande, g: gris * (.9 + Math.random() * .2), a: Math.random() * 6.28, va: (Math.random() - .5) * 1.2 }); };
  const echaFuego = (x, y, z) => { const p = PF[iff]; iff = (iff + 1) % NF; Object.assign(p, { x: x + (Math.random() - .5) * .7, y, z: z + (Math.random() - .5) * .7, vx: (Math.random() - .5) * .4, vy: 2.2 + Math.random() * 1.6, vz: (Math.random() - .5) * .4, t: 0, vida: .35 + Math.random() * .3, s: 1.1 + Math.random() * .8, a: Math.random() * 6.28 }); };
  /** Marca de neumático de (x0,z0) a (x1,z1). */
  const marca = (x0, z0, x1, z1) => { const d = Math.hypot(x1 - x0, z1 - z0); if (d < .05 || d > 3) return; q4.setFromAxisAngle(e3.set(0, 1, 0), Math.atan2(x1 - x0, z1 - z0)); m4.compose(v3.set((x0 + x1) / 2, .035, (z0 + z1) / 2), q4, e3.set(1, 1, d + .04)); marcas.setMatrixAt(im, m4); im = (im + 1) % NM; marcas.instanceMatrix.needsUpdate = true; };
  /** Dónde sale el humo del motor (en el mundo). */
  const capo = (c) => { const F = FORMAS[c.tipo] || FORMAS[0], d = F.moto ? 0 : F.L / 2 - .75, y = F.moto ? .7 : F.y + F.h / 2 + .1; return [c.x + Math.sin(c.r) * d, y, c.z + Math.cos(c.r) * d]; };
  const api = { reventar: null };
  function reventar(c) { const q = api.reventar || window.pe?.armas?.quemar; if (q) q(c); else c.quemado = true; }
  let ultimo = 0;
  /** La llama fija que pone armas.quemar se esconde: el fuego de partículas la sustituye. */
  function tapaCono(c) { for (let i = escena.children.length - 1, n = 0; i >= 0 && n < 40; i--, n++) { const o = escena.children[i]; if (o.isMesh && o.geometry?.type === 'ConeGeometry' && Math.hypot(o.position.x - c.x, o.position.z - c.z) < 1.5) o.visible = false; } }
  /** Un paso de los efectos (humo, fuego, coches que arden y empujones). Va solo al pintar cada cuadro. */
  function efectos(dt) {
    const J = window.pe?.J;
    for (const c of L) {
      // empujón de otro coche: se desliza y gira un poco
      if (c.ex || c.ez) { const nx = c.x + c.ex * dt, nz = c.z + c.ez * dt; const h = choca(c, nx, nz, c.r + (c.giroE || 0) * dt); if (h === null || h === c.empujon) { c.x = nx; c.z = nz; c.r += (c.giroE || 0) * dt; colocar(c); } else { c.ex *= -.2; c.ez *= -.2; } const k = Math.exp(-dt * 3.2); c.ex *= k; c.ez *= k; c.giroE = (c.giroE || 0) * k; if (Math.hypot(c.ex, c.ez) < .15) { c.ex = c.ez = 0; c.giroE = 0; } }
      const d = c.dano || 0;
      if (c.quemado) {
        // al explotar: bola de fuego, y luego arde un rato y echa humo negro
        if (!c.explotado) { c.explotado = 1; c.ardeT = 14; const [x, y, z] = capo(c); for (let i = 0; i < 40; i++) { echaFuego(c.x + (Math.random() - .5) * 2.4, .6 + Math.random() * 1.4, c.z + (Math.random() - .5) * 2.4); PF[(iff + NF - 1) % NF].s *= 1.8; PF[(iff + NF - 1) % NF].vida *= 1.6; } for (let i = 0; i < 14; i++) echaHumo(x + (Math.random() - .5) * 2, y + Math.random(), z + (Math.random() - .5) * 2, .12, 1.8, 2.6, 2.2); tapaCono(c); }
        c.ardeT -= dt; const [x, y, z] = capo(c), arde = c.ardeT > 0;
        c.eh = (c.eh || 0) + dt * (arde ? 10 : 3); while (c.eh > 1) { c.eh--; echaHumo(x, y + (arde ? .8 : 0), z, .07, arde ? 1.5 : 1.1, 3.2, 1.6); }
        if (arde) { c.ef = (c.ef || 0) + dt * 34; while (c.ef > 1) { c.ef--; echaFuego(x, y - .1, z); } }
        continue; }
      if (d < HUMO) continue;
      const [x, y, z] = capo(c), ardiendo = d >= FUEGO;
      c.eh = (c.eh || 0) + dt * (ardiendo ? 9 : 2 + (d - HUMO) / 12); while (c.eh > 1) { c.eh--; echaHumo(x, y + (ardiendo ? .6 : 0), z, ardiendo ? .08 : Math.max(.25, .7 - (d - HUMO) / 120), ardiendo ? 1.4 : .8, ardiendo ? 2.8 : 1.8); }
      if (!ardiendo) continue;
      c.ef = (c.ef || 0) + dt * 30; while (c.ef > 1) { c.ef--; echaFuego(x, y - .05, z); }
      if (c.objetivo || c.poli) continue; // esos los gobiernan la historia y la policía
      if (!c.ardeAviso) { c.ardeAviso = 1; if (J && J.coche === c) aviso('<b>¡El coche está ardiendo!</b> Bájate ya (F)', 3, 'mal'); }
      c.dano = d + dt * 14; if (c.dano >= (c.ocupado ? 220 : 160)) reventar(c);
    }
    for (const p of PH) if (p.t < p.vida) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vy *= 1 - dt * .4; p.a += p.va * dt; }
    for (const p of PF) if (p.t < p.vida) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }
  }
  /** Coloca las partículas mirando a la cámara. */
  function pintaParticulas(cam) {
    for (let i = 0; i < NH; i++) { const p = PH[i]; if (!(p.t < p.vida)) { if (p.vida) { humo.setMatrixAt(i, cero); alfa.array[i] = 0; p.vida = 0; } continue; }
      const f = p.t / p.vida, s = p.s0 + (p.s1 - p.s0) * Math.sqrt(f); q4.copy(cam.quaternion).multiply(qz.setFromAxisAngle(Z, p.a)); m4.compose(v3.set(p.x, p.y, p.z), q4, e3.set(s, s, s)); humo.setMatrixAt(i, m4);
      alfa.array[i] = Math.min(1, f * 6) * (1 - f) * (p.g < .3 ? 1.6 : .75); humo.setColorAt(i, col.setRGB(p.g, p.g, p.g * 1.03)); }
    for (let i = 0; i < NF; i++) { const p = PF[i]; if (!(p.t < p.vida)) { if (p.vida) { fuego.setMatrixAt(i, cero); p.vida = 0; } continue; }
      const f = p.t / p.vida, s = p.s * (1 - f * .7); q4.copy(cam.quaternion).multiply(qz.setFromAxisAngle(Z, p.a)); m4.compose(v3.set(p.x, p.y, p.z), q4, e3.set(s * .8, s * 1.25, s)); fuego.setMatrixAt(i, m4); const k = 1 - f; fuego.setColorAt(i, col.setRGB(2.4 * k, (1.3 - f * .9) * k, .25 * k * k)); }
    humo.instanceMatrix.needsUpdate = true; humo.instanceColor.needsUpdate = true; alfa.needsUpdate = true; fuego.instanceMatrix.needsUpdate = true; fuego.instanceColor.needsUpdate = true;
  }
  // se mueve con el tiempo real al pintar (no hace falta llamarlo desde el bucle del juego)
  humo.onBeforeRender = (ren, esc, cam) => { const ahora = performance.now(); if (!ultimo) ultimo = ahora; const dt = Math.min(.1, (ahora - ultimo) / 1000); if (dt >= .004) { ultimo = ahora; efectos(dt); } pintaParticulas(cam); };

  /* ---------- golpes y abolladuras ---------- */
  /** Hunde la carrocería alrededor del punto (lx, lz) en coordenadas del coche. */
  function abollar(c, lx, lz, fuerza) {
    if (c.moto || c.quemado) return; const cuerpo = c.k.children[0], pos = cuerpo.geometry.attributes.position, a = pos.array;
    if (!cuerpo.userData.orig) cuerpo.userData.orig = a.slice();
    const o = cuerpo.userData.orig, R = 1 + Math.min(.8, fuerza * .015), hunde = Math.min(.24, fuerza * .008), n = Math.hypot(lx, lz) || 1, ux = -lx / n, uz = -lz / n;
    for (let i = 0; i < a.length; i += 3) { const d = Math.hypot(a[i] - lx, a[i + 2] - lz); if (d > R) continue; const h = Math.sin(o[i] * 12.99 + o[i + 1] * 78.23 + o[i + 2] * 37.72) * 43758.5, f = (1 - d / R) ** 1.5 * hunde * (.55 + (h - Math.floor(h)) * .9);
      a[i] += ux * f; a[i + 2] += uz * f; a[i + 1] -= f * .45; const dx = a[i] - o[i], dy = a[i + 1] - o[i + 1], dz = a[i + 2] - o[i + 2], m = Math.hypot(dx, dy, dz);
      if (m > .45) { const k = .45 / m; a[i] = o[i] + dx * k; a[i + 1] = o[i + 1] + dy * k; a[i + 2] = o[i + 2] + dz * k; } }
    pos.needsUpdate = true; cuerpo.geometry.computeVertexNormals();
    // el chasis se queda algo torcido y los faros se rompen
    c.ladeo = Math.max(-.035, Math.min(.035, (c.ladeo || 0) + Math.sign(lx || Math.random() - .5) * fuerza * .0007)); c.cabeceo = Math.max(-.025, Math.min(.025, (c.cabeceo || 0) + Math.sign(lz) * fuerza * .0004));
    if (fuerza > 14) { const L2 = lz > 0 ? c.faros : c.traseras; const f = L2 && L2[L2.length > 1 && lx < 0 ? 1 : 0]; if (f) f.visible = false; }
  }
  /** Daño por un golpe de velocidad imp (m/s), en el punto del coche hacia (ux, uz) del mundo. */
  function golpear(c, imp, ux, uz, delJugador) {
    if (imp < 4.5 || c.quemado) return; const M = MANEJO[c.tipo] || MANEJO[0], F = FORMAS[c.tipo] || FORMAS[0], d = (imp - 4.5) * 2.4 * M.fragil;
    if (c.objetivo && !delJugador) return;
    c.dano = c.poli && (c.dano || 0) < 110 ? Math.min(110, (c.dano || 0) + d) : (c.dano || 0) + d;
    // dirección del golpe en coordenadas del coche, llevada hasta el borde de la carrocería
    const s = Math.sin(c.r), co = Math.cos(c.r), lx = ux * co - uz * s, lz = ux * s + uz * co, t = Math.min(F.W / 2 / (Math.abs(lx) || 1e-6), F.L / 2 / (Math.abs(lz) || 1e-6));
    abollar(c, lx * t, lz * t, d);
  }
  /** Con qué choca el coche si estuviera en (x, z) mirando a r: null, MURO o el otro coche. */
  function choca(c, x, z, r) {
    const fx = Math.sin(r) * c.cf, fz = Math.cos(r) * c.cf, rad = c.cr;
    for (const [px, pz] of [[x + fx, z + fz], [x - fx, z - fz]]) for (const [x0, x1, z0, z1] of MUROS) if (px > x0 - rad && px < x1 + rad && pz > z0 - rad && pz < z1 + rad) return MURO;
    for (const o of L) { if (o === c || Math.abs(o.x - x) > 7 || Math.abs(o.z - z) > 7) continue; const ox = Math.sin(o.r) * o.cf, oz = Math.cos(o.r) * o.cf;
      for (const [px, pz] of [[x + fx, z + fz], [x - fx, z - fz]]) if (Math.hypot(o.x + ox - px, o.z + oz - pz) < rad + o.cr - .04 || Math.hypot(o.x - ox - px, o.z - oz - pz) < rad + o.cr - .04) return o; }
    return null;
  }

  /** Mueve un coche: acel (-1 a 1), gira (-1 a 1), freno = freno de mano (derrapa). Devuelve la fuerza del golpe si choca. */
  function mover(c, dt, acel, gira, freno = false) {
    if (!dt) return 0;
    const M = MANEJO[c.tipo] || MANEJO[0], max = c.max || (c.poli ? 25 : M.max), v0 = c.v; let v = c.v, vl = c.vl || 0;
    if (c.quemado) { acel = 0; gira = 0; freno = true; }
    // motor, freno y marcha atrás
    if ((acel > 0 && v < -.5) || (acel < 0 && v > .5)) v += acel * M.frena * dt;
    else if (acel > 0) v += acel * M.acc * Math.max(.12, 1 - (Math.max(0, v) / max) ** 2) * dt;
    else if (acel < 0) v += acel * M.acc * .55 * dt;
    // sin gas, el coche sigue rodando (inercia) y se para poco a poco
    v -= v * dt * (acel ? .06 : .1); if (!acel) v -= Math.sign(v) * Math.min(Math.abs(v), dt * .5);
    const derrapa = freno && Math.abs(v) > 4;
    if (freno) v -= Math.sign(v) * Math.min(Math.abs(v), dt * (derrapa ? (c.moto ? 9 : 3.5) : 14));
    if (v > max) v += (max - v) * Math.min(1, dt * 2); v = Math.max(-9, v);
    // dirección: menos giro a tope de velocidad; con el freno de mano la trasera se suelta
    c.giro += (gira - c.giro) * Math.min(1, dt * (c.moto ? 7 : 6));
    const fv = Math.max(-1, Math.min(1, v / 4)) * (1 - .42 * Math.min(1, Math.abs(v) / max)), r0 = c.r;
    const dth = c.giro * M.giro * fv * (derrapa ? (c.moto ? .9 : 1.2) : 1) * dt; c.r += dth;
    // la velocidad no gira con el coche: lo que no agarran las ruedas es deslizamiento lateral
    const cs = Math.cos(dth), sn = Math.sin(dth); [v, vl] = [v * cs + vl * sn, -v * sn + vl * cs];
    const agT = derrapa ? M.agarre * M.suelta : M.agarre; c.ag = c.ag == null ? agT : c.ag + (agT - c.ag) * Math.min(1, dt * (derrapa ? 9 : 1.5));
    const queda = Math.exp(-c.ag * dt), vl0 = vl; vl *= queda; v = (v < 0 ? -1 : 1) * Math.sqrt(v * v + (vl0 * vl0 - vl * vl) * (derrapa ? .3 : .55)); // parte del deslizamiento se convierte en avance (sin ganar velocidad)
    // mover y chocar
    const s = Math.sin(c.r), co = Math.cos(c.r); let wx = s * v + co * vl, wz = co * v - s * vl, golpe = 0;
    const atrapado = choca(c, c.x, c.z, r0) !== null;
    if (!atrapado && choca(c, c.x, c.z, c.r) === MURO) { c.r = r0; } // no se mete de lado en la pared al girar
    const nx = c.x + wx * dt, nz = c.z + wz * dt, h = atrapado ? null : choca(c, nx, nz, c.r);
    if (!h) { c.x = nx; c.z = nz; }
    else if (h === MURO) {
      // se desliza a lo largo de la pared; el golpe es la velocidad contra ella
      let imp, ux = 0, uz = 0;
      if (!choca(c, nx, c.z, c.r)) { c.x = nx; imp = Math.abs(wz); uz = Math.sign(wz); wz *= -.15; wx *= .93; }
      else if (!choca(c, c.x, nz, c.r)) { c.z = nz; imp = Math.abs(wx); ux = Math.sign(wx); wx *= -.15; wz *= .93; }
      else { imp = Math.hypot(wx, wz); ux = wx / (imp || 1); uz = wz / (imp || 1); wx *= -.25; wz *= -.25; }
      v = s * wx + co * wz; vl = co * wx - s * wz; golpe = imp; if (imp > 2) golpear(c, imp, ux, uz);
    } else {
      // contra otro coche: lo empuja según lo que pesa cada uno
      const o = h, Mo = MANEJO[o.tipo] || MANEJO[0], dx = o.x - c.x, dz = o.z - c.z, dn = Math.hypot(dx, dz) || 1, ux = dx / dn, uz = dz / dn;
      const os = Math.sin(o.r), oc = Math.cos(o.r), ovx = os * o.v + oc * (o.vl || 0) + (o.ex || 0), ovz = oc * o.v - os * (o.vl || 0) + (o.ez || 0), cierre = (wx - ovx) * ux + (wz - ovz) * uz;
      if (cierre > 0) {
        const mc = M.peso, mo = Mo.peso * (o.ocupado && o !== c ? 1.3 : 1), parte = mo / (mc + mo);
        wx -= ux * cierre * (parte * 1.25); wz -= uz * cierre * (parte * 1.25);
        o.empujon = c; o.ex = (o.ex || 0) + ux * cierre * (1 - parte) * 1.1; o.ez = (o.ez || 0) + uz * cierre * (1 - parte) * 1.1; o.giroE = (o.giroE || 0) + ((ux * oc - uz * os) > 0 ? 1 : -1) * cierre * .08 * (1 - parte);
        golpe = cierre; const mio = !!c.ocupado && !c.poli && !c.objetivo; golpear(c, cierre * (.5 + parte * .5), ux, uz); golpear(o, cierre * (1.2 - parte * .5), -ux, -uz, mio);
      }
      v = s * wx + co * wz; vl = co * wx - s * wz;
    }
    c.v = v; c.vl = vl; c.acc = (c.v - v0) / dt; c.rueda += c.v * dt / ((FORMAS[c.tipo] || FORMAS[0]).rr);
    // humo de ruedas y marcas al derrapar o al frenar fuerte
    const patina = Math.abs(vl) > 3.2 || (derrapa && Math.abs(v) > 7) || (acel * v < 0 && Math.abs(v) > 11);
    c.patina = patina && !c.moto;
    if (c.patina) { const F = FORMAS[c.tipo] || FORMAS[0], atras = -F.L * .31, lado = F.W / 2 - .12, P2 = [1, -1].map((k2) => [c.x + s * atras + co * lado * k2, c.z + co * atras - s * lado * k2]);
      if (c.huellas) for (let i = 0; i < 2; i++) marca(c.huellas[i][0], c.huellas[i][1], P2[i][0], P2[i][1]);
      if (!c.huellas || Math.hypot(P2[0][0] - c.huellas[0][0], P2[0][1] - c.huellas[0][1]) > .35) c.huellas = P2;
      c.eh2 = (c.eh2 || 0) + dt * Math.min(14, Math.abs(vl) * 1.6 + 4); while (c.eh2 > 1) { c.eh2--; const p = P2[Math.random() < .5 ? 0 : 1]; echaHumo(p[0], .3, p[1], .86, .75, 1.1, .5); } }
    else c.huellas = null;
    colocar(c); return golpe;
  }
  /** Siguiente punto por las calles para llegar a (tx, tz): por la calle en la que estás hasta el cruce que más acerca. */
  function rumbo(c, tx, tz) {
    const onH = HZ.find((z) => Math.abs(c.z - z) < 5), onV = VX.find((x) => Math.abs(c.x - x) < 5 && Math.abs(c.z) < 84);
    if (Math.hypot(tx - c.x, tz - c.z) < 16 || (onH === undefined && onV === undefined)) return [tx, tz];
    const tH = HZ.find((z) => Math.abs(tz - z) < 9), tV = VX.find((x) => Math.abs(tx - x) < 9);
    if ((onH !== undefined && tH === onH) || (onV !== undefined && tV === onV)) return [tx, tz];
    const cand = []; if (onH !== undefined) for (const x of VX) cand.push([x, onH]); if (onV !== undefined) for (const z of HZ) cand.push([onV, z]);
    let best = null, bd = 1e9; for (const [ix, iz] of cand) { const d1 = Math.hypot(ix - c.x, iz - c.z); if (d1 < 4) continue; const v = d1 + Math.abs(tx - ix) + Math.abs(tz - iz); if (v < bd) { bd = v; best = [ix, iz]; } }
    return best || [tx, tz]; }
  /** Coche de policía que va hacia un punto. */
  function perseguir(c, dt, tx0, tz0, t) {
    const d = Math.hypot(tx0 - c.x, tz0 - c.z), [tx, tz] = rumbo(c, tx0, tz0), dx = tx - c.x, dz = tz - c.z, quiere = Math.atan2(dx, dz); let dif = quiere - c.r; dif = ((dif + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    const atras = c.atascado > 0; if (atras) c.atascado -= dt; const curva = Math.abs(dif) > .8 && c.v > 9;
    const golpe = mover(c, dt, atras ? -1 : curva ? -.3 : d > 7 ? 1 : d > 3.5 ? .3 : -.4, atras ? -Math.sign(dif) : Math.max(-1, Math.min(1, dif * 2)), d < 4);
    if (golpe > 3 || (Math.abs(c.v) < .5 && d > 6 && !atras && (c.quieto = (c.quieto || 0) + dt) > 1)) { c.atascado = .9; c.quieto = 0; }
    const on = Math.floor(t * 6) % 2; if (c.sirena) { c.sirena[0].visible = on; c.sirena[1].visible = !on; }
  }
  function quitar(c) { escena.remove(c.g); const i = L.indexOf(c); if (i >= 0) L.splice(i, 1); }
  /** El coche libre más cercano a (x, z), a menos de d metros. */
  const cerca = (x, z, d = 3.4) => { let m = null, md = d; for (const c of L) { const k = Math.hypot(c.x - x, c.z - z); if (k < md && !c.ocupado) { md = k; m = c; } } return m; };
  /** Saca un punto de dentro de paredes y coches (para gente a pie). */
  function empuja(x, z, r) { for (const [x0, x1, z0, z1] of MUROS) if (x > x0 - r && x < x1 + r && z > z0 - r && z < z1 + r) { const a = x - (x0 - r), b = x1 + r - x, c = z - (z0 - r), d = z1 + r - z, m = Math.min(a, b, c, d); if (m === a) x = x0 - r; else if (m === b) x = x1 + r; else if (m === c) z = z0 - r; else z = z1 + r; } return { x, z }; }
  /** Pinta el coche de otro color (y lo deja como nuevo de chapa, salvo si está quemado). */
  function repintar(c, colr) { escena.remove(c.g); const m = modeloCoche(colr, c.poli, c.tipo); Object.assign(c, m); c.color = colr; c.ladeo = 0; c.cabeceo = 0; escena.add(c.g); colocar(c); }
  /** Lo deja como recién salido del taller. */
  function reparar(c) { c.dano = 0; c.ardeAviso = 0; if (!c.quemado) repintar(c, c.color); }
  return Object.assign(api, { L, MANEJO, nuevo, mover, empuja, repintar, reparar, perseguir, rumbo, quitar, cerca, libre: (x, z, r) => libre(x, z, r, null, L) });
}
