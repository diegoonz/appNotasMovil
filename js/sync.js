// Sincronización automática entre dispositivos por el servidor del VPS (servidor/sync.js).
// db.js deja en `sync_pendientes` lo que cambia aquí; esto lo sube, baja lo que han cambiado los demás
// desde el último `seq` visto y lo aplica. Si el mismo registro cambió en los dos, gana el `mod` más alto.
// Se usa el mismo código que los avisos (servidor#token), escrito una vez por dispositivo: no está en el repo.
import { abrir, SINCRONIZADOS, verMod } from './db.js';
import { leerCodigo } from './avisos.js';
import { urlSegura } from './claude/datos.js';

const CLAVE = 'sync';
const PENDIENTES = 'sync_pendientes';
const LOTE = 100;
const CADA = 60 * 1000;                  // con la app abierta, una vuelta por minuto
const TRAS_CAMBIO = 2000;                // tras un cambio de aquí, se sube a los 2 s

const leer = () => { try { return JSON.parse(localStorage.getItem(CLAVE)); } catch { return null; } };
const escribir = (c) => localStorage.setItem(CLAVE, JSON.stringify(c));
const avisarEstado = () => window.dispatchEvent(new Event('sync-estado'));

export const activa = () => Boolean(leer());

// ---------- Peticiones ----------
async function pedir(cfg, metodo, ruta, { json, cuerpo, tiempo = 20000 } = {}) {
  const r = await fetch(cfg.url + ruta, {
    method: metodo,
    headers: { 'X-Token': cfg.token, ...(json ? { 'Content-Type': 'application/json' } : {}) },
    body: json ? JSON.stringify(json) : cuerpo,
    signal: AbortSignal.timeout(tiempo),
    cache: 'no-store',
  });
  if (!r.ok && !(metodo === 'HEAD' && r.status === 404)) {
    throw Object.assign(new Error(r.status === 401 ? 'Código incorrecto' : `El servidor responde ${r.status}`), { estado: r.status });
  }
  return r;
}

// ---------- IndexedDB ----------
function tx(almacenes, modo, accion) {
  return abrir().then((db) => new Promise((ok, mal) => {
    const t = db.transaction(almacenes, modo);
    let resultado;
    accion(t, (r) => { resultado = r; });
    t.oncomplete = () => ok(resultado);
    t.onerror = () => mal(t.error);
    t.onabort = () => mal(t.error);
  }));
}
const pendientes = () => tx([PENDIENTES], 'readonly', (t, fin) => { t.objectStore(PENDIENTES).getAll().onsuccess = (e) => fin(e.target.result); });
const porUid = (almacen, uid) => tx([almacen], 'readonly', (t, fin) => {
  t.objectStore(almacen).index('uid').get(uid).onsuccess = (e) => fin(e.target.result);
});
/** Quita de la cola solo si no ha vuelto a cambiar mientras se subía. */
const quitarPendientes = (lista) => tx([PENDIENTES], 'readwrite', (t) => {
  const cola = t.objectStore(PENDIENTES);
  for (const p of lista) {
    cola.get(p.clave).onsuccess = (e) => { if (e.target.result?.mod === p.mod) cola.delete(p.clave); };
  }
});
export const cuantosPendientes = () => tx([PENDIENTES], 'readonly', (t, fin) => { t.objectStore(PENDIENTES).count().onsuccess = (e) => fin(e.target.result); });

// ---------- Codificar (para subir) y descodificar (al bajar) ----------
function aBase64(bytes) {
  let binario = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binario += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binario);
}
const deBase64 = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

const huellas = new WeakMap();           // Blob → sha256, para no volver a calcularla
async function subirBlob(cfg, blob) {
  let sha = huellas.get(blob);
  if (!sha) { sha = hex(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())); huellas.set(blob, sha); }
  const ya = await pedir(cfg, 'HEAD', `/sync/blob/${sha}`);
  if (ya.status === 404) await pedir(cfg, 'PUT', `/sync/blob/${sha}`, { cuerpo: blob, tiempo: 120000 });
  return sha;
}

const esListaDeBlobs = (v) => Array.isArray(v) && v.length > 0 && v.every((x) => x instanceof Blob);

async function codificar(cfg, registro) {
  const salida = {};
  for (const [k, v] of Object.entries(registro)) {
    if (k === 'id' && typeof v === 'number') continue;                  // el id numérico solo vale aquí
    if (v instanceof Blob) salida[k] = { $blob: v.type, sha: await subirBlob(cfg, v), tam: v.size };
    else if (esListaDeBlobs(v)) {                                       // `fotos`: varias fotos de un mismo registro
      salida[k] = { $blobs: [] };
      for (const b of v) salida[k].$blobs.push({ $blob: b.type, sha: await subirBlob(cfg, b), tam: b.size });
    }
    else if (v instanceof Uint8Array) salida[k] = { $bytes: aBase64(v) };
    else salida[k] = v;
  }
  return salida;
}

