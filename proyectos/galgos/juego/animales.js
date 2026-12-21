// Galgos en la llanura · animales.js — galgos, liebre, galguero, trailla y manos en primera persona.
// Modulo ES sin dependencias: recibe THREE (r160). Uso y API: ../NOTAS.md. Creditos: assets/CREDITOS.md
// La animacion no usa clips: cada fotograma se calcula la marcha, la columna y las patas por cinematica inversa,
// con los pies anclados al terreno. Por eso el ritmo siempre coincide con la velocidad real.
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
    umbral: [1.75, 4.3], recorrido: [0.54, 0.8],
    paso: v => ({ f: .92 + .60 * v, ap: [.62, .62], toques: [.25, .75, 0, .5], alza: [.060, .055], dy: -.004, bote: .007, fb: .12, cab: .012, fc: .1, flex: .02, ff: 0, desv: [0, 0], pl: [[0.08, 1.885, 2.478, 0.3], [-0.1, 1.885, 2.129, 0.22]], cuello: .16, cola: .05, ancho: [.82, .82], ondula: .045 }),
    trote: v => ({ f: 1.45 + .34 * v, ap: [.43, .43], toques: [.5, 0, 0, .5], alza: [.115, .090], dy: -.012, bote: .016, fb: .46, cab: .008, fc: .2, flex: .035, ff: .1, desv: [.02, .02], pl: [[0.14, 1.431, 2.059, 0.4], [-0.16, 1.501, 1.78, 0.32]], cuello: .22, cola: .30, ancho: [.66, .66], ondula: .03 }),
    // Galope rotatorio de doble suspensión: TD -> TI -> (suspensión extendida) -> DI -> DD -> (suspensión recogida)
    galope: v => { const k = suave(4, 13, v); return { f: 2.05 + .088 * v, ap: [.24, .27], toques: [.42, .55, .055, 0], alza: [.05, .05], dy: -0.008, bote: 0.024, fb: 0.25, cab: mezcla(0.077, 0.11, k), fc: 0.500, flex: mezcla(0.65, 1.3, k), ff: 0.939, desv: [-0.02, -0.02], pl: [[0.28, 1.047, 1.676, 0.55], [-0.38, 0.942, 1.361, 0.5]], cuello: mezcla(.38, .72, k), cola: .55, ancho: [.50, mezcla(1.0, 1.12, k)], ondula: 0 }; },
  },
  liebre: {
    umbral: [.01, .02], recorrido: [0.19, 0.31],
    paso: v => MARCHA.liebre.galope(v), trote: v => MARCHA.liebre.galope(v),
    // La liebre corre a saltos: manos casi seguidas y pies juntos, que pisan por delante de las manos
    galope: v => { const k = suave(2, 12, v); return { f: 1.7 + suave(0, 4, v) + .062 * v, ap: [.22, .30], toques: [.50, .62, .035, 0], alza: [mezcla(.030, .052, k), mezcla(.030, .058, k)], dy: 0.005, bote: mezcla(0.019, 0.032, k), fb: 0.218, cab: mezcla(.09, .05, k), fc: 0.514, flex: mezcla(.75, 1.15, k), ff: 0.82, desv: [0.006, 0.0], pl: [[0.22, 1.082, 1.92, 0.4], [-0.4, 1.012, 1.222, 0.45]], cuello: mezcla(.1, .42, k), cola: .3, ancho: [.72, 1.1], ondula: 0 }; },
  },
};
// caña: cuánto sigue a la línea de la pata [mano delante, mano detrás, carga de la muñeca, pie delante, pie detrás, carga del corvejón]
const CANA = { galgo: [0.808, 0.954, 0.179, 0.9, 1.088, 0.164], liebre: [0.79, 0.5, 0.0, 0.698, 1.193, -0.027] };
const CLAVES = ['f', 'dy', 'bote', 'cab', 'flex', 'cuello', 'cola', 'ondula'], PARES = ['ancho', 'ap', 'alza', 'desv'];

// ---- posturas: se suman a la marcha o al reposo. mz/pz: manos/pies adelante · mx/px: separación · am/at: caña · cu/ca: cuello y cabeza
// agarre de cada suelo (1 = el pie no se va nunca)
const AGARRE = { rastrojo: .92, barbecho: .74, siembra: .62, camino: .80, linde: .86 };
// articulaciones en vuelo o al rodar: [escápula, hombro o cadera, codo o babilla, muñeca o corvejón, dedos]. Ángulos interiores en radianes, siempre dentro de lo anatómico
const ARTIC = { manoSube: [.10, .55, 1.15, 1.75, .5], manoBaja: [-.30, -.62, 2.35, 2.9, -.1], pieSube: [0, .55, 2.35, 2.55, .75], pieBaja: [0, -.75, 1.15, 1.55, .2], manoFloja: [0, .18, 1.55, 2.2, .4], pieFlojo: [0, -.30, 1.50, 1.75, .35] };
const NEUTRO = { dy: 0, cab: 0, flex: 0, mz: 0, pz: 0, mx: 0, px: 0, am: 0, at: 0, cu: 0, ca: 0, boca: 0, lengua: 0, cola: 0, colaL: 0, ore: 0, resp: .25 };
const POSTURA = {
  galgo: {
    idle: { resp: .25 }, alerta: { cu: -.20, ca: .05, ore: 1, cola: .35, dy: .006, resp: .15, mz: .01 },
    andar: { resp: .3 }, trotar: { resp: .5 }, galopar: { resp: .6 }, volver: { boca: .20, lengua: .65, resp: 1, cola: .25, cu: .08 },
    atraillado: { cu: -.02, resp: .3, cola: .05 },
    tirar: { dy: -.030, cab: .05, mz: -.05, pz: -.10, cu: .20, ca: -.16, ore: 1, cola: .55, resp: .8, boca: .10 },
    beber: { dy: -.130, cab: .37, mz: .11, mx: .045, cu: 1.88, ca: .12, boca: .10, lengua: .55, resp: .2, cola: -.03 },
    jadear: { boca: .34, lengua: 1, resp: 1, cu: .10, ca: -.10, cola: -.02, dy: -.006 },
    cobrar: { dy: -.085, cab: .24, mz: .05, mx: .03, cu: 1.55, ca: .22, boca: .26, resp: .8, cola: .30 },
    tumbado: { dy: -.325, cab: -.02, flex: .12, mz: .175, mx: .012, am: -1.42, pz: .235, px: .055, at: -1.36, cu: -.05, ca: .04, cola: .75, colaL: .35, resp: .3 },
    lanzar: { dy: -.055, cab: .10, cu: .42, ca: -.10, boca: .42, cola: .25, resp: .5 },
    derrapar: { dy: -.075, cab: -.13, flex: .42, mz: .10, pz: .13, mx: .035, px: .040, cu: -.10, ca: .08, cola: .55, resp: .6 },
    saltar: { cu: .10, cola: .35, resp: .5 }, caer: { cu: .35, ca: .10, cola: .1, resp: .9 }, sacudirse: { dy: -.012, cu: .20, ca: -.05, mx: .02, px: .02, ore: -.2, resp: .4 },
    estirarse: { dy: -.095, cab: .21, mz: .11, pz: -.01, cu: -.32, ca: -.12, boca: .30, lengua: .3, cola: .45, resp: .3 }, olfatear: { dy: -.085, cab: .27, mz: .06, mx: .02, cu: 1.80, ca: .10, resp: .9, cola: .15 },
  },
  liebre: {
    idle: { dy: -.040, cab: -.13, flex: .55, pz: .095, at: -1.22, resp: .8, ore: .75 },
    alerta: { dy: -.018, cab: -.42, flex: .35, pz: .085, at: -1.20, cu: -.10, ca: .30, resp: .6, ore: 1 },
    encamada: { dy: -.126, cab: .0, flex: .22, mz: .046, am: -1.45, pz: .135, at: -1.45, px: .016, cu: .50, ca: -.42, ore: -1, resp: .35 },
    galopar: { ore: -.25, resp: 1 }, quiebro: { dy: -.045, cab: -.05, flex: .30, mz: .03, pz: .05, mx: .025, px: .040, ore: -.5, resp: 1 }, saltar: { ore: -.6 }, saltoLateral: { ore: -.6 }, amago: { dy: -.030, flex: .25, mx: .02, px: .03, ore: -.4, resp: 1 }, tumbado: { ore: -.5, resp: .1, cu: .15 }, caer: { ore: -.5 }, sacudirse: { dy: -.04, cab: -.13, flex: .5, pz: .09, at: -1.2, ore: .3 }, olfatear: { dy: -.045, cab: .02, flex: .45, pz: .09, at: -1.2, cu: .55, ca: .1, ore: .5, resp: 1 },
  },
};

