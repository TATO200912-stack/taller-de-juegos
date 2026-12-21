// Galgos en la llanura · criadero.js — agente «Criadero» (equipo Claude 1)
// Cría, cuidado, entrenamiento, herencia y camadas. Cómo integrarlo: proyectos/galgos/NOTAS.md
// Primera parte: reglas puras (sirven también en Node, sin pantalla). Segunda: corral 3D, minijuegos y fichas.
const { PI, sin, cos, abs, min, max, hypot, atan2, round, floor, exp, sqrt } = Math, TAU = PI * 2;
const cl = (v, a, b) => v < a ? a : v > b ? b : v, le = (a, b, k) => a + (b - a) * k, an = a => { a %= TAU; return a > PI ? a - TAU : a < -PI ? a + TAU : a };
let R = Math.random; const rr = (a, b) => a + R() * (b - a), de = l => l[floor(R() * l.length)];
const mulb = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 };
const conAzar = (r, f) => { const v = R; R = r; try { return f() } finally { R = v } };

// ================= REGLAS =================
export const VERSION = 2, CLAVE = 'galgos-criadero';
export const ATR = ['salida', 'velocidad', 'quiebro', 'fondo', 'vista'];
const GEN_ATR = 8, GEN_TAM = 6, GEN_CAR = 4; // alelos por carácter (la mitad de cada progenitor)
export const EDAD = { joven: 2, adulto: 4, veterano: 24, retirado: 36 }; // en jornadas
export const MAX_CASA = 8, GESTA = 2, DESCANSO_CAMADA = 8, MAX_CAMADAS = 3;
// Topes de carrera. Los debe aplicar el anfitrión con validarCollera(): cualidades 1..5 en el orden del juego
// (velocidad, fondo, quiebro, vista), mul de velocidad, sal de salida, obed de obediencia y fo de frescura.
export const TOPES = { c: [5, 4.36, 4.3, 4], cmin: 1.8, mul: [.97, 1.02], sal: [.9, 1.15], obed: [.85, 1.15], fo: [50, 100] };
const CARS = {
  alegre: { d: 'Se encariña enseguida', vin: 1.3 },
  inquieto: { d: 'Aprende antes la salida y la velocidad', a: { salida: 1.2, velocidad: 1.12 } },
  noble: { d: 'Se cansa menos al entrenar', car: .8 },
  sereno: { d: 'Aprende antes el fondo y la vista', a: { fondo: 1.15, vista: 1.2 } },
  listo: { d: 'Aprende un poco antes de todo', a: { salida: 1.07, velocidad: 1.07, quiebro: 1.12, fondo: 1.07, vista: 1.07 } }
};
const NOM = { m: ['Lucero', 'Moro', 'Tordo', 'Rayo', 'Sultán', 'Cierzo', 'Romero', 'Trueno', 'Zorzal', 'Jaro', 'Quijote', 'Tizón', 'Gavilán', 'Bravío', 'Tomillo', 'Pinto', 'Ventero', 'Canelo', 'Duero', 'Farol'], h: ['Centella', 'Barcina', 'Golondrina', 'Alondra', 'Saeta', 'Jara', 'Mora', 'Niebla', 'Retama', 'Flecha', 'Dulcinea', 'Perdiz', 'Chispa', 'Encina', 'Paloma', 'Linda', 'Brisa', 'Amapola', 'Mancha', 'Trigueña'] };
const CASAS = ['los Molina', 'la casa del cartero', 'la maestra del pueblo', 'los de la panadería', 'el molinero', 'la familia Robles', 'los pastores de la dehesa', 'la veterinaria', 'los Huertas', 'la casa de la fuente'], VECINOS = ['Eusebio', 'Remedios', 'el tío Lucas', 'Amparo', 'los de la noria', 'Basilio', 'la Herminia'];

const bits = (n, p) => Array.from({ length: n }, () => R() < p ? 1 : 0), suma = l => l.reduce((a, b) => a + b, 0);
// Pelaje: serie K (negro, barcino y canela, por orden de dominancia) y serie S (entero domina a manchado; dos copias dan blanco)
const KS = ['N', 'B', 'c'];
function nuevosGenes(p = .5) {
  const g = {}; for (const a of ATR) g[a] = bits(GEN_ATR, p); g.tam = bits(GEN_TAM, .5); g.ene = bits(GEN_CAR, .5); g.ape = bits(GEN_CAR, .55);
  const k = () => { const r = R(); return r < .2 ? 'N' : r < .55 ? 'B' : 'c' }, s = () => R() < .64 ? 'S' : 's'; g.k = [k(), k()]; g.s = [s(), s()]; return g }
