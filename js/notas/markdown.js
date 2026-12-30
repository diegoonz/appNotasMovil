// Notas ↔ Markdown, con el formato de la bóveda de Obsidian de Diego:
//
//   ---
//   tipo: nota
//   creado: 2026-12-16
//   editado: 2026-12-18
//   uid: d525daad-…            ← el mismo de la app: al volver se reconoce la nota y no se duplica
//   ---
//   # Título
//
//   texto…
//
//   %% fin del texto importado %%      ← lo que hay detrás («Relacionado», enlaces) es solo de Obsidian:
//                                        la app no lo enseña, pero lo guarda y lo devuelve igual
//
// Campos que añade a la nota: mdArchivo (nombre del .md), mdCola (lo de detrás de la marca), mdMeta (otras propiedades).
import { aLineas, deLineas, limpiarHtml, textoDeLineas } from './formato.js';
import { titulo } from './datos.js';
import { clave } from '../fechas.js';

const MARCA = '%% fin del texto importado %%';
const PROPIAS = new Set(['tipo', 'creado', 'editado', 'uid']);
const SIGNO = { b: '**', i: '*', s: '~~' };

/** El modelo de líneas de una nota (con o sin formato guardado). */
export function lineasDe(nota) {
  if (nota.html) {
    const t = document.createElement('template');
    t.innerHTML = limpiarHtml(nota.html);
    return aLineas(t.content);
  }
  return String(nota.texto ?? '').split(/\r?\n/).map((l) => ({ tipo: 'div', hecha: false, trozos: l ? [{ texto: l, f: new Set() }] : [] }));
}

function trozoMd({ texto, f }) {
  const [, antes, dentro, despues] = texto.replace(/\u00a0/g, ' ').match(/^(\s*)([\s\S]*?)(\s*)$/);
  if (!dentro) return texto;
  let t = dentro;
  if (f.has('u')) t = `<u>${t}</u>`;
  for (const k of ['s', 'i', 'b']) if (f.has(k)) t = SIGNO[k] + t + SIGNO[k];
  return antes + t + despues;                              // «**hola **» no es negrita: los espacios, fuera
}

function cuerpoMd(nota) {
  const lineas = lineasDe(nota);
  while (lineas.length && !textoDeLineas([lineas[0]]).trim()) lineas.shift();
  let n = 0;
  return lineas.map((l, i) => {
    n = l.tipo === 'numerada' ? n + 1 : 0;
    const plano = textoDeLineas([l]);
    if (i === 0 && !['vinetas', 'guiones', 'numerada', 'tareas'].includes(l.tipo)) return `# ${plano.trim()}\n`;
    const marca = { h1: '# ', h2: '## ', h3: '### ', vinetas: '- ', guiones: '* ', numerada: `${n}. `, tareas: l.hecha ? '- [x] ' : '- [ ] ' }[l.tipo] ?? '';
    return marca + l.trozos.map(trozoMd).join('');
  }).join('\n').trimEnd();
}

