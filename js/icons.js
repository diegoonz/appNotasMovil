// Iconos SVG de trazo (24x24) que heredan el color del texto (currentColor)
const svg = (cuerpo) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${cuerpo}</svg>`;

export const iconos = {
  sync: svg('<path d="M19.5 9A8 8 0 0 0 5 7.5M4.5 15A8 8 0 0 0 19 16.5"/><path d="M5 3.5v4h4M19 20.5v-4h-4"/>'),
  agenda: svg('<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="M8 14.5h2M13 14.5h3M8 17.5h5"/>'),
  compras: svg('<path d="M3 4h2.5l2.2 10.500h9.600L19.500 8H6.300"/><circle cx="9" cy="19" r="1.400"/><circle cx="17" cy="19" r="1.400"/>'),
  notas: svg('<path d="M6 3.5h9l4 4V19a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19V5A1.5 1.5 0 0 1 6.5 3.5z" transform="translate(0 0)"/><path d="M15 3.5V8h4.5M8.5 12.5h7M8.5 16h5"/>'),
  recordatorios: svg('<path d="M6 17.5V11a6 6 0 1 1 12 0v6.5l1.5 1.5h-15z"/><path d="M10 21.5h4"/>'),
  perris: svg('<circle cx="12" cy="12" r="8.5"/><path d="M14.8 9.2a3.4 3.4 0 0 0-2.8-1.2c-1.7 0-3 .9-3 2.3 0 3 6 1.6 6 4.5 0 1.4-1.3 2.4-3.1 2.4a3.700 3.700 0 0 1-3.100-1.400M7.500 12h5.500"/>'),
  claude: svg('<path d="M12 3.5l1.9 5.1 5.1 1.9-5.1 1.9L12 17.5l-1.9-5.1L5 10.5l5.1-1.9z"/><path d="M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>'),
  menu: svg('<rect x="4" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8"/>'),
  galeria: svg('<rect x="3.5" y="4.5" width="17" height="15" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="m4 17 5-4.5 3.5 3 2.5-2 5 4.5"/>'),
  papelera: svg('<path d="M4.5 6.5h15M9.5 6.5V4.5h5v2M6.5 6.5l1 13h9l1-13"/><path d="M10 10.5v6M14 10.5v6"/>'),
  video: svg('<rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3"/>'),
  clip: svg('<path d="m20 11.5-7.8 7.8a5 5 0 0 1-7.1-7.1l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4l7.8-7.8"/>'),
  pegar: svg('<rect x="5" y="5" width="14" height="16" rx="2.5"/><path d="M9 5V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1M9 11h6M9 15h4"/>'),
  importar: svg('<path d="M12 3.5v11m0 0-4-4m4 4 4-4M4.5 15v3.5a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V15"/>'),
  claves: svg('<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5M12 14.5v2.5"/>'),
  copia: svg('<path d="M7 18.5a4.5 4.5 0 0 1-.6-9 6 6 0 0 1 11.500 1.3 3.9 3.9 0 0 1-.6 7.700"/><path d="M12 20.5v-8m0 0-3 3m3-3 3 3"/>'),
  enviar: svg('<path d="M4 12 20 4l-4.500 16-3.500-6.500z"/><path d="M12 13.500 20 4"/>'),
  check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.500 4.500L19 7.500"/></svg>`,
  izquierda: svg('<path d="m15 5-7 7 7 7"/>'),
  derecha: svg('<path d="m9 5 7 7-7 7"/>'),
  reloj: svg('<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500V12l3 2"/>'),
  cerrar: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
  chincheta: svg('<path d="M9 3.500h6l-1 6 3 3.500H7l3-3.500z"/><path d="M12 13v7.500"/>'),
  puntos: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5.500" cy="12" r="1.800"/><circle cx="12" cy="12" r="1.800"/><circle cx="18.500" cy="12" r="1.800"/></svg>`,
  buscar: svg('<circle cx="10.500" cy="10.500" r="6.500"/><path d="m15.500 15.500 5 5"/>'),
  mas: svg('<path d="M12 5v14M5 12h14"/>'),
  doble: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m2.5 12.500 4 4L14 8.500M10 16l.7.7L18.500 8.500M21.500 8.500l-8 8"/></svg>`,
};
