// Objetivos de La Movida: la cadena principal (con un rombo que lleva al sitio), logros con nombre e icono, retos de
// cada semana de la partida y objetivos de grupo para jugar con amigos.
//
// API (la usan juego.js y movil.js; no cambiar sin avisar):
//   METAS: [{ id, txt, ev?, hecho?, lugar?, sitio?, premio, ayuda? }] en orden. juego.js cumple la primera que falte.
//     ev: evento 'meta' que la cumple. hecho(): comprobación. lugar: clave de LUGAR en juego.js. sitio: {zona,x,z}
//     para sitios que LUGAR no tiene (juego.js lo usa si se añade «|| m.sitio», ver NOTAS.md). txt lleva el progreso.
//   LOGROS, retosSemana(), GRUPO, grupoEstado(), panelExtra(): HTML para la app Objetivos del móvil.
//   stats(): contadores de la partida (P.st).
// Las misiones de la historia son de historia.js: aquí no se repiten, solo se cuentan para algún logro.
import { P, aviso, cobrar, NIVELES } from './estado.js';
import { euros } from './base.js';
import { ico, svg } from './iconos.js';
import { porId, CATEGORIAS } from './objetos.js';
import { sonido } from './audio.js';

/* ---------- contadores de la partida ---------- */
const ST0 = () => ({ compras: 0, ventas: 0, limpiezas: 0, reparados: 0, bailes: 0, noches: 0, vip: 0, casino: 0, falsos: 0, timos: 0, ganVentas: 0, mejorVenta: 0, mejorGanancia: 0, coleccion: 0, ventas250: 0, cats: {}, catV: {}, grupo: 0, semanas: 0, amigos: 0 });
P.st = { ...ST0(), ...(P.st || {}) };
export const stats = () => P.st;
const st = () => P.st;
const nCats = () => Object.keys(st().cats).length;
const misiones = () => Object.keys(P.historia?.hechas || {}).length;
/** ¿Ya va por delante de esta meta? (para partidas guardadas: las metas nuevas no hacen retroceder la guía) */
const pasado = (...ids) => ids.some((i) => P.metas?.[i]);
const falta = (v, tope, fmt = (x) => x) => (v >= tope ? '' : ` · te faltan ${fmt(Math.ceil(tope - v))}`);
const SUPER = { zona: 'super', x: 396.5, z: 297.6 }; // caja del 24 horas

/* ---------- la cadena de objetivos ---------- */
// Curva pensada para los primeros 20 minutos (1 s = 1 min de juego; NOVA abre a los 14 min): algo nuevo cada 1-3 minutos
// el primer día, la primera noche en NOVA, y luego metas cada vez más largas hasta Leyenda.
// salta: metas posteriores que, si ya están hechas (partida guardada de antes), dan esta por cumplida sin premio.
function meta(o) { const base = o.txt, prog = o.prog, premio = o.premio || 0, cond = o.hecho, salta = o.salta || [];
  if (salta.length) o.hecho = () => (cond ? cond() : false) || pasado(...salta);
  Object.defineProperty(o, 'premio', { enumerable: true, get: () => (salta.length && pasado(...salta) && !(cond && cond()) ? 0 : premio) });
  return Object.defineProperty(o, 'txt', { enumerable: true, get: () => (prog && !P.metas?.[o.id] ? base + prog() : base) }); }
