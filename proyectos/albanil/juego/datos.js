// Encargos, piezas y tienda. Todo lo que se puede ajustar sin tocar el motor.
export const PIEZAS = {
  adoquin:   { nom: 'adoquín', pl: 'adoquines', mw: .25, mh: .125, d: .06, j: .007, r: .007, tex: 'granito', cols: ['#8e8b86', '#a2583f', '#4a4b4f'], base: 'arena', fin: 'barrer arena', precio: 1.2 },
  taco:      { nom: 'adoquín', pl: 'adoquines', mw: .15, mh: .15, d: .06, j: .007, r: .009, tex: 'granito', cols: ['#9a978f', '#a34f35', '#3f4146'], base: 'arena', fin: 'barrer arena', precio: .9 },
  baldosa:   { nom: 'baldosa', pl: 'baldosas', mw: .4, mh: .4, d: .02, j: .006, r: .003, tex: 'barro', cols: ['#b9683f', '#d9c39a', '#6d4433'], base: 'cemento cola', fin: 'echar lechada', precio: 3, fragil: true },
  hidraulica:{ nom: 'baldosa', pl: 'baldosas', mw: .33, mh: .33, d: .02, j: .005, r: .002, tex: 'piedra', cols: ['#e6e0d2', '#2f4a57', '#a8432f'], base: 'cemento cola', fin: 'echar lechada', precio: 3.5, fragil: true },
  azulejo:   { nom: 'azulejo', pl: 'azulejos', mw: .2, mh: .2, d: .012, j: .004, r: .003, tex: 'esmalte', cols: ['#eef0ea', '#1f5aa6', '#e0a526'], base: 'cemento cola', fin: 'echar lechada', precio: 1.8, fragil: true },
  teselas:   { nom: 'tesela', pl: 'teselas', mw: .1, mh: .1, d: .01, j: .003, r: .002, tex: 'esmalte', cols: ['#eef0ea', '#e0a526', '#1f5aa6'], base: 'cemento cola', fin: 'echar lechada', precio: .8, fragil: true },
  malla:     { nom: 'malla', pl: 'mallas de acero', mw: .5, mh: .5, d: .012, j: .004, r: .002, tex: 'acero', cols: ['#7a5a46'], base: 'hormigón', fin: 'fratasar', precio: 4, horm: .1 },
  revoco:    { nom: 'malla de fibra', pl: 'mallas de fibra', mw: .5, mh: .5, d: .004, j: .004, r: .001, tex: 'acero', cols: ['#f2f4ee'], base: 'mortero', fin: 'pintar', precio: 2, horm: .02, pared: true },
  bloque:    { nom: 'bloque', pl: 'bloques', mw: .5, mh: .25, d: .24, j: .01, r: .008, tex: 'mortero', cols: ['#d8d5cc', '#c98a5e', '#8f8b82'], base: 'mortero', fin: 'repasar juntas', precio: 1.5, muro: true },
  teja:      { nom: 'teja', pl: 'tejas', mw: .24, mh: .36, d: .06, j: .004, r: .003, tex: 'arcilla', cols: ['#b9603a'], base: '', fin: '', precio: 1.4, fragil: true, curva: true },
  ladrillo:  { nom: 'ladrillo', pl: 'ladrillos', mw: .25, mh: .075, d: .115, j: .01, r: .004, tex: 'arcilla', cols: ['#a5492f', '#c98a5e', '#6e3527'], base: 'mortero', fin: 'repasar juntas', precio: .6, muro: true }
};
// sitios del pueblo donde se trabaja: x, z y giro del frente de trabajo; hasta dónde caben los encargos
export const SITIOS = {
  acera:   { x: 6, z: 4, g: 0, t: 'suelo', W: 2, H: 2, nom: 'la plaza' },
  jardin:  { x: -13, z: -9, g: 0, t: 'muro', W: 3, H: 12, nom: 'la calle del Olmo' },
  portal:  { x: -13, z: -16.45, g: 0, t: 'suelo', W: 1.7, H: 1, nom: 'la peluquería' },
  patio:   { x: 13, z: -10, g: 0, t: 'suelo', W: 3, H: 3, nom: 'el patio de Manuel' },
  alcorque:{ x: -7, z: -11.5, g: 0, t: 'muro', W: 1.5, H: 6, nom: 'el árbol de la plaza' },
  parque:  { x: -11, z: 12, g: 0, t: 'suelo', W: 2.5, H: 2.5, nom: 'el parque' },
  parada:  { x: 14.6, z: -2.2, g: 0, t: 'suelo', W: 2.5, H: 1.5, nom: 'la parada del autobús' },
  corral:  { x: -20, z: -2, g: 90, t: 'muro', W: 2, H: 12, nom: 'el corral de Paco' },
  cocina:  { x: 18, z: 12, g: 0, t: 'suelo', W: 3.4, H: 2.8, nom: 'la casa de Inés' },
  encimera:{ x: 17, z: 13.88, y: .92, g: 180, t: 'pared', W: 1.9, H: .8, nom: 'la cocina de Inés' },
  banco:   { x: -13.4, z: 14.7, g: 180, t: 'muro', W: 2.5, H: 8, nom: 'el parque' },
  olivo:   { x: -5, z: -4, g: 0, t: 'muro', W: 2, H: 12, nom: 'el olivo de la plaza' },
  garaje:  { x: 13, z: -15.1, g: 0, t: 'suelo', W: 2.75, H: 2, nom: 'el taller de Chema' },
  horno:   { x: 0, z: -16.16, y: .32, g: 0, t: 'pared', W: 3, H: 1.4, nom: 'la panadería' },
  torre:   { x: 20.4, z: 19.26, y: .75, g: 180, t: 'pared', W: 1.6, H: 1.2, nom: 'la torre de la iglesia' },
  escuela: { x: 21.5, z: -1, g: -90, t: 'muro', W: 3, H: 14, nom: 'la escuela' },
  terraza: { x: -24, z: 5.6, g: 90, t: 'suelo', W: 3.1, H: 1.7, nom: 'el bar de Paco' },
  talud:   { x: 9, z: 22.6, g: 180, t: 'muro', W: 3.5, H: 14, nom: 'la cuesta de la iglesia' },
  lenera:  { x: -26, z: 10.2, g: 0, t: 'suelo', W: 2.6, H: 2.1, nom: 'el huerto de Tomás' },
  solar:   { x: 28.6, z: 12.4, g: 180, t: 'suelo', W: 3, H: 3, nom: 'el solar de la iglesia' },
  huerta:  { x: -31, z: -22, g: 0, t: 'suelo', W: 3, H: 3, nom: 'la huerta de arriba' },
  fuente:  { x: 0, z: 9, g: 0, t: 'suelo', W: 2.6, H: 2.6, nom: 'la fuente' },
  abuelo:  { x: -16.5, z: 22.5, g: 180, t: 'suelo', W: 3, H: 1.7, nom: 'la casa de tu abuelo' },
  almacen: { x: 13.5, z: 27, y: .82, g: 90, t: 'pared', W: 4, H: 2, nom: 'el almacén' },
  bar:     { x: -28, z: -2, y: .82, g: 180, t: 'pared', W: 3.5, H: 2, nom: 'el bar de Paco' },
  mia1: { x: -14, z: -30.5, g: 0, t: 'suelo', W: 3, H: 3, nom: 'tu parcela 1' }, mia2: { x: -6.5, z: -30.5, g: 0, t: 'suelo', W: 3, H: 3, nom: 'tu parcela 2' }, mia3: { x: 11, z: -30.5, g: 0, t: 'suelo', W: 3, H: 3, nom: 'tu parcela 3' }, mia4: { x: 18.5, z: -30.5, g: 0, t: 'suelo', W: 3, H: 3, nom: 'tu parcela 4' }
};
// viejo: lo que hay antes de empezar. 'roto' piezas sueltas y hundidas, 'caido' un muro en el suelo, 'nada' tierra o pared sin tocar
export const ENCARGOS = [
  { id: 'e1', cap: 'Volver a empezar', tit: 'El bache de la plaza', cli: 'Rosa', de: 'Panadera', sit: 'acera', p: 'adoquin', pat: 'recta', viejo: 'roto', W: 1, H: .75, paga: 70, min: 5, hora: 10,
    txt: 'Ayer se me cayó el carro del pan en ese agujero. Saca las piedras rotas y déjalo plano, que es lo único que pido.', fin: 'Ya puedo pasar con el carro sin perder barras.' },
  { id: 'e2', tit: 'El murete del jardín', cli: 'Remedios', de: 'Vecina', sit: 'jardin', p: 'ladrillo', pat: 'muro', viejo: 'nada', W: 1.5, H: 5, paga: 95, min: 7, hora: 11,
    txt: 'El perro del vecino me pisa los geranios. Un murete bajito delante, con el ladrillo bien trabado, y se acabó.', fin: 'Mis geranios te lo agradecen. Y yo también.' },
  { id: 'n1', tit: 'El umbral de la peluquería', cli: 'Lola', de: 'Peluquera', sit: 'portal', p: 'baldosa', pat: 'recta', viejo: 'roto', W: 1.6, H: .8, paga: 90, min: 5, hora: 9,
    txt: 'Las clientas entran con los zapatos llenos de barro. Quita las baldosas partidas y ponme ocho nuevas delante de la puerta.', fin: 'Ni una huella en toda la mañana.' },
  { id: 'e3', tit: 'Baldosas para el patio', cli: 'Manuel', de: 'Jubilado', sit: 'patio', p: 'baldosa', pat: 'recta', viejo: 'nada', W: 2.2, H: 1.6, paga: 140, min: 8, hora: 13,
    txt: 'Quiero sacar la mesa sin que baile en la tierra. Barro cocido, como en casa de mi madre. En la última fila toca cortar.', fin: 'Huele a patio mojado. Lo has clavado.' },
  { id: 'n2', cap: 'El pueblo te mira', tit: 'Un alcorque para el árbol', cli: 'Nuria', de: 'Ayuntamiento', sit: 'alcorque', p: 'ladrillo', pat: 'cuadro', viejo: 'nada', W: 1.25, H: 3, paga: 130, min: 7, hora: 10,
    txt: 'Cada vez que riegan, el agua se va calle abajo. Rodea el tronco con tres hiladas y el agua se quedará donde hace falta.', fin: 'Hoy lo han regado y no ha salido ni una gota.' },
  { id: 'h1', tit: 'Tu primer hormigón', cli: 'Tomás', de: 'Pastor', sit: 'lenera', p: 'malla', pat: 'recta', viejo: 'nada', W: 2, H: 1.5, paga: 160, min: 8, hora: 10,
    txt: 'La leña apilada en la tierra se me pudre. Hazme una solera de hormigón: el encofrado ya te lo he clavado yo.', fin: 'Dura como una piedra y seca como un hueso.' },
  { id: 'e4', tit: 'Camino en espiga', cli: 'Nuria', de: 'Ayuntamiento', sit: 'parque', p: 'adoquin', pat: 'espiga', viejo: 'nada', W: 1.5, H: 1, paga: 170, min: 9, hora: 9,
    txt: 'Este tramo del parque se vuelve barro cada otoño. En espiga, que es lo que mejor aguanta el paso de los carritos.', fin: 'Ha pasado la inspección a la primera. Eso no pasa nunca.' },
  { id: 'r1', tit: 'La pared desconchada', cli: 'Amparo', de: 'Farmacéutica', sit: 'almacen', p: 'revoco', pat: 'recta', viejo: 'pared', tono: '#efe6d0', W: 2.5, H: 1.5, paga: 180, min: 10, hora: 11,
    txt: 'La pared del almacén se cae a trozos. Malla, mortero bien liso y una mano de pintura crema. Que parezca que me va bien.', fin: 'Ha entrado gente solo a preguntar quién me ha pintado.' },
  { id: 'n3', tit: 'La parada del autobús', cli: 'Eloy', de: 'Cartero', sit: 'parada', p: 'adoquin', pat: 'trabada', viejo: 'roto', W: 2, H: .875, paga: 185, min: 10, hora: 8,
    txt: 'Quien espera el autobús, espera en un charco. Levanta lo que hay suelto y ponlo a matajunta, que no se vuelva a abrir.', fin: 'Esta mañana llovía y nadie se ha subido al banco.' },
  { id: 'e5', tit: 'Una barbacoa para Paco', cli: 'Paco', de: 'Del bar', sit: 'corral', p: 'ladrillo', pat: 'barbacoa', viejo: 'nada', W: 1.25, H: 7, paga: 210, min: 12, hora: 17,
    txt: 'Tres lados de ladrillo y yo pongo la losa y la parrilla. El domingo vienen catorce, así que para el domingo.', fin: 'La primera chuleta es tuya.' },
  { id: 'e6', cap: 'Oficio fino', tit: 'Cocina a cuadros', cli: 'Inés', de: 'Recién mudada', sit: 'cocina', p: 'hidraulica', pat: 'recta', dib: 'ajedrez', viejo: 'roto', W: 2.31, H: 1.98, paga: 260, min: 12, hora: 12,
    txt: 'El suelo viejo está levantado. Blanco y azul, alternando, como un tablero. Si pones dos iguales juntas las veré toda la vida.', fin: 'Me he quedado un rato mirando el suelo. Es buena señal.' },
  { id: 'n4', tit: 'Azulejos tras la encimera', cli: 'Inés', de: 'Recién mudada', sit: 'encimera', p: 'azulejo', pat: 'trabada', viejo: 'nada', W: 1.8, H: .6, paga: 190, min: 8, hora: 13,
    txt: 'El suelo quedó tan bien que ahora la pared da pena. Salpica todo al cocinar. Azulejo blanco, a matajunta, y se limpia con un trapo.', fin: 'He frito huevos solo para poder limpiarlo.' },
  { id: 'n5', tit: 'Un banco de obra', cli: 'Amparo', de: 'Farmacéutica', sit: 'banco', p: 'ladrillo', pat: 'muro', viejo: 'nada', W: 2, H: 6, paga: 210, min: 10, hora: 18,
    txt: 'Mis clientes mayores no llegan de un tirón a la farmacia. Un banco de ladrillo a la sombra, y la losa de sentarse la traigo yo.', fin: 'Se han sentado tres a la vez. Dicen que falta un cojín.' },
  { id: 'e7', tit: 'El olivo de la plaza', cli: 'Nuria', de: 'Ayuntamiento', sit: 'olivo', p: 'ladrillo', pat: 'cuadro', viejo: 'nada', W: 1.75, H: 5, paga: 290, min: 14, hora: 16,
    txt: 'El olivo tiene más años que el pueblo y los coches le rozan el tronco. Una jardinera cuadrada, con las esquinas bien trabadas.', fin: 'La gente ya se sienta en el borde. Misión cumplida.' },
  { id: 'n6', tit: 'La entrada del taller', cli: 'Chema', de: 'Mecánico', sit: 'garaje', p: 'adoquin', pat: 'cesta', viejo: 'roto', W: 2, H: 1.5, paga: 300, min: 14, hora: 9,
    txt: 'Los coches entran dando saltos y salen con otra avería. No me quejo, pero ya me da vergüenza. En damero, que reparte el peso.', fin: 'Ha entrado una furgoneta y no ha sonado ni un tornillo.' },
  { id: 'e8', cap: 'Lo que se ve de lejos', tit: 'La fachada de la panadería', cli: 'Rosa', de: 'Panadera', sit: 'horno', p: 'azulejo', pat: 'recta', dib: 'greca', viejo: 'nada', W: 2.4, H: 1, paga: 320, min: 12, hora: 11,
    txt: 'La humedad se come la cal cada invierno. Un zócalo de azulejo con cenefa azul y amarilla, y no la vuelvo a pintar.', fin: 'Hoy se han hecho más fotos a la pared que al pan.' },
  { id: 'e9', tit: 'El muro de la escuela', cli: 'Don Julián', de: 'Director', sit: 'escuela', p: 'ladrillo', pat: 'muro', dib: 'franjas', viejo: 'caido', W: 2.5, H: 10, paga: 380, min: 18, hora: 10,
    txt: 'El temporal tumbó el muro y los balones acaban en la carretera. Retira los cascotes y levántalo a plomo, con dos franjas claras.', fin: 'Tres alumnos dicen que quieren ser albañiles.' },
  { id: 'r2', tit: 'El bar, de amarillo', cli: 'Paco', de: 'Del bar', sit: 'bar', p: 'revoco', pat: 'recta', viejo: 'pared', tono: '#d9a336', W: 3, H: 2, paga: 330, min: 14, hora: 17,
    txt: 'Antes de estrenar terraza quiero la pared nueva. Enfoscada como Dios manda y amarilla, que se vea desde la carretera.', fin: 'Un turista ha frenado el coche. Objetivo cumplido.' },
  { id: 'n7', tit: 'La terraza del bar', cli: 'Paco', de: 'Del bar', sit: 'terraza', p: 'hidraulica', pat: 'recta', dib: 'cenefa', viejo: 'nada', W: 2.97, H: 1.65, paga: 370, min: 13, hora: 13,
    txt: 'Llega el buen tiempo y las mesas cojean en la tierra. Suelo claro con un marco rojo alrededor, que se vea desde la plaza.', fin: 'Lleno el primer día. Han pedido hasta los que venían a mirar.' },
  { id: 'n8', tit: 'El sol de la torre', cli: 'Vega', de: 'Pintora', sit: 'torre', p: 'teselas', pat: 'recta', dib: 'sol', viejo: 'nada', W: 1.1, H: 1.1, paga: 420, min: 16, hora: 17,
    txt: 'El reloj de la torre se paró hace años. Mientras no lo arreglen, que haya un sol en su pared. Yo lo dibujo y tú lo pones.', fin: 'Al atardecer brilla más que el de verdad.' },
  { id: 'n9', tit: 'El muro de la cuesta', cli: 'Tomás', de: 'Pastor', sit: 'talud', p: 'ladrillo', pat: 'muro', viejo: 'caido', W: 3, H: 11, paga: 480, min: 20, hora: 9,
    txt: 'Cuando llueve fuerte, la tierra baja y corta la calle. Aquí hubo un muro. Quita lo que queda y hazlo como para que aguante cien años.', fin: 'Anoche cayó una buena. La calle, seca.' },
  { id: 'c1', cap: 'Levantar casas', tit: 'Una caseta para el huerto', cli: 'Tomás', de: 'Pastor', sit: 'huerta', viejo: 'nada', paga: 900, min: 45, hora: 10, etapas: 'casa', c: 0,
    txt: 'Guardo las herramientas bajo un plástico. Necesito cuatro paredes, una puerta, una ventana y un tejado que no gotee.', fin: 'He dormido la siesta dentro. No pienso volver a la otra casa.' },
  { id: 'c2', tit: 'La casa de Eloy', cli: 'Eloy', de: 'Cartero', sit: 'solar', viejo: 'nada', paga: 1200, min: 50, hora: 16, etapas: 'casa', c: 1,
    txt: 'Llevo veinte años repartiendo cartas a casas de otros. Este solar es mío. Empieza por los cimientos y acaba por las tejas.', fin: 'Mañana me escribo una carta, solo para poder recibirla.' },
  { id: 'e10', cap: 'Maestro', tit: 'La estrella de la fuente', cli: 'Nuria', de: 'Ayuntamiento', sit: 'fuente', p: 'taco', pat: 'recta', dib: 'estrella', viejo: 'roto', W: 1.95, H: 1.95, paga: 560, min: 22, hora: 18,
    txt: 'Es el centro del pueblo y está hecho un cristo. Una estrella de adoquín en tres colores, para la inauguración de esta noche.', fin: 'Han puesto una placa con tu nombre. Al final te quedas, ¿verdad?' },
  { id: 'n10', tit: 'La casa de tu abuelo', cli: 'Remedios', de: 'Vecina', sit: 'abuelo', p: 'baldosa', pat: 'recta', libre: true, dib: 'libre', viejo: 'roto', W: 2.8, H: 1.6, paga: 50, min: 14, hora: 18,
    txt: 'Tu abuelo me dejó la llave. «Dásela cuando haya arreglado lo de los demás», me dijo. El dibujo del suelo lo eliges tú.', fin: 'Se habría sentado aquí toda la tarde. Bienvenido a casa.' }
];
// una casa son varias obras seguidas en el mismo sitio
export function etapas(d) { return d.etapas !== 'casa' ? [d] : [
  { ...d, tit: 'Solera de hormigón', p: 'malla', pat: 'recta', W: 3, H: 2.5, et: 0 },
  { ...d, tit: 'Paredes', p: 'bloque', pat: 'casa', W: 2.5, D: 2, H: 9, et: 1, col: d.c, y: .1 },
  { ...d, tit: 'Tejado', p: 'teja', pat: 'tejado', W: 2.88, H: 2.52, et: 2, y: .1 }
].map((e, i, a) => ({ ...e, etapas: undefined, n: a.length, casa: true })); }
export const RECETAS = { mortero: { arena: 4, cemento: 1, agua: 1 }, 'hormigón': { grava: 3, arena: 2, cemento: 1, agua: 1 }, 'cemento cola': { cola: 2, agua: 1 } };
export const PASOS = P => P.pared ? ['Pega la malla de fibra', 'Extiende el mortero por toda la pared', 'Pasa la regla para dejarlo liso', 'Píntala con el rodillo'] : P.horm ? ['Coloca la malla de acero sobre los separadores', 'Vierte el hormigón hasta el borde', 'Pasa la regla para dejarlo a nivel', 'Fratasa la superficie'] : P.curva ? ['Sube al andamio', 'Coloca las tejas de abajo arriba', 'Asiéntalas con un golpe suave'] : P.muro ? ['Extiende mortero sobre la hilada', 'Coloca el ladrillo siguiendo la cuerda', 'Golpéalo hasta dejarlo a nivel', 'Repasa las juntas'] : P.base === 'arena' ? ['Reparte la cama de arena', 'Coloca los adoquines', 'Nivélalos con la maza', 'Barre arena para sellar las juntas'] : ['Extiende el cemento cola', 'Coloca las piezas', 'Asiéntalas a golpes suaves', 'Rellena las juntas con lechada'];
export const TIENDA = [
  { id: 'cuerda', nom: 'Cuerda y crucetas', txt: 'Las piezas quedan el doble de alineadas.', p: 80 },
  { id: 'botas', nom: 'Botas ligeras', txt: 'Andas más deprisa por la obra.', p: 60 },
  { id: 'carretilla', nom: 'Carretilla', txt: 'Llevas 30 piezas en vez de 10.', p: 120 },
  { id: 'cubo', nom: 'Cubo de obra grande', txt: 'Material para tres veces más superficie.', p: 110 },
  { id: 'grande', nom: 'Hormigonera grande', txt: 'Cada amasada cunde el doble.', p: 260 },
  { id: 'radial', nom: 'Radial con guía', txt: 'La marca de corte va la mitad de rápido.', p: 180 },
  { id: 'maza', nom: 'Maza de nailon', txt: 'Golpe medido: no hunde las piezas que ya están a nivel.', p: 220 },
  { id: 'placa', nom: 'Placa vibrante', txt: 'Nivela de una pasada varios adoquines.', p: 340 }
];
export const RANGOS = ['Peón', 'Ayudante', 'Oficial de segunda', 'Oficial de primera', 'Encargado', 'Maestro de obra'];
export const rango = xp => Math.min(RANGOS.length - 1, Math.floor(Math.sqrt(xp / 60)));
export const xpDe = n => n * n * 60;
// color de cada pieza según el dibujo: c, f columna y fila; n, m totales
export function dibujo(dib, c, f, n, m) {
  if (dib === 'ajedrez') return (c + f) % 2;
  if (dib === 'libre') return (c + f * 2) % 3;
  if (dib === 'franjas') return f === 3 || f === 7 ? 1 : 0;
  if (dib === 'greca') return f === m - 1 ? 1 : f === m - 2 ? ((c % 4 === 1 || c % 4 === 2) ? 2 : 1) : 0;
  if (dib === 'cenefa') return c === 0 || f === 0 || c === n - 1 || f === m - 1 ? 2 : 0;
  if (dib === 'sol') { const x = c - (n - 1) / 2, y = f - (m - 1) / 2, r = Math.hypot(x, y), a = Math.atan2(y, x), k = Math.abs(((a / (Math.PI / 4)) % 1 + 1) % 1 - .5) * 2; return r < 2.6 || (r < 5.4 && k > .62 && r > 3.2) || (r >= 3.2 && r < 5.8 && (Math.abs(x) < .6 || Math.abs(y) < .6)) ? 1 : 2; }
  if (dib === 'estrella') { const x = c - (n - 1) / 2, y = f - (m - 1) / 2, a = Math.max(Math.abs(x), Math.abs(y)), b = Math.min(Math.abs(x), Math.abs(y)); return a > 5.5 ? 2 : a + b * 1.9 < 5.7 || (Math.abs(a - b) < .5 && a < 3.5) ? (a + b < 2.5 ? 2 : 1) : 0; }
  return 0;
}
// trabajos sueltos del tablón: distintos cada vez que se entrega uno
const GENTE = [['Lola', 'Peluquera'], ['Chema', 'Mecánico'], ['Amparo', 'Farmacéutica'], ['Tomás', 'Pastor'], ['Vega', 'Pintora'], ['Eloy', 'Cartero'], ['Remedios', 'Vecina'], ['Manuel', 'Jubilado']];
const PLANTILLAS = [
  { sit: 'almacen', p: 'revoco', pat: ['recta'], viejo: 'pared', tonos: ['#efe6d0', '#c96f4a', '#8fb0b8', '#d9a336'], W: [2, 3.5], H: [1.5, 2], q: .5, op: [['Cambio de color', 'El color del año pasado ya no me gusta. Enfoscar y pintar, que se note que es nuevo.'], ['Una pared con humedad', 'Sale una mancha con forma de cabra. Tápala antes de que venga más gente a verla.']] },
  { sit: 'bar', p: 'revoco', pat: ['recta'], viejo: 'pared', tonos: ['#f1ead9', '#b9583c', '#7f9f86'], W: [2, 3], H: [1.5, 2], q: .5, op: [['Pintadas en el bar', 'Me han escrito «viva Lola» en la pared. Lola está encantada. Yo no.']] },
  { sit: 'lenera', p: 'malla', pat: ['recta'], viejo: 'nada', W: [1.5, 2.5], H: [1, 2], q: .5, op: [['Base para el depósito', 'El depósito de agua pesa mil kilos y se hunde. Necesita hormigón debajo.'], ['Suelo para el tractor', 'El tractor hace un hoyo cada invierno. Este año, hormigón.']] },
  { sit: 'acera', p: 'adoquin', pat: ['recta', 'trabada'], viejo: 'roto', W: [1, 2], H: [.75, 1.5], q: .25, op: [['Otro bache en la plaza', 'El camión del reparto ha vuelto a hundir la calle. Saca lo roto y déjalo plano.'], ['Una losa que se mueve', 'Mi madre tropezó ahí el martes. Antes de que caiga otro, arréglalo.']] },
  { sit: 'parque', p: 'adoquin', pat: ['cesta', 'espiga'], viejo: 'nada', W: [1, 2], H: [1, 2], q: .5, op: [['Otro tramo del camino', 'El camino se acaba a medias y luego todo es barro. Sigue tú.'], ['Suelo para la mesa de ajedrez', 'Los del ajedrez juegan con la mesa calzada. Un cuadro firme y ya.']] },
  { sit: 'parada', p: 'adoquin', pat: ['trabada', 'recta'], viejo: 'roto', W: [1.25, 2.25], H: [.75, 1.25], q: .25, op: [['Raíces en la parada', 'Las raíces del árbol han levantado el suelo. Hay que rehacer el trozo.']] },
  { sit: 'patio', p: 'baldosa', pat: ['recta', 'trabada'], viejo: 'roto', W: [1.6, 2.8], H: [1.2, 2.4], q: .4, op: [['El patio, otra vez', 'Le cayó una maceta encima y se partió medio suelo. La maceta está bien.'], ['Suelo para el gallinero', 'Con tierra no hay quien lo limpie. Baldosa y manguera.']] },
  { sit: 'portal', p: 'baldosa', pat: ['recta'], viejo: 'roto', W: [1.2, 1.6], H: [.8, .8], q: .4, op: [['Una puerta sin escalón', 'Con la silla de ruedas no paso. Quita lo que hay y déjalo llano.']] },
  { sit: 'jardin', p: 'ladrillo', pat: ['muro'], viejo: 'caido', W: [1.5, 2.75], H: [4, 8], q: .25, op: [['La marcha atrás', 'Mi cuñado aparcó de oído y se llevó el murete. Levántalo donde estaba.'], ['Un murete para los tomates', 'El viento me tumba las tomateras. Con esto de alto me sobra.']] },
  { sit: 'escuela', p: 'ladrillo', pat: ['muro'], viejo: 'caido', W: [1.75, 2.75], H: [6, 10], q: .25, op: [['Portería improvisada', 'Usaban el muro de portería. Ganó el balón. Hay que volver a levantarlo.']] },
  { sit: 'talud', p: 'ladrillo', pat: ['muro'], viejo: 'caido', W: [2, 3], H: [7, 11], q: .5, op: [['La cuesta cede', 'Ha vuelto a bajar tierra. Refuerza el muro antes de que llueva.']] },
  { sit: 'horno', p: 'azulejo', pat: ['recta'], dib: ['ajedrez', 'greca'], viejo: 'nada', W: [1.6, 2.4], H: [.8, 1.2], q: .2, op: [['Cambio de zócalo', 'Rosa quiere estrenar azulejo para las fiestas. Dice que el dibujo lo eligió ella.']] },
  { sit: 'encimera', p: 'azulejo', pat: ['recta', 'trabada'], dib: ['', 'ajedrez'], viejo: 'nada', W: [1.2, 1.8], H: [.4, .6], q: .2, op: [['La cocina de una amiga', 'Vi los azulejos de Inés y los quiero iguales. Me deja su cocina para la muestra.']] }
];
export function sueltos(sem) {
  let s = sem * 7919 + 13; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, de = a => a[Math.floor(R() * a.length)]; const t0 = [...PLANTILLAS].sort(() => R() - .5);
  return [0, 1, 2, 3].map(k => {
    const t = t0[k], g = GENTE[(sem * 3 + k * 2 + Math.floor(R() * 2)) % GENTE.length], P = PIEZAS[t.p], en = ([a, b], q) => +(a + Math.round(R() * (b - a) / q) * q).toFixed(3), [tit, txt] = de(t.op);
    const W = en(t.W, t.q), H = P.muro ? Math.round(en(t.H, 1)) : en(t.H, t.q), n = P.muro ? W / P.mw * H : W * H / (P.mw * P.mh);
    return { id: 's' + sem + '_' + k, suelto: true, tit, cli: g[0], de: g[1], sit: t.sit, p: t.p, pat: de(t.pat), dib: t.dib ? de(t.dib) : '', tono: t.tonos ? de(t.tonos) : undefined, viejo: t.viejo, W, H, paga: Math.round((35 + n * 2.6 + (P.fragil ? n * 1.4 : 0) + (P.horm ? n * 5 : 0) + (t.viejo === 'nada' ? 0 : 15)) / 5) * 5, min: Math.ceil(3 + n / 8), hora: 9 + Math.floor(R() * 9), txt, fin: 'Así da gusto. Ya te llamaré para la siguiente.' };
  });
}

