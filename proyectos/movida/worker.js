// Salas de amigos: un Durable Object por sala. Reparte posiciones (10 por segundo), saludos, rondas y avisos.
export default {
  async fetch(req, env) {
    const u = new URL(req.url), m = /^\/sala\/([A-Z0-9]{3,8})$/.exec(u.pathname);
    if (m) return env.SALA.get(env.SALA.idFromName(m[1])).fetch(req);
    return env.ASSETS.fetch(req);
  },
};
export class Sala {
  constructor(ctx) { this.ctx = ctx; this.ws = new Map(); this.timer = null; }
  manda(o, menos) { const t = JSON.stringify(o); for (const [w] of this.ws) if (w !== menos) try { w.send(t); } catch { /* */ } }
  async fetch(req) {
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('sala', { status: 426 });
    const [c, w] = Object.values(new WebSocketPair()); w.accept(); this.ws.set(w, null);
    if (!this.timer) this.timer = setInterval(() => { const L = [...this.ws.values()].filter(Boolean); if (L.length) this.manda({ t: 'todos', L }); }, 100);
    w.addEventListener('message', (e) => { let o; try { o = JSON.parse(e.data); } catch { return; }
      if (o.t === 'yo' && typeof o.id === 'string') { const antes = this.ws.get(w); this.ws.set(w, { id: o.id.slice(0, 20), n: String(o.n || '').slice(0, 16), a: String(o.a || '').slice(0, 400), x: +o.x || 0, y: +o.y || 0, z: +o.z || 0, r: +o.r || 0, v: +o.v || 0, b: +o.b || 0, e: Math.min(5, o.e | 0), c: String(o.c || '').slice(0, 80), pc: String(o.pc || '').slice(0, 200), w: String(o.w || '').slice(0, 10)}); if (!antes) this.manda({ t: 'entra', n: o.n }, w); return; }
      const yo = this.ws.get(w); if (!yo) return;
      if (o.t === 'emoji') this.manda({ t: 'emoji', id: yo.id, e: String(o.e).slice(0, 12) });
      if (o.t === 'hito') this.manda({ t: 'hito', n: yo.n, txt: String(o.txt).slice(0, 80) }, w);
      if (o.t === 'dar') this.manda({ t: 'dar', a: String(o.a).slice(0, 20), de: yo.n, v: Math.max(0, Math.min(1e7, +o.v || 0)) }, w);
      if (o.t === 'ronda') this.manda({ t: 'ronda', n: yo.n }, w);
      if (o.t === 'mision') this.manda({ t: 'mision', id: yo.id, n: yo.n, d: String(o.d).slice(0, 600) }, w);
    });
    const fuera = () => { const yo = this.ws.get(w); this.ws.delete(w); if (yo) this.manda({ t: 'sale', id: yo.id, n: yo.n }); if (!this.ws.size) { clearInterval(this.timer); this.timer = null; } };
    w.addEventListener('close', fuera); w.addEventListener('error', fuera);
    return new Response(null, { status: 101, webSocket: c });
  }
}
