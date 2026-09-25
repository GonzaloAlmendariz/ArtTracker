const test = require('node:test');
const assert = require('node:assert/strict');
const { mkdtemp, readdir, rm, writeFile } = require('node:fs/promises');
const { join } = require('node:path');
const { tmpdir } = require('node:os');
const {
  MAX_HISTORY_FILES,
  listBackupSnapshots,
  readDataFile,
  restoreBackupSnapshot,
  serializeData,
  writeDataAtomic,
} = require('./persistence.cjs');

const estado = (nombre = 'Proyecto', estadosProyecto = [undefined]) => ({
  version: 2,
  responsables: [{ id: 'r-1', nombre: 'Responsable' }],
  proyectos: estadosProyecto.map((estadoProyecto, indice) => ({
    id: `p-${indice + 1}`,
    nombre: indice === 0 ? nombre : `${nombre} ${indice + 1}`,
    ...(estadoProyecto ? { estado: estadoProyecto } : {}),
  })),
  macros: [], micros: [], bitacora: [], eventos: [],
});

test('valida la forma mínima antes de serializar', () => {
  assert.throws(() => serializeData({ proyectos: [] }), /responsables/);
  assert.match(serializeData(estado()), /"version": 2/);
});

test('escribe, reemplaza y recupera el último respaldo válido', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'arttracker-persistence-'));
  const path = join(dir, 'arttracker-data.json');
  try {
    await writeDataAtomic(path, estado('Primero'));
    assert.equal((await readDataFile(path)).proyectos[0].nombre, 'Primero');

    await writeDataAtomic(path, estado('Segundo'));
    assert.equal((await readDataFile(path)).proyectos[0].nombre, 'Segundo');

    await writeFile(path, '{corrupto', 'utf8');
    assert.equal((await readDataFile(path)).proyectos[0].nombre, 'Primero');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('conserva cortes diarios rotativos y recupera el histórico válido más reciente', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'arttracker-history-'));
  const path = join(dir, 'arttracker-data.json');
  const day = (n) => Date.parse(`2026-07-${String(n).padStart(2, '0')}T14:00:00.000Z`);
  try {
    await writeDataAtomic(path, estado('Base'), { nowMs: day(1) });
    await writeDataAtomic(path, estado('Día 1'), { nowMs: day(1) });
    await writeDataAtomic(path, estado('Día 2'), { nowMs: day(2) });

    const historyDir = `${path}.history`;
    assert.deepEqual(await readdir(historyDir), ['2026-07-01.json', '2026-07-02.json']);

    await writeFile(path, '{corrupto', 'utf8');
    await writeFile(`${path}.bak`, '{también corrupto', 'utf8');
    assert.equal((await readDataFile(path)).proyectos[0].nombre, 'Día 1');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('limita el historial sin borrar respaldos ajenos', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'arttracker-retention-'));
  const path = join(dir, 'arttracker-data.json');
  try {
    await writeDataAtomic(path, estado('Base'), { nowMs: Date.parse('2026-06-30T14:00:00Z') });
    for (let day = 1; day <= MAX_HISTORY_FILES + 2; day += 1) {
      await writeDataAtomic(path, estado(`Día ${day}`), {
        nowMs: Date.parse(`2026-07-${String(day).padStart(2, '0')}T14:00:00Z`),
      });
    }
    await writeFile(`${path}.history/notas.txt`, 'preservar', 'utf8');
    const names = await readdir(`${path}.history`);
    assert.equal(names.filter((name) => name.endsWith('.json')).length, MAX_HISTORY_FILES);
    assert.ok(names.includes('notas.txt'));
    assert.ok(!names.includes('2026-07-01.json'));
    assert.ok(names.includes(`2026-07-${MAX_HISTORY_FILES + 2}.json`));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('lista únicamente cortes válidos con métricas operativas', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'arttracker-backup-list-'));
  const path = join(dir, 'arttracker-data.json');
  const estadosProyecto = [
    'iniciado', 'planificacion', 'ejecucion', 'finalizado',
    'planificado', 'activo', 'pausado', 'cerrado',
  ];
  try {
    await writeDataAtomic(path, estado('Base', estadosProyecto), { nowMs: Date.parse('2026-07-01T14:00:00Z') });
    await writeDataAtomic(path, estado('Actual', estadosProyecto), { nowMs: Date.parse('2026-07-02T14:00:00Z') });
    await writeFile(`${path}.history/2026-07-03.json`, '{corrupto', 'utf8');
    await writeFile(`${path}.history/notas.txt`, '{}', 'utf8');

    const snapshots = await listBackupSnapshots(path);
    assert.deepEqual(new Set(snapshots.map((item) => item.id)), new Set(['automatic', 'daily:2026-07-02']));
    assert.ok(snapshots.every((item) => item.projects === 8 && item.people === 1));
    assert.ok(snapshots.every((item) => item.operationalProjects === 6 && item.activeProjects === 6));
    assert.ok(snapshots.every((item) => Number.isFinite(item.bytes) && item.bytes > 0));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('restaura un corte y preserva el estado reemplazado como punto reversible', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'arttracker-restore-'));
  const path = join(dir, 'arttracker-data.json');
  try {
    await writeDataAtomic(path, estado('Base'), { nowMs: Date.parse('2026-07-01T14:00:00Z') });
    await writeDataAtomic(path, estado('Día 1'), { nowMs: Date.parse('2026-07-01T15:00:00Z') });
    await writeDataAtomic(path, estado('Actual'), { nowMs: Date.parse('2026-07-02T15:00:00Z') });

    await restoreBackupSnapshot(path, 'daily:2026-07-01', {
      nowMs: Date.parse('2026-07-03T16:17:18.123Z'),
    });
    assert.equal((await readDataFile(path)).proyectos[0].nombre, 'Base');

    const snapshots = await listBackupSnapshots(path);
    const reversible = snapshots.find((item) => item.kind === 'pre-restore');
    assert.ok(reversible);
    await restoreBackupSnapshot(path, reversible.id, {
      nowMs: Date.parse('2026-07-04T16:17:18.123Z'),
    });
    assert.equal((await readDataFile(path)).proyectos[0].nombre, 'Actual');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('rechaza identificadores de respaldo manipulados sin alterar los datos', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'arttracker-restore-safe-'));
  const path = join(dir, 'arttracker-data.json');
  try {
    await writeDataAtomic(path, estado('Intacto'));
    await assert.rejects(() => restoreBackupSnapshot(path, 'daily:../../secreto'), /identificador/);
    await assert.rejects(() => restoreBackupSnapshot(path, 'restore:../arttracker-data.json'), /identificador/);
    assert.equal((await readDataFile(path)).proyectos[0].nombre, 'Intacto');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
