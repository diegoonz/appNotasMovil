# Plan · Sincronización automática (iPhone ⇄ portátil)

Objetivo: lo que se apunta en un dispositivo aparece solo en el otro. La app sigue funcionando sin
conexión: cada dispositivo guarda su copia en IndexedDB y la sincronización solo intercambia cambios.

## Cómo funciona (resumen)
1. Cada registro lleva un `uid` (aleatorio, igual en todos los dispositivos) y `mod` (cuándo cambió).
   El `id` numérico sigue siendo local: no se toca nada de las pantallas.
2. `db.js` apunta cada `guardar`/`borrar` en una cola (`sync_pendientes`). Los borrados quedan como
   «lápida» (`uid` + `mod` + `borrado`) para que el otro dispositivo también lo borre.
3. El cliente sube la cola y baja los cambios de los demás desde el último número que vio (`seq`).
4. Conflicto (el mismo registro cambiado en los dos sin conexión): **gana el último cambio** (`mod`).
   Un borrado también es un cambio: si se edita después de borrarlo en el otro, vuelve.
5. **Sin cifrado propio** (decisión de Diego, 16-12-2026): viaja por HTTPS y se protege con el token,
   pero en el VPS las notas, la agenda y los perris quedan legibles. Las contraseñas siguen cifradas
   con la maestra (el servidor nunca la tiene).
6. Fotos y archivos (hasta 15 MB) se suben aparte, con su huella SHA-256 como nombre; el
   registro solo lleva la referencia. Se bajan cuando hacen falta y se quedan en IndexedDB.

## Qué se sincroniza
`agenda`, `notas`, `recordatorios`, `perris`, `compras`, `ia`, `claves`, `claves_meta`.
No: `claude` (sección retirada), ni lo de `localStorage` (borradores, configuración de avisos).
`claves_meta` no se pisa si el dispositivo ya tiene contraseñas con otra maestra (misma regla que la copia).

## Servidor (mismo contenedor que los avisos, `/opt/avisos`; decisión de Diego)
- Rutas nuevas con el mismo `X-Token`:
  - `POST /sync/subir` `{ cambios: [{ uid, almacen, mod, borrado, datos }] }` → guarda si `mod` es más nuevo; devuelve `seq`.
  - `GET /sync/cambios?desde=N` → cambios con `seq > N`, por páginas.
  - `PUT /sync/blob/<sha256>` y `GET /sync/blob/<sha256>` → archivos (máx. 16 MB).
- SQLite: tabla `cambios(uid PK, almacen, mod, borrado, datos TEXT, seq)`; archivos en `/datos/blobs/`.
- Límites: 256 KB por registro, 16 MB por archivo, cuota total configurable (`CUOTA_MB`).
- Copia diaria de la BD en `/datos/copias/` (se guardan 7).
- `ORIGENES` admite varios orígenes (GitHub Pages y `http://localhost:8080` para probar).

## Cliente
- **BD v6** (`oldVersion < 6`): índice `uid` en cada almacén, `uid` y `mod` a todos los registros que
  ya existen y almacén `sync_pendientes`. Hay respaldo automático antes de migrar.
- `js/sync.js`: subir cola, bajar cambios, archivos; una sola sincronización a la vez.
- Cuándo: al abrir, al volver a la app, al recuperar conexión, 2 s después de cada cambio y cada
  60 s con la app abierta.
- Al bajar cambios se avisa a la pantalla abierta para que se repinte, sin sacarte de un editor.
- **Más → Sincronización**: pegar el código (`servidor#token`, el mismo de los avisos); estado («Sincronizado
  hace 1 min», pendientes, errores) y botón «Sincronizar ahora».
- Avisos: el id del aviso pasa de `${creado}-${id}` a `uid`, para que dos dispositivos no programen el
  mismo aviso dos veces.

## Fases
1. **BD v6 y cola local** (sin nada visible). Probar en el navegador que crear, editar, borrar y deshacer dejan bien la cola.
2. **Servidor**: rutas, archivos, límites y copias; pruebas en local con Node (portable de `n8n_local`).
   Desplegar en el VPS solo con el visto bueno de Diego.
3. **Cliente**: `sync.js`, pantalla de Sincronización, repintado.
4. **Prueba de verdad**: dos perfiles del navegador en local (agente `probador-dia`), conflictos y sin conexión.
   Después: en el iPhone, **exportar una copia** → activar la sincronización → instalar en Edge en el portátil → activarla.
5. **Cierre**: `CACHE_VERSION`, README, `ESTADO_Y_PASOS.md`.

## Riesgos y cómo se cubren
- Perder datos en la primera sincronización → copia exportada antes, respaldo de migración y lápidas solo de borrados reales.
- Alguien con acceso al VPS lee los datos → el token no está en el repo y el VPS debe tener bien protegido su acceso; se puede añadir cifrado más adelante.
- Reloj del portátil mal → `mod` nunca baja del último visto (+1).
- VPS caído → la app sigue igual; la cola espera y se sube al volver.
