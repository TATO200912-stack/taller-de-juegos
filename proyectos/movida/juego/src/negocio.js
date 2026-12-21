// Negocios de la ciudad: el concesionario y tu garaje, la nave (cultivas y empaquetas tu propia Chispa),
import { svg } from './iconos.js';
// los camellos que venden por ti, y la gasolinera que pinta el coche y te borra las estrellas.
import { euros, azar, entre } from './base.js';
import { P, aviso, pagar, cobrar } from './estado.js';
import { abrir, cerrar, tienda, UI } from './ui.js';
import { sonido } from './audio.js';
import { modeloCoche } from './coches.js';

export const MODELOS = [
  { tipo: 0, n: 'Chispa 1.2', i: '', precio: 1500, max: 20, txt: 'Utilitario. Barato, ágil y llega a todas partes.' },
  { tipo: 5, n: 'Currante Van', i: '', precio: 3200, max: 17, txt: 'Furgoneta. Lenta, pero aguanta los golpes y aparta coches.' },
  { tipo: 4, n: 'Avispa 600', i: '', precio: 4800, max: 29, txt: 'Moto. Acelera como nadie y se cuela por todas partes. Frágil.' },
  { tipo: 2, n: 'Montaraz SUV', i: '', precio: 6500, max: 21, txt: 'Grande y duro: aparta a la policía.' },
  { tipo: 1, n: 'Torino GT', i: '', precio: 14000, max: 27, txt: 'Deportivo. Rápido y pegado al suelo.' },
  { tipo: 6, n: 'Centella RS', i: '', precio: 26000, max: 31, txt: 'Deportivo clásico. Mucho motor y poco agarre: nacido para derrapar.' },
  { tipo: 3, n: 'Vértigo V12', i: '', precio: 55000, max: 34, txt: 'Superdeportivo. Nadie te pilla.' },
];
const COLORES = [['Rojo', 0xc0392b], ['Negro', 0x16161a], ['Blanco', 0xf0f0f0], ['Azul', 0x2a5aa8], ['Amarillo', 0xf2c12e], ['Verde', 0x2f8a4a], ['Morado', 0x7a2aa8], ['Naranja', 0xff6a1a]];
const NOMBRES = ['Javi', 'Rubén', 'Nerea', 'Toni', 'Lola', 'Iker', 'Marta', 'Dani'];

