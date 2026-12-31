// O Radar de Futuros ficava neste endereço e instalava um service worker.
// Este arquivo o substitui: apaga o cache antigo e se remove do navegador.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k.startsWith('radar-')).map((k) => caches.delete(k))))
      .then(() => self.registration.unregister()),
  );
});
