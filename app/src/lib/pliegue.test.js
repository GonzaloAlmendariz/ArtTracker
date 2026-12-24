import test from 'node:test';
import assert from 'node:assert/strict';
import { cuadrosDePliegue, tramosDelPliegue } from './pliegue.js';

const pieza = (top, height, dentro = []) => { const el = { contains: (otro) => otro === el || dentro.includes(otro) }; return { el, top, height }; };

test('pliegue: las filas que se van se juntan en un tramo y lo anidado viaja con su contenedor', () => {
  const nieta = pieza(45, 10);
  const de = new Map([['t', pieza(0, 40)], ['a', pieza(40, 40, [nieta.el])], ['n', nieta], ['b', pieza(80, 20)], ['c', pieza(100, 40)], ['d', pieza(140, 30)]]);
  const a = new Map([['t', 1], ['c', 1]]);
  assert.deepEqual(tramosDelPliegue(de, a).map((t) => [t.arriba, t.abajo, t.piezas.length]), [[40, 100, 2], [140, 170, 1]]);
});

test('pliegue: cada fila sube lo mismo que el tramo y se recorta al llegar al título', () => {
  const cuadros = cuadrosDePliegue({ top: 60, height: 20 }, { arriba: 40, abajo: 120 });
  assert.deepEqual(cuadros.map((c) => c.offset), [0, 0.25, 0.5, 1]);
  assert.equal(cuadros[1].clipPath.startsWith('inset(0px'), true);
  assert.equal(cuadros[2].clipPath.startsWith('inset(20px'), true);
  assert.equal(cuadros.at(-1).transform, 'translateY(-80px)');
});