export function crearNegocio({ escena, coches, J, LUGARES, cerca }) {
  P.garaje = P.garaje || []; P.nave = P.nave || null; P.camellos = P.camellos || []; P.mercaMult = P.mercaMult || 1;
  // coches de exposición girando en el concesionario
  const expo = [6, 3, 4].map((tipo, i) => { const c = modeloCoche([0xc0392b, 0x16161a, 0xf2c12e][i], false, tipo); const [x, z] = LUGARES.concesionario.expo[i]; c.g.position.set(x, .2, z); escena.add(c.g); return c; });

  /* ---------- concesionario ---------- */
  function concesionario() {
    let color = 0;
    const pinta = () => { const p = abrir('conce', `<h2>Autos La Movida</h2><p class="sub">Tus coches no dan estrellas y los sacas cuando quieras desde el garaje (junto a tu portal) o aquí.</p>
      <div class="apuestas">${COLORES.map(([n, c], i) => `<button data-col="${i}" class="${color === i ? 'on' : ''}" style="--c:#${c.toString(16).padStart(6, '0')}" title="${n}"></button>`).join('')}</div>
      <div class="lista">${MODELOS.map((m, k) => `<button class="art" data-k="${k}"><span class="ic">${svg('coche', 26)}</span><span class="tx"><b>${m.n}</b><small>${m.txt} · ${m.max * 4} km/h</small></span><span class="pr">${euros(m.precio)}</span></button>`).join('')}</div>
      ${P.garaje.length ? `<h3 style="margin-top:16px">Tu garaje</h3><div class="lista">${P.garaje.map((g, k) => `<button class="art" data-sacar="${k}"><span class="ic">${svg('coche', 26)}</span><span class="tx"><b>${MODELOS.find((m) => m.tipo === g.tipo).n}</b><small>Sacarlo aquí</small></span></button>`).join('')}</div>` : ''}`, 'tiendaP');
      p.querySelectorAll('[data-col]').forEach((b) => { b.onclick = () => { color = +b.dataset.col; pinta(); }; });
      p.querySelectorAll('[data-k]').forEach((b) => { b.onclick = () => { const m = MODELOS[+b.dataset.k]; if (!pagar(m.precio, m.n)) return; P.garaje.push({ tipo: m.tipo, color: COLORES[color][1] }); sonido('premio'); aviso(`¡Es tuyo! <b>${m.n}</b>. Te espera en la puerta.`, 3, 'bien'); P.hechos.cochePropio = 1; window.dispatchEvent(new CustomEvent('hito', { detail: `se ha comprado un ${m.n}` })); sacar(P.garaje.length - 1, 30, 44.5, -Math.PI / 2); cerrar(); }; });
      p.querySelectorAll('[data-sacar]').forEach((b) => { b.onclick = () => { sacar(+b.dataset.sacar, 30, 44.5, -Math.PI / 2); cerrar(); }; });
    };
    pinta();
  }
  let sacado = null;
  /** Busca un hueco libre en la calzada más cercana para dejar el coche. */
  function hueco(x, z) { const lineas = [{ z: 1.5, r: Math.PI / 2 }, { z: -1.5, r: -Math.PI / 2 }, { z: 41.5, r: Math.PI / 2 }, { z: 38.5, r: -Math.PI / 2 }, { z: -38.5, r: Math.PI / 2 }, { z: -41.5, r: -Math.PI / 2 }].sort((a, b) => Math.abs(a.z - z) - Math.abs(b.z - z));
    for (const l of lineas.slice(0, 2)) for (let d = 0; d < 60; d += 2) for (const s of [1, -1]) { const px = Math.max(-95, Math.min(95, x + d * s)); if (coches.libre(px, l.z, 2.6)) return { x: px, z: l.z, r: l.r }; }
    return { x, z, r: 0 }; }
  function sacar(k, x, z, r) { const g = P.garaje[k], m = MODELOS.find((q) => q.tipo === g.tipo); if (sacado && !sacado.ocupado) coches.quitar(sacado); const sitio = hueco(x, z); x = sitio.x; z = sitio.z; r = sitio.r; const c = coches.nuevo(x, z, r, g.color, false, g.tipo); c.max = m.max; c.propio = true; c.tipo = g.tipo; sacado = c; aviso(`Tu <b>${m.n}</b> está aquí. Pulsa F para subir.`, 2.6, 'bien'); }
  function garaje() {
    if (!P.garaje.length) return aviso('No tienes coches. Cómpralos en Autos La Movida (norte).', 2.6);
    tienda('Tu garaje', 'Elige qué coche sacar.', P.garaje.map((g, k) => { const m = MODELOS.find((q) => q.tipo === g.tipo); return { id: 'g' + k, n: m.n, i: m.i, txt: 'Sacarlo a la calle', compra: () => { sacar(k, -66, -2.9, Math.PI / 2); cerrar(); } }; }), pagar);
  }

  /* ---------- la nave: cultivar y empaquetar ---------- */
  const CRECE = 240; // segundos de juego (4 horas)
  function nave() {
    if (!P.nave) {
      const p = abrir('nave', `<div class="ficha"><div class="big"></div><h2>Nave 3 · Se alquila</h2><p class="sub">Monta tu propio laboratorio: cultiva planta lunar, empaquétala como Chispa y que tus camellos la vendan.</p><div class="vend"><span>Fianza y alquiler</span><b>${euros(3000)}</b></div><div class="bts"><button data-a="alquilar">Alquilar la nave</button></div></div>`, 'regateoP');
      p.querySelector('[data-a="alquilar"]').onclick = () => { if (!pagar(3000, 'Nave 3')) return; P.nave = { macetas: Array.from({ length: 4 }, () => null), cosecha: 0, semillas: 4, abono: 0, max: 4 }; sonido('premio'); window.dispatchEvent(new CustomEvent('hito', { detail: 'ha montado su propio laboratorio' })); nave(); };
      return;
    }
    const N = P.nave;
    const pinta = () => { const p = abrir('nave', `<h2>Tu nave</h2><p class="sub">Semillas: <b>${N.semillas}</b> · Abono: <b>${N.abono}</b> · Planta cosechada: <b>${N.cosecha}</b> · Chispa lista: <b>${P.merca}</b> (calidad x${P.mercaMult.toFixed(2)})</p>
      <div class="macetas">${N.macetas.map((m, i) => { if (!m) return `<button class="maceta" data-plantar="${i}"><span style="opacity:.3">${svg('planta', 22)}</span><small>Vacía · plantar</small></button>`; const f = Math.min(1, m.t / CRECE); return `<button class="maceta ${f >= 1 ? 'lista' : ''}" data-m="${i}"><span style="color:${f >= 1 ? '#3ae89a' : '#9ad8a0'}">${svg('planta', Math.round(18 + f * 26))}</span><small>${f >= 1 ? 'Lista · cosechar' : `Creciendo ${Math.round(f * 100)}%${m.agua ? '' : ' · ¡riégala!'}`}</small><i style="width:${f * 100}%"></i></button>`; }).join('')}</div>
      <div class="bts" style="flex-wrap:wrap"><button class="sec" data-a="semillas">10 semillas · 90 €</button><button class="sec" data-a="abono">5 abonos · 60 €</button><button data-a="empaquetar" ${N.cosecha ? '' : 'disabled'}>Empaquetar ${N.cosecha} → ${N.cosecha * 3} bolsitas</button><button class="sec" data-a="maceta">Otra maceta · ${euros(400 * N.macetas.length)}</button></div>
      <p class="sub" style="margin-top:12px">Cada planta tarda 4 horas. Si la riegas crece el doble de rápido y, con abono, da Chispa de más calidad (se vende más cara).</p>`, 'tiendaP');
      p.querySelectorAll('[data-plantar]').forEach((b) => { b.onclick = () => { if (!N.semillas) return aviso('No te quedan semillas', 1.6, 'mal'); N.semillas--; const abono = N.abono > 0; if (abono) N.abono--; N.macetas[+b.dataset.plantar] = { t: 0, agua: false, abono }; sonido('tic'); pinta(); }; });
      p.querySelectorAll('[data-m]').forEach((b) => { b.onclick = () => { const i = +b.dataset.m, m = N.macetas[i]; if (m.t >= CRECE) { const q = m.abono ? 6 : 4; N.cosecha += q; N.calidadSum = (N.calidadSum || 0) + q * (m.abono ? 1.4 : 1); N.macetas[i] = null; sonido('premio'); } else if (!m.agua) { m.agua = true; sonido('tic'); } pinta(); }; });
      p.querySelector('[data-a="semillas"]').onclick = () => { if (pagar(90, 'Semillas')) { N.semillas += 10; pinta(); } };
      p.querySelector('[data-a="abono"]').onclick = () => { if (pagar(60, 'Abono')) { N.abono += 5; pinta(); } };
      p.querySelector('[data-a="maceta"]').onclick = () => { if (N.macetas.length >= 12) return aviso('No caben más', 1.5); if (pagar(400 * N.macetas.length, 'Maceta')) { N.macetas.push(null); pinta(); } };
      p.querySelector('[data-a="empaquetar"]').onclick = () => { if (!N.cosecha) return; const calidad = (N.calidadSum || N.cosecha) / N.cosecha, nuevas = N.cosecha * 3; P.mercaMult = (P.mercaMult * P.merca + calidad * nuevas) / (P.merca + nuevas); P.merca += nuevas; N.cosecha = 0; N.calidadSum = 0; sonido('dinero'); aviso(`Empaquetadas <b>${nuevas}</b> bolsitas de Chispa`, 2.4, 'bien'); P.hechos.producir = 1; pinta(); };
    };
    pinta(); naveAbierta = pinta;
  }
  let naveAbierta = null;

  /* ---------- camellos ---------- */
  function camellos() {
    const p = abrir('camellos', `<h2>Tus camellos</h2><p class="sub">Venden tu Chispa por la ciudad aunque no estés. Se quedan el 25 %. Tienes <b>${P.merca}</b> bolsitas.</p>
      <div class="lista">${P.camellos.map((c, k) => `<div class="art"><span class="ic">${svg('gorra', 26)}</span><span class="tx"><b>${c.n}</b><small>Ha vendido ${c.vendido || 0} · lleva ${c.lleva || 0}</small></span><button class="sec" data-dar="${k}">Darle 10</button></div>`).join('') || '<p class="vacio">Aún no trabaja nadie para ti.</p>'}</div>
      <div class="bts"><button data-a="contratar">Contratar camello · ${euros(600 + 400 * P.camellos.length)}</button></div>`, 'tiendaP');
    p.querySelectorAll('[data-dar]').forEach((b) => { b.onclick = () => { const c = P.camellos[+b.dataset.dar], n = Math.min(10, P.merca); if (!n) return aviso('No tienes Chispa', 1.6, 'mal'); P.merca -= n; c.lleva = (c.lleva || 0) + n; c.mult = P.mercaMult; camellos(); }; });
    p.querySelector('[data-a="contratar"]').onclick = () => { if (P.camellos.length >= 6) return aviso('Ya tienes bastantes', 1.6); if (!pagar(600 + 400 * P.camellos.length, 'Camello')) return; const n = NOMBRES.find((q) => !P.camellos.some((c) => c.n === q)) || 'Nuevo'; P.camellos.push({ n, lleva: 0, vendido: 0 }); P.hechos.camello = 1; camellos(); };
  }

  /* ---------- gasolinera ---------- */
  function gasolinera() {
    tienda('Gasolinera 24H', 'Snacks, bebidas y la cabina de pintura (entra con el coche).', [
      { id: 'lata', n: 'Bebida energética', i: '', precio: 4, txt: '+35 de energía', compra: () => { P.energia = Math.min(100, P.energia + 35); } },
      { id: 'boc', n: 'Bocadillo', i: '', precio: 6, txt: '+50 de energía', compra: () => { P.energia = Math.min(100, P.energia + 50); } },
    ], pagar);
  }
  function pintar(c) {
    const precio = 150 + 250 * P.estrellas;
    const p = abrir('pintar', `<div class="ficha"><div class="big"></div><h2>Cabina de pintura</h2><p class="sub">Chapa arreglada y color nuevo: la policía no te reconoce.</p><div class="vend"><span>${P.estrellas ? 'Pintar y borrar estrellas' : 'Pintar'}</span><b>${euros(precio)}</b></div><div class="apuestas">${COLORES.map(([n, col], i) => `<button data-col="${i}" style="--c:#${col.toString(16).padStart(6, '0')}" title="${n}"></button>`).join('')}</div></div>`, 'regateoP');
    p.querySelectorAll('[data-col]').forEach((b) => { b.onclick = () => { if (!pagar(precio, 'Pintura')) return; const col = COLORES[+b.dataset.col][1]; c.color = col; coches.reparar(c); P.estrellas = 0; if (c.propio) { const g = P.garaje.find((q) => q.tipo === c.tipo); if (g) g.color = col; } cerrar(); sonido('premio'); aviso('Como nuevo. Nadie te busca.', 2.4, 'bien'); }; });
  }

  return { MODELOS,
    /** Vane te trae tu coche a donde estés. */
    traer(k = 0) { if (!P.garaje[k]) return false; sacar(k, J.x, J.z, 0); return true; },
    sitios: () => [
      { zona: 'calle', x: LUGARES.concesionario.x, z: LUGARES.concesionario.z - 5, r: 3.5, txt: () => 'Autos La Movida', sub: () => 'Compra coches y saca los tuyos', usar: concesionario },
      { zona: 'calle', x: -66, z: -6.4, r: 2, txt: () => 'Tu garaje', sub: () => (P.garaje.length ? `${P.garaje.length} coche${P.garaje.length > 1 ? 's' : ''}` : 'Vacío'), usar: garaje },
      { zona: 'calle', x: LUGARES.nave.x, z: LUGARES.nave.z, r: 3.5, txt: () => (P.nave ? 'Tu nave' : 'Nave 3 · Se alquila'), sub: () => (P.nave ? 'Cultivar y empaquetar' : '3.000 €: produce tu propia Chispa'), usar: nave },
      { zona: 'calle', x: LUGARES.nave.x + 4, z: LUGARES.nave.z, r: 2, txt: () => 'Tus camellos', sub: () => `${P.camellos.length} trabajando`, usar: camellos, ok: () => P.nave },
      { zona: 'calle', x: LUGARES.gasolinera.x, z: LUGARES.gasolinera.z, r: 2.5, txt: () => 'Gasolinera 24H', sub: () => 'Bebidas y bocadillos', usar: gasolinera },
    ],
    /** Sitios a los que se llega en coche (sin bajarse). */
    sitiosCoche: () => [{ zona: 'calle', x: LUGARES.gasolinera.x, z: LUGARES.gasolinera.z + 8.6, r: 7, txt: () => 'Cabina de pintura', sub: () => (P.estrellas ? 'Borra tus estrellas' : J.coche && J.coche.dano > 10 ? 'Arregla la chapa y pinta' : 'Cambia el color del coche'), usar: () => pintar(J.coche) }],
    actualizar(dt, t, jugando) {
      for (const [i, c] of expo.entries()) c.g.rotation.y = t * .3 + i * 2;
      if (!jugando) return;
      if (P.nave) for (const m of P.nave.macetas) if (m && m.t < CRECE) m.t += dt * (m.agua ? 2 : 1);
      if (naveAbierta && UI.abierto === 'nave' && Math.random() < dt * 2) naveAbierta();
      // los camellos venden solos
      for (const c of P.camellos) { if (!(c.lleva > 0)) continue; c.reloj = (c.reloj || 0) + dt; if (c.reloj > 25) { c.reloj = 0; const n = Math.min(c.lleva, 1 + (Math.random() * 2 | 0)), v = Math.round(n * entre(40, 70) * (c.mult || 1) * .75); c.lleva -= n; c.vendido = (c.vendido || 0) + n; cobrar(v, `${c.n} ha vendido ${n}`); if (Math.random() < .015) { aviso(`<b>${c.n}</b> ha caído en una redada. Pierdes lo que llevaba.`, 3.5, 'mal'); c.lleva = 0; } } }
    } };
}
