// Borradores: lo que escribes a medias en una caja de texto se guarda al momento en el iPhone
// (localStorage) y vuelve a aparecer al reabrir la app, aunque iOS la haya cerrado en segundo
// plano. Como en WhatsApp: el texto pegado o escrito no se pierde hasta que lo envías.
//
//   const b = borrador(textarea, 'agenda:2026-12-14', { activo: () => !editando, alRestaurar: ajustar });
//   b.borrar();   // después de enviar
const PREFIJO = 'borrador:';

const leer = (k) => { try { return localStorage.getItem(PREFIJO + k); } catch { return null; } };
const escribir = (k, v) => {
  try { v ? localStorage.setItem(PREFIJO + k, v) : localStorage.removeItem(PREFIJO + k); } catch { /* modo privado o sin espacio */ }
};

export function borrador(caja, clave, { activo = () => true, alRestaurar } = {}) {
  const guardado = leer(clave);
  if (guardado && !caja.value) {
    caja.value = guardado;
    alRestaurar?.();
  }
  // Una caja de una pantalla ya cerrada (otro día de la Agenda) no debe pisar el borrador actual
  const guardar = () => { if (caja.isConnected && activo()) escribir(clave, caja.value); };
  caja.addEventListener('input', guardar);
  // Por si iOS cierra la app justo después de pegar
  const alOcultar = () => { if (document.hidden) guardar(); };
  document.addEventListener('visibilitychange', alOcultar);
  window.addEventListener('pagehide', guardar);
  return {
    guardar,
    borrar: () => escribir(clave, ''),
    soltar: () => {
      document.removeEventListener('visibilitychange', alOcultar);
      window.removeEventListener('pagehide', guardar);
    },
  };
}

/** Recuerda un valor pequeño (p. ej. la pantalla abierta) entre aperturas de la app. */
export const recordar = {
  leer(k) { try { return JSON.parse(localStorage.getItem('estado:' + k)); } catch { return null; } },
  guardar(k, v) { try { localStorage.setItem('estado:' + k, JSON.stringify(v)); } catch { /* nada */ } },
};
