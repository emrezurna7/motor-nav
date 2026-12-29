// Web sürümünün kendisi internetsiz de açılsın. Harita karoları uygulamanın içinde saklanır.
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open('off-sayfa').then(c=>c.add(new Request('./',{cache:'reload'}))))});
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{if(e.request.mode!=='navigate'||!/\/(index\.html)?$/.test(new URL(e.request.url).pathname)||/\/indir\//.test(e.request.url))return; // indirme sayfası uygulamanın yerine saklanmasın
 e.respondWith((async()=>{const c=await caches.open('off-sayfa');try{const k=new AbortController(),t=setTimeout(()=>k.abort(),6000),r=await fetch(e.request.url,{signal:k.signal,cache:'no-cache'});clearTimeout(t);if(r.ok)e.waitUntil(c.put('./',r.clone()));return r}catch{return await c.match('./')||Response.error()}})())});
