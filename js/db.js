// Base de datos local (IndexedDB). Cada dispositivo tiene la suya; sync.js las iguala por el VPS.
// Un almacén por sección. Cada registro tiene un `id` numérico automático (solo vale en este dispositivo)
// y, en los almacenes que se sincronizan, `uid` (el mismo en todos) y `mod` (cuándo cambió por última vez).
//
//   agenda         { id, fecha:'YYYY-MM-DD', texto, hora:'HH:MM'|null, hecho:bool, orden:number }
//   notas          { id, texto, fijada:bool, creada:timestamp, editada:timestamp }
//                  (el título es la primera línea no vacía del texto; no se guarda aparte)
//   claude         { id, texto, creado:timestamp, fijado:bool }   índice: creado (desde la v2)
//                  (sección retirada en la v3: el almacén se conserva y sus mensajes pasan a una nota, ver migracion.js)
//   compras        { id, texto, hecho:bool, creado:timestamp, hechoEn:timestamp|null }   (desde la v3)
//   ia             { id, tipo:'enlace'|'idea'|'imagen', texto, url?, imagen?:Blob, etiquetas:[], creado, fijado }
//                  (sección Claude; las notas y las compras pueden llevar además `imagen`:Blob)
//   recordatorios  { id, texto, ... } (sección retirada el 18-12-2026: los datos se conservan; ver recordatorios/datos.js)
//   bandeja        { id, texto, url?, imagen?:Blob, archivo?:Blob, archivoNombre?, creado, copiadoEn:timestamp|null }
//                  (Más → Pegar y guardar: lo que llega compartido desde otras apps, hasta que lo copies)
//   perris         { id, persona, concepto, centimos:entero>0, tipo:'me-deben'|'debo'|'pago',
//                    sentido:'me-pagan'|'pago-yo' (solo en pago), fecha:timestamp }
//                  (sin índices: las personas se agrupan al vuelo; no hizo falta subir VERSION)

const NOMBRE = 'appNotasMovil';
const VERSION = 7;
// Historial de versiones (nunca se borra nada al subir de versión: cada bloque solo crea lo nuevo)
//   v1: agenda (índice fecha), notas, recordatorios, perris
//   v2: claude (índice creado)
//   v3: compras
//   v4: ia (sección Claude nueva)
//   v5: claves y claves_meta (contraseñas cifradas, ver claves/datos.js)
//   v6: sincronización: índice `uid` en cada almacén sincronizado, `uid`/`mod` a lo que ya había y
//       `sync_pendientes` { clave:'almacen:uid', almacen, uid, mod, borrado } (lo que falta por subir)
//   v7: almacén `bandeja` (Pegar y guardar), sincronizado desde el principio

/** Almacenes que se sincronizan entre dispositivos (`claude` es la sección antigua: se queda local). */
export const SINCRONIZADOS = ['agenda', 'notas', 'recordatorios', 'perris', 'compras', 'ia', 'bandeja', 'claves', 'claves_meta'];
const PENDIENTES = 'sync_pendientes';
const sincroniza = (almacen) => SINCRONIZADOS.includes(almacen);
const claveDe = (almacen, uid) => `${almacen}:${uid}`;
// claves_meta tiene un único registro con id fijo ('maestra'): su uid es ese mismo id
const nuevoUid = (almacen, objeto) => (almacen === 'claves_meta' ? String(objeto.id) : crypto.randomUUID());

// `mod` nunca va hacia atrás, aunque el reloj del dispositivo cambie: así «gana el último cambio» funciona
let ultimoMod = 0;
export function nuevoMod() {
  ultimoMod = Math.max(Date.now(), ultimoMod + 1);
  return ultimoMod;
}
/** sync.js avisa de los `mod` que llegan de fuera, para que los cambios de aquí sean siempre posteriores. */
export const verMod = (mod) => { if (Number.isFinite(mod) && mod > ultimoMod) ultimoMod = mod; };
let conexion;

// Antes de subir la versión de la BD se copia todo a otra BD («appNotasMovil_respaldo»), por si una
// migración sale mal. Solo guarda la última copia. Las migraciones solo añaden almacenes, pero así
// hay red de seguridad. Si algo falla aquí, no se bloquea la apertura de la app.
const NOMBRE_RESPALDO = 'appNotasMovil_respaldo';

