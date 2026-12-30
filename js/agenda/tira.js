// Tira de la semana (L–D) de la pantalla «Hoy»: el día abierto en morado y un punto rosa en los que tienen cosas.
import { hoy, sumar, lunesDe, nombreDia, diaMes, numeroDia, deClave } from '../fechas.js';
import * as datos from './datos.js';

export async function tiraSemana(fecha, ir) {
  const lunes = lunesDe(fecha);
  const resumen = await datos.resumen(lunes, sumar(lunes, 6));
  const semana = document.createElement('nav');
  semana.className = 'agenda-semana';
  semana.setAttribute('aria-label', 'Días de esta semana');
  for (let i = 0; i < 7; i++) {
    const f = sumar(lunes, i);
    const b = document.createElement('button');
    b.type = 'button';
    b.classList.toggle('es-hoy', f === hoy());
    b.classList.toggle('con-cosas', Boolean(resumen[f]?.total));
    b.setAttribute('aria-label', `${nombreDia(f)} ${diaMes(f)}`);
    b.textContent = ['L', 'M', 'X', 'J', 'V', 'S', 'D'][(deClave(f).getDay() + 6) % 7];
    const n = document.createElement('b');
    n.textContent = numeroDia(f);
    b.append(n);
    b.addEventListener('click', () => ir('dia', f));
    semana.append(b);
  }
  return semana;
}
