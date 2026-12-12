import test from 'node:test';
import assert from 'node:assert/strict';
import { habilesEntre, nombreDeRonda, planDeRonda, rondaBase, sumarHabiles } from './rondas.js';
import { abrirRonda, addInsumo, updSub } from './mutators.js';
import { loQueEsperoDeOtros } from './esperas.js';

// AGENCIA: la ronda de setiembre (lunes 28 al jueves 1) con sus pasos.
const base = () => ({
  proyectos: [{ id: 'p-agencia', nombre: 'AGENCIA PDM CBI', estado: 'ejecucion', etapas: [{ id: 'e-1', nombre: 'Procesamiento', inicio: '2026-09-01', fin: '2026-12-31' }], insumos: [], entregables: [], riesgos: [], controles: [], controlHistorial: [] }],
  responsables: [{ id: 'r-k', nombre: 'Kamila' }, { id: 'r-r', nombre: 'Renzo' }],
  macros: [{ id: 'm-set', proyectoId: 'p-agencia', etapaId: 'e-1', nombre: 'Limpieza de datos, rondas 1 y 2', inicio: '2026-09-28', fin: '2026-10-01', estado: 'hecha', responsableIds: ['r-k'] }],
  micros: [
    { id: 'mi-1', proyectoId: 'p-agencia', macroId: 'm-set', nombre: 'Limpieza con el script', fecha: '2026-09-28', dias: 2, estado: 'hecha', responsableIds: ['r-k'] },
    { id: 'mi-2', proyectoId: 'p-agencia', macroId: 'm-set', nombre: 'Segunda pasada con el pulldata', fecha: '2026-09-30', dias: 1, estado: 'hecha', responsableIds: ['r-k'], momento: 'mediodia' },
    { id: 'mi-3', proyectoId: 'p-agencia', macroId: 'm-set', nombre: 'Codificación', fecha: '2026-10-01', dias: 1, estado: 'hecha', responsableIds: ['r-k', 'r-r'] },
  ],
  bitacora: [], eventos: [], oportunidades: [],
});

test('los días hábiles saltan el fin de semana', () => {
  assert.equal(habilesEntre('2026-09-28', '2026-10-01'), 3);
  assert.equal(habilesEntre('2026-10-02', '2026-10-05'), 1);
  assert.equal(sumarHabiles('2026-10-02', 1), '2026-10-05');
  assert.equal(sumarHabiles('2026-10-03', 0), '2026-10-05');
  assert.equal(nombreDeRonda(2, '2026-10-27'), 'Ronda 2, octubre');
});

test('la ronda nueva copia pasos, duraciones, desfases y responsables desde el día de llegada', () => {
  const plan = planDeRonda(base(), 'm-set', '2026-10-29'); // jueves
  assert.equal(plan.inicio, '2026-10-29');
  assert.deepEqual(plan.micros.map((m) => [m.nombre, m.fecha, m.dias]), [
    ['Limpieza con el script', '2026-10-29', 2],
    ['Segunda pasada con el pulldata', '2026-11-02', 1],
    ['Codificación', '2026-11-03', 1],
  ]);
  assert.equal(plan.micros[1].momento, 'mediodia');
  assert.deepEqual(plan.micros[2].responsableIds, ['r-k', 'r-r']);
  assert.equal(plan.fin, '2026-11-03');
});

test('al llegar la base se abre la ronda en un solo cambio y el insumo queda recibido', () => {
  let data = addInsumo('p-agencia', 'Base de octubre', { de: 'AGENCIA' })(base());
  const insumo = data.proyectos[0].insumos[0];
  assert.equal(insumo.de, 'AGENCIA');
  // Mientras no llega, se espera; sin fecha, no vence.
  const espera = loQueEsperoDeOtros(data, '2026-10-20').find((i) => i.kind === 'insumo');
  assert.equal(espera.de, 'AGENCIA');
  assert.equal(espera.vencida, false);

  assert.equal(rondaBase(data, 'p-agencia').id, 'm-set');
  data = abrirRonda({ proyectoId: 'p-agencia', macroBaseId: 'm-set', nombre: 'Ronda 1, octubre', llegada: '2026-10-29', insumoId: insumo.id })(data);
  const ronda = data.macros.at(-1);
  assert.equal(ronda.nombre, 'Ronda 1, octubre');
  assert.deepEqual(ronda.ronda, { numero: 1, desdeId: 'm-set', insumoId: insumo.id });
  assert.equal(ronda.etapaId, 'e-1');
  assert.equal(data.micros.filter((m) => m.macroId === ronda.id).length, 3);
  assert.ok(data.micros.filter((m) => m.macroId === ronda.id).every((m) => m.estado === 'pendiente'));
  const recibido = data.proyectos[0].insumos[0];
  assert.equal(recibido.estado, 'recibido');
  assert.equal(recibido.llegoEn, '2026-10-29');
  assert.equal(recibido.rondaMacroId, ronda.id);
  assert.ok(!loQueEsperoDeOtros(data, '2026-10-29').some((i) => i.kind === 'insumo'));
  // La siguiente copia esta ronda y es la 2.
  assert.equal(rondaBase(data, 'p-agencia').id, ronda.id);
  data = abrirRonda({ proyectoId: 'p-agencia', macroBaseId: ronda.id, nombre: 'Ronda 2, noviembre', llegada: '2026-11-26' })(data);
  assert.equal(data.macros.at(-1).ronda.numero, 2);
});

test('un insumo que vuelve a pendiente olvida su llegada', () => {
  let data = addInsumo('p-agencia', 'Base de octubre')(base());
  const id = data.proyectos[0].insumos[0].id;
  data = updSub('p-agencia', 'insumos', id, { estado: 'recibido', llegoEn: '2026-10-29' })(data);
  assert.equal(data.proyectos[0].insumos[0].llegoEn, '2026-10-29');
  data = updSub('p-agencia', 'insumos', id, { estado: 'pendiente' })(data);
  assert.equal(data.proyectos[0].insumos[0].llegoEn, undefined);
});
