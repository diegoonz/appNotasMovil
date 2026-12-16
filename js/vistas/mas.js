// Sección MÁS: accesos al resto de la app.
import { cabecera } from '../ui.js';
import { iconos } from '../icons.js';
import { irA } from '../router.js';
import { pegarYGuardar } from '../compartir.js';

export default {
  id: 'mas',
  titulo: 'Más',
  icono: 'menu',
  montar(el) {
    const zona = document.createElement('div');
    zona.className = 'scroll';
    const lista = document.createElement('div');
    lista.className = 'mas-lista';

    const fila = (id, icono, titulo, sub, fn) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.acceso = id;
      b.innerHTML = `${iconos[icono]}<span><strong>${titulo}</strong><small>${sub}</small></span>${iconos.derecha}`;
      b.addEventListener('click', fn);
      return b;
    };

    lista.append(
      fila('recordatorios', 'recordatorios', 'Recordatorios', 'Cosas que te tienen que avisar', () => irA('recordatorios')),
      fila('perris', 'perris', 'Perris', 'Lo que debes y lo que te deben', () => irA('perris')),
      fila('importar', 'importar', 'Importar', 'WhatsApp, Recordatorios, Perris y notas', () => irA('importar')),
      fila('claves', 'claves', 'Contraseñas', 'Cifradas, con contraseña maestra', () => irA('claves')),
      fila('sincronizacion', 'sync', 'Sincronización', 'Los mismos datos en el iPhone y el portátil', () => irA('sincronizacion')),
      fila('copia', 'copia', 'Copia de seguridad', 'Exportar e importar todo', () => irA('copia')),
      fila('pegar', 'pegar', 'Pegar y guardar', 'Lo que hayas copiado, a la sección que elijas', () => pegarYGuardar()),
    );
    zona.append(lista);
    el.append(cabecera({ icono: 'menu', titulo: 'Más', sub: 'Todo lo demás' }), zona);
  },
};
