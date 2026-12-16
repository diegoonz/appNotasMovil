// Sección RECORDATORIOS: lo importante que no puedes olvidar (sobre todo lo de mañana).
// La app guarda el recordatorio aquí y abre un Atajo de iOS que lo crea en Recordatorios de
// Apple, que es quien avisa (una PWA no puede programar notificaciones). Ver README.
import { cabecera, estadoVacio, toast, hoja } from '../ui.js';
import { iconos } from '../icons.js';
import { pulsacionLarga } from '../pulsacion.js';
import { copiar } from '../notas/editor.js';
import { lanzarAtajo } from '../atajos.js';
import { apilar } from '../atras.js';
import { tarjetaAvisos } from '../recordatorios/tarjeta-avisos.js';
import { sincronizar } from '../avisos.js';
import { filaAdjunto, aplicar, botonAdjunto } from '../adjuntos.js';
import * as datos from '../recordatorios/datos.js';

const GRUPOS = [
  ['vencidos', 'Vencidos'],
  ['hoy', 'Hoy'],
  ['manana', 'Mañana'],
  ['despues', 'Más adelante'],
];

export default {
  id: 'recordatorios',
  titulo: 'Recordatorios',
  icono: 'recordatorios',
  padre: 'mas',
  montar(el) {
    const cab = cabecera({ icono: 'recordatorios', titulo: 'Recordatorios', sub: 'Cosas que te tienen que avisar' });
    const sub = cab.querySelector('.sub');
    const zona = document.createElement('div');
    zona.className = 'scroll';
    const fab = document.createElement('button');
    fab.className = 'fab';
    fab.type = 'button';
    fab.setAttribute('aria-label', 'Nuevo recordatorio');
    fab.innerHTML = iconos.mas;
    const avisos = tarjetaAvisos();
    el.append(cab, avisos.caja, zona, fab);

    let lista = [];
    let verHechos = false;
    let ficha = 0;                       // evita que una carga lenta pise a otra más nueva

    async function recargar() {
      const mia = ++ficha;
      const todos = await datos.listarTodos();
      if (mia !== ficha) return;
      lista = todos;
      pintar();
    }

    // ---------- Envío a Recordatorios de Apple (vía Atajo) ----------
    async function enviarAApple(r) {
      if (!datos.esIOS()) {
        toast('Guardado aquí. Solo desde el iPhone se envía a Recordatorios de Apple');
        return;
      }
      r.enviado = true;
      await datos.actualizar(r);
      await recargar();
      // iOS bloquea abrir otra app (shortcuts://) si no sale de un toque directo del usuario;
      // tras guardar ya se perdió ese toque, así que se pide uno nuevo.
      toast('Guardado. Toca para crearlo en Recordatorios', {
        texto: 'Abrir Atajos',
        fn: () => lanzarAtajo(datos.cargaAtajo(r)),
      });
    }

    // ---------- Lista ----------
    function fila(r, ahora) {
      const li = document.createElement('li');
      li.className = 'rec-fila';
      const vencido = datos.grupoDe(r, ahora) === 'vencidos';
      li.classList.toggle('hecha', r.hecho);

      const tick = document.createElement('button');
      tick.type = 'button';
      tick.className = 'tick';
      tick.setAttribute('aria-label', 'Marcar como hecho');
      tick.setAttribute('aria-pressed', String(r.hecho));
      tick.innerHTML = `<i>${iconos.check}</i>`;
      tick.addEventListener('click', async () => { r.hecho = !r.hecho; await datos.actualizar(r); recargar(); });

      const cuerpo = document.createElement('button');
      cuerpo.type = 'button';
      cuerpo.className = 'rec-cuerpo';
      const t = document.createElement('span');
      t.className = 'rec-texto';
      t.textContent = r.texto;                                      // textContent: nunca HTML
      const c = document.createElement('span');
      c.className = 'rec-cuando';
      c.classList.toggle('vencido', vencido);
      c.textContent = datos.cuandoAmigable(r.cuando, ahora);
      if (r.enviado) {
        const ic = document.createElement('span');
        ic.className = 'rec-enviado';
        ic.title = 'Enviado a Recordatorios de Apple';
        ic.setAttribute('aria-label', 'Enviado a Recordatorios de Apple');
        ic.innerHTML = iconos.recordatorios;
        c.append(ic);
      }
      cuerpo.append(t, c);
      cuerpo.addEventListener('click', () => formulario(r));
      const adj = botonAdjunto(r, 'compra-mini');
      pulsacionLarga(cuerpo, () => opciones(r));
      li.append(tick, cuerpo);
      if (adj) li.append(adj);
      return li;
    }

    function seccion(titulo, items, { clase = '', ahora }) {
      const s = document.createElement('section');
      s.className = `rec-grupo ${clase}`;
      const h = document.createElement('h2');
      h.textContent = titulo;
      const ul = document.createElement('ul');
      ul.className = 'rec-lista';
      ul.append(...items.map((r) => fila(r, ahora)));
      s.append(h, ul);
      return s;
    }

    function pintar() {
      const ahora = new Date();
      const g = datos.agrupar(lista, ahora);
      const pendientes = lista.length - g.hechos.length;
      sub.textContent = pendientes ? `${pendientes} ${pendientes === 1 ? 'pendiente' : 'pendientes'}` : 'Cosas que te tienen que avisar';
      if (!lista.length) {
        zona.replaceChildren(estadoVacio({
          icono: 'recordatorios',
          titulo: 'Nada pendiente',
          texto: 'Apunta lo que no puedes olvidar, sobre todo lo de mañana. Te avisa Recordatorios de Apple.',
        }));
        return;
      }
      const partes = GRUPOS.filter(([k]) => g[k].length)
        .map(([k, nombre]) => seccion(nombre, g[k], { clase: k === 'vencidos' ? 'vencidos' : '', ahora }));
      if (g.hechos.length) {
        const s = document.createElement('section');
        s.className = 'rec-grupo';
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'rec-plegar';
        b.setAttribute('aria-expanded', String(verHechos));
        b.innerHTML = iconos.derecha;
        b.append(`Hechos (${g.hechos.length})`);
        b.addEventListener('click', () => { verHechos = !verHechos; pintar(); });
        s.append(b);
        if (verHechos) {
          const ul = document.createElement('ul');
          ul.className = 'rec-lista';
          ul.append(...g.hechos.map((r) => fila(r, ahora)));
          s.append(ul);
        }
        partes.push(s);
      }
      const nota = document.createElement('p');
      nota.className = 'rec-nota';
      nota.textContent = 'Marcar o borrar aquí no lo toca en Recordatorios de Apple: ahí se hace aparte.';
      zona.replaceChildren(...partes, nota);
    }

    // ---------- Opciones (pulsación larga) ----------
    function opciones(r) {
      hoja(r.texto, [
        { texto: 'Reenviar a Recordatorios', fn: () => enviarAApple(r) },
        { texto: 'Editar', fn: () => formulario(r) },
        { texto: 'Copiar', fn: () => copiar(r.texto) },
        { texto: 'Borrar', peligro: true, fn: () => borrar(r) },
      ]);
    }

    async function borrar(r) {
      const copia = { ...r };
      await datos.quitar(r.id);
      recargar();
      toast(r.enviado ? 'Borrado aquí. En Recordatorios de Apple sigue' : 'Recordatorio borrado', {
        texto: 'Deshacer',
        fn: async () => { await datos.restaurar(copia); recargar(); },
      });
    }

    // ---------- Formulario (crear y editar) ----------
    function formulario(r = null) {
      const ahora = new Date();
      const rapidas = datos.opcionesRapidas(ahora);
      let sel = r ? 'elegir' : 'manana';

      const fondo = document.createElement('div');
      fondo.className = 'rec-fondo';
      const panel = document.createElement('form');
      panel.className = 'rec-panel';
      panel.noValidate = true;   // la hora pasada se comprueba al guardar; el min del campo oculto bloqueaba el envío

      const titulo = document.createElement('p');
      titulo.className = 'hoja-titulo';
      titulo.textContent = r ? 'Editar recordatorio' : 'Nuevo recordatorio';

      const campo = document.createElement('input');
      campo.type = 'text';
      campo.className = 'rec-campo';
      campo.placeholder = '¿Qué no puedes olvidar?';
      campo.maxLength = 200;
      campo.setAttribute('autocapitalize', 'sentences');
      campo.setAttribute('enterkeyhint', 'done');
      campo.setAttribute('aria-label', 'Texto del recordatorio');
      campo.value = r?.texto ?? '';

      const opciones = document.createElement('div');
      opciones.className = 'rec-opciones';
      const dt = document.createElement('input');
      dt.type = 'datetime-local';
      dt.className = 'rec-campo';
      dt.setAttribute('aria-label', 'Fecha y hora');
      dt.min = datos.cuandoDe(ahora);
      dt.value = r?.cuando ?? rapidas[0].cuando;

      const botones = [...rapidas.map((o) => [o.id, o.etiqueta]), ['elegir', 'Elegir…']].map(([id, etiqueta]) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.dataset.id = id;
        b.textContent = etiqueta;
        b.addEventListener('click', () => { sel = id; actualizar(); if (id === 'elegir') dt.focus(); });
        return b;
      });
      opciones.append(...botones);

      const acciones = document.createElement('div');
      acciones.className = 'rec-acciones';
      const cancelar = document.createElement('button');
      cancelar.type = 'button';
      cancelar.className = 'cancelar';
      cancelar.textContent = 'Cancelar';
      const guardar = document.createElement('button');
      guardar.type = 'submit';
      guardar.className = 'guardar';
      guardar.textContent = 'Guardar';
      acciones.append(cancelar, guardar);

      const adjunto = filaAdjunto({ inicial: r, area: campo });
      panel.append(titulo, campo, adjunto.el, opciones, dt, acciones);
      fondo.append(panel);
      el.append(fondo);

      function actualizar() {
        for (const b of botones) b.setAttribute('aria-pressed', String(b.dataset.id === sel));
        dt.hidden = sel !== 'elegir';
        guardar.disabled = !campo.value.trim();
      }
      const quitarAtras = apilar(() => { cerrar(); return true; }, fondo);
      const cerrar = () => { quitarAtras(); fondo.remove(); };
      campo.addEventListener('input', actualizar);
      cancelar.addEventListener('click', cerrar);
      fondo.addEventListener('click', (e) => { if (e.target === fondo) cerrar(); });

      panel.addEventListener('submit', async (e) => {
        e.preventDefault();
        const texto = campo.value.trim();
        if (!texto) return;
        const cuando = sel === 'elegir' ? dt.value : rapidas.find((o) => o.id === sel).cuando;
        if (!cuando) { toast('Elige fecha y hora'); return; }
        if ((!r || cuando !== r.cuando) && datos.dateDe(cuando) < new Date(Date.now() - 60000)) {
          toast('Esa hora ya ha pasado'); return;
        }
        cerrar();
        if (r) {
          const cambiado = texto !== r.texto || cuando !== r.cuando;
          const estabaEnviado = r.enviado;
          r.texto = texto; r.cuando = cuando;
          if (adjunto.valor() !== undefined) aplicar(r, adjunto.valor());   // el adjunto no cuenta como cambio para Apple
          if (cambiado) r.enviado = false;                          // el de Apple ya no coincide
          await datos.actualizar(r);
          await recargar();
          if (cambiado && estabaEnviado) toast('Cambiado aquí. Usa «Reenviar» para crearlo otra vez en Recordatorios de Apple');
        } else {
          const nuevo = await datos.crear({ texto, cuando, adjunto: adjunto.valor() });
          await recargar();
          await enviarAApple(nuevo);
        }
      });

      actualizar();
      if (!r) campo.focus();                                         // síncrono: iOS abre el teclado
    }

    fab.addEventListener('click', () => formulario());
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && el.classList.contains('activo')) recargar();   // al volver de Atajos o al día siguiente
    });

    recargar();
    // Al entrar: por si algo llegó importado o de una copia, o cambió el permiso
    return { alMostrar: () => { avisos.pintar(); sincronizar(); return recargar(); } };
  },
};
