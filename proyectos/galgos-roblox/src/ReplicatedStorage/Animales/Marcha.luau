--!strict
-- Marcha: animación procedural (sin clips) portada del motor del juego web, versión barata para móvil.
-- Matemática pura, sin API de Roblox: devuelve ángulos por junta. Api.luau los aplica a Motor6D.Transform o Bone.Transform.
-- Marco de cada junta: ejes del animal (delante = -Z, arriba = +Y, derecha = +X).
--   rx > 0: el extremo de la pieza va hacia delante/arriba (pata adelante, morro arriba, tronco delantero arriba).
--   rz > 0: se inclina hacia la izquierda.  y: subida del tronco en metros (solo "Cuerpo").
-- Andaduras del galgo (motor.js): paso, trote y galope rotatorio de doble suspensión
--   (TD -> TI -> suspensión extendida -> DI -> DD -> suspensión recogida). La liebre corre a saltos.

local Marcha = {}

local PI, TAU = math.pi, math.pi * 2
local sin, cos, exp, clamp = math.sin, math.cos, math.exp, math.clamp

local function suave(a: number, b: number, x: number): number
	local t = clamp((x - a) / (b - a), 0, 1)
	return t * t * (3 - 2 * t)
end
local function frac(x: number): number
	return x - math.floor(x)
end

export type Andadura = {
	f: (number) -> number, -- zancadas por segundo según la velocidad en m/s
	d: { number }, -- fracción de apoyo {manos, pies}
	toq: { number }, -- fase en que pisa cada pata {DI, DD, TI, TD}
	amp: { number }, -- {adelante mano, atrás mano, adelante pie, atrás pie} en rad
	flex: { number }, -- en el vuelo: {codo, carpo, babilla, corvejón}
	esp: number, -- flexión de la columna (rad)
	bote: number, -- subida del tronco (m)
	cabeceo: number, -- balanceo del tronco (rad)
}

local ANDADURAS: { [string]: { [string]: Andadura } } = {
	galgo = {
		andar = { f = function(v) return 0.92 + 0.6 * v end, d = { 0.62, 0.62 }, toq = { 0.25, 0.75, 0, 0.5 },
			amp = { 0.38, 0.34, 0.34, 0.38 }, flex = { 0.45, 0.9, 0.55, 0.55 }, esp = 0, bote = 0.006, cabeceo = 0.015 },
		trotar = { f = function(v) return 1.45 + 0.34 * v end, d = { 0.43, 0.43 }, toq = { 0.5, 0, 0, 0.5 },
			amp = { 0.5, 0.45, 0.45, 0.5 }, flex = { 0.6, 1.3, 0.8, 0.85 }, esp = 0.03, bote = 0.014, cabeceo = 0.02 },
		galopar = { f = function(v) return math.min(3.9, 3.25 + 0.015 * v) end, d = { 0.30, 0.30 }, toq = { 0.42, 0.55, 0.055, 0 },
			amp = { 0.85, 0.75, 0.95, 0.75 }, flex = { 1.0, 2.0, 1.1, 1.25 }, esp = 0.2, bote = 0.03, cabeceo = 0.04 },
	},
	liebre = {
		galopar = { f = function(v) return 1.7 + suave(0, 4, v) + 0.062 * v end, d = { 0.22, 0.30 }, toq = { 0.5, 0.62, 0.035, 0 },
			amp = { 0.8, 0.7, 1.0, 0.9 }, flex = { 0.9, 1.4, 1.3, 1.5 }, esp = 0.3, bote = 0.025, cabeceo = 0.05 },
	},
}
ANDADURAS.liebre.andar = ANDADURAS.liebre.galopar
ANDADURAS.liebre.trotar = ANDADURAS.liebre.galopar

