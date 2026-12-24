import test from 'node:test';
import assert from 'node:assert/strict';
import { estadoDeTarea, miDia, tareaDelEquipo } from './que-te-toca.js';
import { permisoDelEquipo } from './operaciones/equipo.js';
import { vistaEquipo } from './operaciones/consultas.js';
import { aplicar } from './operaciones/index.js';
import { pedidosRapidos, urgenciasDeHoy } from './hoy.js';
import { novedadesDelCambio, novedadesQueSeRetiran } from './novedades.js';
import { diasParaPedir, tambienEseDia } from './pedidos-de-plazo.js';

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
  // La macro que se cierra al entregar un producto propio trae su botón y su fecha (M26).
  const macro = tareaDelEquipo(d, 'ana', 'macro:m1', HOY);
  assert.equal(macro.motivo, 'Se cierra al entregar "Matriz", para el 30 dic');
  assert.equal(macro.producto.id, 'e1');
  const deBeto = datos({ producto: { responsableIds: ['beto'], microId: undefined, macroId: 'm1' }, macro: { responsableIds: ['coord'] } });
  deBeto.macros[0].responsableIds = ['beto', 'ana'];
  assert.equal(tareaDelEquipo(deBeto, 'ana', 'macro:m1', HOY).producto?.id, 'e1', 'es de quien tiene la actividad');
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
  assert.deepEqual(miDia(d, 'ana', HOY).avisadas.map((x) => [x.nombre, x.texto]), [['Libro de códigos', 'Completada, por cerrar']]);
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
  // …con lo que falta, que la persona lee en su fila (M23).
  const [conTexto] = pedidosRapidos(fila, 'devolver', null, { falta: ' Falta el anexo ' });
  const dev = aplicar(d, conTexto, { canal: 'interfaz', ahora: '2026-12-23T16:00:00.000Z' }).datos;
  const suya = filas(vistaEquipo(dev)).find((x) => x.nombre === 'Libro de códigos');
  assert.deepEqual(suya.devuelta, { por: 'coord', texto: 'Falta el anexo', en: '2026-12-23T16:00:00.000Z' });
  assert.deepEqual(novedadesDelCambio(d, dev, { autor: { personaId: 'coord', rol: 'coordinacion' } }).map((n) => [n.para, n.texto, n.detalle]), [['ana', 'Todavía falta en "Libro de códigos"', 'Falta el anexo']]);
  assert.deepEqual(novedadesQueSeRetiran(d, dev), [], 'el aviso sí ocurrió');
  // Si ella retira su aviso, la novedad de coordinación sale.
  const retirado = aplicar(d, { op: 'equipo.retirar_aviso', args: { tipo: 'micro', id: 'avance' } }, { canal: 'sesion', autorId: 'ana' }).datos;
  assert.deepEqual(novedadesQueSeRetiran(d, retirado), [{ tipo: 'terminada', objetivo: { tipo: 'micro', id: 'avance' } }]);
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

test('pedir más plazo desde la tarea: un pedido a la vez, y la persona ve la respuesta (M24)', () => {
  const ctx = { canal: 'sesion', autorId: 'ana', autor: 'Ana', ahora: '2026-12-23T15:00:00.000Z', hoy: HOY };
  const pedir = (d, fecha) => aplicar(d, { op: 'equipo.pedir_plazo', args: { tipo: 'micro', id: 'avance', fecha } }, ctx);
  const d0 = datos();
  assert.equal(permiso(d0, 'ana', 'equipo.pedir_plazo', 'avance'), null);
  assert.match(permiso(d0, 'beto', 'equipo.pedir_plazo', 'avance'), /tienes a cargo/);
  const r = pedir(d0, '2026-12-28');
  assert.equal(r.ok, true, JSON.stringify(r));
  const d = r.datos;
  assert.equal(pedir(d, '2026-12-28').ok, false, 'no se envía dos veces');
  assert.match(permiso(d, 'ana', 'equipo.pedir_plazo', 'avance'), /ya está enviado/);
  const pedidoId = d.propuestas[0].id;
  // Cada persona recibe solo los suyos.
  assert.equal(vistaEquipo(d, { personaId: 'beto' }).pedidosPlazo.length, 0);
  const vista = vistaEquipo(d, { personaId: 'ana' });
  assert.equal(tareaDelEquipo(vista, 'ana', 'micro:avance', HOY).pedido.estado, 'pendiente');
  assert.equal(filas(vista).find((x) => x.nombre === 'Libro de códigos').pedido.fecha, '2026-12-28');
  // No aceptado: lo ve en la fila y en Novedades.
  const no = aplicar(d, { op: 'propuestas.descartar', args: { id: pedidoId, motivo: 'Lo espera el cliente' } }, { canal: 'interfaz', ahora: '2026-12-23T18:00:00.000Z' }).datos;
  const pedido = tareaDelEquipo(vistaEquipo(no, { personaId: 'ana' }), 'ana', 'micro:avance', HOY).pedido;
  assert.deepEqual([pedido.estado, pedido.respuesta], ['descartada', 'Lo espera el cliente']);
  assert.deepEqual(novedadesDelCambio(d, no, { autor: { rol: 'coordinacion' } }).map((n) => [n.para, n.texto, n.detalle]), [['ana', '"Libro de códigos" conserva su fecha', 'Lo espera el cliente']]);
  // Aceptado: la fecha cambia y no queda pedido a la vista.
  const si = aplicar(d, { op: 'propuestas.aceptar', args: { id: pedidoId } }, { canal: 'interfaz', ahora: '2026-12-23T18:00:00.000Z' });
  assert.equal(si.ok, true, JSON.stringify(si));
  assert.equal(si.datos.micros.find((m) => m.id === 'avance').fecha, '2026-12-28');
  assert.equal(tareaDelEquipo(si.datos, 'ana', 'micro:avance', HOY).pedido, null);
  // Retirado: se puede volver a pedir y sale de Novedades de coordinación.
  assert.match(permisoDelEquipo(d, 'beto', { op: 'equipo.retirar_pedido', args: { pedidoId } }), /pedido tuyo/);
  const fuera = aplicar(d, { op: 'equipo.retirar_pedido', args: { pedidoId } }, ctx).datos;
  assert.equal(tareaDelEquipo(fuera, 'ana', 'micro:avance', HOY).puedePedirPlazo, true);
  assert.deepEqual(novedadesQueSeRetiran(d, fuera), [{ tipo: 'propuesta', objetivo: { tipo: 'propuesta', id: pedidoId } }]);
});

test('los días para pedir saltan feriados, y se dice qué más se entrega ese día', () => {
  assert.deepEqual(diasParaPedir(HOY, HOY, new Set(['2026-12-25'])), ['2026-12-24', '2026-12-28', '2026-12-29']);
  const d = datos();
  assert.deepEqual(tambienEseDia(d, 'ana', '2026-12-30', { proyectos: d.proyectos, esSuyo: () => true, salvo: ['micro:avance'] }), ['Matriz']);
});
