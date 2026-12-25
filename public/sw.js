// The app shell, so the page opens with no connection at all.
//
// Only same-origin GETs are cached, and /api/ is never served from the cache:
// a stale verdict would be worse than no verdict. Navigations go to the network
// first and fall back to the cached shell; built assets are cache-first because
// their names change when they change.

// The version is in the cache name on purpose. A new worker deletes every cache
// it does not own, so bumping this number is how a device that kept an old
// shell lets go of it: the phone was opening a cached page that pointed at a
// bundle two designs old, and no amount of deploying changed what it showed.
// Bump it whenever the shell changes in a way the person must see.
const CACHE = 'sussbury-shell-v2';
// Where a shared picture waits for the page to pick it up. The share sheet posts
// to /share, the worker keeps the picture here, and the page reads it once and
// deletes it. Nothing leaves the device at this step.
const SHARE_CACHE = 'sussbury-share-v1';

self.addEventListener('install', () => {
  // The new worker takes over at once instead of waiting for every tab to close.
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE && key !== SHARE_CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

// A shared picture arrives as a POST to /share. It is kept in a cache the page
// reads once, and the person is sent to the share screen with the picture waiting
// there: a phone's share sheet cannot hand a file to a page in the URL.
self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method === 'POST' && new URL(request.url).pathname === '/share') {
    event.respondWith(
      (async () => {
        try {
          const form = await request.formData();
          const cache = await caches.open(SHARE_CACHE);
          const fields = {
            title: String(form.get('title') ?? ''),
            text: String(form.get('text') ?? ''),
            url: String(form.get('url') ?? ''),
            at: Date.now(),
            hasImage: false,
          };
          const file = form.get('image');
          if (file && typeof file !== 'string' && file.size > 0) {
            await cache.put(
              '/shared-image',
              new Response(file, {
                headers: {
                  'Content-Type': file.type || 'application/octet-stream',
                  'X-File-Name': encodeURIComponent(file.name || 'shared-image'),
                },
              }),
            );
            fields.hasImage = true;
          }
          await cache.put('/shared-fields', new Response(JSON.stringify(fields), {
            headers: { 'Content-Type': 'application/json' },
          }));
          return Response.redirect('/share?shared=1', 303);
        } catch {
          return Response.redirect('/share?shared=0', 303);
        }
      })(),
    );
    return;
  }
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  // Same origin only. The app sets type from the system faces, so there is no
  // font request to cache from anywhere else.
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put('/index.html', copy));
          return response;
        })
        .catch(() => caches.match('/index.html').then((hit) => hit || Response.error())),
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((hit) => {
      if (hit) return hit;
      return fetch(request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    }),
  );
});

// ---------------------------------------------------------------------------
// Family alerts, when the app is not open
// ---------------------------------------------------------------------------
// The payload carries what the alert row carries: that someone in the circle
// checked something dangerous, in the guardian's own language. Never the body of
// a message. A tap opens the app on its first screen.
self.addEventListener('push', (event) => {
  let payload = { title: 'Sussbury', body: '', url: '/' };
  try {
    if (event.data) payload = { ...payload, ...event.data.json() };
  } catch {
    // A payload that is not JSON still deserves a notification with the default
    // words rather than silence.
  }
  event.waitUntil(
    self.registration.showNotification(payload.title || 'Sussbury', {
      body: payload.body || '',
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      dir: 'auto',
      tag: 'sussbury-family-alert',
      renotify: true,
      data: { url: payload.url || '/' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if ('focus' in client) {
          if ('navigate' in client && url) client.navigate(url).catch(() => undefined);
          return client.focus();
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});
