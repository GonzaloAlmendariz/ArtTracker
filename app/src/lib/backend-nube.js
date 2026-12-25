// Persistencia de ArtTracker contra el Worker de servicios/web/ (tercera opción junto a
// Electron y localStorage). Lee /api/datos y recuerda lo último que el
// servidor confirmó (la base) con su etag.
//
// Guardar no sube el archivo entero: calcula los cambios contra la base
// (lib/cambios.js) y los envía a POST /api/cambios. Si otra persona guardó en
// medio, el servidor los aplica sobre lo vigente (fusión) y devuelve el
// resultado: se entrega a la app por alRecibirDatos(datos, { referencia,
// generacion }) para que lo adopte sin perder lo que se editó mientras tanto
// (los cambios de `referencia` a lo que hay en pantalla se vuelven a aplicar
// encima). Solo la primera subida (no hay datos en el servidor) va completa
// por PUT /api/datos.
//
// Los guardados se encadenan: uno nuevo espera al anterior y, si llegan
// varios mientras tanto, solo se envía el último. Cada adopción sube la
// «generación»: un guardado de una generación anterior (datos que todavía no
// incluyen lo adoptado) se descarta, porque la app vuelve a guardar lo
// adoptado y enviarlo desharía los cambios de otros.
//
// Traer cambios de otros: refrescar() pregunta con If-None-Match; si hay
// versión nueva, sigue el mismo camino de adopción. vigilarCambios() lo hace al
// volver la pestaña a primer plano y cada 60 s con la pestaña visible.
//
// Cada escritura lleva la versión de la app (cabecera x-arttracker-version).
// Si el servidor ya sirve una versión más nueva que exige otra mínima, responde
// 426: se lanza VersionVieja, se avisa a la interfaz (version-app.js) y no se
// vuelve a intentar hasta recargar la página.
//
// Sin conexión: antes de cada envío, los cambios quedan en el equipo
// (lib/por-enviar.js) y se borran al confirmarse. load() los pone encima de lo
// que trae el servidor, y la app los guarda como cualquier otro cambio.
//
// alConfirmar(datos): cada vez que el servidor confirma un estado (carga,
// guardado, fusión o refresco). La app de escritorio lo usa para su copia
// local de lectura; fetchImpl le permite hablar con el servidor por IPC.
import { recordarParaDespuesDeEntrar } from './entrada.js';
import { CABECERA_VERSION, VERSION_APP, marcarVersionVieja } from './version-app.js';
import { aplicarCambios, calcularCambios } from './cambios.js';
import { crearPorEnviar } from './por-enviar.js';

// Un correo que Access deja entrar pero que no está entre los editores: ve la
// consulta recortada (/api/consulta) y no puede guardar.
export class SoloConsulta extends Error {
  constructor() {
    super('Tu acceso puede consultar, pero no editar: este cambio no se guardó.');
    this.name = 'SoloConsulta';
    this.soloConsulta = true;
  }
}

export class VersionVieja extends Error {
  constructor(mensaje = 'Hay una versión nueva de ArtTracker. Recarga para seguir guardando.') {
    super(mensaje);
    this.name = 'VersionVieja';
    this.versionVieja = true;
    this.codigo = 'version_vieja';
  }
}

// Cabeceras de toda escritura de la app (PUT /api/datos, POST /api/cambios y
// POST /api/operaciones).
// Un envío que dice cuánto lleva: fetch no informa lo que ya subió.
// `alAvanzar(parte)`, de 0 a 1. Responde como fetch, con lo que aquí se usa.
export function enviarConAvance(direccion, { headers, body, alAvanzar, Peticion = globalThis.XMLHttpRequest }) {
  return new Promise((bien, mal) => {
    const peticion = new Peticion();
    peticion.open('POST', direccion);
    for (const [nombre, valor] of Object.entries(headers)) peticion.setRequestHeader(nombre, valor);
    peticion.upload.onprogress = (e) => { if (e.lengthComputable && e.total) alAvanzar(e.loaded / e.total); };
    peticion.onload = () => bien({ ok: peticion.status >= 200 && peticion.status < 300, status: peticion.status, json: async () => JSON.parse(peticion.responseText) });
    peticion.onerror = () => mal(new TypeError('Sin conexión'));
    peticion.onabort = peticion.onerror;
    peticion.send(body);
  });
}

