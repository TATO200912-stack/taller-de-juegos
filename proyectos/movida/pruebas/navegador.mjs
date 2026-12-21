// Navegador sin ventana (Edge o Chrome) controlado por CDP. Lo usan covers.mjs y playtest.mjs.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const CANDIDATES = [
  process.env.BROWSER,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium',
].filter(Boolean);

export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export async function openBrowser({ width = 1280, height = 720 } = {}) {
  const exe = CANDIDATES.find((p) => fs.existsSync(p));
  if (!exe) throw new Error('No encuentro Chrome ni Edge. Define BROWSER=ruta');
  const port = 9300 + Math.floor(Math.random() * 600);
  // perfiles temporales en D: (junto al repo), nunca en el disco del sistema; se borran al cerrar
  const tmpRoot = path.join(import.meta.dirname, '..', '.tmp');
  fs.mkdirSync(tmpRoot, { recursive: true });
  for (const d of fs.readdirSync(tmpRoot)) { const p = path.join(tmpRoot, d); try { if (Date.now() - fs.statSync(p).mtimeMs > 5 * 60e3) fs.rmSync(p, { recursive: true, force: true }); } catch {} }
  const prof = fs.mkdtempSync(path.join(tmpRoot, 'fabrica-'));
  const proc = spawn(exe, [...(process.env.HEADLESS ? ['--headless=new'] : ['--window-position=-3000,-3000', '--no-first-run', '--no-default-browser-check']), `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, `--window-size=${width},${height}`, '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-frame-rate-limit', 'about:blank'], { stdio: 'ignore' });
  let targets;
  for (let i = 0; i < 60 && !targets; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); } catch { await wait(250); } }
  const page = targets.find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  let id = 0; const pend = new Map(); const logs = [];
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pend.has(m.id)) { pend.get(m.id)(m.result || { error: m.error }); pend.delete(m.id); }
    if (m.method === 'Runtime.consoleAPICalled') logs.push({ type: m.params.type, text: m.params.args.map((a) => a.value ?? a.description).join(' ') });
    if (m.method === 'Runtime.exceptionThrown') logs.push({ type: 'exception', text: m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text });
  });
  const cmd = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  await cmd('Runtime.enable'); await cmd('Page.enable');
  const b = {
    logs, cmd,
    async size(w, h) { await cmd('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false }); },
    async go(url) { await cmd('Page.navigate', { url }); await wait(1500); },
    async eval(expr) { const r = await cmd('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result?.value; },
    async shot(file) { const r = await cmd('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(file, Buffer.from(r.data, 'base64')); },
    async tap(x, y) { for (const type of ['mousePressed', 'mouseReleased']) await cmd('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); },
    async key(code = 'Space', key = ' ', vk = 32) { await cmd('Input.dispatchKeyEvent', { type: 'rawKeyDown', code, key, windowsVirtualKeyCode: vk }); await cmd('Input.dispatchKeyEvent', { type: 'keyUp', code, key, windowsVirtualKeyCode: vk }); },
    close() {
      ws.close(); proc.kill();
      // el navegador tarda un poco en soltar los ficheros: reintentar unos segundos
      const t0 = Date.now();
      while (Date.now() - t0 < 4000) { try { fs.rmSync(prof, { recursive: true, force: true }); if (!fs.existsSync(prof)) break; } catch {} const e = Date.now() + 200; while (Date.now() < e); }
    },
  };
  await b.size(width, height);
  return b;
}
