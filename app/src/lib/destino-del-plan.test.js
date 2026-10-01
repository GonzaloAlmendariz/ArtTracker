import test from 'node:test';
import assert from 'node:assert/strict';
import { ajusteDeDestino, rangoHastaLaEntrega } from './destino-del-plan.js';

const data = () => ({
  proyectos: [{ id: 'p1', etapas: [{ id: 'f1', nombre: 'Ejecución', inicio: '2026-09-28', fin: '2026-11-20' }] }],
  macros: [{ id: 'm1', proyectoId: 'p1', etapaId: 'f1', inicio: '2026-09-28', fin: '2026-10-16' }],
  micros: [],
});

test('una micro que pasa a macro termina el día de la entrega, no empieza en él', () => {
  // «Enviar la base corregida para el 3 oct» (sábado), dicho el 1 oct.
  const propuesta = { proyectoId: 'p1', tipo: 'micro', inicio: '2026-10-03', fin: '2026-10-03' };
  const ajuste = ajusteDeDestino(data(), propuesta, 'fase:f1', '2026-10-01');
  assert.deepEqual([ajuste.tipo, ajuste.inicio, ajuste.fin], ['macro', '2026-10-01', '2026-10-03']);
});

test('con tiempo, la macro empieza una semana hábil antes y nunca en fin de semana', () => {
  assert.deepEqual(rangoHastaLaEntrega('2026-10-16', '2026-10-01'), ['2026-10-12', '2026-10-16']);
  // Hoy es sábado: empieza el lunes.
  assert.deepEqual(rangoHastaLaEntrega('2026-10-07', '2026-10-03'), ['2026-10-05', '2026-10-07']);
  // Una entrega ya pasada no se estira hacia adelante.
  assert.deepEqual(rangoHastaLaEntrega('2026-09-25', '2026-10-01'), ['2026-09-21', '2026-09-25']);
});

test('pasar a micro deja el día dentro de la macro elegida', () => {
  const propuesta = { proyectoId: 'p1', tipo: 'macro', inicio: '2026-10-01', fin: '2026-10-30' };
  const ajuste = ajusteDeDestino(data(), propuesta, 'macro:m1', '2026-10-01');
  assert.deepEqual([ajuste.tipo, ajuste.macroId, ajuste.fin], ['micro', 'm1', '2026-10-16']);
});
