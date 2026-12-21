import { openBrowser, wait } from './navegador.mjs';
const b = await openBrowser({ width: 1280, height: 720 }), e = (x) => b.eval(`(()=>{const P=pe.P,J=pe.J;${x}})()`);
const pasos = (n) => e(`for(let i=0;i<${n};i++)pe.cuadro(1/30,false)`);
await b.cmd('Page.addScriptToEvaluateOnNewDocument', { source: 'window.prueba=1;localStorage.clear()' });
await b.go('http://localhost:8168/'); for (let i = 0; i < 200 && !await b.eval('!!window.pe'); i++) await wait(250);
await e(`P.nombre='Ana';pe.empezar()`); await wait(1500);
for (let r = 0; r < 4; r++) { await pasos(150); console.log(await e(`const L=pe.ciudad.PEAT; const o=L.filter(q=>Math.hypot(q.p.g.position.x,q.p.g.position.z)<1); const pos=L.map(q=>q.p.g.position); let atasc=0; for(const q of L){ if(q._px!==undefined && Math.hypot(q.p.g.position.x-q._px,q.p.g.position.z-q._pz)<.05 && !q.sentado && !q.quieto) atasc++; q._px=q.p.g.position.x; q._pz=q.p.g.position.z;} return 'origen '+o.length+' visibles '+o.filter(q=>q.p.g.visible).length+' quietos '+atasc+'/'+L.length + ' keys '+Object.keys(o[0]||{}).join(',')`)); }
process.exit(0);
