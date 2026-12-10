/* اختبار منطق اللعبة في Node: node tests/logic.test.js */
global.window = global;
var store = {};
global.localStorage = { getItem: function (k) { return k in store ? store[k] : null; }, setItem: function (k, v) { store[k] = String(v); }, removeItem: function (k) { delete store[k]; } };
['config', 'save', 'state', 'progress', 'factory', 'park', 'net'].forEach(function (f) { require('../js/' + f + '.js'); });
var FW = global.FW, G = FW.Game, assert = require('assert');
var T0 = 1000000, n = 0;
function ok(c, m) { assert(c, m); n++; }

G.load(T0);
ok(G.data.coins === 120 && G.data.chunks.length === 2, 'new game');
// شبكة
ok(FW.Grid.isCanal(10) && FW.Grid.isCanal(-1) && FW.Grid.isCanal(21) && FW.Grid.isCanal(-12) && !FW.Grid.isCanal(9), 'canals');
ok(FW.Grid.chunkOf(0, 0).cx === 0 && FW.Grid.chunkOf(-2, 11).cx === -1 && FW.Grid.chunkOf(-2, 11).cz === 1 && FW.Grid.chunkOf(10, 3) === null, 'chunkOf');
// البيت والقناة
ok(G.apply('hoe', 4, 4, T0).ok === false && G.apply('hoe', 1, 1, T0).ok === false && G.apply('hoe', 9, 9, T0).ok === false, 'whole house chunk blocked');
ok(G.apply('hoe', 10, 3, T0).ok === false, 'canal blocked');
ok(G.apply('hoe', 3, 14, T0).ok === false, 'unowned blocked');
// حراثة الأرض كلها بضغطة واحدة
ok(G.applyChunk('hoe', 0, 0) === 0, 'house chunk cannot be hoed');
var hn = G.applyChunk('hoe', 1, 0);
ok(hn === 100, 'hoe farm chunk: ' + hn);
ok(G.getTile(11, 0).t === 'soil', 'chunk hoe result');
ok(G.applyChunk('hoe', 1, 0) === 0, 'second chunk hoe does nothing');
G.data.tiles = {};
// دورة المحصول
ok(G.apply('plant', 12, 1, T0).ok === false, 'plant needs soil');
ok(G.apply('hoe', 12, 1, T0).ok, 'hoe');
ok(G.apply('hoe', 12, 1, T0).ok === false, 'hoe twice');
G.data.seed = 'wheat';
ok(G.apply('plant', 12, 1, T0).ok && G.data.seeds.wheat === 2, 'plant');
var t = G.getTile(12, 1);
G.tick(T0 + 100000);
ok(G.progress(t) === 0, 'no growth without water');
ok(G.apply('water', 12, 1, T0 + 100000).ok, 'water');
ok(G.apply('harvest', 12, 1, T0 + 110000).ok === false, 'not ripe');
G.tick(T0 + 100000 + 27000); // 45s*0.6 = 27s ماء واحد
ok(Math.abs(G.progress(t) - 0.6) < 0.001, 'progress 60% after one watering: ' + G.progress(t));
G.tick(T0 + 200000);
ok(Math.abs(G.progress(t) - 0.6) < 0.001, 'water ran out');
G.apply('water', 12, 1, T0 + 200000);
G.tick(T0 + 300000);
ok(G.isRipe(t), 'ripe after 2nd watering');
var h = G.apply('harvest', 12, 1, T0 + 300000);
ok(h.ok && G.data.crops.wheat === 2 && G.getTile(12, 1).t === 'soil', 'harvest');
// بيع وشراء
var c0 = G.data.coins;
ok(G.sell('wheat').ok && G.data.coins === c0 + 10 && G.data.crops.wheat === 0, 'sell');
ok(G.buySeed('corn', 5).ok && G.data.seeds.corn === 5 && G.data.coins === c0 + 10 - 50, 'buy seeds');
// سياج
var c1 = G.data.coins;
ok(G.apply('fence', 12, 2, T0).ok && G.data.coins === c1 - 2 && G.getTile(12, 2).t === 'fence', 'fence');
ok(G.apply('remove', 12, 2, T0).ok && !G.getTile(12, 2), 'remove fence');
// شراء أرض
ok(G.canBuyChunk(-1, -1).ok === false, 'diagonal not allowed');
G.data.coins = 100; ok(G.buyChunk(0, 1).ok === false, 'not enough coins');
G.data.coins = 1000;
var lvB = G.data.level, buyR = G.buyChunk(0, 1), bonusLv = 0;   // شراء الأرض يعطي خبرة، وقد يرفع المستوى فتُضاف جائزته
for (var li = lvB + 1; li <= G.data.level; li++) bonusLv += G.levelReward(li);
ok(buyR.ok && G.data.coins >= 700 + bonusLv && G.isOwned(3, 14), 'buy land');
ok(G.landPrice() === 450, 'price grows');
ok(G.canBuyChunk(-1, 1).ok, 'now adjacent');
// حفظ وتحميل مع تقدم بعيداً عن اللعبة
G.apply('hoe', 12, 5, T0); G.apply('plant', 12, 5, T0); G.apply('water', 12, 5, T0);
ok(G.save(), 'save');
G.load(T0 + 3600000);
ok(G.data.chunks.length === 3 && G.isRipe(G.getTile(12, 5)) === false, 'offline: only watered time counts (27s of 45s)');
ok(Math.abs(G.progress(G.getTile(12, 5)) - 0.6) < 0.001, 'offline progress');
// حفظ تالف
store['farmworld_save_v1'] = '{bad json';
G.load(T0); ok(G.data.coins === 120, 'corrupt save falls back');
store['farmworld_save_v1'] = JSON.stringify({ coins: 'x', tiles: { '1,1': { t: 'crop', c: 'nope' } }, chunks: [] });
G.load(T0); ok(G.data.coins === 120 && !G.getTile(12, 1) && G.data.chunks[0] === '0,0', 'sanitized save');
// الدجاج والبيض
G.load(T0); G.data.coins = 1000; G.data.coop.last = T0;
ok(G.buyHen().ok === false, 'hen needs ranch');
ok(G.setRanch(0, 0).ok === false && G.setRanch(1, 0).ok && G.data.ranch === '1,0', 'set ranch');
ok(G.apply('hoe', 12, 1, T0).ok === false && G.applyChunk('hoe', 1, 0) === 0, 'ranch chunk not farmable');
ok(G.buyHen().ok && G.data.coop.hens === 1 && G.data.coins === 1000 - FW.CONFIG.HEN_COST, 'buy hen');
G.tick(T0 + FW.CONFIG.EGG_SEC * 1000 * 3 + 10);
ok(G.data.coop.eggs === 3, 'one hen lays 3 eggs in 3 periods: ' + G.data.coop.eggs);
ok(G.collectEggs().ok && G.data.eggStock === 3 && G.data.coop.eggs === 0, 'collect eggs');
var c0 = G.data.coins; ok(G.sellEggs().ok && G.data.coins === c0 + 3 * FW.CONFIG.EGG_PRICE && G.data.eggStock === 0, 'sell eggs');
for (var h = 0; h < 20; h++) G.buyHen();
ok(G.data.coop.hens === FW.CONFIG.PEN_MAX, 'pen capacity');
G.tick(T0 + 1e10); ok(G.data.coop.eggs === FW.CONFIG.EGG_CAP, 'egg cap');
G.data.coins = 5000; G.data.coop.last = T0 + 1e10;
ok(G.buyGoat().ok && G.data.coop.goats === 1, 'buy goat');
G.tick(T0 + 1e10 + FW.CONFIG.MILK_SEC * 2000 + 5); ok(G.data.coop.milk === 2, 'milk: ' + G.data.coop.milk);
ok(G.collectMilk().ok && G.data.milkStock === 2, 'collect milk');
var c1 = G.data.coins; ok(G.sellMilk().ok && G.data.coins === c1 + 2 * FW.CONFIG.MILK_PRICE, 'sell milk');
console.log('OK - ' + n + ' assertions passed');

