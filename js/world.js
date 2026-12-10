/* المُصيِّر: Canvas 2D إيزومتري بإضاءة وظلال وأنسجة مرسومة برمجياً (بدون أي مكتبة خارجية) */
(function () {
  var FW = window.FW, C = FW.CONFIG, G = FW.Game, Grid = FW.Grid, CR = FW.CROPS, HS = C.HOUSE;
  var HW = 32, HH = 16, TW = 64, TH = 32, ELEV = 14, S = 1.5, SS = 2;
  var LD0 = -11, LD1 = 21, RV0 = -16, RV1 = 26, BK0 = -70, BK1 = 80, badges = [], hits = [], bankTrees = [];
  var X0 = C.MIN, X1 = C.MAX + 1, OX = 34, OY = 2, SW = 68, SH = 37;
  var CW = 2200, CH = 1130, COX = 1100, COY = 412;
  var cv, ctx, dpr = 1, VW = 1, VH = 1, cam = { x: 5, z: 5 }, zoom = .6, zoomed = false, cursor = null;
  function fitView() { zoom = clamp(Math.min(VW / 780, (VH - 120) / 560), .36, 1.1); }   // يناسب الشاشة الطولية والعرضية
  var cache = null, objs = [], needObjs = true, needCache = true, parts = [], spr = {}, ripples = [], clouds = [], time = 0, last = 0;
  var World = FW.World = {};
  var TX0 = -15, TX1 = 24, TZ0 = -18.5, TZ1 = 24, TW = TX1 - TX0, TH = TZ1 - TZ0, LP = 2 * TW + 2 * TH, MALL = { x: -31, z: -30, w: 8, d: 7 }, LOT = { x0: -19, x1: 30, z0: -33, z1: -21.6 };   // سكة القطار خلف النهر + مكان المول

  function rng(s) { return function () { s |= 0; s = s + 0x6D2B79F5 | 0; var t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function hash(x, z) { var h = Math.imul(x * 374761393 + z * 668265263 | 0, 1274126177); h ^= h >>> 13; return (Math.imul(h, 1103515245) >>> 0) / 4294967296; }
  function px(x, z, h) { return [(x - z) * HW, (x + z) * HH - (h || 0)]; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function hex(n) { return '#' + ('00000' + n.toString(16)).slice(-6); }
  function mk(w, h, f) { var c = document.createElement('canvas'); c.width = Math.ceil(w * SS); c.height = Math.ceil(h * SS); var g = c.getContext('2d'); g.scale(SS, SS); f(g); return c; }
  function diamond(g, e) { g.beginPath(); g.moveTo(OX, OY - e); g.lineTo(OX + HW + e, OY + HH); g.lineTo(OX, OY + TH + e); g.lineTo(OX - HW - e, OY + HH); g.closePath(); }
  function tp(u, v) { return [OX + (u - v) * HW, OY + (u + v) * HH]; }
  function lg(g, y0, y1, c0, c1) { var gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, c0); gr.addColorStop(1, c1); return gr; }
  function poly(g, pts, fill, stroke, lw) {
    g.beginPath(); pts.forEach(function (q, i) { i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }); g.closePath();
    if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw || 1; g.stroke(); }
  }
  function ln(g, a, b, col, lw) { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
  function lerp(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }

  /* ---------- بلاطات الأرض ---------- */
  function grass(i) {
    var r = rng(100 + i), pal = [['#9ad24a', '#78b83a'], ['#8fcb43', '#72b035'], ['#a3d84f', '#80be3c'], ['#88c63f', '#6aa930']][i % 4];
    return mk(SW, SH, function (g) {
      diamond(g, .8); g.clip();
      g.fillStyle = lg(g, OY, OY + TH, pal[0], pal[1]); g.fillRect(0, 0, SW, SH);
      var k, p, rg;
      for (k = 0; k < 5; k++) {
        p = tp(r(), r()); rg = g.createRadialGradient(p[0], p[1], 0, p[0], p[1], 12);
        rg.addColorStop(0, r() > .5 ? 'rgba(210,240,130,.22)' : 'rgba(25,70,20,.2)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = rg; g.fillRect(p[0] - 12, p[1] - 12, 24, 24);
      }
      for (k = 0; k < 50; k++) {
        p = tp(r(), r()); g.strokeStyle = r() > .5 ? 'rgba(215,242,140,.55)' : 'rgba(30,80,22,.5)'; g.lineWidth = .8;
        g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[0] + (r() - .5) * 3, p[1] - 2 - r() * 3); g.stroke();
      }
      if (i % 3 === 1) for (k = 0; k < 3; k++) { p = tp(.15 + r() * .7, .15 + r() * .7); g.fillStyle = r() > .5 ? '#fff6d8' : '#ffd84a'; g.beginPath(); g.arc(p[0], p[1], 1, 0, 7); g.fill(); }
      if (i % 4 === 2) { p = tp(.3 + r() * .4, .3 + r() * .4); g.fillStyle = '#9a978d'; g.beginPath(); g.ellipse(p[0], p[1], 2.4, 1.4, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(p[0] - 1.5, p[1] - 1, 1.5, .8); }
      g.strokeStyle = 'rgba(20,60,10,.10)'; g.lineWidth = 1; diamond(g, 0); g.stroke();
    });
  }
  function soil(i, wet) {
    var r = rng(500 + i + (wet ? 50 : 0));
    return mk(SW, SH, function (g) {
      diamond(g, .8); g.clip();
      g.fillStyle = lg(g, OY, OY + TH, wet ? '#4b2f1d' : '#7b5031', wet ? '#33200f' : '#5c3921'); g.fillRect(0, 0, SW, SH);
      var k, a, b, v;
      for (k = 0; k < 44; k++) { a = tp(r(), r()); g.fillStyle = r() > .5 ? 'rgba(255,220,170,.12)' : 'rgba(0,0,0,.18)'; g.fillRect(a[0], a[1], 1.6, 1.2); }
      for (k = 0; k < 6; k++) {
        v = (k + .5) / 6; a = tp(.03, v); b = tp(.97, v);
        ln(g, a, b, wet ? 'rgba(10,5,0,.55)' : 'rgba(40,22,10,.5)', 2.2);
        ln(g, [a[0], a[1] + 1.6], [b[0], b[1] + 1.6], wet ? 'rgba(130,175,215,.3)' : 'rgba(205,155,105,.3)', 1);
      }
      g.strokeStyle = 'rgba(0,0,0,.22)'; g.lineWidth = 1; diamond(g, 0); g.stroke();
    });
  }

  function road(kind) {
    var r = rng(700 + kind);
    return mk(SW, SH, function (g) {
      diamond(g, .8); g.clip();
      g.fillStyle = lg(g, OY, OY + TH, '#74767a', '#5b5d61'); g.fillRect(0, 0, SW, SH);
      var k, a, b;
      for (k = 0; k < 60; k++) { a = tp(r(), r()); g.fillStyle = r() > .5 ? 'rgba(255,255,255,.10)' : 'rgba(0,0,0,.16)'; g.fillRect(a[0], a[1], 1.4, 1); }
      function edge(u0, v0, u1, v1) { a = tp(u0, v0); b = tp(u1, v1); ln(g, a, b, '#b8b4a6', 3); ln(g, [a[0], a[1] + 1.5], [b[0], b[1] + 1.5], 'rgba(0,0,0,.25)', 1); }
      if (kind === 0) { edge(0, .02, 1, .02); edge(0, .98, 1, .98); a = tp(.08, .5); b = tp(.92, .5); g.setLineDash([5, 5]); ln(g, a, b, '#e9d98c', 1.6); g.setLineDash([]); }
      if (kind === 1) { edge(.02, 0, .02, 1); edge(.98, 0, .98, 1); a = tp(.5, .08); b = tp(.5, .92); g.setLineDash([5, 5]); ln(g, a, b, '#e9d98c', 1.6); g.setLineDash([]); }
    });
  }

  /* ---------- المحاصيل ---------- */
  function cereal(g, x, y, s, def, r, barley) {
    var k, n, h, sc, hc, lean, hh, tx, ty, d;
    if (s === 0) { g.strokeStyle = '#5fae3a'; g.lineWidth = 1.3; for (k = 0; k < 2; k++) { d = k ? 1 : -1; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + d * 3, y - 4, x + d * 5, y - 7); g.stroke(); } return; }
    h = def.height * 54 * (.3 + .7 * s / 4); sc = hex(def.stalk[s === 4 ? 2 : s === 3 ? 1 : 0]); hc = hex(def.head[s === 4 ? 2 : s === 3 ? 1 : 0]); n = s > 2 ? 5 : 4;
    for (k = 0; k < n; k++) {
      lean = (k - (n - 1) / 2) * 3.2 + (r() - .5) * 2; hh = h * (.85 + r() * .3); tx = x + lean; ty = y - hh; d = lean >= 0 ? 1 : -1;
      g.strokeStyle = sc; g.lineWidth = 1.3; g.beginPath(); g.moveTo(x + (k - n / 2) * 1.2, y); g.quadraticCurveTo(x + lean * .3, y - hh * .6, tx, ty); g.stroke();
      g.lineWidth = 1; g.beginPath(); g.moveTo(x + lean * .2, y - hh * .25); g.quadraticCurveTo(x + d * 8, y - hh * .55, x + d * 12 + lean * .3, y - hh * .38); g.stroke();
      if (s >= 2) {
        g.save(); g.translate(tx, ty); g.rotate(lean * .05 + (barley ? d * .35 : 0)); g.fillStyle = hc;
        g.beginPath(); g.ellipse(0, -1, 1.9, (barley ? 5 : 4) * (.55 + s / 8), 0, 0, 7); g.fill();
        if (s >= 3) { g.strokeStyle = s === 4 ? 'rgba(225,185,80,.9)' : 'rgba(150,200,90,.8)'; g.lineWidth = .6; for (d = -1; d <= 1; d++) { g.beginPath(); g.moveTo(d * .8, -3); g.lineTo(d * 2.4, -(barley ? 11 : 8)); g.stroke(); } }
        g.restore();
      }
    }
  }
  function corn(g, x, y, s, def, r) {
    var h, k, cnt, t, d, sc = hex(def.stalk[s === 4 ? 2 : s === 3 ? 1 : 0]);
    if (s === 0) { g.strokeStyle = '#5fae3a'; g.lineWidth = 1.6; for (k = 0; k < 2; k++) { d = k ? 1 : -1; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + d * 3, y - 5, x + d * 6, y - 8); g.stroke(); } return; }
    h = 66 * (.3 + .7 * s / 4);
    g.strokeStyle = sc; g.lineWidth = 2.6; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - h); g.stroke();
    cnt = 2 + s;
    for (k = 0; k < cnt; k++) {
      t = (k + 1) / (cnt + 1); d = k % 2 ? 1 : -1; var ly = y - h * t * .95;
      g.strokeStyle = '#4f9a3a'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(x, ly); g.quadraticCurveTo(x + d * 11, ly - 8, x + d * 19, ly + 7 + k); g.stroke();
      g.strokeStyle = 'rgba(190,235,130,.7)'; g.lineWidth = .7; g.beginPath(); g.moveTo(x, ly); g.quadraticCurveTo(x + d * 11, ly - 8.5, x + d * 18, ly + 6 + k); g.stroke();
    }
    if (s >= 3) {
      g.strokeStyle = s === 4 ? '#d9c66a' : '#9ccf6a'; g.lineWidth = .8;
      for (k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(x, y - h); g.lineTo(x + k * 2.6, y - h - 7 + Math.abs(k)); g.stroke(); }
      g.save(); g.translate(x + 3, y - h * .55); g.rotate(.25);
      g.fillStyle = '#6fb04a'; g.beginPath(); g.ellipse(0, 0, 3, 8, 0, 0, 7); g.fill();
      if (s === 4) { g.fillStyle = '#f3cf3a'; g.beginPath(); g.ellipse(0, -5, 2.2, 4.5, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(160,110,10,.5)'; for (k = 0; k < 4; k++) g.fillRect(-1.2, -8 + k * 2, 2.4, .6); }
      g.restore();
    }
    g.lineCap = 'butt';
  }

  function leafPair(g, x, y, d, len, c) { g.fillStyle = c; g.beginPath(); g.ellipse(x + d * len * .5, y - len * .15, len * .5, len * .22, d * -.5, 0, 7); g.fill(); }
  function fava(g, x, y, s, def, r) {
    var h, k, t, d, ly;
    if (s === 0) { g.strokeStyle = '#5fae3a'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 6); g.stroke(); leafPair(g, x, y - 6, 1, 6, '#6fbf4a'); leafPair(g, x, y - 6, -1, 6, '#6fbf4a'); return; }
    h = 52 * (.3 + .7 * s / 4);
    g.strokeStyle = s === 4 ? '#7f9a45' : '#5faa3d'; g.lineWidth = 1.8; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - .5) * 3, y - h); g.stroke();
    for (k = 0; k < 2 + s; k++) { t = (k + 1) / (3 + s); d = k % 2 ? 1 : -1; ly = y - h * t; leafPair(g, x, ly, d, 10 + s, s === 4 ? '#78a944' : '#69b848'); leafPair(g, x, ly - 2, -d, 7, '#5aa63e'); }
    if (s === 2) { g.fillStyle = '#fbf6ff'; g.strokeStyle = '#4a3a55'; g.lineWidth = .5; for (k = 0; k < 3; k++) { g.beginPath(); g.ellipse(x + (k - 1) * 3.5, y - h * (.55 + k * .12), 1.7, 1.3, 0, 0, 7); g.fill(); g.stroke(); } }
    if (s >= 3) for (k = 0; k < 3; k++) { g.save(); g.translate(x + (k - 1) * 3.6, y - h * (.45 + k * .13)); g.rotate((k - 1) * .25); g.fillStyle = s === 4 ? '#6fa23c' : '#8fcf5f'; g.beginPath(); g.ellipse(0, 3.5, 1.7, s === 4 ? 6.5 : 4.2, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(40,80,20,.5)'; g.lineWidth = .5; g.stroke(); g.restore(); }
    g.lineCap = 'butt';
  }
  function strawb(g, x, y, s, def, r) {
    var k, n, d, a;
    n = 3 + s; g.fillStyle = s === 0 ? '#79c957' : '#4f9f3a';
    for (k = 0; k < n; k++) { a = k / n * 6.28 + r(); g.beginPath(); g.ellipse(x + Math.cos(a) * (3 + s), y - 3 - s * .8 + Math.sin(a) * 1.8, 3.4 + s * .5, 2 + s * .3, a * .5, 0, 7); g.fill(); }
    g.fillStyle = '#6fbd4a'; g.beginPath(); g.ellipse(x, y - 4 - s, 3.5, 2.6, 0, 0, 7); g.fill();
    if (s === 2) { g.fillStyle = '#fff'; for (k = 0; k < 3; k++) { g.beginPath(); g.arc(x + (k - 1) * 4, y - 8, 1.3, 0, 7); g.fill(); } }
    if (s >= 3) for (k = 0; k < 3; k++) {
      d = (k - 1) * 4.2; g.fillStyle = s === 4 ? '#e03045' : '#f0a8a0'; g.beginPath(); g.moveTo(x + d - 2.2, y - 3.5); g.quadraticCurveTo(x + d, y + 2, x + d + 2.2, y - 3.5); g.quadraticCurveTo(x + d, y - 6.5, x + d - 2.2, y - 3.5); g.fill();
      if (s === 4) { g.fillStyle = '#ffe9a0'; g.fillRect(x + d - 1, y - 3, .7, .7); g.fillRect(x + d + .4, y - 2, .7, .7); }
      g.fillStyle = '#3f9a35'; g.fillRect(x + d - 1.2, y - 6.2, 2.4, 1);
    }
  }
  function melon(g, x, y, s, def, r) {
    var k, a, rad;
    g.strokeStyle = '#4f9a3a'; g.lineWidth = 1.2; g.lineCap = 'round';
    for (k = 0; k < 3; k++) { a = k * 2.1 + .6; g.beginPath(); g.moveTo(x, y - 2); g.quadraticCurveTo(x + Math.cos(a) * 9, y - 4 + Math.sin(a) * 3, x + Math.cos(a) * (10 + s * 3), y - 1 + Math.sin(a) * (4 + s)); g.stroke(); }
    g.fillStyle = '#5fae48'; for (k = 0; k < 2 + s; k++) { a = k * 1.7; g.beginPath(); g.ellipse(x + Math.cos(a) * (5 + s * 2.5), y - 5 + Math.sin(a) * 3, 4 + s * .5, 2.6 + s * .3, a * .4, 0, 7); g.fill(); }
    if (s >= 3) {
      rad = s === 4 ? 9 : 5.5; g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(x + 1, y + 1, rad, rad * .35, 0, 0, 7); g.fill();
      var gd = g.createRadialGradient(x - rad * .3, y - rad * 1.1, 1, x, y - rad * .6, rad * 1.2); gd.addColorStop(0, s === 4 ? '#5fbf5a' : '#8fd070'); gd.addColorStop(1, s === 4 ? '#1f6a2c' : '#4f9a3a');
      g.fillStyle = gd; g.beginPath(); g.ellipse(x, y - rad * .6, rad * 1.15, rad * .85, 0, 0, 7); g.fill();
      g.strokeStyle = 'rgba(20,70,30,.55)'; g.lineWidth = 1; for (k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(x + k * rad * .38, y - rad * 1.35); g.quadraticCurveTo(x + k * rad * .55, y - rad * .6, x + k * rad * .38, y + .2); g.stroke(); }
    }
    g.lineCap = 'butt';
  }
  function crop(id, stage, vi) {
    var def = CR[id], r = rng(900 + vi * 7 + stage * 13 + id.length * 31);
    return mk(90, 96, function (g) {
      var n = def.grid, pl = [], i, j, u, v;
      for (i = 0; i < n; i++) for (j = 0; j < n; j++) {
        u = .14 + (i + .5) / n * .72 + (r() - .5) * .08; v = .14 + (j + .5) / n * .72 + (r() - .5) * .08;
        pl.push([45 + (u - v) * HW, 72 + (u + v) * HH - HH, u + v]);
      }
      pl.sort(function (a, b) { return a[2] - b[2]; });
      g.fillStyle = 'rgba(0,0,0,.16)';
      pl.forEach(function (p) { g.beginPath(); g.ellipse(p[0] + 3, p[1] + 1, 5, 2, 0, 0, 7); g.fill(); });
      pl.forEach(function (p) { id === 'corn' ? corn(g, p[0], p[1], stage, def, r) : id === 'fava' ? fava(g, p[0], p[1], stage, def, r) : id === 'strawb' ? strawb(g, p[0], p[1], stage, def, r) : id === 'melon' ? melon(g, p[0], p[1], stage, def, r) : cereal(g, p[0], p[1], stage, def, r, id === 'barley'); });
    });
  }

  /* ---------- الأشجار ---------- */
  function blob(g, x, y, rad, c1, c2) {
    var rg = g.createRadialGradient(x - rad * .35, y - rad * .4, rad * .1, x, y, rad); rg.addColorStop(0, c1); rg.addColorStop(1, c2);
    g.fillStyle = rg; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
    g.strokeStyle = 'rgba(25,70,20,.45)'; g.lineWidth = 1.3; g.stroke();
    g.fillStyle = 'rgba(255,255,210,.22)'; g.beginPath(); g.arc(x - rad * .32, y - rad * .36, rad * .42, 0, 7); g.fill();
  }
  function tree(v) {
    var r = rng(77 + v * 13);
    return mk(110, 140, function (g) {
      var ax = 55, ay = 122, k, a, t;
      g.fillStyle = 'rgba(10,25,5,.25)'; g.beginPath(); g.ellipse(ax + 14, ay + 2, v === 3 ? 18 : 30, v === 3 ? 6 : 9, 0, 0, 7); g.fill();
      if (v === 0) {
        poly(g, [[ax - 5, ay], [ax - 3, ay - 40], [ax + 3, ay - 40], [ax + 6, ay]], lg(g, 0, 0, '#6b4a2b', '#6b4a2b'));
        g.fillStyle = '#5d3f24'; g.fillRect(ax - 1, ay - 44, 2, 44); g.fillStyle = '#7a5532'; g.fillRect(ax - 5, ay - 40, 4, 40);
        [[-16, -58, 20], [16, -56, 20], [0, -78, 24], [-8, -50, 22], [10, -68, 20], [0, -60, 22]].forEach(function (b, i) { blob(g, ax + b[0], ay + b[1], b[2], i > 3 ? '#8ccb52' : '#6fb340', i > 3 ? '#4d9031' : '#2f6e25'); });
        for (k = 0; k < 40; k++) { g.fillStyle = r() > .5 ? 'rgba(200,240,120,.5)' : 'rgba(20,70,20,.35)'; g.fillRect(ax - 28 + r() * 56, ay - 95 + r() * 55, 2, 1.6); }
      } else if (v === 1) {
        g.strokeStyle = '#7a5a36'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(ax, ay); g.quadraticCurveTo(ax - 3, ay - 40, ax + 3, ay - 78); g.stroke();
        g.strokeStyle = 'rgba(40,25,10,.45)'; g.lineWidth = 1; for (k = 0; k < 11; k++) { g.beginPath(); g.moveTo(ax - 3 + k * .2, ay - 5 - k * 6.5); g.lineTo(ax + 3 + k * .2, ay - 3 - k * 6.5); g.stroke(); }
        g.lineCap = 'butt'; var tx = ax + 3, ty = ay - 78;
        for (k = 0; k < 11; k++) {
          a = k / 11 * 6.283; var dx = Math.cos(a), cx = tx + dx * 22, cy = ty - 14 - Math.abs(Math.sin(a)) * 4, ex = tx + dx * 42, ey = ty + 8 + Math.abs(Math.sin(a)) * 8;
          g.strokeStyle = '#3d7a2d'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(tx, ty); g.quadraticCurveTo(cx, cy, ex, ey); g.stroke();
          g.lineWidth = 1; g.strokeStyle = k % 2 ? '#5fa83e' : '#2f6a26';
          for (t = .2; t <= 1; t += .13) { var qx = (1 - t) * (1 - t) * tx + 2 * (1 - t) * t * cx + t * t * ex, qy = (1 - t) * (1 - t) * ty + 2 * (1 - t) * t * cy + t * t * ey; g.beginPath(); g.moveTo(qx, qy); g.lineTo(qx - 1, qy + 8 * (1 - t * .4)); g.moveTo(qx, qy); g.lineTo(qx + 1, qy - 4); g.stroke(); }
        }
        for (k = 0; k < 7; k++) { g.fillStyle = k % 2 ? '#c4772a' : '#a85c1c'; g.beginPath(); g.arc(tx - 5 + r() * 10, ty + 3 + r() * 5, 2, 0, 7); g.fill(); }
      } else if (v === 2) {
        g.fillStyle = '#5d4126'; g.fillRect(ax - 3, ay - 14, 6, 14);
        [[46, 30, 50], [38, 24, 74], [28, 20, 96], [18, 16, 114]].forEach(function (L) {
          var gr = g.createLinearGradient(ax - L[0] / 2, 0, ax + L[0] / 2, 0); gr.addColorStop(0, '#4d9a50'); gr.addColorStop(.55, '#2f7a3a'); gr.addColorStop(1, '#1d5a2a');
          poly(g, [[ax, ay - L[2] - L[1] + 4], [ax + L[0] / 2, ay - L[2] + 14], [ax - L[0] / 2, ay - L[2] + 14]], gr);
        });
      } else {
        [[-8, -9, 10], [9, -8, 9], [0, -16, 11]].forEach(function (b) { blob(g, ax + b[0], ay + b[1], b[2], '#8fcf5a', '#3f8a2f'); });
        for (k = 0; k < 8; k++) { g.fillStyle = '#e04a4a'; g.beginPath(); g.arc(ax - 12 + r() * 24, ay - 6 - r() * 18, 1.5, 0, 7); g.fill(); }
      }
    });
  }

  /* ---------- بيت المزارع: طابقان + طارمة + حوش كونكريت بسور ---------- */
  function houseSprite() {
    return mk(300, 370, function (g) {
      var Ox = 150, Oy = 232, i, t;
      function p(x, z, h) { return [Ox + (x - z) * HW, Oy + (x + z) * HH - (h || 0)]; }
      function box(x0, x1, z0, z1, h0, h1, top, lf, rt) {
        poly(g, [p(x0, z1, h1), p(x1, z1, h1), p(x1, z1, h0), p(x0, z1, h0)], lf, 'rgba(0,0,0,.22)', .8);
        poly(g, [p(x1, z1, h1), p(x1, z0, h1), p(x1, z0, h0), p(x1, z1, h0)], rt, 'rgba(0,0,0,.25)', .8);
        poly(g, [p(x0, z0, h1), p(x1, z0, h1), p(x1, z1, h1), p(x0, z1, h1)], top, 'rgba(0,0,0,.15)', .8);
      }
      function win(plane, a0, a1, h0, h1, pos) {
        function w(a, h) { return plane === 'z' ? p(a, pos, h) : p(pos, a, h); }
        var e = .1, m = (a0 + a1) / 2;
        poly(g, [w(a0 - e, h1), w(a0, h1), w(a0, h0), w(a0 - e, h0)], '#4f7f52', 'rgba(0,0,0,.25)', .8);
        poly(g, [w(a1, h1), w(a1 + e, h1), w(a1 + e, h0), w(a1, h0)], '#4f7f52', 'rgba(0,0,0,.25)', .8);
        poly(g, [w(a0, h1), w(a1, h1), w(a1, h0), w(a0, h0)], lg(g, w(a0, h1)[1], w(a0, h0)[1] + 8, '#b4dcf0', '#5d9cc0'), '#5b3d22', 1.6);
        ln(g, w(m, h1), w(m, h0), '#5b3d22', 1.2); ln(g, w(a0, (h0 + h1) / 2), w(a1, (h0 + h1) / 2), '#5b3d22', 1.2);
        poly(g, [w(a0 - .05, h0), w(a1 + .05, h0), w(a1 + .05, h0 - 2.5), w(a0 - .05, h0 - 2.5)], '#e6dcc6');
      }
      function door(a0, a1, h0, h1, pos, glass) {
        function w(a, h) { return p(a, pos, h); }
        poly(g, [w(a0 - .06, h1 + 3), w(a1 + .06, h1 + 3), w(a1 + .06, h0), w(a0 - .06, h0)], '#4a2e16');
        poly(g, [w(a0, h1), w(a1, h1), w(a1, h0), w(a0, h0)], glass ? lg(g, w(a0, h1)[1], w(a0, h0)[1], '#a8d4ea', '#6a9fbc') : lg(g, w(a0, h1)[1], w(a0, h0)[1], '#8a5a34', '#5f3b20'), '#3a2210', 1.4);
        ln(g, w((a0 + a1) / 2, h1), w((a0 + a1) / 2, h0), '#3a2210', 1.2);
        if (glass) { ln(g, w(a0, (h0 + h1) / 2 + 4), w(a1, (h0 + h1) / 2 + 4), '#3a2210', 1); }
        else { g.fillStyle = '#e0b94a'; g.beginPath(); g.arc(w((a0 + a1) / 2 + .09, h0 + 18)[0], w((a0 + a1) / 2 + .09, h0 + 18)[1], 1.3, 0, 7); g.fill(); }
      }
      var WL = 15, T = .16, F1 = 62, F2 = 114, x0 = .7, x1 = 3.3, z0 = .5, z1 = 2.5;

      /* --- حوش الكونكريت --- */
      poly(g, [p(0, 4, 0), p(4, 4, 0), p(4, 4, -5), p(0, 4, -5)], '#8f8c84');
      poly(g, [p(4, 4, 0), p(4, 0, 0), p(4, 0, -5), p(4, 4, -5)], '#767269');
      poly(g, [p(0, 0, 0), p(4, 0, 0), p(4, 4, 0), p(0, 4, 0)], lg(g, p(0, 0, 0)[1], p(4, 4, 0)[1], '#d2cfc6', '#b8b5ab'));
      for (i = 1; i < 4; i++) { ln(g, p(i, 0, 0), p(i, 4, 0), 'rgba(0,0,0,.13)', 1); ln(g, p(0, i, 0), p(4, i, 0), 'rgba(0,0,0,.13)', 1); }
      for (i = 0; i < 40; i++) { var sp = p(Math.random() * 4, Math.random() * 4, 0); g.fillStyle = Math.random() > .5 ? 'rgba(255,255,255,.18)' : 'rgba(0,0,0,.08)'; g.fillRect(sp[0], sp[1], 1.5, 1); }
      // ممر من البوابة إلى الباب
      poly(g, [p(1.65, 2.5, 0), p(2.35, 2.5, 0), p(2.35, 4, 0), p(1.65, 4, 0)], '#dcd2ba', 'rgba(90,70,40,.35)', 1);
      for (t = 2.5; t < 4; t += .3) ln(g, p(1.65, t, 0), p(2.35, t, 0), 'rgba(90,70,40,.3)', .8);

      /* --- السور الخلفي واليسار --- */
      box(0, 4, 0, T, 0, WL, '#e3e0d6', '#c4c0b4', '#a39f93');
      box(0, T, T, 4, 0, WL, '#e3e0d6', '#c4c0b4', '#a39f93');

      /* --- جدران البيت --- */
      poly(g, [p(x0, z1, F2 + 6), p(x1, z1, F2 + 6), p(x1, z1, 0), p(x0, z1, 0)], lg(g, p(x0, z1, F2)[1], p(x0, z1, 0)[1], '#f8eed3', '#e2d2aa'));
      poly(g, [p(x1, z1, F2 + 6), p(x1, z0, F2 + 6), p(x1, z0, 0), p(x1, z1, 0)], lg(g, p(x1, z1, F2)[1], p(x1, z0, 0)[1], '#dcc9a0', '#bda97e'));
      // قاعدة كونكريت وحزام بين الطابقين
      poly(g, [p(x0, z1, 9), p(x1, z1, 9), p(x1, z1, 0), p(x0, z1, 0)], '#aaa59a'); poly(g, [p(x1, z1, 9), p(x1, z0, 9), p(x1, z0, 0), p(x1, z1, 0)], '#85806f');
      poly(g, [p(x0, z1, F1 + 3), p(x1, z1, F1 + 3), p(x1, z1, F1 - 3), p(x0, z1, F1 - 3)], '#cdbb94'); poly(g, [p(x1, z1, F1 + 3), p(x1, z0, F1 + 3), p(x1, z0, F1 - 3), p(x1, z1, F1 - 3)], '#a8946a');
      ln(g, p(x0, z1, F2 + 6), p(x0, z1, 0), '#8b6a44', 2.2); ln(g, p(x1, z1, F2 + 6), p(x1, z1, 0), '#8b6a44', 2.4);
      // نوافذ الواجهة (الطابق الأرضي والأول)
      win('z', .95, 1.4, 20, 46, z1); win('z', 2.6, 3.05, 20, 46, z1);
      win('z', .95, 1.4, 74, 100, z1); win('z', 2.6, 3.05, 74, 100, z1);
      door(1.72, 2.28, 5, 48, z1, false);          // الباب الرئيسي
      door(1.74, 2.26, F1 + 2, F1 + 40, z1, true);   // باب الطارمة
      // نوافذ الجانب الأيمن
      win('x', .85, 1.25, 20, 46, x1); win('x', 1.7, 2.1, 20, 46, x1);
      win('x', .85, 1.25, 74, 100, x1); win('x', 1.7, 2.1, 74, 100, x1);
      // ظل تحت الطارمة
      poly(g, [p(x0, z1, F1), p(x1, z1, F1), p(x1, z1, 38), p(x0, z1, 38)], 'rgba(30,18,6,.22)');

      /* --- أرضية الطارمة + أعمدة الطابق الأرضي --- */
      box(.85, 3.15, z1, 3.3, 0, 5, '#d6d2c6', '#b3afa4', '#99958a');
      [.95, 3.05].forEach(function (cx) { box(cx - .07, cx + .07, 3.13, 3.27, 5, F1 - 4, '#f2e8d0', '#e4d6b4', '#bfa97e'); });

      /* --- أرضية الطارمة العلوية (الشناشيل الخشبية) --- */
      poly(g, [p(.85, z1, F1), p(3.15, z1, F1), p(3.15, 3.3, F1), p(.85, 3.3, F1)], lg(g, p(.85, z1, F1)[1], p(3.15, 3.3, F1)[1], '#9a7650', '#7d5c3a'), '#4f351d', 1);
      for (t = 1; t < 6; t++) ln(g, p(.85 + t * .383, z1, F1), p(.85 + t * .383, 3.3, F1), 'rgba(40,24,8,.35)', .8);
      poly(g, [p(.85, 3.3, F1), p(3.15, 3.3, F1), p(3.15, 3.3, F1 - 6), p(.85, 3.3, F1 - 6)], '#6b4a2b');
      poly(g, [p(3.15, 3.3, F1), p(3.15, z1, F1), p(3.15, z1, F1 - 6), p(3.15, 3.3, F1 - 6)], '#4f351d');
      // درابزين خشبي
      function rail(a, b, fixed, plane) { function w(u, h) { return plane === 'z' ? p(u, fixed, h) : p(fixed, u, h); }
        var n = Math.round(Math.abs(b - a) / .16), k, u;
        ln(g, w(a, F1 + 4), w(b, F1 + 4), '#7a5532', 2); ln(g, w(a, F1 + 22), w(b, F1 + 22), '#9c6f3b', 3); ln(g, w(a, F1 + 23.5), w(b, F1 + 23.5), '#d2a768', 1);
        for (k = 0; k <= n; k++) { u = a + (b - a) * k / n; ln(g, w(u, F1 + 4), w(u, F1 + 22), '#8c6234', 1.8); } }
      rail(z1, 3.25, .92, 'x'); rail(.93, 3.12, 3.25, 'z'); rail(z1, 3.25, 3.12, 'x');

      /* --- السقف المائل (يغطي الطارمة) --- */
      var A = p(.45, 3.4, 118), B = p(3.55, 3.4, 118), Cc = p(3.55, .3, 118), rl = p(1.4, 1.85, 170), rr = p(2.6, 1.85, 170), k2;
      poly(g, [A, B, rr, rl], lg(g, rl[1], A[1], '#d4704a', '#a8452c')); poly(g, [B, Cc, rr], lg(g, rr[1], B[1], '#a44832', '#73301f'));
      for (i = 1; i < 10; i++) {
        k2 = i / 10; ln(g, lerp(A, rl, k2), lerp(B, rr, k2), 'rgba(70,20,8,.38)', 1); ln(g, [lerp(A, rl, k2)[0], lerp(A, rl, k2)[1] + 1], [lerp(B, rr, k2)[0], lerp(B, rr, k2)[1] + 1], 'rgba(255,205,170,.22)', .8);
        ln(g, lerp(B, rr, k2), lerp(Cc, rr, k2), 'rgba(40,10,5,.35)', 1);
      }
      ln(g, A, B, '#5a2a1a', 2.6); ln(g, B, Cc, '#44200f', 2.6); ln(g, rl, rr, '#6f2a1b', 3.2); ln(g, A, rl, 'rgba(60,20,10,.4)', 1);
      // ظل السقف على الطارمة
      poly(g, [p(.85, 3.3, F1 + 24), p(3.15, 3.3, F1 + 24), p(3.15, 3.3, F1 + 50), p(.85, 3.3, F1 + 50)], 'rgba(0,0,0,0)');
      // مدخنة
      box(2.95, 3.1, 1.05, 1.25, 141, 182, '#4a2c22', '#9a5a44', '#6d3a2b');

      /* --- أعمدة الطارمة العلوية الحاملة للسقف --- */
      [.95, 3.05].forEach(function (cx) { box(cx - .06, cx + .06, 3.19, 3.31, F1, 115, '#f2e8d0', '#e8dbb8', '#c2ab80'); });

      /* --- نباتات وجرّة فخار في الحوش --- */
      [[.45, 3.35], [3.55, 3.45], [.4, 1.7]].forEach(function (b) { var q = p(b[0], b[1], 8);
        g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(q[0] + 4, q[1] + 8, 13, 4, 0, 0, 7); g.fill();
        blob(g, q[0] - 6, q[1], 9, '#8fcf5a', '#3f8a2f'); blob(g, q[0] + 6, q[1] - 1, 10, '#7cc047', '#2f7425'); blob(g, q[0], q[1] - 8, 9, '#98d862', '#3f8a2f'); });
      var jq = p(3.55, 2.75, 0);
      g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(jq[0] + 3, jq[1] + 2, 9, 3, 0, 0, 7); g.fill();
      var jg = g.createLinearGradient(jq[0] - 8, 0, jq[0] + 8, 0); jg.addColorStop(0, '#d8a070'); jg.addColorStop(.5, '#b87a4c'); jg.addColorStop(1, '#7a4a2a');
      g.fillStyle = jg; g.beginPath(); g.moveTo(jq[0] - 4, jq[1] - 22); g.quadraticCurveTo(jq[0] - 11, jq[1] - 8, jq[0] - 5, jq[1]); g.lineTo(jq[0] + 5, jq[1]); g.quadraticCurveTo(jq[0] + 11, jq[1] - 8, jq[0] + 4, jq[1] - 22); g.closePath(); g.fill();
      g.fillStyle = '#9a6038'; g.beginPath(); g.ellipse(jq[0], jq[1] - 22, 5, 2, 0, 0, 7); g.fill();

      /* --- السور الأمامي والأيمن + البوابة --- */
      box(0, 1.42, 4 - T, 4, 0, WL, '#ece9df', '#d1cdc1', '#a9a598');
      box(2.58, 4 - T, 4 - T, 4, 0, WL, '#ece9df', '#d1cdc1', '#a9a598');
      box(4 - T, 4, T, 4, 0, WL, '#e3e0d6', '#c4c0b4', '#a39f93');
      [1.42, 2.5].forEach(function (a) { box(a - .02, a + .16, 3.82, 4.02, 0, 28, '#f1eee4', '#d9d5c9', '#aaa699'); box(a - .05, a + .19, 3.79, 4.05, 28, 33, '#f7f5ee', '#e2dfd3', '#b7b3a5'); });
    });
  }


  /* ---------- ممر حجري أمام بوابة البيت ---------- */
  function pathTile() {
    var r = rng(808);
    return mk(SW, SH, function (g) {
      diamond(g, .8); g.clip();
      g.fillStyle = lg(g, OY, OY + TH, '#dccfae', '#bfb08b'); g.fillRect(0, 0, SW, SH);
      var k, a;
      for (k = 0; k < 7; k++) { a = tp(.1 + r() * .8, .1 + r() * .8); g.fillStyle = r() > .5 ? 'rgba(255,255,255,.28)' : 'rgba(80,60,30,.25)'; g.beginPath(); g.ellipse(a[0], a[1], 5 + r() * 3, 2.5, 0, 0, 7); g.fill(); }
      g.strokeStyle = 'rgba(90,70,40,.35)'; g.lineWidth = 1; diamond(g, 0); g.stroke();
    });
  }

  /* ---------- المول الكبير ---------- */
  function mallSprite() {
    var w = MALL.w, d = MALL.d, Hh = 96;
    return mk(520, 470, function (g) {
      var Ox = 250, Oy = 200, k;
      function p(x, z, h) { return [Ox + (x - z) * HW, Oy + (x + z) * HH - (h || 0)]; }
      function pl(plane, a, h) { return plane === 'z' ? p(a, d, h) : p(w, a, h); }
      function glass(plane, a0, a1, h0, h1) {
        poly(g, [pl(plane, a0, h1), pl(plane, a1, h1), pl(plane, a1, h0), pl(plane, a0, h0)], lg(g, pl(plane, a0, h1)[1], pl(plane, a0, h0)[1] + 6, '#bfe6f5', '#4f8fb5'), '#4a3a28', 1.2);
        ln(g, pl(plane, (a0 + a1) / 2, h1), pl(plane, (a0 + a1) / 2, h0), '#4a3a28', 1);
      }
      poly(g, [p(0, d, 0), p(w, d, 0), p(w, 0, 0), p(w + .7, 0, 0), p(w + .7, d + .7, 0), p(0, d + .7, 0)], 'rgba(0,0,0,.16)');
      poly(g, [p(0, d, Hh), p(w, d, Hh), p(w, d, 0), p(0, d, 0)], lg(g, p(0, d, Hh)[1], p(0, d, 0)[1], '#f4e6c6', '#dcc698'), 'rgba(0,0,0,.25)', 1);
      poly(g, [p(w, d, Hh), p(w, 0, Hh), p(w, 0, 0), p(w, d, 0)], lg(g, p(w, d, Hh)[1], p(w, 0, 0)[1], '#dcc79b', '#b79f72'), 'rgba(0,0,0,.28)', 1);
      poly(g, [p(0, 0, Hh), p(w, 0, Hh), p(w, d, Hh), p(0, d, Hh)], '#cfcabc', 'rgba(0,0,0,.25)', 1);
      [['z', w, '#b3412d'], ['x', d, '#8c2f20']].forEach(function (f) {
        poly(g, [pl(f[0], 0, 52), pl(f[0], f[1], 52), pl(f[0], f[1], 45), pl(f[0], 0, 45)], f[2]);
        for (k = .5; k < f[1] - .6; k += 1.2) { glass(f[0], k, k + .9, 8, 38); glass(f[0], k, k + .9, 58, 86); }
      });
      // المدخل الرئيسي + المظلة
      poly(g, [pl('z', w / 2 - .85, 42), pl('z', w / 2 + .85, 42), pl('z', w / 2 + .85, 0), pl('z', w / 2 - .85, 0)], '#33475a');
      glass('z', w / 2 - .75, w / 2 - .05, 2, 38); glass('z', w / 2 + .05, w / 2 + .75, 2, 38);
      poly(g, [p(w / 2 - 1.1, d, 46), p(w / 2 + 1.1, d, 46), p(w / 2 + 1.1, d + .6, 36), p(w / 2 - 1.1, d + .6, 36)], '#d24a35', 'rgba(0,0,0,.3)', 1);
      for (k = 0; k < 6; k++) ln(g, p(w / 2 - 1.1 + k * .44, d, 46), p(w / 2 - 1.1 + k * .44, d + .6, 36), 'rgba(255,255,255,.75)', 2);
      // حافة السطح
      poly(g, [p(0, d, Hh + 7), p(w, d, Hh + 7), p(w, d, Hh), p(0, d, Hh)], '#ece6d4', 'rgba(0,0,0,.2)', 1);
      poly(g, [p(w, d, Hh + 7), p(w, 0, Hh + 7), p(w, 0, Hh), p(w, d, Hh)], '#cdc6b0', 'rgba(0,0,0,.2)', 1);
      // لوحة السطح (الواجهة اليسرى)
      [2, w - 2].forEach(function (x) { ln(g, p(x, d - .5, Hh), p(x, d - .5, Hh + 14), '#6b5a44', 3); });
      poly(g, [p(1.5, d - .5, Hh + 46), p(w - 1.5, d - .5, Hh + 46), p(w - 1.5, d - .5, Hh + 14), p(1.5, d - .5, Hh + 14)], '#1f5d3a', '#e9d28a', 2);
      var a = p(1.5, d - .5, Hh + 46);
      g.save(); g.translate(a[0], a[1]); g.transform(1, .5, 0, 1, 0, 0); g.fillStyle = '#ffe9a0'; g.font = 'bold 22px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('سوق المزرعة', (w - 3) * HW / 2, 16); g.restore();
      // لوحة الواجهة اليمنى
      poly(g, [p(w - .5, d - 1.5, Hh + 46), p(w - .5, 1.5, Hh + 46), p(w - .5, 1.5, Hh + 14), p(w - .5, d - 1.5, Hh + 14)], '#7a2a1c', '#e9d28a', 2);
      a = p(w - .5, d - 1.5, Hh + 46);
      g.save(); g.translate(a[0], a[1]); g.transform(1, -.5, 0, 1, 0, 0); g.fillStyle = '#ffe9a0'; g.font = 'bold 22px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('متجر', (d - 3) * HW / 2, 16); g.restore();
    });
  }

  /* ---------- السكة والقطار ---------- */
  function trainPos(u) {
    u = ((u % LP) + LP) % LP;
    if (u < TW) return { x: TX0 + u, z: TZ0, ax: 'x', dir: 1 };
    u -= TW; if (u < TH) return { x: TX1, z: TZ0 + u, ax: 'z', dir: 1 };
    u -= TH; if (u < TW) return { x: TX1 - u, z: TZ1, ax: 'x', dir: -1 };
    u -= TW; return { x: TX0, z: TZ1 - u, ax: 'z', dir: -1 };
  }
  var STOP_U = -7.5 - TX0, VMAX = 2.2, ACC = 1.2, DWELL = 7, tr = { u: 150, v: VMAX, st: 'go', t: 0 };
  function stepTrain(dt) {
    var L4 = LP, d;
    if (tr.st === 'dwell') { tr.t -= dt; if (tr.t <= 0) { tr.st = 'go'; tr.u += .06; } return; }
    d = (((STOP_U - tr.u) % L4) + L4) % L4;
    tr.v = Math.min(VMAX, tr.v + ACC * dt, Math.sqrt(2 * ACC * d) + .25);
    if (d - tr.v * dt <= .03) { tr.u = STOP_U; tr.v = 0; tr.st = 'dwell'; tr.t = DWELL; return; }
    tr.u += tr.v * dt;
  }
  function trainCars() {
    var u = tr.u, out = [], i, c;
    for (i = 0; i < 6; i++) { c = trainPos(u - i * 1.8); c.i = i; c.s = c.x + c.z; out.push(c); }
    trainPts = out.slice();
    out = out.concat(VEH).concat(STREET);
    walkers.forEach(function (w) { if (!w.hid) out.push(w); });
    out.push(FARMER); out = out.concat(facWorkers()).concat(parkVisitors());
    TKP = truckActor(Date.now()); if (TKP) out.push(TKP);
    return out.sort(function (a, b) { return a.s - b.s; });
  }
  function drawCar(c) {
    var loco = !c.i, L = loco ? .9 : .78, Wd = .36, h = 30, b = 4,
        x0 = c.ax === 'x' ? c.x - L : c.x - Wd, x1 = c.ax === 'x' ? c.x + L : c.x + Wd,
        z0 = c.ax === 'z' ? c.z - L : c.z - Wd, z1 = c.ax === 'z' ? c.z + L : c.z + Wd,
        col = loco ? ['#c0392b', '#8e2a20', '#d9503f'] : ['#e9e4d2', '#b9b39c', '#2f6ea5'], q, k;
    poly(ctx, [px(x0 + .12, z1 + .12, 0), px(x1 + .12, z1 + .12, 0), px(x1 + .12, z0 + .12, 0), px(x0 + .12, z0 + .12, 0)], 'rgba(0,0,0,.2)');
    poly(ctx, [px(x0, z1, h), px(x1, z1, h), px(x1, z1, b), px(x0, z1, b)], col[0], 'rgba(0,0,0,.3)', 1);
    poly(ctx, [px(x1, z1, h), px(x1, z0, h), px(x1, z0, b), px(x1, z1, b)], col[1], 'rgba(0,0,0,.3)', 1);
    poly(ctx, [px(x0, z0, h), px(x1, z0, h), px(x1, z1, h), px(x0, z1, h)], col[2], 'rgba(0,0,0,.25)', 1);
    ctx.save(); ctx.setLineDash([6, 4]);
    ln(ctx, px(x0 + .12, z1, 21), px(x1 - .12, z1, 21), '#bfe4f5', 6); ln(ctx, px(x1, z1 - .1, 21), px(x1, z0 + .1, 21), '#9cc6dc', 6);
    ctx.restore();
    ln(ctx, px(x0 + .1, z1, 2), px(x1 - .1, z1, 2), '#2b2b2b', 4); ln(ctx, px(x1, z1 - .1, 2), px(x1, z0 + .1, 2), '#2b2b2b', 4);
    if (loco) {
      q = px(c.x + (c.ax === 'x' ? c.dir * .5 : 0), c.z + (c.ax === 'z' ? c.dir * .5 : 0), h);
      ctx.fillStyle = '#2b2b2b'; ctx.fillRect(q[0] - 3, q[1] - 12, 6, 12); ctx.fillRect(q[0] - 5, q[1] - 14, 10, 3);
      for (k = 0; k < 3; k++) { ctx.globalAlpha = .5 - k * .14; ctx.fillStyle = '#f2f2f2'; ctx.beginPath(); ctx.arc(q[0] + k * 6 + Math.sin(time * 2 + k) * 2, q[1] - 20 - k * 10 - (time * 10 % 6), 4 + k * 2, 0, 7); ctx.fill(); }
      ctx.globalAlpha = 1;
    }
  }
  /* ---------- شاحنة نقل المنتجات: تجي من الطريق العام، تقف قدام بيت المزارع، تحمّل وتروح للسوق ثم ترجع بالعملات ---------- */
  var TKC = C.TRUCK, TK_V = 1.8, TKP = null, TK_STOP = 26;
  var TK_S0 = TK_V * (TKC.ARR / 1000 - 2 * 4 / TK_V) + 4, TK_S1 = 3 + TK_V * (TKC.LEAVE / 1000 - 2 * 3 / TK_V);   // مسافة الوصول والمغادرة
  var TK_ROUTES = [   // الطريق يجي من الغابة الشرقية
    { pts: [[TKC.STOP.x + TK_S0, TKC.STOP.z], [TKC.STOP.x, TKC.STOP.z], [TKC.STOP.x + TK_S1, TKC.STOP.z]] },   // الطريق الغربي انشال (مكانه الملاهي): تجي من الشرق وترجع للشرق
    { pts: [[TKC.STOP.x + TK_S0, TKC.STOP.z], [TKC.STOP.x, TKC.STOP.z], [TKC.STOP.x + TK_S1, TKC.STOP.z]] }
  ];
  TK_ROUTES.forEach(function (r) {
    var i, a, b, L = 0, hit = null;
    for (i = 0; i < r.pts.length - 1; i++) {
      a = r.pts[i]; b = r.pts[i + 1];
      if (a[1] === b[1] && a[1] === TKC.STOP.z && TKC.STOP.x >= Math.min(a[0], b[0]) && TKC.STOP.x <= Math.max(a[0], b[0])) hit = L + Math.abs(TKC.STOP.x - a[0]);
      L += Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]);
    }
    r.L = L; r.stop = hit;
  });
  TK_STOP = TK_ROUTES[0].stop;
  function tkArrive(t) {          // t بالثواني: سرعة ثابتة ثم فرملة ناعمة عند نقطة الوقوف
    var D = 4, td = 2 * D / TK_V, e1 = TKC.ARR / 1000 - td, k;
    if (t <= e1) return TK_STOP - D - TK_V * (e1 - t);
    k = Math.min(t - e1, td); return TK_STOP - D + TK_V * k - (TK_V / (2 * td)) * k * k;
  }
  function tkLeave(t) {           // t بالثواني: تسارع ناعم ثم سرعة ثابتة
    var D = 3, ta = 2 * D / TK_V;
    return t < ta ? (TK_V / (2 * ta)) * t * t : D + TK_V * (t - ta);
  }
  function routePos(r, s) {
    var pts = r.pts, i, a, b, len, t, ax;
    s = clamp(s, 0, r.L);
    for (i = 0; i < pts.length - 1; i++) {
      a = pts[i]; b = pts[i + 1]; len = Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]);
      if (s <= len || i === pts.length - 2) {
        t = len ? s / len : 0; ax = a[0] === b[0] ? 'z' : 'x';
        return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, ax: ax, dir: ax === 'x' ? (b[0] > a[0] ? 1 : -1) : (b[1] > a[1] ? 1 : -1) };
      }
      s -= len;
    }
  }
  function truckActor(now) {
    var d = G.data, tr = d && d.truck, e, ri, s, r, p, full = false, coins = false;
    if (!tr || tr.st === 'idle') return null;
    if (tr.st === 'trip') {
      e = now - tr.t0; ri = tr.n % 2;
      if (e < TKC.ARR) s = tkArrive(e / 1000);
      else if (e < TKC.ARR + TKC.LOAD) { s = TK_STOP; full = e > TKC.ARR + TKC.LOAD * .5; }
      else if (e < TKC.ARR + TKC.LOAD + TKC.LEAVE) { s = TK_STOP + tkLeave((e - TKC.ARR - TKC.LOAD) / 1000); full = true; }
      else if (e >= tr.dur - TKC.ARR && e < tr.dur) { ri = (tr.n + 1) % 2; s = tkArrive((e - (tr.dur - TKC.ARR)) / 1000); coins = true; }
      else return null;
    } else if (tr.st === 'parked') { ri = (tr.n + 1) % 2; s = TK_STOP; coins = true; }
    else { e = now - tr.t1; if (e >= TKC.LEAVE) return null; ri = (tr.n + 1) % 2; s = TK_STOP + tkLeave(e / 1000); }
    r = TK_ROUTES[ri]; p = routePos(r, s);
    p.kind = 't'; p.h = ELEV * Math.min(clamp(22 - p.x, 0, 1), clamp(p.x + 12, 0, 1));   // منحدر صغير بين الطريق العام وشارع المزرعة
    p.alpha = clamp(s / 2.5, 0, 1) * clamp((r.L - s) / 2.5, 0, 1);
    p.s = p.x + p.z; p.full = full; p.coins = coins;
    return p;
  }
  function drawTruck(c) {
    var hl = .9, hw = .33, d = c.dir, ax = c.ax, H = c.h || 0, k, q, cab0, cab1, bed0, bed1, bedH = 15, cabH = 17;
    function wp(s, a, h) { return ax === 'x' ? px(c.x + s, c.z + a, H + h) : px(c.x + a, c.z + s, H + h); }
    function face(pts, fill) { poly(ctx, pts, fill, 'rgba(0,0,0,.35)', .7); }
    function box(s0, s1, a0, a1, h0, h1, col) {
      face([wp(s0, a1, h1), wp(s1, a1, h1), wp(s1, a1, h0), wp(s0, a1, h0)], shade(col, .9));
      face([wp(s1, a1, h1), wp(s1, a0, h1), wp(s1, a0, h0), wp(s1, a1, h0)], shade(col, .68));
      face([wp(s0, a0, h1), wp(s1, a0, h1), wp(s1, a1, h1), wp(s0, a1, h1)], shade(col, 1.12));
    }
    if (d > 0) { bed0 = -hl; bed1 = hl * .3; cab0 = hl * .34; cab1 = hl; } else { cab0 = -hl; cab1 = -hl * .34; bed0 = -hl * .3; bed1 = hl; }
    ctx.save(); ctx.globalAlpha = c.alpha;
    poly(ctx, [wp(-hl - .1, -hw - .05, 0), wp(hl + .1, -hw - .05, 0), wp(hl + .1, hw + .1, 0), wp(-hl - .1, hw + .1, 0)], 'rgba(0,0,0,.26)');
    box(-hl, hl, -hw, hw, 3, 7, '#3a3d42');                                   // الشاسيه
    if (d > 0) {                                                               // نرسم الأبعد أولاً (الأقل s)
      box(bed0, bed1, -hw, hw, 7, bedH, '#3b8f3f'); ln(ctx, wp(bed0 + .06, hw, 11), wp(bed1 - .06, hw, 11), '#ffd75a', 2.2);
    } else { box(cab0, cab1, -hw, hw, 7, cabH, '#f2efe6'); }
    if (c.full) {                                                              // صناديق المنتجات فوق الصندوق
      var cols = ['#d9a441', '#c0742e', '#e8c765'], n = 0, si, ai, bs0 = bed0 + .07, bl = (bed1 - bed0 - .14) / 3;
      for (si = 0; si < 3; si++) for (ai = 0; ai < 2; ai++, n++) box(bs0 + si * bl, bs0 + (si + 1) * bl - .03, -hw + .05 + ai * (hw - .02), -hw + .05 + ai * (hw - .02) + hw - .1, bedH, bedH + 6 + ((si + ai) % 2) * 2, cols[n % 3]);
    }
    if (d > 0) { box(cab0, cab1, -hw, hw, 7, cabH, '#f2efe6'); }
    else { box(bed0, bed1, -hw, hw, 7, bedH, '#3b8f3f'); ln(ctx, wp(bed0 + .06, hw, 11), wp(bed1 - .06, hw, 11), '#ffd75a', 2.2);
      if (c.full) {   // الاتجاه المعاكس: الصناديق تظهر بعد رسم الصندوق
        var cols2 = ['#d9a441', '#c0742e', '#e8c765'], n2 = 0, sj, aj, bs1 = bed0 + .07, bl2 = (bed1 - bed0 - .14) / 3;
        for (sj = 0; sj < 3; sj++) for (aj = 0; aj < 2; aj++, n2++) box(bs1 + sj * bl2, bs1 + (sj + 1) * bl2 - .03, -hw + .05 + aj * (hw - .02), -hw + .05 + aj * (hw - .02) + hw - .1, bedH, bedH + 6 + ((sj + aj) % 2) * 2, cols2[n2 % 3]);
      } }
    // زجاج المقصورة
    var w0 = d > 0 ? cab0 + .12 : cab0 + .22, w1 = d > 0 ? cab1 - .22 : cab1 - .12;
    poly(ctx, [wp(w0, hw, cabH - 2.5), wp(w1, hw, cabH - 2.5), wp(w1, hw, cabH - 8.5), wp(w0, hw, cabH - 8.5)], '#27394b');
    if (d > 0) poly(ctx, [wp(hl, hw - .05, cabH - 2.5), wp(hl, -hw + .05, cabH - 2.5), wp(hl, -hw + .05, cabH - 8.5), wp(hl, hw - .05, cabH - 8.5)], '#1c2b3a');
    // الأضواء على الطرف الظاهر
    [-1, 1].forEach(function (sg) { var a = sg * hw * .62; poly(ctx, [wp(hl, a - .05, 6.5), wp(hl, a + .05, 6.5), wp(hl, a + .05, 4), wp(hl, a - .05, 4)], d > 0 ? '#fff6c8' : '#d3302a'); });
    // العجلات
    [-.66, -.1, .6].forEach(function (f) {
      q = wp(f * hl, hw, 3.4); ctx.fillStyle = '#16181b'; ctx.beginPath(); ctx.ellipse(q[0], q[1], 3.9, 3.5, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#a5a9ae'; ctx.beginPath(); ctx.ellipse(q[0], q[1], 1.6, 1.5, 0, 0, 7); ctx.fill();
    });
    if (c.coins) {                                                             // رجعت بالعملات: كيس ذهب فوق الصندوق
      q = wp((bed0 + bed1) / 2, 0, bedH + 3);
      ctx.font = '22px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#000'; ctx.fillText('💰', q[0], q[1] - 4 + Math.sin(time * 4) * 1.5);
    }
    ctx.restore();
  }
  function drawStation() {
    var x0 = -14, x1 = -7, z0 = -20.3, z1 = -19.3, h = 52, k, a;
    ctx.fillStyle = 'rgba(0,0,0,.14)'; poly(ctx, [px(x0, z0, 0), px(x1, z0, 0), px(x1, z1, 0), px(x0, z1, 0)], 'rgba(0,0,0,.14)');
    [x0 + .3, x1 - .3].forEach(function (x) { [z0 + .2, z1 - .2].forEach(function (z) { ln(ctx, px(x, z, 0), px(x, z, h), '#6b5a44', 3); }); });
    for (k = 0; k < 3; k++) ln(ctx, px(x0 + 1.2 + k * 1.9, z1 - .35, 0), px(x0 + 1.2 + k * 1.9 + .9, z1 - .35, 0), '#7a5530', 3);
    poly(ctx, [px(x0, z1, h + 5), px(x1, z1, h + 5), px(x1, z1, h), px(x0, z1, h)], '#b3412d', 'rgba(0,0,0,.3)', 1);
    poly(ctx, [px(x1, z1, h + 5), px(x1, z0, h + 5), px(x1, z0, h), px(x1, z1, h)], '#8c2f20', 'rgba(0,0,0,.3)', 1);
    poly(ctx, [px(x0, z0, h + 5), px(x1, z0, h + 5), px(x1, z1, h + 5), px(x0, z1, h + 5)], '#d8d2c0', 'rgba(0,0,0,.25)', 1);
    poly(ctx, [px(x0 + .8, z1, h + 5 + 14), px(x1 - .8, z1, h + 5 + 14), px(x1 - .8, z1, h + 5), px(x0 + .8, z1, h + 5)], '#1f5d3a', '#e9d28a', 1.5);
    a = px(x0 + .8, z1, h + 19);
    ctx.save(); ctx.translate(a[0], a[1]); ctx.transform(1, .5, 0, 1, 0, 0); ctx.fillStyle = '#ffe9a0'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('محطة القطار', (x1 - x0 - 1.6) * HW / 2, 7); ctx.restore();
  }
  function drawBankStuff() {
    var mx = MALL.x - 1, mz = MALL.z - 1, ex = MALL.x + MALL.w + 3, ez = MALL.z + MALL.d + 3, t, q, e;
    function rq(a, b, c, d) { return [px(a, b, 0), px(c, b, 0), px(c, d, 0), px(a, d, 0)]; }
    poly(ctx, [px(-15, -20.5, 0), px(-6, -20.5, 0), px(-6, -19, 0), px(-15, -19, 0)], lg(ctx, px(-15, -20.5, 0)[1], px(-6, -19, 0)[1], '#d6d2c6', '#bdb9ac'), '#9a968a', 1.5);
    ln(ctx, px(-15, -19.08, 0), px(-6, -19.08, 0), '#e9d98c', 2);
    poly(ctx, rq(TX0, TZ0, TX1, TZ1), null, '#a79f8a', 24);
    ctx.strokeStyle = '#5a4630'; ctx.lineWidth = 3; ctx.beginPath();
    for (t = TX0; t <= TX1; t += .55) {
      q = px(t, TZ0 - .32, 0); e = px(t, TZ0 + .32, 0); ctx.moveTo(q[0], q[1]); ctx.lineTo(e[0], e[1]);
      q = px(t, TZ1 - .32, 0); e = px(t, TZ1 + .32, 0); ctx.moveTo(q[0], q[1]); ctx.lineTo(e[0], e[1]);
    }
    for (t = TZ0; t <= TZ1; t += .55) {
      q = px(TX0 - .32, t, 0); e = px(TX0 + .32, t, 0); ctx.moveTo(q[0], q[1]); ctx.lineTo(e[0], e[1]);
      q = px(TX1 - .32, t, 0); e = px(TX1 + .32, t, 0); ctx.moveTo(q[0], q[1]); ctx.lineTo(e[0], e[1]);
    }
    ctx.stroke();
    poly(ctx, rq(TX0 - .2, TZ0 - .2, TX1 + .2, TZ1 + .2), null, '#4b4f55', 2.2); poly(ctx, rq(TX0 + .2, TZ0 + .2, TX1 - .2, TZ1 - .2), null, '#4b4f55', 2.2);
    [[21, TX1 + 1.5]].forEach(function (e) {   // طريق الغابة: الشاحنة تجي وتروح منه
      var z0 = TKC.STOP.z - .75, z1 = TKC.STOP.z + .75;
      poly(ctx, [px(e[0], z0 - .25, 0), px(e[1], z0 - .25, 0), px(e[1], z1 + .25, 0), px(e[0], z1 + .25, 0)], '#a99a78');
      poly(ctx, [px(e[0], z0, 0), px(e[1], z0, 0), px(e[1], z1, 0), px(e[0], z1, 0)], '#6d7075');
      ctx.save(); ctx.setLineDash([10, 8]); ln(ctx, px(e[0], TKC.STOP.z, 0), px(e[1], TKC.STOP.z, 0), '#e9d98c', 2); ctx.restore();
    });
    drawRoadCrossings();
    drawFactoryPads();
  }


  /* ---------- الشارع الوحيد (جهة المصانع): مستقيم وطويل، سيارات ذهاب وإياب على اليمين، إشارة مرور وممر مشاة وتقاطع سكة ---------- */
  function mod(a, n) { return ((a % n) + n) % n; }
  var CARCOL = ['#c8372d', '#2f5f9a', '#e9e9e6', '#3a7d52', '#8e9399', '#2b2f36', '#d9822b', '#6b3f8c', '#b9a47a'];
  var VT = {   // l: نصف الطول، w: نصف العرض، bh: ارتفاع الهيكل، ch: ارتفاع المقصورة، cab: مدى المقصورة (نسبة للأمام)
    sedan:  { l: .64, w: .27, bh: 8,  ch: 6.5, cab: [-.5, .3] },
    hatch:  { l: .56, w: .27, bh: 8,  ch: 7,   cab: [-.75, .4] },
    suv:    { l: .64, w: .3,  bh: 9,  ch: 8,   cab: [-.75, .5] },
    pickup: { l: .72, w: .29, bh: 9,  ch: 7,   cab: [.0, .62] },
    taxi:   { l: .64, w: .27, bh: 8,  ch: 6.5, cab: [-.5, .3] },
    bus:    { l: 1.0, w: .31, bh: 24, ch: 0,   cab: null }
  };
  var RD = { x0: BK0 + 1, x1: BK1 - 1, z0: -16, z1: -11, zc: -13.5 };   // الشارع: من أول الخريطة لآخرها، موازي للسكة وللمصانع
  var LANE = [{ dir: 1, z: -12.3, vmax: 2.6, next: 2 }, { dir: -1, z: -14.7, vmax: 2.6, next: 4 }];   // السير على اليمين: ذهاب (شرق) وإياب (غرب)
  var XW = { kind: 'road', x0: -1.6, x1: .6, z0: -15.9, z1: -11.1, cx: -.5, cz: -13.5, busy: false, waiting: false };   // ممر المشاة (امتداد طريق المزرعة الداخلي)
  var ZONES = [XW], STOPX = [XW.x0 - .5, XW.x1 + .5];   // خط التوقف لكل اتجاه
  var RGATE = [{ x: TX0, u: 2 * TW + TH + (TZ1 - RD.zc), k: 0, shut: false }, { x: TX1, u: TW + (RD.zc - TZ0), k: 0, shut: false }];   // تقاطعا السكة مع الشارع
  var VEH = [], trainPts = [], STREET = [], ROADP = [], SIG = { ph: 'G', t: 0 };

  function zoneHas(Z, x, z) { return x >= Z.x0 && x <= Z.x1 && z >= Z.z0 && z <= Z.z1; }
  function carLight() { return SIG.ph === 'G' ? 'green' : SIG.ph === 'Y' ? 'yellow' : 'red'; }
  function pedLight() { return SIG.ph === 'W' ? 'walk' : SIG.ph === 'F' ? 'flash' : 'dont'; }
  function zoneClear(Z) {   // يسمح للمشاة بالدخول فقط وقت إشارتهم الخضراء وبعد خلو الممر من السيارات
    var i, c, T;
    if (SIG.ph !== 'W') return false;
    for (i = 0; i < VEH.length; i++) { c = VEH[i]; T = VT[c.type]; if (c.p + T.l > Z.x0 - .25 && c.p - T.l < Z.x1 + .25) return false; }
    return true;
  }
  function stepSig(dt) {   // إشارة بزر المشاة: أخضر للسيارات حتى يوصل شخص وينتظر، ثم أصفر، أحمر للكل، مشي، وميض، أحمر للكل
    var S = SIG; S.t += dt;
    if (S.ph === 'G') { if (S.t > 8 && XW.waiting) { S.ph = 'Y'; S.t = 0; } }
    else if (S.ph === 'Y') { if (S.t > 2.4) { S.ph = 'R1'; S.t = 0; } }
    else if (S.ph === 'R1') { if (S.t > 1.4) { S.ph = 'W'; S.t = 0; } }
    else if (S.ph === 'W') { if (S.t > 9) { S.ph = 'F'; S.t = 0; } }
    else if (S.ph === 'F') { if (S.t > 4) { S.ph = 'R2'; S.t = 0; } }
    else if (S.t > 1.6 && !XW.busy) { S.ph = 'G'; S.t = 0; }
  }
  function gateShut(g) {   // القطار قريب من التقاطع (قبله بـ 7 مربعات أو لسه ما عبر)
    var L4 = LP, i, d;
    for (i = 0; i < 6; i++) { d = mod(g.u - (tr.u - i * 1.8) + L4 / 2, L4) - L4 / 2; if (d > -2 && d < 8.5) return true; }
    return false;
  }
  function mkCar(lane, p, v) {
    var r = Math.random(), type = r < .3 ? 'sedan' : r < .45 ? 'hatch' : r < .6 ? 'suv' : r < .72 ? 'pickup' : r < .92 ? 'taxi' : 'bus', L = LANE[lane], c;
    c = { lane: lane, p: p, v: v, type: type, vmax: L.vmax * (.82 + Math.random() * .3) * (type === 'bus' ? .85 : 1), kind: 'v', brk: false, ax: 'x', dir: L.dir, jit: (Math.random() - .5) * .16, wr: Math.random() * 6 };
    c.col = type === 'bus' ? '#f2f0e8' : type === 'taxi' ? '#f4f1e8' : CARCOL[Math.floor(Math.random() * CARCOL.length)];
    c.x = p; c.z = L.z + c.jit; c.s = c.x + c.z;
    return c;
  }
  function initVeh() {
    var l, p;
    VEH = []; SIG.ph = 'G'; SIG.t = 0;
    for (l = 0; l < 2; l++) {
      LANE[l].next = 1 + Math.random() * 4; p = RD.x0 + 6 + Math.random() * 8;
      while (p < RD.x1 - 6) { VEH.push(mkCar(l, LANE[l].dir > 0 ? p : RD.x0 + RD.x1 - p, LANE[l].vmax * .85)); p += 11 + Math.random() * 12; }
    }
    stepVeh(0);
  }
  function stepVeh(dt) {
    var i, j, k, c, o, l, T, dir, front, gap, vl, dist, g, cl, acc, v, dv, sx, ex, free, gt, keep = [];
    stepSig(dt);
    RGATE.forEach(function (q) { q.shut = gateShut(q); q.k = clamp(q.k + (q.shut ? .8 : -.6) * dt, 0, 1); });
    for (l = 0; l < 2; l++) {                       // دخول سيارات جديدة من طرفي الشارع
      LANE[l].next -= dt;
      if (LANE[l].next <= 0 && VEH.length < 26) {
        ex = LANE[l].dir > 0 ? RD.x0 : RD.x1; free = true;
        for (j = 0; j < VEH.length; j++) if (VEH[j].lane === l && Math.abs(VEH[j].p - ex) < 9) free = false;
        if (free) { VEH.push(mkCar(l, ex, LANE[l].vmax * .85)); LANE[l].next = 2.2 + Math.random() * 5.5; } else LANE[l].next = .5;
      }
    }
    for (i = 0; i < VEH.length; i++) {
      c = VEH[i]; l = LANE[c.lane]; T = VT[c.type]; dir = l.dir; front = c.p + dir * T.l; gap = 1e9; vl = c.vmax; v = c.v;
      for (j = 0; j < VEH.length; j++) {            // السيارة التي أمامي بنفس المسار
        o = VEH[j]; if (o === c || o.lane !== c.lane) continue;
        dist = (o.p - c.p) * dir; if (dist <= 0) continue;
        g = dist - T.l - VT[o.type].l; if (g < gap) { gap = g; vl = o.v; }
      }
      dist = (STOPX[c.lane] - front) * dir;         // إشارة المرور وممر المشاة
      if (dist > 0) {
        cl = carLight();
        if (XW.busy || cl === 'red' || (cl === 'yellow' && v * v / (2 * Math.max(dist, .05)) < 3.4)) { g = dist + .45; if (g < gap) { gap = g; vl = 0; } }
      }
      for (k = 0; k < 2; k++) {                     // تقاطع السكة: القطار قريب = توقف قبل الخط
        gt = RGATE[k]; if (!gt.shut) continue;
        dist = (gt.x - dir * 1.9 - front) * dir;
        if (dist > 0) { g = dist + .45; if (g < gap) { gap = g; vl = 0; } }
      }
      acc = 1.15 * (1 - Math.pow(v / c.vmax, 4));   // نموذج IDM: تسارع طبيعي وفرملة ناعمة ومسافة أمان
      if (gap < 80) { dv = v - vl; sx = .6 + Math.max(0, v * .9 + v * dv / (2 * Math.sqrt(1.15 * 2.2))); acc -= 1.15 * Math.pow(sx / Math.max(gap, .08), 2); }
      acc = clamp(acc, -7, 1.15);
      c.brk = acc < -.35 || (v < .2 && gap < 3);
      c.v = Math.max(0, v + acc * dt); c.p += dir * c.v * dt; c.wr += c.v * dt * 2.6;
      c.x = c.p; c.z = l.z + c.jit; c.s = c.x + c.z;
      if (dir > 0 ? c.p < RD.x1 + 2 : c.p > RD.x0 - 2) keep.push(c);
    }
    VEH = keep;
  }
  function buildStreet() {   // أعمدة الإشارة والتقاطعات والإنارة + ترقيع الإسفلت
    var x, k, r = rng(77);
    STREET = [
      { kind: 'g', t: 'car', x: STOPX[0] - .45, z: RD.z1 - .3 }, { kind: 'g', t: 'car', x: STOPX[1] + .45, z: RD.z0 - .28 },
      { kind: 'g', t: 'ped', x: XW.x0 - .1, z: RD.z1 - .3 }, { kind: 'g', t: 'ped', x: XW.x1 + .1, z: RD.z0 - .28 }
    ];
    RGATE.forEach(function (g, gi) {
      STREET.push({ kind: 'g', t: 'gate', gi: gi, x: g.x - 1.55, z: RD.z1 - .3, dz: RD.zc - (RD.z1 - .3) });
      STREET.push({ kind: 'g', t: 'gate', gi: gi, x: g.x + 1.55, z: RD.z0 - .28, dz: RD.zc - (RD.z0 - .28) });
    });
    for (x = -64; x < 76; x += 15) if (Math.abs(x - XW.cx) > 4 && Math.abs(x - RGATE[0].x) > 4 && Math.abs(x - RGATE[1].x) > 4) STREET.push({ kind: 'g', t: 'lamp', x: x, z: RD.z0 - .3 });
    STREET.forEach(function (o) { o.s = o.x + o.z; });
    ROADP = [];
    for (k = 0; k < 90; k++) { x = RD.x0 + r() * (RD.x1 - RD.x0); ROADP.push({ x: x, w: .5 + r() * 1.7, z: RD.z0 + .3 + r() * 4, h: .12 + r() * .35, c: r() > .5 ? 'rgba(0,0,0,.10)' : 'rgba(255,255,255,.05)' }); }
  }
  buildStreet();
  function bx(x0, x1, z0, z1, h0, h1, top, zc, xc, H) {
    H = H || 0;
    poly(ctx, [px(x0, z1, H + h1), px(x1, z1, H + h1), px(x1, z1, H + h0), px(x0, z1, H + h0)], zc, 'rgba(0,0,0,.28)', .8);
    poly(ctx, [px(x1, z1, H + h1), px(x1, z0, H + h1), px(x1, z0, H + h0), px(x1, z1, H + h0)], xc, 'rgba(0,0,0,.28)', .8);
    poly(ctx, [px(x0, z0, H + h1), px(x1, z0, H + h1), px(x1, z1, H + h1), px(x0, z1, H + h1)], top, 'rgba(0,0,0,.22)', .8);
  }
  function shade(col, k) {   // تفتيح/تغميق لون #rrggbb
    var n = parseInt(col.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    r = clamp(Math.round(r * k), 0, 255); g = clamp(Math.round(g * k), 0, 255); b = clamp(Math.round(b * k), 0, 255);
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }
  function drawVeh(c) {
    var T = VT[c.type], hl = T.l, hw = T.w, ax = c.ax, d = c.dir, bh = T.bh, col = c.col, bus = c.type === 'bus', sd, ed, k, f0, f1, s0, s1, ch = T.ch, e, wpos, q;
    function wp(s, a, h) { return ax === 'x' ? px(c.x + s, c.z + a, h) : px(c.x + a, c.z + s, h); }
    function quad(pts, fill, st, lw) { poly(ctx, pts, fill, st || null, lw || 0); }
    // ظل
    quad([wp(-hl - .1, -hw - .05, 0), wp(hl + .1, -hw - .05, 0), wp(hl + .1, hw + .1, 0), wp(-hl - .1, hw + .1, 0)], 'rgba(0,0,0,.26)');
    // الهيكل
    quad([wp(-hl, hw, bh), wp(hl, hw, bh), wp(hl, hw, 3), wp(-hl, hw, 3)], shade(col, .9), 'rgba(0,0,0,.35)', .7);          // الجانب الظاهر
    quad([wp(hl, hw, bh), wp(hl, -hw, bh), wp(hl, -hw, 3), wp(hl, hw, 3)], shade(col, .68), 'rgba(0,0,0,.35)', .7);         // الطرف الظاهر
    if (c.type === 'pickup') {                                                                                                // صندوق الحمولة
      quad([wp(-hl, -hw, bh), wp(hl * .0, -hw, bh), wp(hl * .0, hw, bh), wp(-hl, hw, bh)], '#2d2f33', 'rgba(0,0,0,.4)', .6);
    } else quad([wp(-hl, -hw, bh), wp(hl, -hw, bh), wp(hl, hw, bh), wp(-hl, hw, bh)], c.type === 'taxi' ? '#f29a2e' : shade(col, 1.12), 'rgba(0,0,0,.25)', .7);
    ln(ctx, wp(-hl + .05, hw, bh - 1.2), wp(hl - .05, hw, bh - 1.2), 'rgba(255,255,255,.28)', 1);                            // لمعة
    if (c.type === 'taxi') quad([wp(-hl, hw, bh - 2.4), wp(hl, hw, bh - 2.4), wp(hl, hw, bh - 4.4), wp(-hl, hw, bh - 4.4)], '#f08a1c');   // شريط التكسي البرتقالي
    if (bus) {                                                                                                                 // نوافذ الحافلة وشريط ملوّن
      ln(ctx, wp(-hl, hw, 9), wp(hl, hw, 9), '#2f6ea5', 3);
      for (k = 0; k < 6; k++) { s0 = -hl + .1 + k * (2 * hl - .2) / 6; quad([wp(s0, hw, 21), wp(s0 + .22, hw, 21), wp(s0 + .22, hw, 12), wp(s0, hw, 12)], '#22384c'); }
      quad([wp(hl, hw - .04, 21), wp(hl, -hw + .04, 21), wp(hl, -hw + .04, 11), wp(hl, hw - .04, 11)], '#1b2b3b');
      bx(-.3, .3, -.15, .15, 0, 2.5, '#d8d6cc', '#bdbbb0', '#a9a79c', bh);
    } else {
      f0 = T.cab[0]; f1 = T.cab[1]; s0 = d > 0 ? f0 * hl : -f1 * hl; s1 = d > 0 ? f1 * hl : -f0 * hl;          // المقصورة
      e = .14 * hl; var ci = hw * .84;
      quad([wp(s0 + e, ci, bh + ch), wp(s1 - e, ci, bh + ch), wp(s1, ci, bh), wp(s0, ci, bh)], '#27394b', 'rgba(0,0,0,.4)', .7);          // زجاج جانبي
      quad([wp(s1 - e, ci, bh + ch), wp(s1 - e, -ci, bh + ch), wp(s1, -ci, bh), wp(s1, ci, bh)], '#1c2b3a', 'rgba(0,0,0,.4)', .7);        // زجاج أمامي/خلفي
      quad([wp(s0 + e, -ci, bh + ch), wp(s1 - e, -ci, bh + ch), wp(s1 - e, ci, bh + ch), wp(s0 + e, ci, bh + ch)], shade(col, 1.08), 'rgba(0,0,0,.3)', .7);   // السقف
      ln(ctx, wp((s0 + s1) / 2 + e * .1, ci, bh + ch), wp((s0 + s1) / 2 - e * .1, ci, bh), shade(col, .85), 1.6);                       // عمود الباب
      if (c.type === 'taxi') bx(-.08, .08, -.1, .1, 0, 3, '#fff3b0', '#f0d86a', '#cfb54a', bh + ch);
      ln(ctx, wp(s0 * .5 + s1 * .5 + .05, hw, bh - 1), wp(s0 * .5 + s1 * .5 + .05, hw, 4.2), 'rgba(0,0,0,.25)', .8);                    // خط الباب
    }
    // الأضواء على الطرف الظاهر
    var head = d > 0, gg;
    quad([wp(hl, hw, 5.2), wp(hl, -hw, 5.2), wp(hl, -hw, 3.2), wp(hl, hw, 3.2)], '#202327', 'rgba(0,0,0,.4)', .6);                  // المصدّ
    if (!bus) quad([wp(hl, .1, 6.1), wp(hl, -.1, 6.1), wp(hl, -.1, 4.5), wp(hl, .1, 4.5)], '#f1efe3', 'rgba(0,0,0,.35)', .5);        // لوحة الأرقام
    [-1, 1].forEach(function (sgn) {
      var a = sgn * hw * .62;
      quad([wp(hl, a - .05, bh - 1), wp(hl, a + .05, bh - 1), wp(hl, a + .05, bh - 3.2), wp(hl, a - .05, bh - 3.2)], head ? '#fff6c8' : (c.brk ? '#ff2a1c' : '#9e231c'));
    });
    if (!head && c.brk) {                                                                                                          // وهج أضواء الفرامل
      q = wp(hl + .05, 0, bh - 2); gg = ctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], 12);
      gg.addColorStop(0, 'rgba(255,60,40,.6)'); gg.addColorStop(1, 'rgba(255,60,40,0)'); ctx.fillStyle = gg; ctx.fillRect(q[0] - 12, q[1] - 12, 24, 24);
    }
    // العجلات
    [-.58, .58].forEach(function (f) {
      q = wp(f * hl, hw, 3.4);
      ctx.fillStyle = '#16181b'; ctx.beginPath(); ctx.ellipse(q[0], q[1], 3.5, 3.2, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#a5a9ae'; ctx.beginPath(); ctx.ellipse(q[0], q[1], 1.5, 1.4, 0, 0, 7); ctx.fill();
      var sp = c.wr || 0; ctx.strokeStyle = '#4a4e54'; ctx.lineWidth = .7; ctx.beginPath();
      ctx.moveTo(q[0] + Math.cos(sp) * 1.3, q[1] + Math.sin(sp) * 1.2); ctx.lineTo(q[0] - Math.cos(sp) * 1.3, q[1] - Math.sin(sp) * 1.2); ctx.stroke();   // دوران العجلة
    });
  }

  /* ---------- الناس: مشاة بملابس وأشكال متنوعة، يتوقفون عند الرصيف حتى تمر السيارة أو القطار ---------- */
  var WR = [
    { p: [[-.5, -.5], [10.5, -.5], [10.5, 10.2], [-.5, 10.2]], loop: 1 },
    { p: [[-.5, 20.5], [-.5, 10.2], [10.5, 10.2], [10.5, 20.5]] },   // ممنوع أي مسار داخل أرض بيت المزارع
    { p: [[-.5, -6.3], [-.5, -16.55]], cross: 1 }   // طريق المزرعة الداخلي ← ممر المشاة ← الرصيف المقابل (بإشارة المرور)
  ], walkers = [], NOGO = { x0: .2, x1: 9.8, z0: .2, z1: 9.8 };
  var SKIN = ['#e3b78f', '#c58d62', '#f0c9a2', '#a8714a', '#d9a577'], HAIR = ['#1f1a17', '#2e231b', '#3d2c20', '#14110f', '#5a4636'];
  var PEOPLE = [   // نوع الشخص: لباس طويل (ثوب/عباءة) أو عادي
    { t: 'thobe', cl: ['#f1ede2', '#e4dfd0'], head: 'ghutra', gh: '#f7f5ef' },
    { t: 'woman', cl: ['#25262b', '#1b1c20'], head: 'hijab', sc: '#2b2c31' },
    { t: 'casual', cl: ['#3f6aa5', '#2d4f82'], pants: '#2f3a4f', head: 'hair' },
    { t: 'boy', cl: ['#d9a23a', '#b98324'], pants: '#3b4a63', head: 'hair', k: 1 },
    { t: 'woman', cl: ['#7a3b52', '#5f2b3f'], head: 'hijab', sc: '#d8c7cf' },
    { t: 'thobe', cl: ['#b8b2a2', '#a39d8c'], head: 'ghutra', gh: '#c9362f' },
    { t: 'girl', cl: ['#c7507a', '#a63c61'], head: 'hijab', sc: '#f2e3ea', k: 1 },
    { t: 'casual', cl: ['#4c8a5a', '#386e45'], pants: '#3a3a3f', head: 'hair' },
    { t: 'woman', cl: ['#2f5c7e', '#234862'], head: 'hijab', sc: '#e9edf0' },
    { t: 'casual', cl: ['#a8433a', '#8a332b'], pants: '#40434d', head: 'cap' },
    { t: 'boy', cl: ['#5a8fd0', '#436fa8'], pants: '#2e3340', head: 'cap', k: 1 },
    { t: 'thobe', cl: ['#ece6d6', '#d9d2bf'], head: 'ghutra', gh: '#f7f5ef' },
    { t: 'casual', cl: ['#8d6bb0', '#6f5192'], pants: '#2b2d36', head: 'hair' }
  ];
  function rLen(R) { var j, n = R.p.length, a, b; R.cum = [0]; R.len = 0; for (j = 1; j < n; j++) { R.len += Math.abs(R.p[j][0] - R.p[j - 1][0]) + Math.abs(R.p[j][1] - R.p[j - 1][1]); R.cum.push(R.len); } if (R.loop) R.len += Math.abs(R.p[0][0] - R.p[n - 1][0]) + Math.abs(R.p[0][1] - R.p[n - 1][1]); }
  function initWalkers() {
    var r = rng(55), defs = [[0, 4], [1, 3], [2, 2]], i = 0, k, R, w, P;
    WR.forEach(rLen); walkers = [];
    defs.forEach(function (d) {
      for (k = 0; k < d[1]; k++) {
        R = WR[d[0]]; P = PEOPLE[i++ % PEOPLE.length];
        walkers.push({ r: R, d: R.cross ? r() * 4.2 : r() * R.len, s: 0, dir: R.loop ? (k % 2 ? 1 : -1) : (r() > .5 ? 1 : -1), v: (P.k ? .55 : .5) + r() * .3, dw: 0, P: P, sk: SKIN[Math.floor(r() * SKIN.length)], hc: HAIR[Math.floor(r() * HAIR.length)], ph: r() * 6, kind: 'w', x: 0, z: 0, h: 0, hid: false, walk: false, fx: 1, front: true });
      }
    });
    stepWalkers(0);
  }
  function wPosAt(R, s) {
    var P = R.p, n = P.length, j, a, b, d, t, last = R.loop ? n : n - 1;
    for (j = 0; j < last; j++) {
      a = P[j]; b = P[(j + 1) % n]; d = Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]);
      if (s <= R.cum[j] + d || j === last - 1) { t = Math.max(0, Math.min(1, (s - R.cum[j]) / d)); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
    }
    return P[0];
  }
  function stepWalkers(dt) {
    var i, Z, w, R, nd, np, q, e, blocked, dx, dy, moved;
    for (i = 0; i < ZONES.length; i++) { Z = ZONES[i]; Z.busy = walkers.some(function (v) { return !v.hid && zoneHas(Z, v.x, v.z); }); Z.waiting = walkers.some(function (v) { return !v.hid && v.wt > .35; }); }
    walkers.forEach(function (w) {
      R = w.r; blocked = false; moved = false;
      if (w.dw > 0) { w.dw -= dt; w.walk = false; if (w.dw <= 0) w.hid = false; }
      else {
        nd = w.d + w.dir * w.v * (zoneHas(XW, w.x, w.z) ? 1.5 : 1) * dt; if (R.loop) nd = mod(nd, R.len);
        np = wPosAt(R, nd);
        for (i = 0; i < ZONES.length; i++) { Z = ZONES[i]; if (!zoneHas(Z, w.x, w.z) && zoneHas(Z, np[0], np[1]) && !zoneClear(Z)) blocked = true; }
        if (blocked) { w.walk = false; w.wt = (w.wt || 0) + dt; }
        else {
          w.wt = 0; w.d = nd; w.walk = dt > 0; moved = true; w.ph += dt * w.v * 9.5;
          if (!R.loop && (w.d >= R.len || w.d <= 0)) { w.hid = !!(R.mall && w.d >= R.len); w.d = w.d <= 0 ? 0 : R.len; w.dir = -w.dir; w.dw = R.cross ? 20 + Math.random() * 30 : 3 + Math.random() * 5; w.walk = false; }
        }
      }
      q = wPosAt(R, w.d);
      if (moved) { dx = (q[0] - w.x) - (q[1] - w.z); dy = (q[0] - w.x) + (q[1] - w.z); if (Math.abs(dx) + Math.abs(dy) > 1e-5) { w.fx = dx >= 0 ? 1 : -1; w.front = dy >= 0; } }
      w.x = q[0]; w.z = q[1]; w.s = w.x + w.z;
      e = Math.max(LD0 - w.x, w.x - LD1, LD0 - w.z, w.z - LD1, 0); w.h = ELEV * (1 - Math.min(e, 1));
    });
  }
  /* رسم شخص: o = { x,z,h, fx, front, walk, ph, P, sk, hc, sc, tool } */
  function drawPerson(o) {
    var P = o.P, q = px(o.x, o.z, o.h), s = o.sc || (P.k ? 1.12 : 1.5), sw = o.walk ? Math.sin(o.ph) : 0, bob = o.walk ? Math.abs(Math.cos(o.ph)) * .9 : 0,
        yb = -bob, long = P.t === 'thobe' || P.t === 'woman' || P.t === 'girl', cl = P.cl, g, hy = yb - 22;
    ctx.save(); ctx.translate(q[0], q[1]); ctx.scale(s * o.fx, s);
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(0, .8, 5.4, 1.9, 0, 0, 7); ctx.fill();
    function arm(side, swing) {   // ذراع: كم + يد
      var sx = side * 3.7, ex = side * 4 + swing * 1.1, ey = yb - 8.6;
      ctx.lineCap = 'round'; ln(ctx, [sx, yb - 16.2], [ex, ey], cl[1], 2.7); ctx.fillStyle = o.sk; ctx.beginPath(); ctx.arc(ex, ey + .9, 1.25, 0, 7); ctx.fill();
    }
    arm(-1, -sw * 2.2);     // الذراع البعيدة
    if (long) {
      ctx.fillStyle = '#1d1a18'; [-1, 1].forEach(function (sg) { ctx.beginPath(); ctx.ellipse(sg * 1.7 + sg * sw * 1.4, -.5, 1.9, 1, 0, 0, 7); ctx.fill(); });
      g = ctx.createLinearGradient(-4.6, 0, 4.6, 0); g.addColorStop(0, cl[0]); g.addColorStop(1, cl[1]);
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-3.7, yb - 17); ctx.quadraticCurveTo(0, yb - 18.4, 3.7, yb - 17); ctx.lineTo(4.8 + sw * .5, yb - 1.6); ctx.lineTo(-4.8 + sw * .5, yb - 1.6); ctx.closePath(); ctx.fill();
      if (P.t === 'thobe') { ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = .7; ctx.beginPath(); ctx.moveTo(0, yb - 17); ctx.lineTo(0, yb - 11); ctx.stroke(); }
      else { ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = .8; ctx.beginPath(); ctx.moveTo(-1, yb - 16); ctx.lineTo(-2.4, yb - 2); ctx.stroke(); }
    } else {
      ctx.lineCap = 'round';
      ln(ctx, [-1.4, yb - 8], [-1.5 + sw * 2.8, -1], P.pants, 2.9); ln(ctx, [1.4, yb - 8], [1.5 - sw * 2.8, -1], P.pants, 2.9);
      ctx.fillStyle = '#1d1a18'; ctx.beginPath(); ctx.ellipse(-1.5 + sw * 2.8, -.4, 1.9, 1, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.ellipse(1.5 - sw * 2.8, -.4, 1.9, 1, 0, 0, 7); ctx.fill();
      g = ctx.createLinearGradient(-3.8, 0, 3.8, 0); g.addColorStop(0, cl[0]); g.addColorStop(1, cl[1]);
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-3.7, yb - 16.6); ctx.quadraticCurveTo(0, yb - 18, 3.7, yb - 16.6); ctx.lineTo(3.2, yb - 7); ctx.lineTo(-3.2, yb - 7); ctx.closePath(); ctx.fill();
      ctx.fillStyle = P.pants; ctx.fillRect(-3.2, yb - 8, 6.4, 1.6);
    }
    arm(1, sw * 2.2);       // الذراع القريبة
    if (o.tool) drawTool(o.tool, 4 + sw * 2.4, yb - 8);
    // العنق والرأس
    ctx.fillStyle = shade(o.sk, .85); ctx.fillRect(-1.3, yb - 19, 2.6, 2.2);
    g = ctx.createRadialGradient(-1, hy - 1, .5, 0, hy, 4.4); g.addColorStop(0, shade(o.sk, 1.1)); g.addColorStop(1, shade(o.sk, .88));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, hy, 3.1, 3.5, 0, 0, 7); ctx.fill();
    if (o.front) { ctx.fillStyle = '#2a1d17'; ctx.beginPath(); ctx.arc(-1.2, hy + .1, .55, 0, 7); ctx.arc(1.2, hy + .1, .55, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(120,50,40,.7)'; ctx.lineWidth = .5; ctx.beginPath(); ctx.moveTo(-.8, hy + 1.8); ctx.lineTo(.8, hy + 1.8); ctx.stroke(); }
    var hd = P.head;
    if (o.hat) hd = 'straw';
    if (hd === 'hair' || hd === 'cap') {
      ctx.fillStyle = o.hc; ctx.beginPath();
      if (o.front) ctx.ellipse(0, hy - 1.4, 3.3, 2.5, 0, Math.PI, 0); else ctx.ellipse(0, hy - .2, 3.3, 3.6, 0, 0, 7);
      ctx.fill();
      if (hd === 'cap') { ctx.fillStyle = cl[1]; ctx.beginPath(); ctx.ellipse(0, hy - 1.8, 3.4, 2.1, 0, Math.PI, 0); ctx.fill(); ctx.fillRect(o.front ? 0 : -3.6, hy - 1.8, 4.6, .9); }
    } else if (hd === 'ghutra') {
      ctx.fillStyle = P.gh; ctx.beginPath(); ctx.moveTo(-4.3, yb - 16.2); ctx.quadraticCurveTo(-4.6, hy - 2.5, 0, hy - 4); ctx.quadraticCurveTo(4.6, hy - 2.5, 4.3, yb - 16.2); ctx.lineTo(3.2, yb - 17); ctx.lineTo(3, hy + 1.6);
      if (o.front) ctx.quadraticCurveTo(0, hy - 1.1, -3, hy + 1.6); else ctx.lineTo(-3, hy + 1.6);
      ctx.lineTo(-3.2, yb - 17); ctx.closePath(); ctx.fill();
      if (!o.front) { ctx.beginPath(); ctx.ellipse(0, hy, 3.5, 3.9, 0, 0, 7); ctx.fill(); }
      ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.ellipse(0, hy - 2.7, 3.3, 1, 0, 0, 7); ctx.stroke();
    } else if (hd === 'hijab') {
      ctx.fillStyle = P.sc; ctx.beginPath(); ctx.moveTo(-4.4, yb - 14.5); ctx.quadraticCurveTo(-4.8, hy - 2, 0, hy - 4.2); ctx.quadraticCurveTo(4.8, hy - 2, 4.4, yb - 14.5); ctx.lineTo(2.8, yb - 17); ctx.lineTo(2.6, hy + .2);
      if (o.front) { ctx.quadraticCurveTo(0, hy - 1.2, -2.6, hy + .2); } else ctx.lineTo(-2.6, hy + .2);
      ctx.lineTo(-2.8, yb - 17); ctx.closePath(); ctx.fill();
      if (!o.front) { ctx.beginPath(); ctx.ellipse(0, hy, 3.5, 3.9, 0, 0, 7); ctx.fill(); }
    } else if (hd === 'straw') {
      ctx.fillStyle = '#e2c46a'; ctx.beginPath(); ctx.ellipse(0, hy - 2, 7, 2, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#cfae52'; ctx.beginPath(); ctx.ellipse(0, hy - 3, 3.7, 2.6, 0, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#7a5a2a'; ctx.fillRect(-3.7, hy - 3.4, 7.4, .9);
    }
    ctx.restore();
  }
  function drawTool(tool, x, y) {   // أدوات المزارع في يده
    ctx.save(); ctx.lineCap = 'round';
    if (tool === 'hoe') { ln(ctx, [x, y + 2], [x + 5, y - 15], '#7a5430', 1.5); ln(ctx, [x + 5, y - 15], [x + 1.5, y - 16.5], '#9a9ea3', 2.4); }
    else if (tool === 'water') { ctx.fillStyle = '#4a86b8'; ctx.fillRect(x - 2, y - 1, 6, 5); ln(ctx, [x + 4, y + 1], [x + 8, y - 2], '#3a6c96', 1.6); ctx.fillStyle = '#7fc8ff'; ctx.beginPath(); ctx.arc(x + 9.5, y + 1.5, .9, 0, 7); ctx.fill(); }
    else if (tool === 'plant') { ctx.fillStyle = '#c9a15a'; ctx.fillRect(x - 2, y - 1, 5, 4); ctx.fillStyle = '#6fc24f'; ctx.fillRect(x - 1, y - 3, 3, 2); }
    else { ctx.fillStyle = '#b98a4a'; ctx.beginPath(); ctx.ellipse(x + 1, y + 2, 4.2, 3, 0, 0, 7); ctx.fill(); ctx.fillStyle = tool === 'eggs' ? '#fbf6e8' : '#e6b93a'; ctx.beginPath(); ctx.ellipse(x + 1, y, 3, 1.4, 0, 0, 7); ctx.fill(); }
    ctx.restore();
  }
  function drawWalker(w) { drawPerson({ x: w.x, z: w.z, h: w.h, fx: w.fx, front: w.front, walk: w.walk, ph: w.ph, P: w.P, sk: w.sk, hc: w.hc }); }

  /* ---------- المزارع الآلي + حظيرة الدجاج ---------- */
  var hens = [], HOME = { x: 5.1, z: 8.4 };
  var FARMER = { kind: 'f', x: HOME.x, z: HOME.z, h: ELEV, s: HOME.x + HOME.z, fx: 1, front: true, walk: false, ph: 0, path: [], task: null, act: 0, idle: 1, tool: null, bad: {},
                 P: { t: 'thobe', cl: ['#b9a98a', '#9d8d6e'], head: 'straw', gh: '#fff' }, sk: '#b98558', hc: '#2a211a', hat: true };
  function blockedTile(x, z) {
    if (x < X0 || x >= X1 || z < X0 || z >= X1) return true;
    if (x >= 2 && x <= 7 && z >= 2 && z <= 6) return true;       // البيت والحوش
    if (G.isRanch(x, z)) return true;                            // أرض الحظيرة
    var t = G.data.tiles[x + ',' + z]; if (t && t.t === 'fence') return true;
    if (Grid.chunkOf(x, z) && !G.isOwned(x, z)) return true;
    return false;
  }
  function findPath(sx, sz, gx, gz) {
    var prev = {}, q = [[sx, sz]], i = 0, c, k, d, nx, nz, D = [[1, 0], [-1, 0], [0, 1], [0, -1]], out = [], cur;
    prev[sx + ',' + sz] = null;
    while (i < q.length) {
      c = q[i++]; if (c[0] === gx && c[1] === gz) break;
      for (d = 0; d < 4; d++) {
        nx = c[0] + D[d][0]; nz = c[1] + D[d][1]; k = nx + ',' + nz;
        if (k in prev) continue; if (blockedTile(nx, nz) && !(nx === gx && nz === gz)) continue;
        prev[k] = c; q.push([nx, nz]);
      }
    }
    if (!((gx + ',' + gz) in prev)) return null;
    cur = [gx, gz]; while (cur) { out.push([cur[0] + .5, cur[1] + .5]); cur = prev[cur[0] + ',' + cur[1]]; }
    out.reverse(); out.shift(); return out;
  }
  function farmerThink(now) {
    var d = G.data, fx = Math.floor(F.x), fz = Math.floor(F.z), best = {}, bd = {}, key, x, z, t, c, tot = 0, soil = 0, id, r;
    // البيع والشراء (في المتجر)
    if (d.milkStock >= 4) { r = G.sellMilk(); }
    if (d.milk2Stock >= 4) G.sellMilk2();
    if (d.stock3.wool + d.stock3.oeggs >= 4) G.sellProd3();
    var R3 = RZ3(), GP = R3 ? { x: R3.ox + 10, z: R3.oz + 7 } : null;
    var R2 = RZ2(), GM = R2 ? { x: R2.ox + 10, z: R2.oz + 7 } : null;
    var R = RZ(), GC = R ? { x: R.ox + 10, z: R.oz + 2 } : null, GG = R ? { x: R.ox + 10, z: R.oz + 7 } : null;
    if (d.eggStock >= 6) { r = G.sellEggs(); }
    var cs = 0; FW.CROP_ORDER.forEach(function (i) { cs += d.crops[i]; });
    if (cs >= 12) { FW.CROP_ORDER.forEach(function (i) { if (d.crops[i] > 0) G.sell(i); }); }
    FW.CROP_ORDER.forEach(function (i) { tot += d.seeds[i]; });
    function cons(tool, x, z) { var dd = Math.abs(x - fx) + Math.abs(z - fz); if (!(tool in bd) || dd < bd[tool]) { bd[tool] = dd; best[tool] = { tool: tool, x: x, z: z }; } }
    for (key in d.tiles) {
      t = d.tiles[key]; c = key.split(','); x = +c[0]; z = +c[1]; if (F.bad[key] > now) continue;
      if (t.t === 'soil') { soil++; if (tot > 0) cons('plant', x, z); }
      else if (t.t === 'crop') { G.advance(t, now); if (G.isRipe(t)) cons('harvest', x, z); else if (!G.isWet(t, now)) cons('water', x, z); }
    }
    if (tot > soil) d.chunks.forEach(function (ck) {                // أراضٍ فارغة تنتظر الحراثة
      var p = ck.split(','), cx = +p[0], cz = +p[1], xx, zz;
      for (zz = cz * C.PITCH; zz < cz * C.PITCH + C.CHUNK; zz++) for (xx = cx * C.PITCH; xx < cx * C.PITCH + C.CHUNK; xx++) {
        if (G.getTile(xx, zz) || G.isHouse(xx, zz) || G.isRanch(xx, zz) || F.bad[xx + ',' + zz] > now) continue; cons('hoe', xx, zz);
      }
    });
    if (GP && d.coop3.wool + d.coop3.oeggs >= 3) return { tool: 'prod3', x: GP.x, z: GP.z };
    if (GM && d.coop2.milk >= 2) return { tool: 'milk2', x: GM.x, z: GM.z };
    if (GC && d.coop.eggs >= 3) return { tool: 'eggs', x: GC.x, z: GC.z };
    if (GG && d.coop.milk >= 2) return { tool: 'milk', x: GG.x, z: GG.z };
    if (GC && d.coop.hens < C.PEN_MAX && d.coins >= C.HEN_COST + 60) return { tool: 'buyhen', x: GC.x, z: GC.z };
    if (GG && d.coop.goats < C.GOAT_MAX && d.coins >= C.GOAT_COST + 150) return { tool: 'buygoat', x: GG.x, z: GG.z };
    F.cnt = (F.cnt || 0) + 1;
    if (best.hoe && F.cnt % 3 === 0) return best.hoe;      // يوسّع الزراعة تدريجياً
    if (best.harvest) return best.harvest;
    if (best.water) return best.water;
    if (best.plant) return best.plant;
    if (best.hoe) return best.hoe;
    if (tot === 0 && d.coins >= 12) {                                // شراء بذور عند النفاد
      id = 'wheat'; r = G.buySeed(id, Math.max(1, Math.min(30, Math.floor(d.coins * .25 / CR[id].seed))));
      if (r.ok) { d.seed = id; return null; }
    }
    if (GC && d.coop.eggs >= 1) return { tool: 'eggs', x: GC.x, z: GC.z };
    if (GG && d.coop.milk >= 1) return { tool: 'milk', x: GG.x, z: GG.z };
    return null;
  }
  var F = FARMER;
  function stepFarmer(dt) {
    var d = G.data, now = Date.now(), tg, sp = 2.6, st, dx, dz, dist, r, pick, ok;
    if (!d) return;
    if (!d.auto) {                          // وضع يدوي: يرجع للبيت ويقف
      if (F.task) { F.task = null; F.path = []; }
      if (!F.path.length && Math.hypot(F.x - HOME.x, F.z - HOME.z) > .3) { F.path = findPath(Math.floor(F.x), Math.floor(F.z), Math.floor(HOME.x), Math.floor(HOME.z)) || []; F.path.push([HOME.x, HOME.z]); }
    } else if (!F.task && !F.path.length) {
      F.idle -= dt;
      if (F.idle <= 0) {
        F.task = farmerThink(now); F.idle = .3; F.tool = null;
        if (F.task) {
          F.path = findPath(Math.floor(F.x), Math.floor(F.z), F.task.x, F.task.z);
          if (!F.path) { F.bad[F.task.x + ',' + F.task.z] = now + 20000; F.task = null; F.path = []; }
          else { F.tool = F.task.tool === 'harvest' ? 'harvest' : F.task.tool; F.act = 0; }
        } else F.idle = 1.5;
      }
    }
    if (F.path.length) {                    // المشي
      tg = F.path[0]; dx = tg[0] - F.x; dz = tg[1] - F.z; dist = Math.hypot(dx, dz);
      if (dist < sp * dt + .02) { F.x = tg[0]; F.z = tg[1]; F.path.shift(); }
      else {
        F.x += dx / dist * sp * dt; F.z += dz / dist * sp * dt; F.walk = true; F.ph += dt * 9.5;
        F.fx = (dx - dz) >= 0 ? 1 : -1; F.front = (dx + dz) >= 0;
      }
      if (!F.path.length) F.act = .55;
    } else F.walk = false;
    if (!F.path.length && F.task) {         // يعمل بالأداة ثم ينفّذ
      F.walk = false; F.act -= dt;
      if (F.act <= 0) {
        tg = F.task; ok = false;
        if (tg.tool === 'eggs') { r = G.collectEggs(); ok = r.ok; }
        else if (tg.tool === 'milk') { r = G.collectMilk(); ok = r.ok; }
        else if (tg.tool === 'prod3') { r = G.collectProd3(); ok = r.ok; }
        else if (tg.tool === 'milk2') { r = G.collectMilk2(); ok = r.ok; }
        else if (tg.tool === 'buygoat') { r = G.buyGoat(); ok = r.ok; }
        else if (tg.tool === 'buyhen') { r = G.buyHen(); ok = r.ok; }
        else {
          pick = d.seed; if (tg.tool === 'plant') { FW.CROP_ORDER.some(function (i) { if (d.seeds[i] > 0) { d.seed = i; return true; } return false; }); }
          r = G.apply(tg.tool, tg.x, tg.z); d.seed = pick; ok = r.ok;
        }
        if (!ok) F.bad[tg.x + ',' + tg.z] = now + 15000;
        F.task = null; F.tool = null; F.idle = .15;
      }
    }
    F.h = ELEV; F.s = F.x + F.z; F.sc = 1.5;
  }
  /* ---------- أرض الحظيرة: نصف للدجاج ونصف للماعز ---------- */
  var goats = [], curRanch = '';
  function RZ3() { var d = G.data, p; if (!d || !d.ranch3) return null; p = d.ranch3.split(','); return { ox: +p[0] * C.PITCH, oz: +p[1] * C.PITCH }; }
  function RZ2() { var d = G.data, p; if (!d || !d.ranch2) return null; p = d.ranch2.split(','); return { ox: +p[0] * C.PITCH, oz: +p[1] * C.PITCH }; }
  function RZ() { var d = G.data, p; if (!d || !d.ranch) return null; p = d.ranch.split(','); return { ox: +p[0] * C.PITCH, oz: +p[1] * C.PITCH }; }
  function stepHens(dt) {
    var R = RZ(), n = R ? Math.min(G.data.coop.hens, C.PEN_MAX) : 0, m = R ? Math.min(G.data.coop.goats, C.GOAT_MAX) : 0, i, h, dx, dz, d, key = G.data && G.data.ranch || '';
    if (key !== curRanch) { curRanch = key; hens.length = 0; goats.length = 0; }
    if (!R) return;
    while (hens.length < n) hens.push({ x: R.ox + 1 + Math.random() * 8, z: R.oz + 2.5 + Math.random() * 1.9, tx: R.ox + 5, tz: R.oz + 3.4, t: Math.random() * 2, peck: 0, fx: 1, ph: Math.random() * 6, col: hens.length % 3 });
    hens.length = n;
    while (goats.length < m) goats.push({ x: R.ox + 1.5 + Math.random() * 7, z: R.oz + 7.3 + Math.random() * 1.8, tx: R.ox + 5, tz: R.oz + 8, t: Math.random() * 2, peck: 0, fx: 1, ph: Math.random() * 6, col: goats.length % 4 });
    goats.length = m;
    for (i = 0; i < n; i++) {
      h = hens[i];
      if (h.peck > 0) { h.peck -= dt; continue; }
      if (h.t > 0) { h.t -= dt; if (h.t <= 0 && Math.random() < .6) h.peck = .8 + Math.random() * 1.2; continue; }
      dx = h.tx - h.x; dz = h.tz - h.z; d = Math.hypot(dx, dz);
      if (d < .06) { h.t = .6 + Math.random() * 2.5; h.tx = R.ox + .8 + Math.random() * 8.4; h.tz = R.oz + 2.45 + Math.random() * 2; }
      else { h.x += dx / d * .42 * dt; h.z += dz / d * .42 * dt; h.ph += dt * 10; h.fx = (dx - dz) >= 0 ? 1 : -1; }
    }
    for (i = 0; i < m; i++) {
      h = goats[i];
      if (h.peck > 0) { h.peck -= dt; continue; }
      if (h.t > 0) { h.t -= dt; if (h.t <= 0 && Math.random() < .55) h.peck = 1.5 + Math.random() * 2.5; continue; }
      dx = h.tx - h.x; dz = h.tz - h.z; d = Math.hypot(dx, dz);
      if (d < .08) { h.t = 1 + Math.random() * 3; h.tx = R.ox + .9 + Math.random() * 8.2; h.tz = R.oz + 6.9 + Math.random() * 2.4; }
      else { h.x += dx / d * .3 * dt; h.z += dz / d * .3 * dt; h.ph += dt * 6; h.fx = (dx - dz) >= 0 ? 1 : -1; }
    }
  }
  /* ================= v18: حيوانات أكثر واقعية =================
     منحنيات بدل الدوائر + تظليل بالتدرّج + بقع مقصوصة على شكل الجسم + مشية بأربع أرجل + تنفس وذيل وأذن وغمزة */
  var TAU = 6.2832;
  function rnd(sd, i) { var v = Math.sin(sd * 12.9898 + i * 78.233) * 43758.5453; return v - Math.floor(v); }
  function ell(x, y, rx, ry, rot) { rot = rot || 0; ctx.moveTo(x + rx * Math.cos(rot), y + rx * Math.sin(rot)); ctx.ellipse(x, y, rx, ry, rot, 0, TAU); }
  function fe(x, y, rx, ry, rot, col) { ctx.fillStyle = col; ctx.beginPath(); ell(x, y, rx, ry, rot); ctx.fill(); }
  function groundShadow(rx, ry) { fe(0, .9, rx * 1.15, ry * 1.3, 0, 'rgba(0,0,0,.11)'); fe(0, .8, rx, ry, 0, 'rgba(0,0,0,.2)'); }
  function seg(a, b, w0, w1, col) {                          // قطعة مستدقّة (ساق/رقبة)
    var dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
    ctx.fillStyle = col; ctx.beginPath();
    ctx.moveTo(a[0] + nx * w0 / 2, a[1] + ny * w0 / 2); ctx.lineTo(b[0] + nx * w1 / 2, b[1] + ny * w1 / 2);
    ctx.lineTo(b[0] - nx * w1 / 2, b[1] - ny * w1 / 2); ctx.lineTo(a[0] - nx * w0 / 2, a[1] - ny * w0 / 2); ctx.closePath(); ctx.fill();
    fe(b[0], b[1], w1 / 2, w1 / 2, 0, col);
  }
  function limb(a, k, f, w0, w1, w2, col, hoof, mud) {       // ساق بمفصل + حافر
    seg(a, k, w0, w1, col); seg(k, f, w1, w2, col);
    if (mud) seg(k, f, w1 * .9, w2 * .9, mud);
    fe(f[0] + .3, f[1] - .15, w2 * .62, w2 * .38, 0, hoof);
  }
  function hairStrokes(sd, n, x0, y0, w, h, col, len) {      // شعر قصير
    var i, x, y; ctx.strokeStyle = col; ctx.lineWidth = .45; ctx.beginPath();
    for (i = 0; i < n; i++) { x = x0 + rnd(sd, 100 + i) * w; y = y0 + rnd(sd, 200 + i) * h; ctx.moveTo(x, y); ctx.lineTo(x - len, y + len * .6); }
    ctx.stroke();
  }

  /* ---------- الدجاجة ---------- */
  var HENP = [['#f8f6ef', '#d3cdbd', '#e8e3d3', '#bdb6a3'], ['#c68a45', '#90592a', '#ad6c30', '#4d2d16'], ['#45434a', '#242227', '#33403a', '#17302a']];
  function drawHen(h) {
    var sd = h.sd || (h.sd = 1 + Math.random() * 97), q = px(h.x, h.z, ELEV), mv = h.peck <= 0 && h.t <= 0, pecking = h.peck > 0, cp = HENP[h.col % 3],
        bob = mv ? Math.abs(Math.sin(h.ph)) * .8 : Math.sin(time * 2 + sd) * .12, pk = pecking ? Math.abs(Math.sin(time * 14 + h.ph)) : 0, i, g, hdx, hdy, fs = mv ? Math.sin(h.ph) * 1.4 : 0,
        blink = (Math.sin(time * .9 + sd * 5) > .985);
    hdx = pecking ? 7.4 + pk * .6 : 5 + (mv ? Math.sin(h.ph) * .5 : 0); hdy = pecking ? -3.6 - pk * 1.6 : -12.2 - bob * .6;
    ctx.save(); ctx.translate(q[0], q[1]); ctx.scale(1.3 * h.fx, 1.3); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    groundShadow(5.2, 1.5);
    // الأرجل
    [[-.2 + fs, '#c98a2a'], [1.6 - fs, '#e0a23a']].forEach(function (L) {
      ctx.strokeStyle = L[1]; ctx.lineWidth = .95; ctx.beginPath(); ctx.moveTo(L[0] * .3, -4.4 - bob); ctx.lineTo(L[0], -.4); ctx.stroke();
      ctx.lineWidth = .7; ctx.beginPath(); ctx.moveTo(L[0], -.4); ctx.lineTo(L[0] + 2.2, 0); ctx.moveTo(L[0], -.4); ctx.lineTo(L[0] + 1.6, .5); ctx.moveTo(L[0], -.4); ctx.lineTo(L[0] - 1.1, .1); ctx.stroke();
    });
    // ريش الذيل (3 ريشات منحنية)
    [[-7, -9, -11.6, -14.6, cp[3]], [-6.6, -9.6, -10, -15.6, cp[1]], [-6.2, -9.2, -8.2, -15.2, cp[3]]].forEach(function (T) {
      ctx.fillStyle = T[4]; ctx.beginPath(); ctx.moveTo(T[0], T[1] - bob); ctx.quadraticCurveTo(T[0] - 3.4, T[1] - 2, T[2], T[3] - bob);
      ctx.quadraticCurveTo(T[0] - 1.2, T[1] - 4.2, T[0] + 1.4, T[1] - 1 - bob); ctx.closePath(); ctx.fill();
    });
    ctx.save(); if (pecking) { ctx.translate(0, -5); ctx.rotate(.22 + pk * .06); ctx.translate(0, 5); }
    // الجسم
    g = ctx.createLinearGradient(0, -11, 0, -3); g.addColorStop(0, cp[0]); g.addColorStop(.55, cp[0]); g.addColorStop(1, cp[1]);
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-7.4, -10.2 - bob);
    ctx.bezierCurveTo(-6.8, -7.4 - bob, -6, -4.9 - bob, -3, -3.7 - bob); ctx.bezierCurveTo(-.4, -2.7 - bob, 3.6, -3.2 - bob, 4.8, -5.6 - bob);
    ctx.bezierCurveTo(5.8, -7.6 - bob, 5, -9 - bob, 3.6, -9.8 - bob); ctx.bezierCurveTo(1.6, -10.5 - bob, -1.6, -9.9 - bob, -4, -9.5 - bob);
    ctx.bezierCurveTo(-5.4, -9.3 - bob, -6.6, -10.2 - bob, -7.4, -10.2 - bob); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = .4; ctx.stroke();
    // ريش الصدر (حروف صغيرة)
    ctx.strokeStyle = 'rgba(0,0,0,.14)'; ctx.lineWidth = .35; ctx.beginPath();
    for (i = 0; i < 9; i++) { var fx = 1 + rnd(sd, i) * 3.2, fy = -8.2 + rnd(sd, 9 + i) * 3.6 - bob; ctx.moveTo(fx - .7, fy); ctx.quadraticCurveTo(fx, fy + .9, fx + .7, fy); }
    ctx.stroke();
    // الجناح
    g = ctx.createLinearGradient(0, -9, 0, -4.6); g.addColorStop(0, cp[2]); g.addColorStop(1, cp[1]);
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(1.4, -8.8 - bob); ctx.bezierCurveTo(-1.6, -9.3 - bob, -5, -8.4 - bob, -7, -6.6 - bob);
    ctx.bezierCurveTo(-5, -4.8 - bob, -1.4, -4.5 - bob, .6, -5.8 - bob); ctx.bezierCurveTo(2, -6.8 - bob, 2.2, -8 - bob, 1.4, -8.8 - bob); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.22)'; ctx.lineWidth = .4; ctx.beginPath();
    for (i = 0; i < 5; i++) { ctx.moveTo(.6 - i * 1.3, -8.2 - bob + i * .15); ctx.lineTo(-1.2 - i * 1.3, -5.6 - bob + i * .12); } ctx.stroke();
    if (h.col === 2) { ctx.fillStyle = 'rgba(90,200,150,.25)'; ctx.beginPath(); ell(-2.8, -8.4 - bob, 3.2, .8, .1); ctx.fill(); }
    ctx.restore();
    // الرقبة والرأس
    var nx0 = 3.4, ny0 = -8.4 - bob;
    seg([nx0, ny0], [hdx - .6, hdy + 1.2], 3.6, 2.5, cp[1]); seg([nx0 - .1, ny0 - .4], [hdx - .8, hdy + .9], 3, 2.1, cp[0]);
    fe(hdx, hdy, 2.1, 1.9, 0, cp[0]);
    // العرف والدلاية
    ctx.fillStyle = '#d6302a'; ctx.beginPath(); ctx.moveTo(hdx - 1.6, hdy - 1.2); ctx.quadraticCurveTo(hdx - 2.2, hdy - 3.6, hdx - 1, hdy - 3); ctx.quadraticCurveTo(hdx - .6, hdy - 4.4, hdx + .2, hdy - 3.2);
    ctx.quadraticCurveTo(hdx + .9, hdy - 4.2, hdx + 1.3, hdy - 2.6); ctx.quadraticCurveTo(hdx + 1.9, hdy - 3, hdx + 1.6, hdy - 1.2); ctx.closePath(); ctx.fill();
    fe(hdx + 1.5, hdy + 1.7, .7, 1.1, 0, '#c42a24');
    poly(ctx, [[hdx + 1.8, hdy - .5], [hdx + 3.8, hdy + .3], [hdx + 1.8, hdy + 1]], '#eba833'); fe(hdx + 2.2, hdy + .2, .9, .25, 0, 'rgba(0,0,0,.2)');
    if (blink) ln(ctx, [hdx + .3, hdy - .3], [hdx + 1.1, hdy - .3], '#111', .4); else { fe(hdx + .7, hdy - .4, .55, .55, 0, '#e8a020'); fe(hdx + .75, hdy - .4, .32, .32, 0, '#111'); fe(hdx + .6, hdy - .6, .12, .12, 0, '#fff'); }
    ctx.restore();
  }

  /* ---------- الماعز ---------- */
  var GCOAT = [['#efe8d8', '#c9bfa8', '#b99a68'], ['#94603a', '#6b4224', '#2e1c10'], ['#3b3531', '#252120', '#d8d0c0'], ['#d1ab7c', '#a98450', '#f4ecdc']];
  function goatPath() {
    ctx.beginPath(); ctx.moveTo(-6.7, -8.4); ctx.bezierCurveTo(-6.9, -10.9, -4.6, -11.7, -2, -11.3); ctx.bezierCurveTo(.6, -10.9, 2.6, -11.3, 4.4, -11.5);
    ctx.bezierCurveTo(6.5, -11.5, 7.3, -9.9, 7.1, -8.2); ctx.bezierCurveTo(6.9, -6.4, 5.2, -5.1, 3.4, -5.1); ctx.bezierCurveTo(1, -4.7, -2, -4.8, -4.2, -5.3);
    ctx.bezierCurveTo(-6, -5.8, -6.7, -7, -6.7, -8.4); ctx.closePath();
  }
  function drawGoat(h) {
    var sd = h.sd || (h.sd = 1 + Math.random() * 97), q = px(h.x, h.z, ELEV), mv = h.peck <= 0 && h.t <= 0, gr = h.peck > 0, cc = GCOAT[h.col % 4], ph = h.ph, g,
        a1 = mv ? Math.sin(ph) * 1.3 : 0, a2 = -a1, c1 = mv ? Math.max(0, Math.cos(ph)) * 1.1 : 0, c2 = mv ? Math.max(0, -Math.cos(ph)) * 1.1 : 0,
        hx = gr ? 9.6 : 9.2, hy = gr ? -4.8 : -12.8 - (mv ? Math.abs(Math.sin(ph)) * .4 : Math.sin(time * 1.1 + sd) * .15), tl = gr ? 1 : .22,
        chew = gr ? 0 : Math.max(0, Math.sin(time * 5 + sd * 3)) * (h.t > 0 ? .5 : 0), earT = Math.sin(time * 3.2 + sd * 7) > .94 ? .6 : 0;
    ctx.save(); ctx.translate(q[0], q[1]); ctx.scale(1.42 * h.fx, 1.42); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    groundShadow(7.4, 1.9);
    limb([-4.8, -6.4], [-5.5 + a1 * .5, -3.2], [-4.8 + a1, -.4 - c1], 2.5, 1.3, 1, cc[1], '#1c1815');
    limb([4.6, -6.4], [4.8 + a2 * .5, -3.2], [4.9 + a2, -.4 - c2], 2.1, 1.2, 1, cc[1], '#1c1815');
    // الذيل
    poly(ctx, [[-6.4, -10.2], [-8.2 - Math.sin(time * 6 + sd) * .3, -12.6], [-5.4, -11.2]], cc[1]);
    // الجسم
    g = ctx.createLinearGradient(0, -12, 0, -4.8); g.addColorStop(0, cc[0]); g.addColorStop(.6, cc[0]); g.addColorStop(1, cc[1]);
    goatPath(); ctx.fillStyle = g; ctx.fill();
    ctx.save(); goatPath(); ctx.clip();
    if (h.col === 0 || h.col === 3) { fe(-2.2, -8, 3, 1.9, .3, cc[2]); fe(2.4, -9.6, 1.6, 1, 0, cc[2]); }
    if (h.col === 1) { fe(0, -11, 7, 1.2, 0, cc[2]); }
    if (h.col === 2) { fe(1.6, -5.6, 3, 1.5, 0, cc[2]); fe(-4.8, -9, 1.4, 1.6, 0, cc[2]); }
    g = ctx.createLinearGradient(0, -12, 0, -4.8); g.addColorStop(0, 'rgba(255,255,255,.25)'); g.addColorStop(.4, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.3)'); ctx.fillStyle = g; ctx.fillRect(-8, -13, 16, 9);
    ctx.strokeStyle = 'rgba(0,0,0,.14)'; ctx.lineWidth = .45; ctx.beginPath(); ctx.moveTo(-2.6, -10.6); ctx.quadraticCurveTo(-4, -8, -3.2, -5.6); ctx.moveTo(3, -10.6); ctx.quadraticCurveTo(4, -8.4, 3.4, -5.8); ctx.stroke();
    hairStrokes(sd, 22, -6, -11, 12, 5, 'rgba(0,0,0,.08)', 1);
    ctx.restore();
    limb([-3.2, -6.6], [-3.9 + a2 * .5, -3.2], [-3.2 + a2, -.4 - c2], 2.7, 1.4, 1.1, cc[0], '#1c1815');
    limb([5.6, -6.6], [5.8 + a1 * .5, -3.2], [5.9 + a1, -.4 - c1], 2.3, 1.3, 1.1, cc[0], '#1c1815');
    // الرقبة
    seg([4.2, -9.8], [hx - 1.2, hy + .6], 3.9, 2.5, cc[1]); seg([4.2, -10.2], [hx - 1.3, hy + .2], 3.3, 2.1, cc[0]);
    // الرأس
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(tl);
    ctx.strokeStyle = '#ddd2b8'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(-.4, -1.4); ctx.quadraticCurveTo(-2.4, -5.4, -5.6, -4.2); ctx.stroke();   // القرن
    ctx.strokeStyle = '#a79c82'; ctx.lineWidth = .35; ctx.beginPath(); for (var ri = 0; ri < 4; ri++) { var rt = .2 + ri * .2; ctx.moveTo(-.4 - 2.9 * rt, -1.4 - 3 * rt); ctx.lineTo(-.4 - 2.9 * rt - .3, -1.4 - 3 * rt + .8); } ctx.stroke();
    ctx.fillStyle = cc[0]; ctx.beginPath(); ctx.moveTo(-2.3, -1.4); ctx.bezierCurveTo(-1, -2.4, 1.6, -2.2, 3, -1.2); ctx.bezierCurveTo(4.1, -.6, 4.5, .5, 4.1, 1.2);
    ctx.bezierCurveTo(3.6, 2, 1.6, 2, .2, 1.8); ctx.bezierCurveTo(-1.4, 1.6, -2.4, .6, -2.3, -1.4); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.2)'; ctx.lineWidth = .35; ctx.stroke();
    fe(3.6, .5, 1.1, .85, 0, cc[2] === '#d8d0c0' ? '#463d36' : cc[2]); fe(4.2, .1, .3, .22, 0, '#1b1412');
    poly(ctx, [[.4 + chew * .3, 1.6], [1.6, 4.8 + chew], [2.4, 1.8]], h.col === 2 ? '#d8d0c0' : cc[2]);                                     // اللحية
    ctx.fillStyle = cc[1]; ctx.beginPath(); ctx.moveTo(-1.3, -.6 - earT); ctx.quadraticCurveTo(-4.2, -1.2 - earT * 2, -5.3, .9 + earT); ctx.quadraticCurveTo(-3, 1.1, -1, .5); ctx.closePath(); ctx.fill();   // الأذن
    fe(.8, -.5, .75, .6, 0, '#e8c648'); ctx.fillStyle = '#17110c'; ctx.fillRect(.45, -.65, .7, .26); fe(.6, -.8, .15, .15, 0, '#fff');
    ctx.restore();
    ctx.restore();
  }

  /* ---------- البقر والجاموس ---------- */
  function bovPath(k) {
    ctx.beginPath(); ctx.moveTo(-10.4, -10.4 - k * .4);
    ctx.bezierCurveTo(-10.6, -13.4, -7.6, -14.8, -4.4, -14.2 - k * .3); ctx.bezierCurveTo(-1.6, -13.6, 2, -14, 5.6, -14.6 - k * 1.1);
    ctx.bezierCurveTo(8.4, -14.8 - k * .8, 10.8, -12.8, 10.8, -9.8); ctx.bezierCurveTo(10.8, -7.4, 9.2, -5.6, 6.6, -5.5);
    ctx.bezierCurveTo(3, -5, -1, -4.6 + k * .2, -4.6, -5.5); ctx.bezierCurveTo(-7.6, -6, -10.2, -7.2, -10.4, -10.4 - k * .4); ctx.closePath();
  }
  function drawBovine(h, buff) {
    var sd = h.sd || (h.sd = 1 + Math.random() * 97), q = px(h.x, h.z, ELEV), mv = h.peck <= 0 && h.t <= 0, gr = h.peck > 0, ph = h.ph, i, g,
        a1 = mv ? Math.sin(ph) * 1.7 : 0, a2 = -a1, c1 = mv ? Math.max(0, Math.cos(ph)) * 1.6 : 0, c2 = mv ? Math.max(0, -Math.cos(ph)) * 1.6 : 0,
        sc = (buff ? 1.58 : 1.5) * (.94 + rnd(sd, 1) * .12), k = buff ? 1 : 0, kr = rnd(sd, 2), kind = buff ? 3 : kr < .7 ? 0 : kr < .88 ? 1 : 2,
        pal = buff ? ['#68635b', '#34312d', '#1d1b19'] : kind === 0 ? ['#f7f4ed', '#cfc7b6', '#27221f'] : kind === 1 ? ['#f5f0e5', '#cdbfa6', '#8b5a34'] : ['#bd8953', '#8a5d34', '#4a2e18'],
        hoof = '#15110e', mud = buff ? 'rgba(122,100,66,.42)' : 0, tw = Math.sin(time * 2.2 + sd * 3) * (mv ? 1.3 : 2.4),
        hx = gr ? 12.8 : 13.2, hy = gr ? -4.8 : (buff ? -9 : -10.4) + (mv ? Math.sin(ph * 2) * .45 : Math.sin(time * .9 + sd) * .22), tl = gr ? 1 : (buff ? .6 : .4),
        earT = Math.sin(time * 2.6 + sd * 9) > .93 ? .9 : 0, legC = kind === 2 ? pal[0] : buff ? pal[1] : pal[0];
    ctx.save(); ctx.translate(q[0], q[1]); ctx.scale(sc * h.fx, sc); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    groundShadow(11.8, 2.7);
    // الأرجل البعيدة
    var LF = 1.5, fl = buff ? '#262321' : pal[1];
    limb([-8.4, -10.4], [-9.6 + a1 * .5, -5.2], [-8.8 + a1, -.5 - c1], 3.8, 2, 1.5, fl, hoof, mud);
    limb([3.9, -10.4], [4 + a2 * .5, -5], [4.1 + a2, -.5 - c2], 3, 1.9, 1.5, fl, hoof, mud);
    // الأرجل القريبة (ترسم قبل الجسم حتى يغطي الجسم أعلاها)
    limb([-6.4, -10.6], [-7.6 + a2 * .5, -5.3], [-6.8 + a2, -.5 - c2], 4.1, 2.1, 1.6, legC, hoof, mud);
    limb([6.3, -10.6], [6.4 + a1 * .5, -5.1], [6.6 + a1, -.5 - c1], 3.3, 2.1, 1.6, legC, hoof, mud);
    ctx.translate(0, -LF);
    // الرقبة
    seg([6.6, -11.8], [hx - 1.8, hy + .5], buff ? 8 : 7.2, buff ? 5.6 : 5, pal[1]);
    seg([6.6, -12.4], [hx - 2, hy - .1], buff ? 6.6 : 6, buff ? 4.6 : 4.2, pal[0]);
    if (!buff) { ctx.fillStyle = pal[1]; ctx.beginPath(); ctx.moveTo(9, -8.4); ctx.quadraticCurveTo(9.8, -6.4, 8.4, -5.6); ctx.quadraticCurveTo(8, -7.2, 7.2, -8.2); ctx.closePath(); ctx.fill(); }   // غبغب
    // الجسم
    g = ctx.createLinearGradient(0, -15.5, 0, -4.8); g.addColorStop(0, pal[0]); g.addColorStop(.55, pal[0]); g.addColorStop(1, pal[1]);
    bovPath(k); ctx.fillStyle = g; ctx.fill();
    ctx.save(); bovPath(k); ctx.clip();
    if (kind < 2) {                                             // بقع هولشتاين / بنية: شكل مختلف لكل بقرة
      ctx.fillStyle = pal[2]; ctx.beginPath();
      for (i = 0; i < 6; i++) {
        var cx = -9 + rnd(sd, 10 + i) * 18, cy = -14 + rnd(sd, 20 + i) * 7.5, rx = 1.8 + rnd(sd, 30 + i) * 3.6, ry = 1.3 + rnd(sd, 40 + i) * 2.8, rt = rnd(sd, 50 + i) * 3;
        ell(cx, cy, rx, ry, rt); ell(cx + rx * .55, cy + ry * .45, rx * .62, ry * .8, rt + .8);
      }
      ctx.fill();
    } else if (kind === 2) { fe(0, -14, 10, 2.6, 0, 'rgba(90,50,20,.28)'); }
    g = ctx.createLinearGradient(0, -15.5, 0, -4.8);
    g.addColorStop(0, 'rgba(255,255,255,' + (buff ? .12 : .26) + ')'); g.addColorStop(.35, 'rgba(255,255,255,0)'); g.addColorStop(.7, 'rgba(0,0,0,.06)'); g.addColorStop(1, 'rgba(0,0,0,.36)');
    ctx.fillStyle = g; ctx.fillRect(-12, -17, 24, 13);
    fe(-7.8, -9, 3.2, 4.6, .2, 'rgba(255,255,255,' + (buff ? .05 : .12) + ')');                               // لمعة الفخذ
    ctx.strokeStyle = 'rgba(0,0,0,.1)'; ctx.lineWidth = .5; ctx.beginPath(); ctx.moveTo(-4.8, -12.8); ctx.quadraticCurveTo(-6.4, -9.4, -5.4, -6); ctx.moveTo(4.2, -12.6); ctx.quadraticCurveTo(5.8, -9.6, 4.8, -6.6);
    for (i = 0; i < 4; i++) { ctx.moveTo(-2 + i * 1.3, -11.6 + i * .2); ctx.quadraticCurveTo(-1.2 + i * 1.3, -9.4, -2.2 + i * 1.3, -7.6); } ctx.stroke();                     // أضلاع خفيفة
    if (buff) { hairStrokes(sd, 30, -10, -14, 20, 8, 'rgba(0,0,0,.14)', 1.2); hairStrokes(sd + 3, 18, -10, -14, 20, 6, 'rgba(255,255,255,.05)', 1.2); }
    ctx.restore();
    bovPath(k); ctx.strokeStyle = 'rgba(0,0,0,.22)'; ctx.lineWidth = .55; ctx.stroke();
    if (!buff) {                                                 // الضرع
      fe(-3.8, -5.1, 2.4, 1.5, 0, '#f0b4aa'); ctx.fillStyle = '#d88c86'; ctx.fillRect(-5, -4.3, .7, 1.2); ctx.fillRect(-3.7, -4.3, .7, 1.3); ctx.fillRect(-2.5, -4.3, .7, 1.2);
    }
    // الذيل
    ctx.strokeStyle = pal[1]; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-10.1, -11.8); ctx.quadraticCurveTo(-12.6 - tw * .3, -9.4, -11.9 + tw * .5, -3.8); ctx.stroke();
    fe(-11.9 + tw * .5, -2.9, 1, 2.1, tw * .05, kind === 2 ? '#4a2e18' : pal[2]);
    // الرأس
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(tl);
    if (buff) {                                                  // قرون الجاموس الكبيرة المعكوفة للخلف
      ctx.strokeStyle = '#25221f'; ctx.lineWidth = 2.1; ctx.beginPath(); ctx.moveTo(-1.2, -2.2); ctx.quadraticCurveTo(-4.6, -5.8, -8.4, -2.6); ctx.stroke();
      ctx.strokeStyle = '#6f685c'; ctx.lineWidth = .6; ctx.beginPath(); ctx.moveTo(-1.6, -2.9); ctx.quadraticCurveTo(-4.6, -6, -7.8, -3.2); ctx.stroke();
    } else { ctx.fillStyle = '#efe6cf'; ctx.beginPath(); ctx.moveTo(-1.8, -2.6); ctx.quadraticCurveTo(-2.4, -4.8, -.8, -5); ctx.quadraticCurveTo(-1, -3.6, -.6, -2.6); ctx.closePath(); ctx.fill(); }
    g = ctx.createLinearGradient(0, -3.4, 0, 3.4); g.addColorStop(0, buff ? '#5a554d' : pal[0]); g.addColorStop(1, buff ? '#2c2926' : pal[1]);
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-3.2, -1.9); ctx.bezierCurveTo(-2, -3.5, 1.6, -3.3, 3.9, -1.6); ctx.bezierCurveTo(5.5, -.8, 6.6, .2, 6.5, 1.5);
    ctx.bezierCurveTo(6.3, 2.8, 4.6, 3.3, 2.8, 3.1); ctx.bezierCurveTo(.4, 3, -2.6, 2.7, -3.2, .5); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.2)'; ctx.lineWidth = .4; ctx.stroke();
    if (kind < 2 && rnd(sd, 6) > .3) { ctx.save(); ctx.clip(); fe(-.6, -1.4, 3, 2.2, 0, pal[2]); ctx.restore(); }
    if (buff) { fe(5.4, 1.2, 1.9, 1.7, 0, '#37332f'); fe(5, .5, 1, .6, 0, 'rgba(255,255,255,.1)'); } else fe(5.4, 1.3, 1.9, 1.7, 0, '#efb2a8');
    fe(6.3, .6, .42, .3, 0, buff ? '#0f0d0c' : '#5a2d28'); ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = .35; ctx.beginPath(); ctx.moveTo(6.2, 2.5); ctx.lineTo(4, 2.8); ctx.stroke();
    ctx.fillStyle = buff ? '#2d2a27' : pal[1]; ctx.beginPath(); ctx.moveTo(-2.3, -1.4 - earT); ctx.quadraticCurveTo(-5.8, -2.8 - earT * 2, -6.8, -.6 + earT); ctx.quadraticCurveTo(-4.4, .2, -2.1, -.2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = buff ? '#1a1816' : '#e9a69c'; ctx.beginPath(); ctx.moveTo(-3, -1.1 - earT); ctx.quadraticCurveTo(-5.2, -2 - earT * 2, -5.9, -.7 + earT); ctx.quadraticCurveTo(-4.2, -.3, -2.8, -.5); ctx.closePath(); ctx.fill();
    fe(.9, -.9, 1, .85, 0, 'rgba(0,0,0,.16)'); fe(.9, -.9, .62, .52, 0, '#120d0a'); fe(1.1, -1.12, .2, .2, 0, '#fff');
    ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = .3; ctx.beginPath(); ctx.moveTo(.1, -1.5); ctx.lineTo(1.7, -1.5); ctx.stroke();
    ctx.restore();
    ctx.restore();
  }

  /* ---------- الغنم ---------- */
  var SHEEPF = ['#3d322c', '#5a4538', '#d9cdb7'];
  function drawSheep(h) {
    var sd = h.sd || (h.sd = 1 + Math.random() * 97), q = px(h.x, h.z, ELEV), mv = h.peck <= 0 && h.t <= 0, gr = h.peck > 0, ph = h.ph, i, p, g,
        a1 = mv ? Math.sin(ph) * 1.3 : 0, a2 = -a1, c1 = mv ? Math.max(0, Math.cos(ph)) * 1 : 0, c2 = mv ? Math.max(0, -Math.cos(ph)) * 1 : 0,
        fc = SHEEPF[Math.floor(rnd(sd, 3) * 3)], dark = fc !== SHEEPF[2], sc = 1.42 * (.93 + rnd(sd, 1) * .14), tone = rnd(sd, 4),
        sh = tone > .7 ? '#d4c7a6' : '#cdc5b0', mid = tone > .7 ? '#f1e8cf' : '#efeadb',
        hx = gr ? 9.8 : 8.6, hy = gr ? -3.8 : -8.6 - (mv ? Math.abs(Math.sin(ph)) * .4 : Math.sin(time * 1 + sd) * .15), tl = gr ? .95 : .28,
        earT = Math.sin(time * 3 + sd * 7) > .94 ? .7 : 0, P = [];
    for (i = 0; i < 16; i++) {
      var ring = i < 10, ang = i / 10 * TAU + rnd(sd, i) * .5;
      P.push(ring ? [Math.cos(ang) * 5.3, -8.3 + Math.sin(ang) * 3.1, 2.5 + rnd(sd, 20 + i) * 1.4] : [(rnd(sd, 60 + i) - .5) * 8, -8.2 + (rnd(sd, 80 + i) - .5) * 3.4, 3 + rnd(sd, 90 + i) * 1.2]);
    }
    P.sort(function (u, v) { return u[1] - v[1]; });
    ctx.save(); ctx.translate(q[0], q[1]); ctx.scale(sc * h.fx, sc); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    groundShadow(8.4, 2.1);
    limb([-3.4, -5.4], [-3.6 + a1 * .5, -2.8], [-3.4 + a1, -.3 - c1], 1.8, 1.2, .95, '#3d322c', '#1c1612');
    limb([3.4, -5.4], [3.6 + a2 * .5, -2.8], [3.5 + a2, -.3 - c2], 1.8, 1.2, .95, '#3d322c', '#1c1612');
    fe(0, -5.4, 6.8, 2.2, 0, '#a9a08a');                                                       // ظل تحت الصوف
    for (i = 0; i < P.length; i++) {                                                           // كتل صوف مجعّدة
      p = P[i]; fe(p[0], p[1] + .3, p[2], p[2] * .94, 0, sh); fe(p[0] - .2, p[1] - .15, p[2] * .86, p[2] * .8, 0, mid);
      fe(p[0] - p[2] * .25, p[1] - p[2] * .32, p[2] * .36, p[2] * .28, 0, 'rgba(255,255,255,.75)');
    }
    limb([-2.4, -5.2], [-2.6 + a2 * .5, -2.7], [-2.4 + a2, -.3 - c2], 2, 1.3, 1, '#2f2620', '#1c1612');
    limb([4.5, -5.2], [4.7 + a1 * .5, -2.7], [4.6 + a1, -.3 - c1], 2, 1.3, 1, '#2f2620', '#1c1612');
    fe(-7.1, -8, 1.9, 1.7, 0, mid); fe(-7.3, -8.3, .7, .6, 0, '#fff');                        // ذيل صوفي
    seg([5.4, -8.2], [hx - 1.4, hy + .6], 3.6, 2.6, fc);
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(tl);
    ctx.fillStyle = dark ? '#2d241f' : '#bfb29a'; ctx.beginPath(); ctx.moveTo(-.8, -.4); ctx.quadraticCurveTo(-3.6 - earT, -1.2 - earT * 2, -4.8, .9 + earT); ctx.quadraticCurveTo(-2.4, 1.6, -.6, .9); ctx.closePath(); ctx.fill();   // الأذن
    g = ctx.createLinearGradient(0, -2.6, 0, 2.2); g.addColorStop(0, fc); g.addColorStop(1, dark ? '#2a211c' : '#b7a98f');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-1.8, -1.6); ctx.bezierCurveTo(-.4, -2.8, 2, -2.4, 3.6, -1); ctx.bezierCurveTo(4.8, -.2, 5, 1, 4.4, 1.6);
    ctx.bezierCurveTo(3.4, 2.3, 1, 2.3, -.4, 2); ctx.bezierCurveTo(-1.8, 1.6, -2.1, -.4, -1.8, -1.6); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.22)'; ctx.lineWidth = .35; ctx.stroke();
    fe(4.2, .8, .9, .7, 0, dark ? '#7a6354' : '#e0a79c'); fe(4.5, .5, .25, .2, 0, '#1b1412');
    fe(-.6, -2.1, 1.7, 1.3, 0, mid); fe(-.8, -2.4, .7, .5, 0, '#fff');                        // خصلة صوف على الجبين
    fe(1.2, -.5, .75, .6, 0, '#e3cd7a'); fe(1.25, -.5, .22, .5, 0, '#120d0a'); fe(1.1, -.75, .15, .15, 0, '#fff');
    ctx.restore();
    ctx.restore();
  }

  /* ---------- النعامة ---------- */
  function drawOstrich(h) {
    var sd = h.sd || (h.sd = 1 + Math.random() * 97), q = px(h.x, h.z, ELEV), mv = h.peck <= 0 && h.t <= 0, gr = h.peck > 0, ph = h.ph, i, g,
        a1 = mv ? Math.sin(ph) * 3.4 : 0, a2 = -a1, c1 = mv ? Math.max(0, Math.cos(ph)) * 3 : 0, c2 = mv ? Math.max(0, -Math.cos(ph)) * 3 : 0,
        bob = mv ? Math.abs(Math.sin(ph)) * .5 : Math.sin(time * 1.5 + sd) * .15, lc = '#e2bfae', lcs = '#c39d8c',
        hx = gr ? 16.4 : 12.8 + (mv ? Math.sin(ph) * .6 : Math.sin(time * .8 + sd) * .5), hy = gr ? -3.6 : -35.6 + (mv ? Math.sin(ph * 2) * .7 : 0),
        sway = Math.sin(time * 1.2 + sd) * .6, blink = Math.sin(time * .8 + sd * 4) > .985;
    ctx.save(); ctx.translate(q[0], q[1]); ctx.scale(1.55 * h.fx, 1.55); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    groundShadow(10.5, 2.7);
    function ostLeg(sw, lf, col, w) {
      var hip = [1 + sw * .05, -14 - bob], knee = [2.2 + sw * .55, -8.2 - lf * .6], ank = [.6 + sw * .85, -2.4 - lf], ft = [1 + sw, -.5 - lf];
      seg(hip, knee, w * 1.55, w * 1.15, col); seg(knee, ank, w * 1.1, w * .8, col); seg(ank, ft, w * .8, w * .8, col);
      ctx.strokeStyle = col; ctx.lineWidth = w * .75; ctx.beginPath(); ctx.moveTo(ft[0], ft[1]); ctx.lineTo(ft[0] + 4.6, ft[1] + .1); ctx.moveTo(ft[0] + .2, ft[1]); ctx.lineTo(ft[0] + 2.6, ft[1] + .4); ctx.stroke();
      fe(ft[0] + 4.9, ft[1] + .1, .8, .55, 0, '#6e5a4c');
    }
    ostLeg(a1, c1, lcs, 2.1);                                                                       // الساق البعيدة
    // ريش الذيل الأبيض
    for (i = 0; i < 6; i++) {
      var tx = -7.4 - rnd(sd, i) * 1.4, ty = -19 + i * 1.1 - bob, wv = Math.sin(time * 1.6 + i + sd) * .5;
      ctx.fillStyle = i % 2 ? '#f4f0e6' : '#fffdf6'; ctx.beginPath(); ctx.moveTo(tx + 3, ty); ctx.quadraticCurveTo(tx - 3, ty - 3 - wv, tx - 6.4 - rnd(sd, 9 + i) * 2, ty - 4 + i * .7 + wv);
      ctx.quadraticCurveTo(tx - 3, ty + 1.6, tx + 3, ty + 1.8); ctx.closePath(); ctx.fill();
    }
    // الجسم الأسود الزغبي
    g = ctx.createRadialGradient(-2, -22, 1, 0, -17, 11); g.addColorStop(0, '#46403b'); g.addColorStop(.6, '#1f1b19'); g.addColorStop(1, '#0d0b0a');
    ctx.fillStyle = g; ctx.beginPath();
    ell(0, -17.5 - bob, 8.8, 6.4, -.08);
    for (i = 0; i < 12; i++) { var an = i / 12 * TAU; ell(Math.cos(an) * 8.2, -17.5 - bob + Math.sin(an) * 5.8, 2.6, 2.2, an); }          // حافة زغبية
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.07)'; ctx.lineWidth = .5; ctx.beginPath();
    for (i = 0; i < 16; i++) { var fx = -7 + rnd(sd, 40 + i) * 14, fy = -21 + rnd(sd, 60 + i) * 7 - bob; ctx.moveTo(fx, fy); ctx.quadraticCurveTo(fx - 1.4, fy + 1.4, fx - 2.4, fy + 3); } ctx.stroke();
    // الجناح الأبيض
    g = ctx.createLinearGradient(0, -21, 0, -12); g.addColorStop(0, '#fbf8ef'); g.addColorStop(1, '#d9d3c1');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(4.4, -20.4 - bob); ctx.bezierCurveTo(1, -22.2 - bob, -5, -21 - bob, -8, -17.4 - bob);
    for (i = 0; i < 6; i++) ctx.quadraticCurveTo(-7.4 + i * 2.1, -12 - bob + (i % 2) * .4, -5.8 + i * 2.1, -14 - bob);
    ctx.bezierCurveTo(5.4, -15.4 - bob, 6, -18.4 - bob, 4.4, -20.4 - bob); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(110,100,80,.2)'; ctx.lineWidth = .4; ctx.beginPath();
    for (i = -2; i <= 3; i++) { ctx.moveTo(i * 1.9 - 1.2, -17.4 - bob); ctx.quadraticCurveTo(i * 1.9 - 2, -15.8 - bob, i * 1.9 - 2.6, -13.6 - bob); } ctx.stroke();
    ostLeg(a2, c2, lc, 2.3);                                                                        // الساق القريبة
    // الرقبة الطويلة (منحنى S) + زغب
    var n0 = [5.8, -21 - bob], n2 = [hx - 1 + sway * .6, hy + 3.2], n1 = gr ? [(n0[0] + n2[0]) / 2 + 2.2, (n0[1] + n2[1]) / 2 - 2] : [hx - 4 + sway, (hy + n0[1]) * .55];
    ctx.strokeStyle = lcs; ctx.lineWidth = 3.6; ctx.beginPath(); ctx.moveTo(n0[0], n0[1]); ctx.bezierCurveTo(n0[0] + 3.2, n0[1] - 4, n1[0] - 1.6, n1[1] + 4, n1[0], n1[1]);
    ctx.bezierCurveTo(n1[0] + 1.6, n1[1] - 3, n2[0] - 2, n2[1] + 2, n2[0], n2[1]); ctx.stroke();
    ctx.strokeStyle = lc; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = .8; ctx.beginPath(); ctx.moveTo(n0[0] - .3, n0[1] - .6); ctx.bezierCurveTo(n0[0] + 2.9, n0[1] - 4.4, n1[0] - 1.9, n1[1] + 3.6, n1[0] - .3, n1[1]); ctx.stroke();
    ctx.strokeStyle = 'rgba(80,70,60,.45)'; ctx.lineWidth = .35; ctx.beginPath(); for (i = 0; i < 8; i++) { var t = i / 8, nxp = n0[0] + (n2[0] - n0[0]) * t + Math.sin(t * 5) * 1.4, nyp = n0[1] + (n2[1] - n0[1]) * t; ctx.moveTo(nxp - 1.4, nyp); ctx.lineTo(nxp - 2.2, nyp + .8); } ctx.stroke();
    fe(6.2, -20.6 - bob, 2.3, 1.9, .5, '#f6f2e8');                                                    // طوق الريش الأبيض
    // الرأس
    ctx.save(); ctx.translate(hx + sway * .6, hy); ctx.rotate(gr ? .55 : .05);
    fe(0, 0, 3, 2.1, 0, lc); fe(-.6, -.7, 1.7, .9, 0, 'rgba(255,255,255,.3)');
    fe(3.1, .6, 2.3, 1, 0, '#efe0cf'); fe(5, .6, .4, .3, 0, '#8a6f60'); ctx.strokeStyle = 'rgba(0,0,0,.28)'; ctx.lineWidth = .3; ctx.beginPath(); ctx.moveTo(1.4, 1.1); ctx.lineTo(5.2, 1.2); ctx.stroke();
    if (blink) ln(ctx, [.3, -.5], [1.9, -.5], '#111', .5); else { fe(.9, -.5, 1, 1, 0, '#fff'); fe(1.05, -.5, .66, .66, 0, '#1a100c'); fe(.85, -.78, .22, .22, 0, '#fff'); }
    ctx.strokeStyle = '#2a1d17'; ctx.lineWidth = .3; ctx.beginPath(); ctx.moveTo(.2, -1.4); ctx.lineTo(-.2, -2); ctx.moveTo(.9, -1.5); ctx.lineTo(.8, -2.2); ctx.moveTo(1.6, -1.4); ctx.lineTo(1.9, -2); ctx.stroke();
    ctx.restore();
    ctx.restore();
  }
  function fenceRun(x0, z0, x1, z1) {   // سياج خشبي بين نقطتين (أعمدة + عارضتان)
    var H = ELEV, n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / .5)), j, p;
    [7, 14].forEach(function (h) { ln(ctx, px(x0, z0, H + h), px(x1, z1, H + h), '#94683a', 2.6); ln(ctx, px(x0, z0, H + h + 1), px(x1, z1, H + h + 1), '#d2a768', .9); });
    for (j = 0; j <= n; j++) { p = px(x0 + (x1 - x0) * j / n, z0 + (z1 - z0) * j / n, H); ln(ctx, p, [p[0], p[1] - 17], '#7d5630', 3); ln(ctx, [p[0] - .6, p[1]], [p[0] - .6, p[1] - 17], '#b88650', 1); }
  }
  function eggAt(q) { ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(q[0] + .6, q[1] + 1, 2.6, 1.1, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#fbf6e8'; ctx.beginPath(); ctx.ellipse(q[0], q[1] - 1.4, 2.1, 2.7, 0, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.ellipse(q[0] - .6, q[1] - 2.3, .7, 1, 0, 0, 7); ctx.fill(); }
  function trough(x, z, w, water) { bx(x, x + w, z, z + .4, 0, 5, water ? '#6fb6dc' : '#e1c25a', '#7a5a30', '#5e4424', ELEV); poly(ctx, [px(x + .06, z + .34, ELEV + 5), px(x + w - .06, z + .34, ELEV + 5), px(x + w - .06, z + .06, ELEV + 5), px(x + .06, z + .06, ELEV + 5)], water ? '#79c3ea' : '#e8cb6a'); }
  function drawRanch() {
    var R = RZ(), H = ELEV, ox = R.ox, oz = R.oz, X0 = ox + .35, X1 = ox + 9.65, Z0 = oz + .35, Z1 = oz + 9.65, Zm = oz + 5, cp = G.data.coop, i, a, b, q, list;
    function floor(za, zb, c0, c1) { poly(ctx, [px(X0, za, H), px(X1, za, H), px(X1, zb, H), px(X0, zb, H)], lg(ctx, px(X0, za, H)[1], px(X1, zb, H)[1], c0, c1), '#7a6540', 1.2); }
    floor(Z0, Zm - .06, '#d6bd84', '#bb9d5f');            // أرضية الدجاج: قش وتراب
    floor(Zm + .06, Z1, '#b49a68', '#977d4d');            // أرضية الماعز: تراب جاف
    for (i = 0; i < 90; i++) { a = X0 + .1 + hash(i + ox, 3) * (X1 - X0 - .2); b = Z0 + .1 + hash(i + oz, 9) * (Zm - Z0 - .3); q = px(a, b, H); ln(ctx, q, [q[0] + 4 * (hash(i, 5) - .5) * 2, q[1] - 1.6], hash(i, 7) > .5 ? '#ecd89c' : '#a98a4e', 1); }
    for (i = 0; i < 40; i++) { a = X0 + .2 + hash(i, 13 + ox) * (X1 - X0 - .4); b = Zm + .3 + hash(i, 17 + oz) * (Z1 - Zm - .5); q = px(a, b, H); ln(ctx, q, [q[0] - 1.5, q[1] - 3], '#7fa24a', 1.1); ln(ctx, q, [q[0] + 1.5, q[1] - 3.4], '#6e9440', 1.1); }
    fenceRun(X0, Z0, X1, Z0); fenceRun(X0, Z0, X0, Z1);                                       // السياج الخلفي
    // ---- نصف الدجاج: كوخ خشبي كبير + أعشاش وأحواض
    bx(ox + 1, ox + 3.3, oz + .55, oz + 1.75, 0, 18, '#c8935c', '#b57d45', '#8d5f33', H);
    poly(ctx, [px(ox + 1.7, oz + 1.75, H + 10), px(ox + 2.2, oz + 1.75, H + 10), px(ox + 2.2, oz + 1.75, H), px(ox + 1.7, oz + 1.75, H)], '#3b2a1a');
    poly(ctx, [px(ox + 2.7, oz + 1.75, H + 14), px(ox + 3, oz + 1.75, H + 14), px(ox + 3, oz + 1.75, H + 8), px(ox + 2.7, oz + 1.75, H + 8)], '#27394b');
    poly(ctx, [px(ox + 1.7, oz + 1.75, H), px(ox + 2.2, oz + 1.75, H), px(ox + 2.35, oz + 2.15, H), px(ox + 1.55, oz + 2.15, H)], '#7a5530');     // سلّم الدجاج
    bx(ox + .9, ox + 3.4, oz + .45, oz + 1.9, 18, 22, '#c0402f', '#a8352a', '#80271f', H);
    bx(ox + 1.2, ox + 3.1, oz + .7, oz + 1.65, 22, 25, '#cc4b39', '#b13c2f', '#8a2c22', H);
    for (i = 0; i < Math.min(cp.eggs, 8); i++) eggAt(px(ox + [3.7, 4.1, 4.5, 4.9, 3.9, 4.3, 4.7, 5.1][i], oz + [1.3, 1.45, 1.3, 1.45, 1.75, 1.9, 1.75, 1.9][i], H));
    trough(ox + 6.1, oz + 1.0, 1.7, false); trough(ox + 8, oz + 1.1, .9, true);
    bx(ox + 5.2, ox + 5.9, oz + .7, oz + 1.2, 0, 6, '#e3c95f', '#c9ae45', '#a58c35', H);       // بالة قش
    list = hens.slice().sort(function (p, q2) { return (p.x + p.z) - (q2.x + q2.z); }); list.forEach(drawHen);
    // ---- السياج الفاصل بين النصفين (مع بوابة في الوسط)
    fenceRun(X0, Zm, ox + 4.2, Zm); fenceRun(ox + 5.5, Zm, X1, Zm);
    // ---- نصف الماعز: مظلة خشبية بقش وأحواض
    bx(ox + .9, ox + 4.6, Zm + .5, Zm + .62, 0, 20, '#a9743f', '#9a6736', '#7d5230', H);          // الجدار الخلفي
    for (i = 0; i < 3; i++) bx(ox + 1.1 + i * 1.05, ox + 1.95 + i * 1.05, Zm + .75, Zm + 1.35, 0, 6 + (i % 2) * 3, '#e3c95f', '#c9ae45', '#a58c35', H);   // بالات القش
    [ox + .95, ox + 4.55].forEach(function (x) { [Zm + .55, Zm + 1.85].forEach(function (z) { var p = px(x, z, H); ln(ctx, p, [p[0], p[1] - 22], '#6e4a28', 3.2); }); });
    bx(ox + .75, ox + 4.8, Zm + .4, Zm + 2.0, 22, 25, '#9c5a34', '#85492a', '#693a21', H);       // سقف المظلة
    trough(ox + 6.3, Zm + .9, 1.9, true); trough(ox + 6.3, Zm + 1.7, 1.9, false);
    q = px(ox + 8.8, Zm + 1.3, H); ctx.fillStyle = '#6b6f74'; ctx.fillRect(q[0] - 4, q[1] - 9, 8, 9); ctx.fillStyle = '#4a4d51'; ctx.fillRect(q[0] - 4, q[1] - 9, 8, 1.6);   // برميل ماء
    for (i = 0; i < Math.min(cp.milk, 4); i++) { q = px(ox + 9.1, oz + 7.1 + i * .3, H); ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(q[0], q[1] + .6, 3.4, 1.3, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#c9ced3'; ctx.fillRect(q[0] - 2.6, q[1] - 7, 5.2, 7); ctx.fillStyle = '#9aa0a6'; ctx.fillRect(q[0] - 2.6, q[1] - 7, 5.2, 1.4); ctx.fillStyle = '#e9f1f6'; ctx.fillRect(q[0] - 1.6, q[1] - 8.2, 3.2, 1.4); }   // علب حليب
    list = goats.slice().sort(function (p, q2) { return (p.x + p.z) - (q2.x + q2.z); }); list.forEach(drawGoat);
    // ---- السياج الأمامي (بوابتان: واحدة للدجاج وواحدة للماعز)
    fenceRun(X1, Z0, X1, oz + 2); fenceRun(X1, oz + 3, X1, Zm); fenceRun(X1, Zm, X1, oz + 7); fenceRun(X1, oz + 8, X1, Z1);
    fenceRun(X0, Z1, X1, Z1);
  }

  /* ---------- أرض البقر والجاموس: نصف للبقر ونصف للجاموس ---------- */
  var cows = [], buffs = [], curRanch2 = '';
  function stepHens2(dt) {
    var R = RZ2(), d0 = G.data, n = R ? Math.min(d0.coop2.cows, C.COW_MAX) : 0, m = R ? Math.min(d0.coop2.buffs, C.BUF_MAX) : 0, i, h, dx, dz, d, key = d0 && d0.ranch2 || '';
    if (key !== curRanch2) { curRanch2 = key; cows.length = 0; buffs.length = 0; }
    if (!R) return;
    while (cows.length < n) cows.push({ x: R.ox + 1.5 + Math.random() * 7, z: R.oz + 2.6 + Math.random() * 1.9, tx: R.ox + 5, tz: R.oz + 3.5, t: Math.random() * 2, peck: 0, fx: 1, ph: Math.random() * 6 });
    cows.length = n;
    while (buffs.length < m) buffs.push({ x: R.ox + 1.5 + Math.random() * 7, z: R.oz + 6.9 + Math.random() * 2, tx: R.ox + 5, tz: R.oz + 8, t: Math.random() * 2, peck: 0, fx: 1, ph: Math.random() * 6 });
    buffs.length = m;
    [[cows, 2.55, 2.0, .26], [buffs, 6.9, 2.2, .22]].forEach(function (g) {
      var arr = g[0], k;
      for (k = 0; k < arr.length; k++) {
        h = arr[k];
        if (h.peck > 0) { h.peck -= dt; continue; }
        if (h.t > 0) { h.t -= dt; if (h.t <= 0 && Math.random() < .55) h.peck = 1.5 + Math.random() * 2.5; continue; }
        dx = h.tx - h.x; dz = h.tz - h.z; d = Math.hypot(dx, dz);
        if (d < .08) { h.t = 1 + Math.random() * 3; h.tx = R.ox + 1 + Math.random() * 8; h.tz = R.oz + g[1] + Math.random() * g[2]; }
        else { h.x += dx / d * g[3] * dt; h.z += dz / d * g[3] * dt; h.ph += dt * 5; h.fx = (dx - dz) >= 0 ? 1 : -1; }
      }
    });
  }
  // ---- أرض النعاج والنعام ----
  var sheeps = [], ostrs = [], curRanch3 = '';
  function stepHens3(dt) {
    var R = RZ3(), d0 = G.data, n = R ? Math.min(d0.coop3.sheep, C.SHEEP_MAX) : 0, m = R ? Math.min(d0.coop3.ostr, C.OSTR_MAX) : 0, i, h, dx, dz, d, key = d0 && d0.ranch3 || '';
    if (key !== curRanch3) { curRanch3 = key; sheeps.length = 0; ostrs.length = 0; }
    if (!R) return;
    while (sheeps.length < n) sheeps.push({ x: R.ox + 1.5 + Math.random() * 7, z: R.oz + 2.6 + Math.random() * 1.9, tx: R.ox + 5, tz: R.oz + 3.5, t: Math.random() * 2, peck: 0, fx: 1, ph: Math.random() * 6 });
    sheeps.length = n;
    while (ostrs.length < m) ostrs.push({ x: R.ox + 1.5 + Math.random() * 7, z: R.oz + 6.9 + Math.random() * 2, tx: R.ox + 5, tz: R.oz + 8, t: Math.random() * 2, peck: 0, fx: 1, ph: Math.random() * 6 });
    ostrs.length = m;
    [[sheeps, 2.55, 2.0, .3], [ostrs, 6.9, 2.2, .5]].forEach(function (g) {
      var arr = g[0], k;
      for (k = 0; k < arr.length; k++) {
        h = arr[k];
        if (h.peck > 0) { h.peck -= dt; continue; }
        if (h.t > 0) { h.t -= dt; if (h.t <= 0 && Math.random() < .5) h.peck = 1.5 + Math.random() * 2.2; continue; }
        dx = h.tx - h.x; dz = h.tz - h.z; d = Math.hypot(dx, dz);
        if (d < .08) { h.t = 1 + Math.random() * 3; h.tx = R.ox + 1 + Math.random() * 8; h.tz = R.oz + g[1] + Math.random() * g[2]; }
        else { h.x += dx / d * g[3] * dt; h.z += dz / d * g[3] * dt; h.ph += dt * (g[3] > .4 ? 7 : 6); h.fx = (dx - dz) >= 0 ? 1 : -1; }
      }
    });
  }
  function drawRanch3() {
    var R = RZ3(), H = ELEV, ox = R.ox, oz = R.oz, X0 = ox + .35, X1 = ox + 9.65, Z0 = oz + .35, Z1 = oz + 9.65, Zm = oz + 5, c3 = G.data.coop3, i, a, b, q, list;
    function floor(za, zb, c0, c1) { poly(ctx, [px(X0, za, H), px(X1, za, H), px(X1, zb, H), px(X0, zb, H)], lg(ctx, px(X0, za, H)[1], px(X1, zb, H)[1], c0, c1), '#6f5b38', 1.2); }
    floor(Z0, Zm - .06, '#b9c47a', '#9aa85a');            // أرضية النعاج: عشب جاف
    floor(Zm + .06, Z1, '#e2cc98', '#cdb176');            // أرضية النعام: رمل
    for (i = 0; i < 70; i++) { a = X0 + .1 + hash(i + ox, 5) * (X1 - X0 - .2); b = Z0 + .1 + hash(i + oz, 9) * (Zm - Z0 - .3); q = px(a, b, H); ln(ctx, q, [q[0] - 1.5, q[1] - 3], '#6e9440', 1.1); ln(ctx, q, [q[0] + 1.5, q[1] - 3.4], '#87ad4d', 1.1); }
    fenceRun(X0, Z0, X1, Z0); fenceRun(X0, Z0, X0, Z1);
    // ---- نصف النعاج: حظيرة مسقوفة بالقش
    bx(ox + 1, ox + 4.4, oz + .55, oz + 1.9, 0, 17, '#c8935c', '#b57d45', '#8d5f33', H);
    poly(ctx, [px(ox + 1.8, oz + 1.9, H + 11), px(ox + 3.4, oz + 1.9, H + 11), px(ox + 3.4, oz + 1.9, H), px(ox + 1.8, oz + 1.9, H)], '#3b2a1a');
    bx(ox + .85, ox + 4.55, oz + .4, oz + 2.05, 17, 23, '#d8c47a', '#bfa95f', '#9c8745', H);
    for (i = 0; i < 3; i++) bx(ox + 5.2 + i * .75, ox + 5.85 + i * .75, oz + .7, oz + 1.3, 0, 6 + (i % 2) * 3, '#e3c95f', '#c9ae45', '#a58c35', H);
    trough(ox + 5.2, oz + 1.9, 2.2, false); trough(ox + 7.9, oz + 1.9, 1.2, true);
    list = sheeps.slice().sort(function (p, q2) { return (p.x + p.z) - (q2.x + q2.z); }); list.forEach(drawSheep);
    fenceRun(X0, Zm, ox + 4.2, Zm); fenceRun(ox + 5.5, Zm, X1, Zm);
    // ---- نصف النعام: مظلة وأحواض
    [ox + .95, ox + 4.55].forEach(function (x) { [Zm + .55, Zm + 1.85].forEach(function (z) { var p = px(x, z, H); ln(ctx, p, [p[0], p[1] - 26], '#6e4a28', 3.2); }); });
    bx(ox + .75, ox + 4.8, Zm + .4, Zm + 2.0, 26, 29, '#d9c9a0', '#bfae82', '#9c8c63', H);
    trough(ox + 6.1, Zm + 1.0, 2.2, true); trough(ox + 6.1, Zm + 1.8, 2.2, false);
    for (i = 0; i < Math.min(c3.oeggs, 4); i++) { q = px(ox + 8.9, oz + 7.2 + i * .3, H); ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(q[0] + .6, q[1] + 1, 4.2, 1.6, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#f2ead3'; ctx.beginPath(); ctx.ellipse(q[0], q[1] - 3, 3.4, 4.4, 0, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.ellipse(q[0] - 1, q[1] - 4.4, 1, 1.5, 0, 0, 7); ctx.fill(); }
    for (i = 0; i < Math.min(c3.wool, 3); i++) { q = px(ox + 9.1, oz + 3 + i * .4, H); ctx.fillStyle = '#f4efe2'; ctx.beginPath(); ctx.ellipse(q[0], q[1] - 3, 4.4, 3.6, 0, 0, 7); ctx.fill(); ctx.strokeStyle = '#cfc6ae'; ctx.lineWidth = .8; ctx.stroke(); }
    list = ostrs.slice().sort(function (p, q2) { return (p.x + p.z) - (q2.x + q2.z); }); list.forEach(drawOstrich);
    fenceRun(X1, Z0, X1, oz + 2); fenceRun(X1, oz + 3, X1, Zm); fenceRun(X1, Zm, X1, oz + 7); fenceRun(X1, oz + 8, X1, Z1);
    fenceRun(X0, Z1, X1, Z1);
  }
  function drawRanch2() {
    var R = RZ2(), H = ELEV, ox = R.ox, oz = R.oz, X0 = ox + .35, X1 = ox + 9.65, Z0 = oz + .35, Z1 = oz + 9.65, Zm = oz + 5, c2 = G.data.coop2, i, a, b, q, list;
    function floor(za, zb, c0, c1) { poly(ctx, [px(X0, za, H), px(X1, za, H), px(X1, zb, H), px(X0, zb, H)], lg(ctx, px(X0, za, H)[1], px(X1, zb, H)[1], c0, c1), '#6f5b38', 1.2); }
    floor(Z0, Zm - .06, '#cdb27a', '#b0925a');            // أرضية البقر: تبن وتراب
    floor(Zm + .06, Z1, '#a98f62', '#8c7248');            // أرضية الجاموس: تراب رطب
    for (i = 0; i < 80; i++) { a = X0 + .1 + hash(i + ox, 4) * (X1 - X0 - .2); b = Z0 + .1 + hash(i + oz, 8) * (Zm - Z0 - .3); q = px(a, b, H); ln(ctx, q, [q[0] + 4 * (hash(i, 6) - .5) * 2, q[1] - 1.6], hash(i, 2) > .5 ? '#e8d392' : '#a38449', 1); }
    // بركة طين للجاموس
    poly(ctx, [px(ox + 5.6, Zm + 1.5, H), px(ox + 8.9, Zm + 1.5, H), px(ox + 9.1, Zm + 3.6, H), px(ox + 5.4, Zm + 3.6, H)], '#6b5a3c', '#4d3f27', 1.2);
    poly(ctx, [px(ox + 5.9, Zm + 1.8, H), px(ox + 8.6, Zm + 1.8, H), px(ox + 8.8, Zm + 3.3, H), px(ox + 5.7, Zm + 3.3, H)], '#7c8b6a');
    fenceRun(X0, Z0, X1, Z0); fenceRun(X0, Z0, X0, Z1);
    // ---- نصف البقر: حظيرة حمراء كبيرة + علف وأحواض
    bx(ox + 1, ox + 4.4, oz + .55, oz + 2.0, 0, 22, '#d9c09a', '#c9ad84', '#a98b62', H);
    poly(ctx, [px(ox + 1.9, oz + 2.0, H + 14), px(ox + 3.5, oz + 2.0, H + 14), px(ox + 3.5, oz + 2.0, H), px(ox + 1.9, oz + 2.0, H)], '#4a2f1b');     // باب الحظيرة
    bx(ox + .85, ox + 4.55, oz + .4, oz + 2.15, 22, 27, '#b8392c', '#9c2f24', '#7a241b', H);                                                            // السقف
    for (i = 0; i < 3; i++) bx(ox + 5.2 + i * .75, ox + 5.85 + i * .75, oz + .7, oz + 1.3, 0, 6 + (i % 2) * 3, '#e3c95f', '#c9ae45', '#a58c35', H);       // بالات قش
    trough(ox + 5.2, oz + 1.9, 2.2, false); trough(ox + 7.9, oz + 1.9, 1.2, true);
    list = cows.slice().sort(function (p, q2) { return (p.x + p.z) - (q2.x + q2.z); }); list.forEach(function (c) { drawBovine(c, false); });
    fenceRun(X0, Zm, ox + 4.2, Zm); fenceRun(ox + 5.5, Zm, X1, Zm);
    // ---- نصف الجاموس: مظلة خشبية + أحواض
    bx(ox + .9, ox + 4.6, Zm + .5, Zm + .62, 0, 20, '#a9743f', '#9a6736', '#7d5230', H);
    [ox + .95, ox + 4.55].forEach(function (x) { [Zm + .55, Zm + 1.85].forEach(function (z) { var p = px(x, z, H); ln(ctx, p, [p[0], p[1] - 22], '#6e4a28', 3.2); }); });
    bx(ox + .75, ox + 4.8, Zm + .4, Zm + 2.0, 22, 25, '#8d5230', '#784426', '#5f351d', H);
    for (i = 0; i < 2; i++) bx(ox + 1.2 + i * 1.2, ox + 2.0 + i * 1.2, Zm + .75, Zm + 1.35, 0, 6, '#e3c95f', '#c9ae45', '#a58c35', H);
    trough(ox + 1.2, Zm + 2.3, 2.4, true);
    for (i = 0; i < Math.min(c2.milk, 4); i++) { q = px(ox + 9.1, oz + 7.1 + i * .3, H); ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(q[0], q[1] + .6, 3.4, 1.3, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#c9ced3'; ctx.fillRect(q[0] - 2.6, q[1] - 7, 5.2, 7); ctx.fillStyle = '#9aa0a6'; ctx.fillRect(q[0] - 2.6, q[1] - 7, 5.2, 1.4); ctx.fillStyle = '#e9f1f6'; ctx.fillRect(q[0] - 1.6, q[1] - 8.2, 3.2, 1.4); }
    list = buffs.slice().sort(function (p, q2) { return (p.x + p.z) - (q2.x + q2.z); }); list.forEach(function (c) { drawBovine(c, true); });
    fenceRun(X1, Z0, X1, oz + 2); fenceRun(X1, oz + 3, X1, Zm); fenceRun(X1, Zm, X1, oz + 7); fenceRun(X1, oz + 8, X1, Z1);
    fenceRun(X0, Z1, X1, Z1);
  }
  function drawActor(c) { if (c.kind === 't') drawTruck(c); else if (c.kind === 'w') drawWalker(c); else if (c.kind === 'v') drawVeh(c); else if (c.kind === 'g') drawStreetObj(c); else if (c.kind === 'f') drawPerson(c); else drawCar(c); }

  /* ---------- المصانع والطاحونة ---------- */
  var BLD = [];   // المصانع المبنية (كل مصنع = {x,z,w,d,h,label,wall,roof,chim})
  function facBuilt(f) { var d = G.data; return !!(d && d.fac && d.fac[f.id]); }
  World.syncFactories = function () {
    BLD.length = 0;
    FW.FACTORIES.forEach(function (f) {
      if (!facBuilt(f) || f.look === 'mill') return;
      var B = { x: f.x, z: f.z, w: f.w, d: f.d, h: f.h, label: f.sign, wall: f.wall, roof: f.roof, chim: f.chim || [], fid: f.id };
      bSprite(B); BLD.push(B);
    });
    needObjs = true;
  };
  function drawFactoryPads() {   // أرضية المصانع + لافتة «أرض للبناء» للمصانع غير المبنية
    FW.FACTORIES.forEach(function (f) {
      var built = facBuilt(f), q;
      poly(ctx, [px(f.x - .6, f.z - .6, 0), px(f.x + f.w + .6, f.z - .6, 0), px(f.x + f.w + .6, f.z + f.d + .6, 0), px(f.x - .6, f.z + f.d + .6, 0)],
        built ? '#d3cfc1' : 'rgba(255,255,255,.14)', built ? '#8f8b7d' : 'rgba(255,255,255,.6)', 1.6);
      if (!built) {
        q = px(f.x + f.w / 2, f.z + f.d / 2, 0);
        ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
        ctx.font = '34px sans-serif'; ctx.fillStyle = '#000'; ctx.fillText('🏗️', q[0], q[1] - 16);
        ctx.font = 'bold 15px sans-serif'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(40,40,30,.75)'; ctx.fillStyle = '#fff';
        ctx.strokeText(f.name, q[0], q[1] + 12); ctx.fillText(f.name, q[0], q[1] + 12);
        ctx.font = 'bold 11px sans-serif'; ctx.lineWidth = 3; ctx.strokeText('مستوى ' + f.lvl + ' • ' + f.cost + ' 🪙', q[0], q[1] + 30); ctx.fillText('مستوى ' + f.lvl + ' • ' + f.cost + ' 🪙', q[0], q[1] + 30);
        ctx.restore();
      }
    });
  }
  var WORKP = [{ t: 'casual', cl: ['#e8892b', '#c46f1c'], pants: '#35405a', head: 'cap' }, { t: 'casual', cl: ['#2f7fb5', '#245f88'], pants: '#2f3a4f', head: 'cap' }, { t: 'woman', cl: ['#c0392b', '#8e2a20'], head: 'hijab', sc: '#f3e7d3' }];
  function facWorkers() {   // العمال: يتحركون قدام المصنع وهو يشتغل، ويقفون إذا توقف
    var d = G.data, out = [];
    if (!d || !d.fac) return out;
    FW.FACTORIES.forEach(function (f, fi) {
      var fa = d.fac[f.id], i, ph, u, v, lane, wx;
      if (!fa || !fa.w) return;
      for (i = 0; i < fa.w; i++) {
        ph = time * .55 * (fa.run ? 1 : 0) + i * 2.1 + fi * 1.3; u = Math.sin(ph); v = Math.cos(ph);
        lane = f.z + f.d + 1.0 + (i % 2) * .9; wx = f.x + 1.3 + (f.w - 2.6) * (i + .5) / fa.w + u * (fa.run ? 1.1 : 0);
        out.push({ kind: 'f', x: wx, z: lane, h: 0, s: wx + lane, fx: v >= 0 ? 1 : -1, front: true, walk: !!fa.run && Math.abs(v) > .2, ph: time * 5 + i, P: WORKP[(i + fi) % 3], sk: SKIN[(i + fi) % 5], hc: HAIR[(i + fi) % 5] });
      }
    });
    return out;
  }
  function bSprite(B) {
    var w = B.w, d = B.d, Hh = B.h, Wd = (w + d) * HW + 40, Ht = (w + d) * HH + Hh + 110, Ox = d * HW + 20, Oy = Hh + 90, chim = [];
    var c = mk(Wd, Ht, function (g) {
      var k;
      function p(x, z, h) { return [Ox + (x - z) * HW, Oy + (x + z) * HH - (h || 0)]; }
      function pl(pn, a, h) { return pn === 'z' ? p(a, d, h) : p(w, a, h); }
      g.fillStyle = 'rgba(0,0,0,.16)'; poly(g, [p(0, d, 0), p(w, d, 0), p(w, 0, 0), p(w + .6, 0, 0), p(w + .6, d + .6, 0), p(0, d + .6, 0)], 'rgba(0,0,0,.16)');
      poly(g, [p(0, d, Hh), p(w, d, Hh), p(w, d, 0), p(0, d, 0)], lg(g, p(0, d, Hh)[1], p(0, d, 0)[1], B.wall[0], B.wall[1]), 'rgba(0,0,0,.3)', 1);
      poly(g, [p(w, d, Hh), p(w, 0, Hh), p(w, 0, 0), p(w, d, 0)], lg(g, p(w, d, Hh)[1], p(w, 0, 0)[1], B.wall[2], B.wall[3]), 'rgba(0,0,0,.3)', 1);
      poly(g, [p(0, 0, Hh), p(w, 0, Hh), p(w, d, Hh), p(0, d, Hh)], B.roof, 'rgba(0,0,0,.3)', 1);
      [['z', w], ['x', d]].forEach(function (f) { for (k = .6; k < f[1] - .7; k += 1.1) poly(g, [pl(f[0], k, Hh - 10), pl(f[0], k + .7, Hh - 10), pl(f[0], k + .7, Hh - 24), pl(f[0], k, Hh - 24)], '#8fb8d0', '#3a3a3a', 1); });
      poly(g, [pl('z', w / 2 - 1, Hh * .5), pl('z', w / 2 + 1, Hh * .5), pl('z', w / 2 + 1, 0), pl('z', w / 2 - 1, 0)], '#5a6068', '#2a2a2a', 1.2);
      for (k = 1; k < 5; k++) ln(g, pl('z', w / 2 - 1, Hh * .5 * k / 5), pl('z', w / 2 + 1, Hh * .5 * k / 5), 'rgba(0,0,0,.35)', 1);
      B.chim.forEach(function (c) {
        var q = p(c[0], c[1], Hh), gr = g.createLinearGradient(q[0] - 6, 0, q[0] + 6, 0); gr.addColorStop(0, '#b0614a'); gr.addColorStop(1, '#6e3626');
        g.fillStyle = gr; g.fillRect(q[0] - 6, q[1] - 42, 12, 42); g.fillStyle = '#3a2a24'; g.beginPath(); g.ellipse(q[0], q[1] - 42, 6, 2.4, 0, 0, 7); g.fill();
        g.fillStyle = '#e9d28a'; g.fillRect(q[0] - 6, q[1] - 30, 12, 3); chim.push([q[0] - Ox, q[1] - 42 - Oy]);
      });
      poly(g, [pl('z', .5, Hh + 15), pl('z', w - .5, Hh + 15), pl('z', w - .5, Hh + 2), pl('z', .5, Hh + 2)], '#2b3a4a', '#e9d28a', 1.2);
      var a = pl('z', .5, Hh + 15);
      g.save(); g.translate(a[0], a[1]); g.transform(1, .5, 0, 1, 0, 0); g.fillStyle = '#ffe9a0'; g.font = 'bold 10px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(B.label, (w - 1) * HW / 2, 6.5); g.restore();
    });
    B.spr = { c: c, ox: Ox, oy: Oy, W: Wd, H: Ht, chim: chim };
  }
  function drawBld(o) {
    var S = o.def.spr, q = px(o.x, o.z, 0), i, k, t;
    ctx.drawImage(S.c, q[0] - S.ox, q[1] - S.oy, S.W, S.H);
    for (i = 0; i < S.chim.length; i++) for (k = 0; k < 3; k++) {
      t = (time * .5 + k / 3 + i * .27) % 1; ctx.globalAlpha = (1 - t) * .55; ctx.fillStyle = '#e9e9e9';
      ctx.beginPath(); ctx.arc(q[0] + S.chim[i][0] + t * 14, q[1] + S.chim[i][1] - 4 - t * 46, 3 + t * 7, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function drawMill(o) {
    var q = px(o.x + .5, o.z + .5, 0), k, ang, gr = ctx.createLinearGradient(q[0] - 20, 0, q[0] + 20, 0), hx = q[0], hy = q[1] - 100;
    ctx.save(); ctx.translate(q[0], q[1]); ctx.scale(1.6, 1.6); ctx.translate(-q[0], -q[1]);
    gr.addColorStop(0, '#e6d8b4'); gr.addColorStop(.6, '#c8b68a'); gr.addColorStop(1, '#8f7e58');
    ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(q[0] + 12, q[1] + 3, 30, 9, 0, 0, 7); ctx.fill();
    poly(ctx, [[q[0] - 22, q[1]], [q[0] + 22, q[1]], [q[0] + 13, q[1] - 92], [q[0] - 13, q[1] - 92]], gr, '#6e5d3c', 1.2);
    for (k = 1; k < 6; k++) ln(ctx, [q[0] - 22 + k * 1.5 + 0, q[1] - k * 15], [q[0] + 22 - k * 1.5, q[1] - k * 15], 'rgba(90,70,40,.35)', 1);
    poly(ctx, [[q[0] - 6, q[1]], [q[0] + 6, q[1]], [q[0] + 6, q[1] - 20], [q[0] - 6, q[1] - 20]], '#5a3a22', '#2a1a0c', 1);
    poly(ctx, [[q[0] - 7, q[1] - 56], [q[0] + 7, q[1] - 56], [q[0] + 7, q[1] - 68], [q[0] - 7, q[1] - 68]], '#7fb4d0', '#3a2a1c', 1);
    poly(ctx, [[q[0] - 17, q[1] - 92], [q[0] + 17, q[1] - 92], [q[0], q[1] - 120]], '#b3412d', '#6e2a1c', 1.2);
    for (k = 0; k < 4; k++) {
      ang = time * .7 + k * Math.PI / 2; var dx = Math.cos(ang), dy = Math.sin(ang), nx = -dy, ny = dx;
      ln(ctx, [hx, hy], [hx + dx * 50, hy + dy * 50], '#6b4a2b', 3);
      poly(ctx, [[hx + dx * 10 + nx * 2, hy + dy * 10 + ny * 2], [hx + dx * 50 + nx * 2, hy + dy * 50 + ny * 2], [hx + dx * 50 + nx * 12, hy + dy * 50 + ny * 12], [hx + dx * 10 + nx * 12, hy + dy * 10 + ny * 12]], '#f3ead0', '#8a6a3a', 1);
    }
    ctx.fillStyle = '#4a3220'; ctx.beginPath(); ctx.arc(hx, hy, 4.5, 0, 7); ctx.fill();
    ctx.restore();
  }
  /* ---------- رسم الشارع والإشارات ---------- */
  function strip(x0, x1, z0, z1, fill, stroke, lw) { poly(ctx, [px(x0, z0, 0), px(x1, z0, 0), px(x1, z1, 0), px(x0, z1, 0)], fill, stroke, lw); }
  function dashSeg(x0, x1, z, col, lw, d1, d2) { if (x1 <= x0) return; ctx.save(); ctx.setLineDash([d1, d2]); ln(ctx, px(x0, z, 0), px(x1, z, 0), col, lw); ctx.restore(); }
  function drawRoad() {
    var bank = sq(BK0, BK1), xa = RD.x0, xb = RD.x1, z0 = RD.z0, z1 = RD.z1, zc = RD.zc, k, p, t, g0 = RGATE[0].x, g1 = RGATE[1].x, zl0 = zc + .15, zl1 = z1 - .65, zn0 = z0 + .3, zn1 = zc - .15;
    poly(ctx, bank, lg(ctx, bank[0][1], bank[2][1], '#78a843', '#4d7f2f'));
    poly(ctx, sq(LD0 - .05, LD1 + .05), null, 'rgba(95,80,50,.5)', 3);                    // حافة أرض المزرعة
    strip(xa, xb, z0 - .6, z0, '#c3bfb0');                                                   // الرصيف الشمالي
    strip(xa, xb, z0, z1, '#64676c');                                                        // الإسفلت
    strip(xa, xb, z1 - .45, z1, '#c3bfb0');                                                  // الرصيف الجنوبي
    ln(ctx, px(xa, z0, 0), px(xb, z0, 0), '#8d897c', 2.4); ln(ctx, px(xa, z1 - .45, 0), px(xb, z1 - .45, 0), '#8d897c', 2.4);
    for (k = 0; k < ROADP.length; k++) { p = ROADP[k]; strip(p.x, p.x + p.w, p.z, p.z + p.h, p.c); }
    ln(ctx, px(xa, z0 + .2, 0), px(xb, z0 + .2, 0), 'rgba(255,255,255,.72)', 1.8);          // خطوط الحافة
    ln(ctx, px(xa, z1 - .65, 0), px(xb, z1 - .65, 0), 'rgba(255,255,255,.72)', 1.8);
    dashSeg(xa, g0 - 2.3, zc, '#e9d98c', 2, 12, 9); dashSeg(g0 + 2.3, XW.x0 - 1.4, zc, '#e9d98c', 2, 12, 9);   // خط المنتصف (ينقطع عند الممر والسكة)
    dashSeg(XW.x1 + 1.4, g1 - 2.3, zc, '#e9d98c', 2, 12, 9); dashSeg(g1 + 2.3, xb, zc, '#e9d98c', 2, 12, 9);
    for (t = z0 + .3; t < z1 - .65; t += .62) strip(XW.x0, XW.x1, t, t + .34, 'rgba(255,255,255,.92)');   // ممر المشاة (زيبرا)
    strip(STOPX[0], STOPX[0] + .16, zl0, zl1, '#f2f0e4'); strip(STOPX[1] - .16, STOPX[1], zn0, zn1, '#f2f0e4');   // خطوط التوقف
    RGATE.forEach(function (g) { strip(g.x - 1.9, g.x - 1.76, zl0, zl1, '#f2f0e4'); strip(g.x + 1.76, g.x + 1.9, zn0, zn1, '#f2f0e4'); });
  }
  function drawRoadCrossings() {   // ألواح التقاطع فوق السكة ليظهر مستوياً مع الإسفلت
    var z0 = RD.z0, z1 = RD.z1 - .45, t;
    RGATE.forEach(function (g) {
      strip(g.x - .7, g.x + .7, z0, z1, '#5f6267');
      for (t = z0 + .15; t < z1; t += .5) ln(ctx, px(g.x - .62, t, 0), px(g.x + .62, t, 0), 'rgba(0,0,0,.2)', 1.4);
      [-.2, .2].forEach(function (o) { ln(ctx, px(g.x + o, z0, 0), px(g.x + o, z1, 0), '#4b4f55', 2.4); ln(ctx, px(g.x + o - .03, z0, 0), px(g.x + o - .03, z1, 0), 'rgba(190,195,200,.55)', 1); });
    });
  }
  function lampDot(x, y, r, on, col) {
    if (on) { ctx.globalAlpha = .32; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r * 2.4, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
    ctx.fillStyle = on ? col : 'rgba(25,27,30,.95)'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    if (on) { ctx.fillStyle = 'rgba(255,255,255,.65)'; ctx.beginPath(); ctx.arc(x - r * .3, y - r * .3, r * .35, 0, 7); ctx.fill(); }
  }
  function postAt(q, h, w) {
    ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(q[0] + 3, q[1] + 1, 5, 2, 0, 0, 7); ctx.fill();
    ln(ctx, q, [q[0], q[1] - h], '#43484f', w); ln(ctx, [q[0] - w * .3, q[1]], [q[0] - w * .3, q[1] - h], 'rgba(255,255,255,.25)', .8);
  }
  function drawStreetObj(o) {
    var q = px(o.x, o.z, 0), cl, pl, gt, shut, blink, f, hgt, base, tip, tp;
    if (o.t === 'car') {
      cl = carLight(); postAt(q, 30, 2.6);
      ctx.fillStyle = '#25282c'; ctx.fillRect(q[0] - 5.5, q[1] - 56, 11, 27); ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = .8; ctx.strokeRect(q[0] - 5.5, q[1] - 56, 11, 27);
      lampDot(q[0], q[1] - 51, 3, cl === 'red', '#ff3b30'); lampDot(q[0], q[1] - 43, 3, cl === 'yellow', '#ffc61a'); lampDot(q[0], q[1] - 35, 3, cl === 'green', '#37d65a');
    } else if (o.t === 'ped') {
      pl = pedLight(); postAt(q, 26, 2.4);
      ctx.fillStyle = '#25282c'; ctx.fillRect(q[0] - 5, q[1] - 46, 10, 21); ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = .8; ctx.strokeRect(q[0] - 5, q[1] - 46, 10, 21);
      lampDot(q[0], q[1] - 40, 3.2, pl === 'dont', '#ff3b30');
      lampDot(q[0], q[1] - 30, 3.2, pl === 'walk' || (pl === 'flash' && Math.floor(time * 3.5) % 2 === 0), '#37d65a');
    } else if (o.t === 'gate') {
      gt = RGATE[o.gi]; shut = gt.shut; blink = Math.floor(time * 2.6) % 2; postAt(q, 24, 2.8);
      ln(ctx, [q[0] - 7, q[1] - 52], [q[0] + 7, q[1] - 40], '#f3f1ea', 2.2); ln(ctx, [q[0] + 7, q[1] - 52], [q[0] - 7, q[1] - 40], '#f3f1ea', 2.2);   // علامة تقاطع سكة
      ctx.fillStyle = '#2a2d31'; ctx.fillRect(q[0] - 7, q[1] - 38, 14, 12);
      lampDot(q[0] - 3.2, q[1] - 32, 2.6, shut && blink === 1, '#ff3b30'); lampDot(q[0] + 3.2, q[1] - 32, 2.6, shut && blink === 0, '#ff3b30');
      f = .16 + .84 * gt.k; hgt = 18 + 30 * (1 - gt.k); base = px(o.x, o.z, 18); tip = px(o.x, o.z + o.dz * f, hgt);   // الذراع تنزل وتطلع
      ln(ctx, base, tip, '#f3f1ea', 3.6); ctx.save(); ctx.setLineDash([5, 5]); ln(ctx, base, tip, '#d63a2f', 3.6); ctx.restore();
    } else if (o.t === 'lamp') {
      postAt(q, 54, 2.2); tp = px(o.x, o.z + 1, 54); ln(ctx, [q[0], q[1] - 54], tp, '#43484f', 2);
      ctx.fillStyle = '#5a5f66'; ctx.beginPath(); ctx.ellipse(tp[0], tp[1], 5, 2.2, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff3c0'; ctx.beginPath(); ctx.ellipse(tp[0], tp[1] + 1.2, 3.6, 1.4, 0, 0, 7); ctx.fill();
    }
  }

  /* ---------- الكاش الثابت: الأرض والمنحدرات ---------- */
  function face(g, a, len, slope, pal, seed) {
    var r = rng(seed * 7 + 3), i, x;
    g.save(); g.translate(a[0], a[1]); g.transform(1, slope, 0, 1, 0, 0);
    g.fillStyle = lg(g, 0, ELEV, pal[0], pal[1]); g.fillRect(0, 0, len, ELEV);
    for (i = 0; i < len / 4; i++) { g.fillStyle = r() > .5 ? 'rgba(215,185,145,.28)' : 'rgba(0,0,0,.25)'; g.fillRect(r() * len, 3 + r() * (ELEV - 5), 1 + r() * 3, 1 + r() * 1.6); }
    g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(0, ELEV * .55, len, 1);
    g.fillStyle = lg(g, 0, 4, '#7cbc44', '#3f7a22'); g.fillRect(0, 0, len, 3.5);
    g.fillStyle = '#4a8a2a'; for (x = 0; x < len; x += 3 + r() * 6) g.fillRect(x, 3, 1.6 + r() * 2, 1 + r() * 4);
    g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(0, ELEV - 2.5, len, 2.5);
    g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, ELEV - .5, len, 1.2);
    g.restore();
  }
  function chunk(g, cx, cz, own) {
    var x0 = cx * 11, z0 = cz * 11, x1 = x0 + 10, z1 = z0 + 10, x, z, q, L = px(x0, z1, ELEV), B = px(x1, z1, ELEV), R = px(x1, z0, ELEV), T = px(x0, z0, ELEV);
    for (z = z0; z < z1; z++) for (x = x0; x < x1; x++) { q = px(x, z, ELEV); g.drawImage(spr['g' + Math.floor(hash(x, z) * 8)], q[0] - OX, q[1] - OY, SW, SH); }
    if (cx === 0 && cz === 0) for (z = 7; z <= 9; z++) for (x = 4; x <= 5; x++) { q = px(x, z, ELEV); g.drawImage(spr.path, q[0] - OX, q[1] - OY, SW, SH); }
    if (!own) {
      poly(g, [T, R, B, L], 'rgba(22,34,18,.36)');
    } else poly(g, [T, R, B, L], null, 'rgba(255,250,210,.22)', 1.5);
  }
  function buildCache() {
    if (!cache) { cache = document.createElement('canvas'); cache.width = Math.ceil(CW * S); cache.height = Math.ceil(CH * S); }
    var g = cache.getContext('2d'), list = [], cx, cz;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cache.width, cache.height); g.setTransform(S, 0, 0, S, COX * S, COY * S);
    for (cz = -1; cz <= 1; cz++) for (cx = -1; cx <= 1; cx++) list.push([cx, cz]);
    list.sort(function (a, b) { return (a[0] + a[1]) - (b[0] + b[1]); });
    list.forEach(function (c) { chunk(g, c[0], c[1], G.data.chunks.indexOf(Grid.ckey(c[0], c[1])) >= 0); });
    var x, z, q, ax, az;
    for (z = LD0; z < LD1; z++) for (x = LD0; x < LD1; x++) {
      ax = Grid.isCanal(x); az = Grid.isCanal(z); if (!ax && !az) continue;
      q = px(x, z, ELEV); g.drawImage(spr[ax && az ? 'r2' : ax ? 'r1' : 'r0'], q[0] - OX, q[1] - OY, SW, SH);
    }
    face(g, px(LD0, LD1, ELEV), (LD1 - LD0) * 32, .5, ['#a07c4e', '#6c4f2e'], 1);
    face(g, px(LD1, LD1, ELEV), (LD1 - LD0) * 32, -.5, ['#876437', '#583f22'], 2);
  }

  function rebuild() {
    var d = G.data, x, z, n = [], k, p, c, r;
    var hs = HS.x + HS.z + HS.w + HS.d - .5, hx1 = HS.x + HS.w, hz1 = HS.z + HS.d;
    Object.keys(d.tiles).forEach(function (key) {
      p = key.split(','); x = +p[0]; z = +p[1]; var sv = x + z;
      if ((x >= hx1 && x <= 9 && z >= HS.z && z < hz1) || (z >= hz1 && z <= 9 && x >= HS.x && x < hx1)) sv = Math.max(sv, hs + .1);
      n.push({ k: 'tile', x: x, z: z, t: d.tiles[key], s: sv });
    });
    for (z = X0; z < X1; z++) for (x = X0; x < X1; x++) {
      if (!Grid.chunkOf(x, z) || G.isOwned(x, z)) continue;
      r = hash(x, z);
      if (r < .075) { k = hash(z, x); n.push({ k: 'tree', x: x, z: z, v: k < .3 ? 1 : k < .6 ? 0 : k < .78 ? 2 : 3, s: x + z }); }
    }
    n.push({ k: 'house', x: HS.x, z: HS.z, s: hs });
    var RR = RZ(); if (RR) n.push({ k: 'pen', x: RR.ox, z: RR.oz, s: RR.ox + RR.oz + 10, big: true });
    var RR3 = RZ3(); if (RR3) n.push({ k: 'pen3', x: RR3.ox, z: RR3.oz, s: RR3.ox + RR3.oz + 10, big: true });
    var RR2 = RZ2(); if (RR2) n.push({ k: 'pen2', x: RR2.ox, z: RR2.oz, s: RR2.ox + RR2.oz + 10, big: true });
    n.push({ k: 'station', x: -14, z: -20, s: -33, big: true });
    if (G.data.park && FW.Park.lv('gate')) FW.Park.ITEMS.forEach(function (it) { if (FW.Park.lv(it.id)) n.push({ k: 'park', x: it.x, z: it.z, it: it, s: it.x + it.z + (it.id === 'coaster' ? 2 : 0), big: true }); });
    BLD.forEach(function (B) { n.push({ k: 'bld', x: B.x, z: B.z, def: B, s: B.x + B.z + B.w + B.d - .5, big: true }); });
    FW.FACTORIES.forEach(function (f) { if (f.look === 'mill' && facBuilt(f)) n.push({ k: 'mill', x: f.x + f.w / 2 - .5, z: f.z + f.d / 2 - .5, s: f.x + f.z + (f.w + f.d) / 2, big: true }); });
    for (z = -1; z <= 1; z++) for (x = -1; x <= 1; x++) {
      if (d.chunks.indexOf(Grid.ckey(x, z)) >= 0) continue;
      c = G.canBuyChunk(x, z); n.push({ k: 'sign', x: x * 11 + 5, z: z * 11 + 5, buy: !!c.adjacent, price: G.landPrice(), s: x * 11 + z * 11 + 10 });
    }
    n = n.concat(bankTrees);
    n.sort(function (a, b) { return a.s - b.s || a.x - b.x; });
    objs = n; calcBadges(Date.now());
  }

  function calcBadges(now) {
    var per = {}, out = [], seed = G.data.seed, hoeMode = G.data.tool === 'hoe';
    function ent(ck, cx, cz) { return per[ck] || (per[ck] = { cx: cx, cz: cz, s: [0, 0, 0], d: [0, 0, 0], r: [0, 0, 0], h: [0, 0, 0] }); }
    Object.keys(G.data.tiles).forEach(function (key) {
      var t = G.data.tiles[key]; if (t.t !== 'crop' && t.t !== 'soil') return;
      var p = key.split(','), x = +p[0], z = +p[1], c = Grid.chunkOf(x, z); if (!c) return;
      var e = ent(Grid.ckey(c.cx, c.cz), c.cx, c.cz);
      var a = t.t === 'soil' ? e.s : G.isRipe(t) ? e.r : G.isWet(t, now) ? null : e.d; if (a) { a[0]++; a[1] += x; a[2] += z; }
    });
    if (hoeMode) G.data.chunks.forEach(function (ck) {      // مربعات عشبية فارغة تنتظر الحراثة
      var p = ck.split(','), cx = +p[0], cz = +p[1], e = ent(ck, cx, cz), x, z;
      for (z = cz * C.PITCH; z < cz * C.PITCH + C.CHUNK; z++) for (x = cx * C.PITCH; x < cx * C.PITCH + C.CHUNK; x++) {
        if (G.getTile(x, z) || G.isHouse(x, z) || G.isRanch(x, z)) continue; e.h[0]++; e.h[1] += x; e.h[2] += z;
      }
    });
    Object.keys(per).forEach(function (ck) {
      var e = per[ck], list = [], i, bx, bz;
      if (e.h[0]) list.push({ kind: 'hoe', v: e.h });
      if (e.s[0]) list.push({ kind: 'plant', icon: CR[seed] ? CR[seed].icon : '🌱', v: e.s });
      if (e.d[0]) list.push({ kind: 'water', v: e.d });
      if (e.r[0]) list.push({ kind: 'harvest', v: e.r });
      for (i = 0; i < list.length; i++) { bx = list[i].v[1] / list[i].v[0] + .5; bz = list[i].v[2] / list[i].v[0] + .5;
        if (e.cx === 0 && e.cz === 0 && bx > HS.x - .8 && bx < HS.x + HS.w + .8 && bz > HS.z - .8 && bz < HS.z + HS.d + .8) { bx = HS.x + HS.w / 2; bz = HS.z + HS.d + 1.4; } // لا تغطي الزر البيت
        out.push({ kind: list[i].kind, icon: list[i].icon, cx: e.cx, cz: e.cz, n: list[i].v[0], x: bx, z: bz, ox: (i - (list.length - 1) / 2) * 48 }); }
    });
    var RB = RZ(); if (RB && G.data.coop.eggs > 0) out.push({ kind: 'egg', cx: 0, cz: 0, n: G.data.coop.eggs, x: RB.ox + 9.2, z: RB.oz + 2.5, ox: 0 });
    if (RB && G.data.coop.milk > 0) out.push({ kind: 'milk', cx: 0, cz: 0, n: G.data.coop.milk, x: RB.ox + 9.2, z: RB.oz + 7.5, ox: 0 });
    var RB3 = RZ3(); if (RB3 && G.data.coop3.wool + G.data.coop3.oeggs > 0) out.push({ kind: 'prod3', cx: 0, cz: 0, n: G.data.coop3.wool + G.data.coop3.oeggs, x: RB3.ox + 9.2, z: RB3.oz + 7.5, ox: 0 });
    var RB2 = RZ2(); if (RB2 && G.data.coop2.milk > 0) out.push({ kind: 'milk2', cx: 0, cz: 0, n: G.data.coop2.milk, x: RB2.ox + 9.2, z: RB2.oz + 7.5, ox: 0 });
    if (G.data.fac) FW.FACTORIES.forEach(function (f) {
      var fa = G.data.fac[f.id]; if (!fa) return;
      if (fa.out > 0) out.push({ kind: 'fac', id: f.id, icon: FW.GOODS[f.out.g].icon, cx: 0, cz: 0, n: fa.out, x: f.x + f.w / 2, z: f.z + f.d + .3, ox: 0 });
      else if (!fa.w) out.push({ kind: 'fac', id: f.id, icon: '👷', cx: 0, cz: 0, n: 0, x: f.x + f.w / 2, z: f.z + f.d + .3, ox: 0 });
    });
    var pkd = G.data.park; if (pkd && FW.Park.lv('gate') && pkd.box >= 1) out.push({ kind: 'park', cx: 0, cz: 0, n: Math.floor(pkd.box), x: 5.5 + PK.OFF.x, z: 34.4 + PK.OFF.z, ox: 0 });
    var tk = G.data.truck;
    if (tk && tk.st === 'parked' && tk.value > 0) out.push({ kind: 'truck', cx: 0, cz: 0, n: tk.value, x: C.TRUCK.STOP.x, z: C.TRUCK.STOP.z, ox: 0 });
    badges = out;
  }
  function drawBadges() {
    var s = clamp(.85 / zoom, 1, 2.2), i, b, q, bob;
    hits = [];
    for (i = 0; i < badges.length; i++) {
      b = badges[i]; q = px(b.x, b.z, ELEV + 64); bob = Math.sin(time * 3 + i) * 3;
      hits.push({ b: b, x: q[0] + b.ox * s, y: q[1] - 6 * s, r: 22 * s });
      ctx.save(); ctx.translate(q[0] + b.ox * s, q[1] + bob - 6 * s); ctx.scale(s, s);
      ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(0, 30, 12, 3.5, 0, 0, 7); ctx.fill();
      poly(ctx, [[-7, 15], [0, 25], [7, 15]], '#d9a93f');
      ctx.beginPath(); ctx.arc(0, 0, 19, 0, 7); ctx.fillStyle = lg(ctx, -19, 19, '#fffaf0', b.kind === 'water' ? '#cfeaf8' : b.kind === 'plant' ? '#d8f0b8' : b.kind === 'hoe' ? '#e6c9a0' : '#f3e2b0'); ctx.fill(); ctx.strokeStyle = '#d9a93f'; ctx.lineWidth = 3; ctx.stroke();
      ctx.font = '21px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#000'; ctx.fillText(b.kind === 'truck' ? '💰' : b.kind === 'park' ? '🎡' : b.kind === 'fac' ? b.icon : b.kind === 'egg' ? '🥚' : (b.kind === 'milk' || b.kind === 'milk2') ? '🥛' : b.kind === 'prod3' ? '🧶' : b.kind === 'water' ? '💧' : b.kind === 'plant' ? b.icon : b.kind === 'hoe' ? '⛏️' : '🧺', 0, 1);
      var lab = b.kind === 'fac' && !b.n ? '+' : (b.kind === 'truck' || b.kind === 'park') ? (b.n >= 1e6 ? (b.n / 1e6).toFixed(1) + 'M' : b.n >= 1000 ? (b.n / 1000).toFixed(1) + 'k' : '' + b.n) : (b.n > 99 ? '99+' : '' + b.n), tw;
      ctx.font = 'bold 10px sans-serif'; tw = Math.max(0, ctx.measureText(lab).width + 6 - 17);
      ctx.save(); ctx.strokeStyle = '#3b2a14'; ctx.lineWidth = 17; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(14 - tw / 2, -14); ctx.lineTo(14 + tw / 2, -14); ctx.stroke(); ctx.restore();
      ctx.fillStyle = '#fff'; ctx.fillText(lab, 14, -13.5);
      ctx.restore();
    }
  }


  /* ---------- جبال عالية حول نهاية العالم (بمكان لون السماء) ---------- */
  var MLAY = [
    { d: 86, H: 1700, c: ['#d3e0ea', '#9bb3c8'], r: ['#e6eef5', '#b7c9d9'], snow: .5, tr: 0 },
    { d: 62, H: 1300, c: ['#b4cbd2', '#7fa2b0'], r: ['#d6e2e8', '#9db8c4'], snow: .55, tr: 0 },
    { d: 42, H: 960, c: ['#93bba0', '#5f8b78'], r: ['#b9c6b6', '#8a9a8b'], snow: .65, tr: 0 },
    { d: 24, H: 620, c: ['#6aa656', '#3c6f33'], r: ['#a9a58a', '#7d7a64'], snow: 0, tr: 1 },
    { d: 3, H: 340, c: ['#5c9a45', '#2f6628'], r: ['#9c9880', '#716e5a'], snow: 0, tr: 2 }
  ], MT = null;
  function mEdge(e, d, s) { return e ? px(s, BK0 - d, 0) : px(BK0 - d, s, 0); }
  function buildMountains() {
    MT = [];
    MLAY.forEach(function (L, li) {
      [0, 1].forEach(function (e) {
        var r = rng(900 + li * 31 + e * 7), s = BK0 - L.d - 14, S1 = BK1 + 14, peaks = [], sp, p, k, n, t;
        while (s < S1) {
          sp = 8 + r() * 6; p = { c: s + sp / 2, w: sp * (.95 + r() * .35), h: L.H * (.5 + r() * .62), a: .3 + r() * .25, b: .3 + r() * .25, ja: (r() - .5) * .3, jb: (r() - .5) * .3, trees: [] };
          if (L.tr) {
            n = L.tr === 2 ? 34 : 24;
            for (k = 0; k < n; k++) { t = (r() * 2 - 1) * .82; p.trees.push({ s: p.c + t * p.w, yo: r() * p.h * (1 - Math.abs(t)) * .8, th: (L.tr === 2 ? 58 : 38) + r() * (L.tr === 2 ? 70 : 46), sh: r() }); }
            p.trees.sort(function (a, b) { return b.yo - a.yo; });
          }
          peaks.push(p); s += sp * (.7 + r() * .3);
        }
        MT.push({ li: li, e: e, L: L, peaks: peaks });
      });
    });
  }
  function mTree(x, y, th, sh) {
    var w = th * .26, d = ctx;
    d.fillStyle = '#4a3422'; d.fillRect(x - 1.5, y - th * .08, 3, th * .1);
    d.fillStyle = sh > .5 ? '#2c6a34' : '#255c2e'; d.beginPath();
    d.moveTo(x, y - th); d.lineTo(x + w * .5, y - th * .64); d.lineTo(x + w * .26, y - th * .64); d.lineTo(x + w * .74, y - th * .34); d.lineTo(x + w * .4, y - th * .34);
    d.lineTo(x + w, y - th * .06); d.lineTo(x - w, y - th * .06); d.lineTo(x - w * .4, y - th * .34); d.lineTo(x - w * .74, y - th * .34); d.lineTo(x - w * .26, y - th * .64); d.lineTo(x - w * .5, y - th * .64); d.closePath(); d.fill();
    d.fillStyle = 'rgba(160,220,120,.28)'; d.beginPath();
    d.moveTo(x, y - th); d.lineTo(x - w * .5, y - th * .64); d.lineTo(x - w * .26, y - th * .64); d.lineTo(x - w * .74, y - th * .34); d.lineTo(x - w * .4, y - th * .34); d.lineTo(x - w, y - th * .06); d.lineTo(x, y - th * .06); d.closePath(); d.fill();
  }
  function drawMountains(xl, xr) {
    if (!MT) buildMountains();
    MT.forEach(function (m) {
      var L = m.L, ext = 16 * L.d + 150, e = m.e;
      m.peaks.forEach(function (p) {
        var bc = mEdge(e, L.d, p.c), fa = mEdge(e, L.d, p.c - p.w), fb = mEdge(e, L.d, p.c + p.w), ap = [bc[0], bc[1] - p.h];
        if (ap[0] < xl - 260 || ap[0] > xr + 260) return;
        var ma = mEdge(e, L.d, p.c - p.w * p.a), mb = mEdge(e, L.d, p.c + p.w * p.b);
        var sa = [ma[0] + p.ja * 60, ma[1] - p.h * (.38 + p.ja)], sb = [mb[0] + p.jb * 60, mb[1] - p.h * (.38 + p.jb)];
        var litA = fa[0] < fb[0];
        var cA = litA ? L.c[0] : L.c[1], cB = litA ? L.c[1] : L.c[0], rA = litA ? L.r[0] : L.r[1], rB = litA ? L.r[1] : L.r[0], gA = ctx.createLinearGradient(0, ap[1], 0, bc[1] + 10), gB = ctx.createLinearGradient(0, ap[1], 0, bc[1] + 10);
        gA.addColorStop(0, rA); gA.addColorStop(.55, cA); gA.addColorStop(1, cA); gB.addColorStop(0, rB); gB.addColorStop(.55, cB); gB.addColorStop(1, cB);
        poly(ctx, [fa, sa, ap, bc, [bc[0], bc[1] + ext], [fa[0], fa[1] + ext]], gA);
        poly(ctx, [bc, ap, sb, fb, [fb[0], fb[1] + ext], [bc[0], bc[1] + ext]], gB);
        ln(ctx, ap, bc, 'rgba(10,30,15,.28)', 2.4); ln(ctx, ap, sa, 'rgba(255,255,255,.22)', 1.6); ln(ctx, ap, sb, 'rgba(10,30,15,.22)', 1.6);
        ln(ctx, lerp(ap, sa, .5), lerp(bc, fa, .55), 'rgba(10,30,15,.14)', 1.6); ln(ctx, lerp(ap, sb, .5), lerp(bc, fb, .55), 'rgba(10,30,15,.18)', 1.6);
        if (L.snow && p.h > L.H * L.snow) {
          var lp = lerp(ap, sa, .5), rp = lerp(ap, sb, .5);
          poly(ctx, [ap, lp, [lerp(lp, rp, .3)[0], lerp(lp, rp, .3)[1] + 20], [ap[0], ap[1] + (lp[1] - ap[1]) * 1.3], [lerp(lp, rp, .7)[0], lerp(lp, rp, .7)[1] + 16], rp], '#f1f6fa');
        }
      });
      if (L.tr) m.peaks.forEach(function (p) {
        var bc = mEdge(e, L.d, p.c);
        if (bc[0] < xl - 260 || bc[0] > xr + 260) return;
        p.trees.forEach(function (t) { var q = mEdge(e, L.d, t.s); mTree(q[0], q[1] - t.yo, t.th, t.sh); });
      });
    });
  }
  /* ---------- الرسم الديناميكي ---------- */
  function sq(a, b) { return [px(a, a, 0), px(b, a, 0), px(b, b, 0), px(a, b, 0)]; }
  function drawWater() {
    var i, q, a, bank = sq(BK0, BK1), riv = sq(RV0, RV1);
    poly(ctx, bank, lg(ctx, bank[0][1], bank[2][1], '#78a843', '#4d7f2f'));
    poly(ctx, riv, null, '#d6c994', 12);
    poly(ctx, riv, lg(ctx, riv[0][1], riv[2][1], '#63bccb', '#2a7ba0'));
    poly(ctx, sq(LD0 - 2.5, LD1 + 2.5), 'rgba(140,222,222,.22)'); poly(ctx, sq(LD0 - 1.4, LD1 + 1.4), 'rgba(170,236,226,.28)'); poly(ctx, sq(LD0 - .6, LD1 + .6), 'rgba(200,246,235,.30)');
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.3;
    for (i = 0; i < ripples.length; i++) {
      q = ripples[i]; a = Math.sin(time * 1.2 + q.p); if (a < .1) continue;
      ctx.globalAlpha = a * .38; ctx.beginPath(); ctx.moveTo(q.x - q.l / 2 + Math.sin(time * .7 + q.p) * 3, q.y); ctx.lineTo(q.x + q.l / 2 + Math.sin(time * .7 + q.p) * 3, q.y); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  function fence(o) {
    var q = px(o.x + .5, o.z + .5, ELEV), T = G.data.tiles;
    ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(q[0] + 3, q[1] + 1, 6, 2.5, 0, 0, 7); ctx.fill();
    [[1, 0], [0, 1]].forEach(function (d) {
      var nb = T[Grid.key(o.x + d[0], o.z + d[1])]; if (!nb || nb.t !== 'fence') return;
      var e = px(o.x + .5 + d[0], o.z + .5 + d[1], ELEV);
      [8, 17].forEach(function (h) { ln(ctx, [q[0], q[1] - h], [e[0], e[1] - h], '#9c6f3b', 3.2); ln(ctx, [q[0], q[1] - h - 1], [e[0], e[1] - h - 1], '#d2a768', 1); });
    });
    ctx.fillStyle = '#8c6234'; ctx.fillRect(q[0] - 2.6, q[1] - 25, 5.2, 25); ctx.fillStyle = '#c49256'; ctx.fillRect(q[0] - 2.6, q[1] - 25, 1.6, 25);
    poly(ctx, [[q[0] - 3.4, q[1] - 25], [q[0], q[1] - 29], [q[0] + 3.4, q[1] - 25]], '#b07a40');
  }
  function sign(o) {
    var q = px(o.x, o.z, ELEV), s = Math.max(1, .8 / zoom);
    ctx.save(); ctx.translate(q[0], q[1]); ctx.scale(s, s);
    ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(6, 1, 14, 4, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#7a5530'; ctx.fillRect(-2, -34, 4, 34);
    ctx.fillStyle = '#f3e6c0'; ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-32, -50); ctx.arcTo(32, -50, 32, -26, 6); ctx.arcTo(32, -26, -32, -26, 6); ctx.arcTo(-32, -26, -32, -50, 6); ctx.arcTo(-32, -50, 32, -50, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3b2a14'; ctx.font = 'bold 15px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(o.buy ? '🪙 ' + o.price : '🔒', 0, -37); ctx.restore();
  }
  function drawObj(o, now) {
    var q, t, sp, st, k;
    if (o.k === 'tile') {
      t = o.t; if (t.t === 'fence') return fence(o);
      var wet = t.t === 'crop' && G.isWet(t, now), vi = Math.abs(o.x * 7 + o.z * 3) % 3;
      q = px(o.x, o.z, ELEV); ctx.drawImage(spr[(wet ? 'w' : 's') + vi], q[0] - OX, q[1] - OY, SW, SH);
      if (t.t === 'crop') {
        var p = G.progress(t); st = G.isRipe(t) ? 4 : p < .2 ? 0 : p < .45 ? 1 : p < .75 ? 2 : 3;
        sp = spr['c' + t.c + st + (Math.abs(o.x + o.z) % 2)]; k = Math.sin(time * 1.6 + o.x * .7 + o.z * .5) * .035 * st / 4;
        ctx.save(); ctx.translate(q[0], q[1] + HH); ctx.transform(1, 0, k, 1, 0, 0); ctx.drawImage(sp, -45, -72, 90, 96); ctx.restore();
      }
    } else if (o.k === 'tree') {
      q = px(o.x + .5, o.z + .5, ELEV); k = Math.sin(time * 1.1 + o.x * .9 + o.z) * .018;
      ctx.save(); ctx.translate(q[0], q[1]); ctx.transform(1, 0, k, 1, 0, 0); var sc = o.sc || 1; ctx.drawImage(spr['t' + o.v], -55 * sc, -122 * sc, 110 * sc, 140 * sc); ctx.restore();
    } else if (o.k === 'park') { drawParkItem(o.it);
    } else if (o.k === 'bld') { drawBld(o);
    } else if (o.k === 'mill') { drawMill(o);
    } else if (o.k === 'station') { drawStation();
    } else if (o.k === 'mall') { q = px(o.x, o.z, 0); ctx.drawImage(spr.mall, q[0] - 250, q[1] - 200, 520, 470);
    } else if (o.k === 'pen') { drawRanch();
    } else if (o.k === 'pen2') { drawRanch2();
    } else if (o.k === 'pen3') { drawRanch3();
    } else if (o.k === 'house') { q = px(o.x, o.z, ELEV); ctx.drawImage(spr.house, q[0] - 150, q[1] - 232, 300, 370); }
    else sign(o);
  }
  function burst(x, z) {
    if (parts.length > 400) return;
    var tool = G.data.tool, col = { water: ['#7fc8ff', '#c6eaff'], harvest: ['#ffd84a', '#fff1a0'], hoe: ['#8a5a36', '#a8754c'], plant: ['#7ccf4a', '#b6e88a'] }[tool] || ['#d6b27a', '#a98856'], q = px(x + .5, z + .5, ELEV + 4), i, h = tool === 'harvest';
    for (i = 0; i < 14; i++) parts.push({ x: q[0], y: q[1], vx: (Math.random() - .5) * 70, vy: -30 - Math.random() * 70, life: .7 + Math.random() * .5, max: 1.2, g: h ? 110 : 230, r: (h ? 2.4 : 1.6) + Math.random() * 1.4, c: col[i % 2] });
  }

  /* ---------- الملاهي (رسم الألعاب والزوار) ---------- */
  var PK = FW.Park, PL = PK.LOT;
  var PKPATHS = [[5.5, 33.2, 5.5, 50.6, 1.7], [-12.3, 42.4, 21, 42.4, 1.5], [-6.3, 42.4, -6.3, 50.6, 1.3]];   // الممرات: x0,z0,x1,z1,العرض
  var PKROUTES = [[[5.5, 34], [5.5, 50.6]], [[-12, 42.4], [21, 42.4]], [[5.5, 34], [5.5, 42.4], [-11, 42.4]], [[5.5, 34], [5.5, 42.4], [20, 42.4]], [[-6.3, 42.4], [-6.3, 50.6]]];
  PKPATHS.forEach(function (p) { p[0] += PK.OFF.x; p[2] += PK.OFF.x; p[1] += PK.OFF.z; p[3] += PK.OFF.z; });
  PKROUTES.forEach(function (R) { R.forEach(function (q) { q[0] += PK.OFF.x; q[1] += PK.OFF.z; }); });
  PKROUTES.forEach(function (R) { var j, L = 0; R.cum = [0]; for (j = 1; j < R.length; j++) { L += Math.abs(R[j][0] - R[j - 1][0]) + Math.abs(R[j][1] - R[j - 1][1]); R.cum.push(L); } R.len = L; });
  function pkCube(x0, z0, w, d, h0, h1, base) {
    poly(ctx, [px(x0, z0 + d, h1), px(x0 + w, z0 + d, h1), px(x0 + w, z0 + d, h0), px(x0, z0 + d, h0)], shade(base, .92), 'rgba(0,0,0,.3)', 1);
    poly(ctx, [px(x0 + w, z0 + d, h1), px(x0 + w, z0, h1), px(x0 + w, z0, h0), px(x0 + w, z0 + d, h0)], shade(base, .72), 'rgba(0,0,0,.3)', 1);
    poly(ctx, [px(x0, z0, h1), px(x0 + w, z0, h1), px(x0 + w, z0 + d, h1), px(x0, z0 + d, h1)], shade(base, 1.12), 'rgba(0,0,0,.3)', 1);
  }
  function pkLine(x0, z0, h0, x1, z1, h1, col, lw) { ln(ctx, px(x0, z0, h0), px(x1, z1, h1), col, lw); }
  function pkCircle(x, z, h, rx, rz, fill, stroke, lw) {
    var pts = [], k, a; for (k = 0; k < 24; k++) { a = k / 24 * 6.2832; pts.push(px(x + Math.cos(a) * rx, z + Math.sin(a) * rz, h)); }
    poly(ctx, pts, fill, stroke, lw);
  }
  function pkEmoji(e, x, z, h, size) { var q = px(x, z, h); ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = size + 'px sans-serif'; ctx.fillStyle = '#000'; ctx.fillText(e, q[0], q[1]); ctx.restore(); }
  function pkText(txt, x, z, h, size, col) {
    var q = px(x, z, h); ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    ctx.font = 'bold ' + size + 'px sans-serif'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(40,30,20,.8)'; ctx.fillStyle = col || '#fff';
    ctx.strokeText(txt, q[0], q[1]); ctx.fillText(txt, q[0], q[1]); ctx.restore();
  }
  function pkSign(txt, x, z, h, w, col) {   // لافتة مائلة على الواجهة الأمامية (مثل لافتات المصانع)
    var a = px(x, z, h); ctx.save(); ctx.translate(a[0], a[1]); ctx.transform(1, .5, 0, 1, 0, 0); ctx.fillStyle = col || '#ffe9a0';
    ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, w * HW / 2, 0); ctx.restore();
  }
  function pkShadow(x, z, rx, rz) { pkCircle(x, z, 0, rx, rz, 'rgba(0,0,0,.18)'); }

  function drawParkGround() {
    var P = G.data && G.data.park; if (!P) return;
    var built = !!PK.lv('gate'), q;
    poly(ctx, [px(PL.x0, PL.z0, 0), px(PL.x1, PL.z0, 0), px(PL.x1, PL.z1, 0), px(PL.x0, PL.z1, 0)], built ? '#e6dfc8' : 'rgba(255,255,255,.16)', built ? '#9c9480' : 'rgba(255,255,255,.7)', built ? 2 : 1.6);
    if (!built) {
      q = px((PL.x0 + PL.x1) / 2, 44 + PK.OFF.z, 0); var g = PK.BY.gate;
      ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      ctx.font = '64px sans-serif'; ctx.fillStyle = '#000'; ctx.fillText('🎡', q[0], q[1] - 30);
      ctx.font = 'bold 22px sans-serif'; ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(40,40,30,.8)'; ctx.fillStyle = '#fff';
      ctx.strokeText('أرض الملاهي', q[0], q[1] + 20); ctx.fillText('أرض الملاهي', q[0], q[1] + 20);
      ctx.font = 'bold 14px sans-serif'; ctx.lineWidth = 4; var t = 'مستوى ' + g.lvl + ' • بوابة ' + FW.fmt(g.cost) + ' 🪙';
      ctx.strokeText(t, q[0], q[1] + 46); ctx.fillText(t, q[0], q[1] + 46); ctx.restore();
      return;
    }
    PKPATHS.forEach(function (p) {
      var w = p[4] / 2;
      if (p[0] === p[2]) poly(ctx, [px(p[0] - w, p[1], 0), px(p[0] + w, p[1], 0), px(p[2] + w, p[3], 0), px(p[2] - w, p[3], 0)], '#cdbf98');
      else poly(ctx, [px(p[0], p[1] - w, 0), px(p[2], p[3] - w, 0), px(p[2], p[3] + w, 0), px(p[0], p[1] + w, 0)], '#cdbf98');
    });
    var c = [[PL.x0, PL.z0], [PL.x1, PL.z0], [PL.x1, PL.z1], [PL.x0, PL.z1]], e, a, b, n, k, x, z, gap;
    for (e = 0; e < 4; e++) {          // السياج الملوّن حول الملاهي (فتحة للبوابة بالشمال)
      a = c[e]; b = c[(e + 1) % 4]; n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.5);
      for (k = 0; k < n; k++) {
        x = a[0] + (b[0] - a[0]) * k / n; z = a[1] + (b[1] - a[1]) * k / n; gap = e === 0 && x > 2.6 + PK.OFF.x && x < 8.4 + PK.OFF.x;
        if (!gap) { pkLine(x, z, 0, x, z, 17, k % 2 ? '#fff' : '#e5483d', 3);
          pkLine(x, z, 11, x + (b[0] - a[0]) / n, z + (b[1] - a[1]) / n, 11, '#f4efe2', 2); pkLine(x, z, 16, x + (b[0] - a[0]) / n, z + (b[1] - a[1]) / n, 16, '#f4efe2', 2); }
      }
    }
    PK.ITEMS.forEach(function (it) {   // مكان فارغ للمنشآت التي لم تُبنَ بعد
      if (it.id === 'gate' || PK.lv(it.id)) return;
      var hx = it.id === 'coaster' ? 7 : it.r, hz = it.id === 'coaster' ? 2.8 : it.r;
      ctx.save(); ctx.setLineDash([6, 5]);
      poly(ctx, [px(it.x - hx, it.z - hz, 0), px(it.x + hx, it.z - hz, 0), px(it.x + hx, it.z + hz, 0), px(it.x - hx, it.z + hz, 0)], 'rgba(255,255,255,.28)', 'rgba(120,100,70,.8)', 1.6);
      ctx.restore(); ctx.globalAlpha = .6; pkEmoji(it.icon, it.x, it.z, 6, it.r > 2 ? 30 : 22); ctx.globalAlpha = 1;
      pkText(it.name, it.x, it.z + hz * .6, 0, 9.5, '#fff');
    });
  }

  function drawPkGate(it) {
    var x = it.x, z = it.z, w = 2.6, k, bl = (Math.floor(time * 2) % 2);
    pkShadow(x, z + .5, 3.4, 1);
    pkCube(x + w + .9, z - .3, 1.7, 1.5, 0, 34, '#e9c46a');
    poly(ctx, [px(x + w + .6, z - .5, 34), px(x + w + 2.9, z - .5, 34), px(x + w + 2.9, z + 1.5, 34), px(x + w + .6, z + 1.5, 34)], '#d94a3d', 'rgba(0,0,0,.3)', 1);
    pkCube(x - w - .4, z - .4, .8, .8, 0, 88, '#f26b5b'); pkCube(x + w - .4, z - .4, .8, .8, 0, 88, '#f26b5b');
    poly(ctx, [px(x - w, z + .45, 86), px(x + w, z + .45, 86), px(x + w, z + .45, 58), px(x - w, z + .45, 58)], '#27346b', '#ffd45e', 2);
    pkSign('🎡 ملاهي عالم المزارع 🎢', x - w, z + .45, 76, 2 * w, '#ffe9a0');
    for (k = 0; k <= 12; k++) { var u = x - w + k * 2 * w / 12, q = px(u, z + .5, 87); ctx.fillStyle = (k + bl) % 2 ? '#fff2a8' : '#ff7a6b'; ctx.beginPath(); ctx.arc(q[0], q[1], 2.4, 0, 7); ctx.fill(); }
    [x - w, x + w].forEach(function (fx, i) { var f = px(fx, z, 88), sw = Math.sin(time * 3 + i) * 2; poly(ctx, [[f[0], f[1] - 20], [f[0] + 16 + sw, f[1] - 14], [f[0], f[1] - 8]], i ? '#4fc3f7' : '#ffd54f'); ln(ctx, [f[0], f[1]], [f[0], f[1] - 21], '#5a3416', 2); });
  }

  function drawPkSwing(it) {
    var x = it.x, z = it.z, H = 58, t = time;
    pkShadow(x, z, 2.6, 1.3);
    [-1, 1].forEach(function (s) { pkLine(x + s * 2.1, z - .9, 0, x + s * 2.1, z, H, '#c0392b', 4); });
    pkLine(x - 2.1, z, H, x + 2.1, z, H, '#8e2a20', 5);
    [-.8, .8].forEach(function (u, i) {
      var th = Math.sin(t * 1.9 + i * 1.6) * .75, sx = x + u, sz = z + Math.sin(th) * 1.5, sh = H - Math.cos(th) * 40;
      pkLine(sx - .25, sz, sh, x + u - .25, z, H, '#6b5a44', 1.5); pkLine(sx + .25, sz, sh, x + u + .25, z, H, '#6b5a44', 1.5);
      pkCube(sx - .32, sz - .22, .64, .44, sh - 3, sh, '#f7c948'); pkEmoji(i ? '👧' : '🧒', sx, sz, sh + 11, 15);
    });
    [-1, 1].forEach(function (s) { pkLine(x + s * 2.1, z + .9, 0, x + s * 2.1, z, H, '#c0392b', 4); });
  }

  function drawPkCarousel(it) {
    var x = it.x, z = it.z, t = time, k, a, hs = [], h;
    pkShadow(x, z, 2.9, 2.9);
    for (h = 0; h <= 7; h += 1.4) pkCircle(x, z, h, 2.6, 2.6, h < 7 ? '#8a6a3a' : '#ead7a6', h >= 7 ? '#a8864a' : null, 1.5);
    pkCircle(x, z, 7.2, 1.0, 1.0, '#cf5b4a');
    for (k = 0; k < 6; k++) { a = t * .9 + k * 1.0472; hs.push({ x: x + Math.cos(a) * 1.7, z: z + Math.sin(a) * 1.7, h: 16 + Math.sin(t * 2.4 + k * 1.3) * 5, d: Math.cos(a) + Math.sin(a), k: k }); }
    function horse(o) { pkLine(o.x, o.z, 7, o.x, o.z, 72, '#f2d88a', 2.2); pkEmoji(o.k % 2 ? '🐴' : '🦄', o.x, o.z, o.h + 8, 19); }
    hs.filter(function (o) { return o.d < 0; }).forEach(horse);
    pkLine(x, z, 7, x, z, 76, '#d9b44a', 5);
    var apex = px(x, z, 108), n = 12, p0, p1;
    for (k = 0; k < n; k++) {
      p0 = px(x + Math.cos(k / n * 6.2832) * 2.9, z + Math.sin(k / n * 6.2832) * 2.9, 74); p1 = px(x + Math.cos((k + 1) / n * 6.2832) * 2.9, z + Math.sin((k + 1) / n * 6.2832) * 2.9, 74);
      poly(ctx, [apex, p0, p1], k % 2 ? '#fff1d0' : '#e8473c', 'rgba(0,0,0,.18)', 1);
      ctx.fillStyle = (k + Math.floor(t * 3)) % 2 ? '#fff6b0' : '#ff8a7a'; ctx.beginPath(); ctx.arc(p0[0], p0[1] + 2, 2, 0, 7); ctx.fill();
    }
    ctx.fillStyle = '#ffd54f'; ctx.beginPath(); ctx.arc(apex[0], apex[1] - 2, 4, 0, 7); ctx.fill();
    hs.filter(function (o) { return o.d >= 0; }).forEach(horse);
  }

  function drawPkBumper(it) {
    var x = it.x, z = it.z, t = time, k, cars = [], cols = ['#e53935', '#1e88e5', '#43a047', '#fdd835', '#8e24aa'];
    pkShadow(x, z, 3.4, 2.8);
    poly(ctx, [px(x - 3, z - 2.4, 3), px(x + 3, z - 2.4, 3), px(x + 3, z + 2.4, 3), px(x - 3, z + 2.4, 3)], '#2b3a67', '#e9c03a', 3);
    for (k = 0; k < 5; k++) cars.push({ x: x + Math.sin(t * .8 + k * 1.9) * 2.1, z: z + Math.cos(t * .65 + k * 2.3) * 1.6, c: cols[k] });
    cars.sort(function (a, b) { return a.x + a.z - b.x - b.z; });
    cars.forEach(function (c) { pkCube(c.x - .45, c.z - .32, .9, .64, 3, 8, c.c); pkEmoji('😃', c.x, c.z, 15, 10); });
    [[-3, -2.4], [3, -2.4], [3, 2.4], [-3, 2.4]].forEach(function (p) { pkLine(x + p[0], z + p[1], 3, x + p[0], z + p[1], 54, '#9aa5b8', 2.5); });
    poly(ctx, [px(x - 3.1, z - 2.5, 54), px(x + 3.1, z - 2.5, 54), px(x + 3.1, z + 2.5, 54), px(x - 3.1, z + 2.5, 54)], 'rgba(80,100,170,.38)', '#e9c03a', 2);
    if (Math.sin(t * 9) > .2) pkEmoji('⚡', x + Math.sin(t * 1.7) * 2.2, z + Math.cos(t * 1.3) * 1.6, 50, 14);
    pkSign('سيارات التصادم', x - 3, z + 2.5, 50, 6, '#fff3b0');
  }

  function drawPkPirate(it) {
    var x = it.x, z = it.z, t = time, H = 86, L = 64, th = Math.sin(t * 1.1) * .95, cu = Math.sin(th) * L / 32, ch = H - Math.cos(th) * L, ax = [Math.cos(th), Math.sin(th)], up = [-Math.sin(th), Math.cos(th)], i;
    pkShadow(x, z, 3.6, 2);
    function P(u, hh, zz) { return px(x + cu + u * ax[0], zz, ch + u * ax[1] * 32 + hh); }   // نقطة على السفينة: u طول، hh ارتفاع بالبكسل
    function Q(u, hh, zz) { return px(x + cu + u * ax[0] + hh / 32 * up[0], zz, ch + u * ax[1] * 32 + hh * up[1]); }
    [-1.3, 1.3].forEach(function (zz) { pkLine(x - 2.2, z + zz, 0, x, z + zz, H, '#3f6fb5', 4); pkLine(x + 2.2, z + zz, 0, x, z + zz, H, '#3f6fb5', 4); });
    pkLine(x, z - 1.3, H, x, z + 1.3, H, '#27346b', 5);
    var A1, A2, K1, K2, B1, B2;
    function pts(zz) { return [Q(-1.7, 14, zz), Q(1.7, 14, zz), Q(1.0, -12, zz), Q(-1.0, -12, zz)]; }
    var back = pts(z - .8), front = pts(z + .8);
    ln(ctx, px(x, z - .7, H), back[0], '#6b5a44', 1.5); ln(ctx, px(x, z - .7, H), back[1], '#6b5a44', 1.5);
    poly(ctx, back, '#6e3b1a', 'rgba(0,0,0,.4)', 1);
    poly(ctx, [back[0], back[1], front[1], front[0]], '#d9a35a', 'rgba(0,0,0,.3)', 1);
    var m = Q(0, 40, z), tip = Q(0, 66, z);
    ln(ctx, Q(0, 14, z), tip, '#4a2e10', 3);
    poly(ctx, [Q(.1, 62, z), Q(1.3, 34, z + .05), Q(.1, 24, z)], '#f6efe0', '#c9b98f', 1);
    for (i = -1; i <= 1; i++) { var hd = Q(i * .9, 22, z + .2 * i); ctx.fillStyle = ['#ffd54f', '#ef5350', '#4fc3f7'][i + 1]; ctx.beginPath(); ctx.arc(hd[0], hd[1], 4, 0, 7); ctx.fill(); }
    poly(ctx, front, '#8b4a22', 'rgba(0,0,0,.45)', 1);
    ln(ctx, px(x, z + .7, H), front[0], '#6b5a44', 1.5); ln(ctx, px(x, z + .7, H), front[1], '#6b5a44', 1.5);
    ln(ctx, Q(-1.4, 4, z + .8), Q(1.4, 4, z + .8), '#e6c27a', 2.5);
    pkEmoji('☠️', x + cu + 0, z + .8, ch + 2, 12);
  }

  function drawPkFerris(it) {
    var x = it.x, z = it.z, hc = 108, R = 88, Ru = 2.45, n = 10, rot = time * .33, i, a, cols = ['#ef5350', '#42a5f5', '#ffca28', '#66bb6a', '#ab47bc'];
    function W(ang, zz, f) { return px(x + Math.cos(ang) * Ru * f, zz, hc + Math.sin(ang) * R * f); }
    pkShadow(x, z, 3, 1.5);
    [-.9, .9].forEach(function (s) { if (s < 0) { pkLine(x - 2.9, z + s, 0, x, z + s, hc, "#5f6b7a", 4); pkLine(x + 2.9, z + s, 0, x, z + s, hc, '#5f6b7a', 4); } });
    function ring(zz, col, lw) { var pts = [], k; for (k = 0; k <= 40; k++) pts.push(W(k / 40 * 6.2832, zz, 1)); ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); pts.forEach(function (q, j) { j ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }); ctx.stroke(); }
    ring(z - .5, '#9aa5b8', 3); ring(z - .5, '#e9edf2', 1.3);
    for (i = 0; i < n; i++) { a = rot + i * 6.2832 / n; ln(ctx, px(x, z, hc), W(a, z, 1), '#c9d1db', 1.6); }
    for (i = 0; i < n; i++) {
      a = rot + i * 6.2832 / n; var rp = W(a, z, 1), cx = x + Math.cos(a) * Ru, ch = hc + Math.sin(a) * R;
      ln(ctx, rp, px(cx, z, ch - 12), '#6b5a44', 1.2);
      pkCube(cx - .36, z - .32, .72, .64, ch - 24, ch - 12, cols[i % 5]); pkEmoji(i % 2 ? '😄' : '🥳', cx, z, ch - 14, 9);
    }
    ring(z + .5, '#9aa5b8', 3); ring(z + .5, '#fff', 1.3);
    for (i = 0; i < 20; i++) { a = i * 6.2832 / 20 + rot * .5; var lp = W(a, z + .5, 1); ctx.fillStyle = (i + Math.floor(time * 3)) % 2 ? '#fff2a8' : '#ff7a6b'; ctx.beginPath(); ctx.arc(lp[0], lp[1], 2, 0, 7); ctx.fill(); }
    var hub = px(x, z, hc); ctx.fillStyle = '#e53935'; ctx.beginPath(); ctx.arc(hub[0], hub[1], 7, 0, 7); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
    [.9].forEach(function (s) { pkLine(x - 2.9, z + s, 0, x, z + s, hc, '#5f6b7a', 4.5); pkLine(x + 2.9, z + s, 0, x, z + s, hc, '#5f6b7a', 4.5); });
  }

  function drawPkHaunted(it) {
    var x = it.x, z = it.z, t = time, flash = (t % 7) < .14, f = 1.8, k;
    pkShadow(x, z, 3, 2.4);
    pkCube(x - 2.2, z - f, 4.4, 3.6, 0, 46, '#4a3a63');
    poly(ctx, [px(x - 2.5, z - 2.1, 46), px(x + 2.5, z - 2.1, 46), px(x + 2.5, z, 76), px(x - 2.5, z, 76)], '#1f1730', 'rgba(0,0,0,.4)', 1);
    poly(ctx, [px(x + 2.2, z + f, 46), px(x + 2.2, z - f, 46), px(x + 2.2, z, 76)], '#3b2d52', 'rgba(0,0,0,.4)', 1);
    poly(ctx, [px(x - 2.5, z + 2.1, 46), px(x + 2.5, z + 2.1, 46), px(x + 2.5, z, 76), px(x - 2.5, z, 76)], '#2a1f3b', 'rgba(0,0,0,.4)', 1);
    [-1.4, .9].forEach(function (u, i) {
      var on = Math.sin(t * 3 + i * 2) > -.5 || flash;
      poly(ctx, [px(x + u, z + f, 36), px(x + u + .8, z + f, 36), px(x + u + .8, z + f, 18), px(x + u, z + f, 18)], flash ? '#fff' : on ? '#b6ff6a' : '#33402a', '#111', 1.2);
    });
    poly(ctx, [px(x - .3, z + f, 24), px(x + .3 + .2, z + f, 24), px(x + .5, z + f, 0), px(x - .5, z + f, 0)], '#120c1c', '#6b5a85', 1.2);
    pkSign('بيت الرعب', x - 1.9, z + f, 44, 3.8, '#ff8a3d');
    pkCube(x + 1.4, z - 1.4, 1.2, 1.2, 46, 84, '#3b2d52');
    var tp = px(x + 2, z - .8, 108); poly(ctx, [px(x + 1.3, z - 1.5, 84), px(x + 2.7, z - 1.5, 84), px(x + 2.7, z - .1, 84), px(x + 1.3, z - .1, 84)], '#1f1730'); poly(ctx, [px(x + 1.3, z - .1, 84), px(x + 2.7, z - .1, 84), tp], '#2a1f3b', 'rgba(0,0,0,.4)', 1);
    pkEmoji('👻', x - 1 + Math.sin(t * 1.3) * 1.2, z + 2.3, 70 + Math.sin(t * 2.1) * 6, 22);
    for (k = 0; k < 2; k++) pkEmoji('🦇', x + Math.cos(t * 1.1 + k * 3) * 2.8, z + Math.sin(t * 1.1 + k * 3) * 2, 96 + Math.sin(t * 5 + k) * 5, 13);
    pkEmoji('🎃', x - 2.6, z + 2.3, 6, 16);
  }

  function drawPkDrop(it) {
    var x = it.x, z = it.z, T = 9, p = (time + it.x * .37) % T, hc, k, e;
    if (p < 2) hc = 16; else if (p < 5) { e = (p - 2) / 3; hc = 16 + (1 - Math.pow(1 - e, 2)) * 120; } else if (p < 6.2) hc = 136; else if (p < 7) { e = (p - 6.2) / .8; hc = 136 - e * e * 120; } else hc = 16;
    pkShadow(x, z, 2, 2);
    pkCube(x - 1.3, z - 1.3, 2.6, 2.6, 0, 6, '#6b727d');
    for (k = 0; k < 10; k++) pkCube(x - .45, z - .45, .9, .9, 6 + k * 15, 6 + (k + 1) * 15, k % 2 ? '#fafafa' : '#e53935');
    pkCube(x - .6, z - .6, 1.2, 1.2, 156, 164, '#27346b'); pkLine(x, z, 164, x, z, 184, '#5a3416', 2);
    poly(ctx, [px(x, z, 184), px(x + .9, z, 178), px(x, z, 172)], '#ffd54f');
    pkCube(x - 1.2, z - 1.2, 2.4, 2.4, hc - 8, hc, '#f4c542');
    [[-1.2, -1.2], [1.2, -1.2], [1.2, 1.2], [-1.2, 1.2]].forEach(function (c, i) { if (c[0] + c[1] >= 0) pkEmoji(p > 6.2 && p < 7 ? '😱' : '😆', x + c[0], z + c[1], hc + 9, 11); });
    pkText('السقوط الحر', x, z + 1.5, 0, 9, '#fff');
  }

  var COASTER_PTS = null;
  function coasterPt(cx, cz, u) {
    var a = u * 6.2832; return { x: cx + 6.6 * Math.cos(a), z: cz + 2.2 * Math.sin(a), h: 22 + 32 * (.5 + .5 * Math.sin(3 * a + .6)) + 22 * Math.max(0, Math.sin(a)) };
  }
  function drawPkCoaster(it) {
    var cx = it.x, cz = it.z, N = 96, i, p, q, pts = [], tu = (time * .055) % 1, k;
    pkShadow(cx, cz, 7.4, 2.9);
    for (i = 0; i <= N; i++) pts.push(coasterPt(cx, cz, i / N));
    for (i = 0; i < N; i += 3) { p = pts[i]; pkLine(p.x, p.z, 0, p.x, p.z, p.h - 2, '#8a6a3a', 2); }
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    [-.3, .3].forEach(function (o) { ctx.strokeStyle = '#d63a30'; ctx.lineWidth = 2.6; ctx.beginPath(); pts.forEach(function (c, j) { var s = px(c.x, c.z + o, c.h); j ? ctx.lineTo(s[0], s[1]) : ctx.moveTo(s[0], s[1]); }); ctx.stroke(); });
    for (i = 0; i < N; i += 2) { p = pts[i]; ln(ctx, px(p.x, p.z - .3, p.h), px(p.x, p.z + .3, p.h), '#7a1f18', 1.4); }
    for (k = 0; k < 4; k++) {
      p = coasterPt(cx, cz, (tu - k * .016 + 1) % 1); q = coasterPt(cx, cz, (tu - k * .016 + 1.004) % 1);
      pkCube(p.x - .34, p.z - .3, .68, .6, p.h + 1, p.h + 9, ['#ffd54f', '#42a5f5', '#ffd54f', '#42a5f5'][k]); pkEmoji('🙌', p.x, p.z, p.h + 15, 10);
    }
    pkCube(cx + 6.6 - .9, cz - 1.2, 1.8, 2.4, 0, 12, '#e9c46a');
    pkText('الأفعوانية', cx, cz + 3.3, 0, 11, '#ffd54f');
  }

  var BOOTH = { ring: ['#e53935', '#fff'], balloons: ['#1e88e5', '#fff'], fishing: ['#00acc1', '#fff'], lucky: ['#8e24aa', '#ffd54f'], popcorn: ['#fb8c00', '#fff'], cotton: ['#ec407a', '#fff'], icecream: ['#26a69a', '#fff'] };
  function drawPkBooth(it) {
    var x = it.x, z = it.z, w = 2.2, d = 1.7, C = BOOTH[it.id] || ['#e53935', '#fff'], k, t = time;
    pkShadow(x, z, 1.7, 1.3);
    pkCube(x - w / 2, z - d / 2, w, d, 0, 17, '#c9a46b');
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (c) { pkLine(x + c[0] * w / 2, z + c[1] * d / 2, 17, x + c[0] * w / 2, z + c[1] * d / 2, 42, '#8a6a3a', 2); });
    for (k = 0; k < 6; k++) {
      var u0 = x - w / 2 - .1 + k * (w + .2) / 6, u1 = u0 + (w + .2) / 6;
      poly(ctx, [px(u0, z - d / 2 - .1, 50), px(u1, z - d / 2 - .1, 50), px(u1, z + d / 2 + .45, 38), px(u0, z + d / 2 + .45, 38)], k % 2 ? C[1] : C[0], 'rgba(0,0,0,.25)', 1);
    }
    if (it.id === 'lucky') {
      var cxq = px(x, z + .2, 76), r = 19, i;
      ctx.save(); ctx.translate(cxq[0], cxq[1]);
      for (i = 0; i < 8; i++) { ctx.fillStyle = ['#e53935', '#ffd54f', '#42a5f5', '#66bb6a'][i % 4]; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r, t * 1.6 + i * .785, t * 1.6 + (i + 1) * .785); ctx.fill(); }
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(0, -r - 2); ctx.lineTo(-4, -r - 9); ctx.lineTo(4, -r - 9); ctx.fill(); ctx.restore();
    } else if (it.id === 'balloons') {
      pkEmoji('🎈', x - .9, z, 66 + Math.sin(t * 1.7) * 4, 20); pkEmoji('🎈', x + .9, z, 70 + Math.sin(t * 1.4 + 2) * 4, 20); pkEmoji('🎯', x, z, 62, 18);
    } else if (it.id === 'fishing') {
      poly(ctx, [px(x - 1.3, z + 1.1, 1), px(x + 1.3, z + 1.1, 1), px(x + 1.3, z + 2.6, 1), px(x - 1.3, z + 2.6, 1)], '#4aa3df', '#fff', 2);
      pkEmoji('🐟', x + Math.sin(t * 1.2) * .8, z + 1.9, 4, 12); pkEmoji('🎣', x, z, 62, 22);
    } else pkEmoji(it.icon, x, z, 62 + Math.sin(t * 2 + x) * 2, it.id === 'icecream' ? 30 : 24);
    pkText(it.name, x, z + d / 2 + 1.3, 0, 9, '#fff');
  }

  function drawParkItem(it) {
    switch (it.id) {
      case 'gate': return drawPkGate(it);
      case 'swing': return drawPkSwing(it);
      case 'carousel': return drawPkCarousel(it);
      case 'bumper': return drawPkBumper(it);
      case 'pirate': return drawPkPirate(it);
      case 'ferris': return drawPkFerris(it);
      case 'haunted': return drawPkHaunted(it);
      case 'drop': return drawPkDrop(it);
      case 'coaster': return drawPkCoaster(it);
      default: return drawPkBooth(it);
    }
  }
  function pkRoutePos(R, s) {   // ذهاب وإياب على المسار (مسارات الملاهي)
    var L = R.len, m = ((s % (2 * L)) + 2 * L) % (2 * L), dir = m < L ? 1 : -1, u = m < L ? m : 2 * L - m, j = 1, a, b, f;
    while (j < R.length - 1 && R.cum[j] < u) j++;
    a = R[j - 1]; b = R[j]; f = (u - R.cum[j - 1]) / ((R.cum[j] - R.cum[j - 1]) || 1);
    return { x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f, dx: (b[0] - a[0]) * dir, dz: (b[1] - a[1]) * dir };
  }
  function parkVisitors() {   // الزوار يتمشون بالممرات (عددهم يزيد مع الإقبال)
    var out = [], P = G.data && G.data.park; if (!P || !PK.lv('gate')) return out;
    var st = PK.stats(), n = Math.min(18, Math.ceil(st.vis / 3)), i, R, p, lane, sx;
    for (i = 0; i < n; i++) {
      R = PKROUTES[i % PKROUTES.length]; p = pkRoutePos(R, time * (.38 + (i % 3) * .08) + i * 3.7); lane = ((i % 3) - 1) * .3;
      p.x += Math.abs(p.dx) < Math.abs(p.dz) ? lane : 0; p.z += Math.abs(p.dx) >= Math.abs(p.dz) ? lane : 0; sx = p.dx - p.dz;
      out.push({ kind: 'f', x: p.x, z: p.z, h: 0, s: p.x + p.z, fx: sx >= 0 ? 1 : -1, front: true, walk: true, ph: time * 5 + i, P: PEOPLE[(i * 5 + 2) % PEOPLE.length], sk: SKIN[i % 5], hc: HAIR[(i + 2) % 5] });
    }
    return out;
  }

  /* ---------- الواجهة العامة ---------- */
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2.5); VW = cv.clientWidth || 1; VH = cv.clientHeight || 1;
    cv.width = Math.round(VW * dpr); cv.height = Math.round(VH * dpr);
    if (!zoomed) fitView();
  }
  World.init = function (canvas) {
    var i, r = rng(4242), x, z, c = 0;
    cv = canvas; ctx = cv.getContext('2d'); resize(); window.addEventListener('resize', resize);
    for (i = 0; i < 8; i++) spr['g' + i] = grass(i);
    for (i = 0; i < 3; i++) { spr['s' + i] = soil(i, false); spr['w' + i] = soil(i, true); }
    FW.CROP_ORDER.forEach(function (id) { for (var s = 0; s < 5; s++) for (var v = 0; v < 2; v++) spr['c' + id + s + v] = crop(id, s, v); });
    for (i = 0; i < 4; i++) spr['t' + i] = tree(i);
    spr.house = houseSprite(); spr.path = pathTile(); World.syncFactories(); initVeh(); initWalkers();
    for (i = 0; i < 3; i++) spr['r' + i] = road(i);
    while (c < 140) { x = RV0 + r() * (RV1 - RV0); z = RV0 + r() * (RV1 - RV0); if (x < LD0 - 1 || x > LD1 + 1 || z < LD0 - 1 || z > LD1 + 1) { var q = px(x, z, 0); ripples.push({ x: q[0], y: q[1], p: r() * 6.28, l: 8 + r() * 14 }); c++; } }
    for (z = -46; z <= 56; z++) for (x = -46; x <= 56; x++) {
      if (x >= RV0 - 1 && x <= RV1 && z >= RV0 - 1 && z <= RV1) continue;
      if (x >= -22 && x <= 30 && z >= -22 && z <= 30) continue;
      if (z >= -17 && z <= -10) continue;   // الشارع
      if ((x >= 27 || x <= -17) && Math.abs(z - TKC.STOP.z + .5) < 2.6) continue;   // ممر طريق الشاحنة
      if (((x >= 27 && x <= 55) || (x <= -17 && x >= -56)) && z >= 11 && z <= 27) continue;   // لا أشجار طويلة تغطي الطريق من الأمام
      if (x >= PL.x0 - 3 && x <= PL.x1 + 3 && z >= PL.z0 - 3 && z <= PL.z1 + 3) continue;   // أرض الملاهي
      if (x >= -22 && x <= 34 && z >= -37 && z <= -21) continue;   // منطقة المصانع والطاحونة   // منطقة السكة
      if (x >= MALL.x - 3 && x < MALL.x + MALL.w + 4 && z >= MALL.z - 3 && z < MALL.z + MALL.d + 4) continue;   // منطقة المول
      if (hash(x + 500, z + 500) < .05) { var kk = hash(z, x * 3); bankTrees.push({ k: 'tree', x: x, z: z, v: kk < .35 ? 1 : kk < .88 ? 0 : 2, sc: 1.5 + hash(x, z * 7) * .6, s: x + z }); }
    }
    function roadTree(x, z) { var kk = hash(z, x * 3); bankTrees.push({ k: 'tree', x: x, z: z, v: kk < .35 ? 1 : kk < .88 ? 0 : 2, sc: 1.6 + hash(x, z * 7) * .5, s: x + z }); }
    for (i = 0; i < 4; i++) clouds.push({ x: RV0 + r() * 50, z: RV0 + r() * 50, s: .6 + r() * .6 });
    fitView(); cam.x = 5; cam.z = 6;
    last = Date.now();
  };
  World.getZoom = function () { return zoom; };
  World.camTo = function (x, z) { cam.x = x; cam.z = z; };
  World.setZoom = function (z) { zoomed = true; zoom = clamp(z, .32, 2.4); };
  World.setCursor = function (x, z) { cursor = { x: x, z: z }; };
  World.panBy = function (dx, dz) { cam.x = clamp(cam.x + dx, -52, 32); cam.z = clamp(cam.z + dz, -34, 52); };
  World.groundPoint = function (cx, cy) {
    var r = cv.getBoundingClientRect(), cs = px(cam.x, cam.z, ELEV), wx = cs[0] + (cx - r.left - VW / 2) / zoom, wy = cs[1] + (cy - r.top - VH / 2) / zoom, s = (wy + ELEV) / HH, d = wx / HW;
    return { x: (s + d) / 2, z: (s - d) / 2 };
  };
  World.tileFromClient = function (cx, cy) {
    var p = World.groundPoint(cx, cy), x = Math.floor(p.x), z = Math.floor(p.z);
    if (x >= LOT.x0 - 2 && x <= LOT.x1 && z >= LOT.z0 - 6 && z <= LOT.z1 + 1) return { x: x, z: z };   // ساحة المصانع
    if (x >= Math.floor(PL.x0) && x <= PL.x1 && z >= Math.floor(PL.z0) && z <= PL.z1) return { x: x, z: z };   // أرض الملاهي
    return Grid.inBounds(x, z) ? { x: x, z: z } : null;
  };
  World.onGameEvent = function (type, p) {
    if (type === 'tile') { needObjs = true; burst(p.x, p.z); }
    else if (type === 'truck' && G.data) calcBadges(Date.now());
    else if (type === 'pref' || type === 'ranch') needObjs = true;
    else if (type === 'facbuilt') { World.syncFactories(); if (G.data) calcBadges(Date.now()); }
    else if (type === 'fac' && G.data) calcBadges(Date.now());
    else if (type === 'park') { needObjs = true; if (G.data) calcBadges(Date.now()); }
    else if (type === 'inv' && G.data) calcBadges(Date.now());
    else if (type === 'chunks' || type === 'reset') { needCache = true; needObjs = true; World.syncFactories(); }
  };
  var dbg = { hit: 0, nogo: 0, carcar: 0, minWalkerCar: 99, waited: 0 };   // خطافات للاختبار الآلي
  World._dbg = {
    step: function () {
      var i, j, c, w, T, d;
      for (i = 0; i < walkers.length; i++) { w = walkers[i]; if (w.hid) continue;
        if (w.x > NOGO.x0 && w.x < NOGO.x1 && w.z > NOGO.z0 && w.z < NOGO.z1) dbg.nogo++;
        if (w.wt > 0) dbg.waited++;
        for (j = 0; j < VEH.length; j++) { c = VEH[j]; T = VT[c.type]; d = ax2(c, w); if (d < dbg.minWalkerCar) dbg.minWalkerCar = d; if (d < .12) dbg.hit++; } }
      for (i = 0; i < VEH.length; i++) for (j = i + 1; j < VEH.length; j++) if (Math.hypot(VEH[i].x - VEH[j].x, VEH[i].z - VEH[j].z) < .9) dbg.carcar++;
    }, result: function () { return dbg; }
  };
  function ax2(c, w) {   // مسافة الشخص عن مستطيل السيارة
    var T = VT[c.type], hx = c.ax === 'x' ? T.l : T.w, hz = c.ax === 'x' ? T.w : T.l, dx = Math.max(Math.abs(w.x - c.x) - hx, 0), dz = Math.max(Math.abs(w.z - c.z) - hz, 0);
    return Math.hypot(dx, dz);
  }
  World.tickVisuals = function (now) { if (G.data) calcBadges(now); };
  World.badgeAt = function (cx, cy) {
    var r = cv.getBoundingClientRect(), cs = px(cam.x, cam.z, ELEV), wx = cs[0] + (cx - r.left - VW / 2) / zoom, wy = cs[1] + (cy - r.top - VH / 2) / zoom, i, h;
    for (i = hits.length - 1; i >= 0; i--) { h = hits[i]; if (Math.hypot(wx - h.x, wy - h.y) < h.r + 8) return h.b; }
    return null;
  };

  World.render = function () {
    if (!ctx) return;
    var now = Date.now(), dt = Math.min(.05, (now - last) / 1000 || .016), i, o, q, k, cs, W2, H2, L, Rr, Tp, Bt;
    last = now; time += dt; stepTrain(dt); stepVeh(dt); stepWalkers(dt); stepFarmer(dt); stepHens(dt); stepHens2(dt); stepHens3(dt);
    if (cv.clientWidth !== VW || cv.clientHeight !== VH) resize();
    if (needCache) { buildCache(); needCache = false; }
    if (needObjs) { rebuild(); needObjs = false; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = lg(ctx, 0, VH, '#86c6ea', '#e1eecb'); ctx.fillRect(0, 0, VW, VH);
    var sg = ctx.createRadialGradient(VW * .15, 0, 0, VW * .15, 0, VW * .9); sg.addColorStop(0, 'rgba(255,248,214,.75)'); sg.addColorStop(1, 'rgba(255,248,214,0)'); ctx.fillStyle = sg; ctx.fillRect(0, 0, VW, VH);

    k = zoom * dpr; cs = px(cam.x, cam.z, ELEV);
    ctx.setTransform(k, 0, 0, k, VW * dpr / 2 - cs[0] * k, VH * dpr / 2 - cs[1] * k);
    W2 = VW / 2 / zoom; H2 = VH / 2 / zoom; L = cs[0] - W2 - 90; Rr = cs[0] + W2 + 90; Tp = cs[1] - H2 - 300; Bt = cs[1] + H2 + 60;
    drawMountains(L, Rr);
    drawRoad(); drawBankStuff(); drawParkGround();
    ctx.drawImage(cache, -COX, -COY, CW, CH);

    var cars = trainCars(), j = 0;
    for (i = 0; i < objs.length; i++) {
      o = objs[i];
      while (j < cars.length && cars[j].s <= o.s) drawActor(cars[j++]);
      q = px(o.x, o.z, 0);
      if (!o.big && (q[0] < L || q[0] > Rr || q[1] < Tp || q[1] > Bt + 60)) continue;
      drawObj(o, now);
    }
    while (j < cars.length) drawActor(cars[j++]);
    if (cursor && Grid.inBounds(cursor.x, cursor.z)) {
      q = px(cursor.x, cursor.z, ELEV); poly(ctx, [[q[0], q[1]], [q[0] + HW, q[1] + HH], [q[0], q[1] + TH], [q[0] - HW, q[1] + HH]], 'rgba(255,255,255,' + (.14 + .08 * Math.sin(time * 4)) + ')', 'rgba(255,255,255,.9)', 2);
    }
    for (i = parts.length - 1; i >= 0; i--) {
      o = parts[i]; o.life -= dt; if (o.life <= 0) { parts.splice(i, 1); continue; }
      o.vy += o.g * dt; o.x += o.vx * dt; o.y += o.vy * dt; ctx.globalAlpha = Math.min(1, o.life / o.max * 2); ctx.fillStyle = o.c; ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.save(); poly(ctx, sq(BK0, BK1), null); ctx.clip();
    clouds.forEach(function (c) {
      c.x += dt * .35 * c.s; c.z += dt * .12 * c.s; if (c.x > RV1 + 14) { c.x = RV0 - 14; c.z = RV0 + Math.random() * 50; }
      var m = px(c.x, c.z, 0), rg = ctx.createRadialGradient(m[0], m[1], 0, m[0], m[1], 280 * c.s);
      rg.addColorStop(0, 'rgba(10,30,20,.16)'); rg.addColorStop(1, 'rgba(10,30,20,0)'); ctx.fillStyle = rg; ctx.fillRect(m[0] - 300, m[1] - 300, 600, 600);
    });
    ctx.restore();
    drawBadges();

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var vg = ctx.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * .4, VW / 2, VH / 2, Math.max(VW, VH) * .78); vg.addColorStop(0, 'rgba(15,25,10,0)'); vg.addColorStop(1, 'rgba(15,25,10,.32)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, VW, VH);
    var wg = ctx.createLinearGradient(0, 0, VW, VH); wg.addColorStop(0, 'rgba(255,238,190,.10)'); wg.addColorStop(1, 'rgba(30,40,90,.10)'); ctx.fillStyle = wg; ctx.fillRect(0, 0, VW, VH);
  };
})();