export function cabecerasDeEscritura(version = VERSION_APP, extra = {}) {
  return { 'content-type': 'application/json', ...(version ? { [CABECERA_VERSION]: String(version) } : {}), ...extra };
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
// Con Access delante, una sesión vencida responde con una redirección al login
// de Access (otro origen): fetch la seguiría y fallaría por CORS, como si no
// hubiera red. Con redirect: 'manual' llega como «opaqueredirect» y se trata
// como 401, que recarga la página y deja que Access pida el código de nuevo.
const conRed = (fetchImpl) => async (recurso, opciones = {}) => {
  try {
    const respuesta = await fetchImpl(recurso, { redirect: 'manual', ...opciones });
    if (respuesta?.type === 'opaqueredirect' || (respuesta?.status >= 300 && respuesta?.status < 400 && respuesta?.status !== 304)) {
      return new Response('{"ok":false,"error":"Tu sesión venció. Vuelve a entrar."}', { status: 401, headers: { 'content-type': 'application/json' } });
    }
    return respuesta;
  } catch (e) {
    const error = new Error('Sin conexión con el servidor de ArtTracker.');
    error.sinConexion = true;
    error.cause = e;
    throw error;
  }
};

// Sin sesión (401): /entrar pide el enlace personal; con Access configurado,
// el Worker manda /entrar a «/» y Access pide el correo y el código.
const irAEntrar = () => { recordarParaDespuesDeEntrar(); globalThis.location?.assign?.('/entrar'); };

// Un 409 «conflicto_version» (muchos guardados a la vez en el servidor) se
// reintenta unas veces antes de avisar.
const REINTENTOS = 2;
// Por encima de este tamaño (una importación entera, p. ej.) los cambios no
// caben en POST /api/cambios (tope de 4 MB en el servidor): se sube el archivo
// completo con If-Match, como antes.
const TOPE_CAMBIOS = 3.5 * 1024 * 1024;
// Por debajo de este tamaño el envío usa keepalive (sobrevive al cierre de la pestaña).
const TOPE_KEEPALIVE = 60 * 1024;

export function crearBackendNube({
  base = '', fetchImpl: fetchCrudo = (...args) => globalThis.fetch(...args), alSinSesion = irAEntrar,
  version = VERSION_APP, alVersionVieja = marcarVersionVieja, alRecibirDatos = null, alConfirmar = null,
  comoEquipo = false, chatEnVivo = true, porEnviar = crearPorEnviar(),
} = {}) {
  const fetchImpl = conRed(fetchCrudo);
  let etag = null;
  let confirmado = null; // lo último que el servidor confirmó (la base de los cambios)
  let generacion = 0;
  let soloConsulta = false;
  let cadena = Promise.resolve();
  let pendiente = null; // { data, gen, promesa }
  let versionVieja = null;
  const oyentes = new Set(alRecibirDatos ? [alRecibirDatos] : []);
  const oyentesDeChoque = new Set();

  const confirmar = (datos) => {
    if (!alConfirmar || !datos) return;
    try { alConfirmar(datos); } catch (e) { console.error(e); }
  };
  const url = (ruta) => `${String(base).replace(/\/+$/, '')}${ruta}`;
  const encadenar = (fn) => {
    cadena = cadena.catch(() => {}).then(fn);
    return cadena;
  };

  async function siVieja(respuesta) {
    if (respuesta.status !== 426) return;
    let mensaje;
    try { mensaje = (await respuesta.json())?.error; } catch { mensaje = undefined; }
    versionVieja = new VersionVieja(mensaje || undefined);
    alVersionVieja();
    throw versionVieja;
  }

  // Lo que llegó del servidor pasa a ser la base y se entrega a la app.
  // `referencia`: el estado del que descienden los datos que la app tiene en
  // pantalla (lo enviado, o la base anterior); la app vuelve a aplicar encima
  // sus cambios desde ahí.
  function adoptar(datos, nuevoEtag, referencia) {
    confirmado = datos;
    etag = nuevoEtag ?? etag;
    generacion += 1;
    confirmar(datos);
    // Un guardado en cola sin generación (llamadas directas) se rebasa aquí;
    // con generación lo descarta enviar() y la app vuelve a guardar.
    if (pendiente && pendiente.gen == null && referencia) {
      pendiente.data = aplicarCambios(datos, calcularCambios(referencia, pendiente.data)).datos;
    }
    for (const oyente of oyentes) {
      try { oyente(datos, { referencia, generacion }); } catch (e) { console.error(e); }
    }
  }

  async function traer(referencia = confirmado) {
    const headers = etag ? { 'if-none-match': etag } : {};
    const respuesta = await fetchImpl(url('/api/datos'), { credentials: 'same-origin', cache: 'no-store', headers });
    if (respuesta.status === 304) return false;
    if (respuesta.status === 401) alSinSesion();
    if (!respuesta.ok) throw new Error(await mensajeDe(respuesta));
    const nuevoEtag = respuesta.headers.get('etag');
    const datos = await respuesta.json();
    if (nuevoEtag && nuevoEtag === etag) return false;
    adoptar(datos, nuevoEtag, referencia);
    return true;
  }

  // Con otro guardado en espera, lo anotado ya incluye lo suyo: se borra cuando
  // ese termine.
  const yaEnviado = () => { if (!pendiente) porEnviar.limpiar(); };

  // Primera subida (no hay nada en el servidor) o cambios demasiado grandes:
  // el archivo completo, con If-None-Match: * o If-Match.
  async function subirCompleto(data) {
    const previo = confirmado;
    const headers = cabecerasDeEscritura(version, etag ? { 'if-match': etag } : { 'if-none-match': '*' });
    const respuesta = await fetchImpl(url('/api/datos'), {
      method: 'PUT', headers, body: JSON.stringify(data), credentials: 'same-origin',
    });
    await siVieja(respuesta);
    if (respuesta.status === 412) {
      // Otro guardó primero: se adoptan sus datos y la app vuelve a aplicar
      // encima lo suyo (desde la base anterior; en la primera subida, solo lo
      // que se edite desde ahora) y lo vuelve a guardar.
      await traer(previo ?? data);
      return true;
    }
    if (respuesta.status === 401) alSinSesion();
    if (!respuesta.ok) throw new Error(await mensajeDe(respuesta));
    etag = respuesta.headers.get('etag') ?? etag;
    confirmado = data;
    confirmar(data);
    yaEnviado();
    return true;
  }

  async function enviar({ data, gen }) {
    if (versionVieja) throw versionVieja;
    if (gen != null && gen < generacion) return true; // datos anteriores a lo adoptado
    if (confirmado == null) return subirCompleto(data);
    const cambios = calcularCambios(confirmado, data);
    if (!cambios.length) { yaEnviado(); return true; }
    const body = JSON.stringify({ base: etag, cambios });
    // Los topes son de bytes (UTF-8), no de caracteres: «á» ocupa dos.
    const bytes = new TextEncoder().encode(body).length;
    if (bytes > TOPE_CAMBIOS) return subirCompleto(data);
    for (let intento = 0; ; intento += 1) {
      // eslint-disable-next-line no-await-in-loop
      const respuesta = await fetchImpl(url('/api/cambios'), {
        method: 'POST', headers: cabecerasDeEscritura(version), body, credentials: 'same-origin',
        ...(bytes < TOPE_KEEPALIVE ? { keepalive: true } : {}),
      });
      // eslint-disable-next-line no-await-in-loop
      await siVieja(respuesta);
      if (respuesta.status === 401) alSinSesion();
      if (respuesta.status === 409 && intento < REINTENTOS) continue;
      // Un cambio que el servidor nunca va a aceptar no puede volver en cada
      // apertura de la app: bloquearía todo lo que se guarde después.
      const rechazado = [400, 413, 415, 422].includes(respuesta.status);
      if (rechazado) porEnviar.limpiar();
      // eslint-disable-next-line no-await-in-loop
      if (!respuesta.ok) throw Object.assign(new Error(await mensajeDe(respuesta)), { rechazado });
      // eslint-disable-next-line no-await-in-loop
      const cuerpo = await respuesta.json();
      if (cuerpo.fusionado && cuerpo.datos) {
        adoptar(cuerpo.datos, cuerpo.version, data);
      } else {
        confirmado = data;
        etag = cuerpo.version ?? respuesta.headers.get('etag') ?? etag;
        confirmar(data);
      }
      yaEnviado();
      if (cuerpo.choques?.length) for (const oyente of oyentesDeChoque) oyente(cuerpo.choques);
      return true;
    }
  }

  const backend = {
    async load() {
      // «Ver como equipo» (coordinación): solo la vista del equipo, en lectura.
      if (comoEquipo) {
        const vista = await fetchImpl(url('/api/equipo/vista'), { credentials: 'same-origin', cache: 'no-store' });
        if (vista.status === 401) alSinSesion();
        if (!vista.ok) throw new Error(await mensajeDe(vista));
        soloConsulta = true;
        etag = null;
        return (await vista.json()).datos ?? null;
      }
      const respuesta = await fetchImpl(url('/api/datos'), { credentials: 'same-origin', cache: 'no-store' });
      if (respuesta.status === 401) alSinSesion();
      if (respuesta.status === 404) {
        etag = null;
        confirmado = null;
        return null;
      }
      if (respuesta.status === 403) {
        // Quien no edita lee la vista del equipo si coordinación la abrió;
        // si no, la consulta recortada de siempre.
        const vista = await fetchImpl(url('/api/equipo/vista'), { credentials: 'same-origin', cache: 'no-store' });
        if (vista.ok) {
          soloConsulta = true;
          etag = null;
          return (await vista.json()).datos ?? null;
        }
        const consulta = await fetchImpl(url('/api/consulta'), { credentials: 'same-origin', cache: 'no-store' });
        if (!consulta.ok) throw new Error(await mensajeDe(consulta));
        soloConsulta = true;
        etag = null;
        return (await consulta.json()).datos ?? null;
      }
      if (!respuesta.ok) throw new Error(await mensajeDe(respuesta));
      etag = respuesta.headers.get('etag');
      porEnviar.usar(respuesta.headers.get('x-arttracker-quien'));
      confirmado = await respuesta.json();
      confirmar(confirmado);
      return porEnviar.ponerEncima(confirmado);
    },
    // `gen`: la generación de la que descienden los datos (la que recibió la
    // app al adoptar); sin ella no se comprueba.
    save(data, gen) {
      if (soloConsulta) return Promise.reject(new SoloConsulta());
      if (confirmado != null && !(gen != null && gen < generacion)) porEnviar.guardar(calcularCambios(confirmado, data));
      if (versionVieja) return Promise.reject(versionVieja); // sin reintentos: hay que recargar
      if (pendiente) { // ya hay uno esperando: se envía el último
        pendiente.data = data;
        pendiente.gen = gen;
        return pendiente.promesa;
      }
      const este = { data, gen, promesa: null };
      pendiente = este;
      este.promesa = encadenar(() => {
        if (pendiente === este) pendiente = null;
        return enviar(este);
      });
      return este.promesa;
    },
    // Trae la versión vigente si cambió. Devuelve true si adoptó algo.
    refrescar() {
      if (soloConsulta || versionVieja || !etag) return Promise.resolve(false);
      return encadenar(() => traer());
    },
    vigilarCambios({ documento = globalThis.document, intervaloMs = 60000 } = {}) {
      if (!documento?.addEventListener) return () => {};
      const visible = () => documento.visibilityState === 'visible';
      const tick = () => { if (visible()) backend.refrescar().catch(() => {}); };
      const alCambiarVisibilidad = () => { if (visible()) tick(); };
      documento.addEventListener('visibilitychange', alCambiarVisibilidad);
      const reloj = setInterval(tick, intervaloMs);
      return () => {
        documento.removeEventListener('visibilitychange', alCambiarVisibilidad);
        clearInterval(reloj);
      };
    },
    alRecibirDatos(oyente) {
      oyentes.add(oyente);
      return () => oyentes.delete(oyente);
    },
    // Las notas de `data` que el servidor todavía no tiene.
    notasSinEnviar(data) {
      const enviadas = new Set((confirmado?.bitacora ?? []).map((nota) => nota.id));
      return (data?.bitacora ?? []).filter((nota) => !enviadas.has(nota.id)).map((nota) => nota.id);
    },
    // Lo mío chocó con lo que otra persona guardó antes (choques de
    // aplicarCambios, lib/cambios.js).
    alChocar(oyente) {
      oyentesDeChoque.add(oyente);
      return () => oyentesDeChoque.delete(oyente);
    },
    // Quién entró (GET /api/yo): { personaId, nombre, correo, editor } o null.
    async yo() {
      try {
        const respuesta = await fetchImpl(url('/api/yo'), { credentials: 'same-origin', cache: 'no-store' });
        return respuesta.ok ? await respuesta.json() : null;
      } catch {
        return null;
      }
    },
    // Lectura de la carpeta de Drive de un proyecto (solo coordinación;
    // servicios/web/src/drive.js). `forzar` pide «Actualizar ahora».
    // { ok, lectura?, desdeCopia?, error?, codigo? }.
    async drive(proyectoId, { forzar = false } = {}) {
      const ruta = `/api/drive/proyectos/${encodeURIComponent(proyectoId)}${forzar ? '/actualizar' : ''}`;
      try {
        const respuesta = await fetchImpl(url(ruta), {
          method: forzar ? 'POST' : 'GET', credentials: 'same-origin', cache: 'no-store',
          ...(forzar ? { headers: cabecerasDeEscritura(version) } : {}),
        });
        const cuerpo = await respuesta.json().catch(() => ({}));
        if (respuesta.ok && cuerpo?.lectura) return { ok: true, lectura: cuerpo.lectura, desdeCopia: Boolean(cuerpo.desdeCopia), error: cuerpo.error?.mensaje ?? null };
        return { ok: false, codigo: cuerpo?.codigo ?? (respuesta.status === 403 ? 'sin_permiso' : 'drive'), error: typeof cuerpo?.error === 'string' ? cuerpo.error : (cuerpo?.error?.mensaje ?? 'No se pudo leer Drive.') };
      } catch {
        return { ok: false, codigo: 'red', error: 'Sin conexión con el servidor.' };
      }
    },
    // Subir un archivo para entregarlo con una versión (POST /api/archivos;
    // servicios/web/src/archivos.js). Los bytes van tal cual en el cuerpo.
    // Con `alAvanzar` dice cuánto lleva. { ok, archivo } o { ok: false, codigo, error }; nunca lanza.
    async subirArchivo(archivo, { proyectoId, entregableId }, { alAvanzar = null } = {}) {
      const q = `?proyecto=${encodeURIComponent(proyectoId)}&entregable=${encodeURIComponent(entregableId)}`;
      try {
        const headers = cabecerasDeEscritura(version, {
          'content-type': archivo.type || 'application/octet-stream',
          'x-nombre': encodeURIComponent(archivo.name ?? 'archivo'),
        });
        const respuesta = await (alAvanzar && globalThis.XMLHttpRequest
          ? enviarConAvance(url(`/api/archivos${q}`), { headers, body: archivo, alAvanzar })
          : fetchImpl(url(`/api/archivos${q}`), { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers, body: archivo }));
        if (respuesta.status === 426) { marcarVersionVieja(); return { ok: false, codigo: 'version_vieja', error: new VersionVieja().message }; }
        const r = await respuesta.json().catch(() => ({}));
        if (respuesta.ok && r?.archivo) return { ok: true, archivo: r.archivo };
        return { ok: false, codigo: r?.codigo ?? String(respuesta.status), error: typeof r?.error === 'string' ? r.error : 'No se pudo subir el archivo.' };
      } catch {
        return { ok: false, codigo: 'red', error: 'Sin conexión con el servidor.' };
      }
    },
    // El correo a quien corrige una entrega devuelta o recibe el visto bueno (POST
    // /api/devoluciones/correo; servicios/web/src/devoluciones.js). Va después
    // de los guardados en curso: el servidor lee la devolución de lo guardado.
    // { ok, enviados: [nombre], faltan: [{ id, nombre }], porque } o { ok: false, codigo, error }; nunca lanza.
    async correoDeDevolucion(pedido) {
      await cadena.catch(() => {});
      try {
        const respuesta = await fetchImpl(url('/api/devoluciones/correo'), {
          method: 'POST', credentials: 'same-origin', cache: 'no-store', keepalive: true,
          headers: cabecerasDeEscritura(version), body: JSON.stringify(pedido),
        });
        const r = await respuesta.json().catch(() => ({}));
        if (respuesta.ok && r?.ok) return r;
        return { ok: false, codigo: r?.codigo ?? String(respuesta.status), error: typeof r?.error === 'string' ? r.error : 'El servidor no respondió.' };
      } catch {
        return { ok: false, codigo: 'red', error: 'Sin conexión con el servidor.' };
      }
    },
    // Bandeja de novedades (versión 2, tanda 10; servicios/web/src/novedades.js).
    // Cada llamada responde { ok, … } o { ok: false, codigo, error }; nunca lanza.
    novedades: {
      async pedir(ruta, { metodo = 'GET', cuerpo } = {}) {
        try {
          const respuesta = await fetchImpl(url(ruta), {
            method: metodo, credentials: 'same-origin', cache: 'no-store',
            ...(cuerpo !== undefined ? { headers: cabecerasDeEscritura(version), body: JSON.stringify(cuerpo) } : {}),
          });
          const r = await respuesta.json().catch(() => ({}));
          if (respuesta.ok && r?.ok !== false) return { ok: true, ...r };
          return { ok: false, codigo: r?.codigo ?? String(respuesta.status), error: typeof r?.error === 'string' ? r.error : 'No se pudieron leer las novedades.' };
        } catch {
          return { ok: false, codigo: 'red', error: 'Sin conexión con el servidor.' };
        }
      },
      estado() { return this.pedir('/api/novedades'); },
      marcarLeido(hasta = null) { return this.pedir('/api/novedades/leido', { metodo: 'POST', cuerpo: hasta ? { hasta } : {} }); },
      marcarLeidas(ids) { return this.pedir('/api/novedades/leido', { metodo: 'POST', cuerpo: { ids } }); },
      preferencias(cambio) { return this.pedir('/api/novedades/preferencias', { metodo: 'POST', cuerpo: cambio }); },
      resumen() { return this.pedir('/api/novedades/resumen'); },
      reunionTerminada(reunionId) { return this.pedir('/api/novedades/reunion-terminada', { metodo: 'POST', cuerpo: { reunionId } }); },
    },
    // Lo que el equipo puede hacer (tanda 7, POST /api/equipo/operaciones):
    // la lista corta de operaciones/equipo.js. Tras aplicar, trae la vista del
    // equipo de nuevo. Responde { ok, datos, resultados } o { ok: false,
    // codigo, error }; nunca lanza.
    equipo: {
      async operar(operaciones) {
        try {
          const respuesta = await fetchImpl(url('/api/equipo/operaciones'), {
            method: 'POST', credentials: 'same-origin', cache: 'no-store',
            headers: cabecerasDeEscritura(version), body: JSON.stringify({ operaciones }),
          });
          const r = await respuesta.json().catch(() => ({}));
          if (respuesta.status === 401) alSinSesion();
          if (!respuesta.ok || r?.ok === false) {
            const error = Array.isArray(r?.errores) ? r.errores.join(' ') : (typeof r?.error === 'string' ? r.error : 'No se pudo guardar.');
            return { ok: false, codigo: r?.codigo ?? String(respuesta.status), error };
          }
          const vista = await fetchImpl(url('/api/equipo/vista'), { credentials: 'same-origin', cache: 'no-store' });
          const leida = vista.ok ? await vista.json().catch(() => null) : null;
          return { ok: true, resultados: r.resultados ?? [], datos: leida?.datos ?? null };
        } catch {
          return { ok: false, codigo: 'red', error: 'Sin conexión con el servidor.' };
        }
      },
      // Lo suyo (versión 2, tanda 12, GET /api/equipo/mio): el reporte del
      // día y la pregunta semanal de la persona de la sesión.
      async rutinas() {
        try {
          const respuesta = await fetchImpl(url('/api/equipo/mio'), { credentials: 'same-origin', cache: 'no-store' });
          if (respuesta.status === 401) alSinSesion();
          const r = await respuesta.json().catch(() => ({}));
          if (!respuesta.ok || r?.ok === false) return { ok: false, codigo: r?.codigo ?? String(respuesta.status), error: r?.error ?? 'No se pudo leer.' };
          return { ok: true, personaId: r.personaId ?? null, reporte: r.reporte ?? null, pregunta: r.pregunta ?? null };
        } catch {
          return { ok: false, codigo: 'red', error: 'Sin conexión con el servidor.' };
        }
      },
    },
    // Chat del equipo (versión 2, servicios/web/src/chat.js). Cada llamada
    // responde { ok, … } o { ok: false, codigo, error }; nunca lanza.
    chat: {
      async pedir(ruta, { metodo = 'GET', cuerpo } = {}) {
        try {
          const respuesta = await fetchImpl(url(ruta), {
            method: metodo, credentials: 'same-origin', cache: 'no-store',
            ...(cuerpo !== undefined ? { headers: cabecerasDeEscritura(version), body: JSON.stringify(cuerpo) } : {}),
          });
          const r = await respuesta.json().catch(() => ({}));
          if (respuesta.ok && r?.ok !== false) return { ok: true, ...r };
          return { ok: false, estado: respuesta.status, codigo: r?.codigo ?? String(respuesta.status), error: typeof r?.error === 'string' ? r.error : 'No se pudo hablar con el chat.' };
        } catch {
          return { ok: false, codigo: 'red', error: 'Sin conexión con el servidor.' };
        }
      },
      estado() { return this.pedir('/api/chat'); },
      mensajes(canal, { antes = null, limite = null } = {}) {
        const q = new URLSearchParams({ canal, ...(antes ? { antes } : {}), ...(limite ? { limite: String(limite) } : {}) });
        return this.pedir(`/api/chat/mensajes?${q}`);
      },
      // opciones: { respondeA: id del mensaje citado, urgente: true, marca, envio }.
      // `envio` es la clave del mensaje: repetido, el servidor no lo guarda otra vez.
      enviar(canal, texto, { respondeA = null, urgente = false, marca = null, envio = null } = {}) {
        return this.pedir('/api/chat/mensajes', { metodo: 'POST', cuerpo: { canal, texto, ...(respondeA ? { respondeA } : {}), ...(urgente ? { urgente: true } : {}), ...(marca ? { marca } : {}), ...(envio ? { envio } : {}) } });
      },
      // Pone o quita tu reacción (un emoji) en un mensaje.
      // Los mensajes que dicen lo buscado, en las conversaciones propias.
      buscar(texto) { return this.pedir(`/api/chat/buscar?${new URLSearchParams({ texto })}`); },
      reaccionar(mensajeId, emoji) { return this.pedir('/api/chat/reaccion', { metodo: 'POST', cuerpo: { mensajeId, emoji } }); },
      avatar(rasgos) { return this.pedir('/api/chat/avatar', { metodo: 'POST', cuerpo: { rasgos } }); },
      // `hasta`: la hora del último mensaje mostrado. `vistos`: los que estuvieron a la vista.
      leido(canal, { hasta = null, vistos = [] } = {}) { return this.pedir('/api/chat/leido', { metodo: 'POST', cuerpo: { canal, ...(hasta ? { hasta } : {}), vistos } }); },
      editar(id, texto) { return this.pedir('/api/chat/editar', { metodo: 'POST', cuerpo: { id, texto } }); },
      // Una pregunta sin respuesta que ya no hace falta ver.
      quitarPregunta(id) { return this.pedir('/api/chat/quitar-pregunta', { metodo: 'POST', cuerpo: { id } }); },
      borrar(id) { return this.pedir('/api/chat/borrar', { metodo: 'POST', cuerpo: { id } }); },
      // «/tarea …»: el servidor deja el pendiente (o la propuesta del equipo)
      // y publica el mensaje con su tarjeta; luego se traen los datos nuevos.
      // Responder un «/estado»: queda en la bitácora del proyecto y en el chat.
      async responderEstado(canal, preguntaId, opcion, nota = '') {
        const r = await this.pedir('/api/chat/estado', { metodo: 'POST', cuerpo: { canal, preguntaId, opcion, nota } });
        if (r.ok) backend.refrescar?.().catch?.(() => {});
        return r;
      },
      // Guardar un mensaje como observación del proyecto (equipo: propuesta).
      async observacion(canal, mensajeId) {
        const r = await this.pedir('/api/chat/observacion', { metodo: 'POST', cuerpo: { canal, mensajeId } });
        if (r.ok) backend.refrescar?.().catch?.(() => {});
        return r;
      },
      async tarea(canal, texto, { respondeA = null, urgente = false, marca = null, envio = null } = {}) {
        const r = await this.pedir('/api/chat/tarea', { metodo: 'POST', cuerpo: { canal, texto, ...(respondeA ? { respondeA } : {}), ...(urgente ? { urgente: true } : {}), ...(marca ? { marca } : {}), ...(envio ? { envio } : {}) } });
        if (r.ok) backend.refrescar?.().catch?.(() => {});
        return r;
      },
      // «/recordar»: avisa a las personas nombradas; «Confirmo» de quien lo recibe.
      recordar(canal, texto, { respondeA = null, marca = null, envio = null } = {}) {
        return this.pedir('/api/chat/recordar', { metodo: 'POST', cuerpo: { canal, texto, ...(respondeA ? { respondeA } : {}), ...(marca ? { marca } : {}), ...(envio ? { envio } : {}) } });
      },
      // Avisos con la app cerrada, en este dispositivo (lib/avisos-telefono.js).
      claveDeAvisos() { return this.pedir('/api/chat/avisos'); },
      recibirAvisos(direccion) { return this.pedir('/api/chat/avisos', { metodo: 'POST', cuerpo: { direccion } }); },
      dejarAvisos(direccion) { return this.pedir('/api/chat/avisos/quitar', { metodo: 'POST', cuerpo: { direccion } }); },
      reavisar(mensajeId) { return this.pedir('/api/chat/reavisar', { metodo: 'POST', cuerpo: { mensajeId } }); },
      confirmar(mensajeId) { return this.pedir('/api/chat/confirmar', { metodo: 'POST', cuerpo: { mensajeId } }); },
      // Mensajes al instante por WebSocket, solo en la web (misma dirección
      // que la app). Devuelve la función para cerrar, o null si no se puede
      // (la app de escritorio pregunta cada pocos segundos).
      vivo(alEvento) {
        if (!chatEnVivo || base || typeof globalThis.WebSocket !== 'function' || typeof location === 'undefined') return null;
        let ws = null;
        let cerrado = false;
        let ping = null;
        let espera = 1000;
        let yaAbrio = false;
        const abrir = () => {
          if (cerrado) return;
          ws = new globalThis.WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/chat/vivo`);
          ws.onmessage = (e) => { if (e.data !== 'pong') { try { alEvento(JSON.parse(e.data)); } catch { /* mensaje raro: se ignora */ } } };
          ws.onopen = () => {
            espera = 1000;
            ping = setInterval(() => ws?.readyState === 1 && ws.send('ping'), 30000);
            // Tras un corte, lo que llegó mientras tanto se trae de nuevo.
            if (yaAbrio) alEvento({ tipo: 'reconectado' });
            yaAbrio = true;
          };
          ws.onclose = (e) => {
            clearInterval(ping);
            if (cerrado) return;
            // 4001: el servidor pide revalidar el acceso; se reconecta enseguida.
            setTimeout(abrir, e?.code === 4001 ? 0 : espera);
            if (e?.code !== 4001) espera = Math.min(espera * 2, 30000);
          };
        };
        abrir();
        return () => { cerrado = true; clearInterval(ping); try { ws?.close(); } catch { /* ya cerrado */ } };
      },
    },
    etagActual: () => etag,
    generacion: () => generacion,
    soloConsulta: () => soloConsulta,
    versionVieja: () => versionVieja !== null,
  };
  return backend;
}