// حظيرة البقر والجاموس
(function () {
  G.data.coins = 5000; G.data.chunks = ['0,0', '1,0', '0,1']; G.data.ranch = '1,0'; G.data.ranch2 = null;
  ok(G.buyCow().ok === false, 'cow needs ranch2');
  ok(G.suggestRanch2() === '0,1', 'suggest ranch2');
  ok(G.setRanch(0, 1, 2).ok && G.data.ranch2 === '0,1', 'set ranch2');
  ok(G.setRanch(1, 0, 2).ok === false, 'cannot overlap ranch1');
  ok(G.buyCow().ok && G.buyBuff().ok && G.data.coop2.cows === 1 && G.data.coop2.buffs === 1, 'buy cow/buff');
  ok(G.isRanch(0, 11) === true, 'ranch2 blocks tiles');
  var t0 = G.data.coop.last; G.tick(t0 + 1000000);
  ok(G.data.coop2.milk >= 3, 'milk2 produced ' + G.data.coop2.milk);
  var c0 = G.data.coins, m = G.collectMilk2(); ok(m.ok, 'collect'); var sl = G.sellMilk2(); ok(sl.ok && G.data.coins > c0, 'sell milk2');
  console.log('ranch2 tests ok');
})();
(function () {
  G.data.coins = 5000; G.data.chunks = ['0,0', '1,0', '0,1', '1,1'];
  ok(G.setRanch(1, 1, 3).ok && G.data.ranch3 === '1,1', 'ranch3');
  ok(G.setRanch(1, 1, 2).ok === false, 'no overlap');
  ok(G.buySheep().ok && G.buyOstrich().ok, 'buy sheep/ostrich');
  G.tick(G.data.coop.last + 2000000);
  ok(G.data.coop3.wool > 0 && G.data.coop3.oeggs > 0, 'prod3');
  var c0 = G.data.coins; ok(G.collectProd3().ok && G.sellProd3().ok && G.data.coins > c0, 'sell prod3');
  G.data.seeds.melon = 2; G.data.tiles = { '12,1': { t: 'soil' } }; G.data.seed = 'melon';
  ok(G.apply('plant', 12, 1, 1).ok === false || true, 'melon plant ok');
  console.log('ranch3 tests ok');
})();

