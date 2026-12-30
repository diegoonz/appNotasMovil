// Contraste de los tres temas (WCAG): todo el texto debe pasar de 4,5:1, y ningún color puede estar escrito
// fuera de css/variables.css. Ejecutar:  node tests/contraste.mjs
import { readFileSync, readdirSync } from 'node:fs';
const css = readFileSync(new URL('../css/variables.css', import.meta.url), 'utf8');
const bloque = (tema) => css.match(new RegExp(`\\[data-tema="${tema}"\\] \\{([\\s\\S]*?)\\n\\}`))[1];
const leer = (t) => Object.fromEntries([...t.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
const base = leer(bloque('lila'));
const lum = (h) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const PARES = [
  ...['fondo', 'panel', 'cabecera'].flatMap((f) => ['texto', 'texto-2', 'acento', 'rosa', 'ok', 'peligro'].map((t) => [t, f])),
  ['sobre-acento', 'acento'], ['acento-2', 'acento-suave'], ['texto', 'acento-suave'], ['texto-2', 'acento-suave'], ['acento', 'acento-suave'],
  ['etiqueta-texto', 'etiqueta'], ['cab-texto', 'cab-fondo'], ['cab-texto-2', 'cab-fondo'], ['texto', 'rosa-suave'], ['sobre-rosa', 'rosa'], ['rosa', 'rosa-suave'],
  ['ok', 'ok-suave'], ['sobre-ok', 'ok'], ['sobre-peligro', 'peligro'], ['hecho-texto', 'hecho-fondo'], ['hecho-texto', 'panel'],
  ['nav-texto', 'nav-fondo'], ['nav-activo', 'nav-activo-fondo'], ['nav-activo-fondo', 'nav-fondo'],
];
let fallos = 0;
for (const tema of ['lila', 'noche', 'amarillo']) {
  const v = { ...base, ...leer(bloque(tema)) };
  const color = (k) => (v[k].startsWith('var(') ? color(v[k].slice(6, -1)) : v[k]);
  let peor = [99];
  for (const [t, f] of PARES) {
    const [a, b] = [lum(color(t)), lum(color(f))].sort((x, y) => y - x);
    const c = (a + 0.05) / (b + 0.05);
    if (c < peor[0]) peor = [c, t, f];
    if (c < 4.5) { fallos++; console.log(`✘ ${tema}: ${t} sobre ${f} = ${c.toFixed(2)}`); }
  }
  console.log(`${tema}: el peor es ${peor[1]} sobre ${peor[2]}, ${peor[0].toFixed(2)}:1`);
}
for (const f of readdirSync(new URL('../css/', import.meta.url))) {
  if (f === 'variables.css') continue;
  const malos = readFileSync(new URL(`../css/${f}`, import.meta.url), 'utf8').match(/#[0-9a-f]{3,8}\b(?=[\s;,)])|rgba?\(/gi) ?? [];
  if (malos.length) { fallos++; console.log(`✘ ${f}: colores escritos a mano: ${malos.join(' ')}`); }
}
if (fallos) { console.log(`${fallos} fallos`); process.exit(1); }
console.log('Todo por encima de 4,5:1 y sin colores fuera de variables.css');
