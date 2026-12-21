// La calle: asfalto mojado, aceras, edificios con ventanas encendidas, farolas, coches, neones y la plaza del rastro.
import * as THREE from 'three';
import { pinta, junta, caja, cil, esf, torno, MAT, MAT_BRILLO, malla, neon, textura, letrero, azar, entre } from './base.js';
import { crearPersona, aspecto } from './gente.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Calles que cruzan la avenida principal (x del centro). Calzada ±4, acera hasta ±7,5. */
export const CRUCES = [-45, 8, 70];
const enCruce = (x, m = 5) => CRUCES.some((c) => Math.abs(x - c) < m);
export const MUROS = []; // cajas de choque: [x0, x1, z0, z1]
export const muro = (x0, x1, z0, z1) => MUROS.push([Math.min(x0, x1), Math.max(x0, x1), Math.min(z0, z1), Math.max(z0, z1)]);
export const PUNTOS = []; // cosas con las que interactuar: { x, z, r, txt(), usar(), activo() }
export const punto = (o) => { PUNTOS.push({ r: 1.6, activo: () => true, ...o }); return o; };

/* texturas */
export function ruido(g, w, h, base, var_, n = 4000, tam = 2) { g.fillStyle = base; g.fillRect(0, 0, w, h); for (let i = 0; i < n; i++) { const v = Math.random() * var_; g.fillStyle = `rgba(${Math.random() < .5 ? '255,255,255' : '0,0,0'},${v})`; g.fillRect(Math.random() * w, Math.random() * h, tam, tam); } }
export const T_ASF = textura(512, 512, (g, w, h) => { ruido(g, w, h, '#55575e', .08, 9000, 2); for (let i = 0; i < 14; i++) { g.fillStyle = 'rgba(10,12,16,.35)'; g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, entre(20, 70), entre(10, 30), Math.random() * 3, 0, 7); g.fill(); } });
T_ASF.wrapS = T_ASF.wrapT = THREE.RepeatWrapping; T_ASF.repeat.set(30, 2);
export const T_ACERA = textura(256, 256, (g, w, h) => { ruido(g, w, h, '#8c8a86', .06, 3000); g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 3; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, h); g.stroke(); g.beginPath(); g.moveTo(0, i * 64); g.lineTo(w, i * 64); g.stroke(); } });
T_ACERA.wrapS = T_ACERA.wrapT = THREE.RepeatWrapping;
/** Fachada: ladrillo o revoque con ventanas; mapa de luz aparte para las ventanas encendidas de noche. */
export function fachada(color, pisos, cols, seed) {
  const W = 256, H = 64 * pisos; let r = seed; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  const enc = Array.from({ length: pisos * cols }, () => rnd() < .45);
  const map = textura(W, H, (g) => { ruido(g, W, H, color, .05, 1500); g.fillStyle = 'rgba(0,0,0,.18)'; for (let p = 0; p < pisos; p++) g.fillRect(0, p * 64 + 60, W, 4);
    for (let p = 0; p < pisos; p++) for (let c = 0; c < cols; c++) { const x = c * W / cols + W / cols * .2, y = p * 64 + 14, w = W / cols * .6, h = 38; g.fillStyle = '#3a3e48'; g.fillRect(x - 3, y - 3, w + 6, h + 6); g.fillStyle = '#20242c'; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(150,170,200,.25)'; g.fillRect(x, y, w * .4, h); g.fillStyle = '#e8e4dc'; g.fillRect(x - 4, y + h + 2, w + 8, 4); } });
  const luz = textura(W, H, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); for (let p = 0; p < pisos; p++) for (let c = 0; c < cols; c++) if (enc[p * cols + c]) { const x = c * W / cols + W / cols * .2, y = p * 64 + 14, w = W / cols * .6, h = 38; g.fillStyle = azar(['#ffcf8a', '#ffd9a8', '#ffe8c8', '#a8c8ff', '#ffb070']); g.fillRect(x, y, w, h); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + w * .55, y, w * .45, h); } });
  return { map, luz };
}

