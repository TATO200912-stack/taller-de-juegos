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
- (24/12) Muñeco articulado con partículas: los cuerpos rígidos de 4-5 puntos atados por distancias se dan la vuelta como un guante
  y luego tiemblan sin parar; usar ajuste de forma (rotación por cuaternión) y limitar la torsión aparte.
- (24/12) En PBD, los topes de ángulo que se pelean con el suelo meten energía: pasar parte de la corrección también a la
  posición anterior (no se vuelve velocidad), limitar el paso y no poner bisagras en los dedos (pie rígido con la caña).
- (24/12) Para calcar un galope: lámina de Muybridge recortada fase a fase y siluetas superpuestas con la misma escala
  (fondo liso, sin suelo); una tira de 12 fases de una zancada se lee mucho mejor que mirar el juego en marcha.
- (24/12) Algo que un animal lleva en la boca no se cuelga de un solo punto (gira como un péndulo y da vueltas): sujetarlo de través por 3-4 puntos y dejar que solo gire sobre su eje.
- (24/12) El nivel de detalle de la animación debe ir por tamaño en pantalla, no por distancia: con el tele de una retransmisión, un animal lejano sale grande y a saltos.
- (24/12) Las tiras quietas no bastan: en el juego hay que grabar ráfagas y medir cada fotograma (pies que patinan, saltos, frecuencia de zancada); y en las pruebas sintéticas, `sinLod`, o el nivel de detalle congela al animal.
- (24/12) En código minificado en una sola línea, un comentario `//` añadido a mitad de línea se come todo lo que va detrás (aquí dejó `dt = 0` para todos los animales y la carrera iba a tirones). Usar `/* */` y buscar código detrás de `//` antes de dar algo por bueno.
- (24/12) Al levantarse tras una caída con física, el muñeco tiene que alcanzar al perro lógico: correa suave del centro de
  masas y motores hacia la pose animada; si no, se arrastra por el suelo a la velocidad de la carrera.
- (24/12) Ojo con el código en una sola línea: un `//` a mitad de línea se comió la acumulación del tiempo del nivel de detalle y dejó a los animales con `dt = 0`. Para depurar animaciones, medir el `dt` que llega de verdad (`_dtA`).
- (24/12) Para cambiar proporciones de un animal esculpido con SDF, deformar el espacio (envolver cada volumen con la deformación inversa) en vez de tocar decenas de coordenadas; pero todo lo que tenga posiciones de reposo escritas a mano (sombreador, pelo, edad) hay que pasarlo por la inversa, o el pelaje y las zonas quedan corridos (una banda oscura de la boca apareció 1,5 cm más arriba).
- (24/12) Boca de un animal: no esculpir la ranura de los labios más fina que la rejilla de la malla (sale dentada): esculpirla ancha, cerrarla al hornear moviendo los bordes, fijar esos vértices al simplificar y no cortar triángulos detrás de la comisura (deja agujeros que se ven como un «hilo»). La comisura que se recoge al abrir sale gratis con una membrana de pesos graduados detrás.
- (24/12) Un comentario `#`/`//` añadido en mitad de una línea con varias sentencias se come las que siguen sin dar error: pasó en Python (el labio negro no salía) igual que en JS. Comentarios siempre al final de la línea o en línea propia.

- (24/12) Caídas con muñeco a toda velocidad: con el pie que pisa clavado y las traseras rectas, el perro hace el pino y se arquea; el rozamiento del suelo siempre empuja a dar la voltereta. Frenar el giro del cuerpo alrededor de la vertical y del eje lateral (no el de rodar sobre el espinazo), apagar el movimiento propio de las partes tras el primer golpe y no dejarlo nunca boca arriba: desde ahí los topes meten energía y hace el «puente».
- (24/12) Levantarse tras una caída: primero rodar hasta quedar sobre el pecho y luego subir con motores; y no bajar el objetivo de la cabeza bajo el suelo, o se queda con el morro hundido.
- (24/12) Un `replace` en Python que no encuentra el texto no da error: comprobar con `assert s.count(viejo) == 1` **cada** sustitución (una restricción que creía puesta no existía, y las pruebas «con y sin» salían iguales).
- (24/12) Para depurar un muñeco, sacar por consola cada pocos fotogramas el ángulo con el rumbo, el cabeceo del espinazo y lo erguido del pecho (componente vertical de su «arriba»): dice en qué instante se da la vuelta y qué lo provoca mejor que mirar tiras.

