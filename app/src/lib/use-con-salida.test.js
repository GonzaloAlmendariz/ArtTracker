import test from 'node:test';
import assert from 'node:assert/strict';
import { conLosQueSalen } from './use-con-salida.js';

const ver = (antes, ahora) => conLosQueSalen(antes, ahora, (x) => x).map(({ x, sale }) => (sale ? `-${x}` : x)).join(' ');

test('lo que se quita sale desde su lugar y lo demás conserva el suyo', () => {
  assert.equal(ver(['a', 'b', 'c'], ['a', 'c']), 'a -b c');
  assert.equal(ver(['a'], ['b']), '-a b');
  assert.equal(ver(['a', 'b'], []), '-a -b');
  assert.equal(ver(['a'], ['a', 'b']), 'a b');
});
