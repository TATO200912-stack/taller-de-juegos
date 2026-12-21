import fs from 'node:fs'; import { openBrowser, wait } from './navegador.mjs';
const D = 'D:/dev/taller/tmp/movida/revision/'; fs.mkdirSync(D, { recursive: true });
const b = await openBrowser({ width: 1280, height: 720 }), e = (x) => b.eval(`(()=>{const P=pe.P,J=pe.J,A=pe.armas,C=pe.crimen,H=pe.historia;${x}})()`);
const pasos = (n) => e(`for(let i=0;i<${n};i++)pe.cuadro(1/30,false)`);
try {
  await b.cmd('Page.addScriptToEvaluateOnNewDocument', { source: 'window.prueba=1;localStorage.clear();window.__err=[];addEventListener("error",ev=>__err.push(ev.message+" @"+(ev.filename||"").split("/").pop()+":"+ev.lineno))' });
  await b.go((process.env.BASE || 'http://localhost:8168/')); for (let i = 0; i < 200 && !await b.eval('!!window.pe'); i++) await wait(250);
  await e(`P.nombre='Ana';pe.empezar()`); await wait(1500); await pasos(60);
  // enemigos armados y cuerpo a cuerpo delante
  await e(`pe.ir('calle',-20,40,0);J.tercera=true;J.pitch=-.1;A.dar('pistola',60);A.cambiar&&A.cambiar('pistola');A.enemigo({x:-22,z:32,arma:'pistola',vida:60});A.enemigo({x:-17,z:33,arma:'bate',vida:60});A.enemigo({x:-20,z:30,arma:'escopeta',vida:60,jefe:true,nombre:'Jefe'})`);
  await pasos(40); await wait(400); await b.shot(D + '10-enemigos.png');
  await e(`A.quitarEnemigos()`); await e(`C.subir(3,'prueba')`); for (let i = 0; i < 10; i++) await pasos(30); await wait(400); await b.shot(D + '11-poli.png');
  await e(`C.olvidar&&C.olvidar()`); await pasos(30);
  // dialogo de historia
  await e(`const n=H.siguiente();pe.ir(n.zona||'calle',n.x,n.z+1.5,0);`); await pasos(10); await e(`H.empezar(H.siguiente())`); for (let i = 0; i < 6; i++) await pasos(30); await wait(400); await b.shot(D + '12-dialogo.png');
  // gente de cerca
  await e(`H.fallar&&H.fallar('x');pe.ir('calle',-30,5.5,1.57);J.tercera=true;J.pitch=-.05`); await pasos(200); await wait(400); await b.shot(D + '13-gente.png');
  console.log('errores', await b.eval('JSON.stringify(__err.slice(0,15))'));
} catch (er) { console.log('FALLO', er.message); }
process.exit(0);
