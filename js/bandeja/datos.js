// Pegar y guardar (Más): lo que llega compartido desde otras apps y lo que pegas a mano.
//   { id, texto, url?, imagen?:Blob, archivo?:Blob, archivoNombre?, creado:timestamp, copiadoEn:timestamp|null }
// Se queda aquí hasta que lo borras: «Copiar» lo lleva al portapapeles para pegarlo en la sección que quieras.
import { listar, guardar, borrar } from '../db.js';
import { aplicar } from '../adjuntos.js';

const ALMACEN = 'bandeja';

export const listarTodo = async () => (await listar(ALMACEN)).filter((r) => !r.galeria).sort((a, b) => b.creado - a.creado);

/** Guarda un elemento. `adjunto` es { imagen } o { archivo, archivoNombre } (ver adjuntos.js), o null. */
export async function crear({ texto = '', url = '', adjunto = null }) {
  const r = { texto, url, creado: Date.now(), copiadoEn: null };
  aplicar(r, adjunto);
  r.id = await guardar(ALMACEN, r);
  return r;
}

export const actualizar = (r) => guardar(ALMACEN, r);
export const quitar = (id) => borrar(ALMACEN, id);
export const restaurar = (r) => guardar(ALMACEN, r);            // mismo id: lo vuelve a crear

/** Lo que se copia como texto: el texto y el enlace, uno debajo de otro. */
export const textoDe = (r) => [r.texto, r.url].map((x) => (x ?? '').trim()).filter(Boolean).join('\n');

/** Título corto para la lista: la primera línea, o el enlace, o el nombre del archivo. */
export function tituloDe(r) {
  if (r.texto?.trim()) return r.texto.trim().split(/\r?\n/)[0];
  if (r.url) return r.url;
  if (r.archivoNombre) return r.archivoNombre;
  return r.imagen ? 'Foto' : 'Sin texto';
}
