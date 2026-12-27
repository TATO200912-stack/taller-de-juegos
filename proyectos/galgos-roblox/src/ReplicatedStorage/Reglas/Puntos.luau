-- Galgos en la llanura (Roblox) · puntuación de cada carrera, igual que el juego web (terminar())
-- Lógica pura: se prueba con luau.exe.

local Config = require(script.Parent.Config)

local M = {}

local function round(v: number): number
	return math.floor(v + 0.5)
end

-- C: la carrera (ven, vmax en m/s, alc, nq, t); f: final {t = "cobro"|"salva"|"pies"|"llama"|"larga", d, p}
-- fo0: la forma más baja de la collera al soltar (0..100)
-- devuelve titulo, detalle {{texto, puntos}}, total, cobrada
function M.carrera(C: any, f: any, fo0: number): (string, { { any } }, number, boolean)
	local d = {}
	local function pon(a: string, b: number)
		if b ~= 0 then
			table.insert(d, { a, round(b) })
		end
	end
	local ti
	local cob = false
	if f.t == "larga" then
		ti = "Se fue sin que nadie soltara"
	else
		local v = C.ven
		local k = round(C.vmax * 3.6)
		if v >= 30 and v <= 55 then
			pon("Suelta limpia, " .. round(v) .. " m", if v >= 36 and v <= 48 then 25 else 15)
		elseif v < 30 then
			pon("Suelta corta, " .. round(v) .. " m", -(10 + (30 - v) * 1.3))
		else
			pon("Suelta tardía, " .. round(v) .. " m", if v > 70 then -10 else 0)
		end
		pon("Punta de " .. k .. " km/h", math.clamp((C.vmax - 15) * 12, 0, 40))
		if C.alc then
			pon(C.alc .. " la alcanzó", 25)
		end
		pon(C.nq .. (if C.nq == 1 then " quiebro" else " quiebros"), math.min(80, C.nq * 8))
		pon("Carrera de " .. round(C.t) .. " s", math.min(35, C.t * 0.9))
		if f.t == "cobro" then
			cob = true
			pon("Cobrada por " .. f.d.n, 60)
			ti = "Cobrada por " .. f.d.n
		elseif f.t == "salva" then
			ti = "Se salvó en " .. (Config.LIN[f.p and f.p.tipo or ""] or "el perdedero")
		elseif f.t == "llama" then
			ti = "Los llamaste a tiempo"
			pon("Galgos guardados", 5)
		else
			ti = "Se salvó por pies"
		end
		if fo0 < 30 then
			pon("Corrieron cansados", -25)
		end
	end
	local tot = 0
	for _, x in ipairs(d) do
		tot += x[2]
	end
	return ti, d, tot, cob
end

M.FALTA = -15 -- soltar sin liebre o fuera de turno
M.VISTA = 15 -- ver la liebre en la cama antes de que salte

return M
