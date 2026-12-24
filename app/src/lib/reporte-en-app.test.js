// El reporte del día dentro de la app (versión 2, tanda 12).
import test from 'node:test';
import assert from 'node:assert/strict';
import { GRUPO_EQUIPO_CUANTITATIVO_ID } from './domain.js';
import { activarReporteEquipo, exigirReporteCompleto } from './mutators.js';
import { armarReporteEnApp, estadoReportesDelDia, guardarReporteDia, normalizarReportesDia, reporteParaPersona } from './reporte-equipo.js';
import { aplicarLote } from './operaciones/index.js';
import { permisoDelEquipo } from './operaciones/equipo.js';

const HOY = '2026-09-29'; // martes
const a = (hora, dia = HOY) => new Date(`${dia}T${hora}:00-05:00`);

function datos() {
  return activarReporteEquipo(true)({
    responsables: [
      { id: 'r-uli', nombre: 'Ulises', estado: 'activo', grupoId: GRUPO_EQUIPO_CUANTITATIVO_ID, correo: 'uli@ejemplo.org' },
      { id: 'r-kam', nombre: 'Kamila', estado: 'activo', grupoId: GRUPO_EQUIPO_CUANTITATIVO_ID },
    ],
    proyectos: [{ id: 'p1', nombre: 'Alfa', estado: 'ejecucion', condicionOperativa: 'operativo' }],
    macros: [{ id: 'm1', proyectoId: 'p1', nombre: 'Revisar base limpia', inicio: '2026-09-28', fin: '2026-10-01', estado: 'en_curso', responsableIds: ['r-uli'] }],
    micros: [],
    bitacora: [],
    feriados: [],
    cierresDia: [],
    ajustes: { espacio: { equipoAbierto: true } },
  });
}

test('la persona ve su hoja de hoy, con sus tareas y los proyectos en marcha', () => {
  const hoja = reporteParaPersona(datos(), 'r-uli', a('15:00'));
  assert.equal(hoja.fecha, HOY);
  assert.equal(hoja.toca, true);
  assert.deepEqual(hoja.tareas.map((t) => t.clave), ['macro:m1']);
  assert.equal(hoja.tareas[0].plazo, 'Día 2 de 4');
  assert.deepEqual(hoja.proyectos.map((p) => p.id), ['p1']);
  assert.equal(hoja.enviado, null);
});

test('sin el reporte encendido no hay hoja; en fin de semana no le toca', () => {
  assert.equal(reporteParaPersona(activarReporteEquipo(false)(datos()), 'r-uli', a('15:00')), null);
  assert.equal(reporteParaPersona(datos(), 'r-uli', a('10:00', '2026-10-04')).toca, false);
});

test('arma el reporte validado contra la hoja y lo marca a tiempo o no', () => {
  const d = datos();
  const { reporte } = armarReporteEnApp(d, 'r-uli', {
    tareas: [{ clave: 'macro:m1', avance: 'avance', nota: '40 casos' }, { clave: 'macro:ajena', avance: 'terminada' }],
    extras: [{ proyectoId: 'p1', nota: 'Llamada con el cliente' }, { proyectoId: 'p-inventado', nota: 'Otra cosa' }],
    general: ' Todo bien ',
  }, a('17:00'));
  assert.equal(reporte.fecha, HOY);
  assert.equal(reporte.enApp, true);
  assert.equal(reporte.aTiempo, true);
  assert.deepEqual(reporte.tareas.map((t) => [t.clave, t.avance, t.titulo]), [['macro:m1', 'avance', 'Revisar base limpia']]);
  assert.deepEqual(reporte.extras, [{ proyectoId: 'p1', nota: 'Llamada con el cliente' }, { proyectoId: null, nota: 'Otra cosa' }]);
  assert.deepEqual(reporte.proyectos, ['p1']);
  assert.equal(reporte.general, 'Todo bien');
  // Sobrevive la normalización de siempre (Reporte del día).
  assert.equal(normalizarReportesDia([reporte])[0].enApp, true);

  const tarde = armarReporteEnApp(d, 'r-uli', { general: 'Tarde' }, a('18:30')).reporte;
  assert.equal(tarde.aTiempo, false);
  // Pasada la medianoche es el reporte de ese día, no el del siguiente.
  const madrugada = armarReporteEnApp(d, 'r-uli', { general: 'Tarde' }, a('00:30', '2026-09-30')).reporte;
  assert.deepEqual([madrugada.fecha, madrugada.aTiempo], [HOY, false]);
});

