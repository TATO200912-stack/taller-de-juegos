// El móvil (Tab): pantalla de inicio con apps, como uno de verdad.
// Chollazo (vender), Mensajes, Contactos (taxi, Vane te trae el coche, El Turco, mecánico), Mapa con GPS,
// Historia, Objetivos, Banco, Amigos y Ajustes.
import { euros } from './base.js';
import { P, aviso, borrar, pagar as pagarA, horaTxt } from './estado.js';
import { nombre, icono, valorReal, estadoTxt } from './objetos.js';
import { mercado, aceptarOferta } from './mercado.js';
import { abrir, cerrar, UI } from './ui.js';
import { METAS } from './metas.js';
import { svg } from './iconos.js';

let pest = 'inicio';
const estimado = (o) => (o.falso && !o.tasado && !P.tengo.lupa ? valorReal({ ...o, falso: false }, mercado()) : valorReal(o, mercado()));
const CAPS = ['Recién llegado', 'La calle', 'Negocio propio', 'Guerra con los Cuervos', 'El casino', 'El gran golpe'];
export const SITIOS_TAXI = [
  ['Tu piso', -60, -8.5], ['El rastro', -98, -1.5], ['NOVA', -22, 8.5], ['Gran Casino', 42, 8.5], ['Armería El Calibre', 12, 12], ['El Turco', 90, -1.5],
  ['Autos La Movida', 30, 41.5], ['Polígono · nave 3', 25, -41.5], ['Gasolinera', -18.5, -41.5], ['Parque', -18.5, 41.5], ['Boutique', 22, -1.5], ['24 horas', -6, 1.5]];

