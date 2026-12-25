// Pregunta semanal por proyecto (versión 2, tanda 12).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  guardarRespuestaSemana, preguntaParaPersona, preguntaVigente, proximaSalida, respuestasParaReunion, salidaDeLaSemana, semanaDe, textoSalida,
} from './pregunta-semanal.js';
import { estadoSemanal, estadoSemanalEnTexto } from './estado-semanal.js';
import { actualizarEspacio, leerEspacio } from './espacio.js';
import { aplicarLote } from './operaciones/index.js';
import { permisoDelEquipo } from './operaciones/equipo.js';

const a = (dia, hora) => new Date(`${dia}T${hora}:00-05:00`);

function datos() {
  return {
    responsables: [
      { id: 'r-yo', nombre: 'Coordinación', estado: 'activo' },
      { id: 'r-ana', nombre: 'Ana', estado: 'activo', correo: 'ana@ejemplo.org' },
      { id: 'r-beto', nombre: 'Beto', estado: 'activo' },
      { id: 'r-ida', nombre: 'Ida', estado: 'retirado' },
    ],
    proyectos: [
      { id: 'p1', nombre: 'Alfa', estado: 'ejecucion', condicionOperativa: 'operativo', entregables: [] },
      { id: 'p2', nombre: 'Beta', estado: 'ejecucion', condicionOperativa: 'operativo', entregables: [] },
      { id: 'p3', nombre: 'Cerrado', estado: 'finalizado', entregables: [] },
    ],
    macros: [
      { id: 'm1', proyectoId: 'p1', nombre: 'Campo', inicio: '2026-12-01', fin: '2026-12-30', responsableIds: ['r-ana', 'r-beto', 'r-yo', 'r-ida'] },
      { id: 'm2', proyectoId: 'p2', nombre: 'Informe', inicio: '2026-12-01', fin: '2026-12-30', responsableIds: ['r-ana'] },
      { id: 'm3', proyectoId: 'p3', nombre: 'Viejo', inicio: '2026-12-01', fin: '2026-12-30', responsableIds: ['r-ana'] },
    ],
    micros: [],
    feriados: [],
    ajustes: { miResponsableId: 'r-yo' },
  };
}

test('de partida sale el jueves a las 15:00 y se configura en el espacio', () => {
  assert.deepEqual(leerEspacio({}).preguntaSemanal, { activa: true, dia: 4, hora: '15:00' });
  const d = actualizarEspacio({ preguntaSemanal: { dia: 3, hora: '9:00', activa: false } })(datos());
  assert.deepEqual(leerEspacio(d).preguntaSemanal, { activa: false, dia: 3, hora: '15:00' });
  assert.equal(semanaDe('2026-12-17'), '2026-12-14');
  assert.equal(semanaDe('2026-12-20'), '2026-12-14');
  assert.deepEqual(salidaDeLaSemana(datos(), '2026-12-14'), { dia: '2026-12-17', hora: '15:00' });
});

test('si el día no se trabaja, sale el día de trabajo anterior', () => {
  const d = { ...datos(), feriados: [{ fecha: '2026-12-17', nombre: 'Feriado' }] };
  assert.deepEqual(salidaDeLaSemana(d, '2026-12-14'), { dia: '2026-12-16', hora: '15:00' });
  const sabado = actualizarEspacio({ preguntaSemanal: { dia: 6, hora: '10:00' } })(datos());
  assert.equal(salidaDeLaSemana(sabado, '2026-12-14').dia, '2026-12-18');
});

test('queda abierta desde que sale hasta la reunión de estatus siguiente', () => {
  const d = datos();
  assert.equal(preguntaVigente(d, a('2026-12-17', '14:59')), null);
  assert.equal(preguntaVigente(d, a('2026-12-17', '15:00')).semana, '2026-12-14');
  const lunes = preguntaVigente(d, a('2026-12-21', '09:59'));
  assert.equal(lunes.semana, '2026-12-14');
  assert.deepEqual(lunes.cierra, { dia: '2026-12-21', hora: '10:00' });
  assert.equal(preguntaVigente(d, a('2026-12-21', '10:00')), null);
  assert.deepEqual(proximaSalida(d, a('2026-12-21', '10:00')), { semana: '2026-12-21', dia: '2026-12-24', hora: '15:00' });
  assert.equal(textoSalida({ dia: '2026-12-21', hora: '10:00' }), 'el lunes 21 a las 10:00');
  assert.equal(preguntaVigente(actualizarEspacio({ preguntaSemanal: { activa: false } })(d), a('2026-12-17', '16:00')), null);
});

test('a cada persona se le pregunta por los proyectos en marcha en que participa', () => {
  const d = datos();
  const ana = preguntaParaPersona(d, 'r-ana', a('2026-12-17', '16:00'));
  assert.deepEqual(ana.proyectos.map((p) => p.id), ['p1', 'p2']);
  assert.equal(preguntaParaPersona(d, 'r-yo', a('2026-12-17', '16:00')), null, 'coordinación no se pregunta');
  const antes = preguntaParaPersona(d, 'r-beto', a('2026-12-16', '16:00'));
  assert.equal(antes.abierta, false);
  assert.equal(antes.proxima.dia, '2026-12-17');
});

