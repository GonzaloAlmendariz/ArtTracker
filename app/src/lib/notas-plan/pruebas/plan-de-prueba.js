// Tres proyectos inventados para probar el lector de notas, vistos el martes
// 22 de diciembre de 2026.
import { deIso, dow } from '../dias.js';

export const HOY = deIso('2026-12-22');
const FERIADOS = new Set(['2026-12-08', '2026-12-24', '2026-12-25', '2026-12-31', '2027-01-01'].map(deIso));
export const esHabil = (n) => dow(n) % 6 !== 0 && !FERIADOS.has(n);
export const EQUIPO = ['Samuel', 'Andrés', 'Carla'];
export const YO = 'Carla';

const T = (id, n, a, b, r, x) => ({ id, n, c: n, a: deIso(a), b: deIso(b), r, tras: null, madre: null, ...x });
export const PROYECTOS = {
  cie: {
    id: 'cie', n: 'CIE Medios institucionales', c: 'CIE', alias: ['cie', 'cie medios institucionales'], fuera: ['CIE'],
    t: [
      T('campo', 'Trabajo de campo', '2026-11-23', '2026-12-18', 'Samuel', { hecho: deIso('2026-12-18') }),
      T('cod', 'Codificación', '2026-12-21', '2027-01-25', 'Samuel'),
      T('graf', 'Gráficos', '2027-01-26', '2027-01-27', 'Andrés'),
      T('inf', 'Informe', '2027-01-28', '2027-02-02', 'Carla'),
      T('rev', 'Revisión de CIE', '2027-02-03', '2027-02-10', 'CIE'),
      T('env', 'Envío final', '2027-02-12', '2027-02-12', 'Carla', { unDia: true, hito: true }),
    ],
    e: [],
    p: [{ id: 'p1', r: 'Samuel', n: 'Preparar el libro de códigos', v: deIso('2026-12-23'), a: deIso('2026-12-21') }],
  },
  faro: {
    id: 'faro', n: 'FARO', c: 'FARO', alias: ['faro'], fuera: ['Pablo', 'FARO'],
    t: [
      T('cues', 'Cuestionario', '2026-11-23', '2026-12-03', 'Carla', { hecho: deIso('2026-12-03') }),
      T('base', 'Base codificada', '2026-12-07', '2026-12-23', 'Andrés'),
      T('tab', 'Tablas', '2026-12-28', '2027-01-13', 'Andrés'),
      T('pre', 'Presentación', '2027-01-14', '2027-01-25', 'Carla'),
      T('env', 'Envío final', '2027-01-27', '2027-01-27', 'Carla', { unDia: true, hito: true }),
    ],
    e: [{ id: 'e1', de: 'Pablo', n: 'Respuesta sobre el segundo entregable', v: null, a: deIso('2026-12-15') }],
    p: [],
  },
  unia: {
    id: 'unia', n: 'UNIA', c: 'UNIA', alias: ['unia'], fuera: ['Marcela', 'UNIA'],
    t: [
      T('campo', 'Trabajo de campo', '2026-11-23', '2026-12-16', 'Marcela'),
      T('lim', 'Limpieza de la base', '2026-12-17', '2026-12-29', 'Samuel'),
      T('inf', 'Informe', '2026-12-30', '2027-01-20', 'Carla'),
      T('env', 'Envío final', '2027-01-22', '2027-01-22', 'Carla', { unDia: true, hito: true }),
    ],
    e: [{ id: 'e1', de: 'Marcela', n: 'Confirmación del cierre de campo', v: null, a: deIso('2026-12-14') }],
    p: [{ id: 'p1', r: 'Andrés', n: 'Revisar los duplicados', v: deIso('2026-12-28'), a: deIso('2026-12-21') }],
  },
};
