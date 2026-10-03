import test from 'node:test';
import assert from 'node:assert/strict';
import { GRUPO_EQUIPO_CUANTITATIVO_ID, migrarDatos } from './domain.js';
import { esDiaDeCierre, tareasDelCierre, textoDiasFija } from './cierre-dia.js';
import {
  activarReporteEquipo, exigirReporteCompleto, guardarReportesEquipo, marcarTrabajaSabado, renovarEnlaceReporte,
} from './mutators.js';
import {
  unirRepetidas, ajustesReporteEquipo, estadoReportesDelDia, etiquetaAvance, hojasDelEquipo, normalizarReportesDia, textoAvisoReportes,
} from './reporte-equipo.js';
import { ajustesCierreDia } from './cierre-dia.js';

const HOY = '2026-09-29'; // martes
const SABADO = '2026-10-03';

function baseData() {
  return {
    responsables: [
      { id: 'r-uli', nombre: 'Ulises', estado: 'activo', grupoId: GRUPO_EQUIPO_CUANTITATIVO_ID },
      { id: 'r-kam', nombre: 'Kamila', estado: 'activo', grupoId: GRUPO_EQUIPO_CUANTITATIVO_ID },
      { id: 'r-otra', nombre: 'Vera', estado: 'activo', grupoId: 'g-otro' },
    ],
    proyectos: [
      { id: 'p1', nombre: 'Alfa', estado: 'ejecucion', condicionOperativa: 'operativo' },
      { id: 'p2', nombre: 'Cerrado', estado: 'finalizado' },
    ],
    macros: [
      // Con micros: se pregunta por las micros, no por la macro.
      { id: 'm1', proyectoId: 'p1', nombre: 'Campo', inicio: '2026-09-21', fin: '2026-10-09', estado: 'en_curso', responsableIds: ['r-uli'] },
      // Sin micros y en curso por fechas.
      { id: 'm2', proyectoId: 'p1', nombre: 'Revisar base limpia', inicio: '2026-09-29', fin: '2026-10-01', estado: 'pendiente', responsableIds: ['r-kam'] },
      // Aún no empieza.
      { id: 'm3', proyectoId: 'p1', nombre: 'Informe', inicio: '2026-10-05', fin: '2026-10-09', estado: 'pendiente', responsableIds: ['r-kam'] },
      // Hecha.
      { id: 'm4', proyectoId: 'p1', nombre: 'Piloto', inicio: '2026-09-01', fin: '2026-09-10', estado: 'hecha', responsableIds: ['r-kam'] },
      // De un proyecto finalizado.
      { id: 'm5', proyectoId: 'p2', nombre: 'Viejo', inicio: '2026-09-01', fin: '2026-10-10', estado: 'en_curso', responsableIds: ['r-kam'] },
      // Vencida hace meses sin marcarse en curso: ya no se pregunta.
      { id: 'm6', proyectoId: 'p1', nombre: 'Olvidada', inicio: '2026-06-01', fin: '2026-06-10', estado: 'pendiente', responsableIds: ['r-kam'] },
    ],
    micros: [
      { id: 'mi1', proyectoId: 'p1', macroId: 'm1', nombre: 'Pasar fichas', fecha: '2026-09-28', dias: 5, estado: 'en_curso', responsableIds: ['r-uli'] },
    ],
    bitacora: [
      { id: 'b1', proyectoId: 'p1', fecha: '2026-09-28', texto: '- [ ] Enviar tablas @[Kamila](persona:r-kam)\n- [x] Hecho ya @[Kamila](persona:r-kam)' },
    ],
    feriados: [],
    cierresDia: [],
  };
}

const conReporte = () => activarReporteEquipo(true)(baseData());

test('al encenderlo cada persona recibe su enlace y la hora límite pasa a 17:40', () => {
  const d = conReporte();
  const { activo, enlaces } = ajustesReporteEquipo(d);
  assert.equal(activo, true);
  assert.deepEqual(Object.keys(enlaces).sort(), ['r-kam', 'r-uli']);
  assert.match(enlaces['r-kam'], /^[a-f0-9]{32}$/);
  assert.match(ajustesReporteEquipo(d).equipo, /^[a-f0-9]{32}$/);
  assert.equal(hojasDelEquipo(d, HOY, 1).hojas[0].equipo, ajustesReporteEquipo(d).equipo);
  assert.equal(ajustesCierreDia(d).hora, '17:40');
  // Apagar y volver a encender conserva los enlaces.
  const otra = activarReporteEquipo(true)(activarReporteEquipo(false)(d));
  assert.deepEqual(ajustesReporteEquipo(otra).enlaces, enlaces);
});

