// Fotos: se reducen antes de guardarlas (máx. 1200 px, JPEG 0.8) y se guardan como Blob en IndexedDB.
import { apilar } from './atras.js';
import { iconos } from './icons.js';

const LADO_MAXIMO = 1200;

function cargar(blob) {
  return new Promise((resolver, rechazar) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolver(img); };
    img.onerror = () => { URL.revokeObjectURL(url); rechazar(new Error('No es una imagen válida')); };
    img.src = url;
  });
}

function aBlob(img, ancho, alto, tipo, calidad) {
  const lienzo = document.createElement('canvas');
  lienzo.width = ancho;
  lienzo.height = alto;
  const ctx = lienzo.getContext('2d');
  if (tipo === 'image/jpeg') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, ancho, alto); }   // JPEG no tiene transparencia
  ctx.drawImage(img, 0, 0, ancho, alto);
  return new Promise((resolver, rechazar) =>
    lienzo.toBlob((b) => (b ? resolver(b) : rechazar(new Error('No se pudo convertir'))), tipo, calidad));
}

export async function reducir(blob) {
  const img = await cargar(blob);
  const escala = Math.min(1, LADO_MAXIMO / Math.max(img.naturalWidth, img.naturalHeight));
  const lado = (n) => Math.max(1, Math.round(n * escala));
  return aBlob(img, lado(img.naturalWidth), lado(img.naturalHeight), 'image/jpeg', 0.8);
}

/** El portapapeles solo admite PNG. */
export async function aPng(blob) {
  const img = await cargar(blob);
  return aBlob(img, img.naturalWidth, img.naturalHeight, 'image/png');
}

/** <img> a partir de un Blob; libera la URL temporal en cuanto carga. */
export function imagenDe(blob, alt = 'Foto') {
  const img = document.createElement('img');
  const url = URL.createObjectURL(blob);
  img.alt = alt;
  img.onload = img.onerror = () => URL.revokeObjectURL(url);
  img.src = url;
  return img;
}

/** Una foto (o varias: se pasan deslizando) a pantalla completa. Se cierra tocando o con el gesto de atrás. */
export function verImagen(blobs) {
  const fondo = document.createElement('div');
  fondo.className = 'visor';
  const x = document.createElement('button');
  x.type = 'button';
  x.setAttribute('aria-label', 'Cerrar');
  x.innerHTML = iconos.cerrar;
  const tira = document.createElement('div');
  tira.className = 'visor-tira';
  tira.append(...[].concat(blobs).map((b) => imagenDe(b)));
  fondo.append(tira, x);
  const quitarAtras = apilar(() => { cerrar(); return true; });
  const cerrar = () => { quitarAtras(); fondo.remove(); };
  fondo.addEventListener('click', cerrar);
  document.body.append(fondo);
}
