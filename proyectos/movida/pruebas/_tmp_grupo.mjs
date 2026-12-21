// Historia en grupo sin servidor: simula a un amigo («Luis», id 'x') llamando a pe.historia.deAmigo como haría la sala.
// Comprueba que el coche y el que huye los mueve el líder, el relevo si se va, el daño compartido y la salida de escenas.
import fs from 'node:fs'; import { openBrowser, wait } from './navegador.mjs';
const D = 'D:/dev/taller/tmp/movida/grupo/'; fs.rmSync(D, { recursive: true, force: true }); fs.mkdirSync(D, { recursive: true });
const b = await openBrowser({ width: 1280, height: 720 }), e = (x) => b.eval(`(()=>{const P=pe.P,J=pe.J,H=pe.historia,A=pe.armas,$=(q)=>document.querySelector(q);${x}})()`); let k = 0, mal = 0;
const foto = async (n) => { await wait(250); await b.shot(D + String(k++).padStart(2, '0') + '-' + n + '.png'); };
const pasos = (n, dt = 1 / 30) => e(`for(let i=0;i<${n};i++)pe.cuadro(${dt},false)`);
const amigo = (o) => e(`H.deAmigo('x','Luis',${JSON.stringify(o)},null)`);
const espera = async (n, cond) => { const ok = await e(`return ${cond}`); console.log(ok ? '  ok ' : '  MAL', n, ok ? '' : '| ' + await e(`return JSON.stringify({k:H.activa?.k,lider:H.activa?.lider,cine:document.body.classList.contains('cine'),dlg:$('#dialogo').classList.contains('ver')})`)); if (!ok) mal++; };
const escena = async () => { for (let i = 0; i < 80; i++) { const st = await e(`return document.body.classList.contains('cine')?($('#dialogo').classList.contains('ver')?'d':'c'):''`); if (!st) break; if (st === 'd') await e(`document.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',bubbles:true}))`); await pasos(st === 'd' ? 2 : 12); } await pasos(3); };
const previas = (id) => e(`P.historia.hechas={};for(const m of H.MISIONES){if(m.id==='${id}')break;P.historia.hechas[m.id]=1}`);
try {
  await b.cmd('Page.addScriptToEvaluateOnNewDocument', { source: 'window.prueba=1;localStorage.clear();window.__err=[];addEventListener("error",ev=>__err.push(ev.message))' }); await b.go('' + (process.env.BASE || 'http://localhost:8160/') + ''); for (let i = 0; i < 240 && !await b.eval('!!window.pe').catch(() => false); i++) await wait(250);
  await e(`P.nombre='Ana';pe.empezar()`); await wait(900); await pasos(5); await e(`pe.ir('calle',60,6,0)`); await wait(800); await pasos(3);

  console.log('1. Persecución: Luis empieza «A la caza» y mueve el coche');
  await previas('caza'); await amigo({ ev: 'empieza', m: 'caza' }); await espera('voy con Luis y él es el líder', `H.activa?.m.id==='caza'&&H.activa.lider==='x'`);
  await amigo({ ev: 'paso', m: 'caza', k: 1 }); await pasos(20); await amigo({ ev: 'paso', m: 'caza', k: 2 }); await escena();
  await espera('estoy en la persecución', `H.activa.k===2&&!!H.activa.d.coche`);
  // Luis manda el coche avanzando por la avenida a 15 m/s, 8 veces por segundo
  for (let i = 0; i < 16; i++) { await amigo({ ev: 'obj', m: 'caza', k: 2, x: 20 + i * 1.9, z: 1.5, r: 1.571, v: 15, i: 3, e: 2 + i / 8 }); await pasos(4); }
  await espera('el coche sigue la posición de Luis (no lo simulo yo)', `Math.abs(H.activa.d.coche.x-50)<4&&Math.abs(H.activa.d.coche.z-1.5)<1.5&&H.activa.lider==='x'`);
  await foto('coche-de-luis');
  console.log('antes', await e('return H.activa.d.coche.x+" "+H.activa.lider+" "+H.activa.d.sinObj')); await amigo({ ev: 'dano', m: 'caza', k: 2, v: 60 }); console.log('tras dano', await e('return H.activa.d.coche.x')); await pasos(2); console.log('tras 2', await e('return H.activa.d.coche.x+" "+H.activa.lider')); await espera('el golpe de Luis se suma', `H.activa.d.coche.dano===60&&H.activa.d.danoVisto===60`);
  // Luis se va: tras 2,5 s sin noticias lo simulo yo desde donde estaba
  const x0 = await e(`return H.activa.d.coche.x`); await pasos(90);
  await espera('relevo: ahora lo simulo yo', `H.activa.lider===null`); await pasos(60);
  console.log('  el coche se mueve solo:', x0.toFixed(1), '->', (await e(`return H.activa.d.coche.x`)).toFixed(1), 'tramo', await e(`return H.activa.d.i`));
  await espera('el coche avanza por su ruta', `Math.hypot(H.activa.d.coche.x-${x0},H.activa.d.coche.z-1.5)>5`);
  // vuelve un amigo que lleva más tiempo simulándolo: le cedo el mando
  await amigo({ ev: 'obj', m: 'caza', k: 2, x: 70, z: 20, r: 0, v: 14, i: 3, e: 60 }); await espera('cedo el mando al que lleva más tiempo', `H.activa.lider==='x'`);
  await amigo({ ev: 'dano', m: 'caza', k: 2, v: 200 }); await pasos(3); await espera('el coche se destroza con el daño de Luis', `H.activa?.k===3||!H.activa||H.activa.k>2`);
  // Luis acaba la misión mientras veo la última escena: la termino de ver y salgo con la misma celebración
  await pasos(10); await amigo({ ev: 'fin', m: 'caza', premio: 600 }); await espera('sigo viendo la escena', `$('#dialogo').classList.contains('ver')&&!!H.activa`);
  await escena(); await espera('misión superada al acabar la escena, sin escena colgada', `P.historia.hechas.caza===1&&!H.activa&&!document.body.classList.contains('cine')`);

  console.log('2. Fallo en mitad de un diálogo: todos salen igual');
  await previas('calor'); await amigo({ ev: 'empieza', m: 'calor' }); await pasos(100); await espera('en el diálogo', `$('#dialogo').classList.contains('ver')`);
  await amigo({ ev: 'falla', m: 'calor', txt: 'Te han detenido' }); await pasos(2);
  await espera('fuera de la escena y sin actores', `!H.activa&&!$('#dialogo').classList.contains('ver')&&!document.body.classList.contains('cine')`); await foto('fallo');
  await e(`H.fallar('x')`); await pasos(130);

  console.log('3. Huida a pie: Luis mueve a Nico, yo le pillo');
  await previas('chivato'); await e(`pe.ir('calle',-100,2,0)`); await wait(800); await pasos(3);
  await amigo({ ev: 'empieza', m: 'chivato' }); await escena(); await amigo({ ev: 'paso', m: 'chivato', k: 1 }); await escena();
  await espera('Nico huye', `H.activa.m.pasos[H.activa.k].t==='atrapar'`);
  for (let i = 0; i < 12; i++) { await amigo({ ev: 'obj', m: 'chivato', k: 1, x: -96 + i * .7, z: 2, r: 1.571, v: 5.6, i: 2, e: 1 + i / 8 }); await pasos(4); }
  await espera('Nico está donde dice Luis', `Math.abs(H.activa.d.x+88.3)<2`); await foto('nico');
  await e(`J.x=H.activa.d.x+.4;J.z=H.activa.d.z`); await pasos(2); await espera('pillado: salto a la confesión', `H.activa.k===4`);
  await escena(); await espera('chivato superado', `P.historia.hechas.chivato===1`);

  console.log('4. Yo empiezo: soy el líder y simulo');
  await previas('furgo'); await e(`pe.ir('calle',30,46.5,0)`); await wait(800); await pasos(3); await e(`H.empezar(H.MISIONES.find(m=>m.id==='furgo'))`); await escena();
  await espera('soy el líder', `H.activa.lider===null`); await amigo({ ev: 'paso', m: 'furgo', k: 3 }); await pasos(20);
  const p0 = await e(`return [H.activa.d.coche.x,H.activa.d.coche.z]`); await pasos(60); const p1 = await e(`return [H.activa.d.coche.x,H.activa.d.coche.z]`);
  console.log('  coche gris', p0.map((v) => v.toFixed(1)), '->', p1.map((v) => v.toFixed(1))); await espera('el coche gris se mueve', `${Math.hypot(p1[0] - p0[0], p1[1] - p0[1])}>3`);
  // otro que acaba de empezar a simularlo (e = 0) no me quita el mando
  await amigo({ ev: 'obj', m: 'furgo', k: 3, x: 0, z: 0, r: 0, v: 0, i: 1, e: 0 }); await espera('mantengo el mando', `H.activa.lider===null`);
  console.log('errores', await b.eval('JSON.stringify(__err)'), '| fallos de la prueba:', mal);
} catch (er) { console.log('FALLO', er.message); }
b.close(); process.exit(0);
