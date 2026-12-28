-- Galgos en la llanura (Roblox) · agente Campo
-- Campo de la meseta en otoño: rastrojo, barbecho, siembra, caminos, lindes con matas, encinas, chopos,
-- perdederos (monte, linde, vivar) y camas de liebre. Todo determinista por semilla. Unidades: studs.
--
--   local Campo = require(ReplicatedStorage.Campo)
--   local datos = Campo.generar(semilla)   -- SOLO servidor: terreno, plantas y luz. Devuelve datos.
--   local datos = Campo.datos(semilla)     -- servidor o cliente: lo mismo sin tocar el mundo
--   local datos = Campo.esperar()          -- cliente: espera a que el servidor acabe y devuelve los datos
--   Campo.alturaReal(x, z)                 -- altura del terreno pintado (rayo), cae a datos.H si no hay
--   Campo.iniciarDecoracion()              -- cliente: paja y terrones sueltos cerca de la cámara (opcional)
--
-- datos.H(x,z), datos.tipoSuelo(x,z) ("rastrojo"|"barbecho"|"siembra"|"camino"|"linde"), datos.obstaculos
-- {x,z,r,alto,tipo}, datos.perdederos {x,z,r,tipo}, datos.camas {x,z}, datos.limite (radio jugable),
-- datos.inicio {x,z}. Ver NOTAS.md.

local HttpService = game:GetService("HttpService")

local Mapa = require(script:WaitForChild("Mapa"))

local Campo = {}
Campo.actual = nil :: any

local cache: { [number]: any } = {}

function Campo.datos(semilla: number, opciones: { [string]: any }?)
	local s = math.floor(math.abs(semilla or 1))
	if cache[s] and not opciones then
		return cache[s]
	end
	local d = Mapa.crear(s, opciones)
	if not opciones then
		cache[s] = d
	end
	Campo.actual = d
	return d
end

local function aviso(texto: string)
	print("[Campo] " .. texto)
end

function Campo.generar(semilla: number, opciones: { [string]: any }?)
	local op = opciones or {}
	local t0 = os.clock()
	local d = Campo.datos(semilla, opciones)
	aviso(string.format("mapa listo en %.2f s: %d parcelas, %d perdederos, %d camas, %d plantas", os.clock() - t0, #d.hojas, #d.perdederos, #d.camas, #d.plantas))
	local okL, errL = pcall(function()
		require(script:WaitForChild("Luz")).aplicar(op.luz)
	end)
	if not okL then
		warn("[Campo] luz:", errL)
	end
	local progreso = op.progreso
	local t1 = os.clock()
	require(script:WaitForChild("Terreno")).construir(d, function(f)
		workspace:SetAttribute("CampoProgreso", f * 0.8)
		if progreso then
			progreso(f * 0.8)
		end
	end)
	aviso(string.format("terreno pintado en %.1f s", os.clock() - t1))
	local t2 = os.clock()
	local okP, errP = pcall(function()
		require(script:WaitForChild("Plantas")).construir(d, function(f)
			workspace:SetAttribute("CampoProgreso", 0.8 + f * 0.2)
			if progreso then
				progreso(0.8 + f * 0.2)
			end
		end)
	end)
	if not okP then
		warn("[Campo] plantas:", errP)
	end
	aviso(string.format("plantas puestas en %.1f s (total %.1f s)", os.clock() - t2, os.clock() - t0))
	-- para los clientes: la semilla y las listas (así todos ven exactamente lo mismo)
	workspace:SetAttribute("CampoSemilla", d.semilla)
	pcall(function()
		workspace:SetAttribute("CampoDatos", HttpService:JSONEncode({
			perdederos = d.perdederos,
			camas = d.camas,
			obstaculos = d.obstaculos,
		}))
	end)
	workspace:SetAttribute("CampoProgreso", 1)
	workspace:SetAttribute("CampoListo", true)
	return d
end

function Campo.esperar(tiempo: number?)
	local limite = os.clock() + (tiempo or 120)
	while not workspace:GetAttribute("CampoListo") and os.clock() < limite do
		task.wait(0.2)
	end
	local s = workspace:GetAttribute("CampoSemilla")
	if not s then
		return nil
	end
	local d = Campo.datos(s)
	local js = workspace:GetAttribute("CampoDatos")
	if type(js) == "string" then
		local ok, t = pcall(function()
			return HttpService:JSONDecode(js)
		end)
		if ok and type(t) == "table" then
			d.perdederos = t.perdederos or d.perdederos
			d.camas = t.camas or d.camas
			d.obstaculos = t.obstaculos or d.obstaculos
		end
	end
	return d
end

local rayo: RaycastParams? = nil
function Campo.alturaReal(x: number, z: number): number
	if not rayo then
		local r = RaycastParams.new()
		r.FilterType = Enum.RaycastFilterType.Include
		r.FilterDescendantsInstances = { workspace.Terrain }
		rayo = r
	end
	local d = Campo.actual
	local h0 = if d then d.H(x, z) else 0
	local res = workspace:Raycast(Vector3.new(x, h0 + 30, z), Vector3.new(0, -80, 0), rayo)
	if res then
		return res.Position.Y
	end
	return h0
end

function Campo.iniciarDecoracion(opciones: { [string]: any }?)
	local d = Campo.actual or Campo.esperar()
	if not d then
		return nil
	end
	return require(script:WaitForChild("Decoracion")).iniciar(d, Campo.alturaReal, opciones)
end

return Campo
