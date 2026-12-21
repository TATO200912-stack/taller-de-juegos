import { openBrowser, wait } from './navegador.mjs';
const b = await openBrowser({ width: 1280, height: 720 }), e = (x) => b.eval(`(()=>{const P=pe.P,J=pe.J;${x}})()`);
await b.cmd('Page.addScriptToEvaluateOnNewDocument', { source: 'window.prueba=1;localStorage.clear()' }); await b.go('' + (process.env.BASE || 'http://localhost:8160/') + ''); for (let i = 0; i < 200 && !await b.eval('!!window.pe').catch(() => false); i++) await wait(250);
await e(`P.nombre='Ana';P.dinero=500;pe.empezar();pe.ir('calle',22,-5.4,Math.PI)`); await wait(900); await e(`pe.cuadro(.03,false)`);
await e(`pe.sitiosCerca().usar()`); await wait(900); await e(`J.x=500;J.z=299;J.yaw=0;pe.cuadro(.03,false)`); console.log(await e(`const s=pe.sitiosCerca();s.usar();return s.txt()+' | '+document.querySelector('#panel').className`));
await e(`document.querySelector('#panel .art').click()`); console.log('estilo', await e(`return P.estilo+' '+P.dinero`));
await b.shot('D:/dev/taller/tmp/movida/boutique.png'); console.log(b.logs.filter((l) => l.type === 'exception').map((l) => l.text.slice(0, 300))); b.close();
