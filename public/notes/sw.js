// Shows system notifications (src/notify/system.ts): phones and tablets accept them only from a service worker.
// It lives under /notes/ so it never touches the offline copy, which public/sw.js serves.
self.addEventListener("install", () => self.skipWaiting());
// A reminder from the server (worker/notes.ts), also while MEDQUEST is closed. Every push must show a note, or the device stops delivering them.
self.addEventListener("push", (e) => {
  const { title = "MEDQUEST", body = "", tag, hash = "" } = e.data?.json() ?? {};
  e.waitUntil((async () => {
    // With the page in front the app has already played its own sound, so the note replaces the app's quietly.
    const seen = (await self.clients.matchAll({ type: "window", includeUncontrolled: true })).some((c) => c.visibilityState === "visible");
    await self.registration.showNotification(title, { body, tag, icon: "/icon-192.png", data: { hash }, ...(tag ? { renotify: !seen } : {}) });
  })());
});
// A tap opens MEDQUEST on the page the note is about.
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const hash = e.notification.data?.hash ?? "";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async ([page]) => {
    if (!page) return self.clients.openWindow("/" + hash);
    page.postMessage({ medquestOpen: hash });
    return page.focus();
  }));
});
