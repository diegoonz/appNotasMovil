# appNotasMovil

App personal para iPhone (PWA) que sustituye al bloc de notas, a Recordatorios y a tres chats de WhatsApp.
Barra inferior: **Inicio**, **Agenda** (pantalla «Hoy»), **Notas**, **Compras**, **Claude** y **Más** (Perris, Galería, Pegar y guardar, Obsidian, Estilo, Sincronización y Copia de seguridad).

HTML + CSS + JavaScript puro (módulos ES), sin frameworks ni compilación: GitHub Pages sirve los archivos tal cual.

> Estado: todas las secciones guardan sus datos en IndexedDB (solo en este iPhone).
> Las contraseñas van cifradas (ver «Contraseñas»).

## Estructura

| Archivo | Qué hace |
|---|---|
| `index.html` | Página única: meta tags de iOS, enlaza CSS y `js/app.js`. |
| `manifest.webmanifest` | Datos de instalación (nombre, iconos, pantalla completa, rutas `./`). |
| `sw.js` | Service worker: guarda todo en caché para el modo avión. **Sube `CACHE_VERSION` al cambiar algo.** |
| `css/variables.css` | Los tres temas (Lila, Noche Umbra, Blanco y amarillo), letras y medidas. **Único sitio con colores.** |
| `js/tema.js` | Aplica tema, letra y fichas antes de pintar (Más → Estilo; se guarda en el dispositivo). |
| `js/umbra.js`, `js/vistas/inicio.js` | La mascota en pixel art y la portada con atajos. |
| `js/notas/markdown.js`, `js/vistas/obsidian.js` | Notas ↔ Markdown con el formato de la bóveda (ver «Obsidian»). |
| `js/adjuntos.js` | Fotos y archivos de cualquier registro: `agregar()` suma, `aplicar()` sustituye. |
| `fuentes/` | Nunito, Pixelify Sans y Literata (licencia OFL), dentro de la app para que valgan sin conexión. |
| `tests/` | Pruebas (ver «Probar»). |
| `css/app.css` | Pantalla completa, cabeceras, barra inferior, estados vacíos. |
| `css/chat.css` | Lista con caja de escribir abajo (Agenda y Compras). |
| `js/app.js` | Arranque: registra secciones, ajusta el teclado de iOS y el service worker. |
| `js/router.js` | Barra inferior y cambio de sección sin recargar (recuerda la sección por `#hash`). |
| `js/compras/` | Sección Compras (checklist con foto opcional): `datos.js` (almacén `compras`). |
| `js/notas/` | Sección Notas: `datos.js` (almacén `notas`), `editor.js` (pantalla de una nota, guardado automático) y `formato.js` (estilos de párrafo, listas, tareas y negrita/cursiva/subrayado/tachado; limpia el HTML). |
| `js/agenda/sinfecha.js` | Hoja «Sin fecha» de la Agenda (botón en Hoy, atajo y campo en Inicio): cosas sin día, con el mismo editor que Notas. Va en el almacén `agenda` con `tipo:'sinfecha'` y sin `fecha`. |
| `js/claude/` | Sección Claude: enlaces, ideas e imágenes con #etiquetas (`datos.js`, almacén `ia`; `formulario.js`). |
| `js/importar/` | Lectura de WhatsApp, Recordatorios, Perris y notas (`analizar.js`) y guardado sin duplicados (`guardar.js`). |
| `js/claves/`, `js/copia.js` | Contraseñas cifradas y copia de seguridad. |
| `js/compartir.js` | Lo que llega por `?destino=…` o por el portapapeles (ver «Compartir hacia la app»). |
| `js/imagenes.js` | Reduce las fotos (1200 px, JPEG 0.8), miniaturas y visor. |
| `css/claude.css`, `css/tema.css` | Estilo de Claude y Más; capa final del diseño, que se carga la última. |
| `js/atras.js` | Pila de «atrás»: el gesto de deslizar desde el borde izquierdo cierra la pantalla de más arriba. |
| `js/migracion.js` | Una sola vez: pasa los mensajes de la antigua sección Claude a una nota «Claude (archivo)». |
| `js/pulsacion.js` | Pulsación larga (la usan Compras y Recordatorios). |
| `js/ui.js`, `js/icons.js` | Cabecera, estado vacío, aviso breve e iconos SVG. |
| `js/atajos.js` | Abre un Atajo de iOS (`shortcuts://run-shortcut`). Lo usa Recordatorios. |
| `js/recordatorios/datos.js` | Almacén `recordatorios`, grupos por día, textos de fecha y carga JSON del Atajo. |
| `js/perris/` | Sección Perris: `datos.js` (cuentas en céntimos), `formulario.js` y `ficha.js`. |
| `js/vistas/*.js` | Un módulo por sección. |
| `icons/` | Iconos PNG (generados). |
| `tools/generar_assets.py` | Regenera iconos y fondo: `py tools/generar_assets.py` (necesita Pillow). |

