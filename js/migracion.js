// Migración única: la sección Claude se retiró en favor de Compras. Para no perder nada, sus
// mensajes se juntan en UNA nota ("Claude (archivo)") y el almacén antiguo queda intacto en la BD.
import { listar } from './db.js';
import * as notas from './notas/datos.js';

const MARCA = 'migracionClaudeANotas';

export async function migrarClaude() {
  try {
    if (localStorage.getItem(MARCA)) return;
    const mensajes = (await listar('claude')).sort((a, b) => a.creado - b.creado || a.id - b.id);
    if (mensajes.length) {
      const fecha = (t) => new Date(t).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
      const cuerpo = mensajes.map((m) => `${fecha(m.creado)}${m.fijado ? ' (fijado)' : ''}\n${m.texto}`).join('\n\n');
      await notas.crear(`Claude (archivo)\n\n${cuerpo}`);
    }
    localStorage.setItem(MARCA, '1');
  } catch (e) {
    console.warn('No se pudo pasar Claude a Notas', e);        // si falla, se reintenta en el próximo arranque
  }
}
