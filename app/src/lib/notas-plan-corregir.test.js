// Corregir una nota guardada corrige también lo que cambió en el plan.
import test from 'node:test';
import assert from 'node:assert/strict';
import { demoDataset } from './demo-dataset.js';
import { textoADocumento } from './bitacora-richtext.js';
import { aplicarLote } from './operaciones/index.js';
import { deIso } from './notas-plan/dias.js';
import { leerDocumento } from './notas-plan/documento.js';
import { pedidosDeNota } from './notas-plan/guardar.js';
import { crearTaller, leerNota } from './notas-plan/nota.js';
import { cambiosAlCorregir, datosAntesDeNota, lecturasAlCorregir, planAlEliminar } from './notas-plan/corregir.js';

const HOY = '2026-12-23';
const DEMO = demoDataset({ conReunion: true, hoy: HOY });
const pid = DEMO.proyectos.find((p) => p.codigo === 'SAT-2026').id;
const CTX = { canal: 'interfaz', ahora: '2026-12-23T15:00:00.000Z' };
const campo = (d) => d.macros.find((m) => m.proyectoId === pid && m.nombre === 'Trabajo de campo');
const lee = (data, texto, hoy, transforma = (x) => x) => {
  const taller = crearTaller(data, { hoy: deIso(hoy) });
  const doc = textoADocumento(texto);
  const documento = leerDocumento(doc);
  return { data, taller, doc, documento, hoy: deIso(hoy), nota: transforma(leerNota(taller, documento.texto, { base: pid }), taller) };
};
const guarda = (data, texto, hoy = HOY) => {
  const r = aplicarLote(data, pedidosDeNota(lee(data, texto, hoy)).pedidos, CTX);
  assert.ok(r.ok, r.errores?.join());
  return r.datos;
};
const corrige = (data, texto, { todo = false } = {}) => {
  const nota = data.bitacora.at(-1);
  const { datos: antes, movidas } = datosAntesDeNota(data, nota);
  const leida = pedidosDeNota({ ...lee(antes, texto, nota.fecha, (n, taller) => lecturasAlCorregir(nota, { taller, todo })(n)), solo: pid, tipo: nota.tipo });
  assert.ok(!leida.error, leida.error);
  return cambiosAlCorregir({ data, antes, nota, texto, leida, movidas, todo });
};
const aplica = (data, c, elecciones) => {
  const { pedidos, fuera, error } = c.pedidosCon(elecciones);
  assert.equal(error, undefined);
  assert.deepEqual(fuera, []);
  const r = aplicarLote(data, pedidos, CTX);
  assert.ok(r.ok, r.errores?.join());
  return r.datos;
};
const filas = (c) => c.filas.map((f) => [f.nombre, f.si, f.no, f.elegida]);

test('corregir la fecha escrita ofrece mover la actividad, y una tilde no pregunta nada', () => {
  const con = guarda(DEMO, 'El trabajo de campo termina el 27 de enero');
  assert.equal(campo(con).fin, '2027-01-27');
  assert.deepEqual(filas(corrige(con, 'El trabajo de campo términa el 27 de enero')), []);
  const c = corrige(con, 'El trabajo de campo termina el 29 de enero');
  assert.deepEqual(filas(c), [['Trabajo de campo', '29 ene', 'Dejar 27 ene', true]]);
  const si = aplica(con, c);
  assert.equal(campo(si).fin, '2027-01-29');
  const nota = si.bitacora.at(-1);
  assert.equal(nota.texto, 'El trabajo de campo termina el 29 de enero');
  assert.deepEqual([nota.plan[0].de, nota.plan[0].a, nota.plan[0].frase], [campo(DEMO).fin, '2027-01-29', 'El trabajo de campo termina el 29 de enero']);
  const no = aplica(con, c, { [c.filas[0].clave]: false });
  assert.equal(campo(no).fin, '2027-01-27');
  assert.equal(no.bitacora.at(-1).plan[0].a, '2027-01-27');
  assert.equal(no.bitacora.length, con.bitacora.length);
});

test('un plazo relativo cuenta desde el plan de antes, no se suma dos veces', () => {
  const con = guarda(DEMO, 'El trabajo de campo se atrasa cuatro días');
  const fin = campo(con).fin;
  assert.notEqual(fin, campo(DEMO).fin);
  assert.deepEqual(filas(corrige(con, 'El trabajo de campo se atrasa cuatro días.')), []);
  assert.equal(filas(corrige(con, 'El trabajo de campo se atrasa cinco días')).length, 1);
});

