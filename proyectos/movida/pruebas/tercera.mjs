import { openBrowser, wait } from './navegador.mjs';
const D = 'D:/dev/taller/tmp/movida/revision/';
const b = await openBrowser({ width: 1280, height: 720 }), e = (x) => b.eval(`(()=>{const P=pe.P,J=pe.J;${x}})()`);
await b.cmd('Page.addScriptToEvaluateOnNewDocument', { source: 'window.prueba=1;localStorage.clear();window.__err=[];addEventListener("error",ev=>__err.push(ev.message+" :"+ev.lineno))' });
await b.go('http://localhost:8168/'); for (let i = 0; i < 200 && !await b.eval('!!window.pe'); i++) await wait(250);
await e(`P.nombre='Ana';pe.empezar()`); await wait(1500);
const casos = [['calle', -60, -5.6, Math.PI, 'pared-espalda'], ['calle', -60, -5.6, 0, 'mirando-puerta'], ['calle', -40, -5.4, Math.PI / 2, 'paralelo-pared'], ['piso', 0, 302, 0, 'piso']];
for (const [z, x, zz, y, n] of casos) { await e(`pe.ir('${z}',${x},${zz},${y})`); await wait(1200); await e(`J.tercera=true;document.body.classList.add('tercera');J.yaw=${y};for(let i=0;i<40;i++)pe.cuadro(1/30,false)`); await wait(200); await b.shot(D + `50-tercera-${n}.png`); }
console.log(await b.eval('JSON.stringify(__err)')); process.exit(0);
