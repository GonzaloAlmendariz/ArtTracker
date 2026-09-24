import readExcelFile from 'read-excel-file/browser';
import { MAX_SCHEDULE_FILE_BYTES } from './schedule-import.js';

export function validarArchivoCronograma(file) {
  if (!file || typeof file !== 'object') throw new TypeError('Selecciona un archivo Excel.');
  if (!/\.xlsx$/i.test(file.name ?? '')) {
    throw new TypeError('Rumbo admite cronogramas Excel .xlsx. Las imágenes se registran manualmente.');
  }
  if (!Number.isFinite(file.size) || file.size <= 0) throw new TypeError('El archivo está vacío.');
  if (file.size > MAX_SCHEDULE_FILE_BYTES) {
    throw new RangeError('El cronograma supera el límite seguro de 8 MB.');
  }
  return true;
}

export async function leerArchivoCronograma(file) {
  validarArchivoCronograma(file);
  return readExcelFile(file, { trim: true });
}
