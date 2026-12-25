// camaras.js · Luz (taller de juegos): retransmisión de la carrera, repetición del mejor lance y modo foto
//
//   import { crearCamaras } from './camaras.js';
//   const CAM = crearCamaras(THREE, { camera, renderer, H: (x, z) => W.H(x, z), libre: (x, z) => libreCam(x, z), calma: () => CALMA.matches, G: GX });
//
//   // carrera con la cámara de los galgos (C): en vez de camaraCarrera(dt)
//   const r = CAM.tv(dt, { D: V.D, L: V.L, zoom: me.zo, orbita: me.oy });   // -> { foco, dof, corte, plano }
//   CAM.suceso('quiebro' | 'lance' | 'caida' | 'alcanza' | 'cobro', { x, z });  // cuando pasan (opcional: cortan el plano)
//   'caida': plano «La caída» con el galgo que rueda hasta que se levanta; CAM.tv(dt, { ..., cuerpo: i => {x, z} }) da su cuerpo real (opcional)
//   CAM.reiniciar();                                                            // al empezar otra carrera
//
//   // repetición: frames = [{ D, L }] a 30 por segundo (vuestro REP); clave = índice del mejor momento
//   const R = CAM.repeticion(REP, { clave: marca[0], tipo: 'quiebro' | 'lance' | 'cobro', alTerminar() {} });
//   // cada fotograma: const p = R.paso(dt); if (!p) fin; si no, mezclad frames[p.i] y frames[p.i + 1] con p.k y llamad a CAM.tv(dt, { D, L, repeticion: R })
//   R.saltar();   // Espacio, clic o el botón de la barra
//   op.textoSaltar: () => 'Saltar (Espacio)' | 'Saltar' | 'Saltar (A)'   // opcional, texto del botón según se juegue (lo pide en cada fotograma)
//
//   // modo foto: el juego se pausa (eso lo hace index.html); aquí van la cámara libre, el panel y el PNG
//   CAM.foto.abrir({ puntos: () => [[x, y, z], ...], alCerrar() {} });   // puntos: galgos y liebre, para el enfoque automático
//   // mientras CAM.foto.activa: CAM.foto.actualizar(dt) en vez de camara(dt), y G.render(dt, CAM.foto.opciones())
//
// Convenios de index.html: D[i] y L = [x, z, rumbo, velocidad, ...], rumbo 0 hacia +Z y sin(rumbo) hacia +X.

const PLANOS = {
  lateral: { nombre: 'Teleobjetivo lateral', dof: 26, fov: [4, 20], suave: .55, mov: .5 },
  caballo: { nombre: 'Desde el caballo', dof: 3, fov: [28, 56], suave: .35, mov: .6 },
  ras: { nombre: 'A ras de suelo', dof: 5, fov: [18, 62], suave: .08, mov: .8 },
  cenital: { nombre: 'Cenital', dof: 2, fov: [22, 60], suave: .45, mov: .5 },
  cerca: { nombre: 'Persecución', dof: 3.1, fov: [24, 54], suave: .22, mov: .7 },
  caida: { nombre: 'La caída', dof: 3, fov: [14, 46], suave: .2, mov: .35 },   // [interfaz] el galgo que rueda, de costado, hasta que se levanta
  // solo en la repetición: a ras, apuntando al punto del lance o de la mordida, y siguiéndolos si ruedan
  lance: { nombre: 'El lance, a ras de suelo', dof: 2.4, fov: [16, 50], suave: .18, mov: .35 },
  lanceB: { nombre: 'El lance, desde el otro lado', dof: 2.4, fov: [16, 50], suave: .18, mov: .35 },
};

