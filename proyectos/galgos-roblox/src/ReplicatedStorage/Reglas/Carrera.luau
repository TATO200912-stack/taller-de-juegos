-- Galgos en la llanura (Roblox) · física e inteligencia de la carrera (lógica pura, en metros)
-- Portado de proyectos/galgos/juego/index.html: fisPerro, esquiva, pasoLiebre, cerebro, pasoCarrera...
-- Rumbo: 0 mira a +Z y crece hacia +X (x = sin h, z = cos h).
-- No toca nada de Roblox: se puede probar con luau.exe y un mundo simulado.

local Config = require(script.Parent.Config)

local AJ, SU = Config.AJ, Config.SU
local sin, cos, abs, sqrt, floor = math.sin, math.cos, math.abs, math.sqrt, math.floor
local min, max, atan2, PI = math.min, math.max, math.atan2, math.pi
local TAU = PI * 2
local rnd = math.random

local M = {}

local function hypot(a: number, b: number): number
	return sqrt(a * a + b * b)
end
local function cl(v: number, a: number, b: number): number
	return if v < a then a elseif v > b then b else v
end
local function an(a: number): number
	return a - TAU * floor((a + PI) / TAU)
end
local function le(a: number, b: number, k: number): number
	return a + (b - a) * k
end
local function rr(a: number, b: number): number
	return a + (b - a) * rnd()
end
M.hypot, M.cl, M.an, M.le, M.rr = hypot, cl, an, le, rr

-- ================= MUNDO: lo que la simulación necesita del campo, en metros =================
-- datos: lo que da Campo.datos(semilla) (en studs); esc: studs por metro
function M.hacerMundo(datos: any, esc: number): any
	local G: { [number]: { any } } = {}
	local T = 8
	local obst = {}
	for _, o in ipairs(datos.obstaculos or {}) do
		local q = { x = o.x / esc, z = o.z / esc, r = (o.r or 1.75) / esc, alto = o.alto and true or false }
		if (o.r or 0) / esc >= 0.9 then
			q.alto = true
		end
		table.insert(obst, q)
		local k = floor(q.x / T) * 4096 + floor(q.z / T)
		local a = G[k]
		if not a then
			a = {}
			G[k] = a
		end
		table.insert(a, q)
	end
	local perd = {}
	for _, p in ipairs(datos.perdederos or {}) do
		table.insert(perd, { x = p.x / esc, z = p.z / esc, r = (p.r or 60) / esc, tipo = p.tipo or "monte" })
	end
	local camas = {}
	for _, c in ipairs(datos.camas or {}) do
		table.insert(camas, { x = c.x / esc, z = c.z / esc })
	end
	local H, TS = datos.H, datos.tipoSuelo
	local W = {
		obstaculos = obst,
		perd = perd,
		act = perd,
		camas = camas,
		lim = (datos.limite or 1500) / esc,
	}
	function W.H(x: number, z: number): number
		return H(x * esc, z * esc) / esc
	end
	function W.suelo(x: number, z: number): string
		if TS then
			return TS(x * esc, z * esc)
		end
		return "rastrojo"
	end
	function W.cerca(x: number, z: number, f: (any) -> ())
		local a, b = floor(x / T), floor(z / T)
		for i = a - 1, a + 1 do
			for j = b - 1, b + 1 do
				local q = G[i * 4096 + j]
				if q then
					for _, o in ipairs(q) do
						f(o)
					end
				end
			end
		end
	end
	return W
end

-- ================= GALGOS =================
-- b: galgo de la collera {n, p, c = {vel, fondo, quiebro, vista}, fo (forma 0..100)}
function M.nuevoPerro(b: any, pid: any, k: number, mul: number?): any
	return {
		pid = pid, k = k, n = b.n, c = b.c, fo = b.fo or 100, b = b, mul = mul or 1,
		x = 0, z = 0, h = 0, dv = 0, sp = 0, w = 0, f = 100, ago = false,
		trop = 0, salto = 0, lz = 0, cd = 0, gol = 0, ens = 0, ta = 0, der = 0, pe = 0, emp = 0, te = 0, cae = 0,
		tc = 0, rol = "", li = 0, dt0 = 0,
	}
end

local function suelo(W: any, x: number, z: number): any
	return SU[W.suelo(x, z)] or SU.rastrojo
end

