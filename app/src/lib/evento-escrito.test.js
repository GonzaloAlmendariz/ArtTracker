import test from 'node:test';
import assert from 'node:assert/strict';
import { leerDiasDeTexto, leerTituloDeEvento } from './evento-escrito.js';

// Martes 22 de diciembre de 2026.
const contexto = {
  hoy: '2026-12-22',
  responsables: [{ id: 'r1', nombre: 'Marta Ruiz' }, { id: 'r2', nombre: 'Daniel Soto' }, { id: 'r3', nombre: 'Daniela Paz' }],
  proyectos: [{ id: 'p1', nombre: 'ORBE Medios', codigo: 'ORB-26' }, { id: 'p2', nombre: 'Encuesta de clima', codigo: 'CLI' }],
};
const leer = (texto) => leerTituloDeEvento(texto, contexto);

test('lee día, hora y persona, y deja limpio el título', () => {
  assert.deepEqual(leer('Reunión con Marta el jueves 10am'), {
    titulo: 'Reunión con Marta', fecha: '2026-12-24', horaInicio: '10:00', horaFin: '11:00', responsableIds: ['r1'], proyectoId: null,
  });
});

test('las maneras de decir la hora', () => {
  const horas = (t) => { const l = leer(t); return l && [l.horaInicio, l.horaFin]; };
  assert.deepEqual(horas('Comité de 10 a 11:30'), ['10:00', '11:30']);
  assert.deepEqual(horas('Comité 3 a 4pm'), ['15:00', '16:00']);
  assert.deepEqual(horas('Comité a las 3'), ['15:00', '16:00']);
  assert.deepEqual(horas('Comité 9:30'), ['09:30', '10:30']);
  assert.deepEqual(horas('Comité 11-12:30'), ['11:00', '12:30']);
  assert.equal(horas('Revisar 300 casos'), null);
  assert.equal(horas('Revisar de nuevo 10 encuestas'), null);
});

test('las maneras de decir el día', () => {
  const dia = (t) => leer(t)?.fecha ?? null;
  assert.equal(dia('Revisión mañana'), '2026-12-23');
  assert.equal(dia('Revisión pasado mañana'), '2026-12-24');
  assert.equal(dia('Revisión el 8 de enero'), '2027-01-08');
  assert.equal(dia('Revisión lunes 28'), '2026-12-28');
  assert.equal(dia('Revisión el 28/12'), '2026-12-28');
  // «martes» dicho un martes es el de la semana que viene.
  assert.equal(dia('Revisión el martes'), '2026-12-29');
  assert.equal(dia('Revisión por la mañana'), null);
  assert.equal(leer('Avance el lunes 4 de enero a las 11').titulo, 'Avance');
});

test('no confunde a Daniel con Daniela y reconoce el proyecto por su sigla', () => {
  assert.deepEqual(leer('Ver ORBE con Daniela').responsableIds, ['r3']);
  assert.equal(leer('Ver ORBE con Daniela').proyectoId, 'p1');
  assert.equal(leer('Encuesta nueva'), null);
  assert.equal(leer('Reunión de seguimiento'), null);
});

