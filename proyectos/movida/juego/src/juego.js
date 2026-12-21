// LA MOVIDA: compra barato en el rastro, arréglalo, revéndelo por el móvil y gástatelo de noche en NOVA y en el Gran Casino. Con amigos.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { $, euros } from './base.js';
import { P, guardar, aviso, cobrar, nivel, NIVELES, horaTxt, entreHoras } from './estado.js';
import { crearCiudad, MUROS } from './ciudad.js';
import { crearInteriores } from './interiores.js';
import { crearPersona, aspecto, PIELES, PELOS, ROPAS, PANT } from './gente.js';
import { reponer, RASTRO, regatear, taller, compradores, empenos } from './mercado.js';
import { nombre, icono, estadoTxt } from './objetos.js';
import { UI, cerrar } from './ui.js';
import { tragaperras, ruleta, blackjack } from './casino.js';
import { barra, bailar, vip, portero, boutique, kiosco, fama } from './noche.js';
import { movil } from './movil.js';
import { METAS } from './metas.js';
import { crearRed } from './red.js';
import { iniciarAudio, musicaVol, sonido, BPM } from './audio.js';
import { crearCoches } from './coches.js';
import { crearCrimen, carreras } from './ilegal.js';
import { letrero, neon } from './base.js';
import { crearMapa, CALLES, LUGARES } from './mapa.js';
import { crearNegocio } from './negocio.js';
import { crearMinimapa } from './minimapa.js';
import { CRUCES } from './ciudad.js';
import { crearArmas, postura, arma as armaDe, modeloArma } from './armas.js';
import { vistaArma, puno } from './vista.js';
import { crearCabina } from './cabina.js';
import { crearTiendas, TIENDAS } from './tiendas.js';
import { crearHistoria } from './historia.js';

/* ---------- motor ---------- */
const lienzo = $('lienzo'), ren = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, powerPreference: 'high-performance' });
ren.setPixelRatio(Math.min(devicePixelRatio, 1.5)); ren.setSize(innerWidth, innerHeight); ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFSoftShadowMap; ren.toneMapping = THREE.ACESFilmicToneMapping; ren.toneMappingExposure = 1.05;
const escena = new THREE.Scene(), cam = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, .05, 400); cam.rotation.order = 'YXZ';
const comp = new EffectComposer(ren); comp.addPass(new RenderPass(escena, cam)); const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), .6, .3, .85); comp.addPass(bloom); comp.addPass(new OutputPass());
addEventListener('resize', () => { cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); ren.setSize(innerWidth, innerHeight); comp.setSize(innerWidth, innerHeight); });
const hemi = new THREE.HemisphereLight(0xcfe2ff, 0x5a4a3a, 1.3); escena.add(hemi);
const sol = new THREE.DirectionalLight(0xfff0d8, 2.6); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); Object.assign(sol.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 160 }); sol.shadow.bias = -.0004; sol.shadow.normalBias = .03; escena.add(sol, sol.target);
escena.fog = new THREE.Fog(0x8ec4ee, 50, 190); escena.background = new THREE.Color(0x8ec4ee);
const CIELO_DIA = new THREE.Color(0x8ec4ee), CIELO_TARDE = new THREE.Color(0xe8906a), CIELO_NOCHE = new THREE.Color(0x070a1c);

const ciudad = crearCiudad(escena), interiores = crearInteriores(escena), { R } = interiores;
let armas = null;
const tiendas = crearTiendas(escena, R, ciudad.G, { armas: { dar: (...a) => armas.dar(...a), rehacer: () => armas.rehacer() }, kiosco: () => kiosco(), boutique: (f) => boutique(f), rehacer: () => rehacerPersona() });
const ZONAS = Object.keys(R);
reponer(ciudad.PUESTOS, escena);
const mapa = crearMapa(escena, ciudad.G);
const coches = crearCoches(escena, [...ciudad.APARCADOS, ...mapa.aparcados]);
{ const l = letrero('CARRERAS', '#3ad8ff', { alto: .7 }); l.position.set(192, 3.4, 288.2); R.casino.G.add(l); }

/* ---------- jugador ---------- */
if (!P.aspecto) P.aspecto = aspecto();
const J = { x: P.x, z: P.z, y: 0, yaw: P.mirada ?? 0, pitch: 0, v: 0, f: 0, tercera: false, baile: 0, coche: null };
if (P.zona === 'piso' && Math.abs(J.yaw - Math.PI) < .01) J.yaw = 0;
let yo = crearPersona(P.aspecto); escena.add(yo.g);
const rehacerPersona = () => { escena.remove(yo.g); yo = crearPersona(P.aspecto); escena.add(yo.g); armas?.rehacer(); guardar(); };
const teclas = {}; let jugando = false, red = null, cambiando = false;

/** Altura del suelo: aceras y plaza un poco más altas, tarima de la zona VIP. */
function suelo(x, z) {
  if (P.zona === 'calle') { if (x < -100) return .15; if (Math.abs(z) > 4 && Math.abs(z) < 7.6) return CRUCES.some((c) => Math.abs(x - c) < 4) ? 0 : .15; for (const [x0, x1, z0, z1] of mapa.ACERA) if (x > x0 && x < x1 && z > z0 && z < z1) return .15; return 0; }
  if (P.zona === 'disco') { const v = R.disco.vip; if (x > v.x0 && x < v.x1 && z > v.z0 && z < v.z1) return .5; }
  return 0;
}
/** Empuja fuera de las paredes y muebles. */
function choques() {
  const r = .3, L = MUROS.slice(); if (P.zona === 'disco' && P.vipHoy !== P.dia) { const v = R.disco.vip; L.push([v.x0, v.x1 + .2, v.z0, v.z1 + .2]); }
  for (const [x0, x1, z0, z1] of L) { if (J.x > x0 - r && J.x < x1 + r && J.z > z0 - r && J.z < z1 + r) {
    const dx1 = J.x - (x0 - r), dx2 = x1 + r - J.x, dz1 = J.z - (z0 - r), dz2 = z1 + r - J.z, m = Math.min(dx1, dx2, dz1, dz2);
    if (m === dx1) J.x = x0 - r; else if (m === dx2) J.x = x1 + r; else if (m === dz1) J.z = z0 - r; else J.z = z1 + r; } }
  if (P.zona === 'calle') for (const c of coches.L) for (const k of [-1.2, 0, 1.2]) { const cx = c.x + Math.sin(c.r) * k, cz = c.z + Math.cos(c.r) * k, dx = J.x - cx, dz = J.z - cz, d = Math.hypot(dx, dz); if (d < 1.25 && d > 0) { J.x = cx + dx / d * 1.25; J.z = cz + dz / d * 1.25; } }
}

