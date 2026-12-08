/* واجهة مستقبلية للعب الجماعي: كل تغيير في الحالة يمر عبر Game.emit
   ويمكن لاحقاً إرساله من هنا عبر WebSocket دون تعديل بقية الكود. */
(function () {
  var FW = window.FW;
  FW.Net = {
    connected: false,
    connect: function (/* url */) { /* TODO: WebSocket */ },
    send: function (/* type, payload */) {}
  };
  FW.Game && FW.Game.on && FW.Game.on(function (type, p) { if (FW.Net.connected) FW.Net.send(type, p); });
})();
