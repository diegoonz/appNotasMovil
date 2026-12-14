// Sección COMPRAS: lista de la compra tipo checklist. Se marca con el círculo; lo marcado baja a
// «En el carro» y se puede vaciar de una vez. Escribir y pulsar intro añade y deja el teclado abierto.
import { cabecera, estadoVacio, toast, hoja } from '../ui.js';
import { iconos } from '../icons.js';
import { pulsacionLarga } from '../pulsacion.js';
import { apilar } from '../atras.js';
import * as datos from '../compras/datos.js';
import { borrador } from '../borradores.js';
import { reducir, imagenDe, verImagen } from '../imagenes.js';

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
    let foto = null;                     // foto adjunta, aún sin guardar (Blob)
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
      <button class="adjuntar" type="button" aria-label="Adjuntar foto">${iconos.clip}</button>
      <input type="file" accept="image/*" hidden>
      <textarea rows="1" enterkeyhint="send" autocapitalize="sentences" aria-label="Añadir a la lista"></textarea>
      <button class="enviar" type="submit" aria-label="Añadir" disabled>${iconos.mas}</button>`;
    const texto = caja.querySelector('textarea');
    texto.placeholder = 'Añadir a la lista…';
    const enviar = caja.querySelector('.enviar');
    const adjuntar = caja.querySelector('.adjuntar');
    const archivo = caja.querySelector('input[type="file"]');

    el.append(cab, zona, barra, caja);

    async function recargar() {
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

      li.append(tick, cuerpo);
      if (c.imagen) {
        const mini = document.createElement('button');
        mini.type = 'button';
        mini.className = 'compra-mini';
        mini.setAttribute('aria-label', `Ver foto de ${c.texto}`);
        mini.append(imagenDe(c.imagen));
        mini.addEventListener('click', () => verImagen(c.imagen));
        li.append(mini);
      }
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
        { texto: 'Editar', fn: () => empezarEdicion(c) },
        ...(c.imagen ? [{ texto: 'Quitar foto', fn: async () => { delete c.imagen; await datos.actualizar(c); recargar(); } }] : []),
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
      if (foto) barra.append(imagenDe(foto, 'Foto adjunta'));
      const t = document.createElement('span');
      t.className = 'chip-hora grande';
      t.textContent = editando ? 'Editando artículo' : 'Foto adjunta';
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

    adjuntar.addEventListener('click', () => archivo.click());
    archivo.addEventListener('change', async () => {
      const f = archivo.files[0];
      archivo.value = '';
      if (!f) return;
      try {
        foto = await reducir(f);
        pintarBarra();
        ajustar();
      } catch (e) { console.warn(e); toast('No se pudo leer la foto'); }
    });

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
      if (!lineas.length) lineas.push(editando ? editando.texto : 'Foto');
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
          if (adjunta) c.imagen = adjunta;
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
              if (imagen && igual) { igual.imagen = imagen; await datos.actualizar(igual); }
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
