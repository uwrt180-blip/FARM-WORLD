/* نقطة التشغيل */
(function () {
  var FW = window.FW;
  function boot() {
    var boot = document.getElementById('boot');
    FW.Game.load();
    FW.World.init(document.getElementById('gl'));
    FW.Game.on(FW.World.onGameEvent);
    FW.UI.init();
    FW.Input.init(document.getElementById('gl'), {
      onTap: function (x, z) { FW.UI.onTap(x, z); },
      onPaint: function (x, z) { FW.UI.onPaint(x, z); },
      onBadge: function (b) { FW.UI.onBadge(b); }
    });

    setInterval(function () { var now = Date.now(); FW.Game.tick(now); FW.World.tickVisuals(now); }, 1000);
    setInterval(function () { if (FW.Game.dirty) FW.Game.save(); }, FW.CONFIG.AUTOSAVE_MS);
    function flush() { FW.Game.save(); }
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', function () { if (document.hidden) flush(); });

    (function loop() { FW.World.render(); requestAnimationFrame(loop); })();
    boot.classList.add('gone');
    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js?v=12').catch(function () {});
  }
  window.addEventListener('load', boot);
})();
