import test from 'node:test';
import assert from 'node:assert/strict';
import { textoADocumento } from './bitacora-richtext.js';
import { demoDataset } from './demo-dataset.js';
import { updMacro } from './mutators.js';
import { deIso } from './notas-plan/dias.js';
import { leerDocumento } from './notas-plan/documento.js';
import { pedidosDeNota } from './notas-plan/guardar.js';
import { crearTaller, leerNota } from './notas-plan/nota.js';
import { aplicarLote } from './operaciones/index.js';
import { conEncabezados, desdeBorradorAnterior, diaPorProyecto, diasDelReporte, reporteEnTexto, notasDelReporte, notasGenerales, pasoEnElDia } from './reporte-del-dia.js';

const HOY = '2026-12-22';
const data = demoDataset({ hoy: HOY, conReporte: true });
const proyecto = (codigo) => data.proyectos.find((p) => p.codigo === codigo);
const taller = crearTaller(data, { hoy: deIso(HOY) });

function guardar(texto, { base = null } = {}) {
  const doc = textoADocumento(texto);
  const documento = leerDocumento(doc);
  const nota = leerNota(taller, documento.texto, { base, aparte: true });
  const r = pedidosDeNota({ data, taller, doc, documento, nota, hoy: deIso(HOY), reporte: true });
  return { ...r, nota, despues: r.error ? data : aplicarLote(data, r.pedidos, { canal: 'interfaz' }).datos };
}

test('de cada proyecto, lo que pasó ese día y lo que viene, sin repetir', () => {
  const filas = diaPorProyecto(data, { fecha: HOY });
  assert.ok(filas.some((f) => f.paso.length));
  assert.ok(filas.some((f) => f.viene.length));
  for (const f of filas) {
    const nombres = f.paso.filter((c) => c.nombre && c.que !== 'fecha').map((c) => c.nombre);
    assert.equal(new Set(nombres).size, nombres.length, f.proyecto.nombre);
  }
  const reportado = filas.flatMap((f) => f.paso).find((c) => c.quienes?.length && c.motivo);
  assert.ok(reportado, 'lo que avisó el equipo, con su nota');
});

test('un cambio cuenta en su día y no en el siguiente', () => {
  const macro = data.macros.find((m) => m.proyectoId === proyecto('SAT-2026').id && m.estado !== 'hecha' && m.fin > HOY);
  const movida = updMacro(macro.id, { fin: '2027-02-10' }, { motivo: 'Falta la autorización' })(data);
  const conDia = (cuando) => ({ ...movida, macros: movida.macros.map((m) => (m.id === macro.id ? { ...m, historial: m.historial.map((h, i, todos) => (i === todos.length - 1 ? { ...h, cuando } : h)) } : m)) });
  const paso = (cuando, fecha) => pasoEnElDia(conDia(cuando), proyecto('SAT-2026'), fecha).filter((c) => c.que === 'fecha' && c.nombre === macro.nombre);
  assert.deepEqual(paso('2026-12-21T15:00:00.000Z', '2026-12-21').map((c) => [c.a, c.motivo]), [['2027-02-10', 'Falta la autorización']]);
  assert.deepEqual(paso('2026-12-21T15:00:00.000Z', '2026-12-22'), []);
  assert.deepEqual(paso('2026-12-22T15:00:00.000Z', '2026-12-21'), []);
});

test('una sola hoja deja una nota tipo reporte en cada proyecto y mueve su plan', () => {
  const r = guardar('SAT-2026:\nEl trabajo de campo termina el 29 de enero porque faltan encuestadores.\n\nDIG-2026:\nSe revisó el cuestionario.');
  assert.equal(r.error, undefined);
  assert.deepEqual(notasDelReporte(r.despues, HOY).map((n) => [n.proyectoId, n.texto]), [
    [proyecto('SAT-2026').id, 'El trabajo de campo termina el 29 de enero porque faltan encuestadores.'],
    [proyecto('DIG-2026').id, 'Se revisó el cuestionario.'],
  ]);
  assert.equal(r.despues.macros.find((m) => m.proyectoId === proyecto('SAT-2026').id && m.nombre === 'Trabajo de campo').fin, '2027-01-29');
});

