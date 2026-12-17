// props.js — Voltio · El electricista del barrio
// Modelos 3D low-poly cuidados (Three.js r128, global THREE). Script clásico en IIFE.
// API: window.Props = { cuadro, enchufe, interruptor, lampara, farola, furgoneta, persona, herramienta, chispas }
(function () {
  'use strict';
  var T = window.THREE;
  if (!T) { console.error('props.js: falta THREE (carga three.min.js antes)'); return; }

  // ------------------------------------------------------------------ utilidades
  var PI = Math.PI;
  var _matCache = {};
  function std(color, opts) {
    // material compartido (para piezas sin estado)
    opts = opts || {};
    var key = 's' + color + JSON.stringify(opts);
    if (_matCache[key]) return _matCache[key];
    var o = { color: color, roughness: opts.r != null ? opts.r : 0.7, metalness: opts.m != null ? opts.m : 0.0 };
    if (opts.side) o.side = opts.side;
    if (opts.transparent) { o.transparent = true; o.opacity = opts.opacity; o.depthWrite = false; }
    if (opts.emissive != null) { o.emissive = opts.emissive; o.emissiveIntensity = opts.ei != null ? opts.ei : 1; }
    if (opts.flat) o.flatShading = true;
    return (_matCache[key] = new T.MeshStandardMaterial(o));
  }
  function lam(color, flat) {
    var key = 'l' + color + (flat ? 'f' : '');
    if (_matCache[key]) return _matCache[key];
    return (_matCache[key] = new T.MeshLambertMaterial({ color: color }));
  }
  function own(color, opts) {
    // material propio (para piezas con estado)
    opts = opts || {};
    var o = { color: color, roughness: opts.r != null ? opts.r : 0.6, metalness: opts.m || 0 };
    if (opts.side) o.side = opts.side;
    if (opts.transparent) { o.transparent = true; o.opacity = opts.opacity; }
    if (opts.emissive != null) { o.emissive = new T.Color(opts.emissive); o.emissiveIntensity = opts.ei != null ? opts.ei : 1; }
    return new T.MeshStandardMaterial(o);
  }
  function mesh(geo, mat, x, y, z, parent) {
    var m = new T.Mesh(geo, mat);
    m.position.set(x || 0, y || 0, z || 0);
    if (parent) parent.add(m);
    return m;
  }
  function box(w, h, d, mat, x, y, z, parent) { return mesh(new T.BoxGeometry(w, h, d), mat, x, y, z, parent); }
  // cilindro con el eje en Z (útil para piezas de pared y herramientas)
  function cylZ(r1, r2, len, seg, mat, x, y, z, parent) {
    var m = mesh(new T.CylinderGeometry(r1, r2, len, seg || 16), mat, x, y, z, parent);
    m.rotation.x = PI / 2;
    return m;
  }
  function cylY(r1, r2, len, seg, mat, x, y, z, parent) { return mesh(new T.CylinderGeometry(r1, r2, len, seg || 16), mat, x, y, z, parent); }
  // barra entre dos puntos (coordenadas del padre)
  function bar(a, b, t, mat, parent) {
    var len = a.distanceTo(b);
    var m = new T.Mesh(new T.BoxGeometry(t, t, len), mat);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.lookAt(b);
    if (parent) parent.add(m);
    return m;
  }
  function roundRect(shape, w, h, r) {
    var x = -w / 2, y = -h / 2;
    shape.moveTo(x + r, y);
    shape.lineTo(x + w - r, y); shape.quadraticCurveTo(x + w, y, x + w, y + r);
    shape.lineTo(x + w, y + h - r); shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    shape.lineTo(x + r, y + h); shape.quadraticCurveTo(x, y + h, x, y + h - r);
    shape.lineTo(x, y + r); shape.quadraticCurveTo(x, y, x + r, y);
    return shape;
  }
  function canvasTex(w, h, draw) {
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var g = c.getContext('2d');
    draw(g, w, h);
    var t = new T.CanvasTexture(c);
    t.anisotropy = 4;
    t.userData = { canvas: c, ctx: g };
    return t;
  }
  var _texCache = {};
  function cachedTex(key, w, h, draw) { return _texCache[key] || (_texCache[key] = canvasTex(w, h, draw)); }
  function labelPlane(text, w, h, opts, parent) {
    opts = opts || {};
    var pxW = opts.px || 256, pxH = Math.max(16, Math.round(pxW * h / w));
    var key = 'lbl|' + text + '|' + pxW + '|' + pxH + '|' + (opts.bg || '') + '|' + (opts.fg || '');
    var tex = cachedTex(key, pxW, pxH, function (g, W, H) {
      g.fillStyle = opts.bg || '#ffffff'; g.fillRect(0, 0, W, H);
      g.fillStyle = opts.fg || '#111111';
      var fs = Math.floor(H * (opts.fs || 0.62));
      g.font = (opts.bold === false ? '' : 'bold ') + fs + 'px Arial, Helvetica, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      var lines = String(text).split('\n');
      if (lines.length > 1) {
        fs = Math.floor(H / lines.length * 0.75);
        g.font = 'bold ' + fs + 'px Arial, Helvetica, sans-serif';
      }
      for (var i = 0; i < lines.length; i++) {
        var size = g.measureText(lines[i]).width;
        var sc = size > W * 0.94 ? (W * 0.94) / size : 1;
        g.save(); g.translate(W / 2, H * (i + 0.5) / lines.length); g.scale(sc, 1);
        g.fillText(lines[i], 0, 2); g.restore();
      }
    });
    var m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex, transparent: !!opts.transparent }));
    if (parent) parent.add(m);
    return m;
  }
  function noop() {}
  function baseUserData(o, kind) {
    o.userData.kind = kind;
    o.userData.on = false; o.userData.broken = false;
    o.userData.setOn = noop; o.userData.setBroken = noop;
    o.userData.animate = noop; o.userData.update = noop;
    return o;
  }
  function hashStr(s) { s = String(s); var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

  // Texturas reutilizables
  function scorchTex() {
    return cachedTex('scorch', 128, 128, function (g, W, H) {
      var gr = g.createRadialGradient(W / 2, H / 2, 4, W / 2, H / 2, W / 2);
      gr.addColorStop(0, 'rgba(10,8,6,0.95)'); gr.addColorStop(0.45, 'rgba(25,18,12,0.85)');
      gr.addColorStop(0.75, 'rgba(70,50,30,0.45)'); gr.addColorStop(1, 'rgba(90,70,40,0)');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      g.fillStyle = 'rgba(0,0,0,0.6)';
      for (var i = 0; i < 40; i++) { var a = Math.random() * PI * 2, r = Math.random() * W * 0.42; g.beginPath(); g.arc(W / 2 + Math.cos(a) * r, H / 2 + Math.sin(a) * r, 1 + Math.random() * 3, 0, PI * 2); g.fill(); }
    });
  }
  function crackTex() {
    return cachedTex('crack', 256, 256, function (g, W, H) {
      g.fillStyle = '#3a3a38'; g.fillRect(0, 0, W, H);
      g.strokeStyle = 'rgba(220,220,210,0.85)'; g.lineWidth = 2;
      function crack(x, y, a, len, depth) {
        if (depth > 4 || len < 6) return;
        var x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke();
        crack(x2, y2, a + (Math.random() - 0.5) * 1.2, len * 0.7, depth + 1);
        if (Math.random() < 0.6) crack(x2, y2, a + (Math.random() - 0.5) * 2.2, len * 0.55, depth + 1);
      }
      for (var i = 0; i < 9; i++) crack(W * 0.45, H * 0.4, i / 9 * PI * 2, 60 + Math.random() * 40, 0);
      g.fillStyle = '#111'; g.beginPath(); g.moveTo(W * 0.38, H * 0.32); g.lineTo(W * 0.55, H * 0.36); g.lineTo(W * 0.5, H * 0.5); g.lineTo(W * 0.4, H * 0.47); g.closePath(); g.fill();
    });
  }

  // ------------------------------------------------------------------ CUADRO ELÉCTRICO
  // ~0.45 x 0.35 x 0.12 m. Origen: centro de la cara trasera. Mira hacia +Z.
  function cuadro() {
    var g = baseUserData(new T.Group(), 'cuadro');
    g.name = 'cuadro';
    var W = 0.45, H = 0.35, D = 0.12, t = 0.012;
    var grey = std(0xd9dbde, { r: 0.55 }), greyDark = std(0xb9bcc0, { r: 0.6 });
    // caja: fondo + 4 paredes
    box(W, H, 0.01, greyDark, 0, 0, 0.005, g);
    box(W, t, D, grey, 0, H / 2 - t / 2, D / 2, g);
    box(W, t, D, grey, 0, -H / 2 + t / 2, D / 2, g);
    box(t, H, D, grey, -W / 2 + t / 2, 0, D / 2, g);
    box(t, H, D, grey, W / 2 - t / 2, 0, D / 2, g);
    // prensaestopas (entrada de cables) abajo
    for (var i = -2; i <= 2; i++) cylY(0.009, 0.011, 0.014, 10, std(0x2b2b2b), i * 0.06, -H / 2 - 0.006, 0.05, g);
    // cables saliendo por arriba hacia la pared (marrón, azul, verde-amarillo)
    var cabCols = [0x6b3d1e, 0x1e4fa8, 0x8fb320];
    for (i = 0; i < 3; i++) cylY(0.004, 0.004, 0.08, 6, std(cabCols[i]), -0.15 + i * 0.012, H / 2 + 0.04, 0.03, g);
    // carril DIN
    box(W - 0.05, 0.035, 0.008, std(0xa8adb3, { m: 0.6, r: 0.4 }), 0, -0.02, 0.016, g);

    // tapa frontal blanca con ranura (bandas arriba y abajo de la fila de aparatos)
    var white = std(0xf2f2ee, { r: 0.5 });
    var rowY = -0.02, bodyH = 0.09;
    var topBandH = (H / 2 - t) - (rowY + bodyH / 2 + 0.004);
    var botBandH = (rowY - bodyH / 2 - 0.004) - (-H / 2 + t);
    box(W - 2 * t, topBandH, 0.006, white, 0, rowY + bodyH / 2 + 0.004 + topBandH / 2, 0.072, g);
    box(W - 2 * t, botBandH, 0.006, white, 0, rowY - bodyH / 2 - 0.004 - botBandH / 2, 0.072, g);
    // tornillos de la tapa
    var screwM = std(0x9a9a9a, { m: 0.8, r: 0.35 });
    [[-0.19, 0.14], [0.19, 0.14], [-0.19, -0.14], [0.19, -0.14]].forEach(function (p) { cylZ(0.006, 0.006, 0.003, 12, screwM, p[0], p[1], 0.076, g); });
    // rótulo de la tapa
    var title = labelPlane('CUADRO GENERAL DE MANDO Y PROTECCIÓN', 0.3, 0.018, { px: 512, fg: '#33404d' }, g);
    title.position.set(0, 0.145, 0.0755);

    // aparatos: IGA, diferencial y 4 PIAs
    var defs = [
      { w: 0.06, name: 'IGA', rating: 'IGA 40A', line: 'General', lever: 0x1b1b1b },
      { w: 0.078, name: 'ID', rating: 'ID 40A 30mA', line: 'Diferencial', lever: 0x1f6feb, test: true },
      { w: 0.044, name: 'PIA1', rating: 'C10', line: 'Alumbrado', lever: 0x262626 },
      { w: 0.044, name: 'PIA2', rating: 'C16', line: 'Enchufes', lever: 0x262626 },
      { w: 0.044, name: 'PIA3', rating: 'C25', line: 'Cocina', lever: 0x262626 },
      { w: 0.044, name: 'PIA4', rating: 'C20', line: 'Baño', lever: 0x262626 }
    ];
    var gap = 0.008, total = 0;
    defs.forEach(function (d) { total += d.w; }); total += gap * (defs.length - 1);
    var x = -total / 2;
    var bodyMat = std(0xf7f7f4, { r: 0.45 });
    var bumpMat = std(0xe9e9e4, { r: 0.45 });
    var greenI = new T.MeshBasicMaterial({ color: 0x1fbf4a });
    var redO = new T.MeshBasicMaterial({ color: 0xd93025 });
    var levers = [], indicators = [];
    var leverGeo = new T.BoxGeometry(1, 0.016, 0.026); leverGeo.translate(0, 0, 0.013);
    defs.forEach(function (d, idx) {
      var cx = x + d.w / 2;
      var b = new T.Group(); b.position.set(cx, rowY, 0); g.add(b);
      box(d.w - 0.002, bodyH, 0.058, bodyMat, 0, 0, 0.015 + 0.029, b);            // cuerpo
      box(d.w - 0.002, 0.044, 0.012, bumpMat, 0, 0, 0.073 + 0.006, b);             // resalte frontal
      // separación entre módulos (líneas)
      var mods = Math.round(d.w / 0.0175);
      for (var k = 1; k < mods; k++) box(0.0008, bodyH * 0.98, 0.002, std(0xcfcfca), -d.w / 2 + k * d.w / mods, 0, 0.0742, b);
      // palanca con pivote
      var piv = new T.Group(); piv.position.set(0, 0, 0.085); b.add(piv);
      var lv = new T.Mesh(leverGeo, std(d.lever, { r: 0.4 })); lv.scale.x = d.w * 0.55; piv.add(lv);
      box(d.w * 0.55, 0.006, 0.006, std(d.lever, { r: 0.4 }), 0, 0.006, 0.024, piv);     // reborde del dedo
      piv.rotation.x = -0.6; levers.push(piv);
      // etiqueta del aparato (calibre) en la parte alta del cuerpo
      var lb = labelPlane(d.rating, d.w * 0.86, 0.016, { px: 256, fg: '#222' }, b);
      lb.position.set(0, 0.033, 0.0745);
      // ventanita de estado I/O
      var ind = box(d.w * 0.3, 0.008, 0.001, greenI, 0, -0.033, 0.0746, b);
      indicators.push(ind);
      // bornes (tornillos) arriba y abajo
      for (k = 0; k < Math.max(1, mods); k++) {
        var sx = -d.w / 2 + (k + 0.5) * d.w / mods;
        cylZ(0.0035, 0.0035, 0.002, 8, screwM, sx, 0.041, 0.075, b);
        cylZ(0.0035, 0.0035, 0.002, 8, screwM, sx, -0.041, 0.075, b);
      }
      // botón de test del diferencial
      if (d.test) {
        cylZ(0.006, 0.006, 0.006, 12, std(0xffd23f, { r: 0.4 }), d.w * 0.3, -0.022, 0.087, b);
        var tl = labelPlane('T', 0.007, 0.007, { px: 32, bg: '#ffd23f', fg: '#000' }, b); tl.position.set(d.w * 0.3, -0.022, 0.0905);
      }
      // etiqueta del circuito en la tapa, encima del aparato
      var ln = labelPlane(d.line, d.w - 0.004, 0.017, { px: 256, bg: '#fffbe6', fg: '#1a1a1a' }, g);
      ln.position.set(cx, rowY + bodyH / 2 + 0.022, 0.0755);
      var nn = labelPlane(String(idx === 0 ? 'IGA' : idx === 1 ? 'DIF' : 'PIA ' + (idx - 1)), d.w - 0.004, 0.013, { px: 256, bg: '#1f6feb', fg: '#ffffff' }, g);
      nn.position.set(cx, rowY + bodyH / 2 + 0.0055 + 0.0, 0.0756);
      x += d.w + gap;
    });

    // puerta transparente ahumada con bisagra a la izquierda
    var door = new T.Group(); door.position.set(-W / 2, 0, D); g.add(door);
    var frameM = std(0xe4e6e8, { r: 0.5 });
    var fw = 0.022;
    box(W, fw, 0.008, frameM, W / 2, H / 2 - fw / 2, 0.004, door);
    box(W, fw, 0.008, frameM, W / 2, -H / 2 + fw / 2, 0.004, door);
    box(fw, H, 0.008, frameM, fw / 2, 0, 0.004, door);
    box(fw, H, 0.008, frameM, W - fw / 2, 0, 0.004, door);
    var pane = box(W - 2 * fw, H - 2 * fw, 0.003, std(0x9fb6c8, { transparent: true, opacity: 0.22, r: 0.1 }), W / 2, 0, 0.004, door);
    pane.renderOrder = 2;
    // cierre
    box(0.012, 0.05, 0.014, std(0x555a60, { r: 0.4 }), W - 0.011, 0, 0.012, door);
    // pegatina de riesgo eléctrico
    var warn = new T.Mesh(new T.PlaneGeometry(0.05, 0.045), new T.MeshBasicMaterial({ transparent: true, map: cachedTex('warn', 128, 116, function (c, w, h) {
      c.clearRect(0, 0, w, h);
      c.fillStyle = '#ffd23f'; c.strokeStyle = '#111'; c.lineWidth = 7; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(w / 2, 6); c.lineTo(w - 6, h - 6); c.lineTo(6, h - 6); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#111'; c.beginPath();
      c.moveTo(w * 0.56, h * 0.28); c.lineTo(w * 0.40, h * 0.62); c.lineTo(w * 0.52, h * 0.62); c.lineTo(w * 0.44, h * 0.88);
      c.lineTo(w * 0.62, h * 0.52); c.lineTo(w * 0.5, h * 0.52); c.lineTo(w * 0.6, h * 0.28); c.closePath(); c.fill();
    }) }));
    warn.position.set(W - 0.05, 0.125, 0.0085); door.add(warn);
    // bisagras
    cylY(0.005, 0.005, 0.04, 8, screwM, 0.0, 0.11, 0.0, door);
    cylY(0.005, 0.005, 0.04, 8, screwM, 0.0, -0.11, 0.0, door);

    // marca de quemado (cuadro averiado)
    var scorch = new T.Mesh(new T.PlaneGeometry(0.12, 0.12), new T.MeshBasicMaterial({ map: scorchTex(), transparent: true, depthWrite: false }));
    scorch.position.set(0.1, rowY + 0.02, 0.0915); scorch.visible = false; g.add(scorch);

    var breakers = [true, true, true, true, true, true];
    g.userData.breakers = breakers;
    g.userData.setBreakers = function (arr) {
      for (var i = 0; i < levers.length; i++) {
        var up = arr && arr[i] != null ? !!arr[i] : breakers[i];
        breakers[i] = up;
        levers[i].rotation.x = up ? -0.6 : 0.6;
        indicators[i].material = up ? greenI : redO;
      }
    };
    g.userData.setOpen = function (b) { g.userData.open = !!b; door.rotation.y = b ? -1.95 : 0; };
    g.userData.setOn = function (b) { g.userData.on = !!b; };
    g.userData.setBroken = function (b) { g.userData.broken = !!b; scorch.visible = !!b; };
    g.userData.door = door;
    g.userData.setBreakers(breakers);
    g.userData.on = true;
    return g;
  }

  // ------------------------------------------------------------------ MECANISMOS DE PARED (base común)
  function wallPlate(g, plateMat) {
    // marco 0.08 x 0.08 con hueco cuadrado
    var s = roundRect(new T.Shape(), 0.08, 0.08, 0.008);
    var hole = new T.Path(); var hh = 0.028;
    hole.moveTo(-hh, -hh); hole.lineTo(-hh, hh); hole.lineTo(hh, hh); hole.lineTo(hh, -hh); hole.lineTo(-hh, -hh);
    s.holes.push(hole);
    var geo = new T.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.0015, bevelSegments: 2, curveSegments: 6 });
    var m = mesh(geo, plateMat, 0, 0, 0.001, g);
    // fondo (caja de empotrar visible por el hueco)
    box(0.058, 0.058, 0.002, plateMat, 0, 0, 0.001, g);
    return m;
  }

  // ------------------------------------------------------------------ ENCHUFE SCHUKO
  function enchufe() {
    var g = baseUserData(new T.Group(), 'enchufe'); g.name = 'enchufe';
    var plateMat = own(0xf4f3ef, { r: 0.35 });
    var innerMat = own(0xe6e5e0, { r: 0.45, side: T.DoubleSide });
    wallPlate(g, plateMat);
    // pieza central con hueco circular (el pozo schuko)
    var s = roundRect(new T.Shape(), 0.055, 0.055, 0.005);
    var hole = new T.Path(); hole.absarc(0, 0, 0.0195, 0, PI * 2, true); s.holes.push(hole);
    mesh(new T.ExtrudeGeometry(s, { depth: 0.009, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.001, bevelSegments: 2, curveSegments: 24 }), plateMat, 0, 0, 0.002, g);
    // pared y fondo del pozo
    cylZ(0.0195, 0.0195, 0.009, 28, innerMat, 0, 0, 0.0065, g).geometry = new T.CylinderGeometry(0.0195, 0.0195, 0.009, 28, 1, true);
    var bottom = cylZ(0.0195, 0.0195, 0.002, 28, innerMat, 0, 0, 0.003, g);
    // los dos agujeros de las clavijas (fase y neutro), 19 mm entre centros
    var holeM = std(0x0c0c0c, { r: 0.9 });
    cylZ(0.0026, 0.0026, 0.0025, 14, holeM, -0.0095, 0, 0.0035, g);
    cylZ(0.0026, 0.0026, 0.0025, 14, holeM, 0.0095, 0, 0.0035, g);
    // anillos de refuerzo alrededor de los agujeros
    var ringM = std(0xd8d6cf, { r: 0.5 });
    [-0.0095, 0.0095].forEach(function (hx) { var r = mesh(new T.TorusGeometry(0.0033, 0.0007, 6, 16), ringM, hx, 0, 0.0042, g); });
    // patillas de tierra (arriba y abajo, metálicas)
    var earth = std(0xc9ccd0, { m: 0.9, r: 0.25 });
    box(0.009, 0.0016, 0.007, earth, 0, 0.0185, 0.0075, g);
    box(0.009, 0.0016, 0.007, earth, 0, -0.0185, 0.0075, g);
    // tornillo central del embellecedor? (no en schuko) -> logotipo del fabricante
    var logo = labelPlane('16A 250V', 0.02, 0.0045, { px: 128, bg: '#f4f3ef', fg: '#9a9890' }, g); logo.position.set(0, -0.0235, 0.0126);
    // quemado
    var scorch = new T.Mesh(new T.PlaneGeometry(0.075, 0.075), new T.MeshBasicMaterial({ map: scorchTex(), transparent: true, depthWrite: false }));
    scorch.position.set(0.002, 0.004, 0.0132); scorch.visible = false; g.add(scorch);
    var scorch2 = scorch.clone(); scorch2.scale.set(0.45, 0.45, 1); scorch2.position.set(0, 0, 0.0047); g.add(scorch2);
    g.userData.setOn = function (b) { g.userData.on = !!b; };
    g.userData.setBroken = function (b) {
      g.userData.broken = !!b;
      scorch.visible = scorch2.visible = !!b;
      plateMat.color.setHex(b ? 0xcbbfa6 : 0xf4f3ef);
      innerMat.color.setHex(b ? 0x3a2f25 : 0xe6e5e0);
    };
    return g;
  }

  // ------------------------------------------------------------------ INTERRUPTOR
  function interruptor() {
    var g = baseUserData(new T.Group(), 'interruptor'); g.name = 'interruptor';
    var plateMat = own(0xf4f3ef, { r: 0.35 });
    wallPlate(g, plateMat);
    // tecla basculante
    var piv = new T.Group(); piv.position.set(0, 0, 0.006); g.add(piv);
    var keyS = roundRect(new T.Shape(), 0.054, 0.054, 0.004);
    var keyM = own(0xfbfaf7, { r: 0.3 });
    mesh(new T.ExtrudeGeometry(keyS, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0012, bevelSegments: 2, curveSegments: 4 }), keyM, 0, 0, 0, piv);
    // piloto luminoso
    var led = own(0x6b4a1a, { emissive: 0xff9a2e, ei: 0 });
    box(0.008, 0.0035, 0.001, led, 0, 0.018, 0.0081, piv);
    // marca del basculante (línea en relieve)
    box(0.03, 0.0012, 0.001, std(0xdedcd5), 0, -0.016, 0.0081, piv);
    var scorch = new T.Mesh(new T.PlaneGeometry(0.07, 0.07), new T.MeshBasicMaterial({ map: scorchTex(), transparent: true, depthWrite: false }));
    scorch.position.set(0, 0, 0.0155); scorch.visible = false; g.add(scorch);
    g.userData.setOn = function (b) {
      g.userData.on = !!b;
      piv.rotation.x = b ? -0.09 : 0.09;               // arriba hundido = encendido
      led.emissiveIntensity = b ? 0 : 1.2;             // piloto de localización: luce con la luz apagada
    };
    g.userData.setBroken = function (b) {
      g.userData.broken = !!b; scorch.visible = !!b;
      plateMat.color.setHex(b ? 0xc9bea8 : 0xf4f3ef); keyM.color.setHex(b ? 0xb8ad97 : 0xfbfaf7);
    };
    g.userData.setOn(false);
    return g;
  }

  // ------------------------------------------------------------------ BOMBILLA (pieza común)
  function makeBulb(parent, y) {
    // bombilla E27 colgando: casquillo arriba, cristal abajo. y = altura del casquillo
    var b = new T.Group(); b.position.y = y; parent.add(b);
    var screwM = std(0xc8c2b0, { m: 0.85, r: 0.3 });
    var sc = cylY(0.0135, 0.0135, 0.025, 14, screwM, 0, -0.0125, 0, b);
    for (var i = 0; i < 4; i++) mesh(new T.TorusGeometry(0.0138, 0.0018, 5, 14), screwM, 0, -0.004 - i * 0.0055, 0, b).rotation.x = PI / 2;
    var glassMat = own(0xfff3d6, { r: 0.15, emissive: 0xffd98a, ei: 0, transparent: true, opacity: 0.9 });
    // cuello + globo (perfil torneado)
    var pts = [];
    for (i = 0; i <= 16; i++) {
      var a = i / 16;
      var yy = -a * 0.085;
      var r = a < 0.25 ? 0.015 + a * 0.06 : 0.03 * Math.sin(Math.acos(Math.min(1, Math.max(-1, (a - 0.62) / 0.4)))) + 0.004 * (1 - a);
      if (a < 0.25) r = 0.0145 + a * a * 0.25;
      pts.push(new T.Vector2(Math.max(0.0005, r), yy));
    }
    pts[pts.length - 1].x = 0.0005;
    var globe = mesh(new T.LatheGeometry(pts, 20), glassMat, 0, -0.025, 0, b);
    // filamento
    var filM = own(0x553311, { emissive: 0xffaa33, ei: 0 });
    var fil = mesh(new T.TorusGeometry(0.008, 0.0008, 4, 12, PI), filM, 0, -0.07, 0, b);
    fil.rotation.z = PI;
    bar(new T.Vector3(-0.008, -0.07, 0), new T.Vector3(-0.003, -0.03, 0), 0.0008, std(0x777777), b);
    bar(new T.Vector3(0.008, -0.07, 0), new T.Vector3(0.003, -0.03, 0), 0.0008, std(0x777777), b);
    b.userData = { glass: glassMat, fil: filM, filMesh: fil };
    return b;
  }
  function setBulbState(bulb, on, broken) {
    var ud = bulb.userData;
    if (broken) {
      ud.glass.color.setHex(0x8d8a84); ud.glass.emissiveIntensity = 0; ud.glass.opacity = 0.95;
      ud.fil.emissiveIntensity = 0; ud.filMesh.visible = false;
    } else {
      ud.filMesh.visible = true;
      ud.glass.color.setHex(on ? 0xfffbe8 : 0xf3eee2);
      ud.glass.emissiveIntensity = on ? 1.6 : 0; ud.glass.opacity = on ? 1 : 0.85;
      ud.fil.emissiveIntensity = on ? 2 : 0;
    }
  }

  // ------------------------------------------------------------------ LÁMPARA DE TECHO
  // Origen en el anclaje del techo; cuelga hacia -Y (~0.6 m).
  function lampara() {
    var g = baseUserData(new T.Group(), 'lampara'); g.name = 'lampara';
    var white = std(0xf1efe9, { r: 0.5 });
    cylY(0.055, 0.06, 0.025, 20, white, 0, -0.0125, 0, g);                       // florón
    cylY(0.0025, 0.0025, 0.36, 6, std(0x1d1d1d, { r: 0.6 }), 0, -0.205, 0, g); // cable textil
    cylY(0.009, 0.006, 0.02, 10, white, 0, -0.035, 0, g);                         // prensacable
    // portalámparas
    var holder = std(0x2a2724, { r: 0.45 });
    cylY(0.012, 0.016, 0.02, 14, holder, 0, -0.395, 0, g);
    cylY(0.019, 0.019, 0.05, 16, holder, 0, -0.43, 0, g);
    mesh(new T.TorusGeometry(0.0195, 0.002, 6, 18), std(0xb08d57, { m: 0.8, r: 0.35 }), 0, -0.41, 0, g).rotation.x = PI / 2;
    // pantalla cónica metálica (verde de bar antiguo / esmaltada)
    var shadeOut = own(0x2f5d4e, { r: 0.45, m: 0.3, side: T.FrontSide });
    var shadeIn = own(0xf7f3e6, { r: 0.6, side: T.BackSide, emissive: 0xfff0c8, ei: 0 });
    var shadeGeo = new T.CylinderGeometry(0.045, 0.19, 0.15, 28, 1, true);
    mesh(shadeGeo, shadeOut, 0, -0.47, 0, g);
    mesh(shadeGeo, shadeIn, 0, -0.47, 0, g);
    mesh(new T.TorusGeometry(0.19, 0.004, 6, 32), std(0xb08d57, { m: 0.8, r: 0.35 }), 0, -0.545, 0, g).rotation.x = PI / 2;
    cylY(0.045, 0.045, 0.01, 20, shadeOut, 0, -0.395, 0, g);
    // bombilla
    var bulb = makeBulb(g, -0.455);
    // luz
    var light = new T.PointLight(0xffe2b0, 0.9, 7, 2);
    light.position.set(0, -0.53, 0); g.add(light);
    g.userData.light = light; g.userData.bulb = bulb;
    function refresh() {
      var on = g.userData.on && !g.userData.broken;
      setBulbState(bulb, on, g.userData.broken);
      light.visible = on; light.intensity = on ? 0.9 : 0;
      shadeIn.emissiveIntensity = on ? 0.35 : 0;
    }
    g.userData.setOn = function (b) { g.userData.on = !!b; refresh(); };
    g.userData.setBroken = function (b) { g.userData.broken = !!b; refresh(); };
    g.userData.on = true; refresh();
    return g;
  }

  // ------------------------------------------------------------------ FAROLA FERNANDINA
  function farola() {
    var g = baseUserData(new T.Group(), 'farola'); g.name = 'farola';
    var green = std(0x1d3b2c, { r: 0.55, m: 0.35 });
    var greenL = std(0x24493a, { r: 0.5, m: 0.4 });
    var gold = std(0xa8893f, { r: 0.4, m: 0.7 });
    // basamento octogonal
    cylY(0.24, 0.27, 0.08, 8, green, 0, 0.04, 0, g);
    cylY(0.19, 0.23, 0.55, 8, green, 0, 0.355, 0, g);
    cylY(0.21, 0.19, 0.05, 8, greenL, 0, 0.655, 0, g);
    // portezuela de registro con tornillos (para medir con el polímetro)
    var hatch = box(0.12, 0.22, 0.02, greenL, 0, 0.36, 0.205, g);
    cylZ(0.006, 0.006, 0.006, 8, std(0x8f8f8f, { m: 0.8, r: 0.3 }), 0, 0.455, 0.217, g);
    cylZ(0.006, 0.006, 0.006, 8, std(0x8f8f8f, { m: 0.8, r: 0.3 }), 0, 0.265, 0.217, g);
    var plaque = labelPlane('AYTO.\nSAN RAMÓN', 0.09, 0.05, { px: 128, bg: '#1d3b2c', fg: '#d8c48a' }, g); plaque.position.set(0, 0.56, 0.2155);
    // fuste estriado
    cylY(0.11, 0.13, 0.25, 16, green, 0, 0.8, 0, g);
    var shaft = new T.CylinderGeometry(0.065, 0.095, 3.1, 16);
    mesh(shaft, green, 0, 2.475, 0, g);
    for (var i = 0; i < 8; i++) {
      var a = i / 8 * PI * 2;
      bar(new T.Vector3(Math.cos(a) * 0.093, 0.95, Math.sin(a) * 0.093), new T.Vector3(Math.cos(a) * 0.064, 3.95, Math.sin(a) * 0.064), 0.014, greenL, g);
    }
    [0.95, 2.0, 3.0].forEach(function (yy) {
      var r = 0.105 - (yy - 0.95) / 3.1 * 0.03;
      mesh(new T.TorusGeometry(r, 0.018, 6, 16), gold, 0, yy, 0, g).rotation.x = PI / 2;
    });
    // capitel
    cylY(0.07, 0.14, 0.2, 16, green, 0, 4.1, 0, g);
    cylY(0.16, 0.16, 0.03, 4, green, 0, 4.215, 0, g).rotation.y = PI / 4;
    // farol: tronco de pirámide invertido con 4 cristales
    var lan = new T.Group(); lan.position.y = 4.23; g.add(lan);
    var glassMat = own(0xfff6dc, { r: 0.2, emissive: 0xffcf7a, ei: 0, transparent: true, opacity: 0.85 });
    var glass = new T.Mesh(new T.CylinderGeometry(0.3, 0.17, 0.5, 4, 1, true), glassMat);
    glass.position.y = 0.25; glass.rotation.y = PI / 4; glass.material.side = T.DoubleSide; lan.add(glass);
    for (i = 0; i < 4; i++) {
      var a2 = i * PI / 2;
      var cb = 0.17 * Math.SQRT2 / Math.SQRT2, ct = 0.3;
      var pb = new T.Vector3(Math.cos(a2) * 0.17, 0, Math.sin(a2) * 0.17);
      var pt = new T.Vector3(Math.cos(a2) * 0.3, 0.5, Math.sin(a2) * 0.3);
      // las aristas del CylinderGeometry de 4 lados rotado PI/4 caen en los ejes
      bar(pb, pt, 0.022, green, lan);
    }
    // aros inferior y superior del farol
    cylY(0.185, 0.17, 0.04, 4, green, 0, 0.0, 0, lan).rotation.y = PI / 4;
    cylY(0.33, 0.31, 0.04, 4, green, 0, 0.51, 0, lan).rotation.y = PI / 4;
    // tejadillo + chimenea + remate
    var roof = mesh(new T.ConeGeometry(0.36, 0.26, 4), green, 0, 0.66, 0, lan); roof.rotation.y = PI / 4;
    cylY(0.05, 0.07, 0.1, 8, green, 0, 0.82, 0, lan);
    mesh(new T.SphereGeometry(0.035, 10, 8), gold, 0, 0.9, 0, lan);
    mesh(new T.ConeGeometry(0.02, 0.08, 8), gold, 0, 0.96, 0, lan);
    // colgante inferior
    var pend = mesh(new T.ConeGeometry(0.05, 0.12, 8), gold, 0, -0.08, 0, lan); pend.rotation.x = PI;
    // lámpara interior
    var core = mesh(new T.SphereGeometry(0.06, 12, 10), own(0xfff2c8, { emissive: 0xffd27a, ei: 0 }), 0, 0.2, 0, lan);
    var light = new T.PointLight(0xffd59a, 1.1, 14, 2);
    light.position.set(0, 4.35, 0); g.add(light);
    g.userData.light = light;
    var crack = crackTex();
    function refresh() {
      var on = g.userData.on && !g.userData.broken;
      light.visible = on; light.intensity = on ? 1.1 : 0;
      glassMat.emissiveIntensity = on ? 1.3 : 0;
      core.material.emissiveIntensity = on ? 2 : 0;
      if (g.userData.broken) { glassMat.map = crack; glassMat.color.setHex(0x9a9a92); glassMat.opacity = 0.95; core.material.color.setHex(0x4a4a46); }
      else { glassMat.map = null; glassMat.color.setHex(on ? 0xfff6dc : 0xd9d6c8); glassMat.opacity = 0.85; core.material.color.setHex(0xfff2c8); }
      glassMat.needsUpdate = true;
    }
    g.userData.setOn = function (b) { g.userData.on = !!b; refresh(); };
    g.userData.setBroken = function (b) { g.userData.broken = !!b; refresh(); };
    g.userData.on = true; refresh();
    return g;
  }

  // ------------------------------------------------------------------ FURGONETA
  // ~5.2 m de largo, 2 m de ancho, 2.4 m de alto. Frente hacia +Z. Origen en el suelo (centro).
  function signTex() {
    return cachedTex('voltioSign', 1024, 320, function (c, w, h) {
      c.clearRect(0, 0, w, h);
      // franja azul
      c.fillStyle = '#1f6feb'; c.fillRect(0, h * 0.78, w, h * 0.12);
      c.fillStyle = '#ffd23f'; c.fillRect(0, h * 0.9, w, h * 0.04);
      // rayo
      c.fillStyle = '#ffd23f'; c.strokeStyle = '#0d3a8a'; c.lineWidth = 8; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(120, 20); c.lineTo(40, 160); c.lineTo(100, 160); c.lineTo(60, 250); c.lineTo(180, 110); c.lineTo(118, 110); c.lineTo(170, 20); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#0d3a8a'; c.font = 'bold 150px Arial Black, Arial, sans-serif'; c.textBaseline = 'alphabetic';
      c.fillText('VOLTIO', 200, 165);
      c.fillStyle = '#1f6feb'; c.font = 'bold 66px Arial, sans-serif';
      c.fillText('· Electricidad', 205, 232);
      c.fillStyle = '#ffffff'; c.font = 'bold 34px Arial, sans-serif';
      c.fillText('Instalaciones · Averías 24 h · Tel. 600 123 456', 30, h * 0.78 + 30);
    });
  }
  function plateTex() {
    return cachedTex('plate', 256, 56, function (c, w, h) {
      c.fillStyle = '#fafafa'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#0a3aa8'; c.fillRect(0, 0, 34, h);
      c.fillStyle = '#ffd23f'; c.font = 'bold 12px Arial'; c.textAlign = 'center'; c.fillText('E', 17, h - 8);
      c.strokeStyle = '#ffd23f'; c.beginPath(); c.arc(17, 18, 9, 0, PI * 2); c.setLineDash([2, 3]); c.stroke(); c.setLineDash([]);
      c.fillStyle = '#111'; c.font = 'bold 38px Arial'; c.fillText('4821 KLV', 145, 42);
      c.strokeStyle = '#111'; c.lineWidth = 3; c.strokeRect(1.5, 1.5, w - 3, h - 3);
    });
  }
  function furgoneta() {
    var g = baseUserData(new T.Group(), 'furgoneta'); g.name = 'furgoneta';
    var body = std(0xf4f5f2, { r: 0.35, m: 0.15 });
    var dark = std(0x2b2d30, { r: 0.7 });
    var glassM = std(0x1d2a36, { r: 0.08, m: 0.3, side: T.DoubleSide });
    var X = 1.0, zBack = -2.55, zCab = 0.75, floorY = 0.5, roofY = 2.3, w = 0.035;
    // --- caja de carga (hueca, para ver el interior con las puertas abiertas)
    box(2 * X, w, zCab - zBack, body, 0, floorY, (zBack + zCab) / 2, g);                       // suelo
    box(2 * X, w, zCab - zBack + 0.05, body, 0, roofY, (zBack + zCab) / 2 - 0.025, g);         // techo
    box(w, roofY - floorY, zCab - zBack, body, -X + w / 2, (floorY + roofY) / 2, (zBack + zCab) / 2, g);
    box(w, roofY - floorY, zCab - zBack, body, X - w / 2, (floorY + roofY) / 2, (zBack + zCab) / 2, g);
    // aristas redondeadas del techo
    [-1, 1].forEach(function (s) { var r = cylZ(0.05, 0.05, zCab - zBack + 0.05, 8, body, s * (X - 0.03), roofY - 0.01, (zBack + zCab) / 2 - 0.025, g); });
    // suelo interior de madera
    box(2 * X - 0.08, 0.02, zCab - zBack - 0.05, std(0x8a6a45, { r: 0.8 }), 0, floorY + 0.027, (zBack + zCab) / 2, g);
    // marco trasero
    box(0.06, roofY - floorY, 0.05, body, -X + 0.03, (floorY + roofY) / 2, zBack + 0.025, g);
    box(0.06, roofY - floorY, 0.05, body, X - 0.03, (floorY + roofY) / 2, zBack + 0.025, g);
    // --- cabina: perfil lateral extruido a lo ancho
    var p = new T.Shape();
    p.moveTo(zCab - 0.05, 0.42);
    p.lineTo(2.5, 0.42); p.quadraticCurveTo(2.66, 0.45, 2.66, 0.7); p.lineTo(2.62, 1.05);
    p.quadraticCurveTo(2.58, 1.2, 2.35, 1.26); p.lineTo(2.12, 1.32);
    p.lineTo(1.5, 2.2); p.quadraticCurveTo(1.42, roofY, 1.25, roofY); p.lineTo(zCab - 0.05, roofY);
    p.lineTo(zCab - 0.05, 0.42);
    var cab = mesh(new T.ExtrudeGeometry(p, { depth: 2 * X, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2, curveSegments: 8 }), body, X - 0.0, 0, 0, g);
    cab.rotation.y = -PI / 2;
    cab.position.x = X;
    cab.scale.z = (2 * X - 0.06) / (2 * X); cab.position.x = X - 0.03;
    // parabrisas
    var ws = new T.Mesh(new T.PlaneGeometry(1.86, 1.03), glassM);
    ws.position.set(0, 1.80, 1.865); ws.rotation.x = -Math.atan2(0.62, 0.88); g.add(ws);
    // ventanillas laterales
    var sw = new T.Shape(); sw.moveTo(0.95, 1.42); sw.lineTo(2.0, 1.42); sw.lineTo(1.55, 2.08); sw.lineTo(0.95, 2.08); sw.lineTo(0.95, 1.42);
    var swGeo = new T.ShapeGeometry(sw);
    [-1, 1].forEach(function (s) { var m = new T.Mesh(swGeo, glassM); m.rotation.y = -PI / 2; m.position.x = s * (X + 0.006); g.add(m); });
    // pilar B y tirador puerta cabina
    [-1, 1].forEach(function (s) {
      box(0.01, 0.02, 0.15, dark, s * (X + 0.01), 1.3, 1.1, g);
      box(0.012, 1.7, 0.03, std(0xdfe0dc, { r: 0.4 }), s * (X + 0.004), 1.25, 0.8, g); // junta cabina-caja
      box(0.008, 0.02, 0.18, dark, s * (X + 0.01), 1.15, 0.2, g);                     // tirador puerta lateral
      box(0.006, 1.65, 0.012, std(0xcfd0cc), s * (X + 0.004), 1.35, -0.6, g);          // junta puerta corredera
    });
    // calandra, faros, paragolpes
    box(1.5, 0.28, 0.04, dark, 0, 0.88, 2.645, g);
    for (var i = 0; i < 4; i++) box(1.4, 0.015, 0.01, std(0x55595e, { m: 0.6 }), 0, 0.78 + i * 0.065, 2.668, g);
    var logo = mesh(new T.CircleGeometry(0.06, 20), std(0xc0c4c8, { m: 0.9, r: 0.2 }), 0, 0.9, 2.672, g);
    var headM = own(0xeaf2ff, { r: 0.1, emissive: 0xfff6d8, ei: 0.05 });
    [-1, 1].forEach(function (s) {
      box(0.32, 0.17, 0.05, headM, s * 0.72, 1.0, 2.62, g).rotation.y = s * -0.12;
      box(0.12, 0.05, 0.03, std(0xff9a1f, { emissive: 0xff7a00, ei: 0.2 }), s * 0.8, 0.88, 2.64, g);
    });
    box(2.04, 0.24, 0.16, dark, 0, 0.5, 2.63, g);
    box(2.04, 0.22, 0.14, dark, 0, 0.45, zBack - 0.06, g);
    // matrículas
    var plM = new T.MeshBasicMaterial({ map: plateTex() });
    mesh(new T.PlaneGeometry(0.52, 0.11), plM, 0, 0.52, 2.715, g);
    var pr = mesh(new T.PlaneGeometry(0.52, 0.11), plM, 0, 0.47, zBack - 0.135, g); pr.rotation.y = PI;
    // pilotos traseros
    var tailM = own(0x8a0e0e, { r: 0.3, emissive: 0xff2020, ei: 0.15 });
    [-1, 1].forEach(function (s) { box(0.08, 0.42, 0.06, tailM, s * (X - 0.02), 1.0, zBack - 0.01, g); });
    // retrovisores
    [-1, 1].forEach(function (s) {
      box(0.18, 0.03, 0.03, dark, s * (X + 0.09), 1.55, 1.95, g);
      box(0.05, 0.24, 0.13, dark, s * (X + 0.2), 1.62, 1.95, g);
    });
    // ruedas con pasos de rueda
    var tire = std(0x151515, { r: 0.9 }), rim = std(0xb8bcc1, { m: 0.8, r: 0.35 });
    var tireGeo = new T.CylinderGeometry(0.34, 0.34, 0.24, 20), rimGeo = new T.CylinderGeometry(0.2, 0.2, 0.25, 12);
    var archGeo = new T.TorusGeometry(0.4, 0.045, 6, 18, PI);
    [[-1, -1.7], [1, -1.7], [-1, 1.85], [1, 1.85]].forEach(function (wpos) {
      var wx = wpos[0] * (X - 0.13), wz = wpos[1];
      var t = mesh(tireGeo, tire, wx, 0.34, wz, g); t.rotation.z = PI / 2;
      var r = mesh(rimGeo, rim, wx + wpos[0] * 0.002, 0.34, wz, g); r.rotation.z = PI / 2;
      for (var k = 0; k < 5; k++) { var nut = cylY(0.015, 0.015, 0.26, 6, std(0x707478, { m: 0.8 }), wx, 0.34 + Math.sin(k / 5 * PI * 2) * 0.1, wz + Math.cos(k / 5 * PI * 2) * 0.1, g); nut.rotation.z = PI / 2; }
      var arch = mesh(archGeo, dark, wpos[0] * (X + 0.01), 0.42, wz, g); arch.rotation.y = PI / 2;
      box(0.06, 0.4, 0.06, std(0x1a1a1a), wx, 0.4, wz, g);
    });
    // faldones laterales
    [-1, 1].forEach(function (s) { box(0.04, 0.1, 2.6, dark, s * (X + 0.005), 0.47, 0.07, g); });
    // chasis
    box(1.7, 0.12, 4.9, std(0x222222), 0, 0.36, 0.05, g);
    // rótulos laterales
    var sm = new T.MeshBasicMaterial({ map: signTex(), transparent: true });
    var sr = mesh(new T.PlaneGeometry(2.9, 0.906), sm, X + 0.004, 1.52, -0.95, g); sr.rotation.y = PI / 2;
    var sl = mesh(new T.PlaneGeometry(2.9, 0.906), sm, -X - 0.004, 1.52, -0.95, g); sl.rotation.y = -PI / 2;
    // capó: rayo pequeño
    // baca con escalera
    var alu = std(0xaab0b6, { m: 0.8, r: 0.35 });
    [-0.75, 0.75].forEach(function (rx) { box(0.04, 0.04, 3.4, dark, rx, roofY + 0.08, -0.85, g); });
    [-2.3, -1.3, -0.3, 0.6].forEach(function (rz) { box(1.58, 0.03, 0.04, dark, 0, roofY + 0.1, rz, g); box(0.03, 0.08, 0.03, dark, -0.75, roofY + 0.04, rz, g); box(0.03, 0.08, 0.03, dark, 0.75, roofY + 0.04, rz, g); });
    [-0.22, 0.22].forEach(function (lx) { box(0.05, 0.03, 3.2, alu, lx, roofY + 0.14, -0.85, g); });
    for (i = 0; i < 11; i++) cylY(0.012, 0.012, 0.44, 8, alu, 0, roofY + 0.14, -2.4 + i * 0.31, g).rotation.z = PI / 2;
    // interior: estanterías, cajas, bobinas de cable
    var shelfM = std(0x6f7780, { m: 0.5, r: 0.5 });
    for (i = 0; i < 3; i++) box(0.45, 0.025, 2.4, shelfM, -X + 0.27, floorY + 0.35 + i * 0.5, -1.25, g);
    box(0.03, 1.5, 0.03, shelfM, -X + 0.48, floorY + 0.8, -2.43, g); box(0.03, 1.5, 0.03, shelfM, -X + 0.48, floorY + 0.8, -0.07, g);
    var boxCols = [0xf08a24, 0x1f6feb, 0xf08a24, 0x3a3f44, 0xffd23f, 0xf08a24];
    for (i = 0; i < 6; i++) box(0.38, 0.2, 0.35, std(boxCols[i], { r: 0.6 }), -X + 0.26, floorY + 0.475 + (i % 3) * 0.5, -2.15 + Math.floor(i / 3) * 0.9 + (i % 2) * 0.4, g);
    var reelCols = [0x6b3d1e, 0x1e4fa8, 0x8fb320, 0x222222];
    for (i = 0; i < 4; i++) {
      var reel = new T.Group(); reel.position.set(0.55, floorY + 0.19, -2.1 + i * 0.42); g.add(reel);
      cylZ(0.16, 0.16, 0.03, 16, std(0x8a6a45), 0, 0, -0.1, reel); cylZ(0.16, 0.16, 0.03, 16, std(0x8a6a45), 0, 0, 0.1, reel);
      cylZ(0.12, 0.12, 0.18, 16, std(reelCols[i], { r: 0.5 }), 0, 0, 0, reel);
    }
    // caja de herramientas roja en el suelo, junto a las puertas
    var tb = new T.Group(); tb.position.set(0.3, floorY + 0.04, -2.2); g.add(tb);
    box(0.5, 0.22, 0.25, std(0xc62828, { r: 0.45, m: 0.2 }), 0, 0.11, 0, tb);
    box(0.3, 0.025, 0.025, dark, 0, 0.26, 0, tb); box(0.025, 0.04, 0.025, dark, -0.14, 0.235, 0, tb); box(0.025, 0.04, 0.025, dark, 0.14, 0.235, 0, tb);
    g.userData.toolbox = tb;
    // puertas traseras (con bisagra en los laterales)
    var doors = [];
    [-1, 1].forEach(function (s) {
      var piv = new T.Group(); piv.position.set(s * X, 0, zBack); g.add(piv);
      var dw = X - 0.005;
      var d = box(dw, roofY - floorY + 0.06, 0.04, body, -s * dw / 2, (floorY + roofY) / 2, -0.02, piv);
      var win = mesh(new T.PlaneGeometry(dw - 0.2, 0.45), glassM, -s * dw / 2, roofY - 0.38, -0.042, piv);
      box(0.03, 0.15, 0.03, dark, -s * (dw - 0.12), 1.25, -0.05, piv);                 // maneta
      box(0.008, roofY - floorY + 0.06, 0.006, dark, -s * (dw - 0.004), (floorY + roofY) / 2, -0.043, piv);
      var lt = s < 0 ? 'VOLTIO' : '600 123 456';
      var lp = labelPlane(lt, dw - 0.25, 0.16, { px: 512, bg: '#f4f5f2', fg: '#0d3a8a' }, piv);
      lp.position.set(-s * dw / 2, 1.3, -0.042); lp.rotation.y = PI;
      win.rotation.y = PI;
      piv.userData.s = s; doors.push(piv);
    });
    g.userData.doors = doors;
    g.userData.setDoorsOpen = function (b) {
      g.userData.doorsOpen = !!b;
      doors.forEach(function (d) { d.rotation.y = b ? -d.userData.s * 2.55 : 0; });
    };
    g.userData.setOn = function (b) {
      g.userData.on = !!b;
      headM.emissiveIntensity = b ? 1.4 : 0.05; tailM.emissiveIntensity = b ? 1.0 : 0.15;
    };
    g.userData.setBroken = noop;
    return g;
  }

  // ------------------------------------------------------------------ PERSONA
  // ~1.7 m, mira hacia +Z. persona(colorRopa) — color de la camisa (número o '#rrggbb').
  function persona(colorRopa) {
    var g = baseUserData(new T.Group(), 'persona'); g.name = 'persona';
    var shirtC = new T.Color(colorRopa != null ? colorRopa : 0x3d7cc9);
    var h = hashStr(shirtC.getHex());
    var skins = [0xf1c9a5, 0xe0ac85, 0xc68a62, 0xf5d3b8, 0x9c6b4a];
    var hairs = [0x2b1d12, 0x5a3b22, 0xb9b4ac, 0x1a1a1a, 0x8a5a2b, 0xdedad2];
    var pants = [0x2c3a52, 0x3b3b3b, 0x4d4135, 0x23304a];
    var skin = lam(skins[h % skins.length]);
    var hairM = lam(hairs[(h >>> 3) % hairs.length]);
    var shirt = new T.MeshLambertMaterial({ color: shirtC });
    var shirtD = new T.MeshLambertMaterial({ color: shirtC.clone().multiplyScalar(0.8) });
    var pant = lam(pants[(h >>> 6) % pants.length]);
    var shoe = lam(0x1d1a18);
    // piernas
    [-1, 1].forEach(function (s) {
      cylY(0.072, 0.062, 0.8, 10, pant, s * 0.095, 0.47, 0, g);
      var sh = box(0.11, 0.07, 0.25, shoe, s * 0.095, 0.035, 0.04, g);
      cylY(0.055, 0.055, 0.04, 8, shoe, s * 0.095, 0.085, -0.01, g);
    });
    // cadera y cinturón
    box(0.34, 0.14, 0.21, pant, 0, 0.9, 0, g);
    box(0.345, 0.035, 0.215, lam(0x2a1d14), 0, 0.975, 0, g);
    // torso (se ensancha a los hombros)
    var torso = new T.Group(); torso.position.y = 0.99; g.add(torso);
    var tg = new T.CylinderGeometry(0.2, 0.17, 0.46, 10); tg.scale(1, 1, 0.62);
    mesh(tg, shirt, 0, 0.23, 0, torso);
    var shg = new T.SphereGeometry(0.2, 12, 6, 0, PI * 2, 0, PI / 2); shg.scale(1, 0.28, 0.62);
    mesh(shg, shirt, 0, 0.46, 0, torso);
    // cuello de camisa y botones
    mesh(new T.TorusGeometry(0.058, 0.014, 6, 12), shirtD, 0, 0.5, 0.0, torso).rotation.x = PI / 2;
    for (var i = 0; i < 4; i++) mesh(new T.SphereGeometry(0.007, 6, 4), lam(0xeeeeee), 0, 0.42 - i * 0.09, 0.118 - i * 0.005, torso);
    // bolsillo
    box(0.07, 0.07, 0.01, shirtD, 0.09, 0.34, 0.115, torso);
    // cabeza
    var neck = cylY(0.045, 0.05, 0.08, 8, skin, 0, 0.53, 0, torso);
    var head = new T.Group(); head.position.y = 0.6; torso.add(head);
    var hg = new T.SphereGeometry(0.105, 16, 12); hg.scale(0.92, 1.1, 1);
    mesh(hg, skin, 0, 0.1, 0, head);
    var hairG = new T.SphereGeometry(0.11, 16, 10, 0, PI * 2, 0, PI * 0.52); hairG.scale(0.95, 1.1, 1.04);
    var hr = mesh(hairG, hairM, 0, 0.105, -0.008, head); hr.rotation.x = -0.25;
    var eyeW = lam(0xffffff), eyeB = lam(0x1a1410);
    [-1, 1].forEach(function (s) {
      mesh(new T.SphereGeometry(0.016, 8, 6), eyeW, s * 0.037, 0.12, 0.085, head).scale.set(1, 0.8, 0.5);
      mesh(new T.SphereGeometry(0.009, 8, 6), eyeB, s * 0.037, 0.12, 0.094, head);
      box(0.035, 0.008, 0.01, hairM, s * 0.038, 0.148, 0.093, head).rotation.z = s * -0.12;
      mesh(new T.SphereGeometry(0.022, 8, 6), skin, s * 0.1, 0.1, 0, head).scale.set(0.5, 1, 0.7); // orejas
    });
    var nose = mesh(new T.ConeGeometry(0.016, 0.04, 6), skin, 0, 0.095, 0.105, head); nose.rotation.x = PI / 2;
    box(0.04, 0.007, 0.01, lam(0x9b4a3f), 0, 0.055, 0.094, head);
    // brazos con pivote en el hombro
    var arms = [];
    [-1, 1].forEach(function (s) {
      var sh = new T.Group(); sh.position.set(s * 0.215, 0.43, 0); torso.add(sh);
      mesh(new T.SphereGeometry(0.058, 10, 8), shirt, 0, 0, 0, sh);
      cylY(0.052, 0.046, 0.26, 8, shirt, 0, -0.13, 0, sh);              // manga
      var el = new T.Group(); el.position.y = -0.27; sh.add(el);
      cylY(0.04, 0.035, 0.25, 8, skin, 0, -0.12, 0, el);                 // antebrazo
      var hand = mesh(new T.SphereGeometry(0.045, 8, 6), skin, 0, -0.27, 0.0, el); hand.scale.set(0.8, 1.1, 0.6);
      sh.rotation.z = s * 0.08; el.rotation.x = -0.25;
      arms.push({ sh: sh, el: el, s: s });
    });
    var phase = (h % 1000) / 1000 * PI * 2;
    g.userData.head = head;
    g.userData.animate = function (t) {
      t = t + phase;
      head.rotation.y = Math.sin(t * 0.6) * 0.35 + Math.sin(t * 1.7) * 0.05;
      head.rotation.x = Math.sin(t * 0.9) * 0.06;
      torso.scale.y = 1 + Math.sin(t * 2.2) * 0.008;            // respiración
      arms.forEach(function (a, i) {
        a.sh.rotation.x = Math.sin(t * 1.1 + i * PI) * 0.12;
        a.sh.rotation.z = a.s * (0.08 + Math.sin(t * 0.8 + i) * 0.04);
        a.el.rotation.x = -0.25 - Math.max(0, Math.sin(t * 0.5 + i * 2)) * 0.5; // gesticula
      });
    };
    g.userData.update = function (dt) { g.userData._t = (g.userData._t || 0) + dt; g.userData.animate(g.userData._t); };
    return g;
  }

  // ------------------------------------------------------------------ HERRAMIENTAS (primera persona)
  // Tamaño real, apuntando a -Z. Origen ≈ donde se sujeta con la mano.
  function lcdTex() {
    return canvasTex(256, 112, function () {});
  }
  function drawLCD(tex, txt, unit) {
    var c = tex.userData.ctx, W = tex.userData.canvas.width, H = tex.userData.canvas.height;
    c.fillStyle = '#b9c7a1'; c.fillRect(0, 0, W, H);
    c.fillStyle = 'rgba(0,0,0,0.08)'; c.font = 'bold 72px "Courier New", monospace'; c.textAlign = 'right'; c.textBaseline = 'middle';
    c.fillText('888.8', W - 58, H * 0.55);
    c.fillStyle = '#1b2414'; c.fillText(txt, W - 58, H * 0.55);
    c.font = 'bold 26px Arial'; c.textAlign = 'left'; c.fillText(unit || 'V~', W - 52, H * 0.62);
    c.font = 'bold 16px Arial'; c.fillText('AC  AUTO', 10, 16);
    tex.needsUpdate = true;
  }
  function dialTex() {
    return cachedTex('dial', 256, 256, function (c, W, H) {
      c.fillStyle = '#2b2e33'; c.fillRect(0, 0, W, H);
      var labels = ['OFF', 'V~', 'V⎓', 'mV', 'Ω', '•))', 'A', 'mA'];
      c.font = 'bold 26px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle';
      for (var i = 0; i < labels.length; i++) {
        var a = -PI / 2 + (i / labels.length) * PI * 2;
        c.fillStyle = labels[i] === 'V~' ? '#ffd23f' : labels[i] === 'OFF' ? '#ff6b5b' : '#e8e8e8';
        c.fillText(labels[i], W / 2 + Math.cos(a) * 100, H / 2 + Math.sin(a) * 100);
        c.fillRect(W / 2 + Math.cos(a) * 72 - 2, H / 2 + Math.sin(a) * 72 - 2, 4, 4);
      }
    });
  }
  function herramienta(nombre) {
    var g = baseUserData(new T.Group(), 'herramienta');
    nombre = String(nombre || '').toLowerCase();
    g.name = 'herramienta_' + nombre;
    var metal = std(0xc7ccd2, { m: 0.9, r: 0.25 });
    var redIns = std(0xd32f2f, { r: 0.45 }), yelIns = std(0xffc61a, { r: 0.45 });
    if (nombre === 'destornillador') {
      // mango aislado bicolor 1000 V
      var hp = [];
      for (var i = 0; i <= 10; i++) { var a = i / 10; hp.push(new T.Vector2(0.004 + 0.013 * Math.sin(Math.min(1, a * 1.25) * PI * 0.5) * (a > 0.92 ? 0.7 : 1), a * 0.11)); }
      var handle = mesh(new T.LatheGeometry(hp, 12), redIns, 0, 0, 0.055, g); handle.rotation.x = -PI / 2;
      for (i = 0; i < 6; i++) box(0.004, 0.003, 0.07, yelIns, Math.cos(i / 6 * PI * 2) * 0.016, Math.sin(i / 6 * PI * 2) * 0.016, 0.005, g).rotation.z = i / 6 * PI * 2;
      cylZ(0.013, 0.016, 0.02, 12, yelIns, 0, 0, -0.06, g);
      cylZ(0.0035, 0.0035, 0.09, 10, yelIns, 0, 0, -0.11, g);       // vaina aislante
      cylZ(0.003, 0.003, 0.04, 8, metal, 0, 0, -0.17, g);
      var tip = box(0.006, 0.0012, 0.012, metal, 0, 0, -0.195, g);
      var vde = labelPlane('1000V', 0.03, 0.008, { px: 128, bg: '#d32f2f', fg: '#ffffff' }, g); vde.position.set(0, 0.0165, 0.02); vde.rotation.x = -PI / 2;
    } else if (nombre === 'polimetro' || nombre === 'polímetro') {
      var dev = new T.Group(); dev.rotation.x = -0.55; g.add(dev);
      box(0.09, 0.17, 0.036, std(0xf2b705, { r: 0.7 }), 0, 0, 0, dev);                     // funda de goma
      box(0.078, 0.155, 0.006, std(0x2d3238, { r: 0.5 }), 0, 0, 0.018, dev);               // carátula
      var lcd = lcdTex(); drawLCD(lcd, '0.00', 'V~');
      var scr = mesh(new T.PlaneGeometry(0.066, 0.029), new T.MeshBasicMaterial({ map: lcd }), 0, 0.052, 0.0215, dev);
      box(0.07, 0.033, 0.002, std(0x151719), 0, 0.052, 0.0205, dev);
      var brand = labelPlane('VOLTIO  DM-230', 0.06, 0.008, { px: 256, bg: '#2d3238', fg: '#ffd23f' }, dev); brand.position.set(0, 0.075, 0.0215);
      // botones
      for (i = 0; i < 3; i++) box(0.016, 0.008, 0.004, std(0x5b6168), -0.022 + i * 0.022, 0.027, 0.023, dev);
      // selector giratorio
      var dial = mesh(new T.CircleGeometry(0.03, 24), new T.MeshBasicMaterial({ map: dialTex() }), 0, -0.018, 0.0215, dev);
      var knob = new T.Group(); knob.position.set(0, -0.018, 0.022); dev.add(knob);
      cylZ(0.016, 0.017, 0.01, 16, std(0x1c1e21, { r: 0.6 }), 0, 0, 0.005, knob);
      box(0.006, 0.026, 0.006, std(0x1c1e21), 0, 0, 0.012, knob);
      box(0.0025, 0.009, 0.001, std(0xffffff, { emissive: 0xffffff, ei: 0.3 }), 0, 0.009, 0.0156, knob);
      knob.rotation.z = -(1 / 8) * PI * 2;    // apuntando a V~
      // bornas COM (negra) y V (roja)
      cylZ(0.005, 0.005, 0.004, 10, std(0x111111), -0.02, -0.065, 0.022, dev);
      cylZ(0.005, 0.005, 0.004, 10, std(0xc62828), 0.02, -0.065, 0.022, dev);
      // puntas de prueba hacia delante (-Z)
      [[-1, 0x111111], [1, 0xc62828]].forEach(function (pp) {
        var pm = std(pp[1], { r: 0.5 });
        var pr = new T.Group(); pr.position.set(pp[0] * 0.075, -0.02, -0.03); pr.rotation.y = pp[0] * 0.08; g.add(pr);
        cylZ(0.006, 0.0045, 0.11, 10, pm, 0, 0, 0, pr);
        cylZ(0.009, 0.009, 0.006, 10, pm, 0, 0, -0.05, pr);
        cylZ(0.0012, 0.0012, 0.03, 6, metal, 0, 0, -0.07, pr);
        // cable de la punta al polímetro
        bar(new T.Vector3(0, 0, 0.055), new T.Vector3(-pp[0] * 0.055, -0.03, 0.085), 0.003, pm, pr);
      });
      g.userData.lcd = lcd; g.userData.knob = knob;
      g.userData.setReading = function (txt, unit) { drawLCD(lcd, String(txt), unit); };
      g.userData.setOn = function (b) { g.userData.on = !!b; drawLCD(lcd, b ? '230' : '0.00', 'V~'); };
    } else if (nombre === 'alicates') {
      var pivot = new T.Vector3(0, 0, -0.07);
      [-1, 1].forEach(function (s) {
        var arm = new T.Group(); arm.rotation.y = s * 0.07; arm.position.copy(pivot); g.add(arm);
        // mango aislado
        var hm = box(0.016, 0.011, 0.12, s < 0 ? redIns : redIns, s * 0.012, 0, 0.075, arm); hm.rotation.y = s * 0.12;
        box(0.018, 0.013, 0.012, yelIns, s * 0.006, 0, 0.012, arm).rotation.y = s * 0.12;
        // mandíbula
        var jw = box(0.009, 0.008, 0.06, metal, -s * 0.004, 0, -0.03, arm); jw.rotation.y = -s * 0.05;
        box(0.006, 0.006, 0.018, std(0x8e959c, { m: 0.9, r: 0.4 }), -s * 0.006, 0, -0.008, arm);
      });
      cylY(0.009, 0.009, 0.014, 12, std(0x9aa1a8, { m: 0.9, r: 0.3 }), 0, 0, -0.07, g);
    } else if (nombre === 'bombilla') {
      var bulb = makeBulb(g, 0); bulb.rotation.x = PI / 2;      // casquillo hacia +Z (mano), cristal hacia -Z
      bulb.position.z = 0.04;
      setBulbState(bulb, false, false);
      g.userData.bulb = bulb;
      g.userData.setOn = function (b) { g.userData.on = !!b; setBulbState(bulb, !!b, g.userData.broken); };
      g.userData.setBroken = function (b) { g.userData.broken = !!b; setBulbState(bulb, g.userData.on, !!b); };
    } else if (nombre === 'caja' || nombre === 'herramientas' || nombre === 'caja de herramientas') {
      box(0.3, 0.13, 0.15, std(0xc62828, { r: 0.45, m: 0.2 }), 0, -0.065, 0, g);
      box(0.18, 0.018, 0.018, std(0x2b2d30), 0, 0.012, 0, g);
    } else if (nombre === 'enchufe' || nombre === 'cables') {
      var e = enchufe(); e.rotation.x = -PI / 2.4; e.position.set(0, 0, 0); g.add(e);
      var cc = [0x6b3d1e, 0x1e4fa8, 0x8fb320];
      for (i = 0; i < 3; i++) cylZ(0.0025, 0.0025, 0.1, 6, std(cc[i]), -0.01 + i * 0.01, -0.01, 0.06, g);
    }
    // cualquier otro nombre (o null / 'ninguna'): grupo vacío
    return g;
  }

  // ------------------------------------------------------------------ CHISPAS
  function chispas() {
    var g = baseUserData(new T.Group(), 'chispas'); g.name = 'chispas';
    var N = 80;
    var pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
    var vel = [], life = new Float32Array(N);
    for (var i = 0; i < N; i++) { vel.push(new T.Vector3()); life[i] = 0; pos[i * 3 + 1] = -9999; }
    var geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    geo.setAttribute('color', new T.BufferAttribute(col, 3));
    var sprite = cachedTex('spark', 32, 32, function (c, W, H) {
      var gr = c.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W / 2);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,230,140,0.9)'); gr.addColorStop(1, 'rgba(255,160,40,0)');
      c.fillStyle = gr; c.fillRect(0, 0, W, H);
    });
    var mat = new T.PointsMaterial({ size: 0.045, map: sprite, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, sizeAttenuation: true });
    var pts = new T.Points(geo, mat); pts.frustumCulled = false; g.add(pts);
    var flash = new T.PointLight(0x9fd4ff, 0, 3, 2); g.add(flash);
    var origin = new T.Vector3();
    var alive = 0;
    g.userData.burst = function (where, count) {
      if (where && where.isVector3) origin.copy(where); else origin.set(0, 0, 0);
      var n = count || 40, made = 0;
      for (var i = 0; i < N && made < n; i++) {
        if (life[i] > 0) continue;
        life[i] = 0.35 + Math.random() * 0.45;
        pos[i * 3] = origin.x; pos[i * 3 + 1] = origin.y; pos[i * 3 + 2] = origin.z;
        var a = Math.random() * PI * 2, up = Math.random() * 1.8 + 0.3, sp = 1 + Math.random() * 2.5;
        vel[i].set(Math.cos(a) * sp, up, Math.sin(a) * sp * 0.6 + 0.8);
        made++;
      }
      flash.position.copy(origin); flash.intensity = 2.5; alive = 1.2;
    };
    g.userData.update = function (dt) {
      if (alive <= 0) return;
      dt = Math.min(dt || 0.016, 0.05);
      alive -= dt;
      for (var i = 0; i < N; i++) {
        if (life[i] <= 0) continue;
        life[i] -= dt;
        var v = vel[i]; v.y -= 9.8 * dt; v.multiplyScalar(1 - 1.5 * dt);
        pos[i * 3] += v.x * dt; pos[i * 3 + 1] += v.y * dt; pos[i * 3 + 2] += v.z * dt;
        var k = Math.max(0, Math.min(1, life[i] / 0.5));
        col[i * 3] = 1; col[i * 3 + 1] = 0.6 + 0.4 * k; col[i * 3 + 2] = 0.2 + 0.7 * k * k;
        if (life[i] <= 0) pos[i * 3 + 1] = -9999;
      }
      flash.intensity = Math.max(0, flash.intensity - dt * 14);
      geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
    };
    g.userData.animate = function () {};
    return g;
  }

  window.Props = {
    cuadro: cuadro, enchufe: enchufe, interruptor: interruptor, lampara: lampara, farola: farola,
    furgoneta: furgoneta, persona: persona, herramienta: herramienta, chispas: chispas
  };
})();
