const CACHE = "escala-estacao-v2.2.0";
const ASSETS = ["./", "index.html", "config.js", "app.js", "style.css", "manifest.json",
  "352401712_1005867357243527_3584881947950458227_n.png", "qr.svg", "simbolo-metro.svg", "escala.html", "saldodefolgas.html", "configuracoes.html"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  // Rede primeiro: nunca prender o usuário em versão antiga; cache é o plano offline.
  e.respondWith(fetch(e.request).then(resp => {
    const copy = resp.clone();
    caches.open(CACHE).then(c => c.put(e.request, copy));
    return resp;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })
    .then(hit => hit || caches.match("index.html"))));
});
