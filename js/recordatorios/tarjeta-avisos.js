// Tarjeta «Activar avisos» de la sección Recordatorios.
import { toast } from '../ui.js';
import { esIOS } from './datos.js';
import * as avisos from '../avisos.js';

export function tarjetaAvisos() {
  const caja = document.createElement('div');
  caja.className = 'avisos-tarjeta';
  let pidiendoCodigo = false;

  const boton = (clase, texto, fn) => {
    const b = document.createElement('button');
    b.type = fn ? 'button' : 'submit';
    b.className = clase;
    b.textContent = texto;
    if (fn) b.addEventListener('click', fn);
    return b;
  };
  const nota = (texto) => {
    const p = document.createElement('p');
    p.textContent = texto;
    return p;
  };

  function pintar() {
    const instalada = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
    if (esIOS() && !instalada) {
      caja.replaceChildren(nota('Para recibir avisos, añade la app a la pantalla de inicio y ábrela desde su icono.'));
    } else if (!avisos.soportados()) {
      caja.replaceChildren(nota('Este navegador no admite avisos.'));
    } else if (Notification.permission === 'denied') {
      caja.replaceChildren(nota('Las notificaciones están bloqueadas. Actívalas en Ajustes → Notificaciones.'));
    } else if (avisos.activos()) {
      caja.replaceChildren(nota('🔔 Avisos activados'), boton('avisos-enlace', 'Desactivar', async () => {
        await avisos.desactivar().catch((e) => console.warn(e));
        pintar();
      }));
    } else if (pidiendoCodigo) {
      const form = document.createElement('form');
      const campo = document.createElement('input');
      campo.className = 'campo';
      campo.placeholder = 'Código de activación';
      campo.setAttribute('aria-label', 'Código de activación');
      campo.autocapitalize = 'none';
      campo.autocomplete = 'off';
      campo.spellcheck = false;
      const ok = boton('boton principal', 'Activar');
      form.append(campo, ok);
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (ok.disabled || !campo.value.trim()) return;
        ok.disabled = true;
        try {
          await avisos.activar(campo.value);
          pidiendoCodigo = false;
          toast('Avisos activados');
          pintar();
        } catch (err) {
          console.warn(err);
          ok.disabled = false;
          toast(err.name === 'TypeError' || err.name === 'TimeoutError' ? 'No se llega al servidor de avisos' : err.message);
        }
      });
      caja.replaceChildren(form);
    } else {
      caja.replaceChildren(boton('boton principal', 'Activar avisos', () => { pidiendoCodigo = true; pintar(); }));
    }
  }

  pintar();
  return { caja, pintar };
}
