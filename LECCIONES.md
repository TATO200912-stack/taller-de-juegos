# Lecciones de videojuegos del Taller

Cuaderno vivo. **Todo Claude y todo agente lo lee antes de empezar un juego o una mejora**, y al terminar
**añade lo que haya aprendido** (una línea por lección, en su sección, con fecha). Nada de datos personales:
el repositorio es público.

## 1. Realismo (lo que más pide el usuario)
- Nunca dar por bueno algo «a ojo» ni por los números del propio agente: **comparar con referencias reales**
  (fotos, vídeo, láminas de Muybridge de dominio público) **superpuestas a la misma escala y pose**.
- El director (Claude) **mira las capturas antes de enseñarlas**; dos veces el agente dijo «queda bien» y no lo estaba
  (tripa que colgaba, cachorro de dibujos animados, boca de pico).
- Las referencias de pago o de terceros (Sketchfab, Cults3D…) se usan **solo para mirar**, nunca se copian.
- El jugador nota enseguida: patas que flotan o patinan, articulaciones dobladas del revés, caídas que son un simple
  giro, ojos saltones, brillos de plástico, colores lavados y animales que vibran.

## 2. Animales
- Galope de galgo: doble suspensión, ~3,5 zancadas/s, apoyos de 0,05-0,06 s a 17 m/s; la flexión va a la columna
  lumbar (el lomo se arquea), **no** al pecho; los pies pasan por fuera y por delante de las manos.
- Cada animal de una pareja con su propia fase: si van sincronizados parece falso.
- Límites anatómicos en cada articulación desde el principio; caídas con física (muñeco articulado), no animadas.
- En terreno con surcos: el cuerpo sigue un suelo **suavizado** y solo los pies pisan el relieve fino (si no, vibra).
- Galgo español: pecho estrecho y poco profundo, cintura muy recogida, cuello largo, patas finas. No confundir con el
  greyhound inglés.

## 3. Gráficos y rendimiento
- Medir fps **con la tarjeta libre**: con varios agentes probando a la vez, las cifras no valen.
- Objetivo de referencia: 60 fps en Media en una GTX 1650 a 1080p.
- Compilación de sombreadores: puede ser el mayor parón (14 s en un galgo). Leer ruido de una textura 3D en vez de
  calcularlo, compartir programas, `compileAsync` y precompilar en el menú.
- A contraluz los pelajes oscuros se vuelven manchas negras: luz ambiental del cielo y borde iluminado.
- Exposición automática: limitarla, o los colores claros salen pálidos.
- Niveles de detalle por distancia (animar uno de cada 2-3 fotogramas de lejos, sin sombra a más de 80 m).
- Sin topes de tiempo en las cargas: si caducan, salen modelos de respaldo y el jugador ve «todos iguales».
- Partículas (vaho, polvo): borde difuso con ruido, poca opacidad y nunca pegadas a la cámara.

## 4. Jugabilidad y equilibrio
- Equilibrar con **simulaciones de cientos de partidas** y objetivos escritos (iguales ~50 %, mejor 65-75 %).
- Si cambia la semilla del mapa o la física, **volver a medir** el equilibrio.
- Lo que el usuario quiere suele ser «que pase solo y yo lo dirijo» (los galgos corren solos; el jugador suelta).

## 5. Interfaz
- El ratón bloqueado (pointer lock): Esc solo **abre** la pausa, y solo se vuelve a bloquear con un clic del jugador.
  Hubo un fallo por la carrera entre `pointerlockchange` y el `keydown` de Escape.
- Lista para «profesional»: título con escena 3D, tutorial que se puede saltar, ajustes completos (gráficos por partes,
  volúmenes por canal, teclas, subtítulos, daltonismo), carga con barra real, pausa, resultados, guardado y reconexión.
- Tiempo del menú a poder jugar: menos de 12 s con un perfil nuevo.

## 6. En línea
- Un anfitrión que decide y valida todo; los demás solo mandan acciones.
- Probar siempre con 2 y con 4 navegadores, incluido alguien que se va a media partida.

## 7. Sonido
- Las pruebas de los agentes **siempre con `--mute-audio`**: un día sonaron por los altavoces del usuario.
- Medir con `OfflineAudioContext` (picos < 0,9, sin clics); limitador al final; volumen por buses.

## 8. Forma de trabajar del taller
- Cada agente es dueño de sus archivos; lo ajeno se pide en `NOTAS.md`.
- El que lleva `index.html` acaba siendo el cuello de botella de enganchar lo de todos: darle tiempo para integrar.
- Un agente de Calidad con una batería de pruebas reutilizable pasa todo cada 30-40 min y al final da el veredicto.
- Cada agente escribe su propio script de estado: compartirlo hizo que uno escribiera la ficha de otro.
- Si se acaba el límite de uso, retomar a cada agente con un mensaje (no lanzar uno nuevo).
- Assets solo CC0 o CC-BY de fuentes oficiales, con créditos.
