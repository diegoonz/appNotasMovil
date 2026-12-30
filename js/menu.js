// Botón «Más» de la barra inferior: despliega las secciones que no caben en ella.
import { iconos } from './icons.js';
import { irA } from './router.js';
import { apilar } from './atras.js';
import { listar } from './db.js';

// [sección, icono, título, subtítulo]
const OPCIONES = [
  ['perris', 'perris', 'Perris', 'Quién debe a quién'],
  ['galeria', 'galeria', 'Galería', 'Todas tus fotos y vídeos'],
  ['pegar', 'pegar', 'Pegar y guardar', 'Lo que compartes desde otras apps'],
  ['obsidian', 'obsidian', 'Obsidian', 'Llevar y traer notas en Markdown'],
  ['estilo', 'estilo', 'Estilo', 'Tema, letra y fichas'],
  ['sincronizacion', 'sync', 'Sincronización', 'Los mismos datos en el iPhone y el portátil'],
  ['copia', 'copia', 'Copia de seguridad', 'Exportar e importar todo'],
  // La sección se retiró el 30-12-2026. Solo sale si aún quedan contraseñas guardadas, para que no se queden sin acceso.
  ['claves', 'claves', 'Contraseñas antiguas', 'Pásalas a la app Contraseñas de Apple'],
];

export function iniciarMenu() {
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.id = 'menu-mas';
  boton.setAttribute('aria-expanded', 'false');
  boton.innerHTML = `${iconos.menu}<span>Más</span>`;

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
    b.hidden = id === 'claves';
    panel.append(b);
  }

  let quitarAtras = () => {};
  function abrir() {
    listar('claves').then((c) => { panel.querySelector('[data-acceso=claves]').hidden = !c.length; }).catch(() => {});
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
  document.getElementById('nav').addEventListener('click', (e) => { if (!panel.hidden && !boton.contains(e.target)) cerrar(); });
  document.getElementById('nav').append(boton);                // el CSS lo deja siempre el último
  document.body.append(fondo, panel);
}
