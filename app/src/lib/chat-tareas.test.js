import test from 'node:test';
import assert from 'node:assert/strict';
import { esTarea, estadoDeTarea, leerTarea, lineaDeCompromiso, piezaDeTarea } from './chat-tareas.js';

const msg = '/tarea revisar la base @[Diana Rivas](persona:r1) @[19 dic](fecha:2026-12-19) de @[Encuesta](proyecto:p1)';

test('leer un /tarea con persona, fecha y proyecto', () => {
  assert.ok(esTarea(msg));
  assert.ok(!esTarea('hola /tarea'));
  const t = leerTarea(msg);
  assert.deepEqual(t, { titulo: 'Revisar la base de Encuesta', proyectoId: 'p1', personaId: 'r1', personaNombre: 'Diana Rivas', fecha: '2026-12-19', fechaEtiqueta: '19 dic' });
  assert.equal(lineaDeCompromiso(t), '- [ ] Revisar la base de Encuesta @[Diana Rivas](persona:r1) @[19 dic](fecha:2026-12-19)');
});

test('el proyecto sale del canal o del entregable; sin proyecto ni texto, error', () => {
  assert.equal(leerTarea('/tarea llamar al cliente', { canal: 'p:p9' }).proyectoId, 'p9');
  assert.equal(leerTarea('/tarea ver @[Informe](entregable:p2/e5)').proyectoId, 'p2');
  assert.equal(leerTarea('/tarea ver @[Informe](entregable:p2/e5)').entregableId, 'e5');
  assert.match(leerTarea('/tarea llamar', { canal: 'general' }).error, /proyecto/);
  assert.match(leerTarea('/tarea   ', { canal: 'p:p9' }).error, /qué hay que hacer/);
  assert.match(leerTarea('/tarea x', { canal: 'p:zz', datos: { proyectos: [{ id: 'p1' }] } }).error, /ya no existe/);
});

test('estado de la tarjeta: compromiso o propuesta', () => {
  assert.equal(piezaDeTarea({ entradaId: 'b1' }), '@[Pendiente](tarea:b1)');
  assert.equal(piezaDeTarea({ propuestaId: 'prop1' }), '@[Pendiente propuesto](propuesta:prop1)');
  const datos = {
    bitacora: [{ id: 'b1', proyectoId: 'p1', texto: '- [x] Revisar @[Ana](persona:r1)' }],
    propuestas: [{ id: 'prop1', estado: 'pendiente', proyectoId: 'p1' }],
  };
  assert.equal(estadoDeTarea(datos, { clase: 'tarea', valor: 'b1' }).estado, 'hecha');
  assert.equal(estadoDeTarea(datos, { clase: 'propuesta', valor: 'prop1' }).estado, 'por_revisar');
  assert.equal(estadoDeTarea(datos, { clase: 'tarea', valor: 'otra' }).estado, 'desconocido');
});
