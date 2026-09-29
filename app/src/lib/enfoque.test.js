import test from 'node:test';
import assert from 'node:assert/strict';
import { migrarDatos, normalizarAjustes } from './domain.js';
import { actualizarMiPerfil } from './mutators.js';
import {
  alcanceEfectivo, autorDeRegistro, filtrarHorizonte, filtrarPorEnfoque, miPerfil, porRevisar,
} from './enfoque.js';

const HOY = '2026-09-25';

function datos(ajustes = { miResponsableId: 'r-yo', miGrupoId: 'g-cuant' }) {
  return {
    ajustes,
    gruposEquipo: [{ id: 'g-cuant', nombre: 'Equipo cuantitativo' }, { id: 'g-cual', nombre: 'Equipo cualitativo' }],
    responsables: [
      { id: 'r-yo', nombre: 'Gonzalo', grupoId: 'g-cual', estado: 'activo' },
      { id: 'r-ana', nombre: 'Ana', grupoId: 'g-cuant', estado: 'activo' },
      { id: 'r-luis', nombre: 'Luis', grupoId: 'g-cuant', estado: 'activo' },
      { id: 'r-eva', nombre: 'Eva', grupoId: 'g-cual', estado: 'activo' },
      { id: 'r-ret', nombre: 'Retirado', grupoId: 'g-cuant', estado: 'retirado' },
    ],
    proyectos: [
      {
        id: 'p-ok', nombre: 'Aprobado', estado: 'ejecucion', fechaAprobacion: '2026-06-01',
        asignaciones: [{ id: 'a1', responsableId: 'r-luis', responsabilidad: 'coordina' }],
        entregables: [
          { id: 'e1', nombre: 'Informe de campo', fecha: '2026-09-30', estado: 'en_revision', responsableIds: ['r-ana'] },
          { id: 'e2', nombre: 'Base final', fecha: '2026-10-10', estado: 'en_curso', responsableIds: ['r-yo'] },
        ],
        controles: [{ id: 'campo', estado: 'en_revision', fechaObjetivo: '2026-09-27', responsableId: 'r-yo' }],
      },
      {
        id: 'p-sin', nombre: 'Sin aprobar', estado: 'planificacion', fechaAprobacion: '',
        entregables: [{ id: 'e3', nombre: 'Propuesta', fecha: '2026-09-28', estado: 'en_revision', responsableIds: ['r-yo'] }],
      },
      {
        id: 'p-fin', nombre: 'Finalizado', estado: 'finalizado', fechaAprobacion: '2026-01-10',
        entregables: [{ id: 'e4', nombre: 'Cierre', fecha: '2026-03-01', estado: 'en_revision', responsableIds: ['r-yo'] }],
      },
    ],
    bitacora: [
      {
        id: 'b1', proyectoId: 'p-ok', fecha: '2026-09-20', tipo: 'reunion', autorId: 'r-yo',
        texto: '- [ ] Enviar muestra @[Eva](persona:r-eva) @[29 set 2026](fecha:2026-09-29)\n- [x] Hecho @[Ana](persona:r-ana)',
      },
      {
        id: 'b2', proyectoId: 'p-ok', fecha: '2026-09-18', tipo: 'decision', autorId: 'r-yo',
        texto: 'Ampliar la muestra a 1200 casos.',
        seguimientoEstado: 'en_seguimiento', seguimientoResponsableId: 'r-yo', seguimientoFecha: '2026-10-02',
      },
      {
        id: 'b3', proyectoId: 'p-ok', fecha: '2026-09-17', tipo: 'decision', autorId: 'r-ana',
        texto: 'Cambiar el proveedor de campo.', seguimientoEstado: 'resuelto', seguimientoResponsableId: 'r-ana',
      },
    ],
    eventos: [],
  };
}

test('normalizarAjustes y migrarDatos siembran «Mi perfil» vacío sin tocar lo demás', () => {
  assert.deepEqual(normalizarAjustes(undefined), { miResponsableId: '', miGrupoId: '' });
  assert.deepEqual(normalizarAjustes({ miResponsableId: ' r-1 ', miGrupoId: 7, otro: true }),
    { miResponsableId: 'r-1', miGrupoId: '', otro: true });
  const migrado = migrarDatos({ version: 8, responsables: [], proyectos: [] });
  assert.deepEqual(migrado.ajustes, { miResponsableId: '', miGrupoId: '' });
  assert.deepEqual(migrarDatos(structuredClone(migrado)).ajustes, migrado.ajustes);
});

