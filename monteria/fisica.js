// Física de la Montería: caídas, impactos, agarres, embestidas y sangre. Módulo ES sin dependencias (recibe THREE).
// Todo objeto debe mirar a +Z con los pies en y=0. Vale para Groups con userData.legs y para SkinnedMesh.
//
//   const F = crearFisica(THREE, { scene, H: Hm, opciones: { sangre: true } });
//   F.actualizar(dt, t, camera)   UNA vez por fotograma, DESPUÉS de mover objetos y mezcladores y ANTES de render.
//
// No cambia position/quaternion de los huesos: escribe sus matrices con matrixAutoUpdate=false, así que no se pelea
// con AnimationMixer ni con animLegs. liberar(objeto) lo deja todo como estaba.

export const ZONAS = ['', 'cabeza', 'codillo', 'panza', 'pata'];

// ---------- red: [id, zona, lado, dx, dy, dz, fuerza, vx, vz, muere, semilla]  (unos 45 bytes en JSON) ----------
const r2 = v => Math.round((+v || 0) * 100) / 100;
export function empaquetar(g) {
  const d = g.dir || { x: 0, y: 0, z: 0 }, v = g.vel || { x: 0, z: 0 };
  return [g.id, Math.max(0, ZONAS.indexOf(g.zona)), g.lado < 0 ? -1 : 1, r2(d.x), r2(d.y), r2(d.z), r2(g.fuerza == null ? 1 : g.fuerza), r2(v.x), r2(v.z), g.muere ? 1 : 0, (g.semilla | 0) & 65535];
}
export function desempaquetar(a) {
  return { id: a[0], zona: ZONAS[a[1]] || 'panza', lado: a[2] < 0 ? -1 : 1, dir: { x: +a[3] || 0, y: +a[4] || 0, z: +a[5] || 0 }, fuerza: Math.min(2, Math.max(0, +a[6] || 0)), vel: { x: +a[7] || 0, y: 0, z: +a[8] || 0 }, muere: !!a[9], semilla: a[10] | 0 };
}

