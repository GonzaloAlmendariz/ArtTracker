// Revisar, subsanar, esperar y dejar como está, dicho como se cuenta en el día.
import test from 'node:test';
import assert from 'node:assert/strict';
import { demoDataset } from './demo-dataset.js';
import { aIso, deIso } from './notas-plan/dias.js';
import { textoADocumento } from './bitacora-richtext.js';
import { leerDocumento } from './notas-plan/documento.js';
import { aplicarLote } from './operaciones/index.js';
import { pedidosDeNota } from './notas-plan/guardar.js';
import { anclaDe, crearTaller, leerNota, loLeido } from './notas-plan/nota.js';
import { conSuDia } from './notas-plan/por-confirmar.js';

const HOY = '2026-12-22';
const data = demoDataset({ hoy: HOY });
const id = (nombre) => data.responsables.find((r) => r.nombre === nombre).id;
const [uno, dos] = data.proyectos;
const modelo = data.macros[0];
const actividad = (pid, clave, nombre, inicio, fin, quien, estado = 'pendiente') => ({
  ...modelo, id: clave, proyectoId: pid, nombre, inicio, fin, estado, historial: [], espera: null, responsableId: id(quien), responsableIds: [id(quien)], predecesoraClave: null,
});
const paso = (pid, macroId, clave, nombre, fecha, quien, estado = 'pendiente') => ({
  id: clave, proyectoId: pid, macroId, nombre, fecha, fechaFin: null, dias: 1, estado, responsableId: id(quien), responsableIds: [id(quien)], predecesoraClave: null,
});
Object.assign(uno, { codigo: 'SAT-2026', nombre: 'Encuesta de satisfacción', cliente: 'Municipalidad', entregables: [], insumos: [], deadline: '2027-02-26' });
Object.assign(dos, { codigo: 'DOC-CAPA', nombre: 'Capacitación docente', cliente: 'Fundación', entregables: [], insumos: [], deadline: '2027-02-26' });
data.proyectos = [uno, dos];
data.macros = [
  actividad(uno.id, 'base', '1er entregable: base limpia y codificada', '2026-12-18', '2026-12-22', 'Bruno', 'en_curso'),
  actividad(uno.id, 'segundo', '2do entregable: informe, programa y bitácora', '2026-12-22', '2026-12-30', 'Bruno'),
  actividad(uno.id, 'abierta', 'Codificación de la pregunta abierta', '2027-01-04', '2027-01-15', 'Bruno'),
  actividad(uno.id, 'presentacion', 'Presentación a la Municipalidad', '2027-02-01', '2027-02-05', 'Carla'),
  actividad(dos.id, 'formularios', 'Formularios a partir del instrumento', '2026-12-18', '2026-12-23', 'Hugo', 'en_curso'),
  actividad(dos.id, 'graficos', 'Propuesta de gráficos', '2027-01-11', '2027-01-15', 'Hugo'),
];
data.micros = [
  paso(uno.id, 'base', 'base-revision', 'Revisión de la base', '2026-12-19', 'Carla', 'hecha'),
  paso(uno.id, 'base', 'base-subsanacion', 'Subsanación de la base', '2026-12-21', 'Bruno', 'hecha'),
  paso(uno.id, 'base', 'base-revision-2', 'Revisión 2 de la base', '2026-12-22', 'Carla'),
  paso(uno.id, 'base', 'base-envio', 'Envío de la base a la Municipalidad', '2026-12-22', 'Carla'),
  paso(dos.id, 'formularios', 'form-revision', 'Revisión de los formularios', '2026-12-21', 'Carla', 'hecha'),
  paso(dos.id, 'formularios', 'form-subsanacion', 'Subsanación de los formularios', '2026-12-23', 'Hugo'),
  paso(dos.id, 'formularios', 'form-revision-2', 'Revisión 2 de los formularios', '2026-12-23', 'Carla'),
  paso(dos.id, 'graficos', 'graf-comentarios', 'Comentarios de la Fundación', '2027-01-15', 'Carla'),
];
data.bitacora = [];
const taller = crearTaller(data, { hoy: deIso(HOY), yoId: id('Carla') });
const leer = (texto, pid = uno.id, anclas = []) => leerNota(taller, texto, { base: pid, anclas });
const dice = (texto, pid) => leer(texto, pid).lecturas.filter((x) => x.op.o !== 'sobre' || x.op.igual).map((x) => {
  const op = loLeido(x);
  return [x.op.o === 'duda' ? `¿${op.o}` : op.igual ? 'igual' : op.o, ...(op.t ? [op.t.split(':').pop()] : []), ...(op.q ? [op.q] : []), ...(op.r ?? op.de ? [op.r ?? op.de] : []), ...(Number.isFinite(op.v) ? [aIso(op.v).slice(5)] : [])];
});

