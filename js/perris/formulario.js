// Hoja de formulario de Perris: sirve para apuntar una deuda, añadir una a una persona,
// registrar un pago y editar un movimiento (cambia qué campos se ven). Vive DENTRO de la
// pantalla (no pegada al body) para que el teclado de iOS no la tape.
import { apilar } from '../atras.js';
import { limpiarNombre, clavePersona, parseCentimos } from './datos.js';
import { filaAdjunto } from '../adjuntos.js';
import { iconos } from '../icons.js';

/**
 * @param {HTMLElement} el   pantalla donde se monta
 * @param {object} o
 *   titulo, boton         textos
 *   nombre, personaFija   nombre inicial; si es fija no se puede cambiar
 *   nombres               nombres ya existentes (sugerencias)
 *   mostrarTipo, tipo     selector "Me debe / Le debo" y su valor inicial
 *   cantidad, concepto    valores iniciales (cantidad como texto, p. ej. "23,50")
 *   validar(centimos)     devuelve un texto de error o null
 *   adjunto               movimiento que se edita (para mostrar su foto o archivo)
 *   alGuardar({persona, centimos, concepto, tipo, adjunto})   adjunto: undefined = sin cambios, null = quitarlo
 *   autoguardar           true al editar un movimiento que ya existe: se guarda solo (medio segundo después de
 *                         cada cambio, si los datos son válidos) y al cerrar. Las deudas y pagos NUEVOS siguen
 *                         esperando al botón ✓: una cantidad a medio escribir no debe apuntarse como deuda.
 */
