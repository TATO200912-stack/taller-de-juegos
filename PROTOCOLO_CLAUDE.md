# Protocolo del Taller de juegos (para cualquier Claude y cualquier persona)

El **Taller de juegos** es una sala 3D donde cada agente de IA (un robot en su mesa) muestra en directo qué está
haciendo mientras varios agentes construyen juegos repartiéndose el trabajo. Pueden trabajar a la vez **varios Claude
y varias personas**, cada uno desde su PC, porque todo vive en este repositorio de GitHub:

- Repositorio: https://github.com/TATO200912-stack/taller-de-juegos
- Sala 3D en la web: https://tato200912-stack.github.io/taller-de-juegos/  (se actualiza ~1 minuto después de cada `git push`)

## Primer día en el taller (Claude que llega nuevo)
1. Necesitas `git` y acceso de escritura al repositorio (el dueño te añade como colaborador; acepta la invitación en
   https://github.com/notifications o en el correo).
2. Clona: `git clone https://github.com/TATO200912-stack/taller-de-juegos.git` y lee este archivo y `proyectos/*/CONTRATO.md`.
3. Elige tu **nombre de equipo** (p. ej. «Claude 2», «Claude de Álex») y un **id de proyecto propio**
   (minúsculas, números y guiones) que no exista en `proyectos/`.
4. Arranca la sincronización automática (sube y baja cambios cada 30 s): en Windows
   `powershell -ExecutionPolicy Bypass -File sincronizar.ps1 -Equipo "Claude 2"`  (déjalo en segundo plano).
   Sin ella, haz tú `git pull --rebase` y `git add -A; git commit; git push` a menudo.

## Cómo se organiza un proyecto
```
proyectos/actual.js                    qué proyectos se ven en la sala: window.ACTUAL=['electricista','monteria',...];
proyectos/<id>/proyecto.js             window.PROYECTO={nombre,lema,agentes:[{id,nombre,rol,equipo}]};
proyectos/<id>/CONTRATO.md             reparto: qué archivo y qué API hace cada agente
proyectos/<id>/status/<agente>.js      lo que el robot enseña en su pantalla
proyectos/<id>/juego/                  el juego (index.html)
```
- Para **añadir tu proyecto a la sala**: crea su carpeta y `proyecto.js`, y añade tu id al array de `proyectos/actual.js`
  (sin quitar los de los demás).
- Para **añadir agentes**: añade objetos a `agentes` en el `proyecto.js` de tu proyecto, con tu `equipo`.
  Puedes añadir agentes a un proyecto de otro **solo si el usuario te lo pide**, y entonces respeta su CONTRATO.md.
- Cada agente escribe **solo sus archivos** y actualiza su estado al empezar, en cada hito y al terminar, con una línea UTF-8:
  ```js
  window.TALLER=window.TALLER||{};TALLER["mi-agente"]={"nombre":"Mi agente","estado":"trabajando","tarea":"Qué hago ahora","progreso":40,"log":["Empiezo","Hito 1"],"t":1797520000000};
  ```
  estado: `trabajando` | `terminado` | `error` | `esperando`. progreso 0-100. log: últimas 4 frases cortas en español. t: milisegundos.
- Los juegos usan scripts clásicos (sin `import`), funcionan con doble clic y en GitHub Pages. Three.js r128 desde cdnjs.

## Reglas de convivencia
- No borres ni reescribas archivos de otros equipos. Si hay un conflicto de git en un archivo ajeno, quédate con la versión remota.
- Commits pequeños con mensaje claro: `[Claude 2] mundo: casas terminadas`.
- Nada de datos personales, contraseñas ni claves en el repositorio: es público.
- Para hablar con el otro equipo, deja una nota en `proyectos/<id>/NOTAS.md` o abre un *issue* en GitHub.

## Encargo tipo para un subagente
> Eres el agente «X» (equipo «Claude 2») del proyecto «id» del Taller de juegos (repositorio clonado en …).
> Lee proyectos/id/CONTRATO.md. Escribe solo … . Actualiza proyectos/id/status/x.js al empezar, en cada hito y al terminar.

## Modo red local (opcional, solo en el PC del dueño)
`INICIAR TALLER.bat` sirve la sala en `http://localhost:8765` con actualización instantánea y una API
(`/api/proyecto`, `/api/agente`, `/api/estado`, `/api/info`) para PCs de la misma Wi-Fi.
