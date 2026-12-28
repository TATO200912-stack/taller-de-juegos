--!native
-- Galgos en la llanura (Roblox) · agente Campo
-- Pinta workspace.Terrain con WriteVoxels por trozos de 64×64 studs, cediendo con task.wait() entre trozos.
-- Materiales (colores de meseta seca en otoño):
--   rastrojo = Grass (paja: con Terrain.Decoration salen briznas secas cerca de la cámara)
--   barbecho = Ground · siembra = LeafyGrass · camino = Sand · linde/monte = Mud · vivar = Rock

local Terreno = {}

local RES = 4 -- tamaño del voxel (fijo en Roblox)
local TROZO = 64 -- studs por lado de cada escritura
local floor, ceil, max, min = math.floor, math.ceil, math.max, math.min

-- códigos de suelo para la rejilla (la parte pura se puede probar fuera de Roblox)
Terreno.CODIGO = { rastrojo = 1, barbecho = 2, siembra = 3, camino = 4, linde = 5, monte = 6, vivar = 7 }

-- Calcula alturas y suelo de las n×n columnas de un trozo que empieza en (x0, z0).
-- El retorcido de las lindes se interpola cada 16 studs (es suave), la altura es la exacta de mapa.H.
function Terreno.columnas(mapa, x0: number, z0: number, n: number)
	local G = 4 -- columnas entre muestras del retorcido
	local m = floor(n / G) + 1
	local WX, WZ = table.create(m * m), table.create(m * m)
	for j = 0, m - 1 do
		for i = 0, m - 1 do
			local a, b = mapa.warp(x0 + (i * G + 0.5) * RES, z0 + (j * G + 0.5) * RES)
			WX[j * m + i + 1] = a
			WZ[j * m + i + 1] = b
		end
	end
	-- altura exacta cada 2 columnas (8 studs) e interpolada entre medias: el relieve es suave
	local mh = floor(n / 2) + 1
	local HG = table.create(mh * mh)
	for j = 0, mh - 1 do
		for i = 0, mh - 1 do
			HG[j * mh + i + 1] = mapa.H(x0 + (i * 2 + 0.5) * RES, z0 + (j * 2 + 0.5) * RES)
		end
	end
	local alturas, suelos = table.create(n * n), table.create(n * n)
	local cod = Terreno.CODIGO
	local tipoW = mapa.tipoW
	for k = 0, n - 1 do
		local jj, v = floor(k / G), (k % G) / G
		local z = z0 + (k + 0.5) * RES
		for i = 0, n - 1 do
			local ii, u = floor(i / G), (i % G) / G
			local q = jj * m + ii + 1
			local a = (WX[q] * (1 - u) + WX[q + 1] * u) * (1 - v) + (WX[q + m] * (1 - u) + WX[q + m + 1] * u) * v
			local b = (WZ[q] * (1 - u) + WZ[q + 1] * u) * (1 - v) + (WZ[q + m] * (1 - u) + WZ[q + m + 1] * u) * v
			local x = x0 + (i + 0.5) * RES
			local hi, hu = floor(i / 2), (i % 2) / 2
			local hj, hv = floor(k / 2), (k % 2) / 2
			local w = hj * mh + hi + 1
			alturas[k * n + i + 1] = (HG[w] * (1 - hu) + HG[w + 1] * hu) * (1 - hv) + (HG[w + mh] * (1 - hu) + HG[w + mh + 1] * hu) * hv
			suelos[k * n + i + 1] = cod[tipoW(a, b, x, z)]
		end
	end
	return alturas, suelos
end

function Terreno.colores(terrain: Terrain)
	terrain:SetMaterialColor(Enum.Material.Grass, Color3.fromRGB(190, 164, 104)) -- rastrojo: paja
	terrain:SetMaterialColor(Enum.Material.Ground, Color3.fromRGB(124, 92, 66)) -- barbecho: tierra alzada
	terrain:SetMaterialColor(Enum.Material.LeafyGrass, Color3.fromRGB(120, 122, 74)) -- siembra recién nacida
	terrain:SetMaterialColor(Enum.Material.Sand, Color3.fromRGB(182, 158, 122)) -- camino de tierra
	terrain:SetMaterialColor(Enum.Material.Mud, Color3.fromRGB(96, 90, 58)) -- linde y suelo de monte
	terrain:SetMaterialColor(Enum.Material.Rock, Color3.fromRGB(146, 138, 124)) -- majano del vivar
end

function Terreno.construir(mapa, progreso: ((number) -> ())?)
	local terrain = workspace.Terrain
	terrain:Clear()
	Terreno.colores(terrain)
	pcall(function()
		(terrain :: any).Decoration = true -- briznas en la hierba (en Studio también se marca en el lugar)
	end)
	pcall(function()
		(terrain :: any).GrassLength = 0.45 -- rastrojo corto
	end)
	terrain.WaterWaveSize = 0
	local MAT = {
		Enum.Material.Grass,
		Enum.Material.Ground,
		Enum.Material.LeafyGrass,
		Enum.Material.Sand,
		Enum.Material.Mud,
		Enum.Material.Mud,
		Enum.Material.Rock,
	}
	local SUB = Enum.Material.Ground
	local AIRE = Enum.Material.Air
	local E = ceil(mapa.extension / TROZO) * TROZO
	local n = TROZO / RES
	local total = (2 * E / TROZO) ^ 2
	local hecho = 0
	local ultimo = os.clock()
	for z0 = -E, E - TROZO, TROZO do
		for x0 = -E, E - TROZO, TROZO do
			local alturas, suelos = Terreno.columnas(mapa, x0, z0, n)
			local hmin, hmax = 1e9, -1e9
			for _, h in alturas do
				hmin = min(hmin, h)
				hmax = max(hmax, h)
			end
			local y0 = floor((hmin - 10) / RES) * RES
			local y1 = ceil((hmax + RES) / RES) * RES
			local ny = (y1 - y0) / RES
			local mats, occ = table.create(n), table.create(n)
			for i = 1, n do
				local mi, oi = table.create(ny), table.create(ny)
				for j = 1, ny do
					local mj, oj = table.create(n), table.create(n)
					local yb = y0 + (j - 1) * RES -- base de la celda
					for k = 1, n do
						local q = (k - 1) * n + i
						local h = alturas[q]
						local o = (h - yb) / RES
						if o <= 0.02 then
							mj[k] = AIRE
							oj[k] = 0
						else
							if o > 1 then
								o = 1
							end
							mj[k] = if h - yb < RES * 2.2 then MAT[suelos[q]] else SUB
							oj[k] = o
						end
					end
					mi[j] = mj
					oi[j] = oj
				end
				mats[i] = mi
				occ[i] = oi
			end
			local region = Region3.new(Vector3.new(x0, y0, z0), Vector3.new(x0 + TROZO, y1, z0 + TROZO)):ExpandToGrid(RES)
			terrain:WriteVoxels(region, RES, mats, occ)
			hecho += 1
			if os.clock() - ultimo > 0.03 then
				if progreso then
					progreso(hecho / total)
				end
				task.wait()
				ultimo = os.clock()
			end
		end
	end
	if progreso then
		progreso(1)
	end
end

return Terreno
