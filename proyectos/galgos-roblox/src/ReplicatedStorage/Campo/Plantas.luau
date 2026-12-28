-- Galgos en la llanura (Roblox) · agente Campo
-- Encinas, chopos, matas, majanos y pacas hechos con pocas piezas ancladas (se ven bien de lejos y van bien en móvil).
-- Todo dentro de workspace.Campo. Solo los troncos y las pacas chocan; copas y matas: sin choque ni consultas.

local Plantas = {}

local cos, sin, pi = math.cos, math.sin, math.pi

local function mezcla(a: Color3, b: Color3, t: number): Color3
	return a:Lerp(b, t)
end

local function pieza(padre: Instance, forma: Enum.PartType, tam: Vector3, cf: CFrame, color: Color3, material: Enum.Material, choca: boolean, sombra: boolean): Part
	local p = Instance.new("Part")
	p.Shape = forma
	p.Size = tam
	p.CFrame = cf
	p.Color = color
	p.Material = material
	p.Anchored = true
	p.CanCollide = choca
	p.CanQuery = choca
	p.CanTouch = false
	p.CastShadow = sombra
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	p.Locked = true
	p.Parent = padre
	return p
end

local TRONCO = Color3.fromRGB(84, 72, 62)
local ENC_A, ENC_B = Color3.fromRGB(62, 76, 46), Color3.fromRGB(84, 96, 58)
local CHO_A, CHO_B = Color3.fromRGB(206, 164, 58), Color3.fromRGB(176, 140, 52)
local MATA = {
	retama = { Color3.fromRGB(116, 122, 60), 1.0, 1.25 },
	lentisco = { Color3.fromRGB(58, 74, 44), 1.15, 0.8 },
	zarza = { Color3.fromRGB(70, 70, 42), 1.3, 0.7 },
	romero = { Color3.fromRGB(104, 112, 92), 0.75, 0.75 },
	jara = { Color3.fromRGB(76, 86, 56), 0.95, 0.85 },
}

-- encina: tronco corto y copa ancha, redonda y algo aplastada (5 bolas); lejana: 3 piezas
local function encina(carpeta: Instance, H, p)
	local s = p.s
	local y = H(p.x, p.z)
	local base = CFrame.new(p.x, y, p.z) * CFrame.Angles(0, p.ry, 0)
	local alto = 7 * s
	local lean = CFrame.Angles((p.t - 0.5) * 0.12, 0, (p.t - 0.5) * 0.1)
	pieza(carpeta, Enum.PartType.Cylinder, Vector3.new(alto + 2, 1.9 * s, 1.9 * s), base * lean * CFrame.new(0, alto / 2 - 1, 0) * CFrame.Angles(0, 0, pi / 2), TRONCO, Enum.Material.Wood, not p.lej, true)
	local cc = base * CFrame.new(0, alto + 4.5 * s, 0)
	local c1 = mezcla(ENC_A, ENC_B, p.t * 0.6)
	pieza(carpeta, Enum.PartType.Ball, Vector3.one * 15 * s, cc, c1, Enum.Material.Grass, false, true)
	local nb = if p.lej then 2 else 4
	for i = 1, nb do
		local a = i / nb * 2 * pi + p.t
		local d = 6.5 * s
		local t = 9 + ((i * 7 + p.t * 10) % 4)
		pieza(carpeta, Enum.PartType.Ball, Vector3.one * t * s, cc * CFrame.new(cos(a) * d, -1.2 * s + (i % 2) * 1.6 * s, sin(a) * d), mezcla(ENC_A, ENC_B, ((i * 0.37 + p.t) % 1) * 0.8), Enum.Material.Grass, false, not p.lej)
	end
end

-- chaparro: encina pequeña y achaparrada dentro del monte
local function chaparro(carpeta: Instance, H, p)
	local s = p.s
	local y = H(p.x, p.z)
	local cc = CFrame.new(p.x, y + 4 * s, p.z)
	pieza(carpeta, Enum.PartType.Ball, Vector3.one * 9 * s, cc, mezcla(ENC_A, ENC_B, p.t * 0.5), Enum.Material.Grass, false, true)
	pieza(carpeta, Enum.PartType.Ball, Vector3.one * 7 * s, cc * CFrame.new(3 * s, -1 * s, 1 * s), ENC_A, Enum.Material.Grass, false, true)
end