export const METAS = [
  meta({ id: 'comprar', txt: 'Compra algo barato en el rastro', ayuda: 'Ofrece menos de lo que piden: el vendedor suele rebajar.', ev: 'comprar', lugar: 'rastro', premio: 0 }),
  meta({ id: 'limpiar', txt: 'Llévalo a tu piso (Nº 12) y límpialo en la mesa de trabajo', ayuda: 'Limpio vale casi el doble.', ev: 'limpiar', lugar: 'taller', premio: 20 }),
  meta({ id: 'anunciar', txt: 'Abre el móvil (Tab) y anúncialo en Chollazo', ev: 'anunciar', lugar: null, premio: 0 }),
  meta({ id: 'vender', txt: 'Espera ofertas en Mensajes y véndelo', ayuda: 'Si te piden datos o pagar por adelantado, es una estafa.', ev: 'vender', lugar: null, premio: 30 }),
  meta({ id: 'tres', txt: 'Vende 3 objetos', prog: () => falta(st().ventas, 3), ayuda: 'Mira «se vende por» en la ficha antes de comprar.', hecho: () => st().ventas >= 3, salta: ['dinero500', 'ropa', 'disco'], lugar: 'rastro', premio: 40 }),
  meta({ id: 'herramientas', txt: 'Compra la caja de herramientas en el 24 horas', ayuda: 'Lo roto se vende regalado en el rastro: reparado vale más del triple.', hecho: () => !!P.tengo?.herramientas, salta: ['ropa', 'disco'], lugar: null, sitio: SUPER, premio: 0 }),
  meta({ id: 'reparar', txt: 'Compra algo roto y repáralo en tu mesa de trabajo', ev: 'reparar', hecho: () => st().reparados > 0, salta: ['ropa', 'disco'], lugar: 'rastro', premio: 60 }),
  meta({ id: 'dinero500', txt: 'Junta 500 € comprando barato y vendiendo caro', prog: () => falta(P.dinero, 500, euros), hecho: () => P.dinero >= 500, lugar: 'rastro', premio: 0 }),
  meta({ id: 'ropa', txt: 'Cómprate ropa en la Boutique para que te dejen entrar en NOVA', ev: 'ropa', hecho: () => P.estilo >= 3, lugar: 'boutique', premio: 0 }),
  meta({ id: 'disco', txt: 'Entra en NOVA esta noche (abre a las 23:00)', ayuda: 'La entrada cuesta 20 €. Hasta entonces, sigue revendiendo.', ev: 'disco', lugar: 'disco', premio: 0 }),
  meta({ id: 'bailar', txt: 'Sal a la pista y baila', ev: 'bailar', lugar: 'pista', premio: 50 }),
  meta({ id: 'lupa', txt: 'Compra la lupa de joyero en el 24 horas', ayuda: 'Con ella ves en el rastro si algo de marca es falso. Sin ella, fíjate en las pistas de la ficha.', hecho: () => !!P.tengo?.lupa, salta: ['popular', 'casino'], lugar: null, sitio: SUPER, premio: 0 }),
  meta({ id: 'casino', txt: 'Prueba suerte en el Gran Casino', ayuda: 'Juega poco: la banca casi siempre gana.', ev: 'casino', lugar: 'casino', premio: 0 }),
  meta({ id: 'conocido', txt: 'Hazte Conocido en la noche (40 de fama)', prog: () => falta(P.fama, 40), ayuda: 'Bailar bien y pagar rondas en la barra da fama.', hecho: () => P.fama >= 40, salta: ['popular'], lugar: 'disco', premio: 80 }),
  meta({ id: 'pieza', txt: 'Vende algo por 300 € o más', ayuda: 'Busca variantes buenas (Buscado o De colección) y arréglalas.', hecho: () => st().mejorVenta >= 300, salta: ['dinero5k'], lugar: 'rastro', premio: 100 }),
  meta({ id: 'popular', txt: 'Hazte Popular (150 de fama)', prog: () => falta(P.fama, 150), hecho: () => P.fama >= 150, lugar: 'disco', premio: 200 }),
  meta({ id: 'surtido', txt: 'Vende cosas de 4 categorías distintas', prog: () => falta(nCats(), 4), ayuda: 'Electrónica, ropa, coleccionismo, muebles, bicis, instrumentos y relojes.', hecho: () => nCats() >= 4, salta: ['vip'], lugar: 'rastro', premio: 150 }),
  meta({ id: 'dinero5k', txt: 'Junta 5.000 €', prog: () => falta(P.dinero, 5000, euros), ayuda: 'La mochila grande del 24 horas te deja llevar 10 cosas.', hecho: () => P.dinero >= 5000, lugar: 'rastro', premio: 0 }),
  meta({ id: 'vip', txt: 'Entra en la zona VIP de NOVA (estilo 12 y Popular)', ev: 'vip', lugar: 'vip', premio: 500 }),
  meta({ id: 'estrella', txt: 'Sé la Estrella de la noche (400 de fama)', prog: () => falta(P.fama, 400), hecho: () => P.fama >= 400, lugar: 'disco', premio: 1000 }),
  meta({ id: 'dinero20k', txt: 'Junta 20.000 €', prog: () => falta(P.dinero, 20000, euros), hecho: () => P.dinero >= 20000, salta: ['dinero50k'], lugar: 'rastro', premio: 0 }),
  meta({ id: 'rey', txt: 'Hazte Rey de la noche (900 de fama)', prog: () => falta(P.fama, 900), hecho: () => P.fama >= 900, salta: ['leyenda'], lugar: 'disco', premio: 3000 }),
  meta({ id: 'dinero50k', txt: 'Junta 50.000 €', prog: () => falta(P.dinero, 50000, euros), hecho: () => P.dinero >= 50000, lugar: 'rastro', premio: 0 }),
  meta({ id: 'leyenda', txt: 'Conviértete en Leyenda de la noche (2.000 de fama)', prog: () => falta(P.fama, 2000), hecho: () => P.fama >= 2000, lugar: 'disco', premio: 10000 }),
];

