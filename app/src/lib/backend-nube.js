// Persistencia de ArtTracker contra el Worker de web/ (tercera opción junto a
// Electron y localStorage). Lee /api/datos, recuerda su etag y guarda con
// If-Match: si otro dispositivo guardó en medio, el servidor responde 412 y
// aquí se lanza un ConflictoDeGuardado en vez de pisar sus cambios.
//
// Los guardados se encadenan: uno nuevo espera al anterior (que trae el etag
// siguiente) y, si llegan varios mientras tanto, solo se envía el último.

export class ConflictoDeGuardado extends Error {
  constructor() {
    super('Otro dispositivo guardó cambios antes que este.');
    this.name = 'ConflictoDeGuardado';
    this.conflicto = true;
  }
}

async function mensajeDe(respuesta) {
  try {
    const cuerpo = await respuesta.json();
    return cuerpo?.error || `El servidor respondió ${respuesta.status}.`;
  } catch {
    return `El servidor respondió ${respuesta.status}.`;
  }
}

export function crearBackendNube({ base = '', fetchImpl = (...args) => globalThis.fetch(...args) } = {}) {
  let etag = null;
  let enCurso = Promise.resolve();
  let pendiente = null;

  const url = (ruta) => `${String(base).replace(/\/+$/, '')}${ruta}`;

  async function enviar(data) {
    const headers = { 'content-type': 'application/json' };
    if (etag) headers['if-match'] = etag;
    else headers['if-none-match'] = '*';
    const respuesta = await fetchImpl(url('/api/datos'), {
      method: 'PUT', headers, body: JSON.stringify(data), credentials: 'same-origin',
    });
    if (respuesta.status === 412) throw new ConflictoDeGuardado();
    if (!respuesta.ok) throw new Error(await mensajeDe(respuesta));
    etag = respuesta.headers.get('etag') ?? etag;
    return true;
  }

  return {
    async load() {
      const respuesta = await fetchImpl(url('/api/datos'), { credentials: 'same-origin', cache: 'no-store' });
      if (respuesta.status === 404) {
        etag = null;
        return null;
      }
      if (!respuesta.ok) throw new Error(await mensajeDe(respuesta));
      etag = respuesta.headers.get('etag');
      return respuesta.json();
    },
    save(data) {
      const esperaba = pendiente;
      pendiente = data;
      if (esperaba !== null) return enCurso; // ya hay uno esperando: se envía el último
      enCurso = enCurso.catch(() => {}).then(() => {
        const ultimo = pendiente;
        pendiente = null;
        return enviar(ultimo);
      });
      return enCurso;
    },
    etagActual: () => etag,
  };
}
