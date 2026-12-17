// Voltio — El electricista del barrio · ext/misiones2.js (agente MISIONES 2, equipo «Claude 2»)
// Misiones 8 a 12 en el Polígono La Estrella (barrio 2). Empiezan cuando las 7 de base están completas.
// Usa los spots b2_* de ext/barrio2.js; si todavía no existen, espera. Progreso propio en localStorage «voltio-save-2».
(function () {
  'use strict';

  var SAVE = 'voltio-save-2', SAVE_BASE = 'voltio-save';
  var BASE = 7;                      // misiones de missions.js
  var PRIMERA = 8, ULTIMA = 12;

  var ctx = null, ui = null, ms = null;
  var busy = false, cur = null, arrancado = false, espera = 0, avisado = false, panel = null;

  // Estado público: missionIndex va de 8 a 12 (el número que ve el jugador)
  var state = { missionIndex: PRIMERA, activa: false, terminado: false, calambres: 0 };

  // Cuadros del polígono: [IGA, DIF, PIA1..PIA4]
  var LINEAS = {
    b2_nave_cuadro: ['Torno', 'Soldadura', 'Compresor', 'Alumbrado'],
    b2_inversor: ['Alterna AC', 'Placas 1', 'Placas 2', 'Vigilancia'],
    b2_colegio_cuadro: ['Patio', 'Aulas', 'Comedor', 'Gimnasio'],
    b2_gasolinera_cuadro: ['Alumbrado', 'Surtidores', 'Tienda', 'Recarga']
  };
  var RECARGA = 3, PATIO = 0, SURTIDORES = 1;
  var FAROLAS = ['b2_colegio_farola1', 'b2_colegio_farola2', 'b2_colegio_farola3'];
  var VECINOS = {
    b2_vecino_encargado: 'Ramiro', b2_vecino_lucia: 'Lucía',
    b2_vecino_directora: 'Doña Pilar', b2_vecino_gasolinero: 'Fermín'
  };
  var CHARLA = {
    b2_vecino_encargado: [
      'En esta nave se oye todo menos el silencio. Y cuando se oye el silencio, malo: es que ha saltado el general.',
      'Yo distingo las máquinas por el ruido. La soldadora hace «fsss» y mi cuñado, «ay».',
      'Trifásica, chaval. Tres fases: marrón, negra y gris. Como mis tres corbatas.'
    ],
    b2_vecino_lucia: [
      'El mes pasado la factura me salió a cuatro euros. La he enmarcado.',
      'Mi gato duerme debajo del inversor. Dice que es el sitio más calentito de la casa.',
      'En cuanto sale una nube miro la aplicación. Es peor que las redes sociales.'
    ],
    b2_vecino_directora: [
      'Doscientos cuarenta niños y un solo enchufe en la sala de profesores. Imagine las colas.',
      'Si encuentra una pelota en el tejado, no es nuestra. Si encuentra siete, sí.',
      'Los de tercero quieren ser electricistas. Los de cuarto, futbolistas.'
    ],
    b2_vecino_gasolinero: [
      'Aquí no se fuma, no se usa el móvil junto al surtidor y no se cuentan chistes malos. Bueno, lo último sí.',
      'Antes me preguntaban por el diésel. Ahora me preguntan por los kilovatios. Me estoy reciclando.',
      'El café de la máquina es como la corriente: mejor no tocarlo sin guantes.'
    ]
  };

  var cuadros = {};      // id -> [6 bool]
  var roto = {};         // id -> bool
  var instalado = false; // punto de recarga

  // ---------- utilidades ----------
  function call(name) {
    var f = ui && ui[name];
    if (typeof f !== 'function') return undefined;
    try { return f.apply(ui, Array.prototype.slice.call(arguments, 1)); } catch (e) { console.warn('[misiones2] ui.' + name, e); }
  }
  function sfx(n) { try { if (ui.sfx && ui.sfx[n]) ui.sfx[n](); } catch (e) {} }
  function toast(t) { call('toast', t); }
  function rnd(a) { return a[Math.floor(Math.random() * a.length)]; }
  function pausa(t) { return new Promise(function (r) { setTimeout(r, t); }); }
  function dialog(n, t, o) { return Promise.resolve(call('dialog', n, t, o)).then(function (r) { return r || 0; }); }
  async function talk(n, l) { for (var i = 0; i < l.length; i++) await dialog(n, l[i]); }
  function minigame(tipo, o) { return Promise.resolve(call('minigame', tipo, o)).then(Boolean); }
  function spot(id) {
    var l = (ctx && ctx.world.spots) || [];
    for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i];
    return null;
  }
  function ud(id, fn, arg) {
    var s = spot(id), u = s && s.obj && s.obj.userData;
    if (u && typeof u[fn] === 'function') { try { u[fn](arg); } catch (e) { console.warn('[misiones2]', id, fn, e); } }
  }
  function setTool(n) { ms.state.tool = n; call('setTool', n); }
  function addMoney(n) { ms.state.money = Math.max(0, ms.state.money + n); call('setMoney', ms.state.money); }
  function addXp(n) {
    ms.state.xp += n;
    ms.state.level = 1 + Math.floor(ms.state.xp / 100);
    call('setLevel', ms.state.level, (ms.state.xp % 100) / 100);
  }
  function baseOcupada() { return !!(ms.isBusy && ms.isBusy()); }

  // ---------- partida guardada ----------
  function leer(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function guardar() {
    try {
      localStorage.setItem(SAVE, JSON.stringify({ missionIndex: state.missionIndex, terminado: state.terminado, calambres: state.calambres }));
      // El dinero y la experiencia viven en la partida de base: se ponen al día para que «Continuar» los recupere
      var b = leer(SAVE_BASE);
      if (b && b.missionIndex >= BASE) {
        b.money = ms.state.money; b.xp = ms.state.xp;
        localStorage.setItem(SAVE_BASE, JSON.stringify(b));
      }
    } catch (e) {}
  }
  function borrar() { try { localStorage.removeItem(SAVE); } catch (e) {} }

  // ---------- modelo eléctrico ----------
  function linea(id, i) { var b = cuadros[id]; return !!(b && b[0] && b[1] && b[2 + i]); }
  function refresh() {
    Object.keys(cuadros).forEach(function (id) {
      ud(id, 'setBreakers', cuadros[id].slice());
      ud(id, 'setOn', cuadros[id][0] && cuadros[id][1]);
      ud(id, 'setBroken', !!roto[id]);
    });
    FAROLAS.forEach(function (id) {
      ud(id, 'setBroken', !!roto[id]);
      ud(id, 'setOn', !!ms.state.night && linea('b2_colegio_cuadro', PATIO) && !roto[id]);
    });
    ud('b2_cargador', 'setBroken', false);
    ud('b2_cargador', 'setInstalado', instalado);
    ud('b2_cargador', 'setOn', instalado && linea('b2_gasolinera_cuadro', RECARGA));
  }
  function setNight(n) {
    if (ms.state.night === n) return;
    ms.state.night = n;
    try { if (ctx.world.setNight) ctx.world.setNight(n); } catch (e) { console.warn('[misiones2] setNight', e); }
    ['farola1', 'farola2', 'farola3', 'farola4'].forEach(function (id) { ud(id, 'setOn', n); });
  }
  // Estado del polígono al empezar la misión n (las anteriores se dan por hechas; 13 = todo terminado)
  function preparar(n) {
    Object.keys(LINEAS).forEach(function (id) { cuadros[id] = [true, true, true, true, true, true]; });
    roto = {};
    instalado = n > 10;
    ud('b2_cargador', 'setConectado', false);
    ud('b2_nave_cuadro', 'setFases', n === 8 ? [true, false, false] : null);   // pilotos L1-L2-L3
    if (n === 8) cuadros.b2_nave_cuadro[0] = false;
    if (n <= 9) { cuadros.b2_inversor[0] = cuadros.b2_inversor[2] = false; roto.b2_inversor = true; }
    if (n <= 11) { roto.b2_colegio_farola2 = true; roto.b2_colegio_farola3 = true; }
    if (n === 12) { cuadros.b2_gasolinera_cuadro[2 + SURTIDORES] = false; roto.b2_gasolinera_cuadro = true; }
    setNight(n === 11);
    refresh();
  }

  // ---------- seguridad ----------
  function calambre(euros, consejo) {
    var t = window.VoltioTienda;
    try {
      if (t && typeof t.tiene === 'function' && t.tiene('guantes')) {
        if (typeof t.gastar === 'function') t.gastar('guantes');
        sfx('spark');
        toast('¡Los guantes aislantes te han salvado! Se han estropeado. ' + consejo);
        return;
      }
    } catch (e) { console.warn('[misiones2] guantes', e); }
    state.calambres++;
    call('flash', euros >= 100 ? '#ff9a3c' : '#66ccff');
    sfx('zap');
    addMoney(-euros);
    toast('¡Calambrazo! −' + euros + ' €. ' + consejo);
  }

  // ---------- acciones reutilizables ----------
  async function cuadro(id, modo, idx) {
    setTool('destornillador');
    sfx('click');
    var o = { modo: modo, lineas: LINEAS[id].slice(), estado: cuadros[id].slice() };
    if (modo === 'cortar') o.cortar = idx;
    var ok = await minigame('cuadro', o);
    if (!ok) { toast('Cierras el cuadro sin terminar.'); return false; }
    var b = ui.lastBreakers;
    if (b && b.length === 6) cuadros[id] = b.map(Boolean);
    else if (modo === 'cortar') cuadros[id][2 + idx] = false;
    else cuadros[id] = [true, true, true, true, true, true];
    sfx('breaker');
    refresh();
    return modo === 'cortar' ? !linea(id, idx) : cuadros[id].every(Boolean);
  }
  async function medir(v, punto) {
    setTool('polimetro');
    var ok = await minigame('polimetro', { voltaje: v, punto: punto });
    if (!ok) toast('Esa lectura no cuadra. Vuelve a medir con calma.');
    return ok;
  }
  async function cablear(tool) {
    setTool(tool || 'destornillador');
    var ok = await minigame('cables', { bornes: ['L', 'N', '⏚'] });
    if (!ok) { sfx('spark'); toast('Fase marrón, neutro azul, tierra verde-amarilla. ¡Otra vez!'); }
    return ok;
  }
  function coger(texto, tool) {
    return async function () { sfx('click'); setTool(tool); toast(texto); return true; };
  }

  // ---------- panel de los minijuegos propios ----------
  var CSS = [
    '#m2-panel{position:fixed;inset:0;z-index:36;display:flex;align-items:center;justify-content:center;background:rgba(3,6,14,.7);font-family:Barlow,sans-serif;color:#fff}',
    '#m2-panel .caja{box-sizing:border-box;width:min(760px,96vw);max-height:96vh;overflow:auto;background:rgba(14,22,42,.96);border:2px solid #1f6feb;border-radius:20px;padding:14px 18px;box-shadow:0 24px 70px rgba(0,0,0,.6)}',
    '#m2-panel .cab{display:flex;gap:14px;align-items:flex-start}#m2-panel .cab>div{flex:1}',
    '#m2-panel h2{margin:0;font-family:Bungee,sans-serif;font-weight:400;color:#ffd23f;font-size:24px;line-height:1.1}',
    '#m2-panel p{margin:4px 0 0;font-size:15px;line-height:1.3;opacity:.92}',
    '#m2-panel .salir{font-size:15px;padding:8px 16px}',
    '#m2-panel .msg{min-height:24px;margin-top:10px;font-weight:700;font-size:17px}#m2-panel .bien{color:#3fd17a}#m2-panel .mal{color:#ff5a5a}',
    '#m2-panel .fase{display:flex;align-items:center;gap:10px;margin-top:8px;font-weight:800}',
    '#m2-panel .fase .nom{width:34px;font-family:Bungee,sans-serif;font-weight:400}',
    '#m2-panel .barra{position:relative;flex:1;height:22px;border-radius:7px;background:#3a4660;overflow:hidden}',
    '#m2-panel .barra i{position:absolute;left:0;top:0;bottom:0;box-sizing:border-box;border-right:3px solid #ffd23f;transition:width .2s}',
    '#m2-panel .barra u{position:absolute;top:0;bottom:0;width:3px;background:#ff5a5a}',
    '#m2-panel .fase .amp{width:56px;text-align:right}',
    '#m2-panel .cargas{display:grid;grid-template-columns:repeat(auto-fit,minmax(270px,1fr));gap:6px 20px;margin-top:14px}',
    '#m2-panel .carga{display:flex;align-items:center;gap:6px;font-weight:700;font-size:15px}#m2-panel .carga span{flex:1}',
    '#m2-panel .carga button{cursor:pointer;min-width:42px;padding:7px 0;border-radius:8px;border:2px solid rgba(255,255,255,.22);background:#1b2438;color:#b9c4da;font:800 14px Barlow,sans-serif}',
    '#m2-panel .carga button.si{border-color:#ffd23f;color:#fff}',
    '#m2-panel .pie{display:flex;justify-content:flex-end;margin-top:12px}',
    '#m2-panel .orden{display:flex;flex-direction:column;gap:8px;margin-top:14px}',
    '#m2-panel .orden button{cursor:pointer;display:flex;gap:12px;align-items:center;text-align:left;padding:11px 14px;border-radius:12px;border:2px solid rgba(88,166,255,.35);background:#1b2438;color:#fff;font:700 16px/1.25 Barlow,sans-serif}',
    '#m2-panel .orden button b{flex:0 0 28px;height:28px;border-radius:50%;background:#0a101e;display:flex;align-items:center;justify-content:center;font-family:Bungee,sans-serif;font-weight:400}',
    '#m2-panel .orden button.ok{border-color:#3fd17a;background:#173a2a;cursor:default}#m2-panel .orden button.ok b{background:#3fd17a;color:#0b1220}',
    '#m2-panel .orden button.no{border-color:#ff5a5a}',
    '@media (max-width:700px){#m2-panel h2{font-size:18px}#m2-panel p{font-size:13px}#m2-panel .caja{padding:12px}#m2-panel .orden button{font-size:14px;padding:9px 10px}}'
  ].join('\n');

  function el(tag, cls, txt, padre) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    if (padre) padre.appendChild(e);
    return e;
  }
  // Abre un panel; construir(cuerpo, msg, fin, hecho) monta el contenido. Promete true, false o null (ha salido).
  function abrirPanel(titulo, instr, construir) {
    return new Promise(function (resolve) {
      if (!document.getElementById('m2-css')) el('style', '', CSS, document.head).id = 'm2-css';
      var root = el('div'); root.id = 'm2-panel';
      var caja = el('div', 'caja', null, root);
      var cab = el('div', 'cab', null, caja), tx = el('div', '', null, cab);
      el('h2', '', titulo, tx); el('p', '', instr, tx);
      var salir = el('button', 'btn gris salir', 'Salir', cab);
      var cuerpo = el('div', '', null, caja), m = el('div', 'msg', '', caja);
      var hecho = false;
      function msg(t, c) { m.textContent = t; m.className = 'msg ' + (c || ''); }
      function cerrar(r) {
        panel = null; root.remove();
        if (!ui.isBusy()) document.body.classList.remove('ocupado');
        resolve(r);
      }
      function fin(ok, t) { if (hecho) return; hecho = true; setTimeout(function () { cerrar(ok); }, t || 1400); }
      salir.onclick = function () { if (hecho) return; hecho = true; sfx('click'); cerrar(null); };
      panel = root;
      document.body.classList.add('ocupado');
      document.body.appendChild(root);
      construir(cuerpo, msg, fin, function () { return hecho; });
    });
  }

  // Minijuego: repartir las máquinas de la nave entre las tres fases
  function equilibrarFases() {
    var LIM = 40, DIF = 6, ESCALA = 110;
    var fases = [{ n: 'L1', c: '#8a5a33' }, { n: 'L2', c: '#111111' }, { n: 'L3', c: '#8d949e' }];
    var cargas = [['Soldadura', 20], ['Torno', 18], ['Horno', 16], ['Fresadora', 14], ['Compresor', 12],
      ['Puente grúa', 10], ['Alumbrado', 8], ['Extractor', 6], ['Oficina', 4]].map(function (c) { return { n: c[0], a: c[1], f: 0 }; });
    return abrirPanel('Equilibrar las fases',
      'Todas las máquinas cuelgan de la fase L1. Repártelas entre L1 (marrón), L2 (negra) y L3 (gris): ninguna puede pasar de ' + LIM +
      ' A, y entre la más cargada y la menos cargada no debe haber más de ' + DIF + ' A.',
      function (cuerpo, msg, fin, hecho) {
        var filas = fases.map(function (f) {
          var r = el('div', 'fase', null, cuerpo);
          el('span', 'nom', f.n, r);
          var b = el('div', 'barra', null, r), i = el('i', '', null, b);
          i.style.background = f.c;
          el('u', '', null, b).style.left = (LIM / ESCALA * 100) + '%';
          return { i: i, a: el('span', 'amp', '', r) };
        });
        var g = el('div', 'cargas', null, cuerpo);
        function sumas() { var s = [0, 0, 0]; cargas.forEach(function (c) { s[c.f] += c.a; }); return s; }
        function pintar() {
          sumas().forEach(function (a, k) {
            filas[k].i.style.width = (a / ESCALA * 100) + '%';
            filas[k].a.textContent = a + ' A'; filas[k].a.style.color = a > LIM ? '#ff5a5a' : '#fff';
          });
          cargas.forEach(function (c) {
            c.b.forEach(function (b, k) { b.className = c.f === k ? 'si' : ''; b.style.background = c.f === k ? fases[k].c : ''; });
          });
        }
        cargas.forEach(function (c) {
          var r = el('div', 'carga', null, g);
          el('span', '', c.n + ' · ' + c.a + ' A', r);
          c.b = fases.map(function (f, k) {
            var b = el('button', '', f.n, r);
            b.onclick = function () { if (hecho()) return; c.f = k; sfx('click'); msg(''); pintar(); };
            return b;
          });
        });
        var ok = el('button', 'btn', 'Comprobar reparto', el('div', 'pie', null, cuerpo));
        ok.onclick = function () {
          if (hecho()) return;
          var s = sumas(), max = Math.max.apply(null, s), min = Math.min.apply(null, s);
          if (max > LIM) { sfx('fail'); msg('La fase L' + (s.indexOf(max) + 1) + ' se va a ' + max + ' A: saltaría el general.', 'mal'); return; }
          if (max - min > DIF) { sfx('fail'); msg('No salta, pero está descompensado: ' + (max - min) + ' A de diferencia.', 'mal'); return; }
          sfx('success'); msg('¡Equilibrado! ' + s.join(' / ') + ' A.', 'bien'); fin(true);
        };
        pintar();
      });
  }

  // Minijuego: pulsar los pasos en su orden. true = bien, false = dos fallos, null = ha salido
  function ordenar(titulo, instr, pasos) {
    return abrirPanel(titulo, instr + ' Pulsa los pasos en orden. Con 2 fallos, accidente.', function (cuerpo, msg, fin, hecho) {
      var lista = el('div', 'orden', null, cuerpo), sig = 0, fallos = 0;
      var mezcla = pasos.map(function (t, i) { return { t: t, i: i }; });
      do {
        for (var k = mezcla.length - 1; k > 0; k--) { var j = Math.floor(Math.random() * (k + 1)), x = mezcla[k]; mezcla[k] = mezcla[j]; mezcla[j] = x; }
      } while (mezcla.every(function (p, n) { return p.i === n; }));
      mezcla.forEach(function (p) {
        var b = el('button', '', null, lista), num = el('b', '', '?', b);
        el('span', '', p.t, b);
        b.onclick = function () {
          if (hecho() || p.i < sig) return;
          if (p.i === sig) {
            sig++; b.className = 'ok'; num.textContent = sig; sfx('breaker');
            if (sig === pasos.length) { sfx('success'); msg('¡Orden correcto! Zona segura.', 'bien'); fin(true); }
            else msg('Bien. ¿Y ahora?', 'bien');
            return;
          }
          fallos++; sfx('spark'); b.className = 'no';
          setTimeout(function () { if (b.className === 'no') b.className = ''; }, 600);
          if (fallos >= 2) { msg('Segundo fallo…', 'mal'); fin(false, 700); }
          else msg('Todavía no: falta algo antes. Un fallo más y hay accidente.', 'mal');
        };
      });
    });
  }

  // ---------- definición de las misiones ----------
  // paso: {texto, spot, prompt, act:async()->bool, req:[índices]} o {texto, zona:true}; sin req, depende del anterior
  function ir() { return { texto: 'Ir al Polígono La Estrella (T en la furgoneta)', zona: true }; }
  function hablar(id, texto, lineas) {
    return { texto: texto, spot: id, prompt: 'E · Hablar con ' + VECINOS[id], act: async function () { await talk(VECINOS[id], lineas); return true; } };
  }
  var DEF = {
    8: {
      titulo: 'La nave sin fuerza', cliente: 'Ramiro (nave industrial)', euros: 150, xp: 150,
      intro: function () {
        return talk('Teléfono', [
          'A la mañana siguiente… ¡Riiing! ¿Voltio? Soy Ramiro, encargado de una nave del Polígono La Estrella. Me ha hablado de ti Manolo, el de los chistes.',
          'Me salta el general cada vez que arrancan las máquinas. Coge la furgoneta y vente para acá.'
        ]);
      },
      pasos: function () {
        var C = 'b2_nave_cuadro';
        return [
          ir(),
          hablar('b2_vecino_encargado', 'Hablar con Ramiro en la nave', [
            'Hemos puesto horno y soldadura nuevos y desde entonces, ¡pum!, todo abajo. Tengo a seis personas jugando a las cartas.',
            'El anterior electricista lo enganchó todo «donde había sitio». El cuadro es trifásico, es ese grande de la pared.'
          ]),
          { texto: 'Coger la pinza amperimétrica en la furgoneta', spot: 'b2_furgo', prompt: 'E · Coger la pinza amperimétrica',
            act: coger('Pinza amperimétrica lista: mide el consumo sin cortar el cable.', 'polimetro') },
          { texto: 'Medir el consumo de cada fase', spot: C, prompt: 'E · Medir las tres fases',
            act: async function () {
              setTool('polimetro'); sfx('click');
              await dialog('Pinza amperimétrica', 'Cierras la pinza en cada fase mientras Ramiro arranca las máquinas:\nL1: 108 A  ·  L2: 0 A  ·  L3: 0 A\nEl general es de 40 A por fase. ¡Todo cuelga de la misma!');
              return true;
            } },
          { texto: 'Repartir las máquinas entre las fases', spot: C, prompt: 'E · Repartir las cargas',
            act: async function () {
              var r = await dialog('Cuadro trifásico', 'Hay que cambiar cables de borna. Entre dos fases hay 400 V. ¿Cómo empiezas?',
                ['Los cambio ya, que hay prisa', 'Corto el IGA y compruebo que no hay tensión']);
              if (r !== 1) { calambre(40, 'En trifásica, corta siempre el IGA antes de mover cables.'); return false; }
              cuadros[C] = [false, false, false, false, false, false]; ud(C, 'setFases', null); refresh(); sfx('breaker');
              setTool('destornillador');
              var ok = await equilibrarFases();
              if (!ok) toast('Dejas el reparto a medias.');
              return ok;
            } },
          { texto: 'Rearmar el cuadro de la nave', spot: C, prompt: 'E · Rearmar el cuadro',
            act: async function () { var ok = await cuadro(C, 'rearmar'); if (ok) toast('Fases equilibradas: las máquinas arrancan a la vez.'); return ok; } },
          hablar('b2_vecino_encargado', 'Avisar a Ramiro', [
            '¡Escucha! Torno, horno y soldadura a la vez… ¡y el general ni se inmuta! Se acabó la partida de cartas.',
            'Aquí tienes. Y pásate por la casa de las placas, que Lucía anda preguntando por un electricista.'
          ])
        ];
      }
    },
    9: {
      titulo: 'Sol en el tejado', cliente: 'Lucía (casa solar)', euros: 180, xp: 170,
      intro: function () {
        return dialog('Teléfono', '¡Hola! Soy Lucía, la de las placas solares. Hace un sol de justicia y el inversor está muerto: cero kilovatios. ¡Estoy pagando la luz como una persona normal! ¿Puedes venir?');
      },
      pasos: function () {
        var C = 'b2_inversor';
        return [
          ir(),
          hablar('b2_vecino_lucia', 'Hablar con Lucía', [
            'Las placas están limpias, que las he fregado yo. El problema es el aparato de la pared: el inversor.',
            'Convierte la corriente continua de las placas en alterna para la casa. O eso hacía. Ayer olió a quemado y se apagó.'
          ]),
          { texto: 'Medir la salida del inversor', spot: C, prompt: 'E · Medir la salida de alterna',
            act: async function () { var ok = await medir(0); if (ok) toast('0 V a la salida: la regleta de alterna está quemada.'); return ok; } },
          { texto: 'Coger una regleta nueva en la furgoneta', spot: 'b2_furgo', prompt: 'E · Coger la regleta de alterna',
            act: coger('Regleta nueva y destornillador aislado.', 'destornillador') },
          { texto: 'Desconectar el inversor con seguridad', spot: C, prompt: 'E · Desconectar el inversor',
            act: async function () {
              var r = await ordenar('Desconectar el inversor', 'Con sol, las placas dan tensión aunque la casa esté a oscuras.', [
                'Parar el inversor desde su menú',
                'Bajar el magnetotérmico de alterna (AC)',
                'Abrir el seccionador de continua (DC)',
                'Esperar 5 minutos a que se descarguen los condensadores',
                'Comprobar con el polímetro que no hay tensión'
              ]);
              if (r === false) calambre(40, 'Primero alterna, luego continua, y espera a los condensadores.');
              if (!r) return false;
              cuadros[C] = [false, false, false, false, false, false]; refresh();
              toast('Inversor sin tensión por los dos lados.');
              return true;
            } },
          { texto: 'Cambiar la regleta quemada', spot: C, prompt: 'E · Cambiar la regleta',
            act: async function () { var ok = await cablear(); if (ok) { roto[C] = false; refresh(); toast('Regleta nueva bien apretada.'); } return ok; } },
          { texto: 'Rearmar las protecciones', spot: C, prompt: 'E · Rearmar las protecciones',
            act: function () { return cuadro(C, 'rearmar'); } },
          { texto: 'Comprobar que el inversor da 230 V', spot: C, prompt: 'E · Medir la salida de alterna',
            act: async function () { var ok = await medir(230); if (ok) toast('230 V y 3,2 kW de puro sol.'); return ok; } },
          hablar('b2_vecino_lucia', 'Avisar a Lucía', [
            '¡Tres kilovatios! Voy a poner la lavadora, el horno y el secador a la vez, solo por el gusto.',
            'Toma, te lo has ganado. Y fíjate qué gracia: te pago con lo que me ahorro.'
          ])
        ];
      }
    },
    10: {
      titulo: 'Enchufa el coche', cliente: 'Fermín (gasolinera)', euros: 220, xp: 190,
      intro: function () {
        return dialog('Teléfono', 'Buenas, Fermín, el de la gasolinera. Treinta años vendiendo gasolina y ahora me piden enchufes. He comprado un punto de recarga para coches eléctricos, pero viene sin conectar. ¿Me lo instalas?');
      },
      pasos: function () {
        var C = 'b2_gasolinera_cuadro';
        return [
          ir(),
          hablar('b2_vecino_gasolinero', 'Hablar con Fermín en la gasolinera', [
            'Lo tienes al otro lado de la calle, en el aparcamiento: 7,4 kilovatios, 32 amperios, dice el papel. Yo lo que entiendo es que el coche bebe por un cable.',
            'En mi cuadro ya hay un PIA puesto para él, el que pone «Recarga». Ojo con los otros, que son los surtidores.'
          ]),
          { texto: 'Elegir el cable en la furgoneta', spot: 'b2_furgo', prompt: 'E · Elegir el cable',
            act: async function () {
              var r = await dialog('Furgoneta', 'El cargador pide 32 A durante horas. ¿Qué cable te llevas?',
                ['1,5 mm², el del alumbrado', '2,5 mm², el de los enchufes', '10 mm², manguera con tierra']);
              if (r !== 2) { sfx('fail'); toast('Demasiado fino para 32 A: se calentaría hasta quemarse.'); return false; }
              sfx('click'); setTool('alicates'); toast('Manguera de 10 mm²: 32 A sin despeinarse.');
              return true;
            } },
          { texto: 'Bajar el PIA de «Recarga» en el cuadro', spot: C, prompt: 'E · Abrir el cuadro', req: [1],
            act: function () { return cuadro(C, 'cortar', RECARGA); } },
          { texto: 'Cablear el punto de recarga', spot: 'b2_cargador', prompt: 'E · Cablear el punto de recarga', req: [2],
            act: async function () {
              if (linea(C, RECARGA)) { calambre(40, 'Baja antes el PIA de «Recarga» en el cuadro.'); return false; }
              var ok = await cablear('alicates');
              if (ok) { instalado = true; refresh(); toast('Punto de recarga conectado.'); }
              return ok;
            } },
          { texto: 'Dar corriente en el cuadro', spot: C, prompt: 'E · Rearmar el cuadro', req: [3, 4],
            act: function () { return cuadro(C, 'rearmar'); } },
          { texto: 'Medir la tensión en el cargador', spot: 'b2_cargador', prompt: 'E · Medir con el polímetro',
            act: async function () { var ok = await medir(230); if (ok) toast('230 V: listo para cargar.'); return ok; } },
          { texto: 'Probar la carga con el coche', spot: 'b2_cargador', prompt: 'E · Enchufar el coche',
            act: async function () {
              sfx('click'); ud('b2_cargador', 'setConectado', true); toast('Conector bloqueado. El coche y el cargador se saludan…');
              await pausa(900); sfx('success'); toast('¡Cargando a 7,4 kW!');
              return true;
            } },
          hablar('b2_vecino_gasolinero', 'Avisar a Fermín', [
            '¡Mira qué lucecita! Y no huele a nada. Se me va a hacer raro.',
            'Toma, lo acordado. Al primer coche que venga lo invito a un café, que tiene un rato de espera.'
          ])
        ];
      }
    },
    11: {
      titulo: 'Luces del cole', cliente: 'Doña Pilar (directora)', euros: 260, xp: 220,
      intro: function () {
        return talk('Teléfono', [
          'Cae la noche en el polígono… Buenas noches, soy Pilar, directora del colegio. Mañana es la fiesta de fin de trimestre y el patio está como boca de lobo.',
          'De tres farolas solo luce una. ¿Podría venir ahora? Los del coro ensayan con linternas y parece una película de miedo.'
        ]);
      },
      pasos: function () {
        var C = 'b2_colegio_cuadro';
        function reparar(id, tarea, txt) {
          return async function () {
            if (linea(C, PATIO)) { calambre(40, 'Baja antes el PIA de «Patio» en el cuadro del colegio.'); return false; }
            var ok = await tarea();
            if (ok) { roto[id] = false; refresh(); toast(txt); }
            return ok;
          };
        }
        async function cambiarLampara() {
          setTool('bombilla');
          var ok = await minigame('bombilla', {});
          if (!ok) toast('La lámpara se queda a medio enroscar.');
          return ok;
        }
        function medirFarola(n, v, txt) {
          return { texto: 'Medir la farola ' + n, spot: FAROLAS[n - 1], prompt: 'E · Medir la farola con el polímetro', req: [1],
            act: async function () { var ok = await medir(v, 'farola'); if (ok) toast(txt); return ok; } };
        }
        return [
          ir(),
          hablar('b2_vecino_directora', 'Hablar con Doña Pilar', [
            'Gracias por venir a estas horas. El cuadro del colegio tiene un PIA para el patio, con su letrerito. Lo escribieron los de segundo.',
            'Mire las tres farolas, por favor, que la que funciona también me da mala espina.'
          ]),
          medirFarola(1, 230, 'Farola 1: 230 V y encendida. Todo en orden.'),
          medirFarola(2, 0, 'Farola 2: 0 V. El empalme del registro está cortado.'),
          medirFarola(3, 230, 'Farola 3: llega tensión pero no luce. Lámpara fundida.'),
          { texto: 'Coger lámpara y empalmes en la furgoneta', spot: 'b2_furgo', prompt: 'E · Coger lámpara y empalmes', req: [2, 3, 4],
            act: coger('Lámpara LED de farola y empalmes estancos.', 'bombilla') },
          { texto: 'Bajar el PIA de «Patio» en el cuadro', spot: C, prompt: 'E · Abrir el cuadro', req: [2, 3, 4],
            act: function () { return cuadro(C, 'cortar', PATIO); } },
          { texto: 'Rehacer el empalme de la farola 2', spot: FAROLAS[1], prompt: 'E · Rehacer el empalme', req: [5],
            act: reparar(FAROLAS[1], function () { return cablear('alicates'); }, 'Empalme estanco hecho.') },
          { texto: 'Cambiar la lámpara de la farola 3', spot: FAROLAS[2], prompt: 'E · Cambiar la lámpara', req: [5],
            act: reparar(FAROLAS[2], cambiarLampara, 'Lámpara nueva en la farola 3.') },
          { texto: 'Volver a dar luz al patio', spot: C, prompt: 'E · Rearmar el cuadro', req: [6, 7, 8],
            act: async function () { var ok = await cuadro(C, 'rearmar'); if (ok) toast('¡Las tres farolas del patio encendidas!'); return ok; } },
          hablar('b2_vecino_directora', 'Avisar a Doña Pilar', [
            '¡Qué maravilla de patio! El coro ya puede verse las caras. No sé si es una mejora, pero se agradece.',
            'Tome lo suyo. Y un dibujo de los de primero: es usted, creo. O un robot.'
          ])
        ];
      }
    },
    12: {
      titulo: 'Peligro en la gasolinera', cliente: 'Fermín (gasolinera)', euros: 400, xp: 300,
      intro: function () {
        return talk('Teléfono', [
          'Al amanecer… ¡Voltio! ¡Soy Fermín! Sale humo del cuadro de la gasolinera, justo en la línea de los surtidores. ¡He parado todo y he sacado a la gente!',
          'Aquí hay vapores de gasolina: una sola chispa y salimos en las noticias. Ven, pero con mucha cabeza.'
        ]);
      },
      pasos: function () {
        var C = 'b2_gasolinera_cuadro';
        return [
          ir(),
          hablar('b2_vecino_gasolinero', 'Hablar con Fermín', [
            'Nadie ha tocado nada desde que empezó a oler. Los surtidores están cerrados y los clientes, en la acera de enfrente.',
            'Haz lo que tengas que hacer, pero sin prisas. Si tocas eso con corriente, los daños los pagas tú.'
          ]),
          { texto: 'Coger bornas, candado y cartel en la furgoneta', spot: 'b2_furgo', prompt: 'E · Coger el material de seguridad',
            act: coger('Bornas nuevas, candado de bloqueo y cartel de «No conectar».', 'destornillador') },
          { texto: 'Dejar el cuadro sin tensión: las 5 reglas de oro', spot: C, prompt: 'E · Actuar en el cuadro',
            act: async function () {
              var r = await dialog('Cuadro de la gasolinera', 'La borna de «Surtidores» chisporrotea y huele a quemado. ¿Qué haces?',
                ['Aprieto la borna, es un segundo', 'Aplico las 5 reglas de oro', 'Le echo agua al humo']);
              if (r !== 1) {
                calambre(150, r === 2 ? '¡Agua con tensión, jamás!' : 'Con vapores de gasolina no se toca nada con tensión.');
                return false;
              }
              var ok = await ordenar('Las 5 reglas de oro', 'Son las reglas para trabajar sin tensión.', [
                'Desconectar: abrir todas las fuentes de tensión',
                'Bloquear: candado para que nadie lo vuelva a conectar',
                'Verificar que no hay tensión',
                'Poner a tierra y en cortocircuito',
                'Señalizar y delimitar la zona de trabajo'
              ]);
              if (ok === false) calambre(150, 'El orden es: desconectar, bloquear, verificar, poner a tierra y señalizar.');
              if (!ok) return false;
              cuadros[C] = [false, false, false, false, false, false]; refresh();
              toast('Cuadro desconectado, bloqueado y señalizado.');
              return true;
            } },
          { texto: 'Medir otra vez antes de tocar', spot: C, prompt: 'E · Verificar con el polímetro',
            act: async function () { var ok = await medir(0); if (ok) toast('0 V. Ahora sí se puede tocar.'); return ok; } },
          { texto: 'Cambiar la borna quemada', spot: C, prompt: 'E · Cambiar la borna quemada',
            act: async function () { var ok = await cablear(); if (ok) { roto[C] = false; refresh(); toast('Borna nueva, apretada y sin holguras.'); } return ok; } },
          { texto: 'Quitar el candado y rearmar', spot: C, prompt: 'E · Rearmar el cuadro',
            act: function () { return cuadro(C, 'rearmar'); } },
          { texto: 'Comprobar la línea de los surtidores', spot: C, prompt: 'E · Medir con el polímetro',
            act: async function () { var ok = await medir(230); if (ok) toast('230 V estables y ni una chispa.'); return ok; } },
          hablar('b2_vecino_gasolinero', 'Avisar a Fermín', [
            'Ya respiro. Y no huele a nada, que en una gasolinera es decir mucho.',
            'Otro habría metido la mano y ahora tendríamos un cráter. Toma, te lo has ganado con creces.'
          ])
        ];
      }
    }
  };

  // ---------- motor ----------
  function activo(p) { return !p.hecho && p.req.every(function (j) { return cur.pasos[j].hecho; }); }
  function pasoDe(id) {
    if (!cur) return null;
    for (var i = 0; i < cur.pasos.length; i++) { var p = cur.pasos[i]; if (p.spot === id && activo(p)) return p; }
    return null;
  }
  function pintarMision() {
    if (state.terminado) {
      call('setMission', { titulo: '¡Polígono en marcha!', cliente: 'Polígono La Estrella', pasos: [
        { texto: 'Las 12 misiones completadas', hecho: true },
        { texto: state.calambres ? 'Calambrazos en el polígono: ' + state.calambres : 'Ni un calambrazo en el polígono', hecho: true },
        { texto: 'Pasea y charla con los vecinos', hecho: false }] });
    } else if (cur) {
      call('setMission', { titulo: state.missionIndex + '. ' + cur.titulo, cliente: cur.cliente,
        pasos: cur.pasos.map(function (p) { return { texto: p.texto, hecho: p.hecho }; }) });
    }
  }
  async function ocupar(fn) {
    if (busy) return;
    busy = true;
    try { await fn(); } catch (e) { console.error('[misiones2]', e); } finally { busy = false; }
  }
  function enZona() {
    var p = ctx.player, z = window.VoltioBarrio2 && window.VoltioBarrio2.zona;
    if (z) return p.x >= z.minX && p.x <= z.maxX && p.z >= z.minZ && p.z <= z.maxZ;
    var f = spot('b2_furgo');
    return !!f && Math.hypot(p.x - f.x, p.z - f.z) < 40;
  }
  function comprobarZona() {
    var cambio = false;
    cur.pasos.forEach(function (p) { if (p.zona && activo(p) && enZona()) { p.hecho = true; cambio = true; } });
    return cambio;
  }
  async function empezar(n) {
    var d = DEF[n];
    state.missionIndex = n; state.activa = true;
    cur = { titulo: d.titulo, cliente: d.cliente, euros: d.euros, xp: d.xp, pasos: d.pasos() };
    cur.pasos.forEach(function (p, i) { p.hecho = false; if (!p.req) p.req = i ? [i - 1] : []; });
    preparar(n);
    pintarMision();
    await d.intro();
    comprobarZona();
    pintarMision();
  }
  async function completar() {
    var m = cur;
    await Promise.resolve(call('missionComplete', m.titulo, m.euros, m.xp));
    addMoney(m.euros); addXp(m.xp);
    if (state.missionIndex < ULTIMA) {
      state.missionIndex++;
      guardar();
      await empezar(state.missionIndex);
      return;
    }
    cur = null; state.terminado = true; state.activa = false;
    guardar();
    preparar(ULTIMA + 1);
    pintarMision();
    await dialog('Ramiro', '¡Atención todos! Un aplauso para quien ha devuelto la fuerza al polígono. ¡Y ahora, a trabajar, que os veo las cartas!');
    await dialog('Teléfono', 'Le llamamos del Ayuntamiento. Desde hoy es usted Electricista Oficial de San Ramón y del Polígono La Estrella. ' +
      (state.calambres ? 'Calambrazos en el polígono: ' + state.calambres + '. Corte siempre antes de tocar.' : 'Y sin un solo calambrazo: es usted un ejemplo.'));
  }
  function spotsQueFaltan() {
    return Object.keys(LINEAS).concat(FAROLAS, Object.keys(VECINOS), ['b2_furgo', 'b2_cargador']).filter(function (id) { return !spot(id); });
  }
  function intentarArrancar(dt) {
    if (baseOcupada()) { espera = 0; return; }
    if (ms.state.missionIndex < BASE) {
      // Partida de base empezada de cero: el progreso del polígono ya no vale
      if (!avisado && leer(SAVE)) borrar();
      avisado = true; espera = 0;
      return;
    }
    if (ui.isBusy() || (ui.isPaused && ui.isPaused()) || (window.VoltioTienda && window.VoltioTienda.abierta)) return;
    espera += dt;
    if (espera < 1.2 || spotsQueFaltan().length) return;
    arrancado = true;
    var d = leer(SAVE);
    if (d && d.missionIndex >= PRIMERA && d.missionIndex <= ULTIMA) {
      state.missionIndex = d.missionIndex | 0; state.terminado = !!d.terminado; state.calambres = d.calambres | 0;
    }
    if (state.terminado) { preparar(ULTIMA + 1); pintarMision(); }
    else ocupar(function () { return empezar(state.missionIndex); });
  }

  function esB2(id) { return String(id).indexOf('b2_') === 0; }
  function textoPara(id) {
    if (!arrancado || busy || !esB2(id)) return null;
    var p = pasoDe(id);
    if (p) return p.prompt;
    return VECINOS[id] ? 'E · Hablar con ' + VECINOS[id] : null;
  }

  window.VoltioMisiones2 = { state: state, promptFor: textoPara, faltan: spotsQueFaltan, ocupado: function () { return busy; } };

  (window.VOLTIO_EXT = window.VOLTIO_EXT || []).push({
    id: 'misiones2',
    init: function (c) {
      if (ctx) return;
      ctx = c; ui = c.ui; ms = c.missions;
      // Con un panel propio abierto el juego debe verse «ocupado» (suelta el ratón y para al jugador)
      var ocupado = ui.isBusy;
      ui.isBusy = function () { return !!panel || ocupado.apply(ui, arguments); };
      // Así cualquier extensión que pregunte a missions por un spot b2_* ve también estas misiones
      var base = ms.promptFor;
      ms.promptFor = function (id) { return textoPara(id) || base.apply(ms, arguments); };
    },
    update: function (dt) {
      if (!ctx) return;
      if (!arrancado) { intentarArrancar(dt); return; }
      if (busy || !cur) return;
      if (comprobarZona()) { sfx('click'); toast('Has llegado al Polígono La Estrella.'); pintarMision(); }
    },
    promptFor: function (id) { return textoPara(id); },
    interact: function (id) {
      if (!arrancado || !esB2(id)) return false;
      if (busy || ui.isBusy()) return true;
      var p = pasoDe(id);
      if (!p && !VECINOS[id]) return false;
      ocupar(async function () {
        if (!p) { await dialog(VECINOS[id], rnd(CHARLA[id])); return; }
        if (!(await p.act())) return;
        p.hecho = true; sfx('click'); pintarMision();
        if (cur.pasos.every(function (q) { return q.hecho; })) await completar();
      });
      return true;
    }
  });
})();
