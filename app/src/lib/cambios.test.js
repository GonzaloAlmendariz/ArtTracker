import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aplicarCambios, calcularCambios, esListaConId, objetivoDeCambios, resumirCambios, validarCambios,
} from './cambios.js';
import { demoDataset } from './demo-dataset.js';
import { migrarDatos } from './domain.js';
import * as m from './mutators.js';

const demo = () => migrarDatos(demoDataset({ hoy: '2026-07-22' }));
const ida = (base, x) => aplicarCambios(base, calcularCambios(base, x));

test('sin diferencias no hay cambios', () => {
  const d = demo();
  assert.deepEqual(calcularCambios(d, d), []);
  assert.deepEqual(calcularCambios(d, structuredClone(d)), []);
});

test('un campo de un elemento viaja como un solo cambio con ruta por id', () => {
  const base = { proyectos: [{ id: 'p1', entregables: [{ id: 'e1', estado: 'pendiente' }, { id: 'e3', estado: 'pendiente' }] }] };
  const actual = structuredClone(base);
  actual.proyectos[0].entregables[1].estado = 'entregado';
  assert.deepEqual(calcularCambios(base, actual), [
    { op: 'poner', ruta: ['proyectos', { id: 'p1' }, 'entregables', { id: 'e3' }, 'estado'], valor: 'entregado' },
  ]);
});

test('listas sin id y escalares se reemplazan enteros', () => {
  const base = { feriados: ['2026-01-01'], ajustes: { x: 1 } };
  const actual = { feriados: ['2026-01-01', '2026-05-01'], ajustes: { x: 2 } };
  assert.deepEqual(calcularCambios(base, actual), [
    { op: 'poner', ruta: ['feriados'], valor: ['2026-01-01', '2026-05-01'] },
    { op: 'poner', ruta: ['ajustes', 'x'], valor: 2 },
  ]);
  assert.equal(esListaConId([{ id: 'a' }, { id: 'a' }]), false);
  assert.equal(esListaConId([{ id: 'a' }, 'b']), false);
});

test('ida y vuelta: aplicar los cambios sobre la base da exactamente lo nuevo (demo + mutaciones reales)', () => {
  const base = demo();
  const copia = structuredClone(base);
  const p = base.proyectos[0];
  const macro = base.macros.find((x) => x.proyectoId === p.id);
  const micro = base.micros[0];
  const entrada = base.bitacora[0];
  const mutaciones = [
    m.updProyecto(p.id, { nombre: 'Nombre nuevo del proyecto' }),
    m.addEntregable(p.id, { nombre: 'Informe nuevo', fecha: '2026-08-01' }),
    m.addProyecto({ nombre: 'Proyecto recién creado', codigo: 'PRN', cliente: 'Cliente', deadline: '2026-12-01' }),
    m.delProyecto(base.proyectos[1].id),
    m.updMacro(macro.id, { nombre: 'Macro renombrada' }),
    m.delMicro(micro.id),
    m.addEntrada({ proyectoId: p.id, tipo: 'avance', texto: 'Avance de prueba', fecha: '2026-07-22' }),
    m.delEntrada(entrada.id),
    m.addEvento({ titulo: 'Reunión', fecha: '2026-07-30', tipo: 'reunion' }),
    m.addResponsable({ nombre: 'Persona Nueva', rol: 'analista' }),
  ];
  let actual = base;
  for (const f of mutaciones) {
    const siguiente = f(actual);
    assert.deepEqual(ida(actual, siguiente).datos, siguiente);
    actual = siguiente;
  }
  assert.notDeepEqual(actual, base);
  const r = ida(base, actual);
  assert.deepEqual(r.datos, actual);
  assert.deepEqual(r.descartados, []);
  // La base no se toca.
  assert.deepEqual(base, copia);
});

