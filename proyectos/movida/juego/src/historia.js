// Modo historia: 6 capítulos y 24 misiones por toda la ciudad. Se juega dentro del mundo abierto: entre misión y misión
// haces lo que quieras, y algunas piden dinero, fama o un coche que tendrás que ganarte por tu cuenta.
// Con amigos en la sala, ven tu misión, pelean contra los mismos enemigos y cobran parte del premio.
import * as THREE from 'three';
import { $, euros, entre, neon, textura } from './base.js';
import { P, aviso, cobrar, entreHoras } from './estado.js';
import { sonido } from './audio.js';
import { MUROS } from './ciudad.js';
import { retrato } from './iconos.js';
import { crearPersona, aspecto } from './gente.js';

const CARAS = { Rafa: '', 'El Turco': '', Vane: '', Nico: '', 'Don Ernesto': '', 'Inspectora Robles': '', Tú: '', 'El Cuervo': '', Cuervo: '' };
// cómo es cada personaje de la historia
const LOOK = { Rafa: { chica: false, peinado: 'rizos', arriba: 'sudadera', ropa: 0x2f8a5a, ropa2: 0xf2f2f2, pant: 0x3a4a6a, pelo: 0x1c1410, piel: 0xc68b62 },
  'El Turco': { chica: false, peinado: 'gorra', arriba: 'sudadera', ropa: 0x1a1a1e, ropa2: 0x2a2a2e, pant: 0x1a1a1e, piel: 0xe0ac86 },
  Vane: { chica: true, peinado: 'coleta', arriba: 'chaqueta', ropa: 0xc0392b, ropa2: 0x1a1a1e, pant: 0x1a1a1e, pelo: 0x8a2a1a, piel: 0xf1c7a4 },
  Nico: { chica: false, peinado: 'gorra', arriba: 'sudadera', ropa: 0x6a8a3a, ropa2: 0x5a5a62, pant: 0x6a5a48, piel: 0xf1c7a4 },
  'Don Ernesto': { chica: false, peinado: 'corto', arriba: 'traje', ropa: 0x1a1a22, ropa2: 0xf2f2f2, pant: 0x1a1a22, pelo: 0xe8e0d8, piel: 0xe0ac86 },
  'Inspectora Robles': { chica: true, peinado: 'mono', arriba: 'chaqueta', ropa: 0x5a5a62, ropa2: 0xf2f2f2, pant: 0x22283a, pelo: 0x3a2416, piel: 0x9a6440 },
  'El Cuervo': { chica: false, peinado: 'rapado', arriba: 'chaqueta', ropa: 0x111114, ropa2: 0x8a0a0a, pant: 0x111114, piel: 0xe0ac86 } };
const CUERVO = { ropa: 0x1a1a1e }, GUARDIA = { ropa: 0x2a2a3a, arriba: 'traje' };
const ALREDEDOR = (x, z, n, r, def) => Array.from({ length: n }, (_, i) => ({ x: x + Math.cos(i / n * 6.28) * r * entre(.7, 1.1), z: z + Math.sin(i / n * 6.28) * r * entre(.7, 1.1), ...(typeof def === 'function' ? def(i) : def) }));
// rutas por el centro de las calles (avenidas z = ±40, calle mayor z = 0, cruces x = -45, 8, 70)
const VUELTA = [[-45, 1.5], [-45, 38.5], [70, 38.5], [70, -38.5], [8, -38.5], [8, 1.5], [-80, 1.5], [-80, -1.5], [-45, -1.5]];
const VUELTA2 = [[90, -38.5], [-45, -38.5], [-45, 38.5], [8, 38.5], [8, -1.5], [70, -1.5], [70, 41.5], [90, 41.5], [90, -38.5]];

