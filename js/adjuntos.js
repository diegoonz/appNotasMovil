// Adjuntos de cualquier sección: una foto (`imagen`, reducida) o un archivo cualquiera (`archivo` + `archivoNombre`).
// Los vídeos de la galería son archivos (`archivo`) que se reproducen en un visor propio.
// Un adjunto suelto es { imagen } o { archivo, archivoNombre }; se mezcla en el registro con aplicar().
// Se puede adjuntar con el clip (fototeca, cámara o Archivos) o pegando en la caja de texto.
import { reducir, imagenDe, verImagen } from './imagenes.js';
import { iconos } from './icons.js';
import { toast, hoja } from './ui.js';
import { apilar } from './atras.js';

const MAXIMO = 60 * 1024 * 1024;   // 60 MB por archivo (un vídeo de móvil de ~1 min). Más que eso, el servidor de sincronización no lo admite

/** Acepta un Blob suelto (formato antiguo: solo foto) o un adjunto ya hecho. */
export const comoAdjunto = (x) => (!x ? null : x instanceof Blob ? { imagen: x } : x);
export const tieneAdjunto = (r) => Boolean(r?.imagen || r?.archivo || r?.fotos?.length);
/** Todas las fotos de un registro: la principal (`imagen`) y las que se han ido sumando (`fotos`). */
export const fotosDe = (r) => [r?.imagen, ...(r?.fotos ?? [])].filter((b) => b instanceof Blob);
/** Los adjuntos de un registro, uno a uno: [{ imagen }, { imagen }, { archivo, archivoNombre }]. */
export const adjuntosDe = (r) => [
  ...fotosDe(r).map((imagen) => ({ imagen })),
  ...(r?.archivo ? [{ archivo: r.archivo, archivoNombre: r.archivoNombre }] : []),
];
/** ¿El adjunto es un vídeo? (por el tipo del archivo, o por la extensión si iOS no lo dio) */
export const esVideo = (r) => Boolean(r?.archivo) && (
  String(r.archivo.type ?? '').startsWith('video/') || /\.(mov|mp4|m4v|webm)$/i.test(r.archivoNombre ?? ''));

/** Deja el registro con ESTOS adjuntos y ninguno más: null, uno, o una lista. Para sumar sin quitar, agregar(). */
export function aplicar(registro, adjuntos) {
  for (const k of ['imagen', 'fotos', 'archivo', 'archivoNombre']) delete registro[k];
  agregar(registro, adjuntos);
  return registro;
}

/**
 * SUMA adjuntos a un registro sin borrar los que ya tiene (a diferencia de aplicar, que sustituye).
 * La primera foto va a `imagen`; las siguientes se añaden a `fotos`. Un registro lleva las fotos que
 * quieras y, además, un archivo que no sea foto (un PDF, un vídeo…).
 * @returns {number} cuántos adjuntos NO se han podido añadir
 */
export function agregar(registro, adjuntos) {
  let rechazados = 0;
  for (const a of [].concat(adjuntos ?? []).map(comoAdjunto).filter(Boolean)) {
    if (a.imagen) {
      if (!registro.imagen) registro.imagen = a.imagen;
      else (registro.fotos ??= []).push(a.imagen);
    } else if (a.archivo && !registro.archivo) {
      registro.archivo = a.archivo;
      registro.archivoNombre = a.archivoNombre;
    } else rechazados++;
  }
  return rechazados;
}

export const AVISO_UN_ARCHIVO = 'Solo cabe un archivo; las fotos pueden ser varias';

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

