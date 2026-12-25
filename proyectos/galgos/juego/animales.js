// Galgos en la llanura · animales.js — galgos, liebre, galguero, trailla y manos en primera persona.
// Modulo ES sin dependencias: recibe THREE (r160). Uso y API: ../NOTAS.md. Creditos: assets/CREDITOS.md
// La animacion no usa clips: cada fotograma se calcula la marcha, la columna y las patas por cinematica inversa,
// con los pies anclados al terreno. Por eso el ritmo siempre coincide con la velocidad real.
// Caidas, tropiezos, empujones y la liebre cobrada: muneco articulado con fisica de verdad (fisica.js).
import { definirMuneco, Muneco, ROCE } from './fisica.js';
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
// esqueletos de reposo (copia de los GLB, para el respaldo sin descargas)
const ESQ={galgo:{"J":{"cuerpo":[0.0,0.633,-0.1018],"lum1":[0.0,0.625,-0.215],"pelvis":[0.0,0.603,-0.315],"tor1":[0.0,0.625,0.0232],"tor2":[0.0,0.61,0.13],"cue1":[0.0,0.6,0.225],"cue2":[0.0,0.69,0.3],"cue3":[0.0,0.765,0.348],"cabeza":[0.0,0.827,0.385],"mandibula":[0.0,0.7942,0.4292],"lengua1":[0.0,0.7696,0.4875],"lengua2":[0.0,0.7464,0.5746],"lengua3":[0.0,0.7402,0.6009],"cola1":[0.0,0.597,-0.382],"cola2":[0.0,0.545,-0.432],"cola3":[0.0,0.475,-0.466],"cola4":[0.0,0.3969,-0.484],"cola5":[0.0,0.3199,-0.494],"cola6":[0.0,0.2506,-0.512],"cola7":[0.0,0.1996,-0.55],"oreja1I":[0.032,0.849,0.415],"oreja2I":[0.055,0.8797,0.3974],"escI":[0.034,0.625,0.15],"humI":[0.056,0.477,0.268],"radI":[0.06,0.343,0.162],"carI":[0.056,0.1351,0.176],"dedI":[0.056,0.04,0.19],"femI":[0.05,0.557,-0.318],"tibI":[0.064,0.3795,-0.21],"metI":[0.058,0.1813,-0.356],"dedpI":[0.057,0.042,-0.346],"oreja1D":[-0.032,0.849,0.415],"oreja2D":[-0.055,0.8797,0.3974],"escD":[-0.034,0.625,0.15],"humD":[-0.056,0.477,0.268],"radD":[-0.06,0.343,0.162],"carD":[-0.056,0.1351,0.176],"dedD":[-0.056,0.04,0.19],"femD":[-0.05,0.557,-0.318],"tibD":[-0.064,0.3795,-0.21],"metD":[-0.058,0.1813,-0.356],"dedpD":[-0.057,0.042,-0.346]},"padre":{"cuerpo":null,"lum1":"cuerpo","pelvis":"lum1","tor1":"cuerpo","tor2":"tor1","cue1":"tor2","cue2":"cue1","cue3":"cue2","cabeza":"cue3","mandibula":"cabeza","lengua1":"mandibula","lengua2":"lengua1","lengua3":"lengua2","cola1":"pelvis","cola2":"cola1","cola3":"cola2","cola4":"cola3","cola5":"cola4","cola6":"cola5","cola7":"cola6","oreja1I":"cabeza","oreja2I":"oreja1I","escI":"tor2","humI":"escI","radI":"humI","carI":"radI","dedI":"carI","femI":"pelvis","tibI":"femI","metI":"tibI","dedpI":"metI","oreja1D":"cabeza","oreja2D":"oreja1D","escD":"tor2","humD":"escD","radD":"humD","carD":"radD","dedD":"carD","femD":"pelvis","tibD":"femD","metD":"tibD","dedpD":"metD"},"orden":["cuerpo","lum1","pelvis","tor1","tor2","cue1","cue2","cue3","cabeza","mandibula","lengua1","lengua2","lengua3","cola1","cola2","cola3","cola4","cola5","cola6","cola7","oreja1I","oreja2I","escI","humI","radI","carI","dedI","femI","tibI","metI","dedpI","oreja1D","oreja2D","escD","humD","radD","carD","dedD","femD","tibD","metD","dedpD"],"ex":{"anilla":[0.0064,0.7665,0.2727],"boca":[0.0,0.7423,0.5942],"nariz":[0.0,0.7505,0.6283],"oreja":[0.066,0.8487,0.3226],"cola":[0.0,0.1813,-0.602]},"dedo":0.05,"escala":1},liebre:{"J":{"cuerpo":[0.0,0.215,-0.045],"lum1":[0.0,0.222,-0.095],"pelvis":[0.0,0.212,-0.15],"tor1":[0.0,0.205,0.01],"tor2":[0.0,0.195,0.055],"cue1":[0.0,0.2,0.098],"cue2":[0.0,0.218,0.122],"cue3":[0.0,0.235,0.14],"cabeza":[0.0,0.25,0.155],"cola1":[0.0,0.205,-0.194],"cola2":[0.0,0.211,-0.216],"oreja1I":[0.0088,0.2656,0.1704],"oreja2I":[0.016,0.303,0.1633],"oreja3I":[0.021,0.3367,0.156],"escI":[0.012,0.22,0.045],"humI":[0.026,0.165,0.094],"radI":[0.028,0.112,0.04],"carI":[0.025,0.03,0.055],"dedI":[0.025,0.01,0.066],"femI":[0.026,0.203,-0.155],"tibI":[0.04,0.135,-0.068],"metI":[0.036,0.055,-0.172],"dedpI":[0.036,0.011,-0.096],"oreja1D":[-0.0088,0.2656,0.1704],"oreja2D":[-0.016,0.303,0.1633],"oreja3D":[-0.021,0.3367,0.156],"escD":[-0.012,0.22,0.045],"humD":[-0.026,0.165,0.094],"radD":[-0.028,0.112,0.04],"carD":[-0.025,0.03,0.055],"dedD":[-0.025,0.01,0.066],"femD":[-0.026,0.203,-0.155],"tibD":[-0.04,0.135,-0.068],"metD":[-0.036,0.055,-0.172],"dedpD":[-0.036,0.011,-0.096]},"padre":{"cuerpo":null,"lum1":"cuerpo","pelvis":"lum1","tor1":"cuerpo","tor2":"tor1","cue1":"tor2","cue2":"cue1","cue3":"cue2","cabeza":"cue3","cola1":"pelvis","cola2":"cola1","oreja1I":"cabeza","oreja2I":"oreja1I","oreja3I":"oreja2I","escI":"tor2","humI":"escI","radI":"humI","carI":"radI","dedI":"carI","femI":"pelvis","tibI":"femI","metI":"tibI","dedpI":"metI","oreja1D":"cabeza","oreja2D":"oreja1D","oreja3D":"oreja2D","escD":"tor2","humD":"escD","radD":"humD","carD":"radD","dedD":"carD","femD":"pelvis","tibD":"femD","metD":"tibD","dedpD":"metD"},"orden":["cuerpo","lum1","pelvis","tor1","tor2","cue1","cue2","cue3","cabeza","cola1","cola2","oreja1I","oreja2I","oreja3I","escI","humI","radI","carI","dedI","femI","tibI","metI","dedpI","oreja1D","oreja2D","oreja3D","escD","humD","radD","carD","dedD","femD","tibD","metD","dedpD"],"ex":{"boca":[0.0,0.2179,0.2371],"nariz":[0.0,0.2244,0.2465],"oreja":[0.0235,0.3707,0.1479],"cola":[0.0,0.224,-0.244]},"dedo":0.0225,"escala":0.5}};
// ===================== PELAJE (calculado en el sombreador a partir de la postura de reposo: sin texturas) =====================
export const PELAJES = ['barcino', 'negro', 'canela', 'blanco', 'berrendo'];
// El galgo se alargó (tronco +3 cm) y se bajó (patas -1,5 cm) deformando el espacio en galgo.py. Las reglas por posición de reposo
// (pelaje, surcos, boca, ojos, piel suelta, pelo) siguen en las coordenadas de diseño: desW pasa de la postura de reposo real a ellas.
const DESW_GLSL = 'vec3 desW(vec3 p){float y=p.y<.06?p.y:(p.y<.445?.06+(p.y-.06)/.9625:p.y+.015);float z=p.z>.08?p.z:(p.z>-.17?.08+(p.z-.08)/1.13636364:p.z+.03);return vec3(p.x,y,z);}';
const desW = p => ({ x: p.x, y: p.y < .06 ? p.y : p.y < .445 ? .06 + (p.y - .06) / .9625 : p.y + .015, z: p.z > .08 ? p.z : p.z > -.17 ? .08 + (p.z - .08) / 1.13636364 : p.z + .03 });
const RUIDO = `
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
// ruido de valor leído de una textura 3D (una lectura en vez de ocho hashes): el sombreador compila varias veces más rápido
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return textureLod(uRuidoA,(i+f+.5)*(1./64.),0.).r;}
float fb(vec3 p){return vn(p)*.55+vn(p*2.1+7.)*.3+vn(p*4.3+3.)*.15;}`;
const PELO_GALGO = `
float gPx;float gHe; // tamaño del píxel en la piel y hebra fina: lo que no cabe en un píxel se apaga, no parpadea
float ve(vec3 p,float f){return .5+(vn(p)-.5)*smoothstep(1.1,.35,gPx*f);}
vec3 canela(vec3 p,float n){ // de arena clara a rojo oscuro, con lomo tostado y costados más claros
  vec3 a=uTono<.5?mix(vec3(.47,.31,.165),vec3(.38,.195,.080),uTono*2.):mix(vec3(.38,.195,.080),vec3(.215,.080,.030),uTono*2.-1.);
  float lomo=smoothstep(.52,.69,p.y)*(1.-smoothstep(.34,.42,p.z));a*=.64+.24*vn(p*5.+uSem)+.20*n;a=mix(a,a*vec3(.62,.56,.52),lomo*(.30+.45*fract(uSem*9.1)));return mix(a,a*1.18+vec3(.035,.024,.013),smoothstep(.44,.18,p.y)*.55);
}
// mechones oscuros alargados: c cruza la franja, a corre a lo largo
float franja(float c,float a,float x,float s,float dn){c+=.0030*(gHe-.5)+.007*(vn(vec3(c*22.,a*15.,x+s*3.))-.5);a+=.008*(gHe-.5);
  float f1=.5+(vn(vec3(c*118.,a*17.+s*7.,x))-.5)*smoothstep(1.7,.65,gPx*118.),f2=ve(vec3(c*230.+9.,a*30.,x*2.+s*3.),230.),z=vn(vec3(c*15.+s*9.,a*11.,x+4.)),d=dn+(z-.5)*.62;
  return clamp(smoothstep(.54,.80,f1+d+(gHe-.5)*.26)*.80+smoothstep(.58,.84,f2+d*.95+(gHe-.5)*.30)*.60,0.,1.);}
vec3 barcino(vec3 p,float s,vec4 rb){
  // franjas verticales finas y rotas que bajan con las costillas; mechones sueltos, nunca líneas continuas
  float n=fb(p*7.+s*13.),pata=smoothstep(.41,.33,p.y),cue=smoothstep(.655,.70,p.y)*smoothstep(.18,.24,p.z),cab=smoothstep(.35,.41,p.z)*smoothstep(.705,.735,p.y),mus=smoothstep(-.125,-.175,p.z)*(1.-pata),x=p.x*4.;
  float dn=mix(-.10,.15,uVeta)+.07*smoothstep(.45,.62,p.y)-.30*rb.b,tr=(1.-mus)*(1.-cue)*(1.-pata),f=0.;
  if(tr>.01)f+=tr*franja(p.z+.24*(p.y-.6),p.y,x,s,dn);if(mus>.01)f+=mus*franja(p.z*.86+.46*(p.y-.5),p.y*.9-p.z*.4,x,s+.3,dn+.01);if(cue>.01)f+=cue*(1.-pata)*franja(p.y*.62+p.z*.78,p.y*.78-p.z*.62,x,s+.6,dn-.06-.22*cab);if(pata>.01)f+=pata*franja(p.y+.3*p.z,p.z*1.4+p.x,x,s+.9,dn-.20*(1.-.5*uVeta))*.7;
  vec3 b=canela(p,n);b=mix(b,b*.55,smoothstep(.62,.70,p.y)*.35*(1.-cab));return mix(b,mix(vec3(.060,.034,.020),vec3(.022,.015,.012),uVeta),f*mix(.66,.90,uVeta));
}
// surcos entre músculos (z,y en reposo): espaldilla, tríceps, pecho, arco de las costillas, lomo, muslo, pierna y cuello
float sg(vec2 q,vec4 s,float w){vec2 a=q-s.xy,b=s.zw-s.xy;float h=clamp(dot(a,b)/dot(b,b),0.,1.);float d=length(a-b*h)/w;return exp(-d*d)*smoothstep(0.,.18,h)*smoothstep(1.,.82,h);}
float surcos(vec3 p,vec3 n){vec2 q=p.zy;float l=smoothstep(.25,.6,abs(n.x))*smoothstep(.015,.035,abs(p.x));if(l<.01)return 0.;
  float g=sg(q,vec4(.200,.632,.284,.500),.011)+sg(q,vec4(.090,.600,.074,.490),.012)+sg(q,vec4(.074,.505,.122,.392),.011)+.9*sg(q,vec4(.205,.520,.150,.398),.010)+.7*sg(q,vec4(.272,.452,.170,.385),.012)+.6*sg(q,vec4(.045,.470,-.110,.578),.017)+.5*sg(q,vec4(.030,.655,-.190,.664),.012)
   +sg(q,vec4(-.240,.612,-.186,.418),.011)+.9*sg(q,vec4(-.318,.605,-.252,.408),.011)+.8*sg(q,vec4(-.205,.650,-.160,.500),.013)+.8*sg(q,vec4(-.222,.372,-.300,.235),.007)+.7*sg(q,vec4(.163,.335,.177,.195),.006)+.8*sg(q,vec4(.275,.590,.386,.795),.011);
  return min(g,1.2)*l;}
vec3 pelo(vec3 p,vec4 rb,int t,float s,out float bl){
  bl=0.;vec3 c;float n=fb(p*6.+s*3.),q=fract(s*7.13);gPx=max(length(dFdx(p)),length(dFdy(p)));
  gHe=ve(vec3(p.x*640.,p.y*460.+p.z*150.,p.z*105.-p.y*70.),640.)*.6+ve(vec3(p.x*300.,p.y*210.+p.z*70.+5.,p.z*52.-p.y*34.),300.)*.4;
  if(t==0)c=barcino(p,s,rb);else if(t==1){c=mix(vec3(.0100,.0092,.0092),vec3(.026,.019,.015),n*(.5+uTono));c=mix(c,vec3(.046,.026,.016),uTono*.55*smoothstep(.62,.40,p.y)*n);}else c=canela(p,n);
  if(t!=1){ // vientre, garganta y cara interna claros; máscara oscura que se difumina; antifaz, cejas claras y orejas tostadas
    float ax_=smoothstep(.08,.15,p.z)*smoothstep(.33,.26,p.z)*smoothstep(.28,.35,p.y)*smoothstep(.56,.47,p.y); // axila: sin la mancha clara que parecía un agujero
    c=mix(c,vec3(.56,.42,.28),smoothstep(.15,.95,rb.b)*.62*(1.-step(.70,p.y)*smoothstep(.44,.47,p.z))*(1.-.85*ax_));float mq=mix(.35,1.,fract(s*3.31)),dx=abs(p.x);float cara=smoothstep(.745,.775,p.y)*smoothstep(.40,.44,p.z);
    c=mix(c,vec3(.020,.014,.012),smoothstep(.28,.95,rb.r+(n-.5)*.35+(gHe-.5)*.15)*.86*mq);vec2 oj=vec2((p.z-.482)*.9,p.y-.822);float od=length(oj);c=mix(c,vec3(.030,.020,.016),cara*smoothstep(.026,.013,od)*.75*mq*smoothstep(.012,.022,dx));
    c=mix(c,c*1.35+vec3(.05,.035,.02),cara*smoothstep(.012,.004,length(vec2(p.z-.478,p.y-.846)))*.6);c=mix(c,c*.42,smoothstep(.040,.050,dx)*smoothstep(.805,.83,p.y)*smoothstep(.465,.435,p.z)*(.45+.4*q));c=mix(c,c*1.16+.012,cara*smoothstep(.80,.775,p.y)*(1.-rb.r)*.6);}
  // blanco: 0 nada · 0,1-0,3 pies, pecho y punta de la cola · 0,45-0,9 berrendo con manchas propias · 1 blanco entero
  float ho=(gHe-.5),cal=p.y+.020*(n-.5)*2.+.010*ho,alt=uBlanco<.4?uBlanco*.62*(.6+.8*fract(s*11.7+step(0.,p.x)*.37+step(0.,p.z)*.61)):.30;float w=smoothstep(alt+.014,alt-.014,cal)*step(.03,uBlanco);
  w=max(w,smoothstep(1.02-uBlanco*1.6,1.24-uBlanco*1.6,rb.b+(n-.5)*.35+ho*.12)*step(.30,p.y)*smoothstep(.70,.55,p.y)*smoothstep(.13,.18,p.z)*step(.06,uBlanco));w=max(w,smoothstep(.2,.8,rb.a+ho*.3)*step(.12,uBlanco));
  float cr=smoothstep(.80,.83,p.y+.02*(n-.5))*step(.33,p.z),lista=cr*smoothstep(.016+uBlanco*.02,.004,abs(p.x)+.006*(n-.5)+.004*ho)*step(.22,uBlanco)*step(.35,fract(s*5.9));w=max(w,lista);
  if(uBlanco>.4){float m=vn(vec3(p.x*(2.2+2.*fract(s*3.1))+s*7.,p.y*3.4,p.z*(3.2+1.5*fract(s*9.7)))+s*23.)+.055*(vn(p*17.)-.5)+.020*ho,u=mix(.36,.86,clamp((uBlanco-.42)/.55,0.,1.)),k=smoothstep(u-.013,u+.013,m)*smoothstep(.23,.27,p.y);
    float media=fract(s*13.7);k=max(k,cr*(1.-smoothstep(.25,.62,rb.r+ho*.2))*smoothstep(.009,.016,abs(p.x)+.004*(n-.5))*(media<.18?step(0.,p.x):media<.32?step(p.x,0.):media>.93?0.:1.)*step(uBlanco,.93));k*=1.-smoothstep(.5,.9,rb.b)*.8;w=1.-k;}
  w=clamp(w,0.,1.);bl=w;vec3 bn=mix(vec3(.50,.455,.40),vec3(.62,.585,.54),n);bn=mix(bn,vec3(.62,.44,.37),smoothstep(.45,1.,rb.b)*.30);c=mix(c,bn,w);
  if(uBlanco>.4){float pk=smoothstep(.70,.80,ve(p*62.+s*3.,62.))*w*step(.5,fract(s*17.1));c=mix(c,vec3(.34,.27,.22),pk*.28*(1.-smoothstep(.25,.4,p.y)*.6));}
  // volumen: las crestas de músculo aclaran y los surcos entre ellos oscurecen; el pelo corto varía de tono a mechones
  c*=mix(.62,1.24,smoothstep(.15,.85,rb.g));c*=1.+(ve(vec3(p.x*110.,p.y*80.+p.z*26.,p.z*24.-p.y*15.)+s,110.)-.5)*.26*(1.-.35*w);c*=1.+ho*mix(.46,.26,w);
  // cachorro: pelusa mate · veterano: canas en hocico, cejas y barbilla
  c=mix(c,c*vec3(.84,.82,.84)+vec3(.006),uCria*.5*(1.-w));float cj=smoothstep(.03,.0,abs(p.y-.862))*step(.42,p.z)*step(.018,abs(p.x))*.35;float ca=clamp(max(rb.r*1.25,cj*step(.5,cr))*uCana*1.5-(ve(p*330.,330.)*.55),0.,1.);c=mix(c,vec3(.52,.49,.45),ca*.85*step(.7,p.y));c=mix(c,c*1.15+vec3(.025),uCana*.35);
  return c;
}`;
const SOL_PIEL_G=.48,SOL_PIEL_L=.56;
const PELO_LIEBRE = `float gHe;
vec3 pelo(vec3 p,vec4 rb,int t,float s,out float bl){
  bl=0.;float n=fb(p*22.+s*3.),g=vn(p*vec3(900.,900.,330.)+s*11.),g2=vn(p*vec3(430.,430.,170.)+s),g3=vn(p*vec3(90.,90.,45.)+s);
  float dor=smoothstep(.10,.25,p.y);vec3 c=mix(vec3(.33,.195,.088),vec3(.235,.150,.078),n);
  float punt=smoothstep(.44,.72,g*.45+g2*.40+g3*.15+(n-.5)*.30);c=mix(c,vec3(.034,.024,.017),punt*(.25+.45*dor));c=mix(c,vec3(.56,.41,.24),smoothstep(.62,.80,vn(p*vec3(620.,620.,210.)+41.))*.5);
  c=mix(c,vec3(.36,.185,.075),rb.g*.7);        // patas y costados leonados
  c=mix(c,vec3(.80,.77,.71),smoothstep(.35,.62,rb.b+(n-.5)*.25));bl=smoothstep(.35,.62,rb.b);
  c=mix(c,vec3(.010,.009,.009),smoothstep(.45,.62,rb.a));   // punta negra de las orejas y cola por encima
  c=mix(c,vec3(.55,.43,.30),rb.r*.45);
  return c;
}`;
let RUIDO_T = null; // 64³ valores de h31 en la red entera, con repetición y filtro lineal: vn() da lo mismo que el ruido calculado
function texRuido(THREE) {
  if (RUIDO_T) return RUIDO_T; const N = 64, d = new Uint8Array(N * N * N), fr = x => x - Math.floor(x), f32 = Math.fround;
  for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let a = fr(f32(x * .1031)), b = fr(f32(y * .1031)), c = fr(f32(z * .1031)); const k = a * c + b * b + c * a + 31.32 * (a + b + c); a += k; b += k; c += k; d[x + N * (y + N * z)] = Math.round(fr((a + b) * c) * 255); }
  const t = new THREE.Data3DTexture(d, N, N, N); t.format = THREE.RedFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return RUIDO_T = t;
}
// interior de la boca del galgo. Saco: vA.r = 0 en la banda que se estira al abrir (fondo, en sombra) .. 1 en paladar y suelo; vA.g = 1 cara de atrás
// (la comisura vista desde fuera); vA.b = 1 paladar. Lengua: vB.r = 1. Coordenadas de diseño de la cabeza: u hacia la trufa, desde el occipucio.
const BOCA_GLSL = `float ab_=smoothstep(.02,.16,uBoca);vec3 d_=p-vec3(0.,.842,.385);float u_=dot(d_,vec3(0.,-.300,.954)),fo_=smoothstep(.097,.155,u_);
 if(vB.r>.5){float ce_=smoothstep(.0005,.0022,abs(p.x)),pa_=vn(p*2400.);cc=vec3(.60,.150,.140)*(.86+.22*pa_)*(.70+.30*ce_)*mix(.30,1.,fo_);gRug=.40;gAlt=((pa_-.5)*.00012-(1.-ce_)*.00030)*det;} // lengua: surco en medio, papilas, húmeda
 else if(vA.g>.5){cc=vec3(.045,.016,.014);gRug=.62;} // comisura por fuera: pliegue rojo muy oscuro, no un hueco negro
 else{float k_=vA.r,pl_=vA.b,cr_=sin((u_+abs(p.x)*.6)*TAU_/.0064),rg_=smoothstep(.15,.85,cr_)*smoothstep(.118,.135,u_)*smoothstep(.232,.212,u_)*smoothstep(.0010,.0028,abs(p.x));
  float pg_=smoothstep(.56,.74,vn(p*vec3(240.,480.,240.)+7.));vec3 cp_=mix(vec3(.44,.205,.195),vec3(.62,.36,.33),rg_);cp_=mix(cp_,vec3(.085,.062,.058),pg_*.75*k_); // paladar: crestas claras en V y manchas de pigmento
  cc=mix(vec3(.36,.105,.095),cp_,pl_*smoothstep(.3,.7,k_));
  float en_=smoothstep(.30,.48,k_)*smoothstep(.92,.66,k_);cc=mix(cc,mix(vec3(.40,.15,.14),vec3(.08,.055,.05),smoothstep(.45,.70,vn(vec3(p.x*700.,0.,u_*700.)+3.))),en_*.85); // encía junto a los dientes
  float kk_=smoothstep(.26,.9,k_);cc*=mix(.14,1.,kk_)*mix(.25,1.,fo_);gRug=mix(.9,.34,kk_);gSE=1.-kk_*fo_;gAlt=rg_*pl_*.00050*det;} // la pared que se estira y el fondo, en sombra
 cc*=mix(.06,1.,ab_);gRug=mix(.8,gRug,ab_);gSE=mix(1.,gSE,ab_);`; // cerrada: sin reflejo del cielo en la rendija
