// Dos jugadores contra `npx wrangler dev --port 8787` (o `node pruebas/salas-local.mjs`): se ven, la misión empieza para los dos, los pasos van juntos
// y al acabar cuenta para ambos.   node pruebas/dos-local.mjs   (BASE=http://localhost:8787/ por defecto)
import { openBrowser, wait } from './navegador.mjs';
const BASE = process.env.BASE || 'http://localhost:8787/', sala = process.env.SALA || 'PRUEBA';
const pasos = (b, n = 10, dt = 1 / 30) => b.eval(`for(let i=0;i<${n};i++)pe.cuadro(${dt},false)`);
let fallos = 0; const ok = (c, txt) => { console.log((c ? 'OK   ' : 'FALLO') + ' ' + txt); if (!c) fallos++; };
const A = await openBrowser({ width: 960, height: 540 }), B = await openBrowser({ width: 960, height: 540 });
try {
  for (const [b, n, x] of [[A, 'Ana', -40], [B, 'Leo', -37]]) {
    await b.cmd('Page.addScriptToEvaluateOnNewDocument', { source: 'window.prueba=1;if(!sessionStorage.limpio){localStorage.clear();sessionStorage.limpio=1}' });
    await b.go(BASE + '?sala=' + sala);
    for (let i = 0; i < 200 && !await b.eval('!!window.pe').catch(() => false); i++) await wait(250);
    await b.eval(`pe.P.nombre='${n}';pe.empezar();pe.ir('calle',${x},-3,0)`);
  }
  // se ven
  let ve = ['', ''];
  for (let i = 0; i < 40; i++) { ve = [await A.eval('[...document.querySelectorAll(".amigo:not(.yo) b")].map(x=>x.textContent).join(",")'), await B.eval('[...document.querySelectorAll(".amigo:not(.yo) b")].map(x=>x.textContent).join(",")')]; if (ve[0].includes('Leo') && ve[1].includes('Ana')) break; await wait(250); }
  const nombres = (b) => b.eval('[...pe.red.otros.values()].map(a=>a.obj.n).join(",")');
  ok((await nombres(A)).includes('Leo'), 'Ana tiene a Leo en su ciudad'); ok((await nombres(B)).includes('Ana'), 'Leo tiene a Ana en su ciudad');
  await pasos(B, 3); await wait(400); await pasos(A, 30); const pl = await B.eval('[pe.J.x,pe.J.z]');
  ok(await A.eval(`[...pe.red.otros.values()].every(a=>a.pj.g.parent&&Math.hypot(a.x-(${pl[0]}),a.z-(${pl[1]}))<2)`), 'Ana dibuja a Leo donde está');
  console.log('  etiquetas en pantalla:', ve.join(' | '));
  ok(await A.eval('pe.red?.n') === 1 && await B.eval('pe.red?.n') === 1, 'cada uno tiene un amigo en la sala');
  // la misión empieza para los dos
  const mid = await A.eval('pe.historia.siguiente().id');
  await A.eval('pe.historia.empezar(pe.historia.siguiente())');
  let mb = null; for (let i = 0; i < 20 && !mb; i++) { await wait(250); await pasos(B, 2); mb = await B.eval('pe.historia.activa?.m.id||null'); }
  ok(mb === mid, `Leo también empieza la misión (${mid} / ${mb})`);
  // pasos: A avanza a mano (saltando escenas) y B debe seguirle
  const pasos = await A.eval('pe.historia.activa.m.pasos.length');
  const estado = (b) => b.eval('({k:pe.historia.activa?.k??null,m:pe.historia.activa?.m.id||null,hecha:!!pe.P.historia.hechas[' + JSON.stringify(mid) + ']})');
  // A cumple cada paso (salta diálogos, se coloca, acaba peleas...) y B debe seguirle
  for (let vuelta = 0; vuelta < 120; vuelta++) {
    const a = await estado(A); if (!a.m) break;
    await A.eval(`(()=>{const h=pe.historia,M=h.activa;if(!M)return;const s=M.m.pasos[M.k];document.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyE'}));dispatchEvent(new KeyboardEvent('keydown',{code:'KeyE'}));
      if(!s)return; if(s.x!==undefined&&!['perseguir','seguir','atrapar','carrera','pelea'].includes(s.t))pe.ir(s.zona||'calle',s.x,s.z,0);
      if(s.t==='hora'){pe.P.hora=s.a*60+30}
      if(s.t==='pelea'&&M.d.enem)for(const e of M.d.enem)if(e.vida>0)pe.armas.matar(e,true);
      if(s.t==='perseguir'&&M.d.coche)M.d.coche.dano=1e4;
      if(s.t==='atrapar'&&M.d.p)pe.ir('calle',M.d.x,M.d.z,0);
      if(s.t==='estrellas')pe.P.estrellas=0;
      if(s.t==='seguir'&&M.d.coche){M.d.i=s.ruta.length}
      if(s.t==='carrera'){M.d.i=s.puntos.length-1;const [x,z]=s.puntos[M.d.i];pe.ir('calle',x,z,0)}
      if(s.t==='mantener')M.d.t=s.seg;
      if(s.t==='cond')s.ok=()=>true;
    })()`).catch((e) => console.log('aviso', e.message.slice(0, 120)));
    await pasos(A, 20); await wait(200); await pasos(B, 20);
    const b = await estado(B);
    if (vuelta % 10 === 0) console.log(`  A paso ${a.k} · B paso ${b.k}`);
  }
  const fa = await estado(A); for (let i = 0; i < 10; i++) { await wait(200); await pasos(B, 20); } const fb = await estado(B);
  ok(fa.hecha && !fa.m, 'Ana completa la misión');
  ok(fb.hecha && !fb.m, 'a Leo también le cuenta como hecha');
  await A.shot(process.env.CAPTURA || 'D:/dev/taller-de-juegos/proyectos/movida/.tmp/dos-local-A.png');
  for (const [b, n] of [[A, 'Ana'], [B, 'Leo']]) for (const l of b.logs.filter((l) => l.type === 'exception' || l.type === 'error').slice(0, 5)) { console.log(n, l.type, l.text.slice(0, 300)); fallos++; }
} finally { A.close(); B.close(); }
console.log(fallos ? `${fallos} fallos` : 'Todo bien'); process.exit(fallos ? 1 : 0);