/* ---------- logros ---------- */
// i: claves de icono de iconos.js separadas por «|»: se usa la primera que exista.
export const LOGROS = [
  { id: 'primera', n: 'Primer chollo', txt: 'Compra tu primer objeto en el rastro', i: 'cosas', hecho: () => st().compras >= 1, premio: 0 },
  { id: 'manitas', n: 'Manitas', txt: 'Repara 5 objetos rotos', i: 'llave', hecho: () => st().reparados >= 5, premio: 100 },
  { id: 'chorros', n: 'Como los chorros del oro', txt: 'Limpia 20 objetos', i: 'limpiar|planta', hecho: () => st().limpiezas >= 20, premio: 100 },
  { id: 'vendedor', n: 'Vendedor nato', txt: 'Vende 25 objetos', i: 'chats', hecho: () => st().ventas >= 25, premio: 150 },
  { id: 'mayorista', n: 'Mayorista', txt: 'Vende 100 objetos', i: 'caja', hecho: () => st().ventas >= 100, premio: 500 },
  { id: 'halcon', n: 'Ojo de halcón', txt: 'Destapa 3 falsificaciones tasándolas', i: 'lupa|metas', hecho: () => st().falsos >= 3, premio: 150 },
  { id: 'colada', n: 'Te la han colado', txt: 'Vende una falsificación perdiendo dinero', i: 'mal|chats', hecho: () => st().timos >= 1, premio: 0 },
  { id: 'museo', n: 'Pieza de museo', txt: 'Vende una pieza De colección', i: 'historia', hecho: () => st().coleccion >= 1, premio: 200 },
  { id: 'coleccionista', n: 'Coleccionista', txt: 'Vende 5 piezas De colección', i: 'historia', hecho: () => st().coleccion >= 5, premio: 800 },
  { id: 'pelotazo', n: 'El pelotazo', txt: 'Gana 500 € o más con una sola venta', i: 'banco', hecho: () => st().mejorGanancia >= 500, premio: 250 },
  { id: 'surtido', n: 'De todo un poco', txt: 'Vende algo de las 7 categorías', i: 'mapa', hecho: () => nCats() >= 7, premio: 400 },
  { id: 'hucha', n: 'Hucha', txt: 'Ten 1.000 € a la vez', i: 'banco', hecho: () => P.dinero >= 1000, premio: 0 },
  { id: 'ricachon', n: 'Ricachón', txt: 'Ten 25.000 € a la vez', i: 'banco', hecho: () => P.dinero >= 25000, premio: 0 },
  { id: 'lluvia', n: 'Lluvia de billetes', txt: 'Ten 100.000 € a la vez', i: 'banco', hecho: () => P.dinero >= 100000, premio: 0 },
  { id: 'pista', n: 'Dueño de la pista', txt: 'Baila 10 veces en NOVA', i: 'baile|amigos', hecho: () => st().bailes >= 10, premio: 200 },
  { id: 'buho', n: 'Búho', txt: 'Sal 5 noches distintas a NOVA', i: 'noche|pin', hecho: () => st().noches >= 5, premio: 200 },
  { id: 'sol', n: 'Hasta que salga el sol', txt: 'Sigue en NOVA a las 05:00', i: 'noche|pin', hecho: () => P.zona === 'disco' && P.hora >= 300 && P.hora < 360, premio: 100 },
  { id: 'lista', n: 'En la lista', txt: 'Entra 3 noches en la zona VIP', i: 'estrella|metas', hecho: () => st().vip >= 3, premio: 300 },
  { id: 'banca', n: 'La banca no siempre gana', txt: 'Gana 1.000 € en el casino', i: 'dado|banco', hecho: () => (P.casino || 0) >= 1000, premio: 0 },
  { id: 'estilo', n: 'Con estilo', txt: 'Llega a 20 de estilo', i: 'gorra', hecho: () => P.estilo >= 20, premio: 200 },
  { id: 'compania', n: 'En buena compañía', txt: 'Juega con un amigo en la misma ciudad', i: 'amigos', hecho: () => st().amigos >= 1, premio: 50 },
  { id: 'pina', n: 'Piña', txt: 'Cumplid 3 objetivos de grupo', i: 'amigos', hecho: () => st().grupo >= 3, premio: 500 },
  { id: 'constante', n: 'Constante', txt: 'Completa los tres retos de una semana', i: 'metas', hecho: () => st().semanas >= 1, premio: 300 },
  { id: 'llegado', n: 'Recién llegado', txt: 'Supera tu primera misión de la historia', i: 'historia', hecho: () => misiones() >= 1, premio: 0 },
  { id: 'veterano', n: 'Veterano', txt: 'Llega al día 30', i: 'pin', hecho: () => P.dia >= 30, premio: 300 },
];
const icoDe = (claves, n) => { const k = String(claves).split('|').find((q) => svg(q)) || String(claves).split('|').pop(); return ico(k, n); };

