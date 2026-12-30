// Acceso a los datos de la Agenda. Cada apunte es un registro con su propio tick. Tipos (ver analizar.js):
//   { id, fecha, tipo:'hora',   texto, hora:'HH:MM' o 'HH:MM – HH:MM', paso?:'1)', hecho, orden }
//       (`paso` marca los apuntes «1)», «II)»… que van pegados a la última hora; su `hora` es la heredada)
//   { id, fecha, tipo:'suelta', texto, hecho, orden }
//   { id, fecha, tipo:'lista',  texto:'Lista de tareas', items:[{ texto, hecho, sub:[] }], hecho, orden }
//   (los apuntes antiguos no tienen `tipo`: ver tipoDe() en analizar.js)
import { listarPor, listarRango, guardar, borrar } from '../db.js';
import { agregar } from '../adjuntos.js';
import { analizar, minutosDe, tipoDe } from './analizar.js';

export { tipoDe };

const ALMACEN = 'agenda';
let contador = 0;
const nuevoOrden = () => Date.now() * 1000 + (contador++ % 1000);   // orden estable aunque se creen varios a la vez

/** Divide un texto en líneas útiles (sin vacías, sin viñetas). Se usa para lo que no es lista ni hora. */
export const dividir = (texto) => analizar(texto).map((a) => a.texto);

/** Una lista está hecha cuando lo están todas sus tareas. */
const listaHecha = (items) => items.length > 0 && items.every((i) => i.hecho);

export async function itemsDia(fecha) {
  const items = await listarPor(ALMACEN, 'fecha', fecha);
  return items.sort((a, b) => a.orden - b.orden);
}

/**
 * Guarda lo escrito. Cada parte del texto pasa a ser un apunte del tipo que le toca (hora, suelta o lista).
 * `hora` (la del reloj de la caja) se aplica al primer apunte si no trae una hora propia.
 */
export async function anadir(fecha, texto, hora = null, adjunto = null) {
  const adjuntos = [].concat(adjunto ?? []);                  // uno o varios
  const partes = analizar(texto);
  if (!partes.length && adjuntos.length) partes.push({ tipo: 'suelta', texto: adjuntos[0].archivoNombre || 'Foto' });   // solo adjuntos
  if (partes[0] && hora && partes[0].tipo !== 'lista' && !partes[0].hora) {
    partes[0] = { ...partes[0], tipo: 'hora', hora };
  }
  const creada = Date.now();                                 // las líneas de un mismo bloque comparten momento: se leen en el orden en que las escribiste
  for (const [i, p] of partes.entries()) {
    const r = { fecha, tipo: p.tipo, texto: p.texto, orden: nuevoOrden(), creada };
    if (p.tipo === 'hora') { r.hora = p.hora; if (p.paso) r.paso = p.paso; }
    if (p.tipo === 'lista') { r.items = p.items; r.hecho = false; }
    else r.hecho = false;
    if (i === 0) agregar(r, adjuntos);
    await guardar(ALMACEN, r);
  }
  return partes.length;
}

export const actualizar = (item) => {
  if (tipoDe(item) === 'lista') item.hecho = listaHecha(item.items);
  return guardar(ALMACEN, item);
};
export const quitar = (id) => borrar(ALMACEN, id);
export const restaurar = (item) => guardar(ALMACEN, item);       // mismo id: lo vuelve a crear

export function mover(item, nuevaFecha) {
  return guardar(ALMACEN, { ...item, fecha: nuevaFecha, orden: nuevoOrden() });
}

/** Ordena para pintar: primero las horas (de la más temprana), luego las sueltas (las más nuevas arriba) y al final las listas. */
export function agrupar(items) {
  const horas = items.filter((i) => tipoDe(i) === 'hora')
    .sort((a, b) => minutosDe(a.hora) - minutosDe(b.hora) || a.orden - b.orden);
  // «Para hacer»: lo último que apuntaste o editaste, arriba (`editada` si lo has editado; si no, cuándo se creó)
  const momento = (i) => i.editada ?? i.creada ?? Math.floor(i.orden / 1000);
  const sueltas = items.filter((i) => tipoDe(i) === 'suelta').sort((a, b) => momento(b) - momento(a) || a.orden - b.orden);
  const listas = items.filter((i) => tipoDe(i) === 'lista');
  return { horas, sueltas, listas };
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
