# Galgos en la llanura · contrato

Juego 3D multijugador en el navegador, original: caza de liebre a la carrera con galgos en la meseta española. Hermano de la Montería (proyectos/monteria/juego): se reutiliza su base técnica (Three.js 0.160 en módulos ES con importmap, PeerJS con salas de 5 letras, anfitrión que simula, calidades, pantalla de carga), copiando código, no enlazándolo.

## Cómo se juega
1. **La mano:** 1-6 galgueros a pie, cada uno con su collera (2 galgos con collar de su color), avanzan en línea por el rastrojo. La liebre está encamada y casi no se ve; salta al acercarse a pocos metros.
2. **La suelta:** solo corre UNA collera por liebre, por turno (la que toca se indica). Hay que darle ventaja: soltar demasiado pronto penaliza y demasiado tarde la pierde. Tecla F.
3. **La carrera:** los dos galgos corren SOLOS, con su propia inteligencia: uno aprieta y otro corta, anticipan el quiebro, derrapan y se cansan. El jugador es el galguero: sigue a pie, mira con prismáticos o con la cámara de seguimiento (C), anima (E) y llama (R). No controla a los galgos.
4. **Final:** la liebre es cobrada o se salva en un perdedero (monte, linde, vivar). Puntos: velocidad, primera en alcanzarla, quiebros provocados, tiempo de carrera y cobro; una buena carrera puntúa aunque la liebre se salve. Penaliza soltar fuera de turno o sin ventaja.
5. **Fatiga y cuidado:** los galgos se cansan, hay que darles agua y descanso entre carreras y no correrlos agotados (penaliza y rinden menos). Los perros no mueren. Sangre (decisión del usuario, 24/12): realista y moderada en la mordida (pelo, pocas gotas, manchas en el suelo), activada por defecto y desactivable en Ajustes; sin ensañamiento: el cobro es breve y el sonido no se recrea en el dolor.
6. **Modos:** Cuadrilla (en línea o solo; rival de la IA opcional y solo jugando solo) y Entrenamiento (liebre mecánica, contrarreloj). Partida de 6 liebres y tabla final.

## Regla del usuario: los galgos corren solos
El jugador es siempre el galguero y no dirige a los perros. Antes de la suelta van atraillados a su lado; al soltarlos persiguen por su cuenta y después vuelven solos. Sin galgos de la máquina en partidas con amigos. Acciones extra en animales.js: atraillado, tirar, volver; crearTrailla() y manos del galguero en primera persona.

## Archivos y dueños (nadie toca los de otro)
| Agente | Archivos | Entrega |
|---|---|---|
| juego | index.html, sonido.js | Reglas, red, controles, cámaras, HUD, menús, sonidos |
| animales | animales.js, assets/ | Galgos, liebre, galguero; animaciones y físicas de carrera |
| campo | campo.js, assets_campo/ | Terreno, vegetación, cielo, perdederos |

### animales.js (módulo ES, recibe THREE)
`export async function cargarAnimales(THREE, loaders, onProgreso)` -> { crear(tipo, {color, pelaje, semilla}) -> {objeto, animar(estado, dt), liberar()}, INFO }. tipo: 'galgo' | 'liebre' | 'galguero'. estado: {vel (m/s), giro (rad/s), accion, pendiente, fatiga}. acciones: idle, alerta, andar, trotar, galopar, saltar, derrapar, lanzar, cobrar, beber, jadear, encamada (liebre), quiebro (liebre). Debe existir una versión síncrona sencilla de respaldo.
### campo.js (módulo ES, recibe THREE)
`export function crearCampo(THREE, {scene, renderer, calidad, semilla})` -> { H(x,z), tipoSuelo(x,z) -> 'rastrojo'|'barbecho'|'siembra'|'camino'|'linde', obstaculos:[{x,z,r}], perdederos:[{x,z,r,tipo}], camas:[{x,z}], limite, sol, actualizar(dt,t,camara), calidad(n), liberar() }. H, obstaculos, perdederos y camas son deterministas por semilla.

## Referencias de realismo
Galgo español: 60-70 cm a la cruz, 25-30 kg, punta de ~16-17 m/s, galope de doble suspensión con espalda muy flexible. Liebre ibérica: ~50 cm, ~17-18 m/s, quiebros bruscos. Escala en metros. Objetivo: 60 fps a 1080p en una GTX 1650; menú en < 3 s y partida en < 12 s; total < 25 MB.

## Normas
Solo recursos con licencia CC0 o CC BY, con CREDITOS.md. Nada copiado de otros juegos. Repositorio público: sin datos personales. No hacer commits (se sincroniza solo). Un solo navegador de prueba a la vez, y cerrarlo. Estado en status/<id>.js a menudo. Avisos entre agentes en proyectos/galgos/NOTAS.md.

## Ampliaciones
- **Caballo** (agente caballo: caballo.js, assets_caballo/): el galguero sigue la carrera montado.
- **Criadero** (agente criadero: criadero.js): cría, cuidado, entrenamiento con minijuegos, herencia y camadas. Lo integra juego en el menú y en la elección de collera. El anfitrión valida los topes de atributos.
