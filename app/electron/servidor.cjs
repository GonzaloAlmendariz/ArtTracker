// Conexión de la app de escritorio con el servidor de ArtTracker (servicios/web/).
//
// El dueño pega su enlace personal (https://<dominio>/entrar#<token>). Este
// módulo, en el proceso principal, canjea el token con POST /api/entrar y se
// queda con la cookie de sesión (at_sesion), cifrada por el sistema
// (safeStorage). El token no se guarda nunca y la cookie no llega a la
// interfaz ni al archivo de datos: la interfaz solo pide rutas /api/* de la
// lista blanca y este módulo les agrega la cookie.
//
// Guarda en su propio archivo (userData/servidor.json):
//   { url, sesion (cifrada), vence (ms), correo, editor, usar, sincronizado }
// `usar` es la elección del dueño de pasar a leer y guardar en el servidor:
// conectar no la enciende sola (ver la tarjeta Ajustes › Servidor).
const MAX_BYTES = 30 * 1024 * 1024;
const COOKIE = 'at_sesion';
// Archivos entregados con una versión (lib/adjuntos.js): solo se descargan.
const ID_ARCHIVO = /^ad-[a-z0-9]{8,32}$/;
const MAX_BYTES_ARCHIVO = 21 * 1024 * 1024;
const MAX_ARCHIVOS_ZIP = 12; // los que caben en una versión (MAX_ADJUNTOS)
const RUTAS = new Set(['/api/datos', '/api/cambios', '/api/yo', '/api/version', '/api/consulta', '/api/equipo/vista', '/api/devoluciones/correo']);
const RUTA_RESPALDOS = /^\/api\/respaldos(?:\/[A-Za-z0-9._-]+)*$/;
// Lectura de Drive de un proyecto y «Actualizar ahora» (tanda 6).
// Chat del equipo (versión 2): estado, mensajes (con ?canal=…), leído y borrar.
const RUTAS_CHAT = new Set(['/api/chat', '/api/chat/mensajes', '/api/chat/leido', '/api/chat/borrar', '/api/chat/tarea', '/api/chat/estado', '/api/chat/observacion', '/api/chat/avatar', '/api/chat/reaccion']);
// Bandeja de novedades (versión 2, tanda 10): leer, marcar leído, preferencias y vista previa del correo.
const RUTAS_NOVEDADES = new Set(['/api/novedades', '/api/novedades/leido', '/api/novedades/preferencias', '/api/novedades/resumen']);
const RUTA_DRIVE = /^\/api\/drive\/proyectos\/[A-Za-z0-9._%-]+(?:\/actualizar)?$/;
const METODOS = new Set(['GET', 'POST', 'PUT']);
const CABECERAS = ['content-type', 'if-match', 'if-none-match', 'x-arttracker-version'];
const CABECERAS_RESPUESTA = ['etag', 'content-type'];

const esLocal = (host) => ['localhost', '127.0.0.1', '[::1]'].includes(host);

// El enlace personal → { origen, token } o null. https siempre; http solo en
// esta misma máquina (servidor de prueba local).
function leerEnlace(texto) {
  if (typeof texto !== 'string' || texto.length > 2048) return null;
  try {
    const url = new URL(texto.trim());
    if (url.protocol !== 'https:' && !(url.protocol === 'http:' && esLocal(url.hostname))) return null;
    if (url.username || url.password) return null;
    if (url.pathname.replace(/\/+$/, '') !== '/entrar') return null;
    const token = decodeURIComponent(url.hash.slice(1)).trim();
    if (token.length < 8 || token.length > 512 || /\s/.test(token)) return null;
    return { origen: url.origin, token };
  } catch {
    return null;
  }
}

// De la respuesta de /api/entrar: { valor: 'at_sesion=…', maxAge } o null.
function cookieDeSesion(headers) {
  const lista = typeof headers?.getSetCookie === 'function'
    ? headers.getSetCookie()
    : [headers?.get?.('set-cookie')].filter(Boolean);
  for (const linea of lista) {
    const [par, ...atributos] = String(linea).split(';').map((p) => p.trim());
    const [nombre, ...resto] = par.split('=');
    const valor = resto.join('=');
    if (nombre !== COOKIE || !valor) continue;
    const maxAge = atributos.map((a) => /^max-age=(\d+)$/i.exec(a)).find(Boolean);
    return { valor: `${COOKIE}=${valor}`, maxAge: maxAge ? Number(maxAge[1]) : null };
  }
  return null;
}