## 3. Gráficos y rendimiento
- Medir fps **con la tarjeta libre**: con varios agentes probando a la vez, las cifras no valen.
- Objetivo de referencia: 60 fps en Media en una GTX 1650 a 1080p.
- Compilación de sombreadores: puede ser el mayor parón (14 s en un galgo). Leer ruido de una textura 3D en vez de
  calcularlo, compartir programas, `compileAsync` y precompilar en el menú.
- A contraluz los pelajes oscuros se vuelven manchas negras: luz ambiental del cielo y borde iluminado.
- (Pelo, 24/12) Partículas de humo o vaho: nunca un disco con alfa; borde de ruido, poca opacidad (≤0,3), color sacado de
  la luz de la escena (no blanco fijo: tras el tono sale blanco puro), tamaño de punto por la altura real del lienzo
  (no un número fijo: con teleobjetivo salen enormes), apagarlas cerca de la cámara y con la velocidad del emisor
  (si no, se apilan detrás de lo que corre y la cámara que lo sigue ve borrones).
- (Pelo, 24/12) En WebGL sobre D3D (ANGLE), una rama `if` con derivadas o `texture()` dentro se ejecuta siempre por los
  dos lados: usar `textureLod(…, 0.)` y sacar `dFdx` fuera de las ramas. Compartir un programa entre dos materiales
  exige la misma clave: hasta la mezcla (opaco o no) cambia la clave.
- (Pelo, 24/12) `new THREE.Vector4()` vale (0,0,0,**1**): un uniforme «vacío» con w = 1 pintó una cicatriz sobre todo el
  galgo y lo volvió gris. Inicializar siempre a ceros a mano y leer el uniforme real en la tarjeta cuando algo no cuadra.
- (Pelo, 24/12) Sangre o suciedad sobre un pelaje: mezclarla según lo claro que sea el pelo (en negro casi solo se nota
  el brillo húmedo; si no, sale una mancha roja «pintada» encima), que envejezca (fresca brillante, seca oscura y mate),
  pocas gotas y un interruptor global que borre lo hecho al apagarlo.
