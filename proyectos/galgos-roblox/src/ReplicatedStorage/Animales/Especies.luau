--!strict
-- Especies: datos puros (sin API de Roblox) de las piezas del modelo de respaldo.
-- Medidas en METROS, marco del juego web: +y arriba, +z delante, +x izquierda. Api.luau lo pasa a studs
-- (1 stud = 0,28 m) y al marco de Roblox (delante = -Z, derecha = +X).
-- Formas: e = elipsoide {cx,cy,cz, sx,sy,sz}; s = segmento elipsoidal {ax,ay,az, bx,by,bz, ancho, fondo, extra};
--         b = bola {cx,cy,cz, diámetro}; k = caja {cx,cy,cz, sx,sy,sz}; cil = disco a lo largo de un segmento {ax,ay,az, bx,by,bz, diámetro}
-- p = pieza padre; j = punto de la articulación (Motor6D animable). Sin j: soldada al padre.
-- Las piezas cuyo nombre acaba en "I" (izquierda) se copian solas en "D" con x cambiada de signo.
-- c = clave de color (ver Api.COLORES). sombra=false en piezas pequeñas. oculta=true: empieza invisible (lengua).

export type Pieza = { n: string, p: string?, j: { number }?, e: { number }?, s: { number }?, b: { number }?, k: { number }?, cil: { number }?, c: string, sombra: boolean?, oculta: boolean? }

local Especies = {}

