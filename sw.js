const CACHE_NAME = "zoe-learning-v10";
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
  "./src/content/char-data.mjs",
  "./src/content/word-data.mjs",
  "./src/poetry.mjs",
  "./src/content/poetry-data.mjs",
  "./src/sudoku.mjs",
  "./src/sudokuPuzzles.mjs",
  "./src/sound.mjs",
  "./assets/rocket.svg",
  "./assets/island-map.svg",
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

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request)),
  );
});
