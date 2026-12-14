// Lectura de los 4 orígenes de «Importar». Funciones puras: no tocan la base de datos ni la pantalla.
import { parseCentimos, limpiarNombre } from '../perris/datos.js';
import { cuandoDe } from '../recordatorios/datos.js';

// ---------- Chat de WhatsApp («Exportar chat», sin archivos) ----------

// "12/3/26, 9:05 - Ana: hola"  ·  "[12/03/2026, 21:05:33] Ana: hola"  ·  con "a. m." / "p. m."
const CABECERA = /^[‎‏\s]*\[?(\d{1,2})\/(\d{1,2})\/(\d{2,4}),?\s+(\d{1,2}):(\d{2})(?::\d{2})?(?:\s*([ap])\.?\s?m\.?)?(?:\]\s*|\s+-\s+)(.*)$/i;
const SIN_CONTENIDO = /^‎?\s*(<(multimedia|archivo) omitid[oa]>|<media omitted>|(imagen|video|vídeo|audio|sticker|gif|documento) omitid[oa]|se eliminó este mensaje\.?|eliminaste este mensaje\.?)$/i;

export function leerWhatsApp(texto) {
  const mensajes = [];
  let actual = null;
  for (const linea of texto.split(/\r?\n/)) {
    const m = linea.match(CABECERA);
    if (!m) { if (actual) actual.texto += `\n${linea}`; continue; }   // mensaje de varias líneas
    actual = null;
    const [, d, mes, a, h, min, ap, resto] = m;
    const autor = resto.match(/^([^:]{1,80}?):\s?(.*)$/);
    if (!autor) continue;                                             // avisos del sistema
    let hora = Number(h);
    if (ap) hora = (hora % 12) + (ap.toLowerCase() === 'p' ? 12 : 0);
    const fecha = new Date(a.length === 2 ? 2000 + Number(a) : Number(a), mes - 1, Number(d), hora, Number(min));
    if (fecha.getDate() !== Number(d) || fecha.getMonth() !== mes - 1) continue;
    actual = { fecha: fecha.getTime(), autor: autor[1].replace(/[‎‏]/g, '').trim(), texto: autor[2] };
    mensajes.push(actual);
  }
  return mensajes
    .map((x) => ({ ...x, texto: x.texto.replace(/‎?<Se editó este mensaje\.?>/gi, '').replace(/[‎‏]/g, '').trim() }))
    .filter((x) => x.texto && !SIN_CONTENIDO.test(x.texto));
}

