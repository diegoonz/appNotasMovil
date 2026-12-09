// Utilidades de fechas. Un día se identifica con la clave 'YYYY-MM-DD' (hora local del iPhone).
const pad = (n) => String(n).padStart(2, '0');
const mayus = (t) => t.charAt(0).toUpperCase() + t.slice(1);

export const clave = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const deClave = (k) => { const [a, m, d] = k.split('-').map(Number); return new Date(a, m - 1, d); };
export const hoy = () => clave(new Date());

export function sumar(k, dias) {
  const d = deClave(k);
  d.setDate(d.getDate() + dias);
  return clave(d);
}

/** Lunes de la semana a la que pertenece el día k. */
export function lunesDe(k) {
  const d = deClave(k);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return clave(d);
}

export const nombreDia = (k) => mayus(deClave(k).toLocaleDateString('es-ES', { weekday: 'long' }));
export const nombreDiaCorto = (k) => mayus(deClave(k).toLocaleDateString('es-ES', { weekday: 'short' }).replace('.', ''));
export const numeroDia = (k) => deClave(k).getDate();
export const diaMes = (k) => deClave(k).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' });
export const mesAnio = (k) => mayus(deClave(k).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }));

/** 'Hoy', 'Mañana', 'Ayer' o null. */
export function relativa(k) {
  const h = hoy();
  if (k === h) return 'Hoy';
  if (k === sumar(h, 1)) return 'Mañana';
  if (k === sumar(h, -1)) return 'Ayer';
  return null;
}

/** "9 – 15 de diciembre" para la semana que empieza el lunes k. */
export function rangoSemana(lunes) {
  const fin = sumar(lunes, 6);
  const a = deClave(lunes), b = deClave(fin);
  const mesB = b.toLocaleDateString('es-ES', { month: 'long' });
  if (a.getMonth() === b.getMonth()) return `${a.getDate()} – ${b.getDate()} de ${mesB}`;
  return `${a.getDate()} ${a.toLocaleDateString('es-ES', { month: 'short' }).replace('.', '')} – ${b.getDate()} ${b.toLocaleDateString('es-ES', { month: 'short' }).replace('.', '')}`;
}
