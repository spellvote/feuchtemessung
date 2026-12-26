// Offline: erst Netz (neue Fassung), sonst Zwischenspeicher.
const C='feuchte-3', D=['./','index.html','stil.css','app.js','kern.js','grundriss.js','manifest.webmanifest','icon.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(D))));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET') return;
  e.respondWith(fetch(e.request).then(a=>{if(a.ok){const k=a.clone();caches.open(C).then(c=>c.put(e.request,k));}return a;}).catch(()=>caches.match(e.request,{ignoreSearch:true})));
});
