import readExcelFile from 'read-excel-file/browser';
import { MAX_SCHEDULE_FILE_BYTES } from './schedule-import.js';

export function validarArchivoCronograma(file) {
  if (!file || typeof file !== 'object') throw new TypeError('Selecciona un archivo Excel.');
  if (!/\.xlsx$/i.test(file.name ?? '')) {
    throw new TypeError('Solo se pueden importar cronogramas de Excel (.xlsx). Si tienes el cronograma como imagen, registra las actividades a mano.');
  }
  if (!Number.isFinite(file.size) || file.size <= 0) throw new TypeError('El archivo está vacío. Elige el Excel que tiene el cronograma.');
  if (file.size > MAX_SCHEDULE_FILE_BYTES) {
    throw new RangeError('El archivo pesa más de 8 MB. Quita hojas o imágenes que no uses e inténtalo de nuevo.');
  }
  return true;
}

export const MENSAJE_LIBRO_ILEGIBLE = 'No se pudo leer el archivo como un libro de Excel. Ábrelo en Excel y guárdalo de nuevo como .xlsx.';

// La librería de lectura falla con mensajes internos («readFiles(...).then is
// not a function») cuando al libro le faltan partes que Excel siempre guarda
// (estilos, textos compartidos). La persona recibe qué hacer, no el error.
export async function leerArchivoCronograma(file, leer = readExcelFile) {
  validarArchivoCronograma(file);
  try {
    return await leer(file, { trim: true });
  } catch (causa) {
    throw new Error(MENSAJE_LIBRO_ILEGIBLE, { cause: causa });
  }
}
