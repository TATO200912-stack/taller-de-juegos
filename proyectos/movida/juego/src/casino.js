// El Gran Casino: tragaperras, ruleta, blackjack y póker entre amigos. Todo con el dinero de la partida (nada de dinero real); la banca gana un poco a la larga.
import { euros, azar } from './base.js';
import { P, aviso, pagar, cobrar } from './estado.js';
import { abrir, UI } from './ui.js';
import { sonido } from './audio.js';
import { retrato } from './iconos.js';
import * as THREE from 'three';
import { crearPersona, aspecto } from './gente.js';

const apunta = (v) => { P.casino += v; window.dispatchEvent(new CustomEvent('meta', { detail: 'casino' })); if (v >= 500) window.dispatchEvent(new CustomEvent('hito', { detail: `ha ganado ${euros(v)} en el casino` })); };
const FICHAS = [[5, '#c0392b'], [25, '#2a8a4a'], [100, '#1a1a1a'], [500, '#8a3ab0']];
const fichas = (ap) => `<div class="apuestas">${FICHAS.map(([v, c]) => `<button data-ap="${v}" class="${ap === v ? 'on' : ''}" style="--c:${c}">${v}</button>`).join('')}</div>`;

/* ---------- tragaperras ---------- */
const SIMB = [['J', 30, 3], ['Q', 25, 4], ['K', 16, 8], ['A', 12, 15], ['€', 6, 40], ['7', 3, 120]]; // [símbolo, peso, premio x apuesta con tres iguales]
const tira = () => { let r = Math.random() * SIMB.reduce((s, x) => s + x[1], 0); for (const s of SIMB) if ((r -= s[1]) < 0) return s; return SIMB[0]; };
export function tragaperras() {
  let ap = 5, girando = false, res = '', ult = ['J', '7', '€'];
  const pinta = () => { const p = abrir('tragas', `<h2>Tragaperras</h2><p class="sub">Tres iguales: premio gordo. Dos cerezas: recuperas el doble.</p>
    <div class="rodillos">${ult.map((s) => `<div>${s}</div>`).join('')}</div><div class="resultado">${res}</div>${fichas(ap)}
    <div class="bts"><button data-a="tirar">Tirar · ${euros(ap)}</button></div><p class="sub" style="text-align:center;margin-top:10px">Balance en el casino: <b>${euros(P.casino)}</b></p>`, 'tiendaP');
    p.querySelectorAll('[data-ap]').forEach((b) => { b.onclick = () => { if (!girando) { ap = +b.dataset.ap; pinta(); } }; });
    p.querySelector('[data-a="tirar"]').onclick = () => { if (girando || !pagar(ap, 'Tragaperras')) return; girando = true; P.casino -= ap; res = '';
      const fin = [tira(), tira(), tira()], R = [...p.querySelectorAll('.rodillos div')]; R.forEach((d) => d.classList.add('gira')); sonido('giro');
      const iv = setInterval(() => R.forEach((d) => { if (d.classList.contains('gira')) d.textContent = azar(SIMB)[0]; }), 70);
      R.forEach((d, i) => setTimeout(() => { d.classList.remove('gira'); d.textContent = fin[i][0]; sonido('tic'); if (i === 2) { clearInterval(iv); acaba(); } }, 700 + i * 450));
      const acaba = () => { girando = false; ult = fin.map((s) => s[0]); let gana = 0;
        if (fin[0] === fin[1] && fin[1] === fin[2]) gana = ap * fin[0][2]; else if (fin.filter((s) => s[0] === 'J').length === 2) gana = ap * 2;
        if (gana) { cobrar(gana, 'Tragaperras'); apunta(gana); res = `<b class="bien">¡Premio! ${euros(gana)}</b>`; sonido(gana >= ap * 15 ? 'gordo' : 'premio'); } else { apunta(0); res = '<span style="opacity:.6">Nada esta vez</span>'; }
        if (UI.abierto === 'tragas') pinta(); }; };
  };
  pinta();
}

/* ---------- ruleta ---------- */
const ROJOS = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];
export function ruleta(rueda) {
  let ap = 25, a = 'rojo', girando = false, res = '';
  const OPC = [['rojo', 'Rojo', 2, '#b81a1a'], ['negro', 'Negro', 2, '#111'], ['par', 'Par', 2, '#1a5a3a'], ['impar', 'Impar', 2, '#1a5a3a'], ['bajo', '1-18', 2, '#1a5a3a'], ['alto', '19-36', 2, '#1a5a3a'], ['doc1', '1-12', 3, '#2a4a6a'], ['n7', 'Número 7', 36, '#8a6a1a']];
  const gana = (k, n) => n !== 0 && ({ rojo: ROJOS.includes(n), negro: !ROJOS.includes(n), par: n % 2 === 0, impar: n % 2 === 1, bajo: n <= 18, alto: n >= 19, doc1: n <= 12, n7: n === 7 })[k];
  const pinta = () => { const p = abrir('ruleta', `<h2>Ruleta</h2><p class="sub">Elige dónde apostar y cuánto. El 0 es para la banca.</p>
    <div class="casillas">${OPC.map(([k, n, x, c]) => `<button data-k="${k}" class="${a === k ? 'on' : ''}" style="background:${c}">${n}<br><small>paga x${x}</small></button>`).join('')}</div>${fichas(ap)}<div class="resultado">${res}</div>
    <div class="bts"><button data-a="girar">${girando ? 'Girando...' : 'Girar · ' + euros(ap)}</button></div>`, 'tiendaP');
    p.querySelectorAll('[data-k]').forEach((b) => { b.onclick = () => { if (!girando) { a = b.dataset.k; pinta(); } }; });
    p.querySelectorAll('[data-ap]').forEach((b) => { b.onclick = () => { if (!girando) { ap = +b.dataset.ap; pinta(); } }; });
    p.querySelector('[data-a="girar"]').onclick = () => { if (girando || !pagar(ap, 'Ruleta')) return; girando = true; P.casino -= ap; res = ''; pinta(); sonido('giro');
      const n = Math.random() * 37 | 0, t0 = performance.now(), r0 = rueda.rotation.y, vuelta = r0 + Math.PI * 8 + Math.random() * 3;
      const anim = () => { const f = Math.min(1, (performance.now() - t0) / 3000); rueda.rotation.y = r0 + (vuelta - r0) * (1 - (1 - f) ** 3); if (f < 1) return requestAnimationFrame(anim);
        girando = false; const col = n === 0 ? 'verde' : ROJOS.includes(n) ? 'rojo' : 'negro', x = OPC.find((o) => o[0] === a)[2];
        if (gana(a, n)) { const g = ap * x; cobrar(g, 'Ruleta'); apunta(g); res = `Sale el <b>${n}</b> ${col} · <b class="bien">ganas ${euros(g)}</b>`; sonido(x > 10 ? 'gordo' : 'premio'); } else { apunta(0); res = `Sale el <b>${n}</b> ${col} · pierdes`; }
        if (UI.abierto === 'ruleta') pinta(); };
      anim(); };
  };
  pinta();
}

/* ---------- blackjack ---------- */
const PALOS = ['♠', '♥', '♦', '♣'], VAL = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const suma = (M) => { let s = 0, ases = 0; for (const c of M) { const v = c.v === 'A' ? 11 : ['J', 'Q', 'K'].includes(c.v) ? 10 : +c.v; s += v; if (c.v === 'A') ases++; } while (s > 21 && ases--) s -= 10; return s; };
export function blackjack() {
  let ap = 25, fase = 'apuesta', baraja = [], J = [], B = [], res = '';
  const saca = () => { if (baraja.length < 15) { baraja = []; for (let k = 0; k < 4; k++) for (const p of PALOS) for (const v of VAL) baraja.push({ p, v }); baraja.sort(() => Math.random() - .5); } return baraja.pop(); };
  const carta = (c, oculta) => oculta ? '<div class="carta oculta"></div>' : `<div class="carta ${c.p === '♥' || c.p === '♦' ? 'r' : ''}">${c.v}${c.p}</div>`;
  const fin = (txt, pago) => { fase = 'fin'; if (pago) cobrar(pago, 'Blackjack'); apunta(pago); res = txt; sonido(pago > ap ? 'premio' : pago ? 'tic' : 'mal'); };
  const banca = () => { while (suma(B) < 17) B.push(saca()); const j = suma(J), b = suma(B);
    if (b > 21 || j > b) fin(`<b class="bien">¡Ganas ${euros(ap * 2)}!</b>`, ap * 2); else if (j === b) fin('Empate: recuperas tu apuesta', ap); else fin('<b class="mal">Gana la banca</b>', 0); };
  const pinta = () => { const p = abrir('bj', `<h2>Blackjack</h2><p class="sub">Acércate a 21 sin pasarte. La banca se planta en 17.</p>
    <div class="mano">Banca ${fase === 'juega' ? '' : B.length ? '· ' + suma(B) : ''}</div><div class="cartas">${B.map((c, i) => carta(c, fase === 'juega' && i === 1)).join('')}</div>
    <div class="mano">Tú ${J.length ? '· ' + suma(J) : ''}</div><div class="cartas">${J.map((c) => carta(c)).join('')}</div><div class="resultado">${res}</div>
    ${fase === 'juega' ? '<div class="bts"><button data-a="pide">Pedir carta</button><button class="sec" data-a="planta">Plantarse</button></div>' : `${fichas(ap)}<div class="bts"><button data-a="reparte">Repartir · ${euros(ap)}</button></div>`}`, 'tiendaP');
    p.querySelectorAll('[data-ap]').forEach((b) => { b.onclick = () => { ap = +b.dataset.ap; pinta(); }; });
    p.querySelector('[data-a="reparte"]')?.addEventListener('click', () => { if (!pagar(ap, 'Blackjack')) return; P.casino -= ap; J = [saca(), saca()]; B = [saca(), saca()]; res = ''; fase = 'juega'; sonido('tic');
      if (suma(J) === 21) { fin(`<b class="bien">¡Blackjack! ${euros(ap * 2.5)}</b>`, ap * 2.5); } pinta(); });
    p.querySelector('[data-a="pide"]')?.addEventListener('click', () => { J.push(saca()); sonido('tic'); if (suma(J) > 21) fin('<b class="mal">Te has pasado</b>', 0); else if (suma(J) === 21) banca(); pinta(); });
    p.querySelector('[data-a="planta"]')?.addEventListener('click', () => { banca(); pinta(); });
  };
  pinta();
}

