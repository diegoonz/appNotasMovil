// Botón de arriba a la derecha: despliega Pegar y guardar, Sincronización, Copia de seguridad y Contraseña.
import { iconos } from './icons.js';
import { irA } from './router.js';
import { apilar } from './atras.js';

// [sección, icono, título, subtítulo]
const OPCIONES = [
  ['pegar', 'pegar', 'Pegar y guardar', 'Lo que compartes desde otras apps'],
  ['sincronizacion', 'sync', 'Sincronización', 'Los mismos datos en el iPhone y el portátil'],
  ['copia', 'copia', 'Copia de seguridad', 'Exportar e importar todo'],
  ['claves', 'claves', 'Contraseña', 'Cifradas, con contraseña maestra'],
];

export function iniciarMenu() {
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.id = 'menu-mas';
  boton.setAttribute('aria-label', 'Más opciones');
  boton.setAttribute('aria-expanded', 'false');
  boton.innerHTML = iconos.menu;

  const fondo = document.createElement('div');
  fondo.id = 'menu-fondo';
  fondo.hidden = true;
  const panel = document.createElement('nav');
  panel.id = 'menu-panel';
  panel.setAttribute('aria-label', 'Más');
  panel.hidden = true;

  for (const [id, icono, titulo, sub] of OPCIONES) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.acceso = id;
    b.innerHTML = `${iconos[icono]}<span><strong></strong><small></small></span>`;
    b.querySelector('strong').textContent = titulo;
    b.querySelector('small').textContent = sub;
    b.addEventListener('click', () => { cerrar(); irA(id); });
    panel.append(b);
  }

  let quitarAtras = () => {};
  function abrir() {
    fondo.hidden = panel.hidden = false;
    boton.setAttribute('aria-expanded', 'true');
    quitarAtras = apilar(() => { cerrar(); return true; });   // el gesto «atrás» cierra el menú primero
  }
  function cerrar() {
    quitarAtras();
    fondo.hidden = panel.hidden = true;
    boton.setAttribute('aria-expanded', 'false');
  }
  boton.addEventListener('click', () => (panel.hidden ? abrir() : cerrar()));
  fondo.addEventListener('click', cerrar);
  document.body.append(boton, fondo, panel);
}