- (24/12) Para probar que un efecto apagado (sangre) no deja nada, leer el estado real y no fiarse de las capturas: búfer de gotas vivas, uniformes del material con `renderer.properties.get(mat).uniforms` y llamadas efectivas a las funciones del suelo, con una pasada de control con el efecto encendido.
- Exposición automática: limitarla, o los colores claros salen pálidos.
- Niveles de detalle por distancia (animar uno de cada 2-3 fotogramas de lejos, sin sombra a más de 80 m).
- Sin topes de tiempo en las cargas: si caducan, salen modelos de respaldo y el jugador ve «todos iguales».
- Partículas (vaho, polvo): borde difuso con ruido, poca opacidad y nunca pegadas a la cámara.
- (24/12) Un cuerpo que la física saca de su sitio se sale de la esfera de recorte: quitar el recorte de la malla mientras manda la física.
- (24/12) Compilar el campo y los animales **a la vez** con `renderer.compileAsync` (no uno tras otro) bajó la carga completa de 17 s a 6-10 s; y se deja jugar antes con modelos sencillos que se cambian solos por los buenos al terminar.
- (24/12) Partículas que «respiran» (vaho) junto a la cámara salen como bolas blancas enormes: no emitir a menos de ~1,5 m y reducir el tamaño de cerca.
- (24/12) Postprocesado: una variante de material por calidad, con los uniformes compartidos y precompilada con `compileAsync` (con el destino de render correcto, pantalla o textura, porque cambia el programa): el primer paso a Alta bajó de 403 ms a 40 ms.
- (24/12) Movimiento y profundidad de campo en una sola recogida de muestras: la mitad de coste (2,2 → 1,1 ms a 1080p) y casi igual de bonito.
- (24/12) Resplandor (bloom): media de Karis en el primer nivel, o un brillo de un solo píxel (hielo, escarcha) se convierte en un borrón.
- (24/12) Cámara de retransmisión: suavizar la posición **relativa** a los perros, no la absoluta (si no, a 17 m/s se queda 10 m atrás); comprobar la vista contra el suelo hacia los perros, no hacia el punto al que mira; si para meter a la liebre los perros quedan diminutos, encuadrar solo a los perros.
- (24/12) Para encontrar qué objeto pinta un fallo: congelar la escena, esconder cada hijo de la escena por turno, pintar y contar píxeles del fallo en la misma tarea; ojo con objetos que se vuelven a hacer visibles solos en su `actualizar`.
- (24/12) Un plano a ras de suelo en un rastrojo necesita ~0,7 m de altura: más bajo, la paja tapa todo.
- (24/12) Si la cámara se sube para no meterse en el suelo, hay que hacerlo **antes** de calcular hacia dónde mira: al revés, el primer fotograma tras un corte puede mirar por encima de los animales (plano vacío). Y vigilar cada fotograma que el protagonista sale en cuadro y sin nada delante; si no, cambiar de costado.
- (24/12) Repetición de un lance: anclar la cámara al **punto del suceso** y de costado al rumbo que llevaba el animal **en ese instante** (no al de la cámara); mirar desde donde la cámara está de verdad tras suavizarla (si se calcula desde donde querría estar, se pierde al que pasa cerca); que nadie pase a menos de ~3 m; enfocar al más cercano.
- (24/12) La bajada automática de calidad no debe tocar la resolución: emborrona y el jugador lo nota más que perder sombras o postprocesado; además se guarda y el juego queda borroso para siempre.
- (24/12) Vaho al galope: en la realidad no se ve (la nube queda atrás); emitirlo a toda velocidad deja un reguero de bolas delante de la cámara que sigue.
- (24/12) Sombras sobre hierba y rastrojo: leer la sombra en la **base** de cada tallo (más un poco hacia el sol) y no en cada punto del tallo; filtrar con 8 muestras en disco de Poisson girado por píxel y **desenrolladas** (en un bucle, `texture2D` da el aviso X3595 y resultados raros); y rellenar la sombra con un poco de luz del sol rebotada en el suelo (≈ 0,1 × altura del sol). La sombra pasó de mancha azul casi negra con dientes a parda y suave, sin coste medible. Ojo: en three 0.160 el mapa de sombras es profundidad empaquetada en RGBA, no hay PCF por hardware.
- (24/12) Antes de llamar «fuga» a que suban geometrías y texturas al cambiar de calidad, repetir el ciclo varias veces: si solo sube la primera vez y luego se queda quieto, es subida perezosa de lo que esa calidad enseña, no una fuga.
- (24/12) Calcos en el suelo (huellas, sangre, marcas): un solo búfer circular de quads instanciados con su hora de nacimiento, que el sombreador desvanece y descarta solo; nada que borrar en JavaScript y una sola llamada de dibujo para todos los tipos. La forma se dibuja en el sombreador (manchas irregulares con senos del ángulo + gotitas), y cada suelo decide cuánto se ve (en barbecho se embebe, en escarcha y paja clara resalta). Siempre con interruptor para apagarlo del todo.
- (24/12) Al probar, no reutilizar un parámetro de la URL para dos cosas (`t` era a la vez el tiempo y el tipo de suelo): salía una hora no numérica y nada se dibujaba, y parecía un fallo del sombreador.
- (25/12) `compileAsync` solo sirve si se compila **para el mismo destino en que se va a pintar**: con postprocesado, la escena va a una textura (sin tono ni sRGB) y sus programas son otros. Si se precompila para la pantalla, el primer fotograma los compila todos de golpe (4,4 s con el menú congelado). Se hace con `setRenderTarget(textura de media precisión)` antes de `compileAsync` y devolviendo el destino después. Ojo: three no precompila los materiales de sombra.
- (25/12) Para saber qué sombreador tarda: apagar `KHR_parallel_shader_compile` (sustituir `getExtension` antes de cargar la página) y medir `getProgramInfoLog`, que espera a que acabe cada programa. Con `#define SHADER_NAME`/`SHADER_TYPE` y los uniformes propios se sabe de quién es. En D3D11 un solo programa enorme (117 KB, el de la piel del galgo) tarda de 3 a 9 s según lo ocupada que esté la CPU, y la compilación en paralelo no lo reparte.
- (25/12) Las cifras de carga en frío solo valen con un perfil nuevo en cada medida (sin caché de sombreadores) y con la máquina tranquila. El mismo código dio de 11,6 a 19 s según la carga de la CPU y la GPU.
- (25/12, animales) Detalles finos (borde del párpado, del labio) no se pueden pintar por vértice si la malla tiene 3 mm entre vértices: sale un «delineador» grueso y dentado. Dibujarlos en el sombreador con una curva analítica en coordenadas fijas del modelo (las de reposo), y dejar a los vértices solo lo grueso (quitar pelo, zonas).
- (25/12, animales) En una boca que se abre por pesos, cualquier vértice con pesos a medias delante de la comisura hace un pico al abrir: delante de la comisura, cada vértice entero de un hueso y cortar todo triángulo que una los dos labios.
- (25/12, animales) Un saco interior que se estira (boca) con ruido o degradados por vértice hace rayas: lo que se estira, de color liso y mate, y en sombra.
- (25/12, animales) Python también: un comentario `#` añadido a mitad de una línea con `;` se come el resto de la línea sin dar error (ya pasó con `//` en JS). Buscar `#` seguido de `;` antes de dar algo por hecho.
- (25/12, animales) Manchas raras en el pelo al plegarse la piel: comprobar primero sin pelo y medir triángulos dados la vuelta con las matrices de los huesos (normal con piel contra normal de la cara) antes de culpar a la textura.
- (25/12, pelo) three r160 crea el contexto WebGL **con alfa** aunque `alpha:false`: un material con alfa a la cobertura (`alphaToCoverage`) que escribe su alfa deja el borde medio transparente y asoma el fondo de la página (borde gris claro que parece un fallo de textura). Usar mezcla que no toque la alfa del destino. Para encontrarlo: pintar con colores de depuración por fases (solo color base, solo difusa, solo brillo) y leer los píxeles; si un color puro sale mezclado con gris, es transparencia.
- (25/12, pelo) Las capas de pelo del contorno se ven siempre de canto: no deben heredar el relieve por derivadas de la piel (normales al azar, puntos blancos y negros) ni el Fresnel entero (el cielo las blanquea). Y para saber si un píxel es contorno de verdad, mirar la cara real del triángulo (`cross(dFdx(p), dFdy(p))`), no la normal con piel: en los pliegues no coinciden.
- (25/12, pelo) Un relieve de rayas que sigue el peinado (`sin(v*1100)`) hace muaré donde el peinado gira (junto al ojo): apagarlo según `length(vec2(dFdx(v), dFdy(v)))` por la frecuencia.
- (25/12, animales) Rayas en una superficie que se estira (el fondo de la boca): cualquier dibujo calculado en coordenadas de reposo (crestas, ruido) o un atributo que cambia de un vértice a otro se estira con los triángulos y sale en rayas. Lo que se estira, sin dibujo y del mismo valor en todos sus vértices; el dibujo, solo en la parte rígida.
- (25/12, animales) Para encontrar agujeros y piezas que asoman: pintar cada zona de un color puro (dientes verde, saco azul...). Un trozo del color del fondo de la página es un agujero; un trozo azul donde no toca es una pieza que se sale (el saco de la boca asomaba bajo la trufa).
- (25/12, animales) `discard` en cualquier rama de un sombreador apaga la prueba de profundidad temprana para todo el material (aquí costó ~20 % de fps). Para las caras de atrás, mejor `return` con un color fijo al principio de `main`. Y medir fps siempre alternando versiones en la misma sesión: con la tarjeta compartida, una sola pasada puede salir un 30 % arriba o abajo.
- (25/12, animales) Los pesos de piel con mezcla más ancha en axila e ingle solo bajan un ~10 % los triángulos dados la vuelta en caídas extremas (la pata cruzada bajo el pecho no cabe en la piel lineal). Para que no se vea la rendija, dibujar la piel por las dos caras con la de atrás oscura y barata, y oscurecer donde la cara real y la normal con piel no coinciden.
- (25/12, animales) Detalles finos (bigotes, uñas, dientes) como piezas aparte dentro de la misma malla con su propia zona: no añaden llamadas de dibujo. Antes de soldarlos a la piel, buscar el vértice de piel en el hueso correcto (un bigote del labio de arriba que nace en la mandíbula flota al abrir la boca).
- (25/12, campo) Un suelo «pixelado» de cerca puede no ser la textura: la tarjeta interpola los texels con pesos de solo 8 bits. Si se usa un ruido muy estirado (una textura de 256 a escala de cientos de metros) para desplazar otra textura, el desplazamiento va a escalones de pocos centímetros y el suelo sale en rombos. Interpolar en el sombreador (4 `texelFetch` y `mix`) o no usar esa lectura para desplazar. Para encontrarlo: pintar solo la textura cruda (sale bien) y luego la cuenta completa (sale mal).
- (25/12, campo) Hierba pisada que dura: una textura pequeña (128×128, 25 cm) que sigue a la cámara de forma toroidal, vaciando las filas que entran por el borde; guarda hacia dónde cae el tallo y cuánto, y se apaga sola. Una lectura por vértice y nada más.
- (25/12, campo) Cuando un dato viaja entre módulos con un ángulo, comprobar el convenio (rumbo 0 = +Z con x = sin, o ángulo 0 = +X con x = cos): las huellas salieron giradas un día entero sin que nadie lo notara. Mejor pasar vectores.
- (25/12, caballo) Rayas finas que «parecen relieve» en una malla: antes de culpar a la textura o al mapa de normales, quitar cada cosa (mapa de normales, textura de color, sombras, malla de pelo) por separado; aquí eran las venas que pedía el propio módulo a pelo.js con demasiada fuerza en la pata.
- (25/12, campo) Otra vez: un `//` dentro de una línea de GLSL con más código detrás rompió el sombreador (VALIDATE_STATUS false). En GLSL de una línea, siempre `/* */`.

