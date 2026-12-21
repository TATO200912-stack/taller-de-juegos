import { openBrowser, wait } from './navegador.mjs';
const b = await openBrowser({ width: 1280, height: 720 }), e = (x) => b.eval(`(()=>{const P=pe.P,J=pe.J,H=pe.historia;${x}})()`);
try {
  await b.cmd('Page.addScriptToEvaluateOnNewDocument', { source: 'window.prueba=1;localStorage.clear();window.__err=[];addEventListener("error",ev=>__err.push(ev.message))' }); await b.go('' + (process.env.BASE || 'http://localhost:8160/') + ''); for (let i = 0; i < 240 && !await b.eval('!!window.pe'); i++) await wait(250);
  await e(`P.nombre='Ana';pe.empezar()`); await wait(800);
  await e(`H.empezar(H.siguiente())`); for (let i = 0; i < 8; i++) { await e(`for(let i=0;i<30;i++)pe.cuadro(1/30,false)`); }
  console.log('tras grúa', await e(`return H.activa&&H.activa.k`));
  await e(`H.deAmigo('x','Luis',{ev:'paso',m:H.activa.m.id,k:2},null)`); for (let i = 0; i < 4; i++) await e(`for(let i=0;i<30;i++)pe.cuadro(1/30,false)`);
  console.log('pend/k', await e(`return H.activa.k+' '+H.activa.pend`));
  await e(`H.deAmigo('x','Luis',{ev:'fin',m:H.activa.m.id},null)`); console.log('hecha', await e(`return JSON.stringify(P.historia.hechas)+' '+!!H.activa`));
  console.log('errores', await b.eval('JSON.stringify(__err)'));
} catch (er) { console.log('FALLO', er.message); }
process.exit(0);