/* ---------- puertas ---------- */
const PUERTAS = { piso: { x: -60, z: -5.2, yaw: Math.PI }, disco: { x: -22, z: 5.4, yaw: 0 }, casino: { x: 42, z: 5.4, yaw: 0 } };
const ENTRADAS = { piso: { x: 0, z: 302.4 }, disco: { x: 100, z: 309.2 }, casino: { x: 200, z: 310.2 } };
for (const [k, T] of Object.entries(TIENDAS)) { PUERTAS[k] = T.calle; ENTRADAS[k] = { x: T.cx, z: T.cz + 3 }; }
function ir(zona, x, z, yaw, alLlegar) {
  if (cambiando) return; cambiando = true; $('velo').classList.add('ver'); sonido('puerta');
  setTimeout(() => { P.zona = zona; J.x = x; J.z = z; J.yaw = yaw; J.pitch = 0; for (const k of ZONAS) R[k].G.visible = zona === k; ciudad.G.visible = zona === 'calle'; alLlegar?.(); setTimeout(() => { $('velo').classList.remove('ver'); cambiando = false; }, 120); }, 320);
}
const entrar = (k, alLlegar) => ir(k, ENTRADAS[k].x, ENTRADAS[k].z, 0, alLlegar);
const salir = (k) => ir('calle', PUERTAS[k].x, PUERTAS[k].z, PUERTAS[k].yaw);
const novaAbierta = () => entreHoras(23, 6);
for (const k of ZONAS) R[k].G.visible = P.zona === k; ciudad.G.visible = P.zona === 'calle';

/** Un punto de carretera a una distancia entre a y b de (x, z). */
function carretera(x, z, a, b) { const c = CALLES[Math.random() * CALLES.length | 0], px = c.x0 + Math.random() * (c.x1 - c.x0), pz = c.z0 + Math.random() * (c.z1 - c.z0), d = Math.hypot(px - x, pz - z); return d >= a && d <= b ? { x: px, z: pz } : null; }
const crimen = crearCrimen({ escena, ciudad, coches, J, ir, carretera, alDetenido: () => { historia?.fallar('Te han detenido'); armas?.quitarEnemigos(); if (J.coche) bajar(); ir('piso', 0, 299.5, 0, () => { pasaTiempo(360); }); } });
function subir(c) { if (!c) return; J.camCoche = J.tercera ? 'fuera' : 'dentro'; if (!crimen.polis.includes(c) && !c.propio) crimen.robarCoche(c); else if (crimen.polis.includes(c)) { crimen.polis.splice(crimen.polis.indexOf(c), 1); crimen.subir(2, 'Has robado un coche de policía'); } J.coche = c; c.ocupado = true; sonido('puerta'); }
function bajar() { const c = J.coche; if (!c) return; const rx = Math.cos(c.r), rz = -Math.sin(c.r); let x = c.x + rx * 1.8, z = c.z + rz * 1.8; if (!coches.libre(x, z, .35)) { x = c.x - rx * 1.8; z = c.z - rz * 1.8; } J.x = x; J.z = z; c.ocupado = false; c.v = 0; J.coche = null; }
const negocio = crearNegocio({ escena, coches, J, LUGARES });
armas = crearArmas({ escena, cam, J, yo: () => yo, ciudad, coches, crimen, alHerido: () => ko() });
let historia = null;
/* ---------- primera persona: tus manos y el arma delante de la cámara ---------- */
escena.add(cam); const VM = new THREE.Group(); cam.add(VM); let vmId = null, vmArma = null, vmMano = null, vmIzq = null, vmPos = null;
const cabina = crearCabina();
const matVM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, metalness: .1 });
function rehacerVM() { VM.clear(); vmId = P.arma + JSON.stringify(P.aspecto?.piel) + (P.aspecto?.ropa); const piel = P.aspecto?.piel ?? 0xe0ac86, manga = P.aspecto?.ropa ?? 0x333333;
  const luz = new THREE.PointLight(0xfff2e0, .35, 1.2, 2); luz.position.set(.1, .25, .1); VM.add(luz);
  vmArma = vmMano = vmIzq = null; vmPos = null;
  if (P.arma === 'punos' || !vistaArma(P.arma)) { vmMano = puno(piel, manga, 1); vmIzq = puno(piel, manga, -1); VM.add(vmMano, vmIzq); }
  else { const v = vistaArma(P.arma, piel, manga); vmArma = v.g; vmPos = v.pos; VM.add(vmArma); } }
function animarVM(dt) {
  const ver = jugando && !J.tercera && !J.coche && P.zona !== undefined && !historia.camara?.(); VM.visible = ver; if (!ver) return; if (vmId !== P.arma + JSON.stringify(P.aspecto?.piel) + (P.aspecto?.ropa)) rehacerVM();
  const a = armaDe(P.arma), g = armas.golpe, bob = Math.sin(J.f) * .012 * J.v, bob2 = Math.abs(Math.cos(J.f)) * .01 * J.v, rec = armas.recarga > 0 ? Math.sin(Math.min(1, armas.recarga / 1.2) * Math.PI) : 0, k = g > 0 ? Math.sin((1 - g) * Math.PI) : 0;
  if (vmMano) { const alt = (armas.golpes || 0) % 2; // puños: se alterna la mano que golpea
    vmMano.position.set(.17 + bob, -.17 - bob2, -.36 - (alt ? 0 : k * .26)); vmMano.rotation.set(alt ? 0 : k * .25, 0, 0);
    vmIzq.position.set(-.17 + bob, -.18 - bob2, -.38 - (alt ? k * .26 : 0)); vmIzq.rotation.set(alt ? k * .25 : 0, 0, 0); return; }
  if (!vmArma) return; const [px, py, pz] = vmPos;
  if (a.cuerpo) { vmArma.position.set(px + bob - k * .12, py - bob2 + k * .05, pz - k * .12); vmArma.rotation.set(k * 1.2, k * .5, -.3 - k * .4); return; }
  vmArma.position.set(px + bob, py - bob2 - rec * .16, pz + g * .045); vmArma.rotation.set(g * .1 - rec * .7, 0, rec * .45); }
