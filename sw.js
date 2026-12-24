const CACHE = 'zhuo-space-v11';
const pages = [
  '/', '/junqi/', '/tiaoqi/', '/saolei/', '/wuziqi/', '/sudoku/', '/tank-game/',
  '/rhythm/', '/number-game/', '/hanzi-game/', '/child-app/', '/wine/', '/diplay/'
];

function files(folder, names) {
  return names.split(' ').map(name => '/' + folder + '/' + name);
}

// Keep large voice libraries, downloads and user scripts out of the installation.
const resources = new Set([
  ...pages, '/pwa.js', '/manifest.webmanifest',
  ...files('rhythm', 'style.css app.js scene.js'),
  ...files('icons', 'zhuo-180.png zhuo-192.png zhuo-512.png'),
  ...files('arcade', 'home.css suite.css style.css app.js five-ui.js five.js mine-ui.js mines.js puzzle.js sdk-ui.js'),
  ...files('arcade', 'five.svg flag.svg junqi.svg mine.svg muted.svg sdk.svg sound.svg tiaoqi.svg'),
  ...files('junqi', 'engine.js game.js session.js sound.js style.css'),
  ...files('junqi/audio', 'blasted-sfx.mp3 bomb-sfx.mp3 defeat-sfx.mp3 defused-sfx.mp3 draw-sfx.mp3 victory-sfx.mp3'),
  ...files('tiaoqi', 'engine.js game.js grain.svg style.css'),
  ...files('tank-game', 'feedback.js game.js levels.js operations.js style.css'),
  ...files('number-game', 'game.js style.css'),
  ...files('hanzi-game', 'audio-manifest.js game.js style.css voice-lines.js words.js'),
  ...files('child-app', 'script.js style.css'),
  ...files('wine', 'counter.css counter.js qrcode.png')
]);

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache =>
    cache.addAll([...resources].map(path => new Request(path, {cache: 'reload'})))
  ));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith('zhuo-space-') && name !== CACHE) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

// Keep the original URL (including version parameters) online. Reuse the
// canonical path offline so /index.html and / share the same cached page.
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin || request.headers.has('range')) return;
  const path = url.pathname.replace(/\/index\.html$/, '/');
  if (!resources.has(path)) return;

  const network = fetch(request);
  event.waitUntil(network.then(async response => {
    if (response.status === 200 && !response.redirected) {
      const copy = response.clone();
      const cache = await caches.open(CACHE);
      await cache.put(path, copy);
    }
  }).catch(() => {}));
  event.respondWith(network.catch(async () => {
    const cached = await caches.match(path, {cacheName: CACHE});
    return cached || Response.error();
  }));
});
