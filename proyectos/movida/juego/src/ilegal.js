// El lado oscuro de la ciudad: El Turco en el callejón, trapicheo de noche, falsificaciones, carteristas, atracos,
// la timba, los encargos en coche y la policía con sus estrellas. Todo es inventado y de juego.
import * as THREE from 'three';
import { caja, cil, junta, malla, MAT, neon, letrero, euros, azar, entre, $ } from './base.js';
import { P, aviso, pagar, cobrar } from './estado.js';
import { crearPersona, aspecto } from './gente.js';
import { nuevoObjeto } from './objetos.js';
import { abrir, cerrar, tienda, UI } from './ui.js';
import { sonido, sirenaVol } from './audio.js';
import { fama } from './noche.js';
import { empunar, postura } from './armas.js';
import { MUROS } from './ciudad.js';

export const TURCO = { x: 95.5, z: -5.4 }, TIMBA = { x: 86, z: 6.6 };
const ESQUINAS = [{ x: 93, z: 5.8, n: 'el callejón' }, { x: -14, z: 6.2, n: 'la puerta de NOVA' }, { x: -100, z: 3, n: 'la entrada del rastro' }, { x: 60, z: -6.3, n: 'el banco de la acera' }, { x: 34, z: 6.4, n: 'el lateral del casino' }, { x: -76, z: -6.3, n: 'el portal oscuro' }];
const DESTINOS = [{ x: -128, z: 0, n: 'el fondo del rastro' }, { x: 98, z: 0, n: 'el callejón' }, { x: -60, z: -5, n: 'tu portal' }, { x: 42, z: 5, n: 'la puerta del casino' }, { x: -90, z: 0, n: 'la esquina oeste' }, { x: 70, z: 0, n: 'el cruce del este' }, { x: -118, z: 18, n: 'la esquina del rastro' }];

