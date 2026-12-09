// Componente de chat estilo WhatsApp, compartido por Agenda y Claude.
// PASO 1: solo maqueta. Lo que se escribe aparece como burbuja pero NO se guarda
// (al recargar desaparece). En el Paso 2 se conectará a IndexedDB.
import { iconos } from './icons.js';
import { cabecera, horaAhora } from './ui.js';

/**
 * @param {HTMLElement} contenedor  pantalla donde se pinta el chat
 * @param {object} opciones
 *   icono, titulo, sub  -> cabecera
 *   placeholder         -> texto de la caja
 *   demo                -> [{ de: 'mia'|'otra', texto, hora }] burbujas de ejemplo
 */
export function montarChat(contenedor, { icono, titulo, sub, placeholder, demo = [] }) {
  contenedor.appendChild(cabecera({ icono, titulo, sub }));

  const zona = document.createElement('div');
  zona.className = 'chat-mensajes';
  zona.innerHTML = '<div class="chat-dia">Hoy</div>';
  contenedor.appendChild(zona);

  const caja = document.createElement('form');
  caja.className = 'chat-caja';
  caja.innerHTML = `
    <textarea rows="1" enterkeyhint="enter" autocapitalize="sentences" aria-label="Escribe un mensaje"></textarea>
    <button class="enviar" type="submit" aria-label="Enviar" disabled>${iconos.enviar}</button>`;
  contenedor.appendChild(caja);

  const texto = caja.querySelector('textarea');
  texto.placeholder = placeholder;
  const boton = caja.querySelector('.enviar');

  function anadir({ de, texto: t, hora }) {
    const b = document.createElement('div');
    b.className = `burbuja ${de}`;
    const marca = de === 'mia' ? iconos.doble : '';
    const contenido = document.createElement('span');
    contenido.className = 'texto';
    contenido.textContent = t;                 // textContent: nunca se interpreta como HTML
    const h = document.createElement('span');
    h.className = 'hora';
    h.innerHTML = `${hora}${marca}`;
    b.append(contenido, h);
    zona.appendChild(b);
    zona.scrollTop = zona.scrollHeight;
  }

  function ajustarAlto() {
    texto.style.height = 'auto';
    texto.style.height = Math.min(texto.scrollHeight, 132) + 'px';
    boton.disabled = texto.value.trim() === '';
  }

  texto.addEventListener('input', ajustarAlto);
  caja.addEventListener('submit', (e) => {
    e.preventDefault();
    const t = texto.value.trim();
    if (!t) return;
    anadir({ de: 'mia', texto: t, hora: horaAhora() });
    texto.value = '';
    ajustarAlto();
    texto.focus();                             // el teclado se queda abierto, como en WhatsApp
  });

  demo.forEach(anadir);

  // Al mostrar la pantalla, baja al último mensaje
  return { alMostrar: () => { zona.scrollTop = zona.scrollHeight; } };
}
