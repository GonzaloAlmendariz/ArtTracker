import test from 'node:test';
import assert from 'node:assert/strict';
import { demoDataset } from './demo-dataset.js';
import { textoADocumento } from './bitacora-richtext.js';
import { aplicarLote } from './operaciones/index.js';
import { aIso, deIso } from './notas-plan/dias.js';
import { leerDocumento } from './notas-plan/documento.js';
import { pedidosDeNota } from './notas-plan/guardar.js';
import { anclaDe, crearTaller, leerNota } from './notas-plan/nota.js';
import { conSuNombre } from './notas-plan/por-confirmar.js';

const HOY = '2026-12-22';
const MANANA = '2026-12-23';
const hoy = deIso(HOY);
const data = demoDataset({ hoy: HOY });
const base = data.proyectos.find((p) => p.codigo === 'SAT-2026').id;
const persona = (nombre) => data.responsables.find((r) => r.nombre === nombre).id;
const campo = data.macros.find((m) => m.proyectoId === base && m.nombre === 'Trabajo de campo');
// Mañana terminan dos pasos de Bruno y uno de Carla.
for (const m of data.micros) if (m.nombre === 'Piloto en Lima Norte') Object.assign(m, { fecha: '2027-01-06', fechaFin: null });
data.micros.push(...[['Libro de códigos', 'Bruno'], ['Matriz de equivalencias', 'Bruno'], ['Guía de entrevista', 'Carla']].map(([nombre, quien], i) => ({
  id: `mi-manana-${i}`, proyectoId: base, macroId: campo.id, nombre, fecha: HOY, fechaFin: MANANA, dias: 2, estado: 'pendiente',
  responsableId: persona(quien), responsableIds: [persona(quien)], predecesoraClave: null,
})));
const taller = crearTaller(data, { hoy });
const { t: actividades } = taller.de(base).base;

const leer = (texto, anclas) => leerNota(taller, texto, { base, anclas });
const dudas = (texto, anclas) => leer(texto, anclas).lecturas.filter((x) => x.op.o === 'duda');
const dicho = (op) => `${op.o} ${actividades.find((t) => t.id === op.t).n}${Number.isFinite(op.v) ? ` ${aIso(op.v).slice(5)}` : op.k ? ` ${op.k}` : ''}`;
const opciones = (texto) => dudas(texto).map((x) => x.opciones.map(dicho));
// Lo que hace la pantalla al confirmar: escribe el nombre si falta y lo recuerda.
function confirmar(texto, n = 0, anclas = []) {
  const [x] = dudas(texto, anclas);
  const op = x.opciones[n];
  const cambio = conSuNombre(texto, x, actividades.find((t) => t.id === op.t));
  if (!cambio) return { texto, anclas: [...anclas, anclaDe(x, op)] };
  return { texto: texto.slice(0, cambio.i) + cambio.t + texto.slice(cambio.i + cambio.l), anclas: [...anclas, { ...anclaDe(x, op), i: cambio.i + cambio.t.length - 1 }] };
}
function guardar(texto, anclas) {
  const doc = textoADocumento(texto);
  const documento = leerDocumento(doc);
  const { pedidos } = pedidosDeNota({ data, taller, doc, documento, nota: leer(documento.texto, anclas), hoy });
  const hecho = aplicarLote(data, pedidos, { canal: 'interfaz' });
  assert.ok(hecho.ok, JSON.stringify(hecho.errores));
  return hecho.datos;
}

test('lo que está dicho con todas sus letras no se pregunta', () => {
  for (const texto of [
    'El trabajo de campo termina el 20 de enero.', 'La supervisión se atrasa dos días.', 'Terminamos la revisión del instrumento.',
    'El trabajo de campo se atrasa dos días porque llovió en Lima Sur.',
  ]) {
    assert.deepEqual(opciones(texto), [], texto);
    assert.ok(leer(texto).lecturas.length, texto);
  }
});

test('las opciones se achican con el día, la persona y lo que ya se nombró', () => {
  assert.deepEqual(new Set(opciones('Mañana se entrega.')[0]), new Set(['fin Libro de códigos 12-23', 'fin Matriz de equivalencias 12-23', 'fin Guía de entrevista 12-23']));
  const deBruno = [['fin Libro de códigos 12-23', 'fin Matriz de equivalencias 12-23']];
  assert.deepEqual(opciones('Bruno entrega mañana.'), deBruno);
  // Bruno ya se nombró antes.
  assert.deepEqual(opciones('Hablé con Bruno. El día de mañana se entrega.'), deBruno);
  assert.deepEqual(opciones('Carla entrega mañana.'), [['fin Guía de entrevista 12-23']]);
});

