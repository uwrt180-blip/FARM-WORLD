/* التقدّم: مستويات لانهائية + خبرة + إنجازات + شاحنة بيع (بدون أي اعتماد على الرسم) */
(function () {
  var FW = window.FW, G = FW.Game, C = FW.CONFIG, CR = FW.CROPS, T = C.TRUCK;
  function fail(msg) { return { ok: false, msg: msg }; }

  /* ---------- الخبرة والمستويات (لا نهاية للمستويات) ---------- */
  FW.CROP_XP = { wheat: 2, barley: 2, corn: 3, fava: 3, strawb: 4, melon: 6 };
  G.xpNeed = function (lv) { return Math.round(120 + 70 * lv + 22 * lv * lv); };   // مستويات بطيئة (أبطأ ~4 مرات من قبل)        // خبرة الانتقال من المستوى lv إلى lv+1
  G.levelReward = function (lv) { return 30 + 20 * lv; };                  // عملات عند الوصول للمستوى lv

  /* ---------- الإنجازات: كل إنجاز له درجات لا نهائية (الهدف يكبر والجائزة تكبر) ---------- */
  FW.ACH = [
    { id: 'harvest', icon: '🧺', name: 'الحصّاد',    stat: 'harvested', base: 15,  mult: 2.5, text: 'احصد {n} محصول' },
    { id: 'plant',   icon: '🌱', name: 'الزارع',     stat: 'planted',   base: 25,  mult: 2.5, text: 'ازرع {n} بذرة' },
    { id: 'water',   icon: '💧', name: 'السقّاء',    stat: 'watered',   base: 25,  mult: 2.5, text: 'اسقِ {n} مرة' },
    { id: 'hoe',     icon: '⛏️', name: 'الحرّاث',    stat: 'hoed',      base: 50,  mult: 2.5, text: 'احرث {n} مربع' },
    { id: 'goods',   icon: '🥚', name: 'مربّي الحيوانات', stat: 'goods', base: 20, mult: 2.5, text: 'اجمع {n} من منتجات الحيوانات' },
    { id: 'earn',    icon: '💰', name: 'التاجر',     stat: 'earned',    base: 500, mult: 3,   text: 'اكسب {n} 🪙 من البيع' },
    { id: 'trips',   icon: '🚚', name: 'سائق الشاحنة', stat: 'trips',   base: 3,   mult: 2,   text: 'خلّي الشاحنة تكمل {n} رحلة' },
    { id: 'animals', icon: '🐄', name: 'صاحب الحظائر', stat: 'animals', base: 2,  mult: 2.2, text: 'اشترِ {n} حيوان' },
    { id: 'land',    icon: '🗺️', name: 'مالك الأراضي', stat: 'lands',  fixed: [1, 3, 6, 8], text: 'اشترِ {n} أرض' },
    { id: 'level',   icon: '🏅', name: 'الأسطورة',   stat: 'level',     step: 5,   text: 'صل للمستوى {n}' }
  ];
  function niceNum(v) {
    if (v < 10) return Math.max(1, Math.round(v));
    var step = Math.pow(10, Math.floor(Math.log(v) / Math.LN10) - 1) * 5;
    return Math.max(1, Math.round(v / step) * step);
  }
  G.achTarget = function (a, tier) {                       // null = الإنجاز مكتمل (للإنجازات المحدودة فقط)
    if (a.fixed) return tier < a.fixed.length ? a.fixed[tier] : null;
    if (a.step) return a.step * (tier + 1);
    return niceNum(a.base * Math.pow(a.mult, tier));
  };
  G.achReward = function (tier) { return { coins: Math.round(40 * Math.pow(1.45, tier)), xp: 15 + 20 * tier }; };
  G.statOf = function (a) { return a.stat === 'level' ? G.data.level : (G.data.stats[a.stat] || 0); };
  G.stat = function (k, n) { var s = G.data.stats; s[k] = (s[k] || 0) + (n === undefined ? 1 : n); };

  var checking = false, pendingXp = 0;
  G.checkAch = function () {
    var d = G.data; if (!d || checking) return; checking = true;
    var got = false;
    try {
      FW.ACH.forEach(function (a) {
        var tier = d.ach[a.id] || 0, tg, guard = 0;
        while ((tg = G.achTarget(a, tier)) !== null && G.statOf(a) >= tg && guard++ < 500) {
          var rw = G.achReward(tier); d.coins += rw.coins; pendingXp += rw.xp; tier++; d.ach[a.id] = tier; got = true;
          G.emit('ach', { id: a.id, icon: a.icon, name: a.name, tier: tier, reward: rw.coins, xp: rw.xp, target: tg });
        }
      });
    } finally { checking = false; }
    if (got) G.emit('inv');
    if (pendingXp) { var x = pendingXp; pendingXp = 0; G.addXp(x); }
  };
  G.addXp = function (n) {
    var d = G.data; if (!d || !(n > 0)) return;
    d.xp += Math.floor(n); var up = false, guard = 0, need, rw;
    while (d.xp >= (need = G.xpNeed(d.level)) && guard++ < 1000) {
      d.xp -= need; d.level++; rw = G.levelReward(d.level); d.coins += rw; up = true;
      G.emit('levelup', { level: d.level, reward: rw });
    }
    G.emit('xp');
    if (up) { G.emit('inv'); G.checkAch(); }
  };
  G.levelInfo = function () { var d = G.data, need = G.xpNeed(d.level); return { level: d.level, xp: d.xp, need: need, pct: Math.min(1, d.xp / need) }; };

  /* ---------- الحفظ والتحميل (نمدد الدوال الأصلية بدل تعديلها) ---------- */
  var origNew = G.newData;
  G.newData = function () {
    var d = origNew();
    d.level = 1; d.xp = 0; d.ach = {};
    d.stats = { planted: 0, watered: 0, hoed: 0, harvested: 0, goods: 0, earned: 0, trips: 0, animals: 0, lands: 0 };
    d.truck = { st: 'idle', t0: 0, t1: 0, n: 0, dur: T.TRIP, loaded: false, value: 0, items: 0, auto: true, end: Date.now() };
    return d;
  };
  function num(v, def) { v = +v; return isFinite(v) ? v : def; }
  var origLoad = G.load;
  G.load = function (now) {
    var d = origLoad(now), s = FW.Save.read(), k;
    if (s && typeof s === 'object') {
      d.level = Math.max(1, Math.floor(num(s.level, 1)));
      d.xp = Math.max(0, Math.floor(num(s.xp, 0)));
      while (d.xp >= G.xpNeed(d.level)) { d.xp -= G.xpNeed(d.level); d.level++; }   // حماية من حفظ تالف
      if (s.stats && typeof s.stats === 'object') for (k in d.stats) d.stats[k] = Math.max(0, Math.floor(num(s.stats[k], 0)));
      if (s.ach && typeof s.ach === 'object') FW.ACH.forEach(function (a) { d.ach[a.id] = Math.max(0, Math.floor(num(s.ach[a.id], 0))); });
      var t = s.truck;
      if (t && typeof t === 'object') {
        var tr = d.truck;
        tr.st = ['idle', 'trip', 'parked', 'leave'].indexOf(t.st) >= 0 ? t.st : 'idle';
        tr.t0 = num(t.t0, 0); tr.t1 = num(t.t1, 0); tr.n = Math.max(0, Math.floor(num(t.n, 0)));
        tr.dur = Math.max(T.TRIP_MIN, Math.min(T.TRIP, num(t.dur, T.TRIP)));
        tr.loaded = !!t.loaded; tr.value = Math.max(0, Math.floor(num(t.value, 0))); tr.items = Math.max(0, Math.floor(num(t.items, 0)));
        tr.auto = t.auto !== false; tr.end = num(t.end, Date.now());
        if (tr.st === 'parked' && tr.value <= 0) tr.st = 'idle';
      }
    }
    G.data = d; truckTick(now || Date.now()); G.dirty = false;
    return d;
  };

  /* ---------- ربط الخبرة والإحصائيات بالإجراءات الموجودة ---------- */
  function wrap(name, before, after) {
    var orig = G[name];
    G[name] = function () {
      var ctx = before ? before(arguments) : null, r = orig.apply(G, arguments);
      if (r && r.ok) { try { after(r, arguments, ctx); } catch (e) { console.error(e); } }
      return r;
    };
  }
  wrap('apply', null, function (r, a) {
    var tool = a[0];
    if (tool === 'plant') { G.stat('planted'); G.addXp(1); }
    else if (tool === 'water') { G.stat('watered'); G.addXp(1); }
    else if (tool === 'hoe') G.stat('hoed');
    else if (tool === 'harvest') { G.stat('harvested'); G.addXp(FW.CROP_XP[r.harvested] || 2); }
    else return;
    G.checkAch();
  });
  function goods(n) { if (n > 0) { G.stat('goods', n); G.addXp(n); G.checkAch(); } }
  wrap('collectEggs', null, function (r) { goods(r.n); });
  wrap('collectMilk', null, function (r) { goods(r.n); });
  wrap('collectMilk2', null, function (r) { goods(r.n); });
  wrap('collectProd3', function () { var c = G.data.coop3; return c.wool + c.oeggs; }, function (r, a, n) { goods(n); });
  ['sell', 'sellEggs', 'sellMilk', 'sellMilk2', 'sellProd3'].forEach(function (name) {
    wrap(name, function () { return G.data.coins; }, function (r, a, c0) {
      var gain = G.data.coins - c0; if (gain <= 0) return;
      G.stat('earned', gain); G.addXp(Math.floor(gain / 30)); G.checkAch();
    });
  });
  wrap('buyChunk', null, function () { G.stat('lands'); G.addXp(60); G.checkAch(); });
  ['buyHen', 'buyGoat', 'buyCow', 'buyBuff', 'buySheep', 'buyOstrich'].forEach(function (name) {
    wrap(name, null, function () { G.stat('animals'); G.addXp(15); G.checkAch(); });
  });

  /* ---------- الشاحنة ---------- */
  G.truckMult = function () { return Math.min(T.BONUS_MAX, T.BONUS + T.BONUS_LVL * (G.data.level - 1)); };
  G.tripMs = function () { return Math.max(T.TRIP_MIN, T.TRIP - T.TRIP_LVL * (G.data.level - 1)); };
  G.cargo = function () {      // كل شيء جاهز للبيع: مخزن اللاعب + ما تجمّع بالحظائر
    var d = G.data, items = [], count = 0, base = 0, animal = 0;
    function add(icon, name, n, price, isAnimal) {
      if (n > 0) { items.push({ icon: icon, name: name, n: n, price: price }); count += n; base += n * price; if (isAnimal) animal += n; }
    }
    FW.CROP_ORDER.forEach(function (id) { add(CR[id].icon, CR[id].name, d.crops[id] || 0, CR[id].price, false); });
    add('🥚', 'بيض', d.eggStock + d.coop.eggs, C.EGG_PRICE, true);
    add('🥛', 'حليب الماعز', d.milkStock + d.coop.milk, C.MILK_PRICE, true);
    add('🥛', 'حليب البقر والجاموس', d.milk2Stock + d.coop2.milk, C.MILK2_PRICE, true);
    add('🧶', 'صوف', d.stock3.wool + d.coop3.wool, C.WOOL_PRICE, true);
    add('🥚', 'بيض النعام', d.stock3.oeggs + d.coop3.oeggs, C.OEGG_PRICE, true);
    return { items: items, count: count, animal: animal, base: base, value: Math.floor(base * G.truckMult()) };
  };
  G.callTruck = function (now) {
    now = now || Date.now();
    var d = G.data, tr = d.truck;
    if (tr.st !== 'idle') return fail('الشاحنة مشغولة 🚚');
    if (G.cargo().count <= 0) return fail('ماكو منتجات تحملها الشاحنة');
    tr.st = 'trip'; tr.t0 = now; tr.n++; tr.dur = G.tripMs(); tr.loaded = false; tr.value = 0; tr.items = 0;
    G.emit('truck');
    return { ok: true, msg: 'الشاحنة بالطريق إلك 🚚' };
  };
  function truckLoad() {
    var d = G.data, tr = d.truck, cg = G.cargo();
    FW.CROP_ORDER.forEach(function (id) { d.crops[id] = 0; });
    d.eggStock = 0; d.coop.eggs = 0; d.milkStock = 0; d.coop.milk = 0; d.milk2Stock = 0; d.coop2.milk = 0;
    d.stock3.wool = 0; d.stock3.oeggs = 0; d.coop3.wool = 0; d.coop3.oeggs = 0;
    tr.loaded = true; tr.value = cg.value; tr.items = cg.count;
    G.emit('inv'); G.emit('truck', { loaded: true });
    goods(cg.animal);
  }
  G.truckCollect = function (now) {
    now = now || Date.now();
    var d = G.data, tr = d.truck;
    if (tr.st !== 'parked' || !(tr.value > 0)) return fail('ماكو عملات تستلمها');
    var v = tr.value, xp = 5 + Math.floor(v / 40);
    d.coins += v; G.stat('earned', v); G.stat('trips');
    tr.value = 0; tr.items = 0; tr.st = 'leave'; tr.t1 = now;
    G.emit('inv'); G.emit('truck');
    G.addXp(xp); G.checkAch();
    return { ok: true, msg: '💰 +' + v + ' 🪙' };
  };
  G.setTruckAuto = function (v) { G.data.truck.auto = !!v; G.emit('truck'); };
  function truckTick(now) {
    var d = G.data; if (!d || !d.truck) return;
    var tr = d.truck, e;
    if (tr.st === 'trip') {
      e = now - tr.t0;
      if (!tr.loaded && e >= T.ARR + T.LOAD) truckLoad();
      if (e >= tr.dur) {
        if (tr.value > 0) { tr.st = 'parked'; tr.t1 = now; G.emit('truck'); G.emit('truckback', { value: tr.value }); }
        else { tr.st = 'idle'; tr.end = now; G.emit('truck'); }
      }
    }
    if (tr.st === 'parked' && d.auto) G.truckCollect(now);                 // المزارع الآلي يستلم العملات بنفسه
    if (tr.st === 'leave' && now - tr.t1 >= T.LEAVE) { tr.st = 'idle'; tr.end = now; G.emit('truck'); }
    if (tr.st === 'idle' && tr.auto && now - tr.end >= T.AUTO_EVERY && G.cargo().count >= T.AUTO_MIN) G.callTruck(now);
  }
  var origTick = G.tick;
  G.tick = function (now) { origTick(now); truckTick(now); };
  G.truckTick = truckTick;
})();
