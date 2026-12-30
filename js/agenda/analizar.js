// Convierte el texto que apuntas en la Agenda en apuntes de tres tipos:
//
//   hora    → empieza por una hora ("11 - 11,30 -> Terminar examen", "17h pelu", "14 pelu", "14 -> x",
//             "Jugar (12-12,30)"). Va arriba del todo, en rojo, porque son lo que tiene que pasar a una hora fija.
//             También son «hora» los pasos numerados ("1) …", "2. …", "I) …", "ii) …"): se quedan pegados
//             a la última hora que hayas escrito (heredan su hora y llevan `paso: '1)'`), porque suelen ser
//             lo que vas a hacer dentro de ese tramo.
//   suelta  → solo las líneas SIN hora y SIN número ("-Hacer comida"). Van juntas en «Para hacer».
//   lista   → un bloque que empieza por «Lista de tareas:». Los números (1), 2.) son tareas y los
//             guiones que van debajo son detalles de esa tarea. Cada lista va en su propio botón.
//
// Las líneas vacías cierran una lista. Nada de esto cambia el texto que escribes, solo cómo se muestra.

const CABECERA_LISTA = /^\s*lista de tareas\s*:?\s*(.*)$/i;
const NUMERO = /^\s*\d+\s*[.)]\s*(.*)$/;
const GUION = /^\s*[-•*]+\s*(.*)$/;
// «h» de hora: solo cuenta si no va pegada a una letra (así «17 Hacer» no pierde la H de «Hacer»)
const H = '(?:h(?![a-záéíóúüñ]))?';
// Hora suelta al principio: "11 - 11,30 ->", "17h", "9:30 -", "10,15 h", "14 pelu"
const RANGO = new RegExp(
  `^\\s*(\\d{1,2}(?:[:.,]\\d{2})?\\s*${H})(?:\\s*[-–]\\s*(\\d{1,2}(?:[:.,]\\d{2})?\\s*${H}))?\\s*(->|→|[-–]>|[-–:])?\\s*(.*)$`, 'i');
// Paso numerado o con romanos: "1) algo", "2. algo", "1- algo", "II) algo", "i) algo", "III - algo"
const ROMANO = '(?=[ivx])x{0,3}(?:ix|iv|v?i{0,3})';
const PASO = new RegExp(`^\\s*(?:((?:\\d{1,3}|${ROMANO})(?:\\)|\\.-))\\s*|((?:\\d{1,3}|${ROMANO})\\.)\\s+|((?:[1-6]|${ROMANO})\\s?[-–:])\\s+)(.+)$`, 'i');
// Romano sin signo detrás: "II mandar", "ii mandar". Los que son palabras o letras sueltas (v, x, vi…) no cuentan.
const ROMANO_SOLO = /^\s*(I{1,3}|IV|VI{1,3}|IX|i{1,3}|iv|vii|viii)\s+(.+)$/;
// Número sin signo detrás: "1 Terminar". Solo cuenta si forma serie con la línea de al lado (1, 2, 3…)
const NUMERO_SOLO = /^\s*(?:[-•*]+\s*)?(\d{1,2})\s+(\D.*)$/;
// «20 minutos», «8 kg»… no son una hora aunque empiecen por un número
const UNIDAD = /^(?:min(?:utos?)?|horas?|€|euros?|kg|km|veces|d[ií]as?|semanas?|meses|años|%|x)\b/i;
// Hora entre paréntesis: "Jugar con Luca (12-12,30)"
const ENTRE_PARENTESIS = new RegExp(`\\(\\s*(\\d{1,2}(?:[:.,]\\d{2})?\\s*${H}\\s*[-–]\\s*\\d{1,2}(?:[:.,]\\d{2})?\\s*${H})\\s*\\)`, 'i');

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

/** Quita el marcador de paso y dice cuál era: "II) mandar" → { paso: 'II)', resto: 'mandar' }. */
function quitarPaso(linea, enSerie) {
  const m = linea.match(PASO);
  if (m) return { paso: (m[1] ?? m[2] ?? m[3]).replace(/\s/g, ''), resto: m[4] };
  const r = linea.match(ROMANO_SOLO);
  if (r) return { paso: `${r[1]})`, resto: r[2] };
  const n = enSerie && linea.match(NUMERO_SOLO);
  if (n) return { paso: `${n[1]})`, resto: n[2] };
  return { paso: null, resto: linea };
}

