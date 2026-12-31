import test from 'node:test';
import assert from 'node:assert/strict';
import { deFechaAFecha, lecturaDelPedido, operacionDelPedido, pedidoALaVista } from './pedidos-de-plazo.js';
import { novedadesDelCambio } from './novedades.js';
import './operaciones/index.js';
import { propuestasPendientes } from './operaciones/propuestas.js';
import { rangoMicro } from './domain.js';

test('una micro de varios días termina en la fecha pedida aunque cruce el fin de semana', () => {
  const actividad = { id: 'm', fecha: '2026-12-21', dias: 4 };
  for (const [fecha, inicio] of [['2026-12-28', '2026-12-23'], ['2026-12-30', '2026-12-25'], ['2027-01-04', '2026-12-30']]) {
    const { args } = operacionDelPedido({ tipo: 'micro', actividad, proyectoId: 'p', fecha });
    assert.equal(args.fecha, inicio);
    assert.equal(rangoMicro({ ...actividad, fecha: args.fecha }).fin, fecha);
  }
});

const HOY = '2026-12-30';
const conPedido = ({ fecha = '2026-12-31', antes = '2026-12-30', actual = antes, motivo = 'Falta una base', estado = 'comentarios', correccion = true } = {}) => ({
  responsables: [{ id: 'ana', nombre: 'Ana Rojas' }],
  proyectos: [{ id: 'p', nombre: 'Estudio', entregables: [{
    id: 'e', nombre: 'Matriz', fecha: correccion ? '2027-01-08' : actual, estado: 'en_curso', responsableIds: ['ana'],
    rondas: correccion ? [{ n: 1, enviadoEn: '2026-12-28T15:00:00Z', enviadoPor: 'ana', resultado: estado, plazoCorreccion: actual, cerradaEn: '2026-12-29T15:00:00Z' }] : [],
  }] }],
  propuestas: [{
    id: 'pr', estado: 'pendiente', autorId: 'ana', proyectoId: 'p', creadaEn: '2026-12-29T15:00:00Z',
    plazo: { tipo: 'entregable', id: 'e', proyectoId: 'p', fecha, antes, ...(correccion ? { correccion: true } : {}) },
    operaciones: [{ op: correccion ? 'entregable.mover_correccion' : 'entregable.mover_fecha', args: { proyectoId: 'p', entregableId: 'e', fecha, motivo, ...(correccion ? { ronda: 1 } : {}) } }],
  }],
});
const leer = (d) => lecturaDelPedido(d, d.propuestas[0]);

test('un pedido dice quién, qué, de qué fecha a cuál y por qué', () => {
  const l = leer(conPedido());
  assert.deepEqual([l.persona.nombre, l.que, l.nombre, l.correccion, l.antes, l.fecha, l.motivo], ['Ana Rojas', 'pide más plazo', 'Matriz', true, '2026-12-30', '2026-12-31', 'Falta una base']);
  assert.equal(leer(conPedido({ motivo: 'Más plazo para Ana Rojas' })).motivo, '', 'el motivo de relleno no se muestra');
  assert.equal(leer(conPedido({ fecha: '2026-12-29', correccion: false })).que, 'pide otra fecha');
  // Si la fecha cambió después del pedido, se lee la de hoy.
  assert.equal(leer(conPedido({ fecha: '2027-01-06', actual: '2027-01-04' })).antes, '2027-01-04');
  assert.equal(deFechaAFecha('2026-12-30', '2026-12-31'), 'del 30 al 31 dic');
  assert.equal(deFechaAFecha('2026-12-30', '2027-01-04'), 'del 30 dic al 4 ene');
});

test('un pedido se cierra solo cuando la entrega ya tiene esa fecha', () => {
  for (const correccion of [true, false]) {
    for (const actual of ['2026-12-31', '2027-01-04']) {
      const d = conPedido({ actual, correccion });
      assert.equal(leer(d), null);
      assert.deepEqual(propuestasPendientes(d), []);
      const pedido = pedidoALaVista(d, 'ana', 'entregable', 'e', HOY);
      assert.deepEqual([pedido.estado, pedido.quedo], ['cumplido', actual]);
      assert.equal(pedidoALaVista(d, 'ana', 'entregable', 'e', '2027-02-01'), null, 'pasada la fecha ya no se repite');
    }
    assert.equal(propuestasPendientes(conPedido({ correccion })).length, 1);
  }
  // La corrección ya se envió: no queda plazo que mover ni nada que decir.
  const enviada = conPedido();
  enviada.proyectos[0].entregables[0].rondas.push({ n: 2, enviadoEn: '2026-12-30T15:00:00Z', enviadoPor: 'ana', resultado: null });
  assert.deepEqual(propuestasPendientes(enviada), []);
  assert.equal(pedidoALaVista(enviada, 'ana', 'entregable', 'e', HOY), null);
});

test('un pedido para la entrega que después se devolvió se compara con la fecha que movería', () => {
  // La entrega era para el 30, se pidió el 4 y coordinación la devolvió con otro plazo.
  const devuelta = (plazoCorreccion) => {
    const d = conPedido({ correccion: false, fecha: '2027-01-04' });
    d.proyectos[0].entregables[0].rondas = conPedido({ actual: plazoCorreccion }).proyectos[0].entregables[0].rondas;
    return d;
  };
  assert.equal(leer(devuelta('2027-01-02')).antes, '2026-12-30', 'aceptar mueve la entrega, no la corrección');
  assert.equal(propuestasPendientes(devuelta('2027-01-02')).length, 1);
  // Con el plazo que pidió, no vuelve a salir como sugerencia de la misma fecha.
  assert.deepEqual(propuestasPendientes(devuelta('2027-01-04')), []);
  assert.equal(pedidoALaVista(devuelta('2027-01-04'), 'ana', 'entregable', 'e', HOY).quedo, '2027-01-04');
});

test('coordinación se entera del pedido con las dos fechas y el motivo', () => {
  const d = conPedido();
  const [n] = novedadesDelCambio({ ...d, propuestas: [] }, d, { autor: { personaId: 'ana', rol: 'equipo' } });
  assert.deepEqual([n.texto, n.detalle, n.proyecto], ['Ana Rojas pide más plazo para la corrección de "Matriz"', 'Del 30 al 31 de diciembre: Falta una base', 'Estudio']);
});
