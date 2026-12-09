// Router: construye la barra inferior y cambia de sección sin recargar la página.
// Cada sección se crea la primera vez que se visita y luego solo se muestra/oculta,
// así conserva su scroll y lo que hayas escrito a medias.
import { iconos } from './icons.js';

export function iniciarRouter(secciones, porDefecto) {
  const vistas = document.getElementById('vistas');
  const nav = document.getElementById('nav');
  const montadas = new Map();   // id -> { el, api }
  let actual = null;

  // Barra inferior
  const botones = new Map();
  for (const s of secciones) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.id = s.id;
    b.innerHTML = `${iconos[s.icono]}<span>${s.titulo}</span>`;
    b.addEventListener('click', () => ir(s.id));
    nav.appendChild(b);
    botones.set(s.id, b);
  }

  function ir(id, { historial = true } = {}) {
    const s = secciones.find((x) => x.id === id) ?? secciones.find((x) => x.id === porDefecto);
    if (!s || s.id === actual) return;

    if (!montadas.has(s.id)) {
      const el = document.createElement('section');
      el.className = 'vista';
      el.id = `vista-${s.id}`;
      vistas.appendChild(el);
      montadas.set(s.id, { el, api: s.montar(el) ?? {} });
    }

    if (actual) {
      montadas.get(actual).el.classList.remove('activo');
      botones.get(actual).classList.remove('activo');
      botones.get(actual).removeAttribute('aria-current');
    }
    const { el, api } = montadas.get(s.id);
    el.classList.add('activo');
    botones.get(s.id).classList.add('activo');
    botones.get(s.id).setAttribute('aria-current', 'page');
    actual = s.id;
    api.alMostrar?.();

    if (historial) history.replaceState(null, '', `#${s.id}`);   // recuerda la sección al recargar
  }

  window.addEventListener('hashchange', () => ir(location.hash.slice(1), { historial: false }));
  ir(location.hash.slice(1) || porDefecto);
}
