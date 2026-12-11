import test from 'node:test';
import assert from 'node:assert/strict';
import { conservarSecretos, quitarSecretos, tieneSecretos } from './secretos.js';
import { demoDataset } from './demo-dataset.js';
import { migrarDatos } from './domain.js';
import { redactarSnapshot } from './web-snapshot.js';

const conSecretos = () => {
  const data = migrarDatos(demoDataset({ hoy: '2026-07-22', conReporte: true }));
  data.ajustes = {
    ...data.ajustes,
    calendarioExternoUrl: 'https://calendar.google.com/calendar/ical/privado/basic.ics',
  };
  return data;
};

test('la demo con reporte trae secretos que hay que cuidar', () => {
  assert.equal(tieneSecretos(conSecretos()), true);
});

test('exportar quita tokens del reporte y la dirección privada del calendario', () => {
  const data = conSecretos();
  const limpio = quitarSecretos(data);
  const texto = JSON.stringify(limpio);
  assert.equal(tieneSecretos(limpio), false);
  assert.equal(texto.includes('calendar.google.com'), false);
  for (const token of Object.values(data.ajustes.reporteEquipo.enlaces)) assert.equal(texto.includes(token), false);
  assert.equal(texto.includes(data.ajustes.reporteEquipo.equipo), false);
  // Lo que no es secreto se conserva: el reporte sigue encendido.
  assert.equal(limpio.ajustes.reporteEquipo.activo, true);
  assert.equal(limpio.proyectos.length, data.proyectos.length);
  // No muta la entrada.
  assert.equal(tieneSecretos(data), true);
});

test('importar un archivo sin secretos conserva los actuales', () => {
  const actuales = conSecretos();
  const importados = quitarSecretos(structuredClone(actuales));
  const resultado = conservarSecretos(importados, actuales);
  assert.deepEqual(resultado.ajustes.reporteEquipo.enlaces, actuales.ajustes.reporteEquipo.enlaces);
  assert.equal(resultado.ajustes.reporteEquipo.equipo, actuales.ajustes.reporteEquipo.equipo);
  assert.equal(resultado.ajustes.calendarioExternoUrl, actuales.ajustes.calendarioExternoUrl);
});

test('si el archivo importado trae secretos propios, mandan los del archivo', () => {
  const actuales = conSecretos();
  const importados = structuredClone(actuales);
  importados.ajustes.calendarioExternoUrl = 'https://calendar.google.com/calendar/ical/otro/basic.ics';
  const resultado = conservarSecretos(importados, actuales);
  assert.equal(resultado.ajustes.calendarioExternoUrl, importados.ajustes.calendarioExternoUrl);
});

test('sin ajustes no inventa nada', () => {
  assert.deepEqual(quitarSecretos({ proyectos: [] }), { proyectos: [] });
  assert.deepEqual(conservarSecretos({ proyectos: [] }, {}), { proyectos: [] });
});

test('el snapshot público nunca lleva secretos', () => {
  assert.equal(tieneSecretos(redactarSnapshot(conSecretos())), false);
});
