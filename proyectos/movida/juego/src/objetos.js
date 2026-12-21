// Lo que se compra y se revende: catálogo por categorías, estado (sucio, roto, precintado), rareza, falsificaciones
// con pistas, valor de mercado y modelos 3D. Lo usan mercado.js (rastro, taller, Chollazo, Empeños), movil.js,
// juego.js, ilegal.js y metas.js.
//
// Cuentas que manda mercado.js (no cambian aquí): el puesto pide entre el 38 % y el 85 % de lo que vale el objeto tal
// como está, se regatea hasta un 12-38 % menos, y en Chollazo se vende por un 75-115 % de valorReal. Empeños paga la
// mitad. Por eso lo que gana dinero es limpiar y reparar, y lo que lo pierde es comprar una falsificación.
// Economía comprobada con una simulación de 1.000 días (ver NOTAS.md del proyecto).
import { ico, svg } from './iconos.js';
import * as THREE from 'three';
import { pinta, junta, caja, cil, esf, torno, MAT, MAT_BRILLO, entre } from './base.js';

/** Categorías del rastro. i: clave de icono (si iconos.js no la tiene, se usa la inicial). */
export const CATEGORIAS = {
  electronica: { n: 'Electrónica', i: 'electronica', c: '#3a8aff' },
  ropa: { n: 'Ropa y complementos', i: 'ropa', c: '#ff4a8a' },
  coleccion: { n: 'Coleccionismo', i: 'coleccion', c: '#ffd23a' },
  muebles: { n: 'Muebles y decoración', i: 'muebles', c: '#c08a4a' },
  bicis: { n: 'Bicis y patines', i: 'bici', c: '#2fbf71' },
  instrumentos: { n: 'Instrumentos', i: 'instrumento', c: '#c04aff' },
  relojes: { n: 'Relojes', i: 'reloj', c: '#3ac8d8' },
};

/** Rareza = variante (vr). La primera es la corriente; la tercera, una pieza que busca la gente. */
export const RAREZA = [
  { n: 'Corriente', c: '#a8b0bc' },
  { n: 'Buscado', c: '#3ac8ff' },
  { n: 'De colección', c: '#ffc23a' },
];

/**
 * Catálogo. v: valor medio de la variante corriente, como nueva (en euros).
 * m: multiplicador de cada variante. lujo: las variantes buenas pueden ser falsas. peso: lo a menudo que sale.
 * roto: qué le pasa cuando está roto (para la ficha).
 */
