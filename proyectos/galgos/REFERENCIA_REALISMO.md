# Galgos más reales: referencia y comparación con el juego

Informe del agente Carrera (Claude 1), 22/12/2026. Solo análisis: no se ha tocado ningún archivo del juego.
Cada cifra real lleva su fuente (lista al final, [F1]…[F11]). Las cifras del juego están medidas en `index.html` y `animales.js` tal como estaban el 22/12 por la mañana.

**Cómo se ha medido.** Edge sin ventana, juego cargado de `http://localhost:8765/proyectos/galgos/juego/`. Física: copio de `index.html` el bloque `const STEP … // EL JUEZ` y lo ejecuto, sin cambiarlo, sobre el campo real (`GAL.W()`), en 400 carreras (las tres colleras de serie, fuelle 100, ventaja como en `simular`). Marcha: creo un galgo y una liebre con `GAL.A.crear` y los muevo a velocidad fija 4 s, leyendo `marcha.frec` y las fuerzas de cada pata (`marcha.fz`) a 480 Hz. Fotos: modo Entrenar, liebre mecánica, `window.GAL_lento=.07`, cámara de los galgos.
Guiones y datos: `C:\Users\duran\AppData\Local\Temp\claude\s\703051766801\scratchpad\galgos_ref\` (`iny_medir.js`, `medir.cjs`, `iny_banco*.js`, `fotos.cjs`, `medidas.json`, `banco\medidas.json`, `fotos\`).

---

## 1. Cómo es de verdad

### El galope del galgo
- **Galope rotatorio de doble suspensión.** Dos fases en el aire por zancada: una **recogida** (lomo doblado, los pies pasan por delante de las manos) y otra **extendida** (patas abiertas). La recogida dura lo mismo a cualquier velocidad y la extendida se alarga al correr más [F1].
- **Frecuencia de zancada: unos 3,5 por segundo, casi igual a cualquier velocidad.** El galgo corre más alargando la zancada, no pisando más deprisa. Máximo observado: 3,9 Hz [F1]. Con acelerómetro en 31 galgos y cinco canódromos, también unos 3,5 Hz. En los 3-4 primeros segundos de arrancada sube a unos 4 Hz y baja al frenar al final [F2].
- **Velocidades:** galgos de carreras medidos entre 9,9 y 19,0 m/s [F1]. Velocidad punta habitual de unos 17 m/s [F3]. Galgo español: unos 65 km/h, es decir, 18 m/s [F4].
- **Apoyos:** el tiempo de apoyo de cada pata baja al subir la velocidad. Según las gráficas de [F1], está entre 0,05 y 0,10 s, con factor de apoyo (apoyo/zancada) de 0,12 a 0,30. Vuelo de cada pata: 0,24 ± 0,02 s de media y 0,19 s como mínimo [F1]. A 17 m/s sale una zancada de 0,286 s y 4,9 m, con unos 0,05-0,06 s de apoyo por pata. Es decir, cada pie avanza **unos 0,9-1,0 m de suelo mientras está apoyado** (cálculo mío con los datos de [F1]).
- **Peso:** el galgo lleva el 56 ± 5,5 % del peso en las manos. La pata trasera que no lleva la mano carga el 26 % y la que la lleva, el 18 % [F1].
- **Aceleración:** hasta unos 10 m/s² [F5]. Por encima de poca velocidad la limita la potencia muscular, de hasta 60 W/kg [F5]. Con 60 W/kg, la aceleración máxima es unos 6 m/s² a 10 m/s y 4 m/s² a 15 m/s (cálculo: a = P/v).
- **Curvas:** en una curva cerrada el galgo no cambia el ritmo de pisadas ni frena. Aguanta un 65 % más de fuerza en las patas [F3]. En el canódromo las zancadas se acortan algo en las curvas [F2].
- **Fondo:** el récord de 925 m en Romford es de 58,62 s, a 15,8 m/s de media durante casi un minuto [F6]. El galgo español se seleccionó para fondo: tiene menos masa muscular que el inglés y el cruce con él lo hizo «algo más rápido pero con menos fondo» [F7].
- **Cola:** larga y curvada al final. Hace de timón en quiebros y frenadas [F4].

### La liebre
- **Liebre ibérica:** 2-2,6 kg y 44,5-47,3 cm de cabeza y cuerpo [F8].
- **Velocidad:** la liebre europea llega a unos 70-72 km/h (19-20 m/s) en arrancadas cortas [F9]. No he encontrado una medida propia de la ibérica.
- **Huida:** busca las cuestas arriba porque sus patas traseras la favorecen. Si los galgos le cortan el perdedero, cambia de rumbo o da un rodeo para volver a su querencia. Cuando nota a un galgo encima, gira de golpe a un lado: «el perro, con la gran violencia que lleva, no puede detenerse y se pasa», y entra el otro galgo [F4, citando a Hidalgo y Gutiérrez, 1845, y VV.AA., 1858]. Una liebre de 4-5 kg gira en su propio largo y el galgo, seis o siete veces más pesado, siempre se pasa [F10].
- **Encame:** hace la cama en una gramilla o un pasto, se mimetiza y salta muy cerca: «la liebre está encamá en el suelo, a cuatro metros o a cinco» [F4]. En invierno prefiere zonas húmedas, arroyos, lindes y sombra; en verano, olivar, cereal y girasol [F4]. Antes de encamarse da saltos de hasta 3 m para cortar su rastro [F4]. Las liebres viejas aprenden y son «matacanes» [F4].
- **Perdederos:** montes, arboledas, matorrales y viñas [F4]. En maizales y girasoles «se pierden a poco de arrancar» [F11].

### La carrera en campo en España
- **La mano:** galgueros en línea a 5-10 m unos de otros, con viento de cara y en silencio [F4]. Solo corre una collera y el soltador la lleva en la traílla.
- **Ventaja:** entre 20 y 30 m según un galguero de León, «para que caliente» [F11]. En una carrera andaluza se sueltan los galgos con unos 100 m [F4]. El soltador corre un poco con la collera para orientarla y dar ventaja [F4].
- **Duración:** la carrera **no vale si dura menos de 55 s** (Art. 59). El cronometrador avisa a los 55 s con «¡TIEMPO!» (Art. 70) [F12]. Lo normal es de **55 s a 3 minutos** [F4], y algunas llegan a 3-4 minutos o más [F4]. En el coursing inglés e irlandés, de 35 a 40 s, unos 530 m [F10].
- **Descanso de la collera tras una carrera válida:** 30 min hasta 2:30, 45 min de 2:31 a 3:00 y 60 min si pasa de 3:00 (Art. 55). Con 7 minutos corridos o 7 carreras, el dueño puede aplazar al día siguiente (Art. 60) [F12]. Según un galguero de León, un buen perro aguanta 2-3 carreras al día y rara vez más de dos [F11].
- **Collares:** rojo a la izquierda y blanco a la derecha (Art. 50) [F12].
- **Puntos del juez (Art. 69)** [F12]: velocidad, de 1 a 3; resistencia, de 1 a 3; pase, 3 en línea recta y 4 por fuera; alcance, 1 o 2 según corra la liebre contra su querencia o a favor; guiñada (hacer que la liebre tuerza por presión del galgo), 0,5; captura, 0 si viene de la presión del otro galgo y 1 o 2 según la querencia.
- **Galgo limpio y galgo sucio:** hoy se premia al galgo que sigue la línea de la liebre sin cortarle el paso ni adelantarse a sus quiebros. El que espera a que el otro empuje para atajar es un «galgo sucio» [F4]. El reglamento amonesta al galgo que toma ventajas, es decir, que no sigue lo más posible la trayectoria de la liebre (Art. 74) [F12].

---

## 2. Comparación juego / realidad

Las medidas del juego son la mediana y, entre paréntesis, el percentil 10-90 de 400 carreras.

| Qué | Juego ahora | Realidad | Diagnóstico |
|---|---|---|---|
| Punta del galgo | 18,05 m/s, 65 km/h (17,5-18,3) | 17-19 m/s [F1, F3]; galgo español, 18 m/s [F4] | Bien |
| Frecuencia de zancada del galgo | 2,77 Hz a 8 m/s · 3,12 a 12 · 3,43 a 15,5 · 3,57 a 17 · 3,69 a 18,4 | ~3,5 Hz a cualquier velocidad de galope, máximo 3,9; unos 4 al arrancar [F1, F2] | Rápida bien; a media velocidad, 0,4-0,7 Hz menos de lo real |
| Zancada a 17 m/s | 4,77 m | ~4,9 m (17/3,5) | Bien |
| Apoyo por pata a 17 m/s | manos 0,028 s, pies 0,042 s (factor 0,10 / 0,15) | 0,05-0,06 s (factor ~0,18-0,20) [F1] | **La mitad de lo real**: el galgo «flota» |
| Tiempo en el aire | 60 % de la zancada a 15-18 m/s | Dos suspensiones; unos 35-45 % (estimación con los apoyos de [F1]) | Demasiado aire |
| Suspensiones por zancada | 3 (una de más entre las dos manos) | 2: recogida y extendida [F1] | Sale porque la mano izquierda se levanta antes de que pise la derecha |
| Liebre: apoyo y aire | apoyo 0,010-0,018 s a 16 m/s; 82 % en el aire | Sin medida directa. Por tamaño (pata ~0,3 m), unos 0,02-0,03 s | Muy corto (estimación) |
| Arrancada: de 3,5 a 15 m/s | 1,05 s (0,98-1,15); pico continuo de ~23 m/s² | ≤10 m/s², y por potencia ≤ 60 W/kg ÷ v [F5]: unos 1,8-2 s | **Casi el doble de rápida** |
| Saltos bruscos de velocidad | +1,5 m/s instantáneo en el lance; ×0,72, ×0,6 o ×0,35 instantáneos (lance fallido, tropiezo, cobro) | — | Para la animación son escalones de velocidad (picos de 85-300 m/s²) |
| Radio de giro a más de 10 m/s | mínimo 5,8 m; aceleración lateral 17,7 m/s² (1,8 g) | El galgo no frena en curva y aguanta +65 % de fuerza [F3], pero en el quiebro «se pasa» [F4, F10] | Gira demasiado cerrado: rara vez se pasa |
| Tiempo derrapando | 8,6 s por carrera (28 % del tiempo) | Momentos sueltos en quiebros | Mucho |
| Punta de la liebre | 15,2 m/s (55 km/h); mediana 13,1 | 19-20 m/s en arrancadas [F9] | Lenta en la arrancada |
| Quiebro de la liebre | gira 60-130° en 0,2 s y solo pierde el 20 % de velocidad; radio 1,36 m a 13 m/s, lateral **114 m/s² (11,6 g)** | Gira «en su largo», pero frenando: imposible por encima de 2-3 g sin perder velocidad (estimación física) | **Físicamente imposible**; parece un teletransporte |
| Quiebros | 4 por carrera, 8 por minuto, uno cada 4,2 s | — (el juez puntúa las guiñadas, a 0,5) | Razonable |
| Ventaja al soltar | 44 m (35-52) | 20-30 m [F11], ~100 m [F4] | Bien |
| La liebre salta a | 12,7 m del galguero (12-19), según `GAL.buscar(20)` | 4-5 m [F4] | Salta muy lejos |
| Duración de la carrera | **30 s** (21-40), con **tope fijo de 40 s** (`C.t>40`) | 55 s a 3 min; no vale si baja de 55 s [F12, F4] | **Ninguna carrera llega a ser válida** según el reglamento |
| Distancia que corre el galgo | 458 m (339-588) | 35-40 s y ~530 m en coursing [F10]; 1-3 min en España, unos 0,7-2 km a 11-13 m/s de media (estimación) | Corta |
| Tiempo por encima de 15 m/s | 65 % de la carrera | Una carrera de 1-3 min con quiebros no se corre a 54 km/h; un galgo de pista hace 15,8 m/s de media en 58 s [F6] | Alto si las carreras se alargan |
| Fuelle al final | 22 de 100 | — | Va bien para 30 s; para 60-180 s hay que repartir |
| Cómo se acaba | cobro 43 %, perdedero 40 %, a pie 17 % | Antes casi siempre había cobro; hoy se busca una carrera larga [F4] | — |
| Cortar a la liebre | El rol «corta» se abre de 2,4 a 8,5 m para anticipar el quiebro | Es lo de un «galgo sucio» y se amonesta (Art. 74) [F4, F12] | Contrario al ideal del galgo limpio |
| Puntos del juez en competición | salida 6, velocidad hasta 4, persecución hasta 10, 4 por quiebro (+2 si pasa de 90°), 2 por lance (hasta 3), cobro 12; nula si la liebre se salva antes de 9 s | velocidad 1-3, resistencia 1-3, pase 3/4, alcance 1/2, guiñada 0,5, captura 0-2; nula por debajo de 55 s [F12] | Distinto del reglamento |
| Campo | radio 620 m; 15 perdederos (7 monte, 4 vivar, 4 linde); de la cama al perdedero más cercano, 117 m (80-167); querencia a 240-470 m (`AJ.qmin`); pendiente mediana 3,3 %, p90 5,7 %, máxima 17 % | Perdederos de monte, arboleda, viña, maizal y girasol [F4, F11]; la liebre busca la cuesta arriba [F4] | Perdederos cerca y pocas cuestas |

### Lo que se ve en las fotos a cámara lenta
Hoja recortada: `C:\Users\duran\AppData\Local\Temp\claude\s\703051766801\scratchpad\galgos_ref\fotos\hoja_lento_recorte.jpg`. Hay 18 fotos sueltas (`lento_00.jpg` … `lento_17.jpg`), la hoja completa (`hoja_lento.jpg`) y dos a velocidad normal (`normal_1.jpg`, `normal_2.jpg`) en esa misma carpeta.
- Bien: las dos suspensiones se distinguen, cabeza y cuello bajos y estirados, orejas plegadas, collar visible y cola baja de timón.
- Mal: en casi todas las fotos el galgo está en el aire o apenas toca el suelo (es lo del apoyo corto). En la suspensión recogida los pies llegan a la altura de las manos, pero no las **pasan** como describe [F1]. En la extendida las manos se adelantan poco y el lomo se estira poco para lo que es un galgo. Los dos galgos de la collera van casi en paralelo y al mismo paso: les falta desfase entre ellos.

---

## 3. Banco de pruebas (sin tocar el juego)

Es la misma copia de la física con cambios de números, en 300 carreras cada vez. Sirve para saber hacia dónde mover cada número, no para dejarlo cerrado.

| Variante | Duración (p10-med-p90) | ≥55 s | Cobro / salva / a pie | 3,5→15 m/s | Radio mínimo galgo | Lateral liebre |
|---|---|---|---|---|---|---|
| A. Como está | 21 / 30 / 40 | 0 % | 41 / 40 / 19 % | 1,05 s | 5,9 m | 115 m/s² |
| B. A + aceleración real (≤9,5·agarre y ≤62/v) | 21 / 30 / 40 | 0 % | 33 / 53 / 14 % | 1,87 s | 6,2 m | 112 |
| C. B + agarre 13,8→10,5 | 20 / 29 / 40 | 0 % | 28 / 57 / 15 % | 1,87 s | 7,7 m | 114 |
| D. C + quiebro de 0,35 s al 55 % de velocidad + liebre a 16,5 m/s cuando la aprietan | 16 / 24 / 35 | 0 % | 14 / 84 / 2 % | 1,82 s | 8,5 m | 57 |
| E. D + tope de 180 s + querencia desde 450 m | 22 / 37 / 51 | 4 % | 58 / 42 / 0 % | 1,82 s | 8,1 m | 64 |
| F. E con quiebro de 0,5 s | 23 / 39 / 52 | 4 % | 49 / 50 / 0 % | — | — | 44 |
| G. F + lance 0,87→0,6 | 26 / 41 / 55 | 9 % | 43 / 57 / 0 % | — | — | 44 |
| **H. G + querencia desde 650 m** | **21 / 50 / ≥67** | **43 %** | 55 / 27 / 18 %* | 1,8 s | ~8 m | 44 |

\* En H, el 18 % «a pie» son carreras que llegaron al tope de mi banco, 4000 pasos (66,7 s), y habrían seguido. **Ojo, Juego:** `simular` y `simularComp` tienen el mismo tope de 4000 pasos. Si se alarga la carrera, hay que subirlo (180 s son 10 800 pasos).
Con H, el tiempo derrapando sube a 15,6 s por carrera, porque con menos agarre el galgo entra pasado más veces. Hay que acompañarlo del cambio J6.

---

## 4. Cambios propuestos, por orden de importancia

### Juego (`index.html`)
1. **J1. Carreras de verdad: alargarlas para que pasen de 55 s.**
   - Quitar el tope fijo de `pasoCarrera`: `C.t>40` → `C.t>180`.
   - `AJ.qmin` 240 → 600-650, que necesita a Campo (C1).
   - `AJ.lance` 0,87 → 0,6.
   - Topes de `simular` y `simularComp`: `i++<4000` → `i++<10800`.
   - En competición, carrera **nula si dura menos de 55 s** (Art. 59), en lugar de `C.t<9`.
   - Banco: mediana 50 s y 43 % de carreras válidas (variante H).
2. **J2. Quiebro de la liebre posible.**
   - `L.q=.2;L.qw=bs*A/.2` → `L.q=.5;L.qw=bs*A/.5`.
   - `if(L.q>0)vm*=.8` → `vm*=.55`.
   - Con eso la lateral baja de 114 a 44 m/s², pero sigue alta. Además, recortar el giro normal de la liebre con un tope lateral: `wm=min(dn<20?3:2.2, 30/max(L.sp,4))`. Son unos 3 g; es una estimación física, sin fuente directa.
   - La liebre frena, gira y vuelve a arrancar. El galgo, que llega a 15-17 m/s, «se pasa».
3. **J3. Arrancada del galgo** en `fisPerro`:
   - `d.sp+=max(.4,(vm-d.sp)*AJ.ac+1.2)*dt` → `d.sp+=min(max(.4,(vm-d.sp)*AJ.ac+1.2), 9.5*s.g, 62/max(d.sp,3))*dt`.
   - De 3,5 a 15 m/s pasa de 1,05 s a 1,85 s [F5].
4. **J4. Agarre en curva:** `13.8` → `10.5` en `aG` (radio mínimo de 5,9 a 7,7 m a más de 10 m/s y lateral de 1,8 a 1,4 g). **Avisad a Animales**, que copia `13,8` en `AGARRE` y `this.mu`.
5. **J5. Liebre más rápida al arrancar:** `AJ.cerca` 15,3 → 16,5 y, los 3 primeros segundos tras saltar de la cama, hasta 18 m/s; que baje con `L.aire` [F9].
6. **J6. Menos derrape y más «se pasa».** En `cerebro`, frenar antes: `if(ad>1&&d.sp>8.5)` → `ad>.8`. En `fisPerro`, el umbral de derrape `abs(sl)>.2` → `.28`. Objetivo: menos de 4 s derrapando por carrera y que el galgo se abra al quebrar la liebre en vez de patinar en el sitio.
7. **J7. Galgo limpio.** El rol «corta» se abre hasta 8,5 m (`ab=cl(2.2+D*.22,2.4,8.5)`). Propuesta:
   - Bajar a `cl(1.2+D*.08,1.2,3)` y que solo corte por la cualidad quiebro (≥4) o cuando la liebre vuelve hacia él.
   - En competición, el juez anota «ventajas» (Art. 74) cuando un galgo ataja más de 6 m por dentro de la línea de la liebre, y amonesta o resta.
8. **J8. Juez de competición como el reglamento (Art. 69):**
   - velocidad 1-3 (punta y quién llega primero);
   - resistencia 1-3 (tiempo cerca de la liebre después de 55 s);
   - pase 3, o 4 si adelanta por fuera;
   - alcance 1-2 (2 si la liebre va hacia su querencia);
   - guiñada 0,5 por quiebro provocado (hoy da 4);
   - captura 0-2 (0 si la provocó la presión del otro).
   - Pañuelos: rojo, blanco, verde (empate) y amarillo (nula) [F12].
9. **J9. La liebre salta a 4-8 m del galguero**, no a 12,7 m (`GAL.buscar`) [F4].
10. **J10. Descanso entre carreras** según el Art. 55: 30/45/60 min de juego según la duración. Un galgo rinde peor a partir de la 3.ª carrera del día [F11].
11. **J11. Ritmo en carreras largas.** Con carreras de 60-180 s, el galgo no debe ir el 65 % del tiempo por encima de 15 m/s. La velocidad de crucero, `vt` cuando no esprinta, de 15,1 → 14 + 0,3·fondo, y que la punta baje un 5-8 % pasado el minuto [F6].

### Animales (`animales.js`)
1. **A1. Apoyos más largos** (lo que más se nota en las fotos):
   - `MARCHA.galgo.recorrido` `[0.54, 0.8]` → `[0.95, 1.0]`. A 17 m/s da un apoyo de 0,050-0,053 s y un factor de 0,18-0,19 [F1].
   - Subir el tope `ap` de galope `[.24,.27]` a `[.26,.28]` para que no recorte.
   - Comprobad que queden **2 suspensiones por zancada, no 3**, y un 35-45 % de aire. Hoy hay 3 y un 60 %. La de más sale porque la DI pisa en 0,42 y la DD en 0,55: con apoyo de 0,10 la DI ya se ha levantado; con 0,18 se solapan.
2. **A2. Frecuencia casi fija.** En galope, `f: 2.05 + .088*v` → `f: 3.25 + .015*v` con tope de 3,9. Da 3,37 a 8 m/s, 3,5 a 17 y 3,53 a 18,4 [F1, F2]. Mantened la subida al acelerar, `(1+.22*arr)`: en la arrancada real se llega a unos 4 Hz [F2].
3. **A3. Suspensión recogida más marcada:** los pies tienen que **pasar por delante de las manos**, con el lomo más doblado [F1]. En la extendida, manos más adelantadas y lomo más estirado.
4. **A4. Peso en las manos:** que el 56 % del peso vaya en las manos, y en los pies un 26 % en el que no lleva la mano y un 18 % en el otro [F1]. Afecta a cuánto se hunde cada pata en `peso()`.
5. **A5. Liebre:** `MARCHA.liebre.recorrido` `[0.19, 0.31]` → `[0.30, 0.42]`. Hoy apoya 0,010-0,018 s y está un 82 % en el aire. Es una estimación por tamaño, sin medida publicada.
6. **A6. Cola de timón:** en quiebros y frenadas, la cola se va hacia el lado de fuera del giro [F4].
7. **A7. Que la collera no vaya sincronizada:** dad a cada galgo una fase inicial distinta (por ejemplo, `fase` desplazada 0,3-0,5 por semilla) y un ±3 % de frecuencia (`ritmo`). En las fotos van al mismo paso.
8. **A8. `AGARRE`:** si Juego cambia `13.8` por `10.5` (J4), cambiadlo también en `this.mu`.

### Campo (`campo.js`)
1. **C1. Querencias más lejos.** Hoy la cama más cercana a un perdedero está a 117 m de mediana (80-167). Para carreras de 55 s o más hacen falta perdederos de querencia a **600-800 m** de las camas. Opciones: camas más hacia el centro y perdederos en la corona de 450-620 m, o subir `limite` a unos 800 m si el rendimiento lo permite. Se puede comprobar con `GAL.W()` y `AJ.qmin=650` (variante H).
2. **C2. Perdederos de verdad:** además de monte, linde y vivar, viña, olivar, arboleda o chopera y maizal o girasol, donde la liebre «se pierde a poco de arrancar» [F4, F11]. Pueden ser `tipo:'monte'` con otra `clase`, para no cambiar la API.
3. **C3. Cuestas:** la pendiente máxima es del 17 %, pero la mediana es del 3,3 % y el p90 del 5,7 %. Proponed lomas suaves del 5-12 % a 150-400 m de las camas: la liebre busca la cuesta arriba y ahí saca ventaja [F4]. La física de Juego ya frena más al galgo cuesta arriba (0,55·pendiente) que a la liebre (0,2·pendiente).
4. **C4. Camas:** más en lindes, junto a arroyos y en sombra (invierno), y en olivar y cereal (verano), en gramilla o pasto bajo [F4]. Que haya camas a 4-5 m de la línea de la mano (J9).

---

## 5. Fuentes
- [F1] Hudson, Corr y Wilson (2012). «High speed galloping in the cheetah (*Acinonyx jubatus*) and the racing greyhound (*Canis familiaris*): spatio-temporal and kinetic characteristics». *J. Exp. Biol.* 215: 2425-2434. https://journals.biologists.com/jeb/article/215/14/2425/10852/High-speed-galloping-in-the-cheetah-Acinonyx (PDF leído: https://www.originalwisdom.com/wp-content/uploads/2026/11/2012_Hudson_and_Corr_etal_high-speed-galloping-in-the-cheetah-and-the-racing-greyhound.pdf). Resumen de prensa: https://phys.org/news/2012-06-cheetahs-outpace-greyhounds.html
- [F2] «Analysis of Agile Canine Gait Characteristics Using Accelerometry». *Sensors* 2019 (PMC6832749): 31 galgos y 3,5 Hz; 4 Hz en la arrancada. https://pmc.ncbi.nlm.nih.gov/articles/PMC6832749
- [F3] Usherwood y Wilson (2005). «No force limit on greyhound sprint speed». *Nature* 438: 753-754. https://link.springer.com/article/10.1038/438753a · https://phys.org/news/2005-12-greyhounds-humans.html
- [F4] IAPH (2021). *Informe técnico: la caza de liebres con galgos en Andalucía* (PCI). https://repositorio.iaph.es/bitstream/11532/342942/1/Iaph_Informe_tco_PCI_Caza_liebres_galgos_Andaluc%c3%ada_2021.pdf (65 km/h y cola de timón; carreras de 55 s a 3 min y de 3-4 min; ventaja de 100 m; mano a 5-10 m; encames y querencias; Hidalgo y Gutiérrez, 1845; galgo limpio y sucio)
- [F5] Williams y otros (2009). Aceleración en galgos de carreras, *J. Exp. Biol.* y *Biol. Lett.*. La cifra de ~10 m/s² y 60 W/kg está tomada de citas en otros trabajos, sin leer el original. https://pmc.ncbi.nlm.nih.gov/articles/PMC2726852
- [F6] Récords de Romford: 925 m en 58,62 s (Aero Rebel, 2012). Fuente secundaria: https://www.bettingodds.com/greyhounds/romford
- [F7] Galgo Español (Wikipedia en inglés): 62-70 cm los machos y 60-68 las hembras; musculatura de fondo. https://en.wikipedia.org/wiki/Galgo_Espa%C3%B1ol
- [F8] Liebre ibérica (*Lepus granatensis*, Wikipedia en inglés): 2-2,6 kg y 44,5-47,3 cm. https://en.wikipedia.org/wiki/Granada_hare
- [F9] Liebre europea: hasta 70 km/h (https://en.wikipedia.org/wiki/European_hare); 72 km/h en ráfagas (https://www.countryfile.com/mammals/hare-guide).
- [F10] Coursing: persecución de 35-40 s; la liebre gira en su largo y el galgo se pasa (Greyhound Stud Book, https://greyhoundstudbook.co.uk/?p=34). Reid, McDonald y Montgomery (2007), *Animal Welfare* 16: 427-434: la ventaja influye en el resultado. https://www.cambridge.org/core/journals/animal-welfare/article/factors-associated-with-hare-mortality-during-coursing/402E21ED240E973D5AF3FE8B7D5DA470
- [F11] Vizcay, P. (2002). «¡Ahí va la liebre!», *Diario de León*: 20-30 m de ventaja; 2-3 carreras por día; en maizal y girasol se pierden. https://www.diariodeleon.es/deportes/21129/1425198/ahi-liebre.html
- [F12] Federación Española de Galgos, *Reglamento de campo 2019*, arts. 50, 55, 58-62, 69-71 y 74. https://www.fedegalgos.com/wp-content/uploads/2020/09/REGLAMENTO-DE-CAMPO-2019.pdf

Cifras **estimadas**, sin fuente directa, marcadas en el texto: el aire del galgo real (35-45 %), los apoyos de la liebre, el tope lateral de la liebre (unos 3 g) y la distancia de una carrera española. Conviene tratarlas como objetivo de diseño, no como dato.
