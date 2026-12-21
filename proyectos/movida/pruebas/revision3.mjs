import fs from 'node:fs'; import { openBrowser, wait } from './navegador.mjs';
const D = 'D:/dev/taller/tmp/movida/revision/'; fs.mkdirSync(D, { recursive: true });
const b = await openBrowser({ width: 1280, height: 720 }), e = (x) => b.eval(`(()=>{const P=pe.P,J=pe.J;${x}})()`);
const pasos = (n) => e(`for(let i=0;i<${n};i++)pe.cuadro(1/30,false)`);
try {
  await b.cmd('Page.addScriptToEvaluateOnNewDocument', { source: 'window.prueba=1;localStorage.clear();window.__err=[];addEventListener("error",ev=>__err.push(ev.message))' });
  await b.go((process.env.BASE || 'http://localhost:8168/')); for (let i = 0; i < 200 && !await b.eval('!!window.pe'); i++) await wait(250);
  await e(`P.nombre='Ana';pe.empezar()`); await wait(1500); await pasos(60);
  for (let k = 0; k < 6; k++) {
    const r = await e(`const L=pe.ciudad.PEAT.filter(q=>q.p&&q.p.g.visible!==false); const q=L[(${k}*17)%L.length]; const o=q.p.g.position; J.tercera=false; const a=Math.random()*6.28; pe.ir('calle',o.x+Math.sin(a)*3.2,o.z+Math.cos(a)*3.2, a); J.pitch=-.15; return o.x.toFixed(1)+','+o.y.toFixed(2)+','+o.z.toFixed(1)+' estado '+(q.estado||q.modo||'')`);
    await pasos(3); await wait(300); await b.shot(D + `2${k}-persona.png`); console.log(k, r);
  }
  console.log('errores', await b.eval('JSON.stringify(__err.slice(0,15))'));
} catch (er) { console.log('FALLO', er.message); }
process.exit(0);