## 4. Jugabilidad y equilibrio
- Equilibrar con **simulaciones de cientos de partidas** y objetivos escritos (iguales ~50 %, mejor 65-75 %).
- Si cambia la semilla del mapa o la física, **volver a medir** el equilibrio.
- Lo que el usuario quiere suele ser «que pase solo y yo lo dirijo» (los galgos corren solos; el jugador suelta).
- (24/12) En competición, el azar del día de cada galgo (`AJ.dia`) es el mando más limpio del equilibrio: 0,03 → 0,08 llevó «mejor contra peor» del 80 % al 70 % sin tocar a los iguales (50 %). Medir con 1000 duelos: con 300 la cifra baila ±3 puntos.

## 5. Interfaz
- El ratón bloqueado (pointer lock): Esc solo **abre** la pausa, y solo se vuelve a bloquear con un clic del jugador.
  Hubo un fallo por la carrera entre `pointerlockchange` y el `keydown` de Escape.
- Lista para «profesional»: título con escena 3D, tutorial que se puede saltar, ajustes completos (gráficos por partes,
  volúmenes por canal, teclas, subtítulos, daltonismo), carga con barra real, pausa, resultados, guardado y reconexión.
- Tiempo del menú a poder jugar: menos de 12 s con un perfil nuevo.
- (24/12) Detectar el táctil al cargar **y al redimensionar** (`pointer: coarse`, `maxTouchPoints`, pantalla pequeña): si solo se mira al primer toque, en móvil salen ayudas de teclado.
- (24/12) Un aviso tipo «haz clic para mirar» cuando el ratón no está bloqueado evita que el jugador crea que el juego se ha colgado.
- (24/12) Al reasignar teclas, todos los textos que nombran teclas (ayuda, botones, tutorial, avisos) deben leer la tecla asignada, no la de serie.
- (24/12) Los guiones de prueba de otros agentes usan los `id` de los botones: rehacer un menú sin cambiar esos `id`.
- (24/12) Probar el móvil con toques de verdad por CDP (`Emulation.setTouchEmulationEnabled` + `Input.dispatchTouchEvent`) y comprobar con `elementFromPoint` que nada tapa el botón: la palanca táctil tapaba «Listo» y en un móvil apaisado (390 px de alto) unos botones pisaban a otros. Esconder los mandos táctiles cuando hay un panel o una ventana delante.
- (24/12) Con mando, los textos de los botones deben nombrar el botón del mando («Listo (A)»), y en táctil no nombrar teclas; la repetición tiene que poder saltarse con A/B, no solo con Espacio.
- (24/12) El mando se prueba sin hardware sustituyendo `navigator.getGamepads` antes de cargar la página (`Page.addScriptToEvaluateOnNewDocument`) con botones y ejes que el guion cambia.
- (25/12) Una prueba que «a veces» falla puede estar mirando un dato viejo: la prueba del caballo andaba hacia `G.cama` cuando la liebre ya había saltado (al pasar a caballo) y se había reencamado en otro sitio. Hay que apuntar al estado vivo (`G.Q`, la liebre más cercana), y repetir la prueba 10 veces o más, registrando la fase en cada segundo, en las condiciones de la batería (mismos tiempos, misma carga).
- (25/12) Los textos de botones que crea otro módulo (como la barra de la repetición de camaras.js) deben pedir el texto a quien sabe cómo se juega (`op.textoSaltar()`), y leerlo en cada fotograma: el jugador puede coger el mando a mitad.
- (25/12) Retransmisión de un suceso con física (una caída): encuadrar el **cuerpo de verdad** (un hueso del animal), no la posición lógica de la simulación, que sigue corriendo mientras el cuerpo rueda. Una cámara quieta de costado, algo por delante (al caer a 17 m/s rueda unos 10 m), que dure hasta que el animal vuelve a correr. Exponer `CAM.estado()` para las pruebas: si el módulo falla y el juego pasa a otra cámara en silencio, la prueba puede «pasar» de casualidad.

