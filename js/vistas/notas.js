// Sección NOTAS: cosas que apuntas sin fecha (antes el Bloc de notas).
import { cabecera, estadoVacio, botonMas } from '../ui.js';

export default {
  id: 'notas',
  titulo: 'Notas',
  icono: 'notas',
  montar(el) {
    el.appendChild(cabecera({ icono: 'notas', titulo: 'Notas', sub: 'Apuntes sin fecha' }));
    const zona = document.createElement('div');
    zona.className = 'scroll';
    zona.appendChild(estadoVacio({
      icono: 'notas',
      titulo: 'Aún no hay notas',
      texto: 'Aquí irán las cosas que quieres apuntar sin prisa y sin fecha.',
      pista: 'Llega en el Paso 2',
    }));
    el.append(zona, botonMas('Nueva nota'));
  },
};
