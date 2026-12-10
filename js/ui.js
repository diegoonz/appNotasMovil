// Piezas de interfaz pequeñas que usan varias secciones
import { iconos } from './icons.js';
import { apilar } from './atras.js';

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
/** Aviso breve en la parte inferior. `accion` = { texto, fn } añade un botón (p. ej. Deshacer). */
export function toast(texto, accion) {
  const el = document.getElementById('toast');
  const t = document.createElement('span');
  t.textContent = texto;
  el.replaceChildren(t);
  if (accion) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = accion.texto;
    b.addEventListener('click', () => { el.classList.remove('visible'); accion.fn(); });
    el.append(b);
  }
  el.classList.toggle('con-accion', Boolean(accion));
  el.classList.add('visible');
  clearTimeout(temporizador);
  temporizador = setTimeout(() => el.classList.remove('visible'), accion ? 5000 : 2200);
}

/** Hoja de opciones que sale desde abajo. opciones = [{ texto, peligro?, fn }] */
export function hoja(titulo, opciones) {
  const fondo = document.createElement('div');
  fondo.className = 'hoja-fondo';
  const panel = document.createElement('div');
  panel.className = 'hoja';
  const cab = document.createElement('p');
  cab.className = 'hoja-titulo';
  cab.textContent = titulo;
  panel.append(cab);
  const quitarAtras = apilar(() => { cerrar(); return true; });
  const cerrar = () => { quitarAtras(); fondo.remove(); };
  for (const o of opciones) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = o.texto;
    if (o.peligro) b.classList.add('peligro');
    b.addEventListener('click', () => { cerrar(); o.fn(); });
    panel.append(b);
  }
  const cancelar = document.createElement('button');
  cancelar.type = 'button';
  cancelar.className = 'cancelar';
  cancelar.textContent = 'Cancelar';
  cancelar.addEventListener('click', cerrar);
  panel.append(cancelar);
  fondo.addEventListener('click', (e) => { if (e.target === fondo) cerrar(); });
  fondo.append(panel);
  document.body.append(fondo);
}

/** Hora actual como "HH:MM" (formato español, 24 h). */
export function horaAhora() {
  return new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
}
