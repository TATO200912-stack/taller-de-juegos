// ===================== GALGUERO Y MANOS EN PRIMERA PERSONA =====================
const DEDOS = [1, 2, 3, 4, 5];
function preparaPersona(g) {
  const J = {}, padre = {}, orden = [], mallas = []; g.scene.updateMatrixWorld(true); g.scene.traverse(o => { if (o.isSkinnedMesh) mallas.push(o); });
  for (const b of mallas[0].skeleton.bones) { const p = new T3.Vector3().setFromMatrixPosition(b.matrixWorld); J[b.name] = [p.x, p.y, p.z]; padre[b.name] = b.parent && b.parent.isBone ? b.parent.name : null; orden.push(b.name); }
  return { J, padre, orden, inv: mallas[0].skeleton.boneInverses, mallas: mallas.map(m => ({ geo: m.geometry, mat: m.material })), ex: g.parser.json.extras };
}
// Esqueleto humano con cinemática inversa de brazos y piernas. x>0 = izquierda de la persona (I), x<0 = derecha (D)
class Cuerpo {
  constructor(r) {
    this.r = r; this.h = creaHuesos(r); this.J = {}; for (const n in r.J) this.J[n] = new T3.Vector3(...r.J[n]); this.loc = {}; for (const n of r.orden) this.loc[n] = r.padre[n] ? this.J[n].clone().sub(this.J[r.padre[n]]) : this.J[n].clone();
    this.q = {}; for (const n of r.orden) this.q[n] = new T3.Quaternion(); this.p = {}; for (const n of r.orden) this.p[n] = this.J[n].clone(); this.mano = {};
    for (const L of ['I', 'D']) { const J = this.J, f0 = J['d3a' + L].clone().sub(J['mano' + L]).normalize(), p0 = new T3.Vector3().crossVectors(J['d2a' + L].clone().sub(J['mano' + L]), J['d5a' + L].clone().sub(J['mano' + L])).normalize(); if (p0.y > 0) p0.negate(); p0.addScaledVector(f0, -p0.dot(f0)).normalize(); const inv = new T3.Matrix4().makeBasis(f0, p0, new T3.Vector3().crossVectors(f0, p0)).transpose(), ejes = {};
      for (const d of DEDOS) for (const k of 'abc') { const n = `d${d}${k}${L}`, sig = k === 'c' ? new T3.Vector3(...r.ex.dedos[d + L]) : J[`d${d}${k === 'a' ? 'b' : 'c'}${L}`], v = sig.clone().sub(J[n]).normalize(); ejes[n] = new T3.Vector3().crossVectors(v, d === 1 ? J['d4a' + L].clone().sub(J[n]).addScaledVector(p0, .05).normalize() : p0).normalize(); }
      const c = J['d3a' + L].clone().sub(J['mano' + L]).multiplyScalar(.80).addScaledVector(p0, .030); this.mano[L] = { inv, ejes, puno: c, f0, p0, cierra: .3, a: J['ante' + L].distanceTo(J['brazo' + L]), b: J['mano' + L].distanceTo(J['ante' + L]) }; }
    this.pa = this.J.piernaI.distanceTo(this.J.musloI); this.pb = this.J.pieI.distanceTo(this.J.piernaI); this.q0 = new T3.Quaternion();
  }
  sigue(n, x = 0, y = 0, z = 0) { const pa = this.r.padre[n], q = this.q[n]; if (pa) { this.p[n].copy(this.loc[n]).applyQuaternion(this.q[pa]).add(this.p[pa]); q.copy(this.q[pa]); } else q.identity(); if (x || y || z) q.multiply(_q2.setFromEuler(_e.set(x, y, z, 'YXZ'))); return q; }
  // brazo: muñeca en w (Vector3), dedos hacia f, palma hacia pl; codo hacia polo
  brazo(L, w, f, pl, polo) {
    const M = this.mano[L], nb = 'brazo' + L, na = 'ante' + L, ng = 'giro' + L, nm = 'mano' + L; this.sigue(nb); const s = this.p[nb], dir = _a.copy(w).sub(s); let d = dir.length(); dir.multiplyScalar(1 / Math.max(d, 1e-5)); const mx = (M.a + M.b) * .985; d = lim(d, Math.abs(M.a - M.b) + .06, mx);
    const po = _b.copy(polo).addScaledVector(dir, -polo.dot(dir)).normalize(), ca = lim((M.a * M.a + d * d - M.b * M.b) / (2 * M.a * d), -1, 1), sa = Math.sqrt(1 - ca * ca), u1 = _c.copy(dir).multiplyScalar(ca).addScaledVector(po, sa), u2 = _d.copy(dir).multiplyScalar(d).addScaledVector(u1, -M.a).normalize(), eje = _g.crossVectors(u1, u2); if (eje.lengthSq() < 1e-6) eje.crossVectors(dir, po); eje.normalize();
    const r1 = _h.copy(this.loc[na]), r2 = _l.copy(this.loc[ng]), r0 = _m.crossVectors(r1, r2).normalize(); gira2(this.q[nb], r1, r0, u1, eje); gira2(this.q[na], r2, r0, u2, eje);
    this.p[na].copy(this.loc[na]).applyQuaternion(this.q[nb]).add(s); this.p[ng].copy(this.loc[ng]).applyQuaternion(this.q[na]).add(this.p[na]);
    const F = _a.copy(f).normalize(), P = _b.copy(pl).addScaledVector(F, -pl.dot(F)).normalize(); _m1.makeBasis(F, P, _c.crossVectors(F, P)).multiply(M.inv); const qm = this.q[nm].setFromRotationMatrix(_m1);
    // la mitad del giro de la muñeca lo da el antebrazo
    _q2.copy(this.q[na]).invert().multiply(qm); const ax = _d.copy(this.loc[nm]).normalize(), pr = _q2.x * ax.x + _q2.y * ax.y + _q2.z * ax.z; let tw = 2 * Math.atan2(pr, _q2.w); tw = dAng(tw); this.q[ng].copy(this.q[na]).multiply(_q3.setFromAxisAngle(ax, tw * .55)); this.p[nm].copy(this.loc[nm]).applyQuaternion(this.q[ng]).add(this.p[ng]); this.dedos(L, M.cierra);
  }
  dedos(L, c, indice) { const M = this.mano[L]; for (const d of DEDOS) for (let k = 0; k < 3; k++) { const n = `d${d}${'abc'[k]}${L}`, x = d === 1 ? [.25, .45, .45][k] * c * 1.1 : [1.05, 1.45, .95][k] * (d === 2 && indice !== undefined ? indice : c); this.sigue(n); this.q[n].multiply(_q2.setFromAxisAngle(M.ejes[n], x)); } }
  puno(L, v) { return v.copy(this.mano[L].puno).applyQuaternion(this.q['mano' + L]).add(this.p['mano' + L]); }
  pierna(L, tob, giroPie, cabeceo) { // tob: tobillo; la rodilla siempre hacia delante
    const nm = 'muslo' + L, np = 'pierna' + L, ne = 'pie' + L; this.sigue(nm); const s = this.p[nm], dir = _a.copy(tob).sub(s); let d = dir.length(); dir.multiplyScalar(1 / Math.max(d, 1e-5)); const mx = this.pa + this.pb, x0 = mx * .955; if (d > x0) d = mx * .998 - (mx * .998 - x0) * Math.exp(-(d - x0) / (mx * .998 - x0)); d = Math.max(d, mx * .42);
    const lat = _b.set(1, 0, 0).applyQuaternion(_q3.setFromAxisAngle(_Y, giroPie * .6)); lat.addScaledVector(dir, -lat.dot(dir)).normalize(); const po = _c.crossVectors(dir, lat), ca = lim((this.pa ** 2 + d * d - this.pb ** 2) / (2 * this.pa * d), -1, 1), sa = Math.sqrt(1 - ca * ca), u1 = _d.copy(dir).multiplyScalar(ca).addScaledVector(po, sa), u2 = _g.copy(dir).multiplyScalar(d).addScaledVector(u1, -this.pa).normalize();
    orienta(this.q[nm], this.loc[np], u1, lat); orienta(this.q[np], this.loc[ne], u2, lat); this.p[np].copy(this.loc[np]).applyQuaternion(this.q[nm]).add(s); this.p[ne].copy(this.loc[ne]).applyQuaternion(this.q[np]).add(this.p[np]); this.q[ne].setFromEuler(_e.set(cabeceo, giroPie, 0, 'YXZ')); this.sigue('punta' + L, -Math.max(0, cabeceo) * .75);
  }
  aplica() { const q = this.q, pd = this.r.padre; for (const n of this.r.orden) { const pa = pd[n]; if (pa) this.h[n].quaternion.copy(q[pa]).invert().multiply(q[n]); else this.h[n].quaternion.copy(q[n]); } this.h.cadera.position.copy(this.p.cadera); }
}
const _m9 = () => new T3.Matrix4();
function gira2(q, r, e0, u, e1) { // lleva la dirección r y el eje e0 (reposo) a u y e1
  const y0 = _v1.copy(r).normalize(), x0 = _x1.copy(e0).addScaledVector(y0, -e0.dot(y0)).normalize(); _m1.makeBasis(x0, y0, _z1.crossVectors(x0, y0)).transpose(); const x = _x1.copy(e1).addScaledVector(u, -e1.dot(u)).normalize(); _m2.makeBasis(x, u, _z1.crossVectors(x, u)); q.setFromRotationMatrix(_m2.multiply(_m1));
}
const seg = (o, k, v, dt, w) => { const a = 1 - Math.exp(-dt * w); return o[k] = o[k] === undefined || dt === 0 ? v : o[k] + (v - o[k]) * a; };
const V3 = (x, y, z) => new T3.Vector3(x, y, z);