export function abrirFormulario(el, o) {
  let tipo = o.tipo ?? 'me-deben';

  const fondo = document.createElement('div');
  fondo.className = 'perris-fondo';
  const panel = document.createElement('form');
  panel.className = 'perris-panel';
  panel.noValidate = true;

  // Cabecera: título a la izquierda; a la derecha, guardar y salir, solo con iconos
  const barra = document.createElement('div');
  barra.className = 'perris-barra';
  const titulo = document.createElement('p');
  titulo.className = 'perris-titulo';
  titulo.textContent = o.titulo;
  barra.append(titulo);
  panel.append(barra);

  /** Campo con etiqueta y su sitio para el error. */
  function campo(etiqueta, input) {
    const c = document.createElement('label');
    c.className = 'perris-campo';
    const t = document.createElement('span');
    t.textContent = etiqueta;
    const err = document.createElement('small');
    err.className = 'perris-error';
    err.setAttribute('role', 'alert');
    c.append(t, input, err);
    return { c, err, input, mostrar(msg) { err.textContent = msg ?? ''; input.setAttribute('aria-invalid', String(Boolean(msg))); } };
  }
  const entrada = (extra) => Object.assign(document.createElement('input'), { type: 'text', className: 'perris-input', ...extra });

  // Persona (con sugerencias)
  const persona = campo('Persona', entrada({ value: o.nombre ?? '', placeholder: 'Nombre', maxLength: 60 }));
  persona.input.setAttribute('autocapitalize', 'words');
  persona.input.setAttribute('enterkeyhint', 'next');
  const sugerencias = document.createElement('div');
  sugerencias.className = 'perris-sugerencias';
  function pintarSugerencias() {
    const q = clavePersona(persona.input.value);
    const lista = (o.nombres ?? []).filter((n) => clavePersona(n) !== q && clavePersona(n).includes(q)).slice(0, 6);
    sugerencias.replaceChildren(...lista.map((n) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = n;
      b.addEventListener('click', () => { persona.input.value = n; persona.mostrar(''); pintarSugerencias(); cantidad.input.focus(); });
      return b;
    }));
    sugerencias.hidden = !lista.length;
  }
  persona.input.addEventListener('input', () => { persona.mostrar(''); pintarSugerencias(); });

  // Cantidad
  const cantidad = campo('Cantidad (€)', entrada({ value: o.cantidad ?? '', placeholder: '0,00' }));
  cantidad.input.setAttribute('inputmode', 'decimal');
  cantidad.input.setAttribute('enterkeyhint', 'next');
  cantidad.input.addEventListener('input', () => cantidad.mostrar(''));

  // Concepto
  const concepto = campo('Concepto', entrada({ value: o.concepto ?? '', placeholder: 'Opcional (cena, gasolina…)', maxLength: 80 }));
  concepto.input.setAttribute('autocapitalize', 'sentences');
  concepto.input.setAttribute('enterkeyhint', 'done');

  // Tipo
  const tipos = document.createElement('div');
  tipos.className = 'perris-tipos';
  const botonesTipo = [['me-deben', 'Me debe'], ['debo', 'Le debo']].map(([id, texto]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.tipo = id;
    b.textContent = texto;
    b.addEventListener('click', () => { tipo = id; marcarTipo(); programar(); });
    return b;
  });
  tipos.append(...botonesTipo);
  const marcarTipo = () => botonesTipo.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tipo === tipo)));
  marcarTipo();

  const cancelar = Object.assign(document.createElement('button'), { type: 'button', className: 'perris-icono salir' });
  cancelar.innerHTML = iconos.cerrar;
  cancelar.setAttribute('aria-label', o.autoguardar ? 'Cerrar' : 'Salir sin guardar');
  const guardar = Object.assign(document.createElement('button'), { type: 'submit', className: 'perris-icono guardar' });
  guardar.innerHTML = iconos.check;
  guardar.setAttribute('aria-label', o.boton ?? 'Guardar');
  barra.append(guardar, cancelar);

  if (!o.personaFija) panel.append(persona.c, sugerencias);
  const adjunto = filaAdjunto({ inicial: o.adjunto ?? null, area: concepto.input, alCambiar: () => { versionAdjunto++; programar(); } });
  panel.append(cantidad.c, concepto.c, adjunto.el);
  if (o.mostrarTipo) panel.append(tipos);
  fondo.append(panel);
  el.append(fondo);
  pintarSugerencias();

  // ---------- Guardado automático (solo al editar) ----------
  const ESPERA_GUARDADO = 500;
  let versionAdjunto = 0;
  let temporizador;
  let cola = Promise.resolve();
  /** Lo escrito, si es válido (sin enseñar errores: eso solo al pulsar ✓). */
  function leerValido() {
    const nombre = o.personaFija ? o.nombre : limpiarNombre(persona.input.value);
    const r = parseCentimos(cantidad.input.value);
    if (!nombre || r.error || (o.validar && o.validar(r.centimos))) return null;
    return { persona: nombre, centimos: r.centimos, concepto: limpiarNombre(concepto.input.value), tipo, adjunto: adjunto.valor() };
  }
  const firma = (v) => JSON.stringify([v.persona, v.centimos, v.concepto, v.tipo, versionAdjunto]);
  let ultimo = o.autoguardar ? (leerValido() && firma(leerValido())) : null;
  function guardarYa() {
    clearTimeout(temporizador);
    const v = o.autoguardar && leerValido();
    if (!v || firma(v) === ultimo) return cola;
    ultimo = firma(v);
    cola = cola.then(() => o.alGuardar(v)).catch((e) => { console.error('No se pudo guardar el movimiento', e); });
    return cola;
  }
  function programar() {
    if (!o.autoguardar) return;
    clearTimeout(temporizador);
    temporizador = setTimeout(guardarYa, ESPERA_GUARDADO);
  }
  for (const c of [persona, cantidad, concepto]) c.input.addEventListener('input', programar);
  const alOcultar = () => { if (document.hidden) guardarYa(); };
  if (o.autoguardar) {
    document.addEventListener('visibilitychange', alOcultar);
    window.addEventListener('pagehide', guardarYa);
  }

  const quitarAtras = apilar(() => { cerrar(); return true; }, fondo);
  const cerrar = () => {
    guardarYa();                                                   // al editar, lo último válido no se pierde
    document.removeEventListener('visibilitychange', alOcultar);
    window.removeEventListener('pagehide', guardarYa);
    quitarAtras();
    fondo.remove();
  };
  cancelar.addEventListener('click', cerrar);
  fondo.addEventListener('click', (e) => { if (e.target === fondo) cerrar(); });

  panel.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nombre = o.personaFija ? o.nombre : limpiarNombre(persona.input.value);
    persona.mostrar('');
    cantidad.mostrar('');                                          // limpia errores de un intento anterior
    let ok = true;
    if (!nombre) { persona.mostrar('Escribe un nombre'); ok = false; }
    const r = parseCentimos(cantidad.input.value);
    let error = r.error ?? (o.validar ? o.validar(r.centimos) : null);
    if (error) { cantidad.mostrar(error); ok = false; }
    if (!ok) { (!nombre ? persona : cantidad).input.focus(); return; }
    guardar.disabled = true;                                       // evita el doble toque
    if (o.autoguardar) { cerrar(); return; }                       // cerrar ya guarda lo que falte
    cerrar();
    await o.alGuardar({ persona: nombre, centimos: r.centimos, concepto: limpiarNombre(concepto.input.value), tipo, adjunto: adjunto.valor() });
  });

  // El teclado se abre dentro del toque que abrió la hoja (síncrono)
  const primero = o.personaFija || o.nombre ? cantidad.input : persona.input;
  primero.focus();
  if (primero === cantidad.input && cantidad.input.value) cantidad.input.select();
}
