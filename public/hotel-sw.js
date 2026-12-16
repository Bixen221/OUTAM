// Service worker du tableau de bord hôtel (/hotel) : rend l'espace installable comme une application
// et affiche les nouvelles demandes même quand l'application est fermée. Aucun cache des données.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

// Réseau uniquement ; page simple si le téléphone est hors connexion.
self.addEventListener('fetch', (event) => {
  if (event.request.mode !== 'navigate') return;
  event.respondWith(fetch(event.request).catch(() => new Response(
    '<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>OUTAM Hôtels</title></head>' +
    '<body style="margin:0;font-family:Arial,sans-serif;background:#0A0A0A;color:#fff;display:flex;align-items:center;justify-content:center;min-height:100vh;text-align:center;padding:24px">' +
    '<div><h1 style="color:#E0CD57;font-size:20px">Pas de connexion / No connection</h1>' +
    '<p style="color:#d6d3d1">Les demandes s\'afficheront dès le retour du réseau.<br>Requests will show as soon as you are back online.</p>' +
    '<button onclick="location.reload()" style="margin-top:12px;background:#E0CD57;color:#0A0A0A;border:0;border-radius:999px;padding:12px 20px;font-weight:bold">Réessayer / Retry</button></div></body></html>',
    { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
  )));
});

self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch (e) { data = { body: event.data && event.data.text() }; }
  event.waitUntil(self.registration.showNotification(data.title || 'OUTAM Hôtels', {
    body: data.body || '',
    icon: '/icons/hotel-192.png',
    badge: '/icons/hotel-192.png',
    tag: data.tag || 'outam-manager',
    renotify: true,
    requireInteraction: true,
    vibrate: [200, 100, 200, 100, 200],
    data: { url: data.url || '/hotel' },
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/hotel';
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) {
      if (new URL(c.url).pathname.startsWith('/hotel') && 'focus' in c) return c.focus();
    }
    return self.clients.openWindow(url);
  }));
});
