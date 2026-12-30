/*
 * Läuft im Service Worker. Zeigt die gespeicherte Startseite auf ein Skript, das es nicht mehr gibt,
 * startet die App nicht und kann auch kein Update auslösen. Dann übernimmt die neue Version sofort.
 */
let isRescue = false;

async function isStoredAppBroken() {
  const names = (await caches.keys()).filter((name) => name.startsWith('workbox-precache'));
  const checks = names.map(async (name) => {
    const cache = await caches.open(name);
    const pages = (await cache.keys()).filter(({ url }) =>
      new URL(url).pathname.endsWith('/index.html'),
    );
    return Promise.all(
      pages.map(async (request) => {
        const html = await (await cache.match(request)).text();
        const script = /<script[^>]+src="([^"]+)"/.exec(html)?.[1];
        return (
          !script || !(await cache.match(new URL(script, request.url), { ignoreSearch: true }))
        );
      }),
    );
  });
  const broken = (await Promise.all(checks)).flat();
  return broken.length > 0 && broken.every(Boolean);
}

self.addEventListener('install', (event) => {
  if (!self.registration.active) return;
  event.waitUntil(
    isStoredAppBroken().then((isBroken) => {
      isRescue = isBroken;
      if (isBroken) return self.skipWaiting();
    }),
  );
});

self.addEventListener('activate', () => {
  if (!isRescue) return;
  // Nicht abwarten: Das Neuladen wartet seinerseits auf das Ende von "activate".
  void self.clients
    .matchAll({ type: 'window', includeUncontrolled: true })
    .then((windows) => windows.forEach((client) => void client.navigate(client.url)));
});
