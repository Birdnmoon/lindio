// pwa/sw.js — Service Worker
const CACHE_NAME = 'lindio-v1';
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/style.css',
  '/app.js',
  '/manifest.json',
  '/components/player.js',
  '/components/chat.js',
  '/components/profile.js',
  '/components/settings.js',
];

// 安装：缓存静态资源
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(STATIC_ASSETS))
  );
  self.skipWaiting();
});

// 激活：清理旧缓存
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// 请求拦截：网络优先，失败回退缓存
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // 仅处理 http/https 请求，跳过 chrome-extension 等协议
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return;
  }

  // API 和 WebSocket 不缓存
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/stream')) {
    return;
  }

  // TTS 音频：缓存优先
  if (url.pathname.startsWith('/tts/')) {
    event.respondWith(
      caches.match(event.request).then(cached => {
        if (cached) return cached;
        return fetch(event.request).then(response => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
          }
          return response;
        });
      })
    );
    return;
  }

  // 静态资源：网络优先
  event.respondWith(
    fetch(event.request)
      .then(response => {
        if (response.ok) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
        }
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});
