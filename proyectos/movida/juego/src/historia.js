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
const CUERVO = { ropa: 0x1a1a1e }, GUARDIA = { ropa: 0x2a2a3a, arriba: 'traje' }, COLONIA = { ropa: 0x3a5a8a, arriba: 'sudadera' };
const ALREDEDOR = (x, z, n, r, def) => Array.from({ length: n }, (_, i) => ({ x: x + Math.cos(i / n * 6.28) * r * entre(.7, 1.1), z: z + Math.sin(i / n * 6.28) * r * entre(.7, 1.1), ...(typeof def === 'function' ? def(i) : def) }));
// rutas por el centro de las calles (avenidas z = ±40, calle mayor z = 0, cruces x = -45, 8, 70, circunvalación z = ±88 y x = 106)
const VUELTA = [[-45, 1.5], [-45, 38.5], [70, 38.5], [70, -38.5], [8, -38.5], [8, 1.5], [-80, 1.5], [-80, -1.5], [-45, -1.5]];
// Don Ernesto sale de Villa Salgado por la verja y da vueltas por la circunvalación norte y el centro (el bucle empieza en el punto 1)
const HUIDA_ERNESTO = [[-18.5, 96.5], [-18.5, 88.5], [70, 88.5], [70, -38.5], [-45, -38.5], [-45, 88.5]];
// en el puerto, entre los contenedores y la nave de aduanas
const PUERTO = { x: 2, z: -104 };

export const CAPITULOS = ['Recién llegado', 'La calle', 'Negocio propio', 'Guerra con los Cuervos', 'El casino', 'El gran golpe'];
/* Pasos: hablar (l, tel = llamada en pantalla completa), llamada (avisos sin parar el juego), ir, cond, hora, recoger, llevar,
   pelea, perseguir, seguir, atrapar, carrera, estrellas, mantener, accion. Cualquier paso admite lim (segundos) y limTxt. */
