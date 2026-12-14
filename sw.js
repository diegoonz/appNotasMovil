/* Service worker de appNotasMovil
 *
 * >>> SUBE ESTE NÚMERO cada vez que cambies algo (HTML, CSS, JS, iconos...). <<<
 * Al cambiar, el iPhone descarga todo de nuevo y borra la caché antigua.
 */
const CACHE_VERSION = 17;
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
  'css/recordatorios.css',
  'css/perris.css',
  'css/claude.css',
  'css/mas.css',
  'css/tema.css',
  'js/app.js',
  'js/db.js',
  'js/fechas.js',
  'js/agenda/datos.js',
  'js/agenda/inicio.js',
  'js/agenda/semana.js',
  'js/agenda/dia.js',
  'js/notas/datos.js',
  'js/notas/editor.js',
  'js/compras/datos.js',
  'js/atras.js',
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
  'js/atajos.js',
  'js/vistas/agenda.js',
  'js/vistas/compras.js',
  'js/vistas/notas.js',
  'js/vistas/recordatorios.js',
  'js/vistas/perris.js',
  'js/vistas/claude.js',
  'js/vistas/mas.js',
  'js/claude/datos.js',
  'js/claude/formulario.js',
  'js/compartir.js',
  'js/imagenes.js',
  'js/importar/analizar.js',
  'js/importar/guardar.js',
  'js/claves/datos.js',
  'js/copia.js',
  'js/avisos.js',
  'js/recordatorios/tarjeta-avisos.js',
  'js/vistas/importar.js',
  'js/vistas/claves.js',
  'js/vistas/copia.js',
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

// Primero la caché (la app abre al instante, sin esperar a la red) y, a la vez, se pide la versión
// nueva en segundo plano para la próxima apertura. Antes era "primero la red": con mala cobertura
// cada uno de los ~40 archivos esperaba a internet y la app tardaba en abrir.
// Las versiones nuevas llegan al subir CACHE_VERSION: el iPhone instala este sw.js nuevo y la app
// se recarga sola (ver app.js, controllerchange).
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;           // lo de fuera (miniaturas, etc.) va directo
  const navegacion = e.request.mode === 'navigate';
  e.respondWith(
    caches.open(CACHE).then(async (c) => {
      const hit = await c.match(navegacion ? 'index.html' : e.request, { ignoreSearch: true });
      const red = fetch(e.request, { cache: 'no-cache' })
        .then((resp) => { if (resp.ok && !navegacion) c.put(e.request, resp.clone()); return resp; })
        .catch(() => null);
      if (hit) { e.waitUntil(red); return hit; }
      return (await red) || (navegacion ? c.match('index.html') : Response.error());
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
    if (!app) return self.clients.openWindow('./#recordatorios');
    app.postMessage({ ir: 'recordatorios' });
    return app.focus();
  }));
});
