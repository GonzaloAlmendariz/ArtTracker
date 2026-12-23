import test from 'node:test';
import assert from 'node:assert/strict';
import { estadoDeTarea, miDia, tareaDelEquipo } from './que-te-toca.js';
import { permisoDelEquipo } from './operaciones/equipo.js';
import { vistaEquipo } from './operaciones/consultas.js';
import { aplicar } from './operaciones/index.js';
import { pedidosRapidos, urgenciasDeHoy } from './hoy.js';
import { novedadesDelCambio } from './novedades.js';

const HOY = '2026-12-23';
const micro = (id, nombre, quien, mas = {}) => ({ id, nombre, proyectoId: 'p1', macroId: 'm1', fecha: HOY, dias: 1, estado: 'pendiente', responsableIds: [quien], ...mas });
// Una macro con su borrador (Ana), revisión y envío (coordinación), más un
// avance suelto de Ana que no lleva producto.
const datos = ({ producto = {}, micros = {}, macro = {} } = {}) => ({
  proyectos: [{ id: 'p1', nombre: 'Estudio', estado: 'ejecucion', entregables: [
    { id: 'e1', nombre: 'Matriz', fecha: '2026-12-30', estado: 'pendiente', microId: 'envio', responsableIds: ['ana'], ...producto },
  ] }],
  macros: [
    { id: 'm1', nombre: 'Matriz de equivalencias', proyectoId: 'p1', inicio: '2026-12-21', fin: '2026-12-30', estado: 'pendiente', responsableIds: ['ana'], ...macro },
    { id: 'm2', nombre: 'Codificación', proyectoId: 'p1', inicio: '2026-12-21', fin: '2027-01-08', estado: 'pendiente', responsableIds: ['ana'] },
  ],
  micros: [
    micro('borrador', 'Borrador', 'ana', { pasos: [{ id: 'x1', texto: 'Listar', hecho: true }, { id: 'x2', texto: 'Emparejar', hecho: false }], ...micros.borrador }),
    micro('revision', 'Revisión', 'coord', { fecha: '2026-12-29', predecesoraClave: 'micro:borrador', ...micros.revision }),
    micro('envio', 'Envío', 'coord', { fecha: '2026-12-30', predecesoraClave: 'micro:revision', ...micros.envio }),
    micro('avance', 'Libro de códigos', 'ana', { macroId: 'm2', ...micros.avance }),
  ],
  responsables: [{ id: 'ana', nombre: 'Ana' }, { id: 'beto', nombre: 'Beto' }, { id: 'coord', nombre: 'Coord' }], eventos: [], ajustes: { miResponsableId: 'coord' },
});
const filas = (d) => Object.values(miDia(d, 'ana', HOY).grupos).flat();
const permiso = (d, quien, op, id, mas = {}) => permisoDelEquipo(d, quien, { op, args: { tipo: 'micro', id, ...mas } });

test('la tarea dice si se entrega, se avisa o solo se mira', () => {
  const d = datos();
  assert.equal(tareaDelEquipo(d, 'ana', 'micro:borrador').producto.id, 'e1');
  assert.equal(tareaDelEquipo(d, 'ana', 'micro:borrador').puedeAvisar, false);
  assert.equal(tareaDelEquipo(d, 'ana', 'micro:avance').puedeAvisar, true);
  assert.equal(tareaDelEquipo(d, 'ana', 'macro:m2').motivo, 'Se cierra cuando terminen sus actividades');
  assert.equal(tareaDelEquipo(d, 'ana', 'macro:m1').motivo, 'Se cierra al entregar "Matriz"');
  assert.equal(tareaDelEquipo(d, 'ana', 'micro:revision'), null);
  assert.equal(tareaDelEquipo(d, 'ana', 'micro:nada'), null);
  assert.equal(estadoDeTarea(tareaDelEquipo(d, 'ana', 'micro:borrador'), HOY).texto, 'termina hoy');
});

test('Mi día: el borrador de hoy lleva Entregar y sus pasos', () => {
  const lista = filas(datos());
  const borrador = lista.find((x) => x.nombre === 'Borrador');
  assert.equal(borrador.entregar, true);
  assert.equal(borrador.urgente, true);
  assert.match(borrador.rutaEntregar, /entregable=e1/);
  assert.equal(borrador.pasos.hechos, 1);
  assert.equal(borrador.pasos.total, 2);
  // Un solo «Entregar» por producto.
  assert.equal(lista.filter((x) => x.entregar).length, 1);
  assert.equal(lista.find((x) => x.nombre === 'Libro de códigos').entregar, false);
});

test('Mi día: si el borrador se llama igual que su producto, queda una fila con Entregar y sus pasos', () => {
  const lista = filas(datos({ producto: { nombre: 'Borrador', fecha: HOY } })).filter((x) => x.nombre === 'Borrador');
  assert.equal(lista.length, 1);
  assert.equal(lista[0].entregar, true);
  assert.equal(lista[0].tarea, 'micro:borrador');
  assert.equal(lista[0].pasos.total, 2);
});