export function crearCamaras(THREE, op = {}) {
  const camera = op.camera, H = op.H || (() => 0), libre = op.libre || (() => 0), calma = op.calma || (() => false);
  const { sin, cos, atan2, hypot, min, max, abs, sqrt, PI, exp, tan, atan } = Math;
  const cl = (v, a, b) => v < a ? a : v > b ? b : v, le = (a, b, k) => a + (b - a) * k;
  const an = a => { a %= 2 * PI; return a > PI ? a - 2 * PI : a < -PI ? a + 2 * PI : a };
  const V3 = () => new THREE.Vector3();

  // ---------- estado de la cámara de televisión ----------
  const S = {
    plano: 'caballo', ladoC: 1, t: 0, durar: 4, ult: '', ultCenital: -99, reloj: 0, lado: 1, ancla: V3(), anclaOK: false, nuevo: true, man: 0, orb0: 0,
    P: V3(), T: V3(), vP: V3(), vT: V3(), ref: V3(), fov: 40, vF: 0, sacu: 0, pend: null,
  };
  const cero = V3(), c = V3(), cd = V3(), dirM = V3(), lid = V3(), tmp = V3(), dP = V3(), dT = V3(), up = new THREE.Vector3(0, 1, 0);
  let pts = [];

  // muelle crítico (suavizado sin rebote), por componentes
  function muelle(cur, obj, vel, tiempo, dt) {
    const o = 2 / max(1e-3, tiempo), x = o * dt, e = 1 / (1 + x + .48 * x * x + .235 * x * x * x);
    for (const k of ['x', 'y', 'z']) { const ch = cur[k] - obj[k], tm = (vel[k] + o * ch) * dt; vel[k] = (vel[k] - o * tm) * e; cur[k] = obj[k] + (ch + tm) * e }
  }
  function muelle1(cur, obj, vel, tiempo, dt) { const o = 2 / max(1e-3, tiempo), x = o * dt, e = 1 / (1 + x + .48 * x * x + .235 * x * x * x), ch = cur - obj, tm = (vel + o * ch) * dt; return [obj + (ch + tm) * e, (vel - o * tm) * e] }

  // lo que hay que encuadrar: galgos y liebre, su centro, rumbo y velocidad
  function escena(e, ritmo) {
    pts = []; const D = e.D || [], L = e.L;
    for (const d of D) if (d && Number.isFinite(d[0])) pts.push({ x: d[0], z: d[1], y: H(d[0], d[1]) + .42, h: d[2] || 0, v: (d[3] || 0) * ritmo, w: 1 });
    if (L && Number.isFinite(L[0])) pts.push({ x: L[0], z: L[1], y: H(L[0], L[1]) + .25, h: L[2] || 0, v: (L[3] || 0) * ritmo, w: 1.25, liebre: true });
    if (!pts.length) return false;
    let sw = 0; c.set(0, 0, 0); dirM.set(0, 0, 0); for (const p of pts) { c.x += p.x * p.w; c.y += p.y * p.w; c.z += p.z * p.w; sw += p.w; dirM.x += sin(p.h) * p.v; dirM.z += cos(p.h) * p.v }
    c.multiplyScalar(1 / sw); S.vel = hypot(dirM.x, dirM.z) / pts.length;
    const lb = pts.find(p => p.liebre), lejos = lb && hypot(lb.x - c.x, lb.z - c.z) > 3;
    if (S.vel > 3 || (S.vel > .5 && !lejos)) dirM.normalize(); else if (lejos) { let gx = 0, gz = 0, n = 0; for (const p of pts) if (!p.liebre) { gx += p.x; gz += p.z; n++ } dirM.set(lb.x - gx / max(n, 1), 0, lb.z - gz / max(n, 1)).normalize() } else dirM.set(sin(pts[0].h), 0, cos(pts[0].h));  // en la salida, hacia la liebre
    S.rad = 0; for (const p of pts) S.rad = max(S.rad, hypot(p.x - c.x, p.z - c.z));
    const pg = pts.filter(p => !p.liebre); cd.set(0, 0, 0); for (const p of pg.length ? pg : pts) cd.add(tmp.set(p.x, p.y, p.z)); cd.multiplyScalar(1 / (pg.length || pts.length)); S.radD = 0; for (const p of pg) S.radD = max(S.radD, hypot(p.x - cd.x, p.z - cd.z));
    lid.copy(c).addScaledVector(dirM, min(S.vel, 18) * .25);
    if (S.cae && e.repeticion) S.cae = null;
    if (S.cae) { // [interfaz] el galgo caído: su cuerpo de verdad (la física lo deja atrás del perro lógico) o, si no, donde cayó
      const K = S.cae; let q = null; try { q = e.cuerpo ? e.cuerpo(K.i) : null } catch (x) { q = null }
      if (q && Number.isFinite(q.x)) { K.x = q.x; K.z = q.z } else if (S.reloj - K.t0 > 2.4 && D[K.i]) { K.x = le(K.x, D[K.i][0], .15); K.z = le(K.z, D[K.i][1], .15) }
      const d = D[K.i]; K.p = { x: K.x, z: K.z, y: H(K.x, K.z) + .3, h: d ? d[2] || 0 : 0, v: d && S.reloj - K.t0 > 1.6 ? (d[3] || 0) * ritmo : 0, w: 1 };
    }
    return true;
  }
  function grCaida() { const p = S.cae.p, otros = pts.filter(q => !q.liebre && hypot(q.x - p.x, q.z - p.z) < 6 && hypot(q.x - p.x, q.z - p.z) > .8); return otros.length ? [[p, ...otros], [p]] : [[p]] }

  // suelo y vista despejada: la cámara nunca entra en el terreno ni lo tiene delante del objetivo
  function despeja(P, T, alto) {
    P.y = max(P.y, H(P.x, P.z) + alto); let sube = 0;
    for (const t of [.12, .25, .4, .55, .7, .85]) { const x = le(P.x, T.x, t), z = le(P.z, T.z, t), y = le(P.y, T.y, t), g = H(x, z) + .22; if (y < g) sube = max(sube, (g - y) / (1 - t)) }
    P.y += sube; return P;
  }
  // encuadre: dirección y campo de visión para que quepan todos; si no caben, solo los galgos; si tampoco, el más cercano
  const dirE = V3();
  function par() { // el galgo que va encima de la liebre, y la liebre
    const lb = pts.find(p => p.liebre), gs = pts.filter(p => !p.liebre); if (!gs.length) return lb ? [lb] : [];
    const ref = lb || S.punto; let m = gs[0], dm = 1e9; for (const g of gs) { const d = ref ? hypot(g.x - ref.x, g.z - ref.z) : 0; if (d < dm) { dm = d; m = g } }
    return lb && dm < 12 ? [m, lb] : [m];
  }
  function grLance() { // el par y, si anda cerca (lo cruza, rueda con él), el otro galgo
    const g = par(); let gx = 0, gz = 0; for (const q of g) { gx += q.x; gz += q.z } gx /= max(1, g.length); gz /= max(1, g.length);
    const todos = pts.filter(q => g.includes(q) || (!q.liebre && hypot(q.x - gx, q.z - gz) < 7)); return todos.length > g.length ? [todos, g, g.slice(0, 1)] : [g, g.slice(0, 1)];
  }
  function encuadra(P, plano, zoom, grupos, exige = .8) {
    const [fa, fb] = PLANOS[plano].fov, asp = max(.5, camera.aspect || 1.7), marg = calma() ? 1.42 : 1.3, gr = grupos || [pts, pts.filter(p => !p.liebre)];
    let cerca = null, dm = 1e9; for (const p of pts) { if (p.liebre) continue; const d = hypot(p.x - P.x, p.z - P.z); if (d < dm) { dm = d; cerca = p } } if (cerca && !grupos) gr.push([cerca]);
    let res = null;
    for (const g of gr) {
      if (!g.length) continue; let cx = 0, cz = 0, cy = 0; for (const p of g) { cx += p.x; cy += p.y; cz += p.z } cx /= g.length; cy /= g.length; cz /= g.length;
      const y0 = atan2(cx - P.x, cz - P.z); let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9, dist = hypot(cx - P.x, cz - P.z);
      for (const p of g) { const dx = p.x - P.x, dz = p.z - P.z, dh = max(.4, hypot(dx, dz)), ya = an(atan2(dx, dz) - y0), mh = atan((.85 + min(1.4, (p.v || 0) * .09)) / dh), pa = atan2(p.y - P.y, dh), mv = atan(.5 / dh); a0 = min(a0, ya - mh); a1 = max(a1, ya + mh); b0 = min(b0, pa - mv * .6); b1 = max(b1, pa + mv) }
      const yaw = y0 + (a0 + a1) / 2, pit = (b0 + b1) / 2, hh = (a1 - a0) / 2 * marg, hv = (b1 - b0) / 2 * marg;
      const vf = max(2 * atan(tan(min(hh, 1.4)) / asp), 2 * hv) * 180 / PI * (zoom || 1);
      res = { yaw, pit, fov: cl(vf, fa, fb * max(1, zoom || 1)), dist: max(dist, 1) }; if (vf <= fb * (g === gr[0] && gr.length > 1 ? exige : 1.02)) break;  // si para meter la liebre los galgos quedan diminutos, solo los galgos
    }
    dirE.set(sin(res.yaw) * cos(res.pit), sin(res.pit), cos(res.yaw) * cos(res.pit)); return res;
  }

  // ---------- planos: dónde quiere estar la cámara (dP) y a qué mira (dT) ----------
  const perp = s => tmp.set(dirM.z * s, 0, -dirM.x * s);
  function lugarLibre(x, z) { return libre(x, z) || 0 }
  function iniciaPlano(nom) {
    S.plano = nom; S.t = 0; S.nuevo = true; S.anclaOK = false;
    S.durar = { lateral: 6 + Math.random() * 3, caballo: 4 + Math.random() * 2, ras: 6, cenital: 2.4, cerca: 3.5 + Math.random() * 1.5, caida: 3.2 }[nom];
    if (nom === 'lateral' || nom === 'ras' || nom === 'cerca') { // lado con la vista más limpia
      const a = perp(1).clone(), d = nom === 'lateral' ? 30 : nom === 'ras' ? 4.5 : 4, x1 = lid.x + a.x * d, z1 = lid.z + a.z * d, x2 = lid.x - a.x * d, z2 = lid.z - a.z * d;
      const m1 = lugarLibre(x1, z1) + abs(H(x1, z1) - c.y) * .2, m2 = lugarLibre(x2, z2) + abs(H(x2, z2) - c.y) * .2; S.lado = m1 <= m2 ? (m1 === m2 ? -S.lado : 1) : -1;
    }
    if (nom === 'lance' || nom === 'lanceB') { // cámara a ras, de costado al punto del lance (perpendicular a la carrera en ese momento)
      const pu = S.punto || cd, d = nom === 'lance' ? 4.4 : 3.6, dl = S.dirL || dirM, px = dl.z, pz = -dl.x, x1 = pu.x + px * d, z1 = pu.z + pz * d, x2 = pu.x - px * d, z2 = pu.z - pz * d;
      const m1 = lugarLibre(x1, z1) + abs(H(x1, z1) - H(pu.x, pu.z)) * .3, m2 = lugarLibre(x2, z2) + abs(H(x2, z2) - H(pu.x, pu.z)) * .3;
      let lado = m1 <= m2 ? 1 : -1; if (nom === 'lanceB') lado = -(S.ladoL || 1); S.ladoL = lado;
      S.ancla.set(pu.x + px * d * lado, 0, pu.z + pz * d * lado); S.pu0 = { x: pu.x, z: pu.z }; S.saltos = 0; S.noVe = 0;
    }
    if (nom === 'caida' && S.cae) { // de costado al rumbo que traía, a 7 m, por el lado más limpio; quieta mientras rueda
      const K = S.cae, px = cos(K.h), pz = -sin(K.h), d = 5.5, x1 = K.x + px * d, z1 = K.z + pz * d, x2 = K.x - px * d, z2 = K.z - pz * d;
      const m1 = lugarLibre(x1, z1) + abs(H(x1, z1) - H(K.x, K.z)) * .3, m2 = lugarLibre(x2, z2) + abs(H(x2, z2) - H(K.x, K.z)) * .3, lado = m1 <= m2 ? 1 : -1;
      S.ancla.set(K.x + px * d * lado + sin(K.h) * 4.5, 0, K.z + pz * d * lado + cos(K.h) * 4.5); S.pu0 = { x: K.x, z: K.z };   /* algo por delante: a 17 m/s rueda unos 10 m */
    }
    if (nom === 'ras') { // un punto por delante, en la trayectoria, con la cámara quieta
      const ad = cl(S.vel * 2.1, 16, 34); S.ancla.copy(lid).addScaledVector(dirM, ad).addScaledVector(perp(S.lado), 4.2); S.ancla.y = H(S.ancla.x, S.ancla.z) + .68; S.anclaOK = true;
    }
  }
  function deseo(dt, zoom, orb) {
    const p = S.plano;
    if (p === 'lateral') { // vehículo que corre en paralelo con teleobjetivo
      dP.copy(c).addScaledVector(dirM, min(S.vel, 18) * .3).addScaledVector(perp(S.lado), S.enRep ? 17 : 26); dP.y = max(H(dP.x, dP.z) + 2.2, c.y + 1.2) + min(4, lugarLibre(dP.x, dP.z) * 3);
    } else if (p === 'caballo') { // detrás y algo de lado, a la altura del jinete, con el balanceo del galope
      S.sacu += dt * (calma() ? 0 : 1); const pc = s => dP.copy(cd).addScaledVector(dirM, -7.5 - S.radD * 1.2).addScaledVector(perp(s), 1.8); pc(S.ladoC); if (lugarLibre(dP.x, dP.z) > 0) { S.ladoC = -S.ladoC; pc(S.ladoC) } dP.y = H(dP.x, dP.z) + 2.35 + S.radD * .15 + sin(S.sacu * 2 * PI * 1.9) * .05;
    } else if (p === 'ras') dP.copy(S.ancla);
    else if (p === 'lance' || p === 'lanceB') { // sigue al par si ruedan o se alejan del punto
      const g = par(); let gx = 0, gz = 0; for (const q of g) { gx += q.x; gz += q.z } gx /= max(1, g.length); gz /= max(1, g.length);
      // quieta mientras están a menos de 3 m del punto; si se alejan (llegan, ruedan o siguen), los acompaña
      const ox = gx - S.pu0.x, oz = gz - S.pu0.z, lo = hypot(ox, oz), k = lo > 3 ? 1 - 3 / lo : 0; dP.set(S.ancla.x + ox * k, 0, S.ancla.z + oz * k);
      for (let it = 0; it < 2; it++) for (const q of pts) { const dx = dP.x - q.x, dz = dP.z - q.z, dd = hypot(dx, dz); if (dd < 3.2) { const f = (3.2 - dd) / max(dd, .05); dP.x += dx * f; dP.z += dz * f } }  // nadie pasa por encima de la cámara
      dP.y = H(dP.x, dP.z) + (p === 'lance' ? .62 : .5);
      despeja(dP, tmp.set(gx, H(gx, gz) + .3, gz), .45); const e = encuadra(dP, p, 1, grLance()); dT.copy(dP).addScaledVector(dirE, e.dist); S.fovD = e.fov; return;  /* interfaz: despejar ANTES de encuadrar (si no, al subir la cámara mira por encima del par: plano vacío en el corte) */
    }
    else if (p === 'caida' && S.cae && S.cae.p) { // sigue al caído solo si se aleja más de 4 m del sitio (se levanta y se va)
      const g = S.cae.p, ox = g.x - S.pu0.x, oz = g.z - S.pu0.z, lo = hypot(ox, oz), k = lo > 6 ? 1 - 6 / lo : 0; dP.set(S.ancla.x + ox * k, 0, S.ancla.z + oz * k);
      for (const q of pts) { const dx = dP.x - q.x, dz = dP.z - q.z, dd = hypot(dx, dz); if (dd < 3.2) { const f = (3.2 - dd) / max(dd, .05); dP.x += dx * f; dP.z += dz * f } }
      dP.y = H(dP.x, dP.z) + 1.15; despeja(dP, tmp.set(g.x, g.y, g.z), .9); const e = encuadra(dP, p, 1, grCaida()); dT.copy(dP).addScaledVector(dirE, e.dist); S.fovD = e.fov; return;
    }
    else if (p === 'cenital') { dP.copy(cd).addScaledVector(dirM, -3.5).addScaledVector(perp(S.lado), 1.5); dP.y = H(dP.x, dP.z) + 9 }
    else { // persecución cerca, de costado y algo por delante; el ratón la orbita
      const g = atan2(dirM.x, dirM.z) + S.lado * 1.2 + (orb || 0), R = 4.6; dP.set(cd.x + dirM.x * 1.5 + sin(g) * R, 0, cd.z + dirM.z * 1.5 + cos(g) * R); dP.y = H(dP.x, dP.z) + .85 + min(1.5, lugarLibre(dP.x, dP.z) * 1.5);
    }
    const rep = S.enRep, e = rep && p === 'lateral' ? encuadra(dP, p, zoom, [pts, par(), pts.filter(q => !q.liebre)], .42) : encuadra(dP, p, zoom); dT.copy(dP).addScaledVector(dirE, e.dist); S.fovD = e.fov;
    despeja(dP, cd, p === 'ras' ? .62 : .6);   // la vista que importa es la de los galgos
  }
  function siguiente() {
    const prev = S.plano, ops = { lateral: ['ras', 'caballo', 'cerca'], caballo: ['lateral', 'ras'], ras: ['lateral', 'caballo'], cenital: ['lateral', 'cerca'], cerca: ['lateral', 'ras'] }[prev] || ['lateral'];
    let n = ops[(Math.random() * ops.length) | 0]; if (n === 'ras' && S.vel < 4) n = 'lateral'; return n;
  }
  function plano_vale() {
    if (S.plano === 'ras') { const ad = (c.x - S.ancla.x) * dirM.x + (c.z - S.ancla.z) * dirM.z, d = hypot(c.x - S.ancla.x, c.z - S.ancla.z); return ad < 9 && d < 48 }
    if (S.plano === 'lateral') { if (hypot(S.P.x - c.x, S.P.z - c.z) > 60) return false; if (S.t > 1.5) for (const t of [.3, .55, .8]) if (lugarLibre(le(S.P.x, cd.x, t), le(S.P.z, cd.z, t)) > .4) return false }  // un árbol tapa: corte
    return true;
  }

  function tv(dt, e = {}) {
    dt = cl(dt || .016, 0, .1); const R = e.repeticion || null, ritmo = R ? R.ritmo : 1; S.reloj += dt;
    if (!escena(e, ritmo)) return { foco: 0, dof: 0, corte: false, plano: S.plano };
    let corte = false;
    // ratón: si el jugador mueve la cámara, persecución manual unos segundos
    const orb = e.orbita || 0; if (!R && abs(orb - S.orb0) > .02) { S.man = 5; if (S.plano !== 'cerca') { iniciaPlano('cerca'); corte = true } } S.orb0 = orb; S.man = max(0, S.man - dt);
    S.enRep = !!R; if (R && R.punto) { S.punto = R.punto; S.dirL = R.dirL }
    if (R) { if (R.plano !== S.plano || R.corte) { iniciaPlano(R.plano); corte = true } }
    else if (S.man <= 0) {
      S.t += dt; let quiero = null;
      if (S.cae && S.plano !== 'caida' && !S.cae.visto) { S.cae.visto = true; S.pend = null; quiero = 'caida' }   // [interfaz] corte a la caída en cuanto pasa
      else if (S.plano === 'caida') { const K = S.cae; if (!K || S.t > S.durar || (S.t > 2.2 && K.p && K.p.v > 9)) { S.cae = null; quiero = 'lateral' } }
      else if (S.pend) { const [tipo, t0] = S.pend; if (S.reloj - t0 > 1) S.pend = null; else if (S.t > 1.2) { quiero = tipo === 'quiebro' ? (S.reloj - S.ultCenital > 7 ? 'cenital' : null) : 'cerca'; if (quiero === S.plano) quiero = null; S.pend = null } }
      if (!quiero && S.plano !== 'caida' && (S.t > S.durar || !plano_vale())) quiero = siguiente();
      if (quiero) { if (quiero === 'cenital') S.ultCenital = S.reloj; iniciaPlano(quiero); corte = true }
    } else S.t += dt;
    if (e.nuevo || S.primera !== false) { S.primera = false; corte = true }
    deseo(dt, e.zoom, S.plano === 'cerca' ? orb : 0);
    const pl = PLANOS[S.plano], fovD = S.fovD;
    const fijo = S.plano === 'ras' || S.plano === 'lance' || S.plano === 'lanceB' || S.plano === 'caida';
    if (corte || S.nuevo) { corte = true; S.ref.copy(fijo ? cero : cd); S.P.copy(dP); S.T.copy(dT); S.vP.set(0, 0, 0); S.vT.set(0, 0, 0); S.fov = fovD; S.vF = 0; S.nuevo = false }
    else {
      const ref = fijo ? cero : cd; dP.sub(ref); dT.sub(ref); S.P.sub(S.ref); S.T.sub(S.ref);
      muelle(S.P, dP, S.vP, pl.suave * (R && !fijo ? 1.6 : 1), dt); S.P.add(ref);
      let fovO = fovD; if (fijo) { // la cámara anclada mira desde donde está de verdad, no desde donde querría estar
        const lp = S.plano !== 'ras', ca = S.plano === 'caida' && S.cae && S.cae.p; if (ca) { despeja(S.P, tmp.set(S.cae.p.x, S.cae.p.y, S.cae.p.z), .9); const e2 = encuadra(S.P, S.plano, 1, grCaida()); dT.copy(S.P).addScaledVector(dirE, e2.dist); fovO = e2.fov } else if (lp) { const g = par(); let gx = 0, gz = 0; for (const q of g) { gx += q.x; gz += q.z } gx /= max(1, g.length); gz /= max(1, g.length); despeja(S.P, tmp.set(gx, H(gx, gz) + .35, gz), .45) } if (!ca) { const e2 = lp ? encuadra(S.P, S.plano, 1, grLance()) : encuadra(S.P, S.plano, e.zoom || 1); dT.copy(S.P).addScaledVector(dirE, e2.dist); fovO = e2.fov } } else dT.add(ref);
      dT.sub(ref); muelle(S.T, dT, S.vT, S.plano === 'lateral' ? .25 : fijo ? .035 : .14, dt); S.T.add(ref); S.ref.copy(ref); [S.fov, S.vF] = muelle1(S.fov, fovO, S.vF, fijo ? .25 : .5, dt);
      if (!fijo || S.plano === 'ras') despeja(S.P, cd, S.plano === 'ras' ? .6 : .55); else if (S.plano === 'caida' && S.cae && S.cae.p) despeja(S.P, tmp.set(S.cae.p.x, S.cae.p.y, S.cae.p.z), .9); else { const g = par(); let gx = 0, gz = 0; for (const q of g) { gx += q.x; gz += q.z } gx /= max(1, g.length); gz /= max(1, g.length); despeja(S.P, tmp.set(gx, H(gx, gz) + .35, gz), .45) }  // que ningún surco ni loma tape el lance
    }
    camera.position.copy(S.P); camera.up.copy(up); camera.lookAt(S.T);
    if (R && (S.plano === 'lance' || S.plano === 'lanceB')) { // interfaz: nunca un plano sin el galgo: si no se ve (fuera de cuadro, tras una mata o una loma) 0,2 s, la cámara salta al otro costado
      const g0 = par()[0]; let ve = !!g0; if (g0) { camera.updateMatrixWorld(); const q = tmp.set(g0.x, g0.y, g0.z).project(camera); ve = q.z < 1 && abs(q.x) < .92 && abs(q.y) < .92;
        if (ve) for (const t of [.2, .4, .6, .8]) if (lugarLibre(g0.x, g0.z) <= .4) { const x = le(S.P.x, g0.x, t), z = le(S.P.z, g0.z, t); if (lugarLibre(x, z) > .4 || H(x, z) + .3 > le(S.P.y, g0.y, t)) { ve = false; break } } }
      S.noVe = ve ? 0 : (S.noVe || 0) + dt;
      if (S.noVe > .2 && (S.saltos || 0) < 1 && S.pu0) { S.saltos = (S.saltos || 0) + 1; S.noVe = 0; const pu = S.pu0, dx = S.ancla.x - pu.x, dz = S.ancla.z - pu.z; S.ancla.set(pu.x - dx, 0, pu.z - dz); S.ladoL = -(S.ladoL || 1); S.nuevo = true }
    } else { S.noVe = 0; S.saltos = 0 }
    if (abs(camera.fov - S.fov) > .01) { camera.fov = S.fov; camera.updateProjectionMatrix() }
    if (camera.near !== .14) { camera.near = .14; camera.updateProjectionMatrix() }
    let foco = S.P.distanceTo(S.T); if (S.plano === 'lance' || S.plano === 'lanceB') { foco = 1e9; for (const q of par()) foco = min(foco, hypot(q.x - S.P.x, q.y - S.P.y, q.z - S.P.z)); foco = max(1.5, foco) } else if (S.plano === 'caida' && S.cae && S.cae.p) foco = max(1.5, S.P.distanceTo(tmp.set(S.cae.p.x, S.cae.p.y, S.cae.p.z)))  // enfocado al más cercano del lance
    return { foco, dof: pl.dof, mov: calma() ? 0 : pl.mov, corte, plano: S.plano, nombre: pl.nombre };
  }

  // ---------- repetición del mejor lance ----------
  let barra = null;
  function repeticion(frames, o = {}) {
    const N = frames.length, cv = cl(o.clave == null ? N - 20 : o.clave | 0, 0, N - 1), fr = (a, b) => [cl(cv + a, 0, N - 2), cl(cv + b, 0, N - 2)];
    const lance = o.tipo !== 'quiebro', G = [];
    const seg = (a, b, vel, plano, txt) => { const [i0, i1] = fr(a, b); if (i1 > i0 + 3) G.push({ i0, i1, vel, plano, txt, dur: (i1 - i0) / 30 / vel }) };
    if (lance) { seg(-90, -20, 1, 'lateral', 'Repetición'); seg(-26, 22, .4, 'lance', 'Cámara lenta'); seg(-20, 30, .3, 'lanceB', 'Otro ángulo') }
    else { seg(-90, -24, 1, 'lateral', 'Repetición'); seg(-24, 24, .4, 'lateral', 'Cámara lenta'); seg(-30, 18, .35, 'cenital', 'Otro ángulo'); seg(18, 45, .7, 'cerca', 'Final') }
    if (!G.length) G.push({ i0: 0, i1: max(1, N - 2), vel: .5, plano: 'lateral', txt: 'Repetición', dur: N / 15 });
    const total = G.reduce((s, g) => s + g.dur, 0);
    // punto del lance: entre la liebre y el galgo que va encima en el fotograma clave
    let punto = null; { const f = frames[cv] || frames[N - 1]; if (f && f.D && f.D.length) { const L = f.L; let m = f.D[0], dm = 1e9; if (L) for (const d of f.D) { const q = hypot(d[0] - L[0], d[1] - L[1]); if (q < dm) { dm = q; m = d } } punto = L && dm < 12 ? { x: (m[0] + L[0]) / 2, z: (m[1] + L[1]) / 2 } : { x: m[0], z: m[1] } } }
    // rumbo de la carrera en el lance (medio segundo antes), para poner la cámara de costado
    let dirL = null; if (punto) { const a = frames[max(0, cv - 15)], b = frames[cv] || frames[N - 1], cerca = f => { if (!f || !f.D || !f.D.length) return null; let m = f.D[0], dm = 1e9; for (const d of f.D) { const q = hypot(d[0] - punto.x, d[1] - punto.z); if (q < dm) { dm = q; m = d } } return m }, pa = cerca(a), pb = cerca(b);
      if (pa && pb && hypot(pb[0] - pa[0], pb[1] - pa[1]) > 1) { const l = hypot(pb[0] - pa[0], pb[1] - pa[1]); dirL = new THREE.Vector3((pb[0] - pa[0]) / l, 0, (pb[1] - pa[1]) / l) } else if (pb) dirL = new THREE.Vector3(sin(pb[2] || 0), 0, cos(pb[2] || 0)) }
    const R = { activa: true, punto, dirL, t: 0, total, ritmo: G[0].vel, plano: G[0].plano, corte: true, seg: 0,
      paso(dt) {
        if (!R.activa) return null; R.corte = false; R.t += cl(dt, 0, .1);
        let a = 0, k = 0; for (; k < G.length; k++) { if (R.t < a + G[k].dur) break; a += G[k].dur }
        if (k >= G.length) { R.cerrar(); return null }
        if (k !== R.seg) { R.seg = k; R.corte = true } const g = G[k], f = g.i0 + (R.t - a) / g.dur * (g.i1 - g.i0), i = min(N - 2, f | 0);
        R.ritmo = g.vel; R.plano = g.plano; pinta(g); return { i, k: f - i, plano: g.plano, lento: g.vel < 1, corte: R.corte };
      },
      saltar() { R.cerrar() },
      cerrar() { if (!R.activa) return; R.activa = false; quitaBarra(); try { o.alTerminar && o.alTerminar() } catch (e) { console.warn(e) } },
    };
    // barra de tiempo, con los tramos marcados; clic para ir a un punto
    quitaBarra(); barra = document.createElement('div'); barra.id = 'luz-repe'; barra.setAttribute('role', 'region'); barra.setAttribute('aria-label', 'Repetición');
    barra.style.cssText = 'position:fixed;left:50%;bottom:12px;transform:translateX(-50%);width:min(640px,80vw);z-index:40;font:600 14px/1.2 system-ui,sans-serif;color:#f4f1e8;text-shadow:0 1px 2px #0008;user-select:none';
    barra.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><span class="t"></span><button type="button" style="font:inherit;color:#1d1a14;background:#f4f1e8;border:0;border-radius:4px;padding:5px 10px;cursor:pointer">Saltar (Espacio)</button></div><div class="p" style="position:relative;height:6px;background:#ffffff40;border-radius:3px;cursor:pointer"><div class="f" style="position:absolute;left:0;top:0;bottom:0;background:#e0a21b;border-radius:3px"></div></div>';
    const pista = barra.querySelector('.p'); let a = 0; for (const g of G) { a += g.dur; if (a < total - .01) { const m = document.createElement('i'); m.style.cssText = `position:absolute;top:-3px;bottom:-3px;width:2px;background:#f4f1e8a0;left:${a / total * 100}%`; pista.append(m) } }
    barra.querySelector('button').onclick = ev => { ev.stopPropagation(); R.saltar() };
    pista.onclick = ev => { ev.stopPropagation(); const r = pista.getBoundingClientRect(); R.t = cl((ev.clientX - r.left) / r.width, 0, .999) * total };
    barra.onmousedown = ev => ev.stopPropagation();
    document.body.append(barra); const tt = barra.querySelector('.t'), ff = barra.querySelector('.f');
    const bs = barra.querySelector('button'), txS = () => { let x = 'Saltar (Espacio)'; try { if (op.textoSaltar) x = op.textoSaltar() || x } catch (e) { } if (bs.textContent !== x) bs.textContent = x }; txS(); // [interfaz] el texto lo da index.html: teclado, táctil o mando
    function pinta(g) { txS(); ff.style.width = (R.t / total * 100).toFixed(1) + '%'; const s = `${g.txt} · ${PLANOS[g.plano].nombre}${g.vel < 1 ? ' · ×' + String(g.vel).replace('.', ',') : ''}`; if (tt.textContent !== s) tt.textContent = s }
    S.man = 0; return R;
  }
  function quitaBarra() { if (barra) { barra.remove(); barra = null } }

  // ---------- modo foto ----------
  const FILTROS = ['Natural', 'Invierno', 'Cálido', 'Blanco y negro', 'Sepia', 'Película'];
  const F = { activa: false, yaw: 0, pit: 0, p0: V3(), foco: 20, auto: true, ap: 18, ev: 0, filtro: 0, vin: .3, grano: .01, fov: 50, sinUI: false, teclas: {}, panel: null, op: null, ocultos: [] };
  function abrirFoto(o = {}) {
    if (F.activa) return; F.activa = true; F.op = o; F.teclas = {};
    camera.rotation.order = 'YXZ'; const d = camera.getWorldDirection(V3()); F.yaw = atan2(-d.x, -d.z); F.pit = Math.asin(cl(d.y, -1, 1)); F.p0.copy(camera.position); F.fov = camera.fov; F.foco0 = null;
    try { document.pointerLockElement && document.exitPointerLock() } catch (e) { }
    const pn = document.createElement('div'); pn.id = 'luz-foto'; pn.setAttribute('role', 'dialog'); pn.setAttribute('aria-label', 'Modo foto');
    pn.style.cssText = 'position:fixed;right:16px;top:16px;width:270px;z-index:50;background:#1d1a14e6;color:#f4f1e8;font:14px/1.35 system-ui,sans-serif;padding:14px 16px;border-radius:8px;box-shadow:0 6px 24px #0006';
    const fila = (id, txt, a, b, st, v) => `<label style="display:block;margin:8px 0 2px">${txt} <output id="luz-${id}-o" style="float:right"></output></label><input id="luz-${id}" type="range" min="${a}" max="${b}" step="${st}" value="${v}" style="width:100%">`;
    pn.innerHTML = '<div style="font-weight:700;font-size:16px;margin-bottom:4px">Modo foto</div>'
      + '<div style="opacity:.8;font-size:12.5px">WASD mueve, Q y E bajan y suben, Mayús rápido. Arrastra para mirar, rueda para el zoom.</div>'
      + fila('fov', 'Campo de visión', 8, 90, 1, F.fov.toFixed(0))
      + '<label style="display:block;margin:10px 0 2px"><input id="luz-auto" type="checkbox" checked> Enfoque automático (galgos y liebre)</label>'
      + fila('foco', 'Distancia de enfoque', 0, 1, .001, .5) + fila('ap', 'Desenfoque', 0, 60, 1, F.ap) + fila('ev', 'Exposición', -2, 2, .1, 0)
      + `<label style="display:block;margin:8px 0 2px" for="luz-fil">Filtro</label><select id="luz-fil" style="width:100%;font:inherit">${FILTROS.map((f, i) => `<option value="${i}">${f}</option>`).join('')}</select>`
      + fila('vin', 'Viñeta', 0, 1, .02, F.vin) + fila('gra', 'Grano', 0, .06, .002, F.grano)
      + '<div style="display:flex;gap:8px;margin-top:12px"><button type="button" id="luz-png" style="flex:1">Guardar PNG (Intro)</button><button type="button" id="luz-ui">Ocultar (H)</button></div>'
      + '<button type="button" id="luz-salir" style="width:100%;margin-top:8px">Salir (Esc)</button>';
    for (const b of pn.querySelectorAll('button,select')) b.style.cssText += ';font:inherit;padding:6px 8px;border-radius:4px;border:0;background:#f4f1e8;color:#1d1a14;cursor:pointer';
    document.body.append(pn); F.panel = pn; const q = id => pn.querySelector('#luz-' + id);
    const logF = u => .5 * Math.pow(400, u), invF = m => Math.log(m / .5) / Math.log(400);
    const lee = () => {
      F.fov = +q('fov').value; F.auto = q('auto').checked; if (!F.auto) F.foco = logF(+q('foco').value); F.ap = +q('ap').value; F.ev = +q('ev').value; F.filtro = +q('fil').value; F.vin = +q('vin').value; F.grano = +q('gra').value;
      q('fov-o').textContent = F.fov.toFixed(0) + '°'; q('foco-o').textContent = F.foco < 10 ? F.foco.toFixed(1).replace('.', ',') + ' m' : F.foco.toFixed(0) + ' m'; q('ap-o').textContent = F.ap ? F.ap.toFixed(0) : 'sin'; q('ev-o').textContent = (F.ev > 0 ? '+' : '') + F.ev.toFixed(1).replace('.', ',') + ' EV'; q('vin-o').textContent = Math.round(F.vin * 100) + ' %'; q('gra-o').textContent = Math.round(F.grano / .06 * 100) + ' %';
    };
    F.lee = lee; F.ponFocoSlider = m => { q('foco').value = invF(cl(m, .5, 200)) };
    pn.addEventListener('input', lee); q('auto').onchange = lee; lee();
    q('png').onclick = () => guardarPNG(); q('ui').onclick = () => ocultaUI(!F.sinUI); q('salir').onclick = () => cerrarFoto();
    pn.addEventListener('mousedown', e => e.stopPropagation()); pn.addEventListener('keydown', e => { if (e.code !== 'Escape') e.stopPropagation() });
    addEventListener('keydown', tecla, true); addEventListener('keyup', suelta, true);
    const cvs = (op.renderer && op.renderer.domElement) || document.querySelector('canvas'); F.cv = cvs;
    F.md = e => { if (e.target !== cvs) return; F.arr = [e.clientX, e.clientY]; e.preventDefault(); e.stopImmediatePropagation() };
    F.mm = e => { if (!F.arr) return; const dx = e.clientX - F.arr[0], dy = e.clientY - F.arr[1]; F.arr = [e.clientX, e.clientY]; const k = .0035 * F.fov / 50; F.yaw -= dx * k; F.pit = cl(F.pit - dy * k, -1.45, 1.45); e.stopImmediatePropagation() };
    F.mu = e => { if (F.arr) { F.arr = null; e.stopImmediatePropagation() } };
    F.wh = e => { if (e.target !== cvs) return; F.fov = cl(F.fov * (e.deltaY > 0 ? 1.08 : .926), 8, 90); q('fov').value = F.fov; lee(); e.stopImmediatePropagation() };
    addEventListener('mousedown', F.md, true); addEventListener('mousemove', F.mm, true); addEventListener('mouseup', F.mu, true); addEventListener('wheel', F.wh, { capture: true, passive: true });
  }
  function tecla(e) {
    if (!F.activa) return; const c = e.code;
    if (c === 'Escape') { if (F.sinUI) ocultaUI(false); else cerrarFoto() }
    else if (c === 'Enter') guardarPNG(); else if (c === 'KeyH') ocultaUI(!F.sinUI); else F.teclas[c] = 1;
    if (!(e.target && /INPUT|SELECT/.test(e.target.tagName) && /Arrow/.test(c))) { e.stopImmediatePropagation(); if (c !== 'Tab') e.preventDefault() }
  }
  function suelta(e) { if (!F.activa) return; F.teclas[e.code] = 0; e.stopImmediatePropagation() }
  function ocultaUI(v) {
    F.sinUI = v; if (F.panel) F.panel.style.display = v ? 'none' : '';
    if (v) { const cv = F.cv; F.ocultos = []; for (const el of document.body.children) if (el !== F.panel && !el.contains(cv) && el.style.visibility !== 'hidden' && !/SCRIPT|STYLE/.test(el.tagName)) { F.ocultos.push([el, el.style.visibility]); el.style.visibility = 'hidden' } if (cv && cv.parentElement) for (const el of cv.parentElement.children) if (el !== cv && el.style.visibility !== 'hidden') { F.ocultos.push([el, el.style.visibility]); el.style.visibility = 'hidden' } }
    else { for (const [el, v0] of F.ocultos) el.style.visibility = v0; F.ocultos = [] }
    try { F.op && F.op.ocultarUI && F.op.ocultarUI(v) } catch (e) { }
  }
  function actualizarFoto(dt) {
    if (!F.activa) return; dt = cl(dt || .016, 0, .1); const T = F.teclas, v = (T.ShiftLeft || T.ShiftRight ? 14 : 3.5) * dt, fx = -sin(F.yaw), fz = -cos(F.yaw);
    let mx = (T.KeyW ? 1 : 0) - (T.KeyS ? 1 : 0), sx = (T.KeyD ? 1 : 0) - (T.KeyA ? 1 : 0), my = (T.KeyE ? 1 : 0) - (T.KeyQ ? 1 : 0); const p = camera.position;
    p.x += (fx * mx - fz * sx) * v; p.z += (fz * mx + fx * sx) * v; p.y += my * v;
    const dx = p.x - F.p0.x, dz = p.z - F.p0.z, r = hypot(dx, dz); if (r > 80) { p.x = F.p0.x + dx / r * 80; p.z = F.p0.z + dz / r * 80 }
    const g = H(p.x, p.z); p.y = cl(p.y, g + .15, g + 60);
    camera.rotation.order = 'YXZ'; camera.rotation.set(F.pit, F.yaw, 0); if (abs(camera.fov - F.fov) > .01) { camera.fov = F.fov; camera.updateProjectionMatrix() }
    if (camera.near !== .05) { camera.near = .05; camera.updateProjectionMatrix() }
    if (F.auto) { // el punto de interés más cercano al centro de la imagen
      const L = F.op && F.op.puntos ? F.op.puntos() || [] : [], d = camera.getWorldDirection(tmp); let mejor = null, ma = .35;
      for (const q of L) { const x = q[0] - p.x, y = q[1] - p.y, z = q[2] - p.z, n = hypot(x, y, z); if (n < .2) continue; const a = Math.acos(cl((x * d.x + y * d.y + z * d.z) / n, -1, 1)); if (a < ma) { ma = a; mejor = n } }
      const obj = mejor || (F.foco0 ?? 20); F.foco = le(F.foco, obj, 1 - exp(-dt * 6)); F.ponFocoSlider && F.ponFocoSlider(F.foco); F.lee && F.panel && (F.panel.querySelector('#luz-foco-o').textContent = F.foco < 10 ? F.foco.toFixed(1).replace('.', ',') + ' m' : F.foco.toFixed(0) + ' m');
    }
  }
  const opcionesFoto = () => ({ foco: F.ap > 0 ? F.foco : 0, dof: F.ap, ev: F.ev, filtro: F.filtro, vineta: F.vin, grano: F.grano, ao: .8, mov: 0, corte: true });
  function guardarPNG() {
    const r = op.renderer, G = op.G; if (!r) return; try { if (G) G.render(0, opcionesFoto()) } catch (e) { }
    const n = new Date(), z = x => String(x).padStart(2, '0'), nom = `galgos_${n.getFullYear()}${z(n.getMonth() + 1)}${z(n.getDate())}_${z(n.getHours())}${z(n.getMinutes())}${z(n.getSeconds())}.png`;
    r.domElement.toBlob(b => { if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nom; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove() }, 1500); F.ultimo = { nombre: nom, bytes: b.size } }, 'image/png');
    return nom;
  }
  function cerrarFoto() {
    if (!F.activa) return; F.activa = false; ocultaUI(false); if (F.panel) F.panel.remove(); F.panel = null;
    removeEventListener('keydown', tecla, true); removeEventListener('keyup', suelta, true); removeEventListener('mousedown', F.md, true); removeEventListener('mousemove', F.mm, true); removeEventListener('mouseup', F.mu, true); removeEventListener('wheel', F.wh, { capture: true });
    S.nuevo = true; try { F.op && F.op.alCerrar && F.op.alCerrar() } catch (e) { console.warn(e) }
  }

  return {
    tv, PLANOS,
    suceso(tipo, pos) {
      if (tipo === 'caida' && pos && Number.isFinite(pos.x) && S.man <= 0) { // [interfaz] se queda con el caído hasta que se levanta (~2-3 s) y vuelve a la carrera
        let i = -1, dm = 1e9; pts.forEach((p, k) => { if (!p.liebre) { const d = hypot(p.x - pos.x, p.z - pos.z); if (d < dm) { dm = d; i = k } } });
        if (i >= 0 && (!S.cae || S.reloj - S.cae.t0 > 1.5)) { S.cae = { i, x: pos.x, z: pos.z, h: pts[i].h, t0: S.reloj, visto: false }; return }
      }
      if (tipo === 'cobro' || tipo === 'lance' || tipo === 'caida' || tipo === 'alcanza' || tipo === 'quiebro') S.pend = [tipo === 'quiebro' ? 'quiebro' : 'cerca', S.reloj] },
    estado() { return { plano: S.plano, t: S.t, cae: S.cae ? { i: S.cae.i, visto: S.cae.visto } : null, man: S.man } },   // [interfaz] para las pruebas
    reiniciar() { S.cae = null; S.primera = true; S.plano = 'caballo'; S.t = 0; S.durar = 3.5; S.man = 0; S.pend = null; S.ultCenital = -99 },
    get plano() { return S.plano }, get _estado() { return S }, forzar(p) { if (PLANOS[p]) { iniciaPlano(p); S.durar = 1e9 } }, soltar() { S.durar = 0 },
    repeticion,
    foto: { abrir: abrirFoto, cerrar: cerrarFoto, actualizar: actualizarFoto, opciones: opcionesFoto, guardar: guardarPNG, get activa() { return F.activa }, estado: F, FILTROS },
    ponGraficos(G) { op.G = G },
    liberar() { cerrarFoto(); quitaBarra() },
  };
}
