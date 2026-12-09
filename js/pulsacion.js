// Pulsación larga (mantener el dedo ~450 ms) sobre un elemento.
// Un movimiento del dedo (scroll) la cancela. Tras una pulsación larga se anula el clic que
// sigue, para no abrir a la vez lo que abriría un toque corto.

/** @returns {void} llama a `fn` al mantener pulsado `el`. */
export function pulsacionLarga(el, fn, ms = 450) {
  let t, x, y, disparada = false;
  const cancelar = () => clearTimeout(t);
  el.addEventListener('pointerdown', (e) => {
    disparada = false;
    x = e.clientX; y = e.clientY;
    t = setTimeout(() => { disparada = true; navigator.vibrate?.(10); fn(); }, ms);
  });
  el.addEventListener('pointermove', (e) => { if (Math.hypot(e.clientX - x, e.clientY - y) > 10) cancelar(); });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(ev, cancelar);
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  el.addEventListener('click', (e) => {
    if (!disparada) return;
    disparada = false;
    e.preventDefault();
    e.stopPropagation();
  }, true);                                    // en captura: antes que un enlace o botón de dentro
}
