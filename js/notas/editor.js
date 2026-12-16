// Editor de una nota: pantalla completa encima de la lista, un único <textarea>,
// guardado automático y botón atrás del sistema (history) además del botón de la cabecera.
import { iconos } from '../icons.js';
import { hoja, toast } from '../ui.js';
import { apilar } from '../atras.js';
import { aplicar, tieneAdjunto, botonAdjunto, controlAdjunto } from '../adjuntos.js';
import * as datos from './datos.js';

const ESPERA_GUARDADO = 500;   // ms sin teclear antes de guardar

/** Copia texto al portapapeles (debe llamarse dentro de un toque del usuario). */
export async function copiar(texto) {
  try {
    await navigator.clipboard.writeText(texto);
  } catch {
    const t = document.createElement('textarea');       // plan B para navegadores sin Clipboard API
    t.value = texto;
    t.style.cssText = 'position:fixed;top:0;left:0;opacity:0;';
    document.body.append(t);
    t.select();
    t.setSelectionRange(0, texto.length);
    document.execCommand('copy');
    t.remove();
  }
  toast('Copiado');
}

/**
 * Abre el editor. `nota` = nota existente, o null para una nueva (que no se crea
 * en la base de datos hasta que se escribe algo).
 * alCerrar() se llama cuando ya se ha guardado todo; alCambiar() tras borrar.
 */
export function abrirEditor(raiz, { nota = null, alCerrar, alCambiar }) {
  let actual = nota;
  let guardado = nota?.texto ?? '';
  let temporizador;
  let cola = Promise.resolve();        // los guardados van uno detrás de otro
  let cerrado = false;
  let borrada = false;

  const editor = document.createElement('div');
  editor.className = 'nota-editor';

  const cab = document.createElement('header');
  cab.className = 'cabecera';
  cab.innerHTML = `
    <button class="atras" type="button" aria-label="Atrás">${iconos.izquierda}<span>Atrás</span></button>
    <span class="nota-relleno"></span>
    <button class="icono-btn" type="button" aria-label="Adjuntar foto o archivo">${iconos.clip}</button>
    <button class="icono-btn" type="button" aria-label="Más opciones">${iconos.puntos}</button>`;
  const [btnAtras, btnClip, btnMenu] = cab.querySelectorAll('button');

  const estado = document.createElement('p');
  estado.className = 'nota-estado';
  estado.setAttribute('aria-live', 'polite');
  estado.textContent = nota ? 'Guardado' : '';

  const area = document.createElement('textarea');
  area.className = 'nota-area';
  area.setAttribute('aria-label', 'Texto de la nota');
  area.setAttribute('autocapitalize', 'sentences');
  area.placeholder = 'Empieza a escribir…';
  area.value = guardado;                // .value: el texto nunca se interpreta como HTML

  const zonaAdjunto = document.createElement('div');
  zonaAdjunto.className = 'nota-adjunto';
  function pintarAdjunto() {
    const b = actual && botonAdjunto(actual, 'nota-foto');
    zonaAdjunto.replaceChildren(...(b ? [b] : []));
    zonaAdjunto.hidden = !b;
  }
  editor.append(cab, estado, zonaAdjunto, area);
  raiz.append(editor);
  document.body.classList.add('editando-nota');

  const mostrar = (t) => { estado.textContent = t; };
  pintarAdjunto();

  // ---------- Adjuntar (clip o pegar una foto/archivo en el texto) ----------
  controlAdjunto({
    boton: btnClip, area,
    alCambiar: (adj) => {
      if (!adj) return;
      cola = cola.then(async () => {
        if (borrada) return;
        if (actual) { aplicar(actual, adj); actual.editada = Date.now(); await datos.guardarNota(actual); }   // el texto lo guarda guardarAhora
        else { const t = area.value; actual = await datos.crear(t, adj); guardado = t; }
        pintarAdjunto();
        mostrar('Guardado');
      }).catch((e) => { console.error('No se pudo adjuntar', e); mostrar('Error al guardar'); });
    },
  });

  // ---------- Guardado ----------
  function guardarAhora() {
    clearTimeout(temporizador);
    const texto = area.value;
    if (borrada || texto === guardado) return cola;
    if (!actual && !texto.trim()) return cola;          // nota nueva todavía en blanco: no se crea
    guardado = texto;
    cola = cola.then(async () => {
      if (borrada) return;
      if (actual) await datos.actualizar(actual, texto);
      else actual = await datos.crear(texto);
      if (area.value === guardado) { datos.soltarRescate(); mostrar('Guardado'); }
    }).catch((e) => { console.error('No se pudo guardar la nota', e); mostrar('Error al guardar'); });
    return cola;
  }

  area.addEventListener('input', () => {
    mostrar('Guardando…');
    datos.apuntarRescate(actual?.id ?? null, area.value);
    clearTimeout(temporizador);
    temporizador = setTimeout(guardarAhora, ESPERA_GUARDADO);
  });

  const alOcultar = () => { if (document.hidden) guardarAhora(); };
  document.addEventListener('visibilitychange', alOcultar);
  window.addEventListener('pagehide', guardarAhora);

  // ---------- Cerrar ----------
  async function terminar() {
    if (cerrado) return;
    cerrado = true;
    quitarAtras();
    window.removeEventListener('popstate', terminar);
    window.removeEventListener('pagehide', guardarAhora);
    document.removeEventListener('visibilitychange', alOcultar);
    const vacia = !area.value.trim();
    editor.remove();                                    // la pantalla se cierra al instante
    document.body.classList.remove('editando-nota');
    await guardarAhora();
    await cola;
    datos.soltarRescate();
    if (!borrada && actual && vacia && !tieneAdjunto(actual)) await datos.quitar(actual.id);   // sin notas en blanco
    alCerrar?.();
  }

  // El gesto/botón atrás del sistema cierra el editor: añadimos una entrada al historial
  history.pushState({ notaAbierta: true }, '', location.href);
  window.addEventListener('popstate', terminar);
  const quitarAtras = apilar(() => { history.back(); return true; }, editor);   // gesto de borde = botón atrás
  btnAtras.addEventListener('click', () => history.back());

  // ---------- Menú ··· ----------
  async function borrarNota() {
    await guardarAhora();
    await cola;
    const copia = actual ? { ...actual } : null;
    if (actual) await datos.quitar(actual.id);
    borrada = true;
    datos.soltarRescate();
    history.back();
    if (copia) {
      toast('Nota borrada', { texto: 'Deshacer', fn: async () => { await datos.restaurar(copia); alCambiar?.(); } });
    }
  }

  btnMenu.addEventListener('click', () => {
    const opciones = [];
    if (area.value.trim()) {
      opciones.push({
        texto: actual?.fijada ? 'Desfijar' : 'Fijar',
        fn: async () => {
          await guardarAhora();
          await cola;
          if (actual) { await datos.fijar(actual); toast(actual.fijada ? 'Nota fijada' : 'Nota desfijada'); }
        },
      });
      opciones.push({ texto: 'Copiar todo', fn: () => copiar(area.value) });
    }
    if (actual && tieneAdjunto(actual)) {
      opciones.push({ texto: 'Quitar adjunto', fn: async () => { await cola; aplicar(actual, null); await datos.guardarNota(actual); pintarAdjunto(); } });
    }
    opciones.push({ texto: 'Borrar', peligro: true, fn: borrarNota });
    hoja(datos.titulo(area.value) || 'Nota nueva', opciones);
  });

  // Una nota nueva se abre con el teclado: focus() síncrono, dentro del toque que la abrió
  if (!nota) area.focus();
}
