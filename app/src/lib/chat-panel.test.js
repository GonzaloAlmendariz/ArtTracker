import test from 'node:test';
import assert from 'node:assert/strict';
import { cuandoCorto, entregasDelPanel, filasNombradas, pendientesDelPanel } from './chat-panel.js';

const hoy = '2026-12-23';
const data = {
  responsables: [{ id: 'u1', nombre: 'Andrea' }, { id: 'u2', nombre: 'Marco' }],
  proyectos: [
    { id: 'p1', nombre: 'Norte', estado: 'en_curso', entregables: [
      { id: 'e1', nombre: 'Informe', fecha: '2027-02-10', responsableIds: ['u1'] },
      { id: 'e2', nombre: 'Base', fecha: '2026-12-21', responsableIds: ['u2'] },
      { id: 'e3', nombre: 'Tablas', fecha: '2026-12-26', responsableIds: ['u1'] },
      { id: 'e4', nombre: 'Anexos' },
      { id: 'e5', nombre: 'Listo', fecha: '2026-12-20', estado: 'entregado' },
    ] },
    { id: 'p2', nombre: 'Sur', estado: 'en_curso', entregables: [{ id: 'e6', nombre: 'Guía', fecha: '2026-12-29', responsableIds: ['u1'] }] },
  ],
  bitacora: [{ id: 'b1', proyectoId: 'p1', fecha: hoy, texto: '- [ ] Revisar códigos @[Marco](persona:u2) @[24 dic](fecha:2026-12-24)\n- [x] Hecho @[Marco](persona:u2)' }],
};
const resumen = (grupos) => grupos.map((g) => [g.id, g.filas.map((f) => f.valor)]);

test('en el canal de un proyecto van sus entregas abiertas, por cuándo son', () => {
  assert.deepEqual(resumen(entregasDelPanel(data, { proyectoId: 'p1', hoy })), [
    ['atraso', ['p1/e2']], ['semana', ['p1/e3']], ['despues', ['p1/e1']], ['sin-fecha', ['p1/e4']],
  ]);
});
test('en un directo, las de esa persona; en General, solo hasta dos semanas', () => {
  assert.deepEqual(resumen(entregasDelPanel(data, { personaId: 'u1', hoy })), [['semana', ['p1/e3']], ['despues', ['p2/e6', 'p1/e1']]]);
  assert.deepEqual(resumen(entregasDelPanel(data, { hoy })), [['atraso', ['p1/e2']], ['semana', ['p1/e3']], ['despues', ['p2/e6']]]);
});
test('pendientes abiertos, con su título sin persona ni fecha', () => {
  const [uno, ...mas] = pendientesDelPanel(data, { proyectoId: 'p1' });
  assert.equal(mas.length, 0);
  assert.deepEqual([uno.titulo, uno.fecha, uno.personas], ['Revisar códigos', '2026-12-24', ['u2']]);
  assert.equal(pendientesDelPanel(data, { personaId: 'u1' }).length, 0);
  assert.equal(pendientesDelPanel(data, {}).length, 0);
  assert.equal(pendientesDelPanel({}, { proyectoId: 'p1' }).length, 0, 'la vista del equipo no trae la bitácora');
});
test('se tiñe lo nombrado; si solo se nombra a alguien, lo suyo', () => {
  const grupos = entregasDelPanel(data, { proyectoId: 'p1', hoy });
  assert.deepEqual([...filasNombradas(grupos, { entregables: ['p1/e1'], personas: ['u2'] })], ['p1/e1']);
  assert.deepEqual([...filasNombradas(grupos, { personas: ['u2'] })], ['p1/e2']);
  assert.equal(filasNombradas(grupos, {}).size, 0);
});
test('cuándo, corto', () => {
  assert.deepEqual(['2026-12-23', '2026-12-24', '2026-12-25', '2027-01-15', '2026-12-21'].map((f) => cuandoCorto(f, hoy)), ['Hoy', 'Mañana', 'vie 25 dic', '15 ene', 'lun 21 dic']);
});

test('lo enviado a revisión va aparte y sin atraso', () => {
  const d = { proyectos: [{ id: 'p', nombre: 'P', estado: 'en_curso', entregables: [{ id: 'e', nombre: 'Base', fecha: '2026-12-21', estado: 'en_revision' }] }] };
  const [g] = entregasDelPanel(d, { proyectoId: 'p', hoy: '2026-12-23' });
  assert.deepEqual([g.id, g.filas[0].fecha, g.filas[0].dias], ['revision', null, null]);
});
