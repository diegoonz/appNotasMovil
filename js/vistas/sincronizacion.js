// Pantalla SINCRONIZACIÓN (dentro de Más): activar con el código del servidor y ver cómo va.
import { cabecera, toast } from '../ui.js';
import { activar, desactivar, estado, sincronizarYa, cuantosPendientes, codigoDeAvisos } from '../sync.js';

function haceCuanto(t) {
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 45) return 'hace un momento';
  if (s < 3600) return `hace ${Math.round(s / 60)} min`;
  if (s < 86400) return `hace ${Math.round(s / 3600)} h`;
  return new Date(t).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export default {
  id: 'sincronizacion',
  titulo: 'Sincronización',
  icono: 'sync',
  padre: 'menu',
  montar(el) {
    const zona = document.createElement('div');
    zona.className = 'scroll sincro';
    zona.innerHTML = `
      <div class="sincro-apagada">
        <p class="ayuda">Con la sincronización, lo que apuntes aquí aparece en tus otros dispositivos (el iPhone y el portátil) y al revés. Se hace sola cada poco y al abrir la app.</p>
        <p class="ayuda">Escribe el código del servidor (<code>servidor#token</code>, el mismo de los avisos). Hazlo en cada dispositivo.</p>
        <form class="sincro-form">
          <input class="campo" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="servidor#token" aria-label="Código del servidor">
          <button type="submit" class="boton principal">Activar sincronización</button>
        </form>
        <button type="button" class="boton" data-a="avisos" hidden>Usar el código de los avisos</button>
        <p class="ayuda">Antes de activarla por primera vez, guarda una <strong>copia de seguridad</strong> (Más → Copia de seguridad).</p>
      </div>
      <div class="sincro-encendida" hidden>
        <div class="aviso sincro-estado" role="status"></div>
        <p class="ayuda sincro-pendientes"></p>
        <p class="aviso sincro-maestra" hidden>Las contraseñas de este dispositivo usan otra contraseña maestra que las del otro dispositivo: no se mezclan. Deja las contraseñas en uno solo y bórralas del otro.</p>
        <button type="button" class="boton principal" data-a="ya">Sincronizar ahora</button>
        <button type="button" class="boton" data-a="apagar">Desactivar en este dispositivo</button>
        <p class="ayuda">Si cambias lo mismo en dos dispositivos sin conexión, se queda el último cambio. Los datos se guardan en tu servidor sin cifrar, salvo las contraseñas.</p>
      </div>`;
    el.append(cabecera({ icono: 'sync', titulo: 'Sincronización', sub: 'iPhone y portátil, con los mismos datos' }), zona);

    const apagada = zona.querySelector('.sincro-apagada');
    const encendida = zona.querySelector('.sincro-encendida');
    const form = zona.querySelector('.sincro-form');
    const campo = form.querySelector('input');
    const botonActivar = form.querySelector('button');
    const usarAvisos = zona.querySelector('[data-a=avisos]');
    const caja = zona.querySelector('.sincro-estado');
    const pendientes = zona.querySelector('.sincro-pendientes');
    const maestra = zona.querySelector('.sincro-maestra');
    const ya = zona.querySelector('[data-a=ya]');

    async function pintar() {
      const e = estado();
      apagada.hidden = e.activa;
      encendida.hidden = !e.activa;
      usarAvisos.hidden = e.activa || !codigoDeAvisos();
      if (!e.activa) return;
      caja.classList.toggle('mal', Boolean(e.error));
      caja.textContent = e.error ? `${e.error}. Se reintentará sola.` : e.ultima ? `Sincronizado ${haceCuanto(e.ultima)}` : 'Sincronizando por primera vez…';
      maestra.hidden = !e.maestra;
      const n = await cuantosPendientes().catch(() => 0);
      pendientes.textContent = n ? `${n} cambio${n === 1 ? '' : 's'} pendiente${n === 1 ? '' : 's'} de subir` : 'Todo subido';
    }

    async function encender(codigo) {
      botonActivar.disabled = true;
      usarAvisos.disabled = true;
      try {
        await activar(codigo);
        campo.value = '';
        toast('Sincronización activada');
      } catch (err) {
        // El detalle técnico (sin el token) ayuda a saber si es red, CORS o el código
        const detalle = err.estado ? '' : ` (${String(err.name || 'Error')}: ${String(err.message || '').slice(0, 80)})`;
        toast(err.estado === 401 ? 'Código incorrecto' : err.message === 'Ese código no es válido' ? err.message : `No se pudo conectar con el servidor${detalle}`);
      }
      botonActivar.disabled = false;
      usarAvisos.disabled = false;
      pintar();
    }

    form.addEventListener('submit', (e) => { e.preventDefault(); if (campo.value.trim()) encender(campo.value); });
    usarAvisos.addEventListener('click', () => { const c = codigoDeAvisos(); if (c) encender(c); });
    ya.addEventListener('click', async () => {
      ya.disabled = true;
      caja.textContent = 'Sincronizando…';
      await sincronizarYa();
      ya.disabled = false;
      pintar();
    });
    zona.querySelector('[data-a=apagar]').addEventListener('click', () => { desactivar(); toast('Sincronización desactivada en este dispositivo'); pintar(); });

    window.addEventListener('sync-estado', () => { if (el.classList.contains('activo')) pintar(); });
    return { alMostrar: pintar };
  },
};