function pedir(peticion) {
  return new Promise((ok, mal) => { peticion.onsuccess = () => ok(peticion.result); peticion.onerror = () => mal(peticion.error); });
}

async function respaldarAntesDeMigrar() {
  try {
    if (!indexedDB.databases) return;
    const actual = (await indexedDB.databases()).find((d) => d.name === NOMBRE);
    if (!actual || !actual.version || actual.version >= VERSION) return;
    const origen = await pedir(indexedDB.open(NOMBRE));            // sin versión: no migra
    try {
      const nombres = [...origen.objectStoreNames];
      const datos = {};
      const claves = {};
      for (const n of nombres) {
        const almacen = origen.transaction(n).objectStore(n);
        claves[n] = almacen.keyPath;
        datos[n] = await pedir(almacen.getAll());
      }
      await pedir(indexedDB.deleteDatabase(NOMBRE_RESPALDO));
      const copia = await new Promise((ok, mal) => {
        const p = indexedDB.open(NOMBRE_RESPALDO, 1);
        p.onupgradeneeded = () => { for (const n of nombres) p.result.createObjectStore(n, { keyPath: claves[n] }); };
        p.onsuccess = () => ok(p.result); p.onerror = () => mal(p.error);
      });
      try {
        const t = copia.transaction(nombres, 'readwrite');
        for (const n of nombres) for (const r of datos[n]) t.objectStore(n).put(r);
        await new Promise((ok, mal) => { t.oncomplete = ok; t.onerror = () => mal(t.error); t.onabort = () => mal(t.error); });
        localStorage.setItem('respaldo_migracion', `v${actual.version} · ${new Date().toISOString()}`);
      } finally { copia.close(); }
    } finally { origen.close(); }
  } catch (err) { console.warn('No se pudo hacer el respaldo previo a la migración:', err); }
}

export function abrir() {
  if (conexion) return conexion;
  conexion = respaldarAntesDeMigrar().then(() => new Promise((resolver, rechazar) => {
    const peticion = indexedDB.open(NOMBRE, VERSION);
    peticion.onupgradeneeded = (evento) => {
      const db = peticion.result;
      const antes = evento.oldVersion;       // 0 = instalación nueva; 1 = ya tenía la v1 con datos
      if (antes < 1) {
        const agenda = db.createObjectStore('agenda', { keyPath: 'id', autoIncrement: true });
        agenda.createIndex('fecha', 'fecha');
        for (const nombre of ['notas', 'recordatorios', 'perris']) {
          db.createObjectStore(nombre, { keyPath: 'id', autoIncrement: true });
        }
      }
      if (antes < 2) {
        const claude = db.createObjectStore('claude', { keyPath: 'id', autoIncrement: true });
        claude.createIndex('creado', 'creado');
      }
      if (antes < 3) {
        db.createObjectStore('compras', { keyPath: 'id', autoIncrement: true });
      }
      if (antes < 4) {
        db.createObjectStore('ia', { keyPath: 'id', autoIncrement: true });
      }
      if (antes < 5) {
        db.createObjectStore('claves', { keyPath: 'id', autoIncrement: true });
        db.createObjectStore('claves_meta', { keyPath: 'id' });
      }
      if (antes < 6) {
        // Todo lo que ya había recibe su uid y queda pendiente de subir: así la primera sincronización lo sube entero
        const t = peticion.transaction;
        const pendientes = db.createObjectStore(PENDIENTES, { keyPath: 'clave' });
        const ahora = nuevoMod();
        // (bandeja no existe en la v6: se crea más abajo, en la v7)
        for (const nombre of SINCRONIZADOS.filter((n) => n !== 'bandeja')) {
          const almacen = t.objectStore(nombre);
          almacen.createIndex('uid', 'uid');
          almacen.openCursor().onsuccess = (e) => {
            const cursor = e.target.result;
            if (!cursor) return;
            const r = cursor.value;
            if (!r.uid) r.uid = nuevoUid(nombre, r);
            if (!r.mod) r.mod = ahora;
            cursor.update(r);
            pendientes.put({ clave: claveDe(nombre, r.uid), almacen: nombre, uid: r.uid, mod: r.mod, borrado: false });
            cursor.continue();
          };
        }
      }
      if (antes < 7) {
        // Lo nuevo nace con uid: no hay registros que subir todavía
        const bandeja = db.createObjectStore('bandeja', { keyPath: 'id', autoIncrement: true });
        bandeja.createIndex('uid', 'uid');
      }
    };
    peticion.onsuccess = () => {
      peticion.result.onversionchange = () => { peticion.result.close(); conexion = undefined; };   // deja que otra pestaña actualice la BD; la próxima operación la reabre
      resolver(peticion.result);
    };
    peticion.onerror = () => { conexion = undefined; rechazar(peticion.error); };
  }));
  return conexion;
}