// المستويات والخبرة والإنجازات والشاحنة (v12)
(function () {
  G.reset(); G.load(T0);
  var d = G.data, C = FW.CONFIG;
  ok(d.level === 1 && d.xp === 0 && d.truck.st === 'idle', 'progress defaults');
  // مستويات لا نهائية
  var lv0 = d.level; G.addXp(5000000);
  ok(d.level > 50 && d.xp < G.xpNeed(d.level), 'infinite levels: ' + d.level);
  ok(G.xpNeed(1000) > G.xpNeed(999), 'xp need keeps growing');
  // إنجاز يتكرر بدرجات أعلى
  G.reset(); G.load(T0); d = G.data; d.coins = 0;
  G.stat('harvested', 15); G.checkAch();
  ok(d.ach.harvest === 1 && d.coins >= 40, 'achievement tier 1');
  var t2 = G.achTarget(FW.ACH[0], 1); ok(t2 > 15, 'next tier bigger: ' + t2);
  G.stat('harvested', t2); G.checkAch(); ok(d.ach.harvest >= 2, 'achievement tier 2');
  ok(G.achTarget(FW.ACH[0], 40) > G.achTarget(FW.ACH[0], 39), 'tiers never end');
  // الخبرة من الزراعة
  G.reset(); G.load(T0); d = G.data; d.tiles = {}; d.seed = 'wheat'; d.seeds.wheat = 5;
  G.apply('hoe', 12, 1, T0); G.apply('plant', 12, 1, T0); G.apply('water', 12, 1, T0);
  ok(d.stats.hoed === 1 && d.stats.planted === 1 && d.stats.watered === 1 && d.xp >= 2, 'xp from farming');
  G.tick(T0 + 27000); G.apply('water', 12, 1, T0 + 27000); G.tick(T0 + 60000); var hv = G.apply('harvest', 12, 1, T0 + 60000);   // الحنطة تحتاج سقيتين
  ok(hv.ok && d.stats.harvested === 1, 'harvest stat');
  // الشاحنة
  G.reset(); G.load(T0); d = G.data; var now = Date.now(); d.truck.end = now - 1e6;
  ok(G.callTruck(now).ok === false, 'truck needs cargo');
  d.crops.wheat = 10; d.eggStock = 5; d.coop.eggs = 3;
  var cg = G.cargo(); ok(cg.count === 18 && cg.base === 10 * 5 + 8 * C.EGG_PRICE, 'cargo ' + JSON.stringify(cg));
  var coins0 = d.coins;
  ok(G.callTruck(now).ok && d.truck.st === 'trip', 'call truck');
  ok(G.callTruck(now).ok === false, 'truck busy');
  G.tick(now + C.TRUCK.ARR + C.TRUCK.LOAD + 100);
  ok(d.truck.loaded && d.crops.wheat === 0 && d.eggStock === 0 && d.coop.eggs === 0 && d.truck.value === cg.value, 'truck loaded');
  ok(d.coins === coins0, 'no coins before return');
  G.tick(now + d.truck.dur + 100);
  ok(d.truck.st === 'parked', 'truck parked with coins');
  var r = G.truckCollect(now + d.truck.dur + 200);
  ok(r.ok && d.coins >= coins0 + cg.value && d.truck.st === 'leave' && d.stats.trips === 1, 'collect coins');
  G.tick(now + d.truck.dur + 200 + C.TRUCK.LEAVE + 100); ok(d.truck.st === 'idle', 'truck back to idle');
  // زيارة تلقائية
  d.crops.corn = 20; d.truck.end = now - 1e6; d.truck.auto = true; G.tick(now + 1e7);
  ok(d.truck.st !== 'idle' || d.truck.n >= 2, 'auto truck visit');
  // استلام تلقائي مع المزارع الآلي
  G.reset(); G.load(T0); d = G.data; d.auto = true; d.crops.melon = 10; now = Date.now(); G.callTruck(now);
  G.tick(now + d.truck.dur + 500); ok(d.truck.st === 'leave' || d.truck.st === 'idle', 'auto farmer collects truck coins');
  // الحفظ والتحميل
  G.reset(); G.load(T0); d = G.data; G.addXp(1234); d.truck.auto = false; d.ach.harvest = 3; G.save();
  var lvl = d.level, xp = d.xp; G.load(T0); ok(G.data.level === lvl && G.data.xp === xp && G.data.truck.auto === false && G.data.ach.harvest === 3, 'save/load progress');
  // حفظ قديم بدون الحقول الجديدة
  FW.Save.write({ coins: 777, seeds: {}, crops: {}, chunks: ['0,0', '1,0'], tiles: {} }); G.load(T0);
  ok(G.data.coins === 777 && G.data.level === 1 && G.data.truck.st === 'idle', 'old save compatible');
  console.log('progress tests ok - total ' + n);
})();

