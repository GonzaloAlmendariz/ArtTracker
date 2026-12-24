import test from 'node:test';
import assert from 'node:assert/strict';
import {
  construirMatrizResponsabilidades, evaluarGobernanzaCartera, evaluarGobernanzaProyecto,
  sugerirResponsableCompuerta,
} from './responsibility-governance.js';

const base = () => ({
  responsables: [
    { id: 'r-a', nombre: 'Ana', rol: 'analista' },
    { id: 'r-p', nombre: 'Paula', rol: 'practicante' },
    { id: 'r-c', nombre: 'Carlos', rol: 'consultor' },
  ],
  proyectos: [{
    id: 'p-1', nombre: 'Estudio', estado: 'activo', etapaPipeline: 'procesamiento',
    propuestaTipo: 'web', responsableIds: ['r-a', 'r-p', 'r-c'],
    asignaciones: [
      { responsableId: 'r-a', responsabilidad: 'coordina' },
      { responsableId: 'r-p', responsabilidad: 'ejecuta' },
      { responsableId: 'r-a', responsabilidad: 'informa' },
    ],
  }],
});

test('reconoce una gobernanza explícita con funciones esenciales completas', () => {
  const data = base();
  data.responsables.push({ id: 'r-d', nombre: 'Diego', rol: 'analista' });
  data.proyectos[0].asignaciones.push(
    { responsableId: 'r-c', responsabilidad: 'campo' },
    { responsableId: 'r-c', responsabilidad: 'cuali' },
    { responsableId: 'r-p', responsabilidad: 'recopilador' },
    { responsableId: 'r-d', responsabilidad: 'procesamiento' },
  );
  const resultado = evaluarGobernanzaProyecto(data, 'p-1');
  assert.equal(resultado.estado, 'completo');
  assert.equal(resultado.cobertura, 100);
  assert.deepEqual(resultado.esperadas.map((item) => item.id), [
    'coordina', 'ejecuta', 'campo', 'cuali', 'informa', 'recopilador', 'procesamiento',
  ]);
});

test('los recursos técnicos cubren su función sin convertirse en personas huérfanas', () => {
  const data = base();
  data.proyectos[0].asignaciones.push(
    { responsabilidad: 'recopilador', sujetoTipo: 'recurso', responsableId: null, recurso: 'Kobo Toolbox' },
    { responsabilidad: 'procesamiento', sujetoTipo: 'recurso', responsableId: null, recurso: 'Prosecnur' },
  );
  const resultado = evaluarGobernanzaProyecto(data, 'p-1');
  assert.equal(resultado.esperadas.find((item) => item.id === 'recopilador').cubierta, true);
  assert.deepEqual(resultado.esperadas.find((item) => item.id === 'procesamiento').recursos, ['Prosecnur']);
  assert.equal(resultado.huerfanas.length, 0);
  assert.ok(resultado.concentradas.every((item) => item.responsableId !== null));
});

test('distingue un equipo histórico por formalizar de un proyecto sin conducción', () => {
  const data = base();
  data.proyectos[0].asignaciones = [];
  const implicita = evaluarGobernanzaProyecto(data, 'p-1');
  assert.equal(implicita.estado, 'por_formalizar');
  assert.equal(implicita.esperadas.find((item) => item.id === 'coordina')?.sugerido?.responsableId, 'r-a');
  assert.equal(implicita.esperadas.find((item) => item.id === 'ejecuta')?.sugerido?.responsableId, 'r-p');
  data.proyectos[0].responsableIds = [];
  assert.equal(evaluarGobernanzaProyecto(data, 'p-1').estado, 'sin_conduccion');
});

test('detecta una función de campo faltante sin volver elegible al equipo histórico', () => {
  const data = base();
  data.macros = [{ id: 'm-1', proyectoId: 'p-1', nombre: 'Trabajo de campo', estado: 'en_curso' }];
  const resultado = evaluarGobernanzaProyecto(data, 'p-1');
  const campo = resultado.faltantes.find((item) => item.id === 'campo');
  assert.equal(resultado.estado, 'incompleto');
  assert.equal(resultado.cobertura, 75);
  assert.equal(campo?.sugerido?.responsableId, 'r-p');
});

test('conecta cada compuerta con la responsabilidad formalizada más pertinente', () => {
  const data = base();
  data.proyectos[0].asignaciones.push(
    { responsableId: 'r-c', responsabilidad: 'campo' },
    { responsableId: 'r-c', responsabilidad: 'cuali' },
  );
  assert.deepEqual(
    sugerirResponsableCompuerta(data, 'p-1', 'transferencia'),
    { responsableId: 'r-a', nombre: 'Ana', responsabilidad: 'coordina', responsabilidadLabel: 'Coordina' },
  );
  assert.equal(sugerirResponsableCompuerta(data, 'p-1', 'instrumentos')?.responsableId, 'r-p');
  assert.equal(sugerirResponsableCompuerta(data, 'p-1', 'campo')?.responsableId, 'r-c');
  assert.equal(sugerirResponsableCompuerta(data, 'p-1', 'cierre')?.responsableId, 'r-a');
});