## 6. En línea
- Un anfitrión que decide y valida todo; los demás solo mandan acciones.
- Probar siempre con 2 y con 4 navegadores, incluido alguien que se va a media partida.
- (24/12) Reconexión: que el invitado mande un identificador fijo de su pestaña; el anfitrión guarda 2 min sus puntos y se los devuelve si vuelve.
- (24/12) Efectos que dejan huella en el mundo (sangre, marcas) se disparan con el suceso que manda el anfitrión, no con la animación local de cada pantalla: así todos ven lo mismo. Y el contenido delicado va con un ajuste para quitarlo, que se pasa a todos los módulos.
- (24/12) La repetición no debe reutilizar los mismos animales que el juego si estos guardan estado (una liebre «tumbada» en la boca): usar copias para repetir, o la repetición les cambia la acción y rompe la animación en curso.

## 7. Sonido
- Las pruebas de los agentes **siempre con `--mute-audio`**: un día sonaron por los altavoces del usuario.
- Medir con `OfflineAudioContext` (picos < 0,9, sin clics); limitador al final; volumen por buses.
- (24/12) Sucesos violentos (mordida, cobro): el realismo está en el cuerpo del suceso (chasquido de mandíbula, golpe, rodar, jadeo después), no en el dolor; el chillido del animal, corto y bajo. Si una función ya existente cambia de sentido con un argumento nuevo (`cobro()` frente a `cobro(pos)`), mantener la llamada vieja tal cual y avisar en NOTAS.md.
- (24/12) Sin altavoces no se puede escuchar: además de picos y RMS, pintar espectrogramas de cada sonido (página de prueba que manda el PNG) para ver formantes, ritmo y colas antes de darlo por bueno.

