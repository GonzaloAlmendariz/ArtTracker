import test from 'node:test';
import assert from 'node:assert/strict';
import { clasificarLineasDeNota, horaDeTexto } from './lineas-de-nota.js';

// Nota inventada con la forma en que redacta el dueño: prosa con chips, sin casillas.
const NOTA = [
  '@[Ana](persona:r-1) @[Finalizar](accion:finalizar) informe de campo para el @[2 oct](fecha:2026-10-02).',
  '',
  '@[Beto](persona:r-2) Ya se envió la base al cliente y estamos a la espera de su respuesta, antes del @[3 oct](fecha:2026-10-03).',
  '',
  '@[Beto](persona:r-2) @[Preparar](accion:preparar) un correo al cliente sobre las dudas del diseño.',
  '',
  '- Explicar por qué no se puede desagregar por carrera.',
  '- Proponer una reunión para definir el informe.',
  '',
  'Mañana @[30 set](fecha:2026-09-30) es la reunión de retroalimentación del piloto a las 3pm.',
  '',
  '@[Ana](persona:r-1) En la reunión intersemanal del @[12 oct](fecha:2026-10-12) mencionarles el riesgo de fin de año.',
  '',
  'El @[29 set](fecha:2026-09-29) en la mañana @[Ana](persona:r-1) envió el reporte al cliente.',
  '',
  '@[Beto](persona:r-2) En el próximo correo se copia a la contraparte para que esté al tanto.',
  '',
  'Para el @[30 set](fecha:2026-09-30) a @[Ana](persona:r-1) queda pendiente la codificación de la base.',
  '',
  '@[Ana](persona:r-1) @[Coordinar](accion:coordinar) todo el trabajo de campo.',
  '',
  '@[Beto](persona:r-2) @[Preguntar](accion:preguntar) por la convocatoria en provincias.',
  '',
  '- [ ] Revisar tabla @[Ana](persona:r-1)',
  '**Decisión:** ampliar la muestra',
].join('\n');

test('cada línea de una nota en prosa recibe el tipo que la app sabe tratar', () => {
  const tipos = clasificarLineasDeNota(NOTA).map((linea) => [linea.indice, linea.tipo]);
  assert.deepEqual(tipos, [
    [0, 'compromiso'],
    [2, 'esperando'],
    [4, 'compromiso'],
    [6, 'detalle'],
    [7, 'detalle'],
    [9, 'evento'],
    [11, 'tema'],
    [13, 'pasado'],
    [15, 'compromiso'],
    [17, 'compromiso'],
    [19, 'rol'],
    [21, 'tema'],
  ]);
});

test('el verbo dice el efecto y la línea guarda quién, cuándo y a qué hora', () => {
  const lineas = clasificarLineasDeNota(NOTA);
  const porIndice = new Map(lineas.map((linea) => [linea.indice, linea]));
  assert.equal(porIndice.get(0).accion.efecto, 'cerrar');
  assert.deepEqual(porIndice.get(0).personas, ['r-1']);
  assert.deepEqual(porIndice.get(0).fechas, ['2026-10-02']);
  assert.equal(porIndice.get(4).accion.efecto, 'iniciar');
  assert.equal(porIndice.get(6).de, 4);
  assert.equal(porIndice.get(9).hora, '15:00');
  assert.equal(porIndice.get(11).fechas[0], '2026-10-12');
});

test('las líneas que ya tienen forma (casilla, etiqueta) no se vuelven a proponer', () => {
  const indices = clasificarLineasDeNota(NOTA).map((linea) => linea.indice);
  assert.ok(!indices.includes(23));
  assert.ok(!indices.includes(24));
});

test('una lista de verbos editada cambia el efecto de sus chips', () => {
  const acciones = [{ valor: 'preguntar', etiqueta: 'preguntar', grupo: 'hacer' }];
  const [linea] = clasificarLineasDeNota('@[Beto](persona:r-2) @[Preguntar](accion:preguntar) por la convocatoria @[2 oct](fecha:2026-10-02)', { acciones });
  assert.equal(linea.tipo, 'compromiso');
});

test('la hora escrita a mano se lee en 24 horas', () => {
  assert.equal(horaDeTexto('a las 3pm'), '15:00');
  assert.equal(horaDeTexto('a las 15:30'), '15:30');
  assert.equal(horaDeTexto('10 am'), '10:00');
  assert.equal(horaDeTexto('a las 3'), '15:00');
  assert.equal(horaDeTexto('12 p.m.'), '12:00');
  assert.equal(horaDeTexto('sin hora'), null);
  assert.equal(horaDeTexto('Reunión el lunes 15:00'), '15:00');
  assert.equal(horaDeTexto('a las 3 hrs'), '15:00');
  assert.equal(horaDeTexto('Reunión de 2 h el lunes'), null, 'es lo que dura');
});

test('las viñetas bajo una línea que ya tiene casilla siguen siendo su detalle', () => {
  const nota = [
    '- [ ] @[Beto](persona:r-2) @[Preparar](accion:preparar) un correo al cliente.',
    '',
    '- Mencionarle la dificultad de desagregar por carrera.',
    '- Comentarle las dificultades para llegar al nivel 9.',
  ].join('\n');
  assert.deepEqual(clasificarLineasDeNota(nota).map((linea) => [linea.indice, linea.tipo]), [[2, 'detalle'], [3, 'detalle']]);
});

test('los ítems de una sección de la nota ya tienen tipo y no se proponen; las listas numeradas se leen', () => {
  const nota = [
    '### Decisiones',
    '- ampliar la muestra @[Renzo](persona:r-1) @[2 oct](fecha:2026-10-02)',
    '### Pendientes',
    '- enviar base @[Ana](persona:r-2) @[3 oct](fecha:2026-10-03)',
    '---',
    '1. @[Ana](persona:r-2) revisar la base para el @[2 oct](fecha:2026-10-02)',
  ].join('\n');
  assert.deepEqual(clasificarLineasDeNota(nota).map((linea) => [linea.indice, linea.tipo]), [[5, 'compromiso']]);
});
