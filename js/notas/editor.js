// Editor de una nota: pantalla completa encima de la lista, con texto con formato (como Notas del iPhone:
// título, encabezado, subencabezado, cuerpo, listas, tareas, negrita, cursiva, subrayado y tachado),
// guardado automático y botón atrás del sistema (history) además del de la cabecera.
// La primera línea se ve como título (ver CSS: .nota-area > div:first-child).
// También lo usa la hoja «Sin fecha» de la Agenda (con otra `fuente` de datos).
import { iconos } from '../icons.js';
import { hoja, toast } from '../ui.js';
import { apilar } from '../atras.js';
import { agregar, opcionesQuitar, tieneAdjunto, botonesAdjuntos, controlAdjunto, AVISO_UN_ARCHIVO } from '../adjuntos.js';
import * as datosNotas from './datos.js';
import { prepararArea, textoDeLineas, textoConMarcas, deLineas, sinFormato } from './formato.js';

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

const ESTILOS = [['h1', 'Título'], ['h2', 'Encabezado'], ['h3', 'Subencabezado'], ['div', 'Cuerpo']];
const FORMATOS = [['bold', '<b>N</b>', 'Negrita'], ['italic', '<i>K</i>', 'Cursiva'], ['underline', '<u>S</u>', 'Subrayado'], ['strikeThrough', '<s>T</s>', 'Tachado']];
const LISTAS = [['vinetas', '•', 'Lista con viñetas'], ['guiones', '–', 'Lista con guiones'], ['numerada', '1.', 'Lista numerada']];

/**
 * Abre el editor. `nota` = nota existente, o null para una nueva (que no se crea
 * en la base de datos hasta que se escribe algo).
 * alCerrar() se llama cuando ya se ha guardado todo; alCambiar() tras borrar.
 * `fuente` = de dónde salen y adónde van los datos (por defecto, las notas). Debe tener:
 *   crear(texto, adjunto, html), actualizar(reg, texto, html), guardarNota(reg), quitar(id), restaurar(reg),
 *   apuntarRescate(id, texto, html), soltarRescate(), titulo(texto) y, si se puede fijar, fijar(reg).
 * `textos` = { nueva, marcador, borrar, borrada } para cambiar lo que se lee.
 */
