import test from 'node:test';
import assert from 'node:assert/strict';
import { demoDataset } from './demo-dataset.js';
import { crearFrases, reunionDicha } from './frases-del-buscador.js';
import { deIso } from './notas-plan/dias.js';
import { crearTaller } from './notas-plan/nota.js';

const HOY = '2026-12-23';
const data = demoDataset({ conReunion: true, hoy: HOY });
const ofrecer = crearFrases(data, { hoy: HOY });
const taller = crearTaller(data, { hoy: deIso(HOY) });
const persona = (nombre) => data.responsables.find((r) => r.nombre.startsWith(nombre)).id;

test('una reunión con su día y su hora se ofrece para agendar', () => {
  const r = reunionDicha('reunión con Bruno el lunes a las 10', { data, taller });
  assert.deepEqual(r, { titulo: 'Reunión con Bruno', fecha: '2026-12-28', horaInicio: '10:00', horaFin: '11:00', responsableIds: [persona('Bruno')], contraparte: '', proyectoId: null });
  assert.equal(reunionDicha('reunión con bruno el lunes', { data, taller }).titulo, 'Reunión con Bruno');
  const otra = reunionDicha('Agendar reunión con la Municipalidad mañana a las 3 de la tarde', { data, taller });
  assert.deepEqual([otra.titulo, otra.fecha, otra.horaInicio, otra.contraparte], ['Reunión con la Municipalidad', '2026-12-24', '15:00', 'Municipalidad']);
  assert.deepEqual(ofrecer('reunión con Bruno el lunes a las 10').map((x) => [x.clase, x.titulo, x.detalle]), [['reunion', 'Reunión con Bruno', 'lun 28 dic, de 10:00 a 11:00']]);
});

test('una reunión con su hora de fin, y en víspera de feriado', () => {
  const lee = (q, hoy = HOY) => { const r = reunionDicha(q, { data, taller: crearTaller(data, { hoy: deIso(hoy) }) }); return [r.titulo, r.fecha, r.horaInicio, r.horaFin]; };
  assert.deepEqual(lee('reunión el lunes de 9 a 11'), ['Reunión', '2026-12-28', '09:00', '11:00']);
  assert.deepEqual(lee('reunión con Bruno mañana de 3 a 4:30 pm'), ['Reunión con Bruno', '2026-12-24', '15:00', '16:30']);
  assert.deepEqual(lee('reunión mañana 3pm', '2026-12-24'), ['Reunión', '2026-12-25', '15:00', '16:00']);
});

test('sin día ni hora es una búsqueda', () => {
  for (const q of ['reunión', 'reunión de estatus', 'reuniones', 'supervisión', 'informe sat', 'procesamiento de datos']) assert.deepEqual(ofrecer(q), [], q);
});

test('un cambio de fecha se ofrece en el proyecto que tiene la actividad', () => {
  const [x, ...mas] = ofrecer('Supervisión termina el 15 de enero');
  assert.deepEqual([x.clase, x.titulo, x.proyecto.codigo, mas.length], ['cambio', 'Supervisión de campo', 'SAT-2026', 0]);
  assert.match(x.detalle, /^Termina el 15 ene, era el \d+ ene, en SAT-2026$/);
});

test('el proyecto abierto va primero', () => {
  const dig = data.proyectos.find((p) => p.codigo === 'DIG-2026').id;
  const lista = crearFrases(data, { hoy: HOY, primero: dig })('Revisión termina el 29 de enero');
  assert.equal(lista[0]?.proyecto.codigo, 'DIG-2026');
});
