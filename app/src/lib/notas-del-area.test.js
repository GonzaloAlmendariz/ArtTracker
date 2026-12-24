import test from 'node:test';
import assert from 'node:assert/strict';
import { decisionesPorDia, notasPorDia, pendienteDeNotas, verConAlgo } from './notas-del-area.js';

const HOY = '2026-12-23';
const nota = (id, mas = {}) => ({ id, tipo: 'avance', proyectoId: 'p1', autorId: 'r1', fecha: '2026-12-22', texto: `Nota ${id}`, ...mas });
const datos = (mas = {}) => ({
  proyectos: [{ id: 'p1', nombre: 'Encuesta de hogares', codigo: 'HOG' }, { id: 'p2', nombre: 'Estudio de salud', codigo: 'SAL' }],
  responsables: [{ id: 'r1', nombre: 'Andrés' }, { id: 'r2', nombre: 'Carla' }],
  macros: [], micros: [], eventos: [], bitacora: [], ...mas,
});

test('lo más nuevo va primero y lo escrito de una sola vez va en una sola hoja', () => {
  const data = datos({ bitacora: [
    nota('a', { fecha: '2026-12-18', tipo: 'reunion', reunionId: 'lunes' }),
    nota('b', { fecha: '2026-12-18', tipo: 'reunion', reunionId: 'lunes', proyectoId: 'p2' }),
    nota('c', { fecha: '2026-12-18' }),
    nota('d', { tipo: 'reporte' }),
    nota('e', { tipo: 'reporte', proyectoId: 'p2' }),
    nota('f', { tipo: 'reunion' }),
  ] });
  const dias = notasPorDia(data);
  assert.deepEqual(dias.map((d) => d.fecha), ['2026-12-22', '2026-12-18']);
  assert.deepEqual(dias[0].hojas.map((h) => [h.que, h.notas.map((n) => n.id)]), [['reunion', ['f']], ['reporte', ['d', 'e']]]);
  assert.deepEqual(dias[1].hojas.map((h) => [h.que, h.notas.map((n) => n.id)]), [['nota', ['c']], ['reunion', ['a', 'b']]]);
  assert.deepEqual(notasPorDia(data, { proyectoId: 'p2' }).flatMap((d) => d.hojas).flatMap((h) => h.notas).map((n) => n.id), ['e', 'b']);
  assert.deepEqual(verConAlgo(data).map((f) => f.id), ['todas', 'reuniones', 'reportes']);
});

test('se busca por palabras sueltas, sin tildes, en el texto, el proyecto y quien escribe', () => {
  const data = datos({ bitacora: [nota('a', { texto: 'Llegó la **autorización** del cliente' }), nota('b', { proyectoId: 'p2', autorId: 'r2' })] });
  const halla = (buscar) => notasPorDia(data, { buscar }).flatMap((d) => d.hojas).flatMap((h) => h.notas).map((n) => n.id);
  assert.deepEqual(halla('cliente autorizacion'), ['a']);
  assert.deepEqual(halla('carla'), ['b']);
  assert.deepEqual(halla('hogares andres'), ['a']);
  assert.deepEqual(halla('nada de esto'), []);
});

test('las decisiones salen por día, con su filtro de reunión', () => {
  const data = datos({ bitacora: [
    nota('a', { texto: 'Seguimos igual\nDecisión: ampliar la muestra' }),
    nota('b', { fecha: '2026-12-18', tipo: 'reunion', reunionId: 'lunes', proyectoId: 'p2', texto: '**Decisión:** el campo cierra el viernes' }),
  ] });
  assert.deepEqual(decisionesPorDia(data).map((d) => [d.fecha, d.decisiones.map((x) => x.entradaId)]), [['2026-12-22', ['a']], ['2026-12-18', ['b']]]);
  assert.deepEqual(decisionesPorDia(data, { eventoId: 'lunes' }).flatMap((d) => d.decisiones).map((x) => x.entradaId), ['b']);
  assert.ok(verConAlgo(data, { proyectoId: 'p1' }).some((f) => f.id === 'decisiones'));
});

test('lo pendiente junta lo del plan, lo de las notas y lo que se espera, lo atrasado primero', () => {
  const data = datos({
    macros: [{ id: 'm1', proyectoId: 'p1', nombre: 'Campo', inicio: '2026-12-01', fin: '2026-12-30', estado: 'en_curso' }],
    micros: [
      { id: 'x1', proyectoId: 'p1', macroId: 'm1', nombre: 'Enviar la base', fecha: '2026-12-21', dias: 1, estado: 'pendiente', responsableIds: ['r2'], origen: { entradaId: 'a', linea: null } },
      { id: 'x2', proyectoId: 'p1', macroId: 'm1', nombre: 'Del plan, no de una nota', fecha: '2026-12-21', dias: 1, estado: 'pendiente', responsableIds: ['r2'] },
      { id: 'x3', proyectoId: 'p1', macroId: 'm1', nombre: 'Ya hecha', fecha: '2026-12-21', dias: 1, estado: 'hecha', origen: { entradaId: 'a', linea: null } },
      { id: 'x4', proyectoId: 'p1', macroId: 'm1', nombre: 'Cartas', fecha: '2026-12-21', dias: 1, estado: 'pendiente', origen: { entradaId: 'a', linea: null }, espera: { de: 'Lucía', que: 'la firma de las cartas', desde: '2026-12-15', hasta: '2026-12-28' } },
    ],
    bitacora: [
      nota('a', { texto: 'Avance\n- [ ] @[Carla](persona:r2) revisa las cuotas el @[25 dic 2026](fecha:2026-12-25)\n- [x] Ya se hizo' }),
      nota('b', { tipo: 'dificultad', texto: 'No llega la base del cliente' }),
      nota('c', { seguimientoEstado: 'requiere_accion', plan: [{ que: 'pendiente', nombre: 'Llamar a la imprenta' }], texto: 'Hay que llamar a la imprenta' }),
      nota('d', { tipo: 'dificultad', seguimientoEstado: 'resuelto' }),
    ],
  });
  const p = pendienteDeNotas(data, { hoy: HOY });
  assert.deepEqual(p.hacer.map((x) => [x.textos[0], x.fecha, x.tarde]), [['Enviar la base', '2026-12-21', true], ['Revisa las cuotas', '2026-12-25', false]]);
  assert.deepEqual(p.espera.map((x) => [x.id, x.de, x.tarde]), [['micro:x4', 'Lucía', false]]);
  assert.deepEqual(p.resolver.map((x) => x.textos), [['No llega la base del cliente'], ['Llamar a la imprenta']]);
  assert.deepEqual(p.resueltos.map((x) => x.entradaId), ['d']);
  assert.deepEqual(p.personas, ['r2']);
  // Por persona, y sin los proyectos ya finalizados.
  assert.deepEqual(pendienteDeNotas(data, { hoy: HOY, personaId: 'r2' }).resolver, []);
  assert.equal(pendienteDeNotas({ ...data, proyectos: [{ id: 'p1', nombre: 'Encuesta', finalizadoEn: '2026-12-20', estado: 'finalizado' }] }, { hoy: HOY, proyectoId: 'p2' }).hacer.length, 0);
});

test('las notas sueltas de un proyecto van juntas en el día, la más nueva primero', () => {
  const data = datos({ bitacora: [nota('a'), nota('b', { proyectoId: 'p2' }), nota('c'), nota('d', { fecha: '2026-12-21' })] });
  assert.deepEqual(notasPorDia(data).map((d) => d.hojas.map((h) => h.notas.map((n) => n.id))), [[['c', 'a'], ['b']], [['d']]]);
});
