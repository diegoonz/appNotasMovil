// Sección CLAUDE: como Notas, pero para cosas de IA (enlaces, ideas y capturas) con #etiquetas.
import { cabecera, estadoVacio, toast, hoja } from '../ui.js';
import { iconos } from '../icons.js';
import { pulsacionLarga } from '../pulsacion.js';
import { copiar } from '../notas/editor.js';
import { crear as crearNota, fechaCorta } from '../notas/datos.js';
import { imagenDe, verImagen, aPng } from '../imagenes.js';
import { abrirArchivo, nodoAdjunto, adjuntosDe, fotosDe } from '../adjuntos.js';
import { pegarYGuardar } from '../compartir.js';
import { abrirFormulario } from '../claude/formulario.js';
import * as datos from '../claude/datos.js';

async function copiarImagen(blob) {
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': aPng(blob) })]);
    toast('Foto copiada');
  } catch (e) { console.warn(e); toast('No se pudo copiar la foto'); }
}

export default {
  id: 'claude',
  titulo: 'Claude',
  icono: 'claude',
  montar(el) {
    const cab = cabecera({ icono: 'claude', titulo: 'Claude', sub: 'Cosas de IA' });
    const sub = cab.querySelector('.sub');
    const pegar = document.createElement('button');
    pegar.type = 'button';
    pegar.className = 'icono-btn';
    pegar.setAttribute('aria-label', 'Pegar del portapapeles');
    pegar.innerHTML = iconos.pegar;
    cab.append(pegar);

    const buscador = document.createElement('div');
    buscador.className = 'notas-buscar';
    buscador.innerHTML = iconos.buscar;
    const campo = document.createElement('input');
    campo.type = 'search';
    campo.placeholder = 'Buscar';
    campo.setAttribute('aria-label', 'Buscar en Claude');
    campo.setAttribute('enterkeyhint', 'search');
    campo.autocomplete = 'off';
    buscador.append(campo);

    const chips = document.createElement('div');
    chips.className = 'claude-chips';
    const zona = document.createElement('div');
    zona.className = 'scroll';
    const fab = document.createElement('button');
    fab.className = 'fab';
    fab.type = 'button';
    fab.setAttribute('aria-label', 'Nuevo en Claude');
    fab.innerHTML = iconos.mas;

    el.append(cab, buscador, chips, zona, fab);

    let items = [];
    let etiqueta = null;
    let ficha = 0;

    async function recargar() {
      const mia = ++ficha;
      const lista = await datos.listarTodo();
      if (mia !== ficha) return;
      items = lista;
      pintar();
    }

    const editar = (item) => abrirFormulario(el, { item, alCerrar: recargar });

    function abrir(i) {
      if (i.url) window.open(i.url, '_blank', 'noopener');
      else if (i.imagen) verImagen(fotosDe(i));
      else if (i.archivo) abrirArchivo(i);
      else editar(i);
    }

    async function pasarANotas(i) {
      const texto = [i.texto, i.url && !i.texto.includes(i.url) ? i.url : ''].filter(Boolean).join('\n');
      await crearNota(texto || i.archivoNombre || 'Foto', adjuntosDe(i));
      toast('Copiado a Notas');
    }

    async function borrar(i) {
      await datos.quitar(i.id);
      recargar();
      toast('Borrado', { texto: 'Deshacer', fn: async () => { await datos.restaurar(i); recargar(); } });
    }

    function opciones(i) {
      hoja(i.texto.slice(0, 80) || i.archivoNombre || 'Foto', [
        { texto: 'Abrir', fn: () => abrir(i) },
        { texto: 'Copiar', fn: () => (i.url ? copiar(i.url) : i.imagen ? copiarImagen(i.imagen) : i.archivo ? abrirArchivo(i) : copiar(i.texto)) },
        { texto: 'Pasar a Notas', fn: () => pasarANotas(i) },
        { texto: 'Editar', fn: () => editar(i) },
        { texto: i.fijado ? 'Desfijar' : 'Fijar', fn: async () => { i.fijado = !i.fijado; await datos.actualizar(i); recargar(); } },
        { texto: 'Borrar', peligro: true, fn: () => borrar(i) },
      ]);
    }

    function tarjeta(i) {
      const art = document.createElement('article');
      art.className = 'claude-tarjeta';
      art.tabIndex = 0;
      art.setAttribute('role', 'button');

      const yt = i.url ? datos.youtubeId(i.url) : null;
      if (i.imagen) {
        const marco = document.createElement('div');
        marco.className = 'claude-media';
        const fotos = fotosDe(i);
        marco.append(...fotos.map((f) => imagenDe(f)));
        marco.classList.toggle('varias', fotos.length > 1);
        art.append(marco);
      } else if (i.archivo) {
        const marco = document.createElement('div');
        marco.className = 'claude-archivo';
        marco.append(nodoAdjunto(i));
        art.append(marco);
      } else if (yt) {
        const marco = document.createElement('div');
        marco.className = 'claude-media youtube';
        const img = document.createElement('img');
        img.alt = '';
        img.loading = 'lazy';
        img.onerror = () => img.remove();                 // sin conexión queda el fondo con el ▶
        img.src = `https://img.youtube.com/vi/${yt}/hqdefault.jpg`;
        marco.append(img);
        art.append(marco);
      }
      if (i.url && !yt) {
        const d = document.createElement('div');
        d.className = 'claude-dominio';
        d.textContent = datos.dominio(i.url);
        art.append(d);
      }

      const cuerpo = i.url ? datos.sinEnlaces(i.texto).trim() : i.texto;
      if (cuerpo) {
        const p = document.createElement('p');
        p.className = 'claude-texto';
        p.textContent = cuerpo;                           // textContent: nunca HTML
        art.append(p);
      }
      const pie = document.createElement('div');
      pie.className = 'claude-meta';
      pie.textContent = [i.fijado ? '📌' : '', yt ? 'YouTube ·' : '', fechaCorta(i.creado)].filter(Boolean).join(' ');
      art.append(pie);

      art.addEventListener('click', () => abrir(i));
      art.addEventListener('keydown', (e) => { if (e.key === 'Enter') abrir(i); });
      pulsacionLarga(art, () => opciones(i));
      return art;
    }

    function pintarChips() {
      const todas = [...new Set(items.flatMap((i) => i.etiquetas))].sort((a, b) => a.localeCompare(b, 'es'));
      if (etiqueta && !todas.includes(etiqueta)) etiqueta = null;
      chips.hidden = !todas.length;
      chips.replaceChildren(...todas.map((e) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = `#${e}`;
        b.classList.toggle('activo', e === etiqueta);
        b.setAttribute('aria-pressed', String(e === etiqueta));
        b.addEventListener('click', () => { etiqueta = etiqueta === e ? null : e; pintar(); });
        return b;
      }));
    }

    function pintar() {
      sub.textContent = items.length ? `${items.length} ${items.length === 1 ? 'guardado' : 'guardados'}` : 'Cosas de IA';
      buscador.hidden = !items.length;
      pintarChips();
      if (!items.length) {
        zona.replaceChildren(estadoVacio({
          icono: 'claude',
          titulo: 'Nada guardado',
          texto: 'Guarda aquí enlaces, ideas y capturas de IA. Con #etiquetas los encuentras luego.',
        }));
        return;
      }
      const visibles = datos.filtrar(items, campo.value, etiqueta);
      if (!visibles.length) {
        const p = document.createElement('p');
        p.className = 'notas-sin';
        p.textContent = 'Nada coincide.';
        zona.replaceChildren(p);
        return;
      }
      zona.replaceChildren(...visibles.map(tarjeta));
    }

    campo.addEventListener('input', pintar);
    fab.addEventListener('click', () => abrirFormulario(el, { alCerrar: recargar }));
    pegar.addEventListener('click', () => pegarYGuardar('claude'));

    recargar();
    return { alMostrar: recargar };
  },
};
