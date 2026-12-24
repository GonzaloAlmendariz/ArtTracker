// Lo que se pregunta antes de anotarlo: quién es, si se mueve todo el proyecto
// y si la actividad es de otro.
import test from 'node:test';
import assert from 'node:assert/strict';
import { demoDataset } from './demo-dataset.js';
import { anclaDe, conSuPersona, crearTaller, leerNota } from './notas-plan/nota.js';
import { aIso, deIso } from './notas-plan/dias.js';

const HOY = '2026-12-23';
const data = demoDataset({ conReunion: true, hoy: HOY });
const con = (nombres) => ({ ...data, responsables: data.responsables.map((r, i) => (nombres[i] ? { ...r, nombre: nombres[i] } : r)) });
const abrir = (datos) => crearTaller(datos, { hoy: deIso(HOY) });
const pidDe = (codigo) => data.proyectos.find((p) => p.codigo === codigo).id;
const SAT = pidDe('SAT-2026');
const DIG = pidDe('DIG-2026');
const taller = abrir(data);
const leer = (texto, anclas = [], t = taller) => leerNota(t, texto, { base: SAT, anclas }).lecturas;
const pregunta = (texto, que, anclas, t) => leer(texto, anclas, t).find((x) => x.op.o === 'duda' && x.op.c.o === que);
const nombre = (id, pid = SAT) => taller.de(pid).base.t.find((t) => t.id === id)?.n;

test('un nombre con una letra cambiada, invertida o en diminutivo propone a la persona', () => {
  for (const [dicho, quien] of [['Brno', 'Bruno'], ['Crala', 'Carla'], ['Carlita', 'Carla'], ['Brunito', 'Bruno']]) {
    const texto = `${dicho} envía la base el 5 de enero.`;
    const x = pregunta(texto, 'quien');
    assert.deepEqual(x?.opciones.map((o) => o.nombre), [quien], dicho);
    assert.equal(leer(texto)[0].op.o, 'espera', 'sin confirmar sigue siendo de fuera');
    const { i, l, t } = conSuPersona(x, x.opciones[0]);
    const escrito = texto.slice(0, i) + t + texto.slice(i + l);
    assert.equal(escrito, `${quien} envía la base el 5 de enero.`);
    assert.deepEqual(leer(escrito).map((y) => [y.op.o, y.op.r]), [['pend', quien]]);
  }
});

test('quien se dejó como alguien de fuera no se vuelve a preguntar', () => {
  const texto = 'Brno envía la base el 5 de enero.';
  const x = pregunta(texto, 'quien');
  assert.deepEqual(leer(texto, [anclaDe(x, null)]).map((y) => y.op.o), ['espera']);
});

test('un nombre distinto que existe se respeta', () => {
  for (const quien of ['Carlos', 'Lucía', 'Rosa', 'Andrea']) assert.equal(pregunta(`${quien} envía la base el 5 de enero.`, 'quien'), undefined, quien);
});

test('con otro apellido es alguien de fuera hasta que se confirma', () => {
  const texto = 'Diana Torres envía la base el 5 de enero.';
  assert.deepEqual(pregunta(texto, 'quien').opciones.map((o) => o.n), ['Diana']);
  assert.equal(leer(texto)[0].op.de, 'Diana Torres');
});

test('con dos personas del mismo nombre se pregunta cuál, y la inicial basta', () => {
  const dos = abrir(con({ 1: 'Carla Ríos', 2: 'Carla Núñez' }));
  assert.deepEqual(pregunta('Carla envía la base el 5 de enero.', 'quien', [], dos).opciones.map((o) => o.nombre).sort(), ['Carla Núñez', 'Carla Ríos']);
  const [x, ...mas] = leer('Carla N. envía la base el 5 de enero.', [], dos);
  assert.deepEqual([x.op.o, x.op.r, x.oracion, mas.length], ['pend', 'Carla N.', 'Carla N. envía la base el 5 de enero', 0]);
});

test('el atraso del proyecto entero se pregunta y no mueve lo vencido', () => {
  for (const texto of ['SAT-2026 se atrasa una semana.', 'El proyecto se atrasa una semana porque falta la base.']) {
    const x = pregunta(texto, 'siguen');
    assert.equal(leer(texto).length, 1, texto);
    assert.equal(x.op.c.k, 5);
    const si = [anclaDe(x, x.op.c)];
    const despues = leer(texto, si);
    assert.deepEqual(despues.map((y) => (y.op.o === 'duda' ? y.op.c.o : y.op.o)), ['siguen', 'vencidas']);
    const { base } = taller.de(SAT);
    const plan = taller.conCambios(base, despues.map(({ op }) => ({ op })));
    const vencida = base.t.find((t) => !t.hecho && t.b < deIso(HOY));
    assert.equal(plan.t.find((t) => t.id === vencida.id).b, vencida.b);
    assert.ok(plan.t.some((t) => t.b > base.t.find((y) => y.id === t.id).b));
    assert.deepEqual(leer(texto, [anclaDe(x, null)]).filter((y) => y.op.o !== 'sobre'), []);
  }
  assert.equal(pregunta('Si el proyecto se atrasa una semana, avisar.', 'siguen'), undefined);
  assert.equal(pregunta('¿El proyecto se atrasa una semana?', 'siguen'), undefined);
});

test('el atraso de otro proyecto se pregunta en el suyo', () => {
  const x = pregunta('DIG-2026 se atrasa una semana.', 'siguen');
  assert.equal(x.pid, DIG);
});

test('con dos actividades se mueven las dos', () => {
  for (const texto of ['El trabajo de campo y la supervisión se atrasan una semana', 'El campo y la supervisión se atrasan una semana']) {
    assert.deepEqual(leer(texto).map((x) => nombre(x.op.t)), ['Trabajo de campo', 'Supervisión de campo'], texto);
  }
});

test('una actividad que solo tiene otro proyecto pregunta si es de ese', () => {
  const texto = 'Revisión de literatura termina el 25 de enero.';
  const x = pregunta(texto, 'otro');
  assert.deepEqual([x.pid, x.opciones.length, x.opciones[0].codigo], [SAT, 1, 'DIG-2026']);
  const [y, ...mas] = leer(texto, [anclaDe(x, x.opciones[0])]);
  assert.deepEqual([y.pid, y.op.o, nombre(y.op.t, DIG), aIso(y.op.v), mas.length], [DIG, 'fin', 'Revisión de literatura', '2027-01-25', 0]);
  assert.equal(pregunta(texto, 'otro', [anclaDe(x, null)]), undefined);
  assert.equal(pregunta('La supervisión de campo termina el 28 de enero.', 'otro'), undefined);
});