## 8. Forma de trabajar del taller
- Cada agente es dueño de sus archivos; lo ajeno se pide en `NOTAS.md`.
- El que lleva `index.html` acaba siendo el cuello de botella de enganchar lo de todos: darle tiempo para integrar.
- Un agente de Calidad con una batería de pruebas reutilizable pasa todo cada 30-40 min y al final da el veredicto.
- Cada agente escribe su propio script de estado: compartirlo hizo que uno escribiera la ficha de otro.
- Si se acaba el límite de uso, retomar a cada agente con un mensaje (no lanzar uno nuevo).
- Assets solo CC0 o CC-BY de fuentes oficiales, con créditos.
- (24/12) La API de Wikimedia limita (429 y «search too busy»): buscar archivos por prefijo (`list=allimages`) y bajar despacio.
- (24/12) La sincronización hace commit de todo cada 30 s: no dejar `__pycache__` ni temporales en el repositorio.
- (24/12, campo) Relieve procedural: no sacarlo con `dFdx/dFdy` de una textura ampliada (sale un escalón por texel y por bloque de 2×2 píxeles, se ve pixelado); tomar 2-4 muestras de la textura en UV y pasar el gradiente a pantalla con `dFdx(uv)`.
- (24/12, campo) Los rellenos interiores de copa (poliedros oscuros) deben desvanecerse de cerca y de canto: desde abajo asoman como bloques negros de aristas rectas. Con alpha-to-coverage el corte es duro en el umbral: degradar con la propia textura para que el borde sea orgánico.
- (24/12, campo) Para medir fps en las pruebas: poner `auto=0` en los ajustes (si no, el juego baja calidad a mitad de la prueba), alternar antes/después en la misma sesión (se puede servir la versión vieja con CDP `Fetch.fulfillRequest` sin tocar el archivo) y mirar si otro programa usa la GPU.
- (25/12, física) En un muñeco de partículas (PBD), un sólido pequeño (la pelvis: 4 partículas) puede saltar a la otra solución del ajuste de forma y darse la vuelta: atarlo a su tramo de columna con un tope de ángulo y limitar cuánto gira por paso.
- (25/12, física) Si las correcciones de los topes se convierten en velocidad, sumadas lanzan el cuerpo (rebotes de medio metro): que las correcciones no den velocidad y, en caídas, que las restricciones puedan parar pero no lanzar hacia arriba. Para girar un cuerpo que está en el suelo, darle velocidad angular, no mover posiciones (el suelo, al sacar las patas, lo dispara).
- (25/12, física) Medir la piel en la malla, no solo en el esqueleto: % de área de triángulos dados la vuelta (normal de la cara frente a la de sus vértices girada por su hueso) y estiramiento de aristas, comparado con el galope. Y medir siempre la versión vieja en la misma prueba (servirla por CDP `Fetch.fulfillRequest`).
- (25/12, física) Las tiras de prueba que simulan sin dibujar cada fotograma caen en el nivel de detalle «fuera de cuadro» (1 de cada 6): salen fotogramas viejos o vacíos. Para pruebas, `sinLod` o fijar `performance.now`. Para ver una caída en el juego, `Page.startScreencast` (30 fps) en vez de capturas sueltas (cada una tarda ~2 s).
- (25/12, física) Física secundaria barata y creíble: un muelle amortiguado por pieza (oreja, cola, mandíbula) movido por **fuerzas de inercia** del cuerpo (aceleración lateral v·ω, frenada, cambio brusco de giro, golpe vertical), no por senos: así rebota cuando debe. Comprobar el **signo** midiendo dónde acaba la punta en el marco de la cabeza (aquí +x es la izquierda: la primera versión mandaba las orejas hacia dentro de la curva).
- (25/12, física) Si un muelle se escribe como «aceleración = fuerza − k·x», la fuerza tiene que ir multiplicada por k o el efecto sale mil veces más pequeño (orejas que se movían 0,3°). Medir la amplitud en grados antes de mirar capturas.
- (25/12, física) Pruebas síncronas (bucle sin dibujar): nada que dependa de `performance.now()` dentro de la animación; usar el reloj del propio animal (`marcha.t`). Y en una prueba con animales que se desplazan de lado, girar el cuerpo hacia donde va: si no, la inclinación inventa choques que en el juego no hay.
- (25/12, física) Contacto entre animales: medir la distancia entre los **cuerpos que se ven** (un hueso), no entre las posiciones lógicas; si la simulación los separa con un círculo grande, el «choque» se ve como empujón a distancia.
- (25/12, física) Un parón largo en el perfil (`getProgramInfoLog`) es compilación de sombreadores: comparar con la versión vieja en la misma prueba antes de culpar al cambio propio.
- (25/12, física) Un ajuste «baja lo que falte» escrito como `objetivo = max(actual + falta, …)` es un trinquete: con `falta = 0` el objetivo es el valor actual y nunca vuelve. Hay que usar la holgura con signo (negativa si sobra) y registrar la variable en el juego real: aquí el galgo iba 11 cm agachado en todas las carreras y nadie lo había medido.
- (27/12, criadero) Ropa para un animal con esqueleto (manta, arnés): en vez de colgarla de un hueso, hacerla `SkinnedMesh` con el mismo esqueleto y `bindMatrix` que la piel, y a cada vértice copiarle los pesos del vértice de piel más cercano **entre los que mandan los huesos del tronco** (si no, la manta se va con el muslo). El perfil del lomo se mide en la propia malla: vale para cachorros y para cada talla.
- (27/12, criadero) Un nombre de clase genérico (`.cu`) en un módulo que pinta su propia pantalla choca con las reglas de otro (`ui.css` tenía `.cu>div{flex-direction:column}` y las pestañas salieron en columna). Prefijar siempre con el id del módulo y no dar por hecho que el CSS de fuera no cambia: mirar las capturas después de cada ronda de otros agentes.
- (27/12, criadero) Dinero compartido entre módulos: una sola clave de `localStorage` con un formato trivial (un entero) que cualquiera puede leer y escribir sin cargar el módulo del otro. Acordarlo en NOTAS.md antes de programar: dos agentes estuvimos a punto de crear dos monederos.
- (27/12, criadero) Retrato de un personaje para una ficha: `renderer.render()` y `toDataURL()` en la misma tarea (sin `preserveDrawingBuffer`) y recortar alrededor de la proyección del cuerpo; esperar a que la cámara se haya asentado (2-3 s) o sale movido.
- (30/12, albañil) Un robot que juega por la API de entrada (apuntar con la cámara y pulsar) termina todos los encargos en segundos si se simula sin pintar (`JUEGO.ciego`): prueba que cada nivel se puede acabar, no solo que carga.
- (30/12, albañil) Palma y dorso: comprobar el signo de la normal de la palma por separado en cada mano. Con el signo cambiado los dedos parecen agarrar, pero se cierran al revés y la mano «queda rara» sin que se sepa por qué.
- (30/12, albañil) Láminas transparentes casi pegadas (lechada bajo la cara de un azulejo): `polygonOffset` negativo las pone por delante de la pieza y tapan el dibujo entero en ángulos rasantes. Separarlas de verdad y sin desplazamiento.
- (30/12, albañil) Suelos enrasados: abrir el terreno con rectángulos en el sombreador (`discard`) es mucho más creíble que poner una tarima encima, y no cuesta geometría.
- (30/12, albañil) MakeHuman (CC0) da vecinos distintos cambiando edad, peso, cara, ropa y pelo; las camisetas traen logotipo: repintar la zona de tela por UV.
- (30/12, albañil) El mayor salto de aspecto por hora de trabajo: materiales fotografiados (ambientCG), cielo HDR real que también ilumina (Poly Haven) y sombras de contacto. Muy por delante de afinar texturas hechas por código.
- (30/12, albañil) Suelo mate que brilla como agua a lo lejos: bajar `specularF90` y `specularColor` en el sombreador del suelo; subir la rugosidad no basta.
- (30/12, albañil) Ruido por píxel en el suelo costaba 6 ms a 1080p en una GTX 1650: leerlo de una textura de 128. Medir ocultando grupos de objetos antes de optimizar.
- (30/12, albañil) Capas casi pegadas (fratasado sobre hormigón): al terminar la obra, fijar la altura de abajo en vez de fiarse de la tolerancia de juego, o salen rayas.
- (30/12, albañil) El sincronizador publica cada poco: cambios grandes, a ficheros `.new` y renombrar al final; si no, la web queda rota a medias.

