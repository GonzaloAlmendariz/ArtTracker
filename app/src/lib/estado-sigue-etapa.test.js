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

test('cambioDeEtapa mueve etapa y estado en un solo cambio', async () => {
  const { cambioDeEtapa } = await import('./estado-sigue-etapa.js');
  const proyecto = { id: 'p1', nombre: 'Estudio', estado: 'iniciado', etapaEstudio: 'inicio' };
  const { cambio, mensaje, estado } = cambioDeEtapa(proyecto, 'campo', '2026-12-15');
  assert.equal(estado, 'ejecucion');
  assert.match(mensaje, /Campo/);
  const d = cambio({ proyectos: [proyecto], bitacora: [], ajustes: {} });
  const p = d.proyectos.find((x) => x.id === 'p1');
  assert.equal(p.etapaEstudio, 'campo');
  assert.equal(p.estado, 'ejecucion');
});
