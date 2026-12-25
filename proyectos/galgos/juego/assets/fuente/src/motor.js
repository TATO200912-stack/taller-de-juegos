// ===================== MOTOR DE MARCHA (sin clips: todo se calcula en cada fotograma) =====================
// Marco de trabajo: posición del animal + rumbo visual. +z delante, +y arriba, +x izquierda. Giro +x = el morro baja / la pata va atrás.
let T3 = null;
const TAU = Math.PI * 2, G = 9.81;
const lim = (x, a, b) => x < a ? a : x > b ? b : x, mezcla = (a, b, t) => a + (b - a) * t, frac = x => x - Math.floor(x);
const suave = (a, b, x) => { const t = lim((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const dAng = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
const campana = (s, c = .5) => { s = lim(s, 0, 1); const x = s < c ? s / c * .5 : .5 + (s - c) / (1 - c) * .5; return Math.max(0, Math.sin(Math.PI * x)) ** 1.5; };
const azar = x => frac(Math.sin(x * 127.1 + 311.7) * 43758.5453);

// ---- andaduras: toques = fase en que pisa cada pata [DI, DD, TI, TD] (delantera izda/dcha, trasera izda/dcha)
const MARCHA = {
  galgo: {
    umbral: [1.75, 4.3], recorrido: [0.9, 1.0], // apoyo real a 17 m/s: 0,050-0,053 s (REFERENCIA_REALISMO.md A1)
    paso: v => ({ f: .92 + .60 * v, ap: [.62, .62], toques: [.25, .75, 0, .5], alza: [.060, .055], dy: -.004, bote: .007, fb: .12, cab: .012, fc: .1, flex: .02, ff: 0, desv: [0, 0], pl: [[0.08, 1.885, 2.478, 0.3], [-0.1, 1.885, 2.129, 0.22]], cuello: .16, cola: .05, ancho: [.82, .82], ondula: .045 }),
    trote: v => ({ f: 1.45 + .34 * v, ap: [.43, .43], toques: [.5, 0, 0, .5], alza: [.115, .090], dy: -.012, bote: .016, fb: .46, cab: .008, fc: .2, flex: .035, ff: .1, desv: [.02, .02], pl: [[0.14, 1.431, 2.059, 0.4], [-0.16, 1.501, 1.78, 0.32]], cuello: .22, cola: .30, ancho: [.66, .66], ondula: .03 }),
    // Galope rotatorio de doble suspensión: TD -> TI -> (suspensión extendida) -> DI -> DD -> (suspensión recogida)
    galope: v => { const k = suave(4, 13, v); return { f: Math.min(3.9, 3.25 + .015 * v), ap: [.30, .30], toques: [.42, .55, .055, 0], alza: [.05, .10], dy: 0.018, bote: 0.024, fb: 0.25, cab: mezcla(0.077, 0.11, k), fc: 0.500, flex: mezcla(0.5, 0.8, k), ff: 0.939, desv: [-0.02, 0.16], pl: [[0.3, 0.95, 1.05, 0.6], [-0.4, 0.75, 0.95, 0.5]], cuello: mezcla(.45, 1.25, k), cola: .55, ancho: [.80, mezcla(1.0, 1.32, k)], ondula: 0, ...(globalThis.GAL_GALOPE || {}) }; }, // GAL_GALOPE: solo para afinar en las pruebas
  },
  liebre: {
    umbral: [.01, .02], recorrido: [0.30, 0.42],
    paso: v => MARCHA.liebre.galope(v), trote: v => MARCHA.liebre.galope(v),
    // La liebre corre a saltos: manos casi seguidas y pies juntos, que pisan por delante de las manos
    galope: v => { const k = suave(2, 12, v); return { f: 1.7 + suave(0, 4, v) + .062 * v, ap: [.22, .30], toques: [.50, .62, .035, 0], alza: [mezcla(.030, .052, k), mezcla(.030, .058, k)], dy: 0.005, bote: mezcla(0.019, 0.032, k), fb: 0.218, cab: mezcla(.09, .05, k), fc: 0.514, flex: mezcla(.75, 1.15, k), ff: 0.82, desv: [0.006, 0.0], pl: [[0.22, 1.082, 1.92, 0.4], [-0.4, 1.012, 1.222, 0.45]], cuello: mezcla(.1, .42, k), cola: .3, ancho: [.72, 1.1], ondula: 0 }; },
  },
};
// caña: cuánto sigue a la línea de la pata [mano delante, mano detrás, carga de la muñeca, pie delante, pie detrás, carga del corvejón]
const CANA = { galgo: [0.808, 0.954, 0.179, 0.9, 1.088, 0.164], liebre: [0.79, 0.5, 0.0, 0.698, 1.193, -0.027] };
const CLAVES = ['f', 'dy', 'bote', 'cab', 'flex', 'cuello', 'cola', 'ondula'], PARES = ['ancho', 'ap', 'alza', 'desv'];

// ---- posturas: se suman a la marcha o al reposo. mz/pz: manos/pies adelante · mx/px: separación · am/at: caña · cu/ca: cuello y cabeza
// agarre de cada suelo 
const AGARRE_G = 10.5; // m/s² de agarre lateral del galgo: el mismo de aG en index.html (antes 13,8)
const AGARRE = { rastrojo: 1, barbecho: .84, siembra: .92, camino: 1.04, linde: .9 }; // los mismos de la simulación (SU en index.html); el galgo aguanta AGARRE_G m/s² por este factor
// articulaciones en vuelo o al rodar: [escápula, hombro o cadera, codo o babilla, muñeca o corvejón, dedos]. Ángulos interiores en radianes, siempre dentro de lo anatómico
const ARTIC = { manoSube: [.10, .55, 1.15, 1.75, .5], manoBaja: [-.30, -.62, 2.35, 2.9, -.1], pieSube: [0, .55, 2.35, 2.55, .75], pieBaja: [0, -.75, 1.15, 1.55, .2], manoFloja: [0, .18, 1.55, 2.2, .4], pieFlojo: [0, -.30, 1.50, 1.75, .35] };
// patas que descansan en el suelo: postura por articulaciones [escápula, hombro o cadera, codo o babilla, muñeca o corvejón, dedos]; m manos, p pies
const ECHA = { m: [0, 0, .80, 2.86, 1.22], p: [0, -.82, .80, 1.0, .12] }, SUELO = { sentado: { p: [0, -.18, .80, .86, .08] }, rascarse: { p: [0, -.18, .80, .86, .08] }, tumbado: ECHA, mamar: ECHA, jugar: { m: [0, -.38, .84, 2.86, 1.15] }, dormir: { m: [0, .74, .80, 1.25, .5], p: [0, -.62, .80, .82, .3] }, madre: { m: [0, -.05, 1.75, 2.5, .35], p: [0, -.42, 1.75, 2.15, .3] } };
const NEUTRO = { dy: 0, cab: 0, flex: 0, mz: 0, pz: 0, mx: 0, px: 0, am: 0, at: 0, cu: 0, ca: 0, boca: 0, lengua: 0, cola: 0, colaL: 0, ore: 0, resp: .25, ovi: 0, ojo: 0, lad: 0 };
const POSTURA = {
  galgo: {
    idle: { resp: .25 }, alerta: { cu: -.20, ca: .05, ore: 1, cola: .35, dy: .006, resp: .15, mz: .01 },
    andar: { resp: .3 }, trotar: { resp: .5 }, galopar: { resp: .6 }, volver: { boca: .20, lengua: .65, resp: 1, cola: .25, cu: .08 },
    atraillado: { cu: -.02, resp: .3, cola: .05 },
    tirar: { dy: -.030, cab: .05, mz: -.05, pz: -.10, cu: .20, ca: -.16, ore: 1, cola: .55, resp: .8, boca: .10 },
    beber: { dy: -.090, cab: .40, mz: .03, mx: .05, cu: 1.88, ca: .12, boca: .10, lengua: .55, resp: .2, cola: -.03 },
    jadear: { boca: .34, lengua: 1, resp: 1, cu: .10, ca: -.10, cola: -.02, dy: -.006 },
    cobrar: { dy: -.05, cab: .26, mz: .03, mx: .04, cu: 1.55, ca: .22, boca: .26, resp: .8, cola: .30 },
    tumbado: { dy: -.325, cab: -.02, flex: .12, mz: .255, mx: .012, pz: .235, px: .055, cu: -.05, ca: .04, cola: .75, colaL: .35, resp: .3 },
    lanzar: { dy: -.055, cab: .10, cu: .42, ca: -.10, boca: .03, cola: .25, resp: .5 },
    derrapar: { dy: -.075, cab: -.13, flex: .42, mz: .10, pz: .13, mx: .035, px: .040, cu: -.10, ca: .08, cola: .55, resp: .6 },
    sentado: { dy: -.258, cab: -.72, flex: .34, mz: .01, pz: .245, px: .050, cu: -.02, ca: .02, cola: .95, resp: .3 },
    mirar: { cu: -.16, ca: .02, ore: .7, cola: .30, resp: .3 }, acariciar: { dy: -.010, cu: -.04, ca: -.10, ore: -.8, cola: .25, resp: .25, ojo: .72, lad: .10 },
    jugar: { dy: -.135, cab: .37, mz: .245, mx: .035, pz: -.02, cu: -.42, ca: -.10, ore: .7, cola: 1.0, boca: .28, lengua: .4, resp: .9 }, perseguirse: { boca: .24, lengua: .5, resp: .8, ore: .2, cola: .55 },
    comer: { dy: -.080, cab: .38, mz: .03, mx: .045, cu: 1.86, ca: .14, boca: .10, resp: .3, cola: .10 }, morder: { dy: -.085, cab: .15, mz: .10, pz: -.10, mx: .03, px: .03, cu: .55, ca: -.10, boca: .17, ore: -.4, cola: .55, resp: .9 },
    dormir: { flex: 1.72, cu: .10, ca: .30, ovi: 1, ojo: 1, cola: .55, resp: .12, ore: -.2 }, madre: { cu: .22, ca: .02, resp: .3, ore: -.1, ojo: .35, flex: .10 }, mamar: { dy: -.330, flex: .15, mz: .25, pz: .20, px: .06, cu: -.02, ca: -.12, boca: .10, resp: .4, ojo: .85, cola: .55 },
    saltar: { cu: .10, cola: .35, resp: .5 }, caer: { cu: .35, ca: .10, cola: .1, resp: .9 }, sacudirse: { dy: -.012, cu: .20, ca: -.05, mx: .02, px: .02, ore: -.2, resp: .4 },
    rascarse: { dy: -.258, cab: -.72, flex: .34, mz: .01, pz: .245, px: .050, cu: .30, ca: .30, cola: .6, resp: .3, ore: -.4, lad: .16, ojo: .55 },
    bostezo: { cu: -.12, ca: -.30, boca: .58, lengua: 0, ojo: .75, ore: -.6, resp: .2, cola: .05 },
    marcar: { dy: -.012, cab: .04, px: .02, cu: .10, ca: .05, cola: .5, resp: .3 }, marcarH: { dy: -.13, cab: -.30, flex: .22, pz: .15, px: .03, cu: .05, ca: .05, cola: .25, resp: .3 },
    levantarse: { dy: -.13, cab: -.36, flex: .18, pz: .12, px: .02, cu: -.02, ca: .02, cola: .4, resp: .4 },
    estirarse: { dy: -.095, cab: .21, mz: .11, pz: -.01, cu: -.32, ca: -.12, boca: .30, lengua: .3, cola: .45, resp: .3 }, olfatear: { dy: -.060, cab: .30, mz: .02, mx: .02, cu: 1.80, ca: .10, resp: .9, cola: .15 },
  },
  liebre: {
    idle: { dy: -.040, cab: -.13, flex: .55, pz: .062, at: -.50, resp: .8, ore: .75 },
    alerta: { dy: -.018, cab: -.42, flex: .35, pz: .055, at: -.48, cu: -.10, ca: .30, resp: .6, ore: 1 },
    encamada: { dy: -.126, cab: .0, flex: .22, mz: .046, am: -1.45, pz: .085, at: -.56, px: .016, cu: .50, ca: -.42, ore: -1, resp: .35 },
    galopar: { ore: -.45, resp: 1 }, quiebro: { dy: -.045, cab: -.05, flex: .30, mz: .03, pz: .05, mx: .025, px: .040, ore: -.5, resp: 1 }, saltar: { ore: -.6 }, saltoLateral: { ore: -.6 }, amago: { dy: -.030, flex: .25, mx: .02, px: .03, ore: -.4, resp: 1 }, tumbado: { ore: -.5, resp: .1, cu: .15 }, caer: { ore: -.5 }, sacudirse: { dy: -.04, cab: -.13, flex: .5, pz: .06, at: -.5, ore: .3 }, olfatear: { dy: -.045, cab: .02, flex: .45, pz: .06, at: -.5, cu: .55, ca: .1, ore: .5, resp: 1 },
  },
};

class Marcha {
  constructor(huesos, reposo, tipo, semilla = 1) {
    this.b = huesos; this.r = reposo; this.edad = reposo.edad === undefined ? .5 : reposo.edad; this.cria = tipo === 'galgo' ? suave(.24, .02, this.edad) : 0; this.mozo = tipo === 'galgo' ? suave(.08, .22, this.edad) * suave(.5, .34, this.edad) : 0; this.viejo = tipo === 'galgo' ? suave(.75, 1, this.edad) : 0; this.baja_ = reposo.pecho ? reposo.pecho / .402 : 1; this.gordo = reposo.gordo || 1; this.zanca = reposo.zanca || 1; this.tipo = tipo; this.M = MARCHA[tipo]; this.P = POSTURA[tipo]; this.E = reposo.escala || 1;
    const V = (n, l) => { const p = reposo.J[n + (l || '')]; return new T3.Vector3(p[0], p[1], p[2]); }; this.J = {}; for (const n in reposo.J) this.J[n] = V(n);
    this.q = {}; for (const n in huesos) this.q[n] = new T3.Quaternion(); this.q._lean = new T3.Quaternion();
    this.p = {}; for (const n of ['cuerpo', 'lum1', 'pelvis', 'tor1', 'tor2']) this.p[n] = V(n);
    this.padre = {}; this.loc = {}; for (const n in huesos) { const pa = reposo.padre[n]; this.padre[n] = pa; this.loc[n] = pa ? this.J[n].clone().sub(this.J[pa]) : this.J[n].clone(); }
    this.K = CANA[tipo].slice(); this.patas = [];
    for (let i = 0; i < 4; i++) {
      const del = i < 2, L = i % 2 ? 'D' : 'I', n = del ? ['hum', 'rad', 'car', 'ded'] : ['fem', 'tib', 'met', 'dedp'], j = n.map(k => V(k, L));
      const punta = new T3.Vector3(j[3].x, 0, j[3].z + reposo.dedo), c = { i, del, L, s: i % 2 ? -1 : 1, n: n.map(k => k + L), j, punta, base: del ? V('esc', L) : V('pelvis'),
        v01: j[1].clone().sub(j[0]), v12: j[2].clone().sub(j[1]), v23: j[3].clone().sub(j[2]), vp: punta.clone().sub(j[3]) };
      c.a = c.v01.length(); c.b = c.v12.length(); c.c = c.v23.length();
      const an = g => Math.sqrt(c.a * c.a + c.b * c.b - 2 * c.a * c.b * Math.cos(g * Math.PI / 180)); c.dmin = an(tipo === 'galgo' ? (del ? 40 : 38) : 27); c.dmax = an(del ? 158 : 154);
      c.lam0 = Math.atan2(j[0].z - j[3].z, j[0].y - j[3].y);
      Object.assign(c, { apoyo: true, ancla: new T3.Vector3(), s0: new T3.Vector3(), pos: punta.clone(), t: 0, dur: 0, toque: 0, tau: 0, pl: 0, fa: 0, espera: false, modo: 0, s: 0, obj: new T3.Vector3(), fl: [0, 0, 0, 0], nb: (del ? ['esc' + L] : []).concat(n.map(k => k + L)), L0: [0, 1, 2, 3, 4].map(() => new T3.Quaternion()), fi0: undefined, falta: 0 }); this.patas.push(c);
    }
    this.fase = frac(semilla * .618 + azar(semilla * 7.7)); this.w = [1, 0, 0]; this.amp = 0; this.v = 0; this.giro = 0; this.incl = 0; this.pend = 0; this.tanP = 0; this.hund = 0; this.nuevo = true; this.yaw = null; this.pos = new T3.Vector3(); this.extra = new T3.Vector3(); this.t = semilla * 3.7; this.sem = semilla;
    this.S = { ...NEUTRO }; this.bocaLance = 0; this.sacude = 0; this.sujeta = null; this.dS = {}; this.acc = ''; this.antes = ''; this.tAcc = 0; this.curva = 0; this.aire = 0; this.vy = 0; this.miraT = 0; this.miraA = 0; this.miraY = 0; this.sinMover = 0; this.oreV = 0; this.oreP = 0; this.colaY = 0; this.colaV = 0; this.par = null; this.resp = semilla; this.dyA = 0;  this.cy = 1; this.sy = 0; this.qx = 0; this.qz = 0; this.yawO = 0; this.asienta = [0, 0, 0]; this.anda = false; this.ev = []; this.lag = {}; this.fz = [0, 0, 0, 0]; this.mu = 1; this.sube = 0; this.f = { y: 0, vy: 0, x: 0, vx: 0, r: 0, vr: 0, cr: 0, vcr: 0, res: 0, piel: 0, vp: 0, tev: 0, sac: 0, trop: 0, enf: 0, cae: null, rod: 0, echado: 0, gesto: '', tg: 0, prox: 4 + 6 * azar(semilla * 2.3), sucio: 0 }; this.acel = 0; this.vAnt = 0; this.asp = [0, 0]; this.mano = azar(semilla * 3.1) < .5 ? -1 : 1; this.ritmo = .965 + .07 * azar(semilla * 5.3 + 1); this.brio = .93 + .14 * azar(semilla * 9.7 + 2);
  }
  // altura del terreno en el marco del animal
  suelo(x, z) {
    if (!this.H) return z * this.tanP;
    const c = this.cy, s = this.sy; return this.H(this.pos.x + x * c + z * s, this.pos.z - x * s + z * c) - this.pos.y;
  }
  // Terreno para el cuerpo: media ponderada a lo largo de 2,6 m (tres surcos), seguida por un filtro crítico con velocidad, que no se retrasa en las cuestas.
  // Solo los pies buscan el relieve fino. Así el tronco no copia los surcos aunque se crucen a 17 m/s.
  firme(est, pos, dt) {
    if (!this.H) { const m = Math.atan(Math.tan(lim(est.pendiente || 0, -.7, .7))); this.pend = this.ini ? m : this.pend + (m - this.pend) * (1 - Math.exp(-dt * 12)); this.plano = 0; this.alto_ = 0; return; }
    const L = 1.3 / (this.kr || 1), c = this.cy, s = this.sy; let y = 0, m = 0, w2 = 0, w0_ = 0; for (let i = 0; i < 13; i++) { const u = (i - 6) / 6.5, w = Math.cos(u * Math.PI / 2) ** 4, z = u * L, h = this.H(pos.x + z * s, pos.z + z * c); y += w * h; m += w * z * h; w2 += w * z * z; w0_ += w; } y /= w0_; m = lim(m / w2, -1, 1);
    const alto = pos.y - y, salta = est.accion === 'saltar' || est.accion === 'saltoLateral' || alto > .16 || (this.salta && alto > .05); this.salta = salta; this.alto_ = salta ? alto : 0; const T = this.T || (this.T = { y, v: 0, m, a: 0 });
    if (this.ini || dt <= 0 || Math.abs(y - T.y) > .6) { T.y = y; T.v = 0; T.m = m; T.a = 0; } else { const n = Math.ceil(dt / .009), e = dt / n, w0 = 13, w1 = 10; const vy = (y - (this.yAnt === undefined ? y : this.yAnt)) / dt; this.vyS = (this.vyS || 0) + (vy - (this.vyS || 0)) * (1 - Math.exp(-dt * 9)); for (let i = 0; i < n; i++) { T.v += ((y - T.y) * w0 * w0 + (this.vyS - T.v) * 2 * w0) * e; T.y += T.v * e; T.a += ((m - T.m) * w1 * w1 - T.a * 2 * w1) * e; T.m += T.a * e; } } this.yAnt = y;
    this.pend = Math.atan(T.m); this.plano = T.y - (pos.y - Math.max(0, this.alto_));
  }
  base_(x, z) { return this.H ? this.plano + z * this.tanP : z * this.tanP; }
  aMarco(w, o) { const dx = w.x - this.qx, dz = w.z - this.qz; return o.set(dx * this.cy - dz * this.sy, w.y - this.pos.y, dx * this.sy + dz * this.cy); }
  aMundo(m, o) { return o.set(this.qx + m.x * this.cy + m.z * this.sy, m.y + this.pos.y, this.qz - m.x * this.sy + m.z * this.cy); }

  actualizar(objeto, dentro, est, dt) {
    this.ev.length = 0; dt = lim(dt || 0, 0, .1); const n = dt > 1 / 45 && !this.barato ? Math.ceil(dt * 60) : 1;
    const p1 = objeto.position, e = objeto.quaternion, yaw1 = Math.atan2(2 * (e.x * e.z + e.w * e.y), 1 - 2 * (e.x * e.x + e.y * e.y));
    if (this.yaw === null) { this.pos.copy(p1); this.yaw = this.yawO = yaw1; this.ini = true; }
    const reini0 = this.ini; let reini = reini0; const p0 = _v0.copy(this.pos), y0 = this.yawO; if ((this.nuevo && dt > 0) || p0.distanceTo(p1) > .5 + (est.vel || 0) * dt * 4) { if (dt > 0) this.nuevo = false; p0.copy(p1); this.pos.copy(p1); this.yaw = this.yawO = yaw1; this.ini = reini = true; this.extra.set(0, 0, 0); }
    for (let i = 1; i <= n; i++) { const k = i / n; this.paso(_v1.copy(p0).lerp(p1, k), y0 + dAng(yaw1 - y0) * k, est, dt / n); }
    if (reini && this.rag && !est.pinza) this.rag = null; if (this.pideRag || this.rag) this.fisica(dt, est, p0); this.pideRag = null;
    dentro.rotation.y = dAng(this.yaw - yaw1) + 0; this.aplica(reini ? 0 : dt);
  }

  paso(pos, yawO, est, dt) {
    const M = this.M, S = this.S, galgo = this.tipo === 'galgo', E = this.E, h = Math.max(dt, 1e-4);
    // --- movimiento real: el ritmo sale del desplazamiento medido; si el objeto está quieto pero vel > 0 funciona como en una cinta
    const dx = pos.x - this.pos.x, dz = pos.z - this.pos.z, dyw = pos.y - this.pos.y, vm = Math.hypot(dx, dz) / h, ve = Math.max(0, est.vel || 0);
    if (dt > 0) this.sinMover = vm < ve * .1 && ve > .25 ? this.sinMover + dt : 0; this.pos.copy(pos);
    const cinta = this.sinMover > .05 || (this.sinMover > 0 && this.v < .3), vr = est.vel === undefined || (ve < .3 && vm > 1.2 && dt > 0 && !this.ini) ? vm : ve; /* si el juego mueve al animal sin decir su velocidad (repetición), se usa la medida */ this.v += (vr - this.v) * (1 - Math.exp(-dt * 14)); const v = this.v;
    const maxG = (galgo ? 11 : 16) * dt, dg = dAng(yawO - this.yaw), gm = dt > 0 ? dAng(yawO - this.yawO) / h : this.giro; this.yawO = yawO; this.yaw += lim(dg, -maxG, maxG);
    if (cinta) { this.extra.x += Math.sin(this.yaw) * ve * dt; this.extra.z += Math.cos(this.yaw) * ve * dt; }
    this.qx = pos.x + this.extra.x; this.qz = pos.z + this.extra.z; this.cy = Math.cos(this.yaw); this.sy = Math.sin(this.yaw);
    const giro = lim(cinta ? (est.giro || 0) : gm, -12, 12); this.giro += (giro - this.giro) * (1 - Math.exp(-dt * 12));
    // rumbo real del desplazamiento frente al del cuerpo: la diferencia es el derrape que manda la simulación
    if (!cinta && dt > 0 && vm > 1.5 && !this.ini) { const cr = Math.atan2(dx, dz), an = this.rumbo === undefined ? cr : this.rumbo, w = lim(dAng(cr - an) / h, -9, 9); this.rumbo = cr; this.wR = (this.wR || 0) + (w - (this.wR || 0)) * (1 - Math.exp(-dt * (galgo ? 11 : 18))); let sl = dAng(cr - this.yaw); if (Math.abs(sl) > 1.3) sl = 0; this.sl = (this.sl || 0) + (sl - (this.sl || 0)) * (1 - Math.exp(-dt * 18)); }
    else { this.rumbo = undefined; this.wR = this.giro; this.sl = (this.sl || 0) * Math.exp(-dt * 10); }
    this.H = est.H || null; this.t += dt; this.firme(est, pos, dt); this.tanP = Math.tan(this.pend);
    // --- acción
    let acc = est.accion || 'idle'; const F = this.f; if (acc === 'tumbarse') acc = 'tumbado';
    // vida en reposo: de vez en cuando se sacude, se estira u olfatea por su cuenta (est.quieto lo evita)
    F.enf -= dt; if (this.acc0 !== acc) { this.acc0 = acc; F.gesto = F.sucio > 0 && v < .3 ? 'sacudirse' : ''; F.tg = 0; if (F.gesto) F.sucio = 0; }
    if (v < .15 && !est.quieto && (acc === 'idle' || acc === 'alerta' || acc === 'jadear' || acc === 'atraillado' || acc === 'mirar')) { F.tg += dt; if (F.gesto) { if (F.tg > (F.gesto === 'sentado' ? 4.5 : F.gesto === 'olfatear' ? 2.8 : F.gesto === 'estirarse' ? 2.4 : F.gesto === 'rascarse' ? 2.6 : F.gesto === 'bostezo' ? 2.0 : 1.3)) { F.gesto = ''; F.tg = 0; F.prox = 5 + 9 * azar(this.t + this.sem); } } else if (F.tg > F.prox) { const z = azar(this.t * 3.1 + this.sem); F.gesto = galgo && acc === 'atraillado' ? (z < .22 ? 'bostezo' : z < .42 ? 'sentado' : z < .58 ? 'rascarse' : z < .78 ? 'olfatear' : 'sacudirse') : this.cria > .4 && z < .45 ? 'sentado' : z < .30 ? 'sacudirse' : z < .48 && galgo ? 'estirarse' : z < .62 && galgo ? 'bostezo' : z < .74 && galgo ? 'rascarse' : 'olfatear'; F.tg = 0; } } else if (v > .3 && F.gesto) F.gesto = '';
    if (F.gesto && this.P[F.gesto]) acc = F.gesto; if (!this.P[acc]) acc = v > .2 ? 'galopar' : 'idle'; if (acc !== this.acc) { this.antes = this.acc; this.acc = acc; this.tAcc = 0; } this.tAcc += dt;
    const fat = lim(est.fatiga || 0, 0, 1);
    // una pata con su propia postura: rascarse (pie izquierdo al cuello), marcar (macho, pie derecho en alto) o la pata coja en alto, parado
    this.coj = galgo ? lim(est.cojera || 0, 0, 1) : 0; this.pc = est.pataCoja === undefined ? 0 : lim(est.pataCoja | 0, 0, 3); { let ov = null; const sw = Math.sin(this.t * 44);
      if (galgo && acc === 'rascarse' && this.tAcc > .55) { ov = []; ov[2] = [0, -1.9 + .18 * sw, .80, 1.1, .5, .16]; }
      else if (galgo && acc === 'marcar' && this.tAcc > .4) { ov = []; ov[3] = [0, .25, 1.45, 1.6, .35, .55]; }
      else if (this.coj > .45 && v < .2) { ov = []; ov[this.pc] = this.pc < 2 ? [0, .30, 1.45, 1.6, .5, .12] : [0, .25, 1.3, 1.35, .4, 0]; }
      this.patOv = ov; }
    // caída: se vence de manos, rueda sobre el lomo y se levanta; todo con tope de giro y articulaciones dentro de sus límites
    if (acc === 'levantarse' && this.tAcc > .75) acc = 'idle'; if (acc === 'marcar' && this.hembra) acc = 'marcarH'; if (acc === 'tumbarse') acc = 'tumbado';
    if (acc === 'caer' && !F.cae && !this.rag && this.antes !== 'caer!') { const C_ = { t: 0, s: this.giro >= 0 ? 1 : -1, v: Math.max(this.vMax || 0, v), n: (this.vMax || v) > 6 ? 1 : 0 }; if (this.conFisica()) this.pideRag = { tipo: 'caida', s: C_.s, v: C_.v }; else F.cae = C_; this.antes = 'caer!'; F.sucio = 1; if (F.cae) this.evento('caida', 0, .2 * E, lim(F.cae.v / 13, .3, 1.3)); } if (acc !== 'caer' && this.antes === 'caer!') this.antes = 'caer';
    if (!galgo && acc === 'tumbado' && this.antes !== 'tumbado' && this.tAcc < .05 && (this.vMax || 0) > 3 && !this.rag && !this.pideRag && this.conFisica()) this.pideRag = { tipo: 'cobro', v: this.vMax };
    this.vMax = Math.max(v, (this.vMax || 0) - dt * 14); let rueda = 0, hund = 0, morro = 0, floja = 0; const eje = galgo ? (this.r.pecho || .402) + .175 * this.gordo : .185, canto = galgo ? .125 * this.gordo : .062, tendido = tipo_ => galgo ? tipo_ === 'madre' : tipo_ === 'tumbado';
    if (F.cae) { const C = F.cae; C.t += dt; const u = C.t, giraT = C.n ? .62 : .50; hund = suave(0, .16, u) * (1 - suave(giraT + .02, giraT + .42, u)); morro = .34 * suave(0, .12, u) * (1 - suave(.16, .40, u)); rueda = C.n ? TAU * suave(.10, giraT + .06, u) : 1.35 * suave(.08, .30, u) * (1 - suave(.34, giraT + .10, u)); rueda *= -C.s; floja = suave(-.03, .09, u) * (1 - suave(giraT - .04, giraT + .12, u)); if (u > giraT + .44) { F.cae = null; this.evento('levanta', 0, 0, .3); } }
    F.echado += ((tendido(acc) ? 1 : 0) - F.echado) * (1 - Math.exp(-dt * 7)); if (F.echado > .002) { rueda = (galgo ? -1.52 : -1.38) * F.echado; hund = Math.max(hund, F.echado); floja = Math.max(floja, F.echado); }
    F.rueda = rueda; F.eje = eje; F.floja = floja; if (acc === 'dormir') { F.dor = Math.min(1, (F.dor || 0) + dt * .55); } else F.dor = Math.max(0, (F.dor || 0) - dt * 1.4); if (F.dor > 0) { const d = suave(.05, .95, F.dor); F.rueda += 1.50 * d; F.dorH = d * (eje - .078 * this.gordo); } else F.dorH = 0; F.hundido = Math.max(F.dorH || 0, hund * (eje - (galgo ? mezcla(canto, .074 * this.gordo, F.echado) : canto) - .035 * E * Math.abs(Math.cos(rueda))));
    if (F.pp > 0) { F.pp -= dt; const u = 1 - F.pp / .34; morro += .10 * F.fpp * campana(u, .35); F.hundido += .030 * E * F.fpp * campana(u, .45); } if (F.trop > 0) { F.trop -= dt; const u = 1 - F.trop / .42; morro += .22 * F.ftrop * campana(u, .35); hund = 0; F.hundido += .055 * E * F.ftrop * campana(u, .4); }
    const marcha = v > (galgo ? .12 : .10) && floja < .25 && !(F.dor > .3);
    // agarre: lo que pide la maniobra frente a lo que da el suelo
    const tS = est.suelo || (est.tipoSuelo ? est.tipoSuelo(this.pos.x, this.pos.z) : 'rastrojo'); this.tS = tS; this.mu = (AGARRE[tS] || .9) * (galgo ? AGARRE_G / G : 2.2); this.patinazo(acc, dt, marcha);
    if (F.res > .15 && marcha) { F.tev -= dt; if (F.tev <= 0) { F.tev = .11; const c = this.patas.filter(q => q.apoyo).sort((a, b) => (this.fz[b.i] || 0) - (this.fz[a.i] || 0))[0] || this.patas[2]; this.evento('derrape', c.pos.x, c.pos.z, F.res, { suelo: tS }); } if (F.res > 1.05 && v > 10 && this.t > (this.tPie || 0)) { this.tPie = this.t + 1.6; this.tropieza(F.res); } }
    // muelles del cuerpo: peso, golpes laterales, balanceo, grupa que se cruza y piel suelta
    const mu_ = (a, b, k, z, t0, w = h) => { const n = Math.ceil(dt / .009) || 1, e = dt / n; for (let i = 0; i < n; i++) { F[b] += ((t0 - F[a]) * k - F[b] * z) * e; F[a] += F[b] * e; } };
    if (dt > 0) { mu_('y', 'vy', 900, 26, 0); mu_('x', 'vx', 420, 24, 0); mu_('r', 'vr', 380, 22, 0); mu_('cr', 'vcr', 120, 17, (galgo ? .34 : .30) * Math.min(1, Math.abs(F.sx || 0) / 2.6) * (Math.abs(this.sl || 0) > .1 ? 0 : this.giro > 0 ? 1 : -1) * suave(3, 8, v)); mu_('piel', 'vp', 700, 13, lim(-(F.vy + (this.vyc || 0)) * .010, -.010, .010)); }
    if (dt > 0) for (const z of ['D', 'T']) { const a = 'm' + z, b = 'v' + z, m = 'mus' + z; F[b] = (F[b] || 0) - (this[m] || 0) * .34; this[m] = 0; const n = Math.ceil(dt / .006), e = dt / n; for (let i = 0; i < n; i++) { F[b] += (-(F[a] || 0) * 3400 - F[b] * 17) * e; F[a] = (F[a] || 0) + F[b] * e; } F[a] = lim(F[a], -.008, .008); }
    F.y = lim(F.y, -.045 * E, .03 * E); F.x = lim(F.x, -.09 * E, .09 * E); F.r = lim(F.r, -.35, .35); F.piel = lim(F.piel, -.012, .012);
    if (acc === 'sacudirse') F.sac = campana(lim(this.tAcc / 1.25, 0, 1), .4); else F.sac *= Math.exp(-dt * 12);
    // vuelo: lo da la altura sobre el terreno o, si no se conoce, el propio gesto de saltar
    const alto = this.alto_ || 0; this.vy += ((dt > 0 ? dyw / h : 0) - this.vy) * (1 - Math.exp(-dt * 18)); const ts = this.tAcc / .55;
    let aire = alto > .06 && !F.cae ? 1 : 0, tuck = lim(.5 - this.vy * .16, 0, 1); if (acc === 'saltar' && !this.H) { aire = ts > .18 && ts < .82 ? 1 : 0; tuck = lim(ts, 0, 1); }
    if (aire && !this.aire0) { this.evento('salto', 0, -.2 * E, lim(.4 + v / 14, 0, 1.3)); this.tuck = 0; } if (!aire && this.aire0) { const fz = lim(Math.abs(this.vyMin || 2) / 3.5, .25, 1.3); F.vy -= .55 * fz * E; this.evento('recepcion', 0, .3 * E, fz); } this.vyMin = aire ? Math.min(this.vyMin || 0, this.vy) : this.vyMin * .9; this.aire0 = aire;
    this.aire += (aire - this.aire) * (1 - Math.exp(-dt * 16));
    // --- andadura y sus parámetros
    let g = 2; if (galgo) { g = v < M.umbral[0] * (1 - .35 * this.cria) ? 0 : v < M.umbral[1] ? 1 : 2; if (acc === 'galopar' && v > 2.6) g = 2; if (acc === 'trotar' && v < 5.6 && v > 1.1) g = 1; if ((acc === 'andar' || acc === 'atraillado') && v < 2.1) g = 0; if (acc === 'derrapar' || acc === 'lanzar' || acc === 'saltar') g = 2; if (this.gAnt === 2 && g === 1 && v > 3.7) g = 2; } this.gAnt = g;
    const kw = 1 - Math.exp(-dt * (g === 2 ? 9 : 6.5)); for (let i = 0; i < 3; i++) this.w[i] += ((i === g ? 1 : 0) - this.w[i]) * kw;
    const A = [M.paso(Math.min(v, 2.6)), M.trote(lim(v, .8, 6)), M.galope(Math.max(v, galgo ? 2.4 : .6))], P = {}, sw = this.w[0] + this.w[1] + this.w[2];
    for (const c of CLAVES) { P[c] = 0; for (let i = 0; i < 3; i++) P[c] += A[i][c] * this.w[i] / sw; } for (const c of PARES) { P[c] = [0, 0]; for (let i = 0; i < 3; i++) { P[c][0] += A[i][c][0] * this.w[i] / sw; P[c][1] += A[i][c][1] * this.w[i] / sw; } }
    P.pl = [0, 1].map(k => [0, 1, 2, 3].map(j => (A[0].pl[k][j] * this.w[0] + A[1].pl[k][j] * this.w[1] + A[2].pl[k][j] * this.w[2]) / sw));
    if (!this.par) this.par = { fb: A[g].fb, fc: A[g].fc, ff: A[g].ff }; for (const c of ['fb', 'fc', 'ff']) this.par[c] = frac(this.par[c] + lim(dAng((A[g][c] - this.par[c]) * TAU) / TAU, -3 * dt, 3 * dt));
    // cambio de mano: la mano de dentro de la curva es la última en pisar
    if (this.giro > .35) this.mano = 1; else if (this.giro < -.35) this.mano = -1; const tq = A[g].toques; this.toques = g === 2 && this.mano < 0 ? [tq[1], tq[0], tq[3], tq[2]] : tq;
    const ac = this.acel = this.acel + (lim(dt > 0 ? (v - this.vAnt) / h : 0, -30, 30) - this.acel) * (1 - Math.exp(-dt * 6)); this.vAnt = v; const arr = suave(3, 10, ac) * suave(10, 5, v) * this.w[2] / sw, fre = suave(3, 11, -ac) * suave(.4, 3, v);
    P.f *= (1 + .22 * arr) * this.ritmo * (1 + .018 * Math.sin(this.t * .23 + this.sem * 5.1)); P.dy -= (.050 * arr + .055 * fre) * E; P.cab -= 0; P.flex *= this.brio * (1 - .2 * fre); { const al = lim(ac / G, -1.1, 1.1); P.desv = [P.desv[0] - .08 * al * E, P.desv[1] - .10 * al * E]; } this.asp = [arr, fre]; // el apoyo se corre para que la fuerza pase por el centro de masas
    if (acc === 'derrapar') { P.f = Math.max(P.f, 3.0); P.flex *= .55; P.ap = [.27, .29]; P.cuello *= .3; P.alza = P.alza.map(x => x * .75); } if (acc === 'quiebro') { P.ap = [.30, .36]; P.flex *= .8; }
    if (galgo) { const u = this.cria, mo = this.mozo, vj = this.viejo; P.f *= 1 - .05 * vj; P.bote *= 1 + 1.6 * u * (g === 1 ? 1.3 : .5) + .25 * mo; P.dy += .012 * u; P.ondula *= 1 + 2.2 * u + .8 * mo; P.ondula += .035 * u; P.flex *= 1 - .22 * vj; P.cab *= 1 + .5 * u + .25 * mo; P.ancho = P.ancho.map(x => x + (.45 * u + .12 * mo) * (1 - x * .4)); P.cola += .25 * u - .2 * vj; P.cuello += .10 * vj - .06 * u;
      if (u > .3 && v > 1.3 && this.t > (this.tTras || 3) && !F.cae) { this.tTras = this.t + 5 + 9 * azar(this.t * 1.3 + this.sem); if (!est.quieto) this.tropieza(.75); } }
    if (F.pp > 0) P.f *= 1 - .45 * F.fpp * campana(1 - F.pp / .34, .3); P.f *= 1 + .07 * fat; P.flex *= 1 - .20 * fat; P.dy -= .016 * fat * E; P.cuello += .26 * fat * (galgo ? 1 : .4); this.amp += ((marcha ? 1 : 0) - this.amp) * (1 - Math.exp(-dt * 7)); const am = this.amp, wg = this.w[2] / sw;
    this.fase = frac(this.fase + (marcha ? P.f * dt : 0)); const f = this.fase;
    this.frec = P.f; const Tc = 1 / P.f, duty = [0, 1].map(k => Math.min(P.ap[k], M.recorrido[k] * (1 - .14 * fat) * (1 - .10 * suave(9, 13, v)) * P.f / Math.max(v, .05)));
    // --- posturas (muelle suave, nunca a saltos)
    const an = galgo ? lim(est.animo === undefined ? .58 : est.animo, 0, 1) : .5, cansa = galgo ? lim(est.cansancio === undefined ? fat * .6 : est.cansancio, 0, 1) : 0; this.animo = an;
    const obj = this.P[acc], seg = acc === 'sentado' ? mezcla(4.5, 13, this.cria) : acc === 'dormir' ? 3 : acc === 'jugar' ? 10 : acc === 'lanzar' || acc === 'derrapar' || acc === 'quiebro' ? 13 : acc === 'tumbado' ? 3.6 : this.antes === 'encamada' ? 15 : 7, quieta = marcha && !(acc === 'derrapar' || acc === 'quiebro' || acc === 'lanzar');
    for (const c in S) { let o = obj[c] !== undefined ? obj[c] : NEUTRO[c]; if (quieta && (c === 'am' || c === 'at' || c === 'pz' || c === 'mz' || c === 'mx' || c === 'px' || c === 'dy' || c === 'flex' || c === 'cab' || c === 'ovi' || c === 'lad')) o = 0; if (galgo && (c === 'boca' || c === 'lengua')) o = Math.max(o, fat * (c === 'boca' ? .30 : .9) * (v > 5 ? .6 : 1)); if (c === 'resp') o = Math.max(o, fat); if (galgo && c === 'dy' && o < -.2) o *= this.baja_; if (galgo && (c === 'mz' || c === 'pz') && Math.abs(o) > .05) o *= this.zanca; if (c === 'ore') o = lim(o + (an - .5) * 1.1 - this.cria * .55, -1, 1); if (c === 'cola') o += (an - .55) * .55; if (c === 'cu' && !quieta) o += (.5 - an) * .22 + this.viejo * .12 + cansa * .14; if (c === 'ojo') o = Math.max(o, cansa * .45); const ks = 1 - Math.exp(-dt * seg); this.dS[c] = (this.dS[c] || 0) + ((o - S[c]) - (this.dS[c] || 0)) * Math.min(1, ks * 2.2); S[c] += this.dS[c] * ks; }
    // --- cuerpo: giro + = hacia +x, el cuerpo cae hacia dentro de la curva
    const inF = Math.atan(lim(v * (this.wR || 0), -this.mu * G, this.mu * G) / G), incl = galgo ? lim(inF * .60, -.50, .50) : lim(inF * .85, -.72, .72), kI = 1 - Math.exp(-dt * (galgo ? 11 : 17)); this.incl += (-incl - this.incl) * kI; this.abre = (this.abre || 0) + ((galgo ? -(inF - incl) : 0) - (this.abre || 0)) * kI; /* galgo: tronco a 25-30° como en las fotos; el resto de la inclinación que pide v²/r lo ponen las patas, que pisan más hacia fuera */ /* inclinación hacia dentro ∝ v²/r (v·ω); la liebre, más viva, con tope de ~41° */
    this.curva += (lim(this.giro * .16, -.60, .60) - this.curva) * (1 - Math.exp(-dt * 11));
    this.resp += dt * mezcla(1.6, 17, S.resp * S.resp) * (galgo ? 1 : 1.4); const ra = Math.sin(this.resp), idle = 1 - am;
    const peso = galgo ? Math.sin(this.t * .55 + this.sem) * idle * (acc === 'idle' || acc === 'alerta' || acc === 'jadear' || acc === 'atraillado' ? 1 : .15) : 0;
    const lleva_ = this.sujeta && acc !== 'tumbado' ? suave(.6, 1.4, this.sujeta.t) : 0, flex = P.flex * am * Math.cos(TAU * (f - this.par.ff)) * (1 - S.flex * .4) + S.flex - .22 * lleva_ + .30 * this.asp[1] + .18 * this.asp[0] + (acc === 'tirar' ? Math.sin(this.t * 5.3) * .05 : 0);
    const cab = P.cab * am * Math.cos(TAU * (f - this.par.fc)) + S.cab + .08 * lleva_ /* con la liebre: grupa arriba, traseras más rectas */ - (this.cabC || 0) + morro + this.aire * (tuck - .5) * .5 - .11 * this.asp[1] - .05 * this.asp[0];
    let dy = P.dy * am + this.peso(dt, f, marcha ? P.f : 0, duty, am) * (1 + .5 * this.cria) + S.dy + ra * .0012 * E;
    if (acc === 'saltar' && !this.H) dy += .30 * E * Math.sin(Math.PI * lim((ts - .1) / .8, 0, 1)) * (ts < 1 ? 1 : 0);
    F.alza = F.alza || 0; const suelta_ = F.cae || F.dor > 0 || (F.echado > .01 && galgo); if (suelta_ || F.alza > .001) { let nec = 0; if (suelta_) for (const c of this.patas) { this.real(c, _p); nec = Math.max(nec, (F.cae ? -.012 : -.05) - (_p.y - this.suelo(_p.x, _p.z)) ); } F.alza += (Math.min(.22, F.alza + nec) * (nec > 0 ? 1 : .0) + (nec > 0 ? 0 : F.alza * .8) - F.alza) * (1 - Math.exp(-dt * (nec > 0 ? 38 : 14))); }
    if (this.coj > .01 && marcha) { const c_ = this.patas[this.pc], b_ = c_.apoyo ? 1 : 0; this.bobC = (this.bobC || 0) + (b_ - (this.bobC || 0)) * (1 - Math.exp(-dt * 14)); dy += .022 * E * this.coj * this.bobC; this.cabC = .14 * this.coj * this.bobC * (this.pc < 2 ? 1 : -.5); } else this.cabC = 0;
    if (acc === 'tirar') dy += Math.sin(this.t * 71) * .0016 * E; // tiembla de ganas
    dy += F.y - F.hundido + F.alza + .055 * E * lleva_; this.vyc = (dy - (this.dyP || 0)) / h; this.dyP = dy;
    const jg = acc === 'jugar' ? suave(.3, .8, this.tAcc) : 0, mo_ = acc === 'morder' ? suave(.2, .7, this.tAcc) : 0; if (jg) dy += .020 * Math.abs(Math.sin(this.t * 7)) * jg; this.arr = (this.arr || 0) + ((this.arrT || 0) - (this.arr || 0)) * (1 - Math.exp(-dt * 11)); this.arrT = (this.arrT || 0) * Math.exp(-dt * 4); /* arrimo al rival: lo renueva choques() en cada fotograma */ const lado = F.x + this.arr + S.lad * .25 + jg * .03 * Math.sin(this.t * 5.1) + mo_ * .02 * Math.sin(this.t * 9) + .010 * E * peso + P.ondula * am * .10 * Math.cos(TAU * (f - .25)); this.asienta = [flex, cab, dy];
    // si una pata apoyada no llega, el cuerpo baja lo justo
    const baja = this.hund; this.tronco(flex, cab, dy - baja, lado, P, f, am);
    this.f.floja_ = floja; this.rod_ = Math.max(floja, suave(.35, .8, F.dor || 0)); this.piernas(P, duty, Tc, dt, marcha, aire, tuck, S, acc);
    { let falta = 0, holg = -9, nA = 0; for (const c of this.patas) if (c.apoyo && !c.modo) { this.coloca(c, S, false); falta = Math.max(falta, c.falta); if (!marcha || (c.fa > .12 && c.fa < .88)) { holg = Math.max(holg, c.holg); nA++; } } /* al galope cuentan las patas a mitad de apoyo: en el instante de pisar o despegar la pata va estirada y no debe agachar todo el cuerpo */ /* el cuerpo baja lo justo para que llegue la pata más estirada y vuelve a subir cuando sobra pata (antes se quedaba enganchado abajo: baja + 0 = baja) */ const obH = nA ? lim(baja + holg * .9, 0, .11 * E) : (this.pideH || 0) * Math.exp(-dt * 1.5); this.pideH = (this.pideH || 0) + (obH - (this.pideH || 0)) * (1 - Math.exp(-dt * (obH > (this.pideH || 0) ? 14 : 5))); if (falta < .0004 && this.pideH < .002) this.pideH = 0;
      const n = Math.ceil(dt / .009) || 1, e = dt / n, w = 21; for (let i = 0; i < n && dt > 0; i++) { this.vH = (this.vH || 0) + ((this.pideH - this.hund) * w * w - (this.vH || 0) * 2 * w) * e; this.hund += this.vH * e; } this.hund = Math.max(0, this.hund); }
    for (const c of this.patas) { if (c.modo === 1) this.oscila(c, S); else if (c.modo === 2) this.articula(c); else this.coloca(c, S, true); if (galgo && !marcha && c.apoyo && !this.ini && dt > 0) { this.punta(c, _p); const er = Math.hypot(_p.x - c.pos.x, _p.z - c.pos.z); if (er > .02 * E) { this.neutro(c, P, S, _n); if (Math.hypot(c.pos.x - _n.x, c.pos.z - _n.z) > .03 * E) { c.pos.copy(_p); this.levanta(c); } else { _p.y = c.pos.y; this.aMundo(_p, c.ancla); } } }
      if (c.apoyo && c.falta > (c.dmax * .035 + .022 * E) && marcha && c.fa > .5) { this.levanta(c); c.espera = true; } }
    this.anda = marcha; this.adornos(P, S, f, am, dt, est, acc, wg);
  }

  tronco(flex, cab, dy, lado, P, f, am) {
    const q = this.q, p = this.p, J = this.J, k = this.tipo === 'galgo' ? 1 : 1.12, cu = this.curva + this.S.ovi * -.04, on = P.ondula * am * Math.cos(TAU * (f - .1)); this.base = -this.pend * .88 + cab;
    const F = this.f, sc = k_ => F.sac * .30 * Math.sin(this.t * 33 - k_ * 1.1), eul = (x, y, z) => _q2.setFromEuler(_e.set(x, y, z, 'YXZ')), hijo = (n, pa, x, y, z) => { _v2.copy(this.loc[n]).applyQuaternion(q[pa]); p[n].copy(p[pa]).add(_v2); q[n].copy(q[pa]).multiply(eul(x, y, z)); };
    // el cuerpo se inclina alrededor del punto de apoyo
    q._lean.setFromEuler(_e.set(0, 0, this.incl + F.r - (this.arr || 0) * 1.4 - this.S.lad, 'YXZ')); p.cuerpo.set(lado, J.cuerpo.y + dy, J.cuerpo.z).applyQuaternion(q._lean); p.cuerpo.y += this.base_(p.cuerpo.x, p.cuerpo.z);
    q.cuerpo.copy(q._lean).multiply(eul(this.base - flex * .04 + Math.min(0, flex) * .09 * (this.tipo === 'galgo' ? 1 : 0), cu * .10, on * .2)); if (F.cr) { _q3.setFromAxisAngle(_Yy, F.cr * .55); q.cuerpo.premultiply(_q3); } if (F.rueda) { const ey = F.eje + dy, cx = p.cuerpo.x, sy = this.base_(cx, p.cuerpo.z); _q3.setFromAxisAngle(_Zz, F.rueda); _v2.set(cx * .4, p.cuerpo.y - sy - ey, 0).applyQuaternion(_q3); p.cuerpo.x = cx * .6 + _v2.x; p.cuerpo.y = sy + ey + _v2.y; q.cuerpo.premultiply(_q3); } const fl = flex > 0 ? flex : flex * .36;
    hijo('lum1', 'cuerpo', -.34 * fl * k, -cu * .26 + on + F.cr * .2, sc(2) * .6); hijo('pelvis', 'lum1', -.30 * fl * k, -cu * .30 + on + F.cr * .25, on * .5 + sc(3));
    hijo('tor1', 'cuerpo', (fl > 0 ? .07 : .16) * fl * k, cu * .20 - on * .7 - F.cr * .2, sc(1) * .6); hijo('tor2', 'tor1', (fl > 0 ? .06 : .12) * fl * k, cu * .20 - on * .7 - F.cr * .2, -on * .5 + sc(0));
  }

  neutro(c, P, S, o) { // punto natural de apoyo de la punta de la pata (marco del animal, sin altura)
    const am = this.amp; return o.set(c.punta.x * mezcla(1, P.ancho[c.del ? 0 : 1], am) + c.s * ((c.del ? S.mx : S.px) + this.f.res * (c.del ? .020 : .045) * this.E) + (this.abre || 0) * am * .30 * this.E, 0, c.punta.z + (c.del ? S.mz : S.pz) + am * (c.del ? P.desv[0] : P.desv[1]));
  }
  levanta(c) { c.apoyo = false; c.s0.copy(c.pos); c.fi0 = undefined; c.dur = 0; c.fa = 0; this.guarda(c); }
  guarda(c) { c.nb.forEach((n, i) => c.L0[i].copy(this.b[n].quaternion)); }
  evento(tipo, x, z, fuerza, extra) { if (this.ev.length < 24) { _t.set(x, 0, z); _t.y = this.suelo(x, z); const w = this.aMundo(_t, new T3.Vector3()); w.x -= this.extra.x; w.z -= this.extra.z; this.ev.push({ tipo, pos: w, fuerza, dir: this.yaw, dx: Math.sin(this.yaw), dz: Math.cos(this.yaw), ...extra }); /* dir: rumbo en radianes (0 = +Z); dx,dz: vector unitario de la marcha en el mundo */ } }
  // Agarre: la curva y la frenada piden una aceleración; el suelo da como mucho mu·g. Lo que falta son los pies, que patinan hacia fuera (o hacia delante al frenar).
  patinazo(acc, dt, marcha) {
    const F = this.f, v = this.v, ax = v * (this.wR || 0), az = this.acel, a = Math.hypot(ax, az), mx = this.mu * G; let sx = F.sx || 0, sz = F.sz || 0; const s0 = Math.hypot(sx, sz);
    if (marcha && a > mx) { const e = Math.min(a - mx, 42) / a * dt; sx -= ax * e; sz -= az * e; } else if (s0 > 0) { const q = Math.max(0, s0 - mx * .8 * dt) / s0; sx *= q; sz *= q; }
    const sl = this.sl || 0; if (Math.abs(sl) > .10 && marcha && v > 3) sx += (v * Math.sin(sl) * .6 - sx) * (1 - Math.exp(-dt * 15));
    else if (acc === 'derrapar' && marcha && v > 4 && s0 < .8) { const d = this.giro > .05 ? -1 : this.giro < -.05 ? 1 : 0; sx += d * 9 * dt; if (!d) sz += 9 * dt; }
    const l = Math.hypot(sx, sz), tp = Math.min(4.5, v * .45); if (l > tp && l > 0) { sx *= tp / l; sz *= tp / l; } F.sx = marcha ? sx : 0; F.sz = marcha ? sz : 0; /* cerca del límite de agarre los pies ya resbalan un poco (hacia fuera en la curva, hacia delante al frenar) */ const um = mx * .74, kp = marcha && a > um && v > 4 ? suave(um, mx, a) : 0, kq = 1 - Math.exp(-dt * 8); F.px = (F.px || 0) + ((a > 0 ? -ax / a * .42 * kp : 0) - (F.px || 0)) * kq; F.pz = (F.pz || 0) + ((a > 0 ? -az / a * .36 * kp : 0) - (F.pz || 0)) * kq; F.res = lim(Math.hypot(F.sx + F.px, F.sz + F.pz) / 3, 0, 1.3);
  }
  // Altura del centro de masas: suma de las fuerzas de las patas apoyadas menos el peso. Entre apoyos no hay fuerza y el cuerpo vuela en parábola.
  // Reparto natural: 60 % manos, 40 % pies. Trabaja por unidad de masa, así que vale igual para 30 kg que para 2,5.
  peso(dt, f, frec, duty, am) {
    const n = Math.ceil(dt / .004) || 1, e = dt / n, D = this.d || (this.d = { y: 0, v: 0 }), fz = this.fz; for (let i = 1; i <= n; i++) { let S = 0; const q = f - frec * e * (n - i); for (const c of this.patas) { const d = duty[c.del ? 0 : 1], u = frac(q - c.toque) / d, a = u < 1 ? Math.sin(Math.PI * u) * (c.del ? .28 : .22) * (c.i === this.pc ? 1 - .55 * this.coj : 1) * 1.5708 / d : 0; S += a; if (i === n) fz[c.i] = a * am; } D.v += ((S - 1) * G * am - D.y * 60 - D.v * 9) * e; D.y += D.v * e; }
    D.y = lim(D.y, -.05, .04); return D.y;
  }
  golpe(dx, dz, fuerza) { // empujón en coordenadas del mundo: el cuerpo acusa el golpe y se recompone solo
    const f = lim(fuerza, 0, 1.5), l = Math.hypot(dx, dz) || 1, x = (dx * this.cy - dz * this.sy) / l; this.f.vx += x * f * .9 * this.E; this.f.vr += -x * f * 3.2; this.f.vy -= f * .35 * this.E; if (this.f.enf <= 0) { this.evento('choque', x * -.12, .1, f); this.f.enf = .5; if (f > .12 && !this.rag && this.conFisica()) this.pideRag = { tipo: 'empuje', dx, dz, f }; } if (f > .8 && this.v > 5) this.tropieza(f); else if (f > .3 && this.v > 4 && !(this.f.pp > 0)) { this.f.pp = .34; this.f.fpp = lim(f / .8, .4, 1); } }
  tropieza(f) { if (this.f.trop <= 0 && !this.f.cae) { this.f.trop = .42; this.f.ftrop = lim(f, .3, 1.3); this.evento('tropiezo', 0, .25 * this.E, f); if (this.v > 6 && (!this.rag || this.rag.tipo === 'empuje') && this.conFisica()) { this.rag = null; this.pideRag = { tipo: 'tropiezo', f: lim(f, .3, 1.3) }; } } }
  pisa(c) { if (!this.ini && this.amp > .3) { const k = lim(this.v / 15, .1, 1.2); this.f.vy -= .07 * k * this.E; this['mus' + (c.del ? 'D' : 'T')] = (this['mus' + (c.del ? 'D' : 'T')] || 0) + k; this.evento('apoyo', c.pos.x, c.pos.z, k, { pata: c.i, mano: c.del, suelo: this.tS || 'rastrojo', vel: this.v * (this.kt || 1) }); } c.apoyo = true; c.espera = false; c.fi0 = undefined; c.dur = 0; c.pos.y = this.suelo(c.pos.x, c.pos.z); this.aMundo(c.pos, c.ancla); c.st = Math.atan2(this.suelo(c.pos.x, c.pos.z + .06) - this.suelo(c.pos.x, c.pos.z - .06), .12); }

  piernas(P, duty, Tc, dt, marcha, aire, tuck, S, acc) {
    const galgo = this.tipo === 'galgo', v = this.v, E = this.E, k45 = 1 - Math.exp(-dt * 45); let enAlto = 0; for (const c of this.patas) if (!c.apoyo) enAlto++;
    for (const c of this.patas) {
      const k = c.del ? 0 : 1; if (this.ini) { this.neutro(c, P, S, c.pos); c.toque = this.toques[c.i]; this.pisa(c); }
      c.toque = frac(c.toque + lim(dAng((this.toques[c.i] - c.toque) * TAU) / TAU, -1.7 * dt, 1.7 * dt)); const fi = frac(this.fase - c.toque), D = duty[k] * (c.i === this.pc ? 1 - .35 * this.coj : 1); this.neutro(c, P, S, _n); c.modo = 0; c.lento = false;
      let des = galgo && !marcha && SUELO[acc] && (c.del ? SUELO[acc].m : SUELO[acc].p); const ov = !marcha && this.patOv ? this.patOv[c.i] : null; if (ov) des = ov; c.rapida = !!ov; c.abx = ov && ov[5] || 0;
      if (aire || this.rod_ > .12 || des) { // en el aire o rodando: la pata se mueve por articulaciones, nunca buscando el suelo
        if (c.apoyo) this.levanta(c); const m = tuck, A = c.del ? ARTIC.manoSube : ARTIC.pieSube, B = c.del ? ARTIC.manoBaja : ARTIC.pieBaja, L = des || (c.del ? ARTIC.manoFloja : ARTIC.pieFlojo), k1 = c.del ? suave(.35, .92, m) : suave(.15, .80, m), rd = aire ? 0 : 1, os = des ? 0 : Math.sin(this.f.rueda * 1.5 + c.i * 1.9 + this.t * 5) * .16 * rd * Math.min(1, Math.abs(this.f.rueda));
        if (!c.art) c.art = this.mide(c); const kk = 1 - Math.exp(-dt * (aire ? 13 : c.rapida ? 22 : des ? mezcla(6, 13, this.cria) : 30)); for (let i = 0; i < 5; i++) { const o = rd ? L[i] + os * [.2, 1.3, .9, .7, .8][i] : mezcla(A[i], B[i], k1); c.art[i] += (o - c.art[i]) * kk; }
        c.volo = aire; c.modo = 2; c.dentro_ = !!des; c.fi0 = undefined; c.espera = false; c.dur = 0; continue;
      }
      if (c.art) { c.art = null; this.levanta(c); if (!c.volo) c.espera = true; }
      if (marcha) {
        if (fi >= D) c.espera = false;
        if (fi < D && !c.espera) {
          if (!c.apoyo) { let l = 0; for (const n of c.nb) l += this.lag[n] || 0; if (l > .55 && this.v < 11) { c.espera = true; } else this.pisa(c); } if (c.espera) { c.fi0 = undefined; this.guarda(c); c.modo = 1; c.s = 0; c.tarda = 1; c.fl = P.pl[k]; c.obj.set(_n.x, 0, _n.z); continue; } { const F = this.f, q = c.del ? .65 : 1; c.patina = F.res > .05; if (c.patina) { const x = (F.sx + (F.px || 0)) * q * dt, z = (F.sz + (F.pz || 0)) * q * dt; c.ancla.x += this.cy * x + this.sy * z; c.ancla.z += -this.sy * x + this.cy * z; } } this.aMarco(c.ancla, c.pos); c.fa = fi / D; const tr = (c.del ? .62 : .80) * suave(.50, 1.02, c.fa) * mezcla(.5, 1, this.w[2]); c.tau += (tr - c.tau) * k45; c.pl += (0 - c.pl) * k45; continue;
        }
        if (c.apoyo) this.levanta(c); if (c.fi0 === undefined || fi < c.fi0) { c.fi0 = Math.min(fi, .92); c.s0.copy(c.pos); this.guarda(c); }
        const s = lim((fi - c.fi0) / (1 - c.fi0), 0, 1);
        // dónde pisará: medio apoyo por delante del punto natural y siguiendo la curva
        const Ta = D * Tc, md = v * Ta * .5, ga = lim(this.giro * Ta * .5, -.5, .5), sg = Math.sin(ga), cg = Math.cos(ga);
        c.modo = 1; c.s = s; const xs = Math.sin(this.sl || 0) * md; c.obj.set(_n.x * cg + (_n.z + md) * sg + xs, P.alza[k] * (1 - suave(.45, 1, s)) * .8, _n.z * cg + md - _n.x * sg); c.fl = P.pl[k]; c.tarda = this.tipo !== 'galgo' ? (c.del ? 1 : mezcla(1, 1.42, this.w[2])) : c.del ? mezcla(1, 1.3, this.w[2]) : mezcla(1, 1.4, this.w[2]);
      } else { // parado: cada pata se recoloca con un pasito si está lejos de su sitio
        if (c.apoyo) {
          this.aMarco(c.ancla, c.pos); c.tau += (0 - c.tau) * (1 - Math.exp(-dt * 12)); c.pl += (0 - c.pl) * k45; c.fa = 0; const e = Math.hypot(c.pos.x - _n.x, c.pos.z - _n.z), manotea = acc === 'tirar' && c.del && Math.sin(this.t * 2.1 + c.i * 2.4 + this.sem) > .965;
          if ((e > .035 * E || manotea) && (enAlto === 0 || (enAlto === 1 && e > .07 * E && this.patas[c.i ^ 1].apoyo))) { this.levanta(c); c.t = 0; c.dur = mezcla(.30, .22, lim(e * 4, 0, 1)); c.alzaI = lim(.03 + e * .35, 0, .09) * E + (manotea ? .05 : 0); enAlto++; }
        }
        if (!c.apoyo) { if (!c.dur) { c.dur = .24; c.t = 0; c.alzaI = .04 * E; c.s0.copy(c.pos); this.guarda(c); } c.t += dt / c.dur; const s = lim(c.t, 0, 1), kf = lim(c.alzaI / E * 14, .25, 1); if (s >= 1) this.pisa(c); else { c.modo = 1; c.lento = true; c.s = s; c.tarda = 1; c.obj.set(_n.x, c.alzaI * .4 * (1 - suave(.4, 1, s)), _n.z); c.fl = !galgo ? null : c.del ? [.08 * kf, mezcla(2.45, 1.85, kf), mezcla(2.95, 2.4, kf), .25 * kf] : [-.12 * kf, mezcla(2.2, 1.75, kf), mezcla(2.45, 2.05, kf), .2 * kf]; } }
      }
    }
    this.ini = false;
  }
  // Vuelo de la pata: de la postura en que despegó a la postura en que va a pisar, flexionando codo-carpo o babilla-corvejón por el camino
  oscila(c, S) {
    if (c.lento) { const e = c.s * c.s * (3 - 2 * c.s), y0 = c.s0.y - this.suelo(c.s0.x, c.s0.z); c.pos.x = mezcla(c.s0.x, c.obj.x, e); c.pos.z = mezcla(c.s0.z, c.obj.z, e); c.pos.y = this.suelo(c.pos.x, c.pos.z) + Math.max(0, y0) * (1 - e) + c.alzaI * campana(c.s); c.tau *= .85; c.pl = 0; this.coloca(c, S, true); return; }
    const hay = c.fl ? 1 : 0; if (!hay) c.fl = _cero; const q = this.q, n = c.nb, e0 = Math.pow(c.s, c.tarda), e = e0 * e0 * (3 - 2 * e0), gal = this.w[2] * (this.tipo === 'galgo' ? 1 : .9), gg_ = this.tipo === 'galgo', ap = c.del ? .42 - (gg_ ? .06 * gal : 0) : .44 + (gg_ ? .14 : .09) * gal, alcance = !c.del ? 0 : gg_ ? .75 * gal * campana(lim((c.s - .40) / .55, 0, 1), .40) : .34 * gal * campana(lim((c.s - .52) / .48, 0, 1), .45), sigue = c.del ? 0 : gal * campana(lim(c.s / .52, 0, 1), .42), bu = hay * campana(c.s, ap) * (c.del || this.tipo !== 'galgo' ? 1 : mezcla(1, suave(.08, .32, c.s), gal)), bt = campana(c.s, ap - .08), t0 = c.tau, p0 = c.pl; _p.copy(c.pos); c.pos.copy(c.obj); { const k = suave(.72, .98, c.s); c.pos.y = c.obj.y + mezcla(this.base_(c.obj.x, c.obj.z), k > 0 ? this.suelo(c.obj.x, c.obj.z) : 0, k); } c.tau = -.10 * campana(suave(.5, 1, c.s)); c.pl = 0; this.coloca(c, S, true); c.tau = t0 * .8; c.pl = p0;
    const pa = c.del ? q.tor2 : q.pelvis, o = c.del ? 1 : 0, sg = c.del ? 1 : -1, vs = [c.v01, c.v12, c.v23]; for (let i = 0; i < n.length; i++) _W[i].copy(q[n[i]]);
    for (let i = 0; i < n.length; i++) {
      _q2.copy(i ? _W[i - 1] : pa).invert().multiply(_W[i]); _q3.copy(c.L0[i]).slerp(_q2, e); const k = i - o;
      if (k === 0) { _q3.multiply(_q4.setFromAxisAngle(_X, c.fl[0] * bu + .10 * sigue - alcance)); if (!c.del && gal > .3) _q3.multiply(_q4.setFromAxisAngle(_Zz, (c.L === 'I' ? 1 : -1) * .20 * gal * campana(c.s, .5))); /* al galope el pie pasa por fuera de las manos */ } else if (k === 3) _q3.multiply(_q4.setFromAxisAngle(_X, c.fl[3] * bt + .70 * sigue));
      else if (k > 0) { // codo, babilla, muñeca y corvejón: hacia su ángulo de flexión, nunca más allá de lo que dobla la articulación
        const a = vs[k - 1], b = _a.copy(vs[k]).applyQuaternion(_q3), f = Math.atan2(a.y * b.z - a.z * b.y, a.y * b.y + a.z * b.z), meta = (k === 1 ? -sg : sg) * (Math.PI - c.fl[k]); _q3.multiply(_q4.setFromAxisAngle(_X, (meta - f) * bu)); }
      q[n[i]].copy(i ? q[n[i - 1]] : pa).multiply(_q3);
    }
    this.punta(c, c.pos);
  }
  // ángulos actuales de la pata, para empezar a moverla por articulaciones sin tirones
  mide(c) {
    const n = c.nb, o = c.del ? 1 : 0, L = i => this.b[n[i]].quaternion, eje = q => 2 * Math.atan2(q.x, q.w), v = [c.v01, c.v12, c.v23], in_ = k => { const a = v[k - 1], b = _a.copy(v[k]).applyQuaternion(L(k + o)); return Math.PI - Math.abs(Math.atan2(a.y * b.z - a.z * b.y, a.y * b.y + a.z * b.z)); };
    return [c.del ? dAng(eje(L(0))) : 0, dAng(eje(L(o))), in_(1), in_(2), dAng(eje(L(o + 3)))];
  }
  articula(c) {
    const q = this.q, n = c.nb, o = c.del ? 1 : 0, sg = c.del ? 1 : -1, v = [c.v01, c.v12, c.v23], raizL = c.del ? q.tor2 : q.pelvis, B = c.del ? [0, 1.0, .82, 1.5, .3] : [0, -1.12, .82, .98, .1]; let dob = Math.max(0, (c.dob || 0) - (c.dentro_ ? .006 : .05));
    for (let it = 0; it < 5; it++) { // si la pata se metería en tierra, se dobla y se abre hacia fuera hasta caber
      const ab = c.s * .85 * suave(.35, 1, dob) - (c.s > 0 ? .46 * suave(.2, 1, this.f.dor || 0) : 0) + (c.s < 0 ? .34 * (this.tipo === 'galgo' ? this.f.echado || 0 : 0) : 0), dq = Math.min(1, dob * 1.6); let pa = raizL; if (o) { q[n[0]].copy(pa).multiply(_q4.setFromAxisAngle(_X, lim(c.art[0] * (1 - dq), -.46, .42))); pa = q[n[0]]; }
      for (let k = 0; k < 4; k++) { const Ak = mezcla(c.art[k + 1], B[k + 1], dq); let g; if (k === 0) g = lim(Ak, c.rapida ? -2.1 : -1.15, 1.0); else if (k === 3) g = lim(Ak, -.35, 1.4); else { const a = v[k - 1], b = v[k], f0 = Math.atan2(a.y * b.z - a.z * b.y, a.y * b.y + a.z * b.z), t = lim(Ak, k === 1 ? .78 : .62, k === 1 ? 2.75 : 3.05); g = (k === 1 ? -sg : sg) * (Math.PI - t) - f0; } const Q = q[n[k + o]].copy(pa); const ab2 = ab + (c.abx || 0) * (c.L === 'I' ? 1 : -1); if (k === 0 && ab2) Q.multiply(_q3.setFromAxisAngle(_Zz, ab2)); Q.multiply(_q4.setFromAxisAngle(_X, g)); pa = Q; }
      this.punta(c, c.pos); let y = c.pos.y - this.suelo(c.pos.x, c.pos.z); _p.copy(c.pos); _p.addScaledVector(_a.copy(c.vp).applyQuaternion(q[n[3 + o]]), -1).addScaledVector(_a.copy(c.v23).applyQuaternion(q[n[2 + o]]), -1); y = Math.min(y, _p.y - .012 - this.suelo(_p.x, _p.z)); if (y > (c.dentro_ ? -.022 : -.004) || dob >= 1) break; dob = Math.min(1, dob + (c.dentro_ ? .02 : .06 + lim(-y * 2.2, 0, .3))); if (c.dentro_) break; }
    c.dob = dob;
  }
  // punta real de la pata (con el tope de giro ya aplicado en el fotograma anterior)
  real(c, o) { const del = c.del; o.copy(this.loc[c.nb[0]]).applyQuaternion(_q4.copy(del ? this.q.tor2 : this.q.pelvis)).add(del ? this.p.tor2 : this.p.pelvis); for (let i = 0; i < c.nb.length; i++) { _q4.multiply(this.b[c.nb[i]].quaternion); const nx = c.nb[i + 1]; o.add(_a.copy(nx ? this.loc[nx] : c.vp).applyQuaternion(_q4)); } return o; }
  punta(c, o) { // posición de la punta de la pata según los giros actuales
    const q = this.q, del = c.del; o.copy(this.loc[c.nb[0]]).applyQuaternion(del ? q.tor2 : q.pelvis).add(del ? this.p.tor2 : this.p.pelvis); for (let i = 0; i < c.nb.length; i++) { const nx = c.nb[i + 1]; o.add(_a.copy(nx ? this.loc[nx] : c.vp).applyQuaternion(q[c.nb[i]])); } return o;
  }

  // Cinemática inversa de una pata: punta -> dedos -> caña -> dos huesos. El codo siempre queda atrás y la rodilla siempre delante.
  coloca(c, S, escribe) {
    const q = this.q, del = c.del, bq = del ? q.tor2 : q.pelvis, bp = del ? this.p.tor2 : this.p.pelvis, raiz = _a;
    if (del) { // la escápula acompaña a la mano
      raiz.copy(this.loc['esc' + c.L]).applyQuaternion(bq).add(bp); _b.copy(this.loc[c.n[0]]).applyQuaternion(bq).add(raiz); const la = Math.atan2(_b.z - c.pos.z, Math.max(.05, _b.y - c.pos.y)) - c.lam0;
      _qe.copy(bq).multiply(_q3.setFromAxisAngle(_X, lim(la * .50, -.46, .42))); if (escribe) q['esc' + c.L].copy(_qe); raiz.add(_b.copy(this.loc[c.n[0]]).applyQuaternion(_qe));
    } else raiz.copy(this.loc[c.n[0]]).applyQuaternion(bq).add(bp);
    const st = c.modo === 1 && !c.lento ? 0 : c.st || 0, qd = _q3.setFromAxisAngle(_X, c.tau - st), mcp = _b.copy(c.vp).applyQuaternion(qd).negate().add(c.pos);
    const la = Math.atan2(raiz.z - mcp.z, Math.max(.03, raiz.y - mcp.y)) - c.lam0, carga = c.apoyo ? Math.sin(Math.PI * lim(c.fa, 0, 1)) * this.amp * this.w[2] : 0, fijo = del ? S.am : S.at, K = this.K;
    let alfa = lim((la * (la > 0 ? K[del ? 1 : 4] : K[del ? 0 : 3]) - K[del ? 2 : 5] * carga) * (1 - Math.min(1, Math.abs(fijo) * .8)) + fijo + c.pl, -1.5, 1.75); const qm = _qg, art = _d, dir = _c, lat = _l, u1 = _g, u2 = _h;
    {
      qm.copy(q._lean).multiply(_q4.setFromAxisAngle(_X, alfa)); art.copy(c.v23).applyQuaternion(qm).negate().add(mcp); dir.copy(art).sub(raiz); let d = dir.length(); dir.multiplyScalar(1 / Math.max(d, 1e-5)); if (dir.y > -.20) { dir.y = -.20; dir.normalize(); } c.falta = Math.max(0, d - c.dmax * .965); c.holg = d - c.dmax * .965; /* holgura con signo: negativa si la pata llega sobrada */ const x0 = .90 * c.dmax; if (d > x0) d = c.dmax - (c.dmax - x0) * Math.exp(-(d - x0) / (c.dmax - x0)); d = Math.max(d, c.dmin); if (!escribe) return;
      lat.set(1, 0, 0).applyQuaternion(bq); lat.addScaledVector(dir, -lat.dot(dir)).normalize(); const pol = _m.crossVectors(dir, lat), ca = lim((c.a * c.a + d * d - c.b * c.b) / (2 * c.a * d), -1, 1), sa = Math.sqrt(1 - ca * ca) * (del ? -1 : 1);
      u1.copy(dir).multiplyScalar(ca).addScaledVector(pol, sa); u2.copy(dir).multiplyScalar(d).addScaledVector(u1, -c.a).normalize();
    }
    orienta(q[c.n[0]], c.v01, u1, lat); orienta(q[c.n[1]], c.v12, u2, lat); q[c.n[2]].copy(qm); q[c.n[3]].copy(qd);
  }

  adornos(P, S, f, am, dt, est, acc, wg) {
    const q = this.q, galgo = this.tipo === 'galgo', idle = 1 - am, hijo = (n, pa, x, y, z) => q[n].copy(q[pa]).multiply(_q2.setFromEuler(_e.set(x, y, z, 'YXZ'))), cabeceoDe = n => { _v2.set(0, 0, 1).applyQuaternion(q[n]); return Math.atan2(-_v2.y, Math.hypot(_v2.x, _v2.z)); };
    /* física secundaria (oreja, cola, boca): muelles amortiguados con fuerzas de inercia. lat = aceleración lateral en g (v·ω), fr = frenada en g, dW = cambio brusco de giro, vz = golpe vertical */
    const X2 = this.X2 || (this.X2 = { o: new Float64Array(8), w0: 0, vz0: 0, cT: 0, vT: 0, cP: 0, vP: 0, bo: 0, vb: 0, le: 0, vl: 0 }), GF = globalThis.GAL_F5 || {}, wr_ = this.wR || 0, lat = lim(this.v * wr_ / G, -1.8, 1.8) * am, frn = lim(-(this.acel || 0) / G, -1, 1.6) * suave(1, 4, this.v), dW = dt > 0 ? lim((wr_ - X2.w0) / Math.max(dt, .004), -80, 80) * am : 0, vz_ = this.vyc || 0, az_ = dt > 0 ? lim((vz_ - X2.vz0) / Math.max(dt, .004), -60, 60) : 0; X2.w0 = wr_; X2.vz0 = vz_;
    // mirada: vistazos tranquilos en reposo, hacia la curva corriendo
    this.miraT -= dt; if (this.miraT < 0) { this.miraT = 1.2 + 3.5 * azar(this.sem + this.t); this.miraY = (azar(this.t * 1.7 + this.sem) - .5) * (acc === 'idle' || acc === 'atraillado' ? 1.1 : acc === 'alerta' ? .35 : .12); }
    let mD; const ob = est.dueno && est.accion !== 'galopar' && acc !== 'dormir' && acc !== 'comer' && acc !== 'mamar' ? est.dueno : null; if (ob) { const a = dAng(Math.atan2(ob.x - this.pos.x, ob.z - this.pos.z) - this.yaw); if (Math.abs(a) < 1.9) mD = lim(a, -1.15, 1.15) * (Math.sin(this.t * .37 + this.sem) > -.2 ? 1 : .2); }
    const pr_ = est.presa && est.mira === undefined ? lim(dAng(Math.atan2(est.presa.x - this.pos.x, est.presa.z - this.pos.z) - this.yaw), -1.2, 1.2) : undefined; this.miraA += ((pr_ !== undefined ? pr_ : mD !== undefined ? mD * idle : est.mira !== undefined ? lim(est.mira, -1.2, 1.2) : this.miraY * idle + this.curva * .9 * am) - this.miraA) * (1 - Math.exp(-dt * 4.5));
    const pre = acc === 'mirar' || acc === 'sentado' ? suave(.75, .95, Math.sin(this.t * .45 + this.sem * 3)) * .42 * (azar(Math.floor((this.t * .45 + this.sem * 3) / TAU)) < .5 ? -1 : 1) : 0; this.lad_ = (this.lad_ || 0) + (pre - (this.lad_ || 0)) * (1 - Math.exp(-dt * 6)); const muerde = acc === 'morder' ? suave(.3, .8, this.tAcc) * (.24 * Math.sin(this.t * 11) + .10 * Math.sin(this.t * 17)) : 0, ovi = S.ovi;
    { const pc = 3.1 + 2.4 * azar(Math.floor(this.t / 3)), fp = (this.t % pc) / .16; this.parpado = galgo ? Math.max(S.ojo, fp < 1 ? Math.sin(Math.PI * fp) : 0) : 0; }
    const cobra = muerde + (acc === 'cobrar' ? Math.exp(-this.tAcc * 1.6) * Math.sin(this.tAcc * 21) * .28 * suave(0, .25, this.tAcc) : 0), bebe = acc === 'beber' || acc === 'comer' || acc === 'mamar' ? (Math.sin(this.t * (acc === 'comer' ? 11 : acc === 'mamar' ? 8 : 17)) * .5 + .5) * suave(.3, .9, this.tAcc) * (acc === 'mamar' ? .4 : 1) : 0, y = this.miraA * (1 - ovi) - this.curva * .2 - ovi * .13 + (galgo ? this.f.echado * .10 : 0), rz = -this.incl * .75 + 0;
    // giro absoluto del cuello repartido entre las vértebras; la cabeza va estable
    const sjt_ = this.sujeta ? this.sujeta.t : 9, cu = P.cuello * am + S.cu + .25 * (this.lanceCu || 0) + (this.sujeta ? .45 * (1 - suave(.3, 1.0, sjt_)) - (this.acc !== 'tumbado' ? .35 * suave(.6, 1.4, sjt_) : 0) : 0) + this.w[0] * am * .045 * Math.cos(TAU * 2 * (f - .1)) + wg * am * .10 * Math.cos(TAU * (f - .30)) + Math.sin(this.t * .7 + this.sem) * .02 * idle, dN = lim(cu - cabeceoDe('tor2') * .9 * (1 - S.ovi) + S.ovi * 1.62, -.9, 1.9), kc = galgo ? [.34 + .20 * wg * am, .33 - .06 * wg * am, .33 - .14 * wg * am] : [.4, .35, .25]; // al galope el cuello se tiende desde la cruz, no se dobla arriba
    hijo('cue1', 'tor2', dN * kc[0], y * .28, rz * .3); hijo('cue2', 'cue1', dN * kc[1], y * .28, rz * .3); hijo('cue3', 'cue2', dN * kc[2], y * .22, rz * .2);
    const hd = galgo ? P.cuello * am * .12 - .30 * wg * am * suave(1.5, 9, this.v) + S.cu * .35 + S.ca : S.ca + S.cu * .25 + .10 * am;
    // lance: en el último metro estira el cuello, abre la boca del todo y la cierra de golpe; con la liebre en la boca, la sujeta y sacude la cabeza
    { const L_ = acc === 'lanzar' ? this.tAcc : -1, sj = this.sujeta; this.bocaLance = 0; this.sacude = 0;
      if (L_ >= 0) { const a_ = this.ttcPresa !== undefined && this.dPresa < 6 ? suave(.32, .1, this.ttcPresa) : // abre la boca en los últimos 0,3 s antes del contacto
 suave(.12, .3, L_) * (1 - suave(.4, .46, L_)); this.bocaLance = .55 * a_ - (L_ > .36 ? .1 : 0); this.lanceCu = a_; } else this.lanceCu = (this.lanceCu || 0) * Math.exp(-dt * 8);
      if (sj) { sj.t += dt; this.bocaLance = Math.max(0, .17 - S.boca); const u_ = sj.t - .25; this.sacude = u_ > 0 && u_ < 1.0 ? Math.sin(u_ * TAU * 2.2) * .55 * campana(u_ / 1.0, .5) : 0; } } hijo('cabeza', 'cue3', lim((hd - cu) * (1 - ovi) + ovi * .62 + bebe * .05 - .12 * (this.lanceCu || 0) - (this.sujeta && acc !== 'tumbado' ? .25 * suave(.6, 1.4, this.sujeta.t) : 0), -1.15, 1.0), y * .22 + cobra + (this.sacude || 0), rz * .2 + this.lad_ - ovi * .25 + cobra * .3 - this.f.r * .6 + this.f.sac * .45 * Math.sin(this.t * 33 + 1.2));
    if (dt > 0) { const n = Math.ceil(dt / .008), e = dt / n; for (let i = 0; i < n; i++) { X2.vb += (-X2.bo * 700 - X2.vb * 16 - az_ * 1.6 * am) * e; X2.bo += X2.vb * e; X2.vl += ((lat * .45 - X2.le) * 160 - X2.vl * 7 + dW * 1.5) * e; X2.le += X2.vl * e; } X2.bo = lim(X2.bo, -.05, .05); X2.le = lim(X2.le, -.8, .8); }
    if (q.mandibula) { const jad = galgo ? S.lengua : 0, jr = Math.sin(this.resp), bel = galgo ? X2.bo * (.35 + 2.2 * lim(S.boca, 0, .3)) : 0; hijo('mandibula', 'cabeza', lim(S.boca + this.bocaLance + (acc === 'comer' ? .16 * bebe : 0) + jad * .05 * jr + bebe * .08 + bel, 0, .62), 0, 0);
      if (q.lengua1) { hijo('lengua1', 'mandibula', -.03 * jad, 0, 0); hijo('lengua2', 'lengua1', .16 * jad + bebe * .3 + X2.bo * 3 * jad, -X2.le * .35 * jad, .05 * jad); hijo('lengua3', 'lengua2', .75 * jad + jad * .08 * jr + bebe * .5 + X2.bo * 5 * jad, -X2.le * .6 * jad, 0); this.b.lengua2.position.z = this.loc.lengua2.z + .032 * jad; this.b.lengua3.position.z = this.loc.lengua3.z + .018 * jad; } }
    // orejas: muelle con el movimiento vertical
    const h = Math.min(dt, .02), ay = lim((this.asienta[2] - this.dyA) / Math.max(dt, .004), -2, 2); this.dyA = this.asienta[2]; this.oreV += ((-ay * .35 * am - this.oreP) * 180 - this.oreV * 14) * h; this.oreP += this.oreV * h; const op = lim(this.oreP, -.4, .4) + this.f.sac * .55 * Math.sin(this.t * 33 + 2), oi = Math.max(0, Math.sin(this.t * 1.3 + this.sem * 2) - .93) * 5 * idle, o = S.ore;
    if (dt > 0) { const n = Math.ceil(dt / .008), e = dt / n, O = X2.o, kO = galgo ? 120 : 95, zO = galgo ? 5.5 : 4.2; for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const b = j * 4, kk = kO * (1 + (j ? .13 : -.09) * (1 + .3 * azar(this.sem))), fx = (frn * (galgo ? .40 : .45) - O[b]) * kk - O[b + 1] * zO + az_ * (galgo ? 2.6 : 1.6) * am * (GF.oz || 1), fy = (lat * (galgo ? .34 : .26) * (GF.ol || 1) - O[b + 2]) * kk - O[b + 3] * zO + dW * (galgo ? 2.2 : 1.8) * (GF.ow || 1); /* +x = izquierda: en curva a la izquierda la oreja se va a la derecha (fuera) */ O[b + 1] += fx * e; O[b] += O[b + 1] * e; O[b + 3] += fy * e; O[b + 2] += O[b + 3] * e; } for (let j = 0; j < 8; j += 2) O[j] = lim(O[j], -.7, .7); }
    for (const [L, s] of [['I', 1], ['D', -1]]) if (q['oreja1' + L]) { const oi = Math.max(0, Math.sin(this.t * (1.3 + .37 * s) + this.sem * 2 + s * 1.9) - .93) * 5 * idle * (galgo ? 1 : 1.6); // cada oreja se mueve por su cuenta
      if (galgo) { // oreja en rosa: plegada hacia atrás sobre el cráneo en reposo y en carrera; alerta = semierguida con la punta doblada. Al correr, el aire la aplasta y la hace flamear
        const ca_ = this.cria, R_ = (1 - .78 * suave(-.1, 1, o)) * (1 - .25 * ca_), cv = suave(5, 15, this.v) * am, fl_ = Math.sin(this.t * 29 + s * 1.7) * .6 + Math.sin(this.t * 47 + s) * .4, D_ = [R_ * -.42 - .14 * cv, R_ * .55 + .18 * cv, R_ * -.05, R_ * .40 + .10 * cv + fl_ * .07 * cv, R_ * .10 + fl_ * .05 * cv, R_ * .15 + .12 * cv]; const ox_ = X2.o[s > 0 ? 0 : 4], oy_ = X2.o[s > 0 ? 2 : 6] * (GF.sy || 1); hijo('oreja1' + L, 'cabeza', D_[0] -.38 * o * (1 - ca_ * .6) + op * (.5 + ca_ * .8) + am * wg * .10 - ca_ * .12 + ox_ * .55, s * (D_[1] + .25 * o + oi * .2) + oy_ * .6, s * (D_[2] + .18 * o - ca_ * .22) + oy_ * .35); hijo('oreja2' + L, 'oreja1' + L, D_[3] -.10 * o + op + ca_ * .25 + ox_ * .9, s * D_[4] + oy_ * .5, s * (D_[5] + .12 * o - am * wg * .12 - ca_ * .10) + oy_ * .25); }
      else { const atr = lim(-o, 0, 1), alza = lim(o, 0, 1), cv = suave(6, 14, this.v) * am, fl_ = Math.sin(this.t * 31 + s * 2) * cv; const ox_ = X2.o[s > 0 ? 0 : 4], oy_ = X2.o[s > 0 ? 2 : 6] * (GF.sy || 1); hijo('oreja1' + L, 'cabeza', mezcla(-.55, .35, alza) - atr * .45 - .30 * cv + op * .25 + oi * .15 + ox_ * .5, s * (alza * .35 + oi * .4 + .10 * cv) + oy_ * .25, -s * .10 * alza + oy_ * .55); hijo('oreja2' + L, 'oreja1' + L, -.10 * (1 - alza) - .12 * cv + op * .5 + fl_ * .05 + ox_ * .45, 0, s * fl_ * .04 + oy_ * .35); if (q['oreja3' + L]) hijo('oreja3' + L, 'oreja2' + L, -.06 + op * .6 + ox_ * .5, 0, oy_ * .3); }
    }
    // cola: timón en las curvas, balanceo elástico
    const ovi_ = S.ovi, ct = P.cola * am + S.cola , cl = S.colaL  - this.curva * (acc === 'quiebro' || acc === 'derrapar' || this.asp[1] > .3 ? 2.0 : 1.1) + (ob || acc === 'jugar' || acc === 'acariciar' || acc === 'mirar' || acc === 'mamar' ? Math.sin(this.t * (acc === 'acariciar' ? 7 : 12)) * (.15 + .75 * this.animo) * (acc === 'mamar' ? .4 : 1) * lim(1.6 - this.v * .3, 0, 1) : acc === 'jadear' || acc === 'volver' || acc === 'idle' ? Math.sin(this.t * 3.1) * .10 : 0) + this.f.sac * .5 * Math.sin(this.t * 33 - 5) + (acc === 'tirar' ? Math.sin(this.t * 8) * .06 : 0) + this.w[0] * am * .10 * Math.cos(TAU * f);
    { const clT = cl - lat * .30 * (GF.cl || 1), n = Math.ceil(dt / .008) || 1, e = dt / n; this.colaV += dW * .045 * (GF.cw || 1) * (galgo ? 1 : .3); for (let i = 0; i < n && dt > 0; i++) { this.colaV += ((clT - this.colaY) * 70 - this.colaV * 9) * e; this.colaY += this.colaV * e; X2.vT += ((this.colaY - X2.cT) * 38 - X2.vT * 4.2) * e; X2.cT += X2.vT * e; X2.vP += ((frn * .30 - X2.cP) * 60 - X2.vP * 6 - az_ * .012 * am) * e; X2.cP += X2.vP * e; } this.colaY = lim(this.colaY, -1.6, 1.6); X2.cT = lim(X2.cT, -1.9, 1.9); X2.cP = lim(X2.cP, -.5, .6); }
    let pa = 'pelvis'; const cp = cabeceoDe('pelvis');
    for (let i = 1; i <= 7 && q['cola' + i]; i++) { hijo('cola' + i, pa, ct * (i < 3 ? .34 : .10) * (i > 4 ? -.3 : 1) - ovi_ * (i < 3 ? .34 : .46) - (i === 1 ? cp * .75 : 0) + wg * am * .16 * Math.cos(TAU * (f - .55 - i * .07)) * (i / 5) - X2.cP * (i < 3 ? .30 : .10), -mezcla(this.colaY, X2.cT, (i - 1) / 6) * (.16 + .03 * i), 0); pa = 'cola' + i; }
  }
  // ---------- física (fisica.js): muñeco articulado para caídas, tropiezos, empujones y la liebre cobrada ----------
  conFisica() { if (this.defRag === undefined) { try { this.defRag = definirMuneco(this.r.J, this.r.ex, this.r.dedo, this.tipo); } catch (e) { console.warn('[animales] sin física:', e && e.message); this.defRag = null; } } return !!this.defRag; }
  // posiciones (marco del animal) de cada partícula del muñeco: con la pose mostrada (huesos) o con la que pide la animación (this.q, this.p)
  poseRag(mostrada, out) {
    const D = this.defRag, PQ = this._pq || (this._pq = {}), PP = this._pp || (this._pp = {}), b = this.b;
    for (const n of this.r.orden) { const pa = this.padre[n], Q = PQ[n] || (PQ[n] = new T3.Quaternion()), P = PP[n] || (PP[n] = new T3.Vector3());
      if (!pa) { if (mostrada) { P.copy(b[n].position); Q.copy(b[n].quaternion); } else { P.copy(this.p.cuerpo); Q.copy(this.q[n]); } }
      else { P.copy(this.loc[n]).applyQuaternion(PQ[pa]).add(PP[pa]); if (mostrada) Q.copy(PQ[pa]).multiply(b[n].quaternion); else Q.copy(this.q[n]); } }
    const ancla = { est: 'tor1', nariz: 'cabeza', colaF: null, pmI: 'dedI', pmD: 'dedD', ppI: 'dedpI', ppD: 'dedpD' }; let ult = 'cola1'; for (let i = 1; this.J['cola' + i]; i++) ult = 'cola' + i; ancla.colaF = ult;
    D.P.forEach((p, i) => { const o = out[i] || (out[i] = new T3.Vector3()); if (PP[p.n] && !ancla[p.n]) { o.copy(PP[p.n]); return; } const a = ancla[p.n]; o.set(p.p[0] - this.J[a].x, p.p[1] - this.J[a].y, p.p[2] - this.J[a].z).applyQuaternion(PQ[a]).add(PP[a]); });
    return out;
  }
  aMundoR(m, o) { return o.set(this.pos.x + m.x * this.cy + m.z * this.sy, this.pos.y + m.y, this.pos.z - m.x * this.sy + m.z * this.cy); }
  fisica(dt, est, p0) {
    const galgo = this.tipo === 'galgo', h = Math.max(dt, 1 / 240), lat = [this.cy, 0, -this.sy], fw = [this.sy, 0, this.cy], E = this.E; let R = this.rag;
    if (this.pideRag) { // arranca desde la pose que se ve, con la velocidad de la carrera y la de cada parte del cuerpo
      const pd = this.pideRag; if (!R || pd.tipo === 'caida' || pd.tipo === 'cobro' || pd.tipo === 'tropiezo') {
        R = this.rag = { m: this.rag && this.rag.m || this.munecoGuardado || (this.munecoGuardado = new Muneco(T3, this.defRag)), tipo: pd.tipo, t: 0, fase: pd.tipo === 'caida' || pd.tipo === 'cobro' ? 'libre' : 'sigue', w: 1, off: [0, 0], pd };
        const A = this.poseRag(true, this._ra || (this._ra = [])).map(v => this.aMundoR(v, new T3.Vector3())), B = this.poseRag(false, this._rb || (this._rb = [])).map(v => this.aMundoR(v, new T3.Vector3())), vb = Math.max(this.v, pd.v || 0);
        const vx = Math.sin(this.yaw) * vb, vz = Math.cos(this.yaw) * vb, vy = lim(this.vy || 0, -3, 3), id = this.defRag.id, Hs = this.H ? (x, z) => this.H(x, z) : () => this.pos.y;
        const V = A.map((a, i) => { const r = [lim((B[i].x - a.x) / h, -6, 6) * .5, lim((B[i].y - a.y) / h, -6, 6) * .5, lim((B[i].z - a.z) / h, -6, 6) * .5]; return [vx + r[0], vy + r[1], vz + r[2]]; });
        const suma = (n, v, k = 1) => { const i = id[n]; if (i !== undefined) for (let j = 0; j < 3; j++) V[i][j] += v[j] * k; }, todo = (L, v, k) => L.forEach(n => suma(n, v, k));
        const tronco = ['tor1', 'tor2', 'escI', 'escD', 'est', 'cuerpo', 'humI', 'humD', 'cue1'], grupa = ['pelvis', 'femI', 'femD', 'cola1', 'lum1', 'tibI', 'tibD'];
        if (pd.tipo === 'caida') { // las manos se clavan, el pecho se va al suelo, la grupa sigue y el cuerpo vuelca hacia fuera de la curva
          /* las manos fallan: el pie que pisa resbala (no se clava: clavado, el perro hace el pino y se arquea), la muñeca se dobla hacia atrás */
          const k_ = lim(vb / 14, .4, 1.3); for (const n of ['pmI', 'pmD', 'dedI', 'dedD', 'carI', 'carD']) { const i = id[n]; if (A[i].y - Hs(A[i].x, A[i].z) < .06 * E) V[i] = [vx * .7, 0, vz * .7]; }
          todo(['carI', 'carD', 'dedI', 'dedD', 'pmI', 'pmD'], fw, -1.1 * k_); todo(['carI', 'carD', 'dedI', 'dedD', 'pmI', 'pmD'], [0, .35 * k_, 0]); todo(['radI', 'radD'], [0, -.5 * k_, 0]);
          /* pecho al suelo, la grupa también cae (las traseras no se quedan de zancos), los corvejones se van hacia delante bajo el cuerpo */
          todo(tronco, [0, -1.3 * k_, 0]); todo(grupa, [0, -.45 * k_, 0]); todo(['tibI', 'tibD', 'metI', 'metD', 'dedpI', 'dedpD', 'ppI', 'ppD'], fw, .9 * k_); todo(['metI', 'metD', 'dedpI', 'dedpD', 'ppI', 'ppD'], [0, .25 * k_, 0]);
          /* vuelca de costado hacia fuera de la curva, sobre el hombro; la cabeza se recoge hacia el lado de arriba y no se clava */
          const s = -(pd.s || 1) * k_; todo(['tor1', 'tor2', 'escI', 'escD', 'cue1'], lat, .8 * s); todo(['est', 'humI', 'humD'], lat, -.35 * s); todo(['pelvis', 'lum1'], lat, .5 * s); todo(['femI', 'femD'], lat, -.15 * s);
          todo(['cue2', 'cue3', 'cabeza', 'nariz'], [0, .2 * k_, 0]); todo(['cue3', 'cabeza', 'nariz'], lat, -.5 * s);
        } else if (pd.tipo === 'tropiezo') { todo(tronco, [0, -2.4 * pd.f, 0]); todo(['cue2', 'cue3', 'cabeza', 'nariz'], [0, -2.8 * pd.f, 0]); todo(grupa, [0, 1.1 * pd.f, 0]); for (const n of ['pmI', 'pmD', 'dedI', 'dedD']) suma(n, [-vx * .5, 0, -vz * .5]); }
        else if (pd.tipo === 'cobro' && !pd.agarrada) { const s = azar(this.t) < .5 ? 1 : -1; todo(['tor1', 'tor2', 'escI', 'escD', 'est', 'cue1', 'cabeza'], [0, 1.3, 0]); todo(['tor1', 'tor2', 'cabeza'], lat, .8 * s); todo(['pelvis', 'femI', 'femD'], [0, 2.0, 0]); }
        R.m.empieza(i => [A[i].x, A[i].y, A[i].z], null, i => V[i]); R.m.roto = false;
        if (pd.tipo === 'caida') this.evento('caida', 0, .2 * E, lim(vb / 13, .3, 1.3));
      }
      if (pd.tipo === 'empuje') { if (R.fase === 'sigue') { R.t = Math.min(R.t, .05); R.pd = pd; } const l = Math.hypot(pd.dx, pd.dz) || 1, f = lim(pd.f, 0, 1.5), id = this.defRag.id; for (const n of ['tor1', 'tor2', 'escI', 'escD', 'est', 'cuerpo', 'lum1', 'pelvis', 'femI', 'femD']) R.m.impulso(id[n], [pd.dx / l * 1.5 * f, .25 * f, pd.dz / l * 1.5 * f]); }
    }
    if (!R) return; R.t += dt; const m = R.m, F = this.f;
    // dónde quiere estar la animación (con el desfase que haya al levantarse)
    const B = this.poseRag(false, this._rb || (this._rb = [])), tg = m.tgt;
    for (let i = 0; i < B.length; i++) { this.aMundoR(B[i], _t); tg[i * 3] = _t.x; tg[i * 3 + 1] = _t.y; tg[i * 3 + 2] = _t.z; }
    if (R.fase === 'sube') { /* se levanta donde ha caído (aunque la carrera siga moviendo al perro) y luego alcanza su sitio */ let cx = 0, cz = 0; for (let i = 0; i < B.length; i++) { cx += tg[i * 3]; cz += tg[i * 3 + 2]; } cx /= B.length; cz /= B.length; const k = 1 - suave(0, 1, R.s), ox = (R.cb[0] - cx) * k, oz = (R.cb[1] - cz) * k; for (let i = 0; i < B.length; i++) { tg[i * 3] += ox; tg[i * 3 + 2] += oz; } }
    const Hs = this.H ? this.H : () => this.pos.y, vlx = (this.pos.x - p0.x) / h, vlz = (this.pos.z - p0.z) / h, ent = { H: Hs, mu: (ROCE[this.tS] || .8) * (est.charco > .3 ? .6 : 1), motor: 0, agita: 0, tira: null };
    if (R.fase === 'libre') { ent.sinRebote = 1.5;
      ent.agita = R.tipo === 'caida' ? .5 * Math.max(0, 1 - R.t / .55) : Math.max(0, .5 - R.t); if (R.tipo === 'caida') { ent.tira = { x: this.pos.x, z: this.pos.z, vx: vlx, vz: vlz, k: 1.3 * suave(.45, 1.1, R.t) }; ent.rumbo = { yaw: this.yaw, ky: 12, kp: 16, kr: 14, max: .35, ki: 5 * suave(.3, .6, R.t) };
        if (R.t > .1 && m.endereza(0) > .35) { const id = this.defRag.id, yt = m.x[id.tor2 * 3 + 1] + .04 * E; for (const n of ['cue3', 'cabeza', 'nariz']) if (m.x[id[n] * 3 + 1] < yt) m.impulso(id[n], [0, 12 * dt * suave(.1, .3, R.t), 0]); } /* echado sobre el pecho, levanta la cabeza (no la deja hundida); de costado, no */
        if (R.t > .3) { const u_ = m.endereza(0); if (u_ < -.05) m.endereza(5); } /* boca arriba no se queda: rueda hacia el costado (y así no hace el puente) */
        if (R.t < .3) { const id = this.defRag.id, g_ = -9 * dt * (1 - R.t / .3); for (const n of ['pelvis', 'lum1', 'femI', 'femD', 'tibI', 'tibD', 'tor1', 'est', 'cuerpo']) m.impulso(id[n], [0, g_, 0]); } } /* las patas fallan: los primeros 0,3 s el cuerpo cae más deprisa que con su peso solo */
      let vm = 0, vr = 0; for (let i = 0; i < m.n; i++) { const v = m.vel(i); vm = Math.max(vm, Math.hypot(v[0], v[1], v[2])); vr = Math.max(vr, Math.hypot(v[0] - vlx * (ent.tira ? 1 : 0), v[1], v[2] - vlz * (ent.tira ? 1 : 0))); }
      /* ya no rueda: lo que se mide es el movimiento propio del cuerpo, no el arrastre que le da la carrera (antes casi siempre esperaba al tope de 1,25 s) */
      if (R.tipo === 'caida' && ((R.t > .7 && vr < 2) || R.t > 1.1)) { const [c] = m.centro(); let cx = 0, cz = 0; for (let i = 0; i < B.length; i++) { cx += tg[i * 3] / B.length; cz += tg[i * 3 + 2] / B.length; } R.fase = 'sube'; R.s = 0; R.off = [c[0] - cx, c[2] - cz]; R.cb = [c[0], c[2]]; { const i = this.defRag.id.cuerpo; R.hOff = Math.max(0, tg[i * 3 + 1] - m.x[i * 3 + 1] - .03 * E); } R.dur = lim(.62 + Math.hypot(R.off[0], R.off[1]) * .06, .62, .95); this.evento('levanta', 0, 0, .3); }
      if (R.tipo === 'cobro' && !est.pinza) { R.tLib = (R.tLib || 0) + dt; ent.pose = 2.5 * suave(.1, .5, R.tLib); R.supina = R.tLib > .25 && R.tLib < 3 && m.endereza(0) < -.1; if (R.supina) { m.endereza(5); if (R.tLib > 1.1) m.rueda(2.5 * dt); } else ent.frena = 5 * suave(.7, 1.4, R.tLib); } /* panza arriba no se queda si puede: rueda hacia el costado (sin frenarla mientras rueda) */ /* cuerpo inerte: se acomoda de costado con las patas recogidas, sin quedar estirada */
      if (R.tipo === 'cobro' && R.t > 1.2 && !est.pinza && !R.supina && (((R.tLib || 0) > 1.2 && vm < .25) || (R.tLib || 0) > 2.4)) R.fase = 'quieta'; /* quieta del todo: ya no se simula (no tiembla ni se arrastra) */
    } else if (R.fase === 'sube') { R.tEn = (R.tEn || 0) + dt; const er = R.s < .05 && R.tEn < .7 ? m.endereza(8) : 1; if (er > .55 || (er > .15 && R.tEn > .35) || R.tEn >= .7 || R.s >= .05) R.s = Math.min(1, R.s + dt / R.dur); /* primero se pone sobre el pecho */ ent.motor = 12 + 16 * suave(.05, .8, R.s);
      const km = m.km || (m.km = new Float64Array(m.n)), D = this.defRag; D.P.forEach((p, i) => { const tras = /^(pelvis|fem|tib|met|dedp|pp|cola|lum1|cuerpo)/.test(p.n); km[i] = .35 + .65 * (tras ? suave(.2, .7, R.s) : suave(0, .35, R.s)); tg[i * 3 + 1] -= R.hOff * (/^(cue|cab|nar|ore)/.test(p.n) ? .35 : 1) * (1 - (tras ? suave(.4, .9, R.s) : suave(.15, .65, R.s))); /* la cabeza no se hunde en el suelo al levantarse */ const y = m.x[i * 3 + 1] + 1.8 * dt; if (tg[i * 3 + 1] > y) tg[i * 3 + 1] = y; }); R.w = 1 - suave(.45, 1, R.s); ent.mu *= 1.4; if (R.s >= 1) { this.rag = null; this.ragW = 0; m.km = null; return; } }
    else if (R.fase === 'sigue') { const dur = R.tipo === 'tropiezo' ? .42 : .34; ent.motor = R.tipo === 'tropiezo' ? 16 + 30 * suave(.15, .42, R.t) : 26; R.w = 1 - suave(dur, dur + .22, R.t); if (R.t > dur + .22) { this.rag = null; this.ragW = 0; return; } }
    if (est.pinza && R.tipo === 'cobro') { // colgada de la boca del galgo: patalea al principio y luego cuelga
      R.tPin = (R.tPin || 0) + dt; R.tLib = 0;
      const P = est.pinza, id = this.defRag.id, D_ = this.defRag.P, cu = P.parte === 'cuello', [n0, n1, n2] = cu ? ['cue1', 'cabeza', 'tor2'] : ['cuerpo', 'tor1', 'lum1'], L = P.lat || [1, 0, 0], an = this._pin || {};
      const dis = (a, b) => { const p = D_[id[a]].p, q = D_[id[b]].p; return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); }, d1 = dis(n0, n1), d2 = dis(n0, n2);
      const kp = suave(0, .22, R.tPin || 0), pin = (i, x, y, z) => { const a = an[i]; if (kp < 1) { x = m.x[i * 3] + (x - m.x[i * 3]) * kp; y = m.x[i * 3 + 1] + (y - m.x[i * 3 + 1]) * kp; z = m.x[i * 3 + 2] + (z - m.x[i * 3 + 2]) * kp; } an[i] = { x, y, z }; return { i, x, y, z, x0: a ? a.x : m.x[i * 3], y0: a ? a.y : m.x[i * 3 + 1], z0: a ? a.z : m.x[i * 3 + 2] }; };
      // la boca la sujeta con el espinazo de través: solo puede girar sobre su propio eje (la barriga cuelga), no como un péndulo
      ent.pin = [pin(id[n0], P.x, P.y, P.z), pin(id[n1], P.x + L[0] * d1, P.y - .01 * E, P.z + L[2] * d1), pin(id[n2], P.x - L[0] * d2, P.y - .015 * E, P.z - L[2] * d2)]; if (!cu) { const t1 = D_[id.tor1].p, es = D_[id.est].p; ent.pin.push(pin(id.est, P.x + L[0] * d1, P.y - .01 * E - (t1[1] - es[1]), P.z + L[2] * d1)); } this._pin = an; // y la barriga hacia abajo
      if (R.fase === 'quieta') R.fase = 'libre'; ent.agita = Math.max(0, .45 * suave(.25, .45, R.tPin) * (1 - R.tPin / 1.3)); ent.tira = null; const pv = this._pinP; ent.pinV = pv && dt > 0 ? [(P.x - pv[0]) / dt, (P.y - pv[1]) / dt, (P.z - pv[2]) / dt] : null; this._pinP = [P.x, P.y, P.z]; ent.amortPin = .3 * (1 - suave(.15, .6, R.tPin)) + .04; } else this._pin = null;
    // la liebre cobrada: si el juego la mueve lejos (vuelve a la cama), se suelta
    if (R.fase === 'quieta') { if (this.acc !== 'tumbado' || this.v > .5 && !est.pinza) { this.rag = null; this.ragW = 0; return; } } else m.paso(dt, ent);
    if (m.roto) { this.rag = null; this.ragW = 0; return; }
    // sucesos de la física para Campo y Sonido (polvo, golpes)
    for (const e of m.ev) { if (this.ev.length >= 24) break; const p = new T3.Vector3(e.x, e.y, e.z); this.ev.push(e.tipo === 'golpe' ? { tipo: 'golpe', pos: p, fuerza: e.fuerza, pata: e.pata, suelo: this.tS, dir: this.yaw, dx: Math.sin(this.yaw), dz: Math.cos(this.yaw) } : { tipo: 'derrape', pos: p, fuerza: e.fuerza, suelo: this.tS, arrastre: true, dir: Math.atan2(e.vx, e.vz), dx: e.vx / (Math.hypot(e.vx, e.vz) || 1), dz: e.vz / (Math.hypot(e.vx, e.vz) || 1) }); } m.ev.length = 0;
    // de partículas a huesos, mezclado con la animación
    const cy = this.cy, sy = this.sy, aSist = v => [v[0] * cy - v[2] * sy, v[1], v[0] * sy + v[2] * cy], Q = m.huesos(aSist), w = R.w, qA = this._qA || (this._qA = {});
    for (const n of this.r.orden) (qA[n] || (qA[n] = new T3.Quaternion())).copy(this.q[n]);
    for (const n of this.r.orden) { if (Q[n]) this.q[n].slerp(Q[n], w); else { const pa = this.padre[n]; if (pa) this.q[n].copy(qA[pa]).invert().multiply(qA[n]).premultiply(this.q[pa]); } }
    { const i = this.defRag.id.cuerpo, x = m.x[i * 3] - this.pos.x, y = m.x[i * 3 + 1] - this.pos.y, z = m.x[i * 3 + 2] - this.pos.z; _t.set(x * cy - z * sy, y, x * sy + z * cy); this.p.cuerpo.lerp(_t, w); }
    this.ragW = w; F.cae = null; F.trop = 0; if (w > .5) this.ev = this.ev.filter(e => e.tipo !== 'apoyo' && !(e.tipo === 'derrape' && !e.arrastre) || e.pos === undefined);
  }
  aplica(dt) { // de giros en el marco a giros locales de cada hueso, con tope de velocidad angular (nada salta)
    const q = this.q, b = this.b, pd = this.padre, tope = this.ragW > .001 ? Math.PI : 24.9 * Math.PI / 180 * dt * 60 * (this.kt || 1); for (const n in b) { const pa = pd[n], o = b[n].quaternion; if (pa) _q2.copy(q[pa]).invert().multiply(q[n]); else _q2.copy(q[n]); if (dt > 0) { const a_ = o.angleTo(_q2); this.lag[n] = Math.max(0, a_ - tope); o.rotateTowards(_q2, tope); } else o.copy(_q2); }
    b.cuerpo.position.copy(this.p.cuerpo);
    // al rodar por el suelo ninguna pata puede quedar enterrada: el cuerpo pasa por encima de ella
    const F = this.f; if (F.cae || F.dor > .02 || (F.echado > .02 && this.tipo === 'galgo') || this.sube > .001) { let y = 0; for (const c of this.patas) { this.real(c, _p); y = Math.min(y, _p.y - this.suelo(_p.x, _p.z) + .006); } const n = Math.min(.2, -y - (F.cae ? 0 : .045)); this.sube = n > this.sube ? Math.min(n, this.sube + dt * 3.2) : Math.max(n, this.sube - dt * .7); b.cuerpo.position.y += this.sube; }
  }
}
const _cero = [0, 1.6, 1.6, 0]; let _n2, _t, _Yy, _Zz, _p, _W, _q2, _q3, _q4, _qe, _qg, _e, _v0, _v1, _v2, _a, _b, _c, _d, _g, _h, _l, _m, _n, _X, _m1, _m2, _x1, _y1, _z1;
function prepara(THREE) {
  if (T3) return; T3 = THREE; preparaVec(); const Q = () => new T3.Quaternion(), V = () => new T3.Vector3(); _p = V(); _n2 = V(); _t = V(); _Yy = new T3.Vector3(0, 1, 0); _Zz = new T3.Vector3(0, 0, 1); _W = [Q(), Q(), Q(), Q(), Q()]; _q2 = Q(); _q3 = Q(); _q4 = Q(); _qe = Q(); _qg = Q(); _e = new T3.Euler(0, 0, 0, 'YXZ');
  _v0 = V(); _v1 = V(); _v2 = V(); _a = V(); _b = V(); _c = V(); _d = V(); _g = V(); _h = V(); _l = V(); _m = V(); _n = V(); _X = new T3.Vector3(1, 0, 0); _m1 = new T3.Matrix4(); _m2 = new T3.Matrix4(); _x1 = V(); _y1 = V(); _z1 = V();
}
// giro que lleva un hueso desde su dirección de reposo r a la dirección u, sin torsión respecto al eje lateral
function orienta(q, r, u, lat) {
  let y = _y1.copy(r).normalize(), x = _x1.set(1, 0, 0); x.addScaledVector(y, -x.dot(y)).normalize(); _m1.makeBasis(x, y, _z1.crossVectors(x, y)).transpose();
  y = _y1.copy(u); x = _x1.copy(lat); x.addScaledVector(y, -x.dot(y)).normalize(); _m2.makeBasis(x, y, _z1.crossVectors(x, y)); q.setFromRotationMatrix(_m2.multiply(_m1));
}