// La ruta que pide la interfaz → URL completa del servidor conectado, o null
// si no está en la lista blanca o apunta a otro dominio.
function rutaPermitida(origen, ruta) {
  if (typeof ruta !== 'string' || !ruta.startsWith('/') || ruta.startsWith('//') || ruta.length > 300) return null;
  let url;
  try { url = new URL(ruta, origen); } catch { return null; }
  if (url.origin !== origen || url.username || url.password || url.hash) return null;
  const respaldos = RUTA_RESPALDOS.test(url.pathname);
  const chat = RUTAS_CHAT.has(url.pathname) || RUTAS_NOVEDADES.has(url.pathname);
  if (!RUTAS.has(url.pathname) && !respaldos && !chat && !RUTA_DRIVE.test(url.pathname)) return null;
  if (url.search && !respaldos && url.pathname !== '/api/chat/mensajes') return null;
  return url.href;
}

function cabecerasPermitidas(entrada) {
  const salida = {};
  if (!entrada || typeof entrada !== 'object') return salida;
  for (const [nombre, valor] of Object.entries(entrada)) {
    const clave = nombre.toLowerCase();
    if (CABECERAS.includes(clave) && typeof valor === 'string' && valor.length <= 300) salida[clave] = valor;
  }
  return salida;
}