-- ===================== GALGO ESPAÑOL (2,4 studs a la cruz) =====================
-- Fino, pecho muy profundo (hasta el codo), cintura muy recogida, grupa algo caída, patas largas y secas.
local LOMO = { 0, 0.60, -0.06 }
Especies.galgo = {
	altura = 0.65, -- m a la cruz
	patas = 0.56, -- largo de la pata (para que la zancada no patine)
	piezas = {
		{ n = "Cuerpo", p = "Raiz", j = LOMO, b = { 0, 0.60, -0.06, 0.02 }, c = "nada" },
		-- tronco delantero: costillar hondo
		{ n = "Pecho", p = "Cuerpo", j = LOMO, e = { 0, 0.505, 0.14, 0.185, 0.29, 0.44 }, c = "pelo" },
		{ n = "Antepecho", p = "Pecho", e = { 0, 0.50, 0.295, 0.145, 0.22, 0.15 }, c = "pelo" },
		{ n = "Cruz", p = "Pecho", e = { 0, 0.585, 0.235, 0.16, 0.15, 0.22 }, c = "pelo" },
		-- tronco trasero: lomo arqueado y vientre recogido
		{ n = "Grupa", p = "Cuerpo", j = LOMO, e = { 0, 0.565, -0.305, 0.165, 0.17, 0.23 }, c = "pelo" },
		{ n = "Lomo", p = "Grupa", e = { 0, 0.582, -0.11, 0.13, 0.12, 0.32 }, c = "pelo" },
		-- cuello largo y cabeza estrecha
		{ n = "Cuello", p = "Pecho", j = { 0, 0.60, 0.25 }, s = { 0, 0.585, 0.235, 0, 0.815, 0.395, 0.08, 0.11, 0.03 }, c = "pelo" },
		{ n = "Collar", p = "Cuello", cil = { 0, 0.655, 0.29, 0, 0.685, 0.31, 0.118 }, c = "collar", sombra = false },
		{ n = "Cabeza", p = "Cuello", j = { 0, 0.81, 0.39 }, e = { 0, 0.835, 0.435, 0.092, 0.09, 0.15 }, c = "pelo" },
		{ n = "Hocico", p = "Cabeza", s = { 0, 0.825, 0.46, 0, 0.772, 0.615, 0.054, 0.058, 0.0 }, c = "pelo" },
		{ n = "Nariz", p = "Cabeza", b = { 0, 0.775, 0.622, 0.03 }, c = "nariz", sombra = false },
		{ n = "OjoI", p = "Cabeza", b = { 0.037, 0.846, 0.482, 0.022 }, c = "ojo", sombra = false },
		{ n = "Mandibula", p = "Cabeza", j = { 0, 0.795, 0.45 }, s = { 0, 0.79, 0.46, 0, 0.758, 0.595, 0.044, 0.026, 0.0 }, c = "pelo", sombra = false },
		{ n = "Lengua", p = "Mandibula", s = { 0, 0.772, 0.52, 0, 0.738, 0.645, 0.034, 0.012, 0.0 }, c = "lengua", sombra = false, oculta = true },
		{ n = "OrejaI", p = "Cabeza", j = { 0.036, 0.872, 0.415 }, s = { 0.036, 0.872, 0.425, 0.05, 0.884, 0.345, 0.022, 0.048, 0.0 }, c = "oreja", sombra = false },
		-- mano: hombro, codo, carpo, dedos
		{ n = "BrazoI", p = "Pecho", j = { 0.056, 0.477, 0.27 }, s = { 0.056, 0.477, 0.27, 0.06, 0.343, 0.164, 0.068, 0.1, 0.06 }, c = "pelo" },
		{ n = "AntebrazoI", p = "BrazoI", j = { 0.06, 0.343, 0.164 }, s = { 0.06, 0.343, 0.164, 0.056, 0.135, 0.178, 0.042, 0.048, 0.02 }, c = "pelo" },
		{ n = "ManoI", p = "AntebrazoI", j = { 0.056, 0.135, 0.178 }, s = { 0.056, 0.135, 0.178, 0.056, 0.03, 0.198, 0.032, 0.035, 0.01 }, c = "pata" },
		{ n = "DedosI", p = "ManoI", e = { 0.056, 0.022, 0.215, 0.044, 0.034, 0.072 }, c = "pata", sombra = false },
		-- pie: cadera, babilla, corvejón, dedos
		{ n = "MusloI", p = "Grupa", j = { 0.05, 0.554, -0.318 }, s = { 0.05, 0.554, -0.318, 0.064, 0.377, -0.21, 0.085, 0.165, 0.07 }, c = "pelo" },
		{ n = "PiernaI", p = "MusloI", j = { 0.064, 0.377, -0.21 }, s = { 0.064, 0.377, -0.21, 0.058, 0.179, -0.356, 0.05, 0.08, 0.02 }, c = "pelo" },
		{ n = "CanaI", p = "PiernaI", j = { 0.058, 0.179, -0.356 }, s = { 0.058, 0.179, -0.356, 0.057, 0.03, -0.34, 0.034, 0.042, 0.01 }, c = "pata" },
		{ n = "DedosPI", p = "CanaI", e = { 0.057, 0.022, -0.322, 0.044, 0.034, 0.07 }, c = "pata", sombra = false },
		-- cola larga y baja, con gancho al final
		{ n = "Cola1", p = "Grupa", j = { 0, 0.60, -0.40 }, s = { 0, 0.60, -0.40, 0, 0.47, -0.47, 0.034, 0.034, 0.01 }, c = "pelo", sombra = false },
		{ n = "Cola2", p = "Cola1", j = { 0, 0.47, -0.47 }, s = { 0, 0.47, -0.47, 0, 0.32, -0.50, 0.025, 0.025, 0.01 }, c = "pelo", sombra = false },
		{ n = "Cola3", p = "Cola2", j = { 0, 0.32, -0.50 }, s = { 0, 0.32, -0.50, 0, 0.19, -0.465, 0.017, 0.017, 0.0 }, c = "pelo", sombra = false },
	} :: { Pieza },
	boca = { 0, 0.765, 0.58 }, -- donde lleva la liebre (Attachment "Boca" en la Cabeza)
}

