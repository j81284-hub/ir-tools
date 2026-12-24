/* 離線快取：有網路時抓最新版並更新快取，沒網路時用快取 */
const VERSION = 'ir-tools-2026-12-24-11';
const CORE = ['./','index.html','manifest.webmanifest','coag/','coag/index.html','coag/manifest.webmanifest','hcc/','hcc/index.html','hcc/manifest.webmanifest','hcc-stage/','hcc-stage/index.html','hcc-stage/manifest.webmanifest','ovary/','ovary/index.html','ovary/manifest.webmanifest','nhi/','nhi/index.html','nhi/manifest.webmanifest','pancreas/','pancreas/index.html','pancreas/manifest.webmanifest','lirads/','lirads/index.html','lirads/manifest.webmanifest',
  'icons/home-180.png','icons/home-192.png','icons/home-512.png','icons/coag-180.png','icons/coag-192.png','icons/coag-512.png','icons/hcc-180.png','icons/hcc-192.png','icons/hcc-512.png','icons/hccs-180.png','icons/hccs-192.png','icons/hccs-512.png','icons/ovary-180.png','icons/ovary-192.png','icons/ovary-512.png','icons/nhi-180.png','icons/nhi-192.png','icons/nhi-512.png','icons/pancreas-180.png','icons/pancreas-192.png','icons/pancreas-512.png','icons/lirads-180.png','icons/lirads-192.png','icons/lirads-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req).then(res => { if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); } return res; })
      .catch(() => caches.match(req, {ignoreSearch:true}).then(r => r || caches.match('index.html')))
  );
});
