--!nonstrict
-- Animales (agente «Galgos y liebre»): galgos, liebre y galguero con animación procedural.
-- Uso (en el CLIENTE; ver NOTAS.md):
--   local Animales = require(ReplicatedStorage.Animales)
--   local a = Animales.crear("galgo", { color = Color3 (collar), pelaje = "canela", semilla = 12 })
--   a.modelo.Parent = workspace ; a:colocar(cf) ; a:animar({ vel=, giro=, accion=, pendiente=, fatiga= }, dt) ; a:punto("boca") ; a:destruir()
-- Si existe ReplicatedStorage.Modelos.Galgo / .Liebre (malla importada con huesos), se clona y se mueven sus Bones;
-- si no, se construye el modelo de piezas (elipsoides unidos con Motor6D).

local Especies = require(script:WaitForChild("Especies"))
local Marcha = require(script:WaitForChild("Marcha"))

local Animales = {}

local ESC = 3.5 -- studs por metro (el mismo de Reglas.Config.ESC)
Animales.ESC = ESC
Animales.USAR_MODELOS = true -- si hay mallas importadas en ReplicatedStorage.Modelos

Animales.PELAJES = {
	barcino = Color3.fromRGB(112, 82, 52),
	negro = Color3.fromRGB(40, 37, 34),
	canela = Color3.fromRGB(184, 128, 72),
	blanco = Color3.fromRGB(232, 226, 212),
	berrendo = Color3.fromRGB(190, 140, 88), -- manchas canela sobre blanco
	tostado = Color3.fromRGB(160, 110, 64),
}
local LISTA_PELAJES = { "canela", "barcino", "negro", "blanco", "berrendo", "tostado" }
local BLANCO = Color3.fromRGB(232, 226, 212)
local FIJOS = {
	nariz = Color3.fromRGB(26, 20, 16),
	ojo = Color3.fromRGB(18, 12, 8),
	lengua = Color3.fromRGB(214, 108, 122),
	blanco = Color3.fromRGB(236, 230, 218),
	chaqueta = Color3.fromRGB(88, 88, 58),
	pantalon = Color3.fromRGB(91, 70, 48),
	piel = Color3.fromRGB(214, 166, 134),
	gorra = Color3.fromRGB(46, 59, 42),
	bota = Color3.fromRGB(42, 29, 20),
}
local LIEBRE_PELO = Color3.fromRGB(146, 116, 80)

-- piezas que en el berrendo van blancas
local BERRENDO_BLANCO = { Antepecho = true, Hocico = true, Mandibula = true, Pecho = true, ManoI = true, ManoD = true, AntebrazoI = true, AntebrazoD = true,
	DedosI = true, DedosD = true, CanaI = true, CanaD = true, DedosPI = true, DedosPD = true, Cola3 = true, PiernaD = true }

-- nivel de detalle: distancia (studs) -> animar 1 de cada N fotogramas
local LOD = { { 80, 1 }, { 180, 2 }, { 400, 4 }, { math.huge, 8 } }

type Pieza = Especies.Pieza

local function color(clave: string, tipo: string, pelaje: string, nombre: string, op: any): Color3
	if clave == "collar" then
		return (typeof(op.color) == "Color3" and op.color) or Color3.fromRGB(190, 30, 30)
	end
	if FIJOS[clave] then
		return FIJOS[clave]
	end
	if tipo == "liebre" then
		return LIEBRE_PELO
	end
	local base = Animales.PELAJES[pelaje] or Animales.PELAJES.canela
	if pelaje == "berrendo" and BERRENDO_BLANCO[nombre] then
		return BLANCO
	end
	if clave == "oreja" and pelaje ~= "blanco" then
		return base:Lerp(Color3.new(0, 0, 0), 0.25)
	end
	if clave == "pata" and pelaje == "barcino" then
		return base:Lerp(Color3.new(0, 0, 0), 0.15)
	end
	return base
end

local function vec(t: { number }, i: number, k: number): Vector3
	-- marco web (+z delante, +x izquierda) -> Roblox (delante = -Z, derecha = +X), en studs
	return Vector3.new(-t[i] * k, t[i + 1] * k, -t[i + 2] * k)
end

