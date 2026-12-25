// ===================== API =====================
const BASE = new URL('./assets/', import.meta.url).href;
export const INFO = {
  galgo: { cruz: .68, largo: .70, peso: 28, velMax: 17, vel: { andar: 1.3, trotar: 3.2, galopar: 14 }, acciones: Object.keys(POSTURA.galgo), pelajes: PELAJES, anilla: [0, .77, .30], frente: '+Z' },
  liebre: { largo: .52, alto: .30, peso: 2.5, velMax: 18, acciones: Object.keys(POSTURA.liebre), frente: '+Z' },
  galguero: { alto: 1.74, acciones: ['idle', 'andar', 'trotar', 'atraillado', 'soltar', 'prismaticos', 'agachado'], frente: '+Z' },
  trailla: { largo: 1.45 },
};
var mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// reposo a partir de un GLB cargado (o del esqueleto de respaldo incluido en este archivo)
function reposoDe(gltf, tipo) {
  const J = {}, padre = {}, orden = []; let malla = null; gltf.scene.updateMatrixWorld(true); gltf.scene.traverse(o => { if (o.isSkinnedMesh) malla = o; });
  for (const b of malla.skeleton.bones) { const p = new T3.Vector3().setFromMatrixPosition(b.matrixWorld); J[b.name] = [p.x, p.y, p.z]; padre[b.name] = b.parent && b.parent.isBone ? b.parent.name : null; orden.push(b.name); }
  const ex = gltf.parser && gltf.parser.json.extras || {}; malla.geometry.setAttribute('_p0', malla.geometry.attributes.position); return { J, padre, orden, geo: malla.geometry, inv: malla.skeleton.boneInverses, ex: { ...ESQ[tipo].ex, ...ex }, dedo: ESQ[tipo].dedo, escala: ESQ[tipo].escala };
}
function creaHuesos(r) { const b = {}; for (const n of r.orden) { const h = new T3.Bone(); h.name = n; const p = r.J[n], q = r.padre[n] ? r.J[r.padre[n]] : [0, 0, 0]; h.position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]); b[n] = h; } for (const n of r.orden) if (r.padre[n]) b[r.padre[n]].add(b[n]); return b; }