export const MISIONES = [
  /* ---------- 1. Recién llegado ---------- */
  { id: 'llegada', cap: 0, n: 'Bienvenida', x: 0, z: 299, zona: 'piso', premio: 100,
    pasos: [
      { t: 'hablar', l: [['Rafa', '¡Mírale, si ha llegado vivo! Bienvenido a la ciudad, primo. El piso es una caja de zapatos, pero es tuyo mientras pagues tu parte.'], ['Tú', 'Rafa, tengo ciento cincuenta euros y una mochila.'], ['Rafa', 'Pues como todos aquí: compras chatarra en el rastro, la dejas como nueva y la vendes por Chollazo al triple.']] },
      { t: 'ir', x: -117, z: 0, txt: 'Ve al rastro (al oeste de la calle mayor)' },
      { t: 'cond', ok: () => P.hechos.comprar, x: -117, z: 0, txt: 'Compra algo barato: acércate a un puesto y regatea' },
      { t: 'cond', ok: () => P.hechos.limpiar, x: 3, z: 297.6, zona: 'piso', txt: 'Límpialo en la mesa de trabajo de tu piso' },
      { t: 'cond', ok: () => P.hechos.vender, txt: 'Anúncialo en Chollazo (Tab) y acepta una oferta' },
      { t: 'hablar', l: [['Rafa', 'Primera venta. Así empezó todo el que conozco... bueno, todos los que acabaron bien.']] }] },
  { id: 'noche', cap: 0, n: 'Primera noche', x: -57, z: -6.6, premio: 150,
    pasos: [
      { t: 'hablar', l: [['Rafa', 'Esta noche hay fiesta en NOVA. Ahí es donde se mueve el dinero de verdad.'], ['Rafa', 'Pero con esas pintas el portero no te deja ni oler la puerta. Pásate por la Boutique.']] },
      { t: 'cond', ok: () => P.estilo >= 3, x: 25.8, z: -6.4, txt: 'Cómprate ropa en la Boutique (estilo 3)' },
      { t: 'hora', a: 23, b: 5, txt: 'Espera a las 23:00, cuando abre NOVA (puedes dormir en el piso)' },
      { t: 'cond', ok: () => P.zona === 'disco', x: -22, z: 6.5, txt: 'Entra en NOVA' },
      { t: 'cond', ok: () => P.hechos.bailar, x: 100, z: 301, zona: 'disco', txt: 'Sal a la pista y baila' },
      { t: 'hablar', l: [['Rafa', '¡Así me gusta! Oye, ¿ves al de la gorra en la barra? Es El Turco. Lleva medio barrio y nunca levanta la voz.'], ['Rafa', 'Le he hablado de ti. Mañana pásate por su callejón, al este de la calle mayor. Y no le mires mucho rato a los ojos.']] }] },
  /* ---------- 2. La calle ---------- */
  { id: 'turco', cap: 1, n: 'Trabajo sucio', x: 93.5, z: -4.6, premio: 300,
    pasos: [
      { t: 'hablar', l: [['El Turco', 'Así que tú eres el primo de Rafa. Flaco. Bueno, para correr sirve.'], ['El Turco', 'En el puerto, entre los contenedores, hay una bolsa a mi nombre. Recógela antes de que alguien se haga preguntas.']] },
      { t: 'recoger', ...PUERTO, txt: 'Recoge la bolsa en el puerto (sur, entre los contenedores)' },
      { t: 'llamada', l: [['El Turco', 'Te han visto dos Cuervos. Van a por la bolsa.'], ['El Turco', 'Ni se te ocurra soltarla.']] },
      { t: 'pelea', ...PUERTO, enem: [{ dx: -6, dz: -1, arma: 'punos', vida: 35, ...CUERVO }, { dx: 6, dz: 1, arma: 'punos', vida: 35, ...CUERVO }], txt: 'Que no te quiten la bolsa: tumba a los dos Cuervos' },
      { t: 'llamada', l: [['El Turco', 'Te espero en el Chiringuito El Faro, en la playa. Tienes noventa segundos.']] },
      { t: 'llevar', x: 126, z: 12, seg: 90, txt: 'Lleva la bolsa al Chiringuito El Faro (playa, al este)' },
      { t: 'hablar', l: [['El Turco', 'Puntual, y con la bolsa entera. Hay gente que tarda años en aprender eso.'], ['Tú', '¿Qué había dentro?'], ['El Turco', 'Primera lección: nunca preguntes qué hay dentro.']] }] },
  { id: 'ruedas', cap: 1, n: 'Ruedas', x: 93.5, z: -4.6, premio: 400,
    pasos: [
      { t: 'hablar', l: [['El Turco', 'Tengo un comprador que quiere un coche. Cualquiera, mientras no sea tuyo.'], ['El Turco', 'Róbalo y llévalo al puerto: esta noche sale en un contenedor. Y que no te siga ni tu sombra.'], ['El Turco', 'Pulsa F junto a cualquier coche aparcado.']] },
      { t: 'cond', ok: (H) => H.J.coche && !H.J.coche.propio && !H.J.coche.poli, txt: 'Roba un coche (F junto a uno aparcado)' },
      { t: 'ir', x: PUERTO.x, z: PUERTO.z + 4, coche: true, limpio: true, r: 4, txt: 'Llévalo al puerto sin estrellas de policía' },
      { t: 'accion', f: (H) => { const c = H.J.coche; H.bajar(); if (c) H.coches.quitar(c); } },
      { t: 'hablar', tel: true, l: [['El Turco', 'Ya está en el contenedor. Oye... ¿miraste el maletero?'], ['Tú', 'No. ¿Por qué?'], ['El Turco', 'Había una chupa con un cuervo bordado. Ese coche era de los Cuervos.'], ['El Turco', 'Bueno. Si vienen preguntando, tú no sabes nada.']] }] },
  { id: 'bate', cap: 1, n: 'Un problema', x: -57, z: -6.6, premio: 400,
    pasos: [
      { t: 'hablar', l: [['Rafa', 'Tenemos un problema. Los Cuervos saben quién se llevó su coche... y han venido a cobrármelo a mí.'], ['Rafa', 'Me esperan en el callejón de detrás del piso. No vayas con las manos vacías: en El Calibre venden bates.']] },
      { t: 'cond', ok: () => P.armas.bate !== undefined || P.armas.navaja !== undefined, x: 14.1, z: 12, txt: 'Compra un bate en la armería (junto al cruce central)' },
      { t: 'ir', x: -70, z: 19.5, txt: 'Ve al callejón de detrás de la calle mayor' },
      { t: 'pelea', x: -66, z: 20, enem: [{ dx: 3, dz: 0, arma: 'bate', vida: 45, ...CUERVO }, { dx: 5, dz: .8, arma: 'punos', vida: 40, ...CUERVO }, { dx: 6.5, dz: -.6, arma: 'bate', vida: 45, ...CUERVO }], txt: 'Dales una lección a los Cuervos (clic para pegar)' },
      { t: 'hablar', l: [['Rafa', 'Gracias, primo. Pero esto no acaba aquí.'], ['Rafa', 'Los Cuervos no son cuatro chavales: alguien con mucho dinero les paga las motos y los abogados.']] }] },
  { id: 'caza', cap: 1, n: 'A la caza', x: 93.5, z: -4.6, premio: 600,
    pasos: [
      { t: 'hablar', l: [['El Turco', 'Se han vengado. Un Cuervo ha entrado en mi local y se ha llevado la caja.'], ['El Turco', 'Va en un coche negro dando vueltas por el centro, el muy chulo. Coge un coche y embístelo hasta que no ande.']] },
      { t: 'cond', ok: (H) => H.J.coche, txt: 'Súbete a un coche' },
      { t: 'perseguir', ruta: VUELTA, color: 0x16161a, vida: 170, vel: 17, txt: 'Destroza el coche del Cuervo (embístelo o dispárale)' },
      { t: 'hablar', l: [['El Turco', 'Ja. Míralo, hecho chatarra.'], ['El Turco', 'Tienes madera, chaval. Más de la que pensaba.']] }] },
  { id: 'calor', cap: 1, n: 'Calor', x: 93.5, z: -4.6, premio: 500,
    pasos: [
      { t: 'hablar', l: [['El Turco', 'Tanto ruido ha despertado a la policía. Hay una inspectora nueva, Robles, que pregunta por ti con nombre y apellido.'], ['El Turco', 'Escóndete, cambia de calle, pinta el coche en la gasolinera... lo que haga falta.']] },
      { t: 'estrellas', n: 3, txt: 'Pierde a la policía' },
      { t: 'hablar', tel: true, l: [['Inspectora Robles', 'Hoy te has escapado. Disfrútalo: no va a pasar muchas veces.'], ['Tú', '¿Quién es?'], ['Inspectora Robles', 'Alguien que sabe dónde duermes.']] }] },
  /* ---------- 3. Negocio propio ---------- */
  { id: 'nave', cap: 2, n: 'Tu laboratorio', x: 93.5, z: -4.6, premio: 600,
    pasos: [
      { t: 'hablar', l: [['El Turco', 'Deja de comprarme a mí y empieza a fabricar tú. La nave 3 del polígono está libre.'], ['El Turco', 'Cultivas, empaquetas y vendes. Y si me das mi parte, nadie te molesta. Nadie.']] },
      { t: 'cond', ok: () => P.nave, x: 25, z: -54.4, txt: 'Alquila la nave 3 del polígono (3.000 €)' },
      { t: 'cond', ok: () => P.hechos.producir, x: 25, z: -54.4, txt: 'Planta, riega, cosecha y empaqueta tu primera Chispa' }] },
  { id: 'equipo', cap: 2, n: 'Gente de confianza', x: 25, z: -52, premio: 600,
    pasos: [
      { t: 'hablar', l: [['Rafa', 'Tú solo no puedes mover todo eso. Contrata a alguien de la calle que venda por ti.'], ['Rafa', 'Que sea de confianza... aunque aquí la confianza dura lo que dura el dinero.']] },
      { t: 'cond', ok: () => P.camellos.some((c) => c.lleva > 0 || c.vendido > 0), x: 29, z: -54.4, txt: 'Contrata a un camello y dale bolsitas' }] },
  { id: 'vane', cap: 2, n: 'Vane', x: 30, z: 45.5, premio: 1000,
    pasos: [
      { t: 'hablar', l: [['Vane', '¿Tú eres el nuevo del que habla todo el mundo? Yo conduzco para quien paga mejor... o para quien me gana.'], ['Vane', 'Carrera hasta la playa. Si llegas al chiringuito antes de que acabe el tiempo, soy tuya al volante. Coge un coche.']] },
      { t: 'cond', ok: (H) => H.J.coche, txt: 'Súbete a un coche' },
      { t: 'carrera', puntos: [[30, 40], [70, 40], [70, 88], [106, 88], [106, -40], [70, -40], [70, 0], [100, 3], [124, 3]], seg: 85, txt: 'Carrera hasta la playa: pasa por todos los arcos' },
      { t: 'hablar', l: [['Vane', 'Vale, vale... conduces como si te persiguiera alguien.'], ['Tú', 'Es que normalmente me persigue alguien.'], ['Vane', 'Me gustas. Cuenta conmigo.']] }] },
  { id: 'furgo', cap: 2, n: 'La furgoneta', x: 30, z: 45.5, premio: 1500,
    pasos: [
      { t: 'hablar', l: [['Vane', 'Los Cuervos mueven algo en un coche gris todas las noches, y siempre va hacia el puerto.'], ['Vane', 'Síguelo de lejos. Si te ve, no vuelve a salir.'], ['Vane', 'Y toma esto. Si hay tiros, no vayas con un bate.']] },
      { t: 'accion', f: (H) => { if (P.armas.pistola === undefined) H.armas.dar('pistola', 36); aviso('Vane te da una <b>pistola</b>. Clic para disparar, R para recargar.', 4, 'bien'); } },
      { t: 'cond', ok: (H) => H.J.coche, txt: 'Súbete a un coche' },
      { t: 'seguir', ruta: [[-45, -1.5], [-45, -38.5], [-45, -88], [0, -88], [2, -100]], color: 0x8a8a94, vel: 11, min: 7, max: 55, txt: 'Sigue al coche gris sin acercarte demasiado' },
      { t: 'hablar', l: [['Vane', 'Están descargando cajas de un barco... Espera. ¡Nos han visto!']] },
      { t: 'pelea', x: PUERTO.x, z: PUERTO.z - 2, enem: [{ dx: -6, dz: 0, arma: 'pistola', vida: 50, ...CUERVO }, { dx: 6, dz: -1, arma: 'pistola', vida: 50, ...CUERVO }, { dx: 0, dz: -4, arma: 'bate', vida: 50, ...CUERVO }, { dx: 9, dz: 2, arma: 'pistola', vida: 50, ...CUERVO }], txt: 'Acaba con los Cuervos del puerto' },
      { t: 'recoger', x: PUERTO.x + 3, z: PUERTO.z, txt: 'Abre una de las cajas' },
      { t: 'hablar', l: [['Vane', 'Fichas. Miles de fichas del Gran Casino.'], ['Vane', 'Los Cuervos no trabajan por su cuenta. Alguien del casino les paga... y les paga muy bien.']] }] },
  /* ---------- 4. Guerra con los Cuervos ---------- */
  { id: 'armado', cap: 3, n: 'Armado', x: 93.5, z: -4.6, premio: 800,
    pasos: [
      { t: 'hablar', l: [['El Turco', 'Se viene guerra. Los Cuervos no perdonan, y ahora saben dónde vives.'], ['El Turco', 'Pásate por El Calibre. Y ponte algo que pare balas.']] },
      { t: 'cond', ok: () => P.armas.subfusil !== undefined || P.armas.escopeta !== undefined || P.armas.rifle !== undefined, x: 14.1, z: 12, txt: 'Compra un subfusil o una escopeta en la armería' },
      { t: 'cond', ok: () => P.chaleco > 0, x: 14.1, z: 12, txt: 'Ponte un chaleco antibalas' }] },
  { id: 'defensa', cap: 3, n: 'Defender la nave', x: 25, z: -50, premio: 2000,
    pasos: [
      { t: 'hablar', l: [['Rafa', '¡Vienen a por la nave! ¡Coge lo que tengas, están por todas partes!']] },
      { t: 'pelea', x: 25, z: -44, enem: ALREDEDOR(25, -42, 4, 9, { arma: 'pistola', vida: 55, ...CUERVO }), txt: 'Defiende la nave' },
      { t: 'llamada', l: [['Rafa', '¡Ojo, llega otro coche! ¡Son más!']] },
      { t: 'pelea', x: 25, z: -44, enem: ALREDEDOR(25, -38, 5, 11, (i) => ({ arma: i % 2 ? 'subfusil' : 'pistola', vida: 60, ...CUERVO })), txt: 'Aguanta la segunda oleada' },
      { t: 'hablar', l: [['Rafa', 'Lo hemos aguantado... Pero ¿cómo sabían que esta noche estábamos aquí?']] }] },
  { id: 'chivato', cap: 3, n: 'El chivato', x: -110, z: 2, premio: 800,
    pasos: [
      { t: 'hablar', l: [['Rafa', 'Ya sé quién les da los chivatazos: Nico, el del puesto de radios. Le han visto cobrando de los Cuervos.'], ['Rafa', '¡Mira, ahí va! ¡Que no llegue a La Colonia, allí tiene amigos!']] },
      { t: 'atrapar', quien: 'Nico', ruta: [[-108, 4], [-96, 2], [-50, 2], [-45, 0], [-45, -40], [-100, -40], [-130, -40], [-130, -52], [-121, -58]], vel: 5.6, escapa: true, pillado: 4, txt: 'Atrapa a Nico antes de que llegue a La Colonia (corre con Mayús)' },
      { t: 'hablar', l: [['Nico', '¡Chicos! ¡Este es el que me persigue!']] },
      { t: 'pelea', x: -128, z: -55, enem: [{ dx: -5, dz: -3, arma: 'bate', vida: 50, ...COLONIA }, { dx: 4, dz: -4, arma: 'punos', vida: 45, ...COLONIA }, { dx: 0, dz: 4, arma: 'pistola', vida: 50, ...COLONIA }, { dx: 8, dz: 2, arma: 'bate', vida: 50, ...COLONIA }], txt: 'Los amigos de Nico en La Colonia: quítatelos de encima' },
      { t: 'hablar', l: [['Nico', '¡Vale, vale! ¡No me pegues!'], ['Nico', 'Los Cuervos guardan el dinero en la nave grande del polígono.'], ['Nico', 'Y no mandan ellos. Les paga Don Ernesto, el dueño del Gran Casino.']] }] },
  { id: 'almacen', cap: 3, n: 'Golpe al almacén', x: 25, z: -50, premio: 4000,
    pasos: [
      { t: 'hablar', l: [['Rafa', 'Si les quitamos la caja, se les acaba la guerra. Esta vez atacamos nosotros.']] },
      { t: 'pelea', x: 50, z: -54, enem: ALREDEDOR(50, -54, 6, 6, (i) => ({ arma: ['pistola', 'escopeta', 'subfusil'][i % 3], vida: 65, ...CUERVO })), txt: 'Limpia el almacén de los Cuervos' },
      { t: 'recoger', x: 50, z: -58.5, txt: 'Coge la bolsa con el dinero', dinero: 1 },
      { t: 'llamada', l: [['El Turco', 'Sal de ahí ya. Alguien ha llamado a la policía... y no he sido yo.']] },
      { t: 'estrellas', n: 3, txt: 'Lárgate y pierde a la policía' },
      { t: 'hablar', tel: true, l: [['Rafa', 'Les hemos dejado sin un euro. Ahora El Cuervo tendrá que dar la cara.']] }] },
  { id: 'cuervo', cap: 3, n: 'El Cuervo', x: 25, z: -50, premio: 5000,
    pasos: [
      { t: 'hablar', l: [['El Turco', 'El Cuervo quiere verte. Esta noche, en la cancha de La Colonia: su terreno.'], ['El Turco', 'Es una trampa, claro. Ve preparado... y no vayas solo si puedes evitarlo.']] },
      { t: 'hora', a: 22, b: 5, txt: 'Espera a la noche (22:00)' },
      { t: 'ir', x: -130, z: -45, txt: 'Ve a la cancha de La Colonia (oeste)' },
      { t: 'hablar', l: [['El Cuervo', 'Así que tú eres el que me está hundiendo el negocio. Te imaginaba más alto.'], ['Tú', 'Y yo a ti con más amigos.'], ['El Cuervo', 'Mira a tu alrededor.']] },
      { t: 'pelea', x: -130, z: -55, enem: [{ dx: 0, dz: -4, arma: 'rifle', vida: 420, jefe: 1, nombre: 'El Cuervo', ...CUERVO }, ...ALREDEDOR(0, 0, 5, 6, { arma: 'pistola', vida: 55, ...CUERVO }).map((e) => ({ ...e, dx: e.x * 2, dz: e.z }))], txt: 'Acaba con El Cuervo' },
      { t: 'hablar', l: [['Rafa', 'Se acabaron los Cuervos. Ahora el que manda en la calle eres tú.'], ['Rafa', 'Y eso significa que Don Ernesto ya se sabe tu nombre.']] }] },
  /* ---------- 5. El casino ---------- */
  { id: 'fama', cap: 4, n: 'Nombre en la noche', x: -57, z: -6.6, premio: 600,
    pasos: [
      { t: 'hablar', l: [['Rafa', 'Don Ernesto no recibe a cualquiera. Solo a gente de la que habla la noche.'], ['Rafa', 'Hazte un nombre en NOVA y vístete como si ya lo tuvieras.']] },
      { t: 'cond', ok: () => P.fama >= 150, x: -22, z: 6.5, txt: 'Hazte Popular (150 de fama): baila, invita, sal' },
      { t: 'cond', ok: () => P.estilo >= 12, x: 25.8, z: -6.4, txt: 'Consigue estilo 12 en la Boutique' }] },
  { id: 'ernesto', cap: 4, n: 'Don Ernesto', x: -57, z: -6.6, premio: 0,
    pasos: [
      { t: 'hora', a: 23, b: 5, txt: 'Espera a que abra NOVA (23:00)' },
      { t: 'cond', ok: () => P.hechos.vip && P.zona === 'disco' && P.vipHoy === P.dia, x: 95, z: 296.2, zona: 'disco', txt: 'Entra en la zona VIP de NOVA' },
      { t: 'hablar', l: [['Don Ernesto', 'Siéntate. Has roto muchos juguetes que eran míos.'], ['Don Ernesto', 'Los Cuervos, mis fichas del puerto... Todo eso me costó dinero. Y yo no pierdo dinero.'], ['Don Ernesto', 'Te propongo algo: trabajas para mí, o no vuelves a trabajar en esta ciudad.'], ['Tú', 'Me lo pensaré.'], ['Don Ernesto', 'Piénsalo rápido. Mis ofertas caducan. Como la gente.']] }] },
  { id: 'robles', cap: 4, n: 'La inspectora', x: -57, z: -6.6, premio: 1500,
    pasos: [
      { t: 'hablar', l: [['Inspectora Robles', 'Quieto. Por fin nos vemos la cara.'], ['Inspectora Robles', 'Sé a qué te dedicas: la nave, los Cuervos, el puerto. Podría cerrarte esta misma noche.'], ['Inspectora Robles', 'Pero a quien quiero es a Ernesto. Ayúdame a tumbarle y yo miraré hacia otro lado.'], ['Tú', '¿Y si digo que no?'], ['Inspectora Robles', 'Mis compañeros no saben nada de este trato, y vienen hacia aquí. Corre.']] },
      { t: 'estrellas', n: 4, txt: 'Escapa de la policía' }] },
  { id: 'planos', cap: 4, n: 'Los planos', x: 30, z: 45.5, premio: 3000,
    pasos: [
      { t: 'hablar', l: [['Vane', 'Un vigilante del casino vende los planos de la cámara acorazada.'], ['Vane', 'Ha quedado esta noche en el Chiringuito El Faro, en la playa. Solo, dice.']] },
      { t: 'hora', a: 22, b: 5, txt: 'Espera a la noche (22:00)' },
      { t: 'ir', x: 128, z: 12, txt: 'Ve al Chiringuito El Faro (playa, al este)' },
      { t: 'hablar', l: [['Vane', 'Aquí no hay ningún vigilante... ¡Es una emboscada! ¡Son los hombres de Ernesto!']] },
      { t: 'pelea', x: 128, z: 3, enem: [[-8, 0], [8, -1], [-4, -7], [4, -8], [0, -12]].map(([dx, dz], i) => ({ dx, dz, arma: i % 2 ? 'subfusil' : 'pistola', vida: 70, ...GUARDIA })), txt: 'Sobrevive a la emboscada' },
      { t: 'recoger', x: 124, z: 6, txt: 'Coge los planos: los llevaba uno de ellos' },
      { t: 'llamada', l: [['Vane', 'Llegan más por el paseo. ¡Lleva los planos a la nave, ya!']] },
      { t: 'llevar', x: 25, z: -50, seg: 75, txt: 'Lleva los planos a la nave' },
      { t: 'hablar', l: [['Vane', 'Cámara acorazada, dos guardias por turno y la alarma conectada a comisaría.'], ['Vane', 'Se puede hacer.']] }] },
  { id: 'huida', cap: 4, n: 'Coche de huida', x: 30, z: 45.5, premio: 1000,
    pasos: [
      { t: 'hablar', l: [['Vane', 'Para el golpe necesito algo rápido de verdad, no una tartana robada.'], ['Vane', 'Cómprate un Torino GT, un Centella RS o un Vértigo en Autos La Movida. Yo me encargo de que corra todavía más.']] },
      { t: 'cond', ok: () => P.garaje.some((g) => g.tipo === 1 || g.tipo === 3 || g.tipo === 6), x: 30, z: 45.5, txt: 'Cómprate un deportivo (Torino GT, Centella RS o Vértigo V12)' }] },
  /* ---------- 6. El gran golpe ---------- */
  { id: 'golpe', cap: 5, n: 'El gran golpe', x: 25, z: -50, premio: 25000,
    pasos: [
      { t: 'hablar', l: [['Rafa', 'Ya está. Esta noche vaciamos la caja de Ernesto.'], ['Vane', 'Yo espero fuera con el motor en marcha. Tú entra, coge el dinero y sal sin mirar atrás.'], ['El Turco', 'Y si hay que disparar... dispara primero.']] },
      { t: 'cond', ok: () => P.zona === 'casino', x: 42, z: 6.5, txt: 'Entra en el Gran Casino' },
      { t: 'mantener', x: 208, z: 289.4, zona: 'casino', seg: 12, txt: 'Vacía la caja del casino (quédate junto a ella)' },
      { t: 'llamada', l: [['Vane', '¡Ha saltado la alarma! Tienes un minuto y medio antes de que rodeen el casino.']] },
      { t: 'pelea', x: 200, z: 300, zona: 'casino', lim: 90, limTxt: 'La policía ha rodeado el casino', enem: [[194, 296], [206, 296], [200, 305], [192, 304], [208, 304], [200, 292]].map(([x, z], i) => ({ x, z, arma: i % 3 === 2 ? 'escopeta' : 'pistola', vida: 70, ...GUARDIA })), txt: '¡Los guardias! Sal vivo de ahí' },
      { t: 'cond', ok: () => P.zona === 'calle', x: 200, z: 311.5, zona: 'casino', lim: 45, limTxt: 'La policía ha rodeado el casino', txt: 'Sal a la calle' },
      { t: 'estrellas', n: 5, txt: 'Escapa de toda la policía' },
      { t: 'ir', x: 25, z: -50, txt: 'Vuelve a la nave' },
      { t: 'hablar', l: [['Vane', '¡Lo tenemos! ¡Lo tenemos!'], ['Rafa', 'Esto es más dinero del que he visto en mi vida.'], ['Rafa', 'Oye... ¿y El Turco? Tenía que estar aquí para el reparto.']] }] },
  { id: 'traicion', cap: 5, n: 'Traición', x: 93.5, z: -4.6, premio: 3000,
    pasos: [
      { t: 'hablar', l: [['El Turco', 'Llegas pronto. Siéntate, que hablamos del reparto.'], ['Tú', '¿Por qué no viniste a la nave?'], ['El Turco', 'Porque Ernesto paga mejor que tú, chaval. Lo siento. No es nada personal.']] },
      { t: 'pelea', x: 93.5, z: 0, enem: [[83, -3], [85, 3], [80, 0], [103, -3], [104, 3]].map(([x, z], i) => ({ x, z, arma: i % 2 ? 'escopeta' : 'subfusil', vida: 70, ...GUARDIA })), txt: 'Es una trampa: sal vivo del callejón' },
      { t: 'llamada', l: [['Vane', '¡El Turco se escapa a pie hacia el puerto! ¡Tiene un barco esperando!']] },
      { t: 'atrapar', quien: 'El Turco', ruta: [[93.5, -2], [104, -1], [106, -40], [106, -86], [60, -90], [36, -94]], vel: 5.8, escTxt: 'El Turco se ha escapado en barco', txt: 'Atrapa al Turco antes de que llegue al puerto' },
      { t: 'hablar', l: [['El Turco', 'Vale... vale. Me tienes.'], ['El Turco', 'Ernesto lo sabe todo: el golpe, la nave, tu portal. Se larga de la ciudad esta noche.'], ['El Turco', 'Está en Villa Salgado haciendo las maletas. Si quieres pillarle, corre.']] }] },
  { id: 'final', cap: 5, n: 'La última carrera', x: -57, z: -6.6, premio: 50000,
    pasos: [
      { t: 'hablar', l: [['Inspectora Robles', 'Me he enterado de lo del Turco. Buen trabajo... para ser un delincuente.'], ['Inspectora Robles', 'Ernesto tiene el coche en marcha en Villa Salgado. Si sale de la ciudad, no le vemos más.'], ['Inspectora Robles', 'Mis compañeros tardan veinte minutos. Tú tienes uno y medio.']] },
      { t: 'ir', x: -18.5, z: 91, lim: 90, limTxt: 'Don Ernesto se ha ido de la ciudad', txt: 'Llega a Villa Salgado (Las Colinas, norte) antes de que se vaya' },
      { t: 'hablar', l: [['Don Ernesto', 'Mira quién viene. Los que trabajan para mí siempre llegan tarde.'], ['Tú', 'Yo no trabajo para ti.'], ['Don Ernesto', 'Entonces no trabajas para nadie. ¡Que no salga de aquí!']] },
      { t: 'pelea', x: -18.5, z: 100, enem: [[-25, 98], [-12, 98], [-29, 104], [-8, 104], [-18.5, 107.5]].map(([x, z], i) => ({ x, z, arma: i % 2 ? 'rifle' : 'escopeta', vida: 80, ...GUARDIA })), txt: 'Acaba con los guardias de la mansión' },
      { t: 'llamada', l: [['Inspectora Robles', '¡Su coche blanco está saliendo por la verja! ¡No le dejes escapar!']] },
      { t: 'cond', ok: (H) => H.J.coche, txt: 'Súbete a un coche: ¡que no se escape!' },
      { t: 'perseguir', ruta: HUIDA_ERNESTO, color: 0xf2f2f2, tipo: 3, vida: 320, vel: 23, nombre: 'Don Ernesto', txt: 'Destroza el coche de Don Ernesto' },
      { t: 'hablar', l: [['Don Ernesto', 'Tú... no sabes con quién... te has metido.'], ['Inspectora Robles', 'Se acabó, Ernesto. Las manos donde las vea.'], ['Inspectora Robles', 'Tu amigo El Turco ya está cantando en comisaría. Y tú... desaparece de mi vista antes de que me arrepienta.'], ['Rafa', 'La ciudad es nuestra, primo. ¿Y ahora qué?'], ['Tú', 'Ahora... a salir de fiesta.']] }] },
];

