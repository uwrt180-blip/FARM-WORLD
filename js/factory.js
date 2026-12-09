/* المصانع: طاحونة، مخبز، مصنع ألبان، مصنع مربى — كل مصنع يشتغل بعمال ويحوّل المواد الخام إلى منتجات أغلى */
(function () {
  var FW = window.FW, G = FW.Game, C = FW.CONFIG, CR = FW.CROPS, CAP = 40;
  FW.GOODS = {
    flour:  { id: 'flour',  icon: '🥣', name: 'طحين',        price: 14, ingredient: true },
    bread:  { id: 'bread',  icon: '🥖', name: 'خبز',         price: 16 },
    cheese: { id: 'cheese', icon: '🧀', name: 'جبن',         price: 30 },
    jam:    { id: 'jam',    icon: '🍯', name: 'مربى فراولة', price: 24 }
  };
  // الموقع: الساحة الرمادية شمال المزرعة (فوق محطة القطار)
  FW.FACTORIES = [
    { id: 'mill',   look: 'mill', name: 'الطاحونة', icon: '🌾', lvl: 2, cost: 1200, wcost: 150, cycle: 24, max: 3, x: -15, z: -31, w: 8, d: 6,
      ins: [{ t: 'crop', id: 'wheat', n: 4 }], out: { g: 'flour', n: 3 }, desc: 'تطحن الحنطة وتحوّلها إلى طحين' },
    { id: 'bakery', name: 'المخبز', icon: '🥖', lvl: 4, cost: 2500, wcost: 250, cycle: 30, max: 3, x: -4, z: -31, w: 8, d: 6, h: 62, sign: 'المخبز',
      wall: ['#ecd2a8', '#d2b07f', '#e0bd8e', '#bd9a6c'], roof: '#b5472f', chim: [[1.4, 1.4], [3, 1.4]],
      ins: [{ t: 'good', id: 'flour', n: 2 }, { t: 'egg', n: 2 }], out: { g: 'bread', n: 4 }, desc: 'يخبز طحين وبيض إلى خبز طازج' },
    { id: 'dairy',  name: 'مصنع الألبان', icon: '🧀', lvl: 6, cost: 4500, wcost: 400, cycle: 40, max: 3, x: 7, z: -31, w: 8, d: 6, h: 60, sign: 'مصنع الألبان',
      wall: ['#f1f3f2', '#cfd6d8', '#e4e9ea', '#b4bec2'], roof: '#4a7fb5', chim: [[6.4, 4.4]],
      ins: [{ t: 'milk', n: 3 }], out: { g: 'cheese', n: 2 }, desc: 'يحوّل الحليب إلى جبن' },
    { id: 'jam',    name: 'مصنع المربى', icon: '🍯', lvl: 8, cost: 7000, wcost: 600, cycle: 45, max: 3, x: 18, z: -31, w: 8, d: 6, h: 58, sign: 'مصنع المربى',
      wall: ['#f4c0c6', '#dc949e', '#e8a7b0', '#c07a86'], roof: '#7d3b52', chim: [[1.6, 4.4]],
      ins: [{ t: 'crop', id: 'strawb', n: 4 }], out: { g: 'jam', n: 3 }, desc: 'يطبخ الفراولة إلى مربى' }
  ];
  var BY = {}; FW.FACTORIES.forEach(function (f) { BY[f.id] = f; });
  FW.ACH.push({ id: 'made', icon: '🏭', name: 'صاحب المصانع', stat: 'made', base: 12, mult: 2.5, text: 'أنتج {n} من منتجات المصانع' });

  function fail(msg) { return { ok: false, msg: msg }; }
  function int(v, a, b) { v = Math.floor(+v); if (!isFinite(v)) v = a; return Math.max(a, Math.min(b, v)); }
  function outSum(g) { var s = 0, d = G.data; FW.FACTORIES.forEach(function (f) { if (f.out.g === g && d.fac[f.id]) s += d.fac[f.id].out; }); return s; }
  function have(i) {
    var d = G.data;
    if (i.t === 'crop') return d.crops[i.id] || 0;
    if (i.t === 'good') return (d.goods[i.id] || 0) + outSum(i.id);
    if (i.t === 'egg') return d.eggStock || 0;
    if (i.t === 'milk') return (d.milkStock || 0) + (d.milk2Stock || 0);
    return 0;
  }
  function take(i, n) {
    var d = G.data, t;
    if (i.t === 'crop') d.crops[i.id] -= n;
    else if (i.t === 'egg') d.eggStock -= n;
    else if (i.t === 'milk') { t = Math.min(n, d.milkStock || 0); d.milkStock -= t; d.milk2Stock -= (n - t); }
    else if (i.t === 'good') {
      t = Math.min(n, d.goods[i.id] || 0); d.goods[i.id] -= t; n -= t;
      FW.FACTORIES.forEach(function (f) { var fa = d.fac[f.id]; if (n > 0 && f.out.g === i.id && fa && fa.out > 0) { var k = Math.min(n, fa.out); fa.out -= k; n -= k; } });
    }
  }
  function canMake(f) { var m = 1e9; f.ins.forEach(function (i) { m = Math.min(m, Math.floor(have(i) / i.n)); }); return m; }

  var onew = G.newData;
  G.newData = function () {
    var d = onew();
    d.fac = {}; d.goods = { flour: 0, bread: 0, cheese: 0, jam: 0 }; d.stats.made = 0;
    return d;
  };
  var oload = G.load;
  G.load = function (now) {
    var d = oload(now), s = FW.Save.read();
    if (s && typeof s === 'object') {
      if (s.goods && typeof s.goods === 'object') Object.keys(d.goods).forEach(function (k) { d.goods[k] = int(s.goods[k], 0, 1e9); });
      if (s.fac && typeof s.fac === 'object') FW.FACTORIES.forEach(function (f) {
        var a = s.fac[f.id]; if (!a || typeof a !== 'object') return;
        d.fac[f.id] = { w: int(a.w, 0, f.max), prog: Math.max(0, +a.prog || 0), out: int(a.out, 0, CAP), t: +a.t || (now || Date.now()), run: false };
      });
    }
    G.data = d; facTick(now || Date.now()); G.dirty = false;
    return d;
  };

  function facTick(now) {
    var d = G.data; if (!d || !d.fac) return;
    FW.FACTORIES.forEach(function (f) {
      var fa = d.fac[f.id]; if (!fa) return;
      var dt = Math.max(0, Math.min((now - fa.t) / 1000, 6 * 3600)), can, room, n, was = fa.run;
      fa.t = now; can = canMake(f); room = Math.floor((CAP - fa.out) / f.out.n);
      fa.run = fa.w > 0 && can > 0 && room > 0;
      if (fa.run) {
        fa.prog += dt * fa.w;
        n = Math.min(Math.floor(fa.prog / f.cycle), can, room);
        if (n > 0) {
          f.ins.forEach(function (i) { take(i, n * i.n); });
          fa.out += n * f.out.n; fa.prog -= n * f.cycle;
          G.stat('made', n * f.out.n); G.addXp(n * (4 + f.lvl)); G.checkAch(); G.emit('fac');
        }
        if (fa.prog > f.cycle) fa.prog = f.cycle;
        fa.run = fa.w > 0 && canMake(f) > 0 && Math.floor((CAP - fa.out) / f.out.n) > 0;
      }
      if (was !== fa.run) G.emit('fac');
    });
  }
  var otick = G.tick;
  G.tick = function (now) { otick(now); facTick(now || Date.now()); };

  G.hireCost = function (f) { var fa = G.data.fac[f.id]; return f.wcost * ((fa ? fa.w : 0) + 1); };
  G.facBuild = function (id) {
    var f = BY[id], d = G.data; if (!f) return fail('مصنع غير معروف');
    if (d.fac[id]) return fail('بنيته من قبل');
    if (d.level < f.lvl) return fail('يفتح بالمستوى ' + f.lvl + ' 🔒');
    if (d.coins < f.cost) return fail('عملاتك ما تكفي (' + f.cost + ' 🪙)');
    d.coins -= f.cost; d.fac[id] = { w: 0, prog: 0, out: 0, t: Date.now(), run: false };
    G.emit('inv'); G.emit('facbuilt'); G.addXp(40 + 10 * f.lvl); G.checkAch();
    return { ok: true, msg: 'تم بناء ' + f.name + ' 🏗️ — وظّف عمال حتى يشتغل' };
  };
  G.facHire = function (id) {
    var f = BY[id], d = G.data, fa = d.fac[id]; if (!f || !fa) return fail('ابنِ المصنع أولاً');
    if (fa.w >= f.max) return fail('وصلت للحد الأقصى من العمال');
    var c = G.hireCost(f); if (d.coins < c) return fail('عملاتك ما تكفي (' + c + ' 🪙)');
    d.coins -= c; fa.w++; fa.t = Date.now();
    G.emit('inv'); G.emit('fac'); facTick(Date.now());
    return { ok: true, msg: '👷 تم توظيف عامل في ' + f.name };
  };
  G.facCollect = function (id) {
    var f = BY[id], d = G.data, fa = d.fac[id]; if (!f || !fa || fa.out <= 0) return fail('ماكو شي تجمعه');
    var n = fa.out, g = FW.GOODS[f.out.g]; d.goods[g.id] += n; fa.out = 0;
    G.emit('inv'); G.emit('fac'); G.addXp(n); 
    return { ok: true, msg: 'جمعت ' + n + ' ' + g.icon };
  };
  G.sellGood = function (id) {
    var d = G.data, g = FW.GOODS[id], n = g && d.goods[id]; if (!n) return fail('ماكو شي تبيعه');
    var gain = n * g.price; d.goods[id] = 0; d.coins += gain; G.stat('earned', gain); G.addXp(Math.floor(gain / 30));
    G.emit('inv'); G.checkAch();
    return { ok: true, msg: 'بعت ' + n + ' ' + g.icon + ' بـ ' + gain + ' 🪙' };
  };

  /* الشاحنة تحمل المنتجات الجاهزة (غير المواد الأولية مثل الطحين) */
  var ocargo = G.cargo;
  G.cargo = function () {
    var r = ocargo(), d = G.data;
    Object.keys(FW.GOODS).forEach(function (k) {
      var g = FW.GOODS[k], n = g.ingredient ? 0 : (d.goods[k] || 0) + outSum(k);
      if (n > 0) { r.items.push({ icon: g.icon, name: g.name, n: n, price: g.price }); r.count += n; r.base += n * g.price; }
    });
    r.value = Math.floor(r.base * G.truckMult());
    return r;
  };
  G.on(function (type, p) {   // بعد التحميل تفرغ المنتجات من المخزن والمصانع
    if (type === 'truck' && p && p.loaded && G.data.fac) {
      Object.keys(FW.GOODS).forEach(function (k) { if (!FW.GOODS[k].ingredient) G.data.goods[k] = 0; });
      FW.FACTORIES.forEach(function (f) { var fa = G.data.fac[f.id]; if (fa && !FW.GOODS[f.out.g].ingredient) fa.out = 0; });
      G.emit('fac'); G.emit('inv');
    }
  });

  FW.Factory = {
    cap: CAP,
    at: function (x, z) {       // نقرة على المصنع (مع هامش للجزء العالي من المبنى)
      for (var i = 0; i < FW.FACTORIES.length; i++) { var f = FW.FACTORIES[i];
        if (x >= f.x - 3 && x < f.x + f.w && z >= f.z - 3 && z < f.z + f.d + 1) return f; }
      return null;
    },
    act: function (a, id) {
      if (a === 'facbuild') return G.facBuild(id);
      if (a === 'fachire') return G.facHire(id);
      if (a === 'faccollect') return G.facCollect(id);
      if (a === 'sellgood') return G.sellGood(id);
      return null;
    },
    html: function () {
      var d = G.data;
      return '<p class="hint">🏭 المصانع بالساحة شمال المزرعة. كل مصنع يحتاج عمال حتى يشتغل، ومنتجاته الجاهزة تحملها الشاحنة وتبيعها بسعر أعلى.</p>' +
        FW.FACTORIES.map(function (f) {
          var fa = d.fac[f.id], g = FW.GOODS[f.out.g], ins = f.ins.map(function (i) {
            var ic = i.t === 'crop' ? CR[i.id].icon : i.t === 'good' ? FW.GOODS[i.id].icon : i.t === 'egg' ? '🥚' : '🥛';
            return i.n + ' ' + ic + ' <small>(عندك ' + have(i) + ')</small>';
          }).join(' + ');
          var h = '<div class="row seedrow facrow"><div class="top"><div class="ic">' + f.icon + '</div><div class="info"><b>' + f.name + '</b><small>' + f.desc +
            '</small><small>' + ins + ' ⟵ ' + f.out.n + ' ' + g.icon + ' كل ' + f.cycle + ' ث (لكل عامل) • سعر ' + g.icon + ' = ' + g.price + ' 🪙</small></div></div>';
          if (!fa) {
            var lock = d.level < f.lvl;
            h += '<button class="btn wide gold" data-act="facbuild" data-id="' + f.id + '"' + (lock || d.coins < f.cost ? ' disabled' : '') + '>' +
              (lock ? '🔒 يفتح بالمستوى ' + f.lvl : '🏗️ بناء ‎' + f.cost + ' 🪙') + '</button></div>';
            return h;
          }
          var st = !fa.w ? '👷 بلا عمال — وظّف عامل' : fa.run ? '✅ يشتغل الآن' : fa.out >= CAP ? '📦 المخزن ممتلئ — اجمع المنتجات' : '⛔ ينتظر المواد الأولية';
          h += '<small class="facst"><b>' + st + '</b> • العمال ' + fa.w + ' / ' + f.max + ' • جاهز: ' + fa.out + ' ' + g.icon + '</small>' +
            '<div class="pbar"><i style="width:' + Math.min(100, fa.prog / f.cycle * 100).toFixed(0) + '%"></i></div><div class="buyctl">' +
            '<button class="btn" data-act="fachire" data-id="' + f.id + '"' + (fa.w >= f.max || d.coins < G.hireCost(f) ? ' disabled' : '') + '>' +
            (fa.w >= f.max ? '👷 العمال مكتمل' : '👷 توظيف ‎' + G.hireCost(f) + ' 🪙') + '</button>' +
            '<button class="btn gold" data-act="faccollect" data-id="' + f.id + '"' + (fa.out ? '' : ' disabled') + '>📦 جمع ‎' + fa.out + '</button></div></div>';
          return h;
        }).join('');
    },
    goodsRows: function () {
      var d = G.data;
      return Object.keys(FW.GOODS).map(function (k) {
        var g = FW.GOODS[k], n = d.goods[k] || 0;
        return '<div class="row"><div class="ic">' + g.icon + '</div><div class="info"><b>' + g.name + '</b><small>عندك ' + n + ' • سعر الوحدة ' + g.price + ' 🪙' +
          (g.ingredient ? ' • مادة أولية للمخبز' : '') + '</small></div><button class="btn gold" ' + (n ? '' : 'disabled ') + 'data-act="sellgood" data-id="' + k + '">بيع الكل ‎' + n * g.price + '🪙</button></div>';
      }).join('');
    }
  };
})();
