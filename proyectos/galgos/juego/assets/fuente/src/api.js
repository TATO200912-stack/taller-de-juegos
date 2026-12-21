// ===================== API =====================
const BASE = new URL('./assets/', import.meta.url).href;
export const INFO = {
  galgo: { cruz: .68, largo: .70, peso: 28, velMax: 17, vel: { andar: 1.3, trotar: 3.2, galopar: 14 }, acciones: Object.keys(POSTURA.galgo), pelajes: PELAJES, anilla: [0, .77, .30], frente: '+Z' },
  liebre: { largo: .52, alto: .30, peso: 2.5, velMax: 18, acciones: Object.keys(POSTURA.liebre), frente: '+Z' },
  galguero: { alto: 1.74, acciones: ['idle', 'andar', 'trotar', 'atraillado', 'soltar', 'prismaticos', 'agachado'], frente: '+Z' },
  trailla: { largo: 1.45 },
};
const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// reposo a partir de un GLB cargado (o del esqueleto de respaldo incluido en este archivo)
function reposoDe(gltf, tipo) {
  const J = {}, padre = {}, orden = []; let malla = null; gltf.scene.updateMatrixWorld(true); gltf.scene.traverse(o => { if (o.isSkinnedMesh) malla = o; });
  for (const b of malla.skeleton.bones) { const p = new T3.Vector3().setFromMatrixPosition(b.matrixWorld); J[b.name] = [p.x, p.y, p.z]; padre[b.name] = b.parent && b.parent.isBone ? b.parent.name : null; orden.push(b.name); }
  const ex = gltf.parser && gltf.parser.json.extras || {}; return { J, padre, orden, geo: malla.geometry, inv: malla.skeleton.boneInverses, ex: { ...ESQ[tipo].ex, ...ex }, dedo: ESQ[tipo].dedo, escala: ESQ[tipo].escala };
}
function creaHuesos(r) { const b = {}; for (const n of r.orden) { const h = new T3.Bone(); h.name = n; const p = r.J[n], q = r.padre[n] ? r.J[r.padre[n]] : [0, 0, 0]; h.position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]); b[n] = h; } for (const n of r.orden) if (r.padre[n]) b[r.padre[n]].add(b[n]); return b; }

class Bicho {
  constructor(r, tipo, op, respaldo) {
    this.tipo = tipo; const az = mulberry(((op.semilla === undefined ? 1 : op.semilla) * 7919 + 17) | 0), sem = az(); this.objeto = new T3.Group(); this.objeto.name = tipo; this.dentro = new T3.Group(); this.objeto.add(this.dentro);
    this.r = r; this.h = creaHuesos(r); this.dentro.add(this.h.cuerpo); const color = op.color === undefined ? 0xb02818 : op.color;
    if (respaldo) this.malla = mallaRespaldo(r, this.h, tipo, op, color); else {
      const pel = typeof op.pelaje === 'number' ? op.pelaje : Math.max(0, PELAJES.indexOf(op.pelaje || PELAJES[Math.floor(az() * 5)])); this.mat = creaPiel(T3, tipo, { tipo: pel, sem, color });
      const m = this.malla = new T3.SkinnedMesh(r.geo, this.mat); m.castShadow = m.receiveShadow = true; m.boundingSphere = new T3.Sphere(new T3.Vector3(0, .35 * r.escala, 0), 1.1 * r.escala); this.dentro.add(m); m.bind(new T3.Skeleton(r.orden.map(n => this.h[n]), r.inv), new T3.Matrix4());
    }
    this.marcha = new Marcha(this.h, r, tipo, 1 + sem * 9); const e = tipo === 'galgo' ? .97 + az() * .06 : 1; this.dentro.scale.setScalar(1); this.escala = e; this.animar({ vel: 0, accion: tipo === 'galgo' ? 'idle' : 'encamada' }, 0);
  }
  animar(estado, dt) { this.marcha.actualizar(this.objeto, this.dentro, estado || {}, dt); const ev = this.marcha.ev; if (this.alEvento) for (const e of ev) this.alEvento(e, this); if (this.mat) this.mat.userData.U.uPiel.value = this.marcha.f.piel; if (this.mat) this.mat.userData.U.uResp.value = Math.sin(this.marcha.resp) * (.25 + .75 * this.marcha.S.resp); }
  punto(cual, v) {
    v = v || new T3.Vector3(); const ex = this.r.ex, m = { collar: ['cue2', ex.anilla], boca: ['cabeza', ex.boca], nariz: ['cabeza', ex.nariz], cabeza: ['cabeza', null], cuerpo: ['tor1', null], cola: ['cola1', null] }[cual] || ['cuerpo', null], n = m[0], h = this.h[n]; this.objeto.updateMatrixWorld(true);
    const j = this.r.J[n], p = m[1] || j; return v.set(p[0] - j[0], p[1] - j[1], p[2] - j[2]).applyMatrix4(h.matrixWorld);
  }
  // sucesos de este fotograma: [{ tipo, pos, fuerza, dir }]
  get eventos() { return this.marcha.ev; }
  golpe(dx, dz, fuerza = .6) { this.marcha.golpe(dx, dz, fuerza); }
  tropezar(fuerza = .7) { this.marcha.tropieza(fuerza); }
  collarVisible(si) { if (this.mat) this.mat.userData.collar = si; }
  liberar() { this.objeto.removeFromParent(); if (this.malla.skeleton) this.malla.skeleton.dispose(); this.objeto.traverse(o => { if (o.isMesh && o.material) o.material.dispose(); if (o.userData.propia) o.geometry.dispose(); }); }
}