export const CATALOGO = [
  // electrónica
  { id: 'movil', cat: 'electronica', n: 'Móvil', i: '', v: 140, var: ['Móvil viejo', 'Móvil plegable', 'Móvil gama alta'], m: [1, 2.4, 4.2], peso: 1.1, roto: 'Pantalla rota' },
  { id: 'cascos', cat: 'electronica', n: 'Cascos', i: '', v: 60, var: ['Cascos', 'Cascos inalámbricos', 'Cascos de estudio'], m: [1, 2, 3.4], lujo: 1, peso: 1, roto: 'Solo suena un lado' },
  { id: 'consola', cat: 'electronica', n: 'Consola', i: '', v: 220, var: ['Consola portátil', 'Consola', 'Consola retro de colección'], m: [.7, 1, 2.6], peso: .8, roto: 'No enciende' },
  { id: 'camara', cat: 'electronica', n: 'Cámara', i: '', v: 240, var: ['Cámara compacta', 'Cámara réflex', 'Cámara de carrete antigua'], m: [.5, 1, 1.8], peso: .7, roto: 'El objetivo no enfoca' },
  { id: 'portatil', cat: 'electronica', n: 'Portátil', i: '', v: 420, var: ['Portátil viejo', 'Portátil', 'Portátil gamer'], m: [.45, 1, 2], peso: .55, roto: 'No arranca' },
  { id: 'tableta', cat: 'electronica', n: 'Tableta', i: '', v: 150, var: ['Tableta', 'Tableta con lápiz', 'Tableta profesional'], m: [1, 1.8, 3.2], peso: .8, roto: 'Pantalla rajada' },
  { id: 'altavoz', cat: 'electronica', n: 'Altavoz', i: '', v: 45, var: ['Altavoz bluetooth', 'Altavoz de fiesta', 'Altavoz de diseño'], m: [1, 2.6, 5], lujo: 1, peso: 1.1, roto: 'Suena rasposo' },
  { id: 'dron', cat: 'electronica', n: 'Dron', i: '', v: 170, var: ['Dron pequeño', 'Dron con cámara', 'Dron profesional'], m: [.6, 1.4, 4], peso: .6, roto: 'Una hélice partida' },
  { id: 'tocadiscos', cat: 'electronica', n: 'Tocadiscos', i: '', v: 90, var: ['Tocadiscos de maleta', 'Tocadiscos', 'Tocadiscos de DJ'], m: [1, 2, 4.5], peso: .7, roto: 'El plato no gira' },
  // ropa y complementos
  { id: 'zapas', cat: 'ropa', n: 'Zapatillas', i: '', v: 80, var: ['Zapatillas', 'Zapatillas retro', 'Zapatillas edición limitada'], m: [1, 1.8, 6], lujo: 1, peso: 1.2, roto: 'Suela despegada' },
  { id: 'chaqueta', cat: 'ropa', n: 'Chaqueta', i: '', v: 55, var: ['Chaqueta vaquera', 'Chaqueta de cuero', 'Chaqueta vintage de marca'], m: [1, 2.6, 6], lujo: 1, peso: 1.1, roto: 'Cremallera rota' },
  { id: 'bolso', cat: 'ropa', n: 'Bolso', i: '', v: 50, var: ['Bolso', 'Bolso de piel', 'Bolso de lujo'], m: [1, 2.2, 18], lujo: 1, peso: 1, roto: 'Asa descosida' },
  { id: 'gafas', cat: 'ropa', n: 'Gafas de sol', i: '', v: 45, var: ['Gafas de sol', 'Gafas de marca', 'Gafas de diseñador'], m: [1, 2.5, 5], lujo: 1, peso: 1.1, roto: 'Patilla suelta' },
  { id: 'sudadera', cat: 'ropa', n: 'Sudadera', i: '', v: 30, var: ['Sudadera', 'Sudadera de marca', 'Sudadera de colaboración'], m: [1, 2.6, 9], lujo: 1, peso: 1.2, roto: 'Un agujero en la manga' },
  { id: 'gorra', cat: 'ropa', n: 'Gorra', i: '', v: 15, var: ['Gorra', 'Gorra de marca', 'Gorra de edición limitada'], m: [1, 2.5, 8], lujo: 1, peso: 1.3, roto: 'Visera doblada' },
  { id: 'botas', cat: 'ropa', n: 'Botas', i: '', v: 60, var: ['Botas', 'Botas de piel', 'Botas de diseñador'], m: [1, 2.2, 7], lujo: 1, peso: .9, roto: 'Tacón suelto' },
  { id: 'cinturon', cat: 'ropa', n: 'Cinturón', i: '', v: 20, var: ['Cinturón', 'Cinturón de piel', 'Cinturón de diseñador'], m: [1, 2.5, 14], lujo: 1, peso: 1, roto: 'Hebilla rota' },
  { id: 'abrigo', cat: 'ropa', n: 'Abrigo', i: '', v: 70, var: ['Abrigo', 'Plumífero de marca', 'Abrigo de diseñador'], m: [1, 2.8, 8], lujo: 1, peso: .8, roto: 'Forro roto' },
  // coleccionismo
  { id: 'vinilo', cat: 'coleccion', n: 'Vinilo', i: '', v: 25, var: ['Vinilo', 'Vinilo de los 80', 'Vinilo primera edición'], m: [1, 2.4, 16], lujo: 1, peso: 1.3, roto: 'Rayado' },
  { id: 'cuadro', cat: 'coleccion', n: 'Cuadro', i: '', v: 30, var: ['Cuadro', 'Cuadro antiguo', 'Cuadro de autor'], m: [1, 3, 40], lujo: 1, peso: .9, roto: 'Marco partido' },
  { id: 'comic', cat: 'coleccion', n: 'Cómic', i: '', v: 8, var: ['Cómic', 'Cómic antiguo', 'Cómic número 1'], m: [1, 4, 60], lujo: 1, peso: 1.3, roto: 'Páginas sueltas' },
  { id: 'cromos', cat: 'coleccion', n: 'Cromos', i: '', v: 6, var: ['Álbum de cromos', 'Álbum de cromos completo', 'Cromo dorado de colección'], m: [1, 6, 70], lujo: 1, peso: 1.2, roto: 'Tapas arrancadas' },
  { id: 'moneda', cat: 'coleccion', n: 'Moneda', i: '', v: 10, var: ['Moneda antigua', 'Moneda de plata', 'Moneda de oro'], m: [1, 4, 45], lujo: 1, peso: 1, roto: 'Doblada' },
  { id: 'figura', cat: 'coleccion', n: 'Figura', i: '', v: 20, var: ['Figura de acción', 'Figura en su caja', 'Figura de edición limitada'], m: [1, 3, 14], lujo: 1, peso: 1.1, roto: 'Le falta un brazo' },
  { id: 'cartucho', cat: 'coleccion', n: 'Videojuego retro', i: '', v: 15, var: ['Videojuego retro', 'Videojuego retro en caja', 'Videojuego precintado de colección'], m: [1, 3, 30], lujo: 1, peso: 1.1, roto: 'No carga la partida' },
  { id: 'camiseta', cat: 'coleccion', n: 'Camiseta de fútbol', i: '', v: 25, var: ['Camiseta de fútbol', 'Camiseta oficial', 'Camiseta firmada'], m: [1, 2.6, 16], lujo: 1, peso: 1, roto: 'Dorsal despegado' },
  { id: 'radio', cat: 'coleccion', n: 'Radio antigua', i: '', v: 35, var: ['Radio antigua', 'Radio de válvulas', 'Radio de los años 50'], m: [1, 2.5, 6], peso: .8, roto: 'Solo hace ruido' },
  // muebles y decoración
  { id: 'lampara', cat: 'muebles', n: 'Lámpara', i: '', v: 25, var: ['Lámpara', 'Lámpara retro', 'Lámpara de diseño'], m: [1, 2.6, 12], lujo: 1, peso: 1, roto: 'Cable pelado' },
  { id: 'silla', cat: 'muebles', n: 'Silla', i: '', v: 30, var: ['Silla', 'Silla de época', 'Silla de diseño'], m: [1, 3, 14], lujo: 1, peso: .9, roto: 'Pata coja' },
  { id: 'mesita', cat: 'muebles', n: 'Mesita', i: '', v: 35, var: ['Mesita', 'Mesita de los 60', 'Mesita de anticuario'], m: [1, 2.6, 8], peso: .8, roto: 'Cajón atascado' },
  { id: 'espejo', cat: 'muebles', n: 'Espejo', i: '', v: 25, var: ['Espejo', 'Espejo de marco dorado', 'Espejo de anticuario'], m: [1, 3, 10], peso: .8, roto: 'Cristal rajado' },
  { id: 'jarron', cat: 'muebles', n: 'Jarrón', i: '', v: 15, var: ['Jarrón', 'Jarrón de cerámica', 'Jarrón chino antiguo'], m: [1, 3, 40], lujo: 1, peso: 1, roto: 'Pegado con cola' },
  { id: 'baul', cat: 'muebles', n: 'Baúl', i: '', v: 40, var: ['Baúl', 'Baúl de viaje', 'Baúl antiguo'], m: [1, 2.2, 6], peso: .7, roto: 'Bisagra rota' },
  // bicis y patines
  { id: 'patinete', cat: 'bicis', n: 'Patinete', i: '', v: 300, var: ['Patinete', 'Patinete eléctrico', 'Patinete eléctrico pro'], m: [.3, 1, 1.7], peso: .6, roto: 'Batería muerta' },
  { id: 'bici', cat: 'bicis', n: 'Bici', i: '', v: 120, var: ['Bici de paseo', 'Bici de carretera', 'Bici de carbono'], m: [1, 3, 9], lujo: 1, peso: .8, roto: 'Cadena rota' },
  { id: 'bmx', cat: 'bicis', n: 'BMX', i: '', v: 90, var: ['BMX', 'BMX de competición', 'BMX clásica de colección'], m: [1, 2.2, 5], peso: .7, roto: 'Rueda torcida' },
  { id: 'monopatin', cat: 'bicis', n: 'Monopatín', i: '', v: 40, var: ['Monopatín', 'Longboard', 'Monopatín de colección'], m: [1, 2, 6], peso: 1, roto: 'Tabla rajada' },
  { id: 'ebike', cat: 'bicis', n: 'Bici eléctrica', i: '', v: 520, var: ['Bici eléctrica plegable', 'Bici eléctrica', 'Bici eléctrica de montaña'], m: [.6, 1, 1.8], peso: .4, roto: 'El motor no tira' },
  // instrumentos
  { id: 'guitarra', cat: 'instrumentos', n: 'Guitarra', i: '', v: 170, var: ['Guitarra española', 'Guitarra eléctrica', 'Guitarra firmada'], m: [.7, 1.3, 7], lujo: 1, peso: .8, roto: 'Mástil torcido' },
  { id: 'bajo', cat: 'instrumentos', n: 'Bajo', i: '', v: 200, var: ['Bajo eléctrico', 'Bajo de marca', 'Bajo vintage'], m: [.8, 1.6, 5], lujo: 1, peso: .6, roto: 'Pastilla muerta' },
  { id: 'teclado', cat: 'instrumentos', n: 'Teclado', i: '', v: 90, var: ['Teclado', 'Sintetizador', 'Sintetizador analógico'], m: [1, 3, 9], peso: .8, roto: 'Teclas que no suenan' },
  { id: 'violin', cat: 'instrumentos', n: 'Violín', i: '', v: 110, var: ['Violín de estudiante', 'Violín', 'Violín antiguo'], m: [1, 2.6, 20], lujo: 1, peso: .6, roto: 'Puente caído' },
  { id: 'trompeta', cat: 'instrumentos', n: 'Trompeta', i: '', v: 120, var: ['Trompeta', 'Trompeta de marca', 'Trompeta de jazz'], m: [1, 2, 4.5], peso: .7, roto: 'Pistón atascado' },
  { id: 'ukelele', cat: 'instrumentos', n: 'Ukelele', i: '', v: 30, var: ['Ukelele', 'Ukelele de concierto', 'Ukelele hecho a mano'], m: [1, 2.3, 5], peso: 1, roto: 'Cuerdas rotas' },
  { id: 'tambor', cat: 'instrumentos', n: 'Caja de batería', i: '', v: 50, var: ['Caja de batería', 'Caja de marca', 'Caja de batería vintage'], m: [1, 2.5, 6], peso: .8, roto: 'Parche roto' },
  // relojes
  { id: 'reloj', cat: 'relojes', n: 'Reloj', i: '', v: 90, var: ['Reloj', 'Reloj inteligente', 'Reloj de oro'], m: [1, 2.2, 12], lujo: 1, peso: 1, roto: 'No da la hora' },
  { id: 'bolsillo', cat: 'relojes', n: 'Reloj de bolsillo', i: '', v: 40, var: ['Reloj de bolsillo', 'Reloj de bolsillo de plata', 'Reloj de bolsillo de oro'], m: [1, 3.5, 18], lujo: 1, peso: .8, roto: 'Cristal partido' },
  { id: 'buceo', cat: 'relojes', n: 'Reloj de buceo', i: '', v: 70, var: ['Reloj de buceo', 'Reloj de buceo suizo', 'Reloj de buceo de coleccionista'], m: [1, 4, 22], lujo: 1, peso: .7, roto: 'Le entra agua' },
  { id: 'crono', cat: 'relojes', n: 'Cronógrafo', i: '', v: 110, var: ['Cronógrafo', 'Cronógrafo automático', 'Cronógrafo de oro'], m: [1, 3, 14], lujo: 1, peso: .6, roto: 'Se para solo' },
  { id: 'cuco', cat: 'relojes', n: 'Reloj de pared', i: '', v: 45, var: ['Reloj de pared', 'Reloj de cuco', 'Reloj de cuco antiguo'], m: [1, 2.4, 7], peso: .8, roto: 'El péndulo no va' },
  { id: 'despertador', cat: 'relojes', n: 'Despertador', i: '', v: 12, var: ['Despertador', 'Despertador de cuerda', 'Despertador de los 50'], m: [1, 2.5, 8], peso: 1.1, roto: 'No suena' },
];
export const porId = Object.fromEntries(CATALOGO.map((c) => [c.id, c]));
export const ESTADO = ['Roto', 'Muy sucio', 'Usado', 'Como nuevo'];
/** Objetos de una categoría. */
export const deCategoria = (cat) => CATALOGO.filter((c) => c.cat === cat);
const PESO_TOTAL = CATALOGO.reduce((s, c) => s + c.peso, 0);
function sorteaTipo(cat) {
  const L = cat ? deCategoria(cat) : CATALOGO, tot = cat ? L.reduce((s, c) => s + c.peso, 0) : PESO_TOTAL;
  let r = Math.random() * tot; for (const c of L) { r -= c.peso; if (r <= 0) return c; } return L[L.length - 1];
}

