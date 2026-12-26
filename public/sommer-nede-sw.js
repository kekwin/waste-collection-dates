// KOPI af summer-hub/design/nede/sommer-nede-sw.js – ret den i hub'en og kør `node scripts/sync-shared.mjs` dér.
// Viser sommer-nede.html, når en side åbnes, mens appen er stoppet eller ikke kan nås. Alt andet går uændret til serveren: der gemmes
// hverken data eller appens egne filer. Fjernes den igen, skal filen blive liggende med kun self.registration.unregister().
const CACHE = "sommer-nede-61bf7d295a";
const FILES = ["/sommer-nede.html", "/sommer-nede.css", "/sommer-nede.js", "/fonts/plus-jakarta-sans.woff2"];
const STOPPED = [502, 503, 504];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith("sommer-nede-") && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const saved = async (path) => (await (await caches.open(CACHE)).match(path)) ?? Response.error();
const appIsUp = async () => {
  try {
    return !STOPPED.includes((await fetch("/health", { cache: "no-store", signal: AbortSignal.timeout(3000) })).status);
  } catch {
    return false;
  }
};

/** Siden fra serveren, ellers den gemte fil. Svarer serveren langsomt, ventes der videre, så længe appen er i gang. */
const orSaved = async (request, path) => {
  const answer = fetch(request).then((r) => (STOPPED.includes(r.status) ? saved(path) : r), () => saved(path));
  const slow = new Promise((resolve) => setTimeout(resolve, 6000)).then(async () => ((await appIsUp()) ? answer : saved(path)));
  return Promise.race([answer, slow]);
};

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/auth/")) return;
  if (request.mode === "navigate") event.respondWith(orSaved(request, "/sommer-nede.html"));
  else if (FILES.includes(url.pathname)) event.respondWith(orSaved(request, url.pathname));
});
