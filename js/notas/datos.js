// Acceso a los datos de Notas. Cada nota es un registro; el título NO se guarda aparte:
// es la primera línea no vacía del texto (como en Apple Notas).
//   { id, texto, fijada:bool, creada:timestamp, editada:timestamp, imagen?:Blob }
import { listar, guardar, borrar } from '../db.js';

const ALMACEN = 'notas';

/** Todas las notas: fijadas primero y, dentro de cada grupo, la más recién editada arriba. */
export async function listarNotas() {
  const todas = await listar(ALMACEN);
  return todas.sort((a, b) => (Number(b.fijada) - Number(a.fijada)) || (b.editada - a.editada));
}

/** Crea una nota. Devuelve la nota completa (con su id). */
export async function crear(texto, imagen = null) {
  const ahora = Date.now();
  const nota = { texto, fijada: false, creada: ahora, editada: ahora };
  if (imagen) nota.imagen = imagen;
  nota.id = await guardar(ALMACEN, nota);
  return nota;
}

/** Guarda cambios de texto y marca la nota como editada ahora. */
export async function actualizar(nota, texto) {
  nota.texto = texto;
  nota.editada = Date.now();
  await guardar(ALMACEN, nota);
  return nota;
}

export const quitar = (id) => borrar(ALMACEN, id);
export const restaurar = (nota) => guardar(ALMACEN, nota);        // mismo id: la vuelve a crear

/** Fijar/desfijar no cambia la fecha de edición (el orden dentro del grupo no salta). */
export async function fijar(nota, valor = !nota.fijada) {
  nota.fijada = valor;
  await guardar(ALMACEN, nota);
  return nota;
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
