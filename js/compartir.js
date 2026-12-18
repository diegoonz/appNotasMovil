// Lo que llega de fuera: el Atajo de iOS («Guardar en Notas») o el portapapeles.
//
//   ?destino=bandeja&texto=...&url=...                  guarda en Más → Pegar y guardar (lo normal)
//   ?destino=claude|compras|notas&texto=...&url=...     guarda directamente en esa sección
//   ?destino=...&pegar=imagen                           enseña el botón «Pegar imagen»
//   portapapeles que empieza por «appnotas:compras»     va directo a esa sección
//
// iOS solo deja leer el portapapeles tras un toque, por eso siempre hay un botón.
import { toast, hoja } from './ui.js';
import { irA } from './router.js';
import { reducir } from './imagenes.js';
import * as claude from './claude/datos.js';
import * as notas from './notas/datos.js';
import * as compras from './compras/datos.js';
import * as bandeja from './bandeja/datos.js';

const DESTINOS = { bandeja: 'Pegar y guardar', compras: 'Compras', notas: 'Notas', claude: 'Claude' };
const PREFIJO = /^\s*appnotas:(bandeja|claude|compras|notas)[ \t]*(?:\r?\n|$)/i;
/** Sección que se abre para ver lo guardado (la bandeja es la sección «pegar», dentro de Más). */
const seccionDe = (destino) => (destino === 'bandeja' ? 'pegar' : destino);

// Cualquier enlace puede traer ?destino=…: se guarda solo (es lo que hace cómodo el Atajo), pero con
// tope de tamaño y con «Deshacer» a la vista.
const MAX_ENLACE = 5000;

/** Guarda en la sección indicada. Devuelve cómo deshacerlo, o null si no había nada nuevo. */
async function guardarEn(destino, { texto = '', url = '', imagen = null }) {
  const enlace = url ? claude.urlSegura(url) : null;
  const junto = [texto.trim(), enlace && !texto.includes(url) ? enlace : ''].filter(Boolean).join('\n');
  if (!junto && !imagen) return null;
  if (destino === 'bandeja') { const x = await bandeja.crear({ texto: junto, adjunto: imagen ? { imagen } : null }); return () => bandeja.quitar(x.id); }
  if (destino === 'claude') { const x = await claude.crear({ texto: junto, imagen }); return () => claude.quitar(x.id); }
  if (destino === 'notas') { const x = await notas.crear(junto || 'Foto', imagen); return () => notas.quitar(x.id); }
  if (imagen) { const x = await compras.crear(compras.dividir(junto).join(' ') || 'Foto', imagen); return () => compras.quitar(x.id); }
  const { pendientes } = await compras.listarTodo();
  const ya = new Set(pendientes.map((c) => c.texto.toLocaleLowerCase('es')));
  const creados = [];
  for (const t of compras.dividir(junto)) {
    if (ya.has(t.toLocaleLowerCase('es'))) continue;
    ya.add(t.toLocaleLowerCase('es'));
    creados.push((await compras.crear(t)).id);
  }
  return creados.length ? async () => { for (const id of creados) await compras.quitar(id); } : null;
}

function avisar(destino, deshacer) {
  if (!deshacer) { toast('Ya estaba en la lista'); return; }
  toast(`Guardado en ${DESTINOS[destino]}`, { texto: 'Deshacer', fn: async () => { await deshacer(); irA(seccionDe(destino)); } });
}

async function leerPortapapeles() {
  let texto = '';
  if (navigator.clipboard.read) {
    for (const item of await navigator.clipboard.read()) {
      const tipo = item.types.find((t) => t.startsWith('image/'));
      if (tipo) return { texto: '', imagen: await reducir(await item.getType(tipo)) };
      if (item.types.includes('text/plain')) texto = await (await item.getType('text/plain')).text();
    }
  } else texto = await navigator.clipboard.readText();
  return { texto, imagen: null };
}

async function guardarYEnsenar(destino, datos) {
  try {
    const deshacer = await guardarEn(destino, datos);
    irA(seccionDe(destino));
    avisar(destino, deshacer);
  } catch (e) {
    console.error(e);
    toast('No se pudo guardar');
  }
}

/** Botón «Pegar». Sin `destino` (y sin prefijo en lo copiado) pregunta dónde guardarlo. */
export async function pegarYGuardar(destino) {
  let datos;
  try { datos = await leerPortapapeles(); } catch (e) { console.warn(e); toast('No se pudo leer el portapapeles'); return; }
  const m = datos.texto.match(PREFIJO);
  if (m) { destino = m[1].toLowerCase(); datos.texto = datos.texto.slice(m[0].length); }
  if (!datos.texto.trim() && !datos.imagen) { toast('El portapapeles está vacío'); return; }
  if (destino) return guardarYEnsenar(destino, datos);
  hoja('¿Dónde lo guardo?', Object.entries(DESTINOS).map(([id, nombre]) => ({ texto: nombre, fn: () => guardarYEnsenar(id, datos) })));
}

function avisoPegarImagen(destino, texto, url) {
  const aviso = document.createElement('div');
  aviso.className = 'pegar-aviso';
  const pegar = document.createElement('button');
  pegar.type = 'button';
  pegar.textContent = `Pegar imagen en ${DESTINOS[destino]}`;
  const cancelar = document.createElement('button');
  cancelar.type = 'button';
  cancelar.textContent = 'Cancelar';
  cancelar.addEventListener('click', () => aviso.remove());
  pegar.addEventListener('click', async () => {
    try {
      const { imagen } = await leerPortapapeles();
      if (!imagen) { toast('No hay ninguna imagen copiada'); return; }
      aviso.remove();
      await guardarYEnsenar(destino, { texto, url, imagen });
    } catch (e) { console.warn(e); toast('No se pudo leer el portapapeles'); }
  });
  aviso.append(pegar, cancelar);
  document.body.append(aviso);
}

/** Atiende los parámetros de la URL al abrir la app. Se llama antes de arrancar el router. */
export async function atenderEnlace() {
  const p = new URLSearchParams(location.search);
  const destino = p.get('destino');
  if (!Object.hasOwn(DESTINOS, destino ?? '')) return;
  const texto = (p.get('texto') ?? '').slice(0, MAX_ENLACE);
  const url = (p.get('url') ?? '').slice(0, MAX_ENLACE);
  // Se limpia la URL ANTES de guardar: si la app se recarga, no se guarda dos veces
  history.replaceState(null, '', `${location.pathname}#${seccionDe(destino)}`);
  if (p.get('pegar') === 'imagen') { avisoPegarImagen(destino, texto, url); return; }
  const deshacer = await guardarEn(destino, { texto, url });
  if (deshacer || (destino === 'compras' && texto.trim())) avisar(destino, deshacer);   // repetido: se avisa
}