test('enviar mis comentarios es haberlo revisado, y no el envío del plan', () => {
  assert.deepEqual(dice('Ya envié mis comentarios a Bruno sobre el primer entregables, subsana mis comentarios para hoy.'), [
    ['hecho', 'base-revision-2'], ['pend', 'base', 'Subsanar los comentarios del 1er entregable: base limpia y codificada', 'Bruno', '12-22'],
  ]);
  for (const texto of ['Bruno ya tiene mis comentarios del primer entregable.', 'Le pasé mis observaciones de la base a Bruno.']) assert.deepEqual(dice(texto), [['hecho', 'base-revision-2']], texto);
  // Con los comentarios ya levantados sí es el envío, y los del cliente no son una revisión.
  assert.deepEqual(dice('Envié la base a la Municipalidad con los comentarios levantados.'), [['hecho', 'base-envio']]);
  assert.deepEqual(dice('La Municipalidad me envió sus comentarios de la base.'), []);
});

test('la segunda revisión no se da por hecha si falta subsanar la primera', () => {
  for (const texto of ['Hugo ya tiene mis comentarios sobre los xlsforms, los subsana mañana.', 'Revisé los formularios, Hugo los subsana mañana.']) assert.deepEqual(dice(texto, dos.id), [['igual', 'form-subsanacion']], texto);
  assert.deepEqual(dice('Ya le envié mis comentarios a Hugo sobre los formularios, los corrige para el lunes.', dos.id), [['fin', 'form-subsanacion', '12-28']]);
});

test('el nombre del otro proyecto a medio decir y con errores', () => {
  const texto = 'Ya envié mis comentarios a Bruno sobre el primer entregable. Hugo tmsbien ya tiene mis comnentaiors sobre los xlsforms de capacita, los subsana mañana.';
  const { lecturas } = leer(texto);
  assert.deepEqual(lecturas.filter((x) => x.op.o === 'hecho').map((x) => [x.pid, x.op.t]), [[uno.id, 'micro:base-revision-2']]);
  assert.deepEqual(lecturas.filter((x) => x.op.igual).map((x) => [x.pid, x.op.t]), [[dos.id, 'micro:form-subsanacion']]);
});

test('lo que alguien no podrá terminar deja la actividad en espera', () => {
  for (const texto of [
    'Bruno no podrá terminar el programa del segundo entregable por lo que estamos a la espera.',
    'Bruno no pudo terminar el programa del segundo entregable y seguimos a la espera.',
  ]) assert.deepEqual(dice(texto), [['enespera', 'segundo', 'el programa', 'Bruno']], texto);
  assert.deepEqual(dice('Bruno no podrá terminar la codificación, así que estamos a la espera.'), [['enespera', 'abierta', 'que la termine', 'Bruno']]);
});

test('"todo va conforme a lo planeado" se entiende y no mueve nada', () => {
  for (const texto of ['Todo va conforme a lo planeado', 'Seguimos de acuerdo al cronograma.', 'Todo sigue igual.', 'La Municipalidad preguntó por la entrega y le dije que no hay cambios.']) assert.deepEqual(dice(texto), [['igual']], texto);
  assert.deepEqual(dice('La codificación va según lo planeado.'), [['igual', 'abierta']]);
  assert.deepEqual(dice('Si todo va según lo planeado, hablamos el lunes.').filter(([o]) => o === 'igual'), []);
  assert.deepEqual(dice('Todo sigue igual, pero la codificación pasa al 18 de enero.').map(([o]) => o), ['¿fin']);
  const plan = (texto) => taller.conCambios(taller.de(uno.id).base, leer(texto).lecturas).t.map((t) => [t.a, t.b, t.hecho]);
  assert.deepEqual(plan('Todo va conforme a lo planeado'), plan('Hola'));
});

