/* الواجهة العربية RTL: الأدوات، البذور، المتجر، الإعدادات */
(function () {
  var FW = window.FW, G = FW.Game, CR = FW.CROPS, C = FW.CONFIG, Grid = FW.Grid;
  function $(id) { return document.getElementById(id); }
  var UI = FW.UI = {}, toastTimer = null, modalState = null;

  UI.toast = function (msg) {
    var t = $('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.classList.remove('show'); }, 1700);
  };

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
    $('btnShop').addEventListener('click', function () { UI.openShop('seeds'); });
    $('btnMenu').addEventListener('click', UI.openMenu);
    $('modalClose').addEventListener('click', UI.closeModal);
    $('modal').addEventListener('click', function (e) { if (e.target.id === 'modal') UI.closeModal(); });
    $('modalBody').addEventListener('click', onModalAction);
    $('modalTabs').addEventListener('click', function (e) {
      var b = e.target.closest('[data-tab]'); if (b) UI.openShop(b.getAttribute('data-tab'));
    });
    G.on(function (type) { if (type === 'inv' || type === 'pref' || type === 'reset' || type === 'chunks') UI.refresh(); });
    UI.refresh();
  };

  UI.refresh = function () {
    var d = G.data;
    $('coinsVal').textContent = d.coins;
    var btns = document.querySelectorAll('#toolbar .tool');
    for (var i = 0; i < btns.length; i++) btns[i].classList.toggle('active', btns[i].getAttribute('data-tool') === d.tool);
    $('btnPaint').textContent = d.paint ? '🖌️' : '✋';
    $('btnPaint').classList.toggle('on', d.paint);
    var sb = $('seedbar');
    sb.classList.toggle('hidden', d.tool !== 'plant');
    sb.innerHTML = FW.CROP_ORDER.map(function (id) {
      var c = CR[id];
      return '<button class="seed' + (d.seed === id ? ' active' : '') + '" data-seed="' + id + '"><span class="ic">' + c.icon +
        '</span><span class="lb">' + c.name + '</span><i>' + d.seeds[id] + '</i></button>';
    }).join('');
    if (modalState) renderModal();
  };

  /* ---------- النوافذ ---------- */
  UI.closeModal = function () { modalState = null; $('modal').classList.add('hidden'); };
  function show(state) { modalState = state; $('modal').classList.remove('hidden'); renderModal(); }
  UI.openShop = function (tab) { show({ type: 'shop', tab: tab || 'seeds' }); };
  UI.openMenu = function () { show({ type: 'menu' }); };
  UI.confirm = function (title, msg, label, fn) { show({ type: 'confirm', title: title, msg: msg, label: label, fn: fn }); };

  function renderModal() {
    var s = modalState, d = G.data, h = '', tabs = '';
    if (s.type === 'shop') {
      $('modalTitle').textContent = '🏪 المتجر';
      tabs = [['seeds', '🌱 بذور'], ['sell', '💰 بيع'], ['land', '🗺️ أراضٍ']].map(function (t) {
        return '<button class="tab' + (s.tab === t[0] ? ' active' : '') + '" data-tab="' + t[0] + '">' + t[1] + '</button>';
      }).join('');
      if (s.tab === 'seeds') {
        h = FW.CROP_ORDER.map(function (id) {
          var c = CR[id];
          return '<div class="row"><div class="ic">' + c.icon + '</div><div class="info"><b>' + c.name + '</b><small>ينضج خلال ' + c.time +
            ' ثانية (مع الري) • الإنتاج ' + c.yield + ' • عندك ' + d.seeds[id] + ' بذرة</small></div>' +
            '<button class="btn" data-act="buyseed" data-id="' + id + '" data-n="1">×1 ‎' + c.seed + '🪙</button>' +
            '<button class="btn" data-act="buyseed" data-id="' + id + '" data-n="5">×5 ‎' + c.seed * 5 + '🪙</button></div>';
        }).join('');
      } else if (s.tab === 'sell') {
        h = FW.CROP_ORDER.map(function (id) {
          var c = CR[id], n = d.crops[id];
          return '<div class="row"><div class="ic">' + c.icon + '</div><div class="info"><b>' + c.name + '</b><small>عندك ' + n +
            ' • سعر الوحدة ' + c.price + ' 🪙</small></div><button class="btn gold" ' + (n ? '' : 'disabled ') +
            'data-act="sell" data-id="' + id + '">بيع الكل ‎' + n * c.price + '🪙</button></div>';
        }).join('');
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
    } else if (s.type === 'confirm') {
      $('modalTitle').textContent = s.title;
      h = '<p class="hint">' + s.msg + '</p><div class="row"><button class="btn wide gold" data-act="confirmyes">' + s.label +
        '</button><button class="btn wide" data-act="cancel">إلغاء</button></div>';
    }
    $('modalTabs').innerHTML = tabs; $('modalBody').innerHTML = h;
  }

  function onModalAction(e) {
    var b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
    var a = b.getAttribute('data-act'), r;
    if (a === 'buyseed') { r = G.buySeed(b.getAttribute('data-id'), +b.getAttribute('data-n')); if (!r.ok) UI.toast(r.msg); }
    else if (a === 'sell') { r = G.sell(b.getAttribute('data-id')); UI.toast(r.msg); }
    else if (a === 'buyland') { UI.askBuyLand(+b.getAttribute('data-cx'), +b.getAttribute('data-cz')); }
    else if (a === 'savenow') { UI.toast(G.save() ? 'تم الحفظ ✅' : 'تعذر الحفظ'); }
    else if (a === 'resetask') { UI.confirm('بدء لعبة جديدة', 'سيتم حذف كل تقدمك نهائياً. هل أنت متأكد؟', 'نعم، احذف', function () { G.reset(); UI.toast('بدأت لعبة جديدة 🌱'); UI.closeModal(); }); }
    else if (a === 'confirmyes') { var f = modalState.fn; if (f) f(); }
    else if (a === 'cancel') { UI.closeModal(); }
  }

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
    if (!Grid.chunkOf(x, z)) { if (!silentFail) UI.toast(x <= C.MIN || x >= C.MAX || z <= C.MIN || z >= C.MAX ? 'النهر 💧' : 'شارع 🛣️'); return; }
    if (!G.isOwned(x, z)) { var c = Grid.chunkOf(x, z); UI.askBuyLand(c.cx, c.cz); return; }
    var r = G.apply(G.data.tool, x, z);
    if (r.msg) UI.toast(r.msg);
    if (r.needSeeds && !silentFail) UI.openShop('seeds');
  };
  UI.onBadge = function (b) {
    var n = G.applyChunk(b.kind, b.cx, b.cz);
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
