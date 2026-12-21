// Salas de amigos en local SIN wrangler: sirve juego/ y ejecuta la clase Sala real de worker.js con un WebSocket mínimo
// hecho a mano. Úsalo cuando `npx wrangler dev` no arranque (en este Windows workerd da «access violation»).
//   node pruebas/salas-local.mjs          -> http://localhost:8787/?sala=PRUEBA
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
const RAIZ = path.join(import.meta.dirname, '..', 'juego'), PUERTO = +process.env.PORT || 8787;
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.glb': 'model/gltf-binary' };

// Respuesta falsa: el Response de Node no admite el estado 101 del WebSocket.
class Resp { constructor(cuerpo, o = {}) { this.cuerpo = cuerpo; this.status = o.status || 200; this.webSocket = o.webSocket; } }
globalThis.Response = Resp;
// Par de WebSocket al estilo de Cloudflare: el lado «servidor» es el que usa Sala; el «cliente» se conecta al socket real.
globalThis.WebSocketPair = class { constructor() {
  const oy = { message: [], close: [], error: [] }; const srv = { accept() {}, addEventListener(t, f) { oy[t]?.push(f); }, send: (s) => cli.enviar?.(s), close: () => cli.cerrar?.() };
  const cli = { emitir(t, e) { for (const f of oy[t]) f(e); } }; this[0] = cli; this[1] = srv; } };
const { Sala } = await import('../worker.js');
const salas = new Map();

function marco(txt, op = 1) { const p = Buffer.from(txt); const n = p.length; const h = n < 126 ? Buffer.from([0x80 | op, n]) : n < 65536 ? Buffer.from([0x80 | op, 126, n >> 8, n & 255]) : Buffer.concat([Buffer.from([0x80 | op, 127, 0, 0, 0, 0]), Buffer.from([n >>> 24, (n >> 16) & 255, (n >> 8) & 255, n & 255])]); return Buffer.concat([h, p]); }

const srv = http.createServer((req, res) => { let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p);
  if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('no'); }
  res.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); fs.createReadStream(f).pipe(res); });

srv.on('upgrade', async (req, sock) => {
  const m = /^\/sala\/([A-Z0-9]{3,8})$/.exec(new URL(req.url, 'http://x').pathname); if (!m) return sock.destroy();
  if (!salas.has(m[1])) salas.set(m[1], new Sala({}));
  const r = await salas.get(m[1]).fetch({ headers: { get: (k) => req.headers[k.toLowerCase()] } }); if (r.status !== 101) return sock.destroy();
  const acc = crypto.createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  sock.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${acc}\r\n\r\n`);
  const cli = r.webSocket; let vivo = true, buf = Buffer.alloc(0), trozos = [];
  const fin = () => { if (!vivo) return; vivo = false; cli.emitir('close', {}); sock.destroy(); };
  cli.enviar = (s) => { if (vivo) sock.write(marco(s)); }; cli.cerrar = fin;
  sock.on('data', (d) => { buf = Buffer.concat([buf, d]);
    for (;;) { if (buf.length < 2) return; const op = buf[0] & 15, finB = buf[0] & 128; let n = buf[1] & 127, o = 2; if (n === 126) { if (buf.length < 4) return; n = buf.readUInt16BE(2); o = 4; } else if (n === 127) { if (buf.length < 10) return; n = Number(buf.readBigUInt64BE(2)); o = 10; }
      const masc = buf[1] & 128; if (buf.length < o + (masc ? 4 : 0) + n) return; const k = masc ? buf.subarray(o, o + 4) : null; o += masc ? 4 : 0; const p = Buffer.from(buf.subarray(o, o + n)); if (k) for (let i = 0; i < n; i++) p[i] ^= k[i & 3]; buf = buf.subarray(o + n);
      if (op === 8) return fin(); if (op === 9) { sock.write(marco(p, 10)); continue; } if (op === 1 || op === 0) { trozos.push(p); if (finB) { const txt = Buffer.concat(trozos).toString(); trozos = []; cli.emitir('message', { data: txt }); } } } });
  sock.on('close', fin); sock.on('error', fin);
});
srv.listen(PUERTO, () => console.log(`Salas locales en http://localhost:${PUERTO}/?sala=PRUEBA`));