historia = crearHistoria({ escena, cam, J, coches, crimen, bajar: () => bajar(), persona: (A) => crearPersona({ ...aspecto(.9), ...A }), get armas() { return armas; }, get red() { return red; } });
addEventListener('enemigoMuerto', (e) => historia.baja(e.detail));
crimen.armas = armas;
window.enMision = () => !!historia.activa;
/** Te han dejado fuera de combate: al piso, sin parte del dinero, y falla la misión. */
function ko() {
  historia.fallar('Te han dejado K.O.'); armas.quitarEnemigos(); if (J.coche) bajar(); cerrar(); const pierde = Math.round(P.dinero * .1); P.dinero -= pierde; P.estrellas = 0;
  const d = $('detenido'); d.innerHTML = `<b>K.O.</b><span>Te despiertas en casa${pierde ? ` · te faltan ${euros(pierde)}` : ''}</span>`; d.classList.add('ver'); sonido('mal');
  crimen.olvidar();
  ir('piso', 0, 299.5, 0, () => { pasaTiempo(180); P.vida = 100; }); setTimeout(() => d.classList.remove('ver'), 3500);
}
const mini = crearMinimapa(); mini.ponIcono(-117, 0, '#ffb03a', 'R'); mini.ponIcono(-60, -7, '#ffffff', 'C'); mini.ponIcono(-22, 7, '#c04aff', 'N'); mini.ponIcono(42, 7, '#ffd23a', '$'); mini.ponIcono(22, -7, '#ff8ad8', 'B'); mini.ponIcono(-6, 7, '#5aff6a', '24'); mini.ponIcono(95.5, -5.4, '#ff3a3a', 'T'); mini.ponIcono(30, 50, '#ff4a4a', 'A'); mini.ponIcono(25, -54, '#ffd23a', 'L'); mini.ponIcono(-18.5, -54, '#ff5a3a', 'G'); mini.ponIcono(-30, -6.4, '#3ae8ff', 'E');
/* ---------- sitios con los que hacer algo (tecla E) ---------- */
const SITIOS = [
  { zona: 'calle', x: -60, z: -6.6, r: 1.9, txt: () => 'Entrar en tu piso', sub: () => 'Nº 12 · mesa de trabajo y cama', usar: () => entrar('piso') },
  { zona: 'calle', x: -30, z: -6.4, r: 2.8, txt: () => 'Empeños Lolo', sub: () => 'Vende al momento (a mitad de precio) o tasa si algo es falso', usar: () => empenos() },
  { zona: 'calle', x: -22, z: 6.5, r: 2.2, txt: () => (novaAbierta() ? 'Entrar en NOVA' : 'NOVA (cerrada)'), sub: () => (novaAbierta() ? 'Discoteca · hace falta estilo 3' : 'Abre de 23:00 a 06:00'), usar: () => portero(novaAbierta(), () => entrar('disco', () => { P.hechos.disco = 1; sonido('meta'); })) },
  { zona: 'calle', x: 42, z: 6.5, r: 3, txt: () => 'Entrar en el Gran Casino', sub: () => 'Tragaperras, ruleta y blackjack', usar: () => entrar('casino') },
  { zona: 'piso', x: 0, z: 303, r: 1.4, txt: () => 'Salir a la calle', usar: () => salir('piso') },
  { zona: 'piso', x: 3, z: 297.6, r: 1.7, txt: () => 'Mesa de trabajo', sub: () => 'Limpia y repara lo que compras', usar: () => taller() },
  { zona: 'piso', x: -3.2, z: 297.8, r: 1.9, txt: () => 'Dormir', sub: () => (esNoche() || P.energia < 60 ? 'Hasta las 10:00, con la energía a tope' : 'Aún no tienes sueño'), usar: () => dormir() },
  { zona: 'disco', x: 100, z: 310.5, r: 1.5, txt: () => 'Salir a la calle', usar: () => salir('disco') },
  { zona: 'disco', x: 109.6, z: 302, r: 2.6, txt: () => 'La barra', sub: () => 'Bebidas y rondas', usar: () => barra(red) },
  { zona: 'disco', x: 100, z: 301, r: 4.6, txt: () => 'Bailar', sub: () => 'Al ritmo: fama', usar: () => bailar() },
  { zona: 'disco', x: 95, z: 296.2, r: 1.8, txt: () => (P.vipHoy === P.dia ? 'Zona VIP' : 'Hablar con el portero del VIP'), sub: () => 'Fama 150 y estilo 12', usar: () => vip(() => { J.x = 91; J.z = 294.5; }) },
  { zona: 'casino', x: 200, z: 311.5, r: 1.6, txt: () => 'Salir a la calle', usar: () => salir('casino') },
  ...tiendas.sitios((k, dentro) => (dentro ? entrar(k) : salir(k))),
  ...R.casino.tragas.map((v) => ({ zona: 'casino', x: v.x, z: v.z, r: 1.2, txt: () => 'Tragaperras', sub: () => 'Desde 5 €', usar: () => tragaperras() })),
  { zona: 'casino', x: R.casino.ruleta.x, z: R.casino.ruleta.z, r: 2.2, txt: () => 'Ruleta', sub: () => 'Rojo o negro, par o impar...', usar: () => ruleta(R.casino.rueda) },
  { zona: 'casino', x: R.casino.bj.x, z: R.casino.bj.z, r: 2.2, txt: () => 'Blackjack', sub: () => 'Gana a la banca sin pasarte de 21', usar: () => blackjack() },
  { zona: 'casino', x: 192, z: 289.8, r: 2.4, txt: () => 'Carreras de caballos', sub: () => 'Apuesta a un caballo', usar: () => carreras() },
  { zona: 'casino', x: 208, z: 289.4, r: 2.2, txt: () => 'Caja', sub: () => `En el casino llevas ${P.casino >= 0 ? 'ganados' : 'perdidos'} ${euros(Math.abs(P.casino))}`, usar: () => aviso(P.casino >= 0 ? `Vas ganando <b>${euros(P.casino)}</b>. ¡Retírate a tiempo!` : `Llevas perdidos <b>${euros(-P.casino)}</b>. La banca siempre gana...`, 3) },
];
const rastroAbierto = () => entreHoras(8, 21);
/* ---------- puertas que se ven: marco de luz, puerta iluminada, felpudo y letrero «ENTRAR» ---------- */
const PUERTAS_CALLE = [[-60, -6.6, 'Tu piso', 0xffd9a0, 0, 1], [-66, -6.4, 'Garaje', 0x7ab4ff, 0, 1], [-22, 6.5, 'NOVA', 0xc04aff, 0, -1], [42, 6.5, 'Casino', 0xffd23a, 0, -1], [14.1, 12, 'Armería', 0xff5a3a, -1, 0], [-2, 6.4, '24 horas', 0x3ae89a, 0, -1], [25.8, -6.4, 'Boutique', 0xff6ad8, 0, 1]];
const marcas = (() => { const G = new THREE.Group(); ciudad.G.add(G); const L = [];
  // la fachada: se avanza desde la puerta hacia dentro hasta dar con un edificio (un muro con fondo de verdad, no un mostrador)
  const cara = (x, z, nx, nz) => { for (let q = 0; q < 6; q += .05) { const px = x - nx * q, pz = z - nz * q; const m = MUROS.find(([x0, x1, z0, z1]) => px >= x0 && px <= x1 && pz >= z0 && pz <= z1 && (nx ? x1 - x0 : z1 - z0) > 2.5 && (x1 - x0 < 80 || z1 - z0 < 80)); if (m) return { px: px + nx * .02, pz: pz + nz * .02, n: [nx, nz] }; } return null; };
  for (const [x, z, nombre, col, nx, nz] of PUERTAS_CALLE) { const c = cara(x, z, nx, nz); if (!c) continue; const g = new THREE.Group(); g.position.set(c.px + c.n[0] * .03, 0, c.pz + c.n[1] * .03); g.rotation.y = Math.atan2(c.n[0], c.n[1]); G.add(g);
    const luz = neon(col, 2.2), cristal = new THREE.MeshStandardMaterial({ color: 0x2a2620, emissive: col, emissiveIntensity: .12, roughness: .2, metalness: .3 });
    const pieza = (w, h, d, m, x2, y2, z2) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x2, y2, z2); g.add(o); return o; };
    pieza(1.5, 2.45, .04, cristal, 0, 1.25, .02); pieza(.07, 2.6, .08, luz, -.8, 1.3, .05); pieza(.07, 2.6, .08, luz, .8, 1.3, .05); pieza(1.67, .07, .08, luz, 0, 2.6, .05);
    pieza(.03, .5, .05, new THREE.MeshStandardMaterial({ color: 0xd8d8d8, metalness: .8, roughness: .25 }), .55, 1.15, .07);
    for (const s of [-1, 1]) { pieza(.16, .22, .14, new THREE.MeshStandardMaterial({ color: 0x222226, roughness: .5 }), s * 1.05, 2.25, .08); pieza(.12, .12, .02, neon(0xffe0b0, 3), s * 1.05, 2.18, .16); }
    const felpudo = pieza(1.3, .02, .7, new THREE.MeshStandardMaterial({ color: 0x3a2a22, roughness: 1 }), 0, .16, .45);
    const cartel = letrero(nombre.toUpperCase(), '#' + new THREE.Color(col).getHexString(), { alto: .32 }); cartel.position.set(0, 2.95, .08); g.add(cartel);
    const flecha = new THREE.Mesh(new THREE.RingGeometry(.42, .55, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(2), transparent: true, opacity: 0, toneMapped: false, depthWrite: false }));
    flecha.position.set(0, .2, 1.1); g.add(flecha); L.push({ x: c.px + c.n[0] * 1.1, z: c.pz + c.n[1] * 1.1, flecha }); }
  return { actualizar(t) { for (const q of L) { const d = Math.hypot(q.x - J.x, q.z - J.z), k = d < 12 && P.zona === 'calle' && !J.coche ? Math.min(1, (12 - d) / 4) : 0; q.flecha.material.opacity = k * (.55 + Math.sin(t * 4) * .3); const s = 1 + Math.sin(t * 4) * .08; q.flecha.scale.set(s, 1, s); } } }; })();
