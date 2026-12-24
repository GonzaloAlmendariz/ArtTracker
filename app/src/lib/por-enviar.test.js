import test from 'node:test';
import assert from 'node:assert/strict';
import { crearBackendNube } from './backend-nube.js';
import { PREFIJO, crearPorEnviar } from './por-enviar.js';

function almacenFalso() {
  const m = new Map();
  return {
    get length() { return m.size; }, key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k),
  };
}
const nota = (id) => ({ id, texto: `Nota ${id}` });
const base = { proyectos: [], bitacora: [nota('b1')] };

// Un servidor mínimo que se puede desconectar.
function servidor(estado = 200) {
  const s = { red: true, estado, datos: structuredClone(base), envios: 0 };
  s.fetchImpl = async (ruta, { method = 'GET', body } = {}) => {
    if (!s.red) throw new TypeError('Failed to fetch');
    if (method === 'GET') return new Response(JSON.stringify(s.datos), { status: 200, headers: { etag: `"${s.envios}"`, ...(s.quien ? { 'x-arttracker-quien': s.quien } : {}) } });
    if (s.estado !== 200) return new Response('{"error":"no"}', { status: s.estado });
    s.envios += 1;
    const { aplicarCambios } = await import('./cambios.js');
    s.datos = aplicarCambios(s.datos, JSON.parse(body).cambios).datos;
    return new Response(JSON.stringify({ ok: true, version: `"${s.envios}"`, fusionado: false }), { status: 200 });
  };
  return s;
}
const abrir = (s, almacen, pestana = 'a') => crearBackendNube({ fetchImpl: s.fetchImpl, porEnviar: crearPorEnviar({ almacen, pestana }) });
const conNota = (d, id) => ({ ...d, bitacora: [nota(id), ...d.bitacora] });

test('una nota guardada sin conexión sigue ahí al recargar y llega al servidor', async () => {
  const s = servidor();
  const almacen = almacenFalso();
  const antes = abrir(s, almacen);
  const datos = conNota(await antes.load(), 'b2');
  s.red = false;
  await assert.rejects(antes.save(datos), (e) => e.sinConexion === true);
  assert.deepEqual(antes.notasSinEnviar(datos), ['b2']);
  s.red = true;
  // Se cerró y se volvió a abrir, sin que se enviara nada.
  const despues = abrir(s, almacen, 'z');
  const abiertos = await despues.load();
  assert.deepEqual(abiertos.bitacora.map((n) => n.id), ['b2', 'b1']);
  await despues.save(abiertos);
  assert.deepEqual(s.datos.bitacora.map((n) => n.id), ['b2', 'b1']);
  assert.equal(almacen.length, 0);
});

test('el mismo guardado se repite al volver la conexión y no deja nada pendiente', async () => {
  const s = servidor();
  const almacen = almacenFalso();
  const b = abrir(s, almacen);
  const datos = conNota(await b.load(), 'b2');
  s.red = false;
  await assert.rejects(b.save(datos));
  assert.equal(almacen.key(0), `${PREFIJO}a`);
  s.red = true;
  await b.save(datos);
  assert.equal(s.datos.bitacora.length, 2);
  assert.equal(almacen.length, 0);
});

test('una pestaña con conexión no borra lo que a otra le falta enviar', async () => {
  const s = servidor();
  const almacen = almacenFalso();
  const [a, b] = [abrir(s, almacen, 'a'), abrir(s, almacen, 'b')];
  const deA = conNota(await a.load(), 'b2');
  const deB = conNota(await b.load(), 'b3');
  s.red = false;
  await assert.rejects(a.save(deA));
  s.red = true;
  await b.save(deB);
  assert.equal(almacen.key(0), `${PREFIJO}a`);
});

test('un cambio que el servidor no acepta no vuelve en cada apertura', async () => {
  const s = servidor(400);
  const almacen = almacenFalso();
  const b = abrir(s, almacen);
  await assert.rejects(b.save(conNota(await b.load(), 'b2')), (e) => e.rechazado === true);
  assert.equal(almacen.length, 0);
});

test('lo guardado a medias o ajeno en el almacén se ignora', () => {
  const almacen = almacenFalso();
  almacen.setItem(`${PREFIJO}x`, '{"cambios":[{"op":"borrar"}]}');
  almacen.setItem(`${PREFIJO}y`, 'no es json');
  assert.equal(crearPorEnviar({ almacen, pestana: 'a' }).ponerEncima(base), base);
});

test('lo que dejó otra persona en el mismo equipo no se envía con otra sesión', async () => {
  const s = servidor();
  const almacen = almacenFalso();
  s.quien = 'ana';
  const ana = abrir(s, almacen);
  const datos = conNota(await ana.load(), 'b2');
  s.red = false;
  await assert.rejects(ana.save(datos));
  s.red = true;
  s.quien = 'luis';
  const luis = abrir(s, almacen);
  const deLuis = await luis.load();
  assert.deepEqual(deLuis.bitacora.map((n) => n.id), ['b1']);
  await luis.save(conNota(deLuis, 'b3'));
  s.quien = 'ana';
  assert.deepEqual((await abrir(s, almacen).load()).bitacora.map((n) => n.id).sort(), ['b1', 'b2', 'b3']);
});