test('al quitar la frase se pregunta si la fecha vuelve', () => {
  const con = guarda(DEMO, 'El trabajo de campo termina el 27 de enero\nSe habló del presupuesto');
  const c = corrige(con, 'Se habló del presupuesto');
  assert.equal(c.filas.length, 1);
  assert.equal(c.filas[0].elegida, null);
  assert.equal(c.filas[0].no, 'Dejar 27 ene');
  const vuelve = aplica(con, c, { [c.filas[0].clave]: true });
  assert.equal(campo(vuelve).fin, campo(DEMO).fin);
  assert.deepEqual(vuelve.micros.map((m) => [m.id, m.fecha]), DEMO.micros.map((m) => [m.id, m.fecha]));
  assert.ok(!(vuelve.bitacora.at(-1).plan ?? []).some((x) => x.que === 'fecha'));
  assert.equal(campo(aplica(con, c, { [c.filas[0].clave]: false })).fin, '2027-01-27');
});

test('si otra nota la movió después, no se ofrece cambiarla y se dice cuál', () => {
  const una = guarda(DEMO, 'El trabajo de campo termina el 27 de enero');
  const dos = guarda(una, 'El trabajo de campo termina el 3 de febrero');
  const primera = dos.bitacora.at(-2);
  const { datos: antes, movidas } = datosAntesDeNota(dos, primera);
  const texto = 'El trabajo de campo termina el 29 de enero';
  const leida = pedidosDeNota({ ...lee(antes, texto, HOY), solo: pid, tipo: primera.tipo });
  const c = cambiosAlCorregir({ data: dos, antes, nota: primera, texto, leida, movidas });
  assert.equal(c.filas.length, 1);
  assert.match(c.filas[0].cambioDespues.motivo, /3 de febrero/);
  assert.equal(campo(aplica(dos, c)).fin, '2027-02-03');
});

test('una nota sin plan no cambia nada por lo que ya decía, salvo que se revise lo acordado', () => {
  const con = { ...DEMO, bitacora: [...DEMO.bitacora, { id: 'vieja', proyectoId: pid, tipo: 'avance', texto: 'El trabajo de campo termina el 27 de enero', fecha: HOY, autorId: null }] };
  assert.deepEqual(filas(corrige(con, 'El trabajo de campo termina el 27 de enero. Falta el informe')), []);
  const c = corrige(con, 'El trabajo de campo termina el 27 de enero', { todo: true });
  assert.equal(campo(aplica(con, c)).fin, '2027-01-27');
});

test('un pendiente que cambia de día se mueve, no se repite', () => {
  const con = guarda(DEMO, 'Bruno envía el avance del informe para el 4 de enero');
  const creado = con.bitacora.at(-1).plan.find((x) => x.que === 'pendiente');
  assert.ok(creado?.id, JSON.stringify(con.bitacora.at(-1).plan));
  const c = corrige(con, 'Bruno envía el avance del informe para el 6 de enero');
  const si = aplica(con, c);
  assert.equal(si.micros.length, con.micros.length);
  assert.equal(si.micros.find((m) => m.id === creado.id)?.fecha, '2027-01-06');
});

test('quitar una frase no borra una tarea que ya se terminó', () => {
  const con = guarda(DEMO, 'Bruno envía el avance del informe para el 4 de enero');
  const { id } = con.bitacora.at(-1).plan.find((x) => x.que === 'pendiente');
  assert.deepEqual(filas(corrige(con, 'Sin novedades')).map((f) => f[1]), ['Quitarlo del plan']);
  const r = aplicarLote(con, [{ op: 'actividad.cambiar_estado', args: { tipo: 'micro', id, estado: 'hecha' } }], CTX);
  const hecha = r.ok ? r.datos : { ...con, micros: con.micros.map((m) => (m.id === id ? { ...m, estado: 'hecha' } : m)) };
  const c = corrige(hecha, 'Sin novedades');
  assert.ok(c.filas[0].cambioDespues);
  const queda = aplica(hecha, c);
  assert.equal(queda.micros.find((m) => m.id === id)?.estado, 'hecha');
  assert.ok(queda.bitacora.at(-1).plan.some((x) => x.id === id), 'la nota sigue unida a ella');
});

test('quitar la frase de una espera ofrece dejar de esperar; si ya llegó, queda', () => {
  const con = guarda(DEMO, 'Esperamos la lista de colegios de la oficina para el 5 de enero');
  const { id } = con.bitacora.at(-1).plan.find((x) => x.que === 'espera');
  const suyo = (d) => d.proyectos.find((p) => p.id === pid).insumos.find((i) => i.id === id);
  const c = corrige(con, 'Sin novedades');
  assert.deepEqual(filas(c).map((f) => f.slice(1)), [['Dejar de esperarlo', 'Seguir esperándolo', null]]);
  assert.equal(suyo(aplica(con, c, { [c.filas[0].clave]: true })), undefined);
  const sigue = aplica(con, c, { [c.filas[0].clave]: false });
  assert.ok(suyo(sigue) && sigue.bitacora.at(-1).plan.some((x) => x.id === id));
  const llego = aplicarLote(con, [{ op: 'insumo.recibir', args: { proyectoId: pid, insumoId: id, fecha: HOY } }], CTX).datos;
  assert.equal(suyo(aplica(llego, corrige(llego, 'Sin novedades'))).estado, 'recibido');
});

