// El móvil (Tab): un teléfono de verdad a un lado de la pantalla, sin tapar la acción.
// Mensajes (hilos con los personajes de la historia, con los amigos de la sala y con los compradores de Chollazo),
// Mapa (rutas por las calles hasta un objetivo, con marcadores; el rombo amarillo te guía de esquina en esquina),
// Cámara (fotos del juego con encuadre y filtros, galería guardada en el navegador), Apuestas (solo con el dinero del
// juego, entre amigos y sobre retos, con límite diario y aviso de rachas), Chollazo, Contactos, Historia, Objetivos,
// Banco, Amigos y Ajustes. Teclado: flechas para moverte, Intro para abrir, Retroceso para volver, 1-8 abre apps.
import { euros } from './base.js';
import { P, aviso, borrar, pagar as pagarA, cobrar, horaTxt } from './estado.js';
import { nombre, icono, valorReal, estadoTxt } from './objetos.js';
import { mercado, aceptarOferta } from './mercado.js';
import { abrir, cerrar, UI } from './ui.js';
import { METAS, panelExtra } from './metas.js';
import { svg, retrato } from './iconos.js';
import { sonido } from './audio.js';
import { CALLES, LUGARES } from './mapa.js';

export const SITIOS_TAXI = [
  ['Tu piso', -60, -8.5], ['El rastro', -98, -1.5], ['NOVA', -22, 8.5], ['Gran Casino', 42, 8.5], ['Armería El Calibre', 12, 12], ['El Turco', 90, -1.5],
  ['Autos La Movida', 30, 41.5], ['Polígono · nave 3', 25, -41.5], ['Gasolinera', -18.5, -41.5], ['Parque', -18.5, 41.5], ['Boutique', 22, -1.5], ['24 horas', -6, 1.5]];
const CAPS = ['Recién llegado', 'La calle', 'Negocio propio', 'Guerra con los Cuervos', 'El casino', 'El gran golpe'];

/* ---------- utilidades ---------- */
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const minAbs = () => (P.dia || 1) * 1440 + Math.floor(P.hora || 0);
const cuando = (m) => { const d = Math.floor(m / 1440); return (d === P.dia ? '' : d === P.dia - 1 ? 'Ayer · ' : `Día ${d} · `) + horaTxt(m % 1440); };
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const azar = (L) => L[Math.random() * L.length | 0];
const estimado = (o) => (o.falso && !o.tasado && !P.tengo.lupa ? valorReal({ ...o, falso: false }, mercado()) : valorReal(o, mercado()));
/** Datos del móvil dentro de la partida (se guardan con ella). */
function D() {
  if (!P.mv) P.mv = {}; const d = P.mv; d.hilos ||= {}; d.vistos ||= {}; d.cam ||= { f: 'normal', fmt: '4:3' };
  d.apu ||= { lim: 500, limSig: 0, hoy: 0, dia: P.dia, racha: 0, pausa: 0, hist: [], act: [], gan: 0, per: 0, mio: 0, v: 50 };
  return d;
}
const red = () => window.pe?.red || RED;

/* ---------- personajes de la historia ---------- */
const PJ = { Rafa: ['#2f8a5a', 'Tu primo'], 'El Turco': ['#3a3a48', 'Número oculto'], Vane: ['#c0392b', 'Conductora'], Nico: ['#6a8a3a', 'Colega de La Colonia'],
  'Don Ernesto': ['#2a2a3a', 'Villa Salgado'], 'Inspectora Robles': ['#4a5a7a', 'Policía · no contestes'], 'El Cuervo': ['#8a0a0a', 'Los Cuervos'] };
const FR = {
  fin: { Rafa: ['¡Eso es, primo! Así se hace.', 'Lo sabía: tú vales para esto.', 'Esta noche invitas tú, ¿eh?'], 'El Turco': ['Bien. Sin ruido, como me gusta.', 'Cumples. Eso aquí vale mucho.'],
    Vane: ['Nada mal. Casi me impresionas.', 'Así da gusto trabajar.'], Nico: ['¡Tío, eres una máquina!', 'Te debo una, en serio.'], 'Don Ernesto': ['Correcto. Sigue así y llegarás lejos.'],
    'Inspectora Robles': ['Buen trabajo. Esto no lo hemos hablado nunca.'], _: ['Buen trabajo.'] },
  falla: { Rafa: ['Tranquilo, primo, a la próxima sale. Cuando quieras lo repetimos.'], 'El Turco': ['Eso ha sido un desastre. Vuelve cuando estés listo.'], Vane: ['Así no, guapo. Inténtalo otra vez.'],
    Nico: ['Uf, por poco. Vuelve y lo sacamos.'], 'Don Ernesto': ['No tolero los fallos. Una vez más, y bien.'], _: ['Mal asunto. Vuelve a intentarlo cuando quieras.'] },
  invita: { Rafa: ['Oye, primo, pásate cuando puedas.', 'Tengo algo para ti. Ven.'], 'El Turco': ['Tengo un trabajo. Ven y no hagas preguntas.'], Vane: ['¿Te apetece conducir? Ven a buscarme.'],
    Nico: ['Tío, necesito que vengas.'], 'Don Ernesto': ['Me han hablado de ti. Quiero verte.'], 'Inspectora Robles': ['Tenemos que hablar. Sin testigos.'], 'El Cuervo': ['Sé dónde vives. Ven tú antes.'], _: ['Tengo algo para ti.'] } };
const frase = (tipo, q) => azar(FR[tipo][q] || FR[tipo]._);
const quienDa = (m) => { for (const s of m.pasos || []) for (const [q] of s.l || []) if (q !== 'Tú') return q; return 'Rafa'; };

/* ---------- sitios ---------- */
const NOMBRE_LUGAR = { colonia: 'La Colonia', mansion: 'Villa Salgado', puerto: 'El puerto', chiringuito: 'Chiringuito El Faro', playa: 'La playa', parque: 'El parque', concesionario: 'Autos La Movida', nave: 'Polígono · nave 3', gasolinera: 'Gasolinera' };
const PUERTA = { piso: [-60, -8.5, 'Tu piso'], disco: [-22, 8.5, 'NOVA'], casino: [42, 8.5, 'Gran Casino'] };
function sitios() {
  const L = SITIOS_TAXI.map(([n, x, z]) => ({ n, x, z }));
  for (const [k, o] of Object.entries(LUGARES)) { if (!o || typeof o.x !== 'number' || typeof o.z !== 'number') continue; const n = NOMBRE_LUGAR[k] || k[0].toUpperCase() + k.slice(1);
    if (!L.some((s) => s.n === n || dist(s, o) < 8)) L.push({ n, x: o.x, z: o.z }); }
  return L;
}
const cercaDe = (x, z) => { let b = null, bd = 1e9; for (const s of sitios()) { const d = Math.hypot(s.x - x, s.z - z); if (d < bd) { bd = d; b = s; } } return b ? (bd < 14 ? b.n : `cerca de ${b.n}`) : 'la ciudad'; };
const aCalle = (o) => { if (!o) return null; const z = o.zona || 'calle'; if (z === 'calle') return { x: o.x, z: o.z }; const p = PUERTA[z]; return p ? { x: p[0], z: p[1], dentro: p[2] } : null; };
const dondeEstoy = () => (P.zona === 'calle' ? { x: P.x, z: P.z } : PUERTA[P.zona] ? { x: PUERTA[P.zona][0], z: PUERTA[P.zona][1] } : null);
const lugarTxt = () => (P.zona === 'calle' ? cercaDe(P.x, P.z) : PUERTA[P.zona]?.[2] || 'Interior');

/* ---------- caras ---------- */
function cara(k, n, tam = 44) {
  let h;
  if (k === 'compradores') h = `<i class="mvIcoC" style="--c:linear-gradient(145deg,#4ae08a,#14935a)">${svg('cosas', tam * .5)}</i>`;
  else if (k?.startsWith('h:')) h = retrato(n, PJ[n]?.[0]);
  else h = retrato(n);
  return `<span class="mvCara" style="--t:${tam}px">${h}</span>`;
}

/* ======================================================================
   MENSAJES
   ====================================================================== */
function hilo(k, n, tipo) { const H = D().hilos; H[k] ||= { k, n, tipo, msgs: [], nl: 0, ult: 0 }; return H[k]; }
/** Añade un mensaje a un hilo. avisar: 0 nada, 1 sin leer, 2 sin leer y tarjeta de aviso. */
function mensaje(k, n, tipo, m, avisar = 2) {
  const h = hilo(k, n, tipo); h.n = n; m.m = minAbs(); h.msgs.push(m); if (h.msgs.length > 80) h.msgs.splice(0, h.msgs.length - 80); h.ult = m.m;
  const viendo = UI.abierto === 'movil' && pest === 'hilo' && hiloK === k;
  if (!m.yo && !viendo && avisar) { h.nl++; P.chats.unshift({ id: 'mv' + Math.random().toString(36).slice(2), hilo: k, stub: 1, leido: false, quien: n, txt: m.txt }); if (avisar > 1) noti(k, n, m.txt); }
  if (UI.abierto === 'movil' && (viendo || pest === 'chats' || pest === 'inicio')) refrescar();
}
const deMercado = () => P.chats.filter((m) => !m.stub);
const noLeidos = () => deMercado().filter((m) => !m.leido).length + Object.values(D().hilos).reduce((s, h) => s + (h.nl || 0), 0);
function leido(k) {
  if (k === 'compradores') { for (const m of deMercado()) m.leido = true; return; }
  const h = D().hilos[k]; if (h) h.nl = 0; P.chats = P.chats.filter((m) => !(m.stub && m.hilo === k));
}
let notiT = 0;
function noti(k, n, txt) {
  try { sonido('mensaje'); } catch { /* sin audio */ }
  if (UI.abierto === 'movil' || camOn) return;
  let e = document.getElementById('mvNoti'); if (!e) { e = document.createElement('button'); e.id = 'mvNoti'; document.body.append(e); }
  e.innerHTML = `${cara(k, n, 40)}<span class="mvNt"><b>${esc(n)}</b><small>${esc(txt)}</small></span><em>ahora</em>`;
  e.onclick = () => { e.classList.remove('ver'); if (!UI.abierto || UI.abierto === 'movil') abrirHilo(k); };
  e.classList.remove('ver'); void e.offsetWidth; e.classList.add('ver'); clearTimeout(notiT); notiT = setTimeout(() => e.classList.remove('ver'), 4500);
}
function abrirHilo(k) { hiloK = k; movil(RED, 'hilo'); }

/* --- la historia escribe al móvil --- */
const vig = { act: null, k: -1, invT: 0 };
function vigilarHistoria() {
  const H = window.pe?.historia; if (!H || !P.historia) return; const M = H.activa, d = D();
  if (M) {
    if (vig.act !== M.m.id) { vig.act = M.m.id; vig.k = -1; }
    if (M.k !== vig.k) { for (let k = Math.max(0, vig.k + 1); k <= M.k; k++) { const s = M.m.pasos[k]; if (s && s.l && (s.t === 'llamada' || (s.t === 'hablar' && s.tel))) llamadaAlMovil(s.l); } vig.k = M.k; }
  } else if (vig.act) {
    const m = H.MISIONES.find((q) => q.id === vig.act), q = m ? quienDa(m) : 'Rafa'; vig.act = null;
    if (m && P.historia.hechas?.[m.id]) { mensaje('h:' + q, q, 'h', { txt: frase('fin', q) + (m.premio ? ` Te he pasado ${euros(m.premio)}.` : '') }, 1); apuestaMision(m.id, true); }
    else if (m) { mensaje('h:' + q, q, 'h', { txt: frase('falla', q) }, 2); apuestaMision(m.id, false); }
    vig.invT = performance.now() + 6500;
  }
  const sig = H.siguiente?.();
  if (!M && sig && d.vistos.sig !== sig.id && performance.now() > vig.invT) {
    d.vistos.sig = sig.id; const q = quienDa(sig), c = aCalle(sig), donde = c?.dentro || (c ? cercaDe(c.x, c.z) : 'el sitio de siempre');
    const txt = sig.id === 'llegada' ? '¡Primo, ya estás aquí! Estoy en el piso: ven, que te enseño cómo va esto.' : `${frase('invita', q)} Punto de encuentro: ${donde}.`;
    mensaje('h:' + q, q, 'h', { txt, sub: `Misión · ${sig.n}`, ...(c && (sig.zona || 'calle') !== P.zona ? { acc: { t: 'ruta', x: c.x, z: c.z, n: c.dentro || sig.n } } : {}) }, 2);
  }
}
function llamadaAlMovil(l) {
  const porQuien = {}; for (const [q, txt] of l) { const k = q === 'Tú' ? null : q; if (k) porQuien[k] = 1; }
  const quien = Object.keys(porQuien)[0]; if (!quien) return;
  for (const [q, txt] of l) mensaje('h:' + quien, quien, 'h', { txt, llam: 1, ...(q === 'Tú' ? { yo: true } : {}) }, 1);
}

/* --- amigos: mensajes por la sala (viajan como «mision» con ev:'mv', que historia.js ignora) --- */
function enganchar() {
  const pe = window.pe; if (!pe) return; if (!pe.movil) pe.movil = API;
  const H = pe.historia; if (H && !H.__mv) { const orig = H.deAmigo; H.deAmigo = (id, n, d, a) => (d && d.ev === 'mv' ? recibir(id, n, d) : orig(id, n, d, a)); H.__mv = 1; }
}
function manda(o) { const r = red(); if (!r || !r.n || !r.mision) return false; r.mision({ ev: 'mv', ...o }); return true; }
function recibir(id, n, d) {
  const r = red(); if (!r || d.a !== r.id) return; n = String(n || 'Amigo').slice(0, 24);
  if (d.o === 'msg') { const txt = String(d.txt || '').slice(0, 160); const loc = Number.isFinite(+d.x) && d.x !== undefined ? { acc: { t: 'ruta', x: +d.x, z: +d.z, n: `Ubicación de ${n}` } } : {}; mensaje('a:' + id, n, 'a', { txt, ...loc }); }
  else apuestaRed(id, n, d);
}
const RAPIDOS = ['¿Dónde estás?', 'Voy para allá', 'Vente a NOVA', 'Necesito ayuda, rápido', 'Esta ronda la pago yo', 'Te mando mi ubicación'];
function escribir(k, txt) {
  txt = String(txt || '').trim().slice(0, 160); if (!txt) return; const id = k.slice(2), h = D().hilos[k];
  const loc = txt === 'Te mando mi ubicación' && P.zona === 'calle' ? { x: Math.round(P.x), z: Math.round(P.z) } : null;
  const ok = !!red()?.otros?.has(id) && manda({ o: 'msg', a: id, txt, ...(loc || {}) });
  mensaje(k, h?.n || 'Amigo', 'a', { yo: true, txt, ...(ok ? {} : { fallo: 1 }) }, 0);
}

/* ======================================================================
   MAPA Y RUTAS (por el centro de las calles)
   ====================================================================== */