-- Posturas (se mezclan con suavidad). cuello/cabeza: + levanta · pitch: + levanta el tronco delantero · dy en m
-- boca 0..1 · lengua 0/1 · orejas 0 plegadas atrás .. 1 tiesas · cola: + levanta · patas: postura de patas fija
type Postura = { dy: number?, pitch: number?, cuello: number?, cabeza: number?, boca: number?, lengua: number?, orejas: number?, cola: number?, patas: string? }
local POSTURAS: { [string]: { [string]: Postura } } = {
	galgo = {
		idle = { cuello = 0.12, orejas = 0.35, cola = 0 },
		andar = { cuello = 0.04, orejas = 0.3, cola = 0.05 },
		trotar = { cuello = -0.05, orejas = 0.2, cola = 0.15 },
		galopar = { cuello = -0.42, cabeza = 0.3, orejas = 0, cola = 0.55 },
		quiebro = { cuello = -0.3, cabeza = 0.2, orejas = 0.1, cola = 0.7 },
		derrapar = { dy = -0.06, pitch = 0.1, cuello = -0.1, orejas = 0.25, cola = 0.6, patas = "frena" },
		lanzar = { dy = -0.04, pitch = -0.04, cuello = -0.15, cabeza = 0.12, orejas = 0.7, cola = 0.25, boca = 0.1 },
		coger = { dy = -0.05, pitch = -0.22, cuello = -1.05, cabeza = -0.15, boca = 0.7, cola = 0.4, patas = "coger" },
		llevar = { cuello = 0.3, cabeza = -0.1, boca = 0.35, orejas = 0.3, cola = 0.35 },
		beber = { dy = -0.07, pitch = -0.28, cuello = -1.2, cabeza = -0.35, boca = 0.15, lengua = 1, orejas = 0.2, patas = "abre" },
		jadear = { cuello = 0.05, cabeza = -0.05, boca = 0.5, lengua = 1, orejas = 0.25 },
		tumbado = { dy = -0.36, pitch = 0.0, cuello = 0.15, orejas = 0.15, cola = -0.1, patas = "tumbado" },
		encamada = { dy = -0.36, pitch = 0.0, cuello = 0.15, orejas = 0.15, cola = -0.1, patas = "tumbado" },
		alerta = { dy = 0.005, cuello = 0.35, cabeza = 0.05, orejas = 0.95, cola = 0.35 },
		saltar = { pitch = 0.25, cuello = -0.1, cabeza = 0.2, orejas = 0.1, cola = 0.5 },
		cobrar = { cuello = 0.3, cabeza = -0.1, boca = 0.35, orejas = 0.4, cola = 0.45 },
		volver = { cuello = 0.25, cabeza = -0.1, boca = 0.35, orejas = 0.3, cola = 0.3 },
		tropiezo = { dy = -0.08, pitch = -0.3, cuello = -0.3, cabeza = 0.3, orejas = 0.3, cola = 0.6, patas = "frena" },
		caer = { dy = -0.3, pitch = -0.1, cuello = 0.1, orejas = 0.2, cola = 0.2, patas = "tumbado" },
	},
	liebre = {
		idle = { dy = -0.035, pitch = 0.25, cuello = 0.05, cabeza = -0.15, orejas = 1, patas = "sentada" },
		andar = { orejas = 0.9 },
		trotar = { orejas = 0.7, cuello = -0.05 },
		galopar = { orejas = 0.45, cuello = -0.1, cabeza = 0.05 },
		quiebro = { orejas = 0.6, cuello = -0.1 },
		derrapar = { orejas = 0.6, pitch = 0.1 },
		encamada = { dy = -0.075, pitch = -0.05, cuello = -0.25, cabeza = 0.15, orejas = -0.15, patas = "encamada" },
		tumbado = { dy = -0.075, pitch = -0.05, cuello = -0.25, cabeza = 0.15, orejas = -0.15, patas = "encamada" },
		llevar = { orejas = 0.1, cuello = -0.3, patas = "floja" }, -- la lleva el galgo: cuerpo flojo, sin nada gráfico
		coger = { orejas = 0.1, patas = "floja" },
		llevada = { dy = 0.5, pitch = -0.1, orejas = 0.0, cuello = -0.3, patas = "floja" },
		alerta = { dy = -0.01, pitch = 0.35, cuello = 0.15, cabeza = -0.2, orejas = 1.1, patas = "sentada" },
	},
}
-- patas fijas: {hombro, codo, carpo, cadera, babilla, corvejón}
local PATAS: { [string]: { number } } = {
	frena = { 0.55, 0, 0, 0.55, -0.45, 0.4 },
	coger = { 0.3, 0, 0, 0.2, -0.25, 0.2 },
	abre = { 0.12, 0, 0, 0, 0, 0 },
	tumbado = { 1.42, -0.2, 0.15, 1.05, -2.35, 1.55 },
	sentada = { 0.05, 0, 0, 1.1, -2.1, 1.25 },
	encamada = { -0.25, 0.9, -1.1, 1.2, -2.4, 1.5 },
	floja = { 0.25, 0.2, -0.3, -0.35, -0.3, 0.35 },
}

