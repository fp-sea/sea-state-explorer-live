// Keeps a copy of the two pages for use aboard, the seasickness card and the rules of thumb, so they open with no signal. Touches no other page.
const KEEP = "aboard-3", PAGES = ["aboard.html", "rules.html"].map((p) => new URL(p, self.location).href), mine = (u) => PAGES.find((p) => p === u.split(/[?#]/)[0]);
self.addEventListener("install", (e) => e.waitUntil(caches.open(KEEP).then((c) => c.addAll(PAGES.map((p) => new Request(p, { cache: "reload" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(Promise.all(["aboard-1", "aboard-2"].map((k) => caches.delete(k))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const page = mine(e.request.url); if (e.request.method !== "GET" || !page) return;
  const fresh = fetch(e.request).then((r) => { if (!r.ok || r.redirected || r.type === "opaqueredirect") throw 0;      // an error, or a Wi-Fi sign-in page
    const copy = r.clone(); e.waitUntil(caches.open(KEEP).then((c) => c.put(page, copy))); return r; });
  const slow = new Promise((_, no) => setTimeout(no, 3000));          // a weak signal counts as none
  e.respondWith(Promise.race([fresh, slow]).catch(() => caches.match(page).then((r) => r || fetch(e.request))));
});
