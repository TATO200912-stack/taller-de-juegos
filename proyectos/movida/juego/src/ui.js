// Ventanas sobre el juego: se abren, sueltan el ratón y se cierran con Esc o con el botón.
import { ico } from './iconos.js';
import { $ } from './base.js';
export const UI = { abierto: null, alCerrar: null };
export function abrir(nombre, html, clase = '') {
  const p = $('panel'); p.className = 'ver ' + clase; p.innerHTML = `<button class="x" data-cerrar>✕</button>${html}`; UI.abierto = nombre; UI.alCerrar = null;
  if (document.pointerLockElement) document.exitPointerLock();
  p.querySelector('[data-cerrar]').onclick = cerrar; return p;
}
export function cerrar() { const p = $('panel'); if (!UI.abierto) return; const f = UI.alCerrar; UI.abierto = null; UI.alCerrar = null; p.className = ''; p.innerHTML = ''; if (f) f(); window.dispatchEvent(new Event('ui-cerrada')); }
/** Lista de cosas para comprar: [{ id, n, i, precio, txt, ok(), compra() }]. */
export function tienda(titulo, sub, L, pagar) {
  const pinta = () => { const p = abrir('tienda', `<h2>${titulo}</h2><p class="sub">${sub}</p><div class="lista">${L.map((o, k) => { const bloq = o.ok && o.ok() !== true; return `<button class="art ${bloq ? 'bloq' : ''}" data-k="${k}"><span class="ic">${ico(o.ico || o.id, o.n)}</span><span class="tx"><b>${o.n}</b><small>${bloq ? o.ok() : o.txt}</small></span><span class="pr">${o.precio ? o.precio.toLocaleString('es-ES') + ' €' : ''}</span></button>`; }).join('')}</div>`, 'tiendaP');
    p.querySelectorAll('.art').forEach((b) => { b.onclick = () => { const o = L[+b.dataset.k]; if (o.ok && o.ok() !== true) return; if (o.precio && !pagar(o.precio, o.n)) return; o.compra(); pinta(); }; }); };
  pinta();
}
