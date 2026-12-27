-- Galgos en la llanura (Roblox) · respaldos por si faltan los módulos Campo o Animales
-- Campo de respaldo: llanura de rastrojo con matas (perdederos) y piedras. Animales de respaldo: galgo y liebre de piezas.
-- Misma interfaz que la anotada en NOTAS.md (todo en studs).

local Config = require(script.Parent.Config)
local ESC = Config.ESC

local M = {}

-- ================= CAMPO =================
local function semi(s: number): () -> number
	local r = Random.new(s)
	return function()
		return r:NextNumber()
	end
end

function M.datosCampo(semilla: number): any
	local r = semi(semilla)
	local f1, f2 = r() * 9, r() * 9
	local lim = 1400
	local function H(x: number, z: number): number
		return 6 * math.sin(x * 0.0031 + f1) * math.cos(z * 0.0026 + f2) + 1.5 * math.sin(x * 0.011 + z * 0.008 + f2)
	end
	local ts = { "rastrojo", "barbecho", "siembra", "rastrojo" }
	local function tipoSuelo(x: number, z: number): string
		local a, b = (x + 2100) / 385, (z + 2100) / 294
		local fa, fb = a % 1, b % 1
		if fa < 0.03 or fb < 0.036 then
			return "linde"
		end
		return ts[((math.floor(a) * 7 + math.floor(b) * 3) % 4) + 1]
	end
	local perdederos, camas, obstaculos = {}, {}, {}
	local tipos = { "monte", "linde", "vivar" }
	for i = 0, 6 do
		local a = i / 7 * math.pi * 2 + r() * 0.5
		local d = 1050 + r() * 250
		table.insert(perdederos, { x = math.sin(a) * d, z = math.cos(a) * d, r = 55 + r() * 35, tipo = tipos[(i % 3) + 1] })
	end
	local k = 0
	while #camas < 20 and k < 900 do
		k += 1
		local a, d = r() * math.pi * 2, r() * 800
		local c = { x = math.sin(a) * d, z = math.cos(a) * d }
		local ok = true
		for _, p in ipairs(perdederos) do
			if math.sqrt((p.x - c.x) ^ 2 + (p.z - c.z) ^ 2) < 500 then
				ok = false
			end
		end
		if ok then
			table.insert(camas, c)
		end
	end
	for _ = 1, 80 do
		local a, d = r() * math.pi * 2, math.sqrt(r()) * 1300
		table.insert(obstaculos, { x = math.sin(a) * d, z = math.cos(a) * d, r = 1 + r() * 1.4, alto = false })
	end
	return {
		H = H, tipoSuelo = tipoSuelo, obstaculos = obstaculos, perdederos = perdederos, camas = camas,
		limite = lim, inicio = { x = 0, z = 0 },
	}
end

-- pinta el campo de respaldo en el mundo (solo servidor)
function M.generarCampo(semilla: number): any
	local D = M.datosCampo(semilla)
	local T = workspace.Terrain
	T:SetMaterialColor(Enum.Material.Grass, Color3.fromRGB(190, 160, 92))
	T:SetMaterialColor(Enum.Material.Ground, Color3.fromRGB(118, 88, 60))
	T:SetMaterialColor(Enum.Material.LeafyGrass, Color3.fromRGB(96, 116, 52))
	-- columnas de 28 studs siguiendo H (la superficie se suaviza sola)
	local paso = 28
	local L = D.limite + 300
	for x = -L, L, paso do
		for z = -L, L, paso do
			local h = D.H(x, z)
			local ts = D.tipoSuelo(x, z)
			local mat = if ts == "barbecho" then Enum.Material.Ground elseif ts == "siembra" then Enum.Material.LeafyGrass else Enum.Material.Grass
			T:FillBlock(CFrame.new(x, h - 10, z), Vector3.new(paso, 20, paso), mat)
		end
		if x % 280 == 0 then
			task.wait()
		end
	end
	local carpeta = Instance.new("Folder")
	carpeta.Name = "CampoRespaldo"
	carpeta.Parent = workspace
	local r = semi(semilla + 1)
	for _, p in ipairs(D.perdederos) do
		for _ = 1, 26 do
			local a, d = r() * math.pi * 2, math.sqrt(r()) * p.r
			local x, z = p.x + math.sin(a) * d, p.z + math.cos(a) * d
			local s = 6 + r() * 10
			local m = Instance.new("Part")
			m.Shape = Enum.PartType.Ball
			m.Size = Vector3.new(s, s, s)
			m.Color = Color3.fromRGB(70 + math.floor(r() * 20), 88, 44)
			m.Material = Enum.Material.Grass
			m.Anchored = true
			m.CanCollide = false
			m.Position = Vector3.new(x, D.H(x, z) + s * 0.3, z)
			m.Parent = carpeta
		end
	end
	for _, o in ipairs(D.obstaculos) do
		local s = o.r * 2
		local m = Instance.new("Part")
		m.Size = Vector3.new(s, s * 0.7, s)
		m.Color = Color3.fromRGB(150, 142, 124)
		m.Material = Enum.Material.Slate
		m.Anchored = true
		m.Position = Vector3.new(o.x, D.H(o.x, o.z) + s * 0.2, o.z)
		m.Orientation = Vector3.new(0, r() * 180, 0)
		m.Parent = carpeta
	end
	return D
end

-- ================= ANIMALES DE PIEZAS =================
local PELAJE = {
	barcino = Color3.fromRGB(122, 90, 58),
	negro = Color3.fromRGB(42, 39, 36),
	canela = Color3.fromRGB(179, 122, 66),
	blanco = Color3.fromRGB(230, 223, 208),
	berrendo = Color3.fromRGB(203, 185, 156),
}

