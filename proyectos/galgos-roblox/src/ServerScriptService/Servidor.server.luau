-- Galgos en la llanura (Roblox) · servidor autoritativo
-- Decide todo: lobby, turnos, liebres, suelta, carrera de los galgos (IA), puntos y tabla final.
-- Los clientes solo mandan acciones (Accion) y se validan aquí. El servidor manda fotos (Estado) y sucesos (Evento).

local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Reglas = ReplicatedStorage:WaitForChild("Reglas")
local Config = require(Reglas:WaitForChild("Config"))
local K = require(Reglas:WaitForChild("Carrera"))
local Puntos = require(Reglas:WaitForChild("Puntos"))
local Respaldo = require(Reglas:WaitForChild("Respaldo"))

local ESC = Config.ESC
local hypot, cl, an, rr = K.hypot, K.cl, K.an, K.rr
local sin, cos, atan2, min, max, abs, PI = math.sin, math.cos, math.atan2, math.min, math.max, math.abs, math.pi
local rnd = math.random

-- ================= REMOTOS =================
local remotos = Instance.new("Folder")
remotos.Name = "Remotos"
local rAccion = Instance.new("RemoteEvent")
rAccion.Name = "Accion"
rAccion.Parent = remotos
local rEvento = Instance.new("RemoteEvent")
rEvento.Name = "Evento"
rEvento.Parent = remotos
local okU, rEstado = pcall(function()
	return Instance.new("UnreliableRemoteEvent")
end)
if not okU then
	rEstado = Instance.new("RemoteEvent")
end
rEstado.Name = "Estado"
rEstado.Parent = remotos
remotos.Parent = ReplicatedStorage

-- ================= CAMPO =================
local SEMILLA = 1 + rnd(0, 9998)
local datos
-- nadie aparece hasta que el suelo esté pintado (si no, caen al vacío y reaparecen en bucle)
Players.CharacterAutoLoads = false
do
	local modCampo = ReplicatedStorage:FindFirstChild("Campo")
	if modCampo then
		local ok, res = pcall(function()
			return require(modCampo).generar(SEMILLA)
		end)
		if ok and type(res) == "table" and type(res.H) == "function" then
			datos = res
		else
			warn("[Galgos] Campo falló, uso el campo de respaldo:", res)
		end
	end
	if not datos then
		datos = Respaldo.generarCampo(SEMILLA)
	end
end
local W = K.hacerMundo(datos, ESC)
local INICIO = { x = 0, z = 0 }
if datos.inicio then
	INICIO = { x = datos.inicio.x / ESC, z = datos.inicio.z / ESC }
end
ReplicatedStorage:SetAttribute("Semilla", SEMILLA)
ReplicatedStorage:SetAttribute("CampoListo", true)
Players.CharacterAutoLoads = true
for _, pl in ipairs(Players:GetPlayers()) do
	if not pl.Character then
		task.spawn(function()
			pl:LoadCharacter()
		end)
	end
end

-- ================= ESTADO DE LA PARTIDA =================
local G: any = nil
local sucio = true

local function emite(k: string, d: any?)
	rEvento:FireAllClients(k, d)
end
local function aUno(pl: Player?, k: string, d: any?)
	if pl and pl.Parent then
		rEvento:FireClient(pl, k, d)
	end
end
local function msg(t: string)
	emite("msg", t)
end

local function nuevaG()
	G = {
		fase = "espera", P = {}, n = 0, N = Config.LIEBRES, turno = "", C = nil, L = nil, Q = {}, cama = nil,
		tm = 0, ts = 0, tl = 0, duen = "", ven = 0, vi = rnd() * 2 * PI, vf = rr(0.25, 1), usadas = {}, pis = 0,
		ree = false, rival = false, esperaT = -1, t = 0, rb = 0, iv = nil,
	}
	sucio = true
end
nuevaG()

local function colorLibre(): number
	local us = {}
	for _, p in pairs(G.P) do
		us[p.c] = true
	end
	for i = 1, 6 do
		if not us[i] then
			return i
		end
	end
	return 6
end

local function copiaColleras()
	local r = {}
	for i, q in ipairs(Config.COLLERAS) do
		r[i] = {}
		for j, b in ipairs(q.g) do
			r[i][j] = { n = b.n, p = b.p, c = { b.c[1], b.c[2], b.c[3], b.c[4] }, fo = 100 }
		end
	end
	return r
end

local function minRuns(): number
	local m = nil
	for _, p in pairs(G.P) do
		if m == nil or p.runs < m then
			m = p.runs
		end
	end
	return m or 0
end

