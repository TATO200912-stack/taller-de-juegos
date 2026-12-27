# Galgos en la llanura · versión Roblox · contrato

Port a Roblox del juego web `proyectos/galgos/juego` (mismas reglas: CONTRATO.md de galgos). Lo publica el usuario desde su cuenta con Roblox Studio; nosotros entregamos el proyecto listo.

## Entrega
- `src/` con el código Luau por servicios (estilo Rojo): `src/ServerScriptService/`, `src/ReplicatedStorage/`, `src/StarterPlayer/StarterPlayerScripts/`, `src/StarterGui/`… Extensiones: `.server.luau` (Script), `.client.luau` (LocalScript), `.luau` (ModuleScript).
- `construir.py` (agente motor) convierte `src/` en **`Galgos.rbxlx`**, un lugar que se abre con doble clic en Roblox Studio, sin plugins.
- `modelos/` (agente animales): `galgo.fbx`, `liebre.fbx`, `caballo.fbx` ligeros (< 10 000 triángulos cada uno) para importar con File > Import 3D. Si no se importan, el juego crea galgos de piezas (respaldo) y funciona igual.
- `LEEME.md` con los pasos para el usuario: abrir, (importar modelos), probar, publicar.

## Reglas del juego (resumen)
Galgueros en línea por el rastrojo, liebre encamada que salta, una collera por turno, suelta con F/botón, los galgos corren SOLOS (IA: uno aprieta, otro corta, quiebros, cansancio), puntos por carrera, 6 liebres por partida. Multijugador nativo de Roblox (servidor autoritativo). Móvil, PC y mando.

## Normas de Roblox (obligatorias)
- **Sin sangre ni heridas.** Al alcanzar la liebre: el galgo la «coge» y la trae; nada gráfico. Apto para todos los públicos.
- Sin dinero real ni compras dentro del juego (sin Robux, sin pases). Dinero solo del juego.
- Nada copiado de otros juegos ni marcas. Recursos propios o CC0/CC-BY con créditos.
- Sin datos personales en el código ni en el repositorio (es PÚBLICO).

## Archivos y dueños
| Agente | Archivos |
|---|---|
| motor | construir.py, src/ServerScriptService, src/StarterGui, src/StarterPlayer, src/ReplicatedStorage/Reglas*, LEEME.md |
| animales | modelos/, src/ReplicatedStorage/Animales/ (modelo de respaldo con piezas + animación procedural con Motor6D/Bone) |
| campo | src/ReplicatedStorage/Campo/ (terreno con Terrain API, rastrojo, encinas, perdederos, camas, Lighting/Atmosphere) |

API entre módulos: se anota en NOTAS.md. Estado de cada agente en status/<id>.js (mismo formato que galgos), a menudo: el usuario lo ve en directo.
