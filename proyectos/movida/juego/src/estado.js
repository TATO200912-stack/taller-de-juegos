// La partida: dinero, hora, energía, fama, estilo, inventario, anuncios y metas. Se guarda en el navegador.
import { $, euros } from './base.js';

const CLAVE = 'movida-partida';
export const NUEVA = () => ({ v: 3, dinero: 150, dia: 1, hora: 9 * 60, energia: 100, fama: 0, estilo: 0, cap: 6, inv: [], anuncios: {}, chats: [], tengo: {}, ropa: [], metas: {}, nombre: '', aspecto: null, ganado: 0, gastado: 0, casino: 0, x: 0, z: 300, zona: 'piso', mirada: Math.PI, sel: 0, vistos: 0 });
export let P = NUEVA();
try { const g = JSON.parse(localStorage.getItem(CLAVE)); if (g && g.v === 3) P = { ...NUEVA(), ...g }; } catch { /* partida nueva */ }
export const guardar = () => localStorage.setItem(CLAVE, JSON.stringify(P));
export const borrar = () => { localStorage.removeItem(CLAVE); location.reload(); };
setInterval(guardar, 4000); addEventListener('beforeunload', guardar);

/** Avisos en la parte de arriba. */
let avisoT = 0;
export function aviso(txt, seg = 2.4, tipo = '') { const a = $('aviso'); a.innerHTML = txt; a.className = 'ver ' + tipo; clearTimeout(avisoT); avisoT = setTimeout(() => { a.className = ''; }, seg * 1000); }
/** Mete o saca dinero con animación. Devuelve false si no llega. */
export function pagar(v, motivo = '') { if (P.dinero < v - 1e-6) { aviso(`No te llega: te faltan <b>${euros(v - P.dinero)}</b>`, 2, 'mal'); return false; } P.dinero -= v; P.gastado += v; flotaDinero(-v, motivo); return true; }
export function cobrar(v, motivo = '') { P.dinero += v; P.ganado += v; flotaDinero(v, motivo); }
function flotaDinero(v, motivo) { const d = document.createElement('div'); d.className = 'flotaDinero ' + (v >= 0 ? 'mas' : 'menos'); d.innerHTML = `${v >= 0 ? '+' : '−'}${euros(Math.abs(v))}${motivo ? `<small>${motivo}</small>` : ''}`; $('dinero').append(d); setTimeout(() => d.remove(), 1800); $('dinero').classList.remove('late'); void $('dinero').offsetWidth; $('dinero').classList.add('late'); }

/** Niveles de fiesta. */
export const NIVELES = [[0, 'Novato'], [40, 'Conocido'], [150, 'Popular'], [400, 'Estrella de la noche'], [900, 'Rey de la noche'], [2000, 'Leyenda']];
export const nivel = (f = P.fama) => { let k = 0; NIVELES.forEach(([m], i) => { if (f >= m) k = i; }); return k; };
export const horaTxt = (h = P.hora) => `${String(Math.floor(h / 60) % 24).padStart(2, '0')}:${String(Math.floor(h % 60)).padStart(2, '0')}`;
export const entreHoras = (a, b, h = P.hora) => (a <= b ? h >= a * 60 && h < b * 60 : h >= a * 60 || h < b * 60);
