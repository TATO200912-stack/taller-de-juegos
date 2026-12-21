// Minimapa redondo como en los juegos de mundo abierto: calles, edificios, barrios, sitios con su icono, objetivo, policía y amigos.
import { CALLES, LUGARES, MARCAS, DIBUJOS } from './mapa.js';
import { MUROS } from './ciudad.js';
import { rutaActual } from './movil.js';
const ESC = 2.2, W = 220, MX = -180, MZ = -140, MW = 340, MH = 300; // píxeles por metro del mapa de fondo
/** Letras que pone juego.js con ponIcono, y el dibujo que les toca. */
const LETRA = { R: 'rastro', C: 'casa', N: 'nota', $: 'diamante', B: 'percha', 24: 'cesta', T: 'pistola', A: 'coche', L: 'nave', G: 'surtidor', E: 'euro' };
const BARRIOS = [['LA PLAYA', 134, -40], ['EL PUERTO', -60, -108], ['LAS COLINAS', 60, 140], ['LA COLONIA', -134, 62]];
const trazos = {};
const trazo = (k) => (trazos[k] ||= DIBUJOS[k] ? new Path2D(DIBUJOS[k]) : null);

export function crearMinimapa() {
  const cv = document.createElement('canvas'); cv.id = 'minimapa'; cv.width = cv.height = W; cv.className = 'hud'; document.body.append(cv); const g = cv.getContext('2d');
  // fondo: se dibuja una vez
  const F = document.createElement('canvas'); F.width = MW * ESC; F.height = MH * ESC; const f = F.getContext('2d');
  const R = (x0, x1, z0, z1, c) => { f.fillStyle = c; f.fillRect((x0 - MX) * ESC, (z0 - MZ) * ESC, (x1 - x0) * ESC, (z1 - z0) * ESC); };
  // mar con algo de oleaje
  R(MX, MX + MW, MZ, MZ + MH, '#1a4a72'); f.strokeStyle = 'rgba(255,255,255,.06)'; f.lineWidth = 2; for (let i = 0; i < 260; i++) { const x = Math.random() * F.width, y = Math.random() * F.height; f.beginPath(); f.moveTo(x, y); f.quadraticCurveTo(x + 6, y - 3, x + 12, y); f.stroke(); }
  R(-176, 152, -92, 162, '#3a6a32'); R(-176, 152, 162, 170, '#2e5a2a'); R(116, 152, -127, 150, '#d8c490'); R(149, 152, -127, 150, '#f0e4c0'); R(-176, 112, -127, -92, '#6a6a72'); R(-164, 110, -92, 92, '#3a3c48');
  R(-150, -110, -63, -47, '#2a6a4a'); R(-134, -100, -22, 22, '#7a6e5a'); R(110, 116, -88, 92, '#8c8a86');
  for (const c of CALLES) R(c.x0 - 2, c.x1 + 2, c.z0 - 2, c.z1 + 2, '#9a9caa');
  R(-37, 0, 46, 84, '#3a7a3a'); R(16, 44, 47, 65, '#5a8ac8'); R(16, 62, -78, -48, '#7a7a84'); R(-28, -9, -67, -57, '#c84a3a');
  // edificios y muros (lo que tiene volumen), con una sombrita
  const vale = ([x0, x1, z0, z1]) => z0 < 175 && z1 > MZ && x0 < MX + MW && (x1 - x0) * (z1 - z0) >= 3;
  f.fillStyle = 'rgba(10,12,20,.5)'; for (const m of MUROS) if (vale(m)) f.fillRect((m[0] - MX) * ESC + 1.5, (m[2] - MZ) * ESC + 1.5, (m[1] - m[0]) * ESC, (m[3] - m[2]) * ESC);
  f.fillStyle = '#5c5e6c'; for (const m of MUROS) if (vale(m)) f.fillRect((m[0] - MX) * ESC, (m[2] - MZ) * ESC, (m[1] - m[0]) * ESC, (m[3] - m[2]) * ESC);
  // sitios con forma reconocible
  R(-33.5, -3.5, 110, 126, '#e8e0d0'); R(-28.5, -8.5, 127, 133, '#3ab0e8'); R(-27.5, -9.5, 154.2, 161.4, '#a8784a');
  R(68, 94, -113.5, -98.4, '#5a8ab8'); R(120, 136, 6.5, 24.5, '#b08a5a'); R(-154, -138, 48, 60, '#c86a3a'); R(53, 66, -117, -111, '#c88a3a');
  // líneas de las calles
  f.strokeStyle = 'rgba(255,255,255,.3)'; f.lineWidth = 1.2; f.setLineDash([6, 6]); for (const c of CALLES) { const h = c.x1 - c.x0 > c.z1 - c.z0; f.beginPath(); if (h) { const y = ((c.z0 + c.z1) / 2 - MZ) * ESC; f.moveTo((c.x0 - MX) * ESC, y); f.lineTo((c.x1 - MX) * ESC, y); } else { const x = ((c.x0 + c.x1) / 2 - MX) * ESC; f.moveTo(x, (c.z0 - MZ) * ESC); f.lineTo(x, (c.z1 - MZ) * ESC); } f.stroke(); } f.setLineDash([]);
  const ICONOS = []; let yawAct = 0;
  /** Un sitio: círculo de su color con su dibujo de línea (o la letra si no hay dibujo), siempre derecho. */
  const icono = (x, z, color, k, letra, r = 9) => {
    g.save(); g.translate((x - MX) * ESC, (z - MZ) * ESC); g.rotate(-yawAct); g.beginPath(); g.arc(0, 0, r, 0, 7); g.fillStyle = color; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(10,8,18,.9)'; g.stroke();
    const p = k && trazo(k); if (p) { const s = (r * 1.3) / 24; g.translate(-12 * s, -12 * s); g.scale(s, s); g.strokeStyle = '#fff'; g.lineWidth = 2.4; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(p); }
    else { g.fillStyle = '#fff'; g.font = '700 10px Fredoka'; g.textAlign = 'center'; g.fillText(letra || '', 0, 3.5); } g.restore(); };
  return { F, ICONOS, MX, MZ, ESC,
    ponIcono(x, z, color, letra) { ICONOS.push({ x, z, color, letra, k: LETRA[letra] }); },
    pintar(J, zona, cosas) {
      g.clearRect(0, 0, W, W); g.save(); g.beginPath(); g.arc(W / 2, W / 2, W / 2 - 3, 0, 7); g.clip();
      if (zona !== 'calle') { const gr = g.createRadialGradient(W / 2, W / 2, 10, W / 2, W / 2, W / 2); gr.addColorStop(0, '#22202c'); gr.addColorStop(1, '#0e0c14'); g.fillStyle = gr; g.fillRect(0, 0, W, W); g.fillStyle = '#9a96a8'; g.font = '700 16px Fredoka'; g.textAlign = 'center'; g.fillText('INTERIOR', W / 2, W / 2 + 6); g.restore(); g.beginPath(); g.arc(W / 2, W / 2, W / 2 - 3, 0, 7); g.lineWidth = 4; g.strokeStyle = 'rgba(255,255,255,.7)'; g.stroke(); return; }
      const yaw = J.coche ? J.coche.r + Math.PI : J.yaw; yawAct = yaw;
      g.translate(W / 2, W / 2); g.rotate(yaw); g.translate(-(J.x - MX) * ESC, -(J.z - MZ) * ESC);
      g.drawImage(F, 0, 0);
      // la ruta del GPS del móvil (petición de mv-movil)
      const ru = rutaActual(); if (ru) { g.beginPath(); ru.forEach((p, i) => { const x = (p.x - MX) * ESC, y = (p.z - MZ) * ESC; if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.lineJoin = 'round'; g.lineCap = 'round'; g.lineWidth = 9; g.strokeStyle = 'rgba(10,20,40,.6)'; g.stroke(); g.lineWidth = 6; g.strokeStyle = '#3aa8ff'; g.stroke(); }
      // nombres de los barrios
      g.font = '700 11px Fredoka'; g.textAlign = 'center'; for (const [n, x, z] of BARRIOS) { if (Math.hypot(x - J.x, z - J.z) > 70) continue; g.save(); g.translate((x - MX) * ESC, (z - MZ) * ESC); g.rotate(-yaw); g.lineWidth = 3; g.strokeStyle = 'rgba(10,8,18,.75)'; g.strokeText(n, 0, 0); g.fillStyle = 'rgba(255,255,255,.85)'; g.fillText(n, 0, 0); g.restore(); }
      const pt = (x, z, r, c, borde) => { g.beginPath(); g.arc((x - MX) * ESC, (z - MZ) * ESC, r, 0, 7); g.fillStyle = c; g.fill(); if (borde) { g.lineWidth = 2; g.strokeStyle = borde; g.stroke(); } };
      for (const i of ICONOS) if (Math.hypot(i.x - J.x, i.z - J.z) < 70) icono(i.x, i.z, i.color, i.k, i.letra);
      for (const m of MARCAS) if (Math.hypot(m.x - J.x, m.z - J.z) < 70) icono(m.x, m.z, m.c, m.k, '');
      for (const a of cosas.amigos) pt(a.x, a.z, 5, '#3ad8ff', '#fff');
      for (const c of cosas.polis) pt(c.x, c.z, 5, performance.now() % 400 < 200 ? '#ff2a2a' : '#2a5aff', '#fff');
      g.restore(); g.save(); g.beginPath(); g.arc(W / 2, W / 2, W / 2 - 3, 0, 7); g.clip();
      // objetivo: el rombo amarillo; si está lejos, pegado al borde
      const d = cosas.destino;
      if (d) { const dx = (d.x - J.x) * ESC, dz = (d.z - J.z) * ESC, c = Math.cos(yaw), s = Math.sin(yaw); let sx = dx * c - dz * s, sy = dx * s + dz * c; const len = Math.hypot(sx, sy), max = W / 2 - 14, fuera = len > max; if (fuera) { sx *= max / len; sy *= max / len; }
        g.save(); g.translate(W / 2 + sx, W / 2 + sy); g.beginPath(); g.moveTo(0, -8); g.lineTo(8, 0); g.lineTo(0, 8); g.lineTo(-8, 0); g.closePath(); g.fillStyle = '#ffd23a'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#1a1408'; g.stroke(); g.restore(); }
      g.restore();
      // tú, siempre en el centro mirando hacia arriba
      g.save(); g.translate(W / 2, W / 2); g.beginPath(); g.moveTo(0, -9); g.lineTo(7, 7); g.lineTo(0, 3); g.lineTo(-7, 7); g.closePath(); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = '#000'; g.lineWidth = 1.5; g.stroke(); g.restore();
      g.beginPath(); g.arc(W / 2, W / 2, W / 2 - 3, 0, 7); g.lineWidth = 4; g.strokeStyle = 'rgba(255,255,255,.7)'; g.stroke();
      // el norte (hacia las colinas, +z) en el borde
      const nx = W / 2 - Math.sin(yaw) * (W / 2 - 13), ny = W / 2 + Math.cos(yaw) * (W / 2 - 13); g.beginPath(); g.arc(nx, ny, 9, 0, 7); g.fillStyle = 'rgba(14,10,24,.9)'; g.fill(); g.fillStyle = '#ff5a5a'; g.font = '700 11px Fredoka'; g.textAlign = 'center'; g.fillText('N', nx, ny + 4);
    } };
}
export { LUGARES };
