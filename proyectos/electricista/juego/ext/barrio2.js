// barrio2.js — Voltio · extensión «Polígono La Estrella» (segundo barrio, x 400..480)
// Exporta window.VoltioBarrio2 = { spots, zona, estoy(), viajar(destino) }.
//   spots: array de spots b2_*, y además spots.b2_xxx (acceso por id).
//   Todos los spot.obj tienen setOn(bool) y setBroken(bool). Extras:
//   b2_nave_cuadro.obj.userData.setFases([r,s,t]) · b2_cargador.obj.userData.setInstalado(bool) / setConectado(bool)
(function () {
  'use strict';
  var T = window.THREE;
  if (!T) return;
  var PI = Math.PI;
  var OX = 400, W = 80, SUELO = 0.12;               // x local 0..80 -> mundo 400..480
  var ZONA = { minX: OX, maxX: OX + W, minZ: -30, maxZ: 31 };
  var LLEGADA2 = { x: OX + 27.6, z: -0.9, yaw: -1.2 };
  var CERCA = 2.4;
  var ctx = null, ROOT = null, BARRIO1 = null, SPOTS = [], listo = false, jugando = false, viajando = false;
  var enZona2 = null, nocheAntes = null, primeraVez = true, reloj = 0;
  var animar = [], alCambiarNoche = [], personas = [];

  // ------------------------------------------------------------------ utilidades
  var semilla = 4242;
  function rnd() { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647; }
  function tex(w, h, dibuja, repetir) {
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    dibuja(c.getContext('2d'), w, h);
    var t = new T.CanvasTexture(c);
    if (repetir !== false) t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = 4; t.encoding = T.sRGBEncoding;
    return t;
  }
  function motas(g, w, h, n, colores, s) { for (var i = 0; i < n; i++) { g.fillStyle = colores[(rnd() * colores.length) | 0]; var k = s * (0.5 + rnd()); g.fillRect(rnd() * w, rnd() * h, k, k); } }
  function lam(color, map, extra) { var o = { color: map ? 0xffffff : color }; if (map) o.map = map; for (var k in extra || {}) o[k] = extra[k]; return new T.MeshLambertMaterial(o); }
  function std(color, r, m, extra) { var o = { color: color, roughness: r == null ? 0.7 : r, metalness: m || 0 }; for (var k in extra || {}) o[k] = extra[k]; return new T.MeshStandardMaterial(o); }
  function basic(map, extra) { var o = { map: map }; for (var k in extra || {}) o[k] = extra[k]; return new T.MeshBasicMaterial(o); }
  function col(x0, x1, z0, z1) { ctx.addColliders([{ minX: OX + Math.min(x0, x1), maxX: OX + Math.max(x0, x1), minZ: Math.min(z0, z1), maxZ: Math.max(z0, z1) }]); }

  // Geometría fusionada: una sola malla por material (muy pocas llamadas de dibujo)
  var LOTES = [];
  function lote(mat, op) {
    for (var i = 0; i < LOTES.length; i++) if (LOTES[i].mat === mat) return LOTES[i];
    var l = { mat: mat, pos: [], nor: [], uv: [], idx: [], sombra: !op || op.sombra !== false, tile: (op && op.tile) || 1 };
    LOTES.push(l); return l;
  }
  var _v = new T.Vector3(), _n = new T.Matrix3();
  function pega(mat, geo, m4) {
    var l = lote(mat), b = l.pos.length / 3, p = geo.attributes.position, n = geo.attributes.normal, u = geo.attributes.uv, i;
    _n.getNormalMatrix(m4);
    for (i = 0; i < p.count; i++) {
      _v.fromBufferAttribute(p, i).applyMatrix4(m4); l.pos.push(_v.x, _v.y, _v.z);
      _v.fromBufferAttribute(n, i).applyMatrix3(_n).normalize(); l.nor.push(_v.x, _v.y, _v.z);
      if (u) l.uv.push(u.getX(i), u.getY(i)); else l.uv.push(0, 0);
    }
    if (geo.index) for (i = 0; i < geo.index.count; i++) l.idx.push(b + geo.index.getX(i));
    else for (i = 0; i < p.count; i++) l.idx.push(b + i);
  }
  var _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _p = new T.Vector3(), _s = new T.Vector3();
  function pon(mat, geo, x, y, z, sx, sy, sz, rx, ry, rz) {
    _e.set(rx || 0, ry || 0, rz || 0, 'YXZ'); _q.setFromEuler(_e);
    _m.compose(_p.set(x, y, z), _q, _s.set(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz)); pega(mat, geo, _m);
  }
  var CUBO = new T.BoxGeometry(1, 1, 1), CIL = new T.CylinderGeometry(0.5, 0.5, 1, 14), BOLA = new T.IcosahedronGeometry(1, 1);
  // caja por extremos con UV en metros / tile
  function caja(mat, x0, x1, y0, y1, z0, z1) {
    var l = lote(mat), a = Math.abs(x1 - x0), b = Math.abs(y1 - y0), c = Math.abs(z1 - z0), i0 = l.uv.length;
    pon(mat, CUBO, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, a, b, c);
    var d = [[c, b], [c, b], [a, c], [a, c], [a, b], [a, b]];
    for (var v = 0; v < 24; v++) { var f = d[v >> 2]; l.uv[i0 + v * 2] *= f[0] / l.tile; l.uv[i0 + v * 2 + 1] *= f[1] / l.tile; }
  }
  function cil(mat, x, y, z, d, h, rx, rz) { pon(mat, CIL, x, y, z, d, h, d, rx, 0, rz); }
  function fundir() {
    LOTES.forEach(function (l) {
      if (!l.pos.length) return;
      var g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(l.pos, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(l.nor, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(l.uv, 2));
      g.setIndex(l.idx);
      var m = new T.Mesh(g, l.mat); m.castShadow = l.sombra; m.receiveShadow = true; ROOT.add(m);
    });
    LOTES = [];
  }
  function malla(geo, mat, x, y, z, padre) { var m = new T.Mesh(geo, mat); m.position.set(x, y, z); (padre || ROOT).add(m); return m; }
  function bloque(w, h, d, mat, x, y, z, padre) { var m = malla(new T.BoxGeometry(w, h, d), mat, x, y, z, padre); m.castShadow = m.receiveShadow = true; return m; }
  function plano(w, h, mat, x, y, z, ry, padre) { var m = malla(new T.PlaneGeometry(w, h), mat, x, y, z, padre); m.rotation.y = ry || 0; return m; }
  function rotulo(lineas, bg, w, h) {
    return tex(w, h, function (g) {
      if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
      g.textAlign = 'center'; g.textBaseline = 'middle';
      lineas.forEach(function (L) { g.font = L.f; g.fillStyle = L.c || '#fff'; g.fillText(L.t, w * (L.x == null ? 0.5 : L.x), h * L.y, w * 0.94); });
    }, false);
  }

  // ------------------------------------------------------------------ spots
  function prop(nombre, arg) {
    var o = null;
    try { o = window.Props && window.Props[nombre] && window.Props[nombre](arg); } catch (e) { o = null; }
    if (!o) { o = new T.Group(); bloque(0.3, 0.3, 0.1, lam('#9aa0a6'), 0, 0, 0.05, o); }
    return conEstado(o);
  }
  function conEstado(o) {
    var u = o.userData;
    ['setOn', 'setBroken', 'setBreakers', 'animate'].forEach(function (f) { if (typeof u[f] !== 'function') u[f] = function () { }; });
    return o;
  }
  function coloca(o, x, y, z, ry) {
    o.position.set(x, y, z); o.rotation.y = ry || 0; ROOT.add(o);
    o.traverse(function (c) { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });
    return o;
  }
  function spot(id, kind, label, house, obj, x, y, z) {
    var s = { id: id, kind: kind, label: label, house: house, x: OX + x, y: y, z: z, obj: obj };
    SPOTS.push(s); SPOTS[id] = s; ctx.addSpot(s); return s;
  }
  // amplía setOn/setBroken de un objeto sin perder los suyos
  function enganchar(o, nombre, fn) { var antes = o.userData[nombre]; o.userData[nombre] = function (v) { if (antes) antes.call(o.userData, v); fn(v); }; }
  function vecino(id, nombre, casa, color, x, z, ry) {
    var p = coloca(prop('persona', color), x, SUELO, z, ry); personas.push(p);
    col(x - 0.2, x + 0.2, z - 0.2, z + 0.2);
    return spot(id, 'persona', nombre, casa, p, x, 1.2, z);
  }

  function ponerSpots() {
    var naveC = prop('cuadro'); naveC.scale.setScalar(1.9);
    coloca(naveC, 15.5, 1.5, -28.42, 0);
    spot('b2_nave_cuadro', 'cuadro', 'Cuadro trifásico de la nave', 'b2_nave', naveC, 15.5, 1.5, -28.3);

    var inv = inversor(); coloca(inv, 39.6, 1.5, -10, 0);
    spot('b2_inversor', 'inversor', 'Inversor solar', 'b2_casa', inv, 39.6, 1.5, -9.9);

    var carg = cargador(); coloca(carg, 57.6, SUELO, 17.5, PI);
    col(57.35, 57.85, 17.3, 17.75);
    spot('b2_cargador', 'cargador', 'Punto de recarga', 'b2_parking', carg, 57.6, 1.2, 17.4);

    var colC = prop('cuadro'); coloca(colC, 31.4, 1.6, 22, PI); colC.scale.setScalar(1.25);
    spot('b2_colegio_cuadro', 'cuadro', 'Cuadro del colegio', 'b2_colegio', colC, 31.4, 1.6, 21.9);
    [[11, 12.5], [31, 11], [41.5, 12.5]].forEach(function (p, i) {
      var f = coloca(prop('farola'), p[0], SUELO, p[1], 0);
      col(p[0] - 0.15, p[0] + 0.15, p[1] - 0.15, p[1] + 0.15);
      spot('b2_colegio_farola' + (i + 1), 'farola', 'Farola ' + (i + 1) + ' del patio', 'b2_colegio', f, p[0], 1.2, p[1]);
    });

    var gasC = prop('cuadro'); coloca(gasC, 64.3, 1.6, -26.75, 0); gasC.scale.setScalar(1.25);
    spot('b2_gasolinera_cuadro', 'cuadro', 'Cuadro de la gasolinera', 'b2_gasolinera', gasC, 64.3, 1.6, -26.65);

    var fur = coloca(prop('furgoneta'), 32.2, 0, -2.85, PI / 2);
    col(29.6, 34.9, -3.95, -1.75);
    spot('b2_furgo', 'furgoneta', 'Furgoneta (puertas traseras)', 'b2_calle', fur, 29.35, 1.0, -2.85);

    vecino('b2_vecino_encargado', 'Encargado de la nave', 'b2_nave', '#d97a1e', 19.6, -13.4, 0);
    vecino('b2_vecino_lucia', 'Lucía', 'b2_casa', '#2f9e77', 38.0, -8.5, 0);
    vecino('b2_vecino_directora', 'Directora del colegio', 'b2_colegio', '#7a3fa0', 28.6, 20.0, PI);
    vecino('b2_vecino_gasolinero', 'Gasolinero', 'b2_gasolinera', '#c62828', 66.4, -22.6, -0.4);
  }

  // inversor solar de pared (0.5 x 0.6 m), origen en la cara trasera
  function inversor() {
    var g = new T.Group(), u = g.userData;
    bloque(0.5, 0.62, 0.18, std('#e9edf0', 0.4, 0.1), 0, 0, 0.1, g);
    bloque(0.5, 0.1, 0.185, std('#1f6feb', 0.5), 0, 0.26, 0.102, g);
    bloque(0.3, 0.16, 0.01, std('#1a1d20', 0.4), 0, 0.08, 0.193, g);
    var c = document.createElement('canvas'); c.width = 256; c.height = 128;
    var t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding;
    plano(0.27, 0.13, basic(t), 0, 0.08, 0.2, 0, g);
    plano(0.3, 0.06, basic(rotulo([{ t: 'SOLARIS 5000', f: 'bold 40px Arial', y: 0.5 }], '#1f6feb', 320, 64)), 0, 0.26, 0.197, 0, g);
    var led = malla(new T.SphereGeometry(0.014, 10, 8), new T.MeshBasicMaterial({ color: '#2be06a' }), -0.17, -0.1, 0.195, g);
    for (var i = 0; i < 5; i++) bloque(0.34, 0.008, 0.01, std('#b5bcc2', 0.5), 0.02, -0.16 - i * 0.022, 0.192, g);
    bloque(0.2, 0.14, 0.12, std('#d5dade', 0.5), -0.1, -0.46, 0.06, g);            // seccionador DC
    bloque(0.05, 0.05, 0.05, std('#c62828', 0.4), -0.1, -0.46, 0.14, g);
    u.on = true; u.broken = false;
    function pinta() {
      var x = c.getContext('2d'), ok = u.on && !u.broken;
      x.fillStyle = u.broken ? '#3a0d0d' : (u.on ? '#0c2b1a' : '#101214'); x.fillRect(0, 0, 256, 128);
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillStyle = u.broken ? '#ff6b5e' : (u.on ? '#7dffb0' : '#4a5258');
      x.font = 'bold 52px Consolas, monospace'; x.fillText(u.broken ? 'ERR 07' : (u.on ? '4,2 kW' : '0,0 kW'), 128, 50);
      x.font = 'bold 24px Arial'; x.fillText(u.broken ? 'SIN RED' : (u.on ? 'INYECTANDO' : 'PARADO'), 128, 100);
      t.needsUpdate = true; led.material.color.set(u.broken ? '#ff3b30' : (ok ? '#2be06a' : '#555555'));
    }
    u.setOn = function (b) { u.on = !!b; pinta(); };
    u.setBroken = function (b) { u.broken = !!b; pinta(); };
    pinta();
    return conEstado(g);
  }

  // poste de recarga, origen en el suelo, mira a +Z
  function cargador() {
    var g = new T.Group(), u = g.userData;
    bloque(0.6, 0.1, 0.5, std('#9aa0a6', 0.8), 0, 0.05, 0, g);
    bloque(0.42, 1.5, 0.28, std('#f4f6f8', 0.35, 0.1), 0, 0.85, 0, g);
    bloque(0.44, 0.1, 0.3, std('#1f6feb', 0.4), 0, 1.64, 0, g);
    plano(0.36, 0.4, basic(tex(256, 284, function (x, w, h) {
      x.fillStyle = '#1f6feb'; x.fillRect(0, 0, w, h); x.fillStyle = '#ffd23f';
      x.beginPath(); x.moveTo(150, 20); x.lineTo(80, 120); x.lineTo(122, 120); x.lineTo(96, 205); x.lineTo(180, 95); x.lineTo(134, 95); x.lineTo(172, 20); x.closePath(); x.fill();
      x.fillStyle = '#fff'; x.font = 'bold 38px Arial'; x.textAlign = 'center'; x.fillText('RECARGA', 128, 258);
    }, false)), 0, 0.72, 0.143, 0, g);
    var pant = new T.MeshBasicMaterial({ color: '#2be06a' });
    bloque(0.3, 0.2, 0.01, std('#14181c', 0.3), 0, 1.28, 0.143, g);
    var barra = malla(new T.BoxGeometry(0.24, 0.05, 0.008), pant, 0, 1.28, 0.15, g);
    var aro = malla(new T.BoxGeometry(0.445, 0.03, 0.305), pant, 0, 1.575, 0, g);
    bloque(0.1, 0.16, 0.08, std('#22262a', 0.6), 0.24, 1.05, 0.06, g);
    // manguera enrollada (aparcada) y manguera hasta el coche (conectada)
    var goma = std('#15181b', 0.8), aparcada = new T.Group(), puesta = new T.Group();
    function tubo(pts, padre) { var m = malla(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(function (p) { return new T.Vector3(p[0], p[1], p[2]); })), 28, 0.017, 7), goma, 0, 0, 0, padre); m.castShadow = true; }
    tubo([[0.24, 1.0, 0.1], [0.33, 0.6, 0.12], [0.28, 0.25, 0.14], [0.2, 0.5, 0.17], [0.24, 0.98, 0.12]], aparcada);
    tubo([[0.24, 1.0, 0.1], [0.4, 0.4, 0.2], [0.42, 0.12, 0.5], [0.4, 0.4, 0.85], [0.5, 0.82, 1.1]], puesta);
    g.add(aparcada); g.add(puesta); puesta.visible = false;
    // hueco sin instalar: tapa con cables al aire
    var pelado = new T.Group(); g.add(pelado); pelado.visible = false;
    bloque(0.34, 0.42, 0.012, std('#3a4046', 0.8), 0, 0.72, 0.146, pelado);
    ['#6b3d1e', '#1e4fa8', '#8fb320'].forEach(function (c, i) { var b = bloque(0.018, 0.3, 0.018, std(c, 0.5), -0.08 + i * 0.08, 0.68, 0.165, pelado); b.rotation.z = (i - 1) * 0.25; });
    u.on = true; u.broken = false; u.instalado = true; u.conectado = false;
    function pinta() { pant.color.set(u.broken ? '#ff3b30' : (!u.on || !u.instalado ? '#30363c' : (u.conectado ? '#39a0ff' : '#2be06a'))); barra.scale.x = 1; aro.visible = true; pelado.visible = !u.instalado; aparcada.visible = u.instalado && !u.conectado; puesta.visible = u.instalado && u.conectado; }
    u.setOn = function (b) { u.on = !!b; pinta(); };
    u.setBroken = function (b) { u.broken = !!b; pinta(); };
    u.setInstalado = function (b) { u.instalado = !!b; pinta(); };
    u.setConectado = function (b) { u.conectado = !!b; pinta(); };
    animar.push(function (t) { if (u.conectado && u.on) barra.scale.x = 0.2 + 0.8 * ((t * 0.35) % 1); });
    pinta();
    return conEstado(g);
  }

  function construir() {
    caja(lam('#77756e'), -60, 140, -0.2, 0, -90, 90);
    caja(lam('#b9b4a8'), 0, 80, 0, 0.12, -30, -4); caja(lam('#b9b4a8'), 0, 80, 0, 0.12, 4, 31);
    col(-20, 0, -40, 40); col(80, 100, -40, 40); col(0, 80, -50, -30); col(0, 80, 31, 50);
  }

  // ------------------------------------------------------------------ zonas (qué barrio se ve)
  function prepararBarrio1() {
    // Al estar en el polígono, el barrio 1 se guarda en un grupo oculto (menos cielo, sol y luces generales).
    var r = ctx.world.root;
    if (!r) return null;
    BARRIO1 = new T.Group(); BARRIO1.name = 'barrio1_oculto'; BARRIO1.visible = false; r.add(BARRIO1);
    return BARRIO1;
  }
  function esGeneral(o) {
    var L = ctx.world.lights || {};
    if (o === BARRIO1 || o.isDirectionalLight || o.isHemisphereLight || o.isAmbientLight) return true;
    if (L.sun && o === L.sun.target) return true;
    return !!(o.isMesh && o.material && o.material.side === T.BackSide);   // cielo
  }
  var sombraAntes = null, SOL = new T.Vector3(OX + 40, 0, 0);
  function cambiarZona(z2) {
    enZona2 = z2; ROOT.visible = z2;
    var r = ctx.world.root, sun = ctx.world.lights && ctx.world.lights.sun;
    if (r && (BARRIO1 || prepararBarrio1())) {
      if (z2) r.children.slice().forEach(function (o) { if (!esGeneral(o)) BARRIO1.add(o); });
      else BARRIO1.children.slice().forEach(function (o) { r.add(o); });
    }
    if (sun && sun.shadow) {
      var c = sun.shadow.camera;
      if (z2) {
        if (!sombraAntes) sombraAntes = { l: c.left, r: c.right, t: c.top, b: c.bottom, n: c.near, f: c.far, tx: sun.target.position.x, ty: sun.target.position.y, tz: sun.target.position.z };
        c.left = -46; c.right = 46; c.top = 34; c.bottom = -34; c.near = 1; c.far = 120;
        sun.target.position.copy(SOL);
      } else if (sombraAntes) {
        c.left = sombraAntes.l; c.right = sombraAntes.r; c.top = sombraAntes.t; c.bottom = sombraAntes.b; c.near = sombraAntes.n; c.far = sombraAntes.f;
        sun.target.position.set(sombraAntes.tx, sombraAntes.ty, sombraAntes.tz);
        if (sun.position.x > OX / 2) sun.position.set((sun.position.x - SOL.x) / 1.4, sun.position.y / 1.4, (sun.position.z - SOL.z) / 1.4);
      }
      c.updateProjectionMatrix();
    }
  }
  function cuidarZona() {
    var z2 = ctx.player.x > OX / 2;
    if (z2 !== enZona2) cambiarZona(z2);
    if (!z2) return;
    var sun = ctx.world.lights && ctx.world.lights.sun;
    // world.setNight recoloca el sol en el barrio 1: lo traemos aquí
    if (sun && sun.position.x < OX / 2) sun.position.set(SOL.x + sun.position.x * 1.4, sun.position.y * 1.4, SOL.z + sun.position.z * 1.4);
    var n = !!ctx.world.night;
    if (n !== nocheAntes) { nocheAntes = n; alCambiarNoche.forEach(function (f) { f(n); }); }
  }

  // ------------------------------------------------------------------ viaje
  function cerca(id) {
    var s = null, l = ctx.world.spots;
    for (var i = 0; i < l.length; i++) if (l[i].id === id) { s = l[i]; break; }
    return !!s && Math.hypot(s.x - ctx.player.x, s.z - ctx.player.z) < CERCA;
  }
  function puedeIr() { var st = ctx.missions && ctx.missions.state; return !!st && st.missionIndex >= 7; }
  function ocupado() {
    var ui = ctx.ui;
    return viajando || !jugando || (ui.isBusy && ui.isBusy()) || (ui.isPaused && ui.isPaused()) ||
      !!(window.VoltioTienda && window.VoltioTienda.abierta) || !!(window.VoltioMovil && window.VoltioMovil.abierto);
  }
  function destinoAqui() {
    if (cerca('b2_furgo')) return 'barrio1';
    if (cerca('furgo') && puedeIr()) return 'poligono';
    return null;
  }
  var telon = null;
  function viajar(destino) {
    if (viajando || !ctx) return false;
    viajando = true;
    if (!telon) {
      telon = document.createElement('div'); telon.id = 'b2-telon';
      telon.style.cssText = 'position:fixed;inset:0;z-index:60;background:#0b1428;opacity:0;pointer-events:none;transition:opacity .4s;display:flex;align-items:center;justify-content:center;text-align:center;color:#ffd23f;font:400 clamp(20px,4vw,40px) Bungee,sans-serif';
      document.body.appendChild(telon);
    }
    var ida = destino !== 'barrio1';
    telon.textContent = ida ? 'Polígono La Estrella' : 'Barrio de San Ramón';
    telon.style.opacity = '1';
    var sfx = ctx.ui.sfx; try { sfx && sfx.click && sfx.click(); } catch (e) { }
    setTimeout(function () {
      try {
        if (ida) {
          ctx.teleport(LLEGADA2.x, LLEGADA2.z, LLEGADA2.yaw);
          if (primeraVez) {           // la misión 7 acaba de noche: se llega a la mañana siguiente (salvo la 11, que es nocturna)
            primeraVez = false;
            var m2 = window.VoltioMisiones2 && window.VoltioMisiones2.state;
            if (ctx.world.night && !(m2 && m2.missionIndex === 11)) ctx.world.setNight(false);
          }
        } else { var s = ctx.world.spawn; ctx.teleport(s.x, s.z, s.yaw); }
        ctx.player.pitch = 0; cuidarZona();
      } catch (e) { console.error('[barrio2] viaje', e); }
      setTimeout(function () { telon.style.opacity = '0'; viajando = false; ctx.ui.toast && ctx.ui.toast(ida ? 'Has llegado al Polígono La Estrella.' : 'De vuelta en el Barrio de San Ramón.'); }, 650);
    }, 430);
    return true;
  }
  window.addEventListener('keydown', function (e) {
    if (!listo || e.repeat || e.ctrlKey || e.metaKey || e.altKey || !(e.code === 'KeyT' || e.key === 't' || e.key === 'T')) return;
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName || '')) return;
    if (ocupado()) return;
    var d = destinoAqui(); if (d) viajar(d);
  });

  function textoFurgo(id) {
    if (id === 'furgo' && !puedeIr()) return null;
    var mis = null; try { mis = ctx.missions.promptFor(id); } catch (e) { }
    var tactil = !!ctx.ui.isTouch, t = (tactil && !mis ? 'E' : 'T') + ' · Viajar al ' + (id === 'furgo' ? 'Polígono' : 'barrio');
    if (window.VoltioTienda) t += tactil && !mis ? ' / Tienda' : ' · Y · Tienda';
    return (mis ? mis + ' · ' : '') + t;
  }
  function usarFurgo(id) {
    // sin teclado (móvil), la E de la furgoneta hace de T / Y; con teclado solo si no hay misión
    if (!ctx.ui.isTouch || (id === 'furgo' && !puedeIr()) || ocupado()) return false;
    var mis = null; try { mis = ctx.missions.promptFor(id); } catch (e) { }
    if (mis) return false;
    var d = id === 'furgo' ? 'poligono' : 'barrio1';
    if (window.VoltioTienda && ctx.ui.dialog) {
      ctx.ui.dialog('Furgoneta', '¿Qué quieres hacer?', [d === 'poligono' ? 'Viajar al Polígono' : 'Volver al barrio', 'Abrir la tienda', 'Nada']).then(function (r) {
        if (r === 0) viajar(d);
        else if (r === 1) setTimeout(function () { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'y', code: 'KeyY', bubbles: true })); }, 60);
      });
    } else viajar(d);
    return true;
  }

  // ------------------------------------------------------------------ registro
  var API = { spots: SPOTS, zona: ZONA, estoy: function () { return enZona2 === true; }, viajar: viajar };
  (window.VOLTIO_EXT = window.VOLTIO_EXT || []).push({
    id: 'barrio2',
    init: function (c) {
      if (listo) return;
      ctx = c;
      ROOT = new T.Group(); ROOT.name = 'Poligono_LaEstrella'; ROOT.position.x = OX; c.scene.add(ROOT);
      ponerSpots();
      if (typeof construir === 'function') { try { construir(); } catch (e) { console.error('[barrio2] construir', e); } }
      fundir();
      alCambiarNoche.forEach(function (f) { f(!!c.world.night); }); nocheAntes = !!c.world.night;
      listo = true; window.VoltioBarrio2 = API;
      cuidarZona();
    },
    start: function (c) { jugando = true; },
    update: function (dt, c) {
      if (!listo) return;
      reloj += dt; cuidarZona();
      if (!enZona2) return;
      personas.forEach(function (p) { p.userData.animate(reloj); });
      for (var i = 0; i < animar.length; i++) animar[i](reloj, dt);
    },
    promptFor: function (id) { return id === 'furgo' || id === 'b2_furgo' ? textoFurgo(id) : null; },
    interact: function (id) { return id === 'furgo' || id === 'b2_furgo' ? usarFurgo(id) : false; }
  });
})();
