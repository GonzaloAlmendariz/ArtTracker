import test from 'node:test';
import assert from 'node:assert/strict';
import { crearCola } from './chat-cola.js';

const almacenFalso = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
};
const HOY = Date.parse('2026-12-23T15:00:00Z');
const msj = (id, extra = {}) => ({ id, canal: 'general', texto: id, en: new Date(HOY).toISOString(), provisional: true, ...extra });
const listo = () => new Promise((r) => { setTimeout(r, 5); });
const red = { ok: false, codigo: 'red' };
const nueva = (enviar, extra = {}) => {
  const cola = crearCola({ enviar, almacen: almacenFalso(), ahora: () => HOY, ...extra });
  cola.usar('p:a');
  return cola;
};

test('sin conexión el mensaje se queda, sigue al recargar y los siguientes salen en orden', async () => {
  let conRed = false;
  const enviados = [];
  const enviar = async (m) => { if (!conRed) return red; enviados.push(m.id); return { ok: true, mensaje: { id: `s-${m.id}`, envio: m.id } }; };
  const almacen = almacenFalso();
  const cola = nueva(enviar, { almacen });
  cola.agregar(msj('uno'));
  await listo();
  cola.agregar(msj('dos'));
  await listo();
  assert.deepEqual(cola.mensajes().map((m) => [m.id, m.fallo?.codigo]), [['uno', 'red'], ['dos', 'red']]);

  const ajena = crearCola({ enviar, almacen, ahora: () => HOY });
  ajena.usar('p:b');
  assert.equal(ajena.mensajes().length, 0, 'otra persona en el mismo equipo no lo ve');

  // Una hora después no sale solo: lo decide quien lo escribió.
  conRed = true;
  const recargada = nueva(enviar, { almacen, ahora: () => HOY + 3_600_000 });
  await listo();
  assert.equal(enviados.length, 0);
  assert.equal(recargada.mensajes().length, 2);
  recargada.reintentar('dos');
  await listo();
  assert.deepEqual(enviados, ['uno', 'dos']);
  assert.equal(recargada.mensajes().length, 0);
});

test('al volver la conexión, lo reciente sale solo', async () => {
  let conRed = false;
  const cola = nueva(async (m) => (conRed ? { ok: true, mensaje: { id: `s-${m.id}` } } : red));
  cola.agregar(msj('uno'));
  await listo();
  conRed = true;
  cola.reanudar();
  await listo();
  assert.equal(cola.mensajes().length, 0);
});

test('uno rechazado no detiene a los demás; sin su cita borrada puede salir', async () => {
  const cola = nueva(async (m) => (m.respondeA ? { ok: false, estado: 400, codigo: 'respuesta', error: 'Ya no está.' } : { ok: true, mensaje: { id: `s-${m.id}` } }));
  cola.agregar(msj('uno', { respondeA: { id: 'x' } }));
  cola.agregar(msj('dos'));
  await listo();
  assert.deepEqual(cola.mensajes().map((m) => m.id), ['uno']);
  assert.equal(cola.mensajes()[0].fallo.rechazo, true);
  cola.reanudar();
  await listo();
  assert.equal(cola.mensajes().length, 1, 'un rechazo no se repite solo');
  cola.reintentar('uno');
  await listo();
  assert.equal(cola.mensajes().length, 0);
});

test('una respuesta sin mensaje o que tarda demasiado no se da por enviada', async () => {
  const pagina = nueva(async () => ({ ok: true }));
  pagina.agregar(msj('uno'));
  await listo();
  assert.equal(pagina.mensajes()[0].fallo.codigo, 'sesion');
  const lenta = nueva(() => new Promise(() => {}), { espera: 1 });
  lenta.agregar(msj('uno'));
  await listo();
  assert.ok(lenta.mensajes()[0].fallo);
  lenta.yaLlegaron([{ id: 's1', envio: 'uno' }]);
  assert.equal(lenta.mensajes().length, 0, 'si al final llegó, deja de decir que falta');
});

test('si el equipo no deja guardar, el mensaje no se pierde mientras la app siga abierta', async () => {
  const lleno = { getItem: () => null, setItem: () => { throw new Error('lleno'); }, removeItem: () => {} };
  const cola = nueva(async () => red, { almacen: lleno });
  cola.agregar(msj('uno'));
  cola.agregar(msj('dos'));
  await listo();
  assert.equal(cola.mensajes().length, 2);
});

test('repetir la misma orden lleva la misma clave hasta que se cumple', () => {
  const cola = nueva(async () => red);
  const uno = cola.claveDeOrden('general', '/tarea x');
  assert.equal(cola.claveDeOrden('general', '/tarea x'), uno);
  assert.notEqual(cola.claveDeOrden('general', '/tarea y'), uno);
  cola.ordenHecha('general');
  assert.notEqual(cola.claveDeOrden('general', '/tarea y'), uno);
});
