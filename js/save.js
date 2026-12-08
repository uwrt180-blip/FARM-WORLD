/* الحفظ المحلي (يعمل بدون إنترنت) */
(function () {
  var FW = window.FW, KEY = FW.CONFIG.SAVE_KEY;
  FW.Save = {
    read: function () {
      try { var s = window.localStorage.getItem(KEY); return s ? JSON.parse(s) : null; }
      catch (e) { console.warn('save read failed', e); return null; }
    },
    write: function (data) {
      try { window.localStorage.setItem(KEY, JSON.stringify(data)); return true; }
      catch (e) { console.warn('save write failed', e); return false; }
    },
    clear: function () { try { window.localStorage.removeItem(KEY); } catch (e) {} }
  };
})();
