// Personas de La Movida: cuerpos de todas las edades y complexiones, caras con rasgos (ojos que parpadean, cejas,
// nariz, boca que habla, orejas), pelo con mechones y ropa de ciudad y de playa; andar con peso, correr y bailar.
// Cada persona es UNA malla con esqueleto (una sola llamada de dibujo). Los huesos conservan los nombres de siempre
// (cabeza, bD.hombro, bD.codo, bI..., pI.mus, pI.rod) para que armas.js, historia.js, red.js y los demás sigan igual.
// Además, crearGentio(): los peatones de la calle, el rastro, el parque y la playa, con su vida y sus reacciones.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { junta, caja, cil, esf, MAT, azar } from './base.js';

export const PIELES = [0xf1c7a4, 0xe0ac86, 0xc68b62, 0x9a6440, 0x6e4430, 0xf5d2b8];
export const PELOS = [0x1c1410, 0x3a2416, 0x6a3e22, 0xb07a3a, 0xd8b46a, 0x8a2a1a, 0x101010, 0xe8e0d8];
export const ROPAS = [0x1e1e24, 0xf2f2f2, 0xc0392b, 0x2a5aa8, 0x2f8a5a, 0xe8b23a, 0x8a3ab0, 0xe86a9a, 0x3ab0c0, 0x5a5a62, 0xa8743a, 0xff5a3a];
export const PANT = [0x22283a, 0x1a1a1e, 0x3a4a6a, 0x6a5a48, 0xd8d0c0, 0x4a4a52];
const CANAS = [0xb8b4ae, 0xd8d4cc, 0x9a9690, 0xeeeae4];
const ROPA_SOBRIA = [0x1e1e24, 0x3a3a44, 0x5a4a3a, 0x2a3a5a, 0x6a6a72, 0x8a7a62, 0x3a4a3a, 0xd8d0c0, 0x7a2a2a, 0x4a3a5a];
const ROPA_PLAYA = [0xe84a3a, 0x2a8ae8, 0xf2c12e, 0x3ac86a, 0xff7a9a, 0x1a1a2a, 0xffffff, 0x3ad0d8, 0xff8a2a, 0x8a5ad8];
const VAQUEROS = [0x2a3a5a, 0x3a4a6a, 0x22283a, 0x4a5a7a, 0x1a1a1e];
const OJOS = [0x3a2414, 0x5a3a1e, 0x2a5a8a, 0x3a6a4a, 0x6a5a3a, 0x1e1410, 0x4a3420];
const CALZADO = { zapatillas: [0xf4f4f4, 0x1a1a1a, 0xc0392b, 0xe8e0d0, 0x2a5aa8], zapatos: [0x1a1210, 0x3a2416, 0x5a3a22], botas: [0x3a2a1e, 0x1a1a1a, 0x6a4a2a], chanclas: [0x2a8ae8, 0xe84a3a, 0x1a1a1a, 0xf2c12e] };

/* ---------- utilidades ---------- */
const suave = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const _c1 = new THREE.Color(), _c2 = new THREE.Color();
const mezcla = (a, b, k) => _c1.set(a).lerp(_c2.set(b), k).getHex();
const osc = (a, k) => _c1.set(a).multiplyScalar(k).getHex();
/** Azar con semilla: la misma persona sale igual cada vez (importante para el jugador y los amigos). */
function semillero(s) { let a = Math.floor(s * 4294967296) >>> 0 || 7; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hashA = (A) => { let h = 2166136261; const s = JSON.stringify([A.piel, A.pelo, A.peinado, A.arriba, A.ropa, A.ropa2, A.pant, A.chica]); for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0) / 4294967296; };
const de = (r, L) => L[r() * L.length | 0];

/** Datos al azar de una persona adulta (los usan el jugador, la policía, los dependientes...). */
export function aspecto(semilla = Math.random()) {
  const chica = semilla < .5, r = Math.random;
  const arriba = chica ? azar(['camiseta', 'sudadera', 'vestido', 'chaqueta', 'top']) : azar(['camiseta', 'sudadera', 'chaqueta', 'camisa']);
  return { chica, piel: azar(PIELES), pelo: azar(PELOS), peinado: chica ? azar(['largo', 'coleta', 'media', 'rizos', 'mono']) : azar(['corto', 'rapado', 'tupe', 'rizos', 'gorra']),
    arriba, ropa: azar(ROPAS), ropa2: azar(ROPAS), pant: azar(PANT), zap: azar([0xf4f4f4, 0x1a1a1a, 0xc0392b, 0xe8e0d0]),
    cara: r(), altura: chica ? .95 + r() * .06 : .97 + r() * .07, comp: azar(['normal', 'normal', 'normal', 'delgado', 'fuerte', 'grueso']),
    barba: chica ? null : azar([null, null, null, 'sombra', 'sombra', 'barba', 'bigote']), gafas: r() < .12 ? azar(['vista', 'sol']) : null, ojos: azar(OJOS) };
}

/** Un peatón cualquiera: niños, jóvenes, adultos y mayores, de ciudad, de deporte, de fiesta o de playa. */
export function aspectoPeaton(tipo = 'ciudad', semilla = Math.random()) {
  const r = semillero(semilla), chica = r() < .5, u = r();
  const edad = tipo === 'nino' ? 'nino' : tipo === 'mayor' ? 'mayor' : tipo === 'fiesta' ? 'joven' : u < .08 ? 'nino' : u < .24 ? 'mayor' : u < .55 ? 'joven' : 'adulto';
  const mayor = edad === 'mayor', nino = edad === 'nino';
  const A = { chica, edad, cara: r(), piel: de(r, PIELES), ojos: de(r, OJOS), pelo: mayor ? (r() < .75 ? de(r, CANAS) : de(r, PELOS.slice(0, 3))) : de(r, PELOS.slice(0, 7)),
    altura: nino ? .6 + r() * .16 : mayor ? (chica ? .9 : .94) + r() * .06 : (chica ? .94 : .97) + r() * .08,
    comp: nino ? 'delgado' : de(r, mayor ? ['normal', 'grueso', 'delgado', 'normal'] : ['normal', 'normal', 'delgado', 'fuerte', 'grueso', 'normal']),
    barba: chica || nino ? null : de(r, mayor ? [null, 'bigote', 'barba', null] : [null, null, 'sombra', 'sombra', 'barba', 'bigote', null]),
    gafas: nino ? null : r() < (mayor ? .45 : .14) ? (mayor ? 'vista' : de(r, ['vista', 'sol', 'sol'])) : null, zap: 0xf4f4f4, calzado: 'zapatillas', estampado: 'liso' };
  const ROP = mayor ? ROPA_SOBRIA : ROPAS;
  A.ropa = de(r, ROP); A.ropa2 = de(r, ROP); A.pant = de(r, mayor ? [...PANT, 0x5a4a3a] : [...PANT, ...VAQUEROS]);
  A.peinado = chica ? de(r, mayor ? ['media', 'mono', 'corto', 'rizos'] : ['largo', 'coleta', 'media', 'rizos', 'mono', 'trenza', 'bob', 'flequillo', 'afro']) : de(r, mayor ? ['calvo', 'entradas', 'corto', 'calvo'] : ['corto', 'rapado', 'tupe', 'rizos', 'gorra', 'entradas', 'flequillo', 'afro', 'corto']);
  if (chica && A.peinado === 'afro' && A.piel !== 0x6e4430 && A.piel !== 0x9a6440) A.peinado = 'rizos';
  if (!chica && A.peinado === 'afro' && A.piel !== 0x6e4430 && A.piel !== 0x9a6440) A.peinado = 'rizos';
  if (tipo === 'playa') {
    A.arriba = r() < .7 ? 'banador' : de(r, chica ? ['vestido', 'tirantes', 'camiseta'] : ['tirantes', 'camiseta']); A.abajo = chica ? 'corto' : 'banador';
    A.ropa = de(r, ROPA_PLAYA); A.ropa2 = de(r, ROPA_PLAYA); A.pant = de(r, ROPA_PLAYA); A.calzado = 'chanclas'; A.zap = de(r, CALZADO.chanclas);
    if (r() < .35) A.sombrero = de(r, [0xe8d4a0, 0xf2f2f2, 0xd8b46a]); if (!nino && r() < .5) A.gafas = 'sol'; if (A.peinado === 'gorra' && r() < .5) A.peinado = 'corto';
  } else if (tipo === 'deporte') {
    A.arriba = de(r, ['deporte', 'tirantes', 'deporte']); A.abajo = chica ? de(r, ['mallas', 'corto']) : 'corto'; A.ropa = de(r, [0xe84a3a, 0x2a8ae8, 0x1a1a1e, 0xf2f2f2, 0x3ac86a, 0xff7a9a]); A.ropa2 = de(r, [0xf2f2f2, 0x1a1a1e, 0xf2c12e]);
    A.pant = de(r, [0x1a1a1e, 0x2a2a3a, 0x3a3a4a]); A.calzado = 'zapatillas'; A.zap = de(r, CALZADO.zapatillas); A.cascos = r() < .6; if (A.peinado === 'largo' || A.peinado === 'media') A.peinado = 'coleta';
  } else if (tipo === 'fiesta') {
    A.arriba = chica ? de(r, ['vestido', 'top', 'chaqueta', 'vestido']) : de(r, ['camisa', 'chaqueta', 'camiseta', 'polo']); A.abajo = chica ? de(r, ['falda', 'pantalon']) : 'pantalon';
    A.ropa = de(r, [0x111114, 0xc0392b, 0x8a3ab0, 0xf2f2f2, 0xe86a9a, 0x2a5aa8, 0xe8b23a]); A.ropa2 = de(r, [0xf2f2f2, 0x111114, 0xd8b45a]); A.pant = de(r, [0x111114, 0x1a1a22, 0x22283a]);
    A.calzado = chica ? 'zapatos' : de(r, ['zapatos', 'zapatillas']); A.zap = A.calzado === 'zapatos' ? de(r, [0x111111, 0x8a1a2a, 0xd8b45a]) : 0xf4f4f4; if (A.peinado === 'gorra') A.peinado = 'tupe';
  } else {
    const fresco = tipo !== 'invierno';
    A.arriba = nino ? de(r, ['camiseta', 'sudadera', 'camiseta']) : mayor ? de(r, chica ? ['jersey', 'abrigo', 'camisa', 'chaqueta', 'vestido'] : ['jersey', 'camisa', 'chaqueta', 'abrigo', 'polo'])
      : de(r, chica ? ['camiseta', 'sudadera', 'vestido', 'chaqueta', 'top', 'camisa', 'jersey', 'abrigo', 'polo'] : ['camiseta', 'sudadera', 'chaqueta', 'camisa', 'polo', 'jersey', 'traje', 'abrigo', 'camiseta']);
    A.abajo = nino ? de(r, ['corto', 'pantalon']) : chica ? de(r, ['pantalon', 'pantalon', 'falda', 'corto', 'mallas']) : de(r, fresco ? ['pantalon', 'pantalon', 'pantalon', 'corto'] : ['pantalon']);
    if (A.arriba === 'traje') { A.ropa = de(r, [0x1a1a22, 0x2a2a3a, 0x3a3a44, 0x4a4038]); A.pant = A.ropa; A.ropa2 = de(r, [0xf2f2f2, 0xd8e4f0]); A.abajo = 'pantalon'; A.calzado = 'zapatos'; }
    A.calzado ??= mayor ? de(r, ['zapatos', 'zapatos', 'zapatillas']) : de(r, ['zapatillas', 'zapatillas', 'zapatos', 'botas']); A.zap = de(r, CALZADO[A.calzado]);
    A.estampado = r() < .3 ? de(r, ['rayas', 'cuadros', 'logo']) : 'liso';
    A.bolso = !nino && (chica ? r() < .55 : r() < .1) ? de(r, [0x3a2416, 0x1a1a1a, 0xc0392b, 0xd8c8a8, 0x6a4a2a]) : null;
    A.mochila = !A.bolso && (nino ? r() < .5 : r() < .14) ? de(r, ROPAS) : null;
  }
  return A;
}

/** Rellena lo que falte de forma fija (sin azar), para que los aspectos antiguos guardados sigan saliendo igual. */
function completar(A0) {
  const A = { ...A0 }, r = semillero(A.cara ?? hashA(A));
  A.cara ??= r(); A.edad ??= 'adulto'; A.altura ??= 1; A.comp ??= 'normal'; A.ojos ??= de(r, OJOS);
  A.piel ??= PIELES[0]; A.pelo ??= PELOS[0]; A.peinado ??= A.chica ? 'largo' : 'corto'; A.arriba ??= 'camiseta'; A.ropa ??= ROPAS[0]; A.ropa2 ??= ROPAS[1]; A.pant ??= PANT[0]; A.zap ??= 0xf4f4f4;
  A.abajo ??= A.arriba === 'vestido' ? 'nada' : 'pantalon'; A.calzado ??= A.arriba === 'traje' ? 'zapatos' : 'zapatillas'; A.estampado ??= 'liso';
  A.maniqui ??= A.piel === 0xf2f2f2 && A.pelo === 0xf2f2f2;
  return A;
}

