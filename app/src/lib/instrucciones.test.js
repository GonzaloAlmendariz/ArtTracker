import test from 'node:test';
import assert from 'node:assert/strict';
import { leerInstrucciones, listaDeCriterios, listaDeInsumos } from './instrucciones.js';

const NOTA = `Qué se entrega: base limpia y codificada de las cinco rondas en Excel (una hoja con códigos y otra con etiquetas) y el libro de códigos en PDF.

Insumos: base de control de la ronda 5 (hoja Data_Kobo), exportaciones del sistema, limpieza_datos_v3.R, «Inconsistencias pendientes, ronda 2» y las inconsistencias de las rondas 3 y 4 (carpeta 4. Procesamiento).

Listo cuando: una sola base con variable de ronda, sin duplicados ni casos de prueba; cada inconsistencia tiene su corrección o su motivo; las válidas cuadran. Si bajan de 180, avisar ese mismo día.

Dónde: carpeta del estudio en Drive.`;

test('reconoce las cuatro partes en orden', () => {
  const { partes, libre } = leerInstrucciones(NOTA);
  assert.deepEqual(partes.map((p) => p.id), ['entrega', 'insumos', 'listo', 'donde']);
  assert.equal(libre.length, 0);
  assert.equal(partes[0].lista, undefined);
});

test('insumos en lista sin cortar dentro de «» ni paréntesis', () => {
  const lista = listaDeInsumos('base de control de la ronda 5 (hoja Data_Kobo), exportaciones del sistema, limpieza_datos_v3.R, «Inconsistencias pendientes, ronda 2» y las inconsistencias de las rondas 3 y 4 (carpeta 4. Procesamiento)');
  assert.deepEqual(lista, [
    'Base de control de la ronda 5 (hoja Data_Kobo)',
    'Exportaciones del sistema',
    'limpieza_datos_v3.R',
    '«Inconsistencias pendientes, ronda 2»',
    'Las inconsistencias de las rondas 3 y 4 (carpeta 4. Procesamiento)',
  ]);
});

test('criterios por punto y coma y por oración', () => {
  assert.deepEqual(listaDeCriterios('una sola base; cada inconsistencia tiene su motivo. Si bajan de 180, avisar ese mismo día.'), [
    'Una sola base', 'Cada inconsistencia tiene su motivo', 'Si bajan de 180, avisar ese mismo día',
  ]);
});

test('texto sin rótulos queda libre', () => {
  const { partes, libre } = leerInstrucciones('Revisar con el cliente.\n\nNota: llamar antes.');
  assert.equal(partes.length, 0);
  assert.equal(libre.length, 2);
});

test('respeta la forma de nombres de archivo y enlaces', () => {
  assert.deepEqual(listaDeInsumos('limpieza_datos_v3.R, base.csv y la guía'), ['limpieza_datos_v3.R', 'base.csv', 'La guía']);
  const { partes } = leerInstrucciones('Dónde: https://drive.example/carpeta');
  assert.equal(partes[0].texto, 'https://drive.example/carpeta');
});
