// Sección NOTAS: cosas que apuntas sin fecha (antes el Bloc de notas).
import { cabecera, estadoVacio, toast, hoja, deslizarParaRecargar } from '../ui.js';
import { sincronizarYa } from '../sync.js';
import { irA } from '../router.js';
import { entregar, archivoMd } from './obsidian.js';
import { iconos } from '../icons.js';
import * as datos from '../notas/datos.js';
import { abrirEditor, copiar } from '../notas/editor.js';
import { imagenDe } from '../imagenes.js';
import { nodoAdjunto, fotosDe } from '../adjuntos.js';

/** Toque corto = `toque`; mantener pulsado = `largo`. Un movimiento (scroll) cancela la pulsación. */
function pulsacion(boton, { toque, largo }) {
  let t, x, y, disparada = false;
  const cancelar = () => clearTimeout(t);
  boton.addEventListener('pointerdown', (e) => {
    disparada = false;
    x = e.clientX; y = e.clientY;
    t = setTimeout(() => { disparada = true; navigator.vibrate?.(10); largo(); }, 450);
  });
  boton.addEventListener('pointermove', (e) => { if (Math.hypot(e.clientX - x, e.clientY - y) > 10) cancelar(); });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) boton.addEventListener(ev, cancelar);
  boton.addEventListener('contextmenu', (e) => e.preventDefault());
  boton.addEventListener('click', () => { if (disparada) { disparada = false; return; } toque(); });
}

let pedida = null;
/** Abre Notas con esa nota abierta (desde Inicio). */
export const pedirNota = (id) => { pedida = id; irA('notas'); };

export default {
  id: 'notas',
  titulo: 'Notas',
  icono: 'notas',
  montar(el) {
    const cab = cabecera({ icono: 'notas', titulo: 'Notas', sub: 'Apuntes sin fecha' });
    const sub = cab.querySelector('.sub');

    const buscador = document.createElement('div');
    buscador.className = 'notas-buscar';
    buscador.innerHTML = iconos.buscar;
    const campo = document.createElement('input');
    campo.type = 'search';
    campo.placeholder = 'Buscar';
    campo.setAttribute('aria-label', 'Buscar en las notas');
    campo.setAttribute('enterkeyhint', 'search');
    campo.autocomplete = 'off';
    buscador.append(campo);

    const zona = document.createElement('div');
    zona.className = 'scroll';

    const fab = document.createElement('button');
    fab.className = 'fab';
    fab.type = 'button';
    fab.setAttribute('aria-label', 'Nueva nota');
    fab.innerHTML = iconos.mas;

    el.append(cab, buscador, zona, fab);
    // Deslizar hacia abajo: trae lo último del servidor (si la sincronización está activa) y vuelve a leer las notas
    deslizarParaRecargar(zona, async () => { await sincronizarYa(); await recargar(); });

    let notas = [];
    let ficha = 0;                       // evita que una carga lenta pise a otra más nueva

    async function recargar() {
      const mia = ++ficha;
      const lista = await datos.listarNotas();
      if (mia !== ficha) return;
      notas = lista;
      pintar();
      const n = pedida !== null && notas.find((x) => x.id === pedida);
      pedida = null;
      if (n && !el.querySelector('.nota-editor')) abrir(n);
    }

    const abrir = (nota) => abrirEditor(el, { nota, alCerrar: recargar, alCambiar: recargar });

    function opciones(n) {
      hoja(datos.titulo(n.texto), [
        { texto: n.fijada ? 'Desfijar' : 'Fijar', fn: async () => { await datos.fijar(n); recargar(); } },
        { texto: 'Copiar texto', fn: () => copiar(n.texto) },
        { texto: 'Enviar a Obsidian (.md)', fn: () => entregar([archivoMd(n)]) },
        { texto: 'Borrar', peligro: true, fn: () => borrar(n) },
      ]);
    }

    async function borrar(n) {
      const copia = { ...n };
      await datos.quitar(n.id);
      recargar();
      toast('Nota borrada', { texto: 'Deshacer', fn: async () => { await datos.restaurar(copia); recargar(); } });
    }

    function tarjeta(n) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'nota-tarjeta';
      const cont = document.createElement('span');
      cont.className = 'nota-cont';
      const t = document.createElement('strong');
      t.textContent = datos.titulo(n.texto) || 'Nota vacía';       // textContent: nunca HTML
      const r = document.createElement('span');
      r.className = 'nota-resto';
      r.textContent = datos.resto(n.texto);
      cont.append(t, r);
      const f = document.createElement('span');
      f.className = 'nota-fecha';
      f.textContent = datos.fechaCorta(n.editada);
      b.append(cont);
      if (n.imagen || n.archivo) {
        const mini = document.createElement('span');
        mini.className = n.imagen ? 'compra-mini' : 'compra-mini archivo';
        mini.append(n.imagen ? imagenDe(n.imagen) : nodoAdjunto(n));
        const cuantas = fotosDe(n).length;
        if (cuantas > 1) { const c = document.createElement('small'); c.className = 'mini-cuenta'; c.textContent = cuantas; mini.append(c); }
        b.append(mini);
      }
      b.append(f);
      pulsacion(b, { toque: () => abrir(n), largo: () => opciones(n) });
      return b;
    }

    function grupo(titulo, lista, conChincheta) {
      const sec = document.createElement('section');
      sec.className = 'notas-grupo';
      const h = document.createElement('h2');
      if (conChincheta) h.innerHTML = iconos.chincheta;            // icono propio, sin datos del usuario
      h.append(titulo);
      sec.append(h, ...lista.map(tarjeta));
      return sec;
    }

    function pintar() {
      sub.textContent = notas.length ? `${notas.length} ${notas.length === 1 ? 'nota' : 'notas'}` : 'Apuntes sin fecha';
      buscador.hidden = !notas.length;
      if (!notas.length) {
        zona.replaceChildren(estadoVacio({
          icono: 'notas',
          titulo: 'Aún no hay notas',
          texto: 'Apunta aquí lo que quieras sin fecha: ideas, listas, cosas que no quieres olvidar.',
        }));
        return;
      }
      const visibles = datos.filtrar(notas, campo.value);
      if (!visibles.length) {
        const p = document.createElement('p');
        p.className = 'notas-sin';
        p.textContent = 'Ninguna nota coincide con la búsqueda.';
        zona.replaceChildren(p);
        return;
      }
      const fijadas = visibles.filter((n) => n.fijada);
      const otras = visibles.filter((n) => !n.fijada);
      zona.replaceChildren(
        ...(fijadas.length ? [grupo('Fijadas', fijadas, true)] : []),
        ...(otras.length ? [grupo('Notas', otras, false)] : []),
      );
    }

    campo.addEventListener('input', pintar);
    fab.addEventListener('click', () => abrir(null));              // síncrono: así iOS abre el teclado

    datos.rescatar().catch((e) => console.error('No se pudo recuperar la nota', e)).finally(recargar);
    return { alMostrar: recargar };
  },
};