/* ---------- falsificaciones: pistas que se ven a simple vista ---------- */
const PISTAS_FALSO = {
  electronica: ['La caja tiene faltas de ortografía', 'El número de serie no aparece en la web de la marca', 'Pesa demasiado poco para lo que es', 'El logotipo está pegado, no grabado'],
  ropa: ['Las costuras van torcidas', 'El logotipo tiene una letra cambiada', 'La etiqueta está mal impresa', 'Huele a plástico recién salido de fábrica'],
  coleccion: ['El papel está demasiado blanco para ser antiguo', 'Se ven los puntitos de una impresora', 'Pone «reedición» en letra muy pequeña', 'El borde está cortado a tijera'],
  muebles: ['Es aglomerado pintado imitando madera', 'Los tornillos son modernos', 'La firma del diseñador es una pegatina', 'El sello de debajo está pintado a mano'],
  bicis: ['La pegatina de la marca está torcida', 'Las soldaduras son toscas', 'El número del cuadro está limado'],
  instrumentos: ['La etiqueta de dentro está pegada torcida', 'Las clavijas son de plástico barato', 'El número de serie no existe'],
  relojes: ['La aguja de los segundos va a saltos', 'Pesa demasiado poco', 'El grabado de la tapa está borroso', 'La corona baila al tocarla'],
};
const PISTAS_BUENO = ['Viene con su certificado', 'Tiene el número de serie grabado', 'Viene con su caja y sus papeles', 'El vendedor enseña la factura'];
/** ¿Puede ser falso? (solo las variantes buenas de lo que tiene marca) */
export const puedeSerFalso = (o) => !!(porId[o.id]?.lujo && o.vr > 0);
/**
 * Pista que se ve sin lupa: { txt, falso } o null. Las falsificaciones la enseñan 7 de cada 10 veces; lo auténtico
 * enseña una señal buena la mitad de las veces. Sin pista no se sabe: hay que tasarlo o mirarlo con la lupa.
 */
export function pista(o) {
  if (!puedeSerFalso(o) || o.pi == null) return null;
  const L = o.falso ? PISTAS_FALSO[porId[o.id].cat] || PISTAS_FALSO.ropa : PISTAS_BUENO;
  if (o.pi < 0) return null; return { txt: L[o.pi % L.length], falso: !!o.falso };
}
/** La pista lista para la ficha (sin colores que la delaten: hay que interpretarla). */
export const pistaHtml = (o) => { const p = pista(o); return p ? `<p class="pista" style="margin:-4px 0 10px;font-size:.92em;opacity:.85">Te fijas: <i>${p.txt}</i></p>` : ''; };

/* ---------- objeto concreto ---------- */
let cont = 0;
/**
 * Un objeto concreto, con variante, estado y (a veces) falso.
 * raro: lo que sube la suerte con los días (mercado.js pasa P.dia * .02). Se satura: como mucho +7 puntos de rareza,
 * para que el rastro no se llene de piezas de colección con el tiempo.
 * op.cat: forzar una categoría (retos).
 */
