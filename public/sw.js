const CACHE = "jadoon-agency-studio-v3.4.7";
const CORE = [
  "./",
  "./index.html",
  "./styles.css",
  "./config.js",
  "./vendor/fflate.min.js",
  "./vendor/mp4-muxer.min.js",
  "./libraries.js",
  "./muxer.js",
  "./app.js",
  "./manifest.json",
  "./favicon.ico",
  "./icon-192.png",
  "./icon-512.png",
  "./apple-touch-icon.png",
  "./privacy.html",
  "./terms.html"
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  // Never intercept or cache API calls
  if (url.pathname.startsWith("/api/")) return;

  const isHtmlNav =
    req.mode === "navigate" ||
    url.pathname === "/" ||
    url.pathname.endsWith(".html");

  if (isHtmlNav) {
    // Network-first for HTML so updates deploy immediately without stale cache lock-in
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200 && res.type === "basic") {
            const clone = res.clone();
            caches.open(CACHE).then((c) => c.put(req, clone));
          }
          return res;
        })
        .catch(() => caches.match(req).then((cached) => cached || caches.match("./index.html")))
    );
    return;
  }

  // Stale-while-revalidate for core app JS/CSS so returning users get fresh updates automatically
  const isCoreCode =
    url.pathname.endsWith("/app.js") ||
    url.pathname.endsWith("/config.js") ||
    url.pathname.endsWith("/muxer.js") ||
    url.pathname.endsWith("/styles.css") ||
    url.pathname.endsWith("/libraries.js");

  if (isCoreCode) {
    e.respondWith(
      caches.match(req).then((cached) => {
        const net = fetch(req)
          .then((res) => {
            if (res && res.status === 200 && res.type === "basic") {
              const clone = res.clone();
              caches.open(CACHE).then((c) => c.put(req, clone));
            }
            return res;
          })
          .catch(() => cached);
        return cached || net;
      })
    );
    return;
  }

  // Cache-first for static media/icon assets
  e.respondWith(
    caches.match(req).then(
      (cached) =>
        cached ||
        fetch(req)
          .then((res) => {
            if (res && res.status === 200 && res.type === "basic") {
              const clone = res.clone();
              caches.open(CACHE).then((c) => c.put(req, clone));
            }
            return res;
          })
          .catch(() => cached)
    )
  );
});
