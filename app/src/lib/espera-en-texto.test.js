import test from 'node:test';
import assert from 'node:assert/strict';
import { esperaEnTexto } from './espera-en-texto.js';
import { lineasCandidatas } from './transcripcion.js';
import { loQueEsperoDeOtros } from './esperas.js';

const equipo = ['Gonzalo', 'Renzo', 'Kamila', 'Ulises'];

test('reconoce una espera y de quién, sin confundirla con una expectativa', () => {
  assert.equal(esperaEnTexto('Esperar la respuesta de Lucía sobre el envío de correos', { equipo }).de, 'Lucía');
  assert.equal(esperaEnTexto('Se está a la espera de las decisiones que el equipo investigador tome', { equipo }).de, 'Equipo investigador');
  assert.equal(esperaEnTexto('Se envía para su aprobación por parte del equipo investigador hasta el lunes', { equipo }).de, 'Equipo investigador');
  assert.equal(esperaEnTexto('Marta (Oficina) compartirá la tabla de equivalencias', { equipo }).de, 'Marta (Oficina)');
  // Alguien del equipo no es «de fuera».
  assert.equal(esperaEnTexto('Kamila enviará la base el lunes', { equipo }), null);
  assert.equal(esperaEnTexto('Se espera que lleguen 6 encuestas más', { equipo }), null);
  assert.equal(esperaEnTexto('Esperamos confirmación', { equipo }).de, null);
});

test('al pegar, la espera sale como compromiso en espera y llega a Esperas con de quién', () => {
  const data = {
    responsables: equipo.map((nombre, i) => ({ id: `r-${i}`, nombre, estado: 'activo' })),
    proyectos: [{ id: 'p-1', codigo: 'EGR', nombre: 'Perfil de Egresados', estado: 'ejecucion', entregables: [] }],
    macros: [], micros: [], bitacora: [], eventos: [],
  };
  const [linea] = lineasCandidatas('Esperar la respuesta de Lucía sobre el envío de correos a noveno.', data, { proyectoIds: ['p-1'], fechaReunion: '2026-10-02' });
  assert.equal(linea.tipo, 'pendiente');
  assert.deepEqual(linea.espera, { de: 'Lucía' });
  assert.match(linea.linea, /@\[esperando\]\(estado:esperando@2026-10-02\)$/);
  assert.ok(linea.motivos.includes('Se espera a Lucía'));
  const conNota = { ...data, bitacora: [{ id: 'b-1', proyectoId: 'p-1', fecha: '2026-10-02', texto: linea.linea }] };
  const [espera] = loQueEsperoDeOtros(conNota, '2026-10-03');
  assert.equal(espera.kind, 'compromiso');
  assert.equal(espera.de, 'Lucía');
});
