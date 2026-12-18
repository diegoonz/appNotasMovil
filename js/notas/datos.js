// Acceso a los datos de Notas. Cada nota es un registro; el título NO se guarda aparte:
// es la primera línea no vacía del texto (como en Apple Notas).
//   { id, texto, html?, fijada:bool, creada:timestamp, editada:timestamp, imagen?:Blob, archivo?:Blob, archivoNombre?:string }
//   texto = lo que se ve sin formato (título, búsqueda, vista previa); html = el mismo texto con negrita y subrayado
//   (solo <b>, <u>, <div> y <br>, ver limpiarHtml). Las notas antiguas no tienen html.
import { listar, guardar, borrar } from '../db.js';
import { aplicar } from '../adjuntos.js';

const ALMACEN = 'notas';

/** Todas las notas: fijadas primero y, dentro de cada grupo, la más recién editada arriba. */
export async function listarNotas() {
  const todas = await listar(ALMACEN);
  return todas.sort((a, b) => (Number(b.fijada) - Number(a.fijada)) || (b.editada - a.editada));
}

/** Crea una nota. Devuelve la nota completa (con su id). */
export async function crear(texto, adjunto = null, html = null) {
  const ahora = Date.now();
  const nota = { texto, fijada: false, creada: ahora, editada: ahora };
  if (html) nota.html = html;
  aplicar(nota, adjunto);
  nota.id = await guardar(ALMACEN, nota);
  return nota;
}

/** Guarda cambios de texto y marca la nota como editada ahora. */
export async function actualizar(nota, texto, html = undefined) {
  nota.texto = texto;
  if (html !== undefined) nota.html = html;
  nota.editada = Date.now();
  await guardar(ALMACEN, nota);
  return nota;
}

export const guardarNota = (nota) => guardar(ALMACEN, nota);
export const quitar = (id) => borrar(ALMACEN, id);
export const restaurar = (nota) => guardar(ALMACEN, nota);        // mismo id: la vuelve a crear

/** Fijar/desfijar no cambia la fecha de edición (el orden dentro del grupo no salta). */
export async function fijar(nota, valor = !nota.fijada) {
  nota.fijada = valor;
  await guardar(ALMACEN, nota);
  return nota;
}

// Copia inmediata de lo que se está escribiendo: si la app se recarga o se cierra antes de que
// IndexedDB termine de guardar, la nota se recupera al volver.
const RESCATE = 'rescate:nota';
export const apuntarRescate = (id, texto, html = null) => {
  try { localStorage.setItem(RESCATE, JSON.stringify({ id, texto, html })); } catch { /* sin espacio */ }
};
export const soltarRescate = () => { try { localStorage.removeItem(RESCATE); } catch { /* nada */ } };

export async function rescatar() {
  let r = null;
  try { r = JSON.parse(localStorage.getItem(RESCATE)); } catch { /* dato roto */ }
  if (r?.texto?.trim()) {
    const todas = await listar(ALMACEN);
    const suya = todas.find((n) => n.id === r.id);
    if (suya) { if (suya.texto !== r.texto) await actualizar(suya, r.texto, r.html ?? undefined); }
    else if (!todas.some((n) => n.texto === r.texto)) await crear(r.texto, null, r.html ?? null);
  }
  soltarRescate();
}

// ---------- Formato (negrita y subrayado) ----------

const ETIQUETAS = new Set(['B', 'STRONG', 'U', 'DIV', 'BR']);

/**
 * Deja solo lo que la nota puede tener: negrita, subrayado, líneas y saltos. Se limpia todo lo que llegue
 * (pegado, copia) para que nada ajeno se cuele al guardar o al volver a mostrarlo.
 */
export function limpiarHtml(html) {
  const plantilla = document.createElement('template');
  plantilla.innerHTML = String(html ?? '');
  const recorrer = (nodo) => {
    for (const hijo of [...nodo.childNodes]) {
      if (hijo.nodeType === Node.TEXT_NODE) continue;
      if (hijo.nodeType !== Node.ELEMENT_NODE) { hijo.remove(); continue; }
      recorrer(hijo);
      if (!ETIQUETAS.has(hijo.tagName)) hijo.replaceWith(...hijo.childNodes);
      else for (const a of [...hijo.attributes]) hijo.removeAttribute(a.name);
    }
  };
  recorrer(plantilla.content);
  const caja = document.createElement('div');
  caja.append(plantilla.content.cloneNode(true));
  return caja.innerHTML;
}

// ---------- Funciones puras (texto y fechas) ----------

const lineas = (texto) => texto.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

/** Primera línea no vacía. */
export const titulo = (texto) => lineas(texto)[0] ?? '';

/** Lo que va después del título, en una sola línea, para la vista previa. */
export const resto = (texto) => lineas(texto).slice(1).join(' ');

/** Minúsculas y sin tildes, para buscar. */
export const normalizar = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function filtrar(notas, consulta) {
  const q = normalizar(consulta.trim());
  return q ? notas.filter((n) => normalizar(n.texto).includes(q)) : notas;
}

/** "11:45" si es de hoy, "ayer", o "9 dic" (con año si no es el actual). */
export function fechaCorta(ts, ahora = new Date()) {
  const d = new Date(ts);
  const dia = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const dif = Math.round((dia(ahora) - dia(d)) / 86400000);
  if (dif === 0) return d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  if (dif === 1) return 'ayer';
  const opciones = { day: 'numeric', month: 'short' };
  if (d.getFullYear() !== ahora.getFullYear()) opciones.year = 'numeric';
  return d.toLocaleDateString('es-ES', opciones).replace(/\./g, '');
}