// ---- respaldo síncrono: el mismo esqueleto y las mismas animaciones con volúmenes sencillos
function mallaRespaldo(r, h, tipo, op, color) {
  const col = tipo === 'liebre' ? 0x8a6a45 : { barcino: 0x7a5636, negro: 0x1c1a1a, canela: 0xa8703c, blanco: 0xe6e0d6, berrendo: 0xd8cfc0 }[op.pelaje] || 0x9a6c3f, mat = new T3.MeshStandardMaterial({ color: col, roughness: .8 }), mc = new T3.MeshStandardMaterial({ color, roughness: .6 }), G_ = new T3.Group(), k = r.escala;
  const seg = (n, a, b, ra, rb, m = mat, plano = 1) => { const A = new T3.Vector3(...a), B = new T3.Vector3(...b), l = A.distanceTo(B), g = new T3.CylinderGeometry(rb, ra, l, 9, 1), o = new T3.Mesh(g, m), J = r.J[n]; o.userData.propia = true; o.position.copy(A).add(B).multiplyScalar(.5).sub(new T3.Vector3(...J)); o.quaternion.setFromUnitVectors(new T3.Vector3(0, 1, 0), B.clone().sub(A).normalize()); o.scale.x = plano; o.castShadow = true; h[n].add(o); const e = new T3.Mesh(new T3.SphereGeometry(rb, 9, 7), m); e.userData.propia = true; e.position.copy(B).sub(new T3.Vector3(...J)); e.scale.x = plano; e.castShadow = true; h[n].add(e); };
  const J = r.J, f = tipo === 'galgo' ? 1 : .5, up = (p, d, z = 0) => [p[0], p[1] + d, p[2] + z];
  if (tipo === 'galgo') { seg('pelvis', up(J.pelvis, -.02, -.05), up(J.lum1, -.03), .070, .068, mat, .8); seg('lum1', up(J.lum1, -.03), up(J.cuerpo, -.04), .068, .075, mat, .8); seg('cuerpo', up(J.cuerpo, -.04), up(J.tor1, -.10), .078, .115, mat, .7); seg('tor1', up(J.tor1, -.10), up(J.tor2, -.12), .115, .14, mat, .6); seg('tor2', up(J.tor2, -.12), up(J.cue1, -.05, .02), .14, .085, mat, .7); }
  else { seg('pelvis', up(J.pelvis, -.01, -.02), up(J.lum1, -.01), .055, .058); seg('lum1', up(J.lum1, -.01), up(J.cuerpo, -.01), .058, .055); seg('cuerpo', up(J.cuerpo, -.01), up(J.tor1, -.01), .055, .050); seg('tor1', up(J.tor1, -.01), up(J.tor2, -.01), .050, .042); seg('tor2', up(J.tor2, -.01), J.cue1, .042, .034); }
  const hd = r.ex.nariz, c2 = tipo === 'galgo' ? .046 : .026; seg('cue1', J.cue1, J.cue2, c2 * 1.4, c2 * 1.15); seg('cue2', J.cue2, J.cue3, c2 * 1.15, c2); seg('cue3', J.cue3, J.cabeza, c2, c2); if (tipo === 'galgo') seg('cue2', [J.cue2[0], (J.cue2[1] + J.cue3[1]) / 2 - .012, (J.cue2[2] + J.cue3[2]) / 2 - .008], [J.cue2[0], (J.cue2[1] + J.cue3[1]) / 2 + .02, (J.cue2[2] + J.cue3[2]) / 2 + .012], .058, .054, mc);
  seg('cabeza', J.cabeza, [0, (J.cabeza[1] + hd[1]) / 2, (J.cabeza[2] + hd[2]) / 2], c2, c2 * .7); seg('cabeza', [0, (J.cabeza[1] + hd[1]) / 2, (J.cabeza[2] + hd[2]) / 2], hd, c2 * .65, c2 * .36);
  for (const L of ['I', 'D']) { const q = n => J[n + L]; seg('esc' + L, q('esc'), q('hum'), .03 * f, .045 * f, mat, .7); seg('hum' + L, q('hum'), q('rad'), .045 * f, .032 * f); seg('rad' + L, q('rad'), q('car'), .028 * f, .015 * f); seg('car' + L, q('car'), q('ded'), .015 * f, .014 * f); seg('ded' + L, q('ded'), [q('ded')[0], .012 * f, q('ded')[2] + r.dedo], .017 * f, .012 * f);
    seg('fem' + L, q('fem'), q('tib'), (tipo === 'galgo' ? .075 : .046), .036 * f * (tipo === 'galgo' ? 1 : 1.3), mat, .6); seg('tib' + L, q('tib'), q('met'), .034 * f, .015 * f); seg('met' + L, q('met'), q('dedp'), .015 * f, .014 * f); seg('dedp' + L, q('dedp'), [q('dedp')[0], .012 * f, q('dedp')[2] + r.dedo], .016 * f, .012 * f);
    const o1 = q('oreja1'), o2 = q('oreja2'), of = r.ex.oreja; seg('oreja1' + L, o1, o2, .013 * f, .02 * f, mat, .4); seg('oreja2' + L, o2, [of[0] * (L === 'I' ? 1 : -1), of[1], of[2]], .02 * f, .005 * f, mat, .4); }
  for (let i = 1; J['cola' + i]; i++) { const a = J['cola' + i], b = J['cola' + (i + 1)] || r.ex.cola; seg('cola' + i, a, b, (.018 - i * .002) * (tipo === 'galgo' ? 1 : 1.2), (.016 - i * .002) * (tipo === 'galgo' ? 1 : 1.2)); }
  return h.cuerpo;
}