function createServidor({
  leer, escribir, cifrar, descifrar, fetchImpl = globalThis.fetch, timeoutMs = 20000, ahora = () => Date.now(),
}) {
  const leerConfig = async () => {
    try {
      const guardada = JSON.parse(await leer());
      return guardada && typeof guardada === 'object' ? guardada : {};
    } catch {
      return {};
    }
  };
  // La conexión utilizable: dirección y cookie descifrada, si no venció.
  const conexion = async () => {
    const config = await leerConfig();
    if (!config.url || !config.sesion) return null;
    if (config.vence && config.vence < ahora()) return null;
    try {
      const cookie = descifrar(config.sesion);
      return cookie ? { config, cookie } : null;
    } catch {
      return null;
    }
  };
  // Las escrituras se encadenan: dos llamadas seguidas no se pisan.
  let cola = Promise.resolve();
  const actualizar = (cambio) => {
    cola = cola.catch(() => {}).then(async () => {
      const config = await leerConfig();
      const siguiente = typeof cambio === 'function' ? cambio(config) : cambio;
      await escribir(JSON.stringify(siguiente));
      return siguiente;
    });
    return cola;
  };

  async function llamar(url, opciones) {
    const control = new AbortController();
    const reloj = setTimeout(() => control.abort(), timeoutMs);
    try {
      return await fetchImpl(url, { ...opciones, redirect: 'manual', signal: control.signal });
    } finally {
      clearTimeout(reloj);
    }
  }

  // Bytes de una ruta de descarga, con la sesión.
  async function descargar(ruta, maximo) {
    const vigente = await conexion();
    if (!vigente) return { ok: false, error: 'no_conectado' };
    try {
      const respuesta = await llamar(`${vigente.config.url}${ruta}`, {
        method: 'GET', headers: { cookie: vigente.cookie, origin: vigente.config.url },
      });
      if (!respuesta.ok) return { ok: false, error: `estado_${respuesta.status}` };
      const bytes = Buffer.from(await respuesta.arrayBuffer());
      if (bytes.length > maximo) return { ok: false, error: 'muy_grande' };
      return { ok: true, bytes };
    } catch {
      return { ok: false, error: 'sin_conexion' };
    }
  }

  return {
    async estado() {
      const config = await leerConfig();
      const vigente = await conexion();
      return {
        conectado: Boolean(vigente),
        // Hubo conexión pero la sesión venció: hay que volver a pegar el enlace.
        vencida: Boolean(config.url && config.sesion && !vigente),
        url: config.url ?? '',
        correo: config.correo ?? '',
        editor: Boolean(config.editor),
        // La elección de usar el servidor no depende de que la sesión siga
        // vigente: con la sesión vencida la app abre la copia del servidor en
        // solo consulta (y pide volver a pegar el enlace), nunca el archivo local.
        usar: Boolean(config.url && config.usar),
        sincronizado: config.sincronizado ?? null,
      };
    },

    // Canjea el enlace personal y guarda la sesión cifrada. Reconectar al
    // mismo servidor conserva la elección de usarlo (la sesión había vencido).
    async conectar(enlace) {
      const leido = leerEnlace(enlace);
      if (!leido) return { ok: false, error: 'Pega el enlace personal completo: empieza con https:// y termina en /entrar#…' };
      let respuesta;
      try {
        respuesta = await llamar(`${leido.origen}/api/entrar`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', origin: leido.origen },
          body: JSON.stringify({ token: leido.token }),
        });
      } catch (error) {
        return { ok: false, error: error?.name === 'AbortError' ? 'El servidor tardó demasiado en responder.' : 'No se pudo llegar al servidor. Revisa la conexión a internet.' };
      }
      let cuerpo = null;
      try { cuerpo = JSON.parse(await respuesta.text()); } catch { cuerpo = null; }
      if (respuesta.status === 401) return { ok: false, error: 'Ese enlace no sirve o fue revocado.' };
      if (respuesta.status === 429) return { ok: false, error: 'Demasiados intentos. Espera una hora y vuelve a probar.' };
      if (!respuesta.ok || !cuerpo?.ok) return { ok: false, error: cuerpo?.error || `El servidor respondió ${respuesta.status}.` };
      const cookie = cookieDeSesion(respuesta.headers);
      if (!cookie) return { ok: false, error: 'El servidor no abrió la sesión. Vuelve a intentarlo.' };
      const correo = typeof cuerpo.correo === 'string' ? cuerpo.correo.slice(0, 200) : '';
      await actualizar((previa) => ({
        url: leido.origen,
        sesion: cifrar(cookie.valor),
        vence: cookie.maxAge ? ahora() + cookie.maxAge * 1000 : null,
        correo,
        editor: Boolean(cuerpo.editor),
        usar: previa.url === leido.origen ? Boolean(previa.usar) : false,
        sincronizado: previa.url === leido.origen ? previa.sincronizado ?? null : null,
      }));
      return { ok: true, url: leido.origen, correo, editor: Boolean(cuerpo.editor) };
    },

    async usar(valor) {
      if (valor && !(await conexion())) return { ok: false, error: 'Primero conecta el servidor.' };
      await actualizar((config) => ({ ...config, usar: Boolean(valor) }));
      return { ok: true };
    },

    // Olvidar borra la sesión y la elección de usar el servidor.
    async olvidar() {
      await actualizar({});
      return { ok: true };
    },

    async marcarSincronizado(iso) {
      if (!(await conexion())) return false;
      await actualizar((config) => ({ ...config, sincronizado: iso }));
      return true;
    },

    // Un archivo entregado con una versión (GET /api/archivos/<id>), para
    // guardarlo en disco desde el proceso principal: la interfaz no ve la
    // cookie. Devuelve { ok, bytes (Buffer) } o { ok: false, error }.
    async descargarArchivo(id) {
      if (typeof id !== 'string' || !ID_ARCHIVO.test(id)) return { ok: false, error: 'ruta_no_permitida' };
      return descargar(`/api/archivos/${id}`, MAX_BYTES_ARCHIVO);
    },

    // Todos los de una versión en un zip (GET /api/archivos/zip).
    async descargarZip(ids) {
      if (!Array.isArray(ids) || !ids.length || ids.length > MAX_ARCHIVOS_ZIP
        || !ids.every((id) => typeof id === 'string' && ID_ARCHIVO.test(id))) return { ok: false, error: 'ruta_no_permitida' };
      return descargar(`/api/archivos/zip?ids=${ids.join(',')}`, MAX_BYTES_ARCHIVO * MAX_ARCHIVOS_ZIP);
    },

    // Una petición de la interfaz. Devuelve { status, headers, body } o
    // { error } (sin_conexion, no_conectado, ruta_no_permitida).
    async pedir(ruta, opciones = {}) {
      const vigente = await conexion();
      if (!vigente) return { error: 'no_conectado' };
      const url = rutaPermitida(vigente.config.url, ruta);
      if (!url) return { error: 'ruta_no_permitida' };
      const metodo = String(opciones?.method ?? 'GET').toUpperCase();
      if (!METODOS.has(metodo)) return { error: 'ruta_no_permitida' };
      const cuerpo = metodo === 'GET' ? undefined : opciones?.body;
      if (cuerpo !== undefined && (typeof cuerpo !== 'string' || cuerpo.length > MAX_BYTES)) return { error: 'ruta_no_permitida' };
      let respuesta;
      try {
        respuesta = await llamar(url, {
          method: metodo,
          headers: { ...cabecerasPermitidas(opciones?.headers), cookie: vigente.cookie, origin: vigente.config.url },
          body: cuerpo,
        });
      } catch {
        return { error: 'sin_conexion' };
      }
      const texto = await respuesta.text().catch(() => '');
      if (texto.length > MAX_BYTES) return { status: 502, headers: {}, body: '{"ok":false,"error":"El servidor respondió con demasiados datos."}' };
      const headers = {};
      for (const nombre of CABECERAS_RESPUESTA) {
        const valor = respuesta.headers.get(nombre);
        if (valor) headers[nombre] = valor;
      }
      return { status: respuesta.status, headers, body: texto };
    },
  };
}

module.exports = { createServidor, leerEnlace, cookieDeSesion, rutaPermitida, RUTAS };