-- base ortonormal con -Z (LookVector) a lo largo del segmento y X lateral
local function marcoSegmento(a: Vector3, b: Vector3): (CFrame, number)
	local d = b - a
	local largo = d.Magnitude
	local mira = if largo > 1e-6 then d / largo else Vector3.new(0, 0, -1)
	local x = Vector3.xAxis - mira * Vector3.xAxis:Dot(mira)
	if x.Magnitude < 1e-3 then
		x = Vector3.yAxis
	end
	x = x.Unit
	local z = -mira
	local y = z:Cross(x)
	return CFrame.fromMatrix((a + b) / 2, x, y, z), largo
end

local function nuevaParte(nombre: string, cf: CFrame, tam: Vector3, forma: string, col: Color3, sombra: boolean): Part
	local p = Instance.new("Part")
	p.Name = nombre
	p.Anchored = false
	p.CanCollide = false
	p.CanQuery = false
	p.CanTouch = false
	p.Massless = true
	p.CastShadow = sombra
	p.Material = Enum.Material.SmoothPlastic
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	p.Color = col
	if forma == "elipsoide" then
		p.Shape = Enum.PartType.Block
		p.Size = tam
		local m = Instance.new("SpecialMesh")
		m.MeshType = Enum.MeshType.Sphere
		m.Parent = p
	elseif forma == "bola" then
		p.Shape = Enum.PartType.Ball
		p.Size = tam
	elseif forma == "cilindro" then
		p.Shape = Enum.PartType.Cylinder
		p.Size = tam
	else
		p.Size = tam
	end
	p.CFrame = cf
	return p
end

