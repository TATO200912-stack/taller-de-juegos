// temporada.js · Modo Temporada (agente Carrera). Módulo ES sin dependencias.
// index.html lo crea con crearTemporada(dep) y deja window.GalgosTemporada.
// Una temporada son 9 jornadas en fincas distintas, de octubre a febrero. Jugando solo, contra 7 galgueros de la máquina
// (uno sale al campo contigo cada jornada; los demás corren en su finca y llegan sus resultados). Con amigos, la temporada
// es solo entre los jugadores y la lleva quien crea la sala. Dinero del juego: «reales», sin valor fuera del juego.
export const VERSION = 1;
const { max, min, round, floor, abs, sqrt, log, cos, PI } = Math;
const cl = (v, a, b) => v < a ? a : v > b ? b : v;
const mulb = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 };
const num = (v, a, b, d) => Number.isFinite(+v) ? cl(+v, a, b) : d;
const txt = (s, n = 24) => String(s == null ? '' : s).replace(/[^\p{L}\p{N} .,'ºª()-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, n);
const miles = n => String(round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const reales = n => miles(n) + (abs(round(n)) === 1 ? ' real' : ' reales');

// ---- el calendario: fincas, mes, hora y tiempo. `sem` es la semilla de campo.js (el terreno sale de ahí)
export const FINCAS = [
  { n: 'Llano de la Ermita', finca: 'llanura', sem: 11, mes: 'Octubre', est: 'otono', hora: 'manana', tiempo: 'despejado', d: 'Rastrojo de cebada recién segado. Liebres frescas y suelo firme.' },
  { n: 'Los Quiñones', finca: 'olivar', sem: 23, mes: 'Octubre', est: 'otono', hora: 'atardecer', tiempo: 'ventoso', d: 'Parcelas estrechas y lindes largas. El viento lleva el olor.' },
  { n: 'Cortijo de la Vega Alta', finca: 'campina', sem: 42, mes: 'Noviembre', est: 'otono', hora: 'amanecer', tiempo: 'niebla', d: 'Niebla de vega al amanecer: la liebre se ve tarde.' },
  { n: 'Hoya del Molino', finca: 'llanura', sem: 7, mes: 'Noviembre', est: 'otono', hora: 'manana', tiempo: 'nublado', d: 'Barbechos pesados en la hoya. Carreras de fondo.' },
  { n: 'Páramo de Valdecruces', finca: 'paramo', sem: 58, mes: 'Diciembre', est: 'invierno', hora: 'mediodia', tiempo: 'despejado', d: 'Páramo raso y frío. Liebres serranas, muy corredoras.' },
  { n: 'Barbechos del Calvario', finca: 'campina', sem: 64, mes: 'Diciembre', est: 'invierno', hora: 'manana', tiempo: 'llovizna', d: 'Llovizna y barro: los galgos se cansan antes.' },
  { n: 'Dehesa de las Encinas', finca: 'dehesa', sem: 90, mes: 'Enero', est: 'invierno', hora: 'manana', tiempo: 'despejado', d: 'Claros de dehesa con monte cerca: perdederos a mano.' },
  { n: 'Cerro Pelado', finca: 'paramo', sem: 33, mes: 'Enero', est: 'invierno', hora: 'amanecer', tiempo: 'niebla', d: 'Lomas peladas con escarcha. Hay que soltar con ventaja.' },
  { n: 'Campiña de San Roque', finca: 'campina', sem: 101, mes: 'Febrero', est: 'primavera', hora: 'atardecer', tiempo: 'despejado', d: 'La final, a principios de primavera: campiña abierta y sembrados verdes.' }];
const HORA_T = { amanecer: 'Amanecer', manana: 'Mañana', mediodia: 'Mediodía', atardecer: 'Atardecer' };
const EST_T = { otono: 'otoño', invierno: 'invierno', primavera: 'primavera' };
const TIEMPO_T = { despejado: 'Despejado', niebla: 'Niebla', nublado: 'Nublado', llovizna: 'Llovizna', ventoso: 'Viento' };

// ---- los rivales de la máquina: nombre, pueblo, collera propia y fama (la fama cambia de una temporada a otra)
const P_ = (k, s, b, t, v) => ({ k, s, blanco: b, tono: t, veta: v });
export const RIVALES = [
  { n: 'Eusebio', de: 'Villaseca de la Llana', nv: 2, col: 'La del Molino', g: [['Tormenta', 'h', 'barcino', [3.6, 3.3, 3.4, 3.2]], ['Sultán', 'm', 'negro', [3.8, 3.0, 3.1, 3.3]]] },
  { n: 'Remedios', de: 'Torrejón del Páramo', nv: 3, col: 'La de la Venta', g: [['Duquesa', 'h', 'canela', [4.2, 3.6, 3.9, 3.6]], ['Rayo', 'm', 'barcino', [4.4, 3.4, 3.5, 3.5]]] },
  { n: 'Ceferino', de: 'Navalcerro', nv: 1, col: 'La del Tío Cefe', g: [['Paloma', 'h', 'blanco', [3.0, 3.0, 2.8, 2.9]], ['Gitano', 'm', 'negro', [3.1, 2.7, 3.0, 2.6]]] },
  { n: 'Matías', de: 'Fuentelarga', nv: 2, col: 'La Fuentelarga', g: [['Jara', 'h', 'berrendo', [3.4, 3.5, 3.6, 3.3]], ['Bravío', 'm', 'canela', [3.7, 3.2, 3.2, 3.4]]] },
  { n: 'Begoña', de: 'Casas del Llano', nv: 3, col: 'La de las Casas', g: [['Lucera', 'h', 'negro', [4.1, 3.9, 3.7, 3.7]], ['Saeta', 'h', 'canela', [4.5, 3.1, 3.8, 3.4]]] },
  { n: 'Anselmo', de: 'La Alameda', nv: 1, col: 'La del Alameda', g: [['Brisa', 'h', 'canela', [2.9, 3.3, 2.9, 3.0]], ['Moro', 'm', 'barcino', [3.2, 2.9, 2.7, 3.0]]] },
  { n: 'Toñi', de: 'Valdelaguna', nv: 2, col: 'La Laguna', g: [['Ventisca', 'h', 'blanco', [3.5, 3.4, 3.7, 3.1]], ['Capitán', 'm', 'berrendo', [3.9, 3.1, 3.3, 3.5]]] }];
const FAMA0 = [0, 32, 55, 80];
const PELE = { barcino: 'barcino atigrado', negro: 'negro', canela: 'canela', blanco: 'blanco', berrendo: 'berrendo en negro' };
function colleraRival(i) { // en el formato de las colleras de index.html (lo revisa validaCollera)
  const R = RIVALES[i], r = mulb(i * 7919 + 101);
  return { n: R.col, d: 'La collera de ' + R.n + ', de ' + R.de + '.', g: R.g.map(([n, sexo, p, c], k) => { const z = r(); return { id: 'tr' + i + '-' + k, n, sexo, p, pe: PELE[p], c, g: { semilla: 1 + floor(r() * 9e4), talla: sexo === 'h' ? .25 + z * .35 : .5 + z * .45, tono: r(), veta: .3 + r() * .7, blanco: p === 'blanco' ? .97 : p === 'berrendo' ? .45 : r() * .25, k: p === 'negro' ? ['N', 'y'] : p === 'barcino' ? ['b', 'y'] : ['y', 'y'], s: p === 'blanco' || p === 'berrendo' ? ['p', 'p'] : ['S', 'S'] } } }) };
}

// ---- puntos de liga y premios
const LP = [12, 9, 7, 5, 4, 3, 2, 1], LP_MEJOR = 2; // por puesto en la jornada; +2 a la mejor carrera del día
const PREMIO = [150, 100, 70, 45, 30, 30, 30, 30], PREMIO_COB = 10, PREMIO_MEJOR = 25; // reales por jornada
const PREMIO_FIN = [800, 400, 200, 80], PREMIO_TROFEO = 150; // al cerrar la temporada
const TROFEOS = { copa: 'Copa de la temporada', carrera: 'Mejor carrera', quiebros: 'Más quiebros', sub: 'Subcampeón', bronce: 'Tercer puesto' };

// ================= GUARDADO =================
const ALM = () => { try { return globalThis.localStorage } catch (e) { return null } };
function nuevoTodo() { return { v: VERSION, fama: RIVALES.map(r => FAMA0[r.nv]), sol: null, am: null, amV: null, vit: [], rec: {}, perros: {}, mov: [], hist: [], vistos: [] } }
function sanTabla(t) { const o = {}; if (t && typeof t === 'object') for (const k of Object.keys(t).slice(0, 12)) { const q = t[k] || {}; o[txt(k, 20)] = { n: txt(q.n, 20) || txt(k, 20), lp: num(q.lp, 0, 999, 0), pts: num(q.pts, 0, 1e5, 0) | 0, cob: num(q.cob, 0, 999, 0) | 0, mej: num(q.mej, 0, 999, 0) | 0, q: num(q.q, 0, 9999, 0) | 0, jug: num(q.jug, 0, 99, 0) | 0, gan: num(q.gan, 0, 99, 0) | 0, c: num(q.c, 0, 5, 0) | 0 } } return o }
function sanTemp(s, modo) {
  if (!s || typeof s !== 'object') return null; const o = { modo, num: num(s.num, 1, 999, 1) | 0, cal: [], tabla: sanTabla(s.tabla), fin: !!s.fin };
  const cal = Array.isArray(s.cal) ? s.cal.slice(0, FINCAS.length) : []; if (cal.length !== FINCAS.length) return null;
  for (let i = 0; i < cal.length; i++) { const c = cal[i] || {}; o.cal.push({ f: num(c.f, 0, FINCAS.length - 1, i) | 0, riv: num(c.riv, 0, RIVALES.length - 1, i % RIVALES.length) | 0, hora: HORA_T[c.hora] ? c.hora : FINCAS[i].hora, tiempo: TIEMPO_T[c.tiempo] ? c.tiempo : FINCAS[i].tiempo, hecha: !!c.hecha, res: Array.isArray(c.res) ? c.res.slice(0, 12).map(r => ({ k: txt(r && r.k, 20), n: txt(r && r.n, 20), pts: num(r && r.pts, 0, 1e5, 0) | 0, cob: num(r && r.cob, 0, 99, 0) | 0, mej: num(r && r.mej, 0, 999, 0) | 0, q: num(r && r.q, 0, 999, 0) | 0, lp: num(r && r.lp, 0, 99, 0) | 0, pr: num(r && r.pr, 0, 9999, 0) | 0, campo: r && r.campo ? 1 : 0 })) : [] }) }
  return o }
function sanear(o) {
  const e = nuevoTodo(); if (!o || typeof o !== 'object') return e;
  if (Array.isArray(o.fama)) e.fama = e.fama.map((f, i) => num(o.fama[i], 5, 99, f));
  e.sol = sanTemp(o.sol, 'solo'); e.am = sanTemp(o.am, 'amigos');
  if (o.amV && typeof o.amV === 'object') e.amV = { num: num(o.amV.num, 1, 999, 1) | 0, j: num(o.amV.j, 0, 99, 0) | 0, fin: !!o.amV.fin, tabla: Array.isArray(o.amV.tabla) ? o.amV.tabla.slice(0, 8).map(r => ({ n: txt(r && r.n, 20), lp: num(r && r.lp, 0, 999, 0) | 0, pts: num(r && r.pts, 0, 1e5, 0) | 0 })) : [] };
  if (Array.isArray(o.vit)) e.vit = o.vit.slice(-60).filter(v => v && TROFEOS[v.t]).map(v => ({ t: v.t, num: num(v.num, 1, 999, 1) | 0, d: txt(v.d, 60), am: v.am ? 1 : 0 }));
  if (o.rec && typeof o.rec === 'object') for (const k of ['jor', 'carrera', 'kmh', 'quiebros', 'larga', 'temps', 'copas', 'puesto', 'ganadas']) if (o.rec[k] != null) e.rec[k] = num(o.rec[k], 0, 1e5, 0);
  if (o.perros && typeof o.perros === 'object') for (const k of Object.keys(o.perros).slice(0, 80)) { const q = o.perros[k] || {}; e.perros[txt(k, 30)] = { n: txt(q.n, 14) || 'Galgo', car: num(q.car, 0, 1e5, 0) | 0, cob: num(q.cob, 0, 1e5, 0) | 0, kmh: num(q.kmh, 0, 75, 0) | 0, pts: num(q.pts, 0, 1e7, 0) | 0, mej: num(q.mej, 0, 999, 0) | 0, q: num(q.q, 0, 1e6, 0) | 0, t: num(q.t, 0, 9e15, 0) } }
  if (Array.isArray(o.mov)) e.mov = o.mov.slice(-14).map(m => ({ n: num(m && m.n, -1e6, 1e6, 0) | 0, d: txt(m && m.d, 60) }));
  if (Array.isArray(o.hist)) e.hist = o.hist.slice(-20).map(h => ({ num: num(h && h.num, 1, 999, 1) | 0, p: num(h && h.p, 1, 12, 8) | 0, lp: num(h && h.lp, 0, 999, 0) | 0, am: h && h.am ? 1 : 0, de: num(h && h.de, 1, 12, 8) | 0 }));
  if (Array.isArray(o.vistos)) e.vistos = o.vistos.slice(-30).map(v => txt(v, 24));
  return e }

export function crearTemporada(d = {}) {
  const PFX = d.PFX || 'galgos-llanura-v1-', CLAVE = PFX + 'temporada', BOLSA = PFX + 'bolsa', $ = id => document.getElementById(id);
  const esc = d.esc || (s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  const ico = (n, c) => { try { return d.UI && d.UI.icono ? d.UI.icono(n, c) : '' } catch (e) { return '' } };
  let S = cargar(), activa = null, vista = 'cal', pendV = null, raiz = null, ult = null; // ult: el bloque de la última jornada, para el fin
  function cargar() { const a = ALM(); let o = null; try { o = JSON.parse(a && a.getItem(CLAVE) || 'null') } catch (e) { try { a && a.setItem(CLAVE + '-roto', a.getItem(CLAVE)) } catch (x) { } } return sanear(o) }
  function guardar() { const a = ALM(); try { a && a.setItem(CLAVE, JSON.stringify(S)) } catch (e) { console.warn('temporada: no se pudo guardar', e) } menuSub() }
  // ---- monedero común (lo usa también el criadero): localStorage[PFX+'bolsa'], entero en reales
  const bolsa = () => { const a = ALM(); try { return max(0, floor(+a.getItem(BOLSA) || 0)) } catch (e) { return 0 } };
  const ponBolsa = n => { const a = ALM(); try { a.setItem(BOLSA, String(max(0, floor(n)))) } catch (e) { } };
  function apunte(n, dd) { S.mov.push({ n: round(n), d: txt(dd, 60) }); S.mov = S.mov.slice(-14) }
  function ingresar(n, dd = 'Premio') { n = floor(num(n, 0, 1e6, 0)); if (!n) return bolsa(); ponBolsa(bolsa() + n); apunte(n, dd); guardar(); return bolsa() }
  function gastar(n, dd = 'Gasto') { n = floor(num(n, 0, 1e6, 0)); const b = bolsa(); if (n > b) return false; ponBolsa(b - n); if (n) { apunte(-n, dd); guardar() } return true }

  // ---- temporadas
  function nueva(modo) {
    const prev = modo === 'solo' ? S.sol : S.am, n = prev ? prev.num + 1 : 1, r = mulb(n * 131 + (modo === 'solo' ? 7 : 19)), cal = FINCAS.map((f, i) => {
      // de una temporada a otra cambian algo la hora y el tiempo; la final siempre por la tarde
      let hora = f.hora, tiempo = f.tiempo; if (n > 1 && i < FINCAS.length - 1) { if (r() < .4) hora = ['amanecer', 'manana', 'manana', 'mediodia', 'atardecer'][floor(r() * 5)]; if (r() < .4) tiempo = f.est === 'invierno' ? ['despejado', 'niebla', 'nublado', 'llovizna'][floor(r() * 4)] : ['despejado', 'ventoso', 'nublado', 'niebla'][floor(r() * 4)] }
      return { f: i, riv: (i * 3 + n) % RIVALES.length, hora, tiempo, hecha: false, res: [] } });
    const t = { modo, num: n, cal, tabla: {}, fin: false };
    if (modo === 'solo') { S.sol = t; t.tabla.yo = { n: 'Tú', lp: 0, pts: 0, cob: 0, mej: 0, q: 0, jug: 0, gan: 0, c: 0 }; RIVALES.forEach((R, i) => t.tabla['r' + i] = { n: R.n, lp: 0, pts: 0, cob: 0, mej: 0, q: 0, jug: 0, gan: 0, c: 0 }) } else S.am = t;
    guardar(); return t }
  const tSolo = () => S.sol || nueva('solo');
  const sigJ = t => t ? t.cal.findIndex(c => !c.hecha) : 0;
  const orden = t => Object.entries(t.tabla).sort((a, b) => b[1].lp - a[1].lp || b[1].pts - a[1].pts || b[1].mej - a[1].mej);
  const fuerza = i => cl(((RIVALES[i].nv - 1) / 2) * .62 + S.fama[i] / 100 * .38, 0, 1);
  // jornada de un rival que no ha salido al campo contigo: carreras con números del juego real
  function simRival(i, num_, j, runs) {
    const r = mulb(num_ * 977 + j * 131 + i * 17 + 3), s = fuerza(i), g = () => sqrt(-2 * log(1 - r())) * cos(2 * PI * r()); let pts = 0, cob = 0, mej = 0, q = 0;
    for (let k = 0; k < runs; k++) { const larga = r() < .1 - s * .06; if (larga) continue; const c = r() < .24 + s * .3, nq = max(0, round(2.2 + s * 3 + g() * 1.6)), p = max(-15, round(52 + s * 46 + nq * 7 + (c ? 60 : 0) + g() * 26)); pts += p; mej = max(mej, p); q += nq; if (c) cob++ }
    return { k: 'r' + i, n: RIVALES[i].n, pts: max(0, pts), cob, mej, q, campo: 0 } }

  // ---- registro de carreras: lo ve todo lo que pasa por alEvento (anfitrión e invitados)
  function ev(m) {
    if (m.t === 'temp') { recibe(m); return true }
    if (m.t === 'res' && !m.meca && !m.comp && m.cr) {
      const cr = m.cr, lg = cr.tipo === 'larga';
      if (activa && activa.carr) { const a = activa.carr[m.id] || (activa.carr[m.id] = { q: 0, kmh: 0, larga: 0, mej: 0, n: 0 }); a.n++; if (!lg) { a.q += cr.quiebros | 0; a.kmh = max(a.kmh, cr.kmh | 0); a.larga = max(a.larga, +cr.duracion || 0); a.mej = max(a.mej, m.tot | 0) } }
      if (m.id === (d.me && d.me.id) && !lg) try { historial0(m) } catch (e) { console.warn('temporada: historial', e) } }
    return false }
  function historial0(m) { // carreras, liebres cobradas y mejor velocidad de cada galgo (en cualquier modo, salvo la mecánica)
    const J = d.J, j = J && J.d && J.d[d.me.id]; if (!j || !d.cols) return; const q = d.cols(j)[j.sel]; if (!q || !q.g) return; const cr = m.cr, ti = String(m.ti || '');
    let quien = null; if (m.cob) quien = q.g.find(b => b.id && cr.porId && b.id === cr.porId) || q.g.find(b => b.n && ti.endsWith(' ' + b.n)) || null;
    for (const b of q.g) { const k = txt(b.id || 'n:' + b.n, 30), p = S.perros[k] || (S.perros[k] = { n: txt(b.n, 14) || 'Galgo', car: 0, cob: 0, kmh: 0, pts: 0, mej: 0, q: 0, t: 0 }); p.n = txt(b.n, 14) || p.n; p.car++; p.pts += max(0, m.tot | 0); p.mej = max(p.mej, m.tot | 0); p.q += cr.quiebros | 0; p.kmh = max(p.kmh, cr.kmh | 0); if (quien === b) p.cob++; p.t = Date.now() }
    const ks = Object.keys(S.perros); if (ks.length > 60) { ks.sort((a, b) => S.perros[a].t - S.perros[b].t); for (const k of ks.slice(0, ks.length - 60)) delete S.perros[k] }
    const R = S.rec; R.carrera = max(R.carrera || 0, m.tot | 0); R.kmh = max(R.kmh || 0, cr.kmh | 0); R.quiebros = max(R.quiebros || 0, cr.quiebros | 0); R.larga = max(R.larga || 0, round(+cr.duracion || 0)); guardar() }
  const historial = id => { const p = S.perros[txt(String(id), 30)] || S.perros[txt('n:' + id, 30)]; return p ? { ...p } : null };

  // ---- salir al campo: la finca de la jornada, su hora y su tiempo
  async function montaFinca(c) {
    const f = FINCAS[c.f]; try { d.montarCampo(f.sem, { finca: f.finca, estacion: f.est }); d.aplicaImagen && d.aplicaImagen() } catch (e) { console.warn('temporada: finca', e) }
    const cp = d.campo && d.campo(); if (cp && cp.listo) await Promise.race([Promise.resolve(cp.listo).catch(() => { }), new Promise(r => setTimeout(r, 12000))]);
  }
  function conHora(c, f) { const LS = d.LS, h = LS.g('hora', 'manana'), t = LS.g('tiempo', 'despejado'); LS.s('hora', c.hora); LS.s('tiempo', c.tiempo); try { return f() } finally { LS.s('hora', h); LS.s('tiempo', t) } }
  let ocupado = false;
  async function correr() {
    if (ocupado || d.jugando()) return; const t = tSolo(); if (t.fin) { pinta(); return } const j = sigJ(t), c = t.cal[j]; ocupado = true; aviso('Llegando a ' + FINCAS[c.f].n + '…');
    try { d.lee && d.lee(); await d.lista(); if (d.jugando()) return; cerrar(true); await montaFinca(c); const tok = 's' + t.num + '-' + j + '-' + Date.now();
      conHora(c, () => d.empiezaH('cuadrilla', RIVALES[c.riv].nv, null, null, null)); const G = d.G(); if (!G) return; G.temp = tok; activa = { modo: 'solo', j, tok, carr: {} };
      const p = G.P.ia; if (p) { p.nom = RIVALES[c.riv].n; const ext = d.validaCollera(colleraRival(c.riv)); if (ext) { p.ext = [ext]; p.cs = null; p.col = p.col.slice(0, 3).concat([ext.g.map(b => ({ ...b, fo: 100 }))]); p.sel = p.col.length - 1 } G.suc = true }
      try { d.aviso && d.aviso('Temporada ' + t.num + ' · jornada ' + (j + 1) + ' de ' + t.cal.length + ': ' + FINCAS[c.f].n + '. Hoy sale contigo ' + RIVALES[c.riv].n + '.', 'trofeo') } catch (e) { }
    } catch (e) { console.warn('temporada: no se pudo empezar la jornada', e); aviso('No se pudo empezar la jornada.') } finally { ocupado = false } }
  async function correrAmigos() {
    if (ocupado || d.jugando()) return; let t = S.am; if (!t || t.fin) t = nueva('amigos'); const j = sigJ(t), c = t.cal[j]; ocupado = true; aviso('Preparando ' + FINCAS[c.f].n + ' para la cuadrilla…');
    try { d.lee && d.lee(); await d.lista(); if (d.jugando()) return; cerrar(true); await montaFinca(c); const LS = d.LS, h = LS.g('hora', 'manana'), w = LS.g('tiempo', 'despejado'); LS.s('hora', c.hora); LS.s('tiempo', c.tiempo);
      const tok = 'a' + t.num + '-' + j + '-' + Date.now(); activa = { modo: 'amigos', j, tok, carr: {}, espera: 1 }; const b = $('bHost'); if (b) b.click();
      let G = null; for (let i = 0; i < 100 && !(G = d.jugando() && d.G()); i++) await new Promise(r => setTimeout(r, 200)); LS.s('hora', h); LS.s('tiempo', w);
      if (G && G.modo === 'cuadrilla') { G.temp = tok; activa.espera = 0; try { d.aviso && d.aviso('Temporada con amigos · jornada ' + (j + 1) + ' de ' + t.cal.length + ': ' + FINCAS[c.f].n + '. Pasa el código a tus amigos.', 'amigos') } catch (e) { } } else activa = null
    } catch (e) { console.warn('temporada: sala', e); activa = null } finally { ocupado = false } }

  // ---- fin de una jornada (lo llama resultados() de index.html, en todos los equipos)
  function finJornada() {
    const A = activa, G = d.G && d.G(); if (!A || A.espera) { if (pendV) pintaFinV(pendV); return }
    if (!G || G.temp !== A.tok || !d.esH()) { return } activa = null;
    try { return A.modo === 'solo' ? finSolo(A) : finAmigos(A) } catch (e) { console.warn('temporada: fin de jornada', e) } }
  function finSolo(A) {
    const t = S.sol, c = t && t.cal[A.j]; if (!c || c.hecha) return; const J = d.J, yo = J.d[d.me.id] || {}, ia = J.d.ia, cr = A.carr, runs = max(1, yo.runs | 0 || 3);
    const fil = [{ k: 'yo', n: d.me.nom || 'Tú', pts: max(0, yo.pts | 0), cob: yo.cob | 0, mej: max(0, yo.mej | 0), q: (cr[d.me.id] || {}).q | 0, campo: 1 }];
    RIVALES.forEach((R, i) => { if (i === c.riv && ia) fil.push({ k: 'r' + i, n: R.n, pts: max(0, ia.pts | 0), cob: ia.cob | 0, mej: max(0, ia.mej | 0), q: (cr.ia || {}).q | 0, campo: 1 }); else fil.push(simRival(i, t.num, A.j, runs)) });
    reparte(fil); c.res = fil; c.hecha = true; const mio = fil.find(f => f.k === 'yo'), R = S.rec;
    for (const f of fil) { const q = t.tabla[f.k]; q.lp += f.lp; q.pts += f.pts; q.cob += f.cob; q.mej = max(q.mej, f.mej); q.q += f.q; q.jug++; if (f.pos === 1) q.gan++ }
    t.tabla.yo.n = d.me.nom || 'Tú'; R.jor = max(R.jor || 0, mio.pts); if (mio.pos === 1) R.ganadas = (R.ganadas || 0) + 1;
    ingresar(mio.pr, `Jornada ${A.j + 1}: ${FINCAS[c.f].n}, ${mio.pos}º`);
    let cierre = null; if (t.cal.every(x => x.hecha)) cierre = cerrarTemporada(t);
    guardar(); ult = { modo: 'solo', j: A.j, fil, cierre }; pintaFin() }
  function reparte(fil) { // puesto, puntos de liga y premio de cada uno
    fil.sort((a, b) => b.pts - a.pts || b.mej - a.mej || b.cob - a.cob); const mj = max(0, ...fil.map(f => f.mej));
    fil.forEach((f, i) => { f.pos = i + 1; f.lp = (LP[i] || 0) + (mj > 0 && f.mej === mj ? LP_MEJOR : 0); f.pr = (PREMIO[i] || 30) + f.cob * PREMIO_COB + (mj > 0 && f.mej === mj ? PREMIO_MEJOR : 0); f.top = mj > 0 && f.mej === mj ? 1 : 0 }) }
  function cerrarTemporada(t) {
    t.fin = true; const o = orden(t), am = t.modo === 'amigos', yoK = am ? miK() : 'yo', pos = o.findIndex(([k]) => k === yoK) + 1, R = S.rec, gana = [];
    const mejC = max(...o.map(([, q]) => q.mej)), mejQ = max(...o.map(([, q]) => q.q));
    if (pos) { const pr = PREMIO_FIN[min(pos - 1, 3)]; if (!am || true) { ingresar(pr, `Temporada ${t.num}: ${pos}º puesto`); gana.push([pr, pos + 'º de la temporada']) } }
    const tro = (k, dd) => { S.vit.push({ t: k, num: t.num, d: txt(dd, 60), am: am ? 1 : 0 }); gana.push([0, TROFEOS[k]]) };
    if (pos === 1) { tro('copa', (am ? 'Con amigos · ' : '') + o[0][1].lp + ' puntos'); R.copas = (R.copas || 0) + 1 } else if (pos === 2) tro('sub', o[0][1].n + ' ganó la copa'); else if (pos === 3) tro('bronce', o[0][1].n + ' ganó la copa');
    const yo = t.tabla[yoK]; if (yo && yo.mej > 0 && yo.mej === mejC) { tro('carrera', yo.mej + ' puntos en una liebre'); ingresar(PREMIO_TROFEO, 'Trofeo a la mejor carrera'); gana.push([PREMIO_TROFEO, 'Mejor carrera']) }
    if (yo && yo.q > 0 && yo.q === mejQ) { tro('quiebros', yo.q + ' quiebros en la temporada'); ingresar(PREMIO_TROFEO, 'Trofeo a los quiebros'); gana.push([PREMIO_TROFEO, 'Más quiebros']) }
    if (pos) { R.temps = (R.temps || 0) + 1; R.puesto = R.puesto ? min(R.puesto, pos) : pos; S.hist.push({ num: t.num, p: pos, lp: yo ? yo.lp : 0, am: am ? 1 : 0, de: o.length }) }
    if (!am) o.forEach(([k], i) => { if (k[0] === 'r') { const r = +k.slice(1); S.fama[r] = cl(S.fama[r] + (3.5 - i) * 2.5, 8, 97) } }); // la fama de los rivales
    S.vit = S.vit.slice(-60); S.hist = S.hist.slice(-20); return { pos, de: o.length, campeon: o[0][1].n, gana } }
  // ---- con amigos: la temporada es entre los jugadores (nombre = clave), la lleva el anfitrión
  const miK = () => txt(((d.J.d || {})[d.me.id] || {}).nom || d.me.nom || 'Galguero', 20);
  function finAmigos(A) {
    const t = S.am, c = t && t.cal[A.j]; if (!c || c.hecha) return; const J = d.J, hs = Object.values(J.d).filter(p => !p.ia && !p.juez); if (!hs.length) return;
    const fil = hs.map(p => ({ k: txt(p.nom, 20), n: txt(p.nom, 20), pts: max(0, p.pts | 0), cob: p.cob | 0, mej: max(0, p.mej | 0), q: (A.carr[p.id] || {}).q | 0, campo: 1, c: p.c | 0 }));
    reparte(fil); c.res = fil; c.hecha = true;
    for (const f of fil) { const q = t.tabla[f.k] || (t.tabla[f.k] = { n: f.n, lp: 0, pts: 0, cob: 0, mej: 0, q: 0, jug: 0, gan: 0, c: f.c }); q.lp += f.lp; q.pts += f.pts; q.cob += f.cob; q.mej = max(q.mej, f.mej); q.q += f.q; q.jug++; q.c = f.c; if (f.pos === 1) q.gan++ }
    const yo = fil.find(f => f.k === miK()); if (yo) { S.rec.jor = max(S.rec.jor || 0, yo.pts); ingresar(yo.pr, `Con amigos, jornada ${A.j + 1}: ${yo.pos}º`) }
    let cierre = null; if (t.cal.every(x => x.hecha)) cierre = cerrarTemporada(t);
    const m = { t: 'temp', tok: A.tok, num: t.num, j: A.j, de: t.cal.length, finca: FINCAS[c.f].n, fin: !!cierre, fil: fil.map(f => ({ n: f.n, pts: f.pts, pos: f.pos, lp: f.lp, pr: f.pr, c: f.c, top: f.top })), tabla: orden(t).map(([, q]) => ({ n: q.n, lp: q.lp, pts: q.pts, c: q.c })) };
    S.amV = { num: t.num, j: A.j + 1, fin: !!cierre, tabla: m.tabla }; guardar(); ult = { modo: 'amigos', j: A.j, fil, cierre, m };
    try { d.emite(m) } catch (e) { console.warn('temporada: emite', e) } pintaFin() }
  function recibe(m) { // invitado: llega la jornada de la temporada entre amigos
    if (d.esH && d.esH()) return; if (!m || typeof m.tok !== 'string' || !Array.isArray(m.fil)) return; const tok = txt(m.tok, 24);
    const v = { tok, num: num(m.num, 1, 999, 1) | 0, j: num(m.j, 0, 20, 0) | 0, de: num(m.de, 1, 20, 9) | 0, finca: txt(m.finca, 40), fin: !!m.fin, fil: m.fil.slice(0, 8).map(f => ({ n: txt(f && f.n, 20), pts: num(f && f.pts, 0, 1e5, 0) | 0, pos: num(f && f.pos, 1, 8, 8) | 0, lp: num(f && f.lp, 0, 99, 0) | 0, pr: num(f && f.pr, 0, 2000, 0) | 0, c: num(f && f.c, 0, 5, 0) | 0, top: f && f.top ? 1 : 0 })), tabla: (Array.isArray(m.tabla) ? m.tabla : []).slice(0, 8).map(r => ({ n: txt(r && r.n, 20), lp: num(r && r.lp, 0, 999, 0) | 0, pts: num(r && r.pts, 0, 1e5, 0) | 0, c: num(r && r.c, 0, 5, 0) | 0 })) };
    if (!S.vistos.includes(tok)) { S.vistos.push(tok); S.vistos = S.vistos.slice(-30); const yo = v.fil.find(f => f.n === miK()); if (yo) ingresar(min(yo.pr, 400), `Con amigos, jornada ${v.j + 1}: ${yo.pos}º`); S.amV = { num: v.num, j: v.j + 1, fin: v.fin, tabla: v.tabla }; guardar() }
    const f = $('fin'); if (f && !f.hidden) pintaFinV(v); else pendV = v }

  // ================= PANTALLAS =================
  const CSS = `#tempo .hoja{width:min(940px,100%)}#tempo .tcab{display:flex;justify-content:space-between;align-items:flex-start;gap:1rem}#tempo .bol{font-weight:800;color:var(--oro2);white-space:nowrap}
#tempo .pest{overflow-x:auto;scrollbar-width:none}#tempo .pest button{white-space:nowrap;padding:.55rem .8rem .6rem}#tempo .tc{max-height:min(52vh,520px);overflow:auto;scrollbar-width:thin}#tempo td,#tempo th,.tfin td,.tfin th{padding:.36rem .45rem .36rem 0}
#tempo tr.ya td{color:var(--crema3)}#tempo tr.hoy td{color:var(--crema);background:rgba(226,182,96,.08)}#tempo tr.yo td,.tfin tr.yo td{color:var(--oro2);font-weight:700}#tempo .vit{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:8px}
#tempo .vit div{border:1px solid var(--linea);border-radius:var(--rad);padding:.6rem .7rem;background:rgba(0,0,0,.2)}#tempo .vit b{display:flex;gap:.4rem;align-items:center;color:var(--oro2)}#tempo .vit .ico{width:1.2rem;height:1.2rem}#tempo .vit small{color:var(--crema3);display:block}
#tempo .fama{letter-spacing:.1em;color:var(--oro)}#tempo .chico,.tfin .chico{color:var(--crema3);font-size:.84rem}.tfin{margin-top:.4rem}.tfin .stats{grid-template-columns:repeat(4,1fr)}
@media(max-width:620px){#tempo .hoja{padding:1rem .9rem}#tempo .tcab{flex-wrap:wrap;gap:.2rem}#tempo .tcab h2{font-size:1.6rem;margin-bottom:.4rem}#tempo .bol{order:-1;width:100%;text-align:right}#tempo .ocu,.tfin .ocu{display:none}#tempo .tc{max-height:56vh}.tfin .stats{grid-template-columns:repeat(2,1fr)}#tempo .fila{flex-wrap:wrap}#tempo .fila>button{flex:1 1 45%}}`;
  function monta() {
    if (raiz) return raiz; const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    raiz = document.createElement('div'); raiz.id = 'tempo'; raiz.className = 'ov'; raiz.hidden = true; raiz.setAttribute('role', 'dialog'); raiz.setAttribute('aria-label', 'Temporada');
    raiz.innerHTML = '<div class="hoja"><div class="tcab"><div class="ftop"><div><div class="marca" id="tempoM"></div><h2>' + ico('trofeo') + 'Temporada</h2></div></div><div class="bol" id="tempoB"></div></div><div class="pest" role="tablist" id="tempoP"></div><div class="tc" id="tempoC"></div><p class="nota" id="tempoA" role="status"></p><div class="fila" id="tempoF"></div></div>';
    document.body.appendChild(raiz); raiz.addEventListener('click', e => { const b = e.target.closest('[data-tv],[data-ta]'); if (!b) return; if (b.dataset.tv) { vista = b.dataset.tv; pinta() } else accion(b.dataset.ta) }); return raiz }
  function aviso(s) { const a = $('tempoA'); if (a) a.textContent = s || '' }
  function abrir(v) { monta(); if (v) vista = v; aviso(''); pinta(); if (d.abreOv) d.abreOv('tempo'); else raiz.hidden = false }
  function cerrar(callado) { if (!raiz || raiz.hidden) return; if (d.cierraOv) d.cierraOv(raiz); else raiz.hidden = true }
  function accion(a) {
    if (a === 'correr') correr(); else if (a === 'amigos') correrAmigos(); else if (a === 'cerrar') cerrar();
    else if (a === 'nueva') { nueva('solo'); vista = 'cal'; pinta() } else if (a === 'nuevaA') { nueva('amigos'); vista = 'ami'; pinta() }
    else if (a === 'cria') { cerrar(); const b = $('bCria'); if (b) b.click() } }
  const pt = c => d.COLS ? `<i class="pt" style="background:${d.COLS[c | 0] || '#888'}"></i>` : '';
  const estrellas = f => { const n = cl(round(f / 20), 1, 5); return '<span class="fama" aria-label="Fama ' + n + ' de 5">' + '★'.repeat(n) + '<span style="opacity:.3">' + '★'.repeat(5 - n) + '</span></span>' };
  function pinta() {
    if (!raiz) return; const t = tSolo(), j = sigJ(t), b = bolsa();
    $('tempoM').textContent = `Temporada ${t.num} · ${t.fin ? 'terminada' : 'jornada ' + (j + 1) + ' de ' + t.cal.length}`; $('tempoB').innerHTML = ico('estrella') + ' ' + reales(b);
    const P = [['cal', 'Calendario'], ['cla', 'Clasificación'], ['vit', 'Vitrina y récords'], ['gal', 'Mis galgos'], ['ami', 'Con amigos']];
    $('tempoP').innerHTML = P.map(([k, n]) => `<button role="tab" data-tv="${k}" aria-selected="${vista === k}">${n}</button>`).join('');
    const C = $('tempoC'), F = $('tempoF'); let h = '';
    if (vista === 'cal') h = calendario(t, j); else if (vista === 'cla') h = clasif(t); else if (vista === 'vit') h = vitrina(); else if (vista === 'gal') h = galgos(); else h = amigos();
    C.innerHTML = h; let f = '';
    if (vista === 'ami') { const ta = S.am; f += `<button class="gr" data-ta="amigos">${ico('red')}${ta && !ta.fin ? 'Crear la sala de la jornada ' + (sigJ(ta) + 1) : 'Empezar una temporada con amigos'}</button>` }
    else if (t.fin) f += `<button class="gr" data-ta="nueva">${ico('jugar')}Empezar la temporada ${t.num + 1}</button>`;
    else { const c = t.cal[j]; f += `<button class="gr" data-ta="correr">${ico('jugar')}Jornada ${j + 1}: ${esc(FINCAS[c.f].n)}</button>` }
    f += `<button class="se" data-ta="cria">${ico('huella')}Gastar en Mis galgos</button><button class="se" data-ta="cerrar">${ico('atras')}Volver</button>`; F.innerHTML = f }
  function calendario(t, j) {
    let h = '<p class="chico">Nueve jornadas de octubre a febrero. Cada jornada sale contigo un rival de la máquina; los demás cazan en sus fincas y sus resultados llegan al acabar. Puntos de liga: ' + LP.join(', ') + ' según el puesto, y +' + LP_MEJOR + ' a la mejor carrera del día. Si sales a mitad de una jornada, no cuenta: vuelve a correrla.</p>';
    h += '<table><tr><th>#</th><th class="ocu">Mes</th><th>Finca</th><th class="ocu">Tiempo</th><th>Rival en el campo</th><th class="n">Tu puesto</th><th class="n ocu">Puntos</th></tr>';
    t.cal.forEach((c, i) => { const f = FINCAS[c.f], R = RIVALES[c.riv], yo = c.res.find(r => r.k === 'yo'); h += `<tr class="${c.hecha ? 'ya' : i === j ? 'hoy' : ''}"><td>${i + 1}</td><td class="ocu">${f.mes}<br><span class="chico">${EST_T[f.est] || ''}</span></td><td><b>${esc(f.n)}</b>${i === j ? '<br><span class="chico">' + esc(f.d) + '</span>' : ''}</td><td class="ocu">${HORA_T[c.hora]} · ${TIEMPO_T[c.tiempo]}</td><td>${esc(R.n)} <span class="chico">${esc(R.col)}</span></td><td class="n">${yo ? '<b>' + yo.pos + 'º</b>' : i === j ? 'hoy' : '—'}</td><td class="n ocu">${yo ? yo.pts : '—'}</td></tr>` });
    return h + '</table>' }
  function clasif(t) {
    const o = orden(t); let h = '<table><tr><th>#</th><th>Galguero</th><th class="ocu">Collera</th><th class="ocu">Fama</th><th class="n">J.</th><th class="n">Ganadas</th><th class="n ocu">Cobradas</th><th class="n ocu">Mejor</th><th class="n">Puntos</th></tr>';
    o.forEach(([k, q], i) => { const r = k[0] === 'r' ? +k.slice(1) : -1, R = RIVALES[r]; h += `<tr class="${k === 'yo' ? 'yo' : ''}"><td>${i + 1}</td><td>${esc(k === 'yo' ? (d.me.nom || 'Tú') + ' (tú)' : q.n)}${R ? '<br><span class="chico">' + esc(R.de) + '</span>' : ''}</td><td class="ocu">${R ? esc(R.g.map(g => g[0]).join(' y ')) : 'La tuya'}</td><td class="ocu">${R ? estrellas(S.fama[r]) : ''}</td><td class="n">${q.jug}</td><td class="n">${q.gan}</td><td class="n ocu">${q.cob}</td><td class="n ocu">${q.mej}</td><td class="n"><b>${q.lp}</b></td></tr>` });
    h += '</table><p class="chico">Premios por jornada: ' + PREMIO.slice(0, 3).map(reales).join(', ') + ' a los tres primeros (' + reales(PREMIO[4]) + ' a los demás), ' + reales(PREMIO_COB) + ' por liebre cobrada y ' + reales(PREMIO_MEJOR) + ' a la mejor carrera. Al final, ' + PREMIO_FIN.slice(0, 3).map(reales).join(', ') + ' al podio y ' + reales(PREMIO_TROFEO) + ' por los trofeos a la mejor carrera y a los más quiebros.</p>';
    return h }
  function vitrina() {
    const R = S.rec, V = S.vit, ic = { copa: 'trofeo', sub: 'trofeo', bronce: 'trofeo', carrera: 'estrella', quiebros: 'huella' }; let h = '<h3>Vitrina</h3>';
    h += V.length ? '<div class="vit">' + V.slice().reverse().map(v => `<div><b>${ico(ic[v.t])}${TROFEOS[v.t]}</b><small>Temporada ${v.num}${v.am ? ' con amigos' : ''} · ${esc(v.d)}</small></div>`).join('') + '</div>' : '<p class="chico">Todavía no hay trofeos. La copa es para quien más puntos de liga sume en las nueve jornadas.</p>';
    const tile = (i, v, n) => `<div><b>${v}</b><span>${ico(i)}${n}</span></div>`;
    h += '<h3>Récords personales</h3><div class="stats">' + tile('estrella', R.jor ? R.jor : '—', 'Mejor jornada') + tile('trofeo', R.carrera ? R.carrera : '—', 'Mejor carrera') + tile('rayo', R.kmh ? R.kmh + ' km/h' : '—', 'Punta de tus galgos') + tile('huella', R.quiebros ? R.quiebros : '—', 'Quiebros en una liebre') + tile('reloj', R.larga ? R.larga + ' s' : '—', 'Carrera más larga') + tile('diana', R.ganadas || 0, 'Jornadas ganadas') + tile('trofeo', R.copas || 0, 'Copas') + tile('liebre', R.puesto ? R.puesto + 'º' : '—', 'Mejor puesto final') + '</div>';
    if (S.hist.length) h += '<h3>Temporadas</h3><table><tr><th>Temporada</th><th class="n">Puesto</th><th class="n">Puntos</th></tr>' + S.hist.slice().reverse().map(x => `<tr><td>${x.num}${x.am ? ' · con amigos' : ''}</td><td class="n">${x.p}º de ${x.de}</td><td class="n">${x.lp}</td></tr>`).join('') + '</table>';
    h += '<h3>Monedero</h3><p class="chico">Dinero del juego, solo para gastarlo dentro del juego (en Mis galgos). Llevas <b>' + reales(bolsa()) + '</b>.</p>';
    if (S.mov.length) h += '<table>' + S.mov.slice().reverse().map(m => `<tr><td>${esc(m.d)}</td><td class="n" style="color:${m.n < 0 ? 'var(--crema3)' : 'var(--oro2)'}">${m.n > 0 ? '+' : ''}${miles(m.n)}</td></tr>`).join('') + '</table>';
    return h }
  function galgos() {
    const l = Object.values(S.perros).sort((a, b) => b.car - a.car || b.pts - a.pts);
    if (!l.length) return '<p class="chico">Aquí sale el historial de cada galgo que corras (en cualquier jornada, no solo en la temporada): carreras, liebres cobradas, punta, quiebros y su mejor carrera.</p>';
    return '<table><tr><th>Galgo</th><th class="n">Carreras</th><th class="n">Cobradas</th><th class="n">Punta</th><th class="n ocu">Quiebros</th><th class="n ocu">Mejor carrera</th><th class="n ocu">Media</th></tr>' + l.map(p => `<tr><td><b>${esc(p.n)}</b></td><td class="n">${p.car}</td><td class="n">${p.cob}</td><td class="n">${p.kmh ? p.kmh + ' km/h' : '—'}</td><td class="n ocu">${p.q}</td><td class="n ocu">${p.mej}</td><td class="n ocu">${p.car ? round(p.pts / p.car) : 0}</td></tr>`).join('') + '</table><p class="chico">La punta es la de la collera en esa carrera; la liebre cobrada se apunta al galgo que la cogió.</p>' }
  function amigos() {
    const t = S.am, v = S.amV; let h = '<p class="chico">Con amigos, la temporada es solo entre vosotros (sin rivales de la máquina). La lleva quien crea la sala: cada jornada es una finca del calendario, y al acabar todos veis la clasificación. Cada uno cobra sus premios en su monedero.</p>';
    if (t) { const j = sigJ(t); h += `<h3>Tu temporada como anfitrión · ${t.fin ? 'terminada' : 'jornada ' + (j + 1) + ' de ' + t.cal.length}</h3>`; if (!t.fin) h += `<p>Próxima: <b>${esc(FINCAS[t.cal[j].f].n)}</b> · ${HORA_T[t.cal[j].hora]}, ${TIEMPO_T[t.cal[j].tiempo]}.</p>`; const o = orden(t); h += o.length ? tablaA(o.map(([, q]) => q)) : '<p class="chico">Aún no se ha corrido ninguna jornada.</p>' }
    if (v && v.tabla.length) h += `<h3>La última que te pasaron · temporada ${v.num}, jornada ${v.j}</h3>` + tablaA(v.tabla);
    return h }
  const tablaA = l => '<table><tr><th>#</th><th>Galguero</th><th class="n ocu">Puntos del juego</th><th class="n">Puntos de liga</th></tr>' + l.map((q, i) => `<tr class="${q.n === miK() ? 'yo' : ''}"><td>${i + 1}</td><td>${pt(q.c)}${esc(q.n)}</td><td class="n ocu">${q.pts}</td><td class="n"><b>${q.lp}</b></td></tr>`).join('') + '</table>';

  // ---- el bloque de la temporada en la pantalla de fin de jornada
  function pintaFin() {
    const U = ult, fs = $('fins'); if (!U || !fs) return; const o = $('bOtra'); if (o) o.hidden = true; let h = '';
    if (U.modo === 'solo') { const t = S.sol, c = t.cal[U.j], f = FINCAS[c.f], yo = U.fil.find(x => x.k === 'yo');
      h += `<h3>Temporada ${t.num} · jornada ${U.j + 1} de ${t.cal.length} · ${esc(f.n)}</h3><table><tr><th>#</th><th>Galguero</th><th class="n ocu">Cobradas</th><th class="n ocu">Mejor</th><th class="n">Puntos</th><th class="n">Liga</th></tr>` + U.fil.map(x => `<tr class="${x.k === 'yo' ? 'yo' : ''}"><td>${x.pos}</td><td>${esc(x.k === 'yo' ? x.n + ' (tú)' : x.n)}${x.campo && x.k !== 'yo' ? ' <span class="chico">en el campo</span>' : ''}</td><td class="n ocu">${x.cob}</td><td class="n ocu">${x.mej}${x.top ? ' ★' : ''}</td><td class="n">${x.pts}</td><td class="n"><b>+${x.lp}</b></td></tr>`).join('') + '</table>';
      const or = orden(t), p = or.findIndex(([k]) => k === 'yo') + 1; h += `<p>Cobras <b>${reales(yo.pr)}</b>. En la clasificación vas <b>${p}º</b> con ${t.tabla.yo.lp} puntos${p > 1 ? ' (líder: ' + esc(or[0][1].n) + ', ' + or[0][1].lp + ')' : ''}. En el monedero: ${reales(bolsa())}.</p>` }
    else { const m = U.m; h += finVHTML({ ...m, fil: m.fil, tabla: m.tabla }) }
    if (U.cierre) h += cierreHTML(U.cierre);
    pon(fs, h, U.modo === 'solo' && !S.sol.fin) }
  function cierreHTML(c) { return `<h3>Fin de la temporada</h3><p><b>${c.pos === 1 ? '¡Campeón de la temporada!' : 'Acabas ' + c.pos + 'º de ' + c.de + '.'}</b> ${c.pos === 1 ? '' : 'La copa es para ' + esc(c.campeon) + '.'}</p>` + (c.gana.length ? '<p>' + c.gana.map(([n, s]) => esc(s) + (n ? ': ' + reales(n) : '')).join(' · ') + '</p>' : '') }
  function finVHTML(v) { const yo = v.fil.find(f => f.n === miK()); return `<h3>Temporada con amigos ${v.num} · jornada ${v.j + 1} de ${v.de} · ${esc(v.finca)}</h3><table><tr><th>#</th><th>Galguero</th><th class="n">Puntos</th><th class="n">Liga</th><th class="n ocu">Premio</th></tr>` + v.fil.map(f => `<tr class="${f.n === miK() ? 'yo' : ''}"><td>${f.pos}</td><td>${pt(f.c)}${esc(f.n)}</td><td class="n">${f.pts}${f.top ? ' ★' : ''}</td><td class="n"><b>+${f.lp}</b></td><td class="n ocu">${reales(f.pr)}</td></tr>`).join('') + '</table><h3>Clasificación</h3>' + tablaA(v.tabla) + (yo ? `<p>Cobras <b>${reales(yo.pr)}</b>. En el monedero: ${reales(bolsa())}.</p>` : '') + (v.fin ? '<p><b>¡Se acabó la temporada! Gana ' + esc(v.tabla[0] ? v.tabla[0].n : '') + '.</b></p>' : '') }
  function pintaFinV(v) { pendV = null; const fs = $('fins'); if (fs) pon(fs, finVHTML(v), false) }
  function pon(fs, h, sig) {
    let b = $('tempoFin'); if (!b) { monta(); b = document.createElement('div'); b.id = 'tempoFin'; b.className = 'tfin'; fs.appendChild(b) } else if (b.parentNode !== fs) fs.appendChild(b);
    b.innerHTML = h + `<div class="fila">${sig ? `<button class="gr" id="tempoSig">${ico('jugar')}Siguiente jornada</button>` : ''}<button class="se" id="tempoVer">${ico('trofeo')}Ver la temporada</button></div>`;
    const s = $('tempoSig'); if (s) s.onclick = () => { salirAlMenu(); setTimeout(correr, 50) };
    $('tempoVer').onclick = () => { salirAlMenu(); setTimeout(() => abrir(ult && ult.modo === 'amigos' || pendV ? 'ami' : 'cla'), 50) } }
  function salirAlMenu() { const b = $('bMenu'); if (b) b.click() }
  // en el menú, el botón enseña cómo va
  function menuSub() { const s = $('tempD'); if (!s) return; const t = S.sol; s.textContent = !t ? 'Nueve jornadas, rivales con nombre, premios y copa' : t.fin ? `Temporada ${t.num} terminada · ${reales(bolsa())}` : `Jornada ${sigJ(t) + 1} de ${t.cal.length} · ${reales(bolsa())}` }
  setTimeout(menuSub, 0);
  const api = { abrir, cerrar, ev, recibe, finJornada, ingresar, gastar, historial, get bolsa() { return bolsa() }, get activa() { return activa ? { modo: activa.modo, j: activa.j } : null }, FINCAS, RIVALES,
    _: { get S() { return S }, set S(v) { S = sanear(v); guardar() }, simRival, colleraRival, nueva, correr, correrAmigos, pinta, get ult() { return ult } } };
  return api;
}
