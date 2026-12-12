const cacheName='tech006-shell-v1';
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(cacheName);
  await cache.addAll(['./','./store.js','./seed.json']);
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
  if(event.request.method==='GET') event.respondWith(caches.open(cacheName).then(async c=>(await c.match(event.request))||fetch(event.request)));
});