// ===================== TRAILLA: dos ramales de cuerda (verlet) de la mano a los collares =====================
class Trailla {
  constructor(op = {}) {
    this.N = 15; this.L = op.largo || INFO.trailla.largo; this.H = op.H || null; this.unida = true; this.tension = 0; this.r = .0045; const col = op.color === undefined ? 0x6a4425 : op.color; this.objeto = new T3.Group(); this.objeto.name = 'trailla'; this.mat = new T3.MeshStandardMaterial({ color: col, roughness: .85 }); this.met = new T3.MeshStandardMaterial({ color: 0xb8b2a4, roughness: .3, metalness: 1 });
    this.ram = [0, 1].map(() => { const n = this.N, k = 6, g = new T3.BufferGeometry(), pos = new Float32Array(n * k * 3), nor = new Float32Array(n * k * 3), ix = []; for (let i = 0; i < n - 1; i++) for (let j = 0; j < k; j++) { const a = i * k + j, b = i * k + (j + 1) % k; ix.push(a, b, a + k, b, b + k, a + k); } g.setAttribute('position', new T3.BufferAttribute(pos, 3).setUsage(T3.DynamicDrawUsage)); g.setAttribute('normal', new T3.BufferAttribute(nor, 3).setUsage(T3.DynamicDrawUsage)); g.setIndex(ix); const m = new T3.Mesh(g, this.mat); m.frustumCulled = false; m.castShadow = true; this.objeto.add(m); const mos = new T3.Mesh(new T3.TorusGeometry(.011, .0028, 6, 12), this.met); mos.scale.y = 1.5; mos.castShadow = true; this.objeto.add(mos); return { m, mos, p: Array.from({ length: n }, () => new T3.Vector3()), a: Array.from({ length: n }, () => new T3.Vector3()) }; });
  }
  soltar() { if (!this.unida) return; this.unida = false; for (const q of this.ram) q.a.forEach((a, i) => a.copy(q.p[i])); }
  enganchar() { this.unida = true; this.ini = false; }
  actualizar(mano, colA, colB, dt) {
    dt = lim(dt || 0, 0, .05); if (this.ini && this.mAnt && this.mAnt.distanceTo(mano) > 2) this.ini = false; (this.mAnt = this.mAnt || new T3.Vector3()).copy(mano); const n = this.N, sub = 3, h = Math.max(dt, .001) / sub, l0 = this.L / (n - 1); let ten = 0;
    this.ram.forEach((r, q) => {
      const fin = q ? colB : colA, p = r.p, a = r.a; if (!this.ini) for (let i = 0; i < n; i++) { const t = i / (n - 1); if (fin) p[i].copy(mano).lerp(fin, t); else p[i].copy(mano).setY(mano.y - t * this.L); p[i].y -= Math.sin(Math.PI * t) * .15; a[i].copy(p[i]); }
      const d = fin ? mano.distanceTo(fin) : 0; if (this.unida) ten = Math.max(ten, suave(this.L * .86, this.L * 1.0, d));
      const l = this.unida && fin ? Math.max(l0, d / (n - 1) * 1.0005) : l0; // si el perro tira más de la cuenta, el largo cede sin romperse
      for (let s = 0; s < sub; s++) {
        for (let i = 0; i < n; i++) { const x = p[i], o = a[i], am = this.unida ? .982 : .975; let vx = (x.x - o.x) * am, vy = (x.y - o.y) * am, vz = (x.z - o.z) * am; const vv = Math.sqrt(vx * vx + vy * vy + vz * vz), mx = 7 * h; if (vv > mx) { vx *= mx / vv; vy *= mx / vv; vz *= mx / vv; } o.copy(x); x.x += vx; x.y += vy - G * h * h; x.z += vz; }
        for (let it = 0; it < 14; it++) { p[0].copy(mano); if (this.unida && fin) p[n - 1].copy(fin); for (let i = 0; i < n - 1; i++) { const A = p[i], B = p[i + 1]; let dx = B.x - A.x, dy = B.y - A.y, dz = B.z - A.z; const di = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, w0 = i === 0 ? 0 : 1, w1 = i === n - 2 && this.unida && fin ? 0 : 1, c = (di - l) / di / Math.max(1, w0 + w1); dx *= c; dy *= c; dz *= c; if (w0) { A.x += dx; A.y += dy; A.z += dz; } if (w1) { B.x -= dx; B.y -= dy; B.z -= dz; } } }
        const H = this.H; for (let i = 1; i < n; i++) { const y = (H ? H(p[i].x, p[i].z) : this.suelo === undefined ? -1e9 : this.suelo) + this.r; if (p[i].y < y) { p[i].y = y; a[i].x += (p[i].x - a[i].x) * .4; a[i].z += (p[i].z - a[i].z) * .4; } }
      }
      this.pinta(r);
    }); this.ini = true; this.tension += (ten - this.tension) * .3; return this;
  }
  pinta(r) {
    const n = this.N, k = 6, P = r.m.geometry.attributes.position.array, N = r.m.geometry.attributes.normal.array, d = _a, u = _b, w = _c;
    for (let i = 0; i < n; i++) { d.copy(r.p[Math.min(n - 1, i + 1)]).sub(r.p[Math.max(0, i - 1)]).normalize(); u.set(0, 1, 0); if (Math.abs(d.y) > .9) u.set(1, 0, 0); u.cross(d).normalize(); w.crossVectors(d, u); for (let j = 0; j < k; j++) { const an = j / k * TAU, c = Math.cos(an), s = Math.sin(an), o = (i * k + j) * 3; for (let e = 0; e < 3; e++) { const q = u.getComponent(e) * c + w.getComponent(e) * s; N[o + e] = q; P[o + e] = r.p[i].getComponent(e) + q * this.r; } } }
    r.m.geometry.attributes.position.needsUpdate = r.m.geometry.attributes.normal.needsUpdate = true; const f = r.p[n - 1]; r.mos.position.copy(f); d.copy(r.p[n - 2]); r.mos.lookAt(d); r.mos.rotateY(Math.PI / 2);
  }
  liberar() { this.objeto.removeFromParent(); this.objeto.traverse(o => o.geometry && o.geometry.dispose()); this.mat.dispose(); this.met.dispose(); }
}

