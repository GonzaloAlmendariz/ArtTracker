// Cada entregable sabe en qué carpeta va y cada versión enviada guarda su
// archivo de Drive (tanda 5). Puro: lo usan los mutadores, el Worker y la app.
//
// entregable.carpeta: número de la carpeta del mapa (drive-mapa.js), 0 a 99.
// ronda.archivo: { id, nombre, carpeta, modificado, enlace }
//   El archivo que se envió en esa ronda: su id de Drive, su nombre, el número
//   de su carpeta, la fecha de su último cambio al enviarse y su enlace.
//   Si después Drive dice que el archivo cambió, la app avisa: la versión que
//   se revisa ya no es la que se envió.
// Nada de nombres fijos: las carpetas y los archivos vienen de Drive.
import { carpetaIdDeUrl } from './drive-mapa.js';

const ID_DRIVE = /^[\w-]{10,200}$/;
const texto = (v, max) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
const instante = (v) => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? v : null);
const lista = (v) => (Array.isArray(v) ? v : []);

// Número de carpeta válido o null.
export function normalizarCarpeta(valor) {
  if (valor === null || valor === undefined || valor === '') return null;
  const n = Number(valor);
  return Number.isInteger(n) && n >= 0 && n <= 99 ? n : null;
}

// Enlace https de Drive o de Docs, o null (nunca otra cosa en un enlace de archivo).
export function enlaceDrive(valor) {
  const t = texto(valor, 500);
  if (!t) return null;
  let url;
  try { url = new URL(t); } catch { return null; }
  if (url.protocol !== 'https:') return null;
  return /(^|\.)(drive|docs)\.google\.com$/.test(url.hostname) ? url.toString() : null;
}

// Enlace https cualquiera (lo que vive fuera de Drive: un formulario, una hoja,
// la herramienta de campo). null si no es https.
export function enlaceExterno(valor) {
  const t = texto(valor, 500);
  if (!t) return null;
  let url;
  try { url = new URL(t); } catch { return null; }
  return url.protocol === 'https:' ? url.toString() : null;
}

export function normalizarArchivo(archivo) {
  if (!archivo || typeof archivo !== 'object') return null;
  const id = typeof archivo.id === 'string' && ID_DRIVE.test(archivo.id) ? archivo.id : null;
  const modificado = instante(archivo.modificado);
  if (!id || !modificado) return null;
  const nombre = texto(archivo.nombre, 200);
  const carpeta = normalizarCarpeta(archivo.carpeta);
  const enlace = enlaceDrive(archivo.enlace);
  return {
    id,
    ...(nombre ? { nombre } : {}),
    ...(carpeta != null ? { carpeta } : {}),
    modificado,
    ...(enlace ? { enlace } : {}),
  };
}

// El archivo de una lectura de Drive (servicios/web/src/drive.js), con el
// número de su carpeta, listo para guardarlo en la ronda que se envía.
export function archivoDeLectura(lectura, archivoId) {
  for (const carpeta of lista(lectura?.carpetas)) {
    const hallado = lista(carpeta.archivos).find((a) => a?.id === archivoId);
    if (hallado) return normalizarArchivo({ ...hallado, carpeta: carpeta.numero });
  }
  const suelto = lista(lectura?.fueraDelMapa).find((a) => a?.id === archivoId);
  return suelto ? normalizarArchivo({ ...suelto, carpeta: null }) : null;
}

// Archivos de la lectura para elegir al enviar: primero los de la carpeta
// del entregable, después el resto del mapa; sin carpetas.
export function archivosParaEnviar(lectura, { carpeta = null } = {}) {
  const propia = normalizarCarpeta(carpeta);
  const todos = [];
  for (const c of lista(lectura?.carpetas)) {
    for (const a of lista(c.archivos)) {
      if (a?.tipo === 'application/vnd.google-apps.folder') continue;
      const archivo = normalizarArchivo({ ...a, carpeta: c.numero });
      if (archivo) todos.push({ ...archivo, ruta: lista(a.ruta), deSuCarpeta: propia != null && c.numero === propia });
    }
  }
  return todos.sort((a, b) => Number(b.deSuCarpeta) - Number(a.deSuCarpeta)
    || String(b.modificado).localeCompare(String(a.modificado)));
}

