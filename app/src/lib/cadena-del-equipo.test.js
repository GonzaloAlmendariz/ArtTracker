import test from 'node:test';
import assert from 'node:assert/strict';
import { cadenaDeTarea, cambioVigente, fechaCambiada, listasParaEmpezar, quienEspera } from './cadena-del-equipo.js';
import { loSiguiente, miDia, tareaDelEquipo } from './que-te-toca.js';
import { fechasPorDia } from './mis-fechas.js';
import { novedadesDelCambio } from './novedades.js';
import { permisoDelEquipo } from './operaciones/equipo.js';
import { vistaEquipo } from './operaciones/consultas.js';
import { aplicar } from './operaciones/index.js';

const HOY = '2026-12-23';
const micro = (id, nombre, fecha, quien, mas = {}) => ({ id, nombre, proyectoId: 'p1', macroId: 'm1', fecha, dias: 1, estado: 'pendiente', responsableIds: [quien], ...mas });
const datos = (mas = {}) => ({
  proyectos: [{ id: 'p1', nombre: 'Estudio', estado: 'ejecucion', entregables: [] }],
  macros: [
    { id: 'm1', nombre: 'Campo', proyectoId: 'p1', inicio: '2026-12-21', fin: '2026-12-29', estado: 'pendiente', responsableIds: ['ana'] },
    { id: 'm2', nombre: 'Análisis', proyectoId: 'p1', inicio: '2026-12-30', fin: '2027-01-08', estado: 'pendiente', responsableIds: ['ana'], predecesoraClave: 'macro:m1' },
  ],
  micros: [
    micro('prog', 'Programación', '2026-12-22', 'beto', { estado: 'hecha' }),
    micro('piloto', 'Piloto', HOY, 'ana', { predecesoraClave: 'micro:prog', ...mas.piloto }),
    micro('capa', 'Capacitación', HOY, 'ana', mas.capa),
    micro('sup', 'Supervisión', '2026-12-24', 'carla', { predecesoraClave: 'micro:piloto', ...mas.sup }),
    micro('base', 'Base', '2026-12-30', 'beto', { macroId: 'm2' }),
  ],
  responsables: ['ana', 'beto', 'carla', 'coord'].map((id) => ({ id, nombre: id })), eventos: [], ajustes: { miResponsableId: 'coord' },
});

test('la cadena dice quién va antes, si ya terminó, y quién sigue', () => {
  const { antes, sigue } = cadenaDeTarea(datos(), 'micro:piloto');
  assert.deepEqual([antes.nombre, antes.personas, antes.hecha], ['Programación', ['beto'], true]);
  assert.deepEqual([sigue.nombre, sigue.personas, sigue.inicio], ['Supervisión', ['carla'], '2026-12-24']);
  // La última de su macro pasa a la primera de la que sigue.
  assert.equal(cadenaDeTarea(datos(), 'micro:sup').sigue.nombre, 'Base');
});

test('lo que otra persona necesita mañana va primero en Hoy, y dice por qué', () => {
  const d = datos();
  assert.deepEqual(quienEspera(d, 'micro:piloto', 'ana', HOY), { personaId: 'carla', nombre: 'Supervisión', inicio: '2026-12-24' });
  assert.equal(quienEspera(d, 'micro:piloto', 'carla', HOY), null, 'nadie se espera a sí mismo');
  const { hoy } = miDia(d, 'ana', HOY).grupos;
  assert.deepEqual(hoy.map((x) => x.nombre), ['Piloto', 'Capacitación']);
  assert.equal(hoy[0].quienEspera.personaId, 'carla');
  assert.equal(hoy[1].quienEspera, undefined);
  // Con feriados de por medio, cuenta el siguiente día hábil.
  assert.equal(quienEspera(datos({ sup: { fecha: '2027-01-15' } }), 'micro:piloto', 'ana', HOY), null);
});

test('"Ando en ello" la pone en curso; después toca avisar que terminó', () => {
  const d = datos();
  assert.equal(miDia(d, 'ana', HOY).grupos.hoy[0].accion, 'en_ello');
  const pedido = { op: 'equipo.en_ello', args: { tipo: 'micro', id: 'piloto' } };
  assert.equal(permisoDelEquipo(d, 'ana', pedido), null);
  assert.ok(permisoDelEquipo(d, 'carla', pedido), 'solo en la suya');
  const r = aplicar(d, pedido, { canal: 'sesion', autorId: 'ana' });
  assert.equal(r.ok, true, JSON.stringify(r.errores));
  const a = r.datos.micros.find((x) => x.id === 'piloto');
  assert.deepEqual([a.estado, a.enEllo.por, a.fecha], ['en_curso', 'ana', HOY]);
  assert.ok(permisoDelEquipo(r.datos, 'ana', pedido), 'ya empezó');
  for (const vista of [r.datos, vistaEquipo(r.datos)]) {
    const fila = miDia(vista, 'ana', HOY).grupos.hoy.find((x) => x.nombre === 'Piloto');
    assert.deepEqual([fila.texto, fila.accion], ['en avance, termina hoy', 'avisar']);
    assert.equal(tareaDelEquipo(vista, 'ana', 'micro:piloto', HOY).puedeEmpezar, false);
  }
});