function fabrica(R) {
  return {
    INFO, realista: { galgo: !!R.galgo, liebre: !!R.liebre, galguero: !!R.galguero },
    crear(tipo, op = {}) { if (tipo === 'galguero') return new Galguero(R.galguero || null, op); if (tipo !== 'liebre') tipo = 'galgo'; return new Bicho(R[tipo] || ESQ[tipo], tipo, op, !R[tipo]); },
    // choques suaves entre bichos (solo visual, no mueve a nadie): llamar una vez por fotograma con los que corren
    choques(lista) { for (let i = 0; i < lista.length; i++) for (let j = i + 1; j < lista.length; j++) { const a = lista[i], b = lista[j]; if (a.tipo !== 'galgo' || b.tipo !== 'galgo') continue; const p = a.objeto.position, q = b.objeto.position, dx = p.x - q.x, dz = p.z - q.z; if (Math.abs(dx) > 1 || Math.abs(dz) > 1) continue; const s = a.marcha.sy, c = a.marcha.cy, la = dx * c - dz * s, lo = dx * s + dz * c; if (Math.abs(la) < .24 && Math.abs(lo) < .75) { const f = (1 - Math.abs(la) / .24) * lim(.25 + (a.marcha.v + b.marcha.v) / 40, 0, 1), l = la < 0 ? -1 : 1; if (a.marcha.f.enf <= 0) a.golpe(c * l, -s * l, f); if (b.marcha.f.enf <= 0) b.golpe(-c * l, s * l, f); } } },
    crearTrailla: op => new Trailla(op), crearManos: op => new Manos(R.galguero || null, op || {}),
  };
}
// Versión inmediata, sin descargar nada
export function animalesRespaldo(THREE) { prepara(THREE); return fabrica({}); }
// loaders: { GLTFLoader } (la clase) o { gltf } (una instancia). Nunca falla: lo que no llegue usa el respaldo.
export async function cargarAnimales(THREE, loaders = {}, onProgreso) {
  prepara(THREE); const R = {}, L = loaders.gltf || loaders.gltfLoader || (loaders.GLTFLoader && new loaders.GLTFLoader()), lista = ['galgo', 'liebre', 'galguero']; let n = 0;
  await Promise.all(lista.map(async t => { try { if (L) { const g = await L.loadAsync(BASE + t + '.glb'); R[t] = t === 'galguero' ? preparaPersona(g) : reposoDe(g, t); } } catch (e) { console.warn('[animales] uso el respaldo de', t, e && e.message); } n++; if (onProgreso) try { onProgreso(n / lista.length); } catch (e) { } }));
  return fabrica(R);
}
