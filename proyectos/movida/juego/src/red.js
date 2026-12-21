// Amigos en la misma ciudad: se ven con su ropa, llevan el nombre encima, saludan, bailan juntos y se enteran de lo que hace cada uno.
import * as THREE from 'three';
import { crearPersona } from './gente.js';
import { modeloCoche } from './coches.js';
import { empunar, postura } from './armas.js';
import { patrullasAjenas } from './ilegal.js';
export function crearRed({ escena, cam, nombre, aspecto, aviso, alRonda, alDar, alMision = () => {} }) {
  const url = new URL(location.href); let sala = (url.searchParams.get('sala') || localStorage.getItem('movida-sala') || '').toUpperCase();
  if (!/^[A-Z0-9]{3,8}$/.test(sala)) sala = Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.random() * 32 | 0]).join('');
  localStorage.setItem('movida-sala', sala); if (url.searchParams.get('sala') !== sala) { url.searchParams.set('sala', sala); history.replaceState(null, '', url); }
  let id = localStorage.getItem('movida-id'); if (!id) { id = Math.random().toString(36).slice(2, 10); localStorage.setItem('movida-id', id); }
  const otros = new Map(), capa = document.getElementById('etiquetas'), pa = patrullasAjenas(escena);
  let ws = null, abierto = false, intentos = 0, enviaT = 0; const v3 = new THREE.Vector3();
  function abrir() {
    if (location.protocol === 'file:' || !location.host || /:81[56]0$|github\.io$/.test(location.host)) return; // en el taller no hay servidor de salas
    ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/sala/${sala}`);
    ws.onopen = () => { abierto = true; intentos = 0; };
    ws.onclose = () => { abierto = false; if (intentos++ < 30) setTimeout(abrir, 1500 + intentos * 500); };
    ws.onmessage = (e) => { const o = JSON.parse(e.data);
      if (o.t === 'todos') { const vivos = new Set(); for (const j of o.L) { if (j.id === id) continue; vivos.add(j.id); let a = otros.get(j.id); if (!a) a = nuevo(j); a.obj = j; }
        for (const [k] of otros) if (!vivos.has(k)) quitar(k); }
      if (o.t === 'entra') aviso(`<b>${o.n || 'Alguien'}</b> ha llegado a la ciudad`, 2.5, 'fiesta');
      if (o.t === 'sale') { aviso(`${o.n || 'Alguien'} se ha ido`, 2); quitar(o.id); }
      if (o.t === 'emoji') { const a = o.id === id ? { tag: yoTag } : otros.get(o.id); if (a) burbuja(a.tag, o.e); }
      if (o.t === 'hito') aviso(`<b>${o.n}</b> ${o.txt}`, 3, 'fiesta');
      if (o.t === 'ronda') alRonda(o.n);
      if (o.t === 'dar' && o.a === id) alDar(o.de, +o.v || 0);
      if (o.t === 'mision') { let d = null; try { d = JSON.parse(o.d); } catch { /* nada */ } if (d) alMision(o.id, o.n, d, otros.get(o.id)); } };
  }
  const leeA = (s) => { try { return JSON.parse(s); } catch { return undefined; } };
  function nuevo(j) { const pj = crearPersona(leeA(j.a)); escena.add(pj.g); const tag = document.createElement('div'); tag.className = 'amigo'; tag.innerHTML = '<b></b>'; capa.append(tag); const a = { id: j.id, pj, as: j.a, tag, x: j.x, y: j.y, z: j.z, r: j.r, obj: j, f: 0 }; otros.set(j.id, a); return a; }
  function quitar(k) { pa.quitar(k); const a = otros.get(k); if (!a) return; if (a.coche) escena.remove(a.coche.g); escena.remove(a.pj.g); a.tag.remove(); otros.delete(k); }
  const yoTag = document.createElement('div'); yoTag.className = 'amigo yo'; capa.append(yoTag);
  function burbuja(tag, e) { const d = document.createElement('i'); d.textContent = e; tag.append(d); setTimeout(() => d.remove(), 2500); }
  abrir();
  const manda = (o) => { if (abierto) ws.send(JSON.stringify(o)); };
  return { sala, id, otros, get n() { return otros.size; },
    emoji(e) { if (abierto) manda({ t: 'emoji', e }); else burbuja(yoTag, e); },
    hito(txt) { if (otros.size) manda({ t: 'hito', txt }); },
    dar(a, v) { manda({ t: 'dar', a, v }); },
    ronda() { if (otros.size) manda({ t: 'ronda' }); },
    mision(d) { if (otros.size) manda({ t: 'mision', d: JSON.stringify(d) }); },
    enlace() { return `${location.origin}${location.pathname}?sala=${sala}`; },
    actualizar(dt, t, yo, jugando) {
      enviaT -= dt; if (abierto && enviaT <= 0) { enviaT = .1; manda({ t: 'yo', id, n: nombre(), a: JSON.stringify(aspecto()), ...yo }); }
      const W2 = innerWidth / 2, H2 = innerHeight / 2;
      for (const a of otros.values()) { const o = a.obj, q = Math.min(1, dt * 10); pa.pintar(a.id, o.pc, dt, t, jugando); a.x += (o.x - a.x) * q; a.y += (o.y - a.y) * q; a.z += (o.z - a.z) * q; let d = o.r - a.r; d = (d + Math.PI * 3) % (Math.PI * 2) - Math.PI; a.r += d * q;
        if (Math.hypot(o.x - a.x, o.z - a.z) > 8) { a.x = o.x; a.z = o.z; } // ha cruzado una puerta
        if (a.as !== o.a) { escena.remove(a.pj.g); a.pj = crearPersona(leeA(o.a)); a.as = o.a; escena.add(a.pj.g); a.pj.armaId = null; }
        const cc = o.c ? o.c.split(',') : null; if (cc) { const k = cc[3] + cc[4] + cc[5]; if (!a.coche || a.cocheK !== k) { if (a.coche) escena.remove(a.coche.g); a.coche = modeloCoche(+cc[3], cc[4] === '1', +cc[5]); a.cocheK = k; escena.add(a.coche.g); a.cx = +cc[0]; a.cz = +cc[1]; a.cr = +cc[2]; }
          a.cx += (+cc[0] - a.cx) * q; a.cz += (+cc[1] - a.cz) * q; let dr = +cc[2] - a.cr; dr = (dr + Math.PI * 3) % (Math.PI * 2) - Math.PI; a.cr += dr * q; a.coche.g.position.set(a.cx, 0, a.cz); a.coche.g.rotation.y = a.cr; a.coche.g.visible = jugando; }
        else if (a.coche) { escena.remove(a.coche.g); a.coche = null; }
        a.f += dt * o.v * 7; a.pj.g.position.set(a.x, a.y, a.z); a.pj.g.rotation.y = a.r; a.pj.g.visible = jugando && !cc; a.pj.animar(a.f, Math.min(1, o.v), o.b || 0, t); if ((o.w || 'punos') !== a.pj.armaId) empunar(a.pj, o.w || 'punos'); if (o.w && !['punos', 'bate', 'navaja'].includes(o.w)) postura(a.pj, o.w, 0, 0);
        v3.set(cc ? a.cx : a.x, a.y + (cc ? 2.6 : 2.15), cc ? a.cz : a.z).project(cam); const dist = cam.position.distanceTo(a.pj.g.position), vis = jugando && v3.z < 1 && Math.abs(v3.x) < 1.1 && Math.abs(v3.y) < 1.1 && dist < 60; a.tag.style.opacity = vis ? 1 : 0;
        if (vis) { a.tag.style.transform = `translate3d(${(v3.x * W2 + W2).toFixed(1)}px,${(-v3.y * H2 + H2).toFixed(1)}px,0) translate(-50%,-100%)`; const tx = (o.n || 'Amigo') + (o.e ? ' ' + '★'.repeat(o.e) : ''); if (a.tag.firstChild.textContent !== tx) a.tag.firstChild.textContent = tx; } }
      yoTag.style.transform = `translate(${W2}px,${H2 * .55}px) translate(-50%,-100%)`;
    } };
}