class Marcha {
  constructor(huesos, reposo, tipo, semilla = 1) {
    this.b = huesos; this.r = reposo; this.tipo = tipo; this.M = MARCHA[tipo]; this.P = POSTURA[tipo]; this.E = reposo.escala || 1;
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
    this.fase = frac(semilla * .618); this.w = [1, 0, 0]; this.amp = 0; this.v = 0; this.giro = 0; this.incl = 0; this.pend = 0; this.tanP = 0; this.hund = 0; this.nuevo = true; this.yaw = null; this.pos = new T3.Vector3(); this.extra = new T3.Vector3(); this.t = semilla * 3.7; this.sem = semilla;
    this.S = { ...NEUTRO }; this.dS = {}; this.acc = ''; this.antes = ''; this.tAcc = 0; this.curva = 0; this.aire = 0; this.vy = 0; this.miraT = 0; this.miraA = 0; this.miraY = 0; this.sinMover = 0; this.oreV = 0; this.oreP = 0; this.colaY = 0; this.colaV = 0; this.par = null; this.resp = semilla; this.dyA = 0;  this.cy = 1; this.sy = 0; this.qx = 0; this.qz = 0; this.yawO = 0; this.asienta = [0, 0, 0]; this.anda = false; this.ev = []; this.f = { y: 0, vy: 0, x: 0, vx: 0, r: 0, vr: 0, cr: 0, vcr: 0, res: 0, piel: 0, vp: 0, tev: 0, sac: 0, trop: 0, enf: 0, cae: null, rod: 0, echado: 0, gesto: '', tg: 0, prox: 4 + 6 * azar(semilla * 2.3), sucio: 0 }; this.acel = 0; this.vAnt = 0; this.asp = [0, 0]; this.mano = azar(semilla * 3.1) < .5 ? -1 : 1; this.ritmo = .965 + .07 * azar(semilla * 5.3 + 1); this.brio = .93 + .14 * azar(semilla * 9.7 + 2);
  }
  // altura del terreno en el marco del animal
  suelo(x, z) {
    if (!this.H) return z * this.tanP;
    const c = this.cy, s = this.sy; return this.H(this.pos.x + x * c + z * s, this.pos.z - x * s + z * c) - this.pos.y;
  }
  aMarco(w, o) { const dx = w.x - this.qx, dz = w.z - this.qz; return o.set(dx * this.cy - dz * this.sy, w.y - this.pos.y, dx * this.sy + dz * this.cy); }
  aMundo(m, o) { return o.set(this.qx + m.x * this.cy + m.z * this.sy, m.y + this.pos.y, this.qz - m.x * this.sy + m.z * this.cy); }

  actualizar(objeto, dentro, est, dt) {
    this.ev.length = 0; dt = lim(dt || 0, 0, .1); const n = dt > 1 / 45 ? Math.ceil(dt * 60) : 1;
    const p1 = objeto.position, e = objeto.quaternion, yaw1 = Math.atan2(2 * (e.x * e.z + e.w * e.y), 1 - 2 * (e.x * e.x + e.y * e.y));
    if (this.yaw === null) { this.pos.copy(p1); this.yaw = this.yawO = yaw1; this.ini = true; }
    const reini0 = this.ini; let reini = reini0; const p0 = _v0.copy(this.pos), y0 = this.yawO; if ((this.nuevo && dt > 0) || p0.distanceTo(p1) > .5 + (est.vel || 0) * dt * 4) { if (dt > 0) this.nuevo = false; p0.copy(p1); this.pos.copy(p1); this.yaw = this.yawO = yaw1; this.ini = reini = true; this.extra.set(0, 0, 0); }
    for (let i = 1; i <= n; i++) { const k = i / n; this.paso(_v1.copy(p0).lerp(p1, k), y0 + dAng(yaw1 - y0) * k, est, dt / n); }
    dentro.rotation.y = dAng(this.yaw - yaw1) + 0; this.aplica(reini ? 0 : dt);
  }

