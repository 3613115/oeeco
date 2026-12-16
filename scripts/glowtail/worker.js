/* Scope is confined to this game's static directory. Never cache auth, invites or API responses. */
self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      const previous = (await caches.keys()).filter(
        (id) => id.startsWith("oeeco-glowtail-") && id !== CACHE,
      );
      const store = await caches.open(CACHE);
      // A returning player with an offline copy keeps the old worker active
      // unless the entire replacement, including the five loops, succeeds.
      const files = previous.length ? [...SHELL, ...LOOPS] : SHELL;
      await store.addAll(
        files.map(
          (url) =>
            new Request(new URL(url, self.registration.scope), {
              cache: "reload",
            }),
        ),
      );
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith("oeeco-glowtail-") && key !== CACHE)
          await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("message", (event) => {
  if (event.data !== "prepare") return;
  event.waitUntil(
    (async () => {
      const store = await caches.open(CACHE);
      for (const url of [...SHELL, ...LOOPS])
        if (!(await store.match(url))) await store.add(url);
      event.source.postMessage("offline");
    })().catch(() => event.source.postMessage("incomplete")),
  );
});
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (
    !url.href.startsWith(self.registration.scope) ||
    event.request.method !== "GET"
  )
    return;
  const path = url.pathname.slice(
    new URL(self.registration.scope).pathname.length,
  );
  if (!SHELL.includes(path) && !LOOPS.includes(path)) return;
  event.respondWith(
    caches
      .open(CACHE)
      .then(async (store) => (await store.match(path)) || fetch(event.request)),
  );
});
