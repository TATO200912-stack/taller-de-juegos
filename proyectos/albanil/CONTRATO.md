# A Nivel · contrato
Simulador de albañilería en primera persona, original. Un pueblo, vecinos con encargos y oficio de verdad.

**Bucle:** hablar con el vecino > retirar lo roto > preparar la mezcla > extender > colocar (y cortar) > nivelar > rematar > entregar > cobrar y comprar herramientas.

| Archivo | Qué lleva |
|---|---|
| datos.js | Piezas, sitios, encargos, recetas, tienda, trabajos sueltos. Para añadir un encargo basta con tocar esto |
| obra.js | Motor de una obra: huecos por aparejo, material, nivel, hormigón, tejas, nota |
| main.js | Jugador, herramientas, manos, interfaz, guardado |
| mundo.js | Pueblo, luz, acopio de material |
| gente.js | Esqueleto con cinemática inversa: vecinos y manos |
| amasa.js | Montones, sacos, agua, hormigonera o capazo y carretilla. Estado en `obra.am`, se guarda |
| post.js | Sombras de contacto, resplandor y color |
| cosas.js | Objetos escaneados |
| fx.js | Partículas, cuerpos rígidos, hierba |

`window.JUEGO` expone lo necesario para probar sin ratón. Los suelos se abren en la calle con `HUECOS` (hasta 24).
Una casa son varias obras seguidas en el mismo sitio (`etapas()` en datos.js).