  paso(pos, yawO, est, dt) {
    const M = this.M, S = this.S, galgo = this.tipo === 'galgo', E = this.E, h = Math.max(dt, 1e-4);
    // --- movimiento real: el ritmo sale del desplazamiento medido; si el objeto está quieto pero vel > 0 funciona como en una cinta
    const dx = pos.x - this.pos.x, dz = pos.z - this.pos.z, dyw = pos.y - this.pos.y, vm = Math.hypot(dx, dz) / h, ve = Math.max(0, est.vel || 0);
    if (dt > 0) this.sinMover = vm < ve * .1 && ve > .25 ? this.sinMover + dt : 0; this.pos.copy(pos);
    const cinta = this.sinMover > .05 || (this.sinMover > 0 && this.v < .3), vr = cinta || Math.abs(vm - ve) > ve * .6 ? ve : vm; this.v += (vr - this.v) * (1 - Math.exp(-dt * 14)); const v = this.v;
    const maxG = (galgo ? 11 : 16) * dt, dg = dAng(yawO - this.yaw), gm = dt > 0 ? dAng(yawO - this.yawO) / h : this.giro; this.yawO = yawO; this.yaw += lim(dg, -maxG, maxG);
    if (cinta) { this.extra.x += Math.sin(this.yaw) * ve * dt; this.extra.z += Math.cos(this.yaw) * ve * dt; }
    this.qx = pos.x + this.extra.x; this.qz = pos.z + this.extra.z; this.cy = Math.cos(this.yaw); this.sy = Math.sin(this.yaw);
    const giro = lim(cinta ? (est.giro || 0) : (Math.abs(gm) > .02 ? gm : 0), -12, 12); this.giro += (giro - this.giro) * (1 - Math.exp(-dt * 12));
    this.H = est.H || null; this.t += dt; const pendE = Math.atan(lim(this.H ? (this.suelo(0, .3 * E) - this.suelo(0, -.3 * E)) / (.6 * E) : Math.tan(lim(est.pendiente || 0, -.7, .7)), -.8, .8)); this.pend = this.ini ? pendE : this.pend + (pendE - this.pend) * (1 - Math.exp(-dt * 12)); this.tanP = Math.tan(this.pend);
    // --- acción
    let acc = est.accion || 'idle'; const F = this.f; if (acc === 'tumbarse') acc = 'tumbado';
    // vida en reposo: de vez en cuando se sacude, se estira u olfatea por su cuenta (est.quieto lo evita)
    F.enf -= dt; if (this.acc0 !== acc) { this.acc0 = acc; F.gesto = F.sucio > 0 && v < .3 ? 'sacudirse' : ''; F.tg = 0; if (F.gesto) F.sucio = 0; }
    if (v < .15 && !est.quieto && (acc === 'idle' || acc === 'alerta' || acc === 'jadear' || acc === 'atraillado')) { F.tg += dt; if (F.gesto) { if (F.tg > (F.gesto === 'olfatear' ? 2.8 : F.gesto === 'estirarse' ? 2.4 : 1.3)) { F.gesto = ''; F.tg = 0; F.prox = 5 + 9 * azar(this.t + this.sem); } } else if (F.tg > F.prox) { const z = azar(this.t * 3.1 + this.sem); F.gesto = z < .34 ? 'sacudirse' : z < .6 && galgo && acc !== 'atraillado' ? 'estirarse' : 'olfatear'; F.tg = 0; } } else if (v > .3 && F.gesto) F.gesto = '';
    if (F.gesto && this.P[F.gesto]) acc = F.gesto; if (!this.P[acc]) acc = v > .2 ? 'galopar' : 'idle'; if (acc !== this.acc) { this.antes = this.acc; this.acc = acc; this.tAcc = 0; } this.tAcc += dt;
    const fat = lim(est.fatiga || 0, 0, 1);
    // caída: se vence de manos, rueda sobre el lomo y se levanta; todo con tope de giro y articulaciones dentro de sus límites
    if (acc === 'caer' && !F.cae && this.antes !== 'caer!') { F.cae = { t: 0, s: this.giro >= 0 ? 1 : -1, v: Math.max(this.vMax || 0, v), n: (this.vMax || v) > 6 ? 1 : 0 }; this.antes = 'caer!'; F.sucio = 1; this.evento('caida', 0, .2 * E, lim(F.cae.v / 13, .3, 1.3)); } if (acc !== 'caer' && this.antes === 'caer!') this.antes = 'caer';
    this.vMax = Math.max(v, (this.vMax || 0) - dt * 14); let rueda = 0, hund = 0, morro = 0, floja = 0; const eje = galgo ? .52 : .185, canto = galgo ? .125 : .062, tendido = tipo_ => tipo_ === 'tumbado' && !galgo;
    if (F.cae) { const C = F.cae; C.t += dt; const u = C.t, giraT = C.n ? .62 : .50; hund = suave(0, .16, u) * (1 - suave(giraT + .02, giraT + .42, u)); morro = .34 * suave(0, .12, u) * (1 - suave(.16, .40, u)); rueda = C.n ? TAU * suave(.10, giraT + .06, u) : 1.35 * suave(.08, .30, u) * (1 - suave(.34, giraT + .10, u)); rueda *= -C.s; floja = suave(.02, .14, u) * (1 - suave(giraT - .04, giraT + .12, u)); if (u > giraT + .44) { F.cae = null; this.evento('levanta', 0, 0, .3); } }
    F.echado += ((tendido(acc) ? 1 : 0) - F.echado) * (1 - Math.exp(-dt * 7)); if (F.echado > .002) { rueda = -1.38 * F.echado; hund = Math.max(hund, F.echado); floja = Math.max(floja, F.echado); }
    F.rueda = rueda; F.eje = eje; F.floja = floja; F.hundido = hund * (eje - canto - .035 * E * Math.abs(Math.cos(rueda)));
    if (F.trop > 0) { F.trop -= dt; const u = 1 - F.trop / .42; morro += .22 * F.ftrop * campana(u, .35); hund = 0; F.hundido += .055 * E * F.ftrop * campana(u, .4); }
    const marcha = v > (galgo ? .12 : .10) && floja < .25;
    // agarre: lo que pide la maniobra frente a lo que da el suelo
    const tS = est.suelo || (est.tipoSuelo ? est.tipoSuelo(this.pos.x, this.pos.z) : 'rastrojo'), mu = AGARRE[tS] || .85, pide = Math.hypot(v * this.giro, this.acel * .8) / G, res0 = lim((pide - mu * (galgo ? 1.15 : 1.6)) / .7, 0, 1.2), res1 = acc === 'derrapar' && v > 3 ? Math.max(.45, res0) : res0; F.res += (res1 - F.res) * (1 - Math.exp(-dt * (res1 > F.res ? 16 : 6)));
    if (F.res > .22 && marcha) { F.tev -= dt; if (F.tev <= 0) { F.tev = .11; const c = this.patas[2 + (this.nDer = (this.nDer || 0) + 1) % 2]; this.evento('derrape', c.pos.x, c.pos.z, F.res, { suelo: tS }); } if (F.res > 1 && v > 10 && this.t > (this.tPie || 0)) { this.tPie = this.t + 1.6; this.tropieza(F.res); } }
    // muelles del cuerpo: peso, golpes laterales, balanceo, grupa que se cruza y piel suelta
    const mu_ = (a, b, k, z, t0, w = h) => { const n = Math.ceil(dt / .009) || 1, e = dt / n; for (let i = 0; i < n; i++) { F[b] += ((t0 - F[a]) * k - F[b] * z) * e; F[a] += F[b] * e; } };
    if (dt > 0) { mu_('y', 'vy', 900, 26, 0); mu_('x', 'vx', 420, 24, 0); mu_('r', 'vr', 380, 22, 0); mu_('cr', 'vcr', 120, 17, (galgo ? .34 : .30) * F.res * (this.giro > 0 ? 1 : -1) * suave(3, 8, v)); mu_('piel', 'vp', 700, 13, lim(-(F.vy + (this.vyc || 0)) * .010, -.010, .010)); }
    F.y = lim(F.y, -.045 * E, .03 * E); F.x = lim(F.x, -.09 * E, .09 * E); F.r = lim(F.r, -.35, .35); F.piel = lim(F.piel, -.012, .012);
    if (acc === 'sacudirse') F.sac = campana(lim(this.tAcc / 1.25, 0, 1), .4); else F.sac *= Math.exp(-dt * 12);
    // vuelo: lo da la altura sobre el terreno o, si no se conoce, el propio gesto de saltar
    const alto = this.H ? pos.y - this.H(pos.x, pos.z) : 0; this.vy += ((dt > 0 ? dyw / h : 0) - this.vy) * (1 - Math.exp(-dt * 18)); const ts = this.tAcc / .55;
    let aire = alto > .06 && !F.cae ? 1 : 0, tuck = lim(.5 - this.vy * .16, 0, 1); if (acc === 'saltar' && !this.H) { aire = ts > .18 && ts < .82 ? 1 : 0; tuck = lim(ts, 0, 1); }
    if (aire && !this.aire0) { this.evento('salto', 0, -.2 * E, lim(.4 + v / 14, 0, 1.3)); this.tuck = 0; } if (!aire && this.aire0) { const fz = lim(Math.abs(this.vyMin || 2) / 3.5, .25, 1.3); F.vy -= .55 * fz * E; this.evento('recepcion', 0, .3 * E, fz); } this.vyMin = aire ? Math.min(this.vyMin || 0, this.vy) : this.vyMin * .9; this.aire0 = aire;
    this.aire += (aire - this.aire) * (1 - Math.exp(-dt * 16));
    // --- andadura y sus parámetros
    let g = 2; if (galgo) { g = v < M.umbral[0] ? 0 : v < M.umbral[1] ? 1 : 2; if (acc === 'galopar' && v > 2.6) g = 2; if (acc === 'trotar' && v < 5.6 && v > 1.1) g = 1; if ((acc === 'andar' || acc === 'atraillado') && v < 2.1) g = 0; if (acc === 'derrapar' || acc === 'lanzar' || acc === 'saltar') g = 2; if (this.gAnt === 2 && g === 1 && v > 3.7) g = 2; } this.gAnt = g;
    const kw = 1 - Math.exp(-dt * (g === 2 ? 9 : 6.5)); for (let i = 0; i < 3; i++) this.w[i] += ((i === g ? 1 : 0) - this.w[i]) * kw;
    const A = [M.paso(Math.min(v, 2.6)), M.trote(lim(v, .8, 6)), M.galope(Math.max(v, galgo ? 2.4 : .6))], P = {}, sw = this.w[0] + this.w[1] + this.w[2];
    for (const c of CLAVES) { P[c] = 0; for (let i = 0; i < 3; i++) P[c] += A[i][c] * this.w[i] / sw; } for (const c of PARES) { P[c] = [0, 0]; for (let i = 0; i < 3; i++) { P[c][0] += A[i][c][0] * this.w[i] / sw; P[c][1] += A[i][c][1] * this.w[i] / sw; } }
    P.pl = [0, 1].map(k => [0, 1, 2, 3].map(j => (A[0].pl[k][j] * this.w[0] + A[1].pl[k][j] * this.w[1] + A[2].pl[k][j] * this.w[2]) / sw));
    if (!this.par) this.par = { fb: A[g].fb, fc: A[g].fc, ff: A[g].ff }; for (const c of ['fb', 'fc', 'ff']) this.par[c] = frac(this.par[c] + lim(dAng((A[g][c] - this.par[c]) * TAU) / TAU, -3 * dt, 3 * dt));
    // cambio de mano: la mano de dentro de la curva es la última en pisar
    if (this.giro > .35) this.mano = 1; else if (this.giro < -.35) this.mano = -1; const tq = A[g].toques; this.toques = g === 2 && this.mano < 0 ? [tq[1], tq[0], tq[3], tq[2]] : tq;
    const ac = this.acel = this.acel + (lim(dt > 0 ? (v - this.vAnt) / h : 0, -30, 30) - this.acel) * (1 - Math.exp(-dt * 6)); this.vAnt = v; const arr = suave(3, 10, ac) * suave(10, 5, v) * this.w[2] / sw, fre = suave(3, 11, -ac) * suave(.4, 3, v);
    P.f *= (1 + .22 * arr) * this.ritmo; P.dy -= (.050 * arr + .055 * fre) * E; P.cab -= 0; P.flex *= this.brio * (1 - .2 * fre); P.desv = [P.desv[0] + (.10 * fre - .02 * arr) * E, P.desv[1] + (.13 * fre - .06 * arr) * E]; this.asp = [arr, fre];
    if (acc === 'derrapar') { P.f = Math.max(P.f, 3.0); P.flex *= .55; P.ap = [.34, .36]; P.cuello *= .3; P.alza = P.alza.map(x => x * .75); } if (acc === 'quiebro') { P.ap = [.30, .36]; P.flex *= .8; }
    P.f *= 1 - .06 * fat; this.amp += ((marcha ? 1 : 0) - this.amp) * (1 - Math.exp(-dt * 7)); const am = this.amp, wg = this.w[2] / sw;
    this.fase = frac(this.fase + (marcha ? P.f * dt : 0)); const f = this.fase;
    this.frec = P.f; const Tc = 1 / P.f, duty = [0, 1].map(k => Math.min(P.ap[k], M.recorrido[k] * (1 - .12 * fat) * (1 - .10 * suave(9, 13, v)) * P.f / Math.max(v, .05)));
    // --- posturas (muelle suave, nunca a saltos)
    const obj = this.P[acc], seg = acc === 'lanzar' || acc === 'derrapar' || acc === 'quiebro' ? 13 : acc === 'tumbado' ? 3.6 : this.antes === 'encamada' ? 15 : 7, quieta = marcha && !(acc === 'derrapar' || acc === 'quiebro' || acc === 'lanzar');
    for (const c in S) { let o = obj[c] !== undefined ? obj[c] : NEUTRO[c]; if (quieta && (c === 'am' || c === 'at' || c === 'pz' || c === 'mz' || c === 'mx' || c === 'px' || c === 'dy' || c === 'flex' || c === 'cab')) o = 0; if (galgo && (c === 'boca' || c === 'lengua')) o = Math.max(o, fat * (c === 'boca' ? .30 : .9) * (v > 5 ? .6 : 1)); if (c === 'resp') o = Math.max(o, fat); const ks = 1 - Math.exp(-dt * seg); this.dS[c] = (this.dS[c] || 0) + ((o - S[c]) - (this.dS[c] || 0)) * Math.min(1, ks * 2.2); S[c] += this.dS[c] * ks; }
    // --- cuerpo: giro + = hacia +x, el cuerpo cae hacia dentro de la curva
    const incl = lim(Math.atan(v * this.giro / G), -.62, .62) * (galgo ? .92 : 1); this.incl += (-incl - this.incl) * (1 - Math.exp(-dt * 11));
    this.curva += (lim(this.giro * .16, -.60, .60) - this.curva) * (1 - Math.exp(-dt * 11));
    this.resp += dt * mezcla(1.6, 17, S.resp * S.resp) * (galgo ? 1 : 1.4); const ra = Math.sin(this.resp), idle = 1 - am;
    const peso = galgo ? Math.sin(this.t * .55 + this.sem) * idle * (acc === 'idle' || acc === 'alerta' || acc === 'jadear' || acc === 'atraillado' ? 1 : .15) : 0;
    const flex = P.flex * am * Math.cos(TAU * (f - this.par.ff)) * (1 - S.flex * .4) + S.flex + .30 * this.asp[1] + .18 * this.asp[0] + (acc === 'tirar' ? Math.sin(this.t * 5.3) * .05 : 0);
    const cab = P.cab * am * Math.cos(TAU * (f - this.par.fc)) + S.cab + morro + this.aire * (tuck - .5) * .5 - .11 * this.asp[1] - .05 * this.asp[0];
    let dy = P.dy * am + P.bote * am * Math.cos(TAU * 2 * (f - this.par.fb)) * (1 - S.flex * .3) + S.dy + ra * .0012 * E;
    if (acc === 'saltar' && !this.H) dy += .30 * E * Math.sin(Math.PI * lim((ts - .1) / .8, 0, 1)) * (ts < 1 ? 1 : 0);
    dy += F.y - F.hundido; this.vyc = (dy - (this.dyP || 0)) / h; this.dyP = dy;
    const lado = F.x + .010 * E * peso + P.ondula * am * .10 * Math.cos(TAU * (f - .25)); this.asienta = [flex, cab, dy];
    // si una pata apoyada no llega, el cuerpo baja lo justo
    const tope = this.hund + dt * .75 * E * (1 + v * .06); let baja = Math.max(0, this.hund - dt * .35 * E); this.tronco(flex, cab, dy - baja, lado, P, f, am);
    this.rod_ = floja; this.piernas(P, duty, Tc, dt, marcha, aire, tuck, S, acc);
    for (let it = 0; it < 3; it++) {
      let falta = 0; for (const c of this.patas) if (c.apoyo) { this.coloca(c, S, false); falta = Math.max(falta, c.falta); } if (falta < .0004) break;
      const lb = Math.min(.12 * E, baja + falta * 1.2, tope); if (lb <= baja) break; baja = lb; this.tronco(flex, cab, dy - baja, lado, P, f, am);
    }
    this.hund = baja; for (const c of this.patas) { if (c.modo === 1) this.oscila(c, S); else if (c.modo === 2) this.articula(c); else this.coloca(c, S, true); if (c.apoyo && c.falta > (c.dmax * .035 + .022 * E) && marcha && c.fa > .5) { this.levanta(c); c.espera = true; } }
    this.anda = marcha; this.adornos(P, S, f, am, dt, est, acc, wg);
  }

