// Avisos con notificación de la propia app. El servidor (carpeta `servidor/`) manda el push a la hora;
// aquí solo se le iguala la lista: cada recordatorio pendiente y futuro, programado; el resto, borrado.
// El «código de activación» (servidor#token) lo escribe el usuario una vez: no está en el repositorio.
import { listar } from './db.js';

const CLAVE = 'avisos';
const CADUCA = 24 * 3600 * 1000;

const leer = () => { try { return JSON.parse(localStorage.getItem(CLAVE)); } catch { return null; } };
const escribir = (c) => localStorage.setItem(CLAVE, JSON.stringify(c));

export const soportados = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
export const activos = () => Boolean(leer()) && soportados() && Notification.permission === 'granted';

/** "avisos.ejemplo.com#token" → { url, token } o null. Solo https (salvo localhost, para probar). */
export function leerCodigo(codigo) {
  const [base, token, sobra] = String(codigo).trim().split('#');
  if (!base || !token || sobra !== undefined) return null;
  try {
    const url = new URL(base.includes('://') ? base : `https://${base}`);
    if (url.protocol !== 'https:' && url.hostname !== 'localhost') return null;
    return { url: url.origin, token: token.trim() };
  } catch { return null; }
}

async function pedir(cfg, metodo, ruta, cuerpo) {
  const r = await fetch(cfg.url + ruta, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', 'X-Token': cfg.token },
    body: cuerpo && JSON.stringify(cuerpo),
    signal: AbortSignal.timeout(10000),
  });
  if (!r.ok) throw Object.assign(new Error(`El servidor responde ${r.status}`), { estado: r.status });
  return r.json();
}

const aBytes = (b64url) => Uint8Array.from(atob(b64url.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

/** Hay que llamarla desde un toque: iOS solo pide permiso así y con la app en la pantalla de inicio. */
export async function activar(codigo) {
  const cfg = leerCodigo(codigo);
  if (!cfg) throw new Error('Ese código no es válido');
  if ((await Notification.requestPermission()) !== 'granted') throw new Error('No has dado permiso para notificaciones');
  const respuesta = await fetch(`${cfg.url}/clave`, { signal: AbortSignal.timeout(10000) });
  const { publica } = await respuesta.json();
  const registro = await navigator.serviceWorker.ready;
  await (await registro.pushManager.getSubscription())?.unsubscribe();
  const suscripcion = await registro.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: aBytes(publica) });
  try {
    await pedir(cfg, 'POST', '/suscribir', suscripcion.toJSON());
  } catch (e) {
    throw e.estado === 401 ? new Error('Código incorrecto') : e;
  }
  escribir({ ...cfg, programados: {} });
  await sincronizar();
}

export async function desactivar() {
  const cfg = leer();
  localStorage.removeItem(CLAVE);
  if (!cfg) return;
  for (const id of Object.keys(cfg.programados)) await pedir(cfg, 'DELETE', `/programar/${id}`).catch(() => {});
  const registro = await navigator.serviceWorker.ready;
  await (await registro.pushManager.getSubscription())?.unsubscribe();
}

async function igualar() {
  const cfg = leer();
  if (!cfg) return;
  const ahora = Date.now();
  const pendientes = new Map();
  for (const r of await listar('recordatorios')) {
    if (r.hecho) continue;
    const hora = new Date(r.cuando).getTime();                  // sin zona = hora local del iPhone
    if (hora > ahora - CADUCA) pendientes.set(r.uid ?? `${r.creado}-${r.id}`, { titulo: r.texto, hora });   // uid: el mismo aviso en todos los dispositivos
  }
  const guardar = () => { if (leer()) escribir(cfg); };
  for (const [id, { titulo, hora }] of pendientes) {
    const firma = `${hora}|${titulo}`;
    // Los que ya han pasado no se tocan: el servidor puede estar a punto de avisarlos
    if (cfg.programados[id] === firma || hora <= ahora) continue;
    await pedir(cfg, 'POST', '/programar', { id, titulo, cuando: new Date(hora).toISOString() });
    cfg.programados[id] = firma;
    guardar();
  }
  for (const id of Object.keys(cfg.programados)) {
    if (pendientes.has(id)) continue;                           // borrados y hechos: fuera del servidor
    await pedir(cfg, 'DELETE', `/programar/${id}`);
    delete cfg.programados[id];
    guardar();
  }
}

let cola = Promise.resolve();
/** Iguala el servidor con los recordatorios. Sin conexión no pasa nada: se reintenta la próxima vez. */
export function sincronizar() {
  cola = cola.then(igualar).catch((e) => console.warn('Avisos sin sincronizar:', e.message));
  return cola;
}

/** Al abrir la app: iOS puede cambiar la suscripción, así que se vuelve a mandar. */
export async function renovar() {
  if (!activos()) return;
  try {
    const suscripcion = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
    if (suscripcion) await pedir(leer(), 'POST', '/suscribir', suscripcion.toJSON());
  } catch (e) { console.warn('No se pudo renovar la suscripción:', e.message); }
  await sincronizar();
}
