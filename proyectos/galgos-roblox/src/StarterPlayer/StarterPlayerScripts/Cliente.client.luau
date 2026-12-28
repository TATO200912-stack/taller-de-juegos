-- Galgos en la llanura (Roblox) · cliente: menú, HUD, cámaras, controles (PC, móvil y mando) y animales
-- No decide nada: manda acciones al servidor y pinta lo que el servidor cuenta.
-- Los animales se crean y se animan aquí (en cada pantalla); el servidor solo manda posición y rumbo.

local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local UserInputService = game:GetService("UserInputService")
local ContextActionService = game:GetService("ContextActionService")
local TweenService = game:GetService("TweenService")

local yo = Players.LocalPlayer
local MIO = tostring(yo.UserId)
local Reglas = ReplicatedStorage:WaitForChild("Reglas")
local Config = require(Reglas:WaitForChild("Config"))
local Respaldo = require(Reglas:WaitForChild("Respaldo"))
local Remotos = ReplicatedStorage:WaitForChild("Remotos")
local rAccion = Remotos:WaitForChild("Accion") :: RemoteEvent
local rEvento = Remotos:WaitForChild("Evento") :: RemoteEvent
local rEstado = Remotos:WaitForChild("Estado")

local ESC = Config.ESC
local sin, cos, atan2, min, PI = math.sin, math.cos, math.atan2, math.min, math.pi
local camara = workspace.CurrentCamera

-- ================= ANIMALES: los del agente Animales o, si faltan, los de piezas =================
local Animales: any = nil
task.spawn(function()
	local m = ReplicatedStorage:WaitForChild("Animales", 8)
	if m and m:IsA("ModuleScript") then
		local ok, res = pcall(require, m)
		if ok and type(res) == "table" and type(res.crear) == "function" then
			Animales = res
		else
			warn("[Galgos] Animales falló, uso animales de piezas:", res)
		end
	end
end)

local carpetaAnimales = Instance.new("Folder")
carpetaAnimales.Name = "AnimalesLocales"
carpetaAnimales.Parent = workspace

local function crearAnimal(tipo: string, op: any): any
	if Animales then
		local ok, a = pcall(Animales.crear, tipo, op)
		if ok and a and a.modelo then
			return a
		end
		warn("[Galgos] Animales.crear falló:", a)
	end
	return Respaldo.crearAnimal(tipo, op)
end

-- ================= INTERFAZ =================
local function mk(clase: string, props: any, padre: Instance?): any
	local o = Instance.new(clase)
	for k, v in pairs(props) do
		(o :: any)[k] = v
	end
	if padre then
		o.Parent = padre
	end
	return o
end
local function redondo(o: Instance, r: number?)
	mk("UICorner", { CornerRadius = UDim.new(0, r or 10) }, o)
end

local CREMA = Color3.fromRGB(246, 238, 220)
local OSCURO = Color3.fromRGB(30, 26, 20)
local OCRE = Color3.fromRGB(214, 160, 60)

local gui = mk("ScreenGui", { Name = "GalgosHUD", ResetOnSpawn = false, IgnoreGuiInset = false, ZIndexBehavior = Enum.ZIndexBehavior.Sibling }, yo:WaitForChild("PlayerGui"))

local function texto(props: any, padre: Instance): TextLabel
	local t = mk("TextLabel", {
		BackgroundTransparency = 1, TextColor3 = CREMA, Font = Enum.Font.GothamMedium, TextSize = 16,
		TextXAlignment = Enum.TextXAlignment.Left, TextWrapped = true, RichText = true,
	}, padre)
	for k, v in pairs(props) do
		(t :: any)[k] = v
	end
	return t
end
local function boton(txt: string, props: any, padre: Instance, fn: () -> ()): TextButton
	local b = mk("TextButton", {
		Text = txt, BackgroundColor3 = OCRE, TextColor3 = OSCURO, Font = Enum.Font.GothamBold, TextSize = 18,
		AutoButtonColor = true, Size = UDim2.fromOffset(200, 44),
	}, padre)
	for k, v in pairs(props) do
		(b :: any)[k] = v
	end
	redondo(b, 8)
	b.Activated:Connect(fn)
	return b
end
local function panel(props: any): Frame
	local f = mk("Frame", { BackgroundColor3 = OSCURO, BackgroundTransparency = 0.25, BorderSizePixel = 0 }, gui)
	for k, v in pairs(props) do
		(f :: any)[k] = v
	end
	redondo(f, 12)
	mk("UIPadding", { PaddingLeft = UDim.new(0, 12), PaddingRight = UDim.new(0, 12), PaddingTop = UDim.new(0, 8), PaddingBottom = UDim.new(0, 8) }, f)
	return f
end