local function pieza(modelo: Model, tam: Vector3, color: Color3, forma: Enum.PartType?): BasePart
	local p = Instance.new("Part")
	p.Size = tam * ESC
	p.Color = color
	p.Material = Enum.Material.SmoothPlastic
	p.Anchored = true
	p.CanCollide = false
	p.CanQuery = false
	p.CanTouch = false
	if forma then
		p.Shape = forma
	end
	p.Parent = modelo
	return p
end

-- cada pieza: {parte, desplazamiento (metros, marco del animal: -Z delante), pata = fase o nil}
function M.crearAnimal(tipo: string, op: any): any
	op = op or {}
	local L = tipo == "liebre"
	local k = if L then 0.45 else 1
	local m = Instance.new("Model")
	m.Name = if L then "Liebre" else ("Galgo " .. (op.nombre or ""))
	local col = if L then Color3.fromRGB(150, 118, 78) else (PELAJE[op.pelaje or ""] or PELAJE.canela)
	local P = {}
	local function add(tam: Vector3, off: Vector3, c: Color3?, pata: number?, forma: Enum.PartType?)
		table.insert(P, { p = pieza(m, tam * k, c or col, forma), o = off * k, pata = pata })
	end
	if L then
		add(Vector3.new(0.22, 0.24, 0.5), Vector3.new(0, 0.32, 0))
		add(Vector3.new(0.16, 0.16, 0.2), Vector3.new(0, 0.46, -0.28))
		add(Vector3.new(0.04, 0.26, 0.07), Vector3.new(0.04, 0.64, -0.24))
		add(Vector3.new(0.04, 0.26, 0.07), Vector3.new(-0.04, 0.64, -0.24))
		add(Vector3.new(0.08, 0.08, 0.08), Vector3.new(0, 0.36, 0.27), Color3.fromRGB(235, 230, 220))
		add(Vector3.new(0.07, 0.2, 0.07), Vector3.new(0.06, 0.1, -0.15), nil, 0)
		add(Vector3.new(0.07, 0.2, 0.07), Vector3.new(-0.06, 0.1, -0.15), nil, 0.1)
		add(Vector3.new(0.09, 0.22, 0.2), Vector3.new(0.08, 0.12, 0.16), nil, 0.5)
		add(Vector3.new(0.09, 0.22, 0.2), Vector3.new(-0.08, 0.12, 0.16), nil, 0.55)
	else
		add(Vector3.new(0.2, 0.26, 0.36), Vector3.new(0, 0.6, -0.2)) -- pecho
		add(Vector3.new(0.15, 0.17, 0.4), Vector3.new(0, 0.62, 0.17)) -- lomo y cintura
		add(Vector3.new(0.1, 0.32, 0.1), Vector3.new(0, 0.82, -0.4)) -- cuello
		add(Vector3.new(0.1, 0.1, 0.26), Vector3.new(0, 0.92, -0.52)) -- cabeza y hocico
		add(Vector3.new(0.12, 0.04, 0.12), Vector3.new(0, 0.76, -0.4), op.color or Color3.fromRGB(200, 55, 31)) -- collar
		add(Vector3.new(0.03, 0.03, 0.42), Vector3.new(0, 0.5, 0.52)) -- cola
		add(Vector3.new(0.06, 0.5, 0.06), Vector3.new(0.07, 0.27, -0.25), nil, 0)
		add(Vector3.new(0.06, 0.5, 0.06), Vector3.new(-0.07, 0.27, -0.25), nil, 0.08)
		add(Vector3.new(0.07, 0.52, 0.07), Vector3.new(0.07, 0.28, 0.3), nil, 0.5)
		add(Vector3.new(0.07, 0.52, 0.07), Vector3.new(-0.07, 0.28, 0.3), nil, 0.58)
	end
	local raiz = P[1].p
	m.PrimaryPart = raiz
	local fase, accion, vel = 0, "idle", 0
	local cf = CFrame.new()
	local A = {}
	A.modelo = m
	function A:colocar(c: CFrame)
		cf = c
		local ab = accion == "tumbado" or accion == "encamada" or accion == "caer"
		local bote = if vel > 8 then math.abs(math.sin(fase * math.pi * 2)) * 0.06 * k else 0
		for _, q in ipairs(P) do
			local off = q.o
			if ab then
				off = Vector3.new(off.X, off.Y * 0.45, off.Z)
			end
			local rot = CFrame.new()
			if q.pata and not ab then
				local amp = math.clamp(vel / 9, 0, 1) * 0.9
				rot = CFrame.Angles(math.sin((fase + q.pata) * math.pi * 2) * amp, 0, 0)
			end
			local alto = q.p.Size.Y / ESC
			if q.pata then
				-- la pata gira desde la cadera
				q.p.CFrame = c * CFrame.new(off.X * ESC, (off.Y + alto / 2 + bote) * ESC, off.Z * ESC) * rot
					* CFrame.new(0, -alto / 2 * ESC, 0)
			else
				q.p.CFrame = c * CFrame.new(off.X * ESC, (off.Y + bote) * ESC, off.Z * ESC)
			end
		end
	end
	function A:animar(est: any, dt: number)
		accion = est.accion or "idle"
		vel = (est.vel or 0) / ESC
		local hz = if vel > 8.5 then 3.5 elseif vel > 3 then 2.2 elseif vel > 0.3 then 1.4 else 0
		fase = (fase + hz * dt) % 1
		self:colocar(cf)
	end
	function A:punto(nombre: string): Vector3
		if nombre == "boca" or nombre == "cabeza" then
			return (cf * CFrame.new(0, 0.85 * k * ESC, -0.66 * k * ESC)).Position
		end
		return cf.Position
	end
	function A:destruir()
		m:Destroy()
	end
	return A
end

return M
