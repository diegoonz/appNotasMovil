// Pila de "atrás" de la app. Cada pantalla secundaria (un día de la Agenda, una nota, la ficha de una
// persona, un formulario, una hoja de opciones…) apunta aquí cómo cerrarse mientras está abierta.
// El gesto de deslizar desde el borde izquierdo (ver app.js) cierra siempre la de más arriba.
//
//   const quitar = apilar(() => { cerrar(); return true; });   // true = lo he gestionado yo
//   quitar();                                                  // al cerrarse la pantalla por otro camino
const pila = [];

export function apilar(fn) {
  pila.push(fn);
  return () => {
    const i = pila.lastIndexOf(fn);
    if (i >= 0) pila.splice(i, 1);
  };
}

/** Atrás: prueba de la pantalla más reciente a la más antigua. Devuelve true si alguna lo gestionó. */
export function atras() {
  for (let i = pila.length - 1; i >= 0; i--) {
    if (pila[i]() === true) return true;
  }
  return false;
}