local function altaJug(id: string, nom: string, pl: Player?, ia: boolean): any
	local p = {
		id = id, nom = nom, pl = pl, ia = ia, c = colorLibre(), x = INICIO.x, z = INICIO.z, ry = 0, x0 = INICIO.x,
		z0 = INICIO.z, pts = 0, runs = minRuns(), cob = 0, mej = 0, agua = Config.AGUA, sel = 1, listo = false,
		falta = false, col = copiaColleras(), fo0 = 100, ult = 0, nAcc = 0, modelo = nil,
	}
	G.P[id] = p
	sucio = true
	return p
end

local function humanos(): { any }
	local r = {}
	for _, p in pairs(G.P) do
		if not p.ia then
			table.insert(r, p)
		end
	end
	return r
end

local function listaP(): { any }
	local r = {}
	for _, p in pairs(G.P) do
		table.insert(r, p)
	end
	table.sort(r, function(a, b)
		return a.c < b.c
	end)
	return r
end

local function turnoDe(): string
	local r = listaP()
	table.sort(r, function(a, b)
		if a.runs ~= b.runs then
			return a.runs < b.runs
		end
		return a.c < b.c
	end)
	return if r[1] then r[1].id else ""
end

-- ================= GALGUEROS EN EL MUNDO =================
local function sueloY(x: number, z: number): number
	return W.H(x, z) * ESC
end

local function colocaJugador(p: any, x: number, z: number, ry: number)
	p.x, p.z, p.ry = x, z, ry
	local cf = CFrame.lookAt(Vector3.new(x * ESC, sueloY(x, z) + 4, z * ESC),
		Vector3.new((x + sin(ry)) * ESC, sueloY(x, z) + 4, (z + cos(ry)) * ESC))
	if p.ia then
		if p.modelo then
			p.modelo:PivotTo(cf - Vector3.new(0, 1, 0))
		end
	elseif p.pl and p.pl.Character then
		p.pl.Character:PivotTo(cf)
	end
end

-- el rival de la máquina: un galguero de piezas que anda en línea
local function crearRival(): Model
	local m = Instance.new("Model")
	m.Name = "Rival"
	local function pz(nom: string, tam: Vector3, off: Vector3, col: Color3)
		local q = Instance.new("Part")
		q.Name = nom
		q.Size = tam
		q.Color = col
		q.Anchored = true
		q.CanCollide = false
		q.Material = Enum.Material.Fabric
		q.CFrame = CFrame.new(off)
		q.Parent = m
		return q
	end
	local raiz = pz("Raiz", Vector3.new(2, 2, 1), Vector3.new(0, 3, 0), Color3.fromRGB(91, 80, 54))
	pz("Cabeza", Vector3.new(1.1, 1.1, 1.1), Vector3.new(0, 4.6, 0), Color3.fromRGB(201, 155, 120))
	pz("Gorra", Vector3.new(1.3, 0.35, 1.5), Vector3.new(0, 5.25, -0.1), Color3.fromRGB(58, 52, 42))
	pz("PiernaI", Vector3.new(0.9, 2, 0.9), Vector3.new(-0.5, 1, 0), Color3.fromRGB(58, 52, 42))
	pz("PiernaD", Vector3.new(0.9, 2, 0.9), Vector3.new(0.5, 1, 0), Color3.fromRGB(58, 52, 42))
	m.PrimaryPart = raiz
	local bb = Instance.new("BillboardGui")
	bb.Size = UDim2.fromOffset(200, 30)
	bb.StudsOffset = Vector3.new(0, 3.4, 0)
	bb.AlwaysOnTop = false
	local t = Instance.new("TextLabel")
	t.Size = UDim2.fromScale(1, 1)
	t.BackgroundTransparency = 1
	t.Text = "Rival (máquina)"
	t.TextColor3 = Color3.new(1, 1, 1)
	t.TextStrokeTransparency = 0.4
	t.Font = Enum.Font.GothamBold
	t.TextScaled = true
	t.Parent = bb
	bb.Parent = raiz
	m.Parent = workspace
	return m
end

local function quitarRival()
	local p = G.P.ia
	if p then
		if p.modelo then
			p.modelo:Destroy()
		end
		G.P.ia = nil
	end
end

-- lee dónde está cada jugador de verdad (su personaje)
local function leePosiciones()
	for _, p in pairs(G.P) do
		if not p.ia and p.pl then
			local ch = p.pl.Character
			local hrp = ch and ch:FindFirstChild("HumanoidRootPart")
			if hrp and hrp:IsA("BasePart") then
				local pos, lv = hrp.Position, hrp.CFrame.LookVector
				local x, z = pos.X / ESC, pos.Z / ESC
				p.mv = if hrp.AssemblyLinearVelocity.Magnitude > 2 then 1 else 0
				p.x, p.z = x, z
				p.ry = atan2(lv.X, lv.Z)
				-- nadie sale del campo
				local R = hypot(x, z)
				if R > W.lim + 15 then
					colocaJugador(p, x * W.lim / R, z * W.lim / R, p.ry)
				end
			end
		end
	end
