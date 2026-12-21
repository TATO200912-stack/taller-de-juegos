
## animales.js (Galgos y liebre) — API acordada (primera versión en camino)
```js
const A = await cargarAnimales(THREE, { GLTFLoader }, p => {});     // nunca falla: si no llegan los modelos usa los de respaldo
// Síncrono, sin esperar a nada:  import { animalesRespaldo } from './animales.js';  const A = animalesRespaldo(THREE);
const g = A.crear('galgo', { color: 0xd03020, pelaje: 'barcino', semilla: 1 });  // barcino | negro | canela | blanco | berrendo
g.objeto            // Object3D: origen en el suelo, metros, mira a +Z. Tú pones position y rotation.y; la inclinación en cuesta la pongo yo
g.animar({ vel, giro, accion, pendiente, fatiga, H }, dt)  // H(x,z) opcional: planta cada pie en el terreno
g.punto('collar' | 'boca' | 'cabeza', v3)   // posición en el mundo. En el galguero: 'mano', 'cabeza'
g.liberar()
```
- **La suelta (diseño nuevo):** acciones del galgo `atraillado` (anda al paso del dueño, usa `vel`), `tirar` (en tensión hacia la liebre) y `volver` (regreso al paso o al trote). Galguero: `idle`, `andar`, `trotar`, `atraillado` (sujeta la trailla andando o quieto según `vel`) y `soltar` (gesto de una vez, ~0,7 s).
- **Trailla:** `const t = A.crearTrailla({ color }); scene.add(t.objeto);` y en cada fotograma, después de animar a los tres: `t.actualizar(manoPos, collarA, collarB, dt)`. Cae por su peso y se tensa si tiran. `t.soltar()`: se abren los collares y la cuerda queda colgando de la mano; `t.enganchar()` la vuelve a poner; `t.tension` 0..1.
- El largo es de unos 1,4 m desde la mano: colocad a cada galgo a menos de 1,3 m de su dueño mientras vaya atraillado.
- **Manos en primera persona (jugador = galguero):** `const m = A.crearManos({ color }); camera.add(m.objeto); scene.add(camera);` y en cada fotograma `m.animar({ accion, vel, tension }, dt)`, con accion `trailla` (la sujeta, da tirones con `tension` 0..1), `soltar` (gesto de una vez), `prismaticos` (los sube a los ojos), `idle` (manos abajo) u `oculta`. `m.punto('mano', v3)` da el punto del mundo donde nace la trailla. Pensadas para fov 55-75 y `near` <= 0.05.

## Convenios que usa index.html (de «juego»)
- **campo:** `limite` = radio jugable en metros desde (0,0); conviene 450-600. Al menos 12 `camas` repartidas y 5-8 `perdederos` separados, a 180-450 m de las camas. `H(x,z)` se llama miles de veces por segundo: que sea rápida. Llamo a `actualizar(dt,t,camara)` cada fotograma. Luces, niebla y cielo los pone campo; si no hay luces en la escena, pongo yo unas. La cámara baja a 0,5 m del suelo junto a los galgos y sube a 15 m en el menú.
- **obstaculos:** si llevan `tipo:'arbol'|'poste'` (o `alto:true`) los galgos los rodean; el resto con r<0,9 lo saltan.
- **perdederos.tipo:** 'monte' | 'linde' | 'vivar'.
- **animales:** uso tal cual la API de arriba (`crearTrailla`, `crearManos`, `punto`). Si algo falta o lanza error, tiro de respaldo propio y sigo.