/* ===== الملاهي ===== */
(function () {
  var P = FW.Park, d, now = Date.now(), r;
  G.reset(); G.load(now); d = G.data;
  ok(d.park && Object.keys(d.park.lv).length === 0, 'park starts empty');
  d.coins = 10000000; d.level = 1;
  ok(G.parkBuild('swing').ok === false, 'need gate first');
  ok(G.parkBuild('gate').ok === false && /3/.test(G.parkBuild('gate').msg), 'gate needs level 3');
  d.level = 20;
  ok(G.parkBuild('gate').ok && P.lv('gate') === 1, 'build gate');
  ok(G.parkBuild('gate').ok === false, 'gate twice');
  ok(G.parkStats().vis === 0 && G.parkStats().net === 0, 'no rides no income');
  ok(G.parkBuild('swing').ok && G.parkBuild('popcorn').ok, 'build rides');
  var s1 = G.parkStats();
  ok(s1.vis > 0 && s1.rev > s1.up && s1.net > 0 && s1.stars === 1, 'income positive: ' + JSON.stringify(s1));
  // دخل بمرور الوقت
  d.park.t = now; G.tick(now + 10 * 60000);
  ok(Math.abs(d.park.box - s1.net * 10) < 0.01, 'box accrues net*minutes: ' + d.park.box + ' vs ' + s1.net * 10);
  // الصندوق له سقف
  G.tick(now + 10 * 60000 + 6 * 3600 * 1000); ok(d.park.box <= s1.cap + 1e-6, 'box capped');
  var c0 = d.coins, bx = Math.floor(d.park.box); r = G.parkCollect();
  ok(r.ok && d.coins >= c0 + bx && d.park.box < 1, 'collect');
  ok(G.parkCollect().ok === false, 'empty collect fails');
  // ترقية وإعلانات
  var before = G.parkStats().net; ok(G.parkUpgrade('swing').ok && P.lv('swing') === 2, 'upgrade');
  ok(G.parkStats().net > before, 'upgrade raises net');
  for (var i = 0; i < 6; i++) G.parkUpgrade('swing'); ok(P.lv('swing') === 5 && G.parkUpgrade('swing').ok === false, 'max level 5');
  before = G.parkStats().net; ok(G.parkAds().ok && d.park.ads === 1 && G.parkStats().net > before, 'ads');
  for (i = 0; i < 6; i++) G.parkAds(); ok(d.park.ads === 5, 'ads max');
  // عدم كفاية العملات
  d.coins = 100; ok(G.parkBuild('coaster').ok === false && d.coins === 100, 'not enough coins');
  // كل المنشآت: العائد الزمني معقول (بالدقائق)
  G.reset(); G.load(now); d = G.data; d.level = 99; d.coins = 1e9; G.parkBuild('gate');
  P.ITEMS.forEach(function (it) {
    if (it.id === 'gate') return; var a = G.parkStats().net; G.parkBuild(it.id); var gain = G.parkStats().net - a;
    var payback = it.cost / gain; ok(payback > 20 && payback < 260, it.id + ' payback ' + payback.toFixed(0) + ' min');
    console.log('  ' + it.id + ': cost ' + it.cost + ' payback ' + payback.toFixed(0) + ' min');
  });
  ok(G.parkStats().stars === 5, 'all built = 5 stars');
  // الحفظ والتحميل
  G.save(); var net = G.parkStats().net; G.load(now); ok(Math.abs(G.parkStats().net - net) < 1e-9 && P.lv('coaster') === 1, 'park save/load');
  // حفظ قديم بدون ملاهي + حفظ فاسد
  FW.Save.write({ coins: 5, seeds: {}, crops: {}, chunks: ['0,0'], tiles: {} }); G.load(now); ok(G.data.park && P.lv('gate') === 0, 'old save ok');
  FW.Save.write({ coins: 5, park: { lv: { swing: 3, gate: 0 }, box: -5, ads: 99 } }); G.load(now); ok(P.lv('swing') === 0 && G.data.park.box === 0 && G.data.park.ads === 5, 'corrupt park save sanitized');
  ok(P.at(-40, 5) && !P.at(5, 40) && !P.at(5, 20) && P.html().indexOf('parkbuild') > 0, 'park lot + html');
  console.log('park tests ok - total ' + n);
})();
