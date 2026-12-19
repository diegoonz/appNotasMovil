// Pantalla de inicio de la Agenda: vista previa de HOY y de MAÑANA + botón "Editar otros días".
// Botones flotantes: «+» (apuntar en hoy) y, debajo, «Sin fecha» (cosas sueltas sin día de realización).
import { iconos } from '../icons.js';
import { cabecera } from '../ui.js';
import { hoy, sumar, relativa, nombreDia, diaMes, lunesDe, numeroDia, deClave } from '../fechas.js';
import * as datos from './datos.js';
import { leerHoja } from './sinfecha.js';

const MAX_PREVIA = 6;

export async function pintarInicio(el, { ir, abrirSinFecha }) {
  const h = hoy();
  el.append(cabecera({ icono: 'agenda', titulo: 'Agenda', sub: `${nombreDia(h)}, ${diaMes(h)}` }));

  // Tira de la semana (L–D): hoy en morado, un punto rosa en los días con cosas apuntadas
  const lunes = lunesDe(h);
  const resumen = await datos.resumen(lunes, sumar(lunes, 6));
  const semana = document.createElement('nav');
  semana.className = 'agenda-semana';
  semana.setAttribute('aria-label', 'Días de esta semana');
  for (let i = 0; i < 7; i++) {
    const f = sumar(lunes, i);
    const b = document.createElement('button');
    b.type = 'button';
    b.classList.toggle('es-hoy', f === h);
    b.classList.toggle('con-cosas', Boolean(resumen[f]?.total));
    b.setAttribute('aria-label', `${nombreDia(f)} ${diaMes(f)}`);
    b.textContent = ['L', 'M', 'X', 'J', 'V', 'S', 'D'][(deClave(f).getDay() + 6) % 7];
    const n = document.createElement('b');
    n.textContent = numeroDia(f);
    b.append(n);
    b.addEventListener('click', () => ir('dia', f));
    semana.append(b);
  }
  el.append(semana);

  const zona = document.createElement('div');
  zona.className = 'scroll agenda-inicio';
  const tarjetas = [h, sumar(h, 1)].map((fecha) => {
    const t = document.createElement('div');
    t.className = 'dia-tarjeta';
    t.setAttribute('role', 'button');
    t.tabIndex = 0;
    t.addEventListener('click', () => ir('dia', fecha));
    t.addEventListener('keydown', (e) => { if (e.key === 'Enter') ir('dia', fecha); });
    return { fecha, el: t };
  });
  zona.append(...tarjetas.map((t) => t.el));
  await Promise.all(tarjetas.map((t) => rellenarTarjeta(t.el, t.fecha)));

  const pie = document.createElement('div');
  pie.className = 'agenda-pie';
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.className = 'boton-otros';
  boton.innerHTML = `${iconos.agenda}<span>Editar otros días</span>${iconos.derecha}`;
  boton.addEventListener('click', () => ir('semana', h));
  pie.append(boton);

  // Botones flotantes. La hoja se lee ya aquí: así se abre dentro del mismo toque (iOS solo saca el teclado así)
  const hoja = await leerHoja();
  const fabs = document.createElement('div');
  fabs.className = 'agenda-fabs';
  const mas = document.createElement('button');
  mas.type = 'button';
  mas.className = 'fab';
  mas.setAttribute('aria-label', 'Apuntar algo para hoy');
  mas.innerHTML = iconos.mas;
  mas.addEventListener('click', () => ir('dia', h));
  const suelta = document.createElement('button');
  suelta.type = 'button';
  suelta.className = 'fab fab-sinfecha';
  suelta.setAttribute('aria-label', 'Sin fecha: cosas sueltas sin día');
  suelta.innerHTML = `${iconos.sinFecha}<span>Sin fecha</span>`;
  suelta.addEventListener('click', () => abrirSinFecha(hoja));
  fabs.append(mas, suelta);

  el.append(zona, pie, fabs);
}

async function rellenarTarjeta(tarjeta, fecha) {
  const todos = await datos.itemsDia(fecha);
  const { horas, sueltas, listas } = datos.agrupar(todos);
  const items = [...horas, ...sueltas, ...listas];      // lo que tiene hora, primero
  const hechas = todos.filter((i) => i.hecho).length;

  const cab = document.createElement('div');
  cab.className = 'tarjeta-cab';
  const tit = document.createElement('div');
  const h2 = document.createElement('h2');
  h2.textContent = relativa(fecha);
  const sub = document.createElement('p');
  sub.textContent = `${nombreDia(fecha)}, ${diaMes(fecha)}`;
  tit.append(h2, sub);
  const cuenta = document.createElement('span');
  cuenta.className = 'cuenta';
  cuenta.textContent = items.length ? `${hechas}/${items.length}` : '';
  cab.append(tit, cuenta);

  const lista = document.createElement('ul');
  lista.className = 'previa';
  if (!items.length) {
    const vacio = document.createElement('li');
    vacio.className = 'previa-vacia';
    vacio.textContent = 'Nada apuntado. Toca para escribir.';
    lista.append(vacio);
  }
  for (const it of items.slice(0, MAX_PREVIA)) lista.append(filaPrevia(it, tarjeta, fecha));
  if (items.length > MAX_PREVIA) {
    const mas = document.createElement('li');
    mas.className = 'previa-mas';
    mas.textContent = `+ ${items.length - MAX_PREVIA} más`;
    lista.append(mas);
  }
  tarjeta.replaceChildren(cab, lista);
}

function filaPrevia(it, tarjeta, fecha) {
  const li = document.createElement('li');
  li.classList.toggle('hecha', it.hecho);
  const texto = document.createElement('span');
  texto.className = 'previa-texto';
  if (datos.tipoDe(it) === 'lista') {
    // Una lista se marca tarea a tarea dentro del día: aquí solo se ve el título y cuántas van hechas
    li.classList.add('previa-lista');
    texto.textContent = it.texto;
    const n = document.createElement('span');
    n.className = 'chip-hora';
    n.textContent = `${it.items.filter((i) => i.hecho).length}/${it.items.length}`;
    li.append(texto, n);
    return li;
  }
  const tick = document.createElement('button');
  tick.type = 'button';
  tick.className = 'tick';
  tick.setAttribute('aria-label', 'Marcar como hecho');
  tick.setAttribute('aria-pressed', String(it.hecho));
  tick.innerHTML = '<i></i>';
  tick.addEventListener('click', async (e) => {
    e.stopPropagation();                       // marcar no abre el día
    it.hecho = !it.hecho;
    await datos.actualizar(it);
    await rellenarTarjeta(tarjeta, fecha);
  });
  texto.textContent = it.texto;
  li.append(tick, texto);
  if (it.hora) {
    const chip = document.createElement('span');
    chip.className = 'chip-hora';
    chip.textContent = it.hora;
    li.append(chip);
  }
  return li;
}
