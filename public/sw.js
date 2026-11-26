const CACHE_NAME = "mine-opskrifter-cache-v3";
const SHARE_CACHE = "mine-opskrifter-share-v1";

const PRECACHE_URLS = [
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/apple-touch-icon.png",
  "/demo/boller-i-karry.svg",
  "/demo/surdejsboller.svg",
  "/demo/cremet-svampepasta.svg",
  "/demo/kanelsnegle.svg",
];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)).catch(() => {})
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== CACHE_NAME && k !== SHARE_CACHE)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

function extractUrlFromText(raw) {
  if (!raw || typeof raw !== "string") return "";
  const match = raw.match(/https?:\/\/[^\s"'<>]+/i);
  return match ? match[0] : "";
}

async function handleShareTarget(request) {
  try {
    const formData = await request.formData();
    const rawUrl = String(formData.get("url") || "").trim();
    const rawText = String(formData.get("text") || "").trim();
    const rawTitle = String(formData.get("title") || "").trim();
    const files = formData
      .getAll("images")
      .filter((f) => f && typeof f === "object" && "size" in f && f.size > 0);

    if (files.length > 0) {
      const shareCache = await caches.open(SHARE_CACHE);
      // Clear any previous shared payload
      const existingKeys = await shareCache.keys();
      await Promise.all(existingKeys.map((k) => shareCache.delete(k)));

      const slice = files.slice(0, 4);
      for (let i = 0; i < slice.length; i++) {
        const f = slice[i];
        await shareCache.put(
          `/_shared_image_${i}`,
          new Response(f, {
            headers: { "Content-Type": f.type || "image/jpeg" },
          })
        );
      }

      await shareCache.put(
        "/_shared_meta",
        new Response(
          JSON.stringify({
            count: slice.length,
            title: rawTitle,
            text: rawText,
            url: rawUrl,
            createdAt: Date.now(),
          }),
          { headers: { "Content-Type": "application/json" } }
        )
      );

      return Response.redirect("/tilfoej?shared=1", 303);
    }

    const foundUrl =
      extractUrlFromText(rawUrl) || extractUrlFromText(rawText) || rawUrl;

    if (foundUrl) {
      return Response.redirect(
        `/tilfoej?sharedUrl=${encodeURIComponent(foundUrl)}`,
        303
      );
    }
  } catch {
    // Fallback below
  }
  return Response.redirect("/tilfoej", 303);
}

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);

  // Intercept Web Share Target POST
  if (
    event.request.method === "POST" &&
    url.origin === self.location.origin &&
    url.pathname === "/share-target"
  ) {
    event.respondWith(handleShareTarget(event.request));
    return;
  }

  // Only cache same-origin GET requests
  if (event.request.method !== "GET" || url.origin !== self.location.origin) {
    return;
  }

  // Never cache API calls
  if (url.pathname.startsWith("/api/")) {
    return;
  }

  // Cache-first for static Next bundles, icons & demo SVG covers
  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname.startsWith("/demo/")
  ) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((res) => {
          if (res && res.status === 200) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(event.request, clone));
          }
          return res;
        });
      })
    );
    return;
  }

  // Network-first with offline cache fallback for pages & navigation
  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          if (res && res.status === 200 && !res.redirected && !url.pathname.startsWith("/login")) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(event.request, clone));
          }
          return res;
        })
        .catch(async () => {
          const exact = await caches.match(event.request);
          if (exact) return exact;
          const home = await caches.match("/");
          if (home) return home;
          return new Response(
            "<!doctype html><html lang='da'><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'><body style='font-family:sans-serif;background:#FAF7F2;color:#26211D;padding:2rem;text-align:center'><h2>Du er offline</h2><p>Åbn forsiden eller indkøbslisten igen, når du har været inde på dem én gang online.</p></body></html>",
            { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } }
          );
        })
    );
  }
});
