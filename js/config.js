/* الإعدادات الثابتة وتعريف المحاصيل */
(function () {
  var FW = window.FW = window.FW || {};
  FW.CONFIG = {
    VERSION: 1, BUILD: 'v15',
    SAVE_KEY: 'farmworld_save_v1',
    CHUNK: 10,          // أبعاد الأرض الواحدة 10×10
    PITCH: 11,          // 10 مربعات + قناة ماء واحدة
    MIN: -12, MAX: 21,  // حدود العالم (3×3 أراضٍ)
    START_COINS: 120,
    FENCE_COST: 2,
    LAND_BASE: 150,     // سعر الأرض = LAND_BASE × عدد الأراضي المملوكة
    WET_FACTOR: 0.6,    // مدة بقاء التربة مبللة نسبةً إلى زمن النمو
    AUTOSAVE_MS: 5000,
    EGG_SEC: 150,       // كل دجاجة تبيض بيضة كل 40 ثانية
    EGG_CAP: 60,        // أقصى بيض يتجمع في الحظيرة
    EGG_PRICE: 6,       // سعر البيضة في المتجر
    HEN_COST: 60,       // سعر الدجاجة
    PEN_MAX: 10,        // سعة حظيرة الدجاج
    GOAT_COST: 150, GOAT_MAX: 6, MILK_SEC: 240, MILK_CAP: 40, MILK_PRICE: 14,   // الماعز والحليب
    COW_COST: 300, COW_MAX: 4, BUF_COST: 400, BUF_MAX: 4, COWMILK_SEC: 300, BUFMILK_SEC: 360, MILK2_CAP: 40, MILK2_PRICE: 22,   // البقر والجاموس
    SHEEP_COST: 200, SHEEP_MAX: 6, OSTR_COST: 500, OSTR_MAX: 3, WOOL_SEC: 420, OEGG_SEC: 900, PROD3_CAP: 30, WOOL_PRICE: 12, OEGG_PRICE: 60,   // النعاج والنعام
    HOUSE: { x: 3, z: 3, w: 4, d: 4 },  // بيت المزارع الكبير مع الحوش
    // الشاحنة: تجي للمزرعة، تحمّل كل المنتجات، تروح تبيعها بالسوق وترجع بالعملات (المدد بالمللي ثانية)
    TRUCK: {
      ARR: 14000, LOAD: 3000, LEAVE: 14000,     // وصول، تحميل، مغادرة
      TRIP: 90000, TRIP_MIN: 60000, TRIP_LVL: 500,   // مدة الرحلة الكاملة (تقل 0.5 ثانية كل مستوى لحد 40 ثانية)
      AUTO_EVERY: 90000, AUTO_MIN: 8,          // الزيارة التلقائية: كل 90 ثانية إذا اجتمع 8 منتجات أو أكثر
      BONUS: 1.15, BONUS_LVL: 0.01, BONUS_MAX: 1.6,   // سعر أعلى من المتجر +15% ويزيد 1% كل مستوى (لحد +60%)
      STOP: { x: 4.5, z: 10.8 }                // مكان وقوف الشاحنة قدام بيت المزارع
    }
  };
  // time: زمن النمو بالثواني (مع الري) | seed: سعر البذرة | price: سعر بيع الوحدة
  FW.CROPS = {
    wheat:  { id: 'wheat',  name: 'حنطة', icon: '🌾', seed: 4,  time: 45, yield: 2, price: 5,
              stalk: [0x7fcf5a, 0x93c94d, 0xd9c36a], head: [0x7fcf5a, 0xa7cf55, 0xe8c860], grid: 3, height: 0.7 },
    barley: { id: 'barley', name: 'شعير', icon: '🌿', seed: 6,  time: 60, yield: 2, price: 7,
              stalk: [0x7fcf5a, 0x8fc450, 0xcfb066], head: [0x7fcf5a, 0x9fc653, 0xd6a649], grid: 3, height: 0.65 },
    corn:   { id: 'corn',   name: 'ذرة',  icon: '🌽', seed: 10, time: 90, yield: 3, price: 8,
              stalk: [0x6fc24f, 0x6bbd45, 0x8fb347], head: [0x6fc24f, 0xb9d36a, 0xf3cf3a], grid: 2, height: 1.0 }
  };
  FW.CROPS.fava   = { id: 'fava',   name: 'فول',    icon: '🫘', seed: 8,  time: 70,  yield: 3, price: 9,  stalk: [0x7fcf5a, 0x6fbf4a, 0x8aa84a], head: [0x7fcf5a, 0x6fbf4a, 0x8aa84a], grid: 3, height: 0.8 };
  FW.CROPS.strawb = { id: 'strawb', name: 'فراولة', icon: '🍓', seed: 12, time: 80,  yield: 3, price: 12, stalk: [0x7fcf5a, 0x5fae3a, 0x4f9a3a], head: [0xffffff, 0xe84a5a, 0xd9283a], grid: 3, height: 0.4 };
  FW.CROPS.melon  = { id: 'melon',  name: 'بطيخ',   icon: '🍉', seed: 20, time: 120, yield: 2, price: 24, stalk: [0x7fcf5a, 0x5fae3a, 0x4f9a3a], head: [0x7fcf5a, 0x4f9a3a, 0x2f7a35], grid: 2, height: 0.4 };
  FW.CROP_ORDER = ['wheat', 'barley', 'corn', 'fava', 'strawb', 'melon'];
  FW.TOOLS = [
    { id: 'info',    icon: '👆', name: 'معلومات' },
    { id: 'hoe',     icon: '⛏️', name: 'حراثة' },
    { id: 'plant',   icon: '🌱', name: 'بذر' },
    { id: 'water',   icon: '💧', name: 'ري' },
    { id: 'harvest', icon: '🧺', name: 'حصاد' },
    { id: 'fence',   icon: '🚧', name: 'سياج' },
    { id: 'remove',  icon: '🗑️', name: 'إزالة' }
  ];
})();
