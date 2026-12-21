// Salir: la barra y la pista de NOVA, los retos de baile con apuestas entre amigos, la zona VIP, la Boutique y el 24 horas.
// También pone el ambiente (cola en la puerta, focos móviles, ecualizador, gente pidiendo en la barra) y la mesa de póker del casino.
import * as THREE from 'three';
import { euros, azar } from './base.js';
import { P, aviso, pagar, cobrar, nivel, NIVELES } from './estado.js';
import { abrir, cerrar, tienda, UI } from './ui.js';
import { BPM, sonido } from './audio.js';
import { crearPersona, aspecto } from './gente.js';
import { retrato } from './iconos.js';
import { mesaPoker, poker, crearCasino3D } from './casino.js';

export const fama = (v, motivo) => { const antes = nivel(); P.fama += v; if (motivo) aviso(`+${Math.round(v)} de fama · ${motivo}`, 2.2, 'fiesta'); if (nivel() > antes) { aviso(`¡Ahora eres <b>${NIVELES[nivel()][1]}</b>!`, 3.5, 'fiesta'); sonido('meta'); window.dispatchEvent(new CustomEvent('hito', { detail: `ya es ${NIVELES[nivel()][1]}` })); } window.dispatchEvent(new CustomEvent('meta', { detail: 'fama' })); };
const multEstilo = () => 1 + P.estilo / 25;

/* ---------- barra de NOVA ---------- */
export function barra(red) {
  tienda('La barra', 'Invitar a una ronda te hace muy popular. Si tus amigos están en NOVA, también la disfrutan.', [
    { id: 'agua', n: 'Agua', i: '', precio: 3, txt: '+15 de energía', compra: () => { P.energia = Math.min(100, P.energia + 15); } },
    { id: 'refresco', n: 'Refresco con hielo', i: '', precio: 6, txt: '+30 de energía', compra: () => { P.energia = Math.min(100, P.energia + 30); } },
    { id: 'coctel', n: 'Cóctel de la casa', i: '', precio: 18, txt: '+6 de fama y +10 de energía', compra: () => { P.energia = Math.min(100, P.energia + 10); fama(6 * multEstilo(), 'Cóctel'); } },
    { id: 'ronda', n: 'Ronda para toda la sala', i: '', precio: 250, txt: '+45 de fama. Todo el mundo te conoce.', compra: () => { fama(45 * multEstilo(), 'Has invitado a una ronda'); red?.ronda(); } },
    { id: 'botella', n: 'Botella con bengalas', i: '', precio: 1200, txt: '+260 de fama. Te la sacan con bengalas.', ok: () => P.fama >= 150 || 'Solo para gente Popular', compra: () => { fama(260 * multEstilo(), 'Botella con bengalas'); red?.hito('ha pedido una botella con bengalas en NOVA'); } },
  ], pagar);
}

/* ---------- el minijuego de ritmo (base de la pista y de los retos) ---------- */
const azarS = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** Momentos de las notas: con la misma semilla, todos los amigos bailan la misma canción. */
export function patron(semilla, N = 20) { const r = azarS(semilla), paso = 60 / BPM, L = [2]; for (let i = 1; i < N; i++) L.push(L[i - 1] + paso * [1, 1, .5, .5, 1, 2][r() * 6 | 0]); return L; }
export const puntosMax = (N) => { let s = 0; for (let c = 1; c <= N; c++) s += 3 + Math.min(c, 10) * .3; return Math.round(s); };
/** Puntos de un bailarín de la máquina con esa habilidad (0-1). */
export function puntosBot(hab, N, r = Math.random) { let p = 0, combo = 0; for (let i = 0; i < N; i++) { const x = r(); if (x < hab) { combo++; p += 3 + Math.min(combo, 10) * .3; } else if (x < hab + (1 - hab) * .6) { combo = 0; p += 1.5; } else combo = 0; } return Math.round(p); }
/**
 * op: { titulo, sub, semilla, N, rivales: [{ n, hab }] (de la máquina, se ven en directo), amigos: [nombres] (bailan en su pantalla),
 *       alFin(puntos, max, cancelado) }. Si se cierra a medias, alFin recibe lo que llevaba.
 */
export function ritmo(op = {}) {
  estiloFiesta();
  const N = op.N || 20, max = puntosMax(N), semilla = op.semilla ?? (Math.random() * 1e9 | 0), notas = patron(semilla, N).map((t) => ({ t, hecha: false }));
  const riv = (op.rivales || []).map((r) => ({ ...r, p: 0, combo: 0, sig: 0, az: azarS(semilla + r.n.length * 977) }));
  const lado = riv.length || op.amigos?.length ? `<div class="rtLado">${riv.map((r, k) => `<div class="rtR" data-r="${k}">${retrato(r.n)}<div class="rtRi"><b>${r.n}</b><div class="rtB"><i></i></div></div></div>`).join('')}${(op.amigos || []).map((n) => `<div class="rtR">${retrato(n)}<div class="rtRi"><b>${n}</b><small>Baila en su pantalla</small></div></div>`).join('')}</div>` : '';
  const p = abrir('baile', `<h2>${op.titulo || '¡A bailar!'}</h2><p class="sub">${op.sub || 'Pulsa <b>Espacio</b> (o haz clic) cuando la bola llegue al círculo.'}</p>
    <div class="rtCaja">${lado}<div class="rtCentro"><div class="pistaBaile"><div class="blanco"></div></div><div class="juicio"></div><div class="rtYo"><span>Tú</span><div class="rtB yo"><i></i></div><b class="rtP">0</b></div></div></div><div class="barra"><i></i></div>`, 'tiendaP baileP');
  const pista = p.querySelector('.pistaBaile'), juicio = p.querySelector('.juicio'), t0 = performance.now(); let puntos = 0, combo = 0, fin = false;
  notas.forEach((n) => { n.el = document.createElement('div'); n.el.className = 'nota'; pista.append(n.el); });
  const di = (txt, c) => { juicio.textContent = txt; juicio.className = 'juicio ' + c; };
  const marca = () => { p.querySelector('.rtB.yo i').style.width = Math.min(100, puntos / max * 100) + '%'; p.querySelector('.rtP').textContent = Math.round(puntos); };
  const pulsa = () => { if (fin) return; const t = (performance.now() - t0) / 1000, n = notas.find((q) => !q.hecha && Math.abs(q.t - t) < .3); if (!n) { combo = 0; di('¡Fuera de ritmo!', 'f'); return; }
    n.hecha = true; n.el.remove(); const e = Math.abs(n.t - t); if (e < .08) { combo++; puntos += 3 + Math.min(combo, 10) * .3; di(combo > 3 ? `¡Perfecto! x${combo}` : '¡Perfecto!', 'p'); sonido('tic'); } else { combo = 0; puntos += 1.5; di('Bien', 'b'); } marca(); };
  const tecla = (e) => { if (e.code === 'Space') { e.preventDefault(); pulsa(); } };
  addEventListener('keydown', tecla); pista.onpointerdown = pulsa;
  const acabar = (cancelado) => { if (fin) return; fin = true; removeEventListener('keydown', tecla); const f = puntos / max;
    if (cancelado) return op.alFin?.(Math.round(puntos), max, true);
    di(f > .55 ? '¡La pista es tuya!' : f > .3 ? '¡Bien bailado!' : 'Te falta práctica', f > .3 ? 'p' : 'b'); setTimeout(() => op.alFin?.(Math.round(puntos), max, false), 900); };
  const vuelta = () => {
    if (UI.abierto !== 'baile' || !p.isConnected) return acabar(true);
    const t = (performance.now() - t0) / 1000;
    for (const n of notas) if (!n.hecha) { const x = 70 + (n.t - t) * 330; n.el.style.left = x + 'px'; n.el.style.display = x > 560 ? 'none' : ''; if (t - n.t > .3) { n.hecha = true; n.el.remove(); combo = 0; di('Fallo', 'f'); } }
    for (const [k, r] of riv.entries()) { while (r.sig < N && notas[r.sig].t <= t) { const x = r.az(); if (x < r.hab) { r.combo++; r.p += 3 + Math.min(r.combo, 10) * .3; } else if (x < r.hab + (1 - r.hab) * .6) { r.combo = 0; r.p += 1.5; } else r.combo = 0; r.sig++; } const b = p.querySelector(`[data-r="${k}"] .rtB i`); if (b) b.style.width = Math.min(100, r.p / max * 100) + '%'; }
    p.querySelector('.barra i').style.width = Math.min(100, t / (notas[N - 1].t + .5) * 100) + '%';
    if (t > notas[N - 1].t + .6) return acabar(false);
    requestAnimationFrame(vuelta);
  };
  vuelta();
  return { rivales: riv, pulsa };
}