-- i: {st giro -1..1, v velocidad deseada, sp esprinta, fr frena}
function M.fisPerro(W: any, d: any, i: any, dt: number)
	local s = suelo(W, d.x, d.z)
	local fx, fz = sin(d.dv), cos(d.dv)
	local aire = d.salto > 0
	d.pe = cl((W.H(d.x + fx * 1.5, d.z + fz * 1.5) - W.H(d.x, d.z)) / 1.5, -0.45, 0.45)
	if d.f <= 0 then
		d.ago = true
	elseif d.f > 24 then
		d.ago = false
	end
	local fat = 0.925 + 0.075 * min(1, d.fo / 65)
	local esp = i.sp and not d.ago and d.f > 0
	local base
	if d.ago then
		base = 13.9 + d.c[2] * 0.16
	elseif esp then
		base = AJ.punta + (d.c[1] - 3) * 0.26
	else
		base = 14 + 0.3 * d.c[2] + (d.c[1] - 3) * 0.16
	end
	local vt = base * (if d.tc > 60 then 0.95 else 1) * s.v * fat * d.mul * AJ.galgo
		* (1 - (if d.pe > 0 then 0.55 else 0.18) * d.pe) + (if d.emp > 0 then 0.7 else 0)
	local vm = min(vt, i.v)
	local st, fr = i.st, i.fr
	if d.trop > 0 then
		vm = min(vm, 6.5)
	end
	if d.ens > 0 then
		vm = 0
	end
	if d.cae > 0 then
		vm = 2.2
		st = st * 0.25
		fr = true
	end
	if not aire then
		if d.sp < vm then
			d.sp += min(max(0.4, (vm - d.sp) * AJ.ac + 1.2), 9.5 * s.g, 62 / max(d.sp, 3)) * dt
		else
			d.sp = max(vm, d.sp - (if fr then 13 else 4.2) * dt)
		end
	end
	-- agarre: si el giro pide más de lo que da el suelo, el cuerpo se cruza y derrapa
	local aG = AJ.agarre * s.g * (if fr then 1.28 else 1) * (if aire then 0.12 else 1) * (if d.trop > 0 then 0.6 else 1)
	local wm = min(4.4, 1.34 * aG / max(d.sp, 2.6))
	d.w += (cl(st, -1, 1) * wm - d.w) * min(1, 11 * dt)
	d.h = an(d.h + d.w * dt)
	local sl = an(d.h - d.dv)
	local g = aG / max(d.sp, 2) * dt
	d.dv = an(d.dv + cl(sl, -g, g))
	sl = an(d.h - d.dv)
	if abs(sl) > 1.1 then
		d.h = an(d.dv + (if sl > 0 then 1.1 else -1.1))
		sl = an(d.h - d.dv)
	end
	local der = abs(sl) > 0.28 and d.sp > 6 and not aire
	d.der = if der then min(1, abs(sl) * 2) else 0
	if der then
		d.sp = max(4, d.sp - (abs(sl) - 0.12) * aG * 1.15 * dt)
	end
	d.x += sin(d.dv) * d.sp * dt
	d.z += cos(d.dv) * d.sp * dt
	local kf = (1.48 - d.c[2] * 0.16) * (1.25 - 0.25 * min(1, d.fo / 60))
	local gasto = if esp and d.sp > 13 then -AJ.gasto * kf elseif d.sp > 13 then -0.9 * kf elseif d.sp > 9 then 2.2 else 7
	d.f = cl(d.f + gasto * dt * (if d.pe > 0.05 and d.sp > 13 then 1.5 else 1), 0, 100)
	if d.sp > 8 then
		d.fo = max(0, d.fo - (if esp then 1.45 else 0.85) * kf * dt)
		d.tc += dt
	end
	for _, k in ipairs({ "trop", "salto", "lz", "cd", "emp", "ens", "cae" }) do
		if d[k] > 0 then
			d[k] -= dt
		end
	end
	-- tropiezos con lo que no ha saltado ni rodeado
	if not aire then
		W.cerca(d.x, d.z, function(o)
			local dx, dz = d.x - o.x, d.z - o.z
			local q = hypot(dx, dz)
			local r = o.r * 0.8 + 0.22
			if q < r then
				local qq = if q > 0 then q else 1
				d.x = o.x + dx / qq * r
				d.z = o.z + dz / qq * r
				if d.sp > 7 then
					d.sp *= 0.6
					d.trop = 0.45
				end
			end
		end)
	end
	local R = hypot(d.x, d.z)
	if R > W.lim then
		d.x *= W.lim / R
		d.z *= W.lim / R
	end
