// Modo historia, armas y tiendas.
import fs from 'node:fs'; import { openBrowser, wait } from './navegador.mjs';
const D = 'D:/dev/taller/tmp/movida/his/'; fs.rmSync(D, { recursive: true, force: true }); fs.mkdirSync(D, { recursive: true });
const b = await openBrowser({ width: 1280, height: 720 }), e = (x) => b.eval(`(()=>{const P=pe.P,J=pe.J,H=pe.historia,A=pe.armas,$=(q)=>document.querySelector(q);${x}})()`); let k = 0;
const foto = async (n) => { await wait(250); await b.shot(D + String(k++).padStart(2, '0') + '-' + n + '.png'); };
const pasos = (n, dt = 1 / 30) => e(`for(let i=0;i<${n};i++)pe.cuadro(${dt},false)`);
const habla = () => e(`for(let i=0;i<40&&document.body.classList.contains('cine');i++){document.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',bubbles:true}));} for(let i=0;i<3;i++)pe.cuadro(1/30,false)`);
const estado = async (n) => console.log(n, '|', await e(`return (H.activa?H.activa.m.id+' paso '+H.activa.k:'-')+' | '+$('#metaTxt').textContent+' | '+P.dinero.toFixed(0)+'€ vida '+P.vida.toFixed(0)+' ★'+P.estrellas`));
try {
  await b.cmd('Page.addScriptToEvaluateOnNewDocument', { source: 'window.prueba=1;localStorage.clear()' }); await b.go('' + (process.env.BASE || 'http://localhost:8160/') + ''); for (let i = 0; i < 200 && !await b.eval('!!window.pe').catch(() => false); i++) await wait(250);
  await e(`P.nombre='Ana';pe.empezar()`); await wait(900); await pasos(5); await estado('inicio');
  await e(`J.x=0;J.z=299.6;J.yaw=Math.PI`); await pasos(3); console.log('sitio', await e(`const s=pe.sitiosCerca();return s&&s.txt()`)); await e(`pe.sitiosCerca().usar()`); await pasos(3); await foto('dialogo'); await habla(); await estado('tras hablar');
  // saltamos la misión 1 y 2 marcando hechos
  await e(`P.hechos.comprar=P.hechos.limpiar=P.hechos.vender=1;pe.ir('calle',-117,0,0)`); await wait(800); await pasos(40); await habla(); await pasos(10); await estado('m1');
  await e(`P.historia.hechas.noche=1;P.dinero=20000`); await pasos(5);
  // Turco: recoger y llevar
  await e(`pe.ir('calle',93.5,-3.5,0)`); await wait(800); await pasos(3); console.log('sitio', await e(`const s=pe.sitiosCerca();return s&&s.txt()`)); await e(`pe.sitiosCerca()?.usar()`); await pasos(3); await habla(); await estado('turco');
  await e(`J.x=36;J.z=-49`); await pasos(5); await estado('recogida'); await e(`J.x=-18.5;J.z=50.5`); await pasos(5); await habla(); await estado('entregada');
  // armería por dentro
  await e(`pe.ir('calle',14.1,12.5,-Math.PI/2)`); await wait(800); await pasos(3); console.log('sitio', await e(`const s=pe.sitiosCerca();return s&&s.txt()`)); await e(`pe.sitiosCerca()?.usar()`); await wait(900); await pasos(30); await foto('armeria');
  await e(`J.x=300;J.z=299.3;J.yaw=0`); await pasos(3); console.log('sitio', await e(`const s=pe.sitiosCerca();return s&&s.txt()`)); await e(`pe.sitiosCerca()?.usar()`); await foto('armeria-tienda');
  await e(`[...document.querySelectorAll('#panel .art')].find(b=>b.textContent.includes('Pistola')).click();[...document.querySelectorAll('#panel .art')].find(b=>b.textContent.includes('Bate')).click();[...document.querySelectorAll('#panel .art')].find(b=>b.textContent.includes('Chaleco')).click();$('#panel .x').click();A.cambiar('pistola')`); console.log('armas', await e(`return JSON.stringify(P.armas)+' cargador '+JSON.stringify(P.cargador)+' arma '+P.arma`));
  await e(`J.x=300;J.z=304;J.yaw=Math.PI`); await pasos(3); await e(`pe.sitiosCerca()?.usar()`); await wait(900); await pasos(5);
  // pelea con pistola
  await e(`pe.ir('calle',-60,30,Math.PI/2)`); await wait(800); await e(`J.x=-60;J.z=20;J.yaw=-Math.PI/2;J.pitch=0;A.enemigo({x:-50,z:20,arma:'pistola',vida:60});A.enemigo({x:-48,z:21,arma:'bate',vida:40})`); await pasos(20); await foto('enemigos');
  for (let i = 0; i < 40; i++) { await e(`const q=A.ENEM.find(q=>q.vida>0);if(q){J.yaw=Math.atan2(-(q.x-J.x),-(q.z-J.z));J.pitch=-.05}A.usar()`); await pasos(10); }
  await foto('tiros'); console.log('enemigos vivos', await e(`return A.ENEM.filter(q=>q.vida>0).length+' vida '+P.vida.toFixed(0)+' chaleco '+P.chaleco.toFixed(0)+' balas '+P.cargador.pistola`));
  const mision = async (id) => { await e(`if(H.activa)H.fallar('test');if(J.coche){J.coche.ocupado=false;J.coche=null}const n=H.MISIONES.find(m=>m.id==='${id}');pe.ir(n.zona||'calle',n.x,n.z+1,0)`); await wait(800); await pasos(2); await e(`for(const m of H.MISIONES){if(m.id==='${id}')break;P.historia.hechas[m.id]=1}H.empezar(H.MISIONES.find(m=>m.id==='${id}'))`); await pasos(3); await habla(); await pasos(3); await habla(); };
  const coche = async (x, z) => { await e(`const c=pe.coches.L.find(c=>!c.poli&&!c.objetivo&&!c.quemado&&!c.ocupado);c.x=${x};c.z=${z};c.r=Math.PI/2;J.x=${x};J.z=${z}+2.2`); await pasos(2); await b.eval(`document.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyF',bubbles:true}))`); await pasos(3); };
  await mision('turco'); await estado('turco'); await e(`pe.ir('calle',36,-49,0)`); await wait(800); await pasos(5); await estado('recogida'); await e(`J.x=-18.5;J.z=50.5`); await pasos(5); await habla(); await pasos(3); await estado('entregada');
  await mision('ruedas'); await coche(60, 1.5); await e(`P.estrellas=0`); await estado('en coche'); await e(`J.coche.x=96;J.coche.z=1.5`); await pasos(4); await habla(); await pasos(3); await estado('ruedas fin');
  await mision('bate'); await estado('bate'); await e(`pe.ir('calle',-70,19.5,0)`); await wait(800); await pasos(5); await estado('callejon'); await pasos(30); await foto('cuervos');
  await e(`A.cambiar('bate')`); for (let i = 0; i < 30; i++) { await e(`const q=A.ENEM.find(q=>q.vida>0);if(q){J.x=q.x+1.2;J.z=q.z;J.yaw=Math.atan2(-(q.x-J.x),-(q.z-J.z))}A.usar()`); await pasos(20); }
  await pasos(5); await habla(); await pasos(3); await estado('tras pelea');
  await mision('caza'); await coche(80, 1.5); await estado('caza'); await pasos(90); await foto('caza'); await e(`A.cambiar('pistola')`);
  await e(`H.activa.d.coche.dano=999`); await pasos(5); await foto('quemado'); await habla(); await pasos(3); await estado('caza fin');
  await mision('vane'); await coche(30, 40); await estado('carrera'); for (const [x, z] of [[30, 40], [70, 40], [70, -40], [-45, -40], [-45, 40], [8, 40], [8, 0], [-90, 0]]) { console.log('  arco', x, z, await e(`if(!J.coche)return 'SIN COCHE '+P.zona+' '+(H.activa&&H.activa.k);J.coche.x=${x};J.coche.z=${z};return H.activa&&H.activa.d.i`)); await pasos(2); } await habla(); await pasos(3); await estado('carrera fin');
  await mision('furgo'); await coche(-45, -10); await estado('furgo'); for (let i = 0; i < 40; i++) { await e(`const c=H.activa?.d.coche;if(c&&J.coche){J.coche.x=c.x-Math.sin(c.r)*15;J.coche.z=c.z-Math.cos(c.r)*15}`); await pasos(15); } await estado('furgo tras seguir'); await foto('furgo');
  await mision('chivato'); await estado('chivato'); await pasos(60); await foto('chivato'); await e(`const d=H.activa.d;J.x=d.x+.5;J.z=d.z`); await pasos(3); await habla(); await pasos(3); await estado('chivato fin');
  await mision('golpe'); await estado('golpe'); await e(`pe.entrar('casino')`); await wait(800); await pasos(5); await estado('dentro'); await e(`J.x=207;J.z=290.5`); await pasos(400); await estado('caja'); await pasos(30); await foto('guardias');
  await e(`for(const q of A.ENEM)q.vida=0.1`); await e(`A.cambiar('pistola')`); await pasos(3); console.log('golpe enem', await e(`return A.ENEM.length`));
  console.log('misiones', await e(`return Object.keys(P.historia.hechas).join(',')`));
} catch (x) { console.log('FALLO', x.message); }
for (const l of b.logs.filter((l) => l.type === 'exception' || l.type === 'error').slice(0, 10)) console.log(l.type, l.text.slice(0, 500));
b.close();
