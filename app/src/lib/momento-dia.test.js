import test from 'node:test';
import assert from 'node:assert/strict';
import { diaDelRegistro, enSuMadrugada, horaDeMomento, momentoDeTexto, textoMomento, vencioAhora } from './momento-dia.js';
import { addMicro, updMicro } from './mutators.js';
import { calcularAtenciones } from './attention.js';
import { textoPlazoTarea, textoPlazoEquipo } from './reporte-equipo.js';
import { compromisosDeEntrada } from './compromisos.js';
import { lineasDeHistorial } from './historial-actividad.js';
import { contextoCompleto } from './operaciones/reloj.js';
import { lecturaDePlazo } from './ciclo-a-la-vista.js';
import { hoyISO } from './domain.js';

// Lima es UTC-5: las 12:30 de Lima son las 17:30 UTC.
const enLima = (fecha, hora) => new Date(`${fecha}T${hora}:00-05:00`);

test('las tres marcas tienen su hora; el fin del día es la hora del Reporte del día', () => {
  assert.equal(horaDeMomento('primera_hora'), '09:30');
  assert.equal(horaDeMomento('mediodia'), '12:00');
  assert.equal(horaDeMomento('fin_dia'), '17:30');
  assert.equal(horaDeMomento('fin_dia', { ajustes: { cierreDia: { hora: '18:00' } } }), '18:00');
  assert.equal(horaDeMomento('a las 3'), null);
  assert.equal(textoMomento('mediodia'), 'hasta el mediodía');
});

test('un plazo «hasta el mediodía» vence a esa hora de Lima, no al día siguiente', () => {
  const plazo = { fecha: '2026-10-02', momento: 'mediodia', hoy: '2026-10-02' };
  assert.equal(vencioAhora({ ...plazo, ahora: enLima('2026-10-02', '11:59') }), false);
  assert.equal(vencioAhora({ ...plazo, ahora: enLima('2026-10-02', '12:00') }), true);
  // Sin reloj se juzga por día, como siempre.
  assert.equal(vencioAhora({ ...plazo, ahora: null }), false);
  assert.equal(vencioAhora({ ...plazo, momento: null, ahora: enLima('2026-10-02', '20:00') }), false);
  assert.equal(vencioAhora({ fecha: '2026-10-01', hoy: '2026-10-02' }), true);
});

test('entiende el momento escrito a mano sin confundir «mañana» con el día siguiente', () => {
  assert.equal(momentoDeTexto('Kamila revisa el script hasta hoy al mediodía'), 'mediodia');
  assert.equal(momentoDeTexto('responden por la mañana'), 'mediodia');
  assert.equal(momentoDeTexto('el lunes al final del día'), 'fin_dia');
  assert.equal(momentoDeTexto('a primera hora del martes'), 'primera_hora');
  assert.equal(momentoDeTexto('lo envío mañana'), null);
});

const base = () => ({
  proyectos: [{ id: 'p-agencia', nombre: 'AGENCIA PDM CBI', estado: 'ejecucion', entregables: [], riesgos: [], controles: [], controlHistorial: [] }],
  responsables: [{ id: 'r-k', nombre: 'Kamila' }],
  macros: [{ id: 'm-1', proyectoId: 'p-agencia', nombre: 'Limpieza de datos', inicio: '2026-09-28', fin: '2026-10-02', estado: 'en_curso', responsableIds: ['r-k'] }],
  micros: [], bitacora: [], eventos: [], oportunidades: [],
});

test('una micro de hoy hasta el mediodía sale vencida en la tarde y lo guarda en su historial', () => {
  let data = addMicro({ proyectoId: 'p-agencia', macroId: 'm-1', nombre: 'Revisar el script de limpieza', fecha: '2026-10-02', dias: 1, responsableIds: ['r-k'], momento: 'mediodia' })(base());
  const micro = data.micros[0];
  assert.equal(micro.momento, 'mediodia');
  const manana = calcularAtenciones(data, '2026-10-02', { ahora: enLima('2026-10-02', '10:00') });
  assert.ok(!manana.some((i) => i.tipo === 'actividad'));
  const tarde = calcularAtenciones(data, '2026-10-02', { ahora: enLima('2026-10-02', '15:00') });
  assert.ok(tarde.some((i) => i.tipo === 'actividad'));

  data = updMicro(micro.id, { momento: 'fin_dia' })(data);
  assert.equal(lineasDeHistorial(data.micros[0])[0].texto, 'Hora límite: antes Al mediodía, ahora Al final del día');
  assert.equal(updMicro(micro.id, { momento: 'a las 3' })(data).micros[0].momento, null);
});

