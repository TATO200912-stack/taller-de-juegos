import fs from 'node:fs'; import { openBrowser, wait } from './navegador.mjs';
const D = 'D:/dev/taller/tmp/movida/fps/'; fs.rmSync(D, { recursive: true, force: true }); fs.mkdirSync(D, { recursive: true });
const b = await openBrowser({ width: 1280, height: 720 }), e = (x) => b.eval(`(()=>{const P=pe.P,J=pe.J,H=pe.historia,A=pe.armas,$=(q)=>document.querySelector(q);${x}})()`); let k = 0;
const foto = async (n) => { await wait(300); await b.shot(D + String(k++).padStart(2, '0') + '-' + n + '.png'); };
const pasos = (n, dt = 1 / 30) => e(`for(let i=0;i<${n};i++)pe.cuadro(${dt},false)`);
try {
  await b.cmd('Page.addScriptToEvaluateOnNewDocument', { source: 'window.prueba=1;localStorage.clear()' }); await b.go('' + (process.env.BASE || 'http://localhost:8160/') + ''); for (let i = 0; i < 240 && !await b.eval('!!window.pe').catch(() => false); i++) await wait(250);
  await wait(1500); await foto('menu'); await e(`document.querySelectorAll('#menu [data-k="peinado"]')[2].click();document.querySelectorAll('#menu [data-k="ropa"]')[4].click()`); await foto('menu-editado');
  await e(`P.nombre='Ana';P.dinero=50000;pe.empezar()`); await wait(900); await pasos(5);
  await e(`J.x=0;J.z=299.6;J.yaw=Math.PI`); await pasos(2); await e(`pe.sitiosCerca().usar()`); await pasos(30); await foto('grua-inicio'); await pasos(70); await foto('dialogo1'); await e(`document.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',bubbles:true}))`); await pasos(30); await foto('dialogo2');
  await e(`for(let i=0;i<10;i++)document.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',bubbles:true}))`); await pasos(5);
  await e(`A.dar('pistola',60);A.dar('rifle',90);A.dar('bate',0);pe.ir('calle',-30,20,-Math.PI/2)`); await wait(800); await e(`A.cambiar('pistola')`); await pasos(20); await foto('fps-pistola');
  await e(`A.cambiar('rifle')`); await pasos(5); await e(`A.usar()`); await pasos(1); await foto('fps-rifle-disparo');
  await e(`A.cambiar('bate')`); await pasos(5); await e(`A.usar()`); await pasos(4); await foto('fps-bate');
  await e(`A.abrirRuleta();A.elegir('rifle')`); await pasos(3); await foto('ruleta'); await e(`A.cerrarRuleta()`);
  await e(`const c=pe.coches.L.find(c=>!c.poli&&!c.ocupado&&Math.abs(c.z-40)<4);J.x=c.x;J.z=c.z+2.2`); await pasos(2); await b.eval(`document.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyF',bubbles:true}))`); await pasos(3);
  await b.eval(`document.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW',bubbles:true}))`); await pasos(60); await b.eval(`document.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyA',bubbles:true}))`); await pasos(10); await foto('coche-dentro'); await e(`J.coche.v=0`); await pasos(2); await b.eval(`document.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyA',bubbles:true}));document.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW',bubbles:true}))`);
  await e(`J.tercera=true`); await pasos(30); await foto('coche-fuera'); await e(`J.tercera=false`);
  await b.eval(`document.dispatchEvent(new KeyboardEvent('keydown',{code:'Tab',bubbles:true}))`); await pasos(2); await foto('movil'); await e(`document.querySelector('[data-t="mapa"]').click()`); await foto('movil-mapa'); await e(`document.querySelector('[data-t="inicio"]').click();document.querySelector('[data-t="contactos"]').click()`); await foto('movil-contactos');
} catch (x) { console.log('FALLO', x.message); }
for (const l of b.logs.filter((l) => l.type === 'exception' || l.type === 'error').slice(0, 10)) console.log(l.type, l.text.slice(0, 500));
b.close();
