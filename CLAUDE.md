# appNotasMovil

PWA personal de Diego para el iPhone que sustituye a Notas, Recordatorios y tres chats de WhatsApp.
Secciones: Agenda, Compras, Notas, Recordatorios y Perris. Estructura y detalles en `README.md`;
estado actual en `docs/ESTADO_Y_PASOS.md`.

Repo público `diegoonz/appNotasMovil`, publicado en https://diegoonz.github.io/appNotasMovil/

## Ejecutar
`py -m http.server 8080` y abrir `http://localhost:8080` en modo móvil.

## Reglas
- HTML, CSS y JavaScript puro (módulos ES), sin frameworks ni compilación.
- Antes de tocar nada, `git pull`: también se trabaja desde sesiones en la nube.
- Al cambiar algo, subir `CACHE_VERSION` en `sw.js`; si hay archivos nuevos, añadirlos a `ARCHIVOS`.
- Datos en IndexedDB (migraciones por `oldVersion`); dinero en céntimos.
- El repo es público: sin contraseñas ni datos personales.
