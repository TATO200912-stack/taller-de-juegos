// La compraventa: puestos del rastro con regateo, taller de limpiar y reparar, la app Chollazo con compradores, y Empeños.
import * as THREE from 'three';
import { $, euros, azar, entre } from './base.js';
import { P, aviso, pagar, cobrar } from './estado.js';
import { nuevoObjeto, nombre, icono, valorTope, valorReal, estadoTxt, modelo, porId, detalle, pistaHtml } from './objetos.js';
import { abrir, cerrar, UI } from './ui.js';

export const mercado = () => 1 + Math.sin(P.dia * 1.7) * .08;
const lleno = () => P.inv.length >= P.cap;
const NOMBRES = ['Javi', 'Lucía', 'Marcos', 'Sara', 'Dani', 'Paula', 'Hugo', 'Irene', 'Álex', 'Nerea', 'Rubén', 'Carla', 'Adri', 'Noa', 'Pablo', 'Vero', 'Iker', 'Lola', 'Toni', 'Marta'];

/* ---------- rastro ---------- */
export const RASTRO = { dia: 0, sitios: [] };
/** Pone género nuevo en los puestos cada mañana. */
export function reponer(PUESTOS, escena) {
  for (const s of RASTRO.sitios) if (s.m) s.m.parent?.remove(s.m);
  RASTRO.sitios = []; RASTRO.dia = P.dia;
  for (const p of PUESTOS) p.sitios.forEach((pos, i) => { if (Math.random() < .2) return; const o = nuevoObjeto(P.dia * .02);
    const base = o.falso ? valorTope(o) * (o.roto ? .3 : 1) * (1 - .5 * o.suc) : valorReal(o), pide = Math.max(3, Math.round(base * entre(.38, .85) / (o.falso ? 1.6 : 1)));
    const m = modelo(o); m.position.copy(pos); m.rotation.y = p.giro + entre(-.4, .4); const sz = new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3()); const k = Math.min(1.4, .55 / Math.max(sz.x, sz.y, sz.z)); if (k > 1) m.scale.setScalar(k); escena.add(m);
    const et = etiqueta(pide); et.position.set(pos.x, pos.y + .55, pos.z); escena.add(et);
    RASTRO.sitios.push({ o, pide, m, et, x: pos.x, z: pos.z, tope: entre(.12, .38), intentos: 3, vendido: false, enfadado: false }); });
}
function etiqueta(v) { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#fff8e0'; g.beginPath(); g.roundRect(4, 8, 120, 48, 10); g.fill(); g.fillStyle = '#2a1e18'; g.font = '700 30px Fredoka, sans-serif'; g.textAlign = 'center'; g.fillText(v + ' €', 64, 43); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t })); s.scale.set(.42, .21, 1); return s; }
export function quitarSitio(s) { s.vendido = true; s.m.parent?.remove(s.m); s.et.parent?.remove(s.et); }

/** Ficha de regateo con el vendedor. */
export function regatear(s) {
  const o = s.o, tope = valorTope(o, mercado()), lupa = P.tengo.lupa;
  let oferta = Math.round(s.pide * .75);
  const pinta = (msg = '', tono = '') => {
    const p = abrir('regateo', `<div class="ficha"><div class="big">${icono(o)}</div><h2>${nombre(o)}</h2><p class="estado e${o.roto ? 0 : o.suc > .6 ? 1 : o.suc > .1 ? 2 : 3}">${estadoTxt(o)}</p><p class="sub">${detalle(o)}</p>${pistaHtml(o)}
      <dl><dt>En Chollazo, perfecto, se vende por</dt><dd>~${euros(tope)}</dd>${porId[o.id].lujo && o.vr ? `<dt>¿Auténtico?</dt><dd>${lupa ? (o.falso ? '<b class="mal">Falso (lupa)</b>' : '<b class="bien">Auténtico (lupa)</b>') : '¿? (compra la lupa en el 24 h)'}</dd>` : ''}</dl>
      <div class="vend"><span>El vendedor pide</span><b>${euros(s.pide)}</b></div>
      ${s.enfadado ? '<p class="msg mal">«¡Que no! Ya no te lo vendo, chaval.»</p>' : `<p class="msg ${tono}">${msg || '«Precio de amigo, ¿eh?»'}</p>
      <div class="ofr"><button data-d="-10">−10</button><button data-d="-1">−1</button><b>${euros(oferta)}</b><button data-d="1">+1</button><button data-d="10">+10</button></div>
      <div class="bts"><button class="sec" data-a="ofrecer">Ofrecer ${euros(oferta)} <small>(${s.intentos} intentos)</small></button><button data-a="pagar">Pagar ${euros(s.pide)}</button></div>`}</div>`, 'regateoP');
    p.querySelectorAll('[data-d]').forEach((b) => { b.onclick = () => { oferta = Math.max(1, Math.min(s.pide, oferta + +b.dataset.d)); pinta(msg, tono); }; });
    const comprar = (v) => { if (lleno()) return aviso('La mochila está llena: vende algo o deja cosas en casa', 2.2, 'mal'); if (!pagar(v, nombre(o))) return; P.inv.push({ ...o, pagado: v }); quitarSitio(s); cerrar(); aviso(`Comprado: <b>${nombre(o)}</b> por ${euros(v)}`, 2.4, 'bien'); window.dispatchEvent(new CustomEvent('meta', { detail: 'comprar' })); };
    p.querySelector('[data-a="pagar"]')?.addEventListener('click', () => comprar(s.pide));
    p.querySelector('[data-a="ofrecer"]')?.addEventListener('click', () => {
      const min = s.pide * (1 - s.tope); s.intentos--;
      if (oferta >= min) return comprar(oferta);
      if (s.intentos <= 0) { s.enfadado = true; return pinta(); }
      const contra = Math.round((s.pide + Math.max(oferta, min)) / 2); s.pide = Math.max(Math.round(min), contra); s.et.material.map.dispose(); const n = etiqueta(s.pide); s.et.material = n.material;
      pinta(azar(['«Ni de broma. Te lo dejo en ', '«¿Me quieres arruinar? Venga, ', '«Uf... lo mínimo, ']) + euros(s.pide) + '.»', 'mal');
    });
  };
  pinta();
}

/* ---------- taller (en casa): limpiar y reparar ---------- */
export function taller(alAcabar) {
  const L = P.inv.map((o, k) => ({ o, k })).filter(({ o }) => o.suc > .1 || o.roto);
  const p = abrir('taller', `<h2>Mesa de trabajo</h2><p class="sub">Limpia y repara para venderlo mucho más caro.</p>${L.length ? `<div class="lista">${L.map(({ o, k }) => `<button class="art" data-k="${k}"><span class="ic">${icono(o)}</span><span class="tx"><b>${nombre(o)}</b><small>${estadoTxt(o)} · ahora vale ~${euros(valorReal(o, mercado()))}</small></span><span class="pr">${o.roto ? (P.tengo.herramientas ? 'Reparar' : ' herramientas') : 'Limpiar'}</span></button>`).join('')}</div>` : '<p class="vacio">No tienes nada sucio ni roto. Ve al rastro a por género.</p>'}`, 'tiendaP');
  p.querySelectorAll('.art').forEach((b) => { b.onclick = () => { const o = P.inv[+b.dataset.k]; if (o.roto) { if (!P.tengo.herramientas) return aviso('Necesitas la caja de herramientas (en el 24 horas)', 2.2, 'mal'); reparar(o, alAcabar); } else limpiar(o, alAcabar); }; });
}
function limpiar(o, alAcabar) {
  const p = abrir('limpiar', `<h2>Frota para limpiar</h2><p class="sub">Mantén pulsado y pasa el ratón por la suciedad</p><div class="mesa"><div class="big">${icono(o)}</div><canvas width="420" height="320"></canvas></div><div class="barra"><i></i></div>`, 'miniP');
  const c = p.querySelector('canvas'), g = c.getContext('2d'); g.fillStyle = '#6a5236'; for (let i = 0; i < 70; i++) { g.globalAlpha = entre(.5, .95); g.beginPath(); g.ellipse(entre(40, 380), entre(30, 290), entre(18, 55), entre(12, 40), Math.random() * 3, 0, 7); g.fill(); }
  const tot = sucio(); let dale = false, hecho = false; const rad = P.tengo.limpiezaPro ? 34 : 22;
  function sucio() { const d = g.getImageData(0, 0, 420, 320).data; let n = 0; for (let i = 3; i < d.length; i += 32) if (d[i] > 40) n++; return n; }
  c.onpointerdown = (e) => { dale = true; frota(e); }; addEventListener('pointerup', () => { dale = false; }); c.onpointermove = (e) => { if (dale) frota(e); };
  let cuenta = 0;
  function frota(e) { if (hecho) return; const r = c.getBoundingClientRect(), x = (e.clientX - r.left) * 420 / r.width, y = (e.clientY - r.top) * 320 / r.height; g.globalCompositeOperation = 'destination-out'; g.globalAlpha = .35; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over';
    if (++cuenta % 6) return; const f = 1 - sucio() / tot; p.querySelector('.barra i').style.width = Math.min(100, f / .92 * 100) + '%';
    if (f > .92) { hecho = true; const antes = valorReal(o, mercado()); o.suc = 0; aviso(`¡Como nuevo! Ahora vale ~<b>${euros(valorReal(o, mercado()))}</b> (antes ${euros(antes)})`, 3, 'bien'); window.dispatchEvent(new CustomEvent('meta', { detail: 'limpiar' })); setTimeout(() => { cerrar(); alAcabar?.(); }, 700); } }
}
function reparar(o, alAcabar) {
  const N = 6; let sig = 1, t = P.tengo.herramientasPro ? 9 : 6.5, fin = false;
  const p = abrir('reparar', `<h2>Repara: aprieta los tornillos en orden</h2><p class="sub">Del 1 al ${N} antes de que acabe el tiempo</p><div class="mesa"><div class="big">${icono(o)}</div>${Array.from({ length: N }, (_, i) => `<button class="tornillo" data-n="${i + 1}" style="left:${entre(8, 86)}%;top:${entre(10, 80)}%">${i + 1}</button>`).join('')}</div><div class="barra t"><i></i></div>`, 'miniP');
  p.querySelectorAll('.tornillo').forEach((b) => { b.onclick = () => { if (fin) return; if (+b.dataset.n === sig) { b.classList.add('ok'); sig++; if (sig > N) { fin = true; o.roto = false; o.suc = Math.max(o.suc, .3); aviso(`¡Reparado! Ahora vale ~<b>${euros(valorReal(o, mercado()))}</b>. Límpialo y valdrá más.`, 3, 'bien'); setTimeout(() => { cerrar(); alAcabar?.(); }, 700); } } else { t -= 1; b.classList.add('mal'); setTimeout(() => b.classList.remove('mal'), 300); } }; });
  const t0 = t, iv = setInterval(() => { if (fin || UI.abierto !== 'reparar') return clearInterval(iv); t -= .05; p.querySelector('.barra i').style.width = Math.max(0, t / t0 * 100) + '%'; if (t <= 0) { fin = true; clearInterval(iv); aviso('Se te ha pasado el tiempo. Inténtalo otra vez.', 2, 'mal'); setTimeout(() => { cerrar(); }, 600); } }, 50);
}

/* ---------- Chollazo: anuncios y compradores ---------- */
/** Cada segundo de juego: los compradores escriben según lo bien de precio que esté cada anuncio. */
export function compradores(dt, alMensaje) {
  for (const [uid, a] of Object.entries(P.anuncios)) { const o = P.inv.find((q) => q.uid === uid); if (!o) { delete P.anuncios[uid]; continue; }
    const v = valorReal(o, mercado()), r = a.precio / Math.max(1, v), p = .045 * Math.max(.03, Math.min(1.4, 1.75 - r)) * (1 + P.fama / 2000);
    if (Math.random() < p * dt) { const quien = azar(NOMBRES), tipo = Math.random();
      let m; if (tipo < .07) m = { quien, txt: azar(['¿Sigue disponible?', 'Hola, ¿lo tienes aún?']), spam: 1 };
      else if (tipo < .12) m = { quien, txt: 'Te pago por adelantado si me lo envías a Marte . Pásame tus datos', estafa: 1 };
      else { const of = Math.round(Math.min(a.precio, v * entre(.75, 1.15)) / (r > 1.15 ? 1 : 1) * (r <= .9 ? entre(.95, 1) : entre(.8, .98))); m = { quien, of: Math.min(a.precio, Math.max(1, of)), txt: of >= a.precio ? `¡Me lo quedo! ${euros(a.precio)} y quedamos hoy.` : azar([`¿Me lo dejas en ${euros(of)}?`, `Te doy ${euros(of)} y voy ahora.`, `${euros(of)} y es tuyo, última oferta.`]) }; }
      m.uid = uid; m.id = Math.random().toString(36).slice(2); P.chats.unshift(m); P.chats = P.chats.slice(0, 30); alMensaje(m); } }
}
export function aceptarOferta(m) { const k = P.inv.findIndex((o) => o.uid === m.uid); if (k < 0) return false; const o = P.inv[k]; P.inv.splice(k, 1); delete P.anuncios[m.uid]; P.chats = P.chats.filter((q) => q.uid !== m.uid); cobrar(m.of, 'Venta en Chollazo'); P.vendidos = (P.vendidos || 0) + 1; const gan = m.of - (o.pagado || 0); aviso(`Vendido a ${m.quien}: <b>${euros(m.of)}</b> · ${gan >= 0 ? 'ganas' : 'pierdes'} ${euros(Math.abs(gan))}`, 3, gan >= 0 ? 'bien' : 'mal'); window.dispatchEvent(new CustomEvent('meta', { detail: 'vender' })); window.dispatchEvent(new CustomEvent('venta', { detail: { o, v: m.of, gan } })); return true; }

/* ---------- Empeños Lolo: compra al momento y tasa ---------- */
export function empenos() {
  const p = abrir('empenos', `<h2>Empeños Lolo</h2><p class="sub">«Te lo compro ya, pero a mi precio.» Tasar cuesta 10 €.</p>${P.inv.length ? `<div class="lista">${P.inv.map((o, k) => { const v = valorReal(o, mercado()) * .5; return `<div class="art"><span class="ic">${icono(o)}</span><span class="tx"><b>${nombre(o)}</b><small>${estadoTxt(o)}${o.tasado ? ` · tasado: ${o.falso ? '<b class="mal">FALSO</b>' : 'auténtico'} · vale ~${euros(valorReal(o, mercado()))}` : ''}</small></span>${o.tasado ? '' : `<button class="sec" data-t="${k}">Tasar</button>`}<button data-v="${k}">Vender ${euros(v)}</button></div>`; }).join('')}</div>` : '<p class="vacio">No llevas nada en la mochila.</p>'}`, 'tiendaP');
  p.querySelectorAll('[data-v]').forEach((b) => { b.onclick = () => { const o = P.inv[+b.dataset.v], v = valorReal(o, mercado()) * .5; P.inv.splice(+b.dataset.v, 1); delete P.anuncios[o.uid]; cobrar(v, 'Empeños'); window.dispatchEvent(new CustomEvent('meta', { detail: 'vender' })); empenos(); }; });
  p.querySelectorAll('[data-t]').forEach((b) => { b.onclick = () => { if (!pagar(10, 'Tasación')) return; P.inv[+b.dataset.t].tasado = true; empenos(); }; });
}