-- ===================== LIEBRE IBÉRICA =====================
-- Lomo alto detrás, manos finas, pies traseros largos, orejas muy largas con punta negra, ojo grande y lateral.
Especies.liebre = {
	altura = 0.25,
	patas = 0.18,
	piezas = {
		{ n = "Cuerpo", p = "Raiz", j = { 0, 0.19, -0.03 }, b = { 0, 0.19, -0.03, 0.01 }, c = "nada" },
		{ n = "Pecho", p = "Cuerpo", j = { 0, 0.19, -0.03 }, e = { 0, 0.168, 0.06, 0.105, 0.125, 0.17 }, c = "pelo" },
		{ n = "Grupa", p = "Cuerpo", j = { 0, 0.19, -0.03 }, e = { 0, 0.188, -0.09, 0.13, 0.16, 0.21 }, c = "pelo" },
		{ n = "Lomo", p = "Grupa", e = { 0, 0.195, -0.01, 0.11, 0.125, 0.13 }, c = "pelo" },
		{ n = "Vientre", p = "Grupa", e = { 0, 0.13, -0.03, 0.085, 0.06, 0.19 }, c = "blanco", sombra = false },
		{ n = "Cuello", p = "Pecho", j = { 0, 0.19, 0.11 }, s = { 0, 0.185, 0.10, 0, 0.235, 0.155, 0.068, 0.07, 0.0 }, c = "pelo" },
		{ n = "Cabeza", p = "Cuello", j = { 0, 0.235, 0.15 }, e = { 0, 0.242, 0.172, 0.064, 0.068, 0.095 }, c = "pelo" },
		{ n = "Hocico", p = "Cabeza", e = { 0, 0.226, 0.212, 0.046, 0.046, 0.052 }, c = "pelo" },
		{ n = "Nariz", p = "Cabeza", b = { 0, 0.229, 0.238, 0.012 }, c = "nariz", sombra = false },
		{ n = "OjoI", p = "Cabeza", b = { 0.03, 0.252, 0.182, 0.022 }, c = "ojo", sombra = false },
		{ n = "OrejaI", p = "Cabeza", j = { 0.016, 0.272, 0.158 }, s = { 0.016, 0.272, 0.158, 0.026, 0.385, 0.112, 0.02, 0.045, 0.0 }, c = "pelo", sombra = false },
		{ n = "PuntaI", p = "OrejaI", s = { 0.024, 0.365, 0.12, 0.027, 0.392, 0.109, 0.018, 0.03, 0.0 }, c = "nariz", sombra = false },
		{ n = "BrazoI", p = "Pecho", j = { 0.03, 0.14, 0.09 }, s = { 0.03, 0.15, 0.09, 0.033, 0.08, 0.072, 0.03, 0.042, 0.01 }, c = "pelo" },
		{ n = "AntebrazoI", p = "BrazoI", j = { 0.033, 0.08, 0.072 }, s = { 0.033, 0.08, 0.072, 0.03, 0.018, 0.098, 0.018, 0.02, 0.005 }, c = "pelo", sombra = false },
		{ n = "ManoI", p = "AntebrazoI", j = { 0.03, 0.018, 0.098 }, e = { 0.03, 0.01, 0.106, 0.022, 0.018, 0.036 }, c = "blanco", sombra = false },
		{ n = "MusloI", p = "Grupa", j = { 0.045, 0.18, -0.12 }, s = { 0.045, 0.19, -0.13, 0.055, 0.10, -0.05, 0.06, 0.115, 0.02 }, c = "pelo" },
		{ n = "PiernaI", p = "MusloI", j = { 0.055, 0.10, -0.05 }, s = { 0.055, 0.10, -0.05, 0.05, 0.05, -0.15, 0.03, 0.045, 0.01 }, c = "pelo", sombra = false },
		{ n = "CanaI", p = "PiernaI", j = { 0.05, 0.05, -0.15 }, s = { 0.05, 0.05, -0.15, 0.047, 0.012, -0.04, 0.03, 0.026, 0.005 }, c = "blanco", sombra = false },
		{ n = "Cola1", p = "Grupa", j = { 0, 0.21, -0.19 }, e = { 0, 0.212, -0.205, 0.05, 0.05, 0.04 }, c = "blanco", sombra = false },
		{ n = "ColaNegra", p = "Cola1", e = { 0, 0.228, -0.208, 0.04, 0.025, 0.035 }, c = "nariz", sombra = false },
	} :: { Pieza },
	boca = { 0, 0.22, 0.22 },
}

