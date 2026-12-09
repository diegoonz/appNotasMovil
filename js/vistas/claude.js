// Sección CLAUDE: todo lo de tus proyectos de IA (antes el chat "JARVIS-CODE CLAUDE").
import { montarChat } from '../chat.js';

export default {
  id: 'claude',
  titulo: 'Claude',
  icono: 'claude',
  montar(el) {
    return montarChat(el, {
      icono: 'claude',
      titulo: 'Claude',
      sub: 'Tus proyectos de IA',
      placeholder: 'Idea, tarea o enlace de un proyecto…',
      // Burbujas de ejemplo (no son datos reales)
      demo: [
        { de: 'mia', texto: 'Probar un agente nuevo para ordenar la bandeja de entrada', hora: '18:05' },
        { de: 'mia', texto: 'https://claude.ai', hora: '18:06' },
        { de: 'otra', texto: 'Esto será tu cuaderno de proyectos de IA. Más adelante podrás separarlos por proyecto.', hora: '18:06' },
      ],
    });
  },
};
