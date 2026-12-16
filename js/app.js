// Punto de entrada: registra las secciones, arranca el router y el service worker.
import { iniciarRouter, volverSeccion, irA, refrescar } from './router.js';
import { renovar, sincronizar } from './avisos.js';
import { iniciarSync } from './sync.js';
import sincronizacion from './vistas/sincronizacion.js';
import claude from './vistas/claude.js';
import mas from './vistas/mas.js';
import importar from './vistas/importar.js';
import claves from './vistas/claves.js';
import copia from './vistas/copia.js';
import { atenderEnlace } from './compartir.js';
import agenda from './vistas/agenda.js';
import compras from './vistas/compras.js';
import notas from './vistas/notas.js';
import recordatorios from './vistas/recordatorios.js';
import perris from './vistas/perris.js';

import { pedirPersistencia } from './db.js';
import { migrarClaude } from './migracion.js';
import { atras } from './atras.js';

pedirPersistencia();   // pide a iOS que no borre los datos guardados

// El orden de este array es el orden de la barra inferior
// Las que tienen `padre: 'mas'` no salen en la barra: se abren desde Más.
const SECCIONES = [agenda, compras, notas, claude, mas, recordatorios, perris, importar, claves, sincronizacion, copia];

// La sección Claude se retiró: sus mensajes pasan a una nota antes de abrir Notas
// atenderEnlace guarda lo que llegue en la URL (?destino=…) antes de pintar la primera pantalla
migrarClaude()
  .finally(() => atenderEnlace().catch((e) => console.error('No se pudo guardar lo compartido', e)))
  .finally(() => iniciarRouter(SECCIONES, 'agenda'));

// ---- Teclado en iPhone ----
// 1) La barra inferior se esconde en cuanto se enfoca un campo de texto (focusin/focusout): es
//    inmediato y no depende de medir la pantalla, que en iOS llega tarde y a veces mal.
// 2) La app mide lo que mide la parte visible (visualViewport) y, si iOS desplaza esa parte visible,
//    se desplaza con ella (--app-y). Antes se forzaba window.scrollTo(0, 0) en cada cambio, y eso
//    peleaba con iOS y dejaba el campo de texto "bloqueado".
const esCampo = (n) => n instanceof HTMLElement
  && (n.matches('textarea, [contenteditable="true"]')
    || (n.matches('input') && !['checkbox', 'radio', 'button', 'submit', 'range', 'file'].includes(n.type)));

let soltarTeclado;
let enfocadoEn = 0;
const quitarTeclado = () => { clearTimeout(soltarTeclado); document.body.classList.remove('teclado'); };
document.addEventListener('focusin', (e) => {
  if (!esCampo(e.target)) return;
  clearTimeout(soltarTeclado);
  enfocadoEn = Date.now();
  document.body.classList.add('teclado');
});
document.addEventListener('focusout', () => {
  clearTimeout(soltarTeclado);
  // Pequeña espera: al pasar de un campo a otro no debe parpadear la barra
  soltarTeclado = setTimeout(() => {
    if (!esCampo(document.activeElement)) document.body.classList.remove('teclado');
  }, 120);
});

// Safari no avisa (focusout) si el campo enfocado desaparece de la pantalla: la barra se quedaba escondida
new MutationObserver(() => {
  if (!document.body.classList.contains('teclado')) return;
  const activo = document.activeElement;
  if (!esCampo(activo) || !activo.getClientRects().length) quitarTeclado();
}).observe(document.body, { childList: true, subtree: true });

const vv = window.visualViewport;
if (vv) {
  let comprobar;
  const ajustar = () => {
    const raiz = document.documentElement.style;
    raiz.setProperty('--app-h', `${vv.height}px`);
    raiz.setProperty('--app-y', `${vv.offsetTop}px`);
    // Red de seguridad para la barra inferior: si el teclado ya no está a la vista pero iOS dejó el
    // campo "enfocado" (pasa al guardar, al cerrar una hoja o al bajar el teclado), la barra vuelve.
    clearTimeout(comprobar);
    comprobar = setTimeout(() => {
      const tecladoVisible = window.innerHeight - vv.height > 120;
      if (!tecladoVisible && document.body.classList.contains('teclado') && Date.now() - enfocadoEn > 600) {
        if (esCampo(document.activeElement)) document.activeElement.blur();
        quitarTeclado();
      }
    }, 250);
  };
  vv.addEventListener('resize', ajustar);
  vv.addEventListener('scroll', ajustar);
  ajustar();
}

