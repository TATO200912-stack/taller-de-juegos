/* Voltio — El electricista del barrio · ui.js (agente INTERFAZ)
   Script clásico: cuelga window.UI. Menú, HUD, diálogos, minijuegos, input y sonido. */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var SVGNS = 'http://www.w3.org/2000/svg';
  function S(tag, attrs, parent) {
    var el = document.createElementNS(SVGNS, tag);
    if (attrs) for (var k in attrs) if (attrs.hasOwnProperty(k)) el.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(el);
    return el;
  }
  function show(el) { if (el) el.classList.remove('oculto'); }
  function hide(el) { if (el) el.classList.add('oculto'); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function svgPoint(svg, e) {
    var p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY;
    var m = svg.getScreenCTM();
    return m ? p.matrixTransform(m.inverse()) : { x: 0, y: 0 };
  }

  /* =====================================================================
     SONIDO (WebAudio sintetizado; todo es seguro si no hay AudioContext)
     ===================================================================== */
  var actx = null, master = null, noiseBuf = null;
  function ensureAudio() {
    try {
      if (!actx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        actx = new AC();
        master = actx.createGain(); master.gain.value = 0.55; master.connect(actx.destination);
        noiseBuf = actx.createBuffer(1, actx.sampleRate, actx.sampleRate);
        var d = noiseBuf.getChannelData(0);
        for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (actx.state === 'suspended') actx.resume();
    } catch (e) { actx = null; }
  }
  function tone(freq, dur, type, vol, slideTo, delay) {
    if (!actx) return;
    try {
      var t = actx.currentTime + (delay || 0);
      var o = actx.createOscillator(), g = actx.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
    } catch (e) {}
  }
  function noise(dur, vol, ftype, freq, delay, q) {
    if (!actx || !noiseBuf) return;
    try {
      var t = actx.currentTime + (delay || 0);
      var s = actx.createBufferSource(); s.buffer = noiseBuf;
      s.playbackRate.value = 0.8 + Math.random() * 0.4;
      var f = actx.createBiquadFilter(); f.type = ftype || 'highpass'; f.frequency.value = freq || 2000; f.Q.value = q || 0.8;
      var g = actx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(f); f.connect(g); g.connect(master);
      s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
    } catch (e) {}
  }
  var lastStep = 0;
  var sfx = {
    click: function () { tone(1400, 0.035, 'square', 0.08, 900); },
    spark: function () {
      for (var i = 0; i < 6; i++) noise(0.03 + Math.random() * 0.05, 0.35, 'highpass', 2500 + Math.random() * 3000, i * 0.035 + Math.random() * 0.02);
      tone(3200, 0.08, 'sawtooth', 0.04, 900);
    },
    zap: function () {
      tone(85, 0.45, 'sawtooth', 0.35, 55);
      tone(100, 0.4, 'square', 0.15, 50, 0.02);
      for (var i = 0; i < 8; i++) noise(0.05, 0.4, 'highpass', 1500 + Math.random() * 4000, i * 0.045);
    },
    success: function () {
      var n = [523.25, 659.25, 783.99, 1046.5];
      for (var i = 0; i < n.length; i++) tone(n[i], 0.22, 'triangle', 0.18, null, i * 0.09);
      tone(1046.5, 0.5, 'sine', 0.08, null, 0.36);
    },
    fail: function () { tone(330, 0.18, 'square', 0.12, 250); tone(220, 0.32, 'square', 0.12, 140, 0.16); },
    step: function () {
      var now = Date.now(); if (now - lastStep < 120) return; lastStep = now;
      noise(0.07, 0.12, 'lowpass', 380 + Math.random() * 200, 0, 0.7);
      tone(70 + Math.random() * 25, 0.06, 'sine', 0.08, 45);
    },
    breaker: function () {
      noise(0.04, 0.5, 'bandpass', 1800, 0, 2.5);
      tone(140, 0.07, 'sine', 0.25, 60);
      noise(0.03, 0.25, 'bandpass', 3200, 0.03, 3);
    }
  };

  /* =====================================================================
     ESTADO "OCUPADO" + INPUT
     ===================================================================== */
  var busy = { dialog: false, mg: false, card: false };
  function isBusy() { return busy.dialog || busy.mg || busy.card; }
  var input = { fwd: false, back: false, left: false, right: false, run: false, interact: false,
                lookX: 0, lookY: 0, joyX: 0, joyY: 0 };
  function clearMove() {
    input.fwd = input.back = input.left = input.right = false; input.run = false;
    input.interact = false; input.joyX = input.joyY = 0;
  }
  function setBusy(key, val) {
    var before = isBusy();
    busy[key] = val;
    document.body.classList.toggle('ocupado', isBusy());
    if (!before && isBusy()) {
      clearMove();
      try { if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock(); } catch (e) {}
    }
  }
  var keyMap = { KeyW: 'fwd', ArrowUp: 'fwd', KeyS: 'back', ArrowDown: 'back', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
                 ShiftLeft: 'run', ShiftRight: 'run' };
  window.addEventListener('keydown', function (e) {
    if (busy.dialog) { dialogKey(e); return; }
    if (busy.card) { if (!e.repeat && (e.code === 'Enter' || e.code === 'Space')) { e.preventDefault(); closeCard(); } return; }
    if (busy.mg) return;
    var k = keyMap[e.code];
    if (k) { input[k] = true; if (e.code.indexOf('Arrow') === 0) e.preventDefault(); }
    if (e.code === 'KeyE' && !e.repeat) input.interact = true;
    if (!started && (e.code === 'Enter') && menuCb) startGame();
  });
  window.addEventListener('keyup', function (e) {
    var k = keyMap[e.code];
    if (k) input[k] = false;
  });
  window.addEventListener('blur', clearMove);

  /* =====================================================================
     MENÚ / PAUSA
     ===================================================================== */
  var started = false, menuCb = null, paused = false;
  var isTouch = false;
  try { isTouch = (('ontouchstart' in window) || navigator.maxTouchPoints > 0) && window.matchMedia && window.matchMedia('(pointer: coarse)').matches; } catch (e) {}

  function startGame() {
    if (started) return;
    started = true;
    ensureAudio(); sfx.click();
    hide($('menu')); show($('hud')); show($('mira'));
    if (isTouch) show($('tactil'));
    if (menuCb) menuCb();
  }
  function init(onStart) {
    menuCb = onStart || null;
    show($('menu')); hide($('hud'));
    var b = $('btn-empezar');
    if (b) b.onclick = startGame;
    var c = $('btn-continuar');
    if (c) c.onclick = function () {
      ensureAudio(); sfx.click(); paused = false; hide($('pausa'));
      if (typeof UI.onResume === 'function') UI.onResume();
    };
  }
  function pause(on) {
    if (on && (isBusy() || !started)) return;
    paused = !!on;
    if (paused) { clearMove(); show($('pausa')); } else hide($('pausa'));
  }

  /* =====================================================================
     HUD
     ===================================================================== */
  var lastPrompt = null;
  function setPrompt(text) {
    if (text === lastPrompt) return;
    lastPrompt = text;
    var p = $('prompt');
    if (text) { p.textContent = text; show(p); $('mira').classList.add('activa'); }
    else { hide(p); $('mira').classList.remove('activa'); }
  }
  function setMission(m) {
    var box = $('mision');
    if (!m) { hide(box); return; }
    $('mision-titulo').textContent = m.titulo || '';
    $('mision-cliente').textContent = m.cliente ? ('Cliente: ' + m.cliente) : '';
    var ul = $('mision-pasos'); ul.innerHTML = '';
    var actualMarcado = false;
    (m.pasos || []).forEach(function (p) {
      var li = document.createElement('li');
      if (p.hecho) li.className = 'hecho';
      else if (!actualMarcado) { li.className = 'actual'; actualMarcado = true; }
      var c = document.createElement('span'); c.className = 'chk';
      var t = document.createElement('span'); t.textContent = p.texto;
      li.appendChild(c); li.appendChild(t); ul.appendChild(li);
    });
    show(box);
  }
  var lastMoney = null;
  function setMoney(e) {
    var el = $('dinero');
    var v = Math.round((+e || 0) * 100) / 100;
    var txt;
    try { txt = v.toLocaleString('es-ES') + ' €'; } catch (er) { txt = v + ' €'; }
    el.textContent = txt;
    if (lastMoney !== null && v > lastMoney) { el.classList.remove('sube'); void el.offsetWidth; el.classList.add('sube'); }
    lastMoney = v;
  }
  function setLevel(n, xp01) {
    $('nivel-num').textContent = 'Nivel ' + (n || 0);
    $('xp-barra').style.width = (clamp(+xp01 || 0, 0, 1) * 100).toFixed(1) + '%';
  }
  var TOOLS = {
    destornillador: ['🪛', 'Destornillador'], polimetro: ['📟', 'Polímetro'], 'polímetro': ['📟', 'Polímetro'],
    alicates: ['🔧', 'Alicates'], bombilla: ['💡', 'Bombilla'], caja: ['🧰', 'Caja de herramientas'],
    herramientas: ['🧰', 'Caja de herramientas'], cables: ['🔌', 'Cables'], enchufe: ['🔌', 'Enchufe nuevo'],
    linterna: ['🔦', 'Linterna'], escalera: ['🪜', 'Escalera']
  };
  function setTool(nombre) {
    var k = nombre ? String(nombre).toLowerCase() : '';
    var d = TOOLS[k] || (nombre ? ['🧰', String(nombre).charAt(0).toUpperCase() + String(nombre).slice(1)] : ['✋', 'Manos']);
    var box = $('herramienta');
    box.querySelector('.ico').textContent = d[0];
    $('herramienta-nombre').textContent = d[1];
  }
  function toast(text) {
    var cont = $('toasts');
    while (cont.children.length >= 4) cont.removeChild(cont.firstChild);
    var t = document.createElement('div'); t.className = 'toast'; t.textContent = text;
    cont.appendChild(t);
    setTimeout(function () { t.classList.add('sale'); }, 2600);
    setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 3000);
  }
  function flash(color) {
    var f = $('flash');
    f.style.transition = 'none'; f.style.background = color || '#ffffff'; f.style.opacity = '0.9';
    void f.offsetWidth;
    f.style.transition = 'opacity .7s ease-out'; f.style.opacity = '0';
  }

  /* =====================================================================
     DIÁLOGO (cola de promesas)
     ===================================================================== */
  var dlgChain = Promise.resolve();
  var dlg = null; // {full, shown, timer, opciones, resolve}
  var dlgPending = 0;
  function dialog(nombre, texto, opciones) {
    var p;
    if (dlgPending === 0) {
      // nada en cola: se abre ya (isBusy() pasa a true de inmediato)
      p = new Promise(function (resolve) { openDialog(nombre, texto, opciones, resolve); });
    } else {
      p = dlgChain.then(function () {
        return new Promise(function (resolve) { openDialog(nombre, texto, opciones, resolve); });
      });
    }
    dlgPending++;
    dlgChain = p.then(function () { dlgPending--; }, function () { dlgPending--; });
    return p;
  }
  function openDialog(nombre, texto, opciones, resolve) {
    var ops = (opciones && opciones.length) ? opciones.slice() : ['Vale'];
    $('dialogo-nombre').textContent = nombre || '';
    $('dialogo-nombre').style.display = nombre ? '' : 'none';
    var txt = $('dialogo-texto'); txt.textContent = '';
    var cont = $('dialogo-opciones'); cont.innerHTML = '';
    dlg = { full: String(texto || ''), shown: 0, timer: null, n: ops.length, resolve: resolve };
    ops.forEach(function (o, i) {
      var b = document.createElement('button'); b.className = 'btn' + (i > 0 ? ' azul' : '');
      if (ops.length > 1) { var s = document.createElement('span'); s.className = 'num'; s.textContent = (i + 1); b.appendChild(s); }
      b.appendChild(document.createTextNode(o));
      b.onclick = function (ev) { ev.stopPropagation(); chooseDialog(i); };
      cont.appendChild(b);
    });
    setBusy('dialog', true);
    show($('dialogo'));
    var box = $('dialogo');
    box.onclick = function () { if (dlg && dlg.shown < dlg.full.length) finishTyping(); };
    dlg.timer = setInterval(function () {
      if (!dlg) return;
      dlg.shown = Math.min(dlg.full.length, dlg.shown + 2);
      txt.textContent = dlg.full.slice(0, dlg.shown);
      if (dlg.shown % 6 === 0) tone(520 + Math.random() * 120, 0.03, 'triangle', 0.025);
      if (dlg.shown >= dlg.full.length) { clearInterval(dlg.timer); dlg.timer = null; }
    }, 22);
  }
  function finishTyping() {
    if (!dlg) return;
    if (dlg.timer) clearInterval(dlg.timer); dlg.timer = null;
    dlg.shown = dlg.full.length; $('dialogo-texto').textContent = dlg.full;
  }
  function chooseDialog(i) {
    if (!dlg) return;
    var d = dlg; dlg = null;
    if (d.timer) clearInterval(d.timer);
    sfx.click();
    hide($('dialogo'));
    setBusy('dialog', false);
    d.resolve(i);
  }
  function dialogKey(e) {
    if (!dlg || e.repeat) return;
    if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyE') {
      e.preventDefault();
      if (dlg.shown < dlg.full.length) finishTyping();
      else if (dlg.n === 1) chooseDialog(0);
      return;
    }
    var m = /^(Digit|Numpad)([1-9])$/.exec(e.code);
    if (m) { var i = (+m[2]) - 1; if (i < dlg.n) chooseDialog(i); }
  }

  /* =====================================================================
     MISIÓN CUMPLIDA
     ===================================================================== */
  var cardResolve = null, cardTimer = null;
  function missionComplete(titulo, euros, xp) {
    return new Promise(function (resolve) {
      if (cardResolve) closeCard();
      cardResolve = resolve;
      $('cumplida-titulo').textContent = titulo || '';
      var eE = $('cumplida-euros'), eX = $('cumplida-xp');
      euros = +euros || 0; xp = +xp || 0;
      var t0 = performance.now();
      clearInterval(cardTimer);
      cardTimer = setInterval(function () {
        var k = Math.min(1, (performance.now() - t0) / 900);
        eE.textContent = '+' + Math.round(euros * k) + ' €';
        eX.textContent = '+' + Math.round(xp * k) + ' XP';
        if (k >= 1) clearInterval(cardTimer);
      }, 30);
      setBusy('card', true);
      show($('cumplida'));
      sfx.success();
      $('btn-cumplida').onclick = closeCard;
    });
  }
  function closeCard() {
    if (!cardResolve) return;
    var r = cardResolve; cardResolve = null;
    clearInterval(cardTimer); sfx.click();
    hide($('cumplida')); setBusy('card', false);
    r();
  }

  /* =====================================================================
     MINIJUEGOS: marco común
     ===================================================================== */
  var mg = null;
  function setMsg(text, cls) {
    var m = $('mj-msg'); m.textContent = text || ''; m.className = cls || '';
  }
  function endMinigame(ok) {
    if (!mg) return;
    var m = mg; mg = null;
    m.closed = true;
    m.timers.forEach(function (t) { clearTimeout(t); });
    try { if (m.cleanup) m.cleanup(); } catch (e) { console.warn(e); }
    hide($('minijuego')); $('mj-cuerpo').innerHTML = ''; $('mj-botones').innerHTML = '';
    setBusy('mg', false);
    m.resolve(!!ok);
  }
  function minigame(tipo, opts) {
    opts = opts || {};
    if (mg) endMinigame(false);
    return new Promise(function (resolve) {
      var def = MG[tipo];
      if (!def) { console.warn('UI.minigame: tipo desconocido', tipo); resolve(false); return; }
      var cuerpo = $('mj-cuerpo'); cuerpo.innerHTML = ''; $('mj-botones').innerHTML = ''; setMsg('');
      var me = { resolve: resolve, cleanup: null, closed: false, timers: [], done: false };
      mg = me;
      var ctx = {
        opts: opts, cuerpo: cuerpo, msg: setMsg,
        later: function (fn, ms) { var t = setTimeout(function () { if (!me.closed) fn(); }, ms); me.timers.push(t); return t; },
        loop: function (fn) {
          var last = performance.now();
          function f(now) { if (me.closed) return; var dt = Math.min(0.05, (now - last) / 1000); last = now; fn(dt, now); requestAnimationFrame(f); }
          requestAnimationFrame(f);
        },
        button: function (text, cls, onClick) {
          var b = document.createElement('button'); b.className = 'btn ' + (cls || ''); b.textContent = text;
          if (onClick) b.onclick = function () { if (!me.done) onClick(); };
          $('mj-botones').appendChild(b); return b;
        },
        isDone: function () { return me.done || me.closed; },
        finish: function (ok, delay) {
          if (me.done) return; me.done = true;
          setTimeout(function () { if (mg === me) endMinigame(ok); }, delay == null ? 1100 : delay);
        }
      };
      $('mj-titulo').textContent = def.titulo(opts);
      $('mj-instr').textContent = def.instr(opts);
      $('mj-salir').onclick = function () { sfx.click(); if (mg === me) endMinigame(false); };
      setBusy('mg', true);
      show($('minijuego'));
      try { me.cleanup = def.start(ctx) || null; }
      catch (e) { console.error(e); endMinigame(false); }
    });
  }
  function makeSvg(ctx, w, h) {
    var svg = S('svg', { viewBox: '0 0 ' + w + ' ' + h, preserveAspectRatio: 'xMidYMid meet' });
    ctx.cuerpo.appendChild(svg);
    return svg;
  }
  // chispazo animado en un punto
  function sparksAt(svg, x, y) {
    var g = S('g', { 'pointer-events': 'none' }, svg);
    var glow = S('circle', { cx: x, cy: y, r: 10, fill: '#fff6b0', opacity: 0.9 }, g);
    var rays = [];
    for (var i = 0; i < 14; i++) {
      var a = Math.random() * Math.PI * 2, sp = 120 + Math.random() * 260;
      rays.push({ a: a, sp: sp, l: S('line', { x1: x, y1: y, x2: x, y2: y, stroke: i % 3 ? '#ffd23f' : '#ffffff', 'stroke-width': 3, 'stroke-linecap': 'round' }, g) });
    }
    var t0 = performance.now();
    function f(now) {
      var t = (now - t0) / 1000;
      if (t > 0.45 || !g.parentNode) { if (g.parentNode) g.parentNode.removeChild(g); return; }
      glow.setAttribute('r', 10 + t * 120); glow.setAttribute('opacity', Math.max(0, 0.9 - t * 2.2));
      rays.forEach(function (r) {
        var d1 = r.sp * t, d0 = Math.max(0, d1 - 26);
        r.l.setAttribute('x1', x + Math.cos(r.a) * d0); r.l.setAttribute('y1', y + Math.sin(r.a) * d0 + 200 * t * t);
        r.l.setAttribute('x2', x + Math.cos(r.a) * d1); r.l.setAttribute('y2', y + Math.sin(r.a) * d1 + 260 * t * t);
        r.l.setAttribute('opacity', Math.max(0, 1 - t * 2.2));
      });
      requestAnimationFrame(f);
    }
    requestAnimationFrame(f);
  }
  // arrastre genérico con pointer events sobre un svg
  function dragHandler(svg, onDown, onMove, onUp) {
    var active = null;
    function down(e) {
      var p = svgPoint(svg, e);
      var h = onDown(p, e);
      if (h) { active = { id: e.pointerId, h: h }; try { svg.setPointerCapture(e.pointerId); } catch (er) {} e.preventDefault(); }
    }
    function move(e) { if (active && e.pointerId === active.id) { onMove(active.h, svgPoint(svg, e), e); e.preventDefault(); } }
    function up(e) {
      if (active && e.pointerId === active.id) { var h = active.h; active = null; try { svg.releasePointerCapture(e.pointerId); } catch (er) {} onUp(h, svgPoint(svg, e), e); }
    }
    svg.addEventListener('pointerdown', down);
    svg.addEventListener('pointermove', move);
    svg.addEventListener('pointerup', up);
    svg.addEventListener('pointercancel', up);
  }

  var MG = {};

  /* ---------------------------------------------------------------------
     MINIJUEGO 'bombilla'
     --------------------------------------------------------------------- */
  MG.bombilla = {
    titulo: function () { return 'Cambiar la bombilla'; },
    instr: function () { return 'Gira alrededor de la bombilla (o mantén el botón): primero hacia la izquierda ⟲ para desenroscar la fundida y luego hacia la derecha ⟳ para enroscar la nueva.'; },
    start: function (ctx) {
      var svg = makeSvg(ctx, 900, 500);
      var defs = S('defs', null, svg);
      var gl = S('radialGradient', { id: 'bGlass', cx: '0.38', cy: '0.35', r: '0.7' }, defs);
      var st1 = S('stop', { offset: '0', 'stop-color': '#ffffff' }, gl);
      var st2 = S('stop', { offset: '1', 'stop-color': '#9aa3ad' }, gl);
      var gm = S('linearGradient', { id: 'bMetal', x1: '0', y1: '0', x2: '1', y2: '0' }, defs);
      S('stop', { offset: '0', 'stop-color': '#8d939b' }, gm); S('stop', { offset: '.45', 'stop-color': '#eef1f4' }, gm); S('stop', { offset: '1', 'stop-color': '#7b828b' }, gm);
      var gw = S('radialGradient', { id: 'bWarm', cx: '0.5', cy: '0.5', r: '0.5' }, defs);
      S('stop', { offset: '0', 'stop-color': '#fff3b0', 'stop-opacity': '.9' }, gw); S('stop', { offset: '1', 'stop-color': '#ffd23f', 'stop-opacity': '0' }, gw);
      var cp = S('clipPath', { id: 'bThreadClip' }, defs); S('rect', { x: -30, y: 0, width: 60, height: 52, rx: 6 }, cp);

      // techo y portalámparas
      S('rect', { x: 0, y: 0, width: 900, height: 46, fill: '#e8e3d8' }, svg);
      S('rect', { x: 0, y: 46, width: 900, height: 6, fill: '#c9c2b3' }, svg);
      S('rect', { x: 420, y: 46, width: 60, height: 10, rx: 3, fill: '#f6f3ee', stroke: '#b8b0a0' }, svg);
      S('line', { x1: 450, y1: 56, x2: 450, y2: 104, stroke: '#2a2a2a', 'stroke-width': 6 }, svg);
      var CX = 450, BASEY = 176, CENTERY = BASEY + 52 + 78;
      var halo = S('circle', { cx: CX, cy: CENTERY, r: 230, fill: 'url(#bWarm)', opacity: 0 }, svg);
      var ring = S('circle', { cx: CX, cy: CENTERY, r: 150, fill: 'none', stroke: 'rgba(255,255,255,.12)', 'stroke-width': 18 }, svg);
      var prog = S('circle', { cx: CX, cy: CENTERY, r: 150, fill: 'none', stroke: '#ffd23f', 'stroke-width': 8, 'stroke-linecap': 'round',
                               transform: 'rotate(-90 ' + CX + ' ' + CENTERY + ')', 'stroke-dasharray': '0 1000' }, svg);
      var arrows = S('g', null, svg);
      var arrowTxt = S('text', { x: CX + 175, y: CENTERY + 8, fill: '#ffd23f', 'font-size': 48, 'font-family': 'Barlow', 'font-weight': 800 }, arrows);
      var arrowTxt2 = S('text', { x: CX - 210, y: CENTERY + 8, fill: '#ffd23f', 'font-size': 48, 'font-family': 'Barlow', 'font-weight': 800 }, arrows);

      var bulb = S('g', null, svg);
      function buildBulb(g, broken) {
        g.innerHTML = '';
        var th = S('g', { 'clip-path': 'url(#bThreadClip)' }, g);
        S('rect', { x: -30, y: 0, width: 60, height: 52, fill: 'url(#bMetal)' }, th);
        var lines = S('g', null, th);
        for (var i = -1; i < 7; i++) S('path', { d: 'M-32 ' + (i * 9) + ' L32 ' + (i * 9 + 6), stroke: '#6b727a', 'stroke-width': 3 }, lines);
        S('path', { d: 'M-10 52 L10 52 L6 60 L-6 60 Z', fill: '#2b2b2b' }, g);
        var glass = S('path', { d: 'M-30 52 C-30 70 -78 92 -78 150 A78 78 0 1 0 78 150 C78 92 30 70 30 52 Z',
                                fill: broken ? '#8f949b' : 'url(#bGlass)', stroke: broken ? '#5e636a' : '#c8ced6', 'stroke-width': 3, opacity: broken ? 0.95 : 0.96 }, g);
        S('path', { d: 'M-8 60 L-8 128 M8 60 L8 128', stroke: '#7d7d7d', 'stroke-width': 2 }, g);
        if (broken) {
          S('path', { d: 'M-8 128 Q-14 136 -4 140 M8 128 Q16 132 12 140', stroke: '#444', 'stroke-width': 2.5, fill: 'none' }, g);
          S('path', { d: 'M-40 112 Q-30 98 -14 104', stroke: '#3c3f44', 'stroke-width': 5, fill: 'none', opacity: 0.6 }, g);
        } else {
          S('path', { d: 'M-8 128 Q-4 120 0 128 Q4 136 8 128', stroke: '#b38b3a', 'stroke-width': 2.5, fill: 'none', id: 'fil' }, g);
        }
        var glint = S('ellipse', { cx: -30, cy: 132, rx: 10, ry: 26, fill: '#ffffff', opacity: 0.55 }, g);
        return { lines: lines, glint: glint, glass: glass };
      }
      // portalámparas encima de la bombilla (se dibuja después para tapar la rosca)
      var holder = S('g', null, svg);
      S('rect', { x: CX - 42, y: 100, width: 84, height: 84, rx: 10, fill: '#2d2f33', stroke: '#111', 'stroke-width': 2 }, holder);
      S('rect', { x: CX - 46, y: 168, width: 92, height: 18, rx: 6, fill: '#3a3d42' }, holder);
      S('rect', { x: CX - 34, y: 110, width: 10, height: 56, rx: 4, fill: '#4a4d52' }, holder);

      var phase = 'quitar'; // quitar -> cayendo -> poner -> hecho
      var NEED = 720, progress = 0, angleVis = 0, offset = 0, fallY = 0, fallV = 0;
      var parts = buildBulb(bulb, true);
      var holdDir = 0, wrongWarn = 0;

      function placeBulb() {
        var y = BASEY + offset + fallY;
        bulb.setAttribute('transform', 'translate(' + CX + ' ' + y + ')');
        parts.lines.setAttribute('transform', 'translate(0 ' + (((angleVis / 360) * 9) % 9) + ')');
        parts.glint.setAttribute('cx', (-30 + Math.sin(angleVis * Math.PI / 180) * 22).toFixed(1));
        var frac = progress / NEED;
        prog.setAttribute('stroke-dasharray', (frac * 942).toFixed(1) + ' 1000');
        ring.setAttribute('cy', CENTERY + offset); prog.setAttribute('cy', CENTERY + offset);
        prog.setAttribute('transform', 'rotate(-90 ' + CX + ' ' + (CENTERY + offset) + ')');
        arrows.setAttribute('transform', 'translate(0 ' + offset + ')');
      }
      function setPhaseUI() {
        if (phase === 'quitar') {
          arrowTxt.textContent = '⟲'; arrowTxt2.textContent = '⟲';
          ctx.msg('Desenrosca la bombilla fundida: gira hacia la IZQUIERDA ⟲');
          holdBtn.textContent = '⟲ Mantén para desenroscar';
        } else if (phase === 'poner') {
          arrowTxt.textContent = '⟳'; arrowTxt2.textContent = '⟳';
          ctx.msg('Ahora enrosca la nueva: gira hacia la DERECHA ⟳');
          holdBtn.textContent = '⟳ Mantén para enroscar';
        }
      }
      function addProgress(deg) {
        // deg > 0 = sentido horario (enroscar)
        if (phase !== 'quitar' && phase !== 'poner') return;
        var good = phase === 'quitar' ? -deg : deg;
        if (good < 0) {
          wrongWarn += -good;
          if (wrongWarn > 90) { wrongWarn = 0; ctx.msg(phase === 'quitar' ? '¡Hacia el otro lado! Así la aprietas más.' : '¡Hacia el otro lado! Así la sueltas.', 'mal'); sfx.click(); }
          return;
        }
        var before = progress;
        progress = Math.min(NEED, progress + good);
        angleVis += deg;
        if (Math.floor(before / 90) !== Math.floor(progress / 90)) tone(900 + Math.random() * 300, 0.02, 'square', 0.04);
        offset = phase === 'quitar' ? (progress / NEED) * 46 : 46 - (progress / NEED) * 46;
        if (progress >= NEED) {
          if (phase === 'quitar') {
            phase = 'cayendo'; sfx.click(); ctx.msg('¡Fuera! Ahí va la fundida…', 'bien');
            fallV = 0;
          } else {
            phase = 'hecho';
            progress = NEED; sfx.success();
            prog.setAttribute('stroke', '#3fd17a');
            if (ctx.opts.encender) { halo.setAttribute('opacity', 1); parts.glass.setAttribute('fill', '#fff7c8'); ctx.msg('¡Hágase la luz! Bombilla nueva funcionando.', 'bien'); }
            else ctx.msg('¡Bien apretada! Bombilla nueva colocada.', 'bien');
            ctx.finish(true, 1300);
          }
        }
      }
      var holdBtn = ctx.button('⟲ Mantén para desenroscar', 'azul');
      function holdStart(e) { e.preventDefault(); holdDir = phase === 'quitar' ? -1 : 1; }
      function holdEnd() { holdDir = 0; }
      holdBtn.addEventListener('pointerdown', holdStart);
      holdBtn.addEventListener('pointerup', holdEnd);
      holdBtn.addEventListener('pointerleave', holdEnd);
      holdBtn.addEventListener('pointercancel', holdEnd);
      holdBtn.style.touchAction = 'none';

      var lastAng = null;
      dragHandler(svg, function (p) {
        if (ctx.isDone()) return null;
        lastAng = Math.atan2(p.y - (CENTERY + offset), p.x - CX);
        return { k: 'rot' };
      }, function (h, p) {
        var a = Math.atan2(p.y - (CENTERY + offset), p.x - CX);
        var d = a - lastAng;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        lastAng = a;
        if (Math.hypot(p.x - CX, p.y - (CENTERY + offset)) < 25) return;
        addProgress(d * 180 / Math.PI);
      }, function () {});

      ctx.loop(function (dt) {
        if (holdDir && !ctx.isDone()) addProgress(holdDir * 300 * dt);
        if (phase === 'cayendo') {
          fallV += 1600 * dt; fallY += fallV * dt;
          bulb.setAttribute('opacity', Math.max(0, 1 - fallY / 300));
          if (fallY > 320) {
            phase = 'poner'; fallY = 0; progress = 0; offset = 46; angleVis = 0;
            parts = buildBulb(bulb, false); bulb.setAttribute('opacity', 1);
            setPhaseUI(); sfx.click();
          }
        }
        placeBulb();
      });
      setPhaseUI(); placeBulb();
      return function () { holdDir = 0; };
    }
  };

  /* ---------------------------------------------------------------------
     MINIJUEGO 'cables'
     --------------------------------------------------------------------- */
  function bornKind(label) {
    var l = String(label).trim().toUpperCase();
    if (l === 'L' || l === 'F' || l === 'FASE') return 'marron';
    if (l === 'N' || l === 'NEUTRO') return 'azul';
    return 'tierra';
  }
  MG.cables = {
    titulo: function () { return 'Conectar el enchufe'; },
    instr: function () { return 'Arrastra cada cable a su borne: marrón → fase (L), azul → neutro (N), verde-amarillo → tierra (⏚). Si te equivocas, chispazo: con 2 fallos se acaba.'; },
    start: function (ctx) {
      var bornes = (ctx.opts.bornes && ctx.opts.bornes.length) ? ctx.opts.bornes : ['L', 'N', '⏚'];
      var svg = makeSvg(ctx, 900, 520);
      var defs = S('defs', null, svg);
      var pat = S('pattern', { id: 'cTierra', patternUnits: 'userSpaceOnUse', width: 22, height: 22, patternTransform: 'rotate(35)' }, defs);
      S('rect', { width: 22, height: 22, fill: '#2ea043' }, pat); S('rect', { width: 9, height: 22, fill: '#ffd23f' }, pat);
      var tile = S('pattern', { id: 'cAzulejo', patternUnits: 'userSpaceOnUse', width: 90, height: 90 }, defs);
      S('rect', { width: 90, height: 90, fill: '#efe9dd' }, tile); S('rect', { width: 90, height: 90, fill: 'none', stroke: '#d8cfbe', 'stroke-width': 3 }, tile);
      var brass = S('linearGradient', { id: 'cLaton', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
      S('stop', { offset: 0, 'stop-color': '#f3d27a' }, brass); S('stop', { offset: 1, 'stop-color': '#b98d2c' }, brass);

      S('rect', { width: 900, height: 520, fill: 'url(#cAzulejo)' }, svg);
      // caja de empotrar
      S('rect', { x: 250, y: 40, width: 400, height: 440, rx: 34, fill: '#3a3f47', stroke: '#22262c', 'stroke-width': 6 }, svg);
      S('rect', { x: 272, y: 62, width: 356, height: 396, rx: 24, fill: '#2a2e35' }, svg);
      // tubo corrugado por donde vienen los cables
      S('rect', { x: 405, y: 430, width: 90, height: 90, fill: '#5a6170' }, svg);
      for (var r = 0; r < 6; r++) S('rect', { x: 400, y: 432 + r * 15, width: 100, height: 6, rx: 3, fill: '#4a505d' }, svg);
      // mecanismo del enchufe (visto por detrás)
      S('rect', { x: 300, y: 92, width: 300, height: 250, rx: 16, fill: '#f5f5f2', stroke: '#c9c9c2', 'stroke-width': 3 }, svg);
      S('rect', { x: 300, y: 92, width: 300, height: 34, rx: 16, fill: '#e6e6e0' }, svg);
      S('rect', { x: 425, y: 96, width: 50, height: 26, rx: 4, fill: '#c3c7cc', stroke: '#8f959c' }, svg); // clip tierra
      S('text', { x: 450, y: 160, 'text-anchor': 'middle', 'font-family': 'Barlow', 'font-weight': 700, 'font-size': 15, fill: '#8a8a84' }, svg).textContent = '16 A · 250 V~';
      S('circle', { cx: 395, cy: 200, r: 12, fill: '#cfd3d8', stroke: '#9aa0a7' }, svg);
      S('circle', { cx: 505, cy: 200, r: 12, fill: '#cfd3d8', stroke: '#9aa0a7' }, svg);

      var n = bornes.length, BY = 285;
      var bx = function (i) { return 450 + (i - (n - 1) / 2) * 92; };
      var bs = bornes.map(function (lab, i) {
        var x = bx(i), g = S('g', null, svg);
        S('rect', { x: x - 30, y: BY - 32, width: 60, height: 62, rx: 6, fill: 'url(#cLaton)', stroke: '#8a6a1c', 'stroke-width': 2 }, g);
        S('circle', { cx: x, cy: BY + 12, r: 11, fill: '#3b2c10' }, g); // agujero
        var screw = S('g', { transform: 'translate(' + x + ' ' + (BY - 12) + ')' }, g);
        S('circle', { r: 12, fill: '#d9dde2', stroke: '#7f868e', 'stroke-width': 2 }, screw);
        var slot = S('rect', { x: -9, y: -2, width: 18, height: 4, fill: '#596068' }, screw);
        var kind = bornKind(lab);
        var badgeCol = kind === 'marron' ? '#7a4a24' : (kind === 'azul' ? '#2f6fd6' : '#2ea043');
        S('rect', { x: x - 22, y: BY - 70, width: 44, height: 30, rx: 8, fill: badgeCol, stroke: '#fff', 'stroke-width': 2 }, g);
        S('text', { x: x, y: BY - 48, 'text-anchor': 'middle', 'font-family': 'Bungee, Barlow', 'font-size': 20, fill: '#fff' }, g).textContent = lab;
        var glow = S('rect', { x: x - 34, y: BY - 36, width: 68, height: 70, rx: 9, fill: 'none', stroke: '#ffd23f', 'stroke-width': 4, opacity: 0 }, g);
        return { x: x, y: BY + 12, kind: kind, slot: slot, glow: glow, used: false };
      });

      var colors = { marron: '#7a4a24', azul: '#2f6fd6', tierra: 'url(#cTierra)' };
      var dark = { marron: '#3e230f', azul: '#163a78', tierra: '#1b5e2a' };
      var kinds = ['marron', 'azul', 'tierra'];
      var starts = [{ x: 120, y: 200 }, { x: 790, y: 170 }, { x: 150, y: 400 }];
      // mezcla posiciones iniciales
      starts.sort(function () { return Math.random() - 0.5; });
      var wiresLayer = S('g', null, svg);
      var wires = kinds.map(function (k, i) {
        var ox = 430 + i * 20, oy = 520;
        var outl = S('path', { fill: 'none', stroke: dark[k], 'stroke-width': 20, 'stroke-linecap': 'round' }, wiresLayer);
        var core = S('path', { fill: 'none', stroke: colors[k], 'stroke-width': 14, 'stroke-linecap': 'round' }, wiresLayer);
        var tip = S('g', null, wiresLayer);
        S('circle', { r: 26, fill: 'rgba(255,255,255,0.001)' }, tip); // zona fácil de agarrar
        S('circle', { r: 11, fill: dark[k] }, tip);
        S('rect', { x: -4, y: -26, width: 8, height: 22, rx: 3, fill: '#d98a3a', stroke: '#9b5a1c' }, tip);
        var w = { k: k, ox: ox, oy: oy, sx: starts[i].x, sy: starts[i].y, x: starts[i].x, y: starts[i].y, outl: outl, core: core, tip: tip, done: false };
        return w;
      });
      function drawWire(w) {
        var d = 'M' + w.ox + ' ' + w.oy + ' C' + w.ox + ' ' + (w.oy - 140) + ' ' + w.x + ' ' + (w.y + 160) + ' ' + w.x + ' ' + (w.y + 18);
        w.outl.setAttribute('d', d); w.core.setAttribute('d', d);
        w.tip.setAttribute('transform', 'translate(' + w.x + ' ' + (w.y + 18) + ')');
      }
      wires.forEach(drawWire);
      var fails = 0, conectados = 0;
      ctx.msg('Conecta los 3 cables. Fallos: 0/2');

      dragHandler(svg, function (p) {
        if (ctx.isDone()) return null;
        var best = null, bd = 40;
        wires.forEach(function (w) {
          if (w.done) return;
          var d = Math.hypot(p.x - w.x, p.y - (w.y + 18 - 12));
          if (d < bd) { bd = d; best = w; }
        });
        if (best) { wiresLayer.appendChild(best.outl); wiresLayer.appendChild(best.core); wiresLayer.appendChild(best.tip); sfx.click(); }
        return best;
      }, function (w, p) {
        w.x = clamp(p.x, 20, 880); w.y = clamp(p.y - 6, 20, 470); drawWire(w);
        bs.forEach(function (b) { b.glow.setAttribute('opacity', (!b.used && Math.hypot(w.x - b.x, w.y + 18 - 12 - b.y) < 44) ? 0.9 : 0); });
      }, function (w) {
        bs.forEach(function (b) { b.glow.setAttribute('opacity', 0); });
        var tipY = w.y + 18 - 12;
        var target = null;
        bs.forEach(function (b) { if (!b.used && Math.hypot(w.x - b.x, tipY - b.y) < 44) target = b; });
        if (!target) return;
        if (target.kind === w.k) {
          target.used = true; w.done = true; conectados++;
          w.x = target.x; w.y = target.y - 6; drawWire(w);
          target.slot.setAttribute('transform', 'rotate(90)');
          sfx.click(); setTimeout(sfx.breaker, 80);
          if (conectados >= wires.length || conectados >= bs.length) {
            ctx.msg('¡Perfecto! Fase, neutro y tierra en su sitio.', 'bien'); sfx.success(); ctx.finish(true, 1300);
          } else ctx.msg('¡Bien! Borne apretado. Fallos: ' + fails + '/2', 'bien');
        } else {
          fails++;
          sparksAt(svg, target.x, target.y); sfx.spark();
          w.x = w.sx; w.y = w.sy; drawWire(w);
          if (fails >= 2) { ctx.msg('¡Otro chispazo! Dos fallos: repasa los colores y vuelve a intentarlo.', 'mal'); sfx.fail(); ctx.finish(false, 1700); }
          else ctx.msg('¡Chispazo! Ese cable no va ahí. Fallos: ' + fails + '/2', 'mal');
        }
      });
      return null;
    }
  };

  /* ---------------------------------------------------------------------
     MINIJUEGO 'cuadro'
     --------------------------------------------------------------------- */
  MG.cuadro = {
    titulo: function (o) {
      return o.modo === 'buscar' ? 'Buscar la avería' : (o.modo === 'cortar' ? 'Cortar la corriente' : 'Rearmar el cuadro');
    },
    instr: function (o) {
      var lin = o.lineas || ['Alumbrado', 'Enchufes', 'Cocina', 'Baño'];
      if (o.modo === 'buscar') return 'Ha saltado el diferencial. Baja todos los PIAs, sube el diferencial y ve subiendo los PIAs de uno en uno: el que lo haga saltar es el averiado. Déjalo bajado y el resto subido.';
      if (o.modo === 'cortar') return 'Baja el PIA de la línea «' + (lin[o.cortar | 0] || '?') + '» para trabajar sin tensión. Haz clic en las palancas para subirlas o bajarlas.';
      return 'Sube el IGA, el diferencial y todos los PIAs para devolver la luz. Haz clic en las palancas.';
    },
    start: function (ctx) {
      var o = ctx.opts, modo = o.modo || 'rearmar';
      var lineas = (o.lineas && o.lineas.length) ? o.lineas : ['Alumbrado', 'Enchufes', 'Cocina', 'Baño'];
      var n = lineas.length;
      var av = (typeof o.averiada === 'number') ? o.averiada : -1;
      var cut = (typeof o.cortar === 'number') ? o.cortar : 0;
      var b;
      if (o.estado && o.estado.length) { b = []; for (var i = 0; i < 2 + n; i++) b.push(!!o.estado[i]); }
      else if (modo === 'buscar') { b = [true, false]; for (var j = 0; j < n; j++) b.push(true); }
      else if (modo === 'cortar') { b = [true, true]; for (var j2 = 0; j2 < n; j2++) b.push(true); }
      else { b = [false, false]; for (var j3 = 0; j3 < n; j3++) b.push(j3 % 2 === 0); }
      UI.lastBreakers = b.slice();
      var amps = ['10 A', '16 A', '25 A', '20 A', '16 A', '16 A', '10 A', '20 A'];

      var svg = makeSvg(ctx, 900, 520);
      var defs = S('defs', null, svg);
      var gBox = S('linearGradient', { id: 'qCaja', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
      S('stop', { offset: 0, 'stop-color': '#eef0f3' }, gBox); S('stop', { offset: 1, 'stop-color': '#c9ced6' }, gBox);
      var gDev = S('linearGradient', { id: 'qDev', x1: 0, y1: 0, x2: 1, y2: 0 }, defs);
      S('stop', { offset: 0, 'stop-color': '#e6e8eb' }, gDev); S('stop', { offset: .5, 'stop-color': '#ffffff' }, gDev); S('stop', { offset: 1, 'stop-color': '#dcdfe3' }, gDev);
      var fl = S('filter', { id: 'qSombra', x: '-10%', y: '-10%', width: '130%', height: '130%' }, defs);
      S('feDropShadow', { dx: 0, dy: 4, stdDeviation: 4, 'flood-opacity': 0.35 }, fl);

      // pared + caja
      S('rect', { width: 900, height: 520, fill: '#d8d0bf' }, svg);
      S('rect', { x: 50, y: 22, width: 800, height: 476, rx: 22, fill: 'url(#qCaja)', stroke: '#9aa1ab', 'stroke-width': 4, filter: 'url(#qSombra)' }, svg);
      S('rect', { x: 72, y: 44, width: 756, height: 432, rx: 14, fill: '#2f343c' }, svg);
      S('rect', { x: 340, y: 52, width: 220, height: 34, rx: 6, fill: '#1f6feb' }, svg);
      S('text', { x: 450, y: 76, 'text-anchor': 'middle', 'font-family': 'Bungee, Barlow', 'font-size': 17, fill: '#fff' }, svg).textContent = 'CUADRO GENERAL';
      // símbolo de peligro
      var warn = S('g', { transform: 'translate(110 70)' }, svg);
      S('path', { d: 'M0 -20 L22 18 L-22 18 Z', fill: '#ffd23f', stroke: '#111', 'stroke-width': 3, 'stroke-linejoin': 'round' }, warn);
      S('path', { d: 'M2 -8 L-5 5 L1 5 L-3 14 L6 0 L0 0 Z', fill: '#111' }, warn);
      // carril DIN y peines
      var M = 60, gap = 16;
      var widths = [2 * M, 2 * M]; for (var k = 0; k < n; k++) widths.push(M);
      var total = widths.reduce(function (a, c) { return a + c; }, 0) + gap * 2;
      var x0 = 450 - total / 2, DY = 150, DH = 230;
      S('rect', { x: 86, y: DY + DH / 2 - 18, width: 728, height: 36, fill: '#9aa1ab' }, svg);
      S('rect', { x: 86, y: DY + DH / 2 - 8, width: 728, height: 16, fill: '#7d848e' }, svg);
      S('rect', { x: x0 - 10, y: DY - 26, width: total + 20, height: 14, rx: 4, fill: '#b7803a' }, svg); // peine de cobre

      var devs = [], xs = [];
      var cx = x0;
      for (var d = 0; d < 2 + n; d++) { xs.push(cx); cx += widths[d] + (d === 0 || d === 1 ? gap : 0); }

      function makeDevice(idx) {
        var x = xs[idx], w = widths[idx];
        var g = S('g', { style: 'cursor:pointer' }, svg);
        S('rect', { x: x + 2, y: DY, width: w - 4, height: DH, rx: 7, fill: 'url(#qDev)', stroke: '#8b939d', 'stroke-width': 2 }, g);
        S('rect', { x: x + 2, y: DY + 70, width: w - 4, height: 90, fill: 'rgba(0,0,0,.05)' }, g);
        var title, sub, tag;
        if (idx === 0) { title = 'IGA'; sub = '40 A'; tag = 'General'; }
        else if (idx === 1) { title = 'ID'; sub = '40A 30mA'; tag = 'Diferencial'; }
        else { title = 'PIA ' + (idx - 1); sub = amps[(idx - 2) % amps.length]; tag = lineas[idx - 2]; }
        S('text', { x: x + w / 2, y: DY + 28, 'text-anchor': 'middle', 'font-family': 'Bungee, Barlow', 'font-size': idx < 2 ? 22 : 14, fill: idx === 1 ? '#1f6feb' : '#2b2f36' }, g).textContent = title;
        S('text', { x: x + w / 2, y: DY + 50, 'text-anchor': 'middle', 'font-family': 'Barlow', 'font-weight': 700, 'font-size': 14, fill: '#555c66' }, g).textContent = sub;
        // ranura y palanca
        var lw = idx < 2 ? 64 : 34, lx = x + w / 2 - lw / 2;
        S('rect', { x: lx - 4, y: DY + 72, width: lw + 8, height: 86, rx: 6, fill: '#1d2026' }, g);
        var onTxt = S('text', { x: x + w / 2, y: DY + 67, 'text-anchor': 'middle', 'font-family': 'Barlow', 'font-weight': 800, 'font-size': 12, fill: '#1f9d55' }, g); onTxt.textContent = 'I ON';
        var offTxt = S('text', { x: x + w / 2, y: DY + 173, 'text-anchor': 'middle', 'font-family': 'Barlow', 'font-weight': 800, 'font-size': 12, fill: '#d93838' }, g); offTxt.textContent = 'O OFF';
        var lever = S('g', { style: 'transition:transform .12s ease-out' }, g);
        S('rect', { x: lx, y: DY + 94, width: lw, height: 38, rx: 6, fill: idx === 1 ? '#1f6feb' : '#22262d', stroke: '#000', 'stroke-width': 1.5 }, lever);
        S('rect', { x: lx + 4, y: DY + 98, width: lw - 8, height: 6, rx: 3, fill: 'rgba(255,255,255,.35)' }, lever);
        // indicador de estado (ventanita roja/verde)
        var ind = S('rect', { x: x + w / 2 - 12, y: DY + 180, width: 24, height: 8, rx: 2, fill: '#3fd17a' }, g);
        // test del diferencial
        if (idx === 1) {
          var test = S('g', { style: 'cursor:pointer' }, g);
          S('circle', { cx: x + w - 22, cy: DY + 200, r: 13, fill: '#ffd23f', stroke: '#8a6d00', 'stroke-width': 2 }, test);
          S('text', { x: x + w - 22, y: DY + 205, 'text-anchor': 'middle', 'font-family': 'Bungee, Barlow', 'font-size': 13, fill: '#222' }, test).textContent = 'T';
          S('text', { x: x + 24, y: DY + 205, 'text-anchor': 'middle', 'font-family': 'Barlow', 'font-size': 11, 'font-weight': 700, fill: '#555' }, g).textContent = 'TEST';
          test.addEventListener('click', function (e) {
            e.stopPropagation();
            if (ctx.isDone()) return;
            sfx.click();
            if (b[0] && b[1]) { b[1] = false; sfx.breaker(); render(); ctx.msg('Test correcto: el diferencial ha saltado. Súbelo otra vez.', ''); scheduleCheck(); }
            else ctx.msg('El test solo funciona con el IGA y el diferencial subidos.');
          });
        }
        // LED de línea con tensión (PIAs)
        var led = null;
        if (idx >= 2) {
          led = S('circle', { cx: x + w / 2, cy: DY + 202, r: 8, fill: '#333', stroke: '#111' }, g);
        }
        // etiqueta de papel
        S('rect', { x: x + 4, y: DY + DH + 12, width: w - 8, height: 26, rx: 3, fill: '#fffbe6', stroke: '#c9c0a0' }, svg);
        var tt = S('text', { x: x + w / 2, y: DY + DH + 30, 'text-anchor': 'middle', 'font-family': 'Barlow', 'font-weight': 700, 'font-size': (tag.length > 8 && w < 100) ? 11 : 13, fill: '#333' }, svg);
        tt.textContent = tag;
        g.addEventListener('click', function () {
          if (ctx.isDone()) return;
          toggle(idx);
        });
        return { lever: lever, ind: ind, led: led };
      }
      for (var q = 0; q < 2 + n; q++) devs.push(makeDevice(q));
      // indicador general de tensión
      var estadoTxt = S('text', { x: 450, y: 460, 'text-anchor': 'middle', 'font-family': 'Bungee, Barlow', 'font-size': 16, fill: '#ffd23f' }, svg);

      function render() {
        for (var i = 0; i < devs.length; i++) {
          devs[i].lever.style.transform = b[i] ? 'translateY(-14px)' : 'translateY(16px)';
          devs[i].ind.setAttribute('fill', b[i] ? '#3fd17a' : '#ff5a5a');
          if (devs[i].led) {
            var on = b[0] && b[1] && b[i];
            devs[i].led.setAttribute('fill', on ? '#7dff9e' : '#333');
            devs[i].led.setAttribute('stroke', on ? '#3fd17a' : '#111');
          }
        }
        var lin = 0; for (var k2 = 2; k2 < b.length; k2++) if (b[0] && b[1] && b[k2]) lin++;
        estadoTxt.textContent = (b[0] && b[1]) ? ('⚡ Líneas con tensión: ' + lin + ' de ' + n) : '✕ Sin tensión en la instalación';
        UI.lastBreakers = b.slice();
      }
      var lastRaised = -1;
      function toggle(i) {
        b[i] = !b[i];
        if (b[i]) lastRaised = i;
        sfx.breaker(); render();
        ctx.msg('');
        if (modo === 'buscar' && av >= 0 && b[0] && b[1] && b[2 + av]) {
          ctx.later(function () {
            b[1] = false; sfx.spark(); sfx.breaker(); render();
            sparksAt(svg, xs[1] + widths[1] / 2, DY + 110);
            if (lastRaised === 2 + av) ctx.msg('¡Ha saltado el diferencial al subir «' + lineas[av] + '»! Ahí está la avería.', 'mal');
            else ctx.msg('¡Salta otra vez! Baja los PIAs y súbelos de uno en uno.', 'mal');
          }, 260);
        }
        scheduleCheck();
      }
      var checkT = null;
      function scheduleCheck() {
        if (checkT) clearTimeout(checkT);
        checkT = ctx.later(check, 650);
      }
      function check() {
        if (ctx.isDone()) return;
        var ok = false, txt = '';
        if (modo === 'buscar') {
          ok = b[0] && b[1] && av >= 0 && !b[2 + av];
          for (var i = 0; i < n && ok; i++) if (i !== av && !b[2 + i]) ok = false;
          txt = '¡Encontrada! La avería está en «' + lineas[av] + '». El resto de la casa ya tiene luz.';
        } else if (modo === 'cortar') {
          ok = !b[2 + cut];
          txt = 'Línea «' + lineas[cut] + '» sin tensión. Ya puedes trabajar seguro.';
        } else {
          ok = b.every(function (v) { return v; });
          txt = '¡Cuadro rearmado! Vuelve la luz.';
        }
        if (ok) { UI.lastBreakers = b.slice(); ctx.msg(txt, 'bien'); sfx.success(); ctx.finish(true, 1500); }
      }
      render();
      ctx.msg(modo === 'buscar' ? 'El diferencial (ID) está bajado.' : (modo === 'cortar' ? 'Localiza la línea «' + lineas[cut] + '».' : 'La instalación está sin luz.'));
      scheduleCheck();
      return function () { UI.lastBreakers = b.slice(); };
    }
  };

  /* ---------------------------------------------------------------------
     MINIJUEGO 'polimetro'
     --------------------------------------------------------------------- */
  MG.polimetro = {
    titulo: function () { return 'Medir con el polímetro'; },
    instr: function (o) {
      return 'Gira la ruleta a V~ (corriente alterna), arrastra la punta roja y la negra a los ' + (o.punto === 'farola' ? 'dos bornes' : 'dos agujeros') + ' y lee la pantalla. Luego decide si hay tensión.';
    },
    start: function (ctx) {
      var o = ctx.opts;
      var volt = (o.voltaje == null) ? 230 : +o.voltaje;
      var svg = makeSvg(ctx, 900, 520);
      var defs = S('defs', null, svg);
      var gy = S('linearGradient', { id: 'pAm', x1: 0, y1: 0, x2: 1, y2: 1 }, defs);
      S('stop', { offset: 0, 'stop-color': '#ffe066' }, gy); S('stop', { offset: 1, 'stop-color': '#f2b800' }, gy);
      S('rect', { width: 900, height: 520, fill: '#2a3142' }, svg);
      S('rect', { x: 0, y: 0, width: 900, height: 520, fill: 'rgba(255,255,255,.03)' }, svg);

      // ---- punto de medida (derecha)
      var PX = 650, PY = 230;
      var contacts;
      if (o.punto === 'farola') {
        S('rect', { x: PX - 150, y: PY - 150, width: 300, height: 300, rx: 16, fill: '#3d4a3f', stroke: '#1c241e', 'stroke-width': 5 }, svg);
        S('text', { x: PX, y: PY - 112, 'text-anchor': 'middle', 'font-family': 'Bungee, Barlow', 'font-size': 16, fill: '#ffd23f' }, svg).textContent = 'REGISTRO FAROLA';
        S('rect', { x: PX - 110, y: PY - 50, width: 220, height: 100, rx: 8, fill: '#e9e6dd', stroke: '#888' }, svg);
        contacts = [{ x: PX - 50, y: PY + 10, lab: 'L' }, { x: PX + 50, y: PY + 10, lab: 'N' }];
        contacts.forEach(function (c) {
          S('rect', { x: c.x - 26, y: c.y - 38, width: 52, height: 64, rx: 5, fill: '#d6b24c', stroke: '#8a6a1c', 'stroke-width': 2 }, svg);
          S('circle', { cx: c.x, cy: c.y, r: 12, fill: '#3b2c10' }, svg);
          S('text', { x: c.x, y: c.y - 18, 'text-anchor': 'middle', 'font-family': 'Bungee, Barlow', 'font-size': 14, fill: '#3b2c10' }, svg).textContent = c.lab;
        });
      } else {
        S('rect', { x: PX - 150, y: PY - 150, width: 300, height: 300, rx: 28, fill: '#f7f7f4', stroke: '#c8c8c0', 'stroke-width': 4 }, svg);
        S('circle', { cx: PX, cy: PY, r: 112, fill: '#e8e8e3', stroke: '#cfcfc8', 'stroke-width': 3 }, svg);
        S('circle', { cx: PX, cy: PY, r: 96, fill: '#dcdcd5' }, svg);
        S('rect', { x: PX - 14, y: PY - 108, width: 28, height: 22, rx: 3, fill: '#b9bec4', stroke: '#868c93' }, svg);
        S('rect', { x: PX - 14, y: PY + 86, width: 28, height: 22, rx: 3, fill: '#b9bec4', stroke: '#868c93' }, svg);
        contacts = [{ x: PX - 48, y: PY }, { x: PX + 48, y: PY }];
        contacts.forEach(function (c) {
          S('circle', { cx: c.x, cy: c.y, r: 17, fill: '#1c1c1c' }, svg);
          S('circle', { cx: c.x, cy: c.y, r: 9, fill: '#000' }, svg);
        });
      }
      var ghl = contacts.map(function (c) { return S('circle', { cx: c.x, cy: c.y, r: 26, fill: 'none', stroke: '#ffd23f', 'stroke-width': 4, opacity: 0 }, svg); });

      // ---- polímetro (izquierda)
      var MX = 60, MY = 30, MW = 270, MH = 460;
      S('rect', { x: MX, y: MY, width: MW, height: MH, rx: 34, fill: 'url(#pAm)', stroke: '#9b7700', 'stroke-width': 4 }, svg);
      S('rect', { x: MX + 18, y: MY + 18, width: MW - 36, height: MH - 36, rx: 22, fill: '#1e2126' }, svg);
      S('text', { x: MX + MW / 2, y: MY + 46, 'text-anchor': 'middle', 'font-family': 'Bungee, Barlow', 'font-size': 14, fill: '#ffd23f' }, svg).textContent = 'VOLTIO DT-230';
      S('rect', { x: MX + 34, y: MY + 58, width: MW - 68, height: 92, rx: 8, fill: '#a7b8a0', stroke: '#5e6b59', 'stroke-width': 3 }, svg);
      var disp = S('text', { x: MX + MW - 52, y: MY + 124, 'text-anchor': 'end', 'font-family': 'Consolas, "Courier New", monospace', 'font-weight': 700, 'font-size': 50, fill: '#1b231a' }, svg);
      var unit = S('text', { x: MX + MW - 42, y: MY + 140, 'text-anchor': 'end', 'font-family': 'Barlow', 'font-weight': 800, 'font-size': 16, fill: '#1b231a' }, svg);
      // ruleta
      var RX = MX + MW / 2, RY = MY + 280, RR = 62;
      var posiciones = [{ id: 'OFF', ang: -150 }, { id: 'V~', ang: -60 }, { id: 'V⎓', ang: 0 }, { id: 'Ω', ang: 60 }, { id: 'A', ang: 130 }];
      var sel = 0;
      S('circle', { cx: RX, cy: RY, r: RR + 34, fill: '#2a2e35' }, svg);
      var labels = posiciones.map(function (pp, i) {
        var a = (pp.ang - 90) * Math.PI / 180;
        var g = S('g', { style: 'cursor:pointer' }, svg);
        S('circle', { cx: RX + Math.cos(a) * (RR + 30), cy: RY + Math.sin(a) * (RR + 30), r: 20, fill: 'rgba(255,255,255,0.001)' }, g);
        var t = S('text', { x: RX + Math.cos(a) * (RR + 30), y: RY + Math.sin(a) * (RR + 30) + 6, 'text-anchor': 'middle', 'font-family': 'Barlow', 'font-weight': 800, 'font-size': pp.id.length > 2 ? 14 : 18, fill: pp.id === 'V~' ? '#ffd23f' : '#e9eef7' }, g);
        t.textContent = pp.id;
        g.addEventListener('click', function (e) { e.stopPropagation(); setSel(i); });
        return t;
      });
      var knob = S('g', { style: 'cursor:pointer;transition:transform .15s' }, svg);
      S('circle', { cx: 0, cy: 0, r: RR, fill: '#111316', stroke: '#444a52', 'stroke-width': 4 }, knob);
      S('rect', { x: -14, y: -RR + 4, width: 28, height: 2 * RR - 8, rx: 12, fill: '#2d3138' }, knob);
      S('path', { d: 'M0 ' + (-RR + 6) + ' L-9 ' + (-RR + 26) + ' L9 ' + (-RR + 26) + ' Z', fill: '#ffd23f' }, knob);
      knob.addEventListener('click', function (e) { e.stopPropagation(); setSel((sel + 1) % posiciones.length); });
      // bornas de entrada
      var JC = { x: MX + 90, y: MY + MH - 50 }, JR = { x: MX + MW - 90, y: MY + MH - 50 };
      S('circle', { cx: JC.x, cy: JC.y, r: 16, fill: '#111', stroke: '#555', 'stroke-width': 3 }, svg);
      S('circle', { cx: JR.x, cy: JR.y, r: 16, fill: '#7a1010', stroke: '#c33', 'stroke-width': 3 }, svg);
      S('text', { x: JC.x, y: JC.y - 22, 'text-anchor': 'middle', 'font-family': 'Barlow', 'font-weight': 800, 'font-size': 12, fill: '#e9eef7' }, svg).textContent = 'COM';
      S('text', { x: JR.x, y: JR.y - 22, 'text-anchor': 'middle', 'font-family': 'Barlow', 'font-weight': 800, 'font-size': 12, fill: '#e9eef7' }, svg).textContent = 'VΩ';

      function setSel(i) {
        if (ctx.isDone()) return;
        sel = i; sfx.click();
        knob.setAttribute('transform', 'translate(' + RX + ' ' + RY + ') rotate(' + posiciones[i].ang + ')');
        labels.forEach(function (t, k) { t.setAttribute('fill', k === i ? '#ffd23f' : '#e9eef7'); t.setAttribute('font-size', k === i ? 21 : (posiciones[k].id.length > 2 ? 14 : 18)); });
        if (posiciones[i].id === 'A' && bothIn() && volt > 0) {
          sfx.spark(); flash('#ffffff'); ctx.msg('¡Cuidado! En amperios haces un cortocircuito. Para medir tensión usa V~.', 'mal');
        }
      }
      setSel(0);

      // ---- puntas
      var cablesL = S('g', null, svg);
      function makeProbe(color, dark, jack, sx, sy) {
        var cable = S('path', { fill: 'none', stroke: dark, 'stroke-width': 9, 'stroke-linecap': 'round' }, cablesL);
        var g = S('g', { style: 'cursor:grab' }, svg);
        S('rect', { x: -30, y: -10, width: 60, height: 160, fill: 'rgba(255,255,255,0.001)' }, g);
        S('rect', { x: -2.5, y: 0, width: 5, height: 34, rx: 2, fill: '#c9ced6', stroke: '#7b828b' }, g);
        S('ellipse', { cx: 0, cy: 40, rx: 15, ry: 7, fill: color, stroke: dark, 'stroke-width': 2 }, g);
        S('rect', { x: -10, y: 42, width: 20, height: 96, rx: 9, fill: color, stroke: dark, 'stroke-width': 2 }, g);
        for (var i = 0; i < 4; i++) S('rect', { x: -10, y: 60 + i * 14, width: 20, height: 4, fill: dark, opacity: 0.5 }, g);
        return { g: g, cable: cable, jack: jack, x: sx, y: sy, sx: sx, sy: sy, at: -1, dark: dark };
      }
      var red = makeProbe('#e0322f', '#7a1010', JR, 420, 300);
      var black = makeProbe('#2b2e33', '#0c0d0f', JC, 470, 320);
      var probes = [red, black];
      function drawProbe(p) {
        p.g.setAttribute('transform', 'translate(' + p.x + ' ' + p.y + ')');
        var hx = p.x, hy = p.y + 138;
        p.cable.setAttribute('d', 'M' + p.jack.x + ' ' + p.jack.y + ' C' + p.jack.x + ' ' + (p.jack.y + 90) + ' ' + hx + ' ' + (hy + 120) + ' ' + hx + ' ' + hy);
      }
      probes.forEach(drawProbe);
      function bothIn() { return red.at >= 0 && black.at >= 0 && red.at !== black.at; }

      dragHandler(svg, function (pt) {
        if (ctx.isDone()) return null;
        var best = null;
        for (var i = probes.length - 1; i >= 0; i--) {
          var p = probes[i];
          if (pt.x > p.x - 30 && pt.x < p.x + 30 && pt.y > p.y - 12 && pt.y < p.y + 150) { best = p; break; }
        }
        if (!best) return null;
        svg.appendChild(best.g); best.at = -1;
        return { p: best, dx: best.x - pt.x, dy: best.y - pt.y };
      }, function (h, pt) {
        h.p.x = clamp(pt.x + h.dx, 20, 880); h.p.y = clamp(pt.y + h.dy, 10, 500); drawProbe(h.p);
        contacts.forEach(function (c, i) { ghl[i].setAttribute('opacity', Math.hypot(h.p.x - c.x, h.p.y - c.y) < 34 ? 0.9 : 0); });
      }, function (h) {
        ghl.forEach(function (g) { g.setAttribute('opacity', 0); });
        var p = h.p;
        for (var i = 0; i < contacts.length; i++) {
          var c = contacts[i], other = p === red ? black : red;
          if (Math.hypot(p.x - c.x, p.y - c.y) < 34 && other.at !== i) {
            p.x = c.x; p.y = c.y; p.at = i; drawProbe(p); sfx.click();
            if (posiciones[sel].id === 'A' && bothIn() && volt > 0) { sfx.spark(); flash('#ffffff'); ctx.msg('¡Cuidado! En amperios haces un cortocircuito. Para medir tensión usa V~.', 'mal'); }
            return;
          }
        }
      });

      // ---- botones de respuesta
      var bSi = ctx.button('Hay tensión', '', function () { answer(true); });
      var bNo = ctx.button('No hay tensión', 'azul', function () { answer(false); });
      bSi.disabled = true; bNo.disabled = true;
      var measuredT = 0, measured = false;
      function answer(hay) {
        if (!measured) return;
        var ok = hay === (volt > 0);
        if (ok) {
          sfx.success();
          ctx.msg(volt > 0 ? '¡Correcto! Hay ' + volt + ' V: ¡ojo, que eso da calambre!' : '¡Correcto! 0 V: no hay tensión, se puede trabajar.', 'bien');
          ctx.finish(true, 1500);
        } else {
          sfx.fail();
          ctx.msg('¡No! Mira bien la pantalla: marcaba ' + (volt > 0 ? 'unos ' + volt + ' V' : '0 V') + '.', 'mal');
          ctx.finish(false, 1800);
        }
        bSi.disabled = true; bNo.disabled = true;
      }
      ctx.msg('Pon la ruleta en V~ y mete las dos puntas.');
      var jitT = 0, shown = '';
      ctx.loop(function (dt) {
        var mode = posiciones[sel].id, txt = '', u = '';
        var inn = bothIn();
        if (mode === 'OFF') { txt = ''; u = ''; }
        else if (mode === 'V~') { u = 'V~'; txt = inn ? (volt > 0 ? (volt - 1.5 + Math.random() * 2.2).toFixed(1) : (Math.random() * 0.3).toFixed(1)) : (Math.random() * 0.2).toFixed(1); }
        else if (mode === 'V⎓') { u = 'V⎓'; txt = inn ? (volt > 0 ? (Math.random() * 0.8 - 0.4).toFixed(1) : '0.0') : '0.0'; }
        else if (mode === 'Ω') { u = 'Ω'; txt = (inn && volt > 0) ? 'Err' : 'OL'; }
        else { u = 'A'; txt = (inn && volt > 0) ? 'FUSE' : '0.00'; }
        jitT += dt;
        if (jitT > 0.25 || mode === 'OFF' || shown === '') { jitT = 0; disp.textContent = txt; shown = txt || ' '; unit.textContent = u; }
        if (!measured && !ctx.isDone()) {
          if (mode === 'V~' && inn) {
            measuredT += dt;
            if (measuredT > 0.7) {
              measured = true; bSi.disabled = false; bNo.disabled = false;
              ctx.msg('Lectura estable. ¿Hay tensión o no?', '');
            }
          } else measuredT = 0;
        }
      });
      return null;
    }
  };

  /* =====================================================================
     CONTROLES TÁCTILES (móvil)
     ===================================================================== */
  function setupTouch() {
    if (!isTouch) return;
    var joy = $('joy'), pomo = $('joy-pomo'), jid = null, jc = null;
    function joyMove(e) {
      var r = joy.getBoundingClientRect();
      var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      var dx = (e.clientX - cx) / (r.width / 2), dy = (e.clientY - cy) / (r.height / 2);
      var l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
      pomo.style.transform = 'translate(' + (dx * 45) + 'px,' + (dy * 45) + 'px)';
      input.joyX = dx; input.joyY = -dy;
      input.fwd = dy < -0.35; input.back = dy > 0.35; input.left = dx < -0.35; input.right = dx > 0.35;
    }
    function joyEnd() {
      jid = null; pomo.style.transform = ''; input.joyX = input.joyY = 0;
      input.fwd = input.back = input.left = input.right = false;
    }
    joy.addEventListener('pointerdown', function (e) { if (isBusy()) return; jid = e.pointerId; try { joy.setPointerCapture(jid); } catch (er) {} joyMove(e); });
    joy.addEventListener('pointermove', function (e) { if (e.pointerId === jid) joyMove(e); });
    joy.addEventListener('pointerup', function (e) { if (e.pointerId === jid) joyEnd(); });
    joy.addEventListener('pointercancel', function (e) { if (e.pointerId === jid) joyEnd(); });

    var zona = $('zona-mirar'), lid = null, lx = 0, ly = 0;
    zona.addEventListener('pointerdown', function (e) { lid = e.pointerId; lx = e.clientX; ly = e.clientY; try { zona.setPointerCapture(lid); } catch (er) {} });
    zona.addEventListener('pointermove', function (e) {
      if (e.pointerId !== lid || isBusy()) return;
      input.lookX += (e.clientX - lx) * 1.6; input.lookY += (e.clientY - ly) * 1.6; lx = e.clientX; ly = e.clientY;
    });
    zona.addEventListener('pointerup', function (e) { if (e.pointerId === lid) lid = null; });
    zona.addEventListener('pointercancel', function (e) { if (e.pointerId === lid) lid = null; });

    var te = $('t-e'), tr = $('t-run'), tp = $('t-pausa');
    te.addEventListener('pointerdown', function (e) { e.preventDefault(); ensureAudio(); if (!isBusy()) input.interact = true; });
    tr.addEventListener('pointerdown', function (e) { e.preventDefault(); input.run = !input.run; tr.classList.toggle('on', input.run); });
    tp.addEventListener('pointerdown', function (e) { e.preventDefault(); pause(true); });
  }
  // tocar/clicar el prompt también interactúa
  function setupPrompt() {
    var p = $('prompt');
    if (p) p.addEventListener('pointerdown', function (e) { e.preventDefault(); if (!isBusy()) input.interact = true; });
  }

  /* =====================================================================
     API PÚBLICA
     ===================================================================== */
  var UI = window.UI = {
    init: init,
    isBusy: isBusy,
    setPrompt: setPrompt,
    setMission: setMission,
    setMoney: setMoney,
    setLevel: setLevel,
    setTool: setTool,
    toast: toast,
    flash: flash,
    dialog: dialog,
    minigame: minigame,
    missionComplete: missionComplete,
    input: input,
    sfx: sfx,
    lastBreakers: null,
    // extras (fuera del contrato, opcionales para main.js)
    pause: pause,                     // UI.pause(true/false): capa «Pausa» con botón «Continuar» (ignorado si isBusy())
    isPaused: function () { return paused; },
    onResume: null,                   // función que se llama al pulsar «Continuar» (gesto de usuario: buen sitio para requestPointerLock)
    isTouch: isTouch,                 // true en móvil/tablet: hay joystick, botón E y zona para mirar (input.lookX/lookY en píxeles; main.js los lee y pone a 0)
    ensureAudio: ensureAudio
  };

  function boot() { setupTouch(); setupPrompt(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