const indiceDeArchivos = (lectura) => {
  const porId = new Map();
  for (const c of lista(lectura?.carpetas)) for (const a of lista(c.archivos)) if (a?.id) porId.set(a.id, { ...a, carpeta: c.numero });
  for (const a of lista(lectura?.fueraDelMapa)) if (a?.id && !porId.has(a.id)) porId.set(a.id, { ...a, carpeta: null });
  return porId;
};

// ¿El archivo enviado en esta ronda cambió después? Compara con la lectura
// de Drive. null si la ronda no tiene archivo o la lectura no sirve para
// decirlo (incompleta y sin el archivo).
// { estado: 'igual' | 'cambio' | 'falta', modificadoAhora?, carpetaAhora? }
export function estadoDelArchivo(ronda, lectura) {
  const archivo = normalizarArchivo(ronda?.archivo);
  if (!archivo || !lectura) return null;
  const actual = indiceDeArchivos(lectura).get(archivo.id);
  if (!actual) return lectura.incompleto ? null : { estado: 'falta' };
  const ahora = instante(actual.modificado);
  const cambio = ahora && Date.parse(ahora) > Date.parse(archivo.modificado);
  return {
    estado: cambio ? 'cambio' : 'igual',
    ...(ahora ? { modificadoAhora: ahora } : {}),
    carpetaAhora: actual.carpeta ?? null,
  };
}

// Avisos de un proyecto: por cada entregable, su última ronda con archivo.
// [{ entregableId, ronda, archivo, estado, texto }]
export function avisosDeArchivos(proyecto, lectura) {
  if (!lectura || (lectura.raizId && carpetaIdDeUrl(proyecto?.driveUrl) !== lectura.raizId)) return [];
  const avisos = [];
  for (const entregable of lista(proyecto?.entregables)) {
    const ronda = [...lista(entregable.rondas)].reverse().find((r) => r?.archivo);
    const lectura1 = ronda ? estadoDelArchivo(ronda, lectura) : null;
    if (!lectura1 || lectura1.estado === 'igual') continue;
    const nombre = ronda.archivo.nombre || 'el archivo enviado';
    avisos.push({
      entregableId: entregable.id,
      ronda: ronda.n ?? null,
      archivo: ronda.archivo,
      ...lectura1,
      texto: lectura1.estado === 'cambio'
        ? `"${nombre}" cambió después de enviarse`
        : `"${nombre}" ya no está en la carpeta del proyecto`,
    });
  }
  return avisos;
}

// Carpeta de un entregable: la suya o, si no tiene, la de la actividad que lo
// produce (macro o micro con `carpeta`, p. ej. de una plantilla de ciclo).
export function carpetaDeEntregable(data, entregable) {
  const propia = normalizarCarpeta(entregable?.carpeta);
  if (propia != null) return propia;
  const micro = entregable?.microId ? lista(data?.micros).find((m) => m.id === entregable.microId) : null;
  const macroId = micro?.macroId ?? entregable?.macroId;
  const macro = macroId ? lista(data?.macros).find((m) => m.id === macroId) : null;
  return normalizarCarpeta(micro?.carpeta) ?? normalizarCarpeta(macro?.carpeta);
}

// La última versión enviada de un entregable: { n, enviadoEn, archivo? } o null.
export function versionVigente(entregable) {
  const rondas = lista(entregable?.rondas).filter((r) => r && instante(r.enviadoEn));
  if (!rondas.length) return null;
  const ultima = rondas.at(-1);
  const archivo = normalizarArchivo(ultima.archivo);
  return { n: ultima.n ?? rondas.length, enviadoEn: ultima.enviadoEn, ...(archivo ? { archivo } : {}) };
}