export const CAPITULOS = ['Recién llegado', 'La calle', 'Negocio propio', 'Guerra con los Cuervos', 'El casino', 'El gran golpe'];
export const MISIONES = [
  /* ---------- 1. Recién llegado ---------- */
  { id: 'llegada', cap: 0, n: 'Bienvenida', x: 0, z: 299, zona: 'piso', premio: 100,
    pasos: [
      { t: 'hablar', l: [['Rafa', '¡Por fin! Bienvenido a la ciudad. El piso es pequeño, pero es tuyo mientras pagues tu parte.'], ['Tú', '¿Y cómo pago si no tengo un duro?'], ['Rafa', 'Como hacemos todos: compras barato en el rastro, lo arreglas y lo vendes caro por Chollazo.']] },
      { t: 'ir', x: -117, z: 0, txt: 'Ve al rastro (al oeste de la calle mayor)' },
      { t: 'cond', ok: () => P.hechos.comprar, x: -117, z: 0, txt: 'Compra algo barato: acércate a un puesto y regatea' },
      { t: 'cond', ok: () => P.hechos.limpiar, x: 3, z: 297.6, zona: 'piso', txt: 'Límpialo en la mesa de trabajo de tu piso' },
      { t: 'cond', ok: () => P.hechos.vender, txt: 'Anúncialo en Chollazo (Tab) y acepta una oferta' },
      { t: 'hablar', l: [['Rafa', '¿Ves? Así se empieza. Mañana más, y más caro.']] }] },
  { id: 'noche', cap: 0, n: 'Primera noche', x: -57, z: -6.6, premio: 150,
    pasos: [
      { t: 'hablar', l: [['Rafa', 'Esta noche hay fiesta en NOVA. Pero con esas pintas no te deja pasar ni el portero.'], ['Rafa', 'Pásate por la Boutique y ponte algo decente.']] },
      { t: 'cond', ok: () => P.estilo >= 3, x: 22, z: -6.4, txt: 'Cómprate ropa en la Boutique (estilo 3)' },
      { t: 'hora', a: 23, b: 5, txt: 'Espera a las 23:00, cuando abre NOVA (puedes dormir en el piso)' },
      { t: 'cond', ok: () => P.zona === 'disco', x: -22, z: 6.5, txt: 'Entra en NOVA' },
      { t: 'cond', ok: () => P.hechos.bailar, x: 100, z: 301, zona: 'disco', txt: 'Sal a la pista y baila' },
      { t: 'hablar', l: [['Rafa', '¡Así me gusta! Oye... ¿ves al de la gorra en la barra? Es El Turco.'], ['Rafa', 'Busca gente de confianza. Mañana ve a verle a su callejón, al este de la calle mayor.']] }] },
  /* ---------- 2. La calle ---------- */
  { id: 'turco', cap: 1, n: 'Trabajo sucio', x: 93.5, z: -4.6, premio: 300,
    pasos: [
      { t: 'hablar', l: [['El Turco', 'Así que tú eres el amigo de Rafa. Vamos a ver si vales.'], ['El Turco', 'En el polígono, al sur, hay una bolsa detrás de las naves. Tráela al parque del norte. Y rápido.']] },
      { t: 'recoger', x: 36, z: -50, txt: 'Recoge la bolsa en el polígono (sur)' },
      { t: 'llevar', x: -18.5, z: 50, seg: 150, txt: 'Lleva la bolsa al parque (norte)' },
      { t: 'hablar', l: [['El Turco', 'Puntual. Me gusta. Te volveré a llamar.']] }] },
  { id: 'ruedas', cap: 1, n: 'Ruedas', x: 93.5, z: -4.6, premio: 400,
    pasos: [
      { t: 'hablar', l: [['El Turco', 'Necesito un coche sin dueño. Róbalo, tráelo a mi callejón... y que no te siga nadie.'], ['El Turco', 'Pulsa F junto a cualquier coche aparcado.']] },
      { t: 'cond', ok: (H) => H.J.coche && !H.J.coche.propio && !H.J.coche.poli, txt: 'Roba un coche (F junto a uno aparcado)' },
      { t: 'ir', x: 96, z: 1.5, coche: true, limpio: true, r: 4, txt: 'Llévalo al callejón del Turco sin estrellas' },
      { t: 'accion', f: (H) => { const c = H.J.coche; H.bajar(); if (c) H.coches.quitar(c); } },
      { t: 'hablar', l: [['El Turco', 'Limpio. Este se va hoy mismo al desguace.']] }] },
  { id: 'bate', cap: 1, n: 'Un problema', x: -57, z: -6.6, premio: 400,
    pasos: [
      { t: 'hablar', l: [['Rafa', 'Tengo un lío. Unos tipos de los Cuervos me están apretando por una deuda.'], ['Rafa', 'Me esperan en el callejón de detrás del piso. No vayas con las manos vacías: en la armería venden bates.']] },
      { t: 'cond', ok: () => P.armas.bate !== undefined || P.armas.navaja !== undefined, x: 14.1, z: 12, txt: 'Compra un bate en la armería (junto al cruce central)' },
      { t: 'ir', x: -70, z: 19.5, txt: 'Ve al callejón de detrás de la calle mayor' },
      { t: 'pelea', x: -66, z: 20, enem: [{ dx: 3, dz: 0, arma: 'bate', vida: 45, ...CUERVO }, { dx: 5, dz: .8, arma: 'punos', vida: 40, ...CUERVO }, { dx: 6.5, dz: -.6, arma: 'bate', vida: 45, ...CUERVO }], txt: 'Dales una lección a los Cuervos (clic para pegar)' },
      { t: 'hablar', l: [['Rafa', 'Gracias. Pero esto no acaba aquí: los Cuervos trabajan para alguien con mucho dinero.']] }] },
  { id: 'caza', cap: 1, n: 'A la caza', x: 93.5, z: -4.6, premio: 600,
    pasos: [
      { t: 'hablar', l: [['El Turco', '¡Uno de los Cuervos me ha robado la caja! Va en un coche negro dando vueltas por el centro.'], ['El Turco', 'Coge un coche y embístelo hasta que no ande.']] },
      { t: 'cond', ok: (H) => H.J.coche, txt: 'Súbete a un coche' },
      { t: 'perseguir', ruta: VUELTA, color: 0x16161a, vida: 170, vel: 17, txt: 'Destroza el coche del Cuervo (embístelo o dispárale)' },
      { t: 'hablar', l: [['El Turco', 'Ja, mira cómo ha quedado. Tienes madera.']] }] },
  { id: 'calor', cap: 1, n: 'Calor', x: 93.5, z: -4.6, premio: 500,
    pasos: [
      { t: 'hablar', l: [['El Turco', 'Tanto lío ha llamado la atención. La policía va a por ti.'], ['El Turco', 'Escóndete, cambia de calle, pinta el coche en la gasolinera... lo que haga falta.']] },
      { t: 'estrellas', n: 3, txt: 'Pierde a la policía' },
      { t: 'hablar', l: [['El Turco', 'Bien. Quien sabe esfumarse, dura en esta ciudad.']] }] },
  /* ---------- 3. Negocio propio ---------- */
  { id: 'nave', cap: 2, n: 'Tu laboratorio', x: 93.5, z: -4.6, premio: 600,
    pasos: [
      { t: 'hablar', l: [['El Turco', 'Deja de comprarme a mí y empieza a fabricar. La nave 3 del polígono se alquila.'], ['El Turco', 'Cultivas, empaquetas, vendes. Y si me das una parte, nadie te molesta.']] },
      { t: 'cond', ok: () => P.nave, x: 25, z: -54.4, txt: 'Alquila la nave 3 del polígono (3.000 €)' },
      { t: 'cond', ok: () => P.hechos.producir, x: 25, z: -54.4, txt: 'Planta, riega, cosecha y empaqueta tu primera Chispa' }] },
  { id: 'equipo', cap: 2, n: 'Gente de confianza', x: 25, z: -52, premio: 600,
    pasos: [
      { t: 'hablar', l: [['Rafa', 'Tú solo no puedes vender todo eso. Contrata a alguien que lo mueva por la ciudad.']] },
      { t: 'cond', ok: () => P.camellos.some((c) => c.lleva > 0 || c.vendido > 0), x: 29, z: -54.4, txt: 'Contrata a un camello y dale bolsitas' }] },
  { id: 'vane', cap: 2, n: 'Vane', x: 30, z: 45.5, premio: 1000,
    pasos: [
      { t: 'hablar', l: [['Vane', '¿Tú eres el nuevo del que habla todo el mundo? Yo conduzco para quien paga mejor.'], ['Vane', 'Si quieres que conduzca para ti, gáname una carrera. Coge un coche.']] },
      { t: 'cond', ok: (H) => H.J.coche, txt: 'Súbete a un coche' },
      { t: 'carrera', puntos: [[30, 40], [70, 40], [70, -40], [-45, -40], [-45, 40], [8, 40], [8, 0], [-90, 0]], seg: 110, txt: 'Carrera: pasa por todos los arcos' },
      { t: 'hablar', l: [['Vane', 'Vale, vale... conduces como un loco. Cuenta conmigo.']] }] },
  { id: 'furgo', cap: 2, n: 'La furgoneta', x: 30, z: 45.5, premio: 1500,
    pasos: [
      { t: 'hablar', l: [['Vane', 'Los Cuervos mueven algo en un coche gris todas las noches. Síguelo de lejos, que no te vea.'], ['El Turco', 'Y toma esto. Si hay tiros, no vayas con un bate.']] },
      { t: 'accion', f: (H) => { if (P.armas.pistola === undefined) H.armas.dar('pistola', 36); aviso('El Turco te da una <b>pistola</b>. Clic para disparar, R para recargar.', 4, 'bien'); } },
      { t: 'cond', ok: (H) => H.J.coche, txt: 'Súbete a un coche' },
      { t: 'seguir', ruta: [[-45, -1.5], [-45, -38.5], [50, -38.5], [50, -46]], color: 0x8a8a94, vel: 11, min: 7, max: 55, txt: 'Sigue al coche gris sin acercarte demasiado' },
      { t: 'pelea', x: 50, z: -54, enem: [{ dx: -4, dz: 0, arma: 'pistola', vida: 50, ...CUERVO }, { dx: 4, dz: -1, arma: 'pistola', vida: 50, ...CUERVO }, { dx: 0, dz: -3, arma: 'bate', vida: 50, ...CUERVO }, { dx: 7, dz: 2, arma: 'pistola', vida: 50, ...CUERVO }], txt: 'Acaba con los Cuervos del polígono' },
      { t: 'hablar', l: [['Vane', 'Joder... Esto se está poniendo serio.']] }] },
  /* ---------- 4. Guerra con los Cuervos ---------- */
  { id: 'armado', cap: 3, n: 'Armado', x: 93.5, z: -4.6, premio: 800,
    pasos: [
      { t: 'hablar', l: [['El Turco', 'Se viene guerra. Los Cuervos no perdonan. Pásate por El Calibre.']] },
      { t: 'cond', ok: () => P.armas.subfusil !== undefined || P.armas.escopeta !== undefined || P.armas.rifle !== undefined, x: 14.1, z: 12, txt: 'Compra un subfusil o una escopeta en la armería' },
      { t: 'cond', ok: () => P.chaleco > 0, x: 14.1, z: 12, txt: 'Ponte un chaleco antibalas' }] },
  { id: 'defensa', cap: 3, n: 'Defender la nave', x: 25, z: -50, premio: 2000,
    pasos: [
      { t: 'hablar', l: [['Rafa', '¡Vienen a por la nave! ¡Están por todas partes!']] },
      { t: 'pelea', x: 25, z: -44, enem: ALREDEDOR(25, -42, 4, 9, { arma: 'pistola', vida: 55, ...CUERVO }), txt: 'Defiende la nave' },
      { t: 'hablar', l: [['Rafa', '¡Ojo, llega otro coche!']] },
      { t: 'pelea', x: 25, z: -44, enem: ALREDEDOR(25, -38, 5, 11, (i) => ({ arma: i % 2 ? 'subfusil' : 'pistola', vida: 60, ...CUERVO })), txt: 'Aguanta la segunda oleada' }] },
  { id: 'chivato', cap: 3, n: 'El chivato', x: -110, z: 2, premio: 800,
    pasos: [
      { t: 'hablar', l: [['Rafa', 'Alguien les dice dónde estamos. Es Nico, el del puesto de radios. ¡Mira, ahí va!']] },
      { t: 'atrapar', ruta: [[-108, 4], [-96, 5.5], [-60, 6], [-45, 6], [-41, 20], [0, 20], [4, 30], [12, 40], [40, 44]], vel: 5.6, txt: 'Atrapa a Nico (corre con Mayús)' },
      { t: 'hablar', l: [['Nico', '¡Vale, vale! ¡No me pegues!'], ['Nico', 'Los Cuervos guardan el dinero en la nave grande del polígono... y trabajan para Don Ernesto, el dueño del casino.']] }] },
  { id: 'almacen', cap: 3, n: 'Golpe al almacén', x: 25, z: -50, premio: 4000,
    pasos: [
      { t: 'hablar', l: [['Rafa', 'Si les quitamos el dinero, se les acaba la guerra. Vamos a la nave grande.']] },
      { t: 'pelea', x: 50, z: -54, enem: ALREDEDOR(50, -54, 6, 6, (i) => ({ arma: ['pistola', 'escopeta', 'subfusil'][i % 3], vida: 65, ...CUERVO })), txt: 'Limpia el almacén de los Cuervos' },
      { t: 'recoger', x: 50, z: -58.5, txt: 'Coge la bolsa con el dinero', dinero: 1 },
      { t: 'estrellas', n: 2, txt: 'Lárgate y pierde a la policía' }] },
  { id: 'cuervo', cap: 3, n: 'El Cuervo', x: 25, z: -50, premio: 5000,
    pasos: [
      { t: 'hablar', l: [['El Turco', 'El Cuervo quiere verte. Esta noche, en el parque. Va a ser una trampa... así que ve preparado.']] },
      { t: 'hora', a: 22, b: 5, txt: 'Espera a la noche (22:00)' },
      { t: 'ir', x: -18.5, z: 50, txt: 'Ve al parque' },
      { t: 'hablar', l: [['El Cuervo', 'Así que tú eres el que me está jodiendo el negocio. Se acabó.']] },
      { t: 'pelea', x: -18.5, z: 64, enem: [{ dx: 0, dz: 6, arma: 'rifle', vida: 420, jefe: 1, nombre: 'El Cuervo', ...CUERVO }, ...ALREDEDOR(0, 0, 4, 8, { arma: 'pistola', vida: 55, ...CUERVO }).map((e) => ({ ...e, dx: e.x, dz: e.z }))], txt: 'Acaba con El Cuervo' },
      { t: 'hablar', l: [['Rafa', 'Se acabaron los Cuervos. Ahora el que manda en la calle eres tú.']] }] },
  /* ---------- 5. El casino ---------- */
  { id: 'fama', cap: 4, n: 'Nombre en la noche', x: -57, z: -6.6, premio: 600,
    pasos: [
      { t: 'hablar', l: [['Rafa', 'Don Ernesto solo recibe a gente conocida. Hazte un nombre en NOVA.']] },
      { t: 'cond', ok: () => P.fama >= 150, x: -22, z: 6.5, txt: 'Hazte Popular (150 de fama): baila, invita, sal' },
      { t: 'cond', ok: () => P.estilo >= 12, x: 22, z: -6.4, txt: 'Consigue estilo 12 en la Boutique' }] },
  { id: 'ernesto', cap: 4, n: 'Don Ernesto', x: -57, z: -6.6, premio: 0,
    pasos: [
      { t: 'hora', a: 23, b: 5, txt: 'Espera a que abra NOVA (23:00)' },
      { t: 'cond', ok: () => P.hechos.vip && P.zona === 'disco' && P.vipHoy === P.dia, x: 95, z: 296.2, zona: 'disco', txt: 'Entra en la zona VIP de NOVA' },
      { t: 'hablar', l: [['Don Ernesto', 'Siéntate. Has roto muchos juguetes que eran míos.'], ['Don Ernesto', 'Te propongo algo: trabajas para mí, o no vuelves a trabajar en esta ciudad.'], ['Tú', 'Me lo pensaré.'], ['Don Ernesto', 'No tardes. La paciencia no es lo mío.']] }] },
  { id: 'robles', cap: 4, n: 'La inspectora', x: -57, z: -6.6, premio: 1500,
    pasos: [
      { t: 'hablar', l: [['Inspectora Robles', 'Quieto. Sé a qué te dedicas. La nave, los Cuervos, todo.'], ['Inspectora Robles', 'Pero a quien quiero es a Ernesto. Ayúdame a tumbarle... y yo miraré hacia otro lado.'], ['Inspectora Robles', 'Eso sí: mis compañeros no saben nada de este trato. Corre.']] },
      { t: 'estrellas', n: 4, txt: 'Escapa de la policía' }] },
  { id: 'planos', cap: 4, n: 'Los planos', x: 30, z: 45.5, premio: 3000,
    pasos: [
      { t: 'hablar', l: [['Vane', 'Un vigilante del casino vende los planos de la cámara. Ha quedado en la gasolinera esta noche.']] },
      { t: 'hora', a: 22, b: 5, txt: 'Espera a la noche (22:00)' },
      { t: 'ir', x: -18.5, z: -48, txt: 'Ve a la gasolinera (sur)' },
      { t: 'hablar', l: [['Vane', '¡Es una emboscada! ¡Son los guardias de Ernesto!']] },
      { t: 'pelea', x: -18.5, z: -60, enem: ALREDEDOR(0, 0, 5, 7, (i) => ({ arma: i % 2 ? 'subfusil' : 'pistola', vida: 70, ...GUARDIA })).map((e) => ({ ...e, dx: e.x, dz: e.z })), txt: 'Sobrevive a la emboscada' },
      { t: 'recoger', x: -15, z: -62, txt: 'Coge los planos' },
      { t: 'llevar', x: 25, z: -50, seg: 120, txt: 'Lleva los planos a la nave' }] },
  { id: 'huida', cap: 4, n: 'Coche de huida', x: 30, z: 45.5, premio: 1000,
    pasos: [
      { t: 'hablar', l: [['Vane', 'Para el golpe necesito algo rápido de verdad. Cómprate un Torino GT o un Vértigo en Autos La Movida.']] },
      { t: 'cond', ok: () => P.garaje.some((g) => g.tipo === 1 || g.tipo === 3), x: 30, z: 45.5, txt: 'Cómprate un deportivo (Torino GT o Vértigo V12)' }] },
  /* ---------- 6. El gran golpe ---------- */
  { id: 'golpe', cap: 5, n: 'El gran golpe', x: 25, z: -50, premio: 25000,
    pasos: [
      { t: 'hablar', l: [['Rafa', 'Ya está. Esta noche vaciamos la caja de Ernesto.'], ['Vane', 'Yo espero fuera con el motor en marcha. Tú entra, coge el dinero y sal sin mirar atrás.'], ['El Turco', 'Y si hay que disparar... dispara primero.']] },
      { t: 'cond', ok: () => P.zona === 'casino', x: 42, z: 6.5, txt: 'Entra en el Gran Casino' },
      { t: 'mantener', x: 208, z: 289.4, zona: 'casino', seg: 12, txt: 'Vacía la caja del casino (quédate junto a ella)' },
      { t: 'pelea', x: 200, z: 300, zona: 'casino', enem: [[194, 296], [206, 296], [200, 305], [192, 304], [208, 304], [200, 292]].map(([x, z], i) => ({ x, z, arma: i % 3 === 2 ? 'escopeta' : 'pistola', vida: 70, ...GUARDIA })), txt: '¡Los guardias! Sal vivo de ahí' },
      { t: 'cond', ok: () => P.zona === 'calle', x: 200, z: 311.5, zona: 'casino', txt: 'Sal a la calle' },
      { t: 'estrellas', n: 5, txt: 'Escapa de toda la policía' },
      { t: 'ir', x: 25, z: -50, txt: 'Vuelve a la nave' },
      { t: 'hablar', l: [['Vane', '¡Lo tenemos! ¡Lo tenemos!'], ['Rafa', 'Esto es más dinero del que he visto en mi vida.']] }] },
  { id: 'traicion', cap: 5, n: 'Traición', x: 93.5, z: -4.6, premio: 3000,
    pasos: [
      { t: 'hablar', l: [['El Turco', 'Ernesto sabe que fuiste tú. Sus hombres van hacia tu portal.'], ['El Turco', 'No le dejes ganar.']] },
      { t: 'ir', x: -55, z: -2, txt: 'Corre a tu portal' },
      { t: 'pelea', x: -60, z: 0, enem: ALREDEDOR(0, 0, 5, 9, { arma: 'subfusil', vida: 70, ...GUARDIA }).map((e) => ({ ...e, dx: e.x, dz: e.z })), txt: 'Defiende tu calle' },
      { t: 'pelea', x: -60, z: 0, enem: ALREDEDOR(0, 0, 6, 12, (i) => ({ arma: i % 2 ? 'rifle' : 'escopeta', vida: 80, ...GUARDIA })).map((e) => ({ ...e, dx: e.x, dz: e.z })), txt: 'Aguanta: llegan más' }] },
  { id: 'final', cap: 5, n: 'La última carrera', x: -57, z: -6.6, premio: 50000,
    pasos: [
      { t: 'hablar', l: [['Inspectora Robles', 'Ernesto se escapa en su coche. Si sale de la ciudad, no le vemos más.'], ['Inspectora Robles', 'Párale. Como sea.']] },
      { t: 'cond', ok: (H) => H.J.coche, txt: 'Súbete a un coche (mejor uno rápido)' },
      { t: 'perseguir', ruta: VUELTA2, color: 0xf2f2f2, tipo: 3, vida: 320, vel: 23, nombre: 'Don Ernesto', txt: 'Destroza el coche de Don Ernesto' },
      { t: 'hablar', l: [['Don Ernesto', 'Tú... no sabes con quién... te has metido.'], ['Inspectora Robles', 'Se acabó, Ernesto. Esposas.'], ['Inspectora Robles', 'Y tú... desaparece de mi vista antes de que me arrepienta.'], ['Rafa', 'La ciudad es nuestra. ¿Y ahora qué?'], ['Tú', 'Ahora... a salir de fiesta.']] }] },
];

