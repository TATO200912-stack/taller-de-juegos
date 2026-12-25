// ui.js · Galgos en la llanura · piezas de interfaz (agente Interfaz)
// Iconos SVG propios, ajustes guardados, teclas reasignables, consejos de carga, subtítulos y textos del tutorial.
// No sabe nada de la partida: index.html le pasa lo que necesita.

// ---------- iconos (rejilla de 24, trazo de 1,7, color del texto) ----------
const P = {
  jugar: '<path d="M3 18.5h18"/><path d="M5.5 18.5a6.5 6.5 0 0 1 13 0"/><path d="M12 6.2v2.3M6.6 9.1l1.5 1.5M17.4 9.1l-1.5 1.5M3.8 14h1.9M18.3 14h1.9"/>',
  continuar: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none"/>',
  trofeo: '<path d="M8 4h8v5.2a4 4 0 0 1-8 0z"/><path d="M8 6H5.2a3 3 0 0 0 2.9 4M16 6h2.8a3 3 0 0 1-2.9 4M12 13.2v3.6M8.5 20h7M9.5 20l.6-3.2h3.8l.6 3.2"/>',
  huella: '<circle cx="6.6" cy="9.6" r="1.7"/><circle cx="10" cy="6.2" r="1.7"/><circle cx="14" cy="6.2" r="1.7"/><circle cx="17.4" cy="9.6" r="1.7"/><path d="M12 11.3c-3 0-5.6 3.6-5.6 6 0 1.6 1.4 2.5 2.9 2 1.1-.3 1.7-.8 2.7-.8s1.6.5 2.7.8c1.5.5 2.9-.4 2.9-2 0-2.4-2.6-6-5.6-6z"/>',
  crono: '<circle cx="12" cy="13.2" r="7"/><path d="M12 13.2V9.4M9.8 3h4.4M12 3v3.2M18.2 6.6l1.5-1.5"/>',
  amigos: '<circle cx="9" cy="8.2" r="3.1"/><path d="M3 19.5c0-3.4 2.7-5.6 6-5.6s6 2.2 6 5.6"/><circle cx="17.2" cy="9.2" r="2.4"/><path d="M16.4 14c2.8.1 4.6 2 4.6 4.8"/>',
  ajustes: '<path d="M4 7h9.5M18.5 7H20M4 17h3.5M12.5 17H20"/><circle cx="16" cy="7" r="2.3"/><circle cx="10" cy="17" r="2.3"/>',
  ayuda: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.4a2.6 2.6 0 1 1 3.6 2.4c-.8.3-1.1.9-1.1 1.7v.4"/><circle cx="12" cy="17" r=".7" fill="currentColor"/>',
  libro: '<path d="M3.5 5.6c2.7-1.1 5.8-1 8.5.6 2.7-1.6 5.8-1.7 8.5-.6v13.6c-2.7-1-5.8-.9-8.5.6-2.7-1.5-5.8-1.6-8.5-.6z"/><path d="M12 6.2v13.6"/>',
  atras: '<path d="M14.5 5.5 8 12l6.5 6.5"/>',
  izq: '<path d="M14.5 6 8.5 12l6 6"/>',
  der: '<path d="M9.5 6l6 6-6 6"/>',
  pausa: '<path d="M9 5.5v13M15 5.5v13"/>',
  imagen: '<rect x="3" y="4" width="18" height="12.5" rx="1.6"/><path d="M8.5 20.2h7M12 16.5v3.7"/><path d="M6 13.5l3.6-3.8 2.6 2.4 2-1.8 3.8 3.2"/>',
  sonido: '<path d="M4 9.4h3.6L12.2 6v12l-4.6-3.4H4z"/><path d="M15.6 9.2a4 4 0 0 1 0 5.6M18.2 6.6a7.6 7.6 0 0 1 0 10.8"/>',
  mando: '<path d="M7.2 8h9.6a4 4 0 0 1 4 4.6l-.6 3.5a2.2 2.2 0 0 1-3.8 1.1L14.8 15H9.2l-1.6 2.2a2.2 2.2 0 0 1-3.8-1.1l-.6-3.5A4 4 0 0 1 7.2 8z"/><path d="M8.2 10.4v3.4M6.5 12.1h3.4"/><circle cx="15.6" cy="11.2" r=".8" fill="currentColor"/><circle cx="17.6" cy="13.2" r=".8" fill="currentColor"/>',
  ojo: '<path d="M2.5 12S6 6 12 6s9.5 6 9.5 6-3.5 6-9.5 6S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  teclado: '<rect x="2.5" y="6" width="19" height="12" rx="1.6"/><path d="M6.2 9.8h.01M9.4 9.8h.01M12.6 9.8h.01M15.8 9.8h.01M7.5 14.2h9"/>',
  salir: '<path d="M13.5 4H6v16h7.5"/><path d="M10 12h10M16.8 8.6 20.2 12l-3.4 3.4"/>',
  guardar: '<path d="M5 4h10.8L19 7.2V20H5z"/><path d="M8 4v4.6h7V4M8 20v-6h8v6"/>',
  check: '<path d="M5 12.6l4.4 4.4L19 7.4"/>',
  cerrar: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  copiar: '<rect x="8.5" y="8.5" width="11.5" height="11.5" rx="1.6"/><path d="M15.5 8.5V5.6A1.6 1.6 0 0 0 13.9 4H5.6A1.6 1.6 0 0 0 4 5.6v8.3a1.6 1.6 0 0 0 1.6 1.6h2.9"/>',
  red: '<path d="M3 9.2a13 13 0 0 1 18 0M6 12.6a8.5 8.5 0 0 1 12 0M9 16a4.2 4.2 0 0 1 6 0"/><circle cx="12" cy="19.2" r=".9" fill="currentColor"/>',
  prismaticos: '<circle cx="7" cy="15.2" r="3.6"/><circle cx="17" cy="15.2" r="3.6"/><path d="M10.6 15.2h2.8M4.6 12.4 6.8 5h2.8l.6 6.6M19.4 12.4 17.2 5h-2.8l-.6 6.6"/>',
  voz: '<path d="M4 9.8v4.4h3.2l6.3 4.3V5.5L7.2 9.8z"/><path d="M17 9.4c1.1 1.5 1.1 3.7 0 5.2M19.4 7.2c2.2 2.8 2.2 6.8 0 9.6"/>',
  llamar: '<path d="M9 13.5 4 8.5l5-5"/><path d="M4 8.5h10.5a5.8 5.8 0 0 1 0 11.6H11"/>',
  soltar: '<path d="M9.6 14.4 7.4 16.6a3 3 0 0 1-4.2-4.2l2.2-2.2M14.4 9.6l2.2-2.2a3 3 0 0 1 4.2 4.2l-2.2 2.2M8.2 8.2 6.3 6.3M15.8 15.8l1.9 1.9M12 5V3M12 21v-2"/>',
  camara: '<rect x="3" y="7" width="12.5" height="10" rx="1.6"/><path d="M15.5 11 21 8v8l-5.5-3z"/>',
  herradura: '<path d="M6.6 20V11a5.4 5.4 0 0 1 10.8 0v9"/><path d="M4.4 20h4.4M15.2 20h4.4"/><path d="M6.6 14h1.6M15.8 14h1.6M7.4 9.2h1.4M15.2 9.2h1.4"/>',
  hud: '<rect x="3" y="4.5" width="18" height="15" rx="1.6"/><path d="M7 8.5h4M15 15.5h2.5M7 15.5h2"/>',
  agua: '<path d="M12 3.8s-6 6.5-6 10.4a6 6 0 0 0 12 0C18 10.3 12 3.8 12 3.8z"/>',
  liebre: '<path d="M4 17.5c0-3.7 3.4-6 7.4-6 1.6 0 2.8.3 3.8.9l1.6-6c.3-1 1.6-1 1.6.1l-.4 6.6c1.2.9 2 2.1 2 3.4 0 1.9-1.6 2.9-3.3 2.9H8.2"/><path d="M8.2 19.4c-2.4 0-4.2-.6-4.2-1.9"/><circle cx="17.6" cy="15.2" r=".6" fill="currentColor"/>',
  reloj: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.4V12l3.2 2.2"/>',
  rayo: '<path d="M13 3 5.5 13.4h5.3L10 21l8-11h-5.4z"/>',
  estrella: '<path d="M12 4.2l2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 16.6l-4.8 2.5.9-5.4-3.9-3.8 5.4-.8z"/>',
  diana: '<circle cx="12" cy="12" r="8.4"/><circle cx="12" cy="12" r="4.6"/><circle cx="12" cy="12" r="1.1" fill="currentColor"/>',
};
export function icono(n, c = '') { return '<svg class="ico' + (c ? ' ' + c : '') + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + (P[n] || '') + '</svg>'; }
export const hayIcono = n => !!P[n];