const RE_SHA = /^[a-f0-9]{64}$/;
async function bajarBlob(cfg, ref, esArchivo) {
  if (!RE_SHA.test(ref.sha ?? '')) throw new Error('referencia de archivo no válida');
  const datos = await (await pedir(cfg, 'GET', `/sync/blob/${ref.sha}`, { tiempo: 120000 })).arrayBuffer();
  if (hex(await crypto.subtle.digest('SHA-256', datos)) !== ref.sha) throw new Error('archivo dañado');
  // Igual que al importar una copia: `imagen` solo admite imágenes y `archivo` un tipo simple
  const tipo = String(ref.$blob ?? '');
  const seguro = esArchivo ? (/^[\w.+-]+\/[\w.+-]+$/.test(tipo) ? tipo : 'application/octet-stream') : (tipo.startsWith('image/') ? tipo : 'image/jpeg');
  return new Blob([datos], { type: seguro });
}

async function descodificar(cfg, datos) {
  const salida = {};
  for (const [k, v] of Object.entries(datos)) {
    if (v && typeof v === 'object' && typeof v.$bytes === 'string') salida[k] = deBase64(v.$bytes);
    else if (v && typeof v === 'object' && Array.isArray(v.$blobs)) salida[k] = await Promise.all(v.$blobs.map((r) => bajarBlob(cfg, r, false)));
    else if (v && typeof v === 'object' && typeof v.$blob === 'string') salida[k] = await bajarBlob(cfg, v, k === 'archivo');
    else salida[k] = v;
  }
  if (salida.url !== undefined) {
    const url = urlSegura(String(salida.url));
    if (url) salida.url = url; else delete salida.url;
  }
  return salida;
}

// ---------- Subir ----------
async function subir(cfg) {
  const cola = await pendientes();
  for (let i = 0; i < cola.length; i += LOTE) {
    const lote = cola.slice(i, i + LOTE);
    const cambios = [];
    const hechos = [];
    for (const p of lote) {
      if (!SINCRONIZADOS.includes(p.almacen)) { hechos.push(p); continue; }
      if (p.borrado) {
        cambios.push({ uid: p.uid, almacen: p.almacen, mod: p.mod, borrado: true, datos: null });
      } else {
        const r = await porUid(p.almacen, p.uid);
        if (r) cambios.push({ uid: p.uid, almacen: p.almacen, mod: r.mod, borrado: false, datos: await codificar(cfg, r) });
      }
      hechos.push(p);
    }
    if (cambios.length) await pedir(cfg, 'POST', '/sync/subir', { json: { cambios } });
    await quitarPendientes(hechos);
  }
  return cola.length;
}

// ---------- Bajar ----------
const igualesBytes = (a, b) => a instanceof Uint8Array && b instanceof Uint8Array && a.length === b.length && a.every((x, i) => x === b[i]);

/** Aplica un cambio de fuera. Devuelve true si ha cambiado algo aquí. */
async function aplicar(cfg, c) {
  if (!SINCRONIZADOS.includes(c.almacen) || typeof c.uid !== 'string' || !Number.isSafeInteger(c.mod)) return false;
  verMod(c.mod);
  const claveCola = `${c.almacen}:${c.uid}`;
  // Primero se mira sin escribir, para no bajar fotos de algo que se va a descartar
  const local = await porUid(c.almacen, c.uid);
  const enCola = await tx([PENDIENTES], 'readonly', (t, fin) => { t.objectStore(PENDIENTES).get(claveCola).onsuccess = (e) => fin(e.target.result); });
  const ganaLocal = (l, p) => (p && p.mod >= c.mod) || (l && l.mod >= c.mod);
  if (ganaLocal(local, enCola)) return false;
  if (c.borrado && !local) { if (enCola) await quitarPendientes([enCola]); return false; }

  const datos = c.borrado ? null : await descodificar(cfg, c.datos ?? {});
  const almacenes = c.almacen === 'claves_meta' ? [c.almacen, PENDIENTES, 'claves'] : [c.almacen, PENDIENTES];
  return tx(almacenes, 'readwrite', (t, fin) => {
    const s = t.objectStore(c.almacen);
    const cola = t.objectStore(PENDIENTES);
    s.index('uid').get(c.uid).onsuccess = (e) => {
      const ahora = e.target.result;
      cola.get(claveCola).onsuccess = (e2) => {
        const p = e2.target.result;
        if (ganaLocal(ahora, p)) return fin(false);            // ha cambiado aquí mientras se bajaba
        const seguir = () => {
          if (c.borrado) { if (ahora) s.delete(ahora.id); }
          else {
            const nuevo = { ...datos, uid: c.uid, mod: c.mod };
            if (c.almacen === 'claves_meta') nuevo.id = 'maestra';
            else if (ahora) nuevo.id = ahora.id; else delete nuevo.id;
            s.put(nuevo);
          }
          if (p) cola.delete(claveCola);
          fin(true);
        };
        // La maestra de fuera no pisa la de aquí si aquí ya hay contraseñas guardadas con otra
        if (c.almacen === 'claves_meta' && ahora && !igualesBytes(ahora.sal, datos?.sal)) {
          t.objectStore('claves').count().onsuccess = (e3) => {
            if (e3.target.result > 0) { conflictoMaestra = true; return fin(false); }
            seguir();
          };
        } else seguir();
      };
    };
  });
}