// ---- Como en WhatsApp: arrastrar la lista hacia abajo cierra el teclado ----
{
  let y0 = null;
  document.addEventListener('touchstart', (e) => {
    y0 = e.target.closest?.('.chat-mensajes, .scroll') && esCampo(document.activeElement) ? e.touches[0].clientY : null;
  }, { passive: true });
  document.addEventListener('touchmove', (e) => {
    if (y0 !== null && e.touches[0].clientY - y0 > 40) { document.activeElement.blur(); y0 = null; }
  }, { passive: true });
}

// ---- Sin zoom con pellizco ni doble toque (iOS ignora user-scalable=no) ----
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => { if (!esCampo(e.target)) e.preventDefault(); });

// ---- Gesto "atrás" ----
// Una app instalada en el iPhone no tiene el gesto de Safari para volver. Deslizar desde el borde
// izquierdo hacia la derecha cierra la pantalla de más arriba (ver atras.js).
{
  let ini = null;
  document.addEventListener('touchstart', (e) => {
    const t = e.touches[0];
    ini = e.touches.length === 1 && t.clientX <= 24 ? { x: t.clientX, y: t.clientY } : null;
  }, { passive: true });
  document.addEventListener('touchend', (e) => {
    if (!ini) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - ini.x;
    const dy = Math.abs(t.clientY - ini.y);
    ini = null;
    if (dx > 70 && dx > dy * 1.5 && !atras()) volverSeccion();
  }, { passive: true });
  document.addEventListener('touchcancel', () => { ini = null; }, { passive: true });
}

// ---- Avisos ----
// Se ponen al día al abrir, al volver a la app y al recuperar la conexión
renovar();
document.addEventListener('visibilitychange', () => { if (!document.hidden) sincronizar(); });
window.addEventListener('online', () => sincronizar());
// Tocar una notificación con la app ya abierta
navigator.serviceWorker?.addEventListener('message', (e) => { if (e.data?.ir === 'recordatorios') irA('recordatorios'); });

// ---- Sincronización con los otros dispositivos ----
// Lo que llega de fuera se pinta al momento, salvo si estás escribiendo: entonces, al dejar el campo
const escribiendo = () => document.activeElement?.matches?.('input, textarea, [contenteditable="true"]');
const porPintar = new Set();
function pintarRemotos() {
  if (!porPintar.size || escribiendo() || document.querySelector('.hoja-fondo')) return;
  const almacenes = [...porPintar];
  porPintar.clear();
  refrescar(almacenes);
}
window.addEventListener('datos-remotos', (e) => {
  for (const a of e.detail.almacenes) porPintar.add(a);
  if (e.detail.almacenes.includes('recordatorios')) sincronizar();      // los avisos de este dispositivo, al día
  pintarRemotos();
});
document.addEventListener('focusout', () => setTimeout(pintarRemotos, 300));
document.addEventListener('click', () => setTimeout(pintarRemotos, 300));
iniciarSync();

// ---- Funcionamiento sin conexión ----
// Recarga por versión nueva, pero sin sacarte del editor: si estás escribiendo, espera a que dejes la app
function recargarCuandoNoEscribas() {
  const escribiendo = () => document.activeElement?.matches?.('input, textarea, [contenteditable]');
  if (!escribiendo()) return location.reload();
  document.addEventListener('visibilitychange', () => { if (document.hidden) location.reload(); });
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').then((registro) => {
      // iOS reanuda la app sin recargarla: al volver se pregunta si hay versión nueva
      document.addEventListener('visibilitychange', () => { if (!document.hidden) registro?.update?.().catch(() => {}); });
    }).catch((err) => console.warn('Service worker no registrado:', err));
  });
  // Cuando llega una versión nueva (subida a GitHub), la app se recarga sola una vez
  let recargado = false;
  const habiaControlador = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!habiaControlador || recargado) return;
    recargado = true;
    recargarCuandoNoEscribas();
  });
}
