// Galería: todas las fotos y vídeos de la app, vengan de la sección que vengan.
// No se guardan aparte: se leen de cada registro (`imagen` o `archivo`). Lo que ya has guardado fuera
// de la app (Fotos, Archivos, ZIP) se recuerda en el móvil, para avisarte antes de cada copia.
//
// El ZIP lleva un `galeria.json` que dice a qué registro pertenece cada archivo (almacén + uid + campo),
// así que al importarlo vuelve a su sitio aunque el registro venga de la copia de seguridad.
import { listar, guardar, borrar } from '../db.js';
import { aplicar } from '../adjuntos.js';
import { crearZip, leerZip } from './zip.js';

// Secciones que pueden llevar adjuntos (y cómo se llaman en la galería)
export const ORIGENES = {
  agenda: 'Agenda',
  compras: 'Compras',
  notas: 'Notas',
  ia: 'Claude',
  perris: 'Perris',
  bandeja: 'Pegar y guardar',
  recordatorios: 'Recordatorios',
};

const CLAVE_GUARDADOS = 'galeria-guardados';
const MANIFIESTO = 'galeria.json';

const extension = (tipo, nombre = '') => {
  const m = /\.([a-z0-9]{1,5})$/i.exec(nombre);
  if (m) return m[1].toLowerCase();
  const s = String(tipo).split('/')[1] ?? 'bin';
  return s.replace(/[^a-z0-9]/gi, '').slice(0, 5) || 'bin';
};

/** Clave estable de un archivo: sobrevive a copias y a la sincronización (el uid es el mismo en todos). */
export const claveDe = (m) => `${m.almacen}:${m.uid}:${m.campo}`;

/**
 * Guarda fotos, vídeos o archivos sueltos añadidos desde la Galería: un registro por archivo, así ninguno
 * puede pisar a otro. Viven en `bandeja` con `galeria: true` (Pegar y guardar no los enseña).
 */
export async function anadir(adjunto) {
  return guardar('bandeja', aplicar({ texto: '', url: '', creado: Date.now(), copiadoEn: null, galeria: true }, adjunto));
}
/** Quita un archivo añadido desde la Galería. Devuelve cómo deshacerlo. */
export async function quitarSuelto(uid) {
  const r = (await listar('bandeja')).find((x) => x.uid === uid && x.galeria);
  if (!r) return null;
  await borrar('bandeja', r.id);
  return () => guardar('bandeja', r);
}

/** Todos los archivos de la app, del más nuevo al más antiguo. */
export async function listarMedios() {
  const salida = [];
  for (const almacen of Object.keys(ORIGENES)) {
    for (const r of await listar(almacen)) {
      const origen = r.galeria ? 'Galería' : ORIGENES[almacen];
      if (!r.uid) continue;                       // sin uid no se puede volver a enlazar: no entra en el ZIP
      const fecha = r.creado ?? r.mod ?? 0;
      if (r.imagen instanceof Blob) {
        salida.push({ almacen, uid: r.uid, campo: 'imagen', blob: r.imagen, tipo: r.imagen.type || 'image/jpeg', nombre: '', fecha, origen, texto: r.texto ?? r.concepto ?? '' });
      }
      for (const [i, f] of (r.fotos ?? []).entries()) {
        if (f instanceof Blob) salida.push({ almacen, uid: r.uid, campo: `fotos-${i}`, blob: f, tipo: f.type || 'image/jpeg', nombre: '', fecha, origen, texto: r.texto ?? r.concepto ?? '' });
      }
      if (r.archivo instanceof Blob) {
        salida.push({ almacen, uid: r.uid, campo: 'archivo', blob: r.archivo, tipo: r.archivo.type || 'application/octet-stream', nombre: r.archivoNombre || 'archivo', fecha, origen, texto: r.texto ?? r.concepto ?? '' });
      }
    }
  }
  return salida.sort((a, b) => b.fecha - a.fecha);
}

const guardados = () => {
  try { return new Set(JSON.parse(localStorage.getItem(CLAVE_GUARDADOS)) ?? []); } catch { return new Set(); }
};

/** Los archivos que aún no has guardado fuera de la app. */
export const sinGuardar = (medios) => {
  const ya = guardados();
  return medios.filter((m) => !ya.has(claveDe(m)));
};

/** Apunta que estos archivos ya están fuera de la app (tras compartirlos o exportarlos con éxito). */
export function marcarGuardados(medios) {
  const ya = guardados();
  for (const m of medios) ya.add(claveDe(m));
  localStorage.setItem(CLAVE_GUARDADOS, JSON.stringify([...ya]));
}

/** Nombre de cada archivo dentro del ZIP: sección, uid y campo, con su extensión. */
export const nombreEnZip = (m) => `medios/${m.almacen}-${m.uid}-${m.campo}.${extension(m.tipo, m.nombre)}`;

/** Empaqueta los archivos y su manifiesto en un ZIP. */
export async function crearZipGaleria(medios) {
  const manifiesto = {
    app: 'appNotasMovil',
    tipo: 'galeria',
    version: 1,
    creada: new Date().toISOString(),
    items: medios.map((m) => ({ almacen: m.almacen, uid: m.uid, campo: m.campo, nombre: m.nombre, tipo: m.tipo, archivo: nombreEnZip(m) })),
  };
  return crearZip([
    { nombre: MANIFIESTO, datos: new Blob([JSON.stringify(manifiesto)], { type: 'application/json' }) },
    ...medios.map((m) => ({ nombre: nombreEnZip(m), datos: m.blob })),
  ]);
}

/**
 * Vuelve a enlazar los archivos de un ZIP con sus registros (por almacén + uid).
 * @returns {{ restaurados: number, sinRegistro: number }}
 */
export async function restaurarZipGaleria(zip) {
  const archivos = await leerZip(zip);
  const manifiesto = archivos.get(MANIFIESTO);
  if (!manifiesto) throw new Error('Ese ZIP no es una galería de esta app');
  const datos = JSON.parse(await manifiesto.text());
  if (datos?.app !== 'appNotasMovil' || datos?.tipo !== 'galeria' || !Array.isArray(datos.items)) {
    throw new Error('Ese ZIP no es una galería de esta app');
  }
  const cache = new Map();
  let restaurados = 0, sinRegistro = 0;
  for (const it of datos.items) {
    const blob = archivos.get(it.archivo);
    if (!blob || !ORIGENES[it.almacen] || typeof it.uid !== 'string') { sinRegistro++; continue; }
    if (!cache.has(it.almacen)) cache.set(it.almacen, await listar(it.almacen));
    const r = cache.get(it.almacen).find((x) => x.uid === it.uid);
    if (!r) { sinRegistro++; continue; }
    if (it.campo === 'imagen') r.imagen = blob;
    else if (it.campo === 'archivo') { r.archivo = blob; r.archivoNombre = it.nombre || 'archivo'; }
    else if (/^fotos-\d+$/.test(it.campo)) { (r.fotos ??= [])[Number(it.campo.slice(6))] = blob; }
    else { sinRegistro++; continue; }
    await guardar(it.almacen, r);
    restaurados++;
  }
  return { restaurados, sinRegistro };
}
