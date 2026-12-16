// Datos de la sección Claude: enlaces, ideas e imágenes de cosas de IA. Almacén `ia`.
//   { id, tipo:'enlace'|'idea'|'imagen'|'archivo', texto, url?, imagen?:Blob, archivo?:Blob, archivoNombre?:string, etiquetas:[], creado, fijado }
import { listar, guardar, borrar } from '../db.js';
import { normalizar } from '../notas/datos.js';
import { aplicar } from '../adjuntos.js';

const ALMACEN = 'ia';

/** Fijados primero y, dentro de cada grupo, lo más nuevo arriba. */
export async function listarTodo() {
  const todo = await listar(ALMACEN);
  return todo.sort((a, b) => (Number(b.fijado) - Number(a.fijado)) || (b.creado - a.creado) || (b.id - a.id));
}

const RE_URL = /\b(?:https?:\/\/|www\.)[^\s<>"']+/i;

/** Solo http y https: nunca se abre un `javascript:` ni nada raro que llegue pegado o por la URL. */
export function urlSegura(u) {
  try {
    const url = new URL(/^www\./i.test(u) ? `https://${u}` : u);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null;
  } catch { return null; }
}

export function extraerUrl(texto) {
  const m = texto.match(RE_URL);
  return m ? urlSegura(m[0].replace(/[),.;:!?]+$/, '')) : null;
}

export const sinEnlaces = (texto) => texto.replace(new RegExp(RE_URL, 'gi'), ' ');

/** #palabras del texto (sin contar los # que van dentro de un enlace). */
export function etiquetasDe(texto) {
  const halladas = [...sinEnlaces(texto).matchAll(/(?:^|\s)#([\p{L}\p{N}_-]+)/gu)].map((m) => m[1].toLocaleLowerCase('es'));
  return [...new Set(halladas)];
}

/** Rellena tipo, url y etiquetas a partir del texto y la imagen. */
function completar(item) {
  item.texto = (item.texto ?? '').trim();
  const url = extraerUrl(item.texto) ?? (item.url ? urlSegura(item.url) : null);
  if (url) item.url = url; else delete item.url;
  item.tipo = item.imagen ? 'imagen' : item.archivo ? 'archivo' : url ? 'enlace' : 'idea';
  item.etiquetas = etiquetasDe(item.texto);
  return item;
}

export async function crear({ texto = '', url, imagen, adjunto } = {}) {
  const item = completar(aplicar({ texto, url, creado: Date.now(), fijado: false }, adjunto ?? imagen));
  item.id = await guardar(ALMACEN, item);
  return item;
}

export const actualizar = (item) => guardar(ALMACEN, completar(item));
export const quitar = (id) => borrar(ALMACEN, id);
export const restaurar = (item) => guardar(ALMACEN, item);

export function filtrar(items, consulta, etiqueta) {
  const q = normalizar(consulta.trim());
  return items.filter((i) => (!etiqueta || i.etiquetas.includes(etiqueta))
    && (!q || normalizar(`${i.texto} ${i.url ?? ''}`).includes(q)));
}

export function youtubeId(url) {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^(www|m|music)\./, '');
    let id = null;
    if (host === 'youtu.be') id = u.pathname.split('/')[1];
    else if (host === 'youtube.com') id = u.searchParams.get('v') ?? u.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/)?.[1];
    return /^[\w-]{11}$/.test(id ?? '') ? id : null;
  } catch { return null; }
}

export function dominio(url) {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; }
}