/* ---------- la pista: bailar por libre ---------- */
export function bailar(alAcabar) {
  if (P.energia < 12) return aviso('Estás reventado: bebe algo o vete a dormir', 2.4, 'mal');
  ritmo({ alFin: (puntos, max, cancelado) => { if (cancelado) return; const f = Math.round(puntos * multEstilo() * (P.vipHoy === P.dia ? 1.6 : 1)); P.energia = Math.max(0, P.energia - 10);
    cerrar(); fama(f, 'Has bailado'); window.dispatchEvent(new CustomEvent('meta', { detail: 'bailar' })); alAcabar?.(); } });
}

/* =====================================================================================================
   RETOS DE BAILE con votación del público y APUESTAS ENTRE AMIGOS.
   Quien monta el reto hace de árbitro: recoge entradas, apuestas, puntos y votos, y reparte. Sin amigos,
   bailan contra ti los mejores de la pista y apuestan los de alrededor.
   ===================================================================================================== */
const BAILARINES = [{ n: 'Vane', hab: .5 }, { n: 'Kiko', hab: .58 }, { n: 'Yeray', hab: .66 }, { n: 'Sheila', hab: .72 }, { n: 'Rocío', hab: .78 }, { n: 'Dani B.', hab: .84 }];
const PUBLICO = ['Marta', 'Josete', 'Inés', 'Lucas', 'Nuria', 'Chema', 'Alba', 'Rafa', 'Celia', 'Óscar'];
const MODOS = { duelo: { n: 'Duelo', d: 'Uno contra uno', plazas: 2 }, grupo: { n: 'Batalla en grupo', d: 'Hasta seis en la pista', plazas: 6 } };
const ENTRADAS = [0, 20, 50, 100], FICHAS_AP = [10, 25, 100, 500];
const TOPE_APUESTA_SOLO = 100, TOPE_APUESTA = 1000, NOTAS_RETO = 24;

