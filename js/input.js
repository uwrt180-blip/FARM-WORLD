/* التحكم باللمس: سحب = تحريك | قرصة = تقريب | نقرة = تنفيذ الأداة | وضع الرسم = سحب لتطبيق الأداة */
(function () {
  var FW = window.FW, W = FW.World, G = FW.Game;
  FW.Input = {
    init: function (canvas, cb) {
      var ptrs = {}, start = null, moved = false, lastKey = null, pinch = null;
      function count() { return Object.keys(ptrs).length; }
      function pts() { return Object.keys(ptrs).map(function (k) { return ptrs[k]; }); }
      function pinchInfo() {
        var a = pts(); return { d: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1, x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2 };
      }
      function paintAt(x, y) {
        var t = W.tileFromClient(x, y); if (!t) return;
        var k = t.x + ',' + t.z; if (k === lastKey) return; lastKey = k;
        W.setCursor(t.x, t.z); cb.onPaint(t.x, t.z);
      }
      function pan(fromX, fromY, toX, toY) {
        var a = W.groundPoint(fromX, fromY), b = W.groundPoint(toX, toY);
        if (a && b) W.panBy(a.x - b.x, a.z - b.z);
      }

      canvas.addEventListener('pointerdown', function (e) {
        try { canvas.setPointerCapture(e.pointerId); } catch (x) {}
        ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
        if (count() === 1) { start = { x: e.clientX, y: e.clientY }; moved = false; lastKey = null; }
        else if (count() === 2) { moved = true; var p = pinchInfo(); pinch = { d: p.d, z: W.getZoom(), x: p.x, y: p.y }; }
        e.preventDefault();
      });

      canvas.addEventListener('pointermove', function (e) {
        var prev = ptrs[e.pointerId];
        if (!prev) {                      // تمرير الماوس على سطح المكتب
          var t = W.tileFromClient(e.clientX, e.clientY); if (t) W.setCursor(t.x, t.z); return;
        }
        ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
        if (count() >= 2 && pinch) {
          var p = pinchInfo();
          pan(pinch.x, pinch.y, p.x, p.y);
          W.setZoom(pinch.z * p.d / pinch.d);
          pinch.x = p.x; pinch.y = p.y;
        } else if (count() === 1) {
          if (!moved && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) {
            moved = true;
            if (G.data.paint) paintAt(start.x, start.y);
          }
          if (moved) {
            if (G.data.paint) paintAt(e.clientX, e.clientY);
            else pan(prev.x, prev.y, e.clientX, e.clientY);
          }
        }
        e.preventDefault();
      });

      function up(e, allowTap) {
        if (!ptrs[e.pointerId]) return;
        var wasSingle = count() === 1;
        delete ptrs[e.pointerId];
        if (count() < 2) pinch = null;
        if (allowTap && wasSingle && !moved) {
          var bd = W.badgeAt(e.clientX, e.clientY);
          if (bd && !(FW.UI && FW.UI.pick)) { cb.onBadge(bd); return; }   // أثناء اختيار أرض الحظيرة نتجاهل الأزرار العائمة
          var t = W.tileFromClient(e.clientX, e.clientY);
          if (t) { W.setCursor(t.x, t.z); cb.onTap(t.x, t.z); }
        }
      }
      canvas.addEventListener('pointerup', function (e) { up(e, true); });
      canvas.addEventListener('pointercancel', function (e) { up(e, false); });
      canvas.addEventListener('wheel', function (e) {
        e.preventDefault(); W.setZoom(W.getZoom() * (e.deltaY < 0 ? 1.1 : 0.91));
      }, { passive: false });
      canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    }
  };
})();