end

-- ================= TABLA (lo que ven los HUD) =================
local function tabla(): any
	local js = {}
	for _, p in ipairs(listaP()) do
		local col = p.col[p.sel]
		table.insert(js, {
			id = p.id, nom = p.nom, c = p.c, pts = p.pts, runs = p.runs, cob = p.cob, mej = p.mej, agua = p.agua,
			sel = p.sel, listo = p.listo, ia = p.ia, fo = { math.floor(col[1].fo), math.floor(col[2].fo) },
			galgos = { col[1].n, col[2].n }, pelajes = { col[1].p, col[2].p },
		})
	end
	return {
		fase = G.fase, n = G.n, N = G.N, turno = G.turno, duen = G.duen, tl = G.tl, js = js, rival = G.rival,
		semilla = SEMILLA, ven = math.floor(G.ven + 0.5),
	}
end

-- ================= FLUJO DE LA PARTIDA =================
local terminar, siguiente

local function valeCama(x: number, z: number): boolean
	if hypot(x, z) > W.lim * 0.86 then
		return false
	end
	local s = W.suelo(x, z)
	if s == "linde" or s == "camino" then
		return false
	end
	local ok = true
	W.cerca(x, z, function(o)
		if hypot(o.x - x, o.z - z) < o.r + 1.2 then
			ok = false
		end
	end)
	if not ok then
		return false
	end
	for _, p in ipairs(W.perd) do
		if hypot(p.x - x, p.z - z) <= p.r + 30 then
			return false
		end
	end
	return true
end

local function puntoCama(p: any, ry: number, d0: number, d1: number, ab: number): any
	for i = 0, 39 do
		local a = ry + rr(-ab, ab) * (1 + i * 0.04)
		local d = rr(d0, d1)
		local x, z = p.x + sin(a) * d, p.z + cos(a) * d
		local lejos = true
		for _, q in ipairs(G.Q) do
			if hypot(q.x - x, q.z - z) <= 22 then
				lejos = false
			end
		end
		if valeCama(x, z) and lejos then
			return { x = x, z = z }
		end
	end
	return nil
end

local function camasBuenas(): { any }
	local r = {}
	for _, c in ipairs(W.camas) do
		if hypot(c.x, c.z) < W.lim * 0.75 then
			table.insert(r, c)
		end
	end
	if #r < 3 then
		r = {}
		for _ = 1, 8 do
			local a, d = rnd() * 2 * PI, rnd() * W.lim * 0.5
			table.insert(r, { x = sin(a) * d, z = cos(a) * d })
		end
	end
	return r
end

local function evCarrera(k: string, o: any)
	emite("c", { k = k, n = o.n, ok = o.ok, x = o.x and o.x * ESC, z = o.z and o.z * ESC })
end

local function salta(p: any)
	local L = G.L
	G.C = K.nuevaCarrera(L, evCarrera)
	L.st = "corre"
	L.t = 0
	G.Q = {}
	L.lenta = Config.BUS.lenta
	W.act = K.querencia(W, L)
	L.gente = { x = p.x, z = p.z }
	L.h = an(atan2(L.x - p.x, L.z - p.z) + rr(-0.7, 0.7))
	if L.vista then
		L.cd = 1
	end
	G.fase = "salta"
	G.duen = ""
	G.ts = 0
	G.iv = nil
	local T = G.P[G.turno]
	emite("salta", { x = L.x * ESC, z = L.z * ESC, por = p.nom, turno = G.turno, quien = T and T.nom or "" })
	sucio = true
end

local function sueltaDe(p: any, yaw: number)
	if G.fase ~= "salta" or p.id ~= G.turno then
		return
	end
	local b = p.col[p.sel]
	local dd = {}
	local fo0 = 100
	for k, q in ipairs(b) do
		local mul = if p.ia then 0.985 else 1
		dd[k] = K.nuevoPerro(q, p.id, k, mul)
		fo0 = min(fo0, q.fo)
	end
	p.fo0 = fo0
	K.soltar(G.C, p, yaw, dd)
	G.fase = "carrera"
	G.duen = p.id
	G.voces = {}
	emite("suelta", { id = p.id, nom = p.nom, ven = math.floor(G.C.ven + 0.5) })
	sucio = true
end

local function comenzar()
	G.ree = false
	G.tm = 0
	G.pis = 0
	G.fase = "mano"
	G.rb = 0
	local T = G.P[G.turno] or listaP()[1]
	G.Q = { K.nuevaLiebre(G.cama) }
	G.L = nil
	if T then
		for _ = 2, Config.BUS.n do
			local c = puntoCama(T, T.ry, 60, 130, 0.8)
			if c then
				table.insert(G.Q, K.nuevaLiebre(c))
			end
		end
	end
	emite("mano", {})
	sucio = true