// Ejecuta una operación dentro de una transacción y devuelve su resultado
function operar(almacen, modo, accion) {
  return abrir().then((db) => new Promise((resolver, rechazar) => {
    const t = db.transaction(almacen, modo);
    const peticion = accion(t.objectStore(almacen));
    t.oncomplete = () => resolver(peticion?.result);
    t.onerror = () => rechazar(t.error);
    t.onabort = () => rechazar(t.error);
  }));
}

export const listar = (almacen) => operar(almacen, 'readonly', (s) => s.getAll());
export const listarPor = (almacen, indice, valor) => operar(almacen, 'readonly', (s) => s.index(indice).getAll(valor));
export const listarRango = (almacen, indice, desde, hasta) =>
  operar(almacen, 'readonly', (s) => s.index(indice).getAll(IDBKeyRange.bound(desde, hasta)));
const avisarCambio = () => window.dispatchEvent(new Event('datos-locales'));

// Transacción sobre el almacén y la cola de pendientes; `accion` recibe los dos y devuelve el resultado
function operarConCola(almacen, accion) {
  return abrir().then((db) => new Promise((resolver, rechazar) => {
    const t = db.transaction([almacen, PENDIENTES], 'readwrite');
    let resultado;
    accion(t.objectStore(almacen), t.objectStore(PENDIENTES), (r) => { resultado = r; });
    t.oncomplete = () => { avisarCambio(); resolver(resultado); };
    t.onerror = () => rechazar(t.error);
    t.onabort = () => rechazar(t.error);
  }));
}

/**
 * Crea (sin id) o actualiza (con id). Devuelve el id. En los almacenes sincronizados pone `uid` y `mod`
 * (también en el objeto que se pasa) y lo deja pendiente de subir. Si llega un objeto con id pero sin uid
 * (por ejemplo, una contraseña recién cifrada), conserva el uid que ya tenía ese registro.
 */
export function guardar(almacen, objeto) {
  if (!sincroniza(almacen)) return operar(almacen, 'readwrite', (s) => s.put(objeto));
  return operarConCola(almacen, (s, cola, fin) => {
    const escribir = () => {
      if (!objeto.uid) objeto.uid = nuevoUid(almacen, objeto);
      objeto.mod = nuevoMod();
      s.put(objeto).onsuccess = (e) => fin(e.target.result);
      cola.put({ clave: claveDe(almacen, objeto.uid), almacen, uid: objeto.uid, mod: objeto.mod, borrado: false });
    };
    if (objeto.uid || objeto.id === undefined || objeto.id === null) return escribir();
    s.get(objeto.id).onsuccess = (e) => {
      if (e.target.result?.uid) objeto.uid = e.target.result.uid;
      escribir();
    };
  });
}

/** Borra y, si se sincroniza, deja una «lápida» pendiente para que el otro dispositivo también lo borre. */
export function borrar(almacen, id) {
  if (!sincroniza(almacen)) return operar(almacen, 'readwrite', (s) => s.delete(id));
  return operarConCola(almacen, (s, cola) => {
    s.get(id).onsuccess = (e) => {
      const r = e.target.result;
      if (!r) return;
      if (r.uid) cola.put({ clave: claveDe(almacen, r.uid), almacen, uid: r.uid, mod: nuevoMod(), borrado: true });
      s.delete(id);
    };
  });
}

/** Pide a iOS que no borre los datos si falta espacio. */
export function pedirPersistencia() {
  navigator.storage?.persist?.().catch(() => {});
}