let G = null;
function lineas() {
  const T = []; for (const c of CALLES) { const w = c.x1 - c.x0, h = c.z1 - c.z0; if (w >= h) T.push({ h: 1, c: (c.z0 + c.z1) / 2, a: c.x0, b: c.x1 }); else T.push({ h: 0, c: (c.x0 + c.x1) / 2, a: c.z0, b: c.z1 }); }
  return T;
}
function grafo() {
  if (G && G.n === CALLES.length) return G;
  const T = lineas(), nodos = [], idx = new Map(), en = T.map(() => new Set());
  const nodo = (x, z) => { const k = Math.round(x) + ',' + Math.round(z); if (!idx.has(k)) { idx.set(k, nodos.length); nodos.push({ x, z, ady: [] }); } return idx.get(k); };
  T.forEach((l, i) => {
    en[i].add(l.h ? nodo(l.a, l.c) : nodo(l.c, l.a)); en[i].add(l.h ? nodo(l.b, l.c) : nodo(l.c, l.b));
    T.forEach((m, j) => { if (m.h === l.h) return; const x = l.h ? m.c : l.c, z = l.h ? l.c : m.c, tl = l.h ? x : z, tm = m.h ? x : z;
      if (tl >= l.a - 3.5 && tl <= l.b + 3.5 && tm >= m.a - 3.5 && tm <= m.b + 3.5) { const k = nodo(x, z); en[i].add(k); en[j].add(k); } });
  });
  const ordenL = T.map((l, i) => [...en[i]].sort((p, q) => (l.h ? nodos[p].x - nodos[q].x : nodos[p].z - nodos[q].z)));
  ordenL.forEach((L) => { for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i], d = dist(nodos[a], nodos[b]); if (a !== b) { nodos[a].ady.push([b, d]); nodos[b].ady.push([a, d]); } } });
  G = { n: CALLES.length, T, nodos, en: ordenL }; return G;
}
function proyecta(x, z) {
  let b = null; grafo().T.forEach((l, i) => { const t = Math.max(l.a, Math.min(l.b, l.h ? x : z)), px = l.h ? t : l.c, pz = l.h ? l.c : t, d = Math.hypot(px - x, pz - z); if (!b || d < b.d) b = { i, x: px, z: pz, t, d }; });
  return b;
}
/** Ruta por calles de (x0,z0) a (x1,z1): { pts:[{x,z}], total }. pts[0] es el punto de salida. */
function calcula(x0, z0, x1, z1) {
  const g = grafo(), N = g.nodos.map((n) => ({ x: n.x, z: n.z, ady: n.ady.slice() })), A = proyecta(x0, z0), B = proyecta(x1, z1);
  const une = (a, b) => { const d = dist(N[a], N[b]); N[a].ady.push([b, d]); N[b].ady.push([a, d]); };
  const mete = (p) => { const k = N.length, l = g.T[p.i]; N.push({ x: p.x, z: p.z, ady: [] }); let lo = null, hi = null;
    for (const j of g.en[p.i]) { const t = l.h ? g.nodos[j].x : g.nodos[j].z; if (t <= p.t && (lo === null || t > lo[1])) lo = [j, t]; if (t >= p.t && (hi === null || t < hi[1])) hi = [j, t]; }
    if (lo) une(k, lo[0]); if (hi && (!lo || hi[0] !== lo[0])) une(k, hi[0]); return k; };
  const a = mete(A), b = mete(B); if (A.i === B.i) une(a, b);
  const dd = N.map(() => Infinity), prev = N.map(() => -1), hecho = N.map(() => false); dd[a] = 0;
  for (;;) { let u = -1; for (let i = 0; i < N.length; i++) if (!hecho[i] && dd[i] < Infinity && (u < 0 || dd[i] < dd[u])) u = i; if (u < 0 || u === b) break; hecho[u] = true;
    for (const [v, w] of N[u].ady) if (dd[u] + w < dd[v]) { dd[v] = dd[u] + w; prev[v] = u; } }
  const camino = []; if (dd[b] < Infinity) for (let u = b; u >= 0; u = prev[u]) camino.unshift({ x: N[u].x, z: N[u].z });
  let pts = [{ x: x0, z: z0 }, ...camino, { x: x1, z: z1 }];
  pts = pts.filter((p, i) => i === 0 || dist(p, pts[i - 1]) > .8);
  // quita puntos en línea recta, para que las indicaciones solo salgan en los giros
  for (let i = pts.length - 2; i >= 1; i--) { const p = pts[i - 1], q = pts[i], r = pts[i + 1], ax = q.x - p.x, az = q.z - p.z, bx = r.x - q.x, bz = r.z - q.z, la = Math.hypot(ax, az) || 1, lb = Math.hypot(bx, bz) || 1;
    if (Math.abs((ax * bz - az * bx) / la / lb) < .08 && ax * bx + az * bz > 0) pts.splice(i, 1); }
  let total = 0; for (let i = 1; i < pts.length; i++) total += dist(pts[i], pts[i - 1]);
  return { pts, total };
}
/** Siguiente indicación: giro (izq/der/recto) y metros hasta él. */
function indicacion(pts) {
  let acum = 0;
  for (let i = 1; i < pts.length - 1; i++) { acum += dist(pts[i - 1], pts[i]); const ax = pts[i].x - pts[i - 1].x, az = pts[i].z - pts[i - 1].z, bx = pts[i + 1].x - pts[i].x, bz = pts[i + 1].z - pts[i].z, la = Math.hypot(ax, az) || 1, lb = Math.hypot(bx, bz) || 1, cr = (ax * bz - az * bx) / la / lb;
    if (Math.abs(cr) > .5 && acum > 3) return { giro: cr > 0 ? 'der' : 'izq', m: acum }; if (Math.abs(cr) > .5) acum = 0; }
  let t = 0; for (let i = 1; i < pts.length; i++) t += dist(pts[i], pts[i - 1]); return { giro: 'recto', m: t };
}
let RUTA = null, gpsPuesto = null;
function calcRuta() {
  const H = window.pe?.historia; let obj = null, mision = false;
  if (D().ruta) obj = D().ruta; else if (H?.activa) { const c = aCalle(H.destino?.()); if (c) { obj = { ...c, n: H.activa.m.n }; mision = true; } }
  if (!obj) { RUTA = null; return; }
  const s = dondeEstoy(); if (!s) { RUTA = { pts: [], total: 0, obj, mision, fuera: true }; return; }
  RUTA = { ...calcula(s.x, s.z, obj.x, obj.z), obj, mision, fuera: P.zona !== 'calle' };
}
function ponerRuta(x, z, n) {
  D().ruta = { x, z, n: n || `tu marca (${cercaDe(x, z)})` }; gpsPuesto = null; calcRuta(); guiar();
  aviso(`Ruta a <b>${esc(D().ruta.n)}</b>${RUTA?.total ? ` · ${Math.round(RUTA.total)} m` : ''}. Sigue el rombo amarillo.`, 2.4, 'bien');
}
function quitarRuta() { D().ruta = null; P.gps = null; gpsPuesto = null; RUTA = null; }
function guiar() {
  calcRuta(); const r = D().ruta; if (!r) return;
  if (gpsPuesto && !P.gps) { quitarRuta(); refrescar('mapa'); return; } // alguien quitó el GPS o el juego dijo «Has llegado»
  if (P.zona === 'calle' && Math.hypot(P.x - r.x, P.z - r.z) < 7) { const n = r.n; quitarRuta(); aviso(`Has llegado a <b>${esc(n)}</b>`, 2, 'bien'); refrescar('mapa'); return; }
  if (!RUTA || RUTA.fuera || !RUTA.pts.length) { P.gps = { x: r.x, z: r.z }; gpsPuesto = 'fin'; return; }
  const pts = RUTA.pts, yo = pts[0]; let sig = pts[pts.length - 1], fin = true;
  for (let i = 1; i < pts.length; i++) if (dist(yo, pts[i]) > 9) { sig = pts[i]; fin = i === pts.length - 1; break; }
  P.gps = { x: sig.x, z: sig.z }; gpsPuesto = fin ? 'fin' : 'medio';
}
/** Para el minimapa y otros: los puntos de la ruta actual, o null. */
export function rutaActual() { return RUTA && RUTA.pts.length > 1 ? RUTA.pts.map((p) => ({ x: p.x, z: p.z })) : null; }

const MV = { cx: -12, cz: 10, k: 0 };
let cvMapa = null, mapaT = 0;
function pintaMapa() {
  const cv = cvMapa; if (!cv?.isConnected) return; const pe = window.pe, M = pe?.mini, W = cv.clientWidth, Hh = cv.clientHeight; if (!W || !Hh) return;
  const dpr = Math.min(2, devicePixelRatio || 1); if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(Hh * dpr); }
  if (!MV.k) MV.k = Math.min(W / 300, Hh / 270);
  const g = cv.getContext('2d'), k = MV.k, aPx = (x, z) => [(x - MV.cx) * k + W / 2, (z - MV.cz) * k + Hh / 2], t = performance.now();
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#16405f'; g.fillRect(0, 0, W, Hh);
  if (M?.F) { const [dx, dy] = aPx(M.MX, M.MZ); g.imageSmoothingEnabled = true; g.drawImage(M.F, dx, dy, M.F.width / M.ESC * k, M.F.height / M.ESC * k); }
  g.fillStyle = 'rgba(8,10,24,.18)'; g.fillRect(0, 0, W, Hh);
  // ruta
  if (RUTA && RUTA.pts.length > 1) {
    g.lineJoin = g.lineCap = 'round'; const camino = () => { g.beginPath(); RUTA.pts.forEach((p, i) => { const [x, y] = aPx(p.x, p.z); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); };
    camino(); g.strokeStyle = 'rgba(6,20,60,.85)'; g.lineWidth = 9; g.stroke(); camino(); g.strokeStyle = RUTA.mision ? '#ffc83a' : '#3aa8ff'; g.lineWidth = 5; g.stroke();
    camino(); g.setLineDash([1, 11]); g.lineDashOffset = -t / 45; g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 2.6; g.stroke(); g.setLineDash([]);
  }
  const r = Math.max(6, Math.min(10, 6.5 * k));
  for (const i of M?.ICONOS || []) { const [x, y] = aPx(i.x, i.z); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = i.color; g.fill(); g.lineWidth = 1.5; g.strokeStyle = 'rgba(0,0,0,.8)'; g.stroke(); g.fillStyle = '#fff'; g.font = `700 ${Math.round(r * 1.25)}px Fredoka`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(i.letra, x, y + .5); }
  // destino de la misión (rombo amarillo que late)
  const H = pe?.historia, dm = aCalle(H?.activa ? H.destino?.() : H?.siguiente?.() ? { x: H.siguiente().x, z: H.siguiente().z, zona: H.siguiente().zona } : null);
  if (dm) { const [x, y] = aPx(dm.x, dm.z), s = 8 + Math.sin(t / 220) * 1.5; g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillStyle = '#ffd23a'; g.strokeStyle = '#000'; g.lineWidth = 2; g.fillRect(-s / 2 - 1, -s / 2 - 1, s + 2, s + 2); g.strokeRect(-s / 2 - 1, -s / 2 - 1, s + 2, s + 2); g.restore(); }
  // destino elegido (chincheta)
  const ro = D().ruta; if (ro) { const [x, y] = aPx(ro.x, ro.z); g.save(); g.translate(x, y); g.fillStyle = '#ff3a5a'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-9, -12, -8, -22, 0, -22); g.bezierCurveTo(8, -22, 9, -12, 0, 0); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(0, -15, 3, 0, 7); g.fill(); g.restore(); }
  for (const a of red()?.otros?.values() || []) { const ax = a.coche ? a.cx : a.x, az = a.coche ? a.cz : a.z, [x, y] = aPx(ax, az); g.beginPath(); g.arc(x, y, 7, 0, 7); g.fillStyle = '#3ad8ff'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = '#05303a'; g.font = '700 9px Fredoka'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(a.obj?.n || 'A')[0].toUpperCase(), x, y + .5); }
  // tú
  const yo = dondeEstoy(); if (yo) { const [x, y] = aPx(yo.x, yo.z); g.beginPath(); g.arc(x, y, 14 + Math.sin(t / 300) * 2, 0, 7); g.fillStyle = 'rgba(58,168,255,.22)'; g.fill();
    g.save(); g.translate(x, y); if (P.zona === 'calle') g.rotate(-(pe?.J?.yaw || 0)); g.fillStyle = '#fff'; g.strokeStyle = '#1a5ad0'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -9); g.lineTo(7, 7); g.lineTo(0, 3.5); g.lineTo(-7, 7); g.closePath(); g.fill(); g.stroke(); g.restore(); }
}
function bucleMapa() { if (!cvMapa?.isConnected) return; const ahora = performance.now(); if (ahora - mapaT > 45) { mapaT = ahora; pintaMapa(); } requestAnimationFrame(bucleMapa); }
function enlazarMapa(cv) {
  cvMapa = cv; let ini = null, movido = false;
  const mundo = (e) => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left - r.width / 2) / MV.k + MV.cx, z: (e.clientY - r.top - r.height / 2) / MV.k + MV.cz, px: e.clientX - r.left, py: e.clientY - r.top }; };
  cv.onpointerdown = (e) => { ini = { x: e.clientX, y: e.clientY, cx: MV.cx, cz: MV.cz }; movido = false; cv.setPointerCapture?.(e.pointerId); };
  cv.onpointermove = (e) => { if (!ini) return; const dx = e.clientX - ini.x, dy = e.clientY - ini.y; if (Math.hypot(dx, dy) > 5) movido = true; if (movido) { MV.cx = ini.cx - dx / MV.k; MV.cz = ini.cz - dy / MV.k; } };
  cv.onpointerup = (e) => { if (!ini) return; const fue = movido; ini = null; if (fue) return; const w = mundo(e);
    // ¿ha tocado un sitio con nombre o un amigo?
    let mejor = null, md = 16 / MV.k; for (const s of sitios()) { const d = Math.hypot(s.x - w.x, s.z - w.z); if (d < md) { md = d; mejor = s; } }
    for (const a of red()?.otros?.values() || []) { const d = Math.hypot(a.x - w.x, a.z - w.z); if (d < md) { md = d; mejor = { x: a.x, z: a.z, n: a.obj?.n || 'Tu amigo' }; } }
    if (mejor) ponerRuta(mejor.x, mejor.z, mejor.n); else ponerRuta(w.x, w.z); movil(RED, 'mapa'); };
  cv.onwheel = (e) => { e.preventDefault(); const w = mundo(e), f = e.deltaY < 0 ? 1.18 : 1 / 1.18; zoom(f, w); };
  requestAnimationFrame(bucleMapa);
}
function zoom(f, w) { const k0 = MV.k, k1 = Math.max(.6, Math.min(6, k0 * f)); if (w) { MV.cx = w.x - (w.x - MV.cx) * k0 / k1; MV.cz = w.z - (w.z - MV.cz) * k0 / k1; } MV.k = k1; pintaMapa(); }
function infoRuta() {
  if (!RUTA) return `<div class="mvInstr nada">${svg('ruta', 26)}<span><b>Sin ruta</b><small>Toca el mapa o elige un destino abajo</small></span></div>`;
  if (RUTA.fuera) return `<div class="mvInstr">${svg('flecha', 26)}<span><b>Sal a la calle</b><small>Ruta a ${esc(RUTA.obj.n)}</small></span></div>`;
  const ind = indicacion(RUTA.pts), ic = { izq: 'girarIzq', der: 'girarDer', recto: 'recto' }[ind.giro], tx = { izq: 'Gira a la izquierda', der: 'Gira a la derecha', recto: 'Sigue recto' }[ind.giro];
  const m = Math.round(ind.m / 5) * 5, pie = Math.ceil(RUTA.total / 6.8 / 60), coche = Math.max(5, Math.round(RUTA.total / 16 / 5) * 5);
  return `<div class="mvInstr ${RUTA.mision ? 'mision' : ''}">${svg(ic, 30)}<span><b>${tx}${ind.giro === 'recto' ? '' : ` en ${m} m`}</b><small>${esc(RUTA.obj.n)} · ${Math.round(RUTA.total)} m · ${pie} min a pie · ${coche} s en coche</small></span></div>`;
}

/* ======================================================================
   CÁMARA Y GALERÍA (fotos guardadas en el navegador, IndexedDB)
   ====================================================================== */
const FILTROS = { normal: ['Normal', 'none'], vivo: ['Vivo', 'saturate(1.45) contrast(1.08)'], bn: ['B/N', 'grayscale(1) contrast(1.18)'], sepia: ['Sepia', 'sepia(.85) contrast(1.05) brightness(1.04)'],
  noche: ['Noche', 'saturate(1.3) hue-rotate(-14deg) contrast(1.22) brightness(.9)'], retro: ['Retro', 'sepia(.35) saturate(.85) contrast(.92) brightness(1.08)'], frio: ['Frío', 'saturate(.9) hue-rotate(18deg) brightness(1.05)'] };
