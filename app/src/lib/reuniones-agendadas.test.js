import test from 'node:test';
import assert from 'node:assert/strict';
import {
  camposReunionAgendada, etiquetaDeVinculo, eventoDeSesion, idDeSesion, propuestaDeAgendada, puntosDeAgenda, LIMITE_PUNTOS, notaDeAgenda, puntosLimpios,
  puntosSinComentar, reunionesAgendadas, vinculoParaGuardar, vinculosDeProyecto, esVinculo,
} from './reuniones-agendadas.js';
import { addEntradasReunion, addEvento, updEvento } from './mutators.js';
import { bloquesBitacora } from './bitacora-format.js';

const base = () => ({
  proyectos: [
    {
      id: 'p-1', codigo: 'HOS', nombre: 'Convivencia', estado: 'activo', fechaAprobacion: '2026-06-01',
      riesgos: [], controles: [], controlHistorial: [],
      entregables: [
        { id: 'e-1', nombre: 'Informe preliminar', fecha: '2026-10-15', estado: 'en-proceso' },
        { id: 'e-2', nombre: 'Instrumento', fecha: '2026-09-01', estado: 'entregado' },
      ],
    },
    { id: 'p-2', codigo: 'FIN', nombre: 'Cerrado', estado: 'finalizado', riesgos: [], controles: [], controlHistorial: [], entregables: [] },
  ],
  responsables: [{ id: 'r-1', nombre: 'Ana', estado: 'activo' }],
  macros: [], micros: [], eventos: [],
  bitacora: [{
    id: 'b-1', proyectoId: 'p-1', tipo: 'reunion', fecha: '2026-09-20', autorId: 'r-1',
    texto: '- [ ] Enviar la guía de entrevista a la OIGD\n- [x] Revisar la muestra',
  }],
});

test('los puntos de agenda se limpian: sin vacíos, sin repetidos y con tope', () => {
  assert.deepEqual(puntosLimpios(['  Alcance ', '', 'alcance', 'Muestra\ncualitativa']).map((p) => p.titulo), ['Alcance', 'Muestra cualitativa']);
  assert.equal(puntosLimpios(Array.from({ length: 30 }, (_, i) => `Punto ${i}`)).length, LIMITE_PUNTOS);
});

test('el proyecto ofrece sus entregables pendientes y sus compromisos abiertos', () => {
  const opciones = vinculosDeProyecto(base(), 'p-1');
  assert.deepEqual(opciones.map((o) => [o.clase, o.label]), [
    ['entregable', 'Informe preliminar'],
    ['compromiso', 'Enviar la guía de entrevista a la OIGD'],
  ]);
  assert.deepEqual(vinculosDeProyecto(base(), null), []);
});

test('agendar guarda el evento con agenda, vínculo y descripción para el calendario', () => {
  const [entregable] = vinculosDeProyecto(base(), 'p-1');
  const campos = camposReunionAgendada({
    titulo: 'Revisión con la OIGD', contraparte: 'OIGD, equipo de Convivencia', fecha: '2026-10-02',
    horaInicio: '10:00', horaFin: '11:00', proyectoId: 'p-1', agenda: ['Alcance', 'Muestra'],
    vinculo: vinculoParaGuardar(entregable),
  });
  const d = addEvento(campos)(base());
  const [evento] = d.eventos;
  assert.equal(evento.reunionParticular.agenda.length, 2);
  assert.equal(evento.reunionParticular.vinculo.entregableId, 'e-1');
  assert.match(evento.descripcion, /Con OIGD, equipo de Convivencia\./);
  assert.match(evento.descripcion, /1\. Alcance\n2\. Muestra/);
  assert.equal(etiquetaDeVinculo(d, evento), 'Informe preliminar');
  assert.deepEqual(reunionesAgendadas(d).map((e) => e.id), [evento.id]);
});

test('la nota junta un apartado por punto comentado y cita el entregable', () => {
  const [entregable] = vinculosDeProyecto(base(), 'p-1');
  const evento = camposReunionAgendada({
    titulo: 'Revisión', contraparte: 'OIGD', fecha: '2026-10-02', proyectoId: 'p-1',
    agenda: ['Alcance', 'Muestra', 'Plazos'], vinculo: vinculoParaGuardar(entregable),
  });
  const [alcance, muestra, plazos] = evento.reunionParticular.agenda;
  assert.equal(notaDeAgenda(evento, {}, ''), '');
  const porPunto = { [alcance.id]: 'Piden ampliar a Lima Norte.', [plazos.id]: '- [ ] Enviar cronograma' };
  const nota = notaDeAgenda(evento, porPunto, 'Cambio de contacto en la OIGD.');
  assert.match(nota, /@\[Informe preliminar\]\(entregable:e-1\)/);
  const titulos = bloquesBitacora(nota).filter((b) => b.tipo === 'titulo').map((b) => b.texto);
  assert.deepEqual(titulos, ['Alcance', 'Plazos', 'Otros temas']);
  assert.deepEqual(puntosSinComentar(evento.reunionParticular.agenda, porPunto), [muestra.id]);
});

