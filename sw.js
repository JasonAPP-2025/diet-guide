const CACHE = 'diet-guide-v1.4';
const ASSETS = [
  './', './index.html', './manifest.json', './css/app.css',
  './js/app.js', './js/data.js', './js/speech.js', './js/fruit.js', './js/grain.js',
  './js/veg.js', './js/snack.js', './js/cheese.js', './js/drink.js',
  './js/aqua.js', './js/herb.js', './js/fungi.js', './js/meat.js',
  './icon-180.png', './icon-192.png', './icon-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    for (const url of ASSETS) {
      try {
        await cache.put(new Request(url, { cache: 'no-store' }), await fetch(url, { cache: 'no-store' }));
      } catch (e) { /* 单个资源失败不阻断安装 */ }
    }
  })());
  // 等待型：不调用 skipWaiting，由页面点击「立即更新」后发消息触发
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith((async () => {
    try {
      return await fetch(req, { cache: 'no-store' });
    } catch (e) {
      return await caches.match(req, { ignoreSearch: true }) || Response.error();
    }
  })());
});