end

siguiente = function()
	G.C = nil
	G.L = nil
	for _, p in pairs(G.P) do
		p.listo = false
		p.falta = false
		for _, q in ipairs(p.col) do
			for _, b in ipairs(q) do
				b.fo = min(100, b.fo + (if G.n > 0 then 9 else 0)) -- descanso entre carreras
			end
		end
	end
	if G.n >= G.N then
		G.fase = "fin"
		G.tl = 30
		local res = {}
		for _, p in ipairs(listaP()) do
			table.insert(res, { nom = p.nom, c = p.c, pts = p.pts, runs = p.runs, cob = p.cob, mej = p.mej, ia = p.ia })
		end
		table.sort(res, function(a, b)
			return a.pts > b.pts
		end)
		emite("fin", res)
		sucio = true
		return
	end
	G.n += 1
	G.turno = turnoDe()
	G.vi = an(G.vi + rr(-0.7, 0.7))
	G.vf = cl(G.vf + rr(-0.25, 0.25), 0.15, 1)
	G.fase = "forma"
	G.tl = if G.n == 1 then 40 else 25
	local cB = camasBuenas()
	local cs = {}
	for _, c in ipairs(cB) do
		if not table.find(G.usadas, c) then
			table.insert(cs, c)
		end
	end
	if #cs == 0 then
		G.usadas = {}
		cs = cB
	end
	local cama = cs[rnd(1, #cs)]
	table.insert(G.usadas, cama)
	local ox, oz, ry = 0, 0, 0
	for _ = 1, 40 do
		local a = rnd() * 2 * PI
		local d = if G.n == 1 then rr(50, 68) else rr(66, 100)
		local l = (if G.n == 1 then 0.16 else 0.3) * d * rr(-1, 1)
		ox = cama.x + sin(a) * d + cos(a) * l
		oz = cama.z + cos(a) * d - sin(a) * l
		ry = an(a + PI + rr(-0.12, 0.12))
		local ok = hypot(ox, oz) < W.lim * 0.86
		for _, p in ipairs(W.perd) do
			if hypot(p.x - ox, p.z - oz) <= p.r + 12 then
				ok = false
			end
		end
		if ok then
			break
		end
	end
	G.cama = cama
	W.act = K.querencia(W, cama)
	-- en línea, separados 8 m, el que suelta en el centro
	local orden = listaP()
	table.sort(orden, function(a, b)
		return (a.id == G.turno and 1 or 0) > (b.id == G.turno and 1 or 0)
	end)
	for i, p in ipairs(orden) do
		local j = i - 1
		local l = (if j % 2 == 1 then 1 else -1) * math.ceil(j / 2) * 8
		local x, z = ox + cos(ry) * l, oz - sin(ry) * l
		p.x0, p.z0 = x, z
		colocaJugador(p, x, z, ry)
	end
	local T = G.P[G.turno]
	emite("forma", { n = G.n, N = G.N, turno = G.turno, quien = T and T.nom or "" })
	sucio = true
end

terminar = function(f: any)
	-- a veces la liebre que se va sin suelta se vuelve a encamar un poco más allá
	if f.t == "larga" and not G.ree and G.L and rnd() < 0.55 then
		local L = G.L
		local p = G.P[G.turno] or humanos()[1]
		local c = nil
		if p then
			for _ = 1, 30 do
				local a = atan2(L.x - p.x, L.z - p.z) + rr(-0.5, 0.5)
				local d = hypot(L.x - p.x, L.z - p.z) + rr(25, 55)
				local x, z = p.x + sin(a) * d, p.z + cos(a) * d
				if valeCama(x, z) then
					c = { x = x, z = z }
					break
				end
			end
		end
		if c then
			G.ree = true
			G.cama = c
			G.Q = { K.nuevaLiebre(c) }
			G.L = nil
			G.C = nil
			G.fase = "mano"
			G.tm = max(G.tm, 40)
			msg("La liebre se ha vuelto a encamar más adelante. ¡Seguid la mano!")
			sucio = true
			return
		end
	end
	local C = G.C
	local p = G.P[G.duen ~= "" and G.duen or G.turno]
	local ti, det, tot, cob = Puntos.carrera(C, f, p and p.fo0 or 100)
	if p then
		p.pts += tot
		p.runs += 1
		if cob then
			p.cob += 1
		end
		p.mej = max(p.mej, tot)
		-- el cansancio de la carrera se queda en la collera
		for _, d in ipairs(C.dd) do
			d.b.fo = d.fo
		end
	end
	G.fase = "final"
	G.tl = if #C.dd > 0 then 7 else 4
	G.duen = p and p.id or ""
	emite("res", { ti = ti, det = det, tot = tot, cob = cob, nom = p and p.nom or "", id = p and p.id or "" })
	sucio = true
end

local function volverPerros()
	local p = G.P[G.duen]
	local C = G.C
	if not p or not C or #C.dd == 0 then
		siguiente()
		return
	end
	G.fase = "vuelta"
	G.tl = 12
	local lv = C.fin and C.fin.t == "cobro" and G.L
	for i, d in ipairs(C.dd) do
		local a = atan2(d.x - p.x, d.z - p.z)
		local q = min(if lv and d == C.fin.d then 18 else 38 + i * 3, hypot(d.x - p.x, d.z - p.z))
		d.x = p.x + sin(a + i * 0.06) * q
		d.z = p.z + cos(a + i * 0.06) * q
		d.h, d.dv = an(a + PI), an(a + PI)
		d.sp = if lv and d == C.fin.d then 3 else 7
		d.trop, d.ens, d.cae = 0, 0, 0
		d.en = false
	end
	if G.L and not lv then
		G.L.st = "fuera"
	end
	sucio = true
end

-- la liebre cobrada va en la boca del galgo (sin sangre: la coge y la trae)
local function liebreEnBoca(d: any, L: any)
	L.x = d.x + sin(d.h) * 0.62
	L.z = d.z + cos(d.h) * 0.62
	L.h = an(d.h + PI / 2)
	L.sp = d.sp
end

local FRE = { st = 0, v = 0, sp = false, fr = true }

-- el galguero rival anda en línea con los demás, sin adelantarse
local function andaIA(p: any, dt: number)
	if G.fase ~= "mano" then
		return
	end
	local h = humanos()[1]
	if not h then
		return
	end
	local fx, fz = sin(p.ry), cos(p.ry)
	local a = (p.x - p.x0) * fx + (p.z - p.z0) * fz
	local b = (h.x - h.x0) * fx + (h.z - h.z0) * fz
	if a < b + 1 and a < 130 then
		colocaJugador(p, p.x + fx * 1.4 * dt, p.z + fz * 1.4 * dt, p.ry)
	end
end

local function pasoMano(dt: number)
	G.tm += dt
	local T = G.P[G.turno] or humanos()[1]
	for _, L in ipairs(G.Q) do
		L.t += dt
		K.apunta(L)
		for _, p in pairs(G.P) do
			local d = hypot(L.x - p.x, L.z - p.z)
			local aire = cos(an(G.vi - atan2(L.x - p.x, L.z - p.z)))
			local r = min(22, (if L.vista then 0.8 else 1) * Config.BUS.ra + max(0, aire) * G.vf * 4
				+ (if p.mv == 1 then 1 else 0) + max(0, G.tm - 60) * 0.2)
			if d < r then
				G.L = L
				salta(p)
				return
			end
		end
	end
	-- si el que suelta se aleja de todas, otra liebre tiene la cama por donde va andando
	G.rb -= dt
	if T and not T.ia and G.rb <= 0 and G.tm > Config.BUS.t0 then
		G.rb = 3
		local alguna = false
		for _, q in ipairs(G.Q) do
			local d = hypot(q.x - T.x, q.z - T.z)
			if d < (if G.tm > 70 then 48 else 90) and abs(an(atan2(q.x - T.x, q.z - T.z) - T.ry)) < (if d < 30 then 1 else 0.45) then
				alguna = true
			end
		end
		if not alguna then
			local lejos, md = nil, -1
			for _, q in ipairs(G.Q) do
				local cerca = false
				for _, o in ipairs(humanos()) do
					if hypot(q.x - o.x, q.z - o.z) <= 28 then
						cerca = true
					end
				end
				local d = hypot(q.x - T.x, q.z - T.z)
				if not q.vista and not cerca and d > md then
					md = d
					lejos = q
				end
			end
			if lejos then
				local c = if G.tm > 70 then puntoCama(T, T.ry, 28, 38, 0.18) else puntoCama(T, T.ry, 40, 58, 0.22)
				if c then
					lejos.x, lejos.z = c.x, c.z
				end
			end
		end
	end
	-- pistas: el pastor señala por dónde anda
	local q = T and K.masCercano(G.Q, T.x, T.z)
	if q and G.tm > ({ 34, 54, 72 })[min(G.pis + 1, 3)] + max(0, G.pis - 2) * 14 then
		G.pis += 1
		local e = ({ 10, 6, 3 })[min(G.pis, 3)]
		emite("pista", { x = (q.x + rr(-e, e)) * ESC, z = (q.z + rr(-e, e)) * ESC, k = min(G.pis, 3) })
	end
	-- nadie se queda sin carrera: al final salta una por delante
	if q and T and G.tm > 100 then
		local o = if T.ia then (humanos()[1] or T) else T
		local a = o.ry + rr(-0.3, 0.3)
		local x, z = o.x + sin(a) * 17, o.z + cos(a) * 17
		if hypot(q.x - o.x, q.z - o.z) > 22 then
			q.x, q.z = x, z
		end
		G.L = q
		salta(o)
	end
end

local function pasoJuego(dt: number)
	G.t += dt
	for _, p in pairs(G.P) do
		if p.ia then
			andaIA(p, dt)
		end
	end
	local f = G.fase
	if f == "espera" then
		if G.esperaT >= 0 then
			G.esperaT -= dt
			local todos = true
			for _, p in ipairs(Players:GetPlayers()) do
				if not G.P[tostring(p.UserId)] then
					todos = false
				end
			end
			if G.esperaT <= 0 or todos then
				-- empieza la partida con los que han dado a Jugar
				if #humanos() == 1 and G.rival then
					local p = altaJug("ia", "Rival (máquina)", nil, true)
					p.modelo = crearRival()
				end
				for _, p in pairs(G.P) do
					p.runs = 0
				end
				msg("¡Empieza la jornada! " .. Config.LIEBRES .. " liebres.")
				siguiente()
			end
		end
	elseif f == "forma" then
		G.tl -= dt
		local h = humanos()
		local todos = #h > 0
		for _, p in ipairs(h) do
			if not p.listo then
				todos = false
			end
		end
		if G.tl <= 0 or todos then
			comenzar()
		end
	elseif f == "mano" then
		pasoMano(dt)
	elseif f == "salta" then
		G.ts += dt
		local p = G.P[G.turno]
		K.pasoLiebre(W, G.L, G.C, dt)
		if not p then
			terminar({ t = "larga" })
			return
		end
		G.ven = hypot(G.L.x - p.x, G.L.z - p.z)
		if p.ia then
			if G.iv == nil then
				G.iv = rr(27, 60)
			end
			if G.ven > G.iv and G.ts > 0.4 then
				sueltaDe(p, atan2(G.L.x - p.x, G.L.z - p.z))
			end
		end
		if G.fase == "salta" and (G.ven > 112 or G.C.fin or G.ts > 14) then
			terminar({ t = "larga" })
		end
	elseif f == "carrera" then
		local C = G.C
		if C.t > 1.2 then
			local gente = {}
			for _, p in pairs(G.P) do
				table.insert(gente, { x = p.x, z = p.z })
			end
			C.gente = gente
		end
		K.pasoCarrera(W, C, dt)
		if C.fin then
			terminar(C.fin)
		end
	elseif f == "final" then
		G.tl -= dt
		local C, L = G.C, G.L
		local fin = C and C.fin
		local pd = G.P[G.duen]
		if C then
			for i, d in ipairs(C.dd) do
				local I = FRE
				if fin and fin.t == "cobro" and d == fin.d and G.tl < 5.5 and pd and L then
					I = K.llevaLiebre(W, d, pd)
				elseif fin and fin.t == "cobro" and L then
					local tx = L.x + (if d == fin.d then 0 else cos(L.h) * 0.9)
					local tz = L.z - (if d == fin.d then 0 else sin(L.h) * 0.9)
					if hypot(tx - d.x, tz - d.z) > 0.75 then
						I = K.haciaPunto(W, d, tx, tz, 9)
					end
				end
				K.fisPerro(W, d, I, dt)
				if fin and fin.t == "cobro" and d == fin.d and L and d.lleva then
					liebreEnBoca(d, L)
				end
			end
		end
		if G.tl <= 0 then
			volverPerros()
		end
	elseif f == "vuelta" then
		G.tl -= dt
		local p, C, L = G.P[G.duen], G.C, G.L
		local lv = C and C.fin and C.fin.t == "cobro" and L
		local en = 0
		if p and C then
			for i, d in ipairs(C.dd) do
				if lv and d == C.fin.d then
					local I = K.llevaLiebre(W, d, p)
					if I.llegado then
						en += 1
					end
					K.fisPerro(W, d, I, dt)
					liebreEnBoca(d, L)
				else
					local s = (if i == 1 then 1 else -1) * 0.5
					local tx = p.x + sin(p.ry) * 1.45 + cos(p.ry) * s
					local tz = p.z + cos(p.ry) * 1.45 - sin(p.ry) * s
					local I = K.haciaPunto(W, d, tx, tz, 8.5)
					if I.llegado or hypot(tx - d.x, tz - d.z) < 0.9 then
						en += 1
					end
					K.fisPerro(W, d, I, dt)
				end
			end
		end
		if G.tl <= 0 or (en >= 2 and G.tl < 10) or not p then
			if lv and p then
				msg(p.nom .. " recibe la liebre de manos del galgo. ¡Buena carrera!")
			end
			siguiente()
		end
	elseif f == "fin" then
		G.tl -= dt
		if G.tl <= 0 then
			quitarRival()
			nuevaG()
			emite("espera", {})
		end
	end
end

-- ================= ACCIONES DE LOS CLIENTES (todo se valida) =================
local function orden(pl: Player, a: any, v: any)
	if type(a) ~= "string" or #a > 12 then
		return
	end
	local id = tostring(pl.UserId)
	local p = G.P[id]
	-- límite: 12 acciones por segundo
	local ahora = os.clock()
	if p then
		if ahora - p.ult > 1 then
			p.ult = ahora
			p.nAcc = 0
		end
		p.nAcc += 1
		if p.nAcc > 12 then
			return
		end
	end
	if a == "jugar" then
		if G.fase == "espera" then
			if not p then
				p = altaJug(id, pl.DisplayName, pl, false)
			end
			if type(v) == "table" then
				G.rival = v.rival == true
			end
			if G.esperaT < 0 then
				G.esperaT = 12
				msg(pl.DisplayName .. " quiere salir al campo. La jornada empieza en 12 s (o cuando todos den a Jugar).")
			end
			sucio = true
		elseif not p then
			-- se une a una jornada empezada: corre en cuanto le toque
			p = altaJug(id, pl.DisplayName, pl, false)
			p.runs = minRuns()
			local T = G.P[G.turno]
			if T then
				colocaJugador(p, T.x + 6, T.z, T.ry)
			end
			msg(pl.DisplayName .. " se une a la cuadrilla.")
		end
		return
	end
	if not p then
		return
	end
	if a == "suelta" then
		local yaw = if type(v) == "number" and v == v and abs(v) < 100 then v else p.ry
		if G.fase == "salta" and id == G.turno then
			sueltaDe(p, yaw)
		elseif (G.fase == "salta" or G.fase == "mano") and not p.falta then
			p.falta = true
			p.pts += Puntos.FALTA
			msg(if G.fase == "mano" then p.nom .. " quiso soltar sin liebre (−15)" else p.nom .. " quiso soltar fuera de turno (−15)")
			sucio = true
		end
	elseif a == "anima" then
		local yaw = if type(v) == "number" and v == v and abs(v) < 100 then v else p.ry
		emite("voz", { id = id, k = if G.fase == "mano" then "canta" else "anima" })
		if G.fase == "mano" then
			-- cantar la liebre: si la ves encamada y miras justo hacia ella, +15
			local mejor, md = nil, 9
			for _, L in ipairs(G.Q) do
				if not L.vista and hypot(L.x - p.x, L.z - p.z) < 90 then
					local dA = abs(an(atan2(L.x - p.x, L.z - p.z) - yaw))
					if dA < md then
						md = dA
						mejor = L
					end
				end
			end
			if mejor and md < 0.1 then
				mejor.vista = true
				p.pts += Puntos.VISTA
				msg(p.nom .. " la ha visto en la cama (+15)")
				sucio = true
			else
				aUno(pl, "msg", "Ahí no hay liebre")
			end
		elseif G.fase == "carrera" and id == G.duen then
			-- animar: un empujón de fuelle, pero gasta; si se abusa, menos
			G.voces = G.voces or {}
			local vs = {}
			for _, t in ipairs(G.voces) do
				if t > G.t - 7 then
					table.insert(vs, t)
				end
			end
			if #vs > 0 and G.t - vs[#vs] < 1.2 then
				G.voces = vs
				return
			end
			table.insert(vs, G.t)
			G.voces = vs
			local c = if #vs > 2 then 18 else 8
			for _, d in ipairs(G.C.dd) do
				if d.f > c then
					d.f -= c
					d.emp = if #vs > 2 then 0.8 else 2.2
				end
			end
		end
	elseif a == "llama" then
		emite("voz", { id = id, k = "llama" })
		if G.fase == "carrera" and id == G.duen and G.C.t > 2 then
			G.C.fin = { t = "llama" }
			G.L.st = "fuera"
			terminar(G.C.fin)
		end
	elseif a == "listo" then
		if G.fase == "forma" then
			p.listo = not p.listo or #humanos() == 1
			sucio = true
		end
	elseif a == "sel" then
		if G.fase == "forma" and type(v) == "number" and v >= 1 and v <= #p.col and v % 1 == 0 then
			p.sel = v
			sucio = true
		end
	elseif a == "agua" then
		if G.fase == "forma" or G.fase == "espera" or G.fase == "mano" then
			local col = p.col[p.sel]
			if p.agua > 0 and (col[1].fo < 99 or col[2].fo < 99) then
				p.agua -= 1
				for _, b in ipairs(col) do
					b.fo = min(100, b.fo + 28)
				end
				aUno(pl, "msg", "Tus galgos beben agua y descansan (+28 de forma)")
				emite("bebe", { id = id })
				sucio = true
			elseif p.agua <= 0 then
				aUno(pl, "msg", "No te queda agua")
			else
				aUno(pl, "msg", "Tus galgos están frescos")
			end
		end
	end
end

rAccion.OnServerEvent:Connect(function(pl: Player, a: any, v: any)
	local ok, err = pcall(orden, pl, a, v)
	if not ok then
		warn("[Galgos] acción", a, err)
	end
end)

-- ================= JUGADORES QUE ENTRAN Y SALEN =================
local function alAparecer(pl: Player, ch: Model)
	local hrp = ch:WaitForChild("HumanoidRootPart", 10)
	if not hrp then
		return
	end
	task.wait()
	do
		local p = G.P[tostring(pl.UserId)]
		if p and G.fase ~= "espera" then
			colocaJugador(p, p.x, p.z, p.ry)
		else
			local a = rnd() * 2 * PI
			local x, z = INICIO.x + sin(a) * 4, INICIO.z + cos(a) * 4
			ch:PivotTo(CFrame.new(x * ESC, sueloY(x, z) + 4, z * ESC))
		end
	end
end

local function alEntrar(pl: Player)
	pl.CharacterAdded:Connect(function(ch)
		alAparecer(pl, ch)
	end)
	if pl.Character then
		task.spawn(alAparecer, pl, pl.Character)
	end
	task.defer(function()
		aUno(pl, "tabla", tabla())
	end)
end
Players.PlayerAdded:Connect(alEntrar)
-- los que entraron mientras se pintaba el campo
for _, pl in ipairs(Players:GetPlayers()) do
	alEntrar(pl)
end

Players.PlayerRemoving:Connect(function(pl: Player)
	local id = tostring(pl.UserId)
	local p = G.P[id]
	if not p then
		return
	end
	G.P[id] = nil
	msg(p.nom .. " se ha ido del campo")
	if #humanos() == 0 then
		quitarRival()
		nuevaG()
		return
	end
	if G.turno == id and (G.fase == "forma" or G.fase == "mano" or G.fase == "salta") then
		G.turno = turnoDe()
		local T = G.P[G.turno]
		if T then
			msg("Ahora le toca a " .. T.nom)
		end
	end
	sucio = true
end)

-- ================= BUCLE: paso fijo de 1/60 s y fotos a 15 Hz =================
local PASO = 1 / 60
local acu, tFoto, tTabla = 0, 0, 0

local function r1(v: number): number
	return math.floor(v * 10 + 0.5) / 10
end

local function foto()
	local s: any = { t = os.clock() }
	local L = G.L
	local fase = G.fase
	if L and (fase == "salta" or fase == "carrera" or fase == "final" or (fase == "vuelta" and L.st == "cobrada")) then
		local lv = 0
		if G.C and G.C.fin and G.C.fin.t == "cobro" then
			lv = table.find(G.C.dd, G.C.fin.d) or 0
		end
		s.L = { r1(L.x * ESC), r1(L.z * ESC), r1(L.h * 100) / 100, r1(L.sp * ESC), r1(L.w), Config.ACC_N[K.accLiebre(L)], lv }
	end
	if fase == "mano" then
		local q = {}
		for _, l in ipairs(G.Q) do
			table.insert(q, { r1(l.x * ESC), r1(l.z * ESC), r1(l.h) })
		end
		s.Q = q
	end
	if G.C and #G.C.dd > 0 and (fase == "carrera" or fase == "final" or fase == "vuelta") then
		local D = {}
		for _, d in ipairs(G.C.dd) do
			table.insert(D, {
				r1(d.x * ESC), r1(d.z * ESC), r1(d.h * 100) / 100, r1(d.sp * ESC), r1(d.w),
				Config.ACC_N[K.accPerro(d, fase, G.C.fin, G.tl)], math.floor(d.f), d.k,
			})
		end
		s.D = D
		s.du = G.duen
	end
	rEstado:FireAllClients(s)
end

RunService.Heartbeat:Connect(function(dt: number)
	leePosiciones()
	acu = min(acu + dt, 0.25)
	while acu >= PASO do
		acu -= PASO
		local ok, err = pcall(pasoJuego, PASO)
		if not ok then
			warn("[Galgos] error en la partida:", err)
			-- que un fallo no deje colgada la jornada
			if G.fase == "carrera" or G.fase == "salta" or G.fase == "final" or G.fase == "vuelta" then
				pcall(siguiente)
			end
			acu = 0
			break
		end
	end
	tFoto += dt
	if tFoto >= 1 / Config.FOTO_HZ then
		tFoto = 0
		foto()
	end
	tTabla += dt
	if sucio and tTabla > 0.25 or tTabla > 1 then
		tTabla = 0
		sucio = false
		emite("tabla", tabla())
	end
end)

print("[Galgos] servidor listo. Semilla del campo:", SEMILLA)
