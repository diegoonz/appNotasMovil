// Formato de las notas, al estilo de Notas del iPhone: estilos de párrafo (título, encabezado,
// subencabezado, cuerpo, lista con viñetas, con guiones, numerada y de tareas) y negrita, cursiva,
// subrayado y tachado sobre lo seleccionado.
//
// HTML que se guarda (lo deja siempre así limpiarHtml, venga de donde venga):
//   <div>   cuerpo                 <h1> título   <h2> encabezado   <h3> subencabezado
//   <ul><li>  viñetas   <ul class="guiones">   <ol> numerada   <ul class="tareas"><li class="hecha">
//   Dentro de cada línea solo <b>, <i>, <u>, <s> y, si la línea está vacía, <br>.
//
// Por qué así: antes el título se ponía en negrita solo con CSS y, al pulsar Intro, Safari copiaba ese
// estilo a la línea nueva metiendo <b>: a partir de ahí todo salía en negrita. Ahora el Intro lo hace
// esta app (línea nueva limpia) y el HTML se rehace a partir de un modelo de líneas al guardar.

const LISTAS = { vinetas: ['UL', ''], guiones: ['UL', 'guiones'], numerada: ['OL', ''], tareas: ['UL', 'tareas'] };
const FORMATOS = { B: 'b', STRONG: 'b', I: 'i', EM: 'i', U: 'u', S: 's', STRIKE: 's', DEL: 's' };
const ORDEN = ['b', 'i', 'u', 's'];
const BLOQUES = new Set(['DIV', 'P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'PRE',
  'SECTION', 'ARTICLE', 'HEADER', 'FOOTER', 'TABLE', 'TBODY', 'THEAD', 'TR', 'TD', 'TH', 'DL', 'DT', 'DD',
  'FIGURE', 'ADDRESS', 'NAV', 'ASIDE', 'MAIN', 'HR']);
const IGNORAR = new Set(['SCRIPT', 'STYLE', 'TEMPLATE', 'HEAD', 'TITLE', 'META', 'LINK', 'IMG', 'VIDEO', 'AUDIO',
  'IFRAME', 'OBJECT', 'EMBED', 'SVG', 'CANVAS', 'INPUT', 'BUTTON', 'SELECT', 'TEXTAREA']);

const tipoLista = (el) => (el.tagName === 'OL' ? 'numerada'
  : el.classList?.contains('guiones') ? 'guiones'
  : el.classList?.contains('tareas') ? 'tareas' : 'vinetas');

// ---------- Modelo de líneas ----------

/**
 * Pasa cualquier HTML (o el área viva del editor) a líneas:
 *   [{ tipo:'div'|'h1'|'h2'|'h3'|'vinetas'|'guiones'|'numerada'|'tareas', hecha:bool, trozos:[{ texto, f:Set }] }]
 * Un <br> corta la línea; el <br> final de una línea con texto es solo de relleno (como lo pinta el navegador).
 */
export function aLineas(raiz) {
  const lineas = [];
  let actual = null;
  const cerrar = () => { if (actual) lineas.push(actual); actual = null; };

  function recorrer(nodo, ctx, formatos) {
    for (const hijo of nodo.childNodes) {
      if (hijo.nodeType === 3) {
        const texto = hijo.data.replace(/[\r\n\t]+/g, ' ');
        if (!texto) continue;
        actual ??= { tipo: ctx.tipo, hecha: ctx.hecha, trozos: [] };
        actual.trozos.push({ texto, f: formatos });
        continue;
      }
      if (hijo.nodeType !== 1 || IGNORAR.has(hijo.tagName)) continue;
      const tag = hijo.tagName;
      if (tag === 'BR') {
        if (actual) cerrar();
        else lineas.push({ tipo: ctx.tipo, hecha: ctx.hecha, trozos: [] });   // línea vacía
        continue;
      }
      if (BLOQUES.has(tag)) {
        cerrar();
        let sub = ctx;
        if (tag === 'UL' || tag === 'OL') sub = { tipo: tipoLista(hijo), hecha: false };
        else if (tag === 'LI') sub = { tipo: LISTAS[ctx.tipo] ? ctx.tipo : 'vinetas', hecha: hijo.classList.contains('hecha') };
        else if (tag === 'H1') sub = { tipo: 'h1', hecha: false };
        else if (tag === 'H2') sub = { tipo: 'h2', hecha: false };
        else if (/^H[3-6]$/.test(tag)) sub = { tipo: 'h3', hecha: false };
        recorrer(hijo, sub, formatos);
        cerrar();
        continue;
      }
      const f = FORMATOS[tag];
      recorrer(hijo, ctx, f ? new Set([...formatos, f]) : formatos);         // span, a, font…: solo su texto
    }
  }
  recorrer(raiz, { tipo: 'div', hecha: false }, new Set());
  cerrar();
  return lineas;
}

