// Router: construye la barra inferior y cambia de sección sin recargar la página.
// Las secciones con `padre: 'menu'` no tienen botón: se abren desde el último botón de la barra («Más», js/menu.js)
// y su «Atrás» vuelve a la sección de la barra desde la que se entró.
// Cada sección se crea la primera vez que se visita y luego solo se muestra/oculta,
// así conserva su scroll y lo que hayas escrito a medias.
import { iconos } from './icons.js';

let navegar = () => {};
let alVolver = () => false;
/** Cambia de sección desde cualquier módulo. */
export const irA = (id) => navegar(id);
let refrescarActual = () => {};
/** Vuelve a pintar la sección abierta si muestra alguno de esos almacenes (datos llegados de otro dispositivo). */
export const refrescar = (almacenes) => refrescarActual(almacenes);
/** «Atrás» desde una sección que cuelga de otra (Recordatorios y Perris cuelgan de Más). */
export const volverSeccion = () => alVolver();

export function iniciarRouter(secciones, porDefecto) {
  const vistas = document.getElementById('vistas');
  const nav = document.getElementById('nav');
  const montadas = new Map();   // id -> { el, api }
  let actual = null;
  let anterior = null;          // sección de la barra desde la que se abrió una sección del menú

  // Barra inferior
  const botones = new Map();
  for (const s of secciones) {
    if (s.padre) continue;               // se llega desde su sección padre, sin botón propio
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.id = s.id;
    b.innerHTML = `${iconos[s.icono]}<span>${s.titulo}</span>`;
    b.addEventListener('click', () => ir(s.id));
    nav.insertBefore(b, document.getElementById('menu-mas'));   // «Más» siempre el último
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
      if (s.padre) {
        const atras = document.createElement('button');
        atras.type = 'button';
        atras.className = 'atras';
        atras.setAttribute('aria-label', 'Atrás');
        atras.innerHTML = iconos.izquierda;
        atras.addEventListener('click', volverDesdeMenu);
        el.querySelector('.cabecera')?.prepend(atras);
      }
    }

    if (s.padre && actual && !secciones.find((x) => x.id === actual)?.padre) anterior = actual;
    if (actual) {
      if (montadas.get(actual).el.contains(document.activeElement)) document.activeElement.blur();
      montadas.get(actual).el.classList.remove('activo');
      montadas.get(actual).api.alOcultar?.();
    }
    nav.classList.toggle('en-mas', Boolean(s.padre));     // «Más» queda marcado en las secciones que cuelgan de él
    for (const boton of botones.values()) { boton.classList.remove('activo'); boton.removeAttribute('aria-current'); }
    const { el, api } = montadas.get(s.id);
    el.classList.add('activo');
    const marcado = botones.get(s.id);          // las del menú no tienen botón: ninguna se marca
    if (marcado) {
      marcado.classList.add('activo');
      marcado.setAttribute('aria-current', 'page');
    }
    actual = s.id;
    api.alMostrar?.();

    if (historial) history.replaceState(null, '', `#${s.id}`);   // recuerda la sección al recargar
  }

  // Desde código: si ya estás en esa sección, se recarga para que aparezca lo recién guardado
  navegar = (id) => (id === actual ? montadas.get(id).api.alMostrar?.() : ir(id));
  // Qué almacén enseña cada sección (las demás no se repintan solas: tienen formularios o contraseñas abiertas)
  const ALMACEN = { agenda: 'agenda', compras: 'compras', notas: 'notas', claude: 'ia', recordatorios: 'recordatorios', perris: 'perris', pegar: 'bandeja' };
  refrescarActual = (almacenes) => {
    if (actual && (actual === 'inicio' || almacenes.includes(ALMACEN[actual]))) montadas.get(actual).api.alMostrar?.();
  };
  const volverDesdeMenu = () => ir(anterior ?? porDefecto);
  alVolver = () => {
    const esDelMenu = Boolean(secciones.find((x) => x.id === actual)?.padre);
    if (esDelMenu) volverDesdeMenu();
    return esDelMenu;
  };

  window.addEventListener('hashchange', () => ir(location.hash.slice(1), { historial: false }));
  ir(location.hash.slice(1) || porDefecto);
}
