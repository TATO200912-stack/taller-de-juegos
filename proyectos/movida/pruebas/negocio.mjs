// Concesionario, conducir el coche propio, nave y camellos.
import fs from 'node:fs'; import { openBrowser, wait } from './navegador.mjs';
const D = 'D:/dev/taller/tmp/movida/neg/'; fs.rmSync(D, { recursive: true, force: true }); fs.mkdirSync(D, { recursive: true });
const b = await openBrowser({ width: 1280, height: 720 }), e = (x) => b.eval(`(()=>{const P=pe.P,J=pe.J,$=(q)=>document.querySelector(q);${x}})()`); let k = 0;
const foto = async (n) => { await wait(250); await b.shot(D + String(k++).padStart(2, '0') + '-' + n + '.png'); };
const tecla = (c, t = 'keydown') => e(`document.dispatchEvent(new KeyboardEvent('${t}',{code:'${c}',bubbles:true}))`);
const pasos = (n, dt = 1 / 30) => e(`for(let i=0;i<${n};i++)pe.cuadro(${dt},false)`);
try {
  await b.cmd('Page.addScriptToEvaluateOnNewDocument', { source: 'window.prueba=1;localStorage.clear()' }); await b.go('' + (process.env.BASE || 'http://localhost:8160/') + ''); for (let i = 0; i < 200 && !await b.eval('!!window.pe').catch(() => false); i++) await wait(250);
  await e(`P.nombre='Ana';P.dinero=100000;pe.empezar();pe.ir('calle',30,46.5,Math.PI)`); await wait(800); await pasos(20); await foto('fuera-conce');
  console.log('cerca', await e(`const s=pe.sitiosCerca();return s&&s.txt()`)); await e(`pe.sitiosCerca().usar()`); await foto('conce');
  await e(`$('#panel [data-col="4"]').click();$('#panel .art[data-k="3"]').click()`); await pasos(10); console.log('garaje', await e(`return JSON.stringify(P.garaje)`));
  await e(`const c=pe.coches.L.find(c=>c.propio);J.x=c.x;J.z=c.z+2`); await pasos(2); await tecla('KeyF'); await pasos(2); console.log('coche propio', await e(`return J.coche&&J.coche.propio+' max '+J.coche.max+' estrellas '+P.estrellas`));
  await tecla('KeyW'); await pasos(45); await foto('superdeportivo'); await tecla('KeyD'); await pasos(25); await tecla('KeyD', 'keyup'); await pasos(40); await tecla('KeyW', 'keyup'); await foto('girando');
  console.log('pos', await e(`return J.x.toFixed(0)+','+J.z.toFixed(0)+' v '+J.coche.v.toFixed(1)`));
  await tecla('KeyF'); await pasos(30); await foto('bajado');
  await e(`pe.ir('calle',25,-52.5,0)`); await wait(800); await pasos(5); console.log('cerca', await e(`const s=pe.sitiosCerca();return s&&s.txt()`)); await e(`pe.sitiosCerca().usar()`); await e(`$('[data-a="alquilar"]').click()`); await foto('nave');
  await e(`$('[data-plantar="0"]').click();$('[data-plantar="1"]').click()`); await e(`$('[data-m="0"]').click()`); await e(`$('#panel .x').click()`);
  await pasos(130, 1); await e(`pe.ir('calle',25,-52.5,0)`); await wait(800); await e(`pe.sitiosCerca().usar()`); await foto('nave-crecida'); await e(`$('[data-m="0"]')?.click();$('[data-m="1"]')?.click()`); await e(`$('[data-a="empaquetar"]').click()`); console.log('merca', await e(`return P.merca+' mult '+P.mercaMult.toFixed(2)`)); await e(`$('#panel .x').click()`);
  await e(`J.x=29;J.z=-52.5;J.yaw=0`); await pasos(2); console.log('cerca', await e(`const s=pe.sitiosCerca();return s&&s.txt()`)); await e(`pe.sitiosCerca().usar()`); await e(`$('[data-a="contratar"]').click()`); await e(`$('[data-dar="0"]').click()`); await foto('camellos'); await e(`$('#panel .x').click()`);
  const d0 = await e(`return P.dinero`); await pasos(120, 1); console.log('camello gana', Math.round(await e(`return P.dinero`) - d0));
  await e(`P.estrellas=2;pe.ir('calle',-18.5,-54,0)`); await wait(800); await e(`const c=pe.coches.L.find(c=>c.propio);c.x=-18.5;c.z=-60;c.r=0;J.x=-16.8;J.z=-61`); await pasos(2); await tecla('KeyF'); await pasos(2); console.log('cerca coche', await e(`const s=pe.sitiosCerca();return s&&s.txt()`)); await e(`pe.sitiosCerca()?.usar()`); await foto('pintura'); await e(`$('[data-col="2"]')?.click()`); console.log('estrellas tras pintar', await e(`return P.estrellas`));
} catch (x) { console.log('FALLO', x.message); }
for (const l of b.logs.filter((l) => l.type === 'exception' || l.type === 'error').slice(0, 10)) console.log(l.type, l.text.slice(0, 500));
b.close();