test('respeta una hora que el dueño ya había elegido', () => {
  const d = activarReporteEquipo(true)({ ...baseData(), ajustes: { cierreDia: { hora: '17:30' } } });
  assert.equal(ajustesCierreDia(d).hora, '17:30');
});

test('renovar el enlace cambia solo el de esa persona', () => {
  const d = conReporte();
  const antes = ajustesReporteEquipo(d).enlaces;
  const despues = ajustesReporteEquipo(renovarEnlaceReporte('r-kam')(d)).enlaces;
  assert.notEqual(despues['r-kam'], antes['r-kam']);
  assert.equal(despues['r-uli'], antes['r-uli']);
});

test('el sábado solo cuenta para quien lo trabaja', () => {
  let d = conReporte();
  assert.equal(esDiaDeCierre(d, SABADO), false);
  d = marcarTrabajaSabado('r-kam', true)(d);
  assert.equal(esDiaDeCierre(d, SABADO), true);
  assert.equal(esDiaDeCierre(d, '2026-10-04'), false, 'el domingo nunca');
  assert.deepEqual(tareasDelCierre(d, SABADO).map((p) => p.responsableId), ['r-kam']);
  assert.deepEqual(ajustesCierreDia(marcarTrabajaSabado('r-kam', false)(d)).sabado, []);
});

test('las hojas cubren una semana y quitan los días sin nadie', () => {
  const d = marcarTrabajaSabado('r-kam', true)(conReporte());
  const { hojas, quitar } = hojasDelEquipo(d, HOY, 7);
  assert.deepEqual(hojas.map((h) => h.fecha), ['2026-09-29', '2026-09-30', '2026-10-01', '2026-10-02', SABADO, '2026-10-05']);
  assert.deepEqual(quitar, ['2026-10-04']);
  const martes = hojas[0];
  assert.equal(martes.horaLimite, '17:40');
  assert.deepEqual(martes.proyectos.map((p) => p.id), ['p1']);
  const kam = martes.personas.find((p) => p.responsableId === 'r-kam');
  assert.equal(kam.nombre, 'Kamila');
  assert.equal(kam.tareas[0].plazo, 'Día 1 de 3');
  assert.deepEqual(hojas[4].personas.map((p) => p.nombre), ['Kamila']);
});

test('sin el reporte encendido, nadie tiene enlace ni hoja', () => {
  assert.equal(hojasDelEquipo(baseData(), HOY, 3).hojas.length, 0);
});

const reporte = (extra = {}) => ({
  fecha: HOY, responsableId: 'r-kam', nombre: 'Kamila', enviadoEn: '2026-09-29T22:05:00.000Z', aTiempo: true,
  tareas: [{ clave: 'macro:m2', avance: 'avance', nota: 'Revisé 40 casos' }, { clave: 'x', avance: 'otra' }],
  ...extra,
});

test('guarda lo que llega y se queda con el envío más reciente', () => {
  const d = conReporte();
  const una = guardarReportesEquipo([reporte()])(d);
  assert.equal(una.reportesDia.length, 1);
  assert.equal(una.reportesDia[0].tareas.length, 1, 'descarta avances desconocidos');
  assert.equal(guardarReportesEquipo([reporte()])(una), una, 'sin novedades no cambia nada');
  const corregido = guardarReportesEquipo([reporte({ enviadoEn: '2026-09-29T22:30:00.000Z', general: 'Corregí' })])(una);
  assert.equal(corregido.reportesDia.length, 1);
  assert.equal(corregido.reportesDia[0].general, 'Corregí');
  assert.equal(normalizarReportesDia([{ fecha: 'mal' }]).length, 0);
  assert.deepEqual(migrarDatos({}).reportesDia, []);
});

test('quién envió y quién falta, dicho en una línea', () => {
  const d = guardarReportesEquipo([reporte()])(conReporte());
  const estado = estadoReportesDelDia(d, HOY);
  assert.deepEqual(estado.enviaron.map((p) => p.nombre), ['Kamila']);
  assert.deepEqual(estado.faltan.map((p) => p.nombre), ['Ulises']);
  assert.equal(textoAvisoReportes(estado), 'Recibidos: Kamila. Pendientes: Ulises.');
  assert.equal(estadoReportesDelDia(baseData(), HOY).personas.length, 0);
});

