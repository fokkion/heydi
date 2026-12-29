// HEYDI: работа без интернета.
// Страница — «сначала сеть»: если интернет есть, всегда берётся свежая версия (обновления приходят сразу),
// если нет — открывается сохранённая. Значки и библиотека облака — из сохранённого.
// Запросы к ИИ и к облаку не сохраняются. Ответы с ошибкой — тоже: вместо страницы с ошибкой открывается сохранённая.
// Удаляем только старые копии HEYDI: на том же адресе могут быть другие приложения.
const CACHE = "heydi-v3"; // новая версия — чтобы телефон забрал новые значки (08.12.2026)
const SHELL = ["./", "./index.html", "./manifest.json", "./icon-192.png", "./icon-512.png", "./apple-touch-icon.png",
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith("heydi-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const isPage = req.mode === "navigate" || (url.origin === location.origin && /\/(index\.html)?$/.test(url.pathname));
  if (isPage){
    e.respondWith(fetch(req).then(res => {
      if (!res.ok) return caches.match("./index.html").then(hit => hit || res);
      if ((res.headers.get("content-type") || "").includes("text/html")){ const copy = res.clone(); caches.open(CACHE).then(c => c.put("./index.html", copy)); }
      return res;
    })
      .catch(() => caches.match("./index.html")));
    return;
  }
  const isShell = url.origin === location.origin || url.href.startsWith("https://cdn.jsdelivr.net/npm/@supabase/");
  if (!isShell) return; // ИИ, облако и всё остальное — напрямую
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => { if (res.ok){ const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return res; })));
});

// Напоминания: показать уведомление и открыть HEYDI по нажатию
self.addEventListener("push", e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch(err){ d = {body: e.data ? e.data.text() : ""}; }
  e.waitUntil(self.registration.showNotification(d.title || "Пора повторить слова", {
    body: d.body ?? "", icon: "icon-192.png", badge: "icon-192.png", tag: d.tag || "heydi", data: {url: "./"}
  }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type: "window", includeUncontrolled: true}).then(list => {
    for (const c of list){ if ("focus" in c) return c.focus(); }
    return self.clients.openWindow("./");
  }));
});