export function movil(red, pestaña) {
  if (pestaña) pest = pestaña; const pe = window.pe;
  const nuevos = P.chats.filter((m) => !m.leido).length, H = pe?.historia;
  const APPS = [['cosas', '', 'Chollazo', '#2fbf71', P.anuncios ? Object.keys(P.anuncios).length : 0], ['chats', '', 'Mensajes', '#3a8aff', nuevos], ['contactos', '', 'Contactos', '#3ac86a', 0], ['mapa', '', 'Mapa', '#ff8a3a', 0],
    ['historia', '', 'Historia', '#ffd23a', 0], ['metas', '', 'Objetivos', '#c04aff', 0], ['banco', '', 'Banco', '#1a8a6a', 0], ['amigos', '', 'Amigos', '#ff4a8a', red?.n || 0], ['ajustes', '', 'Ajustes', '#5a5a6a', 0]];
  let h = '', titulo = '';
  if (pest === 'inicio') {
    const sig = H?.siguiente(), act = H?.activa;
    h = `<div class="reloj-m">${horaTxt()}</div><div class="fecha-m">Día ${P.dia}</div>
      ${act ? `<div class="widget"> <b>${act.m.n}</b><small>${H.texto()}</small></div>` : sig ? `<div class="widget"> Siguiente misión: <b>${sig.n}</b><small>Capítulo ${sig.cap + 1} · ${CAPS[sig.cap]}</small></div>` : ''}
      <div class="apps">${APPS.map(([k, ic, n, c, b]) => `<button class="appi" data-t="${k}"><span style="background:${c}">${svg(k, 30)}${b ? `<i>${b}</i>` : ''}</span><small>${n}</small></button>`).join('')}</div>`;
  }
  if (pest === 'cosas') { titulo = 'Chollazo';
    h = `<p class="sub">Anuncia lo que llevas en la mochila (${P.inv.length}/${P.cap}). Cuanto más barato, antes te escriben.</p>`;
    h += P.inv.length ? P.inv.map((o, k) => { const a = P.anuncios[o.uid], est = estimado(o);
      return `<div class="chat"><div class="de">${icono(o)} ${nombre(o)} <small>· ${estadoTxt(o)}${o.pagado ? ' · te costó ' + euros(o.pagado) : ''}</small>${a ? '<span class="etq">ANUNCIADO</span>' : ''}</div>
        <p style="opacity:.7;font-size:13px">Se suele vender por ~${euros(est)}${o.suc > .1 || o.roto ? ' (límpialo o arréglalo en casa y valdrá más)' : ''}</p>
        <div class="precio"><button data-p="${k}" data-d="-10">−10</button><button data-p="${k}" data-d="-1">−1</button><b>${euros(a ? a.precio : o.precioPensado || Math.round(est * 1.1))}</b><button data-p="${k}" data-d="1">+1</button><button data-p="${k}" data-d="10">+10</button>
        ${a ? `<button class="sec" data-quita="${k}">Quitar</button>` : `<button style="background:#3ae89a;color:#111" data-anuncia="${k}">Anunciar</button>`}</div></div>`; }).join('') : '<p class="vacio">La mochila está vacía. Compra cosas en el rastro (al oeste de la calle mayor).</p>';
  }
  if (pest === 'chats') { titulo = 'Mensajes';
    const L = P.chats; L.forEach((m) => { m.leido = true; });
    h = L.length ? L.map((m) => { const o = P.inv.find((q) => q.uid === m.uid);
      return `<div class="chat ${m.estafa ? 'estafa' : ''}"><div class="de">${m.quien} <small>· ${o ? nombre(o) : 'ya vendido'}</small></div><p>${m.txt}</p><div class="fila">
        ${m.of && o ? `<button data-ok="${m.id}">Aceptar ${euros(m.of)}</button>` : ''}${m.estafa ? `<button class="sec" data-no="${m.id}">Bloquear (es una estafa)</button>` : `<button class="sec" data-no="${m.id}">${m.of ? 'Rechazar' : 'Borrar'}</button>`}</div></div>`; }).join('') : '<p class="vacio">Todavía no te ha escrito nadie. Anuncia algo en Chollazo.</p>';
  }
  if (pest === 'contactos') { titulo = 'Contactos';
    const C = [['taxi', '', 'Taxi Movida', 'Te lleva a donde quieras'], ['vane', '', 'Vane', P.garaje?.length ? 'Te trae tu coche (50 €)' : 'Cuando tengas coche, te lo trae'], ['turco', '', 'El Turco', P.estrellas ? `Que se olviden de ti: ${euros(250 * P.estrellas)}` : 'Nadie te busca ahora'], ['meca', '', 'Mecánico', 'Arregla el coche en el que vas (200 €)']];
    h = C.map(([k, ic, n, s]) => `<button class="contacto" data-llama="${k}"><span>${svg({ taxi: 'taxi', vane: 'coche', turco: 'gorra', meca: 'llave' }[k], 28)}</span><b>${n}<small>${s}</small></b><em>${svg('telefono', 20)}</em></button>`).join('');
  }
  if (pest === 'taxi') { titulo = 'Taxi Movida';
    h = `<p class="sub">${P.estrellas ? 'Con la policía detrás no te coge ningún taxi.' : '¿A dónde vamos?'}</p>` + SITIOS_TAXI.map(([n, x, z], i) => { const d = Math.hypot(x - P.x, z - P.z), pr = Math.round(15 + d * .25); return `<button class="contacto" data-taxi="${i}" ${P.estrellas || P.zona !== 'calle' ? 'disabled' : ''}><span>${svg('pin', 26)}</span><b>${n}<small>${Math.round(d)} m</small></b><em>${euros(pr)}</em></button>`; }).join('');
  }
  if (pest === 'mapa') { titulo = 'Mapa'; h = `<p class="sub">Toca el mapa para marcar a dónde vas: el GPS te lleva con el rombo amarillo.</p><canvas id="mapaM" width="340" height="250"></canvas>${P.gps ? '<div class="fila"><button class="sec" data-a="sinGps">Quitar el GPS</button></div>' : ''}
    <div class="leyenda"><span style="--c:#ffb03a">R</span>Rastro <span style="--c:#c04aff">N</span>NOVA <span style="--c:#ffd23a">$</span>Casino <span style="--c:#ff3a3a">T</span>Turco <span style="--c:#ff4a4a">A</span>Coches <span style="--c:#ffd23a">L</span>Nave <span style="--c:#ff5a3a">G</span>Gasolinera</div>`; }
  if (pest === 'historia' && H) { titulo = 'Historia'; const sig = H.siguiente();
    h = `<p class="sub">${Object.keys(P.historia?.hechas || {}).length} de ${H.MISIONES.length} misiones. Entre una y otra, la ciudad es tuya.</p>` + CAPS.map((c, i) => `<p class="cap">Capítulo ${i + 1} · ${c}</p>` + H.MISIONES.filter((m) => m.cap === i).map((m) => `<div class="meta-l ${P.historia?.hechas?.[m.id] ? 'hecha' : sig === m ? 'ahora' : ''}"><i></i><span>${m.n}${m.premio ? ` <small style="opacity:.6">· ${euros(m.premio)}</small>` : ''}</span></div>`).join('')).join(''); }
  if (pest === 'metas') { titulo = 'Objetivos';
    const k = METAS.findIndex((m) => !P.metas[m.id]);
    h = METAS.map((m, i) => `<div class="meta-l ${P.metas[m.id] ? 'hecha' : i === k ? 'ahora' : ''}"><i></i><span>${m.txt}${m.premio ? ` <small style="opacity:.6">· premio ${euros(m.premio)}</small>` : ''}</span></div>`).join(''); }
  if (pest === 'banco') { titulo = 'Banco';
    const fila = (a, b) => `<div class="bfila"><span>${a}</span><b>${b}</b></div>`;
    h = `<div class="saldo"><small>Saldo</small><b>${euros(P.dinero)}</b></div>` + fila('Ganado en total', euros(P.ganado)) + fila('Gastado en total', euros(P.gastado)) + fila('Casino', (P.casino >= 0 ? '+' : '') + euros(P.casino)) +
      `<p class="cap">Lo que tienes</p>` + fila('Coches', P.garaje?.length || 0) + fila('Nave 3', P.nave ? `${P.nave.macetas.length} macetas` : 'no') + fila('Camellos', P.camellos?.length || 0) + fila('Chispa', `${P.merca || 0} bolsitas`) + fila('Armas', Object.keys(P.armas || {}).length - 1) + fila('Fama', Math.round(P.fama)); }
  if (pest === 'amigos') { titulo = 'Amigos';
    const L = red ? [...red.otros.entries()].map(([id, a]) => ({ id, n: a.obj.n || 'Alguien', e: a.obj.e })) : [];
    h = `<p class="sub">Comparte este enlace: quien lo abra aparece en tu misma ciudad. Si estáis cerca en una misión, peleáis juntos y os repartís el premio.</p><div class="codigo">${red ? red.sala : '----'}</div>
      <div class="fila" style="justify-content:center"><button data-a="copiar">Copiar enlace</button></div>
      <p class="cap">En la ciudad ahora</p>${L.length ? L.map((f) => `<div class="chat"><div class="de">${f.n} ${f.e ? '<span style="color:#ff5a5a">' + '★'.repeat(f.e) + '</span>' : ''}</div><div class="fila"><button data-dar="${f.id}" data-v="100">Pasar 100 €</button><button data-dar="${f.id}" data-v="1000">Pasar 1.000 €</button><button class="sec" data-gps-amigo="${f.id}">Ir</button></div></div>`).join('') : '<p class="vacio">Solo estás tú. Pásale el enlace a alguien.</p>'}`; }
  if (pest === 'ajustes') { titulo = 'Ajustes';
    h = `<p class="cap">Controles</p><p class="sub">WASD andar · Mayús correr · E usar · F subir o bajar del coche · Clic disparar · mantén Q para la ruleta de armas · R recargar · V cambiar de cámara · Z X C saludar</p>
      <div class="fila" style="margin-top:20px"><button class="sec" data-a="borrar">Empezar de cero</button></div>`; }

  const p = abrir('movil', `<div class="barraM"><span>${horaTxt()}</span><span>${red?.n ? ' ' + red.n + ' · ' : ''} </span></div>${pest === 'inicio' ? '' : `<div class="cabM"><button data-t="${pest === 'taxi' ? 'contactos' : 'inicio'}">‹</button><b>${titulo}</b></div>`}<div class="app ${pest}">${h}</div><button class="home" data-t="inicio"></button>`, 'movilP');
  p.querySelectorAll('[data-t]').forEach((b) => { b.onclick = () => movil(red, b.dataset.t); });
  p.querySelectorAll('[data-d]').forEach((b) => { b.onclick = () => { const o = P.inv[+b.dataset.p], a = P.anuncios[o.uid]; o.precioPensado = Math.max(1, (a ? a.precio : o.precioPensado || Math.round(estimado(o) * 1.1)) + +b.dataset.d); if (a) a.precio = o.precioPensado; movil(red); }; });
  p.querySelectorAll('[data-anuncia]').forEach((b) => { b.onclick = () => { const o = P.inv[+b.dataset.anuncia]; P.anuncios[o.uid] = { precio: o.precioPensado || Math.round(estimado(o) * 1.1) }; aviso('Anuncio publicado. Te escribirán al móvil.', 2, 'bien'); window.dispatchEvent(new CustomEvent('meta', { detail: 'anunciar' })); movil(red); }; });
  p.querySelectorAll('[data-quita]').forEach((b) => { b.onclick = () => { delete P.anuncios[P.inv[+b.dataset.quita].uid]; movil(red); }; });
  p.querySelectorAll('[data-ok]').forEach((b) => { b.onclick = () => { const m = P.chats.find((q) => q.id === b.dataset.ok); if (m) aceptarOferta(m); movil(red); }; });
  p.querySelectorAll('[data-no]').forEach((b) => { b.onclick = () => { P.chats = P.chats.filter((q) => q.id !== b.dataset.no); movil(red); }; });
  p.querySelectorAll('[data-dar]').forEach((b) => { b.onclick = () => { const v = +b.dataset.v; if (!pagarA(v)) return; red.dar(b.dataset.dar, v); aviso(`Has pasado ${euros(v)}`, 2, 'bien'); }; });
  p.querySelectorAll('[data-gps-amigo]').forEach((b) => { b.onclick = () => { const a = red.otros.get(b.dataset.gpsAmigo); if (a) { P.gps = { x: a.x, z: a.z }; aviso('GPS marcado hacia tu amigo', 2, 'bien'); cerrar(); } }; });
  p.querySelectorAll('[data-llama]').forEach((b) => { b.onclick = () => llamar(b.dataset.llama, red); });
  p.querySelectorAll('[data-taxi]').forEach((b) => { b.onclick = () => { const [n, x, z] = SITIOS_TAXI[+b.dataset.taxi], pr = Math.round(15 + Math.hypot(x - P.x, z - P.z) * .25); if (!pagarA(pr, 'Taxi')) return; cerrar(); if (pe.J.coche) { pe.J.coche.ocupado = false; pe.J.coche = null; } pe.ir('calle', x, z, pe.J.yaw, () => { if (window.pe.pasaTiempo) window.pe.pasaTiempo(8); aviso(`Taxi: has llegado a <b>${n}</b>`, 2.4, 'bien'); }); }; });
  p.querySelector('[data-a="copiar"]')?.addEventListener('click', () => { navigator.clipboard?.writeText(red.enlace()); aviso('Enlace copiado. Pásaselo a tus amigos.', 2.2, 'bien'); });
  p.querySelector('[data-a="sinGps"]')?.addEventListener('click', () => { P.gps = null; movil(red); });
  p.querySelector('[data-a="borrar"]')?.addEventListener('click', (e) => { if (e.target.dataset.seguro) borrar(); e.target.dataset.seguro = 1; e.target.textContent = '¿Seguro? Se borra todo. Pulsa otra vez'; });
  const cv = p.querySelector('#mapaM'); if (cv) pintaMapa(cv, red);
}