end

-- rodea o salta lo que tiene delante; devuelve el giro para esquivar
function M.esquiva(W: any, d: any, salta: boolean): number
	local st, m = 0, 99
	local fx, fz = sin(d.dv), cos(d.dv)
	W.cerca(d.x + fx * 5, d.z + fz * 5, function(o)
		local dx, dz = o.x - d.x, o.z - d.z
		local ad = dx * fx + dz * fz
		if ad < 0 or ad > 3 + d.sp * 0.55 then
			return
		end
		local la = dx * fz - dz * fx
		local r = o.r + 0.5
		if abs(la) > r or ad > m then
			return
		end
		if not o.alto and salta then
			if ad < o.r + 1 + d.sp * 0.1 and d.salto <= 0 then
				d.salto = 0.5
			end
			return
		end
		m = ad
		st = (if la > 0 then -1 else 1) * (1.1 - abs(la) / r * 0.4)
	end)
	return st
end

-- ================= LIEBRE =================
function M.nuevaLiebre(c: any): any
	return {
		x = c.x, z = c.z, h = rnd() * TAU - PI, sp = 0, w = 0, st = "cama", aire = 100, q = 0, qw = 0, av = 0,
		cd = 1, hu = 0, um = 4, t = 0, on = rnd() * 9, hi = {}, hn = 0, susto = 0, rt = 0, pe = 0, lenta = 0,
		tg = nil, gente = nil, vista = false,
	}
end

local function apunta(L: any)
	L.hi[(L.hn % 48) + 1] = { L.x, L.z, L.h, L.sp }
	L.hn += 1
end
M.apunta = apunta

-- elige perdedero: el que menos la obligue a volverse hacia la gente (ax, az = hacia dónde huye)
local function eligePerdedero(W: any, L: any, ax: number, az: number): any
	local b, m = nil, 1e9
	for _, p in ipairs(W.act) do
		local dx, dz = p.x - L.x, p.z - L.z
		local d = hypot(dx, dz)
		if d == 0 then
			d = 1
		end
		local c = (dx * ax + dz * az) / d
		local k = (d + 60) * (1 + 1.5 * (1 - c)) + max(0, 230 - d) * 1.6
		if k < m then
			m = k
			b = p
		end
	end
	return b
end

local function masCercano(lista: { any }, x: number, z: number): any
	local b, m = nil, 1e18
	for _, p in ipairs(lista) do
		local d = hypot(p.x - x, p.z - z)
		if d < m then
			m = d
			b = p
		end
	end
	return b
end
M.masCercano = masCercano

