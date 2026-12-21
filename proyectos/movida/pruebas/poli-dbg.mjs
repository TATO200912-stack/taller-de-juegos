import { openBrowser, wait } from './navegador.mjs';
const b = await openBrowser({ width: 1280, height: 720 }), e = (x) => b.eval(`(()=>{const P=pe.P,J=pe.J,A=pe.armas,C=pe.crimen;${x}})()`);
const pasos = (n, dt = 1 / 30) => e(`for(let i=0;i<${n};i++)pe.cuadro(${dt},false)`);
await b.cmd('Page.addScriptToEvaluateOnNewDocument', { source: 'window.prueba=1;localStorage.clear()' }); await b.go(process.env.BASE); for (let i = 0; i < 240 && !await b.eval('!!window.pe').catch(() => false); i++) await wait(250);
await e(`P.nombre='Ana';P.historia={hechas:Object.fromEntries(pe.historia.MISIONES.map(m=>[m.id,1]))};pe.empezar();pe.ir('calle',-20,40,0)`); await wait(1000); await e(`C.subir(1,'prueba')`);
for (let i = 0; i < 20; i++) { await pasos(30); console.log(await e(`return C.polis.map(c=>c.x.toFixed(1)+','+c.z.toFixed(1)+' v'+c.v.toFixed(1)+' r'+c.r.toFixed(2)+' f'+(c.fuera?1:0)+' at'+(c.atascado||0).toFixed(1)+' lejos'+(c.lejos||0).toFixed(1)).join(' | ')+' J '+J.x.toFixed(1)+','+J.z.toFixed(1)+' zona '+P.zona`)); }
for (const l of b.logs.filter((l) => l.type === 'exception' || l.type === 'error').slice(0, 10)) console.log(l.type, l.text.slice(0, 500));
b.close();
