import test from 'node:test';
import assert from 'node:assert/strict';
import { migrarDatos } from '../domain.js';
import { listarVencidos } from './vencidos.js';
import { resumenHoy } from './consultas.js';
import { proyectoFinalizado } from '../project-lifecycle.js';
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
  assert.deepEqual(informe.proyectos.repetidos, [{ idRumbo: 'p-2', nombre: 'Estudio repetido', yaEstaComo: 'Estudio repetido', id: 'p-local', por: 'igual' }]);
  assert.deepEqual(informe.errores, []);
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

test('migrarRumbo archivado: llegan finalizados y siguen así al abrir los datos', () => {
  const conFuente = rumbo();
  conFuente.proyectos[0].estadoFuente = 'Ejecución';
  const { datos, informe } = migrarRumbo(arttracker(), conFuente, { ahora: '2026-12-12T00:00:00.000Z', archivado: true });
  assert.deepEqual(informe.proyectos.archivados, ['Estudio ficticio uno']);
  const p1 = datos.proyectos.find((p) => p.id === 'p-1');
  assert.equal(p1.estado, 'finalizado');
  assert.equal(p1.estadoFuente, undefined);
  assert.deepEqual(p1.archivadoAlMigrar, { en: '2026-12-12T00:00:00.000Z', estadoAnterior: 'activo', estadoFuente: 'Ejecución' });
  // Guardar y abrir no lo devuelve a Ejecución.
  const abierto = migrarDatos(JSON.parse(JSON.stringify(datos)));
  assert.ok(proyectoFinalizado(abierto.proyectos.find((p) => p.id === 'p-1')));
  // Sus actividades vencidas no aparecen en Hoy ni en vencidos.
  const hoy = '2026-12-12';
  assert.ok(!listarVencidos(abierto, { hoy }).items?.some?.((x) => x.proyectoId === 'p-1'));
  assert.ok(!JSON.stringify(listarVencidos(abierto, { hoy })).includes('p-1'));
  assert.ok(!resumenHoy(abierto, { hoy }).atrasadas.some((a) => a.proyectoId === 'p-1'));
  // Sin la opción, el mismo proyecto llegaría en curso (y con atrasos).
  const enCurso = migrarDatos(JSON.parse(JSON.stringify(migrarRumbo(arttracker(), conFuente).datos)));
  assert.ok(resumenHoy(enCurso, { hoy }).atrasadas.some((a) => a.proyectoId === 'p-1'));
});

test('migrarRumbo: excluir, equivalencias, alias de personas y parecidos', () => {
  const r = rumbo();
  r.proyectos.push({ id: 'p-3', nombre: 'Tracking de marca ficticia 2026', codigo: 'TMF26', estado: 'activo', responsableIds: ['r-s'], etapas: [], insumos: [], entregables: [] });
  r.proyectos.push({ id: 'p-4', nombre: 'Otro estudio', codigo: 'OTR', estado: 'activo', etapas: [], insumos: [], entregables: [] });
  r.responsables.push({ id: 'r-s', nombre: 'Sabi', rol: 'campo', iniciales: 'S' });
  r.responsables.push({ id: 'r-pc', nombre: 'Persona Carla', rol: 'campo', iniciales: 'PC' });
  const destino = arttracker();
  destino.responsables.push({ id: 'r-sab', nombre: 'Sabina Ficticia', rol: 'campo', iniciales: 'SF' });
  destino.proyectos.push({ ...destino.proyectos[0], id: 'p-tm', nombre: 'Tracking marca ficticia', codigo: 'TMF' });
  destino.proyectos.push({ ...destino.proyectos[0], id: 'p-migrado', nombre: 'Nombre nuevo del uno', codigo: 'NUEVO' });

  const { datos, informe } = migrarRumbo(migrarDatos(destino), r, {
    excluir: ['p-4'], equivalencias: { 'p-1': 'p-migrado' }, personas: { Sabi: 'r-sab' },
  });
  assert.deepEqual(informe.errores, []);
  assert.deepEqual(informe.proyectos.traidos, ['Tracking de marca ficticia 2026']);
  assert.deepEqual(informe.proyectos.excluidos, [{ idRumbo: 'p-4', nombre: 'Otro estudio' }]);
  assert.deepEqual(informe.proyectos.repetidos.map((x) => [x.idRumbo, x.id, x.por]), [['p-1', 'p-migrado', 'equivalencia'], ['p-2', 'p-local', 'igual']]);
  assert.deepEqual(informe.proyectos.posibles.map((x) => [x.idRumbo, x.id]), [['p-3', 'p-tm']]);
  assert.deepEqual(informe.personas.porAlias, [{ nombre: 'Sabi', como: 'Sabina Ficticia' }]);
  assert.deepEqual(datos.proyectos.find((p) => p.id === 'p-3').responsableIds, ['r-sab']);
  // Persona Carla se agrega, pero se avisa que se parece a «persona ana».
  assert.deepEqual(informe.personas.posibles.map((x) => [x.nombre, x.id]), [['Persona Bruno', 'r-otro'], ['Persona Carla', 'r-otro']]);
  assert.ok(!datos.proyectos.some((p) => p.id === 'p-1' || p.id === 'p-4'));

  // Opciones mal escritas: se informan.
  const mal = migrarRumbo(migrarDatos(destino), r, { excluir: ['no-existe'], equivalencias: { 'p-1': 'tampoco' }, personas: { Sabi: 'nadie' } });
  assert.equal(mal.informe.errores.length, 3);
});