test('pide motivo a lo que espera, rechaza lo vacío y, si es obligatorio, lo que falta', () => {
  const d = datos();
  assert.match(armarReporteEnApp(d, 'r-uli', { tareas: [{ clave: 'macro:m1', avance: 'trabada' }] }, a('15:00')).error, /qué se espera/);
  assert.match(armarReporteEnApp(d, 'r-uli', {}, a('15:00')).error, /vacío/);
  assert.match(armarReporteEnApp(exigirReporteCompleto(true)(d), 'r-uli', { general: 'algo' }, a('15:00')).error, /Falta el estado/);
  assert.match(armarReporteEnApp(d, 'r-uli', { general: 'x' }, a('10:00', '2026-10-04')).error, /no te toca/);
});

test('enviar de nuevo el mismo día reemplaza y cuenta los envíos', () => {
  let d = datos();
  d = guardarReporteDia(armarReporteEnApp(d, 'r-uli', { general: 'Primero' }, a('16:00')).reporte)(d);
  const segundo = armarReporteEnApp(d, 'r-uli', { general: 'Segundo' }, a('16:30')).reporte;
  d = guardarReporteDia(segundo)(d);
  assert.equal(d.reportesDia.length, 1);
  assert.equal(d.reportesDia[0].envios, 2);
  assert.equal(d.reportesDia[0].general, 'Segundo');
  assert.equal(d.reportesDia[0].primeroEn, a('16:00').toISOString());
  assert.equal(reporteParaPersona(d, 'r-uli', a('17:00')).enviado.general, 'Segundo');
});

test('cuenta como pendiente a quien entra con su cuenta aunque no tenga enlace', () => {
  const d = { ...datos(), ajustes: { ...datos().ajustes, reporteEquipo: { activo: true, enlaces: {} } } };
  const estado = estadoReportesDelDia(d, HOY);
  assert.deepEqual(estado.faltan.map((p) => p.id), ['r-uli']);
});

test('la operación equipo.enviar_reporte firma con la persona de la sesión', () => {
  const d = datos();
  const pedido = { op: 'equipo.enviar_reporte', args: { tareas: [{ clave: 'macro:m1', avance: 'terminada' }] } };
  assert.equal(permisoDelEquipo(d, 'r-uli', pedido), null);
  const r = aplicarLote(d, [pedido], { canal: 'sesion', autorId: 'r-uli', autor: 'Ulises', ahora: a('17:10').toISOString() });
  assert.equal(r.ok, true, JSON.stringify(r.errores));
  assert.equal(r.datos.reportesDia[0].responsableId, 'r-uli');
  assert.equal(r.datos.reportesDia[0].tareas[0].avance, 'terminada');
  // Sin persona de la sesión no se firma con nadie.
  assert.equal(aplicarLote(d, [pedido], { canal: 'sesion', ahora: a('17:10').toISOString() }).ok, false);
});

test('un acuerdo que repite una tarea del plan recibe la misma respuesta', () => {
  const d = {
    ...datos(),
    bitacora: [{ id: 'b1', proyectoId: 'p1', fecha: '2026-09-28', texto: '- [ ] Revisar base limpia para el jueves @[Ulises](persona:r-uli)' }],
  };
  const hoja = reporteParaPersona(d, 'r-uli', a('15:00'));
  const acuerdo = hoja.tareas.find((t) => t.igualA === 'macro:m1');
  assert.ok(acuerdo, 'el acuerdo se une a la macro');
  const { reporte } = armarReporteEnApp(d, 'r-uli', { tareas: [{ clave: 'macro:m1', avance: 'terminada', nota: 'Lista' }] }, a('16:00'));
  const delAcuerdo = reporte.tareas.find((t) => t.clave === acuerdo.clave);
  assert.equal(delAcuerdo?.avance, 'terminada');
  assert.equal(delAcuerdo?.nota, 'Lista');
  // Al editar, aunque llegue la respuesta vieja del acuerdo, manda la de la tarea.
  const editado = armarReporteEnApp(d, 'r-uli', { tareas: [
    { clave: acuerdo.clave, avance: 'avance', nota: 'vieja' }, { clave: 'macro:m1', avance: 'trabada', nota: 'Falta la base' },
  ] }, a('16:30')).reporte;
  assert.deepEqual(editado.tareas.map((t) => [t.clave, t.avance, t.nota]), [['macro:m1', 'trabada', 'Falta la base'], [acuerdo.clave, 'trabada', 'Falta la base']]);
});

