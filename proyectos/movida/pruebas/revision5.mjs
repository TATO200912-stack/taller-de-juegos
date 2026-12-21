import fs from 'node:fs'; import { openBrowser, wait } from './navegador.mjs';
const D = 'D:/dev/taller/tmp/movida/revision/'; fs.mkdirSync(D, { recursive: true });
const b = await openBrowser({ width: 1280, height: 720 }), e = (x) => b.eval(`(()=>{const P=pe.P,J=pe.J,A=pe.armas;${x}})()`);
const pasos = (n) => e(`for(let i=0;i<${n};i++)pe.cuadro(1/30,false)`);
const ir = async (z, x, zz, y) => { await e(`pe.ir('${z}',${x},${zz},${y})`); await wait(900); await pasos(20); };
try {
  await b.cmd('Page.addScriptToEvaluateOnNewDocument', { source: 'window.prueba=1;localStorage.clear();window.__err=[];addEventListener("error",ev=>__err.push(ev.message+" @"+(ev.filename||"").split("/").pop()+":"+ev.lineno))' });
  await b.go('http://localhost:8168/'); for (let i = 0; i < 200 && !await b.eval('!!window.pe'); i++) await wait(250);
  await e(`P.nombre='Ana';pe.empezar()`); await wait(1500); await pasos(30);
  // puertas vistas desde la calle (a 5 m, mirando a la puerta)
  for (const [n, x, z, y] of [['piso', -60, 0, 0], ['disco', -22, 0, Math.PI], ['casino', 42, 0, Math.PI], ['armeria', 14.1, 7, Math.PI], ['super', -2, 1.5, Math.PI], ['boutique', 25.8, -1.5, 0], ['empenos', -30, -1.5, 0]]) { await ir('calle', x, z, y); await e(`J.pitch=0`); await pasos(5); await b.shot(D + `30-puerta-${n}.png`); }
  // armas en primera persona
//  await ir('calle', 0, 20, 0); await e(`for(const a of ['bate','navaja','pistola','subfusil','escopeta','rifle'])A.dar(a,100)`);
//  for (const a of ['punos', 'bate', 'pistola', 'escopeta', 'rifle']) { await e(`A.cambiar('${a}')`); await pasos(15); await b.shot(D + `40-arma-${a}.png`); }
//  await e(`A.cambiar('pistola'); A.usar()`); await pasos(2); await b.shot(D + `41-disparo.png`);
  // coche
  await e(`const c=pe.coches.L.find(c=>!c.poli&&!c.ocupado&&Math.hypot(c.x-J.x,c.z-J.z)<60); if(c){J.x=c.x+2;J.z=c.z;}`); await pasos(3);
  console.log('errores', await b.eval('JSON.stringify(__err.slice(0,15))'));
} catch (er) { console.log('FALLO', er.message); }
process.exit(0);
