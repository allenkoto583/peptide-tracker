// Loaded into the app's service worker (see vite.config.js): shows the
// morning push and opens the app when it's tapped.
self.addEventListener("push", (event) => {
  let msg = {};
  try {
    msg = event.data ? event.data.json() : {};
  } catch {
    msg = { body: event.data ? event.data.text() : "" };
  }
  const scope = self.registration.scope;
  event.waitUntil(
    self.registration.showNotification(msg.title || "This morning", {
      body: msg.body || "",
      tag: msg.tag || "morning",
      icon: new URL("icons/icon-192.png", scope).href,
      badge: new URL("icons/icon-192.png", scope).href,
      data: { url: new URL(msg.url || "./", scope).href },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url || self.registration.scope;
  event.waitUntil(
    (async () => {
      const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const open = wins.find((w) => w.url.startsWith(self.registration.scope));
      if (open) return open.focus();
      return self.clients.openWindow(url);
    })()
  );
});
