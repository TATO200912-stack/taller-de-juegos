// Vecinos y brazos en primera persona (MakeHuman, CC0). Un mismo esqueleto con cinemática inversa.
import * as THREE from 'three';
import { GLTFLoader } from './lib/GLTFLoader.js';
import { clone } from './lib/SkeletonUtils.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Qn = () => new THREE.Quaternion(), cl = (x, a, b) => Math.max(a, Math.min(b, x)), carga = new GLTFLoader(), guard = {};
const a = V(), b = V(), c = V(), d = V(), e = V(), f = V(), g = V(), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), q1 = Qn(), q2 = Qn(), q3 = Qn();
export const trae = n => guard[n] ||= carga.loadAsync('gente/' + n + '.glb').then(r => { r.scene.traverse(o => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; const m = o.material; if (m.map) m.map.anisotropy = 8; if (m.name === 'pelo') { m.alphaToCoverage = true; m.alphaTest = .35; } if (m.name === 'ceja' || m.name === 'pestana') { o.castShadow = false; m.depthWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = -2; } if (m.name === 'piel') { m.roughness = .52; } }); return r; });
// lleva la pareja de direcciones (a1, n1) a (b1, n2)
function lleva(q, a1, n1, b1, n2) { const x = e.copy(a1).normalize(), z = f.crossVectors(x, n1).normalize(); m1.makeBasis(x, z, g.crossVectors(x, z)); const X = e.copy(b1).normalize(), Z = f.crossVectors(X, n2).normalize(); m2.makeBasis(X, Z, g.crossVectors(X, Z)); return q.setFromRotationMatrix(m2.multiply(m1.transpose())); }
export class Cuerpo {
  constructor(gltf) {
    this.o = clone(gltf.scene); this.h = {}; this.o.traverse(o => { if (o.isBone) this.h[o.name] = o; }); const J = this.J = {}, ex = gltf.parser.json.extras; this.loc = {}; this.pa = {}; this.q = {}; this.p = {};
    const baja = (o, p) => { const w = p.clone().add(o.position); J[o.name] = w; this.loc[o.name] = o.position.clone(); this.pa[o.name] = o.parent.isBone ? o.parent.name : null; this.q[o.name] = Qn(); this.p[o.name] = w.clone(); o.children.forEach(k => k.isBone && baja(k, w)); }; baja(this.h.cadera, V());
    this.mano = {}; for (const L of ['I', 'D']) { const w = J['mano' + L], fd = J['d3a' + L].clone().sub(w).normalize(), pl = V().crossVectors(J['d2a' + L].clone().sub(w), J['d5a' + L].clone().sub(w)).normalize(); if (L === 'I') pl.negate(); pl.addScaledVector(fd, -pl.dot(fd)).normalize(); const ej = {};
      for (let n = 1; n < 6; n++) for (const k of 'abc') { const x = `d${n}${k}${L}`, s = k === 'c' ? V(...ex.dedos[n + L]) : J[`d${n}${k === 'a' ? 'b' : 'c'}${L}`], v = s.clone().sub(J[x]).normalize(); ej[x] = V().crossVectors(v, n === 1 ? J['d4a' + L].clone().sub(J[x]).addScaledVector(pl, .05).normalize() : pl).normalize(); }
      this.mano[L] = { fd, pl, ej, puno: J['d3a' + L].clone().sub(w).multiplyScalar(.86).addScaledVector(pl, .034), a: J['ante' + L].distanceTo(J['brazo' + L]), b: w.distanceTo(J['ante' + L]) }; }
  }
  sig(n) { const p = this.pa[n]; if (p) { this.p[n].copy(this.loc[n]).applyQuaternion(this.q[p]).add(this.p[p]); this.q[n].copy(this.q[p]); } return this.q[n]; }
  // muñeca en w, dedos hacia fd, palma hacia pl, codo hacia polo, puño cerrado 0..1
  brazo(L, w, fd, pl, polo, puno = .4, pulgar = puno) {
    const M = this.mano[L], nb = 'brazo' + L, na = 'ante' + L, ng = 'giro' + L, nm = 'mano' + L; this.sig('clav' + L); this.sig(nb); const s = this.p[nb], dir = a.copy(w).sub(s); let D = dir.length(); dir.divideScalar(D || 1); D = cl(D, Math.abs(M.a - M.b) + .05, (M.a + M.b) * .985);
    const po = b.copy(polo).addScaledVector(dir, -polo.dot(dir)).normalize(), ca = cl((M.a * M.a + D * D - M.b * M.b) / (2 * M.a * D), -1, 1), u1 = c.copy(dir).multiplyScalar(ca).addScaledVector(po, Math.sqrt(1 - ca * ca)), u2 = d.copy(dir).multiplyScalar(D).addScaledVector(u1, -M.a).normalize(), eje = V().crossVectors(u1, u2).normalize(), r0 = V().crossVectors(this.loc[na], V().copy(this.loc[ng]).add(this.loc[nm])).normalize(), u1c = u1.clone(), u2c = u2.clone();
    lleva(this.q[nb], this.loc[na], r0, u1c, eje); lleva(this.q[na], V().copy(this.loc[ng]).add(this.loc[nm]), r0, u2c, eje); this.p[na].copy(this.loc[na]).applyQuaternion(this.q[nb]).add(s); this.p[ng].copy(this.loc[ng]).applyQuaternion(this.q[na]).add(this.p[na]);
    const P = V().copy(pl).addScaledVector(fd, -pl.dot(fd)).normalize(), qm = lleva(this.q[nm], M.fd, M.pl, V().copy(fd).normalize(), P); q2.copy(this.q[na]).invert().multiply(qm); const ax = a.copy(this.loc[nm]).normalize(); let tw = 2 * Math.atan2(q2.x * ax.x + q2.y * ax.y + q2.z * ax.z, q2.w); tw = Math.atan2(Math.sin(tw), Math.cos(tw)); this.q[ng].copy(this.q[na]).multiply(q3.setFromAxisAngle(ax, tw * .6)); this.p[nm].copy(this.loc[nm]).applyQuaternion(this.q[ng]).add(this.p[ng]);
    for (let n = 1; n < 6; n++) for (let k = 0; k < 3; k++) { const x = `d${n}${'abc'[k]}${L}`; this.sig(x); this.q[x].multiply(q2.setFromAxisAngle(M.ej[x], n === 1 ? [.35, .5, .5][k] * pulgar : [1.05, 1.4, .9][k] * puno * (1 + (n - 3) * .05))); }
  }
  // coge un mango: punto, eje hacia el pulgar y hacia dónde mira la palma
  agarra(L, p, eje, pl, polo, puno = .92) { const t = V().copy(eje).normalize(), P = V().copy(pl).addScaledVector(t, -pl.dot(t)).normalize(), F = L === 'D' ? V().crossVectors(P, t) : V().crossVectors(t, P); lleva(q1, this.mano[L].fd, this.mano[L].pl, F, P); this.brazo(L, V().copy(this.mano[L].puno).applyQuaternion(q1).negate().add(p), F, P, polo, puno); }
  aplica() { for (const n in this.h) { const p = this.pa[n]; if (p) this.h[n].quaternion.copy(q1.copy(this.q[p]).invert().multiply(this.q[n])); else this.h[n].quaternion.copy(this.q[n]); } }
}
export class Vecino extends Cuerpo {
  constructor(gltf, fase) { super(gltf); this.f = fase; this.cab = 0; this.t0 = V(); }
  anima(t, mira) { // respira, cambia el peso y te sigue con la cabeza
    const f = this.f, J = this.J, s = Math.sin(t * .45 + f), r = Math.sin(t * 1.6 + f); for (const n in this.q) this.q[n].identity(); this.q.cadera.setFromEuler(new THREE.Euler(0, s * .03, s * .022)); this.p.cadera.copy(J.cadera); this.p.cadera.x += s * .016;
    const gira = (n, x, y, z) => this.sig(n).multiply(q2.setFromEuler(new THREE.Euler(x, y, z))); gira('esp1', .01, s * .02, -s * .03); gira('esp2', -.012 - r * .008, s * .02, -s * .01); const M = cl(mira, -1.1, 1.1); this.cab += (M - this.cab) * .06; gira('cuello', .03, this.cab * .4, 0); gira('cabeza', Math.sin(t * .8 + f) * .025, this.cab * .5, s * .03);
    for (const [L, k] of [['I', 1], ['D', -1]]) { const h = this.p.cadera, jarras = Math.sin(f * 9.7) > .35 && k > 0, w = jarras ? V(k * .215, h.y + .1, h.z - .02) : V(k * (J.brazoI.x + .05 + s * .004), h.y - .07 + r * .002, h.z + .045 + Math.sin(t * .7 + f + k) * .008); this.brazo(L, w, jarras ? V(-k * .75, -.35, .5) : V(-k * .04, -1, .16), jarras ? V(-k * .5, -.3, -.7) : V(-k, 0, -.4), V(k * .45, 0, -1), jarras ? .15 : .34, .3); }
    for (const [L, k] of [['I', 1], ['D', -1]]) { const n = 'muslo' + L, p = this.sig(n) && this.p[n], pie = J['pie' + L], A = J['pierna' + L].distanceTo(J[n]), B = pie.distanceTo(J['pierna' + L]), dir = V().copy(pie).sub(p), D = Math.min(dir.length(), (A + B) * .9995); dir.normalize(); const po = V(k * .12, 0, 1).addScaledVector(dir, -V(k * .12, 0, 1).dot(dir)).normalize(), ca = cl((A * A + D * D - B * B) / (2 * A * D), -1, 1), u1 = V().copy(dir).multiplyScalar(ca).addScaledVector(po, Math.sqrt(1 - ca * ca)), u2 = V().copy(dir).multiplyScalar(D).addScaledVector(u1, -A).normalize(), X = V(1, 0, 0); lleva(this.q[n], this.loc['pierna' + L], X, u1, X); this.p['pierna' + L].copy(this.loc['pierna' + L]).applyQuaternion(this.q[n]).add(p); lleva(this.q['pierna' + L], this.loc['pie' + L], X, u2, X); this.sig('pie' + L); this.q['pie' + L].identity(); this.sig('punta' + L); }
    this.aplica(); this.h.cadera.position.copy(this.p.cadera);
  }
}
