// Armas y peleas: puños, bate, navaja, pistola, subfusil, escopeta y rifle. Se cambian con 1-7 o la rueda,
import { svg } from './iconos.js';
// se dispara con el clic izquierdo y se recarga con R. Enemigos que te buscan, te pegan o te disparan.
import * as THREE from 'three';
import { caja, cil, junta, malla, MAT_BRILLO, neon, euros, entre, $ } from './base.js';
import { P, aviso, cobrar } from './estado.js';
import { MUROS } from './ciudad.js';
import { crearPersona, aspecto } from './gente.js';
import { sonido } from './audio.js';

export const ARMAS = [
  { id: 'punos', n: 'Puños', i: '', dano: 14, alcance: 1.7, cad: .45, cuerpo: 1 },
  { id: 'bate', n: 'Bate de béisbol', i: '', dano: 34, alcance: 2.1, cad: .62, cuerpo: 1, precio: 120 },
  { id: 'navaja', n: 'Navaja', i: '', dano: 45, alcance: 1.7, cad: .42, cuerpo: 1, precio: 220 },
  { id: 'pistola', n: 'Pistola', i: '', dano: 34, cad: .3, cargador: 12, precio: 900, bala: 40, caja: 48 },
  { id: 'subfusil', n: 'Subfusil', i: '', dano: 20, cad: .085, auto: 1, cargador: 30, precio: 3200, bala: 60, caja: 90, disp: .035 },
  { id: 'escopeta', n: 'Escopeta', i: '', dano: 16, perdigones: 7, cad: .85, cargador: 6, precio: 2600, bala: 50, caja: 24, disp: .07, alcanceMax: 26 },
  { id: 'rifle', n: 'Rifle de asalto', i: '', dano: 38, cad: .13, auto: 1, cargador: 30, precio: 9000, bala: 90, caja: 90, disp: .018 },
];
export const arma = (id) => ARMAS.find((a) => a.id === id);

/** Modelo del arma en la mano (apunta hacia -y de la mano, que mira al frente al levantar el brazo). */
export function modeloArma(id) {
  const g = { bate: () => junta(cil(.022, .04, .8, 0xc89a5a, 0, -.36, 0, 10), cil(.02, .02, .14, 0x1a1a1a, 0, .04, 0, 8)),
    navaja: () => junta(caja(.03, .12, .03, 0x2a2a2a, 0, 0, 0), caja(.008, .14, .03, 0xd8d8e0, 0, -.13, 0)),
    pistola: () => junta(caja(.04, .1, .05, 0x1a1a1e, 0, 0, 0), caja(.045, .05, .2, 0x26262a, 0, -.04, .07)),
    subfusil: () => junta(caja(.05, .12, .06, 0x1a1a1e, 0, 0, 0), caja(.06, .08, .36, 0x26262a, 0, -.05, .1), caja(.03, .18, .05, 0x1a1a1e, 0, .06, .05)),
    escopeta: () => junta(caja(.05, .1, .06, 0x5a3a22, 0, 0, -.12), caja(.05, .07, .7, 0x2a2a2e, 0, -.04, .22), cil(.02, .02, .7, 0x1a1a1e, 0, -.08, .22, 8).rotateX(0)),
    rifle: () => junta(caja(.05, .12, .06, 0x1a1a1e, 0, 0, 0), caja(.055, .08, .7, 0x2a2e26, 0, -.05, .2), caja(.04, .16, .06, 0x1a1a1e, 0, .08, .12), caja(.05, .06, .16, 0x1a1a1e, 0, -.02, -.15)) }[id];
  if (!g) return null; const m = malla(g(), MAT_BRILLO); return m;
}
/** Pone el arma en la mano derecha de una persona y le levanta el brazo si es de fuego. */
export function empunar(p, id) {
  if (p.armaM) { p.armaM.parent?.remove(p.armaM); p.armaM = null; } p.armaId = id; const m = modeloArma(id); if (!m) return;
  if (id === 'bate' || id === 'navaja') { m.position.set(0, -.27, .02); m.rotation.x = Math.PI / 2 + .3; } else { m.position.set(0, -.29, .03); m.rotation.set(Math.PI / 2, 0, 0); }
  p.bD.codo.add(m); p.armaM = m;
}
/** Postura después de animar: brazo apuntando o golpe. */
export function postura(p, id, golpe = 0, pitch = 0) {
  const a = arma(id); if (!a) return;
  if (a.cuerpo) { if (golpe > 0) { const k = Math.sin((1 - golpe) * Math.PI); p.bD.hombro.rotation.set(-1.9 * k - .2, 0, -.2); p.bD.codo.rotation.x = -.4 + k * .3; } return; }
  p.bD.hombro.rotation.set(-Math.PI / 2 - pitch * .8 - golpe * .25, 0, .05); p.bD.codo.rotation.x = 0;
  if (a.id !== 'pistola') { p.bI.hombro.rotation.set(-1.3 - pitch * .8, 0, -.6); p.bI.codo.rotation.x = -.6; }
}