local GALGO_JUNTAS = {
	"Cuerpo", "Pecho", "Grupa", "Cuello", "Cabeza", "Mandibula", "OrejaI", "OrejaD",
	"BrazoI", "BrazoD", "AntebrazoI", "AntebrazoD", "ManoI", "ManoD",
	"MusloI", "MusloD", "PiernaI", "PiernaD", "CanaI", "CanaD", "Cola1", "Cola2", "Cola3",
}
Marcha.JUNTAS = GALGO_JUNTAS
-- largo de la pata (m) de cada especie (Api lo copia de Especies)
local ESPECIE_PATAS: { [string]: number } = { galgo = 0.56, liebre = 0.18 }
Marcha.LARGO_PATAS = ESPECIE_PATAS

export type Estado = { vel: number?, giro: number?, accion: string?, pendiente: number?, fatiga: number? }
export type Junta = { rx: number, ry: number, rz: number, y: number }

-- Estado interno de cada animal
function Marcha.nuevo(tipo: string, semilla: number?)
	local s = semilla or 1
	local st = {
		tipo = tipo,
		fase = frac(s * 0.6180339),
		t = s * 3.7,
		out = {} :: { [string]: Junta },
		pos = { dy = 0, pitch = 0, cuello = 0, cabeza = 0, boca = 0, lengua = 0, orejas = 0.35, cola = 0, wpatas = 0 } :: { [string]: number },
		patas = "frena",
		velS = 0, velAnt = 0, aF = 0,
		ore = 0, oreV = 0, cola = 0, colaV = 0, colaL = 0, colaLV = 0,
		roll = 0, ry = 0, marcha = "idle", lengua = false,
		f1 = { 0, 0 }, f2 = { 0, 0 }, f3 = { 0, 0 }, h1 = { 0, 0 }, h2 = { 0, 0 }, h3 = { 0, 0 },
	}
	for _, j in GALGO_JUNTAS do
		st.out[j] = { rx = 0, ry = 0, rz = 0, y = 0 }
	end
	return st
end

-- Ángulos de una pata en la fase fi (0 = pisa). Devuelve proximal, medio, distal.
local function pata(fi: number, d: number, A: number, B: number, f1: number, f2: number, mano: boolean): (number, number, number)
	if fi < d then
		local u = fi / d
		local base = A - (A + B) * u
		-- en el apoyo la articulación media cede un poco (amortigua)
		local c = sin(PI * u) * 0.12
		if mano then
			return base, -c, c * 1.5
		else
			return base, -c, c
		end
	end
	local u = (fi - d) / (1 - d)
	local base = -B + (A + B) * suave(0, 0.85, u)
	local s = sin(PI * u)
	if mano then
		-- el carpo se pliega pronto y se estira antes de pisar
		local sc = sin(PI * math.min(1, u * 1.35))
		return base, f1 * s, -f2 * sc
	else
		return base, -f1 * s, f2 * s
	end
