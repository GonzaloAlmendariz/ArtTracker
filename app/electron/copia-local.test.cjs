const test = require('node:test');
const assert = require('node:assert/strict');
const { mkdtemp, readdir, readFile, rm, writeFile, mkdir } = require('node:fs/promises');
const { join } = require('node:path');
const { tmpdir } = require('node:os');
const { createCopiaLocal } = require('./copia-local.cjs');

const datos = (nombre = 'Proyecto') => ({
  version: 2,
  responsables: [{ id: 'r-1', nombre: 'Responsable' }],
  proyectos: [{ id: 'p-1', nombre }],
  macros: [], micros: [], bitacora: [], eventos: [],
});
// 15 dic 2026, 3:40 p. m. en Lima (UTC-5).
const HOY = Date.parse('2026-12-15T20:40:00.000Z');
const DIA = 24 * 60 * 60 * 1000;

async function carpeta(t) {
  const dir = await mkdtemp(join(tmpdir(), 'arttracker-copia-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

test('guarda la copia con la hora de la sincronización y la vuelve a leer', async (t) => {
  const dir = await carpeta(t);
  const copia = createCopiaLocal({ carpeta: dir, ahora: () => HOY });
  assert.equal(await copia.leer(), null, 'sin copia todavía');
  const hora = await copia.guardar(datos('Primero'));
  assert.equal(hora, '2026-12-15T20:40:00.000Z');
  const leida = await copia.leer();
  assert.equal(leida.datos.proyectos[0].nombre, 'Primero');
  assert.equal(leida.sincronizado, '2026-12-15T20:40:00.000Z');
  // Sin .bak ni .history: la copia no es el archivo de datos de la Mac.
  const nombres = await readdir(dir);
  assert.deepEqual(nombres.sort(), ['respaldos-servidor', 'servidor-copia.hora.json', 'servidor-copia.json']);
});

test('una copia dañada no se ofrece', async (t) => {
  const dir = await carpeta(t);
  const copia = createCopiaLocal({ carpeta: dir, ahora: () => HOY });
  await writeFile(join(dir, 'servidor-copia.json'), '{"roto":', 'utf8');
  assert.equal(await copia.leer(), null);
});

test('un respaldo por día: el primero del día se queda', async (t) => {
  const dir = await carpeta(t);
  let ahora = HOY;
  const copia = createCopiaLocal({ carpeta: dir, ahora: () => ahora });
  await copia.guardar(datos('Mañana'));
  ahora += 60 * 60 * 1000;
  await copia.guardar(datos('Tarde'));
  const respaldo = JSON.parse(await readFile(join(dir, 'respaldos-servidor', '2026-12-15.json'), 'utf8'));
  assert.equal(respaldo.proyectos[0].nombre, 'Mañana');
  assert.equal((await copia.leer()).datos.proyectos[0].nombre, 'Tarde', 'la copia sí se actualiza');
  ahora += DIA;
  await copia.guardar(datos('Día siguiente'));
  assert.deepEqual((await readdir(join(dir, 'respaldos-servidor'))).sort(), ['2026-12-15.json', '2026-12-16.json']);
});

test('borra los respaldos de más de 30 días y deja lo demás', async (t) => {
  const dir = await carpeta(t);
  const respaldos = join(dir, 'respaldos-servidor');
  await mkdir(respaldos, { recursive: true });
  const viejos = ['2026-10-01.json', '2026-11-14.json'];
  const recientes = ['2026-11-15.json', '2026-12-01.json'];
  for (const nombre of [...viejos, ...recientes, 'notas.txt']) {
    // eslint-disable-next-line no-await-in-loop
    await writeFile(join(respaldos, nombre), JSON.stringify(datos()), 'utf8');
  }
  const copia = createCopiaLocal({ carpeta: dir, ahora: () => HOY });
  await copia.guardar(datos());
  assert.deepEqual((await readdir(respaldos)).sort(), ['2026-11-15.json', '2026-12-01.json', '2026-12-15.json', 'notas.txt']);
});

test('guardados seguidos no se pisan', async (t) => {
  const dir = await carpeta(t);
  const copia = createCopiaLocal({ carpeta: dir, ahora: () => HOY });
  await Promise.all([copia.guardar(datos('A')), copia.guardar(datos('B')), copia.guardar(datos('C'))]);
  assert.equal((await copia.leer()).datos.proyectos[0].nombre, 'C');
});

test('la copia solo se abre para el servidor del que vino', async () => {
  const carpeta = await mkdtemp(join(tmpdir(), 'at-copia-origen-'));
  const copia = createCopiaLocal({ carpeta });
  await copia.guardar({ ...datos('De A') }, 'https://a.ejemplo.dev');
  assert.equal((await copia.leer('https://a.ejemplo.dev')).datos.proyectos[0].nombre, 'De A');
  assert.equal(await copia.leer('https://b.ejemplo.dev'), null, 'otro servidor no ve la copia de A');
});