/* ---------- retos de la semana (7 días de juego) ---------- */
const CATK = Object.keys(CATEGORIAS);
const RETOS = [
  { id: 'v8', txt: 'Vende 8 objetos', k: 'ventas', n: 8, premio: 150 },
  { id: 'g1500', txt: 'Gana 1.500 € de beneficio vendiendo', k: 'ganVentas', n: 1500, premio: 250, din: 1 },
  { id: 'l6', txt: 'Limpia 6 objetos', k: 'limpiezas', n: 6, premio: 100 },
  { id: 'r3', txt: 'Repara 3 objetos rotos', k: 'reparados', n: 3, premio: 150 },
  { id: 'c10', txt: 'Compra 10 cosas en el rastro', k: 'compras', n: 10, premio: 100 },
  { id: 'b4', txt: 'Baila 4 veces en NOVA', k: 'bailes', n: 4, premio: 120 },
  { id: 'n3', txt: 'Sal 3 noches a NOVA', k: 'noches', n: 3, premio: 150 },
  { id: 'f1', txt: 'Destapa una falsificación tasándola en Empeños', k: 'falsos', n: 1, premio: 120 },
  { id: 'p250', txt: 'Vende algo por 250 € o más', k: 'ventas250', n: 1, premio: 150 },
  ...CATK.map((c) => ({ id: 'cat-' + c, txt: `Vende 3 cosas de ${CATEGORIAS[c].n.toLowerCase()}`, k: 'cat:' + c, n: 3, premio: 160 })),
];
const valorDe = (k) => (k.startsWith('cat:') ? st().catV[k.slice(4)] || 0 : st()[k] || 0);
const semana = () => Math.floor((P.dia - 1) / 7);
function azarSemana(s) { let x = (s * 2654435761 + (P.semilla || 7)) >>> 0; return () => { x = (x * 1664525 + 1013904223) >>> 0; return x / 4294967296; }; }
/** Los tres retos de esta semana con su progreso. */
export function retosSemana() {
  const s = semana(); P.semilla = P.semilla || (Math.random() * 1e9 | 0);
  if (!P.retos || P.retos.sem !== s) {
    const r = azarSemana(s), L = [...RETOS].sort(() => r() - .5), elegidos = [];
    for (const q of L) { if (elegidos.length >= 3) break; if (q.id.startsWith('cat-') && elegidos.some((e) => e.startsWith('cat-'))) continue; elegidos.push(q.id); }
    const base = {}; for (const id of elegidos) { const q = RETOS.find((x) => x.id === id); base[id] = valorDe(q.k); }
    const nueva = P.retos && P.retos.sem != null; P.retos = { sem: s, ids: elegidos, base, hechos: {} };
    if (nueva && jugando()) aviso('Retos nuevos de la semana: míralos en el móvil, app <b>Objetivos</b>', 3.5, 'bien');
  }
  const k = 1 + Math.min(s, 10) * .15; // los premios suben un poco con las semanas
  return P.retos.ids.map((id) => { const q = RETOS.find((x) => x.id === id); if (!q) return null; const v = Math.max(0, valorDe(q.k) - (P.retos.base[id] || 0));
    return { ...q, v: Math.min(v, q.n), hecho: !!P.retos.hechos[id], premio: Math.round(q.premio * k / 10) * 10 }; }).filter(Boolean);
}
export const diasParaRetos = () => 7 - ((P.dia - 1) % 7);

