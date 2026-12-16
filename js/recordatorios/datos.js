// Datos y lógica de tiempo de Recordatorios.
//   { id, texto, cuando:'YYYY-MM-DDTHH:MM' (hora local), enviado:bool, hecho:bool, creado:timestamp }
// `enviado` = se mandó al Atajo que lo crea en Recordatorios de Apple (la app no puede comprobar
// si de verdad se creó; y marcar o borrar aquí NO lo toca allí).
import { listar, guardar, borrar } from '../db.js';
import { sincronizar } from '../avisos.js';
import { aplicar } from '../adjuntos.js';

const ALMACEN = 'recordatorios';
const pad = (n) => String(n).padStart(2, '0');
const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

// ---------- Acceso a la base de datos ----------

export const listarTodos = () => listar(ALMACEN);

export async function crear({ texto, cuando, enviado = false, adjunto = null }) {
  const r = { texto, cuando, enviado, hecho: false, creado: Date.now() };
  aplicar(r, adjunto);
  r.id = await guardar(ALMACEN, r);
  sincronizar();
  return r;
}

// Tras cada cambio se igualan los avisos del servidor (sin esperar: no frena la pantalla)
const yAvisar = (operacion) => operacion.then((x) => { sincronizar(); return x; });
export const actualizar = (r) => yAvisar(guardar(ALMACEN, r));
export const quitar = (id) => yAvisar(borrar(ALMACEN, id));
export const restaurar = (r) => yAvisar(guardar(ALMACEN, r));     // mismo id: lo vuelve a crear

// ---------- Fechas (todo en hora local del iPhone) ----------

/** Date → 'YYYY-MM-DDTHH:MM' (el formato de <input type="datetime-local"> y de la BD). */
export const cuandoDe = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

/** 'YYYY-MM-DDTHH:MM' → Date local. */
export function dateDe(cuando) {
  const [f, h] = cuando.split('T');
  const [a, m, d] = f.split('-').map(Number);
  const [hh, mm] = h.split(':').map(Number);
  return new Date(a, m - 1, d, hh, mm);
}

const inicioDia = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const difDias = (d, ahora) => Math.round((inicioDia(d) - inicioDia(ahora)) / 86400000);

/** Opciones rápidas al crear. "Esta tarde" solo si las 18:00 aún no han pasado. */
export function opcionesRapidas(ahora = new Date()) {
  const y = ahora.getFullYear(), m = ahora.getMonth(), d = ahora.getDate();
  const unaHora = new Date(ahora.getTime() + 3600000);
  const tarde = new Date(y, m, d, 18, 0);
  return [
    { id: 'manana', etiqueta: 'Mañana 9:00', cuando: cuandoDe(new Date(y, m, d + 1, 9, 0)) },
    ...(tarde > ahora ? [{ id: 'tarde', etiqueta: 'Esta tarde 18:00', cuando: cuandoDe(tarde) }] : []),
    { id: 'hora', etiqueta: 'En 1 hora', cuando: cuandoDe(unaHora) },
  ];
}

/** 'vencidos' | 'hoy' | 'manana' | 'despues' | 'hechos'. */
export function grupoDe(r, ahora = new Date()) {
  if (r.hecho) return 'hechos';
  const f = dateDe(r.cuando);
  if (f < ahora) return 'vencidos';
  const dif = difDias(f, ahora);
  return dif === 0 ? 'hoy' : dif === 1 ? 'manana' : 'despues';
}

/** "hoy 18:00", "mañana 9:00", "ayer 9:00", "vie 12 dic 18:00" (con año si no es el actual). */
export function cuandoAmigable(cuando, ahora = new Date()) {
  const f = dateDe(cuando);
  const hora = `${f.getHours()}:${pad(f.getMinutes())}`;
  const dif = difDias(f, ahora);
  if (dif === 0) return `hoy ${hora}`;
  if (dif === 1) return `mañana ${hora}`;
  if (dif === -1) return `ayer ${hora}`;
  const anio = f.getFullYear() !== ahora.getFullYear() ? ` ${f.getFullYear()}` : '';
  return `${DIAS[f.getDay()]} ${f.getDate()} ${MESES[f.getMonth()]}${anio} ${hora}`;
}

/** Agrupa y ordena: vencidos/hoy/mañana/después por hora ascendente; hechos, los últimos arriba. */
export function agrupar(lista, ahora = new Date()) {
  const g = { vencidos: [], hoy: [], manana: [], despues: [], hechos: [] };
  for (const r of lista) g[grupoDe(r, ahora)].push(r);
  for (const k of Object.keys(g)) g[k].sort((a, b) => a.cuando.localeCompare(b.cuando) || a.id - b.id);
  g.hechos.reverse();
  return g;
}

// ---------- Envío al Atajo de iOS ----------

/** El texto que recibe el Atajo: JSON con el título y la fecha como "YYYY-MM-DD HH:MM" (24 h). */
export const cargaAtajo = (r) => JSON.stringify({ titulo: r.texto, fecha: r.cuando.replace('T', ' ') });

/** ¿Estamos en un iPhone o iPad? (iPadOS se hace pasar por Mac: se distingue por la pantalla táctil.) */
export const esIOS = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
