// Subida de archivos en la demo ?demo=equipo (sin servidor): el archivo queda
// en memoria del navegador y su descarga es un enlace blob:, para revisar la
// pantalla de «Enviar versión» sin tocar datos reales.
import { MAX_BYTES_ADJUNTO, nombreDeAdjunto, tamanoLegible } from './adjuntos.js';

const enMemoria = new Map();

export async function subirArchivoDemo(archivo) {
  await new Promise((r) => { setTimeout(r, 350); });
  const nombre = nombreDeAdjunto(archivo?.name);
  if (!nombre) return { ok: false, codigo: 'invalida', error: 'Falta el nombre del archivo.' };
  if (archivo.size > MAX_BYTES_ADJUNTO) {
    return { ok: false, codigo: 'muy_grande', error: `«${nombre}» pesa más de ${tamanoLegible(MAX_BYTES_ADJUNTO)}. Súbelo a Drive y elígelo de la lista.` };
  }
  const id = `ad-${Math.random().toString(36).slice(2, 12)}demo`;
  enMemoria.set(id, URL.createObjectURL(archivo));
  return { ok: true, archivo: { id, nombre, tipo: archivo.type || 'application/octet-stream', bytes: archivo.size, subidoEn: new Date().toISOString() } };
}

// Los archivos de ejemplo de la demo (demo-dataset.js) bajan un texto que lo dice.
const DE_EJEMPLO = 'data:text/plain;charset=utf-8,' + encodeURIComponent('Archivo de ejemplo de la demo de ArtTracker.');
export const urlDemo = (id) => enMemoria.get(id) ?? (String(id).startsWith('ad-demo') ? DE_EJEMPLO : null);
