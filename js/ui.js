/* الواجهة العربية RTL: الأدوات، البذور، المتجر، الإعدادات */
(function () {
  var FW = window.FW, G = FW.Game, CR = FW.CROPS, C = FW.CONFIG, Grid = FW.Grid;
  function $(id) { return document.getElementById(id); }
  var UI = FW.UI = {}, toastTimer = null, modalState = null;

  var toastQ = [], toastBusy = false, lastToast = '';
  UI.toast = function (msg) {     // طابور رسائل: بدون تكرار وبدون ما ترسالة تمسح الثانية
    if (!msg || (toastQ.length ? toastQ[toastQ.length - 1] : (toastBusy ? lastToast : null)) === msg) return;
    if (toastQ.length >= 2) toastQ.shift();
    toastQ.push(msg); if (!toastBusy) nextToast();
  };
  function nextToast() {
    var t = $('toast'), m = toastQ.shift();
    if (!m) { toastBusy = false; t.classList.remove('show'); return; }
    toastBusy = true; lastToast = m; t.textContent = m; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(nextToast, toastQ.length ? 1100 : 1700);
  }


  UI.init = function () {
    var bar = $('toolbar');
    bar.innerHTML = FW.TOOLS.map(function (t) {
      return '<button class="tool" data-tool="' + t.id + '"><span class="ic">' + t.icon + '</span><span class="lb">' + t.name + '</span></button>';
    }).join('');
    bar.addEventListener('click', function (e) {
      var b = e.target.closest('[data-tool]'); if (!b) return;
      G.setPref('tool', b.getAttribute('data-tool')); UI.refresh();
    });
    $('seedbar').addEventListener('click', function (e) {
      var b = e.target.closest('[data-seed]'); if (!b) return;
      G.setPref('seed', b.getAttribute('data-seed')); UI.refresh();
    });
    $('btnPaint').addEventListener('click', function () {
      G.setPref('paint', !G.data.paint); UI.refresh();
      UI.toast(G.data.paint ? 'وضع الرسم: اسحب لتطبيق الأداة (إصبعان للتحريك)' : 'وضع التحريك: اسحب لتحريك الخريطة');
    });
    $('btnAuto').addEventListener('click', function () {
      G.setAuto(!G.data.auto);
      UI.toast(G.data.auto ? '🧑‍🌾 المزارع يعمل الآن بنفسه' : '🧑‍🌾 المزارع توقف ورجع للبيت');
    });
    $('btnShop').addEventListener('click', function () { UI.openShop('seeds'); });
    $('btnMenu').addEventListener('click', UI.openMenu);
    $('modalClose').addEventListener('click', UI.closeModal);
    $('modal').addEventListener('click', function (e) { if (e.target.id === 'modal') UI.closeModal(); });
    $('modalBody').addEventListener('click', onModalAction);
    $('modalBody').addEventListener('pointerdown', function (e) {        // السهم: ضغطة = خطوة، استمرار الضغط = تسارع
      var b = e.target.closest('[data-step]'); if (!b || !modalState) return;
      e.preventDefault(); stopHold();
      var id = b.getAttribute('data-id'), st = b.getAttribute('data-step'), n = 0;
      stepBy(id, st);
      if (st === 'max') return;
      holdT = setTimeout(function () {
        holdI = setInterval(function () { n++; stepBy(id, (+st) * (1 + Math.floor(n / 6))); }, 80);
      }, 380);
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) { $('modalBody').addEventListener(ev, stopHold); });
    document.addEventListener('pointerup', stopHold);
    $('modalBody').addEventListener('input', function (e) {
      var el = e.target, id = el.getAttribute('data-slide') || el.getAttribute('data-qty');
      if (id && modalState) setQty(id, +el.value);
    });
    $('modalBody').addEventListener('change', function (e) {
      var id = e.target.getAttribute('data-qty'); if (id && modalState) { e.target.value = modalState.qty[id]; }
    });
    $('modalTabs').addEventListener('click', function (e) {
      var b = e.target.closest('[data-tab]'); if (b) UI.openShop(b.getAttribute('data-tab'));
    });
    G.on(function (type) { if (type === 'inv' || type === 'pref' || type === 'reset' || type === 'chunks') UI.refresh(); });
    $('btnAch').addEventListener('click', UI.openAch);
    G.on(function (type) { if (type === 'fac' && modalState && modalState.type === 'shop' && modalState.tab === 'fact') renderModal(); });
    G.on(function (type) { if (type === 'park' && modalState && modalState.type === 'shop' && modalState.tab === 'park') renderModal(); });
    setInterval(function () { if (modalState && modalState.type === 'shop' && modalState.tab === 'park') FW.Park.liveBox(); }, 1000);
    $('btnTruck').addEventListener('click', UI.openTruck);
    G.on(function (type, p) {
      if (type === 'levelup') UI.banner('🎉', 'مستوى جديد: ' + p.level, 'جائزة المستوى +' + p.reward + ' 🪙');
      else if (type === 'ach') UI.banner(p.icon, 'إنجاز: ' + p.name + ' ' + toRoman(p.tier), '+' + p.reward + ' 🪙  •  +' + p.xp + ' خبرة');
      if (type === 'xp' || type === 'levelup' || type === 'truck' || type === 'reset' || type === 'inv') UI.refreshLevel();
      if ((type === 'truck' || type === 'ach') && modalState && (modalState.type === 'truck' || modalState.type === 'ach')) renderModal();
    });
    setInterval(function () { var el = $('truckStat'); if (el && modalState && modalState.type === 'truck') el.innerHTML = truckStatus(); }, 1000);
    UI.refresh();
  };

  /* ---------- المستوى والخبرة والإشعارات ---------- */
  function toRoman(n) { return n > 1 ? '(' + n + ')' : ''; }
  UI.refreshLevel = function () {
    var d = G.data; if (!d || !d.truck) return;
    var li = G.levelInfo();
    $('lvlNum').textContent = li.level; $('xpFill').style.width = (li.pct * 100).toFixed(1) + '%';
    $('xpTxt').textContent = li.xp + ' / ' + li.need + ' XP';
    $('btnTruck').classList.toggle('alert', d.truck.st === 'parked');
  };
  var bannerQ = [], bannerBusy = false;
  UI.banner = function (icon, title, sub) {
    if (bannerQ.length > 5) bannerQ.shift();
    bannerQ.push([icon, title, sub]); if (!bannerBusy) nextBanner();
  };
  function nextBanner() {
    var b = $('banner'), it = bannerQ.shift();
    if (!it) { bannerBusy = false; b.classList.add('hidden'); return; }
    bannerBusy = true;
    b.innerHTML = '<span class="bi">' + it[0] + '</span><div><b>' + it[1] + '</b><small>' + it[2] + '</small></div>';
    b.classList.remove('hidden', 'pop'); void b.offsetWidth; b.classList.add('pop');
    setTimeout(nextBanner, 2600);
  }

  UI.refresh = function () {
    var d = G.data;
    $('coinsVal').textContent = d.coins;
    var btns = document.querySelectorAll('#toolbar .tool');
    for (var i = 0; i < btns.length; i++) btns[i].classList.toggle('active', btns[i].getAttribute('data-tool') === d.tool);
    $('btnPaint').textContent = d.paint ? '🖌️' : '✋';
    $('btnPaint').classList.toggle('on', d.paint);
    $('btnAuto').classList.toggle('on', !!d.auto);
    var sb = $('seedbar');
    sb.classList.toggle('hidden', d.tool !== 'plant');
    sb.innerHTML = FW.CROP_ORDER.map(function (id) {
      var c = CR[id];
      return '<button class="seed' + (d.seed === id ? ' active' : '') + '" data-seed="' + id + '"><span class="ic">' + c.icon +
        '</span><span class="lb">' + c.name + '</span><i>' + d.seeds[id] + '</i></button>';
    }).join('');
    UI.refreshLevel();
    if (modalState) renderModal();
  };

  /* ---------- النوافذ ---------- */
  UI.closeModal = function () { modalState = null; $('modal').classList.add('hidden'); };
  function show(state) { modalState = state; $('modal').classList.remove('hidden'); renderModal(); }
  UI.openShop = function (tab) { show({ type: 'shop', tab: tab || 'seeds' }); };
  UI.openMenu = function () { show({ type: 'menu' }); };
  UI.openAch = function () { show({ type: 'ach' }); };
  UI.openTruck = function () { show({ type: 'truck' }); };
  UI.confirm = function (title, msg, label, fn) { show({ type: 'confirm', title: title, msg: msg, label: label, fn: fn }); };

  /* ---------- شراء البذور بالأسهم والمنزلق ---------- */
  function maxSeeds(id) { return Math.floor(G.data.coins / CR[id].seed); }
  function seedQty(id, max) {
    var q = modalState && modalState.qty && modalState.qty[id]; q = q === undefined ? 1 : q;
    q = Math.max(max >= 1 ? 1 : 0, Math.min(max, Math.floor(q) || 0));
    if (modalState && modalState.qty) modalState.qty[id] = q; return q;
  }
  function buyLabel(id, q) { return q < 1 ? 'عملاتك لا تكفي' : 'شراء ‎' + q + ' بذرة ‎= ‎' + (q * CR[id].seed) + ' 🪙'; }
  function setQty(id, v) {                       // تحديث الصف مباشرة بدون إعادة رسم (حتى لا يتقطع السحب)
    var max = maxSeeds(id), row = $('modalBody').querySelector('[data-row="' + id + '"]'); if (!row) return;
    if (modalState.qty === undefined) modalState.qty = {};
    modalState.qty[id] = Math.max(max >= 1 ? 1 : 0, Math.min(max, Math.floor(v) || 0));
    var q = modalState.qty[id], inp = row.querySelector('[data-qty]'), sl = row.querySelector('[data-slide]'), bt = row.querySelector('[data-act="buyqty"]');
    if (document.activeElement !== inp) inp.value = q;
    sl.value = Math.max(1, q); bt.textContent = buyLabel(id, q); bt.disabled = q < 1;
  }
  function stepBy(id, st) {
    var cur = modalState.qty && modalState.qty[id] !== undefined ? modalState.qty[id] : 1;
    setQty(id, st === 'max' ? maxSeeds(id) : cur + (+st));
  }
  var holdT = null, holdI = null;
  function stopHold() { clearTimeout(holdT); clearInterval(holdI); holdT = holdI = null; }

  function renderModal() {
    var s = modalState, d = G.data, h = '', tabs = '';
    if (s.type === 'shop') {
      $('modalTitle').textContent = '🏪 المتجر';
      tabs = [['seeds', '🌱', 'بذور'], ['sell', '💰', 'بيع'], ['farm', '🐾', 'الحيوانات'], ['fact', '🏭', 'المصانع'], ['park', '🎡', 'الملاهي'], ['land', '🗺️', 'أراضٍ']].map(function (t) {
        return '<button class="tab' + (s.tab === t[0] ? ' active' : '') + '" data-tab="' + t[0] + '"><span>' + t[1] + '</span><small>' + t[2] + '</small></button>';
      }).join('');
      if (s.tab === 'seeds') {
        s.qty = s.qty || {};
        h = FW.CROP_ORDER.map(function (id) {
          var c = CR[id], max = Math.floor(d.coins / c.seed), q = seedQty(id, max);
          return '<div class="row seedrow" data-row="' + id + '"><div class="top"><div class="ic">' + c.icon + '</div><div class="info"><b>' + c.name +
            '</b><small>ينضج خلال ' + c.time + ' ثانية (مع الري) • الإنتاج ' + c.yield + ' • عندك ' + d.seeds[id] + ' بذرة</small></div></div>' +
            '<div class="buyctl">' +
            '<button class="step" data-step="-10" data-id="' + id + '">«</button><button class="step" data-step="-1" data-id="' + id + '">‹</button>' +
            '<input class="qty" type="number" inputmode="numeric" min="0" data-qty="' + id + '" value="' + q + '">' +
            '<button class="step" data-step="1" data-id="' + id + '">›</button><button class="step" data-step="10" data-id="' + id + '">»</button>' +
            '<button class="step max" data-step="max" data-id="' + id + '">الأقصى</button></div>' +
            '<input class="slide" type="range" min="1" max="' + Math.max(1, max) + '" value="' + Math.max(1, q) + '" data-slide="' + id + '"' + (max < 1 ? ' disabled' : '') + '>' +
            '<button class="btn wide buy" data-act="buyqty" data-id="' + id + '"' + (q < 1 ? ' disabled' : '') + '>' + buyLabel(id, q) + '</button></div>';
        }).join('');
      } else if (s.tab === 'sell') {
        h = FW.CROP_ORDER.map(function (id) {
          var c = CR[id], n = d.crops[id];
          return '<div class="row"><div class="ic">' + c.icon + '</div><div class="info"><b>' + c.name + '</b><small>عندك ' + n +
            ' • سعر الوحدة ' + c.price + ' 🪙</small></div><button class="btn gold" ' + (n ? '' : 'disabled ') +
            'data-act="sell" data-id="' + id + '">بيع الكل ‎' + n * c.price + '🪙</button></div>';
        }).join('') + FW.Factory.goodsRows();
      } else if (s.tab === 'fact') {
        h = FW.Factory.html();
      } else if (s.tab === 'park') {
        h = FW.Park.html();
      } else if (s.tab === 'farm') {
        var cp = d.coop, c2 = d.coop2, c3 = d.coop3;
        h = '<div class="row"><div class="ic">🐔</div><div class="info"><b>حظيرة الدجاج</b><small>الدجاج ' + cp.hens + ' / ' + C.PEN_MAX +
          ' • كل دجاجة تبيض بيضة كل ' + C.EGG_SEC + ' ثانية • السعر ' + C.HEN_COST + ' 🪙</small></div>' +
          '<button class="btn gold" ' + (cp.hens >= C.PEN_MAX || d.coins < C.HEN_COST ? 'disabled ' : '') + 'data-act="buyhen">شراء دجاجة</button></div>' +
          '<div class="row"><div class="ic">🥚</div><div class="info"><b>بيض في الحظيرة: ' + cp.eggs + '</b><small>اضغط على علامة البيض في المزرعة أو اجمعه من هنا</small></div>' +
          '<button class="btn" ' + (cp.eggs ? '' : 'disabled ') + 'data-act="collecteggs">جمع</button></div>' +
          '<div class="row"><div class="ic">🧺</div><div class="info"><b>بيض جاهز للبيع: ' + d.eggStock + '</b><small>سعر البيضة ' + C.EGG_PRICE + ' 🪙</small></div>' +
          '<button class="btn gold" ' + (d.eggStock ? '' : 'disabled ') + 'data-act="selleggs">بيع ‎' + d.eggStock * C.EGG_PRICE + '🪙</button></div>' +
          '<div class="row"><div class="ic">🐐</div><div class="info"><b>حظيرة الماعز</b><small>الماعز ' + cp.goats + ' / ' + C.GOAT_MAX +
          ' • كل ماعزة تدر حليباً كل ' + C.MILK_SEC + ' ثانية • السعر ' + C.GOAT_COST + ' 🪙</small></div>' +
          '<button class="btn gold" ' + (cp.goats >= C.GOAT_MAX || d.coins < C.GOAT_COST ? 'disabled ' : '') + 'data-act="buygoat">شراء ماعز</button></div>' +
          '<div class="row"><div class="ic">🥛</div><div class="info"><b>حليب في الحظيرة: ' + cp.milk + ' • جاهز للبيع: ' + d.milkStock + '</b><small>سعر الوحدة ' + C.MILK_PRICE + ' 🪙</small></div>' +
          '<button class="btn" ' + (cp.milk ? '' : 'disabled ') + 'data-act="collectmilk">جمع</button>' +
          '<button class="btn gold" ' + (d.milkStock ? '' : 'disabled ') + 'data-act="sellmilk">بيع ‎' + d.milkStock * C.MILK_PRICE + '🪙</button></div>' +
          '<div class="row"><button class="btn wide" data-act="moveranch">📍 ' + (d.ranch ? 'نقل حظيرة الدجاج والماعز إلى أرض أخرى' : 'تخصيص أرض لحظيرة الدجاج والماعز') + '</button></div>' +
          '<div class="row"><div class="ic">🐄</div><div class="info"><b>حظيرة البقر</b><small>البقر ' + c2.cows + ' / ' + C.COW_MAX +
          ' • كل بقرة تدر حليباً كل ' + C.COWMILK_SEC + ' ثانية • السعر ' + C.COW_COST + ' 🪙</small></div>' +
          '<button class="btn gold" ' + (c2.cows >= C.COW_MAX || d.coins < C.COW_COST ? 'disabled ' : '') + 'data-act="buycow">شراء بقرة</button></div>' +
          '<div class="row"><div class="ic">🐃</div><div class="info"><b>حظيرة الجاموس</b><small>الجاموس ' + c2.buffs + ' / ' + C.BUF_MAX +
          ' • كل جاموسة تدر حليباً كل ' + C.BUFMILK_SEC + ' ثانية • السعر ' + C.BUF_COST + ' 🪙</small></div>' +
          '<button class="btn gold" ' + (c2.buffs >= C.BUF_MAX || d.coins < C.BUF_COST ? 'disabled ' : '') + 'data-act="buybuff">شراء جاموس</button></div>' +
          '<div class="row"><div class="ic">🥛</div><div class="info"><b>حليب البقر والجاموس: ' + c2.milk + ' • جاهز للبيع: ' + d.milk2Stock + '</b><small>سعر الوحدة ' + C.MILK2_PRICE + ' 🪙</small></div>' +
          '<button class="btn" ' + (c2.milk ? '' : 'disabled ') + 'data-act="collectmilk2">جمع</button>' +
          '<button class="btn gold" ' + (d.milk2Stock ? '' : 'disabled ') + 'data-act="sellmilk2">بيع ‎' + d.milk2Stock * C.MILK2_PRICE + '🪙</button></div>' +
          '<div class="row"><button class="btn wide" data-act="moveranch2">📍 ' + (d.ranch2 ? 'نقل حظيرة البقر والجاموس إلى أرض أخرى' : 'تخصيص أرض لحظيرة البقر والجاموس') + '</button></div>' +
          '<div class="row"><div class="ic">🐑</div><div class="info"><b>حظيرة النعاج</b><small>النعاج ' + c3.sheep + ' / ' + C.SHEEP_MAX +
          ' • كل نعجة تعطي صوفاً كل ' + C.WOOL_SEC + ' ثانية • السعر ' + C.SHEEP_COST + ' 🪙</small></div>' +
          '<button class="btn gold" ' + (c3.sheep >= C.SHEEP_MAX || d.coins < C.SHEEP_COST ? 'disabled ' : '') + 'data-act="buysheep">شراء نعجة</button></div>' +
          '<div class="row"><div class="ic">🦤</div><div class="info"><b>حظيرة النعام</b><small>النعام ' + c3.ostr + ' / ' + C.OSTR_MAX +
          ' • كل نعامة تبيض كل ' + C.OEGG_SEC + ' ثانية • السعر ' + C.OSTR_COST + ' 🪙</small></div>' +
          '<button class="btn gold" ' + (c3.ostr >= C.OSTR_MAX || d.coins < C.OSTR_COST ? 'disabled ' : '') + 'data-act="buyostr">شراء نعامة</button></div>' +
          '<div class="row"><div class="ic">🧶</div><div class="info"><b>صوف: ' + c3.wool + ' • بيض نعام: ' + c3.oeggs + '</b><small>جاهز للبيع: صوف ' + d.stock3.wool + ' • بيض ' + d.stock3.oeggs + '</small></div>' +
          '<button class="btn" ' + (c3.wool + c3.oeggs ? '' : 'disabled ') + 'data-act="collectprod3">جمع</button>' +
          '<button class="btn gold" ' + (d.stock3.wool + d.stock3.oeggs ? '' : 'disabled ') + 'data-act="sellprod3">بيع ‎' + (d.stock3.wool * C.WOOL_PRICE + d.stock3.oeggs * C.OEGG_PRICE) + '🪙</button></div>' +
          '<div class="row"><button class="btn wide" data-act="moveranch3">📍 ' + (d.ranch3 ? 'نقل حظيرة النعاج والنعام إلى أرض أخرى' : 'تخصيص أرض لحظيرة النعاج والنعام') + '</button></div>';
      } else {
        var cx, cz, cells = '';
        for (cz = -1; cz <= 1; cz++) for (cx = -1; cx <= 1; cx++) {
          var k = Grid.ckey(cx, cz), own = d.chunks.indexOf(k) >= 0, r = G.canBuyChunk(cx, cz), cls, lab;
          if (own) { cls = 'owned'; lab = cx === 0 && cz === 0 ? '🏠' : '✅'; }
          else if (r.adjacent) { cls = 'buy'; lab = '🪙 ' + G.landPrice(); }
          else { cls = 'locked'; lab = '🔒'; }
          cells += '<button class="cell ' + cls + '" ' + (own || !r.adjacent ? 'disabled ' : '') +
            'data-act="buyland" data-cx="' + cx + '" data-cz="' + cz + '">' + lab + '</button>';
        }
        h = '<p class="hint">كل أرض 10×10 مربعاً. اشترِ الأراضي المجاورة لمزرعتك (خريطة مبسّطة، أو اضغط على العلم الأصفر في العالم).</p><div class="landgrid">' + cells + '</div>';
      }
    } else if (s.type === 'menu') {
      $('modalTitle').textContent = '⚙️ الإعدادات';
      h = '<div class="row"><div class="info"><b>FARM WORLD</b><small>الإصدار ' + C.VERSION + ' • الحفظ تلقائي على جهازك • يعمل بدون إنترنت</small></div></div>' +
        '<div class="row"><button class="btn wide" data-act="savenow">💾 حفظ الآن</button></div>' +
        '<div class="row"><button class="btn wide danger" data-act="resetask">🗑️ بدء لعبة جديدة</button></div>';
    } else if (s.type === 'ach') {
      $('modalTitle').textContent = '🏆 الإنجازات والمستويات';
      var li = G.levelInfo();
      h = '<div class="row"><div class="ic">🏅</div><div class="info"><b>مستواك ' + li.level + ' <span class="tier">♾️ بلا نهاية</span></b><small>' + li.xp + ' / ' + li.need +
        ' خبرة للمستوى الجاي • كل مستوى يعطيك عملات ويرفع سعر شاحنتك</small><div class="pbar"><i style="width:' + (li.pct * 100).toFixed(1) + '%"></i></div></div></div>' +
        FW.ACH.map(function (a) {
          var tier = d.ach[a.id] || 0, tg = G.achTarget(a, tier), val = G.statOf(a), rw = G.achReward(tier);
          if (tg === null) return '<div class="row done"><div class="ic">' + a.icon + '</div><div class="info"><b>' + a.name + ' <span class="tier">مكتمل ✅</span></b><small>خلصت كل درجات هذا الإنجاز 🎉</small></div></div>';
          return '<div class="row"><div class="ic">' + a.icon + '</div><div class="info"><b>' + a.name + (tier ? ' <span class="tier">★ ' + tier + '</span>' : '') + '</b><small>' +
            a.text.replace('{n}', tg) + ' • الجائزة ' + rw.coins + ' 🪙 + ' + rw.xp + ' خبرة</small><div class="pbar"><i style="width:' + Math.min(100, val / tg * 100).toFixed(1) + '%"></i></div><small><bdi dir="ltr">' + Math.min(val, tg) + ' / ' + tg + '</bdi></small></div></div>';
        }).join('');
    } else if (s.type === 'truck') {
      $('modalTitle').textContent = '🚚 شاحنة المزرعة';
      var cg = G.cargo(), tr = d.truck, mult = Math.round((G.truckMult() - 1) * 100);
      h = '<div class="row"><div class="truckbox" style="flex:1"><span class="big">🚚</span><div id="truckStat">' + truckStatus() + '</div></div></div>' +
        (tr.st === 'parked' ? '<div class="row"><button class="btn wide gold" data-act="collecttruck">💰 استلم ' + tr.value + ' 🪙</button></div>' : '') +
        '<div class="row"><div class="ic">📦</div><div class="info"><b>بالانتظار (' + cg.count + ' منتج)</b><small>' +
        (cg.items.length ? cg.items.map(function (i) { return i.icon + ' ' + i.name + ' ×' + i.n; }).join(' • ') : 'ماكو شي حالياً — احصد أو اجمع منتجات من الحظائر') +
        '</small></div></div>' +
        '<div class="row"><div class="ic">💵</div><div class="info"><b>قيمة الحمولة: ' + cg.value + ' 🪙</b><small>الشاحنة تشتري بزيادة +' + mult + '% عن المتجر (تزيد 1% كل مستوى لحد +60%) • الرحلة ' + Math.round(G.tripMs() / 1000) + ' ثانية</small></div></div>' +
        '<div class="row"><button class="btn wide gold" ' + (tr.st === 'idle' && cg.count > 0 ? '' : 'disabled ') + 'data-act="calltruck">📞 استدعاء الشاحنة هسه</button></div>' +
        '<div class="row"><div class="info"><b>الزيارة التلقائية: ' + (tr.auto ? 'شغالة ✅' : 'مطفية ⛔') + '</b><small>تجي لحالها كل ' + Math.round(C.TRUCK.AUTO_EVERY / 1000) + ' ثانية إذا اجتمع ' + C.TRUCK.AUTO_MIN + ' منتجات أو أكثر. تحمّل المحاصيل ومنتجات الحظائر مباشرة.</small></div>' +
        '<button class="btn" data-act="toggletruck">' + (tr.auto ? 'إيقاف' : 'تشغيل') + '</button></div>';
    } else if (s.type === 'confirm') {
      $('modalTitle').textContent = s.title;
      h = '<p class="hint">' + s.msg + '</p><div class="row"><button class="btn wide gold" data-act="confirmyes">' + s.label +
        '</button><button class="btn wide" data-act="cancel">إلغاء</button></div>';
    }
    $('modalTabs').innerHTML = tabs; $('modalBody').innerHTML = h;
  }

  function secs(ms) { return Math.max(0, Math.ceil(ms / 1000)); }
  function truckStatus() {
    var d = G.data, tr = d.truck, now = Date.now(), T = C.TRUCK, e;
    if (tr.st === 'trip') {
      e = now - tr.t0;
      if (e < T.ARR) return 'الشاحنة جاية للمزرعة 🚚💨<br>توصل بعد ' + secs(T.ARR - e) + ' ثانية';
      if (e < T.ARR + T.LOAD) return 'تحمّل المنتجات 📦';
      if (e < T.ARR + T.LOAD + T.LEAVE) return 'طلعت للسوق وبيدها المنتجات 🛣️';
      return 'راحت تبيع بالسوق 🏪<br>ترجع بعد ' + secs(tr.dur - e) + ' ثانية';
    }
    if (tr.st === 'parked') return 'الشاحنة رجعت وجابت ' + tr.value + ' 🪙<br>استلمها من الزر أو اضغط فقاعة 💰';
    if (tr.st === 'leave') return 'الشاحنة ماشية للكراج 🅿️';
    var cg = G.cargo(), left = secs(T.AUTO_EVERY - (now - tr.end));
    if (!cg.count) return 'الشاحنة واقفة بالكراج 🅿️<br>ماكو منتجات حالياً';
    if (tr.auto && cg.count >= T.AUTO_MIN) return left > 0 ? 'الشاحنة واقفة بالكراج 🅿️<br>تجي تلقائياً بعد ' + left + ' ثانية' : 'الشاحنة بتجي هسه…';
    return 'الشاحنة واقفة بالكراج 🅿️<br>اضغط «استدعاء» حتى تاخذ المنتجات';
  }

  function onModalAction(e) {
    var b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
    var a = b.getAttribute('data-act'), r;
    if (a === 'buyqty') {
      var bid = b.getAttribute('data-id'), bq = (modalState.qty && modalState.qty[bid]) || 0;
      r = G.buySeed(bid, bq); UI.toast(r.ok ? 'تم شراء ' + bq + ' بذرة ' + CR[bid].icon : r.msg);
    }
    else if (a === 'buyseed') { r = G.buySeed(b.getAttribute('data-id'), +b.getAttribute('data-n')); if (!r.ok) UI.toast(r.msg); }
    else if (a === 'sell') { r = G.sell(b.getAttribute('data-id')); UI.toast(r.msg); }
    else if (a === 'buyhen') { r = G.buyHen(); UI.toast(r.msg); }
    else if (a === 'collecteggs') { r = G.collectEggs(); UI.toast(r.msg); }
    else if (a === 'selleggs') { r = G.sellEggs(); UI.toast(r.msg); }
    else if (a === 'buygoat') { r = G.buyGoat(); UI.toast(r.msg); }
    else if (a === 'collectmilk') { r = G.collectMilk(); UI.toast(r.msg); }
    else if (a === 'sellmilk') { r = G.sellMilk(); UI.toast(r.msg); }
    else if (a === 'moveranch') { UI.closeModal(); UI.pick = 1; UI.toast('اضغط على الأرض التي تريدها لحظيرة الدجاج والماعز 📍'); }
    else if (a === 'moveranch2') { UI.closeModal(); UI.pick = 2; UI.toast('اضغط على الأرض التي تريدها لحظيرة البقر والجاموس 📍'); }
    else if (a === 'buycow' || a === 'buybuff') { if (!G.data.ranch2) UI.askRanch2(a); else { r = a === 'buycow' ? G.buyCow() : G.buyBuff(); UI.toast(r.msg); } }
    else if (a === 'moveranch3') { UI.closeModal(); UI.pick = 3; UI.toast('اضغط على الأرض التي تريدها لحظيرة النعاج والنعام 📍'); }
    else if (a === 'buysheep') { if (!G.data.ranch3) UI.toast('لا توجد أرض فارغة: خصّص أرضاً من زر 📍 أولاً'); else { r = G.buySheep(); UI.toast(r.msg); } }
    else if (a === 'buyostr') { if (!G.data.ranch3) UI.toast('لا توجد أرض فارغة: خصّص أرضاً من زر 📍 أولاً'); else { r = G.buyOstrich(); UI.toast(r.msg); } }
    else if (a === 'collectprod3') { r = G.collectProd3(); UI.toast(r.msg); }
    else if (a === 'sellprod3') { r = G.sellProd3(); UI.toast(r.msg); }
    else if (a === 'collectmilk2') { r = G.collectMilk2(); UI.toast(r.msg); }
    else if (a === 'sellmilk2') { r = G.sellMilk2(); UI.toast(r.msg); }
    else if (a === 'buyland') { UI.askBuyLand(+b.getAttribute('data-cx'), +b.getAttribute('data-cz')); }
    else if (a === 'savenow') { UI.toast(G.save() ? 'تم الحفظ ✅' : 'تعذر الحفظ'); }
    else if (a === 'resetask') { UI.confirm('بدء لعبة جديدة', 'سيتم حذف كل تقدمك نهائياً. هل أنت متأكد؟', 'نعم، احذف', function () { G.reset(); UI.toast('بدأت لعبة جديدة 🌱'); UI.closeModal(); }); }
    else if (a === 'confirmyes') { var f = modalState.fn; if (f) f(); }
    else if (a === 'parkbuild' || a === 'parkup' || a === 'parkads' || a === 'parkcollect') { r = FW.Park.act(a, b.getAttribute('data-id')); if (r) UI.toast(r.msg); }
    else if (a === 'facbuild' || a === 'fachire' || a === 'faccollect' || a === 'sellgood') { r = FW.Factory.act(a, b.getAttribute('data-id')); if (r) UI.toast(r.msg); }
    else if (a === 'calltruck') { r = G.callTruck(); UI.toast(r.msg); }
    else if (a === 'collecttruck') { r = G.truckCollect(); UI.toast(r.msg); }
    else if (a === 'toggletruck') { G.setTruckAuto(!G.data.truck.auto); }
    else if (a === 'cancel') { UI.closeModal(); }
  }

  UI.askRanch2 = function (act) {   // أول شراء: تخصيص الأرض المحروثة تلقائياً لحظيرة البقر والجاموس
    var k = G.suggestRanch2();
    if (!k) { UI.toast('اشترِ أرضاً جديدة أولاً لحظيرة البقر والجاموس 🗺️'); return; }
    var p = k.split(',');
    UI.confirm('🐄🐃 حظيرة البقر والجاموس', 'سيتم تخصيص أرض مجاورة (الأرض المحروثة) لحظيرة البقر والجاموس، وسيُحذف ما فيها من حراثة ومحاصيل. متأكد؟', 'نعم، خصّص الأرض', function () {
      var rr = G.setRanch(+p[0], +p[1], 2); UI.toast(rr.msg);
      if (rr.ok) { var r2 = act === 'buycow' ? G.buyCow() : G.buyBuff(); UI.toast(r2.msg); UI.openShop('farm'); } else UI.closeModal();
    });
  };
  UI.askBuyLand = function (cx, cz) {
    var r = G.canBuyChunk(cx, cz);
    if (!r.ok && !r.price) { UI.toast(r.msg); return; }
    if (!r.ok) { UI.toast(r.msg); return; }
    UI.confirm('🗺️ شراء أرض', 'شراء هذه الأرض (10×10) مقابل ' + r.price + ' 🪙؟', 'شراء ‎' + r.price + '🪙', function () {
      var res = G.buyChunk(cx, cz); UI.toast(res.msg || 'تعذر الشراء'); UI.closeModal();
    });
  };

  /* ---------- نقرة على العالم ---------- */
  UI.onTap = function (x, z, silentFail) {
    if (!UI.pick && FW.Factory.at(x, z)) { if (!silentFail) UI.openShop('fact'); return; }
    if (!UI.pick && FW.Park.at(x, z)) { if (!silentFail) UI.openShop('park'); return; }
    if (UI.pick) {                                   // وضع اختيار أرض الحظيرة
      var pc = Grid.chunkOf(x, z), which = UI.pick; UI.pick = false;
      if (!pc || !G.isOwned(x, z) || (pc.cx === 0 && pc.cz === 0)) { UI.toast('اختر أرضاً تملكها (غير البيت)'); return; }
      UI.confirm('📍 أرض الحظيرة', 'سيُحذف ما فيها من حراثة ومحاصيل وتصير نصفين: ' + (which === 3 ? 'نعاج ونعام' : which === 2 ? 'بقر وجاموس' : 'دجاج وماعز') + '. متأكد؟', 'نعم، انقل', function () {
        var rr = G.setRanch(pc.cx, pc.cz, which); UI.toast(rr.msg); UI.closeModal();
      });
      return;
    }
    if (!Grid.chunkOf(x, z)) { if (!silentFail) UI.toast(x <= C.MIN || x >= C.MAX || z <= C.MIN || z >= C.MAX ? 'النهر 💧' : 'شارع 🛣️'); return; }
    if (!G.isOwned(x, z)) { var c = Grid.chunkOf(x, z); UI.askBuyLand(c.cx, c.cz); return; }
    var r = G.apply(G.data.tool, x, z);
    if (r.msg) UI.toast(r.msg);
    if (r.needSeeds && !silentFail) UI.openShop('seeds');
  };
  UI.onBadge = function (b) {
    if (b.kind === 'fac') { if (b.n > 0) UI.toast(G.facCollect(b.id).msg); else UI.openShop('fact'); return; }
    if (b.kind === 'park') { if (b.n > 0) UI.toast(G.parkCollect().msg); else UI.openShop('park'); return; }
    if (b.kind === 'truck') { var tc = G.truckCollect(); UI.toast(tc.msg); return; }
    if (b.kind === 'egg') { var er = G.collectEggs(); UI.toast(er.msg); return; }
    if (b.kind === 'milk') { var mr = G.collectMilk(); UI.toast(mr.msg); return; }
    if (b.kind === 'prod3') { var p3 = G.collectProd3(); UI.toast(p3.msg); return; }
    if (b.kind === 'milk2') { var m2 = G.collectMilk2(); UI.toast(m2.msg); return; }
    var n = G.applyChunk(b.kind, b.cx, b.cz);
    if (b.kind === 'hoe') { UI.toast(n ? 'تم حرث ' + n + ' مربع ⛏️' : 'لا يوجد ما يُحرث'); return; }
    if (b.kind === 'plant') {
      var def = CR[G.data.seed];
      if (!n) { UI.toast('لا توجد بذور ' + def.name + ' — اشترِ من المتجر'); UI.openShop('seeds'); return; }
      UI.toast('تم زرع ' + n + ' ' + def.icon + (n < b.n ? ' (نفدت البذور)' : '')); return;
    }
    UI.toast(b.kind === 'water' ? 'تم ري ' + n + ' محصول 💧' : 'تم حصاد ' + n + ' محصول 🧺');
  };
  UI.onPaint = function (x, z) {
    if (!Grid.chunkOf(x, z) || !G.isOwned(x, z)) return;
    var r = G.apply(G.data.tool === 'info' ? 'info' : G.data.tool, x, z);
    if (r.needSeeds) UI.toast(r.msg);
  };
})();
