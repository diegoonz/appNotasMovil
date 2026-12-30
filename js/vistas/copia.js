// Pantalla COPIA DE SEGURIDAD (dentro de Más).
import { cabecera, toast } from '../ui.js';
import { exportar, restaurar } from '../copia.js';
import { irA } from '../router.js';
import { hoja } from '../ui.js';
import * as galeria from '../galeria/datos.js';

export default {
  id: 'copia',
  titulo: 'Copia de seguridad',
  icono: 'copia',
  padre: 'menu',
  montar(el) {
    const zona = document.createElement('div');
    zona.className = 'scroll copia';
    zona.innerHTML = `
      <p class="ayuda">Los datos viven solo en este iPhone. Guarda de vez en cuando una copia en Archivos o en iCloud Drive.</p>
      <button type="button" class="boton principal" data-a="preparar">Preparar copia</button>
      <button type="button" class="boton principal" data-a="guardar" hidden>Guardar archivo</button>
      <p class="ayuda">Las contraseñas van cifradas. <strong>Todo lo demás va sin cifrar</strong>: no compartas el archivo.</p>
      <p class="ayuda">Esta copia <strong>no incluye fotos ni vídeos</strong>: están en la Galería, que los guarda en un ZIP aparte.</p>
      <label class="boton-archivo">Importar una copia (.json)<input type="file" accept=".json,application/json" hidden></label>
      <p class="resultado" role="status"></p>
      <form class="claves-copia" hidden>
        <input class="campo" type="password" autocomplete="off" placeholder="Contraseña maestra de la copia" aria-label="Contraseña maestra de la copia">
        <button type="submit" class="boton principal">Importar contraseñas</button>
      </form>`;
    const preparar = zona.querySelector('[data-a=preparar]');
    const guardar = zona.querySelector('[data-a=guardar]');
    const archivo = zona.querySelector('input');
    const resultado = zona.querySelector('.resultado');
    el.append(cabecera({ icono: 'copia', titulo: 'Copia', sub: 'Exportar e importar todo' }), zona);

    let copia = null;

    // En dos toques: iOS solo abre la hoja de compartir justo después de uno, y preparar la copia tarda
    async function prepararYa() {
      preparar.disabled = true;
      try {
        const nombre = `appNotas-${new Date().toISOString().slice(0, 10)}.json`;
        copia = new File([JSON.stringify(await exportar())], nombre, { type: 'application/json' });
        guardar.textContent = `Guardar ${nombre} (${Math.max(1, Math.round(copia.size / 1024))} KB)`;
        guardar.hidden = false;
        preparar.hidden = true;
      } catch (e) { console.error(e); toast('No se pudo preparar la copia'); }
      preparar.disabled = false;
    }

    // Antes de la copia: si hay fotos o vídeos que no has guardado fuera de la app, lo avisa
    preparar.addEventListener('click', async () => {
      let pendientes = 0;
      try { pendientes = galeria.sinGuardar(await galeria.listarMedios()).length; } catch (e) { console.warn(e); }
      if (!pendientes) { prepararYa(); return; }
      hoja(`Tienes ${pendientes} ${pendientes === 1 ? 'foto o vídeo' : 'fotos y vídeos'} sin guardar fuera de la app`, [
        { texto: 'Ir a la Galería para guardarlos', fn: () => irA('galeria') },
        { texto: 'Hacer la copia igualmente', fn: () => prepararYa() },
      ]);
    });

    function reiniciar() {
      copia = null;
      guardar.hidden = true;
      preparar.hidden = false;
    }

    guardar.addEventListener('click', async () => {
      if (!copia) return;
      try {
        if (navigator.maxTouchPoints > 0 && navigator.canShare?.({ files: [copia] })) {
          await navigator.share({ files: [copia] });
        } else {
          const a = document.createElement('a');
          a.href = URL.createObjectURL(copia);
          a.download = copia.name;
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 10000);
        }
        reiniciar();
      } catch (e) {
        if (e.name !== 'AbortError') { console.warn(e); toast('No se pudo guardar el archivo'); }
      }
    });

    const puerta = zona.querySelector('.claves-copia');
    const maestra = puerta.querySelector('input');
    let pendiente = null;                     // copia cuyas contraseñas esperan la maestra

    const AVISOS = {
      'otra-maestra': ' · Las contraseñas NO se han importado: aquí ya hay contraseñas con otra maestra',
      'pide-maestra': ' · Para las contraseñas, escribe la maestra de esa copia',
      'maestra-mala': ' · Esa no es la contraseña de la copia',
    };

    async function aplicar(datos, clave = '') {
      resultado.textContent = 'Importando…';
      const r = await restaurar(datos, clave);
      resultado.textContent = `${r.nuevos} añadidos · ${r.actualizados} actualizados (la copia era más reciente) · ${r.repetidos} ya estaban${AVISOS[r.claves] ?? ''}`;
      pendiente = r.claves === 'pide-maestra' || r.claves === 'maestra-mala' ? datos : null;
      puerta.hidden = !pendiente;
      maestra.value = '';
    }

    archivo.addEventListener('change', async () => {
      const f = archivo.files[0];
      archivo.value = '';
      if (!f) return;
      try {
        await aplicar(JSON.parse(await f.text()));
      } catch (e) {
        console.warn(e);
        resultado.textContent = 'Ese archivo no es una copia de esta app.';
      }
    });

    puerta.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!pendiente || !maestra.value) return;
      try { await aplicar(pendiente, maestra.value); } catch (err) { console.warn(err); toast('No se pudo importar'); }
    });

    const olvidar = () => { pendiente = null; maestra.value = ''; puerta.hidden = true; };
    return { alMostrar: () => { reiniciar(); olvidar(); resultado.textContent = ''; }, alOcultar: olvidar };
  },
};