end

local function pon(o: Junta, rx: number, ry: number, rz: number)
	o.rx, o.ry, o.rz = rx, ry, rz
end

local function galguero(st: any, e: Estado, dt: number, vm: number)
	local out = st.out
	local corre = vm > 2.6
	local f = corre and (1.1 + 0.12 * vm) or (0.55 + 0.32 * vm)
	st.fase = frac(st.fase + f * dt)
	local k = clamp(vm / 1.6, 0, 1)
	local amp = (corre and 0.75 or 0.45) * k
	local sw = sin(st.fase * TAU)
	local lanzar = e.accion == "lanzar"
	pon(out.MusloI, sw * amp, 0, 0)
	pon(out.MusloD, -sw * amp, 0, 0)
	pon(out.BrazoI, lanzar and 1.3 or (-sw * amp * 0.8), 0, 0)
	pon(out.BrazoD, (lanzar and 0.4 or (sw * amp * 0.8)) + (corre and 0.5 or 0), 0, 0)
	out.Cuerpo.y = math.abs(cos(st.fase * TAU)) * 0.025 * k
	out.Cuerpo.rx = 0
	pon(out.Pecho, corre and -0.15 or 0, 0, 0)
	pon(out.Cabeza, (st.t * 0.4) % 1 < 0.1 and 0.05 or 0, sin(st.t * 0.3) * 0.2, 0)
	return out
end

