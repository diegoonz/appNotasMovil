// Sección GALERÍA (barra inferior). Todas las fotos y vídeos de la app, para tenerlos fuera del móvil:
//   · Guardar en Fotos (o en Archivos, Drive…): la hoja de compartir de iOS, con lo seleccionado o con todo.
//   · Crear ZIP: un solo archivo con todo, que se puede guardar en Archivos o en Drive y volver a importar.
// La copia de seguridad (JSON) NO incluye estos archivos: van aquí. Antes de cada copia la app te avisa
// si hay archivos que no has guardado fuera.
import { cabecera, estadoVacio, toast, hoja } from '../ui.js';
import { iconos } from '../icons.js';
import { pulsacionLarga } from '../pulsacion.js';
import { verImagen } from '../imagenes.js';
import { verVideo, esVideo, leerAdjunto } from '../adjuntos.js';
import * as galeria from '../galeria/datos.js';

/** ¿Es una foto? (la principal de un registro, o una de las que se han ido añadiendo) */
const esFoto = (m) => m.campo === 'imagen' || m.campo.startsWith('fotos-');

const tamano = (bytes) => (bytes < 1048576 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1048576).toFixed(1).replace('.', ',')} MB`);

/** Descarga normal (en el PC, o si iOS no ofrece compartir). */
function descargar(archivo) {
  const url = URL.createObjectURL(archivo);
  const a = Object.assign(document.createElement('a'), { href: url, download: archivo.name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/**
 * Hoja de compartir con los archivos. Debe llamarse DIRECTAMENTE desde un toque (sin esperas antes),
 * si no iOS no abre la hoja.
 */
async function compartir(archivos, medios) {
  if (navigator.canShare?.({ files: archivos })) {
    try {
      await navigator.share({ files: archivos });
      galeria.marcarGuardados(medios);
    } catch (e) {
      if (e?.name === 'AbortError') return;          // lo cerraste tú
      console.warn(e);
      toast('No se pudo compartir. Prueba con menos archivos');
    }
    return;
  }
  for (const f of archivos) descargar(f);             // en el PC
  galeria.marcarGuardados(medios);
}

export default {
  id: 'galeria',
  titulo: 'Galería',
  icono: 'galeria',
  padre: 'menu',
  montar(el) {
    const cab = cabecera({ icono: 'galeria', titulo: 'Galería', sub: 'Fotos y vídeos de toda la app' });
    const sub = cab.querySelector('.sub');
    const zona = document.createElement('div');
    zona.className = 'scroll galeria';

    const barra = document.createElement('div');
    barra.className = 'gal-barra';
    const seleccionar = document.createElement('button');
    seleccionar.type = 'button';
    seleccionar.className = 'boton';
    seleccionar.textContent = 'Seleccionar';
    const fotos = document.createElement('button');
    fotos.type = 'button';
    fotos.className = 'boton principal';
    const zip = document.createElement('button');
    zip.type = 'button';
    zip.className = 'boton';
    zip.textContent = 'Crear ZIP de todo';
    const importar = document.createElement('label');
    importar.className = 'boton-archivo';
    importar.textContent = 'Importar ZIP';
    const entrada = document.createElement('input');
    entrada.type = 'file';
    entrada.accept = '.zip,application/zip';
    entrada.hidden = true;
    importar.append(entrada);
    // «Añadir»: varias a la vez; cada una se guarda aparte, así que ninguna sustituye a otra
    const anadir = document.createElement('label');
    anadir.className = 'boton-archivo gal-anadir';
    anadir.innerHTML = `${iconos.mas}<span>Añadir fotos o vídeos</span>`;
    const nuevas = document.createElement('input');
    nuevas.type = 'file';
    nuevas.multiple = true;
    nuevas.accept = 'image/*,video/*';
    nuevas.hidden = true;
    anadir.append(nuevas);
    nuevas.addEventListener('change', async () => {
      const lista = [...nuevas.files];
      nuevas.value = '';
      let bien = 0;
      for (const f of lista) {
        try { await galeria.anadir(await leerAdjunto(f)); bien++; } catch (e) { console.warn(e); toast(`No se pudo añadir: ${e.message}`); }
      }
      if (bien) toast(bien === 1 ? 'Añadida a la Galería' : `${bien} añadidas a la Galería`);
      recargar();
    });
    barra.append(anadir, seleccionar, fotos, zip, importar);

    const ayuda = document.createElement('p');
    ayuda.className = 'ayuda';
    ayuda.textContent = 'Toca una foto o un vídeo para verlo. Con «Seleccionar» eliges varios; si no eliges ninguno, se guardan todos.';

    const rejilla = document.createElement('div');
    rejilla.className = 'gal-rejilla';
    zona.append(barra, ayuda, rejilla);
    el.append(cab, zona);

    let medios = [];
    let seleccion = new Set();                       // claves de los elegidos
    let modoSeleccion = false;
    let urls = [];                                   // para liberar las miniaturas al repintar
    let vacio = null;
    let zipPreparado = null;                         // ZIP listo para compartir (paso 2)

    const claveDe = galeria.claveDe;
    const elegidos = () => (seleccion.size ? medios.filter((m) => seleccion.has(claveDe(m))) : medios);

    function pintarBarra() {
      const n = elegidos().length;
      seleccionar.textContent = modoSeleccion ? `Seleccionados: ${seleccion.size}` : 'Seleccionar';
      seleccionar.setAttribute('aria-pressed', String(modoSeleccion));
      fotos.textContent = `Guardar en Fotos (${n})`;
      fotos.disabled = n === 0;
      zip.disabled = medios.length === 0;
      if (zipPreparado) {
        zip.textContent = `Guardar ZIP (${tamano(zipPreparado.size)})`;
        zip.className = 'boton principal';
      } else {
        zip.textContent = 'Crear ZIP de todo';
        zip.className = 'boton';
      }
    }

    function tarjeta(m) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'gal-tile';
      const clave = claveDe(m);
      b.classList.toggle('elegida', seleccion.has(clave));
      if (esFoto(m)) {
        const img = document.createElement('img');
        const url = URL.createObjectURL(m.blob);
        urls.push(url);
        img.src = url;
        img.alt = '';
        b.append(img);
      } else {
        const v = document.createElement('span');
        v.className = 'gal-archivo';
        v.innerHTML = esVideo(m) ? iconos.video : iconos.clip;
        const n = document.createElement('small');
        n.textContent = m.nombre;                    // textContent: nunca HTML
        v.append(n);
        b.append(v);
      }
      const origen = document.createElement('span');
      origen.className = 'gal-origen';
      origen.textContent = m.origen;
      b.append(origen);
      if (!galeria.sinGuardar([m]).length) {
        const ok = document.createElement('span');
        ok.className = 'gal-ok';
        ok.textContent = '✓';
        ok.setAttribute('aria-label', 'Ya guardado fuera de la app');
        b.append(ok);
      }
      // Lo añadido desde aquí se puede quitar aquí (mantener pulsado); lo demás se quita en su sección
      pulsacionLarga(b, () => {
        if (modoSeleccion) return;
        if (m.origen !== 'Galería') { toast(`Esta está en ${m.origen}: se quita desde allí`); return; }
        hoja('Archivo de la Galería', [{ texto: 'Quitar de la Galería', peligro: true, fn: async () => {
          const deshacer = await galeria.quitarSuelto(m.uid);
          recargar();
          if (deshacer) toast('Quitado', { texto: 'Deshacer', fn: async () => { await deshacer(); recargar(); } });
        } }]);
      });
      b.addEventListener('click', () => {
        if (modoSeleccion) {
          seleccion.has(clave) ? seleccion.delete(clave) : seleccion.add(clave);
          b.classList.toggle('elegida', seleccion.has(clave));
          pintarBarra();
          return;
        }
        if (esFoto(m)) verImagen(m.blob);
        else if (esVideo(m)) verVideo(m.blob);
        else { toast('Este archivo se guarda con «Guardar en Fotos» o el ZIP'); }
      });
      return b;
    }

    async function recargar() {
      for (const u of urls) URL.revokeObjectURL(u);
      urls = [];
      medios = await galeria.listarMedios();
      seleccion = new Set([...seleccion].filter((k) => medios.some((m) => claveDe(m) === k)));
      zipPreparado = null;
      rejilla.replaceChildren(...medios.map(tarjeta));
      vacio?.remove();
      vacio = null;
      if (!medios.length) {
        vacio = estadoVacio({
          icono: 'galeria',
          titulo: 'Sin fotos ni vídeos',
          texto: 'Cuando adjuntes una foto o un vídeo en cualquier sección, aparecerá aquí.',
        });
        zona.append(vacio);
      }
      const pendientes = galeria.sinGuardar(medios).length;
      sub.textContent = `${medios.length} ${medios.length === 1 ? 'archivo' : 'archivos'} · ${pendientes} sin guardar fuera`;
      pintarBarra();
    }

    // Guardar en Fotos: todo se prepara en memoria y la hoja se abre en el mismo toque
    fotos.addEventListener('click', () => {
      const lista = elegidos();
      const archivos = lista.map((m) => new File([m.blob], esFoto(m) ? `${m.origen}-${m.uid}${m.campo === 'imagen' ? '' : '-' + m.campo}.${(m.tipo.split('/')[1] || 'jpg').replace('jpeg', 'jpg')}` : m.nombre, { type: m.tipo }));
      compartir(archivos, lista).then(() => recargar());
    });

    // ZIP en dos toques: primero se crea, luego se guarda (la hoja necesita un toque directo)
    zip.addEventListener('click', async () => {
      if (zipPreparado) {
        const f = zipPreparado;
        compartir([new File([f], 'galeria-appNotas.zip', { type: 'application/zip' })], medios).then(() => recargar());
        return;
      }
      zip.disabled = true;
      zip.textContent = 'Creando ZIP…';
      try {
        zipPreparado = await galeria.crearZipGaleria(medios);
        pintarBarra();
      } catch (e) {
        console.error(e);
        toast('No se pudo crear el ZIP');
        zip.disabled = false;
        pintarBarra();
      }
    });

    seleccionar.addEventListener('click', () => {
      modoSeleccion = !modoSeleccion;
      if (!modoSeleccion) seleccion.clear();
      recargar();
    });

    entrada.addEventListener('change', async () => {
      const f = entrada.files[0];
      entrada.value = '';
      if (!f) return;
      try {
        const r = await galeria.restaurarZipGaleria(f);
        toast(`${r.restaurados} archivos recuperados${r.sinRegistro ? ` · ${r.sinRegistro} sin sitio` : ''}`);
        recargar();
      } catch (e) {
        console.warn(e);
        toast(e.message || 'No se pudo importar el ZIP');
      }
    });

    return { alMostrar: () => recargar(), alOcultar: () => { for (const u of urls) URL.revokeObjectURL(u); urls = []; } };
  },
};
