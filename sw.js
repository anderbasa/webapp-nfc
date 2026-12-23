// Service worker — hace que el sitio cargue al instante y funcione sin
// conexión después de la primera visita.
//
//  · App shell (html/css/js/catálogo): stale-while-revalidate.
//  · Fotos ya vistas: cache-first, con un tope para no llenar el disco.
//  · Navegación sin red: se sirve la última versión cacheada.
//
// Sube SHELL_VERSION cuando cambies el HTML/CSS/JS para forzar refresco.

const SHELL_VERSION = "v8";
const SHELL_CACHE = `shell-${SHELL_VERSION}`;
const IMG_CACHE = "img-v2"; // v2: ficheros cifrados (borra las fotos en claro de la versión pública)
const IMG_LIMIT = 500; // miniaturas + grandes de varios álbumes

const SHELL_ASSETS = [
  "./",
  "index.html",
  "album.html",
  "resumen.html",
  "offline.html",
  "manifest.json",
  "favicon.svg",
  "css/style.css",
  "css/entrada.css",
  "js/vault.js",
  "js/photos.js",
  "js/spring.js",
  "js/app.js",
  "js/entrada.js",
  "js/album.js",
  "js/resumen.js",
  "js/register-sw.js",
  "data/gate.json",
  "data/catalog.enc",
  "data/countries.enc",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(SHELL_ASSETS.map((u) => new Request(u, { cache: "reload" }))))
      .catch(() => {}) // si falta algún archivo, no bloquees la instalación
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== SHELL_CACHE && k !== IMG_CACHE)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

// Fotos cifradas (b/xxxx.bin): nombre único por contenido -> cache-first.
function isImage(url) {
  return /\/b\/[0-9a-f]+\.bin$/.test(url.pathname);
}

// Vídeos cifrados (.vid): pesados, no se guardan en caché.
function isVideo(url) {
  return /\.vid$/.test(url.pathname);
}

async function trimCache(name, max) {
  const cache = await caches.open(name);
  const keys = await cache.keys();
  if (keys.length <= max) return;
  for (const key of keys.slice(0, keys.length - max)) await cache.delete(key);
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // 1. Navegación -> instantánea desde caché y se actualiza en segundo plano
  //    (el HTML casi no cambia; la próxima visita ya trae la versión nueva).
  if (request.mode === "navigate") {
    event.respondWith(
      caches.open(SHELL_CACHE).then(async (cache) => {
        const hit = await cache.match(request, { ignoreSearch: true });
        const network = fetch(request)
          .then((res) => {
            if (res.ok) cache.put(new Request(request.url.split("?")[0]), res.clone());
            return res;
          })
          .catch(() => null);
        if (hit) {
          network.catch(() => {});
          return hit;
        }
        return (await network) || (await cache.match("offline.html")) || Response.error();
      })
    );
    return;
  }

  if (isVideo(url)) return; // directo a la red

  // 2. Imágenes -> cache-first, con tope de entradas.
  if (isImage(url)) {
    event.respondWith(
      caches.open(IMG_CACHE).then(async (cache) => {
        const hit = await cache.match(request);
        if (hit) return hit;
        try {
          const res = await fetch(request);
          if (res.ok || res.type === "opaque") {
            cache.put(request, res.clone());
            trimCache(IMG_CACHE, IMG_LIMIT);
          }
          return res;
        } catch {
          return hit || Response.error();
        }
      })
    );
    return;
  }

  // 3. Resto same-origin (css/js/json/fuentes) -> stale-while-revalidate.
  if (url.origin === location.origin || url.hostname.endsWith("gstatic.com") || url.hostname.endsWith("googleapis.com")) {
    event.respondWith(
      caches.open(SHELL_CACHE).then(async (cache) => {
        const hit = await cache.match(request);
        const network = fetch(request)
          .then((res) => {
            if (res.ok) cache.put(request, res.clone());
            return res;
          })
          .catch(() => hit);
        return hit || network;
      })
    );
  }
});
