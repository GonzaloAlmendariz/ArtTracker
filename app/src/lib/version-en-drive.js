// ¿La versión aprobada ya está en Drive? (dueño, 21 dic 2026: «debería haber
// alguna conexión o validación de que la versión final … la aprobada vaya al
// Drive; normalmente lo subo yo»). Puro: compara los archivos de la versión
// con visto bueno con una lectura de la carpeta del proyecto
// (servicios/web/src/drive.js). No sube nada: solo lee nombres y fechas.
//
// Un archivo cuenta como subido si en la carpeta hay uno con el mismo nombre
// (sin distinguir mayúsculas ni tildes) o, si se le cambió el nombre, uno con
// la misma extensión puesto o cambiado después del visto bueno.
import { carpetaDeEntregable, normalizarArchivo } from './drive-versiones.js';
import { normalizarAdjuntos, extensionDe } from './adjuntos.js';

const lista = (v) => (Array.isArray(v) ? v : []);
const CARPETA = 'application/vnd.google-apps.folder';

export const claveDeNombre = (nombre) => String(nombre ?? '')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLocaleLowerCase('es').replace(/\s+/g, ' ').trim();

// La versión con visto bueno de un producto aprobado o entregado, o null.
export function versionAprobada(entregable) {
  if (entregable?.estado !== 'aprobado' && entregable?.estado !== 'entregado') return null;
  const rondas = lista(entregable.rondas);
  return [...rondas].reverse().find((r) => r?.resultado === 'visto_bueno') ?? null;
}

// Todos los archivos de la lectura, con su carpeta y ruta.
function archivosDeLectura(lectura) {
  const todos = [];
  for (const c of lista(lectura?.carpetas)) {
    for (const a of lista(c.archivos)) if (a?.tipo !== CARPETA) todos.push({ ...a, carpeta: c.numero });
  }
  for (const a of lista(lectura?.fueraDelMapa)) if (a?.tipo !== CARPETA) todos.push({ ...a, carpeta: null });
  return todos;
}

// Estado en Drive de la versión aprobada:
// { ronda, archivos: [{ nombre, enDrive: { nombre, enlace, ruta, carpeta } | null, renombrado }],
//   faltan, completo, sinLectura, incompleto } o null si no hay nada que comprobar.
export function estadoEnDrive(entregable, lectura, { data = null } = {}) {
  const ronda = versionAprobada(entregable);
  if (!ronda) return null;
  const adjuntos = normalizarAdjuntos(ronda.adjuntos);
  const enviadoDeDrive = normalizarArchivo(ronda.archivo);
  if (!adjuntos.length && !enviadoDeDrive) return null;

  const disponibles = archivosDeLectura(lectura);
  const usados = new Set();
  const propia = data ? carpetaDeEntregable(data, entregable) : null;
  const aprobadoEn = Date.parse(ronda.cerradaEn ?? '') || 0;
  const tomar = (a) => { usados.add(a.id); return { nombre: a.nombre, enlace: a.enlace ?? null, ruta: lista(a.ruta), carpeta: a.carpeta ?? null }; };
  // Preferir lo que está en la carpeta del producto.
  const orden = (a, b) => Number(b.carpeta === propia) - Number(a.carpeta === propia)
    || String(b.modificado ?? '').localeCompare(String(a.modificado ?? ''));

  const archivos = adjuntos.map((adj) => {
    const clave = claveDeNombre(adj.nombre);
    const igual = disponibles.filter((a) => !usados.has(a.id) && claveDeNombre(a.nombre) === clave).sort(orden)[0];
    return { nombre: adj.nombre, enDrive: igual ? tomar(igual) : null, renombrado: false, ext: extensionDe(adj.nombre) };
  });
  // Segunda pasada: los que se subieron con otro nombre.
  for (const fila of archivos) {
    if (fila.enDrive || !fila.ext || !aprobadoEn) continue;
    const otro = disponibles
      .filter((a) => !usados.has(a.id) && extensionDe(a.nombre) === fila.ext && Date.parse(a.modificado ?? '') >= aprobadoEn)
      .sort(orden)[0];
    if (otro) { fila.enDrive = tomar(otro); fila.renombrado = true; }
  }
  const salida = archivos.map(({ ext: _ext, ...resto }) => resto);
  if (enviadoDeDrive) {
    const sigue = disponibles.find((a) => a.id === enviadoDeDrive.id);
    salida.push({
      nombre: enviadoDeDrive.nombre ?? 'Archivo de Drive',
      enDrive: sigue ? { nombre: sigue.nombre, enlace: sigue.enlace ?? enviadoDeDrive.enlace ?? null, ruta: lista(sigue.ruta), carpeta: sigue.carpeta } : (lectura ? null : { nombre: enviadoDeDrive.nombre, enlace: enviadoDeDrive.enlace ?? null, ruta: [], carpeta: enviadoDeDrive.carpeta ?? null }),
      renombrado: false,
    });
  }
  const faltan = salida.filter((f) => !f.enDrive).length;
  return {
    ronda,
    archivos: salida,
    faltan,
    completo: Boolean(lectura) && faltan === 0,
    sinLectura: !lectura,
    incompleto: Boolean(lectura?.incompleto),
  };
}