class Galguero {
  constructor(r, op = {}) {
    this.tipo = 'galguero'; this.objeto = new T3.Group(); this.objeto.name = 'galguero'; this.dentro = new T3.Group(); this.objeto.add(this.dentro); const az = mulberry(((op.semilla === undefined ? 1 : op.semilla) * 6151 + 5) | 0); this.sem = az() * 6; this.r = r; this.mats = [];
    if (!r) { this.respaldo(op); return; }
    this.c = new Cuerpo(r); this.dentro.add(this.c.h.cadera); const sk = new T3.Skeleton(r.orden.map(n => this.c.h[n]), r.inv), tono = new T3.Color(op.color === undefined ? 0x9a2020 : op.color), escala = .97 + az() * .06; this.dentro.scale.setScalar(escala); this.esc = escala;
    for (const m of r.mallas) { const mat = m.mat.clone(); if (mat.name === 'ropa') mat.color.setHSL(.10 + az() * .2, .10 + az() * .12, .70 + az() * .22); if (mat.name === 'gorra') mat.color.setHSL(.09 + az() * .06, .12, .62 + az() * .3); this.mats.push(mat); const s = new T3.SkinnedMesh(m.geo, mat); s.castShadow = s.receiveShadow = true; s.boundingSphere = new T3.Sphere(V3(0, .9, 0), 1.4); this.dentro.add(s); s.bind(sk, _m9()); }
    // pañuelo del color de la collera, al cuello
    const pn = new T3.Mesh(new T3.TorusGeometry(.078, .017, 8, 20), new T3.MeshStandardMaterial({ color: tono, roughness: .85 })); pn.rotation.x = Math.PI / 2 - .35; pn.position.set(0, -.028, .004); pn.scale.set(1, 1.12, 1.5); pn.castShadow = true; this.c.h.cuello.add(pn); this.mats.push(pn.material); this.propias = [pn.geometry];
    this.vuelta = creaVuelta(); this.c.h.manoD.add(this.vuelta.o); this.vuelta.o.position.copy(this.c.mano.D.puno); this.prisma = creaPrismaticos(); this.c.h.cabeza.add(this.prisma.o); this.prisma.o.visible = false;
    this.S = {}; this.pies = ['I', 'D'].map((L, i) => ({ L, s: i ? -1 : 1, x: this.c.J['pie' + L].x * .72, y: this.c.J['pie' + L].y, z: this.c.J['pie' + L].z, ancla: V3(), pos: V3(), s0: V3(), apoyo: true, t: 0, cab: 0, c0: 0 })); this.fase = this.sem % 1; this.t = this.sem; this.yaw = null; this.v = 0; this.pos = V3(); this.extra = V3(); this.acc = ''; this.tAcc = 9; this.amp = 0; this.ini = true; this.animar({}, 0);
  }
  animar(est = {}, dt = 0) {
    if (!this.r) return this.animaRespaldo(est, dt); dt = lim(dt, 0, .05); const c = this.c, S = this.S, o = this.objeto, e = o.quaternion, yaw = Math.atan2(2 * (e.x * e.z + e.w * e.y), 1 - 2 * (e.x * e.x + e.y * e.y)), h = Math.max(dt, 1e-4), p = o.position;
    if (this.yaw === null || this.pos.distanceTo(p) > 3) { this.ini = true; this.yaw = yaw; this.pos.copy(p); } const vm = Math.hypot(p.x - this.pos.x, p.z - this.pos.z) / h, ve = Math.max(0, est.vel || 0), cinta = dt > 0 && vm < ve * .1 && ve > .2; this.sin = cinta ? (this.sin || 0) + dt : 0; const giro = dt ? dAng(yaw - this.yaw) / h : 0; this.pos.copy(p); this.yaw = yaw; if (this.sin > .05) { this.extra.x += Math.sin(yaw) * ve * dt; this.extra.z += Math.cos(yaw) * ve * dt; }
    const qx = p.x + this.extra.x, qz = p.z + this.extra.z, cy = Math.cos(yaw), sy = Math.sin(yaw), H = est.H, k = this.esc, suelo = (x, z) => H ? (H(p.x + (x * cy + z * sy) * k, p.z + (-x * sy + z * cy) * k) - p.y) / k : z * Math.tan(est.pendiente || 0), aM = (w, q) => { const dx = w.x - qx, dz = w.z - qz; return q.set((dx * cy - dz * sy) / k, (w.y - p.y) / k, (dx * sy + dz * cy) / k); }, aW = (m, q) => q.set(qx + (m.x * cy + m.z * sy) * k, p.y + m.y * k, qz + (-m.x * sy + m.z * cy) * k);
    this.t += dt; let acc = est.accion || 'idle'; if (acc !== this.acc) { this.acc = acc; this.tAcc = 0; } this.tAcc += dt; const v = seg(S, 'v', this.sin > 0 || Math.abs(vm - ve) > .6 * ve ? ve : vm, dt, 10), anda = v > .12, corre = suave(2.2, 3.4, v), am = seg(S, 'am', anda ? 1 : 0, dt, 7), t = this.t;
    const f = .62 + .34 * v * (1 - .25 * corre), ap = mezcla(.62, .36, corre); if (anda) this.fase = frac(this.fase + f * dt); const F = this.fase, agacha = seg(S, 'ag', acc === 'agachado' ? 1 : 0, dt, 5), ten = seg(S, 'ten', lim(est.tension || 0, 0, 1), dt, 9), fat = lim(est.fatiga || 0, 0, 1), paso2 = Math.cos(TAU * 2 * (F - .30));
    // tronco
    const lado = Math.sin(TAU * (F + .04)) * .022 * am + Math.sin(t * .4) * .012 * (1 - am), baja = seg(S, 'baja', 0, dt, 5) || 0; c.p.cadera.copy(c.J.cadera); c.p.cadera.x = lado; c.p.cadera.y += suelo(0, 0) - .022 + am * (.016 * paso2 - .012 - .035 * corre) - agacha * .36; c.p.cadera.z += -.02 * agacha - ten * .05 + .03 * corre;
    c.sigue('cadera', .04 + .10 * corre + .32 * agacha - ten * .07, -.10 * am * Math.cos(TAU * F), .035 * am * Math.sin(TAU * F)); const re = Math.sin(t * (1.5 + 2 * fat)) * .012; c.sigue('esp1', .02 + .10 * agacha + re * .5, .08 * am * Math.cos(TAU * F), 0); c.sigue('esp2', .02 + .06 * corre + .08 * agacha - re, .10 * am * Math.cos(TAU * F), -.02 * am * Math.sin(TAU * F));
    const mira = seg(S, 'mira', est.mira !== undefined ? lim(est.mira, -1.1, 1.1) : Math.sin(t * .31 + this.sem) * .25 * (1 - am * .6), dt, 3), pris = seg(S, 'pris', acc === 'prismaticos' ? 1 : 0, dt, 6); c.sigue('cuello', -.05 - .22 * agacha, mira * .4, 0); c.sigue('cabeza', .02 - .15 * agacha + (acc === 'atraillado' ? .06 : 0), mira * .6, 0);
    // piernas: pies anclados al suelo
    let alto = 0; for (const q of this.pies) if (!q.apoyo) alto++;
    for (const q of this.pies) {
      const nx = q.x + (agacha ? q.s * .03 * agacha : 0), nz = q.z + (q.s > 0 ? .16 : -.10) * agacha, fi = frac(F + (q.s > 0 ? 0 : .5)), Ta = ap / f, md = v * Ta * .5 / k; if (this.ini) { q.pos.set(nx, q.y + suelo(nx, nz), nz); aW(q.pos, q.ancla); q.apoyo = true; }
      const planta = () => { q.apoyo = true; q.t = 0; q.fi0 = undefined; q.pos.y = q.y + suelo(q.pos.x, q.pos.z); aW(q.pos, q.ancla); }; let cb = 0;
      if (anda && fi < ap && !q.salta) { if (!q.apoyo) planta(); aM(q.ancla, q.pos); const u = fi / ap; cb = -.30 * (1 - suave(0, .16, u)) * (1 - corre * .7) + .75 * suave(.60, 1, u); const y1 = cb > 0 ? Math.sin(cb) * .145 : 0; q.pos.y += y1; q.pos.z += cb > 0 ? (1 - Math.cos(cb)) * .14 : 0; q.p1 = 1; }
      else if (anda) { if (q.apoyo || q.fi0 === undefined) { if (q.apoyo) aM(q.ancla, q.pos); q.apoyo = false; q.fi0 = Math.min(fi, .95); q.s0.copy(q.pos); if (q.p1) { q.s0.y += Math.sin(.75) * .145; q.s0.z += .037; } q.p1 = 0; q.c0 = q.cab; } const u = lim((fi - q.fi0) / (1 - q.fi0), 0, 1), e = u * u * (3 - 2 * u), a = giro * Ta * .5, tx = nx * Math.cos(a) + (nz + md) * Math.sin(a), tz = nz + md; q.pos.set(mezcla(q.s0.x, tx, e), 0, mezcla(q.s0.z, tz, e)); q.pos.y = mezcla(q.s0.y - suelo(q.s0.x, q.s0.z), q.y, suave(0, .8, u)) + suelo(q.pos.x, q.pos.z) + (.035 + .16 * corre) * campana(u, .35); cb = mezcla(q.c0, -.30 * (1 - corre * .7), suave(.15, .9, u)) + corre * .5 * campana(u, .3); if (fi < ap && fi > .3) q.salta = false; }
      else { if (q.apoyo) { aM(q.ancla, q.pos); const d = Math.hypot(q.pos.x - nx, q.pos.z - nz); if (d > .06 && !alto) { q.apoyo = false; q.t = 0; q.s0.copy(q.pos); q.fi0 = undefined; alto++; } } if (!q.apoyo) { if (q.fi0 !== undefined) { q.fi0 = undefined; q.t = 0; q.s0.copy(q.pos); } q.t += dt / .38; const u = lim(q.t, 0, 1), e = u * u * (3 - 2 * u); q.pos.set(mezcla(q.s0.x, nx, e), 0, mezcla(q.s0.z, nz, e)); q.pos.y = mezcla(q.s0.y - suelo(q.s0.x, q.s0.z), q.y, e) + suelo(q.pos.x, q.pos.z) + .05 * campana(u); if (u >= 1) planta(); } }
      q.cab += (cb - q.cab) * (1 - Math.exp(-dt * 30)); const st = q.apoyo ? Math.atan2(suelo(q.pos.x, q.pos.z + .1) - suelo(q.pos.x, q.pos.z - .1), .2) : 0; if (agacha > .3 && q.s < 0 && !anda) { q.cab = mezcla(q.cab, .75, agacha); q.pos.y = q.y + suelo(q.pos.x, q.pos.z) + .10 * agacha; } c.pierna(q.L, q.pos, q.s * .10, q.cab - st);
    }
    this.ini = false;
    // brazos
    c.sigue('clavI'); c.sigue('clavD'); const est2 = (acc === 'atraillado' || acc === 'soltar') ? 1 : 0, tr = seg(S, 'tr', est2, dt, 7), su = acc === 'soltar' ? this.tAcc / .7 : 9;
    for (const L of ['I', 'D']) {
      const s = L === 'I' ? 1 : -1, b = am * Math.cos(TAU * (F + (s > 0 ? 0 : .5))) * -1, w = _w1, fd = _w2, pl = _w3, po = _w4; // péndulo opuesto a la pierna del mismo lado
      w.set(s * (.245 + .02 * corre), .835 + .19 * corre - agacha * .28 + Math.max(0, b) * .05, .06 + b * (.21 + .06 * corre) + .14 * corre + .25 * agacha); fd.set(0, -1, .22 + b * .3 + corre * 1.6); pl.set(-s, 0, .15); po.set(s * .35, -.25, -1); let ci = .34 + .4 * corre;
      if (L === 'D' && tr > .01) { let hx = -.23, hy = 1.0, hz = .27; const j = Math.sin(t * 8.3) * .012 * ten; hx += .02 * ten; hy += .05 * ten + j; hz += .17 * ten; let ab = .95; if (su < 1.4) { const a = suave(0, .25, su) * (1 - suave(.25, .5, su)), b2 = suave(.25, .5, su) * (1 - suave(.85, 1.35, su)); hy += .10 * a + .16 * b2; hz += -.12 * a + .27 * b2; ab = mezcla(.95, .08, b2); } w.lerp(_n.set(hx, hy, hz), tr); fd.lerp(_n.set(.25, -.15, 1), tr); pl.lerp(_n.set(.75, -.55, 0), tr); po.lerp(_n.set(-.5, -1, -.5), tr); ci = mezcla(ci, ab, tr); }
      if (pris > .01) { w.lerp(_n.set(s * .085, 1.565, .245), pris); fd.lerp(_n.set(-s * .35, .75, .25), pris); pl.lerp(_n.set(-s, -.1, -.35), pris); po.lerp(_n.set(s * .7, -1, .1), pris); ci = mezcla(ci, .55, pris); }
      w.y += suelo(0, 0) + (c.p.cadera.y - c.J.cadera.y - suelo(0, 0)) * .8 * (1 - 0); c.mano[L].cierra = seg(S, 'ci' + L, ci, dt, 16); const W = seg3(S, 'w' + L, w, dt, 15), FF = seg3(S, 'f' + L, fd, dt, 14), PP = seg3(S, 'p' + L, pl, dt, 14), OO = seg3(S, 'o' + L, po, dt, 14); c.brazo(L, W, FF, PP, OO);
    }
    this.prisma.o.visible = pris > .75; this.vuelta.o.visible = tr > .4 && !(su > .45 && su < 1.4); c.aplica();
  }
  punto(cual, v) { v = v || V3(); this.objeto.updateMatrixWorld(true); if (!this.r) return v.set(-.3, cual === 'cabeza' ? 1.65 : .98, .25).applyMatrix4(this.objeto.matrixWorld); if (cual === 'cabeza') return v.set(0, .09, .05).applyMatrix4(this.c.h.cabeza.matrixWorld); return v.copy(this.c.mano[cual === 'manoI' ? 'I' : 'D'].puno).applyMatrix4(this.c.h[cual === 'manoI' ? 'manoI' : 'manoD'].matrixWorld); }
  liberar() { this.objeto.removeFromParent(); for (const m of this.mats) m.dispose(); if (this.propias) for (const g of this.propias) g.dispose(); if (this.vuelta) { this.vuelta.libera(); this.prisma.libera(); } }
  // respaldo sin descargas: figura de volúmenes sencillos
  respaldo(op) {
    const M = (c, r = .9) => { const m = new T3.MeshStandardMaterial({ color: c, roughness: r }); this.mats.push(m); return m; }, ch = M(0x4d5540), pa = M(0x4a3a28), pi = M(0xb98a6a, .7), bo = M(0x3a2a1c), go = M(0x5a5140), pn = M(op.color === undefined ? 0x9a2020 : op.color); this.propias = []; const cil = (p, a, b, l, m, x, y, z, sz = 1) => { const g = new T3.CylinderGeometry(a, b, l, 12), o = new T3.Mesh(g, m); this.propias.push(g); o.position.set(x, y, z); o.scale.z = sz; o.castShadow = true; p.add(o); return o; }, esf = (p, r, m, x, y, z, sy = 1) => { const g = new T3.SphereGeometry(r, 14, 10), o = new T3.Mesh(g, m); this.propias.push(g); o.position.set(x, y, z); o.scale.y = sy; o.castShadow = true; p.add(o); return o; };
    const D = this.dentro; cil(D, .19, .20, .58, ch, 0, 1.16, 0, .62); esf(D, .19, ch, 0, 1.44, 0, .35); cil(D, .055, .06, .1, pi, 0, 1.52, 0); cil(D, .075, .085, .05, pn, 0, 1.49, .01); esf(D, .098, pi, 0, 1.63, .01, 1.2); cil(D, .118, .112, .045, go, 0, 1.70, .01); cil(D, .07, .118, .035, go, 0, 1.735, .0); cil(D, .10, .10, .012, go, 0, 1.685, .06);
    this.mi = [1, -1].map(s => { const l = new T3.Group(); l.position.set(s * .10, .92, 0); cil(l, .085, .062, .44, pa, 0, -.21, 0); const k = new T3.Group(); k.position.y = -.42; cil(k, .062, .05, .42, pa, 0, -.2, 0); cil(k, .05, .055, .1, bo, 0, -.43, .0); const g = new T3.BoxGeometry(.09, .07, .26), b = new T3.Mesh(g, bo); this.propias.push(g); b.position.set(0, -.465, .05); b.castShadow = true; k.add(b); l.add(k); D.add(l); return [l, k]; });
    this.br = [1, -1].map(s => { const l = new T3.Group(); l.position.set(s * .22, 1.42, 0); cil(l, .058, .048, .32, ch, 0, -.15, 0); const k = new T3.Group(); k.position.y = -.3; cil(k, .046, .04, .26, ch, 0, -.12, 0); esf(k, .045, pi, 0, -.28, 0, 1.3); l.add(k); D.add(l); return [l, k]; }); this.t = 0; this.animaRespaldo({}, 0);
  }
  animaRespaldo(e, dt) { const v = e.vel || 0; this.t += dt * (3.4 + v * 1.6) * (v > .1 ? 1 : 0); const a = Math.min(.75, v * .36), s = Math.sin(this.t); this.mi.forEach(([l, k], i) => { const q = i ? -s : s; l.rotation.x = q * a; k.rotation.x = Math.max(0, i ? -Math.cos(this.t) : Math.cos(this.t)) * a * 1.5; }); this.br.forEach(([l, k], i) => { const t = i && (e.accion === 'atraillado' || e.accion === 'soltar'); l.rotation.x = t ? -.35 : (i ? s : -s) * a; k.rotation.x = t ? -.9 : -.15 - a * .4; }); }
}
let _w1, _w2, _w3, _w4, _w5, _Y;
const seg3 = (S, k, v, dt, w) => { let o = S[k]; if (!o) o = S[k] = v.clone(); else if (dt > 0) o.lerp(v, 1 - Math.exp(-dt * w)); return o; };
function preparaVec() { if (_Y) return; _w1 = V3(); _w2 = V3(); _w3 = V3(); _w4 = V3(); _w5 = V3(); _Y = V3(0, 1, 0); }

