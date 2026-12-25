import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aplicarPlantilla, conPersonaElegida, crearEnCronograma, crearLectorDeEntrada, fechasConLoEscrito, diasHabiles, fechasNuevaFase, fechasNuevaMacro, fechasNuevaMicro, fechasSinAlargar,
  finHabil, interpretarEntrada, motivoVinculoInvalido, moverAContinuacion, moverFase, planDePlantilla, quitarVinculo,
  siguienteHabil, vincularEnCronograma, vinculoEnConflicto,
} from './constructor-cronograma.js';
import { feriadosSet } from './domain.js';

const responsables = [
  { id: 'r1', nombre: 'Renzo Salas', iniciales: 'RS', estado: 'activo' },
  { id: 'r2', nombre: 'Kamila Ríos', iniciales: 'KR', estado: 'activo' },
];
// 2026-10-05 es lunes.
const base = () => ({
  proyectos: [{
    id: 'p1', nombre: 'Encuesta', codigo: 'SAT', estado: 'activo',
    etapas: [{ id: 'e1', nombre: 'Campo', inicio: '2026-10-05', fin: '2026-10-16' }],
    entregables: [], riesgos: [], controles: [], controlHistorial: [],
  }],
  macros: [{ id: 'm1', proyectoId: 'p1', etapaId: 'e1', nombre: 'Trabajo de campo', inicio: '2026-10-05', fin: '2026-10-09', estado: 'pendiente', responsableIds: ['r1'], responsableId: 'r1' }],
  micros: [],
  bitacora: [], eventos: [], responsables,
});

test('los días hábiles saltan el fin de semana y los feriados', () => {
  assert.equal(siguienteHabil('2026-10-10'), '2026-10-12');
  assert.equal(finHabil('2026-10-07', 3), '2026-10-12', 'el 8 es feriado');
  assert.equal(diasHabiles('2026-10-05', '2026-10-16'), 9);
  // El 24 lo marcó el equipo: con sus feriados tampoco se propone.
  assert.equal(siguienteHabil('2026-12-24', feriadosSet({ feriados: [{ fecha: '2026-12-24' }] })), '2026-12-28');
  assert.equal(planDePlantilla('fases', '2026-12-25').inicio, '2026-12-28');
});

test('interpretarEntrada separa nombre, duración y responsable', () => {
  assert.deepEqual(interpretarEntrada('Piloto en Lima Norte 3d @renzo', responsables), {
    nombre: 'Piloto en Lima Norte', duracion: { dias: 3, texto: '3 días' }, responsable: responsables[0], mencionSinPersona: null,
  });
  const semanas = interpretarEntrada('@kami Redacción del informe 2 sem', responsables);
  assert.equal(semanas.nombre, 'Redacción del informe');
  assert.deepEqual(semanas.duracion, { dias: 10, texto: '2 semanas' });
  assert.equal(semanas.responsable.id, 'r2');
  // Un número solo no es duración, y una mención sin persona no estorba al nombre ni a la duración.
  assert.equal(interpretarEntrada('5', responsables).duracion, null);
  const nadie = interpretarEntrada('Taller 3 días @pedro', responsables);
  assert.equal(nadie.nombre, 'Taller');
  assert.equal(nadie.duracion.dias, 3);
  assert.equal(conPersonaElegida('Taller 3 días @pedro', responsables[1], responsables), `Taller 3 días @${responsables[1].nombre.split(' ')[0]}`);
  assert.equal(nadie.mencionSinPersona, 'pedro');
});

test('una macro nueva sigue a la última de su fase; el dibujo manda', () => {
  const d = base();
  const etapa = d.proyectos[0].etapas[0];
  assert.deepEqual(fechasNuevaMacro({ etapa, macrosEtapa: d.macros }), { inicio: '2026-10-12', fin: '2026-10-16' });
  assert.deepEqual(fechasNuevaMacro({ etapa, macrosEtapa: d.macros, duracion: { dias: 2 } }), { inicio: '2026-10-12', fin: '2026-10-13' });
  assert.deepEqual(fechasNuevaMacro({ etapa, macrosEtapa: d.macros, dibujo: { inicio: '2026-10-20', fin: '2026-10-28' } }), { inicio: '2026-10-20', fin: '2026-10-28' });
  // Inicio fijado con un clic: la duración sale de lo escrito.
  assert.deepEqual(fechasNuevaMacro({ etapa, dibujo: { inicio: '2026-10-20' }, duracion: { dias: 3 } }), { inicio: '2026-10-20', fin: '2026-10-22' });
});

