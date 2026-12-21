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
import { modeloCoche } from './coches.js';
import { CALLES } from './mapa.js';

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

  /* ---------- policía: agentes que rodean, patrullas que embisten y cortan cruces, controles y helicóptero ---------- */
  let heli = null, heliT = 0, controlT = 12, pit = null, resisteT = 0, gritoT = 0, avisoPit = 0;
  const armas = () => API.armas;
  const fuera = () => polis.filter((c) => c.fuera && !c.agMuerto && c.agente);
  function quitaPoli(c) { if (c.agente) escena.remove(c.agente.g); coches.quitar(c); const i = polis.indexOf(c); if (i >= 0) polis.splice(i, 1); }
  /** El primer cruce que tiene el coche por delante (entre 14 y 75 m), o null. */
  function cruceDelante(car, min = 14) {
    const fx = Math.sin(car.r), fz = Math.cos(car.r); let mejor = null, md = 75;
    for (const x of CX) for (const z of CZ) { if (!enCalle(x, z)) continue; const rx = x - car.x, rz = z - car.z, ade = rx * fx + rz * fz, lado = Math.abs(rx * fz - rz * fx); if (ade > min && ade < md && lado < 6) { md = ade; mejor = { x, z, ade }; } }
    return mejor;
  }
  /** Busca un sitio a cubierto para disparar: detrás de su coche, de un coche aparcado o en la esquina de un edificio. */
  function cobertura(c, otros) {
    const cand = [], atras = (x, z, k) => { const dx = x - J.x, dz = z - J.z, d = Math.hypot(dx, dz) || 1; cand.push({ x: x + dx / d * k, z: z + dz / d * k, coche: 1 }); };
    atras(c.x, c.z, 2.4);
    for (const o of coches.L) if (o !== c && !o.ocupado && Math.hypot(o.x - c.ax, o.z - c.az) < 16) atras(o.x, o.z, 2.3);
    for (const [x0, x1, z0, z1] of MUROS) { if (Math.hypot((x0 + x1) / 2 - c.ax, (z0 + z1) / 2 - c.az) > 40) continue; for (const x of [x0 - .75, x1 + .75]) for (const z of [z0 - .75, z1 + .75]) cand.push({ x, z }); }
    let mejor = null, mv = 1e9;
    for (const p of cand) { const dj = Math.hypot(p.x - J.x, p.z - J.z), da = Math.hypot(p.x - c.ax, p.z - c.az); if (dj < 6 || dj > 24 || da > 18 || dentro(p.x, p.z, .35) || !veo(p.x, p.z, J.x, J.z)) continue;
      let v = da + Math.abs(dj - 12) * .45 + (p.coche ? .5 : 0); for (const o of otros) if (o !== c && o.cob && Math.hypot(o.cob.x - p.x, o.cob.z - p.z) < 3.2) v += 12; if (v < mv) { mv = v; mejor = p; } }
    return mejor;
  }
  /** Mueve al agente a pie hacia (tx, tz) rodeando edificios. Devuelve la velocidad real. */
  function andar(c, tx, tz, vel, dt) {
    let gx = tx, gz = tz; const B = corta(c.ax, c.az, tx, tz, .3);
    if (B) { let mv = 1e9; for (const x of [B[0] - .9, B[1] + .9]) for (const z of [B[2] - .9, B[3] + .9]) { const d1 = Math.hypot(x - c.ax, z - c.az); if (d1 < .4) continue; const v = d1 + Math.hypot(tx - x, tz - z) + (corta(c.ax, c.az, x, z, .15) ? 60 : 0); if (v < mv) { mv = v; gx = x; gz = z; } } }
    const dx = gx - c.ax, dz = gz - c.az, d = Math.hypot(dx, dz); if (d < .05) return 0;
    const s = Math.min(d, vel * dt), x0 = c.ax, z0 = c.az; c.ax += dx / d * s; c.az += dz / d * s; sacar(c);
    return Math.hypot(c.ax - x0, c.az - z0) / dt;
  }
  /** Como coches.perseguir, pero sabe moverse por la circunvalación hasta el cruce que lleva a la ciudad. */
  function perseguir(c, dt, tx, tz, t) { const [x, z] = porAnillo(c, tx, tz); coches.perseguir(c, dt, x, z, t); }
  function sirena(c, t) { if (!c.sirena) return; const on = Math.floor(t * 6 + (c.fase || 0)) % 2; c.sirena[0].visible = !!on; c.sirena[1].visible = !on; }

  /** Patrulla al volante: persigue por las calles, embiste (PIT) o se adelanta al cruce y corta el paso. */
  function conducir(c, dt, t, enCoche) {
    c.pitT = Math.max(0, (c.pitT || 0) - dt); c.max = 26 + P.estrellas;
    const d = Math.hypot(c.x - J.x, c.z - J.z);
    if (c.bloquea > 0) { // atravesado en el cruce
      c.bloquea -= dt; const k = c.cruce, quiere = c.rBloqueo; let dif = ((quiere - c.r + Math.PI * 3) % (Math.PI * 2)) - Math.PI; c.r += dif * Math.min(1, dt * 4); coches.mover(c, dt, 0, 0, true); sirena(c, t);
      if (!enCoche || (k && (k.x - enCoche.x) * Math.sin(enCoche.r) + (k.z - enCoche.z) * Math.cos(enCoche.r) < -8)) c.bloquea = 0; return;
    }
    if (enCoche && P.estrellas >= 2 && Math.abs(enCoche.v) > 5) {
      if (c.rol === 'corta') { const k = cruceDelante(enCoche, 16); if (k) { const dc = Math.hypot(k.x - c.x, k.z - c.z);
        if (dc < 6) { c.bloquea = 6; c.cruce = k; API.cuenta.cortes++; c.rBloqueo = enCoche.r + Math.PI / 2; c.v *= .3; if (performance.now() - avisoPit > 4000) { avisoPit = performance.now(); aviso('¡Una patrulla te corta el paso en el cruce!', 1.8, 'mal'); } return; }
        if (dc < k.ade * 1.4 + 10) { perseguir(c, dt, k.x, k.z, t); return; } } }
      const lead = Math.min(1.1, d / 22), px = enCoche.x + Math.sin(enCoche.r) * enCoche.v * lead, pz = enCoche.z + Math.cos(enCoche.r) * enCoche.v * lead;
      if (d < 22 && c.pitT <= 0 && veo(c.x, c.z, enCoche.x, enCoche.z)) { // a por la aleta trasera
        const rx = Math.cos(enCoche.r), rz = -Math.sin(enCoche.r), lado = Math.sign((c.x - enCoche.x) * rx + (c.z - enCoche.z) * rz) || 1;
        const tx = px - Math.sin(enCoche.r) * 1.4 + rx * lado * 1.1, tz = pz - Math.cos(enCoche.r) * 1.4 + rz * lado * 1.1; let dif = Math.atan2(tx - c.x, tz - c.z) - c.r; dif = ((dif + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        const golpe = coches.mover(c, dt, Math.abs(dif) > 1.4 && c.v > 10 ? .2 : 1, Math.max(-1, Math.min(1, dif * 2.4))); sirena(c, t); if (golpe > 3) c.pitT = 1.2; return; }
      perseguir(c, dt, px, pz, t); return;
    }
    perseguir(c, dt, J.x, J.z, t);
  }
  /** Choques de las patrullas contra tu coche: a la aleta trasera te hacen trompear (PIT), de lado te frenan. */
  function embestidas(dt, enCoche) {
    if (pit && enCoche) { enCoche.r += pit.w * dt; enCoche.v *= 1 - Math.min(1, dt * 1.5); pit.t -= dt; if (pit.t <= 0) pit = null; } else pit = null;
    if (!enCoche || P.estrellas < 2) return;
    const fx = Math.sin(enCoche.r), fz = Math.cos(enCoche.r), rx = Math.cos(enCoche.r), rz = -Math.sin(enCoche.r);
    for (const c of polis) { if (c.fuera || c.control || c.pitT > 0 || c.bloquea > 0) continue; const dx = c.x - enCoche.x, dz = c.z - enCoche.z, d = Math.hypot(dx, dz); if (d > 3.9) continue;
      const rel = Math.hypot(Math.sin(c.r) * c.v - fx * enCoche.v, Math.cos(c.r) * c.v - fz * enCoche.v); if (rel < 3.5) continue;
      const ade = dx * fx + dz * fz, lado = dx * rx + dz * rz; c.pitT = 4; enCoche.dano = (enCoche.dano || 0) + 10 + rel * .6; sonido('golpe');
      if (ade < .6 && !pit) { pit = { w: -Math.sign(lado || 1) * entre(2.6, 3.4), t: .5 }; enCoche.v *= .55; c.v *= .6; aviso('<b>¡Maniobra PIT!</b> Te han hecho trompear', 1.6, 'mal'); API.cuenta.pit++; }
      else { API.cuenta.golpes++; enCoche.v *= .8; c.v *= .5; enCoche.x -= dx / d * .4; enCoche.z -= dz / d * .4; }
    }
  }
  /** Control con dos patrullas en uve en un cruce por delante (3 estrellas o más). */
  function control(enCoche) {
    const k = cruceDelante(enCoche, 40); if (!k || polis.filter((c) => c.control).length) return false;
    const rx = Math.cos(enCoche.r), rz = -Math.sin(enCoche.r), sitios = [-1, 1].map((s) => ({ x: k.x + rx * s * 2.4, z: k.z + rz * s * 2.4, r: enCoche.r + Math.PI / 2 + s * .45 }));
    if (!sitios.every((p) => coches.libre(p.x, p.z, 2.2))) return false;
    for (const p of sitios) { const c = coches.nuevo(p.x, p.z, p.r, 0xffffff, true); c.control = true; c.fase = Math.random(); polis.push(c);
      // los agentes se bajan y esperan detrás del coche
      c.agente = nuevoAgente(); c.af = 0; c.fuera = true; const dx = c.x - enCoche.x, dz = c.z - enCoche.z, d = Math.hypot(dx, dz) || 1; c.ax = c.x + dx / d * 2.2; c.az = c.z + dz / d * 2.2; c.cob = { x: c.ax, z: c.az, coche: 1 }; c.cobT = 8; }
    aviso('¡Control policial en el próximo cruce!', 2.2, 'mal'); API.cuenta.controles++; return true;
  }
  const nuevoAgente = () => { const a = crearPersona({ ...aspecto(.9), arriba: 'camisa', ropa: 0x1a2a5a, pant: 0x1a1a2a, peinado: 'gorra', ropa2: 0x1a2a5a }); a.g.visible = false; escena.add(a.g); return a; };

  /** El agente a pie: rodea, detiene, porra de cerca, y con 2 estrellas o más dispara desde una cobertura. */
  function agente(c, i, n, ang0, dt, t, enCoche) {
    const A = armas(), dx = J.x - c.ax, dz = J.z - c.az, da = Math.hypot(dx, dz) || .01, armada = P.estrellas >= 2, peleando = A && performance.now() - A.ultUso < 1800;
    let vel = 0, tira = false, mira = Math.atan2(dx, dz), junto = false;
    // si te vas en coche, vuelve a su patrulla (los de los controles se quedan)
    if (enCoche && Math.abs(enCoche.v) > 5 && !c.control) { vel = andar(c, c.x, c.z, 7, dt); mira = Math.atan2(c.x - c.ax, c.z - c.az); if (Math.hypot(c.x - c.ax, c.z - c.az) < 1.6) { c.fuera = false; c.cob = null; } }
    else if (!enCoche && da > 34 && !c.control) { vel = andar(c, c.x, c.z, 6, dt); mira = Math.atan2(c.x - c.ax, c.z - c.az); if (Math.hypot(c.x - c.ax, c.z - c.az) < 1.6) { c.fuera = false; c.cob = null; } }
    else if (c.flinch > 0) { c.flinch -= dt; }
    else {
      if (armada && (c.modo !== 'porra' ? da > 3.2 : da > 4.5) && !enCoche) c.modo = 'tiro'; else if (armada && enCoche && da > 3) c.modo = 'tiro'; else c.modo = 'porra';
      if (c.modo === 'tiro' && A) {
        c.cobT = (c.cobT ?? 0) - dt; if (!c.cob || c.cobT <= 0 || Math.hypot(c.cob.x - J.x, c.cob.z - J.z) > 26 || Math.hypot(c.cob.x - J.x, c.cob.z - J.z) < 4) { c.cob = cobertura(c, fuera()); c.cobT = entre(4, 7.5); }
        let tx, tz; if (c.cob) { tx = c.cob.x; tz = c.cob.z; } else { const a = ang0 + (i - (n - 1) / 2) * Math.min(1.1, 6.28 / n), R = Math.min(da, 11); tx = J.x + Math.sin(a) * R; tz = J.z + Math.cos(a) * R; }
        const llega = Math.hypot(tx - c.ax, tz - c.az) < .7; vel = llega ? 0 : andar(c, tx, tz, 5.2, dt);
        const ve = da < 32 && veo(c.ax, c.az, J.x, J.z); tira = ve && (llega || da < 14); c.ve = ve; c.llega = llega;
        if (ve && !llega && c.cob && Math.random() < dt * .25) c.cobT = 0;
        if (tira) { c.acad = (c.acad ?? entre(.5, 1.2)) - dt; if (c.acad <= 0) { c.acad = entre(1, 1.8) / (P.estrellas >= 4 ? 1.5 : 1) * (llega ? 1 : 1.4); A.tiroA(new THREE.Vector3(c.ax, 1.4, c.az), llega ? .26 : .16, 6); c.agente.dispara = .2; } }
      } else {
        // a por ti, cada uno por un lado para rodearte
        const a = ang0 + (i - (n - 1) / 2) * Math.min(1.2, 6.28 / Math.max(n, 1)), R = da > 6 ? Math.min(da * .55, 6) : n > 1 ? 1.15 : .9, tx = J.x + Math.sin(a) * R, tz = J.z + Math.cos(a) * R;
        if (Math.hypot(tx - c.ax, tz - c.az) > .3 && da > 1.05) vel = andar(c, tx, tz, 5.8, dt);
        if (!enCoche && da < 1.7) {
          const pega = armada || peleando || P.estrellas >= 2 || resisteT > 4;
          if (pega) { c.porra = (c.porra ?? .5) - dt; if (c.porra <= 0) { c.porra = entre(.9, 1.3); c.agente.golpe = 1; sonido('golpe'); if (A) A.danar(7, 'porrazo'); } }
          if (!peleando || P.vida < 25) junto = true;
        }
        if (enCoche && Math.abs(enCoche.v) < 2 && da < 2.6) junto = true;
      }
    }
    // separación entre agentes para que no se amontonen ni vayan en fila
    for (const o of polis) if (o !== c && o.fuera && !o.agMuerto) { const ox = c.ax - o.ax, oz = c.az - o.az, od = Math.hypot(ox, oz); if (od > .01 && od < .9) { c.ax += ox / od * (.9 - od) * .5; c.az += oz / od * (.9 - od) * .5; } }
    sacar(c);
    // atropellar a un agente
    if (enCoche && Math.abs(enCoche.v) > 7 && Math.hypot(enCoche.x - c.ax, enCoche.z - c.az) < 1.9) { c.avida = (c.avida ?? 55) - 80; sonido('golpe'); subir(1, 'Has atropellado a un policía'); c.ax += Math.sin(enCoche.r) * 2; c.az += Math.cos(enCoche.r) * 2; if (c.avida <= 0) matarAgente(c); else c.flinch = .8; }
    // cuerpo y animación
    const ag = c.agente; c.af += dt * 9 * Math.min(1, vel / 5 + .1); ag.g.position.set(c.ax, .15, c.az); ag.g.rotation.y = tira || vel < .5 ? Math.atan2(dx, dz) : mira; ag.animar(c.af, Math.min(1, vel / 5.5), 0, t); ag.g.rotation.x = c.flinch > 0 ? -.25 : 0;
    if (tira) { if (ag.porraM) { empunar(ag, 'punos'); ag.porraM = 0; } ag.bD.hombro.rotation.set(-Math.PI / 2 - (ag.dispara > 0 ? .25 : 0), 0, .05); ag.bD.codo.rotation.x = 0; ag.dispara = (ag.dispara || 0) - dt; }
    else if (!enCoche && c.modo === 'porra') { if (!ag.porraM) { empunar(ag, 'bate'); ag.porraM = 1; } ag.golpe = Math.max(0, (ag.golpe || 0) - dt * 2.5); if (ag.golpe > 0) postura(ag, 'bate', ag.golpe); }
    return { junto, visto: da < 12 || (da < 32 && veo(c.ax, c.az, J.x, J.z)) };
  }

  function crearHeli() { const m = modeloHeli(); m.g.position.set(J.x + 60, 30, J.z + 60); escena.add(m.g); return { ...m, x: J.x + 60, z: J.z + 60, y: 30, vida: 260, cad: 2 }; }
  function quitaHeli() { if (heli) { escena.remove(heli.g); heli = null; } }
  function matarAgente(c) { c.agMuerto = 6; window.dispatchEvent(new CustomEvent('poliAbatido')); }

  function policia(dt, t, enCoche) {
    const enCalle_ = P.zona === 'calle', quiere = enCalle_ ? P.estrellas : 0;
    // patrullas que sobran (los controles no cuentan)
    let normales = polis.filter((c) => !c.control); while (normales.length > quiere) { quitaPoli(normales.pop()); }
    if (!enCalle_ || !P.estrellas) for (const c of polis.filter((c) => c.control)) quitaPoli(c);
    // sitio para que aparezca una patrulla: en una calle a 30-55 m, sin que lo veas si se puede y, si vas en coche, por delante
    const sitioPoli = () => { const car = enCoche && Math.abs(enCoche.v) > 6 ? enCoche : null; let resp = null;
      for (let i = 0; i < 60; i++) { const p = carretera(J.x, J.z, 30, 55); if (!p || !coches.libre(p.x, p.z, 2.5)) continue;
        if (car && (p.x - car.x) * Math.sin(car.r) + (p.z - car.z) * Math.cos(car.r) < 12) continue;
        if (!veo(J.x, J.z, p.x, p.z)) return p; if (!resp && Math.hypot(p.x - J.x, p.z - J.z) > 40) resp = p; }
      return resp; };
    normales = polis.filter((c) => !c.control);
    if (normales.length < quiere) { const p = sitioPoli(); if (p) { const c = coches.nuevo(p.x, p.z, Math.atan2(J.x - p.x, J.z - p.z), 0xffffff, true); c.fase = Math.random(); polis.push(c); } }
    // roles: la mitad persigue y embiste, la otra mitad se adelanta a los cruces
    polis.filter((c) => !c.control).forEach((c, i) => { c.rol = i % 2 ? 'corta' : 'caza'; });
    // las que se quedan muy lejos o no avanzan (atascadas) reaparecen en otra calle cercana sin que las veas
    for (const c of polis) { if (c.control || c.fuera || c.bloquea > 0) continue; const d = Math.hypot(c.x - J.x, c.z - J.z);
      if (c.progD === undefined || d < c.progD - 4 || d < 22) { c.progD = d; c.progT = 0; } else c.progT += dt;
      if (c.progT > 4.5 || d > 80) { const p = sitioPoli(); if (p) { c.x = p.x; c.z = p.z; c.r = Math.atan2(J.x - p.x, J.z - p.z); c.v = 0; c.atascado = 0; } c.progD = undefined; } }
    let visto = false, junto = false;
    const pie = fuera(), n = pie.length; let sx = 0, sz = 0; for (const c of pie) { sx += c.ax - J.x; sz += c.az - J.z; } const ang0 = Math.atan2(sx, sz);
    pie.sort((a, b) => { const fa = ((Math.atan2(a.ax - J.x, a.az - J.z) - ang0 + Math.PI * 3) % (Math.PI * 2)), fb = ((Math.atan2(b.ax - J.x, b.az - J.z) - ang0 + Math.PI * 3) % (Math.PI * 2)); return fa - fb; });
    for (const c of [...polis]) {
      const d = Math.hypot(c.x - J.x, c.z - J.z); if (d < 28 || (d < 45 && veo(c.x, c.z, J.x, J.z))) visto = true;
      if (!c.agente) { c.agente = nuevoAgente(); c.ax = c.x; c.az = c.z; c.af = 0; c.fuera = false; }
      if (c.agMuerto) { c.agMuerto -= dt; c.agente.g.rotation.x = Math.max(-Math.PI / 2, c.agente.g.rotation.x - dt * 6); c.agente.g.position.y = .25; if (c.control) sirena(c, t); if (c.agMuerto <= 0) { escena.remove(c.agente.g); polis.splice(polis.indexOf(c), 1); c.poli = true; c.ocupado = false; c.v = 0; } continue; }
      const parado = enCoche && Math.abs(enCoche.v) < 2;
      if (!c.fuera && !(c.bloquea > 0) && ((!enCoche && d < 16) || (parado && d < 14))) { c.fuera = true; c.cob = null; c.ax = c.x + Math.cos(c.r) * 1.4; c.az = c.z - Math.sin(c.r) * 1.4; sacar(c); if (P.estrellas === 1 && gritoT <= 0) { gritoT = 12; aviso('«¡Alto, policía! ¡Quieto donde estás!»', 2, 'mal'); } }
      c.agente.g.visible = c.fuera;
      if (c.fuera) { c.v *= .9; coches.mover(c, dt, 0, 0, true); sirena(c, t); const r = agente(c, pie.indexOf(c), n, ang0, dt, t, enCoche); if (r.junto) junto = true; if (r.visto) visto = true; }
      else if (c.control) { c.v = 0; sirena(c, t); }
      else { conducir(c, dt, t, enCoche); if (d < 4.8 && enCoche && Math.abs(enCoche.v) < 2.5) junto = true; }
    }
    embestidas(dt, enCoche);
    // controles con 3 estrellas o más; se retiran cuando los dejas atrás
    if (P.estrellas >= 3 && enCoche && Math.abs(enCoche.v) > 8 && enCalle_) { controlT -= dt; if (controlT <= 0) controlT = control(enCoche) ? entre(16, 26) : 2; }
    for (const c of polis.filter((q) => q.control)) if (Math.hypot(c.x - J.x, c.z - J.z) > 90) quitaPoli(c);
    // a 1 estrella: si no te dejas detener, suben
    gritoT -= dt; const cerquita = polis.some((c) => (c.fuera ? Math.hypot(c.ax - J.x, c.az - J.z) < 9 : Math.hypot(c.x - J.x, c.z - J.z) < 25));
    if (P.estrellas === 1 && cerquita && (!enCoche || Math.abs(enCoche.v) > 6)) { resisteT += dt; if (resisteT > (enCoche ? 8 : 7)) { resisteT = 0; subir(1, 'Te resistes a la detención'); } } else resisteT = Math.max(0, resisteT - dt * .5);
    if (P.estrellas >= 2) resisteT = 0;
    // helicóptero con 4 estrellas o más
    heliT -= dt; if (P.estrellas >= 4 && enCalle_ && !heli && heliT <= 0) { heli = crearHeli(); aviso('¡Llega el helicóptero de la policía!', 2.4, 'mal'); }
    if (heli && (P.estrellas < 4 || !enCalle_) && !heli.cae) { heli.y += dt * 8; heli.x += dt * 10; if (heli.y > 60) quitaHeli(); }
    if (heli) { heli.rotor.rotation.y += dt * 30; const noche = P.hora >= 20 * 60 || P.hora < 7 * 60; heli.foco.intensity = noche ? 300 : 0; heli.foco.target.position.set(J.x - heli.x, -heli.y, J.z - heli.z); heli.luzR.visible = Math.floor(t * 2) % 2 === 0;
      if (heli.cae) { heli.y -= dt * 12; heli.g.rotation.z += dt * 3; if (heli.y < 1) { if (armas()) armas().soltarDinero(heli.x, heli.z, 0); quitaHeli(); } }
      else if (P.estrellas >= 4 && enCalle_) { const a = t * .35, tx = J.x + Math.sin(a) * 16, tz = J.z + Math.cos(a) * 16; heli.x += (tx - heli.x) * Math.min(1, dt * .6); heli.z += (tz - heli.z) * Math.min(1, dt * .6); heli.y += (24 - heli.y) * Math.min(1, dt * .5); visto = true;
        if (P.estrellas >= 5 && armas()) { heli.cad -= dt; if (heli.cad <= 0) { heli.cad = entre(.8, 1.4); armas().tiroA(new THREE.Vector3(heli.x, heli.y - 1.5, heli.z), .22, 8); } } }
      if (heli) { heli.g.position.set(heli.x, heli.y, heli.z); heli.g.rotation.y = Math.atan2(J.x - heli.x, J.z - heli.z); } }
    if (P.estrellas > 0) { if (visto) perdido = 0; else { perdido += dt; if (perdido > 13) { perdido = 0; P.estrellas--; aviso(P.estrellas ? `Les vas despistando: <b>${'★'.repeat(P.estrellas)}</b>` : '<b class="bien">Has despistado a la policía</b>', 2.2, P.estrellas ? '' : 'bien'); } } }
    API.perdido = perdido;
    cerca = junto ? cerca + dt : Math.max(0, cerca - dt); if (cerca > 1.3) { cerca = 0; detenido(); }
    sirenaVol(polis.length ? Math.max(0, 1 - Math.min(...polis.map((c) => Math.hypot(c.x - J.x, c.z - J.z))) / 60) * .25 : 0);
  }

  const API = { sitios: sitiosVivos, subir, polis, detenido, armas: null, cuenta: { pit: 0, cortes: 0, controles: 0, golpes: 0 },
    get heli() { return heli; },
    herirPoli(c, dano, cuerpo) { if (c.agMuerto) return; c.avida = (c.avida ?? 55) - dano; c.flinch = .35; const dx = c.ax - J.x, dz = c.az - J.z, d = Math.hypot(dx, dz) || 1; c.ax += dx / d * (cuerpo ? .9 : .3); c.az += dz / d * (cuerpo ? .9 : .3); sacar(c); sonido('golpe');
      if (cuerpo) { if (P.estrellas < 2) subir(1, 'Has pegado a un policía'); } else subir(P.estrellas < 3 ? 3 - P.estrellas : 1, 'Has disparado a la policía'); if (c.avida <= 0) matarAgente(c); },
    herirHeli(dano) { if (!heli || heli.vida <= 0) return; heli.vida -= dano; if (heli.vida <= 0) { sonido('golpe'); sonido('mal'); aviso('¡Has derribado el helicóptero!', 2.6, 'bien'); heli.cae = 1; heliT = 40; } },
    olvidar() { P.estrellas = 0; pit = null; resisteT = 0; quitaHeli(); for (const c of polis.splice(0)) { if (c.agente) escena.remove(c.agente.g); coches.quitar(c); } },
    get cliente() { return cliente; },
    /** A dónde apunta la flecha si hay algo urgente: encargo o cliente. */
    destino() { if (P.encargo) return P.encargo; if (cliente && P.merca) return cliente; return null; },
    atropello(c) { if (Math.abs(c.v) < 6) return; for (const q of ciudad.PEAT) if (!q.caido && Math.hypot(q.x - c.x, q.z - c.z) < 1.7) { q.caido = 3.5; sonido('golpe'); if (performance.now() - ultimoGolpe > 1500) { ultimoGolpe = performance.now(); subir(1, 'Atropello'); } } },
    robarCoche(c) { if (c.poli) subir(2, 'Has robado un coche de policía'); else if (!P.tengo.ganzua && Math.random() < .4) { subir(1, '¡Salta la alarma del coche!'); } P.hechos.coche = 1; },
    /** Para los amigos: patrullas «x,z,r;...» y, tras «|», el helicóptero «x,z,y». Máximo 200 caracteres. */
    resumenRed() {
      if (P.zona !== 'calle' || (!polis.length && !heli)) return '';
      let s = polis.slice(0, 8).map((c) => `${Math.round(c.x)},${Math.round(c.z)},${c.r.toFixed(1)}`).join(';');
      if (heli) s += `|${Math.round(heli.x)},${Math.round(heli.z)},${Math.round(heli.y)}`; return s.slice(0, 200);
    },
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
      policia(dt, t, enCoche);
    } };
  return API;
}

