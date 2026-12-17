// Voltio — El electricista del barrio · missions.js
// Misiones, modelo eléctrico de los cuadros (IGA, DIF, PIA1..PIA4), seguridad, dinero/XP y partida guardada.
// Script clásico (sin módulos). Cuelga window.Missions como constructor: new Missions(world, ui)
(function () {
  'use strict';

  var SAVE_KEY = 'voltio-save';

  // Líneas de cada cuadro (índice 0..3 = PIA1..PIA4; en setBreakers van en 2..5)
  var LINEAS = {
    casa1: ['Alumbrado', 'Enchufes', 'Cocina', 'Baño'],
    casa2: ['Alumbrado', 'Cafetera', 'Cámara', 'Enchufes barra'],
    casa3: ['Alumbrado', 'Enchufes', 'Compresor', 'Elevador']
  };
  var CUADRO = { casa1: 'c1_cuadro', casa2: 'c2_cuadro', casa3: 'c3_cuadro' };
  // Qué línea alimenta a cada objeto
  var OBJ_LINE = {
    c1_lampara: ['casa1', 0], c1_interruptor: ['casa1', 0], c1_enchufe: ['casa1', 1],
    c2_lampara: ['casa2', 0], c2_enchufe: ['casa2', 1],
    c3_enchufe: ['casa3', 2]
  };
  var FAROLAS = ['farola1', 'farola2', 'farola3', 'farola4'];
  var VECINOS = { vecino_carmen: 'Doña Carmen', vecino_paco: 'Paco', vecino_manolo: 'Manolo' };

  var CHARLA = {
    vecino_carmen: [
      '¡Ay, hijo! ¿Te he contado que mi nieto también estudia? Informática, o algo de ordenadores. Muy listo, como tú.',
      'Esta casa la hizo mi Antonio, que en paz descanse. Él arreglaba todo con cinta aislante… y así salía.',
      'Mira qué bien te queda el mono. Mi Antonio tenía uno igualito. Bueno, más gordo, que era de buen comer.',
      'Si tienes hambre te pongo un plato de lentejas, que siempre hago para un regimiento.'
    ],
    vecino_paco: [
      'Ahora no, chaval, que tengo la barra llena. ¡Marchando dos cortados!',
      'Sin cafetera esto es un velatorio. El café es el alma del bar.',
      'Un día de estos te invito a un pincho de tortilla. Hoy no, ¿eh? Otro día.'
    ],
    vecino_manolo: [
      '¿Sabes por qué el electricista no juega al escondite? Porque siempre lo pillan en el cuadro. ¡Ja!',
      'Yo de cables sé lo justo: el rojo de la batería no se toca. Lo demás, pa ti.',
      '¿Qué le dice un enchufe a otro? «¡Qué corriente eres!» ¡Ja, ja! Este me lo invento yo, ¿eh?'
    ]
  };

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function rnd(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  function Missions(world, ui) {
    var self = this;
    world = world || {};
    ui = ui || {};
    var spots = {};
    (world.spots || []).forEach(function (s) { if (s && s.id) spots[s.id] = s; });

    var busy = false;
    var missions = [];
    var cur = null;        // misión actual (objeto con steps)
    var time = 0;
    var finished = false;

    var state = this.state = {
      money: 50, level: 1, xp: 0, missionIndex: 0, tool: null,
      power: {}, breakers: {}, broken: {}, switchOn: true,
      night: false, streetTest: false, installed: { c3_enchufe: false },
      inv: {}, shocks: 0
    };

    // ---------- utilidades UI defensivas ----------
    function call(name) {
      var f = ui[name];
      if (typeof f !== 'function') return undefined;
      try { return f.apply(ui, Array.prototype.slice.call(arguments, 1)); } catch (e) { console.warn('[Missions] ui.' + name, e); }
      return undefined;
    }
    function sfx(name) {
      if (ui.sfx && typeof ui.sfx[name] === 'function') { try { ui.sfx[name](); } catch (e) {} }
    }
    function toast(t) { call('toast', t); }
    function dialog(nombre, texto, opciones) {
      if (typeof ui.dialog !== 'function') return Promise.resolve(0);
      try { return Promise.resolve(ui.dialog(nombre, texto, opciones)).then(function (r) { return r || 0; }); }
      catch (e) { return Promise.resolve(0); }
    }
    async function talk(nombre, lineas) { for (var i = 0; i < lineas.length; i++) await dialog(nombre, lineas[i]); }
    function minigame(tipo, opts) {
      if (typeof ui.minigame !== 'function') return Promise.resolve(true);
      try { return Promise.resolve(ui.minigame(tipo, opts)).then(function (r) { return !!r; }); }
      catch (e) { return Promise.resolve(false); }
    }
    function setTool(n) { state.tool = n; call('setTool', n); }
    function ud(id) { var s = spots[id]; return s && s.obj && s.obj.userData ? s.obj.userData : null; }
    function udCall(id, fn, arg) {
      var u = ud(id);
      if (u && typeof u[fn] === 'function') { try { u[fn](arg); } catch (e) { console.warn('[Missions]', id, fn, e); } }
    }
    function addMoney(n) { state.money = Math.max(0, state.money + n); call('setMoney', state.money); }
    function addXp(n) {
      state.xp += n;
      state.level = 1 + Math.floor(state.xp / 100);
      call('setLevel', state.level, (state.xp % 100) / 100);
    }

    // ---------- modelo eléctrico ----------
    function lineOn(house, i) {
      var b = state.breakers[house];
      return !!(b && b[0] && b[1] && b[2 + i]);
    }
    function allOn(house) { var b = state.breakers[house]; return !!b && b.every(Boolean); }

    function refresh() {
      Object.keys(LINEAS).forEach(function (h) {
        state.power[h] = { lineas: [0, 1, 2, 3].map(function (i) { return lineOn(h, i); }) };
        udCall(CUADRO[h], 'setBreakers', state.breakers[h].slice());
      });
      Object.keys(OBJ_LINE).forEach(function (id) {
        var h = OBJ_LINE[id][0], l = OBJ_LINE[id][1];
        var br = !!state.broken[id];
        var tension = lineOn(h, l);
        udCall(id, 'setBroken', br);
        if (id === 'c1_interruptor') udCall(id, 'setOn', state.switchOn);
        else if (id === 'c1_lampara') udCall(id, 'setOn', tension && !br && state.switchOn);
        else udCall(id, 'setOn', tension && !br);
      });
      var s3 = spots.c3_enchufe;
      if (s3 && s3.obj) s3.obj.visible = !!state.installed.c3_enchufe;
      FAROLAS.forEach(function (id) {
        var br = !!state.broken[id];
        udCall(id, 'setBroken', br);
        udCall(id, 'setOn', (state.night || state.streetTest) && !br);
      });
    }

    function setNight(n) {
      if (state.night === n) return;
      state.night = n;
      if (typeof world.setNight === 'function') { try { world.setNight(n); } catch (e) { console.warn(e); } }
    }

    // Estado del barrio al EMPEZAR la misión i (se asume que las anteriores están hechas)
    function setupWorld(i) {
      Object.keys(LINEAS).forEach(function (h) { state.breakers[h] = [true, true, true, true, true, true]; });
      state.broken = {};
      state.switchOn = true;
      state.streetTest = false;
      state.inv = {};
      state.installed.c3_enchufe = i >= 6;
      setNight(i >= 6);
      if (i === 1) state.broken.c1_lampara = true;
      if (i === 2) { state.breakers.casa2 = [true, false, true, true, true, true]; state.broken.c2_enchufe = true; }
      if (i === 3) state.broken.c1_enchufe = true;
      if (i === 4) { state.streetTest = true; state.broken.farola2 = true; state.broken.farola4 = true; }
      if (i === 6) {
        state.breakers.casa1 = [false, false, true, true, true, true];
        state.breakers.casa2 = [true, false, true, true, true, true];
        state.breakers.casa3 = [true, false, true, true, true, true];
        state.broken.farola3 = true;
      }
      refresh();
    }

    // ---------- acciones reutilizables ----------
    function shock(consejo) {
      state.shocks++;
      call('flash', '#66ccff');
      sfx('zap');
      addMoney(-20);
      toast('¡Calambrazo! −20 €. ' + consejo);
    }

    // Comprueba la regla de seguridad antes de tocar un objeto con línea. true = hay peligro (y ya te ha dado)
    function peligro(id) {
      var ol = OBJ_LINE[id];
      if (!ol) return false;
      if (lineOn(ol[0], ol[1])) {
        shock('Antes de tocar nada, baja el PIA de «' + LINEAS[ol[0]][ol[1]] + '» en el cuadro.');
        return true;
      }
      return false;
    }

    async function cuadro(house, modo, idx) {
      setTool('destornillador');
      sfx('click');
      var opts = { modo: modo, lineas: LINEAS[house].slice() };
      if (modo === 'buscar') opts.averiada = idx;
      if (modo === 'cortar') opts.cortar = idx;
      var ok = await minigame('cuadro', opts);
      if (!ok) { toast('Cierras el cuadro sin terminar.'); return false; }
      var b = ui.lastBreakers;
      if (!b || b.length !== 6) {
        b = [true, true, true, true, true, true];
        if (modo === 'buscar' || modo === 'cortar') b[2 + idx] = false;
      }
      b = b.map(Boolean);
      // física del diferencial: con la línea averiada subida, salta
      if (house === 'casa2' && state.broken.c2_enchufe && b[3]) b[1] = false;
      state.breakers[house] = b;
      sfx('breaker');
      refresh();
      return true;
    }

    async function medir(v) {
      setTool('polimetro');
      var ok = await minigame('polimetro', { voltaje: v });
      if (!ok) toast('Esa lectura no cuadra. Vuelve a medir con calma.');
      return ok;
    }

    async function cablear(tool) {
      setTool(tool || 'destornillador');
      var ok = await minigame('cables', { bornes: ['L', 'N', '⏚'] });
      if (!ok) { sfx('spark'); toast('Fase marrón, neutro azul, tierra verde-amarilla. ¡Otra vez!'); }
      return ok;
    }

    async function cambiarBombilla() {
      setTool('bombilla');
      var ok = await minigame('bombilla', {});
      if (!ok) toast('La bombilla se queda a medio enroscar.');
      return ok;
    }

    async function farolaLampara(id) {
      var r = await dialog('Farola', 'La lámpara del farol sigue recibiendo tensión. ¿Qué haces primero?',
        ['Subo y la cambio directamente', 'Abro la portezuela del poste y quito el fusible']);
      if (r !== 1) { shock('En las farolas, quita antes el fusible de la portezuela del poste.'); return false; }
      sfx('breaker');
      toast('Fusible fuera. Ahora sí, sin tensión.');
      var ok = await cambiarBombilla();
      if (ok) { state.broken[id] = false; refresh(); sfx('success'); toast('Fusible en su sitio y farol encendido.'); }
      return ok;
    }

    function coger(item, texto, tool) {
      return async function () {
        sfx('click');
        state.inv[item] = true;
        if (tool) setTool(tool);
        toast(texto);
        return true;
      };
    }

    // ---------- definición de misiones ----------
    // step: {texto, spot, prompt, act:async()->bool, req:[índices], auto:()->bool, near:{house|x,z, r}}
    function def() {
      var houses = world.houses || {};
      return [
        { // 1
          titulo: 'Primer día', cliente: 'Doña Carmen', euros: 20, xp: 50,
          intro: async function () {
            await dialog('Teléfono', '¡Riiing! ¿Electricidad Voltio? Soy Carmen, la del número 3, la de los geranios. Me ha dado tu número la Puri, la de la mercería, que dice que eres muy apañado. Pásate cuando puedas, hijo, que tengo una cosilla. ¡Y no corras con la furgoneta!');
          },
          steps: [
            { texto: 'Coger la caja de herramientas de la furgoneta', spot: 'furgo', prompt: 'E · Coger la caja de herramientas',
              act: coger('caja', 'Caja de herramientas lista: destornillador, polímetro y alicates.', 'destornillador') },
            { texto: 'Ir a casa de Doña Carmen', near: { house: 'casa1', r: 3 }, spot: null },
            { texto: 'Hablar con Doña Carmen', spot: 'vecino_carmen', prompt: 'E · Hablar con Doña Carmen',
              act: async function () {
                await talk('Doña Carmen', [
                  '¡Ay, qué joven eres! Pasa, pasa, no te quedes en la puerta que entra el fresco. ¿Quieres una magdalena? Son de ayer, pero están buenísimas.',
                  'Mira, lo que te quería decir… ¿ves el cuadro ese de las palanquitas, junto a la entrada? Mi Antonio, que en gloria esté, siempre decía «Carmen, eso no se toca». Y yo, ni tocarlo.',
                  'Bueno, pues ahí lo tienes. Arriba está el general, luego el diferencial, que es el que salta si hay una derivación, y luego los PIAs, uno por línea. Eso me lo explicó el nieto, ¿eh?, que yo no sé ni lo que digo.'
                ]);
                return true;
              } }
          ]
        },
        { // 2
          titulo: 'Se ha fundido', cliente: 'Doña Carmen', euros: 40, xp: 80,
          intro: async function () {
            await dialog('Doña Carmen', 'Y ya que estás aquí… La lámpara del salón hizo «¡plof!» anoche y se quedó a oscuras. Estuve viendo el concurso con una vela, como en la posguerra. ¿Me la cambias?');
          },
          steps: [
            { texto: 'Coger una bombilla LED en la furgoneta', spot: 'furgo', prompt: 'E · Coger una bombilla LED', req: [],
              act: coger('bombilla', 'Bombilla LED E27 de 9 W en el bolsillo.', 'bombilla') },
            { texto: 'Bajar el PIA de «Alumbrado» en el cuadro', spot: 'c1_cuadro', prompt: 'E · Abrir el cuadro', req: [],
              act: async function () { await cuadro('casa1', 'cortar', 0); return !lineOn('casa1', 0); },
              auto: function () { return !lineOn('casa1', 0); } },
            { texto: 'Cambiar la bombilla fundida', spot: 'c1_lampara', prompt: 'E · Cambiar la bombilla', req: [0],
              act: async function () {
                if (peligro('c1_lampara')) return false;
                var ok = await cambiarBombilla();
                if (ok) { state.broken.c1_lampara = false; refresh(); toast('Bombilla nueva enroscada.'); }
                return ok;
              } },
            { texto: 'Volver a subir el PIA en el cuadro', spot: 'c1_cuadro', prompt: 'E · Dar la luz en el cuadro', req: [1, 2],
              act: async function () { await cuadro('casa1', 'rearmar'); return allOn('casa1'); },
              auto: function () { return allOn('casa1'); } },
            { texto: 'Probar el interruptor', spot: 'c1_interruptor', prompt: 'E · Pulsar el interruptor', req: [3],
              act: async function () {
                sfx('click');
                state.switchOn = false; refresh();
                await new Promise(function (r) { setTimeout(r, 250); });
                sfx('click');
                state.switchOn = true; refresh();
                toast('¡Clic! Y se hizo la luz.');
                return true;
              } },
            { texto: 'Avisar a Doña Carmen', spot: 'vecino_carmen', prompt: 'E · Hablar con Doña Carmen', req: [4],
              act: async function () {
                await talk('Doña Carmen', [
                  '¡Huy, qué luz! Si se ven hasta las pelusas de debajo del sofá. Eso no lo mires, ¿eh?',
                  'Toma, hijo, y no me digas que no. Y llévate una magdalena para el camino.'
                ]);
                return true;
              } }
          ]
        },
        { // 3
          titulo: 'Saltan los plomos', cliente: 'Paco (Bar Paco)', euros: 80, xp: 120,
          intro: async function () {
            await dialog('Teléfono', '¿Voltio? ¡Soy Paco, el del bar! Oye, que me salta todo, que tengo la barra llena y sin cafetera. ¡Sin cafetera, chaval! Vente YA, que se me van a la competencia.');
          },
          steps: [
            { texto: 'Hablar con Paco en el bar', spot: 'vecino_paco', prompt: 'E · Hablar con Paco',
              act: async function () {
                await talk('Paco', [
                  '¡Por fin! Mira: subo la palanca esa y ¡pum!, otra vez abajo. Y yo con veinte cafés pendientes.',
                  'El cuadro está detrás de la barra. Tú haz lo tuyo, que yo voy sirviendo cañas, que eso no necesita luz.'
                ]);
                return true;
              } },
            { texto: 'Encontrar la línea averiada en el cuadro', spot: 'c2_cuadro', prompt: 'E · Buscar la avería en el cuadro', req: [0],
              act: async function () {
                await cuadro('casa2', 'buscar', 1);
                var b = state.breakers.casa2;
                var ok = b[0] && b[1] && !b[3] && b[2] && b[4] && b[5];
                if (ok) toast('Es la línea de la cafetera: el diferencial salta por su enchufe.');
                else toast('Algo no cuadra: deja bajada la línea averiada y el resto arriba.');
                return ok;
              } },
            { texto: 'Coger una base de enchufe en la furgoneta', spot: 'furgo', prompt: 'E · Coger una base de enchufe', req: [0],
              act: coger('enchufe', 'Base schuko de 16 A en la mano.', 'destornillador') },
            { texto: 'Cambiar el enchufe quemado de la cafetera', spot: 'c2_enchufe', prompt: 'E · Cambiar el enchufe quemado', req: [1, 2],
              act: async function () {
                if (peligro('c2_enchufe')) return false;
                var ok = await cablear('destornillador');
                if (ok) { state.broken.c2_enchufe = false; refresh(); toast('Enchufe nuevo bien conectado.'); }
                return ok;
              } },
            { texto: 'Rearmar el cuadro del bar', spot: 'c2_cuadro', prompt: 'E · Rearmar el cuadro', req: [3],
              act: async function () { await cuadro('casa2', 'rearmar'); return allOn('casa2'); } },
            { texto: 'Decirle a Paco que ya está', spot: 'vecino_paco', prompt: 'E · Hablar con Paco', req: [4],
              act: async function () {
                await talk('Paco', [
                  '¡Ese ruidito! ¡Esa cafetera rugiendo! Me has salvado la mañana, chaval.',
                  'Toma, cóbrate. Y el café, invita la casa… otro día, que ahora no doy abasto.'
                ]);
                return true;
              } }
          ]
        },
        { // 4
          titulo: 'Enchufe chamuscado', cliente: 'Doña Carmen', euros: 60, xp: 100,
          intro: async function () {
            await dialog('Teléfono', '¿Hijo? Soy Carmen otra vez. Oye, que el enchufe del salón huele a chamusquina y está negro negro. Enchufé la estufa, la plancha y la radio a la vez… bueno, con un ladrón. ¿Eso es malo?');
          },
          steps: [
            { texto: 'Hablar con Doña Carmen', spot: 'vecino_carmen', prompt: 'E · Hablar con Doña Carmen',
              act: async function () {
                await talk('Doña Carmen', [
                  'Mira, mira qué negro. Parece la sartén de las migas.',
                  'Yo ya no enchufo nada ahí, ¿eh? Aunque la radio la echo de menos, que a estas horas ponen coplas.'
                ]);
                await dialog('Consejo', 'Un ladrón con estufa y plancha a la vez supera los 16 A del enchufe: se calienta y se quema. Antes de tocarlo: baja el PIA de «Enchufes».');
                return true;
              } },
            { texto: 'Coger una base de enchufe en la furgoneta', spot: 'furgo', prompt: 'E · Coger una base de enchufe', req: [0],
              act: coger('enchufe', 'Base schuko nueva en la mano.', 'destornillador') },
            { texto: 'Bajar el PIA de «Enchufes» en el cuadro', spot: 'c1_cuadro', prompt: 'E · Abrir el cuadro', req: [0],
              act: async function () { await cuadro('casa1', 'cortar', 1); return !lineOn('casa1', 1); },
              auto: function () { return !lineOn('casa1', 1); } },
            { texto: 'Cambiar el enchufe chamuscado', spot: 'c1_enchufe', prompt: 'E · Cambiar el enchufe', req: [1],
              act: async function () {
                if (peligro('c1_enchufe')) return false;
                var ok = await cablear('destornillador');
                if (ok) { state.broken.c1_enchufe = false; refresh(); toast('Enchufe nuevo atornillado.'); }
                return ok;
              } },
            { texto: 'Volver a dar corriente en el cuadro', spot: 'c1_cuadro', prompt: 'E · Rearmar el cuadro', req: [2, 3],
              act: async function () { await cuadro('casa1', 'rearmar'); return allOn('casa1'); },
              auto: function () { return allOn('casa1'); } },
            { texto: 'Comprobar el enchufe con el polímetro', spot: 'c1_enchufe', prompt: 'E · Medir con el polímetro', req: [4],
              act: async function () { var ok = await medir(230); if (ok) toast('230 V: perfecto.'); return ok; } },
            { texto: 'Avisar a Doña Carmen', spot: 'vecino_carmen', prompt: 'E · Hablar con Doña Carmen', req: [5],
              act: async function () {
                await talk('Doña Carmen', [
                  '¡Qué blanquito ha quedado! Y ya no huele. Bueno, huele a lentejas, pero eso es mío.',
                  'Prometo no volver a usar el ladrón ese. Bueno… casi nunca. Toma, para ti.'
                ]);
                return true;
              } }
          ]
        },
        { // 5
          titulo: 'Farolas del barrio', cliente: 'Ayuntamiento', euros: 120, xp: 150,
          intro: async function () {
            await talk('Teléfono', [
              'Buenos días, le llamo del Ayuntamiento, Servicio de Alumbrado Público. Nos han dado muy buenas referencias suyas en el barrio de San Ramón.',
              'Hay varias farolas de la calle que no encienden. Hemos dado tensión de prueba a la línea: mida las cuatro con el polímetro y repare las que fallen. Gracias, y cuidado ahí fuera.'
            ]);
          },
          steps: [
            { texto: 'Medir la farola 1', spot: 'farola1', prompt: 'E · Medir la farola con el polímetro', req: [],
              act: async function () { var ok = await medir(230); if (ok) toast('Farola 1: tensión correcta y encendida. Bien.'); return ok; } },
            { texto: 'Medir la farola 2', spot: 'farola2', prompt: 'E · Medir la farola con el polímetro', req: [],
              act: async function () { var ok = await medir(0); if (ok) toast('Farola 2: 0 V. No le llega corriente: empalme cortado en la arqueta.'); return ok; } },
            { texto: 'Medir la farola 3', spot: 'farola3', prompt: 'E · Medir la farola con el polímetro', req: [],
              act: async function () { var ok = await medir(230); if (ok) toast('Farola 3: todo en orden.'); return ok; } },
            { texto: 'Medir la farola 4', spot: 'farola4', prompt: 'E · Medir la farola con el polímetro', req: [],
              act: async function () { var ok = await medir(230); if (ok) toast('Farola 4: llega tensión pero no luce. Lámpara fundida.'); return ok; } },
            { texto: 'Reparar el empalme de la farola 2', spot: 'farola2', prompt: 'E · Rehacer el empalme', req: [1],
              act: async function () {
                var ok = await cablear('alicates');
                if (ok) { state.broken.farola2 = false; refresh(); toast('Empalme nuevo con su bornera. ¡Farola 2 encendida!'); }
                return ok;
              } },
            { texto: 'Cambiar la lámpara de la farola 4', spot: 'farola4', prompt: 'E · Cambiar la lámpara del farol', req: [3],
              act: async function () { return farolaLampara('farola4'); } },
            { texto: 'Avisar al Ayuntamiento desde la furgoneta', spot: 'furgo', prompt: 'E · Llamar al Ayuntamiento', req: [0, 2, 4, 5],
              act: async function () {
                await dialog('Teléfono', 'Recibido: farola 2 empalme rehecho y farola 4 lámpara nueva. Quitamos la tensión de prueba. Le enviamos el pago esta semana… o la que viene. Ya sabe cómo es esto.');
                state.streetTest = false; refresh();
                return true;
              } }
          ]
        },
        { // 6
          titulo: 'El taller de Manolo', cliente: 'Manolo (Taller mecánico)', euros: 100, xp: 130,
          intro: async function () {
            await dialog('Teléfono', '¡Eh, figura! Soy Manolo, el del taller. Me he comprado un compresor nuevo que es una bestia y no tengo dónde enchufarlo. ¿Me pones un enchufe? Pago en metálico… y en chistes.');
          },
          steps: [
            { texto: 'Hablar con Manolo en el taller', spot: 'vecino_manolo', prompt: 'E · Hablar con Manolo',
              act: async function () {
                await talk('Manolo', [
                  'Mira qué maravilla de compresor. Hincha una rueda en lo que tardas en decir «neumático».',
                  'Lo quiero ahí, junto al banco. El cable ya está tirado desde el cuadro, solo falta la base. Y oye: ¿sabes cuál es el colmo de un electricista? ¡Que su mujer se llame Luz y sus hijos le sigan la corriente! ¡Ja!'
                ]);
                return true;
              } },
            { texto: 'Coger base de 16 A y cable en la furgoneta', spot: 'furgo', prompt: 'E · Coger base y cable', req: [0],
              act: coger('enchufe', 'Base schuko de 16 A, caja y un trozo de manguera de 2,5 mm².', 'destornillador') },
            { texto: 'Bajar el PIA de «Compresor» en el cuadro', spot: 'c3_cuadro', prompt: 'E · Abrir el cuadro', req: [0],
              act: async function () { await cuadro('casa3', 'cortar', 2); return !lineOn('casa3', 2); },
              auto: function () { return !lineOn('casa3', 2); } },
            { texto: 'Cablear el enchufe nuevo', spot: 'c3_enchufe', prompt: 'E · Instalar el enchufe nuevo', req: [1],
              act: async function () {
                if (lineOn('casa3', 2)) { shock('El cable que sale de la caja ya tiene tensión: baja el PIA de «Compresor».'); return false; }
                var ok = await cablear('destornillador');
                if (ok) { state.installed.c3_enchufe = true; refresh(); toast('Base instalada y atornillada a la pared.'); }
                return ok;
              } },
            { texto: 'Rearmar el cuadro del taller', spot: 'c3_cuadro', prompt: 'E · Rearmar el cuadro', req: [2, 3],
              act: async function () { await cuadro('casa3', 'rearmar'); return allOn('casa3'); },
              auto: function () { return allOn('casa3'); } },
            { texto: 'Probar el enchufe con el polímetro', spot: 'c3_enchufe', prompt: 'E · Medir con el polímetro', req: [4],
              act: async function () { var ok = await medir(230); if (ok) toast('230 V. Listo para el compresor.'); return ok; } },
            { texto: 'Avisar a Manolo', spot: 'vecino_manolo', prompt: 'E · Hablar con Manolo', req: [5],
              act: async function () {
                await talk('Manolo', [
                  '¡Brrrrum! ¿Oyes eso? Música celestial. Eres un crack.',
                  'Aquí tienes lo tuyo. Y un chiste gratis: ¿qué hace una bombilla en el gimnasio? ¡Watts! ¡Ja, ja! Vale, ese era malo.'
                ]);
                return true;
              } }
          ]
        },
        { // 7
          titulo: 'Noche de tormenta', cliente: 'Barrio de San Ramón', euros: 200, xp: 250,
          intro: async function () {
            setNight(true);
            sfx('zap');
            call('flash', '#ffffff');
            await talk('Teléfono', [
              '¿Voltio? Le llamo del Ayuntamiento. La tormenta ha dejado medio San Ramón a oscuras: un rayo ha caído cerca y han saltado los diferenciales de todo el barrio.',
              'Rearme los cuadros de Carmen, del bar y del taller, y revise la farola 3, que se ha quedado apagada. Cuando acabe, vuelva a la furgoneta. ¡Y no se moje los pies!'
            ]);
          },
          steps: [
            { texto: 'Rearmar el cuadro de Doña Carmen', spot: 'c1_cuadro', prompt: 'E · Rearmar el cuadro', req: [],
              act: async function () { await cuadro('casa1', 'rearmar'); return allOn('casa1'); },
              auto: function () { return allOn('casa1'); } },
            { texto: 'Rearmar el cuadro del Bar Paco', spot: 'c2_cuadro', prompt: 'E · Rearmar el cuadro', req: [],
              act: async function () { await cuadro('casa2', 'rearmar'); return allOn('casa2'); },
              auto: function () { return allOn('casa2'); } },
            { texto: 'Rearmar el cuadro del taller de Manolo', spot: 'c3_cuadro', prompt: 'E · Rearmar el cuadro', req: [],
              act: async function () { await cuadro('casa3', 'rearmar'); return allOn('casa3'); },
              auto: function () { return allOn('casa3'); } },
            { texto: 'Medir la farola 3', spot: 'farola3', prompt: 'E · Medir la farola con el polímetro', req: [],
              act: async function () { var ok = await medir(230); if (ok) toast('Llega tensión: el rayo ha reventado la lámpara.'); return ok; } },
            { texto: 'Cambiar la lámpara de la farola 3', spot: 'farola3', prompt: 'E · Cambiar la lámpara del farol', req: [3],
              act: async function () { return farolaLampara('farola3'); } },
            { texto: 'Volver a la furgoneta', spot: 'furgo', prompt: 'E · Dar el aviso de fin', req: [0, 1, 2, 4],
              act: async function () {
                await dialog('Teléfono', 'Confirmado: el barrio de San Ramón vuelve a tener luz. Buen trabajo, de verdad.');
                return true;
              } }
          ]
        }
      ].map(function (m) {
        m.steps.forEach(function (s, i) {
          s.done = false;
          if (!s.req) s.req = i > 0 ? [i - 1] : [];
          if (s.near && s.near.house) {
            var h = houses[s.near.house];
            if (h && h.door) { s.near.x = h.door.x; s.near.z = h.door.z; }
            else {
              var sp = spots.vecino_carmen || spots.c1_cuadro;
              if (sp) { s.near.x = sp.x; s.near.z = sp.z; } else s.near.skip = true;
            }
          }
        });
        return m;
      });
    }

    // ---------- motor de pasos ----------
    function active(s) {
      if (!cur || s.done) return false;
      return s.req.every(function (j) { return cur.steps[j] && cur.steps[j].done; });
    }
    function stepFor(spotId) {
      if (!cur) return null;
      for (var i = 0; i < cur.steps.length; i++) {
        var s = cur.steps[i];
        if (s.spot === spotId && s.act && active(s)) return s;
      }
      return null;
    }
    function pushMission() {
      if (finished) {
        call('setMission', {
          titulo: '¡Barrio iluminado!', cliente: 'Barrio de San Ramón',
          pasos: [{ texto: 'Las 7 misiones completadas', hecho: true },
                  { texto: 'Nota del Ayuntamiento: ' + nota() + '/10', hecho: true },
                  { texto: 'Pasea por el barrio y charla con los vecinos', hecho: false }]
        });
        return;
      }
      if (!cur) return;
      call('setMission', {
        titulo: (state.missionIndex + 1) + '. ' + cur.titulo,
        cliente: cur.cliente,
        pasos: cur.steps.map(function (s) { return { texto: s.texto, hecho: !!s.done }; })
      });
    }
    function nota() { return Math.max(5, 10 - state.shocks); }

    function markDone(s) {
      if (s.done) return;
      s.done = true;
      sfx('click');
      pushMission();
    }
    // Pasos que se cumplen solos al darse una condición (p. ej. línea cortada)
    function checkAuto() {
      if (!cur) return;
      var changed = true;
      while (changed) {
        changed = false;
        cur.steps.forEach(function (s) {
          if (s.auto && active(s) && s.auto()) { s.done = true; changed = true; }
        });
      }
      pushMission();
    }
    function allDone() { return !!cur && cur.steps.every(function (s) { return s.done; }); }

    async function completeMission() {
      var m = cur;
      sfx('success');
      if (typeof ui.missionComplete === 'function') {
        try { await ui.missionComplete(m.titulo, m.euros, m.xp); } catch (e) {}
      }
      addMoney(m.euros);
      addXp(m.xp);
      state.missionIndex++;
      save();
      await beginMission(state.missionIndex, false);
    }

    async function beginMission(i, fromLoad) {
      if (i >= missions.length) { await finale(fromLoad); return; }
      setupWorld(i);
      cur = missions[i];
      cur.steps.forEach(function (s) { s.done = false; });
      state.missionIndex = i;
      pushMission();
      if (cur.intro) await cur.intro();
      checkAuto();
      pushMission();
    }

    async function finale(fromLoad) {
      cur = null;
      finished = true;
      setupWorld(7);
      setNight(true);
      state.missionIndex = missions.length;
      refresh();
      if (!fromLoad) {
        await talk('Doña Carmen', ['¡Hijo! ¡Que ha vuelto la luz a todo el barrio! Te he hecho una tortilla, y no se hable más.']);
        await talk('Paco', ['¡La cafetera vuelve a rugir! Mañana café gratis. Esta vez va en serio.']);
        await talk('Manolo', ['¿Sabes qué le dijo el barrio al electricista? ¡Gracias por iluminarnos! … Vale, ese no tenía gracia, pero es verdad.']);
        await dialog('Teléfono', 'Ayuntamiento de nuevo. Le otorgamos el título de Electricista Oficial del Barrio de San Ramón. Nota: ' + nota() + '/10' +
          (state.shocks ? ' (descontamos ' + state.shocks + ' punto' + (state.shocks > 1 ? 's' : '') + ' por calambrazos: ¡corte siempre antes!).' : '. ¡Ni un solo calambrazo, de libro!'));
        save();
      }
      pushMission();
    }

    function save() {
      try {
        if (typeof localStorage === 'undefined') return;
        localStorage.setItem(SAVE_KEY, JSON.stringify({ money: state.money, xp: state.xp, missionIndex: state.missionIndex, shocks: state.shocks }));
      } catch (e) {}
    }
    function load() {
      try {
        if (typeof localStorage === 'undefined') return null;
        var d = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
        if (d && typeof d.missionIndex === 'number') return d;
      } catch (e) {}
      return null;
    }
    function clearSave() { try { if (typeof localStorage !== 'undefined') localStorage.removeItem(SAVE_KEY); } catch (e) {} }

    async function runBusy(fn) {
      if (busy) return;
      busy = true;
      try { await fn(); } catch (e) { console.error('[Missions]', e); }
      finally { busy = false; }
    }

    // ---------- API pública ----------
    this.start = function () {
      missions = def();
      setupWorld(0);
      call('setMoney', state.money);
      call('setLevel', state.level, 0);
      call('setTool', state.tool);
      return runBusy(async function () {
        var d = load();
        if (d && d.missionIndex > 0) {
          var r = await dialog('Voltio', 'Hay una partida guardada (misión ' + Math.min(d.missionIndex + 1, missions.length) + ', ' + (d.money | 0) + ' €). ¿Continuar partida?', ['Continuar', 'Empezar de cero']);
          if (r === 0) {
            state.money = d.money | 0; state.xp = d.xp | 0; state.shocks = d.shocks | 0;
            state.level = 1 + Math.floor(state.xp / 100);
            call('setMoney', state.money);
            call('setLevel', state.level, (state.xp % 100) / 100);
            setTool('destornillador');
            await beginMission(Math.min(d.missionIndex, missions.length), true);
            return;
          }
          clearSave();
        }
        await beginMission(0, false);
      });
    };

    this.promptFor = function (spotId) {
      if (busy) return null;
      var s = stepFor(spotId);
      if (s) return s.prompt || 'E · Interactuar';
      if (VECINOS[spotId]) return 'E · Hablar con ' + VECINOS[spotId];
      return null;
    };

    this.interact = function (spotId) {
      if (busy) return;
      if (typeof ui.isBusy === 'function' && ui.isBusy()) return;
      var s = stepFor(spotId);
      if (!s && !VECINOS[spotId]) return;
      runBusy(async function () {
        if (s) {
          var ok = await s.act();
          if (ok) markDone(s);
          checkAuto();
          if (allDone()) await completeMission();
        } else {
          var lineas = CHARLA[spotId] || ['¡Hola!'];
          if (finished) lineas = ['¡Gracias por todo, electricista! Esta calle brilla como nunca.'];
          await dialog(VECINOS[spotId], rnd(lineas));
        }
      });
    };

    this.update = function (dt, player) {
      time += dt || 0;
      ['vecino_carmen', 'vecino_paco', 'vecino_manolo'].forEach(function (id) { udCall(id, 'animate', time); });
      if (busy || !cur || !player) return;
      var any = false;
      cur.steps.forEach(function (s) {
        if (!s.near || !active(s)) return;
        if (s.near.skip) { s.done = true; any = true; return; }
        var dx = player.x - s.near.x, dz = player.z - s.near.z;
        if (dx * dx + dz * dz < s.near.r * s.near.r) { s.done = true; any = true; toast('Has llegado.'); }
      });
      if (any) {
        sfx('click');
        checkAuto();
        if (allDone()) runBusy(completeMission);
      }
    };

    this.isBusy = function () { return busy; };
    this._debug = { lineOn: lineOn, missions: function () { return missions; }, current: function () { return cur; } };
  }

  window.Missions = Missions;
})();