/** Nombre de archivo válido en Windows, iPhone y Obsidian. */
export const nombreArchivo = (nota) => nota.mdArchivo
  ?? ((titulo(nota.texto ?? '').replace(/[\\/:*?"<>|#^[\]]/g, ' ').replace(/\s+/g, ' ').replace(/^[.\s]+|[.\s]+$/g, '').slice(0, 80).trim() || 'Nota') + '.md');

export function aMarkdown(nota) {
  const cab = ['---', 'tipo: nota', `creado: ${clave(new Date(nota.creada))}`, `editado: ${clave(new Date(nota.editada))}`, `uid: ${nota.uid}`, ...(nota.mdMeta ?? []), '---'];
  const cola = nota.mdCola ? `\n\n${MARCA}\n\n${nota.mdCola}` : '';
  return `${cab.join('\n')}\n${cuerpoMd(nota)}${cola}\n`;
}

/** «hola **mundo**» → trozos con su formato. Lo que no cierra bien se queda como texto. */
function trozosDe(texto, f = new Set()) {
  const m = texto.match(/\*\*(?=\S)(.+?\*?)(?<=\S)\*\*|~~(?=\S)(.+?)(?<=\S)~~|<u>(.+?)<\/u>|(?<![\w*])\*(?=[^\s*])([^*]+?)(?<=\S)\*(?![\w*])/);
  if (!m) return texto ? [{ texto, f }] : [];
  const k = m[1] !== undefined ? 'b' : m[2] !== undefined ? 's' : m[3] !== undefined ? 'u' : 'i';
  return [
    ...(m.index ? [{ texto: texto.slice(0, m.index), f }] : []),
    ...trozosDe(m[1] ?? m[2] ?? m[3] ?? m[4], new Set([...f, k])),
    ...trozosDe(texto.slice(m.index + m[0].length), f),
  ];
}

/** Lee un .md → { tipo, uid, creado, editado, texto, html, mdCola, mdMeta, mdArchivo }. */
export function deMarkdown(contenido, archivo = '') {
  let resto = String(contenido).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const datos = {};
  const mdMeta = [];
  const m = resto.match(/^---\n([\s\S]*?)\n---[ \t]*(?:\n|$)/);
  if (m) {
    resto = resto.slice(m[0].length);
    let ajena = false;                                     // las líneas sangradas de una propiedad ajena van con ella
    for (const l of m[1].split('\n')) {
      const p = l.match(/^([\w-]+):\s*(.*)$/);
      if (p) {
        ajena = !PROPIAS.has(p[1]);
        if (!ajena) datos[p[1]] = p[2].trim().replace(/^(["'])(.*)\1$/, '$2');
      }
      if (ajena) mdMeta.push(l);
    }
  }
  const corte = resto.indexOf(MARCA);
  const mdCola = corte >= 0 ? resto.slice(corte + MARCA.length).trim() : '';
  const cuerpo = (corte >= 0 ? resto.slice(0, corte) : resto).replace(/^\n+/, '').trimEnd().split('\n');

  const lineas = [];
  cuerpo.forEach((cruda, i) => {
    if (i === 1 && !cruda.trim() && /^#\s/.test(cuerpo[0])) return;            // la línea en blanco tras el título
    const l = cruda.trimEnd();
    let r;
    const linea = (tipo, texto, hecha = false) => lineas.push({ tipo, hecha, trozos: trozosDe(texto) });
    if ((r = l.match(/^(#{1,6})\s+(.*)$/))) linea(i === 0 ? 'div' : `h${Math.min(3, r[1].length)}`, r[2]);
    else if ((r = l.match(/^\s*[-*+]\s+\[( |x|X)\]\s+(.*)$/))) linea('tareas', r[2], r[1] !== ' ');
    else if ((r = l.match(/^\s*([-*+])\s+(.*)$/))) linea(r[1] === '*' ? 'guiones' : 'vinetas', r[2]);
    else if ((r = l.match(/^\s*\d+\.\s+(.*)$/))) linea('numerada', r[1]);
    else linea('div', l);
  });
  return {
    tipo: datos.tipo ?? null, uid: /^[\w-]{1,64}$/.test(datos.uid ?? '') ? datos.uid : null,
    creado: datos.creado, editado: datos.editado,
    texto: textoDeLineas(lineas), html: deLineas(lineas), mdCola, mdMeta,
    mdArchivo: archivo.split('/').pop() || null,
  };
}

/** ¿Dicen lo mismo? Sin mirar líneas en blanco, sangrías ni qué signo lleva cada viñeta. */
const huella = (nota) => cuerpoMd(nota).split('\n').map((l) => l.trim().replace(/^[*+]\s/, '- ').replace(/^\d+\.\s/, '1. ')).filter(Boolean).join('\n');
export const mismoTexto = (a, b) => huella(a) === huella(b);

/** Notas que parecen guardar contraseñas: por defecto no salen de la app en texto normal. */
export const pareceSecreta = (nota) => /contrase|password|passwd|\bclaves?\b|\bpin(es)?\b/i.test(titulo(nota.texto ?? ''));
