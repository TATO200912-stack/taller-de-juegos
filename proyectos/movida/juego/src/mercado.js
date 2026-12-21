// La compraventa: puestos del rastro con regateo, taller de limpiar y reparar, la app Chollazo con compradores, y Empeños.
import * as THREE from 'three';
import { $, euros, azar, entre } from './base.js';
import { P, aviso, pagar, cobrar } from './estado.js';
import { nuevoObjeto, nombre, icono, valorTope, valorReal, estadoTxt, modelo, porId, detalle, pistaHtml, averia } from './objetos.js';
import { abrir, cerrar, UI } from './ui.js';
import { sonido } from './audio.js';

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
/* ---------- la mesa de trabajo: foto del objeto de verdad y minijuegos por fases ---------- */
let fotoR = null;
/** Foto del modelo 3D del objeto (para la mesa), con su suciedad o su rotura. */
function fotoObjeto(o, w = 520, h = 360) {
  try { if (!fotoR) { fotoR = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); fotoR.outputColorSpace = THREE.SRGBColorSpace; }
    fotoR.setSize(w, h, false); const esc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, w / h, .01, 50); esc.add(new THREE.HemisphereLight(0xfff4e0, 0x3a2e24, 1.6)); const d = new THREE.DirectionalLight(0xffffff, 2.2); d.position.set(1.5, 3, 2); esc.add(d);
    const m = modelo(o); esc.add(m); const b = new THREE.Box3().setFromObject(m), s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()), r = Math.max(s.x, s.y, s.z);
    cam.position.set(c.x + r * .9, c.y + r * .8, c.z + r * 1.9); cam.lookAt(c); fotoR.render(esc, cam); return fotoR.domElement.toDataURL(); } catch { return ''; } }
const pinta = (p, o) => { const f = fotoObjeto(o); p.querySelector('.foto').style.backgroundImage = f ? `url(${f})` : ''; };
/** Acaba un trabajo: nota de 1 a 3 estrellas según la precisión, que da un extra al precio. */
function nota(o, prec, alAcabar, txt) {
  const est = prec > .85 ? 3 : prec > .6 ? 2 : 1, antes = valorReal(o, mercado()); o.acabado = Math.max(o.acabado || 0, (est - 1) / 2);
  const p = abrir('nota', `<h2>${txt}</h2><div class="estrellas">${[1, 2, 3].map((i) => `<i class="${i <= est ? 'on' : ''}">★</i>`).join('')}</div><p class="sub">${['Hecho a lo bruto', 'Buen trabajo', 'Trabajo de profesional'][est - 1]}${est > 1 ? ` · +${est === 3 ? 15 : 8} % de valor` : ''}</p><p class="vale">Ahora vale <b>~${euros(valorReal(o, mercado()))}</b></p><div class="bts"><button data-a="ok">Seguir</button></div>`, 'miniP');
  void antes; p.querySelector('[data-a="ok"]').onclick = () => { cerrar(); alAcabar?.(); }; window.dispatchEvent(new CustomEvent('meta', { detail: o.roto === false ? 'reparar' : 'limpiar' }));
}