/* ---------- geometría compartida de la policía ---------- */
const CX = [-160, -45, 8, 70, 106], CZ = [-88, -40, 0, 40, 88];
const enCalle = (x, z) => CALLES.some((c) => x >= c.x0 && x <= c.x1 && z >= c.z0 && z <= c.z1);
/** Primera caja de MUROS que corta el segmento (ax, az)-(bx, bz), con margen m; o null. */
function corta(ax, az, bx, bz, m = 0) {
  const dx = bx - ax, dz = bz - az;
  for (const B of MUROS) { const x0 = B[0] - m, x1 = B[1] + m, z0 = B[2] - m, z1 = B[3] + m;
    if (Math.max(ax, bx) < x0 || Math.min(ax, bx) > x1 || Math.max(az, bz) < z0 || Math.min(az, bz) > z1) continue;
    let t0 = 0, t1 = 1, ok = true;
    for (const [p, d, lo, hi] of [[ax, dx, x0, x1], [az, dz, z0, z1]]) { if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) { ok = false; break; } } else { let a = (lo - p) / d, b = (hi - p) / d; if (a > b) [a, b] = [b, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) { ok = false; break; } } }
    if (ok) return B; }
  return null;
}
const veo = (ax, az, bx, bz) => !corta(ax, az, bx, bz);
// la circunvalación: cada lado con sus cruces hacia la ciudad (las esquinas sirven para pasar de un lado a otro)
const ANILLO = { n: [-160, -45, 8, 70, 106].map((x) => [x, 88]), s: [-160, -45, 8, 70, 106].map((x) => [x, -88]), o: [-88, -40, 40, 88].map((z) => [-160, z]), e: [-88, -40, 0, 40, 88].map((z) => [106, z]) };
const ladoAnillo = (x, z) => (Math.abs(z - 88) < 5 ? 'n' : Math.abs(z + 88) < 5 ? 's' : Math.abs(x + 160) < 5 ? 'o' : Math.abs(x - 106) < 5 ? 'e' : null);
function porAnillo(c, tx, tz) {
  const l = ladoAnillo(c.x, c.z); if (!l || Math.hypot(tx - c.x, tz - c.z) < 16 || ladoAnillo(tx, tz) === l) return [tx, tz];
  let mejor = [tx, tz], mv = 1e9; for (const [x, z] of ANILLO[l]) { const d1 = Math.hypot(x - c.x, z - c.z); if (d1 < 4) continue; const v = d1 + Math.abs(tx - x) + Math.abs(tz - z); if (v < mv) { mv = v; mejor = [x, z]; } }
  return mejor;
}
const dentro = (x, z, r) => MUROS.some(([x0, x1, z0, z1]) => x > x0 - r && x < x1 + r && z > z0 - r && z < z1 + r);
/** Saca al agente de dentro de las paredes. */
function sacar(c, r = .32) { for (const [x0, x1, z0, z1] of MUROS) if (c.ax > x0 - r && c.ax < x1 + r && c.az > z0 - r && c.az < z1 + r) { const a1 = c.ax - (x0 - r), a2 = x1 + r - c.ax, b1 = c.az - (z0 - r), b2 = z1 + r - c.az, m = Math.min(a1, a2, b1, b2); if (m === a1) c.ax = x0 - r; else if (m === a2) c.ax = x1 + r; else if (m === b1) c.az = z0 - r; else c.az = z1 + r; } }