let PELO = null, PELO_CAL = 1; const VIVOS = new Set(), _lodV = { v: null, fr: 0 };
// Nivel de detalle de la animación según el tamaño en pantalla (medido en el propio render): si se ve grande, cada fotograma (también con el tele de la retransmisión);
// a 45-90 m, uno de cada dos; más lejos, uno de cada tres; si no se ha dibujado (fuera de cuadro), uno de cada seis. Sombra solo a menos de 80 m.
const LOD = { cerca: 45, medio: 90, sombra: 80 };
class Bicho {
  constructor(r, tipo, op, respaldo) {
    this.tipo = tipo; this.base = r; this.op = op = { ...op }; this.respaldo = respaldo; const sm = op.semilla === undefined ? (op.genes && op.genes.semilla) || 1 : op.semilla, az = mulberry((sm * 7919 + 17) | 0); this.sem = az(); this.objeto = new T3.Group(); this.objeto.name = tipo; this.dentro = new T3.Group(); this.objeto.add(this.dentro);
    this.color = op.color === undefined ? 0xb02818 : op.color; this.animo = .6; const z1 = az(), x = () => lim((az() + az() + az() - 1.5) * 1.35, -1, 1);
    if (tipo === 'galgo') { const nom = typeof op.pelaje === 'number' ? PELAJES[op.pelaje] : op.pelaje; this.genes = normaGenes(op.genes || genesDe(PELAJES.includes(nom) ? nom : PELAJES[Math.floor(z1 * 5)], sm), sm); if (!op.genes || op.genes.semilla === undefined) this.genes.semilla = sm; if (op.tam !== undefined) this.genes.talla = lim(op.tam, 0, 1); this.pelaje = pelajeDe(this.genes); this.hembra = op.sexo === 'h' || op.sexo === 'hembra' || (op.sexo === undefined && az() < .5); this.ind = [x(), x(), x(), x(), x(), x(), x(), x()]; }
    VIVOS.add(this); this.edad = op.edad === undefined ? .5 : lim(op.edad, 0, 1); this.monta_();
  }
  monta_() { // (re)construye el cuerpo con su edad
    const op = this.op, tipo = this.tipo, respaldo = this.respaldo; let r = this.base; const g = tipo === 'galgo'; if (g) { r = reposoEdad(this.base, this.edad, this.hembra, this.ind); this.k = r.k * (.94 + .12 * this.genes.talla) * (this.hembra ? mezcla(1, .95, suave(.1, .5, this.edad)) : 1); } else this.k = .96 + .08 * this.sem;
    this.r = r; this.hue = creaHuesos(r); this.dentro.add(this.hue.cuerpo); this.dentro.scale.setScalar(this.k);
    if (respaldo) this.malla = mallaRespaldo(g ? { ...this.base, J: r.J, ex: r.ex, dedo: r.dedo } : r, this.hue, tipo, { ...op, pelaje: g ? this.pelaje.tipo : 0 }, this.color); else {
      if (!this.mat) { const G_ = this.genes || {}; this.mat = creaPiel(T3, tipo, { tipo: g ? { barcino: 0, negro: 1, canela: 2 }[this.pelaje.base] : 0, sem: g ? frac(G_.semilla * .7548777 + .13) : this.sem, color: this.color, blanco: g ? this.pelaje.blanco : 0, tono: G_.tono, veta: G_.veta }); }
      this.mat.userData.U.uCana.value = suave(.72, 1, this.edad); this.mat.userData.U.uCria.value = suave(.22, 0, this.edad);
      const m = this.malla = new T3.SkinnedMesh(r.geo, this.mat); m.castShadow = m.receiveShadow = true; m.boundingSphere = new T3.Sphere(new T3.Vector3(0, .35 * r.escala, 0), 1.15 * r.escala); this.dentro.add(m); m.bind(new T3.Skeleton(r.orden.map(n => this.hue[n]), r.inv), new T3.Matrix4()); this.peina(g); { const prev = m.onBeforeRender; m.onBeforeRender = (rd, sc, cam, ...x) => { if (cam.isPerspectiveCamera) { this._visto = performance.now(); _w5.setFromMatrixPosition(this.objeto.matrixWorld); this._dc = cam.getWorldPosition(_lodV.v || (_lodV.v = new T3.Vector3())).distanceTo(_w5); this._pant = this.k * .9 * (cam.zoom || 1) / Math.max(.01, this._dc * Math.tan((cam.fov || 50) * Math.PI / 360)); } return prev.call(m, rd, sc, cam, ...x); }; } // encadenado: pelo.js también usa este enganche
    }
    this.marcha = new Marcha(this.hue, r, tipo, 1 + this.sem * 9); this.marcha.hembra = !!this.hembra; this.p_ = { position: new T3.Vector3(), quaternion: this.objeto.quaternion }; this.e_ = {}; this.animar({ vel: 0, accion: g ? 'idle' : 'encamada' }, 0);
  }
  // pelo por capas (pelo.js, compartido con el caballo). Si no está, queda el pelaje pintado de siempre
  peina(g) {
    if (this.pelo) { try { this.pelo.liberar(); } catch (e) { } this.pelo = null; } if (!PELO || this.op.pelo === false) return; const geo = this.malla.geometry, cr = g ? suave(.22, 0, this.edad) : 0, vj = g ? suave(.75, 1, this.edad) : 0;
    try {
      this.pelo = PELO.aplicarPelo(T3, this.malla, g ? { clave: 'galgo' + (cr > .02 ? 'c' : ''), largo: .0072 + .0032 * cr + .0012 * vj, alto: .46 + .2 * cr, densidad: .62, brillo: .48 - .22 * cr - .16 * vj, suciedad: 0, barro: 0x6b4c33, calidad: PELO_CAL, patas: .33, cabeza: .42,
        largoEn: (p0, n) => { const p = desW(p0), x = Math.abs(p.x), ojo = suave(.008, .014, Math.hypot(x - .031, p.y - .8253, p.z - .4793)), hoc = suave(.47, .56, p.z), ore = p.y > .80 && p.z < .45 && p.z > .29 && x > .038 ? 1 : 0, cl = p.z < -.40 ? 1 : 0, pie = suave(.22, .09, p.y); return ojo * (ore ? .28 : p.y > .74 && p.z > .36 ? mezcla(.55, .20, hoc) : 1) * (1 - .55 * suave(.40, .22, p.y)) * (1 - .95 * pie) * (1 - .45 * suave(.35, .8, -n.y) * (p.y > .3 ? 1 : 0)) * (cl ? 1.25 : 1); },
        pielEn: (p0, n) => { const p = desW(p0); return [(1 - cr) * (.22 * suave(.42, .30, p.y) * suave(.05, .14, p.y) + .22 * (p.z < .02 && p.z > -.2 && p.y < .6 ? 1 : 0) * suave(.2, .8, -n.y) + (p.y > .74 && p.z > .43 ? .22 : 0)), 0]; } }
        : { clave: 'liebre', largo: .012, alto: .46, densidad: .85, brillo: .35, suciedad: 0, barro: 0x6b4c33, calidad: PELO_CAL, patas: .10, cabeza: .155, largoEn: (p, n) => { const ore = p.y > .285 ? 1 : 0, cb = p.z > .16 ? 1 : 0; return ore ? .20 : (cb ? mezcla(.55, .22, suave(.19, .245, p.z)) : 1) * (1 - .5 * suave(.11, .05, p.y)) * (p.z < -.20 ? 1.5 : 1); } });
      const P = geo.attributes.peine, A = geo.attributes._ra; for (let i = 0; i < P.count; i++) if (A.getW(i) > .05 || A.getY(i) > .45 || A.getZ(i) > .6) P.setW(i, 0); P.needsUpdate = true; this.mat.userData.U.uPelo.value = 1; this.mugre = this.mugre || 0;
    } catch (e) { console.warn('[animales] pelo', e && e.message); this.pelo = null; this.mat.userData.U.uPelo.value = 0; }
  }
  // cambia la edad del mismo perro (0..1) sin crear otro objeto
  // [animales] boca de jadeo como en el galgo de verdad: la mandibula abre poco (~14 grados) y la lengua asoma unos centimetros por delante
  // (la animacion de motor.js la abria ~20 grados con la lengua muy larga y plana). No toca el lance, la mordida ni la fisica.
  bocaReal_(m) { const b = m.b || {}, M = b.mandibula; if (!M || m.acc === 'lanzar' || m.sujeta || m.rag) return; const Q0 = this.q0_ || (this.q0_ = new T3.Quaternion()), q = M.quaternion, a = 2 * Math.acos(Math.min(1, Math.abs(q.w)));
    if (a > .13) q.slerp(Q0, 1 - (.13 + (a - .13) * .30) / a);
    for (const [k, f] of [['lengua2', .25], ['lengua3', .25]]) { const L = b[k], l0 = m.loc && m.loc[k]; if (!L) continue; if (l0) L.position.z = l0.z + (L.position.z - l0.z) * f; L.quaternion.slerp(Q0, 1 - f); } }
  crecer(edad) { if (this.tipo !== 'galgo') return; if (this.pelo) { this.pelo.liberar(); this.pelo = null; } this.edad = lim(edad, 0, 1); this.dentro.remove(this.hue.cuerpo); if (this.malla.isSkinnedMesh) { this.dentro.remove(this.malla); this.malla.skeleton.dispose(); } else this.hue.cuerpo.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); this.monta_(); }
  // La marcha trabaja en la talla del adulto: se escalan espacio y tiempo (un perro pequeño da los pasos más cortos y más vivos)
  animar(estado, dt) {
    this._n = (this._n || 0) + 1; if (this._visto !== undefined && !this.op.sinLod) { const fuera = performance.now() - this._visto > 250, d = this._dc || 0, pn = this._pant === undefined ? 1 : this._pant, paso = fuera ? 6 : pn > .05 ? 1 : pn > .02 ? 2 : 3; /* por tamaño en pantalla, no por distancia: con el tele de la retransmisión se anima cada fotograma */ this._acu = (this._acu || 0) + (dt || 0); const somb = !fuera && d < LOD.sombra; if (this.malla.castShadow !== somb) this.malla.castShadow = somb;
      if (paso > 1 && (this._n % paso) && this._acu < .1) { this.marcha.ev.length = 0; return; } dt = Math.min(this._acu, .1); this._acu = 0; this.marcha.barato = paso > 1; } else this.marcha.barato = false;
    if (!(dt >= 0)) dt = 0; if (!(dt > 0) && estado && (estado.vel || 0) > 1) { this._dt0 = (this._dt0 || 0) + 1; if (this._dt0 === 30) console.warn('[animales] ' + this.tipo + ': dt 0 o NaN durante 30 fotogramas con el animal en marcha'); } else this._dt0 = 0; // aviso de fotogramas sin tiempo
    const k = this.k, t = Math.sqrt(k), e = Object.assign(this.e_, estado || {}), m = this.marcha; this._dtA = dt || 0; for (const c in e) if (!estado || !(c in estado)) e[c] = undefined; if (Math.abs(k - 1) > 1e-4) { e.vel = (e.vel || 0) / t; e.giro = (e.giro || 0) * t; if (e.H) { const H = estado.H; e.H = (x, z) => H(x * k, z * k) / k; } if (e.tipoSuelo) { const S = estado.tipoSuelo; e.tipoSuelo = (x, z) => S(x * k, z * k); } if (e.dueno) e.dueno = { x: e.dueno.x / k, z: e.dueno.z / k }; if (e.presa) e.presa = { x: e.presa.x / k, z: e.presa.z / k }; }
    if (e.animo !== undefined) this.animo = e.animo; m.kt = t; m.kr = k;
    const evx = this.tipo === 'liebre' ? this.agarre_(e, estado || {}) : this.tipo === 'galgo' ? this.compa_(e, estado || {}) : null; this.p_.position.copy(this.objeto.position).multiplyScalar(1 / k); m.actualizar(this.p_, this.dentro, e, (dt || 0) / t); if (this.tipo === 'galgo') this.bocaReal_(m); for (const v of m.ev) v.pos.multiplyScalar(k); if (evx) for (const v of evx) m.ev.push(v); { const rg = m.ragW > 0; if (this._rg !== rg) { this._rg = rg; this.objeto.traverse(o => { if (o.isMesh) o.frustumCulled = !rg; }); } } /* con la física el cuerpo puede salirse de su esfera */ if (this.alEvento) for (const v of m.ev) this.alEvento(v, this);
    if (this.pelo) { // aire de la carrera, polvo y barro que se pegan en las patas y se van al sacudirse
      const y = m.yaw || 0; _w5.set(Math.sin(y) * m.v * t, m.vyc * .3 * k || 0, Math.cos(y) * m.v * t); this.pelo.actualizar(dt || 0, e.viento || null, _w5); const su = e.suelo || (estado && estado.tipoSuelo ? estado.tipoSuelo(this.objeto.position.x, this.objeto.position.z) : ''), g = su === 'siembra' ? 1 : su === 'barbecho' ? .8 : su === 'camino' ? .35 : .15; this.mugre = lim(this.mugre + (dt || 0) * m.v * g * .0016 - (m.acc === 'sacudirse' ? (dt || 0) * .5 * this.mugre : 0), 0, 1); if (e.mugre !== undefined) this.mugre = e.mugre;
      // barro y polvo por zonas (pelo.js): el suelo, los charcos, la helada y la lluvia deciden si mancha de barro o de polvo
      if (this.pelo.pisar && e.mugre === undefined) { const T_ = e.tiempo || null; this.pelo.pisar(dt || 0, { tipo: su || 'rastrojo', charco: e.charco || 0, helada: T_ ? T_.escarcha || 0 : e.helada || 0, lluvia: T_ ? T_.lluvia || 0 : e.lluvia || 0 }, m.v * t); if (T_ && this._esc === undefined && this.pelo.escarcha) { this._esc = T_.escarcha || 0; this.pelo.escarcha(this._esc); } }
      else this.pelo.suciedad(this.mugre * (this.tipo === 'galgo' ? .30 : .10));
      if (m.acc === 'sacudirse' && this._sac !== 'sacudirse' && this.pelo.sacudir) this.pelo.sacudir(); this._sac = m.acc; if (e.humedad !== undefined) this.pelo.humedad(e.humedad); }
    if (this.mat) { const U = this.mat.userData.U; U.uPiel.value = m.f.piel; U.uResp.value = Math.sin(m.resp) * (.25 + .75 * m.S.resp) * (1 + .6 * lim(e.fatiga || 0, 0, 1)); U.uFz.value.set(...m.fz); U.uMus.value.set(m.f.mD || 0, m.f.mT || 0); U.uOjo.value = m.parpado || 0; { let r_ = 0; if (this.tipo === 'galgo') for (const c of m.patas) if (c.del) r_ += lim((c.punta.z - c.pos.z) / .22, 0, 1) * .5; U.uRet.value = r_ * m.amp * m.w[2]; } U.uFlx.value = this.tipo === 'galgo' ? lim((m.asienta[0] || 0) / 1.3, 0, 1) * m.amp : 0; U.uBoca.value = this.tipo === 'galgo' ? Math.max((m.S.boca || 0) + (m.bocaLance || 0), (m.S.lengua || 0) * .3) : 0; U.uSinCol.value = estado && estado.sinCollar ? 1 : (this.op.collar === false ? 1 : 0); }
  }
  punto(cual, v) {
    v = v || new T3.Vector3(); const ex = this.r.ex, m = { collar: ['cue2', ex.anilla], boca: ['cabeza', ex.boca], nariz: ['cabeza', ex.nariz], cabeza: ['cabeza', null], cuerpo: ['tor1', null], cola: ['cola1', null] }[cual] || ['cuerpo', null], n = m[0], h = this.hue[n]; this.objeto.updateMatrixWorld(true);
    const j = this.r.J[n], p = m[1] || j; return v.set(p[0] - j[0], p[1] - j[1], p[2] - j[2]).applyMatrix4(h.matrixWorld);
  }
  // ---- la liebre en la boca: mordida, sacudidas, la lleva y la suelta junto al galguero (sucesos 'mordida', 'sangre', 'cobro')
  agarre_(e, est) {
    const ev = [], m = this.marcha, o = this.objeto.position, sinSangre = est.sangre === false;
    if (this.sujetaDe && (e.accion !== 'tumbado' || !VIVOS.has(this.sujetaDe))) this.suelta_();
    // recién cobrada: el juego la pasa a 'tumbado' (o avisa con estado.capturada = el galgo). No depende de velocidades internas
    if (e.accion === 'tumbado' && this._accA !== 'tumbado') this._tTumb = 0; this._tTumb = (this._tTumb || 0) + (this._dtA || 0); this._accA = e.accion;
    if (!this.sujetaDe && !this.cobrada && (est.capturada || (e.accion === 'tumbado' && this._tTumb < 2.5))) { // ¿quién la ha cogido?
      let mejor = est.capturada && est.capturada.marcha ? est.capturada : null, dm = 4; if (!mejor) for (const g of VIVOS) { if (g.tipo !== 'galgo' || g.presa_) continue; const d = g.objeto.position.distanceTo(o) - (g.marcha.acc === 'lanzar' ? 1 : 0); if (d < dm) { dm = d; mejor = g; } }
      if (mejor) {
        const g = mejor, parte = azar(g.sem * 31 + this.sem) < .5 ? 'lomo' : 'cuello', p = g.punto('boca', new T3.Vector3()), dir = { x: Math.sin(g.marcha.yaw), y: .3, z: Math.cos(g.marcha.yaw) }; this.sujetaDe = g; this.sujT = 0; this.parte = parte; g.presa_ = this; g.marcha.sujeta = { t: 0 }; this.cobrada = true;
        if (m.conFisica()) { m.rag = null; m.pideRag = { tipo: 'cobro', v: g.marcha.v, agarrada: true }; }
        ev.push({ tipo: 'mordida', pos: p.clone(), fuerza: lim(g.marcha.v / 12, .3, 1.5), parte, galgo: g, dir: g.marcha.yaw, dx: dir.x, dz: dir.z });
        if (!sinSangre && (g.e_ || {}).sangre !== false) { ev.push({ tipo: 'sangre', pos: p.clone(), dir, cantidad: .8 }); try { this.pelo && this.pelo.manchar && this.pelo.manchar(parte, .05, .8); g.pelo && g.pelo.manchar && g.pelo.manchar('boca', .03, .55); } catch (x) { } }
        if (g.marcha.v > 11 && azar(this.sem * 7 + g.sem) < .4 && g.marcha.conFisica()) g.marcha.pideRag = { tipo: 'caida', s: g.marcha.giro >= 0 ? 1 : -1, v: g.marcha.v }; // a toda velocidad puede rodar con ella
      }
    }
    if (this.sujetaDe && !m.rag && !m.pideRag && m.conFisica()) m.pideRag = { tipo: 'cobro', v: 0, agarrada: true }; // si el juego la ha movido de golpe, vuelve a colgar
    if (this.sujetaDe) { // va donde va la boca (en el sistema de la liebre: metros / su talla)
      const g = this.sujetaDe, p = g.punto('boca', _w5), k = this.k; e.pinza = { x: p.x / k, y: p.y / k - .01, z: p.z / k, parte: this.parte, lat: [Math.cos(g.marcha.yaw + (g.marcha.sacude || 0) * .6), 0, -Math.sin(g.marcha.yaw + (g.marcha.sacude || 0) * .6)] }; const t0 = this.sujT; this.sujT += this._dtA || 0;
      const sj = g.marcha.sujeta; if (sj && !sinSangre && (g.e_ || {}).sangre !== false) for (const tt of [.5, .95]) if (sj.t >= tt && (sj.ant || 0) < tt) ev.push({ tipo: 'sangre', pos: p.clone(), dir: { x: Math.cos(g.marcha.yaw), y: .2, z: -Math.sin(g.marcha.yaw) }, cantidad: .4 });
      if (sj) sj.ant = sj.t;
    } else e.pinza = undefined;
    if (this.cobroPend) { ev.push({ tipo: 'cobro', pos: this.cobroPend.p, galgo: this.cobroPend.g }); this.cobroPend = null; }
    if (e.accion !== 'tumbado') this.cobrada = false;
    return ev;
  }
  suelta_(cobro) { const g = this.sujetaDe; if (!g) return; if (cobro) this.cobroPend = { p: g.punto('boca', new T3.Vector3()), g }; g.presa_ = null; g.marcha.sujeta = null; this.sujetaDe = null; }
  // el galgo que la lleva la suelta junto al galguero; el compañero se acerca a olerla
  compa_(e, est) {
    { let dm = 99; const o = this.objeto.position, y = this.marcha.yaw || 0, bx = o.x + Math.sin(y) * .55 * this.k, bz = o.z + Math.cos(y) * .55 * this.k; for (const l of VIVOS) if (l.tipo === 'liebre' && !l.sujetaDe) { const d = Math.hypot(l.objeto.position.x - bx, l.objeto.position.z - bz); if (d < dm) dm = d; } const dt_ = this._dtA || 0, vc = dt_ > 0 && this._dPA !== undefined ? (this._dPA - dm) / dt_ : 0; this._vcP = (this._vcP || 0) + (vc - (this._vcP || 0)) * .3; this._dPA = dm; this.marcha.dPresa = dm < 50 ? dm / this.k : undefined; this.marcha.ttcPresa = dm < 50 ? dm / Math.max(.8, this._vcP) : undefined; } // distancia de la boca a la liebre: abre la boca solo en el último tramo
    const p = this.presa_; if (p) { const du = est.dueno; if (du && p.sujT > 1.5 && this.marcha.v < .8 && Math.hypot(du.x - this.objeto.position.x, du.z - this.objeto.position.z) < 2.0) p.suelta_(true); return null; }
    if ((est.vel || 0) < 1.2) for (const l of VIVOS) if (l.sujetaDe && l.sujetaDe !== this) { const h = l.sujetaDe.objeto.position, d = Math.hypot(h.x - this.objeto.position.x, h.z - this.objeto.position.z); if (d < 3.5) { this.huele = (this.huele || 0) + (this._dtA || 0); if (this.huele < 3) e.accion = 'olfatear'; e.presa = { x: h.x / this.k, z: h.z / this.k }; return null; } }
    this.huele = 0; return null;
  }
  // sucesos de este fotograma: [{ tipo, pos, fuerza, dir }]
  get eventos() { return this.marcha.ev; }
  golpe(dx, dz, fuerza = .6) { this.marcha.golpe(dx, dz, fuerza); }
  tropezar(fuerza = .7) { this.marcha.tropieza(fuerza); }
  arrimar(x) { this.marcha.arrT = lim(x, -.24, .24); } // m hacia +x (izquierda del animal): ladea el tronco hacia el rival
  collarVisible(si) { this.op.collar = !!si; }
  liberar() { VIVOS.delete(this); this.objeto.removeFromParent(); if (this.pelo) { this.pelo.liberar(); this.pelo = null; } if (this.malla.skeleton) this.malla.skeleton.dispose(); this.objeto.traverse(o => { if (o.isMesh && o.material) o.material.dispose(); if (o.userData.propia) o.geometry.dispose(); }); }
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
    choques(lista) { for (let i = 0; i < lista.length; i++) for (let j = i + 1; j < lista.length; j++) { const a = lista[i], b = lista[j]; if (a.tipo !== 'galgo' || b.tipo !== 'galgo') continue; const p = a.objeto.position, q = b.objeto.position, dx = p.x - q.x, dz = p.z - q.z; if (Math.abs(dx) > 1 || Math.abs(dz) > 1) continue; const s = a.marcha.sy, c = a.marcha.cy, la = dx * c - dz * s, lo = dx * s + dz * c; if (Math.abs(la) < .24 && Math.abs(lo) < .75) { const f = (1 - Math.abs(la) / .24) * lim(.25 + (a.marcha.v + b.marcha.v) / 40, 0, 1), l = la < 0 ? -1 : 1; if (a.marcha.f.enf <= 0) a.golpe(c * l, -s * l, f); if (b.marcha.f.enf <= 0) b.golpe(-c * l, s * l, f); } if (a.marcha.rag && b.marcha.rag) Muneco.separa(a.marcha.rag.m, b.marcha.rag.m); /* con la física los cuerpos no se atraviesan */
        /* disputa hombro con hombro: si corren a la par y se cierran, se arriman (tronco ladeado hacia el otro) y, al tocarse, empujón: los dos acusan el golpe y el más flojo pierde el paso o tropieza */
        const m = a.marcha, n = b.marcha, d = Math.hypot(dx, dz), ah = m.t; if (d < 1.15 && d > 1e-4 && m.v > 5 && n.v > 5 && Math.abs(lo) < .85) { const K = a._ch || (a._ch = new Map()), o = K.get(b) || { d, t: ah, vc: 0, tg: 0 }, h = ah - o.t; if (h > .001 && h < .25) o.vc += ((o.d - d) / h - o.vc) * Math.min(1, h * 6); else if (h >= .25) o.vc = 0; o.d = d; o.t = ah; K.set(b, o); if (o.vc > .45) { o.tc = ah; o.vm = Math.max(o.vm || 0, o.vc); } else if (o.vc < -.3 || ah - (o.tc || -9) > .6) { o.vm = 0; if (o.vc < -.3) o.tc = -9; }
          const pa_ = a.punto('cuerpo', _w5), xa = pa_.x, za = pa_.z, pb_ = b.punto('cuerpo', _w5), dv = Math.hypot(xa - pb_.x, za - pb_.z), lb = -dx * b.marcha.cy + dz * b.marcha.sy, w = suave(1.15, .70, d) * suave(5, 9, Math.min(m.v, n.v)) * (ah - (o.tc || -9) < .5 ? 1 : .3), ar = ah < o.tg ? 0 : lim((dv + Math.abs(m.arr || 0) + Math.abs(n.arr || 0) - .28) / 2, 0, .22) * w; /* dv: distancia entre los cuerpos que se ven */ /* nunca más cerca de 0,27 m entre ejes: los hombros se tocan, no se atraviesan; tras el golpe se separan un momento */ a.arrimar(la > 0 ? -ar : ar); b.arrimar(lb > 0 ? -ar : ar);
          if (ah - (o.tc || -9) < .3 && dv < .40 && ah > o.tg) { o.tg = ah + 1.2; const f = lim(.15 + Math.max(o.vc, o.vm || 0) / 4, .2, 1.0), fa = f * (m.v < n.v ? 1.15 : .85), fb = f * (m.v < n.v ? .85 : 1.15); a.golpe(dx, dz, fa); b.golpe(-dx, -dz, fb); o.vc = 0; o.vm = 0; o.tc = -9; } } } },
    genesDe, cruzaGenes, pelajeDe,
    calidad(n) { PELO_CAL = lim(n | 0, 0, 2); for (const b of VIVOS) if (b.pelo) b.pelo.nivel(PELO_CAL); }, // 0 baja, 1 media, 2 alta
    // sitios de la camada junto a la barriga de una madre con accion 'madre': [{ x, z, h }] en el mundo, para cachorros con accion 'mamar'
    sitiosCamada(madre, n) { const o = madre.objeto, y = Math.atan2(2 * (o.quaternion.x * o.quaternion.z + o.quaternion.w * o.quaternion.y), 1 - 2 * (o.quaternion.x ** 2 + o.quaternion.y ** 2)), c = Math.cos(y), s = Math.sin(y), L = []; for (let i = 0; i < n; i++) { const z = mezcla(-.24, .12, n < 2 ? .5 : i / (n - 1)) * madre.k, x = -(.50 + .03 * (i % 2)) * madre.k; L.push({ x: o.position.x + x * c + z * s, z: o.position.z - x * s + z * c, h: y + Math.PI / 2 + (i - n / 2) * .07 }); } return L; },
    crearTrailla: op => new Trailla(op), crearManos: op => new Manos(R.galguero || null, op || {}),
  };
}
// Versión inmediata, sin descargar nada
export function animalesRespaldo(THREE) { prepara(THREE); return fabrica({}); }
// loaders: { GLTFLoader } (la clase) o { gltf } (una instancia). Nunca falla: lo que no llegue usa el respaldo.
export async function cargarAnimales(THREE, loaders = {}, onProgreso) {
  prepara(THREE); const R = {}, L = loaders.gltf || loaders.gltfLoader || (loaders.GLTFLoader && new loaders.GLTFLoader()), lista = ['galgo', 'liebre', 'galguero']; let n = 0;
  try { PELO = await import('./pelo.js'); } catch (e) { PELO = null; console.warn('[animales] sin pelo.js:', e && e.message); }
  await Promise.all(lista.map(async t => { try { if (L) { const g = await L.loadAsync(BASE + t + '.glb'); R[t] = t === 'galguero' ? preparaPersona(g) : reposoDe(g, t); } } catch (e) { console.warn('[animales] uso el respaldo de', t, e && e.message); } n++; if (onProgreso) try { onProgreso(n / lista.length); } catch (e) { } }));
  return fabrica(R);
}
