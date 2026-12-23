import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estadoSemanal, estadoSemanalEnTexto, proximaReunion, textoReunion } from './estado-semanal.js';
import { demoDataset } from './demo-dataset.js';
import { actualizarEspacio } from './espacio.js';

test('la reunión es la próxima vez que llega el día y la hora', () => {
  const lunes10 = { dia: 1, hora: '10:00' };
  // Martes 15 dic: el lunes siguiente.
  assert.deepEqual(proximaReunion(lunes10, '2026-12-15', '09:00'), { fecha: '2026-12-21', hora: '10:00' });
  // Lunes 14 antes de las 10: hoy; después: el lunes siguiente.
  assert.equal(proximaReunion(lunes10, '2026-12-14', '09:59').fecha, '2026-12-14');
  assert.equal(proximaReunion(lunes10, '2026-12-14', '10:00').fecha, '2026-12-21');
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
  assert.deepEqual(estado.reunion, { fecha: '2026-12-17', hora: '16:00' });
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