/** Limpiar: 1) rocía las manchas duras con el espray, 2) frota la suciedad, 3) pule en círculos hasta que brille. */
function limpiar(o, alAcabar) {
  const p = abrir('limpiar', `<h2>Limpieza</h2><p class="sub fase">1 · Rocía las manchas duras (clic)</p><div class="mesa grande"><div class="foto"></div><canvas width="520" height="360"></canvas><div class="herr">Espray</div></div><div class="barra"><i></i></div>`, 'miniP');
  pinta(p, o); const c = p.querySelector('canvas'), g = c.getContext('2d'), fase = p.querySelector('.fase'), herr = p.querySelector('.herr'), barra = p.querySelector('.barra i');
  const manchas = Array.from({ length: 4 + (o.suc * 4 | 0) }, () => ({ x: entre(70, 450), y: entre(60, 300), r: entre(24, 40), moja: 0 }));
  g.fillStyle = '#6a5236'; for (let i = 0; i < 60; i++) { g.globalAlpha = entre(.45, .9); g.beginPath(); g.ellipse(entre(40, 480), entre(30, 330), entre(18, 55), entre(12, 40), Math.random() * 3, 0, 7); g.fill(); }
  const pintaManchas = () => { for (const m of manchas) { g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.fillStyle = m.moja ? '#4a6a7a' : '#2e2016'; g.beginPath(); g.arc(m.x, m.y, m.r, 0, 7); g.fill(); } };
  pintaManchas(); g.globalAlpha = 1; let estado = 1, dale = false, cuenta = 0, fallos = 0, tot = 0, giro = 0, ultA = null, brillo = 0, pulidoT = 0;
  const sucio = () => { const d = g.getImageData(0, 0, 520, 360).data; let n = 0; for (let i = 3; i < d.length; i += 40) if (d[i] > 40) n++; return n; };
  const pos = (e) => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * 520 / r.width, (e.clientY - r.top) * 360 / r.height]; };
  c.onpointerdown = (e) => { const [x, y] = pos(e); dale = true;
    if (estado === 1) { const m = manchas.find((q) => !q.moja && Math.hypot(q.x - x, q.y - y) < q.r + 8); if (m) { m.moja = 1; sonido('tic'); g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(120,200,255,.35)'; for (let i = 0; i < 14; i++) { g.beginPath(); g.arc(m.x + entre(-m.r, m.r), m.y + entre(-m.r, m.r), entre(2, 5), 0, 7); g.fill(); } g.fillStyle = '#4a6a7a'; g.beginPath(); g.arc(m.x, m.y, m.r * .9, 0, 7); g.fill(); }
      else fallos++; barra.style.width = manchas.filter((q) => q.moja).length / manchas.length * 100 + '%';
      if (manchas.every((q) => q.moja)) { estado = 2; tot = sucio(); fase.textContent = '2 · Frota la suciedad (mantén pulsado y mueve)'; herr.textContent = 'Bayeta'; barra.style.width = '0%'; } } };
  addEventListener('pointerup', () => { dale = false; ultA = null; }, { once: false });
  c.onpointermove = (e) => { if (!dale) return; const [x, y] = pos(e);
    if (estado === 2) { g.globalCompositeOperation = 'destination-out'; g.globalAlpha = .4; g.beginPath(); g.arc(x, y, P.tengo.limpiezaPro ? 34 : 24, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
      if (++cuenta % 6) return; const f = 1 - sucio() / tot; barra.style.width = Math.min(100, f / .9 * 100) + '%'; if (Math.random() < .3) sonido('tic', { vol: .2 });
      if (f > .9) { g.clearRect(0, 0, 520, 360); estado = 3; fase.textContent = '3 · Pule en círculos hasta que brille'; herr.textContent = 'Paño'; barra.style.width = '0%'; } }
    else if (estado === 3) { const a = Math.atan2(y - 180, x - 260); if (ultA !== null) { let d = a - ultA; d = ((d + Math.PI * 3) % (Math.PI * 2)) - Math.PI; if (Math.abs(d) < 1) giro += Math.abs(d); } ultA = a; brillo = Math.min(1, giro / (Math.PI * 2 * 5));
      g.clearRect(0, 0, 520, 360); g.globalAlpha = brillo * .8; for (let i = 0; i < 8; i++) { const sx = 260 + Math.cos(i * .8 + giro) * 120, sy = 180 + Math.sin(i * 1.3 + giro) * 90; g.fillStyle = '#fffbe0'; g.beginPath(); g.moveTo(sx, sy - 10); g.lineTo(sx + 3, sy); g.lineTo(sx, sy + 10); g.lineTo(sx - 3, sy); g.fill(); g.beginPath(); g.moveTo(sx - 10, sy); g.lineTo(sx, sy + 3); g.lineTo(sx + 10, sy); g.lineTo(sx, sy - 3); g.fill(); } g.globalAlpha = 1;
      barra.style.width = brillo * 100 + '%'; if (brillo >= 1 && estado === 3) { estado = 4; o.suc = 0; sonido('premio'); setTimeout(() => nota(o, Math.max(0, 1 - fallos * .12), alAcabar, '¡Como nuevo!'), 400); } } };
}

/** Reparar: 1) desenrosca la tapa girando cada tornillo, 2) encuentra la pieza rota con la lupa, 3) suelda siguiendo la grieta. */
function reparar(o, alAcabar) {
  const p = abrir('reparar', `<h2>Reparación · ${averia(o) || 'Avería'}</h2><p class="sub fase">1 · Desenrosca los tornillos: pulsa encima y gira en círculos</p><div class="mesa grande"><div class="foto"></div><canvas width="520" height="360"></canvas><div class="herr">Destornillador</div></div><div class="barra t"><i></i></div>`, 'miniP');
  pinta(p, o); const c = p.querySelector('canvas'), g = c.getContext('2d'), fase = p.querySelector('.fase'), herr = p.querySelector('.herr'), barra = p.querySelector('.barra i');
  const pos = (e) => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * 520 / r.width, (e.clientY - r.top) * 360 / r.height]; };
  let estado = 1, dale = false, fallos = 0, t = P.tengo.herramientasPro ? 60 : 45, fin = false, sel = null, ultA = null, lupa = null, sold = 0, fuera = 0;
  const torn = [[70, 60], [450, 60], [70, 300], [450, 300]].map(([x, y]) => ({ x, y, giro: 0, fuera: false }));
  const piezas = Array.from({ length: 6 }, (_, i) => ({ x: 130 + (i % 3) * 130, y: 120 + (i / 3 | 0) * 120, w: 90, h: 70, rota: false })); piezas[Math.random() * 6 | 0].rota = true;
  const grieta = (() => { const L = []; let x = 90, y = entre(140, 220); for (let i = 0; i <= 24; i++) { L.push([x, y]); x += 14.5; y = Math.max(80, Math.min(290, y + entre(-18, 18))); } return L; })();
  const tapa = () => { g.fillStyle = 'rgba(60,64,72,.94)'; g.fillRect(40, 30, 440, 300); g.strokeStyle = '#8a8e98'; g.lineWidth = 3; g.strokeRect(40, 30, 440, 300); g.fillStyle = '#9aa0aa'; g.font = '700 18px Fredoka'; g.textAlign = 'center'; g.fillText('TAPA', 260, 186); };
  function dibuja() { g.clearRect(0, 0, 520, 360);
    if (estado === 1) { tapa(); for (const q of torn) { if (q.fuera) continue; g.save(); g.translate(q.x, q.y); g.rotate(q.giro); g.fillStyle = '#c8ccd4'; g.beginPath(); g.arc(0, 0, 16, 0, 7); g.fill(); g.strokeStyle = '#4a4e58'; g.lineWidth = 4; g.beginPath(); g.moveTo(-9, 0); g.lineTo(9, 0); g.moveTo(0, -9); g.lineTo(0, 9); g.stroke(); g.restore();
        g.strokeStyle = 'rgba(255,210,58,.8)'; g.lineWidth = 3; g.beginPath(); g.arc(q.x, q.y, 22, -Math.PI / 2, -Math.PI / 2 + Math.min(1, q.giro / (Math.PI * 4)) * Math.PI * 2); g.stroke(); } }
    if (estado === 2) { g.fillStyle = 'rgba(24,26,32,.92)'; g.fillRect(40, 30, 440, 300); for (const q of piezas) { g.fillStyle = '#2f6a4a'; g.fillRect(q.x - q.w / 2, q.y - q.h / 2, q.w, q.h); g.fillStyle = '#c8a04a'; for (let i = 0; i < 6; i++) g.fillRect(q.x - q.w / 2 + 8 + i * 13, q.y + q.h / 2 - 8, 6, 8); g.fillStyle = '#1a1a1e'; g.fillRect(q.x - 18, q.y - 14, 36, 24); }
      if (lupa) { g.save(); g.beginPath(); g.arc(lupa[0], lupa[1], 46, 0, 7); g.clip(); g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(0, 0, 520, 360); for (const q of piezas) if (q.rota && Math.hypot(q.x - lupa[0], q.y - lupa[1]) < 80) { g.strokeStyle = '#ff5a3a'; g.lineWidth = 2; g.beginPath(); g.moveTo(q.x - 30, q.y - 20); g.lineTo(q.x - 5, q.y); g.lineTo(q.x - 15, q.y + 8); g.lineTo(q.x + 25, q.y + 25); g.stroke(); g.fillStyle = '#ffd23a'; for (let i = 0; i < 4; i++) g.fillRect(q.x + entre(-20, 20), q.y + entre(-20, 20), 2, 2); } g.restore(); g.strokeStyle = '#e8e8f0'; g.lineWidth = 5; g.beginPath(); g.arc(lupa[0], lupa[1], 46, 0, 7); g.stroke(); g.beginPath(); g.moveTo(lupa[0] + 33, lupa[1] + 33); g.lineTo(lupa[0] + 62, lupa[1] + 62); g.stroke(); } }
    if (estado === 3) { g.fillStyle = 'rgba(24,26,32,.92)'; g.fillRect(40, 30, 440, 300); g.strokeStyle = '#ff5a3a'; g.lineWidth = 3; g.setLineDash([6, 5]); g.beginPath(); grieta.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); g.setLineDash([]);
      g.strokeStyle = '#d8dce4'; g.lineWidth = 7; g.beginPath(); for (let i = 0; i <= sold; i++) { const [x, y] = grieta[i]; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); const [nx, ny] = grieta[Math.min(sold + 1, grieta.length - 1)]; g.fillStyle = '#ffd23a'; g.beginPath(); g.arc(nx, ny, 9, 0, 7); g.fill(); } }
  dibuja();
  c.onpointerdown = (e) => { if (fin) return; dale = true; const [x, y] = pos(e);
    if (estado === 1) { sel = torn.find((q) => !q.fuera && Math.hypot(q.x - x, q.y - y) < 30) || null; ultA = null; }
    if (estado === 2) { const q = piezas.find((q) => Math.abs(q.x - x) < q.w / 2 && Math.abs(q.y - y) < q.h / 2); if (q?.rota) { sonido('meta'); estado = 3; fase.textContent = '3 · Suelda: sigue la grieta sin salirte, del principio al final'; herr.textContent = 'Soldador'; barra.style.width = '0%'; } else if (q) { fallos++; t -= 4; sonido('mal'); } dibuja(); } };
  addEventListener('pointerup', () => { dale = false; sel = null; });
  c.onpointermove = (e) => { if (fin) return; const [x, y] = pos(e);
    if (estado === 1 && dale && sel) { const a = Math.atan2(y - sel.y, x - sel.x); if (ultA !== null) { let d = a - ultA; d = ((d + Math.PI * 3) % (Math.PI * 2)) - Math.PI; if (Math.abs(d) < 1.2) sel.giro += Math.abs(d); } ultA = a;
      if (sel.giro >= Math.PI * 4) { sel.fuera = true; sel = null; sonido('tic'); if (torn.every((q) => q.fuera)) { estado = 2; fase.textContent = '2 · Pasa la lupa por las placas y pulsa en la que esté rota'; herr.textContent = 'Lupa'; } } dibuja(); }
    if (estado === 2) { lupa = [x, y]; dibuja(); }
    if (estado === 3 && dale) { const [nx, ny] = grieta[sold + 1] || []; if (nx === undefined) return; const d = Math.hypot(nx - x, ny - y); if (d < 16) { sold++; if (Math.random() < .5) sonido('tic', { vol: .15 }); g.fillStyle = '#fff2a0'; for (let i = 0; i < 6; i++) g.fillRect(x + entre(-12, 12), y + entre(-12, 12), 2, 2); } else if (d > 40) { fuera += .02; }
      barra.style.width = sold / (grieta.length - 1) * 100 + '%'; dibuja();
      if (sold >= grieta.length - 1) { fin = true; o.roto = false; o.suc = Math.max(o.suc || 0, .3); sonido('premio'); setTimeout(() => nota(o, Math.max(0, 1 - fallos * .2 - fuera), alAcabar, '¡Reparado! (límpialo y valdrá más)'), 400); } } };
  const t0 = t, iv = setInterval(() => { if (fin || UI.abierto !== 'reparar') return clearInterval(iv); t -= .05; if (estado !== 3 || !dale) { /* el tiempo corre siempre */ } p.querySelector('.barra.t i').style.background = t < 10 ? '#ff5a3a' : ''; if (estado !== 3) barra.style.width = Math.max(0, t / t0 * 100) + '%'; if (t <= 0) { fin = true; clearInterval(iv); aviso('Se te ha pasado el tiempo. Inténtalo otra vez.', 2, 'mal'); setTimeout(() => cerrar(), 600); } }, 50);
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
