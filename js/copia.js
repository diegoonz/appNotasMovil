// Copia de seguridad: toda la base de datos a un .json y vuelta. Los bytes cifrados van en base64 y las
// contraseñas salen y entran CIFRADAS. Las fotos y vídeos NO van aquí (pesan demasiado): van en el ZIP
// de la Galería. Importar nunca borra: añade lo que falta.
import { listar, guardar } from './db.js';
import { urlSegura } from './claude/datos.js';
import { comprobar, metaValida, registroValido } from './claves/datos.js';

const ALMACENES = ['agenda', 'notas', 'recordatorios', 'perris', 'compras', 'ia', 'bandeja', 'claude', 'claves'];

function aBase64(bytes) {
  let binario = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binario += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binario);
}
const deBase64 = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));

/** `sinMedios`: al exportar, las fotos y archivos (Blob) se dejan fuera; el resto se codifica igual. */
async function codificar(registro, sinMedios = false) {
  const salida = {};
  for (const [k, v] of Object.entries(registro)) {
    if (v instanceof Blob && sinMedios) continue;
    if (Array.isArray(v) && v.length && v.every((x) => x instanceof Blob)) {      // `fotos`: varias fotos de un registro
      if (!sinMedios) salida[k] = { $blobs: await Promise.all(v.map(async (b) => ({ $blob: b.type, b64: aBase64(new Uint8Array(await b.arrayBuffer())) }))) };
      continue;
    }
    if (v instanceof Blob) salida[k] = { $blob: v.type, b64: aBase64(new Uint8Array(await v.arrayBuffer())) };
    else if (v instanceof Uint8Array) salida[k] = { $bytes: aBase64(v) };
    else salida[k] = v;
  }
  return salida;
}

function descodificar(registro) {
  const salida = {};
  for (const [k, v] of Object.entries(registro)) {
    if (v && typeof v === 'object' && typeof v.$bytes === 'string') salida[k] = deBase64(v.$bytes);
    else if (v && typeof v === 'object' && Array.isArray(v.$blobs)) {
      salida[k] = v.$blobs.filter((x) => typeof x?.b64 === 'string').map((x) => new Blob([deBase64(x.b64)], { type: String(x.$blob).startsWith('image/') ? x.$blob : 'image/jpeg' }));
    } else if (v && typeof v === 'object' && typeof v.$blob === 'string') {
      // `imagen` solo admite imágenes; `archivo` (adjunto cualquiera) solo se abre al compartirlo o descargarlo,
      // nunca se pinta en la página, y su tipo se limita a un texto simple
      if (k === 'archivo') salida[k] = new Blob([deBase64(v.b64)], { type: /^[\w.+-]+\/[\w.+-]+$/.test(v.$blob) ? v.$blob : 'application/octet-stream' });
      else salida[k] = new Blob([deBase64(v.b64)], { type: v.$blob.startsWith('image/') ? v.$blob : 'image/jpeg' });
    } else salida[k] = v;
  }
  if (salida.url !== undefined) {
    const url = urlSegura(String(salida.url));
    if (url) salida.url = url; else delete salida.url;
  }
  return salida;
}

export async function exportar() {
  const almacenes = {};
  for (const a of [...ALMACENES, 'claves_meta']) almacenes[a] = await Promise.all((await listar(a)).map((r) => codificar(r, true)));
  return { app: 'appNotasMovil', version: 1, creada: new Date().toISOString(), sinMedios: true, almacenes };
}

/** Texto estable de un registro, sin id, uid ni mod (cambian de un dispositivo a otro), para saber si ya lo tenemos. */
const SIN_HUELLA = new Set(['id', 'uid', 'mod']);
const huella = (r) => JSON.stringify(Object.keys(r).filter((k) => !SIN_HUELLA.has(k)).sort().map((k) => [k, r[k]]));

/**
 * ¿Se pueden añadir las contraseñas de la copia? 'ok' | 'sin-claves' | 'pide-maestra' | 'maestra-mala' | 'otra-maestra'.
 * Los datos de la maestra NUNCA se pisan si aquí ya hay contraseñas, y para adoptar los de la copia hay
 * que escribir su contraseña: así un archivo manipulado no puede cambiarte la maestra sin que lo sepas.
 */
async function prepararClaves(suya, maestra) {
  if (!suya) return 'sin-claves';
  if (!metaValida(suya)) return 'sin-claves';
  const mia = (await listar('claves_meta'))[0];
  if (mia && aBase64(mia.sal) === aBase64(suya.sal)) return 'ok';                  // misma maestra de siempre
  if (mia && (await listar('claves')).length) return 'otra-maestra';
  if (!maestra) return 'pide-maestra';
  if (!(await comprobar(suya, maestra))) return 'maestra-mala';
  await guardar('claves_meta', { id: 'maestra', sal: suya.sal, iteraciones: suya.iteraciones, iv: suya.iv, control: suya.control });
  return 'ok';
}

/** Devuelve { nuevos, repetidos, claves }. Lanza si el archivo no es una copia. */
export async function restaurar(copia, maestra = '') {
  if (copia?.app !== 'appNotasMovil' || typeof copia.almacenes !== 'object') throw new Error('No es una copia de esta app');
  const registros = (a) => (Array.isArray(copia.almacenes[a]) ? copia.almacenes[a].filter((r) => r && typeof r === 'object') : []);
  let nuevos = 0, repetidos = 0, actualizados = 0;
  const suya = registros('claves_meta')[0];
  const claves = registros('claves').length ? await prepararClaves(suya && descodificar(suya), maestra) : 'sin-claves';

  for (const a of ALMACENES) {
    if (a === 'claves' && claves !== 'ok') continue;
    const locales = await listar(a);
    const ya = new Set(await Promise.all(locales.map(async (r) => huella(await codificar(r)))));
    const uids = new Set(locales.map((r) => r.uid).filter(Boolean));
    const porUid = new Map(locales.filter((r) => r.uid).map((r) => [r.uid, r]));
    for (const r of registros(a)) {
      const limpio = descodificar(r);
      if (a === 'claves' && !registroValido(limpio)) continue;
      const h = huella(await codificar(limpio));
      // Mismo uid = mismo registro. Gana el más reciente (`mod`): si el de la copia lo es, sustituye al de aquí
      // (conservando sus fotos y archivos, que la copia no lleva); si no, se queda el de aquí. Nunca se duplica.
      const mio = typeof limpio.uid === 'string' ? porUid.get(limpio.uid) : null;
      if (mio && a !== 'claves' && Number(limpio.mod) > Number(mio.mod ?? 0) && !ya.has(h)) {
        const fusion = { ...limpio, id: mio.id, uid: mio.uid };
        for (const k of ['imagen', 'archivo', 'archivoNombre', 'fotos']) if (fusion[k] === undefined && mio[k] !== undefined) fusion[k] = mio[k];
        await guardar(a, fusion);
        porUid.set(mio.uid, fusion);
        actualizados++;
        continue;
      }
      if (ya.has(h) || (typeof limpio.uid === 'string' && uids.has(limpio.uid))) { repetidos++; continue; }
      ya.add(h);
      delete limpio.id;                                                 // id nuevo: no pisa nada
      delete limpio.mod;
      if (typeof limpio.uid !== 'string' || !/^[\w-]{1,64}$/.test(limpio.uid)) delete limpio.uid;
      else uids.add(limpio.uid);
      await guardar(a, limpio);
      nuevos++;
    }
  }
  return { nuevos, repetidos, actualizados, claves };
}
