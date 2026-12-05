/* ============================================================================
   StudyOS 2027 — Service Worker PWA (Thông báo Lịch học)
   Tuyệt đối không đăng ký fetch handler / không cache cứng HTML/JS/CSS
   để không làm kẹt cơ chế cache-busting ?v=N trên GitHub Pages.
   ============================================================================ */

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  event.waitUntil((async () => {
    const clientList = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of clientList) {
      if ('focus' in client) {
        await client.focus();
        try {
          client.postMessage({ type: 'studyos:reminder-click', payload: data });
        } catch {}
        return;
      }
    }
    if (self.clients.openWindow) {
      try {
        const opened = await self.clients.openWindow('./index.html');
        if (opened) {
          opened.postMessage({ type: 'studyos:reminder-click', payload: data });
        }
      } catch {}
    }
  })());
});
