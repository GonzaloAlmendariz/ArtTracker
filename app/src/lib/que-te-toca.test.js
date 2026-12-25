import test from 'node:test';
import assert from 'node:assert/strict';
import { demoDataset } from './demo-dataset.js';
import { migrarDatos } from './domain.js';
import { vistaEquipo } from './operaciones/consultas.js';
import { espacioDe, estadoLlano, miDia, misProyectos, personaDelEspacio, queTeToca, trabajoDelEquipo } from './que-te-toca.js';

const HOY = '2026-07-22'; // miércoles
const datos = () => ({
  proyectos: [{
    id: 'p1', nombre: 'Estudio A', estado: 'ejecucion',
    entregables: [
      // De Ana, devuelto ayer con dos observaciones (una ya atendida).
      {
        id: 'e1', nombre: 'Cuestionario', fecha: '2026-07-30', estado: 'en_curso', responsableIds: ['ana'],
        rondas: [{ n: 1, enviadoEn: '2026-07-20T15:00:00Z', enviadoPor: 'ana', revisionDesde: '2026-07-20T16:00:00Z', resultado: 'comentarios', plazoCorreccion: '2026-07-24', cerradaEn: '2026-07-21T15:00:00Z',
          observaciones: [{ id: 'o1', texto: 'P4', estado: 'pendiente' }, { id: 'o2', texto: 'P7', estado: 'resuelta' }] }],
      },
      // De Beto, enviado hoy: espera revisión de coordinación.
      {
        id: 'e2', nombre: 'Base limpia', fecha: '2026-07-25', estado: 'en_revision', responsableIds: ['beto'],
        rondas: [{ n: 1, enviadoEn: '2026-07-22T13:00:00Z', enviadoPor: 'beto' }],
      },
      // De Ana, con atraso.
      { id: 'e3', nombre: 'Informe', fecha: '2026-07-18', estado: 'en_curso', responsableIds: ['ana'] },
      // Cerrado: no cuenta.
      { id: 'e4', nombre: 'Plan', fecha: '2026-07-01', estado: 'entregado', responsableIds: ['ana'] },
    ],
  }],
  macros: [
    { id: 'm1', proyectoId: 'p1', nombre: 'Campo', inicio: '2026-07-20', fin: '2026-07-28', estado: 'pendiente', responsableIds: ['ana'] },
    { id: 'm2', proyectoId: 'p1', nombre: 'Limpieza', inicio: '2026-07-10', fin: '2026-07-20', estado: 'en_curso', responsableIds: ['ana'] },
    { id: 'm3', proyectoId: 'p1', nombre: 'Tablas', inicio: '2026-09-01', fin: '2026-09-10', estado: 'pendiente', responsableIds: ['ana'] },
  ],
  micros: [],
  responsables: [{ id: 'ana', nombre: 'Ana Ruiz' }, { id: 'beto', nombre: 'Beto Paz' }, { id: 'coord', nombre: 'Coordinación' }],
  ajustes: { miResponsableId: 'coord' },
});

test('qué te toca hoy, para una persona del equipo: observaciones, atraso y lo que cambió', () => {
  const r = queTeToca(datos(), { personaId: 'ana', hoy: HOY });
  assert.deepEqual(r.grupos.revision.map((x) => x.texto), ['"Cuestionario" volvió con 1 observación']);
  assert.match(r.grupos.revision[0].detalle, /^corregir para el viernes/);
  assert.deepEqual(r.grupos.atraso.map((x) => x.texto), ['"Informe"', '"Limpieza"']);
  assert.equal(r.grupos.atraso[0].detalle, '4 días de atraso');
  assert.equal(r.grupos.atraso[1].detalle, 'debía terminar el 20 jul');
  assert.deepEqual(r.grupos.cambios.map((x) => x.texto), ['"Cuestionario" volvió con observaciones']);
  assert.equal(r.frase, '1 producto volvió con observaciones y 2 tienen atraso.');
});

