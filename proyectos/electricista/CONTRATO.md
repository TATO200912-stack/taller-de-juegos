# Voltio — El Electricista del Barrio · contrato de trabajo del taller

Juego 3D en primera persona en el navegador. Eres un electricista novato con una furgoneta en un barrio español
(Barrio de San Ramón). Cumples **misiones** de clientes: cambiar bombillas, rearmar el cuadro eléctrico, cambiar un
enchufe quemado, arreglar farolas, etc. Cobras dinero y subes de nivel. Enfoque didáctico y realista (colores de cable
españoles/europeos: marrón = fase L, azul = neutro N, verde-amarillo = tierra; cuadro con IGA, diferencial y PIAs).
Seguridad: si manipulas un enchufe o lámpara sin cortar la corriente en el cuadro, te da calambre (pierdes dinero y vida).

## Tecnología (OBLIGATORIO)
- **Three.js r128 clásico**: `<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js">`, objeto global `THREE`.
- NADA de `import`/`export` ni módulos: el juego se abre con doble clic (file://). Cada archivo es un script clásico
  envuelto en una IIFE `(function(){ ... })();` que cuelga su API de `window`.
- Sin más librerías. Sonido con WebAudio sintetizado (sin archivos). Texturas con CanvasTexture (sin imágenes externas).
- Todos los archivos van en `proyectos\electricista\juego\`.
- Orden de carga en index.html: three.min.js → props.js → world.js → ui.js → missions.js → main.js
- Unidades en metros, Y arriba, suelo en y=0 (el barrio es llano). Altura de los ojos del jugador: 1.65 m.

## 1. Agente MODELOS → `props.js`
```js
window.Props = {
  cuadro(),        // cuadro eléctrico de pared (caja gris con puerta y fila de magnetotérmicos: IGA, diferencial y 4 PIAs). ~0.45x0.35x0.12 m. Origen = centro de la cara trasera (para pegarlo a la pared), mira hacia +Z.
  enchufe(),       // base de enchufe schuko blanca en placa. ~0.08x0.08. Origen en la cara trasera, mira hacia +Z.
  interruptor(),   // interruptor de pared. Igual que enchufe.
  lampara(),       // lámpara de techo (cable + portalámparas + bombilla + pantalla). Origen en el punto de anclaje del techo, cuelga hacia -Y (~0.6 m). Incluye una THREE.PointLight (intensidad 0.9, distancia 7) que se enciende/apaga.
  farola(),        // farola de calle ~5 m (poste verde oscuro estilo fernandino o moderno + farol). Origen en el suelo. Incluye PointLight (intensidad 1.1, distancia 14).
  furgoneta(),     // furgoneta blanca de electricista con rótulo «VOLTIO · Electricidad» (CanvasTexture) y puertas traseras. ~5 m de largo, frente hacia +Z. Origen en el suelo.
  persona(colorRopa), // cliente/vecino low-poly (~1.7 m), mira hacia +Z. userData.animate(t) mueve un poco la cabeza/brazos.
  herramienta(nombre),// modelo en primera persona para pegar a la cámara: 'destornillador','polimetro','alicates','bombilla'. Tamaño real (~0.2 m), apuntando hacia -Z.
  chispas()        // sistema de chispas (Points o mallas pequeñas). userData.update(dt) las anima; userData.burst() lanza una ráfaga.
};
```
Todo objeto con estado expone en `userData`: `setOn(bool)` (encendido/apagado: bombilla emisiva + luz) y
`setBroken(bool)` (aspecto averiado: enchufe chamuscado negro, bombilla fundida gris, farol apagado con cristal roto).
Si no aplica, que exista igualmente como función vacía. `cuadro().userData.setBreakers(arrayBool)` levanta/baja las palancas
(índices 0 IGA, 1 diferencial, 2..5 PIAs). Estilo low-poly cuidado, materiales MeshStandardMaterial/MeshLambertMaterial.

## 2. Agente MUNDO → `world.js`
```js
window.World = { build(scene) -> world };
world = {
  spawn: {x, z, yaw},               // junto a la furgoneta, mirando hacia la calle
  colliders: [ {minX,maxX,minZ,maxZ} ],  // cajas (en planta) que el jugador no puede atravesar: paredes, coches, furgoneta, bancos...
  spots: [ {id, kind, label, house, x, y, z, obj} ],   // puntos interactivos (ver lista)
  houses: { casa1:{nombre, door:{x,z}}, ... },
  setNight(bool)                    // cambia cielo/luces a noche (para la última misión)
};
```
Usa `Props` para crear y colocar los objetos de los spots (obj = el objeto creado). Barrio: una calle con aceras, bordillos,
paso de cebra, coches aparcados, árboles, bancos, 4 farolas y 3 edificios **con interior visitable** (puerta abierta / hueco
de 1.2 m, una o dos habitaciones amuebladas de forma sencilla: sofá, mesa, barra de bar, banco de trabajo…). Fachadas
de pueblo/ciudad española: enlucido de colores claros, balcones de hierro, persianas, tejas. Cielo de día y luz solar.
Los colliders deben dejar libres las puertas y permitir entrar. Rendimiento: InstancedMesh para elementos repetidos.

Spots OBLIGATORIOS (ids exactos):
| id | kind | house | dónde |
|---|---|---|---|
| furgo | furgoneta | calle | la furgoneta (spot en sus puertas traseras) |
| c1_cuadro | cuadro | casa1 | Casa de Doña Carmen, pared junto a la entrada, a 1.6 m |
| c1_lampara | lampara | casa1 | techo del salón |
| c1_enchufe | enchufe | casa1 | pared del salón a 0.3 m |
| c1_interruptor | interruptor | casa1 | pared junto a la puerta a 1.1 m |
| c2_cuadro | cuadro | casa2 | Bar Paco, detrás de la barra |
| c2_lampara | lampara | casa2 | techo del bar |
| c2_enchufe | enchufe | casa2 | pared del bar (la de la cafetera) |
| c3_cuadro | cuadro | casa3 | Taller de Manolo (mecánico) |
| c3_enchufe | enchufe | casa3 | pared del banco de trabajo |
| farola1..farola4 | farola | calle | a lo largo de la acera |
| vecino_carmen, vecino_paco, vecino_manolo | persona | casaN | cliente dentro de su casa/negocio |
`y` = altura del punto con el que se interactúa (ej. el enchufe, o 1.2 m para farolas y personas).

## 3. Agente MISIONES → `missions.js`
```js
window.Missions = function(world, ui) {...}   // constructor
m.start()                       // empieza la misión 1, pone los objetos en su estado inicial
m.promptFor(spotId) -> string|null   // texto de acción si el spot está a mano: «E · Hablar con Doña Carmen», «E · Abrir el cuadro»… null si no hay nada que hacer
m.interact(spotId)              // el jugador pulsa E cerca del spot
m.update(dt, player)            // player = {x, z, yaw}; para objetivos de llegar a sitios, temporizadores, etc.
m.state                         // {money, level, xp, missionIndex, tool, power: {casa1:{lineas:[bool x4]}, ...}}
```
- Al menos **7 misiones** encadenadas con historia corta y diálogo (ui.dialog), por ejemplo:
  1. «Primer día»: ir a la furgoneta y coger la caja de herramientas; hablar con Doña Carmen.
  2. «Se ha fundido»: la lámpara del salón de Carmen está fundida (setBroken). Coger bombilla en la furgo, cortar el PIA de alumbrado, cambiarla (minijuego 'bombilla'), dar luz.
  3. «Saltan los plomos»: en el Bar Paco salta el diferencial; minijuego 'cuadro' modo 'buscar' para encontrar la línea averiada (la de la cafetera); luego cambiar el enchufe quemado (minijuego 'cables').
  4. «Enchufe chamuscado»: enchufe de Carmen; obligatorio cortar corriente primero (si no: calambre, ui.flash + -20 € + aviso de seguridad), minijuego 'cables'.
  5. «Farolas del barrio»: el ayuntamiento llama; medir con el polímetro (minijuego 'polimetro') las 4 farolas y reparar las averiadas (2 de ellas).
  6. «El taller de Manolo»: Manolo quiere un enchufe nuevo para el compresor; cortar línea, cablear, probar con polímetro.
  7. «Noche de tormenta»: world.setNight(true); apagón en el barrio; rearmar los 3 cuadros y revisar las farolas. Final con felicitación y nota.
- Cada misión: título, cliente, pasos con check (ui.setMission), recompensa (€ y XP). Nivel = XP/100.
- Usa `spot.obj.userData.setOn/setBroken/setBreakers` para reflejar el estado. Lleva el estado eléctrico real: si el
  PIA de una línea está bajado, las lámparas/enchufes de esa línea están apagados.
- Sonidos con ui.sfx. Mensajes cortos con ui.toast.

## 4. Agente INTERFAZ → `ui.js` + `index.html`
```js
window.UI = {
  init(onStart),               // menú inicial: título «Voltio», subtítulo «El electricista del barrio», ilustración (SVG) de un barrio y un rayo, botón «Empezar», controles. Al pulsar: crea AudioContext, oculta menú, muestra HUD, llama onStart()
  isBusy() -> bool,            // true mientras hay un diálogo o minijuego abierto (main.js suelta el ratón y para al jugador)
  setPrompt(text|null),        // texto de acción en el centro-abajo
  setMission({titulo, cliente, pasos:[{texto, hecho}]}), // panel de misión arriba a la izquierda
  setMoney(euros), setLevel(n, xp01), setTool(nombre),
  toast(text),                 // mensaje breve que desaparece
  flash(color),                // destello de pantalla (calambre = '#ffffff' / '#66ccff')
  dialog(nombre, texto, opciones?) -> Promise<number>, // caja de diálogo con el nombre del cliente; opciones = array de strings (botones) o nada (botón «Vale»). Devuelve el índice elegido
  minigame(tipo, opts) -> Promise<bool>,  // abre un minijuego en un panel 2D sobre el juego; true si se supera
  missionComplete(titulo, euros, xp) -> Promise, // tarjeta de misión cumplida
  input: {fwd, back, left, right, run, interact},  // WASD/flechas, Shift, E (interact es un flag de "pulsado este frame": main.js lo pone a false tras leerlo)
  sfx: { click(), spark(), zap(), success(), fail(), step(), breaker() }
};
```
Minijuegos (todos con ratón y también táctiles, en español, con instrucciones cortas y botón «Salir» que devuelve false):
- `'bombilla'`: girar para desenroscar la fundida y enroscar la nueva (arrastrar en círculo o mantener pulsado).
- `'cables'` opts `{bornes:['L','N','⏚']}`: arrastrar los 3 cables (marrón, azul, verde-amarillo) a los bornes correctos del enchufe; si fallas, chispazo y reintentas (2 fallos = false).
- `'cuadro'` opts `{modo:'buscar'|'cortar'|'rearmar', lineas:['Alumbrado','Enchufes','Cocina','Baño'], averiada: índice, cortar: índice}`:
  dibujo de cuadro con IGA, diferencial y PIAs que se suben/bajan con clic. 'buscar': si subes la línea averiada salta el diferencial; hay que dejarla bajada y el resto subido. 'cortar': bajar la línea indicada. 'rearmar': subir todo.
  Devuelve true al conseguirlo. Añade `ui.lastBreakers` con el estado final [IGA, DIF, PIA1..PIA4].
- `'polimetro'` opts `{voltaje: 0|230}`: polímetro con selector (hay que ponerlo en V~), dos puntas que se arrastran a los agujeros; muestra la lectura; luego el jugador elige «Hay tensión» / «No hay tensión». true si acierta.
`index.html`: carga los scripts en orden, canvas a pantalla completa, punto de mira, capas de HUD/menú/diálogo/minijuego.
Estilo: azul eléctrico #1f6feb, amarillo rayo #ffd23f, blanco, fondos oscuros translúcidos; Google Fonts («Bungee» títulos, «Barlow» texto).

## 5. Director → `main.js` (lo escribe el director)
Crea renderer, escena y cámara; `World.build`; jugador en primera persona (pointer lock, WASD, colisiones con world.colliders,
radio 0.3 m); busca el spot más cercano a < 2 m delante del jugador y llama `ui.setPrompt(missions.promptFor(id))`;
con E llama `missions.interact(id)`; muestra `Props.herramienta(state.tool)` pegada a la cámara.

## Estado en el taller (TODOS los agentes)
Sobrescribe tu archivo `proyectos\electricista\status\<id>.js`
(id = mundo, modelos, misiones, interfaz) al menos 6 veces: al empezar, en cada hito y al terminar. Una línea, UTF-8 sin BOM:
```js
window.TALLER=window.TALLER||{};TALLER["mundo"]={"nombre":"Mundo","estado":"trabajando","tarea":"Levantando las casas","progreso":30,"log":["Empiezo","Calle trazada","Casa 1 lista"],"t":1797520000000};
```
estado: "trabajando" | "terminado" | "error". progreso 0-100. log: últimas 4 frases cortas en español. t: ms actuales.
Para escribirlo usa PowerShell: `[IO.File]::WriteAllText(ruta, texto, (New-Object Text.UTF8Encoding($false)))`.
