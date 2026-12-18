// Sección COMPRAS: lista de la compra tipo checklist. Se marca con el círculo; lo marcado baja a
// «En el carro» y se puede vaciar de una vez. Escribir y pulsar intro añade y deja el teclado abierto.
import { cabecera, estadoVacio, toast, hoja } from '../ui.js';
import { iconos } from '../icons.js';
import { pulsacionLarga } from '../pulsacion.js';
import { apilar } from '../atras.js';
import * as datos from '../compras/datos.js';
import { borrador } from '../borradores.js';
import { aplicar, tieneAdjunto, nodoAdjunto, botonAdjunto, controlAdjunto } from '../adjuntos.js';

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
    let foto = null;                     // adjunto (foto o archivo) aún sin guardar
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

    // Mientras hay un calendario de «Editar día» abierto no se reconstruye la lista: si llega un cambio
    // de sincronización, el input se quitaría, iOS cerraría el selector y guardaría hoy sin querer.
    let calendarioAbierto = false;
    let temporizadorCalendario = null;
    function abrirCalendario() {
      calendarioAbierto = true;
      clearTimeout(temporizadorCalendario);
      temporizadorCalendario = setTimeout(cerrarCalendario, 120000);   // por si iOS no avisa al cerrar
    }
    function cerrarCalendario() {
      if (!calendarioAbierto) return;
      calendarioAbierto = false;
      clearTimeout(temporizadorCalendario);
      recargar();                                                     // aplica lo que haya llegado mientras tanto
    }

    async function recargar() {
      if (calendarioAbierto) return;
      const mia = ++version;
      const r = await datos.listarTodo();
      if (mia !== version) return;
      ({ pendientes, hechos } = r);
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

      // A la derecha: «Editar día» (calendario), foto si la hay y la papelera
      const acciones = document.createElement('div');
      acciones.className = 'compra-acciones';
      const mini = botonAdjunto(c, 'compra-mini');
      if (mini) acciones.append(mini);
      // El propio input de fecha cubre el botón (transparente): así el toque
      // llega al calendario nativo. En iPhone, click() o showPicker() desde un botón no lo abren.
      const dia = document.createElement('label');
      dia.className = 'compra-editar-dia';
      dia.textContent = 'Editar día';
      const calendario = document.createElement('input');
      calendario.type = 'date';
      calendario.className = 'compra-calendario';
      calendario.value = c.diaEstimado ?? '';
      calendario.setAttribute('aria-label', 'Día estimado de compra');
      calendario.addEventListener('pointerdown', abrirCalendario);
      calendario.addEventListener('focus', abrirCalendario);
      calendario.addEventListener('blur', cerrarCalendario);
      calendario.addEventListener('change', async () => {
        const nuevo = calendario.value || null;
        calendarioAbierto = false;
        clearTimeout(temporizadorCalendario);
        if (nuevo === (c.diaEstimado ?? null)) return recargar();   // sin cambios reales: no se guarda nada
        c.diaEstimado = nuevo;
        await datos.actualizar(c);
        recargar();
      });
      dia.append(calendario);
      const papelera = document.createElement('button');
      papelera.type = 'button';
      papelera.className = 'compra-papelera';
      papelera.setAttribute('aria-label', 'Borrar');
      papelera.innerHTML = iconos.papelera;
      papelera.addEventListener('click', () => borrar(c));
      acciones.append(dia, papelera);   // el calendario va dentro del label «dia», no suelto (si no, tapa toda la fila)

      li.append(tick, bloque, acciones);
      return li;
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
        ...(tieneAdjunto(c) ? [{ texto: 'Quitar adjunto', fn: async () => { aplicar(c, null); await datos.actualizar(c); recargar(); } }] : []),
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
      enviar.disabled = texto.value.trim() === '' && !foto;
    }
    function pintarBarra() {
      barra.replaceChildren();
      barra.hidden = !editando && !foto;
      if (barra.hidden) return;
      if (foto) barra.append(nodoAdjunto(foto));
      const t = document.createElement('span');
      t.className = 'chip-hora grande';
      t.textContent = editando ? 'Editando artículo' : (foto?.imagen ? 'Foto adjunta' : 'Archivo adjunto');
      const c = document.createElement('button');
      c.type = 'button';
      c.className = 'barra-cancelar';
      c.textContent = editando ? 'Cancelar' : 'Quitar';
      c.addEventListener('click', () => {
        if (editando) return terminarEdicion();
        foto = null;
        pintarBarra();
        ajustar();
      });
      barra.append(t, c);
    }
    let previo = { texto: '', foto: null };     // lo que había a medias antes de editar
    function recuperarPrevio() {
      texto.value = previo.texto;
      foto = previo.foto;
      previo = { texto: '', foto: null };
      pintarBarra();
      ajustar();
    }
    function empezarEdicion(c) {
      if (!editando) previo = { texto: texto.value, foto };
      editando = c;
      foto = null;
      texto.value = c.texto;
      pintarBarra();
      ajustar();
      texto.focus();
    }
    function terminarEdicion() {
      editando = null;
      recuperarPrevio();
    }

    controlAdjunto({ boton: adjuntar, area: texto, alCambiar: (a) => { foto = a; pintarBarra(); ajustar(); } });

    texto.addEventListener('input', ajustar);
    const borr = borrador(texto, 'compras', { activo: () => !editando, alRestaurar: () => queueMicrotask(ajustar) });
    // Intro = añadir (como en una lista de la compra). Mayús+intro, o pegar varias líneas, hace varios artículos.
    texto.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); caja.requestSubmit(); }
    });

    caja.addEventListener('submit', async (e) => {
      e.preventDefault();
      const lineas = datos.dividir(texto.value);
      const adjunta = foto;
      if (!lineas.length && !adjunta) return;
      if (!lineas.length) lineas.push(editando ? editando.texto : (adjunta.archivoNombre || 'Foto'));
      // Se vacía la caja ANTES del primer await: un segundo toque rápido ya no encuentra nada (sin duplicados)
      texto.value = '';
      foto = null;
      ajustar();
      if (!editando) { borr.borrar(); pintarBarra(); }
      try {
        if (editando) {
          const c = editando;
          const [primera, ...resto] = lineas;
          if (pendientes.some((x) => x.id !== c.id && x.texto.toLocaleLowerCase('es') === primera.toLocaleLowerCase('es'))) {
            texto.value = primera; foto = adjunta; ajustar(); pintarBarra(); toast('Ya hay otro igual en la lista'); return;
          }
          c.texto = primera;
          if (adjunta) aplicar(c, adjunta);
          editando = null;
          pintarBarra();
          await datos.actualizar(c);
          for (const t of resto) await datos.crear(t);
          recuperarPrevio();
        } else {
          const ya = new Map(pendientes.map((c) => [c.texto.toLocaleLowerCase('es'), c]));
          let repetidos = 0;
          for (const [n, t] of lineas.entries()) {
            const imagen = n === 0 ? adjunta : null;
            const igual = ya.get(t.toLocaleLowerCase('es'));
            if (igual !== undefined) {
              // Si ya estaba y ahora llega con foto, se le pone la foto en vez de perderla
              if (imagen && igual) { aplicar(igual, imagen); await datos.actualizar(igual); }
              else repetidos++;
              continue;
            }
            ya.set(t.toLocaleLowerCase('es'), null);
            await datos.crear(t, imagen);
          }
          if (repetidos) toast(repetidos === 1 ? 'Ya estaba en la lista' : `${repetidos} ya estaban en la lista`);
        }
      } catch (err) {
        console.error('No se pudo guardar la compra', err);
        texto.value = lineas.join('\n'); foto = adjunta; ajustar(); borr.guardar(); pintarBarra();
        toast('No se pudo guardar. Lo escrito sigue en la caja');
        return;
      }
      await recargar();
      zona.scrollTop = 0;
      texto.focus();                       // el teclado se queda abierto para seguir añadiendo
    });

    // Atrás (botón o gesto) cancela una edición a medias; al volver a la sección tampoco queda colgada
    apilar(() => {
      if (!editando || !el.classList.contains('activo')) return false;
      terminarEdicion();
      return true;
    });

    recargar();
    return { alMostrar: () => { if (editando) terminarEdicion(); return recargar(); } };
  },
};
