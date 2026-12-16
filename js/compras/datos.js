// Acceso a los datos de la lista de la compra. Cada artículo es un registro:
//   { id, texto, hecho:bool, creado:timestamp, hechoEn:timestamp|null, imagen?:Blob, archivo?:Blob, archivoNombre?:string }
import { listar, guardar, borrar } from '../db.js';
import { aplicar } from '../adjuntos.js';

const ALMACEN = 'compras';

/** Pendientes por orden de apuntado y, después, los hechos (el último marcado, primero). */
export async function listarTodo() {
  const todos = await listar(ALMACEN);
  const pendientes = todos.filter((c) => !c.hecho).sort((a, b) => a.creado - b.creado || a.id - b.id);
  const hechos = todos.filter((c) => c.hecho).sort((a, b) => (b.hechoEn ?? 0) - (a.hechoEn ?? 0) || b.id - a.id);
  return { pendientes, hechos };
}

/** Un artículo por línea; las líneas en blanco se ignoran. */
export const dividir = (texto) => texto.split(/\r?\n/).map((l) => l.trim().replace(/\s+/g, ' ')).filter(Boolean);

export async function crear(texto, adjunto = null) {
  const c = { texto, hecho: false, creado: Date.now(), hechoEn: null };
  aplicar(c, adjunto);
  c.id = await guardar(ALMACEN, c);
  return c;
}

export async function marcar(c, hecho = !c.hecho) {
  c.hecho = hecho;
  c.hechoEn = hecho ? Date.now() : null;
  await guardar(ALMACEN, c);
  return c;
}

export const actualizar = (c) => guardar(ALMACEN, c);
export const quitar = (id) => borrar(ALMACEN, id);
export const restaurar = (c) => guardar(ALMACEN, c);            // mismo id: lo vuelve a crear