test('lo que ya no se hace es una decisión, entera', () => {
  assert.deepEqual(dice('Codificación ya no se hace, al final van en un anexo del informe'), [['dec', 'Codificación ya no se hace, al final van en un anexo del informe']]);
  assert.deepEqual(dice('La codificación ya no se hace.'), [['dec', 'La codificación ya no se hace']]);
  assert.deepEqual(dice('Bruno ya no va a la reunión.'), []);
});

test('un plazo que empieza y termina hoy se pregunta, y lo que depende de él lo espera', () => {
  const texto = 'Bruno debe realizar un comparación  de con el año anterior desde hoy hasta el 22 de diciembre. De ello depdne la presentación.';
  assert.deepEqual(dice(texto), [
    ['¿pend', 'Realizar una comparación con el año anterior', 'Bruno', '12-22'],
    ['enespera', 'presentacion', 'realizar una comparación con el año anterior', 'Bruno'],
  ]);
  const duda = leer(texto).lecturas.find((x) => x.op.o === 'duda');
  assert.deepEqual(duda.opciones.map((o) => aIso(o.v)), ['2026-12-22', '2027-01-22']);
  // Al elegir enero se corrige lo escrito, y lo que espera ya sabe para cuándo.
  const cambio = conSuDia(texto, duda, duda.opciones[1]);
  const bien = texto.slice(0, cambio.i) + cambio.t + texto.slice(cambio.i + cambio.l);
  assert.match(bien, /hasta el 22 de enero\./);
  assert.deepEqual(dice(bien).map((x) => [x[0], x.at(-1)]), [['pend', '01-22'], ['enespera', '01-22']]);
  // Cualquier otra fecha se escribe como estaba dicha.
  const otra = conSuDia(texto, duda, { ...duda.op.c, v: deIso('2027-01-08') });
  assert.match(texto.slice(0, otra.i) + otra.t + texto.slice(otra.i + otra.l), /hasta el 8 de enero\./);
  // Si era hoy, queda confirmado sin tocar el texto.
  assert.equal(conSuDia(texto, duda, duda.opciones[0]), null);
  const confirmado = leer(texto, uno.id, [anclaDe(duda, duda.opciones[0])]).lecturas.filter((x) => x.op.o !== 'sobre').map((x) => [x.op.o, aIso(x.op.v)]);
  assert.deepEqual(confirmado, [['pend', '2026-12-22'], ['enespera', '2026-12-22']]);
  assert.deepEqual(dice('La presentación depende de eso.'), []);
});

test('se guarda lo que se vio: sin cambios, la decisión entera y qué espera a qué', () => {
  const guardar = (texto) => {
    const doc = textoADocumento(texto);
    const documento = leerDocumento(doc);
    const r = pedidosDeNota({ data, taller, doc, documento, nota: leerNota(taller, documento.texto, { base: uno.id }), hoy: deIso(HOY) });
    const hecho = aplicarLote(data, r.pedidos, { canal: 'interfaz' });
    assert.ok(hecho.ok, JSON.stringify(hecho.errores));
    return { datos: hecho.datos, nota: hecho.datos.bitacora.at(-1) };
  };
  const igual = guardar('Todo va conforme a lo planeado');
  assert.deepEqual(igual.nota.plan.map((c) => [c.que, c.nombre]), [['sin_cambios', undefined]]);
  assert.deepEqual(igual.datos.macros, data.macros);
  assert.deepEqual(guardar('La codificación ya no se hace, van en un anexo.').nota.plan.filter((c) => c.que === 'decision').map((c) => c.nombre), ['La codificación ya no se hace, van en un anexo']);
  const { datos } = guardar('Bruno prepara la comparación con el año anterior para el 22 de enero y de eso depende la presentación.');
  const espera = datos.macros.find((m) => m.id === 'presentacion').espera;
  assert.equal(espera.hasta, '2027-01-22');
  // Si lo debe alguien del equipo se sabe; si es de fuera, también.
  const enEspera = (nota) => nota.plan.find((c) => c.que === 'en_espera');
  assert.equal(enEspera(datos.bitacora.at(-1)).delEquipo, true);
  assert.equal(enEspera(guardar('La Municipalidad no podrá terminar los cruces de la presentación por lo que estamos a la espera.').nota).delEquipo, undefined);
  assert.ok(datos.micros.some((m) => m.nombre === 'Preparar la comparación con el año anterior' && m.fecha === '2027-01-22'));
});