export function crearHistoria(H) {
  const { escena, J } = H;
  P.historia = P.historia || { hechas: {} };
  // misión en curso: { m, k, d (datos del paso), lider (id del amigo que la empezó y mueve los coches y huidas; null = yo), pend }
  let M = null, recien = null; // recien: la última misión que acabé (para no cobrar dos veces si la acabamos a la vez)
  const marca = (() => { const t = textura(64, 256, (g) => { const r = g.createLinearGradient(0, 0, 0, 256); r.addColorStop(0, 'rgba(255,210,58,0)'); r.addColorStop(1, 'rgba(255,210,58,.85)'); g.fillStyle = r; g.fillRect(0, 0, 64, 256); });
    const m = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 5, 24, 1, true), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); m.position.y = 2.5; escena.add(m); m.visible = false; return m; })();
  const arco = new THREE.Mesh(new THREE.TorusGeometry(4.2, .35, 8, 32), neon(0xffd23a, 2)); escena.add(arco); arco.visible = false;
  const bolsa = new THREE.Mesh(new THREE.BoxGeometry(.6, .4, .4), neon(0xffb03a, 1.2)); escena.add(bolsa); bolsa.visible = false;
  const siguiente = () => MISIONES.find((m) => !P.historia.hechas[m.id]);
  const paso = () => M && M.m.pasos[M.k];
  const enEscena = () => dlg.classList.contains('ver') || !!cine;

  /* ---------- diálogos ---------- */
  const dlg = $('dialogo'); let cola = [], lineaT = 0, alAcabar = null, tel = false;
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
    if (!a) { // sin nadie delante (llamadas): plano de frente a ti, o al coche desde fuera, de tres cuartos y algo más alto
      const r = J.coche ? J.coche.r : (J.cuerpo ?? J.yaw + Math.PI), fx = Math.sin(r), fz = Math.cos(r), lx = Math.cos(r), lz = -Math.sin(r);
      const [dd, dl, dy] = J.coche ? [6.5, 3, 1.8] : [2.3, .8, .15];
      plano = { pos: yo.clone().add(new THREE.Vector3(fx * dd + lx * dl, dy, fz * dd + lz * dl)), mira: yo.clone().setY(yo.y + (J.coche ? -.9 : -.05)), deriva: new THREE.Vector3(lx * .08, 0, lz * .08), corte: n === 0, t: 0 }; return; }
    const ap = new THREE.Vector3(a.x, (a.p.g.position.y) + 1.55, a.z), dir = ap.clone().sub(yo).setY(0).normalize(), lado = new THREE.Vector3(-dir.z, 0, dir.x);
    if (n % 3 === 2) { const mid = yo.clone().add(ap).multiplyScalar(.5); plano = { pos: mid.clone().addScaledVector(lado, 3.4).setY(1.9), mira: mid.setY(1.3), deriva: dir.clone().multiplyScalar(.12), corte: true }; }
    else if (q === 'Tú') plano = { pos: ap.clone().addScaledVector(dir, 1.4).addScaledVector(lado, -1.05).setY(ap.y + .3), mira: yo.clone(), deriva: lado.clone().multiplyScalar(-.06), corte: true };
    else plano = { pos: yo.clone().addScaledVector(dir, -1.4).addScaledVector(lado, 1.05).setY(yo.y + .3), mira: ap.clone(), deriva: lado.clone().multiplyScalar(.06), corte: true };
    plano.t = 0; }
  let nLinea = 0, hablaQ = null;
  /** Escena de diálogo. Con tel, es una llamada: sin actores, plano cerrado sobre ti y el nombre con «al teléfono». */
  function hablar(l, fin, esTel = false) { cola = l.slice(); alAcabar = fin; tel = esTel; document.body.classList.add('cine'); if (tel) { quitaActores(); sonido('mensaje'); } else ponActores(l); nLinea = 0; otra(); }
  function otra() { const x = cola.shift(); if (!x) { dlg.classList.remove('ver'); if (!cine) document.body.classList.remove('cine'); quitaActores(); plano = null; const f = alAcabar; alAcabar = null; f?.(); return; }
    const [q, txt] = x; planoPara(tel ? 'Tú' : q, nLinea++); hablaQ = q; const nom = q === 'Tú' ? P.nombre || 'Tú' : q;
    dlg.innerHTML = `<span class="cara">${retrato(nom, LOOK[q] ? '#' + LOOK[q].ropa.toString(16).padStart(6, '0') : '#ff4a8a')}</span><div><b>${nom}${tel && q !== 'Tú' ? ' <span style="opacity:.6;font-weight:500">· al teléfono</span>' : ''}</b><p>${txt}</p></div><small>E / clic para seguir</small>`;
    dlg.classList.add('ver'); lineaT = 1.4 + txt.length * .045; sonido('tic'); }
  const saltar = () => { if (dlg.classList.contains('ver') && lineaT < 1.4 + 99) otra(); };
  addEventListener('keydown', (e) => { if ((e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter') && dlg.classList.contains('ver')) { e.stopImmediatePropagation(); saltar(); } }, true);
  addEventListener('mousedown', (e) => { if (dlg.classList.contains('ver')) { e.stopImmediatePropagation(); saltar(); } }, true);
  /** Llamada en marcha: las frases salen arriba una tras otra y el juego no se para (persecuciones, tiroteos). */
  let llamadaT = [];
  function llamada(l) { for (const t of llamadaT) clearTimeout(t); llamadaT = []; let t = 0; sonido('mensaje');
    for (const [q, txt] of l) { const seg = 2.2 + txt.length * .04; llamadaT.push(setTimeout(() => aviso(`<b>${q}</b> · al teléfono<br>${txt}`, seg, 'fiesta'), t * 1000)); t += seg; } }
  /** Corta cualquier escena (diálogo, grúa, llamada) para que todos salgan igual de una misión. */
  function cortaEscena() { dlg.classList.remove('ver'); cola = []; alAcabar = null; tel = false; quitaActores(); plano = null; hablaQ = null; cine = null; for (const t of llamadaT) clearTimeout(t); llamadaT = []; document.body.classList.remove('cine'); }

  function rotulo(a, b, cls = '') { const r = $('rotulo'); r.className = cls; r.innerHTML = `<small>${a}</small><b>${b}</b>`; void r.offsetWidth; r.classList.add('ver'); clearTimeout(rotulo.t); rotulo.t = setTimeout(() => r.classList.remove('ver'), 3800); }

  /* ---------- empezar, avanzar, fallar ---------- */
  function empezar(m, remoto, lider = null) { if (M) return; M = { m, k: -1, d: {}, lider }; P.historia.enCurso = m.id; rotulo(`Capítulo ${m.cap + 1} · ${CAPITULOS[m.cap]}`, m.n); sonido('meta'); if (!remoto) H.red?.mision({ ev: 'empieza', m: m.id }); cine = { tipo: 'grua', t: 0, dur: 3, fin: () => sigue() }; document.body.classList.add('cine'); }
  /** Sigue al paso siguiente, o salta al que ya ha llegado un amigo mientras veías la escena. */
  function sigue() { if (!M) return; if (M.pend !== undefined && M.pend >= M.k + 1) irA(M.pend); else avanzar(); }
  function irA(k) { if (!M) return; delete M.pend; dlg.classList.remove('ver'); cola = []; alAcabar = null; quitaActores(); plano = null; if (!cine) document.body.classList.remove('cine'); M.k = k - 1; avanzar(true); }
  /** Salta a un paso y se lo dice a los amigos (ramas: atrapar a alguien antes de tiempo). */
  function saltaA(k) { if (!M) return; limpiar(); M.k = k - 1; avanzar(); }
  function avanzar(remoto) {
    limpiar(); if (!M) return; delete M.pend; M.k++; M.d = {}; const s = paso();
    if (!s) return completar(remoto);
    if (!remoto) H.red?.mision({ ev: 'paso', m: M.m.id, k: M.k });
    if (s.lim) M.d.lim = s.lim;
    if (s.t === 'hablar') { hablar(s.l, () => sigue(), s.tel); return; }
    if (s.t === 'accion') { s.f(H); avanzar(); return; }
    if (s.t === 'llamada') { llamada(s.l); avanzar(); return; }
    if (s.t === 'pelea') M.d.pend = true;
    if (s.t === 'recoger') { bolsa.position.set(s.x, .5, s.z); bolsa.visible = true; }
    if (s.t === 'llevar') M.d.lim = s.seg;
    if (s.t === 'perseguir' || s.t === 'seguir') { const [x, z] = s.ruta[0], [x2, z2] = s.ruta[1]; const c = H.coches.nuevo(x, z, Math.atan2(x2 - x, z2 - z), s.color, false, s.tipo || 0); c.max = s.vel; c.objetivo = true; c.ocupado = true; M.d.coche = c; M.d.i = 1; M.d.lejos = 0; M.d.cerca = 0; M.d.golpeT = 0; M.d.danoVisto = 0;
      if (s.nombre) { const et = document.createElement('div'); et.className = 'barraJefe'; et.innerHTML = `<b>${s.nombre}</b><i></i>`; document.body.append(et); M.d.barra = et; } }
    if (s.t === 'carrera') { M.d.i = 0; M.d.lim = s.seg; }
    if (s.t === 'estrellas') { if (P.estrellas < s.n) H.crimen.subir(s.n - P.estrellas, 'Te busca la policía'); }
    if (s.t === 'mantener') M.d.t = 0;
    if (s.t === 'atrapar') { const p = H.persona(LOOK[s.quien] || { arriba: 'sudadera', ropa: 0x6a8a3a, peinado: 'gorra' }); const [x, z] = s.ruta[0]; p.g.position.set(x, .15, z); escena.add(p.g); M.d.p = p; M.d.x = x; M.d.z = z; M.d.r = 0; M.d.v = 0; M.d.i = 1; M.d.f = 0; }
    if (s.t === 'perseguir' || s.t === 'seguir' || s.t === 'atrapar') { M.d.sinObj = 0; M.d.simT = 0; M.d.envT = 0; }
  }
  function limpiar() { marca.visible = false; arco.visible = false; bolsa.visible = false; if (!M) return; const d = M.d; if (d.coche && !d.coche.quemado) { H.coches.quitar(d.coche); } else if (d.coche) d.coche.ocupado = false; d.barra?.remove(); if (d.p) escena.remove(d.p.g); }
  function completar(remoto) { const m = M.m; limpiar(); cortaEscena(); P.historia.hechas[m.id] = 1; recien = { id: m.id, t: performance.now() }; delete P.historia.enCurso; M = null; if (m.premio) cobrar(m.premio, 'Misión'); rotulo('MISIÓN SUPERADA', m.n + (m.premio ? ` · +${euros(m.premio)}` : ''), 'bien'); sonido('premio'); cine = { tipo: 'orbita', t: 0, dur: 3.2 }; document.body.classList.add('cine'); if (!remoto) H.red?.mision({ ev: 'fin', m: m.id, premio: m.premio });
    H.red?.hito?.(`ha superado la misión «${m.n}»`);
    if (!siguiente()) setTimeout(() => creditos(), 2500); else { const n = siguiente(); setTimeout(() => aviso(`Siguiente misión: <b>${n.n}</b>${n.cap !== m.cap ? ` · empieza el capítulo ${n.cap + 1}` : ''}. Sigue el rombo.`, 4), 4200); } }
  function fallar(motivo, remoto) { if (!M) return; const m = M.m; limpiar(); H.armas.quitarEnemigos(); M = null; delete P.historia.enCurso; cortaEscena(); rotulo('MISIÓN FALLIDA', motivo, 'mal'); sonido('mal'); if (!remoto) H.red?.mision({ ev: 'falla', m: m.id, txt: motivo }); }
  function creditos() { const r = $('rotulo'); r.className = 'fin'; r.innerHTML = `<small>FIN DEL MODO HISTORIA</small><b>LA MOVIDA</b><p>La ciudad es tuya. Sigue jugando: negocio, fiesta, casino, coches y tus amigos.</p>`; void r.offsetWidth; r.classList.add('ver'); sonido('gordo'); setTimeout(() => r.classList.remove('ver'), 9000); P.historia.fin = 1; }

  /* ---------- en grupo: el coche y el que huye los mueve uno solo ---------- */
  // Quien empezó la misión (M.lider = null en su pantalla) simula el coche de perseguir/seguir y al que huye en atrapar, y manda
  // su posición 8 veces por segundo (ev 'obj'). Los demás solo la interpolan. Si deja de llegar (se ha ido), lo simula el que recibía.
  const miId = () => H.red?.id || '';
  /** Las posiciones de todos los jugadores (yo y los amigos de la sala) para medir distancias de grupo. */
  function jugadores() { const L = [[jx(), jz()]]; for (const a of H.red?.otros?.values?.() || []) L.push(a.coche ? [a.cx, a.cz] : [a.x, a.z]); return L; }
  const distGrupo = (x, z) => Math.min(...jugadores().map(([a, b]) => Math.hypot(a - x, b - z)));
  function mandaObj(d, dt, x, z, r, v) { d.simT += dt; d.envT -= dt; if (d.envT > 0) return; d.envT = .125;
    H.red?.mision({ ev: 'obj', m: M.m.id, k: M.k, x: +x.toFixed(1), z: +z.toFixed(1), r: +r.toFixed(2), v: +v.toFixed(1), i: d.i, e: +d.simT.toFixed(1) }); }
  /** Sin noticias del líder en 2,5 s (o se ha ido de la sala): lo simulo yo desde donde estaba. */
  function sinLider(d, dt) { d.sinObj += dt; const otros = H.red?.otros; if (otros?.has(M.lider)) M.visto = true; if (d.sinObj > 2.5 || (M.visto && !otros?.has(M.lider))) { M.visto = false; M.lider = null; d.simT = 0; d.sinObj = 0; return true; } return false; }
  /** Posición recibida, adelantada por lo que ha tardado en llegar. */
  function objetivo(d) { const o = d.obj; if (!o) return null; const ade = Math.min(.4, (performance.now() - o.t) / 1000); return { x: o.x + Math.sin(o.r) * o.v * ade, z: o.z + Math.cos(o.r) * o.v * ade, r: o.r, v: o.v }; }
  function interpolaCoche(c, d, dt) { const o = objetivo(d); if (!o) return; const q = Math.min(1, dt * 8); if (Math.hypot(o.x - c.x, o.z - c.z) > 12) { c.x = o.x; c.z = o.z; c.r = o.r; }
    c.x += (o.x - c.x) * q; c.z += (o.z - c.z) * q; let dr = o.r - c.r; dr = (dr + Math.PI * 3) % (Math.PI * 2) - Math.PI; c.r += dr * q; c.rueda += o.v * dt / .34; c.v = o.v;
    c.g.position.set(c.x, 0, c.z); c.g.rotation.y = c.r; for (const w of c.ruedas || []) w.rotation.x = c.rueda; }

  /* ---------- conducir coches de misión por una ruta ---------- */
  const angulo = (a) => ((a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  /** Lleva el coche por la ruta: frena antes de las curvas (sin freno de mano, que derrapa) y se desatasca marcha atrás;
   *  si lleva mucho rato atascado, reaparece en el último punto de la ruta. Devuelve true al llegar al final (sin bucle). */
  function conducir(c, ruta, d, dt, bucle) { if (d.i >= ruta.length) { if (!bucle) return true; d.i = bucle; } const [tx, tz] = ruta[d.i], dx = tx - c.x, dz = tz - c.z, dist = Math.hypot(dx, dz); if (dist < 5) { d.i++; return false; }
    const dif = angulo(Math.atan2(dx, dz) - c.r), sig = ruta[d.i + 1] || (bucle ? ruta[bucle] : null), max = c.max || 18; let quiere = max;
    if (sig) { const giro = Math.abs(angulo(Math.atan2(sig[0] - tx, sig[1] - tz) - Math.atan2(dx, dz))); if (giro > .5 && dist < 32) quiere = Math.max(8, max * Math.max(dist - 4, 0) / 28); }
    if (Math.abs(dif) > .6) quiere = Math.min(quiere, 7);
    const atras = d.atras > 0; if (atras) d.atras -= dt;
    const g = H.coches.mover(c, dt, atras ? -1 : c.v > quiere + 1.5 ? -1 : c.v < quiere ? 1 : 0, atras ? -Math.sign(dif || 1) : Math.max(-1, Math.min(1, dif * 2.2)), false);
    if (g > 3 || (Math.abs(c.v) < .6 && !atras && (d.quieto = (d.quieto || 0) + dt) > 1)) { d.atras = 1.1; d.quieto = 0; }
    d.trabado = Math.abs(c.v) < 2 ? (d.trabado || 0) + dt : 0;
    if (d.trabado > 5) { const [px, pz] = ruta[Math.max(0, d.i - 1)]; if (Math.hypot(px - J.x, pz - J.z) > 25) { c.x = px; c.z = pz; c.r = Math.atan2(tx - px, tz - pz); c.v = 4; d.atras = 0; } d.trabado = 0; }
    return false; }

  /* ---------- cada cuadro ---------- */
  // La cámara de cine siempre va con corte: juego.js pone cada cuadro la cámara normal y solo lerpa desde ella, así que sin corte
  // el plano se quedaría casi en la cabeza del jugador. Los movimientos (grúa, órbita, deriva) ya son suaves por sí solos.
  function actualizar(dt, t) {
    cineCam = null;
    if (cine) { cine.t += dt; const k = Math.min(1, cine.t / cine.dur), e = k * k * (3 - 2 * k), yaw = J.coche ? J.coche.r + Math.PI : J.yaw, bx = Math.sin(yaw), bz = Math.cos(yaw), yo = new THREE.Vector3(jx(), J.y + 1.2, jz());
      if (cine.tipo === 'grua') cineCam = { pos: yo.clone().add(new THREE.Vector3(bx * (12 - 9 * e) + Math.cos(yaw) * 4 * (1 - e), 16 - 13.5 * e, bz * (12 - 9 * e) - Math.sin(yaw) * 4 * (1 - e))), mira: yo.clone().setY(1.2 + .3 * e), corte: true };
      else { const a = yaw + e * Math.PI * 1.2; cineCam = { pos: yo.clone().add(new THREE.Vector3(Math.sin(a) * 4.5, 1.2 + e * 1.5, Math.cos(a) * 4.5)), mira: yo.clone(), corte: true }; }
      if (cine.t >= cine.dur) { const f = cine.fin; cine = null; if (!dlg.classList.contains('ver')) document.body.classList.remove('cine'); f?.(); } }
    else if (plano && dlg.classList.contains('ver')) { plano.t += dt; cineCam = { pos: plano.pos.clone().addScaledVector(plano.deriva, plano.t), mira: plano.mira, corte: true }; }
    for (const a of actores) { a.p.animar(0, 0, 0, t); if (a.q === hablaQ) { a.p.bD.hombro.rotation.x = -.5 + Math.sin(t * 5) * .25; a.p.bD.codo.rotation.x = -.9; a.p.cabeza.rotation.x = Math.sin(t * 7) * .05; } }
    if (dlg.classList.contains('ver')) { lineaT -= dt; if (lineaT <= 0) otra(); }
    { const dm = Math.hypot(marca.position.x - J.x, marca.position.z - J.z), dentro = P.zona !== 'calle'; marca.scale.set(dentro ? .4 : 1, dentro ? .45 : 1, dentro ? .4 : 1); marca.position.y = dentro ? 1.15 : 2.5; marca.material.opacity = Math.max(.12, Math.min(1, (dm - 1) / (dentro ? 5 : 8))); }
    marca.rotation.y += dt; arco.rotation.y += dt * .5; bolsa.rotation.y += dt * 2;
    const sig = siguiente();
    if (!M) { // marcador de la siguiente misión
      const ok = sig && (sig.zona || 'calle') === P.zona; marca.visible = !!ok; if (ok) { marca.position.set(sig.x, P.zona !== 'calle' ? 1.15 : 2.5, sig.z); marca.material.color.setHex(0xffffff); if (Math.hypot(sig.x - J.x, sig.z - J.z) < 1.7 && !J.tercera) marca.visible = false; }
      return; }
    const s = paso(); if (!s || dlg.classList.contains('ver')) return; const d = M.d, enZona = (s.zona || 'calle') === P.zona, dist = s.x !== undefined ? Math.hypot(s.x - J.x, s.z - J.z) : 0;
    if (s.lim && s.t !== 'llevar' && s.t !== 'carrera') { d.lim -= dt; if (d.lim <= 0) { fallar(s.limTxt || 'Se acabó el tiempo'); return; } }
    marca.visible = s.x !== undefined && enZona && !['pelea', 'perseguir', 'seguir', 'atrapar', 'carrera'].includes(s.t); if (marca.visible) { marca.position.set(s.x, P.zona !== 'calle' ? 1.15 : 2.5, s.z); if (Math.hypot(s.x - J.x, s.z - J.z) < 1.7 && !J.tercera) marca.visible = false; }
    if (s.t === 'ir') { if (enZona && dist < (s.r || 3) && (!s.coche || J.coche)) { if (s.limpio && P.estrellas) { if (!d.avisado) { aviso('¡Te sigue la policía! Pierde las estrellas antes.', 2.5, 'mal'); d.avisado = 1; } } else avanzar(); } }
    if (s.t === 'cond' && s.ok(H)) avanzar();
    if (s.t === 'hora' && entreHoras(s.a, s.b)) avanzar();
    if (s.t === 'recoger' && enZona && dist < 1.8 && !J.coche) { sonido('dinero'); if (s.dinero) cobrar(entre(800, 1500), 'Bolsa'); avanzar(); }
    if (s.t === 'llevar') { d.lim -= dt; if (enZona && dist < 3.5) avanzar(); else if (d.lim <= 0) fallar('Has tardado demasiado'); }
    if (s.t === 'pelea') { if (d.pend && (s.zona || 'calle') === P.zona && Math.hypot(s.x - J.x, s.z - J.z) < 70) { d.pend = false; d.enem = s.enem.map((e, i) => { const q = H.armas.enemigo({ ...e, x: e.x ?? s.x + e.dx, z: e.z ?? s.z + e.dz }); q.zona = s.zona; q.k = i; q.mision = true; if (e.arriba) q.p.A.arriba = e.arriba; return q; }); H.red?.mision({ ev: 'pelea', m: M.m.id, k: M.k, x: s.x, z: s.z }); }
      if (d.enem && d.enem.every((e) => e.vida <= 0)) avanzar(); }
    if (s.t === 'perseguir') { const c = d.coche, yoSimulo = !M.lider || sinLider(d, dt);
      if (yoSimulo) { conducir(c, s.ruta, d, dt, s.bucle || 1); mandaObj(d, dt, c.x, c.z, c.r, c.v); } else interpolaCoche(c, d, dt);
      const dc = Math.hypot(c.x - J.x, c.z - J.z); d.golpeT -= dt;
      if (J.coche && dc < 3.6 && d.golpeT <= 0 && Math.abs(J.coche.v - c.v) + Math.abs(J.coche.v) * .5 > 7) { c.dano = (c.dano || 0) + 22 + Math.abs(J.coche.v); d.golpeT = .5; sonido('golpe'); if (yoSimulo) c.v *= .6; }
      // todo el daño que le hago yo (golpes y tiros) se lo cuento a los demás
      if ((c.dano || 0) > d.danoVisto) { H.red?.mision({ ev: 'dano', m: M.m.id, k: M.k, v: Math.round((c.dano - d.danoVisto) * 10) / 10 }); d.danoVisto = c.dano; }
      if (d.barra) { const v = new THREE.Vector3(c.x, 2.4, c.z).project(H.cam); const ver = v.z < 1 && dc < 80; d.barra.style.display = ver ? '' : 'none'; if (ver) { d.barra.style.transform = `translate(${(v.x * .5 + .5) * innerWidth - 60}px,${(-v.y * .5 + .5) * innerHeight}px)`; d.barra.lastChild.style.width = Math.max(0, 100 - (c.dano || 0) / s.vida * 100) + '%'; } }
      if ((c.dano || 0) >= s.vida || c.quemado) { if (!c.quemado) H.armas.quemar(c); avanzar(); return; }
      if (yoSimulo) { d.lejos = distGrupo(c.x, c.z) > 120 ? d.lejos + dt : 0; if (d.lejos > 6) fallar('Se te ha escapado'); } }
    if (s.t === 'seguir') { const c = d.coche, yoSimulo = !M.lider || sinLider(d, dt);
      if (!yoSimulo) { interpolaCoche(c, d, dt); return; }
      const llega = conducir(c, s.ruta, d, dt, 0); mandaObj(d, dt, c.x, c.z, c.r, c.v); if (llega) { c.v *= .8; avanzar(); return; }
      // te ve cualquiera que se acerque; lo perdéis si estáis todos lejos
      const dc = distGrupo(c.x, c.z); d.lejos = dc > s.max ? d.lejos + dt : 0; d.cerca = dc < s.min ? d.cerca + dt : Math.max(0, d.cerca - dt); if (d.lejos > 7) fallar('Lo has perdido'); if (d.cerca > 2.5) fallar('Te ha visto'); }
    if (s.t === 'carrera') { d.lim -= dt; const [x, z] = s.puntos[d.i]; arco.visible = P.zona === 'calle'; arco.position.set(x, 3.2, z); const [nx, nz] = s.puntos[d.i + 1] || s.puntos[d.i]; arco.rotation.y = Math.atan2(nx - x, nz - z) + Math.PI / 2;
      if (Math.hypot(x - J.x, z - J.z) < 5.5) { d.i++; sonido('tic'); if (d.i >= s.puntos.length) { avanzar(); return; } } if (d.lim <= 0) fallar('Se acabó el tiempo'); }
    if (s.t === 'estrellas' && P.estrellas === 0) avanzar();
    if (s.t === 'mantener') { if (enZona && dist < 2.6) { d.t += dt; if (Math.random() < dt * 2) sonido('tic'); if (d.t >= s.seg) avanzar(); } }
    if (s.t === 'atrapar') { const p = d.p, yoSimulo = !M.lider || sinLider(d, dt);
      if (yoSimulo) { const [tx, tz] = s.ruta[Math.min(d.i, s.ruta.length - 1)], dx = tx - d.x, dz = tz - d.z, dd = Math.hypot(dx, dz), dg = distGrupo(d.x, d.z);
        const vel = dg < 4 ? s.vel * 1.08 : dg > 25 ? s.vel * .6 : s.vel; if (dd < 1) { d.i++; d.v = 0; } else { d.x += dx / dd * vel * dt; d.z += dz / dd * vel * dt; d.r = Math.atan2(dx, dz); d.v = vel; }
        mandaObj(d, dt, d.x, d.z, d.r, d.v);
        if (d.i >= s.ruta.length) { if (s.escapa) avanzar(); else fallar(s.escTxt || 'Se ha escapado'); return; }
        if (dg > 80) { fallar(s.escTxt || 'Se ha escapado'); return; } }
      else { const o = objetivo(d); if (o) { const q = Math.min(1, dt * 8); if (Math.hypot(o.x - d.x, o.z - d.z) > 8) { d.x = o.x; d.z = o.z; } d.x += (o.x - d.x) * q; d.z += (o.z - d.z) * q; d.r = o.r; d.v = o.v; } }
      d.f += dt * d.v * 1.6; p.g.position.set(d.x, .1, d.z); p.g.rotation.y = d.r; p.animar(d.f, Math.min(1, d.v / 4), 0, t);
      // le pilla cualquiera: el que llega primero avisa a los demás
      if (Math.hypot(d.x - jx(), d.z - jz()) < 1.6) { if (s.pillado !== undefined) saltaA(s.pillado); else avanzar(); return; } }
  }

  return { MISIONES, actualizar, fallar, hablar,
    get activa() { return M; },
    bloquea: () => dlg.classList.contains('ver') || !!cine,
    camara: () => cineCam,
    /** Texto del objetivo para la caja de abajo. */
    texto() { if (M) { const s = paso(); if (!s || s.t === 'hablar') return M.m.n; let x = s.txt || ''; if (s.t === 'llevar' || s.t === 'carrera' || s.lim) x += ` · ${Math.max(0, Math.ceil(M.d.lim))} s`; if (s.t === 'carrera') x += ` · arco ${M.d.i + 1}/${s.puntos.length}`; if (s.t === 'mantener') x += ` · ${Math.round(M.d.t / s.seg * 100)}%`; if (s.t === 'pelea' && M.d.enem) x += ` · quedan ${M.d.enem.filter((e) => e.vida > 0).length}`; return x; }
      const n = siguiente(); return n ? `Historia · ${n.n}: ve al marcador amarillo` : null; },
    titulo() { if (M) return `Capítulo ${M.m.cap + 1} · ${M.m.n}`; const n = siguiente(); return n ? `Capítulo ${n.cap + 1} · ${CAPITULOS[n.cap]}` : null; },
    destino() { if (M) { const s = paso(); if (!s) return null; const z = s.zona || 'calle'; if ((s.t === 'perseguir' || s.t === 'seguir') && M.d.coche) return { x: M.d.coche.x, z: M.d.coche.z, zona: 'calle' }; if (s.t === 'atrapar' && M.d.p) return { x: M.d.x, z: M.d.z, zona: 'calle' }; if (s.t === 'carrera') { const [x, zz] = s.puntos[M.d.i]; return { x, z: zz, zona: 'calle' }; } if (s.t === 'pelea' && M.d.enem) { const e = M.d.enem.find((q) => q.vida > 0); return e ? { x: e.x, z: e.z, zona: z } : null; } return s.x !== undefined ? { x: s.x, z: s.z, zona: z } : null; }
      const n = siguiente(); return n ? { x: n.x, z: n.z, zona: n.zona || 'calle' } : null; },
    /** Punto para empezar la siguiente misión (tecla E). */
    sitios() { if (M) return []; const n = siguiente(); if (!n) return []; return [{ zona: n.zona || 'calle', x: n.x, z: n.z, r: 2.6, txt: () => `Misión: ${n.n}`, sub: () => `Capítulo ${n.cap + 1} · ${CAPITULOS[n.cap]}`, usar: () => empezar(n) }]; },
    empezar, siguiente,
    /** Mensajes de misión de los amigos. */
    deAmigo(id, nombre, d, a) {
      const m = MISIONES.find((q) => q.id === d.m); if (!m) return; const cerca = a && Math.hypot(a.x - J.x, a.z - J.z) < 80;
      const misma = M && M.m.id === d.m;
      if (d.ev === 'empieza') { if (!M) { empezar(m, true, id); aviso(`<b>${nombre}</b> ha empezado «${m.n}». Vais juntos.`, 4, 'fiesta'); } else aviso(`<b>${nombre}</b> empieza «${m.n}»`, 3, 'fiesta'); return; }
      if (d.ev === 'obj') { if (!misma || d.k !== M.k) return; const yo = !M.lider;
        // dos simulando a la vez (el líder volvió tarde, o dos tomaron el relevo): se queda el que lleva más tiempo; si empatan, el id menor
        if (yo) { const mio = M.d.simT || 0; if ((+d.e || 0) > mio + .3 || (Math.abs((+d.e || 0) - mio) <= .3 && id < miId())) M.lider = id; else return; }
        else if (M.lider !== id) M.lider = id;
        M.d.obj = { x: +d.x, z: +d.z, r: +d.r, v: +d.v, t: performance.now() }; M.d.sinObj = 0; if (d.i !== undefined) M.d.i = +d.i; return; }
      if (d.ev === 'paso' && misma) { if (d.k > M.k) { if (enEscena()) M.pend = Math.max(M.pend ?? -1, d.k); else irA(d.k); } return; }
      if (d.ev === 'dano' && misma && M.k === d.k && M.d.coche) { const v = +d.v || 0; M.d.coche.dano = (M.d.coche.dano || 0) + v; M.d.danoVisto += v; return; }
      // si un amigo la acaba mientras ves una escena, terminas de verla y sales con la misma celebración
      if (d.ev === 'fin' && misma) { if (enEscena()) M.pend = M.m.pasos.length; else completar(true); return; }
      if (d.ev === 'falla' && misma) { fallar(`${nombre}: ${d.txt || 'se ha fallado'}`, true); return; }
      if (d.ev === 'pelea' && cerca && !M) { const s = m.pasos[d.k]; if (s && s.t === 'pelea' && (s.zona || 'calle') === P.zona) { s.enem.forEach((e, i) => { const q = H.armas.enemigo({ ...e, x: e.x ?? d.x + e.dx, z: e.z ?? d.z + e.dz }); q.zona = s.zona; q.k = i; q.de = id; q.mision = true; }); aviso(`Ayudas a <b>${nombre}</b>: ¡a por ellos!`, 2.5, 'fiesta'); } }
      if (d.ev === 'baja') { const e = H.armas.ENEM.find((q) => q.k === d.k && q.mision && q.vida > 0); if (e && e.vida > 0) H.armas.matar(e, false); }
      if (d.ev === 'fin') { if (cerca && d.premio && !(recien && recien.id === m.id && performance.now() - recien.t < 15000)) { const v = Math.round(d.premio * .4); cobrar(v, `Ayudando a ${nombre}`); aviso(`Has ayudado a <b>${nombre}</b> en «${m.n}»: +${euros(v)}`, 3.5, 'bien'); sonido('premio'); } for (const e of H.armas.ENEM.filter((q) => q.de === id)) H.armas.matar(e, false); }
      if (d.ev === 'falla') for (const e of H.armas.ENEM.filter((q) => q.de === id)) H.armas.matar(e, false);
    },
    /** Avísales a los amigos de que ha caído un enemigo de la misión. */
    baja(e) { if (!e.mision) return; H.red?.mision({ ev: 'baja', m: M?.m.id || 'llegada', k: e.k, de: e.de }); } };
}
