/* تخزين محلي للملفات الأساسية — لا يعتمد على شبكة خارجية */
'use strict';
var CACHE_NAME = 'farm-world-offline-v2';
var CORE = ['./','./index.html','./css/style.css','./js/config.js','./js/save.js','./js/state.js','./js/net.js','./js/world.js','./js/input.js','./js/ui.js','./js/main.js','./manifest.json'];
self.addEventListener('install', function (event) {
  event.waitUntil(caches.open(CACHE_NAME).then(function (cache) { return cache.addAll(CORE); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (event) {
  event.waitUntil(caches.keys().then(function (keys) { return Promise.all(keys.filter(function (key) { return key !== CACHE_NAME; }).map(function (key) { return caches.delete(key); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (event) {
  if (event.request.method !== 'GET') return;
  var url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(caches.match(event.request).then(function (cached) {
    if (cached) return cached;
    return fetch(event.request).then(function (response) {
      if (response && response.ok) { var copy = response.clone(); caches.open(CACHE_NAME).then(function (cache) { cache.put(event.request, copy); }); }
      return response;
    }).catch(function () { return caches.match('./index.html'); });
  }));
});