/* ---------- piezas: geometrías con color por vértice ---------- */
const MAT_GENTE = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, metalness: 0 });
MAT_GENTE.name = 'gente';
const ruidoV = (i) => { const s = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return s - Math.floor(s) - .5; };
/** Pinta una geometría: color fijo o función (x, y, z) -> color; con un poco de grano para que no quede plano. */
function colorea(g, c, grano = .05, fn = null) {
  const p = g.attributes.position, n = p.count, a = new Float32Array(n * 3), k = new THREE.Color(), b = new THREE.Color(c);
  for (let i = 0; i < n; i++) { let cc = b; if (fn) { const r = fn(p.getX(i), p.getY(i), p.getZ(i)); if (r != null) cc = k.set(r); } const m = 1 + ruidoV(i) * grano; a[i * 3] = cc.r * m; a[i * 3 + 1] = cc.g * m; a[i * 3 + 2] = cc.b * m; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
const S = (r, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, s = 12) => new THREE.SphereGeometry(r, s, Math.max(5, s * .65 | 0)).scale(sx, sy, sz).translate(x, y, z);
const Cy = (r1, r2, h, x = 0, y = 0, z = 0, s = 12) => new THREE.CylinderGeometry(r1, r2, h, s).translate(x, y, z);
/** Gira una pieza sobre su propio centro (no sobre el origen del hueso). */
const gz = (g, ax, a) => { g.computeBoundingBox(); const c = g.boundingBox.getCenter(new THREE.Vector3()); g.translate(-c.x, -c.y, -c.z); g['rotate' + ax](a); return g.translate(c.x, c.y, c.z); };
const Bx = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
/** Torno con el perfil subdividido (más filas de vértices: las rayas y los bordes de la ropa salen limpios). */
const Lt = (pts, s = 20, sub = 3) => { const P = []; for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < sub; k++) { const u = k / sub; P.push([pts[i][0] + (pts[i + 1][0] - pts[i][0]) * u, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * u]); } P.push(pts[pts.length - 1]); return new THREE.LatheGeometry(P.map(([r, y]) => new THREE.Vector2(Math.max(.001, r), y)), s); };
/** Miembro cónico de y=0 a y=-largo, con las puntas redondeadas. */
const miembro = (r1, r2, largo, s = 12) => [Cy(r1, r2, largo, 0, -largo / 2, 0, s), S(r2, 0, -largo, 0, 1, 1, 1, s)];
/** Mechones: el color varía en franjas alrededor de la cabeza, como el pelo de verdad. */
const vetas = (c, cx = 0, cz = 0, k = .3) => { const b = new THREE.Color(c), o = new THREE.Color(); return (x, y, z) => { const a = Math.atan2(x - cx, z - cz), v = .5 + .5 * Math.sin(a * 37 + y * 30) * Math.sin(a * 11 + 1.3); return o.copy(b).multiplyScalar(1 - k * .55 + v * k); }; };

const GEO_SOMBRA = new THREE.CircleGeometry(.34, 20).rotateX(-Math.PI / 2);
const MAT_SOMBRA = new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .26, depthWrite: false });

