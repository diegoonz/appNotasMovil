// Ficha de una persona: saldo grande, acciones y lista de movimientos. Se abre encima de la
// lista de Perris y se cierra con el botón atrás o con el gesto atrás del sistema.
import { iconos } from '../icons.js';
import { toast, hoja } from '../ui.js';
import { pulsacionLarga } from '../pulsacion.js';
import { copiar } from '../notas/editor.js';
import { fechaCorta } from '../notas/datos.js';
import { apilar } from '../atras.js';
import { aplicar, botonesAdjuntos } from '../adjuntos.js';
import * as datos from './datos.js';

/**
 * @param ctx  { persona(clave), nombres(), recargar(), formulario(opciones) } de la pantalla principal
 * @returns { refrescar() }
 */
export function abrirFicha(raiz, ctx, clave, alCerrar) {
  let cerrado = false;

  const ficha = document.createElement('div');
  ficha.className = 'perris-ficha';
  const cab = document.createElement('header');
  cab.className = 'cabecera';
  cab.innerHTML = `
    <button class="atras" type="button" aria-label="Atrás">${iconos.izquierda}<span>Atrás</span></button>
    <div class="titulos"><h1></h1><p class="sub"></p></div>`;
  const h1 = cab.querySelector('h1');
  const sub = cab.querySelector('.sub');
  const cuerpo = document.createElement('div');
  cuerpo.className = 'scroll';
  ficha.append(cab, cuerpo);
  raiz.append(ficha);

  // Botón atrás del sistema: una entrada en el historial, como en el editor de Notas
  history.pushState({ perrisFicha: true }, '', location.href);
  function cerrar() {
    if (cerrado) return;
    cerrado = true;
    quitarAtras();
    window.removeEventListener('popstate', cerrar);
    ficha.remove();
    alCerrar?.();
  }
  window.addEventListener('popstate', cerrar);
  const quitarAtras = apilar(() => { history.back(); return true; }, ficha);
  cab.querySelector('.atras').addEventListener('click', () => history.back());

  // ---------- Acciones ----------
  const persona = () => ctx.persona(clave);

  function anadirDeuda() {
    const p = persona();
    ctx.formulario({
      titulo: `Añadir deuda · ${p.nombre}`, nombre: p.nombre, personaFija: true,
      mostrarTipo: true, tipo: p.saldo < 0 ? 'debo' : 'me-deben', boton: 'Añadir',
      alGuardar: async ({ centimos, concepto, tipo, adjunto }) => {
        await datos.crear({ persona: p.nombre, concepto, centimos, tipo, adjunto });
        await ctx.recargar();
      },
    });
  }

  function registrarPago() {
    const p = persona();
    const pendiente = Math.abs(p.saldo);
    const sentido = datos.sentidoPago(p.saldo);
    if (!sentido) { toast('Está en paz: no queda nada por pagar'); return; }
    ctx.formulario({
      titulo: sentido === 'me-pagan' ? `${p.nombre} te paga` : `Pagas a ${p.nombre}`,
      nombre: p.nombre, personaFija: true, cantidad: datos.aTexto(pendiente), boton: 'Registrar pago',
      validar: (c) => (c > pendiente ? `Solo quedan ${datos.eur(pendiente)} pendientes` : null),
      alGuardar: async ({ centimos, concepto, adjunto }) => {
        const m = await datos.crear({ persona: p.nombre, concepto, centimos, tipo: 'pago', sentido, adjunto });
        await ctx.recargar();
        toast('Pago registrado', { texto: 'Deshacer', fn: async () => { await datos.quitar(m.id); await ctx.recargar(); } });
      },
    });
  }

  let saldando = false;
  async function saldarTodo() {
    if (saldando) return;                                          // un segundo toque no crea un segundo pago (dejaría la deuda al revés)
    saldando = true;
    try {
      const p = persona();
      const sentido = datos.sentidoPago(p.saldo);
      if (!sentido) { toast('Está en paz: no queda nada por saldar'); return; }
      const m = await datos.crear({ persona: p.nombre, concepto: 'Saldado', centimos: Math.abs(p.saldo), tipo: 'pago', sentido });
      await ctx.recargar();
      avisoSaldado(p, m);
    } finally {
      saldando = false;
    }
  }

  function avisoSaldado(p, m) {
    toast(`Saldado con ${p.nombre}`, { texto: 'Deshacer', fn: async () => { await datos.quitar(m.id); await ctx.recargar(); } });
  }

  function opciones(m) {
    hoja(m.concepto || (m.tipo === 'pago' ? 'Pago' : 'Movimiento'), [
      { texto: 'Editar', fn: () => editar(m) },
      { texto: 'Borrar', peligro: true, fn: () => borrar(m) },
    ]);
  }

  function editar(m) {
    // Un pago no puede superar lo que quedaba pendiente sin contarlo, ni cambiar de persona: invertiría la deuda
    let validar = null;
    if (m.tipo === 'pago') {
      const sinEl = persona().saldo - datos.delta(m);
      const tope = Math.max(m.sentido === 'me-pagan' ? sinEl : -sinEl, m.centimos);
      validar = (c) => (c > tope ? `Como mucho ${datos.eur(tope)}` : null);
    }
    ctx.formulario({
      validar, personaFija: m.tipo === 'pago',
      titulo: m.tipo === 'pago' ? 'Editar pago' : 'Editar movimiento', nombre: m.persona, nombres: ctx.nombres(),
      mostrarTipo: m.tipo !== 'pago', tipo: m.tipo, cantidad: datos.aTexto(m.centimos), concepto: m.concepto, adjunto: m, boton: 'Listo',
      autoguardar: true,
      alGuardar: async ({ persona: nombre, centimos, concepto, tipo, adjunto }) => {
        m.persona = nombre; m.centimos = centimos; m.concepto = concepto;
        if (adjunto !== undefined) aplicar(m, adjunto);
        if (m.tipo !== 'pago') m.tipo = tipo;
        await datos.actualizar(m);
        await ctx.recargar();
      },
    });
  }

  async function borrar(m) {
    const copia = { ...m };
    await datos.quitar(m.id);
    await ctx.recargar();
    toast('Movimiento borrado', { texto: 'Deshacer', fn: async () => { await datos.restaurar(copia); await ctx.recargar(); } });
  }

  // ---------- Pintar ----------
  function boton(texto, clase, fn) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = clase;
    b.textContent = texto;
    b.addEventListener('click', fn);
    return b;
  }

  function fila(m) {
    const li = document.createElement('li');
    li.className = `perris-mov ${m.tipo}`;
    const izq = document.createElement('div');
    izq.className = 'perris-mov-texto';
    const c = document.createElement('span');
    c.className = 'perris-mov-concepto';
    c.textContent = m.concepto || (m.tipo === 'pago' ? 'Pago' : 'Sin concepto');   // textContent: nunca HTML
    const f = document.createElement('span');
    f.className = 'perris-mov-fecha';
    f.textContent = fechaCorta(m.fecha);
    izq.append(c, f);
    if (m.tipo === 'pago') {
      const e = document.createElement('span');
      e.className = 'perris-etiqueta';
      e.textContent = m.sentido === 'me-pagan' ? 'Pago recibido' : 'Pago hecho';
      izq.append(e);
    }
    const cant = document.createElement('span');
    cant.className = 'perris-mov-cantidad';
    cant.textContent = datos.eur(m.centimos);
    const adj = botonesAdjuntos(m, 'compra-mini');
    if (adj.length > 1) {                        // varias: en fila, debajo del concepto
      const fila = document.createElement('div');
      fila.className = 'compra-fotos';
      fila.append(...adj);
      izq.append(fila);
    }
    li.append(izq, ...(adj.length === 1 ? adj : []), cant);
    pulsacionLarga(li, () => opciones(m));
    return li;
  }

  function refrescar() {
    const p = persona();
    if (!p) { if (!cerrado) history.back(); return; }              // se borró su último movimiento
    h1.textContent = p.nombre;
    sub.textContent = `${p.movs.length} ${p.movs.length === 1 ? 'movimiento' : 'movimientos'}`;

    const saldo = document.createElement('div');
    saldo.className = `perris-saldo ${p.saldo > 0 ? 'positivo' : p.saldo < 0 ? 'negativo' : 'cero'}`;
    const et = document.createElement('span');
    et.textContent = p.saldo > 0 ? 'Te debe' : p.saldo < 0 ? 'Le debes' : 'En paz';
    const cifra = document.createElement('strong');
    cifra.textContent = datos.eur(Math.abs(p.saldo));
    saldo.append(et, cifra);

    const acciones = document.createElement('div');
    acciones.className = 'perris-botones';
    acciones.append(boton('Añadir deuda', 'perris-btn', anadirDeuda));
    if (p.saldo !== 0) {
      acciones.append(boton('Registrar pago', 'perris-btn', registrarPago), boton('Saldar todo', 'perris-btn principal', saldarTodo));
    }
    const copiarResumen = boton('Copiar resumen', 'perris-btn suave', () => copiar(datos.textoResumen(p)));

    const lista = document.createElement('ul');
    lista.className = 'perris-movs';
    lista.append(...p.movs.map(fila));
    const nota = document.createElement('p');
    nota.className = 'perris-nota';
    nota.textContent = 'Mantén pulsado un movimiento para editarlo o borrarlo.';

    cuerpo.replaceChildren(saldo, acciones, copiarResumen, lista, nota);
  }

  refrescar();
  return { refrescar };
}
