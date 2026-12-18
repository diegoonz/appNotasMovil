// Pantalla IMPORTAR (dentro de Más): elegir origen → pegar o abrir archivo → vista previa → guardar.
import { cabecera, toast } from '../ui.js';
import { borrador } from '../borradores.js';
import * as leer from '../importar/analizar.js';
import { aRegistros, separar, importar } from '../importar/guardar.js';

const MAX_PREVIA = 200;                    // filas que se pintan (se guardan todas)
const MAX_ARCHIVO = 30 * 1024 * 1024;

const ORIGENES = {
  whatsapp: { nombre: 'WhatsApp', ayuda: 'En WhatsApp: abre el chat → nombre → Exportar chat → Sin archivos. Elige aquí el .zip o el .txt (o pega el texto).' },
  recordatorios: { nombre: 'Recordatorios', ayuda: 'Ejecuta el Atajo «Exportar recordatorios» (guía en el README) y pega aquí lo que copia.', ejemplo: '{"titulo":"Dentista","fecha":"2026-12-20 10:00","notas":"","completado":false}' },
  perris: { nombre: 'Perris', ayuda: 'Una deuda por línea: persona, cantidad y concepto. «Debo Luis 8 pizza» si debes tú.', ejemplo: 'Pablo 15 cena' },
  notas: { nombre: 'Notas', ayuda: 'Pega el texto. Cada bloque separado por una línea en blanco será una nota.', ejemplo: 'Ideas para el viaje…' },
};

const el_ = (tag, clase, texto) => {
  const e = document.createElement(tag);
  if (clase) e.className = clase;
  if (texto !== undefined) e.textContent = texto;
  return e;
};
const boton = (clase, texto, fn) => {
  const b = el_('button', clase, texto);
  b.type = 'button';
  b.addEventListener('click', fn);
  return b;
};