test('una micro dura de 1 a 4 días y avisa si se recortó', () => {
  const macro = base().macros[0];
  assert.deepEqual(fechasNuevaMicro({ macro }), { fecha: '2026-10-05', dias: 1, inicio: '2026-10-05', fin: '2026-10-05', recortada: false });
  const larga = fechasNuevaMicro({ macro, dibujo: { inicio: '2026-10-06', fin: '2026-10-14' } });
  assert.equal(larga.dias, 4);
  assert.equal(larga.recortada, true);
  assert.equal(fechasNuevaMicro({ macro, dibujo: { inicio: '2026-10-10' } }).fecha, '2026-10-12');
});

test('lo dibujado no empieza ni termina en un día que no se trabaja', () => {
  const etapa = { inicio: '2026-12-01', fin: '2026-12-31' };
  const feriados = new Set(['2026-12-25']);
  // Del domingo 20 al domingo 27, con el viernes 25 feriado.
  assert.deepEqual(fechasNuevaMacro({ etapa, feriados, dibujo: { inicio: '2026-12-20', fin: '2026-12-27' } }), { inicio: '2026-12-21', fin: '2026-12-24' });
  // Solo el fin de semana: el lunes.
  assert.deepEqual(fechasNuevaFase({ etapas: [], feriados, dibujo: { inicio: '2026-12-12', fin: '2026-12-13' } }), { inicio: '2026-12-14', fin: '2026-12-14' });
  assert.deepEqual(fechasNuevaMacro({ etapa, feriados, dibujo: { inicio: '2026-12-13' }, duracion: { dias: 2 } }), { inicio: '2026-12-14', fin: '2026-12-15' });
});

test('una fase nueva empieza al terminar la última', () => {
  const d = base();
  assert.deepEqual(fechasNuevaFase({ etapas: d.proyectos[0].etapas, hoy: '2026-10-01' }), { inicio: '2026-10-19', fin: '2026-10-30' });
  assert.deepEqual(fechasNuevaFase({ etapas: [], hoy: '2026-10-03' }), { inicio: '2026-10-05', fin: '2026-10-19' });
});

test('crear una macro fuera de su fase alarga la fase', () => {
  const d = crearEnCronograma({ tipo: 'macro', proyectoId: 'p1', etapaId: 'e1', nombre: 'Supervisión', responsableIds: ['r2'], fechas: { inicio: '2026-10-12', fin: '2026-10-23' } })(base());
  const macro = d.macros.at(-1);
  assert.equal(macro.nombre, 'Supervisión');
  assert.deepEqual(macro.responsableIds, ['r2']);
  assert.equal(d.proyectos[0].etapas[0].fin, '2026-10-23');
});

test('crear una micro hereda el responsable de la macro y la alarga si hace falta', () => {
  const d = crearEnCronograma({ tipo: 'micro', proyectoId: 'p1', macroId: 'm1', nombre: 'Cierre', fechas: { fecha: '2026-10-09', dias: 2, inicio: '2026-10-09', fin: '2026-10-12' } })(base());
  const micro = d.micros.at(-1);
  assert.equal(micro.macroId, 'm1');
  assert.deepEqual(micro.responsableIds, ['r1']);
  assert.equal(d.macros[0].fin, '2026-10-12');
  // Sin nombre no se crea nada.
  const igual = base();
  assert.equal(crearEnCronograma({ tipo: 'macro', proyectoId: 'p1', etapaId: 'e1', nombre: '  ', fechas: { inicio: '2026-10-05', fin: '2026-10-05' } })(igual), igual);
});

test('crear una fase', () => {
  const d = crearEnCronograma({ tipo: 'fase', proyectoId: 'p1', nombre: 'Informe', fechas: { inicio: '2026-10-19', fin: '2026-10-30' } })(base());
  assert.equal(d.proyectos[0].etapas.at(-1).nombre, 'Informe');
});

test('unir dos actividades, detectar el conflicto y moverla a continuación', () => {
  let d = crearEnCronograma({ tipo: 'macro', proyectoId: 'p1', etapaId: 'e1', nombre: 'Tablas', fechas: { inicio: '2026-10-08', fin: '2026-10-13' } })(base());
  const tablas = { kind: 'macro', id: d.macros.at(-1).id };
  const campo = { kind: 'macro', id: 'm1' };
  d = vincularEnCronograma({ origen: campo, destino: tablas })(d);
  assert.equal(d.macros.at(-1).predecesoraClave, 'macro:m1');
  assert.equal(vinculoEnConflicto(d, campo, tablas), true);
  d = moverAContinuacion({ origen: campo, destino: tablas })(d);
  const movida = d.macros.at(-1);
  assert.deepEqual([movida.inicio, movida.fin], ['2026-10-12', '2026-10-14'], 'tres días hábiles, como antes');
  assert.equal(vinculoEnConflicto(d, campo, tablas), false);
  // El círculo se rechaza con su motivo.
  assert.match(motivoVinculoInvalido(d, tablas, campo), /ya va después/);
  assert.equal(vincularEnCronograma({ origen: tablas, destino: campo })(d), d);
  d = quitarVinculo(tablas)(d);
  assert.equal(d.macros.at(-1).predecesoraClave, null);
});