-- --- menú inicial ---
local menu = panel({ Size = UDim2.fromOffset(460, 400), Position = UDim2.fromScale(0.5, 0.5), AnchorPoint = Vector2.new(0.5, 0.5), BackgroundTransparency = 0.12 })
mk("UISizeConstraint", { MaxSize = Vector2.new(460, 400) }, menu)
texto({ Text = "Galgos en la llanura", Font = Enum.Font.GothamBlack, TextSize = 32, Size = UDim2.new(1, 0, 0, 42), TextXAlignment = Enum.TextXAlignment.Center, TextColor3 = OCRE }, menu)
texto({ Text = "Caza de liebre a la carrera en la meseta", Size = UDim2.new(1, 0, 0, 22), Position = UDim2.fromOffset(0, 42), TextXAlignment = Enum.TextXAlignment.Center, TextSize = 15 }, menu)
texto({
	Text = "• Andad en línea por el rastrojo: la liebre está encamada y salta al acercarte.\n"
		.. "• Solo suelta la collera a la que le toca. Dale ventaja: suelta a <b>36-48 m</b>.\n"
		.. "• Los galgos corren solos: uno aprieta, el otro corta. Tú los animas o los llamas.\n"
		.. "• Dales agua y descanso entre carreras. " .. Config.LIEBRES .. " liebres por jornada.",
	Size = UDim2.new(1, 0, 0, 150), Position = UDim2.fromOffset(0, 74), TextSize = 15, TextYAlignment = Enum.TextYAlignment.Top,
}, menu)
local quiereRival = true
local bRival: TextButton
bRival = boton("Rival de la máquina (si juegas solo): Sí", { Size = UDim2.new(1, 0, 0, 38), Position = UDim2.fromOffset(0, 236), BackgroundColor3 = Color3.fromRGB(90, 78, 60), TextColor3 = CREMA, TextSize = 15 }, menu, function()
	quiereRival = not quiereRival
	bRival.Text = "Rival de la máquina (si juegas solo): " .. (if quiereRival then "Sí" else "No")
end)
local bJugar = boton("Jugar", { Size = UDim2.new(1, 0, 0, 52), Position = UDim2.fromOffset(0, 286), TextSize = 24 }, menu, function()
	rAccion:FireServer("jugar", { rival = quiereRival })
end)
local menuNota = texto({ Text = "", Size = UDim2.new(1, 0, 0, 36), Position = UDim2.fromOffset(0, 344), TextXAlignment = Enum.TextXAlignment.Center, TextSize = 14 }, menu)

-- --- información de la jornada (arriba a la izquierda) ---
local info = panel({ Size = UDim2.fromOffset(300, 92), Position = UDim2.fromOffset(12, 12), Visible = false })
local infoT = texto({ Size = UDim2.fromScale(1, 1), TextSize = 16, TextYAlignment = Enum.TextYAlignment.Top }, info)

-- --- puntos (arriba a la derecha) ---
local pts = panel({ Size = UDim2.fromOffset(230, 40), Position = UDim2.new(1, -12, 0, 12), AnchorPoint = Vector2.new(1, 0), Visible = false })
local ptsT = texto({ Size = UDim2.fromScale(1, 1), TextSize = 15, TextYAlignment = Enum.TextYAlignment.Top }, pts)

-- --- mi collera (abajo a la izquierda) ---
local colP = panel({ Size = UDim2.fromOffset(270, 104), Position = UDim2.new(0, 12, 1, -12), AnchorPoint = Vector2.new(0, 1), Visible = false })
local colT = texto({ Size = UDim2.new(1, 0, 0, 22), TextSize = 15 }, colP)
local barras = {}
for k = 1, 2 do
	local y = 24 + (k - 1) * 36
	local nom = texto({ Size = UDim2.new(1, 0, 0, 16), Position = UDim2.fromOffset(0, y), TextSize = 14 }, colP)
	local fondo1 = mk("Frame", { Size = UDim2.new(1, 0, 0, 6), Position = UDim2.fromOffset(0, y + 18), BackgroundColor3 = Color3.fromRGB(70, 64, 54), BorderSizePixel = 0 }, colP)
	local b1 = mk("Frame", { Size = UDim2.fromScale(1, 1), BackgroundColor3 = Color3.fromRGB(120, 190, 90), BorderSizePixel = 0 }, fondo1)
	local fondo2 = mk("Frame", { Size = UDim2.new(1, 0, 0, 5), Position = UDim2.fromOffset(0, y + 26), BackgroundColor3 = Color3.fromRGB(70, 64, 54), BorderSizePixel = 0, Visible = false }, colP)
	local b2 = mk("Frame", { Size = UDim2.fromScale(1, 1), BackgroundColor3 = Color3.fromRGB(230, 120, 60), BorderSizePixel = 0 }, fondo2)
	barras[k] = { nom = nom, forma = b1, fuelleF = fondo2, fuelle = b2 }
end

-- --- panel de la forma: elegir collera, agua y listo ---
local forma = panel({ Size = UDim2.fromOffset(520, 132), Position = UDim2.new(0.5, 0, 1, -12), AnchorPoint = Vector2.new(0.5, 1), Visible = false })
local formaT = texto({ Size = UDim2.new(1, 0, 0, 22), TextSize = 15, TextXAlignment = Enum.TextXAlignment.Center }, forma)
local bColl = {}
for i, q in ipairs(Config.COLLERAS) do
	bColl[i] = boton(q.n, { Size = UDim2.new(1 / 3, -6, 0, 40), Position = UDim2.new((i - 1) / 3, 3, 0, 26), TextSize = 15 }, forma, function()
		rAccion:FireServer("sel", i)
	end)
