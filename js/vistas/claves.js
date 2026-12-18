// Pantalla CONTRASEÑAS (dentro de Más). Se bloquea sola al salir de la app o de la sección, y tras
// 2 minutos sin tocar nada. Al bloquearse se quita de la pantalla todo lo descifrado.
// Aquí NO se usan borradores: nada de esto puede acabar en localStorage.
import { cabecera, toast, hoja } from '../ui.js';
import { apilar } from '../atras.js';
import { normalizar } from '../notas/datos.js';
import * as datos from '../claves/datos.js';

const ESPERA = 2 * 60 * 1000;
const MINIMO = 8;

const el_ = (tag, clase, texto) => {
  const e = document.createElement(tag);
  if (clase) e.className = clase;
  if (texto !== undefined) e.textContent = texto;
  return e;
};
const boton = (clase, texto, fn) => {
  const b = el_('button', clase, texto);
  b.type = 'button';
  if (fn) b.addEventListener('click', fn);
  return b;
};
function campo(tipo, etiqueta, { valor = '', autocompletar = 'off' } = {}) {
  const i = el_('input', 'campo');
  i.type = tipo;
  i.value = valor;
  i.placeholder = etiqueta;
  i.setAttribute('aria-label', etiqueta);
  i.autocomplete = autocompletar;
  i.autocapitalize = 'none';
  i.spellcheck = false;
  return i;
}

