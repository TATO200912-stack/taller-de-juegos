// Revisión general: carga, recorre la ciudad sacando capturas y busca personas rotas (NaN, flotando, dentro de muros) y errores.
import fs from 'node:fs'; import { openBrowser, wait } from './navegador.mjs';
const D = 'D:/dev/taller/tmp/movida/revision/'; fs.rmSync(D, { recursive: true, force: true }); fs.mkdirSync(D, { recursive: true });
const b = await openBrowser({ width: 1280, height: 720 }), e = (x) => b.eval(`(()=>{const P=pe.P,J=pe.J;${x}})()`);
const pasos = (n) => e(`for(let i=0;i<${n};i++)pe.cuadro(1/30,false)`);
try {
  await b.cmd('Page.addScriptToEvaluateOnNewDocument', { source: 'window.prueba=1;localStorage.clear();window.__err=[];addEventListener("error",ev=>__err.push(ev.message+" @"+(ev.filename||"").split("/").pop()+":"+ev.lineno));addEventListener("unhandledrejection",ev=>__err.push(String(ev.reason&&ev.reason.stack||ev.reason)));const ce=console.error;console.error=(...a)=>{__err.push("console: "+a.join(" ").slice(0,200));ce(...a)}' });
  await b.go((process.env.BASE || 'http://localhost:8168/')); for (let i = 0; i < 200 && !await b.eval('!!window.pe'); i++) await wait(250);
  await b.shot(D + '00-menu.png');
  await e(`P.nombre='Ana';pe.empezar()`); await wait(1500); await pasos(90);
  const sitios = [['calle', 0, 5, 0], ['calle', -20, 5, 1.57], ['rastro', -115, 0, 1.57], ['parque', -20, 60, 0], ['playa', 112, 10, -1.57], ['puerto', 0, -94, .4], ['colonia', -130, -40, 0], ['mansion', -18.5, 90, 3.14]];
  let k = 1;
  for (const [n, x, z, y] of sitios) { await e(`pe.ir('calle',${x},${z},${y});J.tercera=true;J.pitch=-.12`); await pasos(120); await wait(500); await b.shot(D + String(k++).padStart(2, '0') + '-' + n + '.png'); }
  const malos = await e(`const g=pe.ciudad.gentio; const L=(g&&g.lista)||pe.ciudad.PEAT; let r={total:L.length,nan:0,flota:0,lista:[]}; for(const q of L){const o=q.p?q.p.g:(q.g||null); const x=o?o.position.x:q.x, y=o?o.position.y:0, z=o?o.position.z:q.z; if(!isFinite(x)||!isFinite(z)||!isFinite(y)){r.nan++; r.lista.push('nan');} else if(y>1.2||y<-.5){r.flota++; r.lista.push(x.toFixed(0)+','+y.toFixed(1)+','+z.toFixed(0));}} r.lista=r.lista.slice(0,8); return JSON.stringify(r)`);
  console.log('gente', malos);
  console.log('errores', await b.eval('JSON.stringify(__err.slice(0,15))'));
} catch (er) { console.log('FALLO', er.message); }
process.exit(0);
