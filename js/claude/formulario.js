// Alta y edición de un elemento de Claude: pantalla completa con el texto y, si quieres, una foto.
import { iconos } from '../icons.js';
import { toast } from '../ui.js';
import { apilar } from '../atras.js';
import { borrador } from '../borradores.js';
import { reducir, imagenDe } from '../imagenes.js';
import * as datos from './datos.js';

export function abrirFormulario(raiz, { item = null, alCerrar }) {
  let imagen = item?.imagen ?? null;
  let guardando = false;

  const form = document.createElement('form');
  form.className = 'nota-editor claude-form';

  const cab = document.createElement('header');
  cab.className = 'cabecera';
  cab.innerHTML = `
    <button class="atras" type="button" aria-label="Atrás">${iconos.izquierda}<span>Atrás</span></button>
    <span class="nota-relleno"></span>
    <button class="texto-btn" type="submit">Guardar</button>`;

  const area = document.createElement('textarea');
  area.className = 'nota-area';
  area.setAttribute('aria-label', 'Enlace o idea');
  area.placeholder = 'Pega un enlace o escribe una idea… Usa #etiquetas';
  area.value = item?.texto ?? '';

  const previa = document.createElement('div');
  previa.className = 'claude-previa';

  const pie = document.createElement('div');
  pie.className = 'claude-pie';
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.innerHTML = `${iconos.clip}<span>Foto</span>`;
  const archivo = document.createElement('input');
  archivo.type = 'file';
  archivo.accept = 'image/*';
  archivo.hidden = true;
  pie.append(boton, archivo);

  form.append(cab, area, previa, pie);
  raiz.append(form);
  document.body.classList.add('editando-nota');

  function pintarPrevia() {
    previa.replaceChildren();
    previa.hidden = !imagen;
    if (!imagen) return;
    const quitar = document.createElement('button');
    quitar.type = 'button';
    quitar.className = 'barra-cancelar';
    quitar.textContent = 'Quitar foto';
    quitar.addEventListener('click', () => { imagen = null; pintarPrevia(); });
    previa.append(imagenDe(imagen), quitar);
  }
  pintarPrevia();

  boton.addEventListener('click', () => archivo.click());
  archivo.addEventListener('change', async () => {
    const f = archivo.files[0];
    archivo.value = '';
    if (!f) return;
    try { imagen = await reducir(f); pintarPrevia(); } catch (e) { console.warn(e); toast('No se pudo leer la foto'); }
  });

  const borr = item ? null : borrador(area, 'claude:nuevo');

  const quitarAtras = apilar(() => { cerrar(); return true; }, form);
  function cerrar() {
    quitarAtras();
    borr?.soltar();
    form.remove();
    document.body.classList.remove('editando-nota');
    alCerrar?.();
  }
  cab.querySelector('.atras').addEventListener('click', cerrar);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (guardando) return;
    if (!area.value.trim() && !imagen) { toast('Escribe algo o añade una foto'); return; }
    guardando = true;
    try {
      if (item) {
        const nuevo = { ...item, texto: area.value, imagen };
        if (!imagen) delete nuevo.imagen;
        // La url se vuelve a sacar del texto; solo se conserva si nunca estuvo escrita en él
        if (datos.extraerUrl(item.texto)) delete nuevo.url;
        await datos.actualizar(nuevo);
      } else {
        await datos.crear({ texto: area.value, imagen });
        borr.borrar();
      }
      cerrar();
    } catch (err) {
      console.error(err);
      guardando = false;
      toast('No se pudo guardar');
    }
  });

  if (!item) area.focus();
}