export function crearRetos({ red = () => window.pe?.red, cartera = { pagar, cobrar }, nombre = () => P.nombre || 'Tú', conUI = true, escuchar = true, rnd = Math.random, ritmoF = ritmo, minuto = () => P.dia * 1440 + P.hora } = {}) {
  const S = { r: null, org: false, ultimo: 0, envT: 0, enfria: -1, pagado: {}, cobrados: new Set(), bailado: null, votado: null, ap: 25, modo: 'duelo', entrada: 20, npcT: 0, votoT: 0, avisados: new Set() };
  const ahora = () => performance.now() / 1000, miId = () => red()?.id || 'yo';
  const amigos = () => { const r = red(); return r && r.fiesta && r.n > 0 ? r : null; };
  const enviar = (d, a) => { const r = amigos(); if (r) r.fiesta(d, a); };
  const avisa = (t, k = 'fiesta', s = 2.8) => { if (conUI) aviso(t, s, k); };
  const yoEn = (r = S.r) => (r ? r.bail.findIndex((b) => b.id === miId()) : -1);
  const total = (r = S.r) => r.apu.reduce((s, a) => s + a.v, 0);
  const tope = () => (amigos() ? TOPE_APUESTA : TOPE_APUESTA_SOLO);
  const mio = (r = S.r) => r.apu.filter((a) => a.id === miId()).reduce((s, a) => s + a.v, 0);
  const pagaYo = (rid, v, motivo) => { if (!cartera.pagar(v, motivo)) return false; S.pagado[rid] = (S.pagado[rid] || 0) + v; return true; };
  const devuelve = (rid, v, txt) => { const ya = S.pagado[rid] || 0; v = Math.min(v, ya); if (v <= 0) return; S.pagado[rid] = ya - v; cartera.cobrar(v, 'Te lo devuelven'); if (txt) avisa(txt, 'mal'); };

  /* --- árbitro --- */
  const limpio = (r) => ({ ...r, bail: r.bail.map(({ hab, ...b }) => b) });
  function difundir() { S.envT = 1; if (S.org && amigos()) enviar({ k: 'rb-estado', r: limpio(S.r) }); repinta(); }
  function montar(modo, entrada) {
    if (S.r) return avisa('Ya hay una batalla en marcha', 'mal');
    if (P.energia < 12) return avisa('Estás reventado: bebe algo antes de bailar', 'mal');
    if (minuto() < S.enfria) return avisa(`El DJ: «Dame un respiro, otra batalla dentro de ${Math.ceil(S.enfria - minuto())} minutos»`, 'mal');
    const id = 'r' + (rnd() * 1e9 | 0).toString(36);
    if (!amigos()) entrada = Math.min(entrada, 50);
    if (entrada > 0 && !pagaYo(id, entrada, 'Entrada del reto')) return;
    S.org = true; S.npcT = 1.5; S.bailado = null; S.votado = null;
    S.r = { id, org: miId(), orgN: nombre(), modo, entrada, semilla: rnd() * 1e9 | 0, N: NOTAS_RETO, fase: 'abierto', t: amigos() ? 20 : 8, bail: [{ id: miId(), n: nombre(), p: null, votos: 0 }], apu: [], res: null };
    S.enfria = minuto() + (amigos() ? 25 : 60); sonido('meta');
    if (amigos()) red()?.hito?.(`monta una batalla de baile en NOVA (${MODOS[modo].n.toLowerCase()}): habla con el DJ para bailar o apostar`);
    difundir();
  }
  function rivalesMaquina() {
    const r = S.r, quiero = r.modo === 'duelo' ? 2 : Math.max(4, Math.min(6, r.bail.length));
    const libres = BAILARINES.filter((b) => !r.bail.some((x) => x.n === b.n)), base = Math.min(libres.length - 1, nivel());
    while (r.bail.length < quiero && libres.length) { const k = Math.max(0, Math.min(libres.length - 1, base + (rnd() * 3 | 0) - 1)); const b = libres.splice(k, 1)[0]; r.bail.push({ id: 'npc-' + b.n, n: b.n, bot: true, hab: b.hab, p: null, votos: 0 }); }
  }
  function npcApuesta() {
    const r = S.r; if (r.apu.filter((a) => a.id.startsWith('npc')).length >= 6) return;
    // el público apuesta algo más por quien parece mejor (habilidad o fama)
    const fav = r.bail.map((b) => (b.bot ? b.hab : .45 + Math.min(.4, P.fama / 2000))), por = rnd() < .6 ? fav.indexOf(Math.max(...fav)) : Math.floor(rnd() * r.bail.length);
    r.apu.push({ id: 'npc-' + r.apu.length, n: azar(PUBLICO), por, v: [5, 10, 15, 20, 25][rnd() * 5 | 0] }); // poco dinero: el reto no debe dar más que la reventa
  }
  function resolver() {
    const r = S.r, max = puntosMax(r.N), votos = r.bail.reduce((s, b) => s + b.votos, 0) || 1;
    const nota = r.bail.map((b, i) => ({ i, v: .6 * ((b.p || 0) / max) + .4 * (b.votos / votos) })).sort((a, b) => b.v - a.v), g = nota[0].i;
    const pagos = {}, suma = (id, v) => { if (id.startsWith('npc')) return; pagos[id] = (pagos[id] || 0) + Math.floor(v); };
    if (r.entrada > 0) suma(r.bail[g].id, r.entrada * r.bail.length);
    const pool = total(r), aG = r.apu.filter((a) => a.por === g), sG = aG.reduce((s, a) => s + a.v, 0);
    if (pool > 0) { if (sG > 0) for (const a of aG) suma(a.id, a.v / sG * pool); else for (const a of r.apu) suma(a.id, a.v); }
    r.res = { orden: nota.map((x) => x.i), pagos, cuota: sG ? pool / sG : 0 };
  }
  function tickArbitro(dt) {
    const r = S.r; r.t -= dt; let cambio = false;
    if ((r.fase === 'abierto' || r.fase === 'cuenta') && (S.npcT -= dt) <= 0) { S.npcT = .8 + rnd() * 1.6; if (!amigos() && r.bail.length < 2) rivalesMaquina(); if (r.bail.length > 1) { npcApuesta(); cambio = true; } }
    if (r.fase === 'abierto' && r.t <= 0) { rivalesMaquina(); r.fase = 'cuenta'; r.t = 3.5; cambio = true; sonido('mensaje'); }
    else if (r.fase === 'cuenta' && r.t <= 0) { const T = patron(r.semilla, r.N); r.fase = 'baile'; r.t = T[T.length - 1] + 7; cambio = true; }
    else if (r.fase === 'baile') {
      if (r.bail.every((b) => b.bot || b.p !== null) || r.t <= 0) { for (const b of r.bail) if (b.bot) b.p = puntosBot(b.hab, r.N, azarS(r.semilla + b.n.length * 977)); else if (b.p === null) b.p = 0; r.fase = 'votos'; r.t = 8; S.votoT = 0; cambio = true; }
    } else if (r.fase === 'votos') {
      const max = puntosMax(r.N); if ((S.votoT -= dt) <= 0) { S.votoT = .25; const w = r.bail.map((b) => Math.exp(4 * (b.p || 0) / max) * (b.bot ? 1 : 1 + P.estilo / 40)), s = w.reduce((a, b) => a + b, 0); let x = rnd() * s, k = 0; while ((x -= w[k]) > 0 && k < w.length - 1) k++; r.bail[k].votos++; cambio = true; }
      if (r.t <= 0) { resolver(); r.fase = 'fin'; r.t = 9; cambio = true; aplicarFin(r); if (amigos()) enviar({ k: 'rb-fin', id: r.id, res: r.res, bail: limpio(r).bail }); }
    } else if (r.fase === 'fin' && r.t <= 0) { S.r = null; S.org = false; repinta(); return; }
    if (cambio) difundir(); else if ((S.envT -= dt) <= 0) difundir();
  }
  /** Cobros y fama al acabar (cada uno se cobra lo suyo). */
  function aplicarFin(r) {
    if (S.cobrados.has(r.id)) return; S.cobrados.add(r.id); delete S.pagado[r.id];
    const yo = miId(), v = r.res.pagos[yo] || 0, g = r.bail[r.res.orden[0]], soy = yoEn(r);
    if (v > 0) cartera.cobrar(v, 'Batalla de baile');
    if (soy >= 0) { P.energia = Math.max(0, P.energia - 10); if (g.id === yo) { if (conUI) fama(40 * multEstilo(), '¡Has ganado la batalla de baile!'); sonido('gordo'); window.dispatchEvent(new CustomEvent('hito', { detail: 'ha ganado una batalla de baile en NOVA' })); } else if (conUI) fama(10 * multEstilo(), 'Batalla de baile'); }
    else if (v > 0) avisa(`Gana <b>${g.n}</b>: cobras <b>${euros(v)}</b> de tu apuesta`, 'bien');
    if (conUI) window.dispatchEvent(new CustomEvent('meta', { detail: 'bailar' }));
    FIESTA?.celebra(g);
    repinta();
  }

  /* --- mensajes --- */
  function recibir(de, n, d) {
    if (typeof d === 'string') try { d = JSON.parse(d); } catch { return; }
    if (!d || typeof d.k !== 'string' || !d.k.startsWith('rb-')) return;
    const yo = miId();
    if (d.k === 'rb-estado') { if (S.org || de === yo || !d.r || !Array.isArray(d.r.bail)) return; const nuevo = !S.r || S.r.id !== d.r.id; S.r = d.r; S.ultimo = ahora();
      if (nuevo && d.r.fase === 'abierto' && !S.avisados.has(d.r.id)) { S.avisados.add(d.r.id); S.bailado = null; S.votado = null; avisa(`<b>${d.r.orgN}</b> monta una batalla de baile en NOVA. Habla con el DJ para bailar o apostar.`, 'fiesta', 4); sonido('mensaje'); }
      if (d.r.fase === 'baile' && yoEn() >= 0 && S.bailado !== d.r.id) bailarReto(); repinta(); return; }
    if (d.k === 'rb-fin') { if (S.org || !S.r || S.r.id !== d.id || !d.res) return; S.r.res = d.res; S.r.bail = d.bail || S.r.bail; S.r.fase = 'fin'; S.r.t = 9; S.ultimo = ahora(); aplicarFin(S.r); return; }
    if (d.k === 'rb-devuelve') { if (S.r && de === S.r.org) devuelve(d.id, +d.v || 0, d.txt ? String(d.txt).slice(0, 80) : ''); repinta(); return; }
    if (!S.org || !S.r || d.id !== S.r.id) return;
    const r = S.r, nom = String(n || 'Amigo').slice(0, 16);
    if (d.k === 'rb-unir') { const ok = r.fase === 'abierto' && r.bail.length < MODOS[r.modo].plazas && !r.bail.some((b) => b.id === de); if (ok) { r.bail.push({ id: de, n: nom, p: null, votos: 0 }); difundir(); } else enviar({ k: 'rb-devuelve', id: r.id, v: r.entrada, txt: 'Ya no quedan plazas en la batalla' }, de); return; }
    if (d.k === 'rb-apuesta') { const v = Math.floor(+d.v || 0), por = d.por | 0, ya = r.apu.filter((a) => a.id === de).reduce((s, a) => s + a.v, 0);
      if ((r.fase === 'abierto' || r.fase === 'cuenta') && por >= 0 && por < r.bail.length && v > 0 && ya + v <= TOPE_APUESTA) { r.apu.push({ id: de, n: nom, por, v }); difundir(); } else enviar({ k: 'rb-devuelve', id: r.id, v, txt: 'Apuesta no aceptada: ya está cerrada' }, de); return; }
    if (d.k === 'rb-puntos') { const b = r.bail.find((x) => x.id === de); if (b && r.fase === 'baile' && b.p === null) { b.p = Math.max(0, Math.min(puntosMax(r.N), Math.round(+d.p || 0))); difundir(); } return; }
    if (d.k === 'rb-voto') { r.votaron = r.votaron || []; if (r.fase !== 'votos' || r.bail.some((b) => b.id === de) || r.votaron.includes(de)) return; const k = d.por | 0; if (r.bail[k]) { r.bail[k].votos += 3; r.votaron.push(de); difundir(); } }
  }
  if (escuchar && typeof addEventListener === 'function') addEventListener('red-fiesta', (e) => recibir(e.detail?.de, e.detail?.n, e.detail?.d));

  /* --- lo que hace el jugador --- */
  function unirme() { const r = S.r; if (!r || r.fase !== 'abierto' || yoEn() >= 0) return; if (P.energia < 12) return avisa('Estás reventado: bebe algo antes de bailar', 'mal'); if (r.entrada > 0 && !pagaYo(r.id, r.entrada, 'Entrada del reto')) return; enviar({ k: 'rb-unir', id: r.id }, r.org); avisa('Te apuntas a la batalla. ¡Calienta!', 'fiesta'); }
  function apostar(por, v) {
    const r = S.r; if (!r || !(r.fase === 'abierto' || r.fase === 'cuenta')) return;
    if (mio() + v > tope()) return avisa(`Como mucho ${euros(tope())} por batalla`, 'mal');
    if (!pagaYo(r.id, v, 'Apuesta de baile')) return; sonido('tic');
    r.apu.push({ id: miId(), n: nombre(), por, v });
    if (S.org) difundir(); else { enviar({ k: 'rb-apuesta', id: r.id, por, v }, r.org); repinta(); }
  }
  function votar(por) { const r = S.r; if (!r || r.fase !== 'votos' || yoEn() >= 0 || S.votado === r.id) return; S.votado = r.id; enviar({ k: 'rb-voto', id: r.id, por }, r.org); sonido('tic'); repinta(); }
  function bailarReto() {
    const r = S.r; S.bailado = r.id; const yo = miId();
    const rivales = r.bail.filter((b) => b.id !== yo && b.bot).map((b) => ({ n: b.n, hab: b.hab ?? .6 })), gente = r.bail.filter((b) => b.id !== yo && !b.bot).map((b) => b.n);
    ritmoF({ titulo: MODOS[r.modo].n + ' en NOVA', sub: 'Misma canción para todos y luego vota el público. <b>Espacio</b> cuando la bola llegue al círculo.', semilla: r.semilla, N: r.N, rivales, amigos: gente,
      alFin: (p) => { if (!S.r || S.r.id !== r.id) return; if (S.org) { const b = S.r.bail.find((x) => x.id === yo); if (b && b.p === null) b.p = p; difundir(); } else enviar({ k: 'rb-puntos', id: r.id, p }, r.org); if (conUI && UI.abierto === 'baile') panel(); } });
  }
  function tick(dt) {
    if (S.org && S.r) { const antes = S.r.fase; tickArbitro(dt); if (S.r && antes === 'cuenta' && S.r.fase === 'baile' && S.bailado !== S.r.id && yoEn() >= 0) bailarReto(); }
    else if (S.r && ahora() - S.ultimo > (S.r.fase === 'fin' ? 10 : 7)) { // el árbitro se ha ido: cada uno recupera lo suyo
      if (S.r.fase !== 'fin') devuelve(S.r.id, S.pagado[S.r.id] || 0, 'La batalla se ha suspendido: te devuelven lo que pusiste');
      S.r = null; repinta();
    }
    if (conUI && UI.abierto === 'reto' && S.r) { const e = document.querySelector('.rtT'); if (e) e.textContent = Math.max(0, Math.ceil(S.r.t)) + ' s'; }
  }

  /* --- pantalla --- */
  function repinta() { if (conUI && UI.abierto === 'reto') pinta(); }
  function panel() { if (!conUI) return; estiloFiesta(); abrir('reto', '<div class="rt"></div>', 'tiendaP retoP'); pinta(); }
  function pinta() {
    const raiz = document.querySelector('#panel .rt'); if (!raiz) return; const r = S.r;
    if (!r) {
      const amg = amigos() ? [...red().otros.values()].map((a) => a.obj?.n).filter(Boolean) : [];
      raiz.innerHTML = `<h2>Batalla de baile</h2><p class="sub">El DJ pincha la misma canción para todos, bailáis a la vez y el público vota. Quien gana se lleva las entradas; quien apuesta bien, el bote de las apuestas.</p>
        <div class="rtSec">Tipo de reto</div><div class="rtModos">${Object.entries(MODOS).map(([k, m]) => `<button class="${S.modo === k ? 'on' : ''}" data-modo="${k}"><b>${m.n}</b><small>${m.d}</small></button>`).join('')}</div>
        <div class="rtSec">Entrada para cada bailarín</div><div class="rtFichas">${ENTRADAS.filter((v) => amigos() || v <= 50).map((v) => `<button class="${S.entrada === v ? 'on' : ''}" data-en="${v}">${v ? euros(v) : 'Gratis'}</button>`).join('')}</div>
        <p class="rtNota">${amg.length ? `Tus amigos (${amg.join(', ')}) tendrán 20 segundos para apuntarse o apostar. Si falta gente, salen los mejores bailarines de la pista.` : 'Te retan los mejores bailarines de la pista y el público apuesta. Con amigos en la ciudad, bailáis y apostáis entre vosotros.'}</p>
        <div class="bts"><button data-a="montar">Montar la batalla${S.entrada ? ' · ' + euros(S.entrada) : ''}</button></div>`;
      raiz.querySelectorAll('[data-modo]').forEach((b) => { b.onclick = () => { S.modo = b.dataset.modo; pinta(); }; });
      raiz.querySelectorAll('[data-en]').forEach((b) => { b.onclick = () => { S.entrada = +b.dataset.en; pinta(); }; });
      raiz.querySelector('[data-a="montar"]').onclick = () => montar(S.modo, S.entrada);
      return;
    }
    const yo = miId(), soy = yoEn(), max = puntosMax(r.N), pool = total(r), votos = r.bail.reduce((s, b) => s + b.votos, 0) || 1, abiertas = r.fase === 'abierto' || r.fase === 'cuenta';
    const FASE = { abierto: 'Apuntándose y apostando', cuenta: 'Empieza en', baile: 'Bailando', votos: 'Vota el público', fin: 'Resultado' }[r.fase];
    const ganador = r.res ? r.res.orden[0] : -1, puesto = (i) => (r.res ? r.res.orden.indexOf(i) + 1 : 0), quien = (b) => (b.id === yo ? 'Tú' : b.n);
    const tarjetas = r.bail.map((b, i) => { const ap = r.apu.filter((a) => a.por === i).reduce((s, a) => s + a.v, 0), cuota = ap ? pool / ap : 0;
      return `<div class="rtTj ${i === ganador ? 'gana' : ''} ${b.id === yo ? 'yo' : ''}">${i === ganador ? '<div class="rtCor">★</div>' : ''}${retrato(quien(b))}<b>${quien(b)}</b><small>${b.bot ? 'De la pista' : b.id === r.org ? 'Monta el reto' : 'Amigo'}</small>
        ${b.p !== null && b.p !== undefined && r.fase !== 'abierto' ? `<div class="rtFila"><span>Ritmo</span><div class="rtB"><i style="width:${Math.min(100, b.p / max * 100)}%"></i></div><em>${b.p}</em></div>` : r.fase === 'baile' ? '<div class="rtFila"><span>Bailando...</span></div>' : ''}
        ${r.fase === 'votos' || r.fase === 'fin' ? `<div class="rtFila"><span>Votos</span><div class="rtB v"><i style="width:${b.votos / votos * 100}%"></i></div><em>${b.votos}</em></div>` : ''}
        <div class="rtAp">${ap ? `Apostado ${euros(ap)} · paga x${cuota.toFixed(1).replace('.', ',')}` : 'Sin apuestas'}</div>
        ${abiertas ? `<button class="rtBt" data-ap="${i}">Apostar ${euros(S.ap)}</button>` : ''}${r.fase === 'votos' && soy < 0 && S.votado !== r.id ? `<button class="rtBt v" data-voto="${i}">Votar</button>` : ''}
        ${puesto(i) ? `<div class="rtPu">${puesto(i)}º</div>` : ''}</div>`; }).join('');
    const mis = r.apu.filter((a) => a.id === yo), cobro = r.res?.pagos?.[yo] || 0;
    raiz.innerHTML = `<div class="rtCab"><h2>${MODOS[r.modo].n}</h2><span class="rtFase">${FASE} <b class="rtT">${Math.max(0, Math.ceil(r.t))} s</b></span></div>
      <p class="sub">Lo monta <b>${r.org === yo ? 'tú' : r.orgN}</b>${r.entrada ? ` · entrada ${euros(r.entrada)} (para quien gane: ${euros(r.entrada * r.bail.length)})` : ' · sin entrada'} · apuestas en juego: <b>${euros(pool)}</b></p>
      <div class="rtTjs">${tarjetas}</div>
      ${abiertas ? `<div class="rtSec">Tu apuesta (como mucho ${euros(tope())} por batalla; llevas ${euros(mio())})</div><div class="rtFichas">${FICHAS_AP.map((v) => `<button class="${S.ap === v ? 'on' : ''}" data-fi="${v}">${euros(v)}</button>`).join('')}</div>` : ''}
      ${mis.length ? `<p class="rtNota">Has apostado ${mis.map((a) => `${euros(a.v)} por ${r.bail[a.por]?.id === yo ? 'ti' : r.bail[a.por]?.n}`).join(', ')}.</p>` : ''}
      ${r.fase === 'fin' ? `<p class="rtRes">Gana <b>${r.bail[ganador].id === yo ? 'tú' : r.bail[ganador].n}</b>${cobro ? ` · cobras <b class="bien">${euros(cobro)}</b>` : mis.length ? ' · esta vez no aciertas' : ''}</p>` : ''}
      ${r.fase === 'abierto' && soy < 0 && r.bail.length < MODOS[r.modo].plazas && r.org !== yo ? `<div class="bts"><button data-a="unir">Bailar en el reto${r.entrada ? ' · ' + euros(r.entrada) : ''}</button></div>` : ''}
      ${r.fase === 'baile' && soy >= 0 && S.bailado !== r.id ? '<div class="bts"><button data-a="bailar">¡A la pista!</button></div>' : ''}`;
    raiz.querySelectorAll('[data-ap]').forEach((b) => { b.onclick = () => apostar(+b.dataset.ap, S.ap); });
    raiz.querySelectorAll('[data-fi]').forEach((b) => { b.onclick = () => { S.ap = +b.dataset.fi; pinta(); }; });
    raiz.querySelectorAll('[data-voto]').forEach((b) => { b.onclick = () => votar(+b.dataset.voto); });
    raiz.querySelector('[data-a="unir"]')?.addEventListener('click', unirme);
    raiz.querySelector('[data-a="bailar"]')?.addEventListener('click', bailarReto);
  }
  return { S, recibir, tick, montar, unirme, apostar, votar, panel, get activo() { return S.r; } };
}

