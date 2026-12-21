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
  // ---------- casos de mv-policia: detención, resistencia, rodeo con coberturas, persecución en coche y patrullas en pantallas ajenas ----------
  const fuera = () => e(`return C.polis.filter(c=>c.fuera&&!c.agMuerto).map(c=>({d:Math.hypot(c.ax-J.x,c.az-J.z),a:Math.atan2(c.ax-J.x,c.az-J.z),cob:!!c.cob,en:c.cob?Math.hypot(c.cob.x-c.ax,c.cob.z-c.az)<.8:false,ve:c.ve,modo:c.modo}))`);
  await e(`C.olvidar();P.vida=100;J.tercera=false;J.pitch=0;pe.ir('calle',-20,40,0)`); await wait(900); await e(`C.subir(1,'prueba')`);
  const det = await e(`const D=document.getElementById('detenido');let k=0;for(;k<1800&&!D.classList.contains('ver');k++)pe.cuadro(1/30,false);return D.classList.contains('ver')?'sí, a los '+(k/30).toFixed(0)+' s':'no; polis '+C.polis.map(c=>c.x.toFixed(0)+','+c.z.toFixed(0)+(c.fuera?' fuera':'')).join(' ')`); console.log('A 1★ quieto: detenido', det); await wait(4500);
  await e(`C.olvidar();P.vida=100;pe.ir('calle',-20,40,0)`); await wait(900); await e(`C.subir(1,'prueba')`); let max = 1;
  max = await e(`let m=1;for(let k=0;k<1500&&P.estrellas===1;k++){const c=C.polis.find(c=>c.fuera);if(c&&Math.hypot(c.ax-J.x,c.az-J.z)<7)J.x+=Math.sign(J.x-c.ax||1)*6.8/30;pe.cuadro(1/30,false);m=Math.max(m,P.estrellas);if(m>=2)break}return m`); console.log('B 1★ huyendo: estrellas', max, 'zona', await e(`return P.zona`));
  await e(`C.olvidar();P.vida=5000;P.hora=12*60;pe.ir('calle',8,20,0)`); await wait(900); await e(`C.subir(3,'prueba')`); await pasos(420);
  const F = await fuera(); const angs = F.map((f) => f.a).sort((a, b) => a - b); let hueco = 0; for (let i = 0; i < angs.length; i++) hueco = Math.max(hueco, ((angs[(i + 1) % angs.length] - angs[i]) + Math.PI * 4) % (Math.PI * 2) || Math.PI * 2);
  console.log('C 3★ a pie:', F.length, 'agentes; distancias', F.map((f) => f.d.toFixed(1)).join(' '), '; con cobertura', F.filter((f) => f.cob).length, 'en ella', F.filter((f) => f.en).length, '; mayor hueco angular', (hueco * 180 / Math.PI).toFixed(0), 'grados; vida perdida', await e(`return (5000-P.vida).toFixed(0)`), JSON.stringify(F.map(f=>[f.modo,f.ve])));
  console.log('   dentro de muros:', await e(`return C.polis.filter(c=>c.fuera&&pe.coches.empuja(c.ax,c.az,.2).x!==c.ax).length`));
  await e(`const L=C.polis.filter(c=>c.fuera);if(L.length){let x=0,z=0;for(const c of L){x+=c.ax;z+=c.az}J.yaw=Math.atan2(-(x/L.length-J.x),-(z/L.length-J.z))}J.tercera=true;J.pitch=-.5`); await pasos(3); await foto('rodeo-alto'); await e(`J.yaw+=.8;J.pitch=-.2`); await pasos(3); await foto('rodeo-tercera'); await e(`J.yaw-=1.6`); await pasos(3); await foto('rodeo-tercera2');
  // persecución en coche por la avenida z=40 con piloto automático
  await e(`C.olvidar();P.vida=5000;pe.ir('calle',-150,44,0)`); await wait(900);
  await e(`const c=pe.coches.nuevo(-150,40,Math.PI/2,0xc0392b,false,1);c.max=27;J.x=-150;J.z=41.5;dispatchEvent(new KeyboardEvent('keydown',{code:'KeyF'}))`); await pasos(2);
  console.log('D en coche', await e(`return !!J.coche`)); await e(`C.subir(2,'prueba');P.tengo.ganzua=1`);
  const piloto = `const c=J.coche;if(!c)return;const fin=c.x>95||c.x<-150;if(fin){c.x=c.x>0?-148:93;c.z=40;c.r=c.x<0?Math.PI/2:-Math.PI/2;c.v=10}const dir=Math.sin(c.r)>0?1:-1;let want=Math.atan2(dir*12,40-c.z);let d=want-c.r;d=((d+Math.PI*3)%(Math.PI*2))-Math.PI;const k=(s,on)=>dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code:s}));k('KeyW',1);k('KeyA',d>.05);k('KeyD',d<-.05);`;
  let shot = 0; for (let i = 0; i < 90; i++) { if (i === 45) { console.log('D 2★ en coche:', await e(`return JSON.stringify(C.cuenta)`)); await e(`C.subir(1,'prueba')`); } await e(`for(let k=0;k<10;k++){(()=>{${piloto}})();if(J.coche)J.coche.dano=0;pe.cuadro(1/30,false)}`); if (i === 30 || i === 70) await foto('persecucion' + shot++); }
  await e(`for(const s of ['KeyW','KeyA','KeyD'])dispatchEvent(new KeyboardEvent('keyup',{code:s}))`);
  console.log('D 3★ en coche:', await e(`return JSON.stringify(C.cuenta)+' estrellas '+P.estrellas+' zona '+P.zona+' polis '+C.polis.length+' controles '+C.polis.filter(c=>c.control).length`));
  const res = await e(`return C.resumenRed()`); console.log('E resumenRed', JSON.stringify(res), res.length, 'caracteres');
  // las patrullas de un amigo en tu pantalla
  if (await e(`return !!J.coche`)) { await e(`J.coche.v=0;dispatchEvent(new KeyboardEvent('keydown',{code:'KeyF'}))`); await pasos(2); }
  await e(`C.olvidar();P.vida=100;pe.ir('calle',8,20,0)`); await wait(900);
  await b.eval(`import('./src/ilegal.js').then(m=>{window.pa=m.patrullasAjenas(pe.ciudad.G);})`); await wait(500);
  await e(`for(let i=0;i<20;i++){pa.pintar('amigo','4,30,0.0;12,28,1.6;8,12,3.1|8,26,20',1/30,i/30,true);pe.cuadro(1/30,false)}J.tercera=true;J.pitch=.35;J.yaw=Math.PI`); await pasos(3); await foto('patrullas-amigo');
  console.log('E patrullas ajenas pintadas', await e(`return pe.ciudad.G.children.filter(o=>o.visible).length`));
  await e(`pa.pintar('amigo','',1/30,0,true)`);
} catch (x) { console.log('FALLO', x.message); }
for (const l of b.logs.filter((l) => l.type === 'exception' || l.type === 'error').slice(0, 10)) console.log(l.type, l.text.slice(0, 500));
b.close();
