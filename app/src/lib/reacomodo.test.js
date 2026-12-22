import test from 'node:test';
import assert from 'node:assert/strict';
import { planDeReacomodo } from './reacomodo.js';

const el = (parentElement = null) => ({ parentElement });
const caja = (e, top, height = 40, left = 0) => ({ el: e, top, left, height });

test('al salir una fila, las de abajo se deslizan desde donde estaban', () => {
  const [b, c] = [el(), el()];
  const plan = planDeReacomodo(
    new Map([['a', caja(el(), 0)], ['b', caja(b, 40)], ['c', caja(c, 80)]]),
    new Map([['b', caja(b, 0)], ['c', caja(c, 40)]]),
  );
  assert.deepEqual(plan, [{ el: b, x: 0, y: 40 }, { el: c, x: 0, y: 40 }]);
});

test('lo que no cambia de lugar no se anima', () => {
  const a = el();
  assert.deepEqual(planDeReacomodo(new Map([['a', caja(a, 10)]]), new Map([['a', caja(a, 10)]])), []);
});

test('una pieza dentro de otra descuenta lo que ya la mueve su contenedor', () => {
  const grupo = el();
  const fila = el(grupo);
  const plan = planDeReacomodo(
    new Map([['g', caja(grupo, 100, 200)], ['f', caja(fila, 140)]]),
    new Map([['g', caja(grupo, 60, 200)], ['f', caja(fila, 110)]]),
  );
  assert.deepEqual(plan, [{ el: grupo, x: 0, y: 40 }, { el: fila, x: 0, y: -10 }]);
});

test('lo que no estaba llega, y su contenido llega con él', () => {
  const grupo = el();
  const fila = el(grupo);
  const plan = planDeReacomodo(new Map([['x', caja(el(), 0)]]), new Map([['g', caja(grupo, 60)], ['f', caja(fila, 70)]]));
  assert.deepEqual(plan, [{ el: grupo, llega: true }]);
});

test('una pieza que pasa a otro grupo se reconoce por su clave aunque sea otro elemento', () => {
  const nueva = el();
  const plan = planDeReacomodo(new Map([['a', caja(el(), 0)]]), new Map([['a', caja(nueva, 300)]]));
  assert.deepEqual(plan, [{ el: nueva, x: 0, y: -300 }]);
});

test('lo que queda y estaba fuera de la pantalla no se anima', () => {
  const a = el();
  assert.deepEqual(planDeReacomodo(new Map([['a', caja(a, 1200)]]), new Map([['a', caja(a, 1160)]]), { alto: 900 }), []);
});

test('lo que viene de otra columna aparece en su lugar, sin cruzar', () => {
  const nueva = el();
  const plan = planDeReacomodo(new Map([['a', caja(el(), 0, 40, 300)]]), new Map([['a', caja(nueva, 0, 40, 600)]]));
  assert.deepEqual(plan, [{ el: nueva, llega: true }]);
});

test('una fila que se abre espera a que las de abajo le dejen lugar; su grupo no', () => {
  const grupo = el();
  const [abierta, otra] = [el(grupo), el(grupo)];
  const plan = planDeReacomodo(
    new Map([['g', caja(grupo, 0, 80)], ['a', caja(abierta, 0)], ['b', caja(otra, 40)]]),
    new Map([['g', caja(grupo, 0, 200)], ['a', caja(abierta, 0, 160)], ['b', caja(otra, 160)]]),
  );
  assert.deepEqual(plan, [{ el: abierta, llega: true }, { el: otra, x: 0, y: -120 }]);
});