test('al cerrar una, avisa a quien sigue; con las dos a la vez, no', () => {
  const antes = datos();
  const cerrar = (d) => ({ ...d, micros: d.micros.map((m) => (m.id === 'piloto' ? { ...m, estado: 'hecha' } : m)) });
  assert.deepEqual(listasParaEmpezar(antes, cerrar(antes)).map((x) => [x.nombre, x.tras, x.quienes]), [['Supervisión', 'Piloto', ['carla']]]);
  const enMarcha = datos({ sup: { estado: 'en_curso' } });
  assert.deepEqual(listasParaEmpezar(enMarcha, cerrar(enMarcha)), []);
  assert.deepEqual(listasParaEmpezar(cerrar(antes), cerrar(antes)), []);
  const avisos = novedadesDelCambio(antes, cerrar(antes), { quien: 'coord', ahora: `${HOY}T15:00:00Z` });
  assert.ok(JSON.stringify(avisos).includes('Ya puedes empezar'));
});

test('la fecha anterior se ve el día del cambio y el siguiente', () => {
  const a = { fecha: '2026-12-24', dias: 1, historial: [{ cuando: '2026-12-23T15:00:00.000Z', cambios: [{ campo: 'fecha', de: '2026-12-18', a: '2026-12-24' }] }] };
  const cambio = fechaCambiada(a, 'micro');
  assert.deepEqual([cambio.de, cambio.a], ['2026-12-18', '2026-12-24']);
  assert.equal(cambioVigente(cambio, '2026-12-24', '2026-12-24'), true);
  assert.equal(cambioVigente(cambio, '2026-12-24', '2026-12-25'), false);
  assert.equal(cambioVigente(cambio, '2026-12-28', '2026-12-24'), false, 'ya cambió otra vez');
  assert.equal(fechaCambiada({ fecha: '2026-12-24' }, 'micro'), null);
});

test('sin nada para hoy, lo primero que viene se separa del resto', () => {
  const grupos = { atrasado: [], hoy: [], curso: [], semana: [{ clave: 'a' }, { clave: 'b' }], despues: [], espera: [] };
  const r = loSiguiente(grupos);
  assert.deepEqual([r.item.clave, r.resto.semana.map((x) => x.clave)], ['a', ['b']]);
  assert.equal(loSiguiente({ ...grupos, hoy: [{ clave: 'c' }] }), null);
  assert.equal(loSiguiente({ ...grupos, semana: [] }), null);
});

test('Fechas por días: solo lo propio, y los días sin cambios juntos', () => {
  const d = datos({ capa: { fecha: '2026-12-29', dias: 1 } });
  d.micros = d.micros.filter((m) => m.id !== 'base');
  const { atrasado, dias } = fechasPorDia(d, 'ana', HOY);
  assert.deepEqual(atrasado, []);
  assert.deepEqual(dias.filter((x) => x.filas).map((x) => [x.fecha, x.filas.map((f) => [f.nombre, f.que])]), [
    [HOY, [['Piloto', 'dia']]], ['2026-12-29', [['Capacitación', 'dia']]], ['2026-12-30', [['Análisis', 'empieza']]], ['2027-01-08', [['Análisis', 'termina']]],
  ]);
  assert.deepEqual(dias.filter((x) => x.desde), [{ desde: '2026-12-24', hasta: '2026-12-28' }, { desde: '2026-12-31', hasta: '2027-01-07' }]);
});

test('cerrar el último paso no avisa a la macro que sigue si queda otro sin terminar', () => {
  const macro = (id, extra = {}) => ({ id, proyectoId: 'p1', nombre: id, inicio: '2026-12-01', fin: '2026-12-22', estado: 'en_curso', ...extra });
  const micro = (id, fecha, estado = 'pendiente') => ({ id, proyectoId: 'p1', macroId: 'campo', nombre: id, fecha, dias: 1, estado });
  const datos = (final, estadoMacro = 'en_curso') => ({
    macros: [macro('campo', { estado: estadoMacro }), macro('informe', { inicio: '2026-12-28', fin: '2027-01-08', estado: 'pendiente', predecesoraClave: 'macro:campo', responsableIds: ['carla'] })],
    micros: [micro('primero', '2026-12-18'), micro('ultimo', '2026-12-22', final)],
  });
  assert.deepEqual(listasParaEmpezar(datos('pendiente'), datos('hecha')), []);
  assert.deepEqual(listasParaEmpezar(datos('hecha'), datos('hecha', 'hecha')).map((x) => x.nombre), ['informe']);
});
