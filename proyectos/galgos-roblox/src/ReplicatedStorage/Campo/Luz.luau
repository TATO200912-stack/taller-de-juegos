-- Galgos en la llanura (Roblox) · agente Campo
-- Luz de tarde dorada de otoño en la meseta: sol bajo, calima cálida, nubes altas y posprocesado suave.
-- Se llama en el servidor (Lighting y Terrain se replican a todos). Barato en móvil: sin profundidad de campo.

local Lighting = game:GetService("Lighting")

local Luz = {}

local function uno(clase: string, padre: Instance, nombre: string): any
	local v = padre:FindFirstChildOfClass(clase)
	if not v then
		v = Instance.new(clase)
		v.Parent = padre
	end
	v.Name = nombre
	return v
end

function Luz.aplicar(op: { [string]: any }?)
	local o = op or {}
	pcall(function()
		(Lighting :: any).Technology = Enum.Technology.Future -- no siempre se puede desde un script: construir.py lo deja en el lugar
	end)
	Lighting.ClockTime = o.hora or 16.6
	Lighting.GeographicLatitude = 40
	Lighting.Brightness = 2.6
	Lighting.ExposureCompensation = 0.1
	Lighting.Ambient = Color3.fromRGB(78, 70, 62)
	Lighting.OutdoorAmbient = Color3.fromRGB(132, 118, 104)
	Lighting.ColorShift_Top = Color3.fromRGB(255, 226, 180)
	Lighting.ColorShift_Bottom = Color3.fromRGB(0, 0, 0)
	Lighting.EnvironmentDiffuseScale = 0.6
	Lighting.EnvironmentSpecularScale = 0.25
	Lighting.GlobalShadows = true
	Lighting.ShadowSoftness = 0.3
	Lighting.FogEnd = 100000

	local atm = uno("Atmosphere", Lighting, "Calima")
	atm.Density = 0.34
	atm.Offset = 0.12
	atm.Color = Color3.fromRGB(222, 196, 160)
	atm.Decay = Color3.fromRGB(150, 112, 84)
	atm.Glare = 0.5
	atm.Haze = 1.7

	local sky = uno("Sky", Lighting, "Cielo")
	sky.SunAngularSize = 13
	sky.MoonAngularSize = 8
	sky.StarCount = 0
	sky.CelestialBodiesShown = true

	local cc = uno("ColorCorrectionEffect", Lighting, "Tono")
	cc.Brightness = 0.01
	cc.Contrast = 0.07
	cc.Saturation = 0.06
	cc.TintColor = Color3.fromRGB(255, 244, 228)

	local bloom = uno("BloomEffect", Lighting, "Brillo")
	bloom.Intensity = 0.4
	bloom.Size = 24
	bloom.Threshold = 1.5

	local rays = uno("SunRaysEffect", Lighting, "Rayos")
	rays.Intensity = 0.05
	rays.Spread = 0.55

	local terrain = workspace.Terrain
	local nubes = terrain:FindFirstChildOfClass("Clouds")
	if not nubes then
		local ok, n = pcall(function()
			return Instance.new("Clouds")
		end)
		if ok then
			nubes = n
			n.Parent = terrain
		end
	end
	if nubes then
		nubes.Cover = 0.42
		nubes.Density = 0.55
		nubes.Color = Color3.fromRGB(255, 238, 222)
	end
end

return Luz
