import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { etiquetaCorta, MAXIMO_SEGMENTOS, seDesliza } from './etiqueta-corta.js';

const leer = (ruta) => readFileSync(new URL(ruta, import.meta.url), 'utf8');

test('las etiquetas largas tienen forma corta y las demás no', () => {
  assert.equal(etiquetaCorta('Lecciones aprendidas'), 'Lecciones');
  assert.equal(etiquetaCorta('Cronograma general'), 'Cronograma');
  assert.equal(etiquetaCorta('Prioridades'), null);
  assert.equal(etiquetaCorta(undefined), null);
  assert.equal(MAXIMO_SEGMENTOS, 4);
});

test('cuatro pestañas se deslizan solo si un nombre no cabe en su cuarto', () => {
  assert.equal(seDesliza(['Prioridades', 'Novedades', 'Por revisar', 'Cierre del día']), false);
  assert.equal(seDesliza(['Bitácora', 'Reporte del día', 'Reuniones', 'Datos de indicadores']), true);
  assert.equal(seDesliza(['Bitácora', 'Reporte del día', 'Reuniones']), false);
  assert.equal(seDesliza(['Uno', 'Dos', 'Tres', 'Cuatro', 'Cinco']), true);
});

test('en el teléfono pestañas y modos son un control segmentado con divisores', () => {
  const css = leer('../components/barra-inferior.css');
  const bloque = css.slice(css.indexOf('Control segmentado'));
  assert.match(bloque, /grid-auto-columns:\s*minmax\(0, 1fr\)/);
  assert.match(bloque, /::before/);
  assert.match(bloque, /\.active::before/);
  assert.match(bloque, /\.es-muchas/);
});

test('pestañas y modos marcan cuántas partes tienen y su nombre corto', () => {
  const pestanas = leer('../components/PestanasDestino.jsx');
  assert.match(pestanas, /es-muchas/);
  assert.match(pestanas, /etq-corta/);
  const ui = leer('../components/ui.jsx');
  assert.match(ui, /es-muchas/);
  assert.match(ui, /EtiquetaPestana/);
});
