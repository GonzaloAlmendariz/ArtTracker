const { copyFile, mkdir, open, readFile, readdir, rename, stat, unlink } = require('node:fs/promises');
const { constants } = require('node:fs');
const { dirname, join } = require('node:path');

const MAX_DATA_BYTES = 25 * 1024 * 1024;
const MAX_HISTORY_FILES = 14;
const MAX_RESTORE_POINTS = 5;
const ARRAY_KEYS = ['responsables', 'proyectos', 'macros', 'micros', 'bitacora'];
const DAILY_SNAPSHOT_RE = /^\d{4}-\d{2}-\d{2}\.json$/;
const RESTORE_POINT_RE = /^pre-restore-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z\.json$/;
const PROJECT_FINAL_STATES = new Set(['finalizado', 'cerrado']);

function validateData(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new TypeError('El archivo no contiene un estado válido de ArtTracker.');
  }
  for (const key of ARRAY_KEYS) {
    if (!Array.isArray(data[key])) throw new TypeError(`Falta la colección "${key}".`);
  }
  if (data.eventos !== undefined && !Array.isArray(data.eventos)) {
    throw new TypeError('La colección "eventos" no es válida.');
  }
  for (const proyecto of data.proyectos) {
    if (!proyecto || typeof proyecto !== 'object' || !proyecto.id || !proyecto.nombre) {
      throw new TypeError('Existe un proyecto sin identificador o nombre.');
    }
  }
  for (const responsable of data.responsables) {
    if (!responsable || typeof responsable !== 'object' || !responsable.id || !responsable.nombre) {
      throw new TypeError('Existe un responsable sin identificador o nombre.');
    }
  }
  return data;
}

function serializeData(data) {
  validateData(data);
  const json = JSON.stringify(data, null, 2);
  if (Buffer.byteLength(json, 'utf8') > MAX_DATA_BYTES) {
    throw new RangeError('El archivo de ArtTracker supera el límite seguro de 25 MB.');
  }
  return `${json}\n`;
}

async function readValid(path) {
  const raw = await readFile(path, 'utf8');
  if (Buffer.byteLength(raw, 'utf8') > MAX_DATA_BYTES) throw new RangeError('El archivo de ArtTracker es demasiado grande.');
  return validateData(JSON.parse(raw));
}

async function readDataFile(primaryPath) {
  try {
    return await readValid(primaryPath);
  } catch (primaryError) {
    try {
      return await readValid(`${primaryPath}.bak`);
    } catch {
      const historyDir = `${primaryPath}.history`;
      try {
        const snapshots = (await readdir(historyDir))
          .filter((name) => DAILY_SNAPSHOT_RE.test(name))
          .sort().reverse();
        for (const name of snapshots) {
          try {
            return await readValid(join(historyDir, name));
          } catch {
            // Continúa hasta el corte histórico válido más reciente.
          }
        }
      } catch {
        // El historial es opcional durante primeras ejecuciones.
      }
      if (primaryError?.code === 'ENOENT') return null;
      throw primaryError;
    }
  }
}

