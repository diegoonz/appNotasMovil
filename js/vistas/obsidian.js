// Pantalla OBSIDIAN (dentro de Más): lleva las notas a la bóveda en Markdown y trae de vuelta las que cambies allí.
// No hay plugin ni conexión directa: son archivos. Cada nota viaja con su uid, así que al volver se actualiza
// la misma nota. Nada se cambia sin que lo confirmes en la lista, y siempre hay «Deshacer».
import { cabecera, toast } from '../ui.js';
import { listar } from '../db.js';
import { crearZip, leerZip } from '../galeria/zip.js';
import * as notas from '../notas/datos.js';
import { aMarkdown, deMarkdown, mismoTexto, nombreArchivo, pareceSecreta } from '../notas/markdown.js';

const esMd = (n) => /\.md$/i.test(n) && !/(^|\/)(__MACOSX|\.)/.test(n);

/** Comparte (iPhone) o descarga (PC). Hay que llamarla directamente desde un toque. */
export async function entregar(archivos) {
  if (navigator.maxTouchPoints > 0 && navigator.canShare?.({ files: archivos })) {
    try { await navigator.share({ files: archivos }); } catch (e) { if (e?.name !== 'AbortError') { console.warn(e); toast('No se pudo compartir'); } }
    return;
  }
  for (const f of archivos) {
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(f), download: f.name });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }
}
export const archivoMd = (n) => new File([aMarkdown(n)], nombreArchivo(n), { type: 'text/markdown' });

