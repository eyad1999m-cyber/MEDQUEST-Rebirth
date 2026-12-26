// Shows system notifications (src/notify/system.ts): phones and tablets accept them only from a service worker.
// It lives under /notes/ so it never touches the offline copy, which public/sw.js serves.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(([page]) => (page ? page.focus() : self.clients.openWindow("/"))));
});
