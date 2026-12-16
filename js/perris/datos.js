// Datos y cuentas de Perris. Cada registro es un movimiento:
//   { id, persona, concepto, centimos:entero>0, tipo:'me-deben'|'debo'|'pago',
//     sentido (solo en 'pago'): 'me-pagan'|'pago-yo', fecha:timestamp }
// El dinero se guarda SIEMPRE en céntimos enteros (nunca decimales: 0,1 + 0,2 sería 0,30000000000000004).
// No hay tabla de personas: se agrupan al vuelo por su nombre normalizado.
import { listar, guardar, borrar } from '../db.js';
import { aplicar } from '../adjuntos.js';

const ALMACEN = 'perris';

export const listarMovimientos = () => listar(ALMACEN);

export async function crear({ adjunto = null, ...m }) {
  const mov = { concepto: '', ...m, fecha: m.fecha ?? Date.now() };
  aplicar(mov, adjunto);
  mov.id = await guardar(ALMACEN, mov);
  return mov;
}
export const actualizar = (m) => guardar(ALMACEN, m);
export const quitar = (id) => borrar(ALMACEN, id);
export const restaurar = (m) => guardar(ALMACEN, m);            // mismo id: lo vuelve a crear

// ---------- Nombres ----------

export const limpiarNombre = (s) => s.trim().replace(/\s+/g, ' ');

/** "Pablo" = "pablo " = "PÁBLO". La ñ se conserva (Nuño ≠ Nuno). */
export const clavePersona = (s) =>
  limpiarNombre(s).normalize('NFC').toLowerCase().replace(/ñ/g, '\u0001').normalize('NFD').replace(/\p{M}/gu, '');

// ---------- Dinero ----------

const EUR = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' });
const EUR_FIRMADO = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', signDisplay: 'exceptZero' });
const EUR_ENTERO = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });

/** 2350 → "23,50 €". */
export const eur = (c) => EUR.format(c / 100);
/** 2350 → "+23,50 €"; -800 → "-8,00 €"; 0 → "0,00 €". */
export const eurFirmado = (c) => EUR_FIRMADO.format(c / 100);
/** Para textos: 1500 → "15 €", 850 → "8,50 €". */
export const eurCorto = (c) => (c % 100 === 0 ? EUR_ENTERO.format(c / 100) : EUR.format(c / 100));
/** Para rellenar un campo: 2350 → "23,50", 1500 → "15". */
export const aTexto = (c) => `${Math.floor(c / 100)}${c % 100 ? ',' + String(c % 100).padStart(2, '0') : ''}`;

const MAX_CENTIMOS = 99_999_999_99;                              // 99.999.999,99 €

/**
 * Lee lo que escribe el usuario ("23,50", "23.5", "1.234,56", "12 €") y lo pasa a céntimos con
 * aritmética de enteros. Devuelve { centimos } o { error }.
 * Un solo separador = decimal; con coma y punto, el último es el decimal; "1.234.567" = miles.
 */
export function parseCentimos(texto) {
  const t = String(texto).replace(/[\s€]/g, '');
  if (!t) return { error: 'Escribe una cantidad' };
  if (!/^[\d.,]+$/.test(t)) return { error: 'Usa solo números (coma o punto para los céntimos)' };
  const separadores = t.match(/[.,]/g) ?? [];
  const ambos = t.includes(',') && t.includes('.');
  let entera = t, decimal = '';
  if (separadores.length) {
    const ult = Math.max(t.lastIndexOf(','), t.lastIndexOf('.'));
    const miles = /^[1-9]\d{0,2}\.\d{3}$/.test(t);             // «1.234» en España son miles
    if (ambos || (separadores.length === 1 && !miles)) {
      entera = t.slice(0, ult);
      decimal = t.slice(ult + 1);
    } else if (!miles && !/^\d{1,3}([.,]\d{3})+$/.test(t)) {
      return { error: 'Cantidad no válida' };
    }
  }
  entera = entera.replace(/[.,]/g, '');
  if (decimal.length > 2) return { error: 'Máximo 2 decimales (por ejemplo 12,50)' };
  if (!entera && !decimal) return { error: 'Escribe una cantidad' };
  if (entera.length > 9) return { error: 'La cantidad es demasiado grande' };
  const centimos = Number(entera || '0') * 100 + Number(decimal.padEnd(2, '0') || '0');
  if (centimos <= 0) return { error: 'La cantidad debe ser mayor que 0' };
  if (centimos > MAX_CENTIMOS) return { error: 'La cantidad es demasiado grande' };
  return { centimos };
}