/* =====================================================================================================
   PÓKER TEXAS HOLD'EM entre amigos (y rivales de la máquina si faltan).
   Quien abre la mesa hace de servidor (anfitrión): baraja, reparte cada mano en privado, valida las
   acciones y paga los botes. Los demás solo reciben el estado público y sus dos cartas.
   ===================================================================================================== */
const PALO = ['♠', '♥', '♦', '♣'], RANGO = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
export const cartaTxt = (c) => RANGO[c % 13] + PALO[c / 13 | 0];
export const JUGADAS = ['Carta alta', 'Pareja', 'Doble pareja', 'Trío', 'Escalera', 'Color', 'Full', 'Póker', 'Escalera de color'];
const B5 = 13 ** 5;

/** Valor de la mejor jugada de 5 cartas entre 5, 6 o 7 cartas (número mayor = mejor). Cartas: 0-51, rango c % 13, palo c / 13. */
export function valor7(c) {
  const cnt = new Array(13).fill(0), palos = [0, 0, 0, 0], porPalo = [0, 0, 0, 0]; let bits = 0;
  for (const x of c) { const r = x % 13, s = x / 13 | 0; cnt[r]++; palos[s]++; porPalo[s] |= 1 << r; bits |= 1 << r; }
  const esc = (m) => { for (let r = 12; r >= 4; r--) { const k = 0x1f << (r - 4); if ((m & k) === k) return r; } return (m & 0x100f) === 0x100f ? 3 : -1; };
  const pon = (cat, ...k) => { let v = cat; for (let i = 0; i < 5; i++) v = v * 13 + (k[i] ?? 0); return v; };
  const altas = (n, ...menos) => { const k = []; for (let r = 12; r >= 0 && k.length < n; r--) if (cnt[r] && !menos.includes(r)) k.push(r); return k; };
  let ps = -1; for (let s = 0; s < 4; s++) if (palos[s] >= 5) ps = s;
  if (ps >= 0) { const e = esc(porPalo[ps]); if (e >= 0) return pon(8, e); }
  const cuatro = [], tres = [], dos = [];
  for (let r = 12; r >= 0; r--) { if (cnt[r] === 4) cuatro.push(r); else if (cnt[r] === 3) tres.push(r); else if (cnt[r] === 2) dos.push(r); }
  if (cuatro.length) return pon(7, cuatro[0], ...altas(1, cuatro[0]));
  if (tres.length && (tres.length > 1 || dos.length)) return pon(6, tres[0], Math.max(tres[1] ?? -1, dos[0] ?? -1));
  if (ps >= 0) { const k = []; for (let r = 12; r >= 0 && k.length < 5; r--) if (porPalo[ps] >> r & 1) k.push(r); return pon(5, ...k); }
  const e = esc(bits); if (e >= 0) return pon(4, e);
  if (tres.length) return pon(3, tres[0], ...altas(2, tres[0]));
  if (dos.length >= 2) return pon(2, dos[0], dos[1], ...altas(1, dos[0], dos[1]));
  if (dos.length) return pon(1, dos[0], ...altas(3, dos[0]));
  return pon(0, ...altas(5));
}
export const nombreJugada = (v) => { const cat = Math.floor(v / B5); if (cat === 8 && Math.floor(v / 13 ** 4) % 13 === 12) return 'Escalera real'; return JUGADAS[cat]; };

/** Probabilidad de ganar (0-1) con estas dos cartas contra n rivales, por simulación. */
export function equidad(mias, mesa, n, muestras = 60, rnd = Math.random) {
  if (n <= 0) return 1;
  const usadas = new Set([...mias, ...mesa]), resto = []; for (let i = 0; i < 52; i++) if (!usadas.has(i)) resto.push(i);
  let gana = 0;
  for (let m = 0; m < muestras; m++) {
    const L = resto.slice(), saca = () => { const k = rnd() * L.length | 0, c = L[k]; L[k] = L[L.length - 1]; L.pop(); return c; };
    const tablero = mesa.slice(); while (tablero.length < 5) tablero.push(saca());
    const yo = valor7([...mias, ...tablero]); let mejor = 0, empates = 0, pierdo = false;
    for (let r = 0; r < n; r++) { const v = valor7([saca(), saca(), ...tablero]); if (v > yo) { pierdo = true; break; } if (v === yo) empates++; mejor = Math.max(mejor, v); }
    if (!pierdo) gana += 1 / (1 + empates);
  }
  return gana / muestras;
}

const NOMBRES_BOT = ['Rosa', 'Tomás', 'Merche', 'Julián', 'Encarna', 'Ramiro', 'Pili', 'Fermín', 'Conchi', 'Benito', 'Loli', 'Anselmo'];

