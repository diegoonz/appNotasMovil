// Sincronización de appNotasMovil entre dispositivos. Cada registro se guarda entero (JSON) con su uid;
// si llega el mismo uid dos veces, gana el `mod` más alto. Cada cambio aceptado recibe un número `seq`
// creciente: un dispositivo pide «lo que haya desde el seq N» y así nunca se salta nada.
// Fotos y archivos van aparte en /datos/blobs/<sha256>, comprobando que el nombre es la huella del contenido.
import { createHash } from 'node:crypto';
import { mkdirSync, existsSync, statSync, readdirSync, unlinkSync, createReadStream, renameSync, writeFileSync } from 'node:fs';

const ALMACENES = new Set(['agenda', 'notas', 'recordatorios', 'perris', 'compras', 'ia', 'bandeja', 'claves', 'claves_meta']);
const RE_UID = /^[\w-]{1,64}$/;
const RE_SHA = /^[a-f0-9]{64}$/;
const MAX_REGISTRO = 256 * 1024;            // bytes de JSON por registro (las fotos no cuentan: van aparte)
const MAX_SUBIDA = 4 * 1024 * 1024;         // bytes por petición de /sync/subir
const MAX_CAMBIOS = 500;                    // registros por petición
const MAX_BLOB = 64 * 1024 * 1024;     // vídeos de la galería: hasta 60 MB
const COPIAS = 7;