end
local bAgua = boton("Agua", { Size = UDim2.new(0.5, -6, 0, 44), Position = UDim2.new(0, 3, 0, 74), BackgroundColor3 = Color3.fromRGB(90, 150, 200) }, forma, function()
	rAccion:FireServer("agua")
end)
local bListo = boton("¡Listo!", { Size = UDim2.new(0.5, -6, 0, 44), Position = UDim2.new(0.5, 3, 0, 74) }, forma, function()
	rAccion:FireServer("listo")
end)

-- --- letrero grande, avisos y ayuda ---
local letrero = texto({ Size = UDim2.new(1, 0, 0, 60), Position = UDim2.fromScale(0, 0.2), TextXAlignment = Enum.TextXAlignment.Center, Font = Enum.Font.GothamBlack, TextSize = 40, TextStrokeTransparency = 0.3, Visible = false }, gui)
local subLetrero = texto({ Size = UDim2.new(1, 0, 0, 30), Position = UDim2.new(0, 0, 0.2, 60), TextXAlignment = Enum.TextXAlignment.Center, TextSize = 22, TextStrokeTransparency = 0.4, Visible = false }, gui)
local feed = mk("Frame", { Size = UDim2.fromOffset(380, 200), Position = UDim2.new(1, -12, 1, -150), AnchorPoint = Vector2.new(1, 1), BackgroundTransparency = 1 }, gui)
mk("UIListLayout", { VerticalAlignment = Enum.VerticalAlignment.Bottom, HorizontalAlignment = Enum.HorizontalAlignment.Right, Padding = UDim.new(0, 4), SortOrder = Enum.SortOrder.LayoutOrder }, feed)
local ayuda = texto({ Size = UDim2.new(1, -40, 0, 22), Position = UDim2.new(0, 20, 1, -4), AnchorPoint = Vector2.new(0, 1), TextXAlignment = Enum.TextXAlignment.Center, TextSize = 14, TextStrokeTransparency = 0.5 }, gui)
local distT = texto({ Size = UDim2.new(1, 0, 0, 34), Position = UDim2.fromScale(0, 0.62), TextXAlignment = Enum.TextXAlignment.Center, Font = Enum.Font.GothamBold, TextSize = 26, TextStrokeTransparency = 0.3, Visible = false }, gui)

-- --- resultado de la carrera y tabla final ---
local res = panel({ Size = UDim2.fromOffset(420, 300), Position = UDim2.fromScale(0.5, 0.45), AnchorPoint = Vector2.new(0.5, 0.5), Visible = false, BackgroundTransparency = 0.1 })
local resT = texto({ Size = UDim2.fromScale(1, 1), TextSize = 16, TextYAlignment = Enum.TextYAlignment.Top }, res)
local fin = panel({ Size = UDim2.fromOffset(460, 360), Position = UDim2.fromScale(0.5, 0.5), AnchorPoint = Vector2.new(0.5, 0.5), Visible = false, BackgroundTransparency = 0.08 })
local finT = texto({ Size = UDim2.fromScale(1, 1), TextSize = 17, TextYAlignment = Enum.TextYAlignment.Top }, fin)

local tLetrero, tRes, nFeed = 0, 0, 0
local function decir(t: string)
	nFeed += 1
	local e = texto({ Text = t, Size = UDim2.new(1, 0, 0, 0), AutomaticSize = Enum.AutomaticSize.Y, TextXAlignment = Enum.TextXAlignment.Right, TextSize = 15, TextStrokeTransparency = 0.4, LayoutOrder = nFeed }, feed)
	task.delay(7, function()
		e:Destroy()
	end)
	local hijos = {}
	for _, h in ipairs(feed:GetChildren()) do
		if h:IsA("TextLabel") then
			table.insert(hijos, h)
		end
	end
	if #hijos > 7 then
		table.sort(hijos, function(a, b)
			return a.LayoutOrder < b.LayoutOrder
		end)
		hijos[1]:Destroy()
	end
end
local function cartel(t: string, s: string?, seg: number?)
	letrero.Text = t
	subLetrero.Text = s or ""
	letrero.Visible = true
	subLetrero.Visible = s ~= nil
	tLetrero = seg or 2.6
end

local function hex(c: Color3): string
	return string.format("#%02X%02X%02X", math.floor(c.R * 255), math.floor(c.G * 255), math.floor(c.B * 255))
end

-- ================= ESTADO QUE LLEGA DEL SERVIDOR =================
local T: any = { fase = "espera", js = {}, n = 0, N = Config.LIEBRES, turno = "", duen = "", tl = 0 }
local tTabla = os.clock()
local fotoA: any, fotoB: any = nil, nil
local tFotoB, dtFoto = 0, 1 / Config.FOTO_HZ
local modoCam = "normal"
local prism = false
local bebiendo: { [string]: number } = {}
local entrada = "teclado"