  tronco(flex, cab, dy, lado, P, f, am) {
    const q = this.q, p = this.p, J = this.J, k = this.tipo === 'galgo' ? 1 : 1.12, cu = this.curva, on = P.ondula * am * Math.cos(TAU * (f - .1)); this.base = -this.pend * .88 + cab;
    const F = this.f, sc = k_ => F.sac * .30 * Math.sin(this.t * 33 - k_ * 1.1), eul = (x, y, z) => _q2.setFromEuler(_e.set(x, y, z, 'YXZ')), hijo = (n, pa, x, y, z) => { _v2.copy(this.loc[n]).applyQuaternion(q[pa]); p[n].copy(p[pa]).add(_v2); q[n].copy(q[pa]).multiply(eul(x, y, z)); };
    // el cuerpo se inclina alrededor del punto de apoyo
    q._lean.setFromEuler(_e.set(0, 0, this.incl + F.r, 'YXZ')); p.cuerpo.set(lado, J.cuerpo.y + dy, J.cuerpo.z).applyQuaternion(q._lean); p.cuerpo.y += this.suelo(p.cuerpo.x, p.cuerpo.z);
    q.cuerpo.copy(q._lean).multiply(eul(this.base - flex * .04, cu * .10, on * .2)); if (F.cr) { _q3.setFromAxisAngle(_Yy, F.cr * .55); q.cuerpo.premultiply(_q3); } if (F.rueda) { const ey = F.eje + dy, cx = p.cuerpo.x, sy = this.suelo(cx, p.cuerpo.z); _q3.setFromAxisAngle(_Zz, F.rueda); _v2.set(cx * .4, p.cuerpo.y - sy - ey, 0).applyQuaternion(_q3); p.cuerpo.x = cx * .6 + _v2.x; p.cuerpo.y = sy + ey + _v2.y; q.cuerpo.premultiply(_q3); } const fl = flex > 0 ? flex : flex * .52;
    hijo('lum1', 'cuerpo', -.30 * fl * k, -cu * .26 + on + F.cr * .2, sc(2) * .6); hijo('pelvis', 'lum1', -.34 * fl * k, -cu * .30 + on + F.cr * .25, on * .5 + sc(3));
    hijo('tor1', 'cuerpo', .20 * fl * k, cu * .20 - on * .7 - F.cr * .2, sc(1) * .6); hijo('tor2', 'tor1', .17 * fl * k, cu * .20 - on * .7 - F.cr * .2, -on * .5 + sc(0));
  }

  neutro(c, P, S, o) { // punto natural de apoyo de la punta de la pata (marco del animal, sin altura)
    const am = this.amp; return o.set(c.punta.x * mezcla(1, P.ancho[c.del ? 0 : 1], am) + c.s * ((c.del ? S.mx : S.px) + this.f.res * (c.del ? .020 : .045) * this.E), 0, c.punta.z + (c.del ? S.mz : S.pz) + am * (c.del ? P.desv[0] : P.desv[1]));
  }
  levanta(c) { c.apoyo = false; c.s0.copy(c.pos); c.fi0 = undefined; c.dur = 0; c.fa = 0; this.guarda(c); }
  guarda(c) { c.nb.forEach((n, i) => c.L0[i].copy(this.b[n].quaternion)); }
  evento(tipo, x, z, fuerza, extra) { if (this.ev.length < 24) { _t.set(x, 0, z); _t.y = this.suelo(x, z); const w = this.aMundo(_t, new T3.Vector3()); w.x -= this.extra.x; w.z -= this.extra.z; this.ev.push({ tipo, pos: w, fuerza, dir: this.yaw, ...extra }); } }
  golpe(dx, dz, fuerza) { // empujón en coordenadas del mundo: el cuerpo acusa el golpe y se recompone solo
    const f = lim(fuerza, 0, 1.5), l = Math.hypot(dx, dz) || 1, x = (dx * this.cy - dz * this.sy) / l; this.f.vx += x * f * .9 * this.E; this.f.vr += -x * f * 3.2; this.f.vy -= f * .35 * this.E; if (this.f.enf <= 0) { this.evento('choque', x * -.12, .1, f); this.f.enf = .5; } if (f > .8 && this.v > 5) this.tropieza(f); }
  tropieza(f) { if (this.f.trop <= 0 && !this.f.cae) { this.f.trop = .42; this.f.ftrop = lim(f, .3, 1.3); this.evento('tropiezo', 0, .25 * this.E, f); } }
  pisa(c) { if (!this.ini && this.amp > .3) { const k = lim(this.v / 15, .1, 1.2); this.f.vy -= .16 * k * this.E * (1 + .5 * Math.abs(this.acel) / 12); this.evento('apoyo', c.pos.x, c.pos.z, k, { pata: c.i }); } c.apoyo = true; c.espera = false; c.fi0 = undefined; c.dur = 0; c.pos.y = this.suelo(c.pos.x, c.pos.z); this.aMundo(c.pos, c.ancla); c.st = Math.atan2(this.suelo(c.pos.x, c.pos.z + .06) - this.suelo(c.pos.x, c.pos.z - .06), .12); }

