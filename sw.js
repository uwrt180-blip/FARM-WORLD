/* تخزين محلي للملفات الأساسية — لا يعتمد على شبكة خارجية */
'use strict';
var CACHE_NAME = 'farm-world-offline-v22';
var CORE = ['./','./index.html','./css/style.css','./manifest.json','./icons/icon-192.png','./icons/icon-512.png'];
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
  event.respondWith(fetch(event.request, { cache: 'reload' }).then(function (response) {
    if (response && response.ok) { var copy = response.clone(); caches.open(CACHE_NAME).then(function (cache) { cache.put(event.request, copy); }); }
    return response;
  }).catch(function () { return caches.match(event.request).then(function (c) { return c || caches.match('./index.html'); }); }));
});
