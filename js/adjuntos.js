// Adjuntos de cualquier sección: una foto (`imagen`, reducida) o un archivo cualquiera (`archivo` + `archivoNombre`).
// Los vídeos de la galería son archivos (`archivo`) que se reproducen en un visor propio.
// Un adjunto suelto es { imagen } o { archivo, archivoNombre }; se mezcla en el registro con aplicar().
// Se puede adjuntar con el clip (fototeca, cámara o Archivos) o pegando en la caja de texto.
import { reducir, imagenDe, verImagen } from './imagenes.js';
import { iconos } from './icons.js';
import { toast } from './ui.js';
import { apilar } from './atras.js';

const MAXIMO = 60 * 1024 * 1024;   // 60 MB por archivo (un vídeo de móvil de ~1 min). Más que eso, el servidor de sincronización no lo admite

/** Acepta un Blob suelto (formato antiguo: solo foto) o un adjunto ya hecho. */
export const comoAdjunto = (x) => (!x ? null : x instanceof Blob ? { imagen: x } : x);
export const tieneAdjunto = (r) => Boolean(r?.imagen || r?.archivo || r?.fotos?.length);
/** Todas las fotos de un registro: la principal (`imagen`) y las que se han ido sumando (`fotos`). */
export const fotosDe = (r) => [r?.imagen, ...(r?.fotos ?? [])].filter((b) => b instanceof Blob);
/** ¿El adjunto es un vídeo? (por el tipo del archivo, o por la extensión si iOS no lo dio) */
export const esVideo = (r) => Boolean(r?.archivo) && (
  String(r.archivo.type ?? '').startsWith('video/') || /\.(mov|mp4|m4v|webm)$/i.test(r.archivoNombre ?? ''));

/** Quita del registro cualquier adjunto y pone el nuevo (o ninguno). */
export function aplicar(registro, adjunto) {
  delete registro.imagen;
  delete registro.archivo;
  delete registro.archivoNombre;
  Object.assign(registro, comoAdjunto(adjunto) ?? {});
  return registro;
}

/**
 * SUMA adjuntos a un registro sin borrar los que ya tiene (a diferencia de aplicar, que sustituye).
 * La primera foto va a `imagen`; las siguientes se añaden a `fotos`. Un archivo que no es foto solo
 * cabe si el registro no tiene nada más (un registro lleva a lo sumo un archivo).
 * @returns {number} cuántos adjuntos NO se han podido añadir
 */
export function agregar(registro, adjuntos) {
  let rechazados = 0;
  for (const a of [].concat(adjuntos ?? []).map(comoAdjunto).filter(Boolean)) {
    if (a.imagen) {
      if (!registro.imagen && !registro.archivo) registro.imagen = a.imagen;
      else (registro.fotos ??= []).push(a.imagen);
    } else if (a.archivo && !registro.imagen && !registro.archivo) {
      registro.archivo = a.archivo;
      registro.archivoNombre = a.archivoNombre;
    } else rechazados++;
  }
  return rechazados;
}

/** Quita TODOS los adjuntos de un registro (foto principal, fotos añadidas y archivo). */
export function quitarTodos(registro) {
  delete registro.fotos;
  return aplicar(registro, null);
}

/** File → adjunto. Las fotos se reducen; lo demás se guarda tal cual (hasta 15 MB). */
export async function leerAdjunto(f) {
  if (f.type.startsWith('image/') && !/svg|gif/.test(f.type)) {
    try { return { imagen: await reducir(f) }; } catch (e) { console.warn('Foto no legible, se guarda como archivo', e); }
  }
  if (f.size > MAXIMO) throw new Error('Pesa más de 60 MB');
  return { archivo: f, archivoNombre: f.name || 'archivo' };
}