/* ---------- objetivos de grupo (con amigos en la misma sala) ---------- */
export const GRUPO = [
  { id: 'bote', n: 'El bote', txt: 'Entre todos, ganad 20.000 € vendiendo', premio: 1000 },
  { id: 'pareja', n: 'Pareja de baile', txt: 'Ganad un reto de baile por parejas: bailad a la vez en la pista y acabad el baile', premio: 300 },
  { id: 'vip', n: 'Reservado', txt: 'Llenad la zona VIP: todos dentro a la vez', premio: 600 },
  { id: 'nova', n: 'Quedada', txt: 'Juntaos todos en NOVA a la vez', premio: 150 },
  { id: 'rastro', n: 'De compras', txt: 'Comprad en el rastro con un amigo al lado', premio: 100 },
  { id: 'caravana', n: 'Caravana', txt: 'Conducid juntos: dos coches cerca durante 30 segundos', premio: 200 },
  { id: 'casino', n: 'Noche de casino', txt: 'Ganad en el Gran Casino con un amigo al lado', premio: 200 },
  { id: 'mision', n: 'Equipo', txt: 'Superad juntos una misión de la historia', premio: 300 },
];
P.grupo = { hechos: {}, base: st().ganVentas, cara: 0, ...(P.grupo || {}) };
const aportes = new Map(); // id del amigo -> { n, g, t }
const red = () => window.pe?.red;
const jugando = () => !!window.pe?.jugando;
const amigos = () => { const r = red(); return r && r.otros ? [...r.otros.values()] : []; };
const miAporte = () => Math.max(0, Math.round(st().ganVentas - P.grupo.base));
const boteTotal = () => { let s = miAporte(); const ahora = Date.now(); for (const a of aportes.values()) if (ahora - a.t < 120000) s += a.g; return s; };
const VIP = { x0: 87.5, x1: 94.5, z0: 290, z1: 296 }; // R.disco.vip de interiores.js
const enVip = (x, z) => x > VIP.x0 && x < VIP.x1 && z > VIP.z0 && z < VIP.z1;
const enNova = (x, z) => Math.abs(x - 100) < 16 && Math.abs(z - 300) < 12;
const enPista = (x, z) => Math.abs(x - 100) < 5.5 && Math.abs(z - 301) < 4.5;
const enCasino = (x, z) => Math.abs(x - 200) < 18 && Math.abs(z - 300) < 14;
const cerca = (a, d) => { const J = window.pe?.J; return J && Math.hypot(a.x - J.x, a.z - J.z) < d; };
/** Estado de los objetivos de grupo, para pintarlo. */
export function grupoEstado() {
  return GRUPO.map((g) => ({ ...g, hecho: !!P.grupo.hechos[g.id], prog: g.id === 'bote' ? `${euros(Math.min(20000, boteTotal()))} de ${euros(20000)}` : g.id === 'caravana' && !P.grupo.hechos.caravana ? `${Math.floor(P.grupo.cara || 0)} de 30 s` : '' }));
}
function cumpleGrupo(id) {
  if (P.grupo.hechos[id]) return; const g = GRUPO.find((q) => q.id === id); P.grupo.hechos[id] = 1; st().grupo++;
  cobrar(g.premio, 'Objetivo de grupo'); sonido('premio'); aviso(`Objetivo de grupo: <b>${g.n}</b> · +${euros(g.premio)}`, 3.5, 'fiesta');
  window.dispatchEvent(new CustomEvent('hito', { detail: `ha cumplido el objetivo de grupo «${g.n}»` }));
}
// mensajes de los amigos: red.js los reenvía como evento 'red' (ver NOTAS.md); viajan como 'mision' con m:'-', que historia.js ignora
addEventListener('red', (e) => { const o = e.detail; if (!o || o.t !== 'mision') return; let d = null; try { d = typeof o.d === 'string' ? JSON.parse(o.d) : o.d; } catch { return; }
  if (!d || d.ev !== 'grupo') return; aportes.set(o.id, { n: o.n, g: Math.max(0, Math.min(1e7, +d.g || 0)), t: Date.now() });
  for (const id of String(d.h || '').split(',')) if (id && GRUPO.some((q) => q.id === id) && !P.grupo.hechos[id] && ['vip', 'nova', 'bote'].includes(id)) cumpleGrupo(id); });

