// Barra morada «Pegar» arriba de la app: sale cuando acabas de copiar algo desde Pegar y guardar.
// iOS no deja a una web mirar el portapapeles sin un toque, así que la barra se enciende al copiar
// y «Pegar» lee el portapapeles en ese toque. Se apaga al usarla, al cerrarla o pasadas 24 horas.
import { pegarYGuardar } from './compartir.js';

const CLAVE = 'pegar-pendiente';
const CADUCA = 24 * 3600 * 1000;
let barra;

const pendiente = () => {
  const t = Number(localStorage.getItem(CLAVE));
  return Boolean(t) && Date.now() - t < CADUCA;
};

export function pintarBarraPegar() {
  barra?.classList.toggle('visible', pendiente());
}

/** Se llama al copiar algo desde Pegar y guardar. */
export function marcarPendiente() {
  localStorage.setItem(CLAVE, String(Date.now()));
  pintarBarraPegar();
}

function apagar() {
  localStorage.removeItem(CLAVE);
  pintarBarraPegar();
}

export function iniciarBarraPegar() {
  barra = document.createElement('div');
  barra.id = 'barra-pegar';
  barra.setAttribute('role', 'status');
  const texto = document.createElement('span');
  texto.textContent = 'Tienes algo copiado';
  const pegar = document.createElement('button');
  pegar.type = 'button';
  pegar.className = 'pegar-boton';
  pegar.textContent = 'Pegar';
  pegar.addEventListener('click', () => { apagar(); pegarYGuardar(); });
  const cerrar = document.createElement('button');
  cerrar.type = 'button';
  cerrar.className = 'pegar-cerrar';
  cerrar.setAttribute('aria-label', 'Ocultar');
  cerrar.textContent = '×';
  cerrar.addEventListener('click', apagar);
  barra.append(texto, pegar, cerrar);
  document.body.append(barra);
  pintarBarraPegar();
  // Al volver a la app (p. ej. tras copiar en otra app) se comprueba de nuevo si sigue pendiente
  document.addEventListener('visibilitychange', () => { if (!document.hidden) pintarBarraPegar(); });
}