export default {
  id: 'importar',
  titulo: 'Importar',
  icono: 'importar',
  padre: 'menu',
  montar(el) {
    let origen = 'whatsapp';
    let destino = 'notas';
    let caja, previa, soltar;

    const zona = el_('div', 'scroll importar');
    el.append(cabecera({ icono: 'importar', titulo: 'Importar', sub: 'Trae lo que tienes en otros sitios' }), zona);

    const selector = (opciones, activo, alElegir) => {
      const s = el_('div', 'segmentos');
      for (const [id, nombre] of opciones) {
        const b = boton(id === activo ? 'activo' : '', nombre, () => alElegir(id));
        b.dataset.id = id;
        b.setAttribute('aria-pressed', String(id === activo));
        s.append(b);
      }
      return s;
    };

    function pintar() {
      soltar?.();
      const info = ORIGENES[origen];
      zona.replaceChildren(
        selector(Object.entries(ORIGENES).map(([id, o]) => [id, o.nombre]), origen, (id) => { origen = id; pintar(); }),
        el_('p', 'ayuda', info.ayuda),
      );
      if (origen === 'whatsapp') {
        const etiqueta = el_('label', 'boton-archivo', 'Elegir archivo (.zip o .txt)');
        const archivo = el_('input');
        archivo.type = 'file';
        archivo.accept = '.txt,.zip,text/plain,application/zip';
        archivo.hidden = true;
        archivo.addEventListener('change', () => abrirArchivo(archivo));
        etiqueta.append(archivo);
        zona.append(etiqueta);
      }
      caja = el_('textarea', 'campo-largo');
      caja.placeholder = info.ejemplo ?? 'O pega aquí el texto del chat…';
      caja.setAttribute('aria-label', `Texto de ${info.nombre}`);
      caja.rows = 6;
      previa = el_('div', 'imp-previa');
      zona.append(caja, boton('boton principal', 'Ver vista previa', () => mostrarPrevia(caja.value)), previa);
      const b = borrador(caja, `importar:${origen}`);
      soltar = b.soltar;
    }

    async function abrirArchivo(input) {
      const f = input.files[0];
      input.value = '';
      if (!f) return;
      if (f.size > MAX_ARCHIVO) { toast('Archivo demasiado grande: exporta el chat sin archivos'); return; }
      try {
        const zip = /\.zip$/i.test(f.name) || f.type === 'application/zip';
        mostrarPrevia(zip ? await leer.textoDeZip(await f.arrayBuffer()) : await f.text());
      } catch (e) { console.warn(e); toast('No se pudo leer el archivo'); }
    }

    function mostrarPrevia(texto) {
      const lectores = { whatsapp: leer.leerWhatsApp, recordatorios: leer.leerRecordatorios, perris: leer.leerPerris, notas: leer.leerNotas };
      const items = lectores[origen](texto);
      previa.replaceChildren();
      if (!items.length) { previa.append(el_('p', 'ayuda', 'No he encontrado nada que importar en ese texto.')); return; }
      if (origen === 'perris') previaPerris(items);
      else previaLista(items);
      previa.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }

    async function guardarTodo(registros, btn) {
      btn.disabled = true;                                       // un segundo toque no vuelve a guardar
      try {
        const r = await importar(registros);
        const partes = [`${r.guardados} ${r.guardados === 1 ? 'guardado' : 'guardados'}`];
        if (r.repetidos) partes.push(`${r.repetidos} ya estaban y se han saltado`);
        previa.replaceChildren(el_('p', 'resultado', partes.join(' · ')));
        caja.value = '';
        caja.dispatchEvent(new Event('input'));                  // borra también el borrador
      } catch (e) {
        console.error(e);
        btn.disabled = false;
        toast('No se pudo importar');
      }
    }

    function previaLista(items) {
      const destinos = origen === 'whatsapp';
      const cuenta = el_('p', 'ayuda', '');
      const btn = boton('boton principal', '', () => guardarTodo(aRegistros(origen, items, destino), btn));
      const filas = el_('ul', 'imp-lista');

      async function refrescar() {
        const registros = aRegistros(origen, items, destino);
        const { nuevos } = await separar(registros);
        const esNuevo = new Set(nuevos);
        cuenta.textContent = `${items.length} encontrados · ${registros.length - nuevos.length} ya existen`;
        btn.textContent = `Guardar ${nuevos.length}`;
        btn.disabled = !nuevos.length;
        filas.replaceChildren(...registros.slice(0, MAX_PREVIA).map((r) => {
          const li = el_('li', esNuevo.has(r) ? '' : 'repetido');
          li.append(el_('span', '', r.dato.texto));
          const meta = [];
          if (r.dato.fecha) meta.push(r.dato.fecha);
          if (r.dato.cuando) meta.push(r.sinFecha ? 'sin fecha → mañana 9:00' : r.dato.cuando.replace('T', ' '));
          if (r.dato.creada && destinos) meta.push(new Date(r.dato.creada).toLocaleDateString('es-ES'));
          if (r.dato.creado && destinos) meta.push(new Date(r.dato.creado).toLocaleDateString('es-ES'));
          if (r.dato.hecho) meta.push('hecho');
          if (!esNuevo.has(r)) meta.push('ya existe');
          if (meta.length) li.append(el_('small', '', meta.join(' · ')));
          return li;
        }));
        if (registros.length > MAX_PREVIA) filas.append(el_('li', 'repetido', `… y ${registros.length - MAX_PREVIA} más`));
      }

      if (destinos) {
        const s = selector([['agenda', 'Agenda'], ['notas', 'Notas'], ['claude', 'Claude']], destino, (id) => {
          destino = id;
          for (const b of s.children) {
            b.classList.toggle('activo', b.dataset.id === id);
            b.setAttribute('aria-pressed', String(b.dataset.id === id));
          }
          refrescar();
        });
        previa.append(el_('p', 'ayuda', '¿A qué sección van?'), s);
      }
      previa.append(cuenta, btn, filas);
      refrescar();
    }

    // Perris: cada línea se puede corregir antes de guardar
    function previaPerris(items) {
      const filas = items.map((m) => {
        const fila = el_('div', 'imp-perris');
        const campo = (nombre, valor, etiqueta, modo) => {
          const i = el_('input');
          i.name = nombre;
          i.value = valor;
          i.placeholder = etiqueta;
          i.setAttribute('aria-label', etiqueta);
          if (modo) i.inputMode = modo;
          return i;
        };
        const tipo = el_('select');
        tipo.setAttribute('aria-label', 'Quién debe');
        tipo.append(new Option('Me debe', 'me-deben'), new Option('Le debo', 'debo'));
        tipo.value = m.tipo;
        const usar = el_('input');
        usar.type = 'checkbox';
        usar.checked = true;
        usar.setAttribute('aria-label', 'Importar esta línea');
        fila.append(usar, campo('persona', m.persona, 'Persona'), campo('cantidad', m.cantidad, 'Cantidad', 'decimal'), tipo, campo('concepto', m.concepto, 'Concepto'));
        return fila;
      });
      const btn = boton('boton principal', 'Guardar', () => {
        const buenos = [];
        for (const f of filas) {
          if (!f.querySelector('[type=checkbox]').checked) { f.classList.remove('mal'); continue; }
          const v = (n) => f.querySelector(`[name=${n}]`).value.trim();
          const centimos = leer.centimosDe(v('cantidad'));
          f.classList.toggle('mal', !v('persona') || !centimos);
          if (v('persona') && centimos) buenos.push({ persona: v('persona'), concepto: v('concepto'), centimos, tipo: f.querySelector('select').value });
        }
        if (previa.querySelector('.mal')) { toast('Falta la persona o la cantidad en las líneas marcadas'); return; }
        if (!buenos.length) { toast('No hay ninguna línea marcada'); return; }
        guardarTodo(aRegistros('perris', buenos), btn);
      });
      previa.append(el_('p', 'ayuda', 'Revisa y corrige antes de guardar.'), ...filas, btn);
    }

    pintar();
    return {};
  },
};