const VINETA = { noche: 1, retro: 1, bn: 1, sepia: 1 };
const FORMATOS = { '4:3': 4 / 3, '1:1': 1, '16:9': 16 / 9, '9:16': 9 / 16 };
const MAXF = 30;
const FDB = { db: null, lista: null,
  abrir() { this.db ||= new Promise((ok) => { try { const q = indexedDB.open('movida-fotos', 1); q.onupgradeneeded = () => q.result.createObjectStore('fotos', { keyPath: 'id' }); q.onsuccess = () => ok(q.result); q.onerror = () => ok(null); } catch { ok(null); } }); return this.db; },
  async todas() { if (this.lista) return this.lista; const db = await this.abrir(); if (!db) { this.lista = []; return this.lista; }
    return new Promise((ok) => { try { const r = db.transaction('fotos').objectStore('fotos').getAll(); r.onsuccess = () => { this.lista = r.result.sort((a, b) => b.id - a.id); ok(this.lista); }; r.onerror = () => { this.lista = []; ok(this.lista); }; } catch { this.lista = []; ok(this.lista); } }); },
  async guarda(f, nueva) { const L = await this.todas(); if (nueva) L.unshift(f); const sobran = nueva ? L.splice(MAXF) : []; const db = await this.abrir(); if (!db) return; try { const s = db.transaction('fotos', 'readwrite').objectStore('fotos'); s.put(f); for (const x of sobran) s.delete(x.id); } catch { /* sin sitio */ } },
  async quita(id) { const L = await this.todas(), i = L.findIndex((f) => f.id === id); if (i >= 0) L.splice(i, 1); const db = await this.abrir(); if (db) try { db.transaction('fotos', 'readwrite').objectStore('fotos').delete(id); } catch { /* nada */ } } };
FDB.todas();
const filtroCss = (f) => (FILTROS[f]?.[1] && FILTROS[f][1] !== 'none' ? `filter:${FILTROS[f][1]}` : '');
const imgFoto = (f, cls = '') => `<span class="mvFotoI ${VINETA[f.filtro] ? 'vin' : ''} ${cls}"><img src="${f.url}" alt="Foto: ${esc(f.lugar)}" style="${filtroCss(f.filtro)}" draggable="false"></span>`;