test('Mi día: tras el visto bueno no queda nada del producto ni de su macro, aunque falte enviarlo', () => {
  const d = datos({
    producto: { estado: 'aprobado', fecha: '2026-12-22', rondas: [{ enviadoPor: 'ana', enviadoEn: '2026-12-21T15:00:00.000Z', cerradaEn: '2026-12-22T15:00:00.000Z', resultado: 'visto_bueno' }] },
    macro: { fin: '2026-12-22' },
    micros: { borrador: { estado: 'hecha' }, revision: { estado: 'hecha' }, envio: { estado: 'en_curso', fecha: '2026-12-22' } },
  });
  assert.deepEqual(filas(d).map((x) => x.nombre).filter((n) => /Matriz|Borrador|Env/.test(n)), []);
});

const aviso = { avisoListo: { por: 'ana', en: '2026-12-23T15:00:00.000Z' } };

test('avisar que terminó no cierra: sale de sus pendientes y coordinación la cierra', () => {
  const pedir = (d, op) => aplicar(d, { op, args: { tipo: 'micro', id: 'avance' } }, { canal: 'interfaz', autorId: 'ana', ahora: '2026-12-23T15:00:00.000Z' });
  const r = pedir(datos(), 'equipo.avisar_terminada');
  assert.equal(r.ok, true, JSON.stringify(r));
  const avance = r.datos.micros.find((mi) => mi.id === 'avance');
  assert.equal(avance.estado, 'pendiente');
  assert.equal(avance.avisoListo.en, '2026-12-23T15:00:00.000Z');
  const d = datos({ micros: { avance: aviso } });
  assert.equal(filas(d).some((x) => x.nombre === 'Libro de códigos'), false);
  assert.deepEqual(miDia(d, 'ana', HOY).avisadas.map((x) => [x.nombre, x.texto]), [['Libro de códigos', 'En revisión']]);
  assert.equal(tareaDelEquipo(vistaEquipo(d), 'ana', 'micro:avance').puedeRetirar, true);
  // En Hoy de coordinación, por cerrar y sin atraso, aunque su fecha pasara.
  const tarde = urgenciasDeHoy(datos({ micros: { avance: { ...aviso, fecha: '2026-12-21' } } }), HOY).grupos;
  const fila = tarde.hoy.find((x) => x.titulo === 'Libro de códigos');
  assert.equal(fila.aviso, 'Por cerrar');
  assert.deepEqual(fila.responsableIds, ['ana']);
  assert.deepEqual(pedidosRapidos(fila, 'hecha'), [{ op: 'actividad.marcar_hecha', args: { tipo: 'micro', id: 'avance' } }]);
  // «Todavía falta» se la devuelve.
  const [devolver] = pedidosRapidos(fila, 'devolver');
  assert.equal(aplicar(d, devolver, { canal: 'interfaz' }).datos.micros.find((mi) => mi.id === 'avance').avisoListo, undefined);
  // Cerrada por coordinación, ya no le queda nada.
  assert.deepEqual(miDia(datos({ micros: { avance: { ...aviso, estado: 'hecha' } } }), 'ana', HOY).avisadas, []);
});

test('permisos: solo lo suyo, y lo que lleva producto se entrega', () => {
  const d = datos();
  assert.equal(permiso(d, 'ana', 'equipo.avisar_terminada', 'avance'), null);
  assert.equal(permiso(d, 'ana', 'equipo.marcar_paso', 'borrador', { pasoId: 'x2' }), null);
  assert.match(permiso(d, 'beto', 'equipo.avisar_terminada', 'avance'), /tienes a cargo/);
  assert.match(permiso(d, 'beto', 'equipo.marcar_paso', 'borrador', { pasoId: 'x2' }), /tienes a cargo/);
  assert.match(permiso(d, 'ana', 'equipo.avisar_terminada', 'borrador'), /Se entrega con "Matriz"/);
  assert.match(permiso(d, 'ana', 'equipo.retirar_aviso', 'avance'), /aviso tuyo/);
  assert.equal(permiso(datos({ micros: { avance: aviso } }), 'ana', 'equipo.retirar_aviso', 'avance'), null);
  assert.match(permiso(datos({ micros: { avance: { estado: 'hecha' } } }), 'ana', 'equipo.avisar_terminada', 'avance'), /cerrada/);
});

test('avisar que terminó llega una vez a coordinación; cerrarla no avisa', () => {
  const antes = datos();
  const avisada = datos({ micros: { avance: aviso } });
  const deAna = { autor: { personaId: 'ana', nombre: 'Ana', rol: 'equipo' }, en: '2026-12-23T15:00:00.000Z' };
  assert.deepEqual(novedadesDelCambio(antes, avisada, deAna).map((n) => [n.para, n.tipo, n.texto]), [['coordinacion', 'terminada', 'Ana terminó "Libro de códigos"']]);
  const cerrada = datos({ micros: { avance: { ...aviso, estado: 'hecha' } } });
  assert.deepEqual(novedadesDelCambio(avisada, cerrada, { ...deAna, autor: { personaId: null, nombre: null, rol: 'coordinacion' } }), []);
});
