// Voltio — El electricista del barrio · MUNDO (Barrio de San Ramón)
// Three.js r128 global. Script clásico: cuelga window.World.
(function () {
  'use strict';
  var T = window.THREE;
  var PI = Math.PI;

  // ---------- utilidades ----------
  var seed = 20261217;
  function rnd() {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  }
  function pick(a) { return a[(rnd() * a.length) | 0]; }
  function shade(hex, f) {
    var c = new T.Color(hex);
    if (f > 0) c.lerp(new T.Color(1, 1, 1), f); else c.lerp(new T.Color(0, 0, 0), -f);
    return '#' + c.getHexString();
  }
  function canvasTex(w, h, draw) {
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var g = c.getContext('2d'); draw(g, w, h);
    var t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4;
    t.encoding = T.sRGBEncoding;
    return t;
  }
  function speckle(g, w, h, n, colors, size) {
    for (var i = 0; i < n; i++) {
      g.fillStyle = colors[(rnd() * colors.length) | 0];
      var s = size * (0.5 + rnd());
      g.fillRect(rnd() * w, rnd() * h, s, s);
    }
  }
  function lam(color, map, extra) {
    var o = { color: color };
    if (map) { o.map = map; o.color = 0xffffff; }
    if (extra) for (var k in extra) o[k] = extra[k];
    return new T.MeshLambertMaterial(o);
  }
  function std(color, rough, metal, extra) {
    var o = { color: color, roughness: rough == null ? 0.8 : rough, metalness: metal || 0 };
    if (extra) for (var k in extra) o[k] = extra[k];
    return new T.MeshStandardMaterial(o);
  }
  // UV en metros para BoxGeometry (caras px,nx,py,ny,pz,nz)
  function uvBox(geo, sx, sy, sz, tile) {
    var uv = geo.attributes.uv;
    var dims = [[sz, sy], [sz, sy], [sx, sz], [sx, sz], [sx, sy], [sx, sy]];
    for (var f = 0; f < 6; f++) for (var v = 0; v < 4; v++) {
      var i = f * 4 + v;
      uv.setXY(i, uv.getX(i) * dims[f][0] / tile, uv.getY(i) * dims[f][1] / tile);
    }
    uv.needsUpdate = true;
  }

  var ROOT = null; // grupo raíz del mundo
  var COL = [];
  function col(x0, x1, z0, z1) {
    COL.push({ minX: Math.min(x0, x1), maxX: Math.max(x0, x1), minZ: Math.min(z0, z1), maxZ: Math.max(z0, z1) });
  }
  // caja por extremos
  function boxE(x0, x1, y0, y1, z0, z1, mat, opt) {
    opt = opt || {};
    var w = Math.abs(x1 - x0), h = Math.abs(y1 - y0), d = Math.abs(z1 - z0);
    var g = new T.BoxGeometry(w, h, d);
    var tile = opt.tile || (mat && mat.userData && mat.userData.tile);
    if (tile) uvBox(g, w, h, d, tile);
    var m = new T.Mesh(g, mat);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    m.castShadow = opt.cast !== false; m.receiveShadow = opt.recv !== false;
    (opt.parent || ROOT).add(m);
    return m;
  }

  // ---------- instancias (elementos repetidos) ----------
  var IB = {};
  var GEO = {};
  function defInst(key, geo, mat, cast) { IB[key] = { geo: geo, mat: mat, cast: cast !== false, list: [] }; }
  function ib(key, x, y, z, sx, sy, sz, ry, rx) { IB[key].list.push([x, y, z, sx, sy, sz, ry || 0, rx || 0]); }
  function ibE(key, x0, x1, y0, y1, z0, z1) { ib(key, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)); }
  function flushInst() {
    var m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(0, 0, 0, 'YXZ'), p = new T.Vector3(), s = new T.Vector3();
    Object.keys(IB).forEach(function (k) {
      var d = IB[k]; if (!d.list.length) return;
      var im = new T.InstancedMesh(d.geo, d.mat, d.list.length);
      d.list.forEach(function (a, i) {
        p.set(a[0], a[1], a[2]); s.set(a[3], a[4], a[5]); e.set(a[7], a[6], 0, 'YXZ'); q.setFromEuler(e);
        m4.compose(p, q, s); im.setMatrixAt(i, m4);
      });
      im.instanceMatrix.needsUpdate = true;
      im.frustumCulled = false; im.castShadow = d.cast; im.receiveShadow = true;
      im.name = 'inst_' + k;
      ROOT.add(im);
    });
  }

  // ---------- texturas ----------
  var TX = {};
  function texAsphalt() {
    return canvasTex(512, 512, function (g, w, h) {
      g.fillStyle = '#45474b'; g.fillRect(0, 0, w, h);
      speckle(g, w, h, 9000, ['#3a3c40', '#505257', '#5b5d62', '#34363a', '#606266'], 2.2);
      g.globalAlpha = 0.18; g.strokeStyle = '#26282b'; g.lineWidth = 2;
      for (var i = 0; i < 6; i++) { g.beginPath(); var x = rnd() * w, y = rnd() * h; g.moveTo(x, y); for (var j = 0; j < 5; j++) { x += (rnd() - 0.5) * 60; y += (rnd() - 0.5) * 60; g.lineTo(x, y); } g.stroke(); }
      g.globalAlpha = 1;
    });
  }
  function texSidewalk() {
    return canvasTex(256, 256, function (g, w, h) {
      var n = 4, s = w / n;
      for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) {
        g.fillStyle = shade('#b9b3a8', (rnd() - 0.5) * 0.12); g.fillRect(i * s, j * s, s, s);
        // baldosa de 4 pastillas
        g.fillStyle = 'rgba(0,0,0,0.07)';
        for (var a = 0; a < 2; a++) for (var b = 0; b < 2; b++) { g.beginPath(); g.arc(i * s + s * (0.27 + a * 0.46), j * s + s * (0.27 + b * 0.46), s * 0.17, 0, 7); g.fill(); }
      }
      speckle(g, w, h, 2500, ['#a7a196', '#c8c2b7', '#9c968c'], 1.5);
      g.strokeStyle = '#8d877d'; g.lineWidth = 2;
      for (var k = 0; k <= n; k++) { g.beginPath(); g.moveTo(k * s, 0); g.lineTo(k * s, h); g.stroke(); g.beginPath(); g.moveTo(0, k * s); g.lineTo(w, k * s); g.stroke(); }
    });
  }
  var plasterCache = {};
  function plasterMat(color) {
    if (plasterCache[color]) return plasterCache[color];
    var t = canvasTex(256, 256, function (g, w, h) {
      g.fillStyle = color; g.fillRect(0, 0, w, h);
      speckle(g, w, h, 5000, [shade(color, -0.05), shade(color, 0.05), shade(color, -0.09), shade(color, 0.08)], 2);
      for (var i = 0; i < 10; i++) {
        var gr = g.createRadialGradient(rnd() * w, rnd() * h, 2, rnd() * w, rnd() * h, 60 + rnd() * 60);
        gr.addColorStop(0, 'rgba(120,100,80,0.05)'); gr.addColorStop(1, 'rgba(120,100,80,0)');
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
      }
    });
    var m = lam(0xffffff, t); m.userData.tile = 2.2;
    plasterCache[color] = m; return m;
  }
  function texStone() {
    return canvasTex(256, 256, function (g, w, h) {
      g.fillStyle = '#8f8576'; g.fillRect(0, 0, w, h);
      var rows = 4, rh = h / rows;
      for (var r = 0; r < rows; r++) {
        var x = -(r % 2) * 40;
        while (x < w) {
          var bw = 60 + rnd() * 50;
          g.fillStyle = shade('#9a8f7f', (rnd() - 0.5) * 0.25); g.fillRect(x + 2, r * rh + 2, bw - 4, rh - 4);
          x += bw;
        }
      }
      speckle(g, w, h, 3000, ['#7d7466', '#a89d8c', '#6f6759'], 1.6);
    });
  }
  function texAzulejo() {
    return canvasTex(256, 256, function (g, w, h) {
      var n = 4, s = w / n;
      for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) {
        g.fillStyle = '#f4f1e8'; g.fillRect(i * s, j * s, s, s);
        g.strokeStyle = '#1f4f9c'; g.lineWidth = 5;
        g.beginPath(); g.arc(i * s + s / 2, j * s + s / 2, s * 0.3, 0, 7); g.stroke();
        g.fillStyle = '#2d63b5';
        g.beginPath(); g.moveTo(i * s + s / 2, j * s + 6); g.lineTo(i * s + s - 6, j * s + s / 2); g.lineTo(i * s + s / 2, j * s + s - 6); g.lineTo(i * s + 6, j * s + s / 2); g.closePath();
        g.globalAlpha = 0.35; g.fill(); g.globalAlpha = 1;
        g.fillStyle = '#e0a526'; g.beginPath(); g.arc(i * s + s / 2, j * s + s / 2, s * 0.08, 0, 7); g.fill();
        g.strokeStyle = '#cfc8b8'; g.lineWidth = 2; g.strokeRect(i * s, j * s, s, s);
      }
    });
  }
  function texRoof() {
    return canvasTex(256, 256, function (g, w, h) {
      g.fillStyle = '#7a3a22'; g.fillRect(0, 0, w, h);
      var cols = 8, rows = 6, cw = w / cols, rh = h / rows;
      for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
        var base = shade(pick(['#b5582f', '#a94e2a', '#c0653a', '#9e4a2a', '#b86a43']), (rnd() - 0.5) * 0.15);
        var x = c * cw + ((r % 2) ? cw / 2 : 0), y = r * rh;
        var gr = g.createLinearGradient(x, 0, x + cw, 0);
        gr.addColorStop(0, shade(base, -0.45)); gr.addColorStop(0.45, shade(base, 0.12)); gr.addColorStop(1, shade(base, -0.45));
        g.fillStyle = gr; g.fillRect(x + 1, y, cw - 2, rh + 4);
        if (x + cw > w) g.fillRect(x - w + 1, y, cw - 2, rh + 4);
        g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x, y + rh - 3, cw, 3);
        if (x + cw > w) g.fillRect(x - w, y + rh - 3, cw, 3);
      }
      speckle(g, w, h, 600, ['rgba(60,70,40,0.35)', 'rgba(40,30,20,0.3)'], 2);
    });
  }
  function texChecker(a, b, n, joint) {
    return canvasTex(256, 256, function (g, w, h) {
      var s = w / n;
      for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) {
        g.fillStyle = shade((i + j) % 2 ? a : b, (rnd() - 0.5) * 0.06); g.fillRect(i * s, j * s, s, s);
      }
      speckle(g, w, h, 1800, ['rgba(0,0,0,0.08)', 'rgba(255,255,255,0.08)'], 1.5);
      g.strokeStyle = joint || 'rgba(0,0,0,0.25)'; g.lineWidth = 1.5;
      for (var k = 0; k <= n; k++) { g.beginPath(); g.moveTo(k * s, 0); g.lineTo(k * s, h); g.stroke(); g.beginPath(); g.moveTo(0, k * s); g.lineTo(w, k * s); g.stroke(); }
    });
  }
  function texConcrete() {
    return canvasTex(512, 512, function (g, w, h) {
      g.fillStyle = '#8e8f8c'; g.fillRect(0, 0, w, h);
      speckle(g, w, h, 8000, ['#868783', '#999a96', '#7f807c'], 2);
      for (var i = 0; i < 7; i++) {
        var x = rnd() * w, y = rnd() * h, r = 20 + rnd() * 50;
        var gr = g.createRadialGradient(x, y, 2, x, y, r);
        gr.addColorStop(0, 'rgba(25,22,18,0.55)'); gr.addColorStop(1, 'rgba(25,22,18,0)');
        g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r);
      }
      g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
    });
  }
  function texWood(base) {
    return canvasTex(128, 128, function (g, w, h) {
      g.fillStyle = base; g.fillRect(0, 0, w, h);
      for (var i = 0; i < 40; i++) {
        g.strokeStyle = 'rgba(40,20,5,' + (0.08 + rnd() * 0.12) + ')'; g.lineWidth = 1 + rnd() * 2;
        var y = rnd() * h; g.beginPath(); g.moveTo(0, y);
        for (var x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x * 0.05 + i) * 3);
        g.stroke();
      }
    });
  }
  function texSlats(color) {
    return canvasTex(64, 128, function (g, w, h) {
      g.fillStyle = color; g.fillRect(0, 0, w, h);
      for (var y = 0; y < h; y += 8) { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, y + 6, w, 2); g.fillStyle = 'rgba(255,255,255,0.15)'; g.fillRect(0, y, w, 1); }
    });
  }
  function texShutter() {
    return canvasTex(128, 128, function (g, w, h) {
      g.fillStyle = '#9097a0'; g.fillRect(0, 0, w, h);
      for (var y = 0; y < h; y += 8) { var gr = g.createLinearGradient(0, y, 0, y + 8); gr.addColorStop(0, '#b8bfc7'); gr.addColorStop(0.5, '#8a9199'); gr.addColorStop(1, '#5f656c'); g.fillStyle = gr; g.fillRect(0, y, w, 8); }
      speckle(g, w, h, 200, ['rgba(120,70,40,0.25)'], 2);
    });
  }
  function texSign(lines, bg, fg, w, h, font) {
    var t = canvasTex(w, h, function (g) {
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      g.strokeStyle = fg; g.lineWidth = Math.max(4, h * 0.04); g.strokeRect(g.lineWidth, g.lineWidth, w - 2 * g.lineWidth, h - 2 * g.lineWidth);
      g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
      lines.forEach(function (L) { g.font = L.font; g.fillStyle = L.color || fg; g.fillText(L.text, w / 2, h * L.y); });
    });
    t.wrapS = t.wrapT = T.ClampToEdgeWrapping; return t;
  }
  function texRug() {
    var t = canvasTex(256, 192, function (g, w, h) {
      g.fillStyle = '#8c2b25'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#e3c27a'; g.lineWidth = 6; g.strokeRect(12, 12, w - 24, h - 24);
      g.strokeStyle = '#1e3b5a'; g.lineWidth = 4; g.strokeRect(24, 24, w - 48, h - 48);
      g.fillStyle = '#e3c27a';
      g.beginPath(); g.moveTo(w / 2, 40); g.lineTo(w - 60, h / 2); g.lineTo(w / 2, h - 40); g.lineTo(60, h / 2); g.closePath(); g.fill();
      g.fillStyle = '#1e3b5a'; g.beginPath(); g.arc(w / 2, h / 2, 22, 0, 7); g.fill();
    });
    t.wrapS = t.wrapT = T.ClampToEdgeWrapping; return t;
  }
  function texPainting() {
    var t = canvasTex(256, 160, function (g, w, h) {
      var gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#8fbbe0'); gr.addColorStop(1, '#f1d7a0');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = '#6d8a45'; g.beginPath(); g.moveTo(0, h * 0.7); g.quadraticCurveTo(w * 0.4, h * 0.45, w, h * 0.65); g.lineTo(w, h); g.lineTo(0, h); g.fill();
      g.fillStyle = '#f4f1e6'; g.fillRect(w * 0.6, h * 0.5, 40, 22); g.fillStyle = '#b5582f'; g.beginPath(); g.moveTo(w * 0.6 - 4, h * 0.5); g.lineTo(w * 0.6 + 20, h * 0.5 - 14); g.lineTo(w * 0.6 + 44, h * 0.5); g.fill();
      g.strokeStyle = '#6b4a22'; g.lineWidth = 14; g.strokeRect(0, 0, w, h);
    });
    t.wrapS = t.wrapT = T.ClampToEdgeWrapping; return t;
  }
  function texTV() {
    var t = canvasTex(256, 160, function (g, w, h) {
      var gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#1f3b63'); gr.addColorStop(1, '#0b1422');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = '#2f7d3a'; g.fillRect(0, h * 0.55, w, h * 0.45);
      g.fillStyle = 'rgba(255,255,255,0.8)'; g.font = 'bold 18px sans-serif'; g.fillText('1 - 0', 16, 28);
    });
    t.wrapS = t.wrapT = T.ClampToEdgeWrapping; return t;
  }
  function texBottles() {
    var t = canvasTex(512, 192, function (g, w, h) {
      g.fillStyle = '#3a2716'; g.fillRect(0, 0, w, h);
      var shelves = [h * 0.48, h * 0.95];
      shelves.forEach(function (sy) {
        var x = 8;
        while (x < w - 20) {
          var bw = 12 + rnd() * 8, bh = 40 + rnd() * 30;
          g.fillStyle = pick(['#2f6b2f', '#6b3a12', '#d9c27a', '#8a1a1a', '#e8e8e0', '#1d4d6b', '#3d2a10']);
          g.fillRect(x, sy - bh, bw, bh * 0.7);
          g.fillRect(x + bw * 0.3, sy - bh - 10, bw * 0.4, bh * 0.35 + 10);
          g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(x + 2, sy - bh * 0.95, 3, bh * 0.5);
          g.fillStyle = '#f2ead2'; g.fillRect(x + 2, sy - bh * 0.55, bw - 4, bh * 0.2);
          x += bw + 6;
        }
        g.fillStyle = '#5c3d22'; g.fillRect(0, sy, w, 8);
      });
    });
    t.wrapS = t.wrapT = T.ClampToEdgeWrapping; return t;
  }
  function texPegboard() {
    var t = canvasTex(512, 256, function (g, w, h) {
      g.fillStyle = '#c9a86c'; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(60,40,20,0.5)';
      for (var x = 8; x < w; x += 16) for (var y = 8; y < h; y += 16) { g.beginPath(); g.arc(x, y, 2, 0, 7); g.fill(); }
      // herramientas
      g.lineCap = 'round';
      function tool(x, y, len, col, head) {
        g.strokeStyle = col; g.lineWidth = 8; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + len); g.stroke();
        g.fillStyle = '#9aa3ab'; if (head === 'llave') { g.beginPath(); g.arc(x, y, 10, 0, 7); g.fill(); g.fillStyle = '#c9a86c'; g.fillRect(x - 4, y - 12, 8, 10); }
        else if (head === 'martillo') { g.fillRect(x - 18, y - 8, 36, 14); }
        else { g.fillRect(x - 3, y + len, 6, 24); }
      }
      var xs = [40, 80, 120, 160, 200, 250, 300, 340, 380, 420, 460];
      xs.forEach(function (x, i) {
        tool(x, 40 + (i % 2) * 10, 70 + (i % 3) * 20, pick(['#c62828', '#1565c0', '#f9a825', '#333']), pick(['llave', 'martillo', 'dest']));
      });
      g.fillStyle = '#2b2b2b'; g.font = 'bold 22px sans-serif'; g.fillText('TALLER MANOLO', 150, 232);
    });
    t.wrapS = t.wrapT = T.ClampToEdgeWrapping; return t;
  }
  function texPizarra() {
    var t = canvasTex(256, 320, function (g, w, h) {
      g.fillStyle = '#6b4a22'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#1f2a24'; g.fillRect(12, 12, w - 24, h - 24);
      g.fillStyle = '#f2f2ea'; g.textAlign = 'center';
      g.font = 'bold 30px sans-serif'; g.fillText('MENÚ DEL DÍA', w / 2, 56);
      g.font = '22px sans-serif';
      ['Lentejas', 'Ensaladilla', '— — —', 'Pollo al ajillo', 'Merluza', '— — —', 'Pan, vino y postre'].forEach(function (s, i) { g.fillText(s, w / 2, 100 + i * 28); });
      g.fillStyle = '#ffd23f'; g.font = 'bold 34px sans-serif'; g.fillText('11,50 €', w / 2, 300);
    });
    t.wrapS = t.wrapT = T.ClampToEdgeWrapping; return t;
  }
  function texFence() {
    var t = canvasTex(128, 64, function (g, w, h) {
      g.clearRect(0, 0, w, h);
      g.strokeStyle = '#c9ccd0'; g.lineWidth = 1.5;
      for (var x = 0; x <= w; x += 8) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
      for (var y = 0; y <= h; y += 8) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
      g.strokeStyle = '#d9dde0'; g.lineWidth = 5; g.strokeRect(2, 2, w - 4, h - 4);
    });
    t.wrapS = t.wrapT = T.ClampToEdgeWrapping; return t;
  }
  function texSky(night) {
    var t = canvasTex(1024, 512, function (g, w, h) {
      var gr = g.createLinearGradient(0, 0, 0, h / 2);
      if (night) { gr.addColorStop(0, '#02040c'); gr.addColorStop(0.7, '#0b1630'); gr.addColorStop(1, '#22304f'); }
      else { gr.addColorStop(0, '#3d7fd1'); gr.addColorStop(0.65, '#8fc0ec'); gr.addColorStop(1, '#dcecf7'); }
      g.fillStyle = gr; g.fillRect(0, 0, w, h / 2);
      g.fillStyle = night ? '#141a26' : '#c9d6dc'; g.fillRect(0, h / 2, w, h / 2);
      if (night) {
        for (var i = 0; i < 700; i++) { var y = rnd() * h * 0.46; g.fillStyle = 'rgba(255,255,255,' + (0.3 + rnd() * 0.7) + ')'; var s = rnd() < 0.08 ? 2 : 1; g.fillRect(rnd() * w, y, s, s); }
        g.fillStyle = '#f5f1dc'; g.beginPath(); g.arc(w * 0.3, h * 0.18, 12, 0, 7); g.fill();
      } else {
        for (var c = 0; c < 26; c++) {
          var cx = rnd() * w, cy = h * (0.18 + rnd() * 0.27), cr = 14 + rnd() * 30;
          for (var k = 0; k < 6; k++) {
            var gx = cx + (rnd() - 0.5) * cr * 3, gy = cy + (rnd() - 0.5) * cr * 0.6, rr = cr * (0.6 + rnd() * 0.6);
            var rg = g.createRadialGradient(gx, gy, 1, gx, gy, rr);
            rg.addColorStop(0, 'rgba(255,255,255,0.75)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
            g.fillStyle = rg; g.fillRect(gx - rr, gy - rr, rr * 2, rr * 2);
          }
        }
      }
    });
    t.wrapS = T.RepeatWrapping; t.wrapT = T.ClampToEdgeWrapping; return t;
  }

  // ---------- fachada pintada (plantas altas, edificios de relleno) ----------
  var PERS = ['#d8c9a3', '#ece6d6', '#6f8f6a', '#b98d5c', '#e7e2d3', '#c47a4a'];
  function paintFacade(wm, hm, color, items, opts) {
    opts = opts || {};
    var ppm = opts.ppm || 40;
    var W = Math.min(1024, Math.max(64, Math.round(wm * ppm))), H = Math.min(1024, Math.max(64, Math.round(hm * ppm)));
    var t = canvasTex(W, H, function (g) {
      var sx = W / wm, sy = H / hm;
      function rect(x0, y0, x1, y1, c) { g.fillStyle = c; g.fillRect(x0 * sx, H - y1 * sy, (x1 - x0) * sx, (y1 - y0) * sy); }
      rect(0, 0, wm, hm, color);
      speckle(g, W, H, W * H / 30, [shade(color, -0.05), shade(color, 0.05), shade(color, -0.09)], 2);
      var gr = g.createLinearGradient(0, H, 0, H - 1.4 * sy); gr.addColorStop(0, 'rgba(90,70,50,0.25)'); gr.addColorStop(1, 'rgba(90,70,50,0)');
      g.fillStyle = gr; g.fillRect(0, H - 1.4 * sy, W, 1.4 * sy);
      (opts.bands || []).forEach(function (y) { rect(0, y - 0.09, wm, y + 0.09, shade(color, 0.18)); rect(0, y - 0.13, wm, y - 0.09, shade(color, -0.25)); });
      if (opts.cornice) { rect(0, hm - 0.35, wm, hm, shade(color, 0.22)); rect(0, hm - 0.42, wm, hm - 0.35, shade(color, -0.3)); }
      if (opts.zocalo) {
        rect(0, 0, wm, opts.zocalo, opts.zocColor || '#968a79');
        g.fillStyle = 'rgba(0,0,0,0.25)';
        for (var zx = 0; zx < wm; zx += 0.6) g.fillRect(zx * sx, H - opts.zocalo * sy, 1.5, opts.zocalo * sy);
        rect(0, opts.zocalo, wm, opts.zocalo + 0.05, shade(opts.zocColor || '#968a79', -0.3));
      }
      items.forEach(function (it) {
        var x0 = it.x0, x1 = it.x1, y0 = it.y0, y1 = it.y1;
        if (it.t === 'puerta') {
          rect(x0 - 0.12, y0, x1 + 0.12, y1 + 0.12, shade(color, 0.22));
          rect(x0, y0, x1, y1, it.col || '#5a3b22');
          var mx = (x1 - x0) * 0.12;
          rect(x0 + mx, y0 + 0.2, (x0 + x1) / 2 - 0.03, y1 - 0.3, shade(it.col || '#5a3b22', -0.2));
          rect((x0 + x1) / 2 + 0.03, y0 + 0.2, x1 - mx, y1 - 0.3, shade(it.col || '#5a3b22', -0.2));
          rect(x0 + 0.1, y1 - 0.25, x1 - 0.1, y1 - 0.05, '#2c3e50');
          rect((x0 + x1) / 2 + 0.08, y0 + 1.0, (x0 + x1) / 2 + 0.14, y0 + 1.1, '#d4b24c');
        } else if (it.t === 'cierre') {
          rect(x0, y0, x1, y1, '#8d9298');
          g.fillStyle = 'rgba(0,0,0,0.3)';
          for (var yy = y0; yy < y1; yy += 0.09) g.fillRect(x0 * sx, H - yy * sy, (x1 - x0) * sx, 1.5);
        } else {
          rect(x0 - 0.13, y0 - 0.13, x1 + 0.13, y1 + 0.13, shade(color, 0.25));
          var fr = it.frame || '#f2f1ea';
          rect(x0, y0, x1, y1, fr);
          var m = 0.06;
          var gg = g.createLinearGradient(0, H - y1 * sy, 0, H - y0 * sy); gg.addColorStop(0, '#2b3d4f'); gg.addColorStop(1, '#5f7d96');
          g.fillStyle = gg; g.fillRect((x0 + m) * sx, H - (y1 - m) * sy, (x1 - x0 - 2 * m) * sx, (y1 - y0 - 2 * m) * sy);
          rect((x0 + x1) / 2 - 0.03, y0, (x0 + x1) / 2 + 0.03, y1, fr);
          var frac = it.p != null ? it.p : (0.15 + rnd() * 0.75);
          var pc = it.pc || pick(PERS);
          var py = y1 - (y1 - y0) * frac;
          rect(x0 + 0.02, py, x1 - 0.02, y1, pc);
          g.fillStyle = 'rgba(0,0,0,0.22)';
          for (var sy2 = py; sy2 < y1; sy2 += 0.06) g.fillRect((x0 + 0.02) * sx, H - sy2 * sy, (x1 - x0 - 0.04) * sx, 1.2);
          rect(x0 - 0.06, y1, x1 + 0.06, y1 + 0.13, shade(pc, -0.2));
          if (it.reja) {
            g.fillStyle = '#1d1d1d';
            for (var bx = x0 + 0.06; bx < x1; bx += 0.12) g.fillRect(bx * sx, H - (y1 + 0.05) * sy, 2, (y1 - y0 + 0.1) * sy);
            g.fillRect((x0 - 0.05) * sx, H - (y0 + 0.15) * sy, (x1 - x0 + 0.1) * sx, 2);
            g.fillRect((x0 - 0.05) * sx, H - (y1 - 0.1) * sy, (x1 - x0 + 0.1) * sx, 2);
          }
          if (it.maceta) { rect(x0 + 0.05, y0 - 0.12, x1 - 0.05, y0 + 0.08, '#b5552f'); g.fillStyle = '#3f7d34'; for (var fx = x0 + 0.1; fx < x1 - 0.05; fx += 0.12) { g.beginPath(); g.arc(fx * sx, H - (y0 + 0.12) * sy, 0.08 * sx, 0, 7); g.fill(); } g.fillStyle = '#d6334a'; for (var fx2 = x0 + 0.15; fx2 < x1 - 0.05; fx2 += 0.25) { g.beginPath(); g.arc(fx2 * sx, H - (y0 + 0.17) * sy, 0.04 * sx, 0, 7); g.fill(); } }
        }
      });
    });
    t.wrapS = t.wrapT = T.ClampToEdgeWrapping;
    return t;
  }

  // ---------- tejado a dos aguas ----------
  function gableGeo(x0, x1, za, zb, y, h, tile) {
    var zm = (za + zb) / 2, yr = y + h;
    var L = Math.sqrt(h * h + (zm - za) * (zm - za)), w = x1 - x0;
    var pos = [], uv = [];
    function v(x, yy, z, u, vv) { pos.push(x, yy, z); uv.push(u, vv); }
    // faldón delantero
    v(x0, y, za, 0, 0); v(x1, y, za, w / tile, 0); v(x1, yr, zm, w / tile, L / tile);
    v(x0, y, za, 0, 0); v(x1, yr, zm, w / tile, L / tile); v(x0, yr, zm, 0, L / tile);
    // faldón trasero
    v(x1, y, zb, 0, 0); v(x0, y, zb, w / tile, 0); v(x0, yr, zm, w / tile, L / tile);
    v(x1, y, zb, 0, 0); v(x0, yr, zm, w / tile, L / tile); v(x1, yr, zm, 0, L / tile);
    // hastiales
    v(x0, y, za, 0, 0); v(x0, yr, zm, 0.5, 0.5); v(x0, y, zb, 1, 0);
    v(x1, y, zb, 0, 0); v(x1, yr, zm, 0.5, 0.5); v(x1, y, za, 1, 0);
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.addGroup(0, 12, 0); g.addGroup(12, 6, 1);
    g.computeVertexNormals();
    return g;
  }
  var roofMat;
  function roof(x0, x1, zFront, zBack, s, y, h, endColor) {
    var g = gableGeo(x0 - 0.05, x1 + 0.05, zFront + s * 0.45, zBack - s * 0.25, y, h, 1.3);
    var m = new T.Mesh(g, [roofMat, lam(endColor, null, { side: T.DoubleSide })]);
    m.castShadow = true; m.receiveShadow = true; ROOT.add(m);
    // alero / cornisa
    boxE(x0, x1, y - 0.18, y + 0.02, zFront, zFront + s * 0.32, MAT.cornice);
  }

  // ---------- balcón 3D ----------
  function balcony(xc, zFront, s, y, w) {
    var d = 0.55;
    ibE('slab', xc - w / 2 - 0.1, xc + w / 2 + 0.1, y - 0.1, y + 0.02, zFront, zFront + s * d);
    var zf = zFront + s * d;
    ib('iron', xc, y + 0.95, zf, w + 0.04, 0.04, 0.04);
    ib('iron', xc, y + 0.12, zf, w + 0.04, 0.03, 0.03);
    for (var x = xc - w / 2; x <= xc + w / 2 + 0.001; x += 0.12) ib('iron', x, y + 0.5, zf, 0.018, 0.9, 0.018);
    [-1, 1].forEach(function (k) {
      var xs = xc + k * w / 2;
      ib('iron', xs, y + 0.95, zFront + s * d / 2, 0.04, 0.04, d);
      for (var z = 0.12; z < d; z += 0.12) ib('iron', xs, y + 0.5, zFront + s * z, 0.018, 0.9, 0.018);
    });
    if (rnd() < 0.6) { // macetas
      var px = xc + (rnd() - 0.5) * (w - 0.4);
      ib('pot', px, y + 0.12, zFront + s * 0.3, 0.22, 0.2, 0.22);
      ib('leaf', px, y + 0.32, zFront + s * 0.3, 0.2, 0.18, 0.2);
      if (rnd() < 0.5) ib('flower', px, y + 0.42, zFront + s * 0.3, 0.09, 0.09, 0.09);
    }
  }

  // ---------- edificio de relleno (no visitable) ----------
  var PALETTE = ['#f3e3c3', '#efd9b4', '#f6efe2', '#e8c9a6', '#f1e6d0', '#dfe6d8', '#f0d8c8', '#e9dcc0', '#f5f0e6', '#e6d3b3'];
  function filler(x0, x1, front, s, depth, floors, color) {
    var H = floors * 3 + 0.5, w = x1 - x0, zb = front - s * depth;
    var ncol = Math.max(1, Math.round(w / 2.7)), cw = w / ncol;
    var items = [], doorCol = (rnd() * ncol) | 0;
    var balc = [];
    for (var i = 0; i < ncol; i++) {
      var c = cw * (i + 0.5);
      if (i === doorCol) items.push({ t: 'puerta', x0: c - 0.55, x1: c + 0.55, y0: 0, y1: 2.35, col: pick(['#5a3b22', '#3b4f2a', '#6b2a1d', '#2f3d55']) });
      else items.push({ t: 'ventana', x0: c - 0.55, x1: c + 0.55, y0: 0.9, y1: 2.15, reja: true });
      for (var f = 1; f < floors; f++) {
        if (rnd() < 0.65) { items.push({ t: 'balconera', x0: c - 0.5, x1: c + 0.5, y0: f * 3 + 0.15, y1: f * 3 + 2.4 }); balc.push([c, f * 3 + 0.15]); }
        else items.push({ t: 'ventana', x0: c - 0.5, x1: c + 0.5, y0: f * 3 + 0.9, y1: f * 3 + 2.3, maceta: rnd() < 0.5 });
      }
    }
    var bands = []; for (var b = 1; b < floors; b++) bands.push(b * 3);
    var tex = paintFacade(w, H, color, items, { zocalo: 0.8, bands: bands, cornice: true, ppm: 30 });
    var side = lam(color);
    var arr = [side, side, side, side, side, side];
    arr[s > 0 ? 4 : 5] = lam(0xffffff, tex);
    boxE(x0, x1, 0, H, Math.min(front, zb), Math.max(front, zb), arr);
    balc.forEach(function (bc) { balcony(s > 0 ? x0 + bc[0] : x1 - bc[0], front, s, bc[1], 1.2); });
    if (rnd() < 0.75) roof(x0, x1, front, zb, s, H, 1.4 + rnd() * 0.5, color);
    else { // azotea con pretil
      boxE(x0, x1, H, H + 0.6, front - s * 0.25, front, lam(shade(color, -0.05)));
      boxE(x0, x1, H - 0.15, H + 0.02, front, front + s * 0.25, MAT.cornice);
    }
    col(x0, x1, front, zb);
  }

  // ---------- coche aparcado ----------
  var CAR_COLORS = ['#b3261e', '#e8e6e1', '#1f3f7a', '#2d2d2d', '#7c8a91', '#c9a227', '#2e6b4f', '#8c1c3a'];
  function car(x, z, ry, color, y, parent) {
    y = y || 0;
    var g = new T.Group(); g.position.set(x, y, z); g.rotation.y = ry;
    var paint = std(color, 0.35, 0.3);
    var b = new T.Mesh(new T.BoxGeometry(4.1, 0.62, 1.74), paint); b.position.y = 0.58; b.castShadow = true; g.add(b);
    var hood = new T.Mesh(new T.BoxGeometry(1.0, 0.1, 1.7), paint); hood.position.set(1.45, 0.92, 0); g.add(hood);
    var glass = std('#1c2833', 0.15, 0.6);
    var cab = new T.Mesh(new T.BoxGeometry(2.1, 0.55, 1.56), glass); cab.position.set(-0.25, 1.16, 0); cab.castShadow = true; g.add(cab);
    var top = new T.Mesh(new T.BoxGeometry(1.8, 0.07, 1.5), paint); top.position.set(-0.3, 1.46, 0); g.add(top);
    var pil = new T.Mesh(new T.BoxGeometry(0.1, 0.55, 1.58), paint); pil.position.set(-0.25, 1.16, 0); g.add(pil);
    var dark = lam('#222');
    var bf = new T.Mesh(new T.BoxGeometry(0.12, 0.22, 1.76), dark); bf.position.set(2.06, 0.38, 0); g.add(bf);
    var br = bf.clone(); br.position.x = -2.06; g.add(br);
    var hl = lam('#fff6d0', null, { emissive: '#665c30' });
    var tl = lam('#c0141c', null, { emissive: '#400' });
    [-0.62, 0.62].forEach(function (zz) {
      var h1 = new T.Mesh(new T.BoxGeometry(0.05, 0.12, 0.32), hl); h1.position.set(2.06, 0.72, zz); g.add(h1);
      var t1 = new T.Mesh(new T.BoxGeometry(0.05, 0.12, 0.3), tl); t1.position.set(-2.06, 0.74, zz); g.add(t1);
    });
    (parent || ROOT).add(g);
    var c = Math.cos(ry), s = Math.sin(ry);
    [[1.3, 0.82], [1.3, -0.82], [-1.3, 0.82], [-1.3, -0.82]].forEach(function (p) {
      var wx = x + p[0] * c + p[1] * s, wz = z - p[0] * s + p[1] * c;
      ib('wheel', wx, y + 0.33, wz, 0.66, 0.22, 0.66, ry, PI / 2);
      ib('hub', wx + (p[1] * s) * 0.15, y + 0.33, wz + (p[1] * c) * 0.15, 0.36, 0.2, 0.36, ry, PI / 2);
    });
    return g;
  }

  // ---------- Props con salvaguarda ----------
  function noop() {}
  function marker(name) {
    var cfg = {
      cuadro: [0.45, 0.35, 0.12, '#9aa0a6'], enchufe: [0.08, 0.08, 0.03, '#ffffff'], interruptor: [0.08, 0.08, 0.03, '#f0f0f0'],
      lampara: [0.18, 0.18, 0.18, '#ffd23f'], farola: [0.15, 5, 0.15, '#25402f'], furgoneta: [2.0, 2.2, 5.0, '#ffffff'], persona: [0.5, 1.7, 0.3, '#888']
    }[name] || [0.3, 0.3, 0.3, '#f0f'];
    var g = new T.Group();
    var m = new T.Mesh(new T.BoxGeometry(cfg[0], cfg[1], cfg[2]), lam(cfg[3]));
    if (name === 'lampara') m.position.y = -0.6;
    else if (name === 'cuadro' || name === 'enchufe' || name === 'interruptor') m.position.z = cfg[2] / 2;
    else m.position.y = cfg[1] / 2;
    g.add(m);
    return g;
  }
  function prop(name, arg) {
    var o = null;
    try { if (window.Props && typeof window.Props[name] === 'function') o = window.Props[name](arg); }
    catch (e) { console.warn('[World] Props.' + name + ' falló:', e); o = null; }
    if (!o) o = marker(name);
    var u = o.userData || (o.userData = {});
    if (typeof u.setOn !== 'function') u.setOn = noop;
    if (typeof u.setBroken !== 'function') u.setBroken = noop;
    if (typeof u.setBreakers !== 'function') u.setBreakers = noop;
    return o;
  }

  var MAT = {};
  var SPOTS = [];
  function spot(id, kind, label, house, obj, y, dx, dz) {
    var p = new T.Vector3(); obj.updateMatrixWorld(true); obj.getWorldPosition(p);
    SPOTS.push({ id: id, kind: kind, label: label, house: house, x: p.x + (dx || 0), y: y != null ? y : p.y, z: p.z + (dz || 0), obj: obj });
  }
  function place(obj, x, y, z, ry) { obj.position.set(x, y, z); obj.rotation.y = ry || 0; ROOT.add(obj); obj.traverse(function (c) { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } }); return obj; }

  // ---------- casa visitable ----------
  var WT = 0.25, HG = 3.0, CEIL = 2.8, FLOOR = 0.12;
  function house(o) {
    var x0 = o.x0, x1 = o.x1, zf = o.zf, zb = o.zb, H = o.H;
    var ext = plasterMat(o.color), inn = o.intMat;
    var facM = [ext, ext, ext, ext, ext, inn];
    var holes = [{ a: o.doorX - 0.6, b: o.doorX + 0.6, y0: 0, y1: 2.25, door: true }];
    o.wins.forEach(function (c) { holes.push({ a: c - o.winW / 2, b: c + o.winW / 2, y0: 0.9, y1: 2.2, c: c }); });
    holes.sort(function (p, q) { return p.a - q.a; });
    var x = x0;
    holes.forEach(function (h) {
      if (h.a > x) boxE(x, h.a, 0, HG, zf - WT, zf, facM, { tile: 2.2 });
      if (h.y0 > 0) boxE(h.a, h.b, 0, h.y0, zf - WT, zf, facM, { tile: 2.2 });
      boxE(h.a, h.b, h.y1, HG, zf - WT, zf, facM, { tile: 2.2 });
      x = h.b;
    });
    if (x < x1) boxE(x, x1, 0, HG, zf - WT, zf, facM, { tile: 2.2 });
    var door = holes.filter(function (h) { return h.door; })[0];
    col(x0, door.a, zf - WT, zf); col(door.b, x1, zf - WT, zf);
    // ventanas: cristal, marco, reja/persiana
    holes.forEach(function (h) {
      if (h.door) return;
      var gl = new T.Mesh(new T.PlaneGeometry(h.b - h.a, h.y1 - h.y0), MAT.glass);
      gl.position.set((h.a + h.b) / 2, (h.y0 + h.y1) / 2, zf - WT / 2); gl.castShadow = false; ROOT.add(gl);
      var fk = o.frameKey || 'frameW', zc = zf - WT / 2;
      ibE(fk, h.a, h.b, h.y1 - 0.06, h.y1, zc - 0.04, zc + 0.04);
      ibE(fk, h.a, h.b, h.y0, h.y0 + 0.06, zc - 0.04, zc + 0.04);
      ibE(fk, h.a, h.a + 0.06, h.y0, h.y1, zc - 0.04, zc + 0.04);
      ibE(fk, h.b - 0.06, h.b, h.y0, h.y1, zc - 0.04, zc + 0.04);
      ibE(fk, (h.a + h.b) / 2 - 0.03, (h.a + h.b) / 2 + 0.03, h.y0, h.y1, zc - 0.04, zc + 0.04);
      ibE('sill', h.a - 0.08, h.b + 0.08, h.y0 - 0.06, h.y0, zf, zf + 0.12);
      if (o.rejas) {
        for (var bx = h.a + 0.06; bx < h.b; bx += 0.12) ib('iron', bx, (h.y0 + h.y1) / 2, zf + 0.09, 0.018, h.y1 - h.y0 + 0.1, 0.018);
        ib('iron', (h.a + h.b) / 2, h.y0 + 0.12, zf + 0.09, h.b - h.a + 0.06, 0.025, 0.025);
        ib('iron', (h.a + h.b) / 2, h.y1 - 0.1, zf + 0.09, h.b - h.a + 0.06, 0.025, 0.025);
      }
      if (o.persiana) {
        var pm = boxE(h.a + 0.02, h.b - 0.02, h.y1 - 0.45, h.y1, zf - 0.05, zf - 0.02, MAT.persiana, { cast: false });
        pm.material = MAT.persiana;
      }
    });
    // zócalo exterior
    var zocM = o.zocMat || MAT.stone, zh = o.zocH || 0.85;
    x = x0;
    holes.filter(function (h) { return h.door; }).forEach(function (h) {
      boxE(x, h.a, 0, zh, zf, zf + 0.04, zocM, { tile: 1.2 }); x = h.b;
    });
    boxE(x, x1, 0, zh, zf, zf + 0.04, zocM, { tile: 1.2 });
    // umbral y hoja abierta de la puerta
    boxE(door.a, door.b, 0, FLOOR + 0.02, zf - WT, zf + 0.06, MAT.stoneStep, { tile: 1 });
    var leaf = boxE(door.a + 0.01, door.a + 0.06, FLOOR, 2.22, zf - WT - 1.12, zf - WT - 0.02, MAT.doorWood, { cast: true });
    ibE('frameD', door.a - 0.08, door.b + 0.08, 2.25, 2.35, zf, zf + 0.05);
    ibE('frameD', door.a - 0.08, door.a, 0, 2.35, zf, zf + 0.05);
    ibE('frameD', door.b, door.b + 0.08, 0, 2.35, zf, zf + 0.05);
    // impostas
    boxE(x0, x1, HG - 0.08, HG + 0.08, zf, zf + 0.1, MAT.cornice);
    // planta alta pintada
    var up = [];
    (o.upper || []).forEach(function (u) {
      if (u.balc) { up.push({ t: 'balconera', x0: u.x - x0 - 0.55, x1: u.x - x0 + 0.55, y0: 0.3, y1: 2.6 }); balcony(u.x, zf, 1, HG + 0.3, 1.4); }
      else up.push({ t: 'ventana', x0: u.x - x0 - 0.5, x1: u.x - x0 + 0.5, y0: 1.0, y1: 2.4, maceta: true });
    });
    var upTex = paintFacade(x1 - x0, H - HG, o.color, up, { cornice: true, ppm: 48 });
    boxE(x0, x1, HG, H, zf - WT, zf, [ext, ext, ext, ext, lam(0xffffff, upTex), inn]);
    // paredes laterales y trasera
    boxE(x0, x0 + WT, 0, H, zb, zf - WT, [inn, ext, ext, ext, ext, ext], { tile: 2.2 });
    boxE(x1 - WT, x1, 0, H, zb, zf - WT, [ext, inn, ext, ext, ext, ext], { tile: 2.2 });
    boxE(x0 + WT, x1 - WT, 0, H, zb, zb + WT, [ext, ext, ext, ext, inn, ext], { tile: 2.2 });
    col(x0, x0 + WT, zb, zf); col(x1 - WT, x1, zb, zf); col(x0, x1, zb, zb + WT);
    // suelo y techo interior
    boxE(x0 + WT, x1 - WT, 0, FLOOR, zb + WT, zf - WT, o.floorMat, { cast: false });
    boxE(x0 + WT, x1 - WT, CEIL, HG, zb + WT, zf - WT, MAT.ceiling, { cast: true });
    // rodapié
    ibE('skirt', x0 + WT, x1 - WT, FLOOR, FLOOR + 0.08, zb + WT, zb + WT + 0.015);
    ibE('skirt', x0 + WT, x0 + WT + 0.015, FLOOR, FLOOR + 0.08, zb + WT, zf - WT);
    ibE('skirt', x1 - WT - 0.015, x1 - WT, FLOOR, FLOOR + 0.08, zb + WT, zf - WT);
    // tejado
    roof(x0, x1, zf, zb, 1, H, 1.6, o.color);
    // luz de relleno interior (sin sombras)
    var fill = new T.PointLight(0xfff0dc, 0.35, 11, 1.5);
    fill.position.set((x0 + x1) / 2, 2.5, (zf + zb) / 2); ROOT.add(fill);
    FILLS.push(fill);
    return { inner: { x0: x0 + WT, x1: x1 - WT, z0: zb + WT, z1: zf - WT } };
  }
  var FILLS = [];

  // =====================================================================
  function build(scene) {
    seed = 20261217; COL = []; SPOTS = []; FILLS = []; IB = {};
    ROOT = new T.Group(); ROOT.name = 'Mundo_SanRamon'; scene.add(ROOT);

    // ---- materiales ----
    roofMat = lam(0xffffff, texRoof(), { side: T.DoubleSide });
    MAT.cornice = lam('#f4efe4');
    MAT.glass = new T.MeshStandardMaterial({ color: '#9cc3d8', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.28, side: T.DoubleSide, depthWrite: false });
    MAT.stone = lam(0xffffff, texStone()); MAT.stone.userData.tile = 1.2;
    MAT.stoneStep = lam('#a59d90');
    MAT.azulejo = lam(0xffffff, texAzulejo()); MAT.azulejo.userData.tile = 0.6;
    MAT.persiana = lam(0xffffff, texSlats('#d8c9a3'));
    MAT.doorWood = lam(0xffffff, texWood('#7a5230')); MAT.doorWood.userData.tile = 1;
    MAT.wood = lam(0xffffff, texWood('#8a5d34')); MAT.wood.userData.tile = 1;
    MAT.woodLight = lam(0xffffff, texWood('#b88a55')); MAT.woodLight.userData.tile = 1;
    MAT.ceiling = lam('#f7f5ef');
    var asph = lam(0xffffff, texAsphalt()); asph.userData.tile = 5;
    var walk = lam(0xffffff, texSidewalk()); walk.userData.tile = 1.3;
    var granite = lam('#a8a49c');

    defInst('iron', new T.BoxGeometry(1, 1, 1), lam('#1e1f21'));
    defInst('slab', new T.BoxGeometry(1, 1, 1), lam('#e5dccb'));
    defInst('frameW', new T.BoxGeometry(1, 1, 1), lam('#f3f2ec'), false);
    defInst('frameWood', new T.BoxGeometry(1, 1, 1), lam('#6b4426'), false);
    defInst('frameD', new T.BoxGeometry(1, 1, 1), lam('#f0ebe0'), false);
    defInst('sill', new T.BoxGeometry(1, 1, 1), lam('#d9d2c4'));
    defInst('skirt', new T.BoxGeometry(1, 1, 1), lam('#6b5440'), false);
    defInst('paint', new T.BoxGeometry(1, 1, 1), lam('#f2f2ec'), false);
    defInst('curb', new T.BoxGeometry(1, 1, 1), granite);
    defInst('pot', new T.CylinderGeometry(0.5, 0.38, 1, 10), lam('#b5552f'));
    defInst('leaf', new T.IcosahedronGeometry(1, 1), std('#3f7d34', 0.9, 0, { flatShading: true }));
    defInst('foliage', new T.IcosahedronGeometry(1, 1), std('#4f8a3a', 0.9, 0, { flatShading: true }));
    defInst('foliage2', new T.IcosahedronGeometry(1, 1), std('#3c7230', 0.9, 0, { flatShading: true }));
    defInst('flower', new T.IcosahedronGeometry(1, 0), lam('#d6334a'), false);
    defInst('trunk', new T.CylinderGeometry(0.4, 0.5, 1, 8), lam('#6e5640'));
    defInst('soil', new T.BoxGeometry(1, 1, 1), lam('#4a3826'), false);
    defInst('wheel', new T.CylinderGeometry(0.5, 0.5, 1, 14), lam('#1a1a1a'));
    defInst('hub', new T.CylinderGeometry(0.5, 0.5, 1, 10), std('#b8bcc2', 0.3, 0.8), false);
    defInst('tire', new T.CylinderGeometry(0.5, 0.5, 1, 14), lam('#202020'));
    defInst('benchWood', new T.BoxGeometry(1, 1, 1), lam(0xffffff, texWood('#9a6a3a')));
    defInst('dark', new T.BoxGeometry(1, 1, 1), lam('#2b2d30'));
    defInst('chrome', new T.CylinderGeometry(0.5, 0.5, 1, 12), std('#c9ced4', 0.25, 0.9));
    defInst('seat', new T.CylinderGeometry(0.5, 0.5, 1, 14), lam('#7a2a1e'));
    defInst('woodBox', new T.BoxGeometry(1, 1, 1), lam(0xffffff, texWood('#8a5d34')));
    defInst('bollard', new T.CylinderGeometry(0.5, 0.5, 1, 10), lam('#2b3a33'));
    defInst('valla', new T.PlaneGeometry(1, 1), lam(0xffffff, texFence(), { transparent: true, alphaTest: 0.4, side: T.DoubleSide }));
    defInst('barRed', new T.BoxGeometry(1, 1, 1), lam('#c62828'));
    defInst('barWhite', new T.BoxGeometry(1, 1, 1), lam('#f4f4f4'));

    // ---- cielo, niebla y luces ----
    var skyDay = texSky(false), skyNight = texSky(true);
    var skyMat = new T.MeshBasicMaterial({ map: skyDay, side: T.BackSide, fog: false, depthWrite: false });
    var sky = new T.Mesh(new T.SphereGeometry(400, 32, 16), skyMat);
    sky.frustumCulled = false; sky.renderOrder = -10;
    sky.onBeforeRender = function (r, s, cam) { sky.position.copy(cam.position); sky.updateMatrixWorld(); };
    ROOT.add(sky);
    scene.background = new T.Color('#a9d0f0');
    scene.fog = new T.Fog('#cfe2ef', 45, 150);

    var hemi = new T.HemisphereLight('#cfe6ff', '#8a7a62', 0.62); ROOT.add(hemi);
    var amb = new T.AmbientLight('#ffffff', 0.12); ROOT.add(amb);
    var sun = new T.DirectionalLight('#fff1d6', 0.95);
    sun.position.set(14, 26, 24); sun.target.position.set(0, 0, -4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    var sc = sun.shadow.camera; sc.left = -42; sc.right = 42; sc.top = 32; sc.bottom = -32; sc.near = 1; sc.far = 90;
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
    ROOT.add(sun); ROOT.add(sun.target);

    // ---- suelo: calzada, aceras, bordillos ----
    boxE(-60, 60, -0.06, 0, -4, 4, asph, { cast: false });
    boxE(-60, 60, -0.2, -0.02, -40, 40, lam('#6f6a60'), { cast: false });
    boxE(-60, 60, 0, FLOOR, -7.0, -4.15, walk, { cast: false });
    boxE(-60, 60, 0, FLOOR, 4.15, 7.0, walk, { cast: false });
    ibE('curb', -60, 60, 0, 0.15, -4.15, -3.97);
    ibE('curb', -60, 60, 0, 0.15, 3.97, 4.15);
    // línea discontinua central y líneas de aparcamiento
    for (var dx = -58; dx < 58; dx += 4.5) ib('paint', dx, 0.004, 0, 2.5, 0.01, 0.12);
    ibE('paint', -60, 60, 0, 0.008, -1.82, -1.72);
    ibE('paint', -60, 60, 0, 0.008, 1.72, 1.82);
    // paso de cebra (x 3..6)
    for (var zz = -3.4; zz <= 3.41; zz += 0.85) ib('paint', 4.5, 0.006, zz, 3.0, 0.012, 0.45);
    // bolardos junto al paso
    [2.6, 6.4].forEach(function (bx) { [-4.4, 4.4].forEach(function (bz) { ib('bollard', bx, 0.55, bz, 0.13, 0.9, 0.13); }); });

    // ---- edificios de relleno (norte: z<-7 / sur: z>7) ----
    var north = [[-60, -50], [-50, -42], [-42, -33], [-33, -22], [-12, -5], [5, 12], [22, 31], [31, 40], [40, 50], [50, 60]];
    north.forEach(function (r) { filler(r[0], r[1], -7, 1, 10, 2 + ((rnd() * 3) | 0), pick(PALETTE)); });
    var southCuts = [-60, -51, -43, -34, -26, -18, -9, -1, 8, 16, 25, 34, 43, 52, 60];
    for (var i = 0; i < southCuts.length - 1; i++) filler(southCuts[i], southCuts[i + 1], 7, -1, 10, 2 + ((rnd() * 3) | 0), pick(PALETTE));

    // ---- CASA 1 · Doña Carmen (x -22..-12) ----
    var intC1 = lam(0xffffff, plasterMat('#f1e7d2').map); intC1.userData.tile = 2.2;
    MAT.floorC1 = lam(0xffffff, texChecker('#e4d6bb', '#b08f6a', 4)); MAT.floorC1.userData.tile = 1.6;
    house({ x0: -22, x1: -12, zf: -7, zb: -15, H: 6.4, color: '#f2dca6', intMat: intC1, floorMat: MAT.floorC1,
      doorX: -19.5, wins: [-16.0, -13.6], winW: 1.3, rejas: true, persiana: true,
      upper: [{ x: -19.5, balc: true }, { x: -16.0, balc: true }, { x: -13.6, balc: false }] });
    // salón
    var sofaM = lam('#5f8a6a'), sofaD = lam('#4c7357');
    boxE(-21.72, -20.85, FLOOR, 0.55, -12.1, -9.9, sofaM, { cast: false });
    boxE(-21.75, -21.45, 0.55, 1.05, -12.1, -9.9, sofaD, { cast: false });
    boxE(-21.72, -20.8, 0.55, 0.75, -12.25, -12.0, sofaD, { cast: false });
    boxE(-21.72, -20.8, 0.55, 0.75, -10.0, -9.75, sofaD, { cast: false });
    boxE(-21.4, -20.95, 0.55, 0.85, -11.9, -11.1, lam('#e8d9b5'), { cast: false });
    boxE(-21.4, -20.95, 0.55, 0.85, -10.9, -10.1, lam('#c9534a'), { cast: false });
    col(-21.75, -20.8, -12.25, -9.75);
    var rug = new T.Mesh(new T.PlaneGeometry(3.2, 2.4), lam(0xffffff, texRug()));
    rug.rotation.x = -PI / 2; rug.position.set(-18.9, FLOOR + 0.005, -11); rug.receiveShadow = true; ROOT.add(rug);
    boxE(-19.6, -18.5, 0.44, 0.5, -11.5, -10.5, MAT.wood, { cast: false });
    [[-19.5, -11.4], [-18.6, -11.4], [-19.5, -10.6], [-18.6, -10.6]].forEach(function (p) { ib('woodBox', p[0], 0.28, p[1], 0.05, 0.32, 0.05); });
    col(-19.6, -18.5, -11.5, -10.5);
    // mueble y tele (pared este)
    boxE(-12.75, -12.25, FLOOR, 0.62, -11.8, -10.2, MAT.wood, { cast: false });
    col(-12.8, -12.25, -11.8, -10.2);
    boxE(-12.55, -12.45, 0.68, 1.3, -11.5, -10.5, lam('#141414'), { cast: false });
    boxE(-12.62, -12.38, 0.62, 0.68, -11.1, -10.9, lam('#141414'), { cast: false });
    var tv = new T.Mesh(new T.PlaneGeometry(0.94, 0.56), lam(0xffffff, texTV(), { emissive: '#222' }));
    tv.position.set(-12.56, 0.99, -11); tv.rotation.y = -PI / 2; ROOT.add(tv);
    // comedor
    boxE(-16.3, -14.3, 0.74, 0.79, -14.2, -13.1, MAT.woodLight, { cast: false });
    [[-16.2, -14.1], [-14.4, -14.1], [-16.2, -13.2], [-14.4, -13.2]].forEach(function (p) { ib('woodBox', p[0], 0.43, p[1], 0.06, 0.62, 0.06); });
    col(-16.3, -14.3, -14.2, -13.1);
    [[-15.8, -12.75, 0], [-14.8, -12.75, 0]].forEach(function (p) {
      boxE(p[0] - 0.22, p[0] + 0.22, 0.45, 0.5, p[1] - 0.22, p[1] + 0.22, MAT.woodLight, { cast: false });
      boxE(p[0] - 0.22, p[0] + 0.22, 0.5, 0.95, p[1] + 0.18, p[1] + 0.22, MAT.woodLight, { cast: false });
      [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]].forEach(function (q) { ib('woodBox', p[0] + q[0], 0.28, p[1] + q[1], 0.04, 0.34, 0.04); });
    });
    // aparador con vitrina
    boxE(-20.2, -18.4, FLOOR, 0.95, -14.75, -14.3, MAT.wood, { cast: false });
    boxE(-20.1, -18.5, 0.95, 1.9, -14.75, -14.45, MAT.wood, { cast: false });
    var vit = new T.Mesh(new T.PlaneGeometry(1.5, 0.85), MAT.glass); vit.position.set(-19.3, 1.42, -14.44); ROOT.add(vit);
    col(-20.2, -18.4, -14.75, -14.3);
    var pic = new T.Mesh(new T.PlaneGeometry(1.2, 0.75), lam(0xffffff, texPainting()));
    pic.position.set(-21.74, 1.65, -11); pic.rotation.y = PI / 2; ROOT.add(pic);
    ib('pot', -21.4, 0.32, -14.4, 0.4, 0.4, 0.4); ib('leaf', -21.4, 0.85, -14.4, 0.35, 0.5, 0.35);
    // ---- spots casa 1 ----
    var c1cuadro = place(prop('cuadro'), -21.0, 1.6, -7.25, PI);
    spot('c1_cuadro', 'cuadro', 'Cuadro eléctrico de Doña Carmen', 'casa1', c1cuadro, 1.6);
    var c1int = place(prop('interruptor'), -18.45, 1.1, -7.25, PI);
    spot('c1_interruptor', 'interruptor', 'Interruptor del salón', 'casa1', c1int, 1.1);
    var c1lamp = place(prop('lampara'), -17.6, CEIL, -11.0, 0);
    spot('c1_lampara', 'lampara', 'Lámpara del salón', 'casa1', c1lamp, 2.3);
    var c1ench = place(prop('enchufe'), -12.25, 0.3, -12.3, -PI / 2);
    spot('c1_enchufe', 'enchufe', 'Enchufe del salón', 'casa1', c1ench, 0.3);
    var carmen = place(prop('persona', '#7a4e8c'), -16.6, FLOOR, -9.3, Math.atan2(-2.9, 2.3));
    spot('vecino_carmen', 'persona', 'Doña Carmen', 'casa1', carmen, 1.2);

    // ---- CASA 2 · Bar Paco (x -5..5) ----
    var intC2 = lam(0xffffff, plasterMat('#f3ead6').map); intC2.userData.tile = 2.2;
    MAT.floorC2 = lam(0xffffff, texChecker('#ece9e2', '#3b3b3b', 4)); MAT.floorC2.userData.tile = 1.4;
    house({ x0: -5, x1: 5, zf: -7, zb: -15, H: 6.6, color: '#f6f3ec', intMat: intC2, floorMat: MAT.floorC2,
      doorX: 0, wins: [-3.1, 3.1], winW: 2.3, frameKey: 'frameWood', zocMat: MAT.azulejo, zocH: 1.0,
      upper: [{ x: -3.4, balc: true }, { x: 0, balc: false }, { x: 3.4, balc: true }] });
    // zócalo de azulejo interior
    boxE(-4.75, -4.73, FLOOR, 1.2, -14.75, -7.25, MAT.azulejo, { cast: false });
    boxE(4.73, 4.75, FLOOR, 1.2, -14.75, -7.25, MAT.azulejo, { cast: false });
    // cartel BAR PACO
    var sign = texSign([{ text: 'BAR PACO', font: 'bold 120px Impact, Arial Black, sans-serif', y: 0.45, color: '#b3261e' },
      { text: 'Cafés · Tapas · Menú del día', font: 'italic 40px Georgia, serif', y: 0.82, color: '#2b2b2b' }], '#f4ead0', '#b3261e', 1024, 256);
    boxE(-2.3, 2.3, 2.38, 2.95, -6.98, -6.88, [lam('#7a1a14'), lam('#7a1a14'), lam('#7a1a14'), lam('#7a1a14'), lam(0xffffff, sign, { emissive: '#3a2a10' }), lam('#7a1a14')]);
    // toldos
    var toldoT = canvasTex(128, 64, function (g, w, h) { for (var k = 0; k < 8; k++) { g.fillStyle = k % 2 ? '#f4f4ee' : '#2e7d4f'; g.fillRect(k * 16, 0, 16, h); } });
    var toldoM = lam(0xffffff, toldoT, { side: T.DoubleSide });
    [-3.1, 3.1].forEach(function (c) {
      var tm = new T.Mesh(new T.BoxGeometry(2.6, 0.03, 1.0), toldoM);
      tm.position.set(c, 2.55, -6.55); tm.rotation.x = 0.45; tm.castShadow = true; ROOT.add(tm);
    });
    // barra
    var barFront = lam(0xffffff, texWood('#6a3f22')); barFront.userData.tile = 1;
    boxE(-2.4, 4.75, FLOOR, 1.08, -12.4, -11.8, barFront, { cast: false });
    boxE(-2.5, 4.75, 1.08, 1.14, -12.5, -11.7, std('#d9d4cc', 0.35, 0.1), { cast: false });
    ib('chrome', 1.2, 0.3, -11.68, 0.05, 7.1, 0.05, 0, PI / 2);
    IB.chrome.list[IB.chrome.list.length - 1] = [1.17, 0.3, -11.68, 0.05, 7.15, 0.05, PI / 2, PI / 2];
    col(-2.5, 4.75, -12.5, -11.7);
    for (var tx = -1.6; tx <= 4.2; tx += 1.15) {
      ib('seat', tx, 0.78, -11.25, 0.36, 0.08, 0.36);
      ib('chrome', tx, 0.45, -11.25, 0.05, 0.66, 0.05);
      ib('chrome', tx, FLOOR + 0.01, -11.25, 0.34, 0.02, 0.34);
    }
    // mostrador trasero, cafetera y botellero
    boxE(-2.0, 4.75, FLOOR, 0.9, -14.75, -14.15, barFront, { cast: false });
    boxE(-2.0, 4.75, 0.9, 0.95, -14.75, -14.1, std('#d9d4cc', 0.35, 0.1), { cast: false });
    col(-2.0, 4.75, -14.75, -14.1);
    var cafM = std('#c6cbd1', 0.25, 0.85), cafR = std('#9e1b1b', 0.4, 0.3);
    boxE(0.35, 1.25, 0.95, 1.45, -14.7, -14.25, cafM, { cast: false });
    boxE(0.35, 1.25, 1.45, 1.52, -14.7, -14.25, cafR, { cast: false });
    [0.55, 1.05].forEach(function (cx) { ib('chrome', cx, 1.08, -14.2, 0.1, 0.1, 0.1); ib('dark', cx, 1.0, -14.15, 0.05, 0.12, 0.03); });
    boxE(-0.5, 0.1, 0.95, 1.05, -14.6, -14.3, lam('#f4f4f4'), { cast: false });
    var bott = new T.Mesh(new T.PlaneGeometry(6.4, 1.3), lam(0xffffff, texBottles()));
    bott.position.set(1.4, 2.05, -14.74); ROOT.add(bott);
    boxE(-1.8, 4.6, 1.38, 1.42, -14.75, -14.5, MAT.wood, { cast: false });
    boxE(-1.8, 4.6, 2.0, 2.04, -14.75, -14.5, MAT.wood, { cast: false });
    // jamón colgado
    var jam = new T.Mesh(new T.ConeGeometry(0.12, 0.6, 8), lam('#8a3b22'));
    jam.position.set(4.1, 2.35, -12.1); jam.rotation.z = PI; ROOT.add(jam);
    // pizarra y tele
    var piz = new T.Mesh(new T.PlaneGeometry(0.8, 1.0), lam(0xffffff, texPizarra()));
    piz.position.set(4.74, 1.6, -9.6); piz.rotation.y = -PI / 2; ROOT.add(piz);
    boxE(4.4, 4.75, 2.05, 2.55, -8.4, -7.6, lam('#151515'), { cast: false });
    // mesas redondas
    [[-3.3, -8.9], [3.3, -8.9], [-3.4, -10.4]].forEach(function (p, k) {
      var tm = new T.Mesh(new T.CylinderGeometry(0.4, 0.4, 0.04, 18), std('#e1ddd5', 0.3, 0.05)); tm.position.set(p[0], 0.76, p[1]); ROOT.add(tm);
      ib('chrome', p[0], 0.44, p[1], 0.06, 0.64, 0.06);
      ib('chrome', p[0], FLOOR + 0.01, p[1], 0.45, 0.02, 0.45);
      [-0.62, 0.62].forEach(function (o) {
        ibE('woodBox', p[0] + o - 0.2, p[0] + o + 0.2, 0.45, 0.49, p[1] - 0.2, p[1] + 0.2);
        ibE('woodBox', p[0] + o + (o > 0 ? 0.16 : -0.2), p[0] + o + (o > 0 ? 0.2 : -0.16), 0.49, 0.95, p[1] - 0.2, p[1] + 0.2);
        [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]].forEach(function (q) { ib('dark', p[0] + o + q[0], 0.28, p[1] + q[1], 0.03, 0.34, 0.03); });
      });
      col(p[0] - 0.45, p[0] + 0.45, p[1] - 0.45, p[1] + 0.45);
    });
    // ---- spots casa 2 ----
    var c2cuadro = place(prop('cuadro'), -4.75, 1.6, -13.6, PI / 2);
    spot('c2_cuadro', 'cuadro', 'Cuadro eléctrico del Bar Paco', 'casa2', c2cuadro, 1.6);
    var c2lamp = place(prop('lampara'), 0.8, CEIL, -9.9, 0);
    spot('c2_lampara', 'lampara', 'Lámpara del bar', 'casa2', c2lamp, 2.3);
    var c2ench = place(prop('enchufe'), 1.6, 1.15, -14.75, 0);
    spot('c2_enchufe', 'enchufe', 'Enchufe de la cafetera', 'casa2', c2ench, 1.15);
    var paco = place(prop('persona', '#e9e6df'), 2.4, FLOOR, -13.3, 0);
    spot('vecino_paco', 'persona', 'Paco', 'casa2', paco, 1.2);

    // ---- CASA 3 · Taller de Manolo (x 12..22) ----
    var intC3 = lam('#d8d5cd');
    MAT.floorC3 = lam(0xffffff, texConcrete()); MAT.floorC3.userData.tile = 4;
    house({ x0: 12, x1: 22, zf: -7, zb: -15, H: 6.2, color: '#e9c49a', intMat: intC3, floorMat: MAT.floorC3,
      doorX: 13.4, wins: [21.2], winW: 0.9, rejas: true,
      upper: [{ x: 13.6, balc: false }, { x: 16.9, balc: true }, { x: 20.2, balc: true }] });
    // zócalo interior gris
    boxE(12.25, 12.27, FLOOR, 1.2, -14.75, -7.25, lam('#7d848b'), { cast: false });
    boxE(12.25, 21.75, FLOOR, 1.2, -14.75, -14.73, lam('#7d848b'), { cast: false });
    // persiana metálica y cartel
    var shut = lam(0xffffff, texShutter()); shut.userData.tile = 1;
    boxE(15.0, 20.4, 0, 2.6, -6.97, -6.9, shut);
    boxE(14.9, 20.5, 2.6, 2.75, -6.98, -6.85, lam('#5b6168'));
    var tsign = texSign([{ text: 'TALLER MANOLO', font: 'bold 110px Impact, Arial Black, sans-serif', y: 0.45, color: '#ffffff' },
      { text: 'Mecánica en general · Neumáticos', font: 'bold 40px Arial, sans-serif', y: 0.82, color: '#ffd23f' }], '#1f4f9c', '#ffffff', 1024, 256);
    boxE(14.9, 20.5, 2.78, 3.4, -6.98, -6.86, [lam('#163a73'), lam('#163a73'), lam('#163a73'), lam('#163a73'), lam(0xffffff, tsign, { emissive: '#101a30' }), lam('#163a73')]);
    // coche en el elevador
    var liftM = lam('#c62828');
    [[14.05, -9.6], [14.05, -12.0], [16.55, -9.6], [16.55, -12.0]].forEach(function (p) { boxE(p[0] - 0.12, p[0] + 0.12, FLOOR, 2.1, p[1] - 0.12, p[1] + 0.12, liftM); });
    boxE(14.0, 16.6, 1.3, 1.38, -12.1, -11.9, lam('#333'));
    boxE(14.0, 16.6, 1.3, 1.38, -9.7, -9.5, lam('#333'));
    car(15.3, -10.8, PI / 2, '#2e6b4f', 1.38);
    col(13.9, 16.7, -12.95, -8.65);
    // neumáticos apilados
    for (var k = 0; k < 4; k++) ib('tire', 21.25, FLOOR + 0.12 + k * 0.24, -8.1, 0.66, 0.23, 0.66);
    for (var k2 = 0; k2 < 3; k2++) ib('tire', 21.25, FLOOR + 0.12 + k2 * 0.24, -8.85, 0.66, 0.23, 0.66);
    ib('tire', 20.6, 0.45, -9.3, 0.66, 0.23, 0.66, 0.3, 1.2);
    col(20.8, 21.75, -9.25, -7.7);
    // banco de trabajo
    boxE(17.0, 21.6, 0.86, 0.94, -14.75, -14.05, MAT.woodLight, { cast: false });
    boxE(17.0, 21.6, 0.25, 0.3, -14.7, -14.1, MAT.wood, { cast: false });
    [[17.1, -14.15], [21.5, -14.15], [17.1, -14.65], [21.5, -14.65]].forEach(function (p) { ib('dark', p[0], 0.5, p[1], 0.07, 0.76, 0.07); });
    boxE(17.4, 17.7, 0.94, 1.12, -14.4, -14.15, lam('#3a5f8a')); // tornillo de banco
    col(17.0, 21.6, -14.75, -14.05);
    var peg = new T.Mesh(new T.PlaneGeometry(4.4, 1.05), lam(0xffffff, texPegboard()));
    peg.position.set(19.3, 1.85, -14.74); ROOT.add(peg);
    // armario de herramientas rojo, compresor y bidón
    boxE(15.4, 16.6, FLOOR, 1.05, -14.75, -14.2, std('#b71c1c', 0.45, 0.4));
    for (var d = 0; d < 4; d++) boxE(15.45, 16.55, 0.25 + d * 0.2, 0.27 + d * 0.2, -14.2, -14.18, lam('#ddd'), { cast: false });
    col(15.4, 16.6, -14.75, -14.2);
    var tank = new T.Mesh(new T.CylinderGeometry(0.28, 0.28, 0.9, 16), std('#d32f2f', 0.4, 0.3));
    tank.rotation.x = PI / 2; tank.position.set(21.2, 0.45, -12.8); tank.castShadow = true; ROOT.add(tank);
    boxE(21.0, 21.4, 0.72, 0.95, -13.0, -12.6, lam('#333'));
    col(20.85, 21.75, -13.3, -12.3);
    var drum = new T.Mesh(new T.CylinderGeometry(0.3, 0.3, 0.9, 16), std('#1f5fa8', 0.5, 0.3));
    drum.position.set(12.75, FLOOR + 0.45, -14.25); drum.castShadow = true; ROOT.add(drum);
    col(12.4, 13.1, -14.6, -13.9);
    // ---- spots casa 3 ----
    var c3cuadro = place(prop('cuadro'), 12.25, 1.6, -9.2, PI / 2);
    spot('c3_cuadro', 'cuadro', 'Cuadro eléctrico del taller', 'casa3', c3cuadro, 1.6);
    var c3ench = place(prop('enchufe'), 19.6, 1.1, -14.75, 0);
    spot('c3_enchufe', 'enchufe', 'Enchufe del banco de trabajo', 'casa3', c3ench, 1.1);
    var manolo = place(prop('persona', '#2b4c8c'), 18.6, FLOOR, -10.0, Math.atan2(-5.2, 3));
    spot('vecino_manolo', 'persona', 'Manolo', 'casa3', manolo, 1.2);

    // ---- calle: furgoneta, coches, farolas, árboles, bancos, contenedores ----
    var furgo = place(prop('furgoneta'), -8.0, 0, -2.85, PI / 2);
    col(-10.6, -5.4, -3.95, -1.75);
    SPOTS.push({ id: 'furgo', kind: 'furgoneta', label: 'Furgoneta (puertas traseras)', house: 'calle', x: -10.85, y: 1.0, z: -2.85, obj: furgo });

    [[-17, -2.85, 0], [17.5, -2.85, PI], [-21, 2.85, PI], [-12.5, 2.85, 0], [11, 2.85, PI], [19.5, 2.85, 0], [-35, 2.85, 0], [-38, -2.85, PI], [36, -2.85, 0], [38, 2.85, PI]].forEach(function (c, k) {
      car(c[0], c[1], c[2], CAR_COLORS[k % CAR_COLORS.length]);
      col(c[0] - 2.1, c[0] + 2.1, c[1] - 0.95, c[1] + 0.95);
    });

    [[-25, 'farola1'], [-3.5, 'farola2'], [9, 'farola3'], [24.5, 'farola4']].forEach(function (f, k) {
      var fo = place(prop('farola'), f[0], FLOOR, -4.55, 0);
      col(f[0] - 0.15, f[0] + 0.15, -4.7, -4.4);
      spot(f[1], 'farola', 'Farola ' + (k + 1), 'calle', fo, 1.2);
    });

    // árboles en alcorque (acera sur)
    [-24, -16.5, -7, 8.5, 15, 23.5, -40, 40].forEach(function (tx) {
      var tz = 5.55;
      ibE('soil', tx - 0.55, tx + 0.55, FLOOR - 0.02, FLOOR + 0.005, tz - 0.55, tz + 0.55);
      ibE('curb', tx - 0.62, tx + 0.62, 0, FLOOR + 0.03, tz - 0.62, tz - 0.55);
      ibE('curb', tx - 0.62, tx + 0.62, 0, FLOOR + 0.03, tz + 0.55, tz + 0.62);
      ibE('curb', tx - 0.62, tx - 0.55, 0, FLOOR + 0.03, tz - 0.55, tz + 0.55);
      ibE('curb', tx + 0.55, tx + 0.62, 0, FLOOR + 0.03, tz - 0.55, tz + 0.55);
      var h = 2.6 + rnd() * 0.8;
      ib('trunk', tx, h / 2, tz, 0.26, h, 0.26);
      ib('trunk', tx + 0.25, h - 0.2, tz, 0.12, 0.9, 0.12, 0, -0.6);
      ib('foliage', tx, h + 0.7, tz, 1.5, 1.2, 1.5, rnd() * 3);
      ib('foliage2', tx + 0.7, h + 0.3, tz + 0.3, 1.0, 0.85, 1.0, rnd() * 3);
      ib('foliage', tx - 0.6, h + 0.4, tz - 0.4, 1.05, 0.9, 1.05, rnd() * 3);
      ib('foliage2', tx + 0.1, h + 1.4, tz - 0.1, 0.9, 0.8, 0.9, rnd() * 3);
      col(tx - 0.25, tx + 0.25, tz - 0.25, tz + 0.25);
    });

    // bancos (acera sur, mirando a la calle)
    [-11, 1.5, 19].forEach(function (bx) {
      var bz = 6.35;
      for (var s = 0; s < 3; s++) ibE('benchWood', bx - 0.9, bx + 0.9, 0.46, 0.5, bz - 0.22 + s * 0.15, bz - 0.12 + s * 0.15);
      for (var s2 = 0; s2 < 2; s2++) ibE('benchWood', bx - 0.9, bx + 0.9, 0.62 + s2 * 0.16, 0.72 + s2 * 0.16, bz + 0.24, bz + 0.27);
      [-0.8, 0.8].forEach(function (o) { ibE('iron', bx + o - 0.03, bx + o + 0.03, FLOOR, 0.48, bz - 0.22, bz + 0.25); ibE('iron', bx + o - 0.03, bx + o + 0.03, 0.48, 0.9, bz + 0.24, bz + 0.28); });
      col(bx - 0.95, bx + 0.95, bz - 0.3, bz + 0.35);
    });
    // papeleras
    [[-14, -4.6], [6.8, 4.5], [-20, 4.5]].forEach(function (p) {
      var pp = new T.Mesh(new T.CylinderGeometry(0.22, 0.2, 0.7, 12, 1, true), lam('#2e5e3a', null, { side: T.DoubleSide }));
      pp.position.set(p[0], FLOOR + 0.45, p[1]); pp.castShadow = true; ROOT.add(pp);
      ib('dark', p[0], 0.5, p[1], 0.05, 0.8, 0.05);
    });
    // contenedores de reciclaje (calzada sur, x 23..27)
    [['#2e7d32', 'Vidrio'], ['#f9a825', 'Envases'], ['#1565c0', 'Papel']].forEach(function (c, k) {
      var cx = 23.6 + k * 1.15;
      boxE(cx - 0.5, cx + 0.5, 0.1, 1.45, 2.55, 3.7, std(c[0], 0.6, 0.1));
      boxE(cx - 0.52, cx + 0.52, 1.45, 1.55, 2.5, 3.75, std(shade(c[0], -0.3), 0.6, 0.1));
      ib('wheel', cx - 0.35, 0.08, 2.65, 0.16, 0.06, 0.16, 0, PI / 2);
      ib('wheel', cx + 0.35, 0.08, 2.65, 0.16, 0.06, 0.16, 0, PI / 2);
    });
    col(23.05, 26.95, 2.5, 3.75);

    // ---- cierre del mapa: vallas de obra en x=±27 ----
    [-27, 27].forEach(function (vx) {
      for (var vz = -6.0; vz <= 6.01; vz += 2.0) {
        ib('valla', vx, FLOOR + 1.0, vz, 2.0, 1.8, 1, PI / 2);
        ib('dark', vx, 0.12, vz - 0.95, 0.5, 0.12, 0.2);
        ib('dark', vx, 0.12, vz + 0.95, 0.5, 0.12, 0.2);
      }
      // barreras rojiblancas delante
      for (var bz2 = -3.5; bz2 <= 3.51; bz2 += 1.75) {
        var bxo = vx - Math.sign(vx) * 0.6;
        for (var sgm = 0; sgm < 4; sgm++) ib(sgm % 2 ? 'barWhite' : 'barRed', bxo, 0.7, bz2 - 0.6 + sgm * 0.4 + 0.2, 0.08, 0.22, 0.4);
        ib('dark', bxo, 0.35, bz2 - 0.7, 0.06, 0.7, 0.06);
        ib('dark', bxo, 0.35, bz2 + 0.7, 0.06, 0.7, 0.06);
      }
      var cs = texSign([{ text: 'CALLE CORTADA', font: 'bold 64px Arial, sans-serif', y: 0.38, color: '#111' }, { text: 'POR OBRAS', font: 'bold 56px Arial, sans-serif', y: 0.72, color: '#111' }], '#ffd23f', '#111', 512, 256);
      var sp = new T.Mesh(new T.PlaneGeometry(1.4, 0.7), lam(0xffffff, cs, { side: T.DoubleSide }));
      sp.position.set(vx - Math.sign(vx) * 0.65, 1.45, 0); sp.rotation.y = vx < 0 ? PI / 2 : -PI / 2; ROOT.add(sp);
      col(vx - 0.2, vx + 0.2, -7.5, 7.5);
    });
    // límites duros por si acaso
    col(-60, -27, -20, 20); col(27, 60, -20, 20);
    col(-60, 60, -30, -15); col(-60, 60, 7, 30);

    flushInst();

    // ---- noche ----
    function setNight(on) {
      on = !!on;
      skyMat.map = on ? skyNight : skyDay; skyMat.needsUpdate = true;
      scene.background = new T.Color(on ? '#0a1224' : '#a9d0f0');
      scene.fog.color.set(on ? '#0b1428' : '#cfe2ef');
      scene.fog.near = on ? 18 : 45; scene.fog.far = on ? 90 : 150;
      hemi.intensity = on ? 0.13 : 0.62;
      hemi.color.set(on ? '#5a6f9e' : '#cfe6ff');
      hemi.groundColor.set(on ? '#1a1712' : '#8a7a62');
      amb.intensity = on ? 0.05 : 0.12;
      sun.intensity = on ? 0.12 : 0.95;
      sun.color.set(on ? '#8ea2ff' : '#fff1d6');
      sun.position.set(on ? -10 : 14, on ? 30 : 26, on ? 14 : 24);
      FILLS.forEach(function (f) { f.intensity = on ? 0.12 : 0.35; });
      world.night = on;
    }

    var persons = SPOTS.filter(function (s) { return s.kind === 'persona'; }).map(function (s) { return s.obj; });
    var world = {
      spawn: { x: -12.6, z: -1.0, yaw: -1.15 },
      colliders: COL,
      spots: SPOTS,
      houses: {
        casa1: { nombre: 'Casa de Doña Carmen', door: { x: -19.5, z: -7 } },
        casa2: { nombre: 'Bar Paco', door: { x: 0, z: -7 } },
        casa3: { nombre: 'Taller de Manolo', door: { x: 13.4, z: -7 } }
      },
      bounds: { minX: -27, maxX: 27, minZ: -15, maxZ: 7 },
      setNight: setNight,
      night: false,
      root: ROOT,
      lights: { sun: sun, hemi: hemi, ambient: amb, fills: FILLS },
      update: function (dt, t) {
        t = t != null ? t : performance.now() / 1000;
        persons.forEach(function (p) { if (p.userData && typeof p.userData.animate === 'function') { try { p.userData.animate(t); } catch (e) { } } });
      }
    };
    return world;
  }

  window.World = { build: build };
})();
