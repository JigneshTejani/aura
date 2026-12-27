// Keeps the Aura page on the device, so it opens without internet. Songs are kept by the page itself, not here.
const V='aura-90ce0fe4',FILES=['./','manifest.webmanifest','icon-180.png','icon-512.png','aura/ear.js','aura/fonts/anek-latin.woff2','aura/fonts/anek-gujarati.woff2','aura/fonts/anek-devanagari.woff2'];
const PC=/(Macintosh|Windows NT).*Chrome\//.test(navigator.userAgent),ROOT=new URL('./',location).pathname;
addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>skipWaiting())));
addEventListener('activate',e=>e.waitUntil((async()=>{const old=(await caches.keys()).filter(k=>k.startsWith('aura-')&&k!==V);await Promise.all(old.map(k=>caches.delete(k)));await clients.claim();if(old.length)for(const c of await clients.matchAll())c.postMessage('new');})()));
// An iPhone opens the kept page at once and says when a newer one is ready. A computer asks for the newest page first, and uses the kept one without internet or when that takes too long.
addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||!u.pathname.startsWith(ROOT))return;
  e.respondWith((async()=>{const page=e.request.mode==='navigate',c=await caches.open(V),old=await c.match(page?'./':e.request,{ignoreSearch:true});if(!page||!PC)return old||fetch(e.request);
    const net=fetch('./',{cache:'no-cache'}).then(r=>{if(!r.ok)throw r;c.put('./',r.clone());return r;});if(!old)return net;
    return Promise.race([net.catch(()=>old),new Promise(y=>setTimeout(y,4000,old))]);})());});
