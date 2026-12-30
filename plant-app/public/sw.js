const CACHE_NAME = 'my-garden-shell-v2'
const APP_SHELL = ['/', '/index.html', '/manifest.webmanifest', '/icon.svg', '/favicon.svg']

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  )
})

function isNeverCached(url) {
  const host = url.hostname.toLowerCase()
  return (
    url.pathname.startsWith('/api/') ||
    host.includes('neon.tech') ||
    host.includes('neon.build') ||
    host.includes('neonauth') ||
    host.includes('apirest') ||
    host.includes('supabase.co') ||
    host.includes('open-meteo.com') ||
    host.includes('overpass') ||
    host.includes('project-osrm.org') ||
    host.includes('openstreetmap.org') ||
    host.includes('wikipedia.org') ||
    host.includes('wikimedia.org')
  )
}

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return

  const url = new URL(req.url)
  // Strictly never cache private Neon / API responses
  if (url.origin !== self.location.origin || isNeverCached(url)) return

  // Network-first so UI updates always appear immediately; fall back to cache offline
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const clone = res.clone()
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone))
        }
        return res
      })
      .catch(() => caches.match(req).then((hit) => hit || caches.match('/index.html')))
  )
})
