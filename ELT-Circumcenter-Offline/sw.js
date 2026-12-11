'use strict';

const prefix = 'elt-circumcenter:' + self.registration.scope + ':';
const version = prefix + 'v9';
const urls = ['./index.html', './css/app.css?v=9', './js/geometry.js?v=9', './js/app.js?v=9']
  .map(path => new URL(path, self.registration.scope).href);
const shell = urls[0];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(version).then(cache =>
    cache.addAll(urls.map(url => new Request(url, { cache: 'reload' })))
  ));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(prefix) && key !== version)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const isAppPage = request.mode === 'navigate' &&
    (url.origin + url.pathname === self.registration.scope || url.origin + url.pathname === shell);
  if (!isAppPage && !urls.includes(request.url)) return;
  event.respondWith((async () => {
    const cache = await caches.open(version);
    return await cache.match(isAppPage ? shell : request.url) || fetch(request);
  })());
});