test('lo que va antes de un proyecto, o bajo "Adicionales", espera a que se diga de cuál es', () => {
  const { nota } = guardar('Llamé al proveedor.\nSAT-2026:\nTodo en orden.\nAdicionales:\nPreparar la charla.');
  const de = (t) => nota.partes.find((p) => p.t.includes(t)).pid;
  assert.equal(de('proveedor'), null);
  assert.equal(de('Todo en orden'), proyecto('SAT-2026').id);
  assert.equal(de('charla'), null);
  // En una nota suelta "Varios:" sigue siendo de su proyecto.
  const suelta = leerNota(taller, 'SAT-2026:\nTodo en orden.\nVarios:\nPreparar la charla.', { base: null });
  assert.equal(suelta.partes.find((p) => p.t.includes('charla')).pid, proyecto('SAT-2026').id);
});

test('un reporte pegado reconoce sus títulos, se escriban como se escriban', () => {
  const nombre = proyecto('DIG-2026').nombre;
  const texto = conEncabezados(`1. Proyecto ${nombre}\n- Se revisó el cuestionario\n\n**SAT 2026:** el campo sigue\nEnviar la base a SAT-2026.\n## ${nombre.toUpperCase()}\nOtra cosa`, data.proyectos);
  assert.equal(texto, 'DIG-2026:\n- Se revisó el cuestionario\n\nSAT-2026:\nel campo sigue\nEnviar la base a SAT-2026.\nDIG-2026:\nOtra cosa');
});

test('lo que estaba a medio escribir pasa a la hoja nueva', () => {
  const [sat, dig] = [proyecto('SAT-2026'), proyecto('DIG-2026')];
  const texto = desdeBorradorAnterior({
    proyectoIds: [sat.id, dig.id, 'borrado'], textos: { [sat.id]: '- Uno\n- Dos', [dig.id]: ' ', borrado: 'x' }, texto: '', sinProyecto: [{ titulo: 'Adicionales', texto: 'Tres' }],
  }, data.proyectos);
  assert.equal(texto, 'SAT-2026:\n- Uno\n- Dos\n\nAdicionales:\nTres');
  assert.equal(desdeBorradorAnterior(null, data.proyectos), '');
});

test('la nota general de cada persona sale en su día', () => {
  const generales = notasGenerales(data, HOY);
  assert.ok(generales.length > 0);
  assert.ok(generales.every((n) => n.texto && data.responsables.some((r) => r.id === n.responsableId)));
  assert.deepEqual(notasGenerales(data, '2026-12-01'), []);
  assert.deepEqual(notasGenerales({ reportesDia: [{ fecha: HOY, responsableId: 'r', general: '  ' }] }, HOY), []);
});

test('primero lo que cambia algo, y los días que lleva en espera', () => {
  const pasos = diaPorProyecto(data, { fecha: HOY }).map((f) => f.paso.filter((c) => c.que === 'reportado').map((c) => c.avance));
  const orden = ['trabada', 'reprogramada', 'terminada', 'avance', 'extra', 'nada'];
  for (const avances of pasos) assert.deepEqual(avances, [...avances].sort((a, b) => orden.indexOf(a) - orden.indexOf(b)));
  const espera = diaPorProyecto(data, { fecha: HOY }).flatMap((f) => f.paso).find((c) => c.avance === 'trabada');
  assert.equal(espera.dato, 'En espera, 5 días');
  // Con otro estado en medio, la cuenta empieza de nuevo.
  const ayer = '2026-12-21';
  const cortada = { ...data, reportesDia: data.reportesDia.map((r) => (r.fecha === ayer ? { ...r, tareas: r.tareas.map((t) => (t.clave === espera.clave ? { ...t, avance: 'avance' } : t)) } : r)) };
  assert.equal(diaPorProyecto(cortada, { fecha: HOY }).flatMap((f) => f.paso).find((c) => c.avance === 'trabada').dato, 'En espera');
});