/* ---------- aviso de logro (tarjeta a la derecha) ---------- */
let cola = [], viendo = false;
function tarjeta(L) {
  cola.push(L); if (viendo) return; const sig = () => { const l = cola.shift(); if (!l) { viendo = false; return; } viendo = true;
    const d = document.createElement('div'); d.className = 'logroAviso';
    d.style.cssText = 'position:fixed;right:22px;bottom:172px;z-index:31;display:flex;gap:12px;align-items:center;min-width:270px;max-width:340px;padding:12px 16px;border-radius:14px;background:var(--fondo,rgba(14,12,24,.82));border:1px solid var(--oro,#ffd23a);box-shadow:0 0 26px rgba(255,210,58,.28);color:#fff;font-family:inherit;opacity:0;transform:translateX(30px);transition:opacity .3s,transform .3s;pointer-events:none';
    d.innerHTML = `<span style="color:var(--oro,#ffd23a);flex:none">${icoDe(l.i, l.n)}</span><span style="display:flex;flex-direction:column;line-height:1.25"><small style="letter-spacing:.14em;font-size:11px;color:var(--oro,#ffd23a);font-weight:700">LOGRO CONSEGUIDO</small><b style="font-size:17px">${l.n}</b><small style="opacity:.75">${l.txt}${l.premio ? ` · +${euros(l.premio)}` : ''}</small></span>`;
    document.body.append(d); requestAnimationFrame(() => { d.style.opacity = 1; d.style.transform = 'none'; });
    setTimeout(() => { d.style.opacity = 0; d.style.transform = 'translateX(30px)'; setTimeout(() => { d.remove(); sig(); }, 350); }, 3600); };
  sig();
}

/* ---------- lo que pasa en la partida ---------- */
addEventListener('meta', (e) => { const s = st();
  if (e.detail === 'comprar') { s.compras++; if (amigos().some((a) => cerca(a, 14)) && P.zona === 'calle') cumpleGrupo('rastro'); }
  if (e.detail === 'limpiar') s.limpiezas++;
  if (e.detail === 'vender') s.ventas++;
  if (e.detail === 'bailar') { s.bailes++; if (amigos().some((a) => (a.obj?.b || 0) > .4 && enPista(a.x, a.z))) cumpleGrupo('pareja'); }
  if (e.detail === 'vip') s.vip++;
  if (e.detail === 'casino') { s.casino++; if (P.zona === 'casino' && amigos().some((a) => enCasino(a.x, a.z))) cumpleGrupo('casino'); }
  revisar(); });
