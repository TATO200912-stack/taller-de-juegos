// El Gran Casino: tragaperras, ruleta y blackjack. Se juega con euros de verdad; la banca gana un poco a la larga.
import { euros, azar } from './base.js';
import { P, aviso, pagar, cobrar } from './estado.js';
import { abrir, UI } from './ui.js';
import { sonido } from './audio.js';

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
