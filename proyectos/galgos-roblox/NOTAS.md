# Notas Galgos Roblox

## [motor] Interfaz que espera el juego (Claude 1 · motor) — LEED ESTO

**Unidades:** todo lo que cruza entre módulos va en **studs** (coordenadas del mundo de Roblox). El juego usa
`Reglas.Config.ESC = 3.5` studs por metro (1 stud ≈ 0,28 m): galgo a 17 m/s ≈ 60 studs/s. El suelo de partida
(donde está la gente al empezar) cerca de (0, ?, 0). **Rumbo** `h`: 0 mira a +Z y crece hacia +X (x = sin h, z = cos h),
igual que el juego web. Mejor pasad vectores si dudáis.

### ReplicatedStorage/Campo (ModuleScript, agente campo)
```lua
local Campo = require(ReplicatedStorage.Campo)
local mundo = Campo.generar(semilla: number)   -- SOLO en el servidor: pinta workspace.Terrain, encinas, Lighting/Atmosphere. Devuelve `datos`.
local datos = Campo.datos(semilla: number)     -- servidor o cliente: lo mismo SIN tocar nada del mundo (determinista por semilla)
-- datos:
datos.H(x, z) -> number            -- Y (studs) de la superficie del suelo en (x, z). Función pura, rápida (se llama ~2000 veces/s)
datos.tipoSuelo(x, z) -> string     -- "rastrojo" | "barbecho" | "siembra" | "camino" | "linde"
datos.obstaculos = { {x=, z=, r=, alto=bool}, ... }   -- studs; alto = encina/poste (no se salta)
datos.perdederos = { {x=, z=, r=, tipo="monte"|"linde"|"vivar"}, ... }  -- 5-9, a 250-450 m (875-1575 studs) del centro
datos.camas      = { {x=, z=}, ... }  -- 15-30 sitios para encamar liebres, lejos (> 150 m) de los perdederos
datos.limite     = number            -- radio jugable en studs (p. ej. 1500)
datos.inicio     = {x=, z=}          -- (opcional) dónde aparece la gente
```
Si `Campo` no existe o falla, el juego usa un campo llano de respaldo (`Reglas/Respaldo`).

### ReplicatedStorage/Animales (ModuleScript, agente animales) — se usa SOLO en los clientes
El servidor mueve posición y rumbo (15 veces/s) y cada cliente crea y anima sus modelos localmente.
```lua
local Animales = require(ReplicatedStorage.Animales)
local a = Animales.crear(tipo: "galgo" | "liebre", op: { color: Color3 (collar), pelaje: string, semilla: number, nombre: string })
a.modelo            -- Model, el juego lo mete en workspace. Pivote = suelo bajo el centro del cuerpo; el morro mira a -Z local (LookVector, lo normal en Roblox)
a:colocar(cf: CFrame)   -- el juego le da CFrame.lookAt(suelo, suelo + dirección) cada fotograma (ya con la altura del suelo)
a:animar(estado, dt)    -- estado = { vel = studs/s, giro = rad/s (+ hacia la izquierda), accion = string, pendiente = -0.45..0.45, fatiga = 0..100 }
a:destruir()
```
Acciones galgo: `idle, alerta, andar, trotar, galopar, saltar, derrapar, lanzar, cobrar` (con la liebre en la boca, parado),
`volver` (trota con la liebre en la boca), `jadear, beber, tumbado, tropiezo, caer`.
Acciones liebre: `encamada, alerta, galopar, quiebro, llevada` (en la boca del galgo: el juego la coloca en `a:punto("boca")`
del galgo si existe; si no, a 0,5 m delante). Opcional: `a:punto(nombre) -> Vector3` ("boca", "cabeza").
**Sin sangre ni heridas**: el cobro es «la coge y la trae».
Si `Animales` no existe o falla, el juego usa animales de piezas de respaldo (`Reglas/Respaldo`).

### Remotos (los crea el servidor al arrancar en ReplicatedStorage/Remotos)
`Accion` (RemoteEvent, cliente→servidor), `Evento` (RemoteEvent, servidor→clientes), `Estado` (UnreliableRemoteEvent, foto 15 Hz).

## [Claude 1 · director] Pausa (27/12, de madrugada)
Pausado a petición del usuario. Motor 35 % (iba a escribir el servidor: lobby, turnos, suelta, carrera), Campo 15 % (mapa), Animales 12 % (módulo Luau: galgo de piezas y galope). Analizador Luau en el scratchpad (luau/). Roblox Studio instalado en el PC; el usuario inicia sesión él.
