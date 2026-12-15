import test from 'node:test';
import assert from 'node:assert/strict';
import { estadoQueSigueALaEtapa } from './estado-sigue-etapa.js';

test('entrar en campo lleva a Ejecución a un proyecto iniciado o en planificación', () => {
  assert.equal(estadoQueSigueALaEtapa({ estado: 'iniciado' }, 'campo'), 'ejecucion');
  assert.equal(estadoQueSigueALaEtapa({ estado: 'planificacion' }, 'procesamiento'), 'ejecucion');
});

test('planificar lleva de Iniciado a Planificación', () => {
  assert.equal(estadoQueSigueALaEtapa({ estado: 'iniciado' }, 'planificacion'), 'planificacion');
  assert.equal(estadoQueSigueALaEtapa({ estado: 'iniciado' }, 'precampo'), 'planificacion');
  assert.equal(estadoQueSigueALaEtapa({ estado: 'iniciado' }, 'inicio'), null);
});

test('el estado nunca retrocede ni toca un proyecto finalizado', () => {
  assert.equal(estadoQueSigueALaEtapa({ estado: 'ejecucion' }, 'planificacion'), null);
  assert.equal(estadoQueSigueALaEtapa({ estado: 'ejecucion' }, 'campo'), null);
  assert.equal(estadoQueSigueALaEtapa({ estado: 'finalizado' }, 'campo'), null);
  assert.equal(estadoQueSigueALaEtapa(null, 'campo'), null);
});
