// Iconos dibujados (SVG de línea), sin emojis. ico(clave, nombre): si no hay dibujo, una ficha con la inicial.
const P = (d) => `<path d="${d}"/>`;
const SVG = {
  // armas
  punos: P('M6 13V9a2 2 0 0 1 4 0v3M10 9V7a2 2 0 0 1 4 0v5M14 9a2 2 0 0 1 4 0v5c0 4-3 7-7 7H9c-2 0-3-1-4-3l-2-4 2-1 2 2'),
  bate: P('M19 3l2 2L8 18l-3 1 1-3z M5 17l-2 4'),
  navaja: P('M3 21l6-6M9 15l11-11 1 3-9 11z'),
  pistola: P('M3 8h16v4H11l-1 6H6l1-6H3z M19 8v-2'),
  subfusil: P('M2 9h18v3h-7l-1 3H9l1-3H6l-1 7H2l1-7H2z M20 9h2 M14 12v5'),
  escopeta: P('M2 10h20v2H10l-2 4H4l2-4H2z M14 12h-2'),
  rifle: P('M1 10h19l2 1v2H12l-1 5H8l1-5H5l-1 3H2l1-3H1z M15 13v4h2v-4'),
  // apps del móvil
  cosas: P('M3 12l9-9h8v8l-9 9z M16 8h0'), chats: P('M4 5h16v11H9l-5 4z'), contactos: P('M5 4l4 1 1 4-2 2a11 11 0 0 0 5 5l2-2 4 1 1 4c0 1-1 2-2 2C10 21 3 14 3 6c0-1 1-2 2-2'),
  mapa: P('M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z M9 3v15 M15 6v15'), historia: P('M3 7h18v13H3z M3 7l3-4h4L7 7 M10 3h4l-3 4 M14 3h4l-3 4'), metas: P('M7 4h10v5a5 5 0 0 1-10 0z M7 6H3c0 3 2 5 4 5 M17 6h4c0 3-2 5-4 5 M12 14v4 M8 21h8'),
  banco: P('M3 10h18 M5 10v8 M10 10v8 M14 10v8 M19 10v8 M2 21h20 M12 3l9 5H3z'), amigos: P('M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M2 21c0-4 3-7 7-7s7 3 7 7 M17 11a3 3 0 1 0-1-6 M19 14c2 1 3 3 3 6'),
  ajustes: P('M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M19 12l2-1-1-3-2 0-1-2 1-2-3-1-1 2h-2L11 2 8 3l1 2-1 2H6L4 8l1 3-2 1 1 3 2 0 1 2-1 2 3 1 1-2h2l1 2 3-1-1-2 1-2h2z'),
  taxi: P('M5 11l2-5h10l2 5 M3 11h18v6H3z M6 17v2 M18 17v2 M10 4h4'), telefono: P('M5 4l4 1 1 4-2 2a11 11 0 0 0 5 5l2-2 4 1 1 4c0 1-1 2-2 2C10 21 3 14 3 6c0-1 1-2 2-2'),
  llave: P('M14 4a5 5 0 1 0 2 9l5 5-2 2-2-2-2 2-2-2 2-2-1-1A5 5 0 0 0 14 4z'), coche: P('M3 13l2-5h14l2 5v5H3z M6 18v2 M18 18v2 M7 14h0 M17 14h0'), pin: P('M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z M12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4z'),
  caja: P('M3 8l9-5 9 5v8l-9 5-9-5z M3 8l9 5 9-5 M12 13v8'), chaleco: P('M8 3l4 3 4-3 4 4-2 3v11H6V10L4 7z'), botiquin: P('M4 7h16v13H4z M9 7V4h6v3 M12 10v7 M8.5 13.5h7'),
  planta: P('M12 21v-9 M12 12c-4 0-7-3-7-7 4 0 7 3 7 7z M12 14c3 0 6-2 6-6-3 0-6 2-6 6z'), nave: P('M3 21V9l5 3V9l5 3V9l5 3V4h3v17z'), gorra: P('M4 14a8 8 0 0 1 16 0z M4 14h18'),
  // móvil: apps nuevas y controles (añadidos por mv-movil)
  camara: P('M3 8h4l2-3h6l2 3h4v12H3z M12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M18 10.5h0'),
  galeria: P('M3 4h18v16H3z M3 16l5-5 4 4 3-3 6 6 M16 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z'),
  apuestas: P('M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M12 3v3 M12 18v3 M3 12h3 M18 12h3 M5.6 5.6l2.1 2.1 M16.3 16.3l2.1 2.1 M5.6 18.4l2.1-2.1 M16.3 7.7l2.1-2.1'),
  enviar: P('M3 11l18-8-8 18-2-8z M11 13l10-10'), papelera: P('M4 7h16 M9 7V4h6v3 M6 7l1 14h10l1-14 M10 11v6 M14 11v6'),
  diana: P('M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M12 12h0'), alerta: P('M12 3l10 18H2z M12 10v5 M12 18h0'),
  ruta: P('M5 21a2 2 0 1 0 0-4 2 2 0 0 0 0 4z M19 7a2 2 0 1 0 0-4 2 2 0 0 0 0 4z M7 19h7a3.5 3.5 0 0 0 0-7h-4a3.5 3.5 0 0 1 0-7h7'),
  flecha: P('M12 2l7 19-7-4-7 4z'), girarIzq: P('M9 14L4 9l5-5 M4 9h10a6 6 0 0 1 6 6v5'), girarDer: P('M15 14l5-5-5-5 M20 9H10a6 6 0 0 0-6 6v5'), recto: P('M12 21V4 M6 10l6-6 6 6'),
  filtro: P('M12 21a5 5 0 1 0 0-10 5 5 0 0 0 0 10z M8 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10z M16 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10z'),
  encuadre: P('M3 8V3h5 M16 3h5v5 M21 16v5h-5 M8 21H3v-5'), rayo: P('M13 2L4 14h7l-1 8 9-12h-7z'), candado: P('M5 11h14v10H5z M8 11V7a4 4 0 0 1 8 0v4'),
  check: P('M4 12l5 5L20 6'), reloj: P('M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 7v5l3 2'), persona: P('M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21c0-4 4-7 8-7s8 3 8 7'),
  racha: P('M12 22c4 0 7-3 7-7 0-5-5-7-4-12-3 1-6 4-6 8-1-1-2-2-2-4-2 2-2 4-2 6 0 5 3 9 7 9z'), bandera: P('M5 21V4 M5 4h13l-3 4 3 4H5'),
  moneda: P('M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M15 9a3 3 0 0 0-3-2c-2 0-3 1-3 2.5s1 2.5 3 2.5 3 1 3 2.5-1 2.5-3 2.5a3 3 0 0 1-3-2 M12 5v2 M12 17v2'),
  senal: P('M4 20v-3 M9 20v-6 M14 20v-9 M19 20V5'), wifi: P('M2 9a15 15 0 0 1 20 0 M5 13a10 10 0 0 1 14 0 M8.5 16.5a5 5 0 0 1 7 0 M12 20h0'),
  mas: P('M12 5v14 M5 12h14'), menos: P('M5 12h14'), centrar: P('M12 19a7 7 0 1 0 0-14 7 7 0 0 0 0 14z M12 2v3 M12 19v3 M2 12h3 M19 12h3 M12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2z'),
  // categorías del rastro y logros (pedidos por mv-metas)
  electronica: P('M3 5h18v11H3z M8 20h8 M12 16v4'), ropa: P('M8 3l4 2 4-2 5 4-3 3-2-1v11H7V9L5 10 2 7z'), coleccion: P('M4 4h16v16H4z M4 9h16 M9 9v11 M7 6.5h0'),
  muebles: P('M4 11V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v5 M2 11h20v6H2z M4 17v3 M20 17v3'), bici: P('M6 19a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M18 19a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M6 15l4-7h6l2 7 M9 5h3 M14 8l-4 7'),
  instrumento: P('M9 18V5l12-2v13 M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0z M21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z'), lupa: P('M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14z M15 15l6 6'),
  limpiar: P('M14 3l7 7-4 4-7-7z M10 7l-7 7 3 3 2-2 2 2 3-3 M5 21h6'), baile: P('M12 6a2 2 0 1 0 0-4 2 2 0 0 0 0 4z M8 21l3-7 2 3v4 M9 9l3-1 3 3 3-1 M12 8v6 M6 12l3-3'),
  noche: P('M20 14A8 8 0 1 1 10 4a6 6 0 0 0 10 10z'), dado: P('M4 4h16v16H4z M8.5 8.5h0 M15.5 8.5h0 M12 12h0 M8.5 15.5h0 M15.5 15.5h0'), mal: P('M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M9 9l6 6 M15 9l-6 6'),
  atras: P('M15 5l-7 7 7 7'), cerrar: P('M6 6l12 12 M18 6L6 18'), estrella: P('M12 3l2.8 5.8 6.2.9-4.5 4.4 1 6.2L12 17.4 6.5 20.3l1-6.2L3 9.7l6.2-.9z'),
};
const COLORES = ['#ff4a8a', '#3a8aff', '#2fbf71', '#ff8a3a', '#c04aff', '#ffd23a', '#3ac8d8', '#e84a3a'];
const color = (s) => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return COLORES[h % COLORES.length]; };
export function svg(k, tam = 24) { const d = SVG[k]; return d ? `<svg class="svgi" viewBox="0 0 24 24" width="${tam}" height="${tam}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>` : ''; }
/** Icono para listas: dibujo si existe la clave, si no, ficha de color con la inicial del nombre. */
export function ico(k, nombre = '') { if (SVG[k]) return svg(k, 26); const n = String(nombre || k || '?').replace(/[^A-Za-zÁÉÍÓÚÑáéíóúñ0-9]/g, ''); return `<i class="fichaI" style="--c:${color(nombre || k)}">${(n[0] || '?').toUpperCase()}</i>`; }
/** Retrato de un personaje: círculo de su color con sus iniciales. */
export function retrato(nombre, col) { const ini = String(nombre).split(' ').filter((w) => w.length > 2 || w === 'Tú').map((w) => w[0]).join('').slice(0, 2) || nombre[0]; return `<i class="retrato" style="--c:${col || color(nombre)}">${ini}</i>`; }
