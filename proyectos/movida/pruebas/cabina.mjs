import fs from 'node:fs'; import { openBrowser, wait } from './navegador.mjs';
const D = 'D:/dev/taller/tmp/movida/revision/'; fs.mkdirSync(D, { recursive: true });
const b = await openBrowser({ width: 1280, height: 720 }), e = (x) => b.eval(`(()=>{const P=pe.P,J=pe.J;${x}})()`);
const pasos = (n) => e(`for(let i=0;i<${n};i++)pe.cuadro(1/30,false)`);
try {
  await b.cmd('Page.addScriptToEvaluateOnNewDocument', { source: 'window.prueba=1;localStorage.clear();window.__err=[];addEventListener("error",ev=>__err.push(ev.message+" @"+(ev.filename||"").split("/").pop()+":"+ev.lineno))' });
  await b.go('http://localhost:8168/'); for (let i = 0; i < 200 && !await b.eval('!!window.pe'); i++) await wait(250);
  await e(`P.nombre='Ana';pe.empezar()`); await wait(1500); await e(`pe.ir('calle',0,3,0)`); await wait(1200); await pasos(30);
  for (const tipo of [0, 2, 3]) {
    const r = await e(`const c=pe.coches.nuevo(0,0,Math.PI/2,0xc0392b,false,${tipo}); c.propio=true; J.x=c.x; J.z=c.z+2; pe.subir?pe.subir(c):null; return !!J.coche+' '+J.camCoche`);
    if (!r.startsWith('true')) { await e(`const c=pe.coches.L[pe.coches.L.length-1]; J.coche=c; c.ocupado=true; J.camCoche='dentro'`); }
    await pasos(10); await e(`J.coche.v=12`); await pasos(30); await wait(300); await b.shot(D + `60-cabina-${tipo}.png`); console.log(tipo, r);
    await e(`J.camCoche='capo'`); await pasos(5); await b.shot(D + `61-capo-${tipo}.png`); await e(`J.camCoche='fuera'`); await pasos(30); await b.shot(D + `62-fuera-${tipo}.png`);
    await e(`const c=J.coche; J.coche=null; c.ocupado=false; pe.coches.quitar&&pe.coches.quitar(c)`); await pasos(3);
  }
  console.log('errores', await b.eval('JSON.stringify(__err.slice(0,15))'));
} catch (er) { console.log('FALLO', er.message); }
process.exit(0);