## Probar en el PC

```
py -m http.server 8080
```
y abrir `http://localhost:8080` (en el navegador, F12 → modo móvil). El service worker funciona en `localhost`.

Pruebas:
```
node tests/analizar.test.mjs     (cómo entiende la Agenda lo que escribes)
node tests/contraste.mjs         (los tres temas por encima de 4,5:1 y sin colores fuera de variables.css)
py tests/app.py                  (la app entera a 390 px; antes: py -m pip install playwright · py -m playwright install chromium)
```

## Publicar un cambio

1. Edita lo que quieras.
2. Si has añadido o renombrado archivos, actualiza la lista `ARCHIVOS` de `sw.js`.
3. Sube `CACHE_VERSION` en `sw.js` (de 1 a 2, etc.).
4. `git add -A && git commit -m "..." && git push` y espera ~1 minuto a GitHub Pages.
5. En el iPhone, cierra la app del todo y ábrela dos veces: la primera descarga la versión nueva, la segunda ya la usa.


## Compartir hacia la app (Atajo «Guardar en Notas»)

Desde el 18-12-2026 el Atajo debe enviar `?destino=bandeja`: lo compartido cae en **Más → Pegar y guardar**, donde se copia a la sección que quieras (`destino=claude|compras|notas` sigue funcionando, guardando directo).

iOS no deja que una app web aparezca en la hoja de compartir, así que se hace con un Atajo.

> **Aviso importante, sin probar en tu iPhone:** un Atajo con «Abrir URL» suele abrir **Safari**, no la app
> instalada en la pantalla de inicio, y Safari guarda sus datos **aparte**. Si te pasa (lo guardado no aparece
> en la app), usa la **variante B**, que no depende de eso.

### Lo que entiende la app
- `?destino=claude|compras|notas&texto=...&url=...` guarda el elemento al abrir y limpia la URL.
- `?destino=...&pegar=imagen` muestra el botón **Pegar imagen** (iOS exige un toque para leer el portapapeles).
- Al pegar (botón de Claude o **Más → Pegar y guardar**), si el texto empieza por `appnotas:compras`
  (o `claude`, o `notas`) en la primera línea, va directo a esa sección.

### Variante A: abrir la URL
1. **Atajos → +** → nombre **Guardar en Notas**.
2. **(i)** → activa **Mostrar en la hoja de compartir**. En los tipos aceptados deja **URL**, **Texto** e **Imágenes**.
3. Añade **Elegir del menú** con tres opciones: `Claude`, `Compras`, `Notas`.
4. Dentro de cada opción, repite estas acciones cambiando `claude` por `compras` o `notas`:
   - **Si** la Entrada del atajo es una imagen:
     - **Copiar al portapapeles** → Entrada del atajo.
     - **Abrir URL** → `https://diegoonz.github.io/appNotasMovil/?destino=claude&pegar=imagen`
   - **Si no:**
     - **Codificar URL** → Entrada del atajo.
     - **Texto** → `https://diegoonz.github.io/appNotasMovil/?destino=claude&texto=` + *Texto codificado*.
     - **Abrir URL** → ese Texto.

### Variante B: copiar y pegar dentro de la app
1. Pasos 1 a 3 iguales.
2. En cada opción del menú:
   - Si es imagen: **Copiar al portapapeles** → Entrada del atajo.
   - Si no: **Texto** → primera línea `appnotas:claude`, segunda línea la *Entrada del atajo*; después
     **Copiar al portapapeles** → ese Texto.
3. Al final: **Mostrar notificación** → «Copiado. Abre Notas y pégalo».
4. En la app: **Más → Pegar y guardar** (con imagen te pregunta la sección).

## Importar (Más → Importar)

Siempre hay vista previa antes de guardar, y lo que ya existe idéntico se salta.

- **WhatsApp:** en el chat → nombre → *Exportar chat* → *Sin archivos*. Se elige el `.zip` o `.txt` y a qué
  sección van (Agenda en su fecha, Notas o Claude).
