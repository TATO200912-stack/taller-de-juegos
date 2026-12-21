// ===================== EDAD, SEXO Y GENES =====================
// edad: 0 = cachorro de 8 semanas · 0,15 = 4 meses · 0,35 = joven de 8 meses · 0,5 = adulto · 0,8 = empieza a encanecer · 1 = veterano
const EDADES = [0, .15, .35, .5, 1];
const CRECE = { cabW: [.70, .82, .95, 1, 1.02], cabL: [.67, .80, .93, 1, 1], hoc: [.56, .77, .96, 1, 1], domo: [.20, .10, 0, 0, 0], ojo: [1.16, 1.10, 1, 1, .97], cueL: [.36, .55, .90, 1, 1], cueW: [.50, .62, .84, 1, 1.04], troL: [.39, .57, .90, 1, 1], troW: [.46, .60, .83, 1, 1.04], barr: [1, .45, 0, 0, .24], patL: [.385, .60, .97, 1, .99], patW: [.60, .73, .89, 1, .97], pieW: [.60, .76, .99, 1, 1], orS: [.74, .86, 1.07, 1, 1], colL: [.36, .56, .95, 1, 1] };
const crece = (k, e) => { const T = CRECE[k]; let i = 0; while (i < 3 && e > EDADES[i + 1]) i++; const t = lim((e - EDADES[i]) / (EDADES[i + 1] - EDADES[i]), 0, 1); return mezcla(T[i], T[i + 1], t * t * (3 - 2 * t) * .4 + t * .6); };
const VIENTRE = [[-.36, .53], [-.28, .52], [-.21, .528], [-.14, .54], [-.07, .522], [0, .47], [.06, .412], [.12, .366], [.18, .345], [.30, .42]];
const enTabla = (T, x) => { if (x <= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (x <= T[i][0]) return mezcla(T[i - 1][1], T[i][1], (x - T[i - 1][0]) / (T[i][0] - T[i - 1][0])); return T[T.length - 1][1]; };
const TRONCO = new Set(['cuerpo', 'lum1', 'pelvis', 'tor1', 'tor2']), CABEZA = new Set(['cabeza', 'mandibula', 'lengua1', 'lengua2', 'lengua3', 'oreja1I', 'oreja2I', 'oreja1D', 'oreja2D']);

const GEOS = new Map();
// Reposo (esqueleto + malla) de un galgo con esa edad, en medidas «normalizadas» a la cruz del adulto, y k = tamaño real
function reposoEdad(r, edad, hembra, ind) { // ind: rasgos propios de cada perro, -1..1 [cabeza, hocico, pecho, hondura, cuello, pata, hueso, oreja]
  ind = ind || [0, 0, 0, 0, 0, 0, 0, 0];
  edad = Math.round(lim(edad, 0, 1) * 100) / 100; const clave = edad + (hembra ? 'h' : 'm') + (r.geo ? '' : 'x') + ind.map(x => x.toFixed(2)).join(); if (GEOS.has(clave) && GEOS.get(clave).base === r) return GEOS.get(clave);
  const c = {}; for (const n in CRECE) c[n] = crece(n, edad); if (hembra) { const h = suave(.1, .5, edad); c.cabW *= 1 - .05 * h; c.troW *= 1 - .03 * h; c.cueW *= 1 - .05 * h; c.patW *= 1 - .04 * h; }
  { const q = .35 + .65 * suave(.1, .45, edad), [a, b, d, e_, f, g_, h, o] = ind.map(x => x * q); c.cabW *= 1 + .065 * a; c.cabL *= 1 + .035 * b; c.hoc *= 1 + .06 * b; c.troW *= 1 + .045 * d; c.cueL *= 1 + .07 * f; c.cueW *= 1 + .05 * d; c.patL *= 1 + .025 * g_; c.troL *= 1 - .02 * g_; c.patW *= 1 + .06 * h; c.pieW *= 1 + .04 * h; c.orS *= 1 + .12 * o; c.pecho = 1 + .07 * e_; }
  const J0 = {}; for (const n in r.J) J0[n] = new T3.Vector3(...r.J[n]); const HO = J0.cabeza, HA = new T3.Vector3(0, -.30, .954).normalize(), HV = new T3.Vector3(0, HA.z, -HA.y), v = new T3.Vector3();
  // deformación previa: hocico corto y cráneo abombado, barriga
  const previa = (p, wt, wc, o) => { o.copy(p); if (wc > .01) { v.copy(p).sub(HO); let u = v.dot(HA), a = v.dot(HV); const u2 = u > .088 ? .088 + (u - .088) * c.hoc : u, a2 = a + (a > 0 ? a * c.domo * 1.5 * suave(-.03, .02, u) * suave(.13, .06, u) : 0), an = 1 + (1 - c.hoc) * .35 * suave(.09, .20, u); v.x = p.x * an; v.y = 0; v.z = 0; v.addScaledVector(HA, u2).addScaledVector(HV, a2 * mezcla(1, an, suave(.09, .2, u))).add(HO); o.lerp(v, wc); }
    if (wt > .01 && c.barr > 0) { const b = enTabla(VIENTRE, p.z), q = lim((.655 - p.y) / Math.max(.655 - b, .05), 0, 1.05), z = suave(-.34, -.22, p.z) * suave(.17, .08, p.z), baja = Math.max(0, b - .405) + .022; wt = wt * wt * (3 - 2 * wt); o.y -= wt * z * q * q * baja * c.barr; o.x *= 1 + wt * z * suave(.1, .6, q) * .42 * c.barr; }
    if (wt > .01 && p.y < .60) o.y -= wt * (c.pecho - 1) * (.60 - p.y) * suave(-.08, .08, p.z); return o; };
  const cero = new T3.Vector3(), J1 = {}; for (const n in J0) J1[n] = previa(J0[n], 0, CABEZA.has(n) ? 1 : 0, new T3.Vector3());
  const hijoDe = { esc: 'hum', hum: 'rad', rad: 'car', car: 'ded', fem: 'tib', tib: 'met', met: 'dedp' }, S = {}, seg = {};
  const matriz = (u, sl, sw) => { const d = sl - sw; return new T3.Matrix3().set(sw + d * u.x * u.x, d * u.x * u.y, d * u.x * u.z, d * u.y * u.x, sw + d * u.y * u.y, d * u.y * u.z, d * u.z * u.x, d * u.z * u.y, sw + d * u.z * u.z); };
  const arma = tr => { for (const n of r.orden) {
    const L = n.slice(-1), b = n.replace(/[ID]$/, ''); let u, sl, sw; if (TRONCO.has(n)) { u = _Zz; sl = c.troL; sw = c.troW; } else if (/^cue/.test(n)) { u = v.copy(J0.cabeza).sub(J0.cue1).normalize(); sl = c.cueL; sw = c.cueW; } else if (/^oreja/.test(n)) { u = _Zz; sl = sw = c.orS; } else if (CABEZA.has(n)) { u = HA; sl = c.cabL; sw = c.cabW; } else if (/^cola/.test(n)) { const i = +n[4], s = i < 7 ? J0['cola' + (i + 1)] : new T3.Vector3(...r.ex.cola); u = v.copy(s).sub(J0[n]).normalize(); sl = c.colL; sw = (c.patW + c.colL) * .5; }
    else if (b === 'ded' || b === 'dedp') { u = _Zz; sl = sw = c.pieW; } else { u = v.copy(J0[hijoDe[b] + L]).sub(J0[n]).normalize(); if (b === 'esc') { sl = mezcla(c.troW, c.patL, .35); sw = c.troW; } else { sl = c.patL * (/^(fem|tib|met)$/.test(b) ? tr : 1); sw = b === 'fem' || b === 'hum' ? mezcla(c.patW, c.troW, .55) : c.patW; } } S[n] = matriz(u, sl, sw); }
    const J = {}; for (const n of r.orden) { const pa = r.padre[n]; J[n] = pa ? J1[n].clone().sub(J1[pa]).applyMatrix3(S[pa]).add(J[pa]) : J1[n].clone(); } return J; };
  // la pata trasera se ajusta para que manos y pies pisen a la misma altura
  let a = .6, b = 1.6, J; for (let i = 0; i < 26; i++) { const m = (a + b) / 2; J = arma(m); if ((J.dedpI.y - J0.dedpI.y * c.pieW) > (J.dedI.y - J0.dedI.y * c.pieW)) a = m; else b = m; }
  const suelo = J.dedI.y - J0.dedI.y * c.pieW, cruz = J.escI.y - suelo + .035 * c.troW, k = cruz / (J0.escI.y + .035), z0 = J.cuerpo.z - J0.cuerpo.z * k, R = { base: r, orden: r.orden, padre: r.padre, J: {}, ex: {}, dedo: r.dedo * c.pieW / k, escala: 1, k, edad, c };
  const pon = p => { p.y -= suelo; p.z -= z0; return p.multiplyScalar(1 / k); }; for (const n in J) { const p = pon(J[n]); R.J[n] = [p.x, p.y, p.z]; }
  const de = (p, n, wc) => { const q = previa(new T3.Vector3(...p), 0, wc, new T3.Vector3()).sub(J1[n]).applyMatrix3(S[n]).multiplyScalar(1 / k); return [q.x + R.J[n][0], q.y + R.J[n][1], q.z + R.J[n][2]]; }; R.ex = { ...r.ex, anilla: de(r.ex.anilla, 'cue2', 0), boca: de(r.ex.boca, 'cabeza', 1), nariz: de(r.ex.nariz, 'cabeza', 1), cola: de(r.ex.cola, 'cola7', 0), oreja: de(r.ex.oreja, 'oreja2I', 0) };
  R.pecho = R.J.tor2[1] - (J0.tor2.y - .345) * c.troW / k; R.gordo = c.troW / k; R.zanca = c.patL / k; // altura del esternón y grosor relativo del tronco
  if (r.geo) {
    const g0 = r.geo, P = g0.attributes.position, N = g0.attributes.normal, I = g0.attributes.skinIndex, W = g0.attributes.skinWeight, A = g0.attributes._ra, n = P.count, p2 = new Float32Array(n * 3), n2 = new Float32Array(n * 3), p = new T3.Vector3(), q = new T3.Vector3(), t = new T3.Vector3(), s = new T3.Vector3(), nn = new T3.Vector3(), nm = r.orden, inv = nm.map(x => S[x].clone().invert()), tro = nm.map(x => TRONCO.has(x) ? 1 : 0), cab = nm.map(x => CABEZA.has(x) ? 1 : 0), Jn = nm.map(x => J1[x]), Jf = nm.map(x => new T3.Vector3(...R.J[x])), ojos = [new T3.Vector3(), new T3.Vector3()], cu = [0, 0];
    for (let i = 0; i < n; i++) if (Math.abs(A.getW(i) - .25) < .1) { const l = P.getX(i) > 0 ? 0 : 1; ojos[l].x += P.getX(i); ojos[l].y += P.getY(i); ojos[l].z += P.getZ(i); cu[l]++; } ojos.forEach((o, l) => o.multiplyScalar(1 / Math.max(cu[l], 1)));
    for (let i = 0; i < n; i++) {
      p.set(P.getX(i), P.getY(i), P.getZ(i)); nn.set(N.getX(i), N.getY(i), N.getZ(i)); let wt = 0, wc = 0; for (let j = 0; j < 4; j++) { const w = W.getComponent(i, j), b_ = I.getComponent(i, j); wt += w * tro[b_]; wc += w * cab[b_]; } const ti = A.getW(i); if (Math.abs(ti - .25) < .1) { const o = ojos[p.x > 0 ? 0 : 1]; p.sub(o).multiplyScalar(c.ojo).add(o); }
      previa(p, wt, wc, q); s.set(0, 0, 0); v.set(0, 0, 0); for (let j = 0; j < 4; j++) { const w = W.getComponent(i, j); if (!w) continue; const b_ = I.getComponent(i, j), nb = nm[b_]; t.copy(q).sub(Jn[b_]).applyMatrix3(S[nb]).multiplyScalar(1 / k).add(Jf[b_]); s.addScaledVector(t, w); t.copy(nn).applyMatrix3(inv[b_]); v.addScaledVector(t, w); }
      v.normalize(); p2[i * 3] = s.x; p2[i * 3 + 1] = s.y; p2[i * 3 + 2] = s.z; n2[i * 3] = v.x; n2[i * 3 + 1] = v.y; n2[i * 3 + 2] = v.z;
    }
    const g = new T3.BufferGeometry(); for (const x in g0.attributes) g.setAttribute(x, g0.attributes[x]); g.setAttribute('_p0', P); g.setAttribute('position', new T3.BufferAttribute(p2, 3)); g.setAttribute('normal', new T3.BufferAttribute(n2, 3)); g.setIndex(g0.index);
    if (c.barr > .02) { // la barriga cambia la forma de verdad: normales nuevas, mezcladas con las esculpidas
      const h = new T3.BufferGeometry(); h.setAttribute('position', g.attributes.position); h.setIndex(g0.index); h.computeVertexNormals(); const M = h.attributes.normal.array; for (let i = 0; i < n; i++) { let wt = 0; for (let j = 0; j < 4; j++) wt += W.getComponent(i, j) * tro[I.getComponent(i, j)]; if (A.getW(i) > .1) wt = 0; wt = wt > .97 ? 1 : wt * wt * wt; nn.set(mezcla(n2[i * 3], M[i * 3], wt), mezcla(n2[i * 3 + 1], M[i * 3 + 1], wt), mezcla(n2[i * 3 + 2], M[i * 3 + 2], wt)).normalize(); n2[i * 3] = nn.x; n2[i * 3 + 1] = nn.y; n2[i * 3 + 2] = nn.z; } }
    R.geo = g; R.inv = nm.map((x, i) => new T3.Matrix4().makeTranslation(-Jf[i].x, -Jf[i].y, -Jf[i].z));
  }
  if (GEOS.size > 60) { const f = GEOS.keys().next().value; GEOS.delete(f); } GEOS.set(clave, R); return R;
}

// ---- genes del pelaje. k: 'N' negro (manda) > 'b' barcino > 'y' deja ver el canela · s: 'S' color entero > 'p' manchas (dos copias = berrendo)
// tono, veta, blanco y talla: 0..1, se heredan promediando con algo de azar. semilla: el dibujo propio de cada perro
const GEN0 = { k: ['y', 'y'], s: ['S', 'S'], tono: .5, veta: .5, blanco: .3, talla: .5, semilla: 1 }, ORDEN_K = { N: 0, b: 1, y: 2 };
function genesDe(pelaje, semilla = 1) { // genes de fábrica para cada pelaje clásico
  const z = mulberry((semilla * 2654435 + 11) | 0), o = (a, b, p = .4) => z() < p ? b : a, g = { tono: z(), veta: .25 + z() * .6, talla: z(), semilla }; const s2 = [z() < .45 ? 'p' : 'S', 'S'];
  if (pelaje === 'negro') return { ...g, k: ['N', o('b', 'y')], s: s2, blanco: z() * .45 }; if (pelaje === 'canela') return { ...g, k: ['y', 'y'], s: s2, blanco: z() * .5 }; if (pelaje === 'blanco') return { ...g, k: [o('b', 'y'), 'y'], s: ['p', 'p'], blanco: .93 + z() * .07 };
  if (pelaje === 'berrendo') { const q = z(); return { ...g, k: q < .34 ? ['b', 'y'] : q < .67 ? ['N', 'y'] : ['y', 'y'], s: ['p', 'p'], blanco: .28 + z() * .4 }; } return { ...g, k: ['b', o('y', 'b', .3)], s: s2, blanco: z() * .5 };
}
function normaGenes(g) { const o = { ...GEN0, ...(g || {}) }; o.k = [].concat(o.k); o.s = [].concat(o.s); for (const c of ['tono', 'veta', 'blanco', 'talla']) o[c] = lim(+o[c] || 0, 0, 1); if (o.k.length < 2) o.k[1] = o.k[0]; if (o.s.length < 2) o.s[1] = o.s[0]; return o; }
// lo que se ve: { nombre, base: 'barcino'|'negro'|'canela', blanco 0..1 }
function pelajeDe(g) { g = normaGenes(g); const kk = [...g.k].sort((a, b) => ORDEN_K[a] - ORDEN_K[b])[0], base = kk === 'N' ? 'negro' : kk === 'b' ? 'barcino' : 'canela', p = g.s.filter(x => x === 'p').length, blanco = p === 2 ? .45 + g.blanco * .55 : p === 1 ? g.blanco * .30 : g.blanco * .10; return { base, blanco, nombre: blanco > .93 ? 'blanco' : blanco > .40 ? 'berrendo en ' + base : base, tipo: blanco > .93 ? 'blanco' : blanco > .40 ? 'berrendo' : base }; }
function cruzaGenes(pa, ma, semilla = 1) { pa = normaGenes(pa); ma = normaGenes(ma); const z = mulberry((semilla * 7368787 + 3) | 0), u = a => a[z() < .5 ? 0 : 1], m = (c, d) => lim((pa[c] + ma[c]) / 2 + (z() + z() - 1) * d, 0, 1); return { k: [u(pa.k), u(ma.k)], s: [u(pa.s), u(ma.s)], tono: m('tono', .3), veta: m('veta', .3), blanco: m('blanco', .35), talla: m('talla', .25), semilla: 1 + Math.floor(z() * 99999) }; }
