import test from 'node:test';
import assert from 'node:assert/strict';
import {
  datosCargaPorGrupo, FILTRO_EQUIPO_SIN_GRUPO, referenciasHistoricasResponsable,
  referenciasOperativasResponsable, referenciasResponsable, responsablesActivos,
} from './team-management.js';
import {
  addGrupoEquipo, addResponsable, delGrupoEquipo, delResponsable, reactivarResponsable,
  retirarResponsable, updGrupoEquipo, updResponsable,
} from './mutators.js';

const base = () => ({
  gruposEquipo: [
    { id: 'g-cuanti', nombre: 'Equipo cuantitativo' },
    { id: 'g-pulso', nombre: 'Equipo Pulso' },
  ],
  responsables: [
    { id: 'r-1', nombre: 'Ana Pérez', rol: 'analista', grupoId: 'g-cuanti', iniciales: 'AP' },
    { id: 'r-2', nombre: 'Luis Rojas', rol: 'consultor', grupoId: null, iniciales: 'LR' },
  ],
  proyectos: [{ id: 'p-1', responsableIds: ['r-1'], asignaciones: [] }],
  macros: [{ id: 'm-1', responsableId: 'r-1' }],
  micros: [],
  eventos: [{ id: 'e-1', responsableIds: [], origenComite: { agenda: [{ responsableId: 'r-1' }] } }],
  oportunidades: [],
  bitacora: [{ id: 'b-1', autorId: 'r-1' }],
});

test('resume las referencias que impiden retirar a un integrante', () => {
  assert.deepEqual(referenciasResponsable(base(), 'r-1'), {
    proyectos: 1, actividades: 1, agenda: 1, oportunidades: 0, bitacora: 1, compromisos: 0, total: 4,
  });
});

test('un compromiso mencionado dentro de una nota también retiene a la persona', () => {
  // El compromiso no pasa por `seguimientoResponsableId`: vive dentro del texto.
  // Sin contarlo, alguien con trabajo asumido figuraba como listo para retirar.
  const data = base();
  data.proyectos = [];
  data.macros = [];
  data.eventos = [];
  data.bitacora = [{
    id: 'b-2',
    texto: '- [ ] Cerrar la muestra — @[Ana Pérez](persona:r-1) — @[14 ago 2026](fecha:2026-08-14)',
  }];
  const operativas = referenciasOperativasResponsable(data, 'r-1');
  assert.equal(operativas.compromisos, 1);
  assert.equal(operativas.total, 1, 'un compromiso abierto basta para bloquear el retiro');
  assert.equal(retirarResponsable('r-1', '2026-07-19T10:00:00.000Z')(data), data);

  // Cumplido pasa a ser memoria y deja de bloquear.
  const cumplido = { ...data, bitacora: [{ ...data.bitacora[0], texto: data.bitacora[0].texto.replace('- [ ]', '- [x]') }] };
  assert.equal(referenciasOperativasResponsable(cumplido, 'r-1').total, 0);
  assert.equal(referenciasHistoricasResponsable(cumplido, 'r-1').compromisos, 1);
  assert.equal(retirarResponsable('r-1', '2026-07-19T10:00:00.000Z')(cumplido).responsables[0].estado, 'retirado');
});

test('impide retirar integrantes con obligaciones y conserva la identidad de integrantes libres', () => {
  const data = base();
  assert.equal(retirarResponsable('r-1', '2026-07-19T10:00:00.000Z')(data), data);
  const retirado = retirarResponsable('r-2', '2026-07-19T10:00:00-05:00')(data);
  assert.deepEqual(retirado.responsables.map((item) => item.id), ['r-1', 'r-2']);
  assert.equal(retirado.responsables[1].estado, 'retirado');
  assert.equal(retirado.responsables[1].retiradoEn, '2026-07-19T15:00:00.000Z');
  assert.deepEqual(responsablesActivos(retirado).map((item) => item.id), ['r-1']);
  assert.equal(reactivarResponsable('r-2')(retirado).responsables[1].estado, 'activo');
  assert.equal(delResponsable('r-1')(data), data);
});

