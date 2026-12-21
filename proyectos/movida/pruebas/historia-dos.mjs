// Historia con dos navegadores en la misma sala (contra `node pruebas/salas-local.mjs`): el coche de «A la caza» y Nico
// huyendo se ven en el mismo sitio en las dos pantallas, el daño se suma y, si el líder se va, el otro sigue la persecución.
//   PORT=8788 node pruebas/salas-local.mjs   y   BASE=http://localhost:8788/ node pruebas/historia-dos.mjs
import fs from 'node:fs'; import { openBrowser, wait } from './navegador.mjs';
const BASE = process.env.BASE || 'http://localhost:8787/', sala = process.env.SALA || 'HISTO' + (Math.random() * 90 + 10 | 0);
const D = 'D:/dev/taller/tmp/movida/dos-historia/'; fs.rmSync(D, { recursive: true, force: true }); fs.mkdirSync(D, { recursive: true });
let fallos = 0; const ok = (c, txt) => { console.log((c ? 'OK   ' : 'FALLO') + ' ' + txt); if (!c) fallos++; };
const pasos = (b, n = 10, dt = 1 / 30) => b.eval(`for(let i=0;i<${n};i++)pe.cuadro(${dt},false)`);
/** Los dos avanzan a la vez, con tiempo real entre medias para que lleguen los mensajes. */
const juntos = async (vueltas, n = 4) => { for (let i = 0; i < vueltas; i++) { await pasos(A, n); await pasos(B, n); await wait(60); } };
const escena = async (b) => { for (let i = 0; i < 80; i++) { const st = await b.eval(`document.body.classList.contains('cine')?(document.getElementById('dialogo').classList.contains('ver')?'d':'c'):''`); if (!st) break; if (st === 'd') await b.eval(`document.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',bubbles:true}))`); await pasos(b, st === 'd' ? 2 : 12); await wait(30); } };
const ambas = async () => { await Promise.all([escena(A), escena(B)]); await juntos(3); await Promise.all([escena(A), escena(B)]); };
const A = await openBrowser({ width: 960, height: 540 }), B = await openBrowser({ width: 960, height: 540 });
const H = (b, x) => b.eval(`(()=>{const H=pe.historia,P=pe.P,J=pe.J;${x}})()`);
try {
  for (const [b, n, x] of [[A, 'Ana', -40], [B, 'Leo', -37]]) {
    await b.cmd('Page.addScriptToEvaluateOnNewDocument', { source: 'window.prueba=1;if(!sessionStorage.limpio){localStorage.clear();sessionStorage.limpio=1}' });
    await b.go(BASE + '?sala=' + sala); for (let i = 0; i < 200 && !await b.eval('!!window.pe').catch(() => false); i++) await wait(250);
    await b.eval(`pe.P.nombre='${n}';pe.empezar();pe.ir('calle',${x},-3,0)`); await wait(900);
    await H(b, `if(H.activa)H.fallar('x');for(const m of H.MISIONES){if(m.id==='caza')break;P.historia.hechas[m.id]=1}`);
  }
  for (let i = 0; i < 40 && !(await A.eval('pe.red?.n') === 1 && await B.eval('pe.red?.n') === 1); i++) await juntos(1, 10);
  ok(await A.eval('pe.red?.n') === 1, 'los dos en la sala');
  await juntos(40, 3); // que pase la escena de «misión fallida»
  // Ana empieza «A la caza»: es la líder
  await H(A, `H.empezar(H.MISIONES.find(m=>m.id==='caza'))`); for (let i = 0; i < 20 && !await H(B, `return !!H.activa`); i++) await juntos(1);
  ok(await H(B, `return H.activa?.m.id==='caza'&&!!H.activa.lider`), 'Leo entra en la misión y Ana es la líder');
  await ambas();
  // los dos se suben a un coche cerca de la salida del Cuervo
  for (const [b, x] of [[A, -30], [B, -30]]) { await H(b, `const c=pe.coches.L.find(c=>!c.poli&&!c.objetivo&&!c.quemado&&!c.ocupado);c.x=${x};c.z=${b === A ? 1.5 : -1.5};c.r=-Math.PI/2;J.x=c.x;J.z=c.z+2.2`); await pasos(b, 2); await b.eval(`document.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyF',bubbles:true}))`); }
  await juntos(10);
  ok(await H(A, `return H.activa?.m.pasos[H.activa.k]?.t==='perseguir'`) && await H(B, `return H.activa?.m.pasos[H.activa.k]?.t==='perseguir'`), 'los dos en la persecución');
  const detras = (b, o) => H(b, `const c=H.activa?.d.coche;if(c&&J.coche){J.coche.x=c.x-Math.sin(c.r)*${o};J.coche.z=c.z-Math.cos(c.r)*${o};J.coche.r=c.r}`);
  let peor = 0; for (let i = 0; i < 25; i++) { await detras(A, 14); await detras(B, 20); await juntos(1, 6); const a = await H(A, `const c=H.activa?.d.coche;return c?[c.x,c.z]:null`), b2 = await H(B, `const c=H.activa?.d.coche;return c?[c.x,c.z]:null`); if (a && b2 && i > 3) peor = Math.max(peor, Math.hypot(a[0] - b2[0], a[1] - b2[1])); }
  console.log('  máxima diferencia de posición del coche entre pantallas:', peor.toFixed(2), 'm');
  ok(peor < 6, 'el coche del Cuervo está en el mismo sitio para los dos');
  await Promise.all([A.shot(D + '00-ana.png'), B.shot(D + '01-leo.png')]);
  // Leo le da un buen golpe: a Ana le baja la vida del coche
  console.log('  ', await H(B, `return H.activa?'Leo en '+H.activa.m.id+' paso '+H.activa.k:'Leo: '+document.getElementById('rotulo').textContent`)); await H(B, `H.activa.d.coche.dano=(H.activa.d.coche.dano||0)+80`); await juntos(4);
  ok(await H(A, `return (H.activa?.d.coche?.dano||0)>=80`), 'el daño de Leo le llega a Ana (' + await H(A, `return H.activa?.d.coche?.dano`) + ')');
  // Ana se va: Leo sigue la persecución él solo
  const antes = await H(B, `const c=H.activa.d.coche;return [c.x,c.z]`); A.close(); for (let i = 0; i < 30; i++) { await pasos(B, 6); await wait(60); if (process.env.DEPURA && i % 3 === 0) console.log('   ', await H(B, `const c=H.activa?.d.coche,d=H.activa?.d;return c?[c.x.toFixed(1),c.z.toFixed(1),c.v.toFixed(1),d.i,H.activa.lider,d.sinObj.toFixed(2),pe.red.otros.size].join(' '):'-'`)); }
  const despues = await H(B, `const c=H.activa?.d.coche;return c?[c.x,c.z]:null`);
  ok(await H(B, `return H.activa?.lider===null`), 'Leo toma el relevo al irse Ana');
  ok(despues && Math.hypot(despues[0] - antes[0], despues[1] - antes[1]) > 8, 'el coche sigue huyendo en la pantalla de Leo');
  await H(B, `H.activa.d.coche.dano=999`); await pasos(B, 5); await escena(B); await pasos(B, 5); await escena(B);
  ok(await H(B, `return P.historia.hechas.caza===1&&!H.activa`), 'Leo acaba la misión');
} catch (e) { console.log('FALLO', e.message); fallos++; }
for (const b of [B]) for (const l of b.logs.filter((l) => l.type === 'exception').slice(0, 5)) console.log('excepción', l.text.slice(0, 300));
console.log(fallos ? `${fallos} fallos` : 'todo bien'); try { A.close(); } catch { /* ya cerrado */ } B.close(); process.exit(0);