// ---------- ajustes ----------
export const PRESETS = [
  { sombras: 1, pelo: 0, post: 1, distancia: 0, resol: 70 },  // Baja
  { sombras: 1, pelo: 1, post: 2, distancia: 1, resol: 100 }, // Media
  { sombras: 1, pelo: 2, post: 3, distancia: 2, resol: 150 }, // Alta
];
export const DEF = {
  preset: 1, ...PRESETS[1], fps: 0, auto: 1, verFps: 0,
  vGeneral: 80, vMusica: 60, vEfectos: 100, vVoces: 100, vAmbiente: 100,
  subs: 1, sens: 1, sensMando: 1, invY: 0, camGalgos: 1, vibra: 1,
  dalt: 0, texto: 1, hud: 0, calma: 0, sangre: 1, teclas: {}, ver: 2,
};
export function cargaAjustes(LS) {
  let a = {}; try { a = JSON.parse(LS.g('ajustes', '{}')) || {} } catch (e) { a = {} }
  const r = { ...DEF, ...a, teclas: { ...(a.teclas || {}) } };
  // los de antes de esta versión: calidad, volumen y cámara de los galgos sueltos
  if (a.preset == null) { const c = +LS.g('cal', 1); if (c >= 0 && c <= 2) Object.assign(r, { preset: c }, PRESETS[c]); r.vGeneral = +LS.g('vol', 80) || 0; r.camGalgos = LS.g('camgalgos', '1') === '1' ? 1 : 0 }
  for (const k in DEF) if (typeof DEF[k] === 'number' && !Number.isFinite(+r[k])) r[k] = DEF[k]; else if (typeof DEF[k] === 'number') r[k] = +r[k];
  // migración de una sola vez: el juego antiguo bajaba la resolución por su cuenta cuando iba lento; se devuelve al 100 %
  if (!(+a.ver >= 2)) { if (r.resol < 100) { r.resol = 100; const IM = ['sombras', 'pelo', 'post', 'distancia', 'resol'], i = PRESETS.findIndex(P => IM.every(q => P[q] === r[q])); r.preset = i < 0 ? 3 : i } r.ver = 2; if (Object.keys(a).length) guardaAjustes(LS, r) }
  return r;
}
export const guardaAjustes = (LS, a) => LS.s('ajustes', JSON.stringify(a));