/** Saca el .txt de un .zip (sin librerías: índice del zip + DecompressionStream). */
export async function textoDeZip(buffer) {
  const v = new DataView(buffer);
  let fin = -1;
  for (let i = buffer.byteLength - 22; i >= Math.max(0, buffer.byteLength - 65557); i--) {
    if (v.getUint32(i, true) === 0x06054b50) { fin = i; break; }
  }
  if (fin < 0) throw new Error('No es un zip');
  const entradas = [];
  let p = v.getUint32(fin + 16, true);
  for (let n = v.getUint16(fin + 10, true); n > 0 && v.getUint32(p, true) === 0x02014b50; n--) {
    const largoNombre = v.getUint16(p + 28, true);
    entradas.push({
      nombre: new TextDecoder().decode(new Uint8Array(buffer, p + 46, largoNombre)),
      metodo: v.getUint16(p + 10, true),
      tamano: v.getUint32(p + 20, true),
      local: v.getUint32(p + 42, true),
    });
    p += 46 + largoNombre + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  const txts = entradas.filter((e) => /\.txt$/i.test(e.nombre));
  const e = txts.find((x) => /chat/i.test(x.nombre)) ?? txts[0];
  if (!e) throw new Error('El zip no tiene ningún .txt');
  const inicio = e.local + 30 + v.getUint16(e.local + 26, true) + v.getUint16(e.local + 28, true);
  const datos = new Uint8Array(buffer, inicio, e.tamano);
  if (e.metodo === 0) return new TextDecoder().decode(datos);
  if (e.metodo !== 8) throw new Error('Compresión no admitida');
  return new Response(new Blob([datos]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
}

// ---------- Recordatorios de Apple (JSON que copia el Atajo «Exportar recordatorios») ----------

/** Admite una lista JSON o varios objetos seguidos (uno por línea, como salen de «Repetir con cada»). */
function objetos(texto) {
  try { return [JSON.parse(texto)].flat(); } catch { /* se buscan los objetos uno a uno */ }
  const lista = [];
  let nivel = 0, inicio = 0, enCadena = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (enCadena) {
      if (c === '\\') i++; else if (c === '"') enCadena = false;
    } else if (c === '"') enCadena = true;
    else if (c === '{') { if (nivel++ === 0) inicio = i; }
    else if (c === '}' && nivel > 0 && --nivel === 0) {
      try { lista.push(JSON.parse(texto.slice(inicio, i + 1))); } catch { /* objeto roto: se ignora */ }
    }
  }
  return lista;
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** "2026-12-10 09:00", ISO con zona, "10/12/2026, 9:00" o "10 dic 2026, 9:00" → 'YYYY-MM-DDTHH:MM' o null. */
export function leerFecha(valor) {
  const t = String(valor ?? '').trim();
  if (!t) return null;
  if (/(Z|[+-]\d\d:?\d\d)$/.test(t) && /^\d{4}-/.test(t)) {
    const d = new Date(t);
    return Number.isNaN(d.getTime()) ? null : cuandoDe(d);
  }
  let a, mes, dia;
  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) [, a, mes, dia] = m;
  else if ((m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/))) [, dia, mes, a] = m;
  else if ((m = t.match(/^(\d{1,2}) (?:de )?([a-zé]{3})[a-zé]*\.? (?:de )?(\d{4})/i))) {
    [, dia, , a] = m;
    mes = MESES.indexOf(m[2].toLowerCase()) + 1;
  } else return null;
  const hora = t.slice(m[0].length).match(/(\d{1,2}):(\d{2})/);
  const d = new Date(Number(a) < 100 ? 2000 + Number(a) : Number(a), mes - 1, dia, hora ? hora[1] : 9, hora ? hora[2] : 0);
  return d.getMonth() === mes - 1 ? cuandoDe(d) : null;
}

export function leerRecordatorios(texto) {
  return objetos(texto.trim()).map((o) => {
    if (!o || typeof o !== 'object') return null;
    const titulo = String(o.titulo ?? o.title ?? '').trim();
    if (!titulo) return null;
    const notas = String(o.notas ?? '').trim();
    return {
      texto: notas ? `${titulo} — ${notas}` : titulo,
      cuando: leerFecha(o.fecha),
      hecho: o.completado === true || /^(true|s[ií]|yes|1)$/i.test(String(o.completado ?? '')),
    };
  }).filter(Boolean);
}

// ---------- Perris: texto libre («Pablo 15 cena») ----------

export function leerPerris(texto) {
  return texto.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((linea) => {
    let t = linea.replace(/^[-•*]\s*/, '');
    let tipo = 'me-deben';
    if (/^(le\s+)?debo(\s+a)?\s+/i.test(t)) { tipo = 'debo'; t = t.replace(/^(le\s+)?debo(\s+a)?\s+/i, ''); }
    t = t.replace(/\s+me\s+debe\b/i, '');
    const m = t.match(/(^|\s)(-)?\s?€?(\d[\d.,]*)\s?(€|euros?\b)?(?=\s|$)/i);
    if (!m) return { linea, persona: t, concepto: '', cantidad: '', tipo };
    if (m[2]) tipo = 'debo';
    let persona = t.slice(0, m.index).trim();
    let concepto = t.slice(m.index + m[0].length).trim().replace(/^(de|por)\s+/i, '');
    const antes = concepto.match(/^a\s+(\S+)\s*(.*)$/i);              // "debo 8 a Luis pizza"
    if (!persona && antes) { persona = antes[1]; concepto = antes[2]; }
    return { linea, persona: limpiarNombre(persona.replace(/[:,-]+$/, '')), concepto, cantidad: m[3].replace(/[.,]$/, ''), tipo };
  });
}

export const centimosDe = (cantidad) => parseCentimos(cantidad).centimos ?? null;

// ---------- Notas sueltas ----------

/** Cada bloque separado por una línea en blanco es una nota. */
export const leerNotas = (texto) => texto.split(/\r?\n[ \t]*\r?\n/).map((b) => b.trim()).filter(Boolean);