test('las tareas diarias pueden incluir el sábado', () => {
  assert.equal(textoDiasFija([1, 2, 3, 4, 5, 6]), 'De lunes a sábado');
  assert.equal(textoDiasFija([6]), 'Sáb');
  assert.equal(textoDiasFija([1, 2, 3, 4, 5]), 'Todos los días');
});

test('la hoja lleva la fase de cada micro, con quién se comparte y los entregables abiertos', () => {
  const d = conReporte();
  d.proyectos[0].entregables = [
    { id: 'e1', nombre: 'Base de campo', fecha: '2026-10-02', estado: 'en_curso', microId: 'mi1' },
    { id: 'e2', nombre: 'Ya enviado', fecha: '2026-09-20', estado: 'entregado', microId: 'mi1' },
  ];
  d.micros[0].responsableIds = ['r-uli', 'r-kam'];
  d.proyectos[0].asignaciones = [{ responsabilidad: 'ejecuta', sujetoTipo: 'persona', responsableId: 'r-uli' }];
  const uli = hojasDelEquipo(d, HOY, 1).hojas[0].personas.find((p) => p.responsableId === 'r-uli');
  const micro = uli.tareas.find((t) => t.clave === 'micro:mi1');
  assert.deepEqual(micro.macro, { id: 'm1', nombre: 'Campo' });
  assert.deepEqual(micro.companeros, ['Kamila']);
  assert.deepEqual(micro.entregables.map((e) => [e.nombre, e.estadoTexto]), [['Base de campo', 'En curso']]);
  assert.deepEqual(micro.entregables[0].ciclo, { fase: 'elaboracion', ronda: 0, comentarios: '', plazo: null, fechaRevision: '2026-10-01' });
  assert.deepEqual(uli.funciones, { p1: ['Ejecuta'] });
});

test('los entregables informados se conservan solo con estados válidos', () => {
  const [r] = normalizarReportesDia([{ ...reporte(), entregables: [
    { id: 'e1', nombre: 'Base', tareaClave: 'micro:mi1', estado: 'en_revision' },
    { id: 'e2', nombre: 'Otro', tareaClave: 'x', estado: 'aprobado' },
  ] }]);
  assert.deepEqual(r.entregables.map((e) => [e.id, e.estado]), [['e1', 'en_revision']]);
});

test('un acuerdo de reunión que repite una tarea del cronograma se une a ella', () => {
  const tareas = unirRepetidas([
    { clave: 'micro:a', tipo: 'micro', titulo: 'Finalizar PPT de casos de burla.' },
    { clave: 'compromiso:x', tipo: 'compromiso', titulo: 'Ulises finalizar PPT de casos de burla para 30 set.' },
    { clave: 'compromiso:y', tipo: 'compromiso', titulo: 'Ulises finalizar bitácora de campo para el 2 oct.' },
  ]);
  assert.equal(tareas[1].igualA, 'micro:a');
  assert.equal(tareas[2].igualA, undefined);
});

test('la hoja lleva la fase de cada tarea y un plazo sin juicio para el equipo', () => {
  const d = conReporte();
  d.proyectos[0].etapas = [{ id: 'e-campo', nombre: 'Trabajo de campo', inicio: '2026-09-01', fin: '2026-10-30' }];
  d.macros = d.macros.map((m) => ({ ...m, etapaId: 'e-campo' }));
  d.macros.push({ id: 'm9', proyectoId: 'p1', nombre: 'Atrasada', inicio: '2026-09-21', fin: '2026-09-25', estado: 'en_curso', responsableIds: ['r-kam'], etapaId: 'e-campo' });
  const [hoja] = hojasDelEquipo(d, HOY, 1).hojas;
  const uli = hoja.personas.find((p) => p.responsableId === 'r-uli');
  assert.deepEqual(uli.tareas.find((t) => t.clave === 'micro:mi1').fase, { id: 'e-campo', nombre: 'Trabajo de campo' });
  const kam = hoja.personas.find((p) => p.responsableId === 'r-kam');
  const atrasada = kam.tareas.find((t) => t.clave === 'macro:m9');
  assert.equal(atrasada.plazo, 'Fecha prevista: 25 set');
  assert.ok(!hoja.personas.some((p) => p.tareas.some((t) => /Venci/.test(t.plazo))));
});