test('actualizarMiPerfil valida ids existentes, acepta vacío y no cambia nada ante un id inválido', () => {
  const base = datos({ miResponsableId: '', miGrupoId: '' });
  const conYo = actualizarMiPerfil({ responsableId: 'r-ana' })(base);
  assert.deepEqual(conYo.ajustes, { miResponsableId: 'r-ana', miGrupoId: '' });
  const conGrupo = actualizarMiPerfil({ grupoId: 'g-cuant' })(conYo);
  assert.deepEqual(conGrupo.ajustes, { miResponsableId: 'r-ana', miGrupoId: 'g-cuant' });
  assert.equal(actualizarMiPerfil({ responsableId: 'r-nadie' })(conGrupo), conGrupo);
  assert.equal(actualizarMiPerfil({ responsableId: 'r-ret' })(conGrupo), conGrupo, 'un retirado no puede ser «yo»');
  assert.equal(actualizarMiPerfil({ grupoId: 'g-nada' })(conGrupo), conGrupo);
  assert.equal(actualizarMiPerfil({ responsableId: 'r-ana' })(conGrupo), conGrupo, 'sin cambios devuelve el mismo objeto');
  const sinNadie = actualizarMiPerfil({ responsableId: null, grupoId: '' })(conGrupo);
  assert.deepEqual(sinNadie.ajustes, { miResponsableId: '', miGrupoId: '' });
});

test('miPerfil: equipo = integrantes del grupo + yo; sin perfil, el alcance se lee como «todo»', () => {
  const perfil = miPerfil(datos());
  assert.equal(perfil.yo.id, 'r-yo');
  assert.deepEqual([...perfil.idsEquipo].sort(), ['r-ana', 'r-luis', 'r-ret', 'r-yo']);
  const vacio = datos({ miResponsableId: 'r-borrado', miGrupoId: '' });
  assert.deepEqual(miPerfil(vacio).disponible, { todo: true, 'mi-equipo': false, yo: false });
  assert.equal(alcanceEfectivo(vacio, 'yo'), 'todo');
  assert.equal(alcanceEfectivo(datos(), 'mi-equipo'), 'mi-equipo');
  assert.equal(alcanceEfectivo(datos(), 'otro'), 'todo');
});

test('filtrarPorEnfoque recorta por responsables y por proyecto aprobado', () => {
  const data = datos();
  const items = [
    { id: 1, proyectoId: 'p-ok', responsableIds: ['r-ana'] },
    { id: 2, proyectoId: 'p-ok', responsableId: 'r-yo' },
    { id: 3, proyectoId: 'p-sin', responsableIds: ['r-eva'] },
    { id: 4, proyectoId: null, responsableIds: [] },
    { id: 5, proyectoId: 'p-sin', responsableIds: ['r-luis', 'r-eva'] },
  ];
  const ids = (lista) => lista.map((item) => item.id);
  assert.deepEqual(ids(filtrarPorEnfoque(items, data)), [1, 2, 3, 4, 5]);
  assert.deepEqual(ids(filtrarPorEnfoque(items, data, { alcance: 'yo' })), [2]);
  assert.deepEqual(ids(filtrarPorEnfoque(items, data, { alcance: 'mi-equipo' })), [1, 2, 5]);
  assert.deepEqual(ids(filtrarPorEnfoque(items, data, { soloAprobados: true })), [1, 2]);
  assert.deepEqual(ids(filtrarPorEnfoque(items, data, { alcance: 'mi-equipo', soloAprobados: true })), [1, 2]);
  // Extractor propio (p. ej. el responsable de seguimiento de la bitácora).
  const entradas = [{ id: 'x', proyectoId: 'p-ok', seguimientoResponsableId: 'r-yo' }];
  assert.equal(filtrarPorEnfoque(entradas, data, { alcance: 'yo', responsablesDe: (e) => [e.seguimientoResponsableId] }).length, 1);
});

test('filtrarHorizonte recalcula semanas y conteos', () => {
  const a = { id: 'a', dias: -2 };
  const b = { id: 'b', dias: 3 };
  const c = { id: 'c', dias: 12 };
  const d = { id: 'd', dias: 20 };
  const horizonte = {
    vencidos: [a], proximos: [b, c, d],
    semanas: [{ semana: '2026-09-28', items: [b] }, { semana: '2026-10-05', items: [c] }, { semana: '2026-10-12', items: [d] }],
    en7: 1, en14: 2, en30: 3,
  };
  const salida = filtrarHorizonte(horizonte, (items) => items.filter((item) => item.id !== 'c' && item.id !== 'a'));
  assert.deepEqual(salida.vencidos, []);
  assert.deepEqual(salida.semanas.map((semana) => semana.semana), ['2026-09-28', '2026-10-12']);
  assert.deepEqual([salida.en7, salida.en14, salida.en30], [1, 1, 2]);
});

