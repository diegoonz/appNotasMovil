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
  // Unos pasos («1)», «II)»…) escritos después se pegan a la última hora que apuntaste ese día
  const previa = (await itemsDia(fecha)).filter((i) => tipoDe(i) === 'hora' && i.hora).at(-1);
  const partes = analizar(texto, previa?.hora ?? null);
  if (!partes.length && adjuntos.length) partes.push({ tipo: 'suelta', texto: adjuntos[0].archivoNombre || 'Foto' });   // solo adjuntos
  if (partes[0] && hora && partes[0].tipo !== 'lista' && !partes[0].hora) {
    partes[0] = { ...partes[0], tipo: 'hora', hora };
  }
  let primero = null;                                        // id del primer apunte creado, para enseñarlo
  const creada = Date.now();                                 // las líneas de un mismo bloque comparten momento: se leen en el orden en que las escribiste
  for (const [i, p] of partes.entries()) {
    const r = { fecha, tipo: p.tipo, texto: p.texto, orden: nuevoOrden(), creada };
    if (p.tipo === 'hora') { r.hora = p.hora; if (p.paso) r.paso = p.paso; }
    if (p.tipo === 'lista') { r.items = p.items; r.hecho = false; }
    else r.hecho = false;
    if (i === 0) agregar(r, adjuntos);
    const id = await guardar(ALMACEN, r);
    primero ??= id;
  }
  return primero;
}

/**
 * Aplica a un apunte lo escrito al editarlo (primera línea): texto, hora y tipo, sin perder nada.
 * Si el texto trae su hora («17 peluquero») manda esa; si no, la del reloj (`hora`). Un paso sigue siendo paso.
 * Devuelve el texto de las líneas de más, que pasan a ser apuntes nuevos ('' si no hay).
 */
export function editarCon(item, texto, hora) {
  const lineas = String(texto).split(/\r?\n/);
  const n = lineas.findIndex((l) => l.trim());
  if (n < 0) return '';
  const [p] = analizar(lineas[n]);
  if (!p || p.tipo === 'lista') return '';
  const escrita = p.hora && !p.heredada ? p.hora : null;
  const nueva = escrita ?? (hora || null);
  const paso = p.paso ?? item.paso;
  const antes = JSON.stringify([item.texto, item.hora, item.tipo, item.paso]);
  item.texto = p.texto;
  if (nueva || paso) { item.tipo = 'hora'; item.hora = nueva ?? ''; } else { item.tipo = 'suelta'; delete item.hora; }
  if (paso) item.paso = paso; else delete item.paso;
  if (JSON.stringify([item.texto, item.hora, item.tipo, item.paso]) !== antes) item.editada = Date.now();
  return lineas.slice(n + 1).join('\n').trim();
}

/** Si cambia la hora de un apunte, sus pasos («1)», «II)»…) se van con él. */
export async function llevarPasos(item, horaAntes) {
  if (item.paso || !horaAntes || !item.hora || item.hora === horaAntes) return;
  for (const i of (await itemsDia(item.fecha)).filter((x) => x.orden > item.orden && tipoDe(x) === 'hora')) {
    if (!i.paso) break;                                     // empieza otro tramo
    if (i.hora === horaAntes) await guardar(ALMACEN, { ...i, hora: item.hora });
  }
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