test('qué te toca hoy, para coordinación: lo enviado espera su revisión y ve los cambios de todos', () => {
  const r = queTeToca(datos(), { personaId: 'coord', hoy: HOY, coordinacion: true });
  assert.deepEqual(r.grupos.revision.map((x) => x.texto), ['"Base limpia"']);
  assert.equal(r.grupos.revision[0].detalle, 'de Beto, enviado hoy');
  assert.equal(r.grupos.cambios[0].texto, 'Beto envió la versión 1 de "Base limpia"');
  assert.equal(r.grupos.atraso.length, 0);
});

test('hacia el equipo no se dice "venció", "macro", "micro" ni "entregable"', () => {
  const textos = [];
  for (const persona of ['ana', 'beto', 'coord']) {
    const r = queTeToca(datos(), { personaId: persona, hoy: HOY, coordinacion: persona === 'coord' });
    for (const g of Object.values(r.grupos)) for (const x of g) textos.push(x.texto, x.detalle);
    textos.push(r.frase);
    const e = espacioDe(datos(), persona, HOY);
    textos.push(...e.productos.map((x) => x.estado.texto), ...e.cronograma.map((x) => x.texto));
  }
  for (const t of textos) assert.doesNotMatch(t, /venci|vence|\bmacro|\bmicro|entregable/i, t);
});

test('tu espacio: productos abiertos primero lo atrasado, cronograma con lo en curso (L4)', () => {
  const e = espacioDe(datos(), 'ana', HOY);
  assert.deepEqual(e.productos.map((x) => x.id), ['e3', 'e1']);
  assert.deepEqual(e.cronograma.map((x) => x.nombre), ['Limpieza', 'Campo']);
  const campo = e.cronograma.find((x) => x.nombre === 'Campo');
  assert.equal(campo.enCurso, true, 'abierta y con hoy dentro de su rango cuenta como en curso');
  assert.equal(campo.texto, 'hasta el martes 28 jul');
  assert.deepEqual(e.proyectos.map((g) => [g.proyecto.id, g.actividades, g.productosAbiertos]), [['p1', 3, 2]]);
});

test('estado llano de un producto', () => {
  const d = datos();
  const [e1, e2, e3] = d.proyectos[0].entregables;
  assert.equal(estadoLlano(e1, HOY).texto, 'Comentada, corregir para el viernes 24 jul');
  assert.equal(estadoLlano(e2, HOY).texto, 'En espera de comentarios');
  assert.deepEqual(estadoLlano(e3, HOY), { texto: '4 días de atraso', tono: 'por-vencer', atraso: true });
});

test('trabajo del equipo: marca lo tuyo y filtra por persona', () => {
  const todos = trabajoDelEquipo(datos(), HOY, { personaId: 'ana' });
  assert.equal(todos.length, 1);
  assert.deepEqual(todos[0].productos.map((x) => [x.id, x.tuyo]), [['e3', true], ['e2', false], ['e1', true]]);
  assert.equal(todos[0].conAtraso, 1);
  const deBeto = trabajoDelEquipo(datos(), HOY, { soloDe: 'beto' });
  assert.deepEqual(deBeto[0].productos.map((x) => x.id), ['e2']);
});

test('la persona del espacio: la elegida, la de la sesión o Mi perfil', () => {
  const d = datos();
  assert.equal(personaDelEspacio(d, { elegida: 'beto', sesion: 'ana' }), 'beto');
  assert.equal(personaDelEspacio(d, { elegida: 'nadie', sesion: 'ana' }), 'ana');
  assert.equal(personaDelEspacio(d, {}), 'coord');
  assert.equal(personaDelEspacio({ responsables: [] }, {}), null);
});