export function crearCrimen({ escena, ciudad, coches, J, ir, alDetenido, carretera }) {
  P.estrellas = P.estrellas || 0; P.merca = P.merca || 0; P.tengo = P.tengo || {};
  /* ---------- el callejón: El Turco, contenedores, una luz roja ---------- */
  const G = ciudad.G;
  const turco = crearPersona({ ...aspecto(.9), arriba: 'sudadera', ropa: 0x1a1a1e, ropa2: 0x2a2a2e, peinado: 'gorra', pant: 0x1a1a1e }); turco.g.position.set(TURCO.x, .15, TURCO.z); turco.g.rotation.y = -Math.PI * .65; G.add(turco.g);
  G.add(malla(junta(caja(2.2, 1.3, 1.1, 0x2a5a3a, 98, .8, -6.2), caja(2.3, .12, 1.2, 0x1a3a2a, 98, 1.5, -6.2), caja(1.4, .9, 1, 0x5a5a62, 92.5, .6, -6.5), caja(.5, .4, .5, 0x8a6a4a, 93.6, .35, -6.4))));
  const luzR = new THREE.PointLight(0xff3020, 6, 9, 1.6); luzR.position.set(96, 3, -6); G.add(luzR);
  const bomb = new THREE.Mesh(new THREE.SphereGeometry(.12, 8, 6), neon(0xff3020, 3)); bomb.position.set(96, 3.2, -7.3); G.add(bomb);
  // la timba: puerta con un letrero pequeño
  G.add(malla(junta(caja(1.5, 2.5, .12, 0x3a1a14, TIMBA.x, 1.4, 7.4)))); const tl = letrero('TIMBA', '#ff4a4a', { alto: .5 }); tl.position.set(TIMBA.x, 3, 7.3); tl.rotation.y = Math.PI; G.add(tl);
  let anim = (t) => turco.animar(0, 0, 0, t);

  /* ---------- estrellas ---------- */
  let perdido = 0, cerca = 0, ultimoGolpe = 0;
  const polis = [];
  function subir(n, motivo) { const antes = P.estrellas; P.estrellas = Math.min(5, P.estrellas + n); perdido = 0; if (P.estrellas > antes) { aviso(`<b class="mal">${'★'.repeat(P.estrellas)}</b> ${motivo}`, 2.6, 'mal'); sonido('mal'); } }
  function detenido() {
    const multa = Math.round(P.dinero * .25 + 50 * P.estrellas); P.dinero = Math.max(0, P.dinero - multa); const merca = P.merca; P.merca = 0; P.estrellas = 0; P.encargo = null; quitaHeli();
    for (const c of polis.splice(0)) { if (c.agente) escena.remove(c.agente.g); coches.quitar(c); } const d = $('detenido'); d.innerHTML = `<b>DETENIDO</b><span>Multa de ${euros(multa)}${merca ? ` · te quitan ${merca} bolsitas` : ''}</span>`; d.classList.add('ver'); sonido('mal');
    alDetenido(); setTimeout(() => d.classList.remove('ver'), 3800);
  }

  /* ---------- clientes de noche ---------- */
  let cliente = null, clienteT = 8;
  const esNoche = () => P.hora >= 22 * 60 || P.hora < 5 * 60;
  function nuevoCliente() { const e = azar(ESQUINAS), pj = crearPersona({ ...aspecto(), arriba: 'sudadera' }); pj.g.position.set(e.x, .15, e.z); G.add(pj.g); cliente = { ...e, pj, vida: 75, quiere: 1 + (Math.random() * 3 | 0), paga: Math.round(entre(38, 72)) }; aviso(`Mensaje: «¿Tienes algo? Estoy en <b>${e.n}</b>»`, 3); sonido('mensaje'); }
  function quitaCliente() { if (cliente) { G.remove(cliente.pj.g); cliente = null; } }
  function vender() {
    const n = Math.min(P.merca, cliente.quiere), v = n * cliente.paga; P.merca -= n; cobrar(v, `${n} bolsita${n > 1 ? 's' : ''}`); sonido('dinero'); P.hechos.trapicheo = 1;
    if (polis.some((c) => Math.hypot(c.x - J.x, c.z - J.z) < 30) || Math.random() < .12) subir(1, 'Alguien te ha visto trapicheando'); quitaCliente(); clienteT = entre(18, 35);
  }

  /* ---------- carterista ---------- */
  function robar(q) {
    let pos = 0, dir = 1, fin = false; const zona = entre(.25, .6), ancho = .16;
    const p = abrir('robo', `<h2>Mete la mano...</h2><p class="sub">Pulsa <b>E</b> o haz clic cuando la aguja esté en la zona verde.</p><div style="position:relative;height:34px;background:rgba(255,255,255,.1);border-radius:10px;overflow:hidden"><i style="position:absolute;left:${zona * 100}%;width:${ancho * 100}%;top:0;bottom:0;background:#3ae89a"></i><b id="aguja" style="position:absolute;top:0;bottom:0;width:4px;background:#fff"></b></div>`, 'tiendaP');
    const acaba = () => { if (fin) return; fin = true; removeEventListener('keydown', tecla); const ok = pos >= zona && pos <= zona + ancho; q.robado = 60; cerrar();
      if (ok) { const v = Math.round(entre(15, 95)); cobrar(v, 'Cartera'); sonido('dinero'); P.hechos.robar = 1; } else { aviso('<b>¡Al ladrón!</b> Te ha pillado', 2.4, 'mal'); subir(1, 'Intento de robo'); } };
    const tecla = (e) => { if (e.code === 'KeyE' || e.code === 'Space') { e.preventDefault(); acaba(); } };
    setTimeout(() => addEventListener('keydown', tecla), 150); p.onpointerdown = acaba;
    const vuelta = () => { if (fin || UI.abierto !== 'robo') return; pos += dir * .016 * 1.6; if (pos > 1 || pos < 0) dir *= -1; p.querySelector('#aguja').style.left = (pos * 100) + '%'; requestAnimationFrame(vuelta); }; vuelta();
  }

  /* ---------- atraco al 24 horas ---------- */
  function atracar() {
    if (!P.tengo.pasamontanas) return aviso('A cara descubierta no. El Turco vende pasamontañas.', 2.6, 'mal');
    if (P.atracoDia === P.dia) return aviso('Ya lo has atracado hoy. Están en alerta.', 2.2, 'mal');
    let f = 0; const p = abrir('atraco', `<h2>¡Esto es un atraco!</h2><p class="sub">Mantén pulsado <b>E</b> mientras vacían la caja. Si sueltas, se acaba.</p><div class="barra"><i></i></div>`, 'tiendaP'); subir(2, 'Atraco en el 24 horas');
    const vuelta = () => { if (UI.abierto !== 'atraco') return; f += teclaE() ? .008 : -.01; f = Math.max(0, f); p.querySelector('.barra i').style.width = f * 100 + '%';
      if (f >= 1) { P.atracoDia = P.dia; const v = Math.round(entre(280, 650)); cerrar(); cobrar(v, 'Caja del 24 horas'); sonido('gordo'); P.hechos.atraco = 1; subir(1, '¡Ya vienen!'); window.dispatchEvent(new CustomEvent('hito', { detail: `ha atracado el 24 horas (${euros(v)})` })); return; }
      requestAnimationFrame(vuelta); }; vuelta();
  }
  let pulsada = false; addEventListener('keydown', (e) => { if (e.code === 'KeyE') pulsada = true; }); addEventListener('keyup', (e) => { if (e.code === 'KeyE') pulsada = false; });
  const teclaE = () => pulsada || window.pruebaE;

  /* ---------- El Turco ---------- */
  function turcoMenu() {
    tienda('El Turco', `«¿Qué buscas?» · Llevas <b>${P.merca}</b> bolsitas de Chispa. Se venden de noche (22:00-05:00): los clientes te escriben.`, [
      { id: 'chispa', n: '5 bolsitas de Chispa', i: '', precio: 80, txt: 'De noche te las compran por 40-70 € cada una', compra: () => { P.merca += 5; P.hechos.turco = 1; } },
      { id: 'chispa20', n: '20 bolsitas de Chispa', i: '', precio: 280, txt: 'Al por mayor sale más barato', ok: () => P.fama >= 40 || 'Solo para gente Conocida', compra: () => { P.merca += 20; } },
      { id: 'falso', n: 'Reloj de oro (falso)', i: '', precio: 45, txt: 'Anúncialo en Chollazo como auténtico. Si te denuncian, estrella.', ok: () => P.inv.length < P.cap || 'Mochila llena', compra: () => { const o = nuevoObjeto(); Object.assign(o, { id: 'reloj', vr: 2, roto: false, suc: 0, falso: true, deTurco: true, k: .5 }); P.inv.push({ ...o, pagado: 45 }); } },
      { id: 'bolso', n: 'Bolso de lujo (falso)', i: '', precio: 60, txt: 'Igual que el reloj, y se paga más', ok: () => P.inv.length < P.cap || 'Mochila llena', compra: () => { const o = nuevoObjeto(); Object.assign(o, { id: 'bolso', vr: 2, roto: false, suc: 0, falso: true, deTurco: true, k: .5 }); P.inv.push({ ...o, pagado: 60 }); } },
      { id: 'ganzua', n: 'Ganzúa', i: '', precio: 150, txt: 'Robas coches sin que salte la alarma', ok: () => (P.tengo.ganzua ? 'Ya la tienes' : true), compra: () => { P.tengo.ganzua = 1; } },
      { id: 'pasamontanas', n: 'Pasamontañas', i: '', precio: 120, txt: 'Para atracar el 24 horas', ok: () => (P.tengo.pasamontanas ? 'Ya lo tienes' : true), compra: () => { P.tengo.pasamontanas = 1; } },
      { id: 'encargo', n: 'Hacer un encargo', i: '', precio: 0, txt: P.encargo ? 'Ya llevas uno' : 'Lleva un paquete a tiempo. Mejor en coche.', ok: () => (P.encargo ? 'Ya llevas uno' : true), compra: () => { encargo(true); cerrar(); } },
      { id: 'limpiar', n: 'Que se olviden de ti', i: '', precio: 0, txt: `Quita todas las estrellas: ${euros(200 * P.estrellas)}`, ok: () => (P.estrellas ? true : 'No te busca nadie'), compra: () => { if (!pagar(200 * P.estrellas, 'El Turco')) return; P.estrellas = 0; for (const c of polis.splice(0)) { if (c.agente) escena.remove(c.agente.g); coches.quitar(c); } } },
    ], pagar);
  }
  function encargo(ilegal) { const d = azar(DESTINOS.filter((q) => Math.hypot(q.x - J.x, q.z - J.z) > 60)); const lejos = Math.hypot(d.x - J.x, d.z - J.z);
    P.encargo = { ...d, ilegal, lim: Math.round(lejos / 3.2 + 15), pago: Math.round(ilegal ? lejos * 2.6 + 60 : lejos * 1.1 + 15) }; aviso(`Encargo: lleva el paquete a <b>${d.n}</b> en ${P.encargo.lim} s · ${euros(P.encargo.pago)}`, 3.5, 'fiesta'); if (ilegal && Math.random() < .3) subir(1, 'Un chivatazo: la policía sabe lo del paquete'); }

  /* ---------- timba ---------- */
  function timba() {
    let ap = 50, res = '';
    const pinta = () => { const p = abrir('timba', `<h2>La timba</h2><p class="sub">Dados contra el Chino. Saca más que él y doblas. Empate: gana él.</p><div class="rodillos"><div>${res ? res.a : '1'}</div><div>${res ? res.b : '1'}</div><div style="background:#2a1a1a;color:#fff">VS</div><div>${res ? res.c : '1'}</div><div>${res ? res.d : '1'}</div></div><div class="resultado">${res ? res.txt : ''}</div>
      <div class="apuestas">${[50, 200, 1000, 5000].map((v) => `<button data-ap="${v}" class="${ap === v ? 'on' : ''}" style="--c:#6a1a1a">${v}</button>`).join('')}</div><div class="bts"><button data-a="tirar">Tirar · ${euros(ap)}</button></div>`, 'tiendaP');
      p.querySelectorAll('[data-ap]').forEach((b) => { b.onclick = () => { ap = +b.dataset.ap; pinta(); }; });
      p.querySelector('[data-a="tirar"]').onclick = () => { if (!pagar(ap, 'Timba')) return; const D = '123456', r = () => 1 + (Math.random() * 6 | 0), a = r(), b = r(), c = r(), d = r(); const gana = a + b > c + d;
        if (gana) { cobrar(ap * 2, 'Timba'); sonido('premio'); } else sonido('mal'); res = { a: D[a - 1], b: D[b - 1], c: D[c - 1], d: D[d - 1], txt: gana ? `<b class="bien">${a + b} contra ${c + d}: ganas ${euros(ap * 2)}</b>` : `<b class="mal">${a + b} contra ${c + d}: pierdes</b>` }; P.hechos.timba = 1; pinta(); }; };
    pinta();
  }

  /* ---------- sitios (tecla E) ---------- */
  const sitios = [
    { zona: 'calle', x: TURCO.x, z: TURCO.z, r: 2.4, txt: () => 'El Turco', sub: () => 'Chispa, falsificaciones, encargos y favores', usar: turcoMenu },
    { zona: 'calle', x: TIMBA.x, z: TIMBA.z, r: 2, txt: () => 'La timba', sub: () => 'Dados con apuestas fuertes', usar: timba },
    { zona: 'super', x: 398.3, z: 297.2, r: 1.3, txt: () => 'Atracar el 24 horas', sub: () => (P.tengo.pasamontanas ? '+3 estrellas, mucha pasta' : 'Hace falta pasamontañas'), usar: atracar },
  ];
  function sitiosVivos() {
    const L = [...sitios];
    if (cliente) L.push({ zona: 'calle', x: cliente.x, z: cliente.z, r: 2, txt: () => (P.merca ? `Vender ${Math.min(P.merca, cliente.quiere)} bolsitas · ${euros(Math.min(P.merca, cliente.quiere) * cliente.paga)}` : 'No te queda Chispa'), sub: () => 'Cliente', usar: () => (P.merca ? vender() : aviso('No te queda nada. El Turco vende.', 2)) });
    for (const q of ciudad.PEAT) if (!q.caido && !(q.robado > 0)) L.push({ zona: 'calle', x: q.x, z: q.z, r: 1.4, txt: () => 'Robar la cartera', sub: () => 'Si fallas, estrella', usar: () => robar(q) });
    return L;
  }

  /* ---------- policía armada, controles y helicóptero ---------- */
  let heli = null, heliT = 0, controlT = 20;
  function crearHeli() { const g = new THREE.Group(); g.add(malla(junta(caja(1.8, 1.6, 4, 0x1a2a5a, 0, 0, 0), caja(1.7, .9, 1.4, 0x9ac8e8, 0, .2, 1.6), caja(.4, .4, 4, 0x1a2a5a, 0, .3, -3.6), caja(.1, 1.2, .8, 0xf2f2f2, 0, .7, -5.4), caja(.15, .15, 3, 0x2a2a2e, .7, -1.1, 0), caja(.15, .15, 3, 0x2a2a2e, -.7, -1.1, 0), caja(1.9, .3, 2, 0xf2f2f2, 0, -.3, .2))));
    const rotor = new THREE.Mesh(new THREE.BoxGeometry(9, .06, .35), new THREE.MeshStandardMaterial({ color: 0x111111 })); rotor.position.y = 1.1; g.add(rotor); const r2 = rotor.clone(); r2.rotation.y = Math.PI / 2; rotor.add(r2);
    const foco = new THREE.SpotLight(0xffffff, 0, 60, .28, .4, 1); foco.position.set(0, -1, 1); g.add(foco); g.add(foco.target); const luzR = new THREE.Mesh(new THREE.SphereGeometry(.15), neon(0xff2020, 4)); luzR.position.set(0, -.9, -2); g.add(luzR);
    g.position.set(J.x + 60, 30, J.z + 60); escena.add(g); return { g, rotor, foco, luzR, x: J.x + 60, z: J.z + 60, y: 30, vida: 260, cad: 2 }; }
  function quitaHeli() { if (heli) { escena.remove(heli.g); heli = null; } }
  function matarAgente(c) { c.agMuerto = 6; window.dispatchEvent(new CustomEvent('poliAbatido')); }
  return { sitios: sitiosVivos, subir, polis, detenido, armas: null,
    get heli() { return heli; },
    herirPoli(c, dano, cuerpo) { if (c.agMuerto) return; c.avida = (c.avida ?? 55) - dano; c.flinch = .35; const dx = c.ax - J.x, dz = c.az - J.z, d = Math.hypot(dx, dz) || 1; c.ax += dx / d * (cuerpo ? .9 : .3); c.az += dz / d * (cuerpo ? .9 : .3); sonido('golpe');
      if (cuerpo) { if (P.estrellas < 2) subir(1, 'Has pegado a un policía'); } else subir(P.estrellas < 3 ? 3 - P.estrellas : 1, 'Has disparado a la policía'); if (c.avida <= 0) matarAgente(c); },
    herirHeli(dano) { if (!heli || heli.vida <= 0) return; heli.vida -= dano; if (heli.vida <= 0) { sonido('golpe'); sonido('mal'); aviso('¡Has derribado el helicóptero!', 2.6, 'bien'); heli.cae = 1; heliT = 40; } },
    olvidar() { P.estrellas = 0; quitaHeli(); for (const c of polis.splice(0)) { if (c.agente) escena.remove(c.agente.g); coches.quitar(c); } },
    get cliente() { return cliente; },
    /** A dónde apunta la flecha si hay algo urgente: encargo o cliente. */
    destino() { if (P.encargo) return P.encargo; if (cliente && P.merca) return cliente; return null; },
    atropello(c) { if (Math.abs(c.v) < 6) return; for (const q of ciudad.PEAT) if (!q.caido && Math.hypot(q.x - c.x, q.z - c.z) < 1.7) { q.caido = 3.5; sonido('golpe'); if (performance.now() - ultimoGolpe > 1500) { ultimoGolpe = performance.now(); subir(1, 'Atropello'); } } },
    robarCoche(c) { if (c.poli) subir(2, 'Has robado un coche de policía'); else if (!P.tengo.ganzua && Math.random() < .4) { subir(1, '¡Salta la alarma del coche!'); } P.hechos.coche = 1; },
    actualizar(dt, t, jugando, enCoche) {
      if (!P.estrellas && heli && !heli.cae) { heli.y += dt * 8; if (heli.y > 60) quitaHeli(); }
      anim(t); for (const q of ciudad.PEAT) if (q.robado > 0) q.robado -= dt;
      if (!jugando) return;
      // clientes de noche
      if (esNoche() && P.merca > 0 && P.zona === 'calle') { if (!cliente) { clienteT -= dt; if (clienteT <= 0) nuevoCliente(); } else { cliente.vida -= dt; cliente.pj.animar(0, 0, 0, t); if (cliente.vida <= 0) { aviso('El cliente se ha cansado de esperar', 2); quitaCliente(); clienteT = 20; } } } else if (cliente && !esNoche()) quitaCliente();
      // encargo
      if (P.encargo) { P.encargo.lim -= dt; const d = Math.hypot(P.encargo.x - J.x, P.encargo.z - J.z);
        if (d < 4 && P.zona === 'calle') { cobrar(P.encargo.pago, 'Encargo'); sonido('premio'); P.hechos.encargo = 1; if (P.encargo.ilegal) fama(5, 'Encargo cumplido'); P.encargo = null; }
        else if (P.encargo.lim <= 0) { aviso('Has tardado demasiado. Encargo perdido.', 2.6, 'mal'); P.encargo = null; } }
      // policía
      const quiere = P.zona === 'calle' ? [0, 1, 2, 3, 4, 5][P.estrellas] : 0;
      // los agentes armados con 2 estrellas o más
      const armada = P.estrellas >= 2;
      while (polis.length > quiere) { const c = polis.pop(); if (c.agente) escena.remove(c.agente.g); coches.quitar(c); }
      const sitioPoli = () => { for (let i = 0; i < 12; i++) { const p = carretera(J.x, J.z, 30, 48); if (p && coches.libre(p.x, p.z, 2.5)) return p; } return null; };
      if (polis.length < quiere) { const p = sitioPoli(); if (p) polis.push(coches.nuevo(p.x, p.z, Math.atan2(J.x - p.x, J.z - p.z), 0xffffff, true)); }
      for (const c of polis) { const d = Math.hypot(c.x - J.x, c.z - J.z); c.lejos = (d > 26 && Math.abs(c.v) < 3) || d > 70 ? (c.lejos || 0) + dt : 0; if (c.lejos > 3.5) { const p = sitioPoli(); if (p) { c.x = p.x; c.z = p.z; c.r = Math.atan2(J.x - p.x, J.z - p.z); c.v = 0; } c.lejos = 0; } }
      let visto = false, junto = false;
      for (const c of polis) { const d = Math.hypot(c.x - J.x, c.z - J.z); if (d < 32) visto = true;
        // el agente baja del coche y corre detrás de ti si vas a pie
        if (!c.agente) { c.agente = crearPersona({ ...aspecto(.9), arriba: 'camisa', ropa: 0x1a2a5a, pant: 0x1a1a2a, peinado: 'gorra', ropa2: 0x1a2a5a }); c.agente.g.visible = false; escena.add(c.agente.g); c.ax = c.x; c.az = c.z; c.af = 0; c.fuera = false; }
        const parado = enCoche && Math.abs(enCoche.v) < 2;
        if (((!enCoche && d < 16) || (parado && d < 14)) && !c.fuera) { c.fuera = true; c.ax = c.x + Math.cos(c.r) * 1.4; c.az = c.z - Math.sin(c.r) * 1.4; }
        if (enCoche && Math.abs(enCoche.v) > 5 && c.fuera && Math.hypot(c.ax - c.x, c.az - c.z) < 6 && !(armada && d < 25 && c.control)) c.fuera = false; else if (enCoche && Math.abs(enCoche.v) > 5 && c.fuera) { c.ax += (c.x - c.ax) * dt * 2; c.az += (c.z - c.az) * dt * 2; }
        c.agente.g.visible = c.fuera;
        if (c.agMuerto) { c.agMuerto -= dt; c.agente.g.rotation.x = Math.max(-Math.PI / 2, c.agente.g.rotation.x - dt * 6); c.agente.g.position.y = .25; if (c.agMuerto <= 0) { escena.remove(c.agente.g); polis.splice(polis.indexOf(c), 1); c.poli = true; c.ocupado = false; c.v = 0; } continue; }
        if (c.fuera) { c.v *= .9; coches.mover(c, dt, 0, 0, true); const dx = J.x - c.ax, dz = J.z - c.az, da = Math.hypot(dx, dz), vel = 5.6, tira = armada && da > 3.5 && da < 30 && this.armas;
          if (tira) { c.acad = (c.acad ?? entre(.6, 1.4)) - dt; if (da > 12) { c.ax += dx / da * vel * .6 * dt; c.az += dz / da * vel * .6 * dt; } else { c.ax += -dz / da * dt * 1.6 * (c.lado || 1); c.az += dx / da * dt * 1.6 * (c.lado || 1); if (Math.random() < dt * .5) c.lado = -(c.lado || 1); } const q = coches.empuja(c.ax, c.az, .3); c.ax = q.x; c.az = q.z; if (c.acad <= 0) { c.acad = entre(1, 1.8) / (P.estrellas >= 4 ? 1.5 : 1); this.armas.tiroA(new THREE.Vector3(c.ax, 1.4, c.az), .24, 6); c.agente.dispara = .2; } }
          else if (c.flinch > 0) { c.flinch -= dt; }
          else if (!enCoche && da < 1.6) { c.porra = (c.porra ?? .6) - dt; if (c.porra <= 0) { c.porra = entre(.9, 1.3); c.agente.golpe = 1; sonido('golpe'); if (this.armas) this.armas.danar(7, 'porrazo'); } }
          else if (da > (enCoche ? 2.2 : 1.2)) { c.ax += dx / da * vel * dt; c.az += dz / da * vel * dt; const q = coches.empuja(c.ax, c.az, .3); c.ax = q.x; c.az = q.z; } for (const [x0, x1, z0, z1] of MUROS) if (c.ax > x0 - .3 && c.ax < x1 + .3 && c.az > z0 - .3 && c.az < z1 + .3) { const a1 = c.ax - (x0 - .3), a2 = x1 + .3 - c.ax, b1 = c.az - (z0 - .3), b2 = z1 + .3 - c.az, m = Math.min(a1, a2, b1, b2); if (m === a1) c.ax = x0 - .3; else if (m === a2) c.ax = x1 + .3; else if (m === b1) c.az = z0 - .3; else c.az = z1 + .3; } c.af += dt * 9; c.agente.g.position.set(c.ax, .15, c.az); c.agente.g.rotation.y = Math.atan2(dx, dz); c.agente.animar(c.af, da > .9 && !(tira && da < 12) ? 1 : (tira ? .5 : 0), 0, t); if (tira) { c.agente.bD.hombro.rotation.set(-Math.PI / 2 - (c.agente.dispara > 0 ? .25 : 0), 0, .05); c.agente.bD.codo.rotation.x = 0; c.agente.dispara = (c.agente.dispara || 0) - dt; } if (!tira && !enCoche) { if (!c.agente.porraM) { empunar(c.agente, 'bate'); c.agente.porraM = 1; } c.agente.golpe = Math.max(0, (c.agente.golpe || 0) - dt * 2.5); if (c.agente.golpe > 0) postura(c.agente, 'bate', c.agente.golpe); if (c.flinch > 0) c.agente.g.rotation.x = -.25; else c.agente.g.rotation.x = 0; }
          const peleando = this.armas && performance.now() - this.armas.ultUso < 1800 && P.vida > 25; if (da < (enCoche ? 2.6 : 1.6) && !peleando) junto = true; if (da < 30) visto = true; }
        else { coches.perseguir(c, dt, J.x, J.z, t); if (d < 4.8 && enCoche && Math.abs(enCoche.v) < 2.5) junto = true; } }
      // control de carretera: con 3 estrellas o más cortan el paso por delante si vas en coche
      if (P.estrellas >= 3 && enCoche && Math.abs(enCoche.v) > 8 && P.zona === 'calle') { controlT -= dt; if (controlT <= 0) { controlT = entre(18, 28); const fx = Math.sin(enCoche.r), fz = Math.cos(enCoche.r); for (const dist of [45, 38, 52]) { const x = enCoche.x + fx * dist, z = enCoche.z + fz * dist; if (coches.libre(x, z, 3) && Math.abs(x) < 98 && Math.abs(z) < 82) { const c = coches.nuevo(x, z, enCoche.r + Math.PI / 2, 0xffffff, true); c.control = true; c.fuera = false; polis.push(c); aviso('¡Control policial más adelante!', 2, 'mal'); break; } } } }
      for (const c of polis) if (c.control) { c.v = 0; if (Math.hypot(c.x - J.x, c.z - J.z) > 90) { if (c.agente) escena.remove(c.agente.g); coches.quitar(c); polis.splice(polis.indexOf(c), 1); break; } }
      // helicóptero con 4 estrellas o más
      heliT -= dt; if (P.estrellas >= 4 && P.zona === 'calle' && !heli && heliT <= 0) { heli = crearHeli(); aviso('¡Llega el helicóptero de la policía!', 2.4, 'mal'); }
      if (heli && (P.estrellas < 4 || P.zona !== 'calle') && !heli.cae) { heli.y += dt * 8; heli.x += dt * 10; if (heli.y > 60) quitaHeli(); }
      if (heli) { heli.rotor.rotation.y += dt * 30; const noche = P.hora >= 20 * 60 || P.hora < 7 * 60; heli.foco.intensity = noche ? 300 : 0; heli.foco.target.position.set(J.x - heli.x, -heli.y, J.z - heli.z); heli.luzR.visible = Math.floor(t * 2) % 2 === 0;
        if (heli.cae) { heli.y -= dt * 12; heli.g.rotation.z += dt * 3; if (heli.y < 1) { if (this.armas) this.armas.soltarDinero(heli.x, heli.z, 0); quitaHeli(); } }
        else if (P.estrellas >= 4 && P.zona === 'calle') { const a = t * .35, tx = J.x + Math.sin(a) * 16, tz = J.z + Math.cos(a) * 16; heli.x += (tx - heli.x) * Math.min(1, dt * .6); heli.z += (tz - heli.z) * Math.min(1, dt * .6); heli.y += (24 - heli.y) * Math.min(1, dt * .5); visto = true;
          if (P.estrellas >= 5 && this.armas) { heli.cad -= dt; if (heli.cad <= 0) { heli.cad = entre(.8, 1.4); this.armas.tiroA(new THREE.Vector3(heli.x, heli.y - 1.5, heli.z), .22, 8); } } }
        if (heli) { heli.g.position.set(heli.x, heli.y, heli.z); heli.g.rotation.y = Math.atan2(J.x - heli.x, J.z - heli.z); } }
      if (P.estrellas > 0) { if (visto) perdido = 0; else { perdido += dt; if (perdido > 14) { perdido = 0; P.estrellas--; aviso(P.estrellas ? `Les vas despistando: <b>${'★'.repeat(P.estrellas)}</b>` : '<b class="bien">Has despistado a la policía</b>', 2.2, P.estrellas ? '' : 'bien'); } } }
      cerca = junto ? cerca + dt : Math.max(0, cerca - dt); if (cerca > 1.3) { cerca = 0; detenido(); }
      sirenaVol(polis.length ? Math.max(0, 1 - Math.min(...polis.map((c) => Math.hypot(c.x - J.x, c.z - J.z))) / 60) * .25 : 0);
    } };
}

