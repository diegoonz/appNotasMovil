// Acceso a los datos del chat de Claude. Cada mensaje es un registro:
//   { id, texto, creado:timestamp, fijado:bool }
import { listar, guardar, borrar } from '../db.js';

const ALMACEN = 'claude';

/** Todos los mensajes, del más antiguo al más reciente (orden de chat). */
export async function listarMensajes() {
  const todos = await listar(ALMACEN);
  return todos.sort((a, b) => a.creado - b.creado || a.id - b.id);
}

export async function crear(texto) {
  const mensaje = { texto, creado: Date.now(), fijado: false };
  mensaje.id = await guardar(ALMACEN, mensaje);
  return mensaje;
}

export const quitar = (id) => borrar(ALMACEN, id);
export const restaurar = (mensaje) => guardar(ALMACEN, mensaje);      // mismo id: lo vuelve a crear

export async function fijar(mensaje, valor = !mensaje.fijado) {
  mensaje.fijado = valor;
  await guardar(ALMACEN, mensaje);
  return mensaje;
}