function sitiosCerca() {
  const L = J.coche ? negocio.sitiosCoche() : SITIOS.filter((s) => s.zona === P.zona); if (!J.coche) L.push(...historia.sitios().filter((s) => s.zona === P.zona), ...crimen.sitios().filter((s) => s.zona === P.zona && P.zona !== 'calle')); if (P.zona === 'calle' && !J.coche) L.push(...crimen.sitios(), ...negocio.sitios().filter((s) => !s.ok || s.ok()));
  if (P.zona === 'calle' && J.x < -100) for (const s of RASTRO.sitios) if (!s.vendido) L.push({ x: s.x, z: s.z, r: 2.4, txt: () => (rastroAbierto() ? `${icono(s.o)} ${nombre(s.o)} · ${euros(s.pide)}` : 'El rastro está cerrado'), sub: () => (rastroAbierto() ? `${estadoTxt(s.o)} · regatea con el vendedor` : 'Abre de 8:00 a 21:00'), usar: () => (rastroAbierto() ? regatear(s) : null) });
  const fx = -Math.sin(J.yaw), fz = -Math.cos(J.yaw); let mejor = null, mv = 1e9;
  for (const s of L) { const dx = s.x - J.x, dz = s.z - J.z, d = Math.hypot(dx, dz); if (d > s.r) continue; const ang = d < .6 ? 0 : Math.acos(Math.max(-1, Math.min(1, (dx * fx + dz * fz) / d))); if (ang > 1.1 && d > 1.2 && !J.coche) continue; const v = d * (1 + ang * 2); if (v < mv) { mv = v; mejor = s; } }
  return mejor;
}

/* ---------- el tiempo ---------- */
const esNoche = () => entreHoras(21, 7);
function nocheF(h = P.hora) { const x = h / 60; if (x >= 8 && x < 19.5) return 0; if (x >= 19.5 && x < 21.5) return (x - 19.5) / 2; if (x >= 6 && x < 8) return 1 - (x - 6) / 2; return 1; }
function nuevoDia() { P.dia++; reponer(ciudad.PUESTOS, escena); aviso(`Día ${P.dia}: hay género nuevo en el rastro`, 2.6); }
function pasaTiempo(min) { P.hora += min; while (P.hora >= 1440) { P.hora -= 1440; nuevoDia(); } }
function dormir() {
  if (!esNoche() && P.energia >= 60) return aviso('Aún no tienes sueño. Sal a ganar dinero.', 2);
  const falta = ((10 * 60 - P.hora) + 1440) % 1440 || 1440; $('velo').classList.add('ver'); cambiando = true;
  setTimeout(() => { pasaTiempo(falta); P.energia = 100; aviso(`Buenos días. Día ${P.dia}, ${horaTxt()}`, 2.6, 'bien'); $('velo').classList.remove('ver'); cambiando = false; }, 900);
}
function desmayo() {
  const pierde = Math.round(P.dinero * .15); P.dinero -= pierde; cerrar();
  ir('piso', 0, 299.5, Math.PI, () => { const falta = ((12 * 60 - P.hora) + 1440) % 1440 || 1440; pasaTiempo(falta); P.energia = 70; aviso(`Te quedaste dormido por ahí. Despiertas en casa a mediodía${pierde ? ` y te faltan <b>${euros(pierde)}</b>` : ''}.`, 4.5, 'mal'); });
}

/* ---------- objetivos ---------- */
P.hechos = P.hechos || {};
addEventListener('meta', (e) => { P.hechos[e.detail] = 1; revisaMetas(); });
addEventListener('hito', (e) => red?.hito(e.detail));
addEventListener('venta', (e) => { sonido('dinero'); if (e.detail.v >= 300) red?.hito(`ha vendido ${nombre(e.detail.o)} por ${euros(e.detail.v)}`); });
const metaActual = () => METAS.find((m) => !P.metas[m.id]);
function revisaMetas() {
  let m; while ((m = metaActual()) && ((m.ev && P.hechos[m.ev]) || (m.hecho && m.hecho()))) { P.metas[m.id] = 1; if (m.premio) cobrar(m.premio, 'Objetivo cumplido'); sonido('meta'); aviso(`Objetivo cumplido: <b>${m.txt}</b>`, 3, 'bien'); $('meta').classList.remove('nueva'); void $('meta').offsetWidth; $('meta').classList.add('nueva'); }
  const ht = historia?.texto(); $('metaTit').textContent = ht ? historia.titulo() : 'OBJETIVO'; $('metaTxt').textContent = ht || (m ? m.txt : '¡Eres la leyenda de la ciudad! Sigue saliendo con tus amigos.');
}
const LUGAR = { rastro: { zona: 'calle', x: -117, z: 0 }, taller: { zona: 'piso', x: 3, z: 297.6 }, boutique: { zona: 'calle', x: 25.8, z: -6.4 }, disco: { zona: 'calle', x: -22, z: 6.5 }, pista: { zona: 'disco', x: 100, z: 301 }, vip: { zona: 'disco', x: 95, z: 296.2 }, casino: { zona: 'calle', x: 42, z: 6.5 } };
const PUERTA_INT = { piso: { x: 0, z: 303 }, disco: { x: 100, z: 310.5 }, casino: { x: 200, z: 311.5 } }, PUERTA_CALLE = { piso: { x: -60, z: -6.6 }, disco: { x: -22, z: 6.5 }, casino: { x: 42, z: 6.5 } };
for (const [k, T] of Object.entries(TIENDAS)) { PUERTA_INT[k] = { x: T.cx, z: T.cz + 4 }; PUERTA_CALLE[k] = T.puerta; }
function destino() {
  if (P.gps && P.zona === 'calle' && !historia.activa) { if (Math.hypot(P.gps.x - J.x, P.gps.z - J.z) < 6) { P.gps = null; aviso('Has llegado', 1.6, 'bien'); } else return P.gps; }
  const h = historia.destino(); if (h) { if (h.zona === P.zona) return h; return P.zona === 'calle' ? PUERTA_CALLE[h.zona] : PUERTA_INT[P.zona]; }
  const u = crimen.destino(); if (u) return P.zona === 'calle' ? u : PUERTA_INT[P.zona];
  const m = metaActual(); if (!m || !m.lugar) return null; let L = LUGAR[m.lugar];
  if (m.lugar === 'disco' && P.zona === 'disco') return null;
  if (L.zona !== P.zona) L = P.zona === 'calle' ? PUERTA_CALLE[L.zona] : PUERTA_INT[P.zona];
  return L;
}
const v3 = new THREE.Vector3();
function flecha() {
  const f = $('flecha'), d = destino(); if (!d || UI.abierto) { f.style.opacity = 0; return; }
  const dist = Math.hypot(d.x - J.x, d.z - J.z); if (dist < 2.5) { f.style.opacity = 0; return; }
  v3.set(d.x, suelo(d.x, d.z) + 2.4, d.z).project(cam); let x = v3.x, y = v3.y; if (v3.z > 1) { x = -x; y = -1; }
  const m = Math.max(Math.abs(x) / .9, Math.abs(y) / .8, 1); x /= m; y /= m;
  f.style.opacity = 1; f.style.transform = `translate(${(x * .5 + .5) * innerWidth - 20}px,${(-y * .5 + .5) * innerHeight - 20}px)`; f.lastChild.textContent = Math.round(dist) + ' m';
}