test('funciona sobre la vista del equipo que arma el servidor', () => {
  const vista = migrarDatos(vistaEquipo(migrarDatos(demoDataset({ hoy: HOY }))));
  const persona = vista.responsables.find((r) => r.estado !== 'retirado').id;
  const r = queTeToca(vista, { personaId: persona, hoy: HOY });
  assert.equal(typeof r.frase, 'string');
  const e = espacioDe(vista, persona, HOY);
  assert.ok(Array.isArray(e.productos) && Array.isArray(e.cronograma));
  assert.ok(trabajoDelEquipo(vista, HOY, { personaId: persona }).length > 0);
});

test('lo marcado en curso entra en tu cronograma aunque empiece después de dos semanas', () => {
  const d = datos();
  d.macros.push({ id: 'm4', proyectoId: 'p1', nombre: 'Informe final', inicio: '2026-09-01', fin: '2026-09-20', estado: 'en_curso', responsableIds: ['ana'] });
  const e = espacioDe(d, 'ana', HOY);
  const informe = e.cronograma.find((x) => x.nombre === 'Informe final');
  assert.ok(informe?.enCurso);
});

test('la vista del equipo conserva "ya no aplica" sin su motivo, y de quién se espera sin decir qué', () => {
  const d = datos();
  d.proyectos[0].entregables[2].noAplica = { en: '2026-07-19T10:00:00Z', motivo: 'MOTIVO-PRIVADO' };
  d.macros[1].espera = { de: 'Cliente-Privado', que: 'QUE-PRIVADO', desde: '2026-07-15', hasta: '2026-07-19' };
  const completo = queTeToca(d, { personaId: 'ana', hoy: HOY });
  const vista = migrarDatos(vistaEquipo(d));
  const equipo = queTeToca(vista, { personaId: 'ana', hoy: HOY });
  assert.deepEqual(equipo.grupos.atraso.map((x) => x.clave), completo.grupos.atraso.map((x) => x.clave));
  assert.equal(equipo.grupos.atraso.length, 0);
  assert.deepEqual(espacioDe(vista, 'ana', HOY).productos.map((x) => x.id), espacioDe(d, 'ana', HOY).productos.map((x) => x.id));
  const texto = JSON.stringify(vista);
  assert.doesNotMatch(texto, /MOTIVO-PRIVADO|QUE-PRIVADO/);
  // M1 (23 dic): el equipo ve de quién se espera, solo el nombre.
  assert.equal(vista.macros[1].espera.de, 'Cliente-Privado');
  const { grupos } = miDia(vista, 'ana', HOY);
  assert.deepEqual(grupos.espera.map((x) => [x.nombre, x.texto, x.tono]), [['Limpieza', 'Desde el 15 jul', 'espera']]);
  assert.equal(grupos.atrasado.some((x) => x.nombre === 'Limpieza'), false);
  assert.equal(espacioDe(vista, 'ana', HOY).cronograma.find((x) => x.nombre === 'Limpieza').atraso, false);
});

test('en la vista del equipo nadie abre el espacio de otra persona (dueño, 15 dic)', () => {
  const d = { ...datos(), vista: 'equipo', ajustes: {} };
  assert.equal(personaDelEspacio(d, { elegida: 'beto', sesion: 'ana' }), 'ana');
  assert.equal(personaDelEspacio(d, { elegida: 'beto' }), null);
  assert.equal(personaDelEspacio(d, { elegida: 'beto', demo: true }), 'beto', 'solo la demo de desarrollo, sin sesión');
  assert.equal(personaDelEspacio(datos(), { elegida: 'beto', sesion: 'coord' }), 'beto', 'coordinación sí');
});

