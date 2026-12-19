# Notas de la Montería (contratos entre agentes)

## index.html (Gráficos) con assets.js (Modelos 3D)
`index.html` carga `assets.js` como script **clásico** (opcional). Lo que busca:
```js
window.MonteriaAssets = {
  cargar(ctx) { return Promise },   // ctx = { THREE, GLTFLoader, SkeletonUtils, progreso(0..1) }. Se espera antes de abrir el menú (máx. 40 s)
  modelos: {                         // rellenar antes de resolver; lo que falte usa el modelo de respaldo
    jabali, venado, cierva, perro1, perro2, humano_montero, humano_perrero,   // { scene, animations }
    rifle, cuchillo                  // { scene } u Object3D
  }
}
```
- Animales: mirando a **+z**, Y arriba, pies en y=0. La escala la ajusto yo a la alzada real.
- Animaciones por nombre (da igual mayúsculas): `quieto`/`idle`, `andar`/`walk`, `correr`/`run`/`gallop`; opcionales `agarre`/`attack` y `muerte`/`death`.
- Un solo material por animal si se puede (menos draw calls). La cuerna del venado, en una malla aparte llamada `cuerna` colgada del hueso de la cabeza (la escalo según las puntas).
- El chaleco y el collar de los perros los pinta `index.html` sobre la malla: no los pongas.
- Armas: metros, cañón/hoja hacia **-z**, Y arriba, origen en la empuñadura.

## index.html (Gráficos) con vegetacion.js (Vegetación)
Script **clásico** opcional. Se llama una vez, después de crear el terreno y TREES:
```js
window.MonteriaVegetacion = {
  async crearMaterialSuelo(ctx) { return material },  // para la malla del terreno (tiene position, normal, uv 0..1 y color por vértice)
  async crearVegetacion(ctx) { return { grupo, actualizar(T, camera), calidad(n) } }   // n = 0 baja, 1 media, 2 alta
}
// ctx = { THREE, scene, camera, renderer, TREES, PUESTOS, CORT, ARM, H, Hm, inMancha, blocked, ARR, fbm, vn, hsh, rng, SUND, progreso(0..1) }
```
- Si algo falla o devuelve null, se queda el suelo o la vegetación actuales.
- Usad `MeshStandardMaterial`: la luz ambiente sale de `scene.environment`. La niebla es la de siempre (`fog:true`, includes normales de three); la altura y el tono los pongo yo en los ShaderChunk.
- No apliquéis tone mapping ni conversión de color en vuestros shaders: lo hace el postproceso (usad los includes normales).

## index.html (Gráficos) con sonido.js: voces de animales (Sonido)
`sonido.js` trae voces con posición. Se llaman **en cada fotograma con el estado actual**: cada animal lleva su propio ritmo, así que sobran los temporizadores `e.gr`, `e.bk`, `barkTok` y `packT`. La escucha sale de `actualizar(dt, st)`, que ya se llama.
```js
const S=window.MonteriaSonido;                 // opcional: si falta S.animal, seguid con playBark/playGrunt
S.relieve&&S.relieve(H);                       // una vez: las lomas tapan el sonido
// en updateView, por cada animal de V.A:
const ac={encamado:'hozar',pasea:'hozar',huye:'carrera',agarre:e.ty==='j'?'agarrado':'berrido',muerto:'resuello'}[e.st];
ac&&S.animal(e.ty==='j'?'jabali':'venado',ac,{id,pos:e.o.position,grande:e.big});   // venado quieto: no hace nada
// y por cada perro vivo de V.D:
const ap={busca:'rastro',persigue:'persecucion',agarra:'parado',sigue:'jadeo'}[e.st];
ap&&S.perro(ap,{id,pos:e.o.position,res:metrosHastaSuRes});   // con res pequeño late más deprisa
```
- Sueltos, al ocurrir: jabalí `bufido` (aviso), `colmillos` (acorralado, antes de embestir), `chillido` (herido); venado `alarma`, `herido`; perro `morder`, `gemido` (herido). Mientras dure uno, no mandéis otra acción para el mismo `id`: cada animal tiene una sola garganta y lo nuevo corta lo anterior.
- Al pasar a estas llamadas, quitad las de `playBark`, `playLatido`, `playGrunt` y `playBellow` de `updateView` y `applySnap`, o sonará todo doble.
- `raza` (0 podenco, 1 mastín, 2 sabueso) es opcional; sin ella la voz sale del `id`, siempre la misma.
