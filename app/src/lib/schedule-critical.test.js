import test from 'node:test';
import assert from 'node:assert/strict';
import { analizarRutaCritica } from './schedule-critical.js';

const proyecto = { id: 'p-1', deadline: '2026-07-10' };

test('propaga la holgura contractual a través de una cadena declarada', () => {
  const macros = [
    { id: 'a', inicio: '2026-07-01', fin: '2026-07-03', estado: 'en_curso' },
    { id: 'b', inicio: '2026-07-04', fin: '2026-07-08', estado: 'pendiente', predecesoraClave: 'macro:a' },
  ];
  const analisis = analizarRutaCritica(proyecto, macros, []);

  assert.equal(analisis.dependencias, 1);
  assert.equal(analisis.items.get('macro:a').holgura, 2);
  assert.equal(analisis.items.get('macro:b').holgura, 2);
  assert.equal(analisis.criticas, 0);
  assert.equal(analisis.ajustadas, 2);
});

test('identifica la cadena crítica y los cruces de precedencia sin ocultarlos', () => {
  const macros = [
    { id: 'a', inicio: '2026-07-01', fin: '2026-07-05', estado: 'en_curso' },
    { id: 'b', inicio: '2026-07-05', fin: '2026-07-10', estado: 'pendiente', predecesoraClave: 'macro:a' },
  ];
  const analisis = analizarRutaCritica(proyecto, macros, []);

  assert.equal(analisis.criticas, 2);
  assert.equal(analisis.conflictos, 1);
  assert.equal(analisis.items.get('macro:a').holgura, -1);
  assert.equal(analisis.items.get('macro:b').holgura, 0);
});

test('declara una red cíclica como no calculable', () => {
  const macros = [
    { id: 'a', inicio: '2026-07-01', fin: '2026-07-02', estado: 'pendiente', predecesoraClave: 'macro:b' },
    { id: 'b', inicio: '2026-07-03', fin: '2026-07-04', estado: 'pendiente', predecesoraClave: 'macro:a' },
  ];
  const analisis = analizarRutaCritica(proyecto, macros, []);

  assert.equal(analisis.calculable, false);
  assert.equal(analisis.ciclos, 2);
  assert.equal(analisis.items.get('macro:a').holgura, null);
  assert.equal(analisis.criticas, 0);
});

test('marca la dependencia que apunta hacia atrás en el tiempo, aun sin fecha final', () => {
  const macros = [
    { id: 'a', inicio: '2026-07-06', fin: '2026-07-10', estado: 'pendiente' },
    { id: 'b', inicio: '2026-07-01', fin: '2026-07-03', estado: 'pendiente', predecesoraClave: 'macro:a' },
    { id: 'c', inicio: '2026-07-10', fin: '2026-07-12', estado: 'pendiente', predecesoraClave: 'macro:a' },
  ];
  const analisis = analizarRutaCritica({ id: 'p-2' }, macros, []);
  assert.equal(analisis.atras.get('macro:b'), 'macro:a');
  assert.equal(analisis.atras.has('macro:c'), false, 'pisar el último día no es ir hacia atrás');
});

test('sin fecha final igual entrega los vínculos para dibujar sus flechas', () => {
  const macros = [
    { id: 'a', inicio: '2026-07-06', fin: '2026-07-10' },
    { id: 'b', inicio: '2026-07-01', fin: '2026-07-03', predecesoraClave: 'macro:a' },
  ];
  const analisis = analizarRutaCritica({ id: 'p-3' }, macros, []);
  assert.equal(analisis.items.size, 0);
  assert.equal(analisis.nodos.get('macro:b').predecesoraClave, 'macro:a');
});