/** Helicóptero de la policía (también lo usan las pantallas de los amigos). */
export function modeloHeli() {
  const g = new THREE.Group(); g.add(malla(junta(caja(1.8, 1.6, 4, 0x1a2a5a, 0, 0, 0), caja(1.7, .9, 1.4, 0x9ac8e8, 0, .2, 1.6), caja(.4, .4, 4, 0x1a2a5a, 0, .3, -3.6), caja(.1, 1.2, .8, 0xf2f2f2, 0, .7, -5.4), caja(.15, .15, 3, 0x2a2a2e, .7, -1.1, 0), caja(.15, .15, 3, 0x2a2a2e, -.7, -1.1, 0), caja(1.9, .3, 2, 0xf2f2f2, 0, -.3, .2))));
  const rotor = new THREE.Mesh(new THREE.BoxGeometry(9, .06, .35), new THREE.MeshStandardMaterial({ color: 0x111111 })); rotor.position.y = 1.1; g.add(rotor); const r2 = rotor.clone(); r2.rotation.y = Math.PI / 2; rotor.add(r2);
  const foco = new THREE.SpotLight(0xffffff, 0, 60, .28, .4, 1); foco.position.set(0, -1, 1); g.add(foco); g.add(foco.target);
  const luzR = new THREE.Mesh(new THREE.SphereGeometry(.15), neon(0xff2020, 4)); luzR.position.set(0, -.9, -2); g.add(luzR);
  return { g, rotor, foco, luzR };
}

