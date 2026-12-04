/* 门户专用跨源隔离 Service Worker（Scope: /games/）
   给门户文档加 COOP/COEP，使内嵌的 Changed iframe 能继承跨源隔离，
   mkxp-z 引擎得以在门户内（#play）运行；千恋 iframe 在 credentialless 下照常加载。 */
self.addEventListener('install', function () {
  self.skipWaiting();
});
self.addEventListener('activate', function (event) {
  event.waitUntil(self.clients.claim());
});
self.addEventListener('fetch', function (event) {
  var request = event.request;
  // 只给页面文档加隔离头；其余资源原样透传
  if (request.mode !== 'navigate') return;
  if (request.cache === 'only-if-cached' && request.mode !== 'same-origin') return;
  event.respondWith(
    fetch(request, { cache: 'reload' }).then(function (response) {
      if (response.status === 0) return response;
      var headers = new Headers(response.headers);
      headers.set('Cross-Origin-Embedder-Policy', 'credentialless');
      headers.set('Cross-Origin-Opener-Policy', 'same-origin');
      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers: headers
      });
    }).catch(function (err) {
      console.error(err);
    })
  );
});