/* ---------- carreras de caballos (en el casino) ---------- */
export function carreras() {
  const C = [['Relámpago', 2, '#e84a3a'], ['Canela', 3, '#e8b23a'], ['Tormenta', 5, '#3a8ae8'], ['Pólvora', 8, '#8a3ab0'], ['Caracol', 15, '#3ae89a']];
  let elegido = 0, ap = 50, corriendo = false, res = '';
  const pinta = () => { const p = abrir('carreras', `<h2>Carreras de caballos</h2><p class="sub">Elige caballo y apuesta. Cuanto más paga, menos suele ganar.</p>
    <div class="pista">${C.map(([n, x, c], i) => `<div class="calle"><span>${n} <small>x${x}</small></span><i style="background:${c}" data-h="${i}"></i></div>`).join('')}</div>
    <div class="casillas" style="grid-template-columns:repeat(5,1fr)">${C.map(([n, x], i) => `<button data-c="${i}" class="${elegido === i ? 'on' : ''}">${n}<br><small>x${x}</small></button>`).join('')}</div>
    <div class="apuestas">${[10, 50, 250, 1000].map((v) => `<button data-ap="${v}" class="${ap === v ? 'on' : ''}" style="--c:#2a5a8a">${v}</button>`).join('')}</div><div class="resultado">${res}</div><div class="bts"><button data-a="correr">${corriendo ? '¡Corren!' : 'Apostar ' + euros(ap)}</button></div>`, 'tiendaP');
    p.querySelectorAll('[data-c]').forEach((b) => { b.onclick = () => { if (!corriendo) { elegido = +b.dataset.c; pinta(); } }; });
    p.querySelectorAll('[data-ap]').forEach((b) => { b.onclick = () => { if (!corriendo) { ap = +b.dataset.ap; pinta(); } }; });
    p.querySelector('[data-a="correr"]').onclick = () => { if (corriendo || !pagar(ap, 'Carreras')) return; corriendo = true; res = ''; sonido('giro'); P.casino -= ap;
      const fuerza = C.map(([, x]) => 1 / x), tot = fuerza.reduce((a, b) => a + b, 0); let r = Math.random() * tot * 1.08, gana = 0; for (let i = 0; i < C.length; i++) { if ((r -= fuerza[i]) < 0) { gana = i; break; } gana = i; }
      const H = [...p.querySelectorAll('[data-h]')], pos = C.map(() => 0), t0 = performance.now();
      const anim = () => { const f = Math.min(1, (performance.now() - t0) / 5000); H.forEach((h, i) => { pos[i] = Math.min(i === gana ? f : f * (.86 + .1 * Math.sin(i * 3 + f * 9)), 1); h.style.left = `calc(${pos[i] * 92}% )`; });
        if (f < 1) return requestAnimationFrame(anim); corriendo = false; const x = C[gana][1];
        if (gana === elegido) { cobrar(ap * x, 'Carreras'); P.casino += ap * x; sonido('gordo'); res = `<b class="bien">¡Gana ${C[gana][0]}! Cobras ${euros(ap * x)}</b>`; } else { sonido('mal'); res = `Gana ${C[gana][0]}. Pierdes.`; }
        window.dispatchEvent(new CustomEvent('meta', { detail: 'casino' })); if (UI.abierto === 'carreras') pinta(); };
      anim(); };
  };
  pinta();
}