function creaPiel(THREE, tipo, o) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .72, metalness: 0, side: tipo === 'galgo' ? THREE.DoubleSide : THREE.FrontSide }); // galgo: donde la piel se pliega del reves (axila, ingle) se ve la cara de atras como un pliegue oscuro, no una rendija
  const U = { uRuidoA: { value: texRuido(THREE) }, uTipo: { value: o.tipo | 0 }, uSem: { value: o.sem }, uCol: { value: new THREE.Color(o.color) }, uResp: { value: 0 }, uPiel: { value: 0 }, uBlanco: { value: o.blanco || 0 }, uTono: { value: o.tono === undefined ? .5 : o.tono }, uVeta: { value: o.veta === undefined ? .5 : o.veta }, uCana: { value: o.cana || 0 }, uCria: { value: o.cria || 0 }, uOjo: { value: 0 }, uBoca: { value: 0 }, uFlx: { value: 0 }, uRet: { value: 0 }, uSinCol: { value: 0 }, uPelo: { value: 0 }, uFz: { value: new THREE.Vector4() }, uMus: { value: new THREE.Vector2() } }; m.userData.U = U;
  const liebre = tipo === 'liebre';
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec3 _p0;attribute vec4 _ra;attribute vec4 _rb;varying vec4 vA;varying vec4 vB;varying vec3 vR;varying vec3 vNR;uniform float uResp;uniform float uPiel;uniform float uSinCol;uniform float uFlx;uniform float uRet;uniform vec4 uFz;uniform vec2 uMus;varying float vMus;${liebre ? '' : DESW_GLSL}`)
      .replace('#include <begin_vertex>', `vMus=0.;vA=_ra;vB=_rb;vec3 p0=${liebre ? '_p0' : 'desW(_p0)'};vR=p0;vNR=normal;vec3 transformed=position;
