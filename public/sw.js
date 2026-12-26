// Offline shell. Paths are relative to this file, so any base works.
// Install: cache the app shell plus every hashed asset the entry bundle names (lazy chunks included).
// Fetch: cache-first for same-origin GETs, network-first for page loads with the cached shell as fallback.
const CACHE = 'accordion-v2'
const ASSET = /assets\/[\w.-]+\.(?:js|css)/g
// the entry bundle names its lazy chunks relative to itself, e.g. "import-AbC123xy.js"
const HASHED = /\.\/[\w-]+\.(?:js|css)/g
self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE)
    await c.addAll(['./', './icon.svg', './icon-192.png', './manifest.webmanifest'])
    try {
      const html = await (await fetch('./', { cache: 'reload' })).text()
      const found = new Set(html.match(ASSET) ?? [])
      // follow chunk-to-chunk imports until nothing new turns up
      for (const queue = [...found].filter((x) => x.endsWith('.js')); queue.length;) {
        const text = await (await fetch(queue.pop())).text()
        for (const x of text.match(HASHED) ?? []) { const a = 'assets/' + x.slice(2); if (!found.has(a)) { found.add(a); if (a.endsWith('.js')) queue.push(a) } }
      }
      await Promise.all([...found].map((a) => c.add(a).catch(() => {})))
    } catch { /* a partial precache is fine: runtime caching fills the rest */ }
    self.skipWaiting()
  })())
})
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())) })
self.addEventListener('fetch', (e) => {
  const r = e.request
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return
  const store = (res) => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(r.mode === 'navigate' ? './' : r, copy)) } return res }
  e.respondWith(r.mode === 'navigate'
    ? fetch(r).then(store).catch(() => caches.match('./'))
    : caches.match(r, { ignoreVary: true }).then((hit) => hit || fetch(r).then(store)))
})
