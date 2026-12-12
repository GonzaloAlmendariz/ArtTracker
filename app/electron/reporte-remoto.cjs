// Conexión con el servicio del reporte diario del equipo (servicios/reporte-equipo/).
// La dirección y la clave del dueño viven fuera de los datos de ArtTracker,
// en userData, con la clave cifrada por el sistema (safeStorage). La interfaz
// nunca recibe la clave de vuelta: solo sabe si hay conexión y a qué dirección.
const MAX_BYTES = 5 * 1024 * 1024;
const ISO = /^\d{4}-\d{2}-\d{2}$/;

// https siempre; http solo en esta misma máquina, para probar el servicio local.
function direccionServicio(valor) {
  if (typeof valor !== 'string' || valor.length > 300) return null;
  try {
    const url = new URL(valor.trim());
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if (url.protocol !== 'https:' && !(url.protocol === 'http:' && local)) return null;
    if (url.username || url.password || url.search || url.hash) return null;
    return url.origin;
  } catch {
    return null;
  }
}

function createReporteRemoto({ leer, escribir, cifrar, descifrar, fetchImpl = globalThis.fetch, timeoutMs = 12000 }) {
  const config = async () => {
    try {
      const guardada = JSON.parse(await leer());
      const url = direccionServicio(guardada?.url);
      const clave = guardada?.clave ? descifrar(guardada.clave) : '';
      return url && clave ? { url, clave } : null;
    } catch {
      return null;
    }
  };

  async function pedir({ url, clave }, metodo, ruta, cuerpo) {
    const control = new AbortController();
    const reloj = setTimeout(() => control.abort(), timeoutMs);
    try {
      const respuesta = await fetchImpl(`${url}${ruta}`, {
        method: metodo,
        signal: control.signal,
        redirect: 'error',
        headers: { authorization: `Bearer ${clave}`, 'content-type': 'application/json' },
        body: cuerpo ? JSON.stringify(cuerpo) : undefined,
      });
      const texto = await respuesta.text();
      if (texto.length > MAX_BYTES) return { ok: false, error: 'El servicio respondió con demasiados datos.' };
      let datos = null;
      try { datos = JSON.parse(texto); } catch { datos = null; }
      if (respuesta.status === 401) return { ok: false, error: 'La clave del servicio no es correcta.' };
      if (!respuesta.ok || !datos?.ok) return { ok: false, error: datos?.error || `El servicio respondió ${respuesta.status}.` };
      return datos;
    } catch (error) {
      return { ok: false, error: error?.name === 'AbortError' ? 'El servicio tardó demasiado en responder.' : 'No se pudo conectar con el servicio del reporte.' };
    } finally {
      clearTimeout(reloj);
    }
  }

  return {
    async estado() {
      const actual = await config();
      return { configurado: Boolean(actual), url: actual?.url ?? '' };
    },
    // Prueba la dirección y la clave antes de guardarlas.
    async conectar({ url, clave } = {}) {
      const origen = direccionServicio(url);
      if (!origen) return { ok: false, error: 'La dirección debe empezar con https://.' };
      const limpia = typeof clave === 'string' ? clave.trim() : '';
      if (limpia.length < 16 || limpia.length > 200) return { ok: false, error: 'La clave debe tener entre 16 y 200 caracteres.' };
      const prueba = await pedir({ url: origen, clave: limpia }, 'GET', '/api/dueno/estado');
      if (!prueba.ok) return prueba;
      await escribir(JSON.stringify({ url: origen, clave: cifrar(limpia) }));
      return { ok: true, url: origen, avisoTelefono: Boolean(prueba.avisoTelefono) };
    },
    async olvidar() {
      await escribir('{}');
      return { ok: true };
    },
    async publicar(paquete) {
      const actual = await config();
      if (!actual) return { ok: false, error: 'Falta conectar el servicio del reporte.' };
      const hojas = Array.isArray(paquete?.hojas) ? paquete.hojas.slice(0, 14) : [];
      const quitar = Array.isArray(paquete?.quitar) ? paquete.quitar.filter((f) => ISO.test(f)).slice(0, 14) : [];
      return pedir(actual, 'PUT', '/api/dueno/hojas', { hojas, quitar });
    },
    // Productos que el equipo marcó listos para revisión.
    async leerAvisos(desde) {
      const actual = await config();
      if (!actual) return { ok: false, error: 'Falta conectar el servicio del reporte.' };
      const fecha = ISO.test(desde ?? '') ? desde : '';
      return pedir(actual, 'GET', `/api/dueno/avisos${fecha ? `?desde=${fecha}` : ''}`);
    },
    async leerReportes(desde) {
      const actual = await config();
      if (!actual) return { ok: false, error: 'Falta conectar el servicio del reporte.' };
      const fecha = ISO.test(desde ?? '') ? desde : '';
      return pedir(actual, 'GET', `/api/dueno/reportes${fecha ? `?desde=${fecha}` : ''}`);
    },
  };
}

module.exports = { createReporteRemoto, direccionServicio };