// vuelta de la trailla en el puño
function creaVuelta() { const o = new T3.Group(), g = new T3.TorusGeometry(.031, .0048, 7, 22), m = new T3.MeshStandardMaterial({ color: 0x6a4425, roughness: .85 }); for (let i = 0; i < 3; i++) { const t = new T3.Mesh(g, m); t.position.set((i - 1) * .011, 0, 0); t.rotation.set(.15 * (i - 1), Math.PI / 2 + .12 * (i - 1), 0); t.castShadow = true; o.add(t); } return { o, libera() { g.dispose(); m.dispose(); } }; }
function creaPrismaticos() {
  const o = new T3.Group(), geos = [], neg = new T3.MeshStandardMaterial({ color: 0x15171a, roughness: .55 }), gom = new T3.MeshStandardMaterial({ color: 0x23302a, roughness: .9 }), lente = new T3.MeshStandardMaterial({ color: 0x1a1030, roughness: .05, metalness: .6 }), add = (g, m, x, y, z, rx = Math.PI / 2) => { const a = new T3.Mesh(g, m); geos.push(g); a.rotation.x = rx; a.position.set(x, y, z); a.castShadow = true; o.add(a); return a; };
  for (const s of [1, -1]) { add(new T3.CylinderGeometry(.027, .021, .075, 20), gom, s * .037, 0, .075); add(new T3.CylinderGeometry(.0285, .0285, .012, 20), neg, s * .037, 0, .115); add(new T3.CylinderGeometry(.0245, .0245, .002, 20), lente, s * .037, 0, .1215); add(new T3.CylinderGeometry(.021, .018, .03, 18), neg, s * .034, 0, .025); add(new T3.CylinderGeometry(.0185, .0195, .022, 18), neg, s * .032, 0, .002); } add(new T3.CylinderGeometry(.008, .008, .05, 12), neg, 0, .006, .06); add(new T3.CylinderGeometry(.012, .012, .016, 14), neg, 0, .008, .035); const g = new T3.BoxGeometry(.05, .012, .03); const b = add(g, neg, 0, .002, .075, 0);
  o.position.set(0, .052, .115); return { o, libera() { geos.forEach(g => g.dispose()); [neg, gom, lente].forEach(m => m.dispose()); } };
}

