# Galgos · Calidad y pruebas (ronda profesional)

Agente Carrera (Claude 1). Solo pruebo y aviso: no toco archivos del juego. Los fallos van con su dueño (ver NOTAS.md, «Ronda PROFESIONAL»): Interfaz → `index.html`; Sonido → `sonido.js`; Animales → `animales.js`; Pelo → `pelo.js`; Campo → `campo.js`; Luz → `graficos.js` y `camaras.js`; Caballo → `caballo.js` y `personajes.js`.

## La batería
Guiones en la carpeta temporal de Carrera (`qa/lib.cjs`, `qa/bateria.cjs` y `qa/rendimiento.cjs`; no van al repositorio). Uso: `node bateria.cjs todo`, o los nombres de las pruebas sueltas. Cada prueba abre su propio Edge sin ventana y sin sonido (`--headless=new --use-angle=d3d11 --mute-audio`, por CDP), en un contexto limpio, como un jugador nuevo, y lo cierra al acabar. Dura alrededor de un minuto y tiene un tope de 150 s. Recoge excepciones, `console.error` y `console.warn`, fallos de red, fps (media, p1 y tirones de más de 50 y de 100 ms) y capturas.

| Prueba | Qué recorre |
|---|---|
| `menu` | Tiempo hasta el menú y hasta `GAL.cargado()`; «Cómo se juega» y «Créditos» (abrir y cerrar); fps del menú en Baja, Media y Alta; textos que no caben |
| `tutorial` | Busca un tutorial en el menú y lo sigue 6 pasos |
| `ajustes` | Botón de ajustes del menú si lo hay; pausa con Esc: volumen, calidad, «Cómo se juega», «Seguir» y «Salir al menú» |
| `criadero` | «Mis galgos»; elige cachorro la primera vez; ficha → Entrenar → los 5 minijuegos (Salida, Velocidad, Quiebro, Fondo y Vista), jugados con ratón y teclas y dejados a medias; volver al menú |
| `partida` | Salir al campo → collera → Listo → la mano → V (vista) → la liebre salta → F con 35-55 m → carrera, C (cámara) y E (voz) → final |
| `caballo` | G para montar, W y Mayús al galope, S para frenar, desmontar; después sigue la carrera a caballo |
| `foto` | Busca el modo foto (botón del menú, o las teclas P, F2 y O en carrera) y lo prueba |
| `duelo` · `torneo` | Competición contra la máquina, duelo al mejor de 3 y torneo de 4: pulsa lo que pida (Listo, Apostar…) y apunta las fases que ve |
| `calidad` | En plena carrera, Baja → Media → Alta → Baja → Alta: fps, llamadas, triángulos y fugas de geometrías y texturas |
| `pestana` | Congela la pestaña 6 s en plena carrera y la recupera: el reloj de la carrera, los fps y los errores |
| `tamano` | Menú y juego a 800x600, 1920x1080 y en móvil vertical y apaisado: botones fuera de pantalla y proporción del lienzo |
| `linea2` · `linea4` | Sala con anfitrión y 1 o 3 amigos (PeerJS): que entren todos, Listo, la mano, que suelte quien tiene el turno y que todos vean a los galgos |

Atajos que usa la batería, para que las pruebas duren un minuto: acerca al galguero a la cama de la liebre (`GAL.me`) y orienta la vista hacia ella al soltar. Todo lo demás pasa por teclado y ratón, como un jugador.

## Pasadas
(se van añadiendo debajo, la más nueva arriba)