function M.pasoLiebre(W: any, L: any, C: any, dt: number)
	L.t += dt
	apunta(L)
	if L.st ~= "corre" then
		return
	end
	local dd = C.dd
	local N, dn, ce = nil, 999, 0
	for _, d in ipairs(dd) do
		local q = hypot(d.x - L.x, d.z - L.z)
		if q < dn then
			dn = q
			N = d
		end
	end
	local fx, fz = sin(L.h), cos(L.h)
	if N then
		local dq = if dn > 0 then dn else 1
		local ux, uz = (L.x - N.x) / dq, (L.z - N.z) / dq
		ce = N.sp * (sin(N.dv) * ux + cos(N.dv) * uz) - L.sp * (fx * ux + fz * uz)
	end
	for _, k in ipairs({ "cd", "hu", "susto" }) do
		if L[k] > 0 then
			L[k] -= dt
		end
	end
	L.rt -= dt
	if L.rt < 0 or not L.tg then
		L.rt = 2.5
		local g = L.gente or L
		local ax, az = L.x - g.x, L.z - g.z
		if N and dn < 60 then
			ax, az = L.x - N.x, L.z - N.z
		end
		local q = hypot(ax, az)
		if C.t > 18 then
			L.tg = masCercano(W.act, L.x, L.z)
		else
			L.tg = eligePerdedero(W, L, if q > 0 then ax / q else fx, if q > 0 then az / q else fz)
		end
	end
	if not L.tg then
		L.tg = { x = L.x + fx * 300, z = L.z + fz * 300, r = 10, tipo = "monte" }
	end
	local tx, tz = L.tg.x - L.x, L.tg.z - L.z
	local td = hypot(tx, tz)
	if td == 0 then
		td = 1
	end
	local ta = atan2(tx, tz)
	local ai = L.aire / 100
	-- el quiebro: amaga una décima y se vuelve hacia donde menos la esperan
	if L.av > 0 then
		L.av -= dt
		if L.av <= 0 then
			local A = (1.05 + rnd() * 1.25) * (0.62 + 0.38 * ai)
			local bs, bv = 1, -9
			for _, s in ipairs({ -1, 1 }) do
				local ha = L.h + s * A
				local v = cos(an(ha - ta)) * 0.7 + rnd() * 0.7
					+ (W.H(L.x + sin(ha) * 8, L.z + cos(ha) * 8) - W.H(L.x, L.z)) * 0.18
				for _, d in ipairs(dd) do
					local q = hypot(d.x - L.x, d.z - L.z)
					if q < 30 then
						v -= cos(an(ha - atan2(d.x - L.x, d.z - L.z))) * (4 / (q + 3))
					end
				end
				if hypot(L.x + sin(ha) * 20, L.z + cos(ha) * 20) > W.lim - 6 then
					v -= 2
				end
				if v > bv then
					bv = v
					bs = s
				end
			end
			L.q = AJ.qd
			L.qw = bs * A / AJ.qd
			L.aire = max(0, L.aire - AJ.cq)
			C.nq += 1
			C.ult = C.t
			C.ev("quiebro", { x = L.x, z = L.z, s = bs })
			-- a veces el que va encima se cae al querer seguirla (sin daño: rueda y se levanta)
			for _, d in ipairs(dd) do
				local q = hypot(d.x - L.x, d.z - L.z)
				local m = d.sp - L.sp
				if q < 5.5 and m > 1 and d.salto <= 0 and not (d.cae > 0)
					and rnd() < cl((m - 0.5) * 0.12, 0, 0.4) * (1.45 - 0.2 * d.c[3]) then
					d.cae = 1
					d.cd = max(d.cd, 1.1)
					C.ev("caida", { x = d.x, z = d.z, n = d.n })
				end
			end
		end
	elseif L.q > 0 then
		L.q -= dt
		if L.q <= 0 then
			L.cd = 0.7 + rnd() * 0.7
			L.hu = 1.1
			L.um = 2.4 + rnd() * 2.6
		end
	elseif N and L.cd <= 0 and dn < L.um + max(0, ce) * 0.24 and ce > -0.5 then
		if rnd() < 0.10 + 0.34 * (1 - ai) then
			L.cd = 0.45
		else
			L.av = 0.1
		end
	end
	if L.q > 0 then
		L.h = an(L.h + L.qw * dt)
		L.w = L.qw
	else
		local kt = if L.hu > 0 then 0.3 elseif td < 55 or C.t > 22 then 1.7 else 0.9
		local vx, vz = tx / td * kt, tz / td * kt
		for _, d in ipairs(dd) do
			local q = hypot(L.x - d.x, L.z - d.z)
			if q < 34 then
				local k = 3.4 / (q + 2)
				local qq = if q > 0 then q else 1
				vx += (L.x - d.x) / qq * k
				vz += (L.z - d.z) / qq * k
			end
		end
		if #dd == 0 and L.gente then
			local q = hypot(L.x - L.gente.x, L.z - L.gente.z)
			if q == 0 then
				q = 1
			end
			if q < 50 then
				vx += (L.x - L.gente.x) / q * 0.8
				vz += (L.z - L.gente.z) / q * 0.8
			end
		end
		local R = hypot(L.x, L.z)
		if R > W.lim - 25 then
			vx -= L.x / R * 2
			vz -= L.z / R * 2
		end
		local o = atan2(vx, vz) + sin(L.t * 2.1 + L.on) * (if dn < 28 then 0.3 else 0.1)
		local wm = min(if dn < 20 then 3 else 2.2, 30 / max(L.sp, 4))
		local w = cl(an(o - L.h) * 4, -wm, wm)
		L.w += (w - L.w) * min(1, 14 * dt)
		L.h = an(L.h + L.w * dt)
	end
	L.pe = cl((W.H(L.x + fx * 1.5, L.z + fz * 1.5) - W.H(L.x, L.z)) / 1.5, -0.45, 0.45)
	local s = suelo(W, L.x, L.z)
	local vb = if not N then 13 elseif dn > 45 then AJ.lejos else le(AJ.cerca, AJ.lejos, cl((dn - 8) / 37, 0, 1))
	local vm = vb * (0.78 + 0.22 * min(1, ai * 1.4)) * (1 - 0.2 * max(0, L.pe)) * le(1, s.v, 0.5)
	if L.susto > 0 then
		vm += AJ.sustoV
	end
	if L.q > 0 then
		vm *= AJ.qv
	end
	if L.t < L.lenta and not N then
		vm = min(vm, 5.5 + L.t * 2.2)
	end
	L.sp += cl(vm - L.sp, -14 * dt, (if L.t < 1.2 then 15 else 9) * dt)
	L.x += sin(L.h) * L.sp * dt
	L.z += cos(L.h) * L.sp * dt
	L.aire = max(0, L.aire - (if dn < 16 then AJ.ca elseif dn < 45 then 1.5 else 0.7) * dt)
	-- se salva al llegar a un perdedero
	for _, p in ipairs(W.act) do
		if hypot(p.x - L.x, p.z - L.z) < max(5, p.r * 0.85) then
			L.st = "salva"
			C.fin = { t = "salva", p = p }
			return
		end
	end
