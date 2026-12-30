/* Service worker de appNotasMovil
 *
 * >>> SUBE ESTE NÚMERO cada vez que cambies algo (HTML, CSS, JS, iconos...). <<<
 * Al cambiar, el iPhone descarga todo de nuevo y borra la caché antigua.
 */
const CACHE_VERSION = 49;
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
  'css/compras.css',
  'css/perris.css',
  'css/claude.css',
  'css/mas.css',
  'css/tema.css',
  'js/tema.js',
  'js/umbra.js',
  'js/app.js',
  'js/db.js',
  'js/fechas.js',
  'js/agenda/datos.js',
  'js/agenda/tira.js',
  'js/agenda/semana.js',
  'js/agenda/dia.js',
  'js/agenda/analizar.js',
  'js/agenda/sinfecha.js',
  'js/notas/datos.js',
  'js/notas/editor.js',
  'js/notas/formato.js',
  'js/notas/markdown.js',
  'js/compras/datos.js',
  'js/atras.js',
  'js/menu.js',
  'js/barra-pegar.js',
  'js/bandeja/datos.js',
  'js/vistas/pegar.js',
  'js/migracion.js',
  'js/pulsacion.js',
  'js/recordatorios/datos.js',
  'js/perris/datos.js',
  'js/perris/formulario.js',
  'js/perris/ficha.js',
  'js/router.js',
  'js/icons.js',
  'js/ui.js',
  'js/borradores.js',
  'js/vistas/inicio.js',
  'js/vistas/estilo.js',
  'js/vistas/obsidian.js',
  'js/vistas/agenda.js',
  'js/vistas/compras.js',
  'js/vistas/notas.js',
  'js/vistas/galeria.js',
  'js/galeria/zip.js',
  'js/galeria/datos.js',
  'js/vistas/perris.js',
  'js/vistas/claude.js',
  'js/claude/datos.js',
  'js/claude/formulario.js',
  'js/compartir.js',
  'js/imagenes.js',
  'js/adjuntos.js',
  'js/importar/analizar.js',
  'js/importar/guardar.js',
  'js/claves/datos.js',
  'js/copia.js',
  'js/avisos.js',
  'js/vistas/importar.js',
  'js/vistas/claves.js',
  'js/vistas/copia.js',
  'js/sync.js',
  'js/vistas/sincronizacion.js',
  'fuentes/nunito.woff2',
  'fuentes/literata.woff2',
  'fuentes/pixelify-sans.woff2',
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

// Primero la caché (la app abre al instante, sin esperar a la red). La caché NO se toca archivo a
// archivo: mezclaría ficheros viejos y nuevos. Las versiones nuevas llegan enteras al subir
// CACHE_VERSION: el iPhone instala este sw.js nuevo y la app se recarga sola (app.js, controllerchange).
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;           // lo de fuera (miniaturas, etc.) va directo
  const navegacion = e.request.mode === 'navigate';
  e.respondWith(
    caches.open(CACHE).then(async (c) => {
      const hit = await c.match(navegacion ? 'index.html' : e.request, { ignoreSearch: true });
      return hit || fetch(e.request);
    })
  );
});

// ---------- Avisos (los manda el servidor de la carpeta servidor/) ----------
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data.json(); } catch { /* sin datos: aviso genérico */ }
  const hora = d.cuando ? new Date(d.cuando).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }) : '';
  // iOS exige enseñar siempre una notificación por cada push
  e.waitUntil(self.registration.showNotification(d.titulo || 'Recordatorio', {
    body: hora ? `Recordatorio de las ${hora}` : 'Recordatorio',
    tag: d.id,
    icon: 'icons/icon-192.png',
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((abiertas) => {
    const app = abiertas.find((c) => c.url.startsWith(self.registration.scope));
    if (!app) return self.clients.openWindow('./#agenda');
    return app.focus();
  }));
});
