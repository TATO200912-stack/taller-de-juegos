import { openBrowser, wait } from './navegador.mjs';
const b = await openBrowser({ width: 1280, height: 720 }), e = (x) => b.eval(`(()=>{const P=pe.P,J=pe.J;${x}})()`);
try {
  await b.cmd('Page.addScriptToEvaluateOnNewDocument', { source: 'window.prueba=1;localStorage.clear();window.__err=[];addEventListener("error",ev=>__err.push(ev.message))' }); await b.go('' + (process.env.BASE || 'http://localhost:8160/') + ''); for (let i = 0; i < 240 && !await b.eval('!!window.pe'); i++) await wait(250);
  await e(`P.nombre='Ana';P.historia={hechas:Object.fromEntries(pe.historia.MISIONES.map(m=>[m.id,1]))};pe.empezar()`); await wait(1500);
  for (const [n, x, z, y] of [['playa', 112, 0, -1.57], ['puerto', 0, -94, 0.4], ['mansion', -18.5, 90, 3.14], ['colonia', -130, -42, 0]]) { await e(`pe.ir('calle',${x},${z},${y});J.tercera=true;J.pitch=-.1`); for (let i = 0; i < 6; i++) await e(`for(let i=0;i<10;i++)pe.cuadro(1/30,false)`); await wait(800); await b.shot(`D:/dev/taller/tmp/movida/m_${n}.png`); }
  console.log('errores', await b.eval('JSON.stringify(__err)'));
} catch (er) { console.log('FALLO', er.message); }
process.exit(0);
