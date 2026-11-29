/* Keeps the app working without internet: pages are saved the first time they load. */
const CACHE='kuku-ja-v1';
const FILES=['./','index.html','store.js','manifest.json','icon-192.png','icon-512.png',
  'what-is/index.html','build-table/index.html','split-dots/index.html','secrets/index.html','cards/index.html','medal/index.html'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{
  const req=e.request;if(req.method!=='GET')return;
  const url=new URL(req.url);
  if(url.origin===location.origin){
    /* own pages: use the network when online so updates arrive, fall back to the saved copy */
    e.respondWith(fetch(req,{cache:'no-cache'}).then(r=>{const c=r.clone();caches.open(CACHE).then(x=>x.put(req,c));return r;}).catch(()=>caches.match(req,{ignoreSearch:true})));
  }else if(/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)){
    /* fonts: saved copy first */
    e.respondWith(caches.match(req).then(m=>m||fetch(req).then(r=>{const c=r.clone();caches.open(CACHE).then(x=>x.put(req,c));return r;})));
  }
});
