// Tema, letra y formato de fichas (Más → Estilo). Se guarda en el móvil, no se sincroniza.
// Va como script normal en el <head>: se aplica ANTES de pintar, para que no haya un destello con otro tema.
//   tema: 'auto' (Lila de día y Noche Umbra de noche, según el iPhone) | 'lila' | 'noche' | 'amarillo'
//   letra: 'redonda' | 'pixel' | 'libro'      fichas: 'tarjetas' | 'lista'
(() => {
  const CLAVE = 'estilo';
  const OPCIONES = {
    tema: ['auto', 'lila', 'noche', 'amarillo'],
    letra: ['redonda', 'pixel', 'libro'],
    fichas: ['tarjetas', 'lista'],
  };
  const oscuro = matchMedia('(prefers-color-scheme: dark)');
  const raiz = document.documentElement;

  function leer() {
    let g = {};
    try { g = JSON.parse(localStorage.getItem(CLAVE)) ?? {}; } catch { /* sin guardar o dato roto */ }
    return Object.fromEntries(Object.entries(OPCIONES).map(([k, v]) => [k, v.includes(g[k]) ? g[k] : v[0]]));
  }
  function aplicar() {
    const e = leer();
    raiz.dataset.tema = e.tema === 'auto' ? (oscuro.matches ? 'noche' : 'lila') : e.tema;
    raiz.dataset.letra = e.letra;
    raiz.dataset.fichas = e.fichas;
    // La barra de la hora del iPhone toma el color de la cabecera
    const color = getComputedStyle(raiz).getPropertyValue('--cab-fondo').trim();
    if (color) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
  }
  function guardar(cambios) {
    try { localStorage.setItem(CLAVE, JSON.stringify({ ...leer(), ...cambios })); } catch { /* modo privado */ }
    aplicar();
  }
  oscuro.addEventListener('change', aplicar);
  addEventListener('load', aplicar);
  aplicar();
  window.estiloApp = { leer, guardar };
})();
