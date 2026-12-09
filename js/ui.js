// Piezas de interfaz pequeñas que usan varias secciones
import { iconos } from './icons.js';

/** Cabecera de una pantalla. */
export function cabecera({ icono, titulo, sub }) {
  const el = document.createElement('header');
  el.className = 'cabecera';
  el.innerHTML = `
    <div class="avatar">${iconos[icono]}</div>
    <div class="titulos">
      <h1>${titulo}</h1>
      <p class="sub">${sub}</p>
    </div>`;
  return el;
}

/** Estado vacío bonito para las secciones que aún no tienen datos. */
export function estadoVacio({ icono, titulo, texto, pista }) {
  const el = document.createElement('div');
  el.className = 'vacio';
  el.innerHTML = `
    <div class="vacio-icono">${iconos[icono]}</div>
    <h2>${titulo}</h2>
    <p>${texto}</p>
    ${pista ? `<span class="pista">${pista}</span>` : ''}`;
  return el;
}

/** Botón flotante "+" (de momento solo avisa de que llega en el Paso 2). */
export function botonMas(etiqueta) {
  const b = document.createElement('button');
  b.className = 'fab';
  b.type = 'button';
  b.setAttribute('aria-label', etiqueta);
  b.innerHTML = iconos.mas;
  b.addEventListener('click', () => toast('Se podrá añadir en el Paso 2'));
  return b;
}

let temporizador;
/** Aviso breve en la parte inferior. */
export function toast(texto) {
  const el = document.getElementById('toast');
  el.textContent = texto;
  el.classList.add('visible');
  clearTimeout(temporizador);
  temporizador = setTimeout(() => el.classList.remove('visible'), 2200);
}

/** Hora actual como "HH:MM" (formato español, 24 h). */
export function horaAhora() {
  return new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
}
