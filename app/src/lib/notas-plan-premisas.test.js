import test from 'node:test';
import assert from 'node:assert/strict';
import { demoDataset } from './demo-dataset.js';
import { textoADocumento } from './bitacora-richtext.js';
import { aplicarLote } from './operaciones/index.js';
import { aIso, deIso } from './notas-plan/dias.js';
import { leerDocumento } from './notas-plan/documento.js';
import { filasDelPlan, loQueFalta } from './notas-plan/filas.js';
import { pedidosDeNota } from './notas-plan/guardar.js';
import { horaDicha, horasEn } from './notas-plan/horas.js';
import { cambiosDe, crearTaller, leerNota, loLeido } from './notas-plan/nota.js';

const HOY = '2026-12-22';
const hoy = deIso(HOY);
const data = demoDataset({ hoy: HOY });
const proyecto = data.proyectos.find((p) => p.codigo === 'SAT-2026');
const persona = (nombre) => data.responsables.find((r) => r.nombre === nombre).id;
const modelo = data.macros.find((m) => m.proyectoId === proyecto.id);
const macro = (id, nombre, inicio, fin, quien, tras = null) => ({
  ...modelo, id, nombre, inicio, fin, estado: 'pendiente', historial: [], espera: null, responsableId: persona(quien), responsableIds: [persona(quien)], predecesoraClave: tras && `macro:${tras}`,
});
const paso = (id, macroId, nombre, dia, quien) => ({
  id, proyectoId: proyecto.id, macroId, nombre, fecha: dia, fechaFin: null, dias: 1, estado: 'pendiente', responsableId: persona(quien), responsableIds: [persona(quien)], predecesoraClave: null,
});
// Un plan corto: los formularios, la matriz, las tablas y dos informes.
Object.assign(proyecto, { cliente: 'Municipalidad', entregables: [], insumos: [], deadline: '2027-02-26' });
data.macros = [
  macro('m-form', 'Formularios de docentes', '2026-12-21', '2026-12-23', 'Bruno'),
  macro('m-matriz', 'Matriz de códigos', '2026-12-28', '2027-01-08', 'Bruno', 'm-form'),
  macro('m-avance', 'Informe de avance', '2027-01-11', '2027-01-13', 'Carla'),
  macro('m-tablas', 'Tablas por región', '2027-01-11', '2027-01-20', 'Bruno', 'm-matriz'),
  macro('m-final', 'Informe final', '2027-01-21', '2027-01-29', 'Carla', 'm-tablas'),
];
data.micros = [
  paso('p-borrador', 'm-matriz', 'Borrador de la matriz', '2026-12-28', 'Bruno'),
  paso('p-revision', 'm-matriz', 'Revisión de la matriz', '2027-01-06', 'Carla'),
  paso('p-envio', 'm-matriz', 'Envío de la matriz a la Municipalidad', '2027-01-08', 'Carla'),
];
data.bitacora = [];
const taller = crearTaller(data, { hoy, yoId: persona('Carla') });
const { base } = taller.de(proyecto.id);
const nombre = (id) => base.t.find((t) => t.id === id)?.n;
const leer = (texto) => leerNota(taller, texto, { base: proyecto.id });
const ops = (texto) => leer(texto).lecturas.map((x) => x.op).filter((op) => op.o !== 'sobre');
const enEspera = (texto) => ops(texto).filter((op) => op.o === 'enespera').map((op) => [nombre(op.t), op.q, op.de, ...(op.v ? [aIso(op.v)] : [])]);
// Cómo queda el plan, solo lo que cambió, con la primera opción de lo que se pregunta.
const queda = (texto) => Object.fromEntries(taller.conCambios(base, leer(texto).lecturas.map((x) => ({ op: loLeido(x) }))).t
  .filter((t) => t.kind === 'macro' && (t.a !== t.a0 || t.b !== t.b0)).map((t) => [t.n, `${aIso(t.a).slice(5)} ${aIso(t.b).slice(5)}`]));
