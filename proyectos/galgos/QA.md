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

### Pasada 2 · 24/12, 12:30-13:00 (código del 23/12, 22:09)
Las 15 pruebas, cada una con un perfil limpio. Las capturas están en mi carpeta temporal (`qa/salidas/12241227/<prueba>/` y `12241248/`). Fps orientativos: la tarjeta estaba compartida con otros agentes y el navegador va sin ventana. La medida buena es la final.

| Prueba | Resultado | Datos |
|---|---|---|
| equilibrio | **fallo** | Iguales: 49,5 % (n = 287), bien. Mejor contra peor: **80,5 %** (n = 292; objetivo 65-75). Cobro según la ventaja: 20-30 m, 22 %; 30-55 m, 46 %; 55-80 m, 24 %. Carreras de 47-54 s de mediana. Búsqueda: la 1.ª liebre a los 64 s, las siguientes a los 54; la liebre salta a 9,8 m |
| menu | ok | Menú en 1,1-2,6 s; `cargado` en 13-31 s; hojas, páginas y teclado van bien; menú a 190-237 fps |
| tutorial | ok | Pasan 5 de los 6 pasos haciendo lo que piden. El 6.º («Lee al juez») no da tiempo a verlo porque la carrera dura más de 75 s |
| ajustes | ok | Pestañas Imagen, Sonido, Controles y Accesibilidad, todas con controles; la hoja cabe a 1280x720; pausa, Seguir y Salir al menú van bien |
| criadero | ok | Cachorro → ficha → minijuegos Salida y Vista (los otros tres están desactivados en un cachorro, como debe ser) → «Dejarlo» → volver al menú. Sin errores |
| partida | ok | Mano, salto, suelta, cámara C, voz E y fin. Carrera a 74-198 fps |
| caballo | ok | Montar, galope, frenar, desmontar y seguir la carrera montado |
| foto | ok | P entra en el modo foto (HUD oculto, campo de visión, enfoque, PNG…); Esc sale; también desde la pausa |
| duelo · torneo | ok | Pasan por mano → salto → carrera → final → vuelta, sin errores |
| calidad | ok, con nota | Cambiar de calidad cuesta 2-20 ms, sin errores. Ver M5 |
| pestana | ok | Al volver sigue la carrera a 220 fps. Sin ventana el navegador no esconde la pestaña (`visibilityState` siempre «visible»), así que la pausa al cambiar de pestaña hay que mirarla a mano |
| tamano | ok, con notas | 800x600, 1920x1080 y móvil vertical y apaisado: el lienzo sigue a la ventana. Ver M2 y M3 |
| linea2 · linea4 | ok | Entran 2 y 4 jugadores, todos ven a los galgos y la suelta del turno funciona. 47-76 fps con 2 o 4 pestañas a la vez |

**Ningún error de consola** en ninguna prueba, quitando el favicon.

#### Fallos, por gravedad
- **G1 · grave · Interfaz (`index.html`), equilibrio de la competición.** Un galgo de 4,4,4,4 gana al de 3,3,3,3 el **80,5 %** (n = 292; objetivo 65-75 %). Para reproducirlo, en la consola: `GAL.simularComp(300,{n:'Q',c:[4,4,4,4],mul:1,sal:1,obed:1,fo:100,p:'canela',g:{k:['y','y'],s:['S','S'],tono:.5,veta:.5,blanco:.2,talla:.5,semilla:7}},{…mismo con c:[3,3,3,3]})`. En la pasada 1 dio 76,8 % y 83,4 %. Los galgos iguales salen bien: 49,5 %. El 63 % que apunté ayer fue mala suerte con n = 154.
- **M1 · menor · Interfaz, falta `favicon.ico`.** Un 404 en cada carga, que sale como error en la consola. Basta un `<link rel="icon" href="data:,">` o un icono de verdad.
- **M2 · menor · Interfaz, menú en móvil apaisado.** A 844x390, «Créditos» queda cortado abajo. Captura: `tamano/menu_844x390_movil.jpg`. Comprobad que la lista se pueda desplazar.
- **M3 · menor · Interfaz, móvil vertical** (emulado). En la mano salen las ayudas de teclado («Montar G», «Prismáticos Clic der.», «Correr Mayús») y no veo la palanca ni los botones táctiles. Además, en la brújula se pisan las distancias («826m688m»). Captura: `tamano/juego_390x844_movil.jpg`. Hay que confirmarlo en un móvil de verdad: la emulación puede no activar `body.tac` hasta el primer toque.
- **M4 · menor · Campo o Luz, manchas muy oscuras en el rastrojo** con la cámara de teleobjetivo de la carrera. Detrás de los galgos salen manchas azul oscuro que parecen sombras duras de las matas. Captura: pasada 1, `duelo/comp_24_carrera.jpg` y el recorte `duelo/zoom_polvo.jpg`.
- **M5 · menor · Luz, Campo o Pelo: lo que queda vivo al cambiar de calidad.** Tras Baja → Media → Alta → Baja → Alta, las geometrías vivas pasan de 108 a 158 y las texturas de 47 a 66. No se recuperan al volver a Baja. Puede ser caché a propósito. Si no, es una fuga pequeña. Además, en Baja la primera vez se pintan 1,07 M de triángulos y en la segunda 0,51 M: la primera Baja no recorta.
- **M6 · menor · quien tenga el sombreador, aviso al compilar:** `THREE.WebGLProgram: warning X3595: gradient instruction used in a loop with varying iteration`. Sale en todas las cargas con ANGLE/D3D11. No rompe nada, pero en algunas tarjetas puede dar dientes de sierra: sacad `texture()` o `dFdx` del bucle, o usad `textureLod` y `textureGrad`.
- **Arreglado desde la pasada 1:** con la elección de collera a la vista, el ratón quedaba capturado por el lienzo y no se podía pulsar «Listo», «Dar agua» ni «Montar» (lo que se quejaba el usuario de no poder sacar el ratón). En la pasada 2 ya no pasa.

