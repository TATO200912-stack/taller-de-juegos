// Dos jugadores en la web subida: se ven, nombre encima, saludo y ronda.  node pruebas/dos.mjs
import { openBrowser, wait } from './navegador.mjs';
const U = process.env.SALAS_URL, sala = 'T' + Math.random().toString(36).slice(2, 5).toUpperCase();
const A = await openBrowser({ width: 1280, height: 720 }), B = await openBrowser({ width: 1280, height: 720 });
for (const [b, n] of [[A, 'Ana'], [B, 'Leo']]) { await b.cmd('Page.addScriptToEvaluateOnNewDocument', { source: 'window.prueba=1;localStorage.clear()' }); await b.go(U + '?sala=' + sala); for (let i = 0; i < 200 && !await b.eval('!!window.pe').catch(() => false); i++) await wait(250); await b.eval(`pe.P.nombre='${n}';pe.empezar();pe.ir('calle',${n === 'Ana' ? -40 : -36},-3,${n === 'Ana' ? -Math.PI / 2 : Math.PI / 2})`); }
await wait(3000);
console.log('Ana ve:', await A.eval('pe.P&&[...document.querySelectorAll(".amigo:not(.yo) b")].map(x=>x.textContent).join(",")'));
await B.eval(`document.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyZ'}))`); await wait(700);
await A.shot('D:/dev/taller/tmp/movida/dos.png');
for (const b of [A, B]) for (const l of b.logs.filter((l) => l.type === 'exception' || l.type === 'error').slice(0, 3)) console.log(l.type, l.text.slice(0, 300));
A.close(); B.close();