end

-- ================= CARRERA =================
function M.nuevaCarrera(L: any, ev: any): any
	return {
		L = L, dd = {}, t = 0, nq = 0, ult = -9, vmax = 0, alc = nil, fin = nil,
		ev = ev or function() end, lid = 1, lado = 1, tl = 0, dmin = 99, lances = 0, cho = 0, ven = 0, gente = nil,
	}
end

-- los dos salen hacia donde mira su dueño; tardan en verla según vista, distancia y puntería
-- p = {x, z} del galguero (metros); yaw = hacia dónde mira; dd = los dos perros
function M.soltar(C: any, p: any, yaw: number, dd: { any })
	local L = C.L
	local ven = hypot(L.x - p.x, L.z - p.z)
	local de = abs(an(atan2(L.x - p.x, L.z - p.z) - yaw))
	local pronto = ven < 30
	for i, d in ipairs(dd) do
		local s = if i == 1 then 0.6 else -0.6
		d.x = p.x + sin(yaw) * 1.1 + cos(yaw) * s
		d.z = p.z + cos(yaw) * 1.1 - sin(yaw) * s
		d.h, d.dv = yaw, yaw
		d.sp = 3.5
		d.f = 100
		d.ta = 0.16 + (5 - d.c[4]) * 0.09 + min(2.6, max(0, de - 0.2) * 2.4) + max(0, ven - 60) * 0.022
		d.ens = if pronto then 1.1 + (30 - ven) * 0.07 + (i - 1) * 0.2 else 0
		d.cd = 0.5
	end
	if pronto then
		L.susto = AJ.susto
	end
	C.dd = dd
	C.ven = ven
	C.t = 0
	C.ult = -9
	C.lid = if dd[2] and dd[2].c[1] > dd[1].c[1] then 2 else 1
end

-- los galgos rodean a la gente
local function rodeaGente(d: any, C: any): number
	if not C.gente then
		return 0
	end
	local fx, fz = sin(d.dv), cos(d.dv)
	for _, g in ipairs(C.gente) do
		local dx, dz = g.x - d.x, g.z - d.z
		local ad = dx * fx + dz * fz
		if ad >= -0.5 and ad <= 9 then
			local la = dx * fz - dz * fx
			if abs(la) < 1 then
				return (if la > 0 then -1 else 1) * (1.1 - abs(la) * 0.5)
			end
		end
	end
	return 0
end