export function abrirEditor(raiz, { nota = null, alCerrar, alCambiar, fuente = datosNotas, textos = {} }) {
  const datos = fuente;
  const t = { nueva: 'Nota nueva', marcador: 'Empieza a escribir…', borrar: 'Borrar', borrada: 'Nota borrada', ...textos };
  let actual = nota;
  let guardado = '';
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
    <button class="icono-btn nota-aa" type="button" aria-label="Formato" aria-expanded="false">Aa</button>
    <button class="icono-btn nota-tareas" type="button" aria-label="Lista de tareas" aria-pressed="false">${iconos.tareas}</button>
    <button class="icono-btn" type="button" aria-label="Adjuntar foto o archivo">${iconos.clip}</button>
    <button class="icono-btn" type="button" aria-label="Más opciones">${iconos.puntos}</button>`;
  const btnAtras = cab.querySelector('.atras');
  const btnAa = cab.querySelector('.nota-aa');
  const btnTareas = cab.querySelector('.nota-tareas');
  const btnClip = cab.querySelector('[aria-label="Adjuntar foto o archivo"]');
  const btnMenu = cab.querySelector('[aria-label="Más opciones"]');

  // Panel de formato (como el «Aa» de Notas): estilos de párrafo, formato de letra y listas
  const panel = document.createElement('div');
  panel.className = 'nota-panel';
  panel.hidden = true;
  const boton = (clase, html, etiqueta, dato) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = clase;
    b.innerHTML = html;
    b.setAttribute('aria-label', etiqueta);
    b.setAttribute('aria-pressed', 'false');
    Object.assign(b.dataset, dato);
    return b;
  };
  const filaEstilos = document.createElement('div');
  filaEstilos.className = 'nota-estilos';
  for (const [tipo, nombre] of ESTILOS) {
    const b = boton(`nota-estilo e-${tipo}`, '', nombre, { estilo: tipo });
    b.textContent = nombre;
    filaEstilos.append(b);
  }
  const filaFormato = document.createElement('div');
  filaFormato.className = 'nota-fila';
  const grupoLetra = document.createElement('div');
  grupoLetra.className = 'nota-grupo';
  for (const [cmd, html, nombre] of FORMATOS) grupoLetra.append(boton('nota-formato', html, nombre, { cmd }));
  const grupoListas = document.createElement('div');
  grupoListas.className = 'nota-grupo';
  for (const [tipo, html, nombre] of LISTAS) grupoListas.append(boton('nota-formato', html, nombre, { estilo: tipo }));
  filaFormato.append(grupoLetra, grupoListas);
  panel.append(filaEstilos, filaFormato);

  const estado = document.createElement('p');
  estado.className = 'nota-estado';
  estado.setAttribute('aria-live', 'polite');
  estado.textContent = nota ? 'Guardado' : '';

  // contenteditable: el formato se guarda aparte (html); el texto sin formato sale del modelo de líneas
  const area = document.createElement('div');
  area.className = 'nota-area';
  area.contentEditable = 'true';
  area.setAttribute('role', 'textbox');
  area.setAttribute('aria-multiline', 'true');
  area.setAttribute('aria-label', 'Texto');
  area.setAttribute('autocapitalize', 'sentences');
  area.spellcheck = true;
  area.style.setProperty('--marcador', JSON.stringify(t.marcador));

  // Primero el formato (su «input» deja el área en orden antes de que se guarde)
  const fmt = prepararArea(area, { alCambiar: () => alEscribir() });
  if (nota?.html) fmt.poner(nota.html); else fmt.ponerTexto(nota?.texto ?? '');

  const leer = () => {
    const lineas = fmt.lineas();
    return { texto: textoDeLineas(lineas), html: deLineas(lineas) };
  };
  const leerTexto = () => leer().texto;
  const firma = () => { const l = leer(); return `${l.texto}\u0000${l.html}`; };
  guardado = nota ? firma() : '';        // lo cargado tal cual: abrir y cerrar no cambia la fecha de edición

  const zonaAdjunto = document.createElement('div');
  zonaAdjunto.className = 'nota-adjunto';
  function pintarAdjunto() {
    const botones = actual ? botonesAdjuntos(actual, 'nota-foto') : [];
    zonaAdjunto.replaceChildren(...botones);
    zonaAdjunto.hidden = !botones.length;
  }
  editor.append(cab, panel, estado, zonaAdjunto, area);
  raiz.append(editor);
  document.body.classList.add('editando-nota');

  const mostrar = (x) => { estado.textContent = x; };
  pintarAdjunto();

  // ---------- Barra de formato ----------
  // El toque no debe quitar la selección ni cerrar el teclado: por eso se cancela el pointerdown/mousedown
  const sinRobarFoco = (b) => { for (const ev of ['pointerdown', 'mousedown']) b.addEventListener(ev, (e) => e.preventDefault()); };
  for (const b of [btnAa, btnTareas, ...panel.querySelectorAll('button')]) sinRobarFoco(b);

  btnAa.addEventListener('click', () => {
    panel.hidden = !panel.hidden;
    btnAa.setAttribute('aria-expanded', String(!panel.hidden));
    marcarBotones();
  });
  btnTareas.addEventListener('click', () => { fmt.estilo('tareas'); marcarBotones(); });
  panel.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.cmd) {
      if (!fmt.formato(b.dataset.cmd)) toast('El título ya va en negrita');
    } else if (b.dataset.estilo) fmt.estilo(b.dataset.estilo);
    marcarBotones();
  });

  function marcarBotones() {
    const s = fmt.estado();
    btnTareas.setAttribute('aria-pressed', String(s.tipo === 'tareas'));
    if (panel.hidden) return;
    for (const b of panel.querySelectorAll('button')) {
      const activo = b.dataset.cmd ? s[b.dataset.cmd] : b.dataset.estilo === s.tipo;
      b.setAttribute('aria-pressed', String(Boolean(activo)));
    }
  }
  const alMoverCursor = () => { if (!cerrado) marcarBotones(); };
  document.addEventListener('selectionchange', alMoverCursor);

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
        if (actual) { if (agregar(actual, adj)) toast(AVISO_UN_ARCHIVO); actual.editada = Date.now(); await datos.guardarNota(actual); }   // el texto lo guarda guardarAhora
        else { const l = leer(); actual = await datos.crear(l.texto, adj, l.html); guardado = firma(); }
        pintarAdjunto();
        mostrar('Guardado');
      }).catch((e) => { console.error('No se pudo adjuntar', e); mostrar('Error al guardar'); });
    },
  });

  // ---------- Guardado ----------
  function guardarAhora() {
    clearTimeout(temporizador);
    const { texto, html } = leer();
    const clave = `${texto}\u0000${html}`;
    if (borrada || clave === guardado) return cola;
    if (!actual && !texto.trim()) return cola;          // nota nueva todavía en blanco: no se crea
    guardado = clave;
    cola = cola.then(async () => {
      if (borrada) return;
      if (actual) await datos.actualizar(actual, texto, html);
      else actual = await datos.crear(texto, null, html);
      if (firma() === guardado) { datos.soltarRescate(); mostrar('Guardado'); }
    }).catch((e) => { console.error('No se pudo guardar', e); mostrar('Error al guardar'); });
    return cola;
  }

  function alEscribir() {
    mostrar('Guardando…');
    const { texto, html } = leer();
    datos.apuntarRescate(actual?.id ?? null, texto, html);
    clearTimeout(temporizador);
    temporizador = setTimeout(guardarAhora, ESPERA_GUARDADO);
  }
  area.addEventListener('input', alEscribir);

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
    document.removeEventListener('selectionchange', alMoverCursor);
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
      toast(t.borrada, { texto: 'Deshacer', fn: async () => { await datos.restaurar(copia); alCambiar?.(); } });
    }
  }

  btnMenu.addEventListener('click', () => {
    const opciones = [];
    if (leerTexto().trim()) {
      if (datos.fijar) {
        opciones.push({
          texto: actual?.fijada ? 'Desfijar' : 'Fijar',
          fn: async () => {
            await guardarAhora();
            await cola;
            if (actual) { await datos.fijar(actual); toast(actual.fijada ? 'Nota fijada' : 'Nota desfijada'); }
          },
        });
      }
      opciones.push({ texto: 'Copiar todo', fn: () => copiar(textoConMarcas(fmt.lineas())) });
      // Para limpiar las notas que se quedaron en negrita con la versión anterior
      opciones.push({ texto: 'Quitar negrita y demás formato', fn: () => { fmt.poner(deLineas(sinFormato(fmt.lineas()))); alEscribir(); } });
    }
    if (actual && tieneAdjunto(actual)) {
      opciones.push(...opcionesQuitar(actual, async (r) => { await cola; await datos.guardarNota(r); pintarAdjunto(); }));
    }
    opciones.push({ texto: t.borrar, peligro: true, fn: borrarNota });
    hoja(datos.titulo(leerTexto()) || t.nueva, opciones);
  });

  // Una nota nueva se abre con el teclado: focus() síncrono, dentro del toque que la abrió
  if (!nota) { area.focus(); fmt.cursorAlFinal(); }
}