function guardar(texto) {
  const doc = textoADocumento(texto);
  const documento = leerDocumento(doc);
  const { pedidos } = pedidosDeNota({ data, taller, doc, documento, nota: leer(documento.texto), hoy });
  const hecho = aplicarLote(data, pedidos, { canal: 'interfaz' });
  assert.ok(hecho.ok, JSON.stringify(hecho.errores));
  return { datos: hecho.datos, nota: hecho.datos.bitacora.at(-1) };
}

test('lo que no puede empezar queda en espera de lo que falta', () => {
  for (const texto of [
    'La Municipalidad no manda los cruces, por lo que Bruno no puede empezar las tablas.',
    'La Municipalidad todavía no entrega los cruces así que no podemos avanzar con las tablas.',
    'Bruno no puede hacer las tablas porque la Municipalidad no envió los cruces.',
    'Las tablas no se pueden empezar sin los cruces de la Municipalidad.',
  ]) assert.deepEqual(enEspera(texto), [['Tablas por región', 'los cruces', 'Municipalidad']], texto);
  assert.deepEqual(enEspera('La Municipalidad no manda los cruces, los envía el 8 de enero, por lo que Bruno no puede empezar las tablas.'), [['Tablas por región', 'los cruces', 'Municipalidad', '2027-01-08']]);
  // Lo que falta puede ser el campo, y frenar más de una actividad.
  assert.deepEqual(enEspera('El campo aún no ha terminado, por lo que Bruno no puede hacer la matriz ni las tablas.'), [
    ['Matriz de códigos', 'que termine el campo', 'Campo'], ['Tablas por región', 'que termine el campo', 'Campo'],
  ]);
  // Sin decir qué falta, la frase queda como está.
  assert.deepEqual(enEspera('Bruno no puede hacer las tablas hoy.'), []);
});

test('la actividad en espera lo dice en su fila, no cuenta como atraso y se guarda', () => {
  const texto = 'La Municipalidad no manda los cruces, por lo que Bruno no puede empezar las tablas.';
  const plan = taller.conCambios(base, cambiosDe(leer(texto), proyecto.id));
  const { filas } = filasDelPlan(plan, { hoy, dif: taller.dif });
  const fila = filas.find((f) => f.ref === 'm-tablas');
  assert.equal(fila.dice, 'En espera');
  assert.deepEqual(fila.falta, { que: 'Faltan los cruces', de: 'Municipalidad', v: null });
  assert.deepEqual(loQueFalta({ q: 'que termine el campo', de: 'Campo' }), { que: 'Falta que termine el campo', de: '', v: null });
  assert.equal(loQueFalta({ q: 'Carta de permiso', de: 'Municipalidad' }).que, 'Falta la carta de permiso');
  assert.deepEqual(queda(texto), {});
  const { datos, nota } = guardar(texto);
  const tablas = datos.macros.find((m) => m.id === 'm-tablas');
  assert.deepEqual([tablas.espera.que, tablas.espera.de, tablas.fin], ['los cruces', 'Municipalidad', '2027-01-20']);
  assert.deepEqual(nota.plan.map(({ que, id, a, de }) => [que, id, a, de]), [['en_espera', 'm-tablas', 'los cruces', 'Municipalidad']]);
  // Lo que se espera no se dibuja como la actividad que lo espera.
  assert.deepEqual(leer(texto).capsulas.filter((c) => c.k === 'act').map((c) => texto.slice(c.i, c.i + c.l)), ['tablas']);
});

test('"todas las demás" corre cada una esos días, menos la que se deja aparte', () => {
  assert.deepEqual(queda('Todas las demás actividades se atrasan 1 día menos el informe final.'), {
    'Formularios de docentes': '12-21 12-24', 'Matriz de códigos': '12-29 01-11', 'Informe de avance': '01-12 01-14', 'Tablas por región': '01-12 01-21',
  });
  // La que se nombra con su propia fecha no se corre dos veces.
  const dicho = queda('Los formularios pasan al lunes 28. Todo lo demás se atrasa un día, excepto el informe final.');
  assert.deepEqual(dicho, { 'Formularios de docentes': '12-21 12-28', 'Matriz de códigos': '12-29 01-11', 'Informe de avance': '01-12 01-14', 'Tablas por región': '01-12 01-21' });
});