/* ---------- cielo: cúpula con degradado, sol con halo, luna y estrellas; la niebla toma el color del horizonte ---------- */
const C = (h) => new THREE.Color(h);
const CIE = { dia: [C(0x3d82d6), C(0xcfe2f0)], tarde: [C(0x3a3f86), C(0xffa066)], noche: [C(0x020309), C(0x1d1a3c)] };
const suave = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
function crearCielo(G) {
  const u = { cenit: { value: C(0) }, horiz: { value: C(0) }, solD: { value: new THREE.Vector3(0, 1, 0) }, solC: { value: C(0xfff0d8) }, lunaD: { value: new THREE.Vector3(-.4, .5, -.7).normalize() }, noche: { value: 0 }, atard: { value: 0 }, t: { value: 0 } };
  const m = new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: `varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform vec3 cenit, horiz, solD, solC, lunaD; uniform float noche, atard, t; varying vec3 vD;
      float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main(){ vec3 d = normalize(vD); float y = d.y;
        vec3 c = y > 0. ? mix(horiz, cenit, pow(y, .5)) : horiz * (1. - min(1., -y * 3.) * .25);
        float sd = max(dot(d, solD), 0.), dia = 1. - noche;
        c += solC * (pow(sd, 6.) * (.18 + atard * .5) + pow(sd, 60.) * .5) * dia;
        c += solC * smoothstep(.9993, .9996, sd) * 8. * smoothstep(.75, .2, noche);
        if (noche > .3 && y > 0.) { vec2 q = vec2(atan(d.z, d.x), asin(y)) * 160.; vec2 cel = floor(q); float r = h21(cel), r2 = h21(cel + 7.3);
          float st = step(.972, r) * smoothstep(.04, .3, y) * smoothstep(.13 + r2 * .12, 0., length(fract(q) - .5 + (vec2(r2, r) - .5) * .5));
          c += vec3(.85, .9, 1.) * st * (.55 + .45 * sin(t * (1. + r2 * 3.) + r * 60.)) * (1.2 + r2 * 2.) * smoothstep(.3, 1., noche); }
        float md = dot(d, lunaD); c += (vec3(1., .96, .86) * smoothstep(.99955, .99975, md) * 2.6 + vec3(.35, .4, .7) * pow(max(md, 0.), 90.) * .35) * smoothstep(.4, 1., noche);
        gl_FragColor = vec4(c, 1.); }` });
  const cu = new THREE.Mesh(new THREE.SphereGeometry(330, 40, 20), m); cu.frustumCulled = false; cu.renderOrder = -10; G.add(cu);
  let sol = null; const v = new THREE.Vector3();
  return { actualizar(t, n, escena) {
    sol ??= escena.children.find((o) => o.isDirectionalLight);
    const at = Math.sin(Math.min(1, n * 1.15) * Math.PI) * (n < .9 ? 1 : 0), nk = suave(.45, 1, n);
    u.horiz.value.copy(CIE.dia[1]).lerp(CIE.tarde[1], at).lerp(CIE.noche[1], nk); u.cenit.value.copy(CIE.dia[0]).lerp(CIE.tarde[0], at * .8).lerp(CIE.noche[0], suave(.3, 1, n));
    u.noche.value = n; u.atard.value = at; u.t.value = t; u.solC.value.setRGB(1, .93 - at * .3, .82 - at * .5);
    if (sol) { v.subVectors(sol.position, sol.target.position); v.y = 0; v.normalize(); const el = .62 - suave(0, .55, n) * .58; u.solD.value.set(v.x, el, v.z).normalize(); cu.position.copy(sol.target.position); }
    escena.fog.color.copy(u.horiz.value); escena.background.copy(u.horiz.value);
  } };
}

