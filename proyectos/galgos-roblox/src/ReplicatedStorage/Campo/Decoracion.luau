-- Galgos en la llanura (Roblox) · agente Campo
-- Solo cliente: manojos de paja en el rastrojo y terrones en el barbecho alrededor de la cámara.
-- Un grupo fijo de piezas (sin choque, sin sombra) que se recolocan cuando la cámara se mueve. Barato en móvil.

local Decoracion = {}

local floor = math.floor

local function hsh(i: number, j: number, k: number): number
	local h = (i * 374761 + j * 668265 + k * 1442 + 7) % 2147483647
	h = ((h % 65536) * (h % 65521 + 7) + h) % 2147483647
	h = (h * 16807) % 2147483647
	return h / 2147483647
end

function Decoracion.iniciar(datos, altura: (number, number) -> number, opciones: { [string]: any }?)
	local op = opciones or {}
	local RADIO = op.radio or 70
	local CELDA = op.celda or 7
	local MAX = op.max or 260
	local carpeta = Instance.new("Folder")
	carpeta.Name = "DecoracionCampo"
	carpeta.Parent = workspace

	local libres: { Part } = {}
	local activos: { [number]: Part } = {}
	local function nueva(): Part
		local p = Instance.new("Part")
		p.Anchored = true
		p.CanCollide = false
		p.CanQuery = false
		p.CanTouch = false
		p.CastShadow = false
		p.Locked = true
		p.TopSurface = Enum.SurfaceType.Smooth
		p.BottomSurface = Enum.SurfaceType.Smooth
		p.Parent = carpeta
		return p
	end
	local total = 0
	local function coger(): Part?
		local p = table.remove(libres)
		if p then
			return p
		end
		if total < MAX then
			total += 1
			return nueva()
		end
		return nil
	end
	local LEJOS = CFrame.new(0, -1000, 0)

	local function poner(i: number, j: number): Part?
		local u = hsh(i, j, 1)
		local x = (i + hsh(i, j, 2)) * CELDA
		local z = (j + hsh(i, j, 3)) * CELDA
		local s = datos.tipoSuelo(x, z)
		local p: Part? = nil
		if s == "rastrojo" and u < 0.55 then
			p = coger()
			if p then
				p.Size = Vector3.new(0.35 + u * 0.4, 0.22, 1.6 + u * 1.6)
				p.Color = Color3.fromRGB(212 - floor(u * 30), 186 - floor(u * 26), 120)
				p.Material = Enum.Material.Grass
				p.CFrame = CFrame.new(x, altura(x, z) + 0.08, z) * CFrame.Angles(0, hsh(i, j, 4) * 6.28, (u - 0.3) * 0.3)
			end
		elseif s == "barbecho" and u < 0.6 then
			p = coger()
			if p then
				local t = 0.7 + u * 1.1
				p.Size = Vector3.new(t, t * 0.55, t * 0.8)
				p.Color = Color3.fromRGB(110 - floor(u * 20), 80 - floor(u * 14), 58)
				p.Material = Enum.Material.Ground
				p.CFrame = CFrame.new(x, altura(x, z) + t * 0.1, z) * CFrame.Angles(u * 0.6, hsh(i, j, 4) * 6.28, u * 0.4)
			end
		elseif s == "camino" and u < 0.25 then
			p = coger()
			if p then
				local t = 0.4 + u * 1.2
				p.Size = Vector3.new(t, t * 0.5, t * 0.7)
				p.Color = Color3.fromRGB(150, 140, 124)
				p.Material = Enum.Material.Slate
				p.CFrame = CFrame.new(x, altura(x, z) + 0.05, z) * CFrame.Angles(0, u * 20, 0)
			end
		end
		return p
	end

	local vivo = true
	local ci, cj = math.huge, math.huge
	local function actualizar()
		local cam = workspace.CurrentCamera
		if not cam then
			return
		end
		local f = cam.Focus.Position
		local ni, nj = floor(f.X / CELDA), floor(f.Z / CELDA)
		if ni == ci and nj == cj then
			return
		end
		ci, cj = ni, nj
		local rc = floor(RADIO / CELDA)
		for k, p in activos do
			local i = floor(k / 100000) - 50000
			local j = k % 100000 - 50000
			if (i - ni) ^ 2 + (j - nj) ^ 2 > (rc + 1) ^ 2 then
				activos[k] = nil
				if p ~= true then
					(p :: Part).CFrame = LEJOS
					table.insert(libres, p :: Part)
				end
			end
		end
		for i = ni - rc, ni + rc do
			for j = nj - rc, nj + rc do
				if (i - ni) ^ 2 + (j - nj) ^ 2 <= rc * rc then
					local k = (i + 50000) * 100000 + (j + 50000)
					if activos[k] == nil then
						activos[k] = (poner(i, j) or true) :: any
					end
				end
			end
		end
	end
	task.spawn(function()
		while vivo do
			local ok, err = pcall(actualizar)
			if not ok then
				warn("[Campo] decoración:", err)
				task.wait(2)
			end
			task.wait(0.25)
		end
	end)
	return {
		parar = function()
			vivo = false
			carpeta:Destroy()
		end,
	}
end

return Decoracion
