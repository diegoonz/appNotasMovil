// Sección CLAUDE: cuaderno de tus proyectos de IA (antes el chat de WhatsApp "JARVIS-CODE CLAUDE").
// Mensajes guardados en IndexedDB, con enlaces, etiquetas #Proyecto, buscador y fijados.
import { cabecera, toast, hoja, horaAhora } from '../ui.js';
import { iconos } from '../icons.js';
import { pulsacionLarga } from '../pulsacion.js';
import { copiar } from '../notas/editor.js';
import * as notas from '../notas/datos.js';
import * as datos from '../claude/datos.js';
import { trocear, hrefDe, etiquetasDe, claveEtiqueta, etiquetaDia, horaDe, diaDe } from '../claude/texto.js';

export default {
  id: 'claude',
  titulo: 'Claude',
  icono: 'claude',
  montar(el) {
    el.classList.add('claude');

    // ---------- Estado ----------
    let mensajes = [];
    let etiqueta = null;          // clave de la etiqueta activa (o null = Todo)
    let soloFijados = false;
    let consulta = '';

    // ---------- Cabecera + lupa ----------
    const cab = cabecera({ icono: 'claude', titulo: 'Claude', sub: 'Tus proyectos de IA' });
    const btnBuscar = document.createElement('button');
    btnBuscar.type = 'button';
    btnBuscar.className = 'icono-btn';
    btnBuscar.setAttribute('aria-label', 'Buscar');
    btnBuscar.innerHTML = iconos.buscar;
    cab.append(btnBuscar);

    const barraBuscar = document.createElement('div');
    barraBuscar.className = 'claude-buscar';
    barraBuscar.hidden = true;
    barraBuscar.innerHTML = iconos.buscar;
    const campo = document.createElement('input');
    campo.type = 'search';
    campo.placeholder = 'Buscar en el cuaderno';
    campo.setAttribute('aria-label', 'Buscar mensajes');
    campo.setAttribute('enterkeyhint', 'search');
    campo.autocomplete = 'off';
    barraBuscar.append(campo);

    const chips = document.createElement('div');
    chips.className = 'claude-chips';
    chips.hidden = true;

    const franja = document.createElement('button');
    franja.type = 'button';
    franja.className = 'claude-fijados';
    franja.hidden = true;

    const zona = document.createElement('div');
    zona.className = 'chat-mensajes';

    const caja = document.createElement('form');
    caja.className = 'chat-caja';
    caja.innerHTML = `
      <textarea rows="1" enterkeyhint="enter" autocapitalize="sentences" aria-label="Escribe un mensaje"></textarea>
      <button class="enviar" type="submit" aria-label="Enviar" disabled>${iconos.enviar}</button>`;
    const texto = caja.querySelector('textarea');
    texto.placeholder = 'Idea, tarea o enlace… (#Proyecto para etiquetar)';
    const enviar = caja.querySelector('.enviar');

    el.append(cab, barraBuscar, chips, franja, zona, caja);

    // ---------- Pintar ----------
    function visibles() {
      const q = notas.normalizar(consulta.trim());
      return mensajes.filter((m) =>
        (!soloFijados || m.fijado) &&
        (!etiqueta || etiquetasDe(m.texto).some((t) => claveEtiqueta(t) === etiqueta)) &&
        (!q || notas.normalizar(m.texto).includes(q)));
    }

    function pintarChips() {
      const vistas = new Map();                    // clave -> forma escrita la última vez
      for (const m of mensajes) for (const t of etiquetasDe(m.texto)) vistas.set(claveEtiqueta(t), t);
      if (etiqueta && !vistas.has(etiqueta)) etiqueta = null;      // la etiqueta ya no existe
      chips.hidden = !vistas.size;
      const lista = [['', 'Todo'], ...[...vistas].sort((a, b) => a[0].localeCompare(b[0]))];
      chips.replaceChildren(...lista.map(([k, nombre]) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = nombre;
        b.classList.toggle('activo', (etiqueta ?? '') === k);
        b.addEventListener('click', () => { etiqueta = k || null; pintar({ abajo: true }); });
        return b;
      }));
    }

    function pintarFranja() {
      const n = mensajes.filter((m) => m.fijado).length;
      if (!n && soloFijados) soloFijados = false;
      franja.hidden = !n;
      franja.classList.toggle('activo', soloFijados);
      franja.replaceChildren();
      franja.insertAdjacentHTML('afterbegin', iconos.chincheta);
      franja.append(soloFijados ? ` Solo fijados (${n}) · tocar para ver todo` : ` ${n} ${n === 1 ? 'fijado' : 'fijados'}`);
    }

    /** Texto del mensaje con enlaces y etiquetas, creado con nodos del DOM (nunca innerHTML). */
    function contenido(m) {
      const span = document.createElement('span');
      span.className = 'texto';
      for (const p of trocear(m.texto)) {
        if (p.tipo === 'url') {
          const a = document.createElement('a');
          a.href = hrefDe(p.valor);
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.textContent = p.valor;
          span.append(a);
        } else if (p.tipo === 'tag') {
          const t = document.createElement('button');
          t.type = 'button';
          t.className = 'etiqueta';
          t.textContent = p.valor;
          t.addEventListener('click', () => { etiqueta = claveEtiqueta(p.valor); pintar({ abajo: true }); });
          span.append(t);
        } else {
          span.append(p.valor);
        }
      }
      return span;
    }

    function burbuja(m) {
      const b = document.createElement('div');
      b.className = 'burbuja mia claude-burbuja';
      const h = document.createElement('span');
      h.className = 'hora';
      if (m.fijado) h.insertAdjacentHTML('afterbegin', iconos.chincheta);
      h.append(horaDe(m.creado));
      b.append(contenido(m), h);
      pulsacionLarga(b, () => opciones(m));
      return b;
    }

    function pintar({ abajo = false } = {}) {
      pintarChips();
      pintarFranja();
      const lista = visibles();
      zona.replaceChildren();
      if (!mensajes.length) {
        zona.append(aviso('Tu cuaderno de proyectos de IA. Apunta ideas, tareas, enlaces y prompts. Con #NombreDeProyecto los agrupas.'));
      } else if (!lista.length) {
        zona.append(aviso('Ningún mensaje coincide con el filtro.'));
      }
      let dia = null;
      for (const m of lista) {
        const d = diaDe(m.creado);
        if (d !== dia) {
          dia = d;
          const sep = document.createElement('div');
          sep.className = 'chat-dia';
          sep.textContent = etiquetaDia(d);
          zona.append(sep);
        }
        zona.append(burbuja(m));
      }
      if (abajo) zona.scrollTop = zona.scrollHeight;
    }

    function aviso(t) {
      const p = document.createElement('p');
      p.className = 'claude-aviso';
      p.textContent = t;
      return p;
    }

    // ---------- Opciones (pulsación larga) ----------
    function opciones(m) {
      hoja(notas.titulo(m.texto) || 'Mensaje', [
        { texto: 'Copiar', fn: () => copiar(m.texto) },
        { texto: m.fijado ? 'Desfijar' : 'Fijar', fn: async () => { await datos.fijar(m); pintar(); } },
        { texto: 'Pasar a Notas', fn: async () => { await notas.crear(m.texto); toast('Pasado a Notas'); } },
        { texto: 'Borrar', peligro: true, fn: () => borrar(m) },
      ]);
    }

    async function borrar(m) {
      await datos.quitar(m.id);
      mensajes = mensajes.filter((x) => x.id !== m.id);
      pintar();
      toast('Mensaje borrado', {
        texto: 'Deshacer',
        fn: async () => {
          await datos.restaurar(m);
          mensajes = [...mensajes, m].sort((a, b) => a.creado - b.creado || a.id - b.id);
          pintar();
        },
      });
    }

    // ---------- Buscar, fijados ----------
    btnBuscar.addEventListener('click', () => {
      barraBuscar.hidden = !barraBuscar.hidden;
      if (barraBuscar.hidden) { campo.value = ''; consulta = ''; pintar(); }
      else campo.focus();
    });
    campo.addEventListener('input', () => { consulta = campo.value; pintar(); });
    franja.addEventListener('click', () => { soloFijados = !soloFijados; pintar({ abajo: true }); });

    // ---------- Escribir ----------
    function ajustar() {
      texto.style.height = 'auto';
      texto.style.height = Math.min(texto.scrollHeight, 132) + 'px';
      enviar.disabled = texto.value.trim() === '';
    }
    texto.addEventListener('input', ajustar);

    caja.addEventListener('submit', async (e) => {
      e.preventDefault();
      const t = texto.value.trim();
      if (!t) return;
      // Se vacía la caja ANTES del primer await: un segundo toque rápido ya no encuentra texto (sin duplicados)
      texto.value = '';
      ajustar();
      const m = await datos.crear(t);
      mensajes.push(m);
      // Si hay un filtro activo que ocultaría el mensaje nuevo, se quita para que se vea
      if (!visibles().includes(m)) { etiqueta = null; soloFijados = false; consulta = ''; campo.value = ''; }
      pintar({ abajo: true });
      texto.focus();                       // el teclado se queda abierto, como en WhatsApp
    });

    async function cargar() {
      mensajes = await datos.listarMensajes();
      pintar({ abajo: true });
    }

    cargar();
    return { alMostrar: cargar };          // al abrir la pestaña: recarga y baja al último mensaje
  },
};
