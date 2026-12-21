// Montería — cargador de recursos (módulo ES). Cómo integrarlo: NOTAS.md en la raíz del repositorio.
// No importa three: recibe THREE y los cargadores. Todo lo que falle queda en null y el juego usa lo suyo.
const BASE = new URL('./assets/', import.meta.url).href;

// Medidas en metros. Animales: patas en y=0, centrados, MIRAN A +Z. Armas: cañón/hoja hacia -Z, Y arriba, origen en la empuñadura.
// vel = velocidad (m/s) a la que cada animación no patina: accion.timeScale = velocidadReal / vel.
export const INFO = {
  venado:  { archivo: 'venado.glb',  alto: 1.72, cruz: 1.01, largo: 1.48, frente: '+Z', vel: { Walk: 0.99, Trot: 2.76, Gallop: 8.59 }, realista: true },
  cierva:  { archivo: 'cierva.glb',  alto: 1.12, cruz: .93,  largo: 1.36, frente: '+Z', vel: { Walk: 0.92, Trot: 2.56, Gallop: 8.16 }, realista: true },
  jabali:  { archivo: 'jabali.glb',  alto: .99,  cruz: .90,  largo: 1.87, frente: '+Z', vel: { Walk: 0.68, Trot: 2.23, Gallop: 5.42 }, realista: true },
  perro1:  { archivo: 'perro1.glb',  alto: .92,  cruz: .70,  largo: 1.20, frente: '+Z', vel: { Walk: 0.72, Trot: 2.29, Gallop: 7.96 }, raza: 'alano', collar: 'Collar', realista: true },
  perro2:  { archivo: 'perro2.glb',  alto: .82,  cruz: .58,  largo: 1.00, frente: '+Z', vel: { Walk: 0.67, Trot: 2.07, Gallop: 7.38 }, raza: 'podenco', collar: 'Collar', realista: true },
  rifle:   { archivo: 'rifle.glb',   largo: 1.23, frente: '-Z', agarre: [0, 0, 0], boca: [0, .03, -.93], culata: [0, -.06, .30], realista: true },
  cuchillo:{ archivo: 'cuchillo.glb',largo: .30,  frente: '-Z', agarre: [0, 0, 0], punta: [0, 0, -.24], realista: true },
  encina:  { archivo: 'encina.glb',  alto: 6.7, ancho: 9.5, tronco: .8, realista: true },
  arbusto: { archivo: 'arbusto.glb', alto: 1.2, ancho: 2.4, realista: true },
  jara:    { archivo: 'jara.glb',    alto: 1.4, ancho: 2.8, realista: true },
  roca:    { archivo: 'roca.glb',    alto: 1.0, ancho: 1.3, largo: 2.4, realista: true },
  roca2:   { archivo: 'roca2.glb',   alto: 1.5, ancho: 3.6, largo: 7.0, realista: true },
  cazador: { archivo: null } // no hay ninguno realista con licencia clara: se usa el del juego
};
// Animaciones de los animales: Idle Alerta Walk Trot Gallop Eating Hit Struggle(agarrado) Death(no repetir)
//   + Attack (venado, cierva, jabalí)   + Bite (agarra la pieza) y Bark (perros)

// repetir = metros que cubre una repetición de la textura
export const TEXTURAS = { tierra: 2.5, hojarasca: 2, pasto: 6, roca: 3 };

export async function cargarRecursos(THREE, { GLTFLoader, RGBELoader, SkeletonUtils } = {}, onProgreso) {
  const R = { texturas: {}, entorno: null, cieloJpg: null, modelos: {}, info: INFO };
  const claves = Object.keys(INFO), total = claves.length + Object.keys(TEXTURAS).length * 3 + 2;
  let hechos = 0;
  if (SkeletonUtils) clonador = SkeletonUtils;
  const paso = async (n, f) => { let r = null; try { r = await f(); } catch (e) { console.warn('[assets] no se pudo cargar', n, e && e.message); }
    hechos++; if (onProgreso) try { onProgreso(hechos / total, n); } catch (e) {} return r; };
  const tl = new THREE.TextureLoader();
  const textura = async (n, color) => { const t = await tl.loadAsync(BASE + n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (color) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const tareas = [];
  for (const n in TEXTURAS) tareas.push((async () => {
    const [map, normalMap, roughnessMap] = await Promise.all([
      paso(n + ' color', () => textura(`texturas/${n}_color.jpg`, true)), paso(n + ' normal', () => textura(`texturas/${n}_normal.jpg`)), paso(n + ' rough', () => textura(`texturas/${n}_rough.jpg`))]);
    R.texturas[n] = map ? { map, normalMap, roughnessMap, repetir: TEXTURAS[n] } : null;
  })());
  tareas.push(paso('cielo HDR', async () => { const t = await new RGBELoader().loadAsync(BASE + 'cielo/amanecer_1k.hdr'); t.mapping = THREE.EquirectangularReflectionMapping; R.entorno = t; }));
  tareas.push(paso('cielo JPG', async () => { const t = await tl.loadAsync(BASE + 'cielo/amanecer.jpg'); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; R.cieloJpg = t; }));
  for (const n of claves) tareas.push((async () => {
    R.modelos[n] = await paso(n, async () => { if (!INFO[n].archivo) return null;
      const g = await new GLTFLoader().loadAsync(BASE + 'modelos/' + INFO[n].archivo);
      g.scene.traverse(o => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = true; if (o.isSkinnedMesh) o.frustumCulled = false; });
      return { scene: g.scene, animations: g.animations, info: INFO[n] }; });
  })());
  await Promise.all(tareas);
  R.texturas.suelo = R.texturas.tierra;
  if (typeof window !== 'undefined') window.MonteriaAssets = R; // lo busca usarArma() de index.html
  return R;
}

let clonador = null;
// Copia independiente de un animal (esqueleto propio). color opcional: color del collar (perros).
export function clonarAnimado(modelo, { color, SkeletonUtils } = {}) {
  const S = SkeletonUtils || clonador; if (!modelo || !S) return null;
  const scene = S.clone(modelo.scene);
  if (color !== undefined) scene.traverse(o => { if (o.isMesh && o.material.name === 'Collar') { o.material = o.material.clone(); o.material.color.set(color); } });
  return { scene, animations: modelo.animations, info: modelo.info };
}