if(_ra.a<.1){${liebre ? 'float k=smoothstep(-.02,.05,p0.z)*smoothstep(.16,.10,p0.z)*step(.08,p0.y);transformed+=normal*uResp*k*.003;vMus=0.;transformed.y+=uMus.y*.6*smoothstep(-.08,-.13,p0.z)*step(.10,p0.y);' : 'float k=smoothstep(-.12,.02,p0.z)*smoothstep(.17,.08,p0.z)*smoothstep(.34,.42,p0.y)*step(p0.y,.70);transformed+=normal*uResp*k*.006;float ks=smoothstep(.02,.16,p0.z)*smoothstep(.50,.36,p0.y)*step(.30,p0.y)+.6*smoothstep(-.12,-.22,p0.z)*smoothstep(.40,.48,p0.y)*smoothstep(.62,.55,p0.y)*smoothstep(.03,.07,abs(p0.x));transformed.y+=uPiel*ks;float mt=smoothstep(-.10,-.17,p0.z)*smoothstep(.36,.44,p0.y)*smoothstep(.64,.56,p0.y)*smoothstep(.025,.06,abs(p0.x)),mh=smoothstep(.04,.10,p0.z)*smoothstep(.30,.23,p0.z)*smoothstep(.38,.45,p0.y)*smoothstep(.65,.57,p0.y)*smoothstep(.03,.06,abs(p0.x));float fm=mt*(p0.x>0.?uFz.z:uFz.w)+mh*(p0.x>0.?uFz.x:uFz.y);vMus=min(fm,2.5);transformed+=normal*vMus*.0022;float kv=smoothstep(.53,.40,p0.y)*smoothstep(-.18,-.08,p0.z)*smoothstep(.14,.04,p0.z);transformed.y+=uFlx*kv*.05;transformed.x*=1.-.12*uFlx*kv;float kp=smoothstep(.09,.16,p0.z)*smoothstep(.35,.27,p0.z)*smoothstep(.56,.40,p0.y)*(1.-smoothstep(.08,.11,abs(p0.x)));transformed.y+=uRet*kp*.06;transformed.x*=1.-.10*uRet*kp;transformed.y+=uMus.y*mt+uMus.x*mh;'}}if(_ra.a>.4&&_ra.a<.6||_ra.a>.99)transformed.y+=uPiel*.9;if(uSinCol>.5&&(_ra.a>.4&&_ra.a<.6||_ra.a>.99))transformed=vec3(0.,.5,0.);`);
    if (!liebre) s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
if(_ra.a>.62&&_ra.a<.87&&_rb.r<.5&&_ra.g<.5&&dot(transformedNormal,-mvPosition.xyz)<0.){mvPosition.xyz*=1.+.10/max(length(mvPosition.xyz),.01);gl_Position=projectionMatrix*mvPosition;}`); // el saco de la boca visto por fuera (la pared de este lado) se empuja hacia atras por su rayo: no tapa la boca abierta y no hace falta discard
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
#define TAU_ 6.2831853
uniform highp sampler3D uRuidoA;varying float vMus;varying vec4 vA;varying vec4 vB;varying vec3 vR;varying vec3 vNR;uniform int uTipo;uniform float uSem;uniform vec3 uCol;uniform float uBlanco;uniform float uTono;uniform float uVeta;uniform float uCana;uniform float uCria;uniform float uOjo;uniform float uBoca;uniform float uPelo;uniform float uResp;float gOre;float gSE;float gLab;float gLz;float gCav;float gRug;float gAlt;float gMet;float gBr;${RUIDO}${liebre ? PELO_LIEBRE : PELO_GALGO}
#define SOL_PIEL ${liebre ? SOL_PIEL_L.toFixed(3) : SOL_PIEL_G.toFixed(3)}`)
      .replace('#include <color_fragment>', `
gOre=0.;gSE=0.;gCav=0.;gLab=0.;gLz=0.;vec3 p=vR;float det=clamp(1.6-length(fwidth(p))*${liebre ? '900.' : '420.'},0.,1.),bl;gRug=.72;gAlt=0.;gMet=0.;gBr=0.;float zo=vA.a;vec3 cc;
if(zo<.12){
  cc=pelo(p,vB,uTipo,uSem,bl);${liebre ? 'gOre=smoothstep(.283,.297,p.y);' : 'gOre=smoothstep(.047,.054,abs(p.x))*smoothstep(.825,.845,p.y)*step(.30,p.z)*step(p.z,.45);'}
  // hebras: el pelo va hacia atrás y hacia abajo
  vec3 e=vec3(p.x*620.,p.y*430.+p.z*170.,p.z*120.-p.y*90.);float he=vn(e)*.65+vn(e*2.3+5.)*.35;float pk_=1.-.75*uPelo;${liebre ? 'cc*=1.+(he-.5)*.42*det*pk_;' : ''}gAlt=(he-.5)*pk_*${liebre ? '.0011' : '.00042'}*det;
  ${liebre ? '' : `float su_=surcos(p,vNR)*(1.-uCria)*(.75+.35*min(vMus,1.5));cc*=1.-.20*su_;gAlt-=.0026*su_;float cos_=smoothstep(-.13,-.03,p.z)*smoothstep(.16,.08,p.z)*smoothstep(.36,.45,p.y)*smoothstep(.64,.56,p.y)*(1.-uCria)*(1.-.4*uCana)*(.55+.55*clamp(uResp*.6+.4,0.,1.4))*(1.+.6*smoothstep(.05,-.08,p.z)),sc_=sin((p.z+p.y*.42)*TAU_/.029);sc_=sc_*abs(sc_);gAlt+=.0008*cos_*sc_;cc*=1.+.04*cos_*sc_;float vk_=(smoothstep(.31,.24,p.y)*step(.05,p.y)+step(.76,p.y)*smoothstep(.40,.43,p.z)*smoothstep(.56,.51,p.z)*smoothstep(.012,.025,abs(p.x)))*det*(1.-uCria);if(vk_>.01){vec3 vq_=p.y<.4?vec3(p.x*55.,p.y*7.,p.z*55.):vec3(p.x*30.,(p.y-p.z*.3)*90.,p.z*30.);float vr_=abs(vn(vq_+uSem*5.)-.5),vm_=smoothstep(.50,.68,vn(p*9.+uSem*9.+2.)),ve_=smoothstep(.07,.0,vr_)*vm_*vk_*det;ve_*=ve_*(3.-2.*ve_);gAlt+=.00012*ve_;cc*=1.-.07*ve_;}`}
  ${liebre ? '' : '{vec3 d_=p-vec3(0.,.842,.385);float u_=dot(d_,vec3(0.,-.300,.954)),v_=dot(d_,vec3(0.,.954,.300)),ra_=u_<.110?mix(-.0259,-.0256,(u_-.100)/.010):u_<.128?mix(-.0256,-.0251,(u_-.110)/.018):u_<.15?mix(-.0251,-.0218,(u_-.128)/.022):u_<.2?mix(-.0218,-.0166,(u_-.15)/.05):mix(-.0166,-.0108,(u_-.2)/.062);gCav=smoothstep(.0011,.0003,abs(v_-ra_))*smoothstep(.100,.112,u_)*step(abs(p.x),.05)*(1.-smoothstep(.02,.16,uBoca));float dl_=abs(v_-ra_);gLz=smoothstep(.0080,.0055,dl_)*smoothstep(.090,.098,u_)*step(u_,.268)*step(abs(p.x),.05);gLab=smoothstep(.0030,.0017,dl_+.0006*(vn(p*900.)-.5))*smoothstep(.097,.106,u_);}'}float ne=vA.g,ro=vA.b${liebre ? '' : '*(1.-step(.845,p.y)*step(p.z,.44))'};${liebre ? '' : 'ne=mix(ne,gLab,gLz);'}cc=mix(cc,mix(vec3(.30,.125,.095),vec3(.42,.20,.16),bl),ro*.75);cc=mix(cc,vec3(dot(cc,vec3(.30,.45,.25))),smoothstep(.30,.75,ne)*.6);cc=mix(cc,vec3(.0085,.0075,.0075),ne);${liebre ? '' : 'gSE=smoothstep(.3,.8,ne)*step(p.z,.585)*.75;'}gRug=mix(.70,${liebre ? '.34' : 'p.z>.585?.40:.66'},smoothstep(.6,1.,ne));${liebre ? '' : 'gSE=max(gSE,gLz*(1.-smoothstep(.02,.16,uBoca))*.95);'}cc=mix(cc,cc*.22,gCav);gSE=max(gSE,gCav);${liebre ? '' : '{vec3 d_=p-vec3(0.,.842,.385);float u_=dot(d_,vec3(0.,-.300,.954)),v_=dot(d_,vec3(0.,.954,.300)),a_=u_-.0944,b_=u_-.0964,vs_=.0176-(a_<0.?68.6:73.5)*a_*a_,vi_=.0077+(b_<0.?57.3:64.5)*b_*b_,dv_=min(vs_-v_,v_-vi_);float pa_=smoothstep(-.0017,-.0008,dv_)*smoothstep(.0858,.0868,u_)*smoothstep(.1042,.1032,u_)*smoothstep(.0,.0010,vs_-vi_)*smoothstep(.017,.022,abs(p.x));float pp_=smoothstep(-.0055,-.0022,dv_)*smoothstep(.0845,.0870,u_)*smoothstep(.1055,.1030,u_)*smoothstep(.017,.022,abs(p.x));cc*=1.-.28*pp_*(1.-pa_);cc=mix(cc,vec3(.010,.008,.007),pa_*.93);gSE=max(gSE,pa_*.5);ne=max(ne,pa_);}'}if(ne>.8)gAlt+=(vn(p*900.)-.5)*.0004*det;${liebre ? '' : `if(ne>.8&&p.z>.585){vec3 d_=p-vec3(0.,.842,.385);float u_=dot(d_,vec3(0.,-.300,.954)),v_=dot(d_,vec3(0.,.954,.300)),ax_=abs(p.x);float bo_=smoothstep(.30,.75,vn(p*1700.)),ad_=(1.-bo_)*det;vec2 q_=vec2((ax_-.0066)/.0029,(v_-.0060)/.0020);float os_=smoothstep(1.15,.80,length(q_))*smoothstep(.2470,.2505,u_);vec3 a_=vec3(ax_,v_,u_)-vec3(.0087,.0049,.2522),b_=vec3(.0042,-.0050,-.0080);float h_=clamp(dot(a_,b_)/dot(b_,b_),0.,1.),sl_=smoothstep(.0010,.0004,length(a_-b_*h_))*(1.-.6*h_);float fi_=smoothstep(.0010,.0003,ax_)*smoothstep(.0050,.0025,v_)*smoothstep(.2465,.2505,u_),hu_=max(max(os_,sl_),fi_*.85);gRug=mix(.22+.12*vn(p*260.),.85,max(hu_,ad_*.55));gSE=hu_;gAlt+=(bo_*.00010-os_*.0008-sl_*.0004-fi_*.0003)*det;cc=mix(cc*(1.-.45*ad_),vec3(.0012),hu_);}`}
  if(ro>.75&&vB.a<.01&&p.z>.45){float ab_=smoothstep(.02,.16,uBoca);cc=mix(vec3(.016,.010,.009),vec3(.20,.045,.040),ab_);gRug=mix(.85,.25,ab_);gBr=0.;gSE=1.-ab_*.8;}
  gBr=(1.-${liebre ? '.5' : '.7'}*uPelo)*(1.-ne)*${liebre ? '.55' : '.12'};cc*=mix(.42,1.,pow(vA.r,1.+vMus*.8));cc*=SOL_PIEL; // el sol del campo es unas cuatro veces una luz de estudio (juego)
}else if(zo<.37){ // ojo
  float k=vB.r;float ir=smoothstep(${liebre ? '.55,.60' : '.72,.76'},k),pu=smoothstep(${liebre ? '.80,.84' : '.885,.905'},k);cc=mix(vec3(.030,.018,.014),${liebre ? 'vec3(.115,.048,.012)' : 'mix(vec3(.15,.068,.022),vec3(.060,.028,.012),fract(uSem*4.7))*(.70+.55*smoothstep(.76,.9,k))'}*(.6+.8*vn(p*1500.)),ir);cc=mix(cc,vec3(.002),pu);gRug=.06;${liebre ? 'if(p.y>mix(.93,.835,uOjo)+(p.z-.47)*(-.31)){cc=vec3(.030,.020,.016);gRug=.6;}' : '{vec3 d_=p-vec3(0.,.842,.385);float u_=dot(d_,vec3(0.,-.300,.954)),v_=dot(d_,vec3(0.,.954,.300)),cu_=(u_-.095)*(u_-.095);float sup=mix(.0174-70.*cu_,.0050,uOjo),inf=.0085+60.*cu_;float lid=max(smoothstep(sup-.0006,sup+.0006,v_),smoothstep(inf+.0006,inf-.0006,v_));cc=mix(cc,vec3(.026,.017,.014),lid);gRug=mix(gRug,.62,lid);}'}
}else if(zo<.62){ // collar ancho de cuero, con ribete
  float r=vn(p*420.);cc=uCol*(.62+.18*r);gRug=.52;gAlt=(r-.5)*.00022*det;cc*=mix(.6,1.,vA.r);
}else if(zo<.87){${liebre ? 'cc=vec3(.46,.130,.120)*(.8+.4*vn(p*700.))*(.3+.7*vA.r);gRug=.28;' : BOCA_GLSL}}
else if(zo<.96){cc=mix(vec3(.66,.58,.44),vec3(.86,.83,.76),smoothstep(.1,.7,vB.r))*(.9+.1*vn(p*2000.))*${liebre ? '1.' : 'mix(.03,1.,smoothstep(.05,.16,uBoca))'};gRug=.32;${liebre ? '' : 'gSE=1.-smoothstep(.05,.16,uBoca);'}} // dientes (con la boca cerrada quedan en sombra)
else if(zo<.985){cc=vec3(.014,.012,.011)*(.8+.5*vn(vec3(p.x*3000.,p.y*400.,p.z*3000.)))+vec3(.03,.026,.022)*vB.g;gRug=.30+.25*vB.g;} // unas (vB.g: punta gastada) y bigotes
else{cc=vec3(.55,.53,.48);gRug=.28;gMet=1.;}
diffuseColor.rgb=cc;`)
      .replace('#include <lights_fragment_end>', `
reflectedLight.indirectSpecular*=1.-gSE;reflectedLight.directDiffuse*=1.-gCav*.9;reflectedLight.indirectDiffuse*=1.-gCav*.7;reflectedLight.directSpecular*=1.-gSE;
#if NUM_DIR_LIGHTS>0
{vec3 L_=directLight.direction,V_=normalize(vViewPosition);
 if(gOre>.01){float at=saturate(dot(-L_,normal)*.9+.15)*(.35+.65*pow(saturate(dot(-L_,V_)),2.));reflectedLight.directDiffuse+=directLight.color*gOre*at*vec3(.018,.0052,.003)*(.35+diffuseColor.rgb*1.6);} // oreja fina: la luz la atraviesa
 ${liebre ? '' : 'if(vA.a<.12&&vA.g<.5){vec3 H_=normalize(L_+V_);float sa=pow(saturate(dot(normal,H_)),20.);reflectedLight.directSpecular+=directLight.color*saturate(dot(normal,L_))*sa*.017*(.45+1.1*gHe);}'}
 if(vA.a>.12&&vA.a<.37){reflectedLight.indirectSpecular*=1.1;reflectedLight.directSpecular+=directLight.color*pow(saturate(dot(reflect(-V_,normal),L_)),220.)*.9;vec3 R_=reflect(-V_,normal);float ci=smoothstep(.0,.55,(inverseTransformDirection(R_,viewMatrix)).y);reflectedLight.indirectSpecular+=vec3(.05,.065,.085)*ci*(.25+.75*pow(1.-saturate(dot(normal,V_)),2.));}
}
#endif
#include <lights_fragment_end>`)
      .replace('#include <clipping_planes_fragment>', liebre ? '#include <clipping_planes_fragment>' : '#include <clipping_planes_fragment>\nif(!gl_FrontFacing){gl_FragColor=vec4(.005,.0035,.003,1.);return;} // cara de atras de un pliegue: oscura y sin luz (sin discard, que apagaria la prueba de profundidad temprana)')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRug;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gMet;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);vec3 r1=cross(sy,normal),r2=cross(normal,sx);float dt_=dot(sx,r1)*faceDirection;vec3 gr=sign(dt_)*(dFdx(gAlt)*r1+dFdy(gAlt)*r2);normal=normalize(abs(dt_)*normal-gr);