-- Calcula la postura de este fotograma. e.vel en studs/s; e.giro en rad/s (+ = izquierda).
function Marcha.pose(st: any, e: Estado, dt: number, studsPorMetro: number): { [string]: Junta }
	dt = clamp(dt, 0, 0.1)
	st.t += dt
	local tipo = st.tipo
	local vm = math.max(0, (e.vel or 0) / studsPorMetro)
	local giro = e.giro or 0
	-- velocidad suavizada y aceleración hacia delante (para orejas y cola)
	local a = 1 - exp(-dt * 8)
	local velS = st.velS + (vm - st.velS) * a
	st.aF = st.aF + (((velS - st.velS) / math.max(dt, 1e-3)) - st.aF) * a
	st.velS = velS
	if tipo == "galguero" then
		return galguero(st, e, dt, vm)
	end

	local acc = e.accion
	local marcha: string
	if acc == "andar" or acc == "trotar" or acc == "galopar" then
		marcha = acc
	elseif acc == "llevada" or acc == "encamada" or acc == "tumbado" or acc == "caer" then
		marcha = "idle"
	elseif tipo == "liebre" then
		marcha = vm > 0.15 and "galopar" or "idle"
	else
		marcha = vm < 0.12 and "idle" or vm < 1.75 and "andar" or vm < 4.3 and "trotar" or "galopar"
	end
	if marcha ~= "idle" and vm < 0.05 then
		marcha = "idle"
	end
	local posturas = POSTURAS[tipo] or POSTURAS.galgo
	local objetivo: Postura = (acc and posturas[acc]) or posturas[marcha] or posturas.idle
	if acc == "quiebro" and marcha == "idle" then
		marcha = "galopar"
	end
	st.marcha = marcha

	-- mezcla suave de la postura
	local p = st.pos
	local b = 1 - exp(-dt * 7)
	p.dy += ((objetivo.dy or 0) - p.dy) * b
	p.pitch += ((objetivo.pitch or 0) - p.pitch) * b
	p.cuello += ((objetivo.cuello or 0) - p.cuello) * b
	p.cabeza += ((objetivo.cabeza or 0) - p.cabeza) * b
	p.boca += ((objetivo.boca or 0) - p.boca) * (1 - exp(-dt * 12))
	p.orejas += ((objetivo.orejas or 0.3) - p.orejas) * b
	p.cola += ((objetivo.cola or 0) - p.cola) * b
	-- cansado (fatiga > 65): jadea con la boca abierta aunque corra
	local cansado = tipo == "galgo" and (e.fatiga or 0) > 65 and acc ~= "cobrar" and acc ~= "volver" and acc ~= "llevar"
	if cansado then
		p.boca += (0.45 - p.boca) * (1 - exp(-dt * 6))
	end
	st.lengua = (objetivo.lengua or 0) > 0.5 or cansado
	local quiere = objetivo.patas
	if quiere then
		st.patas = quiere
	end
	p.wpatas += ((quiere and 1 or 0) - p.wpatas) * (1 - exp(-dt * 5))

	local out = st.out
	local and_ = marcha ~= "idle" and (ANDADURAS[tipo] or ANDADURAS.galgo)[marcha] or nil
	local f1, f2, f3, h1, h2, h3 = st.f1, st.f2, st.f3, st.h1, st.h2, st.h3
	local fase, bob, pitchM, flexv = 0, 0, 0, 0
	if and_ then
		local f = and_.f(vm)
		st.fase = frac(st.fase + f * dt)
		fase = st.fase
		local esp = ESPECIE_PATAS[tipo] or 0.56
		local dM, dP = and_.d[1], and_.d[2]
		local A1, B1, A2, B2 = and_.amp[1], and_.amp[2], and_.amp[3], and_.amp[4]
		-- amplitud justa para que el pie no patine: barrido en el apoyo = velocidad * tiempo de apoyo
		local k = clamp(vm * dM / (f * esp) / (A1 + B1), 0.15, 1)
		local kf = math.max(k, 0.5)
		for i = 1, 4 do
			local mano = i <= 2
			local fi = frac(fase - and_.toq[i])
			local x, y, z
			if mano then
				x, y, z = pata(fi, dM, A1 * k, B1 * k, and_.flex[1] * kf, and_.flex[2] * kf, true)
			else
				x, y, z = pata(fi, dP, A2 * k, B2 * k, and_.flex[3] * kf, and_.flex[4] * kf, false)
			end
			local idx = mano and i or i - 2
			if mano then
				f1[idx], f2[idx], f3[idx] = x, y, z
			else
				h1[idx], h2[idx], h3[idx] = x, y, z
			end
		end
		if marcha == "galopar" then
			flexv = and_.esp * k * cos(TAU * (fase - 0.93))
			bob = and_.bote * k * cos(2 * TAU * (fase - 0.41))
			pitchM = and_.cabeceo * k * sin(TAU * (fase - 0.15))
		else
			bob = and_.bote * k * cos(2 * TAU * fase)
			pitchM = and_.cabeceo * k * sin(2 * TAU * fase)
		end
	else
		-- quieto: respiración
		local r = sin(st.t * 2.2) * 0.004
		for i = 1, 2 do
			f1[i], f2[i], f3[i], h1[i], h2[i], h3[i] = 0, 0, 0, 0, 0, 0
		end
		bob = r
	end
	-- patas fijas de la postura (mezcla)
	local w = p.wpatas
	if w > 0.001 then
		local pf = PATAS[st.patas] or PATAS.frena
		for i = 1, 2 do
			f1[i] += (pf[1] - f1[i]) * w
			f2[i] += (pf[2] - f2[i]) * w
			f3[i] += (pf[3] - f3[i]) * w
			h1[i] += (pf[4] - h1[i]) * w
			h2[i] += (pf[5] - h2[i]) * w
			h3[i] += (pf[6] - h3[i]) * w
		end
	end

	-- inclinación en las curvas (hacia dentro) y quiebro
	local quiebro = acc == "quiebro"
	local rollObj = clamp(math.atan(vm * giro / 9.81) * (quiebro and 1.1 or 0.7), -0.5, 0.5)
	st.roll += (rollObj - st.roll) * (1 - exp(-dt * 10))
	local ryObj = quiebro and clamp(giro * 0.12, -0.4, 0.4) or 0
	st.ry += (ryObj - st.ry) * (1 - exp(-dt * 12))

	-- muelles de orejas y cola movidos por las fuerzas del cuerpo (frenada, curva, bote)
	local K, C = 140, 14
	local fuerzaO = -st.aF * 0.035 + math.abs(vm * giro) * 0.01
	st.oreV += (K * (fuerzaO) - K * st.ore - C * st.oreV) * dt
	st.ore += st.oreV * dt
	local fuerzaC = -st.aF * 0.03
	st.colaV += (K * 0.6 * fuerzaC - K * 0.6 * st.cola - C * 0.8 * st.colaV) * dt
	st.cola += st.colaV * dt
	st.colaLV += (90 * (-vm * giro * 0.03) - 90 * st.colaL - 9 * st.colaLV) * dt
	st.colaL += st.colaLV * dt

	-- ===== aplicar =====
	local c = out.Cuerpo
	c.y = p.dy + bob
	c.rx = p.pitch + pitchM + math.atan(e.pendiente or 0) * 0.8
	c.ry = st.ry
	c.rz = st.roll
	pon(out.Pecho, -flexv, 0, 0)
	pon(out.Grupa, flexv * 0.8, 0, 0)
	-- el cuello compensa el cabeceo para que la cabeza vaya estable
	local cabG = and_ and sin(TAU * fase * (marcha == "galopar" and 1 or 2)) * 0.05 or sin(st.t * 0.7) * 0.03
	pon(out.Cuello, p.cuello - (p.pitch + pitchM) * 0.7 + flexv * 0.6, st.ry * -0.8 + sin(st.t * 0.37) * (and_ and 0 or 0.12), -st.roll * 0.5)
	pon(out.Cabeza, p.cabeza - cabG - (p.cuello * 0.35), 0, -st.roll * 0.3)
	pon(out.Mandibula, -p.boca * 0.55, 0, 0)
	-- orejas: 0 plegadas atrás, 1 tiesas
	local oreBase = 0.9 - p.orejas * 1.4
	local oreL = clamp(oreBase + st.ore, -1.2, 1.3)
	local giroOreja = tipo == "liebre" and 0.12 or 0.3
	pon(out.OrejaI, oreL, 0, -giroOreja * (1 - p.orejas))
	pon(out.OrejaD, oreL + sin(st.t * 1.3) * 0.04, 0, giroOreja * (1 - p.orejas))
	-- patas (I = izquierda; D = derecha)
	pon(out.BrazoI, f1[1], 0, 0); pon(out.AntebrazoI, f2[1], 0, 0); pon(out.ManoI, f3[1], 0, 0)
	pon(out.BrazoD, f1[2], 0, 0); pon(out.AntebrazoD, f2[2], 0, 0); pon(out.ManoD, f3[2], 0, 0)
	pon(out.MusloI, h1[1], 0, 0); pon(out.PiernaI, h2[1], 0, 0); pon(out.CanaI, h3[1], 0, 0)
	pon(out.MusloD, h1[2], 0, 0); pon(out.PiernaD, h2[2], 0, 0); pon(out.CanaD, h3[2], 0, 0)
	if (st.patas == "abre") and w > 0.01 then
		out.BrazoI.rz = -0.1 * w
		out.BrazoD.rz = 0.1 * w
	end
	-- cola: cuelga; al galopar se estira atrás y ondea
	local meneo = and_ and sin(TAU * fase) * 0.12 or sin(st.t * 1.1) * 0.06
	local colaRx = -(p.cola + st.cola)
	pon(out.Cola1, colaRx, st.colaL + meneo, 0)
	pon(out.Cola2, colaRx * 0.5, st.colaL * 0.6 + meneo * 0.8, 0)
	pon(out.Cola3, colaRx * 0.25 - 0.1 * (p.cola), st.colaL * 0.4 + meneo * 0.6, 0)
	return out
end


return Marcha
