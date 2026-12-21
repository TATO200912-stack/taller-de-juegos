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