export function crearPersona(A0 = aspecto()) {
  const A = completar(A0), R = semillero(A.cara);
  const ch = A.chica, nino = A.edad === 'nino', mayor = A.edad === 'mayor', mq = A.maniqui, piel = A.piel, pelo = A.pelo;
  const grueso = A.comp === 'grueso' ? 1 : 0, fuerte = A.comp === 'fuerte' ? 1 : 0, delgado = A.comp === 'delgado' ? 1 : 0;
  const W = (ch ? .9 : 1) * (1 + fuerte * .1 - delgado * .07 + grueso * .08), Wc = ch ? 1.1 : 1;
  const ar = A.arriba, ab = A.abajo, Rp = A.ropa, R2 = A.ropa2, PA = A.pant;
  const traje = ar === 'traje', abierta = ar === 'chaqueta' || traje || ar === 'abrigo', sinMangas = ['top', 'vestido', 'banador', 'tirantes'].includes(ar);
  const mangaLarga = ['sudadera', 'chaqueta', 'camisa', 'abrigo', 'jersey'].includes(ar) || traje, pechoDesnudo = ar === 'banador' && !ch;
  const labio = mezcla(piel, ch ? 0xb0404a : 0x9a5048, ch ? .45 : .3), pielO = osc(piel, .86), mejilla = mezcla(piel, 0xd86a5a, .12);

  /* huesos */
  const B = [], hueso = (padre, x, y, z) => { const b = new THREE.Bone(); b.position.set(x, y, z); padre?.add(b); B.push(b); return b; };
  const raiz = hueso(null, 0, 0, 0), cadera = hueso(raiz, 0, .94, 0), torso = hueso(cadera, 0, .04, 0), pecho = hueso(torso, 0, .22, 0);
  const cuello = hueso(pecho, 0, .335, 0), cabeza = hueso(cuello, 0, .09, 0), parp = hueso(cabeza, 0, .102, .088), boca = hueso(cabeza, 0, .029, .082);
  const brazo = (s) => { const hombro = hueso(pecho, s * .19 * W, .262, -.01), codo = hueso(hombro, 0, -.29, 0), mano = hueso(codo, 0, -.235, 0); return { hombro, codo, mano, s }; };
  const pierna = (s) => { const mus = hueso(cadera, s * .088 * (ch ? 1.07 : 1) * (1 + grueso * .12), -.04, 0), rod = hueso(mus, 0, -.44, 0), pie = hueso(rod, 0, -.4, 0); return { mus, rod, pie, s }; };
  const bI = brazo(1), bD = brazo(-1), pI = pierna(1), pD = pierna(-1);
  const hMovil = hueso(bD.mano, 0, -.07, .03), hVaso = hueso(bI.mano, 0, -.065, .04);
  raiz.scale.setScalar(A.altura); if (nino) cabeza.scale.setScalar(1.16 - (A.altura - .6) * .5);

  const PZ = [], pon = (b, geo, c, det = false, grano = .05, fn = null) => { for (const g of [geo].flat()) PZ.push({ b, geo: colorea(g, c, grano, fn), det }); };

  /* tronco: abdomen (torso) y pecho, con la forma según la complexión; la ropa decide el color de cada vértice */
  const rayas = A.estampado === 'rayas', cuadros = A.estampado === 'cuadros', logo = A.estampado === 'logo';
  const colTronco = (zona) => (x, y, z) => {
    const yy = zona === 'pecho' ? y + .22 : y; // altura desde la cintura
    if (pechoDesnudo) return null;
    if (ar === 'banador') return yy > .42 && !(Math.abs(x) > .045 * W && Math.abs(x) < .085 * W) ? piel : null;
    if (ar === 'top' || ar === 'tirantes') { if (yy > .47 && !(Math.abs(x) > .05 * W && Math.abs(x) < .1 * W)) return piel; if (ar === 'tirantes' && yy > .4 && Math.abs(x) > .12 * W) return piel; }
    if (ar === 'vestido' && yy > .48 && Math.abs(x) > .06) return piel;
    if (ar === 'camisa' && z > 0 && Math.abs(x) < .006) return osc(Rp, .8);
    if (ar === 'polo' && z > 0 && Math.abs(x) < .012 && yy > .42) return R2;
    if (ar === 'deporte' && Math.abs(x) > .13 * W) return R2;
    if (ar === 'sudadera' && z > .07 && yy < .24 && yy > .1 && Math.abs(x) < .1) return osc(Rp, .85);
    if (rayas && Math.floor((yy + 1) * 26) % 2) return R2;
    if (cuadros) { const q = (Math.floor((x + 1) * 22) + Math.floor((yy + 1) * 22)) % 2; return q ? mezcla(Rp, R2, .45) : null; }
    if (logo && z > .08 && Math.abs(x) < .055 && yy > .34 && yy < .44) return R2;
    return null;
  };
  const cTronco = pechoDesnudo ? piel : Rp;
  const sx = 1.16 * W, sz = .7 * (1 + grueso * .12);
  const abd = ch ? [[.1, -.02], [.142, 0], [.128, .08], [.124, .14], [.13, .2], [.13, .27]] : [[.1, -.02], [.148, 0], [.142, .08], [.14 + grueso * .02, .14], [.145, .2], [.15, .27]];
  pon(torso, Lt(abd).scale(sx * (ch ? .98 : 1), 1, sz), cTronco, false, .05, colTronco('abd'));
  const pec = ch ? [[.13, -.06], [.138, 0], [.148, .08], [.152, .15], [.15, .22], [.13, .275], [.085, .32], [.045, .345]] : [[.15, -.06], [.155, 0], [.165, .08], [.172, .16], [.17, .23], [.15, .28], [.09, .325], [.05, .345]];
  pon(pecho, Lt(pec).scale(sx, 1, sz * (fuerte ? 1.06 : 1)), cTronco, false, .05, colTronco('pecho'));
  if (grueso) pon(torso, S(.13, 0, .1, .035, 1.15, .95, .75), cTronco, false, .05, colTronco('abd'));
  if (pechoDesnudo) pon(pecho, [S(.05, .06, .15, .085, 1.1, .7, .4), S(.05, -.06, .15, .085, 1.1, .7, .4)], pielO, true, .03);
  // detalles de la ropa de arriba
  if (ar === 'sudadera') { pon(pecho, new THREE.TorusGeometry(.085, .03, 8, 16).scale(1.15 * W, 1, .9).rotateX(Math.PI / 2 - .5).translate(0, .3, -.045), Rp, true); pon(pecho, [Cy(.005, .005, .13, .035, .22, .11, 5), Cy(.005, .005, .13, -.035, .22, .11, 5)], 0xf4f4f4, true); }
  if (ar === 'camisa' || ar === 'polo' || traje) pon(pecho, [gz(Bx(.07, .025, .05, .045, .325, .055), 'Z', -.4), gz(Bx(.07, .025, .05, -.045, .325, .055), 'Z', .4)], ar === 'polo' ? R2 : traje ? R2 : Rp, true);
  if (ar === 'camisa' || ar === 'polo') pon(pecho, [.24, .15, .06].map((y) => S(.006, 0, y, .118 + (y < .1 ? .002 : 0), 1, 1, .5, 6)), 0xf0f0f0, true);
  if (abierta) { // la camisa o camiseta de debajo asoma en V, con corbata si es traje, y las solapas
    pon(pecho, Lt([[.001, -.06], [.03, -.04], [.05, .1], [.07, .27], [.04, .33], [.001, .335]], 12).scale(1, 1, .5).translate(0, 0, .072 * sz / .7), R2, false, .03);
    if (traje) pon(pecho, [gz(Bx(.028, .2, .01, 0, .15, .128 * sz / .7), 'X', .05), Bx(.03, .025, .012, 0, .27, .118 * sz / .7)], R2 === 0xf2f2f2 ? azar([0x8a1a2a, 0x1a2a5a, 0x2a2a2a]) : 0x1a1a2a, false, .05);
    pon(pecho, [1, -1].map((s) => gz(Bx(.04, .22, .012, s * .06, .2, .118 * sz / .7), 'Z', s * .3)), osc(Rp, .88), true); }
  if (ar === 'jersey') pon(pecho, new THREE.TorusGeometry(.06, .012, 6, 14).rotateX(Math.PI / 2).scale(1.1, 1, .85).translate(0, .335, .005), osc(Rp, .88), true);
  // cadera y lo de abajo
  const cAbajo = ar === 'vestido' ? Rp : ar === 'banador' && ch ? Rp : ab === 'banador' ? PA : PA;
  const cad = ch ? [[.06, -.13], [.13, -.1], [.158, -.04], [.15, .02], [.13, .06]] : [[.06, -.13], [.13, -.1], [.152, -.04], [.146, .02], [.14, .06]];
  pon(cadera, Lt(cad, 16).scale(1.12 * Wc * (1 + grueso * .14) * (ch ? 1 : W * .95), 1, .72 * (1 + grueso * .12)), cAbajo);
  if (ab === 'pantalon' && !ch && ar !== 'abrigo' && ar !== 'sudadera') pon(cadera, Lt([[.15, .025], [.153, .03], [.153, .06], [.15, .065]], 16).scale(1.12 * W * .95 * (1 + grueso * .14), 1, .73 * (1 + grueso * .12)), 0x2a2018, true);
  if (ar === 'vestido' || ab === 'falda') { const largo = ar === 'vestido' ? (mayor ? .5 : .38) : .32, cF = ar === 'vestido' ? Rp : PA; pon(cadera, Lt([[.14, .04], [.17, -.06], [.22, -largo + .02], [.225, -largo], [.05, -largo]], 18).scale(1.05 * Wc, 1, .8), cF); }
  if (ar === 'abrigo') pon(cadera, Lt([[.16, .06], [.18, -.1], [.21, -.42], [.205, -.45], [.06, -.45]], 18).scale(1.1, 1, .78), Rp, false, .05, (x, y, z) => (z > 0 && Math.abs(x) < .02 ? osc(Rp, .7) : null));
  if (A.bolso != null) { pon(pecho, gz(Bx(.025, .5, .012, 0, .08, 0), 'Z', .62).translate(0, 0, .112), osc(A.bolso, .85), true); pon(cadera, [gz(Bx(.2, .17, .07, -.2 * W, -.02, .03), 'Y', .25), gz(Bx(.2, .03, .075, -.2 * W, .07, .03), 'Y', .25)], A.bolso, false); }
  if (A.mochila != null) { pon(pecho, [Bx(.26, .32, .12, 0, .1, -.17), Bx(.2, .12, .05, 0, .02, -.24)], A.mochila); pon(pecho, [1, -1].map((s) => gz(Bx(.03, .32, .02, s * .085, .14, .108), 'X', .08)), osc(A.mochila, .7), true); }

  /* cuello y cabeza */
  pon(cuello, [Cy(.047, .052, .11, 0, .035, .005, 12)], piel, false, .03);
  const barba = !mq && A.barba;
  const cab = [S(.1, 0, .085, -.005, .9, 1.08, 1, 18)], cara = [S(.024, 0, -.002, .058, 1.25, .8, .8, 10)];
  const fnBarba = barbaF();
  pon(cabeza, cab, piel, false, .03, fnBarba);
  pon(cabeza, cara, piel, false, .03, fnBarba);
  function barbaF() { if (barba !== 'barba' && barba !== 'sombra') return null; const cB = mezcla(piel, pelo, barba === 'barba' ? .9 : .3); return (x, y, z) => { if (Math.abs(x) < .026 && y > .014 && y < .042 && z > .06) return null; if (y < .052 && z > -.03 && Math.abs(x) < .095) return cB; return null; }; }
  if (!mq) {
    pon(cabeza, [S(.022, .044, .052, .06, 1, .8, .6, 8), S(.022, -.044, .052, .06, 1, .8, .6, 8)], mejilla, false, .02);
    // orejas
    for (const s of [1, -1]) { pon(cabeza, S(.022, s * .093, .075, -.004, .42, 1, .72, 10), piel, false, .03); pon(cabeza, S(.012, s * .099, .075, .0, .3, .7, .5, 6), pielO, true); }
    // nariz
    const nz = .85 + R() * .4, nzA = .9 + R() * .25;
    pon(cabeza, [gz(Bx(.016 * nzA, .046 * nz, .02, 0, .075, .094), 'X', -.22).translate(0, 0, .0), S(.0135 * nzA, 0, .05, .105, 1.12, .9, 1, 10), S(.009, .0115 * nzA, .048, .099, 1, .9, 1, 8), S(.009, -.0115 * nzA, .048, .099, 1, .9, 1, 8)], piel, false, .02);
    pon(cabeza, [S(.0038, .0065, .042, .103, 1.2, .7, 1, 5), S(.0038, -.0065, .042, .103, 1.2, .7, 1, 5)], osc(piel, .45), true, 0);
    // ojos: blanco, iris y pupila; párpados que parpadean; ojeras suaves
    const ojoX = .035, ojoY = .09, ojoZ = .086;
    for (const s of [1, -1]) {
      pon(cabeza, S(.019, s * ojoX, ojoY + .001, ojoZ - .006, 1.15, .82, .5, 10), osc(piel, .9), false, .02);
      pon(cabeza, S(.0158, s * ojoX, ojoY, ojoZ, 1, .78, .62, 10), 0xf6f2ee, false, .01);
      pon(cabeza, S(.0082, s * ojoX, ojoY - .0005, ojoZ + .0088, 1, 1, .45, 10), A.ojos, false, .1);
      pon(cabeza, S(.0042, s * ojoX, ojoY - .0005, ojoZ + .0113, 1, 1, .4, 6), 0x0a0808, false, 0);
      pon(cabeza, S(.0016, s * ojoX + .002, ojoY + .002, ojoZ + .0128, 1, 1, .4, 4), 0xffffff, true, 0);
      // párpado superior (hueso «parp»: escala y = 0,14 abierto, 1 cerrado)
      pon(parp, S(.0172, s * ojoX, -.012, -.002, 1.06, 1, .68, 10), osc(piel, .9), false, .02);
      // cejas
      const cg = mayor ? mezcla(pelo, 0x9a9690, .5) : osc(pelo, .85), gro = (ch ? .0055 : .0075) * (1 + R() * .4), incl = (R() - .5) * .25;
      pon(cabeza, gz(Bx(.036, gro, .012, s * .037, .113, .094), 'Z', s * (-.1 + incl)).translate(0, 0, 0), cg, false, .1);
    }
    // boca: labio de arriba fijo; el de abajo y el interior se abren con el hueso «boca»
    const ancho = (ch ? .92 : 1) * (.9 + R() * .2);
    pon(cabeza, S(.0105, 0, .0335, .0855, 2.4 * ancho, .55, .7, 10), labio, false, .03);
    pon(boca, S(.011, 0, -.0045, .0, 2.25 * ancho, .42, .5, 8), 0x3a1416, false, 0);
    pon(boca, S(.011, 0, -.0085, .0045, 2.2 * ancho, .7, .75, 10), labio, false, .03);
    if (barba === 'bigote' || barba === 'barba') pon(cabeza, gz(Bx(.045 * ancho, .011, .016, 0, .041, .089), 'X', -.2), osc(pelo, .95), false, .15);
    // gafas
    if (A.gafas && !nino) { const sol = A.gafas === 'sol', mont = sol ? 0x111111 : azar([0x1a1a1a, 0x5a3a22, 0x8a8a90]);
      for (const s of [1, -1]) { pon(cabeza, new THREE.TorusGeometry(.0185, .0022, 5, 14).scale(1.12, .85, 1).translate(s * ojoX, ojoY, .108), mont, true, 0); if (sol) pon(cabeza, S(.0175, s * ojoX, ojoY, .106, 1.12, .82, .25, 10), 0x0c1014, false, 0); pon(cabeza, Bx(.003, .003, .1, s * .088, ojoY + .004, .06), mont, true, 0); }
      pon(cabeza, Bx(.016, .003, .003, 0, ojoY + .004, .107), mont, true, 0); }
  } else pon(cabeza, S(.018, 0, .055, .1, 1, 1.2, 1, 8), piel, false, .02); // maniquí: solo una nariz lisa
  if (A.cascos) pon(cabeza, [new THREE.TorusGeometry(.105, .008, 5, 18, Math.PI).rotateZ(0).translate(0, .085, 0), S(.024, .1, .075, 0, .6, 1, 1, 8), S(.024, -.1, .075, 0, .6, 1, 1, 8)], 0x1a1a1e, true);

  /* pelo: casquete con raya de nacimiento, mechones por color, y el volumen de cada peinado */
  const casquete = (r = .106, alto = 1.55, incl = .45, sx = .93, sy = 1.08, sz = 1.04) => new THREE.SphereGeometry(r, 22, 12, 0, Math.PI * 2, 0, alto).rotateX(-incl).scale(sx, sy, sz).translate(0, .085, -.008);
  const ph = vetas(pelo, 0, -.01), pv = (g, det = false) => pon(cabeza, g, pelo, det, .04, ph);
  const peinados = {
    corto: () => { pv(casquete(.105, 1.5, .5)); pv(S(.06, 0, .165, .04, 1.4, .45, 1)); },
    rapado: () => pon(cabeza, casquete(.1015, 1.45, .45), mezcla(pelo, piel, .38), false, .08),
    tupe: () => { pv(casquete(.105, 1.45, .5)); pv(S(.06, 0, .178, .045, 1.15, .62, 1.05)); },
    entradas: () => { pv(new THREE.SphereGeometry(.105, 22, 12, 0, Math.PI * 2, .35, 1.25).rotateX(-.75).scale(.95, 1.06, 1.04).translate(0, .085, -.01)); },
    calvo: () => { pv(new THREE.SphereGeometry(.104, 20, 8, Math.PI / 2 + .95, Math.PI * 2 - 1.9, 1.3, .6).scale(.95, 1.06, 1.04).translate(0, .082, -.008)); },
    flequillo: () => { pv(casquete(.106, 1.6, .38)); pv(gz(Bx(.15, .05, .04, 0, .155, .085), 'X', -.35)); if (ch) pv([S(.07, 0, .03, -.05, 1.3, 1.5, .8), ...[1, -1].map((s) => S(.03, s * .088, .03, .0, .7, 1.8, .9))]); },
    rizos: () => { pv(casquete(.11, 1.6, .4)); for (let i = 0; i < 26; i++) { const a = i * 2.4, y = .07 + (i % 6) * .022; pv(S(.038, Math.cos(a) * .095, y + .05, Math.sin(a) * .085 - .018, 1, 1, 1, 7), true); } },
    afro: () => { pv(S(.138, 0, .12, -.025, 1, .92, 1, 16)); },
    gorra: () => { pv(casquete(.104, 1.75, .3)); pon(cabeza, [casquete(.113, 1.38, .22, .96, 1, 1.06), gz(Bx(.15, .012, .11, 0, .128, .1), 'X', -.1)], R2, false, .04); pon(cabeza, S(.012, 0, .2, -.005, 1, .6, 1, 6), R2, true); },
    largo: () => { pv(casquete(.108, 1.75, .35)); pv([S(.1, 0, .02, -.045, 1.05, 1.75, .62), ...[1, -1].map((s) => S(.032, s * .088, .02, .005, .65, 2.1, .9))]); },
    media: () => { pv(casquete(.108, 1.72, .38)); pv([S(.1, 0, .06, -.04, 1.04, 1.2, .7), ...[1, -1].map((s) => S(.03, s * .088, .05, .01, .7, 1.4, .9))]); },
    bob: () => { pv(casquete(.11, 1.8, .3)); pv([S(.11, 0, .07, -.02, 1.05, .95, .95), gz(Bx(.15, .045, .03, 0, .155, .09), 'X', -.4)]); },
    coleta: () => { pv(casquete(.108, 1.62, .42)); pv([S(.032, 0, .12, -.11), gz(Cy(.03, .016, .2, 0, .02, -.135), 'X', .0)]); },
    trenza: () => { pv(casquete(.108, 1.62, .42)); for (let i = 0; i < 6; i++) pv(S(.026 - i * .002, 0, .1 - i * .045, -.112 - i * .006, 1, 1.15, 1, 8), i > 2); },
    mono: () => { pv(casquete(.108, 1.62, .4)); pv(S(.055, 0, .2, -.045, 1, .85, 1, 12)); },
  };
  if (!mq || A.peinado !== 'rapado') (peinados[A.peinado] || peinados.corto)();
  if (A.sombrero != null) pon(cabeza, [Cy(.2, .2, .012, 0, .16, -.005, 20), Cy(.095, .108, .085, 0, .2, -.005, 16), Cy(.109, .109, .02, 0, .17, -.005, 16)], A.sombrero, false, .1, (x, y) => (y > .165 && y < .182 ? 0x5a2a1a : null));

  /* brazos y manos */
  const cMangaA = sinMangas ? piel : Rp, cMangaB = mangaLarga ? Rp : piel, grosor = 1 + fuerte * .14 + grueso * .12 - delgado * .08 - (ch ? .07 : 0);
  for (const b of [bI, bD]) {
    pon(b.hombro, S(.05 * grosor, -b.s * .008, -.02, 0, 1, 1.1, 1, 12), cMangaA, false, .04);
    if (sinMangas || mangaLarga) pon(b.hombro, miembro(.05 * grosor, .042 * grosor, .27), cMangaA, false, .04);
    else { pon(b.hombro, [Cy(.058 * grosor, .052 * grosor, .14, 0, -.07, 0)], Rp, false, .04); pon(b.hombro, miembro(.046 * grosor, .042 * grosor, .27), piel, false, .03); }
    pon(b.codo, miembro(.042 * grosor, .034 * grosor, .22), cMangaB, false, .04);
    if (mangaLarga) pon(b.codo, Cy(.039 * grosor, .039 * grosor, .03, 0, -.205, 0), osc(Rp, .85), true);
    // mano: palma, dedos juntos y pulgar
    pon(b.mano, [S(.037, 0, -.045, .003, .82 * grosor, 1.15, .5, 10), S(.032, 0, -.088, .006, .78 * grosor, 1.05, .42, 10), gz(S(.013, b.s * -.028, -.04, .02, 1, 2, 1, 6), 'Z', b.s * -.35)], piel, false, .03);
  }
  pon(bI.codo, Bx(.05, .03, .065, 0, -.19, 0), A.chica ? 0xd8b45a : 0x2a2a2e, true); // reloj
  // objetos en la mano (escondidos con escala 0 hasta que se usan)
  pon(hMovil, [Bx(.036, .074, .009, 0, 0, 0)], 0x1a1a1e, false, 0); pon(hMovil, Bx(.03, .062, .002, 0, 0, .005), 0x3a5a8a, true, .2);
  pon(hVaso, [Cy(.026, .02, .1, 0, 0, 0, 10)], 0xf2ece0, false, 0); pon(hVaso, Cy(.027, .027, .025, 0, .02, 0, 10), 0xa8743a, true, 0);

  /* piernas y calzado */
  const corto = ab === 'corto' || ab === 'banador', desnuda = ar === 'vestido' || ab === 'falda' || (ar === 'banador' && ch), mallas = ab === 'mallas';
  const gp = (1 + grueso * .2 + fuerte * .08 - delgado * .08) * (ch ? 1.04 : 1), cMus = desnuda ? piel : PA;
  for (const p of [pI, pD]) {
    pon(p.mus, S(.078 * gp, 0, -.01, 0, 1, 1, 1, 12), desnuda ? piel : cMus, false, .04);
    if (corto) { pon(p.mus, Cy((mallas ? .07 : .084) * gp, .07 * gp, ab === 'banador' ? .2 : .26, 0, ab === 'banador' ? -.1 : -.13, 0), PA, false, .04); pon(p.mus, miembro(.068 * gp, .053, .44), piel, false, .03); }
    else pon(p.mus, miembro((mallas ? .07 : .076) * gp, (mallas ? .05 : .056), .44), cMus, false, .04);
    const largo = ab === 'pantalon' || mallas || (ar === 'abrigo' && !desnuda && !corto);
    pon(p.rod, miembro(largo && !mallas ? .057 : .052, largo && !mallas ? .05 : .037, .38), largo ? PA : piel, false, .04);
    if (largo && !mallas) pon(p.rod, Cy(.051, .053, .03, 0, -.37, 0), osc(PA, .85), true);
    // calzado (hueso «pie», en el tobillo)
    const cz = A.calzado, cZ = A.zap;
    if (cz === 'chanclas') { pon(p.pie, [S(.042, 0, -.03, .04, .95, .45, 2.1, 10)], piel, false, .03); pon(p.pie, Bx(.09, .014, .24, 0, -.053, .04), cZ, false, .05); pon(p.pie, Bx(.07, .012, .02, 0, -.035, .1), cZ, true); }
    else if (cz === 'botas') { pon(p.pie, [Cy(.05, .05, .1, 0, .0, 0), S(.05, 0, -.03, .04, 1, .6, 2.1, 10)], cZ, false, .06); pon(p.pie, Bx(.1, .022, .25, 0, -.05, .04), 0x1a1410, false, .05); }
    else if (cz === 'zapatos') { pon(p.pie, S(.046, 0, -.028, .045, 1, .52, 2.2, 10), cZ, false, .04); pon(p.pie, Bx(.09, .018, .24, 0, -.052, .045), osc(cZ, .7), false, .03); }
    else { pon(p.pie, S(.05, 0, -.026, .045, 1, .56, 2.15, 10), cZ, false, .05); pon(p.pie, Bx(.1, .026, .25, 0, -.05, .045), cZ === 0xf4f4f4 ? 0xe8e8e8 : 0xf4f4f4, false, .03); pon(p.pie, gz(Bx(.04, .006, .09, 0, -.005, .07), 'X', -.25), osc(cZ, .82), true);
      if (corto || desnuda) pon(p.rod, Cy(.04, .042, .06, 0, -.36, 0), 0xf4f4f4, true); }
  }

  /* todo en una malla con esqueleto: primero las piezas grandes y luego los detalles (que se saltan de lejos) */
  raiz.updateMatrixWorld(true);
  const ord = [...PZ.filter((p) => !p.det), ...PZ.filter((p) => p.det)], geos = [];
  let esencial = 0;
  for (const p of ord) {
    let g = p.geo; if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
    g.applyMatrix4(p.b.matrixWorld); const n = g.attributes.position.count, bi = B.indexOf(p.b);
    const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4); for (let i = 0; i < n; i++) { si[i * 4] = bi; sw[i * 4] = 1; }
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    if (!p.det) esencial += g.index.count; geos.push(g);
  }
  const geo = mergeGeometries(geos, false); geos.forEach((g) => g.dispose());
  const malla = new THREE.SkinnedMesh(geo, MAT_GENTE); malla.add(raiz); malla.bind(new THREE.Skeleton(B)); malla.castShadow = true; malla.receiveShadow = true;
  malla.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .9, 0), 1.3);
  const g = new THREE.Group(); g.rotation.order = 'YXZ'; g.add(malla);
  const sombra = new THREE.Mesh(GEO_SOMBRA, MAT_SOMBRA); sombra.position.y = .015; sombra.scale.setScalar(A.altura * (1 + grueso * .15)); sombra.renderOrder = 1; g.add(sombra);
  hMovil.scale.setScalar(0); hVaso.scale.setScalar(0);

  const fase = R() * 9, estilo = R() * 3 | 0, kEdad = mayor ? .6 : nino ? 1.05 : 1, total = geo.index.count;
  const lerpR = (o, x, y, z, k) => { o.rotation.x += (x - o.rotation.x) * k; o.rotation.y += (y - o.rotation.y) * k; o.rotation.z += (z - o.rotation.z) * k; };
  const per = { g, A, malla, cabeza, cuello, cadera, torso, pecho, bD, bI, pI, pD, habla: 0, grito: 0, mira: 0, miraX: 0,
    /** f: fase de paso; v: 0-1 velocidad (0,7 andar, 1 correr); baile: 0-1; t: tiempo. */
    animar(f, v = 0, baile = 0, t = 0) {
      v = Math.max(0, v); const amp = Math.min(1, v / .45) * kEdad, run = suave(.74, .97, v) * (mayor ? .4 : 1), quieto = 1 - Math.min(1, v / .2), b = baile;
      const sf = Math.sin(f), cf = Math.cos(f), ip = t * .32 + fase, apoyo = Math.sin(ip);
      const tb = t * (124 / 60) * Math.PI + fase, rb = Math.sin(tb), abb = Math.abs(rb), arriba = estilo === 2 ? 1 : 0;
      // cadera: sube y baja con el paso, gira con la pierna que avanza, y carga el peso de un lado a otro estando quieto
      const cy = .94 + (Math.cos(2 * f) * .017 - .008) * amp + run * (Math.abs(cf) * .055 - .065) - (mayor ? .025 : 0) - b * abb * .06 + Math.sin(t * 1.6 + fase) * .003;
      cadera.position.set(Math.sin(ip) * .016 * quieto, cy, 0);
      cadera.rotation.set(0, -sf * .11 * amp + b * rb * .25, cf * (ch ? .06 : .035) * amp + apoyo * .03 * quieto + b * rb * .06);
      // piernas: la rodilla se dobla al pasar la pierna y el pie despega de la punta
      const cadA = (.42 + run * .36) * amp;
      for (const L of [pI, pD]) {
        const ff = f + (L === pI ? 0 : Math.PI), s = Math.sin(ff), sw = Math.max(0, Math.sin(ff - .75));
        let mus = s * cadA - run * .2, rod = (Math.pow(sw, 1.4) * (1 + run * .9) + Math.max(0, Math.sin(ff - 4.5)) * .1) * amp + (mayor ? .07 : 0) + (L === pI ? Math.max(0, apoyo) : Math.max(0, -apoyo)) * .1 * quieto;
        if (L === pI) { mus -= b * (estilo === 1 ? abb * .5 : 0); rod += b * abb * .4; } else rod += b * (estilo === 1 ? 0 : (1 - abb) * .4);
        L.mus.rotation.set(mus, 0, -cadera.rotation.z + L.s * (.015 + grueso * .03)); L.rod.rotation.x = rod;
        const t2 = Math.sin(ff + .3); L.pie.rotation.set(-(mus + rod) + (Math.max(0, t2) * .42 - Math.max(0, -t2) * .14) * amp, 0, 0);
      }
      // tronco: se inclina al correr, contrarrota al andar, respira
      torso.rotation.set(.03 + run * .2 + (mayor ? .05 : 0) + b * abb * .1, sf * .09 * amp - b * rb * .2, -cadera.rotation.z * .6);
      pecho.rotation.set(Math.sin(t * 1.6 + fase) * .012 + (mayor ? .2 : 0) + run * .05, sf * .07 * amp, 0);
      // brazos: balanceo contrario a las piernas, codo más doblado al correr
      const brz = (.36 + run * .5) * amp * (mayor ? .6 : 1), fuera = .07 + grueso * .1 + fuerte * .05;
      for (const Bz of [bI, bD]) {
        const sa = -Math.sin(f + (Bz === bI ? 0 : Math.PI)) * brz, s = Bz.s, ii = Bz === bI;
        const dx = -(arriba ? 2.6 + (ii ? rb : -rb) * .3 : .6 + (ii ? abb : 1 - abb) * .7) * b;
        Bz.hombro.rotation.set(sa + quieto * Math.sin(t * .9 + fase + s) * .025 + dx, 0, s * (fuera + run * .05 + b * (arriba ? -.3 : .2)));
        Bz.codo.rotation.set(-(.14 + .18 * amp + Math.max(0, -sa) * .35 + run * 1.15) - b * (arriba ? .3 : 1.4), 0, 0);
        Bz.mano.rotation.set(-.08 - run * .2, 0, s * .06);
      }
      // cabeza: estable al andar, mira alrededor estando quieta, parpadea y habla
      const mirarQ = quieto * Math.sin(t * .27 + fase) * .38 * Math.sin(t * .11 + fase * 2);
      cuello.rotation.set(mayor ? -.12 : 0, 0, 0);
      cabeza.rotation.set(-run * .18 + (mayor ? -.1 : 0) + Math.sin(t * .5 + fase) * .03 * quieto + this.miraX + b * abb * .15, -(torso.rotation.y + pecho.rotation.y) * .9 + mirarQ + this.mira + b * rb * .2, 0);
      const cerrado = ((t + fase * 3.1) % (3.1 + (fase % 2.2))) < .13; parp.scale.set(1, cerrado ? 1 : .14, 1);
      const ab = this.grito > 0 ? Math.min(1, this.grito) * (.75 + Math.sin(t * 9) * .2) : this.habla > 0 ? Math.max(0, Math.sin(t * 11 + Math.sin(t * 3.7) * 2)) * .45 * this.habla : 0;
      boca.scale.set(1 - ab * .15, 1 + ab * 3.4, 1);
    },
    /** Postura encima de la animación (k: 0-1 de mezcla). movil, mirarMovil, sentado, sentadoSuelo, tumbado, nadar,
     *  agachado, gritar, sobresalto, gesto, escuchar, beber, correa, saludar, escaparate, brazosCruzados. */
    pose(tipo, t = 0, k = 1, alt = .5) {
      const L = lerpR;
      switch (tipo) {
        case 'movil': L(bD.hombro, -.55, -.35, -.62, k); L(bD.codo, -2.45, 0, 0, k); L(bD.mano, -.25, .4, .2, k); cabeza.rotation.z += (-.1 - cabeza.rotation.z) * k; break;
        case 'mirarMovil': L(bD.hombro, -.28, 0, -.05, k); L(bD.codo, -1.45, 0, 0, k); L(bD.mano, -.2, 0, 0, k); L(bI.hombro, -.25, 0, .04, k); L(bI.codo, -1.3, 0, 0, k); cabeza.rotation.x += (.42 - cabeza.rotation.x) * k; break;
        case 'sentado': { cadera.position.y += (alt + .03 - cadera.position.y) * k; for (const p of [pI, pD]) { L(p.mus, -1.5, 0, p.s * .04, k); L(p.rod, 1.45, 0, 0, k); L(p.pie, .05, 0, 0, k); }
          torso.rotation.x += (-.05 - torso.rotation.x) * k; L(bI.hombro, -.42, 0, .12, k); L(bD.hombro, -.42, 0, -.12, k); L(bI.codo, -.75, 0, 0, k); L(bD.codo, -.75, 0, 0, k); break; }
        case 'sentadoSuelo': { cadera.position.y += (.11 - cadera.position.y) * k; for (const p of [pI, pD]) { L(p.mus, -1.25, 0, p.s * .12, k); L(p.rod, .9, 0, 0, k); L(p.pie, .3, 0, 0, k); }
          torso.rotation.x += (-.3 - torso.rotation.x) * k; L(bI.hombro, .75, 0, .25, k); L(bD.hombro, .75, 0, -.25, k); L(bI.codo, -.05, 0, 0, k); L(bD.codo, -.05, 0, 0, k); break; }
        case 'tumbado': { for (const p of [pI, pD]) { L(p.mus, 0, 0, p.s * .05, k); L(p.rod, .04, 0, 0, k); L(p.pie, .35, 0, 0, k); } torso.rotation.x *= 1 - k; L(bI.hombro, -2.85, 0, .45, k); L(bD.hombro, -2.85, 0, -.45, k); L(bI.codo, -2.1, 0, 0, k); L(bD.codo, -2.1, 0, 0, k); cabeza.rotation.y *= 1 - k * .6; break; }
        case 'nadar': { const a = t * 3.1 + fase; L(bI.hombro, -(a % (Math.PI * 2)), 0, .2, k); L(bD.hombro, -((a + Math.PI) % (Math.PI * 2)), 0, -.2, k); L(bI.codo, -.35, 0, 0, k); L(bD.codo, -.35, 0, 0, k);
          for (const p of [pI, pD]) { L(p.mus, Math.sin(t * 9 + (p === pI ? 0 : 3)) * .3, 0, 0, k); L(p.rod, .2, 0, 0, k); L(p.pie, .6, 0, 0, k); } cabeza.rotation.set(-.5, Math.sin(a) > .85 ? .6 : 0, 0); break; }
        case 'agachado': { k = Math.min(1, k * 1.2); cadera.position.y += (.5 - cadera.position.y) * k; for (const p of [pI, pD]) { L(p.mus, -1.75, 0, p.s * .2, k); L(p.rod, 2.15, 0, 0, k); L(p.pie, -.4, 0, 0, k); }
          torso.rotation.x += (.55 - torso.rotation.x) * k; pecho.rotation.x += (.3 - pecho.rotation.x) * k; L(bI.hombro, -2.75, 0, .4, k); L(bD.hombro, -2.75, 0, -.4, k); L(bI.codo, -2.55, 0, 0, k); L(bD.codo, -2.55, 0, 0, k); cabeza.rotation.x += (.45 - cabeza.rotation.x) * k; break; }
        case 'gritar': L(bD.hombro, -2.35 + Math.sin(t * 13) * .14, 0, -.2, k); L(bD.codo, -.7 - Math.sin(t * 13) * .2, 0, 0, k); L(bI.hombro, -.2, 0, .3, k); L(bI.codo, -.9, 0, 0, k); torso.rotation.x += (.12 - torso.rotation.x) * k; cabeza.rotation.x += (-.12 - cabeza.rotation.x) * k; boca.scale.y = 1 + 3.2 * k; break;
        case 'sobresalto': L(bI.hombro, -2.3, 0, .6, k); L(bD.hombro, -2.3, 0, -.6, k); L(bI.codo, -.5, 0, 0, k); L(bD.codo, -.5, 0, 0, k); torso.rotation.x += (-.15 - torso.rotation.x) * k; boca.scale.y = 1 + 2.4 * k; break;
        case 'gesto': { const u = Math.sin(t * 2.3 + fase), w = Math.sin(t * 1.7 + fase * 2); L(bD.hombro, -.5 - Math.max(0, u) * .5, 0, -.15, k); L(bD.codo, -1.1 - u * .3, 0, 0, k); L(bD.mano, -.2, .5 * w, 0, k); if (w > .2) { L(bI.hombro, -.35 - w * .3, 0, .15, k); L(bI.codo, -1.1, 0, 0, k); } break; }
        case 'escuchar': L(bI.hombro, -.3, 0, -.15, k); L(bD.hombro, -.3, 0, .15, k); L(bI.codo, -1.75, 0, 0, k); L(bD.codo, -1.75, 0, 0, k); L(bI.mano, 0, 0, -.5, k); L(bD.mano, 0, 0, .5, k); cabeza.rotation.x += (Math.sin(t * 2.5 + fase) * .08 - cabeza.rotation.x) * k * .6; break;
        case 'brazosCruzados': L(bI.hombro, -.32, -.3, -.18, k); L(bD.hombro, -.32, .3, .18, k); L(bI.codo, -1.85, 0, 0, k); L(bD.codo, -1.85, 0, 0, k); break;
        case 'beber': { const u = suave(.55, .8, (Math.sin(t * .9 + fase) + 1) / 2); L(bI.hombro, -.45 - u * .35, 0, .12 + u * .15, k); L(bI.codo, -1.4 - u * .9, 0, 0, k); L(bI.mano, 0, 0, 0, k); cabeza.rotation.x += (-.2 * u - cabeza.rotation.x) * k * u; break; }
        case 'correa': L(bD.hombro, -.42, 0, -.12, k); L(bD.codo, -.55, 0, 0, k); break;
        case 'saludar': L(bD.hombro, -2.6, 0, -.35, k); L(bD.codo, -.4, 0, Math.sin(t * 9) * .4, k); break;
        case 'escaparate': { const u = suave(.6, .9, Math.sin(t * .7 + fase)); L(bD.hombro, -.3 - u * 1.05, 0, -.1, k); L(bD.codo, -.4 + u * .2, 0, 0, k); L(bI.hombro, .25, 0, .06, k); L(bI.codo, -.35, 0, 0, k); cabeza.rotation.x += (.08 - cabeza.rotation.x) * k; break; }
      }
    },
    /** Saca o guarda un objeto de la mano: 'movil' o 'vaso'. */
    objeto(n, si) { (n === 'movil' ? hMovil : hVaso).scale.setScalar(si ? 1 : 0); },
    /** 0: todo; 1: sin detalles pequeños (de lejos). */
    detalle(n) { geo.setDrawRange(0, n ? esencial : total); },
  };
  per.animar(0, 0, 0, 0);
  return per;
}

