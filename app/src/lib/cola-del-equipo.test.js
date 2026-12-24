import test from 'node:test';
import assert from 'node:assert/strict';
import { guardarCola, leerCola, puedenEsperar, sumarALaCola, vaciarCola } from './cola-del-equipo.js';

const paso = (pasoId, hecho) => ({ op: 'equipo.marcar_paso', args: { tipo: 'micro', id: 'm1', pasoId, hecho } });
const ctx = { personaId: 'ana', ahora: '2026-12-23T15:00:00.000Z' };

test('marcar y desmarcar el mismo paso no deja nada por enviar', () => {
  const cola = sumarALaCola(sumarALaCola([], [paso('p1', true), paso('p2', true)], ctx), [paso('p1', false)], ctx);
  assert.deepEqual(cola.map((x) => [x.args.pasoId, x.args.hecho]), [['p2', true]]);
});

test('avisar que terminó y arrepentirse sin conexión no deja nada por enviar', () => {
  const pedido = (op) => [{ op, args: { tipo: 'micro', id: 'm1' } }];
  const avisada = sumarALaCola(sumarALaCola([], [paso('p1', true)], ctx), pedido('equipo.avisar_terminada'), ctx);
  const retirada = sumarALaCola(avisada, pedido('equipo.retirar_aviso'), ctx);
  assert.deepEqual(retirada.map((x) => x.op), ['equipo.marcar_paso']);
  assert.deepEqual(sumarALaCola(retirada, pedido('equipo.avisar_terminada'), ctx).map((x) => x.op), ['equipo.marcar_paso', 'equipo.avisar_terminada']);
});

test('un envío o un pedido de plazo no esperan sin conexión', () => {
  assert.equal(puedenEsperar([paso('p1', true)]), true);
  assert.equal(puedenEsperar([{ op: 'equipo.pedir_plazo', args: {} }]), false);
  assert.equal(puedenEsperar([]), false);
});

test('se guarda en el navegador y caduca a la semana', () => {
  const datos = new Map();
  const almacen = { getItem: (k) => datos.get(k) ?? null, setItem: (k, v) => datos.set(k, v), removeItem: (k) => datos.delete(k) };
  guardarCola(sumarALaCola([], [paso('p1', true)], ctx), almacen);
  assert.equal(leerCola(almacen, Date.parse('2026-12-24T15:00:00Z')).length, 1);
  assert.equal(leerCola(almacen, Date.parse('2027-01-04T15:00:00Z')).length, 0);
  guardarCola([], almacen);
  assert.equal(datos.size, 0);
});

test('al volver envía lo propio; si se corta, lo que falta se queda', async () => {
  const cola = [...sumarALaCola([], [paso('p1', true), paso('p2', true), paso('p3', true)], ctx), ...sumarALaCola([], [paso('p1', true)], { ...ctx, personaId: 'beto' })];
  const pedidos = [];
  const r = await vaciarCola(cola, 'ana', async ([p]) => {
    pedidos.push(p.args.pasoId);
    if (p.args.pasoId === 'p1') return { ok: true, datos: { v: 1 } };
    if (p.args.pasoId === 'p2') return { ok: false, codigo: 'conflicto', error: 'Ya no existe' };
    return { ok: false, codigo: 'red' };
  });
  assert.deepEqual(pedidos, ['p1', 'p2', 'p3']);
  assert.deepEqual(r.quedan.map((x) => [x.personaId, x.args.pasoId]), [['ana', 'p3'], ['beto', 'p1']]);
  assert.deepEqual(r.rechazados.map((x) => x.error), ['Ya no existe']);
  assert.deepEqual(r.datos, { v: 1 });
});
