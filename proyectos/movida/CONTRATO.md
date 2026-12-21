# La Movida — contrato de trabajo (10 agentes, 2 equipos)

Un GTA para jugar con amigos en el navegador: modo historia de 24 misiones (que se juega en grupo), mundo abierto,
coches, armas con ruleta (mantener Q), policía con estrellas, negocio (nave, camellos, concesionario), fiesta, casino.

- Juego: `juego/` (three.js en `juego/lib`, **módulos ES** con `import`; este proyecto NO usa scripts clásicos).
- Multijugador: `worker.js` (Cloudflare Worker + Durable Object `Sala`, WebSocket en `/sala/<CODIGO>`). En GitHub Pages
  no hay salas: se juega solo. La versión con amigos la sube el equipo «Claude 2» (`npx wrangler deploy`).
- Estado general y cómo está hecho: `docs/ESTADO.md`. Reparto y avisos: `NOTAS.md` de esta carpeta.

## Normas del juego (las pide el dueño del proyecto, son obligatorias)
- **Cero emojis** en todo el juego. Iconos: `svg(k)`, `ico(k, nombre)` y `retrato(nombre)` de `juego/src/iconos.js`.
  Se pueden usar ★, los palos de las cartas y ✕.
- Calidad alta: nada «cutre». Cada cambio se mira con capturas antes de darlo por bueno.
- Todo en español, con tildes.

## Cómo probar
```
node pruebas/servidor.mjs                 # sirve juego/ en http://localhost:8160/
node pruebas/historia.mjs                 # u otra prueba de pruebas/ (Chrome o Edge sin ventana)
```
En las pruebas: `window.prueba=1` y el gancho `window.pe` = { P, J, armas, crimen, coches, historia, negocio, cuadro(dt), ir(zona,x,z,yaw), empezar() ... }.

## Reparto: cada agente escribe SOLO sus archivos
| Agente | Equipo | Archivos suyos | Encargo |
|---|---|---|---|
| `mv-policia` | Claude 2 | `src/ilegal.js` | Policía lista: rodea, corta calles, porra y tiros; que los coches patrulla de un jugador se vean en las pantallas de los demás (campo nuevo en el mensaje `yo`). |
| `mv-historia` | Claude 2 | `src/historia.js` | Historia en grupo: el coche que se persigue y el que huye a pie se mueven igual para todos (los manda quien empezó la misión); misiones más emocionantes. |
| `mv-coches` | Claude 2 | `src/coches.js`, `src/negocio.js` | Conducción con más gracia (derrape, frenada), abolladuras y humo con daño, más modelos en el concesionario. |
| `mv-graficos` | Claude 2 | `src/ciudad.js`, `src/interiores.js`, `src/tiendas.js`, `estilo.css` | Luz de día y de noche, interiores más ricos, rendimiento (fusionar geometría), pantallas de carga y menú. |
| `mv-integracion` | Claude 2 | `src/juego.js`, `src/red.js`, `worker.js`, `index.html`, `pruebas/` | Unir el trabajo de todos, probar con dos jugadores (`npx wrangler dev`), arreglar fallos, subir. |
| `mv-barrios` | Claude 1 | `src/mapa.js`, `src/minimapa.js` | Dar vida a la playa, el puerto, Las Colinas (Villa Salgado) y La Colonia: sitios para entrar y cosas que hacer (`LUGARES`). |
| `mv-sonido` | Claude 1 | `src/audio.js` | Música por zonas, radio en los coches (varias emisoras sintetizadas), ambiente de ciudad y playa, mejores disparos y motores. |
| `mv-gente` | Claude 1 | `src/gente.js` | Peatones más variados y vivos (hablan por el móvil, huyen de los tiros, reaccionan al coche), mejores animaciones. |
| `mv-movil` | Claude 1 | `src/movil.js`, `src/iconos.js` | Apps del móvil con sentido: mensajes de la historia, mapa con rutas, cámara de fotos, apuestas. |
| `mv-fiesta` | Claude 1 | `src/noche.js`, `src/casino.js`, `src/mercado.js` | Discoteca y casino más divertidos con amigos: póker entre jugadores, retos de baile, apuestas entre amigos. |

Si necesitas que cambie algo de un archivo ajeno, pídelo en `NOTAS.md` con la línea exacta y el motivo.
Estado de cada agente: `status/<agente>.js` (formato en `PROTOCOLO_CLAUDE.md` de la raíz).
