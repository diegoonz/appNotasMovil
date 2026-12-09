// Punto de entrada: registra las secciones, arranca el router y el service worker.
import { iniciarRouter } from './router.js';
import agenda from './vistas/agenda.js';
import claude from './vistas/claude.js';
import notas from './vistas/notas.js';
import recordatorios from './vistas/recordatorios.js';
import perris from './vistas/perris.js';

import { pedirPersistencia } from './db.js';

pedirPersistencia();   // pide a iOS que no borre los datos guardados

// El orden de este array es el orden de la barra inferior
const SECCIONES = [agenda, claude, notas, recordatorios, perris];

iniciarRouter(SECCIONES, 'agenda');

// ---- Teclado en iPhone ----
// En una PWA de iOS el teclado tapa la parte baja y la página puede "saltar".
// Ajustamos la altura de la app a la parte visible y ocultamos la barra inferior
// mientras se escribe.
const vv = window.visualViewport;
if (vv) {
  const ajustar = () => {
    document.documentElement.style.setProperty('--app-h', `${vv.height}px`);
    document.body.classList.toggle('teclado', window.innerHeight - vv.height > 120);
    window.scrollTo(0, 0);
  };
  vv.addEventListener('resize', ajustar);
  vv.addEventListener('scroll', ajustar);
  ajustar();
}

// ---- Funcionamiento sin conexión ----
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch((err) => console.warn('Service worker no registrado:', err));
  });
}