test('al eliminar una nota, sus cambios en el plan pueden volver atrás', () => {
  const con = guarda(DEMO, 'El trabajo de campo termina el 27 de enero. Bruno envía el avance del informe para el 4 de enero. Esperamos la lista de colegios de la oficina para el 5 de enero');
  const nota = con.bitacora.at(-1);
  const plan = planAlEliminar(con, nota);
  assert.ok(plan.sePuede);
  assert.deepEqual(plan.quedan, []);
  assert.ok(plan.cambios.length >= 3, JSON.stringify(plan.cambios));
  const vuelta = plan.deshacer(con);
  const fechas = (d) => [...d.macros.map((m) => [m.id, m.inicio, m.fin]), ...d.micros.map((m) => [m.id, m.fecha, m.dias])];
  assert.deepEqual(fechas(vuelta), fechas(DEMO));
  assert.deepEqual(vuelta.proyectos.map((p) => p.insumos?.length ?? 0), DEMO.proyectos.map((p) => p.insumos?.length ?? 0));
});

test('al eliminar una nota, lo que otra cambió después se conserva', () => {
  const una = guarda(DEMO, 'El trabajo de campo termina el 27 de enero');
  const dos = guarda(una, 'El trabajo de campo termina el 3 de febrero');
  const plan = planAlEliminar(dos, dos.bitacora.at(-2));
  assert.ok(plan.quedan.some((c) => c.nombre === 'Trabajo de campo'));
  assert.equal(campo(plan.deshacer(dos)).fin, '2027-02-03');
});

test('un pendiente que alguien movió después no se vuelve a mover al corregir la nota', () => {
  const con = guarda(DEMO, 'Bruno envía el avance del informe para el 4 de enero');
  const { id } = con.bitacora.at(-1).plan.find((x) => x.que === 'pendiente');
  const movido = aplicarLote(con, [{ op: 'actividad.mover', args: { tipo: 'micro', id, fecha: '2027-01-05' } }], CTX).datos;
  const c = corrige(movido, 'Bruno envía el avance del informe para el 6 de enero');
  assert.ok(c.filas[0].cambioDespues);
  assert.equal(aplica(movido, c).micros.find((m) => m.id === id).fecha, '2027-01-05');
  // Lo que movió la propia nota al corregirla sí se puede volver a corregir.
  const una = aplica(con, corrige(con, 'Bruno envía el avance del informe para el 6 de enero'));
  const dos = aplica(una, corrige(una, 'Bruno envía el avance del informe para el 7 de enero'));
  assert.equal(dos.micros.find((m) => m.id === id).fecha, '2027-01-07');
});

test('eliminar una nota no deja sin empezar lo que ya estaba en curso', () => {
  const m = campo(DEMO);
  const data = { ...DEMO, macros: DEMO.macros.map((x) => (x.id === m.id ? { ...x, estado: 'en_curso' } : x)) };
  const con = guarda(data, 'Empezó el trabajo de campo');
  assert.equal(campo(planAlEliminar(con, con.bitacora.at(-1)).deshacer(con)).estado, 'en_curso');
  // Terminarla y arrepentirse también la deja en curso.
  const lista = guarda(data, 'Terminó el trabajo de campo');
  const nota = lista.bitacora.at(-1);
  if (campo(lista).estado === 'hecha') {
    assert.equal(campo(datosAntesDeNota(lista, nota).datos).estado, 'en_curso');
    assert.equal(campo(planAlEliminar(lista, nota).deshacer(lista)).estado, 'en_curso');
  } else assert.fail('la nota no terminó la actividad');
});

test('una nota que ya estaba por atender se puede corregir y sumar otro pendiente sin fecha', () => {
  const una = guarda(DEMO, 'Bruno debe enviar el listado de colegios');
  assert.equal(una.bitacora.at(-1).seguimientoEstado, 'requiere_accion');
  const dos = aplica(una, corrige(una, 'Bruno debe enviar el listado de colegios. Carla debe pedir los permisos'));
  assert.equal(dos.bitacora.at(-1).seguimientoEstado, 'requiere_accion');
  assert.equal(dos.bitacora.at(-1).plan.length, 2);
});
