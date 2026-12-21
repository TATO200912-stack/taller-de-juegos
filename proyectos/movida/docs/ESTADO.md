# La Movida: estado (2026-12-21)

Simulador para jugar con amigos, no es un incremental. Ángel lo pidió así: «de los típicos simuladores que hay en Steam, de amigos, fiesta, casinos, revender cosas para sacar dinero para salir».

## Cómo se juega
- **De día** (08:00-21:00): compras en el rastro (plaza al oeste) regateando, limpias y reparas en tu piso (Nº 12) y lo anuncias con el móvil (Tab, app Chollazo). Los compradores escriben con ofertas, y a veces llega una estafa. Empeños Lolo compra al momento a mitad de precio y tasa falsificaciones.
- **De noche**: NOVA (23:00-06:00) pide estilo 3 (ropa de la Boutique) y 20 € de entrada. Dentro tienes la barra (bebidas, rondas, botella), la pista (minijuego de ritmo que da fama) y la zona VIP (fama 150 y estilo 12, 400 €). El Gran Casino tiene tragaperras, ruleta y blackjack.
- **Energía**: baja con el tiempo (1 s = 1 min de juego). Si llega a 0 te desmayas, despiertas en casa a mediodía y pierdes el 15 % del dinero. Se duerme en la cama.
- **Objetivos** en `src/metas.js`, con un rombo amarillo que señala adónde ir, hasta llegar a Leyenda (2.000 de fama).
- **Amigos**: la misma ciudad con `?sala=XXXX`, cada uno con su ropa y su nombre encima, saludos con Z/X/C, avisos de lo que hace cada uno y rondas que dan fama a los que estén en NOVA.

## Archivos
`public/src/`: juego.js (bucle, movimiento, puertas, tiempo, objetivos), ciudad.js, interiores.js, gente.js, objetos.js, mercado.js, noche.js, casino.js, movil.js, metas.js, red.js, audio.js. `worker.js` contiene las salas (Durable Objects).

## Probar
- Local: http://localhost:8150/juegos/movida/public/ (servidor `node herramientas/servidor.mjs`; en local no hay salas).
- `node pruebas/ciclo.mjs`: una partida entera automática con capturas en D:/dev/taller/tmp/movida/ciclo/.
- `node pruebas/foto.mjs nombre "código"`.

## Subir
`npx wrangler deploy` desde esta carpeta (worker `la-movida`). A 2026-12-21 aún no está subido: la subida necesita el permiso de Ángel.

## Pendiente
- Que lo pruebe Ángel con amigos.
- Personas: ahora parecen maniquíes; habría que mejorar las caras.
- Más locales: bar de tapas, concierto o carreras.
