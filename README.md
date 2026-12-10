# appNotasMovil

App personal para iPhone (PWA) que sustituye al bloc de notas, a Recordatorios y a tres chats de WhatsApp.
Cinco secciones en la barra inferior: **Agenda**, **Compras**, **Notas**, **Recordatorios** y **Perris**.

HTML + CSS + JavaScript puro (módulos ES), sin frameworks ni compilación: GitHub Pages sirve los archivos tal cual.

> Estado: Las cinco secciones guardan sus datos en IndexedDB (solo en este iPhone).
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
| `js/compras/` | Sección Compras (checklist): `datos.js` (almacén `compras`). |
| `js/atras.js` | Pila de «atrás»: el gesto de deslizar desde el borde izquierdo cierra la pantalla de más arriba. |
| `js/migracion.js` | Una sola vez: pasa los mensajes de la antigua sección Claude a una nota «Claude (archivo)». |
| `js/pulsacion.js` | Pulsación larga (la usan Compras y Recordatorios). |
| `js/ui.js`, `js/icons.js` | Cabecera, estado vacío, aviso breve e iconos SVG. |
| `js/atajos.js` | Abre un Atajo de iOS (`shortcuts://run-shortcut`). Lo usa Recordatorios. |
| `js/recordatorios/datos.js` | Almacén `recordatorios`, grupos por día, textos de fecha y carga JSON del Atajo. |
| `js/perris/` | Sección Perris: `datos.js` (cuentas en céntimos), `formulario.js` y `ficha.js`. |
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


## Crear el Atajo "Crear recordatorio"

Una PWA en iOS **no puede programar avisos**. Por eso, al guardar un recordatorio la app lo guarda aquí
y abre un Atajo que lo crea en la app **Recordatorios de Apple**, que es la que te avisa. Lo creas una sola
vez, a mano, en la app **Atajos** del iPhone.

### Qué manda la app
Al Atajo le llega un **texto con este JSON** (la fecha en 24 h, sin zona horaria):

```
{"titulo": "Llamar al dentista", "fecha": "2026-12-10 09:00"}
```

### Pasos
1. Abre **Atajos** → pestaña **Atajos** → **+** (arriba a la derecha).
2. Toca el nombre de arriba → **Renombrar** y ponle **exactamente** `Crear recordatorio` (con esa mayúscula y sin
   punto final: la app lo busca por el nombre).
3. Toca la **(i)** (detalles) → **Mostrar en la hoja de compartir** desactivado, y en **Tipos aceptados** deja
   marcado **solo «Texto»** (así el atajo entiende que recibe texto).
4. Añade estas acciones **en este orden** (usa el buscador de acciones; los nombres pueden variar un poco según
   la versión de iOS):
   1. **Obtener diccionario de** → toca la variable y elige **Entrada del atajo**.
   2. **Obtener valor del diccionario** → «Obtener **Valor** de **titulo** en **Diccionario**».
   3. **Obtener valor del diccionario** → «Obtener **Valor** de **fecha** en **Diccionario**».
   4. **Obtener fechas de** → toca la variable y elige **Valor del diccionario** *de la acción 3* (la de `fecha`).
   5. **Añadir recordatorio nuevo** (se busca escribiendo «recordatorio»):
      - **Recordatorio** (el título): variable **Valor del diccionario** *de la acción 2* (la de `titulo`).
      - **Lista**: la que tú elijas.
      - Toca **Mostrar más** → **Alerta** → **Fecha de alerta** y elige la variable **Fechas** *de la acción 4*.
5. Para comprobarlo sin la app: toca ▶ en el Atajo. Te pedirá el texto: pega
   `{"titulo": "Prueba", "fecha": "2026-12-10 09:00"}` (con una fecha futura de verdad). Debe aparecer
   «Prueba» en Recordatorios con la alerta a esa hora.
6. La primera vez, iOS pedirá permiso para que Atajos acceda a **Recordatorios**: Permitir.

### Cómo se usa
En la app: **Recordatorios → +** → texto y cuándo (**Mañana 9:00** viene preseleccionado) → **Guardar**.
La app guarda el recordatorio, muestra «Abriendo Atajos… vuelve a la app al terminar», abre el Atajo y
este lo crea en Recordatorios de Apple. **Vuelve tú a la app** cuando termine (Atajos no te devuelve solo).

### Cosas a saber
- **El formato de fecha `YYYY-MM-DD HH:MM` no está probado en un iPhone**; es el que el detector de «Obtener
  fechas de» suele entender sin depender del idioma, pero hay que comprobarlo con la prueba del paso 5.
  Si «Obtener fechas» no reconoce la fecha (o la entiende mal), se cambia el formato en `cargaAtajo()` de
  `js/recordatorios/datos.js` y se actualiza esta guía a la vez.
- Marcar como hecho o borrar un recordatorio **en esta app no lo toca en Recordatorios de Apple**, y al revés.
- Si editas un recordatorio ya enviado, lo del iPhone no cambia: usa **Reenviar a Recordatorios** (pulsación larga).
  Eso crea otro nuevo en Apple, así que borra el viejo allí a mano.
- Desde un ordenador no se envía nada: el recordatorio solo se guarda en la app.
