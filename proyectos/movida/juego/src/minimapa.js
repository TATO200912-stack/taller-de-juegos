// Minimapa redondo como en los juegos de mundo abierto: calles, sitios importantes, objetivo, policía y amigos.
import { CALLES, LUGARES } from './mapa.js';
const ESC = 2.2, W = 220, MX = -180, MZ = -140, MW = 340, MH = 300; // píxeles por metro del mapa de fondo
export function crearMinimapa() {
  const cv = document.createElement('canvas'); cv.id = 'minimapa'; cv.width = cv.height = W; cv.className = 'hud'; document.body.append(cv); const g = cv.getContext('2d');
  // fondo: se dibuja una vez
  const F = document.createElement('canvas'); F.width = MW * ESC; F.height = MH * ESC; const f = F.getContext('2d');
  const R = (x0, x1, z0, z1, c) => { f.fillStyle = c; f.fillRect((x0 - MX) * ESC, (z0 - MZ) * ESC, (x1 - x0) * ESC, (z1 - z0) * ESC); };
  R(MX, MX + MW, MZ, MZ + MH, '#1a4a72'); R(-176, 116, -92, 160, '#3a6a32'); R(116, 152, -127, 150, '#d8c490'); R(-176, 112, -127, -92, '#6a6a72'); R(-164, 110, -92, 92, '#3a3c48');
  R(-150, -110, -63, -47, '#2a6a4a'); R(-33.5, -3.5, 110, 126, '#e8e0d0'); R(-150, -10, -121, -97, '#a8503a'); R(18, 52, -110, -96, '#8a9098'); R(123, 133, 16.5, 23.5, '#c89a5a');
  R(-134, -100, -22, 22, '#6a6050');
  for (const c of CALLES) R(c.x0 - 2, c.x1 + 2, c.z0 - 2, c.z1 + 2, '#9a9caa');
  R(-37, 0, 46, 84, '#3a7a3a'); R(16, 44, 47, 65, '#5a8ac8'); R(16, 62, -78, -48, '#7a7a84'); R(-28, -9, -67, -57, '#c84a3a');
  const ICONOS = [];
  return { F, ICONOS, MX, MZ, ESC,
    ponIcono(x, z, color, letra) { ICONOS.push({ x, z, color, letra }); },
    pintar(J, zona, cosas) {
      g.clearRect(0, 0, W, W); g.save(); g.beginPath(); g.arc(W / 2, W / 2, W / 2 - 3, 0, 7); g.clip();
      if (zona !== 'calle') { g.fillStyle = '#111'; g.fillRect(0, 0, W, W); g.fillStyle = '#888'; g.font = '700 16px Fredoka'; g.textAlign = 'center'; g.fillText('INTERIOR', W / 2, W / 2 + 6); g.restore(); return; }
      const yaw = J.coche ? J.coche.r + Math.PI : J.yaw;
      g.translate(W / 2, W / 2); g.rotate(yaw); g.translate(-(J.x - MX) * ESC, -(J.z - MZ) * ESC);
      g.drawImage(F, 0, 0);
      const pt = (x, z, r, c, borde) => { g.beginPath(); g.arc((x - MX) * ESC, (z - MZ) * ESC, r, 0, 7); g.fillStyle = c; g.fill(); if (borde) { g.lineWidth = 2; g.strokeStyle = borde; g.stroke(); } };
      for (const i of ICONOS) { pt(i.x, i.z, 7, i.color, '#000'); g.save(); g.translate((i.x - MX) * ESC, (i.z - MZ) * ESC); g.rotate(-yaw); g.fillStyle = '#fff'; g.font = '700 10px Fredoka'; g.textAlign = 'center'; g.fillText(i.letra, 0, 3.5); g.restore(); }
      for (const a of cosas.amigos) pt(a.x, a.z, 5, '#3ad8ff', '#fff');
      for (const c of cosas.polis) pt(c.x, c.z, 5, performance.now() % 400 < 200 ? '#ff2a2a' : '#2a5aff', '#fff');
      if (cosas.destino) pt(cosas.destino.x, cosas.destino.z, 7, '#ffd23a', '#000');
      g.restore();
      // tú, siempre en el centro mirando hacia arriba
      g.save(); g.translate(W / 2, W / 2); g.beginPath(); g.moveTo(0, -9); g.lineTo(7, 7); g.lineTo(0, 3); g.lineTo(-7, 7); g.closePath(); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = '#000'; g.lineWidth = 1.5; g.stroke(); g.restore();
      g.beginPath(); g.arc(W / 2, W / 2, W / 2 - 3, 0, 7); g.lineWidth = 4; g.strokeStyle = 'rgba(255,255,255,.7)'; g.stroke();
    } };
}
export { LUGARES };
