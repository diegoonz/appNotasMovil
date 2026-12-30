// Pantalla ESTILO (dentro de Más): tema, letra y formato de fichas. Se guarda en este móvil (js/tema.js).
import { cabecera } from '../ui.js';
import { umbra } from '../umbra.js';

const GRUPOS = [
  ['tema', 'Tema', [
    ['auto', 'Automático', 'Lila de día y Noche Umbra de noche, como tengas el iPhone'],
    ['lila', 'Lila de tu app', 'Claro'],
    ['noche', 'Noche Umbra', 'Oscuro, texto crema'],
    ['amarillo', 'Blanco y amarillo', 'Claro, alternativo'],
  ]],
  ['letra', 'Letra', [
    ['redonda', 'Redonda', 'Nunito'],
    ['pixel', 'Títulos en píxel', 'Pixelify Sans, como Umbra'],
    ['libro', 'De libro', 'Literata, para leer textos largos'],
  ]],
  ['fichas', 'Fichas de Inicio', [
    ['tarjetas', 'Tarjetas', 'De dos en dos'],
    ['lista', 'Lista', 'Una debajo de otra'],
  ]],
];

export default {
  id: 'estilo',
  titulo: 'Estilo',
  icono: 'estilo',
  padre: 'menu',
  montar(el) {
    const zona = document.createElement('div');
    zona.className = 'scroll estilo';
    el.append(cabecera({ icono: 'estilo', titulo: 'Estilo', sub: 'Se guarda en este dispositivo' }), zona);

    function pintar() {
      const actual = window.estiloApp.leer();
      zona.replaceChildren(...GRUPOS.map(([clave, titulo, opciones]) => {
        const sec = document.createElement('section');
        sec.className = 'inicio-bloque';
        const h = document.createElement('h2');
        h.textContent = titulo;
        sec.append(h, ...opciones.map(([valor, nombre, sub]) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'estilo-opcion';
          b.setAttribute('aria-pressed', String(actual[clave] === valor));
          b.dataset.valor = valor;
          const t = document.createElement('span');
          t.innerHTML = '<strong></strong><small></small>';
          t.querySelector('strong').textContent = nombre;
          t.querySelector('small').textContent = sub;
          if (clave === 'letra') b.dataset.muestra = valor;
          b.append(t);
          if (clave === 'tema') b.append(...(valor === 'auto' ? ['lila', 'noche'] : [valor]).map(muestra));
          b.addEventListener('click', () => { window.estiloApp.guardar({ [clave]: valor }); pintar(); });
          return b;
        }));
        return sec;
      }));
    }
    /** Miniatura con los colores reales de ese tema. */
    function muestra(tema) {
      const m = document.createElement('span');
      m.className = 'estilo-muestra';
      m.dataset.tema = tema;
      m.append(umbra());
      return m;
    }
    return { alMostrar: pintar };
  },
};