addEventListener('venta', (e) => { const { o, v, gan } = e.detail || {}; if (!o) return; const s = st(), c = porId[o.id]?.cat;
  s.ganVentas += Math.max(0, gan || 0); s.mejorVenta = Math.max(s.mejorVenta, v || 0); s.mejorGanancia = Math.max(s.mejorGanancia, gan || 0);
  if (v >= 250) s.ventas250++; if (o.vr === 2 && !o.falso) s.coleccion++; if (o.falso && gan < 0) s.timos++;
  if (c) { s.cats[c] = 1; s.catV[c] = (s.catV[c] || 0) + 1; } revisar(); });

let rotos = new Map(), misionesAntes = null, envioT = 0, revisarT = 0;
function revisar() {
  if (!jugando()) return;
  for (const L of LOGROS) if (!P.logros[L.id] && L.hecho()) { P.logros[L.id] = P.dia; if (L.premio) cobrar(L.premio, 'Logro'); tarjeta(L); sonido('meta');
    if (L.premio >= 300) window.dispatchEvent(new CustomEvent('hito', { detail: `ha conseguido el logro «${L.n}»` })); }
  const R = retosSemana(); for (const r of R) if (!r.hecho && r.v >= r.n) { P.retos.hechos[r.id] = 1; cobrar(r.premio, 'Reto semanal'); sonido('premio'); aviso(`Reto de la semana cumplido: <b>${r.txt}</b> · +${euros(r.premio)}`, 3.5, 'bien');
    if (R.every((q) => P.retos.hechos[q.id])) st().semanas++; }
}
P.logros = P.logros || {};
// cada segundo: lo que no avisa con eventos (reparar, tasar falsos, noches, amigos, grupo)
setInterval(() => {
  if (!jugando()) return; const s = st(), J = window.pe?.J;
  for (const o of P.inv) { const antes = rotos.get(o.uid); if (antes && !o.roto) { s.reparados++; window.dispatchEvent(new CustomEvent('meta', { detail: 'reparar' })); } rotos.set(o.uid, o.roto);
    if (o.tasado && o.falso && !o.pillado) { o.pillado = 1; s.falsos++; } }
  if (rotos.size > 60) rotos = new Map(P.inv.map((o) => [o.uid, o.roto]));
  const noche = P.hora < 360 ? P.dia - 1 : P.dia; if (P.zona === 'disco' && s.ultNoche !== noche) { s.ultNoche = noche; s.noches++; }
  // red vacía: sin salas, los objetivos de grupo esperan
  const A = amigos(); if (A.length) { s.amigos = Math.max(s.amigos, A.length);
    if (J) { const yoVip = P.zona === 'disco' && enVip(J.x, J.z), yoNova = P.zona === 'disco';
      if (yoVip && A.every((a) => enVip(a.x, a.z))) cumpleGrupo('vip');
      if (yoNova && A.every((a) => enNova(a.x, a.z))) cumpleGrupo('nova');
      if (J.coche && A.some((a) => a.coche && Math.hypot(a.cx - J.coche.x, a.cz - J.coche.z) < 25)) { P.grupo.cara = (P.grupo.cara || 0) + 1; if (P.grupo.cara >= 30) cumpleGrupo('caravana'); } }
    const m = misiones(); if (misionesAntes != null && m > misionesAntes && A.some((a) => cerca(a, 80))) cumpleGrupo('mision'); misionesAntes = m;
    if (boteTotal() >= 20000) cumpleGrupo('bote');
    if (--envioT <= 0) { envioT = 8; red()?.mision?.({ ev: 'grupo', m: '-', g: miAporte(), h: Object.keys(P.grupo.hechos).join(',') }); } }
  else misionesAntes = misiones();
  // sin blanca y sin nada que vender: una chapuza para la vecina, una vez al día, para no quedarse atascado
  if (P.dinero < 15 && !P.inv.length && P.chapuza !== P.dia && P.hora >= 540 && P.hora < 1200) { P.chapuza = P.dia; cobrar(40, 'Chapuza para la vecina'); aviso('Tu vecina te paga <b>40 €</b> por subirle la compra. Ve al rastro a por algo barato.', 4.5, 'bien'); }
  if (++revisarT >= 2) { revisarT = 0; revisar(); }
}, 1000);

