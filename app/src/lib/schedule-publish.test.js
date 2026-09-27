import test from 'node:test';
import assert from 'node:assert/strict';
import { generarCronogramaPublicado, nombreCronogramaPublicado } from './schedule-publish.js';
import { fmtCorto, fmtLargo } from './domain.js';

const dataBase = () => ({
  proyectos: [
    {
      id: 'p1',
      codigo: 'EST-01',
      nombre: 'Estudio Clima Organizacional',
      cliente: 'Rectorado',
      color: '#134e4a',
      estado: 'ejecucion',
      deadline: '2026-09-30',
      etapas: [
        { id: 'e1', nombre: 'Trabajo de campo', inicio: '2026-07-01', fin: '2026-08-15' },
      ],
      entregables: [
        { id: 'd1', nombre: 'Informe final de campo', fecha: '2026-08-20', estado: 'pendiente', macroId: 'm1', responsableId: 'r1' },
        { id: 'd2', nombre: 'Base entregada', fecha: '2026-06-10', estado: 'entregado', macroId: 'm1', responsableId: 'r1' },
      ],
    },
    {
      id: 'p2',
      codigo: 'EST-02',
      nombre: 'Proyecto fuera del alcance',
      cliente: 'Externo',
      estado: 'ejecucion',
      deadline: '2026-12-01',
      etapas: [],
      entregables: [],
    },
  ],
  macros: [
    { id: 'm1', proyectoId: 'p1', etapaId: 'e1', nombre: 'Levantamiento de campo', inicio: '2026-07-10', fin: '2026-07-24', estado: 'en_curso', responsableId: 'r1' },
    { id: 'm2', proyectoId: 'p1', etapaId: 'e1', nombre: 'Capacitacion cerrada', inicio: '2026-07-02', fin: '2026-07-04', estado: 'hecha', responsableId: 'r1' },
    { id: 'm9', proyectoId: 'p2', etapaId: null, nombre: 'Macro de otro proyecto', inicio: '2026-07-10', fin: '2026-07-20', estado: 'pendiente', responsableId: 'r2' },
  ],
  micros: [
    { id: 'mi1', proyectoId: 'p1', macroId: 'm1', nombre: 'Piloto en sede norte', fecha: '2026-07-15', dias: 2, estado: 'pendiente', responsableId: 'r2' },
  ],
  responsables: [
    { id: 'r1', nombre: 'Lucia Paredes', rol: 'analista', iniciales: 'LP' },
    { id: 'r2', nombre: 'Marco Diaz', rol: 'practicante', iniciales: 'MD' },
    { id: 'r3', nombre: 'Persona Sin Tareas', rol: 'consultor', iniciales: 'PS' },
  ],
});

const opcionesBase = {
  proyectoIds: ['p1'],
  hoy: '2026-07-21',
  fechaInicio: '2026-07-14',
  fechaFin: '2026-12-31',
  nivel: 'detalle',
  incluirHechas: true,
};

