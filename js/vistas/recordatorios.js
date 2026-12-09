// Sección RECORDATORIOS: lo importante que te tiene que avisar (se conectará con
// Recordatorios de Apple mediante un Atajo de iOS en el Paso 4; ver js/atajos.js).
import { cabecera, estadoVacio, botonMas } from '../ui.js';

export default {
  id: 'recordatorios',
  titulo: 'Recordatorios',
  icono: 'recordatorios',
  montar(el) {
    el.appendChild(cabecera({ icono: 'recordatorios', titulo: 'Recordatorios', sub: 'Cosas que te tienen que avisar' }));
    const zona = document.createElement('div');
    zona.className = 'scroll';
    zona.appendChild(estadoVacio({
      icono: 'recordatorios',
      titulo: 'Nada pendiente',
      texto: 'Los avisos con fecha y hora aparecerán aquí.',
      pista: 'Avisos en el Paso 4',
    }));
    el.append(zona, botonMas('Nuevo recordatorio'));
  },
};
