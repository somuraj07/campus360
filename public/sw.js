/* Timelly PWA service worker — enables browser install and standalone app mode. */
self.addEventListener("install", () => {
  void self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  // Passthrough network fetch — but a rejected fetch (offline, request aborted by
  // fast navigation, dev server restart mid-request) must not surface as an
  // uncaught promise rejection in the client console.
  event.respondWith(
    fetch(event.request).catch(
      () => new Response("", { status: 503, statusText: "Network error" })
    )
  );
});

/* ── Push notifications ────────────────────────────────────────────────────────
 * The server sends { title, body, url, tag } (lib/push/webPush.ts). Shown even when
 * no portal tab is open. `tag` lets the same message replace, not duplicate, an
 * in-app copy shown by the open tab.
 */
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: "New notification", body: event.data ? event.data.text() : "" };
  }
  const title = typeof data.title === "string" && data.title ? data.title : "New notification";
  const url = typeof data.url === "string" && data.url.startsWith("/") ? data.url : "/";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: typeof data.body === "string" ? data.body : "",
      icon: "/icon.png",
      badge: "/icon.png",
      tag: typeof data.tag === "string" ? data.tag : undefined,
      data: { url },
    })
  );
});

/* Tapping a notification focuses an open portal tab (navigating it) or opens a new one. */
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const raw = event.notification.data && event.notification.data.url;
  const target = new URL(typeof raw === "string" && raw.startsWith("/") ? raw : "/", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((wins) => {
      for (const win of wins) {
        if (new URL(win.url).origin === self.location.origin && "focus" in win) {
          return win.focus().then((w) => (w && "navigate" in w ? w.navigate(target) : w));
        }
      }
      return self.clients.openWindow ? self.clients.openWindow(target) : undefined;
    })
  );
});
