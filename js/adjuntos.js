// Adjuntos de cualquier sección: una foto (`imagen`, reducida) o un archivo cualquiera (`archivo` + `archivoNombre`).
// Un adjunto suelto es { imagen } o { archivo, archivoNombre }; se mezcla en el registro con aplicar().
// Se puede adjuntar con el clip (fototeca, cámara o Archivos) o pegando en la caja de texto.
import { reducir, imagenDe, verImagen } from './imagenes.js';
import { iconos } from './icons.js';
import { toast } from './ui.js';

const MAXIMO = 15 * 1024 * 1024;   // 15 MB por archivo: IndexedDB y la copia en JSON no son un disco

/** Acepta un Blob suelto (formato antiguo: solo foto) o un adjunto ya hecho. */
export const comoAdjunto = (x) => (!x ? null : x instanceof Blob ? { imagen: x } : x);
export const tieneAdjunto = (r) => Boolean(r?.imagen || r?.archivo);

/** Quita del registro cualquier adjunto y pone el nuevo (o ninguno). */
export function aplicar(registro, adjunto) {
  delete registro.imagen;
  delete registro.archivo;
  delete registro.archivoNombre;
  Object.assign(registro, comoAdjunto(adjunto) ?? {});
  return registro;
}

/** File → adjunto. Las fotos se reducen; lo demás se guarda tal cual (hasta 15 MB). */
export async function leerAdjunto(f) {
  if (f.type.startsWith('image/') && !/svg|gif/.test(f.type)) {
    try { return { imagen: await reducir(f) }; } catch (e) { console.warn('Foto no legible, se guarda como archivo', e); }
  }
  if (f.size > MAXIMO) throw new Error('Pesa más de 15 MB');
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

/** Lo que se ve del adjunto: la foto, o una etiqueta con el nombre del archivo. */
export function nodoAdjunto(r) {
  if (r.imagen) return imagenDe(r.imagen, 'Foto adjunta');
  const s = document.createElement('span');
  s.className = 'adjunto-archivo';
  s.innerHTML = iconos.clip;
  const n = document.createElement('span');
  n.textContent = r.archivoNombre || 'Archivo';            // textContent: el nombre nunca se interpreta como HTML
  const t = document.createElement('small');
  t.textContent = sinDecimales(r.archivo?.size ?? 0);
  s.append(n, t);
  return s;
}

/** Botón pequeño para las listas: toca la foto para verla grande o el archivo para abrirlo. */
export function botonAdjunto(r, clase = 'adjunto-mini') {
  if (!tieneAdjunto(r)) return null;
  const b = document.createElement('button');
  b.type = 'button';
  b.className = clase;
  b.setAttribute('aria-label', r.imagen ? 'Ver foto' : `Abrir ${r.archivoNombre || 'archivo'}`);
  b.append(nodoAdjunto(r));
  b.addEventListener('click', (e) => { e.stopPropagation(); r.imagen ? verImagen(r.imagen) : abrirArchivo(r); });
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
export function filaAdjunto({ inicial = null, area = null } = {}) {
  let cambio;                                              // undefined | null | adjunto
  const el = document.createElement('div');
  el.className = 'adjunto-fila';
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.className = 'adjunto-boton';
  boton.innerHTML = `${iconos.clip}<span>Foto o archivo</span>`;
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
    quitar.addEventListener('click', () => { cambio = null; pintar(); });
    vista.append(nodoAdjunto(ver), quitar);
  }
  controlAdjunto({ boton, area, alCambiar: (a) => { cambio = a; pintar(); } });
  pintar();
  return { el, valor: () => cambio };
}