  piernas(P, duty, Tc, dt, marcha, aire, tuck, S, acc) {
    const galgo = this.tipo === 'galgo', v = this.v, E = this.E, k45 = 1 - Math.exp(-dt * 45); let enAlto = 0; for (const c of this.patas) if (!c.apoyo) enAlto++;
    for (const c of this.patas) {
      const k = c.del ? 0 : 1; if (this.ini) { this.neutro(c, P, S, c.pos); c.toque = this.toques[c.i]; this.pisa(c); }
      c.toque = frac(c.toque + lim(dAng((this.toques[c.i] - c.toque) * TAU) / TAU, -1.7 * dt, 1.7 * dt)); const fi = frac(this.fase - c.toque), D = duty[k]; this.neutro(c, P, S, _n); c.modo = 0; c.lento = false;
      if (aire || this.rod_ > .12) { // en el aire o rodando: la pata se mueve por articulaciones, nunca buscando el suelo
        if (c.apoyo) this.levanta(c); const m = tuck, A = c.del ? ARTIC.manoSube : ARTIC.pieSube, B = c.del ? ARTIC.manoBaja : ARTIC.pieBaja, L = c.del ? ARTIC.manoFloja : ARTIC.pieFlojo, k1 = c.del ? suave(.35, .92, m) : suave(.15, .80, m), rd = aire ? 0 : 1, os = Math.sin(this.f.rueda * 1.5 + c.i * 1.9 + this.t * 5) * .16 * rd * Math.min(1, Math.abs(this.f.rueda));
        if (!c.art) c.art = this.mide(c); const kk = 1 - Math.exp(-dt * (aire ? 13 : 15)); for (let i = 0; i < 5; i++) { const o = rd ? L[i] + os * [.2, 1.3, .9, .7, .8][i] : mezcla(A[i], B[i], k1); c.art[i] += (o - c.art[i]) * kk; }
        c.modo = 2; c.fi0 = undefined; c.espera = false; c.dur = 0; continue;
      }
      if (c.art) { c.art = null; this.levanta(c); if (!aire && this.f.cae) c.espera = true; }
      if (marcha) {
        if (fi >= D) c.espera = false;
        if (fi < D && !c.espera) {
          if (!c.apoyo) this.pisa(c); const re = this.f.res; c.patina = !c.del && re > .3; if (c.patina) { const d = -Math.sign(this.giro || 1) * lim(re - .3, 0, .8) * v * .16 * dt; c.ancla.x += this.cy * d; c.ancla.z -= this.sy * d; } this.aMarco(c.ancla, c.pos); c.fa = fi / D; const tr = (c.del ? .62 : .80) * suave(.50, 1.02, c.fa) * mezcla(.5, 1, this.w[2]); c.tau += (tr - c.tau) * k45; c.pl += (0 - c.pl) * k45; continue;
        }
        if (c.apoyo) this.levanta(c); if (c.fi0 === undefined || fi < c.fi0) { c.fi0 = Math.min(fi, .92); c.s0.copy(c.pos); this.guarda(c); }
        const s = lim((fi - c.fi0) / (1 - c.fi0), 0, 1);
        // dónde pisará: medio apoyo por delante del punto natural y siguiendo la curva
        const Ta = D * Tc, md = v * Ta * .5, ga = lim(this.giro * Ta * .5, -.5, .5), sg = Math.sin(ga), cg = Math.cos(ga);
        c.modo = 1; c.s = s; c.obj.set(_n.x * cg + (_n.z + md) * sg, P.alza[k] * (1 - suave(.45, 1, s)) * .8, _n.z * cg + md - _n.x * sg); c.fl = P.pl[k]; c.tarda = c.del ? 1 : mezcla(1, 1.42, this.w[2]);
      } else { // parado: cada pata se recoloca con un pasito si está lejos de su sitio
        if (c.apoyo) {
          this.aMarco(c.ancla, c.pos); c.tau += (0 - c.tau) * (1 - Math.exp(-dt * 12)); c.pl += (0 - c.pl) * k45; c.fa = 0; const e = Math.hypot(c.pos.x - _n.x, c.pos.z - _n.z), manotea = acc === 'tirar' && c.del && Math.sin(this.t * 2.1 + c.i * 2.4 + this.sem) > .965;
          if ((e > .035 * E || manotea) && (enAlto === 0 || (enAlto === 1 && e > .10 * E && this.patas[c.i ^ 1].apoyo))) { this.levanta(c); c.t = 0; c.dur = mezcla(.30, .22, lim(e * 4, 0, 1)); c.alzaI = lim(.03 + e * .35, 0, .09) * E + (manotea ? .05 : 0); enAlto++; }
        }
        if (!c.apoyo) { if (!c.dur) { c.dur = .24; c.t = 0; c.alzaI = .04 * E; c.s0.copy(c.pos); this.guarda(c); } c.t += dt / c.dur; const s = lim(c.t, 0, 1), kf = lim(c.alzaI / E * 14, .25, 1); if (s >= 1) this.pisa(c); else { c.modo = 1; c.lento = true; c.s = s; c.tarda = 1; c.obj.set(_n.x, c.alzaI * .4 * (1 - suave(.4, 1, s)), _n.z); c.fl = !galgo ? null : c.del ? [.08 * kf, mezcla(2.45, 1.85, kf), mezcla(2.95, 2.4, kf), .25 * kf] : [-.12 * kf, mezcla(2.2, 1.75, kf), mezcla(2.45, 2.05, kf), .2 * kf]; } }
      }
    }
    this.ini = false;
  }
  // Vuelo de la pata: de la postura en que despegó a la postura en que va a pisar, flexionando codo-carpo o babilla-corvejón por el camino
  oscila(c, S) {
    if (c.lento) { const e = c.s * c.s * (3 - 2 * c.s), y0 = c.s0.y - this.suelo(c.s0.x, c.s0.z); c.pos.x = mezcla(c.s0.x, c.obj.x, e); c.pos.z = mezcla(c.s0.z, c.obj.z, e); c.pos.y = this.suelo(c.pos.x, c.pos.z) + Math.max(0, y0) * (1 - e) + c.alzaI * campana(c.s); c.tau *= .85; c.pl = 0; this.coloca(c, S, true); return; }
    const hay = c.fl ? 1 : 0; if (!hay) c.fl = _cero; const q = this.q, n = c.nb, e0 = Math.pow(c.s, c.tarda), e = e0 * e0 * (3 - 2 * e0), gal = this.w[2] * (this.tipo === 'galgo' ? 1 : .9), ap = c.del ? .42 : .44 + .09 * gal, alcance = c.del ? .34 * gal * campana(lim((c.s - .52) / .48, 0, 1), .45) : 0, sigue = c.del ? 0 : gal * campana(lim(c.s / .52, 0, 1), .42), bu = hay * campana(c.s, ap), bt = campana(c.s, ap - .08), t0 = c.tau, p0 = c.pl; _p.copy(c.pos); c.pos.copy(c.obj); c.pos.y = c.obj.y + this.suelo(c.obj.x, c.obj.z); c.tau = -.10 * campana(suave(.5, 1, c.s)); c.pl = 0; this.coloca(c, S, true); c.tau = t0 * .8; c.pl = p0;
    const pa = c.del ? q.tor2 : q.pelvis, o = c.del ? 1 : 0, sg = c.del ? 1 : -1, vs = [c.v01, c.v12, c.v23]; for (let i = 0; i < n.length; i++) _W[i].copy(q[n[i]]);
    for (let i = 0; i < n.length; i++) {
      _q2.copy(i ? _W[i - 1] : pa).invert().multiply(_W[i]); _q3.copy(c.L0[i]).slerp(_q2, e); const k = i - o;
      if (k === 0) _q3.multiply(_q4.setFromAxisAngle(_X, c.fl[0] * bu + .10 * sigue - alcance)); else if (k === 3) _q3.multiply(_q4.setFromAxisAngle(_X, c.fl[3] * bt + .70 * sigue));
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
    const q = this.q, n = c.nb, o = c.del ? 1 : 0, sg = c.del ? 1 : -1, v = [c.v01, c.v12, c.v23], raizL = c.del ? q.tor2 : q.pelvis, B = c.del ? [0, 1.0, .82, 1.5, .3] : [0, -1.12, .82, .98, .1]; let dob = Math.max(0, (c.dob || 0) - .05);
    for (let it = 0; it < 5; it++) { // si la pata se metería en tierra, se dobla y se abre hacia fuera hasta caber
      const ab = c.s * .85 * suave(.35, 1, dob), dq = Math.min(1, dob * 1.6); let pa = raizL; if (o) { q[n[0]].copy(pa).multiply(_q4.setFromAxisAngle(_X, lim(c.art[0] * (1 - dq), -.46, .42))); pa = q[n[0]]; }
      for (let k = 0; k < 4; k++) { const Ak = mezcla(c.art[k + 1], B[k + 1], dq); let g; if (k === 0) g = lim(Ak, -1.15, 1.0); else if (k === 3) g = lim(Ak, -.35, 1.1); else { const a = v[k - 1], b = v[k], f0 = Math.atan2(a.y * b.z - a.z * b.y, a.y * b.y + a.z * b.z), t = lim(Ak, k === 1 ? .80 : .95, k === 1 ? 2.75 : 3.05); g = (k === 1 ? -sg : sg) * (Math.PI - t) - f0; } const Q = q[n[k + o]].copy(pa); if (k === 0 && ab) Q.multiply(_q3.setFromAxisAngle(_Zz, ab)); Q.multiply(_q4.setFromAxisAngle(_X, g)); pa = Q; }
      this.punta(c, c.pos); let y = c.pos.y - this.suelo(c.pos.x, c.pos.z); _p.copy(c.pos); _p.addScaledVector(_a.copy(c.vp).applyQuaternion(q[n[3 + o]]), -1).addScaledVector(_a.copy(c.v23).applyQuaternion(q[n[2 + o]]), -1); y = Math.min(y, _p.y - .012 - this.suelo(_p.x, _p.z)); if (y > -.004 || dob >= 1) break; dob = Math.min(1, dob + .06 + lim(-y * 2.2, 0, .3)); }
    c.dob = dob;
  }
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
    const alfa = lim((la * (la > 0 ? K[del ? 1 : 4] : K[del ? 0 : 3]) - K[del ? 2 : 5] * carga) * (1 - Math.min(1, Math.abs(fijo) * .8)) + fijo + c.pl, -1.5, 1.75), qm = _qg.copy(q._lean).multiply(_q4.setFromAxisAngle(_X, alfa));
    const art = _d.copy(c.v23).applyQuaternion(qm).negate().add(mcp), dir = _c.copy(art).sub(raiz); let d = dir.length(); dir.multiplyScalar(1 / Math.max(d, 1e-5)); if (dir.y > -.20) { dir.y = -.20; dir.normalize(); } c.falta = Math.max(0, d - c.dmax * .965); const x0 = .90 * c.dmax; if (d > x0) d = c.dmax - (c.dmax - x0) * Math.exp(-(d - x0) / (c.dmax - x0)); d = Math.max(d, c.dmin); if (!escribe) return;
    const lat = _l.set(1, 0, 0).applyQuaternion(bq); lat.addScaledVector(dir, -lat.dot(dir)).normalize(); const pol = _m.crossVectors(dir, lat), ca = lim((c.a * c.a + d * d - c.b * c.b) / (2 * c.a * d), -1, 1), sa = Math.sqrt(1 - ca * ca) * (del ? -1 : 1);
    const u1 = _g.copy(dir).multiplyScalar(ca).addScaledVector(pol, sa), u2 = _h.copy(dir).multiplyScalar(d).addScaledVector(u1, -c.a).normalize();
    orienta(q[c.n[0]], c.v01, u1, lat); orienta(q[c.n[1]], c.v12, u2, lat); q[c.n[2]].copy(qm); q[c.n[3]].copy(qd);
  }

