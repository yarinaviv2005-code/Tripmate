const C='trip-v11';
const SHELL=['./','index.html','app.js','config.js','manifest.webmanifest','icon-192.png','https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C&&x!=='trip-docs').map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
// רשת קודם. אם אין קליטה או שהיא איטית (מעל 3 שניות), מהמטמון. נתוני Supabase לא נשמרים כאן.
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);
 if(e.request.method!=='GET'||(u.origin!==location.origin&&u.hostname!=='cdn.jsdelivr.net'))return;
 const net=fetch(e.request).then(r=>{if(r.ok){const copy=r.clone();caches.open(C).then(c=>c.put(e.request,copy))}return r});
 const cached=()=>caches.match(e.request,{ignoreSearch:true});
 const slow=new Promise(ok=>setTimeout(ok,3000)).then(cached).then(r=>r||net);
 e.waitUntil(net.catch(()=>{}));
 e.respondWith(Promise.race([net,slow]).catch(()=>cached()))});
// התראות
self.addEventListener('push',e=>{let d={};try{d=e.data.json()}catch{}
 e.waitUntil(self.registration.showNotification(d.title||'TRIPMATE',{body:d.body||'',tag:d.tag,icon:'icon-192.png',lang:'he',dir:'rtl'}))});
self.addEventListener('notificationclick',e=>{e.notification.close();
 e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>l.length?l[0].focus():self.clients.openWindow(self.registration.scope)))});
