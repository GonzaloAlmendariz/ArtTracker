// Persistencia de ArtTracker contra el Worker de servicios/web/ (tercera opción junto a
// Electron y localStorage). Lee /api/datos, recuerda su etag y guarda con
// If-Match: si otro dispositivo guardó en medio, el servidor responde 412 y
// aquí se lanza un ConflictoDeGuardado en vez de pisar sus cambios.
//
// Los guardados se encadenan: uno nuevo espera al anterior (que trae el etag
// siguiente) y, si llegan varios mientras tanto, solo se envía el último.

// Un correo que Access deja entrar pero que no está entre los editores: ve la
// consulta recortada (/api/consulta) y no puede guardar.
export class SoloConsulta extends Error {
  constructor() {
    super('Tu acceso puede consultar, pero no editar: este cambio no se guardó.');
    this.name = 'SoloConsulta';
    this.soloConsulta = true;
  }
}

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

// fetch rechaza (TypeError) cuando no hay red: se marca para que el aviso
// diga «sin conexión» y no hable de recuperar datos.
const conRed = (fetchImpl) => async (...args) => {
  try {
    return await fetchImpl(...args);
  } catch (e) {
    const error = new Error('Sin conexión con el servidor de ArtTracker.');
    error.sinConexion = true;
    error.cause = e;
    throw error;
  }
};

// Sin sesión (401): sin Access delante, se entra con el enlace personal en /entrar.
const irAEntrar = () => globalThis.location?.assign?.('/entrar');

export function crearBackendNube({
  base = '', fetchImpl: fetchCrudo = (...args) => globalThis.fetch(...args), alSinSesion = irAEntrar,
} = {}) {
  const fetchImpl = conRed(fetchCrudo);
  let etag = null;
  let soloConsulta = false;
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
    if (respuesta.status === 401) alSinSesion();
    if (!respuesta.ok) throw new Error(await mensajeDe(respuesta));
    etag = respuesta.headers.get('etag') ?? etag;
    return true;
  }

  return {
    async load() {
      const respuesta = await fetchImpl(url('/api/datos'), { credentials: 'same-origin', cache: 'no-store' });
      if (respuesta.status === 401) alSinSesion();
      if (respuesta.status === 404) {
        etag = null;
        return null;
      }
      if (respuesta.status === 403) {
        const consulta = await fetchImpl(url('/api/consulta'), { credentials: 'same-origin', cache: 'no-store' });
        if (!consulta.ok) throw new Error(await mensajeDe(consulta));
        soloConsulta = true;
        etag = null;
        return (await consulta.json()).datos ?? null;
      }
      if (!respuesta.ok) throw new Error(await mensajeDe(respuesta));
      etag = respuesta.headers.get('etag');
      return respuesta.json();
    },
    save(data) {
      if (soloConsulta) return Promise.reject(new SoloConsulta());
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
    soloConsulta: () => soloConsulta,
  };
}