test('mi día: actividades y productos en una sola lista, cada uno una vez (vistas por rol, E1)', () => {
  const r = miDia(datos(), 'ana', HOY);
  const nombres = (g) => r.grupos[g].map((x) => x.nombre);
  assert.deepEqual(nombres('atrasado'), ['Informe', 'Limpieza']);
  // Lo que volvió con observaciones es de hoy; lo en curso que termina
  // después va aparte.
  assert.deepEqual(nombres('hoy'), ['Cuestionario']);
  assert.deepEqual(nombres('curso'), ['Campo']);
  assert.deepEqual(nombres('semana'), []);
  const todos = Object.values(r.grupos).flat().map((x) => x.clave);
  assert.equal(new Set(todos).size, todos.length, 'nada se repite');
  assert.equal(r.total, 4);
  // Lo enviado a revisión no está en sus manos: no sale en la lista.
  const beto = miDia(datos(), 'beto', HOY);
  assert.equal(beto.total, 0);
  assert.equal(beto.enRevision, 1);
});

test('mi día: lo que espera a otra persona no es atraso, y lo devuelto se ve aunque su fecha esté lejos', () => {
  const d = datos();
  // Limpieza pasó su fin, pero espera algo de otra persona.
  d.macros[1].espera = { esperando: 'Datos del cliente' };
  // Cuestionario volvió con plazo de corrección cercano y fecha original lejana.
  d.proyectos[0].entregables[0].fecha = '2026-10-30';
  const r = miDia(d, 'ana', HOY);
  const nombres = (g) => r.grupos[g].map((x) => x.nombre);
  assert.deepEqual(nombres('atrasado'), ['Informe']);
  assert.ok(nombres('hoy').includes('Cuestionario'));
});

test('mi día: un producto con fecha lejana igual se ve, en "Más adelante"', () => {
  const d = datos();
  d.proyectos[0].entregables.push({ id: 'e5', nombre: 'Tablas finales', fecha: '2026-11-30', estado: 'pendiente', responsableIds: ['ana'] });
  const r = miDia(d, 'ana', HOY);
  assert.deepEqual(r.grupos.despues.map((x) => x.nombre), ['Tablas finales']);
});

test('mi día: la actividad que se llama como un producto del proyecto se ve una vez', () => {
  const d = datos();
  d.macros.push({ id: 'm4', proyectoId: 'p1', nombre: 'Informe', inicio: '2026-07-15', fin: '2026-07-18', estado: 'pendiente', responsableIds: ['ana'] });
  const r = miDia(d, 'ana', HOY);
  assert.deepEqual(Object.values(r.grupos).flat().filter((x) => x.nombre === 'Informe').map((x) => x.tipo), ['producto']);
});

test('mi día: lo entregado dice desde cuándo y quién lo revisa, y lo que espera, para cuándo', () => {
  const d = datos();
  d.proyectos[0].asignaciones = [{ responsabilidad: 'coordina', responsableId: 'coord' }];
  // Enviado de madrugada en UTC: en Lima era el día anterior.
  d.proyectos[0].entregables[1].rondas[0].enviadoEn = '2026-07-22T03:00:00Z';
  const [enviado] = miDia(d, 'beto', HOY).avisadas;
  assert.deepEqual(enviado.revision, { desde: '2026-07-21', quien: 'Coordinación' });
  d.proyectos[0].asignaciones[0].responsableId = 'beto';
  assert.equal(miDia(d, 'beto', HOY).avisadas[0].revision.quien, null, 'a uno mismo no se le nombra');
  d.macros[1].espera = { de: 'Lucía', que: 'la base', desde: '2026-07-15', hasta: '2026-07-24' };
  const [espera] = miDia(d, 'ana', HOY).grupos.espera;
  assert.deepEqual([espera.esperaDe, espera.esperaHasta], ['Lucía', '2026-07-24']);
});