float fr=1.-saturate(dot(normal,normalize(vViewPosition)));${liebre ? '' : 'if(vA.a<.12){float pl_=smoothstep(.05,-.30,dot(normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition))),normal));diffuseColor.rgb*=1.-.8*pl_;gBr*=1.-pl_;gSE=max(gSE,pl_);}'}diffuseColor.rgb*=1.+gBr*fr*fr*fr*1.6;diffuseColor.rgb+=gBr*.035*fr*fr*fr;} // pliegue del reves (cara contra normal): hueco en sombra`);
  };
  m.customProgramCacheKey = () => 'piel_' + tipo; return m;
}
// ===================== EDAD, SEXO Y GENES =====================
// edad: 0 = cachorro de 8 semanas · 0,15 = 4 meses · 0,35 = joven de 8 meses · 0,5 = adulto · 0,8 = empieza a encanecer · 1 = veterano
const EDADES = [0, .15, .35, .5, 1];
const CRECE = { cabW: [.60, .76, .93, 1, 1.02], cabL: [.62, .78, .93, 1, 1], hoc: [.74, .85, .97, 1, 1], domo: [.12, .04, 0, 0, 0], ojo: [1.0, .97, .95, .93, .91], cueL: [.42, .55, .90, 1, 1], cueW: [.47, .62, .84, 1, 1.04], troL: [.385, .57, .90, 1, 1], troW: [.455, .60, .83, 1, 1.04], barr: [.85, .45, 0, 0, .24], patL: [.42, .60, .97, 1, .99], patW: [.56, .70, .88, 1, .97], pieW: [.64, .76, .94, 1, 1], orS: [.60, .84, 1.05, 1, 1], colL: [.36, .56, .95, 1, 1] };
const crece = (k, e) => { const T = CRECE[k]; let i = 0; while (i < 3 && e > EDADES[i + 1]) i++; const t = lim((e - EDADES[i]) / (EDADES[i + 1] - EDADES[i]), 0, 1); return mezcla(T[i], T[i + 1], t * t * (3 - 2 * t) * .4 + t * .6); };
const VIENTRE = [[-.36, .545], [-.28, .542], [-.21, .553], [-.14, .566], [-.07, .548], [0, .506], [.06, .458], [.12, .418], [.18, .402], [.30, .46]];
const enTabla = (T, x) => { if (x <= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (x <= T[i][0]) return mezcla(T[i - 1][1], T[i][1], (x - T[i - 1][0]) / (T[i][0] - T[i - 1][0])); return T[T.length - 1][1]; };
const MANO = new Set(['escI', 'humI', 'radI', 'carI', 'dedI', 'escD', 'humD', 'radD', 'carD', 'dedD']), TRONCO = new Set(['cuerpo', 'lum1', 'pelvis', 'tor1', 'tor2']), CABEZA = new Set(['cabeza', 'mandibula', 'lengua1', 'lengua2', 'lengua3', 'oreja1I', 'oreja2I', 'oreja1D', 'oreja2D']);

const GEOS = new Map();
// Reposo (esqueleto + malla) de un galgo con esa edad, en medidas «normalizadas» a la cruz del adulto, y k = tamaño real
function reposoEdad(r, edad, hembra, ind) { // ind: rasgos propios de cada perro, -1..1 [cabeza, hocico, pecho, hondura, cuello, pata, hueso, oreja]
  ind = ind || [0, 0, 0, 0, 0, 0, 0, 0];
  edad = Math.round(lim(edad, 0, 1) * 100) / 100; const clave = edad + (hembra ? 'h' : 'm') + (r.geo ? '' : 'x') + ind.map(x => x.toFixed(2)).join(); if (GEOS.has(clave) && GEOS.get(clave).base === r) return GEOS.get(clave);
  const c = {}; for (const n in CRECE) c[n] = crece(n, edad); if (hembra) { const h = suave(.1, .5, edad); c.cabW *= 1 - .05 * h; c.troW *= 1 - .03 * h; c.cueW *= 1 - .05 * h; c.patW *= 1 - .04 * h; }
  { const q = .35 + .65 * suave(.1, .45, edad), [a, b, d, e_, f, g_, h, o] = ind.map(x => x * q); c.cabW *= 1 + .065 * a; c.cabL *= 1 + .035 * b; c.hoc *= 1 + .06 * b; c.troW *= 1 + .045 * d; c.cueL *= 1 + .07 * f; c.cueW *= 1 + .05 * d; c.patL *= 1 + .025 * g_; c.troL *= 1 - .02 * g_; c.patW *= 1 + .06 * h; c.pieW *= 1 + .04 * h; c.orS *= 1 + .12 * o; c.pecho = 1 + .07 * e_; }
  const J0 = {}; for (const n in r.J) J0[n] = new T3.Vector3(...r.J[n]); const HO = J0.cabeza, HA = new T3.Vector3(0, -.30, .954).normalize(), HV = new T3.Vector3(0, HA.z, -HA.y), v = new T3.Vector3();
  // deformación previa: hocico corto y cráneo abombado, barriga
  const previa = (p, wt, wc, o, wf = 0) => { // wf: peso de la pata delantera; los codos van algo más abiertos, junto a la pared del pecho
    if (wf > .01) { o.copy(p); o.x += Math.sign(p.x) * .02 * wf * suave(.08, .2, c.troW + .2); p = o.clone(); } o.copy(p); if (wc > .01) { v.copy(p).sub(HO); let u = v.dot(HA), a = v.dot(HV); const u2 = u > .088 ? .088 + (u - .088) * c.hoc : u, a2 = a + (a > 0 ? a * c.domo * 1.5 * suave(-.03, .02, u) * suave(.13, .06, u) : 0), an = 1 + (1 - c.hoc) * .35 * suave(.09, .20, u); v.x = p.x * an; v.y = 0; v.z = 0; v.addScaledVector(HA, u2).addScaledVector(HV, a2 * mezcla(1, an, suave(.09, .2, u))).add(HO); o.lerp(v, wc); }
    const pd = desW(p); // zonas en coordenadas de diseño (ver piel.js)
    if (wt > .01 && c.barr > 0) { const b = enTabla(VIENTRE, pd.z), q = lim((.655 - pd.y) / Math.max(.655 - b, .05), 0, 1.05), z = suave(-.30, -.14, pd.z) * suave(.17, .08, pd.z), baja = Math.max(0, b - .405) + .022; wt = wt * wt * (3 - 2 * wt); o.y -= wt * z * q * q * baja * c.barr; o.x *= 1 + wt * z * suave(.1, .6, q) * .42 * c.barr; }
    if (wt > .01 && pd.y < .60) o.y -= wt * (c.pecho - 1) * (.60 - pd.y) * suave(-.08, .08, pd.z);
    // pecho de galgo: quilla honda y estrecha (no de tonel) y el esternón menos saliente por delante
    if (wt > .01) { const w3 = wt * wt * (3 - 2 * wt), zq = suave(-.20, -.06, pd.z) * suave(.40, .30, pd.z), hq = suave(.60, .36, pd.y); o.x *= 1 - .22 * w3 * zq * hq * (1 - .5 * c.barr); o.z -= .011 * w3 * suave(.22, .31, pd.z) * suave(.58, .42, pd.y); }
    return o; };
  const cero = new T3.Vector3(), J1 = {}; for (const n in J0) J1[n] = previa(J0[n], 0, CABEZA.has(n) ? 1 : 0, new T3.Vector3(), MANO.has(n) ? 1 : 0);
  const hijoDe = { esc: 'hum', hum: 'rad', rad: 'car', car: 'ded', fem: 'tib', tib: 'met', met: 'dedp' }, S = {}, seg = {};
  const matriz = (u, sl, sw) => { const d = sl - sw; return new T3.Matrix3().set(sw + d * u.x * u.x, d * u.x * u.y, d * u.x * u.z, d * u.y * u.x, sw + d * u.y * u.y, d * u.y * u.z, d * u.z * u.x, d * u.z * u.y, sw + d * u.z * u.z); };
  const arma = tr => { for (const n of r.orden) {
    const L = n.slice(-1), b = n.replace(/[ID]$/, ''); let u, sl, sw; if (TRONCO.has(n)) { u = _Zz; sl = c.troL; sw = c.troW; } else if (/^cue/.test(n)) { u = v.copy(J0.cabeza).sub(J0.cue1).normalize(); sl = c.cueL; sw = c.cueW; } else if (/^oreja/.test(n)) { u = _Zz; sl = sw = c.orS; } else if (CABEZA.has(n)) { u = HA; sl = c.cabL; sw = c.cabW; } else if (/^cola/.test(n)) { const i = +n[4], s = i < 7 ? J0['cola' + (i + 1)] : new T3.Vector3(...r.ex.cola); u = v.copy(s).sub(J0[n]).normalize(); sl = c.colL; sw = (c.patW + c.colL) * .5; }
    else if (b === 'ded' || b === 'dedp') { u = _Zz; sl = sw = c.pieW; } else { u = v.copy(J0[hijoDe[b] + L]).sub(J0[n]).normalize(); if (b === 'esc') { sl = mezcla(c.troW, c.patL, .35); sw = c.troW; } else { sl = c.patL * (/^(fem|tib|met)$/.test(b) ? tr : 1); sw = b === 'fem' || b === 'hum' ? mezcla(c.patW, c.troW, .55) : c.patW; } } S[n] = matriz(u, sl, sw); }
    const J = {}; for (const n of r.orden) { const pa = r.padre[n]; J[n] = pa ? J1[n].clone().sub(J1[pa]).applyMatrix3(S[pa]).add(J[pa]) : J1[n].clone(); } return J; };
  // la pata trasera se ajusta para que manos y pies pisen a la misma altura
  let a = .6, b = 1.6, J; for (let i = 0; i < 26; i++) { const m = (a + b) / 2; J = arma(m); if ((J.dedpI.y - J0.dedpI.y * c.pieW) > (J.dedI.y - J0.dedI.y * c.pieW)) a = m; else b = m; }
  const suelo = J.dedI.y - J0.dedI.y * c.pieW, cruz = J.escI.y - suelo + .035 * c.troW, k = cruz / (J0.escI.y + .035), z0 = J.cuerpo.z - J0.cuerpo.z * k, R = { base: r, orden: r.orden, padre: r.padre, J: {}, ex: {}, dedo: r.dedo * c.pieW / k, escala: 1, k, edad, c };
  const pon = p => { p.y -= suelo; p.z -= z0; return p.multiplyScalar(1 / k); }; for (const n in J) { const p = pon(J[n]); R.J[n] = [p.x, p.y, p.z]; }
  const de = (p, n, wc) => { const q = previa(new T3.Vector3(...p), 0, wc, new T3.Vector3()).sub(J1[n]).applyMatrix3(S[n]).multiplyScalar(1 / k); return [q.x + R.J[n][0], q.y + R.J[n][1], q.z + R.J[n][2]]; }; R.ex = { ...r.ex, anilla: de(r.ex.anilla, 'cue2', 0), boca: de(r.ex.boca, 'cabeza', 1), nariz: de(r.ex.nariz, 'cabeza', 1), cola: de(r.ex.cola, 'cola7', 0), oreja: de(r.ex.oreja, 'oreja2I', 0) };
  R.pecho = R.J.tor2[1] - (J0.tor2.y - .402) * c.troW / k; R.gordo = c.troW / k; R.zanca = c.patL / k; // altura del esternón y grosor relativo del tronco
  if (r.geo) {
    const g0 = r.geo, P = g0.attributes.position, N = g0.attributes.normal, I = g0.attributes.skinIndex, W = g0.attributes.skinWeight, A = g0.attributes._ra, n = P.count, p2 = new Float32Array(n * 3), n2 = new Float32Array(n * 3), p = new T3.Vector3(), q = new T3.Vector3(), t = new T3.Vector3(), s = new T3.Vector3(), nn = new T3.Vector3(), nm = r.orden, inv = nm.map(x => S[x].clone().invert()), tro = nm.map(x => TRONCO.has(x) ? 1 : 0), cab = nm.map(x => CABEZA.has(x) ? 1 : 0), man = nm.map(x => MANO.has(x) ? 1 : 0), wF = new Float32Array(P.count), Jn = nm.map(x => J1[x]), Jf = nm.map(x => new T3.Vector3(...R.J[x])), ojos = [new T3.Vector3(), new T3.Vector3()], cu = [0, 0];
    for (let i = 0; i < n; i++) if (Math.abs(A.getW(i) - .25) < .1) { const l = P.getX(i) > 0 ? 0 : 1; ojos[l].x += P.getX(i); ojos[l].y += P.getY(i); ojos[l].z += P.getZ(i); cu[l]++; } ojos.forEach((o, l) => o.multiplyScalar(1 / Math.max(cu[l], 1)));
    const D = new Float32Array(n * 3), wT = new Float32Array(n), wC = new Float32Array(n), Pe = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p.set(P.getX(i), P.getY(i), P.getZ(i)); for (let j = 0; j < 4; j++) { const w = W.getComponent(i, j), b_ = I.getComponent(i, j); wT[i] += w * tro[b_]; wC[i] += w * cab[b_]; wF[i] += w * man[b_]; } const ti = A.getW(i); if (Math.abs(ti - .25) < .1) { const o = ojos[p.x > 0 ? 0 : 1]; p.sub(o).multiplyScalar(c.ojo).add(o); } Pe[i * 3] = p.x; Pe[i * 3 + 1] = p.y; Pe[i * 3 + 2] = p.z; previa(p, wT[i], wC[i], q, wF[i]); D[i * 3] = q.x - p.x; D[i * 3 + 1] = q.y - p.y; D[i * 3 + 2] = q.z - p.z; }
    if (c.barr > .02) { const ix = g0.index.array, a = new Float32Array(n * 3), k_ = new Uint8Array(n); for (let it = 0; it < 14; it++) { a.fill(0); k_.fill(0); for (let t = 0; t < ix.length; t += 3) for (let e = 0; e < 3; e++) { const u = ix[t + e], w = ix[t + (e + 1) % 3]; k_[u]++; k_[w]++; for (let z = 0; z < 3; z++) { a[u * 3 + z] += D[w * 3 + z]; a[w * 3 + z] += D[u * 3 + z]; } } for (let i = 0; i < n; i++) if (wC[i] < .02 && A.getW(i) < .06 && k_[i]) for (let z = 0; z < 3; z++) D[i * 3 + z] = D[i * 3 + z] * .35 + a[i * 3 + z] / k_[i] * .65; } }
    for (let i = 0; i < n; i++) {
      p.set(P.getX(i), P.getY(i), P.getZ(i)); nn.set(N.getX(i), N.getY(i), N.getZ(i)); q.set(Pe[i * 3] + D[i * 3], Pe[i * 3 + 1] + D[i * 3 + 1], Pe[i * 3 + 2] + D[i * 3 + 2]); s.set(0, 0, 0); v.set(0, 0, 0); for (let j = 0; j < 4; j++) { const w = W.getComponent(i, j); if (!w) continue; const b_ = I.getComponent(i, j), nb = nm[b_]; t.copy(q).sub(Jn[b_]).applyMatrix3(S[nb]).multiplyScalar(1 / k).add(Jf[b_]); s.addScaledVector(t, w); t.copy(nn).applyMatrix3(inv[b_]); v.addScaledVector(t, w); }
      v.normalize(); p2[i * 3] = s.x; p2[i * 3 + 1] = s.y; p2[i * 3 + 2] = s.z; n2[i * 3] = v.x; n2[i * 3 + 1] = v.y; n2[i * 3 + 2] = v.z;
    }
    const g = new T3.BufferGeometry(); for (const x in g0.attributes) g.setAttribute(x, g0.attributes[x]); g.setAttribute('_p0', P); g.setAttribute('position', new T3.BufferAttribute(p2, 3)); g.setAttribute('normal', new T3.BufferAttribute(n2, 3)); g.setIndex(g0.index);
    { // la barriga y la quilla cambian la forma de verdad: normales nuevas, mezcladas con las esculpidas
      const h = new T3.BufferGeometry(); h.setAttribute('position', g.attributes.position); h.setIndex(g0.index); h.computeVertexNormals(); const M = h.attributes.normal.array; for (let i = 0; i < n; i++) { let wt = 0; for (let j = 0; j < 4; j++) wt += W.getComponent(i, j) * tro[I.getComponent(i, j)]; if (A.getW(i) > .1) wt = 0; wt = wt > .97 ? 1 : wt * wt * wt; nn.set(mezcla(n2[i * 3], M[i * 3], wt), mezcla(n2[i * 3 + 1], M[i * 3 + 1], wt), mezcla(n2[i * 3 + 2], M[i * 3 + 2], wt)).normalize(); n2[i * 3] = nn.x; n2[i * 3 + 1] = nn.y; n2[i * 3 + 2] = nn.z; } }
    R.geo = g; R.inv = nm.map((x, i) => new T3.Matrix4().makeTranslation(-Jf[i].x, -Jf[i].y, -Jf[i].z));
  }
  if (GEOS.size > 60) { const f = GEOS.keys().next().value; GEOS.delete(f); } GEOS.set(clave, R); return R;
}

