import test from 'node:test';
import assert from 'node:assert/strict';
import { fechasClaveAbiertas, fechasClaveDeProyecto } from './fechas-clave.js';

const HOY = '2026-09-25';

function proyectoBase(extra = {}) {
  return {
    id: 'p1',
    nombre: 'Alfa',
    estado: 'ejecucion',
    fechaAprobacion: '2026-06-01',
    deadline: '2026-11-30',
    asignaciones: [
      { id: 'a1', responsableId: 'r-luis', responsabilidad: 'coordina' },
      { id: 'a2', responsableId: 'r-ana', responsabilidad: 'ejecuta' },
    ],
    entregables: [
      { id: 'e1', nombre: 'Plan de trabajo', fecha: '2026-07-10', estado: 'entregado', responsableIds: ['r-ana'] },
      { id: 'e2', nombre: 'Informe de campo', fecha: '2026-09-20', estado: 'en_curso', responsableIds: ['r-ana'] },
      { id: 'e3', nombre: 'Informe final', fecha: '2026-11-15', estado: 'pendiente' },
    ],
    controles: [
      { id: 'transferencia', estado: 'aprobado', fechaObjetivo: '2026-06-15', responsableId: 'r-luis' },
      { id: 'instrumentos', estado: 'no_aplica', fechaObjetivo: '2026-08-01' },
      { id: 'campo', estado: 'en_curso', fechaObjetivo: '2026-10-05', responsableId: 'r-ana' },
      { id: 'productos', estado: 'pendiente' },
    ],
    ...extra,
  };
}

// Con el módulo de riesgos encendido: los controles Pulso cuentan.
const dataCon = (proyecto) => ({ proyectos: [proyecto], ajustes: { modulos: { riesgos: true } } });

test('ordena las fechas clave por fecha', () => {
  const proyecto = proyectoBase();
  const items = fechasClaveDeProyecto(dataCon(proyecto), proyecto, HOY);
  assert.deepEqual(items.map((item) => item.fecha), [...items.map((item) => item.fecha)].sort());
  assert.deepEqual(items.map((item) => `${item.tipo}:${item.id}`), [
    'aprobacion:p1', 'entregable:e1', 'entregable:e2', 'control:campo', 'entregable:e3', 'fecha-final:p1',
  ]);
});

test('la fecha de aprobación es el primer hito cumplido', () => {
  const proyecto = proyectoBase();
  const [primero] = fechasClaveDeProyecto(dataCon(proyecto), proyecto, HOY);
  assert.equal(primero.tipo, 'aprobacion');
  assert.equal(primero.estado, 'cumplida');
  assert.equal(primero.fecha, '2026-06-01');
  assert.deepEqual(primero.destino, { seccion: 'ficha', campo: 'f-aprobacion' });
});

test('el entregable entregado queda como cumplido y conserva su historia', () => {
  const proyecto = proyectoBase();
  const items = fechasClaveDeProyecto(dataCon(proyecto), proyecto, HOY);
  const entregado = items.find((item) => item.id === 'e1');
  assert.equal(entregado.estado, 'cumplida');
  assert.deepEqual(entregado.responsableIds, ['r-ana']);
  assert.deepEqual(entregado.destino, { seccion: 'insumos-entregables', query: 'entregable=e1' });
  // Coordinación no lo cuenta como pendiente.
  assert.ok(!fechasClaveAbiertas(proyecto, HOY).some((item) => item.id === 'e1'));
});

test('los controles cumplidos, que no aplican o sin fecha límite quedan fuera', () => {
  const proyecto = proyectoBase();
  const controles = fechasClaveDeProyecto(dataCon(proyecto), proyecto, HOY).filter((item) => item.tipo === 'control');
  assert.deepEqual(controles.map((item) => item.id), ['campo']);
  assert.equal(controles[0].titulo, 'Control · Piloto y trabajo de campo');
  assert.deepEqual(controles[0].responsableIds, ['r-ana']);
  assert.deepEqual(controles[0].destino, { seccion: 'control-riesgos', query: 'control=campo' });
});

test('distingue lo vencido de lo próximo con sus días', () => {
  const proyecto = proyectoBase();
  const items = fechasClaveDeProyecto(dataCon(proyecto), proyecto, HOY);
  const vencido = items.find((item) => item.id === 'e2');
  assert.equal(vencido.estado, 'vencida');
  assert.equal(vencido.dias, -5);
  const proximo = items.find((item) => item.id === 'campo');
  assert.equal(proximo.estado, 'proxima');
  assert.equal(proximo.dias, 10);
  const final = items.find((item) => item.tipo === 'fecha-final');
  assert.equal(final.estado, 'proxima');
  // Responsable de la fecha final: quien coordina.
  assert.deepEqual(final.responsableIds, ['r-luis']);
  // Entregable sin equipo: sin responsable inventado.
  assert.deepEqual(items.find((item) => item.id === 'e3').responsableIds, []);
});

test('un proyecto sin fecha de aprobación no lista la aprobación', () => {
  const proyecto = proyectoBase({ fechaAprobacion: '' });
  const items = fechasClaveDeProyecto(dataCon(proyecto), proyecto, HOY);
  assert.ok(!items.some((item) => item.tipo === 'aprobacion'));
  assert.ok(items.some((item) => item.tipo === 'fecha-final'));
});

test('acepta el id del proyecto y devuelve vacío si no existe', () => {
  const proyecto = proyectoBase();
  assert.equal(fechasClaveDeProyecto(dataCon(proyecto), 'p1', HOY).length, 6);
  assert.deepEqual(fechasClaveDeProyecto(dataCon(proyecto), 'nada', HOY), []);
});

test('con el módulo de riesgos apagado los controles no son fechas clave', () => {
  const proyecto = { id: 'p1', deadline: '2026-12-01', entregables: [], controles: [{ id: 'kickoff', estado: 'pendiente', fechaObjetivo: '2026-10-01' }] };
  const items = fechasClaveDeProyecto({ proyectos: [proyecto] }, proyecto, HOY);
  assert.equal(items.some((item) => item.tipo === 'control'), false);
  assert.equal(items.some((item) => item.tipo === 'fecha-final'), true);
});
