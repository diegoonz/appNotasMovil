// Alta y edición de un elemento de Claude: pantalla completa con el texto y, si quieres, una foto.
// Se guarda solo, como en Notas: medio segundo después de dejar de escribir, al adjuntar y al cerrar.
// Uno nuevo no se crea hasta que hay texto o adjunto; nunca se guarda vacío.
import { iconos } from '../icons.js';
import { apilar } from '../atras.js';
import { borrador } from '../borradores.js';
import { aplicar, tieneAdjunto, nodoAdjunto, controlAdjunto } from '../adjuntos.js';
import * as datos from './datos.js';

export function abrirFormulario(raiz, { item = null, alCerrar }) {
  let adjunto = item && tieneAdjunto(item) ? { imagen: item.imagen, archivo: item.archivo, archivoNombre: item.archivoNombre } : null;
  if (adjunto) for (const k of Object.keys(adjunto)) if (adjunto[k] === undefined) delete adjunto[k];
  const ESPERA_GUARDADO = 500;
  let actual = item;                   // el elemento ya guardado (null mientras uno nuevo está en blanco)
  let creadoAqui = false;
  let versionAdjunto = 0;
  let temporizador;
  let cola = Promise.resolve();
  let cerrado = false;

  const form = document.createElement('form');
  form.className = 'nota-editor claude-form';

  const cab = document.createElement('header');
  cab.className = 'cabecera';
  cab.innerHTML = `
    <button class="atras" type="button" aria-label="Atrás">${iconos.izquierda}<span>Atrás</span></button>
    <span class="nota-relleno"></span>
    <button class="texto-btn" type="button">Listo</button>`;

  const estado = document.createElement('p');
  estado.className = 'nota-estado';
  estado.setAttribute('aria-live', 'polite');
  estado.textContent = item ? 'Guardado' : '';

  const area = document.createElement('textarea');
  area.className = 'nota-area';
  area.setAttribute('aria-label', 'Enlace o idea');
  area.placeholder = 'Pega un enlace o escribe una idea… Usa #etiquetas';
  area.value = item?.texto ?? '';

  const previa = document.createElement('div');
  previa.className = 'claude-previa';

  const pie = document.createElement('div');
  pie.className = 'claude-pie';
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.innerHTML = `${iconos.clip}<span>Foto o archivo</span>`;
  pie.append(boton);

  form.append(cab, estado, area, previa, pie);
  raiz.append(form);
  document.body.classList.add('editando-nota');

  function pintarPrevia() {
    previa.replaceChildren();
    previa.hidden = !adjunto;
    if (!adjunto) return;
    const quitar = document.createElement('button');
    quitar.type = 'button';
    quitar.className = 'barra-cancelar';
    quitar.textContent = 'Quitar adjunto';
    quitar.addEventListener('click', () => { adjunto = null; versionAdjunto++; pintarPrevia(); guardarAhora(); });
    previa.append(nodoAdjunto(adjunto), quitar);
  }
  pintarPrevia();

  controlAdjunto({ boton, area, alCambiar: (a) => { adjunto = a; versionAdjunto++; pintarPrevia(); guardarAhora(); } });

  // El borrador solo vale mientras no se ha creado: luego lo guarda el guardado automático (si no, saldría repetido)
  const borr = item ? null : borrador(area, 'claude:nuevo', { activo: () => !actual });

  // ---------- Guardado automático ----------
  const firma = () => `${area.value}\u0000${versionAdjunto}`;
  let guardado = item ? firma() : '';            // uno nuevo con borrador recuperado se guarda al cerrar
  function guardarAhora() {
    clearTimeout(temporizador);
    const texto = area.value;
    const adj = adjunto;
    const clave = firma();
    if (clave === guardado) return cola;
    if (!texto.trim() && !adj) return cola;                        // vacío: ni se crea ni se pisa lo guardado
    guardado = clave;
    estado.textContent = 'Guardando…';
    cola = cola.then(async () => {
      if (actual) {
        const nuevo = aplicar({ ...actual, texto }, adj);
        // La url se vuelve a sacar del texto; solo se conserva si nunca estuvo escrita en él
        if (datos.extraerUrl(actual.texto)) delete nuevo.url;
        await datos.actualizar(nuevo);
        actual = nuevo;
      } else {
        actual = await datos.crear({ texto, adjunto: adj });
        creadoAqui = true;
        borr?.borrar();
      }
      if (firma() === guardado) estado.textContent = 'Guardado';
    }).catch((err) => { console.error('No se pudo guardar', err); estado.textContent = 'Error al guardar'; guardado = ''; });
    return cola;
  }
  area.addEventListener('input', () => {
    estado.textContent = 'Guardando…';
    clearTimeout(temporizador);
    temporizador = setTimeout(guardarAhora, ESPERA_GUARDADO);
  });
  const alOcultar = () => { if (document.hidden) guardarAhora(); };
  document.addEventListener('visibilitychange', alOcultar);
  window.addEventListener('pagehide', guardarAhora);

  const quitarAtras = apilar(() => { cerrar(); return true; }, form);
  async function cerrar() {
    if (cerrado) return;
    cerrado = true;
    quitarAtras();
    document.removeEventListener('visibilitychange', alOcultar);
    window.removeEventListener('pagehide', guardarAhora);
    const vacio = !area.value.trim() && !adjunto;
    form.remove();
    document.body.classList.remove('editando-nota');
    await guardarAhora();
    await cola;
    borr?.soltar();
    // Uno nuevo que se ha vuelto a dejar en blanco no se queda guardado
    if (vacio && creadoAqui && actual) { await datos.quitar(actual.id); borr?.borrar(); }
    alCerrar?.();
  }
  cab.querySelector('.atras').addEventListener('click', cerrar);
  cab.querySelector('.texto-btn').addEventListener('click', cerrar);
  form.addEventListener('submit', (e) => e.preventDefault());

  if (!item) area.focus();
}
