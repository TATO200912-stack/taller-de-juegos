// ===================== MOTOR DE MARCHA (sin clips: todo se calcula en cada fotograma) =====================
// Marco de trabajo: posición del animal + rumbo visual. +z delante, +y arriba, +x izquierda. Giro +x = el morro baja / la pata va atrás.
let T3 = null;
const TAU = Math.PI * 2, G = 9.81;
const lim = (x, a, b) => x < a ? a : x > b ? b : x, mezcla = (a, b, t) => a + (b - a) * t, frac = x => x - Math.floor(x);
const suave = (a, b, x) => { const t = lim((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const dAng = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
const campana = (s, c = .5) => { const x = s < c ? s / c * .5 : .5 + (s - c) / (1 - c) * .5; return Math.sin(Math.PI * x) ** 1.5; };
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
const NEUTRO = { dy: 0, cab: 0, flex: 0, mz: 0, pz: 0, mx: 0, px: 0, am: 0, at: 0, cu: 0, ca: 0, boca: 0, lengua: 0, cola: 0, colaL: 0, ore: 0, resp: .25 };
const POSTURA = {
  galgo: {
    idle: { resp: .25 }, alerta: { cu: -.20, ca: .05, ore: 1, cola: .35, dy: .006, resp: .15, mz: .01 },
    andar: { resp: .3 }, trotar: { resp: .5 }, galopar: { resp: .6 }, volver: { boca: .20, lengua: .65, resp: 1, cola: .25, cu: .08 },
    atraillado: { cu: -.02, resp: .3, cola: .05 },
    tirar: { dy: -.030, cab: .05, mz: -.05, pz: -.10, cu: .20, ca: -.16, ore: 1, cola: .55, resp: .8, boca: .10 },
    beber: { dy: -.060, cab: .20, mz: .075, mx: .035, cu: 1.42, ca: .30, boca: .10, lengua: .55, resp: .2, cola: -.03 },
    jadear: { boca: .34, lengua: 1, resp: 1, cu: .10, ca: -.10, cola: -.02, dy: -.006 },
    cobrar: { dy: -.050, cab: .13, mz: .03, mx: .02, cu: .98, ca: .34, boca: .26, resp: .8, cola: .30 },
    tumbado: { dy: -.325, cab: -.02, flex: .12, mz: .175, mx: .012, am: -1.42, pz: .235, px: .055, at: -1.36, cu: -.05, ca: .04, cola: .75, colaL: .35, resp: .3 },
    lanzar: { dy: -.055, cab: .10, cu: .42, ca: -.10, boca: .42, cola: .25, resp: .5 },
    derrapar: { dy: -.075, cab: -.13, flex: .42, mz: .10, pz: .13, mx: .035, px: .040, cu: -.10, ca: .08, cola: .55, resp: .6 },
    saltar: { cu: .10, cola: .35, resp: .5 },
  },
  liebre: {
    idle: { dy: -.040, cab: -.13, flex: .55, pz: .095, at: -1.22, resp: .8, ore: .75 },
    alerta: { dy: -.018, cab: -.42, flex: .35, pz: .085, at: -1.20, cu: -.10, ca: .30, resp: .6, ore: 1 },
    encamada: { dy: -.128, cab: .05, flex: .30, mz: .030, am: -1.15, pz: .120, at: -1.40, px: .012, cu: .62, ca: -.52, ore: -1, resp: .35 },
    galopar: { ore: -.25, resp: 1 }, quiebro: { dy: -.045, cab: -.05, flex: .30, mz: .03, pz: .05, mx: .025, px: .040, ore: -.5, resp: 1 }, saltar: { ore: -.6 },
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
    this.fase = frac(semilla * .618); this.w = [1, 0, 0]; this.amp = 0; this.v = 0; this.giro = 0; this.incl = 0; this.pend = 0; this.tanP = 0; this.hund = 0; this.yaw = null; this.pos = new T3.Vector3(); this.extra = new T3.Vector3(); this.t = semilla * 3.7; this.sem = semilla;
    this.S = { ...NEUTRO }; this.dS = {}; this.acc = ''; this.antes = ''; this.tAcc = 0; this.curva = 0; this.aire = 0; this.vy = 0; this.miraT = 0; this.miraA = 0; this.miraY = 0; this.sinMover = 0; this.oreV = 0; this.oreP = 0; this.colaY = 0; this.colaV = 0; this.par = null; this.resp = semilla; this.dyA = 0;  this.cy = 1; this.sy = 0; this.qx = 0; this.qz = 0; this.yawO = 0; this.asienta = [0, 0, 0]; this.anda = false; this.acel = 0; this.vAnt = 0; this.asp = [0, 0]; this.mano = azar(semilla * 3.1) < .5 ? -1 : 1; this.ritmo = .965 + .07 * azar(semilla * 5.3 + 1); this.brio = .93 + .14 * azar(semilla * 9.7 + 2);
  }
  // altura del terreno en el marco del animal
  suelo(x, z) {
    if (!this.H) return z * this.tanP;
    const c = this.cy, s = this.sy; return this.H(this.pos.x + x * c + z * s, this.pos.z - x * s + z * c) - this.pos.y;
  }
  aMarco(w, o) { const dx = w.x - this.qx, dz = w.z - this.qz; return o.set(dx * this.cy - dz * this.sy, w.y - this.pos.y, dx * this.sy + dz * this.cy); }
  aMundo(m, o) { return o.set(this.qx + m.x * this.cy + m.z * this.sy, m.y + this.pos.y, this.qz - m.x * this.sy + m.z * this.cy); }

  actualizar(objeto, dentro, est, dt) {
    dt = lim(dt || 0, 0, .1); const n = dt > 1 / 45 ? Math.ceil(dt * 60) : 1;
    const p1 = objeto.position, e = objeto.quaternion, yaw1 = Math.atan2(2 * (e.x * e.z + e.w * e.y), 1 - 2 * (e.x * e.x + e.y * e.y));
    if (this.yaw === null) { this.pos.copy(p1); this.yaw = this.yawO = yaw1; this.ini = true; }
    const reini0 = this.ini; let reini = reini0; const p0 = _v0.copy(this.pos), y0 = this.yawO; if (p0.distanceTo(p1) > 2.5 + (est.vel || 0) * dt * 4) { p0.copy(p1); this.pos.copy(p1); this.yaw = this.yawO = yaw1; this.ini = reini = true; this.extra.set(0, 0, 0); }
    for (let i = 1; i <= n; i++) { const k = i / n; this.paso(_v1.copy(p0).lerp(p1, k), y0 + dAng(yaw1 - y0) * k, est, dt / n); }
    dentro.rotation.y = dAng(this.yaw - yaw1); this.aplica(reini ? 0 : dt);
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
    let acc = est.accion || 'idle'; if (acc === 'tumbarse') acc = 'tumbado'; if (!this.P[acc]) acc = v > .2 ? 'galopar' : 'idle'; if (acc !== this.acc) { this.antes = this.acc; this.acc = acc; this.tAcc = 0; } this.tAcc += dt;
    const fat = lim(est.fatiga || 0, 0, 1), marcha = v > (galgo ? .12 : .10);
    // vuelo: lo da la altura sobre el terreno o, si no se conoce, el propio gesto de saltar
    const alto = this.H ? pos.y - this.H(pos.x, pos.z) : 0; this.vy += ((dt > 0 ? dyw / h : 0) - this.vy) * (1 - Math.exp(-dt * 18)); const ts = this.tAcc / .55;
    let aire = alto > .06 ? 1 : 0, tuck = lim(.5 - this.vy * .16, 0, 1); if (acc === 'saltar' && !this.H) { aire = ts > .18 && ts < .82 ? 1 : 0; tuck = lim(ts, 0, 1); }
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
    this.frec = P.f; const Tc = 1 / P.f, duty = [0, 1].map(k => Math.min(P.ap[k], M.recorrido[k] * (1 - .12 * fat) * P.f / Math.max(v, .05)));
    // --- posturas (muelle suave, nunca a saltos)
    const obj = this.P[acc], seg = acc === 'lanzar' || acc === 'derrapar' || acc === 'quiebro' ? 13 : acc === 'tumbado' ? 3.6 : this.antes === 'encamada' ? 15 : 7, quieta = marcha && !(acc === 'derrapar' || acc === 'quiebro' || acc === 'lanzar');
    for (const c in S) { let o = obj[c] !== undefined ? obj[c] : NEUTRO[c]; if (quieta && (c === 'am' || c === 'at' || c === 'pz' || c === 'mz' || c === 'mx' || c === 'px' || c === 'dy' || c === 'flex' || c === 'cab')) o = 0; if (galgo && (c === 'boca' || c === 'lengua')) o = Math.max(o, fat * (c === 'boca' ? .30 : .9) * (v > 5 ? .6 : 1)); if (c === 'resp') o = Math.max(o, fat); const ks = 1 - Math.exp(-dt * seg); this.dS[c] = (this.dS[c] || 0) + ((o - S[c]) - (this.dS[c] || 0)) * Math.min(1, ks * 2.2); S[c] += this.dS[c] * ks; }
    // --- cuerpo: giro + = hacia +x, el cuerpo cae hacia dentro de la curva
    const incl = lim(Math.atan(v * this.giro / G), -.62, .62) * (galgo ? .92 : 1); this.incl += (-incl - this.incl) * (1 - Math.exp(-dt * 11));
    this.curva += (lim(this.giro * .16, -.60, .60) - this.curva) * (1 - Math.exp(-dt * 11));
    this.resp += dt * mezcla(1.6, 17, S.resp * S.resp) * (galgo ? 1 : 1.4); const ra = Math.sin(this.resp), idle = 1 - am;
    const peso = galgo ? Math.sin(this.t * .55 + this.sem) * idle * (acc === 'idle' || acc === 'alerta' || acc === 'jadear' || acc === 'atraillado' ? 1 : .15) : 0;
    const flex = P.flex * am * Math.cos(TAU * (f - this.par.ff)) * (1 - S.flex * .4) + S.flex + .30 * this.asp[1] + .18 * this.asp[0] + (acc === 'tirar' ? Math.sin(this.t * 5.3) * .05 : 0);
    const cab = P.cab * am * Math.cos(TAU * (f - this.par.fc)) + S.cab + this.aire * (tuck - .5) * .5 - .11 * this.asp[1] - .05 * this.asp[0];
    let dy = P.dy * am + P.bote * am * Math.cos(TAU * 2 * (f - this.par.fb)) * (1 - S.flex * .3) + S.dy + ra * .0012 * E;
    if (acc === 'saltar' && !this.H) dy += .30 * E * Math.sin(Math.PI * lim((ts - .1) / .8, 0, 1)) * (ts < 1 ? 1 : 0);
    const lado = .010 * E * peso + P.ondula * am * .10 * Math.cos(TAU * (f - .25)); this.asienta = [flex, cab, dy];
    // si una pata apoyada no llega, el cuerpo baja lo justo
    const tope = this.hund + dt * .75 * E * (1 + v * .06); let baja = Math.max(0, this.hund - dt * .35 * E); this.tronco(flex, cab, dy - baja, lado, P, f, am);
    this.piernas(P, duty, Tc, dt, marcha, aire, tuck, S, acc);
    for (let it = 0; it < 3; it++) {
      let falta = 0; for (const c of this.patas) if (c.apoyo) { this.coloca(c, S, false); falta = Math.max(falta, c.falta); } if (falta < .0004) break;
      const lb = Math.min(.12 * E, baja + falta * 1.2, tope); if (lb <= baja) break; baja = lb; this.tronco(flex, cab, dy - baja, lado, P, f, am);
    }
    this.hund = baja; for (const c of this.patas) { if (c.modo === 1) this.oscila(c, S); else this.coloca(c, S, true); if (c.apoyo && c.falta > (c.dmax * .035 + .022 * E) && marcha && c.fa > .5) { this.levanta(c); c.espera = true; } }
    this.anda = marcha; this.adornos(P, S, f, am, dt, est, acc, wg);
  }

  tronco(flex, cab, dy, lado, P, f, am) {
    const q = this.q, p = this.p, J = this.J, k = this.tipo === 'galgo' ? 1 : 1.12, cu = this.curva, on = P.ondula * am * Math.cos(TAU * (f - .1)); this.base = -this.pend * .88 + cab;
    const eul = (x, y, z) => _q2.setFromEuler(_e.set(x, y, z, 'YXZ')), hijo = (n, pa, x, y, z) => { _v2.copy(this.loc[n]).applyQuaternion(q[pa]); p[n].copy(p[pa]).add(_v2); q[n].copy(q[pa]).multiply(eul(x, y, z)); };
    // el cuerpo se inclina alrededor del punto de apoyo
    q._lean.setFromEuler(_e.set(0, 0, this.incl, 'YXZ')); p.cuerpo.set(lado, J.cuerpo.y + dy, J.cuerpo.z).applyQuaternion(q._lean); p.cuerpo.y += this.suelo(p.cuerpo.x, p.cuerpo.z);
    q.cuerpo.copy(q._lean).multiply(eul(this.base - flex * .04, cu * .10, on * .2)); const fl = flex > 0 ? flex : flex * .52;
    hijo('lum1', 'cuerpo', -.30 * fl * k, -cu * .26 + on, 0); hijo('pelvis', 'lum1', -.34 * fl * k, -cu * .30 + on, on * .5);
    hijo('tor1', 'cuerpo', .20 * fl * k, cu * .20 - on * .7, 0); hijo('tor2', 'tor1', .17 * fl * k, cu * .20 - on * .7, -on * .5);
  }

  neutro(c, P, S, o) { // punto natural de apoyo de la punta de la pata (marco del animal, sin altura)
    const am = this.amp; return o.set(c.punta.x * mezcla(1, P.ancho[c.del ? 0 : 1], am) + c.s * (c.del ? S.mx : S.px), 0, c.punta.z + (c.del ? S.mz : S.pz) + am * (c.del ? P.desv[0] : P.desv[1]));
  }
  levanta(c) { c.apoyo = false; c.s0.copy(c.pos); c.fi0 = undefined; c.dur = 0; c.fa = 0; this.guarda(c); }
  guarda(c) { c.nb.forEach((n, i) => c.L0[i].copy(this.b[n].quaternion)); }
  pisa(c) { c.apoyo = true; c.espera = false; c.fi0 = undefined; c.dur = 0; c.pos.y = this.suelo(c.pos.x, c.pos.z); this.aMundo(c.pos, c.ancla); }

  piernas(P, duty, Tc, dt, marcha, aire, tuck, S, acc) {
    const galgo = this.tipo === 'galgo', v = this.v, E = this.E, k45 = 1 - Math.exp(-dt * 45); let enAlto = 0; for (const c of this.patas) if (!c.apoyo) enAlto++;
    for (const c of this.patas) {
      const k = c.del ? 0 : 1; if (this.ini) { this.neutro(c, P, S, c.pos); c.toque = this.toques[c.i]; this.pisa(c); }
      c.toque = frac(c.toque + lim(dAng((this.toques[c.i] - c.toque) * TAU) / TAU, -1.7 * dt, 1.7 * dt)); const fi = frac(this.fase - c.toque), D = duty[k]; this.neutro(c, P, S, _n); c.modo = 0;
      if (aire) { // en el aire: manos recogidas al subir y tendidas al caer; pies estirados atrás y luego recogidos
        const m = tuck, tz = c.del ? mezcla(-.02, .13, suave(.35, .95, m)) : mezcla(-.20, .16, suave(.12, .85, m)), ty = c.del ? mezcla(.26, .0, suave(.4, 1, m)) : mezcla(.02, .16, suave(.1, .5, m)) * (1 - suave(.75, 1, m));
        if (c.apoyo) this.levanta(c); const kk = 1 - Math.exp(-dt * 15); c.pos.x += (_n.x - c.pos.x) * kk; c.pos.z += (c.punta.z + tz * E - c.pos.z) * kk; c.pos.y += (ty * E + (this.H ? 0 : this.asienta[2] * .75) - c.pos.y) * kk; c.pl += ((c.del ? 1 - m : m * .8) * .9 - c.pl) * kk; c.tau += ((c.del ? .7 : .9) * (1 - m) - c.tau) * kk; c.fi0 = undefined; c.espera = false; continue;
      }
      if (marcha) {
        if (fi >= D) c.espera = false;
        if (fi < D && !c.espera) {
          if (!c.apoyo) this.pisa(c); this.aMarco(c.ancla, c.pos); c.fa = fi / D; const tr = (c.del ? .62 : .80) * suave(.50, 1.02, c.fa) * mezcla(.5, 1, this.w[2]); c.tau += (tr - c.tau) * k45; c.pl += (0 - c.pl) * k45; continue;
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
        if (!c.apoyo) { if (!c.dur) { c.dur = .24; c.t = 0; c.alzaI = .04 * E; c.s0.copy(c.pos); this.guarda(c); } c.t += dt / c.dur; const s = lim(c.t, 0, 1), kf = lim(c.alzaI / E * 14, .25, 1); if (s >= 1) this.pisa(c); else { c.modo = 1; c.s = s; c.tarda = 1; c.obj.set(_n.x, c.alzaI * .4 * (1 - suave(.4, 1, s)), _n.z); c.fl = !galgo ? null : c.del ? [.08 * kf, mezcla(2.45, 1.85, kf), mezcla(2.95, 2.4, kf), .25 * kf] : [-.12 * kf, mezcla(2.2, 1.75, kf), mezcla(2.45, 2.05, kf), .2 * kf]; } }
      }
    }
    this.ini = false;
  }
  // Vuelo de la pata: de la postura en que despegó a la postura en que va a pisar, flexionando codo-carpo o babilla-corvejón por el camino
  oscila(c, S) {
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
    const st = Math.atan2(this.suelo(c.pos.x, c.pos.z + .06) - this.suelo(c.pos.x, c.pos.z - .06), .12), qd = _q3.setFromAxisAngle(_X, c.tau - st), mcp = _b.copy(c.vp).applyQuaternion(qd).negate().add(c.pos);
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
    this.miraA += ((est.mira !== undefined ? lim(est.mira, -1.2, 1.2) : this.miraY * idle + this.curva * .9 * am) - this.miraA) * (1 - Math.exp(-dt * 4.5));
    const cobra = acc === 'cobrar' ? Math.exp(-this.tAcc * 1.6) * Math.sin(this.tAcc * 21) * .28 * suave(0, .25, this.tAcc) : 0, bebe = acc === 'beber' ? (Math.sin(this.t * 17) * .5 + .5) * suave(.3, .9, this.tAcc) : 0, y = this.miraA - this.curva * .2, rz = -this.incl * .75;
    // giro absoluto del cuello repartido entre las vértebras; la cabeza va estable
    const cu = P.cuello * am + S.cu + this.w[0] * am * .045 * Math.cos(TAU * 2 * (f - .1)) + wg * am * .10 * Math.cos(TAU * (f - .30)) + Math.sin(this.t * .7 + this.sem) * .02 * idle, dN = lim(cu - cabeceoDe('tor2') * .9, -.9, 1.9), kc = galgo ? [.34, .33, .33] : [.4, .35, .25];
    hijo('cue1', 'tor2', dN * kc[0], y * .28, rz * .3); hijo('cue2', 'cue1', dN * kc[1], y * .28, rz * .3); hijo('cue3', 'cue2', dN * kc[2], y * .22, rz * .2);
    const hd = galgo ? P.cuello * am * .12 + S.cu * .35 + S.ca : S.ca + S.cu * .25 + .10 * am; hijo('cabeza', 'cue3', lim(hd - cu + bebe * .05, -1.15, 1.0), y * .22 + cobra, rz * .2 + cobra * .3);
    if (q.mandibula) { const jad = galgo ? S.lengua : 0, jr = Math.sin(this.resp); hijo('mandibula', 'cabeza', lim(S.boca + jad * .05 * jr + bebe * .08, 0, .62), 0, 0);
      if (q.lengua1) { hijo('lengua1', 'mandibula', -.03 * jad, 0, 0); hijo('lengua2', 'lengua1', .16 * jad + bebe * .3, 0, .05 * jad); hijo('lengua3', 'lengua2', .75 * jad + jad * .08 * jr + bebe * .5, 0, 0); this.b.lengua2.position.z = this.loc.lengua2.z + .032 * jad; this.b.lengua3.position.z = this.loc.lengua3.z + .018 * jad; } }
    // orejas: muelle con el movimiento vertical
    const h = Math.min(dt, .02), ay = lim((this.asienta[2] - this.dyA) / Math.max(dt, .004), -2, 2); this.dyA = this.asienta[2]; this.oreV += ((-ay * .35 * am - this.oreP) * 180 - this.oreV * 14) * h; this.oreP += this.oreV * h; const op = lim(this.oreP, -.4, .4), oi = Math.max(0, Math.sin(this.t * 1.3 + this.sem * 2) - .93) * 5 * idle, o = S.ore;
    for (const [L, s] of [['I', 1], ['D', -1]]) if (q['oreja1' + L]) {
      if (galgo) { hijo('oreja1' + L, 'cabeza', -.38 * o + op * .5 + am * wg * .10, s * (.25 * o + oi * .2), s * .18 * o); hijo('oreja2' + L, 'oreja1' + L, -.10 * o + op, 0, s * (.12 * o - am * wg * .12)); }
      else { const atr = lim(-o, 0, 1), alza = lim(o, 0, 1); hijo('oreja1' + L, 'cabeza', mezcla(-.55, .35, alza) - atr * .45 + op * .25 + oi * .15, s * (alza * .35 + oi * .4), -s * .10 * alza); hijo('oreja2' + L, 'oreja1' + L, -.10 * (1 - alza) + op * .5, 0, 0); if (q['oreja3' + L]) hijo('oreja3' + L, 'oreja2' + L, -.06 + op * .6, 0, 0); }
    }
    // cola: timón en las curvas, balanceo elástico
    const ct = P.cola * am + S.cola, cl = S.colaL - this.curva * 1.1 + (acc === 'jadear' || acc === 'volver' || acc === 'idle' ? Math.sin(this.t * 3.1) * .10 : 0) + (acc === 'tirar' ? Math.sin(this.t * 8) * .06 : 0) + this.w[0] * am * .10 * Math.cos(TAU * f);
    this.colaV += ((cl - this.colaY) * 70 - this.colaV * 11) * h; this.colaY += this.colaV * h; let pa = 'pelvis'; const cp = cabeceoDe('pelvis');
    for (let i = 1; i <= 7 && q['cola' + i]; i++) { hijo('cola' + i, pa, ct * (i < 3 ? .34 : .10) * (i > 4 ? -.3 : 1) - (i === 1 ? cp * .75 : 0) + wg * am * .16 * Math.cos(TAU * (f - .55 - i * .07)) * (i / 5), -this.colaY * (.16 + .03 * i), 0); pa = 'cola' + i; }
  }
  aplica(dt) { // de giros en el marco a giros locales de cada hueso, con tope de velocidad angular (nada salta)
    const q = this.q, b = this.b, pd = this.padre, tope = 24 * Math.PI / 180 * dt * 60; for (const n in b) { const pa = pd[n], o = b[n].quaternion; if (pa) _q2.copy(q[pa]).invert().multiply(q[n]); else _q2.copy(q[n]); if (dt > 0) o.rotateTowards(_q2, tope); else o.copy(_q2); }
    b.cuerpo.position.copy(this.p.cuerpo);
  }
}
const _cero = [0, 1.6, 1.6, 0]; let _p, _W, _q2, _q3, _q4, _qe, _qg, _e, _v0, _v1, _v2, _a, _b, _c, _d, _g, _h, _l, _m, _n, _X, _m1, _m2, _x1, _y1, _z1;
function prepara(THREE) {
  if (T3) return; T3 = THREE; preparaVec(); const Q = () => new T3.Quaternion(), V = () => new T3.Vector3(); _p = V(); _W = [Q(), Q(), Q(), Q(), Q()]; _q2 = Q(); _q3 = Q(); _q4 = Q(); _qe = Q(); _qg = Q(); _e = new T3.Euler(0, 0, 0, 'YXZ');
  _v0 = V(); _v1 = V(); _v2 = V(); _a = V(); _b = V(); _c = V(); _d = V(); _g = V(); _h = V(); _l = V(); _m = V(); _n = V(); _X = new T3.Vector3(1, 0, 0); _m1 = new T3.Matrix4(); _m2 = new T3.Matrix4(); _x1 = V(); _y1 = V(); _z1 = V();
}
// giro que lleva un hueso desde su dirección de reposo r a la dirección u, sin torsión respecto al eje lateral
function orienta(q, r, u, lat) {
  let y = _y1.copy(r).normalize(), x = _x1.set(1, 0, 0); x.addScaledVector(y, -x.dot(y)).normalize(); _m1.makeBasis(x, y, _z1.crossVectors(x, y)).transpose();
  y = _y1.copy(u); x = _x1.copy(lat); x.addScaledVector(y, -x.dot(y)).normalize(); _m2.makeBasis(x, y, _z1.crossVectors(x, y)); q.setFromRotationMatrix(_m2.multiply(_m1));
}