/* =====================================================================================================================
   GENTÍO: peatones con vida. Pasean, hablan por el móvil, charlan en grupo, se sientan en los bancos, toman algo en la
   terraza y el chiringuito, corren, sacan al perro, miran escaparates; se apartan de los coches (y les gritan), huyen
   de los tiros agachados y llaman a la policía. En la playa, bañistas tumbados, sentados y nadando.
   Uso: const gentio = crearGentio(G, { MUROS, CRUCES, PUESTOS, LOCAL }); ... gentio.actualizar(dt, t, noche);
   gentio.PEAT es la lista de siempre ({ x, z, caido, robado }) para armas.js e ilegal.js.
   ===================================================================================================================== */
const FRASES = {
  coche: ['¡Eh, cuidado!', '¡Mira por dónde vas!', '¡Que es una acera!', '¡Animal!', '¡Bruto!', '¡Cafre!', '¡Sinvergüenza!', '¡Merluzo!', '¡Casi me matas!', '¡Más despacio!'],
  tiro: ['¡Socorro!', '¡Al suelo!', '¡Corred!', '¡Está loco!', '¡Ay, madre!'],
  poli: ['¿Policía? ¡Están disparando!', '¿Policía? Vengan rápido...', '¡Que venga la policía!'],
  caido: ['¡Ay, mi espalda!', '¡Llamad a una ambulancia!', '¿Pero qué haces?'],
};

