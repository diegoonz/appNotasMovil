# appNotasMovil

App personal para iPhone (PWA) que sustituye al bloc de notas, a Recordatorios y a tres chats de WhatsApp.
Cinco secciones en la barra inferior: **Agenda**, **Claude**, **Notas**, **Recordatorios** y **Perris**.

HTML + CSS + JavaScript puro (módulos ES), sin frameworks ni compilación: GitHub Pages sirve los archivos tal cual.

> Estado: **Paso 1** (esqueleto instalable). Todavía no se guarda nada; los datos irán a IndexedDB en el Paso 2.
> Las contraseñas no van en esta app.

## Estructura

| Archivo | Qué hace |
|---|---|
| `index.html` | Página única: meta tags de iOS, enlaza CSS y `js/app.js`. |
| `manifest.webmanifest` | Datos de instalación (nombre, iconos, pantalla completa, rutas `./`). |
| `sw.js` | Service worker: guarda todo en caché para el modo avión. **Sube `CACHE_VERSION` al cambiar algo.** |
| `css/variables.css` | Paleta, medidas y safe-areas. Retocar colores aquí. |
| `css/app.css` | Pantalla completa, cabeceras, barra inferior, estados vacíos. |
| `css/chat.css` | Burbujas, caja de texto y fondo doodle de los chats. |
| `js/app.js` | Arranque: registra secciones, ajusta el teclado de iOS y el service worker. |
| `js/router.js` | Barra inferior y cambio de sección sin recargar (recuerda la sección por `#hash`). |
| `js/claude/` | Sección Claude: `datos.js` (almacén `claude`) y `texto.js` (enlaces, etiquetas y días). |
| `js/pulsacion.js` | Pulsación larga (la usa Claude). |
| `js/ui.js`, `js/icons.js` | Cabecera, estado vacío, aviso breve e iconos SVG. |
| `js/atajos.js` | Preparado para el Paso 4 (URL `shortcuts://run-shortcut`). Aún no se usa. |
| `js/vistas/*.js` | Un módulo por sección. |
| `icons/`, `assets/doodle.svg` | Iconos PNG y fondo de los chats (generados). |
| `tools/generar_assets.py` | Regenera iconos y fondo: `py tools/generar_assets.py` (necesita Pillow). |

## Probar en el PC

```
py -m http.server 8080
```
y abrir `http://localhost:8080` (en el navegador, F12 → modo móvil). El service worker funciona en `localhost`.

## Publicar un cambio

1. Edita lo que quieras.
2. Si has añadido o renombrado archivos, actualiza la lista `ARCHIVOS` de `sw.js`.
3. Sube `CACHE_VERSION` en `sw.js` (de 1 a 2, etc.).
4. `git add -A && git commit -m "..." && git push` y espera ~1 minuto a GitHub Pages.
5. En el iPhone, cierra la app del todo y ábrela dos veces: la primera descarga la versión nueva, la segunda ya la usa.
