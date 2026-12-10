/* الملاهي: بوابة + ألعاب كبيرة (مرجوحة، دوّامة، عجلة، أفعوانية…) + ألعاب حظ ومهارة + أكشاك مأكولات
   الاقتصاد واقعي: تكاليف بناء عالية، تذاكر، رسم دخول، رواتب وصيانة تُخصم من الإيراد، وصندوق إيرادات تستلمه */
(function () {
  var FW = window.FW, G = FW.Game;
  var MAXLV = 5, ADS_MAX = 5, AVG_RIDES = 3, BOX_MIN = 240, BOX_MIN_CAP = 3000;
  var LOT = { x0: -57.5, z0: -9.5, x1: -20.5, z1: 16.5 };   // أرض الملاهي: غرب سكة القطار، تحت الشارع العام
  var OFF = { x: -43, z: -41 };   // إزاحة الملاهي عن موضعها القديم (كل إحداثيات المنشآت أدناه مكتوبة بالموضع القديم)

  FW.fmt = function (n) { return Math.round(n).toLocaleString('en-US'); };
  var fmt = FW.fmt;

  // ppl: عدد الزبائن بالدقيقة (مستوى 1) | price: سعر التذكرة | up: رواتب وصيانة بالدقيقة | fee: رسم الدخول
  var ITEMS = [
    { id: 'gate', kind: 'gate', name: 'بوابة الملاهي', icon: '🎟️', lvl: 3, cost: 2500, fee: 4, up: 10, x: 5.5, z: 32.4, r: 3,
      desc: 'شباك التذاكر والبوابة الرئيسية — بدونها ما يدخل أحد' },
    { id: 'swing',    kind: 'ride', name: 'المرجوحة',        icon: '🪑', lvl: 3,  cost: 3500,   ppl: 10, price: 6,  up: 6,   x: -10,  z: 37,   r: 2.6, desc: 'مراجيح هوائية للصغار والكبار' },
    { id: 'carousel', kind: 'ride', name: 'دوّامة الخيل',     icon: '🎠', lvl: 4,  cost: 9000,   ppl: 16, price: 8,  up: 14,  x: -3,   z: 37,   r: 2.8, desc: 'خيول دوّارة بأضواء وموسيقى' },
    { id: 'bumper',   kind: 'ride', name: 'سيارات التصادم',   icon: '🚗', lvl: 5,  cost: 18000,  ppl: 18, price: 12, up: 24,  x: -10,  z: 46,   r: 3,   desc: 'ساحة كهربائية تتصادم بيها السيارات' },
    { id: 'pirate',   kind: 'ride', name: 'سفينة القراصنة',   icon: '🏴‍☠️', lvl: 7,  cost: 55000,  ppl: 22, price: 22, up: 45,  x: 12.5, z: 46.5, r: 3.4, desc: 'سفينة عملاقة تتأرجح بقوة' },
    { id: 'ferris',   kind: 'ride', name: 'العجلة الدوّارة',  icon: '🎡', lvl: 9,  cost: 110000, ppl: 32, price: 28, up: 70,  x: 19.5, z: 46.5, r: 3,   desc: 'عجلة عالية تشوف منها المزرعة كلها' },
    { id: 'haunted',  kind: 'ride', name: 'بيت الرعب',        icon: '👻', lvl: 8,  cost: 150000, ppl: 24, price: 42, up: 90, x: -3,   z: 46,   r: 2.4, desc: 'أشباح وظلام وصرخات' },
    { id: 'drop',     kind: 'ride', name: 'برج السقوط الحر',  icon: '🗼', lvl: 10, cost: 260000, ppl: 24, price: 72, up: 150, x: -10,  z: 52.5, r: 1.6, desc: 'يصعد للسماء ثم يسقط فجأة' },
    { id: 'coaster',  kind: 'ride', name: 'الأفعوانية',       icon: '🎢', lvl: 12, cost: 500000, ppl: 40, price: 85, up: 240, x: 7,    z: 53.5, r: 8,   desc: 'أكبر لعبة بالملاهي: منحدرات وانعطافات' },
    { id: 'ring',     kind: 'game', name: 'رمي الحلقات',      icon: '🎯', lvl: 4,  cost: 4500,   ppl: 8,  price: 10, up: 5,   x: 10.5, z: 39.5, r: 1.3, desc: 'ارمِ الحلقة على الزجاجة واربح هدية' },
    { id: 'balloons', kind: 'game', name: 'رماية البالونات',  icon: '🎈', lvl: 6,  cost: 7500,   ppl: 9,  price: 14, up: 8,   x: 14,   z: 39.5, r: 1.3, desc: 'فرقع البالونات بالسهام' },
    { id: 'fishing',  kind: 'game', name: 'صيد الأسماك',      icon: '🎣', lvl: 7,  cost: 11000,  ppl: 12, price: 15, up: 12,  x: 17.5, z: 39.5, r: 1.3, desc: 'اصطد سمكة بالصنارة واكسب جائزة' },
    { id: 'lucky',    kind: 'game', name: 'عجلة الحظ',        icon: '🎰', lvl: 8,  cost: 20000,  ppl: 15, price: 25, up: 20,  x: 21,   z: 39.5, r: 1.3, desc: 'لف العجلة وجرّب حظك' },
    { id: 'popcorn',  kind: 'food', name: 'عربة الفشار',      icon: '🍿', lvl: 3,  cost: 3000,   ppl: 14, price: 5,  up: 5,   x: 10.5, z: 35,   r: 1.3, desc: 'فشار طازج بالزبدة' },
    { id: 'cotton',   kind: 'food', name: 'غزل البنات',       icon: '🍭', lvl: 5,  cost: 5000,   ppl: 12, price: 8,  up: 7,   x: 14,   z: 35,   r: 1.3, desc: 'حلوى ملونة خفيفة' },
    { id: 'icecream', kind: 'food', name: 'محل الآيس كريم',   icon: '🍦', lvl: 6,  cost: 8000,   ppl: 16, price: 10, up: 11,  x: 17.5, z: 35,   r: 1.3, desc: 'آيس كريم بارد بكل النكهات' }
  ];
  var BY = {}; ITEMS.forEach(function (i) { i.x += OFF.x; i.z += OFF.z; BY[i.id] = i; });
  var SECTIONS = [['ride', '🎢 الألعاب الكبيرة'], ['game', '🎯 ألعاب الحظ والمهارة'], ['food', '🍿 المأكولات']];

  FW.ACH.push({ id: 'park', icon: '🎡', name: 'صاحب الملاهي', stat: 'parkbuilt', fixed: [1, 3, 6, 10, 16], text: 'ابنِ {n} من منشآت الملاهي' });

  function fail(msg) { return { ok: false, msg: msg }; }
  function int(v, a, b) { v = Math.floor(+v); if (!isFinite(v)) v = a; return Math.max(a, Math.min(b, v)); }
  function lv(id) { var p = G.data && G.data.park; return (p && p.lv[id]) || 0; }
  function mult(L) { return 1 + 0.7 * (L - 1); }          // مضاعف الدخل لكل مستوى
  function upMult(L) { return 1 + 0.4 * (L - 1); }        // مضاعف المصاريف لكل مستوى
  function adsMult() { return 1 + 0.12 * (G.data.park.ads || 0); }
  function adsCost(n) { return Math.round(6000 * Math.pow(2.2, n) / 500) * 500; }
  function upCost(it, L) { return Math.round(it.cost * 0.6 * L / 100) * 100; }

  /* صافي إيرادات الملاهي في الدقيقة */
  function stats() {
    var p = G.data.park, g = lv('gate'), am = adsMult(), n = 0, lvSum = 0, vis = 0, rev = 0, up = 0, s, st = 0;
    if (!g) return { open: false, n: 0, vis: 0, rev: 0, up: 0, net: 0, cap: BOX_MIN_CAP, stars: 0 };
    ITEMS.forEach(function (it) {
      var L = lv(it.id); if (!L || it.kind === 'gate') return;
      var u = it.ppl * mult(L) * am; n++; lvSum += L - 1; vis += u / AVG_RIDES; rev += u * it.price; up += it.up * upMult(L);
    });
    rev += vis * BY.gate.fee * mult(g); up += BY.gate.up * upMult(g);
    s = n + lvSum / 2; st = n ? Math.min(5, 1 + Math.floor(s / 3.5)) : 0;
    var net = Math.max(0, rev - up);
    return { open: true, n: n, vis: vis, rev: rev, up: up, net: net, cap: Math.max(BOX_MIN_CAP, Math.round(net * BOX_MIN)), stars: st };
  }

  var onew = G.newData;
  G.newData = function () {
    var d = onew();
    d.park = { lv: {}, ads: 0, box: 0, vis: 0, t: Date.now() }; d.stats.parkbuilt = 0;
    return d;
  };
  var oload = G.load;
  G.load = function (now) {
    var d = oload(now), s = FW.Save.read(), pk = d.park, q;
    if (s && typeof s === 'object' && s.park && typeof s.park === 'object') {
      q = s.park;
      if (q.lv && typeof q.lv === 'object') ITEMS.forEach(function (it) { var L = int(q.lv[it.id], 0, MAXLV); if (L > 0) pk.lv[it.id] = L; });
      if (!pk.lv.gate) pk.lv = {};   // لا ألعاب بدون بوابة
      pk.ads = int(q.ads, 0, ADS_MAX); pk.box = Math.max(0, +q.box || 0); pk.vis = Math.max(0, +q.vis || 0); pk.t = +q.t || (now || Date.now());
    }
    G.data = d; parkTick(now || Date.now()); G.dirty = false;
    return d;
  };

  function parkTick(now) {
    var d = G.data, p = d && d.park; if (!p) return;
    var dt = Math.max(0, Math.min((now - p.t) / 60000, 360));   // بالدقائق (حد أقصى 6 ساعات غياب)
    p.t = now;
    if (!lv('gate')) return;
    var s = stats();
    if (dt > 0 && s.net > 0) { p.box = Math.min(s.cap, p.box + s.net * dt); p.vis += s.vis * dt; }
    else if (p.box > s.cap) p.box = s.cap;
  }
  var otick = G.tick;
  G.tick = function (now) { otick(now); parkTick(now || Date.now()); };

  G.parkStats = stats;
  G.parkBuild = function (id) {
    var it = BY[id], d = G.data, p = d.park; if (!it) return fail('منشأة غير معروفة');
    if (lv(id)) return fail('بنيتها من قبل');
    if (id !== 'gate' && !lv('gate')) return fail('ابنِ بوابة الملاهي أولاً 🎟️');
    if (d.level < it.lvl) return fail('تفتح بالمستوى ' + it.lvl + ' 🔒');
    if (d.coins < it.cost) return fail('تحتاج ' + fmt(it.cost) + ' 🪙');
    parkTick(Date.now());
    d.coins -= it.cost; p.lv[id] = 1; G.stat('parkbuilt');
    G.emit('inv'); G.emit('park'); G.addXp(Math.min(900, 30 + Math.round(it.cost / 150))); G.checkAch();
    return { ok: true, msg: id === 'gate' ? 'افتتحت الملاهي 🎉 ابنِ الألعاب لجذب الزوار' : 'تم بناء ' + it.name + ' ' + it.icon };
  };
  G.parkUpgrade = function (id) {
    var it = BY[id], d = G.data, p = d.park, L = lv(id); if (!it || !L) return fail('ابنِها أولاً');
    if (L >= MAXLV) return fail('وصلت لأقصى مستوى ⭐');
    var c = upCost(it, L); if (d.coins < c) return fail('تحتاج ' + fmt(c) + ' 🪙');
    parkTick(Date.now());
    d.coins -= c; p.lv[id] = L + 1; G.emit('inv'); G.emit('park'); G.addXp(20 + L * 15);
    return { ok: true, msg: 'تمت ترقية ' + it.name + ' للمستوى ' + (L + 1) + ' ⭐' };
  };
  G.parkAds = function () {
    var d = G.data, p = d.park; if (!lv('gate')) return fail('ابنِ بوابة الملاهي أولاً 🎟️');
    if (p.ads >= ADS_MAX) return fail('الحملة الإعلانية وصلت للحد الأقصى 📢');
    var c = adsCost(p.ads); if (d.coins < c) return fail('تحتاج ' + fmt(c) + ' 🪙');
    parkTick(Date.now());
    d.coins -= c; p.ads++; G.emit('inv'); G.emit('park'); G.addXp(30);
    return { ok: true, msg: 'حملة إعلانية جديدة 📢 الزوار +12%' };
  };
  G.parkCollect = function () {
    var d = G.data, p = d.park; parkTick(Date.now());
    var n = Math.floor(p.box); if (n < 1) return fail('صندوق الملاهي فارغ');
    p.box -= n; d.coins += n; G.stat('earned', n);
    G.emit('inv'); G.emit('park'); G.addXp(Math.floor(n / 80)); G.checkAch();
    return { ok: true, msg: 'استلمت ' + fmt(n) + ' 🪙 من الملاهي 🎡' };
  };

  function costLine(it, L) {
    var m = mult(L) * adsMult(), um = upMult(L);
    if (it.kind === 'gate') return 'رسم الدخول ' + fmt(it.fee * mult(L)) + ' 🪙 للزائر • رواتب وصيانة ' + fmt(it.up * um) + ' 🪙/د';
    var u = it.ppl * m;
    return fmt(u) + ' زبون/د • التذكرة ' + it.price + ' 🪙 • دخل ' + fmt(u * it.price) + ' 🪙/د • مصاريف ' + fmt(it.up * um) + ' 🪙/د';
  }
  function itemRow(it) {
    var d = G.data, L = lv(it.id), h;
    h = '<div class="row seedrow facrow"><div class="top"><div class="ic">' + it.icon + '</div><div class="info"><b>' + it.name +
      (L ? ' <span class="tier">المستوى ' + L + '</span>' : '') + '</b><small>' + it.desc + '</small><small>' + costLine(it, L || 1) + '</small></div></div>';
    if (!L) {
      var lock = d.level < it.lvl ? '🔒 تفتح بالمستوى ' + it.lvl : (it.id !== 'gate' && !lv('gate') ? '🔒 ابنِ البوابة أولاً' : '');
      return h + '<button class="btn wide gold" data-act="parkbuild" data-id="' + it.id + '"' + (lock || d.coins < it.cost ? ' disabled' : '') + '>' +
        (lock || '🏗️ بناء ‎' + fmt(it.cost) + ' 🪙') + '</button></div>';
    }
    var c = upCost(it, L);
    return h + '<div class="pbar"><i style="width:' + (L / MAXLV * 100) + '%"></i></div><div class="buyctl"><button class="btn gold" data-act="parkup" data-id="' + it.id + '"' +
      (L >= MAXLV || d.coins < c ? ' disabled' : '') + '>' + (L >= MAXLV ? '⭐ أقصى مستوى' : '⬆️ ترقية ‎' + fmt(c) + ' 🪙') + '</button></div></div>';
  }
  function html() {
    var d = G.data, p = d.park, s = stats(), g = lv('gate'), box = Math.floor(p.box), h;
    h = '<p class="hint">🎡 الملاهي غرب المزرعة (ورا سكة القطار). ابنِ البوابة ثم الألعاب: الزوار يدخلون ويدفعون رسم دخول وتذاكر، ويُخصم من الإيراد رواتب العمال وصيانة الألعاب، والباقي صافي ربحك.</p>';
    h += '<div class="row seedrow facrow parkhead"><div class="top"><div class="ic">🎡</div><div class="info"><b>ملاهي عالم المزارع ' +
      (s.stars ? '<span class="tier">' + new Array(s.stars + 1).join('★') + '</span>' : '') + '</b><small>' +
      (g ? 'تقييم الملاهي حسب عدد الألعاب ومستوياتها' : 'لسا ما افتتحت — ابنِ بوابة الملاهي من الأسفل') + '</small></div></div>';
    if (g) {
      h += '<small class="facst">👥 الزوار: <b>' + fmt(s.vis) + '</b>/د • 💵 الإيراد: <b>' + fmt(s.rev) + '</b> 🪙/د</small>' +
        '<small class="facst">🧾 رواتب وصيانة: <b>' + fmt(s.up) + '</b> 🪙/د • 📈 صافي الربح: <b>' + fmt(s.net) + '</b> 🪙/د (<b>' + fmt(s.net * 60) + '</b> بالساعة)</small>' +
        '<small class="facst">🏦 صندوق الإيرادات: <b id="parkBoxVal">' + fmt(box) + '</b> / ' + fmt(s.cap) + ' 🪙 <span id="parkFull">' + (box >= s.cap ? '— ممتلئ! استلم' : '') + '</span></small>' +
        '<div class="pbar"><i id="parkBoxBar" style="width:' + Math.min(100, p.box / s.cap * 100).toFixed(1) + '%"></i></div>' +
        '<div class="buyctl"><button class="btn gold" id="parkCollectBtn" data-act="parkcollect"' + (box ? '' : ' disabled') + '>💰 استلام ‎' + fmt(box) + ' 🪙</button>' +
        '<button class="btn" data-act="parkads"' + (p.ads >= ADS_MAX || d.coins < adsCost(p.ads) ? ' disabled' : '') + '>' +
        (p.ads >= ADS_MAX ? '📢 إعلانات: أقصى حد' : '📢 إعلانات ' + p.ads + '/' + ADS_MAX + ' • ‎' + fmt(adsCost(p.ads)) + ' 🪙') + '</button></div>';
    }
    h += '</div>' + itemRow(BY.gate);
    SECTIONS.forEach(function (sec) {
      h += '<p class="hint"><b>' + sec[1] + '</b></p>' + ITEMS.filter(function (it) { return it.kind === sec[0]; }).map(itemRow).join('');
    });
    return h;
  }
  /* تحديث رقم الصندوق كل ثانية بدون إعادة رسم النافذة */
  function liveBox() {
    var a = document.getElementById('parkBoxVal'); if (!a || !G.data) return;
    var p = G.data.park, s = stats(), box = Math.floor(p.box), b = document.getElementById('parkBoxBar'), c = document.getElementById('parkCollectBtn'), f = document.getElementById('parkFull');
    a.textContent = fmt(box); if (b) b.style.width = Math.min(100, p.box / s.cap * 100).toFixed(1) + '%';
    if (c) { c.disabled = !box; c.textContent = '💰 استلام ‎' + fmt(box) + ' 🪙'; }
    if (f) f.textContent = box >= s.cap ? '— ممتلئ! استلم' : '';
  }

  FW.Park = {
    LOT: LOT, OFF: OFF, ITEMS: ITEMS, BY: BY, lv: lv, stats: stats, mult: mult, liveBox: liveBox,
    at: function (x, z) { return x >= Math.floor(LOT.x0) && x <= LOT.x1 && z >= Math.floor(LOT.z0) && z <= LOT.z1; },
    act: function (a, id) {
      if (a === 'parkbuild') return G.parkBuild(id);
      if (a === 'parkup') return G.parkUpgrade(id);
      if (a === 'parkads') return G.parkAds();
      if (a === 'parkcollect') return G.parkCollect();
      return null;
    },
    html: html
  };
})();
