/// <reference lib="webworker" />
// The hub's service worker (built by vite-plugin-pwa, see vite.config.ts), for the hub and all its
// modules; a module never registers its own. It:
// - keeps the hub's files (modules included) cached, so it opens without a connection;
// - keeps downloaded images from Supabase Storage on the device;
// - shows the push notifications sent by the server job (the calendar's reminders, for now), also
//   while the app is closed or the phone is locked; modules subscribe through
//   `navigator.serviceWorker.ready`, which is this worker;
// - opens the hub when a notification is tapped.
// Moved here from the calendar's own service worker (modules/calendar/src/sw.ts).
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from "workbox-precaching";
import { NavigationRoute, registerRoute } from "workbox-routing";
import { clientsClaim } from "workbox-core";

declare let self: ServiceWorkerGlobalScope;

// A new version takes over straight away instead of waiting for every tab to close.
self.skipWaiting();
clientsClaim();

precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();
// Every address in the hub (/, /m/calendar/...) is the same single page.
registerRoute(new NavigationRoute(createHandlerBoundToURL("index.html")));

// ---- Images ---------------------------------------------------------------------------------------
// Images from Supabase Storage (the calendar's task backgrounds and genre icons) are kept on the
// device once downloaded, so they show at once (also offline, and after iOS has thawed the app).
// Stored files never change, as every upload gets a new name, so a kept copy is never out of date.
// Signed URLs get a new token now and then; the copy is found by the file's path, whatever the token.

/** The calendar empties it on signing out (modules/calendar/src/contexts/AuthContext.tsx). */
const IMAGE_CACHE = "images-v1";
/** Oldest copies go beyond this many. */
const MAX_IMAGES = 150;

const IMAGE_PATH = /^\/storage\/v1\/object\/(sign\/backgrounds|public\/genre-icons)\//;

/** The URL without its query: the signed URL's token, or a retry's cache buster. */
const cacheKey = (url: URL) => `${url.origin}${url.pathname}`;

async function trimImageCache(cache: Cache) {
  const keys = await cache.keys();
  // Keys come back oldest first.
  await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_IMAGES)).map(key => cache.delete(key)));
}

async function cachedImage(request: Request, url: URL): Promise<Response> {
  const cache = await caches.open(IMAGE_CACHE);
  const key = cacheKey(url);
  const kept = await cache.match(key);
  if (kept) return kept;

  // Fetched with CORS (Storage allows it), so the response can be checked and kept; an image
  // request's own no-cors response couldn't be.
  const response = await fetch(request.url, { mode: "cors", credentials: "omit" });
  if (response.ok) {
    await cache.put(key, response.clone());
    trimImageCache(cache);
  }
  return response;
}

registerRoute(
  ({ url, request }) => request.method === "GET" && IMAGE_PATH.test(url.pathname),
  ({ request, url }) => cachedImage(request, url).catch(() => fetch(request)),
);

// ---- Push notifications -----------------------------------------------------------------------------

/** What the server sends (see sendPush in modules/calendar/supabase/functions/tick/index.ts). */
interface PushPayload {
  title: string;
  body?: string;
  tag?: string;
  /** Where a tap leads, inside the hub. */
  url?: string;
}

function readPayload(event: PushEvent): PushPayload {
  try {
    const data = event.data?.json() as PushPayload | undefined;
    if (data?.title) return data;
  } catch {
    // not JSON: show the text as it is
  }
  return { title: "Rae Hub", body: event.data?.text() };
}

self.addEventListener("push", event => {
  const { title, body, tag, url } = readPayload(event);
  // Every push must show a notification: iOS cancels the subscription of apps that don't.
  event.waitUntil(self.registration.showNotification(title, {
    body,
    tag,
    icon: "/pwa-192.png",
    badge: "/pwa-192.png",
    data: { url: url ?? "/" },
  }));
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const url = new URL((event.notification.data as { url?: string } | null)?.url ?? "/", self.location.origin).href;

  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const open = windows.find(w => new URL(w.url).origin === self.location.origin);
    if (open) {
      await open.focus();
      return;
    }
    await self.clients.openWindow(url);
  })());
});