/* ---------- para la app Objetivos del móvil ---------- */
const barra = (v, n) => `<span style="display:block;height:5px;border-radius:3px;background:rgba(255,255,255,.12);margin-top:5px;overflow:hidden"><i style="display:block;height:100%;width:${Math.min(100, v / n * 100)}%;background:var(--oro,#ffd23a)"></i></span>`;
const titulo = (t, sub = '') => `<h3 style="margin:16px 0 8px;font-size:15px;letter-spacing:.08em;text-transform:uppercase;opacity:.8">${t}${sub ? ` <small style="text-transform:none;letter-spacing:0;opacity:.7">· ${sub}</small>` : ''}</h3>`;
const fila = (ic, txt, extra, hecho) => `<div style="display:flex;gap:10px;align-items:center;padding:8px 10px;margin:4px 0;border-radius:10px;background:rgba(255,255,255,${hecho ? '.04' : '.08'});opacity:${hecho ? .6 : 1}"><span style="flex:none">${ic}</span><span style="flex:1;line-height:1.25">${txt}${extra}</span>${hecho ? '<b style="color:var(--oro,#ffd23a)">★</b>' : ''}</div>`;
/** Retos de la semana, objetivos de grupo y logros, en HTML (sin emojis). */
export function panelExtra() {
  const R = retosSemana(), G = grupoEstado(), conAmigos = amigos().length > 0, nL = LOGROS.filter((l) => P.logros[l.id]).length;
  let h = titulo('Retos de la semana', `quedan ${diasParaRetos()} ${diasParaRetos() === 1 ? 'día' : 'días'}`);
  h += R.map((r) => fila(icoDe('metas', r.txt), `<b>${r.txt}</b><small style="display:block;opacity:.7">${r.din ? euros(r.v) : r.v} de ${r.din ? euros(r.n) : r.n} · premio ${euros(r.premio)}</small>`, r.hecho ? '' : barra(r.v, r.n), r.hecho)).join('');
  h += titulo('Con amigos', conAmigos ? `${amigos().length} en la ciudad` : 'invita a alguien desde la app Amigos');
  h += G.map((g) => fila(icoDe('amigos', g.n), `<b>${g.n}</b><small style="display:block;opacity:.75">${g.txt}${g.prog ? ` · ${g.prog}` : ''} · premio ${euros(g.premio)}</small>`, '', g.hecho)).join('');
  h += titulo('Logros', `${nL} de ${LOGROS.length}`);
  h += `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px">${LOGROS.map((l) => { const ok = P.logros[l.id];
    return `<div title="${l.txt}" style="display:flex;gap:8px;align-items:center;padding:7px 9px;border-radius:10px;background:rgba(255,255,255,${ok ? '.1' : '.04'});${ok ? 'box-shadow:inset 0 0 0 1px var(--oro,#ffd23a);' : 'filter:grayscale(1);opacity:.55;'}"><span style="flex:none;transform:scale(.8)">${icoDe(l.i, l.n)}</span><span style="line-height:1.15"><b style="font-size:13px">${l.n}</b><small style="display:block;font-size:11px;opacity:.75">${l.txt}</small></span></div>`; }).join('')}</div>`;
  return h;
}
/** Resumen corto: nivel, logros, retos. */
export const resumen = () => ({ nivel: NIVELES.reduce((k, [m], i) => (P.fama >= m ? i : k), 0), logros: Object.keys(P.logros).length, total: LOGROS.length, retos: retosSemana(), grupo: grupoEstado() });