### Medida final con la tarjeta libre · 24/12, 12:54-13:00
Con todos los agentes en «terminado» y la tarjeta al 0,5 % de uso: **NVIDIA GeForce GTX 1650** (ANGLE D3D11), **1920x1080**, Edge sin ventana, 8 s por medida tras 2,5 s de asentarse. Hay tres escenas, cada una en Baja, Media y Alta:
- **mano a pie:** el galguero anda con la collera atada;
- **carrera:** cámara de los galgos (teleobjetivo), con galgos, liebre, polvo y pelo;
- **a caballo:** galope detrás de la carrera.

Es la segunda tanda, con los sombreadores ya compilados. Capturas en `qa/salidas/rend_12241256/`.

| Escena | Baja: fps · p1 · llamadas · triángulos | Media | Alta |
|---|---|---|---|
| mano a pie | 231 · 152 · 88 · 0,79 M | 119 · 96 · 102 · 1,11 M | **126 · 95** · 90 · 1,30 M |
| carrera (cámara de galgos) | 240 · 204 · 59 · 0,55 M | 152 · 115 · 70 · 0,73 M | **109 · 57** · 71 · 1,24 M |
| a caballo, al galope | 240 · 182 · 90 · 0,52 M | 173 · 132 · 104 · 0,75 M | **140 · 111** · 104 · 1,16 M |

- Sin tirones de más de 50 ms en la segunda tanda. Objetivo del contrato: 60 fps a 1080p en una GTX 1650, y se cumple en todas, también en Alta.
- La primera vez que se pone Alta (primera tanda) hubo un tirón de **403 ms** y p1 de 19 fps durante unos segundos, mientras se compilan sus sombreadores. Es el M7.
- **Carga, con la tarjeta libre y un perfil nuevo** (sin caché de sombreadores, como un jugador que llega por primera vez):
  - menú en **1,2-1,9 s** (objetivo menos de 3 s): bien;
  - `GAL.cargado()` en **17,6-27,4 s** (objetivo «partida en menos de 12 s»). Es el G2.
- **Equilibrio** en esta última tanda: iguales 50,2 %, bien; mejor contra peor **78,5 %** (n = 289), algo por encima del 65-75 %.

#### Fallos nuevos de la medida final
- **G2 · grave · Interfaz (`index.html`), con Animales y Pelo por sus sombreadores: hasta que se puede jugar pasan 18-27 s** con perfil nuevo y la tarjeta libre (el contrato pide menos de 12 s). El menú sale enseguida, pero «Salir al campo» espera a que todo esté listo. Propuesta: dejar salir con la Baja ya compilada y compilar Media y Alta después, o enseñar el avance en el propio botón.
- **M7 · menor · Luz (`graficos.js`) o Interfaz: tirón de 0,4 s la primera vez que se pone Alta.** Precompilar sus sombreadores con `compileAsync` en la carga o al abrir Ajustes.
- **M4 (confirmado) · menor · Luz y Campo, sombras de los galgos en el rastrojo:** salen como manchas azul muy oscuro, con dientes, separadas del perro. Capturas: `rend_12241256/carrera_camara_galgos_1.jpg` y `_2.jpg`.
- **M8 · menor · Pelo (vaho) o Luz:** en la cámara de los galgos, en Alta, aparecen dos borrones blancos opacos abajo, cerca de la cámara. Parecen el vaho o el polvo dibujado demasiado cerca. Captura: `rend_12241256/carrera_camara_galgos_2.jpg`.

### Veredicto
**Se puede publicar, con dos arreglos recomendados antes.** En las 15 pruebas no hay ningún bloqueante ni ningún error de consola, todos los flujos funcionan de principio a fin (también 2 y 4 jugadores en línea) y el rendimiento va sobrado en la GTX 1650 a 1080p: 109-140 fps en Alta. Antes de anunciarlo:
1. **G2:** acortar la espera hasta poder jugar (18-27 s).
2. **G1:** bajar la ventaja del galgo mejor en competición (78-80 % frente al 65-75 %).

El favicon (M1) es un minuto. El resto (M2-M8) puede ir en una revisión posterior.
