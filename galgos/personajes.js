// Galgos en la llanura · personajes.js — la gente del campo: galguero (el jugador), soltador, juez, cuadrillas y público.
// Módulo ES sin dependencias: recibe THREE (r160). Cuerpo: ../assets/galguero.glb (MakeHuman, CC0). Ropa, sombreros,
// pañuelo, prismáticos y toda la animación (cinemática inversa con los pies anclados al suelo): código propio (CC0).
// API y ejemplos: ../NOTAS.md (sección personajes).
let T = null;
const TAU = Math.PI * 2;
const lim = (x, a, b) => x < a ? a : x > b ? b : x, mez = (a, b, t) => a + (b - a) * t, frac = x => x - Math.floor(x);
const suave = (a, b, x) => { const t = lim((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const campana = (u, p = .5) => u < p ? Math.sin(Math.PI / 2 * u / p) : Math.cos(Math.PI / 2 * (u - p) / (1 - p));
const dAng = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
const azar = x => frac(Math.sin(x * 127.1 + 311.7) * 43758.5453);
const ruido = (t, s) => (Math.sin(t * 1.31 + s) + Math.sin(t * 2.17 + s * 3.1) * .6 + Math.sin(t * .53 + s * 5.7) * .8) / 2.4;
const V3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), Q4 = () => new T.Quaternion(), col = h => new T.Color(h);
const LENTO = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const SOL = .62; // la ropa bajo el sol fuerte del campo

// ===================== ROPA =====================
// Paleta de invierno en el campo: paños, panas y lanas apagados
const PANOS = [0x4a5a3a, 0x5a4232, 0x2c3a4e, 0x57534c, 0x7a6040, 0x2e2b28, 0x6a3a2a, 0x40463a];
const PANTALON = [0x5a4632, 0x3c3a36, 0x4a3c2c, 0x2e3036, 0x6a5a42];
const LANAS = [0x8a2a22, 0x2e4a6a, 0x6a6a5a, 0xb08a4a, 0x3a5a3a, 0x7a5a7a, 0xc8c0b0];
const CAMISA = [0xd8d2c2, 0xb8c4d0, 0xcfc4a8];
// ropa: { capa: 'chaqueton'|'chaleco', paño, pantalon, camisa, gorro: 'gorra'|'boina'|'sombrero'|'nada', fieltro, bufanda (color o null), piel: 0..1 (tono), canas }
export function ropaDe(semilla = 1, base = {}) {
  const r = k => azar(semilla * 13.7 + k * 3.1), pick = (a, k) => a[Math.floor(r(k) * a.length) % a.length];
  return Object.assign({ capa: r(1) < .72 ? 'chaqueton' : 'chaleco', pano: pick(PANOS, 2), pantalon: pick(PANTALON, 3), camisa: pick(CAMISA, 4), gorro: ['gorra', 'boina', 'sombrero', 'gorra', 'boina', 'nada'][Math.floor(r(5) * 6)], fieltro: pick([0x2a2622, 0x3a3630, 0x4a3a2a, 0x22252a], 6), bufanda: r(7) < .55 ? pick(LANAS, 8) : null, piel: r(9), canas: r(10) }, base);
}
// zonas de la malla de ropa según el hueso que la mueve: 0 tronco, 1 mangas, 2 piernas
export function zonasRopa(g, orden, THREE) {
  T = T || THREE; if (g.attributes.zona) return; const si = g.attributes.skinIndex, sw = g.attributes.skinWeight, n = si.count, z = new Float32Array(n);
  for (let i = 0; i < n; i++) { let b = 0, w = -1; for (let k = 0; k < 4; k++) { const x = sw.getComponent(i, k); if (x > w) { w = x; b = si.getComponent(i, k); } } const nm = orden[b] || ''; z[i] = /^(brazo|ante|giro|mano|d\d)/.test(nm) ? 1 : /^(muslo|pierna|pie|punta)/.test(nm) ? 2 : 0; }
  g.setAttribute('zona', new T.BufferAttribute(z, 1));
}
// tiñe la ropa por zonas manteniendo el dibujo del tejido: chaquetón (todo de paño) o chaleco (mangas de camisa)
export function tinteRopa(THREE, m, ropa) {
  T = T || THREE; const u = { uTr: { value: col(ropa.pano).multiplyScalar(SOL) }, uMa: { value: col(ropa.capa === 'chaleco' ? ropa.camisa : ropa.pano).multiplyScalar(SOL * (ropa.capa === 'chaleco' ? .9 : 1)) }, uPa: { value: col(ropa.pantalon).multiplyScalar(SOL) } };
  m.color.set(0xffffff); m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float zona;varying float vZo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvZo=zona;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vZo;uniform vec3 uTr,uMa,uPa;').replace('#include <map_fragment>', `#include <map_fragment>
{float l=dot(diffuseColor.rgb,vec3(.3,.59,.11));vec3 t=vZo>1.5?uPa:vZo>.5?uMa:uTr;float k=smoothstep(.05,.45,l);diffuseColor.rgb=mix(diffuseColor.rgb*.6,t*(.55+2.4*l),.88)*(.85+.3*k);}`);
  }; m.customProgramCacheKey = () => 'ropaZonas'; m.needsUpdate = true; return m;
}
// sombreros, boina, bufanda: piezas sueltas colgadas de los huesos. caja: la de la gorra original (cabeza)
export function vestir(THREE, h, J, ropa, caja) {
  T = T || THREE; const out = { mats: [], geos: [], objs: [] }, mat = (c, r = .9) => { const m = new T.MeshStandardMaterial({ color: col(c).multiplyScalar(SOL), roughness: r }); out.mats.push(m); return m; }, malla = (g, m, hueso, x, y, z) => { out.geos.push(g); const o = new T.Mesh(g, m); o.castShadow = true; o.position.set(x - J[hueso].x, y - J[hueso].y, z - J[hueso].z); h[hueso].add(o); out.objs.push(o); return o; };
  const cx = (caja.min.x + caja.max.x) / 2, top = caja.max.y, cz = mez(caja.min.z, caja.max.z, .42);
  if (ropa.gorro === 'boina') { const g = new T.SphereGeometry(.126, 20, 10); g.scale(1, .40, 1.05); const b = malla(g, mat(ropa.fieltro, .95), 'cabeza', cx + .006, top - .05, cz - .03); b.rotation.z = -.10; b.rotation.x = -.10; const p = new T.CylinderGeometry(.004, .006, .02, 6); malla(p, b.material, 'cabeza', cx + .004, top + .0, cz - .03); }
  else if (ropa.gorro === 'sombrero') { const m = mat(ropa.fieltro, .85), cy = top - .012; malla(new T.CylinderGeometry(.098, .106, .105, 24), m, 'cabeza', cx, cy + .03, cz); const a = malla(new T.CylinderGeometry(.205, .205, .009, 32), m, 'cabeza', cx, cy - .022, cz); a.rotation.x = -.04; malla(new T.CylinderGeometry(.1075, .1075, .022, 24), mat(0x161412, .6), 'cabeza', cx, cy - .006, cz); }
  if (ropa.bufanda != null) { const m = mat(ropa.bufanda, 1), t = new T.TorusGeometry(.074, .017, 8, 24); t.rotateX(Math.PI / 2 - .3); t.scale(1, 1.2, 1.3); malla(t, m, 'cuello', J.cuello.x, J.cuello.y - .035, J.cuello.z + .01); const c = new T.BoxGeometry(.07, .26, .016); c.translate(0, -.13, 0); const o = malla(c, m, 'esp2', J.cuello.x + .045, J.cuello.y - .06, J.cuello.z + .085); o.rotation.set(-.12, 0, .06); }
  return out;
}

// ===================== ESQUELETO Y CINEMÁTICA =====================
function prepara(g) {
  const J = {}, padre = {}, orden = [], mallas = []; g.scene.updateMatrixWorld(true); g.scene.traverse(o => { if (o.isSkinnedMesh) mallas.push(o); }); const sk = mallas[0].skeleton;
  for (const b of sk.bones) { J[b.name] = V3().setFromMatrixPosition(b.matrixWorld); padre[b.name] = b.parent?.isBone ? b.parent.name : null; orden.push(b.name); }
  for (const n of ['cadera', 'esp1', 'esp2', 'cuello', 'cabeza', 'clavI', 'brazoI', 'anteI', 'giroI', 'manoI', 'd3aI', 'musloI', 'piernaI', 'pieI', 'puntaI', 'manoD', 'pieD']) if (!J[n]) throw new Error('hueso ' + n);
  const loc = {}; for (const n of orden) loc[n] = padre[n] ? J[n].clone().sub(J[padre[n]]) : J[n].clone();
  const r = { J, padre, orden, loc, inv: sk.boneInverses, mallas: mallas.map(m => [m.geometry, m.material]) }; let caja = null;
  for (const [g, m] of r.mallas) { if (m.name === 'ropa') zonasRopa(g, orden); if (m.name === 'gorra') { g.computeBoundingBox(); caja = g.boundingBox.clone(); } }
  r.caja = caja || new T.Box3(V3(-.09, 1.64, -.05), V3(.09, 1.74, .2)); return r;
}
const _e = [1, 0, 0];
class Cuerpo {
  constructor(r) {
    this.r = r; this.q = {}; this.p = {}; this.h = {}; for (const n of r.orden) { this.q[n] = Q4(); this.p[n] = r.J[n].clone(); const b = new T.Bone(); b.name = n; b.position.copy(r.loc[n]); this.h[n] = b; if (r.padre[n]) this.h[r.padre[n]].add(b); }
    this.raiz = this.h[r.orden[0]]; this.sk = new T.Skeleton(r.orden.map(n => this.h[n]), r.inv);
    this.mano = {}; const J = r.J; for (const L of ['I', 'D']) { const m = J['mano' + L], f = J['d3a' + L].clone().sub(m).normalize(), pl = V3().crossVectors(J['d2a' + L].clone().sub(m), J['d5a' + L].clone().sub(m)).normalize(); if (pl.y > 0) pl.negate(); pl.addScaledVector(f, -pl.dot(f)).normalize(); const ejes = {};
      for (let d = 1; d < 6; d++) for (const k of 'abc') { const n = `d${d}${k}${L}`, v = k === 'c' ? r.loc[n].clone() : r.loc[`d${d}${k === 'a' ? 'b' : 'c'}${L}`].clone(); v.normalize(); ejes[n] = V3().crossVectors(v, d === 1 ? J['d4a' + L].clone().sub(J[n]).addScaledVector(pl, .05).normalize() : pl).normalize(); }
      this.mano[L] = { inv: new T.Matrix4().makeBasis(f, pl, V3().crossVectors(f, pl)).transpose(), puno: J['d3a' + L].clone().sub(m).multiplyScalar(.8).addScaledVector(pl, .03), ejes }; }
    const l = r.loc; this.lp = [l.piernaI.length(), l.pieI.length()]; this.lb = [l.anteI.length(), l.giroI.length() + l.manoI.length()];
    this.a = V3(); this.b = V3(); this.u1 = V3(); this.u2 = V3(); this.e0 = V3(); this.e1 = V3(); this.e2 = V3(); this.M = V3(); this.x = V3(); this.z = V3(); this.m1 = new T.Matrix4(); this.m2 = new T.Matrix4(); this.qt = Q4(); this.qu = Q4(); this.eu = new T.Euler();
  }
  fija(n) { const pa = this.r.padre[n]; return this.p[n].copy(this.r.loc[n]).applyQuaternion(this.q[pa]).add(this.p[pa]); }
  gira(n, x, y = 0, z = 0) { const pa = this.r.padre[n]; this.fija(n); this.q[n].copy(this.q[pa]).multiply(this.qt.setFromEuler(this.eu.set(x, y, z, 'YXZ'))); }
  lleva(n, r, e0, u, e1) { const y = this.a.copy(r).normalize(), x = this.x.copy(e0).addScaledVector(y, -e0.dot(y)).normalize(); this.m1.makeBasis(x, y, this.z.crossVectors(x, y)).transpose(); this.x.copy(e1).addScaledVector(u, -e1.dot(u)).normalize(); this.m2.makeBasis(this.x, u, this.z.crossVectors(this.x, u)); this.q[n].setFromRotationMatrix(this.m2.multiply(this.m1)); }
  dos(n0, l1, l2, meta, polo) { const S = this.fija(n0), d = this.b.subVectors(meta, S); let D = d.length(); d.divideScalar(D || 1); D = lim(D, Math.abs(l1 - l2) + .05, (l1 + l2) * .994); const po = this.a.copy(polo).addScaledVector(d, -polo.dot(d)).normalize(), co = lim((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1), si = Math.sqrt(1 - co * co); this.e1.crossVectors(po, d).normalize(); this.u1.copy(d).multiplyScalar(co).addScaledVector(po, si); this.u2.copy(d).multiplyScalar(D).addScaledVector(this.u1, -l1).normalize(); }
  pierna(L, meta, polo, qp) { const l = this.r.loc, a = 'muslo' + L, b = 'pierna' + L, c = 'pie' + L; this.dos(a, this.lp[0], this.lp[1], meta, polo); this.e0.set(..._e); this.lleva(a, l[b], this.e0, this.u1, this.e1); this.lleva(b, l[c], this.e0, this.u2, this.e1); this.fija(b); this.fija(c); this.q[c].copy(qp); this.fija('punta' + L); this.q['punta' + L].copy(qp); }
  // puno: centro del puño; f: hacia dónde apuntan los dedos; pl: hacia dónde mira la palma; cierra: puño (0 abierta, 1 cerrada); indice: el índice aparte
  brazo(L, s, puno, polo, cierra, f, pl, indice) {
    const r = this.r, l = r.loc, a = 'brazo' + L, b = 'ante' + L, g = 'giro' + L, h = 'mano' + L, K = this.mano[L]; f.normalize(); pl.addScaledVector(f, -pl.dot(f)).normalize(); this.m2.makeBasis(f, pl, this.z.crossVectors(f, pl)).multiply(K.inv); const qm = this.q[h].setFromRotationMatrix(this.m2); this.M.copy(K.puno).applyQuaternion(qm).negate().add(puno);
    this.dos(a, this.lb[0], this.lb[1], this.M, polo); this.e0.crossVectors(l[b], l[g]).normalize(); this.e1.negate(); this.e2.crossVectors(this.u1, this.u2); if (this.e2.lengthSq() > 1e-6) this.e1.copy(this.e2).normalize(); this.lleva(a, l[b], this.e0, this.u1, this.e1); this.lleva(b, l[g], this.e0, this.u2, this.e1); this.fija(b); this.fija(g);
    this.qt.copy(this.q[b]).invert().multiply(qm); const ax = this.a.copy(l[h]).normalize(), tw = dAng(2 * Math.atan2(this.qt.x * ax.x + this.qt.y * ax.y + this.qt.z * ax.z, this.qt.w)); this.q[g].copy(this.q[b]).multiply(this.qu.setFromAxisAngle(ax, tw * .55)); this.fija(h);
    for (let d = 1; d < 6; d++) for (let k = 0; k < 3; k++) { const n = `d${d}${'abc'[k]}${L}`, c = d === 2 && indice !== undefined ? indice : cierra; this.fija(n); this.q[n].copy(this.q[r.padre[n]]).multiply(this.qt.setFromAxisAngle(K.ejes[n], (d === 1 ? [.25, .45, .45][k] * 1.1 : [1.05, 1.45, .95][k]) * c)); }
  }
  aplica() { for (const n of this.r.orden) { const pa = this.r.padre[n]; if (pa) this.h[n].quaternion.copy(this.q[pa]).invert().multiply(this.q[n]); else { this.h[n].quaternion.copy(this.q[n]); this.h[n].position.copy(this.p[n]); } } }
}

// ===================== OBJETOS DE MANO =====================
export function panuelo(THREE) { T = T || THREE; return hazPanuelo(); }
function hazPanuelo() { // pañuelo blanco del juez: tela de 40 cm que ondea con el aire y el brazo
  const g = new T.PlaneGeometry(.30, .30, 6, 6); g.translate(-.15, -.15, 0); const m = new T.MeshStandardMaterial({ color: col(0xf2efe6).multiplyScalar(SOL * 1.15), roughness: .9, side: T.DoubleSide }), u = { uT: { value: 0 }, uA: { value: 1 } };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT,uA;').replace('#include <begin_vertex>', `#include <begin_vertex>
{float d=length(position.xy)*2.6;transformed.z+=sin(uT*9.+position.x*14.-position.y*6.)*.05*d*uA;transformed.y-=d*d*.06*(1.-.6*uA);transformed.x+=sin(uT*7.+position.y*11.)*.02*d*uA;}`); };
  m.customProgramCacheKey = () => 'panuelo'; const o = new T.Mesh(g, m); o.castShadow = true; const qa = Q4(), qb = Q4(), Y = V3(0, 1, 0);
  // cuelga de la mano hacia fuera y abajo, siempre derecho en el mundo (no gira con la muñeca): de lado y hacia atrás, sin tapar la cara
  return { o, u, orienta(cuerpo) { if (!o.visible || !o.parent) return; cuerpo.updateMatrixWorld(true); o.parent.getWorldQuaternion(qa).invert(); cuerpo.getWorldQuaternion(qb); qb.multiply(qa.clone().setFromAxisAngle(Y, -.5)); o.parent.getWorldQuaternion(qa).invert(); o.quaternion.copy(qa.multiply(qb)); }, liberar() { g.dispose(); m.dispose(); } };
}
function hazPrismaticos() {
  const m = new T.MeshStandardMaterial({ color: col(0x1d1c1a).multiplyScalar(SOL), roughness: .5, metalness: .3 }), o = new T.Group(), gs = [];
  for (const s of [1, -1]) { const g = new T.CylinderGeometry(.021, .024, .12, 12); g.rotateX(Math.PI / 2); gs.push(g); const c = new T.Mesh(g, m); c.position.set(s * .034, 0, 0); o.add(c); }
  const pu = new T.BoxGeometry(.05, .016, .03); gs.push(pu); o.add(new T.Mesh(pu, m)); return { o, liberar() { gs.forEach(g => g.dispose()); m.dispose(); } };
}

// ===================== PERSONA =====================
// tipos: galguero (jugador), soltador, juez (a pie), cuadrilla, publico. Todos con la misma API que el galguero de animales.js
const ACCIONES = ['idle', 'andar', 'trotar', 'correr', 'atraillado', 'trailla', 'tirar', 'soltar', 'prismaticos', 'senalar', 'aplaudir', 'gesticular', 'panuelo', 'mirar', 'agachado', 'montado', 'oculta'];
class Humano {
  constructor(r, tipo, op = {}) {
    this.tipo = tipo; this.r = r; this.sem = op.semilla === undefined ? 1 : op.semilla; this.objeto = new T.Group(); this.objeto.name = tipo === 'galguero' ? 'galguero' : 'persona';
    this.ropa = ropaDe(this.sem, op.ropa || (tipo === 'juez' ? { capa: 'chaqueton', gorro: 'sombrero', pano: 0x2e2b28, bufanda: null } : tipo === 'soltador' ? { gorro: 'boina' } : {}));
    this.mats = []; this.geos = []; this.c = new Cuerpo(r); const esc = op.tam || (.95 + azar(this.sem * 2.3) * .09); this.dentro = new T.Group(); this.dentro.scale.setScalar(esc); this.esc = esc; this.objeto.add(this.dentro); this.dentro.add(this.c.raiz);
    const tono = col(op.color === undefined ? 0x9a2020 : op.color), pi = this.ropa.piel;
    for (const [g, m0] of r.mallas) { const m = m0.clone(); if (m.name === 'ropa') tinteRopa(T, m, this.ropa); else if (m.name === 'gorra') m.color.set(this.ropa.fieltro).multiplyScalar(1.6); else if (m.name === 'piel') m.color.setRGB(mez(.86, 1.04, pi), mez(.80, .96, pi), mez(.74, .92, pi)); this.mats.push(m); const s = new T.SkinnedMesh(g, m); s.castShadow = s.receiveShadow = true; s.boundingSphere = new T.Sphere(V3(0, .9, 0), 1.4); s.frustumCulled = true; if (m.name === 'gorra' && this.ropa.gorro !== 'gorra') s.visible = false; this.dentro.add(s); s.bind(this.c.sk, new T.Matrix4()); }
    const v = vestir(T, this.c.h, r.J, this.ropa, r.caja); this.mats.push(...v.mats); this.geos.push(...v.geos);
    // pañuelo de color al cuello (el del jugador: como en el resto del juego), salvo si ya lleva bufanda
    if (this.ropa.bufanda == null && tipo !== 'publico') { const g = new T.TorusGeometry(.078, .017, 8, 20), m = new T.MeshStandardMaterial({ color: tono, roughness: .85 }), o = new T.Mesh(g, m); o.rotation.x = Math.PI / 2 - .35; o.position.set(0, -.028, .004); o.scale.set(1, 1.12, 1.5); o.castShadow = true; this.c.h.cuello.add(o); this.mats.push(m); this.geos.push(g); }
    this.pan = hazPanuelo(); this.c.h.manoD.add(this.pan.o); this.pan.o.position.copy(this.c.mano.D.puno).add(V3(0, .02, 0)); this.pan.o.visible = false;
    this.pri = hazPrismaticos(); this.c.h.cabeza.add(this.pri.o); this.pri.o.position.set(0, .045, .135); this.pri.o.visible = false;
    this.S = {}; this.t = azar(this.sem) * 9; this.fase = azar(this.sem + 1); this.yaw = null; this.pos = V3(); this.extra = V3(); this.acc = ''; this.tAcc = 9; this.ini = true; this.eventos = [];
    this.pies = ['I', 'D'].map((L, i) => ({ L, s: i ? -1 : 1, x: r.J['pie' + L].x * .78, y: r.J['pie' + L].y, z: r.J['pie' + L].z - .01, ancla: V3(), pos: V3(), s0: V3(), apoyo: true, t: 0, cab: 0, c0: 0, fi0: undefined }));
    this.tmp = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(() => V3()); this.qp = Q4(); this.eu = new T.Euler(); this.animar({}, 0);
  }
  sg(k, v, dt, w) { const S = this.S, a = 1 - Math.exp(-dt * w); return S[k] = S[k] === undefined || dt === 0 ? v : S[k] + (v - S[k]) * a; }
  sg3(k, v, dt, w) { const S = this.S; if (!S[k] || dt === 0) S[k] = v.clone(); else S[k].lerp(v, 1 - Math.exp(-dt * w)); return S[k]; }
  animar(est = {}, dt = 1 / 60) {
    dt = lim(dt || 0, 0, .05); const c = this.c, o = this.objeto, e = o.quaternion, yaw = Math.atan2(2 * (e.x * e.z + e.w * e.y), 1 - 2 * (e.x * e.x + e.y * e.y)), h = Math.max(dt, 1e-4), p = o.position, k = this.esc;
    this.eventos.length = 0; let acc = est.accion || 'idle'; if (acc === 'oculta') { o.visible = false; return this; } if (acc === 'trailla') acc = 'atraillado';
    if (this.yaw === null || this.pos.distanceTo(p) > 3) { this.ini = true; this.yaw = yaw; this.pos.copy(p); }
    const vm = Math.hypot(p.x - this.pos.x, p.z - this.pos.z) / h, ve = Math.max(0, est.vel || 0), cinta = dt > 0 && vm < ve * .1 && ve > .2; this.sin = cinta ? (this.sin || 0) + dt : 0; const giro = dt ? dAng(yaw - this.yaw) / h : 0; this.pos.copy(p); this.yaw = yaw;
    if (this.sin > .05) { this.extra.x += Math.sin(yaw) * ve * dt; this.extra.z += Math.cos(yaw) * ve * dt; }
    const qx = p.x + this.extra.x, qz = p.z + this.extra.z, cy = Math.cos(yaw), sy = Math.sin(yaw), H = est.H, suelo = (x, z) => H ? (H(p.x + (x * cy + z * sy) * k, p.z + (-x * sy + z * cy) * k) - p.y) / k : z * Math.tan(est.pendiente || 0),
      aM = (w, q) => { const dx = w.x - qx, dz = w.z - qz; return q.set((dx * cy - dz * sy) / k, (w.y - p.y) / k, (dx * sy + dz * cy) / k); }, aW = (m, q) => q.set(qx + (m.x * cy + m.z * sy) * k, p.y + m.y * k, qz + (-m.x * sy + m.z * cy) * k);
    if (acc !== this.acc) { this.acc = acc; this.tAcc = 0; } this.tAcc += dt; this.t += dt; const t = this.t, ta = this.tAcc, sg = (a, b, w) => this.sg(a, b, dt, w);
    o.visible = true;
    // marcha: la velocidad manda; el paso se alarga y se acelera al correr
    const v = sg('v', this.sin > 0 || Math.abs(vm - ve) > .6 * ve ? ve : vm, 10), anda = v > .15, corre = suave(2.2, 3.6, v), am = sg('am', anda ? 1 : 0, 6), f = .62 + .34 * v * (1 - .25 * corre), ap = mez(.62, .38, corre); if (anda) this.fase = frac(this.fase + f * dt); const F = this.fase;
    // gestos: pesos suaves entre 0 y 1
    const W = n => sg('g_' + n, acc === n ? 1 : 0, acc === n ? 6 : 5), tra = sg('g_tr', acc === 'atraillado' || acc === 'tirar' || acc === 'soltar' ? 1 : 0, 6), pris = W('prismaticos'), sen = W('senalar'), apl = W('aplaudir'), ges = W('gesticular'), pan = W('panuelo'), aga = W('agachado'), mon = W('montado');
    const tens = est.tension !== undefined ? lim(est.tension, 0, 1) : tra * (.35 + .3 * Math.max(0, ruido(t * 1.6, this.sem)) + (acc === 'tirar' ? .35 : 0)), ten = sg('ten', tens, 9), tir = Math.max(0, Math.sin(t * 7.1 + Math.sin(t * 2.3) * 2)) ** 6 * ten; // tirones de los galgos
    // adónde mira
    let mi = 0; const mr = est.mira; if (typeof mr === 'number' && Number.isFinite(mr)) mi = mr; else if (mr && Number.isFinite(mr.x)) { const dx = mr.x - p.x, dz = mr.z - p.z; mi = dAng(Math.atan2(dx, dz) - yaw); } else mi = (ruido(t * .25, this.sem * 3) * .7 + (azar(Math.floor(t / 4.3) + this.sem) - .5) * .6) * (1 - am * .7);
    const mira = sg('mira', lim(mi, -1.6, 1.6), 3.2);
    // ---- tronco: el peso pasa de un pie a otro; en reposo se apoya más en uno
    const J = c.r.J, P = c.p, Q = c.q, paso2 = Math.cos(TAU * 2 * (F - .30)), apoyoPie = (azar(Math.floor(t / 6.1) + this.sem * 7) - .5) * 2 * (1 - am), lado = Math.sin(TAU * (F + .04)) * .024 * am + apoyoPie * .028 * (1 - tra * .5);
    let firme = 0; if (H) { let wsum = 0; for (let i = -4; i <= 4; i++) { const u = Math.cos(i / 4.5 * Math.PI / 2) ** 4; firme += u * suelo(0, i * .2); wsum += u; } firme /= wsum; }
    firme = sg('firme', firme + p.y / k, 14) - p.y / k; if (Math.abs(firme) > .35) { firme = 0; this.S.firme = p.y / k; }
    P.cadera.copy(J.cadera); P.cadera.x = lado; P.cadera.y += firme - .018 + am * (.018 * paso2 - .012 - .05 * corre) - aga * .38 - mon * .1 - ten * .03 - tir * .02; P.cadera.z += .04 * corre - ten * .06 - tir * .03 - aga * .03;
    const resp = Math.sin(t * (1.4 + 1.8 * corre)) * .014, inc = .03 + .16 * corre + .30 * aga - ten * .12 - tir * .05 + ges * .03 * Math.sin(t * 2.1), gtr = -.10 * am * Math.cos(TAU * F);
    Q.cadera.setFromEuler(this.eu.set(inc * .5, gtr + mira * .08 + ten * .25, .035 * am * Math.sin(TAU * F) - apoyoPie * .03, 'YXZ'));
    c.gira('esp1', inc * .35 + resp * .4, -gtr * .7 + mira * .10 - ten * .12, -apoyoPie * .02); c.gira('esp2', inc * .25 - resp + apl * .05, -gtr * .5 + mira * .14 - ten * .08 + sen * mira * .15, -.02 * am * Math.sin(TAU * F));
    c.gira('cuello', -.06 - inc * .3 - aga * .15 + pris * .02, mira * .30, 0); c.gira('cabeza', .02 - inc * .35 + .10 * tra * (1 - pris) - aga * .12 + ges * .06 * Math.sin(t * 3.3) + pris * .10 - pan * .15 + Math.sin(t * .7 + this.sem) * .02 * (1 - am), mira * .36 - (sen > .3 ? 0 : 0), ges * .05 * Math.sin(t * 1.7));
    // ---- piernas: pies anclados al suelo mientras pisan
    let alto = 0; for (const q of this.pies) if (!q.apoyo) alto++;
    for (const q of this.pies) {
      const abre = ten * .06 + aga * .04, nx = q.x + q.s * abre, nz = q.z + (q.s > 0 ? .10 : -.12) * ten + (q.s > 0 ? .14 : -.08) * aga, fi = frac(F + (q.s > 0 ? 0 : .5)), Ta = ap / f, md = v * Ta * .5 / k;
      if (this.ini) { q.pos.set(nx, q.y + suelo(nx, nz), nz); aW(q.pos, q.ancla); q.apoyo = true; }
      const planta = (fu) => { q.apoyo = true; q.t = 0; q.fi0 = undefined; q.pos.y = q.y + suelo(q.pos.x, q.pos.z); aW(q.pos, q.ancla); if (!this.ini) this.eventos.push({ tipo: 'apoyo', pos: aW(q.pos, V3()).setY(p.y + suelo(q.pos.x, q.pos.z) * k), fuerza: fu, dir: yaw, pie: q.L }); };
      let cb = 0;
      if (anda && fi < ap) { if (!q.apoyo) planta(.3 + .5 * corre); aM(q.ancla, q.pos); const u = fi / ap; cb = -.25 * (1 - suave(0, .18, u)) * (1 - corre * .6) + .7 * suave(.62, 1, u); if (cb > 0) { q.pos.y += Math.sin(cb) * .14; q.pos.z += (1 - Math.cos(cb)) * .12; } }
      else if (anda) { if (q.apoyo || q.fi0 === undefined) { if (q.apoyo) aM(q.ancla, q.pos); q.apoyo = false; q.fi0 = Math.min(fi, .95); q.s0.copy(q.pos); q.c0 = q.cab; } const u = lim((fi - q.fi0) / (1 - q.fi0), 0, 1), ee = u * u * (3 - 2 * u), a = giro * Ta * .5, tx = nx * Math.cos(a) + (nz + md) * Math.sin(a), tz = nz + md; q.pos.set(mez(q.s0.x, tx, ee), 0, mez(q.s0.z, tz, ee)); q.pos.y = mez(q.s0.y - suelo(q.s0.x, q.s0.z), q.y, suave(0, .8, u)) + suelo(q.pos.x, q.pos.z) + (.05 + .14 * corre) * campana(u, .38); cb = mez(q.c0, -.25 * (1 - corre * .6), suave(.15, .9, u)) + corre * .45 * campana(u, .3); }
      else { if (q.apoyo) { aM(q.ancla, q.pos); const d = Math.hypot(q.pos.x - nx, q.pos.z - nz); if ((d > .07 || tir > .5 && q.s > 0 && d > .03) && !alto) { q.apoyo = false; q.t = 0; q.s0.copy(q.pos); q.fi0 = undefined; alto++; } } if (!q.apoyo) { if (q.fi0 !== undefined) { q.fi0 = undefined; q.t = 0; q.s0.copy(q.pos); } q.t += dt / .42; const u = lim(q.t, 0, 1), ee = u * u * (3 - 2 * u); q.pos.set(mez(q.s0.x, nx, ee), 0, mez(q.s0.z, nz, ee)); q.pos.y = mez(q.s0.y - suelo(q.s0.x, q.s0.z), q.y, ee) + suelo(q.pos.x, q.pos.z) + .055 * campana(u); if (u >= 1) planta(.15); } }
      q.cab += (cb - q.cab) * (1 - Math.exp(-dt * 30)); if (aga > .3 && q.s < 0 && !anda) { q.cab = mez(q.cab, .7, aga); q.pos.y = q.y + suelo(q.pos.x, q.pos.z) + .10 * aga; }
      const st = q.apoyo ? Math.atan2(suelo(q.pos.x, q.pos.z + .1) - suelo(q.pos.x, q.pos.z - .1), .2) : 0;
      // la cadera no puede quedar más alta de lo que alcanzan las piernas
      const ex = this.tmp[0].copy(c.r.loc['musloI']).setX(q.s * Math.abs(c.r.loc.musloI.x)).applyQuaternion(Q.cadera).add(P.cadera), dh = Math.hypot(ex.x - q.pos.x, ex.z - q.pos.z), lmax = (c.lp[0] + c.lp[1]) * .985, my = Math.sqrt(Math.max(.05, lmax * lmax - dh * dh)); if (ex.y - q.pos.y > my) P.cadera.y -= (ex.y - q.pos.y - my);
      q.st = st;
    }
    for (const q of this.pies) { this.qp.setFromEuler(this.eu.set(q.cab - q.st, q.s * .08, 0, 'YXZ')); c.pierna(q.L, q.pos, this.tmp[1].set(q.s * .12, .15, 1), this.qp); }
    // ---- brazos: péndulo al andar y, encima, cada gesto
    c.fija('clavI'); c.fija('clavD'); c.q.clavI.copy(Q.esp2); c.q.clavD.copy(Q.esp2);
    const ya = this.tmp[2], fd = this.tmp[3], pl = this.tmp[4], po = this.tmp[5], n = this.tmp[6], dy = P.cadera.y - J.cadera.y, sm = 1 - Math.exp(-dt * 16), su = acc === 'soltar' ? ta / .7 : 9;
    for (const L of ['I', 'D']) {
      const s = L === 'I' ? 1 : -1, b = -am * Math.cos(TAU * (F + (s > 0 ? 0 : .5))); let ci = .32 + .45 * corre, ind;
      ya.set(s * (.235 + .02 * corre), .86 + .17 * corre + Math.max(0, b) * .05 + dy, .05 + b * (.20 + .08 * corre) + .14 * corre); fd.set(0, -1, .2 + b * .3 + corre * 1.5); pl.set(-s, 0, .1); po.set(s * .35, -.2, -1);
      const mezcla = (w, x, y, z, fx, fy, fz, px, py, pz, ox, oy, oz, c2) => { if (w <= .001) return; ya.lerp(n.set(x, y + dy, z), w); fd.lerp(n.set(fx, fy, fz), w); pl.lerp(n.set(px, py, pz), w); po.lerp(n.set(ox, oy, oz), w); ci = mez(ci, c2, w); };
      // traílla: la derecha lleva el lazo con los galgos tirando hacia delante; la izquierda recoge la sobra
      if (L === 'D') { const j = tir * .05; let hy = .98 + .04 * ten, hz = .26 + .16 * ten + j, ab = .95; if (su < 1.4) { const a1 = suave(0, .25, su) * (1 - suave(.25, .5, su)), b2 = suave(.25, .5, su) * (1 - suave(.85, 1.35, su)); hy += .10 * a1 + .22 * b2; hz += -.10 * a1 + .25 * b2; ab = mez(.95, .05, b2); } mezcla(tra, -.18, hy, hz, .2, -.2, 1, .8, -.5, 0, -.5, -1, -.5, ab); }
      else mezcla(tra * (1 - suave(0, .3, su < 9 ? su : 0)), .05, .99, .17 + .05 * ten, -.6, -.3, .6, -.3, -.9, 0, .5, -1, -.4, .9);
      // prismáticos a los ojos
      mezcla(pris, s * .062, 1.585, .185, -s * .3, .55, .5, -s, -.1, -.3, s * .7, -1, .1, .55);
      // señalar con la derecha hacia donde mira (el brazo estirado, el índice suelto)
      if (L === 'D' && sen > .001) { const a = lim(mira, -1.3, 1.3), d = n.set(Math.sin(a) * .9 - .25, .08 + .05 * Math.sin(t * 2), Math.cos(a)).normalize(); mezcla(sen, -.18 + d.x * .58, 1.40 + d.y * .58, .02 + d.z * .58, d.x, d.y, d.z, 0, -1, 0, -.6, -.4, -.8, .95); ind = mez(.95, .05, sen); }
      // aplaudir delante del pecho
      if (apl > .001) { const g = Math.abs(Math.sin(t * 7.4 + (s > 0 ? 0 : 0))), sep = .015 + .07 * g; mezcla(apl, s * sep, 1.20 + .02 * g, .30, -s * .25, .65, .65, -s, .15, .1, s * .6, -.6, -.6, .15); }
      // hablar con las manos
      if (ges > .001) { const r1 = ruido(t * 1.3, this.sem * 5 + s * 3), r2 = ruido(t * 1.7, this.sem * 7 + s), r3 = ruido(t * .9, s * 9); mezcla(ges * (L === 'D' ? 1 : .6 + .4 * Math.max(0, r3)), s * (.20 + .08 * r1), 1.04 + .14 * r2, .26 + .10 * r3, -s * .4, .2, 1, -s * .4, .9, .2, s * .6, -1, -.4, .3 + .3 * Math.max(0, r1)); }
      // pañuelo en alto (el juez), que ondea
      if (L === 'D' && pan > .001) { const ag = Math.sin(t * 5.5) * .07; mezcla(pan, -.22 + ag, 1.98, .10, .15, 1, .1, 1, 0, 0, -.6, .3, -.8, .9); }
      // agachado: mano izquierda en la rodilla
      if (L === 'I') mezcla(aga, .16, .62, .30, 0, -.6, 1, -1, 0, 0, .5, -1, -.5, .5);
      ya.y += firme; const Wv = this.sg3('w' + L, ya, dt, 13), Fv = this.sg3('f' + L, fd, dt, 12), Pv = this.sg3('p' + L, pl, dt, 12), Ov = this.sg3('o' + L, po, dt, 12), C = sg('ci' + L, ci, 14), I = ind === undefined ? undefined : sg('in' + L, ind, 14);
      c.brazo(L, s, this.tmp[7].copy(Wv), this.tmp[8].copy(Ov), C, this.tmp[9].copy(Fv), this.tmp[10].copy(Pv), I);
    }
    this.pan.o.visible = pan > .3; this.pan.u.uT.value = t; this.pan.u.uA.value = .4 + .6 * pan; this.pri.o.visible = pris > .75;
    c.aplica(); this.pan.orienta(this.objeto); this.ini = false; return this;
  }
  punto(cual, v) { v = v || V3(); this.objeto.updateMatrixWorld(true); const c = this.c; if (cual === 'cabeza') return v.set(0, .09, .05).applyMatrix4(c.h.cabeza.matrixWorld); if (cual === 'boca') return v.set(0, .02, .11).applyMatrix4(c.h.cabeza.matrixWorld); const L = cual === 'manoI' ? 'I' : 'D'; return v.copy(c.mano[L].puno).applyMatrix4(c.h['mano' + L].matrixWorld); }
  calidad() { }
  liberar() { this.objeto.removeFromParent(); this.mats.forEach(m => m.dispose()); this.geos.forEach(g => g.dispose()); this.pan.liberar(); this.pri.liberar(); this.c.sk.dispose(); }
}

// ===================== GENTE LEJANA =====================
// Público en la linde y cuadrillas a lo lejos: figuras sencillas instanciadas (un solo dibujo para todas) que se
// mueven en el propio sombreador: andar, aplaudir, agitar el brazo, señalar. Cada una con su ropa y su gorro.
function geoFigura() {
  const P = [], N = [], Z = [], I = [], add = (g, zona, parte) => { const b = P.length / 3, p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); Z.push(zona, parte); } const ix = g.index; for (let i = 0; i < ix.count; i++) I.push(b + ix.getX(i)); g.dispose(); };
  const cil = (rt, rb, h, x, y, z, zona, parte, sx = 1, sz = 1) => { const g = new T.CylinderGeometry(rt, rb, h, 8, 1); g.scale(sx, 1, sz); g.translate(x, y, z); add(g, zona, parte); };
  const esf = (r, x, y, z, zona, parte, sy = 1, sz = 1) => { const g = new T.SphereGeometry(r, 10, 7); g.scale(1, sy, sz); g.translate(x, y, z); add(g, zona, parte); };
  // zonas: 0 abrigo, 1 pantalón, 2 piel, 3 gorro, 4 botas. partes: 0 cuerpo, 1 brazo I, 2 brazo D, 3 pierna I, 4 pierna D, 5 cabeza
  cil(.17, .19, .52, 0, 1.18, 0, 0, 0, 1, .72); cil(.155, .17, .14, 0, .92, 0, 0, 0, 1, .7); esf(.17, 0, 1.43, 0, 0, 0, .45, .7);
  for (const s of [1, -1]) { cil(.062, .07, .42, s * .095, .63, 0, 1, s > 0 ? 3 : 4); cil(.05, .055, .38, s * .095, .24, 0, 1, s > 0 ? 3 : 4); cil(.05, .052, .1, s * .095, .05, .03, 4, s > 0 ? 3 : 4, 1, 1.8); cil(.052, .058, .30, s * .215, 1.29, 0, 0, s > 0 ? 1 : 2); cil(.045, .05, .28, s * .225, 1.0, .02, 0, s > 0 ? 1 : 2); esf(.042, s * .228, .83, .03, 2, s > 0 ? 1 : 2, 1.2); }
  cil(.05, .055, .08, 0, 1.53, 0, 2, 5); esf(.105, 0, 1.65, .01, 2, 5, 1.12, 1.05); esf(.112, 0, 1.70, 0, 3, 5, .55, 1.1); { const g = new T.CylinderGeometry(.16, .16, .012, 16); g.translate(0, 1.67, 0); add(g, 3, 6); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('zp', new T.Float32BufferAttribute(Z, 2)); g.setIndex(I); return g;
}
const ACG = { idle: 0, andar: 1, aplaudir: 2, agitar: 3, senalar: 4, correr: 5 };
export function crearGente(THREE, { n = 40, semilla = 1 } = {}) {
  T = T || THREE; const g = geoFigura(), A = new Float32Array(n * 4), B = new Float32Array(n * 4), C = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const r = ropaDe(semilla * 31 + i), c1 = col(r.pano), c2 = col(r.pantalon), sk = mez(.55, .78, r.piel); A.set([c1.r, c1.g, c1.b, ['gorra', 'boina', 'sombrero', 'nada'].indexOf(r.gorro)], i * 4); const ft = col(r.fieltro); B.set([c2.r, c2.g, c2.b, azar(i + semilla) * 6.28], i * 4); C.set([ft.r, ft.g, ft.b, sk], i * 4); }
  g.setAttribute('aRopa', new T.InstancedBufferAttribute(A, 4)); g.setAttribute('aPan', new T.InstancedBufferAttribute(B, 4)); g.setAttribute('aGor', new T.InstancedBufferAttribute(C, 4));
  const acc = new Float32Array(n * 2), aAcc = new T.InstancedBufferAttribute(acc, 2); aAcc.setUsage(T.DynamicDrawUsage); g.setAttribute('aAcc', aAcc);
  const u = { uT: { value: 0 } }, m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: .92 });
  const vtx = `
float ac=aAcc.x,ve=aAcc.y,ph=aPan.w,tt=uT*(1.+.08*sin(ph*3.))+ph,pa=zp.y;vec3 q=position;
float an=sin(tt*(3.2+1.5*ve)),pierna=0.,brazo=0.,lev=0.;
if(ac>.5&&ac<1.5||ac>4.5){pierna=an*(.35+.25*step(4.5,ac));brazo=-an*(.3+.3*step(4.5,ac));}
if(pa>2.5&&pa<4.5){float sg=pa<3.5?1.:-1.;float a=pierna*sg;q.yz=vec2(q.y-.84,q.z);q.yz=vec2(q.y*cos(a)-q.z*sin(a),q.y*sin(a)+q.z*cos(a));q.y+=.84;}
if(pa>.5&&pa<2.5){float sg=pa<1.5?1.:-1.;float a=brazo*sg,b=0.;
 if(ac>1.5&&ac<2.5){a=-1.25;b=sg*(.55-.12*abs(sin(tt*7.)));}
 if(ac>2.5&&ac<3.5&&sg<0.){a=-2.7-.25*sin(tt*6.);b=-.25;}
 if(ac>3.5&&ac<4.5&&sg<0.){a=-1.45;b=-.1;}
 vec3 o=vec3(sg*.215,1.40,0.);q-=o;q.yz=vec2(q.y*cos(a)-q.z*sin(a),q.y*sin(a)+q.z*cos(a));q.xy=vec2(q.x*cos(b)-q.y*sin(b),q.x*sin(b)+q.y*cos(b));q+=o;}
if(pa>4.5){q.x+=sin(tt*.4)*.0;float a=sin(tt*.31)*.4;q.xz=vec2(q.x*cos(a)+q.z*sin(a),-q.x*sin(a)+q.z*cos(a));}
q.y+=abs(an)*.025*step(.5,ac)*step(ac,1.5);q.z+=.06*step(4.5,ac)*(q.y-.9);
transformed=q;
float zo=zp.x;vCo=zo<.5?aRopa.rgb:zo<1.5?aPan.rgb:zo<2.5?vec3(.86,.64,.52)*aGor.w:zo<3.5?aGor.rgb:vec3(.16,.11,.08);
if(zo>2.5&&zo<3.5){float tg=aRopa.w;if(tg>2.5)transformed*=0.;if(tg>.5&&tg<1.5&&pa>5.5)transformed*=0.;if(tg<.5&&pa>5.5)transformed.z+=.06;}`;
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 zp,aAcc;attribute vec4 aRopa,aPan,aGor;uniform float uT;varying vec3 vCo;').replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vtx);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCo;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb*=vCo*' + SOL.toFixed(2) + ';'); };
  m.customProgramCacheKey = () => 'gente';
  const im = new T.InstancedMesh(g, m, n); im.name = 'gente'; im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; const M = new T.Matrix4(), q = Q4(), Y = V3(0, 1, 0), s3 = V3(), p3 = V3();
  for (let i = 0; i < n; i++) im.setMatrixAt(i, M.makeScale(0, 0, 0)); im.count = n;
  return { objeto: im, n,
    // i, x, y, z, rumbo (rad), accion: idle|andar|aplaudir|agitar|senalar|correr, tam
    poner(i, x, y, z, h = 0, accion = 'idle', tam = 1) { if (i < 0 || i >= n) return; im.setMatrixAt(i, M.compose(p3.set(x, y, z), q.setFromAxisAngle(Y, h), s3.setScalar(tam * (.94 + .1 * azar(i * 3.7 + semilla))))); im.instanceMatrix.needsUpdate = true; acc[i * 2] = ACG[accion] ?? 0; acc[i * 2 + 1] = accion === 'correr' ? 1 : 0; aAcc.needsUpdate = true; },
    // reparte n personas en fila (con su desorden) de a a b, mirando a 'mira' {x, z}; H(x, z) da el suelo. Devuelve el siguiente índice libre
    fila(desde, cuantos, a, b, H, mira, accion = 'idle') { let i = desde; for (let k = 0; k < cuantos && i < n; k++, i++) { const u = (k + .5 + (azar(i * 5.1 + semilla) - .5) * .7) / cuantos, x = mez(a.x, b.x, u) + (azar(i * 2.7) - .5) * .8, z = mez(a.z, b.z, u) + (azar(i * 3.9) - .5) * .8, h = mira ? Math.atan2(mira.x - x, mira.z - z) + (azar(i * 1.3) - .5) * .5 : 0; this.poner(i, x, H ? H(x, z) : 0, z, h, Array.isArray(accion) ? accion[Math.floor(azar(i * 7.7) * accion.length)] : accion); } return i; },
    quitar(i) { im.setMatrixAt(i, M.makeScale(0, 0, 0)); im.instanceMatrix.needsUpdate = true; },
    actualizar(dt) { if (!LENTO) u.uT.value += dt; },
    liberar() { im.removeFromParent(); g.dispose(); m.dispose(); im.dispose(); } };
}

// ===================== PÚBLICO =====================
let _r = null;
export const INFO = { tipos: ['galguero', 'soltador', 'juez', 'cuadrilla', 'publico'], acciones: ACCIONES, gente: Object.keys(ACG), alto: 1.74 };
const fabrica = r => ({
  // crear(tipo, {color, semilla, ropa, tam}) -> { objeto, animar(estado, dt), punto('mano'|'manoI'|'cabeza'|'boca', v3), eventos, ropa, liberar() }
  crear: (tipo = 'galguero', op = {}) => r ? new Humano(r, tipo, op) : figuraSuelta(tipo, op),
  crearGente: (op = {}) => crearGente(T, op), ropaDe, INFO, respaldo: !r });
// sin el cuerpo con texturas: una figura sencilla de la gente lejana, con la misma API
function figuraSuelta(tipo, op) {
  const G = crearGente(T, { n: 1, semilla: op.semilla || 1 }), o = new T.Group(); o.name = tipo === 'galguero' ? 'galguero' : 'persona'; o.add(G.objeto); G.poner(0, 0, 0, 0, 0, 'idle'); const v0 = V3();
  return { tipo, objeto: o, eventos: [], ropa: ropaDe(op.semilla || 1), animar(e = {}, dt = 1 / 60) { const a = e.accion || 'idle'; o.visible = a !== 'oculta'; G.poner(0, 0, 0, 0, 0, (e.vel || 0) > 3 ? 'correr' : (e.vel || 0) > .15 ? 'andar' : a === 'aplaudir' ? 'aplaudir' : a === 'panuelo' ? 'agitar' : a === 'senalar' ? 'senalar' : 'idle'); G.actualizar(dt); return this; },
    punto(n, v) { v = v || v0; o.updateMatrixWorld(true); return v.set(n === 'manoI' ? .23 : -.23, n === 'cabeza' || n === 'boca' ? 1.62 : .85, .05).applyMatrix4(o.matrixWorld); }, calidad() { }, liberar() { G.liberar(); o.removeFromParent(); } };
}
export function personajesRespaldo(THREE) { T = THREE; return fabrica(null); }
export async function cargarPersonajes(THREE, { GLTFLoader } = {}, onProgreso = () => { }) {
  T = THREE; if (_r) { onProgreso(1); return fabrica(_r); }
  try { const g = await new Promise((ok, mal) => new GLTFLoader().load(new URL('./assets/galguero.glb', import.meta.url).href, ok, e => e.total && onProgreso(.95 * e.loaded / e.total), mal)); _r = prepara(g); onProgreso(1); return fabrica(_r); }
  catch (e) { console.warn('personajes: figuras sencillas (' + (e?.message || e) + ')'); onProgreso(1); return fabrica(null); }
}
