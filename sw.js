/* Service worker de appNotasMovil
 *
 * >>> SUBE ESTE NÚMERO cada vez que cambies algo (HTML, CSS, JS, iconos...). <<<
 * Al cambiar, el iPhone descarga todo de nuevo y borra la caché antigua.
 */
const CACHE_VERSION = 5;
const CACHE = `appnotas-v${CACHE_VERSION}`;

// Todo lo que la app necesita para abrir sin conexión (rutas relativas al sw.js)
const ARCHIVOS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/variables.css',
  'css/app.css',
  'css/chat.css',
  'css/agenda.css',
  'css/notas.css',
  'js/app.js',
  'js/db.js',
  'js/fechas.js',
  'js/agenda/datos.js',
  'js/agenda/inicio.js',
  'js/agenda/semana.js',
  'js/agenda/dia.js',
  'js/notas/datos.js',
  'js/notas/editor.js',
  'js/router.js',
  'js/icons.js',
  'js/ui.js',
  'js/chat.js',
  'js/atajos.js',
  'js/vistas/agenda.js',
  'js/vistas/claude.js',
  'js/vistas/notas.js',
  'js/vistas/recordatorios.js',
  'js/vistas/perris.js',
  'assets/doodle.svg',
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
];

self.addEventListener('install', (e) => {
  // {cache: 'reload'} evita copiar versiones viejas de la caché HTTP del navegador
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(ARCHIVOS.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((claves) => Promise.all(claves.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Primero la caché; si no está, red. Las navegaciones sin red caen en index.html.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      return fetch(e.request).catch(() =>
        e.request.mode === 'navigate' ? caches.match('index.html') : Response.error()
      );
    })
  );
});
