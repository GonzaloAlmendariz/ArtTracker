import test from 'node:test';
import assert from 'node:assert/strict';
import { crearAtrasCierra } from './atras-cierra.js';

// Un historial de mentira: `ir` mueve y avisa, como el navegador.
const navegador = (idx) => {
  let oyente = null;
  const avisos = [];
  const v = {
    history: { state: { idx }, go(n) { v.ir(v.history.state.idx + n); } },
    addEventListener: (_, f) => { oyente = f; },
    ir(a) {
      v.history.state = { idx: a };
      let parado = false;
      oyente({ stopImmediatePropagation() { parado = true; } });
      if (!parado) avisos.push(a);
    },
    avisos,
  };
  return v;
};

test('el primer Atrás cierra lo de encima y no sale; el siguiente sí', () => {
  const v = navegador(3);
  const atras = crearAtrasCierra(v);
  atras.anotarLugar();
  const cerrados = [];
  const quitar = ['detalle', 'ventana'].map((n) => atras.poner(() => cerrados.push(n)));
  v.ir(2);
  assert.deepEqual([cerrados, v.history.state.idx, v.avisos], [['ventana'], 3, []]);
  quitar[1]();
  v.ir(2);
  quitar[0]();
  assert.deepEqual([cerrados, v.history.state.idx, v.avisos], [['ventana', 'detalle'], 3, []]);
  v.ir(2);
  assert.deepEqual([v.history.state.idx, v.avisos], [2, [2]]);
});

test('ir hacia adelante no cierra nada', () => {
  const v = navegador(1);
  const atras = crearAtrasCierra(v);
  atras.anotarLugar();
  atras.poner(() => assert.fail('no debía cerrarse'));
  v.ir(2);
  assert.deepEqual(v.avisos, [2]);
});
