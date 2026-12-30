// Sección PERRIS: el dinero que te deben y el que debes (antes el chat de WhatsApp "PERRIS").
// Cada persona tiene un saldo calculado a partir de sus movimientos (deudas y pagos).
import { cabecera, estadoVacio } from '../ui.js';
import { iconos } from '../icons.js';
import * as datos from '../perris/datos.js';
import { abrirFormulario } from '../perris/formulario.js';
import { abrirFicha } from '../perris/ficha.js';

const TEXTOS_VACIOS = {
  'me-deben': { titulo: 'Nadie te debe nada', texto: 'Cuando alguien te deba dinero, lo verás aquí con su nombre y la cantidad.' },
  debo: { titulo: 'No debes nada', texto: 'Lo que tú debas a otras personas aparecerá en esta lista.' },
};

export default {
  id: 'perris',
  titulo: 'Perris',
  icono: 'perris',
  padre: 'menu',
  montar(el) {
    el.classList.add('perris');
    const cab = cabecera({ icono: 'perris', titulo: 'Perris', sub: 'Lo que debes y lo que te deben' });
    const zona = document.createElement('div');
    zona.className = 'scroll';
    const fab = document.createElement('button');
    fab.className = 'fab';
    fab.type = 'button';
    fab.setAttribute('aria-label', 'Apuntar deuda');
    fab.innerHTML = iconos.mas;
    el.append(cab, zona, fab);

    let movs = [];
    let lista = [];                       // personas calculadas
    let modo = 'me-deben';
    let verPaz = false;
    let ficha = null;
    let version = 0;                      // evita que una carga lenta pise a otra más nueva

    async function recargar() {
      const mia = ++version;
      const todos = await datos.listarMovimientos();
      if (mia !== version) return;
      movs = todos;
      lista = datos.personas(movs);
      pintar();
      ficha?.refrescar();
    }

    const ctx = {
      persona: (clave) => lista.find((p) => p.clave === clave),
      nombres: () => lista.map((p) => p.nombre).sort((a, b) => a.localeCompare(b, 'es')),
      recargar,
      formulario: (o) => abrirFormulario(el, { nombres: ctx.nombres(), ...o }),
    };

    function abrir(p) {
      ficha = abrirFicha(el, ctx, p.clave, () => { ficha = null; recargar(); });
    }

    // ---------- Pintar ----------
    function cifra(etiqueta, centimos, clase, firmado = false) {
      const c = document.createElement('div');
      c.className = `perris-cifra ${clase}`;
      const e = document.createElement('span');
      e.textContent = etiqueta;
      const n = document.createElement('strong');
      n.textContent = firmado ? datos.eurFirmado(centimos) : datos.eur(centimos);
      c.append(e, n);
      return c;
    }

    function tarjeta(p) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'perris-tarjeta';
      const av = document.createElement('span');
      av.className = 'perris-avatar';
      av.textContent = [...p.nombre][0].toUpperCase();              // textContent: nunca HTML
      const cuerpo = document.createElement('span');
      cuerpo.className = 'perris-cuerpo';
      const n = document.createElement('strong');
      n.textContent = p.nombre;
      const c = document.createElement('span');
      c.className = 'perris-concepto';
      c.textContent = datos.ultimoConcepto(p);
      cuerpo.append(n, c);
      const s = document.createElement('span');
      s.className = `perris-importe ${p.saldo > 0 ? 'positivo' : p.saldo < 0 ? 'negativo' : 'cero'}`;
      s.textContent = p.saldo === 0 ? datos.eur(0) : datos.eurFirmado(p.saldo);
      b.append(av, cuerpo, s);
      b.addEventListener('click', () => abrir(p));
      return b;
    }

    function pintar() {
      if (!movs.length) {
        zona.replaceChildren(estadoVacio({
          icono: 'perris',
          titulo: 'Sin deudas apuntadas',
          texto: 'Apunta con «+» lo que te deben y lo que debes. Cada persona tendrá su saldo y sus pagos.',
        }));
        return;
      }
      const t = datos.totales(lista);
      const resumen = document.createElement('div');
      resumen.className = 'perris-resumen';
      resumen.append(
        cifra('Te deben', t.teDeben, 'ok'),
        cifra('Debes', t.debes, 'magenta'),
        cifra('Balance', t.balance, t.balance > 0 ? 'ok' : t.balance < 0 ? 'magenta' : 'cero', true),
      );

      const segmentos = document.createElement('div');
      segmentos.className = 'segmentos';
      for (const [id, texto] of [['me-deben', 'Me deben'], ['debo', 'Debo']]) {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = texto;
        b.classList.toggle('activo', modo === id);
        b.classList.toggle(id, modo === id);
        b.addEventListener('click', () => { modo = id; pintar(); });
        segmentos.append(b);
      }

      const visibles = lista
        .filter((p) => (modo === 'me-deben' ? p.saldo > 0 : p.saldo < 0))
        .sort((a, b) => Math.abs(b.saldo) - Math.abs(a.saldo) || a.nombre.localeCompare(b.nombre, 'es'));
      const partes = [resumen, segmentos];
      if (visibles.length) {
        const ul = document.createElement('div');
        ul.className = 'perris-lista';
        ul.append(...visibles.map(tarjeta));
        partes.push(ul);
      } else {
        const p = document.createElement('p');
        p.className = 'perris-vacio';
        p.textContent = TEXTOS_VACIOS[modo].titulo + '. ' + TEXTOS_VACIOS[modo].texto;
        partes.push(p);
      }

      const enPaz = lista.filter((p) => p.saldo === 0).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
      if (enPaz.length) {
        const s = document.createElement('section');
        s.className = 'perris-paz';
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'perris-plegar';
        b.setAttribute('aria-expanded', String(verPaz));
        b.innerHTML = iconos.derecha;
        b.append(`En paz (${enPaz.length})`);
        b.addEventListener('click', () => { verPaz = !verPaz; pintar(); });
        s.append(b);
        if (verPaz) {
          const ul = document.createElement('div');
          ul.className = 'perris-lista';
          ul.append(...enPaz.map(tarjeta));
          s.append(ul);
        }
        partes.push(s);
      }
      zona.replaceChildren(...partes);
    }

    // ---------- Apuntar una deuda nueva ----------
    fab.addEventListener('click', () => ctx.formulario({
      titulo: 'Apuntar deuda', mostrarTipo: true, tipo: modo, boton: 'Guardar',
      alGuardar: async ({ persona, centimos, concepto, tipo, adjunto }) => {
        await datos.crear({ persona, concepto, centimos, tipo, adjunto });
        modo = tipo;                                                // se ve en la lista donde ha quedado
        await recargar();
      },
    }));

    recargar();
    return { alMostrar: recargar };
  },
};
