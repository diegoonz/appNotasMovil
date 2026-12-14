// Contraseñas CIFRADAS. Contraseña maestra → PBKDF2 (SHA-256, 310000, sal aleatoria) → AES-GCM 256.
//   claves_meta { id:'maestra', sal, iteraciones, iv, control }   (control: texto conocido cifrado)
//   claves      { id, iv, datos }                                  datos = {servicio,usuario,clave,notas} cifrado
// Nada en claro en la base de datos ni en localStorage. Sin la maestra no hay forma de recuperarlas.
import { listar, guardar, borrar } from '../db.js';

const ITERACIONES = 310000;
const CONTROL = 'appNotasMovil';

async function derivar(maestra, sal, iteraciones) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(maestra.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: iteraciones },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);      // no exportable
}

async function cifrar(clave, valor) {
  const iv = crypto.getRandomValues(new Uint8Array(12));                        // nuevo en cada cifrado
  const datos = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, clave, new TextEncoder().encode(JSON.stringify(valor)));
  return { iv, datos: new Uint8Array(datos) };
}

const descifrar = async (clave, { iv, datos }) =>
  JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, clave, datos)));

const meta = async () => (await listar('claves_meta')).find((m) => m.id === 'maestra');

export const hayMaestra = async () => Boolean(await meta());

// Lo que viene de una copia de seguridad no es de fiar: se comprueba la forma antes de guardarlo
const bytes = (v, min, max = min) => v instanceof Uint8Array && v.length >= min && v.length <= max;
export const metaValida = (m) => Boolean(m) && bytes(m.sal, 16) && bytes(m.iv, 12) && bytes(m.control, 17, 200)
  && Number.isInteger(m.iteraciones) && m.iteraciones >= 100000 && m.iteraciones <= 2000000;
export const registroValido = (r) => bytes(r.iv, 12) && bytes(r.datos, 17, 100000);

export async function crearMaestra(maestra) {
  if (await meta()) throw new Error('Ya hay una contraseña maestra');
  const sal = crypto.getRandomValues(new Uint8Array(16));
  const clave = await derivar(maestra, sal, ITERACIONES);
  const control = await cifrar(clave, CONTROL);
  await guardar('claves_meta', { id: 'maestra', sal, iteraciones: ITERACIONES, iv: control.iv, control: control.datos });
  return clave;
}

/** Devuelve la clave AES, o null si la maestra no es correcta. */
export const desbloquear = async (maestra) => comprobar(await meta(), maestra);

/** Clave AES si `maestra` abre esos datos; null si no. */
export async function comprobar(m, maestra) {
  const clave = await derivar(maestra, m.sal, m.iteraciones);
  try {
    return (await descifrar(clave, { iv: m.iv, datos: m.control })) === CONTROL ? clave : null;
  } catch { return null; }                                                      // AES-GCM rechaza la clave mala
}

export async function listarEntradas(clave) {
  const lista = [];
  for (const r of await listar('claves')) {
    try {
      const e = await descifrar(clave, r);
      if (typeof e?.servicio !== 'string') continue;
      lista.push({ ...e, id: r.id });
    } catch (err) { console.warn('Entrada ilegible, se omite', r.id, err.name); }      // una mala no tapa las demás
  }
  return lista.sort((a, b) => a.servicio.localeCompare(b.servicio, 'es', { sensitivity: 'base' }));
}

export async function guardarEntrada(clave, { id, servicio, usuario, password, notas }) {
  const registro = await cifrar(clave, { servicio, usuario, password, notas });
  if (id !== undefined) registro.id = id;
  return guardar('claves', registro);
}

/** Devuelve el registro cifrado tal cual, para poder deshacer sin tener nada en claro. */
export async function quitarEntrada(id) {
  const registro = (await listar('claves')).find((r) => r.id === id);
  await borrar('claves', id);
  return () => guardar('claves', registro);
}

/** "servicio: usuario / contraseña", una por línea. */
export function leerTexto(texto) {
  const buenas = [], malas = [];
  for (const linea of texto.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)) {
    const m = linea.match(/^(.+?):\s+(.+?)\s+\/\s+(.+)$/) ?? linea.match(/^([^:]+):\s*([^/]+?)\s*\/\s*(.+)$/);
    if (m) buenas.push({ servicio: m[1].trim(), usuario: m[2].trim(), password: m[3], notas: '' });
    else malas.push(linea);
  }
  return { buenas, malas };
}

export async function importarTexto(clave, texto) {
  const { buenas, malas } = leerTexto(texto);
  const huella = (e) => JSON.stringify([e.servicio.toLowerCase(), e.usuario, e.password]);
  const vistas = new Set((await listarEntradas(clave)).map(huella));
  let guardadas = 0;
  for (const e of buenas) {
    if (vistas.has(huella(e))) continue;
    vistas.add(huella(e));
    await guardarEntrada(clave, e);
    guardadas++;
  }
  return { guardadas, repetidas: buenas.length - guardadas, sinFormato: malas.length };
}
