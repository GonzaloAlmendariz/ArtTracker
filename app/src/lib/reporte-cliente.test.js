import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PLANTILLA_REPORTE_CLIENTE, campoDelReporte, fechaParaElCliente, reporteCliente, semanaDelReporte, semanaEnPalabras,
} from './reporte-cliente.js';
import { actualizarEspacio } from './espacio.js';

const HOY = '2026-12-15'; // martes

const datos = () => ({
  ajustes: { espacio: { organizacion: 'Organización de prueba' } },
  responsables: [{ id: 'r1', nombre: 'Persona Interna Uno' }],
  proyectos: [{
    id: 'p1', nombre: 'Estudio de prueba', cliente: 'Cliente Demo', estado: 'en_curso',
    campo: { meta: 400, unidad: 'encuestas' },
    campoRegistros: [
      { id: 'c1', fecha: '2026-12-10', efectivas: 120, segmento: 'Zona norte' },
      { id: 'c2', fecha: '2026-12-14', efectivas: 80, segmento: 'Zona sur' },
      { id: 'c3', fecha: '2026-12-16', efectivas: 50, segmento: 'zona norte' },
      { id: 'c4', fecha: '2026-12-20', efectivas: 999, segmento: 'Zona sur' }, // después del reporte
    ],
    insumos: [{ id: 'i1', nombre: 'Base de contactos actualizada', estado: 'pendiente', esperadoPara: '2026-12-21' }],
    entregables: [
      {
        id: 'e1', nombre: 'Instrumento final', clase: 'cliente', estado: 'entregado', fecha: '2026-12-16',
        responsableIds: ['r1'], transiciones: [{ de: 'en_revision', a: 'entregado', fecha: '2026-12-16T15:00:00.000Z' }],
        rondas: [{ n: 1, observaciones: [{ id: 'o1', texto: 'Observación interna reservada', estado: 'pendiente' }] }],
      },
      {
        id: 'e2', nombre: 'Informe de avance', clase: 'cliente', estado: 'entregado', fecha: '2026-12-04',
        transiciones: [{ de: 'aprobado', a: 'entregado', fecha: '2026-12-04T15:00:00.000Z' }],
      },
      {
        id: 'e3', nombre: 'Base de datos depurada', clase: 'cliente', estado: 'en_curso', macroId: 'm1',
        fecha: '2026-12-22', fechaComprometida: '2026-12-28',
        cambiosFecha: [{ de: '2026-12-15', a: '2026-12-22', fecha: '2026-12-14T10:00:00.000Z', motivo: 'Pedido del cliente', enlace: 'https://mail.example.com/hilo-privado' }],
      },
      { id: 'e4', nombre: 'Informe final', clase: 'cliente', estado: 'pendiente', fecha: '2027-03-01', porDefinir: true },
      { id: 'e5', nombre: 'Tabla interna reservada', clase: 'interno', estado: 'en_curso', fecha: '2026-12-17' },
    ],
  }],
  macros: [
    {
      id: 'm1', proyectoId: 'p1', nombre: 'Trabajo de campo', inicio: '2026-12-01', fin: '2026-12-24', importSource: { importId: 'x' },
      historial: [{ cuando: '2026-12-13T09:00:00.000Z', cambios: [{ campo: 'fin', de: '2026-12-20', a: '2026-12-24' }], motivo: 'Feriado regional acordado' }],
    },
    {
      id: 'm2', proyectoId: 'p1', nombre: 'Revisión interna', inicio: '2026-12-01', fin: '2026-12-24', oficial: false,
      historial: [{ cuando: '2026-12-13T09:00:00.000Z', cambios: [{ campo: 'fin', de: '2026-12-20', a: '2026-12-24' }], motivo: 'Motivo interno reservado' }],
    },
  ],
  micros: [],
});

test('la semana del reporte termina el día configurado (viernes por defecto; hoy si es ese día)', () => {
  assert.deepEqual(semanaDelReporte(datos(), HOY), { fecha: '2026-12-18', desde: '2026-12-12', hasta: '2026-12-18', dia: 'viernes' });
  const martes = actualizarEspacio({ reporteCliente: { dia: 2 } })(datos());
  assert.equal(semanaDelReporte(martes, HOY).fecha, HOY);
  assert.equal(semanaEnPalabras('2026-12-12', '2026-12-18'), 'del 12 al 18 de diciembre');
  assert.equal(semanaEnPalabras('2026-12-29', '2027-01-04'), 'del 29 de diciembre de 2026 al 4 de enero de 2027');
});

test('el campo va por público, hasta la fecha del reporte, con meta y lo que falta', () => {
  const campo = campoDelReporte(datos().proyectos[0], '2026-12-18');
  assert.deepEqual(campo.filas, [{ publico: 'Zona norte', efectivas: 170 }, { publico: 'Zona sur', efectivas: 80 }]);
  assert.deepEqual(campo.total, { efectivas: 250, meta: 400, falta: 150 });
  assert.equal(campoDelReporte({ id: 'x' }, '2026-12-18'), null);
});

