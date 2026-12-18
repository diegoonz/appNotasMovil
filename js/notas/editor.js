// Editor de una nota: pantalla completa encima de la lista, con un área de texto con formato
// (negrita y subrayado), guardado automático y botón atrás del sistema (history) además del de la cabecera.
// La primera línea se ve como título (ver CSS: ::first-line).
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

/** Pone en el área el contenido guardado: con formato si lo tiene; si no, el texto plano, línea a línea. */
function cargar(area, nota) {
  area.replaceChildren();
  if (nota?.html) { area.innerHTML = datos.limpiarHtml(nota.html); return; }
  for (const linea of String(nota?.texto ?? '').split(/\r?\n/)) {
    const d = document.createElement('div');
    if (linea) d.textContent = linea; else d.append(document.createElement('br'));   // textContent: nunca HTML
    area.append(d);
  }
}

/**
 * Abre el editor. `nota` = nota existente, o null para una nueva (que no se crea
 * en la base de datos hasta que se escribe algo).
 * alCerrar() se llama cuando ya se ha guardado todo; alCambiar() tras borrar.
 */
export function abrirEditor(raiz, { nota = null, alCerrar, alCambiar }) {
  let actual = nota;
  let guardado = nota ? `${nota.texto}\u0000${nota.html ?? ''}` : '';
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
    <button class="icono-btn nota-formato" type="button" data-cmd="bold" aria-label="Negrita"><b>N</b></button>
    <button class="icono-btn nota-formato" type="button" data-cmd="underline" aria-label="Subrayado"><u>S</u></button>
    <button class="icono-btn" type="button" aria-label="Adjuntar foto o archivo">${iconos.clip}</button>
    <button class="icono-btn" type="button" aria-label="Más opciones">${iconos.puntos}</button>`;
  const btnAtras = cab.querySelector('.atras');
  const botonesFormato = [...cab.querySelectorAll('.nota-formato')];
  const btnClip = cab.querySelector('[aria-label="Adjuntar foto o archivo"]');
  const btnMenu = cab.querySelector('[aria-label="Más opciones"]');

  const estado = document.createElement('p');
  estado.className = 'nota-estado';
  estado.setAttribute('aria-live', 'polite');
  estado.textContent = nota ? 'Guardado' : '';

  // contenteditable: el formato se guarda aparte (html); el texto sin formato sale de innerText
  const area = document.createElement('div');
  area.className = 'nota-area';
  area.contentEditable = 'true';
  area.setAttribute('role', 'textbox');
  area.setAttribute('aria-multiline', 'true');
  area.setAttribute('aria-label', 'Texto de la nota');
  area.setAttribute('autocapitalize', 'sentences');
  area.spellcheck = true;
  area.dataset.placeholder = 'Empieza a escribir…';
  cargar(area, nota);

  const leerTexto = () => area.innerText.replace(/\n$/, '');
  const leerHtml = () => datos.limpiarHtml(area.innerHTML);
  const firma = () => `${leerTexto()}\u0000${leerHtml()}`;
  if (nota) guardado = firma();          // lo cargado tal cual: abrir y cerrar no cambia la fecha de edición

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

  // ---------- Formato: negrita y subrayado sobre lo seleccionado ----------
  // El toque no debe quitar la selección del texto: por eso se cancela el mousedown
  for (const b of botonesFormato) {
    b.addEventListener('mousedown', (e) => e.preventDefault());
    b.addEventListener('click', () => {
      area.focus();
      document.execCommand(b.dataset.cmd, false);
      area.dispatchEvent(new Event('input'));
    });
  }

  // Pegar: solo texto plano (lo que venga de una web no trae sus estilos). Con archivo lo gestiona adjuntos.
  area.addEventListener('paste', (e) => {
    if (e.clipboardData?.files?.length) return;
    e.preventDefault();
    document.execCommand('insertText', false, e.clipboardData?.getData('text/plain') ?? '');
  });

  // ---------- Adjuntar (clip o pegar una foto/archivo en el texto) ----------
  controlAdjunto({
    boton: btnClip, area,
    alCambiar: (adj) => {
      if (!adj) return;
      cola = cola.then(async () => {
        if (borrada) return;
        if (actual) { aplicar(actual, adj); actual.editada = Date.now(); await datos.guardarNota(actual); }   // el texto lo guarda guardarAhora
        else { const t = leerTexto(); const h = leerHtml(); actual = await datos.crear(t, adj, h); guardado = firma(); }
        pintarAdjunto();
        mostrar('Guardado');
      }).catch((e) => { console.error('No se pudo adjuntar', e); mostrar('Error al guardar'); });
    },
  });

  // ---------- Guardado ----------
  function guardarAhora() {
    clearTimeout(temporizador);
    const texto = leerTexto();
    const html = leerHtml();
    const clave = `${texto}\u0000${html}`;
    if (borrada || clave === guardado) return cola;
    if (!actual && !texto.trim()) return cola;          // nota nueva todavía en blanco: no se crea
    guardado = clave;
    cola = cola.then(async () => {
      if (borrada) return;
      if (actual) await datos.actualizar(actual, texto, html);
      else actual = await datos.crear(texto, null, html);
      if (firma() === guardado) { datos.soltarRescate(); mostrar('Guardado'); }
    }).catch((e) => { console.error('No se pudo guardar la nota', e); mostrar('Error al guardar'); });
    return cola;
  }

  area.addEventListener('input', () => {
    mostrar('Guardando…');
    datos.apuntarRescate(actual?.id ?? null, leerTexto(), leerHtml());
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
    const vacia = !leerTexto().trim();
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
    if (leerTexto().trim()) {
      opciones.push({
        texto: actual?.fijada ? 'Desfijar' : 'Fijar',
        fn: async () => {
          await guardarAhora();
          await cola;
          if (actual) { await datos.fijar(actual); toast(actual.fijada ? 'Nota fijada' : 'Nota desfijada'); }
        },
      });
      opciones.push({ texto: 'Copiar todo', fn: () => copiar(leerTexto()) });
    }
    if (actual && tieneAdjunto(actual)) {
      opciones.push({ texto: 'Quitar adjunto', fn: async () => { await cola; aplicar(actual, null); await datos.guardarNota(actual); pintarAdjunto(); } });
    }
    opciones.push({ texto: 'Borrar', peligro: true, fn: borrarNota });
    hoja(datos.titulo(leerTexto()) || 'Nota nueva', opciones);
  });

  // Una nota nueva se abre con el teclado: focus() síncrono, dentro del toque que la abrió
  if (!nota) area.focus();
}
