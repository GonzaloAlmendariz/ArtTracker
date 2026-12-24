// Frases que se leían al revés o con otro sentido (24 dic 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import { textoADocumento } from './bitacora-richtext.js';
import { demoDataset } from './demo-dataset.js';
import { deIso } from './notas-plan/dias.js';
import { leerDocumento } from './notas-plan/documento.js';
import { pedidosDeNota } from './notas-plan/guardar.js';
import { crearTaller, leerNota } from './notas-plan/nota.js';

const HOY = '2026-12-23';
const data = demoDataset({ hoy: HOY });
const hoy = deIso(HOY);
const taller = crearTaller(data, { hoy });
const base = data.proyectos.find((p) => p.codigo === 'SAT-2026').id;
const lee = (texto) => {
  const doc = textoADocumento(texto);
  const documento = leerDocumento(doc);
  const nota = leerNota(taller, documento.texto, { base, anclas: [], aclarar: true });
  return { nota, pedidos: pedidosDeNota({ data, taller, doc, documento, nota, hoy }).pedidos };
};
const creadas = (texto) => lee(texto).pedidos.filter((p) => p.op === 'micro.crear').map((p) => [p.args.nombre, p.args.fecha]);

test('lo que no se va a hacer no crea una actividad', () => {
  for (const texto of ['El 24 no se trabaja', 'No se envía la base el 28', 'No vamos a hacer la prueba el 28']) assert.deepEqual(creadas(texto), [], texto);
  assert.deepEqual(creadas('Se envía la base el 28'), [['Enviar la base', '2026-12-28']]);
  assert.deepEqual(creadas('No se envía la base hasta el 28'), [['Enviar la base', '2026-12-28']]);
});

test('"Agregar una micro de…" se llama como lo que se agrega', () => {
  assert.deepEqual(creadas('Agregar una micro de prueba de tablets el 4 de enero'), [['Prueba de tablets', '2027-01-04']]);
  assert.deepEqual(creadas('Agregar una actividad: "Validar tablas" el 28'), [['Validar tablas', '2026-12-28']]);
  assert.deepEqual(creadas('Agregar la tarea de Bruno para el 28'), [['Agregar la tarea de Bruno', '2026-12-28']]);
});

test('contar cuántas van no da nada por recibido ni por terminado', () => {
  for (const texto of ['Tenemos 230 de 400 encuestas', 'Llegaron 40 encuestas de Cusco', 'Ayer se hicieron 45 encuestas', 'Se hicieron 45 encuestas el 21']) {
    const { nota, pedidos } = lee(texto);
    assert.ok(!pedidos.some((p) => p.op === 'insumo.recibir'), texto);
    assert.ok(!nota.lecturas.some((x) => x.op.o === 'duda'), texto);
  }
  assert.ok(lee('Ya llegaron las encuestas del segundo bloque').pedidos.some((p) => p.op === 'insumo.recibir'));
});

test('el nombre no se queda con media fecha', () => {
  assert.deepEqual(creadas('Hugo revisa la base cada lunes').map((x) => x[0]), ['Revisar la base cada lunes']);
  assert.deepEqual(creadas('Bruno revisa la base el 28 y Carla el informe el 30').map((x) => x[0]), ['Revisar la base', 'Revisar el informe']);
});

test('la fecha va hacia donde dice el verbo, y el orden del día en el mes se entiende', () => {
  const informe = data.macros.filter((m) => m.proyectoId === base && m.estado !== 'hecha').at(-1);
  const [, mesFin, diaFin] = informe.fin.split('-').map(Number);
  assert.equal(mesFin, 1);
  const fin = (texto) => {
    const { op } = lee(`${informe.nombre} ${texto}`).nota.lecturas.find((x) => x.op.o === 'fin' || x.op.o === 'duda');
    return (op.c ?? op).v;
  };
  assert.equal(fin('se adelanta al 28'), deIso('2026-12-28'));
  assert.equal(fin('se atrasa al 12'), deIso('2027-02-12'));
  assert.equal(fin(`se adelanta al ${diaFin - 3}`), taller.mas(deIso(`2027-01-${diaFin - 2}`), -1));
  assert.equal(fin('termina el último viernes de enero'), deIso('2027-01-29'));
  assert.equal(fin('termina el tercer jueves del próximo mes'), deIso('2027-01-21'));
  const paso = lee(`${informe.nombre} pasó del ${diaFin} al 27 de enero`).nota.lecturas.map((x) => x.op.o);
  assert.ok(!paso.includes('ini'), paso.join());
});

test('"el inicio se atrasa dos días" mueve el inicio', () => {
  const informe = data.macros.filter((m) => m.proyectoId === base && m.estado !== 'hecha').at(-1);
  for (const [texto, dias] of [['el inicio se atrasa dos días', 2], ['empezará con dos días de retraso', 2], ['empieza con un día de adelanto', -1]]) {
    const { op } = lee(`${informe.nombre} ${texto}`).nota.lecturas[0];
    assert.deepEqual([op.o, op.v], ['ini', taller.mas(deIso(informe.inicio), dias)], texto);
  }
});