-- CEREBRO: cada galgo ve la liebre con un retraso propio; el primero aprieta y el otro se abre a cortar la salida
function M.cerebro(W: any, d: any, o: any, C: any, dt: number): any
	local L = C.L
	local I = { st = 0, v = 0, sp = false, fr = false }
	if d.ta > 0 then
		d.ta -= dt
		d.rol = "busca"
		I.v = 15
		I.st = M.esquiva(W, d, true)
		return I
	end
	local q = d.c[3]
	local n = L.hn
	local rt = max(0, min(n - 1, 47, floor((0.255 - 0.026 * q) * 60 * (2 - d.mul) + 0.5)))
	local P = L.hi[((n - 1 - rt) % 48) + 1]
	local PV, PU = sin(P[3]) * P[4], cos(P[3]) * P[4]
	local la = rt / 60
	local mx, mz = P[1] + PV * la, P[2] + PU * la
	local dx, dz = mx - d.x, mz - d.z
	local D = hypot(dx, dz)
	if D == 0 then
		D = 0.01
	end
	local L0 = C.dd[C.lid] == d
	local rd = hypot(L.x - d.x, L.z - d.z)
	local ax, az
	local tp = min(D / max(d.sp, 8) * 0.8, 1)
	if L0 or not o then
		d.rol = "aprieta"
		ax, az = mx + PV * tp, mz + PU * tp
	else
		d.rol = "corta"
		local ab = cl(1.2 + D * 0.08, 1.2, 3) * (if q >= 4 then 1.6 else 1)
		local t2 = min(1.1, tp + 0.25)
		local nx, nz = cos(P[3]), -sin(P[3])
		ax = mx + PV * t2 + nx * C.lado * ab
		az = mz + PU * t2 + nz * C.lado * ab
		-- si la liebre se vuelve hacia él, va directo a cruzarla
		if D < 9 and abs(an(atan2(dx, dz) - d.dv)) < 0.5 and an(P[3] - atan2(dx, dz)) * C.lado > 0.8 then
			ax, az = mx + PV * tp * 0.7, mz + PU * tp * 0.7
			d.rol = "cruza"
		end
	end
	local de = an(atan2(ax - d.x, az - d.z) - d.h)
	local ad = abs(de)
	I.st = cl(de * 2.6, -1, 1)
	I.v = 30
	-- no se estorban (casi nunca)
	if o and not L0 then
		local ox, oz = o.x - d.x, o.z - d.z
		local oo = hypot(ox, oz)
		if oo < 2.2 then
			local s = an(atan2(ox, oz) - d.h)
			if abs(s) < 1.9 then
				I.st += (if s > 0 then -1 else 1) * (2.2 - oo) * 0.45
			end
		end
	end
	local es = M.esquiva(W, d, true)
	if es == 0 then
		es = rodeaGente(d, C)
	end
	if es ~= 0 then
		I.st = es
	end
	-- salta las lindes
	if d.sp > 9 and d.salto <= 0 and not (d.li > C.t)
		and W.suelo(d.x + sin(d.dv) * 2.6, d.z + cos(d.dv) * 2.6) == "linde" and W.suelo(d.x, d.z) ~= "linde" then
		d.li = C.t + 1.3
		if rnd() < 0.85 then
			d.salto = 0.5
		end
	end
	-- reparto del fuelle: aprieta con la liebre a tiro o si se le va; si no, guarda
	local cerca = rd < 13
	if d.te > 0 then
		d.te -= dt
	end
	I.sp = ad < 0.45 and d.te <= 0 and d.f > (if cerca then 3 elseif rd > 45 then 18 else 30)
	-- templar: el que entiende el quiebro llega con la velocidad justa
	if rd < 6.5 and C.t - C.ult > 0.55 and L.aire > 22 then
		local lim = L.sp + 1 + (5 - q) * 0.75 + (if rd > 4 then 1.4 else 0)
		if d.sp > lim then
			I.v = lim
			I.sp = false
		end
	end
	if ad > 0.8 and d.sp > 8.5 then
		I.fr = true
		I.v = 8.4 + q * 0.25
	elseif ad > 0.5 and d.sp > 12 then
		I.v = 11.5 + q * 0.35
		I.fr = q >= 4
	end
	if not cerca and rnd() < dt * 0.05 and d.sp > 13 then
		d.te = 1.2
	end
	-- el lance
	local bx, bz = L.x - d.x - sin(d.h) * 0.55, L.z - d.z - cos(d.h) * 0.55
	local bo = hypot(bx, bz)
	local ba = abs(an(atan2(L.x - d.x, L.z - d.z) - d.h))
	if d.cd <= 0 and d.trop <= 0 and d.salto <= 0 and bo < 1.9 and ba < 0.62
		and rnd() < dt * (if bo < 1.1 then 16 else 4 + q * 0.6) then
		d.lz = 0.44
		d.cd = 1.5
		d.gol = 0.17
		d.sp = min(18.4, d.sp + 1.5)
		C.lances += 1
		if L.q <= 0 and L.av <= 0 and rnd() < 0.34 * L.aire / 100 then
			L.av = 0.08
		end
	end
	return I
