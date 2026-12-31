// Network-first, with a complete app shell for offline starts and deep links.
const CACHE = 'yantra-nalicht-shell-v15';
const SCOPE = self.registration.scope;
const INDEX = new URL('index.html', SCOPE).href;
const GALLERY = new URL('24-yantras/index.html', SCOPE).href;
const SHELL = [
  'index.html', 'ekatva.css', 'ekatva-app.js', 'ekatva-brain.js', 'ekatva-engine.js',
  'ekatva-shaders.js', 'music-reactor.js', 'panini-grammar.js', 'sandhi-field.js',
  'worlds/chorus-dna.js', 'worlds/gpu-tier.js', 'worlds/neural-chorus.js', 'worlds/polyphonic-ensemble.js',
  'worlds/registry.js', 'worlds/sacred-editions.js', 'worlds/neural-morph.js', 'worlds/creative-transitions.js',
  'worlds/glsl-pack-a.js', 'worlds/glsl-pack-b.js', 'worlds/glsl-pack-c.js',
  'worlds/glsl-pack-d.js', 'worlds/glsl-pack-e.js', 'worlds/glsl-pack-f.js', 'worlds/glsl-pack-g.js',
  'worlds/three-host.js', 'worlds/three-pack-a.js', 'worlds/three-pack-b.js', 'worlds/three-pack-c.js', 'worlds/three-pack-d.js',
  'vendor/three.module.min.js', 'vendor/three.core.min.js',
  'nada-audio.js', 'bhairavi-stuti.js', 'linga-articles.js',
  'assets/dhyanalinga-portrait.webp', 'assets/linga-bhairavi-portrait.webp',
  'assets/linga-articles/dhyana-dome.webp', 'assets/linga-articles/dhyana-nandi.webp',
  'assets/linga-articles/dhyana-sthambha.webp', 'assets/linga-articles/bhairavi-deepams.webp',
  'assets/linga-articles/bhairavi-trishul.webp', 'assets/linga-articles/bhairavi-yantra-gudi.webp',
  'manifest.webmanifest', 'assets/pwa-icon.svg', 'assets/pwa-icon-192.png', 'assets/pwa-icon-512.png',
  '24-yantras/index.html',
];

self.addEventListener('install', (ev) => {
  ev.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(SHELL.map(path => new Request(new URL(path, SCOPE), { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (ev) => {
  ev.waitUntil(caches.keys()
    .then(keys => Promise.all(keys
      .filter(key => key !== CACHE && /^yantra-nalicht-shell-v\d+$/.test(key))
      .map(key => caches.delete(key))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (ev) => {
  const req = ev.request;
  if (req.method !== 'GET') return;
  if (!req.url.startsWith(SCOPE) || req.headers.has('Range')) return;
  ev.respondWith(
    fetch(req).catch(async () => {
      const cache = await caches.open(CACHE);
      if (req.mode !== 'navigate') return await cache.match(req) ?? Response.error();
      const url = new URL(req.url);
      url.search = '';
      url.hash = '';
      if (url.href === SCOPE || url.href === INDEX) return await cache.match(INDEX) ?? Response.error();
      if (url.href === GALLERY || url.href === new URL('24-yantras/', SCOPE).href) {
        return await cache.match(GALLERY) ?? Response.error();
      }
      return await cache.match(req) ?? Response.error();
    })
  );
});
