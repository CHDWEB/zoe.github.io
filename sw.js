const CACHE_NAME = "zoe-learning-v18";
const ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./src/main.mjs",
  "./src/engine.mjs",
  "./src/content/index.mjs",
  "./src/content/util.mjs",
  "./src/content/chinese.mjs",
  "./src/content/math.mjs",
  "./src/content/english.mjs",
  "./src/content/science.mjs",
  "./src/content/logic.mjs",
  "./src/content/cards.mjs",
  "./src/content/cards-extra.mjs",
  "./src/content/grade3.mjs",
  "./src/content/grade4.mjs",
  "./src/content/grade5.mjs",
  "./src/content/grade6.mjs",
  "./src/content/wenyan-data.mjs",
  "./src/content/wenyan-famous.mjs",
  "./src/wenyan.mjs",
  "./src/explore.mjs",
  "./src/content/explore-nodes.mjs",
  "./src/content/olympiad-advanced.mjs",
  "./src/content/char-data.mjs",
  "./src/content/word-data.mjs",
  "./src/poetry.mjs",
  "./src/content/poetry-data.mjs",
  "./src/sudoku.mjs",
  "./src/sudokuPuzzles.mjs",
  "./src/sound.mjs",
  "./assets/rocket.svg",
  "./assets/island-1.svg",
  "./assets/island-2.svg",
  "./assets/island-3.svg",
  "./assets/island-4.svg",
  "./assets/island-5.svg",
  "./assets/island-6.svg",
  "./manifest.webmanifest",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)),
      ))
      .then(() => self.clients.claim()),
  );
});

// 网络优先：有网时永远拿最新版并更新缓存，断网时才用缓存兜底。
// 之前是缓存优先，iPad Safari 刷新多少次都还是旧版。
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return; // 诗词 API 等跨域请求不拦截
  event.respondWith(
    fetch(event.request)
      .then((resp) => {
        if (resp.ok) {
          const copy = resp.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return resp;
      })
      .catch(() => caches.match(event.request).then((cached) => cached || caches.match("./index.html"))),
  );
});