/** El motor de una mesa (solo lo ejecuta el anfitrión). */
export function crearMesaPoker({ ciegas = [10, 20], plazas = 6, rake = .025, rakeTope = 1, rnd = Math.random, alCambio = () => {}, alCartas = () => {}, alSale = () => {} } = {}) {
  const [sb, bb] = ciegas;
  const M = { asientos: Array(plazas).fill(null), boton: -1, fase: 'espera', mesa: [], baraja: [], turno: -1, apuestaMax: 0, minSubida: bb, nivelCompleto: 0, mano: 0, ciegas, resultado: null, rakeTotal: 0, auto: false, sbI: -1, bbI: -1 };
  const ocupados = () => M.asientos.map((a, i) => (a ? i : -1)).filter((i) => i >= 0);
  const sig = (i, ok = (a) => !!a) => { for (let k = 1; k <= plazas; k++) { const j = (i + k + plazas * 2) % plazas; if (ok(M.asientos[j])) return j; } return -1; };
  const enJuego = (a) => a && a.enMano && !a.fuera;
  const activo = (a) => enJuego(a) && !a.allin;
  const vivos = () => M.asientos.filter(enJuego);
  const bote = () => M.asientos.reduce((s, a) => s + (a ? a.total : 0), 0);
  const pendiente = (i) => { const a = M.asientos[i]; if (!activo(a)) return false; const otros = M.asientos.filter((b, j) => j !== i && activo(b)).length; if (otros === 0 && a.apuesta >= M.apuestaMax) return false; return !a.actuado || a.apuesta < M.apuestaMax; };
  const buscar = (desde) => { for (let k = 1; k <= plazas; k++) { const j = (desde + k) % plazas; if (pendiente(j)) return j; } return -1; };
  const pone = (i, x) => { const a = M.asientos[i]; x = Math.max(0, Math.min(x, a.fichas)); a.fichas -= x; a.apuesta += x; a.total += x; if (a.fichas === 0) a.allin = true; return x; };
  const puedeSubir = (i) => { const a = M.asientos[i]; if (!activo(a)) return false; if (a.fichas <= M.apuestaMax - a.apuesta) return false; if (!M.asientos.some((b, j) => j !== i && activo(b))) return false; return !a.actuado || a.nivel < M.nivelCompleto; };
  const baraja = () => { const L = Array.from({ length: 52 }, (_, i) => i); for (let i = 51; i > 0; i--) { const j = rnd() * (i + 1) | 0; [L[i], L[j]] = [L[j], L[i]]; } return L; };

  function sentar(id, n, fichas, bot = false, estilo = .5) {
    if (M.asientos.some((a) => a && a.id === id)) return -1;
    let i = M.asientos.findIndex((a) => !a); if (i < 0) return -1;
    M.asientos[i] = { id, n, bot, estilo, fichas: Math.floor(fichas), cartas: [], apuesta: 0, total: 0, fuera: true, allin: false, actuado: false, nivel: 0, ultima: '', sale: false, enMano: false, mostrar: false };
    alCambio(); return i;
  }
  /** Se levanta: si está jugando la mano, se retira y sale al acabar. Devuelve las fichas que se lleva (o null si sale luego). */
  function levantar(id) {
    const i = M.asientos.findIndex((a) => a && a.id === id); if (i < 0) return 0; const a = M.asientos[i];
    if (enJuego(a) && M.fase !== 'fin' && M.fase !== 'espera') { a.sale = true; if (M.turno === i) accion(id, 'retirarse'); else { a.fuera = true; a.ultima = 'Se levanta'; if (vivos().length === 1) terminar(); else if (M.turno >= 0 && !pendiente(M.turno)) avanzar(M.turno); } alCambio(); return null; }
    M.asientos[i] = null; alCambio(); return a.fichas;
  }
  function empezar() {
    for (let i = 0; i < plazas; i++) { const a = M.asientos[i]; if (a && (a.sale || a.fichas <= 0)) { M.asientos[i] = null; alSale(a); } }
    const act = ocupados(); if (act.length < 2) { M.fase = 'espera'; M.turno = -1; alCambio(); return false; }
    M.mano++; M.baraja = baraja(); M.mesa = []; M.resultado = null; M.auto = false;
    for (const i of act) Object.assign(M.asientos[i], { cartas: [], apuesta: 0, total: 0, fuera: false, allin: false, actuado: false, nivel: 0, ultima: '', enMano: true, mostrar: false });
    M.boton = sig(M.boton < 0 ? Math.floor(rnd() * plazas) - 1 : M.boton);
    const s = act.length === 2 ? M.boton : sig(M.boton), b = sig(s); M.sbI = s; M.bbI = b;
    pone(s, sb); M.asientos[s].ultima = 'Ciega pequeña'; pone(b, bb); M.asientos[b].ultima = 'Ciega grande';
    M.apuestaMax = bb; M.minSubida = bb; M.nivelCompleto = bb;
    for (let r = 0; r < 2; r++) { let i = M.boton; for (let k = 0; k < act.length; k++) { i = sig(i); M.asientos[i].cartas.push(M.baraja.pop()); } }
    M.fase = 'preflop';
    for (const i of act) alCartas(M.asientos[i]);
    M.turno = buscar(b); if (M.turno < 0) cerrarRonda(); else alCambio();
    return true;
  }
  function accion(id, tipo, v = 0) {
    if (!['preflop', 'flop', 'turn', 'river'].includes(M.fase) || M.turno < 0) return 'Ahora no se puede';
    const i = M.turno, a = M.asientos[i]; if (!a || a.id !== id) return 'No es tu turno';
    const falta = M.apuestaMax - a.apuesta;
    if (tipo === 'todo') { v = a.apuesta + a.fichas; tipo = v > M.apuestaMax && puedeSubir(i) ? 'subir' : falta > 0 ? 'igualar' : 'pasar'; }
    if (tipo === 'retirarse') { a.fuera = true; a.ultima = a.sale ? 'Se levanta' : 'Se retira'; }
    else if (tipo === 'pasar') { if (falta > 0) return 'No puedes pasar: hay una apuesta'; a.ultima = 'Pasa'; }
    else if (tipo === 'igualar') { if (falta <= 0) return 'No hay nada que igualar'; pone(i, falta); a.ultima = a.allin ? 'Va con todo' : 'Iguala'; }
    else if (tipo === 'subir') {
      if (!puedeSubir(i)) return 'No puedes subir'; v = Math.floor(+v || 0); const tope = a.apuesta + a.fichas; if (v > tope) v = tope;
      if (v <= M.apuestaMax) return 'Tienes que subir por encima de la apuesta';
      const inc = v - M.apuestaMax; if (inc < M.minSubida && v < tope) return `La subida mínima es hasta ${M.apuestaMax + M.minSubida}`;
      const antes = M.apuestaMax; pone(i, v - a.apuesta); if (inc >= M.minSubida) { M.minSubida = inc; M.nivelCompleto = v; } M.apuestaMax = v;
      a.ultima = a.allin ? 'Va con todo' : antes === 0 ? `Apuesta ${v}` : `Sube a ${v}`;
    } else return 'Acción desconocida';
    a.actuado = true; a.nivel = M.nivelCompleto;
    avanzar(i); return true;
  }
  function avanzar(desde) {
    if (vivos().length <= 1) return terminar();
    const j = buscar(desde); if (j >= 0) { M.turno = j; alCambio(); return; }
    cerrarRonda();
  }
  function cerrarRonda() {
    for (const a of M.asientos) if (a) { a.apuesta = 0; a.actuado = false; a.nivel = 0; }
    if (vivos().length <= 1) return terminar();
    if (M.fase === 'river') return terminar();
    M.baraja.pop(); // carta quemada
    if (M.fase === 'preflop') { M.mesa.push(M.baraja.pop(), M.baraja.pop(), M.baraja.pop()); M.fase = 'flop'; }
    else { M.mesa.push(M.baraja.pop()); M.fase = M.fase === 'flop' ? 'turn' : 'river'; }
    M.apuestaMax = 0; M.minSubida = bb; M.nivelCompleto = 0;
    for (const a of M.asientos) if (enJuego(a) && !a.allin) a.ultima = '';
    M.turno = buscar(M.boton);
    if (M.turno < 0) { M.auto = true; alCambio(); return; } // todos con todo: se descubre la mesa poco a poco
    M.auto = false; alCambio();
  }
  /** Sigue descubriendo cartas cuando ya nadie puede apostar. */
  function seguir() { if (M.auto) { M.auto = false; cerrarRonda(); } }
  function terminar() {
    M.turno = -1; M.auto = false;
    const V = M.asientos.map((a, i) => ({ a, i })).filter(({ a }) => enJuego(a)), C = M.asientos.filter((a) => a && a.enMano && a.total > 0);
    const showdown = V.length > 1; if (showdown) while (M.mesa.length < 5) { M.baraja.pop(); M.mesa.push(M.baraja.pop()); }
    const val = new Map(); if (showdown) for (const { a } of V) { a.valor = valor7([...a.cartas, ...M.mesa]); val.set(a, a.valor); a.mostrar = true; }
    const niveles = [...new Set(C.map((a) => a.total))].sort((x, y) => x - y), botes = []; let prev = 0;
    for (const lv of niveles) { let monto = 0, n = 0; for (const a of C) { const d = Math.min(a.total, lv) - Math.min(a.total, prev); monto += d; if (d > 0) n++; }
      const eleg = V.filter(({ a }) => a.total >= lv).map(({ i }) => i);
      if (monto > 0) { const ult = botes[botes.length - 1]; if (!eleg.length) { if (ult) ult.monto += monto; else botes.push({ monto, eleg: V.map(({ i }) => i), n }); } else if (ult && ult.eleg.join() === eleg.join()) { ult.monto += monto; ult.n = Math.max(ult.n, n); } else botes.push({ monto, eleg, n }); }
      prev = lv; }
    let rakeMano = 0;
    if (rake > 0 && M.mesa.length >= 3 && botes.length && showdown) { rakeMano = Math.min(Math.floor(botes[0].monto * rake), rakeTope * bb); botes[0].monto -= rakeMano; M.rakeTotal += rakeMano; }
    const res = [];
    for (const b of botes) {
      let g = b.eleg; if (showdown && g.length > 1) { const mx = Math.max(...g.map((i) => M.asientos[i].valor)); g = g.filter((i) => M.asientos[i].valor === mx); }
      const parte = Math.floor(b.monto / g.length); let resto = b.monto - parte * g.length;
      for (const i of g) M.asientos[i].fichas += parte;
      for (let k = 1; k <= plazas && resto > 0; k++) { const j = (M.boton + k) % plazas; if (g.includes(j)) { M.asientos[j].fichas++; resto--; } }
      res.push({ monto: b.monto, ganan: g.map((i) => M.asientos[i].id), nombres: g.map((i) => M.asientos[i].n), jugada: showdown && b.eleg.length > 1 ? nombreJugada(M.asientos[g[0]].valor) : '', devuelto: b.eleg.length === 1 && b.n <= 1 });
    }
    for (const a of M.asientos) if (a) { a.apuesta = 0; a.ultima = a.enMano && !a.fuera ? (showdown ? nombreJugada(a.valor) : 'Gana') : a.ultima; }
    M.resultado = { botes: res, rake: rakeMano, showdown }; M.fase = 'fin';
    alCambio();
  }
  /** Lo que ve todo el mundo (sin cartas ajenas, salvo las que se enseñan al final). */
  function publico() {
    const t = M.turno, a = t >= 0 ? M.asientos[t] : null;
    return { mano: M.mano, fase: M.fase, boton: M.boton, sb: M.sbI, bb: M.bbI, turno: t, mesa: M.mesa.slice(), ciegas: M.ciegas, bote: bote(), auto: M.auto,
      ap: M.asientos.map((s) => s && { id: s.id, n: s.n, bot: s.bot, f: s.fichas, ap: s.apuesta, tot: s.total, fu: s.fuera, all: s.allin, u: s.ultima, en: s.enMano, c: s.mostrar ? s.cartas.slice() : s.enMano && !s.fuera ? 2 : 0 }),
      op: a ? { falta: Math.min(a.fichas, M.apuestaMax - a.apuesta), sube: puedeSubir(t), min: Math.min(a.apuesta + a.fichas, M.apuestaMax + M.minSubida), max: a.apuesta + a.fichas, apMax: M.apuestaMax } : null,
      res: M.resultado };
  }
  /** Decisión de un jugador de la máquina. */
  function decideBot(i, muestras = 50) {
    const a = M.asientos[i], falta = M.apuestaMax - a.apuesta, pot = bote(), rivales = vivos().length - 1, r = rnd(), ag = a.estilo;
    const eq = equidad(a.cartas, M.mesa, rivales, muestras, rnd), odds = falta / Math.max(1, pot + falta), sube = puedeSubir(i);
    const subirA = (k) => Math.max(M.apuestaMax + M.minSubida, Math.round((M.apuestaMax + pot * k) / 5) * 5);
    const fuerte = .62 + .18 / Math.max(1, rivales) - ag * .08;
    if (sube && eq > fuerte + .12 && r < .85) return ['subir', subirA(.6 + rnd() * .6)];
    if (sube && eq > fuerte && r < .35 + ag * .4) return ['subir', subirA(.45 + rnd() * .3)];
    if (falta === 0) return sube && r < .06 * ag && M.fase !== 'preflop' ? ['subir', subirA(.5)] : ['pasar'];
    const justa = 1 / (rivales + 1), real = eq * (M.fase === 'preflop' ? .9 : .82); // los que siguen en la mano suelen llevar algo
    if (real >= odds + .03 - ag * .03 && eq >= justa * (1.05 - ag * .2) || (falta <= bb && M.fase === 'preflop' && eq > justa * .95)) return ['igualar'];
    return ['retirarse'];
  }
  return { M, sentar, levantar, empezar, accion, seguir, publico, decideBot, puedeSubir, ocupados, privado: (id) => { const s = M.asientos.find((x) => x && x.id === id); return s ? s.cartas.slice() : []; } };
}
/* ---------- FIN MOTOR (lo de arriba no toca la pantalla ni el dinero: se prueba aparte) ---------- */

