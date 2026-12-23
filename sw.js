/* Field Lab Media offline app shell.
   External live map layers and data services are intentionally not cached. */
const CACHE_NAME = "flm-field-app-v7";
const APP_SHELL = [
  "/",
  "/data-sources/",
  "/offline-field-maps/",\n  "/offline-field-library/",\n  "/offline-field-library/flm-offline-library.html",
  "/radio-site-finder/",
  "/radio-planning/",
  "/repeater-distance/",
  "/gmrs-guide/",
  "/antenna-field-guide/",
  "/gmrs-antenna-buying-guide/",
  "/radio-field-reference/",
  "/meshtastic-guide/",
  "/checklist/",
  "/manifest.webmanifest",
  "/assets/flm-app-icon.svg"
];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key.startsWith("flm-field-app-") && key !== CACHE_NAME).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const response = await fetch(request);
        if (response.ok) cache.put(request, response.clone());
        return response;
      } catch (error) {
        return (await cache.match(request)) || (await cache.match("/")) || Response.error();
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response.ok && response.type === "basic") {
        const cache = await caches.open(CACHE_NAME);
        cache.put(request, response.clone());
      }
      return response;
    } catch (error) {
      return Response.error();
    }
  })());
});