/* ---------- interfaz ---------- */
let hudT = 0, sinLeer = 0;
function hud() {
  $('hora').textContent = horaTxt(); $('dia').textContent = `Día ${P.dia}`; $('reloj').classList.toggle('noche', nocheF() > .5); $('reloj').classList.toggle('cansado', P.energia < 20);
  $('energia').style.width = P.energia + '%'; $('energiaTxt').textContent = `Energía ${Math.round(P.energia)}`;
  $('dineroTxt').textContent = euros(P.dinero);
  const k = nivel(), a = NIVELES[k][0], b = NIVELES[k + 1]?.[0] ?? a; $('nivelTxt').textContent = NIVELES[k][1]; $('famaBarra').style.width = (b > a ? (P.fama - a) / (b - a) * 100 : 100) + '%'; $('estiloTxt').textContent = `Fama ${Math.round(P.fama)} · Estilo ${P.estilo}`;
  const es = $('estrellas'); const eh = P.estrellas ? '★'.repeat(P.estrellas) + '<i>' + '★'.repeat(5 - P.estrellas) + '</i>' : ''; if (es.innerHTML !== eh) es.innerHTML = eh; $('merca').textContent = P.merca ? `Chispa: ${P.merca}` : ''; $('encargo').textContent = P.encargo ? `Encargo: ${P.encargo.n} · ${Math.max(0, Math.ceil(P.encargo.lim))} s` : '';
  sinLeer = P.chats.filter((m) => !m.leido).length; const bd = $('badge'); bd.textContent = sinLeer; bd.classList.toggle('ver', sinLeer > 0);
}
function pista(s) { const p = $('pista'); if (!s || UI.abierto || cambiando) { p.classList.remove('ver'); return; } const h = `<kbd>E</kbd>${s.txt()}${s.sub ? `<small>${s.sub()}</small>` : ''}`; if (p.innerHTML !== h) p.innerHTML = h; p.classList.add('ver'); }

/* ---------- controles ---------- */
const bloquear = () => { if (!window.prueba && jugando && !UI.abierto && document.pointerLockElement !== lienzo) lienzo.requestPointerLock?.()?.catch?.(() => {}); };
lienzo.addEventListener('click', bloquear);
addEventListener('ui-cerrada', () => setTimeout(bloquear, 50));
addEventListener('mousemove', (e) => { if (document.pointerLockElement !== lienzo || UI.abierto) return; const mx = Math.max(-80, Math.min(80, e.movementX)), my = Math.max(-80, Math.min(80, e.movementY)); if (J.coche) { J.orb = (J.orb || 0) - mx * .004; J.orbT = 0; return; } J.yaw -= mx * .0022; J.pitch = Math.max(J.tercera ? -.9 : -1.35, Math.min(J.tercera ? .6 : 1.35, J.pitch - my * .0022)); });
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  teclas[e.code] = true; if (!jugando) return;
  if (e.code === 'Tab') { e.preventDefault(); if (UI.abierto === 'movil') cerrar(); else if (!UI.abierto) movil(red, sinLeer ? 'chats' : 'inicio'); return; }
  if (e.code === 'Escape' && UI.abierto) { cerrar(); return; }
  if (UI.abierto || cambiando) return;
  if (e.code === 'KeyE') { const s = sitiosCerca(); if (s) { teclas.KeyW = teclas.KeyA = teclas.KeyS = teclas.KeyD = false; s.usar(); } }
  if (e.code === 'KeyF' && P.zona === 'calle') { if (J.coche) bajar(); else { const c = coches.cerca(J.x, J.z); if (c) subir(c); } }
  if (e.code === 'KeyV') { if (J.coche) J.camCoche = { dentro: 'fuera', fuera: 'capo', capo: 'dentro' }[J.camCoche] || 'dentro'; else { J.tercera = !J.tercera; document.body.classList.toggle('tercera', J.tercera); } }
  const emo = { KeyZ: '¡Ey!', KeyX: 'Jajaja', KeyC: '¡Vamos!' }[e.code]; if (emo) red?.emoji(emo);
});
addEventListener('keyup', (e) => { teclas[e.code] = false; });
addEventListener('blur', () => { for (const k in teclas) teclas[k] = false; });

