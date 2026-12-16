// Servidor de appNotasMovil: avisos (guarda recordatorios programados y los manda como notificación push
// a la hora) y sincronización entre dispositivos (sync.js). Las claves VAPID se generan solas en el primer
// arranque y no salen de la carpeta de datos.
import { createServer } from 'node:http';
import { createHash, timingSafeEqual } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import webpush from 'web-push';
import { crearSync } from './sync.js';

const TOKEN = process.env.TOKEN ?? '';
// Orígenes que pueden llamar desde el navegador, separados por comas (p. ej. añadir http://localhost:8080 para probar)
const ORIGENES = (process.env.ORIGENES ?? process.env.ORIGEN ?? 'https://diegoonz.github.io').split(',').map((o) => o.trim()).filter(Boolean);
const DATOS = process.env.DATOS ?? './datos';
const PUERTO = Number(process.env.PUERTO ?? 8080);
const ASUNTO = 'https://diegoonz.github.io/appNotasMovil/';
// Solo servicios de push de verdad: así nadie puede hacer que el servidor llame a otras direcciones
const PUSH_PERMITIDO = /(^|\.)(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;
const CADUCA = 24 * 3600 * 1000;

if (TOKEN.length < 16) throw new Error('Falta TOKEN (mínimo 16 caracteres)');
mkdirSync(DATOS, { recursive: true });
const db = new DatabaseSync(`${DATOS}/avisos.db`);
db.exec(`
  CREATE TABLE IF NOT EXISTS ajustes (clave TEXT PRIMARY KEY, valor TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS suscripciones (endpoint TEXT PRIMARY KEY, datos TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS avisos (id TEXT PRIMARY KEY, titulo TEXT NOT NULL, cuando INTEGER NOT NULL);
`);

const ajuste = db.prepare('SELECT valor FROM ajustes WHERE clave = ?').get('vapid');
const vapid = ajuste ? JSON.parse(ajuste.valor) : webpush.generateVAPIDKeys();
if (!ajuste) db.prepare('INSERT INTO ajustes VALUES (?, ?)').run('vapid', JSON.stringify(vapid));
webpush.setVapidDetails(ASUNTO, vapid.publicKey, vapid.privateKey);

const sync = crearSync(db, DATOS, { cuotaMb: Number(process.env.CUOTA_MB ?? 2048) });

const resumen = (t) => createHash('sha256').update(t).digest();
const tokenBueno = (t) => timingSafeEqual(resumen(String(t ?? '')), resumen(TOKEN));

async function cuerpo(req, maximo = 8192) {
  const trozos = [];
  let tam = 0;
  for await (const trozo of req) {
    tam += trozo.length;
    if (tam > maximo) throw Object.assign(new Error('demasiado grande'), { codigo: 413 });
    trozos.push(trozo);
  }
  return JSON.parse(Buffer.concat(trozos).toString('utf8'));
}

const RE_ID = /^[\w.-]{1,64}$/;

async function atender(req, res) {
  const origen = req.headers.origin;
  const responder = (codigo, datos) => {
    res.writeHead(codigo, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(datos === undefined ? '' : JSON.stringify(datos));
  };
  if (origen && !ORIGENES.includes(origen)) return responder(403, { error: 'origen no permitido' });
  if (origen) {
    res.setHeader('Access-Control-Allow-Origin', origen);
    res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, POST, PUT, DELETE');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Token');
    res.setHeader('Vary', 'Origin');
  }
  if (req.method === 'OPTIONS') return responder(204);
  const ruta = new URL(req.url, 'http://x').pathname;

  if (req.method === 'GET' && ruta === '/salud') return responder(200, { ok: true });
  if (req.method === 'GET' && ruta === '/clave') return responder(200, { publica: vapid.publicKey });   // es pública
  if (!tokenBueno(req.headers['x-token'])) return responder(401, { error: 'token incorrecto' });
  if (ruta.startsWith('/sync/') && await sync.atender(req, res, ruta, responder, cuerpo)) return;

  if (req.method === 'POST' && ruta === '/suscribir') {
    const s = await cuerpo(req);
    const url = new URL(s.endpoint);
    if (url.protocol !== 'https:' || !PUSH_PERMITIDO.test(url.hostname) || !s.keys?.p256dh || !s.keys?.auth) {
      return responder(400, { error: 'suscripción no válida' });
    }
    db.prepare('INSERT OR REPLACE INTO suscripciones VALUES (?, ?)').run(s.endpoint, JSON.stringify({ endpoint: s.endpoint, keys: s.keys }));
    return responder(201, { ok: true });
  }
  if (req.method === 'POST' && ruta === '/programar') {
    const { id, titulo, cuando } = await cuerpo(req);
    const hora = Date.parse(cuando);
    if (!RE_ID.test(id ?? '') || typeof titulo !== 'string' || !titulo.trim() || Number.isNaN(hora)) {
      return responder(400, { error: 'aviso no válido' });
    }
    db.prepare('INSERT OR REPLACE INTO avisos VALUES (?, ?, ?)').run(id, titulo.slice(0, 500), hora);
    return responder(201, { ok: true });
  }
  if (req.method === 'DELETE' && ruta.startsWith('/programar/')) {
    db.prepare('DELETE FROM avisos WHERE id = ?').run(decodeURIComponent(ruta.slice('/programar/'.length)));
    return responder(200, { ok: true });
  }
  return responder(404, { error: 'no existe' });
}

createServer((req, res) => {
  atender(req, res).catch((e) => {
    console.warn('petición mala:', e.message);
    if (!res.headersSent) res.writeHead(e.codigo ?? 400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: e.message }));
  });
}).listen(PUERTO, () => console.log(`avisos escuchando en ${PUERTO}`));

async function enviar() {
  const ahora = Date.now();
  db.prepare('DELETE FROM avisos WHERE cuando < ?').run(ahora - CADUCA);
  const toca = db.prepare('SELECT * FROM avisos WHERE cuando <= ?').all(ahora);
  if (!toca.length) return;
  const subs = db.prepare('SELECT * FROM suscripciones').all();
  for (const a of toca) {
    let entregado = false;
    for (const s of subs) {
      try {
        await webpush.sendNotification(JSON.parse(s.datos), JSON.stringify({ id: a.id, titulo: a.titulo, cuando: a.cuando }),
          { TTL: 3600, urgency: 'high', timeout: 10000 });
        entregado = true;
      } catch (e) {
        if (e.statusCode === 404 || e.statusCode === 410) db.prepare('DELETE FROM suscripciones WHERE endpoint = ?').run(s.endpoint);
        else console.warn('fallo al enviar:', e.statusCode ?? e.message);
      }
    }
    // Si no ha llegado a nadie se reintenta en el siguiente minuto (hasta que caduque)
    if (entregado) { db.prepare('DELETE FROM avisos WHERE id = ? AND cuando = ?').run(a.id, a.cuando); console.log('aviso enviado', a.id); }
  }
}

// Cada minuto, justo al empezar el minuto
function programarVuelta() {
  setTimeout(() => enviar().catch((e) => console.error(e)).finally(() => { sync.copiaDiaria(); programarVuelta(); }), 60000 - (Date.now() % 60000) + 500);
}
programarVuelta();
