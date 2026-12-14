// Guarda lo importado sin duplicar: si ya hay un elemento idéntico (o viene dos veces), se salta.
import { listar, guardar } from '../db.js';
import { clave as claveDia } from '../fechas.js';
import { clavePersona } from '../perris/datos.js';
import { cuandoDe } from '../recordatorios/datos.js';
import { crear as crearClaude } from '../claude/datos.js';

const n = (t) => String(t ?? '').trim();

/** Qué hace que dos elementos de un almacén sean «el mismo». */
const HUELLAS = {
  agenda: (x) => [x.fecha, n(x.texto)],
  notas: (x) => [n(x.texto)],
  ia: (x) => [n(x.texto)],
  recordatorios: (x) => [n(x.texto), x.cuando],
  perris: (x) => [clavePersona(x.persona ?? ''), n(x.concepto).toLowerCase(), x.centimos, x.tipo],
};
const huella = (almacen, x) => JSON.stringify(HUELLAS[almacen](x));

/** Convierte lo leído en registros de la base de datos. */
export function aRegistros(origen, items, destino) {
  if (origen === 'whatsapp') {
    const varios = new Set(items.map((m) => m.autor)).size > 1;
    return items.map((m, i) => {
      const texto = varios ? `${m.autor}: ${m.texto}` : m.texto;
      if (destino === 'agenda') {
        return { almacen: 'agenda', dato: { fecha: claveDia(new Date(m.fecha)), texto: texto.replace(/\s*\n\s*/g, ' '), hora: null, hecho: false, orden: m.fecha * 1000 + (i % 1000) } };
      }
      if (destino === 'notas') return { almacen: 'notas', dato: { texto, fijada: false, creada: m.fecha, editada: m.fecha } };
      return { almacen: 'ia', dato: { texto, creado: m.fecha, fijado: false } };
    });
  }
  if (origen === 'recordatorios') {
    const manana = new Date();
    manana.setDate(manana.getDate() + 1);
    manana.setHours(9, 0, 0, 0);
    return items.map((r) => ({
      almacen: 'recordatorios',
      sinFecha: !r.cuando,
      // enviado: true porque ya existen en Recordatorios de Apple
      dato: { texto: r.texto, cuando: r.cuando ?? cuandoDe(manana), enviado: true, hecho: r.hecho, creado: Date.now() },
    }));
  }
  if (origen === 'perris') {
    return items.map((m, i) => ({ almacen: 'perris', dato: { persona: m.persona, concepto: m.concepto, centimos: m.centimos, tipo: m.tipo, fecha: Date.now() + i } }));
  }
  const ahora = Date.now();
  return items.map((texto, i) => ({ almacen: 'notas', dato: { texto, fijada: false, creada: ahora - i, editada: ahora - i } }));
}

/** Devuelve { nuevos, repetidos }: separa lo que ya existe de lo que no. */
export async function separar(registros) {
  const vistas = new Map();
  const sinFecha = new Set();
  for (const almacen of new Set(registros.map((r) => r.almacen))) {
    const todo = await listar(almacen);
    vistas.set(almacen, new Set(todo.map((x) => huella(almacen, x))));
    if (almacen === 'recordatorios') todo.forEach((x) => sinFecha.add(n(x.texto)));
  }
  const nuevos = [], repetidos = [];
  for (const r of registros) {
    const h = huella(r.almacen, r.dato);
    // Sin fecha original se compara solo el texto (la fecha puesta por defecto cambia cada día)
    if (vistas.get(r.almacen).has(h) || (r.sinFecha && sinFecha.has(n(r.dato.texto)))) { repetidos.push(r); continue; }
    vistas.get(r.almacen).add(h);
    if (r.sinFecha) sinFecha.add(n(r.dato.texto));
    nuevos.push(r);
  }
  return { nuevos, repetidos };
}

export async function importar(registros) {
  const { nuevos, repetidos } = await separar(registros);
  for (const r of nuevos) {
    if (r.almacen !== 'ia') { await guardar(r.almacen, r.dato); continue; }
    const item = await crearClaude({ texto: r.dato.texto });            // detecta enlace y #etiquetas
    await guardar('ia', { ...item, creado: r.dato.creado });
  }
  return { guardados: nuevos.length, repetidos: repetidos.length };
}
