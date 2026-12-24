import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estadoSemanal, estadoSemanalEnTexto, textoReunion } from './estado-semanal.js';
import { conReunionMovida, proximaReunionDe, reunionAnteriorDe } from './dia-de-reunion.js';
import { reunionQueToca } from './insumo-reunion.js';
import { reunionDespuesDe } from './pregunta-semanal.js';
import { TITULO_REUNION_ESTATUS } from './reunion-estatus.js';
import { demoDataset } from './demo-dataset.js';
import { actualizarEspacio } from './espacio.js';

test('la reunión es la próxima vez que llega el día; la de hoy se queda todo el día', () => {
  const data = { eventos: [], feriados: [] };
  // Martes 15 dic: el lunes siguiente.
  assert.equal(proximaReunionDe(data, '2026-12-15').fecha, '2026-12-21');
  assert.equal(proximaReunionDe(data, '2026-12-15').hora, '10:00');
  assert.equal(proximaReunionDe(data, '2026-12-14').fecha, '2026-12-14');
  assert.equal(reunionAnteriorDe(data, '2026-12-14').fecha, '2026-12-07');
  const demo = demoDataset({ hoy: '2026-12-14' });
  const [antes, despues] = ['09:59', '10:30'].map((horaActual) => estadoSemanal(demo, { hoy: '2026-12-14', horaActual }));
  assert.equal(despues.reunion.fecha, '2026-12-14');
  assert.equal(despues.desde, '2026-12-07');
  assert.deepEqual(despues.filas.map((f) => f.cambios), antes.filas.map((f) => f.cambios));
  assert.equal(textoReunion({ fecha: '2026-12-21', hora: '10:00' }, '2026-12-15'), 'Para la reunión del lunes 21 dic a las 10:00');
  assert.equal(textoReunion({ fecha: '2026-12-16', hora: '08:30' }, '2026-12-15'), 'Para la reunión de mañana a las 8:30');
});

test('una línea por estudio con salud, cambios de la semana y lo trabado', () => {
  const data = demoDataset({ hoy: '2026-12-15' });
  const estado = estadoSemanal(data, { hoy: '2026-12-15', horaActual: '12:00' });
  assert.equal(estado.desde, '2026-12-14');
  assert.ok(estado.filas.length > 0);
  for (const fila of estado.filas) {
    assert.ok(fila.salud.texto);
    assert.ok(fila.cambios.length <= 3 && fila.trabado.length <= 3);
  }
  assert.ok(estado.filas.some((f) => f.trabado.length));
  const texto = estadoSemanalEnTexto(estado);
  assert.match(texto, /^Para la reunión del lunes 21 dic a las 10:00/);
  assert.doesNotMatch(texto, /venci|macro|micro/i);
});

test('el día y la hora salen de Ajustes del espacio, y se filtra por tipo de cliente', () => {
  const data = actualizarEspacio({ estadoSemanal: { dia: 4, hora: '16:00' } })(demoDataset({ hoy: '2026-12-15' }));
  const estado = estadoSemanal(data, { hoy: '2026-12-15', horaActual: '12:00' });
  assert.equal(estado.reunion.fecha, '2026-12-17');
  assert.equal(estado.reunion.hora, '16:00');
  assert.equal(estado.desde, '2026-12-10');
  const tipo = estado.tipos[0]?.id;
  if (tipo) assert.ok(estadoSemanal(data, { hoy: '2026-12-15', horaActual: '12:00', tipoCliente: tipo }).filas.every((f) => f.tipoCliente === tipo));
});

test('cada estudio dice qué se entrega hasta la semana siguiente a la reunión; si nada, lo próximo', () => {
  const data = demoDataset({ hoy: '2026-12-15' });
  const estado = estadoSemanal(data, { hoy: '2026-12-15', horaActual: '12:00' });
  const con = estado.filas.filter((f) => f.entregas.length);
  assert.ok(con.length > 0);
  for (const fila of con) {
    assert.ok(fila.entregas.length === 1 || fila.entregas.every((e) => e.fecha <= '2026-12-28'));
    assert.ok(estadoSemanalEnTexto(estado).includes(`${fila.entregas[0].dia}: ${fila.entregas[0].nombre}`));
  }
});