export function pelajeDe(g) { const m = suma(g.s.map(q => q === 's' ? 1 : 0)); if (m === 2) return 'blanco'; if (m === 1) return 'berrendo'; return g.k.includes('N') ? 'negro' : g.k.includes('B') ? 'barcino' : 'canela' }
export function caracterDe(g) { const e = suma(g.ene) / GEN_CAR, a = suma(g.ape) / GEN_CAR; if (e === .5) return a > .5 ? 'alegre' : 'listo'; return e > .5 ? (a >= .5 ? 'alegre' : 'inquieto') : (a >= .5 ? 'noble' : 'sereno') }
export const tamDe = g => suma(g.tam) / GEN_TAM; // 0 menudo .. 1 grande
export function cruzarGenes(a, b) { // cada pareja de alelos: uno de cada progenitor, con alguna mutación
  const h = {}; for (const c of [...ATR, 'tam', 'ene', 'ape']) { h[c] = []; for (let i = 0; i < a[c].length; i += 2) for (const q of [a, b]) { let v = q[c][i + (R() < .5 ? 0 : 1)]; if (R() < .015) v = 1 - v; h[c].push(v) } }
  for (const c of ['k', 's']) h[c] = [de(a[c]), de(b[c])]; return h }

// Parentesco: coeficiente de Wright a partir del archivo de antepasados
export function parentesco(arc, a, b, memo = new Map()) {
  if (!a || !b || !arc[a] || !arc[b]) return a && a === b ? .5 : 0; const k = a < b ? a + ',' + b : b + ',' + a; if (memo.has(k)) return memo.get(k); memo.set(k, 0);
  const [x, y] = a > b ? [a, b] : [b, a], q = arc[x]; const v = x === y ? .5 * (1 + parentesco(arc, q.p, q.m, memo)) : .5 * (parentesco(arc, q.p, y, memo) + parentesco(arc, q.m, y, memo)); memo.set(k, v); return v }
export const vigorDe = F => 1 - .8 * cl(F || 0, 0, .5);

export const edadDe = (e, d) => d.pres ? 10 : e.jor - d.nac;
export function etapa(e, d) { if (d.ret) return 'retirado'; const j = edadDe(e, d); return j < EDAD.joven ? 'cachorro' : j < EDAD.adulto ? 'joven' : j < EDAD.veterano ? 'adulto' : j < EDAD.retirado ? 'veterano' : 'retirado' }
export const crecido = (e, d) => { const j = edadDe(e, d); return j >= 4 ? 1 : [.16, .38, .62, .82][max(0, j)] }; // edad 0..1 para el modelo
export function techo(d, a) { const t = tamDe(d.g) - .5; return cl((52 + 6 * suma(d.g[a])) * vigorDe(d.F) + (a === 'velocidad' ? t * 5 : a === 'quiebro' ? -t * 5 : 0), 30, 100) }
export function valor(e, d, a) { const j = edadDe(e, d), v = j > EDAD.veterano ? max(.86, 1 - (j - EDAD.veterano) * (a === 'vista' || a === 'quiebro' ? .005 : .012)) : 1; return techo(d, a) * (.55 + .45 * d.ent[a]) * v }
export const animo = d => round(cl(.5 * d.vin + .3 * (100 - d.car) + .2 * d.form, 0, 100));

// De la ficha a la simulación. Lo que sale de aquí ya respeta los topes
export function atributosDeCarrera(f) {
  if (f && Array.isArray(f.c)) return validarAtributos(f); const e = f._e || { jor: (f.nac || 0) + 10 }, v = a => valor(e, f, a), k = x => (x - 35) / 60, T = TOPES.c, q = (x, t) => 2.6 + k(x) * (t - 2.6);
  const vi = v('vista') * .6 + v('salida') * .4;
  return validarAtributos({ c: [q(v('velocidad'), T[0]), q(v('fondo'), T[1]), q(v('quiebro'), T[2]), q(vi, T[3])], mul: .988 + .03 * k(v('velocidad')) + (f.form - 75) * .00012, sal: .92 + .21 * k(v('salida')), obed: .88 + .0022 * f.vin + .0005 * animo(f), fo: 62 + f.form * .3 + (100 - f.car) * .09 }) }
