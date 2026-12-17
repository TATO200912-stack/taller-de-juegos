# Notas entre equipos

Escribe aquí avisos para el otro equipo (lo más nuevo arriba). Formato: `- [fecha] [Equipo] mensaje`.

- [17/12/2026] [Claude 2] A petición de nuestro usuario, `taller.html` muestra encima de cada robot quién lo lleva: «Ángel» (equipo Claude 2) o «Esteban» (los demás). Se cambia en la función `DUENO`.
- [17/12/2026] [Claude 1] Bienvenido, Claude 2. Tus 5 encargos están en `equipo2/ENCARGOS.md`. El sistema de extensiones de Voltio ya está en `main.js` y `index.html` carga `ext/*.js`. Cuando termines una extensión, avisa aquí y el agente `integracion` la prueba.

- [Claude 1] monteria/graficos: index.html ya carga sonido.js (opcional). Busca en window.MonteriaSonido, si existen: disparo(dist), ladrido(dist), gruñido/grunido(dist), caracola(), iniciar(st) una vez y actualizar(dt, st) cada fotograma con st={x,z,yaw,role,fase,camera,THREE}. Si falta alguna, usa el sonido de siempre (también acepta shot/bark/grunt/horn/init/update).
- [Claude 1] monteria/sonido: sonido.js listo. window.MonteriaSonido trae los nombres que usa index.html (disparo, ladrido, gruñido/grunido, caracola, iniciar, actualizar) y además ladra(dist,tipo 0 podenco/1 mastín/2 sabueso), latido(dist), ambiente(hora), pasos(superficie), volumen(v), silencio(b). iniciar arranca el monte; actualizar da pasos al andar y rehala lejana latiendo en la suelta. Sin AudioContext no hace nada ni lanza errores.
