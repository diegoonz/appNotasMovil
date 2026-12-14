// Pantalla COPIA DE SEGURIDAD (dentro de Más).
import { cabecera, toast } from '../ui.js';
import { exportar, restaurar } from '../copia.js';

export default {
  id: 'copia',
  titulo: 'Copia de seguridad',
  icono: 'copia',
  padre: 'mas',
  montar(el) {
    const zona = document.createElement('div');
    zona.className = 'scroll copia';
    zona.innerHTML = `
      <p class="ayuda">Los datos viven solo en este iPhone. Guarda de vez en cuando una copia en Archivos o en iCloud Drive.</p>
      <button type="button" class="boton principal" data-a="preparar">Preparar copia</button>
      <button type="button" class="boton principal" data-a="guardar" hidden>Guardar archivo</button>
      <p class="ayuda">Las contraseñas van cifradas. <strong>Todo lo demás va sin cifrar</strong>: no compartas el archivo.</p>
      <label class="boton-archivo">Importar una copia (.json)<input type="file" accept=".json,application/json" hidden></label>
      <p class="resultado" role="status"></p>`;
    const preparar = zona.querySelector('[data-a=preparar]');
    const guardar = zona.querySelector('[data-a=guardar]');
    const archivo = zona.querySelector('input');
    const resultado = zona.querySelector('.resultado');
    el.append(cabecera({ icono: 'copia', titulo: 'Copia', sub: 'Exportar e importar todo' }), zona);

    let copia = null;

    // En dos toques: iOS solo abre la hoja de compartir justo después de uno, y preparar la copia tarda
    preparar.addEventListener('click', async () => {
      preparar.disabled = true;
      try {
        const nombre = `appNotas-${new Date().toISOString().slice(0, 10)}.json`;
        copia = new File([JSON.stringify(await exportar())], nombre, { type: 'application/json' });
        guardar.textContent = `Guardar ${nombre} (${Math.max(1, Math.round(copia.size / 1024))} KB)`;
        guardar.hidden = false;
        preparar.hidden = true;
      } catch (e) { console.error(e); toast('No se pudo preparar la copia'); }
      preparar.disabled = false;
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

    archivo.addEventListener('change', async () => {
      const f = archivo.files[0];
      archivo.value = '';
      if (!f) return;
      resultado.textContent = 'Importando…';
      try {
        const r = await restaurar(JSON.parse(await f.text()));
        resultado.textContent = `${r.nuevos} añadidos · ${r.repetidos} ya estaban`
          + (r.claves === 'ok' ? '' : ' · Las contraseñas NO se han importado: la copia usa otra contraseña maestra');
      } catch (e) {
        console.warn(e);
        resultado.textContent = 'Ese archivo no es una copia de esta app.';
      }
    });

    return { alMostrar: () => { reiniciar(); resultado.textContent = ''; } };
  },
};