test('ida y vuelta con reordenamientos aleatorios, altas y bajas', () => {
  let semilla = 7;
  const azar = () => { semilla = (semilla * 1103515245 + 12345) % 2147483648; return semilla / 2147483648; };
  for (let vuelta = 0; vuelta < 300; vuelta += 1) {
    const base = { lista: Array.from({ length: Math.floor(azar() * 8) }, (_, i) => ({ id: `x${i}`, v: i })) };
    let lista = base.lista.filter(() => azar() > 0.25).map((x) => (azar() > 0.7 ? { ...x, v: x.v + 100 } : x));
    for (let k = 0; k < Math.floor(azar() * 3); k += 1) lista.splice(Math.floor(azar() * (lista.length + 1)), 0, { id: `n${vuelta}-${k}`, v: -1 });
    lista = lista.sort(() => azar() - 0.5);
    const actual = { lista };
    assert.deepEqual(ida(base, actual).datos, actual, JSON.stringify({ base, actual }));
  }
});

test('mover usa pocos cambios: un elemento llevado al final es un solo mover', () => {
  const base = { l: [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }] };
  const actual = { l: [{ id: 'b' }, { id: 'c' }, { id: 'd' }, { id: 'a' }] };
  const cambios = calcularCambios(base, actual);
  assert.deepEqual(cambios, [{ op: 'mover', ruta: ['l', { id: 'a' }], despuesDe: 'd' }]);
  assert.deepEqual(aplicarCambios(base, cambios).datos, actual);
});

test('dos personas cambian cosas distintas: ambos cambios quedan en cualquier orden', () => {
  const B = demo();
  const p = B.proyectos[0];
  const ent = p.entregables[0];
  const A = m.updProyecto(p.id, { nombre: 'Cambio de A' })(B);
  const C = m.addEntrada({ proyectoId: B.proyectos[2].id, tipo: 'avance', texto: 'Nota de C', fecha: '2026-07-22' })(B);
  const cambiosA = calcularCambios(B, A);
  const cambiosC = calcularCambios(B, C);
  const ac = aplicarCambios(aplicarCambios(B, cambiosA).datos, cambiosC);
  const ca = aplicarCambios(aplicarCambios(B, cambiosC).datos, cambiosA);
  assert.deepEqual(ac.datos, ca.datos);
  assert.equal(ac.datos.proyectos[0].nombre, 'Cambio de A');
  assert.ok(ac.datos.bitacora.some((e) => e.texto === 'Nota de C'));
  assert.equal(ac.descartados.length + ca.descartados.length, 0);
  // Campos distintos del mismo entregable: los dos se conservan.
  const B2 = { proyectos: [{ id: 'p1', entregables: [{ id: 'e1', estado: 'pendiente', nombre: 'Informe' }] }] };
  const A2 = structuredClone(B2); A2.proyectos[0].entregables[0].estado = 'entregado';
  const C2 = structuredClone(B2); C2.proyectos[0].entregables[0].nombre = 'Informe final';
  const fusion = aplicarCambios(aplicarCambios(B2, calcularCambios(B2, A2)).datos, calcularCambios(B2, C2)).datos;
  assert.deepEqual(fusion.proyectos[0].entregables[0], { id: 'e1', estado: 'entregado', nombre: 'Informe final' });
  assert.ok(ent);
});

test('el mismo campo: gana el último en llegar', () => {
  const B = { a: { x: 1 } };
  const r = aplicarCambios(aplicarCambios(B, calcularCambios(B, { a: { x: 2 } })).datos, calcularCambios(B, { a: { x: 3 } }));
  assert.deepEqual(r.datos, { a: { x: 3 } });
});

test('uno borra lo que el otro edita: el cambio se descarta e informa, sin romper', () => {
  const B = { proyectos: [{ id: 'p1', entregables: [{ id: 'e1', estado: 'pendiente' }, { id: 'e2', estado: 'pendiente' }] }] };
  const borra = { proyectos: [{ id: 'p1', entregables: [{ id: 'e2', estado: 'pendiente' }] }] };
  const edita = structuredClone(B); edita.proyectos[0].entregables[0].estado = 'entregado';
  edita.proyectos[0].entregables[1].estado = 'en_revision';
  const vigente = aplicarCambios(B, calcularCambios(B, borra)).datos;
  const r = aplicarCambios(vigente, calcularCambios(B, edita));
  assert.deepEqual(r.datos, { proyectos: [{ id: 'p1', entregables: [{ id: 'e2', estado: 'en_revision' }] }] });
  assert.equal(r.descartados.length, 1);
  assert.deepEqual(r.descartados[0].ruta, ['proyectos', { id: 'p1' }, 'entregables', { id: 'e1' }, 'estado']);
  // Borrar algo ya borrado no es un problema; mover algo borrado se descarta.
  const dos = aplicarCambios(vigente, calcularCambios(B, borra));
  assert.deepEqual(dos.datos, vigente);
  assert.equal(dos.descartados.length, 0);
  const mover = aplicarCambios(vigente, [{ op: 'mover', ruta: ['proyectos', { id: 'p1' }, 'entregables', { id: 'e1' }], despuesDe: null }]);
  assert.equal(mover.descartados.length, 1);
});