test('dos fechas, una corrección o una duda se preguntan', () => {
  const informe = (...dias) => [dias.map((d) => `fin Redacción del informe de campo 01-${d}`)];
  assert.deepEqual(opciones('El informe de campo pasa al 20 de enero, o el 22.'), informe(22, 20));
  // El mes es el que se acaba de decir, aunque antes se hable de mañana.
  assert.deepEqual(opciones('Mañana se entrega la matriz de equivalencias y el informe de campo pasa al 20 de enero, o el 22.'), informe(22, 20));
  // Quien se corrige deja lo bueno al final.
  assert.deepEqual(opciones('El informe de campo pasa al 20 de enero, no, al 22.'), informe(22));
  assert.equal(opciones('El trabajo de campo termina el 20 de enero, creo.').length, 1);
  // Termina algo que todavía no empieza.
  assert.deepEqual(opciones('Ya terminó la supervisión de campo.'), [['hecho Supervisión de campo']]);
});

test('lo que no se confirma queda como texto y no cambia el plan', () => {
  const texto = 'Ya terminó la supervisión de campo. Bruno entrega mañana.';
  const despues = guardar(texto);
  assert.deepEqual(despues.macros, data.macros);
  assert.deepEqual(despues.micros, data.micros);
  const [nota] = despues.bitacora.slice(data.bitacora.length);
  assert.equal(nota.texto, texto);
  assert.ok(!nota.plan?.length);
});

test('al confirmar se escribe de qué se habla y no se vuelve a preguntar', () => {
  const una = confirmar('Bruno entrega mañana.', 1);
  assert.equal(una.texto, 'Bruno entrega la matriz de equivalencias mañana.');
  assert.deepEqual(dudas(una.texto, una.anclas), []);
  const otra = confirmar('Se atrasa dos días.');
  assert.match(otra.texto, /^\p{Lu}.+ se atrasan? dos días\.$/u);
  assert.deepEqual(dudas(otra.texto, otra.anclas), []);
  assert.equal(leer(otra.texto, otra.anclas).lecturas[0].op.o, 'mover');
});

test('lo confirmado se guarda en el plan', () => {
  const { texto, anclas } = confirmar('El informe de campo pasa al 20 de enero, no, al 22.');
  assert.equal(texto, 'El informe de campo pasa al 20 de enero, no, al 22.');
  assert.deepEqual(dudas(texto, anclas), []);
  assert.equal(guardar(texto, anclas).macros.find((m) => m.nombre === 'Redacción del informe de campo').fin, '2027-01-22');
});

test('una pregunta descartada no se repite', () => {
  const [x] = dudas('Bruno entrega mañana.');
  const nota = leer('Bruno entrega mañana.', [anclaDe(x, null)]);
  assert.ok(!nota.lecturas.some((y) => ['duda', 'fin', 'pend'].includes(y.op.o)));
  const [y] = dudas('Ya terminó la supervisión de campo.');
  assert.deepEqual(leer('Ya terminó la supervisión de campo.', [anclaDe(y, null)]).lecturas, []);
});

test('la fecha de algo que ya se nombra se confirma sin repetir su nombre', () => {
  for (const texto of ['La fecha del informe cambia al 25 de enero', 'La nueva fecha del informe es el 25 de enero', 'Cambiar la fecha del informe al 25 de enero']) {
    const elegida = confirmar(texto);
    assert.equal(elegida.texto, texto);
    assert.equal(dudas(texto, elegida.anclas).length, 0, texto);
    const informe = guardar(texto, elegida.anclas).macros.find((m) => m.proyectoId === base && m.nombre.startsWith('Redacción del informe'));
    assert.equal(informe.fin, '2027-01-25', texto);
    // Y si no era eso, la frase se queda como texto.
    const [x] = dudas(texto);
    const sola = [anclaDe(x, null)];
    assert.equal(dudas(texto, sola).length, 0, texto);
    assert.equal(guardar(texto, sola).macros.find((m) => m.id === informe.id).fin, data.macros.find((m) => m.id === informe.id).fin, texto);
  }
});
