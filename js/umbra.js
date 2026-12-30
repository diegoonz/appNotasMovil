// Umbra, la mascota: pixel art de 16 × 15 dibujado con cuadrados nítidos (nunca se estira ni se gira).
// Colores 1–6 en css/variables.css (--umbra-N); el punto es transparente.
const REJILLA = `
......3333......
....33111133....
...3111111113...
..311111111113..
..311222222113..
.31122222222113.
.31124422442113.
.31124522452113.
.31122222222113.
.31112266221113.
.31111222211113.
3111111111111113
3111111111111113
3113111331113113
.33.333..333.33.`.trim().split('\n');

export function umbra() {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 16 15');
  svg.setAttribute('shape-rendering', 'crispEdges');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'Umbra');
  svg.classList.add('umbra');
  REJILLA.forEach((fila, y) => {
    for (let x = 0; x < fila.length;) {              // un rectángulo por cada tira del mismo color
      const c = fila[x];
      let n = 1;
      while (fila[x + n] === c) n++;
      if (c !== '.') {
        const r = document.createElementNS(NS, 'rect');
        for (const [k, v] of Object.entries({ x, y, width: n, height: 1 })) r.setAttribute(k, v);
        r.style.fill = `var(--umbra-${c})`;
        svg.append(r);
      }
      x += n;
    }
  });
  return svg;
}