// lo que sale en la pantalla de ajustes. t: 'opc' (lista de valores), 'des' (deslizador), 'tec' (tecla)
export const SECCIONES = [
  { id: 'imagen', n: 'Imagen', ic: 'imagen', filas: [
    { k: 'preset', n: 'Calidad gráfica', t: 'opc', v: [0, 1, 2, 3], e: ['Baja', 'Media', 'Alta', 'Personalizada'], d: 'Cambia todo lo de abajo a la vez. Media va a 60 fps en una GTX 1650.' },
    { k: 'sombras', n: 'Sombras', t: 'opc', v: [0, 1, 2], e: ['Sin sombras', 'Normales', 'Detalladas'], d: 'Las detalladas doblan el mapa de sombras: más nítidas y más caras.' },
    { k: 'pelo', n: 'Pelo de los animales', t: 'opc', v: [0, 1, 2], e: ['Sencillo', 'Bueno', 'Máximo'], d: 'Capas de pelo de galgos, liebre y caballo.' },
    { k: 'post', n: 'Postprocesado', t: 'opc', v: [0, 1, 2, 3], e: ['Ninguno', 'Ligero', 'Completo', 'Cine'], d: 'Oclusión, resplandor, enfoque, rayos de sol y desenfoque de movimiento.' },
    { k: 'distancia', n: 'Distancia de dibujo', t: 'opc', v: [0, 1, 2], e: ['Corta', 'Media', 'Larga'], d: 'Hasta dónde llegan las matas, las piedras y el rastrojo.' },
    { k: 'resol', n: 'Resolución de dibujo', t: 'opc', v: [50, 60, 70, 85, 100, 125, 150], e: ['50 %', '60 %', '70 %', '85 %', '100 %', '125 %', '150 %'], d: 'Por debajo del 100 % va más suelto y algo más borroso. Nunca pasa de la pantalla.' },
    { k: 'fps', n: 'Límite de fotogramas', t: 'opc', v: [30, 60, 120, 0], e: ['30 fps', '60 fps', '120 fps', 'Sin límite'], d: 'Limitar ahorra batería y calor en portátiles.' },
    { k: 'auto', n: 'Bajar la calidad si va lento', t: 'opc', v: [1, 0], e: ['Sí', 'No'] },
    { k: 'verFps', n: 'Contador de fotogramas', t: 'opc', v: [0, 1], e: ['Oculto', 'Visible'], d: 'También con F3.' },
  ] },
  { id: 'sonido', n: 'Sonido', ic: 'sonido', filas: [
    { k: 'vGeneral', n: 'Volumen general', t: 'des' },
    { k: 'vMusica', n: 'Música (guitarra del menú y de la victoria)', t: 'des' },
    { k: 'vEfectos', n: 'Efectos (galgos, caballo, suelo, avisos)', t: 'des' },
    { k: 'vVoces', n: 'Voces (galgueros, soltador y juez)', t: 'des' },
    { k: 'vAmbiente', n: 'Ambiente (viento, pájaros, campanas)', t: 'des' },
    { k: 'subs', n: 'Subtítulos de las voces', t: 'opc', v: [1, 0], e: ['Sí', 'No'] },
  ] },
  { id: 'controles', n: 'Controles', ic: 'mando', filas: [
    { k: 'sens', n: 'Sensibilidad del ratón', t: 'des', min: 20, max: 300, paso: 5, por: 100, fmt: v => (v / 100).toFixed(2).replace('.', ',') },
    { k: 'sensMando', n: 'Sensibilidad del mando', t: 'des', min: 20, max: 300, paso: 5, por: 100, fmt: v => (v / 100).toFixed(2).replace('.', ',') },
    { k: 'invY', n: 'Invertir el eje vertical', t: 'opc', v: [0, 1], e: ['No', 'Sí'] },
    { k: 'camGalgos', n: 'Cámara de los galgos al soltar', t: 'opc', v: [1, 0], e: ['Sí', 'No'], d: 'Al soltar pasa sola a la cámara de retransmisión. Con C vuelves a tus ojos.' },
    { k: 'vibra', n: 'Vibración del mando', t: 'opc', v: [1, 0], e: ['Sí', 'No'] },
    { t: 'tit', n: 'Teclas' },
    { t: 'teclas' },
  ] },
  { id: 'acceso', n: 'Accesibilidad y contenido', ic: 'ojo', filas: [
    { k: 'sangre', n: 'Sangre en el cobro', t: 'opc', v: [1, 0], e: ['Sí', 'No'], d: 'Manchas en el suelo y en el pelo cuando el galgo muerde y cobra la liebre. Con «No» el cobro se ve sin sangre.' },
    { k: 'texto', n: 'Tamaño del texto', t: 'opc', v: [.9, 1, 1.15, 1.3], e: ['Pequeño', 'Normal', 'Grande', 'Muy grande'] },
    { k: 'dalt', n: 'Collares para daltónicos', t: 'opc', v: [0, 1], e: ['No', 'Sí'], d: 'En competición, el collar rojo pasa a azul fuerte y los marcadores llevan además una forma: disco lleno el azul, aro el blanco.' },
    { k: 'hud', n: 'Marcadores en pantalla (HUD)', t: 'opc', v: [0, 1, 2], e: ['Completos', 'Mínimos', 'Ocultos'], d: 'También con H durante la partida.' },
    { k: 'calma', n: 'Reducir el movimiento', t: 'opc', v: [0, 1], e: ['Como el sistema', 'Siempre'], d: 'Sin vaivén de cámara, sin cortes en la retransmisión ni repeticiones.' },
  ] },
];