// ---- genes del pelaje. k: 'N' negro (manda) > 'b' barcino > 'y' deja ver el canela · s: 'S' color entero > 'p' manchas (dos copias = berrendo)
// tono, veta, blanco y talla: 0..1, se heredan promediando con algo de azar. semilla: el dibujo propio de cada perro
const GEN0 = { k: ['y', 'y'], s: ['S', 'S'], tono: .5, veta: .5, blanco: .3, talla: .5, semilla: 1 }, ORDEN_K = { N: 0, b: 1, y: 2 };
function genesDe(pelaje, semilla = 1) { // genes de fábrica para cada pelaje clásico
  const z = mulberry((semilla * 2654435 + 11) | 0), o = (a, b, p = .4) => z() < p ? b : a, g = { tono: z(), veta: .25 + z() * .6, talla: z(), semilla }; const s2 = [z() < .45 ? 'p' : 'S', 'S'];
  if (pelaje === 'negro') return { ...g, k: ['N', o('b', 'y')], s: s2, blanco: z() * .45 }; if (pelaje === 'canela') return { ...g, k: ['y', 'y'], s: s2, blanco: z() * .5 }; if (pelaje === 'blanco') return { ...g, k: [o('b', 'y'), 'y'], s: ['p', 'p'], blanco: .93 + z() * .07 };
  if (pelaje === 'berrendo') { const q = z(); return { ...g, k: q < .34 ? ['b', 'y'] : q < .67 ? ['N', 'y'] : ['y', 'y'], s: ['p', 'p'], blanco: .28 + z() * .4 }; } return { ...g, k: ['b', o('y', 'b', .3)], s: s2, blanco: z() * .5 };
}
// admite también los genes de criadero.js (k: N, B, c · s: S, s; una copia de 's' = berrendo, dos = blanco): lo que falta sale de la semilla
function deCriadero(g, semilla) { if (!g || !g.k || !([].concat(g.k).some(x => x === 'B' || x === 'c') || [].concat(g.s || []).includes('s'))) return g; const z = mulberry((semilla * 9176263 + 29) | 0), n = [].concat(g.s || []).filter(x => x === 's').length, q = { tono: z(), veta: .25 + z() * .6, talla: z() }, b = z(); return { ...q, ...g, k: [].concat(g.k).map(x => x === 'B' ? 'b' : x === 'c' ? 'y' : x), s: n ? ['p', 'p'] : ['S', 'S'], blanco: n === 2 ? .93 + b * .07 : n === 1 ? .28 + b * .4 : b * .5, semilla }; }
function normaGenes(g, semilla) { g = deCriadero(g, semilla || (g && g.semilla) || 1); const o = { ...GEN0, ...(g || {}) }; o.k = [].concat(o.k); o.s = [].concat(o.s); for (const c of ['tono', 'veta', 'blanco', 'talla']) o[c] = lim(+o[c] || 0, 0, 1); if (o.k.length < 2) o.k[1] = o.k[0]; if (o.s.length < 2) o.s[1] = o.s[0]; return o; }
// lo que se ve: { nombre, base: 'barcino'|'negro'|'canela', blanco 0..1 }
function pelajeDe(g, semilla) { g = normaGenes(g, semilla); const kk = [...g.k].sort((a, b) => ORDEN_K[a] - ORDEN_K[b])[0], base = kk === 'N' ? 'negro' : kk === 'b' ? 'barcino' : 'canela', p = g.s.filter(x => x === 'p').length, blanco = p === 2 ? .45 + g.blanco * .55 : p === 1 ? g.blanco * .30 : g.blanco * .10; return { base, blanco, nombre: blanco > .93 ? 'blanco' : blanco > .40 ? 'berrendo en ' + base : base, tipo: blanco > .93 ? 'blanco' : blanco > .40 ? 'berrendo' : base }; }
function cruzaGenes(pa, ma, semilla = 1) { pa = normaGenes(pa); ma = normaGenes(ma); const z = mulberry((semilla * 7368787 + 3) | 0), u = a => a[z() < .5 ? 0 : 1], m = (c, d) => lim((pa[c] + ma[c]) / 2 + (z() + z() - 1) * d, 0, 1); return { k: [u(pa.k), u(ma.k)], s: [u(pa.s), u(ma.s)], tono: m('tono', .3), veta: m('veta', .3), blanco: m('blanco', .35), talla: m('talla', .25), semilla: 1 + Math.floor(z() * 99999) }; }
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
    let firme = 0; if (H) { let w = 0; for (let i = -5; i <= 5; i++) { const u = Math.cos(i / 5.5 * Math.PI / 2) ** 4, q = i * .22; firme += u * suelo(q * sy * 0, q); w += u; } firme /= w; } firme = seg(S, 'firme', firme + p.y / k, dt, 14) - p.y / k; if (Math.abs(firme) > .35) { firme = 0; S.firme = p.y / k; } this.t += dt; let acc = est.accion || 'idle'; if (acc !== this.acc) { this.acc = acc; this.tAcc = 0; } this.tAcc += dt; const v = seg(S, 'v', this.sin > 0 || Math.abs(vm - ve) > .6 * ve ? ve : vm, dt, 10), anda = v > .12, corre = suave(2.2, 3.4, v), am = seg(S, 'am', anda ? 1 : 0, dt, 7), t = this.t;
    const f = .62 + .34 * v * (1 - .25 * corre), ap = mezcla(.62, .36, corre); if (anda) this.fase = frac(this.fase + f * dt); const montado = seg(S, 'mon', acc === 'montado' ? 1 : 0, dt, 14), F = this.fase, agacha = seg(S, 'ag', acc === 'agachado' ? 1 : 0, dt, 5), ten = seg(S, 'ten', lim(est.tension || 0, 0, 1), dt, 9), fat = lim(est.fatiga || 0, 0, 1), paso2 = Math.cos(TAU * 2 * (F - .30));
    // tronco
    const lado = Math.sin(TAU * (F + .04)) * .022 * am + Math.sin(t * .4) * .012 * (1 - am), baja = seg(S, 'baja', 0, dt, 5) || 0; c.p.cadera.copy(c.J.cadera); c.p.cadera.x = lado; c.p.cadera.y += firme - .022 + am * (.016 * paso2 - .012 - .035 * corre) - agacha * .36; c.p.cadera.z += -.02 * agacha - ten * .05 + .03 * corre;
    c.sigue('cadera', .04 + .10 * corre + .32 * agacha - ten * .07, -.10 * am * Math.cos(TAU * F), .035 * am * Math.sin(TAU * F)); const re = Math.sin(t * (1.5 + 2 * fat)) * .012; c.sigue('esp1', .02 + .10 * agacha + re * .5, .08 * am * Math.cos(TAU * F), 0); c.sigue('esp2', .02 + .06 * corre + .08 * agacha - re, .10 * am * Math.cos(TAU * F), -.02 * am * Math.sin(TAU * F));
    const mira = seg(S, 'mira', est.mira !== undefined ? lim(est.mira, -1.1, 1.1) : Math.sin(t * .31 + this.sem) * .25 * (1 - am * .6), dt, 3), pris = seg(S, 'pris', acc === 'prismaticos' ? 1 : 0, dt, 6); c.sigue('cuello', -.05 - .22 * agacha, mira * .4, 0); c.sigue('cabeza', .02 - .15 * agacha + (acc === 'atraillado' ? .06 : 0), mira * .6, 0);
    // piernas: pies anclados al suelo
    let alto = 0; for (const q of this.pies) if (!q.apoyo) alto++;
    for (const q of this.pies) {
      const nx = q.x + (agacha ? q.s * .03 * agacha : 0), nz = q.z + (q.s > 0 ? .16 : -.10) * agacha, fi = frac(F + (q.s > 0 ? 0 : .5)), Ta = ap / f, md = v * Ta * .5 / k; if (this.ini) { q.pos.set(nx, q.y + suelo(nx, nz), nz); aW(q.pos, q.ancla); q.apoyo = true; }
      const planta = () => { q.apoyo = true; q.t = 0; q.fi0 = undefined; q.pos.y = q.y + suelo(q.pos.x, q.pos.z); aW(q.pos, q.ancla); }; let cb = 0; if (montado > .5) { q.apoyo = false; q.fi0 = undefined; q.t = 0; const bo = Math.sin(t * 9) * .004; q.pos.set(q.s * .285, .50 + bo, .13); q.s0.copy(q.pos); q.cab += (-.12 - q.cab) * (1 - Math.exp(-dt * 10)); c.pierna(q.L, q.pos, q.s * .35, q.cab); continue; }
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
      if (montado > .01) { w.lerp(_n.set(s * .075, 1.10 + Math.sin(t * 4 + s) * .006, .36), montado); fd.lerp(_n.set(-s * .35, -.1, 1), montado); pl.lerp(_n.set(-s, -.35, 0), montado); po.lerp(_n.set(s * .5, -1, -.4), montado); ci = mezcla(ci, .95, montado); }
      if (pris > .01) { w.lerp(_n.set(s * .085, 1.565, .245), pris); fd.lerp(_n.set(-s * .35, .75, .25), pris); pl.lerp(_n.set(-s, -.1, -.35), pris); po.lerp(_n.set(s * .7, -1, .1), pris); ci = mezcla(ci, .55, pris); }
      w.y += firme + (c.p.cadera.y - c.J.cadera.y - firme) * .8; c.mano[L].cierra = seg(S, 'ci' + L, ci, dt, 16); const W = seg3(S, 'w' + L, w, dt, 15), FF = seg3(S, 'f' + L, fd, dt, 14), PP = seg3(S, 'p' + L, pl, dt, 14), OO = seg3(S, 'o' + L, po, dt, 14); c.brazo(L, W, FF, PP, OO);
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
    if (a > .16) q.slerp(Q0, 1 - (.16 + (a - .16) * .45) / a);
    for (const [k, f] of [['lengua2', .40], ['lengua3', .35]]) { const L = b[k], l0 = m.loc && m.loc[k]; if (!L) continue; if (l0) L.position.z = l0.z + (L.position.z - l0.z) * f; L.quaternion.slerp(Q0, 1 - f); } }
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