-- ===================== GALGUERO (personaje no jugador sencillo) =====================
-- Para los jugadores se usa su propio avatar; esto es para galgueros de la máquina si el motor los quiere.
Especies.galguero = {
	altura = 1.75,
	patas = 0.9,
	piezas = {
		{ n = "Cuerpo", p = "Raiz", j = { 0, 0.95, 0 }, k = { 0, 0.95, 0, 0.36, 0.12, 0.2 }, c = "pantalon" },
		{ n = "Pecho", p = "Cuerpo", j = { 0, 0.95, 0 }, k = { 0, 1.24, 0, 0.44, 0.58, 0.25 }, c = "chaqueta" },
		{ n = "Cuello", p = "Pecho", j = { 0, 1.52, 0 }, k = { 0, 1.56, 0, 0.12, 0.1, 0.12 }, c = "piel" },
		{ n = "Cabeza", p = "Cuello", j = { 0, 1.58, 0 }, e = { 0, 1.67, 0.01, 0.2, 0.25, 0.22 }, c = "piel" },
		{ n = "Gorra", p = "Cabeza", e = { 0, 1.765, 0.0, 0.225, 0.1, 0.235 }, c = "gorra", sombra = false },
		{ n = "Visera", p = "Cabeza", k = { 0, 1.752, 0.13, 0.17, 0.015, 0.09 }, c = "gorra", sombra = false },
		{ n = "BrazoI", p = "Pecho", j = { 0.27, 1.47, 0 }, k = { 0.27, 1.2, 0, 0.13, 0.58, 0.14 }, c = "chaqueta" },
		{ n = "ManoI", p = "BrazoI", k = { 0.27, 0.87, 0, 0.09, 0.1, 0.09 }, c = "piel", sombra = false },
		{ n = "MusloI", p = "Cuerpo", j = { 0.1, 0.92, 0 }, k = { 0.1, 0.5, 0, 0.16, 0.84, 0.18 }, c = "pantalon" },
		{ n = "BotaI", p = "MusloI", k = { 0.1, 0.06, 0.04, 0.15, 0.12, 0.27 }, c = "bota" },
	} :: { Pieza },
	boca = { 0, 0.88, 0.0 },
}

-- Juntas que anima Marcha (el resto va soldado)
Especies.JUNTAS = {
	"Cuerpo", "Pecho", "Grupa", "Cuello", "Cabeza", "Mandibula", "OrejaI", "OrejaD",
	"BrazoI", "BrazoD", "AntebrazoI", "AntebrazoD", "ManoI", "ManoD",
	"MusloI", "MusloD", "PiernaI", "PiernaD", "CanaI", "CanaD", "Cola1", "Cola2", "Cola3",
}

-- Copia las piezas "…I" en "…D" (x cambiada de signo)
local function espejar(lista: { Pieza }): { Pieza }
	local salida: { Pieza } = {}
	local function voltea(t: { number }?, idx: { number }): { number }?
		if not t then
			return nil
		end
		local r = table.clone(t)
		for _, i in idx do
			r[i] = -r[i]
		end
		return r
	end
	for _, pz in lista do
		table.insert(salida, pz)
		if string.sub(pz.n, -1) == "I" then
			local d: Pieza = table.clone(pz)
			d.n = string.sub(pz.n, 1, -2) .. "D"
			if pz.p and string.sub(pz.p, -1) == "I" then
				d.p = string.sub(pz.p, 1, -2) .. "D"
			end
			d.j = voltea(pz.j, { 1 })
			d.e = voltea(pz.e, { 1 })
			d.s = voltea(pz.s, { 1, 4 })
			d.b = voltea(pz.b, { 1 })
			d.k = voltea(pz.k, { 1 })
			d.cil = voltea(pz.cil, { 1, 4 })
			table.insert(salida, d)
		end
	end
	return salida
end

for _, nombre in { "galgo", "liebre", "galguero" } do
	local esp = (Especies :: any)[nombre]
	esp.piezas = espejar(esp.piezas)
end

return Especies
