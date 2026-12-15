// Copia local de lectura y respaldos diarios de la app de escritorio cuando
// usa el servidor como única fuente.
//
// - Copia: cada vez que el servidor confirma datos (carga, guardado, fusión,
//   refresco) la interfaz los manda aquí y se escriben en
//   <carpeta>/servidor-copia.json, con la hora en servidor-copia.hora.json. Sin
//   conexión, la app abre esa copia en modo solo lectura.
// - Respaldos: la primera copia de cada día (hora de Lima) se guarda también
//   en <carpeta>/respaldos-servidor/AAAA-MM-DD.json; los de más de 30 días se
//   borran solos.
const { mkdir, readFile, readdir, stat, unlink, writeFile } = require('node:fs/promises');
const { join } = require('node:path');
const { limaDay, readValid, writeDataAtomic } = require('./persistence.cjs');

const DIAS_RESPALDO = 30;
const NOMBRE_RESPALDO = /^(\d{4}-\d{2}-\d{2})\.json$/;
const DIA_MS = 24 * 60 * 60 * 1000;

function createCopiaLocal({ carpeta, ahora = () => Date.now(), diasRespaldo = DIAS_RESPALDO }) {
  const copiaPath = join(carpeta, 'servidor-copia.json');
  const horaPath = join(carpeta, 'servidor-copia.hora.json');
  const respaldosDir = join(carpeta, 'respaldos-servidor');
  let cola = Promise.resolve();
  const enCola = (fn) => {
    cola = cola.catch(() => {}).then(fn);
    return cola;
  };

  // Borra los respaldos diarios de más de `diasRespaldo` días. Solo toca
  // archivos con nombre de fecha.
  async function rotar(nowMs = ahora()) {
    const limite = limaDay(nowMs - diasRespaldo * DIA_MS);
    let nombres = [];
    try { nombres = await readdir(respaldosDir); } catch (error) { if (error?.code !== 'ENOENT') throw error; }
    const borrados = [];
    for (const nombre of nombres) {
      const dia = NOMBRE_RESPALDO.exec(nombre)?.[1];
      if (!dia || dia >= limite) continue;
      // eslint-disable-next-line no-await-in-loop
      await unlink(join(respaldosDir, nombre)).catch(() => {});
      borrados.push(nombre);
    }
    return borrados;
  }

  // Un respaldo por día: si el de hoy ya existe, no se toca.
  async function respaldoDiario(datos, nowMs = ahora()) {
    const destino = join(respaldosDir, `${limaDay(nowMs)}.json`);
    let creado = false;
    try {
      await stat(destino);
    } catch (error) {
      if (error?.code !== 'ENOENT') throw error;
      await mkdir(respaldosDir, { recursive: true });
      await writeDataAtomic(destino, datos, { nowMs, historial: false });
      creado = true;
    }
    await rotar(nowMs);
    return creado;
  }

  return {
    copiaPath,
    respaldosDir,
    // Guarda la copia y, si es la primera del día, el respaldo diario.
    // Devuelve la hora de la sincronización (ISO).
    guardar(datos) {
      return enCola(async () => {
        const nowMs = ahora();
        await writeDataAtomic(copiaPath, datos, { nowMs, historial: false });
        const sincronizado = new Date(nowMs).toISOString();
        await writeFile(horaPath, `${JSON.stringify({ sincronizado })}\n`, { encoding: 'utf8', mode: 0o600 });
        await respaldoDiario(datos, nowMs);
        return sincronizado;
      });
    },
    // { datos, sincronizado } o null si no hay copia válida.
    async leer() {
      try {
        const datos = await readValid(copiaPath);
        let sincronizado = null;
        try {
          sincronizado = JSON.parse(await readFile(horaPath, 'utf8'))?.sincronizado ?? null;
        } catch {
          sincronizado = (await stat(copiaPath)).mtime.toISOString();
        }
        return { datos, sincronizado };
      } catch {
        return null;
      }
    },
    respaldoDiario: (datos, nowMs) => enCola(() => respaldoDiario(datos, nowMs)),
    rotar: (nowMs) => enCola(() => rotar(nowMs)),
  };
}

module.exports = { createCopiaLocal, DIAS_RESPALDO };
