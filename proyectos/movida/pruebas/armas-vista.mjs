import fs from 'node:fs'; import { openBrowser, wait } from './navegador.mjs';
const D = 'D:/dev/taller/tmp/movida/revision/'; fs.mkdirSync(D, { recursive: true });
const b = await openBrowser({ width: 1280, height: 720 }), e = (x) => b.eval(`(()=>{const P=pe.P,J=pe.J,A=pe.armas;${x}})()`);
const pasos = (n) => e(`for(let i=0;i<${n};i++)pe.cuadro(1/30,false)`);
try {
  await b.cmd('Page.addScriptToEvaluateOnNewDocument', { source: 'window.prueba=1;localStorage.clear();window.__err=[];addEventListener("error",ev=>__err.push(ev.message+" @"+(ev.filename||"").split("/").pop()+":"+ev.lineno))' });
  await b.go('http://localhost:8168/'); for (let i = 0; i < 200 && !await b.eval('!!window.pe'); i++) await wait(250);
  await e(`P.nombre='Ana';pe.empezar()`); await wait(1500); await pasos(30);
  await e(`pe.ir('calle',8,20,0)`); await wait(1000); await pasos(20); await e(`J.pitch=0;for(const a of ['bate','navaja','pistola','subfusil','escopeta','rifle'])A.dar(a,100)`);
  for (const a of ['punos', 'bate', 'navaja', 'pistola', 'subfusil', 'escopeta', 'rifle']) { await e(`A.cambiar('${a}')`); await pasos(15); await b.shot(D + `50-vista-${a}.png`); }
  await e(`A.cambiar('rifle');A.usar()`); await pasos(2); await b.shot(D + `51-tiro.png`);
  console.log('errores', await b.eval('JSON.stringify(__err.slice(0,15))'));
} catch (er) { console.log('FALLO', er.message); }
process.exit(0);
