// Subida de archivos en la demo ?demo=equipo (sin servidor): el archivo queda
// en memoria del navegador y su descarga es un enlace blob:, para revisar la
// pantalla de «Enviar versión» sin tocar datos reales.
import { descargarArchivo } from './descargar-archivo.js';
import { MAX_BYTES_ADJUNTO, nombreDeAdjunto, tamanoLegible } from './adjuntos.js';
import { nombresUnicos, pedazosDeZip } from './zip.js';

const enMemoria = new Map();

// Sin red no hay avance que medir: se simula. Un archivo que se llama "falla" no
// sube la primera vez, para revisar cómo se vuelve a intentar.
const yaFallaron = new Set();
export async function subirArchivoDemo(archivo, _destino, { alAvanzar = null } = {}) {
  for (const parte of [0.2, 0.45, 0.7, 1]) {
    await new Promise((r) => { setTimeout(r, 120); });
    alAvanzar?.(parte);
  }
  if (/falla/i.test(archivo?.name ?? '') && !yaFallaron.has(archivo.name)) {
    yaFallaron.add(archivo.name);
    return { ok: false, codigo: 'red', error: 'Sin conexión con el servidor.' };
  }
  const nombre = nombreDeAdjunto(archivo?.name);
  if (!nombre) return { ok: false, codigo: 'invalida', error: 'Falta el nombre del archivo.' };
  if (archivo.size > MAX_BYTES_ADJUNTO) {
    return { ok: false, codigo: 'muy_grande', error: `«${nombre}» pesa más de ${tamanoLegible(MAX_BYTES_ADJUNTO)}. Súbelo a Drive y elígelo de la lista.` };
  }
  const id = `ad-${Math.random().toString(36).slice(2, 12)}demo`;
  enMemoria.set(id, { archivo, url: URL.createObjectURL(archivo) });
  return { ok: true, archivo: { id, nombre, tipo: archivo.type || 'application/octet-stream', bytes: archivo.size, subidoEn: new Date().toISOString() } };
}

// Los archivos de ejemplo de la demo (demo-dataset.js) bajan un texto que lo dice.
const TEXTO_DE_EJEMPLO = 'Archivo de ejemplo de la demo de ArtTracker.';
const DE_EJEMPLO = `data:text/plain;charset=utf-8,${encodeURIComponent(TEXTO_DE_EJEMPLO)}`;
export const urlDemo = (id) => enMemoria.get(id)?.url ?? (String(id).startsWith('ad-demo') ? DE_EJEMPLO : null);

// «Descargar todo» en la demo: el zip se arma en el navegador.
export async function descargarZipDemo(adjuntos, nombre) {
  const nombres = nombresUnicos(adjuntos.map((a) => a.nombre));
  const contenidos = await Promise.all(adjuntos.map(async (a) => {
    const archivo = enMemoria.get(a.id)?.archivo;
    return archivo ? new Uint8Array(await archivo.arrayBuffer()) : new TextEncoder().encode(TEXTO_DE_EJEMPLO);
  }));
  const entradas = contenidos.map((datos, i) => ({ nombre: nombres[i], bytes: datos.length, fecha: adjuntos[i].subidoEn, datos }));
  const pedazos = [];
  for await (const p of pedazosDeZip(entradas, async (e) => e.datos)) pedazos.push(p);
  descargarArchivo(new Blob(pedazos, { type: 'application/zip' }), nombre);
}
