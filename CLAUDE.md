# appNotasMovil

PWA personal de Diego para el iPhone que sustituye a Notas, Recordatorios y tres chats de WhatsApp.
Secciones: Inicio, Agenda (pantalla «Hoy»), Notas, Compras, Claude y Más (Perris, Galería, Obsidian, Estilo…). Estructura y detalles en `README.md`;
estado actual en `docs/ESTADO_Y_PASOS.md`.

Repo público `diegoonz/appNotasMovil`, publicado en https://diegoonz.github.io/appNotasMovil/

## Ejecutar
`py -m http.server 8080` y abrir `http://localhost:8080` en modo móvil.

## Reglas
- HTML, CSS y JavaScript puro (módulos ES), sin frameworks ni compilación.
- Antes de tocar nada, `git pull`: también se trabaja desde sesiones en la nube.
- Al cambiar algo, subir `CACHE_VERSION` en `sw.js`; si hay archivos nuevos, añadirlos a `ARCHIVOS`.
- Colores solo en `css/variables.css` (tres temas); tras tocarlos, `node tests/contraste.mjs`.
- Fotos: para añadir, `agregar()`; `aplicar()` sustituye todas.
- Antes de subir: `node tests/analizar.test.mjs` y `py tests/app.py`.
- Nunca borrar registros del usuario sin su confirmación.
- Datos en IndexedDB (migraciones por `oldVersion`); dinero en céntimos.
- El repo es público: sin contraseñas ni datos personales.