export default {
  id: 'claves',
  titulo: 'Contraseñas',
  icono: 'claves',
  padre: 'menu',
  montar(el) {
    let clave = null;                       // CryptoKey mientras está abierto
    let ultimoToque = 0;
    let temporizador;
    let sesion = 0;                         // cambia al bloquear: lo que estuviera a medias se descarta
    let quitarAtrasPantalla = null;

    const zona = el_('div', 'scroll claves');
    el.append(cabecera({ icono: 'claves', titulo: 'Contraseñas', sub: 'Cifradas en este iPhone' }), zona);

    const abierta = () => clave !== null;

    function cerrarSubpantalla() {
      quitarAtrasPantalla?.();
      quitarAtrasPantalla = null;
    }

    function bloquear() {
      sesion++;
      clave = null;
      clearTimeout(temporizador);
      cerrarSubpantalla();
      zona.replaceChildren();
      document.querySelectorAll('.hoja-fondo').forEach((h) => h.querySelector('.cancelar')?.click());
    }

    function vigilar() {
      clearTimeout(temporizador);
      if (!abierta()) return;
      // iOS frena los temporizadores en segundo plano: además se comprueba la hora
      if (Date.now() - ultimoToque >= ESPERA) { bloquear(); pintarPuerta(); return; }
      temporizador = setTimeout(vigilar, ESPERA - (Date.now() - ultimoToque));
    }
    const tocar = () => { if (abierta()) { if (Date.now() - ultimoToque >= ESPERA) return vigilar(); ultimoToque = Date.now(); } };
    for (const ev of ['pointerdown', 'keydown', 'input']) el.addEventListener(ev, tocar, true);

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) bloquear();
      else if (el.classList.contains('activo') && !abierta()) pintarPuerta();
    });
    window.addEventListener('pagehide', bloquear);

    // ---------- Puerta: crear o escribir la maestra ----------
    async function pintarPuerta() {
      const mia = sesion;
      const hay = await datos.hayMaestra();
      if (mia !== sesion || abierta()) return;
      const form = el_('form', 'claves-puerta');
      const maestra = campo('password', 'Contraseña maestra', { autocompletar: hay ? 'current-password' : 'new-password' });
      const repetir = hay ? null : campo('password', 'Repítela', { autocompletar: 'new-password' });
      const entrar = el_('button', 'boton principal', hay ? 'Desbloquear' : 'Crear');
      entrar.type = 'submit';
      if (!hay) {
        form.append(el_('p', 'aviso', 'Si olvidas la contraseña maestra NO hay forma de recuperar lo guardado: ni tú, ni la app, ni nadie. Apúntala en un sitio seguro.'));
      }
      form.append(maestra, ...(repetir ? [repetir] : []), entrar);
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (entrar.disabled) return;
        if (!maestra.value) return;
        if (!hay && maestra.value.length < MINIMO) { toast(`Mínimo ${MINIMO} caracteres`); return; }
        if (!hay && maestra.value !== repetir.value) { toast('Las dos contraseñas no coinciden'); return; }
        entrar.disabled = true;
        entrar.textContent = 'Un momento…';
        const esta = sesion;
        try {
          const k = hay ? await datos.desbloquear(maestra.value) : await datos.crearMaestra(maestra.value);
          if (esta !== sesion) return;                 // se salió de la app mientras se calculaba
          if (!k) { toast('Contraseña incorrecta'); entrar.disabled = false; entrar.textContent = 'Desbloquear'; maestra.value = ''; return; }
          clave = k;
          ultimoToque = Date.now();
          vigilar();
          pintarLista();
        } catch (err) {
          console.error(err);
          toast('No se pudo abrir');
          entrar.disabled = false;
        }
      });
      zona.replaceChildren(form);
    }

    async function copiar(texto, que) {
      try {
        await navigator.clipboard.writeText(texto);
        toast(`${que} copiado. El portapapeles lo pueden leer otras apps: copia otra cosa al terminar.`);
      } catch { toast('No se pudo copiar'); }
    }

    // ---------- Lista ----------
    async function pintarLista() {
      const mia = sesion;
      cerrarSubpantalla();
      const entradas = await datos.listarEntradas(clave);
      if (mia !== sesion) return;
      const acciones = el_('div', 'fila-botones');
      acciones.append(
        boton('boton principal', 'Nueva', () => pintarFormulario()),
        boton('boton', 'Importar texto', pintarImportar),
        boton('boton', 'Bloquear', () => { bloquear(); pintarPuerta(); }),
      );
      const buscar = campo('search', 'Buscar servicio o usuario');
      const lista = el_('div', 'claves-lista');
      const filtrar = () => {
        const q = normalizar(buscar.value.trim());
        const visibles = entradas.filter((e) => !q || normalizar(`${e.servicio} ${e.usuario}`).includes(q));
        lista.replaceChildren(...visibles.map(tarjeta));
        if (!visibles.length) lista.append(el_('p', 'ayuda', entradas.length ? 'Nada coincide.' : 'Aún no hay contraseñas guardadas.'));
      };
      buscar.addEventListener('input', filtrar);
      zona.replaceChildren(acciones, buscar, lista);
      filtrar();
    }

    function tarjeta(e) {
      const art = el_('article', 'claves-tarjeta');
      const info = boton('claves-info', undefined, () => pintarFormulario(e));
      info.append(el_('strong', '', e.servicio), el_('small', '', e.usuario || 'Sin usuario'));
      const botones = el_('div', 'fila-botones');
      botones.append(
        boton('boton', 'Copiar usuario', () => copiar(e.usuario, 'Usuario')),
        boton('boton', 'Copiar contraseña', () => copiar(e.password, 'Contraseña')),
      );
      art.append(info, botones);
      return art;
    }

    // ---------- Subpantallas ----------
    function subpantalla(...contenido) {
      cerrarSubpantalla();
      quitarAtrasPantalla = apilar(() => {
        if (!el.classList.contains('activo') || !abierta()) return false;
        pintarLista();
        return true;
      });
      zona.replaceChildren(...contenido);
      zona.scrollTop = 0;
    }

    function pintarFormulario(e = null) {
      const form = el_('form', 'claves-form');
      const servicio = campo('text', 'Servicio', { valor: e?.servicio });
      const usuario = campo('text', 'Usuario o correo', { valor: e?.usuario });
      const password = campo('password', 'Contraseña', { valor: e?.password, autocompletar: 'new-password' });
      const notas = el_('textarea', 'campo-largo');
      notas.rows = 3;
      notas.placeholder = 'Notas';
      notas.setAttribute('aria-label', 'Notas');
      notas.value = e?.notas ?? '';
      const ver = boton('boton', 'Ver contraseña', () => {
        password.type = password.type === 'password' ? 'text' : 'password';
        ver.textContent = password.type === 'password' ? 'Ver contraseña' : 'Ocultar';
      });
      const guardar = el_('button', 'boton principal', 'Guardar');
      guardar.type = 'submit';
      const pie = el_('div', 'fila-botones');
      pie.append(guardar, boton('boton', 'Cancelar', pintarLista));
      if (e) {
        pie.append(boton('boton peligro', 'Borrar', () => hoja(`¿Borrar ${e.servicio}?`, [{
          texto: 'Borrar', peligro: true,
          fn: async () => {
            const deshacer = await datos.quitarEntrada(e.id);
            pintarLista();
            toast('Contraseña borrada', { texto: 'Deshacer', fn: async () => { await deshacer(); if (abierta()) pintarLista(); } });
          },
        }])));
      }
      form.append(servicio, usuario, password, ver, notas, pie);
      form.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        if (guardar.disabled) return;
        if (!servicio.value.trim() || !password.value) { toast('Pon al menos el servicio y la contraseña'); return; }
        guardar.disabled = true;
        await datos.guardarEntrada(clave, { id: e?.id, servicio: servicio.value.trim(), usuario: usuario.value.trim(), password: password.value, notas: notas.value });
        pintarLista();
      });
      subpantalla(form);
    }

    function pintarImportar() {
      const texto = el_('textarea', 'campo-largo');
      texto.rows = 8;
      texto.placeholder = 'servicio: usuario / contraseña\nuna por línea';
      texto.setAttribute('aria-label', 'Contraseñas a importar');
      texto.autocapitalize = 'none';
      texto.spellcheck = false;
      const btn = boton('boton principal', 'Cifrar y guardar', async () => {
        if (!texto.value.trim()) return;
        btn.disabled = true;
        const r = await datos.importarTexto(clave, texto.value);
        texto.value = '';
        const partes = [`${r.guardadas} guardadas`];
        if (r.repetidas) partes.push(`${r.repetidas} ya estaban`);
        if (r.sinFormato) partes.push(r.sinFormato === 1 ? '1 línea sin el formato' : `${r.sinFormato} líneas sin el formato`);
        toast(partes.join(' · '));
        pintarLista();
      });
      const pie = el_('div', 'fila-botones');
      pie.append(btn, boton('boton', 'Cancelar', pintarLista));
      subpantalla(el_('p', 'ayuda', 'Pega el texto, una contraseña por línea. No se guarda hasta que pulses el botón.'), texto, pie);
    }

    return {
      alMostrar: () => { if (!abierta()) pintarPuerta(); },
      alOcultar: () => bloquear(),
    };
  },
};
