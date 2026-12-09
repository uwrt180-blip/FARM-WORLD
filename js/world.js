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
  var TRK0 = -18.5, TRK1 = 28.5, TL = TRK1 - TRK0, MALL = { x: -31, z: -30, w: 8, d: 7 };   // سكة القطار خلف النهر + مكان المول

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
    var L4 = 4 * TL, side, t;
    u = ((u % L4) + L4) % L4; side = Math.floor(u / TL); t = u - side * TL;
    if (side === 0) return { x: TRK0 + t, z: TRK0, ax: 'x', dir: 1 };
    if (side === 1) return { x: TRK1, z: TRK0 + t, ax: 'z', dir: 1 };
    if (side === 2) return { x: TRK1 - t, z: TRK1, ax: 'x', dir: -1 };
    return { x: TRK0, z: TRK1 - t, ax: 'z', dir: -1 };
  }
  var STOP_U = 11, VMAX = 2.2, ACC = 1.2, DWELL = 7, tr = { u: 150, v: VMAX, st: 'go', t: 0 };
  function stepTrain(dt) {
    var L4 = 4 * TL, d;
    if (tr.st === 'dwell') { tr.t -= dt; if (tr.t <= 0) { tr.st = 'go'; tr.u += .06; } return; }
    d = (((STOP_U - tr.u) % L4) + L4) % L4;
    tr.v = Math.min(VMAX, tr.v + ACC * dt, Math.sqrt(2 * ACC * d) + .25);
    if (d - tr.v * dt <= .03) { tr.u = STOP_U; tr.v = 0; tr.st = 'dwell'; tr.t = DWELL; return; }
    tr.u += tr.v * dt;
  }
  function trainCars() {
    var u = tr.u, out = [], i, c;
    for (i = 0; i < 6; i++) { c = trainPos(u - i * 1.8); c.i = i; c.s = c.x + c.z; out.push(c); }
    out = out.concat(roadCars());
    walkers.forEach(function (w) { if (!w.hid) out.push(w); });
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
    var mx = MALL.x - 1, mz = MALL.z - 1, ex = MALL.x + MALL.w + 3, ez = MALL.z + MALL.d + 3, a = TRK0, b = TRK1, t, q, e;
    poly(ctx, [px(mx, mz, 0), px(ex, mz, 0), px(ex, ez, 0), px(mx, ez, 0)], lg(ctx, px(mx, mz, 0)[1], px(ex, ez, 0)[1], '#909296', '#76787c'), '#b8b4a6', 3);
    ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2; ctx.beginPath();
    for (t = MALL.x + 1; t < MALL.x + MALL.w - .5; t += 1.4) { q = px(t, MALL.z + MALL.d + .9, 0); e = px(t, MALL.z + MALL.d + 2.7, 0); ctx.moveTo(q[0], q[1]); ctx.lineTo(e[0], e[1]); }
    for (t = MALL.z + 1; t < MALL.z + MALL.d - .5; t += 1.4) { q = px(MALL.x + MALL.w + .9, t, 0); e = px(MALL.x + MALL.w + 2.7, t, 0); ctx.moveTo(q[0], q[1]); ctx.lineTo(e[0], e[1]); }
    ctx.stroke();
    poly(ctx, [px(-20, -20.1, 0), px(-15, -20.1, 0), px(-15, -19.3, 0), px(-20, -19.3, 0)], '#a9a79d');
    poly(ctx, [px(-15, -20.5, 0), px(-6, -20.5, 0), px(-6, -19, 0), px(-15, -19, 0)], lg(ctx, px(-15, -20.5, 0)[1], px(-6, -19, 0)[1], '#d6d2c6', '#bdb9ac'), '#9a968a', 1.5);
    ln(ctx, px(-15, -19.08, 0), px(-6, -19.08, 0), '#e9d98c', 2);
    poly(ctx, sq(a, b), null, '#a79f8a', 24);
    ctx.strokeStyle = '#5a4630'; ctx.lineWidth = 3; ctx.beginPath();
    for (t = a; t <= b; t += .55) {
      q = px(t, a - .32, 0); e = px(t, a + .32, 0); ctx.moveTo(q[0], q[1]); ctx.lineTo(e[0], e[1]);
      q = px(t, b - .32, 0); e = px(t, b + .32, 0); ctx.moveTo(q[0], q[1]); ctx.lineTo(e[0], e[1]);
      q = px(a - .32, t, 0); e = px(a + .32, t, 0); ctx.moveTo(q[0], q[1]); ctx.lineTo(e[0], e[1]);
      q = px(b - .32, t, 0); e = px(b + .32, t, 0); ctx.moveTo(q[0], q[1]); ctx.lineTo(e[0], e[1]);
    }
    ctx.stroke();
    poly(ctx, sq(a - .2, b + .2), null, '#4b4f55', 2.2); poly(ctx, sq(a + .2, b - .2), null, '#4b4f55', 2.2);
  }


  /* ---------- الشارع العريض بدل النهر + السيارات ---------- */
  function sqPos(u, a, b) {
    var T = b - a, L4 = 4 * T, side, t;
    u = ((u % L4) + L4) % L4; side = Math.floor(u / T); t = u - side * T;
    if (side === 0) return { x: a + t, z: a, ax: 'x', dir: 1 };
    if (side === 1) return { x: b, z: a + t, ax: 'z', dir: 1 };
    if (side === 2) return { x: b - t, z: b, ax: 'x', dir: -1 };
    return { x: a, z: b - t, ax: 'z', dir: -1 };
  }
  var CARCOL = ['#d94b3a', '#2f6ea5', '#f0c53a', '#3f9a5a', '#e8e8e8', '#7a4aa0', '#e07b2a', '#2b2b2b'];
  function roadCars() {
    var out = [], i, c, ccw, a, b, L, u, k;
    for (i = 0; i < 12; i++) {
      ccw = i % 2; k = i >> 1; a = ccw ? -12.3 : -14.7; b = ccw ? 22.3 : 24.7; L = 4 * (b - a);
      u = k * L / 6 + time * (ccw ? 2.1 : 2.6);
      c = ccw ? sqPos(L - (u % L), a, b) : sqPos(u, a, b);
      if (ccw) c.dir = -c.dir;
      c.kind = 'v'; c.big = i % 5 === 4; c.col = c.big ? '#f4f1e6' : CARCOL[(i * 3 + k) % CARCOL.length]; c.s = c.x + c.z;
      out.push(c);
    }
    return out;
  }
  function drawVeh(c) {
    var L = c.big ? .95 : .62, Wd = .3, h = c.big ? 26 : 15, b = 2.5, hw = c.big ? 14 : 8,
        x0 = c.ax === 'x' ? c.x - L : c.x - Wd, x1 = c.ax === 'x' ? c.x + L : c.x + Wd,
        z0 = c.ax === 'z' ? c.z - L : c.z - Wd, z1 = c.ax === 'z' ? c.z + L : c.z + Wd;
    poly(ctx, [px(x0 + .1, z1 + .1, 0), px(x1 + .1, z1 + .1, 0), px(x1 + .1, z0 + .1, 0), px(x0 + .1, z0 + .1, 0)], 'rgba(0,0,0,.22)');
    poly(ctx, [px(x0, z1, h), px(x1, z1, h), px(x1, z1, b), px(x0, z1, b)], c.col, 'rgba(0,0,0,.35)', .8);
    poly(ctx, [px(x1, z1, h), px(x1, z0, h), px(x1, z0, b), px(x1, z1, b)], c.col, 'rgba(0,0,0,.35)', .8);
    poly(ctx, [px(x1, z1, h), px(x1, z0, h), px(x1, z0, b), px(x1, z1, b)], 'rgba(0,0,0,.28)');
    poly(ctx, [px(x0, z0, h), px(x1, z0, h), px(x1, z1, h), px(x0, z1, h)], c.col, 'rgba(0,0,0,.3)', .8);
    poly(ctx, [px(x0, z0, h), px(x1, z0, h), px(x1, z1, h), px(x0, z1, h)], 'rgba(255,255,255,.2)');
    poly(ctx, [px(x0 + .12, z1, h - 2), px(x1 - .12, z1, h - 2), px(x1 - .12, z1, h - hw), px(x0 + .12, z1, h - hw)], '#26384a');
    poly(ctx, [px(x1, z1 - .12, h - 2), px(x1, z0 + .12, h - 2), px(x1, z0 + .12, h - hw), px(x1, z1 - .12, h - hw)], '#1c2b3a');
  }

  /* ---------- الناس ---------- */
  var WR = [
    { p: [[10.5, 10.5], [10.5, -.5], [-20, -.5], [-20, -21.2], [-27, -21.2], [-27, -22.4]], mall: 1 },
    { p: [[-.5, 10.5], [-.5, -20.5], [-27, -20.5], [-27, -22.4]], mall: 1 },
    { p: [[-.5, -.5], [10.5, -.5], [10.5, 10.5], [-.5, 10.5]], loop: 1 },
    { p: [[5, 7.6], [5, 10.5], [10.5, 10.5]] },
    { p: [[-.5, 20.5], [-.5, 10.5], [10.5, 10.5], [10.5, 20.5]] }
  ], walkers = [], SKIN = ['#e0b48a', '#c98f62', '#f1c9a0'], WCOL = ['#d94b3a', '#2f6ea5', '#f0c53a', '#3f9a5a', '#7a4aa0', '#e07b2a', '#e8e8e8', '#c2417a'];
  function initWalkers() {
    var r = rng(55), defs = [[0, 3], [1, 3], [2, 4], [3, 2], [4, 3]], i, k, R, w, j, len;
    WR.forEach(function (R) { R.len = 0; R.cum = [0]; for (j = 1; j < R.p.length; j++) { R.len += Math.abs(R.p[j][0] - R.p[j - 1][0]) + Math.abs(R.p[j][1] - R.p[j - 1][1]); R.cum.push(R.len); } if (R.loop) { R.len += Math.abs(R.p[0][0] - R.p[R.p.length - 1][0]) + Math.abs(R.p[0][1] - R.p[R.p.length - 1][1]); } });
    defs.forEach(function (d) {
      for (k = 0; k < d[1]; k++) {
        R = WR[d[0]];
        walkers.push({ r: R, d: r() * R.len, s: 0, dir: R.loop ? (k % 2 ? 1 : -1) : (r() > .5 ? 1 : -1), v: .45 + r() * .35, dw: 0, c: WCOL[Math.floor(r() * WCOL.length)], hc: r() > .5 ? '#3a2a1c' : '#1f1f1f', sk: SKIN[Math.floor(r() * 3)], ph: r() * 6, kind: 'w', x: 0, z: 0, h: 0, hid: false });
      }
    });
  }
  function wPos(w) {
    var R = w.r, s = w.d, P = R.p, n = P.length, j, a, b, d, t;
    for (j = 0; j < (R.loop ? n : n - 1); j++) {
      a = P[j]; b = P[(j + 1) % n]; d = Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]);
      if (s <= (R.cum[j] || 0) + d || j === (R.loop ? n : n - 1) - 1) { t = Math.max(0, Math.min(1, (s - (R.cum[j] || 0)) / d)); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
    }
    return P[0];
  }
  function stepWalkers(dt) {
    walkers.forEach(function (w) {
      var R = w.r, q, e;
      if (w.dw > 0) { w.dw -= dt; if (w.dw <= 0) w.hid = false; }
      else {
        w.d += w.dir * w.v * dt;
        if (R.loop) w.d = ((w.d % R.len) + R.len) % R.len;
        else if (w.d >= R.len || w.d <= 0) { w.hid = !!(R.mall && w.d >= R.len); w.d = w.d <= 0 ? 0 : R.len; w.dir = -w.dir; w.dw = 3 + Math.random() * 5; }
      }
      q = wPos(w); w.x = q[0]; w.z = q[1]; w.s = w.x + w.z;
      e = Math.max(LD0 - w.x, w.x - LD1, LD0 - w.z, w.z - LD1, 0); w.h = ELEV * (1 - Math.min(e, 1));
    });
  }
  function drawWalker(w) {
    var q = px(w.x, w.z, w.h), sw = Math.sin(time * 7 + w.ph) * 2.4;
    ctx.save(); ctx.translate(q[0], q[1]); ctx.scale(1.5, 1.5); ctx.translate(-q[0], -q[1]);
    ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(q[0], q[1] + 1, 4.5, 1.8, 0, 0, 7); ctx.fill();
    ln(ctx, [q[0] - 1.4, q[1] - 7], [q[0] - 1.4 + sw * .5, q[1]], '#2e3440', 2.2); ln(ctx, [q[0] + 1.4, q[1] - 7], [q[0] + 1.4 - sw * .5, q[1]], '#2e3440', 2.2);
    ctx.fillStyle = w.c; ctx.fillRect(q[0] - 3.2, q[1] - 16, 6.4, 10);
    ctx.fillStyle = w.sk; ctx.beginPath(); ctx.arc(q[0], q[1] - 19.5, 3.2, 0, 7); ctx.fill();
    ctx.fillStyle = w.hc; ctx.beginPath(); ctx.arc(q[0], q[1] - 20.4, 3.3, 3.3, 6.1); ctx.fill();
    ctx.restore();
  }
  function drawActor(c) { if (c.kind === 'w') drawWalker(c); else if (c.kind === 'v') drawVeh(c); else drawCar(c); }

  /* ---------- المصانع والطاحونة ---------- */
  var BLD = [
    { x: -16, z: -31, w: 7, d: 6, h: 60, label: 'مصنع الأعلاف', wall: ['#e1dbc9', '#b9b29d', '#bdb7a4', '#938d7a'], roof: '#8a8f96', chim: [[1.4, 1.4], [3, 1.4]] },
    { x: -6, z: -31, w: 8, d: 6, h: 52, label: 'مصنع الألبان', wall: ['#d5e5ee', '#a5bccb', '#abc0cf', '#7f96a6'], roof: '#9aa3ab', chim: [[2, 2]] },
    { x: 5, z: -31, w: 6, d: 7, h: 66, label: 'مصنع التعليب', wall: ['#cf7753', '#9e4f36', '#aa5c3f', '#7c3b28'], roof: '#7d7f83', chim: [[1.2, 2], [2.6, 2]] },
    { x: 23, z: -30, w: 4, d: 4, h: 42, label: 'مخزن الحبوب', wall: ['#e8d9a8', '#c4b27a', '#cdbb84', '#9d8c5c'], roof: '#a2573a', chim: [] }
  ];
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
  function drawRoad() {
    var bank = sq(BK0, BK1), riv = sq(RV0, RV1), t;
    poly(ctx, bank, lg(ctx, bank[0][1], bank[2][1], '#78a843', '#4d7f2f'));
    poly(ctx, riv, null, '#b9b5a8', 14);
    poly(ctx, riv, lg(ctx, riv[0][1], riv[2][1], '#6d7075', '#55585d'));
    poly(ctx, sq(RV0 + .4, RV1 - .4), null, 'rgba(255,255,255,.75)', 2);
    poly(ctx, sq(LD0 - .4, LD1 + .4), null, 'rgba(255,255,255,.75)', 2);
    ctx.save(); ctx.setLineDash([12, 9]); poly(ctx, sq(-13.5, 23.5), null, '#e9d98c', 2.2); ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 3; ctx.beginPath();
    for (t = -15.6; t <= -11.4; t += .6) { var q = px(t, -1.1, 0), e = px(t, .1, 0); ctx.moveTo(q[0], q[1]); ctx.lineTo(e[0], e[1]); }
    for (t = -15.6; t <= -11.4; t += .6) { q = px(-1.1, t, 0); e = px(.1, t, 0); ctx.moveTo(q[0], q[1]); ctx.lineTo(e[0], e[1]); }
    ctx.stroke();
    poly(ctx, [px(-19, -33, 0), px(30, -33, 0), px(30, -21.6, 0), px(-19, -21.6, 0)], lg(ctx, px(-19, -33, 0)[1], px(30, -21.6, 0)[1], '#aaa89b', '#929083'), '#8a887c', 2);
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
    face(g, px(LD0, LD1, ELEV), (LD1 - LD0) * 32, .5, ['#aaa699', '#7d796c'], 1);
    face(g, px(LD1, LD1, ELEV), (LD1 - LD0) * 32, -.5, ['#8e8a7c', '#625e52'], 2);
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
    n.push({ k: 'station', x: -14, z: -20, s: -33, big: true });
    BLD.forEach(function (B) { n.push({ k: 'bld', x: B.x, z: B.z, def: B, s: B.x + B.z + B.w + B.d - .5, big: true }); });
    n.push({ k: 'mill', x: 16, z: -29, s: 16 - 29, big: true });
    n.push({ k: 'mall', x: MALL.x, z: MALL.z, s: MALL.x + MALL.z + MALL.w + MALL.d - .5, big: true });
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
        if (G.getTile(x, z) || G.isHouse(x, z)) continue; e.h[0]++; e.h[1] += x; e.h[2] += z;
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
      ctx.font = '21px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#000'; ctx.fillText(b.kind === 'water' ? '💧' : b.kind === 'plant' ? b.icon : b.kind === 'hoe' ? '⛏️' : '🧺', 0, 1);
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
    } else if (o.k === 'bld') { drawBld(o);
    } else if (o.k === 'mill') { drawMill(o);
    } else if (o.k === 'station') { drawStation();
    } else if (o.k === 'mall') { q = px(o.x, o.z, 0); ctx.drawImage(spr.mall, q[0] - 250, q[1] - 200, 520, 470);
    } else if (o.k === 'house') { q = px(o.x, o.z, ELEV); ctx.drawImage(spr.house, q[0] - 150, q[1] - 232, 300, 370); }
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
    spr.house = houseSprite(); spr.path = pathTile(); spr.mall = mallSprite(); BLD.forEach(bSprite); initWalkers();
    for (i = 0; i < 3; i++) spr['r' + i] = road(i);
    while (c < 140) { x = RV0 + r() * (RV1 - RV0); z = RV0 + r() * (RV1 - RV0); if (x < LD0 - 1 || x > LD1 + 1 || z < LD0 - 1 || z > LD1 + 1) { var q = px(x, z, 0); ripples.push({ x: q[0], y: q[1], p: r() * 6.28, l: 8 + r() * 14 }); c++; } }
    for (z = -46; z <= 56; z++) for (x = -46; x <= 56; x++) {
      if (x >= RV0 - 1 && x <= RV1 && z >= RV0 - 1 && z <= RV1) continue;
      if (x >= -22 && x <= 30 && z >= -22 && z <= 30) continue;
      if (x >= -22 && x <= 34 && z >= -37 && z <= -21) continue;   // منطقة المصانع والطاحونة   // منطقة السكة
      if (x >= MALL.x - 3 && x < MALL.x + MALL.w + 4 && z >= MALL.z - 3 && z < MALL.z + MALL.d + 4) continue;   // منطقة المول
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
    last = now; time += dt; stepTrain(dt); stepWalkers(dt);
    if (cv.clientWidth !== VW || cv.clientHeight !== VH) resize();
    if (needCache) { buildCache(); needCache = false; }
    if (needObjs) { rebuild(); needObjs = false; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = lg(ctx, 0, VH, '#86c6ea', '#e1eecb'); ctx.fillRect(0, 0, VW, VH);
    var sg = ctx.createRadialGradient(VW * .15, 0, 0, VW * .15, 0, VW * .9); sg.addColorStop(0, 'rgba(255,248,214,.75)'); sg.addColorStop(1, 'rgba(255,248,214,0)'); ctx.fillStyle = sg; ctx.fillRect(0, 0, VW, VH);

    k = zoom * dpr; cs = px(cam.x, cam.z, ELEV);
    ctx.setTransform(k, 0, 0, k, VW * dpr / 2 - cs[0] * k, VH * dpr / 2 - cs[1] * k);
    W2 = VW / 2 / zoom; H2 = VH / 2 / zoom; L = cs[0] - W2 - 90; Rr = cs[0] + W2 + 90; Tp = cs[1] - H2 - 300; Bt = cs[1] + H2 + 60;
    drawRoad(); drawBankStuff();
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
