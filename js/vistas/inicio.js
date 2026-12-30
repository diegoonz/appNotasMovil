// Sección INICIO: portada con Umbra, atajos, lo que falta de hoy, apuntar algo sin fecha y las últimas notas.
import { iconos } from '../icons.js';
import { toast } from '../ui.js';
import { irA } from '../router.js';
import { umbra } from '../umbra.js';
import { hoy, nombreDia, diaMes } from '../fechas.js';
import * as agenda from '../agenda/datos.js';
import * as sinFecha from '../agenda/sinfecha.js';
import * as notas from '../notas/datos.js';
import * as compras from '../compras/datos.js';
import * as perris from '../perris/datos.js';
import { pedirSinFecha } from './agenda.js';
import { pedirNota } from './notas.js';

const MAX_TAREAS = 5;
const MAX_NOTAS = 4;
const nuevo = (tag, clase, texto) => {
  const e = document.createElement(tag);
  if (clase) e.className = clase;
  if (texto !== undefined) e.textContent = texto;          // textContent: nunca se interpreta como HTML
  return e;
};
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

export default {
  id: 'inicio',
  titulo: 'Inicio',
  icono: 'inicio',
  montar(el) {
    const zona = nuevo('div', 'scroll inicio');
    const portada = nuevo('header', 'portada');
    const textos = nuevo('div', 'portada-textos');
    const fecha = nuevo('p', 'portada-fecha');
    textos.append(nuevo('h1', '', 'Hola, Diego'), fecha);
    portada.append(textos, umbra());

    const atajos = nuevo('div', 'atajos');
    const tareas = nuevo('section', 'inicio-bloque');
    const suelta = nuevo('section', 'inicio-bloque');
    const ultimas = nuevo('section', 'inicio-bloque');
    zona.append(portada, atajos, tareas, suelta, ultimas);
    el.append(zona);

    // Apuntar sin fecha: va arriba del todo de la hoja «Sin fecha»
    const form = nuevo('form', 'inicio-apuntar');
    form.innerHTML = `<input type="text" autocomplete="off" enterkeyhint="done" placeholder="Apunta algo sin fecha…" aria-label="Apuntar algo sin fecha">
      <button type="submit" aria-label="Guardar en Sin fecha">${iconos.mas}</button>`;
    const campo = form.querySelector('input');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const t = campo.value.trim();
      if (!t) return;
      campo.value = '';
      try { await sinFecha.anadirArriba(t); toast('Guardado en Sin fecha'); } catch (err) { console.error(err); campo.value = t; toast('No se pudo guardar'); }
      pintar();
    });
    suelta.append(nuevo('h2', '', 'Sin fecha'), form);

    function atajo(icono, titulo, sub, fn, principal) {
      const b = nuevo('button', principal ? 'atajo principal' : 'atajo');
      b.type = 'button';
      b.innerHTML = iconos[icono];
      const t = nuevo('span');
      t.append(nuevo('strong', '', titulo), nuevo('small', '', sub));
      b.append(t);
      b.addEventListener('click', fn);
      return b;
    }

    function filaTarea(it) {
      const fila = nuevo('div', 'inicio-tarea');
      const tick = nuevo('button', 'tick');
      tick.type = 'button';
      tick.innerHTML = `<i>${iconos.check}</i>`;
      const texto = nuevo('button', 'inicio-tarea-texto', it.paso ? `${it.paso} ${it.texto}` : it.texto);
      texto.type = 'button';
      texto.addEventListener('click', () => irA('agenda'));
      const poner = () => {
        fila.classList.toggle('hecha', it.hecho);
        tick.setAttribute('aria-pressed', String(it.hecho));
        tick.setAttribute('aria-label', it.hecho ? `Desmarcar: ${it.texto}` : `Marcar como hecho: ${it.texto}`);
      };
      tick.addEventListener('click', async () => { it.hecho = !it.hecho; poner(); await agenda.actualizar(it); });
      poner();
      fila.append(tick, texto);
      if (it.hora && !it.paso) fila.append(nuevo('span', 'chip-hora', it.hora));
      return fila;
    }

    let ficha = 0;                                          // una carga lenta no pisa a otra más nueva
    async function pintar() {
      const mia = ++ficha;
      const h = hoy();
      const [dia, hoja, lista, compra, movs] = await Promise.all([
        agenda.itemsDia(h), sinFecha.leerHoja(), notas.listarNotas(), compras.listarTodo(), perris.listarMovimientos(),
      ]);
      if (mia !== ficha) return;
      fecha.textContent = `${nombreDia(h)}, ${diaMes(h)}`;

      const { horas, sueltas, listas } = agenda.agrupar(dia);
      const faltan = [...horas, ...sueltas, ...listas].filter((i) => !i.hecho);
      const cosas = (hoja?.texto ?? '').split(/\r?\n/).filter((l) => l.trim()).length;
      const saldo = movs.reduce((s, m) => s + perris.delta(m), 0);
      atajos.replaceChildren(
        atajo('agenda', 'Hoy', !dia.length ? 'Nada apuntado' : faltan.length ? `${plural(faltan.length, 'cosa', 'cosas')} por hacer` : 'Todo hecho', () => irA('agenda'), true),
        atajo('sinFecha', 'Sin fecha', cosas ? plural(cosas, 'cosa', 'cosas') : 'Vacía', () => pedirSinFecha()),
        atajo('compras', 'Compras', compra.pendientes.length ? `${compra.pendientes.length} por comprar` : 'Nada pendiente', () => irA('compras')),
        atajo('notas', 'Notas', plural(lista.length, 'nota', 'notas'), () => irA('notas')),
        atajo('perris', 'Perris', saldo ? perris.eurFirmado(saldo) : 'En paz', () => irA('perris')),
      );

      tareas.hidden = !faltan.length;
      const sinListas = faltan.filter((i) => agenda.tipoDe(i) !== 'lista');
      const caja = nuevo('div', 'inicio-caja');
      caja.append(...sinListas.slice(0, MAX_TAREAS).map(filaTarea));
      const resto = faltan.length - Math.min(sinListas.length, MAX_TAREAS);
      if (resto > 0) {
        const mas = nuevo('button', 'inicio-mas', `Ver ${resto} más en Hoy`);
        mas.type = 'button';
        mas.addEventListener('click', () => irA('agenda'));
        caja.append(mas);
      }
      tareas.replaceChildren(nuevo('h2', '', 'Te falta hoy'), caja);

      ultimas.hidden = !lista.length;
      const fichas = nuevo('div', 'fichas');
      fichas.append(...lista.slice(0, MAX_NOTAS).map((n) => {
        const b = nuevo('button', 'ficha');
        b.type = 'button';
        b.append(nuevo('strong', '', notas.titulo(n.texto) || 'Nota vacía'), nuevo('small', '', `${n.fijada ? 'Fijada · ' : ''}${notas.fechaCorta(n.editada)}`));
        b.addEventListener('click', () => pedirNota(n.id));
        return b;
      }));
      ultimas.replaceChildren(nuevo('h2', '', 'Últimas notas'), fichas);
    }

    const pintarSeguro = () => pintar().catch((e) => console.error('No se pudo pintar Inicio', e));
    document.addEventListener('visibilitychange', () => { if (!document.hidden && el.classList.contains('activo')) pintarSeguro(); });
    return { alMostrar: pintarSeguro };
  },
};
