// Sección AGENDA: apuntes del día a día. Tres pantallas dentro de la misma sección:
//   inicio -> «Hoy»: los apuntes de hoy, con la tira de la semana  |  semana -> otros días  |  dia -> otro día
// y, encima de todas, la hoja «Sin fecha» (cosas sueltas sin día), que se abre con el editor de Notas.
import { hoy, lunesDe, sumar } from '../fechas.js';
import { apilar } from '../atras.js';
import { pintarSemana } from '../agenda/semana.js';
import { pintarDia } from '../agenda/dia.js';
import { recordar } from '../borradores.js';
import { irA } from '../router.js';
import { abrirEditor } from '../notas/editor.js';
import * as sinFecha from '../agenda/sinfecha.js';

const pintarHoy = (el, o) => pintarDia(el, { ...o, fecha: hoy(), esHoy: true });
const PANTALLAS = { inicio: pintarHoy, semana: pintarSemana, dia: pintarDia };

let quiereSinFecha = false;
/** Abre la Agenda con la hoja «Sin fecha» encima (desde Inicio). */
export const pedirSinFecha = () => { quiereSinFecha = true; irA('agenda'); };

export default {
  id: 'agenda',
  titulo: 'Agenda',
  icono: 'agenda',
  montar(raiz) {
    // Al reabrir la app vuelves al mismo día que tenías abierto (si era de hoy en adelante o reciente)
    const previo = recordar.leer('agenda');
    const estado = previo?.pantalla === 'dia' && previo.fecha >= sumar(hoy(), -1) && previo.fecha !== hoy()     // un día viejo no se reabre; hoy es «inicio»
      ? { pantalla: 'dia', fecha: previo.fecha, origen: previo.origen ?? 'inicio' }
      : { pantalla: 'inicio', fecha: hoy(), origen: 'inicio' };
    let ficha = 0;                       // evita que una pantalla lenta pise a otra más nueva

    let pintadoEl;                       // fecha en la que se pintó: «Hoy» y «Mañana» caducan
    let abierta = null;                  // lo que devuelve la pantalla del día: { recargar }

    async function pintar() {
      const mia = ++ficha;
      pintadoEl = hoy();
      const contenedor = document.createElement('div');
      contenedor.className = 'agenda-pantalla';
      const api = await PANTALLAS[estado.pantalla](contenedor, { fecha: estado.fecha, ir, volver, abrirSinFecha });
      if (mia !== ficha) return;
      abierta = api ?? null;
      // Solo se cambia la pantalla: si la hoja «Sin fecha» está abierta encima, se queda donde está
      const vieja = raiz.querySelector(':scope > .agenda-pantalla');
      if (vieja) vieja.replaceWith(contenedor); else raiz.prepend(contenedor);
    }

    function ir(pantalla, fecha) {
      if (pantalla === 'dia' && fecha === hoy()) pantalla = 'inicio';
      if (pantalla === 'dia' && estado.pantalla !== 'dia') estado.origen = estado.pantalla;
      estado.pantalla = pantalla;
      if (fecha) estado.fecha = fecha;
      recordar.guardar('agenda', estado);
      return pintar();
    }

    /** Abre la hoja «Sin fecha» (`hoja` = la ya leída, para abrirla dentro del mismo toque y que salga el teclado). */
    function abrirSinFecha(hoja) {
      if (raiz.querySelector(':scope > .nota-editor')) return;
      abrirEditor(raiz, {
        nota: hoja,
        fuente: sinFecha,
        textos: { nueva: 'Sin fecha', marcador: 'Cosas sin fecha…', borrar: 'Borrar la hoja', borrada: 'Hoja borrada' },
        alCerrar: pintar,
        alCambiar: pintar,
      });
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
    // (el mismo día solo se vuelve a leer la lista: lo escrito o adjuntado a medias en la caja se queda)
    const ponerAlDia = () => {
      if (!pintadoEl) return;                                          // aún se está abriendo por primera vez
      if (pintadoEl === hoy() && abierta?.recargar) abierta.recargar();
      else pintar();
    };
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && raiz.classList.contains('activo')) ponerAlDia();
    });

    sinFecha.rescatar().catch((e) => console.error('No se pudo recuperar la hoja Sin fecha', e)).finally(pintar);
    return {
      alMostrar: () => {
        ponerAlDia();
        if (!quiereSinFecha) return;
        quiereSinFecha = false;
        sinFecha.leerHoja().then(abrirSinFecha).catch((e) => console.error('No se pudo abrir Sin fecha', e));
      },
    };
  },
};