test('mis proyectos: solo donde participa, con lo de hoy o lo que sigue (M9)', () => {
  const d = datos();
  d.proyectos.push({ id: 'p2', nombre: 'Estudio B', estado: 'ejecucion', entregables: [{ id: 'e9', nombre: 'Tablas B', fecha: '2026-08-01', estado: 'pendiente', responsableIds: ['beto'] }] });
  const r = misProyectos(d, 'ana', HOY);
  assert.deepEqual(r.mios.map((g) => g.proyecto.id), ['p1']);
  // Lo mismo que Mi día pone en Atrasado y en Hoy, en ese orden.
  const { grupos } = miDia(d, 'ana', HOY, { dias: 60 });
  const ahora = [...grupos.atrasado, ...grupos.hoy];
  assert.ok(ahora.length > 0);
  assert.deepEqual(r.mios[0].tareas.map((x) => x.clave), ahora.map((x) => x.clave));
  assert.deepEqual(r.otros.map((g) => g.proyecto.id), ['p2']);
  // Sin salud ni carga: nada de eso viaja en la lectura.
  assert.equal(JSON.stringify(r.mios).match(/salud|sobrecarga/), null);
});

test('Mi día dice de qué macro es cada paso y no repite la macro que los contiene', () => {
  const macro = { id: 'm1', nombre: 'Base limpia', proyectoId: 'p1', inicio: HOY, fin: '2099-01-01', estado: 'pendiente', responsableIds: ['ana'] };
  const micro = { id: 'mi1', nombre: 'Borrador', proyectoId: 'p1', macroId: 'm1', fecha: HOY, dias: 1, estado: 'pendiente', responsableIds: ['ana'] };
  const base = { proyectos: [{ id: 'p1', nombre: 'Estudio', estado: 'ejecucion', etapas: [], entregables: [] }], macros: [macro], micros: [micro], responsables: [{ id: 'ana', nombre: 'Ana' }] };
  const todo = (d) => Object.values(miDia(d, 'ana', HOY).grupos).flat();
  assert.deepEqual(todo(base).map((x) => [x.nombre, x.detalle]), [['Borrador', 'Base limpia']]);
  // Sin pasos abiertos de la persona, la macro sí se ve.
  assert.deepEqual(todo({ ...base, micros: [] }).map((x) => x.nombre), ['Base limpia']);
});

test('lo que sigue abierto hasta completar algo se queda en curso, también con su fecha pasada', () => {
  const d = datos();
  d.macros[1].espera = { que: 'completar las cuotas', desde: '2026-07-15', abierta: true };
  for (const data of [d, migrarDatos(vistaEquipo(d))]) {
    const { grupos } = miDia(data, 'ana', HOY);
    assert.deepEqual(grupos.curso.filter((x) => x.nombre === 'Limpieza').map((x) => [x.texto, x.tono]), [['Hasta completar las cuotas', 'curso']]);
    assert.equal(grupos.espera.length, 0);
  }
});

test('lo que ya no está en manos de la persona no cuenta como atraso', () => {
  const d = datos();
  d.macros[1].avisoListo = { por: 'ana', en: '2026-07-21T15:00:00Z' };
  // El informe sale de su actividad: es el mismo trabajo, una sola vez.
  d.macros.push({ id: 'm4', proyectoId: 'p1', nombre: 'Redacción', inicio: '2026-07-10', fin: '2026-07-18', estado: 'en_curso', responsableIds: ['ana'] });
  d.proyectos[0].entregables[2].macroId = 'm4';
  assert.deepEqual(queTeToca(d, { personaId: 'ana', hoy: HOY }).grupos.atraso.map((x) => x.texto), ['"Informe"']);
  // Enviado al cliente tarde, pero en revisión de coordinación.
  Object.assign(d.proyectos[0].entregables[1], { fecha: '2026-07-20', clase: 'cliente' });
  assert.equal(queTeToca(d, { personaId: 'beto', hoy: HOY }).grupos.atraso.length, 0);
});

test('un producto devuelto con todo atendido no dice "0 observaciones"', () => {
  const d = datos();
  d.proyectos[0].entregables[0].rondas[0].observaciones[0].estado = 'resuelta';
  assert.equal(queTeToca(d, { personaId: 'ana', hoy: HOY }).grupos.revision[0].texto, '"Cuestionario" volvió con comentarios');
});
