// Acceso a los datos de la Agenda. Cada línea apuntada es un registro con su propio tick.
import { listarPor, listarRango, guardar, borrar } from '../db.js';
import { aplicar } from '../adjuntos.js';

const ALMACEN = 'agenda';
let contador = 0;
const nuevoOrden = () => Date.now() * 1000 + (contador++ % 1000);   // orden estable aunque se creen varios a la vez

/** Quita viñetas del principio ("- ", "• ") y espacios. */
const limpiarLinea = (l) => l.replace(/^\s*[-•*]\s+/, '').trim();

/** Divide un texto en líneas útiles (sin vacías). */
export const dividir = (texto) => texto.split(/\r?\n/).map(limpiarLinea).filter(Boolean);

export async function itemsDia(fecha) {
  const items = await listarPor(ALMACEN, 'fecha', fecha);
  return items.sort((a, b) => a.orden - b.orden);
}

/** Cada línea del texto pasa a ser un apunte. La hora (opcional) va al primero. */
export async function anadir(fecha, texto, hora = null, adjunto = null) {
  const lineas = dividir(texto);
  if (!lineas.length && adjunto) lineas.push(adjunto.archivoNombre || 'Foto');   // solo adjunto: el apunte lleva su nombre
  for (const [i, linea] of lineas.entries()) {
    const r = { fecha, texto: linea, hora: i === 0 ? hora : null, hecho: false, orden: nuevoOrden() };
    if (i === 0) aplicar(r, adjunto);
    await guardar(ALMACEN, r);
  }
  return lineas.length;
}

export const actualizar = (item) => guardar(ALMACEN, item);
export const quitar = (id) => borrar(ALMACEN, id);
export const restaurar = (item) => guardar(ALMACEN, item);       // mismo id: lo vuelve a crear

export function mover(item, nuevaFecha) {
  return guardar(ALMACEN, { ...item, fecha: nuevaFecha, orden: nuevoOrden() });
}

/** { 'YYYY-MM-DD': { total, hechas } } entre dos fechas (ambas incluidas). */
export async function resumen(desde, hasta) {
  const items = await listarRango(ALMACEN, 'fecha', desde, hasta);
  const r = {};
  for (const it of items) {
    const x = (r[it.fecha] ??= { total: 0, hechas: 0 });
    x.total++;
    if (it.hecho) x.hechas++;
  }
  return r;
}