end

function M.pasoCarrera(W: any, C: any, dt: number)
	if C.fin then
		return
	end
	C.t += dt
	local L, dd = C.L, C.dd
	M.pasoLiebre(W, L, C, dt)
	if C.fin then
		return
	end
	-- quién aprieta y por qué lado corta el otro
	C.tl -= dt
	if #dd > 1 and C.tl < 0 then
		C.tl = 0.25
		local t = {}
		for i, d in ipairs(dd) do
			t[i] = hypot(L.x + sin(L.h) * L.sp * 0.5 - d.x, L.z + cos(L.h) * L.sp * 0.5 - d.z)
				+ (if d.trop > 0 then 5 else 0) + (if d.f < 15 then 2 else 0)
				+ abs(an(atan2(L.x - d.x, L.z - d.z) - d.dv)) * 2.5
		end
		local otro = 3 - C.lid
		if t[otro] < t[C.lid] - 1.3 then
			C.lid = otro
		end
		local c = if L.tg then an(atan2(L.tg.x - L.x, L.tg.z - L.z) - L.h) else 0
		local k = dd[3 - C.lid]
		local kl = an(atan2(k.x - L.x, k.z - L.z) - L.h)
		if abs(c) > 0.35 then
			C.lado = if c > 0 then 1 else -1
		elseif C.t - C.ult > 1 then
			C.lado = if sin(kl) > 0 then 1 else -1
		end
	end
	for i, d in ipairs(dd) do
		local o = dd[3 - i]
		local I = M.cerebro(W, d, o, C, dt)
		M.fisPerro(W, d, I, dt)
		if d.sp > C.vmax then
			C.vmax = d.sp
		end
		if d.der > 0.35 and not (d.dt0 > C.t) then
			d.dt0 = C.t + 0.8
			C.ev("derrape", { x = d.x, z = d.z, n = d.n })
		end
		local q = hypot(L.x - d.x, L.z - d.z)
		if q < C.dmin then
			C.dmin = q
		end
		if not C.alc and q < 2.6 then
			C.alc = d.n
			C.ev("alcanza", { n = d.n })
		end
		if d.gol > 0 then
			d.gol -= dt
			if d.gol <= 0 and not C.fin then
				local m = hypot(L.x - d.x - sin(d.h) * 0.6, L.z - d.z - cos(d.h) * 0.6)
				local p = cl(1.2 - m / 1.7, 0, 1) * (AJ.lance * (0.82 + 0.06 * d.c[3])) * (1.28 - 0.62 * L.aire / 100)
					* (if L.q > 0 or L.av > 0 then 0.4 else 1) * (if d.rol == "cruza" then 1.25 else 1)
					* (if L.susto > 0 then 0.4 else 1)
				local ok = rnd() < p
				C.ev("lance", { x = L.x, z = L.z, ok = ok, n = d.n })
				if ok then
					L.st = "cobrada"
					L.sp = 0
					d.sp *= 0.35
					C.fin = { t = "cobro", d = d }
				else
					d.trop = 0.5
					d.sp *= 0.72
					L.cd = max(L.cd, 0.25)
				end
			end
		end
	end
	if C.fin then
		return
	end
	-- separación: elipse en el marco de los perros (hombro con hombro sí, uno encima de otro no)
	if #dd > 1 then
		local a, b = dd[1], dd[2]
		local dx, dz = a.x - b.x, a.z - b.z
		local q = hypot(dx, dz)
		local hm = atan2(sin(a.h) + sin(b.h), cos(a.h) + cos(b.h))
		local fx, fz = sin(hm), cos(hm)
		local pf, pl = (dx * fx + dz * fz) / 0.9, (dx * fz - dz * fx) / 0.34
		local e = hypot(pf, pl)
		if e < 1 and q > 0 then
			local m = (1 / max(e, 0.05) - 1) / 2
			a.x += dx * m
			a.z += dz * m
			b.x -= dx * m
			b.z -= dz * m
			if a.sp > 9 and b.sp > 9 and abs(an(a.dv - b.dv)) > 0.45 and not (C.cho > C.t) then
				C.cho = C.t + 2
				a.trop = 0.35
				b.trop = 0.6
				a.sp *= 0.85
				b.sp *= 0.7
				C.ev("choque", { x = a.x, z = a.z })
			end
		end
	end
	if #dd > 0 then
		local m = 1e9
		for _, d in ipairs(dd) do
			m = min(m, hypot(L.x - d.x, L.z - d.z))
		end
		if m > 125 or C.t > AJ.tope then
			C.fin = { t = "pies" }
		end
	end
