// Prueba GTA: robar coche, conducir, estrellas, policía, El Turco, trapicheo y detención.
import fs from 'node:fs'; import { openBrowser, wait } from './navegador.mjs';
const D = 'D:/dev/taller/tmp/movida/gta/'; fs.rmSync(D, { recursive: true, force: true }); fs.mkdirSync(D, { recursive: true });
const b = await openBrowser({ width: 1280, height: 720 }), e = (x) => b.eval(`(()=>{const P=pe.P,J=pe.J,$=(q)=>document.querySelector(q);${x}})()`); let k = 0;
const foto = async (n) => { await wait(250); await b.shot(D + String(k++).padStart(2, '0') + '-' + n + '.png'); };
const tecla = (c, t = 'keydown') => e(`document.dispatchEvent(new KeyboardEvent('${t}',{code:'${c}',bubbles:true}))`);
const pasos = (n, dt = 1 / 30) => e(`for(let i=0;i<${n};i++)pe.cuadro(${dt},false)`);
try {
  await b.cmd('Page.addScriptToEvaluateOnNewDocument', { source: 'window.prueba=1;localStorage.clear()' }); await b.go(process.env.U || '' + (process.env.BASE || 'http://localhost:8160/') + ''); for (let i = 0; i < 200 && !await b.eval('!!window.pe').catch(() => false); i++) await wait(250);
  await e(`P.nombre='Ana';pe.empezar();pe.ir('calle',-70,5.2,Math.PI)`); await wait(800); await pasos(10);
  await tecla('KeyF'); await pasos(2); console.log('en coche:', await e(`return !!J.coche`), await e(`return P.estrellas`));
  await tecla('KeyW'); await pasos(60); await foto('conduciendo'); await tecla('KeyA'); await pasos(30); await tecla('KeyA', 'keyup'); await pasos(30); await tecla('KeyW', 'keyup');
  console.log('pos coche', await e(`return [J.x.toFixed(1),J.z.toFixed(1)].join(',')`));
  await e(`P.estrellas=3`); await pasos(400); await foto('policia'); console.log('polis', await e(`return pe.crimen.polis.length+' '+pe.crimen.polis.map(c=>Math.hypot(c.x-J.x,c.z-J.z).toFixed(0)).join(',')`));
  await pasos(600); console.log('tras esperar: estrellas', await e(`return P.estrellas+' zona '+P.zona+' coche '+!!J.coche`)); await foto('detenido');
  await wait(4000); await tecla('KeyF'); await e(`pe.ir('calle',94,-4,Math.PI*1.75)`); await wait(800); await pasos(5); console.log('cerca', await e(`const s=pe.sitiosCerca();return s&&s.txt()`)); await e(`P.dinero=5000;pe.sitiosCerca().usar()`); await foto('turco');
  await e(`$('#panel .art[data-k="0"]').click();$('#panel .art[data-k="2"]').click();$('#panel .x').click()`); console.log('merca', await e(`return P.merca+' inv '+P.inv.length`));
  await e(`P.hora=22*60+30`); await pasos(40 * 30); console.log('cliente', await e(`const c=pe.crimen.cliente;return c&&c.n`)); await foto('cliente');
  await e(`const c=pe.crimen.cliente;if(c){J.x=c.x+.9;J.z=c.z;J.yaw=Math.PI/2}`); await pasos(3); console.log('cerca', await e(`const s=pe.sitiosCerca();return s&&s.txt()`)); await e(`pe.sitiosCerca()?.usar()`); console.log('tras vender', await e(`return Math.round(P.dinero)+' merca '+P.merca`));
  await e(`pe.crimen.subir(0,'');P.estrellas=0;J.x=-6;J.z=5.4;J.yaw=Math.PI`); await pasos(3); console.log('cerca', await e(`const s=pe.sitiosCerca();return s&&s.txt()`));
} catch (x) { console.log('FALLO', x.message); }
for (const l of b.logs.filter((l) => l.type === 'exception' || l.type === 'error').slice(0, 10)) console.log(l.type, l.text.slice(0, 500));
b.close();
