// ZIP sin compresión («stored»), escrito y leído a mano: sin librerías y sin dependencias.
// Sirve para la Galería: las fotos y vídeos ya están comprimidos (JPEG, H.264…), así que comprimir
// otra vez no ganaría nada. Al leer también admite los comprimidos (los que crean el iPhone o Windows).

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(bytes) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < bytes.length; i++) c = CRC[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

const enc = new TextEncoder();
const dec = new TextDecoder();
const FECHA_FIJA = 0x0021;     // 1 de enero de 1980 (formato MS-DOS): el ZIP no necesita fechas reales

/**
 * @param {Array<{nombre: string, datos: Blob|Uint8Array}>} entradas
 * @returns {Blob} el ZIP entero
 */
export async function crearZip(entradas) {
  const partes = [];
  const centrales = [];
  let offset = 0;
  for (const { nombre, datos } of entradas) {
    const bytes = datos instanceof Blob ? new Uint8Array(await datos.arrayBuffer()) : datos;
    const nom = enc.encode(nombre);
    const crc = crc32(bytes);
    const cab = new DataView(new ArrayBuffer(30));
    cab.setUint32(0, 0x04034b50, true);       // firma de entrada local
    cab.setUint16(4, 20, true);               // versión necesaria
    cab.setUint16(6, 0x0800, true);           // nombres en UTF-8
    cab.setUint16(8, 0, true);                // método 0 = sin comprimir
    cab.setUint16(10, 0, true);
    cab.setUint16(12, FECHA_FIJA, true);
    cab.setUint32(14, crc, true);
    cab.setUint32(18, bytes.length, true);
    cab.setUint32(22, bytes.length, true);
    cab.setUint16(26, nom.length, true);
    cab.setUint16(28, 0, true);
    partes.push(cab, nom, bytes);

    const cen = new DataView(new ArrayBuffer(46));
    cen.setUint32(0, 0x02014b50, true);       // firma de entrada del directorio central
    cen.setUint16(4, 20, true);
    cen.setUint16(6, 20, true);
    cen.setUint16(8, 0x0800, true);
    cen.setUint16(10, 0, true);
    cen.setUint16(12, 0, true);
    cen.setUint16(14, FECHA_FIJA, true);
    cen.setUint32(16, crc, true);
    cen.setUint32(20, bytes.length, true);
    cen.setUint32(24, bytes.length, true);
    cen.setUint16(28, nom.length, true);
    cen.setUint32(42, offset, true);          // dónde empieza su entrada local
    centrales.push(cen, nom);
    offset += 30 + nom.length + bytes.length;
  }
  const inicioCentral = offset;
  let tamCentral = 0;
  for (const p of centrales) tamCentral += p.byteLength;
  const fin = new DataView(new ArrayBuffer(22));
  fin.setUint32(0, 0x06054b50, true);
  fin.setUint16(8, entradas.length, true);
  fin.setUint16(10, entradas.length, true);
  fin.setUint32(12, tamCentral, true);
  fin.setUint32(16, inicioCentral, true);
  return new Blob([...partes, ...centrales, fin], { type: 'application/zip' });
}

/** Descomprime una entrada «deflate» (Safari 16.4 o posterior). */
async function inflar(bytes) {
  if (typeof DecompressionStream === 'undefined') throw new Error('Este ZIP va comprimido y tu versión de iOS no sabe abrirlo');
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();
}

/**
 * Lee un ZIP.
 * @returns {Promise<Map<string, Blob>>} nombre → contenido
 */
export async function leerZip(blob) {
  const buf = await blob.arrayBuffer();
  const v = new DataView(buf);
  // El registro de fin está al final (puede haber un comentario de hasta 64 KB detrás)
  let fin = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 22 - 65535); i--) {
    if (v.getUint32(i, true) === 0x06054b50) { fin = i; break; }
  }
  if (fin < 0) throw new Error('No es un ZIP');
  const total = v.getUint16(fin + 10, true);
  let p = v.getUint32(fin + 16, true);
  const salida = new Map();
  for (let n = 0; n < total; n++) {
    if (v.getUint32(p, true) !== 0x02014b50) throw new Error('ZIP dañado');
    const metodo = v.getUint16(p + 10, true);
    const tam = v.getUint32(p + 20, true);
    const nLen = v.getUint16(p + 28, true);
    const eLen = v.getUint16(p + 30, true);
    const cLen = v.getUint16(p + 32, true);
    const desde = v.getUint32(p + 42, true);
    const nombre = dec.decode(new Uint8Array(buf, p + 46, nLen));
    if (metodo !== 0 && metodo !== 8) throw new Error('ZIP con una compresión que no se admite');
    const datos = v.getUint32(desde, true) === 0x04034b50
      ? desde + 30 + v.getUint16(desde + 26, true) + v.getUint16(desde + 28, true)
      : -1;
    if (datos < 0) throw new Error('ZIP dañado');
    const bytes = new Uint8Array(buf, datos, tam);
    salida.set(nombre, metodo === 8 ? await inflar(bytes) : new Blob([bytes]));
    p += 46 + nLen + eLen + cLen;
  }
  return salida;
}