test('una macro movida a continuación lleva sus micros abiertas', () => {
  let d = crearEnCronograma({ tipo: 'macro', proyectoId: 'p1', etapaId: 'e1', nombre: 'Tablas', fechas: { inicio: '2026-10-06', fin: '2026-10-09' } })(base());
  const tablas = d.macros.at(-1).id;
  d = { ...d, micros: [
    { id: 'a', proyectoId: 'p1', macroId: tablas, nombre: 'Correr', fecha: '2026-10-06', dias: 1, estado: 'hecha' },
    { id: 'b', proyectoId: 'p1', macroId: tablas, nombre: 'Revisar', fecha: '2026-10-07', dias: 1, estado: 'pendiente' },
    { id: 'c', proyectoId: 'p1', macroId: tablas, nombre: 'Enviar', fecha: '2026-10-09', dias: 1, estado: 'pendiente' },
  ] };
  d = moverAContinuacion({ origen: { kind: 'macro', id: 'm1' }, destino: { kind: 'macro', id: tablas } })(d);
  const macro = d.macros.at(-1);
  assert.deepEqual([macro.inicio, macro.fin], ['2026-10-12', '2026-10-14']);
  assert.deepEqual(d.micros.map((mi) => mi.fecha), ['2026-10-06', '2026-10-13', '2026-10-14']);
});

test('la plantilla de encuesta encadena macros y pone en paralelo la supervisión', () => {
  const plan = planDePlantilla('encuesta', '2026-10-03');
  assert.equal(plan.inicio, '2026-10-05');
  assert.equal(plan.fases.length, 4);
  const campo = plan.fases[1].macros;
  const trabajo = campo.find((m) => m.nombre === 'Trabajo de campo');
  const supervision = campo.find((m) => m.nombre === 'Supervisión de campo');
  assert.deepEqual([supervision.inicio, supervision.fin], [trabajo.inicio, trabajo.fin]);
  assert.equal(supervision.despuesDe, trabajo.despuesDe);
  // La primera macro de una fase va después de la última de la fase anterior.
  assert.equal(plan.fases[1].macros[0].despuesDe, plan.fases[0].macros.at(-1).indice);
  assert.equal(plan.entregables, 3);
});

test('aplicarPlantilla crea fases, macros con predecesora y entregables', () => {
  const vacio = base();
  vacio.proyectos[0].etapas = [];
  vacio.macros = [];
  const d = aplicarPlantilla({ plantillaId: 'encuesta', proyectoId: 'p1', inicio: '2026-10-05', responsableIds: ['r1'] })(vacio);
  assert.equal(d.proyectos[0].etapas.length, 4);
  assert.equal(d.macros.length, 14);
  assert.equal(d.macros[0].evento, true);
  assert.equal(d.macros[0].predecesoraClave, null);
  assert.equal(d.macros[1].predecesoraClave, `macro:${d.macros[0].id}`);
  assert.equal(d.proyectos[0].entregables.length, 3);
  assert.ok(d.macros.every((m) => d.proyectos[0].etapas.some((e) => e.id === m.etapaId && m.inicio >= e.inicio && m.fin <= e.fin)));
  const repartida = aplicarPlantilla({ plantillaId: 'encuesta', proyectoId: 'p1', inicio: '2026-10-05', reparto: { '0.2': 'r1' } })(vacio);
  assert.deepEqual(repartida.macros.filter((m) => m.responsableIds.length).map((m) => m.nombre), ['Revisión del instrumento con el cliente']);
  assert.deepEqual(repartida.proyectos[0].entregables.map((e) => e.responsableIds ?? []), [['r1'], [], []], 'el entregable es de quien hace su macro');
  const soloFases = aplicarPlantilla({ plantillaId: 'fases', proyectoId: 'p1', inicio: '2026-10-05' })(vacio);
  assert.equal(soloFases.proyectos[0].etapas.length, 4);
  assert.equal(soloFases.macros.length, 0);
});

test('la plantilla se encaja hasta la fecha final acortando en proporción', () => {
  const completo = planDePlantilla('encuesta', '2026-10-05');
  const encajado = planDePlantilla('encuesta', '2026-10-05', { hasta: '2026-11-27' });
  assert.ok(completo.fin > '2026-11-27');
  assert.equal(encajado.encajado, true);
  assert.ok(encajado.fin <= '2026-11-27');
  // Los eventos siguen siendo de un día.
  const evento = encajado.fases[0].macros[0];
  assert.equal(evento.inicio, evento.fin);
  // Si cabe, no se toca.
  assert.equal(planDePlantilla('encuesta', '2026-10-05', { hasta: '2027-06-30' }).fin, completo.fin);
});

