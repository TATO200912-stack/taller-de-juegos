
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