- **Perris:** una línea por deuda (`Pablo 15 cena`, `Debo Luis 8 pizza`); se puede corregir antes de guardar.
- **Notas:** cada bloque separado por una línea en blanco es una nota.
- **Recordatorios de Apple:** con este Atajo, sin probar todavía en un iPhone:
  1. **Atajos → +** → nombre **Exportar recordatorios**.
  2. **Buscar recordatorios** (puedes filtrar por *No está completado*).
  3. **Repetir con cada** (de los recordatorios), y dentro:
     - **Formatear fecha** → *Fecha de vencimiento* del elemento → formato personalizado `yyyy-MM-dd HH:mm`.
     - **Diccionario** con `titulo` = nombre del elemento, `fecha` = la fecha formateada, `notas` = notas,
       `completado` = *Está completado*. (Mejor que escribir el JSON a mano en un «Texto»: así las comillas
       de un título no lo rompen.)
  4. Después de *Fin de repetir*: **Combinar texto** (*Resultados de repetir*, con *Líneas nuevas*) →
     **Copiar al portapapeles**.
  5. En la app, pega y pulsa **Ver vista previa**. Sin fecha, se pone mañana a las 9:00.

## Obsidian (Más → Obsidian)

Sin plugin: son archivos. La app guarda lo rápido (Hoy, Compras, Perris, fotos) y la bóveda lo que se queda.
- **Llevar:** un ZIP con `Notas/<título>.md` por nota, con `tipo`, `creado`, `editado` y `uid`. Las notas cuyo título parece de contraseñas se quedan fuera salvo que lo marques.
- **Traer:** eliges `.md` o un ZIP, ves la lista y confirmas. Con el mismo `uid` se actualiza la misma nota; hay «Deshacer».
- Lo que va detrás de `%% fin del texto importado %%` («Relacionado») no se enseña en la app, pero se guarda y se devuelve igual.

## Contraseñas (retirada el 30-12-2026)

La sección solo aparece en Más si aún quedan contraseñas guardadas («Contraseñas antiguas»). No se ha borrado nada.


- Contraseña maestra → PBKDF2 (SHA-256, 310 000 iteraciones, sal aleatoria) → AES-GCM. En la base de datos
  solo hay bytes cifrados.
- **Si olvidas la maestra no hay forma de recuperarlas.**
- Se bloquea al salir de la app o de la sección y tras 2 minutos sin tocar nada.
- Importar desde texto: `servicio: usuario / contraseña`, una por línea.

## Copia de seguridad (Más → Copia de seguridad)

Exporta todo a un `.json` (contraseñas cifradas; **lo demás en claro**). Importar no borra nada: añade lo que
falta y, si un registro ya existe (mismo `uid`), se queda el más reciente con sus fotos. Las contraseñas solo se añaden si la copia usa tu misma maestra o, si aquí no hay ninguna, escribiendo
la maestra de la copia.

## Sincronización (iPhone ⇄ portátil)
Más → **Sincronización** → pega el mismo código de los avisos (`servidor#token`) en cada dispositivo.
En el portátil la app se instala desde Edge: menú ⋯ → Aplicaciones → Instalar este sitio como aplicación.
- Cada registro lleva `uid` (igual en todos los dispositivos) y `mod`; `db.js` apunta los cambios en
  `sync_pendientes` y `js/sync.js` los sube y baja (al abrir, al volver, 2 s tras un cambio y cada minuto).
  Si hay conflicto, gana el último cambio. Detalle en `docs/PLAN_SINCRONIZACION.md`.
- Servidor: `servidor/sync.js` dentro del contenedor de avisos (rutas `/sync/…`, mismo token). Fotos y
  archivos en `/datos/blobs/`; copia diaria de la BD en `/datos/copias/` (7 días). Variables opcionales
  en `.env`: `ORIGENES` (separados por comas) y `CUOTA_MB` (2048 por defecto).
- Probar en local: `TOKEN=… ORIGENES=http://localhost:8091,http://127.0.0.1:8091 node server.js` y
  abrir la app en esos dos orígenes (cada uno tiene su propia base de datos, como dos dispositivos).

## Avisos (notificaciones de la propia app) — retirado el 18-12-2026

La sección Recordatorios también se retiró el 18-12-2026 (los datos se conservan). Para recordatorios, usa la app Recordatorios del iPhone.

### Histórico

> La app ya no envía avisos propios ni pide código de activación para ellos. Los recordatorios los avisa
> **Recordatorios de Apple** (vía Atajo, ver más abajo). El código `servidor#token` sigue sirviendo para la
> **Sincronización**. El servidor todavía tiene las rutas `/programar`, sin uso desde la app.