export function nuevoObjeto(raro = 0, op = {}) {
  const c = op.id ? porId[op.id] : sorteaTipo(op.cat), extra = .07 * (1 - Math.exp(-Math.max(0, raro) / 2));
  const r = Math.random() + extra, vr = r > .975 ? 2 : r > .74 ? 1 : 0;
  const roto = Math.random() < .28, nuevo = !roto && Math.random() < .03;
  const suc = roto ? entre(.3, 1) : nuevo ? 0 : Math.random() < .75 ? entre(.15, 1) : 0;
  const falso = !!(c.lujo && vr > 0 && Math.random() < (vr === 2 ? .45 : .25));
  const n = falso ? (PISTAS_FALSO[c.cat] || PISTAS_FALSO.ropa).length : PISTAS_BUENO.length;
  const pi = !(c.lujo && vr > 0) ? null : falso ? (Math.random() < .7 ? Math.random() * n | 0 : -1) : (Math.random() < .5 ? Math.random() * n | 0 : -1);
  return { uid: Date.now().toString(36) + (cont++), id: c.id, vr, roto, suc, falso, visto: false, k: Math.random(), pi, precintado: nuevo || undefined };
}
const tipo = (o) => porId[o.id] || CATALOGO[0];
export const nombre = (o) => tipo(o).var[o.vr] || tipo(o).n;
export const categoria = (o) => CATEGORIAS[tipo(o).cat];
export const rareza = (o) => RAREZA[o.vr] || RAREZA[0];
/** Icono: dibujo del objeto si iconos.js lo tiene, si no el de su categoría, y si no una ficha con la inicial. */
export const icono = (o) => { const c = tipo(o); return svg(o.id) ? ico(o.id, c.n) : svg(CATEGORIAS[c.cat].i) ? ico(CATEGORIAS[c.cat].i, c.n) : ico(o.id, c.n); };
/** Precio de mercado si estuviera perfecto (lo que «se suele pagar»). */
export const valorTope = (o, mercado = 1) => tipo(o).v * (tipo(o).m[o.vr] ?? 1) * (.85 + (o.k ?? .5) * .3) * mercado;
/** Lo que vale de verdad según su estado. Un falso apenas vale nada. Precintado: un 15 % más. */
export function valorReal(o, mercado = 1) { let v = valorTope(o, mercado) * (o.roto ? .3 : 1) * (1 - .5 * (o.suc || 0)); if (o.precintado && !o.roto && !(o.suc > .1)) v *= 1.15; if (o.falso) v *= .08; if (o.acabado && !o.roto) v *= 1 + o.acabado * .15; return v; }
export function estadoTxt(o) { if (o.roto) return 'Roto'; if (o.suc > .6) return 'Muy sucio'; if (o.suc > .1) return 'Usado'; return o.precintado ? 'Precintado' : 'Como nuevo'; }
/** Qué le pasa (para la ficha): «Roto · Cadena rota». */
export const averia = (o) => (o.roto ? tipo(o).roto || 'Roto' : '');
/** Una línea con todo lo que hay que saber: categoría, rareza y avería. */
export const detalle = (o) => [categoria(o).n, rareza(o).n, averia(o)].filter(Boolean).join(' · ');

