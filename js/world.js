/* المُصيِّر: Canvas 2D إيزومتري بإضاءة وظلال وأنسجة مرسومة برمجياً (بدون أي مكتبة خارجية) */
(function () {
  var FW = window.FW, C = FW.CONFIG, G = FW.Game, Grid = FW.Grid, CR = FW.CROPS, HS = C.HOUSE;
  var HW = 32, HH = 16, TW = 64, TH = 32, ELEV = 14, S = 1.5, SS = 2;
  var LD0 = -11, LD1 = 21, RV0 = -16, RV1 = 26, BK0 = -70, BK1 = 80, badges = [], hits = [], bankTrees = [];
  var X0 = C.MIN, X1 = C.MAX + 1, OX = 34, OY = 2, SW = 68, SH = 37;
  var CW = 2200, CH = 1130, COX = 1100, COY = 412;
  var cv, ctx, dpr = 1, VW = 1, VH = 1, cam = { x: 5, z: 5 }, zoom = .6, cursor = null;
  var cache = null, objs = [], needObjs = true, needCache = true, parts = [], spr = {}, ripples = [], clouds = [], time = 0, last = 0;
  var World = FW.World = {};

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
    var r = rng(100 + i), pal = [['#80b848', '#66a03a'], ['#76ae42', '#5f9a36'], ['#88be50', '#6ba53d'], ['#72aa3f', '#5b9534']][i % 4];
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
      pl.forEach(function (p) { id === 'corn' ? corn(g, p[0], p[1], stage, def, r) : cereal(g, p[0], p[1], stage, def, r, id === 'barley'); });
    });
  }

  /* ---------- الأشجار ---------- */
  function blob(g, x, y, rad, c1, c2) {
    var rg = g.createRadialGradient(x - rad * .35, y - rad * .4, rad * .1, x, y, rad); rg.addColorStop(0, c1); rg.addColorStop(1, c2);
    g.fillStyle = rg; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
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

  /* ---------- بيت المزارع ---------- */
  function houseSprite() {
    return mk(170, 180, function (g) {
      var Ox = 85, Oy = 105, i;
      function p(x, z, h) { return [Ox + (x - z) * HW, Oy + (x + z) * HH - (h || 0)]; }
      function win(pl, a0, a1, h0, h1) {
        function w(a, h) { return pl === 'z' ? p(a, 1.88, h) : p(1.88, a, h); }
        var m = (a0 + a1) / 2, e = .11;
        poly(g, [w(a0 - e, h1), w(a0, h1), w(a0, h0), w(a0 - e, h0)], '#4f7f52'); poly(g, [w(a1, h1), w(a1 + e, h1), w(a1 + e, h0), w(a1, h0)], '#4f7f52');
        poly(g, [w(a0, h1), w(a1, h1), w(a1, h0), w(a0, h0)], lg(g, w(a0, h1)[1], w(a0, h0)[1] + 8, '#b4dcf0', '#5d9cc0'), '#5b3d22', 1.6);
        ln(g, w(m, h1), w(m, h0), '#5b3d22', 1.2); ln(g, w((a0 + a1) / 2 - .3, (h0 + h1) / 2), w((a0 + a1) / 2 + .3, (h0 + h1) / 2), '#5b3d22', 1.2);
        poly(g, [w(a0 - .05, h0), w(a1 + .05, h0), w(a1 + .05, h0 - 2), w(a0 - .05, h0 - 2)], '#e0d6c0');
      }
      poly(g, [p(0, 0, 0), p(2.2, 0, 0), p(2.2, 2.2, 0), p(0, 2.2, 0)].map(function (q) { return [q[0] + 26, q[1] + 6]; }), 'rgba(0,0,0,.2)');
      poly(g, [p(-.1, -.1, 0), p(2.1, -.1, 0), p(2.1, 2.1, 0), p(-.1, 2.1, 0)], 'rgba(0,0,0,.2)');
      poly(g, [p(0, 2, 9), p(2, 2, 9), p(2, 2, 0), p(0, 2, 0)], '#9b9489'); poly(g, [p(2, 2, 9), p(2, 0, 9), p(2, 0, 0), p(2, 2, 0)], '#7b7569');
      poly(g, [p(0, 0, 9), p(2, 0, 9), p(2, 2, 9), p(0, 2, 9)], '#b4ad9f');
      for (i = 1; i < 8; i++) { ln(g, p(i * .25, 2, 9), p(i * .25, 2, 0), 'rgba(0,0,0,.18)', .8); ln(g, p(2, i * .25, 9), p(2, i * .25, 0), 'rgba(0,0,0,.2)', .8); }
      poly(g, [p(.12, 1.88, 50), p(1.88, 1.88, 50), p(1.88, 1.88, 9), p(.12, 1.88, 9)], lg(g, p(0, 2, 50)[1], p(2, 2, 9)[1], '#f6ebd0', '#dccca6'));
      poly(g, [p(1.88, 1.88, 50), p(1.88, .12, 50), p(1.88, .12, 9), p(1.88, 1.88, 9)], lg(g, p(2, 2, 50)[1], p(2, 0, 9)[1], '#d6c59f', '#b6a47c'));
      poly(g, [p(.12, 1.88, 50), p(1.88, 1.88, 50), p(1.88, 1.88, 43), p(.12, 1.88, 43)], 'rgba(0,0,0,.14)'); poly(g, [p(1.88, 1.88, 50), p(1.88, .12, 50), p(1.88, .12, 43), p(1.88, 1.88, 43)], 'rgba(0,0,0,.18)');
      ln(g, p(1.88, 1.88, 50), p(1.88, 1.88, 9), '#8b6a44', 2.4); ln(g, p(.12, 1.88, 50), p(.12, 1.88, 9), '#8b6a44', 2); ln(g, p(.12, 1.88, 31), p(1.88, 1.88, 31), 'rgba(139,106,68,.55)', 1.4);
      poly(g, [p(.75, 1.88, 38), p(1.15, 1.88, 38), p(1.15, 1.88, 9), p(.75, 1.88, 9)], '#6a4426', '#4a2e16', 1.6);
      ln(g, p(.95, 1.88, 38), p(.95, 1.88, 9), 'rgba(0,0,0,.3)', 1); g.fillStyle = '#e0b94a'; g.beginPath(); g.arc(p(1.06, 1.88, 23)[0], p(1.06, 1.88, 23)[1], 1.2, 0, 7); g.fill();
      poly(g, [p(.65, 1.88, 5), p(1.25, 1.88, 5), p(1.25, 2.1, 5), p(.65, 2.1, 5)], '#b8b1a4'); poly(g, [p(.65, 2.1, 5), p(1.25, 2.1, 5), p(1.25, 2.1, 0), p(.65, 2.1, 0)], '#948d80');
      win('z', .28, .5, 22, 38); win('z', 1.42, 1.64, 22, 38); win('x', .4, .7, 22, 38); win('x', 1.2, 1.5, 22, 38);
      poly(g, [p(.3, .75, 100), p(.6, .75, 100), p(.6, .75, 60), p(.3, .75, 60)], '#a04c36'); poly(g, [p(.6, .75, 100), p(.6, .45, 100), p(.6, .45, 60), p(.6, .75, 60)], '#7d3a28');
      poly(g, [p(.26, .41, 103), p(.64, .41, 103), p(.64, .79, 103), p(.26, .79, 103)], '#5a3226');
      for (i = 0; i < 4; i++) ln(g, p(.3, .75, 64 + i * 9), p(.6, .75, 64 + i * 9), 'rgba(0,0,0,.2)', .8);
      var A = p(-.18, 2.18, 50), B = p(2.18, 2.18, 50), Cc = p(2.18, -.18, 50), rl = p(.7, 1, 80), rr = p(1.3, 1, 80);
      poly(g, [A, B, rr, rl], lg(g, rl[1], A[1], '#d4704a', '#a8452c')); poly(g, [B, Cc, rr], lg(g, rr[1], B[1], '#a44832', '#73301f'));
      for (i = 1; i < 8; i++) {
        var t = i / 8; ln(g, lerp(A, rl, t), lerp(B, rr, t), 'rgba(70,20,8,.38)', 1); ln(g, [lerp(A, rl, t)[0], lerp(A, rl, t)[1] + 1], [lerp(B, rr, t)[0], lerp(B, rr, t)[1] + 1], 'rgba(255,205,170,.22)', .8);
        ln(g, lerp(B, rr, t), lerp(Cc, rr, t), 'rgba(40,10,5,.35)', 1);
      }
      ln(g, A, B, '#5a2a1a', 2.6); ln(g, B, Cc, '#44200f', 2.6); ln(g, rl, rr, '#6f2a1b', 3.2); ln(g, A, rl, 'rgba(60,20,10,.4)', 1);
    });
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
    face(g, px(LD0, LD1, ELEV), (LD1 - LD0) * 32, .5, ['#7a5733', '#4a3119'], 1);
    face(g, px(LD1, LD1, ELEV), (LD1 - LD0) * 32, -.5, ['#5e4226', '#33210f'], 2);
  }

  function rebuild() {
    var d = G.data, x, z, n = [], k, p, c, r;
    Object.keys(d.tiles).forEach(function (key) { p = key.split(','); x = +p[0]; z = +p[1]; n.push({ k: 'tile', x: x, z: z, t: d.tiles[key], s: x + z }); });
    for (z = X0; z < X1; z++) for (x = X0; x < X1; x++) {
      if (!Grid.chunkOf(x, z) || G.isOwned(x, z)) continue;
      r = hash(x, z);
      if (r < .075) { k = hash(z, x); n.push({ k: 'tree', x: x, z: z, v: k < .3 ? 1 : k < .6 ? 0 : k < .78 ? 2 : 3, s: x + z }); }
    }
    n.push({ k: 'house', x: HS.x, z: HS.z, s: HS.x + HS.z + HS.w + HS.d - .5 });
    for (z = -1; z <= 1; z++) for (x = -1; x <= 1; x++) {
      if (d.chunks.indexOf(Grid.ckey(x, z)) >= 0) continue;
      c = G.canBuyChunk(x, z); n.push({ k: 'sign', x: x * 11 + 5, z: z * 11 + 5, buy: !!c.adjacent, price: G.landPrice(), s: x * 11 + z * 11 + 10 });
    }
    n = n.concat(bankTrees);
    n.sort(function (a, b) { return a.s - b.s || a.x - b.x; });
    objs = n; calcBadges(Date.now());
  }

  function calcBadges(now) {
    var per = {}, out = [], seed = G.data.seed;
    Object.keys(G.data.tiles).forEach(function (key) {
      var t = G.data.tiles[key]; if (t.t !== 'crop' && t.t !== 'soil') return;
      var p = key.split(','), x = +p[0], z = +p[1], c = Grid.chunkOf(x, z); if (!c) return;
      var ck = Grid.ckey(c.cx, c.cz), e = per[ck] || (per[ck] = { cx: c.cx, cz: c.cz, s: [0, 0, 0], d: [0, 0, 0], r: [0, 0, 0] });
      var a = t.t === 'soil' ? e.s : G.isRipe(t) ? e.r : G.isWet(t, now) ? null : e.d; if (a) { a[0]++; a[1] += x; a[2] += z; }
    });
    Object.keys(per).forEach(function (ck) {
      var e = per[ck], list = [], i;
      if (e.s[0]) list.push({ kind: 'plant', icon: CR[seed] ? CR[seed].icon : '🌱', v: e.s });
      if (e.d[0]) list.push({ kind: 'water', v: e.d });
      if (e.r[0]) list.push({ kind: 'harvest', v: e.r });
      for (i = 0; i < list.length; i++) out.push({ kind: list[i].kind, icon: list[i].icon, cx: e.cx, cz: e.cz, n: list[i].v[0], x: list[i].v[1] / list[i].v[0] + .5, z: list[i].v[2] / list[i].v[0] + .5, ox: (i - (list.length - 1) / 2) * 48 });
    });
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
      ctx.beginPath(); ctx.arc(0, 0, 19, 0, 7); ctx.fillStyle = lg(ctx, -19, 19, '#fffaf0', b.kind === 'water' ? '#cfeaf8' : b.kind === 'plant' ? '#d8f0b8' : '#f3e2b0'); ctx.fill(); ctx.strokeStyle = '#d9a93f'; ctx.lineWidth = 3; ctx.stroke();
      ctx.font = '21px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#000'; ctx.fillText(b.kind === 'water' ? '💧' : b.kind === 'plant' ? b.icon : '🧺', 0, 1);
      ctx.fillStyle = '#3b2a14'; ctx.beginPath(); ctx.arc(14, -14, 8.5, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = 'bold 10px sans-serif'; ctx.fillText(b.n > 99 ? '99+' : b.n, 14, -13.5);
      ctx.restore();
    }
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
    } else if (o.k === 'house') { q = px(o.x, o.z, ELEV); ctx.drawImage(spr.house, q[0] - 85, q[1] - 105, 170, 180); }
    else sign(o);
  }
  function burst(x, z) {
    if (parts.length > 400) return;
    var tool = G.data.tool, col = { water: ['#7fc8ff', '#c6eaff'], harvest: ['#ffd84a', '#fff1a0'], hoe: ['#8a5a36', '#a8754c'], plant: ['#7ccf4a', '#b6e88a'] }[tool] || ['#d6b27a', '#a98856'], q = px(x + .5, z + .5, ELEV + 4), i, h = tool === 'harvest';
    for (i = 0; i < 14; i++) parts.push({ x: q[0], y: q[1], vx: (Math.random() - .5) * 70, vy: -30 - Math.random() * 70, life: .7 + Math.random() * .5, max: 1.2, g: h ? 110 : 230, r: (h ? 2.4 : 1.6) + Math.random() * 1.4, c: col[i % 2] });
  }

  /* ---------- الواجهة العامة ---------- */
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2.5); VW = cv.clientWidth || 1; VH = cv.clientHeight || 1;
    cv.width = Math.round(VW * dpr); cv.height = Math.round(VH * dpr);
  }
  World.init = function (canvas) {
    var i, r = rng(4242), x, z, c = 0;
    cv = canvas; ctx = cv.getContext('2d'); resize(); window.addEventListener('resize', resize);
    for (i = 0; i < 8; i++) spr['g' + i] = grass(i);
    for (i = 0; i < 3; i++) { spr['s' + i] = soil(i, false); spr['w' + i] = soil(i, true); }
    FW.CROP_ORDER.forEach(function (id) { for (var s = 0; s < 5; s++) for (var v = 0; v < 2; v++) spr['c' + id + s + v] = crop(id, s, v); });
    for (i = 0; i < 4; i++) spr['t' + i] = tree(i);
    spr.house = houseSprite();
    for (i = 0; i < 3; i++) spr['r' + i] = road(i);
    while (c < 140) { x = RV0 + r() * (RV1 - RV0); z = RV0 + r() * (RV1 - RV0); if (x < LD0 - 1 || x > LD1 + 1 || z < LD0 - 1 || z > LD1 + 1) { var q = px(x, z, 0); ripples.push({ x: q[0], y: q[1], p: r() * 6.28, l: 8 + r() * 14 }); c++; } }
    for (z = -46; z <= 56; z++) for (x = -46; x <= 56; x++) {
      if (x >= RV0 - 1 && x <= RV1 && z >= RV0 - 1 && z <= RV1) continue;
      if (hash(x + 500, z + 500) < .05) { var kk = hash(z, x * 3); bankTrees.push({ k: 'tree', x: x, z: z, v: kk < .35 ? 1 : kk < .88 ? 0 : 2, sc: 1.5 + hash(x, z * 7) * .6, s: x + z }); }
    }
    for (i = 0; i < 4; i++) clouds.push({ x: RV0 + r() * 50, z: RV0 + r() * 50, s: .6 + r() * .6 });
    zoom = clamp(VW / 780, .42, 1.1); cam.x = 5; cam.z = 6;
    last = Date.now();
  };
  World.getZoom = function () { return zoom; };
  World.setZoom = function (z) { zoom = clamp(z, .32, 2.4); };
  World.setCursor = function (x, z) { cursor = { x: x, z: z }; };
  World.panBy = function (dx, dz) { cam.x = clamp(cam.x + dx, X0 + 1, X1 - 1); cam.z = clamp(cam.z + dz, X0 + 1, X1 - 1); };
  World.groundPoint = function (cx, cy) {
    var r = cv.getBoundingClientRect(), cs = px(cam.x, cam.z, ELEV), wx = cs[0] + (cx - r.left - VW / 2) / zoom, wy = cs[1] + (cy - r.top - VH / 2) / zoom, s = (wy + ELEV) / HH, d = wx / HW;
    return { x: (s + d) / 2, z: (s - d) / 2 };
  };
  World.tileFromClient = function (cx, cy) {
    var p = World.groundPoint(cx, cy), x = Math.floor(p.x), z = Math.floor(p.z);
    return Grid.inBounds(x, z) ? { x: x, z: z } : null;
  };
  World.onGameEvent = function (type, p) {
    if (type === 'tile') { needObjs = true; burst(p.x, p.z); }
    else if (type === 'pref') needObjs = true;
    else if (type === 'chunks' || type === 'reset') { needCache = true; needObjs = true; }
  };
  World.tickVisuals = function (now) { if (G.data) calcBadges(now); };
  World.badgeAt = function (cx, cy) {
    var r = cv.getBoundingClientRect(), cs = px(cam.x, cam.z, ELEV), wx = cs[0] + (cx - r.left - VW / 2) / zoom, wy = cs[1] + (cy - r.top - VH / 2) / zoom, i, h;
    for (i = hits.length - 1; i >= 0; i--) { h = hits[i]; if (Math.hypot(wx - h.x, wy - h.y) < h.r + 8) return h.b; }
    return null;
  };

  World.render = function () {
    if (!ctx) return;
    var now = Date.now(), dt = Math.min(.05, (now - last) / 1000 || .016), i, o, q, k, cs, W2, H2, L, Rr, Tp, Bt;
    last = now; time += dt;
    if (cv.clientWidth !== VW || cv.clientHeight !== VH) resize();
    if (needCache) { buildCache(); needCache = false; }
    if (needObjs) { rebuild(); needObjs = false; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = lg(ctx, 0, VH, '#86c6ea', '#e1eecb'); ctx.fillRect(0, 0, VW, VH);
    var sg = ctx.createRadialGradient(VW * .15, 0, 0, VW * .15, 0, VW * .9); sg.addColorStop(0, 'rgba(255,248,214,.75)'); sg.addColorStop(1, 'rgba(255,248,214,0)'); ctx.fillStyle = sg; ctx.fillRect(0, 0, VW, VH);

    k = zoom * dpr; cs = px(cam.x, cam.z, ELEV);
    ctx.setTransform(k, 0, 0, k, VW * dpr / 2 - cs[0] * k, VH * dpr / 2 - cs[1] * k);
    W2 = VW / 2 / zoom; H2 = VH / 2 / zoom; L = cs[0] - W2 - 90; Rr = cs[0] + W2 + 90; Tp = cs[1] - H2 - 300; Bt = cs[1] + H2 + 60;
    drawWater();
    ctx.drawImage(cache, -COX, -COY, CW, CH);

    for (i = 0; i < objs.length; i++) {
      o = objs[i]; q = px(o.x, o.z, 0);
      if (q[0] < L || q[0] > Rr || q[1] < Tp || q[1] > Bt + 60) continue;
      drawObj(o, now);
    }
    if (cursor && Grid.inBounds(cursor.x, cursor.z)) {
      q = px(cursor.x, cursor.z, ELEV); poly(ctx, [[q[0], q[1]], [q[0] + HW, q[1] + HH], [q[0], q[1] + TH], [q[0] - HW, q[1] + HH]], 'rgba(255,255,255,' + (.14 + .08 * Math.sin(time * 4)) + ')', 'rgba(255,255,255,.9)', 2);
    }
    for (i = parts.length - 1; i >= 0; i--) {
      o = parts[i]; o.life -= dt; if (o.life <= 0) { parts.splice(i, 1); continue; }
      o.vy += o.g * dt; o.x += o.vx * dt; o.y += o.vy * dt; ctx.globalAlpha = Math.min(1, o.life / o.max * 2); ctx.fillStyle = o.c; ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.save(); poly(ctx, sq(RV0, RV1), null); ctx.clip();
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