export function crearFisica(THREE, { scene, H, opciones = {} }) {
  const V3 = THREE.Vector3, Q4 = THREE.Quaternion, M4 = THREE.Matrix4;
  const OP = Object.assign({ sangre: true, maxGotas: 260, maxMarcas: 900, vidaRastro: 240, vidaMancha: 600, avisos: null, movimientoReducido: null }, opciones);
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k;
  const suave = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k) };
  const giro = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a };
  const azar = s => { s = (s | 0) ^ 0x5bd1e995; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } };
  const semillaDe = v => { if (typeof v === 'number') return v | 0; let h = 7; for (const c of String(v)) h = Math.imul(h, 31) + c.charCodeAt(0) | 0; return h };
  // temporales (nada se crea por fotograma)
  const a1 = new V3(), a2 = new V3(), a3 = new V3(), a4 = new V3(), a5 = new V3(), b1 = new V3(), b2 = new V3(), b3 = new V3(), b4 = new V3(), q1 = new Q4(), q2 = new Q4(), q3 = new Q4(), q4 = new Q4(), m1 = new M4(), m2 = new M4(), UNO = new V3(1, 1, 1), IDQ = new Q4(), E = new THREE.Euler();
  const EJE_Y = new V3(0, 1, 0), imp = new V3(), dd = new V3(), vv = new V3(), piv = new V3(), boca = new V3(), G1 = new V3(), G2 = new V3();
  const ponV = (v, p) => Array.isArray(p) ? v.set(+p[0] || 0, +p[1] || 0, +p[2] || 0) : p ? v.set(+p.x || 0, +p.y || 0, +p.z || 0) : v.set(0, 0, 0);
  const pct = (arr, p) => { if (!arr.length) return 0; arr.sort((a, b) => a - b); return arr[clamp(Math.floor(arr.length * p), 0, arr.length - 1)] };
  let reloj = 0;

  // avisos para el sonido: F.al('caida', d => ...) o opciones.avisos(tipo, d). d = {tipo, objeto, por, zona, fuerza, muere, pos}
  const oyentes = {};
  const al = (tipo, fn) => { (oyentes[tipo] || (oyentes[tipo] = [])).push(fn); return api };
  function avisa(tipo, objeto, d) { if (!OP.avisos && !oyentes[tipo]) return; const e = Object.assign({ tipo, objeto, pos: objeto && objeto.position }, d); try { OP.avisos && OP.avisos(tipo, e); for (const f of oyentes[tipo] || []) f(e) } catch (x) { console.warn('fisica: aviso', tipo, x) } }

  // =====================================================================================================
  // 1. ANÁLISIS DEL MODELO: de cualquier animal o persona saca tronco, cuello, cabeza y patas
  // =====================================================================================================
  // segmentos: 0 pecho, 1 grupa, 2 cuello, 3 cabeza, 4+2i parte alta de la extremidad i, 5+2i parte baja
  const RE = {
    cabeza: /head|cabeza|testa|crane|skull|muzzle|hocico|jeta|jaw|mandib|\bear|oreja|eye|ojo|horn|antler|cuern|snout|nose|nariz|boca|mouth/i,
    cuello: /neck|cuello|cerviz/i, cola: /tail|cola|rabo/i, pelo: /pelaje|pelo|fur|hair/i,
  };
  const modelos = new WeakMap();

  function analizar(o) {
    o.updateWorldMatrix(true, false); o.updateMatrixWorld(true);
    const p0 = new V3(), q0 = new Q4(), s0 = new V3(); o.matrixWorld.decompose(p0, q0, s0);
    const inv = new M4().compose(p0, q0, UNO).invert(); let skins = [];
    o.traverse(n => { if (n.isSkinnedMesh && n.skeleton) skins.push(n) });
    const M = { o, nodos: [], mu: [], cad: [], bip: false };
    const idx = new Map();
    const nodo = n => { const r = { n, seg: -1, b: -1, w: 0, W0: new M4(), Oa: new M4(), Ob: new M4(), W: new M4(), padre: -1, auto: n.matrixAutoUpdate, c: new V3(), num: 0, org: new V3(), pata: -1 }; idx.set(n, M.nodos.length); M.nodos.push(r); return r };
    const legs = o.userData && o.userData.legs; let anclar;
    const esHueso = skins.length > 0;
    if (esHueso) {
      const huesos = new Set(); for (const s of skins) for (const b of s.skeleton.bones) huesos.add(b);
      o.traverse(n => {
        if (huesos.has(n)) nodo(n);
        else if ((n.isMesh || n.isSprite) && !n.isSkinnedMesh) { let p = n.parent, dentro = false; while (p && p !== o) { if (idx.has(p)) { dentro = true; break } p = p.parent } if (!dentro) nodo(n) }
      });
      const Kinv = new Map(), invs = new Map(); const sinPelo = skins.filter(s => !RE.pelo.test(s.name) && !RE.pelo.test(s.material && s.material.name || ''));
      for (const s of skins) {
        const g = s.geometry, P = g.attributes.position, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight; if (!P || !SI || !SW) continue;
        const N = P.count, salto = Math.max(1, Math.floor(N / 1600)), nb = s.skeleton.bones.length, cu = new Float32Array(nb), dom = [], w = [0, 0, 0, 0], ii = [0, 0, 0, 0];
        for (let i = 0; i < N; i += salto) { w[0] = SW.getX(i); w[1] = SW.getY(i); w[2] = SW.getZ(i); w[3] = SW.getW(i); ii[0] = SI.getX(i); ii[1] = SI.getY(i); ii[2] = SI.getZ(i); ii[3] = SI.getW(i); let k = 0; for (let j = 1; j < 4; j++) if (w[j] > w[k]) k = j; dom.push(i, ii[k]); cu[ii[k]]++ }
        let best = 0; for (let i = 1; i < nb; i++) if (cu[i] > cu[best]) best = i;
        // K: espacio de enlace -> marco del objeto. La rotación se ajusta a ejes para ignorar la animación del momento
        const K = new M4().copy(inv).multiply(s.skeleton.bones[best].matrixWorld).multiply(s.skeleton.boneInverses[best]); ajustarEjes(K);
        const Ki = K.clone().invert();
        s.skeleton.bones.forEach((b, i) => { if (!Kinv.has(b)) { Kinv.set(b, Ki); invs.set(b, s.skeleton.boneInverses[i]); M.nodos[idx.get(b)].org.setFromMatrixPosition(m1.copy(K).multiply(m2.copy(s.skeleton.boneInverses[i]).invert())) } });
        if (sinPelo.length && !sinPelo.includes(s)) continue;
        const KB = K.clone().multiply(s.bindMatrix);
        for (let i = 0; i < dom.length; i += 2) { a1.fromBufferAttribute(P, dom[i]).applyMatrix4(KB); const ni = idx.get(s.skeleton.bones[dom[i + 1]]); if (ni != null) M.mu.push({ x: a1.x, y: a1.y, z: a1.z, i: ni }) }
      }
      for (const r of M.nodos) if (!huesos.has(r.n)) sacarMalla(r, inv, M);
      anclar = (i, p) => { const b = M.nodos[i].n; if (!Kinv.has(b)) return p.clone().applyMatrix4(m1.copy(inv).multiply(b.matrixWorld).invert()); return p.clone().applyMatrix4(Kinv.get(b)).applyMatrix4(invs.get(b)) };
    } else {
      const giros = legs ? legs.map(l => l.rotation.clone()) : []; if (legs) legs.forEach(l => l.rotation.set(0, 0, 0)); o.updateMatrixWorld(true);
      o.traverse(n => { if (n !== o && (n.isMesh || n.isSprite)) { const r = nodo(n); if (legs) { let p = n; while (p && p !== o) { const k = legs.indexOf(p); if (k >= 0) r.pata = k; p = p.parent } } sacarMalla(r, inv, M) } });
      const locs = M.nodos.map(r => new M4().copy(inv).multiply(r.n.matrixWorld).invert());
      anclar = (i, p) => p.clone().applyMatrix4(locs[i]);
      if (legs) { M.piv = legs.map(l => new V3().setFromMatrixPosition(m1.copy(inv).multiply(l.matrixWorld))); legs.forEach((l, i) => l.rotation.copy(giros[i])) }
      o.updateMatrixWorld(true);
    }
    if (!M.mu.length) return null;
    M.nodos.forEach(r => { const p = r.n.parent; r.padre = p && idx.has(p) ? idx.get(p) : -1 });
    M.libres = [...new Set(M.nodos.filter(r => r.padre < 0).map(r => r.n.parent))]; M.firma = M.libres.map(() => new Float64Array(16));
    // centro de lo que mueve cada nodo
    for (const p of M.mu) { const r = M.nodos[p.i]; r.c.x += p.x; r.c.y += p.y; r.c.z += p.z; r.num++ }
    for (const r of M.nodos) r.num ? r.c.multiplyScalar(1 / r.num) : r.c.copy(r.org);
    let y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of M.mu) { y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z) }
    const alto = y1 - y0, tipo = o.userData && o.userData.tipo;
    M.bip = tipo === 'persona' || (tipo === 'animal' ? false : legs ? legs.length === 2 : (z1 - z0) < alto * .42);
    M.mu.forEach(p => p.y -= y0); for (const r of M.nodos) { r.c.y -= y0; r.org.y -= y0 } if (M.piv) M.piv.forEach(p => p.y -= y0);
    const anc = (i, p) => ({ i, l: anclar(i, new V3(p.x, p.y + y0, p.z)) });
    // pies: puntos más bajos, por cuadrantes
    const bajos = M.mu.filter(p => p.y < alto * .06); let bz0 = 1e9, bz1 = -1e9; for (const p of bajos) { bz0 = Math.min(bz0, p.z); bz1 = Math.max(bz1, p.z) } const zm = (bz0 + bz1) / 2;
    const pies = []; for (const del of M.bip ? [0] : [1, 0]) for (const sx of [-1, 1]) { const L = bajos.filter(p => p.x * sx > 0 && (M.bip || (p.z > zm) === !!del)); if (!L.length) continue; const c = new V3(), cn = new Map(); for (const p of L) { c.add(p); cn.set(p.i, (cn.get(p.i) || 0) + 1) } c.multiplyScalar(1 / L.length); c.y = 0; pies.push({ sx, del, p: c, i: [...cn].sort((a, b) => b[1] - a[1])[0][0] }) }
    const media = d => { const L = pies.filter(p => p.del === d); return L.reduce((s, p) => s + p.p.z, 0) / Math.max(1, L.length) }, zf = media(1), zr = media(0);
    // altura de la panza
    let panza = alto * .5; if (!M.bip) { const a = lerp(zr, zf, .3), b = lerp(zr, zf, .7), Y = M.mu.filter(p => p.z > a && p.z < b && Math.abs(p.x) < alto * .12).map(p => p.y); if (Y.length > 4) panza = pct(Y, .06) }
    const cruz = M.bip ? alto * .82 : pct(M.mu.filter(p => p.z > lerp(zr, zf, .2) && p.z < lerp(zr, zf, .8)).map(p => p.y), .97); M.alto = alto; M.panza = panza; M.cruz = cruz;
    // --- extremidades ---
    if (legs && M.piv) {
      legs.forEach((l, k) => {
        const hip = M.piv[k], mios = []; M.nodos.forEach((r, i) => { if (r.pata === k) mios.push(i) }); if (!mios.length) return;
        const ref = mios[0]; for (const i of mios) M.nodos[i].seg = M.nodos[i].c.y > hip.y * .5 ? 100 + k * 2 : 101 + k * 2;
        cadena({ hip, rod: new V3(hip.x, hip.y * .47, hip.z), pie: new V3(hip.x, 0, hip.z), ref, rr: ref, rp: ref, del: !M.bip && hip.z > zm ? 1 : 0, sx: Math.sign(hip.x) || 1, k });
      });
    } else {
      const usados = new Set(), lim = M.bip ? alto * .5 : panza + (cruz - panza) * .22;
      pies.forEach((f, k) => {
        const mios = []; M.nodos.forEach((r, i) => {
          if (!r.num || usados.has(i) || !r.n.isBone || RE.cola.test(r.n.name) || RE.cabeza.test(r.n.name)) return;
          if (r.c.y < lim && r.c.x * f.sx > 0 && (M.bip || Math.abs(r.c.z - f.p.z) < Math.abs(zf - zr) * .5)) mios.push(i)
        });
        if (!mios.length) return; mios.forEach(i => usados.add(i)); extremidad(mios, f.p, f.i, f.del, f.sx, k);
      });
      if (M.bip) for (const sx of [-1, 1]) { // brazos
        const ix = []; M.nodos.forEach((r, i) => { if (r.num && r.n.isBone && !usados.has(i) && r.c.y > alto * .3 && r.c.y < alto * .9 && r.c.x * sx > alto * .105) ix.push(i) }); if (!ix.length) continue;
        let mano = null, md = -1; const base = M.nodos[ix.slice().sort((a, b) => Math.abs(M.nodos[a].org.x) - Math.abs(M.nodos[b].org.x))[0]].org;
        for (const p of M.mu) if (ix.includes(p.i)) { const d = Math.hypot(p.x - base.x, p.y - base.y, p.z - base.z); if (d > md) { md = d; mano = p } }
        ix.forEach(i => usados.add(i)); extremidad(ix, new V3(mano.x, mano.y, mano.z), mano.i, 2, sx, 10 + sx);
      }
    }
    function extremidad(mios, pie, ip, del, sx, k) {
      let h = mios[0]; const dp = i => M.nodos[i].org.distanceTo(pie); for (const i of mios) if (dp(i) > dp(h)) h = i;
      const hip = M.nodos[h].org.clone(), tot = hip.distanceTo(pie); let r = -1, br = .26;
      for (const i of mios) if (i !== h) { const f = M.nodos[i].org.distanceTo(hip) / tot, e = Math.abs(f - .5); if (e < br) { br = e; r = i } }
      const recta = r < 0, rod = recta ? hip.clone().lerp(pie, .5) : M.nodos[r].org.clone(), drod = rod.distanceTo(hip);
      for (const i of mios) M.nodos[i].seg = (!recta && (i === r || M.nodos[i].org.distanceTo(hip) >= drod * .98)) ? 101 + k * 2 : 100 + k * 2;
      cadena({ hip, rod, pie, ref: h, rr: recta ? h : r, rp: ip, del, sx, k, recta });
    }
    function cadena(c) {
      const C = { k: c.k, del: c.del, sx: c.sx, cl: M.bip ? (c.del === 2 ? 0 : 1) : (c.del ? 0 : 1), recta: !!c.recta, hipR: c.hip.clone(), rodR: c.rod.clone(), pieR: c.pie.clone(), aH: anc(c.ref, c.hip), aR: anc(c.rr, c.rod), aP: anc(c.rp, c.pie), hip: new V3(), Ls: 1, Li: 1, plan: new V3(), paso: -1, ini: new V3(), gu: new V3(), col: false, brazo: c.del === 2 };
      const u = a1.copy(c.rod).sub(c.hip).normalize(); C.sag0 = C.brazo ? 0 : Math.atan2(u.z, -u.y); const v = a2.copy(c.pie).sub(c.rod).normalize(); C.fl0 = C.brazo ? 0 : giro(Math.atan2(v.z, -v.y) - C.sag0);
      const atras = M.bip ? !C.brazo : C.del; C.f0 = C.brazo ? -.1 : atras ? -2.1 : -.15; C.f1 = C.brazo ? 2.2 : atras ? .1 : 1.5; M.cad.push(C);
    }
    M.cad.forEach((c, i) => { for (const r of M.nodos) { if (r.seg === 100 + c.k * 2) r.fin = 4 + 2 * i; if (r.seg === 101 + c.k * 2) r.fin = 5 + 2 * i } });
    for (const r of M.nodos) r.seg = r.fin == null ? -1 : r.fin;
    // --- cabeza y cuello ---
    const libre = r => r.seg < 0, zH = M.bip ? 0 : M.cad.filter(c => c.del).reduce((s, c) => Math.max(s, c.hipR.z), zf), yT = (panza + cruz) / 2;
    let nb, poll, hoc = null, iC = -1;
    if (M.bip) { nb = new V3(0, alto * .84, 0); poll = new V3(0, alto * .9, 0); hoc = new V3(0, alto * .95, alto * .07) }
    const hc = M.nodos.filter(r => libre(r) && r.n.isBone && RE.cabeza.test(r.n.name));
    if (!M.bip) { let bz = -1e9; for (const p of M.mu) if (libre(M.nodos[p.i]) && p.z > bz && p.y < cruz * 1.6) { bz = p.z; hoc = new V3(0, p.y, p.z); iC = p.i } nb = new V3(0, yT + (cruz - yT) * .25, zH + (cruz - panza) * .12) }
    if (hc.length || (esHueso && !M.bip)) {
      const raizC = hc.length ? hc.reduce((a, r) => desAnc(a.n, r.n) ? r : a) : M.nodos[iC];
      for (const r of M.nodos) if (libre(r) && (r === raizC || desAnc(r.n, raizC.n) || hc.includes(r) || (!r.n.isBone && RE.cabeza.test(r.n.name)))) r.seg = 3;
      poll = raizC.org.clone(); poll.x = 0; const cu = M.nodos.filter(r => libre(r) && r.n.isBone && (RE.cuello.test(r.n.name) || (!M.bip && r.org.z > zH + (poll.z - zH) * .25 && desAnc(raizC.n, r.n))));
      if (cu.length) { cu.sort((a, b) => a.org.distanceTo(poll) - b.org.distanceTo(poll)); nb = cu[cu.length - 1].org.clone(); nb.x = 0; cu.forEach(r => { r.seg = 2; const f = 1 - clamp(r.org.distanceTo(nb) / Math.max(.01, nb.distanceTo(poll)), 0, 1); r.b = 0; r.w = f * .55 }) }
      else nb.lerp(poll, .25);
      M.aPoll = anc(M.nodos.indexOf(raizC), poll);
    } else {
      const largo = !M.bip && M.nodos.some(r => libre(r) && r.n.isMesh && r.c.y > cruz * 1.12), d = new V3().copy(hoc).sub(nb), dl = d.lengthSq();
      for (const r of M.nodos) if (libre(r) && r.num) { if (M.bip) { if (r.c.y > alto * .83 && Math.abs(r.c.x) < alto * .12) r.seg = 3 } else if (largo) { const t = ((r.c.y - nb.y) * d.y + (r.c.z - nb.z) * d.z) / dl; if (t > .45) r.seg = 3; else if (t > .1 && r.c.z > zH * .7) { r.seg = 2; r.b = 0; r.w = .35 } } else if (r.c.z > zH + .15 * (hoc.z - zH)) r.seg = 3 }
      if (!M.bip) { poll = largo ? nb.clone().lerp(hoc, .55) : new V3(0, lerp(nb.y, hoc.y, .2), zH + .22 * (hoc.z - zH)); if (largo) poll.y += alto * .03; else nb.lerp(poll, -.35) }
      M.aPoll = anc(Math.max(0, M.nodos.findIndex(r => r.seg === 3)), poll);
    }
    if (nb.distanceTo(poll) < .05 * alto) nb.copy(poll).add(M.bip ? a1.set(0, -.06 * alto, 0) : a1.set(0, -.02 * alto, -.09 * alto));
    M.nbR = nb; M.pollR = poll; M.hocR = hoc;
    // cuernas: los puntos más altos de la cabeza
    let cy = -1, cx = 0, cz = 0; for (const p of M.mu) if (M.nodos[p.i].seg === 3 && p.y > cy) { cy = p.y; cx = Math.abs(p.x); cz = p.z } M.cuerna = !M.bip && cy > poll.y + alto * .2 ? new V3(Math.max(cx, .12), cy, cz) : null;
    // --- tronco: pecho/grupa mezclados según su posición ---
    const A = M.bip ? alto * .78 : zH, B = M.bip ? alto * .53 : Math.min(zr, M.cad.filter(c => !c.del).reduce((s, c) => Math.min(s, c.hipR.z), 1e9)); M.ejeA = A; M.ejeB = B;
    for (const r of M.nodos) if (r.seg < 0) { r.seg = 0; r.b = 1; r.w = RE.cola.test(r.n.name) ? 1 : suave((A - (M.bip ? r.c.y : r.c.z)) / (A - B)) }
    // --- anillos de choque del tronco ---
    const tr = M.mu.filter(p => M.nodos[p.i].seg < 2); M.anillos = [];
    for (let k = 0; k < 3; k++) {
      const e = lerp(A, B, k / 2), tol = Math.abs(A - B) * .22;
      if (M.bip) { const r = alto * .06, w = alto * (k === 1 ? .085 : .1); M.anillos.push({ r, p: [new V3(-w + r * .3, e, 0), new V3(w - r * .3, e, 0), new V3(0, e, -alto * .035)] }); continue }
      const L = tr.filter(p => Math.abs(p.z - e) < tol && p.y > panza * .9), ok = L.length > 5, w = ok ? pct(L.map(p => Math.abs(p.x)), .9) : alto * .16, t = ok ? pct(L.map(p => p.y), .95) : cruz, b = ok ? Math.max(panza * .95, pct(L.map(p => p.y), .05)) : panza;
      const r = Math.max(.04, Math.min(w, (t - b) / 2) * .62); M.anillos.push({ r, p: [new V3(-Math.max(w - r, w * .3), lerp(b, t, .36), e), new V3(Math.max(w - r, w * .3), lerp(b, t, .36), e), new V3(0, t - r, e)] });
    }
    M.cFR = new V3(); M.cRR = new V3(); if (M.bip) { M.cFR.set(0, A, 0); M.cRR.set(0, B, 0) } else { M.cFR.set(0, yT, A); M.cRR.set(0, yT, B) }
    // línea del lomo (para la crin erizada)
    if (!M.bip) { M.lomo = []; for (let k = 0; k <= 8; k++) { const e = lerp(B * .8, lerp(A, poll.z, .75), k / 8); let y = 0; for (const p of M.mu) { const s = M.nodos[p.i].seg; if (s < 3 && Math.abs(p.z - e) < alto * .09 && Math.abs(p.x) < alto * .12 && p.y > y) y = p.y } M.lomo.push(new V3(0, y || cruz, e)) } }
    M.ancho = M.anillos[0].p[1].x + M.anillos[0].r; M.largo = z1 - z0; M.rc = M.bip ? alto * .06 : clamp(M.ancho * .42, .03, .16);
    M.mu = null;
    const C = M.cad.length; M.S = []; M.S0 = []; for (let i = 0; i < 4 + 2 * C; i++) { M.S.push(new M4()); M.S0.push(new M4()) }
    M.A = pose(C); M.B = pose(C); M.G = pose(C); M.nb = new V3().copy(nb).sub(M.cFR); M.p0 = new V3(); M.q0 = new Q4(); M.s0 = new V3(); M.suelto = true; M.hoc = new V3().copy(hoc).sub(poll); M.Ln = nb.distanceTo(poll);
    return M;
  }
  function desAnc(n, a) { let p = n.parent; while (p) { if (p === a) return true; p = p.parent } return false }
  function pose(C) { return { cF: new V3(), qF: new Q4(), cR: new V3(), qR: new Q4(), poll: new V3(), qH: new Q4(), kn: Array.from({ length: C }, () => new V3()), ft: Array.from({ length: C }, () => new V3()) } }
  function copiaPose(a, b) { a.cF.copy(b.cF); a.qF.copy(b.qF); a.cR.copy(b.cR); a.qR.copy(b.qR); a.poll.copy(b.poll); a.qH.copy(b.qH); for (let i = 0; i < a.kn.length; i++) { a.kn[i].copy(b.kn[i]); a.ft[i].copy(b.ft[i]) } }
  function ajustarEjes(K) { const e = K.elements, t = [e[12], e[13], e[14]], s = Math.cbrt(Math.abs(K.determinant())), R = [], us = new Set(); for (let c = 0; c < 3; c++) { let b = 0; for (let k = 1; k < 3; k++) if (Math.abs(e[c * 4 + k]) > Math.abs(e[c * 4 + b])) b = k; us.add(b); R.push([b, Math.sign(e[c * 4 + b])]) } if (us.size < 3) return; for (let c = 0; c < 3; c++) for (let k = 0; k < 3; k++) e[c * 4 + k] = k === R[c][0] ? R[c][1] * s : 0; e[12] = t[0]; e[13] = t[1]; e[14] = t[2] }
  function sacarMalla(r, inv, M) { const i = M.nodos.indexOf(r), g = r.n.geometry, P = g && g.attributes && g.attributes.position; m1.copy(inv).multiply(r.n.matrixWorld); r.org.setFromMatrixPosition(m1); if (!P || r.n.isSprite) return; const salto = Math.max(1, Math.floor(P.count / 60)); for (let k = 0; k < P.count; k += salto) { a1.fromBufferAttribute(P, k).applyMatrix4(m1); M.mu.push({ x: a1.x, y: a1.y, z: a1.z, i }) } }
  function modelo(o) { if (!o) return null; let M = modelos.get(o); if (M === undefined) { try { M = analizar(o) } catch (e) { console.warn('fisica: modelo no reconocido', e); M = null } modelos.set(o, M) } return M }

  // =====================================================================================================
  // 2. POSE: captura de la animación y escritura de los segmentos
  // =====================================================================================================
  function marco(S, p, q, dir, brazo) { // y = dirección del segmento, x = lado del cuerpo
    b2.copy(dir).normalize(); b1.set(brazo ? 0 : 1, 0, brazo ? 1 : 0).applyQuaternion(q); b1.addScaledVector(b2, -b1.dot(b2)); if (b1.lengthSq() < 1e-4) { b1.set(brazo ? 1 : 0, 0, brazo ? 0 : 1).applyQuaternion(q); b1.addScaledVector(b2, -b1.dot(b2)) } b1.normalize(); b3.crossVectors(b1, b2); S.makeBasis(b1, b2, b3).setPosition(p);
  }
  function segmentos(M, P, S) {
    S[0].compose(P.cF, P.qF, UNO); S[1].compose(P.cR, P.qR, UNO);
    a1.copy(M.nb).applyQuaternion(P.qF).add(P.cF); marco(S[2], a1, P.qF, a2.copy(P.poll).sub(a1)); S[3].compose(P.poll, P.qH, UNO);
    for (let i = 0; i < M.cad.length; i++) {
      const C = M.cad[i], q = C.cl ? P.qR : P.qF; a1.copy(C.hip).applyQuaternion(q).add(C.cl ? P.cR : P.cF);
      marco(S[4 + 2 * i], a1, q, a2.copy(C.recta ? P.ft[i] : P.kn[i]).sub(a1), C.brazo); marco(S[5 + 2 * i], P.kn[i], q, a2.copy(P.ft[i]).sub(P.kn[i]), C.brazo);
    }
  }
  const ancla = (M, v, a) => v.copy(a.l).applyMatrix4(M.nodos[a.i].W0);
  function capturar(M) { // lee la pose animada actual en M.A y guarda los desfases de cada hueso
    for (const r of M.nodos) if (!r.n.matrixAutoUpdate) { r.n.matrixAutoUpdate = true; r.n.updateMatrix() }
    M.o.updateWorldMatrix(true, false); M.o.updateMatrixWorld(true); M.o.matrixWorld.decompose(M.p0, M.q0, M.s0);
    for (const r of M.nodos) r.W0.copy(r.n.matrixWorld);
    const P = M.A; P.qF.copy(M.q0); P.qR.copy(M.q0); P.qH.copy(M.q0); P.cF.copy(M.cFR).applyQuaternion(M.q0).add(M.p0); P.cR.copy(M.cRR).applyQuaternion(M.q0).add(M.p0);
    ancla(M, P.poll, M.aPoll); q1.copy(M.q0).invert();
    for (let i = 0; i < M.cad.length; i++) { const C = M.cad[i]; ancla(M, a3, C.aH); C.hip.copy(a3).sub(C.cl ? P.cR : P.cF).applyQuaternion(q1); ancla(M, P.kn[i], C.aR); ancla(M, P.ft[i], C.aP); C.Ls = Math.max(.02, a3.distanceTo(P.kn[i])); C.Li = Math.max(.02, P.kn[i].distanceTo(P.ft[i])) }
    segmentos(M, P, M.S0);
    for (const S of M.S0) S.invert();
    for (const r of M.nodos) { r.Oa.multiplyMatrices(M.S0[r.seg], r.W0); if (r.b >= 0) r.Ob.multiplyMatrices(M.S0[r.b], r.W0) }
    M.suelto = false;
  }
  function escribir(M) { // S -> matrices de los nodos
    for (const p of M.libres) p.updateWorldMatrix(true, false);
    for (let k = 0; k < M.nodos.length; k++) {
      const r = M.nodos[k]; r.W.multiplyMatrices(M.S[r.seg], r.Oa);
      if (r.b >= 0 && r.w > 0) { m1.multiplyMatrices(M.S[r.b], r.Ob); const e = r.W.elements, f = m1.elements; for (let i = 0; i < 16; i++) e[i] += (f[i] - e[i]) * r.w }
      m2.copy(r.padre >= 0 ? M.nodos[r.padre].W : r.n.parent.matrixWorld).invert(); r.n.matrix.multiplyMatrices(m2, r.W); r.n.matrixAutoUpdate = false; r.n.matrixWorldNeedsUpdate = true;
    }
    for (let i = 0; i < M.libres.length; i++) M.firma[i].set(M.libres[i].matrixWorld.elements);
    if (M.crin && M.crin.visible) { m2.copy(M.o.matrixWorld).invert(); M.crin.matrix.multiplyMatrices(m2, M.S[0]); M.crin.matrixWorldNeedsUpdate = true }
  }
  function movido(M) { for (let i = 0; i < M.libres.length; i++) { const p = M.libres[i]; p.updateWorldMatrix(true, false); const e = p.matrixWorld.elements, f = M.firma[i]; for (let k = 0; k < 16; k++) if (Math.abs(e[k] - f[k]) > 1e-5) return true } return false }
  function soltar(M) { if (M.crin) M.crin.visible = false; if (M.suelto) return; for (const r of M.nodos) r.n.matrixAutoUpdate = r.auto; M.suelto = true }
  // rodilla por cinemática inversa, doblando hacia donde ya doblaba
  function rodilla(M, P, i) {
    const C = M.cad[i], q = C.cl ? P.qR : P.qF; a1.copy(C.hip).applyQuaternion(q).add(C.cl ? P.cR : P.cF); a2.copy(P.ft[i]).sub(a1); let d = a2.length(); const mx = (C.Ls + C.Li) * .998, mn = Math.abs(C.Ls - C.Li) + .02;
    if (d > mx) { a2.multiplyScalar(mx / d); P.ft[i].copy(a1).add(a2); d = mx } else if (d < mn) { d = Math.max(d, 1e-4); a2.multiplyScalar(mn / d); P.ft[i].copy(a1).add(a2); d = mn }
    a2.multiplyScalar(1 / d); const x = (C.Ls * C.Ls - C.Li * C.Li + d * d) / (2 * d), h = Math.sqrt(Math.max(0, C.Ls * C.Ls - x * x));
    a3.copy(P.kn[i]).sub(a1); a3.addScaledVector(a2, -a3.dot(a2)); a4.set(0, 0, (M.bip ? !C.brazo : C.del) ? 1 : -1).applyQuaternion(q); a4.addScaledVector(a2, -a4.dot(a2)).normalize(); if (a3.lengthSq() < 1e-5) a3.copy(a4); else a3.normalize().addScaledVector(a4, .6); a3.normalize();
    P.kn[i].copy(a1).addScaledVector(a2, x).addScaledVector(a3, h);
  }

  // =====================================================================================================
  // 3. MUÑECO DE TRAPO: partículas (PBD) con tres piezas rígidas (pecho, grupa, cabeza) y patas articuladas
  // =====================================================================================================
  const PASO = 1 / 180, ITER = 4, G = 9.81, cuerpos = new Map(), vivos = new Map();
  // índices: 0-2 pecho, 3-5 centro, 6-8 grupa, 9 arranque del cuello, 10 nuca, 11 hocico, 12-13 sienes o cuernas, 14+3i cadera, rodilla, pie
  function crearCuerpo(M) {
    const n = 14 + 3 * M.cad.length, c = { M, n, X: new Float64Array(n * 3), P: new Float64Array(n * 3), V: new Float64Array(n * 3), w: new Float64Array(n), r: new Float64Array(n), gh: new Float64Array(n), gn: new Float64Array(n * 3), toca: new Uint8Array(n), cl: [], t: 0, ac: 0, np: 0, quieto: 0, dormido: false, vivo: false, tono: 0, lado: 1, des: new V3(), desT: 0, suelo: 0, charco: 0, esp: 0, dur: 1, qo: new Q4(), dn: new V3(), dF: new V3(), dR: new V3(), dH: new V3(), Ln: 1, vmax: 0 };
    for (let k = 0; k < 3; k++) for (let j = 0; j < 3; j++) { c.r[k * 3 + j] = M.anillos[k].r; c.w[k * 3 + j] = 1 }
    c.w[9] = 1.4; c.r[9] = M.anillos[0].r * .7; c.w[10] = 3; c.r[10] = M.rc; c.w[11] = 4; c.r[11] = M.rc * .55; c.w[12] = c.w[13] = 4; c.r[12] = c.r[13] = M.cuerna ? .03 : M.rc * .6;
    M.cad.forEach((C, i) => { const b = 14 + 3 * i; c.w[b] = 1.5; c.r[b] = M.ancho * .2; c.w[b + 1] = 5; c.r[b + 1] = clamp(M.alto * .03, .02, .05); c.w[b + 2] = 8; c.r[b + 2] = clamp(M.alto * .018, .015, .035) }); c.r0 = Float64Array.from(c.r);
    const grupo = ix => ({ ix, m: ix.map(i => 1 / c.w[i]), re: new Float64Array(ix.length * 3), q: new Q4(), c: new V3(), M: 0 });
    const ifr = [0, 1, 2, 3, 4, 5, 9], ir = [3, 4, 5, 6, 7, 8]; M.cad.forEach((C, i) => (C.cl ? ir : ifr).push(14 + 3 * i)); c.cl = [grupo(ifr), grupo(ir), grupo([10, 11, 12, 13])];
    return c;
  }
  const pon = (A, i, v) => { A[i * 3] = v.x; A[i * 3 + 1] = v.y; A[i * 3 + 2] = v.z }, sac = (v, A, i) => v.set(A[i * 3], A[i * 3 + 1], A[i * 3 + 2]);
  function iniciar(c) { // coloca las partículas en la pose animada actual
    const M = c.M; capturar(M); const X = c.X, W = v => a5.copy(v).applyQuaternion(M.q0).add(M.p0);
    for (let k = 0; k < 3; k++) for (let j = 0; j < 3; j++) pon(X, k * 3 + j, W(M.anillos[k].p[j]));
    pon(X, 9, W(M.nbR)); const P = M.A; pon(X, 10, P.poll);
    const rel = (i, x, y, z) => pon(X, i, a5.set(x, y, z).applyQuaternion(M.q0).add(P.poll)); rel(11, M.hoc.x, M.hoc.y, M.hoc.z);
    for (const s of [0, 1]) { const sx = s ? 1 : -1; M.cuerna ? rel(12 + s, sx * M.cuerna.x, M.cuerna.y - M.pollR.y, M.cuerna.z - M.pollR.z) : rel(12 + s, sx * M.rc * .75, M.rc * .6, M.rc * .3) }
    M.cad.forEach((C, i) => { const b = 14 + 3 * i; pon(X, b, a5.copy(C.hip).applyQuaternion(M.q0).add(C.cl ? P.cR : P.cF)); pon(X, b + 1, P.kn[i]); pon(X, b + 2, P.ft[i]) });
    c.Ln = Math.max(.03, sac(a1, X, 10).distanceTo(sac(a2, X, 9))); q1.copy(M.q0).invert(); c.dn.copy(a1).sub(a2).applyQuaternion(q1).normalize();
    for (const g of c.cl) { let m = 0; g.c.set(0, 0, 0); g.ix.forEach((i, k) => { g.c.addScaledVector(sac(a1, X, i), g.m[k]); m += g.m[k] }); g.M = m; g.c.multiplyScalar(1 / m); g.ix.forEach((i, k) => { sac(a1, X, i).sub(g.c).applyQuaternion(q1); g.re[k * 3] = a1.x; g.re[k * 3 + 1] = a1.y; g.re[k * 3 + 2] = a1.z }); g.q.copy(M.q0) }
    c.dF.copy(P.cF).sub(c.cl[0].c).applyQuaternion(q1); c.dR.copy(P.cR).sub(c.cl[1].c).applyQuaternion(q1);
    c.V.fill(0); c.P.set(X); c.t = c.ac = c.np = c.quieto = c.vmax = 0; c.dormido = false; c.toca.fill(0); c.suelo = 0; c.golpe = false;
    // nada empieza enterrado: baja el radio de choque de lo que ya esté tocando (pies)
    planos(c); for (let i = 0; i < c.n; i++) { const d = altura(c, i); if (d < c.r[i]) c.r[i] = Math.max(.008, d) }
  }
  function planos(c) { const e = .12, X = c.X; for (let i = 0; i < c.n; i++) { const x = X[i * 3], z = X[i * 3 + 2], h = H(x, z); const nx = h - H(x + e, z), nz = h - H(x, z + e), l = Math.hypot(nx, e, nz); c.gn[i * 3] = nx / l; c.gn[i * 3 + 1] = e / l; c.gn[i * 3 + 2] = nz / l; c.gh[i] = (nx * x + e * h + nz * z) / l } }
  const altura = (c, i) => c.X[i * 3] * c.gn[i * 3] + c.X[i * 3 + 1] * c.gn[i * 3 + 1] + c.X[i * 3 + 2] * c.gn[i * 3 + 2] - c.gh[i];
  function ajustar(c, g, k) { // ajuste de forma: rotación óptima (Müller 2016) con arranque en la anterior
    const X = c.X, n = g.ix.length; let cx = 0, cy = 0, cz = 0; for (let j = 0; j < n; j++) { const i = g.ix[j] * 3, m = g.m[j]; cx += X[i] * m; cy += X[i + 1] * m; cz += X[i + 2] * m } cx /= g.M; cy /= g.M; cz /= g.M; g.c.set(cx, cy, cz);
    let A00 = 0, A01 = 0, A02 = 0, A10 = 0, A11 = 0, A12 = 0, A20 = 0, A21 = 0, A22 = 0;
    for (let j = 0; j < n; j++) { const i = g.ix[j] * 3, m = g.m[j], x = (X[i] - cx) * m, y = (X[i + 1] - cy) * m, z = (X[i + 2] - cz) * m, a = g.re[j * 3], b = g.re[j * 3 + 1], d = g.re[j * 3 + 2]; A00 += x * a; A01 += x * b; A02 += x * d; A10 += y * a; A11 += y * b; A12 += y * d; A20 += z * a; A21 += z * b; A22 += z * d }
    for (let it = 0; it < 3; it++) {
      b1.set(1, 0, 0).applyQuaternion(g.q); b2.set(0, 1, 0).applyQuaternion(g.q); b3.set(0, 0, 1).applyQuaternion(g.q);
      const ox = b1.y * A20 - b1.z * A10 + b2.y * A21 - b2.z * A11 + b3.y * A22 - b3.z * A12, oy = b1.z * A00 - b1.x * A20 + b2.z * A01 - b2.x * A21 + b3.z * A02 - b3.x * A22, oz = b1.x * A10 - b1.y * A00 + b2.x * A11 - b2.y * A01 + b3.x * A12 - b3.y * A02;
      const s = 1 / (Math.abs(b1.x * A00 + b1.y * A10 + b1.z * A20 + b2.x * A01 + b2.y * A11 + b2.z * A21 + b3.x * A02 + b3.y * A12 + b3.z * A22) + 1e-9), w = Math.hypot(ox, oy, oz) * s; if (w < 1e-7) break; b4.set(ox * s / w, oy * s / w, oz * s / w); g.q.premultiply(q4.setFromAxisAngle(b4, w)).normalize();
    }
    meta(c, g, g.q, k);
  }
  function meta(c, g, q, k) { const X = c.X; for (let j = 0; j < g.ix.length; j++) { const i = g.ix[j] * 3; b4.set(g.re[j * 3], g.re[j * 3 + 1], g.re[j * 3 + 2]).applyQuaternion(q); X[i] += (g.c.x + b4.x - X[i]) * k; X[i + 1] += (g.c.y + b4.y - X[i + 1]) * k; X[i + 2] += (g.c.z + b4.z - X[i + 2]) * k } }
  function limGiro(c, A, B, max) { q1.copy(A.q).invert().multiply(B.q); if (q1.w < 0) q1.set(-q1.x, -q1.y, -q1.z, -q1.w); const an = 2 * Math.acos(clamp(q1.w, -1, 1)); if (an <= max) return; q2.copy(IDQ).slerp(q1, max / an); q3.copy(A.q).multiply(q2); const k = A.M / (A.M + B.M); q4.copy(B.q).slerp(q3, k * .6); meta(c, B, q4, .5); q2.invert(); q3.copy(B.q).multiply(q2); q4.copy(A.q).slerp(q3, (1 - k) * .6); meta(c, A, q4, .5) }
  function dist(c, i, j, L) { const X = c.X, a = i * 3, b = j * 3, dx = X[b] - X[a], dy = X[b + 1] - X[a + 1], dz = X[b + 2] - X[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, s = (d - L) / d / (c.w[i] + c.w[j]), u = s * c.w[i], v = s * c.w[j]; X[a] += dx * u; X[a + 1] += dy * u; X[a + 2] += dz * u; X[b] -= dx * v; X[b + 1] -= dy * v; X[b + 2] -= dz * v }
  // unión de la cadera: la pata tira del tronco, pero casi no lo sostiene (un animal muerto no se apoya)
  function cadera(c, i, L, ap) { const X = c.X, a = i * 3, b = a + 3, dx = X[b] - X[a], dy = X[b + 1] - X[a + 1], dz = X[b + 2] - X[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, wi = d < L ? c.w[i] * ap : c.w[i], s = (d - L) / d / (wi + c.w[i + 1]), u = s * wi, v = s * c.w[i + 1]; X[a] += dx * u; X[a + 1] += dy * u; X[a + 2] += dz * u; X[b] -= dx * v; X[b + 1] -= dy * v; X[b + 2] -= dz * v }
  function exacta(c, i, L) { const X = c.X, u = i * 3, v = u + 3, dx = X[v] - X[u], dy = X[v + 1] - X[u + 1], dz = X[v + 2] - X[u + 2], f = L / (Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6); X[v] = X[u] + dx * f; X[v + 1] = X[u + 1] + dy * f; X[v + 2] = X[u + 2] + dz * f }
  function haciaDir(c, i, j, L, d, k, ap = 1) { // lleva j hacia i + d·L repartiendo según las masas
    const X = c.X, a = i * 3, b = j * 3, wi = c.w[i] * ap, s = k / (wi + c.w[j]), u = s * wi, v = s * c.w[j], ex = X[a] + d.x * L - X[b], ey = X[a + 1] + d.y * L - X[b + 1], ez = X[a + 2] + d.z * L - X[b + 2]; X[b] += ex * v; X[b + 1] += ey * v; X[b + 2] += ez * v; X[a] -= ex * u; X[a + 1] -= ey * u; X[a + 2] -= ez * u }
  const dirDe = (out, lat, sag, sx) => { const k = Math.cos(lat); return out.set(sx * Math.sin(lat), -k * Math.cos(sag), k * Math.sin(sag)) };
  function pata(c, i, tono, flojo, ap) {
    const bip = c.M.bip, C = c.M.cad[i], b = 14 + 3 * i, q = c.cl[C.cl].q; q1.copy(q).invert(); const X = c.X;
    a1.set(X[b * 3 + 3] - X[b * 3], X[b * 3 + 4] - X[b * 3 + 1], X[b * 3 + 5] - X[b * 3 + 2]).applyQuaternion(q1).normalize(); a2.set(X[b * 3 + 6] - X[b * 3 + 3], X[b * 3 + 7] - X[b * 3 + 4], X[b * 3 + 8] - X[b * 3 + 5]).applyQuaternion(q1).normalize();
    let la = Math.asin(clamp(a1.x * C.sx, -1, 1)), sa = Math.atan2(a1.z, -a1.y); const li = C.brazo ? -.4 : -.85, ls = C.brazo ? 1.5 : .55, rg = C.brazo ? 2.6 : bip ? 1.2 : 1.15;
    let sa2 = clamp(giro(sa - C.sag0), -rg, rg) + C.sag0, la2 = clamp(la, li, ls); if (tono) { sa2 += giro(C.sag0 * .5 - sa2) * tono; la2 -= la2 * tono }
    if (sa2 !== sa || la2 !== la) { dirDe(a3, la2, sa2, C.sx).applyQuaternion(q); haciaDir(c, b, b + 1, C.Ls, a3, .5, ap); la = la2; sa = sa2 }
    if (C.recta) { dirDe(a3, la, sa, C.sx).applyQuaternion(q); haciaDir(c, b + 1, b + 2, C.Li, a3, .6); return }
    const lb = Math.asin(clamp(a2.x * C.sx, -1, 1)), sb = Math.atan2(a2.z, -a2.y), fl = giro(sb - sa - C.fl0); let f2 = clamp(fl, C.f0, C.f1); const l2 = clamp(lb, la - .16, la + .16); if (tono) f2 += ((C.f0 + C.f1) * .16 - f2) * tono; if (flojo && !C.brazo) f2 += ((C.f0 + C.f1) * .85 - f2) * flojo;
    if (f2 !== fl || l2 !== lb) { dirDe(a3, l2, sa + C.fl0 + f2, C.sx).applyQuaternion(q); haciaDir(c, b + 1, b + 2, C.Li, a3, .45) }
  }
  function suelo(c, mu) {
    const X = c.X, P = c.P; for (let i = 0; i < c.n; i++) {
      const k = i * 3, nx = c.gn[k], ny = c.gn[k + 1], nz = c.gn[k + 2], d = c.r[i] - (X[k] * nx + X[k + 1] * ny + X[k + 2] * nz - c.gh[i]); if (d <= 0) continue; c.toca[i] = 1;
      X[k] += nx * d; X[k + 1] += ny * d; X[k + 2] += nz * d; let dx = X[k] - P[k], dy = X[k + 1] - P[k + 1], dz = X[k + 2] - P[k + 2]; const dn = dx * nx + dy * ny + dz * nz; dx -= dn * nx; dy -= dn * ny; dz -= dn * nz; const l = Math.sqrt(dx * dx + dy * dy + dz * dz); if (l < 1e-9) continue; const f = Math.min(1, (i > 13 ? mu * .35 : mu) * d / l); X[k] -= dx * f; X[k + 1] -= dy * f; X[k + 2] -= dz * f;
    }
  }
  function subir(c, i) { const d = c.r[i] - altura(c, i), k = i * 3; if (d > 0) { c.X[k] += c.gn[k] * d; c.X[k + 1] += c.gn[k + 1] * d; c.X[k + 2] += c.gn[k + 2] * d } }
  function frena(c, i) { // topes: ni latigazos de las patas ni rebotes hacia arriba del tronco
    const V = c.V, k = i * 3; if (i < 14) { if (!c.vuelo && V[k + 1] > 1.4) V[k + 1] = 1.4; return } const j = (i - 14) % 3; if (!j) return; const a = (i - j) * 3, x = V[k] - V[a], y = V[k + 1] - V[a + 1], z = V[k + 2] - V[a + 2], s = Math.sqrt(x * x + y * y + z * z), m = 6; let f = .985; if (s > m) f = m / s; V[k] = V[a] + x * f; V[k + 1] = V[a + 1] + y * f; V[k + 2] = V[a + 2] + z * f
  }
  function paso(c) {
    const h = PASO, X = c.X, P = c.P, V = c.V, n = c.n, M = c.M, nc = M.cad.length; if (c.np++ % 3 === 0) planos(c);
    c.t += h; const fin = Math.max(0, c.t - 2.6), am = Math.exp(-h * (.25 + (c.suelo ? 1.5 : 0) + fin * 3.2)), mu = .62 + fin * .5, pq = Math.exp(-h * (.6 + fin * 4));
    // mientras siga de pie y sin fuerza, vence hacia su lado
    b1.set(0, M.bip ? 0 : 1, M.bip ? -1 : 0).applyQuaternion(c.cl[0].q); let pie = !M.bip && !c.vuelo && b1.y > .2 && c.t > .12 && c.t < 3.2 ? -100 * h * c.lado * Math.min(1, b1.y + .3) : 0;
    if (pie) { b3.set(1, 0, 0).applyQuaternion(c.cl[0].q); const vr = ((V[15] - (V[9] + V[12]) / 2) * b3.x + (V[16] - (V[10] + V[13]) / 2) * b3.y + (V[17] - (V[11] + V[14]) / 2) * b3.z) * c.lado / (M.anillos[1].p[2].y - M.anillos[1].p[0].y); pie *= clamp(1 - vr / 3.4, 0, 1) } if (pie) { b2.set(0, 0, 1).applyQuaternion(c.cl[0].q); a4.copy(c.cl[0].c).add(c.cl[1].c).multiplyScalar(.5) }
    if (c.desT > 0) { const k = Math.min(c.desT, h) / c.desT, dx = c.des.x * k, dz = c.des.z * k; for (let i = 0; i < n; i++) { X[i * 3] += dx; X[i * 3 + 2] += dz } c.des.x -= dx; c.des.z -= dz; c.desT -= h; planos(c) }
    for (let i = 0; i < n; i++) {
      const k = i * 3, a = i < 14 ? am : am * pq; V[k] *= a; V[k + 1] = V[k + 1] * a - G * h; V[k + 2] *= a; if (pie) { const x = X[k] - a4.x, y = X[k + 1] - a4.y, z = X[k + 2] - a4.z; V[k] += (b2.y * z - b2.z * y) * pie; V[k + 1] += (b2.z * x - b2.x * z) * pie; V[k + 2] += (b2.x * y - b2.y * x) * pie }
      const s = Math.sqrt(V[k] * V[k] + V[k + 1] * V[k + 1] + V[k + 2] * V[k + 2]); if (s > 15) { const f = 15 / s; V[k] *= f; V[k + 1] *= f; V[k + 2] *= f } P[k] = X[k]; P[k + 1] = X[k + 1]; P[k + 2] = X[k + 2]; X[k] += V[k] * h; X[k + 1] += V[k + 1] * h; X[k + 2] += V[k + 2] * h
    }
    c.toca.fill(0); const tono = c.tono > 0 ? .05 * Math.min(1, c.tono / .2) : .0009; c.tono -= h; const ap = clamp(c.tono * 2, .04, .6), flojo = c.vuelo || c.tono > 0 ? 0 : .025 * Math.max(0, M.bip ? .12 : b1.y);
    for (let it = 0; it < ITER; it++) {
      dist(c, 9, 10, c.Ln); for (let i = 0; i < nc; i++) { const b = 14 + 3 * i, C = M.cad[i]; cadera(c, b, C.Ls, ap); dist(c, b + 1, b + 2, C.Li); pata(c, i, tono, flojo, ap) }
      // cuello: cono alrededor de su dirección natural
      sac(a1, X, 10).sub(sac(a2, X, 9)).normalize(); a3.copy(c.dn).applyQuaternion(c.cl[0].q); const an = Math.acos(clamp(a1.dot(a3), -1, 1)), mx = M.bip ? .7 : .85; if (an > mx) { a1.lerp(a3, 1 - mx / an).normalize(); haciaDir(c, 9, 10, c.Ln, a1, .4) }
      ajustar(c, c.cl[0], .95); ajustar(c, c.cl[1], .95); ajustar(c, c.cl[2], 1); limGiro(c, c.cl[0], c.cl[2], .75); limGiro(c, c.cl[0], c.cl[1], .4);
      suelo(c, mu);
    }
    for (let i = 0; i < nc; i++) { const b = 14 + 3 * i, C = M.cad[i]; for (let j = 0; j < 3; j++) { exacta(c, b, C.Ls); exacta(c, b + 1, C.Li); if (j < 2) { subir(c, b + 1); subir(c, b + 2) } } } // las patas no se estiran
    let mv = 0, to = 0, vn = 0; for (let i = 0; i < n; i++) { const k = i * 3; vn = Math.min(vn, V[k + 1]); V[k] = (X[k] - P[k]) / h; V[k + 1] = (X[k + 1] - P[k + 1]) / h; V[k + 2] = (X[k + 2] - P[k + 2]) / h; frena(c, i); const s = V[k] * V[k] + V[k + 1] * V[k + 1] + V[k + 2] * V[k + 2]; if (s > mv) mv = s; if (i < 10 || (i > 13 && (i - 14) % 3 === 0)) to |= c.toca[i] }
    c.suelo = to; if (to) { c.vuelo = false; if (!c.golpe) { c.golpe = true; c.avisaCaida = clamp(-vn / 4, .2, 1.5) } } c.vmax = Math.sqrt(mv); c.quieto = c.vmax < .16 + fin * .25 && to ? c.quieto + h : 0; if (c.quieto > .3 || c.t > 5.6) { c.dormido = true; V.fill(0) }
  }
  function poseDe(c, P) { // partículas -> pose
    const M = c.M, F = c.cl[0], R = c.cl[1]; P.qF.copy(F.q); P.qR.copy(R.q); P.qH.copy(c.cl[2].q); P.cF.copy(c.dF).applyQuaternion(F.q).add(F.c); P.cR.copy(c.dR).applyQuaternion(R.q).add(R.c); sac(P.poll, c.X, 10);
    for (let i = 0; i < M.cad.length; i++) { sac(P.kn[i], c.X, 15 + 3 * i); sac(P.ft[i], c.X, 16 + 3 * i) }
  }
  function raiz(c) { // el objeto acompaña al cuerpo (recorte de cámara, sombras, distancias)
    const o = c.M.o, P = c.M.B; a1.copy(P.cF).add(P.cR).multiplyScalar(.5); a1.y = H(a1.x, a1.z); if (o.parent) { o.parent.updateWorldMatrix(true, false); o.parent.worldToLocal(a1) } o.position.copy(a1); o.quaternion.copy(c.qo); o.updateMatrix(); o.updateWorldMatrix(false, false);
  }
  function dibujar(c) { poseDe(c, c.M.B); raiz(c); segmentos(c.M, c.M.B, c.M.S); escribir(c.M) }
  function nuevoCuerpo(o, M) { const c = cuerpos.get(o) || M.cuerpo || (M.cuerpo = crearCuerpo(M)); c.r.set(c.r0); vivos.delete(o); soltar(M); c.qo.copy(o.quaternion); iniciar(c); o.userData.fisica = true; cuerpos.set(o, c); c.o = o; c.des.set(0, 0, 0); c.desT = 0; c.charco = c.levanta = c.avisaCaida = 0; return c }
  function empujon(c, p, d, v, sig) { for (let i = 0; i < c.n; i++) { const k = i * 3, e = Math.exp(-((c.X[k] - p.x) ** 2 + (c.X[k + 1] - p.y) ** 2 + (c.X[k + 2] - p.z) ** 2) / (sig * sig)) * v; c.V[k] += d.x * e; c.V[k + 1] += d.y * e; c.V[k + 2] += d.z * e } }
  function rotar(c, eje, w) { b1.copy(c.cl[0].c).add(c.cl[1].c).multiplyScalar(.5); for (let i = 0; i < c.n; i++) { sac(b2, c.X, i).sub(b1); b3.crossVectors(eje, b2).multiplyScalar(w); c.V[i * 3] += b3.x; c.V[i * 3 + 1] += b3.y; c.V[i * 3 + 2] += b3.z } }
  function puntoZona(M, zona, lado, out) { // punto de impacto por defecto, en el mundo
    const s = lado < 0 ? -1 : 1, w = M.ancho; if (zona === 'cabeza') return out.copy(M.hoc).multiplyScalar(.3).applyQuaternion(M.q0).add(M.A.poll);
    if (M.bip) out.set(0, M.ejeA, 0); else if (zona === 'pata') out.set(s * w * .7, M.panza * .6, M.ejeA); else if (zona === 'codillo') out.set(s * w, lerp(M.panza, M.cruz, .42), M.ejeA - .04); else out.set(s * w, lerp(M.panza, M.cruz, .4), lerp(M.ejeB, M.ejeA, .4)); return out.applyQuaternion(M.q0).add(M.p0);
  }

  /** Muerte. op: {vel, dir, fuerza=1, zona, lado, impacto, semilla, x, z, yaMuerto, cuchillo} */
  function abatir(o, op = {}) {
    const M = modelo(o); if (!M) return false; let c = cuerpos.get(o);
    if (c) { c.vivo = false; if (!c.charco) charco(c, op); return true } // ya volaba: sigue su caída
    const R = azar(semillaDe(op.semilla != null ? op.semilla : o.id) * 7919 + 13); c = nuevoCuerpo(o, M); c.vivo = false; c.R = R; c.vuelo = false;
    ponV(vv, op.vel); vv.y = 0; let sp = vv.length(); if (sp > 13) { vv.multiplyScalar(13 / sp); sp = 13 } ponV(dd, op.dir); if (dd.lengthSq() < 1e-6) dd.set(R() - .5, 0, R() - .5); dd.normalize(); dd.y = clamp(dd.y, -.5, .25);
    const f = clamp(op.fuerza == null ? 1 : +op.fuerza || 0, 0, 2), zona = op.zona || 'codillo'; a1.copy(dd).applyQuaternion(q1.copy(M.q0).invert()); const lx = a1.x; c.lado = Math.abs(lx) > .25 ? Math.sign(lx) : R() < .5 ? -1 : 1;
    if (op.impacto) ponV(imp, op.impacto); else puntoZona(M, zona, op.lado || -c.lado, imp);
    const n = c.n, V = c.V, corre = clamp(sp / 5, 0, 1); for (let i = 0; i < n; i++) { V[i * 3] = vv.x; V[i * 3 + 1] = 0; V[i * 3 + 2] = vv.z }
    if (corre > .2 && !M.bip) { // a la carrera: fallan las manos, clava el pecho y la inercia lo voltea
      rotar(c, a4.set(1, 0, 0).applyQuaternion(M.q0), corre * (1 + R() * .35) * 1.7); for (let i = 0; i < M.cad.length; i++) if (M.cad[i].del) { const b = 14 + 3 * i; for (let j = 0; j < 3; j++) { V[(b + 2) * 3 + j] *= .15; V[(b + 1) * 3 + j] *= .5 } }
      a3.set(0, 0, 1).applyQuaternion(M.q0); rotar(c, a3, -c.lado * (.5 + R() * .9) * corre); for (let i = 0; i < 3; i++) V[i * 3 + 1] -= .5 * corre; rotar(c, EJE_Y, (R() - .5) * .9 * corre);
    } else { // parado: se le doblan las patas y vence hacia el lado contrario al tiro
      a3.set(0, 0, 1).applyQuaternion(M.q0); rotar(c, a3, -c.lado * (.35 + R() * .3)); for (let i = 0; i < M.cad.length; i++) { const C = M.cad[i], b = (15 + 3 * i) * 3, s = (M.bip ? 1 : C.del ? 1 : -1) * (.7 + R() * .7); V[b] += a3.x * s; V[b + 2] += a3.z * s } if (R() < .5) rotar(c, a4.set(1, 0, 0).applyQuaternion(M.q0), .5 * R()) }
    if (!op.cuchillo) { const peso = clamp(1.25 / Math.max(.5, M.alto), .5, 1.6); empujon(c, imp, dd, 1.15 * f * peso, M.alto * .45); for (let i = 0; i < n; i++) { V[i * 3] += dd.x * .22 * f * peso; V[i * 3 + 2] += dd.z * .22 * f * peso } }
    c.tono = zona === 'cabeza' ? 0 : op.cuchillo ? .5 : .18 + R() * .15;
    if (op.x != null && op.z != null) { c.des.set(op.x - M.p0.x, 0, op.z - M.p0.z); if (c.des.length() > 6) { desplazar(c, c.des); c.desT = 0 } else c.desT = .3 }
    charco(c, op); if (op.yaMuerto) { c.avisaCaida = 0; for (let i = 0; i < 1100 && !c.dormido; i++) paso(c); c.avisaCaida = 0; if (op.x != null && op.z != null) { poseDe(c, M.B); c.des.copy(M.B.cF).add(M.B.cR).multiplyScalar(-.5); c.des.x += op.x; c.des.z += op.z; desplazar(c, c.des); ajustar(c, c.cl[0], 0); ajustar(c, c.cl[1], 0); ajustar(c, c.cl[2], 0); c.desT = 0 } dibujar(c) } else { salpicar(imp, dd, op.cuchillo ? .35 : f, R); avisa('impacto', o, { zona, fuerza: f, muere: true, cuchillo: !!op.cuchillo }) }
    return true;
  }
  function desplazar(c, d) { for (let i = 0; i < c.n; i++) { const x = c.X[i * 3], z = c.X[i * 3 + 2], dy = H(x + d.x, z + d.z) - H(x, z); c.X[i * 3] += d.x; c.X[i * 3 + 1] += dy; c.X[i * 3 + 2] += d.z } c.P.set(c.X); planos(c) }
  /** Multijugador: acerca el cuerpo a la posición que manda el anfitrión (solo mientras aún se mueve) */
  function corregir(o, x, z) { const c = cuerpos.get(o); if (!c || c.dormido || c.vivo || c.t < .9 || c.desT > 0) return; c.des.set(x - o.position.x, 0, z - o.position.z); const d = c.des.length(); if (d < .08 || d > 6) c.des.set(0, 0, 0); else { c.des.multiplyScalar(.6); c.desT = .25 } }
  function charco(c, op) { c.charco = 1; c.chN = 0; c.chT = .5; c.chI = op.yaMuerto ? 1 : 0; c.chCab = op.zona === 'cabeza' ? 1 : 0; if (!c.R) c.R = azar(7) }

  /** Voltea por el aire a un perro (navajazo/cornada) o derriba a una persona (embestida). op: {dir, fuerza=1, por, muerto, semilla, sangre, suelo} */
  function voltear(o, op = {}) {
    const M = modelo(o); if (!M) return false; const R = azar(semillaDe(op.semilla != null ? op.semilla : o.id) * 131 + 5), f = clamp(op.fuerza == null ? 1 : +op.fuerza || 0, .2, 1.8); if (cuerpos.has(o)) return false; const c = nuevoCuerpo(o, M);
    ponV(dd, op.dir); dd.y = 0; if (dd.lengthSq() < 1e-6) dd.set(R() - .5, 0, R() - .5); dd.normalize(); c.vivo = !op.muerto; c.R = R; c.tono = .35; c.lado = R() < .5 ? -1 : 1; if (op.muerto) charco(c, op);
    const V = c.V, n = c.n; b4.set(dd.z, 0, -dd.x); // eje: rueda en el sentido del vuelo
    if (M.bip) { // lo arrolla por las piernas: los pies se quedan y el tronco sale empujado
      a1.copy(dd).applyQuaternion(q1.copy(M.q0).invert()); const at = a1.z < 0 ? 1 : .8; for (let i = 0; i < n; i++) { const a = clamp((c.X[i * 3 + 1] - M.p0.y) / M.alto, 0, 1); V[i * 3] = dd.x * (.5 + a * 2.5 * at) * f; V[i * 3 + 1] = (.75 - a * .3) * f; V[i * 3 + 2] = dd.z * (.5 + a * 2.5 * at) * f } M.cad.forEach((C, i) => { if (!C.brazo) for (const j of [1, 2]) { const k = (14 + 3 * i + j) * 3, s = .4 + R() * .6; V[k] -= dd.x * s * .6 * f; V[k + 2] -= dd.z * s * .6 * f; V[k + 1] += .4 * f } }); rotar(c, EJE_Y, (R() - .5) * 1.6); c.esp = op.suelo == null ? 1.35 : op.suelo; c.dur = 1.9 }
    else { const vx = (1.9 + R() * .9) * f, vy = (2.6 + R() * .5) * Math.sqrt(f); for (let i = 0; i < n; i++) { V[i * 3] = dd.x * vx; V[i * 3 + 1] = vy; V[i * 3 + 2] = dd.z * vx } rotar(c, a4.copy(b4), (2.6 + R() * 2) * f); a3.set(0, 0, 1).applyQuaternion(M.q0); rotar(c, a3, c.lado * (2 + R() * 2.2) * f); c.esp = .45 + R() * .3; c.dur = 1.15 }
    c.vuelo = true; if (op.sangre !== false && !M.bip) { sac(imp, c.X, 4); salpicar(imp, a2.copy(dd).setY(.5).normalize(), .35 * f, R) }
    if (op.por) golpear(op.por, o); avisa(M.bip ? 'derribo' : 'navajazo', o, { por: op.por || null, fuerza: f, muere: !!op.muerto }); return true;
  }
  /** Derriba a una persona: cae según la dirección, 2-3 s en el suelo y se levanta. op: {dir, fuerza=1, por: jabalí, semilla} */
  const derribar = (persona, op = {}) => { if (persona && persona.userData && !persona.userData.tipo) persona.userData.tipo = 'persona'; return voltear(persona, Object.assign({ sangre: false }, op)) };
  /** Cabezazo hacia arriba del jabalí (o cornada) en el instante del golpe */
  function golpear(o, victima) { const L = vivo(o); if (!L) return false; L.gT = .42; L.gx = 1; if (victima) { o2(o, victima, a1); L.gx = Math.sign(a1.x) || 1 } return true }

  // =====================================================================================================
  // 4. VIVOS: heridas, cojera, forcejeo, mordiscos, aviso, embestida y levantarse (sobre la animación)
  // =====================================================================================================
  const tira = (m, w, z, dt) => { const n = Math.max(1, Math.ceil(dt / .012)), h = dt / n; for (let i = 0; i < n; i++) { m.v += (-w * w * m.x - 2 * z * w * m.v) * h; m.x += m.v * h } };
  const MU = ['lat', 'lon', 'alt', 'rol', 'yaw', 'cab', 'cabY'];
  function vivo(o) {
    let L = vivos.get(o); if (L) return L; const M = modelo(o); if (!M || cuerpos.has(o)) return null; L = M.vivo; if (!L) { L = M.vivo = { M, o, ult: new V3(), off: new V3(), sitios: null, hacia: new V3() }; for (const k of MU) L[k] = { x: 0, v: 0 } }
    L.herida = ''; L.coj = -1; L.kc = L.ag = L.mo = L.gT = L.vel = L.baja = L.av = L.em = L.miY = L.ca = 0; L.agT = L.moT = L.avT = L.emT = -9; L.presa = L.sitio = L.lev = null; L.gx = 1; L.ph = (semillaDe(o.id) % 97) * .37; L.plantados = false; L.off.set(0, 0, 0); L.ult.copy(o.position); for (const k of MU) L[k].x = L[k].v = 0; vivos.set(o, L); return L;
  }
  /** Impacto sin muerte. op: {dir, fuerza=1, zona, lado, trasera, impacto, semilla, callado} (callado: solo la cojera, al entrar tarde) */
  function herir(o, op = {}) {
    const L = vivo(o); if (!L) return false; const M = L.M, R = azar(semillaDe(op.semilla != null ? op.semilla : o.id) * 31 + 3), f = clamp(op.fuerza == null ? 1 : +op.fuerza || 0, 0, 2), zona = op.zona || 'panza'; o.updateWorldMatrix(true, false); o.matrixWorld.decompose(M.p0, M.q0, M.s0);
    ponV(dd, op.dir); dd.lengthSq() < 1e-6 ? dd.set(0, 0, -1) : dd.normalize(); a1.copy(dd).applyQuaternion(q1.copy(M.q0).invert()); const lx = a1.x, lz = a1.z, lado = op.lado || (lx > 0 ? -1 : 1);
    L.herida = zona; L.coj = -1; if (zona === 'pata' || zona === 'codillo') { let bd = 1e9; const det = R() < .5, del = zona === 'codillo' ? 1 : op.trasera != null ? (op.trasera ? 0 : 1) : det ? 0 : 1; M.cad.forEach((C, i) => { if (C.brazo || (!M.bip && C.del !== del)) return; const d = C.sx === lado ? 0 : 1; if (d < bd) { bd = d; L.coj = i } }) }
    if (op.callado) return true; const k = clamp(1.1 / Math.max(.5, M.alto), .6, 1.4) * f;
    L.lat.v += lx * 1.5 * k; L.lon.v += lz * .9 * k; L.rol.v += -lx * 2.4 * k; L.alt.v += -1.25 * k * (zona === 'panza' ? .6 : 1); L.yaw.v += lx * 2.2 * k * (zona === 'panza' ? -1 : 1); L.cab.v += (zona === 'cabeza' ? -6 : 3.2) * k; L.cabY.v += lx * (zona === 'cabeza' ? 7 : 2.5) * k;
    if (M.suelto) ponV(M.A.poll, M.pollR).applyQuaternion(M.q0).add(M.p0); if (op.impacto) ponV(imp, op.impacto); else puntoZona(M, zona, lado, imp); salpicar(imp, dd, f * (zona === 'pata' ? .5 : .75), R); avisa('impacto', o, { zona, fuerza: f, muere: false }); return true;
  }
  /** Agarre: llamar cada fotograma mientras dure. perros = objetos que muerden */
  function agarre(o, perros) {
    const L = vivo(o); if (!L) return false; L.agT = reloj; for (let i = 0; i < perros.length; i++) { const D = perros[i] && vivo(perros[i]); if (!D || D.lev) continue; D.moT = reloj; if (D.presa !== L) { D.presa = L; D.sitio = sitio(L, perros[i]); avisa('mordisco', perros[i], { por: o }) } } return true;
  }
  /** Aviso del jabalí acorralado: se encara, baja la cabeza, eriza la crin y escarba. Llamar cada fotograma. hacia = {x,z} */
  function aviso(o, hacia) { const L = vivo(o); if (!L) return false; if (reloj - L.avT > 1) avisa('aviso', o, {}); L.avT = reloj; if (hacia) L.hacia.set(hacia.x, 0, hacia.z); L.mira = !!hacia; return true }
  /** Embestida: cabeza baja y lanzada. Llamar cada fotograma mientras carga; al chocar, derribar(persona,{por:jabali}) */
  function embestida(o, hacia) { const L = vivo(o); if (!L) return false; if (reloj - L.emT > 1) avisa('embestida', o, {}); L.emT = reloj; if (hacia) L.hacia.set(hacia.x, 0, hacia.z); L.mira = !!hacia; return true }
  // reparte las bocas: oreja/carrillo, jamón, ijar y paletilla, sin repetir. [tipo, lado]
  const SITIOS = [[3, 1], [3, -1], [1, 1], [1, -1], [5, 1], [5, -1], [0, 1], [0, -1]];
  function sitio(L, p) {
    const M = L.M, w = M.ancho, yb = lerp(M.panza, M.cruz, .42), S = L.sitios || (L.sitios = SITIOS.map(([t, s]) => {
      const p = new V3(); let seg = 0; if (t === 3) { seg = 2; p.set(s * Math.min(w * .6, M.rc * 1.4), -M.alto * .02, 0) } else if (t === 1) { seg = 1; p.set(s * w * .75, M.panza + (M.cruz - M.panza) * .2, M.ejeB - w * .3) } else if (t === 5) { seg = 1; p.set(s * w * .85, yb - .08 * M.alto, lerp(M.ejeB, M.ejeA, .4)) } else p.set(s * w * .85, yb - .05 * M.alto, M.ejeA + w * .1);
      return { seg, p, z: t === 3 ? M.pollR.z : p.z, de: null, s }
    })); let b = null, bd = 1e9; o2(L.o, p, a1); for (const s of S) { if (s.de && s.de.sitio === s && s.de.presa === L && reloj - s.de.moT < .3) continue; const d = Math.hypot(a1.x - s.p.x * 2, a1.z - s.z) + (s.seg === 2 ? -.15 : 0); if (d < bd) { bd = d; b = s } } if (b) b.de = vivos.get(p); return b;
  }
  function o2(o, p, out) { o.updateWorldMatrix(true, false); p.updateWorldMatrix(true, false); o.matrixWorld.decompose(a2, q1, a3); return out.setFromMatrixPosition(p.matrixWorld).sub(a2).applyQuaternion(q1.invert()) }
  const ola = (t, p) => Math.sin(t + p) * .5 + Math.sin(t * 2.3 + p * 1.7) * .3 + Math.sin(t * 3.9 + p * 2.9) * .2;

  const uno = (v, q, dx, dy, dz) => { v.sub(piv).applyQuaternion(q).add(piv); v.x += dx; v.y += dy; v.z += dz };
  function mueve(P, dx, dy, dz, q) { uno(P.cF, q, dx, dy, dz); uno(P.cR, q, dx, dy, dz); uno(P.poll, q, dx, dy, dz); P.qF.premultiply(q); P.qR.premultiply(q); P.qH.premultiply(q) } // los pies se quedan
  function alMundo(M, x, y, z) { q4.setFromEuler(E.set(x, y, z, 'YXZ')); q2.copy(M.q0).multiply(q4).multiply(q3.copy(M.q0).invert()); return q4.copy(q2) }
  function giraCabeza(M, P, yaw, pitch, roll) { // gira cuello+cabeza desde el arranque del cuello (en ejes del pecho)
    a1.copy(M.nb).applyQuaternion(P.qF).add(P.cF); q3.copy(P.qF).invert(); q1.setFromEuler(E.set(pitch * .6, yaw * .6, roll * .4, 'YXZ')); q2.copy(P.qF).multiply(q1).multiply(q3); P.poll.sub(a1).applyQuaternion(q2).add(a1); q1.setFromEuler(E.set(pitch, yaw, roll, 'YXZ')); q2.copy(P.qF).multiply(q1).multiply(q3); P.qH.premultiply(q2);
  }
  function plantar(L, P, dt, umbral, dur) { // pies quietos que dan pasos cuando el cuerpo se aleja
    const M = L.M, n = M.cad.length; let enAire = 0; for (let i = 0; i < n; i++) if (M.cad[i].paso >= 0) enAire++;
    for (let i = 0; i < n; i++) {
      const C = M.cad[i]; if (C.brazo || C.col) continue; const d = P.ft[i]; d.y = H(d.x, d.z) + .01; if (!L.plantados) { C.plan.copy(M.A.ft[i]); C.plan.y = H(C.plan.x, C.plan.z) + .01; C.paso = -1 }
      const lejos = Math.hypot(C.plan.x - d.x, C.plan.z - d.z); if (C.paso < 0 && (enAire < 2 || lejos > umbral * 3) && lejos > umbral) { C.paso = 0; C.ini.copy(C.plan); enAire++ }
      if (C.paso >= 0) { C.paso += dt / dur; C.plan.lerpVectors(C.ini, d, suave(C.paso)); C.plan.y += Math.sin(Math.min(1, C.paso) * Math.PI) * M.alto * .07; if (C.paso >= 1) C.paso = -1 }
      d.copy(C.plan);
    } L.plantados = true;
  }
  function incorporado(M, g, I) { // postura intermedia, en el sitio donde quedó tendido
    const n = M.cad.length; G1.set(0, M.bip ? 1 : 0, M.bip ? 0 : 1).applyQuaternion(g.qF); if (M.bip && G2.set(0, 0, 1).applyQuaternion(g.qF).y > 0) G1.negate(); G1.y = 0; if (G1.lengthSq() < .02) G1.set(0, 0, 1).applyQuaternion(M.q0).setY(0); const yaw = Math.atan2(G1.x, G1.z); q4.setFromEuler(E.set(M.bip ? .55 : 0, yaw, 0, 'YXZ'));
    if (M.bip) { I.cR.copy(g.cR); I.cR.y = H(I.cR.x, I.cR.z) + M.alto * .24; I.cF.copy(M.cFR).sub(M.cRR).applyQuaternion(q4).add(I.cR) }
    else { a5.copy(g.cF).add(g.cR).multiplyScalar(.5); G2.copy(M.cFR).sub(M.cRR).multiplyScalar(.5).applyQuaternion(q4); I.cF.copy(a5).add(G2); I.cR.copy(a5).sub(G2); const b = M.cFR.y - M.panza * .72; I.cF.y = H(I.cF.x, I.cF.z) + b + .06 * M.alto; I.cR.y = H(I.cR.x, I.cR.z) + b }
    I.qF.copy(q4); I.qR.copy(q4); I.qH.copy(q4); I.poll.copy(M.pollR).sub(M.cFR).applyQuaternion(q4).add(I.cF);
    for (let i = 0; i < n; i++) { const C = M.cad[i]; if (C.brazo) { a1.copy(C.hipR).sub(M.cFR).applyQuaternion(q4).add(I.cF); I.ft[i].set(C.sx * .1, -(C.Ls + C.Li) * .8, .3 * C.Ls).applyQuaternion(q4).add(a1); I.kn[i].copy(a1).lerp(I.ft[i], .5); continue } a1.copy(C.hipR).sub(C.cl ? M.cRR : M.cFR); a1.z += M.bip ? (C.sx > 0 ? .3 : .02) * M.alto * .6 : (C.cl ? .12 : .1) * M.alto; a1.applyAxisAngle(EJE_Y, yaw).add(C.cl ? I.cR : I.cF); I.ft[i].set(a1.x, H(a1.x, a1.z) + .01, a1.z); I.kn[i].copy(C.cl ? I.cR : I.cF).lerp(I.ft[i], .5) }
    return yaw;
  }
  const gira = (v, c, a) => { const x = v.x - c.x, z = v.z - c.z, k = Math.cos(a), s = Math.sin(a); v.x = c.x + x * k + z * s; v.z = c.z - x * s + z * k };
  function mezcla(M, P, a, b, kf, kr) { // P = de a hacia b; pecho y grupa con su propio ritmo
    P.qF.slerpQuaternions(a.qF, b.qF, kf); P.qR.slerpQuaternions(a.qR, b.qR, kr); P.qH.slerpQuaternions(a.qH, b.qH, kf); P.cR.lerpVectors(a.cR, b.cR, kr); const y = lerp(a.cF.y, b.cF.y, kf), px = lerp(a.cF.x, b.cF.x, kf), pz = lerp(a.cF.z, b.cF.z, kf);
    P.cF.set(px, y, pz).sub(P.cR); const L = M.cFR.distanceTo(M.cRR); a1.set(0, M.bip ? 1 : 0, M.bip ? 0 : 1).applyQuaternion(P.qF).multiplyScalar(L); P.cF.lerp(a1, M.bip ? 1 : .6).setLength(L).add(P.cR); // el tronco no se acorta
    G1.lerpVectors(a.poll, b.poll, kf); a1.copy(M.nb).applyQuaternion(P.qF).add(P.cF); a2.copy(G1).sub(a1); a3.copy(M.pollR).sub(M.nbR).applyQuaternion(P.qF); a2.lerp(a3, .5 * Math.sin(Math.PI * clamp(kf, 0, 1))); P.poll.copy(a1).addScaledVector(a2, M.Ln / Math.max(.01, a2.length()));
    for (let i = 0; i < M.cad.length; i++) { const u = suave((M.cad[i].cl ? kr : kf) * 1.3); P.ft[i].lerpVectors(a.ft[i], b.ft[i], u); P.kn[i].lerpVectors(a.kn[i], b.kn[i], u); if (u > 0 && u < 1 && !M.cad[i].brazo) P.ft[i].y = Math.max(P.ft[i].y, H(P.ft[i].x, P.ft[i].z) + Math.sin(u * Math.PI) * .04 * M.alto) }
  }
  function corre(v, off) { const y = H(v.x + off.x, v.z + off.z) - H(v.x, v.z); v.x += off.x; v.z += off.z; v.y += y }
  function tickVivo(L, dt) {
    const M = L.M, o = L.o; if (!o.parent) { soltar(M); vivos.delete(o); return } capturar(M); const A = M.A, P = M.B, n = M.cad.length, h = M.alto; copiaPose(P, A);
    const v = Math.hypot(o.position.x - L.ult.x, o.position.z - L.ult.z) / Math.max(dt, .001); L.ult.copy(o.position); L.vel += (Math.min(v, 14) - L.vel) * Math.min(1, dt * 8); L.ph += dt;
    const muerde = L.presa && L.sitio && reloj - L.moT < .15; L.ag = clamp(L.ag + (reloj - L.agT < .15 ? dt / .3 : -dt / .45), 0, 1); L.mo = clamp(L.mo + (muerde ? dt / .22 : -dt / .3), 0, 1); L.av = clamp(L.av + (reloj - L.avT < .15 ? dt / .45 : -dt / .35), 0, 1); L.em = clamp(L.em + (reloj - L.emT < .15 ? dt / .25 : -dt / .4), 0, 1);
    if (!muerde && L.mo <= 0) L.presa = L.sitio = null; L.gT = Math.max(0, L.gT - dt); const gan = Math.sin(clamp(L.gT / .42, 0, 1) * Math.PI); let planta = 0;
    let mov = 0; for (const k of MU) { tira(L[k], k === 'cab' || k === 'cabY' ? 13 : 10, .5, dt); mov += Math.abs(L[k].x) + Math.abs(L[k].v) * .1 } mov = mov > .004;
    piv.copy(A.cF).add(A.cR).multiplyScalar(.5);
    // --- sacudida y traspié: el tronco se mueve sobre unos pies plantados ---
    if (mov) { G1.set(clamp(L.lat.x, -.3, .3), 0, clamp(L.lon.x, -.2, .2)).applyQuaternion(M.q0); mueve(P, G1.x, clamp(L.alt.x, -.2 * h, .05), G1.z, alMundo(M, clamp(-L.alt.x * 1.6, -.1, .4), clamp(L.yaw.x, -.4, .4), clamp(L.rol.x, -.4, .4))); giraCabeza(M, P, clamp(L.cabY.x, -.8, .8), clamp(L.cab.x, -.6, .7), L.cabY.x * .4) }
    // --- herida: cojera de la pata, encogido de panza, cabeza ladeada ---
    if (L.herida && L.ag < 1) {
      L.kc = Math.min(1, L.kc + dt * 3); const k = L.kc * (1 - L.ag);
      if (L.coj >= 0) {
        const C = M.cad[L.coj]; let bj = null; for (let i = 0; i < n; i++) if (i !== L.coj && M.cad[i].del === C.del) bj = A.ft[i]; const alza = bj ? clamp((bj.y - H(bj.x, bj.z)) / (.16 * h), 0, 1) : 0, gr = L.herida === 'pata' ? 1 : .55, anda = clamp(L.vel / 1.5, 0, 1);
        L.baja += ((anda ? alza * .075 + .02 : .035) * h * gr - L.baja) * Math.min(1, dt * 14); const bh = L.baja / h; mueve(P, 0, -L.baja * k, 0, alMundo(M, (C.del ? 1 : -1) * bh * 1.1 * k, 0, -C.sx * bh * 1.5 * k)); giraCabeza(M, P, 0, ((C.del ? -1 : .6) * bh * 1.6 + (C.del ? alza * .1 : 0)) * k, 0);
        // la pata mala va encogida y apenas apoya
        a1.copy(C.hip).applyQuaternion(C.cl ? P.qR : P.qF).add(C.cl ? P.cR : P.cF); const tl = (C.Ls + C.Li) * .76; a2.copy(A.ft[L.coj]).sub(a1).multiplyScalar(.45); a2.y = -tl + Math.sin(L.ph * 9) * .015 * anda; a3.set(0, 0, (C.del ? -.12 : .1) * tl).applyQuaternion(M.q0); a1.add(a2).add(a3); P.ft[L.coj].lerp(a1, gr * k);
      }
      if (L.herida === 'panza') { q4.setFromAxisAngle(a5.set(1, 0, 0).applyQuaternion(M.q0), .13 * k); P.qF.premultiply(q4); P.poll.sub(P.cF).applyQuaternion(q4).add(P.cF); P.qH.premultiply(q4); q4.setFromAxisAngle(a5, -.2 * k); P.qR.premultiply(q4); P.cR.add(a2.set(0, -.035 * h * k, .05 * h * k).applyQuaternion(M.q0)); giraCabeza(M, P, 0, .22 * k, 0) }
      if (L.herida === 'cabeza') giraCabeza(M, P, .22 * Math.sin(L.ph * 2.1) * k, .2 * k, .3 * k);
    }
    // --- aviso y embestida ---
    const av = suave(L.av) * (1 - L.ag), em = suave(L.em) * (1 - L.ag);
    if (av > 0 || em > 0) {
      let y = 0; if (L.mira) { a1.set(L.hacia.x - M.p0.x, 0, L.hacia.z - M.p0.z).applyQuaternion(q1.copy(M.q0).invert()); y = clamp(Math.atan2(a1.x, a1.z), -.9, .9) } L.miY += (y - L.miY) * Math.min(1, dt * 6);
      const t = L.ph, ten = Math.sin(t * 2.2) * .012, u = Math.max(av, em); mueve(P, 0, (-.045 * av - .03 * em + ten * av) * h, 0, alMundo(M, .07 * av + .05 * em - gan * .16, L.miY * .45 * av, 0)); giraCabeza(M, P, L.miY * .5 * u + gan * L.gx * .3, .34 * av + .3 * em + Math.sin(t * 5) * .03 * av - gan * 1.1, gan * L.gx * .3);
      const es = av * (1 - em) * clamp(1 - L.vel, 0, 1); if (es > .5) { const c = (t * .75) % 2, i = M.cad.findIndex(C => C.del === 1 && C.sx === (Math.floor(t * .75 / 2) % 2 ? 1 : -1)); if (i >= 0 && c < 1) { const s = c < .35 ? suave(c / .35) : 1 - suave((c - .35) / .65), alz = Math.sin(clamp(c / .4, 0, 1) * Math.PI); a1.set(0, alz * .09 * h, (s - .35 * (c > .35 ? Math.sin((c - .35) / .65 * Math.PI) : 0)) * .16 * h * es).applyQuaternion(M.q0); P.ft[i].add(a1) } } // escarba
      crin(M, Math.max(av, em * .8));
    } else if (M.crin) M.crin.visible = false;
    if (gan > 0 && av <= 0 && em <= 0 && L.ag <= 0) giraCabeza(M, P, gan * L.gx * .4, .25 - gan * 1.1, gan * L.gx * .3);
    // --- agarrado: forcejea, embiste y cabecea ---
    if (L.ag > 0) {
      const g = suave(L.ag), t = L.ph, ve = !!M.cuerna || h > 1.25, s = ve ? .8 : 1, brio = .65 + .35 * Math.max(0, Math.sin(t * 1.15 + 1)), yw = ola(t * 3.6 * s, 3) * .34 * g * brio;
      G1.set(ola(t * 4.2 * s, 1) * .13 * h, 0, ola(t * 3.3 * s, 5) * .17 * h).multiplyScalar(g * brio).applyQuaternion(M.q0); mueve(P, G1.x, (-.055 + Math.abs(ola(t * 5, 6)) * .03) * h * g, G1.z, alMundo(M, (ola(t * 5 * s, 2) * .1 + (ve ? -.06 : .04) - gan * .12) * g, yw, ola(t * 5.5 * s, 4) * .12 * g));
      for (let i = 0; i < n; i++) { const f = P.ft[i]; a3.set(M.cad[i].hipR.x * .5 * g, 0, M.cad[i].del ? .04 * h * g : -.04 * h * g).applyQuaternion(M.q0); f.sub(piv).applyAxisAngle(EJE_Y, yw).add(piv).add(a3); f.x += G1.x * .9; f.z += G1.z * .9 }
      P.qR.premultiply(q1.setFromAxisAngle(a3.set(0, 1, 0).applyQuaternion(P.qR), ola(t * 4.4 * s, 9) * .16 * g));
      giraCabeza(M, P, (ola(t * 4.7 * s, 7) * .5 + gan * L.gx * .6) * g, ((ve ? .4 : .12) + ola(t * 6 * s, 8) * .22 - gan * 1.0) * g, (ola(t * 5.3 * s, 11) * .28 + gan * L.gx * .3) * g); planta = .12;
    }
    // --- perro mordiendo: la boca va a su sitio, el cuerpo tira hacia atrás y sacude ---
    if (L.mo > 0 && L.presa && L.sitio) {
      const m = suave(L.mo), S = L.sitio, Q = L.presa.M, B = Q.B, t = L.ph;
      if (S.seg === 2) { boca.copy(Q.nb).applyQuaternion(B.qF).add(B.cF).lerp(B.poll, .7); boca.add(a3.copy(S.p).applyQuaternion(B.qF)) } else boca.copy(S.p).sub(S.seg ? Q.cRR : Q.cFR).applyQuaternion(S.seg ? B.qR : B.qF).add(S.seg ? B.cR : B.cF);
      G2.set(S.s, 0, S.seg === 2 ? .75 : S.seg === 1 && S.p.z < Q.ejeB ? -.9 : .15).applyQuaternion(B.qF).setY(0).normalize(); // de la presa hacia fuera
      const tiron = Math.max(0, Math.sin(t * 1.9)), sacu = Math.sin(t * 27) * (Math.sin(t * 2.6) > -.1 ? 1 : .25), yaw = Math.atan2(-G2.x, -G2.z) + sacu * .08 + ola(t * 2.5, 3) * .15, br = M.hocR.z - M.ejeB, alz = boca.y - H(boca.x + G2.x * .5 * h, boca.z + G2.z * .5 * h) - M.hocR.y, pit = clamp(Math.asin(clamp(alz / br, -.5, .9)), -.28, .85), cab = clamp(-alz * .6 / br, -.5, .55);
      q4.setFromEuler(E.set(-pit, yaw, sacu * .05, 'YXZ')); a4.copy(M.hocR).sub(M.cFR).applyQuaternion(q4); const pe = G1.copy(boca).sub(a4).addScaledVector(G2, (.05 + tiron * .05) * h); // pecho
      const gr = a5.copy(M.cRR).sub(M.cFR).applyQuaternion(q4).add(pe); gr.y = lerp(gr.y, Math.max(H(gr.x, gr.z) + M.cRR.y - .1 * h * (.6 + tiron * .4), gr.y - .15 * h), .7);
      for (let i = 0; i < n; i++) { const C = M.cad[i], f = P.ft[i]; C.col = !C.cl && pit > .38; a1.copy(C.pieR).sub(C.cl ? M.cRR : M.cFR); a1.z += (C.cl ? .1 : .08) * h; if (C.col) { a1.applyQuaternion(q4).add(pe); a1.y += .12 * h } else { a1.y = 0; a1.applyAxisAngle(EJE_Y, yaw).add(C.cl ? gr : pe); a1.y = H(a1.x, a1.z) } f.lerp(a1, m) }
      P.cF.lerp(pe, m); P.cR.lerp(gr, m); P.qF.slerp(q4, m); P.qR.slerp(q4, m);
      q3.copy(q4).multiply(q1.setFromEuler(E.set(pit * .55 + cab * .3, sacu * .3, sacu * .2, 'YXZ'))); P.qH.slerp(q3, m); P.poll.lerp(a1.copy(boca).sub(a2.copy(M.hoc).applyQuaternion(P.qH)), m);
      a1.copy(M.nb).applyQuaternion(P.qF).add(P.cF); a2.copy(P.poll).sub(a1); const ln = M.Ln * 1.12, d = a2.length(); if (d > ln) P.poll.copy(a1).addScaledVector(a2, ln / d); planta = .13;
    } else for (let i = 0; i < n; i++) M.cad[i].col = false;
    // --- levantarse tras la caída: donde cayó, y después vuelve andando a su sitio ---
    if (L.lev) {
      const l = L.lev, g = M.G; l.t += dt; const k = l.t / l.dur; if (!l.I) { l.I = true; const y = incorporado(M, g, M.I || (M.I = pose(n))); a1.set(0, 0, 1).applyQuaternion(M.q0); l.dy = giro(y - Math.atan2(a1.x, a1.z)) }
      if (k > 1) l.dy -= clamp(l.dy, -dt * 4.5, dt * 4.5); if (l.dy) { gira(P.cF, M.p0, l.dy); gira(P.cR, M.p0, l.dy); gira(P.poll, M.p0, l.dy); for (let i = 0; i < n; i++) { gira(P.ft[i], M.p0, l.dy); gira(P.kn[i], M.p0, l.dy) } q4.setFromAxisAngle(EJE_Y, l.dy); P.qF.premultiply(q4); P.qR.premultiply(q4); P.qH.premultiply(q4) } L.off.set(l.x - M.p0.x, 0, l.z - M.p0.z); let d = L.off.length(); if (k > 1 && d > 0) { const nd = Math.max(0, d - dt * 3.2 * suave((k - 1) * 3 + .25)); L.off.multiplyScalar(nd / d); d = nd; l.x = M.p0.x + L.off.x; l.z = M.p0.z + L.off.z }
      corre(P.cF, L.off); corre(P.cR, L.off); corre(P.poll, L.off); for (let i = 0; i < n; i++) { corre(P.ft[i], L.off); corre(P.kn[i], L.off) }
      if (k < 1) {
        // primero se incorpora (perro: se echa; persona: se sienta y pone un pie) y luego se pone de pie
        const I = M.I, c1 = .46;
        if (k < c1) { const u = k / c1; mezcla(M, P, g, I, suave(u), suave(u * 1.15 - .1)) } else { const u = (k - c1) / (1 - c1); mezcla(M, P, I, P, suave(u * 1.25), suave(M.bip ? u * 1.25 : u * 1.25 - .25)) }
      } else if (d > .05 || Math.abs(l.dy) > .02) planta = .12; else { L.lev = null; avisa('enpie', o, {}) }
    }
    if (planta) plantar(L, P, dt, planta * h, L.mo > 0 ? .12 : .15); else L.plantados = false;
    if (!mov && !L.herida && L.ag <= 0 && L.mo <= 0 && L.av <= 0 && L.em <= 0 && L.gT <= 0 && !L.lev) { soltar(M); vivos.delete(o); return }
    for (let i = 0; i < n; i++) if (!M.cad[i].recta) rodilla(M, P, i); segmentos(M, P, M.S); escribir(M);
  }
  // crin: cerdas finas sobre el lomo que se levantan con el aviso (una malla por jabalí, creada la primera vez)
  let matCrin = null;
  function crin(M, k) {
    if (M.bip || !M.lomo || k < .02) { if (M.crin) M.crin.visible = false; return }
    if (!M.crin) {
      const R = azar(31), pos = [], nor = [], lado = [], N = 420; for (let i = 0; i < N; i++) { const u = Math.pow(R(), .8), f = (.12 + u * .88) * 8, j = Math.min(7, Math.floor(f)), p = M.lomo[j], q = M.lomo[j + 1], w = f - j, al = M.alto * (.06 + .07 * Math.sin(clamp(u * 1.05, 0, 1) * Math.PI)) * (.7 + R() * .6), x = (R() - .5) * M.ancho * .35, y = lerp(p.y, q.y, w) - .02 - x * x * 1.2 - M.cFR.y, z = lerp(p.z, q.z, w) - M.cFR.z, an = M.alto * .0045, ix = x * .9 + (R() - .5) * .02, iz = -al * (.35 + R() * .4), rz = R() * Math.PI, cx = Math.cos(rz) * an, cz = Math.sin(rz) * an; pos.push(x - cx, y, z - cz, x + cx, y, z + cz, x + ix * .4, y + al, z + iz); for (let t = 0; t < 3; t++) { nor.push(x * 2, 1, 0); lado.push(t === 2 ? al : 0) } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aAlto', new THREE.Float32BufferAttribute(lado, 1));
      const u = { value: 0 }; matCrin = matCrin || new THREE.MeshStandardMaterial({ color: 0x1d1510, roughness: .9, side: THREE.DoubleSide }); const m = matCrin.clone(); m.onBeforeCompile = s => { s.uniforms.uCrin = u; s.vertexShader = 'attribute float aAlto;uniform float uCrin;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y-=aAlto*(1.-uCrin);') };
      M.crin = new THREE.Mesh(g, m); M.crin.frustumCulled = false; M.crin.matrixAutoUpdate = false; M.crin.userData.u = u; M.crin.name = 'crin'; M.o.add(M.crin);
    } M.crin.visible = true; M.crin.userData.u.value = k;
  }

  // =====================================================================================================
  // 5. CÁMARA del jugador derribado: suave, breve y reducida con prefers-reduced-motion
  // =====================================================================================================
  const cam = { t: -1, f: 1, l: 1, at: 0, red: false, dx: 0, dz: 0 }, CAE = .55, SUELO = 1.75, SUBE = 1.1;
  /** op: {dir (hacia donde empuja), fuerza=1}. Devuelve los segundos que conviene bloquear el movimiento */
  function derriboPropio(op = {}) { ponV(dd, op.dir); dd.y = 0; if (dd.lengthSq() > 0) dd.normalize(); cam.dx = dd.x; cam.dz = dd.z; cam.t = 0; cam.f = clamp(op.fuerza == null ? 1 : +op.fuerza || 0, .3, 1.3); cam.lado = 0; cam.red = OP.movimientoReducido != null ? !!OP.movimientoReducido : typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches; return CAE + SUELO + SUBE * .8 }
  /** Llamar cada fotograma tras colocar la cámara del jugador (position y rotation puestas de cero). true mientras dura */
  function camaraDerribo(camara, dt) {
    if (cam.t < 0) return false; cam.t += dt; const T = CAE + SUELO + SUBE; if (cam.t >= T) { cam.t = -1; camara.rotation.z = 0; return false }
    if (!cam.lado) { const y = camara.rotation.y, x = cam.dx * Math.cos(y) - cam.dz * Math.sin(y); cam.lado = x < 0 ? 1 : -1 }
    const t = cam.t, cae = t < CAE ? (t / CAE) ** 2 * (1.6 - .6 * t / CAE) : 1, k = t < CAE + SUELO ? cae : 1 - suave((t - CAE - SUELO) / SUBE), reb = t > CAE ? Math.exp(-(t - CAE) * 7) * Math.sin((t - CAE) * 14) : 0;
    const s = cam.red ? .35 : 1; camara.position.y -= (1.22 * k - reb * .07 * cam.f) * (cam.red ? .5 : 1); camara.position.x += cam.dx * .35 * k * s; camara.position.z += cam.dz * .35 * k * s;
    if (cam.red) { camara.rotation.z = 0; return true } camara.rotation.z = cam.lado * .3 * k; camara.rotation.x = lerp(camara.rotation.x, .16, k * .75) - reb * .05 * cam.f; return true;
  }

  // =====================================================================================================
  // 6. SANGRE: gotas con gravedad y marcas en el terreno (dos InstancedMesh, desvanecido en la GPU)
  // =====================================================================================================
  const uT = { value: 0 }, NG = OP.maxGotas, NM = OP.maxMarcas, go = { x: new Float32Array(NG * 3), v: new Float32Array(NG * 3), r: new Float32Array(NG), t: new Float32Array(NG), n: 0 };
  let mGotas = null, mMarcas = null, aS = null, iM = 0, nM = 0, sucio = false; const RG = azar(4242);
  function texSangre() {
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), r = azar(99); x.fillStyle = '#000'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#fff';
    const mancha = (cx, cy, R, ir, n = 22) => { x.beginPath(); const k = Array.from({ length: n }, () => R * (1 - ir + r() * ir * 1.6)); for (let i = 0; i <= n; i++) { const a = i / n * 6.2832, q = (k[i % n] + k[(i + 1) % n]) / 2, b = a + Math.PI / n; if (!i) x.moveTo(cx + Math.cos(b) * q, cy + Math.sin(b) * q); else x.quadraticCurveTo(cx + Math.cos(a) * k[i % n], cy + Math.sin(a) * k[i % n], cx + Math.cos(b) * q, cy + Math.sin(b) * q) } x.fill() };
    mancha(64, 64, 34, .12); for (let i = 0; i < 5; i++) mancha(64 + (r() - .5) * 100, 64 + (r() - .5) * 100, 2 + r() * 3, .1, 8); // gota
    mancha(192, 64, 22, .45, 18); for (let i = 0; i < 22; i++) { const a = r() * 6.28, d = 24 + r() * 34; mancha(192 + Math.cos(a) * d, 64 + Math.sin(a) * d, 1.2 + r() * 4.5, .2, 8) } // salpicón
    x.save(); x.translate(64, 192); x.scale(.5, 1.25); mancha(0, 0, 34, .16); x.restore(); for (let i = 0; i < 5; i++) mancha(64 + (r() - .5) * 18, 140 + r() * 8, 1.5 + r() * 2.5, .1, 8); // alargada
    const gr = x.createRadialGradient(192, 192, 20, 192, 192, 58); x.filter = 'blur(3px)'; gr.addColorStop(0, '#fff'); gr.addColorStop(1, '#bbb'); x.fillStyle = gr; mancha(192, 192, 44, .2, 26); for (let i = 0; i < 7; i++) { const a = r() * 6.28; mancha(192 + Math.cos(a) * 44, 192 + Math.sin(a) * 44, 5 + r() * 6, .2, 10) } x.filter = 'none'; // charco
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
  }
  function crearSangre() {
    if (mGotas || typeof document === 'undefined') return;
    mGotas = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0x4d0505, roughness: .3 }), NG); mGotas.count = 0; mGotas.frustumCulled = false; mGotas.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); aS = new THREE.InstancedBufferAttribute(new Float32Array(NM * 4), 4); g.setAttribute('aS', aS); // nace, vida, crece, dibujo
    const m = new THREE.MeshStandardMaterial({ color: 0x3a0404, roughness: .55, alphaMap: texSangre(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    m.onBeforeCompile = s => { s.uniforms.uSanT = uT; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aS;uniform float uSanT;varying vec2 vSan;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat sE=uSanT-aS.x;transformed.xz*=aS.z>0.?mix(.25,1.,1.-pow(1.-clamp(sE/aS.z,0.,1.),2.)):1.;vSan=vec2(1.-smoothstep(aS.y*.7,aS.y,sE),clamp(sE/60.,0.,1.));').replace('#include <uv_vertex>', '#include <uv_vertex>\nvAlphaMapUv=(uv*.96+.02+vec2(mod(aS.w,2.),1.-floor(aS.w/2.)))*.5;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vSan;').replace('#include <alphamap_fragment>', '#include <alphamap_fragment>\ndiffuseColor.a*=vSan.x*.9;diffuseColor.rgb*=mix(1.,.5,vSan.y);if(diffuseColor.a<.02)discard;') };
    mMarcas = new THREE.InstancedMesh(g, m, NM); mMarcas.count = 0; mMarcas.frustumCulled = false; mMarcas.receiveShadow = true; mMarcas.renderOrder = 1; mMarcas.name = 'sangre-marcas'; mGotas.name = 'sangre-gotas'; scene.add(mGotas, mMarcas); mGotas.visible = mMarcas.visible = OP.sangre;
  }
  function marca(x, z, tam, dib, vida, crece, ang, est) {
    if (!OP.sangre) return; crearSangre(); if (!mMarcas) return; const e = .1, h = H(x, z); b1.set(h - H(x + e, z), e, h - H(x, z + e)).normalize(); q1.setFromUnitVectors(EJE_Y, b1).multiply(q2.setFromAxisAngle(EJE_Y, ang == null ? RG() * 6.28 : ang)); m1.compose(b2.set(x + b1.x * .012, h + .012, z + b1.z * .012), q1, b3.set(tam, 1, tam * (est || 1)));
    mMarcas.setMatrixAt(iM, m1); aS.setXYZW(iM, reloj, vida, crece || 0, dib); iM = (iM + 1) % NM; nM = Math.min(NM, nM + 1); mMarcas.count = nM; sucio = true;
  }
  function gota(x, y, z, vx, vy, vz, r) { if (go.n >= NG) return; const i = go.n++, k = i * 3; go.x[k] = x; go.x[k + 1] = y; go.x[k + 2] = z; go.v[k] = vx; go.v[k + 1] = vy; go.v[k + 2] = vz; go.r[i] = r; go.t[i] = 0 }
  function salpicar(p, d, f, R) { // breve: unas decenas de gotas, la mayoría en el sentido de la bala
    if (!OP.sangre || f <= 0) return; crearSangre(); const n = Math.round(14 + 20 * Math.min(1.4, f));
    for (let i = 0; i < n; i++) { const v = (.8 + R() * R() * 4.2) * (R() < .22 ? -.45 : 1) * (.6 + f * .4), s = 1.1; gota(p.x + (R() - .5) * .05, p.y + (R() - .5) * .05, p.z + (R() - .5) * .05, d.x * v + (R() - .5) * s, d.y * v + R() * 1.5 - .2, d.z * v + (R() - .5) * s, .0035 + R() * R() * .0095) }
  }
  function tickSangre(dt) {
    uT.value = reloj; if (!mGotas) return; let j = 0; for (let i = 0; i < go.n; i++) {
      const a = i * 3; go.v[a + 1] -= G * dt; const ar = Math.exp(-dt * .8); go.v[a] *= ar; go.v[a + 2] *= ar; const x = go.x[a] += go.v[a] * dt, y = go.x[a + 1] += go.v[a + 1] * dt, z = go.x[a + 2] += go.v[a + 2] * dt, r = go.r[i]; go.t[i] += dt; const vh = Math.hypot(go.v[a], go.v[a + 2]);
      if (y <= H(x, z) || go.t[i] > 3) { if (r > .005 && go.t[i] <= 3) marca(x, z, r * (7 + RG() * 6), vh > 1.6 ? 2 : RG() < .3 ? 1 : 0, 120, 0, Math.atan2(go.v[a], go.v[a + 2]), 1 + Math.min(.8, vh * .2)); continue }
      if (j !== i) { const b = j * 3; for (let k = 0; k < 3; k++) { go.x[b + k] = go.x[a + k]; go.v[b + k] = go.v[a + k] } go.r[j] = r; go.t[j] = go.t[i] } const s = Math.hypot(vh, go.v[a + 1]); b1.set(go.v[a], go.v[a + 1], go.v[a + 2]).normalize(); q1.setFromUnitVectors(EJE_Y, b1); m1.compose(b2.set(x, y, z), q1, b3.set(r, r * (1 + Math.min(2.2, s * .35)), r)); mGotas.setMatrixAt(j, m1); j++
    } go.n = j; mGotas.count = j; if (j) mGotas.instanceMatrix.needsUpdate = true; if (sucio) { mMarcas.instanceMatrix.needsUpdate = true; aS.needsUpdate = true; sucio = false }
  }
  const rastros = new Map();
  /** Gotas del herido: llamar cada fotograma con su posición. Determinista por id: todos ven casi el mismo rastro */
  function rastro(id, pos, dt, op) {
    if (!OP.sangre) return; let r = rastros.get(id); if (!r) { r = { x: pos.x, z: pos.z, p: .3, t: 0, R: azar(semillaDe(id) * 97 + 11), ux: 0, uz: 0 }; rastros.set(id, r) }
    const dx = pos.x - r.x, dz = pos.z - r.z, l = Math.hypot(dx, dz); r.x = pos.x; r.z = pos.z; if (l > 8) return; r.t += dt; r.p -= l + dt * .22; if (l > .001) { r.ux += (dx / l - r.ux) * .2; r.uz += (dz / l - r.uz) * .2 }
    if (r.p > 0) return; const R = r.R, f = (op && op.fuerza != null ? op.fuerza : 1) * Math.max(.45, 1 - r.t / 90), v = l / Math.max(dt, .001); r.p = (.35 + R() * 1.1) / f; const n = R() < .28 ? 3 : 1;
    for (let i = 0; i < n; i++) { const la = (op && op.lado || (R() < .5 ? -1 : 1)) * (.1 + R() * .14), at = (R() - .5) * .5; marca(pos.x + r.uz * la + r.ux * at, pos.z - r.ux * la + r.uz * at, (.1 + R() * R() * .19) * (.7 + f * .3), v > 3 ? 2 : R() < .35 ? 1 : 0, OP.vidaRastro, 0, v > 3 ? Math.atan2(r.ux, r.uz) : R() * 6.28, v > 3 ? 1.25 : 1) }
  }
  function tickCharco(c, dt) { // mancha oscura que se extiende despacio bajo el abatido
    if (!c.charco || !OP.sangre || c.chN >= 9 || (!c.dormido && (c.vmax > .8 || !c.suelo))) return; c.chT -= dt; if (c.chT > 0 && !c.chI) return;
    const P = c.M.B, R = c.R, n = c.chI ? 9 : 1; for (let k = 0; k < n && c.chN < 9; k++) { const cab = c.chCab && c.chN % 2; a1.copy(cab ? P.poll : P.cF).lerp(P.cR, cab ? 0 : .1 + R() * .15); const a = R() * 6.28, d = R() * (.1 + c.chN * .022) * c.M.alto; marca(a1.x + Math.cos(a) * d, a1.z + Math.sin(a) * d, Math.min(1.1, c.M.alto) * (.26 + R() * .2), 3, OP.vidaMancha, c.chI ? .01 : 5 + R() * 4); c.chN++ } c.chT = .4 + R() * .5;
  }

  // =====================================================================================================
  // 7. BUCLE Y API
  // =====================================================================================================
  let ms = 0; const orden = [];
  function actualizar(dt) {
    const t0 = performance.now(); dt = clamp(+dt || 0, 0, .1); reloj += dt;
    for (const [o, c] of cuerpos) {
      if (!o.parent) { soltar(c.M); cuerpos.delete(o); continue }
      if (!c.dormido) { c.ac += dt; let n = 0; while (c.ac >= PASO && n++ < 20 && !c.dormido) { paso(c); c.ac -= PASO } if (n >= 20) c.ac = 0; dibujar(c) }
      else { raiz(c); if (movido(c.M)) escribir(c.M) }
      if (c.avisaCaida) { avisa('caida', o, { fuerza: c.avisaCaida, persona: c.M.bip }); c.avisaCaida = 0 }
      tickCharco(c, dt);
      if (c.vivo && (c.dormido || (c.suelo && c.vmax < 1.1 && c.t > .8) || c.t > 3)) { c.esp -= dt; if (c.esp <= 0) levantar(o, c) }
    }
    orden.length = 0; for (const L of vivos.values()) if (!L.presa) orden.push(L); for (const L of vivos.values()) if (L.presa) orden.push(L); for (const L of orden) tickVivo(L, dt);
    tickSangre(dt); ms += (performance.now() - t0 - ms) * .05;
  }
  function levantar(o, c) { const g = c.M.G; poseDe(c, g); cuerpos.delete(o); soltar(c.M); o.userData.fisica = false; const L = vivo(o); if (L) L.lev = { I: false, t: 0, dur: c.dur, x: (g.cF.x + g.cR.x) / 2, z: (g.cF.z + g.cR.z) / 2 } }
  /** Deja el objeto como estaba (al reciclarlo o quitarlo de la escena) */
  function liberar(o) { const M = modelos.get(o); cuerpos.delete(o); vivos.delete(o); if (M) { soltar(M); if (M.crin) { o.remove(M.crin); M.crin.geometry.dispose(); M.crin.material.dispose() } } if (o.userData) o.userData.fisica = false; modelos.delete(o) }
  /** Cacería nueva: suelta todo y borra la sangre */
  function limpiar() { for (const o of [...cuerpos.keys(), ...vivos.keys()]) liberar(o); rastros.clear(); iM = nM = go.n = 0; if (mMarcas) mMarcas.count = mGotas.count = 0 }
  function sangre(b) { if (b !== undefined) { OP.sangre = !!b; if (mMarcas) { mGotas.visible = mMarcas.visible = OP.sangre; if (!OP.sangre) go.n = iM = nM = mGotas.count = mMarcas.count = 0 } } return OP.sangre }
  /** Zona y lado de un impacto a partir del punto (mundo). Para rellenar el mensaje de red */
  function zonaDe(o, p) { const M = modelo(o); if (!M) return { zona: 'panza', lado: 1, trasera: false }; o.updateWorldMatrix(true, false); o.matrixWorld.decompose(a1, q1, a2); ponV(a3, p).sub(a1).applyQuaternion(q1.invert()); const lado = a3.x < 0 ? -1 : 1; let zona = 'panza'; if (M.bip ? a3.y > M.alto * .84 : a3.z > lerp(M.nbR.z, M.pollR.z, .7) && a3.y > M.panza * .7) zona = 'cabeza'; else if (a3.y < M.panza * .92) zona = 'pata'; else if (!M.bip && a3.z > lerp(M.ejeB, M.ejeA, .62)) zona = 'codillo'; return { zona, lado, trasera: a3.z < (M.ejeA + M.ejeB) / 2 } }
  function estadisticas() { let ac = 0; for (const c of cuerpos.values()) if (!c.dormido) ac++; return { cuerpos: cuerpos.size, activos: ac, dormidos: cuerpos.size - ac, vivos: vivos.size, gotas: go.n, marcas: nM, ms: +ms.toFixed(3) } }
  const api = { abatir, herir, agarre, voltear, derribar, aviso, embestida, golpear, derriboPropio, camaraDerribo, rastro, liberar, limpiar, actualizar, sangre, estadisticas, zonaDe, al, corregir,
    controla: o => cuerpos.has(o), ocupado: o => cuerpos.has(o) || !!(vivos.get(o) && vivos.get(o).lev), preparar: o => !!modelo(o), cuerpo: o => cuerpos.get(o) || null, modelo };
  return api;
}