/* ---------- modelos 3D ---------- */
const NEG = 0x1c1c22, GRIS = 0x8a8a94, BLANCO = 0xeeeeee, ORO = 0xe8b23a, PLATA = 0xc8ccd4, MADERA = 0x9a6a3a, MADERA_O = 0x5a3a20, CUERO = 0x6a3a22;
const V = (x, y, z) => new THREE.Vector3(x, y, z), ARRIBA = V(0, 1, 0);
/** Tubo recto de un punto a otro. */
function barra(x1, y1, z1, x2, y2, z2, r, c, s = 8) {
  const a = V(x1, y1, z1), d = V(x2, y2, z2).sub(a), L = d.length(), g = new THREE.CylinderGeometry(r, r, L, s);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(ARRIBA, d.normalize())); g.translate((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2); return pinta(g, c);
}
/** Aro (rueda) de eje X. */
const aro = (R, t, c, x, y, z) => pinta(new THREE.TorusGeometry(R, t, 8, 28).rotateY(Math.PI / 2).translate(x, y, z), c);
/** Disco plano mirando hacia +z. */
const disco = (r, h, c, x, y, z, s = 24) => pinta(new THREE.CylinderGeometry(r, r, h, s).rotateX(Math.PI / 2).translate(x, y, z), c);
function rueda(R, x, y, z, llanta = GRIS) { return junta(aro(R, R * .13, NEG, x, y, z), aro(R * .82, R * .04, llanta, x, y, z), barra(x, y - R * .8, z, x, y + R * .8, z, .004, llanta, 4), barra(x, y, z - R * .8, x, y, z + R * .8, .004, llanta, 4), cil(R * .12, R * .12, .03, GRIS, x, y, z).rotateZ(0)); }
/** Cilindro girado sobre su propio centro (cil() gira también la posición). a: [r1, r2, h, color, x, y, z, lados]. */
function cilR([r1, r2, h, col, x = 0, y = 0, z = 0, lados = 16], eje, ang) { const g = new THREE.CylinderGeometry(r1, r2, h, lados); if (eje === 'X') g.rotateX(ang); else g.rotateZ(ang); return pinta(g.translate(x, y, z), col); }
function geo(o) {
  const c = [0xc0392b, 0x2a5aa8, 0xe8b23a, 0x2f8a5a, 0x8a3ab0, NEG, BLANCO][(o.k ?? .5) * 7 | 0], oro = o.vr === 2 && !o.falso, top = o.vr === 2;
  const cc = c === BLANCO ? 0x3a5a8a : c;
  switch (o.id) {
    case 'movil': return junta(caja(.075, .15, .009, NEG, 0, .075, 0), caja(.068, .14, .002, o.roto ? 0x5a6a7a : 0x1a2a4a, 0, .075, .005), esf(.006, GRIS, .02, .13, -.006));
    case 'cascos': return junta(pinta(new THREE.TorusGeometry(.08, .012, 8, 20, Math.PI).translate(0, .1, 0), c), ...[1, -1].map((s) => cil(.04, .04, .03, NEG, s * .08, .09, 0).rotateZ(Math.PI / 2).translate(s * .0, 0, 0)));
    case 'zapas': return junta(...[1, -1].map((s) => junta(caja(.09, .05, .26, BLANCO, s * .06, .025, 0), caja(.085, .06, .16, c, s * .06, .07, -.04), caja(.09, .02, .27, oro ? ORO : 0xdddddd, s * .06, .005, 0), caja(.06, .03, .08, c, s * .06, .055, .08))));
    case 'consola': return junta(caja(.3, .06, .2, top ? 0xd0c8b8 : NEG, 0, .03, 0), caja(.28, .004, .18, 0x2a2a30, 0, .062, 0), caja(.12, .03, .07, NEG, .05, .08, .1), esf(.012, 0x3a8adf, .02, .1, .1), esf(.012, 0xdf3a3a, .08, .1, .1));
    case 'reloj': return junta(cil(.03, .03, .012, oro ? ORO : GRIS, 0, .03, 0, 24).rotateX(Math.PI / 2).translate(0, 0, 0), cil(.025, .025, .002, BLANCO, 0, .03, .007, 20).rotateX(Math.PI / 2).translate(0, 0, .0), caja(.025, .002, .1, NEG, 0, .0, 0));
    case 'gafas': return junta(...[1, -1].map((s) => cil(.028, .028, .006, NEG, s * .035, .03, 0, 18).rotateX(Math.PI / 2)), caja(.02, .004, .004, NEG, 0, .035, 0), ...[1, -1].map((s) => caja(.004, .004, .12, NEG, s * .065, .035, -.06)));
    case 'camara': return junta(caja(.13, .08, .06, NEG, 0, .04, 0), cil(.03, .03, .05, GRIS, .015, .04, .05).rotateX(Math.PI / 2).translate(0, 0, 0), caja(.04, .02, .03, NEG, -.04, .09, 0));
    case 'guitarra': return junta(esf(.12, oro ? 0xc0392b : 0xb07a3a, 0, .14, 0, 1, 1.15, .35), esf(.09, oro ? 0xc0392b : 0xb07a3a, 0, .32, 0, 1, 1.1, .35), cil(.035, .035, .01, 0x2a1a10, 0, .22, .04).rotateX(Math.PI / 2).translate(0, 0, 0), caja(.04, .4, .02, 0x3a2416, 0, .55, 0), caja(.06, .09, .025, 0x2a1a10, 0, .78, 0));
    case 'portatil': return junta(caja(.32, .015, .22, GRIS, 0, .008, 0), caja(.32, .21, .01, GRIS, 0, .11, -.11).rotateX(-.3).translate(0, .03, .03), caja(.29, .18, .002, o.roto ? 0x3a3a4a : 0x1a3a6a, 0, .14, -.1).rotateX(-.3).translate(0, .0, .03));
    case 'patinete': return junta(caja(.12, .03, .5, NEG, 0, .07, 0), cil(.06, .06, .04, NEG, 0, .06, .26).rotateZ(Math.PI / 2), cil(.06, .06, .04, NEG, 0, .06, -.26).rotateZ(Math.PI / 2), cil(.015, .015, .75, GRIS, 0, .45, .25), caja(.4, .025, .025, NEG, 0, .82, .25));
    case 'chaqueta': return junta(caja(.42, .5, .06, cc, 0, .25, 0), ...[1, -1].map((s) => caja(.12, .45, .06, cc, s * .26, .25, 0).rotateZ(s * .15)), caja(.04, .4, .065, 0x2a2a30, 0, .28, 0));
    case 'vinilo': return junta(caja(.3, .3, .006, c, 0, .15, 0), cil(.14, .14, .004, NEG, .04, .15, .005, 28).rotateX(Math.PI / 2).translate(0, 0, 0));
    case 'cuadro': return junta(caja(.5, .4, .03, 0x6a4a2a, 0, .2, 0), caja(.44, .34, .005, c, 0, .2, .016), esf(.08, ORO, -.08, .24, .02, 1, 1, .1), caja(.2, .08, .006, 0x2f8a5a, .08, .1, .02));
    case 'bolso': return junta(caja(.26, .18, .1, c, 0, .09, 0), pinta(new THREE.TorusGeometry(.08, .01, 6, 16, Math.PI).translate(0, .18, 0), c), caja(.05, .03, .005, ORO, 0, .13, .052));
    /* ---- electrónica nueva ---- */
    case 'tableta': return junta(caja(.2, .28, .012, NEG, 0, .14, 0).rotateX(-.25).translate(0, 0, .03), caja(.185, .26, .002, o.roto ? 0x4a5a6a : 0x2a4a7a, 0, .14, .007).rotateX(-.25).translate(0, 0, .03), caja(.04, .1, .06, GRIS, 0, .05, -.05), top ? cilR([.004, .004, .16, BLANCO, .13, .005, .05], 'Z', Math.PI / 2).translate(0, 0, 0) : null);
    case 'altavoz': return top ? junta(caja(.22, .34, .2, NEG, 0, .17, 0), disco(.08, .01, 0x2a2a30, 0, .12, .101), disco(.045, .01, 0x2a2a30, 0, .26, .101), disco(.03, .012, c, 0, .12, .106), caja(.16, .02, .02, c, 0, .33, .09)) : o.vr === 1 ? junta(cil(.07, .07, .24, NEG, 0, .12, 0, 20), cil(.072, .072, .03, c, 0, .02, 0, 20), cil(.072, .072, .03, c, 0, .22, 0, 20)) : junta(cilR([.045, .045, .16, c, 0, .045, 0, 18], 'Z', Math.PI / 2).translate(0, 0, 0), caja(.16, .006, .03, NEG, 0, .092, 0));
    case 'dron': return junta(caja(.1, .03, .1, top ? BLANCO : NEG, 0, .06, 0), ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].flatMap(([a, b]) => [barra(0, .06, 0, a * .11, .07, b * .11, .008, NEG), cil(.012, .012, .03, GRIS, a * .11, .08, b * .11), cil(.06, .06, .003, o.roto && a > 0 && b > 0 ? 0x5a2a2a : 0x9aa4b0, a * .11, .097, b * .11, 18), barra(a * .11, .07, b * .11, a * .11, 0, b * .11, .005, NEG, 4)]), o.vr ? esf(.018, NEG, 0, .04, .05) : null);
    case 'tocadiscos': return junta(caja(.36, .08, .3, o.vr === 0 ? 0x8a3a2a : o.vr === 2 ? NEG : MADERA, 0, .04, 0), cil(.12, .12, .01, NEG, -.04, .085, 0, 30), cil(.04, .04, .012, c, -.04, .09, 0, 18), barra(.13, .09, -.1, .06, .095, .07, .005, PLATA), cil(.015, .015, .02, PLATA, .13, .09, -.1), ...[0, 1, 2].map((i) => cil(.012, .012, .015, GRIS, .14, .085, .04 + i * .035)));
    /* ---- ropa nueva ---- */
    case 'sudadera': return junta(caja(.4, .44, .05, cc, 0, .22, 0), ...[1, -1].map((s) => caja(.11, .42, .05, cc, s * .25, .22, 0).rotateZ(s * .12)), caja(.18, .1, .052, 0x2a2a30, 0, .14, .002), esf(.1, cc, 0, .44, -.01, 1, .5, .4), caja(.16, .04, .055, top ? ORO : BLANCO, 0, .3, .003));
    case 'gorra': return junta(pinta(new THREE.SphereGeometry(.09, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, .75, 1.05), c), pinta(new THREE.CylinderGeometry(.085, .085, .008, 18, 1, false, -Math.PI / 2, Math.PI).scale(1, 1, 1.1).translate(0, .004, .07), cc === c ? NEG : c), esf(.012, top ? ORO : BLANCO, 0, .068, 0));
    case 'botas': return junta(...[1, -1].map((s) => junta(caja(.09, .04, .24, 0x2a1a10, s * .06, .02, .02), caja(.088, .2, .1, o.vr ? CUERO : 0x3a2a22, s * .06, .14, -.05), caja(.088, .07, .14, o.vr ? CUERO : 0x3a2a22, s * .06, .07, .05), caja(.09, .02, .1, top ? ORO : 0x5a4a3a, s * .06, .24, -.05))));
    case 'cinturon': return junta(pinta(new THREE.TorusGeometry(.12, .012, 6, 32).scale(1, .55, 1).rotateX(Math.PI / 2).translate(0, .015, 0), o.vr ? CUERO : NEG), caja(.05, .035, .012, top ? ORO : PLATA, 0, .02, .07), caja(.03, .02, .014, NEG, 0, .02, .072));
    case 'abrigo': return junta(caja(.44, .62, .07, o.vr === 1 ? cc : 0x5a4a3a, 0, .31, 0), ...[1, -1].map((s) => caja(.12, .56, .07, o.vr === 1 ? cc : 0x5a4a3a, s * .28, .3, 0).rotateZ(s * .12)), ...(o.vr === 1 ? [0, 1, 2, 3].map((i) => caja(.45, .01, .075, 0x000000, 0, .1 + i * .15, 0)) : [0, 1, 2].map((i) => esf(.012, top ? ORO : NEG, .05, .18 + i * .14, .038))), caja(.2, .08, .075, 0x2a2a30, 0, .6, 0));
    /* ---- coleccionismo nuevo ---- */
    case 'comic': return junta(caja(.17, .26, .008, c, 0, .13, 0).rotateX(-.2).translate(0, 0, .02), caja(.13, .1, .002, BLANCO, 0, .17, .005).rotateX(-.2).translate(0, 0, .02), caja(.15, .03, .002, ORO, 0, .235, .006).rotateX(-.2).translate(0, 0, .02), caja(.04, .1, .05, GRIS, 0, .05, -.05));
    case 'cromos': return top ? junta(caja(.07, .1, .004, ORO, 0, .06, 0).rotateX(-.25), caja(.055, .07, .002, c, 0, .065, .003).rotateX(-.25), caja(.03, .05, .04, GRIS, 0, .02, -.03)) : junta(caja(.26, .32, .02, c, 0, .16, 0).rotateX(-.2).translate(0, 0, .03), caja(.2, .12, .002, BLANCO, 0, .2, .011).rotateX(-.2).translate(0, 0, .03), caja(.08, .12, .06, GRIS, 0, .06, -.06));
    case 'moneda': return junta(cilR([.035, .035, .006, top ? ORO : o.vr === 1 ? PLATA : 0xa0703a, 0, .035, 0, 28], 'X', Math.PI / 2 - .3).translate(0, 0, 0), cilR([.028, .028, .007, top ? 0xd0a030 : o.vr === 1 ? 0xb0b4bc : 0x8a5a2a, 0, .035, 0, 28], 'X', Math.PI / 2 - .3), caja(.09, .01, .09, 0x2a1e18, 0, .005, 0));
    case 'figura': return junta(o.vr ? caja(.16, .26, .08, top ? NEG : c, 0, .13, 0) : null, o.vr ? caja(.12, .2, .002, 0xbcd4e8, 0, .14, .041) : null, esf(.025, 0xe0b090, 0, .2, o.vr ? .01 : 0), caja(.05, .07, .03, c === NEG ? 0xc0392b : c, 0, .14, o.vr ? .01 : 0), ...[1, -1].map((s) => caja(.018, .06, .018, NEG, s * .014, .07, o.vr ? .01 : 0)), ...[1, -1].map((s) => caja(.014, .06, .014, c === NEG ? 0xc0392b : c, s * .035, .15, o.vr ? .01 : 0)), o.vr ? null : cil(.04, .04, .01, NEG, 0, .03, 0));
    case 'cartucho': return o.vr ? junta(caja(.15, .2, .03, top ? 0xe8e0d0 : c, 0, .1, 0), caja(.12, .1, .002, 0x2a2a30, 0, .12, .016), caja(.12, .03, .002, ORO, 0, .18, .016), top ? caja(.152, .202, .032, 0xbcd4e8, 0, .1, 0) : null) : junta(caja(.11, .12, .022, 0x6a6a72, 0, .06, 0), caja(.08, .06, .002, c, 0, .08, .012), caja(.1, .015, .024, 0x4a4a52, 0, .007, 0));
    case 'camiseta': return junta(caja(.34, .42, .03, c, 0, .21, 0), ...[1, -1].map((s) => caja(.12, .12, .03, c, s * .22, .37, 0).rotateZ(s * .5)), caja(.08, .12, .002, BLANCO, 0, .22, .016), top ? caja(.16, .03, .002, NEG, .02, .3, .017).rotateZ(.2) : null, caja(.1, .03, .032, BLANCO, 0, .41, 0));
    case 'radio': return junta(o.vr === 2 ? torno([[0, 0], [.16, 0], [.16, .18], [.12, .26], [0, .28]], MADERA, 4).rotateY(Math.PI / 4).scale(1, 1, .45) : caja(.3, .2, .12, o.vr ? MADERA : 0xc0b090, 0, .1, 0), disco(.05, .01, 0xd8c8a0, -.07, .1, .062), caja(.1, .05, .01, 0xe8dcb0, .07, .12, .062), ...[1, -1].map((s) => disco(.014, .02, MADERA_O, .07 + s * .03, .06, .065, 12)));
    /* ---- muebles ---- */
    case 'lampara': return top ? junta(cil(.07, .08, .02, NEG, 0, .01, 0, 20), barra(0, .02, 0, .1, .42, 0, .008, NEG), barra(.1, .42, 0, .25, .5, 0, .008, NEG), pinta(new THREE.ConeGeometry(.08, .1, 20, 1, true).rotateZ(Math.PI * .65).translate(.27, .46, 0), c)) : junta(cil(.06, .08, .03, o.vr ? ORO : GRIS, 0, .015, 0, 20), cil(.01, .01, .3, o.vr ? ORO : GRIS, 0, .18, 0), pinta(new THREE.CylinderGeometry(.08, .13, .14, 20, 1, true).translate(0, .37, 0), o.vr ? 0xe8d0a0 : BLANCO));
    case 'silla': return junta(caja(.32, .03, .3, o.vr === 2 ? c : MADERA, 0, .3, 0), ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => (o.vr === 2 ? barra(a * .12, .3, b * .11, a * .15, 0, b * .14, .01, NEG) : caja(.03, .3, .03, o.vr ? MADERA_O : MADERA, a * .14, .15, b * .13))), caja(.32, .26, .03, o.vr === 2 ? c : o.vr ? MADERA_O : MADERA, 0, .45, -.14).rotateX(o.vr === 2 ? -.1 : 0).translate(0, 0, 0), o.vr === 1 ? caja(.26, .025, .26, 0x8a2a3a, 0, .325, 0) : null);
    case 'mesita': return junta(caja(.36, .03, .3, o.vr === 2 ? MADERA_O : o.vr ? 0xc0a070 : BLANCO, 0, .42, 0), caja(.32, .16, .26, o.vr === 2 ? MADERA_O : o.vr ? 0xc0a070 : BLANCO, 0, .32, 0), caja(.2, .025, .005, ORO, 0, .32, .132), ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => (o.vr === 1 ? barra(a * .13, .24, b * .1, a * .16, 0, b * .13, .01, MADERA_O) : caja(.03, .24, .03, o.vr === 2 ? MADERA_O : GRIS, a * .15, .12, b * .12))));
    case 'espejo': return junta(o.vr ? pinta(new THREE.TorusGeometry(.2, .03, 8, 30).scale(.8, 1, 1).translate(0, .24, 0), top ? 0xc8a050 : ORO) : caja(.34, .48, .03, MADERA, 0, .24, 0), o.vr ? pinta(new THREE.CircleGeometry(.19, 30).scale(.8, 1, 1).translate(0, .24, .005), 0xb8d0e0) : caja(.29, .43, .005, 0xb8d0e0, 0, .24, .016), caja(.2, .03, .1, MADERA_O, 0, .015, -.04));
    case 'jarron': return torno([[0, 0], [.06, 0], [.09, .06], [.1, .14], [.07, .22], [.045, .27], [.06, .31], [0, .31]], top ? 0x2a5aa8 : o.vr ? c : 0xd8c8a8, 24);
    case 'baul': return junta(caja(.46, .26, .28, o.vr === 2 ? MADERA_O : o.vr ? 0x3a4a6a : MADERA, 0, .13, 0), pinta(new THREE.CylinderGeometry(.14, .14, .46, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).scale(1, .5, 1).translate(0, .26, 0), o.vr === 2 ? MADERA_O : o.vr ? 0x3a4a6a : MADERA), ...[-1, 1].map((s) => caja(.025, .34, .29, top ? ORO : 0x4a4a52, s * .16, .16, 0)), caja(.05, .06, .02, ORO, 0, .22, .145));
    /* ---- bicis y patines (a escala de puesto) ---- */
    case 'bici': case 'bmx': case 'ebike': {
      const R = o.id === 'bmx' ? .12 : .16, y = R + .01, fr = o.id === 'ebike' ? 0x2a2a30 : o.id === 'bmx' ? c : top && o.id === 'bici' ? NEG : c;
      return junta(rueda(R, 0, y, .28), rueda(R, 0, y, -.28), barra(0, y, -.28, 0, y + .2, -.06, .012, fr), barra(0, y, -.28, 0, y + .02, 0, .012, fr), barra(0, y + .02, 0, 0, y + .2, -.06, .014, fr), barra(0, y + .02, 0, 0, y + .22, .2, .014, fr), barra(0, y + .2, -.06, 0, y + .22, .2, .012, fr), barra(0, y, .28, 0, y + .28, .22, .011, GRIS), barra(-.12, y + .3, .21, .12, y + .3, .21, .009, NEG), caja(.05, .02, .11, NEG, 0, y + .24, -.08), cilR([.035, .035, .01, GRIS, .02, y + .02, 0], 'Z', Math.PI / 2), o.id === 'ebike' ? caja(.05, .06, .16, NEG, 0, y + .14, .05).rotateX(.5) : null, o.id === 'bmx' ? barra(-.1, y + .3, .21, 0, y + .36, .2, .009, NEG) : null);
    }
    case 'monopatin': { const L = o.vr === 1 ? .7 : .55, col = top ? ORO : c; return junta(caja(.15, .015, L, NEG, 0, .07, 0), caja(.15, .002, L * .9, col, 0, .062, 0), ...[1, -1].flatMap((s) => [caja(.1, .02, .03, GRIS, 0, .05, s * L * .36), ...[1, -1].map((t) => cilR([.025, .025, .03, o.vr === 1 ? 0x2fbf71 : BLANCO, t * .065, .028, s * L * .36], 'Z', 0))]).map((g) => g)); }
    /* ---- instrumentos ---- */
    case 'bajo': { const col = top ? 0xd8b070 : o.vr ? c : NEG; return junta(esf(.12, col, 0, .15, 0, 1.05, 1.25, .25), esf(.08, col, -.06, .3, 0, 1, 1, .25), caja(.03, .52, .02, MADERA_O, 0, .58, 0), caja(.05, .1, .02, MADERA_O, 0, .88, 0), caja(.1, .02, .003, BLANCO, 0, .16, .03), caja(.06, .04, .003, NEG, 0, .1, .03)); }
    case 'teclado': return junta(caja(.62, .06, .2, o.vr ? 0x2a2a30 : NEG, 0, .03, 0), caja(.56, .015, .1, BLANCO, 0, .065, .04), ...Array.from({ length: 9 }, (_, i) => caja(.022, .018, .06, NEG, -.24 + i * .06 + (i % 3 === 2 ? .02 : 0), .075, .02)), ...(o.vr ? Array.from({ length: 6 }, (_, i) => cil(.012, .012, .012, top ? 0xd88a3a : GRIS, -.22 + i * .05, .068, -.06)) : []), top ? caja(.62, .02, .2, MADERA, 0, .01, 0) : null);
    case 'violin': { const col = top ? 0x7a3a1a : o.vr ? 0xa0582a : 0xc08040; return junta(esf(.08, col, 0, .1, 0, 1, 1.05, .3), esf(.065, col, 0, .23, 0, 1, 1, .3), caja(.025, .26, .015, NEG, 0, .38, .01), caja(.03, .05, .02, MADERA_O, 0, .52, 0), esf(.015, MADERA_O, 0, .56, 0), caja(.04, .012, .01, 0xd8c8a0, 0, .14, .03)); }
    case 'trompeta': { const met = top ? 0xc8a050 : o.vr ? ORO : PLATA; return junta(barra(-.2, .1, 0, .12, .1, 0, .012, met), pinta(new THREE.CylinderGeometry(.065, .014, .14, 20, 1, true).rotateZ(Math.PI / 2).translate(.19, .1, 0), met), barra(-.12, .06, 0, .05, .06, 0, .012, met), pinta(new THREE.TorusGeometry(.02, .012, 8, 12, Math.PI).rotateZ(Math.PI / 2).translate(-.12, .08, 0), met), ...[0, 1, 2].map((i) => cil(.009, .009, .07, met, -.03 + i * .03, .13, 0)), cilR([.012, .016, .03, PLATA, -.215, .1, 0], 'Z', Math.PI / 2)); }
    case 'ukelele': { const col = top ? 0xd09050 : o.vr ? 0x8a4a2a : 0xd8a860; return junta(esf(.07, col, 0, .08, 0, 1, 1.1, .3), esf(.055, col, 0, .18, 0, 1, 1, .3), disco(.02, .005, NEG, 0, .14, .02), caja(.025, .16, .015, MADERA_O, 0, .32, 0), caja(.035, .045, .015, MADERA_O, 0, .42, 0)); }
    case 'tambor': return junta(cil(.15, .15, .1, top ? 0x8a2a1a : o.vr ? c : 0xc8c8d0, 0, .07, 0, 28), cil(.152, .152, .012, PLATA, 0, .125, 0, 28), cil(.152, .152, .012, PLATA, 0, .018, 0, 28), cil(.145, .145, .004, o.roto ? 0x8a7a6a : 0xf0ece0, 0, .133, 0, 28), ...Array.from({ length: 8 }, (_, i) => { const a = i / 8 * Math.PI * 2; return caja(.012, .1, .012, PLATA, Math.cos(a) * .153, .07, Math.sin(a) * .153); }), barra(-.05, .14, .05, .12, .17, .12, .006, MADERA), barra(.05, .14, .05, .14, .16, -.04, .006, MADERA));
    /* ---- relojes ---- */
    case 'bolsillo': { const met = oro ? ORO : o.vr ? PLATA : 0xa08a60; return junta(cilR([.035, .035, .012, met, 0, .04, 0, 24], 'X', Math.PI / 2 - .4).translate(0, 0, 0), cilR([.03, .03, .013, BLANCO, 0, .04, 0, 24], 'X', Math.PI / 2 - .4), pinta(new THREE.TorusGeometry(.009, .003, 6, 12).translate(0, .078, -.014), met), barra(0, .085, -.016, .1, .005, -.03, .002, met, 4)); }
    case 'buceo': return junta(cilR([.033, .033, .014, top ? 0xc0c4cc : NEG, 0, .035, 0, 24], 'X', Math.PI / 2), pinta(new THREE.TorusGeometry(.031, .004, 6, 24).translate(0, .035, .006), o.vr ? 0x1a3a8a : 0x2a2a30), cilR([.024, .024, .002, o.vr ? 0x0a1a3a : NEG, 0, .035, .008, 20], 'X', Math.PI / 2).translate(0, 0, 0), caja(.026, .003, .1, o.vr ? PLATA : NEG, 0, .0, 0), caja(.004, .016, .002, 0xe8e8a0, 0, .042, .01));
    case 'crono': return junta(cilR([.033, .033, .013, oro ? ORO : PLATA, 0, .035, 0, 24], 'X', Math.PI / 2), cilR([.028, .028, .002, top ? 0x1a1a22 : BLANCO, 0, .035, .007, 20], 'X', Math.PI / 2), ...[-1, 0, 1].map((s) => cilR([.007, .007, .0025, top ? ORO : GRIS, s * .012, .035 + (s ? -.005 : .012), .0085, 12], 'X', Math.PI / 2)), ...[1, -1].map((s) => cilR([.004, .004, .008, PLATA, .036, .035 + s * .012, 0], 'Z', Math.PI / 2)), caja(.026, .003, .1, o.vr ? CUERO : NEG, 0, .0, 0));
    case 'cuco': return o.vr ? junta(caja(.22, .2, .1, MADERA_O, 0, .2, 0), pinta(new THREE.ConeGeometry(.17, .09, 4).rotateY(Math.PI / 4).scale(1, 1, .6).translate(0, .345, 0), top ? 0x3a2416 : MADERA), disco(.06, .01, BLANCO, 0, .21, .052), caja(.04, .04, .01, NEG, 0, .275, .052), barra(-.03, .1, .02, -.03, 0, .02, .003, ORO, 4), barra(.03, .1, .02, .03, .02, .02, .003, ORO, 4), cil(.014, .006, .04, ORO, -.03, .0, .02), cil(.014, .006, .04, ORO, .03, .02, .02)) : junta(cilR([.16, .16, .03, c, 0, .16, 0, 30], 'X', Math.PI / 2).translate(0, 0, 0), cilR([.14, .14, .005, BLANCO, 0, .16, .016, 30], 'X', Math.PI / 2), caja(.006, .1, .004, NEG, 0, .2, .02), caja(.07, .006, .004, NEG, .03, .16, .02));
    case 'despertador': return junta(cilR([.06, .06, .04, top ? 0x3a8a6a : o.vr ? c : 0xd8d0c0, 0, .07, 0, 24], 'X', Math.PI / 2), cilR([.052, .052, .004, BLANCO, 0, .07, .021, 24], 'X', Math.PI / 2), ...[1, -1].map((s) => esf(.025, o.vr ? PLATA : 0xd8d0c0, s * .04, .13, 0, 1, .7, 1)), ...[1, -1].map((s) => barra(s * .03, .03, 0, s * .045, 0, 0, .005, GRIS, 4)), caja(.004, .035, .003, NEG, 0, .08, .025), caja(.025, .004, .003, NEG, .01, .07, .025));
  }
  return caja(.2, .2, .2, c, 0, .1, 0);
}
/** Modelo 3D del objeto, con manchas si está sucio y grieta si está roto. */
export function modelo(o) {
  const g = new THREE.Group(), m = new THREE.Mesh(geo(o), o.vr === 2 && !o.falso ? MAT_BRILLO : MAT); m.castShadow = true; g.add(m);
  if (o.suc > .1 || o.roto) { const b = new THREE.Box3().setFromObject(m), s = b.getSize(new THREE.Vector3()), mm = new THREE.MeshStandardMaterial({ color: o.roto ? 0x3a3028 : 0x5a4a30, roughness: 1, transparent: true, opacity: .75 });
    for (let i = 0; i < 3 + o.suc * 8; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(Math.max(s.x, s.z) * entre(.06, .14), 6, 4), mm); d.scale.y = .3; d.position.set(b.min.x + Math.random() * s.x, b.min.y + Math.random() * s.y, b.max.z * .9); g.add(d); } }
  return g;
}
