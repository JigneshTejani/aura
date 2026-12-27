// Keeps Aura on the device, so it opens without internet. Songs are not kept here: the iPhone player saves them by itself.
// VERSION must change with every change of any file. That is how an iPhone or a computer notices a new version.
const VERSION = 'aura-013169a5';
const FILES = [
  './',
  'manifest.webmanifest',
  'css/player.css',
  'css/phone.css',
  'js/brain.js',
  'js/map.js',
  'js/core.js',
  'js/share.js',
  'js/phone.js',
  'js/look.js',
  'js/ui.js',
  'assets/ear.js',
  'assets/logo-180.png',
  'assets/logo-512.png',
  'assets/fonts/anek-latin.woff2',
  'assets/fonts/anek-gujarati.woff2',
  'assets/fonts/anek-devanagari.woff2',
];
const ROOT = new URL('./', location).pathname;

addEventListener('install', e => e.waitUntil(keepAll()));
async function keepAll() {
  const kept = await caches.open(VERSION);
  await kept.addAll(FILES.map(f => new Request(f, { cache: 'reload' })));
  await skipWaiting();
}

addEventListener('activate', e => e.waitUntil(takeOver()));
async function takeOver() {
  const old = (await caches.keys()).filter(k => k.startsWith('aura-') && k !== VERSION);
  await Promise.all(old.map(k => caches.delete(k)));
  await clients.claim();
  if (old.length) for (const c of await clients.matchAll()) c.postMessage('new');
}

addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method === 'GET' && url.origin === location.origin && url.pathname.startsWith(ROOT)) e.respondWith(answer(e.request, url));
});
async function answer(request, url) {
  const page = request.mode === 'navigate';
  if (page && url.pathname !== ROOT) return Response.redirect(ROOT + url.search); // there is only one page
  const kept = await (await caches.open(VERSION)).match(page ? './' : request, { ignoreSearch: true });
  return kept || fetch(request);
}