/** Perro sencillo (cuerpo, cabeza y cola en una malla; patas aparte para el trote). */
export function crearPerro(semilla = Math.random()) {
  const r = semillero(semilla), c = de(r, [0x8a5a2a, 0x1a1410, 0xd8c8a8, 0xb07a3a, 0x5a4a3a, 0xf2ece0]), c2 = de(r, [0xf2ece0, c, 0x3a2416]), k = .7 + r() * .55;
  const g = new THREE.Group(), cuerpo = new THREE.Mesh(junta(esf(.13, c, 0, .36, 0, .85, .8, 2), esf(.09, c2, 0, .33, .12, .8, .7, 1.2), esf(.08, c, 0, .52, .27, 1, 1, 1.15), esf(.04, c2, 0, .49, .36, .9, .75, 1.3), esf(.016, 0x111111, 0, .5, .405),
    esf(.035, osc(c, .8), .05, .59, .25, .5, 1, .6), esf(.035, osc(c, .8), -.05, .59, .25, .5, 1, .6), esf(.009, 0x111111, .03, .55, .335), esf(.009, 0x111111, -.03, .55, .335), cil(.05, .05, .02, 0xc0392b, 0, .46, .2).rotateX(.6)), MAT);
  cuerpo.castShadow = true; g.add(cuerpo); g.scale.setScalar(k);
  const patas = [[.06, .18], [-.06, .18], [.06, -.18], [-.06, -.18]].map(([x, z]) => { const p = new THREE.Group(); p.position.set(x, .32, z); const m = new THREE.Mesh(junta(cil(.03, .025, .3, c, 0, -.15, 0, 8), esf(.03, c2, 0, -.3, .01, 1, .7, 1.3, 8)), MAT); m.castShadow = true; p.add(m); g.add(p); return p; });
  const cola = new THREE.Group(); cola.position.set(0, .42, -.24); cola.add(new THREE.Mesh(cil(.018, .01, .2, c, 0, .09, 0, 6).rotateX(-.6), MAT)); g.add(cola);
  return { g, patas, cola, animar(f, v, t) { for (const [i, p] of patas.entries()) p.rotation.x = Math.sin(f + (i === 0 || i === 3 ? 0 : Math.PI)) * .55 * Math.min(1, v); cola.rotation.z = Math.sin(t * (v > .1 ? 9 : 4)) * .4; cuerpo.position.y = Math.abs(Math.sin(f)) * .02 * v; } };
}

