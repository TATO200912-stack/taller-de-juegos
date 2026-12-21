// Salir: la barra y la pista de NOVA, la zona VIP, la Boutique (estilo) y el 24 horas (herramientas y energía).
import { euros } from './base.js';
import { P, aviso, pagar, nivel, NIVELES } from './estado.js';
import { abrir, cerrar, tienda, UI } from './ui.js';
import { BPM, sonido } from './audio.js';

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

/* ---------- la pista: pulsar al ritmo ---------- */
export function bailar(alAcabar) {
  if (P.energia < 12) return aviso('Estás reventado: bebe algo o vete a dormir', 2.4, 'mal');
  const N = 20, paso = 60 / BPM, notas = Array.from({ length: N }, (_, i) => ({ t: 2 + i * paso * (i % 7 === 5 ? .5 : 1) + (i > 10 ? (i - 10) * paso * .0 : 0), hecha: false }));
  for (let i = 1; i < N; i++) notas[i].t = notas[i - 1].t + paso * ([1, 1, .5, .5, 1, 2][i % 6]);
  const p = abrir('baile', `<h2>¡A bailar!</h2><p class="sub">Pulsa <b>Espacio</b> (o haz clic) cuando la bola llegue al círculo.</p><div class="pistaBaile"><div class="blanco"></div></div><div class="juicio"></div><div class="barra"><i></i></div>`, 'tiendaP');
  const pista = p.querySelector('.pistaBaile'), juicio = p.querySelector('.juicio'); let t0 = performance.now(), puntos = 0, combo = 0, fin = false;
  notas.forEach((n) => { n.el = document.createElement('div'); n.el.className = 'nota'; pista.append(n.el); });
  const di = (txt, c) => { juicio.textContent = txt; juicio.className = 'juicio ' + c; };
  const pulsa = () => { const t = (performance.now() - t0) / 1000, n = notas.find((q) => !q.hecha && Math.abs(q.t - t) < .3); if (!n) { combo = 0; di('¡Fuera de ritmo!', 'f'); return; }
    n.hecha = true; n.el.remove(); const e = Math.abs(n.t - t); if (e < .08) { combo++; puntos += 3 + Math.min(combo, 10) * .3; di(combo > 3 ? `¡Perfecto! x${combo}` : '¡Perfecto!', 'p'); sonido('tic'); } else { combo = 0; puntos += 1.5; di('Bien', 'b'); } };
  const tecla = (e) => { if (e.code === 'Space') { e.preventDefault(); pulsa(); } };
  addEventListener('keydown', tecla); pista.onpointerdown = pulsa;
  const vuelta = () => { if (UI.abierto !== 'baile') { removeEventListener('keydown', tecla); return; } const t = (performance.now() - t0) / 1000;
    for (const n of notas) if (!n.hecha) { const x = 70 + (n.t - t) * 330; n.el.style.left = x + 'px'; n.el.style.display = x > 560 ? 'none' : ''; if (t - n.t > .3) { n.hecha = true; n.el.remove(); combo = 0; di('Fallo', 'f'); } }
    p.querySelector('.barra i').style.width = Math.min(100, t / (notas[N - 1].t + .5) * 100) + '%';
    if (t > notas[N - 1].t + .6 && !fin) { fin = true; removeEventListener('keydown', tecla); const f = Math.round(puntos * multEstilo() * (P.vipHoy === P.dia ? 1.6 : 1)); P.energia = Math.max(0, P.energia - 10);
      di(f > 50 ? '¡La pista es tuya!' : f > 25 ? '¡Bien bailado!' : 'Te falta práctica', f > 25 ? 'p' : 'b'); setTimeout(() => { cerrar(); fama(f, 'Has bailado'); window.dispatchEvent(new CustomEvent('meta', { detail: 'bailar' })); alAcabar?.(); }, 900); return; }
    requestAnimationFrame(vuelta); };
  vuelta();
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