let camOn = false, AC = null;
function clic() {
  try { AC ||= new (window.AudioContext || window.webkitAudioContext)(); const n = AC.createBuffer(1, AC.sampleRate * .09 | 0, AC.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 4);
    for (const [cu, v] of [[0, .4], [.07, .25]]) { const s = AC.createBufferSource(), g = AC.createGain(), f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2600; f.Q.value = .8; g.gain.value = v; s.buffer = n; s.connect(f).connect(g).connect(AC.destination); s.start(AC.currentTime + cu); } } catch { /* sin audio */ }
}
function entrarCamara() {
  if (UI.abierto) cerrar(); camOn = true; document.body.classList.add('mvCamara');
  let o = document.getElementById('mvCam'); if (!o) { o = document.createElement('div'); o.id = 'mvCam'; document.body.append(o); }
  pintaCamara(); document.getElementById('aviso')?.classList.remove('ver');
}
function pintaCamara() {
  const o = document.getElementById('mvCam'); if (!o) return; const c = D().cam, ar = FORMATOS[c.fmt] || 4 / 3, aw = innerWidth * .9, ah = Math.max(160, innerHeight - 250);
  let w = aw, h = w / ar; if (h > ah) { h = ah; w = h * ar; }
  const ult = FDB.lista?.[0], L0 = Math.round(innerWidth / 2 - w / 2), T0 = Math.round(innerHeight / 2 - 90 - h / 2), R0 = L0 + Math.round(w), B0 = T0 + Math.round(h);
  const sombra = `<i class="mvSombra" style="left:0;top:0;right:0;height:${T0}px"></i><i class="mvSombra" style="left:0;top:${B0}px;right:0;bottom:0"></i><i class="mvSombra" style="left:0;top:${T0}px;width:${L0}px;height:${B0 - T0}px"></i><i class="mvSombra" style="left:${R0}px;top:${T0}px;right:0;height:${B0 - T0}px"></i>`;
  o.innerHTML = sombra + `<div class="mvVisor ${VINETA[c.f] ? 'vin' : ''}" style="left:${L0}px;top:${T0}px;width:${R0 - L0}px;height:${B0 - T0}px;${FILTROS[c.f][1] !== 'none' ? `backdrop-filter:${FILTROS[c.f][1]};-webkit-backdrop-filter:${FILTROS[c.f][1]}` : ''}">
      <i class="v1"></i><i class="v2"></i><i class="h1"></i><i class="h2"></i><b class="e1"></b><b class="e2"></b><b class="e3"></b><b class="e4"></b>
      <span class="mvVisorInfo">${svg('pin', 14)} ${esc(lugarTxt())} · Día ${P.dia} · ${horaTxt()}</span><span class="mvVisorF">${FILTROS[c.f][0]} · ${c.fmt}</span></div>
    <div class="mvCamBar">
      <div class="mvChips">${Object.keys(FORMATOS).map((k) => `<button class="mvChip ${c.fmt === k ? 'on' : ''}" data-fmt="${k}">${svg('encuadre', 14)}${k}</button>`).join('')}</div>
      <div class="mvChips">${Object.entries(FILTROS).map(([k, [n, css]]) => `<button class="mvChip mvFil ${c.f === k ? 'on' : ''}" data-fil="${k}"><i style="${css !== 'none' ? `filter:${css}` : ''}"></i>${n}</button>`).join('')}</div>
      <div class="mvCamCtrl"><button class="mvCamGal" data-cam="galeria" title="Galería">${ult ? `<img src="${ult.url}" alt="" style="${filtroCss(ult.filtro)}">` : svg('galeria', 24)}</button>
        <button class="mvDisp" data-cam="foto" aria-label="Hacer foto"><i></i></button><button class="mvCamSal" data-cam="salir" title="Volver al móvil">${svg('atras', 24)}</button></div>
      <small>Clic o Intro: foto · N: filtro · M: encuadre · V: cambiar cámara · Tab: volver</small></div>`;
  o.querySelectorAll('[data-fmt]').forEach((b) => { b.onclick = () => { c.fmt = b.dataset.fmt; pintaCamara(); }; });
  o.querySelectorAll('[data-fil]').forEach((b) => { b.onclick = () => { c.f = b.dataset.fil; pintaCamara(); }; });
  o.querySelector('[data-cam="foto"]').onclick = () => foto();
  o.querySelector('[data-cam="galeria"]').onclick = () => { salirCamara(); movil(RED, 'galeria'); };
  o.querySelector('[data-cam="salir"]').onclick = () => { salirCamara(); movil(RED, 'inicio'); };
}
function salirCamara() { camOn = false; document.body.classList.remove('mvCamara'); document.getElementById('mvCam')?.remove(); }
function otroFiltro(d) { const K = Object.keys(FILTROS), c = D().cam; c.f = K[(K.indexOf(c.f) + d + K.length) % K.length]; pintaCamara(); }
function otroFormato() { const K = Object.keys(FORMATOS), c = D().cam; c.fmt = K[(K.indexOf(c.fmt) + 1) % K.length]; pintaCamara(); }
/** Hace la foto de lo que se ve dentro del visor (sin el HUD). */
function foto() {
  const pe = window.pe, cv = document.getElementById('lienzo'), v = document.querySelector('#mvCam .mvVisor'); if (!pe || !cv || !v) return null;
  const r = v.getBoundingClientRect(), cr = cv.getBoundingClientRect(), sx = cv.width / cr.width, sy = cv.height / cr.height;
  try { pe.cuadro(0.0001); } catch { /* sigue con lo que haya */ } // pinta un cuadro ahora mismo para poder leer el lienzo
  const W = Math.min(1100, Math.round(r.width * sx)), H = Math.round(W * r.height / r.width), c = document.createElement('canvas'); c.width = W; c.height = H;
  c.getContext('2d').drawImage(cv, (r.left - cr.left) * sx, (r.top - cr.top) * sy, r.width * sx, r.height * sy, 0, 0, W, H);
  const f = { id: Date.now(), url: c.toDataURL('image/jpeg', .86), filtro: D().cam.f, fmt: D().cam.fmt, lugar: lugarTxt(), dia: P.dia, hora: horaTxt(), w: W, h: H };
  FDB.guarda(f, true); clic();
  const fl = document.createElement('div'); fl.id = 'mvFlash'; document.body.append(fl); setTimeout(() => fl.remove(), 420);
  const vu = document.createElement('div'); vu.className = 'mvVuela'; vu.innerHTML = imgFoto(f); const g = document.querySelector('#mvCam .mvCamGal')?.getBoundingClientRect();
  vu.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`; document.body.append(vu);
  requestAnimationFrame(() => requestAnimationFrame(() => { if (g) vu.style.cssText = `left:${g.left}px;top:${g.top}px;width:${g.width}px;height:${g.height}px;opacity:.2;border-radius:12px`; }));
  setTimeout(() => { vu.remove(); if (camOn) pintaCamara(); }, 520);
  window.dispatchEvent(new CustomEvent('meta', { detail: 'foto' }));
  return f;
}

/* ======================================================================
   APUESTAS (solo dinero del juego)
   ====================================================================== */
function apu() { const a = D().apu; if (a.dia !== P.dia) { a.dia = P.dia; a.hoy = 0; if (a.limSig) { a.lim = a.limSig; a.limSig = 0; } } return a; }
const quedaHoy = () => { const a = apu(); return Math.max(0, a.lim - a.hoy); };
const maxApuesta = () => Math.max(0, Math.min(quedaHoy(), Math.floor(P.dinero * .5)));
const enPausa = () => apu().pausa > minAbs();
function puede(v) {
  const a = apu(); if (enPausa()) return `Pausa por racha: vuelve a las ${horaTxt(a.pausa % 1440)}`;
  if (v < 10) return 'La apuesta mínima son 10 €'; if (v > quedaHoy()) return quedaHoy() < 10 ? 'Has llegado a tu límite de hoy' : `Te quedan ${euros(quedaHoy())} de tu límite de hoy`;
  if (v > P.dinero * .5) return 'Como mucho, la mitad de lo que llevas encima'; return true;
}
const ganadoLimpio = () => (P.ganado || 0) - apu().mio;
function ofertas() {
  const H = window.pe?.historia, L = [], hora = Math.floor(minAbs() / 60);
  const sig = H?.siguiente?.(); if (sig && !H.activa) L.push({ tipo: 'mision', n: `Supera «${sig.n}» a la primera`, sub: 'Sin fallarla, antes de que acabe el día de mañana', cuota: 1.6, mid: sig.id, dur: 2880 });
  if (P.zona === 'calle') {
    const S = sitios().map((s, i) => ({ ...s, d: Math.hypot(s.x - P.x, s.z - P.z), o: (i * 7919 + hora * 104729) % 97 })).filter((s) => s.d > 70 && s.d < 280).sort((a, b) => a.o - b.o).slice(0, 2);
    for (const s of S) { const seg = Math.round(s.d / 6 + 14); L.push({ tipo: 'llegar', n: `Llega a ${s.n} en ${seg} s`, sub: `${Math.round(s.d)} m en línea recta · andando, corriendo o en coche`, cuota: 1.9, x: s.x, z: s.z, lug: s.n, seg }); }
  }
  const meta = Math.max(150, Math.round(P.dinero * .25 / 50) * 50); L.push({ tipo: 'dinero', n: `Gana ${euros(meta)} en tres horas`, sub: `Antes de las ${horaTxt((Math.floor(P.hora) + 180) % 1440)} · no cuentan las apuestas`, cuota: 2, meta, dur: 180 });
  const noche = P.hora >= 20 * 60 || P.hora < 4 * 60; if (noche) { const hasta = P.hora >= 20 * 60 ? (P.dia + 1) * 1440 + 360 : P.dia * 1440 + 360; L.push({ tipo: 'fama', n: 'Sube 15 de fama esta noche', sub: 'Antes de las 06:00 · baila, invita, entra al VIP', cuota: 1.8, meta: 15, hasta }); }
  return L;
}
function apostarReto(o, v) {
  const ok = puede(v); if (ok !== true) { aviso(ok, 2.2, 'mal'); return false; } if (!pagarA(v, 'Apuesta')) return false; const a = apu(); a.hoy += v;
  const b = { id: Math.random().toString(36).slice(2, 9), tipo: o.tipo, n: o.n, v, cuota: o.cuota, estado: 'curso' };
  if (o.tipo === 'mision') { b.mid = o.mid; b.fin = minAbs() + o.dur; }
  if (o.tipo === 'llegar') { b.x = o.x; b.z = o.z; b.lug = o.lug; b.finR = Date.now() + o.seg * 1000; b.iniR = Date.now(); ponerRuta(o.x, o.z, o.lug); }
  if (o.tipo === 'dinero') { b.g0 = ganadoLimpio(); b.meta = o.meta; b.fin = minAbs() + o.dur; b.ini = minAbs(); }
  if (o.tipo === 'fama') { b.f0 = P.fama || 0; b.meta = o.meta; b.fin = o.hasta; b.ini = minAbs(); }
  a.act.push(b); aviso(`Apuesta hecha: <b>${esc(o.n)}</b> · ${euros(v)} para ganar ${euros(Math.round(v * o.cuota))}`, 3, 'bien');
  if (o.tipo === 'llegar') cerrar();
  return true;
}
/** Cierra una apuesta: gano true/false, o null para devolver el dinero. */
function resolver(b, gano, motivo = '') {
  const a = apu(), i = a.act.indexOf(b); if (i < 0) return; a.act.splice(i, 1);
  if (b.estado === 'propuesta' || b.estado === 'recibida') gano = null;
  if (gano === null) { if (b.pagada !== false && b.estado !== 'recibida') { cobrar(b.v, 'Apuesta devuelta'); a.mio += b.v; a.hoy = Math.max(0, a.hoy - b.v); } a.hist.unshift({ n: b.n, v: b.v, r: 0, m: minAbs() }); if (b.estado !== 'recibida') aviso(`Apuesta anulada${motivo ? ': ' + motivo : ''}. Te devuelven ${euros(b.v)}.`, 3); }
  else if (gano) { const pago = Math.round(b.v * b.cuota); cobrar(pago, 'Apuesta ganada'); a.mio += pago; a.gan += pago - b.v; a.racha = a.racha > 0 ? a.racha + 1 : 1; a.hist.unshift({ n: b.n, v: b.v, r: pago - b.v, m: minAbs() }); try { sonido('premio'); } catch { /* nada */ } aviso(`Apuesta ganada: <b>+${euros(pago - b.v)}</b>${motivo ? ' · ' + motivo : ''}`, 3.2, 'bien'); }
  else { a.per += b.v; a.racha = a.racha < 0 ? a.racha - 1 : -1; a.hist.unshift({ n: b.n, v: b.v, r: -b.v, m: minAbs() }); try { sonido('mal'); } catch { /* nada */ } aviso(`Apuesta perdida: −${euros(b.v)}${motivo ? ' · ' + motivo : ''}`, 3, 'mal'); }
  a.hist = a.hist.slice(0, 30);
  if (gano === false && a.racha <= -3) { const larga = a.racha <= -5; a.pausa = larga ? (P.dia + 1) * 1440 + 8 * 60 : minAbs() + 60;
    setTimeout(() => aviso(larga ? `Llevas ${-a.racha} apuestas perdidas seguidas. Se acabó por hoy: el móvil no te deja apostar hasta mañana a las 08:00.` : `Llevas ${-a.racha} perdidas seguidas. Para un rato: una hora sin apostar para enfriar la cabeza.`, 5, 'mal'), 1800); }
  if (gano && (a.racha === 3 || a.racha === 5)) setTimeout(() => aviso(`Racha de ${a.racha} ganadas. Las rachas se acaban: no subas la apuesta.`, 4, 'fiesta'), 1800);
  refrescar('apuestas');
}
function apuestaMision(mid, ok) { for (const b of [...apu().act]) if (b.tipo === 'mision' && b.mid === mid) resolver(b, ok, ok ? 'misión superada' : 'misión fallida'); }
/* --- entre amigos --- */
const RETOS_AMIGO = { carrera: 'Carrera', dinero: 'Quién gana más en 5 min' };
function descReto(tipo, lug) { return tipo === 'carrera' ? `Carrera hasta ${lug}` : 'Quién gana más dinero en 5 minutos'; }
function retar(fid, fn, tipo, v, lug) {
  const ok = puede(v); if (ok !== true) { aviso(ok, 2.2, 'mal'); return; } if (!red()?.otros?.has(fid)) { aviso('Tu amigo ya no está en la ciudad', 2, 'mal'); return; }
  if (!pagarA(v, 'Apuesta')) return; const a = apu(); a.hoy += v; const id = Math.random().toString(36).slice(2, 9);
  const b = { id, tipo, n: descReto(tipo, lug?.n), v, cuota: 2, contra: { id: fid, n: fn }, estado: 'propuesta', creada: Date.now(), ...(lug ? { x: lug.x, z: lug.z, lug: lug.n } : {}) };
  a.act.push(b); manda({ o: 'reto', a: fid, id, tipo, v, ...(lug ? { x: Math.round(lug.x * 10) / 10, z: Math.round(lug.z * 10) / 10, l: lug.n } : {}) });
  mensaje('a:' + fid, fn, 'a', { yo: true, txt: `Te reto: ${b.n}. Van ${euros(v)}.` }, 0); aviso(`Reto enviado a <b>${esc(fn)}</b>. Esperando respuesta.`, 2.4, 'bien');
}
function empezarReto(b) {
  b.estado = 'curso'; b.iniR = Date.now(); b.finR = b.iniR + (b.tipo === 'carrera' ? 240e3 : 300e3); b.g0 = ganadoLimpio();
  if (b.tipo === 'carrera') ponerRuta(b.x, b.z, b.lug); aviso(`¡Reto en marcha contra <b>${esc(b.contra.n)}</b>! ${esc(b.n)}`, 3, 'fiesta');
}
function aceptarReto(b) {
  const ok = puede(b.v); if (ok !== true) { aviso(ok, 2.2, 'mal'); return; } if (!pagarA(b.v, 'Apuesta')) return; apu().hoy += b.v; b.pagada = true;
  manda({ o: 'acepta', a: b.contra.id, id: b.id }); empezarReto(b); refrescar();
}
function rechazarReto(b) { manda({ o: 'rechaza', a: b.contra.id, id: b.id }); const a = apu(); a.act.splice(a.act.indexOf(b), 1); aviso('Reto rechazado', 1.6); refrescar(); }
function apuestaRed(id, n, d) {
  const a = apu(), b = a.act.find((q) => q.id === d.id && q.contra?.id === id);
  if (d.o === 'reto' && !b) { const tipo = d.tipo === 'dinero' ? 'dinero' : 'carrera', v = Math.max(10, Math.min(100000, Math.round(+d.v || 0))), lug = tipo === 'carrera' ? { x: +d.x, z: +d.z, n: String(d.l || 'el destino').slice(0, 40) } : null;
    if (tipo === 'carrera' && !(Number.isFinite(lug.x) && Number.isFinite(lug.z))) return;
    a.act.push({ id: String(d.id).slice(0, 12), tipo, n: descReto(tipo, lug?.n), v, cuota: 2, contra: { id, n }, estado: 'recibida', creada: Date.now(), pagada: false, ...(lug ? { x: lug.x, z: lug.z, lug: lug.n } : {}) });
    mensaje('a:' + id, n, 'a', { txt: `Te reto: ${descReto(tipo, lug?.n)}. Van ${euros(v)}.`, acc: { t: 'reto', id: String(d.id).slice(0, 12) } }); return; }
  if (!b) return;
  if (d.o === 'acepta' && b.estado === 'propuesta') { empezarReto(b); refrescar(); }
  else if (d.o === 'rechaza' && b.estado === 'propuesta') { b.estado = 'curso'; resolver(b, null, `${n} no quiere`); }
  else if (d.o === 'cancela') { if (b.estado === 'recibida') { a.act.splice(a.act.indexOf(b), 1); refrescar(); } else resolver(b, null, `${n} lo ha cancelado`); }
  else if (d.o === 'gana' && b.estado === 'curso') resolver(b, false, `${n} ha llegado antes`);
  else if (d.o === 'dato' && b.estado === 'curso') { b.suyo = +d.val || 0; compara(b); }
}
function compara(b) { if (b.mioV === undefined || b.suyo === undefined) return; if (b.mioV === b.suyo) resolver(b, null, 'empate'); else resolver(b, b.mioV > b.suyo, `tú ${euros(b.mioV)} · ${b.contra.n} ${euros(b.suyo)}`); }
function apuestasTick() {
  const a = apu(), ahora = Date.now(), m = minAbs(), otros = red()?.otros;
  for (const b of [...a.act]) {
    if (b.contra && !otros?.has(b.contra.id)) { if (b.estado === 'recibida') { a.act.splice(a.act.indexOf(b), 1); continue; } resolver(b, null, `${b.contra.n} se ha ido`); continue; }
    if (b.estado === 'propuesta' && ahora - b.creada > 90e3) { manda({ o: 'cancela', a: b.contra.id, id: b.id }); b.estado = 'curso'; resolver(b, null, 'nadie respondió'); continue; }
    if (b.estado === 'recibida') { if (ahora - b.creada > 90e3) a.act.splice(a.act.indexOf(b), 1); continue; }
    if (b.estado !== 'curso') continue;
    if (b.tipo === 'llegar' || (b.contra && b.tipo === 'carrera')) {
      if (P.zona === 'calle' && Math.hypot(P.x - b.x, P.z - b.z) < 7) { if (b.contra) manda({ o: 'gana', a: b.contra.id, id: b.id }); resolver(b, true, b.contra ? `has llegado antes que ${b.contra.n}` : 'a tiempo'); continue; }
      if (ahora > b.finR) { if (b.contra) resolver(b, null, 'nadie llegó a tiempo'); else resolver(b, false, 'se acabó el tiempo'); continue; }
    }
    if (b.contra && b.tipo === 'dinero') { if (ahora > b.finR && b.mioV === undefined) { b.mioV = Math.round(ganadoLimpio() - b.g0); manda({ o: 'dato', a: b.contra.id, id: b.id, val: b.mioV }); compara(b); } else if (ahora > b.finR + 20e3) resolver(b, null, 'no llegó el resultado'); continue; }
    if (b.tipo === 'dinero') { if (ganadoLimpio() - b.g0 >= b.meta) resolver(b, true, 'objetivo cumplido'); else if (m > b.fin) resolver(b, false, 'se acabó el tiempo'); }
    if (b.tipo === 'fama') { if ((P.fama || 0) - b.f0 >= b.meta) resolver(b, true, 'objetivo cumplido'); else if (m > b.fin) resolver(b, false, 'se hizo de día'); }
    if (b.tipo === 'mision' && m > b.fin) resolver(b, false, 'se acabó el plazo');
  }
}
function progresoApuesta(b) {
  const ahora = Date.now(), m = minAbs();
  if (b.estado === 'propuesta') return [`Esperando a ${esc(b.contra.n)}…`, 1 - (ahora - b.creada) / 90e3];
  if (b.estado === 'recibida') return [`${esc(b.contra.n)} te reta`, 1 - (ahora - b.creada) / 90e3];
  if (b.finR) return [`Quedan ${Math.max(0, Math.ceil((b.finR - ahora) / 1000))} s${b.tipo === 'dinero' ? ` · llevas ${euros(Math.max(0, ganadoLimpio() - b.g0))}` : ''}`, (b.finR - ahora) / (b.finR - b.iniR)];
  if (b.tipo === 'dinero') { const g = Math.max(0, ganadoLimpio() - b.g0); return [`${euros(g)} de ${euros(b.meta)} · hasta las ${horaTxt(b.fin % 1440)}`, g / b.meta]; }
  if (b.tipo === 'fama') { const g = Math.max(0, (P.fama || 0) - b.f0); return [`${Math.round(g)} de ${b.meta} de fama · hasta las 06:00`, g / b.meta]; }
  return [`Plazo: ${cuando(b.fin)}`, Math.max(0, (b.fin - m) / 2880)];
}

/* ======================================================================
   EL TELÉFONO
   ====================================================================== */
let pest = 'inicio', hiloK = null, fotoId = null, RED = null, anterior = null, fotoBorrar = false, amigoSel = null, retoTipo = 'carrera', retoLug = 0;
const PADRE = { hilo: 'chats', taxi: 'contactos', foto: 'galeria' };
const NIVEL = (p) => (p === 'inicio' ? 0 : PADRE[p] ? 2 : 1);
const APPS = [['apuestas', 'Apuestas', 'linear-gradient(145deg,#ffd24a,#e0601a)'], ['cosas', 'Chollazo', 'linear-gradient(145deg,#4ae08a,#14935a)'], ['galeria', 'Galería', 'linear-gradient(145deg,#ff8ab8,#b8337a)'],
  ['historia', 'Historia', 'linear-gradient(145deg,#ffe066,#c08a12)'], ['metas', 'Objetivos', 'linear-gradient(145deg,#c77bff,#6a2fd0)'], ['banco', 'Banco', 'linear-gradient(145deg,#2fd4a8,#0f6a5a)'],
  ['amigos', 'Amigos', 'linear-gradient(145deg,#ff6a8a,#b8224a)'], ['ajustes', 'Ajustes', 'linear-gradient(145deg,#a0a0b4,#4a4a5a)']];
const DOCK = [['chats', 'Mensajes', 'linear-gradient(145deg,#5af07a,#16a03a)'], ['mapa', 'Mapa', 'linear-gradient(145deg,#5ab8ff,#1a50d0)'], ['camara', 'Cámara', 'linear-gradient(145deg,#74748a,#24242c)'], ['contactos', 'Teléfono', 'linear-gradient(145deg,#ffb04a,#e0501a)']];

function barra() {
  const e = Math.max(0, Math.min(100, Math.round(P.energia ?? 100))), r = red();
  return `<span class="mvHora">${horaTxt()}</span><span class="mvIconos">${svg('senal', 16)}${r?.n ? svg('wifi', 16) : ''}<span class="mvBat ${e < 20 ? 'baja' : ''}" title="Energía ${e}"><i style="width:${e}%"></i></span><small>${e}</small></span>`;
}
function isla() {
  if (RUTA && !RUTA.fuera && RUTA.pts.length > 1 && D().ruta) { const ind = indicacion(RUTA.pts); return `<div class="mvIsla ancha">${svg({ izq: 'girarIzq', der: 'girarDer', recto: 'recto' }[ind.giro], 16)}<span>${Math.round(ind.m / 5) * 5} m</span></div>`; }
  const ap = apu().act.filter((b) => b.estado === 'curso').length; if (ap) return `<div class="mvIsla ancha oro">${svg('apuestas', 15)}<span>${ap} en juego</span></div>`;
  return '<div class="mvIsla"></div>';
}
function fondo() { const f = D().fondo && FDB.lista?.find((q) => q.id === D().fondo); return f ? `<img class="mvFondoImg" src="${f.url}" alt="" style="${filtroCss(f.filtro)}">` : ''; }
function icApp([k, n, c], b) { return `<button class="mvAppI" data-app="${k}" title="${n}"><span style="background:${c}">${svg(k, 28)}${b ? `<i>${b > 99 ? '99+' : b}</i>` : ''}</span><small>${n}</small></button>`; }

/* --- pantallas --- */
const V = {};
V.inicio = () => {
  const H = window.pe?.historia, act = H?.activa, sig = H?.siguiente?.(), nl = noLeidos(), a = apu(), enJuego = a.act.filter((b) => b.estado !== 'recibida').length;
  const badge = { chats: nl, cosas: P.anuncios ? Object.keys(P.anuncios).length : 0, apuestas: a.act.length, amigos: red()?.n || 0 };
  let w = '';
  if (act) w += `<button class="mvWidget" data-app="mapa"><small>${svg('diana', 14)} Misión en curso</small><b>${esc(act.m.n)}</b><span>${esc(H.texto?.() || '')}</span></button>`;
  else if (sig) w += `<button class="mvWidget" data-app="historia"><small>${svg('historia', 14)} Capítulo ${sig.cap + 1} · ${CAPS[sig.cap]}</small><b>${esc(sig.n)}</b><span>Siguiente misión: sigue el rombo amarillo</span></button>`;
  if (enJuego) w += `<button class="mvWidget oro" data-app="apuestas"><small>${svg('apuestas', 14)} Apuestas</small><b>${enJuego} en juego</b><span>Hoy: ${euros(a.hoy)} de ${euros(a.lim)}</span></button>`;
  return { sinCab: true, h: `<div class="mvReloj">${horaTxt()}</div><div class="mvFecha">Día ${P.dia} · ${esc(lugarTxt())}</div>${w}
    <div class="mvApps">${APPS.map((x) => icApp(x, badge[x[0]])).join('')}</div>`,
  pie: `<div class="mvDock">${DOCK.map((x) => icApp(x, badge[x[0]])).join('')}</div>` };
};
V.chats = () => {
  const H = Object.values(D().hilos).filter((h) => h.msgs.length), mer = deMercado(), sinL = mer.filter((m) => !m.leido).length;
  const filas = H.map((h) => ({ k: h.k, n: h.n, txt: (h.msgs[h.msgs.length - 1].yo ? 'Tú: ' : '') + h.msgs[h.msgs.length - 1].txt, ult: h.ult, nl: h.nl, llam: h.msgs[h.msgs.length - 1].llam }));
  if (mer.length) filas.push({ k: 'compradores', n: 'Compradores de Chollazo', txt: `${mer[0].quien}: ${mer[0].txt}`, ult: sinL ? minAbs() : 0, nl: sinL });
  filas.sort((a, b) => (b.nl > 0) - (a.nl > 0) || b.ult - a.ult);
  const amigos = red() ? [...red().otros.entries()].filter(([id]) => !D().hilos['a:' + id]?.msgs.length) : [];
  return { t: 'Mensajes', h: (amigos.length ? `<p class="mvSec">Amigos en la ciudad</p><div class="mvChips">${amigos.map(([id, a]) => `<button class="mvChip" data-escribir="${esc(id)}" data-n="${esc(a.obj?.n || 'Amigo')}">${svg('chats', 14)}Escribir a ${esc(a.obj?.n || 'Amigo')}</button>`).join('')}</div>` : '') +
    (filas.length ? `<div class="mvLista">${filas.map((f) => `<button class="mvFila ${f.nl ? 'nueva' : ''}" data-hilo="${esc(f.k)}">${cara(f.k, f.n, 46)}<span class="mvFt"><b>${esc(f.n)}</b><small>${f.llam ? svg('telefono', 12) + ' ' : ''}${esc(f.txt)}</small></span><span class="mvFm">${f.ult ? cuando(f.ult) : ''}${f.nl ? `<i>${f.nl}</i>` : ''}</span></button>`).join('')}</div>`
      : `<div class="mvVacio">${svg('chats', 40)}<p>Todavía no te ha escrito nadie.</p><small>La gente de la historia te escribirá aquí, y también tus amigos y quien quiera comprarte algo en Chollazo.</small></div>`) };
};
V.hilo = () => {
  const k = hiloK; if (k === 'compradores') return V.compradores();
  const h = D().hilos[k]; if (!h) { pest = 'chats'; return V.chats(); } leido(k);
  const amigo = h.tipo === 'a', id = k.slice(2), online = amigo && red()?.otros?.has(id);
  let ult = -1, cuerpo = '';
  for (const m of h.msgs) { const d = Math.floor(m.m / 1440); if (d !== ult) { cuerpo += `<p class="mvDia">${d === P.dia ? 'Hoy' : d === P.dia - 1 ? 'Ayer' : 'Día ' + d}</p>`; ult = d; }
    let acc = '';
    if (m.acc?.t === 'ruta') acc = `<button class="mvBt mini" data-ruta="${m.acc.x},${m.acc.z}" data-n="${esc(m.acc.n)}">${svg('ruta', 14)} Ver ruta</button>`;
    if (m.acc?.t === 'reto') { const b = apu().act.find((q) => q.id === m.acc.id); acc = b?.estado === 'recibida' ? `<span class="mvFila2"><button class="mvBt mini ok" data-acepta="${b.id}">Aceptar ${euros(b.v)}</button><button class="mvBt mini sec" data-rechaza="${b.id}">No</button></span>` : `<small class="mvEst">${b ? 'En juego' : 'Reto cerrado'}</small>`; }
    cuerpo += `<div class="mvBur ${m.yo ? 'yo' : 'el'} ${m.llam ? 'llam' : ''}">${m.llam && !m.yo ? `<em>${svg('telefono', 11)} Llamada</em>` : ''}${m.sub ? `<em>${esc(m.sub)}</em>` : ''}${esc(m.txt)}${acc}<small>${horaTxt(m.m % 1440)}${m.fallo ? ' · no enviado' : ''}</small></div>`; }
  const sub = amigo ? (online ? 'En la ciudad' : 'Desconectado') : PJ[h.n]?.[1] || '';
  const pie = amigo ? `<div class="mvRapidos">${RAPIDOS.map((r) => `<button class="mvChip" data-rapido="${esc(r)}" ${online ? '' : 'disabled'}>${esc(r)}</button>`).join('')}</div>
    <form class="mvEscribe" data-form="1"><input id="mvTxt" maxlength="160" placeholder="${online ? 'Mensaje' : 'Está desconectado'}" autocomplete="off" ${online ? '' : 'disabled'}><button class="mvEnv" ${online ? '' : 'disabled'} aria-label="Enviar">${svg('enviar', 18)}</button></form>` : '';
  return { t: h.n, cab: `${cara(k, h.n, 34)}<span class="mvCabT"><b>${esc(h.n)}</b><small>${esc(sub)}</small></span>`, h: `<div class="mvBurs">${cuerpo}</div>`, pie, abajo: true };
};
V.compradores = () => {
  leido('compradores'); const L = deMercado();
  return { t: 'Compradores', cab: `${cara('compradores', '', 34)}<span class="mvCabT"><b>Compradores</b><small>Chollazo</small></span>`,
    h: L.length ? L.map((m) => { const o = P.inv.find((q) => q.uid === m.uid);
      return `<div class="mvTarj ${m.estafa ? 'estafa' : ''}"><div class="mvTarjT"><b>${esc(m.quien)}</b><small>${o ? nombre(o) : 'ya vendido'}</small></div><p>${m.txt}</p><div class="mvFila2">
        ${m.of && o ? `<button class="mvBt ok" data-ok="${m.id}">Aceptar ${euros(m.of)}</button>` : ''}${m.estafa ? `<button class="mvBt mal" data-no="${m.id}">Bloquear (es una estafa)</button>` : `<button class="mvBt sec" data-no="${m.id}">${m.of ? 'Rechazar' : 'Borrar'}</button>`}</div></div>`; }).join('')
      : `<div class="mvVacio">${svg('cosas', 40)}<p>Nadie ha escrito todavía.</p><small>Anuncia algo en Chollazo.</small></div>` };
};
V.cosas = () => ({ t: 'Chollazo', h: `<p class="mvSub">Anuncia lo que llevas en la mochila (${P.inv.length}/${P.cap}). Cuanto más barato, antes te escriben.</p>` +
  (P.inv.length ? P.inv.map((o, k) => { const a = P.anuncios[o.uid], est = estimado(o);
    return `<div class="mvTarj"><div class="mvTarjT">${icono(o)}<b>${nombre(o)}</b>${a ? '<span class="mvEtq">ANUNCIADO</span>' : ''}</div><small class="mvGris">${estadoTxt(o)}${o.pagado ? ' · te costó ' + euros(o.pagado) : ''} · se suele vender por ~${euros(est)}${o.suc > .1 || o.roto ? ' (límpialo o arréglalo en casa y valdrá más)' : ''}</small>
      <div class="mvPrecio"><button data-p="${k}" data-d="-10">−10</button><button data-p="${k}" data-d="-1">−1</button><b>${euros(a ? a.precio : o.precioPensado || Math.round(est * 1.1))}</b><button data-p="${k}" data-d="1">+1</button><button data-p="${k}" data-d="10">+10</button></div>
      <div class="mvFila2">${a ? `<button class="mvBt sec" data-quita="${k}">Quitar anuncio</button>` : `<button class="mvBt ok" data-anuncia="${k}">Anunciar</button>`}</div></div>`; }).join('')
    : `<div class="mvVacio">${svg('cosas', 40)}<p>La mochila está vacía.</p><small>Compra cosas en el rastro (al oeste de la calle mayor).</small></div>`) });
V.contactos = () => {
  const C = [['taxi', 'taxi', 'Taxi Movida', 'Te lleva a donde quieras'], ['vane', 'coche', 'Vane', P.garaje?.length ? 'Te trae tu coche (50 €)' : 'Cuando tengas coche, te lo trae'], ['turco', 'gorra', 'El Turco', P.estrellas ? `Que se olviden de ti: ${euros(250 * P.estrellas)}` : 'Nadie te busca ahora'], ['meca', 'llave', 'Mecánico', 'Arregla el coche en el que vas (200 €)']];
  return { t: 'Teléfono', h: `<div class="mvLista">${C.map(([k, ic, n, s]) => `<button class="mvFila" data-llama="${k}"><span class="mvIcoF">${svg(ic, 24)}</span><span class="mvFt"><b>${n}</b><small>${s}</small></span><span class="mvLlam">${svg('telefono', 18)}</span></button>`).join('')}</div>` };
};
V.taxi = () => ({ t: 'Taxi Movida', h: `<p class="mvSub">${P.estrellas ? 'Con la policía detrás no te coge ningún taxi.' : P.zona !== 'calle' ? 'Sal a la calle para pedir un taxi.' : '¿A dónde vamos?'}</p><div class="mvLista">` + SITIOS_TAXI.map(([n, x, z], i) => { const d = Math.hypot(x - P.x, z - P.z), pr = Math.round(15 + d * .25); return `<button class="mvFila" data-taxi="${i}" ${P.estrellas || P.zona !== 'calle' ? 'disabled' : ''}><span class="mvIcoF">${svg('pin', 22)}</span><span class="mvFt"><b>${n}</b><small>${Math.round(d)} m</small></span><span class="mvPr">${euros(pr)}</span></button>`; }).join('') + '</div>' });
V.mapa = () => {
  calcRuta(); const H = window.pe?.historia, dm = aCalle(H?.activa ? H.destino?.() : null), sig = H?.siguiente?.(), ds = !H?.activa && sig ? aCalle(sig) : null;
  const L = sitios(), am = red() ? [...red().otros.values()] : [];
  const chips = [...(dm ? [`<button class="mvChip oro" data-ruta="${dm.x},${dm.z}" data-n="${esc(dm.dentro || 'Misión')}">${svg('diana', 14)}Misión en curso</button>`] : []), ...(ds ? [`<button class="mvChip oro" data-ruta="${ds.x},${ds.z}" data-n="${esc(sig.n)}">${svg('historia', 14)}${esc(sig.n)}</button>`] : []),
    ...am.map((a) => `<button class="mvChip azul" data-ruta="${a.coche ? a.cx : a.x},${a.coche ? a.cz : a.z}" data-n="${esc(a.obj?.n || 'Tu amigo')}">${svg('persona', 14)}${esc(a.obj?.n || 'Amigo')}</button>`),
    ...L.map((s) => `<button class="mvChip" data-ruta="${s.x},${s.z}" data-n="${esc(s.n)}">${svg('pin', 14)}${esc(s.n)}</button>`)];
  return { t: 'Mapa', h: `<div id="mvInstr">${infoRuta()}</div><div class="mvMapa"><canvas id="mvMapaC"></canvas><div class="mvMapaBt"><button data-zoom="1" aria-label="Acercar">${svg('mas', 18)}</button><button data-zoom="-1" aria-label="Alejar">${svg('menos', 18)}</button><button data-zoom="0" aria-label="Centrar en mí">${svg('centrar', 18)}</button></div></div>
    ${D().ruta ? `<div class="mvFila2"><button class="mvBt sec" data-a="sinRuta">${svg('cerrar', 14)} Quitar ruta</button></div>` : ''}
    <p class="mvSec">Destinos</p><div class="mvChips">${chips.join('')}</div><p class="mvNota">Arrastra para moverte, rueda para acercar. Toca un sitio o cualquier punto para trazar la ruta por las calles.</p>` };
};
V.galeria = () => {
  const L = FDB.lista; if (!L) { FDB.todas().then(() => refrescar('galeria')); return { t: 'Galería', h: '<p class="mvSub">Cargando fotos…</p>' }; }
  return { t: 'Galería', h: `<div class="mvFila2"><button class="mvBt" data-app="camara">${svg('camara', 16)} Hacer fotos</button><small class="mvGris">${L.length} de ${MAXF} fotos</small></div>` +
    (L.length ? `<div class="mvGal">${L.map((f) => `<button data-foto="${f.id}" aria-label="Foto ${esc(f.lugar)}">${imgFoto(f)}</button>`).join('')}</div>`
      : `<div class="mvVacio">${svg('galeria', 40)}<p>Aún no hay fotos.</p><small>Abre la cámara, encuadra y pulsa el botón (o Intro). Se guardan en este navegador.</small></div>`) };
};
V.foto = () => {
  const L = FDB.lista || [], i = L.findIndex((f) => f.id === fotoId), f = L[i]; if (!f) { pest = 'galeria'; return V.galeria(); }
  return { t: 'Foto', h: `<div class="mvFotoG">${imgFoto(f, 'grande')}${i > 0 ? `<button class="mvFotoN izq" data-otra="-1" aria-label="Anterior">${svg('atras', 20)}</button>` : ''}${i < L.length - 1 ? `<button class="mvFotoN der" data-otra="1" aria-label="Siguiente">${svg('atras', 20)}</button>` : ''}</div>
    <p class="mvFotoInfo">${svg('pin', 13)} ${esc(f.lugar)} · Día ${f.dia} · ${f.hora} · ${f.fmt}</p>
    <p class="mvSec">Filtro</p><div class="mvChips">${Object.entries(FILTROS).map(([k, [n, css]]) => `<button class="mvChip mvFil ${f.filtro === k ? 'on' : ''}" data-fil-foto="${k}"><i style="${css !== 'none' ? `filter:${css}` : ''}"></i>${n}</button>`).join('')}</div>
    <div class="mvFila2" style="margin-top:12px"><button class="mvBt" data-a="fondo">${svg('galeria', 15)} ${D().fondo === f.id ? 'Es tu fondo' : 'Poner de fondo'}</button><button class="mvBt mal" data-a="borraFoto">${svg('papelera', 15)} ${fotoBorrar ? '¿Seguro? Pulsa otra vez' : 'Borrar'}</button></div>` };
};
V.apuestas = () => {
  const a = apu(), max = maxApuesta(); a.v = Math.max(10, Math.min(a.v || 50, Math.max(10, max))); const v = a.v, pausa = enPausa();
  const pct = Math.min(100, a.hoy / a.lim * 100);
  let h = `<div class="mvTarj mvLimite"><div class="mvTarjT"><b>Límite de hoy</b><span>${euros(a.hoy)} de ${euros(a.lim)}</span></div><div class="mvBarraP ${pct >= 80 ? 'alto' : ''}"><i style="width:${pct}%"></i></div>
    <small class="mvGris">Solo dinero del juego. Como mucho la mitad de lo que llevas encima por apuesta.${a.limSig ? ` Mañana tu límite será ${euros(a.limSig)}.` : ''}</small></div>`;
  if (pausa) h += `<div class="mvTarj aviso">${svg('alerta', 22)}<span><b>Pausa por racha</b><small>Has perdido ${-a.racha} seguidas. Podrás volver a apostar a las ${horaTxt(a.pausa % 1440)}${Math.floor(a.pausa / 1440) > P.dia ? ' de mañana' : ''}.</small></span></div>`;
  else if (a.racha <= -2) h += `<div class="mvTarj aviso">${svg('alerta', 22)}<span><b>Llevas ${-a.racha} perdidas seguidas</b><small>Si pierdes otra, el móvil te para una hora. No intentes recuperarlo de golpe.</small></span></div>`;
  else if (a.racha >= 3) h += `<div class="mvTarj oro">${svg('racha', 22)}<span><b>Racha de ${a.racha} ganadas</b><small>Las rachas se acaban. No subas la apuesta por ir ganando.</small></span></div>`;
  const act = a.act; if (act.length) h += `<p class="mvSec">En juego</p>` + act.map((b) => { const [tx, f] = progresoApuesta(b);
    return `<div class="mvTarj"><div class="mvTarjT">${svg(b.contra ? (b.tipo === 'carrera' ? 'bandera' : 'moneda') : b.tipo === 'llegar' ? 'reloj' : 'diana', 18)}<b>${esc(b.n)}</b><span>${euros(b.v)}</span></div><div class="mvBarraP"><i style="width:${Math.max(0, Math.min(1, f)) * 100}%"></i></div><small class="mvGris">${tx}${b.contra ? ` · contra ${esc(b.contra.n)}` : ''} · ganas ${euros(Math.round(b.v * b.cuota))}</small>
      ${b.estado === 'recibida' ? `<div class="mvFila2"><button class="mvBt ok" data-acepta="${b.id}">Aceptar ${euros(b.v)}</button><button class="mvBt sec" data-rechaza="${b.id}">Rechazar</button></div>` : ''}</div>`; }).join('');
  const chipsV = [10, 50, 100, 250, 500].filter((x) => x <= Math.max(10, max)).map((x) => `<button class="mvChip ${v === x ? 'on' : ''}" data-v="${x}">${euros(x)}</button>`).join('');
  h += `<p class="mvSec">Cuánto apuestas</p><div class="mvPrecio"><button data-dv="-10">−10</button><b>${euros(v)}</b><button data-dv="10">+10</button></div><div class="mvChips centro">${chipsV}</div>`;
  const ok = puede(v), dis = ok !== true ? 'disabled' : '';
  if (ok !== true) h += `<p class="mvAvisoP">${svg('candado', 14)} ${ok}</p>`;
  h += `<p class="mvSec">Retos del juego</p>` + ofertas().map((o, i) => `<div class="mvTarj mvOferta"><span class="mvFt"><b>${esc(o.n)}</b><small>${esc(o.sub)}</small></span><button class="mvBt oro" data-oferta="${i}" ${dis}><small>x${o.cuota.toFixed(1).replace('.', ',')}</small>${euros(Math.round(v * o.cuota))}</button></div>`).join('');
  const am = red() ? [...red().otros.entries()] : [];
  h += `<p class="mvSec">Entre amigos</p>`;
  if (!am.length) h += `<p class="mvSub">Cuando haya amigos en tu sala podrás retarles: una carrera hasta un sitio o a ver quién gana más dinero en cinco minutos. Comparte el enlace desde la app Amigos.</p>`;
  else { if (!am.some(([id]) => id === amigoSel)) amigoSel = am[0][0]; const S = sitios(); retoLug %= S.length;
    h += `<div class="mvChips">${am.map(([id, x]) => `<button class="mvChip ${id === amigoSel ? 'on' : ''}" data-amigo="${esc(id)}">${svg('persona', 14)}${esc(x.obj?.n || 'Amigo')}</button>`).join('')}</div>
      <div class="mvChips">${Object.entries(RETOS_AMIGO).map(([k, n]) => `<button class="mvChip ${retoTipo === k ? 'on' : ''}" data-rtipo="${k}">${svg(k === 'carrera' ? 'bandera' : 'moneda', 14)}${n}</button>`).join('')}</div>
      ${retoTipo === 'carrera' ? `<div class="mvPrecio"><button data-rlug="-1">${svg('atras', 16)}</button><b>${esc(S[retoLug].n)}</b><button data-rlug="1" class="gira">${svg('atras', 16)}</button></div>` : ''}
      <div class="mvFila2"><button class="mvBt oro" data-a="retar" ${dis}>${svg('bandera', 15)} Retar por ${euros(v)}</button></div>`; }
  if (a.hist.length) h += `<p class="mvSec">Historial</p><div class="mvLista">${a.hist.slice(0, 8).map((x) => `<div class="mvFila estatica"><span class="mvFt"><b>${esc(x.n)}</b><small>${cuando(x.m)} · apostaste ${euros(x.v)}</small></span><span class="mvRes ${x.r > 0 ? 'bien' : x.r < 0 ? 'mal' : ''}">${x.r > 0 ? '+' : x.r < 0 ? '−' : ''}${x.r ? euros(Math.abs(x.r)) : 'anulada'}</span></div>`).join('')}</div>
    <p class="mvSub">En total: ganado ${euros(a.gan)} · perdido ${euros(a.per)}</p>`;
  h += `<p class="mvSec">Tu límite diario</p><div class="mvChips">${[100, 250, 500, 1000, 2000].map((x) => `<button class="mvChip ${(a.limSig || a.lim) === x ? 'on' : ''}" data-lim="${x}">${euros(x)}</button>`).join('')}</div>
    <p class="mvNota">Bajar el límite vale desde ya; subirlo, a partir de mañana. Son apuestas de mentira con el dinero de La Movida: no se compra nada, no hay dinero real ni enlaces a ninguna web.</p>`;
  return { t: 'Apuestas', h };
};
V.historia = () => { const H = window.pe?.historia; if (!H) return { t: 'Historia', h: '' }; const sig = H.siguiente();
  return { t: 'Historia', h: `<p class="mvSub">${Object.keys(P.historia?.hechas || {}).length} de ${H.MISIONES.length} misiones. Entre una y otra, la ciudad es tuya.</p>` + CAPS.map((c, i) => `<p class="mvSec">Capítulo ${i + 1} · ${c}</p>` + H.MISIONES.filter((m) => m.cap === i).map((m) => `<div class="meta-l ${P.historia?.hechas?.[m.id] ? 'hecha' : sig === m ? 'ahora' : ''}"><i></i><span>${m.n}${m.premio ? ` <small style="opacity:.6">· ${euros(m.premio)}</small>` : ''}</span></div>`).join('')).join('') }; };
V.metas = () => { const k = METAS.findIndex((m) => !P.metas[m.id]);
  return { t: 'Objetivos', h: METAS.map((m, i) => `<div class="meta-l ${P.metas[m.id] ? 'hecha' : i === k ? 'ahora' : ''}"><i></i><span>${m.txt}${m.premio ? ` <small style="opacity:.6">· premio ${euros(m.premio)}</small>` : ''}${i === k && m.ayuda ? `<small style="display:block;opacity:.7">${m.ayuda}</small>` : ''}</span></div>`).join('') + (typeof panelExtra === 'function' ? panelExtra() : '') }; };
V.banco = () => { const fila = (a, b) => `<div class="mvFila estatica"><span class="mvFt"><b>${a}</b></span><span class="mvPr">${b}</span></div>`, a = apu();
  return { t: 'Banco', h: `<div class="mvSaldo"><small>Saldo</small><b>${euros(P.dinero)}</b></div><div class="mvLista">` + fila('Ganado en total', euros(P.ganado)) + fila('Gastado en total', euros(P.gastado)) + fila('Casino', (P.casino >= 0 ? '+' : '') + euros(P.casino)) + fila('Apuestas', (a.gan - a.per >= 0 ? '+' : '−') + euros(Math.abs(a.gan - a.per))) +
    `</div><p class="mvSec">Lo que tienes</p><div class="mvLista">` + fila('Coches', P.garaje?.length || 0) + fila('Nave 3', P.nave ? `${P.nave.macetas.length} macetas` : 'no') + fila('Camellos', P.camellos?.length || 0) + fila('Chispa', `${P.merca || 0} bolsitas`) + fila('Armas', Math.max(0, Object.keys(P.armas || {}).length - 1)) + fila('Fama', Math.round(P.fama)) + '</div>' }; };
V.amigos = () => { const r = red(), L = r ? [...r.otros.entries()].map(([id, a]) => ({ id, n: a.obj?.n || 'Alguien', e: a.obj?.e })) : [];
  return { t: 'Amigos', h: `<p class="mvSub">Comparte este enlace: quien lo abra aparece en tu misma ciudad. Si estáis cerca en una misión, peleáis juntos y os repartís el premio.</p><div class="mvCodigo">${r ? r.sala : '----'}</div>
    <div class="mvFila2 centro"><button class="mvBt" data-a="copiar">Copiar enlace</button></div>
    <p class="mvSec">En la ciudad ahora</p>${L.length ? L.map((f) => `<div class="mvTarj"><div class="mvTarjT">${cara('a:' + f.id, f.n, 34)}<b>${esc(f.n)}</b>${f.e ? `<span style="color:#ff5a5a">${'★'.repeat(f.e)}</span>` : ''}</div><div class="mvFila2"><button class="mvBt mini" data-escribir="${esc(f.id)}" data-n="${esc(f.n)}">${svg('chats', 13)} Escribir</button><button class="mvBt mini" data-dar="${esc(f.id)}" data-v="100">Pasar 100 €</button><button class="mvBt mini" data-dar="${esc(f.id)}" data-v="1000">Pasar 1.000 €</button><button class="mvBt mini sec" data-gps-amigo="${esc(f.id)}">${svg('ruta', 13)} Ir</button></div></div>`).join('') : `<div class="mvVacio">${svg('amigos', 40)}<p>Solo estás tú.</p><small>Pásale el enlace a alguien.</small></div>`}` }; };
V.ajustes = () => ({ t: 'Ajustes', h: `<p class="mvSec">Controles</p><p class="mvSub">WASD andar · Mayús correr · E usar · F subir o bajar del coche · Clic disparar · mantén Q para la ruleta de armas · R recargar · V cambiar de cámara · Z X C saludar</p>
  <p class="mvSec">En el móvil</p><p class="mvSub">Tab abre y cierra · flechas para moverte · Intro para abrir · Retroceso para volver · 1-8 abre las apps de la pantalla de inicio · Esc cierra</p>
  <p class="mvSec">Fondo de pantalla</p><div class="mvFila2"><button class="mvBt sec" data-a="sinFondo" ${D().fondo ? '' : 'disabled'}>Quitar la foto de fondo</button></div>
  <div class="mvFila2" style="margin-top:22px"><button class="mvBt mal" data-a="borrar">Empezar de cero</button></div>` });

/* --- pintar y enlazar --- */
export function movil(r, pestaña) {
  if (r !== undefined) RED = r; if (camOn) salirCamara(); document.getElementById('mvNoti')?.classList.remove('ver');
  if (pestaña === 'camara') { entrarCamara(); return; }
  if (pestaña) pest = pestaña; if (!V[pest]) pest = 'inicio';
  const pv = document.getElementById('panel'), viejo = UI.abierto === 'movil' ? pv.querySelector('.mvApp') : null, mismo = anterior === pest && viejo, scroll = mismo ? viejo.scrollTop : 0;
  const txt = pv.querySelector('#mvTxt'), txtV = txt?.value || '', txtF = txt && document.activeElement === txt;
  const v = V[pest]();
  const dir = !mismo && anterior ? (NIVEL(pest) >= NIVEL(anterior) ? 'entra' : 'vuelve') : '';
  const cab = v.sinCab ? '' : `<div class="mvCab"><button class="mvAtras" data-atras="1" aria-label="Volver">${svg('atras', 22)}</button>${v.cab || `<b>${esc(v.t)}</b>`}</div>`;
  const html = `<button class="mvLado" data-apagar="1" aria-label="Guardar el móvil"></button><i class="mvVol"></i><div class="mvPant ${pest === 'inicio' ? 'inicio' : ''}">${pest === 'inicio' ? fondo() : ''}${isla()}<div class="mvBarra">${barra()}</div>${cab}<div class="mvApp mvA-${pest} ${dir ? 'mv' + dir : ''}">${v.h}</div>${v.pie || ''}<button class="mvHome" data-home="1" aria-label="${pest === 'inicio' ? 'Guardar el móvil' : 'Inicio'}"></button></div>`;
  ultimoHTML = html; anterior = pest; if (pest !== 'foto') fotoBorrar = false;
  const p = abrir('movil', html, 'movilP mvx');
  const app = p.querySelector('.mvApp'); if (v.abajo) app.scrollTop = app.scrollHeight; else if (mismo) app.scrollTop = scroll;
  const nt = p.querySelector('#mvTxt'); if (nt) { nt.value = txtV; if (txtF) nt.focus(); }
  enlazar(p);
  if (!p.querySelector(':focus') && dir) p.querySelector('.mvApp button:not([disabled])')?.focus({ preventScroll: true });
}
let ultimoHTML = '';
function refrescar(solo) { if (UI.abierto === 'movil' && (!solo || pest === solo)) movil(RED); }
function atras() { if (pest === 'inicio') { guardar(); return; } movil(RED, PADRE[pest] || 'inicio'); }
function guardar() { cerrar(); }
function enlazar(p) {
  const on = (sel, f) => p.querySelectorAll(sel).forEach((b) => { b.onclick = (e) => f(b, e); });
  on('[data-app]', (b) => movil(RED, b.dataset.app));
  on('[data-atras]', () => atras());
  on('[data-home]', () => (pest === 'inicio' ? guardar() : movil(RED, 'inicio')));
  on('[data-apagar]', () => guardar());
  on('[data-hilo]', (b) => abrirHilo(b.dataset.hilo));
  on('[data-escribir]', (b) => { hilo('a:' + b.dataset.escribir, b.dataset.n || 'Amigo', 'a'); abrirHilo('a:' + b.dataset.escribir); });
  on('[data-rapido]', (b) => escribir(hiloK, b.dataset.rapido));
  const f = p.querySelector('[data-form]'); if (f) f.onsubmit = (e) => { e.preventDefault(); const i = f.querySelector('input'); const t = i.value; i.value = ''; escribir(hiloK, t); setTimeout(() => document.getElementById('mvTxt')?.focus(), 0); };
  on('[data-ruta]', (b) => { const [x, z] = b.dataset.ruta.split(',').map(Number); ponerRuta(x, z, b.dataset.n); movil(RED, 'mapa'); });
  on('[data-acepta]', (b) => { const q = apu().act.find((x) => x.id === b.dataset.acepta); if (q) aceptarReto(q); });
  on('[data-rechaza]', (b) => { const q = apu().act.find((x) => x.id === b.dataset.rechaza); if (q) rechazarReto(q); });
  // mapa
  const cv = p.querySelector('#mvMapaC'); if (cv) enlazarMapa(cv);
  on('[data-zoom]', (b) => { const z = +b.dataset.zoom; if (z) zoom(z > 0 ? 1.4 : 1 / 1.4); else { const yo = dondeEstoy(); if (yo) { MV.cx = yo.x; MV.cz = yo.z; MV.k = Math.max(MV.k, 2.2); } pintaMapa(); } });
  on('[data-a="sinRuta"]', () => { quitarRuta(); movil(RED); });
  // galería
  on('[data-foto]', (b) => { fotoId = +b.dataset.foto; movil(RED, 'foto'); });
  on('[data-otra]', (b) => otraFoto(+b.dataset.otra));
  on('[data-fil-foto]', (b) => { const ft = FDB.lista?.find((q) => q.id === fotoId); if (ft) { ft.filtro = b.dataset.filFoto; FDB.guarda(ft); movil(RED); } });
  on('[data-a="fondo"]', () => { D().fondo = fotoId; aviso('Foto puesta de fondo de pantalla', 1.8, 'bien'); movil(RED); });
  on('[data-a="sinFondo"]', () => { D().fondo = null; movil(RED); });
  on('[data-a="borraFoto"]', () => { if (!fotoBorrar) { fotoBorrar = true; movil(RED); return; } fotoBorrar = false; const L = FDB.lista || [], i = L.findIndex((q) => q.id === fotoId); if (D().fondo === fotoId) D().fondo = null; FDB.quita(fotoId); const sig = L[i] || L[i - 1]; if (sig) { fotoId = sig.id; movil(RED, 'foto'); } else movil(RED, 'galeria'); });
  // apuestas
  on('[data-v]', (b) => { if (b.dataset.dar) return; apu().v = +b.dataset.v; movil(RED); });
  on('[data-dv]', (b) => { const a = apu(); a.v = Math.max(10, Math.min(Math.max(10, maxApuesta()), (a.v || 50) + +b.dataset.dv)); movil(RED); });
  on('[data-oferta]', (b) => { const o = ofertas()[+b.dataset.oferta]; if (o && apostarReto(o, apu().v)) refrescar(); });
  on('[data-amigo]', (b) => { amigoSel = b.dataset.amigo; movil(RED); });
  on('[data-rtipo]', (b) => { retoTipo = b.dataset.rtipo; movil(RED); });
  on('[data-rlug]', (b) => { const n = sitios().length; retoLug = (retoLug + +b.dataset.rlug + n) % n; movil(RED); });
  on('[data-a="retar"]', () => { const a = red()?.otros?.get(amigoSel); if (!a) return; retar(amigoSel, a.obj?.n || 'Amigo', retoTipo, apu().v, retoTipo === 'carrera' ? sitios()[retoLug] : null); movil(RED); });
  on('[data-lim]', (b) => { const a = apu(), x = +b.dataset.lim; if (x <= a.lim) { a.lim = x; a.limSig = 0; aviso(`Límite diario: ${euros(x)}`, 1.8, 'bien'); } else { a.limSig = x; aviso(`Mañana tu límite será ${euros(x)}`, 2.2); } movil(RED); });
  // Chollazo y compradores (como antes)
  on('[data-d]', (b) => { const o = P.inv[+b.dataset.p], a = P.anuncios[o.uid]; o.precioPensado = Math.max(1, (a ? a.precio : o.precioPensado || Math.round(estimado(o) * 1.1)) + +b.dataset.d); if (a) a.precio = o.precioPensado; movil(RED); });
  on('[data-anuncia]', (b) => { const o = P.inv[+b.dataset.anuncia]; P.anuncios[o.uid] = { precio: o.precioPensado || Math.round(estimado(o) * 1.1) }; aviso('Anuncio publicado. Te escribirán al móvil.', 2, 'bien'); window.dispatchEvent(new CustomEvent('meta', { detail: 'anunciar' })); movil(RED); });
  on('[data-quita]', (b) => { delete P.anuncios[P.inv[+b.dataset.quita].uid]; movil(RED); });
  on('[data-ok]', (b) => { const m = P.chats.find((q) => q.id === b.dataset.ok); if (m) aceptarOferta(m); movil(RED); });
  on('[data-no]', (b) => { P.chats = P.chats.filter((q) => q.id !== b.dataset.no); movil(RED); });
  // amigos y contactos
  on('[data-dar]', (b) => { const v = +b.dataset.v; if (!pagarA(v)) return; red().dar(b.dataset.dar, v); aviso(`Has pasado ${euros(v)}`, 2, 'bien'); });
  on('[data-gps-amigo]', (b) => { const a = red()?.otros?.get(b.dataset.gpsAmigo); if (a) { ponerRuta(a.coche ? a.cx : a.x, a.coche ? a.cz : a.z, a.obj?.n || 'Tu amigo'); movil(RED, 'mapa'); } });
  on('[data-llama]', (b) => llamar(b.dataset.llama));
  on('[data-taxi]', (b) => { const pe = window.pe, [n, x, z] = SITIOS_TAXI[+b.dataset.taxi], pr = Math.round(15 + Math.hypot(x - P.x, z - P.z) * .25); if (!pagarA(pr, 'Taxi')) return; cerrar(); if (pe.J.coche) { pe.J.coche.ocupado = false; pe.J.coche = null; } pe.ir('calle', x, z, pe.J.yaw, () => { if (window.pe.pasaTiempo) window.pe.pasaTiempo(8); aviso(`Taxi: has llegado a <b>${n}</b>`, 2.4, 'bien'); }); });
  on('[data-a="copiar"]', () => { navigator.clipboard?.writeText(red().enlace()); aviso('Enlace copiado. Pásaselo a tus amigos.', 2.2, 'bien'); });
  on('[data-a="borrar"]', (b) => { if (b.dataset.seguro) borrar(); b.dataset.seguro = 1; b.textContent = '¿Seguro? Se borra todo. Pulsa otra vez'; });
}
function otraFoto(d) { const L = FDB.lista || [], i = L.findIndex((f) => f.id === fotoId), f = L[i + d]; if (f) { fotoId = f.id; fotoBorrar = false; movil(RED, 'foto'); } }
function llamar(k) {
  const pe = window.pe;
  if (k === 'taxi') return movil(RED, 'taxi');
  if (k === 'vane') { if (!P.garaje?.length) return aviso('Vane: «Primero cómprate un coche, anda».', 2.6); if (P.zona !== 'calle') return aviso('Vane: «Sal a la calle y te lo llevo».', 2.4); if (!pagarA(50, 'Vane')) return; cerrar(); setTimeout(() => { pe.negocio.traer(0); aviso('Vane: «Ahí lo tienes, sin un rasguño».', 2.6, 'bien'); }, 1500); return; }
  if (k === 'turco') { if (!P.estrellas) return aviso('El Turco: «Nadie te busca. No me hagas perder el tiempo».', 2.6); if (!pagarA(250 * P.estrellas, 'El Turco')) return; pe.crimen.olvidar(); cerrar(); aviso('El Turco: «Hecho. Ya no te busca nadie».', 2.6, 'bien'); return; }
  if (k === 'meca') { const c = pe.J.coche; if (!c) return aviso('Mecánico: «Llámame cuando vayas en el coche».', 2.4); if (c.quemado) return aviso('Mecánico: «Eso ya no tiene arreglo».', 2.4); if (!pagarA(200, 'Mecánico')) return; c.dano = 0; cerrar(); aviso('Coche como nuevo', 2, 'bien'); }
}
export const movilAbierto = () => UI.abierto === 'movil';

/* ---------- teclado, ratón y bucle ---------- */
addEventListener('keydown', (e) => {
  if (!camOn) return;
  if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) foto(); }
  else if (e.code === 'Tab') { e.preventDefault(); e.stopImmediatePropagation(); salirCamara(); movil(RED, 'galeria'); }
  else if (e.code === 'Escape') { e.stopImmediatePropagation(); salirCamara(); movil(RED, 'inicio'); }
  else if (e.code === 'KeyN') otroFiltro(e.shiftKey ? -1 : 1);
  else if (e.code === 'KeyM') otroFormato();
}, true);
addEventListener('mousedown', (e) => {
  if (!camOn) return;
  if (e.target.closest?.('#mvCam .mvCamBar')) { e.stopImmediatePropagation(); return; }
  if (document.pointerLockElement && e.button === 0) { e.stopImmediatePropagation(); e.preventDefault(); foto(); }
}, true);
addEventListener('keydown', (e) => {
  if (UI.abierto !== 'movil' || camOn || e.target.tagName === 'INPUT') return;
  const p = document.getElementById('panel');
  if (e.code === 'Backspace') { e.preventDefault(); atras(); return; }
  if (pest === 'inicio' && /^Digit[1-8]$/.test(e.code)) { p.querySelectorAll('.mvApps .mvAppI')[+e.code.slice(5) - 1]?.click(); return; }
  if (pest === 'foto' && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) { otraFoto(e.code === 'ArrowRight' ? 1 : -1); return; }
  if (!e.code.startsWith('Arrow')) return; e.preventDefault();
  const L = [...p.querySelectorAll('.mvPant button:not([disabled]):not(.mvHome), .mvPant input:not([disabled])')].filter((b) => b.offsetParent);
  let i = L.indexOf(document.activeElement);
  if (pest === 'inicio' && i >= 0) { const d = { ArrowUp: -4, ArrowDown: 4, ArrowLeft: -1, ArrowRight: 1 }[e.code]; i = Math.max(0, Math.min(L.length - 1, i + d)); }
  else i = i < 0 ? 0 : Math.max(0, Math.min(L.length - 1, i + (e.code === 'ArrowUp' || e.code === 'ArrowLeft' ? -1 : 1)));
  L[i]?.focus(); L[i]?.scrollIntoView({ block: 'nearest' });
});
// al cerrar, el móvil baja deslizándose en lugar de desaparecer de golpe
let estabaAbierto = false;
addEventListener('ui-cerrada', () => {
  if (!estabaAbierto) return; estabaAbierto = false; const pv = document.getElementById('panel'); if (pv.classList.contains('movilP')) return;
  pv.style.transition = 'none'; void pv.offsetWidth; requestAnimationFrame(() => { pv.style.transition = ''; });
  const g = document.createElement('div'); g.className = 'mvFantasma'; g.innerHTML = ultimoHTML; document.body.append(g); setTimeout(() => g.remove(), 300);
});
let segT = 0;
setInterval(() => {
  enganchar(); estabaAbierto = UI.abierto === 'movil';
  const pe = window.pe; if (!pe || !pe.jugando) return;
  try { vigilarHistoria(); guiar(); apuestasTick(); } catch (er) { console.warn('móvil:', er); }
  if (camOn && UI.abierto && UI.abierto !== 'movil') salirCamara();
  if (UI.abierto === 'movil') { const p = document.getElementById('panel'), b = p.querySelector('.mvBarra'); if (b) b.innerHTML = barra(); const is = p.querySelector('.mvIsla'); if (is) is.outerHTML = isla();
    if (++segT % 2 === 0) { const ins = p.querySelector('#mvInstr'); if (ins) ins.innerHTML = infoRuta(); const rl = p.querySelector('.mvReloj'); if (rl) rl.textContent = horaTxt(); if (pest === 'apuestas' && apu().act.length && !p.querySelector(':focus')) refrescar(); } }
  if (camOn) { const i = document.querySelector('#mvCam .mvVisorInfo'); if (i) i.innerHTML = `${svg('pin', 14)} ${esc(lugarTxt())} · Día ${P.dia} · ${horaTxt()}`; }
}, 250);
addEventListener('resize', () => { if (camOn) pintaCamara(); });

/** Gancho para pruebas y para otros módulos: window.pe.movil. */
const API = { abrir: (p) => movil(red() ?? null, p), mensaje, escribir, recibir, foto, camara: entrarCamara, salirCamara, ponerRuta, quitarRuta, rutaActual, calcula, apostarReto, ofertas, resolver, apu, D, FDB, get pest() { return pest; }, get camara_() { return camOn; } };

/* ---------- estilos del móvil (se inyectan una vez) ---------- */
const CSS = `
#panel.movilP.mvx,.mvFantasma{position:fixed;left:auto;top:auto;right:24px;bottom:18px;transform:none;width:352px;height:min(730px,calc(100vh - 100px));min-width:0;max-width:none;max-height:none;padding:0;border-radius:50px;border:0;background:#050508;overflow:visible;display:block;
  box-shadow:0 0 0 2px #34343e,0 0 0 9px #0c0c12,0 0 0 10.5px #4a4a58,0 30px 70px rgba(0,0,0,.65),inset 0 0 0 1px rgba(255,255,255,.04);font-family:Fredoka,system-ui,sans-serif;color:#fff;z-index:20}
#panel.movilP.mvx{animation:mvSube .38s cubic-bezier(.18,.9,.22,1.08)}
.mvFantasma{pointer-events:none;animation:mvBaja .26s ease-in forwards;z-index:19}
@keyframes mvSube{from{transform:translateY(70px) rotate(2deg) scale(.95);opacity:0}to{transform:none;opacity:1}}
@keyframes mvBaja{to{transform:translateY(90px) rotate(2deg) scale(.95);opacity:0}}
#panel.movilP.mvx>.x{display:none}
.mvLado{position:absolute;right:-14px;top:170px;width:5px;height:78px;border:0;padding:0;border-radius:0 4px 4px 0;background:linear-gradient(90deg,#2a2a34,#5a5a6a);cursor:pointer}
.mvVol{position:absolute;left:-14px;top:140px;width:5px;height:48px;border-radius:4px 0 0 4px;background:linear-gradient(270deg,#2a2a34,#5a5a6a);box-shadow:0 64px 0 #3a3a46}
.mvPant{position:absolute;inset:0;border-radius:50px;overflow:hidden;display:flex;flex-direction:column;background:radial-gradient(120% 70% at 20% 0%,#3a2470 0%,transparent 60%),radial-gradient(90% 60% at 100% 100%,#0e4a6a 0%,transparent 60%),linear-gradient(170deg,#1a1230,#0a0a14 60%,#081420)}
.mvPant:not(.inicio){background:linear-gradient(180deg,#14121e,#0b0a12)}
.mvPant.inicio::before{content:'';position:absolute;inset:0;background:radial-gradient(circle at 70% 30%,rgba(255,80,160,.28),transparent 45%),radial-gradient(circle at 10% 80%,rgba(60,200,255,.18),transparent 40%);pointer-events:none}
.mvFondoImg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:0}
.mvPant.inicio:has(.mvFondoImg)::before{background:linear-gradient(180deg,rgba(0,0,0,.35),rgba(0,0,0,.05) 35%,rgba(0,0,0,.45));z-index:0}
.mvPant>*{position:relative;z-index:1}.mvPant>.mvFondoImg{position:absolute;z-index:0}
.mvIsla{position:absolute!important;top:11px;left:50%;transform:translateX(-50%);width:100px;height:30px;border-radius:20px;background:#000;z-index:5!important;display:flex;align-items:center;justify-content:center;gap:6px;font:600 12px Fredoka;color:#7ae8a0;transition:width .3s}
.mvIsla.ancha{width:136px}.mvIsla.oro{color:#ffd24a}
.mvBarra{height:52px;flex:none;display:flex;justify-content:space-between;align-items:center;padding:4px 30px 0 36px;font:600 14.5px Fredoka;text-shadow:0 1px 3px rgba(0,0,0,.4)}
.mvIconos{display:flex;align-items:center;gap:5px}.mvIconos small{font-size:11px;opacity:.85}
.mvBat{position:relative;width:24px;height:12px;border:1.5px solid rgba(255,255,255,.8);border-radius:4px;padding:1px;display:inline-block}.mvBat::after{content:'';position:absolute;right:-4px;top:3px;width:2px;height:4px;border-radius:0 2px 2px 0;background:rgba(255,255,255,.8)}
.mvBat i{display:block;height:100%;border-radius:2px;background:#fff}.mvBat.baja i{background:#ff4a4a}
.mvCab{display:flex;align-items:center;gap:10px;padding:2px 16px 10px;flex:none}.mvCab>b{font-size:24px;font-weight:600;letter-spacing:-.3px}
.mvAtras{width:36px;height:36px;border-radius:50%;border:0;background:rgba(255,255,255,.1);color:#fff;display:grid;place-items:center;cursor:pointer;flex:none;transition:background .15s}.mvAtras:hover{background:rgba(255,255,255,.2)}
.mvCabT{display:flex;flex-direction:column;line-height:1.15}.mvCabT b{font-size:17px}.mvCabT small{font-size:12px;opacity:.6}
.mvApp{flex:1;overflow-y:auto;overflow-x:hidden;padding:0 16px 30px;scrollbar-width:none}.mvApp::-webkit-scrollbar{display:none}
.mvApp.mventra{animation:mvEntra .3s cubic-bezier(.2,.8,.2,1)}.mvApp.mvvuelve{animation:mvVuelve .3s cubic-bezier(.2,.8,.2,1)}
@keyframes mvEntra{from{transform:translateX(40px);opacity:0}to{transform:none;opacity:1}}@keyframes mvVuelve{from{transform:translateX(-40px);opacity:0}to{transform:none;opacity:1}}
.mvHome{position:absolute!important;bottom:0;left:50%;transform:translateX(-50%);width:150px;height:24px;border:0;background:none;cursor:pointer;z-index:6!important}.mvHome::after{content:'';position:absolute;left:10px;right:10px;bottom:8px;height:5px;border-radius:3px;background:rgba(255,255,255,.8)}
.mvx button{font-family:Fredoka,system-ui,sans-serif}.mvx button:focus-visible,.mvx input:focus-visible{outline:2px solid #7ab8ff;outline-offset:2px}
.mvReloj{text-align:center;font-size:76px;font-weight:600;letter-spacing:-3px;line-height:1;margin-top:18px;text-shadow:0 4px 20px rgba(0,0,0,.35)}
.mvFecha{text-align:center;font-size:14px;opacity:.8;margin:6px 0 16px}
.mvWidget{display:block;width:100%;text-align:left;border:1px solid rgba(255,255,255,.14);background:rgba(18,14,34,.5);backdrop-filter:blur(16px) saturate(1.4);-webkit-backdrop-filter:blur(16px) saturate(1.4);border-radius:22px;padding:11px 14px;margin:0 0 10px;color:#fff;cursor:pointer;transition:transform .15s}
.mvWidget:hover{transform:scale(1.015)}.mvWidget small{display:flex;align-items:center;gap:5px;font-size:11px;letter-spacing:.4px;text-transform:uppercase;opacity:.7}.mvWidget b{display:block;font-size:17px;margin:2px 0}.mvWidget span{font-size:12.5px;opacity:.75}
.mvWidget.oro small{color:#ffd24a;opacity:1}
.mvApps{display:grid;grid-template-columns:repeat(4,1fr);gap:16px 6px;margin-top:16px}
.mvAppI{background:none;border:0;color:#fff;display:flex;flex-direction:column;align-items:center;gap:6px;cursor:pointer;padding:0;border-radius:18px}
.mvAppI span{position:relative;width:58px;height:58px;border-radius:16px;display:grid;place-items:center;color:#fff;box-shadow:0 6px 14px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.35),inset 0 -2px 0 rgba(0,0,0,.15);transition:transform .18s cubic-bezier(.3,1.6,.5,1)}
.mvAppI:hover span,.mvAppI:focus-visible span{transform:scale(1.08)}.mvAppI:active span{transform:scale(.92)}
.mvAppI small{font-size:11.5px;font-weight:500;text-shadow:0 1px 3px rgba(0,0,0,.6)}
.mvAppI i{position:absolute;top:-5px;right:-5px;min-width:20px;height:20px;padding:0 5px;border-radius:10px;background:#ff3b30;font:600 11px/20px Fredoka;font-style:normal;text-align:center;box-shadow:0 2px 6px rgba(0,0,0,.4);animation:mvLate .4s}
@keyframes mvLate{50%{transform:scale(1.3)}}
.mvDock{flex:none;margin:0 10px 26px;padding:10px 6px 8px;border-radius:30px;background:rgba(255,255,255,.14);backdrop-filter:blur(20px) saturate(1.5);-webkit-backdrop-filter:blur(20px) saturate(1.5);border:1px solid rgba(255,255,255,.12);display:grid;grid-template-columns:repeat(4,1fr)}
.mvDock .mvAppI small{font-size:10.5px}
.mvSec{margin:18px 2px 8px;font-size:12px;font-weight:600;letter-spacing:.6px;text-transform:uppercase;opacity:.55}
.mvSub{margin:0 2px 12px;font-size:13.5px;opacity:.7;line-height:1.35}.mvNota{font-size:11.5px;opacity:.5;margin:14px 2px 0;line-height:1.35}.mvGris{opacity:.6;font-size:12px}
.mvLista{display:flex;flex-direction:column}
.mvFila{display:flex;align-items:center;gap:12px;width:100%;background:none;border:0;border-bottom:1px solid rgba(255,255,255,.07);color:#fff;padding:10px 4px;text-align:left;cursor:pointer;border-radius:12px;transition:background .15s}
.mvFila:hover:not(.estatica):not([disabled]){background:rgba(255,255,255,.05)}.mvFila[disabled]{opacity:.4;cursor:default}.mvFila.estatica{cursor:default}
.mvFt{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}.mvFt b{font-size:15px;font-weight:600}.mvFt small{font-size:12.5px;opacity:.6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:flex;align-items:center;gap:3px}
.mvFila.nueva .mvFt small{opacity:.95;font-weight:500}
.mvFm{display:flex;flex-direction:column;align-items:flex-end;gap:4px;font-size:11px;opacity:.85;white-space:nowrap}.mvFm i{font-style:normal;min-width:20px;height:20px;border-radius:10px;background:#34c759;font-weight:600;line-height:20px;text-align:center;padding:0 5px}
.mvPr{font-weight:600;color:#5ae8a0}.mvLlam{width:36px;height:36px;border-radius:50%;background:#34c759;display:grid;place-items:center;flex:none}
.mvIcoF{width:42px;height:42px;border-radius:12px;background:rgba(255,255,255,.1);display:grid;place-items:center;flex:none}
.mvCara{flex:none;display:inline-grid}.mvCara .retrato{width:var(--t);height:var(--t);font-size:calc(var(--t)*.38);border-width:2px;box-shadow:0 2px 8px rgba(0,0,0,.35)}
.mvIcoC{display:grid;place-items:center;width:var(--t);height:var(--t);border-radius:50%;background:var(--c);color:#fff;font-style:normal}
.mvVacio{text-align:center;padding:40px 18px;opacity:.75}.mvVacio .svgi{margin:0 auto 10px;opacity:.6}.mvVacio p{margin:0 0 6px;font-size:16px}.mvVacio small{font-size:12.5px;opacity:.7;line-height:1.4;display:block}
.mvChips{display:flex;flex-wrap:wrap;gap:6px}.mvChips.centro{justify-content:center;margin-top:8px}
.mvChip{border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.07);color:#fff;border-radius:999px;padding:6px 11px;font:500 12.5px Fredoka;display:inline-flex;gap:5px;align-items:center;cursor:pointer;transition:background .15s,transform .1s}
.mvChip:hover:not([disabled]){background:rgba(255,255,255,.14)}.mvChip:active{transform:scale(.95)}.mvChip.on{background:#fff;color:#111;border-color:#fff}.mvChip[disabled]{opacity:.35;cursor:default}
.mvChip.oro{border-color:rgba(255,210,74,.5);color:#ffd24a}.mvChip.azul{border-color:rgba(58,216,255,.5);color:#7ae4ff}
.mvChip.mvFil i{width:14px;height:14px;border-radius:50%;background:linear-gradient(135deg,#ff6a3a,#3ab0ff 55%,#5ae87a)}
.mvTarj{background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.08);border-radius:18px;padding:12px 13px;margin:8px 0;display:block}
.mvTarj.estafa{border-color:rgba(255,80,80,.45);background:rgba(255,60,60,.08)}
.mvTarj.aviso,.mvTarj.oro{display:flex;gap:10px;align-items:flex-start;border-color:rgba(255,120,80,.4);background:rgba(255,90,60,.1)}.mvTarj.oro{border-color:rgba(255,210,74,.4);background:rgba(255,200,60,.08)}
.mvTarj.aviso>span,.mvTarj.oro>span{display:flex;flex-direction:column;gap:2px}.mvTarj.aviso small,.mvTarj.oro small{opacity:.75;font-size:12.5px;line-height:1.35}.mvTarj.aviso .svgi{color:#ff8a5a;flex:none}.mvTarj.oro .svgi{color:#ffd24a;flex:none}
.mvTarjT{display:flex;align-items:center;gap:8px;margin-bottom:6px}.mvTarjT b{flex:1;font-size:15px}.mvTarjT>span{font-weight:600;font-size:13px;opacity:.85}.mvTarjT small{opacity:.6}
.mvTarj p{margin:4px 0 8px;font-size:14px;line-height:1.35}
.mvEtq{font-size:10px;font-weight:700;background:#2fbf71;color:#08200f;border-radius:6px;padding:2px 6px}
.mvFila2{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:8px}.mvFila2.centro{justify-content:center}
.mvBt{border:0;border-radius:12px;padding:8px 14px;font:600 13.5px Fredoka;background:#3a8aff;color:#fff;cursor:pointer;display:inline-flex;align-items:center;gap:6px;transition:filter .15s,transform .1s}
.mvBt:hover:not([disabled]){filter:brightness(1.12)}.mvBt:active:not([disabled]){transform:scale(.96)}.mvBt[disabled]{opacity:.35;cursor:default}
.mvBt.sec{background:rgba(255,255,255,.12)}.mvBt.ok{background:#2fbf71}.mvBt.mal{background:#e8453a}.mvBt.oro{background:linear-gradient(135deg,#ffcf4a,#f08a1a);color:#2a1600}.mvBt.mini{padding:6px 10px;font-size:12px;border-radius:10px}
.mvBt.oro small{font-size:11px;opacity:.7;margin-right:2px}
.mvPrecio{display:flex;align-items:center;justify-content:center;gap:6px;margin:8px 0 2px}.mvPrecio b{min-width:110px;text-align:center;font-size:18px}
.mvPrecio button{border:0;background:rgba(255,255,255,.1);color:#fff;border-radius:10px;min-width:38px;height:34px;font:600 14px Fredoka;cursor:pointer;display:grid;place-items:center}.mvPrecio button:hover{background:rgba(255,255,255,.18)}.mvPrecio .gira .svgi{transform:scaleX(-1)}
.mvBurs{display:flex;flex-direction:column;padding-top:4px}
.mvDia{align-self:center;font-size:11px;opacity:.5;margin:10px 0 4px;text-transform:uppercase;letter-spacing:.5px}
.mvBur{max-width:80%;padding:8px 12px 6px;border-radius:20px;margin:2px 0;font-size:14px;line-height:1.32;animation:mvBurA .25s ease-out;word-wrap:break-word}
@keyframes mvBurA{from{transform:translateY(8px) scale(.97);opacity:0}}
.mvBur.el{align-self:flex-start;background:#26252f;border-bottom-left-radius:6px}.mvBur.yo{align-self:flex-end;background:linear-gradient(180deg,#3d8bff,#2a6ae8);border-bottom-right-radius:6px}
.mvBur.llam.el{background:#1c3326}.mvBur em{display:flex;align-items:center;gap:4px;font-style:normal;font-size:11px;opacity:.65;margin-bottom:2px}
.mvBur>small{display:block;text-align:right;font-size:10px;opacity:.55;margin-top:2px}.mvBur .mvBt{margin-top:6px}.mvBur .mvFila2{margin-top:6px}.mvEst{display:block;font-size:11px;opacity:.6;margin-top:4px}
.mvRapidos{flex:none;display:flex;gap:6px;overflow-x:auto;padding:8px 12px 4px;scrollbar-width:none}.mvRapidos::-webkit-scrollbar{display:none}.mvRapidos .mvChip{white-space:nowrap;flex:none}
.mvEscribe{flex:none;display:flex;gap:8px;padding:6px 12px 30px;margin:0}
.mvEscribe input{flex:1;min-width:0;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.06);color:#fff;border-radius:20px;padding:9px 14px;font:400 14px Fredoka;outline:none}.mvEscribe input:focus{border-color:#3d8bff}
.mvEnv{width:38px;height:38px;border-radius:50%;border:0;background:#3d8bff;color:#fff;display:grid;place-items:center;cursor:pointer;flex:none}.mvEnv[disabled]{opacity:.35}
.mvInstr{display:flex;gap:10px;align-items:center;background:linear-gradient(135deg,#17804e,#0d5a36);border-radius:18px;padding:10px 12px;margin-bottom:10px;box-shadow:0 6px 16px rgba(0,0,0,.3)}
.mvInstr.mision{background:linear-gradient(135deg,#b8860b,#7a5200)}.mvInstr.nada{background:rgba(255,255,255,.07);box-shadow:none}
.mvInstr span{display:flex;flex-direction:column;min-width:0}.mvInstr b{font-size:16px}.mvInstr small{font-size:12px;opacity:.8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.mvInstr .svgi{flex:none}
.mvMapa{position:relative;height:290px;border-radius:20px;overflow:hidden;background:#16405f;touch-action:none;box-shadow:inset 0 0 0 1px rgba(255,255,255,.1)}
.mvMapa canvas{width:100%;height:100%;display:block;cursor:crosshair}
.mvMapaBt{position:absolute;right:8px;top:8px;display:flex;flex-direction:column;gap:6px}.mvMapaBt button{width:34px;height:34px;border-radius:11px;border:0;background:rgba(14,14,24,.75);backdrop-filter:blur(8px);color:#fff;display:grid;place-items:center;cursor:pointer}.mvMapaBt button:hover{background:rgba(40,40,60,.9)}
.mvGal{display:grid;grid-template-columns:repeat(3,1fr);gap:3px;margin-top:10px;border-radius:14px;overflow:hidden}.mvGal button{border:0;padding:0;background:#111;aspect-ratio:1;cursor:pointer;overflow:hidden}.mvGal .mvFotoI{width:100%;height:100%}.mvGal img{width:100%;height:100%;object-fit:cover;transition:transform .25s}.mvGal button:hover img{transform:scale(1.06)}
.mvFotoI{position:relative;display:block}.mvFotoI img{display:block}.mvFotoI.vin::after{content:'';position:absolute;inset:0;background:radial-gradient(ellipse at center,transparent 50%,rgba(0,0,0,.55) 100%);pointer-events:none}
.mvFotoG{position:relative;border-radius:16px;overflow:hidden;background:#000;box-shadow:0 8px 24px rgba(0,0,0,.5)}.mvFotoG .mvFotoI img{width:100%;max-height:340px;object-fit:contain}
.mvFotoN{position:absolute;top:50%;transform:translateY(-50%);width:34px;height:34px;border-radius:50%;border:0;background:rgba(0,0,0,.5);color:#fff;display:grid;place-items:center;cursor:pointer}.mvFotoN.izq{left:8px}.mvFotoN.der{right:8px}.mvFotoN.der .svgi{transform:scaleX(-1)}
.mvFotoInfo{display:flex;align-items:center;gap:4px;font-size:12px;opacity:.65;margin:8px 2px 0}
.mvBarraP{height:6px;border-radius:3px;background:rgba(255,255,255,.1);overflow:hidden;margin:4px 0 6px}.mvBarraP i{display:block;height:100%;border-radius:3px;background:linear-gradient(90deg,#3ae89a,#3ab0ff);transition:width .4s}.mvBarraP.alto i{background:linear-gradient(90deg,#ffb03a,#ff4a3a)}
.mvOferta{display:flex;align-items:center;gap:10px}.mvOferta .mvFt small{white-space:normal}
.mvAvisoP{display:flex;align-items:center;gap:6px;font-size:12.5px;color:#ffb08a;margin:10px 2px 0}
.mvRes{font-weight:600;font-size:14px;opacity:.7}.mvRes.bien{color:#5ae8a0;opacity:1}.mvRes.mal{color:#ff6a5a;opacity:1}
.mvSaldo{text-align:center;padding:16px 0 10px}.mvSaldo small{opacity:.6;font-size:13px}.mvSaldo b{display:block;font-size:40px;font-weight:600;letter-spacing:-1px}
.mvCodigo{text-align:center;font:700 40px Fredoka;letter-spacing:10px;margin:10px 0;padding:12px;border-radius:18px;background:rgba(255,255,255,.06)}
.mvx .meta-l{margin:4px 0}
#mvNoti{position:fixed;right:24px;top:84px;z-index:29;width:330px;display:flex;gap:10px;align-items:center;padding:10px 14px 10px 10px;border-radius:22px;border:1px solid rgba(255,255,255,.14);background:rgba(26,22,42,.86);backdrop-filter:blur(18px) saturate(1.5);-webkit-backdrop-filter:blur(18px) saturate(1.5);color:#fff;font-family:Fredoka,system-ui;text-align:left;transform:translateX(130%);opacity:0;transition:transform .5s cubic-bezier(.2,.9,.25,1.12),opacity .3s;cursor:pointer;box-shadow:0 12px 30px rgba(0,0,0,.45)}
#mvNoti.ver{transform:none;opacity:1}#mvNoti .mvNt{flex:1;min-width:0;display:flex;flex-direction:column}#mvNoti b{font-size:14px}#mvNoti small{font-size:13px;opacity:.8;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}#mvNoti em{font-style:normal;font-size:11px;opacity:.5;align-self:flex-start}
body.mvCamara .hud{opacity:0!important;transition:opacity .2s}
#mvCam{position:fixed;inset:0;z-index:25;pointer-events:none;animation:mvFade .3s ease-out}
@keyframes mvFade{from{opacity:0}}
.mvVisor{position:absolute;border-radius:2px}.mvSombra{position:absolute;background:rgba(0,0,0,.5)}
.mvVisor.vin::after{content:'';position:absolute;inset:0;background:radial-gradient(ellipse at center,transparent 50%,rgba(0,0,0,.55) 100%)}
.mvVisor i{position:absolute;background:rgba(255,255,255,.28)}.mvVisor .v1,.mvVisor .v2{top:0;bottom:0;width:1px}.mvVisor .v1{left:33.33%}.mvVisor .v2{left:66.66%}.mvVisor .h1,.mvVisor .h2{left:0;right:0;height:1px}.mvVisor .h1{top:33.33%}.mvVisor .h2{top:66.66%}
.mvVisor b{position:absolute;width:26px;height:26px;border:3px solid #fff;filter:drop-shadow(0 1px 2px rgba(0,0,0,.5))}.mvVisor .e1{left:-3px;top:-3px;border-right:0;border-bottom:0;border-radius:6px 0 0 0}.mvVisor .e2{right:-3px;top:-3px;border-left:0;border-bottom:0;border-radius:0 6px 0 0}.mvVisor .e3{left:-3px;bottom:-3px;border-right:0;border-top:0;border-radius:0 0 0 6px}.mvVisor .e4{right:-3px;bottom:-3px;border-left:0;border-top:0;border-radius:0 0 6px 0}
.mvVisorInfo,.mvVisorF{position:absolute;top:-34px;font:600 13px Fredoka;color:#fff;display:flex;align-items:center;gap:4px;text-shadow:0 1px 3px #000}.mvVisorInfo{left:0}.mvVisorF{right:0;color:#ffd24a}
.mvCamBar{position:absolute;left:0;right:0;bottom:0;padding:12px 16px 16px;display:flex;flex-direction:column;align-items:center;gap:9px;pointer-events:auto;font-family:Fredoka,system-ui;color:#fff}
.mvCamBar>small{font-size:12px;opacity:.6}
.mvCamCtrl{display:flex;align-items:center;gap:46px}
.mvDisp{width:76px;height:76px;border-radius:50%;border:4px solid #fff;background:none;padding:5px;cursor:pointer;transition:transform .12s}.mvDisp i{display:block;width:100%;height:100%;border-radius:50%;background:#fff;transition:transform .12s}.mvDisp:hover i{transform:scale(.94)}.mvDisp:active i{transform:scale(.8)}
.mvCamGal,.mvCamSal{width:52px;height:52px;border-radius:14px;border:2px solid rgba(255,255,255,.8);background:rgba(0,0,0,.4);color:#fff;display:grid;place-items:center;cursor:pointer;overflow:hidden;padding:0}.mvCamSal{border-radius:50%}.mvCamGal img{width:100%;height:100%;object-fit:cover}
#mvFlash{position:fixed;inset:0;background:#fff;z-index:28;pointer-events:none;animation:mvFlash .42s ease-out forwards}@keyframes mvFlash{from{opacity:.9}to{opacity:0}}
.mvVuela{position:fixed;z-index:27;pointer-events:none;overflow:hidden;border-radius:4px;box-shadow:0 10px 30px rgba(0,0,0,.6);transition:all .48s cubic-bezier(.5,0,.3,1)}.mvVuela .mvFotoI,.mvVuela img{width:100%;height:100%;object-fit:cover}
@media (max-width:720px){#panel.movilP.mvx,.mvFantasma{right:calc(50% - 176px)}}
@media (max-height:700px){#panel.movilP.mvx,.mvFantasma{height:calc(100vh - 100px);min-height:440px;bottom:12px}.mvDock{margin-bottom:22px}.mvWidget{padding:8px 12px}.mvReloj{font-size:56px;margin-top:6px}.mvApps{gap:10px 6px;margin-top:10px}}
`;
if (!document.getElementById('mvEstilo')) { const s = document.createElement('style'); s.id = 'mvEstilo'; s.textContent = CSS; document.head.append(s); }
