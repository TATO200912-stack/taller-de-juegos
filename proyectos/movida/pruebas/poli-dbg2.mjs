import { openBrowser, wait } from './navegador.mjs';
const b = await openBrowser({ width: 1280, height: 720 }), e = (x) => b.eval(`(()=>{const P=pe.P,J=pe.J,A=pe.armas,C=pe.crimen;${x}})()`);
await b.cmd('Page.addScriptToEvaluateOnNewDocument', { source: 'window.prueba=1;localStorage.clear()' }); await b.go(process.env.BASE); for (let i = 0; i < 240 && !await b.eval('!!window.pe').catch(() => false); i++) await wait(250);
await e(`P.nombre='Ana';P.historia={hechas:Object.fromEntries(pe.historia.MISIONES.map(m=>[m.id,1]))};pe.empezar();pe.ir('calle',-20,40,0)`); await wait(1000); await e(`C.subir(1,'prueba')`);
await e(`for(let k=0;k<1500&&!C.polis.some(c=>c.fuera&&Math.hypot(c.ax-J.x,c.az-J.z)<7);k++)pe.cuadro(1/30,false)`);
for (let i = 0; i < 300; i++) console.log(await e(`const c=C.polis.find(c=>c.fuera);const x0=J.x;if(c&&Math.hypot(c.ax-J.x,c.az-J.z)<7)J.x+=Math.sign(J.x-c.ax||1)*6.8/30;pe.cuadro(1/30,false);const p=C.polis[0];return (p?'car '+p.x.toFixed(1)+','+p.z.toFixed(1)+' ':'')+'J '+x0.toFixed(2)+'->'+J.x.toFixed(2)+' ag '+(c?c.ax.toFixed(2)+','+c.az.toFixed(2)+' d'+Math.hypot(c.ax-J.x,c.az-J.z).toFixed(2):'-')+' '+P.zona+' ★'+P.estrellas`));
b.close();
