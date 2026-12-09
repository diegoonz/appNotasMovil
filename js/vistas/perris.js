// Sección PERRIS: dinero que debes y que te deben (antes el chat "PERRIS").
import { cabecera, estadoVacio, botonMas } from '../ui.js';

export default {
  id: 'perris',
  titulo: 'Perris',
  icono: 'perris',
  montar(el) {
    el.appendChild(cabecera({ icono: 'perris', titulo: 'Perris', sub: 'Lo que debes y lo que te deben' }));

    // Selector "Me deben / Debo" (solo maqueta: cambia el texto del estado vacío)
    const seg = document.createElement('div');
    seg.className = 'segmentos';
    seg.innerHTML = `
      <button type="button" class="activo me-deben" data-modo="me-deben">Me deben</button>
      <button type="button" data-modo="debo">Debo</button>`;
    el.appendChild(seg);

    const zona = document.createElement('div');
    zona.className = 'scroll';
    el.append(zona, botonMas('Nueva deuda'));

    const textos = {
      'me-deben': { titulo: 'Nadie te debe nada', texto: 'Cuando alguien te deba dinero, lo verás aquí con su nombre y la cantidad.' },
      debo: { titulo: 'No debes nada', texto: 'Lo que tú debas a otras personas aparecerá en esta lista.' },
    };
    const pintar = (modo) => {
      zona.replaceChildren(estadoVacio({ icono: 'perris', ...textos[modo], pista: 'Llega en el Paso 2' }));
      seg.querySelectorAll('button').forEach((b) => {
        const activo = b.dataset.modo === modo;
        b.classList.toggle('activo', activo);
        b.classList.toggle('me-deben', activo && modo === 'me-deben');
        b.classList.toggle('debo', activo && modo === 'debo');
      });
    };
    seg.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-modo]');
      if (b) pintar(b.dataset.modo);
    });
    pintar('me-deben');
  },
};