/* ---------- un cuadro ---------- */
const camC = { x: 0, y: 0, z: 0 };
const angTo = (a, b, k) => { let d = b - a; d = ((d + Math.PI * 3) % (Math.PI * 2)) - Math.PI; return a + d * Math.min(1, k); };
let t = 0, minT = 0, compT = 0, metaT = 0;
function cuadro(dt, pintar = true) {
  if (armas?.ruleta) dt *= .25; // cámara lenta con la ruleta abierta
  document.body.classList.toggle('encoche', !!J.coche);
  t += dt; const libre = jugando && !UI.abierto && !cambiando && !historia.bloquea();
  // andar
  let mx = 0, mz = 0; if (libre) { if (teclas.KeyW || teclas.ArrowUp) mz -= 1; if (teclas.KeyS || teclas.ArrowDown) mz += 1; if (teclas.KeyA || teclas.ArrowLeft) mx -= 1; if (teclas.KeyD || teclas.ArrowRight) mx += 1; }
  const corre = !J.coche && (teclas.ShiftLeft || teclas.ShiftRight), vel = (corre ? 6.8 : 4) * (P.energia < 10 ? .6 : 1), mm = J.coche ? 0 : Math.hypot(mx, mz);
  if (J.coche) { const c = J.coche, ac = libre ? (teclas.KeyW || teclas.ArrowUp ? 1 : 0) - (teclas.KeyS || teclas.ArrowDown ? 1 : 0) : 0, gi = libre ? (teclas.KeyA || teclas.ArrowLeft ? 1 : 0) - (teclas.KeyD || teclas.ArrowRight ? 1 : 0) : 0; const golpe = coches.mover(c, dt, ac, gi, teclas.Space); if (golpe > 8) sonido('golpe'); crimen.atropello(c); J.x = c.x; J.z = c.z; J.yaw = c.r + Math.PI; mx = mz = 0; }
  else if (mm) { mx /= mm; mz /= mm; const s = Math.sin(J.yaw), c = Math.cos(J.yaw); J.x += (mx * c + mz * s) * vel * dt; J.z += (-mx * s + mz * c) * vel * dt; choques(); }
  J.v += ((mm ? (corre ? 1 : .7) : 0) - J.v) * Math.min(1, dt * 8); J.f += dt * J.v * 8.5; J.y += (suelo(J.x, J.z) - J.y) * Math.min(1, dt * 14);
  const enPista = P.zona === 'disco' && Math.abs(J.x - 100) < 5.5 && Math.abs(J.z - 301) < 4.5; J.baile += ((enPista && !mm ? .85 : 0) - J.baile) * Math.min(1, dt * 3);
  // tiempo y energía (1 segundo = 1 minuto)
  if (jugando && !cambiando) { pasaTiempo(dt); P.energia = Math.max(0, P.energia - dt / 12 * (corre && mm ? 2 : 1) - (J.baile > .5 ? dt / 20 : 0)); if (P.energia <= 0) desmayo();
    if (P.zona === 'disco' && !novaAbierta()) { aviso('Son las 6:00: NOVA cierra. ¡A casa a dormir!', 3); salir('disco'); }
    compT += dt; if (compT > .5) { compradores(compT, (m) => { sonido('mensaje'); aviso(m.estafa ? `Mensaje raro de ${m.quien}... (Tab)` : `<b>${m.quien}</b> te escribe por Chollazo (Tab)`, 2.4); }); compT = 0; }
    metaT += dt; if (metaT > 1) { metaT = 0; revisaMetas(); } }
  // cielo y luces
  const Z = jugando ? P.zona : 'calle', H = jugando ? P.hora : 20.2 * 60, n = Z === 'calle' ? nocheF(H) : 1, tarde = Math.max(0, 1 - Math.abs(H / 60 - 20.2) / 1.2);
  if (Z === 'calle') { const c = escena.background; c.copy(CIELO_DIA).lerp(CIELO_TARDE, tarde * .6).lerp(CIELO_NOCHE, n); escena.fog.color.copy(c); escena.fog.near = 40 - n * 15; escena.fog.far = 190 - n * 70;
    const a = (H / 1440) * Math.PI * 2 - Math.PI / 2; sol.position.set(J.x + Math.cos(a) * 60, 45 + Math.max(0, Math.sin(a)) * 60, J.z + 8); sol.target.position.set(J.x, 0, J.z); sol.intensity = 2.6 * (1 - n) + .25 * n; sol.color.setHex(n > .5 ? 0x8aa0ff : 0xfff0d8);
    hemi.intensity = 1.3 * (1 - n) + .55 * n; hemi.color.setHex(n > .5 ? 0x5a6aaa : 0xcfe2ff); sol.castShadow = true; bloom.strength = .3 + n * .3; ren.toneMappingExposure = 1.05 + n * .25; }
  else { escena.background.setHex(0x050408); escena.fog.near = 200; escena.fog.far = 400; sol.intensity = 0; sol.castShadow = false; hemi.intensity = Z === 'piso' ? .42 : TIENDAS[Z] ? .8 : .35; ren.toneMappingExposure = 1; bloom.strength = .25; hemi.color.setHex(0xffe8d0); bloom.strength = Z === 'disco' ? .55 : .45; ren.toneMappingExposure = 1.1; }
  const beat = 1 - ((t * BPM / 60) % 1);
  ciudad.actualizar(dt, t, n); mapa.actualizar(t, n); negocio.actualizar(dt, t, jugando && !cambiando); tiendas.actualizar(t); armas.actualizar(dt, t, libre); animarVM(dt); if (jugando && !cambiando) historia.actualizar(dt, t); interiores.actualizar(t, beat, Z);
  // cámara y cuerpo
  const ojo = J.y + (J.baile > .3 ? 1.55 + Math.abs(Math.sin(t * BPM / 60 * Math.PI)) * .04 : 1.62) + Math.abs(Math.sin(J.f * .5)) * .04 * J.v;
  // el cuerpo mira hacia donde andas (como en los juegos en tercera persona)
  const deFuego = !armaDe(P.arma).cuerpo && !J.coche;
  if (deFuego && jugando && J.tercera) J.cuerpo = angTo(J.cuerpo ?? J.yaw + Math.PI, J.yaw + Math.PI, dt * 20); else if (mm && jugando) { const s = Math.sin(J.yaw), c = Math.cos(J.yaw), wx = -(mx * c + mz * s), wz = -(-mx * s + mz * c); J.cuerpo = angTo(J.cuerpo ?? J.yaw + Math.PI, Math.atan2(-wx, -wz), dt * 12); } else if (!J.tercera || J.baile > .3) J.cuerpo = angTo(J.cuerpo ?? J.yaw + Math.PI, J.yaw + Math.PI, dt * 8);
  yo.g.position.set(J.x, J.y, J.z); if (jugando) yo.g.rotation.y = J.cuerpo ?? J.yaw + Math.PI; yo.animar(J.f, J.v, J.baile, t); if (jugando && !J.coche && (deFuego || armas.golpe > 0)) postura(yo, P.arma, armas.golpe, J.pitch); yo.g.visible = (J.tercera || !jugando) && !J.coche;
  cabina.actualizar(J.coche, jugando && J.coche && J.camCoche === 'dentro' && !historia.camara?.());
  if (jugando && J.coche && J.camCoche === 'dentro' && cabina.activa) { const c = J.coche; c.k.updateMatrixWorld(true); const o = c.asiento.clone().add(new THREE.Vector3(0, .1, -.05)).applyMatrix4(c.k.matrixWorld); J.orbT = (J.orbT || 0) + dt; if (J.orbT > 1.4) J.orb = (J.orb || 0) * (1 - Math.min(1, dt * 3));
    cam.position.copy(o); cam.rotation.set(-.07 + c.k.rotation.x * .6, c.r + Math.PI + (J.orb || 0), -c.k.rotation.z * .5); camC.x = o.x; camC.y = o.y; camC.z = o.z; }
  else if (jugando && J.coche && J.camCoche === 'capo') { const c = J.coche, o = new THREE.Vector3(0, c.asiento.y + .15, c.asiento.z + 1.25).applyMatrix4(c.k.matrixWorld); J.orbT = (J.orbT || 0) + dt; if (J.orbT > 1.4) J.orb = (J.orb || 0) * (1 - Math.min(1, dt * 3)); cam.position.copy(o); cam.rotation.set(-.08 + c.k.rotation.x, c.r + Math.PI + (J.orb || 0), -c.k.rotation.z * .6); camC.x = o.x; camC.y = o.y; camC.z = o.z; }
  else if (jugando && J.coche) { const c = J.coche; J.orbT = (J.orbT || 0) + dt; if (J.orbT > 1.4) J.orb = (J.orb || 0) * (1 - Math.min(1, dt * 3)); const a = c.r + (J.orb || 0), fx = Math.sin(a), fz = Math.cos(a), d = 7 + Math.min(4, Math.abs(c.v) * .15), k = Math.min(1, dt * 6);
    let dd = d; for (let q = 1.5; q < d; q += .3) { const px = c.x - fx * q, pz = c.z - fz * q; if (MUROS.some(([x0, x1, z0, z1]) => px > x0 - .3 && px < x1 + .3 && pz > z0 - .3 && pz < z1 + .3)) { dd = Math.max(2.5, q - .3); break; } }
    const tx = c.x - fx * dd, tz = c.z - fz * dd, ty = 2.2 + dd * .12; camC.x += (tx - camC.x) * k; camC.z += (tz - camC.z) * k; camC.y += (ty - camC.y) * k; cam.position.set(camC.x, camC.y, camC.z); cam.lookAt(c.x + Math.sin(c.r) * 4, 1.2, c.z + Math.cos(c.r) * 4); }
  else if (jugando && J.tercera) { const ap = deFuego ? 1 : 0, bx = Math.sin(J.yaw), bz = Math.cos(J.yaw), enMuro = (x, z, m = .25) => MUROS.some(([x0, x1, z0, z1]) => x > x0 - m && x < x1 + m && z > z0 - m && z < z1 + m), lado0 = .5 + ap * .25, lado = !enMuro(J.x + Math.cos(J.yaw) * lado0, J.z - Math.sin(J.yaw) * lado0) ? lado0 : !enMuro(J.x - Math.cos(J.yaw) * lado0, J.z + Math.sin(J.yaw) * lado0) ? -lado0 : 0;
    J.lado = J.lado == null ? lado : J.lado + (lado - J.lado) * Math.min(1, dt * 6); const sx = Math.cos(J.yaw) * J.lado, sz = -Math.sin(J.yaw) * J.lado, py = J.y + 1.6 - (J.baile > .3 ? .05 : 0);
    const dmax = (3.6 - ap * 1.1) * Math.cos(J.pitch * .8); let d = .5; for (; d < dmax; d += .12) { const cx = J.x + sx * Math.min(1, d) + bx * d, cz = J.z + sz * Math.min(1, d) + bz * d; if (enMuro(cx, cz)) { d = Math.max(.45, d - .12); break; } }
    J.camD = J.camD == null || d < J.camD ? d : J.camD + (d - J.camD) * Math.min(1, dt * 4); const tx = J.x + sx + bx * J.camD, tz = J.z + sz + bz * J.camD, ty = Math.max(J.y + .4, py - Math.sin(J.pitch) * J.camD * 1.1);
    const k = camC.y ? Math.min(1, dt * 18) : 1; camC.x += (tx - camC.x) * k; camC.z += (tz - camC.z) * k; camC.y += (ty - camC.y) * k; cam.position.set(camC.x, camC.y, camC.z); cam.rotation.set(J.pitch * .9, J.yaw, 0); if (J.camD < .85) yo.g.visible = false; }
  else if (jugando) { cam.position.set(J.x, ojo, J.z); cam.rotation.set(J.pitch, J.yaw, 0); camC.x = J.x; camC.z = J.z; camC.y = ojo; }
  // música
  if (!jugando) musicaVol(0, false); else if (P.zona === 'disco') musicaVol(.9, true); else if (P.zona === 'calle' && novaAbierta()) { const d = Math.hypot(J.x + 22, J.z - 7); musicaVol(Math.max(0, 1 - d / 30) * .7, false); } else musicaVol(0, false);
  crimen.actualizar(dt, t, jugando && !cambiando, J.coche);
  const C = J.coche; red?.actualizar(dt, t, { x: J.x, y: J.y, z: J.z, r: J.yaw + Math.PI, v: J.v, b: J.baile, e: P.estrellas, pc: crimen.resumenRed?.() || '', w: J.coche ? '' : P.arma, c: C ? `${C.x.toFixed(2)},${C.z.toFixed(2)},${C.r.toFixed(3)},${C.color},${C.poli ? 1 : 0},${C.tipo || 0}` : '' }, jugando);
  if (jugando) { P.x = J.x; P.z = J.z; P.mirada = J.yaw; pista(libre ? sitiosCerca() : null); flecha(); mini.pintar(J, P.zona, { polis: crimen.polis, amigos: red ? [...red.otros.values()].map((a) => (a.coche ? { x: a.cx, z: a.cz } : a)) : [], destino: P.zona === 'calle' ? destino() : null }); hudT -= dt; if (hudT <= 0) { hudT = .1; hud(); } }
  marcas.actualizar(t); velocimetro(); { const f = 72 + (J.coche ? Math.min(16, Math.abs(J.coche.v) * .5) : 0); const far = P.zona === 'calle' ? 400 : 60; /* en los interiores no se dibuja la ciudad, que queda a más de 60 m */ if (Math.abs(cam.fov - f) > .05 || cam.far !== far) { cam.fov += (f - cam.fov) * Math.min(1, dt * 3); cam.far = far; cam.updateProjectionMatrix(); } }
  const cc = jugando && historia.camara?.(dt, t); if (cc) { yo.g.visible = !J.coche; cam.position.lerp(cc.pos, cc.corte ? 1 : Math.min(1, dt * 3)); cam.lookAt(cc.mira); }
  if (pintar) comp.render();
}

