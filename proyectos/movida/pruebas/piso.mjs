import { openBrowser, wait } from './navegador.mjs';
const b = await openBrowser({ width: 1280, height: 720 }), e = (x) => b.eval(`(()=>{const P=pe.P,J=pe.J;${x}})()`);
await b.cmd('Page.addScriptToEvaluateOnNewDocument', { source: 'window.prueba=1;localStorage.clear()' });
await b.go('http://localhost:8168/'); for (let i = 0; i < 200 && !await b.eval('!!window.pe'); i++) await wait(250);
await e(`P.nombre='Ana';pe.empezar()`); await wait(1500); await e(`pe.ir('piso',0,302,0)`); await wait(1500); await e(`J.pitch=-.1;for(let i=0;i<30;i++)pe.cuadro(1/30,false)`); await wait(300);
await b.shot('D:/dev/taller/tmp/movida/revision/80-piso.png'); await e(`J.yaw=Math.PI;for(let i=0;i<5;i++)pe.cuadro(1/30,false)`); await b.shot('D:/dev/taller/tmp/movida/revision/81-piso.png'); process.exit(0);
