# Montería · pendiente

Lista para retomar el trabajo (por ejemplo, tras un límite de uso). Tacha lo que se termine.

1. [x] (hecho según Modelos 3D; falta verlo en el juego) **Patas de los animales: se mueven raras** (lo dice el usuario). Revisar Walk, Trot y Gallop de venado, cierva, jabalí y perros: orden de apoyo, flexión de codo y corvejón hacia el lado correcto, pezuñas sin patinar ni flotar, velocidad de la animación según la velocidad real, transiciones y apoyo en cuesta. Comparar con el paso, trote y galope reales, fotograma a fotograma.
2. [ ] Carga: 11-14 s en la web con el PC libre (60 s con el PC saturado). Objetivo: menos de 15 s.
3. [x] (reloj real hecho según Gráficos; falta probarlo) Fluidez con la partida avanzada: el reloj del juego se retrasó en la prueba (36 s de juego en 60 s reales, calidad Baja, con el PC ocupado).
4. [ ] Manos en primera persona, cuchillo de remate y rifle con mira telescópica.
5. [ ] Montero y perrero realistas.
6. [ ] Los cuerpos atraviesan árboles y rocas; los perros muerden con la boca cerrada.
7. [ ] Multijugador entre dos PC de verdad, y escuchar los sonidos.
8. [ ] **Perros al morder: se doblan del revés** (lo dice el usuario). En curso: Física.
9. [ ] Al terminar 1 y 8: probar con dos jugadores y actualizar la copia fija de los amigos (carpeta `monteria/` de la raíz).
10. [ ] Vegetación: estaba al 94 %, quedaba comprobar el cambio de calidad.
11. [ ] **Escopeta para el perrero** (2 cartuchos, ~45 m, cambio con 1/2, rueda o Q). Lógica: Gráficos. Modelo y manos: Modelos 3D.

## Dónde se quedó el 20/12/2026 al apagar el PC
Todos los archivos pasan la comprobación de sintaxis, pero lo último **no se ha probado jugando**.
- **Física** (fisica.js): acababa de empezar con los perros que se doblan al morder (5 %). Es lo primero al volver.
- **Modelos 3D:** patas terminadas. Iba por las manos y el cuchillo de remate; después, rifle con mira, escopeta y cazador.
- **Gráficos** (index.html): escopeta del perrero casi lista (recarga hecha; faltaba repetir la prueba de reglas), rifle con cerrojo y mira 3-9x, menú en 1 s.
- **Vegetación:** 94 %, falta comprobar el cambio de calidad.
- **Enlace de los amigos** (carpeta `monteria/`): sigue con la versión anterior, probada con dos jugadores. No actualizarla hasta terminar 8 y volver a probar.

Al volver: `INICIAR TALLER.bat` (servidor) y `sincronizar.ps1 -Equipo "Claude 1"`.

## 21/12/2026
La version con escopeta, manos sencillas, cerrojo y mira 3-9x esta en `juego/version_escopeta.html` (rescatada de una carpeta temporal). `juego/index.html` NO la lleva: al retomar, partir de version_escopeta.html, probarla a fondo y sustituir index.html.
