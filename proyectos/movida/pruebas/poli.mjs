import fs from 'node:fs'; import { openBrowser, wait } from './navegador.mjs';
const D = 'D:/dev/taller/tmp/movida/poli/'; fs.rmSync(D, { recursive: true, force: true }); fs.mkdirSync(D, { recursive: true });
const b = await openBrowser({ width: 1280, height: 720 }), e = (x) => b.eval(`(()=>{const P=pe.P,J=pe.J,A=pe.armas,C=pe.crimen;${x}})()`); let k = 0;
const foto = async (n) => { await wait(300); await b.shot(D + String(k++).padStart(2, '0') + '-' + n + '.png'); };
const pasos = (n, dt = 1 / 30) => e(`for(let i=0;i<${n};i++)pe.cuadro(${dt},false)`);
try {
  await b.cmd('Page.addScriptToEvaluateOnNewDocument', { source: 'window.prueba=1;localStorage.clear()' }); await b.go('' + (process.env.BASE || 'http://localhost:8160/') + ''); for (let i = 0; i < 240 && !await b.eval('!!window.pe').catch(() => false); i++) await wait(250);
  await e(`P.nombre='Ana';P.historia={hechas:Object.fromEntries(pe.historia.MISIONES.map(m=>[m.id,1]))};pe.empezar();pe.ir('calle',-20,40,0)`); await wait(1000); await e(`C.subir(1,'prueba')`); for (let i = 0; i < 20; i++) await pasos(30); console.log('1★ cuerpo a cuerpo', await e(`return C.polis.length+' polis, fuera '+C.polis.filter(c=>c.fuera).length+' dist '+(C.polis[0]?Math.hypot(C.polis[0].x-J.x,C.polis[0].z-J.z).toFixed(0):'-')`));
  for (let i = 0; i < 25; i++) { await e(`const c=C.polis.find(c=>c.fuera&&!c.agMuerto);if(c){J.yaw=Math.atan2(-(c.ax-J.x),-(c.az-J.z));A.usar()}`); await pasos(12); } await foto('pelea'); console.log('tras pelea', await e(`return 'vida '+P.vida.toFixed(0)+' estrellas '+P.estrellas+' zona '+P.zona+' abatidos '+C.polis.filter(c=>c.agMuerto).length`));
  await e(`pe.ir('calle',-20,40,0)`); await wait(900); await e(`A.dar('rifle',300);C.subir(3,'prueba')`);
  for (let i = 0; i < 12; i++) { await pasos(30); } console.log('3★', await e(`return C.polis.length+' polis, fuera '+C.polis.filter(c=>c.fuera).length+' vida '+P.vida.toFixed(0)`)); await foto('tres');
  await e(`J.tercera=true`); await pasos(60); await foto('tercera'); console.log('vida', await e(`return P.vida.toFixed(0)`));
  // matar a un agente
  for (let i = 0; i < 30; i++) { await e(`const c=C.polis.find(c=>c.fuera&&!c.agMuerto);if(c){J.yaw=Math.atan2(-(c.ax-J.x),-(c.az-J.z));J.pitch=-.03;A.usar()}`); await pasos(4); }
  console.log('abatidos', await e(`return C.polis.filter(c=>c.agMuerto).length+' estrellas '+P.estrellas+' vida '+P.vida.toFixed(0)`));
  await e(`P.vida=100;C.subir(2,'x');P.hora=23*60`); await pasos(200); console.log('heli', await e(`return !!C.heli+' estrellas '+P.estrellas`)); await e(`J.tercera=false;J.pitch=.6`); await pasos(5); await foto('heli');
} catch (x) { console.log('FALLO', x.message); }
for (const l of b.logs.filter((l) => l.type === 'exception' || l.type === 'error').slice(0, 10)) console.log(l.type, l.text.slice(0, 500));
b.close();
