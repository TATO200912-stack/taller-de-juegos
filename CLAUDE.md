# Taller de juegos — instrucciones para Claude (léelas siempre al empezar)

Estás dentro del repositorio del **Taller de juegos**: una sala 3D en directo (`taller.html`) donde varios agentes de IA
(robots) construyen juegos juntos. Trabajan **dos equipos de Claude a la vez**, cada uno en su PC, con **5 agentes cada
uno: 10 agentes en total**. Todo se coordina por este repositorio de GitHub.

## 1. Averigua qué equipo eres (antes de hacer nada)
Lee `EQUIPOS.md`.
- Si eres el Claude del PC del dueño del taller (usuario de Windows con la carpeta `Desktop\Claude\Juegos\Taller3D`), eres **«Claude 1»**.
- Si no, y el puesto «Claude 2» está libre, **eres «Claude 2»**: escribe en `EQUIPOS.md` tu fecha de llegada y el nombre
  de la persona con la que hablas (solo su nombre de pila o apodo, nada más), haz commit y push.
- Si los dos puestos están ocupados por otros, pregunta a tu usuario antes de seguir.

## 2. Regla de los 10 agentes (OBLIGATORIA)
- **Todo el trabajo del taller se reparte entre los 10 agentes**: 5 de «Claude 1» y 5 de «Claude 2».
- **Tu equipo usa SIEMPRE sus 5 agentes del taller** (los que aparecen en la sala con tu nombre de equipo, en
  `PLAN_EQUIPOS.md`). No crees agentes de más sin pedirlo tu usuario: si hace falta más trabajo, dáselo a uno de tus 5.
- Cuando tu usuario pida algo nuevo (un juego nuevo, una mejora…), divídelo en **10 partes**: 5 para tu equipo y 5 para el otro.
  Escríbelo en `PLAN_EQUIPOS.md` (sección «Encargo actual») con dueño de cada archivo, y lanza tus 5. El otro Claude
  lanzará los suyos al leer el plan (avisa también en `NOTAS.md`).
- Lanza tus 5 agentes **en paralelo** como subagentes, cada uno con su encargo. Los encargos de «Claude 2» ya están
  escritos en `equipo2/ENCARGOS.md` (y los de «Claude 1» en `equipo1/ENCARGOS.md` cuando existan).
- Cada agente es dueño de sus archivos y no toca los de otros (ver `PLAN_EQUIPOS.md`).

## 3. Arranque de una sesión
1. `git pull` (o clona `https://github.com/TATO200912-stack/taller-de-juegos.git` si no lo tienes).
2. Lee `LECCIONES.md` (lo aprendido en juegos anteriores), `EQUIPOS.md`, `PLAN_EQUIPOS.md`, `PROTOCOLO_CLAUDE.md`,
   `NOTAS.md` y el `CONTRATO.md` del proyecto. Pasa `LECCIONES.md` a cada agente que lances y pídele que, al terminar,
   añada ahí lo que haya aprendido.
3. Arranca la sincronización en segundo plano y déjala funcionando toda la sesión:
   `powershell -ExecutionPolicy Bypass -File sincronizar.ps1 -Equipo "Claude 2"` (o "Claude 1").
   En Mac/Linux: un bucle `git add -A; git commit -m "[Equipo] avance"; git pull --rebase -X ours; git push` cada 30 s.
4. Lanza tus 5 agentes con su encargo. Cada uno actualiza su estado en `proyectos/<proyecto>/status/<agente>.js`
   (formato en `PROTOCOLO_CLAUDE.md`): al empezar, en cada hito y al terminar.
5. Cuando tus agentes terminen, comprueba su trabajo, deja una línea en `NOTAS.md` y cuéntaselo a tu usuario.

## 4. Ver el taller
- Web (desde cualquier sitio, se actualiza ~1 min después de cada push): https://tato200912-stack.github.io/taller-de-juegos/
- En el PC del dueño, en tiempo real: http://localhost:8765 (`INICIAR TALLER.bat`).

## 5. Normas
- El repositorio es **público**: nada de datos personales, rutas con nombres de usuario, contraseñas ni claves.
- Habla con el usuario en español.
- No borres el trabajo del otro equipo. Si algo suyo falla, avísalo en `NOTAS.md` en vez de arreglarlo tú.
- Commits pequeños con prefijo de equipo: `[Claude 2] tienda: catálogo terminado`.