Histórico:

Además del Atajo (que lo crea en Recordatorios de Apple), la app puede avisarte ella.

**Activarlos:** instala la app en la pantalla de inicio (iOS 16.4 o posterior) → **Más → Recordatorios →
Activar avisos** → pega el **código de activación** → permite las notificaciones.
El código es `avisos.<IP-con-guiones>.sslip.io#<TOKEN>`; el token se ve con
`ssh ionos "cat /opt/avisos/.env"`. No lo subas al repositorio.

### Cómo está montado
- `servidor/` (en el VPS, `/opt/avisos`): contenedor `avisos-avisos-1` con Node 24, `web-push` y SQLite
  (`node:sqlite`). Claves VAPID generadas en el primer arranque y guardadas en el volumen `avisos_datos`.
- Sin puertos publicados: llega el Caddy de n8n por la red `n8n_default`. En `/opt/n8n/Caddyfile` hay un
  bloque propio `avisos.….sslip.io` (copia previa: `Caddyfile.bak.antes_avisos.*`).
- `POST /suscribir`, `POST /programar {id, titulo, cuando}`, `DELETE /programar/:id` con cabecera `X-Token`;
  `GET /clave` y `GET /salud` abiertos. CORS solo para `https://diegoonz.github.io`.
- Cada minuto manda lo que toque; si no llega a nadie reintenta hasta 24 h.

### Reiniciar, ver y actualizar
```
ssh ionos "cd /opt/avisos && docker compose restart"          # reiniciar solo los avisos
ssh ionos "cd /opt/avisos && docker compose logs --tail 30"    # ver qué hace
scp servidor/server.js servidor/sync.js servidor/package.json servidor/Dockerfile servidor/compose.yml ionos:/opt/avisos/
ssh ionos "cd /opt/avisos && docker compose up -d --build"     # aplicar cambios
```
Arranca solo tras reiniciar el VPS (`restart: unless-stopped`). Si se cambia algo del Caddyfile:
`ssh ionos "docker exec n8n-caddy-1 caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile"`.

### Pendiente de Diego
- Activar los avisos en el iPhone y probar uno a 2 minutos.
- Añadir `/opt/avisos` a las copias del VPS si te interesa (solo guarda avisos pendientes y claves).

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


## Galería y copias (18-12-2026)
- Barra inferior: Agenda, Compras, Notas, Perris, Claude y **Galería** (todas las fotos y vídeos de la app).
- En la Galería: «Guardar en Fotos» (hoja de compartir de iOS), «Crear ZIP de todo» (dos toques; se puede guardar en Archivos o Drive) e «Importar ZIP».
- La copia de seguridad (.json) **no incluye** fotos ni vídeos. Antes de preparar una copia, la app avisa si hay archivos sin guardar fuera.
- El ZIP es sin compresión (los vídeos ya están comprimidos). Lleva `galeria.json` que enlaza cada archivo con su registro.


## Formato de las notas y guardado automático (19-12-2026)
- **Notas** (y la hoja **Sin fecha** de la Agenda): botón **Aa** con Título, Encabezado, Subencabezado y Cuerpo,
  negrita (N), cursiva (K), subrayado (S) y tachado (T), y listas con viñetas, guiones o numeradas. El botón de al lado
  hace una **lista de tareas**: tocar el círculo la marca. La primera línea de cuerpo se ve como título.
- Intro en una tarea o viñeta vacía sale de la lista; borrar al principio de una tarea o de un título le quita el estilo.
- El Intro lo hace la app (`formato.js`): la línea nueva sale limpia, sin la negrita «pegada» de la versión anterior.
  Para limpiar una nota que se quedó toda en negrita: **··· → Quitar negrita y demás formato**.
- No se han puesto (de Notas del iPhone): sangría y listas anidadas, letra monoespaciada, cita, colores, tablas,
  enlaces, mover las tareas hechas al final ni dibujos.
- Guardado automático (medio segundo después de dejar de escribir, al salir de la app y al cerrar): Notas, Sin fecha,
  Claude, editar un apunte de la Agenda, editar un artículo de Compras y editar un movimiento de Perris.
  Lo que se **añade** en la caja de Agenda y Compras, y las deudas y pagos **nuevos** de Perris, siguen con su botón
  (si no, se guardaría letra a letra o una cantidad a medias); lo escrito a medias queda como borrador.
- Compras → **Editar día**: tres desplegables (día, mes, año) que empiezan en «—». Solo se guarda cuando eliges día y mes.