test('el documento publicado es HTML autocontenido compatible con el canal de exportación', () => {
  const html = generarCronogramaPublicado(dataBase(), opcionesBase);
  assert.ok(html.startsWith('<!doctype html>'));
  assert.ok(html.includes('data-arttracker-report="v1"'));
  assert.ok(html.includes("default-src 'none'"));
  assert.ok(!/<(?:script|iframe|object|embed|form|base)\b/i.test(html));
  assert.ok(!/\son[a-z]+\s*=/i.test(html));
  assert.ok(!/https?:\/\//i.test(html), 'sin dependencias externas');
});

test('publica la identidad del proyecto, la ventana y el nivel de detalle', () => {
  const html = generarCronogramaPublicado(dataBase(), opcionesBase);
  assert.ok(html.includes('EST-01'));
  assert.ok(html.includes('Estudio Clima Organizacional'));
  assert.ok(html.includes('Rectorado'));
  assert.ok(html.includes(fmtLargo('2026-07-14')));
  assert.ok(html.includes(fmtLargo('2026-12-31')));
  assert.ok(html.includes('Macros, micros y entregables'));
  assert.ok(!html.includes('Proyecto fuera del alcance'), 'solo entra el alcance publicado');
});

test('publica actividades con sus rangos y fases con contenido agregado', () => {
  const html = generarCronogramaPublicado(dataBase(), opcionesBase);
  assert.ok(html.includes('Levantamiento de campo'));
  assert.ok(html.includes('Piloto en sede norte'));
  assert.ok(html.includes('Trabajo de campo'));
  assert.ok(html.includes(`${fmtLargo('2026-07-10')} al ${fmtLargo('2026-07-24')}`));
  assert.ok(html.includes('<span class="pz">2 macros</span> <span class="pz">1 micro</span>'));
  assert.ok(html.includes('Informe final de campo'));
  assert.ok(html.includes('Pendiente'));
});

test('la agenda por persona declara rango esperado, duración y compromisos; omite personas sin trabajo', () => {
  const html = generarCronogramaPublicado(dataBase(), opcionesBase);
  assert.ok(html.includes('Lucia Paredes'));
  assert.ok(html.includes('Marco Diaz'));
  assert.ok(!html.includes('Persona Sin Tareas'), 'sin actividades no aparece en la agenda');
  assert.ok(html.includes(`${fmtCorto('2026-07-10')} al ${fmtCorto('2026-07-24')}`));
  assert.ok(html.includes('15 días'), 'duración esperada de la macro en días');
  assert.ok(html.includes(fmtLargo('2026-08-20')), 'fecha del entregable comprometido');
  assert.ok(!html.includes('Base entregada'), 'los entregables ya entregados no son compromisos pendientes');
});

test('respeta el nivel Fases y la exclusión de hechas del workbench', () => {
  const fases = generarCronogramaPublicado(dataBase(), { ...opcionesBase, nivel: 'etapas' });
  assert.ok(fases.includes('Trabajo de campo'));
  assert.ok(!fases.includes('fila is-actividad'), 'el nivel Fases no dibuja filas de macros ni micros');
  assert.ok(fases.includes('Piloto en sede norte'), 'la agenda por persona sí conserva la micro');
  const sinHechas = generarCronogramaPublicado(dataBase(), { ...opcionesBase, incluirHechas: false });
  assert.ok(!sinHechas.includes('Capacitacion cerrada'), 'ocultar hechas también aplica al publicar');
});

test('sin ventana declarada usa el rango real de los datos y no fabrica fechas', () => {
  const html = generarCronogramaPublicado(dataBase(), {
    proyectoIds: ['p1'], hoy: '2026-07-21', nivel: 'detalle',
  });
  assert.ok(html.includes(fmtLargo('2026-06-10')), 'inicio real: la fecha más antigua persistida');
  assert.ok(html.includes(fmtLargo('2026-09-30')), 'fin real: la fecha final del proyecto');
});

test('escapa contenido hostil persistido en los datos', () => {
  const data = dataBase();
  data.proyectos[0].nombre = 'Estudio <b>x</b> onload=1';
  const html = generarCronogramaPublicado(data, opcionesBase);
  assert.ok(!html.includes('<b>x</b>'));
  assert.ok(!/\son[a-z]+\s*=/i.test(html));
});

test('el nombre publicado sigue el patrón Cronograma-<alcance>-<fecha>.html', () => {
  assert.equal(nombreCronogramaPublicado('EST-01', '2026-07-21'), 'Cronograma-EST-01-2026-07-21.html');
  assert.equal(nombreCronogramaPublicado('cartera', '2026-07-21'), 'Cronograma-cartera-2026-07-21.html');
  assert.equal(nombreCronogramaPublicado('Código Ñandú', '2026-07-21'), 'Cronograma-Codigo-Nandu-2026-07-21.html');
  assert.ok(nombreCronogramaPublicado(undefined, 'fecha-invalida').startsWith('Cronograma-cartera-'));
});
