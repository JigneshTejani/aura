// Keeps the Aura page on the iPhone, so it opens without internet. Songs are kept by the page itself, not here.
const V='aura-600fabc5',FILES=['./','manifest.webmanifest','icon-180.png','icon-512.png','aura/ear.js','aura/fonts/anek-latin.woff2','aura/fonts/anek-gujarati.woff2','aura/fonts/anek-devanagari.woff2'];
addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>skipWaiting())));
addEventListener('activate',e=>e.waitUntil((async()=>{const old=(await caches.keys()).filter(k=>k.startsWith('aura-')&&k!==V);await Promise.all(old.map(k=>caches.delete(k)));await clients.claim();if(old.length)for(const c of await clients.matchAll())c.postMessage('new');})()));
addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||!u.pathname.startsWith(new URL('./',location).pathname))return;
  e.respondWith((async()=>{const c=await caches.open(V),h=await c.match(e.request.mode==='navigate'?'./':e.request,{ignoreSearch:true});return h||fetch(e.request);})());});
