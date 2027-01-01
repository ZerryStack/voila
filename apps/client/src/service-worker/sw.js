// Two jobs: open the app without a connection, and show reminders. It never touches a call to /api, so no goal or photo
// passes through here.
import { cleanupOutdatedCaches, matchPrecache, precacheAndRoute } from "workbox-precaching";
import { NavigationRoute, registerRoute } from "workbox-routing";
import { NetworkOnly } from "workbox-strategies";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

// The page comes from the network whenever it can, so a new version shows up at once, and so does anything Netlify puts in
// front of the site. Only when that fails or takes too long is it the page from last time.
const page = new NetworkOnly({
  networkTimeoutSeconds: 4,
  plugins: [
    {
      fetchDidSucceed: async ({ response }) => {
        if (response.status >= 500) throw new Error("The server is down.");
        return response;
      },
      handlerDidError: () => matchPrecache("/index.html"),
    },
  ],
});
// First, or "/" would always be answered by the copy.
registerRoute(new NavigationRoute(page, { denylist: [/^\/api\//] }));
precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();

self.addEventListener("push", (event) => {
  const { title, body, url } = event.data.json();
  event.waitUntil(self.registration.showNotification(title, { body, icon: "/icon-192.png", data: { url } }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const { url } = event.notification.data;
  event.waitUntil(
    self.clients.matchAll({ type: "window" }).then(async ([open]) => {
      if (!open) return self.clients.openWindow(url);
      await open.focus();
      return open.navigate(url);
    }),
  );
});
