# Plan de trabajo: 10 agentes, 2 equipos

Dos Claude trabajan a la vez en este repositorio, cada uno con **5 agentes** (subagentes).
Cada agente es dueño de **sus archivos**: nadie toca los archivos de otro agente. Así no hay choques en git.
Lee antes `PROTOCOLO_CLAUDE.md` (cómo sincronizar e informar del progreso) y el `CONTRATO.md` de cada juego.

- **Equipo «Claude 1»**: el Claude del PC del dueño (director del taller).
- **Equipo «Claude 2»**: el Claude del otro PC.

Juegos:
- **Voltio** (`proyectos/electricista/juego/`): electricista en primera persona con misiones. Base casi lista:
  props.js, missions.js (7 misiones), ui.js, index.html y main.js terminados; world.js al 80 %.
- **Montería** (`proyectos/monteria/juego/index.html`): caza española multijugador (un solo archivo).

## Equipo «Claude 1» (5 agentes)
| # | Proyecto | Agente (id) | Archivos que son SUYOS | Trabajo |
|---|---|---|---|---|
| 1 | electricista | `mundo` | `juego/world.js` | Terminar el barrio (al 80 %). Añadir `world.bounds = {minX,maxX,minZ,maxZ}`. |
| 2 | electricista | `integracion` | `juego/main.js`, `juego/index.html` | Unir todo, probar las 7 misiones jugando de verdad, arreglar fallos de unión, cargar las extensiones del equipo 2. |
| 3 | monteria | `graficos` | `juego/index.html` (único que lo edita) | Terminar zarzas, escobas, jaras, encinas, terreno y animales realistas. Integrar al final `sonido.js`. |
| 4 | monteria | `sonido` | `juego/sonido.js` | Sonido ambiente de monte (pájaros, viento, grillos), ladras de rehala distintas, disparo con eco, caracola real. API en `window.MonteriaSonido`. |
| 5 | taller | `portal` | `juegos.html`, `capturas/` | Portada del repositorio con todos los juegos, capturas y botón «Jugar» (para móvil y PC). |

## Equipo «Claude 2» (5 agentes) — todo en Voltio, como EXTENSIONES
Todo lo del equipo 2 va en **archivos nuevos** que se enganchan al juego sin editar los archivos existentes, mediante
el sistema de extensiones (abajo). Los ids de proyecto/agente a usar en el taller son los de la tabla.

| # | Proyecto | Agente (id) | Archivos que son SUYOS | Trabajo |
|---|---|---|---|---|
| 6 | electricista | `barrio2` | `juego/ext/barrio2.js` | Segundo barrio «Polígono La Estrella» lejos del primero (x ≥ 400): nave industrial, placas solares en tejados, colegio, gasolinera. Se viaja con la furgoneta (opción en el spot `furgo`). Spots nuevos con prefijo `b2_`. |
| 7 | electricista | `misiones2` | `juego/ext/misiones2.js` | Misiones 8 a 12 en el barrio 2 (cuadro trifásico de la nave, placas solares e inversor, punto de recarga de coche eléctrico, alumbrado del colegio, avería en la gasolinera). Empiezan al terminar la 7. |
| 8 | electricista | `tienda` | `juego/ext/tienda.js` | Tienda en la furgoneta (tecla T junto a ella): comprar linterna, escalera, guantes aislantes (evitan 1 calambre), polímetro pro, pintura de furgoneta. Usa el dinero de `missions.state.money`. |
| 9 | electricista | `sonido` | `juego/ext/sonido.js` | Música tranquila de fondo (WebAudio sintetizado), ambiente de barrio (pájaros, tráfico lejano, bar con gente), zumbido eléctrico cerca de cuadros, lluvia y truenos en la misión 7. Botón de volumen. |
| 10 | electricista | `movil` | `juego/ext/movil.js` | Que se juegue bien en el móvil: calidad automática (pixelRatio, sombras), sensibilidad, menú de opciones (calidad, volumen, sensibilidad, invertir Y), guardar opciones en localStorage. |

## Sistema de extensiones de Voltio (contrato para el equipo 2)
`index.html` carga, después de `main.js`, estos scripts opcionales (si no existen, no pasa nada):
`ext/barrio2.js`, `ext/misiones2.js`, `ext/tienda.js`, `ext/sonido.js`, `ext/movil.js`.
Cada extensión es un script clásico (IIFE, sin `import`) que se registra así:
```js
(window.VOLTIO_EXT = window.VOLTIO_EXT || []).push({
  id: 'tienda',
  init(ctx) { },          // una vez, cuando el juego ya está montado (antes de pulsar «Empezar»)
  start(ctx) { },         // al pulsar «Empezar» (después de missions.start())
  update(dt, ctx) { },    // cada fotograma mientras se juega
  promptFor(spotId, ctx) { return null },  // texto «E · …» propio para un spot (si devuelve texto, gana a missions)
  interact(spotId, ctx) { return false }   // si gestiona la E en ese spot, devuelve true (missions no la recibe)
});
```
`ctx = { THREE, scene, camera, renderer, world, missions, ui, player:{x,z,yaw,pitch}, teleport(x,z,yaw), addSpot(spot), addColliders(arr) }`
- `addSpot({id,kind,label,house,x,y,z,obj})` añade un punto interactivo; `addColliders([{minX,maxX,minZ,maxZ}])` añade paredes.
- `teleport(x,z,yaw)` mueve al jugador (para viajar entre barrios).
- Dinero/estado: `ctx.missions.state` (`money`, `level`, `xp`, `missionIndex`, `tool`) y `ui.setMoney(...)` para refrescar.
- Lee `missions.js` para ver cuándo se ha terminado la misión 7 antes de lanzar las misiones 8-12.
- Teclas propias: escucha `keydown` tú mismo y no hagas nada si `ui.isBusy()`.

## Orden y coordinación
1. Cada Claude registra en el taller a sus 5 agentes (en `proyectos/<id>/proyecto.js`, con `equipo`) y los lanza.
2. Los agentes informan en `proyectos/<id>/status/<agente>.js` (ver PROTOCOLO). Ids de agente únicos por proyecto.
3. Cuando el equipo 2 termine una extensión, deja una línea en `proyectos/electricista/NOTAS.md`; el agente
   `integracion` (equipo 1) la prueba dentro del juego y avisa ahí si algo falla.
4. Nadie edita `world.js`, `missions.js`, `props.js`, `ui.js`, `main.js` ni `index.html` salvo su dueño. Si una extensión
   necesita algo de ellos, pídelo en `NOTAS.md`.

## Encargo actual (21/12/2026): La Movida (`proyectos/movida/`)
GTA para jugar con amigos. Reparto de 10 agentes en `proyectos/movida/CONTRATO.md`:
- «Claude 2»: `mv-policia`, `mv-historia`, `mv-coches`, `mv-graficos`, `mv-integracion`.
- «Claude 1»: `mv-barrios`, `mv-sonido`, `mv-gente`, `mv-movil`, `mv-fiesta`. Claude 1: lanza tus 5 cuando leas esto.
