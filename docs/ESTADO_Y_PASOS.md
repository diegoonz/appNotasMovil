# Estado y pasos · appNotasMovil

## Estado (31-12-2026, CACHE_VERSION 49)
- Diseño de la bóveda: tres temas (Lila, Noche Umbra y Blanco y amarillo; en automático, Noche de 22:00 a 7:00), letras propias, títulos sobre
  etiqueta, casillas redondas, Umbra. Se elige en Más → Estilo.
- Barra: Inicio, Agenda, Notas, Compras, Claude y Más. La Agenda se abre en «Hoy». Perris y Galería están en Más.
- Agenda: ya no se pierde la «H»; «14», «14h», «14 ->»; los pasos (1, 2, I, ii) van tras la última hora, también si se
  escriben después; «Para hacer» solo tiene lo que no lleva hora ni número. Lo último editado, arriba.
- Varias fotos por registro en todas las secciones y «Añadir fotos o vídeos» en Galería (campo opcional `fotos`; sin migración).
- Sin fecha: las hojas repetidas se unen (las otras quedan guardadas con `fusionada`).
- Notas: deslizar para recargar. Obsidian: llevar y traer Markdown. JSON: gana el más reciente.
- Contraseñas: fuera del menú salvo que queden guardadas. No se ha borrado ninguna.
- Probado en Chromium a 390 px (`tests/`), actualizando desde la v43 con datos, y con el servidor de sincronización en local.

### Probar en el iPhone (v48)
- [ ] Abrir dos veces: aparece Inicio con Umbra y siguen todos los datos.
- [ ] A partir de las 22:00 cambia a Noche Umbra (y a las 7:00 a Lila) y la hora de arriba se lee.
- [ ] Tres fotos seguidas en una tarea, en una nota y en Galería.
- [ ] Notas: tirar de la lista hacia abajo.
- [ ] Más → Obsidian: guardar el ZIP en Archivos, abrirlo, y traer un .md de la bóveda.
- [ ] Sincronizar iPhone y portátil (los dos en v48) y ver las fotos en ambos.

## Estado anterior (19-12-2026, CACHE_VERSION 43, subido a `origin/main`; servidor de sincronización desplegado en el VPS)
- CACHE_VERSION 43: Compras «Editar día» con tres desplegables que empiezan vacíos (ya no se pone hoy solo);
  Notas con formato como el iPhone (Aa: título, encabezado, subencabezado, cuerpo, N/K/S/T, listas y tareas) y
  arreglado lo de que todo se quedaba en negrita; Agenda con «+» y, debajo, «Sin fecha» (hoja tipo nota);
  guardado automático al editar en Agenda, Compras, Claude y Perris. Probado en WebKit y Edge (Playwright); falta el iPhone.
- CACHE_VERSION 42: el aviso de error de Sincronización muestra el detalle técnico (sin token). Falta probarlo en el PC y en el iPhone.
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
- [ ] (v43) Compras → Editar día: abrir, pulsar «Hecho» sin tocar nada → no debe guardar ningún día; elegir día y mes → se guarda.
- [ ] (v43) Notas: escribir título, Intro, varias líneas → solo el título en negrita. N sin seleccionar, escribir, Intro → la línea nueva sin negrita.
- [ ] (v43) Notas: Aa → estilos y listas; botón de tareas, tocar el círculo; cerrar y reabrir (el formato se conserva).
- [ ] (v43) Notas antiguas que quedaron en negrita: ··· → «Quitar negrita y demás formato».
- [ ] (v43) Agenda: botón «Sin fecha» bajo el «+», escribir, salir y volver; que el teclado salga al abrirla vacía.
- [ ] (v43) Guardado automático al editar un apunte, un artículo, un elemento de Claude y un movimiento de Perris.
- [ ] Cerrar y abrir la app (dos veces si sigue la versión antigua).
- [ ] Avisos: Más → Recordatorios → Activar avisos, y un recordatorio a 2 minutos con la app cerrada.
- [ ] Editar un recordatorio vencido y reprogramarlo.
- [ ] Que la barra inferior vuelva tras guardar con «Intro» y al cerrar formularios.
- [ ] Deslizar desde el borde izquierdo para volver.
- [ ] Que el aviso «Deshacer» no tape la caja, también con el teclado abierto.
- [ ] Atajos «Guardar en la app» y «Exportar recordatorios», foto en Compras, pegar imagen y exportar la copia.
- [ ] Modo avión: la app abre.
- [ ] Adjuntar una foto de la fototeca, una de la cámara y un PDF desde Archivos en cada sección; pegar una imagen copiada; abrir un PDF (hoja de compartir).

