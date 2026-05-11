const CACHE_NAME = 'shqipmira-cache-v1';
const ASSETS_TO_CACHE = [
  './',
  'index.html',
  'manifest.json',
  'logo.svg'
];

// Installs the Service Worker and pre-caches basic assets
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('[Service Worker] Pre-caching core assets');
      return cache.addAll(ASSETS_TO_CACHE);
    }).then(() => self.skipWaiting())
  );
});

// Activates and cleans up old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            console.log('[Service Worker] Deleting old cache:', key);
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Fetches assets with an optimized mixed caching strategy:
// 1. Stale-While-Revalidate for static assets (JS, CSS, SVGs, images, audios) for instant load
// 2. Network-First with a fast 2.5-second timeout for pages & documents to prevent "Lie-Fi" freeze
// 3. Fallback to cached entry shell for any text/html request when offline

// Helper: Fetch with a fast-reject timeout to prevent sluggish infinite-loading behaviors
function fetchWithTimeout(request, timeoutMs = 2500) {
  return new Promise((resolve, reject) => {
    const timeoutId = setTimeout(() => {
      reject(new Error('Kërkesa e rrjetit u ndal me kohë jashtë (Timeout)'));
    }, timeoutMs);

    fetch(request).then(
      (response) => {
        clearTimeout(timeoutId);
        resolve(response);
      },
      (err) => {
        clearTimeout(timeoutId);
        reject(err);
      }
    );
  });
}

// Helper: Stale-While-Revalidate pattern (Serve instantly, update asynchronously)
function staleWhileRevalidate(request) {
  return caches.match(request).then((cachedResponse) => {
    const fetchPromise = fetch(request)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(request, responseToCache);
          });
        }
        return networkResponse;
      })
      .catch((err) => {
        console.warn('[Service Worker] Background update failed:', err);
      });

    // Return the cached response immediately if we have it, otherwise wait for network
    return cachedResponse || fetchPromise;
  });
}

self.addEventListener('fetch', (event) => {
  // Only handle HTTP/HTTPS, skip dev websocket/extension protocols
  if (!event.request.url.startsWith('http')) return;

  // Don't intercept writable methods (POST, PUT, DELETE) or database operations
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);

  // Skip OAuth, authentication and Firebase endpoints
  if (url.pathname.includes('/api/auth') || url.hostname.includes('firebase') || url.hostname.includes('googleapis')) {
    return;
  }

  // Detect static assets (JS, CSS, images, JSON files, SVG, WAV audios, fonts)
  const isStaticAsset = 
    url.pathname.match(/\.(js|css|png|jpg|jpeg|gif|svg|woff2|json|wav|ico)$/) ||
    ASSETS_TO_CACHE.some(asset => url.pathname.endsWith(asset));

  if (isStaticAsset) {
    // Serve static files instantly from cache & refresh cache in background
    event.respondWith(staleWhileRevalidate(event.request));
  } else {
    // For navigation requests and pages, attempt network with a 2.5s timeout, defaulting to cache
    const isHtmlRequest = event.request.headers.get('accept')?.includes('text/html');

    event.respondWith(
      fetchWithTimeout(event.request, 2500)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseToCache = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseToCache);
            });
          }
          return networkResponse;
        })
        .catch(() => {
          // Fallback sequence when offline or timeout occurs
          return caches.match(event.request).then((cachedResponse) => {
            if (cachedResponse) {
              return cachedResponse;
            }
            // If offline/timeout and HTML sheet was requested, serve cached index shell
            if (isHtmlRequest) {
              return caches.match('./') || caches.match('index.html');
            }
          });
        })
    );
  }
});
