/* منطق اللعبة (بدون أي اعتماد على الرسم أو الواجهة) */
(function () {
  var FW = window.FW, C = FW.CONFIG, CR = FW.CROPS, H = C.HOUSE;
  function mod(a, n) { return ((a % n) + n) % n; }

  var Grid = FW.Grid = {
    isCanal: function (t) { return mod(t, C.PITCH) === C.CHUNK; },
    inBounds: function (x, z) { return x >= C.MIN && x <= C.MAX && z >= C.MIN && z <= C.MAX; },
    chunkOf: function (x, z) {
      if (!Grid.inBounds(x, z) || Grid.isCanal(x) || Grid.isCanal(z)) return null;
      return { cx: Math.floor(x / C.PITCH), cz: Math.floor(z / C.PITCH) };
    },
    ckey: function (cx, cz) { return cx + ',' + cz; },
    key: function (x, z) { return x + ',' + z; }
  };

  var Game = FW.Game = { data: null, listeners: [], dirty: false };

  Game.on = function (f) { Game.listeners.push(f); };
  Game.emit = function (type, p) {
    Game.dirty = true;
    for (var i = 0; i < Game.listeners.length; i++) {
      try { Game.listeners[i](type, p || {}); } catch (e) { console.error(e); }
    }
  };

  Game.newData = function () {
    return {
      v: C.VERSION, coins: C.START_COINS,
      seeds: { wheat: 3, barley: 0, corn: 0, fava: 0, strawb: 0, melon: 0 },
      crops: { wheat: 0, barley: 0, corn: 0, fava: 0, strawb: 0, melon: 0 },
      chunks: ['0,0', '1,0'], tiles: {},
      coop: { hens: 0, eggs: 0, acc: 0, goats: 0, milk: 0, acc2: 0, last: Date.now() }, eggStock: 0, milkStock: 0, ranch: null, coop2: { cows: 0, buffs: 0, milk: 0, acc: 0, acc2: 0 }, milk2Stock: 0, ranch2: null, coop3: { sheep: 0, ostr: 0, wool: 0, oeggs: 0, acc: 0, acc2: 0 }, stock3: { wool: 0, oeggs: 0 }, ranch3: null, auto: false,
      tool: 'info', seed: 'wheat', paint: false,
      savedAt: Date.now()
    };
  };

  Game.load = function (now) {
    var d = Game.newData(), s = FW.Save.read();
    if (s && typeof s === 'object') {
      if (typeof s.coins === 'number' && s.coins >= 0) d.coins = Math.floor(s.coins);
      FW.CROP_ORDER.forEach(function (id) {
        if (s.seeds && s.seeds[id] >= 0) d.seeds[id] = Math.floor(s.seeds[id]);
        if (s.crops && s.crops[id] >= 0) d.crops[id] = Math.floor(s.crops[id]);
      });
      if (Array.isArray(s.chunks) && s.chunks.length) d.chunks = s.chunks.filter(function (k) { return typeof k === 'string'; });
      if (d.chunks.indexOf('0,0') < 0) d.chunks.unshift('0,0');
      if (s.tiles && typeof s.tiles === 'object') {
        Object.keys(s.tiles).forEach(function (k) {
          var t = s.tiles[k], p = k.split(',');
          if (!t || p.length !== 2) return;
          if (Game.isHouse(+p[0], +p[1])) return; // أرض البيت للبيت فقط: نتجاهل أي زرع قديم فيها
          if (t.t === 'soil' || t.t === 'fence' || (t.t === 'crop' && CR[t.c])) d.tiles[k] = t;
        });
      }
      if (s.coop && typeof s.coop === 'object') {
        d.coop.hens = Math.max(0, Math.min(C.PEN_MAX, Math.floor(s.coop.hens) || 0));
        d.coop.eggs = Math.max(0, Math.min(C.EGG_CAP, Math.floor(s.coop.eggs) || 0));
        d.coop.acc = Math.max(0, +s.coop.acc || 0);
        d.coop.goats = Math.max(0, Math.min(C.GOAT_MAX, Math.floor(s.coop.goats) || 0));
        d.coop.milk = Math.max(0, Math.min(C.MILK_CAP, Math.floor(s.coop.milk) || 0));
        d.coop.acc2 = Math.max(0, +s.coop.acc2 || 0);
        d.coop.last = +s.coop.last || Date.now();
      }
      if (s.coop2 && typeof s.coop2 === 'object') {
        d.coop2.cows = Math.max(0, Math.min(C.COW_MAX, Math.floor(s.coop2.cows) || 0));
        d.coop2.buffs = Math.max(0, Math.min(C.BUF_MAX, Math.floor(s.coop2.buffs) || 0));
        d.coop2.milk = Math.max(0, Math.min(C.MILK2_CAP, Math.floor(s.coop2.milk) || 0));
        d.coop2.acc = Math.max(0, +s.coop2.acc || 0); d.coop2.acc2 = Math.max(0, +s.coop2.acc2 || 0);
      }
      d.milk2Stock = Math.max(0, Math.floor(s.milk2Stock) || 0);
      if (s.coop3 && typeof s.coop3 === 'object') {
        d.coop3.sheep = Math.max(0, Math.min(C.SHEEP_MAX, Math.floor(s.coop3.sheep) || 0));
        d.coop3.ostr = Math.max(0, Math.min(C.OSTR_MAX, Math.floor(s.coop3.ostr) || 0));
        d.coop3.wool = Math.max(0, Math.min(C.PROD3_CAP, Math.floor(s.coop3.wool) || 0));
        d.coop3.oeggs = Math.max(0, Math.min(C.PROD3_CAP, Math.floor(s.coop3.oeggs) || 0));
        d.coop3.acc = Math.max(0, +s.coop3.acc || 0); d.coop3.acc2 = Math.max(0, +s.coop3.acc2 || 0);
      }
      if (s.stock3 && typeof s.stock3 === 'object') { d.stock3.wool = Math.max(0, Math.floor(s.stock3.wool) || 0); d.stock3.oeggs = Math.max(0, Math.floor(s.stock3.oeggs) || 0); }
      d.eggStock = Math.max(0, Math.floor(s.eggStock) || 0);
      d.milkStock = Math.max(0, Math.floor(s.milkStock) || 0);
      if (typeof s.ranch === 'string' && /^-?\d+,-?\d+$/.test(s.ranch) && s.ranch !== '0,0' && d.chunks.indexOf(s.ranch) >= 0) d.ranch = s.ranch;
      if (typeof s.ranch2 === 'string' && /^-?\d+,-?\d+$/.test(s.ranch2) && s.ranch2 !== '0,0' && s.ranch2 !== d.ranch && d.chunks.indexOf(s.ranch2) >= 0) d.ranch2 = s.ranch2;
      if (typeof s.ranch3 === 'string' && /^-?\d+,-?\d+$/.test(s.ranch3) && s.ranch3 !== '0,0' && s.ranch3 !== d.ranch && s.ranch3 !== d.ranch2 && d.chunks.indexOf(s.ranch3) >= 0) d.ranch3 = s.ranch3;
      d.auto = !!s.auto;
      if (typeof s.tool === 'string') d.tool = s.tool;
      if (CR[s.seed]) d.seed = s.seed;
      d.paint = !!s.paint;
    }
    Game.data = d;
    if (!d.ranch && (d.coop.hens > 0 || d.coop.goats > 0) && d.chunks.length >= 3) {   // أرض محروثة فاضية من المحاصيل تصير حظيرة تلقائياً
      var best = null, bn = 1e9;
      d.chunks.forEach(function (ck) {
        if (ck === '0,0' || ck === d.ranch2) return; var p = ck.split(','), n = 0, x, z, t;
        for (z = p[1] * C.PITCH; z < p[1] * C.PITCH + C.CHUNK; z++) for (x = p[0] * C.PITCH; x < p[0] * C.PITCH + C.CHUNK; x++) { t = d.tiles[x + ',' + z]; if (t && t.t === 'crop') n += 5; else if (t) n += 1; }
        if (n < bn) { bn = n; best = ck; }
      });
      if (best) d.ranch = best;
    }
    if (d.ranch) Game.clearChunk(d.ranch);
    if (!d.ranch2 && d.chunks.length >= 3) { var k2 = Game.suggestRanch2(true); if (k2) d.ranch2 = k2; }   // الأرض المحروثة الفاضية من المحاصيل تصير حظيرة البقر والجاموس
    if (!d.ranch3 && d.ranch2 && d.chunks.length >= 4) { var k3 = Game.suggestRanch2(true); if (k3) d.ranch3 = k3; }   // الأرض المحروثة الفاضية تصير حظيرة النعاج والنعام
    if (d.ranch2) Game.clearChunk(d.ranch2);
    if (d.ranch3) Game.clearChunk(d.ranch3);
    Game.tick(now || Date.now()); // تقدم النمو أثناء غياب اللاعب
    Game.dirty = false;
    return d;
  };

  Game.save = function () {
    if (!Game.data) return false;
    Game.data.savedAt = Date.now();
    var ok = FW.Save.write(Game.data);
    if (ok) Game.dirty = false;
    return ok;
  };

  Game.clearChunk = function (ck) {
    var p = ck.split(','), x, z, t = Game.data.tiles;
    for (z = p[1] * C.PITCH; z < p[1] * C.PITCH + C.CHUNK; z++) for (x = p[0] * C.PITCH; x < p[0] * C.PITCH + C.CHUNK; x++) delete t[x + ',' + z];
  };
  Game.isRanch = function (x, z) { var c = Grid.chunkOf(x, z), k; if (!c) return false; k = Grid.ckey(c.cx, c.cz); return Game.data.ranch === k || Game.data.ranch2 === k || Game.data.ranch3 === k; };   // أي أرض حظيرة (دجاج/ماعز أو بقر/جاموس)
  Game.setRanch = function (cx, cz, which) {
    var k = Grid.ckey(cx, cz), d = Game.data, f = which === 3 ? 'ranch3' : which === 2 ? 'ranch2' : 'ranch', other = [d.ranch, d.ranch2, d.ranch3].filter(function (v, i) { return ['ranch', 'ranch2', 'ranch3'][i] !== f; }).indexOf(k) >= 0;
    if (k === '0,0') return fail('هذا بيت المزارع 🏠');
    if (d.chunks.indexOf(k) < 0) return fail('هذه الأرض ليست ملكك');
    if (other) return fail('هذه الأرض فيها الحظيرة الأخرى');
    Game.clearChunk(k); d[f] = k; Game.emit('ranch'); Game.emit('inv');
    return { ok: true, msg: which === 3 ? 'تم تخصيص الأرض لحظيرة النعاج والنعام 🐑' : which === 2 ? 'تم تخصيص الأرض لحظيرة البقر والجاموس 🐄🐃' : 'تم نقل الحظيرة 🐔🐐' };
  };
  Game.chunkHasCrops = function (ck) {
    var p = ck.split(','), x, z, t;
    for (z = p[1] * C.PITCH; z < p[1] * C.PITCH + C.CHUNK; z++) for (x = p[0] * C.PITCH; x < p[0] * C.PITCH + C.CHUNK; x++) { t = Game.data.tiles[x + ',' + z]; if (t && t.t === 'crop') return true; }
    return false;
  };
  Game.suggestRanch2 = function (noCrops) {   // أفضل أرض للبقر والجاموس: الأرض المحروثة (أقل محاصيل)
    var d = Game.data, best = null, bn = 1e9;
    d.chunks.forEach(function (ck) {
      if (ck === '0,0' || ck === d.ranch || ck === d.ranch2 || ck === d.ranch3) return;
      var p = ck.split(','), n = 0, x, z, t;
      for (z = p[1] * C.PITCH; z < p[1] * C.PITCH + C.CHUNK; z++) for (x = p[0] * C.PITCH; x < p[0] * C.PITCH + C.CHUNK; x++) { t = d.tiles[x + ',' + z]; if (t && t.t === 'crop') n += 5; else if (t) n += 1; }
      if (n < bn) { bn = n; best = ck; }
    });
    return best;
  };
  Game.reset = function () { FW.Save.clear(); Game.data = Game.newData(); Game.emit('reset'); };

  /* ---------- استعلامات ---------- */
  Game.isHouse = function (x, z) { var c = Grid.chunkOf(x, z); return !!c && c.cx === 0 && c.cz === 0; }; // أرض البيت كلها للبيت فقط: لا حراثة ولا زرع ولا سياج
  Game.isOwned = function (x, z) {
    var c = Grid.chunkOf(x, z);
    return !!c && Game.data.chunks.indexOf(Grid.ckey(c.cx, c.cz)) >= 0;
  };
  Game.getTile = function (x, z) { return Game.data.tiles[Grid.key(x, z)] || null; };
  Game.landPrice = function () { return C.LAND_BASE * Game.data.chunks.length; };
  Game.canBuyChunk = function (cx, cz) {
    var d = Game.data, k = Grid.ckey(cx, cz);
    if (cx < -1 || cx > 1 || cz < -1 || cz > 1) return { ok: false, msg: 'خارج حدود العالم' };
    if (d.chunks.indexOf(k) >= 0) return { ok: false, msg: 'هذه الأرض ملكك بالفعل' };
    var adj = d.chunks.some(function (o) {
      var p = o.split(','); return Math.abs(p[0] - cx) + Math.abs(p[1] - cz) === 1;
    });
    if (!adj) return { ok: false, adjacent: false, msg: 'يمكنك شراء الأراضي المجاورة لمزرعتك فقط' };
    var price = Game.landPrice();
    if (d.coins < price) return { ok: false, adjacent: true, msg: 'تحتاج ' + price + ' 🪙', price: price };
    return { ok: true, adjacent: true, price: price };
  };

  /* ---------- النمو ---------- */
  function growMs(t) { return CR[t.c].time * 1000; }
  Game.advance = function (t, now) {
    var from = t.last || now;
    var wet = Math.max(0, Math.min(now, t.wetUntil || 0) - from);
    t.grown = Math.min(growMs(t), (t.grown || 0) + wet);
    t.last = now;
  };
  Game.progress = function (t, now) {
    if (now !== undefined) Game.advance(t, now);
    return Math.min(1, (t.grown || 0) / growMs(t));
  };
  Game.isRipe = function (t) { return (t.grown || 0) >= growMs(t); };
  Game.isWet = function (t, now) { return !Game.isRipe(t) && (t.wetUntil || 0) > now; };
  Game.tick = function (now) {
    var tiles = Game.data.tiles;
    for (var k in tiles) if (tiles[k].t === 'crop') Game.advance(tiles[k], now);
    var cp = Game.data.coop, dt = now - (cp.last || now), per = C.EGG_SEC * 1000, n;   // إنتاج البيض (يستمر أثناء غياب اللاعب)
    if (dt > 0 && cp.hens > 0) {
      cp.acc += dt * cp.hens; n = Math.floor(cp.acc / per);
      if (n > 0) { cp.acc -= n * per; cp.eggs = Math.min(C.EGG_CAP, cp.eggs + n); Game.dirty = true; }
      if (cp.eggs >= C.EGG_CAP) cp.acc = 0;
    }
    if (dt > 0 && cp.goats > 0) {
      cp.acc2 += dt * cp.goats; n = Math.floor(cp.acc2 / (C.MILK_SEC * 1000));
      if (n > 0) { cp.acc2 -= n * C.MILK_SEC * 1000; cp.milk = Math.min(C.MILK_CAP, cp.milk + n); Game.dirty = true; }
      if (cp.milk >= C.MILK_CAP) cp.acc2 = 0;
    }
    cp.last = now;
    var c3 = Game.data.coop3;
    if (dt > 0 && c3.sheep > 0) {
      c3.acc += dt * c3.sheep; n = Math.floor(c3.acc / (C.WOOL_SEC * 1000));
      if (n > 0) { c3.acc -= n * C.WOOL_SEC * 1000; c3.wool = Math.min(C.PROD3_CAP, c3.wool + n); Game.dirty = true; }
      if (c3.wool >= C.PROD3_CAP) c3.acc = 0;
    }
    if (dt > 0 && c3.ostr > 0) {
      c3.acc2 += dt * c3.ostr; n = Math.floor(c3.acc2 / (C.OEGG_SEC * 1000));
      if (n > 0) { c3.acc2 -= n * C.OEGG_SEC * 1000; c3.oeggs = Math.min(C.PROD3_CAP, c3.oeggs + n); Game.dirty = true; }
      if (c3.oeggs >= C.PROD3_CAP) c3.acc2 = 0;
    }
    var c2 = Game.data.coop2;
    if (dt > 0 && c2.cows > 0) {
      c2.acc += dt * c2.cows; n = Math.floor(c2.acc / (C.COWMILK_SEC * 1000));
      if (n > 0) { c2.acc -= n * C.COWMILK_SEC * 1000; c2.milk = Math.min(C.MILK2_CAP, c2.milk + n); Game.dirty = true; }
      if (c2.milk >= C.MILK2_CAP) c2.acc = 0;
    }
    if (dt > 0 && c2.buffs > 0) {
      c2.acc2 += dt * c2.buffs; n = Math.floor(c2.acc2 / (C.BUFMILK_SEC * 1000));
      if (n > 0) { c2.acc2 -= n * C.BUFMILK_SEC * 1000; c2.milk = Math.min(C.MILK2_CAP, c2.milk + n); Game.dirty = true; }
      if (c2.milk >= C.MILK2_CAP) c2.acc2 = 0;
    }
  };

  /* ---------- الإجراءات ---------- */
  function fail(msg) { return { ok: false, msg: msg }; }
  function changed(x, z) { Game.emit('tile', { x: x, z: z }); Game.emit('inv'); }

  Game.apply = function (tool, x, z, now) {
    now = now || Date.now();
    var d = Game.data;
    if (!Grid.inBounds(x, z) || Grid.chunkOf(x, z) === null) return fail('هذه قناة ماء 💧');
    if (!Game.isOwned(x, z)) return fail('هذه الأرض ليست ملكك');
    if (Game.isHouse(x, z)) return fail('هذا بيت المزارع 🏠');
    if (Game.isRanch(x, z)) return fail('هذه أرض الحظيرة 🐔🐐');
    var k = Grid.key(x, z), t = d.tiles[k] || null;

    switch (tool) {
      case 'info':
        if (t && t.t === 'crop') {
          var def = CR[t.c], p = Math.floor(Game.progress(t, now) * 100);
          if (Game.isRipe(t)) return { ok: true, msg: def.icon + ' ' + def.name + ': ناضج! جاهز للحصاد' };
          return { ok: true, msg: def.icon + ' ' + def.name + ': ' + p + '٪ ' + (Game.isWet(t, now) ? '(مروي 💧)' : '(يحتاج ري)') };
        }
        if (t && t.t === 'soil') return { ok: true, msg: 'تربة محروثة' };
        if (t && t.t === 'fence') return { ok: true, msg: 'سياج' };
        return { ok: true, msg: 'أرض عشبية' };

      case 'hoe':
        if (!t) { d.tiles[k] = { t: 'soil' }; changed(x, z); return { ok: true }; }
        return fail(t.t === 'fence' ? 'هنا سياج' : t.t === 'crop' ? 'يوجد محصول هنا' : 'الأرض محروثة بالفعل');

      case 'plant':
        if (!t) return fail('احرث الأرض أولاً ⛏️');
        if (t.t === 'fence') return fail('هنا سياج');
        if (t.t === 'crop') return fail('يوجد محصول هنا');
        var id = d.seed;
        if (!CR[id]) return fail('اختر نوع البذور');
        if (d.seeds[id] <= 0) return { ok: false, needSeeds: true, msg: 'لا توجد بذور ' + CR[id].name + ' — اشترِ من المتجر' };
        d.seeds[id]--;
        d.tiles[k] = { t: 'crop', c: id, grown: 0, wetUntil: 0, last: now };
        changed(x, z); return { ok: true };

      case 'water':
        if (!t || t.t !== 'crop') return fail('لا يوجد محصول للري');
        Game.advance(t, now);
        if (Game.isRipe(t)) return fail('المحصول ناضج، احصده 🧺');
        t.wetUntil = now + growMs(t) * C.WET_FACTOR;
        changed(x, z); return { ok: true };

      case 'harvest':
        if (!t || t.t !== 'crop') return fail('لا يوجد محصول للحصاد');
        Game.advance(t, now);
        if (!Game.isRipe(t)) return fail('لم ينضج بعد');
        var cd = CR[t.c];
        d.crops[t.c] += cd.yield;
        d.tiles[k] = { t: 'soil' };
        changed(x, z); return { ok: true, msg: '+' + cd.yield + ' ' + cd.icon, harvested: t.c };

      case 'fence':
        if (t) return fail(t.t === 'fence' ? 'هنا سياج بالفعل' : 'الأرض مشغولة');
        if (d.coins < C.FENCE_COST) return fail('تحتاج ' + C.FENCE_COST + ' 🪙');
        d.coins -= C.FENCE_COST; d.tiles[k] = { t: 'fence' };
        changed(x, z); return { ok: true };

      case 'remove':
        if (!t) return fail('لا شيء للإزالة');
        if (t.t === 'fence') d.coins += 1;
        if (t.t === 'crop') d.tiles[k] = { t: 'soil' }; else delete d.tiles[k];
        changed(x, z); return { ok: true };
    }
    return fail('أداة غير معروفة');
  };

  Game.applyChunk = function (tool, cx, cz) {
    var now = Date.now(), n = 0, x, z, t, r, want = tool === 'plant' ? 'soil' : 'crop';
    for (z = cz * C.PITCH; z < cz * C.PITCH + C.CHUNK; z++) for (x = cx * C.PITCH; x < cx * C.PITCH + C.CHUNK; x++) {
      t = Game.getTile(x, z);
      if (tool === 'hoe') { if (t || Game.isHouse(x, z) || Game.isRanch(x, z)) continue; }   // حراثة كل الأرض الفارغة دفعة واحدة
      else {
        if (!t || t.t !== want) continue;
        if (want === 'crop') {
          Game.advance(t, now);
          if (tool === 'water' && (Game.isRipe(t) || Game.isWet(t, now))) continue;
          if (tool === 'harvest' && !Game.isRipe(t)) continue;
        }
      }
      r = Game.apply(tool, x, z, now); if (r.ok) n++; else if (r.needSeeds) return n;
    }
    return n;
  };

  /* ---------- المتجر ---------- */
  Game.buySeed = function (id, n) {
    var def = CR[id], d = Game.data; n = n || 1;
    if (!def) return fail('نوع غير معروف');
    if (d.coins < def.seed * n) return fail('عملاتك لا تكفي');
    d.coins -= def.seed * n; d.seeds[id] += n; Game.emit('inv'); return { ok: true };
  };
  Game.sell = function (id) {
    var def = CR[id], d = Game.data, n = d.crops[id] || 0;
    if (!def || n <= 0) return fail('لا يوجد ما يُباع');
    d.coins += n * def.price; d.crops[id] = 0; Game.emit('inv');
    return { ok: true, msg: 'بعت ' + n + ' ' + def.icon + ' بـ ' + (n * def.price) + ' 🪙' };
  };
  Game.buyChunk = function (cx, cz) {
    var r = Game.canBuyChunk(cx, cz);
    if (!r.ok) return r;
    Game.data.coins -= r.price;
    Game.data.chunks.push(Grid.ckey(cx, cz));
    Game.emit('chunks', { cx: cx, cz: cz }); Game.emit('inv');
    return { ok: true, msg: 'تم شراء الأرض 🎉' };
  };
  /* ---------- الدجاج والبيض ---------- */
  Game.buyHen = function () {
    var d = Game.data, cp = d.coop;
    if (!d.ranch) return fail('خصّص أرضاً للحظيرة أولاً');
    if (cp.hens >= C.PEN_MAX) return fail('الحظيرة ممتلئة');
    if (d.coins < C.HEN_COST) return fail('تحتاج ' + C.HEN_COST + ' 🪙');
    d.coins -= C.HEN_COST; cp.hens++; Game.emit('inv');
    return { ok: true, msg: 'اشتريت دجاجة 🐔' };
  };
  Game.buyGoat = function () {
    var d = Game.data, cp = d.coop;
    if (!d.ranch) return fail('خصّص أرضاً للحظيرة أولاً');
    if (cp.goats >= C.GOAT_MAX) return fail('حظيرة الماعز ممتلئة');
    if (d.coins < C.GOAT_COST) return fail('تحتاج ' + C.GOAT_COST + ' 🪙');
    d.coins -= C.GOAT_COST; cp.goats++; Game.emit('inv');
    return { ok: true, msg: 'اشتريت ماعزاً 🐐' };
  };
  Game.buyCow = function () {
    var d = Game.data, c = d.coop2;
    if (!d.ranch2) return fail('خصّص أرضاً لحظيرة البقر والجاموس أولاً');
    if (c.cows >= C.COW_MAX) return fail('حظيرة البقر ممتلئة');
    if (d.coins < C.COW_COST) return fail('تحتاج ' + C.COW_COST + ' 🪙');
    d.coins -= C.COW_COST; c.cows++; Game.emit('inv'); return { ok: true, msg: 'اشتريت بقرة 🐄' };
  };
  Game.buyBuff = function () {
    var d = Game.data, c = d.coop2;
    if (!d.ranch2) return fail('خصّص أرضاً لحظيرة البقر والجاموس أولاً');
    if (c.buffs >= C.BUF_MAX) return fail('حظيرة الجاموس ممتلئة');
    if (d.coins < C.BUF_COST) return fail('تحتاج ' + C.BUF_COST + ' 🪙');
    d.coins -= C.BUF_COST; c.buffs++; Game.emit('inv'); return { ok: true, msg: 'اشتريت جاموسة 🐃' };
  };
  Game.buySheep = function () {
    var d = Game.data, c = d.coop3;
    if (!d.ranch3) return fail('خصّص أرضاً لحظيرة النعاج والنعام أولاً');
    if (c.sheep >= C.SHEEP_MAX) return fail('حظيرة النعاج ممتلئة');
    if (d.coins < C.SHEEP_COST) return fail('تحتاج ' + C.SHEEP_COST + ' 🪙');
    d.coins -= C.SHEEP_COST; c.sheep++; Game.emit('inv'); return { ok: true, msg: 'اشتريت نعجة 🐑' };
  };
  Game.buyOstrich = function () {
    var d = Game.data, c = d.coop3;
    if (!d.ranch3) return fail('خصّص أرضاً لحظيرة النعاج والنعام أولاً');
    if (c.ostr >= C.OSTR_MAX) return fail('حظيرة النعام ممتلئة');
    if (d.coins < C.OSTR_COST) return fail('تحتاج ' + C.OSTR_COST + ' 🪙');
    d.coins -= C.OSTR_COST; c.ostr++; Game.emit('inv'); return { ok: true, msg: 'اشتريت نعامة 🦤' };
  };
  Game.collectProd3 = function () {
    var d = Game.data, w = d.coop3.wool, e = d.coop3.oeggs;
    if (w + e <= 0) return fail('لا يوجد شيء للجمع');
    d.stock3.wool += w; d.stock3.oeggs += e; d.coop3.wool = 0; d.coop3.oeggs = 0; Game.emit('inv');
    return { ok: true, msg: 'جمعت ' + w + ' 🧶 و ' + e + ' 🥚' };
  };
  Game.sellProd3 = function () {
    var d = Game.data, w = d.stock3.wool, e = d.stock3.oeggs, v = w * C.WOOL_PRICE + e * C.OEGG_PRICE;
    if (w + e <= 0) return fail('لا يوجد شيء للبيع');
    d.coins += v; d.stock3.wool = 0; d.stock3.oeggs = 0; Game.emit('inv');
    return { ok: true, msg: 'بعت بـ ' + v + ' 🪙' };
  };
  Game.collectMilk2 = function () {
    var d = Game.data, n = d.coop2.milk;
    if (n <= 0) return fail('لا يوجد حليب');
    d.milk2Stock += n; d.coop2.milk = 0; Game.emit('inv'); return { ok: true, n: n, msg: 'جمعت ' + n + ' 🥛' };
  };
  Game.sellMilk2 = function () {
    var d = Game.data, n = d.milk2Stock;
    if (n <= 0) return fail('لا يوجد حليب للبيع');
    d.coins += n * C.MILK2_PRICE; d.milk2Stock = 0; Game.emit('inv');
    return { ok: true, n: n, msg: 'بعت ' + n + ' 🥛 بـ ' + (n * C.MILK2_PRICE) + ' 🪙' };
  };
  Game.collectMilk = function () {
    var d = Game.data, n = d.coop.milk;
    if (n <= 0) return fail('لا يوجد حليب');
    d.milkStock += n; d.coop.milk = 0; Game.emit('inv');
    return { ok: true, n: n, msg: 'جمعت ' + n + ' 🥛' };
  };
  Game.sellMilk = function () {
    var d = Game.data, n = d.milkStock;
    if (n <= 0) return fail('لا يوجد حليب للبيع');
    d.coins += n * C.MILK_PRICE; d.milkStock = 0; Game.emit('inv');
    return { ok: true, n: n, msg: 'بعت ' + n + ' 🥛 بـ ' + (n * C.MILK_PRICE) + ' 🪙' };
  };
  Game.collectEggs = function () {
    var d = Game.data, n = d.coop.eggs;
    if (n <= 0) return fail('لا يوجد بيض في الحظيرة');
    d.eggStock += n; d.coop.eggs = 0; Game.emit('inv');
    return { ok: true, n: n, msg: 'جمعت ' + n + ' 🥚' };
  };
  Game.sellEggs = function () {
    var d = Game.data, n = d.eggStock;
    if (n <= 0) return fail('لا يوجد بيض للبيع');
    d.coins += n * C.EGG_PRICE; d.eggStock = 0; Game.emit('inv');
    return { ok: true, n: n, msg: 'بعت ' + n + ' 🥚 بـ ' + (n * C.EGG_PRICE) + ' 🪙' };
  };
  Game.setAuto = function (v) { Game.data.auto = !!v; Game.emit('pref'); };
  Game.setPref = function (k, v) { Game.data[k] = v; Game.emit('pref'); };
})();
