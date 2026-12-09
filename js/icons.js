// Iconos SVG de trazo (24x24) que heredan el color del texto (currentColor)
const svg = (cuerpo) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${cuerpo}</svg>`;

export const iconos = {
  agenda: svg('<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="M8 14.5h2M13 14.5h3M8 17.5h5"/>'),
  claude: svg('<path d="M12 3v4.5M12 16.5V21M3 12h4.5M16.5 12H21M5.6 5.6l3.2 3.2M15.2 15.2l3.2 3.2M18.4 5.6l-3.2 3.2M8.8 15.2l-3.2 3.2"/>'),
  notas: svg('<path d="M6 3.5h9l4 4V19a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19V5A1.5 1.5 0 0 1 6.5 3.5z" transform="translate(0 0)"/><path d="M15 3.5V8h4.5M8.5 12.5h7M8.5 16h5"/>'),
  recordatorios: svg('<path d="M6 17.5V11a6 6 0 1 1 12 0v6.5l1.5 1.5h-15z"/><path d="M10 21.5h4"/>'),
  perris: svg('<circle cx="12" cy="12" r="8.5"/><path d="M14.8 9.2a3.4 3.4 0 0 0-2.8-1.2c-1.7 0-3 .9-3 2.3 0 3 6 1.6 6 4.5 0 1.4-1.3 2.4-3.1 2.4a3.700 3.700 0 0 1-3.100-1.400M7.500 12h5.500"/>'),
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