/* ---------- velocímetro ---------- */
const VEL = document.createElement('canvas'); VEL.id = 'velocimetro'; VEL.width = VEL.height = 200; VEL.className = 'hud'; document.body.append(VEL); const vg = VEL.getContext('2d'); let velV = 0;
function velocimetro() { const c = J.coche; VEL.style.display = c && jugando ? '' : 'none'; if (!c) return; velV += (Math.abs(c.v) * 4 - velV) * .2; const max = Math.max(160, Math.ceil(((c.max || 20) * 4) / 40) * 40), a0 = Math.PI * .75, a1 = Math.PI * 2.25;
  vg.clearRect(0, 0, 200, 200); vg.beginPath(); vg.arc(100, 100, 92, 0, 7); vg.fillStyle = 'rgba(10,8,18,.82)'; vg.fill(); vg.lineWidth = 2; vg.strokeStyle = 'rgba(255,255,255,.2)'; vg.stroke();
  vg.lineWidth = 8; vg.lineCap = 'round'; vg.beginPath(); vg.arc(100, 100, 78, a0, a1); vg.strokeStyle = 'rgba(255,255,255,.12)'; vg.stroke(); vg.beginPath(); vg.arc(100, 100, 78, a0, a0 + (a1 - a0) * Math.min(1, velV / max)); vg.strokeStyle = velV > max * .8 ? '#ff4a4a' : '#ffd23a'; vg.stroke();
  vg.fillStyle = '#ccc'; vg.font = '600 11px Fredoka'; vg.textAlign = 'center'; for (let v = 0; v <= max; v += 40) { const a = a0 + (a1 - a0) * v / max; vg.fillText(v, 100 + Math.cos(a) * 60, 104 + Math.sin(a) * 60); }
  const a = a0 + (a1 - a0) * Math.min(1, velV / max); vg.strokeStyle = '#ff3a3a'; vg.lineWidth = 3; vg.beginPath(); vg.moveTo(100, 100); vg.lineTo(100 + Math.cos(a) * 70, 100 + Math.sin(a) * 70); vg.stroke(); vg.beginPath(); vg.arc(100, 100, 6, 0, 7); vg.fillStyle = '#fff'; vg.fill();
  vg.fillStyle = '#fff'; vg.font = '700 30px Fredoka'; vg.fillText(Math.round(velV), 100, 150); vg.font = '600 11px Fredoka'; vg.fillStyle = '#aaa'; vg.fillText('km/h' + (c.dano ? ` · daño ${Math.min(100, Math.round(c.dano / 2.2))}%` : ''), 100, 166); }