test('la respuesta va por la operación del equipo y se reemplaza al cambiarla', () => {
  let d = datos();
  const ahora = a('2026-12-17', '16:00').toISOString();
  const pedido = (args) => ({ op: 'equipo.responder_semana', args });
  assert.equal(permisoDelEquipo(d, 'r-beto', pedido({ proyectoId: 'p2', estado: 'bien' })), 'Solo respondes por un proyecto en que participas.');
  const trabada = aplicarLote(d, [pedido({ proyectoId: 'p1', estado: 'trabada' })], { canal: 'sesion', autorId: 'r-ana', ahora });
  assert.equal(trabada.ok, false, 'trabada pide una línea');
  let r = aplicarLote(d, [pedido({ proyectoId: 'p1', estado: 'dudas', nota: 'Falta la muestra' })], { canal: 'sesion', autorId: 'r-ana', ahora });
  assert.equal(r.ok, true, JSON.stringify(r.errores));
  d = r.datos;
  r = aplicarLote(d, [pedido({ proyectoId: 'p1', estado: 'bien' })], { canal: 'sesion', autorId: 'r-ana', ahora });
  d = r.datos;
  assert.equal(d.respuestasSemana.length, 1);
  assert.equal(d.respuestasSemana[0].estado, 'bien');
  assert.equal(d.respuestasSemana[0].semana, '2026-12-14');
  const cerrada = aplicarLote(d, [pedido({ proyectoId: 'p1', estado: 'bien' })], { canal: 'sesion', autorId: 'r-ana', ahora: a('2026-12-16', '10:00').toISOString() });
  assert.equal(cerrada.ok, false, 'antes de que salga no se responde');
});

test('las respuestas llegan juntas al Estado semanal, con quién falta', () => {
  let d = datos();
  d = guardarRespuestaSemana({ semana: '2026-12-14', proyectoId: 'p1', personaId: 'r-ana', estado: 'trabada', nota: 'Espera la base', en: 'x' })(d);
  const r = respuestasParaReunion(d, { fecha: '2026-12-21', hora: '10:00' }, a('2026-12-18', '09:00'));
  assert.equal(r.semana, '2026-12-14');
  assert.equal(r.salio, true);
  assert.deepEqual(r.porProyecto.get('p1').faltan, ['Beto']);
  assert.equal(r.porProyecto.get('p1').respuestas[0].nombre, 'Ana');

  const estado = estadoSemanal(d, { ahora: a('2026-12-18', '09:00'), hoy: '2026-12-18', horaActual: '09:00' });
  const alfa = estado.filas.find((f) => f.proyectoId === 'p1');
  assert.equal(alfa.equipo.respuestas[0].estado, 'trabada');
  assert.match(estadoSemanalEnTexto(estado), / {2}Ana: Trabada\. Espera la base/);
  assert.match(estadoSemanalEnTexto(estado), / {2}Sin responder: Beto/);

  // El martes, la pregunta de esa reunión aún no sale: se dice cuándo.
  const martes = estadoSemanal(d, { hoy: '2026-12-15', horaActual: '12:00' });
  assert.equal(martes.pregunta.salio, false);
  assert.equal(martes.pregunta.texto, 'La pregunta al equipo sale el jueves 17 a las 15:00');
  assert.equal(martes.filas.find((f) => f.proyectoId === 'p1').equipo, null);
});

test('durante la reunión de estatus siguen las respuestas de esa reunión', () => {
  const d = guardarRespuestaSemana({ semana: '2026-12-14', proyectoId: 'p1', personaId: 'r-ana', estado: 'bien', en: 'x' })(datos());
  for (const hora of ['09:59', '10:00', '16:00']) {
    const estado = estadoSemanal(d, { hoy: '2026-12-21', horaActual: hora });
    assert.equal(estado.filas.find((f) => f.proyectoId === 'p1').equipo?.respuestas[0]?.estado, 'bien', `a las ${hora}`);
  }
});

test('primero los proyectos con trabajo esa semana; lo que espera a otro propone "Trabada" (M28)', () => {
  const d = datos();
  d.macros[0] = { ...d.macros[0], inicio: '2027-01-11', fin: '2027-01-20' };
  d.macros[1].espera = { de: 'Cliente', que: 'la base', desde: '2026-12-15' };
  const { proyectos } = preguntaParaPersona(d, 'r-ana', a('2026-12-17', '16:00'));
  assert.deepEqual(proyectos.map((p) => [p.id, p.actividades]), [['p2', ['Informe']], ['p1', []]]);
  assert.equal(proyectos[0].propuesta.estado, 'trabada');
  assert.match(proyectos[0].propuesta.nota, /^Informe, en espera/);
  assert.equal(proyectos[1].propuesta, null);
});

test('hasta tres motivos que la app ya conoce, solo de esa persona y ese proyecto (S6)', () => {
  const d = datos();
  d.macros[1].espera = { de: 'Cliente', que: 'la base', desde: '2026-12-15' };
  d.reportesDia = [
    { fecha: '2026-12-16', responsableId: 'r-ana', tareas: [{ clave: 'x', proyectoId: 'p2', titulo: 'Informe', avance: 'trabada', nota: 'Falta la base  del cliente' }, { clave: 'y', proyectoId: 'p1', titulo: 'Otra', avance: 'trabada', nota: 'Del otro proyecto' }] },
    { fecha: '2026-12-16', responsableId: 'r-beto', tareas: [{ clave: 'x', proyectoId: 'p2', titulo: 'Informe', avance: 'trabada', nota: 'De otra persona' }] },
    { fecha: '2026-12-09', responsableId: 'r-ana', tareas: [{ clave: 'x', proyectoId: 'p2', titulo: 'Informe', avance: 'trabada', nota: 'De la semana anterior' }] },
  ];
  const de = (id) => preguntaParaPersona(d, 'r-ana', a('2026-12-17', '16:00')).proyectos.find((p) => p.id === id).motivos;
  assert.equal(de('p2').length, 2);
  assert.match(de('p2')[0], /^Informe, en espera/);
  assert.equal(de('p2')[1], 'Falta la base del cliente');
  assert.ok(de('p1').includes('Del otro proyecto') && !de('p1').includes('Falta la base del cliente'));
});