class Manos {
  constructor(r, op = {}) {
    this.objeto = new T3.Group(); this.objeto.name = 'manos'; this.r = r; this.S = {}; this.t = 0; this.tAcc = 9; this.acc = ''; this.mats = []; this.geos = [];
    if (!r) { this.caja = []; for (const s of [1, -1]) { const g = new T3.CapsuleGeometry(.04, .26, 4, 10), m = new T3.MeshStandardMaterial({ color: 0x4d5540, roughness: .9 }), o = new T3.Mesh(g, m); o.rotation.x = Math.PI / 2 - .35; o.position.set(-s * .2, -.26, -.36); const g2 = new T3.SphereGeometry(.045, 12, 10), m2 = new T3.MeshStandardMaterial({ color: 0xb98a6a, roughness: .7 }), k = new T3.Mesh(g2, m2); k.position.y = .19; o.add(k); this.mats.push(m, m2); this.geos.push(g, g2); this.objeto.add(o); this.caja.push(o); } return; }
    // mismo cuerpo que el galguero, solo de los codos a las manos, con los ojos en el origen de la cámara y mirando a -z
    this.g = new T3.Group(); this.g.rotation.y = Math.PI; this.objeto.add(this.g); this.ojos = V3(0, r.ex.coronilla - .115, .115); this.g.position.set(0, -this.ojos.y, this.ojos.z); this.c = new Cuerpo(r); this.g.add(this.c.h.cadera); const sk = new T3.Skeleton(r.orden.map(n => this.c.h[n]), r.inv), brazos = new Set(r.orden.map((n, i) => /^(brazo|ante|giro|mano|d\d)/.test(n) ? i : -1).filter(i => i >= 0));
    for (const m of r.mallas) { if (m.mat.name !== 'piel' && m.mat.name !== 'ropa') continue; const j = m.geo.attributes.skinIndex, w = m.geo.attributes.skinWeight, ok = i => { let s = 0; for (let k = 0; k < 4; k++) if (brazos.has(j.getComponent(i, k))) s += w.getComponent(i, k); return s > .55; }, ix = m.geo.index.array, n = []; for (let i = 0; i < ix.length; i += 3) if (ok(ix[i]) && ok(ix[i + 1]) && ok(ix[i + 2])) n.push(ix[i], ix[i + 1], ix[i + 2]); const g = new T3.BufferGeometry(); for (const a in m.geo.attributes) g.setAttribute(a, m.geo.attributes[a]); g.setIndex(n); const mat = m.mat.clone(); if (mat.name === 'ropa') mat.color.setHSL(.14, .12, .85); const s = new T3.SkinnedMesh(g, mat); s.frustumCulled = false; s.receiveShadow = true; this.mats.push(mat); this.geos.push(g); this.g.add(s); s.bind(sk, _m9()); }
    this.vuelta = creaVuelta(); this.c.h.manoD.add(this.vuelta.o); this.vuelta.o.position.copy(this.c.mano.D.puno); this.prisma = creaPrismaticos(); this.g.add(this.prisma.o); this.animar({ accion: 'idle' }, 0);
  }
  animar(est = {}, dt = 0) {
    dt = lim(dt, 0, .05); const S = this.S, acc = est.accion || 'idle'; if (acc !== this.acc) { this.acc = acc; this.tAcc = 0; } this.tAcc += dt; const v = est.vel || 0, ten = seg(S, 'ten', lim(est.tension || 0, 0, 1), dt, 10); this.t += dt; this.fp = (this.fp || 0) + dt * (.62 + .34 * v) * TAU; this.objeto.visible = acc !== 'oculta'; if (!this.r || acc === 'oculta') return;
    const c = this.c, o = this.ojos, t = this.t, pris = seg(S, 'pris', acc === 'prismaticos' ? 1 : 0, dt, 7), tr = seg(S, 'tr', acc === 'trailla' || acc === 'soltar' ? 1 : 0, dt, 7), am = seg(S, 'am', v > .15 ? Math.min(1, v / 1.4) : 0, dt, 6), su = acc === 'soltar' ? this.tAcc / .7 : 9, bx = Math.sin(this.fp) * .010 * am, by = Math.abs(Math.cos(this.fp)) * .012 * am + Math.sin(t * 1.4) * .0025;
    c.p.cadera.copy(c.J.cadera); c.p.cadera.y -= .03; c.p.cadera.z -= .03; for (const n of ['cadera', 'esp1', 'esp2', 'cuello', 'cabeza', 'clavI', 'clavD']) c.sigue(n, n === 'esp2' ? .10 : 0);
    for (const L of ['I', 'D']) {
      const s = L === 'I' ? 1 : -1, w = _w1, fd = _w2, pl = _w3, po = _w4; w.set(s * .27, -.52, .28); fd.set(0, -.55, 1); pl.set(-s, -.2, 0); po.set(s * .6, -1, -.4); let ci = .4; // abajo, casi fuera de cuadro
      if (tr > .01) {
        if (L === 'D') { const j = (Math.sin(t * 23) * .5 + Math.sin(t * 37) * .5) * .004 * ten; let hx = -.135, hy = -.190 + j, hz = .365 + .075 * ten; hy -= .012 * ten; let ab = .96; if (su < 1.5) { const a = suave(0, .22, su) * (1 - suave(.22, .42, su)), b = suave(.22, .45, su) * (1 - suave(.9, 1.45, su)); hz += -.10 * a + .13 * b; hy += -.03 * a + .10 * b; hx += .03 * b; ab = mezcla(.96, .06, b); } w.lerp(_n.set(hx, hy, hz), tr); fd.lerp(_n.set(.42, .10, 1), tr); pl.lerp(_n.set(.55, -.85, 0), tr); po.lerp(_n.set(-.55, -1, -.25), tr); ci = mezcla(ci, ab, tr); }
        else { const k = tr * (.55 + .45 * ten); w.lerp(_n.set(.130, -.235 - .02 * (1 - ten), .325), k); fd.lerp(_n.set(-.62, .05, .8), k); pl.lerp(_n.set(-.5, -.86, 0), k); po.lerp(_n.set(.6, -1, -.2), k); ci = mezcla(ci, .85 * (su < 1.5 ? 1 - suave(.2, .5, su) : 1), k); }
      }
      if (pris > .01) { w.lerp(_n.set(s * .092, -.085, .125), pris); fd.lerp(_n.set(-s * .42, .72, .35), pris); pl.lerp(_n.set(-s, -.1, -.25), pris); po.lerp(_n.set(s * .75, -1, 0), pris); ci = mezcla(ci, .52, pris); }
      w.x += bx; w.y += by * (s > 0 ? 1 : .8); w.add(o); c.mano[L].cierra = seg(S, 'ci' + L, ci, dt, 18); c.brazo(L, seg3(S, 'w' + L, w, dt, 17), seg3(S, 'f' + L, fd, dt, 15), seg3(S, 'p' + L, pl, dt, 15), seg3(S, 'o' + L, po, dt, 15));
    }
    this.prisma.o.position.set(bx, o.y - .55 * (1 - pris) - .012 + by, o.z + .055 + .1 * (1 - pris)); this.prisma.o.visible = pris > .04; this.g.visible = pris < .94; // con los prismáticos ya en los ojos solo se ve su óptica (la máscara la pone el juego)
    this.vuelta.o.visible = tr > .3 && !(su > .4 && su < 1.5); c.aplica();
  }
  punto(cual, v) { v = v || V3(); this.objeto.updateMatrixWorld(true); if (!this.r) return v.set(cual === 'manoI' ? -.18 : .18, -.22, -.52).applyMatrix4(this.objeto.matrixWorld); const L = cual === 'manoI' ? 'I' : 'D'; return v.copy(this.c.mano[L].puno).applyMatrix4(this.c.h['mano' + L].matrixWorld); }
  liberar() { this.objeto.removeFromParent(); this.mats.forEach(m => m.dispose()); this.geos.forEach(g => g.dispose()); if (this.vuelta) { this.vuelta.libera(); this.prisma.libera(); } }
}
