// Cronograma estricto o flexible: todo proyecto tiene su cronograma completo;
// el tipo solo cambia cómo se leen los cambios de fecha.
import test from 'node:test';
import assert from 'node:assert/strict';
import { analizarLineaBaseCronograma, capturarLineaBaseCronograma } from './schedule-baseline.js';
import { calcularAtenciones } from './attention.js';
import { migrarDatos } from './domain.js';
import { actualizarFichaProyecto, updMacro } from './mutators.js';
import { lineasDeHistorial } from './historial-actividad.js';
import { crearLoAcordado, propuestasDeLaReunion } from './acordado.js';

const base = (tipoCronograma = 'estricto') => {
  const data = {
    proyectos: [{
      id: 'p-1', nombre: 'Estudio', codigo: 'E1', estado: 'iniciado', deadline: '2026-11-30', tipoCronograma,
      fechaAprobacion: '2026-06-01',
      etapas: [{ id: 'e-1', nombre: 'Campo', inicio: '2026-10-01', fin: '2026-10-31' }],
      entregables: [], riesgos: [], controles: [], controlHistorial: [],
    }],
    responsables: [],
    macros: [{ id: 'ma-1', proyectoId: 'p-1', etapaId: 'e-1', nombre: 'Levantamiento', inicio: '2026-10-05', fin: '2026-10-16', estado: 'pendiente' }],
    micros: [{ id: 'mi-1', proyectoId: 'p-1', macroId: 'ma-1', nombre: 'Piloto', fecha: '2026-10-06', dias: 1, estado: 'pendiente' }],
    bitacora: [], eventos: [], ajustes: {},
  };
  data.proyectos[0].cronogramaBaseline = capturarLineaBaseCronograma(data, 'p-1', '2026-09-01T00:00:00.000Z');
  return data;
};
const alertasDePlan = (data) => calcularAtenciones(data, '2026-09-28').filter((item) => item.tipo === 'linea-base');

test('los proyectos sin tipo quedan como estrictos y el tipo se puede cambiar', () => {
  const tipos = (proyectos) => migrarDatos({ version: 3, proyectos }).proyectos.map((p) => p.tipoCronograma);
  assert.deepEqual(tipos([{ id: 'x' }, { id: 'y', tipoCronograma: 'otro' }, { id: 'z', tipoCronograma: 'flexible' }]), ['estricto', 'estricto', 'flexible']);
  const data = base();
  const siguiente = actualizarFichaProyecto('p-1', { tipoCronograma: 'flexible' })(data);
  assert.equal(siguiente.proyectos[0].tipoCronograma, 'flexible');
  assert.equal(actualizarFichaProyecto('p-1', { tipoCronograma: 'libre' })(data), data);
});

test('estricto: mover una macro es desviación y avisa', () => {
  const data = updMacro('ma-1', { fin: '2026-10-23' })(base('estricto'));
  const lectura = analizarLineaBaseCronograma(data, 'p-1');
  assert.equal(lectura.flexible, false);
  assert.equal(lectura.desviacionesQueCuentan, 1);
  assert.equal(alertasDePlan(data).length, 1);
});

test('flexible: mover una macro es un ajuste, sin alerta', () => {
  const data = updMacro('ma-1', { fin: '2026-10-23' })(base('flexible'));
  const lectura = analizarLineaBaseCronograma(data, 'p-1');
  assert.equal(lectura.flexible, true);
  assert.equal(lectura.ajustes, 1);
  assert.equal(lectura.desviacionesQueCuentan, 0);
  assert.equal(alertasDePlan(data).length, 0);
});

test('flexible: postergar la fecha final sí avisa', () => {
  const data = base('flexible');
  data.proyectos[0].deadline = '2026-12-11';
  const [alerta] = alertasDePlan(data);
  assert.equal(alerta.titulo, 'La fecha final se postergó');
  assert.match(alerta.detalle, /11 días/);
  assert.equal(analizarLineaBaseCronograma(data, 'p-1').variacionFechaFinal, 11);
});

test('el motivo del cambio queda en el historial de la actividad', () => {
  const data = updMacro('ma-1', { fin: '2026-10-23' }, { motivo: '  El cliente pidió más tiempo  ' })(base());
  const [linea] = lineasDeHistorial(data.macros[0]);
  assert.equal(linea.motivo, 'El cliente pidió más tiempo');
});

test('una nota «#macro $fecha» propone mover la fecha, no crear una micro', () => {
  const data = base('flexible');
  const notas = [{ proyectoId: 'p-1', texto: '- Pasar @[Levantamiento](macro:ma-1) al @[23 oct](fecha:2026-10-23)\n- @[Piloto](micro:mi-1) @[8 oct](fecha:2026-10-08)' }];
  const [macro, micro] = propuestasDeLaReunion(data, notas, '2026-09-28');
  assert.equal(macro.tipo, 'mover');
  assert.equal(macro.kind, 'macro');
  assert.deepEqual([macro.inicio, macro.fin], ['2026-10-05', '2026-10-23']);
  assert.equal(micro.tipo, 'mover');
  assert.equal(micro.inicio, '2026-10-08');

  const entradas = new Map([['p-1', { id: 'b-1', reunionId: 'r-9' }]]);
  const siguiente = crearLoAcordado([macro, micro], entradas).reduce((acc, cambio) => cambio(acc), data);
  assert.equal(siguiente.macros.length, 1);
  assert.equal(siguiente.micros.length, 1);
  assert.equal(siguiente.macros[0].fin, '2026-10-23');
  assert.equal(siguiente.micros[0].fecha, '2026-10-08');
  assert.deepEqual(siguiente.macros[0].historial.at(-1).origen, { reunionId: 'r-9', entradaId: 'b-1', linea: 0 });
});

test('una macro que termina antes de su inicio se corre entera', () => {
  const notas = [{ proyectoId: 'p-1', texto: '- @[Levantamiento](macro:ma-1) termina el @[2 oct](fecha:2026-10-02)' }];
  const [mover] = propuestasDeLaReunion(base(), notas, '2026-09-28');
  assert.deepEqual([mover.inicio, mover.fin], ['2026-09-21', '2026-10-02']);
});

test('una tarea nueva dentro de una macro sigue siendo micro nueva', () => {
  const notas = [{ proyectoId: 'p-1', texto: '- Revisar la base en @[Levantamiento](macro:ma-1) el @[9 oct](fecha:2026-10-09)' }];
  const [propuesta] = propuestasDeLaReunion(base(), notas, '2026-09-28');
  assert.equal(propuesta.tipo, 'micro');
  assert.equal(propuesta.nombre, 'Revisar la base');
});

test('varias líneas mueven la misma actividad: vale la última; dos fechas son un rango', () => {
  const notas = [{ proyectoId: 'p-1', texto: [
    '- Pasar @[Levantamiento](macro:ma-1) al @[20 oct](fecha:2026-10-20)',
    '- Pasar @[Levantamiento](macro:ma-1) al @[23 oct](fecha:2026-10-23)',
  ].join('\n') }];
  const movidas = propuestasDeLaReunion(base(), notas, '2026-09-28').filter((p) => p.tipo === 'mover');
  assert.equal(movidas.length, 1);
  assert.equal(movidas[0].fin, '2026-10-23');

  const rango = [{ proyectoId: 'p-1', texto: '- @[Levantamiento](macro:ma-1) del @[12 oct](fecha:2026-10-12) al @[30 oct](fecha:2026-10-30)' }];
  const [mover] = propuestasDeLaReunion(base(), rango, '2026-09-28');
  assert.deepEqual([mover.inicio, mover.fin], ['2026-10-12', '2026-10-30']);
});
