import test from 'node:test';
import assert from 'node:assert/strict';
import { estadoDelCiclo, etapasDelCiclo, lecturaDePlazo, observacionesDeRonda } from './ciclo-a-la-vista.js';
import { leerDevolucion } from './devolucion.js';

const HOY = '2026-12-22';
const obs = (textos) => textos.map((texto, i) => ({ id: `o${i + 1}`, texto, estado: 'pendiente' }));
const devuelta = (n, extra = {}) => ({ n, enviadoEn: '2026-12-21T16:00:00Z', enviadoPor: 'g', resultado: 'comentarios', comentarios: 'x', observaciones: obs(['x']), plazoCorreccion: HOY, cerradaEn: '2026-12-22T15:00:00Z', ...extra });
const abierta = (n) => ({ n, enviadoEn: '2026-12-22T18:00:00Z', enviadoPor: 'g', revisionDesde: null, resultado: null });
const resumen = (e) => etapasDelCiclo(e, HOY).map((x) => `${x.nombre}:${x.estado}`);

test('devuelto: la etapa actual es la subsanación y sigue la versión 2', () => {
  const e = { estado: 'en_curso', fecha: '2026-12-23', rondas: [devuelta(1)] };
  assert.deepEqual(resumen(e), ['Versión 1:hecha', 'Observaciones, ronda 1:hecha', 'Subsanación:actual', 'Versión 2:pendiente', '¿Visto bueno?:por-definir', 'Entrega:pendiente']);
  assert.equal(etapasDelCiclo(e, HOY)[2].cuando, 'Hasta hoy');
  assert.equal(etapasDelCiclo(e, HOY)[4].cuando, 'O más observaciones y versión 3');
  assert.equal(estadoDelCiclo(e, HOY).texto, 'En subsanación');
  assert.equal(estadoDelCiclo(e, '2026-12-23').texto, 'Subsanación atrasada');
});

test('la versión subsanada llega y pasa a tu revisión', () => {
  const e = { estado: 'en_revision', fecha: '2026-12-23', rondas: [devuelta(1), abierta(2)] };
  assert.deepEqual(resumen(e), ['Versión 1:hecha', 'Observaciones, ronda 1:hecha', 'Versión 2:hecha', 'Tu revisión:actual', '¿Visto bueno?:por-definir', 'Entrega:pendiente']);
  assert.equal(etapasDelCiclo(e, HOY)[4].cuando, 'O más observaciones y versión 3');
});

test('con tres versiones solo salen las dos últimas; aprobado, toca la entrega', () => {
  const e = { estado: 'aprobado', fecha: '2026-12-23', rondas: [devuelta(1), devuelta(2), { ...abierta(3), resultado: 'visto_bueno', cerradaEn: '2026-12-22T20:00:00Z' }] };
  assert.deepEqual(resumen(e), ['Versión 2:hecha', 'Observaciones, ronda 2:hecha', 'Versión 3:hecha', 'Visto bueno:hecha', 'Entrega:actual']);
});

test('el plazo dice la fecha y cuánto queda', () => {
  assert.deepEqual(lecturaDePlazo(HOY, HOY), { fecha: 'Hoy', resto: null, vencido: false });
  assert.equal(lecturaDePlazo('2026-12-26', HOY).resto, 'Quedan 4 días');
  assert.equal(lecturaDePlazo('2026-12-21', HOY).resto, '1 día de atraso');
  assert.equal(lecturaDePlazo(null, HOY), null);
});

test('una devolución antigua separa saludo, puntos con su lista y despedida', () => {
  const l = leerDevolucion({ observaciones: obs([
    'Hola, Ana. Muy buen trabajo.', 'Falta completar la codificación. Toma en cuenta la ronda 3.', 'También hay respuestas por cambiar:',
    'En el caso 1, "Otro"', 'En el caso 2, "Esposa"', 'Por último, faltaría quitar los nombres.', 'Cuando termines, me mandas la base.',
  ]) });
  assert.deepEqual(l.apertura.map((p) => p.texto), ['Hola, Ana. Muy buen trabajo.']);
  assert.deepEqual(l.puntos.map((p) => p.ids), [['o2'], ['o3', 'o4', 'o5'], ['o6']]);
  assert.equal(l.puntos[0].detalle, 'Toma en cuenta la ronda 3.');
  assert.equal(l.puntos[1].detalle, '- En el caso 1, "Otro"\n- En el caso 2, "Esposa"');
  assert.equal(l.cierre.length, 1);
});

test('una devolución con mensaje deja las observaciones como se escribieron', () => {
  const l = leerDevolucion({ mensaje: 'Hola, Ana.\nSi tuvieras alguna duda me avisas.', observaciones: [{ id: 'o1', texto: 'Cambiar esto:', detalle: '', estado: 'resuelta' }, { id: 'o2', texto: 'Otra', estado: 'pendiente', atendidaEn: 'x', atendidaPor: 'a' }] });
  assert.equal(l.apertura.length, 1);
  assert.equal(l.cierre.length, 1);
  assert.deepEqual(l.puntos.map((p) => [p.resuelta, p.atendidaPor]), [[true, null], [false, 'a']]);
});

test('todo saludo no se pierde y un comentario de corrido no se marca', () => {
  assert.equal(leerDevolucion({ observaciones: obs(['Buen trabajo']) }).puntos.length, 1);
  const o = observacionesDeRonda({ ...devuelta(1), observaciones: undefined, comentarios: 'Uno\nDos' });
  assert.equal(o.marcable, false);
  assert.equal(o.puntos.length, 2);
  assert.equal(observacionesDeRonda(abierta(1)), null);
});

test('una lista sin mensaje conserva cada observación, aunque parezca despedida o subtítulo', () => {
  const l = leerDevolucion({ observaciones: obs(['Corregir los totales:', 'Los porcentajes', 'Cuando termines, adjunta el libro de códigos']) });
  assert.deepEqual(l.puntos.map((p) => p.ids), [['o1'], ['o2'], ['o3']]);
  assert.equal(l.cierre.length, 0);
});