test('registrada, la reunión sale de la lista; cancelada o de un proyecto cerrado, también', () => {
  let d = addEvento(camposReunionAgendada({ titulo: 'A', fecha: '2026-10-02', proyectoId: 'p-1', agenda: ['X'] }))(base());
  d = addEvento(camposReunionAgendada({ titulo: 'B', fecha: '2026-10-01', proyectoId: 'p-1', agenda: ['Y'] }))(d);
  assert.deepEqual(reunionesAgendadas(d).map((e) => e.titulo), ['B', 'A']);
  const [b, a] = reunionesAgendadas(d);
  d = addEntradasReunion({ fecha: '2026-10-01', autorId: 'r-1', titulo: 'B', notas: [{ proyectoId: 'p-1', texto: 'hola' }], reunionId: 'reu-b' })(d);
  d = updEvento(b.id, { reunionParticular: { ...b.reunionParticular, reunionId: 'reu-b' } })(d);
  d = updEvento(a.id, { estado: 'cancelado' })(d);
  assert.deepEqual(reunionesAgendadas(d), []);
  assert.equal(d.bitacora.filter((entrada) => entrada.reunionId === 'reu-b').length, 1);
});

test('el calendario recibe con quién, sobre qué y la agenda por separado', async () => {
  const { derivarEventosCalendario } = await import('./domain.js');
  const campos = camposReunionAgendada({
    titulo: 'Coordinación del entregable', contraparte: 'OIGD', fecha: '2026-10-02', horaInicio: '10:00', horaFin: '11:00', proyectoId: 'p1',
    agenda: ['Informe de campo', 'PPT con los casos de burla', 'Formato de los entregables'],
    vinculo: { clase: 'entregable', entregableId: 'd1', etiqueta: 'Estructura del entregable' },
  });
  const data = { proyectos: [{ id: 'p1', nombre: 'Uno', estado: 'ejecucion', etapas: [], entregables: [] }], macros: [], micros: [], bitacora: [], eventos: [{ id: 'ev1', ...campos }] };
  const evento = derivarEventosCalendario(data).find((e) => e.sourceId === 'ev1');
  assert.equal(evento.reunionParticular.contraparte, 'OIGD');
  assert.deepEqual(evento.reunionParticular.agenda.map((p) => p.titulo), ['Informe de campo', 'PPT con los casos de burla', 'Formato de los entregables']);
  assert.equal(evento.reunionParticular.vinculo.entregableId, 'd1');
});

test('una agendada de varios proyectos se lleva en la vista de la reunión y deja de estar pendiente con su primera nota', () => {
  const campos = camposReunionAgendada({ titulo: 'Avances', fecha: '2026-10-05', horaInicio: '10:00', horaFin: '11:00', proyectoId: 'p-1', proyectoIds: ['p-1', 'p-3'], agenda: ['Muestra', 'Plazos'] });
  const d = addEvento(campos)({ ...base(), proyectos: [...base().proyectos, { ...base().proyectos[0], id: 'p-3', codigo: 'TRE' }] });
  const [evento] = reunionesAgendadas(d);
  assert.deepEqual(propuestaDeAgendada(evento, '2026-10-07'), { titulo: 'Avances', fecha: '2026-10-05', proyectoIds: ['p-1', 'p-3'] });
  assert.equal(propuestaDeAgendada(evento, '2026-10-01').fecha, '2026-10-01', 'abierta antes, se anota hoy');
  assert.equal(eventoDeSesion(d, idDeSesion(evento)).id, evento.id);
  assert.deepEqual(puntosDeAgenda(evento, 'Muestra: 1200 casos').map((p) => p.texto), ['Plazos']);
  const con = { ...d, bitacora: [...d.bitacora, { id: 'n', proyectoId: 'p-1', tipo: 'reunion', reunionId: idDeSesion(evento), titulo: 'Avances', fecha: '2026-10-05', texto: 'x' }] };
  assert.equal(reunionesAgendadas(con).length, 0);
});

test('al editar una reunión, su entregable o compromiso ya cerrado sigue vinculado', () => {
  const data = base();
  const [entregable] = vinculosDeProyecto(data, 'p-1');
  const guardado = vinculoParaGuardar(entregable);
  assert.equal(vinculosDeProyecto(data, 'p-1', guardado).length, vinculosDeProyecto(data, 'p-1').length, 'abierto, no se repite');
  const cerrado = { ...data, proyectos: data.proyectos.map((p) => ({ ...p, entregables: p.entregables.map((e) => ({ ...e, estado: 'entregado' })) })) };
  const opcion = vinculosDeProyecto(cerrado, 'p-1', guardado).find((o) => esVinculo(o, guardado));
  assert.deepEqual(vinculoParaGuardar(opcion), guardado);
  const compromiso = { clase: 'compromiso', entradaId: 'nota-x', indice: 2, etiqueta: 'Enviar la base' };
  assert.deepEqual(vinculoParaGuardar(vinculosDeProyecto(data, 'p-1', compromiso).find((o) => esVinculo(o, compromiso))), compromiso);
});