test('dos altas a la vez en la misma lista: quedan las dos', () => {
  const B = { l: [{ id: 'a' }, { id: 'b' }] };
  const A = { l: [{ id: 'a' }, { id: 'nA' }, { id: 'b' }] };
  const C = { l: [{ id: 'a' }, { id: 'b' }, { id: 'nC' }] };
  const ac = aplicarCambios(aplicarCambios(B, calcularCambios(B, A)).datos, calcularCambios(B, C)).datos;
  const ca = aplicarCambios(aplicarCambios(B, calcularCambios(B, C)).datos, calcularCambios(B, A)).datos;
  assert.deepEqual(ac.l.map((x) => x.id), ['a', 'nA', 'b', 'nC']);
  assert.deepEqual(ca.l.map((x) => x.id), ['a', 'nA', 'b', 'nC']);
  // Alta tras un elemento que otro borró: va al final.
  const sinA = { l: [{ id: 'b' }] };
  const tras = aplicarCambios(sinA, [{ op: 'insertar', ruta: ['l', { id: 'z' }], valor: { id: 'z' }, despuesDe: 'a' }]).datos;
  assert.deepEqual(tras.l.map((x) => x.id), ['b', 'z']);
  // Alta con un id que ya existe: reemplazo en su lugar (reenviar es inocuo).
  const otra = aplicarCambios(ac, calcularCambios(B, A)).datos;
  assert.deepEqual(otra, ac);
});

test('mover concurrente con un alta conserva ambos', () => {
  const B = { l: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] };
  const A = { l: [{ id: 'c' }, { id: 'a' }, { id: 'b' }] };
  const C = { l: [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }] };
  const r = aplicarCambios(aplicarCambios(B, calcularCambios(B, C)).datos, calcularCambios(B, A)).datos;
  assert.deepEqual(r.l.map((x) => x.id).sort(), ['a', 'b', 'c', 'd']);
  assert.equal(r.l[0].id, 'c');
});

test('validar rechaza formas peligrosas o mal formadas', () => {
  assert.equal(validarCambios([{ op: 'poner', ruta: ['a'], valor: 1 }]), null);
  assert.match(validarCambios({}), /lista/);
  assert.match(validarCambios([{ op: 'poner', ruta: ['__proto__', 'x'], valor: 1 }]), /ruta/);
  assert.match(validarCambios([{ op: 'borrar', ruta: ['a'] }]), /desconocida/);
  assert.match(validarCambios([{ op: 'insertar', ruta: ['l', { id: 'a' }], valor: { id: 'b' } }]), /id/);
  assert.match(validarCambios([{ op: 'poner', ruta: [] }]), /ruta/);
});

test('resumen y objetivo para el registro de actividad', () => {
  const cambios = [
    { op: 'poner', ruta: ['proyectos', { id: 'p1' }, 'nombre'], valor: 'x' },
    { op: 'poner', ruta: ['proyectos', { id: 'p2' }, 'nombre'], valor: 'y' },
    { op: 'poner', ruta: ['proyectos', { id: 'p3' }, 'nombre'], valor: 'z' },
    { op: 'quitar', ruta: ['bitacora', { id: 'b1' }] },
  ];
  assert.equal(resumirCambios(cambios), '3 cambios en proyectos, 1 en bitacora');
  assert.deepEqual(objetivoDeCambios(cambios), { tipo: 'proyectos', id: 'p1' });
  assert.equal(objetivoDeCambios([{ op: 'poner', ruta: ['ajustes', 'x'], valor: 1 }]), null);
});

