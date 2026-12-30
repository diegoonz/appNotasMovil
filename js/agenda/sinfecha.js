// «Sin fecha» de la Agenda: una hoja con las cosas sueltas que no tienen día de realización.
// Funciona como una nota (mismo editor: primera línea en negrita y más grande, listas de tareas…).
// Se guarda en el almacén `agenda` con tipo 'sinfecha' y SIN `fecha`: así no sale en ningún día,
// ni en el índice por fecha, y se sincroniza y entra en la copia de seguridad como el resto de la Agenda.
//   { id, tipo:'sinfecha', texto, html?, creada, editada, hecho:false, imagen?, archivo?, archivoNombre? }
import { listar, guardar, borrar } from '../db.js';
import { aplicar } from '../adjuntos.js';
import { titulo } from '../notas/datos.js';

const ALMACEN = 'agenda';
export { titulo };

/**
 * La hoja. Si hay varias (por ejemplo creadas a la vez en dos dispositivos), el texto de las demás se junta
 * en la más reciente —sin repetir líneas— para que nada quede escondido. Las demás NO se borran: se marcan
 * como `fusionada` y quedan guardadas como copia.
 */
export async function leerHoja() {
  const todas = (await listar(ALMACEN)).filter((r) => r.tipo === 'sinfecha' && !r.fusionada)
    .sort((a, b) => (b.editada ?? 0) - (a.editada ?? 0));
  const [hoja, ...otras] = todas;
  if (!hoja || !otras.length) return hoja ?? null;
  const lineas = new Set(String(hoja.texto ?? '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean));
  let texto = hoja.texto ?? '';
  let html = hoja.html ?? null;
  for (const o of otras) {
    const nuevas = String(o.texto ?? '').split(/\r?\n/).filter((l) => l.trim() && !lineas.has(l.trim()));
    if (nuevas.length) {
      nuevas.forEach((l) => lineas.add(l.trim()));
      texto = `${texto.replace(/\s+$/, '')}\n${nuevas.join('\n')}`;
      html = (html ?? aHtml(hoja.texto)) + aHtml(nuevas.join('\n'));
    }
    o.fusionada = true;
    await guardar(ALMACEN, o);
  }
  hoja.texto = texto;
  if (html !== null) hoja.html = html;
  await guardar(ALMACEN, hoja);
  return hoja;
}

export async function crear(texto, adjunto = null, html = null) {
  const ahora = Date.now();
  const r = { tipo: 'sinfecha', texto, creada: ahora, editada: ahora, hecho: false };
  if (html) r.html = html;
  aplicar(r, adjunto);
  r.id = await guardar(ALMACEN, r);
  return r;
}

/** Apunta algo arriba del todo de la hoja (la crea si no existe). Lo que ya había no se toca. */
export async function anadirArriba(texto) {
  const hoja = await leerHoja();
  if (!hoja) return crear(texto);
  const previo = hoja.html ?? aHtml(hoja.texto);
  const lista = previo.match(/^<(ul|ol)[^>]*>/)?.[0];                    // si empieza por una lista, entra como su primer punto
  const nuevo = aHtml(texto);
  return actualizar(hoja, `${texto}\n${hoja.texto}`, lista ? lista + nuevo.replaceAll('<div>', '<li>').replaceAll('</div>', '</li>') + previo.slice(lista.length) : nuevo + previo);
}

export async function actualizar(r, texto, html = undefined) {
  r.texto = texto;
  if (html !== undefined) r.html = html;
  r.editada = Date.now();
  await guardar(ALMACEN, r);
  return r;
}

export const guardarNota = (r) => guardar(ALMACEN, r);
export const quitar = (id) => borrar(ALMACEN, id);
export const restaurar = (r) => guardar(ALMACEN, r);

// Copia inmediata de lo que se escribe, por si la app se cierra antes de que IndexedDB termine (como en Notas)
const RESCATE = 'rescate:sinfecha';
export const apuntarRescate = (id, texto, html = null) => {
  try { localStorage.setItem(RESCATE, JSON.stringify({ id, texto, html })); } catch { /* sin espacio */ }
};
export const soltarRescate = () => { try { localStorage.removeItem(RESCATE); } catch { /* nada */ } };

export async function rescatar() {
  let r = null;
  try { r = JSON.parse(localStorage.getItem(RESCATE)); } catch { /* dato roto */ }
  if (r?.texto?.trim()) {
    const hoja = await leerHoja();
    if (!hoja) await crear(r.texto, null, r.html ?? null);
    else if (r.id === hoja.id) { if (hoja.texto !== r.texto) await actualizar(hoja, r.texto, r.html ?? undefined); }
    else if (!hoja.texto.includes(r.texto)) {
      // Era otra hoja (o una nueva) y ya hay una: lo rescatado se añade al final, sin pisar nada
      await actualizar(hoja, `${hoja.texto}\n${r.texto}`, (hoja.html ?? aHtml(hoja.texto)) + (r.html ?? aHtml(r.texto)));
    }
  }
  soltarRescate();
}

/** Texto plano a líneas <div> (con textContent: nunca se interpreta HTML). */
function aHtml(texto) {
  return String(texto ?? '').split(/\r?\n/).map((l) => {
    const d = document.createElement('div');
    if (l) d.textContent = l; else d.append(document.createElement('br'));
    return d.outerHTML;
  }).join('');
}
