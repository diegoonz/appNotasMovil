# Estado y pasos · appNotasMovil

## Estado (18-12-2026, CACHE_VERSION 41, subido a `origin/main`; servidor de sincronización desplegado en el VPS)
- CACHE_VERSION 41: «Editar día» de Compras: el calendario ya no tapa la fila, no se reconstruye mientras está abierto y no guarda si la fecha no cambia. Falta probarlo en iPhone.
- Agenda por tipos (`js/agenda/analizar.js`): hora (rojo, arriba), sueltas (recuadro ámbar) y «Lista de tareas:» (botón verde azulado). Lo hecho, gris sin tick.
- Menú de Más arriba a la derecha: Pegar y guardar, Sincronización, Copia de seguridad, Contraseña. Barra: Agenda, Compras, Notas, Perris, Claude, Recordatorios.
- Pegar y guardar (`bandeja`, BD v7): lo compartido llega aquí; «Copiar» enciende la barra morada «Pegar».
- Adjuntos: fotos y vídeos de la galería (hasta 60 MB; el servidor de sincronización admite 64 MB por archivo tras desplegar `sync.js`).
- Recordatorios: sin código de activación ni avisos propios; los avisa Recordatorios de Apple.
- Compras: Editar día y papelera; Notas: negrita, subrayado y título automático; Perris: formulario a pantalla completa con iconos.
- Servidor de sincronización: `servidor/sync.js` ya está en `/opt/avisos` del VPS (idéntico al repo, rutas `/sync/…` responden con token). Pendiente: probar en iPhone y en el PC.

## Estado anterior (16-12-2026)
- CACHE_VERSION 35: se puede adjuntar una foto o un archivo (hasta 15 MB) en Agenda, Compras, Notas, Claude, Recordatorios y Perris, con el clip o pegando. La copia de seguridad los incluye. Antes de migrar la BD se hace un respaldo interno.

## Estado anterior (14-12-2026)
- Publicada la `CACHE_VERSION` 33. Hechas las 4 tareas: sección Claude y compartir hacia la app, Importar,
  Contraseñas y Copia, avisos propios (VPS, `/opt/avisos`) y depuración (15 fallos corregidos).

## Sincronización (16-12-2026, CACHE_VERSION 36)
- Hechas las fases 1-3 y la prueba local con dos orígenes (migración v5→v6, subir y bajar, foto, editar, borrar, conflicto, contraseñas).
- [ ] Desplegar `servidor/sync.js` en el VPS (ver README → Avisos, línea `scp`), con permiso de Diego.
- [ ] iPhone: exportar copia → Más → Sincronización → código de los avisos.
- [ ] Portátil: instalar desde Edge → Más → Sincronización → mismo código. Comprobar que aparece todo.

## Probar en el iPhone
- [ ] Cerrar y abrir la app (dos veces si sigue la versión antigua).
- [ ] Avisos: Más → Recordatorios → Activar avisos, y un recordatorio a 2 minutos con la app cerrada.
- [ ] Editar un recordatorio vencido y reprogramarlo.
- [ ] Que la barra inferior vuelva tras guardar con «Intro» y al cerrar formularios.
- [ ] Deslizar desde el borde izquierdo para volver.
- [ ] Que el aviso «Deshacer» no tape la caja, también con el teclado abierto.
- [ ] Atajos «Guardar en la app» y «Exportar recordatorios», foto en Compras, pegar imagen y exportar la copia.
- [ ] Modo avión: la app abre.
- [ ] Adjuntar una foto de la fototeca, una de la cámara y un PDF desde Archivos en cada sección; pegar una imagen copiada; abrir un PDF (hoja de compartir).

