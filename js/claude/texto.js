// Funciones puras para el texto del chat de Claude (sin DOM, fáciles de probar).
import { clave, deClave, hoy, sumar, nombreDia } from '../fechas.js';

const RE = /(https?:\/\/[^\s<>]+|www\.[^\s<>]+)|(^|\s)(#[\p{L}\p{N}_]+)/gu;
const PUNTUACION_FINAL = /[.,;:!?)\]}'"]+$/;

/**
 * Trocea un texto en partes: { tipo: 'texto' | 'url' | 'tag', valor }.
 * Las URLs pierden la puntuación final ("mira https://a.com." no incluye el punto) y una
 * etiqueta solo cuenta si va al principio o tras un espacio (así "web.com/#seccion" no lo es).
 */
export function trocear(texto) {
  const partes = [];
  let ultimo = 0;
  RE.lastIndex = 0;
  let m;
  while ((m = RE.exec(texto))) {
    let inicio = m.index, valor, tipo;
    if (m[1]) {
      tipo = 'url';
      valor = m[1].replace(PUNTUACION_FINAL, '');
      RE.lastIndex = inicio + valor.length;
    } else {
      tipo = 'tag';
      inicio = m.index + m[2].length;        // m[2] es el espacio previo: pertenece al texto normal
      valor = m[3];
    }
    if (inicio > ultimo) partes.push({ tipo: 'texto', valor: texto.slice(ultimo, inicio) });
    partes.push({ tipo, valor });
    ultimo = inicio + valor.length;
  }
  if (ultimo < texto.length) partes.push({ tipo: 'texto', valor: texto.slice(ultimo) });
  return partes;
}

/** Dirección real de un enlace detectado ("www.x.com" → "https://www.x.com"). */
export const hrefDe = (url) => (/^https?:\/\//i.test(url) ? url : `https://${url}`);

/** Etiquetas (#Algo) de un texto. */
export const etiquetasDe = (texto) => trocear(texto).filter((p) => p.tipo === 'tag').map((p) => p.valor);

/** Para comparar etiquetas sin mayúsculas ni tildes: #FlujoIA = #flujoia. */
export const claveEtiqueta = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** "Hoy", "Ayer", el día de la semana (últimos 6 días) o "9 dic" ("9 dic 2025" si es de otro año). */
export function etiquetaDia(k, ahora = new Date()) {
  const h = clave(ahora);
  if (k === h) return 'Hoy';
  if (k === sumar(h, -1)) return 'Ayer';
  for (let i = 2; i <= 6; i++) if (k === sumar(h, -i)) return nombreDia(k);
  const d = deClave(k);
  const op = { day: 'numeric', month: 'short' };
  if (d.getFullYear() !== ahora.getFullYear()) op.year = 'numeric';
  return d.toLocaleDateString('es-ES', op).replace(/\./g, '');
}

export const horaDe = (ts) => new Date(ts).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
export const diaDe = (ts) => clave(new Date(ts));
export { hoy };
