// Base de datos local (IndexedDB). Los datos viven SOLO en este iPhone.
// Un almacén por sección. Cada registro tiene un `id` numérico automático.
//
//   agenda         { id, fecha:'YYYY-MM-DD', texto, hora:'HH:MM'|null, hecho:bool, orden:number }
//   notas          { id, texto, fijada:bool, creada:timestamp, editada:timestamp }
//                  (el título es la primera línea no vacía del texto; no se guarda aparte)
//   claude         { id, texto, creado:timestamp, fijado:bool }   índice: creado (desde la v2)
//                  (sección retirada en la v3: el almacén se conserva y sus mensajes pasan a una nota, ver migracion.js)
//   compras        { id, texto, hecho:bool, creado:timestamp, hechoEn:timestamp|null }   (desde la v3)
//   ia             { id, tipo:'enlace'|'idea'|'imagen', texto, url?, imagen?:Blob, etiquetas:[], creado, fijado }
//                  (sección Claude; las notas y las compras pueden llevar además `imagen`:Blob)
//   recordatorios  { id, texto, ... } ver recordatorios/datos.js
//   perris         { id, persona, concepto, centimos:entero>0, tipo:'me-deben'|'debo'|'pago',
//                    sentido:'me-pagan'|'pago-yo' (solo en pago), fecha:timestamp }
//                  (sin índices: las personas se agrupan al vuelo; no hizo falta subir VERSION)

const NOMBRE = 'appNotasMovil';
const VERSION = 5;
// Historial de versiones (nunca se borra nada al subir de versión: cada bloque solo crea lo nuevo)
//   v1: agenda (índice fecha), notas, recordatorios, perris
//   v2: claude (índice creado)
//   v3: compras
//   v4: ia (sección Claude nueva)
//   v5: claves y claves_meta (contraseñas cifradas, ver claves/datos.js)
let conexion;

export function abrir() {
  if (conexion) return conexion;
  conexion = new Promise((resolver, rechazar) => {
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
    };
    peticion.onsuccess = () => {
      peticion.result.onversionchange = () => peticion.result.close();   // deja que otra pestaña actualice la BD
      resolver(peticion.result);
    };
    peticion.onerror = () => rechazar(peticion.error);
  });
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
/** Crea (sin id) o actualiza (con id). Devuelve el id. */
export const guardar = (almacen, objeto) => operar(almacen, 'readwrite', (s) => s.put(objeto));
export const borrar = (almacen, id) => operar(almacen, 'readwrite', (s) => s.delete(id));

/** Pide a iOS que no borre los datos si falta espacio. */
export function pedirPersistencia() {
  navigator.storage?.persist?.().catch(() => {});
}
