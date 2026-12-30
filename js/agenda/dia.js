// Pantalla de un día: horas arriba, sueltas en un recuadro y listas de tareas, cada una con su tick.
import { iconos } from '../icons.js';
import { toast, hoja } from '../ui.js';
import { sumar, relativa, nombreDia, diaMes } from '../fechas.js';
import * as datos from './datos.js';
import { tipoDe } from './analizar.js';
import { borrador } from '../borradores.js';
import { agregar, quitarTodos, tieneAdjunto, nodoAdjunto, botonesAdjuntos, controlAdjunto } from '../adjuntos.js';

export async function pintarDia(el, { fecha, ir, volver }) {
  const rel = relativa(fecha);
  let editando = null;      // apunte que se está editando (o null)
  let hora = null;          // hora opcional del próximo apunte
  let adjs = [];            // fotos o archivo que se sumarán al próximo apunte (o al que se está editando)
  let previo = { texto: '', hora: null, adjs: [] };   // lo que había a medias antes de editar

  // ---------- Cabecera ----------
  const cab = document.createElement('header');
  cab.className = 'cabecera';
  cab.innerHTML = `
    <button class="atras" type="button" aria-label="Atrás">${iconos.izquierda}<span>Atrás</span></button>
    <div class="titulos"><h1></h1><p class="sub"></p></div>
    <button class="icono-btn" type="button" data-d="-1" aria-label="Día anterior">${iconos.izquierda}</button>
    <button class="icono-btn" type="button" data-d="1" aria-label="Día siguiente">${iconos.derecha}</button>`;
  cab.querySelector('h1').textContent = rel ?? nombreDia(fecha);
  cab.querySelector('.sub').textContent = rel ? `${nombreDia(fecha)}, ${diaMes(fecha)}` : diaMes(fecha);
  cab.querySelector('.atras').addEventListener('click', volver);
  cab.addEventListener('click', (e) => {
    const b = e.target.closest('[data-d]');
    if (b) ir('dia', sumar(fecha, Number(b.dataset.d)));
  });

  // ---------- Lista de apuntes ----------
  // Tres bloques: primero lo que tiene hora (rojo, arriba del todo), luego las sueltas en un recuadro
  // y al final cada «Lista de tareas» en su propio botón. Lo hecho se ve gris y sin tick.
  const zona = document.createElement('div');
  zona.className = 'chat-mensajes ag-zona';

  async function recargar({ abajo = true } = {}) {
    const items = await datos.itemsDia(fecha);
    // El apunte en edición pasa a ser el recién leído (si no, un guardado automático pisaría su tick)
    if (editando) editando = items.find((x) => x.id === editando.id) ?? editando;
    zona.replaceChildren();
    if (!items.length) {
      const v = document.createElement('p');
      v.className = 'dia-vacio';
      v.textContent = 'Nada apuntado este día. Escribe abajo lo que tengas que hacer.';
      zona.append(v);
    }
    const { horas, sueltas, listas } = datos.agrupar(items);
    if (horas.length) zona.append(bloque('ag-horas', 'Con hora', horas.map(filaHora)));
    if (sueltas.length) zona.append(bloque('ag-sueltas', 'Para hacer', [filaSueltas(sueltas)]));
    for (const l of listas) zona.append(tarjetaLista(l));
    if (abajo) zona.scrollTop = 0;                                // lo nuevo queda arriba de «Para hacer»
  }

  function bloque(clase, titulo, nodos) {
    const s = document.createElement('section');
    s.className = `ag-bloque ${clase}`;
    const h = document.createElement('h2');
    h.textContent = titulo;
    s.append(h, ...nodos);
    return s;
  }

  /** Dentro de la casilla: vacía si falta por hacer; con el icono de confirmación si está hecho. */
  function pintarCasilla(tick, hecho) {
    tick.innerHTML = hecho ? `<i>${iconos.check}</i>` : '<i></i>';
  }

  function casilla(hecho, onClick, nombre) {
    const tick = document.createElement('button');
    tick.type = 'button';
    tick.className = 'tick';
    tick.setAttribute('aria-label', hecho ? `Desmarcar: ${nombre}` : `Marcar como hecho: ${nombre}`);
    tick.setAttribute('aria-pressed', String(hecho));
    pintarCasilla(tick, hecho);
    tick.addEventListener('click', (e) => { e.stopPropagation(); onClick(); });
    return tick;
  }

  /** Un apunte con hora (rojo). */
  function filaHora(it) {
    const b = document.createElement('div');
    b.className = 'ag-hora ag-fila';
    b.classList.toggle('hecha', it.hecho);
    const tick = casilla(it.hecho, async () => {
      it.hecho = !it.hecho;
      b.classList.toggle('hecha', it.hecho);
      tick.setAttribute('aria-pressed', String(it.hecho));
      pintarCasilla(tick, it.hecho);
      await datos.actualizar(it);
    }, it.texto);
    const cuerpo = document.createElement('button');
    cuerpo.type = 'button';
    cuerpo.className = 'fila-cuerpo';
    const t = document.createElement('span');
    t.className = 'texto';
    t.textContent = it.paso ? `${it.paso} ${it.texto}` : it.texto;   // textContent: nunca se interpreta como HTML
    cuerpo.append(t);
    b.classList.toggle('ag-paso', Boolean(it.paso));
    if (it.hora && !it.paso) {                   // los pasos van bajo su hora: no la repiten
      const chip = document.createElement('span');
      chip.className = 'chip-hora';
      chip.textContent = it.hora;
      cuerpo.append(chip);
    }
    cuerpo.addEventListener('click', () => opciones(it));
    b.append(tick, cuerpo);
    b.append(...botonesAdjuntos(it, 'compra-mini'));
    return b;
  }

  /** Las sueltas, todas juntas en un recuadro (ámbar). */
  function filaSueltas(sueltas) {
    const caja = document.createElement('div');
    caja.className = 'ag-caja-sueltas';
    for (const it of sueltas) {
      const b = document.createElement('div');
      b.className = 'ag-suelta ag-fila';
      b.classList.toggle('hecha', it.hecho);
      const tick = casilla(it.hecho, async () => {
        it.hecho = !it.hecho;
        b.classList.toggle('hecha', it.hecho);
        tick.setAttribute('aria-pressed', String(it.hecho));
        pintarCasilla(tick, it.hecho);
        await datos.actualizar(it);
      }, it.texto);
      const cuerpo = document.createElement('button');
      cuerpo.type = 'button';
      cuerpo.className = 'fila-cuerpo';
      const t = document.createElement('span');
      t.className = 'texto';
      t.textContent = it.texto;
      cuerpo.append(t);
      cuerpo.addEventListener('click', () => opciones(it));
      b.append(tick, cuerpo);
      const minis = botonesAdjuntos(it, 'compra-mini');
      b.append(...minis);
      caja.append(b);
    }
    return caja;
  }

  /** Una «Lista de tareas»: botón de título (verde azulado) y las tareas debajo, con su tick. */
  function tarjetaLista(l) {
    const art = document.createElement('article');
    art.className = 'ag-lista';
    art.classList.toggle('hecha', l.hecho);
    const hechas = l.items.filter((i) => i.hecho).length;
    const titulo = document.createElement('button');
    titulo.type = 'button';
    titulo.className = 'ag-lista-titulo';
    titulo.innerHTML = `<span></span><small>${hechas}/${l.items.length}</small>`;
    titulo.querySelector('span').textContent = l.texto;
    titulo.addEventListener('click', () => opciones(l));
    art.append(titulo);
    const ul = document.createElement('ul');
    ul.className = 'ag-lista-items';
    for (const it of l.items) {
      const li = document.createElement('li');
      li.className = 'ag-tarea';
      li.classList.toggle('hecha', it.hecho);
      const tick = casilla(it.hecho, async () => {
        it.hecho = !it.hecho;
        await datos.actualizar(l);
        recargar({ abajo: false });
      }, it.texto);
      const cuerpo = document.createElement('div');
      cuerpo.className = 'ag-tarea-cuerpo';
      const t = document.createElement('span');
      t.className = 'texto';
      t.textContent = it.texto;
      cuerpo.append(t);
      for (const sub of it.sub ?? []) {
        const d = document.createElement('small');
        d.className = 'ag-sub';
        d.textContent = sub;
        cuerpo.append(d);
      }
      li.append(tick, cuerpo);
      ul.append(li);
    }
    art.append(ul);
    return art;
  }

  function opciones(it) {
    const manana = sumar(fecha, 1);
    const esLista = tipoDe(it) === 'lista';
    hoja(it.texto, [
      ...(esLista ? [] : [{ texto: 'Editar', fn: () => empezarEdicion(it) }]),
      ...(tieneAdjunto(it) ? [{ texto: 'Quitar fotos y archivo', peligro: true, fn: async () => { const antes = { imagen: it.imagen, archivo: it.archivo, archivoNombre: it.archivoNombre, fotos: it.fotos }; quitarTodos(it); await datos.actualizar(it); recargar({ abajo: false }); toast('Adjuntos quitados', { texto: 'Deshacer', fn: async () => { Object.assign(it, antes); await datos.actualizar(it); recargar({ abajo: false }); } }); } }] : []),
      { texto: 'Pasar al día siguiente', fn: async () => { if (editando?.id === it.id) terminarEdicion(); await datos.mover(it, manana); toast(`Pasado al ${nombreDia(manana).toLowerCase()}`); recargar({ abajo: false }); } },
      { texto: 'Borrar', peligro: true, fn: async () => {
        if (editando?.id === it.id) terminarEdicion();
        await datos.quitar(it.id);
        recargar({ abajo: false });
        toast('Apunte borrado', { texto: 'Deshacer', fn: async () => { await datos.restaurar(it); recargar({ abajo: false }); } });
      } },
    ]);
  }

  // ---------- Caja de escritura ----------
  const barra = document.createElement('div');
  barra.className = 'estado-caja';
  barra.hidden = true;

  const caja = document.createElement('form');
  caja.className = 'chat-caja';
  caja.innerHTML = `
    <label class="reloj" aria-label="Añadir hora">${iconos.reloj}<input type="time"></label>
    <button class="adjuntar" type="button" aria-label="Adjuntar foto o archivo">${iconos.clip}</button>
    <textarea rows="1" enterkeyhint="enter" autocapitalize="sentences" aria-label="Apunta algo"></textarea>
    <button class="enviar" type="submit" aria-label="Guardar" disabled>${iconos.enviar}</button>`;
  const texto = caja.querySelector('textarea');
  texto.placeholder = 'Apunta algo…';
  const entradaHora = caja.querySelector('input[type=time]');
  const enviar = caja.querySelector('.enviar');
  controlAdjunto({ boton: caja.querySelector('.adjuntar'), area: texto, alCambiar: (a) => { if (a) adjs.push(a); pintarBarra(); ajustar(); } });

  function pintarBarra() {
    barra.replaceChildren();
    barra.hidden = !hora && !editando && !adjs.length;
    if (editando) barra.append(etiqueta('Editando apunte'));
    adjs.forEach((a, i) => barra.append(nodoAdjunto(a), etiqueta(a.imagen ? `Foto ${i + 1}` : 'Archivo', () => { adjs.splice(i, 1); pintarBarra(); ajustar(); })));
    if (hora) barra.append(etiqueta(`Hora ${hora}`, () => { hora = null; entradaHora.value = ''; pintarBarra(); programarEdicion(); }));
    if (editando) {
      const c = document.createElement('button');
      c.type = 'button';
      c.className = 'barra-cancelar';
      c.textContent = 'Listo';
      c.addEventListener('click', acabarEdicion);
      barra.append(c);
    }
  }
  function etiqueta(t, quitar) {
    const s = document.createElement('span');
    s.className = 'chip-hora grande';
    s.textContent = t;
    if (quitar) {
      s.append(' ');
      const x = document.createElement('button');
      x.type = 'button';
      x.setAttribute('aria-label', 'Quitar');
      x.innerHTML = iconos.cerrar;
      x.addEventListener('click', quitar);
      s.append(x);
    }
    return s;
  }
  function ajustar() {
    texto.style.height = 'auto';
    texto.style.height = Math.min(texto.scrollHeight, 132) + 'px';
    enviar.disabled = texto.value.trim() === '' && !adjs.length;
  }
  function empezarEdicion(it) {
    if (!editando) previo = { texto: texto.value, hora, adjs };
    editando = it;
    adjs = [];
    hora = it.hora;
    entradaHora.value = it.hora ?? '';
    texto.value = it.texto;
    pintarBarra();
    ajustar();
    texto.focus();
  }
  function terminarEdicion() {
    clearTimeout(temporizadorEdicion);
    editando = null;
    hora = previo.hora;
    entradaHora.value = hora ?? '';
    texto.value = previo.texto;
    adjs = previo.adjs;
    previo = { texto: '', hora: null, adjs: [] };
    pintarBarra();
    ajustar();
  }

  // ---------- Guardado automático al editar un apunte ----------
  // Al cambiar un apunte que ya existe (texto u hora) se guarda solo: medio segundo después de dejar de
  // escribir, al salir de la app y al terminar. Los apuntes NUEVOS siguen yendo con el botón de enviar
  // (si se guardaran solos saldría un apunte por cada letra); lo escrito a medias queda como borrador.
  const ESPERA_GUARDADO = 500;
  let temporizadorEdicion;
  function programarEdicion() {
    clearTimeout(temporizadorEdicion);
    if (editando) temporizadorEdicion = setTimeout(guardarEdicion, ESPERA_GUARDADO);
  }
  async function guardarEdicion() {
    clearTimeout(temporizadorEdicion);
    const it = editando;
    if (!it || !texto.isConnected) return;
    const [primera] = datos.dividir(texto.value);
    if (!primera) return;                                          // vacío: no se pisa lo guardado
    const conHora = hora ? 'hora' : (tipoDe(it) === 'hora' ? 'suelta' : tipoDe(it));
    if (primera === it.texto && (hora ?? null) === (it.hora ?? null) && conHora === tipoDe(it)) return;
    it.texto = primera;
    it.editada = Date.now();                                       // lo editado sube arriba de «Para hacer»
    if (hora) { it.tipo = 'hora'; it.hora = hora; }
    else if (tipoDe(it) === 'hora') { it.tipo = 'suelta'; delete it.hora; }
    try { await datos.actualizar(it); await recargar({ abajo: false }); } catch (e) { console.error('No se pudo guardar el apunte', e); }
  }
  /** «Listo»: guarda lo que falte (las líneas de más pasan a ser apuntes nuevos) y termina. */
  function acabarEdicion() {
    if (!editando) return;
    if (datos.dividir(texto.value).length) caja.requestSubmit();
    else terminarEdicion();
  }
  const alOcultarEdicion = () => { if (document.hidden) guardarEdicion(); };
  document.addEventListener('visibilitychange', alOcultarEdicion);
  window.addEventListener('pagehide', () => guardarEdicion());

  entradaHora.addEventListener('change', () => { hora = entradaHora.value || null; pintarBarra(); programarEdicion(); });
  texto.addEventListener('input', ajustar);
  texto.addEventListener('input', programarEdicion);
  // Lo escrito o pegado a medias sobrevive aunque salgas de la app (no se guarda mientras editas un apunte)
  const borr = borrador(texto, `agenda:${fecha}`, { activo: () => !editando, alRestaurar: () => queueMicrotask(ajustar) });

  caja.addEventListener('submit', async (e) => {
    e.preventDefault();
    const t = texto.value.trim();
    const adjunta = adjs;
    if (!t && !adjunta.length) return;
    // Se vacía la caja ANTES del primer await: un segundo toque rápido ya no encuentra texto (sin duplicados)
    texto.value = '';
    adjs = [];
    ajustar();
    if (!editando) borr.borrar();
    if (editando) {
      clearTimeout(temporizadorEdicion);
      const [primera, ...resto] = datos.dividir(t);
      if (primera || adjunta.length) {
        if (primera) { editando.texto = primera; editando.editada = Date.now(); }
        // Un apunte con hora pasa a «hora»; uno sin hora vuelve a ser «suelta»
        if (hora) { editando.tipo = 'hora'; editando.hora = hora; }
        else if (tipoDe(editando) === 'hora') { editando.tipo = 'suelta'; delete editando.hora; }
        if (adjunta.length && agregar(editando, adjunta)) toast('Solo cabe un archivo por apunte; las fotos pueden ser varias');
        await datos.actualizar(editando);
        if (resto.length) await datos.anadir(fecha, resto.join('\n'));
      }
      terminarEdicion();
      await recargar({ abajo: false });
    } else {
      await datos.anadir(fecha, t, hora, adjunta);
      hora = null;
      entradaHora.value = '';
      texto.value = '';
      pintarBarra();
      ajustar();
      await recargar();
    }
    texto.focus();                                // el teclado se queda abierto, como en WhatsApp
  });

  el.append(cab, zona, barra, caja);
  await recargar();
}
