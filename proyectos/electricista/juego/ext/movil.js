/* Voltio · extensión «movil» (equipo Claude 2)
   Calidad gráfica adaptada al aparato, menú de Opciones e interfaz que cabe en pantallas pequeñas.
   Expone window.VoltioOpciones = { abierta, valores, calidad, abrir(), cerrar() } y lanza el evento «voltio-opciones». */
(function () {
  'use strict';

  var CLAVE = 'voltio-opciones';
  var VOL_BASE = 0.55;                       // ganancia de los efectos en ui.js
  var NIVELES = {
    baja:  { pixel: 1,   sombras: 0,    cada: 0, niebla: 0.55, luces: 5 },
    media: { pixel: 1.5, sombras: 1024, cada: 2, niebla: 0.8,  luces: 10 },
    alta:  { pixel: 2,   sombras: 2048, cada: 1, niebla: 1,    luces: 24 }
  };
  var ORDEN = ['baja', 'media', 'alta'];

  // ------------------------------------------------------------------ opciones guardadas
  var DEFECTO = { calidad: 'auto', sensibilidad: 1, invertirY: false, tamBotones: 1, volumen: 1 };
  function numero(v, min, max, def) { v = typeof v === 'number' && isFinite(v) ? v : def; return Math.min(max, Math.max(min, v)); }
  function limpiar(o) {
    o = o && typeof o === 'object' ? o : {};
    return {
      calidad: ORDEN.indexOf(o.calidad) >= 0 ? o.calidad : DEFECTO.calidad,
      sensibilidad: numero(o.sensibilidad, 0.3, 2.5, DEFECTO.sensibilidad),
      invertirY: o.invertirY === true,
      tamBotones: numero(o.tamBotones, 0.8, 1.3, DEFECTO.tamBotones),
      volumen: numero(o.volumen, 0, 1, DEFECTO.volumen)
    };
  }
  function leer() { try { return limpiar(JSON.parse(localStorage.getItem(CLAVE))); } catch (e) { return limpiar(null); } }
  var op = leer();
  function guardar() {
    try { localStorage.setItem(CLAVE, JSON.stringify(op)); } catch (e) {}
    window.dispatchEvent(new CustomEvent('voltio-opciones', { detail: limpiar(op) }));
  }

  var ctx = null, ui = null, el = {}, jugando = false, abierta = false, tactil = false;

  // ------------------------------------------------------------------ calidad gráfica
  var autoNivel = 'alta', nivel = 'alta', frenado = false;
  function nivelInicial() {
    var gl = ctx.renderer.getContext(), gpu = '';
    try { var d = gl.getExtension('WEBGL_debug_renderer_info'); if (d) gpu = String(gl.getParameter(d.UNMASKED_RENDERER_WEBGL)); } catch (e) {}
    if (/swiftshader|llvmpipe|basic render/i.test(gpu)) return 'baja';
    var flojo = (navigator.deviceMemory && navigator.deviceMemory <= 3) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);
    if (tactil) return flojo ? 'baja' : 'media';
    return flojo ? 'media' : 'alta';
  }

  var sombrasDe = new Map();                 // luces que proyectan sombra en el juego original -> tamaño de su mapa
  var puntuales = [], cielo = null, cieloBase = 1, revisarT = 0;
  function revisarEscena() {
    puntuales = [];
    ctx.scene.traverse(function (o) {
      if (o.isLight) {
        if (o.castShadow && o.shadow && !sombrasDe.has(o)) sombrasDe.set(o, o.shadow.mapSize.x);
        if (o.isPointLight) puntuales.push(o);
      } else if (!cielo && o.isMesh && o.material && o.material.fog === false && o.material.side === THREE.BackSide && o.geometry) {
        if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
        if (o.geometry.boundingSphere.radius > 200) { cielo = o; cieloBase = o.scale.x; }
      }
    });
    var n = NIVELES[nivel];
    sombrasDe.forEach(function (tam, luz) {
      var quiere = n.sombras > 0, mapa = Math.min(tam, n.sombras || tam);
      if (luz.castShadow !== quiere) luz.castShadow = quiere;
      if (quiere && luz.shadow.mapSize.x !== mapa) {
        luz.shadow.mapSize.set(mapa, mapa);
        if (luz.shadow.map) { luz.shadow.map.dispose(); luz.shadow.map = null; }
      }
    });
  }

  // Cada luz puntual la calcula cada píxel: solo se dejan las más cercanas. Se apartan con la capa y no con
  // «visible», que es de props.js (bombilla encendida o apagada).
  var lucesT = 0, _v = null;
  function encendida(l) { for (var o = l; o; o = o.parent) if (!o.visible) return false; return true; }
  function elegirLuces() {
    var max = NIVELES[nivel].luces, P = ctx.player, lista = [];
    if (!_v) _v = new THREE.Vector3();
    puntuales.forEach(function (l) {
      if (!encendida(l)) { l.layers.set(0); return; }
      l.getWorldPosition(_v);
      lista.push({ l: l, d: Math.hypot(_v.x - P.x, _v.z - P.z) - (l.distance || 0) * 0.5 + (l.intensity > 0 ? 0 : 1000) });
    });
    lista.sort(function (a, b) { return a.d - b.d; });
    lista.forEach(function (x, i) { x.l.layers.set(i < max ? 0 : 31); });
  }

  // La niebla la cambian el mundo (día/noche) y quizá otros: cada valor ajeno se toma como nueva base.
  var niebla = { near: -1, far: -1, baseNear: 0, baseFar: 0 }, farBase = 0;
  function ajustarNiebla(forzar) {
    var f = ctx.scene.fog;
    if (!f || f.far === undefined) return;
    var ajena = f.near !== niebla.near || f.far !== niebla.far;
    if (!ajena && !forzar) return;
    if (ajena) { niebla.baseNear = f.near; niebla.baseFar = f.far; }
    var k = NIVELES[nivel].niebla;
    f.near = niebla.near = niebla.baseNear * k; f.far = niebla.far = niebla.baseFar * k;
    // Lo que tapa del todo la niebla no hace falta dibujarlo (el otro barrio, por ejemplo).
    if (!farBase) farBase = ctx.camera.far;
    var lejos = k < 1 && cielo ? Math.min(farBase, f.far + 12) : farBase;
    if (cielo) cielo.scale.setScalar(cieloBase * (lejos < farBase ? lejos * 0.9 / cielo.geometry.boundingSphere.radius : 1));
    if (ctx.camera.far !== lejos) { ctx.camera.far = lejos; ctx.camera.updateProjectionMatrix(); }
  }

  function aplicarCalidad() {
    nivel = op.calidad === 'auto' ? autoNivel : op.calidad;
    var n = NIVELES[nivel], r = ctx.renderer;
    var px = Math.min(window.devicePixelRatio || 1, n.pixel);
    if (op.calidad === 'auto' && frenado) px = Math.min(px, 0.75);
    if (Math.abs(r.getPixelRatio() - px) > 0.001) r.setPixelRatio(px);
    r.shadowMap.autoUpdate = n.cada <= 1;
    r.shadowMap.needsUpdate = true;
    revisarEscena(); elegirLuces(); ajustarNiebla(true);
    pintarNivel();
  }

  // En automático, si el aparato no llega a 26 imágenes por segundo dos tramos seguidos, baja un escalón.
  var antes = 0, tramo = 0, cuenta = 0, lentos = 0, fps = 0, espera = 4;
  function medir() {
    var t = performance.now(), d = (t - antes) / 1000; antes = t;
    if (d > 1 || d <= 0) { tramo = cuenta = 0; return; }       // pestaña oculta o parón de carga
    if (espera > 0) { espera -= d; return; }
    tramo += d; cuenta++;
    if (tramo < 2.5) return;
    fps = cuenta / tramo; tramo = cuenta = 0;
    pintarNivel();
    if (op.calidad !== 'auto') { lentos = 0; return; }
    lentos = fps < 26 ? lentos + 1 : 0;
    if (lentos < 2) return;
    lentos = 0; espera = 3;
    var i = ORDEN.indexOf(autoNivel);
    if (i > 0) autoNivel = ORDEN[i - 1]; else if (!frenado) frenado = true; else return;
    aplicarCalidad();
  }

  // En vertical, 70° de alto dejan ver solo 36° de ancho: se abre el ángulo para poder orientarse.
  var fovBase = 0;
  function ajustarCamara() {
    var c = ctx.camera, a = innerWidth / innerHeight;
    if (!fovBase) fovBase = c.fov;
    c.aspect = a;
    c.fov = a < 1 ? Math.min(92, Math.max(fovBase, 2 * Math.atan(Math.tan(Math.PI * 0.16) / a) * 180 / Math.PI)) : fovBase;
    c.updateProjectionMatrix();
  }

  // ------------------------------------------------------------------ vista: sensibilidad e invertir
  function engancharVista() {
    var inp = ui.input;
    // Táctil: ui.js suma píxeles en lookX/lookY y main.js los lee y los pone a 0.
    [['lookX', function () { return op.sensibilidad; }],
     ['lookY', function () { return op.sensibilidad * (op.invertirY ? -1 : 1); }]].forEach(function (c) {
      var v = inp[c[0]] || 0;
      Object.defineProperty(inp, c[0], {
        configurable: true, enumerable: true,
        get: function () { return v; },
        set: function (n) { v = n === 0 ? 0 : v + (n - v) * c[1](); }
      });
    });
    // Ratón: se corrige el movimiento del propio evento antes de que lo lea main.js.
    window.addEventListener('mousemove', function (e) {
      if (!document.pointerLockElement || (op.sensibilidad === 1 && !op.invertirY)) return;
      var x = e.movementX * op.sensibilidad, y = e.movementY * op.sensibilidad * (op.invertirY ? -1 : 1);
      try { Object.defineProperty(e, 'movementX', { value: x }); Object.defineProperty(e, 'movementY', { value: y }); } catch (err) {}
    }, true);
  }

  // ------------------------------------------------------------------ volumen de los efectos de ui.js
  // ui.js no deja ver su ganancia general. Se le da un AudioContext normal y se anota el primer nodo de ganancia
  // que crea, que es ese. Solo dura mientras ui.js lo crea: el sonido de las demás extensiones no se toca.
  var general = null;
  function capturarGeneral() {
    if (general || typeof ui.ensureAudio !== 'function') return;
    var nombre = window.AudioContext ? 'AudioContext' : 'webkitAudioContext', AC = window[nombre];
    if (!AC) return;
    window[nombre] = function () {
      var c = new AC(), crear = c.createGain;
      c.createGain = function () { var g = crear.call(c); general = g; c.createGain = crear; return g; };
      return c;
    };
    try { ui.ensureAudio(); } finally { window[nombre] = AC; }
    aplicarVolumen();
  }
  function aplicarVolumen() { if (general) general.gain.value = VOL_BASE * op.volumen; }

  // ------------------------------------------------------------------ interfaz
  var ENGRANAJE = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M10.2 2h3.6l.5 2.7 1.7.7 2.3-1.6 2.5 2.5-1.6 2.3.7 1.7 2.7.5v3.6l-2.7.5-.7 1.7 1.6 2.3-2.5 2.5-2.3-1.6-1.7.7-.5 2.7h-3.6l-.5-2.7-1.7-.7-2.3 1.6-2.5-2.5 1.6-2.3-.7-1.7-2.7-.5v-3.6l2.7-.5.7-1.7-1.6-2.3 2.5-2.5 2.3 1.6 1.7-.7zM12 8.4a3.6 3.6 0 1 0 0 7.2 3.6 3.6 0 0 0 0-7.2z"/></svg>';

  var CSS = [
    ':root{--vo-tam:1}',
    'html{touch-action:manipulation}',
    /* botón del engranaje */
    '#vo-boton{position:fixed;left:66px;bottom:14px;z-index:14;width:44px;height:44px;padding:0;border-radius:12px;border:1px solid rgba(88,166,255,.35);background:rgba(10,16,30,.78);color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer}',
    '#vo-boton:hover{background:#1f6feb}',
    'body.vo-menu #vo-boton{z-index:51}',
    'body.ocupado:not(.vo-menu) #vo-boton{display:none}',
    '#vo-boton:focus-visible,#vo-panel :focus-visible{outline:3px solid #fff;outline-offset:2px}',
    '#vo-pausa{margin-left:12px}',
    /* panel */
    '#vo-capa{position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;padding:10px;background:rgba(3,6,14,.7);font-family:Barlow,system-ui,sans-serif;color:#fff}',
    '#vo-capa[hidden]{display:none}',
    '#vo-panel{width:min(520px,100%);max-height:100%;display:flex;flex-direction:column;background:rgba(14,22,42,.97);border:2px solid #1f6feb;border-radius:20px;box-shadow:0 24px 70px rgba(0,0,0,.6);overflow:hidden}',
    '#vo-cab{background:#1f6feb;padding:13px 20px}',
    '#vo-cab h2{margin:0;font:400 24px/1.1 Bungee,Barlow,sans-serif;color:#ffd23f}',
    '#vo-lista{overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;padding:4px 20px}',
    '.vo-fila{display:grid;grid-template-columns:1fr auto;gap:2px 14px;align-items:center;padding:12px 0;border-bottom:1px solid rgba(88,166,255,.25)}',
    '.vo-fila:last-child{border-bottom:0}',
    '.vo-fila[hidden]{display:none}',
    '.vo-fila>label,.vo-fila>.vo-nombre{font-weight:700;font-size:17px;line-height:1.25}',
    '.vo-fila output,#vo-nivel{font-size:15px;color:#c9d6ee;text-align:right;font-variant-numeric:tabular-nums}',
    '.vo-fila input[type=range]{grid-column:1/-1;width:100%;height:36px;margin:0;accent-color:#ffd23f;cursor:pointer;touch-action:none}',
    '.vo-fila input[type=checkbox]{appearance:none;-webkit-appearance:none;width:58px;height:32px;margin:4px 0;border-radius:16px;background:#2b3548;border:2px solid #7f93b8;position:relative;cursor:pointer;transition:background .15s}',
    '.vo-fila input[type=checkbox]::after{content:"";position:absolute;left:3px;top:3px;width:22px;height:22px;border-radius:50%;background:#fff;transition:transform .15s}',
    '.vo-fila input[type=checkbox]:checked{background:#1f6feb;border-color:#fff}',
    '.vo-fila input[type=checkbox]:checked::after{transform:translateX(26px)}',
    '#vo-calidad{grid-column:1/-1;display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:8px}',
    '#vo-calidad button{min-height:44px;padding:4px;border-radius:10px;border:2px solid transparent;background:#2b3548;color:#fff;font-weight:700;font-size:15px;cursor:pointer}',
    '#vo-calidad button[aria-pressed=true]{background:#ffd23f;color:#0b1220;border-color:#fff}',
    '#vo-pie{display:flex;gap:12px;justify-content:space-between;padding:12px 20px 16px;background:rgba(0,0,0,.25)}',
    '#vo-pie .btn{font-size:16px;padding:11px 18px}',
    '@media (max-height:500px){#vo-panel{width:min(720px,100%)}#vo-cab{padding:8px 18px}#vo-cab h2{font-size:19px}.vo-fila{padding:5px 0}.vo-fila input[type=range]{height:30px}#vo-calidad{margin-top:5px}#vo-pie{padding:8px 20px 11px}#vo-pie .btn{padding:8px 18px}}',
    '@media (max-height:500px) and (min-width:600px){#vo-lista{display:grid;grid-template-columns:1fr 1fr;gap:0 32px}.vo-fila:first-child{grid-column:1/-1}}',

    /* controles táctiles con tamaño regulable */
    'body.vo-tactil #joy{left:28px;bottom:28px;transform:scale(var(--vo-tam));transform-origin:0 100%}',
    'body.vo-tactil #t-e{right:22px;bottom:36px;width:calc(78px*var(--vo-tam));height:calc(78px*var(--vo-tam));font-size:calc(30px*var(--vo-tam))}',
    'body.vo-tactil #t-run{width:calc(60px*var(--vo-tam));height:calc(60px*var(--vo-tam));font-size:calc(11px*var(--vo-tam));right:calc(34px + 78px*var(--vo-tam));bottom:28px}',
    'body.vo-tactil #t-pausa{right:22px;bottom:calc(48px + 78px*var(--vo-tam))}',
    '#vo-teclas{position:absolute;display:flex;gap:10px;pointer-events:none;right:calc(46px + 138px*var(--vo-tam));bottom:28px}',
    '#vo-teclas .tbtn{position:static;width:calc(44px + 16px*var(--vo-tam));height:calc(44px + 16px*var(--vo-tam));background:#1f6feb;color:#fff;font-size:calc(22px*var(--vo-tam))}',
    'body.vo-tactil #vt-luz{right:calc(34px + 78px*var(--vo-tam));bottom:calc(40px + 60px*var(--vo-tam))}',
    'body.vo-tactil #menu .controles:not(.vo-ayuda){display:none}',
    'body:not(.vo-tactil) .vo-ayuda{display:none!important}',
    /* la animación original («tin») quita el centrado y el diálogo entra desde la derecha */
    '#dialogo{animation-name:vo-dialogo}@keyframes vo-dialogo{from{opacity:0;transform:translate(-50%,14px)}to{opacity:1;transform:translateX(-50%)}}',
    '#prompt{max-width:min(92vw,620px);text-align:center;text-wrap:balance}',

    /* móvil en vertical */
    '@media (max-width:700px) and (orientation:portrait){',
      '#stats{left:10px;right:10px;top:10px;flex-direction:row;flex-wrap:wrap;gap:6px;align-items:stretch;justify-content:flex-end}',
      '#stats .chip{padding:5px 10px;min-height:36px;gap:7px}',
      '#nivel-caja{flex:1 1 110px;min-width:110px}#nivel-num{font-size:13px}#xp{min-width:30px}#herramienta{font-size:14px}#herramienta .ico{font-size:16px}',
      '#mision{left:10px;top:54px;width:min(330px,100vw - 84px);padding:8px 12px}',
      '#mision-titulo{font-size:15px}#mision-pasos{font-size:14px}#mision-cliente{margin-bottom:4px}',
      '#mision-pasos li.hecho,#mision-pasos li.actual~li~li~li{display:none}',
      '#toasts{top:calc(var(--vo-mision,200px) + 10px);width:94vw}',
      '#prompt{font-size:16px;width:max-content;bottom:calc(118px + 140px*var(--vo-tam))}',
      'body.vo-tactil #vt-abrir{bottom:calc(56px + 140px*var(--vo-tam))}body.vo-tactil #joy{left:12px}',
      'body.vo-tactil #t-pausa{top:54px;bottom:auto;right:10px}',
      'body.vo-tactil #t-run{right:22px;bottom:calc(48px + 78px*var(--vo-tam))}',
      '#vo-teclas{right:calc(34px + 60px*var(--vo-tam));bottom:calc(48px + 78px*var(--vo-tam))}',
      'body.vo-tactil #vt-luz{right:22px;bottom:calc(60px + 138px*var(--vo-tam))}',
      '#dialogo{bottom:14px;padding:16px 16px 14px}#dialogo-texto{font-size:17px}',
      '#dialogo-opciones{flex-direction:column;align-items:stretch}#dialogo-opciones .btn{min-height:44px}',
      '#mj-panel{width:100vw;max-height:100%;border-radius:16px;border-left:0;border-right:0;padding:12px 8px}',
      '#mj-instr{font-size:15px}#mj-cab,#mj-pie{padding:0 6px}',
      '#mj-pie{flex-direction:column;align-items:stretch;gap:10px}#mj-msg{flex:none;font-size:16px;min-height:22px}#mj-botones .btn{flex:1;font-size:16px;padding:12px 8px}',
      'body.vo-tactil #mj-panel::after{content:"Gira el móvil para verlo más grande";text-align:center;font-size:14px;color:#c9d6ee;margin-top:10px}',
      '#menu .caja{padding:20px 14px}',
      '#cumplida .premio{min-width:0;flex:1;padding:10px 8px}',
    '}',
    '@media (max-width:360px){#vo-calidad{grid-template-columns:1fr 1fr}#vo-pie .btn{padding:11px 12px;font-size:15px}}',

    'body.vo-tactil #prompt{z-index:14}',  /* el texto de acción por encima de la zona de mirar, para poder tocarlo */

    /* móvil en horizontal */
    '@media (max-height:500px) and (orientation:landscape){',
      '#mision{left:10px;top:10px;width:270px;padding:7px 12px}#mision-titulo{font-size:15px}#mision-cliente{font-size:12px;margin-bottom:3px}#mision-pasos{font-size:13px}#mision-pasos li{margin:3px 0}',
      '#mision-pasos li.hecho,#mision-pasos li.actual~li~li{display:none}',
      '#stats{right:10px;top:10px;flex-direction:row;gap:6px;align-items:stretch}#stats .chip{padding:4px 10px;gap:7px}#dinero{font-size:16px}#nivel-caja{min-width:120px}#nivel-num{font-size:12px}#xp{min-width:36px}#herramienta{font-size:14px}#herramienta .ico{font-size:16px}',
      '#toasts{top:52px;left:calc(50% + 60px)}.toast{font-size:15px;padding:7px 14px;max-width:46vw}',
      'body.vo-tactil #prompt{bottom:calc(40px + 60px*var(--vo-tam));font-size:16px;width:max-content;max-width:calc(100vw - 72px - 280px*var(--vo-tam))}',
      'body.vo-tactil #vt-abrir{bottom:12px;left:calc(150px + 140px*var(--vo-tam));transform:none}',
      '#dialogo{bottom:10px;padding:13px 16px 12px}#dialogo-texto{font-size:17px;line-height:1.3;min-height:44px}#dialogo-opciones{margin-top:8px}#dialogo-opciones .btn{padding:10px 16px}',
      '#menu .caja{padding:8px 20px}#menu h1{font-size:72px}#menu .sub{margin:6px 0 14px;font-size:17px}#menu .btn{font-size:20px;padding:11px 44px}#menu .controles{margin-top:16px;padding:8px 16px}#menu .pie{margin-top:8px}',
      '#mj-panel{width:100vw;max-height:100vh;height:100%;border-radius:0;border:0;padding:10px 14px;display:grid;grid-template-columns:210px minmax(0,1fr);grid-template-rows:auto 1fr;gap:8px 14px}',
      '#mj-cab{flex-direction:column;gap:8px;grid-area:1/1}#mj-cab .txt{flex:none}#mj-titulo{font-size:18px}#mj-instr{font-size:13px;line-height:1.25}',
      '#mj-cuerpo{grid-area:1/2/3/3;margin:0;align-items:center}#mj-cuerpo svg{max-height:calc(100vh - 20px)}',
      '#mj-pie{grid-area:2/1;flex-direction:column;align-items:stretch;justify-content:flex-end;gap:8px;margin:0}#mj-msg{flex:none;font-size:15px;line-height:1.25}#mj-botones{flex-direction:column;gap:9px}#mj-botones .btn{padding:9px 10px;font-size:15px}',
      '#cumplida .tarjeta{padding:14px 24px 16px}#cumplida .eti{font-size:24px}#cumplida-titulo{margin:4px 0 10px}#cumplida .premios{margin-bottom:12px}',
      '#pausa .caja{padding:16px 30px}',
    '}',
    '@media (max-width:700px) and (max-height:500px){body.vo-tactil #vt-abrir{padding:10px 12px}}',
    /* sitio del engranaje cuando hay palanca táctil */
    'body.vo-tactil:not(.vo-menu) #vo-boton{left:70px;bottom:calc(42px + 140px*var(--vo-tam))}',
    '@media (max-height:500px) and (orientation:landscape){body.vo-tactil:not(.vo-menu) #vo-boton{left:calc(94px + 140px*var(--vo-tam));bottom:12px}}'
  ].join('\n');

  var FILAS =
    '<div class="vo-fila"><span class="vo-nombre" id="vo-cal-n">Calidad gráfica</span><span id="vo-nivel"></span>' +
      '<div id="vo-calidad" role="group" aria-labelledby="vo-cal-n">' +
      [['auto', 'Auto'], ['baja', 'Baja'], ['media', 'Media'], ['alta', 'Alta']].map(function (c) { return '<button type="button" data-calidad="' + c[0] + '">' + c[1] + '</button>'; }).join('') +
      '</div></div>' +
    '<div class="vo-fila"><label for="vo-sens">Sensibilidad de la vista</label><output for="vo-sens"></output><input id="vo-sens" type="range" min="30" max="250" step="10"></div>' +
    '<div class="vo-fila"><label for="vo-inv">Invertir arriba y abajo</label><input id="vo-inv" type="checkbox" role="switch"></div>' +
    '<div class="vo-fila" id="vo-fila-tam"><label for="vo-tam">Tamaño de los botones</label><output for="vo-tam"></output><input id="vo-tam" type="range" min="80" max="130" step="5"></div>' +
    '<div class="vo-fila"><label for="vo-vol">Volumen</label><output for="vo-vol"></output><input id="vo-vol" type="range" min="0" max="100" step="5"></div>' +
    '<div class="vo-fila" id="vo-fila-pc"><label for="vo-pc">Pantalla completa</label><input id="vo-pc" type="checkbox" role="switch"></div>';

  function $(id) { return document.getElementById(id); }
  function boton(id, clase, html) { var b = document.createElement('button'); b.type = 'button'; b.id = id; b.className = clase; b.innerHTML = html; return b; }

  function montar() {
    var st = document.createElement('style'); st.id = 'vo-css'; st.textContent = CSS; document.head.appendChild(st);
    document.body.classList.toggle('vo-tactil', tactil);
    document.body.classList.add('vo-menu');

    el.boton = boton('vo-boton', '', ENGRANAJE);
    el.boton.title = 'Opciones'; el.boton.setAttribute('aria-label', 'Opciones');
    el.boton.onclick = abrir;
    document.body.appendChild(el.boton);

    el.capa = document.createElement('div'); el.capa.id = 'vo-capa'; el.capa.hidden = true;
    el.capa.innerHTML = '<div id="vo-panel" role="dialog" aria-modal="true" aria-labelledby="vo-tit"><div id="vo-cab"><h2 id="vo-tit">Opciones</h2></div><div id="vo-lista">' + FILAS +
      '</div><div id="vo-pie"><button type="button" class="btn gris" id="vo-reset">Restablecer</button><button type="button" class="btn" id="vo-listo">Listo</button></div></div>';
    document.body.appendChild(el.capa);
    el.capa.addEventListener('click', function (e) { if (e.target === el.capa) cerrar(); });
    $('vo-listo').onclick = cerrar;
    $('vo-reset').onclick = function () { op = limpiar(null); aplicarTodo(); guardar(); };
    $('vo-fila-tam').hidden = !tactil;

    $('vo-calidad').onclick = function (e) {
      var c = e.target.getAttribute('data-calidad'); if (!c) return;
      op.calidad = c; aplicarCalidad(); pintar(); guardar(); sonar();
    };
    $('vo-sens').oninput = function () { op.sensibilidad = this.value / 100; pintar(); guardar(); };
    $('vo-inv').onchange = function () { op.invertirY = this.checked; guardar(); sonar(); };
    $('vo-tam').oninput = function () { op.tamBotones = this.value / 100; aplicarTam(); pintar(); guardar(); };
    $('vo-vol').oninput = function () { op.volumen = this.value / 100; aplicarVolumen(); pintar(); guardar(); };
    $('vo-vol').onchange = function () { if (ui.sfx && ui.sfx.breaker) ui.sfx.breaker(); };   // muestra de cómo suena

    // Pantalla completa: no se guarda, el navegador exige pedirla cada vez con un toque.
    var pc = $('vo-pc'); $('vo-fila-pc').hidden = !(document.fullscreenEnabled && document.documentElement.requestFullscreen);
    pc.onchange = function () {
      var p = pc.checked ? document.documentElement.requestFullscreen() : document.exitFullscreen();
      if (p && p.catch) p.catch(function () { pc.checked = !!document.fullscreenElement; });
    };
    document.addEventListener('fullscreenchange', function () { pc.checked = !!document.fullscreenElement; });

    var caja = document.querySelector('#pausa .caja');
    if (caja) { var b = boton('vo-pausa', 'btn gris', 'Opciones'); b.onclick = abrir; caja.appendChild(b); }

    var normales = document.querySelector('#menu .controles');
    if (normales) {
      var a = document.createElement('div'); a.className = 'controles vo-ayuda';
      a.innerHTML = '<span>Palanca izquierda: moverte</span><span>Arrastra a la derecha: mirar</span><span><span class="tecla">E</span>Interactuar</span>';
      normales.parentNode.insertBefore(a, normales.nextSibling);
    }

    if (tactil && $('tactil')) {
      el.teclas = document.createElement('div'); el.teclas.id = 'vo-teclas'; $('tactil').appendChild(el.teclas);
      $('tactil').addEventListener('contextmenu', function (e) { e.preventDefault(); });
    }
  }

  function pintarNivel() {
    if (!el.capa || el.capa.hidden) return;
    $('vo-nivel').textContent = (op.calidad === 'auto' ? 'Ahora: ' + nivel : '') + (fps ? (op.calidad === 'auto' ? ' · ' : '') + Math.round(fps) + ' fps' : '');
  }
  function poner(id, v, texto) { var i = $(id); i.value = v; i.parentNode.querySelector('output').textContent = texto; }
  function pintar() {
    [].forEach.call($('vo-calidad').children, function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-calidad') === op.calidad)); });
    poner('vo-sens', Math.round(op.sensibilidad * 100), Math.round(op.sensibilidad * 100) + ' %');
    var tam = Math.round(Math.min(op.tamBotones, topeTam()) * 100); $('vo-tam').max = topeTam() * 100; poner('vo-tam', tam, tam + ' %');
    poner('vo-vol', Math.round(op.volumen * 100), op.volumen ? Math.round(op.volumen * 100) + ' %' : 'Silencio');
    $('vo-inv').checked = op.invertirY;
    pintarNivel();
  }
  function sonar() { if (ui.sfx && ui.sfx.click) ui.sfx.click(); }
  // En pantallas muy pequeñas, por encima del 110 % los botones se pisarían.
  function topeTam() { return Math.min(innerWidth, innerHeight) < 375 ? 1.1 : 1.3; }
  function aplicarTam() { document.documentElement.style.setProperty('--vo-tam', Math.min(op.tamBotones, topeTam())); }
  function aplicarTodo() { aplicarCalidad(); aplicarTam(); aplicarVolumen(); pintar(); }

  // ------------------------------------------------------------------ abrir y cerrar
  function abrir() {
    if (abierta || (jugando && ui.isBusy())) return;
    abierta = api.abierta = true;            // isBusy() ya es true: main.js para al jugador y suelta el ratón
    var i = ui.input;
    i.fwd = i.back = i.left = i.right = i.run = i.interact = false; i.lookX = i.lookY = i.joyX = i.joyY = 0;
    document.body.classList.add('ocupado');
    try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) {}
    el.capa.hidden = false; $('vo-lista').scrollTop = 0;
    pintar(); sonar();
    $('vo-listo').focus({ preventScroll: true });
  }
  function cerrar() {
    if (!abierta) return;
    abierta = api.abierta = false;
    if (document.activeElement) document.activeElement.blur();   // que Intro o Espacio no lo vuelvan a abrir
    el.capa.hidden = true;
    document.body.classList.toggle('ocupado', !!ui.isBusy());
    sonar();
    if (jugando && !tactil && !ui.isBusy() && !(ui.isPaused && ui.isPaused()) && typeof ui.onResume === 'function') ui.onResume();
  }

  function teclado(e) {
    if (!abierta) {
      if (e.code === 'KeyO' && jugando && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey && !ui.isBusy()) { e.preventDefault(); abrir(); }
      return;
    }
    e.stopImmediatePropagation();            // con el menú abierto, ninguna tecla llega al juego ni a otras extensiones
    if (e.code === 'Escape') { e.preventDefault(); cerrar(); return; }
    if (e.code !== 'Tab') return;
    var f = [].filter.call(el.capa.querySelectorAll('button,input'), function (x) { return x.offsetParent; });
    var fuera = !el.capa.contains(document.activeElement);
    if (fuera || document.activeElement === f[e.shiftKey ? 0 : f.length - 1]) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); }
  }

  // ------------------------------------------------------------------ botones táctiles para las teclas del texto
  // «E · Hablar · T · Viajar al Polígono»: en el móvil no hay tecla T, así que sale un botón.
  var textoVisto = null;
  function pulsar(letra) {
    ['keydown', 'keyup'].forEach(function (t) {
      document.body.dispatchEvent(new KeyboardEvent(t, { code: 'Key' + letra, key: letra.toLowerCase(), bubbles: true, cancelable: true }));
    });
  }
  function actualizarTeclas() {
    var p = $('prompt'), t = p && !p.classList.contains('oculto') ? p.textContent : '';
    if (t === textoVisto) return;
    textoVisto = t; el.teclas.textContent = '';
    var re = /(?:^|·\s*)([A-Z])\s*·/g, m;
    while ((m = re.exec(t))) {
      if (m[1] === 'E' || (m[1] === 'Y' && $('vt-abrir'))) continue;     // la tienda ya trae su botón
      (function (letra) {
        var b = document.createElement('div'); b.className = 'tbtn'; b.textContent = letra;
        b.setAttribute('role', 'button'); b.setAttribute('aria-label', 'Tecla ' + letra);
        b.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); pulsar(letra); });
        el.teclas.appendChild(b);
      })(m[1]);
    }
  }

  // ------------------------------------------------------------------ extensión
  var api = window.VoltioOpciones = { abierta: false, abrir: abrir, cerrar: cerrar };
  Object.defineProperty(api, 'valores', { get: function () { return limpiar(op); } });
  Object.defineProperty(api, 'calidad', { get: function () { return nivel; } });

  var pantallaT = 0, sombraN = 0;
  (window.VOLTIO_EXT = window.VOLTIO_EXT || []).push({
    id: 'movil',
    init: function (c) {
      if (ctx) return;
      ctx = c; ui = c.ui; tactil = !!ui.isTouch;
      var ocupado0 = ui.isBusy;
      ui.isBusy = function () { return abierta || ocupado0.apply(ui, arguments); };
      montar();
      autoNivel = nivelInicial();
      engancharVista();
      ajustarCamara(); aplicarTodo();
      window.addEventListener('resize', function () { ajustarCamara(); aplicarTam(); pintar(); });
      window.addEventListener('orientationchange', function () { setTimeout(function () { window.dispatchEvent(new Event('resize')); }, 350); });
      window.addEventListener('keydown', teclado, true);
      // El audio solo puede nacer de un gesto del jugador: el primero que haya.
      ['pointerup', 'click', 'keydown'].forEach(function (t) { window.addEventListener(t, capturarGeneral, { capture: true, once: true }); });
    },
    start: function () {
      if (jugando || !ctx) return;
      jugando = true; antes = performance.now();
      document.body.classList.remove('vo-menu');
      capturarGeneral();
    },
    update: function (dt) {
      if (!ctx) return;
      medir();
      ajustarNiebla(false);
      revisarT += dt; lucesT += dt; pantallaT += dt;
      if (revisarT > 2) { revisarT = 0; revisarEscena(); }
      if (lucesT > 0.4) { lucesT = 0; elegirLuces(); }
      var cada = NIVELES[nivel].cada;
      if (cada > 1 && ++sombraN % cada === 0) ctx.renderer.shadowMap.needsUpdate = true;
      if (pantallaT < 0.15) return;
      pantallaT = 0;
      var m = $('mision'), y = m ? Math.round(m.getBoundingClientRect().bottom) : 0;
      if (y !== el.misionY) { el.misionY = y; document.documentElement.style.setProperty('--vo-mision', (y || 54) + 'px'); }
      if (tactil) {
        if (el.teclas) actualizarTeclas();
        var r = $('t-run'); if (r) r.classList.toggle('on', !!ui.input.run);   // ui.js suelta «correr» al abrir un diálogo
      }
    }
  });
})();