// construcción libre en las parcelas: sin cliente y sin prisa
export const MIAS = ['mia1', 'mia2', 'mia3', 'mia4'];
export const LIBRE = [
  { n: 'Suelo de adoquín', p: 'adoquin', pat: [['recta', 'En recto'], ['trabada', 'A matajunta'], ['espiga', 'En espiga'], ['cesta', 'En damero']], W: [1, 1.5, 2, 2.5, 3], H: [1, 1.5, 2, 2.5, 3], u: 'm' },
  { n: 'Suelo de baldosa', p: 'hidraulica', pat: [['recta', 'En recto'], ['trabada', 'A matajunta']], W: [1.32, 1.98, 2.64, 2.97], H: [1.32, 1.98, 2.64, 2.97], u: 'm' },
  { n: 'Mosaico de adoquín pequeño', p: 'taco', pat: [['recta', 'Tu dibujo']], W: [1.05, 1.5, 1.95, 2.55], H: [1.05, 1.5, 1.95, 2.55], u: 'm' },
  { n: 'Solera de hormigón', p: 'malla', pat: [['recta', 'Lisa']], W: [1, 2, 3], H: [1, 2, 3], u: 'm' },
  { n: 'Muro de ladrillo', p: 'ladrillo', pat: [['muro', 'Recto'], ['cuadro', 'Jardinera cuadrada']], W: [1.25, 1.75, 2.25, 2.75], H: [4, 6, 8, 12, 16], u: 'hiladas' },
  { n: 'Una casa entera', casa: true, pat: [[0, 'Bloque claro'], [1, 'Bloque terracota']], W: [2.5], H: [2], u: 'm' }
];
