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
};
const COLORES = ['#ff4a8a', '#3a8aff', '#2fbf71', '#ff8a3a', '#c04aff', '#ffd23a', '#3ac8d8', '#e84a3a'];
const color = (s) => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return COLORES[h % COLORES.length]; };
export function svg(k, tam = 24) { const d = SVG[k]; return d ? `<svg class="svgi" viewBox="0 0 24 24" width="${tam}" height="${tam}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>` : ''; }
/** Icono para listas: dibujo si existe la clave, si no, ficha de color con la inicial del nombre. */
export function ico(k, nombre = '') { if (SVG[k]) return svg(k, 26); const n = String(nombre || k || '?').replace(/[^A-Za-zÁÉÍÓÚÑáéíóúñ0-9]/g, ''); return `<i class="fichaI" style="--c:${color(nombre || k)}">${(n[0] || '?').toUpperCase()}</i>`; }
/** Retrato de un personaje: círculo de su color con sus iniciales. */
export function retrato(nombre, col) { const ini = String(nombre).split(' ').filter((w) => w.length > 2 || w === 'Tú').map((w) => w[0]).join('').slice(0, 2) || nombre[0]; return `<i class="retrato" style="--c:${col || color(nombre)}">${ini}</i>`; }
