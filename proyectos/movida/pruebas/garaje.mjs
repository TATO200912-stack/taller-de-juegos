import { openBrowser, wait } from './navegador.mjs';
const b = await openBrowser({ width: 1280, height: 720 }), e = (x) => b.eval(`(()=>{const P=pe.P,J=pe.J;${x}})()`);
await b.cmd('Page.addScriptToEvaluateOnNewDocument', { source: 'window.prueba=1;localStorage.clear();window.__err=[];addEventListener("error",ev=>__err.push(ev.message))' });
await b.go('http://localhost:8168/'); for (let i = 0; i < 200 && !await b.eval('!!window.pe'); i++) await wait(250);
await e(`P.nombre='Ana';pe.empezar()`); await wait(1500); await e(`pe.ir('calle',-66,0,0)`); await wait(1500); await e(`for(let i=0;i<20;i++)pe.cuadro(1/30,false)`); await wait(300);
await b.shot('D:/dev/taller/tmp/movida/revision/31-garaje.png'); console.log(await b.eval('JSON.stringify(__err)')); process.exit(0);