test('el plazo de una tarea lo dice con su momento', () => {
  const hoy = '2026-10-02';
  assert.equal(textoPlazoTarea({ tipo: 'micro', fin: hoy, diasTotales: 1, momento: 'mediodia' }, hoy), 'Solo hoy, hasta el mediodía');
  assert.equal(textoPlazoTarea({ tipo: 'micro', fin: hoy, vencida: true, momento: 'mediodia' }, hoy), 'Venció hoy al mediodía');
  assert.equal(textoPlazoTarea({ tipo: 'micro', fin: '2026-10-05', diasTotales: 4, diaActual: 1, momento: 'fin_dia' }, hoy), 'Día 1 de 4');
  assert.equal(textoPlazoEquipo({ tipo: 'compromiso', fin: hoy, momento: 'primera_hora' }, hoy), 'Para hoy, a primera hora');
});

test('un compromiso de una nota toma su momento de lo escrito', () => {
  const [compromiso] = compromisosDeEntrada({
    id: 'b-1', proyectoId: 'p-agencia', fecha: '2026-10-02',
    texto: '- [ ] Kamila envía el script revisado hoy hasta el mediodía',
  });
  assert.equal(compromiso.momento, 'mediodia');
});

test('fuera del horario laboral: de 6:30 p. m. a 6:00 a. m. en Lima', async () => {
  const { diaDeTrabajo, fueraDeHorario } = await import('./momento-dia.js');
  assert.deepEqual(
    ['2026-12-21T23:29:00Z', '2026-12-21T23:30:00Z', '2026-12-22T10:59:00Z', '2026-12-22T11:00:00Z', '2026-12-21T19:48:00Z', null].map(fueraDeHorario),
    [false, true, true, false, false, false],
  );
  assert.equal(diaDeTrabajo('2026-12-22T10:59:00Z'), '2026-12-21');
  assert.equal(diaDeTrabajo('2026-12-22T11:00:00Z'), '2026-12-22');
});

test('la madrugada sigue siendo el día anterior hasta las 6:00 a. m.', () => {
  assert.equal(hoyISO(enLima('2026-12-25', '01:30')), '2026-12-25', 'un instante dado se lee por su fecha');
  assert.equal(enSuMadrugada('2026-12-24', enLima('2026-12-25', '01:30')), true);
  assert.equal(enSuMadrugada('2026-12-24', enLima('2026-12-25', '06:00')), false);
  assert.equal(enSuMadrugada('2026-12-24', enLima('2026-12-24', '23:00')), false);
  // «Hasta el mediodía» del 24 ya pasó a la 1:30 a. m. del 25.
  assert.equal(vencioAhora({ fecha: '2026-12-24', momento: 'mediodia', hoy: '2026-12-24', ahora: enLima('2026-12-25', '01:30') }), true);
  assert.equal(contextoCompleto({ ahora: enLima('2026-12-25', '05:59').toISOString() }).hoy, '2026-12-24');
  assert.equal(contextoCompleto({ ahora: enLima('2026-12-25', '06:00').toISOString() }).hoy, '2026-12-25');
  assert.equal(lecturaDePlazo('2026-12-24', '2026-12-24', enLima('2026-12-25', '01:30')).resto, 'Hasta las 6:00 a. m.');
  assert.equal(lecturaDePlazo('2026-12-24', '2026-12-24', enLima('2026-12-24', '20:00')).resto, null);
});

test('lo registrado de noche es de ese día, no del siguiente', () => {
  assert.equal(diaDelRegistro(enLima('2026-12-23', '20:15').toISOString()), '2026-12-23');
  assert.equal(diaDelRegistro(enLima('2026-12-24', '01:30').toISOString()), '2026-12-23');
  assert.equal(diaDelRegistro(enLima('2026-12-24', '08:00').toISOString()), '2026-12-24');
  assert.equal(diaDelRegistro('2026-12-24'), '2026-12-24');
  assert.equal(diaDelRegistro(null), '');
});