test('la tira lleva cinco días hábiles, con los que tienen reporte y los que faltan', () => {
  const feriado = { ...data, feriados: [...(data.feriados ?? []), { fecha: '2026-12-18', nombre: 'Feriado' }] };
  const { dias, antes, despues } = diasDelReporte(data, { fecha: HOY, hoy: HOY });
  assert.deepEqual(dias.map((d) => [d.fecha, d.estado]), [
    ['2026-12-16', 'listo'], ['2026-12-17', 'listo'], ['2026-12-18', 'falta'], ['2026-12-21', 'listo'], ['2026-12-22', null],
  ]);
  assert.equal(antes, '2026-12-15');
  assert.equal(despues, null);
  assert.deepEqual(diasDelReporte(feriado, { fecha: HOY, hoy: HOY }).dias.map((d) => d.fecha), ['2026-12-15', '2026-12-16', '2026-12-17', '2026-12-21', '2026-12-22']);
  // Al pasar a la tanda anterior, la flecha de vuelta lleva a hoy.
  const otra = diasDelReporte(data, { fecha: antes, hoy: HOY });
  assert.equal(otra.dias.at(-1).fecha, antes);
  assert.equal(otra.despues, HOY);
  // Un sábado escrito también está.
  assert.ok(diasDelReporte(data, { fecha: '2026-12-19', hoy: HOY }).dias.some((d) => d.fecha === '2026-12-19'));
});

test('el día se copia como texto, un proyecto debajo del otro', () => {
  const r = guardar('SAT-2026:\nSe revisó el cuestionario.\n\nDIG-2026:\nEl equipo preparó la muestra.');
  assert.equal(reporteEnTexto(r.despues, HOY), `${proyecto('SAT-2026').nombre}:\nSe revisó el cuestionario.\n\n${proyecto('DIG-2026').nombre}:\nEl equipo preparó la muestra.`);
});

test('lo que el equipo pasó a otro día no se anuncia con la fecha anterior', () => {
  const data = demoDataset({ hoy: '2026-12-22', conReporte: true });
  const filas = diaPorProyecto(data, { fecha: '2026-12-22' });
  const pasadas = filas.flatMap((f) => f.paso.filter((c) => c.a && c.que === 'reportado').map((c) => c.clave));
  assert.ok(pasadas.length);
  assert.deepEqual(filas.flatMap((f) => f.viene.map((v) => v.id)).filter((id) => pasadas.includes(id)), []);
});

test('lo anotado en la reunión del día va en una línea y no se vuelve a crear', () => {
  const pid = proyecto('SAT-2026').id;
  const texto = 'Carla envía la base el 5 de enero. Bruno llama a la imprenta. El trabajo de campo está en riesgo.';
  const doc = textoADocumento(texto);
  const documento = leerDocumento(doc);
  const r = pedidosDeNota({ data, taller, doc, documento, nota: leerNota(taller, texto, { base: pid }), hoy: deIso(HOY), reunion: { id: 'reu-1' } });
  assert.equal(r.error, undefined);
  const lote = aplicarLote(data, r.pedidos, { canal: 'interfaz' });
  const datos = { ...lote.datos, bitacora: lote.datos.bitacora.map((n) => (data.bitacora.some((x) => x.id === n.id) ? n : { ...n, tipo: 'reunion' })).filter((n) => n.id !== 'b-demo-reunion-hoy') };
  const linea = pasoEnElDia(datos, proyecto('SAT-2026'), HOY).filter((c) => c.que === 'reunion');
  assert.deepEqual(linea.map((c) => [c.dato, c.items.length]), [['2 encargos, 1 problema', 3]]);
  assert.deepEqual(linea[0].quienes.map((id) => data.responsables.find((x) => x.id === id).nombre).sort(), ['Bruno', 'Carla']);
  assert.deepEqual(pasoEnElDia(datos, proyecto('DIG-2026'), HOY).filter((c) => c.que === 'reunion'), []);
  const otra = (t) => leerNota(crearTaller(datos, { hoy: deIso(HOY) }), t, { base: pid }).lecturas.map((x) => x.op);
  assert.deepEqual(otra('Carla envía la base el 5 de enero.').map((x) => x.o), ['cambia'], 'es el mismo encargo');
  assert.deepEqual(otra('Bruno llama a la imprenta.'), [{ o: 'sobre', igual: true, anotado: 'Llamar a la imprenta' }]);
  assert.equal(otra('Carla llama a la imprenta.')[0].o, 'pend');
});

test('lo entregado de madrugada sale en el reporte de esa noche', () => {
  const satisfaccion = { ...proyecto('SAT-2026'), entregables: [{ id: 'x', nombre: 'Base final', rondas: [{ n: 1, enviadoEn: '2026-12-23T07:10:00.000Z' }] }] };
  const recibido = (dia) => pasoEnElDia(data, satisfaccion, dia).filter((c) => c.nombre === 'Base final').length;
  assert.equal(recibido(HOY), 1);
  assert.equal(recibido('2026-12-23'), 0);
});
