import test from 'node:test';
import assert from 'node:assert/strict';
import { migrarDatos } from '../domain.js';
import { migrarRumbo } from './migrar-rumbo.js';

// Datos ficticios: una cartera de Rumbo (versión 1) y una de ArtTracker.
const rumbo = () => ({
  version: 1,
  responsables: [
    { id: 'r-a', nombre: 'Persona Ána', rol: 'analista', iniciales: 'PA' },
    { id: 'r-b', nombre: 'Persona Bruno', rol: 'campo', iniciales: 'PB' },
  ],
  catalogos: { categorias: [{ id: 'c-x', nombre: 'Encuestas', color: '#336699' }, { id: 'c-y', nombre: 'Categoría nueva', color: '#996633' }] },
  proyectos: [
    { id: 'p-1', nombre: 'Estudio ficticio uno', codigo: 'FIC-1', estado: 'activo', categoriaId: 'c-x', responsableIds: ['r-a', 'r-b'], deadline: '2026-06-30', etapas: [{ id: 'e-1', nombre: 'Campo', inicio: '2026-05-01', fin: '2026-06-30' }], insumos: [], entregables: [{ id: 'd-1', nombre: 'Informe', fecha: '2026-06-30', estado: 'pendiente', macroId: 'm-1' }] },
    { id: 'p-2', nombre: 'Estudio repetido', codigo: 'FIC-2', estado: 'activo', responsableIds: ['r-a'], etapas: [], insumos: [], entregables: [] },
  ],
  macros: [
    { id: 'm-1', proyectoId: 'p-1', etapaId: 'e-1', nombre: 'Aplicación de encuestas', inicio: '2026-05-04', fin: '2026-06-30', responsableId: 'r-b', estado: 'pendiente' },
    { id: 'm-choca', proyectoId: 'p-1', etapaId: 'e-1', nombre: 'Supervisión', inicio: '2026-05-04', fin: '2026-05-29', responsableId: 'r-a', estado: 'pendiente' },
    { id: 'm-2', proyectoId: 'p-2', etapaId: null, nombre: 'Del repetido', inicio: '2026-05-04', fin: '2026-05-05', estado: 'pendiente' },
  ],
  micros: [{ id: 'mi-1', proyectoId: 'p-1', macroId: 'm-choca', nombre: 'Visita', fecha: '2026-05-06', dias: 1, responsableIds: ['r-a', 'r-b'], estado: 'pendiente' }],
  bitacora: [
    { id: 'b-1', proyectoId: 'p-1', tipo: 'decision', fecha: '2026-05-02', autorId: 'r-a', texto: 'Se acordó la muestra' },
    { id: 'b-2', proyectoId: 'p-2', tipo: 'avance', fecha: '2026-05-02', autorId: 'r-a', texto: 'No se trae' },
  ],
});
const arttracker = () => migrarDatos({
  version: 2,
  responsables: [{ id: 'r-otro', nombre: 'persona ana', rol: 'analista', iniciales: 'PA' }],
  catalogos: { categorias: [{ id: 'c-local', nombre: 'Encuestas', color: '#000000' }] },
  proyectos: [{ id: 'p-local', nombre: 'Estudio repetido', codigo: 'OTRO', estado: 'activo', responsableIds: ['r-otro'], etapas: [], insumos: [], entregables: [] }],
  macros: [{ id: 'm-choca', proyectoId: 'p-local', etapaId: null, nombre: 'Ya existía', inicio: '2026-07-01', fin: '2026-07-02', estado: 'pendiente' }],
  micros: [], bitacora: [], eventos: [],
});

test('migrarRumbo: trae lo que falta, sin repetir proyectos ni personas', () => {
  const destino = arttracker();
  const copia = JSON.stringify(destino);
  const { datos, informe } = migrarRumbo(destino, rumbo(), { ahora: '2026-12-12T00:00:00.000Z' });
  assert.equal(JSON.stringify(destino), copia, 'no toca la entrada');

  assert.deepEqual(informe.proyectos.traidos, ['Estudio ficticio uno']);
  assert.deepEqual(informe.proyectos.repetidos, [{ nombre: 'Estudio repetido', yaEstaComo: 'Estudio repetido' }]);
  assert.equal(informe.personas.emparejadas, 1);
  assert.deepEqual(informe.personas.agregadas, ['Persona Bruno']);
  assert.equal(informe.categorias.agregadas, 1);
  assert.equal(informe.macros, 2);
  assert.equal(informe.micros, 1);
  assert.equal(informe.notas, 1);
  assert.equal(informe.idsCambiados, 1);

  assert.equal(datos.proyectos.length, 2);
  const p1 = datos.proyectos.find((p) => p.id === 'p-1');
  assert.deepEqual(p1.responsableIds, ['r-otro', 'r-b']);
  assert.equal(p1.categoriaId, 'c-local');
  assert.equal(datos.responsables.length, 2);
  assert.ok(datos.catalogos.categorias.some((c) => c.id === 'c-y'));

  // El id que chocaba cambia y sus referencias lo siguen.
  assert.equal(datos.macros.find((m) => m.id === 'm-choca').nombre, 'Ya existía');
  const supervision = datos.macros.find((m) => m.nombre === 'Supervisión');
  assert.notEqual(supervision.id, 'm-choca');
  assert.equal(supervision.responsableId, 'r-otro');
  const micro = datos.micros.find((m) => m.id === 'mi-1');
  assert.equal(micro.macroId, supervision.id);
  assert.deepEqual(micro.responsableIds, ['r-otro', 'r-b']);
  assert.equal(p1.entregables[0].macroId, 'm-1');
  assert.equal(datos.bitacora.find((b) => b.id === 'b-1').autorId, 'r-otro');
  assert.ok(!datos.bitacora.some((b) => b.id === 'b-2'));
  assert.ok(!datos.macros.some((m) => m.id === 'm-2'));
});

test('migrarRumbo: correrla dos veces no duplica', () => {
  const una = migrarRumbo(arttracker(), rumbo()).datos;
  const dos = migrarRumbo(una, rumbo());
  assert.deepEqual(dos.informe.proyectos.traidos, []);
  assert.equal(dos.datos.proyectos.length, una.proyectos.length);
  assert.equal(dos.datos.macros.length, una.macros.length);
});