test('omite asignaciones huérfanas al sugerir una compuerta', () => {
  const data = base();
  data.proyectos[0].asignaciones = [{ responsableId: 'r-ausente', responsabilidad: 'coordina' }];
  assert.equal(sugerirResponsableCompuerta(data, 'p-1', 'planificacion'), null);
});

test('señala coordinación ambigua, concentración y referencias huérfanas', () => {
  const data = base();
  data.proyectos[0].asignaciones.push(
    { responsableId: 'r-p', responsabilidad: 'coordina' },
    { responsableId: 'r-a', responsabilidad: 'campo' },
    { responsableId: 'r-a', responsabilidad: 'cuali' },
    { responsableId: 'r-inexistente', responsabilidad: 'apoya' },
  );
  const resultado = evaluarGobernanzaProyecto(data, 'p-1');
  assert.equal(resultado.estado, 'revisar');
  assert.equal(resultado.coordinadores.length, 2);
  assert.equal(resultado.concentradas[0].responsableId, 'r-a');
  assert.equal(resultado.huerfanas.length, 1);
});

test('resume únicamente la cartera viva', () => {
  const data = base();
  data.responsables.push({ id: 'r-d', nombre: 'Diego', rol: 'analista' });
  data.proyectos[0].asignaciones.push(
    { responsableId: 'r-c', responsabilidad: 'campo' },
    { responsableId: 'r-c', responsabilidad: 'cuali' },
    { responsableId: 'r-p', responsabilidad: 'recopilador' },
    { responsableId: 'r-d', responsabilidad: 'procesamiento' },
  );
  data.proyectos.push({ ...data.proyectos[0], id: 'p-2', estado: 'cerrado' });
  data.proyectos.push({ ...data.proyectos[0], id: 'p-3', asignaciones: [] });
  const cartera = evaluarGobernanzaCartera(data);
  assert.equal(cartera.proyectos.length, 2);
  assert.equal(cartera.completos, 1);
  assert.equal(cartera.porFormalizar, 1);
  assert.equal(cartera.funcionesFaltantes, 0);
  assert.equal(cartera.funcionesPorFormalizar, 2, 'sin plan solo hacen falta quién coordina y quién ejecuta');
});

test('usa el mismo conjunto operativo para los cuatro estados y sus equivalentes legacy', () => {
  const data = base();
  const estados = [
    'iniciado', 'planificacion', 'ejecucion', 'finalizado',
    'planificado', 'activo', 'pausado', 'cerrado',
  ];
  data.proyectos = estados.map((estado, indice) => ({
    ...data.proyectos[0],
    id: `p-${indice + 1}`,
    nombre: estado,
    estado,
  }));
  const operativos = new Set(['p-1', 'p-2', 'p-3', 'p-5', 'p-6', 'p-7']);
  const cartera = evaluarGobernanzaCartera(data);
  const matriz = construirMatrizResponsabilidades(data);
  assert.deepEqual(new Set(cartera.proyectos.map((proyecto) => proyecto.proyectoId)), operativos);
  assert.deepEqual(new Set(matriz.proyectos.map((proyecto) => proyecto.id)), operativos);
});

test('construye una matriz transversal sin confundir equipo histórico con funciones explícitas', () => {
  const data = base();
  data.proyectos.push({
    ...data.proyectos[0], id: 'p-2', codigo: 'B-02',
    asignaciones: [{ responsableId: 'r-a', responsabilidad: 'coordina' }],
    responsableIds: ['r-a', 'r-c'],
  });
  const matriz = construirMatrizResponsabilidades(data);
  const ana = matriz.filas.find((fila) => fila.responsableId === 'r-a');
  const carlos = matriz.filas.find((fila) => fila.responsableId === 'r-c');
  assert.equal(matriz.proyectos.length, 2);
  assert.equal(ana.coordinaciones, 2);
  assert.equal(ana.funciones, 3);
  assert.equal(carlos.celdas.get('p-2').tipo, 'historica');
  assert.equal(carlos.funciones, 0);
  assert.equal(matriz.historicas, 2, 'Carlos conserva dos vínculos históricos sin recibir funciones explícitas');
});

test('coordinar varios proyectos no es concentración; tres funciones más en uno solo, sí', () => {
  const data = base();
  data.proyectos = Array.from({ length: 5 }, (_, indice) => ({
    ...data.proyectos[0], id: `p-${indice + 1}`, codigo: `P-${indice + 1}`,
    asignaciones: [
      { responsableId: 'r-a', responsabilidad: 'coordina' },
      ...(indice ? [] : ['ejecuta', 'campo', 'informa'].map((responsabilidad) => ({ responsableId: 'r-p', responsabilidad }))),
    ],
    responsableIds: ['r-a', 'r-p'],
  }));
  const matriz = construirMatrizResponsabilidades(data);
  assert.equal(matriz.filas.find((fila) => fila.responsableId === 'r-a').estado, 'distribuida');
  assert.equal(matriz.filas.find((fila) => fila.responsableId === 'r-p').estado, 'concentrada');
  assert.equal(matriz.concentradas, 1);
});
