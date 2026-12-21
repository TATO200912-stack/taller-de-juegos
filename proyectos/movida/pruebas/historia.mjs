// Modo historia: las 24 misiones a saltos (los barrios nuevos, emboscadas, persecuciones y huidas), armas y tiendas.
import fs from 'node:fs'; import { openBrowser, wait } from './navegador.mjs';
const D = 'D:/dev/taller/tmp/movida/his/'; fs.rmSync(D, { recursive: true, force: true }); fs.mkdirSync(D, { recursive: true });
const b = await openBrowser({ width: 1280, height: 720 }), e = (x) => b.eval(`(()=>{const P=pe.P,J=pe.J,H=pe.historia,A=pe.armas,$=(q)=>document.querySelector(q);${x}})()`); let k = 0, mal = 0;
const foto = async (n) => { await wait(250); await b.shot(D + String(k++).padStart(2, '0') + '-' + n + '.png'); };
const pasos = (n, dt = 1 / 30) => e(`for(let i=0;i<${n};i++)pe.cuadro(${dt},false)`);
/** Deja pasar la grúa y salta los diálogos hasta que no quede escena. */
const escena = async () => { for (let i = 0; i < 80; i++) { const st = await e(`return document.body.classList.contains('cine')?($('#dialogo').classList.contains('ver')?'d':'c'):''`); if (!st) break; if (st === 'd') await e(`document.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',bubbles:true}))`); await pasos(st === 'd' ? 2 : 12); } await pasos(3); };
const estado = async (n) => console.log(n, '|', await e(`return (H.activa?H.activa.m.id+' paso '+H.activa.k+' ('+H.activa.m.pasos[H.activa.k]?.t+')':'-')+' | '+$('#metaTxt').textContent+' | '+P.dinero.toFixed(0)+'€ vida '+P.vida.toFixed(0)+' ★'+P.estrellas`));
const espera = async (n, cond) => { const ok = await e(`return ${cond}`); console.log(ok ? '  ok ' : '  MAL', n, ok ? '' : '| ' + await e(`return (H.activa?H.activa.m.id+' paso '+H.activa.k:'sin misión')+' | rótulo: '+$('#rotulo').textContent`)); if (!ok) mal++; };
const hecha = (id) => espera(`misión ${id} superada`, `!!P.historia.hechas['${id}']&&!H.activa`);
const matar = async () => { await pasos(3); await e(`for(const q of A.ENEM)if(q.vida>0)A.matar(q,false)`); await pasos(5); };
const ve = async (x, z) => { await e(`if(J.coche){J.coche.x=${x};J.coche.z=${z}}else{J.x=${x};J.z=${z}}`); await pasos(5); };
const mision = async (id) => { await e(`if(H.activa)H.fallar('test');if(J.coche){J.coche.ocupado=false;J.coche=null}const n=H.MISIONES.find(m=>m.id==='${id}');pe.ir(n.zona||'calle',n.x,n.z+1,0)`); await wait(800); await pasos(2); await e(`P.vida=100;P.estrellas=0;for(const m of H.MISIONES){if(m.id==='${id}')break;P.historia.hechas[m.id]=1}H.empezar(H.MISIONES.find(m=>m.id==='${id}'))`); await escena(); };
const coche = async (x, z) => { await e(`const c=pe.coches.L.find(c=>!c.poli&&!c.objetivo&&!c.quemado&&!c.ocupado);c.x=${x};c.z=${z};c.r=Math.PI/2;J.x=${x};J.z=${z}+2.2`); await pasos(2); await b.eval(`document.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyF',bubbles:true}))`); await pasos(3); };
try {
  await b.cmd('Page.addScriptToEvaluateOnNewDocument', { source: 'window.prueba=1;localStorage.clear()' }); await b.go('' + (process.env.BASE || 'http://localhost:8160/') + ''); for (let i = 0; i < 200 && !await b.eval('!!window.pe').catch(() => false); i++) await wait(250);
  await e(`P.nombre='Ana';pe.empezar()`); await wait(900); await pasos(5); await estado('inicio');
  await e(`J.x=0;J.z=299.6;J.yaw=Math.PI`); await pasos(3); console.log('sitio', await e(`const s=pe.sitiosCerca();return s&&s.txt()`)); await e(`pe.sitiosCerca().usar()`); await pasos(30); await foto('grua'); await pasos(70); await foto('dialogo'); await escena(); await estado('tras hablar');
  await e(`P.hechos.comprar=P.hechos.limpiar=P.hechos.vender=1;pe.ir('calle',-117,0,0)`); await wait(800); for (let i = 0; i < 20 && await e(`return H.activa?.m.pasos[H.activa.k]?.t!=='hablar'`); i++) { await wait(200); await pasos(10); } await escena(); await hecha('llegada');
  await e(`P.historia.hechas.noche=1;P.dinero=20000`); await pasos(5);
  // armería por dentro
  await e(`pe.ir('calle',14.1,12.5,-Math.PI/2)`); await wait(800); await pasos(3); await e(`pe.sitiosCerca()?.usar()`); await wait(900); await pasos(30);
  await e(`J.x=300;J.z=299.3;J.yaw=0`); await pasos(3); await e(`pe.sitiosCerca()?.usar()`);
  await e(`for(const n of ['Pistola','Bate','Chaleco'])[...document.querySelectorAll('#panel .art')].find(b=>b.textContent.includes(n))?.click();$('#panel .x').click();A.cambiar('pistola')`); console.log('armas', await e(`return JSON.stringify(P.armas)`));
  await e(`J.x=300;J.z=304;J.yaw=Math.PI`); await pasos(3); await e(`pe.sitiosCerca()?.usar()`); await wait(900); await pasos(5);

  // Trabajo sucio: puerto, emboscada, contrarreloj hasta el chiringuito
  await mision('turco'); await estado('turco'); await ve(2, -104); await estado('bolsa'); await pasos(40); await foto('puerto-emboscada'); await espera('dos Cuervos en el puerto', `A.ENEM.filter(q=>q.vida>0).length===2`);
  await matar(); await estado('tras emboscada'); await ve(126, 12); await pasos(10); await foto('chiringuito'); await escena(); await hecha('turco');
  // Ruedas: al puerto, y llamada del Turco
  await mision('ruedas'); await coche(60, 1.5); await e(`P.estrellas=0`); await ve(2, -100); await pasos(20); await foto('llamada'); await escena(); await hecha('ruedas');
  await mision('bate'); await e(`pe.ir('calle',-70,19.5,0)`); await wait(800); await pasos(10); await matar(); await escena(); await hecha('bate');
  // A la caza
  await mision('caza'); await coche(-30, 1.5); await estado('caza'); await pasos(90); await foto('caza'); await estado('persiguiendo'); await espera('coche del Cuervo en marcha', `!!H.activa.d.coche&&Math.hypot(H.activa.d.coche.x+45,H.activa.d.coche.z-1.5)>5`);
  await e(`H.activa.d.coche.dano=999`); await pasos(5); await escena(); await hecha('caza');
  // Vane: carrera hasta la playa
  await mision('vane'); await coche(30, 40); await estado('carrera'); const PT = await e(`return JSON.stringify(H.activa.m.pasos[2].puntos)`);
  for (const [x, z] of JSON.parse(PT)) { await e(`if(J.coche){J.coche.x=${x};J.coche.z=${z}}`); await pasos(2); } await foto('playa'); await escena(); await hecha('vane');
  // La furgoneta: seguir hasta el puerto, tiroteo y las fichas del casino
  await mision('furgo'); await coche(-45, -10); await estado('furgo');
  for (let i = 0; i < 60 && await e(`return H.activa?.m.pasos[H.activa.k]?.t==='seguir'`); i++) { await e(`const c=H.activa?.d.coche;if(c&&J.coche){J.coche.x=c.x-Math.sin(c.r)*15;J.coche.z=c.z-Math.cos(c.r)*15}`); await pasos(15); }
  await estado('furgo tras seguir'); await escena(); await e(`if(J.coche){const c=J.coche;J.coche=null;c.ocupado=false}J.x=2;J.z=-98`); await pasos(30); await foto('furgo-puerto'); await matar(); await ve(5, -104); await escena(); await hecha('furgo');
  // El chivato: pillado en la calle (salta a la confesión) y, otra vez, escapando hasta La Colonia
  await mision('chivato'); await estado('chivato'); await pasos(60); await foto('chivato'); await e(`const d=H.activa.d;J.x=d.x+.5;J.z=d.z`); await pasos(3); await estado('pillado'); await espera('salta a la confesión', `H.activa.k===4`); await escena(); await hecha('chivato');
  await e(`delete P.historia.hechas.chivato`); await mision('chivato'); await e(`H.activa.d.i=99`); await pasos(3); await estado('llega a La Colonia'); await escena(); await ve(-128, -46); await pasos(20); await foto('colonia'); await espera('amigos de Nico', `A.ENEM.filter(q=>q.vida>0).length===4`); await matar(); await escena(); await hecha('chivato');
  // El Cuervo en la cancha de La Colonia
  await mision('cuervo'); await e(`P.hora=22.5*60`); await pasos(3); await ve(-130, -45); await escena(); await pasos(30); await foto('cuervo-cancha'); await espera('El Cuervo y los suyos', `A.ENEM.filter(q=>q.vida>0).length===6`); await matar(); await escena(); await hecha('cuervo');
  // Los planos: emboscada en el chiringuito y contrarreloj a la nave
  await mision('planos'); await e(`P.hora=22.5*60`); await pasos(3); await ve(128, 12); await escena(); await pasos(30); await foto('planos-emboscada'); await matar(); await ve(124, 6); await estado('planos'); await ve(25, -50); await escena(); await hecha('planos');
  // El gran golpe
  await mision('golpe'); await e(`pe.entrar('casino')`); await wait(800); await pasos(5); await e(`J.x=207;J.z=290.5`); await pasos(400); await estado('caja'); await pasos(30); await foto('guardias'); await espera('cuenta atrás en la pelea', `/\\d+ s/.test($('#metaTxt').textContent)`);
  await matar(); await e(`pe.salir('casino')`); await wait(900); await pasos(5); await estado('fuera'); await e(`P.estrellas=0`); await pasos(3); await ve(25, -50); await escena(); await hecha('golpe');
  // Traición: el Turco nos vende, emboscada en su callejón y huida al puerto
  await mision('traicion'); await pasos(20); await foto('traicion'); await matar(); await estado('huye el Turco'); await pasos(40); await foto('turco-huye'); await e(`const d=H.activa.d;J.x=d.x+.5;J.z=d.z`); await pasos(3); await escena(); await hecha('traicion');
  // Final: Villa Salgado, los guardias y la persecución
  await mision('final'); await estado('final'); await ve(-18.5, 91); await escena(); await pasos(30); await foto('mansion'); await matar(); await coche(-34, 89); await estado('persecucion'); await pasos(60); await foto('ernesto');
  await espera('Ernesto sale de la verja', `H.activa.d.coche&&H.activa.d.coche.z<93`); await e(`H.activa.d.coche.dano=999`); await pasos(5); await escena(); await hecha('final');
  console.log('misiones', await e(`return Object.keys(P.historia.hechas).length+' de '+H.MISIONES.length`), '| fallos de la prueba:', mal);
} catch (x) { console.log('FALLO', x.message); }
for (const l of b.logs.filter((l) => l.type === 'exception' || l.type === 'error').slice(0, 10)) console.log(l.type, l.text.slice(0, 500));
b.close(); process.exit(0);