export function crearArmas({ escena, cam, J, yo, ciudad, coches, crimen, alHerido }) {
  P.armas = P.armas || { punos: 0 }; P.arma = P.armas[P.arma] !== undefined ? P.arma : 'punos'; P.cargador = P.cargador || {}; P.vida = P.vida ?? 100; P.chaleco = P.chaleco || 0;
  const ENEM = [], DINERO = [], FX = [];
  let golpes = 0, ultUso = 0, cad = 0, golpe = 0, recarga = 0, disparando = false, ruidoT = 0;
  const hud = $('armaHud');
  const pintaHud = () => { const a = arma(P.arma); const c = P.cargador[P.arma] ?? 0, resto = P.armas[P.arma] || 0; hud.innerHTML = `<span class="ic">${svg(a.id, 28)}</span><b>${a.n}</b>${a.cuerpo ? '' : `<em>${recarga > 0 ? 'recargando…' : `${c} <small>/ ${resto}</small>`}</em>`}<div class="lista">${ARMAS.filter((q) => P.armas[q.id] !== undefined).map((q) => `<i class="${q.id === P.arma ? 'on' : ''}">${svg(q.id, 15)}<small>${ARMAS.indexOf(q) + 1}</small></i>`).join('')}</div>`; document.body.classList.toggle('armado', !a.cuerpo); };
  const cambiar = (id) => { if (P.armas[id] === undefined || J.coche) return; P.arma = id; recarga = 0; empunar(yo(), id); sonido('tic'); pintaHud(); };
  const siguiente = (d) => { const L = ARMAS.filter((q) => P.armas[q.id] !== undefined); const k = L.findIndex((q) => q.id === P.arma); cambiar(L[(k + d + L.length) % L.length].id); };
  const recargar = () => { const a = arma(P.arma); if (a.cuerpo || recarga > 0) return; const c = P.cargador[a.id] ?? 0, quiere = a.cargador - c; if (quiere <= 0 || !P.armas[a.id]) return; recarga = 1.2; sonido('tic'); };

  /* ---------- trazas, fogonazos y sangre (partículas simples) ---------- */
  const matTraza = new THREE.LineBasicMaterial({ color: 0xffe8a0, transparent: true, opacity: .9 });
  const fog = new THREE.PointLight(0xffc060, 0, 6, 2); escena.add(fog);
  const chispaM = neon(0xffd080, 3), sangreM = new THREE.MeshBasicMaterial({ color: 0x8a0a0a });
  function traza(a, b) { const g = new THREE.BufferGeometry().setFromPoints([a, b]); const l = new THREE.Line(g, matTraza); escena.add(l); FX.push({ o: l, t: .06 }); }
  function chispas(p, m = chispaM, n = 5) { for (let i = 0; i < n; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(.05, .05, .05), m); s.position.copy(p); escena.add(s); FX.push({ o: s, t: .35, v: new THREE.Vector3(entre(-2, 2), entre(0, 3), entre(-2, 2)) }); } }

  /* ---------- a quién le da un disparo ---------- */
  const tmp = new THREE.Vector3();
  function blancos() { const L = []; for (const e of ENEM) if (e.vida > 0) L.push({ x: e.x, z: e.z, h: 1.8, r: .42, tipo: 'enem', e });
    if (P.zona === 'calle') { for (const q of ciudad.PEAT) if (!q.caido) L.push({ x: q.x, z: q.z, h: 1.8, r: .4, tipo: 'peat', q });
      for (const c of crimen.polis) if (c.agente && c.fuera && !c.agMuerto) L.push({ x: c.ax, z: c.az, h: 1.8, r: .42, tipo: 'poli', c }); const hl = crimen.heli; if (hl && hl.vida > 0) L.push({ x: hl.x, z: hl.z, y0: hl.y - 1.5, h: hl.y + 1.5, r: 3, tipo: 'heli', hl });
      for (const c of coches.L) if (c !== J.coche) L.push({ x: c.x, z: c.z, h: 1.4, r: 1.3, tipo: 'coche', c }); }
    return L; }
  /** Distancia hasta la primera pared en la dirección (solo en el plano). */
  function pared(o, d, max) { for (let s = .5; s < max; s += .4) { const x = o.x + d.x * s, z = o.z + d.z * s, y = o.y + d.y * s; if (y < 0) return s; if (y < 12 && MUROS.some(([x0, x1, z0, z1]) => x > x0 && x < x1 && z > z0 && z < z1)) return s; } return max; }
  /** Rayo contra cilindros: devuelve el blanco más cercano. */
  function rayo(o, d, max, L) { let mejor = null, md = max; for (const b of L) { const ox = b.x - o.x, oz = b.z - o.z, t = ox * d.x + oz * d.z; if (t < 0 || t > md) continue; const px = o.x + d.x * t - b.x, pz = o.z + d.z * t - b.z, y = o.y + d.y * t; if (px * px + pz * pz < b.r * b.r && y > (b.y0 || 0) && y < b.h) { md = t; mejor = { ...b, t, cabeza: y > b.h - .3 }; } } return mejor; }

  function herir(b, dano, dir) {
    if (b.tipo === 'enem') { const e = b.e; e.vida -= dano * (b.cabeza ? 2.2 : 1); e.alerta = 1; e.empuje = dir; chispas(new THREE.Vector3(e.x, 1.2, e.z), sangreM, 4); if (e.vida <= 0) matar(e, true); }
    if (b.tipo === 'peat') { b.q.caido = 6; chispas(new THREE.Vector3(b.q.x, 1.2, b.q.z), sangreM, 4); crimen.subir(2, 'Has herido a alguien'); }
    if (b.tipo === 'poli') crimen.herirPoli(b.c, dano * (b.cabeza ? 2.2 : 1), arma(P.arma).cuerpo); if (b.tipo === 'heli') crimen.herirHeli(dano);
    if (b.tipo === 'coche') { const c = b.c; c.dano = (c.dano || 0) + dano; chispas(new THREE.Vector3(c.x, .9, c.z)); if (c.dano > 160 && !c.quemado) quemar(c); }
  }
  function quemar(c) { c.quemado = true; c.v = 0; coches.repintar(c, 0x121212); c.ocupado = c === J.coche; const f = new THREE.PointLight(0xff6020, 12, 10, 1.5); f.position.set(c.x, 1.5, c.z); escena.add(f); const fuego = new THREE.Mesh(new THREE.ConeGeometry(.9, 2.2, 8), neon(0xff7020, 2.2)); fuego.position.set(c.x, 1.6, c.z); escena.add(fuego); FX.push({ o: fuego, l: f, t: 12, fuego: 1 }); sonido('golpe'); sonido('mal');
    if (Math.hypot(c.x - J.x, c.z - J.z) < 4) danar(40, 'explosión'); for (const e of ENEM) if (e.vida > 0 && Math.hypot(e.x - c.x, e.z - c.z) < 4.5) { e.vida -= 120; if (e.vida <= 0) matar(e, true); } window.dispatchEvent(new CustomEvent('cocheQuemado', { detail: c })); }

  /* ---------- disparar o pegar ---------- */
  function usar() {
    if (cad > 0 || recarga > 0 || J.coche || P.zona === 'piso') return; const a = arma(P.arma);
    ultUso = performance.now();
    if (a.cuerpo) { cad = a.cad; golpe = 1; golpes++; sonido('golpe');
      const fx = -Math.sin(J.yaw), fz = -Math.cos(J.yaw); for (const b of blancos()) { if (b.tipo === 'coche') continue; const dx = b.x - J.x, dz = b.z - J.z, d = Math.hypot(dx, dz); if (d < a.alcance && (dx * fx + dz * fz) / (d || 1) > .5) { herir(b, a.dano, new THREE.Vector3(fx, 0, fz)); if (b.tipo === 'peat') crimen.subir(1, 'Pelea en la calle'); break; } }
      return; }
    const c = P.cargador[a.id] ?? 0; if (c <= 0) { if (P.armas[a.id] > 0) recargar(); else { aviso('Sin munición. Cómprala en la armería.', 1.8, 'mal'); cad = .4; } return; }
    P.cargador[a.id] = c - 1; cad = a.cad; golpe = 1; sonido('disparo'); fog.intensity = 8; fog.position.set(J.x - Math.sin(J.yaw) * .8, J.y + 1.4, J.z - Math.cos(J.yaw) * .8); setTimeout(() => { fog.intensity = 0; }, 50);
    const o = cam.getWorldPosition(new THREE.Vector3()), base = cam.getWorldDirection(new THREE.Vector3()); o.addScaledVector(base, 1.2); const L = blancos();
    const boca = new THREE.Vector3(J.x - Math.sin(J.yaw) * .7 + Math.cos(J.yaw) * -.25, J.y + 1.4, J.z - Math.cos(J.yaw) * .7 - Math.sin(J.yaw) * -.25);
    for (let k = 0; k < (a.perdigones || 1); k++) { const d = base.clone(); const s = (a.disp || .012) * (J.v > .5 ? 1.8 : 1); d.x += entre(-s, s); d.y += entre(-s, s); d.z += entre(-s, s); d.normalize();
      const max = a.alcanceMax || 80, w = pared(o, d, max), b = rayo(o, d, w, L), t = b ? b.t : w; const fin = o.clone().addScaledVector(d, t); traza(boca, fin); if (b) herir(b, a.dano * (a.alcanceMax ? Math.max(.3, 1 - t / a.alcanceMax) : 1), d); else chispas(fin, chispaM, 2); }
    ruidoT = 3; if (P.zona === 'calle' && P.estrellas < 2 && performance.now() - (usar.ult || 0) > 6000 && !window.enMision?.() && ciudad.PEAT.some((q) => !q.caido && Math.hypot(q.x - J.x, q.z - J.z) < 25)) { usar.ult = performance.now(); crimen.subir(1, 'Disparos en la calle'); }
    pintaHud();
  }

  /** Alguien te dispara desde o: prob de acierto y daño. */
  function tiroA(o, prob, dano) { const dx = J.x - o.x, dz = J.z - o.z, d = Math.hypot(dx, dz), dir = new THREE.Vector3(dx, (J.y + 1.2) - o.y, dz).normalize(), w = o.y > 11 ? d : pared(o, dir, d);
    const acierto = (o.y > 11 || w >= d - .5) && Math.random() < prob * (J.v > .8 ? .7 : 1) * (d < 10 ? 1.3 : 1) * (J.coche ? .8 : 1);
    const fin = acierto ? new THREE.Vector3(J.x, J.y + 1.2, J.z) : o.clone().addScaledVector(dir, Math.min(w, d)).add(new THREE.Vector3(entre(-1, 1), entre(-.5, .8), entre(-1, 1))); traza(o.clone().addScaledVector(dir, .6), fin); sonido('disparo2');
    if (acierto) { if (J.coche) { J.coche.dano = (J.coche.dano || 0) + dano; danar(dano * .3, 'disparo'); if (J.coche.dano > 220 && !J.coche.quemado) quemar(J.coche); } else danar(dano, 'disparo'); } return acierto; }
  /* ---------- tu vida ---------- */
  let rojoT = 0;
  function danar(v, motivo) { if (P.vida <= 0) return; if (P.chaleco > 0) { const c = Math.min(P.chaleco, v * .7); P.chaleco -= c; v -= c; } P.vida = Math.max(0, P.vida - v); rojoT = .35; $('herida').classList.add('ver'); if (P.vida <= 0) alHerido(motivo); }

  /* ---------- enemigos ---------- */
  function enemigo({ x, z, arma: id = 'pistola', vida = 60, ropa = 0x1a1a1e, quieto = false, jefe = false, nombre = '', arriba }) {
    const p = crearPersona({ ...aspecto(Math.random() < .2 ? .1 : .9), arriba: arriba || azar2(['chaqueta', 'sudadera', 'camiseta']), ropa, ropa2: 0x111111, pant: 0x1a1a22 }); escena.add(p.g); empunar(p, id);
    if (jefe) p.g.scale.setScalar(1.12);
    const e = { p, x, z, y: suelo0(), vida, max: vida, arma: id, alerta: 0, cad: entre(.5, 1.5), f: 0, v: 0, quieto, jefe, nombre, muerto: 0, ox: x, oz: z, lado: Math.random() < .5 ? 1 : -1 };
    if (jefe || nombre) { const et = document.createElement('div'); et.className = 'barraJefe'; et.innerHTML = `<b>${nombre}</b><i></i>`; document.body.append(et); e.barra = et; }
    ENEM.push(e); return e;
  }
  const azar2 = (L) => L[Math.random() * L.length | 0];
  const suelo0 = () => 0;
  function matar(e, porMi) { if (e.muerto) return; e.vida = 0; e.muerto = 6; sonido('golpe'); e.barra?.remove(); if (porMi && Math.random() < .7) soltarDinero(e.x, e.z, Math.round(entre(15, 60) * (e.jefe ? 10 : 1))); if (porMi) window.dispatchEvent(new CustomEvent('enemigoMuerto', { detail: e })); }
  function soltarDinero(x, z, v) { const m = new THREE.Mesh(new THREE.BoxGeometry(.35, .08, .2), neon(0x3aff6a, 1.4)); m.position.set(x, .35, z); escena.add(m); DINERO.push({ m, x, z, v, t: 40 }); }
  function quitarEnemigos() { for (const e of ENEM) { escena.remove(e.p.g); e.barra?.remove(); } ENEM.length = 0; }

  function iaEnemigo(e, dt, t) {
    if (e.muerto) { e.muerto -= dt; e.p.g.rotation.x = Math.max(-Math.PI / 2, e.p.g.rotation.x - dt * 6); e.p.g.position.y = .15 + .1; if (e.muerto <= 0) { escena.remove(e.p.g); ENEM.splice(ENEM.indexOf(e), 1); } return; }
    const a = arma(e.arma), dx = J.x - e.x, dz = J.z - e.z, d = Math.hypot(dx, dz), mismaZona = P.zona === e.zona || (!e.zona && P.zona === 'calle');
    if (!e.alerta && mismaZona && (d < 16 || ruidoT > 0 && d < 35)) e.alerta = 1;
    let mx = 0, mz = 0, quiere = Math.atan2(dx, dz);
    if (e.alerta && mismaZona && P.vida > 0) {
      if (a.cuerpo) { if (d > 1.3) { mx = dx / d; mz = dz / d; } else if ((e.cad -= dt) <= 0) { e.cad = a.cad * 1.6; e.golpe = 1; sonido('golpe'); danar(a.dano * .55, 'paliza'); } }
      else { // guarda distancia, se mueve de lado y dispara
        const ideal = e.quieto ? d : 9; if (d > ideal + 3) { mx = dx / d; mz = dz / d; } else if (d < ideal - 3) { mx = -dx / d; mz = -dz / d; } else if (!e.quieto) { mx = -dz / d * e.lado * .6; mz = dx / d * e.lado * .6; if (Math.random() < dt * .4) e.lado *= -1; }
        if ((e.cad -= dt) <= 0 && d < 40) { e.cad = Math.max(.25, a.cad * 3.2) + entre(.2, .9); e.golpe = 1; 
          tiroA(new THREE.Vector3(e.x, 1.4, e.z), .38, a.dano * .45); } }
    } else if (!e.quieto) { const ox = e.ox - e.x, oz = e.oz - e.z, od = Math.hypot(ox, oz); if (od > 1) { mx = ox / od * .4; mz = oz / od * .4; quiere = Math.atan2(ox, oz); } }
    const vel = a.cuerpo ? 4.6 : 3.2, m = Math.hypot(mx, mz); if (m) { e.x += mx * vel * dt; e.z += mz * vel * dt; for (const [x0, x1, z0, z1] of MUROS) if (e.x > x0 - .3 && e.x < x1 + .3 && e.z > z0 - .3 && e.z < z1 + .3) { const a1 = e.x - (x0 - .3), a2 = x1 + .3 - e.x, b1 = e.z - (z0 - .3), b2 = z1 + .3 - e.z, mn = Math.min(a1, a2, b1, b2); if (mn === a1) e.x = x0 - .3; else if (mn === a2) e.x = x1 + .3; else if (mn === b1) e.z = z0 - .3; else e.z = z1 + .3; } if (P.zona === 'calle') { const q = coches.empuja(e.x, e.z, .3); e.x = q.x; e.z = q.z; } }
    // atropellos
    if (J.coche && Math.abs(J.coche.v) > 6 && Math.hypot(J.coche.x - e.x, J.coche.z - e.z) < 1.8) { e.vida -= 200; matar(e, true); }
    e.v += ((m ? 1 : 0) - e.v) * Math.min(1, dt * 8); e.f += dt * e.v * 8; e.golpe = Math.max(0, (e.golpe || 0) - dt * 4);
    e.p.g.position.set(e.x, (e.zona ? 0 : (Math.abs(e.z) > 4 && Math.abs(e.z) < 7.6) ? .15 : 0), e.z); e.p.g.rotation.y = e.alerta ? Math.atan2(dx, dz) : quiere; e.p.animar(e.f, e.v * (a.cuerpo ? 1 : .7), 0, t); if (e.alerta) postura(e.p, e.arma, e.golpe, 0);
    if (e.barra) { const v = new THREE.Vector3(e.x, 2.3, e.z).project(cam); const ver = v.z < 1 && d < 40; e.barra.style.display = ver ? '' : 'none'; if (ver) { e.barra.style.transform = `translate(${(v.x * .5 + .5) * innerWidth - 60}px,${(-v.y * .5 + .5) * innerHeight}px)`; e.barra.lastChild.style.width = Math.max(0, e.vida / e.max * 100) + '%'; } }
  }

  /* ---------- controles ---------- */
  addEventListener('mousedown', (e) => { if (e.button === 0 && (document.pointerLockElement || window.prueba) && window.pe?.jugando && !document.body.classList.contains('cine') && !document.getElementById('panel').classList.contains('ver')) { disparando = true; usar(); } });
  addEventListener('mouseup', (e) => { if (e.button === 0) disparando = false; });
  addEventListener('wheel', (e) => { if (document.pointerLockElement && !J.coche) siguiente(e.deltaY > 0 ? 1 : -1); });
  addEventListener('keydown', (e) => { if (e.target.tagName === 'INPUT' || !window.pe?.jugando || document.getElementById('panel').classList.contains('ver') || document.body.classList.contains('cine')) return; const n = +e.key; if (n >= 1 && n <= ARMAS.length) cambiar(ARMAS[n - 1].id); if (e.code === 'KeyR') recargar(); if (e.code === 'KeyQ' && !e.repeat && !J.coche) abrirRuleta(); });
  addEventListener('keyup', (e) => { if (e.code === 'KeyQ' && ruleta) cerrarRuleta(); });
  /* ---------- ruleta de armas (mantén Q) ---------- */
  let ruleta = null; const RU = document.createElement('div'); RU.id = 'ruleta'; document.body.append(RU);
  function abrirRuleta() { ruleta = { x: 0, y: 0, sel: P.arma }; const n = ARMAS.length;
    RU.innerHTML = ARMAS.map((a, i) => { const ang = i / n * Math.PI * 2 - Math.PI / 2, tiene = P.armas[a.id] !== undefined; return `<div class="hueco ${tiene ? '' : 'no'}" data-id="${a.id}" style="left:${50 + Math.cos(ang) * 37}%;top:${50 + Math.sin(ang) * 37}%"><span>${svg(a.id, 34)}</span><small>${a.n}</small>${!a.cuerpo && tiene ? `<em>${(P.cargador[a.id] || 0) + P.armas[a.id]}</em>` : ''}</div>`; }).join('') + '<div class="centro"><b></b><small></small></div>';
    RU.classList.add('ver'); marcar(); }
  function marcar() { RU.querySelectorAll('.hueco').forEach((h) => h.classList.toggle('on', h.dataset.id === ruleta.sel)); const a = arma(ruleta.sel); RU.querySelector('.centro b').textContent = a.n; RU.querySelector('.centro small').textContent = a.cuerpo ? 'cuerpo a cuerpo' : `${P.cargador[a.id] || 0} / ${P.armas[a.id] || 0}`; }
  function cerrarRuleta() { RU.classList.remove('ver'); const id = ruleta.sel; ruleta = null; if (id !== P.arma) cambiar(id); }
  addEventListener('mousemove', (e) => { if (!ruleta) return; e.stopImmediatePropagation(); ruleta.x += e.movementX; ruleta.y += e.movementY; const m = Math.hypot(ruleta.x, ruleta.y); if (m > 60) { ruleta.x *= 60 / m; ruleta.y *= 60 / m; } if (m < 25) return;
    let ang = Math.atan2(ruleta.y, ruleta.x) + Math.PI / 2; if (ang < 0) ang += Math.PI * 2; const i = Math.round(ang / (Math.PI * 2) * ARMAS.length) % ARMAS.length; const a = ARMAS[i]; if (P.armas[a.id] !== undefined && a.id !== ruleta.sel) { ruleta.sel = a.id; sonido('tic'); marcar(); } }, true);
  empunar(yo(), P.arma); pintaHud();

  return { ENEM, enemigo, quitarEnemigos, matar, danar, cambiar, usar, quemar, soltarDinero,
    get golpe() { return golpe; }, get golpes() { return golpes; }, get ultUso() { return ultUso; }, tiroA, get ruleta() { return !!ruleta; }, elegir(id) { if (ruleta && P.armas[id] !== undefined) { ruleta.sel = id; marcar(); } }, abrirRuleta, cerrarRuleta, get recarga() { return recarga; },
    rehacer() { empunar(yo(), P.arma); pintaHud(); },
    dar(id, balas = 0) { if (P.armas[id] === undefined) P.armas[id] = 0; P.armas[id] += balas; if (arma(id).cargador && !P.cargador[id]) { const c = Math.min(arma(id).cargador, P.armas[id]); P.cargador[id] = c; P.armas[id] -= c; } cambiar(id); },
    actualizar(dt, t, jugando) {
      cad -= dt; ruidoT -= dt; golpe = Math.max(0, golpe - dt * (arma(P.arma).cuerpo ? 2.4 : 9));
      if (recarga > 0) { recarga -= dt; if (recarga <= 0) { const a = arma(P.arma), c = P.cargador[a.id] ?? 0, n = Math.min(a.cargador - c, P.armas[a.id]); P.cargador[a.id] = c + n; P.armas[a.id] -= n; sonido('tic'); pintaHud(); } }
      if (disparando && arma(P.arma).auto && jugando) usar();
      for (const e of ENEM.slice()) iaEnemigo(e, dt, t);
      for (const f of FX.slice()) { f.t -= dt; if (f.v) { f.o.position.addScaledVector(f.v, dt); f.v.y -= dt * 9; } if (f.fuego) { f.o.scale.setScalar(.8 + Math.sin(t * 20 + f.t) * .2); f.l.intensity = 10 + Math.sin(t * 30) * 4; } if (f.t <= 0) { escena.remove(f.o); if (f.l) escena.remove(f.l); f.o.geometry.dispose(); FX.splice(FX.indexOf(f), 1); } }
      for (const d of DINERO.slice()) { d.t -= dt; d.m.rotation.y += dt * 3; d.m.position.y = .35 + Math.sin(t * 4) * .08; if (Math.hypot(d.x - J.x, d.z - J.z) < 1.3 && !J.coche) { cobrar(d.v, 'Recogido'); sonido('dinero'); d.t = 0; } if (d.t <= 0) { escena.remove(d.m); DINERO.splice(DINERO.indexOf(d), 1); } }
      // la vida se recupera sola hasta la mitad
      if (jugando && P.vida > 0 && P.vida < 50) P.vida = Math.min(50, P.vida + dt * 1.5);
      if (rojoT > 0) { rojoT -= dt; if (rojoT <= 0) $('herida').classList.remove('ver'); }
      const v = $('vidaBarra'); if (v) { v.style.width = P.vida + '%'; $('chalecoBarra').style.width = P.chaleco + '%'; }
    } };
}