// ---------- teclas ----------
// acción (código de tecla de serie) -> nombre. Las flechas mueven siempre, además de lo que se asigne.
export const ACCIONES = [
  ['KeyW', 'Adelante'], ['KeyS', 'Atrás o frenar'], ['KeyA', 'Izquierda'], ['KeyD', 'Derecha'], ['ShiftLeft', 'Correr o galope tendido'],
  ['KeyF', 'Soltar la collera o «Listo»'], ['KeyE', 'Cantar la liebre o animar'], ['KeyR', 'Llamar a los galgos'], ['KeyG', 'Montar, desmontar o llamar al caballo'],
  ['KeyC', 'Cámara de los galgos'], ['KeyZ', 'Prismáticos (mantener)'], ['KeyV', 'Primera o tercera persona'], ['KeyQ', 'Dar agua'], ['KeyH', 'Mostrar u ocultar marcadores'], ['KeyP', 'Modo foto'],
  ['Tab', 'Tabla de puntos (mantener)'], ['Enter', 'Escribir o pasar deprisa'],
];
let MAPA_TEC = null;
export function preparaNombresTeclas() { try { navigator.keyboard && navigator.keyboard.getLayoutMap && navigator.keyboard.getLayoutMap().then(m => { MAPA_TEC = m }).catch(() => { }) } catch (e) { } }
const NOMT = { ShiftLeft: 'Mayús', ShiftRight: 'Mayús dcha.', ControlLeft: 'Ctrl', ControlRight: 'Ctrl dcha.', AltLeft: 'Alt', AltRight: 'Alt Gr', Space: 'Espacio', Enter: 'Intro', Tab: 'Tab', Escape: 'Esc', Backspace: 'Retroceso', CapsLock: 'Bloq Mayús',
  ArrowUp: 'Flecha arriba', ArrowDown: 'Flecha abajo', ArrowLeft: 'Flecha izquierda', ArrowRight: 'Flecha derecha', Semicolon: 'Ñ', Backquote: 'º', Quote: '´', BracketLeft: '`', BracketRight: '+', Backslash: 'Ç', Minus: "'", Equal: '¡', Comma: ',', Period: '.', Slash: '-', IntlBackslash: '<' };