function pintaMapa(cv, red) {
  const pe = window.pe, M = pe.mini, g = cv.getContext('2d'), W = cv.width, Hh = cv.height, x0 = -140, z0 = -95, w = 250, hh = 184, k = Math.min(W / w, Hh / hh);
  const aPx = (x, z) => [(x - x0) * k, (z - z0) * k];
  g.fillStyle = '#111'; g.fillRect(0, 0, W, Hh); g.drawImage(M.F, (x0 - M.MX) * M.ESC, (z0 - M.MZ) * M.ESC, w * M.ESC, hh * M.ESC, 0, 0, w * k, hh * k);
  for (const i of M.ICONOS) { const [x, y] = aPx(i.x, i.z); g.beginPath(); g.arc(x, y, 7, 0, 7); g.fillStyle = i.color; g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#000'; g.stroke(); g.fillStyle = '#fff'; g.font = '700 9px Fredoka'; g.textAlign = 'center'; g.fillText(i.letra, x, y + 3); }
  const d = pe.historia?.destino(); if (d && d.zona === 'calle') { const [x, y] = aPx(d.x, d.z); g.fillStyle = '#ffd23a'; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); }
  if (P.gps) { const [x, y] = aPx(P.gps.x, P.gps.z); g.strokeStyle = '#3ad8ff'; g.lineWidth = 3; g.beginPath(); g.moveTo(x - 6, y - 6); g.lineTo(x + 6, y + 6); g.moveTo(x + 6, y - 6); g.lineTo(x - 6, y + 6); g.stroke(); }
  for (const a of red?.otros.values() || []) { const [x, y] = aPx(a.x, a.z); g.fillStyle = '#3ad8ff'; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); }
  if (P.zona === 'calle') { const [x, y] = aPx(P.x, P.z); g.save(); g.translate(x, y); g.rotate(-(pe.J.coche ? pe.J.coche.r + Math.PI : pe.J.yaw)); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -8); g.lineTo(6, 6); g.lineTo(-6, 6); g.fill(); g.restore(); }
  cv.onclick = (e) => { const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * W / r.width / k + x0, z = (e.clientY - r.top) * Hh / r.height / k + z0; P.gps = { x, z }; aviso('GPS marcado. Sigue el rombo amarillo.', 2, 'bien'); movil(red, 'mapa'); };
}