local function jugador(id: string): any
	for _, j in ipairs(T.js) do
		if j.id == id then
			return j
		end
	end
	return nil
end
local function nombre(id: string): string
	local j = jugador(id)
	return if j then j.nom else "?"
end

local function textosAyuda(): string
	if entrada == "tactil" then
		return "Botones: Soltar · Cámara · Prismáticos · Animar · Llamar"
	elseif entrada == "mando" then
		return "X soltar · Y cámara · L2 prismáticos · R1 animar/cantar · L1 llamar · ↑ listo · ↓ agua · → collera"
	end
	return "F soltar · C cámara · Z prismáticos · E animar/cantar · R llamar · Intro listo · Q agua · G collera"
end

local function pintaHUD()
	local f = T.fase
	local mio = jugador(MIO)
	local jugando = mio ~= nil
	menu.Visible = (f == "espera" or not jugando) and not fin.Visible
	if f == "espera" then
		bJugar.Text = if jugando then "Esperando a los demás…" else "Jugar"
		menuNota.Text = if jugando then "Empieza enseguida. Los que den a Jugar salen al campo." else "Hasta 6 galgueros en este servidor."
	else
		bJugar.Text = "Unirse a la cuadrilla"
		menuNota.Text = "Hay una jornada en marcha: entras y corres cuando te toque."
	end
	info.Visible = f ~= "espera" and jugando
	pts.Visible = f ~= "espera"
	colP.Visible = jugando and f ~= "espera"
	forma.Visible = jugando and f == "forma"
	ayuda.Text = if jugando and f ~= "espera" then textosAyuda() else ""
	-- información
	local fases = {
		forma = "Formando la línea", mano = "A la mano: buscad la liebre", salta = "¡Liebre en el aire!",
		carrera = "Carrera", final = "Final de la carrera", vuelta = "Vuelven los galgos", fin = "Fin de la jornada",
	}
	local tt = ""
	if T.turno ~= "" then
		local jt = jugador(T.turno)
		if T.turno == MIO then
			tt = "<b><font color=\"#F2C14E\">Te toca soltar a ti</font></b>"
		elseif jt then
			tt = "Suelta: <font color=\"" .. hex(Config.COLORES[jt.c]) .. "\">" .. jt.nom .. "</font>"
		end
	end
	local reloj = if f == "forma" then "  ·  " .. math.max(0, math.ceil(T.tl - (os.clock() - tTabla))) .. " s" else ""
	infoT.Text = "<b>Liebre " .. T.n .. " de " .. T.N .. "</b>" .. reloj .. "\n" .. (fases[f] or "") .. "\n" .. tt
	-- puntos
	local l = {}
	local js = table.clone(T.js)
	table.sort(js, function(a, b)
		return a.pts > b.pts
	end)
	for _, j in ipairs(js) do
		table.insert(l, "<font color=\"" .. hex(Config.COLORES[j.c]) .. "\">●</font> " .. j.nom .. "  <b>" .. j.pts .. "</b>"
			.. (if j.cob > 0 then "  (" .. j.cob .. " cobradas)" else ""))
	end
	ptsT.Text = table.concat(l, "\n")
	pts.Size = UDim2.fromOffset(250, 18 + 20 * #js)
	-- mi collera
	if mio then
		local q = Config.COLLERAS[mio.sel]
		colT.Text = "<b>" .. q.n .. "</b>  ·  agua: " .. mio.agua .. "  ·  collar " .. Config.NOMBRES_COLOR[mio.c]
		for k = 1, 2 do
			barras[k].nom.Text = mio.galgos[k] .. "  <font size=\"12\">forma " .. mio.fo[k] .. "</font>"
			barras[k].forma.Size = UDim2.fromScale(mio.fo[k] / 100, 1)
			barras[k].forma.BackgroundColor3 = if mio.fo[k] < 30 then Color3.fromRGB(220, 80, 60) elseif mio.fo[k] < 60 then Color3.fromRGB(230, 190, 70) else Color3.fromRGB(120, 190, 90)
		end
		for i, b in ipairs(bColl) do
			b.BackgroundColor3 = if i == mio.sel then OCRE else Color3.fromRGB(90, 78, 60)
			b.TextColor3 = if i == mio.sel then OSCURO else CREMA
		end
		bAgua.Text = "Agua (" .. mio.agua .. ")"
		bListo.Text = if mio.listo then "Listo ✓" else "¡Listo!"
		formaT.Text = (if T.turno == MIO then "Te toca soltar. " else "") .. "Elige collera, dales agua y pulsa Listo"
	end
end

-- ================= EVENTOS =================
local pistaPart: BasePart? = nil
local function sueloEn(x: number, z: number): number
	local rp = RaycastParams.new()
	rp.FilterType = Enum.RaycastFilterType.Include
	rp.FilterDescendantsInstances = { workspace.Terrain }
	local r = workspace:Raycast(Vector3.new(x, 400, z), Vector3.new(0, -900, 0), rp)
	return if r then r.Position.Y else 0
end

rEvento.OnClientEvent:Connect(function(k: string, d: any)
	if k == "tabla" then
		T = d
		tTabla = os.clock()
	elseif k == "msg" then
		decir(d)
	elseif k == "forma" then
		modoCam = "normal"
		res.Visible = false
		cartel("Liebre " .. d.n .. " de " .. d.N, if d.turno == MIO then "Te toca soltar a ti" else "Suelta " .. d.quien, 3.2)
	elseif k == "mano" then
		cartel("¡A la mano!", "Andad en línea: la liebre salta cuando te acercas", 3)
	elseif k == "salta" then
		if d.turno == MIO then
			cartel("¡LIEBRE!", "¡Suéltalos! (" .. (if entrada == "tactil" then "botón Soltar" elseif entrada == "mando" then "X" else "F") .. ") · mejor a 36-48 m", 3)
		else
			cartel("¡LIEBRE!", "La levanta " .. d.por .. " · suelta " .. d.quien, 3)
		end
	elseif k == "suelta" then
		cartel("¡Sueltan!", d.nom .. " suelta con " .. d.ven .. " m de ventaja", 2.4)
		modoCam = "galgos"
	elseif k == "c" then
		if d.k == "alcanza" then
			decir("¡" .. tostring(d.n) .. " la alcanza!")
		elseif d.k == "lance" and not d.ok then
			decir("Lance de " .. tostring(d.n) .. "… ¡se le escapa!")
		elseif d.k == "lance" and d.ok then
			cartel("¡Cobrada!", tostring(d.n) .. " la coge y la trae", 3)
		elseif d.k == "caida" then
			decir(tostring(d.n) .. " rueda por el rastrojo y se levanta")
		elseif d.k == "quiebro" then
			if math.random() < 0.35 then
				decir("¡Quiebro!")
			end
		elseif d.k == "choque" then
			decir("Los galgos se estorban en el quiebro")
		end
	elseif k == "res" then
		local l = { "<font size=\"22\"><b>" .. d.ti .. "</b></font>", d.nom ~= "" and ("Carrera de " .. d.nom) or "", "" }
		for _, x in ipairs(d.det) do
			table.insert(l, x[1] .. "  <b>" .. (if x[2] > 0 then "+" else "") .. x[2] .. "</b>")
		end
		table.insert(l, "")
		table.insert(l, "<font size=\"20\"><b>Total: " .. d.tot .. " puntos</b></font>")
		resT.Text = table.concat(l, "\n")
		res.Visible = true
		tRes = 7
	elseif k == "pista" then
		if pistaPart then
			pistaPart:Destroy()
		end
		local p = mk("Part", { Anchored = true, CanCollide = false, CanQuery = false, Transparency = 1, Size = Vector3.new(1, 1, 1), Position = Vector3.new(d.x, sueloEn(d.x, d.z) + 8, d.z) }, workspace)
		local bb = mk("BillboardGui", { Size = UDim2.fromOffset(170, 40), AlwaysOnTop = true, MaxDistance = 2000 }, p)
		texto({ Size = UDim2.fromScale(1, 1), Text = "▼ Por aquí anda", TextXAlignment = Enum.TextXAlignment.Center, Font = Enum.Font.GothamBold, TextSize = 18, TextStrokeTransparency = 0.2 }, bb)
		pistaPart = p
		decir("El pastor señala por dónde anda una liebre")
		task.delay(14, function()
			if p.Parent then
				p:Destroy()
			end
		end)
	elseif k == "fin" then
		local l = { "<font size=\"26\"><b>Fin de la jornada</b></font>", "" }
		for i, j in ipairs(d) do
			table.insert(l, i .. ". <font color=\"" .. hex(Config.COLORES[j.c]) .. "\">●</font> <b>" .. j.nom .. "</b>  " .. j.pts .. " puntos · " .. j.cob .. " cobradas · mejor carrera " .. j.mej)
		end
		table.insert(l, "")
		table.insert(l, "La próxima jornada empieza en unos segundos.")
		finT.Text = table.concat(l, "\n")
		fin.Visible = true
		res.Visible = false
		modoCam = "normal"
		task.delay(28, function()
			fin.Visible = false
		end)
	elseif k == "espera" then
		fin.Visible = false
		res.Visible = false
	elseif k == "bebe" then
		bebiendo[d.id] = os.clock() + 3
	elseif k == "voz" then
		if d.id ~= MIO and d.k == "llama" then
			decir(nombre(d.id) .. " llama a sus galgos")
		end
	end
end)

rEstado.OnClientEvent:Connect(function(s: any)
	fotoA = fotoB
	fotoB = s
	local ahora = os.clock()
	if tFotoB > 0 then
		dtFoto = math.clamp(ahora - tFotoB, 0.03, 0.3)
	end
	tFotoB = ahora
end)

-- ================= ANIMALES EN PANTALLA =================
type Ent = { a: any, visto: number, x: number, z: number, h: number }
local ENT: { [string]: Ent } = {}
local cuadro = 0

local function ent(clave: string, tipo: string, op: any): Ent
	local e = ENT[clave]
	if not e then
		local a = crearAnimal(tipo, op)
		a.modelo.Parent = carpetaAnimales
		e = { a = a, visto = cuadro, x = 0, z = 0, h = 0 }
		ENT[clave] = e
	end
	e.visto = cuadro
	return e
end

local function colocar(e: Ent, x: number, z: number, h: number, vel: number, giro: number, acc: string, fat: number, dt: number)
	e.x, e.z, e.h = x, z, h
	local y = sueloEn(x, z)
	local pos = Vector3.new(x, y, z)
	local ok, err = pcall(function()
		e.a:colocar(CFrame.lookAt(pos, pos + Vector3.new(sin(h), 0, cos(h))))
		e.a:animar({ vel = vel, giro = giro, accion = acc, pendiente = 0, fatiga = fat }, dt)
	end)
	if not ok then
		warn("[Galgos] animar:", err)
	end
end

local function lerpA(a: number, b: number, k: number): number
	local d = (b - a + PI) % (2 * PI) - PI
	return a + d * k
end

local function interp(a: any, b: any, k: number): (number, number, number)
	if not a then
		return b[1], b[2], b[3]
	end
	return a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, lerpA(a[3], b[3], k)
end

local function raizDe(id: string): BasePart?
	if id == "ia" then
		local m = workspace:FindFirstChild("Rival")
		return m and (m :: Model).PrimaryPart or nil
	end
	local pl = Players:GetPlayerByUserId(tonumber(id) or 0)
	local ch = pl and pl.Character
	local r = ch and ch:FindFirstChild("HumanoidRootPart")
	return if r and r:IsA("BasePart") then r else nil
end

local lado: { [string]: { x: number, z: number, h: number } } = {}

local function pintaAnimales(dt: number)
	cuadro += 1
	local s = fotoB
	local k = math.clamp((os.clock() - tFotoB) / dtFoto, 0, 1)
	local enCarrera = s and s.D ~= nil
	local carrerero = if enCarrera then s.du else ""
	-- galgos de la carrera
	local galgosVistos: { [number]: Ent } = {}
	if s and s.D then
		local j = jugador(s.du)
		for i, d in ipairs(s.D) do
			local a = fotoA and fotoA.D and fotoA.D[i] or nil
			local x, z, h = interp(a, d, k)
			local kk = d[8]
			local e = ent("d" .. s.du .. "_" .. (j and j.sel or 1) .. "_" .. kk, "galgo", {
				color = Config.COLORES[j and j.c or 1], pelaje = j and j.pelajes[kk] or "canela",
				semilla = (j and j.c or 1) * 10 + kk, nombre = j and j.galgos[kk] or "",
			})
			colocar(e, x, z, h, d[4], d[5], Config.ACC[d[6]] or "galopar", 100 - d[7], dt)
			galgosVistos[i] = e
			if j and j.id == MIO then
				barras[kk].fuelleF.Visible = true
				barras[kk].fuelle.Size = UDim2.fromScale(d[7] / 100, 1)
			end
		end
	else
		barras[1].fuelleF.Visible = false
		barras[2].fuelleF.Visible = false
	end
	-- la liebre (corriendo o en la boca del galgo)
	if s and s.L then
		local x, z, h = interp(fotoA and fotoA.L, s.L, k)
		local acc = Config.ACC[s.L[6]] or "galopar"
		local e = ent("L", "liebre", { semilla = T.n or 1 })
		local lv = s.L[7]
		local g = lv > 0 and galgosVistos[lv] or nil
		if acc == "llevada" and g and g.a.punto then
			local ok, p = pcall(g.a.punto, g.a, "boca")
			if ok and typeof(p) == "Vector3" then
				x, z = p.X, p.Z
				h = g.h + PI / 2
			end
		end
		colocar(e, x, z, h, s.L[4], s.L[5], acc, 0, dt)
	end
	-- liebres encamadas (casi no se ven en el rastrojo)
	if s and s.Q then
		for i, q in ipairs(s.Q) do
			local e = ent("q" .. i .. "_" .. (T.n or 0), "liebre", { semilla = i })
			colocar(e, q[1], q[2], q[3], 0, 0, "encamada", 0, dt)
		end
	end
	-- collera atraillada al lado de cada galguero
	if T.fase ~= "espera" then
		for _, j in ipairs(T.js) do
			if not (enCarrera and j.id == carrerero) then
				local r = raizDe(j.id)
				if r then
					local cf = r.CFrame
					local lv = cf.LookVector
					local yaw = atan2(lv.X, lv.Z)
					local vel = r.AssemblyLinearVelocity
					local vh = Vector3.new(vel.X, 0, vel.Z).Magnitude
					for kk = 1, 2 do
						local clave = "s" .. j.id .. "_" .. j.sel .. "_" .. kk
						local s2 = if kk == 1 then 1 else -1
						local tx = cf.Position.X + (cos(yaw) * 0.75 * s2 + sin(yaw) * 0.5) * ESC
						local tz = cf.Position.Z + (-sin(yaw) * 0.75 * s2 + cos(yaw) * 0.5) * ESC
						local L0 = lado[clave]
						if not L0 or (Vector2.new(L0.x - tx, L0.z - tz)).Magnitude > 40 then
							L0 = { x = tx, z = tz, h = yaw }
							lado[clave] = L0
						end
						local a = 1 - math.exp(-6 * dt)
						L0.x += (tx - L0.x) * a
						L0.z += (tz - L0.z) * a
						L0.h = lerpA(L0.h, yaw, a)
						local e = ent(clave, "galgo", {
							color = Config.COLORES[j.c], pelaje = j.pelajes[kk], semilla = j.c * 10 + kk, nombre = j.galgos[kk],
						})
						local acc = if (bebiendo[j.id] or 0) > os.clock() then "beber" elseif vh > 18 then "trotar" elseif vh > 1 then "andar" elseif j.fo[kk] < 50 then "jadear" else "idle"
						colocar(e, L0.x, L0.z, L0.h, vh, 0, acc, 100 - j.fo[kk], dt)
					end
				end
			end
		end
	end
	-- fuera lo que ya no está
	for clave, e in pairs(ENT) do
		if e.visto ~= cuadro then
			pcall(function()
				e.a:destruir()
			end)
			ENT[clave] = nil
		end
	end
end

-- ================= CÁMARAS =================
local camOff: Vector3? = nil
local function camaraGalgos(dt: number): boolean
	local s = fotoB
	if not s or not s.L then
		return false
	end
	local L = ENT["L"]
	if not L then
		return false
	end
	local objetivo = Vector3.new(L.x, 0, L.z)
	local n = 1
	local cerca: Vector3? = nil
	for clave, e in pairs(ENT) do
		if string.sub(clave, 1, 1) == "d" then
			local p = Vector3.new(e.x, 0, e.z)
			if not cerca or (p - objetivo).Magnitude < ((cerca :: Vector3) - objetivo).Magnitude then
				cerca = p
			end
		end
	end
	if cerca then
		-- encuadra liebre y galgo más cercano; si están lejos, solo a los perros
		if (cerca - objetivo).Magnitude < 30 * ESC then
			objetivo = (objetivo + cerca) / 2
		else
			objetivo = cerca
		end
		n = 2
	end
	local h = L.h
	local dir = Vector3.new(sin(h), 0, cos(h))
	local der = Vector3.new(cos(h), 0, -sin(h))
	local dist = (if n == 2 then 13 else 9) * ESC
	local quiere = -dir * dist * 0.55 + der * dist * 0.8 + Vector3.new(0, 3.2 * ESC, 0)
	-- se suaviza la posición RELATIVA al objetivo (si no, a 17 m/s se queda atrás)
	camOff = if camOff then (camOff :: Vector3):Lerp(quiere, 1 - math.exp(-2.2 * dt)) else quiere
	local y0 = sueloEn(objetivo.X, objetivo.Z)
	local ob = Vector3.new(objetivo.X, y0 + 0.6 * ESC, objetivo.Z)
	local pos = ob + (camOff :: Vector3)
	local ys = sueloEn(pos.X, pos.Z) + 1.5 * ESC
	if pos.Y < ys then
		pos = Vector3.new(pos.X, ys, pos.Z)
	end
	camara.CameraType = Enum.CameraType.Scriptable
	camara.CFrame = CFrame.lookAt(pos, ob)
	return true
end

local fovBase = 70
local function pasoCamara(dt: number)
	local usada = false
	if modoCam == "galgos" then
		usada = camaraGalgos(dt)
	end
	if not usada then
		camOff = nil
		if camara.CameraType == Enum.CameraType.Scriptable then
			camara.CameraType = Enum.CameraType.Custom
			local ch = yo.Character
			local hum = ch and ch:FindFirstChildOfClass("Humanoid")
			if hum then
				camara.CameraSubject = hum
			end
		end
	end
	local fov = if prism then 14 else fovBase
	camara.FieldOfView += (fov - camara.FieldOfView) * min(1, dt * 8)
	UserInputService.MouseDeltaSensitivity = if prism then 0.22 else 1
end

-- ================= CONTROLES: teclado, mando y botones táctiles =================
local function yawCamara(): number
	local lv = camara.CFrame.LookVector
	return atan2(lv.X, lv.Z)
end

local function hecho(fn: () -> ())
	return function(_: string, estado: Enum.UserInputState, _o: InputObject)
		if estado == Enum.UserInputState.Begin then
			fn()
		end
		return Enum.ContextActionResult.Sink
	end
end

local function accion(nombreA: string, titulo: string, fn: () -> (), tactil: boolean, pos: UDim2?, ...: any)
	ContextActionService:BindAction(nombreA, hecho(fn), tactil, ...)
	if tactil then
		ContextActionService:SetTitle(nombreA, titulo)
		if pos then
			ContextActionService:SetPosition(nombreA, pos)
		end
	end
end

accion("Soltar", "Soltar", function()
	rAccion:FireServer("suelta", yawCamara())
end, true, UDim2.new(1, -170, 1, -150), Enum.KeyCode.F, Enum.KeyCode.ButtonX)
accion("Camara", "Cámara", function()
	modoCam = if modoCam == "galgos" then "normal" else "galgos"
	if modoCam == "galgos" and not (fotoB and fotoB.L) then
		decir("La cámara de los galgos se activa cuando corre la liebre")
	end
end, true, UDim2.new(1, -250, 1, -100), Enum.KeyCode.C, Enum.KeyCode.ButtonY)
accion("Prismaticos", "Prism.", function()
	prism = not prism
end, true, UDim2.new(1, -250, 1, -180), Enum.KeyCode.Z, Enum.KeyCode.ButtonL2)
accion("Animar", "Animar", function()
	rAccion:FireServer("anima", yawCamara())
end, true, UDim2.new(1, -90, 1, -200), Enum.KeyCode.E, Enum.KeyCode.ButtonR1)
accion("Llamar", "Llamar", function()
	rAccion:FireServer("llama")
end, true, UDim2.new(1, -170, 1, -230), Enum.KeyCode.R, Enum.KeyCode.ButtonL1)
accion("Listo", "", function()
	rAccion:FireServer("listo")
end, false, nil, Enum.KeyCode.Return, Enum.KeyCode.DPadUp)
accion("Agua", "", function()
	rAccion:FireServer("agua")
end, false, nil, Enum.KeyCode.Q, Enum.KeyCode.DPadDown)
accion("Collera", "", function()
	local mio = jugador(MIO)
	if mio then
		rAccion:FireServer("sel", (mio.sel % #Config.COLLERAS) + 1)
	end
end, false, nil, Enum.KeyCode.G, Enum.KeyCode.DPadRight)

local function detectaEntrada(t: Enum.UserInputType)
	local nueva = entrada
	if t == Enum.UserInputType.Touch then
		nueva = "tactil"
	elseif t.Name:sub(1, 7) == "Gamepad" then
		nueva = "mando"
	elseif t == Enum.UserInputType.Keyboard or t == Enum.UserInputType.MouseButton1 or t == Enum.UserInputType.MouseMovement then
		nueva = "teclado"
	end
	entrada = nueva
end
UserInputService.LastInputTypeChanged:Connect(detectaEntrada)
if UserInputService.TouchEnabled and not UserInputService.KeyboardEnabled then
	entrada = "tactil"
end

-- ================= BUCLE DE PANTALLA =================
local tHud = 0
RunService.RenderStepped:Connect(function(dt: number)
	local ok, err = pcall(pintaAnimales, dt)
	if not ok then
		warn("[Galgos] animales:", err)
	end
	pasoCamara(dt)
	tHud += dt
	if tHud > 0.2 then
		tHud = 0
		pintaHUD()
	end
	if tLetrero > 0 then
		tLetrero -= dt
		if tLetrero <= 0 then
			letrero.Visible = false
			subLetrero.Visible = false
		end
	end
	if tRes > 0 then
		tRes -= dt
		if tRes <= 0 then
			res.Visible = false
		end
	end
	-- distancia a la liebre cuando le toca soltar a uno mismo
	if T.fase == "salta" and T.turno == MIO and fotoB and fotoB.L then
		local r = raizDe(MIO)
		if r then
			local d = Vector2.new(fotoB.L[1] - r.Position.X, fotoB.L[2] - r.Position.Z).Magnitude / ESC
			local buena = d >= 36 and d <= 48
			distT.Text = string.format("Ventaja: %d m%s", math.floor(d + 0.5), if buena then "  · ¡AHORA!" elseif d < 30 then "  · espera…" else "")
			distT.TextColor3 = if buena then Color3.fromRGB(140, 230, 110) elseif d < 30 then Color3.fromRGB(240, 120, 90) else CREMA
			distT.Visible = true
		end
	else
		distT.Visible = false
	end
end)

local _ = TweenService

-- mientras el servidor pinta el campo
local cargaT = texto({ Size = UDim2.new(1, 0, 0, 40), Position = UDim2.fromScale(0, 0.08), TextXAlignment = Enum.TextXAlignment.Center, Font = Enum.Font.GothamBold, TextSize = 22, TextStrokeTransparency = 0.3 }, gui)
task.spawn(function()
	while not ReplicatedStorage:GetAttribute("CampoListo") do
		local f = workspace:GetAttribute("CampoProgreso")
		cargaT.Text = "Preparando el campo… " .. (if type(f) == "number" then math.floor(f * 100) .. " %" else "")
		task.wait(0.3)
	end
	cargaT:Destroy()
	-- paja y terrones cerca de la cámara, si el módulo Campo lo trae
	local m = ReplicatedStorage:FindFirstChild("Campo")
	if m and m:IsA("ModuleScript") then
		pcall(function()
			local C = require(m) :: any
			if C.iniciarDecoracion then
				C.iniciarDecoracion()
			end
		end)
	end
end)
pintaHUD()
decir("Bienvenido a Galgos en la llanura")
