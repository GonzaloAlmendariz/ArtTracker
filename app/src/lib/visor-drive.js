// Visor de la versión de un entregable (versión 2): el Word o el PDF que se
// envió, abierto dentro de la app con la vista previa de Google Drive, junto
// a sus comentarios. Google decide quién lo ve: hace falta tener Google
// abierto en ese navegador con una cuenta que tenga acceso al archivo. Si no,
// el visor ofrece abrirlo en Drive. Puro: solo arma direcciones.
import { normalizarArchivo } from './drive-versiones.js';

const ID_DRIVE = /^[\w-]{10,200}$/;
const DOCS = /^https:\/\/docs\.google\.com\/(document|spreadsheets|presentation)\/d\/([\w-]{10,200})/;

// La dirección de la vista previa de un archivo, o null si no se puede armar.
// Los documentos de Google usan la de Docs; el resto (Word, PDF), la de Drive.
export function urlVistaPrevia(archivo) {
  if (!archivo || typeof archivo !== 'object') return null;
  const deDocs = typeof archivo.enlace === 'string' ? archivo.enlace.match(DOCS) : null;
  if (deDocs) return `https://docs.google.com/${deDocs[1]}/d/${deDocs[2]}/preview`;
  const id = typeof archivo.id === 'string' && ID_DRIVE.test(archivo.id) ? archivo.id : null;
  return id ? `https://drive.google.com/file/d/${id}/preview` : null;
}

// Dónde abrir el archivo fuera de la app: su enlace o, si no lo trae, Drive.
export function urlAbrirEnDrive(archivo) {
  const limpio = normalizarArchivo(archivo);
  if (limpio?.enlace) return limpio.enlace;
  const id = typeof archivo?.id === 'string' && ID_DRIVE.test(archivo.id) ? archivo.id : null;
  return id ? `https://drive.google.com/file/d/${id}/view` : null;
}

// Qué clase de archivo es, por su nombre, para decirlo en palabras.
export function claseDeArchivo(nombre) {
  const ext = String(nombre ?? '').toLowerCase().match(/\.([a-z0-9]{2,5})$/)?.[1] ?? '';
  if (ext === 'pdf') return 'PDF';
  if (['doc', 'docx', 'odt', 'rtf'].includes(ext)) return 'Word';
  if (['xls', 'xlsx', 'csv', 'ods'].includes(ext)) return 'Excel';
  if (['ppt', 'pptx', 'odp'].includes(ext)) return 'PowerPoint';
  return null;
}