function llamar(k, red) {
  const pe = window.pe;
  if (k === 'taxi') return movil(red, 'taxi');
  if (k === 'vane') { if (!P.garaje?.length) return aviso('Vane: «Primero cómprate un coche, anda».', 2.6); if (P.zona !== 'calle') return aviso('Vane: «Sal a la calle y te lo llevo».', 2.4); if (!pagarA(50, 'Vane')) return; cerrar(); setTimeout(() => { pe.negocio.traer(0); aviso('Vane: «Ahí lo tienes, sin un rasguño».', 2.6, 'bien'); }, 1500); return; }
  if (k === 'turco') { if (!P.estrellas) return aviso('El Turco: «Nadie te busca. No me hagas perder el tiempo».', 2.6); if (!pagarA(250 * P.estrellas, 'El Turco')) return; pe.crimen.olvidar(); cerrar(); aviso('El Turco: «Hecho. Ya no te busca nadie».', 2.6, 'bien'); return; }
  if (k === 'meca') { const c = pe.J.coche; if (!c) return aviso('Mecánico: «Llámame cuando vayas en el coche».', 2.4); if (c.quemado) return aviso('Mecánico: «Eso ya no tiene arreglo».', 2.4); if (!pagarA(200, 'Mecánico')) return; c.dano = 0; cerrar(); aviso('Coche como nuevo', 2, 'bien'); }
}
export const movilAbierto = () => UI.abierto === 'movil';
