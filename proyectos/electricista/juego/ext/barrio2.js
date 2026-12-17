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
  function lin(c) { return new T.Color(c).convertSRGBToLinear(); }   // los colores planos casan con las texturas sRGB
  function lam(color, map, extra) { var o = { color: map ? 0xffffff : lin(color) }; if (map) o.map = map; for (var k in extra || {}) o[k] = extra[k]; return new T.MeshLambertMaterial(o); }
  function std(color, r, m, extra) { var o = { color: lin(color), roughness: r == null ? 0.7 : r, metalness: m || 0 }; for (var k in extra || {}) o[k] = extra[k]; return new T.MeshStandardMaterial(o); }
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

  // ------------------------------------------------------------------ construcción del polígono
  var A = {};   // materiales
  function mat(nombre, m, tile, sombra) { A[nombre] = m; lote(m, { tile: tile || 1, sombra: sombra }); return m; }
  function chapa(color) {
    return tex(128, 64, function (g, w, h) {
      g.fillStyle = color; g.fillRect(0, 0, w, h);
      for (var i = 0; i < 8; i++) { g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(i * 16, 0, 4, h); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(i * 16 + 10, 0, 4, h); }
    });
  }
  function moteado(base, n, colores, s, junta) {
    return lam(0, tex(256, 256, function (g, w, h) {
      g.fillStyle = base; g.fillRect(0, 0, w, h); motas(g, w, h, n, colores, s);
      if (junta) { g.strokeStyle = junta; g.lineWidth = 3; g.strokeRect(0, 0, w, h); }
    }));
  }
  function materiales() {
    mat('asfalto', moteado('#55575a', 2200, ['#4b4d50', '#606265', '#6b6d6f', '#48494c'], 2.4), 4, false);
    mat('acera', moteado('#b9b5ab', 600, ['#aaa69c', '#c6c2b8', '#b0aca2'], 4, '#8f8b82'), 0.8, false);
    mat('campo', moteado('#9a9560', 1500, ['#8a8a52', '#aaa36c', '#7f874c', '#b3a878'], 5), 9, false);
    mat('cesped', moteado('#6f9a4a', 1800, ['#628c40', '#7ca955', '#5a8239'], 4), 3, false);
    mat('hormigon', moteado('#a8a9a6', 1300, ['#9c9d9a', '#b3b4b1', '#a09f99'], 4, '#8b8c89'), 4, false);
    mat('pista', lam('#b5533c'), 1, false); mat('pista2', lam('#3f7f8f'), 1, false);
    mat('bordillo', lam('#9c988f')); mat('blanco', lam('#f3f2ec')); mat('amarillo', lam('#f2bd1d'));
    mat('chapaAzul', lam(0, chapa('#d9dee1')), 1.6); mat('chapaBase', lam(0, chapa('#2f67b5')), 1.6);
    mat('chapaGris', lam(0, chapa('#9aa3a8')), 1.6); mat('chapaRoja', lam(0, chapa('#a9503f')), 1.6);
    mat('chapaVerde', lam(0, chapa('#7b9a86')), 1.6); mat('chapaArena', lam(0, chapa('#cdbb98')), 1.6);
    mat('enfoscado', lam('#f2e6cd')); mat('enfoscado2', lam('#e3b99a'));
    mat('ladrillo', lam(0, tex(128, 128, function (g, w, h) {
      g.fillStyle = '#d8c7b0'; g.fillRect(0, 0, w, h);
      for (var f = 0; f < 8; f++) for (var c = -1; c < 4; c++) { g.fillStyle = ['#b5694c', '#ad6146', '#bd7355'][(rnd() * 3) | 0]; g.fillRect(c * 32 + (f % 2) * 16 + 1, f * 16 + 1, 30, 14); }
    })), 1);
    mat('teja', lam(0, tex(128, 128, function (g, w, h) {
      g.fillStyle = '#b4583a'; g.fillRect(0, 0, w, h);
      for (var i = 0; i < 8; i++) { g.fillStyle = 'rgba(255,220,180,.2)'; g.fillRect(i * 16 + 2, 0, 5, h); g.fillStyle = 'rgba(60,15,0,.3)'; g.fillRect(i * 16 + 11, 0, 4, h); }
      for (i = 0; i < 4; i++) { g.fillStyle = 'rgba(60,15,0,.22)'; g.fillRect(0, i * 32, w, 3); }
    })), 1.6);
    mat('solar', std(0xffffff, 0.22, 0.35, { map: tex(128, 192, function (g, w, h) {
      g.fillStyle = '#12285a'; g.fillRect(0, 0, w, h);
      for (var x = 0; x < 4; x++) for (var y = 0; y < 6; y++) { g.fillStyle = (x + y) % 2 ? '#1d3f88' : '#193676'; g.fillRect(x * 32 + 2, y * 32 + 2, 28, 28); }
      g.strokeStyle = '#8fa6c8'; g.lineWidth = 1;
      for (x = 0; x < 8; x++) { g.beginPath(); g.moveTo(x * 16 + 8, 0); g.lineTo(x * 16 + 8, h); g.stroke(); }
      g.strokeStyle = '#cfd6dd'; g.lineWidth = 6; g.strokeRect(0, 0, w, h);
    }, false) }));
    mat('acero', std('#b9c0c6', 0.4, 0.5)); mat('oscuro', lam('#2b2f33')); mat('hierro', lam('#3c4a44')); mat('rojo', lam('#c93a2b'));
    mat('azul', lam('#1f6feb')); mat('granate', std('#8c2f39', 0.35, 0.3)); mat('gris', std('#7d878e', 0.35, 0.3)); mat('verde', lam('#3f8a54')); mat('naranja', lam('#e58a1f')); mat('madera', lam('#9b6d40')); mat('carton', lam('#c39a63'));
    mat('goma', lam('#1b1c1e')); mat('tronco', lam('#6e5640')); mat('crema', lam('#efe9dc'));
    mat('hoja', std('#55863c', 0.9, 0, { flatShading: true })); mat('hoja2', std('#47762f', 0.9, 0, { flatShading: true }));
    mat('cristal', std('#31485a', 0.15, 0.5));
    mat('cristalCole', std('#4d6b80', 0.2, 0.4, { emissive: '#ffd890', emissiveIntensity: 0 }));
    mat('cristalCasa', std('#41596b', 0.2, 0.4, { emissive: '#ffd08a', emissiveIntensity: 0 }));
    mat('vidrio', new T.MeshStandardMaterial({ color: '#b4d4e2', roughness: 0.05, transparent: true, opacity: 0.25, depthWrite: false, side: T.DoubleSide }), 1, false);
    mat('tragaluz', new T.MeshBasicMaterial({ color: '#f4f8ff' }), 1, false);
    mat('tuboGas', new T.MeshBasicMaterial({ color: '#fffbe8' }), 1, false); mat('tuboNave', new T.MeshBasicMaterial({ color: '#fffbe8' }), 1, false);
    mat('malla', lam(0, tex(64, 64, function (g) {
      g.clearRect(0, 0, 64, 64); g.strokeStyle = '#5c7a68'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 0); g.lineTo(64, 64); g.moveTo(64, 0); g.lineTo(0, 64); g.stroke();
    }), { transparent: true, alphaTest: 0.3, side: T.DoubleSide }), 0.35, false);
  }
  function arbol(x, z, k, choca) {
    k = k || 1; var h = 2.3 * k;
    cil(A.tronco, x, h / 2, z, 0.26 * k, h);
    [[0, 0.8, 0, 1.4], [0.7, 0.3, 0.3, 1], [-0.65, 0.4, -0.35, 1.05], [0.1, 1.6, -0.1, 0.95]].forEach(function (p, i) {
      var r = p[3] * k * (0.9 + rnd() * 0.25); pon(i % 2 ? A.hoja2 : A.hoja, BOLA, x + p[0] * k, h + p[1] * k, z + p[2] * k, r, r * 0.85, r, 0, rnd() * 3, 0);
    });
    if (choca !== false) col(x - 0.2, x + 0.2, z - 0.2, z + 0.2);
  }
  function coche(x, z, ry, pintura) {
    var c = Math.cos(ry), s = Math.sin(ry);
    function p(m, lx, y, lz, sx, sy, sz) { pon(m, CUBO, x + lx * c + lz * s, y, z - lx * s + lz * c, sx, sy, sz, 0, ry, 0); }
    p(pintura, 0, 0.6, 0, 4.1, 0.55, 1.74); p(pintura, 0, 0.84, 0, 3.9, 0.14, 1.64); p(A.cristal, -0.15, 1.16, 0, 2.2, 0.52, 1.5);
    p(pintura, -0.2, 1.45, 0, 1.85, 0.08, 1.46); p(pintura, -0.2, 1.16, 0, 0.1, 0.53, 1.53); p(A.oscuro, 0, 0.36, 0, 4.2, 0.16, 1.7);
    [-0.6, 0.6].forEach(function (q) { p(A.blanco, 2.05, 0.7, q, 0.06, 0.12, 0.34); p(A.rojo, -2.05, 0.72, q, 0.06, 0.12, 0.34); });
    [[1.3, 0.8], [1.3, -0.8], [-1.3, 0.8], [-1.3, -0.8]].forEach(function (q) {
      var wx = x + q[0] * c + q[1] * s, wz = z - q[0] * s + q[1] * c;
      pon(A.goma, CIL, wx, 0.33, wz, 0.66, 0.24, 0.66, PI / 2, ry, 0); pon(A.acero, CIL, wx, 0.33, wz, 0.36, 0.26, 0.36, PI / 2, ry, 0);
    });
    var a = Math.abs(c) > 0.7, ex = a ? 2.1 : 0.9, ez = a ? 0.9 : 2.1; col(x - ex, x + ex, z - ez, z + ez);
  }
  // valla metálica entre dos puntos alineados con un eje
  function valla(x0, x1, z0, z1, h) {
    var horiz = x1 - x0 > z1 - z0, L = horiz ? x1 - x0 : z1 - z0, n = Math.max(1, Math.round(L / 2.5));
    caja(A.hormigon, x0 - 0.08, x1 + 0.08, 0, 0.35, z0 - 0.08, z1 + 0.08);
    if (horiz) caja(A.malla, x0, x1, 0.35, h, z0 - 0.005, z0 + 0.005); else caja(A.malla, x0 - 0.005, x0 + 0.005, 0.35, h, z0, z1);
    caja(A.hierro, x0 - 0.02, x1 + 0.02, h - 0.04, h, z0 - 0.02, z1 + 0.02);
    for (var i = 0; i <= n; i++) { var x = horiz ? x0 + L * i / n : x0, z = horiz ? z0 : z0 + L * i / n; caja(A.hierro, x - 0.03, x + 0.03, 0, h + 0.05, z - 0.03, z + 0.03); }
    col(x0 - 0.08, x1 + 0.08, z0 - 0.08, z1 + 0.08);
  }
  function ventana(m, x0, x1, y0, y1, z, dir) {  // dir: +1 mira a +z, -1 mira a -z
    caja(A.blanco, x0 - 0.07, x1 + 0.07, y0 - 0.07, y1 + 0.07, z, z + dir * 0.05); caja(m, x0, x1, y0, y1, z, z + dir * 0.07);
    caja(A.blanco, (x0 + x1) / 2 - 0.025, (x0 + x1) / 2 + 0.025, y0, y1, z, z + dir * 0.085);
  }
  function luz(color, fuerza, dist, x, y, z) { var l = new T.PointLight(color, fuerza, dist, 1.6); l.position.set(x, y, z); ROOT.add(l); return l; }

  function calle() {
    caja(A.campo, -110, 190, -0.3, -0.06, -120, 120);
    caja(A.asfalto, -60, 140, -0.1, 0, -4, 4);
    // aceras, con vados para la nave, la gasolinera y el aparcamiento
    [[-60, 12.3], [18.7, 60.6], [77.4, 140]].forEach(function (a) { caja(A.acera, a[0], a[1], 0, SUELO, -7, -4.15); caja(A.bordillo, a[0], a[1], 0, 0.15, -4.15, -3.97); });
    [[-60, 51.5], [71, 140]].forEach(function (a) { caja(A.acera, a[0], a[1], 0, SUELO, 4.15, 7); caja(A.bordillo, a[0], a[1], 0, 0.15, 3.97, 4.15); });
    caja(A.asfalto, 12.3, 18.7, -0.05, 0.03, -11, -4); caja(A.asfalto, 60.6, 77.4, -0.05, 0.03, -7.1, -4); caja(A.asfalto, 51.5, 71, -0.05, 0.03, 4, 7.1);
    for (var x = -58; x < 138; x += 4.5) if (x < 20.6 || x > 26) caja(A.blanco, x, x + 2.5, 0, 0.012, -0.06, 0.06);
    caja(A.blanco, 27, 49, 0, 0.011, -1.72, -1.62);
    for (var z = -3.4; z <= 3.41; z += 0.85) caja(A.blanco, 23, 26, 0, 0.016, z - 0.22, z + 0.22);
    // extremos de la calle: bloques de hormigón y cartel de obra
    [0.6, 79.4].forEach(function (bx, k) {
      for (var i = 0; i < 4; i++) { caja(i % 2 ? A.rojo : A.blanco, bx - 0.25, bx + 0.25, 0, 0.85, -4 + i * 2, -2.06 + i * 2); caja(A.oscuro, bx - 0.35, bx + 0.35, 0, 0.14, -4 + i * 2, -2.06 + i * 2); }
      valla(bx, bx, -7, -4.1, 1.9); valla(bx, bx, 4.1, 7, 1.9);
      col(bx - 0.4, bx + 0.4, -4.2, 4.2);
      var c = basic(rotulo([{ t: 'FIN DEL POLÍGONO', f: 'bold 58px Arial', y: 0.36, c: '#111' }, { t: 'ampliación en obras', f: 'bold 42px Arial', y: 0.7, c: '#111' }], '#ffd23f', 512, 256));
      plano(1.8, 0.9, c, bx + (k ? -0.06 : 0.06), 1.5, 0, k ? -PI / 2 : PI / 2);
      caja(A.oscuro, bx - 0.04, bx + 0.04, 0.8, 1.96, -0.92, 0.92);
    });
    // límites duros
    col(-20, 0.2, -40, 40); col(79.8, 100, -40, 40); col(-5, 85, -45, -30); col(-5, 85, 31, 45);
    // tótem de bienvenida
    caja(A.hormigon, 43.2, 45.4, 0, 0.45, -6.75, -6.15); caja(A.azul, 43.3, 45.3, 0.45, 3.5, -6.62, -6.28);
    var t = basic(rotulo([{ t: '★', f: '130px Arial', y: 0.2, c: '#ffd23f' }, { t: 'POLÍGONO', f: 'bold 46px Arial', y: 0.42 }, { t: 'LA ESTRELLA', f: '900 64px Arial', y: 0.53, c: '#ffd23f' }, { t: 'Nave · Colegio', f: 'bold 34px Arial', y: 0.7 }, { t: 'Gasolinera · Recarga', f: 'bold 34px Arial', y: 0.79 }], '#1659c4', 384, 570));
    plano(1.94, 2.95, t, 44.3, 1.97, -6.27, 0); plano(1.94, 2.95, t, 44.3, 1.97, -6.63, PI);
    col(43.2, 45.4, -6.75, -6.15);
    coche(9.2, -2.85, 0, A.rojo); coche(41, -2.85, 0, A.blanco); coche(16, 2.85, PI, A.verde); coche(38, 2.85, PI, A.gris);
    [4, 21.8, 30, 41, 58.4].forEach(function (x, i) { caja(A.tronco, x - 0.5, x + 0.5, SUELO, SUELO + 0.015, -6.6, -5.6); arbol(x, -6.1, 0.95 + (i % 3) * 0.08); });
    [3, 14, 34, 48.5, 75].forEach(function (x, i) { caja(A.tronco, x - 0.5, x + 0.5, SUELO, SUELO + 0.015, 5.3, 6.3); arbol(x, 5.8, 0.95 + (i % 2) * 0.12); });
    // bancos y papeleras
    [[20, 6.4], [40.5, 6.4]].forEach(function (b) {
      for (var i = 0; i < 3; i++) caja(A.madera, b[0] - 0.9, b[0] + 0.9, 0.5, 0.54, b[1] - 0.24 + i * 0.16, b[1] - 0.12 + i * 0.16);
      for (i = 0; i < 2; i++) caja(A.madera, b[0] - 0.9, b[0] + 0.9, 0.68 + i * 0.16, 0.78 + i * 0.16, b[1] + 0.27, b[1] + 0.31);
      [-0.75, 0.75].forEach(function (o) { caja(A.hierro, b[0] + o - 0.03, b[0] + o + 0.03, SUELO, 0.95, b[1] + 0.22, b[1] + 0.27); caja(A.hierro, b[0] + o - 0.03, b[0] + o + 0.03, SUELO, 0.5, b[1] - 0.22, b[1] - 0.17); });
      col(b[0] - 0.95, b[0] + 0.95, b[1] - 0.3, b[1] + 0.35);
      cil(A.verde, b[0] + 1.7, 0.5, b[1], 0.42, 0.75); col(b[0] + 1.5, b[0] + 1.9, b[1] - 0.2, b[1] + 0.2);
    });
  }

  // hastial (triángulo bajo un tejado a dos aguas con la cumbrera a lo largo de x)
  function hastial(m, x0, x1, zf, zb, y, h) {
    var s = new T.Shape(); s.moveTo(zb, y); s.lineTo(zf, y); s.lineTo((zf + zb) / 2, y + h); s.lineTo(zb, y);
    var g = new T.ExtrudeGeometry(s, { depth: x1 - x0, bevelEnabled: false });
    var m4 = new T.Matrix4().makeRotationY(-PI / 2); m4.setPosition(x1, 0, 0); pega(m, g, m4);
  }
  function aguas(m, x0, x1, zf, zb, y, h, vuelo, grosor) {
    var zc = (zf + zb) / 2, d = (zf - zb) / 2, a = Math.atan2(h, d), L = Math.hypot(d, h) + vuelo, ancho = x1 - x0 + vuelo * 2;
    [1, -1].forEach(function (s) {
      var l = lote(m), i0 = l.uv.length;
      pon(m, CUBO, (x0 + x1) / 2, y + h - Math.sin(a) * L / 2 + grosor / 2, zc + s * Math.cos(a) * L / 2, ancho, grosor, L, s * a, 0, 0);
      for (var v = 0; v < 24; v++) { var f = v >> 2; l.uv[i0 + v * 2] *= (f < 2 ? L : ancho) / l.tile; l.uv[i0 + v * 2 + 1] *= (f === 2 || f === 3 ? L : grosor) / l.tile; }
    });
    return { a: a, zc: zc, y: y + h };
  }
  function placas(t, xs, filas, s0, grosor) {  // placas solares sobre el faldón sur
    xs.forEach(function (x) {
      for (var f = 0; f < filas; f++) {
        var s = s0 + f * 1.68 + 0.82, o = grosor + 0.09;
        pon(A.solar, CUBO, x, t.y - Math.sin(t.a) * s + Math.cos(t.a) * o, t.zc + Math.cos(t.a) * s + Math.sin(t.a) * o, 1.02, 0.05, 1.62, t.a, 0, 0);
      }
    });
  }

  function nave() {
    var x0 = 4, x1 = 28, zb = -29, zf = -11, H = 6.4, g = 0.2, i;
    caja(A.hormigon, x0, x1, 0, SUELO, zb, zf); caja(A.hormigon, 0.4, 12.3, 0, 0.1, zf, -7); caja(A.hormigon, 18.7, 28, 0, 0.1, zf, -7);
    caja(A.hormigon, 28, 32.5, 0, 0.08, zb, -7); caja(A.hormigon, 0.4, 4, 0, 0.08, zb, zf);
    function muro(a, b, c, d) { caja(A.chapaBase, a, b, 0, 1.2, c, d); caja(A.chapaAzul, a, b, 1.2, H, c, d); col(a, b, c, d); }
    muro(x0, x0 + g, zb, zf); muro(x1 - g, x1, zb, zf); muro(x0 + g, x1 - g, zb, zb + g); muro(x0 + g, 13, zf - g, zf); muro(18, x1 - g, zf - g, zf);
    caja(A.chapaAzul, 13, 18, 4.4, H, zf - g, zf);
    // portón: marco y persiana enrollada
    caja(A.amarillo, 12.85, 13, 0, 4.5, zf - 0.28, zf + 0.08); caja(A.amarillo, 18, 18.15, 0, 4.5, zf - 0.28, zf + 0.08); caja(A.amarillo, 12.85, 18.15, 4.4, 4.55, zf - 0.28, zf + 0.08);
    caja(A.chapaGris, 13, 18, 3.9, 4.4, zf - 0.16, zf - 0.08); pon(A.acero, CIL, 15.5, 4.75, zf - 0.5, 0.6, 5, 0.6, 0, 0, PI / 2);
    // ventanas altas y cubierta con tragaluces
    [5.2, 8, 10.8, 19.6, 22.4, 25.2].forEach(function (x) { caja(A.cristalCasa, x, x + 1.7, 3.4, 4.4, zf - 0.22, zf + 0.04); caja(A.cristalCasa, x, x + 1.7, 4.8, 5.8, zb - 0.04, zb + 0.22); });
    var t = aguas(A.chapaGris, x0, x1, zf, zb, H, 1.5, 0.35, 0.14);
    hastial(A.chapaAzul, x0, x0 + g, zf, zb, H, 1.5); hastial(A.chapaAzul, x1 - g, x1, zf, zb, H, 1.5);
    [8, 16, 24].forEach(function (x) { [1, -1].forEach(function (s) { pon(A.tragaluz, CUBO, x, t.y - Math.sin(t.a) * 4.6 - 0.03, t.zc + s * Math.cos(t.a) * 4.6, 1.4, 0.06, 2.6, s * t.a, 0, 0); }); });
    // pórticos de acero, puente grúa y bandejas de cable
    for (i = 0; i < 5; i++) { var pz = zb + 0.45 + i * 4.25; [x0 + 0.33, x1 - 0.33].forEach(function (px) { caja(A.hierro, px - 0.13, px + 0.13, 0, H, pz - 0.13, pz + 0.13); }); caja(A.hierro, x0 + 0.2, x1 - 0.2, H - 0.15, H + 0.1, pz - 0.08, pz + 0.08); }
    caja(A.amarillo, x0 + 0.5, x0 + 0.72, 5, 5.3, zb + 0.3, zf - 0.3); caja(A.amarillo, x1 - 0.72, x1 - 0.5, 5, 5.3, zb + 0.3, zf - 0.3);
    var grua = new T.Group(); ROOT.add(grua);
    bloque(x1 - x0 - 1, 0.4, 0.35, A.amarillo, 16, 5.5, 0, grua); bloque(0.8, 0.35, 0.7, A.rojo, 21, 5.15, 0, grua); bloque(0.03, 1.5, 0.03, A.oscuro, 21, 4.3, 0, grua); bloque(0.22, 0.3, 0.12, A.oscuro, 21, 3.5, 0, grua);
    caja(A.acero, 15.2, 15.8, 2.5, H - 0.1, zb + 0.22, zb + 0.32); caja(A.acero, 5, 27, 4.2, 4.28, zb + 0.22, zb + 0.5);
    // armario trifásico
    caja(A.chapaGris, 14.3, 16.7, SUELO, 0.3, zb + 0.2, zb + 0.6);
    var arm = std('#cfd5d9', 0.45, 0.2); caja(arm, 14.35, 16.65, 0.3, 2.45, zb + 0.2, zb + 0.56);
    plano(2.1, 0.22, basic(rotulo([{ t: 'CUADRO GENERAL TRIFÁSICO · 400 V', f: 'bold 34px Arial', y: 0.52 }], '#1f6feb', 720, 76)), 15.5, 2.3, zb + 0.568, 0);
    plano(0.34, 0.3, basic(tex(128, 112, function (x, w, h) {
      x.clearRect(0, 0, w, h); x.fillStyle = '#ffd23f'; x.strokeStyle = '#111'; x.lineWidth = 8; x.lineJoin = 'round'; x.beginPath(); x.moveTo(64, 8); x.lineTo(120, 104); x.lineTo(8, 104); x.closePath(); x.fill(); x.stroke();
      x.fillStyle = '#111'; x.beginPath(); x.moveTo(70, 34); x.lineTo(48, 72); x.lineTo(62, 72); x.lineTo(54, 98); x.lineTo(82, 60); x.lineTo(66, 60); x.closePath(); x.fill();
    }, false), { transparent: true }), 14.7, 0.75, zb + 0.568, 0);
    caja(A.oscuro, 16.1, 16.45, 0.65, 0.95, zb + 0.56, zb + 0.58); caja(A.rojo, 16.15, 16.4, 0.75, 0.85, zb + 0.56, zb + 0.68);
    var fases = ['#2be06a', '#2be06a', '#2be06a'].map(function (c, i) {
      plano(0.14, 0.09, basic(rotulo([{ t: 'L' + (i + 1), f: 'bold 40px Arial', y: 0.55, c: '#222' }], '#cfd5d9', 76, 48)), 15.22 + i * 0.4, 2.06, zb + 0.566, 0);
      return { c: c, m: malla(new T.SphereGeometry(0.045, 12, 10), new T.MeshBasicMaterial({ color: c }), 15.08 + i * 0.4, 2.06, zb + 0.575) };
    });
    col(14.2, 16.8, zb, zb + 0.6);
    [13.1, 17.8].forEach(function (x) { caja(A.amarillo, x, x + 0.1, SUELO, SUELO + 0.008, -27.8, zf - 0.3); });
    // torno CNC
    caja(A.crema, 6, 10.2, SUELO, 1.1, -17.4, -15.8); caja(A.azul, 6, 10.2, 1.1, 2.1, -17.4, -16.6); caja(A.azul, 6, 7.1, 1.1, 2.1, -16.6, -15.8); caja(A.vidrio, 7.1, 9.3, 1.1, 2.0, -15.9, -15.86); caja(A.azul, 9.3, 10.2, 1.1, 2.1, -16.6, -15.8); caja(A.tuboNave, 9.5, 10, 1.45, 1.8, -15.8, -15.78);
    col(6, 10.2, -17.4, -15.75);
    var plato = malla(new T.CylinderGeometry(0.28, 0.28, 0.6, 6), A.acero, 7.5, 1.5, -16.2); plato.rotation.z = PI / 2;
    // prensa
    caja(A.verde, 6.4, 8.8, SUELO, 0.95, -21.8, -20); caja(A.verde, 6.4, 6.8, 0.95, 3.2, -21.7, -20.1); caja(A.verde, 8.4, 8.8, 0.95, 3.2, -21.7, -20.1); caja(A.verde, 6.4, 8.8, 2.7, 3.5, -21.8, -20); caja(A.amarillo, 6.38, 8.82, 2.62, 2.7, -21.82, -19.98);
    var piston = new T.Group(); ROOT.add(piston); bloque(1.3, 0.3, 1.2, A.acero, 7.6, 1.8, -20.9, piston); bloque(0.3, 1.1, 0.3, A.acero, 7.6, 2.4, -20.9, piston);
    col(6.4, 8.8, -21.8, -20);
    // cinta transportadora
    caja(A.oscuro, 5.2, 12, 0.85, 0.95, -25.8, -24.8); caja(A.acero, 5.2, 12, 0.8, 1.0, -25.86, -25.8); caja(A.acero, 5.2, 12, 0.8, 1.0, -24.8, -24.74);
    [5.5, 8.6, 11.7].forEach(function (x) { caja(A.acero, x - 0.06, x + 0.06, SUELO, 0.85, -25.75, -25.65); caja(A.acero, x - 0.06, x + 0.06, SUELO, 0.85, -24.95, -24.85); });
    col(5.2, 12, -25.9, -24.7);
    var cajas = []; for (i = 0; i < 4; i++) cajas.push(bloque(0.55, 0.45, 0.55, A.carton, 6 + i * 1.6, 1.18, -25.3));
    // estanterías de palés
    for (var e = 0; e < 4; e++) {
      var ez = -27.6 + e * 3.1;
      [ez, ez + 2.9].forEach(function (z) { [26, 27.3].forEach(function (x) { caja(A.azul, x - 0.05, x + 0.05, SUELO, 4, z - 0.05, z + 0.05); }); });
      [0.25, 1.7, 3.1].forEach(function (y) {
        caja(A.naranja, 25.97, 26.03, y, y + 0.1, ez, ez + 2.9); caja(A.naranja, 27.27, 27.33, y, y + 0.1, ez, ez + 2.9); caja(A.madera, 26, 27.3, y + 0.1, y + 0.16, ez + 0.1, ez + 2.8);
        for (var k = 0; k < 2; k++) caja([A.carton, A.carton, A.chapaBase, A.crema][(rnd() * 4) | 0], 26.1, 27.2, y + 0.16, y + 0.76 + rnd() * 0.45, ez + 0.25 + k * 1.3, ez + 1.35 + k * 1.3);
      });
    }
    col(25.9, 27.4, -27.7, -15.2);
    // carretilla elevadora
    var cx = 22.6, cz = -19;
    caja(A.naranja, cx - 0.55, cx + 0.55, 0.3, 0.95, cz - 0.6, cz + 0.9); caja(A.oscuro, cx - 0.4, cx + 0.4, 0.95, 1.1, cz - 0.1, cz + 0.5); caja(A.oscuro, cx - 0.4, cx + 0.4, 1.1, 1.6, cz + 0.42, cz + 0.52);
    [[-0.5, -0.55], [0.5, -0.55], [-0.5, 0.75], [0.5, 0.75]].forEach(function (p) { caja(A.oscuro, cx + p[0] - 0.03, cx + p[0] + 0.03, 0.9, 2.1, cz + p[1] - 0.03, cz + p[1] + 0.03); pon(A.goma, CIL, cx + p[0] * 1.05, 0.38, cz + p[1], 0.5, 0.2, 0.5, 0, 0, PI / 2); });
    caja(A.oscuro, cx - 0.55, cx + 0.55, 2.1, 2.16, cz - 0.6, cz + 0.8);
    [-0.35, 0.35].forEach(function (o) { caja(A.acero, cx + o - 0.05, cx + o + 0.05, SUELO, 2.5, cz - 0.82, cz - 0.7); caja(A.acero, cx + o - 0.06, cx + o + 0.06, 0.22, 0.27, cz - 1.9, cz - 0.8); });
    col(cx - 0.65, cx + 0.65, cz - 1.9, cz + 1);
    // bidones, compresor y banco junto a la entrada
    [[20.2, -27.9], [20.9, -27.9], [20.5, -27.3]].forEach(function (p, i) { cil(i === 1 ? A.rojo : A.azul, p[0], 0.56, p[1], 0.58, 0.88); }); col(19.9, 21.2, -28.8, -27);
    pon(A.rojo, CIL, 23.3, 0.75, -27.8, 0.7, 1.7, 0.7, 0, 0, PI / 2); caja(A.oscuro, 22.8, 23.8, 1.1, 1.5, -28.1, -27.5); caja(A.oscuro, 22.6, 22.8, SUELO, 0.5, -28, -27.6); caja(A.oscuro, 23.8, 24, SUELO, 0.5, -28, -27.6); col(22.3, 24.3, -28.8, -27.4);
    caja(A.madera, 21.2, 24.4, 0.85, 0.95, -12.2, -11.4); [21.3, 24.2].forEach(function (x) { caja(A.hierro, x, x + 0.1, SUELO, 0.85, -12.1, -11.5); }); caja(A.rojo, 21.6, 22.2, 0.95, 1.2, -12, -11.6); caja(A.oscuro, 23, 23.6, 0.95, 1.3, -11.8, -11.72); col(21.2, 24.4, -12.2, -11.2);
    plano(9, 1.1, basic(rotulo([{ t: 'METALÚRGICA HNOS. ROMERO', f: '900 74px Arial', y: 0.54 }], '#1659c4', 1152, 140)), 15.5, 5.5, zf + 0.03, 0);
    // luminarias y máquinas: dependen del cuadro
    [[9.5, -15.5], [9.5, -23], [21.5, -15.5], [21.5, -23]].forEach(function (p) { caja(A.oscuro, p[0] - 0.95, p[0] + 0.95, 4.62, 4.74, p[1] - 0.16, p[1] + 0.16); caja(A.tuboNave, p[0] - 0.9, p[0] + 0.9, 4.58, 4.62, p[1] - 0.12, p[1] + 0.12); caja(A.oscuro, p[0] - 0.01, p[0] + 0.01, 4.7, H, p[1] - 0.01, p[1] + 0.01); });
    var l1 = luz('#fff1d8', 0.75, 18, 15.5, 4.3, -16), l2 = luz('#fff1d8', 0.75, 18, 15.5, 4.3, -24);
    var marcha = true, q = SPOTS.b2_nave_cuadro.obj, on = true, rota = false, propias = null;
    function ponFases(f) { fases.forEach(function (o, i) { o.m.material.color.set(f[i] ? o.c : '#33373a'); }); }
    function refresca() { marcha = on && !rota; l1.intensity = l2.intensity = marcha ? 0.75 : 0.12; A.tuboNave.color.set(marcha ? '#fffbe8' : '#4c5054'); ponFases(propias || [marcha, marcha, marcha]); }
    enganchar(q, 'setOn', function (b) { on = !!b; refresca(); }); enganchar(q, 'setBroken', function (b) { rota = !!b; refresca(); });
    q.userData.setFases = function (f) { propias = f || null; refresca(); };
    var vel = 1, giro = 0, av = 0, fase = 0;
    animar.push(function (t, dt) {
      vel += ((marcha ? 1 : 0) - vel) * Math.min(1, dt * 1.5);
      giro += dt * 14 * vel; av += dt * 0.5 * vel; fase += dt * vel;
      plato.rotation.x = giro; piston.position.y = -0.38 * (0.5 + 0.5 * Math.sin(fase * 1.8)); grua.position.z = -20 + Math.sin(fase * 0.12) * 6;
      cajas.forEach(function (c, i) { c.position.x = 5.5 + (i * 1.6 + av) % 6.4; });
    });
    grua.position.z = -20; refresca();
  }
  function casa(x0, x1, pared, puerta, ventanas, colorP) {
    var zf = -10, zb = -18, H = 3.1;
    caja(pared, x0, x1, 0, H, zb, zf); caja(A.ladrillo, x0 - 0.03, x1 + 0.03, 0, 0.7, zb - 0.03, zf + 0.03); col(x0, x1, zb, zf);
    hastial(pared, x0, x1, zf, zb, H, 2.1);
    var t = aguas(A.teja, x0, x1, zf, zb, H, 2.1, 0.5, 0.14), xs = [];
    caja(A.blanco, x0 - 0.45, x1 + 0.45, H - 0.28, H - 0.2, zf + 0.3, zf + 0.42);
    for (var x = x0 + 1; x < x1 - 0.6; x += 1.08) xs.push(x);
    placas(t, xs, 2, 0.55, 0.14);
    pon(A.ladrillo, CUBO, x1 - 1.3, H + 2.1, zb + 2.6, 0.7, 1.5, 0.7); pon(A.crema, CUBO, x1 - 1.3, H + 2.9, zb + 2.6, 0.85, 0.12, 0.85);
    caja(A.blanco, puerta - 0.58, puerta + 0.58, 0.1, 2.28, zf, zf + 0.06); caja(colorP, puerta - 0.5, puerta + 0.5, 0.15, 2.2, zf, zf + 0.09); caja(A.acero, puerta + 0.34, puerta + 0.4, 1.05, 1.15, zf, zf + 0.15);
    caja(A.bordillo, puerta - 0.8, puerta + 0.8, 0, 0.16, zf, zf + 0.7); caja(A.teja, puerta - 0.9, puerta + 0.9, 2.5, 2.6, zf, zf + 0.8);
    ventanas.forEach(function (v) {
      ventana(A.cristalCasa, v - 0.6, v + 0.6, 1.05, 2.15, zf, 1); caja(A.crema, v - 0.72, v + 0.72, 0.93, 0.99, zf, zf + 0.22);
      caja(A.blanco, v - 0.66, v + 0.66, 2.0, 2.25, zf, zf + 0.12);
      for (var i = 0; i < 4; i++) pon(i % 2 ? A.rojo : A.hoja, BOLA, v - 0.45 + i * 0.3, 1.07, zf + 0.15, 0.1, 0.1, 0.09);
    });
    // jardín delantero y trasero
    caja(A.cesped, x0 - 0.4, x1 + 0.4, 0, 0.1, zf, -7.3); caja(A.acera, puerta - 0.7, puerta + 0.7, 0, 0.12, zf, -7);
    caja(A.cesped, x0 - 0.4, x1 + 0.4, 0, 0.08, -30, zb);
    [[x0 - 0.4, puerta - 0.8], [puerta + 0.8, x1 + 0.4]].forEach(function (s) {
      caja(pared, s[0], s[1], 0, 0.6, -7.4, -7.2); caja(A.teja, s[0], s[1], 0.6, 0.66, -7.45, -7.15);
      for (var b = s[0] + 0.1; b < s[1]; b += 0.18) caja(A.hierro, b - 0.012, b + 0.012, 0.66, 1.3, -7.315, -7.285);
      caja(A.hierro, s[0], s[1], 1.28, 1.32, -7.32, -7.28); col(s[0], s[1], -7.42, -7.18);
    });
    [puerta - 0.8, puerta + 0.8].forEach(function (p) { caja(A.ladrillo, p - 0.14, p + 0.14, 0, 1.5, -7.45, -7.15); col(p - 0.14, p + 0.14, -7.45, -7.15); });
  }
  function casas() {
    casa(33.2, 43, A.enfoscado, 35.6, [41.7], A.verde);
    casa(46.2, 56.4, A.enfoscado2, 53.6, [48, 50.8], A.madera);
    // canaleta del inversor a las placas
    caja(A.crema, 39.5, 39.58, 2.15, 3.0, -10, -9.94); caja(A.crema, 39.5, 39.58, 0.1, 0.95, -10, -9.94);
    plano(0.5, 0.2, basic(rotulo([{ t: 'PLACAS SOLARES', f: 'bold 26px Arial', y: 0.33, c: '#111' }, { t: 'PELIGRO 600 V DC', f: 'bold 26px Arial', y: 0.72, c: '#111' }], '#ffd23f', 256, 102)), 39.6, 2.02, -9.96, 0);
    // separaciones, setos y árboles
    [32.6, 44.6, 57.6].forEach(function (x) { valla(x, x, -18, -7.4, 1.6); });
    [[32.6, 33.3], [43, 46.3], [56.3, 57.7]].forEach(function (s) { caja(A.crema, s[0], s[1], 0, 1.6, -18.1, -17.9); col(s[0], s[1], -18.2, -17.8); });
    [[47, -8.4], [49.5, -8.3]].forEach(function (p) { for (var i = 0; i < 3; i++) pon(i % 2 ? A.hoja : A.hoja2, BOLA, p[0] + i * 0.45, 0.45, p[1], 0.42, 0.45, 0.4, 0, i, 0); col(p[0] - 0.3, p[0] + 1.2, p[1] - 0.35, p[1] + 0.35); });
    arbol(45.5, -15, 1); arbol(37, -23, 1.2, false); arbol(51, -24, 1.3, false);
    // callejón entre la nave y la casa: contenedor
    valla(28.1, 32.5, -11.6, -11.6, 2.2); caja(A.azul, 29, 30.6, 0.08, 1.2, -10.9, -9.9); caja(A.oscuro, 28.95, 30.65, 1.2, 1.3, -10.95, -9.85); col(28.95, 30.65, -11, -9.85);
    valla(0.7, 4, -11.2, -11.2, 2.2);
  }

  function colegio() {
    var x0 = 8, x1 = 44, zf = 22, zb = 30, H = 7, i;
    caja(A.hormigon, 6, 46, 0, 0.1, 7, 31);
    caja(A.ladrillo, x0, x1, 0, 3.5, zf, zb); caja(A.enfoscado, x0, x1, 3.5, H, zf, zb); caja(A.crema, x0 - 0.12, x1 + 0.12, 3.4, 3.62, zf - 0.12, zb + 0.12); caja(A.crema, x0 - 0.2, x1 + 0.2, H, H + 0.35, zf - 0.2, zb + 0.2);
    col(x0, x1, zf, zb);
    for (i = 0; i < 12; i++) { var x = 9.2 + i * 2.95; if (x < 24.5 || x > 32) ventana(A.cristalCole, x, x + 1.9, 1.1, 2.7, zf, -1); ventana(A.cristalCole, x, x + 1.9, 4.5, 6.1, zf, -1); }
    // entrada con porche
    caja(A.azul, 27.3, 30.1, 0.1, 2.7, zf, zf - 0.06);
    [27.45, 28.75].forEach(function (d, k) { caja(A.cristalCole, d, d + 1.2, 0.3, 2.5, zf - 0.06, zf - 0.09); var t = d + (k ? 0.1 : 1.02); caja(A.acero, t, t + 0.06, 1, 1.5, zf - 0.09, zf - 0.16); });
    caja(A.crema, 25.6, 33, 3.15, 3.4, 18.6, zf); [25.9, 32.7].forEach(function (p) { cil(A.amarillo, p, 1.65, 18.9, 0.26, 3.1); col(p - 0.14, p + 0.14, 18.76, 19.04); });
    caja(A.acera, 25.6, 33, 0.1, 0.13, 18.6, zf);
    caja(A.azul, 25.75, 32.85, 3.4, 4.16, 18.65, 18.8);
    plano(7, 0.72, basic(rotulo([{ t: 'C.E.I.P. LA ESTRELLA', f: '900 76px Arial', y: 0.54, c: '#ffd23f' }], '#1659c4', 1024, 106)), 29.3, 3.78, 18.63, PI);
    caja(A.hierro, 31.36, 31.44, 1.83, 3.15, zf - 0.05, zf);
    // mural de los niños, en la tapia oeste
    caja(A.enfoscado, 5.9, 6.12, 0, 2.7, 12.4, 21.6);
    plano(8, 2.1, lam(0, tex(1024, 270, function (g, w, h) {
      var k;
      g.fillStyle = '#8fd0ee'; g.fillRect(0, 0, w, h); g.fillStyle = '#76b852'; g.beginPath(); g.moveTo(0, h); for (k = 0; k <= 32; k++) g.lineTo(k * 32, 190 + Math.sin(k * 0.6) * 18); g.lineTo(w, h); g.fill();
      g.fillStyle = g.strokeStyle = '#ffd23f'; g.beginPath(); g.arc(120, 80, 46, 0, 7); g.fill(); g.lineWidth = 8;
      for (k = 0; k < 10; k++) { g.beginPath(); g.moveTo(120 + Math.cos(k * 0.628) * 56, 80 + Math.sin(k * 0.628) * 56); g.lineTo(120 + Math.cos(k * 0.628) * 78, 80 + Math.sin(k * 0.628) * 78); g.stroke(); }
      ['#e0483a', '#1f6feb', '#ff9d2e', '#7a3fa0', '#2f9e77', '#e0483a'].forEach(function (c, n) {
        var px = 290 + n * 110; g.fillStyle = '#e9b98f'; g.beginPath(); g.arc(px, 138, 20, 0, 7); g.fill(); g.fillStyle = c; g.fillRect(px - 17, 160, 34, 42);
        g.strokeStyle = c; g.lineWidth = 9; g.beginPath(); g.moveTo(px - 17, 168); g.lineTo(px - 52, 182); g.moveTo(px + 17, 168); g.lineTo(px + 52, 182); g.stroke();
        g.strokeStyle = '#37474f'; g.beginPath(); g.moveTo(px - 8, 202); g.lineTo(px - 12, 236); g.moveTo(px + 8, 202); g.lineTo(px + 12, 236); g.stroke();
      });
      g.fillStyle = '#fff'; [[420, 50], [700, 40], [900, 66]].forEach(function (p) { [[0, 0, 24], [28, 5, 20], [-28, 6, 18]].forEach(function (q) { g.beginPath(); g.arc(p[0] + q[0], p[1] + q[1], q[2], 0, 7); g.fill(); }); });
    }, false)), 6.13, 1.5, 17, PI / 2);
    // valla con puerta abierta
    valla(6, 24, 7.6, 7.6, 2); valla(28, 46, 7.6, 7.6, 2); valla(6, 6, 7.6, 30.8, 2); valla(46, 46, 7.6, 30.8, 2);
    [24, 28].forEach(function (p) { caja(A.ladrillo, p - 0.2, p + 0.2, 0, 2.5, 7.4, 7.8); caja(A.crema, p - 0.25, p + 0.25, 2.5, 2.6, 7.35, 7.85); col(p - 0.2, p + 0.2, 7.4, 7.8); });
    caja(A.azul, 24, 28, 2.6, 3.2, 7.55, 7.65);
    plano(3.9, 0.5, basic(rotulo([{ t: 'COLEGIO LA ESTRELLA', f: 'bold 46px Arial', y: 0.54 }], '#1f6feb', 620, 80)), 26, 2.9, 7.54, PI);
    // pista de baloncesto
    caja(A.pista, 12.5, 26.5, 0.1, 0.108, 9.6, 18); caja(A.pista2, 12.5, 15.5, 0.108, 0.114, 12, 15.6); caja(A.pista2, 23.5, 26.5, 0.108, 0.114, 12, 15.6);
    [[12.5, 26.5, 9.6, 9.68], [12.5, 26.5, 17.92, 18], [12.5, 12.58, 9.6, 18], [26.42, 26.5, 9.6, 18], [19.46, 19.54, 9.6, 18]].forEach(function (r) { caja(A.blanco, r[0], r[1], 0.11, 0.12, r[2], r[3]); });
    pon(A.blanco, new T.RingGeometry(1.35, 1.43, 40), 19.5, 0.122, 13.8, 1, 1, 1, -PI / 2, 0, 0);
    [[12.1, 1], [26.9, -1]].forEach(function (c) {
      var t = c[0] + c[1] * 0.7, u = t + c[1] * 0.05, v = u + c[1] * 0.015;
      cil(A.hierro, c[0], 1.6, 13.8, 0.14, 3.2); caja(A.hierro, c[0], t, 3.0, 3.08, 13.76, 13.84); caja(A.blanco, t, u, 2.8, 3.8, 13, 14.6);
      caja(A.rojo, u, v, 2.95, 3.4, 13.5, 13.54); caja(A.rojo, u, v, 2.95, 3.4, 14.06, 14.1); caja(A.rojo, u, v, 3.38, 3.42, 13.5, 14.1);
      pon(A.naranja, new T.TorusGeometry(0.23, 0.02, 6, 20), c[0] + c[1], 3.02, 13.8, 1, 1, 1, PI / 2, 0, 0); col(c[0] - 0.12, c[0] + 0.12, 13.68, 13.92);
    });
    pon(A.naranja, new T.SphereGeometry(0.12, 14, 10), 22, 0.23, 11.5);
    // zona de juegos: tobogán y columpios sobre caucho
    caja(A.verde, 34, 45, 0.1, 0.112, 14.2, 20.6);
    caja(A.madera, 35, 36.2, 1.5, 1.6, 17, 18.2); [[35.05, 17.05], [36.15, 17.05], [35.05, 18.15], [36.15, 18.15]].forEach(function (p) { caja(A.azul, p[0] - 0.05, p[0] + 0.05, 0.1, 2.9, p[1] - 0.05, p[1] + 0.05); });
    caja(A.rojo, 34.9, 36.3, 2.9, 2.98, 16.9, 18.3); pon(A.amarillo, CUBO, 37.35, 0.85, 17.6, 2.8, 0.06, 0.8, 0, 0, -0.56); pon(A.naranja, CUBO, 37.35, 0.95, 17.2, 2.8, 0.2, 0.05, 0, 0, -0.56); pon(A.naranja, CUBO, 37.35, 0.95, 18, 2.8, 0.2, 0.05, 0, 0, -0.56);
    for (i = 0; i < 5; i++) caja(A.acero, 34.6, 34.66, 0.3 + i * 0.27, 0.35 + i * 0.27, 17.2, 18);
    caja(A.azul, 34.58, 34.66, 0.1, 1.9, 17.12, 17.2); caja(A.azul, 34.58, 34.66, 0.1, 1.9, 18, 18.08); col(34.5, 38.6, 16.9, 18.3);
    caja(A.azul, 40, 44.2, 2.5, 2.6, 16.95, 17.05);
    [40.05, 44.15].forEach(function (p) { pon(A.azul, CUBO, p, 1.3, 17.45, 0.09, 2.65, 0.09, -0.36, 0, 0); pon(A.azul, CUBO, p, 1.3, 16.55, 0.09, 2.65, 0.09, 0.36, 0, 0); });
    col(39.9, 44.3, 16, 18);
    [41, 42.9].forEach(function (p, k) {
      var c = new T.Group(); c.position.set(p, 2.5, 17); ROOT.add(c); bloque(0.5, 0.05, 0.24, A.rojo, 0, -1.95, 0, c); bloque(0.02, 1.95, 0.02, A.acero, -0.22, -0.97, 0, c); bloque(0.02, 1.95, 0.02, A.acero, 0.22, -0.97, 0, c);
      animar.push(function (t) { c.rotation.x = Math.sin(t * 1.6 + k * 1.3) * 0.13; });
    });
    arbol(9, 9.6, 1.05); arbol(35, 9.4, 1); arbol(44.3, 10, 1.1); arbol(8.4, 19.6, 1);
    // bandera y bancos del patio
    cil(A.acero, 35, 3, 20.9, 0.08, 6); col(34.9, 35.1, 20.8, 21);
    var gb = new T.PlaneGeometry(1.2, 0.8); gb.translate(0.62, 0, 0);
    var ban = malla(gb, new T.MeshLambertMaterial({ map: tex(96, 64, function (g) { g.fillStyle = '#c60b1e'; g.fillRect(0, 0, 96, 64); g.fillStyle = '#ffc400'; g.fillRect(0, 16, 96, 32); }, false), side: T.DoubleSide }), 35, 5.5, 20.9);
    animar.push(function (t) { ban.rotation.y = Math.sin(t * 1.7) * 0.25; });
    [11.5, 38].forEach(function (b) { caja(A.bordillo, b - 1, b + 1, 0.1, 0.55, 20.9, 21.4); col(b - 1, b + 1, 20.9, 21.4); });
    // las aulas se iluminan de noche si hay corriente
    var q = SPOTS.b2_colegio_cuadro.obj, on = true, noche = false;
    function ref() { A.cristalCole.emissiveIntensity = on && noche ? 0.55 : 0; }
    enganchar(q, 'setOn', function (b) { on = !!b; ref(); }); alCambiarNoche.push(function (n) { noche = n; ref(); });
  }

  function gasolinera() {
    var i, k;
    caja(A.hormigon, 58, 79.6, 0, 0.06, -30, -7); caja(A.cesped, 58, 60.6, 0, 0.1, -19, -7);
    // marquesina
    var mx0 = 61.5, mx1 = 76.5, mz0 = -16.5, mz1 = -8.2;
    caja(A.blanco, mx0, mx1, 4.8, 5.5, mz0, mz1); caja(A.rojo, mx0 - 0.04, mx1 + 0.04, 4.95, 5.35, mz0 - 0.04, mz1 + 0.04); caja(A.amarillo, mx0 - 0.05, mx1 + 0.05, 4.86, 4.95, mz0 - 0.05, mz1 + 0.05);
    plano(5.4, 0.4, basic(rotulo([{ t: 'ESTRELLA OIL', f: 'italic 900 62px Arial', y: 0.55 }], '#c93a2b', 820, 62)), 69, 5.15, mz1 + 0.06, 0);
    [66, 72].forEach(function (x) {
      caja(A.bordillo, x - 0.6, x + 0.6, 0, 0.2, -14.6, -10.2); caja(A.amarillo, x - 0.62, x + 0.62, 0, 0.1, -14.65, -10.15);
      [-14.2, -10.6].forEach(function (z) { caja(A.blanco, x - 0.18, x + 0.18, 0.2, 4.8, z - 0.18, z + 0.18); caja(A.rojo, x - 0.2, x + 0.2, 0.2, 1.1, z - 0.2, z + 0.2); });
      [-13.1, -11.7].forEach(function (z) {
        caja(A.blanco, x - 0.28, x + 0.28, 0.2, 1.95, z - 0.45, z + 0.45); caja(A.rojo, x - 0.3, x + 0.3, 1.95, 2.2, z - 0.47, z + 0.47);
        [1, -1].forEach(function (s) {
          plano(0.6, 0.34, pantallaGas, x + s * 0.287, 1.6, z, s * PI / 2);
          ['verde', 'oscuro', 'azul'].forEach(function (m, n) { caja(A[m], x + s * 0.28, x + s * 0.36, 0.95, 1.25, z - 0.32 + n * 0.26, z - 0.2 + n * 0.26); });
          pon(A.goma, new T.TorusGeometry(0.2, 0.022, 6, 14, PI), x + s * 0.33, 0.95, z - 0.02, 1, 1.6, 1, 0, PI / 2, PI);
        });
      });
      col(x - 0.62, x + 0.62, -14.65, -10.15);
    });
    for (i = 0; i < 6; i++) caja(A.tuboGas, 62.6 + i * 2.4, 63.5 + i * 2.4, 4.77, 4.8, -12.8, -11.9);
    // tienda visitable: x 62..76, z -27..-20, puerta en x 63.6..65.4
    var x0 = 62, x1 = 76, zb = -27, zf = -20, H = 3.3, g = 0.2;
    caja(A.crema, x0, x1, 0, 0.1, zb, zf);
    caja(A.blanco, x0, x0 + g, 0, H, zb, zf); caja(A.blanco, x1 - g, x1, 0, H, zb, zf); caja(A.blanco, x0 + g, x1 - g, 0, H, zb, zb + g);
    caja(A.blanco, x0 + g, 63.6, 0, H, zf - g, zf); caja(A.blanco, 63.6, x1 - g, 2.5, H, zf - g, zf); caja(A.blanco, 65.4, x1 - g, 0, 0.6, zf - g, zf); caja(A.rojo, 65.4, x1 - g, 0.6, 0.7, zf - g - 0.02, zf + 0.02);
    caja(A.vidrio, 65.4, x1 - g, 0.7, 2.5, zf - 0.12, zf - 0.1); [65.4, 68, 70.6, 73.2, 75.7].forEach(function (x) { caja(A.acero, x, x + 0.09, 0.7, 2.5, zf - 0.16, zf - 0.04); });
    caja(A.crema, x0 - 0.15, x1 + 0.15, H, H + 0.2, zb - 0.15, zf + 0.9);
    caja(A.rojo, x0 + g, x1 - g, H - 0.16, H, zb + g, zb + g + 0.06); caja(A.rojo, x0 + g, x0 + g + 0.06, H - 0.16, H, zb + g, zf - g); caja(A.rojo, x1 - g - 0.06, x1 - g, H - 0.16, H, zb + g, zf - g); caja(A.rojo, x0 - 0.15, x1 + 0.15, H + 0.2, H + 0.65, zf + 0.5, zf + 0.9);
    plano(5, 0.42, basic(rotulo([{ t: 'TIENDA · CAFÉ · HIELO', f: 'bold 44px Arial', y: 0.55 }], '#c93a2b', 700, 60)), 69, H + 0.43, zf + 0.91, 0);
    col(x0, x0 + g, zb, zf); col(x1 - g, x1, zb, zf); col(x0, x1, zb, zb + g); col(x0, 63.6, zf - g, zf); col(65.4, x1, zf - g, zf);
    caja(A.rojo, 67.4, 71.2, 0.1, 1.0, -24.1, -23.4); caja(A.crema, 67.3, 71.3, 1.0, 1.08, -24.2, -23.3); caja(A.oscuro, 68, 68.45, 1.08, 1.4, -23.9, -23.6); caja(A.naranja, 69.8, 70.3, 1.08, 1.3, -23.8, -23.5); col(67.3, 71.3, -24.2, -23.3);
    caja(A.oscuro, 67, 72.4, 0.1, 2.3, -26.8, -26.4);
    for (i = 0; i < 4; i++) for (k = 0; k < 13; k++) caja([A.rojo, A.azul, A.amarillo, A.verde, A.naranja, A.crema][(rnd() * 6) | 0], 67.2 + k * 0.4, 67.45 + k * 0.4, 0.4 + i * 0.5, 0.72 + i * 0.5, -26.5, -26.3);
    col(67, 72.4, -26.8, -26.3);
    caja(A.acero, 73.6, 75.8, 0.1, 2.2, -26.8, -26); caja(A.cristal, 73.75, 75.65, 0.4, 2.05, -26, -25.96); col(73.5, 75.8, -26.8, -25.9);
    caja(A.blanco, 73, 74.6, 0.1, 1.3, -22.6, -22); for (k = 0; k < 4; k++) caja([A.amarillo, A.rojo, A.verde, A.azul][k], 73.05 + k * 0.39, 73.38 + k * 0.39, 1.3, 1.55, -22.55, -22.05); col(73, 74.6, -22.6, -22);
    for (i = 0; i < 3; i++) caja(A.tuboGas, 64 + i * 4, 65.4 + i * 4, H - 0.06, H - 0.02, -23.6, -23.3);
    caja(A.hierro, 64.27, 64.33, 1.85, H, zb + g, zb + g + 0.05);
    // máquina de aire, bombonas de butano y cierre de los laterales
    caja(A.azul, 60.9, 61.5, 0.06, 1.5, -18.9, -18.4); col(60.9, 61.5, -18.9, -18.4);
    caja(A.hierro, 76.8, 78.6, 0.06, 1.7, -21.3, -20.5); for (i = 0; i < 4; i++) { cil(A.naranja, 77.05 + i * 0.43, 0.55, -20.3, 0.34, 0.7); cil(A.naranja, 77.05 + i * 0.43, 1.3, -20.3, 0.34, 0.7); } col(76.7, 78.7, -21.3, -20.1);
    valla(57.7, 62, -19.4, -19.4, 1.9); valla(76, 79.4, -22, -22, 1.9); valla(79.4, 79.4, -22, -7, 1.9);
    coche(69, -12.4, PI / 2, A.azul); arbol(59.3, -10, 1); arbol(59.2, -15.5, 1.1);
    // tótem de precios
    caja(A.rojo, 78.1, 78.5, 0, 5.4, -8.8, -7.4); col(78, 78.6, -8.9, -7.3);
    var pr = basic(rotulo([{ t: '★', f: '90px Arial', y: 0.12, c: '#ffd23f' }, { t: 'Diésel', f: 'bold 34px Arial', y: 0.31 }, { t: '1,429', f: 'bold 62px Consolas,monospace', y: 0.42, c: '#ffd23f' }, { t: 'Sin plomo 95', f: 'bold 34px Arial', y: 0.56 }, { t: '1,559', f: 'bold 62px Consolas,monospace', y: 0.67, c: '#ffd23f' }, { t: 'Café', f: 'bold 34px Arial', y: 0.81 }, { t: '1,20', f: 'bold 62px Consolas,monospace', y: 0.92, c: '#ffd23f' }], '#23272b', 256, 700));
    plano(1.3, 3.55, pr, 78.09, 3.4, -8.1, -PI / 2);
    // estado eléctrico
    var q = SPOTS.b2_gasolinera_cuadro.obj, on = true, rota = false, noche = false, l = luz('#fff4dc', 0.3, 17, 69, 4.4, -12.4), l2 = luz('#fff4dc', 0.5, 9, 67, 2.9, -22.6);
    function ref() { var v = on && !rota; l.intensity = v ? (noche ? 1 : 0.25) : 0; l2.intensity = v ? 0.55 : 0.08; A.tuboGas.color.set(v ? '#fffbe8' : '#63676a'); pantallaGas.color.set(v ? '#ffffff' : '#20242a'); pr.color.set(v ? '#ffffff' : '#3a3f44'); }
    enganchar(q, 'setOn', function (b) { on = !!b; ref(); }); enganchar(q, 'setBroken', function (b) { rota = !!b; ref(); }); alCambiarNoche.push(function (n) { noche = n; ref(); });
  }
  var pantallaGas = basic(rotulo([{ t: '00,00 €', f: 'bold 40px Consolas,monospace', y: 0.32, c: '#0f2a12' }, { t: '00,00 L', f: 'bold 40px Consolas,monospace', y: 0.72, c: '#0f2a12' }], '#a9c98f', 200, 113));

  function aparcamiento() {
    var i, j;
    caja(A.asfalto, 47, 79.6, 0, 0.04, 7, 19.4); caja(A.cesped, 47, 79.6, 0, 0.1, 19.4, 31);
    for (i = 0; i < 9; i++) caja(A.blanco, 49.15 + i * 2.8, 49.25 + i * 2.8, 0.04, 0.05, 12, 17);
    caja(A.bordillo, 49.2, 71.6, 0, 0.16, 17.15, 17.35); caja(A.acera, 49.2, 71.6, 0, 0.12, 17.35, 19.4);
    var icono = basic(tex(128, 128, function (g) { g.clearRect(0, 0, 128, 128); g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(74, 8); g.lineTo(34, 70); g.lineTo(60, 70); g.lineTo(46, 120); g.lineTo(96, 54); g.lineTo(68, 54); g.lineTo(90, 8); g.closePath(); g.fill(); }, false), { transparent: true, depthWrite: false });
    [56.2, 59].forEach(function (x) { caja(A.pista2, x - 1.33, x + 1.33, 0.04, 0.046, 12, 17.1); var m = plano(1.5, 1.5, icono, x, 0.055, 13.2, 0); m.rotation.x = -PI / 2; m.rotation.z = PI; });
    coche(50.6, 14.7, -PI / 2, A.granate); coche(56.2, 14.75, -PI / 2, A.blanco); coche(64.6, 14.7, -PI / 2, A.azul); coche(70.2, 14.7, PI / 2, A.oscuro);
    // pérgola solar, con caída hacia la calle
    [52, 63.2].forEach(function (x) { caja(A.acero, x - 0.09, x + 0.09, 0, 3.1, 17.6, 17.8); col(x - 0.1, x + 0.1, 17.6, 17.8); pon(A.acero, CUBO, x, 2.5, 16.9, 0.1, 1.9, 0.1, -0.85, 0, 0); });
    [52, 57.6, 63.2].forEach(function (x) { pon(A.acero, CUBO, x, 3.2, 15.2, 0.12, 0.16, 5.4, -0.1, 0, 0); });
    caja(A.acero, 51.9, 63.3, 3.2, 3.36, 17.62, 17.78);
    for (i = 0; i < 10; i++) for (j = -1; j < 2; j++) pon(A.solar, CUBO, 52.55 + i * 1.12, 3.33 + j * 0.166, 15.2 + j * 1.66, 1.06, 0.05, 1.62, -0.1, 0, 0);
    caja(A.azul, 59.7, 59.78, 0, 2.2, 17.55, 17.63); col(59.65, 59.85, 17.5, 17.7);
    plano(0.7, 0.7, basic(rotulo([{ t: 'P', f: 'bold 120px Arial', y: 0.36 }, { t: 'RECARGA', f: 'bold 34px Arial', y: 0.82, c: '#ffd23f' }], '#1f6feb', 192, 192), { side: T.DoubleSide }), 59.74, 2.3, 17.53, PI);
    valla(47, 47, 7.3, 19, 1.4); valla(76.5, 76.5, 7.3, 19, 1.4); valla(71, 76.5, 7.3, 7.3, 1.4); valla(47, 51.5, 7.3, 7.3, 1.4);
    col(46, 79.8, 19.4, 19.9); for (i = 0; i < 28; i++) pon(i % 2 ? A.hoja : A.hoja2, BOLA, 47.5 + i * 1.07, 0.6, 19.8, 0.72, 0.75, 0.5, 0, i, 0);
    [51, 57, 64, 70, 76].forEach(function (x, k) { arbol(x, 23.5 + (k % 2) * 2.5, 1.35, false); });
  }

  // edificios de fondo, arbolado exterior y sierra (inaccesibles)
  function fondo() {
    function bulto(x0, x1, z0, z1, h, m, dir) {
      var z = dir > 0 ? z1 : z0;
      caja(m, x0, x1, 0, h, z0, z1); caja(A.crema, x0 - 0.1, x1 + 0.1, h, h + 0.3, z0 - 0.1, z1 + 0.1);
      for (var x = x0 + 2; x < x1 - 2.5; x += 4.6) { caja(A.cristal, x, x + 2.2, h - 2, h - 1.1, z, z + dir * 0.06); caja(A.chapaGris, x - 0.2, x + 2.6, 0, 3.2, z, z + dir * 0.05); }
    }
    bulto(-26, -3, -27, -9, 7, A.chapaRoja, 1); bulto(-52, -29, -30, -9, 8.5, A.chapaArena, 1); bulto(-24, -3, 9, 26, 6.5, A.chapaVerde, -1); bulto(-50, -27, 9, 28, 7.5, A.chapaAzul, -1);
    bulto(84, 106, -26, -9, 7.5, A.chapaArena, 1); bulto(109, 134, -28, -9, 6.5, A.chapaVerde, 1); bulto(84, 104, 9, 27, 6.6, A.chapaRoja, -1); bulto(107, 132, 9, 30, 8.5, A.chapaAzul, -1);
    bulto(2, 24, -52, -36, 8, A.chapaArena, 1); bulto(30, 52, -56, -38, 9, A.ladrillo, 1); bulto(58, 80, -52, -35, 7.5, A.chapaAzul, 1);
    bulto(4, 26, 40, 58, 10, A.ladrillo, -1); bulto(32, 50, 38, 54, 9, A.enfoscado2, -1); bulto(56, 80, 36, 54, 8, A.chapaArena, -1);
    for (var i = 0; i < 16; i++) { arbol(1 + i * 5.2, -32 - rnd() * 1.6, 1.15 + rnd() * 0.4, false); if (i < 15) arbol(3 + i * 5.3, 33 + rnd() * 1.6, 1.1 + rnd() * 0.4, false); }
    var g = new T.BufferGeometry(), pos = [], idx = [], n = 90;
    for (i = 0; i <= n; i++) {
      var a = i / n * PI * 2, h = Math.max(5, 15 + 9 * Math.sin(a * 5) + 6 * Math.sin(a * 11 + 1) + 4 * Math.sin(a * 23)), x = 40 + Math.cos(a) * 230, z = Math.sin(a) * 230;
      pos.push(x, -2, z, x, h, z); if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    var ms = new T.MeshBasicMaterial({ color: '#a9c0cc', fog: false, side: T.DoubleSide }), s = new T.Mesh(g, ms); s.frustumCulled = false; ROOT.add(s);
    alCambiarNoche.push(function (b) { ms.color.set(b ? '#0e1930' : '#a9c0cc'); A.cristalCasa.emissiveIntensity = b ? 0.7 : 0; A.tragaluz.color.set(b ? '#141d33' : '#f4f8ff'); });
  }

  function construir() { [materiales, calle, nave, casas, colegio, gasolinera, aparcamiento, fondo].forEach(function (f) { try { f(); } catch (e) { console.error('[barrio2] ' + f.name, e); } }); }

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