const textoLinea = (l) => l.trozos.map((t) => t.texto).join('').replace(/\u00a0/g, ' ');

/** Rehace el HTML limpio a partir de las líneas (siempre con nodos de texto: nunca se interpreta HTML). */
export function deLineas(lineas) {
  const caja = document.createElement('div');
  let lista = null;
  let tipoLista_ = null;
  for (const l of lineas) {
    let destino;
    if (LISTAS[l.tipo]) {
      if (!lista || tipoLista_ !== l.tipo) {
        const [tag, clase] = LISTAS[l.tipo];
        lista = document.createElement(tag);
        if (clase) lista.className = clase;
        caja.append(lista);
        tipoLista_ = l.tipo;
      }
      destino = document.createElement('li');
      if (l.tipo === 'tareas' && l.hecha) destino.className = 'hecha';
      lista.append(destino);
    } else {
      lista = null;
      tipoLista_ = null;
      destino = document.createElement(l.tipo === 'div' ? 'div' : l.tipo);
      caja.append(destino);
    }
    pintarTrozos(destino, l.trozos);
  }
  return caja.innerHTML;
}

function pintarTrozos(destino, trozos) {
  // Junta trozos seguidos con el mismo formato
  const juntos = [];
  for (const t of trozos) {
    const clave = ORDEN.filter((f) => t.f.has(f)).join('');
    const ultimo = juntos[juntos.length - 1];
    if (ultimo && ultimo.clave === clave) ultimo.texto += t.texto;
    else juntos.push({ clave, texto: t.texto });
  }
  for (const { clave, texto } of juntos) {
    let nodo = document.createTextNode(texto);
    for (const f of [...clave].reverse()) {
      const e = document.createElement(f);
      e.append(nodo);
      nodo = e;
    }
    destino.append(nodo);
  }
  if (!destino.textContent) destino.replaceChildren(document.createElement('br'));
}

/** Deja solo el formato que la nota admite (ver arriba). Se usa al guardar y al volver a mostrar. */
export function limpiarHtml(html) {
  const plantilla = document.createElement('template');
  plantilla.innerHTML = String(html ?? '');
  return deLineas(aLineas(plantilla.content));
}

/** Texto plano (una línea por renglón): título, búsqueda y vista previa. */
export const textoDeLineas = (lineas) => lineas.map(textoLinea).join('\n').replace(/\n+$/, '');

/** Texto con sus marcas de lista («• », «- », «1. », «☐ », «☑ »), para «Copiar todo». */
export function textoConMarcas(lineas) {
  let n = 0;
  let anterior = null;
  return lineas.map((l) => {
    n = l.tipo === 'numerada' ? (anterior === 'numerada' ? n + 1 : 1) : 0;
    anterior = l.tipo;
    const marca = { vinetas: '• ', guiones: '- ', numerada: `${n}. `, tareas: l.hecha ? '☑ ' : '☐ ' }[l.tipo] ?? '';
    return marca + textoLinea(l);
  }).join('\n').replace(/\n+$/, '');
}

/** Las mismas líneas sin negrita, cursiva, subrayado ni tachado (los estilos de párrafo se quedan). */
export const sinFormato = (lineas) => lineas.map((l) => ({ ...l, trozos: l.trozos.map((t) => ({ texto: t.texto, f: new Set() })) }));

// ---------- Edición en vivo (contenteditable) ----------