export default {
  id: 'obsidian',
  titulo: 'Obsidian',
  icono: 'obsidian',
  padre: 'menu',
  montar(el) {
    const zona = document.createElement('div');
    zona.className = 'scroll obsidian';
    zona.innerHTML = `
      <p class="aviso">En la app, lo rápido: Hoy, Compras, Perris y fotos. En Obsidian, lo que se queda: proyectos y notas largas.</p>
      <section class="inicio-bloque">
        <h2>Traer de Obsidian</h2>
        <p class="ayuda">Elige las notas (.md) que hayas cambiado en la bóveda, o un ZIP con varias. Verás la lista antes de guardar nada.</p>
        <label class="boton-archivo">Elegir notas (.md o .zip)<input type="file" multiple hidden></label>
        <div class="obs-previa"></div>
      </section>
      <section class="inicio-bloque">
        <h2>Llevar a Obsidian</h2>
        <p class="ayuda">Un ZIP con un .md por nota. Ábrelo en Archivos y copia las notas a la carpeta <strong>Notas</strong> de la bóveda. Si ya tenías esas notas allí, tráelas antes: así se conservan sus enlaces de «Relacionado».</p>
        <label class="obs-secretas" hidden><input type="checkbox"><span></span></label>
        <button type="button" class="boton principal" data-a="preparar">Preparar notas</button>
        <button type="button" class="boton principal" data-a="guardar" hidden>Guardar ZIP</button>
      </section>`;
    el.append(cabecera({ icono: 'obsidian', titulo: 'Obsidian', sub: 'Llevar y traer notas' }), zona);
    const $ = (s) => zona.querySelector(s);
    const preparar = $('[data-a=preparar]');
    const guardar = $('[data-a=guardar]');
    const secretas = $('.obs-secretas');
    const previa = $('.obs-previa');

    // ---------- Llevar ----------
    let zip = null;
    function reiniciar() { zip = null; guardar.hidden = true; preparar.hidden = false; }
    async function pintarSalida() {
      reiniciar();
      const todas = await notas.listarNotas();
      const s = todas.filter(pareceSecreta);
      secretas.hidden = !s.length;
      secretas.querySelector('span').textContent = `Incluir también ${s.map((n) => `«${notas.titulo(n.texto)}»`).join(', ')}. Parece de contraseñas y saldría sin cifrar`;
      const n = todas.length - (secretas.querySelector('input').checked ? 0 : s.length);
      preparar.textContent = `Preparar ${n} ${n === 1 ? 'nota' : 'notas'}`;
      preparar.disabled = !n;
    }
    secretas.querySelector('input').addEventListener('change', pintarSalida);
    preparar.addEventListener('click', async () => {
      try {
        const conSecretas = secretas.querySelector('input').checked;
        const usados = new Set();
        const entradas = (await notas.listarNotas()).filter((n) => conSecretas || !pareceSecreta(n)).map((n) => {
          const base = nombreArchivo(n).replace(/\.md$/i, '');
          let nombre = base;
          for (let i = 2; usados.has(nombre.toLowerCase()); i++) nombre = `${base} ${i}`;
          usados.add(nombre.toLowerCase());
          return { nombre: `Notas/${nombre}.md`, datos: new Blob([aMarkdown(n)]) };
        });
        zip = new File([await crearZip(entradas)], 'notas-obsidian.zip', { type: 'application/zip' });
        guardar.textContent = `Guardar ZIP (${entradas.length} notas)`;
        guardar.hidden = false;
        preparar.hidden = true;
      } catch (e) { console.error(e); toast('No se pudieron preparar las notas'); }
    });
    guardar.addEventListener('click', () => { if (zip) entregar([zip]).then(pintarSalida); });

    // ---------- Traer ----------
    $('input[type=file]').addEventListener('change', async (e) => {
      const elegidos = [...e.target.files];
      e.target.value = '';
      if (!elegidos.length) return;
      const leidos = [];
      let malos = 0;
      for (const f of elegidos) {
        try {
          if (/\.zip$/i.test(f.name)) {
            for (const [n, b] of await leerZip(f)) if (esMd(n)) leidos.push(deMarkdown(await b.text(), n));
          } else if (esMd(f.name)) leidos.push(deMarkdown(await f.text(), f.name));
          else malos++;
        } catch (err) { console.warn(f.name, err); malos++; }
      }
      pintarPrevia(leidos, malos, await listar('notas'));
    });

    function pintarPrevia(leidos, malos, locales) {
      const filas = [];
      let iguales = 0;
      let ajenas = 0;                                       // diario, proyectos, perris…: no son notas de la app
      const vistas = new Set();
      for (const d of leidos) {
        if ((d.tipo && d.tipo !== 'nota') || !d.texto.trim()) { ajenas++; continue; }
        const mia = locales.find((n) => (d.uid ? n.uid === d.uid : n.mdArchivo === d.mdArchivo));
        const clave = mia?.uid ?? d.uid ?? d.mdArchivo;
        if (vistas.has(clave)) continue;                    // la misma nota dos veces en el lote
        vistas.add(clave);
        if (mia && mismoTexto(mia, d)) {
          iguales++;
          // Mismo texto: solo se recuerdan sus enlaces de Obsidian para devolverlos al exportar
          if ((mia.mdCola ?? '') !== d.mdCola || mia.mdArchivo !== d.mdArchivo) notas.guardarNota(Object.assign(mia, { mdCola: d.mdCola, mdMeta: d.mdMeta, mdArchivo: d.mdArchivo }));
          continue;
        }
        filas.push({ d, mia });
      }
      previa.replaceChildren();
      const p = document.createElement('p');
      p.className = 'ayuda';
      p.textContent = [
        filas.length ? 'Marca lo que quieres guardar:' : 'Nada que cambiar.',
        iguales ? `${iguales} ${iguales === 1 ? 'está igual' : 'están igual'}.` : '',
        ajenas ? `${ajenas} ${ajenas === 1 ? 'no es una nota' : 'no son notas'} de la app y se ${ajenas === 1 ? 'salta' : 'saltan'}.` : '',
        malos ? `${malos} no se ${malos === 1 ? 'ha' : 'han'} podido leer.` : '',
      ].filter(Boolean).join(' ');
      previa.append(p);
      if (!filas.length) return;
      for (const f of filas) {
        const l = document.createElement('label');
        l.className = 'obs-fila';
        f.usar = document.createElement('input');
        f.usar.type = 'checkbox';
        f.usar.checked = true;
        const t = document.createElement('span');
        t.innerHTML = '<strong></strong><small></small>';
        t.querySelector('strong').textContent = notas.titulo(f.d.texto);
        t.querySelector('small').textContent = f.mia ? `Cambia la nota que tienes (editada aquí: ${notas.fechaCorta(f.mia.editada)})` : 'Nota nueva';
        l.append(f.usar, t);
        previa.append(l);
      }
      const ok = document.createElement('button');
      ok.type = 'button';
      ok.className = 'boton principal';
      ok.textContent = 'Guardar las marcadas';
      ok.addEventListener('click', async () => {
        ok.disabled = true;
        const deshacer = [];
        const ahora = Date.now();
        try {
          for (const { d, mia, usar } of filas) {
            if (!usar.checked) continue;
            const cambios = { texto: d.texto, html: d.html, mdCola: d.mdCola, mdMeta: d.mdMeta, mdArchivo: d.mdArchivo };
            if (mia) {
              const antes = { ...mia };
              await notas.guardarNota({ ...mia, ...cambios, editada: ahora });
              deshacer.push(() => notas.restaurar(antes));
            } else {
              const fecha = (x) => { const t = Date.parse(`${x}T12:00`); return Number.isNaN(t) ? ahora : Math.min(t, ahora); };
              const n = { ...cambios, fijada: false, creada: fecha(d.creado), editada: fecha(d.editado) };
              if (d.uid) n.uid = d.uid;
              const id = await notas.guardarNota(n);
              deshacer.push(() => notas.quitar(id));
            }
          }
          previa.replaceChildren();
          toast(`${deshacer.length} ${deshacer.length === 1 ? 'nota guardada' : 'notas guardadas'}`, deshacer.length ? { texto: 'Deshacer', fn: async () => { for (const f of deshacer) await f(); toast('Deshecho'); } } : undefined);
          pintarSalida();
        } catch (e) { console.error(e); ok.disabled = false; toast('No se pudo guardar todo'); }
      });
      previa.append(ok);
    }

    return { alMostrar: () => pintarSalida(), alOcultar: () => previa.replaceChildren() };
  },
};
