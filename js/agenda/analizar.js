// Convierte el texto que apuntas en la Agenda en apuntes de tres tipos:
//
//   hora    → empieza por una hora ("11 - 11,30 -> Terminar examen", "17h pelu", "Jugar (12-12,30)").
//             Va arriba del todo, en rojo, porque son lo que tiene que pasar a una hora fija.
//   suelta  → cualquier otra línea ("-Hacer comida"). Van juntas en un recuadro, con su propio color.
//   lista   → un bloque que empieza por «Lista de tareas:». Los números (1), 2.) son tareas y los
//             guiones que van debajo son detalles de esa tarea. Cada lista va en su propio botón.
//
// Las líneas vacías cierran una lista. Nada de esto cambia el texto que escribes, solo cómo se muestra.

const CABECERA_LISTA = /^\s*lista de tareas\s*:?\s*(.*)$/i;
const NUMERO = /^\s*\d+\s*[.)]\s*(.*)$/;
const GUION = /^\s*[-•*]+\s*(.*)$/;
// Hora suelta al principio: "11 - 11,30 ->", "17h", "9:30 -", "10,15 h"
const RANGO = /^\s*(\d{1,2}(?:[:.,]\d{2})?\s*h?)(?:\s*[-–]\s*(\d{1,2}(?:[:.,]\d{2})?\s*h?))?\s*(?:->|→|[-–]>|[-–:])?\s*(.*)$/i;
// Hora entre paréntesis: "Jugar con Luca (12-12,30)"
const ENTRE_PARENTESIS = /\(\s*(\d{1,2}(?:[:.,]\d{2})?\s*h?\s*[-–]\s*\d{1,2}(?:[:.,]\d{2})?\s*h?)\s*\)/i;

const dosDigitos = (n) => String(n).padStart(2, '0');

/** "11", "11,30", "9:5h", "17h" → "11:00", "11:30", "17:00"… (solo si la hora parece hora: hay "h", minutos o rango) */
function normalizarTramo(t) {
  const m = t.match(/(\d{1,2})(?:[:.,](\d{2}))?\s*(h?)/i);
  if (!m) return null;
  const h = Number(m[1]);
  if (h > 23) return null;
  return `${dosDigitos(h)}:${m[2] ?? '00'}`;
}

/** Texto de la hora tal como se muestra: "11:00 – 11:30", "17:00". */
function formatearHora(inicio, fin) {
  const a = normalizarTramo(inicio);
  if (!a) return null;
  const b = fin ? normalizarTramo(fin) : null;
  return b ? `${a} – ${b}` : a;
}

/** Minutos del día de una hora de la Agenda ("11:00 – 11:30" → 660). Para ordenar. Sin hora: Infinity. */
export function minutosDe(hora) {
  const m = String(hora ?? '').match(/(\d{1,2})(?::(\d{2}))?/);
  return m ? Number(m[1]) * 60 + Number(m[2] ?? 0) : Infinity;
}

/** Limpia la línea para mostrarla: quita viñetas y numeración, y las flechas "—->" pasan a "→". */
function limpiar(t) {
  return t
    .replace(/^\s*(?:[-•*]+|\d+\s*[.)])\s*/, '')
    .replace(/\s*[—–-]{1,2}>\s*/g, ' → ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Línea suelta: si empieza por hora o trae una entre paréntesis, es un apunte «hora». */
function analizarLinea(lineaCruda) {
  const linea = lineaCruda.replace(/^\s*[-•*]+\s*/, '');      // "-17h pelu" es "17h pelu"
  const r = linea.match(RANGO);
  if (r) {
    const tieneRango = Boolean(r[2]);
    const tieneH = /h/i.test(r[1]);
    const tieneMinutos = /[:.,]\d{2}/.test(r[1]);
    // "3 bots" no es una hora; "11 - 11,30 ->", "17h" o "10:30" sí
    if (tieneRango || tieneH || tieneMinutos) {
      const hora = formatearHora(r[1], r[2]);
      const texto = limpiar(r[3]);
      if (hora && texto) return { tipo: 'hora', hora, texto };
    }
  }
  const p = linea.match(ENTRE_PARENTESIS);
  if (p) {
    const hora = formatearHora(...p[1].split(/[-–]/));
    const texto = limpiar(linea.replace(p[0], ''));
    if (hora && texto) return { tipo: 'hora', hora, texto };
  }
  const texto = limpiar(linea);
  return texto ? { tipo: 'suelta', texto } : null;
}

/**
 * Texto → lista de apuntes { tipo, texto, hora?, items? }, en el mismo orden en que se escribieron.
 * @returns {Array<object>}
 */
export function analizar(texto) {
  const salida = [];
  let lista = null;                              // la lista que se está leyendo (o null)
  for (const crudo of String(texto ?? '').split(/\r?\n/)) {
    const linea = crudo.trim();
    if (!linea) { lista = null; continue; }
    const cabecera = linea.match(CABECERA_LISTA);
    if (cabecera) {
      lista = { tipo: 'lista', texto: 'Lista de tareas', items: [] };
      salida.push(lista);
      if (cabecera[1].trim()) lista.items.push({ texto: limpiar(cabecera[1]), hecho: false, sub: [] });
      continue;
    }
    if (lista) {
      const n = linea.match(NUMERO);
      const g = linea.match(GUION);
      if (n) {
        lista.items.push({ texto: limpiar(n[1]), hecho: false, sub: [] });
      } else if (g && lista.items.length) {
        lista.items[lista.items.length - 1].sub.push(limpiar(g[1]));
      } else {
        lista.items.push({ texto: limpiar(linea), hecho: false, sub: [] });
      }
      continue;
    }
    const a = analizarLinea(linea);
    if (a) salida.push(a);
  }
  return salida.filter((x) => x.tipo !== 'lista' || x.items.length);
}

/** Tipo de un apunte guardado (los antiguos, sin `tipo`, son «hora» si tienen hora y «suelta» si no). */
export const tipoDe = (r) => r.tipo ?? (r.hora ? 'hora' : 'suelta');
