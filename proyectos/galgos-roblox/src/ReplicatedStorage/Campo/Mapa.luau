--!native
-- Galgos en la llanura (Roblox) · agente Campo
-- Mapa lógico del campo: relieve, parcelas (rastrojo, barbecho, siembra), caminos, lindes, perdederos, camas,
-- encinas, matas y pacas. Lógica pura, sin servicios de Roblox: sirve igual en el servidor y en el cliente.
-- Todo determinista por semilla (aritmética entera exacta en el ruido). Unidades: studs (3,5 studs = 1 m).

local Mapa = {}

local P = 2147483647
local floor, sqrt, exp, abs, min, max, cos, sin, pi = math.floor, math.sqrt, math.exp, math.abs, math.min, math.max, math.cos, math.sin, math.pi

local function clamp(v: number, a: number, b: number): number
	if v < a then
		return a
	elseif v > b then
		return b
	end
	return v
end
local function sst(a: number, b: number, x: number): number
	local t = clamp((x - a) / (b - a), 0, 1)
	return t * t * (3 - 2 * t)
end

Mapa.TIPOS = { "rastrojo", "barbecho", "siembra" }

-- opciones: tam (lado del campo de juego, studs), margen (anillo de fuera), parcelas (escala del tamaño de parcela)
function Mapa.crear(semilla: number?, opciones: { [string]: any }?)
	local op = opciones or {}
	local SEM = floor(abs(semilla or 1)) % 1000003
	local M: number = (op.tam or 3400) / 2 -- medio lado del campo de juego
	local MARGEN: number = op.margen or 320
	local E = M + MARGEN -- medio lado de todo el terreno
	local RCAM = 8 -- media anchura de los caminos
	local RLIN = 4 -- media anchura de las lindes

	-- ruido de valor con hash entero (exacto en Luau y en cualquier plataforma)
	local function hsh(x: number, z: number): number
		local h = (x * 374761 + z * 668265 + SEM * 1442 + 97) % P
		h = ((h % 65536) * (h % 65521 + 7) + h) % P
		h = (h * 16807) % P
		h = (h * 16807) % P
		return h / P
	end
	local function vn(x: number, z: number): number
		local xi, zi = floor(x), floor(z)
		local xf, zf = x - xi, z - zi
		local u, v = xf * xf * (3 - 2 * xf), zf * zf * (3 - 2 * zf)
		local a, b, c, d = hsh(xi, zi), hsh(xi + 1, zi), hsh(xi, zi + 1), hsh(xi + 1, zi + 1)
		return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
	end
	local function nuevoRng(n: number): () -> number
		local s = (SEM * 7919 + n * 104729 + 1) % (P - 1) + 1
		return function(): number
			s = (s * 16807) % P
			return s / P
		end
	end

	-- ================= relieve =================
	local r = nuevoRng(11)
	local ang = r() * pi
	local CA, SA = cos(ang), sin(ang)
	local lomas = {}
	for i = 1, 9 do
		local a = (i + r() * 0.6) / 9 * 2 * pi
		local d = M * (0.15 + r() * 0.8)
		local sg = 260 + r() * 380
		lomas[i] = { cos(a) * d, sin(a) * d, (r() - 0.3) * 16, 1 / (2 * sg * sg) }
	end
	local function H(x: number, z: number): number
		local u, v = x * CA - z * SA, x * SA + z * CA
		local h = (vn(u / 1100 + 20, v / 1100 + 7) - 0.5) * 34 + (vn(v / 480 + 3, u / 480 + 31) - 0.5) * 13 + (vn(u / 140 + 50, v / 140 + 9) - 0.5) * 2.2
		for _, l in lomas do
			local dx, dz = x - l[1], z - l[2]
			local e = (dx * dx + dz * dz) * l[4]
			if e < 9 then
				h += l[3] * exp(-e)
			end
		end
		local R = max(abs(x), abs(z))
		if R > M - 120 then -- fuera del campo de juego crecen los cerros que cierran el horizonte
			local e = sst(M - 120, E, R)
			h += e * (40 + (vn(u / 420 + 5, v / 420 + 2) - 0.3) * 110)
		end
		return h
	end

	-- ================= parcelas: cortes rectos sucesivos, algo torcidos; los primeros son caminos =================
	local hojas = {}
	local th0 = 0.2 + r() * 0.3
	local function area(p): number
		local s = 0
		for i = 1, #p do
			local a, b = p[i], p[i % #p + 1]
			s += a.x * b.z - b.x * a.z
		end
		return abs(s) / 2
	end
	local function corta(p, nx: number, nz: number, c: number, sg: number, cam: number)
		local o = {}
		for i = 1, #p do
			local a, b = p[i], p[i % #p + 1]
			local da = sg * (a.x * nx + a.z * nz - c)
			local db = sg * (b.x * nx + b.z * nz - c)
			if da >= 0 then
				table.insert(o, a)
			end
			if (da >= 0) ~= (db >= 0) then
				local t = da / (da - db)
				table.insert(o, { x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t, e = if da >= 0 then { nx = nx, nz = nz, c = c, cam = cam } else a.e })
			end
		end
		return o
	end
	local escala = op.parcelas or 1
	local function parte(p, prof: number)
		local cx, cz = 0, 0
		for _, q in p do
			cx += q.x / #p
			cz += q.z / #p
		end
		local A = area(p)
		local R = max(abs(cx), abs(cz))
		local meta = (if R < M then 150000 + r() * 300000 else 500000 + r() * 900000) * escala
		if (prof > 2 and A < meta) or #p > 9 then
			table.insert(hojas, { p = p, cx = cx, cz = cz, A = A })
			return { hoja = #hojas }
		end
		local mejor, th = 0, 0
		for _, q in { th0, th0 + pi / 2 } do
			local c, s = cos(q), sin(q)
			local a, b = 1e9, -1e9
			for _, v in p do
				local d = v.x * c + v.z * s
				a = min(a, d)
				b = max(b, d)
			end
			if b - a > mejor then
				mejor = b - a
				th = q
			end
		end
		th += (r() - 0.5) * 0.2
		local nx, nz = cos(th), sin(th)
		local a, b = 1e9, -1e9
		for _, v in p do
			local d = v.x * nx + v.z * nz
			a = min(a, d)
			b = max(b, d)
		end
		local c
		if prof == 0 then
			c = -M * 0.28 + r() * M * 0.1
		elseif prof == 1 then
			c = M * 0.2 + r() * M * 0.1
		else
			c = a + (b - a) * (0.36 + r() * 0.28)
		end
		local cam = if prof < 2 or (prof < 6 and A > M * M * 0.6 and r() < 0.3) then 1 else 0
		return { nx = nx, nz = nz, c = c, a = parte(corta(p, nx, nz, c, 1, cam), prof + 1), b = parte(corta(p, nx, nz, c, -1, cam), prof + 1) }
	end
	local LR = E + 40
	local raiz = parte({ { x = -LR, z = -LR }, { x = LR, z = -LR }, { x = LR, z = LR }, { x = -LR, z = LR } }, 0)

	-- las lindes no son rectas del todo
	local function warp(x: number, z: number): (number, number)
		return x + (vn(x / 700 + 3, z / 700) - 0.5) * 60 + (vn(x / 170, z / 170 + 9) - 0.5) * 8,
			z + (vn(x / 700 + 40, z / 700 + 17) - 0.5) * 60 + (vn(x / 170 + 70, z / 170) - 0.5) * 8
	end
	-- d: distancia a la linde más cercana · c: distancia con signo al camino más cercano · h: parcela
	local function dondeW(a: number, b: number)
		local n = raiz
		while n.hoja == nil do
			if a * n.nx + b * n.nz >= n.c then
				n = n.a
			else
				n = n.b
			end
		end
		local h = hojas[n.hoja]
		local d, c = 99, 99
		for _, v in h.p do
			local e = v.e
			if e then
				local s = a * e.nx + b * e.nz - e.c
				local q = abs(s)
				if e.cam == 1 then
					if q < abs(c) then
						c = s
					end
					d = min(d, max(0, q - RCAM))
				else
					d = min(d, q)
				end
			end
		end
		return d, c, h
	end
	local function donde(x: number, z: number)
		local a, b = warp(x, z)
		return dondeW(a, b)
	end

	-- cultivo de cada parcela (equilibrado), dirección de labor y tinte
	local CULT = { 0.46, 0.26, 0.28 }
	local cuenta = { 0, 0, 0 }
	local _, _, centro = donde(0, 0)
	local orden = table.clone(hojas)
	table.sort(orden, function(p, q)
		return p.cx * p.cx + p.cz * p.cz < q.cx * q.cx + q.cz * q.cz
	end)
	for _, h in orden do
		local tot = cuenta[1] + cuenta[2] + cuenta[3] + 1
		local mejor, t = -1, 1
		for i = 1, 3 do
			local w = CULT[i] * (1.1 - (cuenta[i] / tot) / CULT[i] * 0.8) + r() * 0.22
			if w > mejor then
				mejor = w
				t = i
			end
		end
		if h == centro then
			t = 1
		end
		cuenta[t] += 1
		h.tipo = t
		local ml, an = 0, 0
		for i = 1, #h.p do
			local a, b = h.p[i], h.p[i % #h.p + 1]
			local l = sqrt((b.x - a.x) ^ 2 + (b.z - a.z) ^ 2)
			if l > ml then
				ml = l
				an = math.atan2(b.z - a.z, b.x - a.x)
			end
		end
		h.ang = an -- dirección de las pasadas (rastrojo) o de los surcos
		h.tinte = r()
	end

	-- vuelve a una linde bajando por la distancia
	local function aLinde(x: number, z: number): (number, number)
		for _ = 1, 16 do
			local q = donde(x, z)
			if q < 0.6 then
				break
			end
			local gx = donde(x + 2, z) - q
			local gz = donde(x, z + 2) - q
			local g = sqrt(gx * gx + gz * gz)
			if g < 1e-6 then
				g = 1
			end
			x -= gx / g * q
			z -= gz / g * q
		end
		return x, z
	end
	-- deshace el retorcido de las lindes (punto del mundo que cae en a,b)
	local function desWarp(a: number, b: number): (number, number)
		local x, z = a, b
		for _ = 1, 3 do
			local wx, wz = warp(x, z)
			x += a - wx
			z += b - wz
		end
		return x, z
	end

	local function lejosDe(lista, x: number, z: number, dmin: number): boolean
		for _, p in lista do
			local dx, dz = p.x - x, p.z - z
			if dx * dx + dz * dz < dmin * dmin then
				return false
			end
		end
		return true
	end

	-- ================= perdederos: monte bajo, linde espesa y vivar en majano =================
	local perdederos = {}
	local rp = nuevoRng(29)
	local PLAN = { { "monte", 62 }, { "linde", 40 }, { "vivar", 24 } }
	local R0, R1 = op.perdMin or 950, op.perdMax or 1430
	for k = 1, 3 do
		for _, pl in PLAN do
			local tipo, Rp = pl[1], pl[2]
			local x, z
			local sep = 900
			while not x and sep > 250 do
				for _ = 1, 500 do
					local px, pz = (rp() * 2 - 1) * R1, (rp() * 2 - 1) * R1
					local R = sqrt(px * px + pz * pz)
					if R > R0 and R < R1 and lejosDe(perdederos, px, pz, sep) then
						local d, c = donde(px, pz)
						if abs(c) > Rp + 30 and ((tipo == "linde" and d < 20) or (tipo ~= "linde" and d > Rp * 0.8)) then
							x, z = px, pz
							break
						end
					end
				end
				sep *= 0.85
			end
			if x then
				if tipo == "linde" then
					x, z = aLinde(x, z)
				end
				table.insert(perdederos, { x = x, z = z, r = if tipo == "monte" then Rp + rp() * 22 else Rp, tipo = tipo })
			end
		end
	end
	local function enPerd(x: number, z: number, m: number): boolean
		for _, p in perdederos do
			local dx, dz = p.x - x, p.z - z
			if dx * dx + dz * dz < (p.r + m) ^ 2 then
				return true
			end
		end
		return false
	end

	-- ================= plantas: encinas, chopos, matas; y pacas =================
	local plantas = {} -- { e = especie, x, z, s = escala, ry = giro, t = tinte 0..1, lej = lejana }
	local obstaculos = {}
	local arboles = {}
	local rq = nuevoRng(41)
	local function planta(e: string, x: number, z: number, s: number, lej: boolean?)
		table.insert(plantas, { e = e, x = x, z = z, s = s, ry = rq() * 2 * pi, t = rq(), lej = lej })
	end
	local function arbol(e: string, x: number, z: number, s: number, lej: boolean?)
		planta(e, x, z, s, lej)
		table.insert(arboles, { x = x, z = z })
		if not lej then
			table.insert(obstaculos, { x = x, z = z, r = (if e == "encina" then 2.2 else 1.3) * s + 0.3, alto = true, tipo = e })
		end
	end
	local MATAS = { "retama", "lentisco", "zarza", "romero", "jara" }
	local function mataAzar(): string
		return MATAS[floor(rq() * #MATAS) + 1]
	end

	-- vegetación de los perdederos
	for _, p in perdederos do
		if p.tipo == "monte" then
			local n = floor(p.r * p.r * 0.016)
			for _ = 1, n do
				local a, d = rq() * 2 * pi, sqrt(rq()) * p.r * 0.95
				local x, z = p.x + cos(a) * d, p.z + sin(a) * d * 0.85
				if rq() < 0.12 then
					planta("chaparro", x, z, 0.55 + rq() * 0.3)
				else
					planta(mataAzar(), x, z, 0.9 + rq() * 0.7)
				end
			end
			for _ = 1, 2 do
				local a = rq() * 2 * pi
				arbol("encina", p.x + cos(a) * p.r * 0.45, p.z + sin(a) * p.r * 0.45, 0.8 + rq() * 0.3)
			end
		elseif p.tipo == "linde" then
			local x1, z1 = aLinde(p.x + 20, p.z + 20)
			local l = sqrt((x1 - p.x) ^ 2 + (z1 - p.z) ^ 2)
			if l < 1 then
				l = 1
			end
			local dx, dz = (x1 - p.x) / l, (z1 - p.z) / l
			for i = -14, 14 do
				local x, z = aLinde(p.x + dx * i * p.r / 12, p.z + dz * i * p.r / 12)
				for _ = 1, 2 do
					local k = rq()
					planta(if k < 0.55 then "zarza" elseif k < 0.8 then "lentisco" else "retama", x + (rq() - 0.5) * 7, z + (rq() - 0.5) * 7, 0.9 + rq() * 0.6)
				end
			end
		else -- vivar: majano de piedras con matas
			p.piedras = {}
			for _ = 1, 9 do
				local a, d = rq() * 2 * pi, sqrt(rq()) * p.r * 0.45
				table.insert(p.piedras, { x = p.x + cos(a) * d, z = p.z + sin(a) * d, s = 2.5 + rq() * 4, ry = rq() * 2 * pi, rx = rq() * 0.6 })
			end
			for _ = 1, 5 do
				local a, d = rq() * 2 * pi, p.r * (0.45 + rq() * 0.5)
				planta(mataAzar(), p.x + cos(a) * d, p.z + sin(a) * d, 0.8 + rq() * 0.5)
			end
		end
	end

	-- encinas sueltas por el campo: en lindes o en medio de las parcelas grandes
	local nEnc = op.encinas or 70
	local cnt = 0
	for _ = 1, 6000 do
		if cnt >= nEnc then
			break
		end
		local x, z = (rq() * 2 - 1) * (M - 30), (rq() * 2 - 1) * (M - 30)
		local d, c = donde(x, z)
		if abs(c) > RCAM + 14 and not enPerd(x, z, 40) and (d < 3 or (d > 60 and rq() < 0.35)) and lejosDe(arboles, x, z, 120) and sqrt(x * x + z * z) > 160 then
			if d < 3 then
				x, z = aLinde(x, z)
			end
			arbol("encina", x, z, 0.9 + rq() * 0.55)
			cnt += 1
		end
	end
	-- un rincón de dehesa: encinas viejas juntas sobre una parcela
	do
		local px, pz
		for _ = 1, 500 do
			local x, z = (rq() * 2 - 1) * M * 0.85, (rq() * 2 - 1) * M * 0.85
			local R = sqrt(x * x + z * z)
			if R > 700 and R < 1350 and not enPerd(x, z, 260) then
				px, pz = x, z
				break
			end
		end
		if px then
			local n = 0
			for _ = 1, 600 do
				if n >= 18 then
					break
				end
				local x, z = px + (rq() - 0.5) * 520, pz + (rq() - 0.5) * 520
				local _, c = donde(x, z)
				if (x - px) ^ 2 + (z - pz) ^ 2 < 260 * 260 and abs(c) > RCAM + 12 and not enPerd(x, z, 30) and lejosDe(arboles, x, z, 55) then
					arbol("encina", x, z, 1.05 + rq() * 0.6)
					n += 1
				end
			end
		end
	end
	-- hileras de chopos (amarillos en otoño) a lo largo de algunas lindes
	for _ = 1, op.chopos or 3 do
		local x0, z0
		for _ = 1, 800 do
			local x, z = (rq() * 2 - 1) * (M - 100), (rq() * 2 - 1) * (M - 100)
			local d, c = donde(x, z)
			if d < 10 and abs(c) > 60 and sqrt(x * x + z * z) > 400 and not enPerd(x, z, 120) then
				x0, z0 = aLinde(x, z)
				break
			end
		end
		if x0 then
			local x1, z1 = aLinde(x0 + 25, z0 + 25)
			local l = sqrt((x1 - x0) ^ 2 + (z1 - z0) ^ 2)
			if l > 3 then
				for i = -10, 10 do
					local x, z = aLinde(x0 + (x1 - x0) / l * i * 24, z0 + (z1 - z0) / l * i * 24)
					local d, c = donde(x, z)
					if d < 3 and abs(c) > RCAM + 6 and max(abs(x), abs(z)) < M - 20 and not enPerd(x, z, 15) and lejosDe(arboles, x, z, 14) and rq() > 0.1 then
						arbol("chopo", x, z, 0.85 + rq() * 0.35)
					end
				end
			end
		end
	end
	-- matas en las lindes, a rachas
	do
		local rejilla = {}
		local function libreR(x: number, z: number): boolean
			local ix, iz = floor(x / 10), floor(z / 10)
			for i = ix - 1, ix + 1 do
				for j = iz - 1, iz + 1 do
					local k = i * 100000 + j
					if rejilla[k] then
						for _, q in rejilla[k] do
							if (q[1] - x) ^ 2 + (q[2] - z) ^ 2 < 81 then
								return false
							end
						end
					end
				end
			end
			return true
		end
		local function marca(x: number, z: number)
			local k = floor(x / 10) * 100000 + floor(z / 10)
			rejilla[k] = rejilla[k] or {}
			table.insert(rejilla[k], { x, z })
		end
		local tope = op.matasLinde or 1000
		local n = 0
		for _, h in hojas do
			if max(abs(h.cx), abs(h.cz)) < M + 200 then
				for i = 1, #h.p do
					local a, b = h.p[i], h.p[i % #h.p + 1]
					local e = a.e
					if e and e.cam == 0 then
						local l = sqrt((b.x - a.x) ^ 2 + (b.z - a.z) ^ 2)
						local pasos = floor(l / 13)
						for k = 0, pasos do
							local t = (k + 0.5) / (pasos + 1)
							local x, z = desWarp(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)
							if n < tope and max(abs(x), abs(z)) < M + 60 and vn(x / 260 + 9, z / 260) > 0.48 then
								local d, c = donde(x, z)
								if d < 3 and abs(c) > RCAM + 4 and not enPerd(x, z, 6) and libreR(x, z) then
									marca(x, z)
									planta(mataAzar(), x + (rq() - 0.5) * 3, z + (rq() - 0.5) * 3, 0.6 + rq() * 0.6)
									n += 1
								end
							end
						end
					end
				end
			end
		end
	end
	-- monte lejano fuera del campo de juego: rodales de encinas que cierran el horizonte
	do
		local n = 0
		for _ = 1, 9000 do
			if n >= (op.encinasLejos or 160) then
				break
			end
			local x, z = (rq() * 2 - 1) * (E - 20), (rq() * 2 - 1) * (E - 20)
			local R = max(abs(x), abs(z))
			if R > M + 30 and vn(x / 600 + 60, z / 600 + 4) > 0.48 and lejosDe(arboles, x, z, 45) then
				arbol("encina", x, z, 1.1 + rq() * 0.7, true)
				n += 1
			end
		end
	end
	-- pacas redondas olvidadas en algunos rastrojos
	local pacas = {}
	for _ = 1, 3000 do
		if #pacas >= (op.pacas or 14) then
			break
		end
		local x, z = (rq() * 2 - 1) * (M - 100), (rq() * 2 - 1) * (M - 100)
		local d, c, h = donde(x, z)
		if h.tipo == 1 and d > 40 and abs(c) > 40 and not enPerd(x, z, 60) and lejosDe(arboles, x, z, 30) and lejosDe(pacas, x, z, 25) and sqrt(x * x + z * z) > 200 then
			-- en grupitos de 1 a 3, alineadas con las pasadas
			local ca, sa = cos(h.ang), sin(h.ang)
			for j = 0, floor(rq() * 2.99) do
				local px, pz = x + ca * j * 9, z + sa * j * 9
				table.insert(pacas, { x = px, z = pz, ry = h.ang + (rq() - 0.5) * 0.3 })
				table.insert(obstaculos, { x = px, z = pz, r = 3.4, alto = false, tipo = "paca" })
			end
		end
	end

	-- ================= camas: en la hoja, lejos de los perdederos para que haya carrera =================
	local camas = {}
	local rc = nuevoRng(53)
	local lejP = op.camaLejos or 420
	local s = 200
	while s > 60 and #camas < (op.camas or 30) do
		for _ = 1, 2500 do
			if #camas >= (op.camas or 30) then
				break
			end
			local x, z = (rc() * 2 - 1) * 1100, (rc() * 2 - 1) * 1100
			local R = sqrt(x * x + z * z)
			if R > 180 and R < 1100 and not enPerd(x, z, lejP) and lejosDe(camas, x, z, s) then
				local d, c = donde(x, z)
				if d > 22 and abs(c) > 40 then
					local libre = true
					for _, o in obstaculos do
						if (o.x - x) ^ 2 + (o.z - z) ^ 2 < (o.r + 14) ^ 2 then
							libre = false
							break
						end
					end
					if libre then
						table.insert(camas, { x = x, z = z })
					end
				end
			end
		end
		s -= 35
	end

	-- ================= suelo =================
	local function tipoW(a: number, b: number, x: number, z: number): string
		local d, c, h = dondeW(a, b)
		if abs(c) < RCAM then
			return "camino"
		end
		if d < RLIN then
			return "linde"
		end
		for _, p in perdederos do
			local dx, dz = p.x - x, p.z - z
			local dd = dx * dx + dz * dz
			if p.tipo == "monte" and dd < (p.r * (0.72 + 0.4 * vn(x / 38 + 300, z / 38 + 300))) ^ 2 then
				return "monte"
			elseif p.tipo == "vivar" and dd < (p.r * 0.5) ^ 2 then
				return "vivar"
			end
		end
		return Mapa.TIPOS[h.tipo]
	end
	-- suelo detallado (incluye «monte» y «vivar» para pintar el terreno)
	local function sueloDetalle(x: number, z: number): string
		local a, b = warp(x, z)
		return tipoW(a, b, x, z)
	end
	-- suelo para el juego: "rastrojo" | "barbecho" | "siembra" | "camino" | "linde"
	local function tipoSuelo(x: number, z: number): string
		local t = sueloDetalle(x, z)
		if t == "monte" or t == "vivar" then
			return "linde"
		end
		return t
	end

	-- dónde aparece la gente: rastrojo cerca del centro
	local inicio = { x = 0, z = 0 }
	for i = 0, 400 do
		local a, d = i * 2.4, sqrt(i) * 12
		local x, z = cos(a) * d, sin(a) * d
		local dd, c = donde(x, z)
		if tipoSuelo(x, z) == "rastrojo" and dd > 30 and abs(c) > 30 then
			inicio = { x = x, z = z }
			break
		end
	end

	return {
		semilla = SEM,
		H = H,
		tipoSuelo = tipoSuelo,
		sueloDetalle = sueloDetalle,
		donde = donde,
		warp = warp,
		dondeW = dondeW,
		tipoW = tipoW,
		vn = vn,
		perdederos = perdederos,
		camas = camas,
		obstaculos = obstaculos,
		plantas = plantas,
		pacas = pacas,
		hojas = hojas,
		limite = M - 120,
		medio = M,
		extension = E,
		inicio = inicio,
		RCAM = RCAM,
		RLIN = RLIN,
	}
end

return Mapa
