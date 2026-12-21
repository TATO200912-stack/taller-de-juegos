import fs from 'node:fs'; import { openBrowser, wait } from './navegador.mjs';
const D = 'D:/dev/taller/tmp/movida/revision/'; fs.mkdirSync(D, { recursive: true });
const b = await openBrowser({ width: 1280, height: 720 }), e = (x) => b.eval(`(()=>{const P=pe.P;${x}})()`);
const raton = async (tipo, x, y) => b.cmd('Input.dispatchMouseEvent', { type: tipo, x, y, button: 'left', buttons: tipo === 'mouseReleased' ? 0 : 1, clickCount: 1, pointerType: 'mouse' });
const lienzo = () => b.eval(`(()=>{const r=document.querySelector('#panel canvas').getBoundingClientRect();return [r.left,r.top,r.width/520,r.height/360]})()`);
try {
  await b.cmd('Page.addScriptToEvaluateOnNewDocument', { source: 'window.prueba=1;localStorage.clear();window.__err=[];addEventListener("error",ev=>__err.push(ev.message+" @"+(ev.filename||"").split("/").pop()+":"+ev.lineno))' });
  await b.go('http://localhost:8168/'); for (let i = 0; i < 200 && !await b.eval('!!window.pe'); i++) await wait(250);
  await e(`P.nombre='Ana';pe.empezar()`); await wait(1500);
  const mods = await b.eval(`(async()=>{const m=await import('./src/objetos.js'); const o=m.nuevoObjeto(0); o.roto=true; o.suc=.7; pe.P.inv.push(o); pe.P.tengo.herramientas=true; return m.nombre(o)})()`); console.log('objeto', mods);
  await b.eval(`(async()=>{const m=await import('./src/mercado.js'); m.taller()})()`); await wait(500); await b.shot(D + '70-taller.png');
  await b.eval(`document.querySelector('#panel .art').click()`); await wait(600); await b.shot(D + '71-reparar-1.png');
  let [L, T, sx, sy] = await lienzo(); const P2 = (x, y) => [L + x * sx, T + y * sy];
  for (const [tx, ty] of [[70, 60], [450, 60], [70, 300], [450, 300]]) { let [x, y] = P2(tx, ty); await raton('mousePressed', x, y); for (let k = 0; k < 60; k++) { const a = k * .5; [x, y] = P2(tx + Math.cos(a) * 20, ty + Math.sin(a) * 20); await raton('mouseMoved', x, y); } await raton('mouseReleased', x, y); }
  await wait(200); [L, T, sx, sy] = await lienzo(); { const [x, y] = P2(250, 170); await raton('mouseMoved', x, y); } await wait(200); await b.shot(D + '72-reparar-2.png');
  console.log('fase', await b.eval(`document.querySelector('#panel .fase').textContent`));
  console.log('errores', await b.eval('JSON.stringify(__err.slice(0,15))'));
} catch (er) { console.log('FALLO', er.message); }
process.exit(0);