/* =====================================================================================================
   AMBIENTE: cola en la puerta de NOVA, gente pidiendo en la barra, focos móviles, ecualizador, bailarines
   del reto con su foco y confeti para quien gana.
   ===================================================================================================== */
function crearAmbiente({ R, ciudad }) {
  const anim = [], D = R.disco, cx = D.cx, cz = D.cz, col = new THREE.Color();
  const persona = (A, x, z, giro, G) => { const p = crearPersona(A); p.g.position.set(x, 0, z); p.g.rotation.y = giro; G.add(p.g); return p; };
  // cola en la puerta de NOVA (de 22:00 a 05:00), detrás de la cuerda; más larga cuanto más famoso eres
  const cola = []; if (ciudad?.G) for (let i = 0; i < 8; i++) { const p = persona({ ...aspecto(), arriba: azar(['camisa', 'chaqueta', 'vestido', 'top', 'camiseta']) }, -18.3 + i * .82, 6.86 + (Math.random() - .5) * .1, -Math.PI / 2 + (Math.random() - .5) * .5, ciudad.G); p.i = i; p.g.position.y = .15; cola.push(p); }
  let colaT = 0;
  anim.push((dt, t, beat, zona) => { const h = P.hora / 60, vis = zona === 'calle' && (h >= 22 || h < 5), largo = 4 + Math.min(4, Math.floor(P.fama / 250));
    for (const p of cola) { p.g.visible = vis && p.i < largo; if (p.g.visible) p.animar(0, 0, .1 + (p.i % 3) * .04, t + p.i * 1.3); }
    if (vis && (colaT += dt) > 14) { colaT = 0; cola.push(cola.shift()); cola.forEach((p, i) => { p.i = i; p.g.position.x = -18.3 + i * .82; }); } });
  // gente pidiendo en la barra (entre los taburetes)
  [-.35, 2.25, 4.85].forEach((z, k) => { const p = persona({ ...aspecto(), arriba: azar(['camisa', 'top', 'chaqueta', 'camiseta']) }, cx + 9.45, cz + z, Math.PI / 2 + (k - 1) * .2, D.G); anim.push((dt, t) => p.animar(0, 0, .15, t * .9 + k)); });
  // focos móviles (haces de luz) colgados de la estructura
  const conoG = new THREE.ConeGeometry(.75, 4.4, 24, 1, true).translate(0, -2.2, 0), focos = [];
  for (const [x, z] of [[-4.8, -3], [4.8, -3], [-4.8, 5], [4.8, 5]]) {
    const m = new THREE.Mesh(conoG, new THREE.MeshBasicMaterial({ color: 0xff2ad8, transparent: true, opacity: .1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); m.position.set(cx + x, 5.05, cz + z); D.G.add(m); focos.push(m);
    const cab = new THREE.Mesh(new THREE.CylinderGeometry(.16, .2, .32, 12), new THREE.MeshStandardMaterial({ color: 0x18181c, metalness: .6, roughness: .4 })); cab.position.set(cx + x, 5.05, cz + z); D.G.add(cab);
  }
  anim.push((dt, t, beat, zona) => { if (zona !== 'disco') return; focos.forEach((m, i) => { m.rotation.z = Math.sin(t * .7 + i * 1.6) * .4; m.rotation.x = Math.cos(t * .55 + i) * .3; m.material.color.setHSL((t * .05 + i * .25) % 1, 1, .55); m.material.opacity = .035 + beat * .05; }); });
  // ecualizador en la pared, detrás del DJ
  const EQ = 32, eq = new THREE.InstancedMesh(new THREE.BoxGeometry(.28, 1, .04), new THREE.MeshBasicMaterial({ toneMapped: false }), EQ), mt = new THREE.Matrix4(), alto = new Float32Array(EQ).fill(.3);
  for (let i = 0; i < EQ; i++) eq.setColorAt(i, col.setRGB(1, 1, 1));
  eq.position.set(cx, 0, cz - 10.9); D.G.add(eq);
  anim.push((dt, t, beat, zona) => { if (zona !== 'disco') return; for (let i = 0; i < EQ; i++) { const obj = .25 + Math.abs(Math.sin(i * .7 + t * 3.1) * Math.cos(i * .23 - t * 1.7)) * 1.6 * (.5 + beat * .7); alto[i] += (obj - alto[i]) * Math.min(1, dt * 12); mt.makeScale(1, alto[i], 1).setPosition((i - EQ / 2 + .5) * .36, 1.35 + alto[i] / 2, 0); eq.setMatrixAt(i, mt); eq.setColorAt(i, col.setHSL(.83 - alto[i] * .22, 1, .55).multiplyScalar(2.2)); } eq.instanceMatrix.needsUpdate = true; eq.instanceColor.needsUpdate = true; });
  // bailarines de la máquina del reto, con su foco
  const rivales = [], focoReto = new THREE.Mesh(new THREE.ConeGeometry(1.6, 5.4, 24, 1, true).translate(0, -2.7, 0), new THREE.MeshBasicMaterial({ color: 0xfff0c8, transparent: true, opacity: .14, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  focoReto.position.set(cx, 5.4, cz + 1); focoReto.visible = false; D.G.add(focoReto);
  let clave = '';
  anim.push((dt, t, beat, zona, retos) => {
    const r = retos?.activo, bots = r && r.fase !== 'abierto' ? r.bail.filter((b) => b.bot) : [], k = r ? r.id + bots.map((b) => b.n).join() : '';
    if (k !== clave) { clave = k; for (const p of rivales) D.G.remove(p.g); rivales.length = 0;
      bots.forEach((b, i) => { const a = (i + .5) / bots.length * Math.PI * 2, x = Math.cos(a) * 1.7, z = Math.sin(a) * 1.3, p = persona({ ...aspecto(b.n.length / 9), arriba: azar(['top', 'camisa', 'chaqueta', 'sudadera']) }, cx + x, cz + 1 + z, Math.atan2(-x, -z), D.G); p.g.position.y = .06; rivales.push(p); }); }
    const baila = r && (r.fase === 'baile' || r.fase === 'cuenta' || r.fase === 'votos');
    rivales.forEach((p, i) => p.animar(0, 0, baila ? 1 : .3, t * (1.05 + i * .07) + i));
    focoReto.visible = !!baila && zona === 'disco'; if (focoReto.visible) focoReto.material.opacity = .1 + beat * .1;
  });
  // confeti para quien gana
  const NC = 400, cg = new THREE.BufferGeometry(), cp = new Float32Array(NC * 3), cc = new Float32Array(NC * 3), cv = new Float32Array(NC * 3);
  cg.setAttribute('position', new THREE.BufferAttribute(cp, 3)); cg.setAttribute('color', new THREE.BufferAttribute(cc, 3));
  const confeti = new THREE.Points(cg, new THREE.PointsMaterial({ size: .09, vertexColors: true, toneMapped: false })); confeti.visible = false; confeti.frustumCulled = false; D.G.add(confeti); let confT = 0;
  anim.push((dt) => { if (!confeti.visible) return; confT -= dt; for (let i = 0; i < NC; i++) { cv[i * 3 + 1] -= dt * 2.2; cp[i * 3] += cv[i * 3] * dt * .5; cp[i * 3 + 1] = Math.max(.02, cp[i * 3 + 1] + cv[i * 3 + 1] * dt * .35); cp[i * 3 + 2] += cv[i * 3 + 2] * dt * .5; } cg.attributes.position.needsUpdate = true; if (confT <= 0) confeti.visible = false; });
  function celebra() { for (let i = 0; i < NC; i++) { cp[i * 3] = cx + (Math.random() - .5) * 8; cp[i * 3 + 1] = 5 + Math.random() * 1.5; cp[i * 3 + 2] = cz + 1 + (Math.random() - .5) * 6; cv[i * 3] = (Math.random() - .5) * 2; cv[i * 3 + 1] = Math.random(); cv[i * 3 + 2] = (Math.random() - .5) * 2; col.setHSL(Math.random(), 1, .6).toArray(cc, i * 3); } cg.attributes.color.needsUpdate = true; confeti.visible = true; confT = 6; }
  return { actualizar: (dt, t, beat, zona, retos) => { for (const a of anim) a(dt, t, beat, zona, retos); }, celebra };
}

/* =====================================================================================================
   FIESTA: une lo de este archivo y la mesa de póker. juego.js debería llamar a crearFiesta({ R, ciudad, red })
   y añadir fiesta.sitios() y fiesta.actualizar(dt, t, beat, zona). Mientras no lo haga, se engancha sola (puente).
   ===================================================================================================== */
let FIESTA = null;
export function crearFiesta({ R, ciudad, red = () => window.pe?.red, auto = false } = {}) {
  if (FIESTA) { if (!auto) FIESTA.integrado = true; return FIESTA; }
  const amb = R?.disco ? crearAmbiente({ R, ciudad }) : null, casino3D = R?.casino ? crearCasino3D(R.casino) : null;
  const retos = crearRetos({ red }), pk = mesaPoker({ red });
  const amigoMesa = () => pk.mesasAbiertas()[0], dj = { x: R?.disco?.cx ?? 100, z: (R?.disco?.cz ?? 300) - 6.2 };
  FIESTA = {
    integrado: !auto, retos, poker: pk,
    sitios: () => [
      { zona: 'casino', x: 196, z: 306.5, r: 3.4, txt: () => (pk.sentado ? 'Volver a la mesa de póker' : 'Mesa de póker'), sub: () => { const m = amigoMesa(); return m ? `${m.n} tiene una mesa abierta: siéntate` : "Texas Hold'em con amigos o con clientes del casino"; }, usar: () => poker() },
      { zona: 'disco', x: dj.x, z: dj.z, r: 2.4, txt: () => (retos.activo ? 'Batalla de baile en marcha' : 'Hablar con el DJ'), sub: () => (retos.activo ? 'Baila, apuesta o vota' : 'Retos de baile y apuestas entre amigos'), usar: () => retos.panel() },
    ],
    actualizar(dt, t, beat, zona) { pk.tick(dt); retos.tick(dt); amb?.actualizar(dt, t, beat, zona, retos); casino3D?.actualizar(dt, t, pk.vista(), zona); },
    celebra: (g) => amb?.celebra(g),
  };
  return FIESTA;
}
// Puente: si juego.js aún no crea la fiesta, se engancha sola cuando el juego está listo (sitios a través de historia.sitios y bucle propio).
if (typeof window !== 'undefined') setTimeout(function puente() {
  if (FIESTA) return; const pe = window.pe; if (!pe || !pe.R || !pe.historia) return setTimeout(puente, 300);
  const f = crearFiesta({ R: pe.R, ciudad: pe.ciudad, red: () => pe.red, auto: true });
  const orig = pe.historia.sitios; if (typeof orig === 'function') pe.historia.sitios = (...a) => [...orig.apply(pe.historia, a), ...(f.integrado ? [] : f.sitios())];
  let ult = performance.now(); const vuelta = () => { const ah = performance.now(), dt = Math.min(.05, (ah - ult) / 1000); ult = ah; if (f.integrado) return; const t = ah / 1000; f.actualizar(dt, t, 1 - ((t * BPM / 60) % 1), pe.jugando ? P.zona : 'calle'); requestAnimationFrame(vuelta); }; requestAnimationFrame(vuelta);
}, 0);

let estiloHecho = false;
function estiloFiesta() {
  if (estiloHecho) return; estiloHecho = true;
  const st = document.createElement('style'); st.id = 'estilo-fiesta'; st.textContent = `
#panel.baileP{width:min(860px,94vw);max-width:94vw}
.rtCaja{display:flex;gap:16px;align-items:stretch}.rtCentro{flex:1;min-width:0}
.rtLado{display:flex;flex-direction:column;gap:8px;width:210px;flex:none;justify-content:center}
.rtR{display:flex;align-items:center;gap:10px;background:rgba(255,255,255,.06);border-radius:12px;padding:6px 10px}.rtR .retrato{width:36px;height:36px;font-size:15px;border-width:2px}
.rtRi{flex:1;min-width:0}.rtRi b{display:block;font-size:15px}.rtRi small{opacity:.6;font-size:12px}
.rtB{height:8px;border-radius:5px;background:rgba(255,255,255,.12);overflow:hidden;flex:1}.rtB i{display:block;height:100%;width:0;background:linear-gradient(90deg,#3ad8ff,#ff3aa8);transition:width .15s}.rtB.v i{background:linear-gradient(90deg,#ffd23a,#ff8a3a)}
.rtYo{display:flex;align-items:center;gap:10px;margin:2px auto 0;max-width:520px}.rtYo span{font-weight:600}.rtYo b{min-width:34px;text-align:right;color:var(--oro)}
#panel.retoP{width:min(900px,95vw);max-width:95vw}
.rtCab{display:flex;justify-content:space-between;align-items:baseline;margin-right:40px}.rtCab h2{margin:0}.rtFase{opacity:.85}.rtFase b{color:var(--oro);font-size:20px;margin-left:6px}
.rtSec{margin:14px 0 8px;font-weight:600;opacity:.8}
.rtModos{display:flex;gap:10px}.rtModos button{flex:1;display:flex;flex-direction:column;gap:2px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);color:#fff;border-radius:14px;padding:12px 14px;text-align:left;font:500 15px Fredoka}.rtModos button b{font-size:18px}.rtModos button small{opacity:.65}.rtModos button.on{border-color:var(--rosa);background:rgba(255,58,168,.18);box-shadow:0 0 0 1px var(--rosa)}
.rtFichas{display:flex;gap:8px;flex-wrap:wrap}.rtFichas button{border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.07);color:#fff;border-radius:22px;padding:8px 16px;font:600 15px Fredoka}.rtFichas button.on{background:var(--oro);color:#1a1020;border-color:var(--oro)}
.rtNota{font-size:14px;opacity:.7;margin:12px 0}
.rtTjs{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:10px;margin-top:6px}
.rtTj{position:relative;display:flex;flex-direction:column;align-items:center;gap:4px;background:linear-gradient(170deg,rgba(255,255,255,.08),rgba(255,255,255,.02));border:1px solid rgba(255,255,255,.1);border-radius:16px;padding:14px 12px 12px}
.rtTj .retrato{width:52px;height:52px;font-size:20px}.rtTj>b{font-size:17px}.rtTj>small{opacity:.6;margin-top:-3px}
.rtTj.yo{border-color:rgba(255,58,168,.6)}.rtTj.gana{border-color:var(--oro);box-shadow:0 0 0 1px var(--oro),0 0 26px rgba(255,210,58,.35)}
.rtCor{position:absolute;top:-14px;font-size:26px;color:var(--oro);text-shadow:0 0 12px rgba(255,210,58,.8)}
.rtFila{display:flex;align-items:center;gap:6px;width:100%;font-size:13px}.rtFila span{width:52px;opacity:.7}.rtFila em{font-style:normal;min-width:26px;text-align:right}
.rtAp{font-size:12px;opacity:.65;text-align:center}
.rtBt{border:0;border-radius:10px;padding:7px 12px;background:var(--rosa);color:#fff;font:600 14px Fredoka;width:100%}.rtBt.v{background:#e8a020}
.rtPu{position:absolute;top:8px;right:10px;font-weight:700;opacity:.8}
.rtRes{font-size:20px;text-align:center;margin:14px 0 4px}
`; document.head.append(st);
}

/* ---------- zona VIP ---------- */
export function vip(alEntrar) {
  if (P.vipHoy === P.dia) return alEntrar();
  const ok = P.fama >= 150 && P.estilo >= 12, precio = 400;
  const p = abrir('vip', `<div class="ficha"><div class="big"></div><h2>Zona VIP</h2><p class="sub">«Aquí solo entra gente conocida y bien vestida.»</p>
    <dl><dt>Fama (hace falta Popular)</dt><dd>${P.fama >= 150 ? '<b class="bien">Sí</b>' : '<b class="mal">' + Math.round(P.fama) + ' / 150</b>'}</dd><dt>Estilo (hace falta 12)</dt><dd>${P.estilo >= 12 ? '<b class="bien">Sí</b>' : '<b class="mal">' + P.estilo + ' / 12</b>'}</dd></dl>
    ${ok ? `<p>Esta noche: <b>+120 de fama</b> al entrar, y bailar dentro da más fama.</p><div class="bts"><button data-a="entrar">Entrar · ${euros(precio)}</button></div>` : '<p class="msg mal">«Hoy no, colega.»</p>'}</div>`, 'regateoP');
  p.querySelector('[data-a="entrar"]')?.addEventListener('click', () => { if (!pagar(precio, 'Zona VIP')) return; P.vipHoy = P.dia; cerrar(); fama(120 * multEstilo(), 'Zona VIP'); window.dispatchEvent(new CustomEvent('meta', { detail: 'vip' })); window.dispatchEvent(new CustomEvent('hito', { detail: 'ha entrado en la zona VIP de NOVA' })); alEntrar(); });
}

/* ---------- el portero de NOVA ---------- */
export function portero(abierto, alEntrar) {
  if (!abierto) return aviso('NOVA abre de 23:00 a 06:00. Ahora está cerrada.', 2.6, 'mal');
  if (P.estilo < 3) { aviso('El portero te mira de arriba abajo: «Con esas pintas no entras». <b>Cómprate ropa en la Boutique.</b>', 3.6, 'mal'); sonido('mal'); return; }
  if (P.entradaHoy === P.dia) return alEntrar();
  const precio = 20;
  const p = abrir('portero', `<div class="ficha"><div class="big"></div><h2>NOVA</h2><p class="sub">El portero te deja pasar.</p><div class="vend"><span>Entrada con consumición</span><b>${euros(precio)}</b></div><div class="bts"><button data-a="entrar">Pagar y entrar</button></div></div>`, 'regateoP');
  p.querySelector('[data-a="entrar"]').onclick = () => { if (!pagar(precio, 'Entrada a NOVA')) return; P.entradaHoy = P.dia; P.energia = Math.min(100, P.energia + 10); cerrar(); alEntrar(); };
}

/* ---------- Boutique ---------- */
export const ROPA = [
  { id: 'gorra', n: 'Gorra de marca', i: '', precio: 45, estilo: 2, cambia: { peinado: 'gorra', ropa2: 0x111114 } },
  { id: 'zapas', n: 'Zapatillas blancas', i: '', precio: 90, estilo: 3, cambia: { zap: 0xf8f8f8 } },
  { id: 'camisa', n: 'Camisa buena', i: '', precio: 160, estilo: 4, cambia: { arriba: 'camisa', ropa: 0xf2f2f2 }, chico: 1 },
  { id: 'top', n: 'Top de fiesta', i: '', precio: 160, estilo: 4, cambia: { arriba: 'top', ropa: 0x111114 }, chica: 1 },
  { id: 'cuero', n: 'Chaqueta de cuero', i: '', precio: 380, estilo: 6, cambia: { arriba: 'chaqueta', ropa: 0x1a1414, ropa2: 0xf2f2f2 } },
  { id: 'vestido', n: 'Vestido de noche', i: '', precio: 650, estilo: 8, cambia: { arriba: 'vestido', ropa: 0x8a1030 }, chica: 1 },
  { id: 'traje', n: 'Traje a medida', i: '', precio: 650, estilo: 8, cambia: { arriba: 'traje', ropa: 0x14141a, pant: 0x14141a, ropa2: 0xffffff }, chico: 1 },
  { id: 'reloj', n: 'Reloj de lujo', i: '', precio: 2400, estilo: 10, cambia: {} },
  { id: 'cadena', n: 'Cadena de oro', i: '', precio: 5000, estilo: 14, cambia: {} },
];
export function boutique(alCambiar) {
  const L = ROPA.filter((r) => (!r.chica || P.aspecto.chica) && (!r.chico || !P.aspecto.chica)).map((r) => ({ ...r, txt: `+${r.estilo} de estilo`, ok: () => (P.ropa.includes(r.id) ? 'Ya lo tienes' : true), compra: () => { P.ropa.push(r.id); P.estilo += r.estilo; Object.assign(P.aspecto, r.cambia); alCambiar(); aviso(`Estrenas <b>${r.n}</b> · estilo ${P.estilo}`, 2.6, 'bien'); window.dispatchEvent(new CustomEvent('meta', { detail: 'ropa' })); } }));
  tienda('Boutique', `Con estilo entras en NOVA (hace falta 3) y en la zona VIP (12). Tu estilo: <b>${P.estilo}</b>`, L, pagar);
}

/* ---------- 24 horas ---------- */
export function kiosco() {
  tienda('24 horas', 'De todo, a cualquier hora.', [
    { id: 'lata', n: 'Bebida energética', i: '', precio: 4, txt: '+35 de energía', compra: () => { P.energia = Math.min(100, P.energia + 35); aviso('¡Energía!', 1.2, 'bien'); } },
    { id: 'lupa', n: 'Lupa de joyero', i: '', precio: 60, txt: 'En el rastro ves si algo de marca es falso', ok: () => (P.tengo.lupa ? 'Ya la tienes' : true), compra: () => { P.tengo.lupa = 1; } },
    { id: 'herramientas', n: 'Caja de herramientas', i: '', precio: 90, txt: 'Puedes reparar cosas rotas en casa', ok: () => (P.tengo.herramientas ? 'Ya la tienes' : true), compra: () => { P.tengo.herramientas = 1; } },
    { id: 'limpiezaPro', n: 'Kit de limpieza pro', i: '', precio: 70, txt: 'Limpias el doble de rápido', ok: () => (P.tengo.limpiezaPro ? 'Ya lo tienes' : true), compra: () => { P.tengo.limpiezaPro = 1; } },
    { id: 'mochila', n: 'Mochila grande', i: '', precio: 180, txt: 'Llevas 10 cosas en vez de 6', ok: () => (P.cap >= 10 ? 'Ya la tienes' : true), compra: () => { P.cap = 10; } },
    { id: 'herramientasPro', n: 'Herramientas pro', i: '', precio: 300, txt: 'Más tiempo para reparar', ok: () => (!P.tengo.herramientas ? 'Primero la caja normal' : P.tengo.herramientasPro ? 'Ya las tienes' : true), compra: () => { P.tengo.herramientasPro = 1; } },
    { id: 'maleta', n: 'Maleta con ruedas', i: '', precio: 900, txt: 'Llevas 16 cosas', ok: () => (P.cap < 10 ? 'Primero la mochila grande' : P.cap >= 16 ? 'Ya la tienes' : true), compra: () => { P.cap = 16; } },
  ], pagar);
}