function limaDay(nowMs) {
  return new Date(nowMs - 5 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

async function snapshotPrevious(primaryPath, nowMs) {
  const historyDir = `${primaryPath}.history`;
  await mkdir(historyDir, { recursive: true });
  const snapshotPath = join(historyDir, `${limaDay(nowMs)}.json`);
  await copyFile(primaryPath, snapshotPath, constants.COPYFILE_EXCL).catch((error) => {
    if (error?.code !== 'EEXIST') throw error;
  });
  const snapshots = (await readdir(historyDir))
    .filter((name) => DAILY_SNAPSHOT_RE.test(name))
    .sort();
  for (const name of snapshots.slice(0, Math.max(0, snapshots.length - MAX_HISTORY_FILES))) {
    await unlink(join(historyDir, name)).catch(() => {});
  }
}

function backupDescriptor(data, { id, kind, createdAt, bytes }) {
  const operationalProjects = data.proyectos.filter((project) => !PROJECT_FINAL_STATES.has(project.estado)).length;
  return {
    id,
    kind,
    createdAt,
    bytes,
    version: Number(data.version) || 1,
    projects: data.proyectos.length,
    operationalProjects,
    // Alias conservado para el frontend de respaldos anterior al ciclo de cuatro estados.
    activeProjects: operationalProjects,
    people: data.responsables.length,
    events: data.eventos?.length ?? 0,
    logEntries: data.bitacora.length,
  };
}

async function inspectBackup(path, descriptor) {
  try {
    const [data, fileStat] = await Promise.all([readValid(path), stat(path)]);
    return backupDescriptor(data, {
      ...descriptor,
      createdAt: descriptor.createdAt ?? fileStat.mtime.toISOString(),
      bytes: fileStat.size,
    });
  } catch {
    // Un archivo corrupto nunca se ofrece como opción de restauración.
    return null;
  }
}

async function listBackupSnapshots(primaryPath) {
  const historyDir = `${primaryPath}.history`;
  const result = [];
  const automatic = await inspectBackup(`${primaryPath}.bak`, {
    id: 'automatic',
    kind: 'automatic',
  });
  if (automatic) result.push(automatic);

  let names = [];
  try {
    names = await readdir(historyDir);
  } catch (error) {
    if (error?.code !== 'ENOENT') throw error;
  }
  const candidates = names
    .filter((name) => DAILY_SNAPSHOT_RE.test(name) || RESTORE_POINT_RE.test(name))
    .sort()
    .reverse();
  for (const name of candidates) {
    const daily = DAILY_SNAPSHOT_RE.test(name);
    const inspected = await inspectBackup(join(historyDir, name), {
      id: daily ? `daily:${name.slice(0, 10)}` : `restore:${name}`,
      kind: daily ? 'daily' : 'pre-restore',
      createdAt: daily ? `${name.slice(0, 10)}T12:00:00.000-05:00` : undefined,
    });
    if (inspected) result.push(inspected);
  }
  return result.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function pathForBackupId(primaryPath, id) {
  if (id === 'automatic') return `${primaryPath}.bak`;
  if (typeof id !== 'string') throw new TypeError('El identificador del respaldo no es válido.');
  if (id.startsWith('daily:')) {
    const day = id.slice(6);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new TypeError('El identificador del respaldo no es válido.');
    return join(`${primaryPath}.history`, `${day}.json`);
  }
  if (id.startsWith('restore:')) {
    const name = id.slice(8);
    if (!RESTORE_POINT_RE.test(name)) throw new TypeError('El identificador del respaldo no es válido.');
    return join(`${primaryPath}.history`, name);
  }
  throw new TypeError('El identificador del respaldo no es válido.');
}

async function createRestorePoint(primaryPath, nowMs) {
  await readValid(primaryPath);
  const historyDir = `${primaryPath}.history`;
  await mkdir(historyDir, { recursive: true });
  const stamp = new Date(nowMs).toISOString().replace(/:/g, '-').replace('.', '-');
  const restorePath = join(historyDir, `pre-restore-${stamp}.json`);
  await copyFile(primaryPath, restorePath, constants.COPYFILE_EXCL);
  const restorePoints = (await readdir(historyDir)).filter((name) => RESTORE_POINT_RE.test(name)).sort();
  for (const name of restorePoints.slice(0, Math.max(0, restorePoints.length - MAX_RESTORE_POINTS))) {
    await unlink(join(historyDir, name)).catch(() => {});
  }
}

async function restoreBackupSnapshot(primaryPath, id, { nowMs = Date.now() } = {}) {
  // Lee y valida primero: un corte corrupto no debe alterar el estado actual.
  const restored = await readValid(pathForBackupId(primaryPath, id));
  await createRestorePoint(primaryPath, nowMs);
  await writeDataAtomic(primaryPath, restored, { nowMs });
  return restored;
}

async function syncDirectory(dir) {
  let handle;
  try {
    handle = await open(dir, 'r');
    await handle.sync();
  } catch {
    // Algunos sistemas (notablemente Windows) no permiten fsync de carpeta.
  } finally {
    await handle?.close().catch(() => {});
  }
}

// `historial: false`: solo la escritura atómica, sin .bak ni cortes diarios
// (la copia local del servidor y los respaldos diarios llevan los suyos).
async function writeDataAtomic(primaryPath, data, { nowMs = Date.now(), historial = true } = {}) {
  const json = serializeData(data);
  const dir = dirname(primaryPath);
  await mkdir(dir, { recursive: true });
  const tmpPath = `${primaryPath}.${process.pid}.${Date.now()}.tmp`;
  let handle;
  try {
    handle = await open(tmpPath, 'wx', 0o600);
    await handle.writeFile(json, 'utf8');
    await handle.sync();
    await handle.close();
    handle = null;

    // Solo respalda un archivo previo que siga siendo JSON válido.
    if (historial) {
      try {
        await readValid(primaryPath);
        await copyFile(primaryPath, `${primaryPath}.bak`);
        await snapshotPrevious(primaryPath, nowMs);
      } catch {
        // Primera escritura o archivo previo corrupto: no reemplaza el respaldo.
      }
    }

    try {
      await rename(tmpPath, primaryPath);
    } catch (error) {
      if (!['EEXIST', 'EPERM'].includes(error?.code)) throw error;
      // Fallback de Windows. El respaldo permite recuperar si el proceso cae
      // en la pequeña ventana entre unlink y rename.
      await unlink(primaryPath).catch((e) => { if (e?.code !== 'ENOENT') throw e; });
      await rename(tmpPath, primaryPath);
    }
    await syncDirectory(dir);
    return true;
  } finally {
    await handle?.close().catch(() => {});
    await unlink(tmpPath).catch(() => {});
  }
}

module.exports = {
  MAX_DATA_BYTES,
  MAX_HISTORY_FILES,
  MAX_RESTORE_POINTS,
  limaDay,
  listBackupSnapshots,
  readDataFile,
  readValid,
  restoreBackupSnapshot,
  serializeData,
  validateData,
  writeDataAtomic,
};
