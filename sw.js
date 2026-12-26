// Offline: erst Netz (neue Fassung), sonst Zwischenspeicher.
const C='feuchte-27', D=['./','index.html','stil.css','app.js','kern.js','raum.js','bericht.js','erinnerung.ics','grundriss.js','manifest.webmanifest','icon.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(D.map(u=>new Request(u,{cache:'reload'}))))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(n=>Promise.all(n.filter(x=>x.startsWith('feuchte-')&&x!==C).map(x=>caches.delete(x))))));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET') return;
  e.respondWith(fetch(e.request).then(a=>{if(a.ok){const k=a.clone();caches.open(C).then(c=>c.put(e.request,k));}return a;}).catch(()=>caches.match(e.request,{ignoreSearch:true})));
});