test('si lo que se deja aparte puede ser más de una cosa, se pregunta cuál', () => {
  const [duda] = leer('Todas las demás se atrasan un día, menos el informe.').lecturas.filter((x) => x.op.o === 'duda');
  assert.deepEqual(new Set(duda.opciones.map((op) => nombre(op.t))), new Set(['Informe de avance', 'Informe final']));
  assert.deepEqual(duda.opciones.map((op) => [op.o, op.k, op.menos]), duda.opciones.map((op) => ['siguen', 1, [op.t]]));
  // Mientras se confirma, el plan enseña la opción marcada; sin confirmar no cambia nada.
  const corridas = (op) => taller.conCambios(base, [{ op }]).t.filter((t) => t.kind === 'macro' && t.b !== t.b0).length;
  assert.deepEqual([corridas(duda.op), corridas({ ...duda.op, mirando: true })], [0, 4]);
});

test('"lo que sigue" son las que dependen, con los días que se dicen', () => {
  // Una semana son cinco días de trabajo. El informe de avance no depende de las tablas.
  assert.deepEqual(queda('La matriz termina el 4 de enero y lo que sigue se adelanta 7 días.'), {
    'Matriz de códigos': '12-28 01-04', 'Tablas por región': '01-04 01-13', 'Informe final': '01-14 01-22',
  });
  assert.deepEqual(queda('Las tablas se atrasan 2 días, pero lo que sigue se mantiene.'), { 'Tablas por región': '01-11 01-22' });
});

test('un paso que se pospone usa los días libres antes de mover a los demás', () => {
  const texto = 'Bruno no entregó la matriz, lo cual significa que se pospone hasta el 30 de diciembre.';
  const plan = taller.conCambios(base, cambiosDe(leer(texto), proyecto.id));
  const de = (ref) => aIso(plan.t.find((t) => t.ref === ref).b).slice(5);
  assert.deepEqual([de('p-borrador'), de('p-revision'), de('p-envio'), de('m-matriz')], ['12-30', '01-06', '01-08', '01-08']);
});

test('la hora se lee y queda con su fecha', () => {
  const horas = (t) => horasEn(t).map((h) => h.v);
  assert.deepEqual(horas('Se envía a las 5pm.'), ['17:00']);
  assert.deepEqual(horas('Nos vemos a las 10 de la mañana o a las 3 y media'), ['10:00', '15:30']);
  assert.deepEqual(horas('Queda para el mediodía, a las 17:30 hrs'), ['17:30']);
  assert.deepEqual(horas('Faltan las 5 encuestas del 28 y 3 horas de trabajo'), []);
  assert.equal(horaDicha('17:00'), '5:00 p. m.');
  const { datos, nota } = guardar('El borrador de la matriz se entrega el 28 de diciembre a las 5pm.');
  assert.deepEqual(nota.plan.map(({ que, id, de, a, hora }) => [que, id, de, a, hora]), [['fecha', 'p-borrador', '2026-12-28', '2026-12-28', '17:00']]);
  assert.equal(datos.micros.find((m) => m.id === 'p-borrador').fecha, '2026-12-28');
});

test('"la matriz pasa al 13, menos las tablas": lo que se deja aparte no se arrastra', () => {
  assert.deepEqual(queda('La matriz pasa al 13 de enero.'), { 'Matriz de códigos': '12-28 01-13', 'Tablas por región': '01-14 01-25', 'Informe final': '01-26 02-03' });
  for (const texto of ['La matriz pasa al 13 de enero, menos las tablas.', 'La matriz se atrasa tres días, salvo las tablas.', 'La Municipalidad llamó. La matriz pasa al 13 de enero, menos las tablas.']) {
    assert.deepEqual(queda(texto), { 'Matriz de códigos': '12-28 01-13' }, texto);
    assert.ok(!leer(texto).lecturas.some((x) => x.op.o === 'duda' && x.opciones.some((o) => nombre(o.t) === 'Tablas por región')), texto);
  }
  const { datos } = guardar('La matriz pasa al 13 de enero, menos las tablas.');
  assert.deepEqual(['m-matriz', 'm-tablas'].map((id) => datos.macros.find((m) => m.id === id).fin), ['2027-01-13', '2027-01-20']);
});
