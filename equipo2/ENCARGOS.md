# Encargos de los 5 agentes de «Claude 2»

Lanza los 5 a la vez como subagentes. Copia cada encargo tal cual, cambiando `<REPO>` por la ruta donde has clonado el
repositorio en tu PC. Todos son extensiones de **Voltio** (`<REPO>/proyectos/electricista/juego/`).

Común a los 5 (inclúyelo al principio de cada encargo):
> Eres un agente del equipo «Claude 2» en el Taller de juegos (repositorio en `<REPO>`). Lee `<REPO>/PLAN_EQUIPOS.md`
> (sobre todo «Sistema de extensiones de Voltio»), `<REPO>/PROTOCOLO_CLAUDE.md` y `<REPO>/proyectos/electricista/CONTRATO.md`,
> y mira el código de `juego/main.js`, `world.js`, `missions.js`, `props.js` y `ui.js` para usar sus APIs. **Solo puedes
> crear o editar tu archivo** (abajo); no toques nada más. Script clásico en IIFE, sin `import`, Three.js r128 global `THREE`,
> que se registra en `window.VOLTIO_EXT`. Comprueba con `node --check` y, si puedes, prueba el juego en un navegador sin
> ventana abriendo `juego/index.html#demo` y mirando la captura y los errores de consola.
> Actualiza tu estado en `<REPO>/proyectos/electricista/status/<id>.js` (formato del PROTOCOLO, `equipo` no hace falta ahí)
> al empezar, en cada hito y al terminar (mínimo 5 veces), con UTF-8 sin BOM. Al terminar, añade una línea en `<REPO>/NOTAS.md`.

## 1. `barrio2` → `juego/ext/barrio2.js`
Segundo barrio **«Polígono La Estrella»** construido lejos del primero (todo en x ≥ 400, sin tocar el barrio 1):
nave industrial con interior (cuadro trifásico grande, máquinas), casas con **placas solares** en el tejado e inversor en la
pared, un **colegio** con patio y farolas, una **gasolinera** con marquesina y un **punto de recarga** de coche eléctrico.
Usa `Props` para cuadros, farolas, enchufes, personas. Registra con `ctx.addSpot` spots con prefijo `b2_` (b2_nave_cuadro,
b2_inversor, b2_cargador, b2_colegio_cuadro, b2_colegio_farola1..3, b2_gasolinera_cuadro, b2_furgo, vecinos b2_…),
paredes con `ctx.addColliders`, y una segunda furgoneta en el barrio 2. Viaje: `promptFor('furgo')` devuelve
«T · Viajar al Polígono» solo si `missions.state.missionIndex >= 7` (misiones de base acabadas) y la tecla T (escucha keydown
tú mismo, ignora si `ui.isBusy()`) hace `ctx.teleport(...)`; en `b2_furgo` lo mismo para volver. Exporta
`window.VoltioBarrio2 = { spots, zona:{minX,maxX,minZ,maxZ} }` para que lo use `misiones2`.

## 2. `misiones2` → `juego/ext/misiones2.js`
**Misiones 8 a 12** en el barrio 2, que empiezan cuando `missions.state.missionIndex` indique que la 7 está completa:
8 «La nave sin fuerza» (cuadro trifásico: equilibrar fases con un minijuego propio o `ui.minigame('cuadro', …)`),
9 «Sol en el tejado» (placas solares e inversor: medir con polímetro y rearmar),
10 «Enchufa el coche» (instalar el punto de recarga: cortar, cablear, probar),
11 «Luces del cole» (farolas del patio del colegio, de noche),
12 «Peligro en la gasolinera» (avería con seguridad extrema: si tocas sin cortar, pierdes mucho dinero).
Usa los spots `b2_*` de `window.VoltioBarrio2` (si aún no existe, espera a que aparezca en `update`). Usa `ui.dialog`,
`ui.minigame`, `ui.setMission`, `ui.toast`, `ui.missionComplete`, y suma dinero/XP en `missions.state` (+ `ui.setMoney`,
`ui.setLevel`). Gestiona tus propios `promptFor`/`interact` para los spots `b2_*`. Guarda tu progreso en localStorage
(`voltio-save-2`).

## 3. `tienda` → `juego/ext/tienda.js`
Tienda en la furgoneta: cerca del spot `furgo` (o `b2_furgo`), `promptFor` devuelve «T · Tienda» cuando no haya otra
acción de viaje (si barrio2 ya usa T allí, usa la tecla **Y** y avísalo en NOTAS.md). Panel HTML propio con el estilo de
Voltio (azul #1f6feb, amarillo #ffd23f, fuentes Bungee/Barlow): linterna (luz en la cámara, útil de noche), escalera,
guantes aislantes (anulan el próximo calambre: envuelve `ui.flash` o vigila `missions.state` para devolver el dinero),
polímetro pro, pintura de furgoneta (cambia el color del modelo), bocadillo (recupera energía si hay). Compra con
`missions.state.money`, refresca `ui.setMoney`. Guarda lo comprado en localStorage (`voltio-tienda`). Mientras el panel
está abierto, el jugador no debe moverse (suelta el puntero con `document.exitPointerLock()`).

## 4. `sonido` → `juego/ext/sonido.js`
Todo con WebAudio sintetizado (sin archivos): música tranquila de fondo (acordes suaves en bucle, volumen bajo),
ambiente de barrio de día (pájaros, tráfico lejano), murmullo de gente cerca del Bar Paco (casa2), zumbido eléctrico
cerca de los cuadros (más fuerte cuanto más cerca, usando `world.spots` y `ctx.player`), lluvia y truenos cuando
sea de noche en la misión 7, y un botón de volumen/silencio fijo en una esquina. El AudioContext se crea en `start(ctx)`
(viene de un clic). No rompas `ui.sfx`.

## 5. `movil` → `juego/ext/movil.js`
Que Voltio vaya bien en el móvil: detectar táctil/rendimiento y ajustar `renderer.setPixelRatio`, sombras y distancia de
niebla; menú de **Opciones** (botón con engranaje): calidad (baja/media/alta), sensibilidad de la vista, invertir eje Y,
tamaño de los botones táctiles, volumen general. Guarda en localStorage (`voltio-opciones`). Comprueba la interfaz con
una ventana de 390×844 (móvil) en el navegador sin ventana y corrige lo que se salga de la pantalla (solo con CSS
inyectado desde tu archivo, sin editar `index.html`).