end

-- tras el cobro, el galgo que la cogió la lleva en la boca al trote hasta su galguero
function M.llevaLiebre(W: any, d: any, p: any): any
	local tx, tz = p.x + sin(p.ry) * 0.95 + cos(p.ry) * 0.45, p.z + cos(p.ry) * 0.95 - sin(p.ry) * 0.45
	local q = hypot(tx - d.x, tz - d.z)
	d.lleva = true
	if q < 0.5 then
		return { st = 0, v = 0, sp = false, fr = true, llegado = true }
	end
	return {
		st = cl(an(atan2(tx - d.x, tz - d.z) - d.h) * 2.2, -1, 1) + M.esquiva(W, d, true),
		v = cl(q * 1.2, 0.8, 3.2), sp = false, fr = q < 1.5,
	}
end

-- ve hacia un punto (vuelta al galguero, ir junto a la liebre cobrada)
function M.haciaPunto(W: any, d: any, tx: number, tz: number, vmax: number): any
	local q = hypot(tx - d.x, tz - d.z)
	if q < 0.45 then
		return { st = 0, v = 0, sp = false, fr = true, llegado = true }
	end
	return {
		st = cl(an(atan2(tx - d.x, tz - d.z) - d.h) * 2.4, -1, 1) + M.esquiva(W, d, true),
		v = cl(q * 1.1, 1.2, vmax), sp = false, fr = q < 5,
	}
end

-- cada liebre tiene su querencia: solo cuentan los perdederos a una carrera de distancia de su cama
local function dPer(p: any, c: any): number
	return hypot(p.x - c.x, p.z - c.z) - p.r
end

function M.querencia(W: any, c: any): { any }
	-- el campo de Roblox es más pequeño que el web: se acepta lo que haya entre 120 m y donde sea
	for _, rg in ipairs({ { 220, 520 }, { 150, 700 }, { 60, 5000 } }) do
		local q = {}
		for _, p in ipairs(W.perd) do
			local dp = dPer(p, c)
			if dp > rg[1] and dp < rg[2] then
				table.insert(q, p)
			end
		end
		table.sort(q, function(x, y)
			return dPer(x, c) < dPer(y, c)
		end)
		local s = {}
		for _, p in ipairs(q) do
			local lejos = true
			for _, o in ipairs(s) do
				if hypot(o.x - p.x, o.z - p.z) <= 70 then
					lejos = false
				end
			end
			if #s < 6 and lejos then
				table.insert(s, p)
			end
		end
		if #s >= 2 then
			return s
		end
	end
	return W.perd
end

-- acción de animación de cada galgo según lo que hace
function M.accPerro(d: any, fase: string, fin: any, tl: number): string
	if d.lleva and (fase == "final" or fase == "vuelta") and d.sp > 0.4 then
		return "volver"
	end
	if fase == "final" and fin and fin.t == "cobro" and d.sp < 1.2 then
		return if d == fin.d then "cobrar" else "jadear"
	end
	if fase == "final" and d.sp < 0.6 then
		return if tl < 4.5 then "tumbado" else "jadear"
	end
	if d.cae > 0 then
		return "caer"
	end
	if d.trop > 0 then
		return "tropiezo"
	end
	if d.lz > 0 then
		return "lanzar"
	end
	if d.salto > 0 then
		return "saltar"
	end
	if d.der > 0.15 then
		return "derrapar"
	end
	if d.sp > 8.5 then
		return "galopar"
	end
	if d.sp > 3 then
		return "trotar"
	end
	if d.sp > 0.3 then
		return "andar"
	end
	return if d.f < 60 then "jadear" else "alerta"
end

function M.accLiebre(L: any): string
	if L.st == "cama" then
		return "encamada"
	elseif L.st == "cobrada" then
		return "llevada"
	elseif L.q > 0 or L.av > 0 then
		return "quiebro"
	elseif L.sp > 3 then
		return "galopar"
	end
	return "alerta"
end

return M