/** Abre un archivo: hoja de compartir de iOS (Guardar en Archivos, abrir en…) o descarga normal. */
export async function abrirArchivo(r) {
  const f = new File([r.archivo], r.archivoNombre || 'archivo', { type: r.archivo.type || 'application/octet-stream' });
  try {
    if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f] }); return; }
  } catch (e) { if (e?.name === 'AbortError') return; }
  const url = URL.createObjectURL(f);
  const a = Object.assign(document.createElement('a'), { href: url, download: f.name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

const sinDecimales = (n) => (n < 1024 ? `${n} B` : n < 1048576 ? `${Math.round(n / 1024)} KB` : `${(n / 1048576).toFixed(1).replace('.', ',')} MB`);

/** Visor de vídeo a pantalla completa (como el de las fotos). */
export function verVideo(blob) {
  const fondo = document.createElement('div');
  fondo.className = 'visor';
  const v = document.createElement('video');
  v.controls = true;
  v.playsInline = true;
  v.src = URL.createObjectURL(blob);
  const x = document.createElement('button');
  x.type = 'button';
  x.setAttribute('aria-label', 'Cerrar');
  x.innerHTML = iconos.cerrar;
  fondo.append(v, x);
  const quitarAtras = apilar(() => { cerrar(); return true; });
  const cerrar = () => { quitarAtras(); v.pause(); URL.revokeObjectURL(v.src); fondo.remove(); };
  x.addEventListener('click', cerrar);
  document.body.append(fondo);
  v.play().catch(() => {});
}

/** Lo que se ve del adjunto: la foto, o una etiqueta con el nombre del archivo (o del vídeo). */
export function nodoAdjunto(r) {
  if (r.imagen) return imagenDe(r.imagen, 'Foto adjunta');
  const s = document.createElement('span');
  s.className = esVideo(r) ? 'adjunto-archivo video' : 'adjunto-archivo';
  s.innerHTML = esVideo(r) ? iconos.video : iconos.clip;
  const n = document.createElement('span');
  n.textContent = r.archivoNombre || 'Archivo';            // textContent: el nombre nunca se interpreta como HTML
  const t = document.createElement('small');
  t.textContent = sinDecimales(r.archivo?.size ?? 0);
  s.append(n, t);
  return s;
}

/** Todos los botones de un registro: el adjunto principal y una miniatura por cada foto añadida. */
export function botonesAdjuntos(r, clase = 'adjunto-mini') {
  const salida = [];
  const principal = botonAdjunto(r, clase);
  if (principal) salida.push(principal);
  for (const f of r?.fotos ?? []) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = clase;
    b.setAttribute('aria-label', 'Ver foto');
    b.append(imagenDe(f, 'Foto adjunta'));
    b.addEventListener('click', (e) => { e.stopPropagation(); verImagen(f); });
    salida.push(b);
  }
  return salida;
}

/** Botón pequeño para las listas: toca la foto para verla grande o el archivo para abrirlo. */
export function botonAdjunto(r, clase = 'adjunto-mini') {
  if (!tieneAdjunto(r)) return null;
  const b = document.createElement('button');
  b.type = 'button';
  b.className = clase;
  b.setAttribute('aria-label', r.imagen ? 'Ver foto' : `Abrir ${r.archivoNombre || 'archivo'}`);
  b.append(nodoAdjunto(r));
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    if (r.imagen) verImagen(r.imagen);
    else if (esVideo(r)) verVideo(r.archivo);
    else abrirArchivo(r);
  });
  return b;
}

/**
 * Conecta un clip, un <input type=file> oculto y el pegado en una caja de texto.
 * @param {object} o  { boton, area, alCambiar(adjunto|null) }   `area` puede ser null (solo clip)
 * @returns {{ valor: ()=>object|null, poner(adj), limpiar(), input }}
 */
export function controlAdjunto({ boton, area, alCambiar }) {
  let actual = null;
  const input = document.createElement('input');
  input.type = 'file';                                   // sin accept: iOS ofrece fototeca, cámara y Archivos
  input.hidden = true;
  boton.after(input);

  const poner = (adj) => { actual = adj; alCambiar?.(actual); };
  async function recibir(f) {
    if (!f) return;
    try { poner(await leerAdjunto(f)); } catch (e) { console.warn(e); toast(`No se pudo adjuntar: ${e.message}`); }
  }

  boton.addEventListener('click', () => input.click());
  input.addEventListener('change', () => { const f = input.files[0]; input.value = ''; recibir(f); });
  if (area) {
    area.addEventListener('paste', (e) => {
      const f = [...(e.clipboardData?.files ?? [])][0];
      if (!f) return;                                      // texto normal: se pega como siempre
      e.preventDefault();
      recibir(f);
    });
    area.addEventListener('drop', (e) => {
      const f = [...(e.dataTransfer?.files ?? [])][0];
      if (!f) return;
      e.preventDefault();
      recibir(f);
    });
  }
  return { valor: () => actual, poner, limpiar: () => poner(null), input };
}

/**
 * Fila para formularios: botón «Adjuntar foto o archivo» + vista del adjunto con «Quitar».
 * `inicial` es el registro que se edita (o null). valor(): undefined = sin cambios, null = quitarlo, o el adjunto nuevo.
 */
export function filaAdjunto({ inicial = null, area = null, alCambiar = null } = {}) {
  let cambio;                                              // undefined | null | adjunto
  const el = document.createElement('div');
  el.className = 'adjunto-fila';
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.className = 'adjunto-boton';
  boton.innerHTML = `${iconos.clip}<span>Foto, vídeo o archivo</span>`;
  const vista = document.createElement('span');
  vista.className = 'adjunto-vista';
  el.append(boton, vista);

  function pintar() {
    const ver = cambio === undefined ? (tieneAdjunto(inicial) ? inicial : null) : cambio;
    vista.replaceChildren();
    if (!ver) return;
    const quitar = document.createElement('button');
    quitar.type = 'button';
    quitar.className = 'barra-cancelar';
    quitar.textContent = 'Quitar';
    quitar.addEventListener('click', () => { cambio = null; pintar(); alCambiar?.(); });
    vista.append(nodoAdjunto(ver), quitar);
  }
  controlAdjunto({ boton, area, alCambiar: (a) => { cambio = a; pintar(); alCambiar?.(); } });
  pintar();
  return { el, valor: () => cambio };
}
