// Sección PEGAR Y GUARDAR (desde el menú de arriba a la derecha).
// Aquí cae lo que compartes desde otras apps (atajo «Guardar en Notas»). Cada elemento tiene «Copiar»:
// lo deja en el portapapeles y enciende la barra morada «Pegar» para llevarlo a la sección que quieras.
import { cabecera, estadoVacio, toast } from '../ui.js';
import { iconos } from '../icons.js';
import { botonAdjunto, abrirArchivo, tieneAdjunto } from '../adjuntos.js';
import { pegarYGuardar } from '../compartir.js';
import { marcarPendiente } from '../barra-pegar.js';
import * as datos from '../bandeja/datos.js';

export default {
  id: 'pegar',
  titulo: 'Pegar y guardar',
  icono: 'pegar',
  padre: 'menu',
  montar(el) {
    const cab = cabecera({ icono: 'pegar', titulo: 'Pegar y guardar', sub: 'Enlaces, fotos y archivos compartidos' });
    const zona = document.createElement('div');
    zona.className = 'scroll';

    const pegarAqui = document.createElement('button');
    pegarAqui.type = 'button';
    pegarAqui.className = 'boton principal pegar-desde-portapapeles';
    pegarAqui.innerHTML = `${iconos.pegar}<span>Pegar desde el portapapeles</span>`;
    pegarAqui.addEventListener('click', () => pegarYGuardar());

    const ayuda = document.createElement('p');
    ayuda.className = 'pegar-ayuda';
    ayuda.textContent = 'Pulsa Copiar en lo que quieras llevar a otra sección. Luego, en la barra morada de arriba, Pegar.';

    const lista = document.createElement('ul');
    lista.className = 'pegar-lista';
    zona.append(pegarAqui, ayuda, lista);
    el.append(cab, zona);

    let vacio = null;
    async function recargar() {
      const todos = await datos.listarTodo();
      lista.replaceChildren(...todos.map(fila));
      vacio?.remove();
      vacio = null;
      if (!todos.length) {
        vacio = estadoVacio({
          icono: 'pegar',
          titulo: 'Nada guardado',
          texto: 'Comparte un enlace, una foto o un vídeo desde otra app con el atajo «Guardar en Notas» y aparecerá aquí.',
        });
        zona.append(vacio);
      }
    }

    function fila(r) {
      const li = document.createElement('li');
      li.className = 'pegar-fila';
      const cuerpo = document.createElement('div');
      cuerpo.className = 'pegar-cuerpo';
      const titulo = document.createElement('strong');
      titulo.textContent = datos.tituloDe(r);                   // textContent: nunca HTML
      cuerpo.append(titulo);
      if (r.url && r.texto?.trim()) {
        const u = document.createElement('small');
        u.textContent = r.url;
        cuerpo.append(u);
      }
      const acciones = document.createElement('div');
      acciones.className = 'pegar-acciones';
      if (tieneAdjunto(r) && (r.imagen || r.archivo)) {
        const mini = botonAdjunto(r, 'compra-mini');
        if (mini) acciones.append(mini);
      }
      const copiarBoton = document.createElement('button');
      copiarBoton.type = 'button';
      copiarBoton.className = 'boton principal pegar-copiar';
      // Un archivo (vídeo, PDF…) no cabe en el portapapeles de texto: se comparte desde la hoja de iOS
      copiarBoton.textContent = r.archivo && !r.imagen ? 'Compartir' : 'Copiar';
      copiarBoton.addEventListener('click', () => copiar(r));
      const borrarBoton = document.createElement('button');
      borrarBoton.type = 'button';
      borrarBoton.className = 'barra-cancelar';
      borrarBoton.textContent = 'Borrar';
      borrarBoton.addEventListener('click', () => borrar(r));
      acciones.append(copiarBoton, borrarBoton);
      li.append(cuerpo, acciones);
      return li;
    }

    async function copiar(r) {
      try {
        if (r.imagen) {
          await navigator.clipboard.write([new ClipboardItem({ [r.imagen.type || 'image/png']: r.imagen })]);
        } else if (r.archivo) {
          await abrirArchivo(r);
          return;
        } else {
          await navigator.clipboard.writeText(datos.textoDe(r));
        }
      } catch (e) {
        console.warn(e);
        toast('No se pudo copiar. Prueba otra vez');
        return;
      }
      r.copiadoEn = Date.now();
      await datos.actualizar(r);
      marcarPendiente();
      toast('Copiado. Ve a la sección y pulsa Pegar arriba');
    }

    async function borrar(r) {
      const copia = { ...r };
      await datos.quitar(r.id);
      recargar();
      toast('Borrado', { texto: 'Deshacer', fn: async () => { await datos.restaurar(copia); recargar(); } });
    }

    return { alMostrar: () => recargar() };
  },
};
