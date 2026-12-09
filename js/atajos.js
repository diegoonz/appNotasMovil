// PASO 4 (preparado, aún sin usar): crear recordatorios en Recordatorios de Apple.
//
// La app abrirá un Atajo de iOS mediante la URL:
//   shortcuts://run-shortcut?name=<nombre>&input=text&text=<texto>
// El Atajo (que crearás tú en la app Atajos) recibe el texto y crea el recordatorio.
//
// Nada de este fichero se llama todavía desde ninguna pantalla.

export const NOMBRE_ATAJO = 'Crear recordatorio';   // debe coincidir con el nombre del Atajo en iOS

/** Construye la URL que abre el Atajo con un texto de entrada. */
export function urlAtajo(texto, nombre = NOMBRE_ATAJO) {
  const p = new URLSearchParams({ name: nombre, input: 'text', text: texto });
  return `shortcuts://run-shortcut?${p.toString().replace(/\+/g, '%20')}`;
}

/** Lanza el Atajo. Solo funciona en el iPhone; en el PC no hace nada útil. */
export function lanzarAtajo(texto, nombre) {
  window.location.href = urlAtajo(texto, nombre);
}