test('"no antes del 25", "hasta fin de mes", "una semana y media" y "vence" se leen como se dicen', () => {
  const informe = data.macros.filter((m) => m.proyectoId === base && m.estado !== 'hecha').at(-1);
  const primera = (texto) => {
    const { op } = lee(`${informe.nombre} ${texto}`).nota.lecturas[0];
    return op.c ?? op;
  };
  assert.equal(primera('no antes del 25 de enero').v, deIso('2027-01-25'));
  assert.equal(primera('termina antes del 25 de enero').v, deIso('2027-01-22'));
  assert.equal(primera('se alarga hasta fin de mes').v, deIso('2027-01-29'));
  assert.equal(primera('se corre una semana y media').k, 8);
  assert.equal(primera('se atrasa 14 días calendario').k, 10);
  assert.deepEqual([primera('vence el 22 de enero').o, primera('vence el 22 de enero').v], ['fin', deIso('2027-01-22')]);
  assert.notEqual(primera('venció ayer').o, 'hecho');
});

test('"cambiar la fecha del informe al 25" mueve el informe, no crea una tarea', () => {
  for (const texto of ['Cambiar la fecha del informe al 25 de enero', 'El cliente pidió cambiar la fecha del informe al 25 de enero', 'Postergar el informe hasta el 25 de enero']) {
    const { nota, pedidos } = lee(texto);
    assert.ok(!pedidos.some((p) => p.op === 'micro.crear'), texto);
    const duda = nota.lecturas.find((x) => x.op.o === 'duda');
    assert.deepEqual([duda?.op.c.o, duda?.op.c.v], ['fin', deIso('2027-01-25')], texto);
  }
  assert.equal(creadas('Mover las sillas el 28').length, 1);
});

test('ampliar la cantidad de encuestas no es un atraso', () => {
  assert.ok(!lee('El campo se amplía a 450 encuestas').nota.lecturas.some((x) => x.op.o === 'riesgo'));
  assert.ok(lee('El campo se demora').nota.lecturas.some((x) => x.op.o === 'riesgo' || x.op.c?.o === 'riesgo'));
});

test('"los cuestionarios se imprimen el 29" dice qué se imprime', () => {
  const nombres = (texto) => creadas(texto).map((x) => x[0]);
  assert.deepEqual(nombres('Los cuestionarios se imprimen el 29'), ['Imprimir los cuestionarios']);
  assert.deepEqual(nombres('El afiche se envía al cliente el 29'), ['Enviar el afiche al cliente']);
  assert.deepEqual(nombres('La base se entrega el 29 en vez del 27'), ['Entregar la base']);
  assert.deepEqual(nombres('Bruno entrega el 28 y Carla el 30'), []);
});

test('"empezamos el campo el 22" es el 22 que pasó, no el del mes que viene', () => {
  const campo = data.macros.find((m) => m.proyectoId === base && m.nombre === 'Trabajo de campo');
  assert.ok(campo.inicio <= HOY);
  assert.ok(!lee('Empezamos el campo el 21').pedidos.some((p) => p.op === 'actividad.mover' && p.args.inicio > HOY));
});

test('"la fecha del informe es el 25" pregunta por el informe', () => {
  const informe = data.macros.find((m) => m.proyectoId === base && m.nombre.startsWith('Redacción del informe'));
  for (const texto of ['La fecha del informe cambia al 25 de enero', 'La nueva fecha del informe es el 25 de enero', 'La fecha de entrega del informe es el 25 de enero']) {
    const duda = lee(texto).nota.lecturas.find((x) => x.op.o === 'duda');
    assert.deepEqual([duda?.op.c.t, duda?.op.c.v], [`macro:${informe.id}`, deIso('2027-01-25')], texto);
  }
});

test('una visita no es una respuesta pendiente, y demorarse no es una tarea', () => {
  assert.ok(!lee('El cliente viene el martes').pedidos.some((p) => p.op === 'insumo.registrar'));
  assert.ok(!lee('Hugo se demora con la base').nota.lecturas.some((x) => x.op.o === 'pend'));
  assert.ok(lee('Capacitación: hecha').pedidos.some((p) => p.op === 'actividad.marcar_hecha'));
  assert.ok(lee('Carla revisa la base mañana').pedidos.some((p) => p.args.fecha === '2026-12-24'));
});

test('"el reporte de avance semana 2 pasa al 11" mueve ese reporte', () => {
  const { nota } = lee('El reporte de avance semana 2 pasa al 11 de enero');
  const cambio = nota.lecturas.map((x) => x.op.c ?? x.op).find((op) => op.o === 'fin');
  assert.equal(cambio?.v, deIso('2027-01-11'));
  assert.ok(!lee('Los reportes de avance se entregan los lunes').nota.lecturas.some((x) => (x.op.c ?? x.op).o === 'fin'));
});