test('la hoja lleva la macro y la fase de una actividad recurrente', () => {
  const d = conReporte();
  d.proyectos[0].etapas = [{ id: 'e-campo', nombre: 'Trabajo de campo', inicio: '2026-09-01', fin: '2026-10-30' }];
  d.macros = d.macros.map((m) => (m.id === 'm1' ? { ...m, etapaId: 'e-campo' } : m));
  d.tareasFijas = [{ id: 'f1', responsableId: 'r-uli', titulo: 'Escanear las fichas del día', dias: [1, 2, 3, 4, 5], proyectoId: 'p1', macroId: 'm1', desde: '2026-09-01' }];
  const uli = hojasDelEquipo(d, HOY, 1).hojas[0].personas.find((p) => p.responsableId === 'r-uli');
  const fija = uli.tareas.find((t) => t.tipo === 'fija');
  assert.deepEqual([fija.proyectoId, fija.macro?.nombre, fija.fase?.nombre], ['p1', 'Campo', 'Trabajo de campo']);
});

test('un evento llega a la hoja solo su día y se informa como realizado o reprogramado', () => {
  const d = conReporte();
  d.macros.push({ id: 'm-cap', proyectoId: 'p1', nombre: 'Capacitación de encuestadores', inicio: HOY, fin: HOY, estado: 'pendiente', responsableIds: ['r-kam'], evento: true });
  const { hojas } = hojasDelEquipo(d, HOY, 2);
  const tareasDe = (hoja) => hoja.personas.find((p) => p.responsableId === 'r-kam').tareas;
  const cap = tareasDe(hojas[0]).find((t) => t.clave === 'macro:m-cap');
  assert.deepEqual([cap.evento, cap.plazo], [true, 'Para hoy']);
  assert.equal(tareasDe(hojas[0]).find((t) => t.clave === 'macro:m2').evento, undefined, 'una macro de proceso no es evento');
  assert.equal(tareasDe(hojas[1]).find((t) => t.clave === 'macro:m-cap')?.evento, true, 'al día siguiente sigue, sin marcarse, como pendiente');
  const reporte = normalizarReportesDia([{ fecha: HOY, responsableId: 'r-kam', enviadoEn: `${HOY}T21:00:00.000Z`, tareas: [{ clave: 'macro:m-cap', avance: 'reprogramada', nota: 'Jueves 1' }] }]);
  assert.equal(reporte[0]?.tareas[0]?.avance, 'reprogramada');
  assert.equal(etiquetaAvance(cap, 'terminada'), 'Realizado');
  assert.equal(etiquetaAvance(cap, 'reprogramada'), 'Reprogramado');
  assert.equal(etiquetaAvance({ tipo: 'fija' }, 'nada'), 'No realizada');
  assert.equal(etiquetaAvance({ tipo: 'micro' }, 'terminada'), 'Completada');
});

test('un evento con hora dice en la hoja a qué hora es', () => {
  const d = conReporte();
  d.macros.push({ id: 'm-cap', proyectoId: 'p1', nombre: 'Capacitación de encuestadores', inicio: HOY, fin: HOY, estado: 'pendiente', responsableIds: ['r-kam'], evento: true, horaInicio: '09:00', horaFin: '11:00' });
  const tareas = hojasDelEquipo(d, HOY, 1).hojas[0].personas.find((p) => p.responsableId === 'r-kam').tareas;
  assert.equal(tareas.find((t) => t.clave === 'macro:m-cap').plazo, 'Hoy de 09:00 a 11:00');
});

test('por ahora el reporte no exige todas las tareas; el dueño lo puede exigir y se conserva', () => {
  const d = conReporte();
  assert.equal(ajustesReporteEquipo(d).obligatorio, false);
  assert.equal(hojasDelEquipo(d, HOY, 1).hojas[0].obligatorio, false);
  const exigido = exigirReporteCompleto(true)(d);
  assert.equal(hojasDelEquipo(exigido, HOY, 1).hojas[0].obligatorio, true);
  assert.equal(ajustesReporteEquipo(renovarEnlaceReporte('r-kam')(exigido)).obligatorio, true, 'renovar un enlace no lo apaga');
  assert.equal(ajustesReporteEquipo(activarReporteEquipo(true)(exigido)).obligatorio, true, 'volver a encender tampoco');
});
