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