/* ---------- la mesa en el juego: anfitrión (hace de servidor) o invitado ---------- */
export const MESAS_POKER = [
  { k: 'baja', n: 'Mesa baja', ciegas: [2, 5], min: 100, max: 500 },
  { k: 'media', n: 'Mesa media', ciegas: [10, 20], min: 400, max: 2000 },
  { k: 'alta', n: 'Mesa alta', ciegas: [50, 100], min: 2000, max: 10000 },
];
const FASES = { espera: 'Esperando jugadores', preflop: 'Reparto', flop: 'Flop', turn: 'Turn', river: 'River', fin: 'Fin de la mano' };
const lee = (d) => { if (typeof d !== 'string') return d; try { return JSON.parse(d); } catch { return null; } };

/**
 * Controlador de una mesa. red() devuelve el objeto de red (id, n, otros, fiesta(d, a)).
 * Mensajes (todos dentro de { t: 'fiesta', d }): pk-estado (público), pk-cartas (privado), pk-sentar, pk-sentado,
 * pk-no, pk-accion, pk-levantar, pk-cobro, pk-traspaso. El anfitrión valida todo con el motor.
 */
export function crearPoker({ red = () => window.pe?.red, cartera = { pagar, cobrar }, dinero = () => P.dinero, nombre = () => P.nombre || 'Tú', conUI = true, escuchar = true, rnd = Math.random, retardoBot = [.9, 2.2], plazoHumano = 30 } = {}) {
  const C = { modo: null, motor: null, host: null, hostN: '', cfg: null, pub: null, cartas: null, sentado: false, vistas: new Map(), envT: 0, finT: 0, autoT: 0, turnoT: 0, turnoK: '', ultimoHost: 0, msg: '', subida: 0, cola: [], dejar: false, faseAntes: '', sucio: false, plazo0: 0, compra: 0 };
  const ahora = () => performance.now() / 1000;
  const miId = () => red()?.id || 'yo';
  const amigos = () => { const r = red(); return r && r.fiesta && r.n > 0 ? r : null; };
  const enviar = (d, a) => { const r = amigos(); if (r) r.fiesta(d, a); };
  const avisa = (txt, tipo = '') => { if (conUI) aviso(txt, 2.6, tipo); };
  const cfgPub = () => C.cfg && { k: C.cfg.k, n: C.cfg.n, ciegas: C.cfg.ciegas, min: C.cfg.min, max: C.cfg.max };

  /* --- anfitrión --- */
  function pagarA(id, v, txt) {
    if (id !== miId()) return enviar({ k: 'pk-cobro', id, v }, id);
    if (!C.sentado) return; C.sentado = false; if (v > 0) cartera.cobrar(v, 'Fichas de póker');
    avisa(txt || (v > 0 ? `Te levantas con <b>${euros(v)}</b>` : 'Te has quedado sin fichas'), v > 0 ? 'bien' : 'mal');
  }
  function hacerAnfitrion(cfg, tras) {
    C.modo = 'anfitrion'; C.host = miId(); C.hostN = nombre(); C.cfg = cfg; C.finT = 1.2; C.cola = []; C.dejar = false;
    C.motor = crearMesaPoker({ ciegas: cfg.ciegas, rnd,
      alCambio: () => { C.sucio = true; },
      alCartas: (a) => { if (!a.bot && a.id !== miId()) enviar({ k: 'pk-cartas', mano: C.motor.M.mano, c: a.cartas.slice() }, a.id); },
      alSale: (a) => { if (!a.bot) pagarA(a.id, a.fichas); } });
    if (tras) { for (const s of tras.ap || []) if (s) C.motor.sentar(s.id, s.n, s.f, !!s.bot, s.e ?? .5); C.motor.M.boton = tras.boton ?? -1; }
    C.sucio = true;
  }
  function rellenar() {
    const M = C.motor.M;
    for (const q of C.cola.splice(0)) {
      if (M.asientos.some((a) => a && a.id === q.id)) continue;
      if (!M.asientos.some((a) => !a)) { const b = M.asientos.findIndex((a) => a && a.bot); if (b >= 0) M.asientos[b] = null; }
      if (C.motor.sentar(q.id, q.n, q.v) >= 0) enviar({ k: 'pk-sentado', v: q.v }, q.id); else enviar({ k: 'pk-no', txt: 'La mesa está llena' }, q.id);
    }
    const hum = M.asientos.filter((a) => a && !a.bot).length, quiero = hum ? Math.max(4, Math.min(6, hum + 1)) : 0;
    const usados = new Set(M.asientos.filter(Boolean).map((a) => a.n));
    let n = M.asientos.filter(Boolean).length;
    while (n < quiero) {
      const libres = NOMBRES_BOT.filter((x) => !usados.has(x)), nom = libres[rnd() * libres.length | 0] || 'Rosa'; usados.add(nom);
      const bb = C.cfg.ciegas[1]; C.motor.sentar('bot-' + nom + '-' + (rnd() * 1e4 | 0), nom, Math.round((40 + rnd() * 80) * bb / 5) * 5, true, .25 + rnd() * .6); n++;
    }
    while (M.asientos.some((a) => a && a.bot) && M.asientos.filter(Boolean).length > Math.max(quiero, 2)) M.asientos[M.asientos.findIndex((a) => a && a.bot)] = null;
  }
  function difundir() { C.envT = 2; if (amigos()) enviar({ k: 'pk-estado', e: C.motor.publico(), cfg: cfgPub() }); }
  function traspasoOCierre() {
    const M = C.motor.M, otro = M.asientos.find((a) => a && !a.bot && a.id !== miId() && !a.sale);
    if (otro) enviar({ k: 'pk-traspaso', para: otro.id, cfg: cfgPub(), boton: M.boton, ap: M.asientos.map((a) => (a && !a.sale && a.id !== miId() ? { id: a.id, n: a.n, f: a.fichas, bot: a.bot, e: a.estilo } : null)) });
    else for (const a of M.asientos) if (a && !a.bot && a.id !== miId()) pagarA(a.id, a.fichas);
    C.modo = null; C.motor = null; C.host = null; repinta();
  }
  function tickAnfitrion(dt) {
    const M = C.motor.M;
    if (M.fase !== C.faseAntes) { if (M.fase === 'fin') C.finT = 5.5; C.faseAntes = M.fase; }
    if (C.sucio) { C.sucio = false; difundir(); repinta(); } else if ((C.envT -= dt) <= 0) difundir();
    if (M.fase === 'espera' || M.fase === 'fin') {
      if ((C.finT -= dt) > 0) return;
      for (const a of M.asientos) if (a && !a.bot && a.fichas <= 0) a.sale = true;
      if (C.dejar || !M.asientos.some((a) => a && !a.bot && !a.sale)) { // el anfitrión se va, o ya no queda nadie de carne y hueso
        const yo = M.asientos.findIndex((a) => a && a.id === miId()); if (yo >= 0) { const a = M.asientos[yo]; M.asientos[yo] = null; pagarA(miId(), a.fichas); }
        return traspasoOCierre();
      }
      rellenar(); if (!C.motor.empezar()) C.finT = 1.5; return;
    }
    if (M.auto) { if ((C.autoT -= dt) <= 0) { C.autoT = 1.2; C.motor.seguir(); } return; }
    if (M.turno < 0) return;
    const a = M.asientos[M.turno], k = `${M.mano}-${M.fase}-${M.turno}-${M.apuestaMax}`;
    if (k !== C.turnoK) { C.turnoK = k; C.turnoT = a.bot ? retardoBot[0] + rnd() * (retardoBot[1] - retardoBot[0]) : plazoHumano; C.plazo0 = C.turnoT; }
    if ((C.turnoT -= dt) > 0) return;
    if (a.bot) { const [t, v] = C.motor.decideBot(M.turno); if (C.motor.accion(a.id, t, v) !== true) C.motor.accion(a.id, M.apuestaMax > a.apuesta ? 'retirarse' : 'pasar'); }
    else C.motor.accion(a.id, M.apuestaMax > a.apuesta ? 'retirarse' : 'pasar');
  }

  /* --- mensajes --- */
  function recibir(de, n, d) {
    d = lee(d); if (!d || typeof d.k !== 'string' || !d.k.startsWith('pk-')) return;
    const yo = miId();
    if (d.k === 'pk-estado') { if (de === yo || !d.e || !Array.isArray(d.e.ap)) return; C.vistas.set(de, { t: ahora(), n, cfg: d.cfg, e: d.e }); if (C.modo === 'invitado' && de === C.host) { C.pub = d.e; C.cfg = d.cfg || C.cfg; C.ultimoHost = ahora(); repinta(); } return; }
    if (d.k === 'pk-cartas') { if (de === C.host && Array.isArray(d.c)) { C.cartas = { mano: d.mano, c: d.c.slice(0, 2) }; repinta(); } return; }
    if (d.k === 'pk-sentado') { if (de === C.host && !C.sentado) { if (cartera.pagar(+d.v || 0, 'Fichas de póker')) { C.sentado = true; C.msg = ''; avisa(`Te sientas con <b>${euros(d.v)}</b> en fichas`, 'bien'); } else enviar({ k: 'pk-levantar' }, C.host); repinta(); } return; }
    if (d.k === 'pk-no') { if (de === C.host) { C.msg = String(d.txt || '').slice(0, 80); repinta(); } return; }
    if (d.k === 'pk-cobro') { if (de === C.host && d.id === yo && C.sentado) { C.sentado = false; const v = Math.max(0, +d.v || 0); if (v > 0) cartera.cobrar(v, 'Fichas de póker'); avisa(v > 0 ? `Te levantas con <b>${euros(v)}</b>` : 'Te has quedado sin fichas', v > 0 ? 'bien' : 'mal'); repinta(); } return; }
    if (d.k === 'pk-traspaso') {
      if (de !== C.host) return;
      if (d.para === yo) { hacerAnfitrion(MESAS_POKER.find((m) => m.k === d.cfg?.k) || C.cfg || MESAS_POKER[0], d); avisa('El anfitrión se ha ido: <b>ahora la mesa la llevas tú</b>', 'fiesta'); }
      else { C.host = d.para; C.ultimoHost = ahora(); }
      repinta(); return;
    }
    if (C.modo !== 'anfitrion') return;
    const M = C.motor.M, cfg = C.cfg;
    if (d.k === 'pk-sentar') {
      if (M.asientos.some((a) => a && a.id === de) || C.cola.some((q) => q.id === de)) return;
      const v = Math.max(cfg.min, Math.min(cfg.max, Math.floor(+d.v || 0))), nom = String(n || d.n || 'Amigo').slice(0, 16);
      const libre = M.asientos.some((a) => !a), enMano = M.fase !== 'espera' && M.fase !== 'fin';
      if (libre && !enMano) { if (C.motor.sentar(de, nom, v) >= 0) enviar({ k: 'pk-sentado', v }, de); }
      else if (libre || M.asientos.some((a) => a && a.bot)) C.cola.push({ id: de, n: nom, v });
      else enviar({ k: 'pk-no', txt: 'La mesa está llena' }, de);
      return;
    }
    if (d.k === 'pk-accion') { const r = C.motor.accion(de, String(d.a), +d.v || 0); if (r !== true) enviar({ k: 'pk-no', txt: r }, de); return; }
    if (d.k === 'pk-levantar') { C.cola = C.cola.filter((q) => q.id !== de); const f = C.motor.levantar(de); if (f !== null) enviar({ k: 'pk-cobro', id: de, v: f }, de); }
  }
  if (escuchar && typeof addEventListener === 'function') addEventListener('red-fiesta', (e) => recibir(e.detail?.de, e.detail?.n, e.detail?.d));

  /* --- lo que hace el jugador --- */
  function mesasAbiertas() { const r = red(), t = ahora(), L = []; for (const [id, v] of C.vistas) if (t - v.t < 6 && (!r || !r.otros || r.otros.has(id))) L.push({ id, ...v }); return L; }
  function crear(k) { const cfg = MESAS_POKER.find((m) => m.k === k) || MESAS_POKER[1]; hacerAnfitrion(cfg); repinta(); }
  function unirse(id) { const v = C.vistas.get(id); if (!v) return; C.modo = 'invitado'; C.host = id; C.hostN = v.n || 'Amigo'; C.cfg = v.cfg; C.pub = v.e; C.ultimoHost = ahora(); C.cartas = null; repinta(); }
  function sentarme(v) {
    v = Math.floor(v); C.msg = '';
    if (C.modo === 'anfitrion') {
      const M = C.motor.M;
      if (!M.asientos.some((a) => !a)) { const b = M.asientos.findIndex((a) => a && a.bot && !(a.enMano && M.fase !== 'fin' && M.fase !== 'espera')); if (b >= 0) M.asientos[b] = null; }
      if (!cartera.pagar(v, 'Fichas de póker')) return;
      if (C.motor.sentar(miId(), nombre(), v) < 0) { cartera.cobrar(v, 'Fichas de póker'); C.msg = 'La mesa está llena'; return repinta(); }
      C.sentado = true; C.dejar = false; if (M.fase === 'espera') { rellenar(); C.finT = 1; } repinta(); return;
    }
    if (C.modo === 'invitado') { if (dinero() < v) return avisa('No te llega el dinero', 'mal'); enviar({ k: 'pk-sentar', v, n: nombre() }, C.host); C.msg = 'Esperando a que te den sitio...'; repinta(); }
  }
  function actuar(tipo, v) {
    C.msg = '';
    if (C.modo === 'anfitrion') { const r = C.motor.accion(miId(), tipo, v); if (r !== true) C.msg = r; repinta(); }
    else if (C.modo === 'invitado') enviar({ k: 'pk-accion', a: tipo, v }, C.host);
    sonido('tic');
  }
  function levantarme() {
    if (C.modo === 'anfitrion') { const f = C.motor.levantar(miId()); C.dejar = true; if (f !== null) pagarA(miId(), f); C.finT = Math.min(C.finT, .5); }
    else if (C.modo === 'invitado') { if (C.sentado) enviar({ k: 'pk-levantar' }, C.host); else { C.modo = null; C.host = null; } }
    repinta();
  }
  function tick(dt) {
    if (C.modo === 'anfitrion') tickAnfitrion(dt);
    else if (C.modo === 'invitado') {
      const r = red(), fuera = ahora() - C.ultimoHost > 9 || (r?.otros && !r.otros.has(C.host));
      if (fuera) {
        if (C.sentado && C.pub) { const s = C.pub.ap.find((a) => a && a.id === miId()), v = s ? s.f + (C.pub.fase !== 'fin' ? s.tot : 0) : 0; C.sentado = false; if (v > 0) cartera.cobrar(v, 'Fichas de póker'); avisa(`La mesa se ha cerrado: recuperas <b>${euros(v)}</b>`, 'fiesta'); }
        C.modo = null; C.host = null; C.pub = null; repinta();
      }
    }
    if (conUI && UI.abierto === 'poker') { const b = document.querySelector('.pkS.turno .pkT i'); if (b && C.modo === 'anfitrion' && C.plazo0) b.style.width = Math.max(0, C.turnoT / C.plazo0 * 100) + '%'; }
  }
  /** Lo que se ve desde este puesto. */
  function vista() {
    if (C.modo === 'anfitrion') return { pub: C.motor.publico(), mias: C.motor.privado(miId()) };
    if (C.modo === 'invitado' && C.pub) return { pub: C.pub, mias: C.cartas && C.cartas.mano === C.pub.mano ? C.cartas.c : [] };
    return null;
  }

  /* --- pantalla --- */
  let pintando = false;
  function repinta() { if (!conUI || UI.abierto !== 'poker' || pintando) return; pintando = true; try { pinta(); } finally { pintando = false; } }
  function abrirPanel() {
    if (!conUI) return; estiloPoker();
    abrir('poker', '<div class="pk"></div>', 'pokerP');
    UI.alCerrar = () => { if (C.sentado) levantarme(); else if (C.modo === 'invitado') { C.modo = null; C.host = null; } };
    pinta();
  }
  function pinta() {
    const raiz = document.querySelector('#panel .pk'); if (!raiz) return;
    if (!C.modo) { raiz.innerHTML = lobbyH(); return enlazaLobby(raiz); }
    if (!C.sentado) { raiz.innerHTML = compraH(); return enlazaCompra(raiz); }
    const v = vista(); if (!v) { raiz.innerHTML = '<p class="sub">Conectando con la mesa...</p>'; return; }
    raiz.innerHTML = mesaH(v); enlazaMesa(raiz, v);
  }
  function lobbyH() {
    const abiertas = mesasAbiertas(), din = dinero();
    return `<div class="pkCab"><h2>Póker Texas Hold'em</h2><span class="sub">Fichas del casino · se juega con el dinero de la partida</span></div>
      ${abiertas.length ? `<div class="pkSec">Mesas de tus amigos</div><div class="pkLista">${abiertas.map((m) => { const n = m.e.ap.filter(Boolean); return `<button class="pkMesaB" data-unir="${m.id}"><b>${m.cfg?.n || 'Mesa'} de ${m.n}</b><small>Ciegas ${m.cfg?.ciegas.join('/')} € · ${n.length} jugando: ${n.map((a) => a.n).join(', ')}</small><span>Unirse</span></button>`; }).join('')}</div>` : ''}
      <div class="pkSec">${abiertas.length ? 'O abre tu propia mesa' : 'Abre una mesa'}${amigos() ? ': tus amigos del casino podrán sentarse' : ': si faltan jugadores, se sientan clientes del casino'}</div>
      <div class="pkLista">${MESAS_POKER.map((m) => `<button class="pkMesaB ${din < m.min ? 'bloq' : ''}" data-crear="${m.k}"><b>${m.n}</b><small>Ciegas ${m.ciegas.join('/')} € · entrada de ${euros(m.min)} a ${euros(m.max)}</small><span>${din < m.min ? 'Te falta dinero' : 'Abrir'}</span></button>`).join('')}</div>
      <p class="pkNota">Reglas de siempre: ciegas, cuatro rondas de apuestas y botes paralelos cuando alguien va con todo. La casa se queda el 2,5 % de los botes que llegan a enseñar cartas (como mucho, una ciega grande).</p>`;
  }
  function enlazaLobby(r) {
    r.querySelectorAll('[data-crear]').forEach((b) => { b.onclick = () => { const m = MESAS_POKER.find((x) => x.k === b.dataset.crear); if (dinero() < m.min) return avisa(`Para esta mesa necesitas al menos ${euros(m.min)}`, 'mal'); crear(m.k); }; });
    r.querySelectorAll('[data-unir]').forEach((b) => { b.onclick = () => unirse(b.dataset.unir); });
  }
  function compraH() {
    const c = C.cfg, max = Math.min(c.max, Math.floor(dinero())), def = Math.max(c.min, Math.min(max, c.min * 2));
    C.compra = C.compra >= c.min && C.compra <= max ? C.compra : def;
    const v = vista(), gente = v ? v.pub.ap.filter(Boolean) : [];
    return `<div class="pkCab"><h2>${c.n}${C.modo === 'invitado' ? ' de ' + C.hostN : ''}</h2><span class="sub">Ciegas ${c.ciegas.join('/')} €</span></div>
      ${gente.length ? `<p class="sub">En la mesa: ${gente.map((a) => `<b>${a.n}</b>${a.bot ? '' : ' (amigo)'} ${euros(a.f)}`).join(' · ')}</p>` : '<p class="sub">La mesa está vacía: siéntate y vendrán clientes del casino a jugar contigo.</p>'}
      ${max < c.min ? `<p class="msg mal">Necesitas al menos ${euros(c.min)} para sentarte.</p>` : `<div class="pkCompra"><span>Compras fichas por</span><b class="pkCv">${euros(C.compra)}</b><input type="range" min="${c.min}" max="${max}" step="${c.ciegas[1]}" value="${C.compra}"><div class="bts"><button data-a="sentar">Sentarse a jugar</button></div></div>`}
      ${C.msg ? `<p class="msg">${C.msg}</p>` : ''}`;
  }
  function enlazaCompra(r) {
    const s = r.querySelector('input[type=range]'); if (s) s.oninput = () => { C.compra = +s.value; r.querySelector('.pkCv').textContent = euros(C.compra); };
    r.querySelector('[data-a="sentar"]')?.addEventListener('click', () => sentarme(C.compra));
  }
  function mesaH({ pub: e, mias }) {
    const yo = miId(), miI = e.ap.findIndex((a) => a && a.id === yo), base = miI < 0 ? 0 : miI, N = e.ap.length;
    if (C.vistoMano !== e.mano) { C.vistoMano = e.mano; C.visto = new Set(); }
    const nv = (c) => { const k = c === -1 ? 'd' : c; if (c === null || c === undefined || C.visto.has(k + ':' + (c < 0 ? '' : ''))) return ''; return ' nv'; };
    const marca = () => { for (const c of e.mesa) C.visto.add(c + ':'); for (const c of mias) C.visto.add(c + ':'); C.visto.add('d:'); if (e.fase === 'fin') C.visto.add('res:'); };
    const POS = [[50, 85], [12, 66], [16, 18], [50, 8], [84, 18], [88, 66]], hacia = (p, k) => [p[0] + (50 - p[0]) * k, p[1] + (45 - p[1]) * k];
    const gana = new Set((e.res?.botes || []).flatMap((b) => b.ganan)), mi = miI >= 0 ? e.ap[miI] : null, turnoYo = e.turno === miI && miI >= 0 && e.op;
    const asientos = e.ap.map((a, i) => {
      if (!a) return ''; const p = POS[(i - base + N) % N], esYo = i === miI;
      const cartas = esYo ? '' : Array.isArray(a.c) ? a.c.map((c) => cartaH(c, 'p' + nv(c))).join('') : a.c ? cartaH(-1, 'p' + nv(-1)) + cartaH(-1, 'p' + nv(-1)) : '';
      let extra = '';
      if (a.ap > 0) { const q = hacia(p, p[1] < 30 ? .64 : .44); extra += `<div class="pkAp" style="left:${q[0]}%;top:${q[1]}%">${fichasH(a.ap)}<span>${euros(a.ap)}</span></div>`; }
      if (i === e.boton) { const q = hacia(p, p[1] < 30 ? .5 : .28); extra += `<div class="pkD" style="left:${q[0] + 6}%;top:${q[1]}%">D</div>`; }
      const u = a.all && e.fase !== 'fin' ? 'Con todo' : a.u || (esYo ? '' : a.bot ? 'Cliente del casino' : 'Amigo');
      return `${extra}<div class="pkS ${i === e.turno ? 'turno' : ''} ${a.fu && a.en ? 'fuera' : ''} ${e.fase === 'fin' && gana.has(a.id) ? 'gana' : ''} ${esYo ? 'yo' : ''} ${p[1] < 30 ? 'arriba' : ''}" style="left:${p[0]}%;top:${p[1]}%">
        <div class="pkCs">${cartas}</div><div class="caja">${retrato(esYo ? 'Tú' : a.n)}<div class="tx"><b>${esYo ? 'Tú' : a.n}</b><span>${euros(a.f)}</span></div></div>
        ${u ? `<div class="pkU">${u}</div>` : ''}${i === e.turno ? '<div class="pkT"><i></i></div>' : ''}</div>`;
    }).join('');
    const tablero = Array.from({ length: 5 }, (_, k) => cartaH(e.mesa[k] ?? null, nv(e.mesa[k]))).join('');
    const nomb = (x, id) => (id === yo ? 'Tú' : x);
    const res = e.fase === 'fin' && e.res ? e.res.botes.filter((b) => !b.devuelto || e.res.botes.length === 1).map((b, k) => { const yoGano = b.ganan.includes(yo) && b.ganan.length === 1;
      return `<div>${k ? 'Bote paralelo' : 'Bote'}: <b>${b.nombres.map((x, j) => nomb(x, b.ganan[j])).join(' y ')}</b> ${b.ganan.length > 1 ? 'se reparten' : yoGano ? 'ganas' : 'gana'} ${euros(b.monto)}${b.jugada ? ' con ' + b.jugada.toLowerCase() : ''}</div>`; }).join('') : '';
    const valor = mias.length === 2 && e.mesa.length >= 3 ? nombreJugada(valor7([...mias, ...e.mesa])) : mias.length === 2 && mias[0] % 13 === mias[1] % 13 ? 'Pareja' : '';
    const op = e.op || {}, maxS = op.max || 0, minS = op.min || 0;
    if (!(C.subida >= minS && C.subida <= maxS)) C.subida = Math.min(maxS, Math.max(minS, Math.round((op.apMax + e.bote * .6) / 5) * 5));
    const acciones = turnoYo ? `<button class="ret" data-a="retirarse">Retirarse</button>${op.falta > 0 ? `<button class="ig" data-a="igualar">Igualar ${euros(op.falta)}</button>` : '<button class="ig" data-a="pasar">Pasar</button>'}
          ${op.sube ? `<div class="pkSub"><button class="mini" data-s="m">½ bote</button><button class="mini" data-s="b">Bote</button><input type="range" min="${minS}" max="${maxS}" step="${e.ciegas[0]}" value="${C.subida}"><button class="sub" data-a="subir">${C.subida >= maxS ? 'Todo' : op.apMax ? 'Subir a' : 'Apostar'} <span class="pkSv">${euros(C.subida)}</span></button></div>` : ''}`
      : `<span class="pkEspera">${e.turno >= 0 && e.ap[e.turno] ? 'Le toca a ' + e.ap[e.turno].n : e.auto ? 'Todos con todo: se descubren las cartas' : ''}</span>`;
    const html = `<div class="pkCab"><h2>${C.cfg?.n || 'Póker'}</h2><span class="sub">Ciegas ${e.ciegas.join('/')} € · mano ${e.mano} · ${FASES[e.fase]}${C.modo === 'invitado' ? ' · la lleva ' + C.hostN : amigos() ? ' · llevas tú la mesa' : ''}</span></div>
      <div class="pkRiel"><div class="pkMesa"><div class="pkLogo">GRAN CASINO</div>${asientos}
        <div class="pkCentro"><div class="pkTablero">${tablero}</div><div class="pkBote">${e.bote ? fichasH(e.bote) + ' Bote: <b>' + euros(e.bote) + '</b>' : '&nbsp;'}</div></div>
        ${res ? `<div class="pkRes${C.visto.has('res:') ? '' : ' nv'}">${res}</div>` : ''}</div></div>
      <div class="pkYo"><div class="mis">${mias.length ? mias.map((c) => cartaH(c, 'g' + nv(c) + (e.fase === 'fin' && mi && gana.has(mi.id) ? ' brilla' : ''))).join('') : cartaH(null, 'g') + cartaH(null, 'g')}</div>
        <div class="pkInfo"><b>${mi ? euros(mi.f) : ''}</b><small>${valor ? 'Llevas: ' + valor : mi && mi.fu && mi.en ? 'Te has retirado' : e.fase === 'fin' || e.fase === 'espera' ? 'La siguiente mano empieza enseguida' : ''}</small>${C.msg ? `<small class="mal">${C.msg}</small>` : ''}</div>
        <div class="pkAcc">${acciones}<button class="lev" data-a="levantar">Levantarse</button></div></div>`;
    marca(); return html;
  }
  function enlazaMesa(r, { pub: e }) {
    r.querySelectorAll('[data-a]').forEach((b) => { b.onclick = () => { const a = b.dataset.a; if (a === 'levantar') return levantarme(); actuar(a, a === 'subir' ? C.subida : 0); }; });
    const s = r.querySelector('.pkSub input'), op = e.op || {};
    const pon = (v) => { C.subida = Math.max(op.min, Math.min(op.max, Math.round(v))); if (s) s.value = C.subida; const t = r.querySelector('.pkSv'); if (t) t.textContent = euros(C.subida); const bt = r.querySelector('[data-a="subir"]'); if (bt) bt.firstChild.textContent = (C.subida >= op.max ? 'Todo' : op.apMax ? 'Subir a' : 'Apostar') + ' '; };
    if (s) s.oninput = () => pon(+s.value);
    r.querySelectorAll('[data-s]').forEach((b) => { b.onclick = () => pon(op.apMax + (op.falta || 0) + (e.bote + (op.falta || 0)) * (b.dataset.s === 'm' ? .5 : 1)); });
  }
  return { C, recibir, tick, crear, unirse, sentarme, actuar, levantarme, vista, abrirPanel, mesasAbiertas, get sentado() { return C.sentado; }, get modo() { return C.modo; } };
}