export function nombreTecla(c) {
  if (!c) return '—'; if (MAPA_TEC && /^(Key|Digit|Semicolon|Quote|Bracket|Backslash|Comma|Period|Slash|Minus|Equal|Backquote|IntlBackslash)/.test(c)) { const v = MAPA_TEC.get(c); if (v) return v.length === 1 ? v.toUpperCase() : v }
  if (NOMT[c]) return NOMT[c]; if (/^Key[A-Z]$/.test(c)) return c[3]; if (/^Digit\d$/.test(c)) return c[5]; if (/^Numpad\d$/.test(c)) return 'Num ' + c[6]; if (/^F\d+$/.test(c)) return c; return c.replace(/^(Key|Digit)/, '');
}

// ---------- carga ----------
export const CONSEJOS = [
  'Dale ventaja a la liebre: entre 30 y 55 metros la suelta es limpia y puntúa más.',
  'Fíjate en las orejas de tus galgos: cuanto más las levantan, más cerca está la cama.',
  'Con el viento a tu espalda la liebre te oye antes y salta de lejos. La flecha de arriba a la izquierda lo dice.',
  'Una buena carrera puntúa aunque la liebre se salve en el perdedero.',
  'No corras a galgos cansados: dales agua entre liebre y liebre y elige otra collera.',
  'La collera dura aguanta las carreras largas; la viva sale como un tiro pero se apaga pronto.',
  'Animar (E) les da un empujón, pero gasta fuelle. Úsalo cuando la tengan a tiro.',
  'Con los galgos atados el caballo no pasa del trote. Suéltalos y ya podrás galopar detrás.',
  'Los prismáticos (clic derecho) marcan la cama si la enfocas bien.',
  'En la cámara de los galgos basta con mantener W a caballo: te lleva detrás de la carrera.',
  'El juez de competición puntúa velocidad, resistencia, pases, alcance, guiñadas y captura.',
  'Si la liebre se va sin que nadie suelte, a veces se vuelve a encamar un poco más allá.',
  'En el criadero tus cachorros crecen una jornada por partida. El fondo es lo que más cuenta en carreras largas.',
  'Las lindes las salta el caballo al galope; los olivos y las encinas hay que rodearlos.',
];