// [frase, título, fecha, inicio, fin, repetición, último día]. Miércoles 23 de diciembre de 2026.
const FRASES = [
  ['Taller 3 horas el martes 10am', 'Taller', '2026-12-29', '10:00', '13:00'],
  ['Reunión 2 horas con Carla lunes 10am', 'Reunión con Carla', '2026-12-28', '10:00', '12:00'],
  ['Reunión de media hora el viernes a las 9', 'Reunión', '2026-12-25', '09:00', '09:30'],
  ['Reunión de una hora y media el martes 3pm', 'Reunión', '2026-12-29', '15:00', '16:30'],
  ['Reunión con el cliente el 7 de enero a las 3 y media', 'Reunión con el cliente', '2027-01-07', '15:30', '16:30'],
  ['Presentación el 12 a las 11', 'Presentación', '2027-01-12', '11:00', '12:00'],
  ['Piloto el lunes a mediodía', 'Piloto', '2026-12-28', '12:00', '13:00'],
  ['Cierre fin de mes', 'Cierre', '2026-12-31', null, null],
  ['Reunión el primer lunes de enero 10am', 'Reunión', '2027-01-04', '10:00', '11:00'],
  ['Reunión de seguimiento todos los lunes 9am', 'Reunión de seguimiento', '2026-12-28', '09:00', '10:00', 'semanal'],
  ['Reunión todos los jueves 9am hasta el 28 de enero', 'Reunión', '2026-12-24', '09:00', '10:00', 'semanal', '2027-01-28'],
  ['Taller cada dos semanas los martes 3pm', 'Taller', '2026-12-29', '15:00', '16:00', 'quincenal'],
  ['Supervisión lunes, miércoles y viernes 8am', 'Supervisión', '2026-12-25', '08:00', '09:00', 'dias'],
  ['Pago a encuestadores el 15 de cada mes', 'Pago a encuestadores', '2027-01-15', null, null, 'mensual'],
  ['Taller del 11 al 13 de enero', 'Taller', '2027-01-11', null, null, 'diaria', '2027-01-13'],
  ['Vacaciones de Carla del 28 de diciembre al 8 de enero', 'Vacaciones de Carla', '2026-12-28', null, null, 'diaria', '2027-01-08'],
  ['Capacitación 2 días desde el lunes', 'Capacitación', '2026-12-28', null, null, 'diaria', '2026-12-29'],
  // Lo que no es una fecha ni una hora se queda en el título.
  ['Revisar cuotas de 18 a 25 años el lunes', 'Revisar cuotas de 18 a 25 años', '2026-12-28', null, null],
  ['Informe de avance 2 de 4 el viernes 8', 'Informe de avance 2 de 4', '2027-01-08', null, null],
  ['Mar de Copas en vivo sábado 9pm', 'Mar de Copas en vivo', '2026-12-26', '21:00', '22:00'],
  ['Visita del 28/12 al 3/1', 'Visita', '2026-12-28', null, null, 'diaria', '2027-01-03'],
  ['Campo del 28 al 3 de enero', 'Campo', '2026-12-28', null, null, 'diaria', '2027-01-03'],
  ['Campo del 28 al 3/1', 'Campo', '2026-12-28', null, null, 'diaria', '2027-01-03'],
  ['Taller del 28 al 30/1', 'Taller', '2027-01-28', null, null, 'diaria', '2027-01-30'],
  ['Turno de noche mañana 11pm', 'Turno de noche', '2026-12-24', '23:00', '23:45'],
  ['Reunión con campo mañana 11pm a 1am', 'Reunión con campo 11pm a 1am', '2026-12-24', null, null],
];

test('duraciones, repeticiones y rangos en una frase (C5)', () => {
  for (const [frase, ...espera] of FRASES) {
    const l = leerTituloDeEvento(frase, { hoy: '2026-12-23' });
    assert.deepEqual([l.titulo, l.fecha, l.horaInicio, l.horaFin, l.recurrencia, l.recurrenciaHasta], [...espera, ...Array(6 - espera.length).fill(undefined)], frase);
  }
  assert.deepEqual(leerTituloDeEvento('Supervisión lunes y viernes', { hoy: '2026-12-23' }).recurrenciaDias, [1, 5]);
});

test('con dos días posibles se elige, y un día que no existe se dice', () => {
  const leido = (t) => leerTituloDeEvento(t, { hoy: '2026-12-23' });
  assert.deepEqual(leido('Reunión martes o jueves 10am').opciones, ['2026-12-24', '2026-12-29']);
  assert.equal(leido('Reunión con el cliente la próxima semana').opciones.length, 5);
  assert.deepEqual([leido('Prueba el 30 de febrero').noExiste, leido('Prueba el 30 de febrero').fecha], ['30 de febrero', null]);
  assert.equal(leido('Taller 3 horas').duracion, 180);
});

test('las fechas de un periodo escritas en su nombre (C39)', () => {
  assert.deepEqual(leerDiasDeTexto('Cierre del 5 al 9 de enero', { hoy: '2026-12-31' }), { titulo: 'Cierre', inicio: '2027-01-05', fin: '2027-01-09' });
  assert.equal(leerDiasDeTexto('Baja carga', { hoy: '2026-12-31' }), null);
});