/** Qué líneas «1 algo», «2 algo»… van seguidas y suben de uno en uno: son pasos, no cantidades. */
function lineasEnSerie(lineas) {
  const num = lineas.map((l) => Number(l.match(NUMERO_SOLO)?.[1] ?? NaN));
  const serie = new Set();
  for (let i = 0; i < num.length; i++) {
    if (num[i] !== 1) continue;
    let j = i;
    while (num[j + 1] === num[j] + 1) j++;
    if (j > i) for (let k = i; k <= j; k++) serie.add(k);
  }
  return serie;
}

/** Devuelve { hora, texto } si la línea empieza por una hora o la trae entre paréntesis; si no, null. */
function buscarHora(linea) {
  const r = linea.match(RANGO);
  if (r) {
    const tieneRango = Boolean(r[2]);
    const tieneH = /h/i.test(r[1]);
    const tieneMinutos = /[:.,]\d{2}/.test(r[1]);
    const flecha = /->|→|>/.test(r[3] ?? '');
    const n = Number.parseInt(r[1], 10);
    // «14 pelu»: una hora pelada cuenta si es de las que se usan para quedar (7–23) y no es una cantidad
    const pelada = n >= 7 && n <= 23 && r[4].trim() !== '' && !UNIDAD.test(r[4].trim());
    // «3 bots» no es una hora; «11 - 11,30 ->», «17h», «10:30», «14 ->» o «14 pelu» sí
    if (tieneRango || tieneH || tieneMinutos || flecha || pelada) {
      const hora = formatearHora(r[1], r[2]);
      const texto = limpiar(r[4]);
      if (hora && texto) return { hora, texto };
    }
  }
  const p = linea.match(ENTRE_PARENTESIS);
  if (p) {
    const hora = formatearHora(...p[1].split(/[-–]/));
    const texto = limpiar(linea.replace(p[0], ''));
    if (hora && texto) return { hora, texto };
  }
  return null;
}

/**
 * Una línea suelta: con hora → «hora»; con número o romano → «hora» pegada a la última hora (o sin hora si
 * aún no hay ninguna); sin ninguna de las dos cosas → «suelta» (Para hacer).
 */
function analizarLinea(lineaCruda, ultimaHora, enSerie) {
  const linea = lineaCruda.replace(/^\s*[-•*]+\s*/, '');      // "-17h pelu" es "17h pelu"
  const { paso, resto } = quitarPaso(linea, enSerie);
  if (paso) {
    const h = buscarHora(resto);
    if (h) return { tipo: 'hora', hora: h.hora, texto: h.texto, paso };            // «1) 15-16 hacer…»: trae la suya
    const texto = limpiar(resto);
    return texto ? { tipo: 'hora', hora: ultimaHora ?? '', texto, paso, heredada: Boolean(ultimaHora) } : null;
  }
  const h = buscarHora(linea);
  if (h) return { tipo: 'hora', ...h };
  const texto = limpiar(linea);
  return texto ? { tipo: 'suelta', texto } : null;
}

/**
 * Texto → lista de apuntes { tipo, texto, hora?, items? }, en el mismo orden en que se escribieron.
 * `horaPrevia`: la última hora ya guardada ese día, para que unos pasos escritos después se peguen a ella.
 * @returns {Array<object>}
 */
export function analizar(texto, horaPrevia = null) {
  const salida = [];
  let lista = null;                              // la lista que se está leyendo (o null)
  let ultimaHora = horaPrevia;                         // la hora del último apunte con hora (para los pasos 1), 2)…)
  const lineas = String(texto ?? '').split(/\r?\n/);
  const serie = lineasEnSerie(lineas);
  for (const [i, crudo] of lineas.entries()) {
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
    const a = analizarLinea(linea, ultimaHora, serie.has(i));
    if (a) {
      if (a.tipo === 'hora' && a.hora && !a.heredada) ultimaHora = a.hora;
      salida.push(a);
    }
  }
  return salida.filter((x) => x.tipo !== 'lista' || x.items.length);
}

/** Tipo de un apunte guardado (los antiguos, sin `tipo`, son «hora» si tienen hora y «suelta» si no). */
export const tipoDe = (r) => r.tipo ?? (r.hora ? 'hora' : 'suelta');