// ---------- subtítulos de las voces ----------
export const VOCES = { eh: '¡Liebre, liebre!', anima: '¡Vamos, vamos, a por ella!', canta: '¡Ahí está, encamada!', llama: '¡Aquí, aquí! ¡Venid!', silba: '(silba a los galgos)', celebra: '¡Bien, bonitos, bien!', soltador: '¡Ahí van! ¡Suelta!', pito: '(pitido del juez)', juez: '¡Carrera! ¡Se acabó!' };

// ---------- tutorial ----------
// k: condición que comprueba index.html; tx(T) recibe la función que da el nombre de cada tecla
export const TUTORIAL = [
  { k: 'mira', t: 'Mira a tu alrededor', tx: T => 'Mueve el ratón para mirar y ' + T('KeyW') + ' ' + T('KeyA') + ' ' + T('KeyS') + ' ' + T('KeyD') + ' para andar. Con mando, las dos palancas.' },
  { k: 'listo', t: 'Elige collera', tx: T => 'Abajo tienes tus tres colleras: cada una corre a su manera. Elige con 1, 2 o 3 y pulsa ' + T('KeyF') + ' cuando estés listo.' },
  { k: 'busca', t: 'Busca la liebre', tx: T => 'El pastor te ha dicho por dónde anda. La mancha roja del plano se estrecha con el tiempo y tus galgos levantan las orejas cuando la huelen. Anda hacia allí.' },
  { k: 'salta', t: '¡Ha saltado!', tx: T => 'Espera a que la marca de abajo pase al verde (de 30 a 55 metros de ventaja), mira hacia la liebre y pulsa ' + T('KeyF') + ' para soltar.' },
  { k: 'sigue', t: 'Síguelos', tx: T => 'Los galgos corren solos. Pulsa ' + T('KeyG') + ' para montar y mantén ' + T('KeyW') + ': el caballo va detrás de la carrera. ' + T('KeyC') + ' cambia de cámara y ' + T('KeyE') + ' los anima.' },
  { k: 'juez', t: 'Lee al juez', tx: T => 'La ficha de la derecha explica cada punto: la suelta, la punta, los quiebros, lo que duró y el cobro. Una buena carrera vale aunque la liebre se salve.' },
];