test('separa obligaciones abiertas de referencias históricas para permitir el retiro', () => {
  const data = base();
  data.proyectos[0].estado = 'cerrado';
  data.macros[0].estado = 'hecha';
  data.eventos[0].estado = 'completado';
  assert.equal(referenciasOperativasResponsable(data, 'r-1').total, 0);
  assert.ok(referenciasHistoricasResponsable(data, 'r-1').total > 0);
  const retirado = retirarResponsable('r-1', '2026-07-19T10:00:00.000Z')(data);
  assert.equal(retirado.responsables[0].estado, 'retirado');
  assert.equal(retirado.bitacora[0].autorId, 'r-1');
});

test('edita nombre y rol, recalculando iniciales', () => {
  const actualizado = updResponsable('r-2', { nombre: '  Lucía del Río ', rol: 'practicante' })(base());
  assert.deepEqual(actualizado.responsables[1], {
    id: 'r-2', nombre: 'Lucía del Río', rol: 'practicante', grupoId: null, iniciales: 'LD',
  });
});

test('crea, renombra y elimina grupos sin eliminar a sus integrantes', () => {
  const creado = addGrupoEquipo({ nombre: '  Campo  ' })(base());
  const nuevo = creado.gruposEquipo.find((grupo) => grupo.nombre === 'Campo');
  assert.ok(nuevo);
  const renombrado = updGrupoEquipo(nuevo.id, { nombre: 'Operaciones' })(creado);
  const conPersona = updResponsable('r-2', { grupoId: nuevo.id })(renombrado);
  const eliminado = delGrupoEquipo(nuevo.id)(conPersona);
  assert.equal(eliminado.gruposEquipo.some((grupo) => grupo.id === nuevo.id), false);
  assert.equal(eliminado.responsables.find((persona) => persona.id === 'r-2').grupoId, null);
  assert.equal(eliminado.responsables.length, 2);
});

test('permite roles por confirmar y valida el grupo al agregar integrantes', () => {
  const agregado = addResponsable({ nombre: '  Nora Vega ', rol: 'sin_definir', grupoId: 'g-cuanti' })(base());
  assert.deepEqual(agregado.responsables.at(-1), {
    id: agregado.responsables.at(-1).id,
    nombre: 'Nora Vega', rol: 'sin_definir', grupoId: 'g-cuanti', iniciales: 'NV',
    estado: 'activo', retiradoEn: null,
  });
});

test('filtra responsables y actividades con el mismo contrato que usa Carga', () => {
  const data = {
    ...base(),
    macros: [
      { id: 'm-1', responsableId: 'r-1' },
      { id: 'm-2', responsableId: 'r-2' },
      { id: 'm-3', responsableId: null },
    ],
    micros: [{ id: 'mi-1', responsableId: 'r-1' }],
  };
  const cuanti = datosCargaPorGrupo(data, 'g-cuanti');
  assert.deepEqual(cuanti.responsables.map((persona) => persona.id), ['r-1']);
  assert.deepEqual(cuanti.macros.map((actividad) => actividad.id), ['m-1']);
  assert.deepEqual(cuanti.micros.map((actividad) => actividad.id), ['mi-1']);
  assert.deepEqual(datosCargaPorGrupo(data, FILTRO_EQUIPO_SIN_GRUPO).responsables.map((persona) => persona.id), ['r-2']);
});

test('proyectosDeTrabajo une funciones asignadas y actividades abiertas, sin proyectos finalizados', async () => {
  const { proyectosDeTrabajo } = await import('./team-management.js');
  const datos = {
    proyectos: [
      { id: 'p1', nombre: 'Alfa', asignaciones: [] },
      { id: 'p2', nombre: 'Beta', asignaciones: [{ responsableId: 'r1', responsabilidad: 'coordina' }] },
      { id: 'p3', nombre: 'Gama', estado: 'finalizado', asignaciones: [] },
    ],
    macros: [
      { id: 'm1', proyectoId: 'p1', responsableIds: ['r1'], estado: 'pendiente' },
      { id: 'm2', proyectoId: 'p1', responsableId: 'r1', estado: 'en_curso' },
      { id: 'm3', proyectoId: 'p3', responsableId: 'r1', estado: 'pendiente' },
    ],
    micros: [{ id: 'u1', proyectoId: 'p1', responsableId: 'r1', estado: 'hecha' }],
  };
  const r = proyectosDeTrabajo(datos, 'r1');
  assert.deepEqual(r.map((x) => [x.proyecto.id, x.actividades]), [['p1', 2], ['p2', 0]]);
  assert.deepEqual(proyectosDeTrabajo(datos, 'otra'), []);
});