let conflictoMaestra = false;

async function bajar(cfg) {
  const tocados = new Set();
  for (;;) {
    const r = await (await pedir(cfg, 'GET', `/sync/cambios?desde=${cfg.cursor ?? 0}&limite=200`)).json();
    for (const c of r.cambios ?? []) if (await aplicar(cfg, c)) tocados.add(c.almacen);
    cfg.cursor = r.hasta ?? cfg.cursor;
    if (leer()) escribir({ ...leer(), cursor: cfg.cursor });
    if (!r.mas) break;
  }
  if (tocados.size) window.dispatchEvent(new CustomEvent('datos-remotos', { detail: { almacenes: [...tocados] } }));
  return tocados.size;
}

// ---------- Una vuelta ----------
let enMarcha = null;
let otraVez = false;

async function vuelta() {
  const cfg = leer();
  if (!cfg) return;
  try {
    conflictoMaestra = false;
    await bajar(cfg);                    // primero bajar: así lo de aquí se compara con lo último de fuera
    await subir(cfg);
    const ahora = leer();
    if (ahora) escribir({ ...ahora, ultima: Date.now(), error: null, maestra: conflictoMaestra });
  } catch (e) {
    console.warn('Sin sincronizar:', e.message);
    const ahora = leer();
    const texto = !navigator.onLine || e.name === 'TimeoutError' || e.name === 'TypeError' ? 'Sin conexión con el servidor' : e.message;
    if (ahora) escribir({ ...ahora, error: texto });
  }
  avisarEstado();
}

/** Sincroniza ya (si ya está en marcha, hace otra vuelta al terminar). */
export function sincronizarYa() {
  if (!activa()) return Promise.resolve();
  if (enMarcha) { otraVez = true; return enMarcha; }
  enMarcha = (async () => {
    do { otraVez = false; await vuelta(); } while (otraVez);
  })().finally(() => { enMarcha = null; });
  return enMarcha;
}

let temporizador;
function programar(ms) {
  if (!activa()) return;
  clearTimeout(temporizador);
  temporizador = setTimeout(sincronizarYa, ms);
}

// ---------- Activar / desactivar ----------
export async function activar(codigo) {
  const cfg = leerCodigo(codigo);
  if (!cfg) throw new Error('Ese código no es válido');
  await pedir(cfg, 'GET', '/sync/cambios?desde=0&limite=1');           // comprueba servidor y token
  escribir({ url: cfg.url, token: cfg.token, cursor: 0, ultima: null, error: null });
  avisarEstado();
  await sincronizarYa();
}

/** Deja de sincronizar en este dispositivo. Los datos de aquí no se tocan. */
export function desactivar() {
  localStorage.removeItem(CLAVE);
  clearTimeout(temporizador);
  avisarEstado();
}

/** { activa, ultima, error, maestra } para la pantalla de Sincronización. */
export function estado() {
  const cfg = leer();
  return cfg ? { activa: true, url: cfg.url, ultima: cfg.ultima, error: cfg.error, maestra: Boolean(cfg.maestra) } : { activa: false };
}

/** Código de los avisos, si están activos en este dispositivo (para no tener que escribirlo dos veces). */
export function codigoDeAvisos() {
  try {
    const a = JSON.parse(localStorage.getItem('avisos'));
    return a?.url && a?.token ? `${a.url}#${a.token}` : null;
  } catch { return null; }
}

/** Se llama una vez al arrancar la app. */
export function iniciarSync() {
  window.addEventListener('datos-locales', () => programar(TRAS_CAMBIO));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) programar(300); });
  window.addEventListener('online', () => programar(300));
  setInterval(() => { if (!document.hidden) sincronizarYa(); }, CADA);
  programar(500);
}