export function crearGentio(G, o = {}) {
  window.__gentio = true;
  const MUROS = o.MUROS || [], CRUCES = o.CRUCES || [-45, 8, 70], PUESTOS = o.PUESTOS || [], adaptador = !!o.adaptador, PEAT = o.PEAT || [];
  const enCruce = (x, m = 4) => CRUCES.some((c) => Math.abs(x - c) < m);
  // rejilla de 4 m con los muros, para no recorrerlos todos en cada paso (se rehace si alguien añade muros)
  const REJ = new Map(); let nMuros = -1; const celda = (i, j) => i * 10007 + j;
  const rehacer = () => { REJ.clear(); nMuros = MUROS.length; for (const m of MUROS) { const [x0, x1, z0, z1] = m; if (x1 - x0 > 400 || z1 - z0 > 400) continue; for (let i = Math.floor((x0 - 1) / 4); i <= Math.floor((x1 + 1) / 4); i++) for (let j = Math.floor((z0 - 1) / 4); j <= Math.floor((z1 + 1) / 4); j++) { const k = celda(i, j); let L = REJ.get(k); if (!L) REJ.set(k, (L = [])); L.push(m); } } };
  const libre = (x, z, r = .28) => { if (nMuros !== MUROS.length) rehacer(); const L = REJ.get(celda(Math.floor(x / 4), Math.floor(z / 4))); if (!L) return true; for (const [x0, x1, z0, z1] of L) if (x > x0 - r && x < x1 + r && z > z0 - r && z < z1 + r) return false; return true; };
  const rnd = (a, b) => a + Math.random() * (b - a);

  /* muebles propios: terraza del 24 horas, toallas de la playa */
  const MUE = [], TER = [], TOALLAS = [];
  for (const [x, z] of [[27.4, 6.6], [30.4, 6.6]]) { if (!libre(x, z, .9)) continue;
    MUE.push(cil(.36, .36, .03, 0xe8e4dc, x, .88, z, 16), cil(.03, .03, .72, 0x3a3a40, x, .52, z, 6), cil(.2, .22, .03, 0x3a3a40, x, .165, z, 10), cil(.025, .025, 2.2, 0xd8d0c0, x, 1.25, z, 6), new THREE.ConeGeometry(1.15, .38, 12).translate(x, 2.45, z));
    pintaCono(MUE[MUE.length - 1], 0x2f7a5a);
    for (const s of [1, -1]) { const cx = x + s * .62; MUE.push(caja(.4, .04, .4, 0x8a5a3a, cx, .6, z), caja(.04, .42, .4, 0x8a5a3a, cx + s * .19, .82, z), ...[[-.17, -.17], [.17, -.17], [-.17, .17], [.17, .17]].map(([a, b]) => cil(.015, .015, .45, 0x2a2a2e, cx + a, .375, z + b, 5)));
      TER.push({ x: cx, z, mira: s > 0 ? -Math.PI / 2 : Math.PI / 2, alt: .62, ocupado: null }); }
    MUROS.push([x - 1, x + 1, z - .42, z + .42]); }
  const ARENA = { x0: 121, x1: 149, z0: -78, z1: 138 };
  for (let i = 0; i < 16; i++) { let x, z, n = 0; do { x = rnd(ARENA.x0, ARENA.x1); z = rnd(ARENA.z0, ARENA.z1); n++; } while (n < 20 && ((Math.abs(z - 20) < 13 && x < 137) || Math.abs(z + 30) < 6 || TOALLAS.some((t) => Math.hypot(t.x - x, t.z - z) < 4)));
    const r = Math.random() * Math.PI, c1 = azar([0xe84a3a, 0x2a8ae8, 0xf2c12e, 0x3ac86a, 0xff7a9a, 0x8a5ad8]), c2 = azar([0xffffff, 0xf2ece0]);
    const t = caja(.9, .012, 1.85, c1, 0, .03, 0); colorea(t, c1, .03, (xx, yy, zz) => (Math.floor((zz + 1) * 5) % 2 ? c2 : null)); t.rotateY(r).translate(x, 0, z); MUE.push(t); TOALLAS.push({ x, z, r, ocupado: null }); }
  function pintaCono(gg, c) { colorea(gg, c, .04, (x, y, z) => (Math.floor((Math.atan2(x, z) + 4) * 1.9) % 2 ? 0xf2ece0 : null)); }
  if (MUE.length) { const m = new THREE.Mesh(junta(MUE), MAT); m.castShadow = true; m.receiveShadow = true; G.add(m); }

  /* bancos sacados de los muros: cajas de 2 × 0,6 en la acera */
  const BANCOS = [];
  for (const [x0, x1, z0, z1] of MUROS) { const w = x1 - x0, d = z1 - z0, zc = (z0 + z1) / 2; if (Math.abs(w - 2) < .05 && Math.abs(d - .6) < .05 && Math.abs(Math.abs(zc) - 6.6) < .3 && Math.abs(x0) < 100) { const s = Math.sign(zc); for (const dx of [-.5, .5]) BANCOS.push({ x: (x0 + x1) / 2 + dx, z: zc - s * .05, mira: s > 0 ? Math.PI : 0, alt: .6, ocupado: null, zona: 'av' }); } }
  for (const [x, z, rr] of [[-24, 62, 0], [-13, 62, 0], [-18.5, 55, 1], [-18.5, 69, 1]]) for (const dd of [-.5, .5]) BANCOS.push({ x: x + (rr ? 0 : dd), z: z + (rr ? dd : 0), mira: rr ? -Math.PI / 2 : Math.PI, alt: .66, ocupado: null, zona: 'parque' });

  /* bocadillos de texto encima de la cabeza */
  const TXT = new Map(), BOC = [];
  const texturaFrase = (f) => { if (TXT.has(f)) return TXT.get(f); const cv = document.createElement('canvas'), x = cv.getContext('2d'); x.font = '700 44px "Fredoka", system-ui, sans-serif'; const w = Math.ceil(x.measureText(f).width) + 56; cv.width = w; cv.height = 92;
    x.font = '700 44px "Fredoka", system-ui, sans-serif'; x.fillStyle = 'rgba(255,255,255,.94)'; x.beginPath(); x.roundRect(4, 4, w - 8, 72, 30); x.fill(); x.beginPath(); x.moveTo(w / 2 - 12, 74); x.lineTo(w / 2, 90); x.lineTo(w / 2 + 12, 74); x.fill();
    x.fillStyle = '#1a1a22'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(f, w / 2, 42); const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; const r = { tx, asp: w / 92 }; TXT.set(f, r); return r; };
  function decir(q, lista, prob = 1) { if (Math.random() > prob || !q.vis || q.dCam > 30) return; let b = BOC.find((s) => s.vida <= 0); if (!b) { if (BOC.length >= 5) return; const sp = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false })); sp.renderOrder = 5; G.add(sp); b = { sp, vida: 0 }; BOC.push(b); }
    const f = azar(lista), tt = texturaFrase(f); b.sp.material.map = tt.tx; b.sp.material.needsUpdate = true; b.sp.scale.set(.36 * tt.asp, .36, 1); b.q = q; b.vida = 2.2; b.sp.visible = true; }

  /* la gente */
  const TODOS = [], perros = [];
  const nuevo = (zona, tipo, extra = {}) => { const q = { zona, tipo, x: 0, z: 0, y: .15, r: 0, fa: Math.random() * 9, vv: 0, d: 0, v: 0, f: 0, vel: rnd(1.15, 1.5), est: 'andar', tt: rnd(5, 20), dir: Math.random() < .5 ? 1 : -1, s: Math.random() < .5 ? 1 : -1, caido: 0, robado: 0, pose: null, pk: 0, poseAnt: null, pkAnt: 0, to: Math.random() * 50, nervios: 0, gritoT: 0, activo: true, ...extra };
    q.A = aspectoPeaton(tipo); q.per = null; if (q.A.edad === 'mayor') q.vel *= .7; if (q.A.edad === 'nino') q.vel *= 1.1; if (tipo === 'deporte') q.vel = rnd(2.8, 3.6);
    q.p = adaptador ? { g: new THREE.Object3D(), animar: (f, v, b, t) => tick(t) } : null; TODOS.push(q); PEAT.push(q); return q; };
  const N = o.cuantos ?? 1;
  // avenida principal (las dos aceras)
  for (let i = 0; i < Math.round(30 * N); i++) { const tipo = i % 9 === 4 ? 'deporte' : 'ciudad', q = nuevo('av', tipo); q.x = rnd(-94, 94); q.s = i % 2 ? 1 : -1; q.z = q.s * rnd(5.3, 6); if (tipo === 'ciudad' && i % 7 === 2 && q.A.edad !== 'nino') q.perro = true; }
  // grupos que charlan en la acera
  for (let gI = 0; gI < Math.round(4 * N); gI++) { const s = gI % 2 ? 1 : -1; let cx = 0; for (let n = 0; n < 20; n++) { cx = rnd(-90, 90); if (!enCruce(cx, 7) && libre(cx, s * 5.75, 1)) break; } const n = 2 + (Math.random() < .4 ? 1 : 0);
    for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2 + .4, q = nuevo('av', gI === 3 ? 'mayor' : 'ciudad', { est: 'charla', tt: rnd(25, 60), grupo: { cx, cz: s * 5.75, n, k } }); q.s = s; q.x = cx + Math.sin(a) * .62; q.z = s * 5.75 + Math.cos(a) * .5; } }
  // rastro, parque, paseo y playa (se crean cuando hace falta)
  for (let i = 0; i < Math.round(10 * N); i++) { const q = nuevo('rastro', 'ciudad'); q.x = rnd(-130, -106); q.z = rnd(-16, 16); }
  for (let i = 0; i < Math.round(10 * N); i++) { const q = nuevo('parque', i % 4 === 0 ? 'mayor' : i % 5 === 1 ? 'deporte' : 'ciudad'); q.x = -18.5 + rnd(-1, 1); q.z = rnd(47, 80); q.y = .21; if (i % 3 === 2 && q.tipo === 'ciudad') q.perro = true; }
  for (let i = 0; i < Math.round(10 * N); i++) { const q = nuevo('paseo', i % 4 === 0 ? 'deporte' : 'playa'); q.x = i % 2 ? 111.3 : 114.7; q.dir = i % 2 ? 1 : -1; q.z = rnd(-80, 85); if (i % 5 === 3) q.perro = true; }
  for (const [i, t] of TOALLAS.entries()) { const q = nuevo('arena', 'playa', { est: 'toalla', tt: rnd(40, 120), toalla: t, modo: i % 3 === 0 ? 'sentadoSuelo' : 'tumbado' }); t.ocupado = q; const k = q.modo === 'tumbado' ? .85 : -.2; q.x = t.x + Math.sin(t.r) * k; q.z = t.z + Math.cos(t.r) * k; q.y = .03; }
  for (let i = 0; i < Math.round(7 * N); i++) { const q = nuevo('mar', 'playa', { est: 'nadar' }); q.x = rnd(155, 172); q.z = rnd(-15, 100); q.y = -.47; q.vel = rnd(.5, .8); }
  for (let i = 0; i < Math.round(5 * N); i++) { const q = nuevo('orilla', i % 2 ? 'playa' : 'nino'); q.x = rnd(148.5, 151); q.z = rnd(-60, 120); q.y = .03; q.dir = Math.random() < .5 ? 1 : -1; }
  const BARRA = [[-3, -7], [0, -8], [3, -7], [-2, -10], [2, -10]].map(([a, b]) => ({ x: 128 + a, z: 20 + b }));
  for (let i = 0; i < Math.round(7 * N); i++) { const m = BARRA[i % BARRA.length], a = (i / BARRA.length | 0) * 2.4 + i, q = nuevo('chiringuito', i % 3 ? 'playa' : 'ciudad', { est: 'barra', mesa: m, tt: rnd(30, 90) }); q.x = m.x + Math.sin(a) * .85; q.z = m.z + Math.cos(a) * .85; q.y = .03; }
  // cola de la discoteca, de noche
  for (let i = 0; i < Math.round(6 * N); i++) { const q = nuevo('cola', 'fiesta', { est: 'cola', i }); q.x = -18.9 + i * .8; q.z = 6.75; }

  const crear = (q) => { q.per = crearPersona(q.A); if (!adaptador) q.p = q.per; G.add(q.per.g); if (q.perro && !q.dog) { const d = crearPerro(); d.x = q.x + .8; d.z = q.z; d.f = 0; d.r = 0; G.add(d.g);
    d.linea = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0x1a1a1e })); d.linea.frustumCulled = false; G.add(d.linea); q.dog = d; perros.push(q); } };

  /* reacciones */
  let ultUso = null, llamadaT = 0, paniT = 0; const pe = () => window.pe;
  function panico(x, z, R = 40) { paniT = 2; let dichos = 0;
    for (const q of TODOS) { if (!q.activo || q.caido > 0 || q.zona === 'mar') continue; const d = Math.hypot(q.x - x, q.z - z); if (d > R) continue; soltar(q);
      q.peligro = { x, z }; q.nervios = 30; if (d < 16 && Math.random() < .45) { q.est = 'agachar'; q.tt = rnd(1.6, 3.5); } else { q.est = 'huir'; q.tt = rnd(6, 11); q.vh = rnd(4.4, 5.6) * (q.A.edad === 'mayor' ? .55 : 1); }
      if (dichos < 2 && d < 25) { decir(q, FRASES.tiro, .5); dichos++; } } }
  addEventListener('cocheQuemado', (e) => { const c = e.detail; if (c) panico(c.x, c.z, 30); });
  /** Para otros módulos: algo da miedo en (x, z). */
  const alarma = (x, z, R = 35) => panico(x, z, R);
  function soltar(q) { if (q.sitio) { q.sitio.ocupado = null; q.sitio = null; } if (q.toalla && q.est === 'toalla') q.toalla.ocupado = null; q.per?.objeto('movil', false); q.per?.objeto('vaso', false); if (q.per) q.per.habla = 0; q.grupo = null; }

  /* movimiento */
  const angTo = (a, b, k) => { let d = b - a; d = ((d + Math.PI * 3) % (Math.PI * 2)) - Math.PI; return a + d * Math.min(1, k); };
  function ir(q, tx, tz, vel, dt) { const dx = tx - q.x, dz = tz - q.z, d = Math.hypot(dx, dz); if (d < .05) { q.vv += (0 - q.vv) * Math.min(1, dt * 6); return true; }
    q.vv += (vel - q.vv) * Math.min(1, dt * 3); const pasoD = Math.min(d, q.vv * dt), nx = q.x + dx / d * pasoD, nz = q.z + dz / d * pasoD;
    if (libre(nx, nz)) { q.x = nx; q.z = nz; } else if (libre(nx, q.z)) q.x = nx; else if (libre(q.x, nz)) q.z = nz; else { q.atasco = (q.atasco || 0) + dt; }
    q.r = angTo(q.r, Math.atan2(dx, dz), dt * 7); return d < .35; }
  const huirDe = (q, dt) => { const p = q.peligro; let dx = q.x - p.x, dz = q.z - p.z; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
    if (q.zona === 'av') { const tx = Math.max(-95, Math.min(95, q.x + Math.sign(dx || 1) * 20)); ir(q, tx, q.s * rnd(5.4, 5.9), q.vh, dt); if (Math.abs(q.x) > 94) { q.est = 'agachar'; q.tt = 3; } }
    else { for (const a of [0, .6, -.6, 1.2, -1.2, 2]) { const c = Math.cos(a), s = Math.sin(a), ux = dx * c - dz * s, uz = dx * s + dz * c; if (libre(q.x + ux * 1.2, q.z + uz * 1.2)) { ir(q, q.x + ux * 3, q.z + uz * 3, q.vh, dt); break; } } } };
  const nodosParque = [[-19.8, 47], [-19.8, 57.7], [-22.6, 57.8], [-14.4, 57.8], [-22.6, 61.1], [-14.4, 61.1], [-22.6, 66.3], [-14.4, 66.3], [-19.8, 66.4], [-19.8, 81], [-37, 61.1], [0, 61.1]], aristas = [[0, 1], [1, 2], [1, 3], [2, 4], [3, 5], [4, 6], [5, 7], [6, 8], [7, 8], [8, 9], [4, 10], [5, 11]];
  const vecinos = (i) => aristas.filter((a) => a.includes(i)).map((a) => (a[0] === i ? a[1] : a[0]));

  function sigActividad(q) {
    const u = Math.random(), A = q.A, joven = A.edad !== 'mayor' && A.edad !== 'nino';
    if (q.tipo === 'deporte' || q.dog) { q.tt = rnd(15, 30); if (q.dog && u < .3) { q.est = 'olfatear'; q.tt = rnd(3, 6); } return; }
    if (q.zona === 'av' || q.zona === 'parque') {
      if (u < .22) { const b = BANCOS.filter((b) => !b.ocupado && b.zona === q.zona && Math.hypot(b.x - q.x, b.z - q.z) < 14).sort((a, b) => Math.hypot(a.x - q.x, a.z - q.z) - Math.hypot(b.x - q.x, b.z - q.z))[0]; if (b) { b.ocupado = q; q.sitio = b; q.est = 'irSitio'; q.act = 'banco'; return; } }
      if (q.zona === 'av' && u < .32) { const b = TER.filter((b) => !b.ocupado && Math.hypot(b.x - q.x, b.z - q.z) < 20)[0]; if (b) { b.ocupado = q; q.sitio = b; q.est = 'irSitio'; q.act = 'terraza'; return; } }
      if (q.zona === 'av' && u < .5) { q.est = 'escaparate'; q.tt = rnd(5, 12); q.ez = q.s * 7.0; return; }
      if (u < .7 && !(A.edad === 'nino')) { q.est = 'movil'; q.tt = rnd(9, 22); q.per?.objeto('movil', true); return; }
      if (u < .82 && joven) { q.est = 'mirarMovil'; q.tt = rnd(4, 9); q.per?.objeto('movil', true); return; }
    }
    if (q.zona === 'rastro' && u < .6) { q.est = 'curiosear'; q.tt = rnd(5, 14); return; }
    q.tt = rnd(8, 22);
  }

  function paso(q, dt, t, coches, J) {
    const per = q.per; let pose = null, animV = 0, alt = .5;
    // un coche viene hacia mí: me aparto de un salto y luego le grito
    if (q.est !== 'esquivar' && q.est !== 'caido' && q.est !== 'levantar' && q.zona !== 'mar' && q.zona !== 'arena') for (const c of coches) {
      const dx = q.x - c.x, dz = q.z - c.z, ade = dx * c.fx + dz * c.fz; if (ade < -1 || ade > c.alc) continue; const lat = -dx * c.fz + dz * c.fx;
      if (Math.abs(lat) < 1.8) { soltar(q); q.est = 'esquivar'; q.tt = .6; const sg = Math.sign(lat) || 1; q.ex = -c.fz * sg; q.ez = c.fx * sg; q.coche = c.ref; q.nervios = 12; break; }
      if (Math.abs(lat) < 3.5 && c.v > 10 && ade < 3 && q.gritoT <= 0 && Math.random() < .02 && q.est === 'andar') { q.est = 'gritar'; q.tt = 1.6; q.coche = c.ref; q.gritoT = 8; decir(q, FRASES.coche, .5); break; }
    }
    if (q.gritoT > 0) q.gritoT -= dt;
    // atropellado o herido (lo marcan armas.js e ilegal.js con «caido»)
    if (q.caido > 0 && q.est !== 'caido') { soltar(q); q.est = 'caido'; q.tc = 0; q.xc = q.x; q.zc = q.z; }
    if (q.est === 'caido' || q.est === 'levantar') { q.x = q.xc; q.z = q.zc; }
    switch (q.est) {
      case 'caido': { q.tc += dt; if (!adaptador) q.caido -= dt; const k = Math.min(1, q.tc * 4); per.g.rotation.x = -Math.PI / 2 * k; q.yOff = .12 * k; pose = 'tumbado'; animV = 0;
        if (q.caido <= 0) { q.caido = 0; q.est = 'levantar'; q.tt = 1; if (Math.random() < .5) decir(q, FRASES.caido, .7); } break; }
      case 'levantar': { q.tt -= dt; const k = Math.max(0, q.tt); per.g.rotation.x = -Math.PI / 2 * k; q.yOff = .12 * k; if (q.tt <= 0) { per.g.rotation.x = 0; q.yOff = 0; q.est = 'huir'; q.tt = 6; q.vh = 4; q.peligro = { x: J.x, z: J.z }; } break; }
      case 'esquivar': { q.tt -= dt; const sp = 5.2; const nx = q.x + q.ex * sp * dt, nz = q.z + q.ez * sp * dt; if (libre(nx, nz)) { q.x = nx; q.z = nz; } q.vv = 3; animV = .9; pose = 'sobresalto'; q.fa += dt * 11;
        if (q.tt <= 0) { q.est = 'gritar'; q.tt = 1.8; decir(q, FRASES.coche, .65); } break; }
      case 'gritar': { q.tt -= dt; pose = 'gritar'; const c = q.coche; if (c) q.r = angTo(q.r, Math.atan2(c.x - q.x, c.z - q.z), dt * 6); q.vv = 0; if (q.tt <= 0) { q.est = 'andar'; q.tt = rnd(6, 15); } break; }
      case 'agachar': { q.tt -= dt; pose = 'agachado'; q.vv = 0; if (q.tt <= 0) { q.est = 'huir'; q.tt = rnd(5, 9); q.vh ??= 4.8; } break; }
      case 'huir': { q.tt -= dt; huirDe(q, dt); animV = 1; if (q.tt <= 0) { if (llamadaT <= 0 && Math.random() < .45 && q.A.edad !== 'nino') { llamadaT = 25; q.est = 'llamar'; q.tt = rnd(7, 11); per?.objeto('movil', true); decir(q, FRASES.poli, 1); dispatchEvent(new CustomEvent('testigoLlama', { detail: { x: q.x, z: q.z } })); } else { q.est = 'andar'; q.tt = rnd(5, 12); } } break; }
      case 'llamar': { q.tt -= dt; pose = 'movil'; per.habla = 1; q.vv = 0; if (q.peligro) q.r = angTo(q.r, Math.atan2(q.peligro.x - q.x, q.peligro.z - q.z), dt * 3); if (q.tt <= 0) { per.habla = 0; per.objeto('movil', false); q.est = 'andar'; q.tt = rnd(8, 15); } break; }
      case 'charla': { q.tt -= dt; const gg = q.grupo; if (!gg) { q.est = 'andar'; break; } q.r = angTo(q.r, Math.atan2(gg.cx - q.x, gg.cz - q.z), dt * 4); const turno = Math.floor((t + gg.cx) / 3.5) % gg.n === gg.k;
        pose = turno ? 'gesto' : (q.to % 3 < 1 ? 'brazosCruzados' : 'escuchar'); per.habla = turno ? 1 : 0; if (q.tt <= 0) { per.habla = 0; q.grupo = null; q.est = 'andar'; q.tt = rnd(8, 20); } break; }
      case 'irSitio': { const st = q.sitio; if (!st) { q.est = 'andar'; break; } const ax = st.x - Math.sin(st.mira) * .45, az = st.z - Math.cos(st.mira) * .45; animV = .55; q.fa += dt * q.vv * 4.4;
        if (ir(q, ax, az, q.vel, dt)) { q.est = 'sentado'; q.tt = q.act === 'terraza' ? rnd(30, 70) : rnd(18, 50); q.pk = 0; if (q.act === 'terraza') per.objeto('vaso', true); } if ((q.atasco || 0) > 3) { q.atasco = 0; soltar(q); q.est = 'andar'; } break; }
      case 'sentado': { const st = q.sitio; q.tt -= dt; if (!st) { q.est = 'andar'; break; } q.x += (st.x - q.x) * Math.min(1, dt * 3); q.z += (st.z - q.z) * Math.min(1, dt * 3); q.r = angTo(q.r, st.mira, dt * 5); pose = 'sentado'; alt = st.alt - q.y;
        if (q.act === 'terraza') { q.pose2 = 'beber'; per.habla = Math.sin(t * .3 + q.to) > .3 ? 1 : 0; } else if (Math.sin(t * .1 + q.to) > .6) { q.pose2 = 'mirarMovil'; per.objeto('movil', true); } else { q.pose2 = null; per.objeto('movil', false); }
        if (q.tt <= 0) { soltar(q); q.pose2 = null; q.est = 'andar'; q.tt = rnd(10, 25); } break; }
      case 'escaparate': { q.tt -= dt; const tz = q.ez - q.s * .05; if (Math.abs(q.z - tz) > .15) { ir(q, q.x, tz, .9, dt); animV = .4; q.fa += dt * q.vv * 4.4; } else { q.vv = 0; q.r = angTo(q.r, q.s > 0 ? 0 : Math.PI, dt * 4); pose = 'escaparate'; } if (q.tt <= 0) { q.est = 'andar'; q.tt = rnd(10, 25); } break; }
      case 'mirarMovil': { q.tt -= dt; q.vv += (0 - q.vv) * Math.min(1, dt * 4); pose = 'mirarMovil'; if (q.tt <= 0) { per.objeto('movil', false); q.est = 'andar'; q.tt = rnd(10, 25); } break; }
      case 'olfatear': { q.tt -= dt; q.vv = 0; pose = 'correa'; if (q.tt <= 0) { q.est = 'andar'; q.tt = rnd(10, 20); } break; }
      case 'curiosear': { q.tt -= dt; q.vv = 0; pose = q.to % 2 < 1 ? 'escaparate' : 'brazosCruzados'; if (q.tt <= 0) { q.est = 'andar'; q.tt = rnd(6, 14); q.obj = null; } break; }
      case 'toalla': { pose = q.modo; q.vv = 0; q.r = q.toalla.r; if (q.modo === 'tumbado') { per.g.rotation.x = -Math.PI / 2; q.yOff = .13; } else { per.g.rotation.x = 0; q.yOff = 0; if (Math.sin(t * .2 + q.to) > .4) { q.pose2 = 'mirarMovil'; per.objeto('movil', true); } else { q.pose2 = null; per.objeto('movil', false); } } break; }
      case 'nadar': { per.g.rotation.x = Math.PI / 2 - .12; pose = 'nadar'; const tz = q.z + q.dir * 3; if (q.z > 105 || q.z < -18) q.dir *= -1; q.z += q.dir * q.vel * dt; q.r = q.dir > 0 ? 0 : Math.PI; q.yOff = 0; break; }
      case 'barra': { q.tt -= dt; const m = q.mesa; q.r = angTo(q.r, Math.atan2(m.x - q.x, m.z - q.z), dt * 3); pose = Math.sin(t * .25 + q.to) > 0 ? 'beber' : 'gesto'; per.objeto('vaso', true); per.habla = Math.sin(t * .4 + q.to * 2) > .2 ? 1 : 0; break; }
      case 'cola': { q.r = -Math.PI / 2; pose = q.i % 3 === 0 ? 'mirarMovil' : q.i % 3 === 1 ? 'gesto' : 'brazosCruzados'; per.habla = q.i % 3 === 1 ? 1 : 0; if (q.i % 3 === 0) per.objeto('movil', true); break; }
      case 'movil': case 'andar': default: {
        if (q.est === 'movil') { q.tt -= dt; pose = 'movil'; per.habla = 1; if (q.tt <= 0) { per.habla = 0; per.objeto('movil', false); q.est = 'andar'; q.tt = rnd(8, 20); } }
        else { q.tt -= dt; if (q.tt <= 0 && q.nervios <= 0) sigActividad(q); }
        const vel = (q.est === 'movil' ? .75 : 1) * q.vel * (q.nervios > 0 ? 1.35 : 1) * (q.dog && q.dog.para ? 0 : 1);
        if (q.zona === 'av') { // acera: cada sentido por su carril (se cruzan sin chocar), y esquiva al jugador
          let zc = q.s * (q.dir * q.s > 0 ? 5.45 : 5.95); const jd = Math.hypot(J.x - q.x, J.z - q.z); if (jd < 1.6 && !J.coche) zc = q.s * (Math.abs(J.z) > 5.7 ? 5.25 : 6.1);
          if (!libre(q.x + q.dir * .9, zc)) for (const zz of [5.25, 6.1, 5.7]) if (libre(q.x + q.dir * .9, q.s * zz)) { zc = q.s * zz; break; }
          if (Math.abs(q.x) > 95) { q.dir = -Math.sign(q.x); q.x = Math.sign(q.x) * 94.9; }
          ir(q, q.x + q.dir * 2.5, zc, vel, dt); if ((q.atasco || 0) > 2) { q.atasco = 0; q.dir *= -1; }
        } else if (q.zona === 'parque') { if (q.nodo == null) { q.nodo = 0; q.obj = 1; } const n = nodosParque[q.obj]; if (ir(q, n[0] + (q.to % 1 - .5), n[1] + ((q.to * 7) % 1 - .5), vel, dt)) { const vs = vecinos(q.obj).filter((v) => v !== q.nodo); q.nodo = q.obj; q.obj = vs.length ? azar(vs) : q.nodo; } }
        else if (q.zona === 'rastro') { if (!q.obj || (q.atasco || 0) > 2) { q.atasco = 0; const P = PUESTOS.length && Math.random() < .7 ? azar(PUESTOS) : null; const s = P ? azar(P.sitios) : null; q.obj = s ? [s.x + rnd(-.3, .3), s.z + (P.z > 0 ? -1.3 : 1.3)] : [rnd(-130, -106), rnd(-16, 16)]; q.puesto = P; }
          if (ir(q, q.obj[0], q.obj[1], vel, dt)) { if (q.puesto) { q.r = q.puesto.z > 0 ? 0 : Math.PI; q.est = 'curiosear'; q.tt = rnd(5, 14); } q.obj = null; } }
        else if (q.zona === 'paseo' || q.zona === 'orilla') { if (q.z > 120 || q.z < -80) q.dir = -Math.sign(q.z); if (q.zona === 'paseo' && q.z > 86) q.dir = -1; ir(q, q.x, q.z + q.dir * 2.5, q.zona === 'orilla' ? vel * .8 : vel, dt); }
        animV = q.vv < 2 ? q.vv * .42 : .8 + (q.vv - 2) * .15; q.fa += dt * (q.vv < 2 ? q.vv * 4.4 : 9 + (q.vv - 2) * .8);
        if (q.est === 'andar' && q.dog) pose = 'correa';
      }
    }
    if (q.nervios > 0) q.nervios -= dt;
    // altura del suelo
    if (q.zona === 'av') q.y = Math.abs(q.z) > 4 && Math.abs(q.z) < 7.6 && !enCruce(q.x, 4) ? .15 : 0;
    else if (q.zona === 'paseo' || q.zona === 'rastro' || q.zona === 'cola') q.y = .15; else if (q.zona === 'parque') q.y = .21; else if (q.zona === 'mar') q.y = -.47; else q.y = .03;
    if (q.est === 'huir' || q.est === 'esquivar') { animV = Math.max(animV, Math.min(1, q.vv < 2 ? q.vv * .42 : .8 + (q.vv - 2) * .15)); q.fa += dt * (q.vv < 2 ? q.vv * 4.4 : 9 + (q.vv - 2) * .8); }
    if (pose !== q.pose) { q.poseAnt = q.pose; q.pkAnt = q.pk; q.pose = pose; q.pk = 0; }
    q.pk = Math.min(1, q.pk + dt * 4); q.pkAnt = Math.max(0, q.pkAnt - dt * 4); q.animV = animV; q.alt = alt;
  }

  /* el perro sigue al dueño a su lado, olfatea y mueve la cola */
  const _v = new THREE.Vector3();
  function pasoPerro(q, dt, t) { const d = q.dog, lado = q.r + Math.PI / 2 * (q.s || 1), tx = q.x + Math.sin(q.r) * .9 + Math.sin(lado) * .55, tz = q.z + Math.cos(q.r) * .9 + Math.cos(lado) * .55;
    const dx = tx - d.x, dz = tz - d.z, dist = Math.hypot(dx, dz), vv = Math.min(4.5, dist * 2.2); if (dist > .05) { d.x += dx / dist * vv * dt; d.z += dz / dist * vv * dt; d.r = angTo(d.r, Math.atan2(dx, dz), dt * 6); }
    if (dist > 6) { d.x = tx; d.z = tz; } d.f += dt * vv * 9; d.g.position.set(d.x, q.y, d.z); d.g.rotation.y = d.r; d.animar(d.f, vv / 2.5, t); d.g.visible = q.per.g.visible;
    const pos = d.linea.geometry.attributes.position; q.per.bD.mano.getWorldPosition(_v); pos.setXYZ(0, _v.x, _v.y - .05, _v.z); pos.setXYZ(1, d.x + Math.sin(d.r) * .2 * d.g.scale.x, q.y + .47 * d.g.scale.x, d.z + Math.cos(d.r) * .2 * d.g.scale.x); pos.needsUpdate = true; d.linea.visible = d.g.visible; }

  /* por cuadro */
  let tUlt = null, cuadroN = 0, creadosEste = 0; const RAP = [];
  function actualizar(dt, t, noche = 0) { if (pausado) return; const t0 = performance.now(); actualizar2(dt, t, noche); ms = ms * .95 + (performance.now() - t0) * .05; }
  let ms = 0, pausado = false;
  function actualizar2(dt, t, noche) {
    const P = pe()?.P, J = pe()?.J || { x: 0, z: 0 }, jugando = pe()?.jugando; cuadroN++;
    if (P && P.zona !== 'calle' && jugando) return; // dentro de un local no hace falta mover a nadie
    // disparos del jugador (armas de fuego), con el coche no
    const A = pe()?.armas; if (A) { if (ultUso === null) ultUso = A.ultUso; else if (A.ultUso !== ultUso) { if (!['punos', 'bate', 'navaja'].includes(P?.arma) && !J.coche) panico(J.x, J.z, 45); ultUso = A.ultUso; } }
    if (P?.estrellas >= 2 && paniT <= 0 && pe()?.crimen?.polis?.some((c) => c.fuera && !c.agMuerto)) panico(J.x, J.z, 28);
    if (paniT > 0) paniT -= dt; if (llamadaT > 0) llamadaT -= dt;
    // coches que van deprisa (los de la gente y el tuyo)
    RAP.length = 0; for (const c of pe()?.coches?.L || []) { const v = Math.abs(c.v || 0); if (v < 3.5 || Math.hypot(c.x - J.x, c.z - J.z) > 120) continue; const sg = Math.sign(c.v); RAP.push({ x: c.x, z: c.z, fx: Math.sin(c.r) * sg, fz: Math.cos(c.r) * sg, v, alc: 2.4 + v * .9, ref: c }); }
    const hora = P?.hora ?? 12 * 60, h = hora / 60, n = noche || (h > 21.5 || h < 7 ? 1 : 0), discoteca = h >= 22.5 || h < 5.5, playaDia = h > 9 && h < 20.5;
    creadosEste = 0;
    for (const q of TODOS) {
      // quién está fuera según la hora
      const act = q.zona === 'cola' ? discoteca : q.zona === 'arena' || q.zona === 'mar' || q.zona === 'orilla' || q.zona === 'chiringuito' ? playaDia || (q.zona === 'chiringuito' && h < 2) : q.zona === 'rastro' ? h > 8 && h < 21 : n < .5 || (q.to % 10) < (q.zona === 'av' ? 4 : 2);
      if (act !== q.activo) { q.activo = act; if (!act) { soltar(q); if (q.per) q.per.g.visible = false; if (q.dog) { q.dog.g.visible = false; q.dog.linea.visible = false; } q.x0 = q.x; q.x = 9999; } else { q.x = q.x0 ?? q.x; } }
      if (!q.activo) continue;
      const dCam = Math.hypot(q.x - J.x, q.z - J.z); q.dCam = dCam;
      if (!q.per) { if (dCam > 150 || creadosEste >= 3) continue; crear(q); creadosEste++; }
      // lejos: se mueven a saltos y sin dibujarse
      const lejos = dCam > 125, medio = dCam > 40, cada = lejos ? 8 : dCam > 80 ? 4 : medio ? 2 : 1;
      q.acum = (q.acum || 0) + dt; if ((cuadroN + (q.to * 10 | 0)) % cada) continue; const ddt = Math.min(.25, q.acum); q.acum = 0;
      paso(q, ddt, t, dCam < 70 ? RAP : [], J);
      const per = q.per; q.vis = !lejos; per.g.visible = !lejos; if (lejos) continue;
      if (q.lod !== medio) { q.lod = medio; per.detalle(medio ? 1 : 0); per.malla.castShadow = !medio; }
      per.g.position.set(q.x, q.y + (q.yOff || 0), q.z); per.g.rotation.y = q.r;
      if (q.est !== 'caido' && q.est !== 'levantar' && q.est !== 'toalla' && q.est !== 'nadar' && per.g.rotation.x) { per.g.rotation.x = 0; q.yOff = 0; }
      per.mira = 0; per.miraX = 0; if (dCam < 6 && !J.coche && (q.est === 'andar' || q.est === 'sentado' || q.est === 'charla')) { const a = Math.atan2(J.x - q.x, J.z - q.z), d = ((a - q.r + Math.PI * 3) % (Math.PI * 2)) - Math.PI; if (Math.abs(d) < 1.6) per.mira = d * .7; }
      per.grito = q.est === 'gritar' || q.est === 'sobresalto' ? 1 : 0;
      per.animar(q.fa, q.animV, 0, t + q.to);
      if (q.poseAnt && q.pkAnt > 0) per.pose(q.poseAnt, t + q.to, q.pkAnt, q.alt);
      if (q.pose) per.pose(q.pose, t + q.to, q.pk, q.alt);
      if (q.pose2) per.pose(q.pose2, t + q.to, 1, q.alt);
      if (q.dog) pasoPerro(q, ddt, t);
    }
    for (const b of BOC) if (b.vida > 0) { b.vida -= dt; const q = b.q; b.sp.position.set(q.x, q.y + 2.05 * q.A.altura + (q.yOff ? -1.2 : 0), q.z); b.sp.material.opacity = Math.min(1, b.vida * 3); if (b.vida <= 0 || !q.per?.g.visible) { b.sp.visible = false; b.vida = 0; } }
  }
  function tick(t) { if (t === tUlt) return; const dt = tUlt == null ? 1 / 60 : Math.max(0, Math.min(.1, t - tUlt)); tUlt = t; actualizar(dt, t); }
  return { PEAT, TODOS, actualizar, get ms() { return ms; }, pausar(si) { pausado = si; for (const q of TODOS) { if (q.per) q.per.g.visible = !si && q.vis; if (q.dog) q.dog.g.visible = q.dog.linea.visible = !si && q.vis; } }, alarma, panico, decir: (q, f) => decir(q, [f]) };
}

/* Si la ciudad aún no usa crearGentio, el gentío se engancha solo a ciudad.PEAT: los peatones viejos se quitan y
   ciudad.js sigue recorriendo la lista sin moverlos (p es un muñeco vacío cuyo animar() hace avanzar el gentío). */
if (typeof window !== 'undefined') {
  const espera = async () => { const c = window.pe?.ciudad; if (!c) { setTimeout(espera, 400); return; } if (window.__gentio || c.gentio || !Array.isArray(c.PEAT)) return;
    const { MUROS, CRUCES } = await import('./ciudad.js'); if (window.__gentio) return;
    for (const q of c.PEAT) q.p?.g?.parent?.remove(q.p.g); c.PEAT.length = 0;
    c.gentio = crearGentio(c.G, { MUROS, CRUCES, PUESTOS: c.PUESTOS, PEAT: c.PEAT, adaptador: true }); };
  setTimeout(espera, 400);
}