test('al cliente se le dice la fecha comprometida, nunca la de trabajo', () => {
  assert.equal(fechaParaElCliente({ fecha: '2026-12-22', fechaComprometida: '2026-12-28' }), '2026-12-28');
  assert.equal(fechaParaElCliente({ fecha: '2026-12-22' }), '2026-12-22', 'sin actividad, su fecha es el compromiso');
  assert.equal(fechaParaElCliente({ fecha: '2026-12-22', macroId: 'm1' }), null, 'unido a una actividad, su fecha es de trabajo');
  assert.equal(fechaParaElCliente({ fecha: '2027-03-01', fechaComprometida: '2027-03-01', porDefinir: true }), null);
  const { texto } = reporteCliente(datos(), 'p1', { hoy: HOY });
  assert.match(texto, /Base de datos depurada: 28 de diciembre/);
  assert.equal(texto.includes('22 de diciembre'), false, 'la fecha de trabajo no aparece');
  assert.match(texto, /Informe final: fecha por definir/);
});

test('arma las secciones con lo entregado, en revisión, lo que viene, cambios acordados y lo que se espera', () => {
  const r = reporteCliente(datos(), 'p1', { hoy: HOY });
  const por = Object.fromEntries(r.secciones.map((s) => [s.id, s.lineas]));
  assert.deepEqual(por.entregado, ['Instrumento final, entregado el 16 de diciembre']);
  assert.deepEqual(por.revision, ['Informe de avance, entregado el 4 de diciembre']);
  assert.deepEqual(por.cambios, [
    'Trabajo de campo: pasó del 20 de diciembre al 24 de diciembre. Feriado regional acordado',
  ]);
  // Con la comprometida igual a su fecha, su cambio sí se cuenta.
  const d = datos();
  const e3 = d.proyectos[0].entregables[2];
  Object.assign(e3, { fecha: '2026-12-28', cambiosFecha: [{ ...e3.cambiosFecha[0], a: '2026-12-28' }] });
  const cambios = reporteCliente(d, 'p1', { hoy: HOY }).secciones.find((s) => s.id === 'cambios').lineas;
  assert.equal(cambios.at(-1), 'Base de datos depurada: pasó del 15 de diciembre al 28 de diciembre. Pedido del cliente');
  assert.deepEqual(por.esperamos, ['Base de contactos actualizada (lo necesitamos para el 21 de diciembre)']);
  assert.match(r.texto, /^Estimados:/);
  assert.match(r.texto, /Les compartimos el avance de Estudio de prueba de la semana del 12 al 18 de diciembre\./);
  assert.match(r.texto, /Organización de prueba$/);
  assert.equal(r.asunto, 'Avance de Estudio de prueba: semana del 12 al 18 de diciembre');
});

test('nada interno llega al borrador', () => {
  const { texto } = reporteCliente(datos(), 'p1', { hoy: HOY });
  for (const prohibido of [
    'Persona Interna Uno', // responsables
    'Observación interna reservada', // observaciones de las rondas
    'Tabla interna reservada', // entregables internos
    'Motivo interno reservado', 'Revisión interna', // cronograma interno
    'mail.example.com', // enlaces a correos
    '999', // campo después de la fecha del reporte
  ]) assert.equal(texto.includes(prohibido), false, `no debe aparecer «${prohibido}»`);
});

test('la plantilla guardada manda; vacía, toma la de partida', () => {
  const conPlantilla = actualizarEspacio({ reporteCliente: { plantilla: 'Hola {cliente}:\n{avance}\nAtte., {organizacion} ({fecha}) {desconocida}' } })(datos());
  const { texto } = reporteCliente(conPlantilla, 'p1', { hoy: HOY });
  assert.match(texto, /^Hola Cliente Demo:\nAvance de campo al 18 de diciembre/);
  assert.match(texto, /Atte\., Organización de prueba \(18 de diciembre\) \{desconocida\}$/);
  assert.ok(PLANTILLA_REPORTE_CLIENTE.includes('{avance}'));
});

test('una semana sin novedades lo dice en una línea', () => {
  const d = { proyectos: [{ id: 'p2', nombre: 'Vacío', entregables: [] }], macros: [], micros: [] };
  assert.match(reporteCliente(d, 'p2', { hoy: HOY }).texto, /Esta semana no hubo entregas ni cambios/);
  assert.equal(reporteCliente(d, 'nadie', { hoy: HOY }), null);
});

test('lo que debe un proveedor no se le pide al cliente, y una semana pasada no cuenta lo entregado después', () => {
  const d = datos();
  d.proyectos[0].insumos.push({ id: 'i2', nombre: 'Tablets de campo', estado: 'pendiente', de: 'Proveedor de equipos', esperadoPara: '2026-12-20' });
  const r = reporteCliente(d, 'p1', { hoy: HOY });
  const esperamos = r.secciones.find((s) => s.id === 'esperamos')?.lineas ?? [];
  assert.equal(esperamos.some((l) => l.includes('Tablets')), false);
  // Semana del 5 al 11: el instrumento (entregado el 16) no está «en su revisión».
  const pasada = reporteCliente(datos(), 'p1', { hoy: HOY, semana: { desde: '2026-12-05', hasta: '2026-12-11' } });
  const revision = pasada.secciones.find((s) => s.id === 'revision')?.lineas ?? [];
  assert.equal(revision.some((l) => l.includes('Instrumento final')), false);
});

test('una entrega entre hoy y el día del reporte no desaparece', () => {
  const d = datos();
  Object.assign(d.proyectos[0].entregables[2], { fechaComprometida: '2026-12-17' });
  assert.match(reporteCliente(d, 'p1', { hoy: HOY }).texto, /Base de datos depurada: 17 de diciembre/);
});