// Dos personas guardan casi a la vez sobre la misma versión de un entregable
// (dueño, 23 dic: "si dos guardan a la vez" se perdía el archivo enviado).
const conVersiones = (rondas) => ({ proyectos: [{ id: 'p1', entregables: [{ id: 'e1', estado: 'en_curso', ...(rondas ? { rondas } : {}) }] }] });
const versiones = (d) => d.proyectos[0].entregables[0].rondas;
const v1 = { n: 1, enviadoEn: '2026-12-21T20:00:00.000Z', resultado: 'comentarios', observaciones: [{ id: 'o1', estado: 'pendiente' }, { id: 'o2', estado: 'pendiente' }] };
const enviada = { n: 2, enviadoEn: '2026-12-23T15:00:00.000Z', enviadoPor: 'carla', cambios: 'ok', adjuntos: [{ id: 'a1', nombre: 'v2.pdf' }] };
const recibida = { n: 2, enviadoEn: '2026-12-23T15:00:30.000Z', enviadoPor: null, revisionDesde: '2026-12-23T15:00:30.000Z' };
const guardarLosDos = (base, primero, segundo) => aplicarCambios(ida(base, primero).datos, calcularCambios(base, segundo));

test('una versión enviada conserva su archivo si otra persona la registra a la vez', () => {
  for (const [previas, n] of [[[v1], 2], [null, 1]]) {
    const base = conVersiones(previas);
    const con = (v) => conVersiones([...(previas ?? []), { ...v, n }]);
    for (const [uno, otro] of [[enviada, recibida], [recibida, enviada]]) {
      const r = guardarLosDos(base, con(uno), con(otro));
      const ultima = versiones(r.datos).at(-1);
      assert.equal(versiones(r.datos).length, n);
      assert.deepEqual(ultima.adjuntos, enviada.adjuntos);
      assert.equal(ultima.enviadoPor, 'carla');
      assert.equal(ultima.revisionDesde, recibida.revisionDesde);
      assert.equal(r.choques[0].que, 'version');
      assert.deepEqual(r.descartados, []);
    }
  }
});

test('dos observaciones marcadas a la vez quedan las dos', () => {
  const base = conVersiones([v1]);
  const marcar = (id) => conVersiones([{ ...v1, observaciones: v1.observaciones.map((o) => (o.id === id ? { ...o, estado: 'resuelta' } : o)) }]);
  const r = guardarLosDos(base, marcar('o1'), marcar('o2'));
  assert.deepEqual(versiones(r.datos)[0].observaciones.map((o) => o.estado), ['resuelta', 'resuelta']);
  assert.deepEqual(r.choques, []);
});

test('enviar una versión mientras se corrige la anterior conserva las dos cosas', () => {
  const base = conVersiones([v1]);
  const r = guardarLosDos(base, conVersiones([v1, enviada]), conVersiones([{ ...v1, plazoCorreccion: '2026-12-28' }]));
  assert.deepEqual(versiones(r.datos), [{ ...v1, plazoCorreccion: '2026-12-28' }, enviada]);
});

test('dos respuestas distintas a la misma versión se informan', () => {
  const base = conVersiones([v1, enviada]);
  const responder = (resultado) => conVersiones([v1, { ...enviada, resultado }]);
  const r = guardarLosDos(base, responder('comentarios'), responder('aprobado'));
  assert.equal(versiones(r.datos)[1].resultado, 'aprobado');
  assert.deepEqual(r.choques.map((c) => [c.que, c.habia]), [['resultado', 'comentarios']]);
});

test('los cambios de una versión son válidos para el servidor y la ida y vuelta es exacta', () => {
  for (const [a, b] of [[null, [v1]], [[v1], [v1, enviada]], [[v1, enviada], [v1]], [[v1], null], [[], [v1]], [[v1, enviada], []]]) {
    const cambios = calcularCambios(conVersiones(a), conVersiones(b));
    assert.equal(validarCambios(cambios), null);
    assert.deepEqual(aplicarCambios(conVersiones(a), cambios).datos, conVersiones(b));
  }
  assert.match(validarCambios([{ op: 'quitar', ruta: ['rondas', { n: -1 }] }]), /ruta/);
});