// ---------- Cuentas ----------

/** Cuánto cambia el saldo (positivo = me debe) con este movimiento. */
export function delta(m) {
  if (m.tipo === 'me-deben') return m.centimos;
  if (m.tipo === 'debo') return -m.centimos;
  return m.sentido === 'me-pagan' ? -m.centimos : m.centimos;    // pago
}

/** La grafía que más se ha usado ("Pablo" si hay "Pablo", "Pablo", "pablo"); en empate, la más antigua. */
function nombreMasUsado(movs) {
  const cuenta = new Map();
  for (const m of [...movs].reverse()) {                          // del más antiguo al más reciente
    const n = limpiarNombre(m.persona);
    cuenta.set(n, (cuenta.get(n) ?? 0) + 1);
  }
  let mejor = '', veces = 0;
  for (const [n, c] of cuenta) if (c > veces) { mejor = n; veces = c; }   // Map conserva el orden de inserción
  return mejor;
}

/** Agrupa los movimientos por persona: [{ clave, nombre, saldo, movs (el más reciente primero) }]. */
export function personas(movs) {
  const mapa = new Map();
  for (const m of movs) {
    const k = clavePersona(m.persona ?? '');
    if (!k) continue;
    let p = mapa.get(k);
    if (!p) mapa.set(k, (p = { clave: k, nombre: '', saldo: 0, movs: [] }));
    p.saldo += delta(m);
    p.movs.push(m);
  }
  for (const p of mapa.values()) {
    p.movs.sort((a, b) => b.fecha - a.fecha || b.id - a.id);
    p.nombre = nombreMasUsado(p.movs);
  }
  return [...mapa.values()];
}

/** Lo que aparece en gris en la tarjeta: el concepto del último movimiento. */
export const ultimoConcepto = (p) => p.movs[0].concepto || (p.movs[0].tipo === 'pago' ? 'Pago' : 'Sin concepto');

export function totales(lista) {
  let teDeben = 0, debes = 0;
  for (const p of lista) { if (p.saldo > 0) teDeben += p.saldo; else debes -= p.saldo; }
  return { teDeben, debes, balance: teDeben - debes };
}

/** Sentido que tiene un pago según el saldo actual (null si está en paz). */
export const sentidoPago = (saldo) => (saldo > 0 ? 'me-pagan' : saldo < 0 ? 'pago-yo' : null);

/** Texto para mandar por WhatsApp: "Pablo, me debes 23,50 €: cena (15 €), gasolina (8,50 €)". */
export function textoResumen(p) {
  if (p.saldo === 0) return `${p.nombre} y yo estamos en paz.`;
  const meDeben = p.saldo > 0;
  const pendiente = Math.abs(p.saldo);
  const items = p.movs.filter((m) => m.tipo === (meDeben ? 'me-deben' : 'debo'))
    .sort((a, b) => a.fecha - b.fecha || a.id - b.id);
  const lista = items.map((m) => (m.concepto ? `${m.concepto} (${eurCorto(m.centimos)})` : eurCorto(m.centimos))).join(', ');
  let t = meDeben ? `${p.nombre}, me debes ${eurCorto(pendiente)}` : `Le debo a ${p.nombre} ${eurCorto(pendiente)}`;
  if (lista) t += `: ${lista}`;
  const suma = items.reduce((s, m) => s + m.centimos, 0);
  if (suma > pendiente) t += ` (ya descontados ${eurCorto(suma - pendiente)})`;
  return t;
}