  adornos(P, S, f, am, dt, est, acc, wg) {
    const q = this.q, galgo = this.tipo === 'galgo', idle = 1 - am, hijo = (n, pa, x, y, z) => q[n].copy(q[pa]).multiply(_q2.setFromEuler(_e.set(x, y, z, 'YXZ'))), cabeceoDe = n => { _v2.set(0, 0, 1).applyQuaternion(q[n]); return Math.atan2(-_v2.y, Math.hypot(_v2.x, _v2.z)); };
    // mirada: vistazos tranquilos en reposo, hacia la curva corriendo
    this.miraT -= dt; if (this.miraT < 0) { this.miraT = 1.2 + 3.5 * azar(this.sem + this.t); this.miraY = (azar(this.t * 1.7 + this.sem) - .5) * (acc === 'idle' || acc === 'atraillado' ? 1.1 : acc === 'alerta' ? .35 : .12); }
    let mD; const ob = est.dueno && est.accion !== 'galopar' ? est.dueno : null; if (ob) { const a = dAng(Math.atan2(ob.x - this.pos.x, ob.z - this.pos.z) - this.yaw); if (Math.abs(a) < 1.9) mD = lim(a, -1.15, 1.15) * (Math.sin(this.t * .37 + this.sem) > -.2 ? 1 : .2); }
    this.miraA += ((mD !== undefined ? mD * idle : est.mira !== undefined ? lim(est.mira, -1.2, 1.2) : this.miraY * idle + this.curva * .9 * am) - this.miraA) * (1 - Math.exp(-dt * 4.5));
    const cobra = acc === 'cobrar' ? Math.exp(-this.tAcc * 1.6) * Math.sin(this.tAcc * 21) * .28 * suave(0, .25, this.tAcc) : 0, bebe = acc === 'beber' ? (Math.sin(this.t * 17) * .5 + .5) * suave(.3, .9, this.tAcc) : 0, y = this.miraA - this.curva * .2, rz = -this.incl * .75;
    // giro absoluto del cuello repartido entre las vértebras; la cabeza va estable
    const cu = P.cuello * am + S.cu + this.w[0] * am * .045 * Math.cos(TAU * 2 * (f - .1)) + wg * am * .10 * Math.cos(TAU * (f - .30)) + Math.sin(this.t * .7 + this.sem) * .02 * idle, dN = lim(cu - cabeceoDe('tor2') * .9, -.9, 1.9), kc = galgo ? [.34, .33, .33] : [.4, .35, .25];
    hijo('cue1', 'tor2', dN * kc[0], y * .28, rz * .3); hijo('cue2', 'cue1', dN * kc[1], y * .28, rz * .3); hijo('cue3', 'cue2', dN * kc[2], y * .22, rz * .2);
    const hd = galgo ? P.cuello * am * .12 + S.cu * .35 + S.ca : S.ca + S.cu * .25 + .10 * am; hijo('cabeza', 'cue3', lim(hd - cu + bebe * .05, -1.15, 1.0), y * .22 + cobra, rz * .2 + cobra * .3 - this.f.r * .6 + this.f.sac * .45 * Math.sin(this.t * 33 + 1.2));
    if (q.mandibula) { const jad = galgo ? S.lengua : 0, jr = Math.sin(this.resp); hijo('mandibula', 'cabeza', lim(S.boca + jad * .05 * jr + bebe * .08, 0, .62), 0, 0);
      if (q.lengua1) { hijo('lengua1', 'mandibula', -.03 * jad, 0, 0); hijo('lengua2', 'lengua1', .16 * jad + bebe * .3, 0, .05 * jad); hijo('lengua3', 'lengua2', .75 * jad + jad * .08 * jr + bebe * .5, 0, 0); this.b.lengua2.position.z = this.loc.lengua2.z + .032 * jad; this.b.lengua3.position.z = this.loc.lengua3.z + .018 * jad; } }
    // orejas: muelle con el movimiento vertical
    const h = Math.min(dt, .02), ay = lim((this.asienta[2] - this.dyA) / Math.max(dt, .004), -2, 2); this.dyA = this.asienta[2]; this.oreV += ((-ay * .35 * am - this.oreP) * 180 - this.oreV * 14) * h; this.oreP += this.oreV * h; const op = lim(this.oreP, -.4, .4) + this.f.sac * .55 * Math.sin(this.t * 33 + 2), oi = Math.max(0, Math.sin(this.t * 1.3 + this.sem * 2) - .93) * 5 * idle, o = S.ore;
    for (const [L, s] of [['I', 1], ['D', -1]]) if (q['oreja1' + L]) {
      if (galgo) { hijo('oreja1' + L, 'cabeza', -.38 * o + op * .5 + am * wg * .10, s * (.25 * o + oi * .2), s * .18 * o); hijo('oreja2' + L, 'oreja1' + L, -.10 * o + op, 0, s * (.12 * o - am * wg * .12)); }
      else { const atr = lim(-o, 0, 1), alza = lim(o, 0, 1); hijo('oreja1' + L, 'cabeza', mezcla(-.55, .35, alza) - atr * .45 + op * .25 + oi * .15, s * (alza * .35 + oi * .4), -s * .10 * alza); hijo('oreja2' + L, 'oreja1' + L, -.10 * (1 - alza) + op * .5, 0, 0); if (q['oreja3' + L]) hijo('oreja3' + L, 'oreja2' + L, -.06 + op * .6, 0, 0); }
    }
    // cola: timón en las curvas, balanceo elástico
    const ct = P.cola * am + S.cola, cl = S.colaL - this.curva * 1.1 + (ob ? Math.sin(this.t * 13) * .55 * lim(1.6 - this.v * .3, 0, 1) : acc === 'jadear' || acc === 'volver' || acc === 'idle' ? Math.sin(this.t * 3.1) * .10 : 0) + this.f.sac * .5 * Math.sin(this.t * 33 - 5) + (acc === 'tirar' ? Math.sin(this.t * 8) * .06 : 0) + this.w[0] * am * .10 * Math.cos(TAU * f);
    this.colaV += ((cl - this.colaY) * 70 - this.colaV * 11) * h; this.colaY += this.colaV * h; let pa = 'pelvis'; const cp = cabeceoDe('pelvis');
    for (let i = 1; i <= 7 && q['cola' + i]; i++) { hijo('cola' + i, pa, ct * (i < 3 ? .34 : .10) * (i > 4 ? -.3 : 1) - (i === 1 ? cp * .75 : 0) + wg * am * .16 * Math.cos(TAU * (f - .55 - i * .07)) * (i / 5), -this.colaY * (.16 + .03 * i), 0); pa = 'cola' + i; }
  }
  aplica(dt) { // de giros en el marco a giros locales de cada hueso, con tope de velocidad angular (nada salta)
    const q = this.q, b = this.b, pd = this.padre, tope = 24.9 * Math.PI / 180 * dt * 60; for (const n in b) { const pa = pd[n], o = b[n].quaternion; if (pa) _q2.copy(q[pa]).invert().multiply(q[n]); else _q2.copy(q[n]); if (dt > 0) o.rotateTowards(_q2, tope); else o.copy(_q2); }
    b.cuerpo.position.copy(this.p.cuerpo);
  }
}
const _cero = [0, 1.6, 1.6, 0]; let _t, _Yy, _Zz, _p, _W, _q2, _q3, _q4, _qe, _qg, _e, _v0, _v1, _v2, _a, _b, _c, _d, _g, _h, _l, _m, _n, _X, _m1, _m2, _x1, _y1, _z1;
function prepara(THREE) {
  if (T3) return; T3 = THREE; preparaVec(); const Q = () => new T3.Quaternion(), V = () => new T3.Vector3(); _p = V(); _t = V(); _Yy = new T3.Vector3(0, 1, 0); _Zz = new T3.Vector3(0, 0, 1); _W = [Q(), Q(), Q(), Q(), Q()]; _q2 = Q(); _q3 = Q(); _q4 = Q(); _qe = Q(); _qg = Q(); _e = new T3.Euler(0, 0, 0, 'YXZ');
  _v0 = V(); _v1 = V(); _v2 = V(); _a = V(); _b = V(); _c = V(); _d = V(); _g = V(); _h = V(); _l = V(); _m = V(); _n = V(); _X = new T3.Vector3(1, 0, 0); _m1 = new T3.Matrix4(); _m2 = new T3.Matrix4(); _x1 = V(); _y1 = V(); _z1 = V();
}
// giro que lleva un hueso desde su dirección de reposo r a la dirección u, sin torsión respecto al eje lateral
function orienta(q, r, u, lat) {
  let y = _y1.copy(r).normalize(), x = _x1.set(1, 0, 0); x.addScaledVector(y, -x.dot(y)).normalize(); _m1.makeBasis(x, y, _z1.crossVectors(x, y)).transpose();
  y = _y1.copy(u); x = _x1.copy(lat); x.addScaledVector(y, -x.dot(y)).normalize(); _m2.makeBasis(x, y, _z1.crossVectors(x, y)); q.setFromRotationMatrix(_m2.multiply(_m1));
}
// esqueletos de reposo (copia de los GLB, para el respaldo sin descargas)
const ESQ={galgo:{"J":{"cuerpo":[0.0,0.648,-0.08],"lum1":[0.0,0.64,-0.185],"pelvis":[0.0,0.618,-0.285],"tor1":[0.0,0.64,0.03],"tor2":[0.0,0.625,0.13],"cue1":[0.0,0.615,0.225],"cue2":[0.0,0.705,0.3],"cue3":[0.0,0.78,0.348],"cabeza":[0.0,0.842,0.385],"mandibula":[0.0,0.8092,0.4292],"lengua1":[0.0,0.7846,0.4875],"lengua2":[0.0,0.7614,0.5746],"lengua3":[0.0,0.7552,0.6009],"cola1":[0.0,0.612,-0.352],"cola2":[0.0,0.56,-0.402],"cola3":[0.0,0.49,-0.436],"cola4":[0.0,0.41,-0.454],"cola5":[0.0,0.33,-0.464],"cola6":[0.0,0.258,-0.482],"cola7":[0.0,0.205,-0.52],"oreja1I":[0.032,0.864,0.415],"oreja2I":[0.055,0.8947,0.3974],"escI":[0.034,0.64,0.15],"humI":[0.056,0.492,0.268],"radI":[0.06,0.354,0.162],"carI":[0.056,0.138,0.176],"dedI":[0.056,0.04,0.19],"femI":[0.05,0.572,-0.288],"tibI":[0.064,0.392,-0.18],"metI":[0.058,0.186,-0.326],"dedpI":[0.057,0.042,-0.316],"oreja1D":[-0.032,0.864,0.415],"oreja2D":[-0.055,0.8947,0.3974],"escD":[-0.034,0.64,0.15],"humD":[-0.056,0.492,0.268],"radD":[-0.06,0.354,0.162],"carD":[-0.056,0.138,0.176],"dedD":[-0.056,0.04,0.19],"femD":[-0.05,0.572,-0.288],"tibD":[-0.064,0.392,-0.18],"metD":[-0.058,0.186,-0.326],"dedpD":[-0.057,0.042,-0.316]},"padre":{"cuerpo":null,"lum1":"cuerpo","pelvis":"lum1","tor1":"cuerpo","tor2":"tor1","cue1":"tor2","cue2":"cue1","cue3":"cue2","cabeza":"cue3","mandibula":"cabeza","lengua1":"mandibula","lengua2":"lengua1","lengua3":"lengua2","cola1":"pelvis","cola2":"cola1","cola3":"cola2","cola4":"cola3","cola5":"cola4","cola6":"cola5","cola7":"cola6","oreja1I":"cabeza","oreja2I":"oreja1I","escI":"tor2","humI":"escI","radI":"humI","carI":"radI","dedI":"carI","femI":"pelvis","tibI":"femI","metI":"tibI","dedpI":"metI","oreja1D":"cabeza","oreja2D":"oreja1D","escD":"tor2","humD":"escD","radD":"humD","carD":"radD","dedD":"carD","femD":"pelvis","tibD":"femD","metD":"tibD","dedpD":"metD"},"orden":["cuerpo","lum1","pelvis","tor1","tor2","cue1","cue2","cue3","cabeza","mandibula","lengua1","lengua2","lengua3","cola1","cola2","cola3","cola4","cola5","cola6","cola7","oreja1I","oreja2I","escI","humI","radI","carI","dedI","femI","tibI","metI","dedpI","oreja1D","oreja2D","escD","humD","radD","carD","dedD","femD","tibD","metD","dedpD"],"ex":{"anilla":[0.0064,0.7815,0.2727],"boca":[0.0,0.7573,0.5942],"nariz":[0.0,0.7655,0.6283],"oreja":[0.066,0.8637,0.3226],"cola":[0.0,0.186,-0.572]},"dedo":0.05,"escala":1},liebre:{"J":{"cuerpo":[0.0,0.215,-0.045],"lum1":[0.0,0.222,-0.095],"pelvis":[0.0,0.212,-0.15],"tor1":[0.0,0.205,0.01],"tor2":[0.0,0.195,0.055],"cue1":[0.0,0.2,0.098],"cue2":[0.0,0.218,0.122],"cue3":[0.0,0.235,0.14],"cabeza":[0.0,0.25,0.155],"cola1":[0.0,0.205,-0.194],"cola2":[0.0,0.211,-0.216],"oreja1I":[0.0088,0.2656,0.1704],"oreja2I":[0.016,0.303,0.1633],"oreja3I":[0.021,0.3367,0.156],"escI":[0.012,0.22,0.045],"humI":[0.026,0.165,0.094],"radI":[0.028,0.112,0.04],"carI":[0.025,0.03,0.055],"dedI":[0.025,0.01,0.066],"femI":[0.026,0.203,-0.155],"tibI":[0.04,0.135,-0.068],"metI":[0.036,0.055,-0.172],"dedpI":[0.036,0.011,-0.096],"oreja1D":[-0.0088,0.2656,0.1704],"oreja2D":[-0.016,0.303,0.1633],"oreja3D":[-0.021,0.3367,0.156],"escD":[-0.012,0.22,0.045],"humD":[-0.026,0.165,0.094],"radD":[-0.028,0.112,0.04],"carD":[-0.025,0.03,0.055],"dedD":[-0.025,0.01,0.066],"femD":[-0.026,0.203,-0.155],"tibD":[-0.04,0.135,-0.068],"metD":[-0.036,0.055,-0.172],"dedpD":[-0.036,0.011,-0.096]},"padre":{"cuerpo":null,"lum1":"cuerpo","pelvis":"lum1","tor1":"cuerpo","tor2":"tor1","cue1":"tor2","cue2":"cue1","cue3":"cue2","cabeza":"cue3","cola1":"pelvis","cola2":"cola1","oreja1I":"cabeza","oreja2I":"oreja1I","oreja3I":"oreja2I","escI":"tor2","humI":"escI","radI":"humI","carI":"radI","dedI":"carI","femI":"pelvis","tibI":"femI","metI":"tibI","dedpI":"metI","oreja1D":"cabeza","oreja2D":"oreja1D","oreja3D":"oreja2D","escD":"tor2","humD":"escD","radD":"humD","carD":"radD","dedD":"carD","femD":"pelvis","tibD":"femD","metD":"tibD","dedpD":"metD"},"orden":["cuerpo","lum1","pelvis","tor1","tor2","cue1","cue2","cue3","cabeza","cola1","cola2","oreja1I","oreja2I","oreja3I","escI","humI","radI","carI","dedI","femI","tibI","metI","dedpI","oreja1D","oreja2D","oreja3D","escD","humD","radD","carD","dedD","femD","tibD","metD","dedpD"],"ex":{"boca":[0.0,0.2179,0.2371],"nariz":[0.0,0.2244,0.2465],"oreja":[0.0235,0.3707,0.1479],"cola":[0.0,0.224,-0.244]},"dedo":0.0225,"escala":0.5}};
// ===================== PELAJE (calculado en el sombreador a partir de la postura de reposo: sin texturas) =====================
export const PELAJES = ['barcino', 'negro', 'canela', 'blanco', 'berrendo'];
const RUIDO = `
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){return vn(p)*.55+vn(p*2.1+7.)*.3+vn(p*4.3+3.)*.15;}`;
const PELO_GALGO = `
vec3 barcino(vec3 p,float s){
  vec3 q=vec3(abs(p.x)*.6,p.y,p.z);float n=fb(p*8.+s*13.);
  float pata=smoothstep(.40,.30,p.y),cue=smoothstep(.66,.74,p.y)*smoothstep(.15,.25,p.z),cab=smoothstep(.36,.42,p.z)*step(.7,p.y);
  float c=mix(p.z*1.02+p.y*.22,p.y*1.15+p.z*.35,pata);c=mix(c,p.y*.75+p.z*.62,cue);
  // vetas finas, rotas y de poco contraste sobre fondo canela
  float g=fb(q*vec3(16.,9.,16.)+s*19.),v=vn(vec3(c*165.+(n-.5)*19.+(g-.5)*9.,q.y*13.+s*7.,q.x*20.)),w=vn(vec3(c*310.+(n-.5)*30.,q.y*24.,q.x*30.+s*3.)),z=vn(p*7.+s*31.);
  float f=(smoothstep(.50,.78,v+(z-.5)*.45)*.75+smoothstep(.58,.85,w+(z-.5)*.3)*.35)*(1.-.55*cab)*(1.-.35*pata);
  vec3 b=mix(vec3(.265,.128,.048),vec3(.375,.200,.085),vn(p*6.+s)*.7+n*.3);b=mix(b,vec3(.15,.074,.031),smoothstep(.60,.70,p.y)*.45*(1.-cab));b=mix(b,vec3(.42,.27,.14),smoothstep(.42,.20,p.y)*.35);
  return mix(b,vec3(.070,.036,.018),clamp(f,0.,1.)*.62);
}
vec3 pelo(vec3 p,vec4 rb,int t,float s,out float bl){
  bl=0.;vec3 c;float n=fb(p*6.+s*3.),pie=smoothstep(.10,.05,p.y+.03*(n-.5)*2.);
  if(t==0){c=barcino(p,s);c=mix(c,vec3(.018,.012,.010),smoothstep(.30,.95,rb.r+(n-.5)*.3)*.88);c=mix(c,vec3(.55,.40,.26),rb.b*.42);}
  else if(t==1){c=mix(vec3(.0085,.0080,.0085),vec3(.020,.015,.012),n);float e=smoothstep(.55,.70,rb.b+(n-.5)*.7)*step(.30,p.y)*smoothstep(.62,.50,p.y)*step(.18,p.z);c=mix(c,vec3(.62,.58,.53),e*step(.35,fract(s*3.7)));bl=e*step(.35,fract(s*3.7));}
  else if(t==2){c=mix(vec3(.36,.160,.052),vec3(.47,.235,.090),n);c=mix(c,vec3(.60,.42,.26),rb.b*.55);c=mix(c,vec3(.025,.016,.012),smoothstep(.45,1.,rb.r+(n-.5)*.3)*.75);}
  else if(t==3){c=mix(vec3(.70,.66,.60),vec3(.80,.77,.72),n);bl=1.;c=mix(c,vec3(.52,.36,.24),smoothstep(.64,.70,vn(p*3.6+s*17.))*.35*step(.45,p.y));}
  else{c=vec3(.78,.75,.70);bl=1.;float m=vn(vec3(p.x*3.+s*7.,p.y*3.6,p.z*3.9)+s*23.)+.10*(fb(p*24.)-.5),k=smoothstep(.505,.535,m)*step(.24,p.y);
    float cab=smoothstep(.80,.83,p.y+.02*(n-.5))*step(.33,p.z)*smoothstep(.006,.014,abs(p.x)+.012*rb.r*(-1.)+.004*(n-.5));k=max(k,cab*(1.-smoothstep(.25,.6,rb.r)));k*=1.-smoothstep(.5,.9,rb.b)*.8;
    int o=int(floor(fract(s*5.31)*3.));vec3 d=o==0?barcino(p,s):o==1?vec3(.011,.010,.010):mix(vec3(.38,.175,.060),vec3(.48,.25,.10),n);c=mix(c,d,k);bl=1.-k;}
  if(t==0||t==2){float q=fract(s*7.13);float w=pie*step(.4,q)+smoothstep(.45,.75,rb.b+(n-.5)*.5)*step(.30,p.y)*smoothstep(.60,.48,p.y)*step(.2,p.z)*step(.55,q);c=mix(c,vec3(.72,.68,.62),clamp(w,0.,1.));bl=clamp(w,0.,1.);if(q>.4)c=mix(c,vec3(.72,.68,.62),rb.a);}
  return c;
}`;
const PELO_LIEBRE = `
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
function creaPiel(THREE, tipo, o) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .72, metalness: 0 });
  const U = { uTipo: { value: o.tipo | 0 }, uSem: { value: o.sem }, uCol: { value: new THREE.Color(o.color) }, uResp: { value: 0 }, uPiel: { value: 0 } }; m.userData.U = U;
  const liebre = tipo === 'liebre';
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 _ra;attribute vec4 _rb;varying vec4 vA;varying vec4 vB;varying vec3 vR;varying vec3 vNR;uniform float uResp;uniform float uPiel;`)
      .replace('#include <begin_vertex>', `vA=_ra;vB=_rb;vR=position;vNR=normal;vec3 transformed=position;
if(_ra.a<.1){${liebre ? 'float k=smoothstep(-.02,.05,position.z)*smoothstep(.16,.10,position.z)*step(.08,position.y);transformed+=normal*uResp*k*.003;' : 'float k=smoothstep(-.12,.02,position.z)*smoothstep(.17,.08,position.z)*smoothstep(.34,.42,position.y)*step(position.y,.70);transformed+=normal*uResp*k*.006;float ks=smoothstep(.02,.16,position.z)*smoothstep(.50,.36,position.y)*step(.30,position.y)+.6*smoothstep(-.12,-.22,position.z)*smoothstep(.40,.48,position.y)*smoothstep(.62,.55,position.y)*smoothstep(.03,.07,abs(position.x));transformed.y+=uPiel*ks;'}}if(_ra.a>.4&&_ra.a<.6||_ra.a>.95)transformed.y+=uPiel*.9;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
#define TAU_ 6.2831853
varying vec4 vA;varying vec4 vB;varying vec3 vR;varying vec3 vNR;uniform int uTipo;uniform float uSem;uniform vec3 uCol;float gRug;float gAlt;float gMet;float gBr;${RUIDO}${liebre ? PELO_LIEBRE : PELO_GALGO}`)
      .replace('#include <color_fragment>', `
vec3 p=vR;float det=clamp(1.6-length(fwidth(p))*${liebre ? '900.' : '420.'},0.,1.),bl;gRug=.72;gAlt=0.;gMet=0.;gBr=0.;float zo=vA.a;vec3 cc;
if(zo<.12){
  cc=pelo(p,vB,uTipo,uSem,bl);
  // hebras: el pelo va hacia atrás y hacia abajo
  vec3 e=vec3(p.x*620.,p.y*430.+p.z*170.,p.z*120.-p.y*90.);float he=vn(e)*.65+vn(e*2.3+5.)*.35;cc*=1.+(he-.5)*.42*det;gAlt=(he-.5)*${liebre ? '.0011' : '.00042'}*det;
  ${liebre ? '' : `float cos_=smoothstep(-.10,-.02,p.z)*smoothstep(.15,.08,p.z)*smoothstep(.36,.44,p.y)*smoothstep(.65,.58,p.y);gAlt+=.0011*cos_*sin((p.z+p.y*.42)*TAU_/.030);cc*=1.+.05*cos_*sin((p.z+p.y*.42)*TAU_/.030);`}
  float ne=vA.g,ro=vA.b;cc=mix(cc,mix(vec3(.30,.125,.095),vec3(.42,.20,.16),bl),ro*.75);cc=mix(cc,vec3(.0085,.0075,.0075),ne);gRug=mix(.70,.34,smoothstep(.6,1.,ne));if(ne>.8)gAlt+=(vn(p*900.)-.5)*.0004*det;
  if(ro>.75&&vB.a<.01&&p.z>.45){cc=vec3(.20,.045,.040);gRug=.25;}
  gBr=(1.-ne)*${liebre ? '.55' : '.32'};cc*=mix(.42,1.,vA.r);
}else if(zo<.37){ // ojo
  float k=vB.r;float ir=smoothstep(${liebre ? '.55,.60' : '.72,.76'},k),pu=smoothstep(${liebre ? '.80,.84' : '.885,.905'},k);cc=mix(vec3(.030,.018,.014),${liebre ? 'vec3(.115,.048,.012)' : 'vec3(.105,.040,.011)'}*(.6+.8*vn(p*1500.)),ir);cc=mix(cc,vec3(.002),pu);gRug=.06;
}else if(zo<.62){ // collar ancho de cuero, con ribete
  float r=vn(p*420.);cc=uCol*(.62+.18*r);gRug=.52;gAlt=(r-.5)*.00022*det;cc*=mix(.6,1.,vA.r);
}else if(zo<.87){cc=vec3(.46,.130,.120)*(.8+.4*vn(p*700.));gRug=.28;}
else{cc=vec3(.55,.53,.48);gRug=.28;gMet=1.;}
diffuseColor.rgb=cc;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRug;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gMet;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);vec3 r1=cross(sy,normal),r2=cross(normal,sx);float dt_=dot(sx,r1)*faceDirection;vec3 gr=sign(dt_)*(dFdx(gAlt)*r1+dFdy(gAlt)*r2);normal=normalize(abs(dt_)*normal-gr);
float fr=1.-saturate(dot(normal,normalize(vViewPosition)));diffuseColor.rgb*=1.+gBr*fr*fr*fr*1.6;diffuseColor.rgb+=gBr*.035*fr*fr*fr;}`);
  };
  m.customProgramCacheKey = () => 'piel_' + tipo; return m;
}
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
    const f = .62 + .34 * v * (1 - .25 * corre), ap = mezcla(.62, .36, corre); if (anda) this.fase = frac(this.fase + f * dt); const montado = seg(S, 'mon', acc === 'montado' ? 1 : 0, dt, 14), F = this.fase, agacha = seg(S, 'ag', acc === 'agachado' ? 1 : 0, dt, 5), ten = seg(S, 'ten', lim(est.tension || 0, 0, 1), dt, 9), fat = lim(est.fatiga || 0, 0, 1), paso2 = Math.cos(TAU * 2 * (F - .30));
    // tronco
    const lado = Math.sin(TAU * (F + .04)) * .022 * am + Math.sin(t * .4) * .012 * (1 - am), baja = seg(S, 'baja', 0, dt, 5) || 0; c.p.cadera.copy(c.J.cadera); c.p.cadera.x = lado; c.p.cadera.y += suelo(0, 0) - .022 + am * (.016 * paso2 - .012 - .035 * corre) - agacha * .36; c.p.cadera.z += -.02 * agacha - ten * .05 + .03 * corre;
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
