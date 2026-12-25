import test from 'node:test';
import assert from 'node:assert/strict';
import { cambioDeImportacion, comparacionDeImportacion, datosDeExportacion, esExportacion } from './importar-datos.js';
import { quitarSecretos } from './secretos.js';
import { migrarDatos } from './domain.js';
import { demoDataset } from './demo-dataset.js';

const demo = () => migrarDatos(demoDataset());
const copia = (x) => JSON.parse(JSON.stringify(x));

test('un archivo que no es de ArtTracker se rechaza', () => {
  for (const ajeno of [{ hola: 1 }, [1, 2], null, 'texto', 7, {}, { proyectos: [] }, { proyectos: [1], macros: [], micros: [] },
    { proyectos: {}, macros: [], micros: [] }, { proyectos: [], macros: 'x', micros: [], eventos: [] }]) {
    assert.equal(esExportacion(ajeno), false, JSON.stringify(ajeno));
    assert.throws(() => datosDeExportacion(ajeno));
  }
});

test('una exportación propia se acepta, y también una antigua con menos listas', () => {
  const datos = demo();
  const leidos = datosDeExportacion(copia(quitarSecretos(datos)));
  assert.equal(leidos.proyectos.length, datos.proyectos.length);
  assert.ok(esExportacion({ version: 1, responsables: [], proyectos: [], macros: [], micros: [] }));
});

test('la confirmación dice cuánto hay y cuánto trae el archivo', () => {
  const datos = demo();
  const vacio = datosDeExportacion({ responsables: [], proyectos: [], macros: [], micros: [] });
  const [proyectos] = comparacionDeImportacion(datos, vacio);
  assert.deepEqual(proyectos, { label: 'Proyectos', ahora: datos.proyectos.length, archivo: 0 });
});

test('deshacer devuelve todo, también después de guardar en el servidor', () => {
  const datos = { ...demo(), ajustes: { ...demo().ajustes, calendarioExternoUrl: 'https://ejemplo.test/a.ics' } };
  const vacio = datosDeExportacion({ responsables: [], proyectos: [], macros: [], micros: [] });
  const cambio = cambioDeImportacion(vacio);
  const importados = cambio.aplicar(datos);
  assert.equal(importados.proyectos.length, 0);
  assert.equal(importados.ajustes.calendarioExternoUrl, 'https://ejemplo.test/a.ics');
  assert.equal(cambio.deshacer(importados), datos);
  // El servidor devuelve los mismos datos en objetos nuevos, y alguien ya escribió una nota.
  const despues = copia(importados);
  despues.bitacora.push({ id: 'nueva', texto: 'Después de importar' });
  const vuelta = cambio.deshacer(despues);
  assert.deepEqual(vuelta.proyectos, copia(datos).proyectos);
  assert.deepEqual(vuelta.macros, copia(datos).macros);
  assert.deepEqual(vuelta.catalogos, copia(datos).catalogos);
  assert.equal(vuelta.bitacora.length, datos.bitacora.length + 1);
});

test('un archivo con una actividad sin fecha se rechaza: dejaba la app en blanco', () => {
  const con = (cambiar) => { const d = copia(quitarSecretos(demo())); cambiar(d); return d; };
  assert.throws(() => datosDeExportacion(con((d) => { d.micros[0].fecha = null; })), /sin fecha/);
  assert.throws(() => datosDeExportacion(con((d) => { Object.assign(d.macros[0], { inicio: null, fin: null }); })), /sin fecha/);
  assert.ok(datosDeExportacion(con((d) => { d.macros[0].fin = null; })));
});
