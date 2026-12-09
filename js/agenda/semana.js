// Vista semanal: los 7 días de la semana con cuántas cosas hay en cada uno.
import { iconos } from '../icons.js';
import { hoy, sumar, lunesDe, rangoSemana, nombreDia, numeroDia, diaMes, mesAnio } from '../fechas.js';
import * as datos from './datos.js';

export async function pintarSemana(el, { fecha, ir, volver }) {
  const lunes = lunesDe(fecha);
  const h = hoy();

  const cab = document.createElement('header');
  cab.className = 'cabecera';
  cab.innerHTML = `
    <button class="atras" type="button" aria-label="Volver a Agenda">${iconos.izquierda}<span>Agenda</span></button>
    <div class="titulos"><h1>Otros días</h1><p class="sub"></p></div>`;
  cab.querySelector('.sub').textContent = mesAnio(sumar(lunes, 3));   // mitad de semana: así una semana a caballo de dos meses/años muestra el que predomina
  cab.querySelector('.atras').addEventListener('click', volver);

  // Selector de semana
  const sel = document.createElement('div');
  sel.className = 'selector-semana';
  sel.innerHTML = `
    <button type="button" class="icono-btn" data-s="-7" aria-label="Semana anterior">${iconos.izquierda}</button>
    <button type="button" class="rango" data-s="hoy" aria-label="Ir a esta semana"></button>
    <button type="button" class="icono-btn" data-s="7" aria-label="Semana siguiente">${iconos.derecha}</button>`;
  sel.querySelector('.rango').textContent = rangoSemana(lunes);
  sel.addEventListener('click', (e) => {
    const b = e.target.closest('[data-s]');
    if (!b) return;
    ir('semana', b.dataset.s === 'hoy' ? h : sumar(lunes, Number(b.dataset.s)));
  });

  const zona = document.createElement('div');
  zona.className = 'scroll semana-lista';
  const res = await datos.resumen(lunes, sumar(lunes, 6));
  for (let i = 0; i < 7; i++) {
    const dia = sumar(lunes, i);
    const r = res[dia];
    const fila = document.createElement('button');
    fila.type = 'button';
    fila.className = 'semana-fila';
    fila.classList.toggle('es-hoy', dia === h);
    fila.classList.toggle('pasado', dia < h);

    const num = document.createElement('span');
    num.className = 'semana-num';
    num.textContent = numeroDia(dia);
    const nom = document.createElement('span');
    nom.className = 'semana-nom';
    const n = document.createElement('strong');
    n.textContent = nombreDia(dia);
    const d = document.createElement('small');
    d.textContent = diaMes(dia);
    nom.append(n, d);
    const est = document.createElement('span');
    est.className = 'semana-estado';
    if (!r) est.textContent = '—';
    else if (r.hechas === r.total) est.textContent = `${r.total} ✓`;
    else est.textContent = `${r.hechas}/${r.total}`;
    est.classList.toggle('completo', Boolean(r) && r.hechas === r.total);

    fila.append(num, nom, est);
    fila.addEventListener('click', () => ir('dia', dia));
    zona.append(fila);
  }
  el.append(cab, sel, zona);
}