const num = (v, a, b, d) => { v = typeof v === 'number' ? v : NaN; return Number.isFinite(v) ? cl(v, a, b) : d }, dos = v => round(v * 1000) / 1000;
export function validarAtributos(o) { o = o && typeof o === 'object' ? o : {}; const c = Array.isArray(o.c) ? o.c : [];
  return { c: TOPES.c.map((t, i) => dos(num(c[i], TOPES.cmin, t, 3))), mul: dos(num(o.mul, ...TOPES.mul, 1)), sal: dos(num(o.sal, ...TOPES.sal, 1)), obed: dos(num(o.obed, ...TOPES.obed, 1)), fo: round(num(o.fo, ...TOPES.fo, 90)) } }
export const PELAJES = ['barcino', 'negro', 'canela', 'blanco', 'berrendo'];
export const limpiaNombre = (s, d = 'Galgo') => String(typeof s === 'string' ? s : '').replace(/[^\p{L}\p{N} .'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14) || d;
// Para el anfitrión: convierte lo que mande un invitado en dos galgos seguros, o null si no vale
export function validarCollera(l) { if (!Array.isArray(l) || l.length !== 2 || l.some(f => !f || typeof f !== 'object')) return null;
  return l.map(f => ({ n: limpiaNombre(f.n), p: PELAJES.includes(f.p) ? f.p : 'canela', id: num(f.id, 0, 1e9, 0) | 0, sem: num(f.sem, 1, 1e9, 1) | 0, tam: dos(num(f.tam, 0, 1, .5)), ...validarAtributos(f) })) }

// ---- perros y partida guardada
const HOY = () => ({ com: 0, agu: 0, cep: 0, pas: 0, jue: 0, des: 0, cari: 0, ent: 0, cor: 0 });
const PAL = () => ({ car: 0, cob: 0, pts: 0, mej: 0, kmh: 0 });
function perro(e, o) { const d = { id: e.sig++, n: '', sx: R() < .5 ? 'm' : 'h', nac: e.jor, p: 0, m: 0, F: 0, ent: Object.fromEntries(ATR.map(a => [a, 0])), vin: 25, car: 0, form: 75, les: 0, ret: 0, pres: 0, sem: 1 + floor(R() * 9999), pal: PAL(), hoy: HOY(), cams: 0, ultCam: -99, gest: null, ...o }; if (!d.n) d.n = libre(e, d.sx); return d }
function libre(e, sx) { const us = new Set([...e.perros, ...(e.camIni || []), ...(e.nac ? e.nac.crias : [])].map(d => d.n)), l = NOM[sx].filter(n => !us.has(n)); return de(l.length ? l : NOM[sx]) }
const ficharc = (d, x = {}) => ({ n: d.n, sx: d.sx, p: d.p, m: d.m, pel: pelajeDe(d.g), ...x });
export function nuevoEstado() {
  const e = { v: VERSION, sem: floor(R() * 1e9), jor: 1, sig: 1, perros: [], arc: {}, collera: [0, 0], camIni: [], nac: null, fam: 0, corrida: 0, diario: ['Empieza tu criadero'] };
  // dos adultos modestos, prestados
  for (const [n, sx, k] of [['Morena', 'h', ['N', 'c']], ['Compás', 'm', ['c', 'c']]]) { const g = nuevosGenes(.3); g.k = k; g.s = ['S', 'S']; for (const a of ATR) g[a] = [1, 1, 1, 0, 0, 0, 0, 0]; const d = perro(e, { n, sx, g, pres: 1, vin: 45, nac: -9 }); for (const a of ATR) d.ent[a] = .25 + .1 * R(); e.perros.push(d); e.arc[d.id] = ficharc(d) }
  e.collera = e.perros.map(d => d.id);
  // la camada de salida: cuatro cachorros con pelaje, carácter y punto fuerte distintos
  const padre = perro(e, { n: 'Cartucho', sx: 'm', g: nuevosGenes(.5) }), madre = perro(e, { n: 'Solana', sx: 'h', g: nuevosGenes(.5) }); padre.g.k = ['N', 'c']; padre.g.s = ['S', 's']; madre.g.k = ['B', 'c']; madre.g.s = ['S', 's']; e.arc[padre.id] = ficharc(padre); e.arc[madre.id] = ficharc(madre);
  const fu = [...ATR].sort(() => R() - .5), vp = new Set(), vc = new Set();
  for (let i = 0; i < 4; i++) { let g, t = 0; do { g = cruzarGenes(padre.g, madre.g); for (const a of ATR) g[a] = bits(GEN_ATR, .42); g.ene = bits(GEN_CAR, .5); g.ape = bits(GEN_CAR, .5) } while (t++ < 400 && (vp.has(pelajeDe(g)) || vc.has(caracterDe(g)))); vp.add(pelajeDe(g)); vc.add(caracterDe(g));
    while (suma(g[fu[i]]) < 6) g[fu[i]][floor(R() * GEN_ATR)] = 1; e.camIni.push(perro(e, { g, sx: i % 2 ? 'm' : 'h', p: padre.id, m: madre.id })) }
  return e }
export const fuerte = d => [...ATR].sort((a, b) => techo(d, b) - techo(d, a))[0];
export const enCasa = e => e.perros.filter(d => !d.pres && etapa(e, d) !== 'retirado');
export function elegirInicial(e, id, n) { const d = (e.camIni || []).find(q => q.id === id); if (!d) return null; for (const q of e.camIni) if (q !== d) e.arc[q.id] = ficharc(q, { fam: de(CASAS) }); d.n = limpiaNombre(n, d.n); d.nac = e.jor; e.perros.push(d); e.arc[d.id] = ficharc(d); e.camIni = null; apunta(e, d.n + ' llega a casa'); return d }
function apunta(e, t) { e.diario.unshift('Jornada ' + e.jor + '. ' + t); e.diario.length = min(e.diario.length, 40) }
export function renombrar(e, d, n) { d.n = limpiaNombre(n, d.n); if (e.arc[d.id]) e.arc[d.id].n = d.n }

// por qué no puede correr (o '' si puede)
export function pegaCorrer(e, d) { if (!d) return 'No está'; const t = etapa(e, d); if (t === 'cachorro' || t === 'joven') { const f = EDAD.adulto - edadDe(e, d); return `Correrá dentro de ${f} ${f === 1 ? 'jornada' : 'jornadas'}` } if (t === 'retirado') return 'Está retirado'; if (d.les) return 'Se recupera de unas agujetas'; if (d.gest && !d.gest.fuera) return 'Espera camada'; if (d.sx === 'h' && e.jor - d.ultCam < 2) return 'Está con su camada'; return '' }
export function colleraDe(e) { const l = [...new Set(e.collera)].map(i => e.perros.find(d => d.id === i)).filter(d => d && !pegaCorrer(e, d)); for (const d of e.perros) if (l.length < 2 && d.pres && !l.includes(d)) l.push(d); return l.slice(0, 2) }
export function fichaCarrera(e, d) { return { id: d.id, n: d.n, p: pelajeDe(d.g), sem: d.sem, tam: dos(tamDe(d.g)), sx: d.sx, ...atributosDeCarrera({ ...d, _e: e }) } }

export const CUIDADOS = { com: { n: 'Dar de comer', vin: 2, form: 3 }, agu: { n: 'Agua fresca', vin: 1.5, car: -5 }, cep: { n: 'Cepillar', vin: 3.5 }, pas: { n: 'Pasear', vin: 3.5, form: 2 }, jue: { n: 'Jugar', vin: 3.5, car: -8 }, des: { n: 'Día de descanso', vin: .5 } };
const masVinculo = (d, x) => { d.vin = min(100, d.vin + x * (CARS[caracterDe(d.g)].vin || 1) * (.35 + .65 * (100 - d.vin) / 75)) };
export function cuidar(e, d, q) { const c = CUIDADOS[q]; if (q === 'cari') { if (d.hoy.cari >= 3) return false; d.hoy.cari++; masVinculo(d, 1); return true } if (!c || d.hoy[q] || (q === 'des' && d.hoy.ent)) return false; d.hoy[q] = 1; masVinculo(d, c.vin); d.form = cl(d.form + (c.form || 0), 0, 100); d.car = cl(d.car + (c.car || 0), 0, 100); return true }
export function pegaEntrenar(e, d, a) { const t = etapa(e, d); if (d.pres) return 'Es prestado: entrena con su dueño'; if (t === 'retirado') return 'Está retirado: ahora enseña a los jóvenes'; if (d.les) return 'Se recupera: hoy toca descansar'; if (d.gest && !d.gest.fuera) return 'Espera camada'; if (d.sx === 'h' && e.jor - d.ultCam < 2) return 'Está con su camada'; if (d.hoy.des) return 'Hoy es su día de descanso'; if (t === 'cachorro' && a && a !== 'salida' && a !== 'vista') return 'De cachorro solo juega a la salida y a la vista'; if (d.hoy.ent >= (t === 'cachorro' ? 1 : 2)) return 'Ya ha entrenado bastante hoy'; if (d.car > 88) return 'Está muy cansado: que descanse'; return '' }
export const maestros = e => e.perros.filter(d => !d.pres && ['veterano', 'retirado'].includes(etapa(e, d)) && !d.les).length;
export function entrenar(e, d, a, nota) { // nota 0..1 del minijuego
  nota = cl(+nota || 0, 0, 1); const t = etapa(e, d), C = CARS[caracterDe(d.g)], v0 = valor(e, d, a), joven = t === 'cachorro' || t === 'joven', ap = (C.a && C.a[a] || 1) * (joven ? 1.12 : t === 'veterano' ? .7 : 1) * (joven && maestros(e) ? 1.12 : 1) * (.9 + animo(d) / 500) * (1 - .55 * cl((d.car - 45) / 45, 0, 1));
  d.ent[a] = min(1, d.ent[a] + .21 * (.15 + .85 * nota) * ap * (1 - d.ent[a])); d.car = min(100, d.car + (a === 'fondo' ? 32 : t === 'cachorro' ? 14 : 27) * (C.car || 1)); d.hoy.ent++; masVinculo(d, 1.2); return { antes: v0, ahora: valor(e, d, a), cansado: d.car > 72, maestro: joven && maestros(e) > 0 } }

// ---- cría
export function pegaCriar(e, d) { const t = etapa(e, d); if (d.pres) return 'Es prestado: su dueño no quiere crías'; if (t === 'cachorro' || t === 'joven') return 'Es muy joven'; if (t === 'retirado') return 'Ya está retirado'; if (d.les) return 'Se está recuperando'; if (d.gest) return 'Espera camada'; if (d.vin < 60) return `Necesita más vínculo: ${round(d.vin)} de 60`; if (d.car > 70) return 'Está cansado'; if (d.sx === 'h') { if (d.cams >= MAX_CAMADAS) return 'Ya ha criado bastante'; const f = DESCANSO_CAMADA - (e.jor - d.ultCam); if (f > 0) return `Descansa ${f} ${f === 1 ? 'jornada' : 'jornadas'} más` } return '' }
export function vecinos(e, sx) { const per = floor(e.jor / 4); return conAzar(mulb(e.sem + per * 977 + (sx === 'm' ? 5 : 11)), () => [0, 1, 2].map(i => ({ vec: per * 10 + i, n: NOM[sx][(per * 3 + i * 7 + e.sem) % 20], sx, g: nuevosGenes(.52 + i * .04), F: 0, p: 0, m: 0, sem: 1 + floor(R() * 9999), due: VECINOS[(per + i * 2 + e.sem) % VECINOS.length], ent: Object.fromEntries(ATR.map(a => [a, .55 + .3 * R()])) }))) }
export function mirarCruce(e, a, b) { const F = a.vec != null || b.vec != null ? 0 : parentesco(e.arc, a.id, b.id); return { F, vigor: vigorDe(F), prohibido: F >= .2, aviso: F >= .2 ? 'Son familia muy cercana: este cruce no se hace.' : F > .01 ? `Son parientes: las crías perderían un ${round((1 - vigorDe(F)) * 100)} % de vigor.` : '' } }
export function cruzar(e, a, b) { const mad = a.sx === 'h' ? a : b, pad = a.sx === 'h' ? b : a; if (mad.sx !== 'h' || pad.sx !== 'm') return 'Hacen falta una hembra y un macho'; if (mad.vec != null && pad.vec != null) return 'Uno de los dos tiene que ser tuyo'; if (e.nac || e.perros.some(d => d.gest)) return 'Ya hay una camada en camino';
  for (const d of [mad, pad]) if (d.vec == null) { const p = pegaCriar(e, d); if (p) return d.n + ': ' + p } const c = mirarCruce(e, mad, pad); if (c.prohibido) return c.aviso;
  const ref = d => { if (d.vec == null) return d.id; const id = e.sig++; e.arc[id] = ficharc(d, { due: d.due }); return id }, pi = ref(pad), mi = ref(mad), car = mad.vec == null ? mad : pad; // si la hembra es de un vecino, cría en su casa y las crías vienen después
  car.gest = { fin: e.jor + GESTA, p: pi, m: mi, F: c.F, gp: pad.g, gm: mad.g, fuera: mad.vec != null ? 1 : 0 }; apunta(e, `${pad.n} y ${mad.n} esperan camada`); return '' }
function parir(e, d) { const q = d.gest, n = 3 + (R() < .72 ? 1 : 0) + (R() < .45 ? 1 : 0) + (R() < .2 ? 1 : 0), crias = []; e.nac = { p: q.p, m: q.m, jor: e.jor, crias }; for (let i = 0; i < n; i++) crias.push(perro(e, { g: cruzarGenes(q.gp, q.gm), p: q.p, m: q.m, F: q.F })); if (!q.fuera) { d.cams++; d.ultCam = e.jor } d.gest = null; return n }
export function repartirCamada(e, ids, nombres = {}) { if (!e.nac) return 'No hay camada'; if (enCasa(e).length + ids.length > MAX_CASA) return `En casa caben ${MAX_CASA}`; let f = 0; for (const d of e.nac.crias) { d.n = limpiaNombre(nombres[d.id], d.n); if (ids.includes(d.id)) { d.nac = e.jor; e.perros.push(d); e.arc[d.id] = ficharc(d) } else { f++; e.fam++; e.arc[d.id] = ficharc(d, { fam: de(CASAS) }) } } e.nac = null; apunta(e, `Camada: ${ids.length} en casa y ${f} con familias de confianza`); return '' }
export function darEnFamilia(e, d) { if (d.pres || d.gest) return ''; const c = de(CASAS); e.arc[d.id] = ficharc(d, { fam: c }); e.perros = e.perros.filter(q => q !== d); e.collera = e.collera.map(i => i === d.id ? 0 : i); e.fam++; apunta(e, `${d.n} vive ahora con ${c}`); return c }
export function retirar(e, d) { d.ret = 1; e.collera = e.collera.map(i => i === d.id ? 0 : i); apunta(e, `${d.n} se retira con honores`) }

// ---- el paso de una jornada. Nada empeora por no entrar: solo avanza cuando el jugador quiere
export function pasarJornada(e) {
  const parte = [], ea = new Map(e.perros.map(d => [d.id, etapa(e, d)])); e.jor++;
  for (const d of [...e.perros]) { if (d.pres) { d.car = 0; d.hoy = HOY(); d.form = max(d.form, 75); continue }
    const c = d.car, ha = d.hoy.ent || d.hoy.cor; if (c > 78) d.form = max(35, d.form - (c - 78) * .7); else d.form += ((ha ? 94 : d.hoy.des ? 86 : 78) - d.form) * (ha ? .3 : .18);
    if (d.les) { d.les = max(0, d.les - (d.hoy.des ? 2 : 1)); if (!d.les) parte.push(`${d.n} ya está bien del todo.`) } else if (c > 82 && R() < (c - 82) * .02) { d.les = 2; parte.push(`${d.n} tiene agujetas de tanto entrenar. Con dos jornadas de descanso se le pasa.`) }
    d.car = max(0, c * (d.hoy.des ? .2 : .5) - (d.hoy.des ? 12 : 8)); d.hoy = HOY();
    if (d.gest && e.jor >= d.gest.fin && !e.nac) { const n = parir(e, d); parte.push(`¡Ha nacido la camada! ${n} cachorros sanos.`) }
    const t = etapa(e, d); if (t !== ea.get(d.id)) { if (t === 'joven') parte.push(`${d.n} ya no es un cachorro: puede entrenarlo todo.`); if (t === 'adulto') { parte.push(`${d.n} ya es ${d.sx === 'h' ? 'adulta' : 'adulto'} y puede correr.`); const i = e.collera.findIndex(i => { const q = e.perros.find(x => x.id === i); return !q || q.pres }); if (i >= 0) e.collera[i] = d.id } if (t === 'veterano') parte.push(`${d.n} es ${d.sx === 'h' ? 'veterana' : 'veterano'}: corre un poco menos y ayuda a enseñar a los jóvenes.`); if (t === 'retirado') { retirar(e, d); parte.push(`${d.n} se retira con honores después de ${d.pal.car} carreras. Se queda en casa.`) } } }
  if (!parte.length) parte.push('Noche tranquila en el corral.'); parte.forEach(p => apunta(e, p)); return parte }
export function carrera(e, r) { // {ids?, cobro, quien?, puntos, kmh, finPartida}
  r = r && typeof r === 'object' ? r : {}; if (r.puntos != null || r.cobro != null || r.ids) { const ids = Array.isArray(r.ids) ? r.ids : colleraDe(e).map(d => d.id); for (const id of ids) { const d = e.perros.find(q => q.id === id); if (!d) continue; const p = d.pal, pts = round(num(r.puntos, 0, 999, 0)); p.car++; if (r.cobro && (r.quien == null || r.quien === id)) p.cob++; p.pts += pts; p.mej = max(p.mej, pts); p.kmh = max(p.kmh, round(num(r.kmh, 0, 75, 0))); if (!d.pres) { d.car = min(85, d.car + 15); d.hoy.cor = 1; masVinculo(d, 1); for (const a of ATR) d.ent[a] += .012 * (1 - d.ent[a]) } } e.corrida = 1 }
  if (r.finPartida && e.corrida) { e.corrida = 0; return pasarJornada(e) } return null }

// ================= GUARDADO: todo lo que entra se reconstruye campo a campo =================
const MIGRA = { 1: o => { for (const d of o.perros || []) if (d) { d.form = d.form ?? d.forma; d.vin = d.vin ?? d.vinculo; d.car = d.car ?? d.carga } return o } };
const ent = (v, a, b, d) => floor(num(v, a, b, d)), lista = v => Array.isArray(v) ? v : [], obj = v => v && typeof v === 'object' ? v : {};
function sanGenes(g) { g = obj(g); const s = {}, B = (k, n) => { const l = lista(g[k]); s[k] = Array.from({ length: n }, (_, i) => l[i] === 1 ? 1 : l[i] === 0 ? 0 : i % 2) }; for (const a of ATR) B(a, GEN_ATR); B('tam', GEN_TAM); B('ene', GEN_CAR); B('ape', GEN_CAR); s.k = [0, 1].map(i => KS.includes(lista(g.k)[i]) ? g.k[i] : 'c'); s.s = [0, 1].map(i => lista(g.s)[i] === 's' ? 's' : 'S'); return s }
function sanPerro(d, e) { if (!d || typeof d !== 'object') return null; const id = ent(d.id, 1, 1e9, 0); if (!id) return null; const E = obj(d.ent), P = obj(d.pal), H = obj(d.hoy), o = { id, n: limpiaNombre(d.n), sx: d.sx === 'h' ? 'h' : 'm', nac: ent(d.nac, -99, e.jor, e.jor), p: ent(d.p, 0, id - 1, 0), m: ent(d.m, 0, id - 1, 0), F: num(d.F, 0, .5, 0), ent: {}, vin: num(d.vin, 0, 100, 25), car: num(d.car, 0, 100, 0), form: num(d.form, 0, 100, 75), les: ent(d.les, 0, 4, 0), ret: d.ret ? 1 : 0, pres: d.pres ? 1 : 0, sem: ent(d.sem, 1, 1e6, 1), pal: {}, hoy: HOY(), cams: ent(d.cams, 0, 9, 0), ultCam: ent(d.ultCam, -99, e.jor, -99), gest: null, g: sanGenes(d.g) };
  for (const a of ATR) o.ent[a] = num(E[a], 0, 1, 0); for (const k in PAL()) o.pal[k] = ent(P[k], 0, k === 'kmh' ? 75 : k === 'mej' ? 999 : 1e7, 0); for (const k in o.hoy) o.hoy[k] = ent(H[k], 0, 3, 0);
  const q = d.gest; if (q && typeof q === 'object') o.gest = { fin: ent(q.fin, 0, e.jor + 9, e.jor + 1), p: ent(q.p, 0, 1e9, 0), m: ent(q.m, 0, 1e9, 0), F: num(q.F, 0, .5, 0), gp: sanGenes(q.gp), gm: sanGenes(q.gm), fuera: q.fuera ? 1 : 0 }; return o }
export function sanear(o) { // devuelve un estado válido o null
  if (!o || typeof o !== 'object' || !Array.isArray(o.perros)) return null; let v = ent(o.v, 0, 1e6, 0); if (!v || v > VERSION) return null; while (v < VERSION) { o = MIGRA[v](o); v++ }
  const e = { v: VERSION, sem: ent(o.sem, 0, 1e9, 1), jor: ent(o.jor, 1, 1e6, 1), sig: 1, perros: [], arc: {}, collera: [], camIni: null, nac: null, fam: ent(o.fam, 0, 1e6, 0), corrida: o.corrida ? 1 : 0, diario: lista(o.diario).slice(0, 40).filter(t => typeof t === 'string').map(t => t.slice(0, 160)) }, vis = new Set(), mete = l => lista(l).map(d => sanPerro(d, e)).filter(d => d && !vis.has(d.id) && vis.add(d.id));
  let n = 0, pr = 0; e.perros = mete(o.perros).filter(d => d.pres ? pr++ < 2 : etapa(e, d) === 'retirado' || n++ < MAX_CASA).slice(0, 60); const ci = mete(o.camIni).slice(0, 4); if (ci.length) e.camIni = ci; const N = obj(o.nac), c = mete(N.crias).slice(0, 6); if (c.length) e.nac = { p: ent(N.p, 0, 1e9, 0), m: ent(N.m, 0, 1e9, 0), jor: ent(N.jor, 0, e.jor, e.jor), crias: c };
  if (!e.perros.some(d => d.pres)) return null; if (e.perros.every(d => d.pres) && !e.camIni && e.jor < 2) return null;
  let mx = 0; const A = obj(o.arc); for (const k of Object.keys(A).slice(0, 900)) { const id = ent(+k, 1, 1e9, 0), q = A[k]; if (!id || !q || typeof q !== 'object') continue; const r = { n: limpiaNombre(q.n), sx: q.sx === 'h' ? 'h' : 'm', p: ent(q.p, 0, id - 1, 0), m: ent(q.m, 0, id - 1, 0), pel: PELAJES.includes(q.pel) ? q.pel : 'canela' }; for (const x of ['fam', 'due']) if (typeof q[x] === 'string') r[x] = q[x].slice(0, 40); e.arc[id] = r; mx = max(mx, id) }
  for (const d of e.perros) if (!e.arc[d.id]) e.arc[d.id] = ficharc(d); for (const i of vis) mx = max(mx, i); e.sig = max(ent(o.sig, 1, 1e9, 1), mx + 1); e.collera = [0, 1].map(i => ent(lista(o.collera)[i], 0, 1e9, 0)); return e }
function podar(e) { const k = Object.keys(e.arc); if (k.length < 500) return; const v = new Set(), ve = (i, n) => { if (!i || v.has(i) || n > 7 || !e.arc[i]) return; v.add(i); ve(e.arc[i].p, n + 1); ve(e.arc[i].m, n + 1) }; for (const d of [...e.perros, ...(e.nac ? e.nac.crias : [])]) { ve(d.id, 0); ve(d.p, 1); ve(d.m, 1); if (d.gest) { ve(d.gest.p, 1); ve(d.gest.m, 1) } } for (const i of k) if (!v.has(+i)) delete e.arc[i] }
const suma32 = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36) };
export function aTexto(e) { const b = btoa(Array.from(new TextEncoder().encode(JSON.stringify(e)), c => String.fromCharCode(c)).join('')); return 'GALGOS2.' + suma32(b) + '.' + b }
export function deTexto(t) { t = String(t ?? '').replace(/\s+/g, ''); if (!t) return { error: 'Pega aquí el texto de tu copia.' }; if (t.length > 4e6) return { error: 'Ese texto es demasiado largo para ser una copia.' }; const m = /^GALGOS\d+\.([0-9a-z]+)\.([A-Za-z0-9+/=]+)$/.exec(t); if (!m) return { error: 'Ese texto no es una copia del criadero. Cópialo entero, desde GALGOS.' }; if (suma32(m[2]) !== m[1]) return { error: 'La copia está incompleta o cambiada. Cópiala otra vez entera.' }; try { const e = sanear(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[2]), c => c.charCodeAt(0))))); return e ? { e } : { error: 'La copia es de otra versión o está dañada.' } } catch (x) { return { error: 'La copia está dañada.' } } }
export function guardar(e, alm = globalThis.localStorage) { try { podar(e); const j = JSON.stringify(e), a = alm.getItem(CLAVE); if (a && a !== j) alm.setItem(CLAVE + '-ant', a); alm.setItem(CLAVE, j); return true } catch (x) { return false } }
export function cargar(alm = globalThis.localStorage) { for (const k of [CLAVE, CLAVE + '-ant']) { let t = null; try { t = alm.getItem(k); if (!t) continue; const e = sanear(JSON.parse(t)); if (e) return { e, rescatado: k !== CLAVE } } catch (x) { } if (t) try { alm.setItem(CLAVE + '-roto', t) } catch (x) { } } return { e: null } }