export function crearSync(db, carpeta, { cuotaMb = 2048 } = {}) {
  const BLOBS = `${carpeta}/blobs`;
  const DIR_COPIAS = `${carpeta}/copias`;
  mkdirSync(BLOBS, { recursive: true });
  mkdirSync(DIR_COPIAS, { recursive: true });
  db.exec(`
    CREATE TABLE IF NOT EXISTS cambios (
      uid TEXT PRIMARY KEY, almacen TEXT NOT NULL, mod INTEGER NOT NULL,
      borrado INTEGER NOT NULL, datos TEXT, seq INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS cambios_seq ON cambios (seq);
  `);

  const leerUno = db.prepare('SELECT almacen, mod, borrado FROM cambios WHERE uid = ?');
  const escribir = db.prepare('INSERT OR REPLACE INTO cambios VALUES (?, ?, ?, ?, ?, ?)');
  const maxSeq = () => db.prepare('SELECT COALESCE(MAX(seq), 0) AS n FROM cambios').get().n;
  const desde = db.prepare('SELECT uid, almacen, mod, borrado, datos, seq FROM cambios WHERE seq > ? ORDER BY seq LIMIT ?');

  const cuota = cuotaMb * 1024 * 1024;
  let ocupadoBlobs = readdirSync(BLOBS).reduce((n, f) => n + statSync(`${BLOBS}/${f}`).size, 0);
  const ocupado = () => ocupadoBlobs + db.prepare("SELECT COALESCE(SUM(LENGTH(datos)), 0) AS n FROM cambios").get().n;

  /** Valida un cambio; devuelve el texto del error o null si es bueno. */
  function invalido(c) {
    if (!c || typeof c !== 'object') return 'cambio vacío';
    if (!RE_UID.test(c.uid ?? '')) return 'uid';
    if (!ALMACENES.has(c.almacen)) return 'almacen';
    if (!Number.isSafeInteger(c.mod) || c.mod <= 0) return 'mod';
    if (typeof c.borrado !== 'boolean') return 'borrado';
    if (!c.borrado && (!c.datos || typeof c.datos !== 'object' || Array.isArray(c.datos))) return 'datos';
    return null;
  }

  /** { cambios:[…] } → { aceptados, ignorados, seq }. Todo en una transacción: o entra el lote entero o nada. */
  function subir(cuerpo) {
    const lista = cuerpo?.cambios;
    if (!Array.isArray(lista) || lista.length > MAX_CAMBIOS) throw Object.assign(new Error('lote no válido'), { codigo: 400 });
    for (const c of lista) {
      const error = invalido(c);
      if (error) throw Object.assign(new Error(`cambio no válido (${error})`), { codigo: 400 });
    }
    const textos = lista.map((c) => (c.borrado ? null : JSON.stringify(c.datos)));
    if (textos.some((t) => t && t.length > MAX_REGISTRO)) throw Object.assign(new Error('registro demasiado grande'), { codigo: 413 });
    if (ocupado() + textos.reduce((n, t) => n + (t?.length ?? 0), 0) > cuota) throw Object.assign(new Error('sin espacio'), { codigo: 507 });

    let aceptados = 0, ignorados = 0;
    db.exec('BEGIN IMMEDIATE');
    try {
      let seq = maxSeq();
      lista.forEach((c, i) => {
        const ya = leerUno.get(c.uid);
        // Gana el más nuevo; a igualdad se queda el que ya estaba (así repetir un envío no cambia nada)
        const viejo = ya && ya.mod >= c.mod;
        // La contraseña maestra no se puede cambiar desde otro dispositivo: pisarla dejaría ilegibles sus contraseñas
        const maestraFija = ya && c.almacen === 'claves_meta' && !ya.borrado;
        if (viejo || maestraFija || (ya && ya.almacen !== c.almacen)) { ignorados++; return; }
        escribir.run(c.uid, c.almacen, c.mod, c.borrado ? 1 : 0, textos[i], ++seq);
        aceptados++;
      });
      db.exec('COMMIT');
    } catch (e) { db.exec('ROLLBACK'); throw e; }
    return { aceptados, ignorados, seq: maxSeq() };
  }

  /** Cambios con seq > n, por orden; `mas` indica si quedan más por pedir. */
  function cambios(n, limite) {
    const filas = desde.all(n, limite + 1);
    const mas = filas.length > limite;
    const salida = filas.slice(0, limite).map((f) => ({
      uid: f.uid, almacen: f.almacen, mod: f.mod, borrado: Boolean(f.borrado),
      datos: f.datos === null ? null : JSON.parse(f.datos), seq: f.seq,
    }));
    return { cambios: salida, hasta: salida.length ? salida.at(-1).seq : n, mas };
  }

  const rutaBlob = (sha) => `${BLOBS}/${sha}`;

  /** Guarda un archivo comprobando que su SHA-256 es el nombre. */
  async function guardarBlob(sha, req) {
    if (existsSync(rutaBlob(sha))) { for await (const _ of req) { /* descartar */ } return false; }
    const trozos = [];
    let tam = 0;
    const hash = createHash('sha256');
    for await (const t of req) {
      tam += t.length;
      if (tam > MAX_BLOB) throw Object.assign(new Error('archivo demasiado grande'), { codigo: 413 });
      hash.update(t);
      trozos.push(t);
    }
    if (hash.digest('hex') !== sha) throw Object.assign(new Error('la huella no coincide'), { codigo: 400 });
    if (ocupado() + tam > cuota) throw Object.assign(new Error('sin espacio'), { codigo: 507 });
    const temporal = `${rutaBlob(sha)}.tmp`;
    writeFileSync(temporal, Buffer.concat(trozos));
    renameSync(temporal, rutaBlob(sha));                // nunca queda un archivo a medias con el nombre bueno
    ocupadoBlobs += tam;
    return true;
  }

  /** Atiende las rutas /sync/…; devuelve false si la ruta no es suya. */
  async function atender(req, res, ruta, responder, leerCuerpo) {
    if (req.method === 'POST' && ruta === '/sync/subir') {
      return responder(200, subir(await leerCuerpo(req, MAX_SUBIDA))), true;
    }
    if (req.method === 'GET' && ruta === '/sync/cambios') {
      const p = new URL(req.url, 'http://x').searchParams;
      const n = Math.max(0, Number.parseInt(p.get('desde') ?? '0', 10) || 0);
      const limite = Math.min(500, Math.max(1, Number.parseInt(p.get('limite') ?? '200', 10) || 200));
      return responder(200, cambios(n, limite)), true;
    }
    const m = ruta.match(/^\/sync\/blob\/([a-f0-9]{64})$/);
    if (!m || !RE_SHA.test(m[1])) return false;
    const sha = m[1];
    if (req.method === 'PUT') {
      const nuevo = await guardarBlob(sha, req);
      return responder(nuevo ? 201 : 200, { ok: true }), true;
    }
    if (req.method === 'HEAD' || req.method === 'GET') {
      if (!existsSync(rutaBlob(sha))) return responder(404, { error: 'no existe' }), true;
      res.writeHead(200, {
        'Content-Type': 'application/octet-stream',
        'Content-Length': statSync(rutaBlob(sha)).size,
        'Cache-Control': 'private, max-age=31536000, immutable',   // el contenido nunca cambia: su nombre es su huella
      });
      if (req.method === 'HEAD') return res.end(), true;
      createReadStream(rutaBlob(sha)).pipe(res);
      return true;
    }
    return false;
  }

  /** Copia de la BD (VACUUM INTO) una vez al día; se guardan las 7 últimas. */
  function copiaDiaria() {
    const hoy = new Date().toISOString().slice(0, 10);
    const destino = `${DIR_COPIAS}/avisos-${hoy}.db`;
    if (existsSync(destino)) return;
    try {
      db.exec(`VACUUM INTO '${destino.replace(/'/g, "''")}'`);
      const viejas = readdirSync(DIR_COPIAS).filter((f) => f.endsWith('.db')).sort().slice(0, -COPIAS);
      for (const f of viejas) unlinkSync(`${DIR_COPIAS}/${f}`);
      console.log('copia diaria hecha', destino);
    } catch (e) { console.warn('no se pudo hacer la copia diaria:', e.message); }
  }

  return { atender, copiaDiaria };
}
