// Tema, letra y formato de fichas (Más → Estilo). Se guarda en el móvil, no se sincroniza.
// Va como script normal en el <head>: se aplica ANTES de pintar, para que no haya un destello con otro tema.
//   tema: 'auto' (por hora: Noche Umbra de 22:00 a 7:00 y Lila el resto, tenga el iPhone el modo que tenga) | 'lila' | 'noche' | 'amarillo'
//   letra: 'redonda' | 'pixel' | 'libro'      fichas: 'tarjetas' | 'lista'
(() => {
  const CLAVE = 'estilo';
  const OPCIONES = {
    tema: ['auto', 'lila', 'noche', 'amarillo'],
    letra: ['redonda', 'pixel', 'libro'],
    fichas: ['tarjetas', 'lista'],
  };
  const NOCHE_DESDE = 22;                                  // horas del reloj del dispositivo
  const NOCHE_HASTA = 7;
  const esDeNoche = () => { const h = new Date().getHours(); return h >= NOCHE_DESDE || h < NOCHE_HASTA; };
  const raiz = document.documentElement;

  function leer() {
    let g = {};
    try { g = JSON.parse(localStorage.getItem(CLAVE)) ?? {}; } catch { /* sin guardar o dato roto */ }
    return Object.fromEntries(Object.entries(OPCIONES).map(([k, v]) => [k, v.includes(g[k]) ? g[k] : v[0]]));
  }
  function aplicar() {
    const e = leer();
    raiz.dataset.tema = e.tema === 'auto' ? (esDeNoche() ? 'noche' : 'lila') : e.tema;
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
  // A las 22:00 y a las 7:00 cambia solo: con la app abierta se mira cada 30 s y, al volver a ella, en el momento
  // (iOS para los relojes de la app mientras está en segundo plano)
  const alDia = () => { if (leer().tema === 'auto' && raiz.dataset.tema !== (esDeNoche() ? 'noche' : 'lila')) aplicar(); };
  setInterval(alDia, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) alDia(); });
  addEventListener('pageshow', alDia);
  addEventListener('load', aplicar);
  aplicar();
  window.estiloApp = { leer, guardar };
})();