test('porRevisar junta entregables y controles en revisión, compromisos y decisiones de proyectos aprobados', () => {
  const data = datos();
  const todo = porRevisar(data, { hoy: HOY });
  assert.deepEqual(todo.map((item) => item.id), [
    'control:p-ok:campo',
    'compromiso:b1:0',
    'entregable:p-ok:e1',
    'decision:bitacora:b2',
  ]);
  const [control, compromiso, entregable, decision] = todo;
  assert.equal(control.destino, '/proyectos/p-ok/control-riesgos?control=campo');
  assert.equal(entregable.destino, '/proyectos/p-ok/insumos-entregables?entregable=e1');
  assert.equal(compromiso.destino, '/gestion-area/bitacora?entrada=b1');
  assert.equal(decision.destino, '/gestion-area/bitacora?modo=pendientes&entrada=b2');
  assert.deepEqual(decision.responsableIds, ['r-yo']);
  assert.equal(entregable.dias, 5);

  assert.deepEqual(porRevisar(data, { alcance: 'yo', hoy: HOY }).map((item) => item.tipo), ['control', 'decision']);
  // Eva es de otro grupo: su compromiso queda fuera de «Mi equipo».
  assert.deepEqual(porRevisar(data, { alcance: 'mi-equipo', hoy: HOY }).map((item) => item.tipo), ['control', 'entregable', 'decision']);
  assert.deepEqual(porRevisar(data, { alcance: 'yo', proyectoId: 'p-sin', hoy: HOY }), []);
});

test('alternarProyectoFijado fija y suelta sin duplicar; un id que no existe no cambia nada', async () => {
  const { alternarProyectoFijado } = await import('./mutators.js');
  const base = { ...datos(), proyectos: [{ id: 'p1' }, { id: 'p2' }] };
  const uno = alternarProyectoFijado('p2')(base);
  assert.deepEqual(uno.ajustes.proyectosFijados, ['p2']);
  const dos = alternarProyectoFijado('p1')(uno);
  assert.deepEqual(dos.ajustes.proyectosFijados, ['p2', 'p1']);
  assert.deepEqual(alternarProyectoFijado('p2')(dos).ajustes.proyectosFijados, ['p1']);
  assert.ok(!('proyectosFijados' in alternarProyectoFijado('p1')(alternarProyectoFijado('p2')(dos)).ajustes), 'sin fijados el campo desaparece');
  assert.equal(alternarProyectoFijado('p-nada')(base), base);
  assert.deepEqual(normalizarAjustes({ proyectosFijados: ['p1', ' p1 ', 3, ''] }).proyectosFijados, ['p1']);
});

test('Mi equipo sigue la jerarquía: la jefa ve a su equipo directo y al del analista', () => {
  const data = {
    ajustes: { miResponsableId: 'jefa' },
    gruposEquipo: [{ id: 'cuali', nombre: 'Cualitativo', jefeId: 'jefa' }, { id: 'cuanti', nombre: 'Cuantitativo', jefeId: 'analista' }],
    responsables: [
      { id: 'jefa', nombre: 'Jefa' },
      { id: 'analista', nombre: 'Analista', grupoId: 'cuanti', jefeId: 'jefa' },
      { id: 'kamila', nombre: 'Kamila', grupoId: 'cuanti' },
      { id: 'lucia', nombre: 'Lucía', grupoId: 'cuali' },
      { id: 'otra', nombre: 'Otra' },
    ],
  };
  assert.deepStrictEqual([...miPerfil(data).idsEquipo].sort(), ['analista', 'jefa', 'kamila', 'lucia']);
  const analista = { ...data, ajustes: { miResponsableId: 'analista' } };
  assert.deepStrictEqual([...miPerfil(analista).idsEquipo].sort(), ['analista', 'kamila']);
  assert.strictEqual(miPerfil(analista).disponible['mi-equipo'], true);
});

test('autorDeRegistro: quien marcó «Soy yo» registra; sin perfil o retirado, se pregunta', () => {
  const base = { responsables: [{ id: 'g', nombre: 'Gonzalo' }, { id: 'r', nombre: 'Renzo', estado: 'retirado' }] };
  assert.equal(autorDeRegistro({ ...base, ajustes: { miResponsableId: 'g' } }), 'g');
  assert.equal(autorDeRegistro({ ...base, ajustes: {} }), null);
  assert.equal(autorDeRegistro({ ...base, ajustes: { miResponsableId: 'r' } }), null);
});
