import test from 'node:test';
import assert from 'node:assert/strict';
import { redactarSnapshot } from './web-snapshot.js';
import { demoDataset } from './demo-dataset.js';
import { migrarDatos } from './domain.js';
import { carteraFicticia } from './fixtures/cartera-ficticia.js';

const conCamposInternos = () => {
  const data = migrarDatos(carteraFicticia());
  const proyecto = data.proyectos[0];
  proyecto.fuente = { archivo: 'referencias/origen-secreto.xlsx', sha256: 'abc' };
  proyecto.cronogramaImportaciones = [{ id: 'imp-1', preimage: { macros: [{ nombre: 'Copia previa' }] }, fileName: 'cronograma-secreto.xlsx' }];
  proyecto.cronogramaFuenteActual = 'imp-1';
  proyecto.driveUrl = 'https://drive.example/secreto';
  proyecto.presupuesto = { total: 999 };
  proyecto.campoNuevoSinRevisar = 'no debe salir';
  proyecto.entregables[0].rondas = [{ n: 1, enviadoEn: '2026-07-01T10:00:00Z', resultado: 'comentarios', comentarios: 'Comentario interno', observaciones: [{ texto: 'Observación interna' }] }];
  proyecto.entregables[0].cambiosFecha = [{ de: '2026-07-01', a: '2026-07-05', motivo: 'Motivo interno' }];
  data.macros[0].fuente = { archivo: 'referencias/otro-secreto.xlsx', responsableTexto: 'Texto interno' };
  data.macros[0].historial = [{ motivo: 'Motivo interno' }];
  data.macros[0].espera = { de: 'Tercero externo', que: 'Algo pendiente', desde: '2026-07-01' };
  data.responsables[0].fuente = { archivo: 'referencias/libro-secreto.xlsx' };
  data.ajustes = { reporteEquipo: { enlaces: [{ token: 'token-secreto' }] }, calendarioExternoUrl: 'https://calendar.example/privado' };
  data.bitacora.push({ id: 'b-x', texto: 'Nota interna' });
  return data;
};

test('el snapshot público solo lleva campos de la lista blanca', () => {
  const snapshot = redactarSnapshot(conCamposInternos());
  const texto = JSON.stringify(snapshot);
  for (const prohibido of [
    'referencias/', '.xlsx', 'sha256', 'preimage', 'Copia previa', 'cronogramaImportaciones',
    'drive.example', 'presupuesto', 'campoNuevoSinRevisar', 'Comentario interno', 'Observación interna',
    'Motivo interno', 'Texto interno', 'Tercero externo', 'token-secreto', 'calendar.example', 'Nota interna',
  ]) {
    assert.equal(texto.includes(prohibido), false, prohibido);
  }
  assert.deepEqual(Object.keys(snapshot).sort(), [
    'catalogos', 'feriados', 'gruposEquipo', 'macros', 'micros', 'proyectos', 'responsables', 'version',
  ]);
});

test('el snapshot conserva lo que el Gantt necesita para dibujar', () => {
  const data = migrarDatos(carteraFicticia());
  const snapshot = redactarSnapshot(data);
  assert.equal(snapshot.proyectos.length, data.proyectos.length);
  assert.equal(snapshot.macros.length, data.macros.length);
  const [p] = snapshot.proyectos;
  for (const campo of ['id', 'nombre', 'codigo', 'cliente', 'color', 'deadline', 'etapas', 'entregables', 'asignaciones']) {
    assert.ok(campo in p, campo);
  }
  assert.deepEqual(Object.keys(snapshot.macros[0]).sort(), ['estado', 'etapaId', 'fin', 'id', 'inicio', 'nombre', 'oficial', 'proyectoId', 'responsableId'].sort());
  // Redactar y volver a migrar no rompe el modelo (así lo carga el visor).
  const migrado = migrarDatos(snapshot);
  assert.equal(migrado.proyectos.length, data.proyectos.length);
});

test('la demo redactada conserva rondas sin comentarios y micros sin esperas', () => {
  const snapshot = redactarSnapshot(migrarDatos(demoDataset({ hoy: '2026-07-22' })));
  const rondas = snapshot.proyectos.flatMap((p) => p.entregables.flatMap((e) => e.rondas ?? []));
  assert.ok(rondas.length > 0);
  assert.ok(rondas.every((r) => !('comentarios' in r) && !('observaciones' in r)));
  assert.ok(snapshot.micros.every((m) => !('espera' in m)));
});

test('el visor conserva lo oficial, la anticipación de revisión y la línea base sin metadatos de importación', async () => {
  const { tieneCronogramaOficial, esOficial } = await import('./cronograma-oficial.js');
  const { anticipacionDe } = await import('./revision.js');
  const data = migrarDatos(carteraFicticia());
  const proyecto = data.proyectos[0];
  const macro = data.macros.find((m) => m.proyectoId === proyecto.id);
  macro.importSource = { importId: 'imp-1', archivo: 'cronograma-secreto.xlsx', fila: 8 };
  proyecto.cronogramaImportaciones = [{ id: 'imp-1', fileName: 'cronograma-secreto.xlsx', preimage: { macros: [] } }];
  proyecto.entregables[0].anticipacionDias = 10;
  proyecto.entregables[0].importSource = { importId: 'imp-1' };
  const otro = data.proyectos[1];
  const { capturarLineaBaseCronograma } = await import('./schedule-baseline.js');
  otro.cronogramaBaseline = capturarLineaBaseCronograma(data, otro.id, '2026-07-01T12:00:00.000Z');

  const snapshot = redactarSnapshot(data);
  const texto = JSON.stringify(snapshot);
  assert.equal(texto.includes('cronograma-secreto'), false);
  assert.equal(texto.includes('importSource'), false);
  assert.equal(texto.includes('preimage'), false);

  const visor = migrarDatos(snapshot);
  for (const p of [proyecto, otro]) {
    assert.equal(tieneCronogramaOficial(visor, p.id), tieneCronogramaOficial(data, p.id), p.id);
  }
  const macroVisor = visor.macros.find((m) => m.id === macro.id);
  assert.equal(esOficial(macroVisor), true);
  const entregableVisor = visor.proyectos[0].entregables[0];
  assert.equal(esOficial(entregableVisor), true);
  assert.equal(anticipacionDe(entregableVisor), 10);
  assert.ok(visor.proyectos[1].cronogramaBaseline.items.length > 0);
});
