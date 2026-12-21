import test from 'node:test';
import assert from 'node:assert/strict';
import { esRecordar, leerRecordatorio, listaDeNombres, novedadesDeRecordatorio, paraCuando, textoDelDia } from './chat-recordar.js';

const datos = {
  responsables: [{ id: 'u', nombre: 'Ulises Rodas' }, { id: 'g', nombre: 'Gabriel' }, { id: 'x', nombre: 'Ex', estado: 'retirado' }],
  proyectos: [{
    id: 'p1', nombre: 'Encuesta',
    entregables: [
      { id: 'e1', nombre: 'Forms', fecha: '2026-12-22', responsableIds: ['u'] },
      { id: 'e2', nombre: 'Base limpia', fecha: '2026-12-23', responsableId: 'g' },
    ],
  }],
};

test('lo que va después de cada persona es suyo; la fecha dicha manda', () => {
  const r = leerRecordatorio('/recordar Hola, para @[21 dic](fecha:2026-12-21): @[Ulises](persona:u) @[Forms](entregable:p1/e1) y @[Gabriel](persona:g) @[Base limpia](entregable:p1/e2)', { datos });
  assert.deepEqual(r.para, ['u', 'g']);
  assert.deepEqual(r.items, [
    { personaId: 'u', proyectoId: 'p1', entregableId: 'e1', nombre: 'Forms', fecha: '2026-12-21' },
    { personaId: 'g', proyectoId: 'p1', entregableId: 'e2', nombre: 'Base limpia', fecha: '2026-12-21' },
  ]);
});

test('sin fecha dicha, la de cada entregable; sin persona antes, sus responsables', () => {
  const r = leerRecordatorio('/recordar @[Forms](entregable:p1/e1) @[Base limpia](entregable:p1/e2)', { datos });
  assert.deepEqual(r.items.map((i) => [i.personaId, i.fecha]), [['u', '2026-12-22'], ['g', '2026-12-23']]);
});

test('una persona sola también vale; retiradas y desconocidos no', () => {
  const r = leerRecordatorio('/recordar @[Ex](persona:x) @[Gabriel](persona:g) la reunión', { datos });
  assert.deepEqual(r, { para: ['g'], items: [{ personaId: 'g' }] });
  assert.ok(leerRecordatorio('/recordar algo', { datos }).error);
  assert.ok(esRecordar('  /recordar x'));
  assert.ok(!esRecordar('/recordarte'));
});

test('frases: lista de nombres, para cuándo, novedad y aviso del día', () => {
  assert.equal(listaDeNombres(['A', 'B', 'C', 'D']), 'A, B y 2 más');
  assert.equal(paraCuando('2026-12-21', '2026-12-21'), 'para hoy');
  assert.equal(paraCuando('2026-12-22', '2026-12-21'), 'para mañana');
  const r = leerRecordatorio('/recordar @[Ulises](persona:u) @[Forms](entregable:p1/e1)', { datos });
  const [n] = novedadesDeRecordatorio({ recordatorio: r, mensaje: { id: 'm1' }, autor: 'Gonzalo', datos, canalRuta: '/equipo/chat', en: '2026-12-21T10:00:00Z' });
  assert.equal(n.texto, 'Gonzalo te recuerda');
  assert.equal(n.detalle, 'Forms · para el 22 de diciembre');
  assert.equal(n.proyecto, 'Encuesta');
  assert.equal(textoDelDia(r, '2026-12-22', new Map([['u', 'Ulises Rodas']])), 'Vence hoy: @[Ulises Rodas](persona:u) @[Forms](entregable:p1/e1)');
  assert.equal(textoDelDia(r, '2026-12-23'), null);
});
