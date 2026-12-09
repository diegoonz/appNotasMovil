// Sección AGENDA: organizar el día a día e ideas que surgen de repente. Aspecto de chat.
import { montarChat } from '../chat.js';

export default {
  id: 'agenda',
  titulo: 'Agenda',
  icono: 'agenda',
  montar(el) {
    return montarChat(el, {
      icono: 'agenda',
      titulo: 'Agenda',
      sub: 'Tu día a día e ideas sueltas',
      placeholder: 'Apunta algo del día…',
      // Burbujas de ejemplo (no son datos reales)
      demo: [
        { de: 'mia', texto: 'Mañana: dentista a las 10:30', hora: '21:42' },
        { de: 'mia', texto: 'Idea: ordenar la carpeta de proyectos el sábado', hora: '21:43' },
        { de: 'otra', texto: 'Aquí irá todo lo que apuntes. De momento es solo la maqueta 👋', hora: '21:43' },
      ],
    });
  },
};