test('la hoja propone la respuesta solo con algo registrado ese día (M2)', () => {
  const con = (cambio) => { const d = datos(); Object.assign(d.macros[0], cambio); return reporteParaPersona(d, 'r-uli', a('17:00')).tareas[0]?.propuesta ?? null; };
  assert.equal(con({}), null, 'sin registro no se dice "sin avance"');
  assert.deepEqual(con({ enEllo: { por: 'r-uli', en: a('10:20').toISOString() } }), { avance: 'avance', porque: 'En curso desde las 10:20 a. m.' });
  assert.equal(con({ enEllo: { por: 'r-uli', en: a('10:20', '2026-09-28').toISOString() } }), null, 'lo de ayer no cuenta');
  const paso = (id, en) => ({ id, texto: id, hecho: Boolean(en), ...(en ? { hechoEn: en } : {}) });
  assert.deepEqual(con({ pasos: [paso('x', a('09:00').toISOString()), paso('y', null)] }), { avance: 'avance', porque: '1 de 2 pasos marcados hoy' });
  // Todos los pasos marcados no la dan por completada: eso lo dice el aviso.
  assert.equal(con({ pasos: [paso('x', a('09:00').toISOString())] }).avance, 'avance');
  assert.deepEqual(con({ avisoListo: { por: 'r-uli', en: a('15:10').toISOString() } }), { avance: 'terminada', porque: 'Aviso enviado a las 3:10 p. m.' });
  const espera = con({ espera: { de: 'Cliente', que: 'confirmar la muestra', desde: HOY } });
  assert.deepEqual([espera?.avance, espera?.porque], ['trabada', 'En espera de Cliente']);
});

test('"Completada" avisa a coordinación; al corregir el reporte, el aviso se retira', () => {
  const enviar = (d, avance, hora) => guardarReporteDia(armarReporteEnApp(d, 'r-uli', { tareas: [{ clave: 'macro:m1', avance }] }, a(hora)).reporte)(d);
  const con = enviar(datos(), 'terminada', '17:00');
  assert.equal(con.macros[0].avisoListo.por, 'r-uli');
  assert.equal(con.macros[0].estado, 'en_curso');
  assert.equal(enviar(con, 'avance', '17:10').macros[0].avisoListo, undefined);
  // Si coordinación dijo "Todavía falta", reenviar lo mismo no vuelve a avisar.
  const devuelta = { ...con, macros: con.macros.map(({ avisoListo: _, ...m }) => m) };
  assert.equal(enviar(devuelta, 'terminada', '17:20').macros[0].avisoListo, undefined);
  // El aviso puesto con "Avisar que terminaste" no lo toca el reporte.
  const aMano = { ...con, macros: con.macros.map((m) => ({ ...m, avisoListo: { por: 'r-uli', en: 'x' } })) };
  assert.ok(enviar(aMano, 'avance', '17:30').macros[0].avisoListo);
});

test('lo reprogramado lleva su fecha aparte del motivo', () => {
  const d = datos();
  d.macros.push({ id: 'm-ev', proyectoId: 'p1', nombre: 'Capacitación', inicio: HOY, fin: HOY, estado: 'pendiente', evento: true, responsableIds: ['r-uli'] });
  d.feriados = [{ fecha: '2026-10-01', nombre: 'Feriado' }];
  assert.deepEqual(reporteParaPersona(d, 'r-uli', a('15:00')).proximosDias, ['2026-09-30', '2026-10-02', '2026-10-05']);
  const con = (extra) => armarReporteEnApp(d, 'r-uli', { tareas: [{ clave: 'macro:m-ev', avance: 'reprogramada', nota: 'No hubo local', ...extra }] }, a('17:00'));
  const { reporte } = con({ nuevaFecha: '2026-10-02' });
  assert.equal(reporte.tareas[0].nuevaFecha, '2026-10-02');
  assert.equal(guardarReporteDia(reporte)(d).reportesDia[0].tareas[0].nuevaFecha, '2026-10-02');
  assert.equal(normalizarReportesDia([reporte])[0].tareas[0].nuevaFecha, '2026-10-02');
  // Una fecha que ya pasó no se guarda, y un reporte sin fecha sigue entrando.
  assert.equal(con({ nuevaFecha: HOY }).reporte.tareas[0].nuevaFecha, undefined);
  assert.equal(con({}).error, undefined);
  assert.equal(con({ nota: '', nuevaFecha: '2026-10-02' }).error, 'Falta el motivo en "Capacitación".');
});
