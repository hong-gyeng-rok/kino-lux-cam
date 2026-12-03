/* Static worker. Discovers assets from the live document, not from a build manifest. */
const VERSION = "kino-lux-v2";
const SHELL = `${VERSION}-shell`;
const STATIC = `${VERSION}-static`;
const RUNTIME = `${VERSION}-runtime`;

const SHELL_EXTRAS = [
  "/manifest.webmanifest",
  "/favicon.ico",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
  "/icons/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const shell = await caches.open(SHELL);
      const assets = await caches.open(STATIC);
      const response = await fetch("/", { cache: "reload" });
      if (response.ok) {
        const html = await response.clone().text();
        await remember(shell, "/", response);
        await putAll(assets, [...collectFromHtml(html), ...SHELL_EXTRAS]);
      } else {
        await putAll(assets, SHELL_EXTRAS);
      }
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((key) => !key.startsWith(VERSION)).map((key) => caches.delete(key)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || data.type !== "cache-urls" || !Array.isArray(data.urls)) return;
  event.waitUntil(cachePosted(data.urls));
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === "/sw.js") return;

  if (request.mode === "navigate") {
    event.respondWith(networkNavigation(request));
    return;
  }

  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(cacheFirst(request, STATIC));
    return;
  }

  event.respondWith(staleWhileRevalidate(request));
});

function collectFromHtml(html) {
  const found = new Set();
  const add = (value) => {
    const path = toSameOriginPath(value);
    if (path) found.add(path);
  };

  const linkRe = /<link\b([^>]*?)\/?>/gi;
  let match;
  while ((match = linkRe.exec(html))) {
    const attrs = match[1];
    const href = attr(attrs, "href");
    const rel = attr(attrs, "rel").toLowerCase();
    const as = attr(attrs, "as").toLowerCase();
    const rels = rel.split(/\s+/);
    const wanted = ["stylesheet", "preload", "modulepreload", "manifest", "icon", "apple-touch-icon"];
    if (href && (rels.some((item) => wanted.includes(item)) || as === "font" || as === "style" || as === "script")) {
      add(href);
    }
  }

  const scriptRe = /<script\b([^>]*?)\bsrc\s*=\s*["']([^"']+)["'][^>]*>/gi;
  while ((match = scriptRe.exec(html))) add(match[2]);

  const fontRe = /\/_next\/static\/[^"'\\\s>]+\.(?:woff2|woff|ttf)/gi;
  while ((match = fontRe.exec(html))) add(match[0]);

  const staticRe = /\/_next\/static\/[^"'\\\s>]+/gi;
  while ((match = staticRe.exec(html))) add(match[0]);

  return [...found];
}

function attr(source, name) {
  const match = new RegExp(`\\b${name}\\s*=\\s*["']([^"']+)["']`, "i").exec(source);
  return match ? match[1] : "";
}

function toSameOriginPath(value) {
  if (typeof value !== "string" || !value) return null;
  try {
    const url = new URL(value, self.location.origin);
    if (url.origin !== self.location.origin) return null;
    if (url.pathname === "/sw.js") return null;
    return `${url.pathname}${url.search}`;
  } catch {
    return null;
  }
}

async function putAll(cache, urls) {
  await Promise.all(
    urls.map(async (url) => {
      try {
        const response = await fetch(url, { cache: "reload" });
        await remember(cache, url, response);
      } catch {
        // One missing asset must not abort installation.
      }
    }),
  );
}

async function cachePosted(urls) {
  const staticCache = await caches.open(STATIC);
  const runtimeCache = await caches.open(RUNTIME);
  await Promise.all(
    urls.map(async (value) => {
      const path = toSameOriginPath(value);
      if (!path) return;
      const cache = path.startsWith("/_next/static/") ? staticCache : runtimeCache;
      if (await cache.match(path, { ignoreSearch: true })) return;
      try {
        const response = await fetch(path, { cache: "reload" });
        await remember(cache, path, response);
      } catch {
        // The page already loaded it; a later visit can try again.
      }
    }),
  );
}

async function networkNavigation(request) {
  const cache = await caches.open(SHELL);
  try {
    const fresh = await fetch(request);
    const stored = await remember(cache, "/", fresh);
    return stored;
  } catch {
    const cached = (await cache.match(request, { ignoreSearch: true })) || (await cache.match("/"));
    if (cached) return cached;
    return new Response("오프라인 상태이고 아직 앱이 저장되지 않았습니다.", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
}

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request, { ignoreSearch: true });
  if (cached) return cached;
  try {
    const fresh = await fetch(request);
    return await remember(cache, request, fresh);
  } catch {
    return new Response("", { status: 504 });
  }
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(RUNTIME);
  const cached = await cache.match(request, { ignoreSearch: true });
  const refresh = fetch(request)
    .then((fresh) => remember(cache, request, fresh))
    .catch(() => cached || new Response("", { status: 504 }));
  return cached || refresh;
}

async function remember(cache, key, response) {
  if (!response || !response.ok) return response;
  if (!response.redirected) {
    await cache.put(key, response.clone());
    return response;
  }
  const stored = new Response(await response.blob(), {
    status: 200,
    statusText: "OK",
    headers: response.headers,
  });
  await cache.put(key, stored.clone());
  return stored;
}