const ES_BLOQUE = /^(DIV|H1|H2|H3|UL|OL)$/;
const ES_TITULO = /^H[123]$/;
const br = () => document.createElement('br');
const tieneTexto = (el) => el.textContent.length > 0;

/** Tipo de una línea viva del editor. */
export function tipoDeLinea(linea) {
  if (linea.tagName === 'LI') return tipoLista(linea.parentNode);
  return linea.tagName === 'DIV' ? 'div' : linea.tagName.toLowerCase();
}

/**
 * Prepara el área para escribir con formato. Devuelve las acciones de la barra:
 *   estilo(tipo)   aplica un estilo de párrafo a las líneas seleccionadas (en listas, otra vez = quitar)
 *   formato(cmd)   'bold' | 'italic' | 'underline' | 'strikeThrough' sobre lo seleccionado
 *   estado()       qué está activo donde está el cursor (para marcar los botones)
 *   lineas()       el modelo de líneas actual
 * `alCambiar()` se llama cuando esta parte cambia algo por su cuenta (Intro, estilos, marcar una tarea).
 */
export function prepararArea(area, { alCambiar }) {
  const cambio = () => { limpiarEstilos(); marcarVacia(); alCambiar?.(); };

  const esLinea = (n) => n?.nodeType === 1 && (
    (n.parentNode === area && /^(DIV|H1|H2|H3)$/.test(n.tagName))
    || (n.tagName === 'LI' && n.parentNode?.parentNode === area));

  function lineaDe(nodo, offset = 0) {
    if (!nodo || !area.contains(nodo)) return null;
    if (nodo === area) {
      const hijo = area.childNodes[offset] ?? area.childNodes[offset - 1];
      if (!hijo) return null;
      if (hijo.nodeType === 1 && /^(UL|OL)$/.test(hijo.tagName)) return area.childNodes[offset] ? hijo.firstElementChild : hijo.lastElementChild;
      nodo = hijo;
    }
    if (nodo.nodeType === 1 && /^(UL|OL)$/.test(nodo.tagName) && nodo.parentNode === area) return nodo.children[offset] ?? nodo.lastElementChild;
    for (let n = nodo; n && n !== area; n = n.parentNode) if (esLinea(n)) return n;
    return null;
  }
  const todas = () => [...area.querySelectorAll(':scope > div, :scope > h1, :scope > h2, :scope > h3, :scope > ul > li, :scope > ol > li')];
  const esTitulo = (l) => ES_TITULO.test(l.tagName) || (l.tagName === 'DIV' && l === area.firstElementChild);

  function lineasSeleccionadas() {
    const sel = getSelection();
    if (!sel.rangeCount) return [];
    const r = sel.getRangeAt(0);
    if (!area.contains(r.commonAncestorContainer)) return [];
    const lista = todas();
    const ini = lineaDe(r.startContainer, r.startOffset);
    const fin = lineaDe(r.endContainer, r.endOffset);
    let a = lista.indexOf(ini);
    let b = lista.indexOf(fin);
    if (a < 0) a = b;
    if (b < 0) b = a;
    if (a < 0) return [];
    // Seleccionar renglones enteros suele acabar al principio del siguiente: ese no cuenta
    if (!r.collapsed && b > a) {
      const hasta = document.createRange();
      hasta.setStart(fin, 0);
      hasta.setEnd(r.endContainer, r.endOffset);
      if (hasta.toString() === '') b--;
    }
    return lista.slice(a, b + 1);
  }

  function caretEn(el, alFinal = false) {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let t = w.nextNode();
    if (alFinal) for (let u = t; u; u = w.nextNode()) t = u;
    const r = document.createRange();
    if (t) r.setStart(t, alFinal ? t.length : 0); else r.setStart(el, 0);
    r.collapse(true);
    const sel = getSelection();
    sel.removeAllRanges();
    sel.addRange(r);
  }

  /** Quita negritas, cursivas… que se han quedado sin texto (así no se «heredan» en la línea nueva). */
  function limpiarVacios(el) {
    for (const n of [...el.querySelectorAll('b, strong, i, em, u, s, strike, del, span, font, a')].reverse()) {
      if (!n.textContent && !n.querySelector('br')) n.remove();
    }
  }
  /** Safari guarda el aspecto con style="…" al mover texto: fuera, que lo decide la línea. (No mueve nodos: el cursor no salta.) */
  function limpiarEstilos() {
    for (const n of area.querySelectorAll('[style]')) n.removeAttribute('style');
    for (const n of area.querySelectorAll('[class]')) if (!/^(UL|LI)$/.test(n.tagName)) n.removeAttribute('class');
  }

  function cambiarEtiqueta(el, tag) {
    const nuevo = document.createElement(tag);
    nuevo.append(...el.childNodes);
    el.replaceWith(nuevo);
    return nuevo;
  }

  /** Saca un elemento de su lista (partiendo la lista si hace falta) y lo deja como línea de cuerpo. */
  function sacarDeLista(li) {
    const lista = li.parentNode;
    const div = document.createElement('div');
    div.append(...li.childNodes);
    if (!tieneTexto(div)) div.replaceChildren(br());
    const despues = [];
    for (let n = li.nextElementSibling; n; n = n.nextElementSibling) despues.push(n);
    if (!li.previousElementSibling) lista.before(div);
    else if (!despues.length) lista.after(div);
    else {
      const resto = document.createElement(lista.tagName);
      if (lista.className) resto.className = lista.className;
      resto.append(...despues);
      lista.after(div, resto);
    }
    li.remove();
    if (!lista.children.length) lista.remove();
    return div;
  }

  /** Mete en <div> lo que haya quedado suelto en el área (texto sin línea) sin mover el cursor de sitio. */
  function asegurarBloques() {
    const sueltos = [...area.childNodes].some((n) => !(n.nodeType === 1 && ES_BLOQUE.test(n.tagName)));
    if (!sueltos && area.firstElementChild) return;
    const sel = getSelection();
    const g = sel.rangeCount ? [sel.anchorNode, sel.anchorOffset, sel.focusNode, sel.focusOffset] : null;
    if (!area.textContent && !area.querySelector('li')) {
      const d = document.createElement('div');
      d.append(br());
      area.replaceChildren(d);
      if (document.activeElement === area) caretEn(d);
      return;
    }
    let grupo = null;
    for (const n of [...area.childNodes]) {
      if (n.nodeType === 1 && ES_BLOQUE.test(n.tagName)) { grupo = null; continue; }
      if (n.nodeType !== 1 && n.nodeType !== 3) { n.remove(); continue; }
      if (!grupo) { grupo = document.createElement('div'); n.before(grupo); }
      grupo.append(n);
    }
    if (!g || document.activeElement !== area) return;
    const [an, ao, fn, fo] = g;
    const vale = (n) => n && n !== area && n.isConnected && area.contains(n);
    try {
      if (vale(an) && vale(fn)) sel.setBaseAndExtent(an, ao, fn, fo);
      else caretEn(area.lastElementChild, true);
    } catch { /* el cursor se queda donde lo deje el navegador */ }
  }

  function marcarVacia() {
    const vacia = !area.textContent && area.childElementCount <= 1 && !area.querySelector('li, h1, h2, h3');
    area.classList.toggle('vacia', vacia);
  }

  // ---------- Intro y borrar ----------
  function nuevaLinea() {
    const sel = getSelection();
    if (!sel.rangeCount) return;
    if (!sel.isCollapsed) document.execCommand('delete');
    asegurarBloques();
    const r = sel.getRangeAt(0);
    const linea = lineaDe(r.startContainer, r.startOffset);
    if (!linea) {
      const d = document.createElement('div');
      d.append(br());
      area.append(d);
      caretEn(d);
      return cambio();
    }
    // Intro en una tarea o viñeta vacía = salir de la lista (como en el iPhone)
    if (linea.tagName === 'LI' && !tieneTexto(linea)) { caretEn(sacarDeLista(linea)); return cambio(); }

    const cola = document.createRange();
    cola.setStart(r.startContainer, r.startOffset);
    cola.setEnd(linea, linea.childNodes.length);
    const trozo = cola.extractContents();
    limpiarVacios(linea);
    let tag = linea.tagName === 'LI' ? 'LI' : 'DIV';                 // tras un título se sigue en cuerpo
    let actual = linea;
    if (ES_TITULO.test(linea.tagName) && !tieneTexto(linea) && trozo.textContent) {
      tag = linea.tagName;                                           // Intro al principio de un título: baja entero
      actual = cambiarEtiqueta(linea, 'div');
    }
    const nueva = document.createElement(tag);
    nueva.append(trozo);
    limpiarVacios(nueva);
    if (!tieneTexto(nueva)) nueva.replaceChildren(br());
    if (!tieneTexto(actual)) actual.replaceChildren(br());
    actual.after(nueva);
    caretEn(nueva);                                                  // cursor nuevo = sin negrita «pegada»
    nueva.scrollIntoView?.({ block: 'nearest' });
    cambio();
  }

  /** Borrar al principio de una tarea/viñeta o de un título: primero se quita el estilo, como en el iPhone. */
  function borrarAlInicio() {
    const sel = getSelection();
    if (!sel.rangeCount || !sel.isCollapsed) return false;
    const r = sel.getRangeAt(0);
    const linea = lineaDe(r.startContainer, r.startOffset);
    if (!linea || !(linea.tagName === 'LI' || ES_TITULO.test(linea.tagName))) return false;
    const antes = document.createRange();
    antes.setStart(linea, 0);
    antes.setEnd(r.startContainer, r.startOffset);
    if (antes.toString() !== '') return false;
    caretEn(linea.tagName === 'LI' ? sacarDeLista(linea) : cambiarEtiqueta(linea, 'div'));
    cambio();
    return true;
  }

  area.addEventListener('beforeinput', (e) => {
    if (e.isComposing) return;
    if (e.inputType === 'insertParagraph' || e.inputType === 'insertLineBreak') { e.preventDefault(); nuevaLinea(); }
    else if (e.inputType === 'deleteContentBackward' && borrarAlInicio()) e.preventDefault();
  });

  // Va antes que el guardado del editor (se registra primero): deja el área en orden
  area.addEventListener('input', (e) => {
    limpiarEstilos();
    if (!e.isComposing) asegurarBloques();
    // Navegadores sin beforeinput: si el Intro lo hizo el navegador, la línea nueva sale sin formato heredado
    if (e.inputType === 'insertParagraph') {
      const sel = getSelection();
      const l = sel.rangeCount && lineaDe(sel.anchorNode, sel.anchorOffset);
      if (l && !tieneTexto(l)) { l.replaceChildren(br()); caretEn(l); }
    }
    marcarVacia();
  });

  // ---------- Tareas: tocar el círculo marca o desmarca (sin abrir el teclado) ----------
  const tareaTocada = (e) => {
    const li = e.target.closest?.('ul.tareas > li');
    if (!li || !area.contains(li)) return null;
    const x = e.clientX - li.getBoundingClientRect().left;
    return x < 30 ? li : null;
  };
  for (const ev of ['pointerdown', 'mousedown']) area.addEventListener(ev, (e) => { if (tareaTocada(e)) e.preventDefault(); });
  area.addEventListener('click', (e) => {
    const li = tareaTocada(e);
    if (!li) return;
    e.preventDefault();
    li.classList.toggle('hecha');
    cambio();
  });

  // ---------- Acciones de la barra ----------
  /** Si el cursor no está en la nota, lo pone al final (para que los botones funcionen igual). */
  function asegurarCursor() {
    asegurarBloques();
    const sel = getSelection();
    if (sel.rangeCount && area.contains(sel.anchorNode)) return;
    area.focus();
    caretEn(area.lastElementChild ?? area, true);
  }

  function estilo(tipo) {
    asegurarCursor();
    const sel = getSelection();
    const g = [sel.anchorNode, sel.anchorOffset, sel.focusNode, sel.focusOffset];
    const lineas = lineasSeleccionadas();
    if (!lineas.length) return;
    const esLista = Boolean(LISTAS[tipo]);
    const quitar = esLista && lineas.every((l) => l.tagName === 'LI' && tipoDeLinea(l) === tipo);
    const mapa = new Map();
    const seguir = (n) => { while (mapa.has(n)) n = mapa.get(n); return n; };

    // 1) Todas las líneas pasan a ser líneas sueltas (fuera de su lista)
    let planas = lineas.map((l) => {
      if (l.tagName !== 'LI') return l;
      const d = sacarDeLista(l);
      mapa.set(l, d);
      return d;
    });
    // 2) Se les da el estilo nuevo
    if (esLista && !quitar) {
      const [tag, clase] = LISTAS[tipo];
      let lista = document.createElement(tag);
      if (clase) lista.className = clase;
      planas[0].before(lista);
      for (const p of planas) {
        const li = document.createElement('li');
        li.append(...p.childNodes);
        if (!tieneTexto(li)) li.replaceChildren(br());
        p.remove();
        mapa.set(p, li);
        lista.append(li);
      }
      // Se une a una lista igual que tenga justo encima o debajo (la numeración sigue)
      const igual = (x) => x && x.tagName === tag && x.className === lista.className;
      if (igual(lista.previousElementSibling)) { const prev = lista.previousElementSibling; prev.append(...lista.children); lista.remove(); lista = prev; }
      if (igual(lista.nextElementSibling)) { const sig = lista.nextElementSibling; lista.append(...sig.children); sig.remove(); }
    } else {
      const tag = quitar ? 'div' : tipo;
      planas = planas.map((p) => {
        if (p.tagName.toLowerCase() === tag) return p;
        const n = cambiarEtiqueta(p, tag);
        mapa.set(p, n);
        return n;
      });
    }
    // 3) El cursor (o la selección) vuelve a donde estaba
    try {
      const an = seguir(g[0]);
      const fn = seguir(g[2]);
      if (an?.isConnected && fn?.isConnected) sel.setBaseAndExtent(an, Math.min(g[1], an.length ?? an.childNodes.length), fn, Math.min(g[3], fn.length ?? fn.childNodes.length));
      else caretEn(seguir(lineas[0]));
    } catch { /* nada */ }
    cambio();
  }

  /** Devuelve false si no se aplica (por ejemplo, negrita en un título, que ya lo es). */
  function formato(cmd) {
    asegurarCursor();
    const lineas = lineasSeleccionadas();
    if (cmd === 'bold' && lineas.length && lineas.every(esTitulo)) return false;
    document.execCommand(cmd, false);
    cambio();
    return true;
  }

  function estado() {
    const r = { bold: false, italic: false, underline: false, strikeThrough: false, tipo: null, titulo: false };
    const sel = getSelection();
    if (!sel.rangeCount || !area.contains(sel.anchorNode)) return r;
    for (const k of ['bold', 'italic', 'underline', 'strikeThrough']) {
      try { r[k] = document.queryCommandState(k); } catch { /* no soportado */ }
    }
    const l = lineaDe(sel.anchorNode, sel.anchorOffset);
    if (l) { r.tipo = tipoDeLinea(l); r.titulo = esTitulo(l); }
    if (r.titulo) r.bold = false;                                    // el título ya va en negrita por su estilo
    return r;
  }

  /** Pone contenido en el área (siempre pasa antes por limpiarHtml: solo las etiquetas de arriba, sin atributos raros). */
  function poner(html) {
    area.innerHTML = limpiarHtml(html);
    if (!area.firstElementChild) area.replaceChildren(Object.assign(document.createElement('div'), { innerHTML: '<br>' }));
    marcarVacia();
  }
  /** Pone texto plano, una línea por renglón. */
  function ponerTexto(texto) {
    area.replaceChildren(...String(texto ?? '').split(/\r?\n/).map((linea) => {
      const d = document.createElement('div');
      if (linea) d.textContent = linea; else d.append(br());          // textContent: nunca HTML
      return d;
    }));
    marcarVacia();
  }

  return { estilo, formato, estado, poner, ponerTexto, lineas: () => aLineas(area), cursorAlFinal: () => caretEn(area.lastElementChild ?? area, true) };
}