test('las fases pueden ir en paralelo: nueva junto a otra o moviendo una entera', () => {
  const d = base();
  assert.deepEqual(fechasNuevaFase({ etapas: d.proyectos[0].etapas, hoy: '2026-10-01', paralelaA: 'e1' }), { inicio: '2026-10-05', fin: '2026-10-16' });
  assert.deepEqual(fechasNuevaFase({ etapas: d.proyectos[0].etapas, hoy: '2026-10-01', paralelaA: 'e1', duracion: { dias: 3 } }), { inicio: '2026-10-05', fin: '2026-10-07' });
  const conMicro = crearEnCronograma({ tipo: 'micro', proyectoId: 'p1', macroId: 'm1', nombre: 'Cierre', fechas: { fecha: '2026-10-09', dias: 1, inicio: '2026-10-09', fin: '2026-10-09' } })(d);
  const movida = moverFase('p1', 'e1', 1)(conMicro);
  assert.deepEqual([movida.proyectos[0].etapas[0].inicio, movida.proyectos[0].etapas[0].fin], ['2026-10-06', '2026-10-17']);
  assert.deepEqual([movida.macros[0].inicio, movida.macros[0].fin], ['2026-10-06', '2026-10-12']); // cubre su micro
  // El viernes 9 + 1 cae sábado: la micro pasa al lunes.
  assert.equal(movida.micros[0].fecha, '2026-10-12');
});

test('dejar la entrega en su día: la micro termina con la macro y empieza antes', () => {
  const macro = { inicio: '2027-01-14', fin: '2027-01-19' };
  assert.deepEqual(fechasSinAlargar(macro, 3), { fecha: '2027-01-15', dias: 3, inicio: '2027-01-15', fin: '2027-01-19' });
  // En una macro corta dura lo que cabe.
  assert.deepEqual(fechasSinAlargar({ inicio: '2027-01-18', fin: '2027-01-19' }, 4), { fecha: '2027-01-18', dias: 2, inicio: '2027-01-18', fin: '2027-01-19' });
  assert.equal(fechasSinAlargar({ inicio: '2027-01-14', fin: '2027-01-17' }, 1).fin, '2027-01-15');
});

test('al mover una fase, la micro que pasa al lunes sigue dentro de su macro', () => {
  const d = {
    proyectos: [{ id: 'p', nombre: 'P', estado: 'ejecucion', entregables: [], etapas: [{ id: 'e', nombre: 'Uno', inicio: '2026-11-09', fin: '2026-11-13' }] }],
    macros: [{ id: 'm', proyectoId: 'p', etapaId: 'e', nombre: 'Campo', inicio: '2026-11-09', fin: '2026-11-13', estado: 'pendiente' }],
    micros: [{ id: 'mi', proyectoId: 'p', macroId: 'm', nombre: 'Cierre', fecha: '2026-11-13', dias: 1, estado: 'pendiente' }], responsables: [],
  };
  const x = moverFase('p', 'e', 1)(d);
  assert.deepEqual([x.micros[0].fecha, x.macros[0].fin, x.proyectos[0].etapas[0].fin], ['2026-11-16', '2026-11-16', '2026-11-16']);
  assert.equal(moverFase('p', 'e', 7)(d).macros[0].fin, '2026-11-20');
});

test('al construir se entienden las fechas escritas, y lo demás queda en el nombre', () => {
  const datos = { responsables, proyectos: [{ id: 'p', responsableIds: ['r1', 'r2'], etapas: [] }], macros: [], micros: [], eventos: [], ajustes: {} };
  const leer = crearLectorDeEntrada(datos, 'p', '2026-12-28', responsables);
  const fechas = (texto) => {
    const e = leer(texto);
    return [e.nombre, fechasConLoEscrito(e.escrita, null, (dibujo) => fechasNuevaMacro({ etapa: { inicio: '2027-01-04' }, duracion: e.duracion, dibujo, hoy: '2026-12-28', feriados: new Set() }))];
  };
  assert.deepEqual(fechas('Informe final, 18 a 22 ene, Kamila'), ['Informe final', { inicio: '2027-01-18', fin: '2027-01-22' }]);
  assert.equal(leer('Informe final, 18 a 22 ene, Kamila').responsable.id, 'r2');
  assert.deepEqual(fechas('Piloto 12 ene 3 días'), ['Piloto', { inicio: '2027-01-12', fin: '2027-01-14' }]);
  assert.deepEqual(fechas('Taller hasta el 22 ene'), ['Taller', { inicio: '2027-01-04', fin: '2027-01-22' }]);
  assert.deepEqual(fechas('Encuesta 2027'), ['Encuesta 2027', { inicio: '2027-01-04', fin: '2027-01-08' }]);
});