/* ---------- menú de inicio ---------- */
function menu() {
  document.body.classList.add('fuera'); const M = $('menu'); M.classList.add('ver');
  // de fondo: la calle de noche y tu personaje en la acera
  ciudad.G.visible = true; for (const k of ZONAS) R[k].G.visible = false;
  J.x = -25.2; J.z = 4.8; J.y = .15; cam.position.set(-27.0, 1.35, 2.6); const mira = Math.atan2(-(J.x - cam.position.x), -(J.z - cam.position.z)); cam.rotation.set(-.12, mira + .42, 0); yo.g.rotation.set(0, mira + .35, 0);
  const nuevo = !P.nombre;
  const hex = (c) => '#' + c.toString(16).padStart(6, '0'), A = () => P.aspecto;
  const PEIN = { true: [['largo', 'Largo'], ['coleta', 'Coleta'], ['media', 'Media melena'], ['rizos', 'Rizos'], ['mono', 'Moño']], false: [['corto', 'Corto'], ['rapado', 'Rapado'], ['tupe', 'Tupé'], ['rizos', 'Rizos'], ['gorra', 'Gorra']] };
  const ARRIBA = { true: [['camiseta', 'Camiseta'], ['sudadera', 'Sudadera'], ['vestido', 'Vestido'], ['chaqueta', 'Chaqueta'], ['top', 'Top']], false: [['camiseta', 'Camiseta'], ['sudadera', 'Sudadera'], ['chaqueta', 'Chaqueta'], ['camisa', 'Camisa'], ['traje', 'Traje']] };
  const cambia = (k, v) => { P.aspecto = { ...A(), [k]: v }; rehacerPersona(); yo.g.rotation.y = giro; pinta(); };
  const fila = (t, k, L, color) => `<label>${t}</label><div class="fila">${L.map((v) => color ? `<button class="color ${A()[k] === v ? 'on' : ''}" data-k="${k}" data-v="${v}" style="--c:${hex(v)}"></button>` : `<button class="${A()[k] === v[0] ? 'on' : ''}" data-k="${k}" data-v="${v[0]}">${v[1]}</button>`).join('')}</div>`;
  let giro = yo.g.rotation.y;
  const pinta = () => { const ch = !!A().chica; M.innerHTML = `<div class="caja"><h1>LA MOVIDA<span>CALLE · COCHES · FIESTA</span></h1>
    <label>TU NOMBRE</label><input id="nom" maxlength="14" value="${P.nombre || ''}" placeholder="Cómo te llaman">
    <div class="editor">
    <label>CUERPO</label><div class="fila"><button data-cuerpo="1" class="${ch ? 'on' : ''}">Chica</button><button data-cuerpo="0" class="${!ch ? 'on' : ''}">Chico</button><button data-a="azar"> Al azar</button></div>
    ${fila('PIEL', 'piel', PIELES, 1)}${fila('PELO', 'peinado', PEIN[ch])}${fila('COLOR DE PELO', 'pelo', PELOS, 1)}${fila('ARRIBA', 'arriba', ARRIBA[ch])}${fila('COLOR', 'ropa', ROPAS, 1)}${fila('DETALLES', 'ropa2', ROPAS, 1)}${fila('PANTALÓN', 'pant', PANT, 1)}${fila('ZAPATILLAS', 'zap', [0xf4f4f4, 0x1a1a1a, 0xc0392b, 0xe8e0d0], 1)}
    </div><p class="giro">Arrastra sobre tu personaje para girarlo</p>
    <button class="grande" data-a="jugar">${nuevo ? 'Empezar' : 'Seguir · día ' + P.dia + ' · ' + euros(P.dinero)}</button>
    <small>${red ? 'Sala ' + red.sala + ' · en el juego, Tab › Amigos para invitar' : ''}</small></div>`;
    M.querySelectorAll('[data-k]').forEach((b) => { b.onclick = () => cambia(b.dataset.k, b.classList.contains('color') ? +b.dataset.v : b.dataset.v); });
    M.querySelectorAll('[data-cuerpo]').forEach((b) => { b.onclick = () => { const c = !!+b.dataset.cuerpo; if (c === ch) return; P.aspecto = { ...aspecto(c ? .1 : .9), piel: A().piel, pelo: A().pelo }; rehacerPersona(); yo.g.rotation.y = giro; pinta(); }; });
    M.querySelector('[data-a="azar"]').onclick = () => { P.aspecto = aspecto(ch ? .1 : .9); rehacerPersona(); yo.g.rotation.y = giro; pinta(); };
    M.querySelector('#nom').oninput = (e) => { P.nombre = e.target.value.trim(); };
    M.querySelector('[data-a="jugar"]').onclick = () => { const nm = $('nom').value.trim(); if (!nm) { $('nom').focus(); $('nom').placeholder = 'Escribe tu nombre'; return; } P.nombre = nm; guardar(); iniciarAudio(); empezar(); };
  };
  // girar el personaje arrastrando con el ratón
  let arr = null; M.onpointerdown = (e) => { if (e.target === M) arr = e.clientX; }; addEventListener('pointerup', () => { arr = null; }); addEventListener('pointermove', (e) => { if (arr === null || jugando) return; giro += (e.clientX - arr) * .01; arr = e.clientX; yo.g.rotation.y = giro; });
  pinta();
}
function empezar() {
  $('menu').classList.remove('ver'); document.body.classList.remove('fuera'); J.x = P.x; J.z = P.z; J.y = suelo(J.x, J.z); for (const k of ZONAS) R[k].G.visible = P.zona === k; ciudad.G.visible = P.zona === 'calle';
  jugando = true; revisaMetas(); hud(); bloquear();
  if (!P.metas.comprar) aviso('Pulsa en la pantalla para mirar con el ratón. Sigue el rombo amarillo.', 4.5);
}

red = crearRed({ escena, cam, nombre: () => P.nombre, aspecto: () => P.aspecto, aviso, alDar: (quien, v) => { cobrar(v, `Te lo pasa ${quien}`); sonido('dinero'); aviso(`<b>${quien}</b> te ha pasado ${euros(v)}`, 3, 'bien'); }, alMision: (id, n, d, a) => historia.deAmigo(id, n, d, a), alRonda: (quien) => { if (P.zona === 'disco') fama(10, `${quien} invita a una ronda`); else aviso(`<b>${quien}</b> ha invitado a una ronda en NOVA`, 3, 'fiesta'); } });
let ult = performance.now();
function vuelta() { const ahora = performance.now(), dt = Math.min(.05, (ahora - ult) / 1000); ult = ahora; cuadro(dt); requestAnimationFrame(vuelta); }
document.fonts.ready.then(() => { menu(); cuadro(1 / 60); $('carga').classList.add('fuera'); requestAnimationFrame(vuelta); });
window.pe = { P, J, R, get red() { return red; }, crimen, coches, negocio, mapa, armas, historia, tiendas, mini, pasaTiempo, cuadro, ir, entrar, salir, menu, empezar, get jugando() { return jugando; }, set jugando(v) { jugando = v; }, ciudad, RASTRO, sitiosCerca, revisaMetas, subir, bajar };