export function crearHistoria(H) {
  const { escena, J } = H;
  P.historia = P.historia || { hechas: {} };
  let M = null; // misión en curso: { m, k, d (datos del paso) }
  const marca = (() => { const t = textura(64, 256, (g) => { const r = g.createLinearGradient(0, 0, 0, 256); r.addColorStop(0, 'rgba(255,210,58,0)'); r.addColorStop(1, 'rgba(255,210,58,.85)'); g.fillStyle = r; g.fillRect(0, 0, 64, 256); });
    const m = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 5, 24, 1, true), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); m.position.y = 2.5; escena.add(m); m.visible = false; return m; })();
  const arco = new THREE.Mesh(new THREE.TorusGeometry(4.2, .35, 8, 32), neon(0xffd23a, 2)); escena.add(arco); arco.visible = false;
  const bolsa = new THREE.Mesh(new THREE.BoxGeometry(.6, .4, .4), neon(0xffb03a, 1.2)); escena.add(bolsa); bolsa.visible = false;
  const siguiente = () => MISIONES.find((m) => !P.historia.hechas[m.id]);
  const paso = () => M && M.m.pasos[M.k];

  /* ---------- diálogos ---------- */
  const dlg = $('dialogo'); let cola = [], lineaT = 0, alAcabar = null;
  let actores = [], plano = null, cine = null, cineCam = null;
  const jx = () => (J.coche ? J.coche.x : J.x), jz = () => (J.coche ? J.coche.z : J.z);
  const libreEn = (x, z) => !MUROS.some(([x0, x1, z0, z1]) => x > x0 - .4 && x < x1 + .4 && z > z0 - .4 && z < z1 + .4);
  function ponActores(l) { quitaActores(); const quien = [...new Set(l.map((x) => x[0]).filter((q) => q !== 'Tú'))]; const n = quien.length; if (!n) return;
    let yaw = J.coche ? J.coche.r + Math.PI : J.yaw; for (let k = 0; k < 8; k++) { const fx = -Math.sin(yaw), fz = -Math.cos(yaw); if (libreEn(jx() + fx * (J.coche ? 3 : 1.8), jz() + fz * (J.coche ? 3 : 1.8))) break; yaw += Math.PI / 4; }
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw), d = J.coche ? 3 : 1.8;
    actores = quien.map((q, i) => { const p = crearPersona({ ...aspecto(LOOK[q]?.chica ? .1 : .9), ...(LOOK[q] || {}) }); const o = (i - (n - 1) / 2) * 1.1, x = jx() + fx * d + rx * o, z = jz() + fz * d + rz * o; p.g.position.set(x, P.zona === 'calle' && Math.abs(z) > 4 && Math.abs(z) < 7.6 ? .15 : 0, z); p.g.rotation.y = Math.atan2(jx() - x, jz() - z); escena.add(p.g); return { q, p, x, z }; });
    if (!J.coche) J.cuerpo = Math.atan2(actores[0].x - J.x, actores[0].z - J.z); }
  function quitaActores() { for (const a of actores) escena.remove(a.p.g); actores = []; }
  /** Elige un plano de cine para quien habla. */
  function planoPara(q, n) { const yo = new THREE.Vector3(jx(), (J.coche ? 1.1 : J.y + 1.58), jz()); const a = actores.find((x) => x.q === q) || actores[0];
    if (!a) { const yaw = J.yaw; plano = { pos: yo.clone().add(new THREE.Vector3(-Math.sin(yaw) * 1.6 + Math.cos(yaw) * .5, .1, -Math.cos(yaw) * 1.6)), mira: yo.clone(), deriva: new THREE.Vector3(Math.cos(yaw) * .08, 0, -Math.sin(yaw) * .08), corte: true }; return; }
    const ap = new THREE.Vector3(a.x, (a.p.g.position.y) + 1.55, a.z), dir = ap.clone().sub(yo).setY(0).normalize(), lado = new THREE.Vector3(-dir.z, 0, dir.x);
    if (n % 3 === 2) { const mid = yo.clone().add(ap).multiplyScalar(.5); plano = { pos: mid.clone().addScaledVector(lado, 3.4).setY(1.9), mira: mid.setY(1.3), deriva: dir.clone().multiplyScalar(.12), corte: true }; }
    else if (q === 'Tú') plano = { pos: ap.clone().addScaledVector(dir, 1.4).addScaledVector(lado, -1.05).setY(ap.y + .3), mira: yo.clone(), deriva: lado.clone().multiplyScalar(-.06), corte: true };
    else plano = { pos: yo.clone().addScaledVector(dir, -1.4).addScaledVector(lado, 1.05).setY(yo.y + .3), mira: ap.clone(), deriva: lado.clone().multiplyScalar(.06), corte: true };
    plano.t = 0; }
  let nLinea = 0;
  function hablar(l, fin) { cola = l.slice(); alAcabar = fin; document.body.classList.add('cine'); ponActores(l); nLinea = 0; otra(); }
  function otra() { const x = cola.shift(); if (!x) { dlg.classList.remove('ver'); if (!cine) document.body.classList.remove('cine'); quitaActores(); plano = null; const f = alAcabar; alAcabar = null; f?.(); return; } const [q, txt] = x; planoPara(q, nLinea++); hablaQ = q; const nom = q === 'Tú' ? P.nombre || 'Tú' : q; dlg.innerHTML = `<span class="cara">${retrato(nom, LOOK[q] ? '#' + LOOK[q].ropa.toString(16).padStart(6, '0') : '#ff4a8a')}</span><div><b>${nom}</b><p>${txt}</p></div><small>E / clic para seguir</small>`; dlg.classList.add('ver'); lineaT = 1.4 + txt.length * .045; sonido('tic'); }
  let hablaQ = null;
  const saltar = () => { if (dlg.classList.contains('ver') && lineaT < 1.4 + 99) otra(); };
  addEventListener('keydown', (e) => { if ((e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter') && dlg.classList.contains('ver')) { e.stopImmediatePropagation(); saltar(); } }, true);
  addEventListener('mousedown', (e) => { if (dlg.classList.contains('ver')) { e.stopImmediatePropagation(); saltar(); } }, true);

  function rotulo(a, b, cls = '') { const r = $('rotulo'); r.className = cls; r.innerHTML = `<small>${a}</small><b>${b}</b>`; void r.offsetWidth; r.classList.add('ver'); clearTimeout(rotulo.t); rotulo.t = setTimeout(() => r.classList.remove('ver'), 3800); }

  /* ---------- empezar, avanzar, fallar ---------- */
  function empezar(m, remoto) { if (M) return; M = { m, k: -1, d: {} }; P.historia.enCurso = m.id; rotulo(`Capítulo ${m.cap + 1} · ${CAPITULOS[m.cap]}`, m.n); sonido('meta'); if (!remoto) H.red?.mision({ ev: 'empieza', m: m.id }); cine = { tipo: 'grua', t: 0, dur: 3, fin: () => sigue() }; document.body.classList.add('cine'); }
  /** Sigue al paso siguiente, o salta al que ya ha llegado un amigo mientras veías la escena. */
  function sigue() { if (!M) return; if (M.pend !== undefined && M.pend > M.k + 1) irA(M.pend); else avanzar(); }
  function irA(k) { if (!M) return; delete M.pend; dlg.classList.remove('ver'); cola = []; alAcabar = null; quitaActores(); plano = null; if (!cine) document.body.classList.remove('cine'); M.k = k - 1; avanzar(true); }
  function avanzar(remoto) {
    limpiar(); if (!M) return; delete M.pend; M.k++; M.d = {}; const s = paso();
    if (!s) return completar(remoto);
    if (!remoto) H.red?.mision({ ev: 'paso', m: M.m.id, k: M.k });
    if (s.t === 'hablar') { hablar(s.l, () => sigue()); return; }
    if (s.t === 'accion') { s.f(H); avanzar(); return; }
    if (s.t === 'pelea') M.d.pend = true;
    if (s.t === 'recoger') { bolsa.position.set(s.x, .5, s.z); bolsa.visible = true; }
    if (s.t === 'llevar') M.d.lim = s.seg;
    if (s.t === 'perseguir' || s.t === 'seguir') { const [x, z] = s.ruta[0], [x2, z2] = s.ruta[1]; const c = H.coches.nuevo(x, z, Math.atan2(x2 - x, z2 - z), s.color, false, s.tipo || 0); c.max = s.vel; c.objetivo = true; c.ocupado = true; M.d.coche = c; M.d.i = 1; M.d.lejos = 0; M.d.cerca = 0; M.d.golpeT = 0; if (s.nombre) { const et = document.createElement('div'); et.className = 'barraJefe'; et.innerHTML = `<b>${s.nombre}</b><i></i>`; document.body.append(et); M.d.barra = et; } }
    if (s.t === 'carrera') { M.d.i = 0; M.d.lim = s.seg; }
    if (s.t === 'estrellas') { if (P.estrellas < s.n) H.crimen.subir(s.n - P.estrellas, 'Te busca la policía'); }
    if (s.t === 'mantener') M.d.t = 0;
    if (s.t === 'atrapar') { const p = H.persona({ arriba: 'sudadera', ropa: 0x6a8a3a, peinado: 'gorra' }); const [x, z] = s.ruta[0]; p.g.position.set(x, .15, z); escena.add(p.g); M.d.p = p; M.d.x = x; M.d.z = z; M.d.i = 1; M.d.f = 0; }
  }
  function limpiar() { marca.visible = false; arco.visible = false; bolsa.visible = false; if (!M) return; const d = M.d; if (d.coche && !d.coche.quemado) { H.coches.quitar(d.coche); } else if (d.coche) d.coche.ocupado = false; d.barra?.remove(); if (d.p) escena.remove(d.p.g); }
  function completar(remoto) { const m = M.m; P.historia.hechas[m.id] = 1; delete P.historia.enCurso; M = null; if (m.premio) cobrar(m.premio, 'Misión'); rotulo('MISIÓN SUPERADA', m.n + (m.premio ? ` · +${euros(m.premio)}` : ''), 'bien'); sonido('premio'); cine = { tipo: 'orbita', t: 0, dur: 3.2 }; document.body.classList.add('cine'); if (!remoto) H.red?.mision({ ev: 'fin', m: m.id, premio: m.premio });
    H.red?.hito?.(`ha superado la misión «${m.n}»`);
    if (!siguiente()) setTimeout(() => creditos(), 2500); else { const n = siguiente(); setTimeout(() => aviso(`Siguiente misión: <b>${n.n}</b>${n.cap !== m.cap ? ` · empieza el capítulo ${n.cap + 1}` : ''}. Sigue el rombo.`, 4), 4200); } }
  function fallar(motivo, remoto) { if (!M) return; const m = M.m; limpiar(); H.armas.quitarEnemigos(); M = null; delete P.historia.enCurso; document.body.classList.remove('cine'); dlg.classList.remove('ver'); rotulo('MISIÓN FALLIDA', motivo, 'mal'); sonido('mal'); if (!remoto) H.red?.mision({ ev: 'falla', m: m.id, txt: motivo }); }
  function creditos() { const r = $('rotulo'); r.className = 'fin'; r.innerHTML = `<small>FIN DEL MODO HISTORIA</small><b>LA MOVIDA</b><p>La ciudad es tuya. Sigue jugando: negocio, fiesta, casino, coches y tus amigos.</p>`; void r.offsetWidth; r.classList.add('ver'); sonido('gordo'); setTimeout(() => r.classList.remove('ver'), 9000); P.historia.fin = 1; }

  /* ---------- conducir coches de misión por una ruta ---------- */
  function conducir(c, ruta, d, dt, bucle) { if (d.i >= ruta.length) { if (!bucle) return true; d.i = 1; } const [tx, tz] = ruta[d.i], dx = tx - c.x, dz = tz - c.z, dist = Math.hypot(dx, dz); if (dist < 5) { d.i++; return false; }
    let dif = Math.atan2(dx, dz) - c.r; dif = ((dif + Math.PI * 3) % (Math.PI * 2)) - Math.PI; const atras = d.atras > 0; if (atras) d.atras -= dt;
    const g = H.coches.mover(c, dt, atras ? -1 : Math.abs(dif) > .9 ? .35 : 1, atras ? -Math.sign(dif) : Math.max(-1, Math.min(1, dif * 2.2)), Math.abs(dif) > 1.2 && Math.abs(c.v) > 8);
    if (g > 3 || (Math.abs(c.v) < .4 && !atras && (d.quieto = (d.quieto || 0) + dt) > 1.2)) { d.atras = .8; d.quieto = 0; } return false; }

  /* ---------- cada cuadro ---------- */
  function actualizar(dt, t) {
    cineCam = null;
    if (cine) { cine.t += dt; const k = Math.min(1, cine.t / cine.dur), e = k * k * (3 - 2 * k), yaw = J.coche ? J.coche.r + Math.PI : J.yaw, bx = Math.sin(yaw), bz = Math.cos(yaw), yo = new THREE.Vector3(jx(), J.y + 1.2, jz());
      if (cine.tipo === 'grua') cineCam = { pos: yo.clone().add(new THREE.Vector3(bx * (12 - 9 * e) + Math.cos(yaw) * 4 * (1 - e), 16 - 13.5 * e, bz * (12 - 9 * e) - Math.sin(yaw) * 4 * (1 - e))), mira: yo.clone().setY(1.2 + .3 * e), corte: cine.t < dt * 1.5 };
      else { const a = yaw + e * Math.PI * 1.2; cineCam = { pos: yo.clone().add(new THREE.Vector3(Math.sin(a) * 4.5, 1.2 + e * 1.5, Math.cos(a) * 4.5)), mira: yo.clone(), corte: cine.t < dt * 1.5 }; }
      if (cine.t >= cine.dur) { const f = cine.fin; cine = null; if (!dlg.classList.contains('ver')) document.body.classList.remove('cine'); f?.(); } }
    else if (plano && dlg.classList.contains('ver')) { plano.t += dt; cineCam = { pos: plano.pos.clone().addScaledVector(plano.deriva, plano.t), mira: plano.mira, corte: plano.corte }; plano.corte = false; }
    for (const a of actores) { a.p.animar(0, 0, 0, t); if (a.q === hablaQ) { a.p.bD.hombro.rotation.x = -.5 + Math.sin(t * 5) * .25; a.p.bD.codo.rotation.x = -.9; a.p.cabeza.rotation.x = Math.sin(t * 7) * .05; } }
    if (dlg.classList.contains('ver')) { lineaT -= dt; if (lineaT <= 0) otra(); }
    marca.rotation.y += dt; arco.rotation.y += dt * .5; bolsa.rotation.y += dt * 2;
    const sig = siguiente();
    if (!M) { // marcador de la siguiente misión
      const ok = sig && (sig.zona || 'calle') === P.zona; marca.visible = !!ok; if (ok) { marca.position.set(sig.x, 2.5, sig.z); marca.material.color.setHex(0xffffff); }
      return; }
    const s = paso(); if (!s || dlg.classList.contains('ver')) return; const d = M.d, enZona = (s.zona || 'calle') === P.zona, dist = s.x !== undefined ? Math.hypot(s.x - J.x, s.z - J.z) : 0;
    marca.visible = s.x !== undefined && enZona && !['pelea', 'perseguir', 'seguir', 'atrapar', 'carrera'].includes(s.t); if (marca.visible) marca.position.set(s.x, 2.5, s.z);
    if (s.t === 'ir') { if (enZona && dist < (s.r || 3) && (!s.coche || J.coche)) { if (s.limpio && P.estrellas) { if (!d.avisado) { aviso('¡Te sigue la policía! Pierde las estrellas antes.', 2.5, 'mal'); d.avisado = 1; } } else avanzar(); } }
    if (s.t === 'cond' && s.ok(H)) avanzar();
    if (s.t === 'hora' && entreHoras(s.a, s.b)) avanzar();
    if (s.t === 'recoger' && enZona && dist < 1.8 && !J.coche) { sonido('dinero'); if (s.dinero) cobrar(entre(800, 1500), 'Bolsa'); avanzar(); }
    if (s.t === 'llevar') { d.lim -= dt; if (enZona && dist < 3.5) avanzar(); else if (d.lim <= 0) fallar('Has tardado demasiado'); }
    if (s.t === 'pelea') { if (d.pend && (s.zona || 'calle') === P.zona && Math.hypot(s.x - J.x, s.z - J.z) < 70) { d.pend = false; d.enem = s.enem.map((e, i) => { const q = H.armas.enemigo({ ...e, x: e.x ?? s.x + e.dx, z: e.z ?? s.z + e.dz }); q.zona = s.zona; q.k = i; q.mision = true; if (e.arriba) q.p.A.arriba = e.arriba; return q; }); H.red?.mision({ ev: 'pelea', m: M.m.id, k: M.k, x: s.x, z: s.z }); }
      if (d.enem && d.enem.every((e) => e.vida <= 0)) avanzar(); }
    if (s.t === 'perseguir') { const c = d.coche; conducir(c, s.ruta, d, dt, true); const dc = Math.hypot(c.x - J.x, c.z - J.z); d.golpeT -= dt;
      if (J.coche && dc < 3.6 && d.golpeT <= 0 && Math.abs(J.coche.v - c.v) + Math.abs(J.coche.v) * .5 > 7) { const gd = 22 + Math.abs(J.coche.v); c.dano = (c.dano || 0) + gd; H.red?.mision({ ev: 'dano', m: M.m.id, k: M.k, v: gd }); d.golpeT = .5; sonido('golpe'); c.v *= .6; }
      if (d.barra) { const v = new THREE.Vector3(c.x, 2.4, c.z).project(H.cam); const ver = v.z < 1 && dc < 80; d.barra.style.display = ver ? '' : 'none'; if (ver) { d.barra.style.transform = `translate(${(v.x * .5 + .5) * innerWidth - 60}px,${(-v.y * .5 + .5) * innerHeight}px)`; d.barra.lastChild.style.width = Math.max(0, 100 - (c.dano || 0) / s.vida * 100) + '%'; } }
      if ((c.dano || 0) >= s.vida) { if (!c.quemado) H.armas.quemar(c); avanzar(); return; }
      d.lejos = dc > 120 ? d.lejos + dt : 0; if (d.lejos > 6) fallar('Se te ha escapado'); }
    if (s.t === 'seguir') { const c = d.coche, llega = conducir(c, s.ruta, d, dt, false), dc = Math.hypot(c.x - J.x, c.z - J.z); if (llega) { c.v *= .8; avanzar(); return; }
      d.lejos = dc > s.max ? d.lejos + dt : 0; d.cerca = dc < s.min ? d.cerca + dt : Math.max(0, d.cerca - dt); if (d.lejos > 7) fallar('Lo has perdido'); if (d.cerca > 2.5) fallar('Te ha visto'); }
    if (s.t === 'carrera') { d.lim -= dt; const [x, z] = s.puntos[d.i]; arco.visible = P.zona === 'calle'; arco.position.set(x, 3.2, z); const [nx, nz] = s.puntos[d.i + 1] || s.puntos[d.i]; arco.rotation.y = Math.atan2(nx - x, nz - z) + Math.PI / 2;
      if (Math.hypot(x - J.x, z - J.z) < 5.5) { d.i++; sonido('tic'); if (d.i >= s.puntos.length) { avanzar(); return; } } if (d.lim <= 0) fallar('Se acabó el tiempo'); }
    if (s.t === 'estrellas' && P.estrellas === 0) avanzar();
    if (s.t === 'mantener') { if (enZona && dist < 2.6) { d.t += dt; if (Math.random() < dt * 2) sonido('tic'); if (d.t >= s.seg) avanzar(); } }
    if (s.t === 'atrapar') { const p = d.p, [tx, tz] = s.ruta[Math.min(d.i, s.ruta.length - 1)], dx = tx - d.x, dz = tz - d.z, dd = Math.hypot(dx, dz), dj = Math.hypot(d.x - J.x, d.z - J.z);
      const vel = dj < 4 ? s.vel * 1.08 : dj > 25 ? s.vel * .6 : s.vel; if (dd < 1) d.i++; else { d.x += dx / dd * vel * dt; d.z += dz / dd * vel * dt; }
      d.f += dt * 9; p.g.position.set(d.x, .1, d.z); p.g.rotation.y = Math.atan2(dx, dz); p.animar(d.f, 1, 0, t);
      if (dj < 1.6) { avanzar(); return; } if (d.i >= s.ruta.length || dj > 80) fallar('Se ha escapado'); }
  }

  return { MISIONES, actualizar, fallar, hablar,
    get activa() { return M; },
    bloquea: () => dlg.classList.contains('ver') || !!cine,
    camara: () => cineCam,
    /** Texto del objetivo para la caja de abajo. */
    texto() { if (M) { const s = paso(); if (!s || s.t === 'hablar') return M.m.n; let x = s.txt || ''; if (s.t === 'llevar' || s.t === 'carrera') x += ` · ${Math.max(0, Math.ceil(M.d.lim))} s`; if (s.t === 'carrera') x += ` · arco ${M.d.i + 1}/${s.puntos.length}`; if (s.t === 'mantener') x += ` · ${Math.round(M.d.t / s.seg * 100)}%`; if (s.t === 'pelea' && M.d.enem) x += ` · quedan ${M.d.enem.filter((e) => e.vida > 0).length}`; return x; }
      const n = siguiente(); return n ? `Historia · ${n.n}: ve al marcador amarillo` : null; },
    titulo() { if (M) return `Capítulo ${M.m.cap + 1} · ${M.m.n}`; const n = siguiente(); return n ? `Capítulo ${n.cap + 1} · ${CAPITULOS[n.cap]}` : null; },
    destino() { if (M) { const s = paso(); if (!s) return null; const z = s.zona || 'calle'; if (s.t === 'perseguir' || s.t === 'seguir') return { x: M.d.coche.x, z: M.d.coche.z, zona: 'calle' }; if (s.t === 'atrapar') return { x: M.d.x, z: M.d.z, zona: 'calle' }; if (s.t === 'carrera') { const [x, zz] = s.puntos[M.d.i]; return { x, z: zz, zona: 'calle' }; } if (s.t === 'pelea' && M.d.enem) { const e = M.d.enem.find((q) => q.vida > 0); return e ? { x: e.x, z: e.z, zona: z } : null; } return s.x !== undefined ? { x: s.x, z: s.z, zona: z } : null; }
      const n = siguiente(); return n ? { x: n.x, z: n.z, zona: n.zona || 'calle' } : null; },
    /** Punto para empezar la siguiente misión (tecla E). */
    sitios() { if (M) return []; const n = siguiente(); if (!n) return []; return [{ zona: n.zona || 'calle', x: n.x, z: n.z, r: 2.6, txt: () => `Misión: ${n.n}`, sub: () => `Capítulo ${n.cap + 1} · ${CAPITULOS[n.cap]}`, usar: () => empezar(n) }]; },
    empezar, siguiente,
    /** Mensajes de misión de los amigos. */
    deAmigo(id, nombre, d, a) {
      const m = MISIONES.find((q) => q.id === d.m); if (!m) return; const cerca = a && Math.hypot(a.x - J.x, a.z - J.z) < 80;
      const misma = M && M.m.id === d.m;
      if (d.ev === 'empieza') { if (!M) { empezar(m, true); aviso(`<b>${nombre}</b> ha empezado «${m.n}». Vais juntos.`, 4, 'fiesta'); } else aviso(`<b>${nombre}</b> empieza «${m.n}»`, 3, 'fiesta'); return; }
      if (d.ev === 'paso' && misma) { if (d.k > M.k) { if (dlg.classList.contains('ver') || cine) M.pend = Math.max(M.pend ?? -1, d.k); else irA(d.k); } return; }
      if (d.ev === 'dano' && misma && M.k === d.k && M.d.coche) { M.d.coche.dano = (M.d.coche.dano || 0) + (+d.v || 0); return; }
      if (d.ev === 'fin' && misma) { completar(true); return; }
      if (d.ev === 'falla' && misma) { fallar(`${nombre}: ${d.txt || 'se ha fallado'}`, true); return; }
      if (d.ev === 'pelea' && cerca && !M) { const s = m.pasos[d.k]; if (s && s.t === 'pelea' && (s.zona || 'calle') === P.zona) { s.enem.forEach((e, i) => { const q = H.armas.enemigo({ ...e, x: e.x ?? d.x + e.dx, z: e.z ?? d.z + e.dz }); q.zona = s.zona; q.k = i; q.de = id; q.mision = true; }); aviso(`Ayudas a <b>${nombre}</b>: ¡a por ellos!`, 2.5, 'fiesta'); } }
      if (d.ev === 'baja') { const e = H.armas.ENEM.find((q) => q.k === d.k && q.mision && q.vida > 0); if (e && e.vida > 0) H.armas.matar(e, false); }
      if (d.ev === 'fin') { if (cerca && d.premio) { const v = Math.round(d.premio * .4); cobrar(v, `Ayudando a ${nombre}`); aviso(`Has ayudado a <b>${nombre}</b> en «${m.n}»: +${euros(v)}`, 3.5, 'bien'); sonido('premio'); } for (const e of H.armas.ENEM.filter((q) => q.de === id)) H.armas.matar(e, false); }
      if (d.ev === 'falla') for (const e of H.armas.ENEM.filter((q) => q.de === id)) H.armas.matar(e, false);
    },
    /** Avísales a los amigos de que ha caído un enemigo de la misión. */
    baja(e) { if (!e.mision) return; H.red?.mision({ ev: 'baja', m: M?.m.id || 'llegada', k: e.k, de: e.de }); } };
}
