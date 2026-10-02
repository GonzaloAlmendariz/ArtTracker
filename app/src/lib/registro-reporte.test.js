import test from 'node:test';
import assert from 'node:assert/strict';
import { extrasDeNotas, registrarExtras } from './registro-reporte.js';
import { lineasCandidatas } from './transcripcion.js';

const data = () => ({
  responsables: [{ id: 'r-g', nombre: 'Gonzalo', estado: 'activo' }],
  proyectos: [{ id: 'p-1', codigo: 'CONV', nombre: 'Convivencia', estado: 'ejecucion', etapaEstudio: 'campo', entregables: [], insumos: [] }],
  macros: [], micros: [], bitacora: [], eventos: [], lecciones: [],
});

test('al pegar, una lección y un insumo salen con su propia línea', () => {
  const lineas = lineasCandidatas([
    'Lección: el piloto debe hacerse en dos distritos antes de salir a campo.',
    'Entre las medidas que se plantearon para reducir los textos con puntos: exigir un mínimo de caracteres.',
    'El lunes llega la base de la próxima ronda.',
  ].join('\n'), data(), { proyectoIds: ['p-1'], fechaReunion: '2026-10-02' });
  assert.deepEqual(lineas.map((l) => l.tipo), ['leccion', 'leccion', 'insumo']);
  assert.match(lineas[0].linea, /^\*\*Lección:\*\* el piloto debe hacerse/);
  assert.match(lineas[2].linea, /^\*\*Insumo:\*\* /);
});

test('al registrar, la lección queda en Lecciones y el insumo por recibir, sin repetirse', () => {
  const notas = [{ proyectoId: 'p-1', texto: [
    '### Reporte del 2 oct',
    '**Lección:** el piloto debe hacerse en dos distritos. Salió mejor así.',
    '**Insumo:** el @[5 oct 2026](fecha:2026-10-05) llega la base de la próxima ronda',
    '- [ ] Otra cosa',
  ].join('\n') }];
  assert.equal(extrasDeNotas(notas).lecciones.length, 1);
  const final = registrarExtras(notas, { fecha: '2026-10-02', autorId: 'r-g' })(data());
  assert.equal(final.lecciones.length, 1);
  assert.deepEqual([final.lecciones[0].titulo, final.lecciones[0].etapa, final.lecciones[0].tipo], ['El piloto debe hacerse en dos distritos', 'campo', 'mejorar']);
  assert.equal(final.proyectos[0].insumos.length, 1);
  assert.equal(final.proyectos[0].insumos[0].esperadoPara, '2026-10-05');
  assert.equal(final.proyectos[0].insumos[0].nombre, 'Llega la base de la próxima ronda');
  // Registrar otro reporte con el mismo insumo pendiente no lo duplica.
  const otra = registrarExtras(notas, { fecha: '2026-10-02', autorId: 'r-g' })(final);
  assert.equal(otra.proyectos[0].insumos.length, 1);
});
