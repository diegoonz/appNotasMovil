// Sección COMPRAS: lista de la compra tipo checklist. Se marca con el círculo; lo marcado baja a
// «En el carro» y se puede vaciar de una vez. Escribir y pulsar intro añade y deja el teclado abierto.
import { cabecera, estadoVacio, toast, hoja } from '../ui.js';
import { iconos } from '../icons.js';
import { pulsacionLarga } from '../pulsacion.js';
import { apilar } from '../atras.js';
import * as datos from '../compras/datos.js';
import { borrador } from '../borradores.js';
import { agregar, opcionesQuitar, botonesAdjuntos, adjuntoConQuitar, controlAdjunto, AVISO_UN_ARCHIVO } from '../adjuntos.js';

export default {
  id: 'compras',
  titulo: 'Compras',
  icono: 'compras',
  montar(el) {
    el.classList.add('compras');

    let pendientes = [];
    let hechos = [];
    let verHechos = true;
    let editando = null;                 // artículo que se está editando (o null)
    let fotos = [];                      // fotos o archivo aún sin guardar (se SUMAN al artículo)
    let version = 0;                     // evita que una carga lenta pise a otra más nueva

    const cab = cabecera({ icono: 'compras', titulo: 'Compras', sub: 'Lista de la compra' });
    const sub = cab.querySelector('.sub');

    const zona = document.createElement('div');
    zona.className = 'scroll';

    const barra = document.createElement('div');
    barra.className = 'estado-caja';
    barra.hidden = true;

    const caja = document.createElement('form');
    caja.className = 'chat-caja';
    caja.innerHTML = `
      <button class="adjuntar" type="button" aria-label="Adjuntar foto o archivo">${iconos.clip}</button>
      <textarea rows="1" enterkeyhint="send" autocapitalize="sentences" aria-label="Añadir a la lista"></textarea>
      <button class="enviar" type="submit" aria-label="Añadir" disabled>${iconos.mas}</button>`;
    const texto = caja.querySelector('textarea');
    texto.placeholder = 'Añadir a la lista…';
    const enviar = caja.querySelector('.enviar');
    const adjuntar = caja.querySelector('.adjuntar');
    // El «+» no debe quitar el foco de la caja: si no, el teclado se cierra y se vuelve a abrir (parpadeo)
    for (const evento of ['pointerdown', 'mousedown']) enviar.addEventListener(evento, (e) => e.preventDefault());

    el.append(cab, zona, barra, caja);

    // «Editar día»: en vez del calendario nativo (que en iPhone ponía HOY al pulsar «Hecho» sin elegir nada)
    // se abre debajo del artículo un panel con tres desplegables (día, mes y año) que empiezan vacíos.
    // Solo se guarda cuando hay día y mes elegidos a mano. Mientras un desplegable está abierto no se
    // repinta la lista (si llega algo de la sincronización, se aplica al cerrarlo).
    let diaAbierto = null;               // id del artículo con el panel abierto
    let parcial = null;                  // { d, m, y } elegidos en ese panel (texto; '' = sin elegir)
    let eligiendo = false;
    let recargaPendiente = false;
    const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

    async function recargar() {
      if (eligiendo) { recargaPendiente = true; return; }
      const mia = ++version;
      const r = await datos.listarTodo();
      if (mia !== version) return;
      ({ pendientes, hechos } = r);
      // El artículo en edición pasa a ser el recién leído (si no, un guardado automático pisaría su tick)
      if (editando) editando = [...pendientes, ...hechos].find((x) => x.id === editando.id) ?? editando;
      pintar();
    }

    // ---------- Pintar ----------
    function fila(c) {
      const li = document.createElement('li');
      li.className = 'compra-fila';
      li.classList.toggle('hecha', c.hecho);

      const tick = document.createElement('button');
      tick.type = 'button';
      tick.className = 'tick';
      tick.setAttribute('aria-label', c.hecho ? 'Volver a la lista' : 'Marcar como comprado');
      tick.setAttribute('aria-pressed', String(c.hecho));
      tick.innerHTML = `<i>${iconos.check}</i>`;
      tick.addEventListener('click', () => marcar(c));

      const cuerpo = document.createElement('button');
      cuerpo.type = 'button';
      cuerpo.className = 'compra-texto';
      cuerpo.textContent = c.texto;                      // textContent: nunca HTML
      cuerpo.addEventListener('click', () => opciones(c));
      pulsacionLarga(cuerpo, () => opciones(c));

      const bloque = document.createElement('div');
      bloque.className = 'compra-bloque';
      bloque.append(cuerpo);
      if (c.diaEstimado) {
        const d = document.createElement('span');
        d.className = 'compra-dia';
        d.textContent = textoDia(c.diaEstimado);
        bloque.append(d);
      }

      // A la derecha: «Editar día» (día, mes y año), foto si la hay y la papelera
      const acciones = document.createElement('div');
      acciones.className = 'compra-acciones';
      const minis = botonesAdjuntos(c, 'compra-mini');
      if (minis.length === 1) acciones.append(...minis);
      else if (minis.length) {                     // varias fotos: en su propia fila, debajo del texto
        const fila = document.createElement('div');
        fila.className = 'compra-fotos';
        fila.append(...minis);
        bloque.append(fila);
      }
      const dia = document.createElement('button');
      dia.type = 'button';
      dia.className = 'compra-editar-dia';
      dia.textContent = 'Editar día';
      dia.setAttribute('aria-expanded', String(diaAbierto === c.id));
      dia.addEventListener('click', () => {
        if (diaAbierto === c.id) { diaAbierto = null; parcial = null; }
        else { diaAbierto = c.id; parcial = partesDe(c.diaEstimado); }
        pintar();
      });
      const papelera = document.createElement('button');
      papelera.type = 'button';
      papelera.className = 'compra-papelera';
      papelera.setAttribute('aria-label', 'Borrar');
      papelera.innerHTML = iconos.papelera;
      papelera.addEventListener('click', () => borrar(c));
      acciones.append(dia, papelera);

      li.append(tick, bloque, acciones);
      if (diaAbierto === c.id) li.append(panelDia(c, bloque));
      return li;
    }

    /** '2026-12-18' -> { d:'18', m:'12', y:'2026' }; sin día: día y mes vacíos y el año actual (el año solo no guarda nada). */
    function partesDe(iso) {
      if (!iso) return { d: '', m: '', y: String(new Date().getFullYear()) };
      const [y, m, d] = iso.split('-');
      return { d: String(Number(d)), m: String(Number(m)), y };
    }

    function desplegable(etiqueta, opciones, valor, clave, c, bloque) {
      const s = document.createElement('select');
      s.className = 'compra-select';
      s.setAttribute('aria-label', etiqueta);
      const hueco = new Option('—', '');
      s.append(hueco, ...opciones.map(([v, t]) => new Option(t, v)));
      s.value = valor;
      s.addEventListener('focus', () => { eligiendo = true; });
      s.addEventListener('blur', () => {
        eligiendo = false;
        if (recargaPendiente) { recargaPendiente = false; recargar(); }
      });
      s.addEventListener('change', () => { parcial[clave] = s.value; elegirDia(c, bloque); });
      return s;
    }

    function panelDia(c, bloque) {
      const panel = document.createElement('div');
      panel.className = 'compra-dia-panel';
      const anio = new Date().getFullYear();
      const desde = Math.min(anio, Number(parcial.y) || anio);
      const anios = [];
      for (let y = desde; y <= anio + 3; y++) anios.push([String(y), String(y)]);
      const dias = Array.from({ length: 31 }, (_, i) => [String(i + 1), String(i + 1)]);
      const meses = MESES.map((n, i) => [String(i + 1), n]);
      const selects = document.createElement('div');
      selects.className = 'compra-selects';
      selects.append(
        desplegable('Día', dias, parcial.d, 'd', c, bloque),
        desplegable('Mes', meses, parcial.m, 'm', c, bloque),
        desplegable('Año', anios, parcial.y, 'y', c, bloque),
      );
      const botones = document.createElement('div');
      botones.className = 'compra-dia-botones';
      if (c.diaEstimado) {
        const quitar = document.createElement('button');
        quitar.type = 'button';
        quitar.className = 'compra-dia-quitar';
        quitar.textContent = 'Quitar día';
        quitar.addEventListener('click', async () => {
          c.diaEstimado = null;
          diaAbierto = null; parcial = null;
          await datos.actualizar(c);
          recargar();
        });
        botones.append(quitar);
      }
      const listo = document.createElement('button');
      listo.type = 'button';
      listo.className = 'compra-dia-listo';
      listo.textContent = 'Listo';
      listo.addEventListener('click', () => { diaAbierto = null; parcial = null; recargar(); });
      botones.append(listo);
      panel.append(selects, botones);
      return panel;
    }

    /** Guarda el día en cuanto día, mes y año están elegidos (y existen: nada de 31 de febrero). */
    async function elegirDia(c, bloque) {
      const { d, m, y } = parcial;
      if (!d || !m || !y) return;
      const fecha = new Date(Number(y), Number(m) - 1, Number(d));
      if (fecha.getMonth() !== Number(m) - 1) { toast(`${MESES[Number(m) - 1].replace(/^./, (x) => x.toUpperCase())} no tiene día ${d}`); return; }
      const iso = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
      if (iso === c.diaEstimado) return;
      c.diaEstimado = iso;
      try { await datos.actualizar(c); } catch (e) { console.error(e); toast('No se pudo guardar el día'); return; }
      // Se cambia solo la etiqueta del día: repintar quitaría el desplegable mientras lo usas
      let chip = bloque.querySelector('.compra-dia');
      if (!chip) { chip = document.createElement('span'); chip.className = 'compra-dia'; bloque.append(chip); }
      chip.textContent = textoDia(iso);
    }

    function pintar() {
      sub.textContent = pendientes.length
        ? `${pendientes.length} por comprar`
        : hechos.length ? 'Todo comprado' : 'Lista de la compra';
      if (!pendientes.length && !hechos.length) {
        zona.replaceChildren(estadoVacio({
          icono: 'compras',
          titulo: 'Lista vacía',
          texto: 'Escribe abajo lo que tienes que comprar. Marca el círculo al ponerlo en el carro.',
        }));
        return;
      }
      const partes = [];
      if (pendientes.length) {
        const ul = document.createElement('ul');
        ul.className = 'compra-lista';
        ul.append(...pendientes.map(fila));
        partes.push(ul);
      } else {
        const p = document.createElement('p');
        p.className = 'compra-todo';
        p.textContent = 'Nada pendiente. ¡Todo comprado!';
        partes.push(p);
      }
      if (hechos.length) {
        const s = document.createElement('section');
        s.className = 'compra-hechos';
        const cabH = document.createElement('div');
        cabH.className = 'compra-hechos-cab';
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'compra-plegar';
        b.setAttribute('aria-expanded', String(verHechos));
        b.innerHTML = iconos.derecha;
        b.append(`En el carro (${hechos.length})`);
        b.addEventListener('click', () => { verHechos = !verHechos; pintar(); });
        const vaciar = document.createElement('button');
        vaciar.type = 'button';
        vaciar.className = 'compra-vaciar';
        vaciar.textContent = 'Vaciar';
        vaciar.addEventListener('click', vaciarHechos);
        cabH.append(b, vaciar);
        s.append(cabH);
        if (verHechos) {
          const ul = document.createElement('ul');
          ul.className = 'compra-lista';
          ul.append(...hechos.map(fila));
          s.append(ul);
        }
        partes.push(s);
      }
      zona.replaceChildren(...partes);
    }

    /** «18-12-2026 · Viernes» (formato DD-MM-YYYY, como lo quiere Diego). */
    function textoDia(iso) {
      const [y, m, d] = iso.split('-');
      const dia = new Date(Number(y), Number(m) - 1, Number(d)).toLocaleDateString('es-ES', { weekday: 'long' });
      return `${d}-${m}-${y} · ${dia.charAt(0).toUpperCase()}${dia.slice(1)}`;
    }

    // ---------- Acciones ----------
    async function marcar(c) {
      // Primero se ve el cambio (sin esperar a la base de datos) y luego se guarda
      const orden = (a, b) => a.creado - b.creado || a.id - b.id;
      if (c.hecho) { hechos = hechos.filter((x) => x !== c); c.hecho = false; c.hechoEn = null; pendientes = [...pendientes, c].sort(orden); }
      else { pendientes = pendientes.filter((x) => x !== c); c.hecho = true; c.hechoEn = Date.now(); hechos = [c, ...hechos]; }
      pintar();
      try { await datos.actualizar(c); } catch (e) { console.error(e); toast('No se pudo guardar'); recargar(); }
    }

    async function vaciarHechos() {
      const copia = [...hechos];
      for (const c of copia) await datos.quitar(c.id);
      hechos = [];
      pintar();
      toast(`${copia.length} ${copia.length === 1 ? 'artículo quitado' : 'artículos quitados'}`, {
        texto: 'Deshacer',
        fn: async () => { for (const c of copia) await datos.restaurar(c); recargar(); },
      });
    }

    function opciones(c) {
      hoja(c.texto, [
        { texto: 'Cambiar texto', fn: () => empezarEdicion(c) },
        ...(c.diaEstimado ? [{ texto: 'Quitar día estimado', fn: async () => { c.diaEstimado = null; await datos.actualizar(c); recargar(); } }] : []),
        ...opcionesQuitar(c, async () => { await datos.actualizar(c); recargar(); }),
        { texto: 'Borrar', peligro: true, fn: () => borrar(c) },
      ]);
    }

    async function borrar(c) {
      if (editando?.id === c.id) terminarEdicion();
      const copia = { ...c };
      await datos.quitar(c.id);
      await recargar();
      toast('Quitado de la lista', { texto: 'Deshacer', fn: async () => { await datos.restaurar(copia); recargar(); } });
    }

    // ---------- Caja de escribir ----------
    function ajustar() {
      texto.style.height = 'auto';
      texto.style.height = Math.min(texto.scrollHeight, 132) + 'px';
      enviar.disabled = texto.value.trim() === '' && !fotos.length;
    }
    function pintarBarra() {
      barra.replaceChildren();
      barra.hidden = !editando && !fotos.length;
      if (barra.hidden) return;
      for (const a of fotos) barra.append(adjuntoConQuitar(a, () => { fotos = fotos.filter((x) => x !== a); pintarBarra(); ajustar(); }));
      const t = document.createElement('span');
      t.className = 'chip-hora grande';
      t.textContent = editando ? 'Editando artículo' : (fotos.length > 1 ? `${fotos.length} adjuntos` : fotos[0]?.imagen ? 'Foto adjunta' : 'Archivo adjunto');
      const c = document.createElement('button');
      c.type = 'button';
      c.className = 'barra-cancelar';
      c.textContent = editando ? 'Listo' : 'Quitar';
      c.addEventListener('click', () => {
        if (editando) return acabarEdicion();
        fotos = [];
        pintarBarra();
        ajustar();
      });
      barra.append(t, c);
    }
    let previo = { texto: '', fotos: [] };     // lo que había a medias antes de editar
    function recuperarPrevio() {
      texto.value = previo.texto;
      fotos = previo.fotos;
      previo = { texto: '', fotos: [] };
      pintarBarra();
      ajustar();
    }
    function empezarEdicion(c) {
      if (!editando) previo = { texto: texto.value, fotos };
      editando = c;
      fotos = [];
      texto.value = c.texto;
      pintarBarra();
      ajustar();
      texto.focus();
    }
    function terminarEdicion() {
      clearTimeout(temporizadorEdicion);
      editando = null;
      recuperarPrevio();
    }

    // ---------- Guardado automático al editar un artículo ----------
    // Al cambiar el texto de un artículo que ya está en la lista se guarda solo (medio segundo después de
    // dejar de escribir, al salir de la app y al terminar). Lo que se AÑADE sigue yendo con «+» o Intro:
    // si se guardara solo, «leche» saldría como «l», «le», «lec»… (lo escrito a medias ya se guarda como borrador).
    const ESPERA_GUARDADO = 500;
    let temporizadorEdicion;
    function programarEdicion() {
      clearTimeout(temporizadorEdicion);
      if (editando) temporizadorEdicion = setTimeout(guardarEdicion, ESPERA_GUARDADO);
    }
    async function guardarEdicion() {
      clearTimeout(temporizadorEdicion);
      const c = editando;
      const [primera] = datos.dividir(texto.value);
      if (!c || !primera || primera === c.texto) return;
      const igual = (x) => x.id !== c.id && x.texto.toLocaleLowerCase('es') === primera.toLocaleLowerCase('es');
      if (pendientes.some(igual)) return;                           // repetido: se avisa al pulsar «Listo»
      c.texto = primera;
      try { await datos.actualizar(c); recargar(); } catch (e) { console.error('No se pudo guardar el artículo', e); }
    }
    /** «Listo», atrás o salir: guarda lo que falte (también las líneas de más, como artículos nuevos) y termina. */
    function acabarEdicion() {
      if (!editando) return;
      if (datos.dividir(texto.value).length) caja.requestSubmit();
      else terminarEdicion();
    }
    const alOcultarEdicion = () => { if (document.hidden) guardarEdicion(); };
    document.addEventListener('visibilitychange', alOcultarEdicion);
    window.addEventListener('pagehide', () => guardarEdicion());

    controlAdjunto({ boton: adjuntar, area: texto, alCambiar: async (a) => {
      if (!a) return;
      if (editando) {                                      // al editar se guarda en el acto: no se puede perder
        const c = editando;
        if (agregar(c, a)) { toast(AVISO_UN_ARCHIVO); return; }
        await datos.actualizar(c);
        toast(a.imagen ? 'Foto añadida' : 'Archivo añadido');
        recargar();
        return;
      }
      fotos = [...fotos, a];
      pintarBarra();
      ajustar();
    } });

    texto.addEventListener('input', ajustar);
    texto.addEventListener('input', programarEdicion);
    const borr = borrador(texto, 'compras', { activo: () => !editando, alRestaurar: () => queueMicrotask(ajustar) });
    // Intro = añadir (como en una lista de la compra). Mayús+intro, o pegar varias líneas, hace varios artículos.
    texto.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); caja.requestSubmit(); }
    });

    caja.addEventListener('submit', async (e) => {
      e.preventDefault();
      const lineas = datos.dividir(texto.value);
      const adjunta = fotos;
      if (!lineas.length && !adjunta.length) return;
      if (!lineas.length) lineas.push(editando ? editando.texto : (adjunta[0].archivoNombre || 'Foto'));
      // Se vacía la caja ANTES del primer await: un segundo toque rápido ya no encuentra nada (sin duplicados)
      texto.value = '';
      fotos = [];
      ajustar();
      if (!editando) { borr.borrar(); pintarBarra(); }
      try {
        if (editando) {
          clearTimeout(temporizadorEdicion);
          const c = editando;
          const [primera, ...resto] = lineas;
          if (pendientes.some((x) => x.id !== c.id && x.texto.toLocaleLowerCase('es') === primera.toLocaleLowerCase('es'))) {
            texto.value = primera; fotos = adjunta; ajustar(); pintarBarra(); toast('Ya hay otro igual en la lista'); return;
          }
          c.texto = primera;
          if (agregar(c, adjunta)) toast(AVISO_UN_ARCHIVO);
          editando = null;
          pintarBarra();
          await datos.actualizar(c);
          for (const t of resto) await datos.crear(t);
          recuperarPrevio();
        } else {
          const ya = new Map(pendientes.map((c) => [c.texto.toLocaleLowerCase('es'), c]));
          let repetidos = 0;
          for (const [n, t] of lineas.entries()) {
            const suyas = n === 0 ? adjunta : [];
            const igual = ya.get(t.toLocaleLowerCase('es'));
            if (igual !== undefined) {
              // Si ya estaba y ahora llega con foto, se le pone la foto en vez de perderla
              if (suyas.length && igual) { agregar(igual, suyas); await datos.actualizar(igual); }
              else repetidos++;
              continue;
            }
            ya.set(t.toLocaleLowerCase('es'), null);
            await datos.crear(t, suyas);
          }
          if (repetidos) toast(repetidos === 1 ? 'Ya estaba en la lista' : `${repetidos} ya estaban en la lista`);
        }
      } catch (err) {
        console.error('No se pudo guardar la compra', err);
        texto.value = lineas.join('\n'); fotos = adjunta; ajustar(); borr.guardar(); pintarBarra();
        toast('No se pudo guardar. Lo escrito sigue en la caja');
        return;
      }
      await recargar();
      zona.scrollTop = 0;
      texto.focus();                       // el teclado se queda abierto para seguir añadiendo
    });

    // Atrás (botón o gesto) termina la edición guardando; al volver a la sección tampoco queda colgada
    apilar(() => {
      if (!editando || !el.classList.contains('activo')) return false;
      acabarEdicion();
      return true;
    });

    recargar();
    return { alMostrar: () => { if (editando) { guardarEdicion(); terminarEdicion(); } return recargar(); } };
  },
};