test('manda la serie del calendario, la misma en Estado semanal, Reuniones y la pregunta', () => {
  const serie = { id: 's', titulo: TITULO_REUNION_ESTATUS, fecha: '2026-12-08', recurrencia: 'semanal', recurrenciaHasta: '2027-06-01', horaInicio: '09:00' };
  const data = { ...demoDataset({ hoy: '2026-12-15' }), eventos: [serie] };
  assert.equal(estadoSemanal(data, { hoy: '2026-12-16' }).reunion.fecha, '2026-12-22');
  assert.equal(reunionQueToca(data, '2026-12-16').fecha, '2026-12-22');
  assert.deepEqual(reunionDespuesDe(data, { dia: '2026-12-17', hora: '15:00' }), { dia: '2026-12-22', hora: '09:00' });
});

test('si la reunión cae en un día sin trabajo se elige pasarla o saltar la semana', () => {
  const data = { ajustes: {}, eventos: [], feriados: [{ fecha: '2026-12-28', nombre: 'Día no laborable' }] };
  const r = proximaReunionDe(data, '2026-12-23');
  assert.equal(r.fecha, '2026-12-28');
  assert.deepEqual(r.sinTrabajo, { motivo: 'Día no laborable', propuesta: '2026-12-29' });
  const con = (fecha) => actualizarEspacio({ reunionesMovidas: conReunionMovida(data, '2026-12-28', fecha) })(data);
  assert.equal(proximaReunionDe(con('2026-12-29'), '2026-12-23').fecha, '2026-12-29');
  assert.equal(proximaReunionDe(con('2026-12-29'), '2026-12-23').sinTrabajo, undefined);
  assert.equal(proximaReunionDe(con('2026-12-29'), '2026-12-29').fecha, '2026-12-29', 'el martes sigue siendo la de esa semana');
  assert.equal(proximaReunionDe(con('2026-12-29'), '2026-12-30').fecha, '2027-01-04');
  assert.equal(proximaReunionDe(con(null), '2026-12-23').fecha, '2027-01-04');
});

test('el texto copiado lleva títulos y dice lo que ya está en revisión', () => {
  const texto = estadoSemanalEnTexto({
    titulo: 'Reunión', periodo: 'Semana', filas: [{ nombre: 'Estudio', salud: { texto: 'Va bien' }, cambios: ['Se cerró "Piloto"'], cambiosMas: 0, trabado: ['Espera de la base'], trabadoMas: 0,
      entregas: [{ dia: 'vie 18 dic', nombre: 'Informe', enRevision: true }], entregasMas: 0, equipo: { respuestas: [], faltan: ['Ana'] } }],
  });
  assert.match(texto, /Se entrega:\n {2}vie 18 dic: Informe \(en revisión\)\nCambió:\n {2}Se cerró "Piloto"\nEn espera:\n {2}Espera de la base\nEquipo:\n {2}Sin responder: Ana/);
  assert.doesNotMatch(texto, /^\s*[*!>-] /m);
});

test('de madrugada cuenta los mismos días que esa noche', () => {
  const data = demoDataset({ hoy: '2026-12-22' });
  const trabado = (ahora) => JSON.stringify(estadoSemanal(data, { ahora: new Date(ahora) }).filas ?? estadoSemanal(data, { ahora: new Date(ahora) }));
  assert.equal(trabado('2026-12-23T07:00:00Z').match(/hace \d+ días?/g)?.join(), trabado('2026-12-23T04:00:00Z').match(/hace \d+ días?/g)?.join());
  assert.match(trabado('2026-12-23T07:00:00Z'), /hace \d+ día/);
});
