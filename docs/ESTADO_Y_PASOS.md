# Estado y pasos · appNotasMovil

## Estado (16-12-2026)
- CACHE_VERSION 35: se puede adjuntar una foto o un archivo (hasta 15 MB) en Agenda, Compras, Notas, Claude, Recordatorios y Perris, con el clip o pegando. La copia de seguridad los incluye. Antes de migrar la BD se hace un respaldo interno.

## Estado anterior (14-12-2026)
- Publicada la `CACHE_VERSION` 33. Hechas las 4 tareas: sección Claude y compartir hacia la app, Importar,
  Contraseñas y Copia, avisos propios (VPS, `/opt/avisos`) y depuración (15 fallos corregidos).

## En curso
- Sincronización automática iPhone ⇄ portátil: plan en `docs/PLAN_SINCRONIZACION.md` (sin cifrado propio, en el servidor de avisos). Fase 1 por empezar.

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