/**
 * Las patrullas y el helicóptero de los amigos, a partir de su campo `pc` (ver crimen.resumenRed()).
 * Uso en red.js: const pa = patrullasAjenas(escena); en cada cuadro pa.pintar(id, o.pc, dt, t, jugando); al irse pa.quitar(id).
 */
export function patrullasAjenas(escena) {
  const M = new Map(), giro = (a, b, q) => { const d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI; return a + d * q; };
  function quitar(id) { const e = M.get(id); if (!e) return; for (const o of e.coches) escena.remove(o.m.g); if (e.heli) escena.remove(e.heli.g); M.delete(id); }
  return { quitar,
    pintar(id, pc, dt, t, ver = true) {
      if (!pc) { quitar(id); return; }
      let e = M.get(id); if (!e) { e = { coches: [], heli: null }; M.set(id, e); }
      const [pp, hh] = String(pc).split('|'), L = (pp || '').split(';').map((s) => s.split(',').map(Number)).filter((v) => v.length === 3 && v.every(Number.isFinite));
      while (e.coches.length > L.length) escena.remove(e.coches.pop().m.g);
      while (e.coches.length < L.length) { const [x, z, r] = L[e.coches.length], m = modeloCoche(0xffffff, true); escena.add(m.g); e.coches.push({ m, x, z, r, f: Math.random() }); }
      const q = Math.min(1, dt * 8);
      L.forEach(([x, z, r], i) => { const o = e.coches[i]; if (Math.hypot(x - o.x, z - o.z) > 15) { o.x = x; o.z = z; o.r = r; } const ox = o.x, oz = o.z; o.x += (x - o.x) * q; o.z += (z - o.z) * q; o.r = giro(o.r, r, q);
        const v = Math.hypot(o.x - ox, o.z - oz) / (dt || 1); for (const w of o.m.ruedas) w.rotation.x += v * dt / .34;
        o.m.g.position.set(o.x, 0, o.z); o.m.g.rotation.y = o.r; o.m.g.visible = ver; const on = Math.floor(t * 6 + o.f) % 2; o.m.sirena[0].visible = !!on; o.m.sirena[1].visible = !on; });
      const H = hh ? hh.split(',').map(Number) : null;
      if (H && H.length === 3 && H.every(Number.isFinite)) { if (!e.heli) { e.heli = { ...modeloHeli(), x: H[0], z: H[1], y: H[2] }; escena.add(e.heli.g); } const h = e.heli; h.x += (H[0] - h.x) * q; h.z += (H[1] - h.z) * q; h.y += (H[2] - h.y) * q;
        h.rotor.rotation.y += dt * 30; h.luzR.visible = Math.floor(t * 2) % 2 === 0; h.g.position.set(h.x, h.y, h.z); h.g.visible = ver; }
      else if (e.heli) { escena.remove(e.heli.g); e.heli = null; }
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
