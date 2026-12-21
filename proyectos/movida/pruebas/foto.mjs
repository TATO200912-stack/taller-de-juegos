// Capturas: node pruebas/foto.mjs nombre "código" [cuadros] ...(pares nombre/código)  -> D:/dev/taller/tmp/movida/
import fs from 'node:fs'; import { openBrowser, wait } from './navegador.mjs';
const A = process.argv.slice(2), D = 'D:/dev/taller/tmp/movida/'; fs.mkdirSync(D, { recursive: true });
const b = await openBrowser({ width: 1280, height: 720 }), e = (x) => b.eval(x);
try { await b.cmd('Page.addScriptToEvaluateOnNewDocument', { source: 'window.prueba=1;' + (process.env.LIMPIO ? 'localStorage.clear();' : '') }); await b.go('' + (process.env.BASE || 'http://localhost:8160/') + ''); for (let i = 0; i < 200 && !await e('!!window.pe').catch(() => false); i++) await wait(250);
  if (!await e('!!window.pe')) console.log('NO ARRANCA');
  for (let i = 0; i < A.length; i += 2) { const nom = A[i], cod = A[i + 1] || ''; const r = await e(`(()=>{const P=pe.P,J=pe.J,R=pe.R;${cod};for(let i=0;i<30;i++)pe.cuadro(1/30,i>27);return ''})()`).catch((x) => 'ERR ' + x.message); if (r) console.log(r); await wait(400); await b.shot(D + nom + '.png'); console.log('foto', nom); }
} catch (x) { console.log('FALLO', x.message); }
for (const l of b.logs.filter((l) => l.type === 'exception' || l.type === 'error' || l.type === 'warning').slice(0, 10)) console.log(l.type, l.text.slice(0, 500));
b.close();
