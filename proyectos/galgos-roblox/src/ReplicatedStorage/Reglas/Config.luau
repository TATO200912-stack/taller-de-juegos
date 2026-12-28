--!strict
-- Galgos en la llanura (Roblox) · constantes y equilibrio, portados del juego web (proyectos/galgos/juego/index.html)
-- La lógica trabaja en METROS; el mundo de Roblox en studs: ESC studs por metro.

local Config = {}

Config.ESC = 3.5 -- studs por metro (1 stud ≈ 0,28 m)
Config.LIEBRES = 6 -- liebres por partida
Config.MAX_JUGADORES = 6
Config.FOTO_HZ = 15 -- fotos de estado por segundo hacia los clientes
Config.AGUA = 4 -- tragos de agua por galguero y partida

-- colores de collar de cada galguero (como el web)
Config.COLORES = {
	Color3.fromRGB(200, 55, 31),
	Color3.fromRGB(47, 95, 174),
	Color3.fromRGB(224, 162, 27),
	Color3.fromRGB(63, 138, 74),
	Color3.fromRGB(124, 74, 158),
	Color3.fromRGB(232, 226, 210),
}
Config.NOMBRES_COLOR = { "rojo", "azul", "amarillo", "verde", "morado", "blanco" }

-- cualidades de 1 a 5: velocidad, fondo, quiebro y vista
Config.COLLERAS = {
	{ n = "La viva", d = "Salen como un tiro y se apagan pronto.", g = {
		{ n = "Centella", p = "canela", c = { 5, 2, 3, 4 } },
		{ n = "Lucero", p = "blanco", c = { 4, 3, 3, 3 } },
	} },
	{ n = "La dura", d = "Fondo de sobra para carreras largas.", g = {
		{ n = "Barcina", p = "barcino", c = { 3, 5, 3, 3 } },
		{ n = "Moruno", p = "negro", c = { 3, 5, 2, 4 } },
	} },
	{ n = "La lista", d = "Huelen el quiebro y cortan bien.", g = {
		{ n = "Golondrina", p = "berrendo", c = { 3, 3, 5, 4 } },
		{ n = "Tordo", p = "canela", c = { 4, 2, 5, 2 } },
	} },
}

-- suelos: g = agarre, v = velocidad
Config.SU = {
	rastrojo = { g = 1, v = 1 },
	barbecho = { g = 0.84, v = 0.96 },
	siembra = { g = 0.92, v = 0.982 },
	camino = { g = 1.04, v = 1.01 },
	linde = { g = 0.9, v = 0.96 },
}

-- equilibrio: el del web salvo lance 0,43→0,7 y cerca 15,8→15,0, porque aquí los perdederos están más cerca
-- (270-410 m): medido con 100 carreras simuladas, 31 % cobradas, 4 quiebros y 36 s de media (con los del web, 6 %)
Config.AJ = {
	susto = 16, sustoV = 1.8, nula = 20, tope = 90, qd = 0.42, qv = 0.6, agarre = 10.5,
	reac = 0.5, lance = 0.7, qmin = 620, lejos = 12, cerca = 15.0, punta = 17.4, gasto = 4.5,
	galgo = 1, ac = 1.6, cq = 3, ca = 2,
}

-- búsqueda «normal» del web: cuántas liebres hay, a cuántos metros salta, cuándo empieza a haber pistas
Config.BUS = { n = 2, ra = 7, t0 = 30, lenta = 1.4 }

-- acciones de los animales: se mandan como número en la foto de estado
Config.ACC = {
	"idle", "alerta", "andar", "trotar", "galopar", "saltar", "derrapar", "lanzar", "cobrar", "volver",
	"jadear", "beber", "tumbado", "tropiezo", "caer", "encamada", "quiebro", "llevada",
}
local accN: { [string]: number } = {}
for i, a in ipairs(Config.ACC) do
	accN[a] = i
end
Config.ACC_N = accN

-- nombres bonitos de perdederos
Config.LIN = { monte = "el monte", linde = "la linde", vivar = "el vivar" }

return Config