/** Todos los botones de un registro: una miniatura por foto y, si lo hay, el archivo. */
export const botonesAdjuntos = (r, clase = 'adjunto-mini') => adjuntosDe(r).map((a) => botonAdjunto(a, clase));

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
  input.multiple = true;                                 // varias fotos de una vez: alCambiar se llama con cada una
  input.hidden = true;
  boton.after(input);

  const poner = (adj) => { actual = adj; alCambiar?.(actual); };
  async function recibir(f) {
    if (!f) return;
    try { poner(await leerAdjunto(f)); } catch (e) { console.warn(e); toast(`No se pudo adjuntar: ${e.message}`); }
  }

  boton.addEventListener('click', () => input.click());
  input.addEventListener('change', async () => { const fs = [...input.files]; input.value = ''; for (const f of fs) await recibir(f); });
  if (area) {
    area.addEventListener('paste', (e) => {
      const fs = [...(e.clipboardData?.files ?? [])];
      if (!fs.length) return;                                      // texto normal: se pega como siempre
      e.preventDefault();
      (async () => { for (const f of fs) await recibir(f); })();
    });
    area.addEventListener('drop', (e) => {
      const fs = [...(e.dataTransfer?.files ?? [])];
      if (!fs.length) return;
      e.preventDefault();
      (async () => { for (const f of fs) await recibir(f); })();
    });
  }
  return { valor: () => actual, poner, limpiar: () => poner(null), input };
}

/**
 * Fila para formularios: botón «Foto, vídeo o archivo» + los adjuntos, cada uno con su «Quitar».
 * `inicial` es el registro que se edita (o null). valor(): undefined = sin cambios; si no, la lista de adjuntos que queda.
 */
export function filaAdjunto({ inicial = null, area = null, alCambiar = null } = {}) {
  let lista = adjuntosDe(inicial);
  let tocado = false;
  const el = document.createElement('div');
  el.className = 'adjunto-fila';
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.className = 'adjunto-boton';
  boton.innerHTML = `${iconos.clip}<span>Foto, vídeo o archivo</span>`;
  const vista = document.createElement('div');
  vista.className = 'adjunto-vista';
  el.append(boton, vista);

  const cambiar = (nueva) => { lista = nueva; tocado = true; pintar(); alCambiar?.(); };
  function pintar() { vista.replaceChildren(...lista.map((a) => adjuntoConQuitar(a, () => cambiar(lista.filter((x) => x !== a))))); }
  controlAdjunto({
    boton, area,
    alCambiar: (a) => {
      if (!a) return;
      if (a.archivo && lista.some((x) => x.archivo)) { toast(AVISO_UN_ARCHIVO); return; }
      cambiar([...lista, a]);
    },
  });
  pintar();
  return { el, valor: () => (tocado ? lista : undefined) };
}

/**
 * Opciones de la hoja de un registro para quitar sus adjuntos: uno a uno o todos, siempre con «Deshacer».
 * `guardar(registro)` lo guarda y repinta.
 */
export function opcionesQuitar(r, guardar) {
  const lista = adjuntosDe(r);
  if (!lista.length) return [];
  const quitar = async (quedan) => {
    aplicar(r, quedan);
    await guardar(r);
    toast('Quitado', { texto: 'Deshacer', fn: async () => { aplicar(r, lista); await guardar(r); } });
  };
  if (lista.length === 1) return [{ texto: lista[0].imagen ? 'Quitar la foto' : 'Quitar el archivo', peligro: true, fn: () => quitar([]) }];
  return [{ texto: 'Quitar fotos…', fn: () => hoja('Toca la que quieras quitar', [
    ...lista.map((a, i) => ({ texto: a.imagen ? `Foto ${i + 1}` : '', nodo: nodoAdjunto(a), fn: () => quitar(lista.filter((x) => x !== a)) })),
    { texto: 'Quitar todas', peligro: true, fn: () => quitar([]) },
  ]) }];
}

/** Miniatura de un adjunto a medias con su aspa para quitarlo (cajas de escribir y formularios). */
export function adjuntoConQuitar(a, quitar) {
  const s = document.createElement('span');
  s.className = 'adjunto-quitable';
  const x = document.createElement('button');
  x.type = 'button';
  x.setAttribute('aria-label', a.imagen ? 'Quitar esta foto' : 'Quitar este archivo');
  x.innerHTML = iconos.cerrar;
  x.addEventListener('click', quitar);
  s.append(nodoAdjunto(a), x);
  return s;
}