test('"el primer lunes del mes", ya pasado, es el del mes que viene', () => {
  assert.equal(leerTituloDeEvento('Comité el primer lunes del mes', { hoy: '2026-12-24' }).fecha, '2027-01-04');
  assert.equal(leerTituloDeEvento('Comité el último jueves del mes', { hoy: '2026-12-24' }).fecha, '2026-12-31');
});

test('"esta mañana" es hoy, y una fecha con guiones o puntos no se lee como hora', () => {
  const leer = (texto) => { const e = leerTituloDeEvento(texto, { hoy: '2026-12-24' }); return [e.titulo, e.fecha, e.horaInicio]; };
  assert.deepEqual(leer('Reunión esta mañana a las 9'), ['Reunión', '2026-12-24', '09:00']);
  assert.deepEqual(leer('Reunión 5.1.27'), ['Reunión', '2027-01-05', null]);
  assert.deepEqual(leer('Reunión 05-01-2027 10am'), ['Reunión', '2027-01-05', '10:00']);
  assert.deepEqual(leer('Reunión 2027/01/05'), ['Reunión', '2027-01-05', null]);
  assert.deepEqual(leer('Reunión el primero de marzo'), ['Reunión', '2027-03-01', null]);
  assert.deepEqual(leer('Visita de 9.30 a 10.30'), ['Visita', null, '09:30']);
});

// De qué palabra salió cada dato (calendario-c28).
const conMarcas = (texto, elecciones = {}, personas = contexto.responsables) => {
  const leido = leerTituloDeEvento(texto, { ...contexto, responsables: personas, elecciones });
  return { leido, marcas: (leido?.marcas ?? []).map((m) => `${m.tipo}:${texto.slice(m.ini, m.fin)}${m.duda ? '?' : ''}`) };
};

test('cada dato dice de qué parte de la frase salió', () => {
  assert.deepEqual(conMarcas('Reunión con Marta el lunes 28 de 10 a 11am').marcas, ['persona:Marta', 'fecha:lunes 28', 'hora:de 10 a 11am']);
  assert.deepEqual(conMarcas('Reunión de seguimiento').marcas, []);
  assert.equal('marcas' in leer('Reunión con Marta'), false);
});

test('"a las 3" queda en duda, y lo elegido vale', () => {
  const { leido, marcas } = conMarcas('Reunión el lunes a las 3');
  assert.deepEqual(marcas, ['fecha:lunes', 'hora:a las 3?']);
  assert.deepEqual(leido.marcas[1].opciones, ['15:00', '03:00']);
  const elegida = conMarcas('Reunión el lunes a las 3', { 'a las 3': '03:00' });
  assert.deepEqual([elegida.leido.horaInicio, elegida.leido.horaFin, elegida.marcas[1]], ['03:00', '04:00', 'hora:a las 3']);
  assert.deepEqual(conMarcas('Reunión el lunes a las 3pm').marcas[1], 'hora:a las 3pm');
  assert.deepEqual(conMarcas('Reunión a las 10').marcas, ['hora:a las 10']);
});

test('con dos personas del mismo nombre se elige una', () => {
  const personas = [{ id: 'x', nombre: 'Luis Rojas' }, { id: 'y', nombre: 'Luis Vega' }];
  const { leido, marcas } = conMarcas('Avance con Luis', {}, personas);
  assert.deepEqual([marcas, leido.responsableIds], [['persona:Luis?'], []]);
  assert.deepEqual(conMarcas('Avance con Luis', { luis: 'y' }, personas).leido.responsableIds, ['y']);
  assert.deepEqual(conMarcas('Avance con Luis Vega', {}, personas).marcas, ['persona:Luis Vega']);
});

test('lo que se deja como texto ya no se lee', () => {
  const { leido, marcas } = conMarcas('Taller con Marta el lunes', { lunes: null });
  assert.deepEqual([marcas, leido.fecha, leido.titulo], [['persona:Marta'], null, 'Taller con Marta el lunes']);
  assert.equal(conMarcas('Taller con Marta', { marta: null }).leido, null);
});
