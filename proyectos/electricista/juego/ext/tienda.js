// Voltio · extensión «tienda»: la tienda de la furgoneta (tecla Y junto a la furgoneta, botón «Tienda» en el móvil).
// Expone window.VoltioTienda = { abierta, tiene(id), gastar(id), abrir(), cerrar() }.
// Lo comprado se guarda en localStorage («voltio-tienda»).
(function () {
  'use strict';

  var CLAVE = 'voltio-tienda';
  var PARTIDAS = ['voltio-save', 'voltio-save-2'];
  var FURGOS = ['furgo', 'b2_furgo'];
  var ALCANCE = 2.6;            // metros para abrir la tienda
  var EXTRA_ESCALERA = 20;      // € por cada trabajo en altura
  var ENERGIA_S = 90, ENERGIA_VEL = 0.35;
  var BLANCO = 0xf4f5f2;        // color de la carrocería en props.js
  var AZUL_CALAMBRE = '#66ccff';

  var ICONOS = {
    linterna: '<path d="M6 20h16l8-6v20l-8-6H6z" fill="#1f6feb" stroke="#58a6ff"/><path d="M34 16l9-5M35 24h10M34 32l9 5" stroke="#ffd23f"/><path d="M12 24h5" stroke="#fff"/>',
    escalera: '<path d="M16 5L9 43M32 5l7 38" stroke="#ffd23f"/><path d="M15 13h18M13 21h22M12 29h24M10 37h28" stroke="#58a6ff"/>',
    guantes: '<path d="M14 43V28l-5-7c-1-3 2-5 4-3l4 4V8c0-4 5-4 5 0v10V6c0-4 5-4 5 0v12V8c0-4 5-4 5 0v12-6c0-4 5-4 5 0v16c0 5-3 8-5 10v3z" fill="#ffd23f" stroke="#b8901a"/><path d="M14 38h18" stroke="#1f6feb"/>',
    polimetro: '<rect x="11" y="5" width="26" height="38" rx="5" fill="#1f6feb" stroke="#58a6ff"/><rect x="15" y="10" width="18" height="10" rx="2" fill="#d8f5d0" stroke="none"/><circle cx="24" cy="31" r="6" fill="#0b1220" stroke="#ffd23f"/><path d="M24 31l3-4" stroke="#ffd23f"/>',
    bocadillo: '<path d="M5 23c0-9 9-13 19-13s19 4 19 13z" fill="#e0a458" stroke="#a86b26"/><path d="M5 27c4 4 7-2 11 1s7-2 11 1 8-3 16-2" stroke="#3fd17a"/><path d="M6 32h36c0 5-4 7-8 7H14c-4 0-8-2-8-7z" fill="#e0a458" stroke="#a86b26"/><path d="M16 17l3-2M25 16l3-2M33 18l2-1" stroke="#fff3c0"/>',
    pintura: '<rect x="6" y="7" width="30" height="13" rx="3" fill="#ffd23f" stroke="#b8901a"/><path d="M36 13h6v12H24v6" stroke="#58a6ff"/><rect x="20" y="31" width="8" height="13" rx="2" fill="#1f6feb" stroke="#58a6ff"/>'
  };

  var ARTICULOS = [
    { id: 'bocadillo', nombre: 'Bocadillo de tortilla', precio: 5, texto: 'Corres un 35 % más rápido durante minuto y medio.' },
    { id: 'guantes', nombre: 'Guantes aislantes', precio: 15, texto: 'Anulan el próximo calambre. Valen para una sola vez.' },
    { id: 'linterna', nombre: 'Linterna', precio: 35, texto: 'Se enciende sola de noche. Con la L la enciendes y la apagas.', tactil: 'Se enciende sola de noche. Con el botón «Luz» la enciendes y la apagas.' },
    { id: 'escalera', nombre: 'Escalera de tijera', precio: 45, texto: 'Cobras ' + EXTRA_ESCALERA + ' € más cada vez que cambias una bombilla o un farol.' },
    { id: 'polimetro', nombre: 'Polímetro pro', precio: 80, texto: 'Mide solo: sin selector ni puntas, lectura al instante.' }
  ];
  var PRECIO_COLOR = 30;
  var COLORES = [
    { id: 'blanco', nombre: 'Blanco', hex: '#f4f5f2' },
    { id: 'amarillo', nombre: 'Amarillo rayo', hex: '#ffd23f' },
    { id: 'menta', nombre: 'Verde menta', hex: '#8fd9b6' },
    { id: 'celeste', nombre: 'Celeste', hex: '#8cc8ff' },
    { id: 'naranja', nombre: 'Naranja butano', hex: '#ff8c3a' },
    { id: 'rosa', nombre: 'Rosa chicle', hex: '#f7a1c4' }
  ];

  var ctx = null, ui = null, listo = false, jugando = false, abierta = false, pulsado = false;
  var datos = vacio();
  var el = {};

  // ------------------------------------------------------------------ datos guardados
  // gasto: lo gastado en una partida que todavía no tiene guardado propio (durante la misión 1)
  function vacio() { return { linterna: false, escalera: false, polimetro: false, guantes: 0, energia: 0, colores: ['blanco'], color: 'blanco', gasto: 0 }; }
  function leer(clave) {
    try { var d = JSON.parse(localStorage.getItem(clave) || 'null'); return d && typeof d === 'object' ? d : null; } catch (e) { return null; }
  }
  function escribir(clave, d) { try { localStorage.setItem(clave, JSON.stringify(d)); } catch (e) {} }
  function guardar() { escribir(CLAVE, datos); }
  function num(v) { v = +v; return isFinite(v) && v > 0 ? v : 0; }
  function cargar() {
    var d = leer(CLAVE), n = vacio();
    if (d) {
      n.linterna = !!d.linterna; n.escalera = !!d.escalera; n.polimetro = !!d.polimetro;
      n.guantes = num(d.guantes) ? 1 : 0; n.energia = Math.min(ENERGIA_S, num(d.energia)); n.gasto = num(d.gasto);
      COLORES.forEach(function (c) {
        if (c.id !== 'blanco' && Array.isArray(d.colores) && d.colores.indexOf(c.id) >= 0) n.colores.push(c.id);
      });
      if (n.colores.indexOf(d.color) >= 0) n.color = d.color;
    }
    datos = n;
  }
  function hayPartida() { var d = leer(PARTIDAS[0]); return !!d && d.missionIndex > 0; }

  // Las misiones solo guardan el dinero al completarse: hay que descontar la compra de lo ya guardado,
  // o al recargar se recuperaría el dinero conservando el artículo.
  function descontarGuardado(precio) {
    if (hayPartida()) datos.gasto = 0; else datos.gasto += precio;
    PARTIDAS.forEach(function (clave) {
      var d = leer(clave);
      if (d && typeof d.money === 'number') { d.money = Math.max(0, d.money - precio); escribir(clave, d); }
    });
  }

  // ------------------------------------------------------------------ compra
  function estado() { return ctx.missions.state; }
  function ponerDinero(n) { estado().money = Math.max(0, n); ui.setMoney(estado().money); }
  function sonar(n) { try { if (ui.sfx && ui.sfx[n]) ui.sfx[n](); } catch (e) {} }

  function tiene(id) {
    if (id === 'guantes') return datos.guantes > 0;
    if (id === 'bocadillo') return datos.energia > 0;
    if (id === 'pintura') return datos.color !== 'blanco';
    return datos[id] === true;
  }
  function gastar(id) {
    if (!tiene(id)) return false;
    if (id === 'guantes') datos.guantes = 0;
    else if (id === 'bocadillo') datos.energia = 0;
    else return false;            // el resto no se gasta
    guardar();
    if (abierta) pintar();
    return true;
  }
  function cobrar(precio) {
    var falta = precio - estado().money;
    if (falta > 0) { aviso('No te llega: te faltan ' + euros(falta) + '.', 'mal'); sonar('fail'); return false; }
    ponerDinero(estado().money - precio);
    descontarGuardado(precio);
    return true;
  }
  function comprar(id) {
    var a = ARTICULOS.filter(function (x) { return x.id === id; })[0];
    if (!a || tiene(id) || !cobrar(a.precio)) return;
    if (id === 'guantes') datos.guantes = 1;
    else if (id === 'bocadillo') datos.energia = ENERGIA_S;
    else datos[id] = true;
    guardar();
    sonar('success');
    aviso(a.nombre + ': comprado.', 'bien');
    pintar();
  }
  function elegirColor(id) {
    var c = COLORES.filter(function (x) { return x.id === id; })[0];
    if (!c || datos.color === id) return;
    if (datos.colores.indexOf(id) < 0) {
      if (!cobrar(PRECIO_COLOR)) return;
      datos.colores.push(id);
      sonar('success');
    } else sonar('click');
    datos.color = id;
    guardar();
    pintarFurgos();
    aviso('Furgoneta pintada: ' + c.nombre.toLowerCase() + '.', 'bien');
    pintar();
  }

  // ------------------------------------------------------------------ panel
  var CSS = [
    '#vt-capa{position:fixed;inset:0;z-index:37;display:flex;align-items:center;justify-content:center;background:rgba(3,6,14,.7);padding:10px}',
    '#vt-capa.vt-no,#vt-abrir.vt-no,#vt-luz.vt-no,#vt-energia.vt-no{display:none}',
    '#vt-panel{width:min(820px,100%);max-height:calc(100vh - 20px);max-height:calc(100dvh - 20px);display:flex;flex-direction:column;background:rgba(14,22,42,.97);border:2px solid #1f6feb;border-radius:20px;box-shadow:0 24px 70px rgba(0,0,0,.6);overflow:hidden;color:#fff;font-family:Barlow,system-ui,sans-serif}',
    '#vt-cab{display:flex;align-items:center;gap:12px;padding:14px 18px;background:#1f6feb}',
    '#vt-cab h2{flex:1;margin:0;font:400 24px/1.1 Bungee,Barlow,sans-serif;color:#ffd23f}',
    '#vt-dinero{font:400 20px/1 Bungee,Barlow,sans-serif;white-space:nowrap}',
    '#vt-cerrar{font-size:15px;padding:9px 16px}',
    '#vt-lista{overflow-y:auto;scrollbar-width:thin;scrollbar-color:#58a6ff transparent;-webkit-overflow-scrolling:touch;touch-action:pan-y;overscroll-behavior:contain;padding:4px 18px}',
    '.vt-fila{display:grid;grid-template-columns:48px 1fr auto;gap:4px 14px;align-items:center;padding:12px 0;border-bottom:1px solid rgba(88,166,255,.25)}',
    '.vt-fila:last-child{border-bottom:0}',
    '.vt-fila svg{width:48px;height:48px;fill:none;stroke-width:2.5;stroke-linecap:round;stroke-linejoin:round}',
    '.vt-fila b{display:block;font-size:18px;line-height:1.2}',
    '.vt-fila p{margin:2px 0 0;font-size:15px;line-height:1.3;color:#c9d6ee}',
    '.vt-fila .btn{min-width:108px;min-height:44px;padding:8px 14px;font-size:16px}',
    '.vt-fila .btn.vt-caro{background:#2b3548;color:#c9d6ee;box-shadow:0 4px 0 #151b27}',
    '.vt-tuyo{min-width:108px;text-align:center;font-weight:800;font-size:15px;color:#3fd17a}',
    '#vt-colores{grid-column:2/-1;display:flex;flex-wrap:wrap;gap:10px;margin-top:6px}',
    '#vt-colores button{width:46px;height:46px;border-radius:50%;border:3px solid rgba(255,255,255,.35);cursor:pointer;padding:0}',
    '#vt-colores button.vt-puesto{border-color:#fff;box-shadow:0 0 0 3px #1f6feb}',
    '#vt-pie{min-height:44px;padding:11px 18px;font-weight:700;font-size:16px;background:rgba(0,0,0,.25)}',
    '#vt-pie.bien{color:#3fd17a}#vt-pie.mal{color:#ff8a8a}',
    '#vt-panel button:focus-visible{outline:3px solid #fff;outline-offset:2px}',
    '#vt-abrir{position:fixed;left:50%;bottom:calc(18% + 54px);transform:translateX(-50%);z-index:14;font-size:16px;padding:10px 22px}',
    '#vt-luz{position:fixed;right:16px;bottom:200px;width:48px;height:48px;z-index:14;border-radius:50%;border:2px solid #fff;background:rgba(255,255,255,.6);color:#0b1220;font:400 12px/1 Bungee,Barlow,sans-serif;padding:0;touch-action:none}',
    '#vt-luz.on{background:#ffd23f}',
    '#vt-energia{font-weight:700;font-size:15px}',
    'body.ocupado #vt-abrir,body.ocupado #vt-luz{display:none}',
    '@media (max-width:700px){#vt-abrir{bottom:calc(30% + 50px)}#vt-cab{padding:10px 12px;gap:10px}#vt-cab h2{font-size:17px}#vt-dinero{font-size:16px}#vt-lista{padding:2px 12px}',
    '.vt-fila{grid-template-columns:38px 1fr auto;gap:4px 10px}.vt-fila svg{width:38px;height:38px}.vt-fila b{font-size:16px}.vt-fila p{font-size:14px}.vt-fila .btn,.vt-tuyo{min-width:84px}.vt-fila .btn{padding:8px 10px}#vt-colores{grid-column:1/-1}}',
    '@media (max-height:460px){#vt-cab{padding:7px 14px}.vt-fila{padding:7px 0}#vt-pie{min-height:0;padding:6px 18px}}'
  ].join('\n');

  function euros(n) { return (Math.round(n * 100) / 100).toLocaleString('es-ES') + ' €'; }
  function icono(id) { return '<svg viewBox="0 0 48 48" aria-hidden="true">' + ICONOS[id] + '</svg>'; }
  function nodo(tag, id, clase, texto) {
    var n = document.createElement(tag);
    n.id = id; if (clase) n.className = clase; if (texto) n.textContent = texto;
    return n;
  }
  function ver(n, si) { n.classList.toggle('vt-no', !si); }

  function construir() {
    var st = nodo('style', 'vt-estilo'); st.textContent = CSS; document.head.appendChild(st);
    el.capa = nodo('div', 'vt-capa', 'vt-no');
    el.capa.innerHTML = '<div id="vt-panel" role="dialog" aria-modal="true" aria-labelledby="vt-titulo">' +
      '<div id="vt-cab"><h2 id="vt-titulo">Tienda</h2><span id="vt-dinero"></span><button id="vt-cerrar" class="btn gris" type="button">Cerrar</button></div>' +
      '<div id="vt-lista"></div><div id="vt-pie" role="status"></div></div>';
    document.body.appendChild(el.capa);
    el.lista = document.getElementById('vt-lista');
    el.dinero = document.getElementById('vt-dinero');
    el.pie = document.getElementById('vt-pie');
    // el toque que abre la tienda (botón E) termina con un «click» sobre el panel recién abierto: no cuenta
    el.capa.addEventListener('pointerdown', function () { pulsado = true; });
    el.capa.addEventListener('click', function (e) {
      if (!pulsado && e.detail > 0) return;
      var b = e.target.closest ? e.target.closest('button') : null;
      if (e.target === el.capa || (b && b.id === 'vt-cerrar')) { cerrar(); return; }
      if (!b) return;
      if (b.dataset.art) comprar(b.dataset.art);
      else if (b.dataset.color) elegirColor(b.dataset.color);
    });
    el.abrir = nodo('button', 'vt-abrir', 'btn azul vt-no', 'Tienda'); el.abrir.type = 'button';
    el.abrir.addEventListener('click', function () { abrir(); });
    el.luz = nodo('button', 'vt-luz', 'vt-no', 'LUZ'); el.luz.type = 'button';
    el.luz.setAttribute('aria-label', 'Encender o apagar la linterna');
    el.luz.addEventListener('pointerdown', function (e) { e.preventDefault(); alternarLuz(); });
    document.body.appendChild(el.abrir); document.body.appendChild(el.luz);
    el.energia = nodo('div', 'vt-energia', 'chip vt-no');
    (document.getElementById('stats') || document.body).appendChild(el.energia);
  }

  function aviso(t, clase) { el.pie.textContent = t; el.pie.className = clase || ''; }

  function pintar() {
    var dinero = estado().money, foco = document.activeElement && document.activeElement.dataset || {};
    el.dinero.textContent = euros(dinero);
    var h = ARTICULOS.map(function (a) {
      var mio = tiene(a.id), texto = ui.isTouch && a.tactil || a.texto;
      var tuyo = a.id === 'bocadillo' ? 'Con energía' : a.id === 'guantes' ? 'Puestos' : 'Comprado';
      return '<div class="vt-fila">' + icono(a.id) + '<div><b>' + a.nombre + '</b><p>' + texto + '</p></div>' +
        (mio ? '<span class="vt-tuyo">' + tuyo + '</span>'
          : '<button type="button" class="btn' + (dinero < a.precio ? ' vt-caro' : '') + '" data-art="' + a.id + '" aria-label="Comprar ' + a.nombre + ' por ' + a.precio + ' euros">' + a.precio + ' €</button>') + '</div>';
    }).join('');
    h += '<div class="vt-fila">' + icono('pintura') + '<div><b>Pintura de furgoneta</b><p>Cada color cuesta ' + PRECIO_COLOR + ' €. Los que ya tienes se cambian gratis.</p></div><span></span><div id="vt-colores">' +
      COLORES.map(function (c) {
        var mio = datos.colores.indexOf(c.id) >= 0, et = c.nombre + (datos.color === c.id ? ' (puesto)' : mio ? ' (tuyo)' : ', ' + PRECIO_COLOR + ' €');
        return '<button type="button" data-color="' + c.id + '" title="' + et + '" aria-label="' + et + '" class="' + (datos.color === c.id ? 'vt-puesto' : '') + '" style="background:' + c.hex + '"></button>';
      }).join('') + '</div></div>';
    el.lista.innerHTML = h;
    var sel = foco.art ? '[data-art="' + foco.art + '"]' : foco.color ? '[data-color="' + foco.color + '"]' : null;
    var b = sel && el.lista.querySelector(sel);
    if (b) b.focus({ preventScroll: true });
  }

  function furgoCerca() {
    var P = ctx.player;
    return ctx.world.spots.some(function (s) { return FURGOS.indexOf(s.id) >= 0 && Math.hypot(s.x - P.x, s.z - P.z) < ALCANCE; });
  }
  function ocupado() { return ui.isBusy() || !!(ui.isPaused && ui.isPaused()); }

  function abrir() {
    if (!listo || !jugando || abierta || ocupado() || !furgoCerca()) return false;
    pulsado = false;
    abierta = true;                       // antes de soltar el ratón: así main.js no lo toma por una pausa
    var i = ui.input || {};
    i.fwd = i.back = i.left = i.right = i.run = i.interact = false; i.lookX = i.lookY = i.joyX = i.joyY = 0;
    document.body.classList.add('ocupado');
    try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) {}
    aviso('¿Qué te llevas?');
    pintar(); ver(el.abrir, false); ver(el.capa, true); el.lista.scrollTop = 0;
    sonar('click');
    return true;
  }
  function cerrar() {
    if (!abierta) return;
    abierta = false;
    if (document.activeElement && el.capa.contains(document.activeElement)) document.activeElement.blur();
    ver(el.capa, false);
    document.body.classList.toggle('ocupado', !!ui.isBusy());
    if (!ui.isBusy() && !ui.isTouch && typeof ui.onResume === 'function') ui.onResume();   // vuelve a capturar el ratón
  }

  function tecla(e) {
    if (!jugando || e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
    if (abierta) {
      if (e.code === 'KeyY' || e.code === 'Escape') { e.preventDefault(); cerrar(); }
      return;
    }
    if (ocupado()) return;
    if (e.code === 'KeyY') abrir();
    else if (e.code === 'KeyL') alternarLuz();
  }

  // ------------------------------------------------------------------ efectos: linterna
  var foco = null, noche = false, luzManual = null;
  function alternarLuz() {
    if (!datos.linterna || ocupado()) return;
    luzManual = !luzEncendida();
    sonar('click');
  }
  function luzEncendida() { return datos.linterna && (luzManual === null ? noche : luzManual); }
  function actualizarLuz() {
    if (datos.linterna && !foco) {
      foco = new THREE.SpotLight(0xfff1d0, 0, 26, 0.5, 0.5, 1.1);
      foco.position.set(0.2, -0.15, 0);
      foco.target.position.set(0, 0, -6);
      ctx.camera.add(foco); ctx.camera.add(foco.target);
    }
    var si = luzEncendida();
    if (foco) foco.intensity = si ? 1.2 : 0;   // se apaga con la intensidad: quitar la luz recompilaría los materiales
    ver(el.luz, datos.linterna && ui.isTouch);
    el.luz.classList.toggle('on', si);
  }

  // ------------------------------------------------------------------ efectos: pintura
  var chapa = null, furgosVistas = [];
  function pintarFurgos() {
    ctx.world.spots.forEach(function (s) {
      if (FURGOS.indexOf(s.id) < 0 || !s.obj || !s.obj.traverse || furgosVistas.indexOf(s.obj) >= 0) return;
      furgosVistas.push(s.obj);
      s.obj.traverse(function (m) {
        // la chapa comparte material con otros objetos: la furgoneta pasa a tener el suyo
        if (!m.isMesh || Array.isArray(m.material) || !m.material.color || m.material.map || m.material.color.getHex() !== BLANCO) return;
        if (!chapa) chapa = m.material.clone();
        m.material = chapa;
      });
    });
    var c = COLORES.filter(function (x) { return x.id === datos.color; })[0];
    if (chapa && c) chapa.color.set(c.hex);
  }

  // ------------------------------------------------------------------ efectos: escalera
  var tijera = null, tijeraT = 0;
  function montarTijera() {
    var g = new THREE.Group();
    var alu = new THREE.MeshStandardMaterial({ color: 0xc2c8ce, metalness: 0.6, roughness: 0.4 });
    var ama = new THREE.MeshStandardMaterial({ color: 0xffd23f, roughness: 0.6 });
    function caja(p, w, h, d, m, x, y, z) { var b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = true; p.add(b); }
    [-1, 1].forEach(function (s) {
      var lado = new THREE.Group(); lado.position.y = 1.75; lado.rotation.x = -s * 0.24;
      caja(lado, 0.05, 1.8, 0.04, alu, -0.23, -0.9, 0); caja(lado, 0.05, 1.8, 0.04, alu, 0.23, -0.9, 0);
      for (var i = 1; i < 6; i++) caja(lado, 0.46, 0.03, s > 0 ? 0.09 : 0.03, alu, 0, -i * 0.3, 0);
      g.add(lado);
    });
    caja(g, 0.52, 0.05, 0.22, ama, 0, 1.76, 0);
    return g;
  }
  function ponerTijera() {
    var P = ctx.player, mejor = null, md = 4;
    ctx.world.spots.forEach(function (s) {
      if (s.kind !== 'lampara' && s.kind !== 'farola') return;
      var d = Math.hypot(s.x - P.x, s.z - P.z);
      if (d < md) { md = d; mejor = s; }
    });
    if (!mejor) return;
    if (!tijera) tijera = montarTijera();
    var dx = P.x - mejor.x, dz = P.z - mejor.z, l = Math.hypot(dx, dz) || 1, sep = mejor.kind === 'farola' ? 0.6 : 0;
    tijera.position.set(mejor.x + dx / l * sep, 0.02, mejor.z + dz / l * sep);
    tijera.rotation.y = Math.atan2(dx, dz);
    ctx.scene.add(tijera); tijeraT = 25;
  }

  // ------------------------------------------------------------------ efectos: envolver la interfaz
  var tapando = false, calambresVistos = 0;
  function envolver() {
    var busy0 = ui.isBusy, flash0 = ui.flash, toast0 = ui.toast, mini0 = ui.minigame, zap0 = ui.sfx && ui.sfx.zap;
    ui.isBusy = function () { return abierta || busy0.apply(ui, arguments); };

    // Guantes: missions.js suma el calambre, llama a flash, a zap, resta 20 € y avisa, todo seguido.
    // Se reconoce porque state.shocks acaba de subir; se deja el dinero y la cuenta como estaban.
    // (Los calambres de misiones2 se consultan con tiene('guantes') / gastar('guantes').)
    ui.flash = function (color) {
      var s = estado(), nuevo = (s.shocks | 0) > calambresVistos;
      calambresVistos = s.shocks | 0;
      if (color === AZUL_CALAMBRE && nuevo && tiene('guantes')) {
        var antes = s.money;
        gastar('guantes');
        s.shocks--; calambresVistos = s.shocks;
        tapando = true;
        Promise.resolve().then(function () {
          tapando = false;
          ponerDinero(antes);
          sonar('spark');
          toast0.call(ui, 'Los guantes te han salvado del calambre. Se han quemado: compra otros en la furgoneta.');
          toast0.call(ui, 'Antes de tocar nada, corta la corriente.');
        });
        return;
      }
      return flash0.apply(ui, arguments);
    };
    ui.toast = function () { if (!tapando) return toast0.apply(ui, arguments); };
    if (zap0) ui.sfx.zap = function () { if (!tapando) return zap0.apply(ui.sfx, arguments); };

    ui.minigame = function (tipo, opts) {
      if (tipo === 'polimetro' && tiene('polimetro')) {
        var v = num(opts && opts.voltaje);
        sonar('success');
        ui.toast('Polímetro pro: ' + v + ' V. ' + (v ? 'Hay tensión.' : 'No hay tensión.'));
        return Promise.resolve(true);
      }
      var p = mini0.apply(ui, arguments);
      if (tipo !== 'bombilla' || !tiene('escalera')) return p;
      ponerTijera();
      return Promise.resolve(p).then(function (ok) {
        if (ok) { ponerDinero(estado().money + EXTRA_ESCALERA); ui.toast('Trabajo en altura con tu escalera: +' + EXTRA_ESCALERA + ' €'); }
        return ok;
      });
    };

    var noche0 = ctx.world.setNight;
    if (typeof noche0 === 'function') ctx.world.setNight = function (n) {
      if (!!n !== noche) { noche = !!n; luzManual = null; }
      return noche0.apply(ctx.world, arguments);
    };
  }

  // ------------------------------------------------------------------ efectos: bocadillo
  var antesX = null, antesZ = null, guardarT = 0;
  function libre(x, z) {
    return !ctx.world.colliders.some(function (c) { return x > c.minX - 0.3 && x < c.maxX + 0.3 && z > c.minZ - 0.3 && z < c.maxZ + 0.3; });
  }
  function actualizarEnergia(dt) {
    var P = ctx.player;
    if (datos.energia > 0 && !ocupado()) {
      var dx = P.x - antesX, dz = P.z - antesZ, d = Math.hypot(dx, dz);
      if (antesX !== null && d > 1e-4 && d < 0.5) {       // más de medio metro en un fotograma es un viaje, no un paso
        if (libre(P.x + dx * ENERGIA_VEL, P.z)) P.x += dx * ENERGIA_VEL;
        if (libre(P.x, P.z + dz * ENERGIA_VEL)) P.z += dz * ENERGIA_VEL;
      }
      datos.energia = Math.max(0, datos.energia - dt);
      guardarT += dt;
      if (guardarT > 5 || !datos.energia) { guardarT = 0; guardar(); }
      if (!datos.energia) ui.toast('Se te ha pasado la energía del bocadillo.');
    }
    antesX = P.x; antesZ = P.z;
    ver(el.energia, datos.energia > 0);
    var t = 'Energía ' + Math.ceil(datos.energia) + ' s';
    if (datos.energia > 0 && el.energia.textContent !== t) el.energia.textContent = t;
  }

  // ------------------------------------------------------------------ partida nueva
  var vigilarInicio = false;
  function alEmpezar() {
    if (hayPartida()) { vigilarInicio = true; return; }        // missions pregunta «¿Continuar partida?»
    if (datos.gasto) ponerDinero(estado().money - datos.gasto);
  }
  function comprobarInicio() {
    if (!vigilarInicio) return;
    if (estado().missionIndex > 0) { vigilarInicio = false; return; }
    if (hayPartida()) return;                                  // aún no ha contestado
    vigilarInicio = false;                                     // «Empezar de cero»: la tienda también
    datos = vacio(); guardar(); pintarFurgos();
  }

  // ------------------------------------------------------------------ extensión
  window.VoltioTienda = {
    get abierta() { return abierta; },
    tiene: tiene, gastar: gastar, abrir: abrir, cerrar: cerrar
  };

  (window.VOLTIO_EXT = window.VOLTIO_EXT || []).push({
    id: 'tienda',
    init: function (c) {
      if (listo) return;
      ctx = c; ui = c.ui;
      cargar(); construir(); envolver(); pintarFurgos();
      window.addEventListener('keydown', tecla);
      listo = true;
    },
    start: function () {
      if (!listo || jugando) return;
      jugando = true;
      alEmpezar();
    },
    update: function (dt) {
      if (!jugando) return;
      comprobarInicio();
      calambresVistos = estado().shocks | 0;
      if (furgosVistas.length < FURGOS.length) pintarFurgos();   // la del polígono puede llegar más tarde
      actualizarLuz();
      actualizarEnergia(dt);
      if (tijeraT > 0 && !ocupado() && (tijeraT -= dt) <= 0) ctx.scene.remove(tijera);
      ver(el.abrir, ui.isTouch && !ocupado() && furgoCerca());
    },
    promptFor: function (id) {
      if (!jugando || FURGOS.indexOf(id) < 0) return null;
      var m = ctx.missions.promptFor(id), t = ui.isTouch ? 'Tienda' : 'Y · Tienda';
      return m ? (ui.isTouch ? m : m + ' · ' + t) : t;
    },
    interact: function (id) {
      // sin nada más que hacer en la furgoneta, la E (o tocar el texto) también abre la tienda
      if (!jugando || FURGOS.indexOf(id) < 0 || ctx.missions.promptFor(id)) return false;
      return abrir();
    }
  });
})();