export function crearCiudad(escena) {
  const G = new THREE.Group(); escena.add(G); const MATS_LUZ = [], LUCES_NOCHE = [], anim = [], ESTAT = [];
  // suelo: asfalto, aceras con bordillo, paso de cebra
  const asf = new THREE.Mesh(new THREE.PlaneGeometry(200, 8).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: T_ASF, roughness: .55, metalness: 0, color: 0xc8c8cc })); asf.receiveShadow = true; G.add(asf);
  { const cortes = [-100, ...CRUCES.flatMap((c) => [c - 4, c + 4]), 100]; for (const s of [1, -1]) for (let i = 0; i < cortes.length; i += 2) { const a0 = cortes[i], a1 = cortes[i + 1], t = T_ACERA.clone(); t.needsUpdate = true; t.repeat.set((a1 - a0) / 3.3, 1); const a = new THREE.Mesh(new THREE.BoxGeometry(a1 - a0, .15, 3.5), new THREE.MeshStandardMaterial({ map: t, roughness: .75 })); a.position.set((a0 + a1) / 2, .075, s * 5.75); a.receiveShadow = true; G.add(a); } }
  const marcas = []; for (let x = -96; x < 100; x += 6) if (!enCruce(x, 4.5)) marcas.push(caja(3, .01, .15, 0xd8d4c8, x, .005, 0)); for (let i = 0; i < 7; i++) marcas.push(caja(.5, .01, 7.6, 0xe8e4d8, -2 + i * 1, .006, 0)); G.add(malla(junta(marcas), MAT, false));
  // plaza del rastro (oeste) y calle cerrada al este
  const pl = T_ACERA.clone(); pl.needsUpdate = true; pl.repeat.set(14, 18); const plaza = new THREE.Mesh(new THREE.BoxGeometry(34, .15, 44), new THREE.MeshStandardMaterial({ map: pl, roughness: .8, color: 0xc8b8a0 })); plaza.position.set(-117, .075, 0); plaza.receiveShadow = true; G.add(plaza);
  muro(-140, -134, -30, 30); muro(-140, -100, -24, -22); muro(-140, -100, 22, 24); muro(-101, -99, 7.3, 24); muro(-101, -99, -24, -7.3);
  // edificios: dos filas de fachadas, con huecos para los locales
  const LOCAL = {}; // x central de cada local
  const fila = (s, locales) => { let x = -99; let seed = s > 0 ? 7 : 3;
    while (x < 99) { const g = CRUCES.find((c) => x >= c - 7.51 && x < c + 7.5); if (g !== undefined) { x = g + 7.5; continue; } const sig = CRUCES.find((c) => c - 7.5 > x); let w = entre(9, 15); if (sig !== undefined && x + w > sig - 7.5 - 3) w = sig - 7.5 - x; if (x + w > 99 - 3) w = 100 - x; const pisos = 3 + (Math.random() * 6 | 0), h = pisos * 3.2 + 1, col = azar(['#b8826a', '#c8b08a', '#8a6a5a', '#d8c8b0', '#a85a4a', '#9aa0a8', '#c89a6a']);
      const { map, luz } = fachada(col, pisos, Math.max(2, Math.round(w / 3)), seed++ * 999);
      const m = new THREE.MeshStandardMaterial({ map, emissiveMap: luz, emissive: 0xffffff, emissiveIntensity: 0, roughness: .85 }); MATS_LUZ.push(m);
      // la fachada es un plano con su textura; el resto del edificio va a la malla estática común (una sola llamada de dibujo)
      const fa = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); fa.position.set(x + w / 2, h / 2 + 3.4, s * 7.47); if (s > 0) fa.rotation.y = Math.PI; fa.receiveShadow = true; G.add(fa);
      const cor = new THREE.Color(col).lerp(new THREE.Color(0xf0e8dc), .45).getHex();
      ESTAT.push(caja(w, h, 10, col, x + w / 2, h / 2 + 3.4, s * 12.5), caja(w + .02, .5, 10.3, 0x34343a, x + w / 2, h + 3.65, s * 12.5), caja(w, .4, .5, cor, x + w / 2, h + 3.2, s * 7.3), caja(w, .18, .28, cor, x + w / 2, 6.62, s * 7.42));
      // planta baja: zócalo oscuro con persiana o escaparate
      ESTAT.push(caja(w, 3.4, 10, 0x2a2a2e, x + w / 2, 1.7, s * 12.5), caja(w, .25, .4, 0xd8d0c0, x + w / 2, 3.45, s * 7.6), caja(w - 1, 2.6, .05, azar([0x4a4e56, 0x6a6e76, 0x3a3e46]), x + w / 2, 1.4, s * 7.52));
      { const n = Math.max(1, Math.floor(w / 3.2)); for (let i = 0; i <= n; i++) ESTAT.push(caja(.06, 2.6, .07, 0x24262c, x + .5 + i * (w - 1) / n, 1.4, s * 7.5)); }
      // balcones
      for (let p = 1; p < pisos; p++) if (Math.random() < .5) ESTAT.push(caja(w * .3, .1, .8, 0x8a8a90, x + w * .35, 3.4 + p * 3.2, s * 7.2), ...Array.from({ length: 7 }, (_, i) => caja(.03, .8, .03, 0x2a2a30, x + w * .2 + i * w * .3 / 6.0, 3.8 + p * 3.2, s * 6.85)), caja(w * .3, .04, .04, 0x2a2a30, x + w * .35, 4.2 + p * 3.2, s * 6.85));
      muro(x, x + w, s * 7.5, s * 17.5); x += w; } };
  fila(-1); fila(1); G.add(malla(junta(ESTAT), MAT));
  // edificios alrededor de la plaza del rastro, para que no se vea el vacío
  const bloque = (x0, x1, z0, z1, pisos, seed) => { const w = x1 - x0, d = z1 - z0, h = pisos * 3.2 + 4.4, col = azar(['#b8826a', '#c8b08a', '#8a6a5a', '#d8c8b0', '#a85a4a', '#c89a6a']);
    const { map, luz } = fachada(col, pisos, Math.max(2, Math.round(Math.max(w, d) / 3)), seed); const m = new THREE.MeshStandardMaterial({ map, emissiveMap: luz, emissive: 0xffffff, emissiveIntensity: 0, roughness: .85 }); MATS_LUZ.push(m);
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set((x0 + x1) / 2, h / 2, (z0 + z1) / 2); b.castShadow = b.receiveShadow = true; G.add(b); muro(x0, x1, z0, z1); };
  for (let x = -146, k = 0; x < -99; k++) { const w = entre(8, 13), w2 = Math.min(w, -99 - x); bloque(x, x + w2, 23, 33, 3 + (k * 7) % 5, 50 + k); bloque(x, x + w2, -33, -23, 3 + (k * 5) % 5, 80 + k); x += w2; }
  for (let z = -23, k = 0; z < 23; k++) { const w = Math.min(entre(9, 14), 23 - z); bloque(-146, -134, z, z + w, 4 + k % 4, 120 + k); z += w; }
  bloque(-101.5, -99, 7.4, 23, 3, 141); bloque(-101.5, -99, -23, -7.4, 4, 142);
  // farolas, con charco de luz en el suelo
  const pozo = textura(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,200,130,.55)'); r.addColorStop(1, 'rgba(255,200,130,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
  const matPozo = new THREE.MeshBasicMaterial({ map: pozo, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
  const bombilla = neon(0xffd090, 3), FAR = [], BOMB = [], POZ = [];
  for (let x = -94; x < 99; x += 13) for (const s of [1, -1]) { if (enCruce(x, 8)) continue; const z = s * 4.5;
    FAR.push(cil(.07, .1, 5.5, 0x2a2e34, x, 2.75, z), cil(.13, .13, .3, 0x2a2e34, x, .15, z), caja(.06, .06, 1.2, 0x2a2e34, x, 5.4, z - s * .55));
    BOMB.push(esf(.2, 0xffffff, x, 5.3, z - s * 1.1, 1, .6, 1, 12)); POZ.push(new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2).translate(x, .17, z - s * 1.1)); FAR.push(cil(.26, .1, .2, 0x2a2e34, x, 5.44, z - s * 1.1, 12)); muro(x - .15, x + .15, z - .15, z + .15); }
  G.add(malla(junta(FAR), MAT_BRILLO)); G.add(new THREE.Mesh(junta(BOMB), bombilla)); { const pz = new THREE.Mesh(mergeGeometries(POZ), matPozo); pz.renderOrder = 1; G.add(pz); }
  // coches aparcados
  const coche = (x, z, giro, color) => { const c = new THREE.Group(), L = 4.2;
    c.add(malla(junta(caja(L, .55, 1.8, color, 0, .55, 0), caja(L * .55, .5, 1.6, color, -.1, 1.05, 0), caja(L * .5, .42, 1.62, 0x1a2230, -.1, 1.07, 0), caja(.06, .3, 1.5, 0x1a2230, L * .17, 1.05, 0).rotateZ(-.5).translate(.15, .4, 0)), MAT_BRILLO));
    c.add(malla(junta(...[[1.35, .9], [1.35, -.9], [-1.35, .9], [-1.35, -.9]].map(([a, b]) => cil(.34, .34, .24, 0x111111, a, .34, b, 16).rotateX(Math.PI / 2).translate(0, 0, 0))), MAT));
    for (const s of [1, -1]) { const f = new THREE.Mesh(new THREE.BoxGeometry(.05, .14, .35), neon(0xfff0d0, 2)); f.position.set(L / 2, .7, s * .6); c.add(f); const t = new THREE.Mesh(new THREE.BoxGeometry(.05, .12, .3), neon(0xff2020, 1.5)); t.position.set(-L / 2, .75, s * .62); c.add(t); }
    c.position.set(x, 0, z); c.rotation.y = giro; G.add(c); muro(x - 2.1, x + 2.1, z - 1, z + 1); return c; };
  const APARCADOS = [[-70, 1], [-52, -1], [-30, 1], [-14, -1], [52, 1], [72, -1], [88, 1], [-84, -1]].map(([x, s]) => ({ x, z: s * 2.9, r: s > 0 ? Math.PI / 2 : -Math.PI / 2 }));
  // papeleras, bancos, árboles en alcorque, contenedores
  const DEC = [], COPAS = [];
  for (let x = -88; x < 95; x += 26) for (const s of [1, -1]) { if (enCruce(x + 6, 9)) continue; const z = s * 6.6; DEC.push(caja(2, .08, .5, 0x8a5a3a, x + 6, .55, z), caja(2, .5, .08, 0x8a5a3a, x + 6, .85, z + s * .22), caja(.08, .5, .4, 0x2a2e34, x + 5.1, .3, z), caja(.08, .5, .4, 0x2a2e34, x + 6.9, .3, z), cil(.22, .2, .7, 0x3a6a4a, x + 9, .35, z)); muro(x + 5, x + 7, z - .3, z + .3); }
  for (let x = -82; x < 95; x += 20) for (const s of [1, -1]) { if (enCruce(x, 6)) continue; const z = s * 4.7; DEC.push(caja(1.2, .12, 1.2, 0x5a4a3a, x, .16, z), cil(.08, .12, 3, 0x5a3e2a, x, 1.6, z)); COPAS.push(esf(1.1, 0x2f5a2f, x, 3.6, z, 1, .9, 1, 10), esf(.8, 0x3a6a32, x + .5, 4.1, z + .3, 1, 1, 1, 9), esf(.7, 0x2a4a28, x - .5, 3.9, z - .3, 1, 1, 1, 9)); muro(x - .3, x + .3, z - .3, z + .3); }
  G.add(malla(junta(DEC), MAT)); G.add(malla(junta(COPAS), MAT));
  // graffiti en el muro del fondo
  const graf = textura(1024, 512, (g, w, h) => { g.fillStyle = '#5a5a60'; g.fillRect(0, 0, w, h); for (let i = 0; i < 6; i++) { g.fillStyle = azar(['#ff3a8a', '#3ad8ff', '#ffd83a', '#8a3aff', '#3aff8a']); g.globalAlpha = .8; g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, entre(60, 200), entre(30, 90), Math.random() * 3, 0, 7); g.fill(); }
    g.globalAlpha = 1; g.font = '900 170px Fredoka, sans-serif'; g.textAlign = 'center'; g.lineWidth = 16; g.strokeStyle = '#111'; g.strokeText('LA MOVIDA', w / 2, h / 2 + 60); g.fillStyle = '#ff4ab0'; g.fillText('LA MOVIDA', w / 2, h / 2 + 60); });
  const gm = new THREE.Mesh(new THREE.PlaneGeometry(14, 7), new THREE.MeshStandardMaterial({ map: graf, roughness: .9 })); gm.position.set(99.9, 3.5, 0); gm.rotation.y = -Math.PI / 2; G.add(gm); G.add(malla(caja(1, 9, 30, 0x5a5a60, 100.5, 4.5, 0)));

  /* ---------- locales de la calle ---------- */
  /** Hueco de un local: puerta o mostrador a pie de calle, con letrero de neón. */
  const local = (x, s, nom, color, { ancho = 8, puerta = true, sub = null } = {}) => {
    const z = s * 7.45; const L = letrero(nom, color, { alto: 1.3 }); L.position.set(x, 4.35, z - s * .12); if (s > 0) L.rotation.y = Math.PI; G.add(L);
    if (sub) { const S = letrero(sub, '#ffffff', { alto: .45, fuente: '700 110px "Fredoka", system-ui' }); S.position.set(x, 3.65, z - s * .13); if (s > 0) S.rotation.y = Math.PI; G.add(S); }
    const marco = []; marco.push(caja(ancho, .3, .3, 0x1a1a1e, x, 3.2, z - s * .1)); if (puerta) marco.push(caja(1.6, 2.6, .1, 0x2a1e18, x, 1.45, z - s * .02), caja(.08, .3, .05, 0xd8c8a0, x + .55, 1.4, z - s * .09));
    G.add(malla(junta(marco), MAT_BRILLO)); return { x, z: s * 6.2, s };
  };
  LOCAL.piso = local(-60, -1, 'Nº 12', '#ffe8b0', { ancho: 3, sub: 'Tu piso' });
  LOCAL.empenos = local(-30, -1, 'COMPRO · VENDO', '#3ae8ff', { ancho: 7, puerta: false, sub: 'Empeños Lolo' });
  LOCAL.kiosco = local(-6, 1, '24 HORAS', '#5aff6a', { ancho: 6, puerta: false, sub: 'Bebidas · Snacks' });
  LOCAL.ropa = local(22, -1, 'BOUTIQUE', '#ff8ad8', { ancho: 8, puerta: false, sub: 'Ropa de marca' });
  LOCAL.disco = local(-22, 1, 'NOVA', '#c04aff', { ancho: 9, sub: 'Club · de 23:00 a 06:00' });
  LOCAL.casino = local(42, 1, 'GRAN CASINO', '#ffd23a', { ancho: 14, sub: 'Abierto toda la noche' });
  // mostradores a pie de calle (empeños, 24 h, boutique)
  for (const k of ['empenos', 'kiosco', 'ropa']) { const L = LOCAL[k], s = L.z > 0 ? 1 : -1, x = L.x, z = s * 7.4;
    G.add(malla(junta(caja(5, 1.1, .7, 0x3a2a22, x, .55, z - s * .3), caja(5.2, .08, .8, 0xd8c8a8, x, 1.12, z - s * .3), caja(5, 2, .04, 0x88aacc, x, 2.15, z + s * .2)), MAT_BRILLO));
    const luzEsc = new THREE.Mesh(new THREE.PlaneGeometry(6, 2.5), new THREE.MeshBasicMaterial({ color: k === 'kiosco' ? 0xd8ffe0 : k === 'ropa' ? 0xffe0f4 : 0xd0f4ff, transparent: true, opacity: .55 })); luzEsc.position.set(x, 1.9, z + s * .25); if (s > 0) luzEsc.rotation.y = Math.PI; G.add(luzEsc);
    const dep = crearPersona({ ...aspecto(), arriba: k === 'ropa' ? 'camisa' : 'camiseta' }); dep.g.position.set(x, 0, z + s * .6); dep.g.rotation.y = s > 0 ? Math.PI : 0; G.add(dep.g); anim.push((t) => dep.animar(0, 0, 0, t)); }
  // portero de la discoteca, cuerda y cola
  { const L = LOCAL.disco; const P = crearPersona({ ...aspecto(.9), arriba: 'traje', ropa: 0x111114, pant: 0x111114, peinado: 'rapado' }); P.g.position.set(L.x + 1.6, .15, 6.3); P.g.rotation.y = Math.PI; P.g.scale.setScalar(1.12); G.add(P.g); anim.push((t) => P.animar(0, 0, 0, t));
    const cu = [cil(.05, .05, .9, 0xd8b45a, L.x + 2.6, .6, 6.2), cil(.05, .05, .9, 0xd8b45a, L.x + 5.6, .6, 6.2), cil(.15, .15, .05, 0xd8b45a, L.x + 2.6, .17, 6.2), cil(.15, .15, .05, 0xd8b45a, L.x + 5.6, .17, 6.2)]; G.add(malla(junta(cu), MAT_BRILLO));
    const cuerda = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(L.x + 2.6, 1, 6.2), new THREE.Vector3(L.x + 4.1, .6, 6.2), new THREE.Vector3(L.x + 5.6, 1, 6.2)), 12, .03, 6), new THREE.MeshStandardMaterial({ color: 0xa01a2a, roughness: .5 })); G.add(cuerda);
    LOCAL.disco.portero = P; }
  // marquesina del casino con bombillas
  { const L = LOCAL.casino, B = []; for (let i = 0; i < 40; i++) B.push(esf(.07, 0xffffff, L.x - 7 + i * 14 / 39, 5.05, 7.2)); const bm = new THREE.Mesh(junta(B), neon(0xffe0a0, 3)); G.add(bm); anim.push((t) => { bm.material.color.setRGB(3, 2.6 + Math.sin(t * 6) * .4, 1.6); });
    G.add(malla(junta(caja(14, .5, 2.2, 0x1a1214, L.x, 3.4, 6.5), caja(14, .1, 2.2, 0xd8b45a, L.x, 3.12, 6.5)), MAT_BRILLO));
    const alf = new THREE.Mesh(new THREE.BoxGeometry(3, .02, 2.5), new THREE.MeshStandardMaterial({ color: 0x8a1020, roughness: .9 })); alf.position.set(L.x, .16, 6.2); G.add(alf); }
  // la plaza del rastro: puestos con toldo
  const PUESTOS = []; const toldo = (c1, c2) => textura(64, 64, (g) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? c1 : c2; g.fillRect(i * 8, 0, 8, 64); } });
  for (let i = 0; i < 8; i++) { const fila_ = i % 2, k = i >> 1, x = -127 + k * 7.5, z = fila_ ? 9 : -9, giro = fila_ ? Math.PI : 0, cg = new THREE.Group();
    cg.add(malla(junta(caja(4, .08, 1.6, 0xc8a878, 0, .9, 0), ...[[-1.9, -.7], [1.9, -.7], [-1.9, .7], [1.9, .7]].map(([a, b]) => caja(.08, .9, .08, 0x5a4a3a, a, .45, b)), ...[-1.9, 1.9].map((a) => caja(.08, 2.6, .08, 0x5a4a3a, a, 1.3, -.8)), caja(4.2, .9, .02, azar([0x6a2a2a, 0x2a4a6a, 0x3a5a3a]), 0, .45, .78))));
    const [c1, c2] = azar([['#e84a3a', '#f4ece0'], ['#2a6ac8', '#f4ece0'], ['#2f8a4a', '#f8f0d8'], ['#e8b23a', '#a83a2a']]); const tl = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 2.4), new THREE.MeshStandardMaterial({ map: toldo(c1, c2), side: THREE.DoubleSide, roughness: .9 })); tl.rotation.x = -Math.PI / 2 + .35; tl.position.set(0, 2.55, .1); tl.castShadow = true; cg.add(tl);
    const v = crearPersona(); v.g.position.set(0, 0, -1.4); cg.add(v.g); anim.push((t) => v.animar(0, 0, 0, t + i));
    cg.position.set(x, .15, z); cg.rotation.y = giro; G.add(cg); muro(x - 2.1, x + 2.1, z - 1.6, z + 1.6);
    PUESTOS.push({ g: cg, x, z, giro, vendedor: v, sitios: [-1.4, -.47, .47, 1.4].map((a) => new THREE.Vector3(a, 1, .1).applyAxisAngle(new THREE.Vector3(0, 1, 0), giro).add(new THREE.Vector3(x, .15, z))) }); }
  const cartel = letrero('EL RASTRO', '#ffb03a', { alto: 1.5 }); cartel.position.set(-102, 4.5, 0); cartel.rotation.y = -Math.PI / 2; G.add(cartel); G.add(malla(junta(cil(.1, .1, 5, 0x2a2e34, -102, 2.5, -4), cil(.1, .1, 5, 0x2a2e34, -102, 2.5, 4), caja(.15, 1.8, 8.6, 0x1a1a1e, -102.1, 4.5, 0)), MAT));
  // luces del rastro (guirnaldas)
  const GU = []; for (let z = -20; z <= 20; z += 8) for (let i = 0; i < 18; i++) GU.push(esf(.08, 0xffffff, -133 + i * 1.8, 4.2 - Math.sin(i / 17 * Math.PI) * .7, z)); const gu = new THREE.Mesh(junta(GU), neon(0xffc070, 3)); G.add(gu);
  // peatones que pasean por las aceras
  const PEAT = Array.from({ length: 14 }, (_, i) => { const p = crearPersona(); G.add(p.g); return { p, x: entre(-95, 95), z: (i % 2 ? 1 : -1) * entre(5, 6.6), d: Math.random() < .5 ? 1 : -1, v: entre(1, 1.5), f: Math.random() * 9 }; });
  const cielo = crearCielo(G);

  return { G, LOCAL, PUESTOS, coche, APARCADOS, PEAT,
    /** noche: 0 de día, 1 de noche. */
    actualizar(dt, t, noche) {
      if (G.visible) cielo.actualizar(t, noche, escena);
      for (const m of MATS_LUZ) m.emissiveIntensity = noche * .85; matPozo.opacity = noche * .4; bombilla.color.setRGB(3 * noche + .6, 2.4 * noche + .5, 1.4 * noche + .4); gu.visible = noche > .3;
      for (const a of anim) a(t);
      for (const q of PEAT) { if (q.caido > 0) { q.caido -= dt; q.p.g.rotation.x = -Math.PI / 2 * Math.min(1, (3.5 - q.caido) * 4); q.p.g.position.y = .3; q.p.animar(0, 0, 0, t); if (q.caido <= 0) { q.p.g.rotation.x = 0; q.x = q.d > 0 ? -95 : 95; } continue; } q.x += q.d * q.v * dt; if (q.x > 96) q.d = -1; if (q.x < -96) q.d = 1; q.f += dt * q.v * 5.5; q.p.g.position.set(q.x, .15, q.z); q.p.g.rotation.y = q.d > 0 ? Math.PI / 2 : -Math.PI / 2; q.p.animar(q.f, 1, 0, t); }
    } };
}