/** La mesa del jugador (una sola por partida). */
let PK = null;
export const mesaPoker = (op) => PK || (PK = crearPoker(op));
export function poker(op) { mesaPoker(op).abrirPanel(); }

/** Carta en HTML: null = hueco vacío, -1 = boca abajo. Clases de tamaño: p (pequeña), g (grande). */
export function cartaH(c, cls = '') {
  if (c === null || c === undefined) return `<div class="pkC hueco ${cls}"></div>`;
  if (c < 0) return `<div class="pkC dorso ${cls}"></div>`;
  const s = c / 13 | 0; return `<div class="pkC ${s === 1 || s === 2 ? 'roja' : ''} ${cls}"><b>${RANGO[c % 13]}</b><i>${PALO[s]}</i><em>${PALO[s]}</em></div>`;
}
const DENOM = [[1000, '#d8b45a'], [500, '#7a3ab0'], [100, '#1c1c22'], [25, '#2a8a4a'], [5, '#c0392b'], [1, '#e8e4da']];
/** Pila de fichas de casino que representa una cantidad. */
export function fichasH(v) {
  const cols = []; let resto = Math.round(v);
  for (const [d, c] of DENOM) { const n = Math.floor(resto / d); if (!n) continue; resto -= n * d; cols.push(`<span class="col">${Array.from({ length: Math.min(n, 7) }, (_, k) => `<i style="--c:${c};--k:${k}"></i>`).join('')}</span>`); if (cols.length >= 3) break; }
  return `<span class="pkPila">${cols.join('')}</span>`;
}
let estiloHecho = false;
function estiloPoker() {
  if (estiloHecho || typeof document === 'undefined') return; estiloHecho = true;
  const st = document.createElement('style'); st.id = 'estilo-poker'; st.textContent = `
#panel.pokerP{width:min(1000px,96vw);max-width:96vw;padding:16px 20px 14px;max-height:95vh}
.pk h2{margin:0}.pkCab{display:flex;justify-content:space-between;align-items:baseline;gap:14px;margin-right:40px;margin-bottom:8px}.pkCab .sub{margin:0!important}
.pkSec{margin:14px 0 8px;font-weight:600;opacity:.8}
.pkLista{display:flex;flex-direction:column;gap:8px}
.pkMesaB{display:grid;grid-template-columns:1fr auto;grid-template-rows:auto auto;text-align:left;border:1px solid rgba(255,255,255,.12);background:linear-gradient(100deg,rgba(14,90,52,.55),rgba(20,16,32,.6));color:#fff;border-radius:14px;padding:12px 16px;font:500 15px Fredoka}
.pkMesaB b{font-size:18px}.pkMesaB small{grid-row:2;opacity:.7}.pkMesaB span{grid-row:1/3;grid-column:2;align-self:center;background:var(--rosa);border-radius:10px;padding:8px 16px;font-weight:600}
.pkMesaB.bloq{opacity:.45}.pkMesaB.bloq span{background:rgba(255,255,255,.15)}
.pkNota{font-size:13px;opacity:.6;margin:14px 0 0}
.pkCompra{display:flex;flex-direction:column;align-items:center;gap:8px;margin:18px 0 6px}.pkCompra b{font-size:30px;color:var(--oro)}.pkCompra input{width:70%;accent-color:#ffd23a}
.pkRiel{padding:14px;border-radius:220px;background:linear-gradient(180deg,#6a3a1c,#3a1e0c 60%,#2a1408);box-shadow:0 18px 40px rgba(0,0,0,.55),inset 0 2px 0 rgba(255,220,170,.35),inset 0 -3px 6px rgba(0,0,0,.5)}
.pkMesa{position:relative;height:min(370px,44vh);min-height:300px;border-radius:200px;background:radial-gradient(ellipse at 50% 38%,#23935a 0,#15703f 42%,#0c522d 78%,#093f22 100%);box-shadow:inset 0 0 0 3px #c8a24a,inset 0 0 0 5px rgba(0,0,0,.35),inset 0 10px 40px rgba(0,0,0,.45)}
.pkMesa:before{content:'';position:absolute;inset:0;border-radius:inherit;background:repeating-radial-gradient(circle at 30% 40%,rgba(255,255,255,.02) 0 1px,transparent 1px 3px);pointer-events:none}
.pkLogo{position:absolute;left:50%;top:69%;transform:translate(-50%,-50%);font:700 22px Fredoka;letter-spacing:8px;color:rgba(255,230,160,.14);white-space:nowrap}
.pkS{position:absolute;transform:translate(-50%,-50%);width:150px;display:flex;flex-direction:column;align-items:center;z-index:2}
.pkS .caja{display:flex;align-items:center;gap:8px;background:rgba(10,8,16,.88);border:1px solid rgba(255,255,255,.16);border-radius:14px;padding:5px 12px 5px 6px;min-width:118px;transition:.2s}
.pkS .retrato{width:34px;height:34px;font-size:14px;flex:none}
.pkS .tx{display:flex;flex-direction:column;line-height:1.15;text-align:left}.pkS .tx b{font-size:14px;max-width:84px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pkS .tx span{font-size:13px;color:#ffe08a}
.pkS .pkU{font-size:12px;opacity:.8;margin-top:3px;background:rgba(0,0,0,.4);border-radius:8px;padding:1px 8px;white-space:nowrap}
.pkS .pkCs{display:flex;gap:2px;height:57px;margin-bottom:-14px;position:relative;z-index:-1}
.pkS.turno .caja{border-color:#ffd23a;box-shadow:0 0 0 2px rgba(255,210,58,.5),0 0 22px rgba(255,210,58,.55)}
.pkS.fuera{opacity:.42}.pkS.fuera .pkCs{visibility:hidden}
.pkS.gana .caja{border-color:#5aff8a;box-shadow:0 0 0 2px rgba(90,255,138,.5),0 0 26px rgba(90,255,138,.6)}
.pkS.arriba{flex-direction:column-reverse}.pkS.arriba .pkCs{margin:-12px 0 0}.pkS.arriba .pkU{margin:0 0 3px}
.pkS.yo .caja{background:rgba(52,18,48,.94)}
.pkT{width:110px;height:4px;border-radius:4px;background:rgba(255,255,255,.15);margin-top:4px;overflow:hidden}.pkT i{display:block;height:100%;width:100%;background:linear-gradient(90deg,#ff5a5a,#ffd23a);transition:width .2s linear}
.pkAp{position:absolute;transform:translate(-50%,-50%);display:flex;align-items:center;gap:5px;font:600 13px Fredoka;background:rgba(0,0,0,.5);padding:2px 9px 2px 4px;border-radius:20px;z-index:1}
.pkD{position:absolute;transform:translate(-50%,-50%);width:24px;height:24px;border-radius:50%;background:radial-gradient(#fff 55%,#ddd 56%);color:#111;font:700 12px/24px Fredoka;text-align:center;box-shadow:0 2px 4px rgba(0,0,0,.6),inset 0 0 0 2px #bbb;z-index:1}
.pkCentro{position:absolute;left:50%;top:44%;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center}
.pkTablero{display:flex;gap:7px}
.pkBote{margin-top:10px;font:500 16px Fredoka;color:#ffefc0;text-shadow:0 1px 3px #000;display:flex;align-items:center;gap:6px;min-height:30px}
.pkRes{position:absolute;left:50%;top:75%;transform:translate(-50%,-50%);background:rgba(8,6,12,.84);padding:7px 16px;border-radius:12px;border:1px solid rgba(255,210,58,.55);white-space:nowrap;font-size:15px;text-align:center;z-index:3}.pkRes.nv{animation:pkSube .4s}
.pkRes b{color:#ffd23a}
.pkYo{display:flex;align-items:center;gap:16px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08);border-radius:16px;padding:10px 14px;margin-top:12px;min-height:112px}
.pkYo .mis{display:flex;gap:6px}
.pkInfo{display:flex;flex-direction:column;gap:2px;min-width:150px}.pkInfo b{font-size:22px;color:#ffe08a}.pkInfo small{opacity:.8}.pkInfo small.mal{color:#ff8a8a;opacity:1}
.pkAcc{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:flex-end;margin-left:auto}
.pkAcc button{border:0;border-radius:11px;padding:11px 16px;font:600 15px Fredoka;color:#fff;background:rgba(255,255,255,.14);box-shadow:0 3px 0 rgba(0,0,0,.35)}
.pkAcc button:active{transform:translateY(2px);box-shadow:none}
.pkAcc .ret{background:#8a2436}.pkAcc .ig{background:#24804c}.pkAcc .sub{background:linear-gradient(180deg,#ff4ab0,#d82a8a)}.pkAcc .lev{background:transparent;box-shadow:inset 0 0 0 1px rgba(255,255,255,.25);font-weight:500}
.pkAcc .mini{padding:7px 10px;font-size:13px}
.pkSub{display:flex;align-items:center;gap:6px}.pkSub input{width:120px;accent-color:#ffd23a}
.pkEspera{opacity:.7;margin-right:8px}
.pkC{width:56px;height:80px;border-radius:7px;background:linear-gradient(160deg,#ffffff,#f0ebe0);box-shadow:0 3px 8px rgba(0,0,0,.45),inset 0 0 0 1px rgba(0,0,0,.14);position:relative;color:#17171c;flex:none}
.pkC.nv{animation:pkEntra .3s ease-out}
.pkC b{position:absolute;left:6px;top:4px;font:700 19px/1 Fredoka;letter-spacing:-1px}
.pkC i{position:absolute;left:6px;top:24px;font-style:normal;font-size:14px;line-height:1}
.pkC em{position:absolute;right:5px;bottom:3px;font-style:normal;font-size:34px;line-height:1}
.pkC.roja{color:#c8182e}
.pkC.dorso{background:radial-gradient(circle at 50% 50%,rgba(255,214,110,.35) 0 16%,transparent 17%),repeating-linear-gradient(45deg,#8e1526 0 5px,#6c0d1b 5px 10px);box-shadow:inset 0 0 0 3px #f3e8cc,inset 0 0 0 5px #8e1526,inset 0 0 0 6px rgba(255,214,110,.6),0 3px 8px rgba(0,0,0,.45)}
.pkC.hueco{background:rgba(0,0,0,.12);box-shadow:inset 0 0 0 2px rgba(255,255,255,.16);animation:none}
.pkC.p{width:40px;height:57px;border-radius:5px}.pkC.p b{font-size:14px;left:4px;top:3px}.pkC.p i{top:17px;left:4px;font-size:11px}.pkC.p em{font-size:23px;right:3px}
.pkC.g{width:72px;height:102px;border-radius:9px}.pkC.g b{font-size:25px;left:7px;top:6px}.pkC.g i{top:32px;left:8px;font-size:18px}.pkC.g em{font-size:46px;right:7px;bottom:4px}
.pkC.brilla{box-shadow:0 0 0 3px #5aff8a,0 0 20px rgba(90,255,138,.8)}
.pkPila{display:inline-flex;gap:1px;align-items:flex-end;height:28px}
.pkPila .col{position:relative;width:20px;height:100%}
.pkPila i{position:absolute;left:0;bottom:calc(var(--k) * 3.4px);width:20px;height:11px;border-radius:50%;background:repeating-conic-gradient(from 8deg,#fff 0 14deg,var(--c) 14deg 45deg);box-shadow:inset 0 0 0 4px var(--c),0 1px 0 rgba(0,0,0,.55),0 2px 2px rgba(0,0,0,.35)}
.pkPila i:after{content:'';position:absolute;inset:3px 5px;border-radius:50%;border:1px dashed rgba(255,255,255,.75)}
@keyframes pkEntra{from{transform:translateY(-14px) rotate(-6deg);opacity:0}}
@keyframes pkSube{from{transform:translate(-50%,-30%);opacity:0}}
`; document.head.append(st);
}

