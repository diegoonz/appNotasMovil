// Pruebas del analizador de la Agenda. Ejecutar:  node tests/analizar.test.mjs
import assert from 'node:assert/strict';
import { analizar } from '../js/agenda/analizar.js';

const una = (t) => analizar(t)[0];
let n = 0;
const ok = (nombre, f) => { f(); n++; console.log('✔', nombre); };

ok('La «H» de «Hacer» no se pierde tras un rango', () => {
  const a = una('15,30-17 Hacer interfaces');
  assert.equal(a.tipo, 'hora'); assert.equal(a.hora, '15:30 – 17:00'); assert.equal(a.texto, 'Hacer interfaces');
});
ok('«Hacer» al principio de línea sigue siendo una tarea suelta', () => {
  const a = una('Hacer la compra'); assert.equal(a.tipo, 'suelta'); assert.equal(a.texto, 'Hacer la compra');
});
ok('Hora suelta + «Hablar»', () => { assert.equal(una('11,30 Hablar con Ana').texto, 'Hablar con Ana'); });
ok('Rango + minúscula', () => { assert.equal(una('9-10 hablar').texto, 'hablar'); });
ok('La h de «17h» sigue valiendo', () => {
  const a = una('15,30-17h Hacer interfaces'); assert.equal(a.hora, '15:30 – 17:00'); assert.equal(a.texto, 'Hacer interfaces');
  assert.equal(una('17h pelu').hora, '17:00');
  assert.equal(una('10,15 h cita').hora, '10:15');
});
ok('Formatos de hora: 14h, 14, 14 ->', () => {
  assert.equal(una('14h comer').hora, '14:00');
  assert.equal(una('14 comer').hora, '14:00');
  assert.equal(una('14 -> comer').hora, '14:00');
  assert.equal(una('17 peluquero').texto, 'peluquero');
  assert.equal(una('8-14h').tipo, 'suelta');   // sin texto no hay tarea (se conserva el comportamiento anterior)
});
ok('Cantidades no son horas', () => {
  assert.equal(una('3 bots').tipo, 'suelta');
  assert.equal(una('20 minutos de estiramientos').tipo, 'suelta');
});
ok('Pasos con número o romanos van tras la última hora', () => {
  const r = analizar('22,30 -> En casa Saray:\n1) Terminar Agentes\n2) Terminar IA Pokémon\nII) otro\ni) mas');
  assert.deepEqual(r.map((x) => x.tipo), ['hora', 'hora', 'hora', 'hora', 'hora']);
  assert.deepEqual(r.map((x) => x.hora), Array(5).fill('22:30'));
  assert.deepEqual(r.map((x) => x.paso), [undefined, '1)', '2)', 'II)', 'i)']);
  assert.equal(r[1].texto, 'Terminar Agentes');
});
ok('Un paso con su propia hora la conserva', () => {
  const r = analizar('10 clase\n1) 12-13 comer'); assert.equal(r[1].hora, '12:00 – 13:00'); assert.equal(r[1].texto, 'comer');
});
ok('Paso sin hora previa: queda sin hora pero no va a «Para hacer»', () => {
  const r = analizar('1) Terminar DIN'); assert.equal(r[0].tipo, 'hora'); assert.equal(r[0].hora, '');
});
ok('Solo lo que no tiene indicador va a «Para hacer»', () => {
  const r = analizar('-Natación\n17 peluquero\nchaleco\n1) paso');
  assert.deepEqual(r.map((x) => x.tipo), ['suelta', 'hora', 'suelta', 'hora']);
});
ok('Decimales y listas no se rompen', () => {
  assert.equal(una('1.5 kg de arroz').tipo, 'suelta');
  const l = una('Lista de tareas:\n1) uno\n2) dos'); assert.equal(l.tipo, 'lista'); assert.equal(l.items.length, 2);
});
ok('Hora entre paréntesis con «Hacer»', () => {
  const a = una('Jugar con Luca (12-12,30)'); assert.equal(a.hora, '12:00 – 12:30');
});
ok('Más formas de numerar: «1-», «II», «ii», 1 2 3 seguidos', () => {
  const r = analizar('18 -> casa\n1- uno\nII dos\nii tres\nIII. cuatro');
  assert.deepEqual(r.map((x) => x.tipo), Array(5).fill('hora'));
  assert.deepEqual(r.slice(1).map((x) => x.texto), ['uno', 'dos', 'tres', 'cuatro']);
  assert.deepEqual(analizar('18 -> casa\n1 Terminar DIN\n2 Terminar AD\n3 Cenar').map((x) => x.hora), Array(4).fill('18:00'));
});
ok('Palabras que parecen romanos no lo son', () => {
  for (const t of ['x la noche Saray', 'mi madre', 'di algo', 'vi una peli', '3 bots', 'mil cosas', 'mix) raro']) assert.equal(una(t).tipo, 'suelta', t);
});
ok('Pasos escritos después heredan la última hora del día', () => {
  assert.equal(analizar('1) algo', '22:30')[0].hora, '22:30');
});
ok('«10 - 11 clase» sigue siendo un rango, no un paso', () => {
  assert.equal(una('10 - 11 clase').hora, '10:00 – 11:00');
  assert.equal(una('1-2 siesta').hora, '01:00 – 02:00');
  assert.equal(una('10- clase').hora, '10:00');
});
console.log(`\n${n} pruebas correctas`);
