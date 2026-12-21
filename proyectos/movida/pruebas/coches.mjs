// Conducción: modelos, derrape con freno de mano, choques (abolladuras, humo, fuego), empujar coches y no quedarse atascado.
import fs from 'node:fs'; import { openBrowser, wait } from './navegador.mjs';
const D = 'D:/dev/taller/tmp/movida/coches/'; fs.rmSync(D, { recursive: true, force: true }); fs.mkdirSync(D, { recursive: true });
const b = await openBrowser({ width: 1280, height: 720 }), e = (x) => b.eval(`(()=>{const P=pe.P,J=pe.J,C=pe.coches,$=(q)=>document.querySelector(q);${x}})()`).catch((er) => { console.log("EVAL", x.slice(0, 160)); throw er; }); let k = 0;
const foto = async (n, ms = 300) => { await wait(ms); await b.shot(D + String(k++).padStart(2, '0') + '-' + n + '.png'); };
const tecla = (c, t = 'keydown') => e(`document.dispatchEvent(new KeyboardEvent('${t}',{code:'${c}',bubbles:true}))`);
const suelta = async (...L) => { for (const c of L) await tecla(c, 'keyup'); };
const pasos = (n, dt = 1 / 30) => e(`for(let i=0;i<${n};i++)pe.cuadro(${dt},false)`);
const estado = (t) => e(`const c=J.coche;return c?'${t}: x '+c.x.toFixed(1)+' z '+c.z.toFixed(1)+' r '+c.r.toFixed(2)+' v '+c.v.toFixed(1)+' lat '+(c.vl||0).toFixed(1)+' daño '+Math.round(c.dano||0):'${t}: a pie'`).then(console.log);
/** Pone un coche nuevo de ese tipo en (x,z) mirando a r y se sube. */
const subirA = async (tipo, x, z, r, color = 0xc0392b) => { await e(`if(J.coche){J.coche.ocupado=false;J.coche=null}for(const o of [...C.L])if(Math.hypot(o.x-(${x}),o.z-(${z}))<7)C.quitar(o);const c=C.nuevo(${x},${z},${r},${color},false,${tipo});c.max=C.MANEJO[${tipo}].max;c.propio=true;P.estrellas=0;P.tengo.ganzua=1;J.x=c.x+1;J.z=c.z;J.camCoche='fuera'`); await pasos(2); await tecla('KeyF'); await pasos(10); };
try {
  await b.cmd('Page.addScriptToEvaluateOnNewDocument', { source: 'window.prueba=1;localStorage.clear()' }); await b.go(process.env.BASE || 'http://localhost:8160/'); for (let i = 0; i < 200 && !await b.eval('!!window.pe').catch(() => false); i++) await wait(250);
  await e(`P.nombre='Ana';P.dinero=100000;P.hora=13*60;pe.empezar();pe.ir('calle',20,10,0)`); await wait(900); await pasos(10);
  // los siete modelos en fila
  await e(`for(const o of [...C.L])if(Math.abs(o.z)<9&&o.x>-12&&o.x<44)C.quitar(o);[0,5,4,2,1,6,3].forEach((t,i)=>{const c=C.nuevo(-8+i*6,-1.5,Math.PI*.82,[0xc0392b,0xeeeeee,0xe8b23a,0x2f6a4a,0x2a5aa8,0xff6a1a,0x1a1a1e][i],false,t)});J.x=10;J.z=9;J.yaw=-.08;J.pitch=-.18;J.tercera=false`); await pasos(4); await foto('modelos');
  await e(`for(const o of [...C.L])if(Math.abs(o.z)<9&&o.x>-12&&o.x<44)C.quitar(o);[4,5,6].forEach((t,i)=>{const c=C.nuevo(-4+i*6.5,-1.5,-.6,[0xe8b23a,0xeeeeee,0xff6a1a][i],false,t)});J.x=2.5;J.z=7;J.yaw=0;J.pitch=-.22`); await pasos(4); await foto('nuevos');
  await e(`for(const o of [...C.L])if(Math.abs(o.z)<9&&o.x>-12&&o.x<44)C.quitar(o);const m=C.nuevo(4,-1.5,-1.1,0x2a5aa8,false,4);m.ocupado=true;m.giro=.6;m.v=12;C.mover(m,1/60,0,.6);m.v=0;const n=C.nuevo(8.5,-1.5,-2.2,0xc0392b,false,4);J.x=6;J.z=3.4;J.yaw=0;J.pitch=-.42`); await pasos(2); await foto('motos');
  await e(`for(const o of [...C.L])if(Math.abs(o.z)<9&&o.x>-12&&o.x<44)C.quitar(o)`);
  // conducir el Centella y derrapar con el freno de mano
  await subirA(6, -40, -1.5, Math.PI / 2); await estado('subido'); await foto('centella-parado');
  await tecla('KeyW'); await pasos(70); await estado('acelerando'); await foto('centella-rapido', 100);
  await tecla('KeyA'); await tecla('Space'); await pasos(14); await estado('derrapando'); await foto('derrape', 60); await pasos(10); await estado('derrapando2'); await foto('derrape2', 60);
  await suelta('Space', 'KeyA'); await pasos(30); await estado('sale del derrape'); await foto('tras-derrape');
  await suelta('KeyW'); await pasos(60); await estado('inercia sin gas (1 s)');
  await tecla('KeyS'); await pasos(20); await estado('frenando'); await suelta('KeyS');
  // la cámara del capó
  await tecla('KeyV'); await tecla('KeyW'); await pasos(30); await foto('capo'); await tecla('KeyV'); await suelta('KeyW');
  // contra la pared: abolladuras y humo
  await subirA(0, 20, -1.5, Math.PI / 2, 0x2a5aa8); const pared = await e(`const L=[[-20,-1.5],[8,-20],[8,20],[-45,-20],[70,-20],[-60,-1.5],[60,1.5]],R=[0,Math.PI/2,Math.PI,-Math.PI/2];J.coche.x=500;for(const [x,z] of L)for(const r of R){for(let d=3;d<60;d+=.5){if(!C.libre(x+Math.sin(r)*d,z+Math.cos(r)*d,1)){if(d>16&&d<45){const c=J.coche;c.x=x;c.z=z;c.r=r;c.v=0;return [x,z,r.toFixed(2),d]}break}}}return 'nada'`); console.log('pared', pared);
  for (let i = 0; i < 4; i++) { await tecla('KeyW'); await pasos(80); await suelta('KeyW'); await estado('choque ' + i); await tecla('KeyS'); await pasos(30); await suelta('KeyS'); }
  await e(`J.coche.dano=Math.max(J.coche.dano,90)`); await foto('abollado-humo', 900);
  await e(`J.camCoche='fuera';const c=J.coche;J.orb=2.4;J.orbT=0`); await pasos(2); await foto('abollado-de-lado', 300);
  // ardiendo y explota
  await e(`J.coche.dano=130`); await foto('ardiendo', 700); await wait(1500); await foto('ardiendo2', 0);
  for (let i = 0; i < 20 && !await e(`return !!(J.coche&&J.coche.quemado)`); i++) await wait(500); await estado('tras arder'); await foto('explota', 400);
  await e(`if(J.coche){J.coche.ocupado=false;J.coche=null}P.vida=100`);
  // empujar un coche aparcado con la furgoneta
  await subirA(5, -30, 38.5, Math.PI / 2, 0xeeeeee); await e(`const c=C.nuevo(-21,38.5,Math.PI/2,0x8a8a94,false,0);window._v=c`); const antes = await e(`return window._v.x.toFixed(1)`);
  await tecla('KeyW'); await pasos(40); await suelta('KeyW'); await pasos(20); await wait(800); console.log('aparcado empujado de', antes, 'a', await e(`return window._v.x.toFixed(1)+' daño '+Math.round(window._v.dano)`)); await foto('furgo-empuja');
  // la moto
  await subirA(4, -70, 1.5, Math.PI / 2, 0xe8b23a); await tecla('KeyW'); await pasos(50); await tecla('KeyD'); await pasos(12); await estado('moto girando'); await foto('moto-curva', 60); await suelta('KeyD'); await pasos(20); await foto('moto-recta', 60); await suelta('KeyW');
  await e(`J.camCoche='fuera';J.orb=1.6;J.orbT=0`); await pasos(30); await foto('moto-lado');
  // atascado contra la esquina: tiene que poder salir marcha atrás
  await subirA(2, 20, -1.5, Math.PI / 2 + .5, 0x2f6a4a); await tecla('KeyW'); await pasos(150); await suelta('KeyW'); await estado('metido'); await tecla('KeyS'); await tecla('KeyA'); await pasos(60); await suelta('KeyS', 'KeyA'); await estado('marcha atrás'); await tecla('KeyW'); await pasos(60); await suelta('KeyW'); await estado('sale');
  // el concesionario
  await e(`if(J.coche){J.coche.ocupado=false;J.coche=null}pe.ir('calle',30,46.5,Math.PI)`); await wait(900); await pasos(20); await foto('fuera-conce');
  await e(`pe.sitiosCerca().usar()`); await foto('conce');
  await e(`$('#panel .art[data-k="2"]').click()`); await pasos(10); console.log('garaje', await e(`return JSON.stringify(P.garaje)`));
} catch (x) { console.log("FALLO", x.message, x.stack.split("\n").slice(0,4).join(" / ")); }
for (const l of b.logs.filter((l) => l.type === 'exception' || l.type === 'error').slice(0, 10)) console.log(l.type, l.text.slice(0, 500));
b.close();
