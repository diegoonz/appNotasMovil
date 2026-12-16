// Pantalla de un día: apuntes sueltos en formato chat, cada uno con su tick.
import { iconos } from '../icons.js';
import { toast, hoja } from '../ui.js';
import { sumar, relativa, nombreDia, diaMes } from '../fechas.js';
import * as datos from './datos.js';
import { borrador } from '../borradores.js';
import { aplicar, tieneAdjunto, nodoAdjunto, botonAdjunto, controlAdjunto } from '../adjuntos.js';

export async function pintarDia(el, { fecha, ir, volver }) {
  const rel = relativa(fecha);
  let editando = null;      // apunte que se está editando (o null)
  let hora = null;          // hora opcional del próximo apunte
  let adj = null;           // foto o archivo del próximo apunte (o el que sustituirá al del apunte en edición)
  let previo = { texto: '', hora: null, adj: null };   // lo que había a medias antes de editar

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
  const zona = document.createElement('div');
  zona.className = 'chat-mensajes';

  async function recargar({ abajo = true } = {}) {
    const items = await datos.itemsDia(fecha);
    zona.replaceChildren();
    if (!items.length) {
      const v = document.createElement('p');
      v.className = 'dia-vacio';
      v.textContent = 'Nada apuntado este día. Escribe abajo lo que tengas que hacer.';
      zona.append(v);
    }
    items.forEach((it) => zona.append(burbuja(it)));
    if (abajo) zona.scrollTop = zona.scrollHeight;
  }

  function burbuja(it) {
    const b = document.createElement('div');
    b.className = 'burbuja mia fila';
    b.classList.toggle('hecha', it.hecho);

    const tick = document.createElement('button');
    tick.type = 'button';
    tick.className = 'tick';
    tick.setAttribute('aria-label', 'Marcar como hecho');
    tick.setAttribute('aria-pressed', String(it.hecho));
    tick.innerHTML = `<i>${iconos.check}</i>`;
    tick.addEventListener('click', async () => {
      it.hecho = !it.hecho;
      b.classList.toggle('hecha', it.hecho);
      tick.setAttribute('aria-pressed', String(it.hecho));
      await datos.actualizar(it);
    });

    const cuerpo = document.createElement('button');
    cuerpo.type = 'button';
    cuerpo.className = 'fila-cuerpo';
    const t = document.createElement('span');
    t.className = 'texto';
    t.textContent = it.texto;                    // textContent: nunca se interpreta como HTML
    cuerpo.append(t);
    if (it.hora) {
      const chip = document.createElement('span');
      chip.className = 'chip-hora';
      chip.textContent = it.hora;
      cuerpo.append(chip);
    }
    cuerpo.addEventListener('click', () => opciones(it));
    b.append(tick, cuerpo);
    const mini = botonAdjunto(it, 'compra-mini');
    if (mini) b.append(mini);
    return b;
  }

  function opciones(it) {
    const manana = sumar(fecha, 1);
    hoja(it.texto, [
      { texto: 'Editar', fn: () => empezarEdicion(it) },
      ...(tieneAdjunto(it) ? [{ texto: 'Quitar adjunto', fn: async () => { aplicar(it, null); await datos.actualizar(it); recargar({ abajo: false }); } }] : []),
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
  controlAdjunto({ boton: caja.querySelector('.adjuntar'), area: texto, alCambiar: (a) => { adj = a; pintarBarra(); ajustar(); } });

  function pintarBarra() {
    barra.replaceChildren();
    barra.hidden = !hora && !editando && !adj;
    if (editando) barra.append(etiqueta('Editando apunte'));
    if (adj) barra.append(nodoAdjunto(adj), etiqueta(adj.imagen ? 'Foto' : 'Archivo', () => { adj = null; pintarBarra(); ajustar(); }));
    if (hora) barra.append(etiqueta(`Hora ${hora}`, () => { hora = null; entradaHora.value = ''; pintarBarra(); }));
    if (editando) {
      const c = document.createElement('button');
      c.type = 'button';
      c.className = 'barra-cancelar';
      c.textContent = 'Cancelar';
      c.addEventListener('click', terminarEdicion);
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
    enviar.disabled = texto.value.trim() === '' && !adj;
  }
  function empezarEdicion(it) {
    if (!editando) previo = { texto: texto.value, hora, adj };
    editando = it;
    adj = null;
    hora = it.hora;
    entradaHora.value = it.hora ?? '';
    texto.value = it.texto;
    pintarBarra();
    ajustar();
    texto.focus();
  }
  function terminarEdicion() {
    editando = null;
    hora = previo.hora;
    entradaHora.value = hora ?? '';
    texto.value = previo.texto;
    adj = previo.adj;
    previo = { texto: '', hora: null, adj: null };
    pintarBarra();
    ajustar();
  }

  entradaHora.addEventListener('change', () => { hora = entradaHora.value || null; pintarBarra(); });
  texto.addEventListener('input', ajustar);
  // Lo escrito o pegado a medias sobrevive aunque salgas de la app (no se guarda mientras editas un apunte)
  const borr = borrador(texto, `agenda:${fecha}`, { activo: () => !editando, alRestaurar: () => queueMicrotask(ajustar) });

  caja.addEventListener('submit', async (e) => {
    e.preventDefault();
    const t = texto.value.trim();
    const adjunta = adj;
    if (!t && !adjunta) return;
    // Se vacía la caja ANTES del primer await: un segundo toque rápido ya no encuentra texto (sin duplicados)
    texto.value = '';
    adj = null;
    ajustar();
    if (!editando) borr.borrar();
    if (editando) {
      const [primera, ...resto] = datos.dividir(t);
      if (primera || adjunta) {
        if (primera) editando.texto = primera;
        editando.hora = hora;
        if (adjunta) aplicar(editando, adjunta);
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
