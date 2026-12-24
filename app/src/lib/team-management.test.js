import test from 'node:test';
import assert from 'node:assert/strict';
import {
  datosCargaPorGrupo, FILTRO_EQUIPO_SIN_GRUPO, referenciasHistoricasResponsable,
  referenciasOperativasResponsable, referenciasResponsable, responsablesActivos,
  inicialesUnicas, nombreCorto, personasJuntas,
} from './team-management.js';
import { migrarDatos, normalizarCorreo } from './domain.js';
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
    proyectos: 1, actividades: 1, entregas: 0, agenda: 1, oportunidades: 0, bitacora: 1, compromisos: 0, total: 4,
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

// Correo de la persona: base para unir cada sesión web con su persona.
test('normalizarCorreo recorta, pasa a minúsculas y vuelve null lo vacío', () => {
  assert.equal(normalizarCorreo('  Ana.Perez@Ejemplo.PE '), 'ana.perez@ejemplo.pe');
  assert.equal(normalizarCorreo('   '), null);
  assert.equal(normalizarCorreo(''), null);
  assert.equal(normalizarCorreo(null), null);
  assert.equal(normalizarCorreo(42), null);
});

test('agregar integrante guarda el correo recortado y en minúsculas', () => {
  const agregado = addResponsable({ nombre: 'Nora Vega', correo: '  Nora.Vega@Ejemplo.PE ' })(base());
  assert.equal(agregado.responsables.at(-1).correo, 'nora.vega@ejemplo.pe');
  const sinCorreo = addResponsable({ nombre: 'Nora Vega', correo: '   ' })(base());
  assert.equal(Object.hasOwn(sinCorreo.responsables.at(-1), 'correo'), false);
});

test('un correo con formato inválido no se guarda', () => {
  const inicial = base();
  for (const correo of ['nora', 'nora@ejemplo', 'nora vega@ejemplo.pe', '@ejemplo.pe', 'nora@.pe']) {
    assert.equal(addResponsable({ nombre: 'Nora Vega', correo })(inicial), inicial, correo);
    assert.equal(updResponsable('r-2', { correo })(inicial), inicial, correo);
  }
});

test('dos personas no comparten correo, aunque cambien las mayúsculas', () => {
  const inicial = base();
  inicial.responsables[0].correo = 'ana@ejemplo.pe';
  assert.equal(addResponsable({ nombre: 'Nora Vega', correo: ' ANA@Ejemplo.pe' })(inicial), inicial);
  assert.equal(updResponsable('r-2', { correo: 'Ana@ejemplo.PE' })(inicial), inicial);
  // También choca con una persona retirada: su identidad sigue en la historia.
  inicial.responsables[0].estado = 'retirado';
  assert.equal(addResponsable({ nombre: 'Nora Vega', correo: 'ana@ejemplo.pe' })(inicial), inicial);
});

test('editar a la misma persona sin cambiar su correo no choca consigo misma', () => {
  const inicial = base();
  inicial.responsables[0].correo = 'ana@ejemplo.pe';
  const editado = updResponsable('r-1', { nombre: 'Ana Pérez Soto', correo: 'ANA@ejemplo.pe ' })(inicial);
  assert.notEqual(editado, inicial);
  assert.equal(editado.responsables[0].nombre, 'Ana Pérez Soto');
  assert.equal(editado.responsables[0].correo, 'ana@ejemplo.pe');
  // Sin `correo` en el cambio, el correo se conserva.
  const soloRol = updResponsable('r-1', { rol: 'consultor' })(inicial);
  assert.equal(soloRol.responsables[0].correo, 'ana@ejemplo.pe');
});

test('borrar el correo deja a la persona sin campo', () => {
  const inicial = base();
  inicial.responsables[0].correo = 'ana@ejemplo.pe';
  for (const correo of ['', '   ', null]) {
    const editado = updResponsable('r-1', { correo })(inicial);
    assert.equal(Object.hasOwn(editado.responsables[0], 'correo'), false);
    assert.equal(editado.responsables[0].nombre, 'Ana Pérez');
  }
});

test('migrarDatos conserva el correo normalizado y quita uno vacío', () => {
  const migrado = migrarDatos({
    version: 8,
    responsables: [
      { id: 'r-1', nombre: 'Ana Pérez', rol: 'analista', estado: 'activo', correo: ' Ana@Ejemplo.pe ' },
      { id: 'r-2', nombre: 'Luis Rojas', rol: 'consultor', estado: 'retirado', retiradoEn: '2026-01-01T00:00:00.000Z', correo: 'luis@ejemplo.pe' },
      { id: 'r-3', nombre: 'Sin Correo', rol: 'analista', correo: '  ' },
    ],
  });
  assert.equal(migrado.responsables[0].correo, 'ana@ejemplo.pe');
  assert.equal(migrado.responsables[1].correo, 'luis@ejemplo.pe');
  assert.equal(Object.hasOwn(migrado.responsables[2], 'correo'), false);
  assert.deepEqual(migrarDatos(structuredClone(migrado)).responsables, migrado.responsables);
});

test('iniciales distintas para dos personas con las mismas iniciales', () => {
  const equipo = [{ id: 'r1', nombre: 'Gabriel Ancajima', iniciales: 'GA', estado: 'activo' }];
  assert.equal(inicialesUnicas('Gonzalo Almendariz', equipo), 'GO');
  assert.equal(inicialesUnicas('Gabriel Ancajima', equipo, 'r1'), 'GA');
  assert.equal(inicialesUnicas('Ulises Paz', equipo), 'UP');
  const retirado = [{ id: 'r2', nombre: 'Gino Arce', iniciales: 'GA', estado: 'retirado' }];
  assert.equal(inicialesUnicas('Gonzalo Almendariz', retirado), 'GA');
});

test('addResponsable y updResponsable no repiten iniciales y las conservan al cambiar el rol', () => {
  let d = migrarDatos({});
  d = addResponsable({ nombre: 'Gabriel Ancajima' })(d);
  d = addResponsable({ nombre: 'Gonzalo Almendariz' })(d);
  const [gabriel, gonzalo] = d.responsables.slice(-2);
  assert.equal(gabriel.iniciales, 'GA');
  assert.equal(gonzalo.iniciales, 'GO');
  d = updResponsable(gabriel.id, { rol: 'analista' })(d);
  assert.equal(d.responsables.find((r) => r.id === gabriel.id).iniciales, 'GA');
});

test('nombre corto: primer nombre, con inicial del apellido si se repite', () => {
  const equipo = [
    { id: 'a', nombre: 'Gabriel Ancajima' },
    { id: 'b', nombre: 'Gabriel Soto' },
    { id: 'c', nombre: 'Ulises Paz' },
  ];
  assert.equal(nombreCorto(equipo[0], equipo), 'Gabriel A.');
  assert.equal(nombreCorto(equipo[2], equipo), 'Ulises');
  assert.equal(nombreCorto({ id: 'x', nombre: '' }, equipo), '');
});

test('varias personas en una etiqueta: se nombran las dos, o la primera y cuántas más', () => {
  const p = (id, nombre) => ({ id, nombre, corto: nombre });
  assert.equal(personasJuntas([null]), null);
  assert.equal(personasJuntas([p('a', 'Ana')]).corto, 'Ana');
  assert.equal(personasJuntas([p('a', 'Ana'), p('h', 'Hugo')]).corto, 'Ana y Hugo');
  assert.equal(personasJuntas([p('a', 'Ana'), p('h', 'Hugo'), p('d', 'Diana')]).corto, 'Ana y 2 más');
});
