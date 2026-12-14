// Sección AGENDA: apuntes del día a día. Tres pantallas dentro de la misma sección:
//   inicio -> vista previa de hoy y mañana  |  semana -> otros días  |  dia -> apuntes de un día
import { hoy, lunesDe, sumar } from '../fechas.js';
import { apilar } from '../atras.js';
import { pintarInicio } from '../agenda/inicio.js';
import { pintarSemana } from '../agenda/semana.js';
import { pintarDia } from '../agenda/dia.js';
import { recordar } from '../borradores.js';

const PANTALLAS = { inicio: pintarInicio, semana: pintarSemana, dia: pintarDia };

export default {
  id: 'agenda',
  titulo: 'Agenda',
  icono: 'agenda',
  montar(raiz) {
    // Al reabrir la app vuelves al mismo día que tenías abierto (si era de hoy en adelante o reciente)
    const previo = recordar.leer('agenda');
    const estado = previo?.pantalla === 'dia' && previo.fecha >= sumar(hoy(), -1)     // un día viejo no se reabre
      ? { pantalla: 'dia', fecha: previo.fecha, origen: previo.origen ?? 'inicio' }
      : { pantalla: 'inicio', fecha: hoy(), origen: 'inicio' };
    let ficha = 0;                       // evita que una pantalla lenta pise a otra más nueva

    let pintadoEl;                       // fecha en la que se pintó: «Hoy» y «Mañana» caducan

    async function pintar() {
      const mia = ++ficha;
      pintadoEl = hoy();
      const contenedor = document.createElement('div');
      contenedor.className = 'agenda-pantalla';
      await PANTALLAS[estado.pantalla](contenedor, { fecha: estado.fecha, ir, volver });
      if (mia !== ficha) return;
      raiz.replaceChildren(contenedor);
      // Ya en el DOM: un día con muchos apuntes se abre mostrando el último
      const chat = contenedor.querySelector('.chat-mensajes');
      if (chat) chat.scrollTop = chat.scrollHeight;
    }

    function ir(pantalla, fecha) {
      if (pantalla === 'dia' && estado.pantalla !== 'dia') estado.origen = estado.pantalla;
      estado.pantalla = pantalla;
      if (fecha) estado.fecha = fecha;
      recordar.guardar('agenda', estado);
      return pintar();
    }

    function volver() {
      if (estado.pantalla === 'dia' && estado.origen === 'semana') return ir('semana', lunesDe(estado.fecha));
      return ir('inicio', hoy());
    }

    // Gesto atrás: de un día o de la semana se vuelve un paso; en el inicio no hay a dónde volver
    apilar(() => {
      if (!raiz.classList.contains('activo') || estado.pantalla === 'inicio') return false;
      volver();
      return true;
    });

    // Al volver a la app (por ejemplo al día siguiente) se repinta lo que haya caducado
    const ponerAlDia = () => { if (estado.pantalla === 'inicio' || pintadoEl !== hoy()) pintar(); };
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && raiz.classList.contains('activo')) ponerAlDia();
    });

    pintar();
    return { alMostrar: ponerAlDia };
  },
};