-- chopo: tronco fino y copa alta y estrecha, amarilla de otoño
local function chopo(carpeta: Instance, H, p)
	local s = p.s
	local y = H(p.x, p.z)
	local base = CFrame.new(p.x, y, p.z)
	pieza(carpeta, Enum.PartType.Cylinder, Vector3.new(16 * s, 1.2 * s, 1.2 * s), base * CFrame.new(0, 7 * s, 0) * CFrame.Angles(0, 0, pi / 2), Color3.fromRGB(150, 146, 134), Enum.Material.Wood, true, true)
	local c = mezcla(CHO_A, CHO_B, p.t)
	pieza(carpeta, Enum.PartType.Ball, Vector3.one * 8 * s, base * CFrame.new(0, 13 * s, 0), c, Enum.Material.Grass, false, true)
	pieza(carpeta, Enum.PartType.Ball, Vector3.one * 7 * s, base * CFrame.new(0.4 * s, 18 * s, 0), mezcla(c, CHO_A, 0.5), Enum.Material.Grass, false, true)
	pieza(carpeta, Enum.PartType.Ball, Vector3.one * 5 * s, base * CFrame.new(0, 22.5 * s, 0.3 * s), mezcla(c, Color3.fromRGB(226, 190, 80), 0.4), Enum.Material.Grass, false, true)
end

-- mata: 1 o 2 bolas medio hundidas
local function mata(carpeta: Instance, H, p)
	local d = MATA[p.e] or MATA.lentisco
	local s = p.s
	local y = H(p.x, p.z)
	local t = 4 * s * d[2]
	local c = mezcla(d[1], Color3.fromRGB(150, 140, 96), p.t * 0.25)
	pieza(carpeta, Enum.PartType.Ball, Vector3.one * t, CFrame.new(p.x, y + t * (d[3] - 0.65), p.z), c, Enum.Material.Grass, false, t > 4.5)
	if p.t > 0.45 then
		local t2 = t * 0.75
		pieza(carpeta, Enum.PartType.Ball, Vector3.one * t2, CFrame.new(p.x + cos(p.ry) * t * 0.5, y + t2 * (d[3] - 0.7), p.z + sin(p.ry) * t * 0.5), mezcla(c, d[1], 0.5), Enum.Material.Grass, false, false)
	end
end

local function paca(carpeta: Instance, H, p)
	local y = H(p.x, p.z)
	local cf = CFrame.new(p.x, y + 2.7, p.z) * CFrame.Angles(0, p.ry, 0)
	pieza(carpeta, Enum.PartType.Cylinder, Vector3.new(4.2, 5.6, 5.6), cf, Color3.fromRGB(200, 172, 104), Enum.Material.Grass, true, true)
end

local function majano(carpeta: Instance, H, per)
	for _, q in per.piedras or {} do
		local y = H(q.x, q.z)
		local s = q.s
		pieza(carpeta, Enum.PartType.Block, Vector3.new(s, s * 0.7, s * 0.85), CFrame.new(q.x, y + s * 0.2, q.z) * CFrame.Angles(q.rx, q.ry, q.rx * 0.5), Color3.fromRGB(140 + (s * 7) % 20, 132 + (s * 5) % 16, 118), Enum.Material.Slate, true, true)
	end
end

function Plantas.construir(mapa, progreso: ((number) -> ())?): Folder
	local viejo = workspace:FindFirstChild("Campo")
	if viejo then
		viejo:Destroy()
	end
	local raiz = Instance.new("Folder")
	raiz.Name = "Campo"
	local grupos = {}
	for _, n in { "Encinas", "Chopos", "Matas", "Perdederos", "Pacas", "Lejos" } do
		local m = Instance.new("Model")
		m.Name = n
		m.Parent = raiz
		grupos[n] = m
	end
	local H = mapa.H
	local total = #mapa.plantas + #mapa.pacas + #mapa.perdederos
	local hecho = 0
	local ultimo = os.clock()
	local function paso()
		hecho += 1
		if os.clock() - ultimo > 0.03 then
			if progreso then
				progreso(hecho / total)
			end
			task.wait()
			ultimo = os.clock()
		end
	end
	for _, p in mapa.plantas do
		if p.e == "encina" then
			encina(if p.lej then grupos.Lejos else grupos.Encinas, H, p)
		elseif p.e == "chopo" then
			chopo(grupos.Chopos, H, p)
		elseif p.e == "chaparro" then
			chaparro(grupos.Perdederos, H, p)
		else
			mata(grupos.Matas, H, p)
		end
		paso()
	end
	for _, p in mapa.pacas do
		paca(grupos.Pacas, H, p)
		paso()
	end
	for _, per in mapa.perdederos do
		if per.tipo == "vivar" then
			majano(grupos.Perdederos, H, per)
		end
		paso()
	end
	raiz.Parent = workspace
	if progreso then
		progreso(1)
	end
	return raiz
end

return Plantas