/* ---------- la mesa de póker en 3D: crupier, jugadores, cartas de la mesa y fichas del bote ---------- */
const texCarta = new Map();
function texturaCarta(c) {
  if (texCarta.has(c)) return texCarta.get(c);
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 180; const g = cv.getContext('2d');
  g.fillStyle = '#f6f2e8'; g.beginPath(); g.roundRect(2, 2, 124, 176, 12); g.fill();
  if (c < 0) { g.fillStyle = '#7e1222'; g.beginPath(); g.roundRect(10, 10, 108, 160, 8); g.fill(); g.strokeStyle = 'rgba(255,214,110,.7)'; g.lineWidth = 3; for (let i = -180; i < 180; i += 14) { g.beginPath(); g.moveTo(10 + i, 10); g.lineTo(130 + i, 170); g.stroke(); } g.strokeStyle = '#f3e8cc'; g.lineWidth = 6; g.strokeRect(13, 13, 102, 154); }
  else { const s = c / 13 | 0; g.fillStyle = s === 1 || s === 2 ? '#c8182e' : '#17171c'; g.font = '700 46px Fredoka, sans-serif'; g.textBaseline = 'top'; g.fillText(RANGO[c % 13], 10, 8); g.font = '36px serif'; g.fillText(PALO[s], 12, 56); g.font = '84px serif'; g.textAlign = 'right'; g.textBaseline = 'bottom'; g.fillText(PALO[s], 120, 174); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; texCarta.set(c, t); return t;
}
const matC = new Map(), matCarta = (c) => matC.get(c) || (matC.set(c, new THREE.MeshStandardMaterial({ map: texturaCarta(c), roughness: .5 })), matC.get(c));
export function crearCasino3D(C) {
  const G = C.G, mx = C.cx - 4, mz = C.cz + 6.5, y = .94;
  const crupier = crearPersona({ chica: true, piel: 0xe0ac86, pelo: 0x1c1410, peinado: 'coleta', arriba: 'traje', ropa: 0x111114, ropa2: 0xffffff, pant: 0x111114, zap: 0x1a1a1a });
  crupier.g.position.set(mx, 0, mz - 2.25); G.add(crupier.g);
  const geoC = new THREE.PlaneGeometry(.2, .28).rotateX(-Math.PI / 2), mesa = [];
  for (let k = 0; k < 5; k++) { const m = new THREE.Mesh(geoC, new THREE.MeshStandardMaterial({ roughness: .5 })); m.position.set(mx - .5 + k * .25, y + .002, mz - .1); m.visible = false; G.add(m); mesa.push(m); }
  // fichas del bote: pilas de cilindros con raya blanca
  const fichaG = new THREE.CylinderGeometry(.045, .045, .016, 18), COL = [0xc0392b, 0x2a8a4a, 0x1c1c22, 0x7a3ab0, 0xd8b45a], pilas = new THREE.InstancedMesh(fichaG, new THREE.MeshStandardMaterial({ roughness: .4, metalness: .1 }), 60), mt = new THREE.Matrix4(), col = new THREE.Color();
  pilas.count = 0; G.add(pilas);
  // jugadores alrededor (los clientes y los amigos de la mesa) y sus dos cartas boca abajo
  const asientos = [], dorso = new THREE.MeshStandardMaterial({ map: texturaCarta(-1), roughness: .5 });
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, x = Math.cos(a), z = Math.sin(a);
    const p = crearPersona(); p.g.position.set(mx + x * 3.05, 0, mz + z * 2.25); p.g.rotation.y = Math.atan2(-x, -z); p.g.visible = false; G.add(p.g);
    const cs = [0, 1].map((k) => { const m = new THREE.Mesh(geoC, dorso); m.position.set(mx + x * 1.45 + (k - .5) * .12 * -z, y + .003 + k * .001, mz + z * 1.0 + (k - .5) * .12 * x); m.rotation.y = Math.atan2(x, z) + (k - .5) * .15; m.visible = false; G.add(m); return m; });
    asientos.push({ p, cs, n: '' }); }
  let ultimo = '';
  return {
    actualizar(dt, t, v, zona) {
      if (zona !== 'casino') return;
      crupier.animar(0, 0, 0, t);
      const e = v?.pub, clave = e ? `${e.mano}|${e.fase}|${e.mesa.join()}|${e.bote}|${e.ap.map((a) => (a ? a.n + a.fu + (Array.isArray(a.c) ? a.c.join('.') : a.c) : '')).join()}` : '';
      for (const s of asientos) if (s.p.g.visible) s.p.animar(0, 0, 0, t);
      if (clave === ultimo) return; ultimo = clave;
      mesa.forEach((m, k) => { const c = e?.mesa[k]; m.visible = c !== undefined; if (m.visible) m.material = matCarta(c); });
      const yo = window.pe?.red?.id || 'yo';
      asientos.forEach((s, i) => { const a = e?.ap[i]; const hay = !!a && a.id !== yo; if (hay && s.n !== a.n) { G.remove(s.p.g); const np = crearPersona({ ...aspecto(a.n.length / 13), arriba: azar(['camisa', 'chaqueta', 'vestido', 'traje']) }); np.g.position.copy(s.p.g.position); np.g.rotation.y = s.p.g.rotation.y; G.add(np.g); s.p = np; s.n = a.n; }
        s.p.g.visible = hay; const cartas = a && a.en && !a.fu && e.fase !== 'espera';
        s.cs.forEach((m, k) => { m.visible = !!cartas; if (cartas) { const c = Array.isArray(a.c) ? a.c[k] : -1; m.material = c >= 0 ? matCarta(c) : dorso; } }); });
      // el bote en fichas
      let resto = e ? e.bote : 0, n = 0; pilas.count = 0;
      for (const [d, k] of [[500, 3], [100, 2], [25, 1], [5, 0], [1000, 4]].sort((a, b) => b[0] - a[0])) { let q = Math.min(12, Math.floor(resto / d)); resto -= q * d; const px = mx + .45 + (n % 3) * .1, pz = mz + .3 + Math.floor(n / 3) * .1; for (let j = 0; j < q && pilas.count < 60; j++) { mt.makeTranslation(px, y + .008 + j * .017, pz); pilas.setMatrixAt(pilas.count, mt); pilas.setColorAt(pilas.count, col.setHex(COL[k])); pilas.count++; } if (q) n++; }
      pilas.count = Math.min(pilas.count, 60); pilas.instanceMatrix.needsUpdate = true; if (pilas.instanceColor) pilas.instanceColor.needsUpdate = true;
      if (!e) pilas.count = 0;
    },
  };
}