-- ===================== MODELO DE PIEZAS =====================
local function construirPiezas(tipo: string, op: any)
	local esp = (Especies :: any)[tipo]
	local semilla = tonumber(op.semilla) or 1
	local rnd = Random.new(math.floor(semilla * 7919) % 2147483647)
	local escala = (tonumber(op.escala) or 1) * (tipo == "galgo" and (0.96 + rnd:NextNumber() * 0.08) or 1)
	local k = ESC * escala
	local pelaje = op.pelaje
	if tipo == "galgo" and (type(pelaje) ~= "string" or not Animales.PELAJES[pelaje]) then
		pelaje = LISTA_PELAJES[(math.floor(semilla) % #LISTA_PELAJES) + 1]
	end

	local modelo = Instance.new("Model")
	modelo.Name = if type(op.nombre) == "string" and op.nombre ~= "" then op.nombre else tipo
	local raiz = nuevaParte("Raiz", CFrame.new(), Vector3.new(0.4, 0.4, 0.4), "caja", Color3.new(1, 1, 1), false)
	raiz.Anchored = true
	raiz.Transparency = 1
	raiz.Parent = modelo
	modelo.PrimaryPart = raiz

	local partes: { [string]: BasePart } = { Raiz = raiz }
	local juntas: { [string]: Motor6D } = {}
	local lengua: BasePart? = nil
	for _, pz: Pieza in esp.piezas do
		local cf: CFrame, tam: Vector3, forma: string
		if pz.e then
			cf, tam, forma = CFrame.new(vec(pz.e, 1, k)), Vector3.new(pz.e[4] * k, pz.e[5] * k, pz.e[6] * k), "elipsoide"
		elseif pz.s then
			local s = pz.s
			local marco, largo = marcoSegmento(vec(s, 1, k), vec(s, 4, k))
			cf, tam, forma = marco, Vector3.new(s[7] * k, s[8] * k, largo + 2 * s[9] * k), "elipsoide"
		elseif pz.b then
			local d = pz.b[4] * k
			cf, tam, forma = CFrame.new(vec(pz.b, 1, k)), Vector3.new(d, d, d), "bola"
		elseif pz.k then
			cf, tam, forma = CFrame.new(vec(pz.k, 1, k)), Vector3.new(pz.k[4] * k, pz.k[5] * k, pz.k[6] * k), "caja"
		else
			local c = pz.cil :: { number }
			local marco, largo = marcoSegmento(vec(c, 1, k), vec(c, 4, k))
			-- el cilindro de Roblox va a lo largo de X: giramos el marco
			cf, tam, forma = marco * CFrame.Angles(0, math.pi / 2, 0), Vector3.new(largo, c[7] * k, c[7] * k), "cilindro"
		end
		local nada = pz.c == "nada"
		local p = nuevaParte(pz.n, cf, if nada then Vector3.new(0.05, 0.05, 0.05) else tam, forma, color(pz.c, tipo, pelaje, pz.n, op), pz.sombra ~= false and not nada)
		if nada or pz.oculta then
			p.Transparency = 1
		end
		if pz.n == "Lengua" then
			lengua = p
		end
		local padre = partes[pz.p or "Raiz"] or raiz
		if pz.j then
			local J = CFrame.new(vec(pz.j, 1, k))
			local m = Instance.new("Motor6D")
			m.Name = pz.n
			m.Part0 = padre
			m.Part1 = p
			m.C0 = padre.CFrame:Inverse() * J
			m.C1 = p.CFrame:Inverse() * J
			m.Parent = padre
			juntas[pz.n] = m
		else
			local w = Instance.new("Weld")
			w.Name = pz.n
			w.Part0 = padre
			w.Part1 = p
			w.C0 = padre.CFrame:Inverse() * p.CFrame
			w.Parent = padre
		end
		p.Parent = modelo
		partes[pz.n] = p
	end
	-- punto de la boca (para llevar la liebre)
	local cabeza = partes.Cabeza
	if cabeza then
		local at = Instance.new("Attachment")
		at.Name = "Boca"
		at.WorldPosition = vec(esp.boca, 1, k)
		at.Parent = partes.Mandibula or cabeza
	end
	modelo.WorldPivot = CFrame.new()
	return modelo, raiz, juntas, lengua, k
end

-- ===================== MODELO IMPORTADO (malla con huesos) =====================
-- nombre de nuestra junta -> hueso del archivo (los mismos del juego web)
local HUESOS = {
	Cuerpo = "cuerpo", Pecho = "tor1", Grupa = "lum1", Cuello = "cue1", Cabeza = "cabeza", Mandibula = "mandibula",
	OrejaI = "oreja1I", OrejaD = "oreja1D", BrazoI = "humI", BrazoD = "humD", AntebrazoI = "radI", AntebrazoD = "radD",
	ManoI = "carI", ManoD = "carD", MusloI = "femI", MusloD = "femD", PiernaI = "tibI", PiernaD = "tibD",
	CanaI = "metI", CanaD = "metD", Cola1 = "cola1", Cola2 = "cola3", Cola3 = "cola5",
}
local function construirImportado(tipo: string, op: any)
	if not Animales.USAR_MODELOS then
		return nil
	end
	local RS = game:GetService("ReplicatedStorage")
	local carpeta = RS:FindFirstChild("Modelos")
	local nombre = if tipo == "galgo" then "Galgo" elseif tipo == "liebre" then "Liebre" else nil
	local plantilla = carpeta and nombre and carpeta:FindFirstChild(nombre)
	if not plantilla then
		return nil
	end
	local modelo = plantilla:Clone()
	local malla: BasePart? = nil
	local huesos: { [string]: Bone } = {}
	for _, d in modelo:GetDescendants() do
		if d:IsA("Bone") then
			huesos[d.Name] = d
		elseif d:IsA("BasePart") then
			d.Anchored = false
			d.CanCollide = false
			d.CanQuery = false
			d.CanTouch = false
			if d:IsA("MeshPart") and not malla then
				malla = d
			end
		end
	end
	if not malla or not huesos.cuerpo or not huesos.femI then
		modelo:Destroy()
		warn("[Animales] Modelos." .. tostring(nombre) .. " no tiene la malla o los huesos esperados: uso piezas")
		return nil
	end
	local m = malla :: BasePart
	m.Anchored = true
	local pelaje = op.pelaje
	if tipo == "galgo" then
		if type(pelaje) ~= "string" or not Animales.PELAJES[pelaje] then
			pelaje = LISTA_PELAJES[(math.floor(tonumber(op.semilla) or 1) % #LISTA_PELAJES) + 1]
		end
		m.Color = Animales.PELAJES[pelaje]
	else
		m.Color = LIEBRE_PELO
	end
	if m:IsA("MeshPart") then
		(m :: MeshPart).TextureID = ""
	end
	-- desfase de la malla respecto al pivote del modelo (suelo bajo el centro)
	local desfase = modelo:GetPivot():ToObjectSpace(m.CFrame)
	local juntas: { [string]: Bone } = {}
	for propia, hueso in HUESOS do
		if huesos[hueso] then
			juntas[propia] = huesos[hueso]
		end
	end
	local boca = Instance.new("Attachment")
	boca.Name = "Boca"
	local cab = huesos.mandibula or huesos.cabeza
	if cab then
		boca.Parent = m
		boca.CFrame = m.CFrame:ToObjectSpace(cab.WorldCFrame) * CFrame.new(0, -0.1, -0.5)
	end
	modelo.PrimaryPart = m
	return modelo, m, juntas, desfase
end

-- ===================== OBJETO ANIMAL =====================
local Animal = {}
Animal.__index = Animal

local vivos: { [any]: boolean } = {}

function Animales.crear(tipo: string, op: any?)
	local o = op or {}
	if tipo ~= "galgo" and tipo ~= "liebre" and tipo ~= "galguero" then
		tipo = "galgo"
	end
	local self: any = setmetatable({}, Animal)
	self.tipo = tipo
	self.st = Marcha.nuevo(tipo, tonumber(o.semilla) or 1)
	local ok, modelo, raiz, juntas, extra = pcall(construirImportado, tipo, o)
	if ok and modelo then
		self.modelo, self.raiz, self.juntas, self.desfase = modelo, raiz, juntas, extra
		self.huesos = true
		self.k = ESC
	else
		if not ok then
			warn("[Animales] fallo al usar el modelo importado:", modelo)
		end
		local m, r, j, lengua, k = construirPiezas(tipo, o)
		self.modelo, self.raiz, self.juntas, self.lengua, self.k = m, r, j, lengua, k
		self.desfase = CFrame.new()
		self.huesos = false
	end
	self.modelo:SetAttribute("Animal", tipo)
	self.cuadro = 0
	self.acum = 0
	self.lenguaVista = false
	self.cf = CFrame.new()
	vivos[self] = true
	return self
end

function Animal:colocar(cf: CFrame)
	self.cf = cf
	local r = self.raiz :: BasePart
	r.CFrame = cf * self.desfase
end

local camara: Camera? = nil
function Animal:animar(estado: any, dt: number)
	-- nivel de detalle por distancia a la cámara
	camara = camara or workspace.CurrentCamera
	local paso = 1
	if camara then
		local d = (camara.CFrame.Position - self.cf.Position).Magnitude
		for _, l in LOD do
			if d < l[1] then
				paso = l[2]
				break
			end
		end
	end
	self.cuadro += 1
	self.acum += dt
	if self.cuadro % paso ~= 0 then
		return
	end
	local dtt = self.acum
	self.acum = 0
	local out = Marcha.pose(self.st, estado or {}, dtt, self.k)
	local juntas = self.juntas
	local lejos = paso >= 4
	for nombre, j in out do
		local m = juntas[nombre]
		if m and not (lejos and (nombre == "OrejaI" or nombre == "OrejaD" or nombre == "Mandibula" or nombre == "Cola2" or nombre == "Cola3")) then
			local t = CFrame.Angles(j.rx, j.ry, j.rz)
			if j.y ~= 0 then
				t = CFrame.new(0, j.y * self.k, 0) * t
			end
			m.Transform = t
		end
	end
	local lengua = self.lengua :: BasePart?
	if lengua and self.st.lengua ~= self.lenguaVista then
		self.lenguaVista = self.st.lengua
		lengua.Transparency = if self.st.lengua then 0 else 1
	end
end

-- Posición en el mundo de un punto del animal: "boca" o "cabeza"
function Animal:punto(nombre: string): Vector3
	if nombre == "boca" then
		local at = self.modelo:FindFirstChild("Boca", true)
		if at and at:IsA("Attachment") then
			return at.WorldPosition
		end
	end
	local cab = self.modelo:FindFirstChild("Cabeza")
	if cab and cab:IsA("BasePart") then
		return cab.Position
	end
	return (self.cf * CFrame.new(0, 2, -2)).Position
end

function Animal:destruir()
	vivos[self] = nil
	if self.modelo then
		self.modelo:Destroy()
	end
end

-- Ayuda para quien no lleve su propio bucle: anima un estado fijo
function Animales.animar(a: any, estado: any, dt: number)
	a:animar(estado, dt)
end

return Animales
