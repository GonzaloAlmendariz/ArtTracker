// ArtTracker en la web (Cloudflare Worker).
//
// Sirve la app (build web en ../../app/dist-nube, como assets estáticos) y una API
// pequeña para sus datos, que viven como un JSON en un Durable Object con
// SQLite (plan gratuito) o en R2 si se configura (ver almacen-do.js). Delante va Cloudflare
// Access: sin login por correo no se llega ni a la app ni a la API.
//
//   GET  /api/version            versión mínima para guardar y versión servida (cualquier login)
//   GET  /api/yo                 quién soy, si puedo editar y (si se une) mi persona del equipo
//   GET  /api/datos              datos completos + ETag            (editores)
//   PUT  /api/datos              guardar con If-Match / If-None-Match: *  (editores; primera subida y restaurar)
//   POST /api/cambios            guarda cambios pequeños y los fusiona con lo vigente (editores)
//   POST /api/operaciones        aplica operaciones firmadas por la persona de la sesión (editores)
//   GET  /api/actividad?desde=AAAA-MM-DD&hasta=…&limite=…  registro de actividad (editores)
//   GET  /api/equipo/vista       vista del equipo (coordinación; equipo si está abierta; ver equipo.js)
//   POST /api/equipo/operaciones lo que el equipo puede hacer (lista corta; operaciones/equipo.js)
//   GET  /api/equipo/mio         el reporte del día y la pregunta semanal de quien llama (equipo.js)
//   …    /api/chat/*             chat del equipo (otro Durable Object; ver chat.js)
//   GET  /api/consulta           vista de solo lectura del cronograma (cualquier login)
//   GET  /api/exportar           descarga sin secretos              (editores)
//   GET  /api/respaldos          respaldos por hora                 (editores)
//   GET  /api/respaldos/<id>     un respaldo                        (editores)
//   GET  /api/claves             claves de API (sin hash)          (editores)
//   POST /api/claves             crea una; la clave se ve una vez  (editores)
//   POST /api/claves/<id>/revocar                                  (editores)
//   GET  /api/reporte/estado     servicio del reporte del equipo    (editores)
//   PUT  /api/reporte/hojas      publica las hojas de la semana     (editores)
//   GET  /api/reporte/reportes|avisos?desde=AAAA-MM-DD             (editores)
//   *    /api/v1/*, /mcp         API abierta y MCP, con clave (ver modulos.js)
//   GET  /entrar#<token>         canjea un enlace personal (sin Access; ver enlaces.js)
//   POST /api/entrar | /api/salir                                   (sin sesión previa)
//   GET  /api/enlaces            enlaces personales (sin hash)     (editores)
//   POST /api/enlaces            crea uno (con personaId opcional); el enlace se ve una vez (editores)
//   POST /api/enlaces/<id>/revocar                                 (editores)
//   …    /api/calendario/*      Google Calendar y Meet: conectar, invitar, cancelar (editores; calendario-google.js)
//   …    /api/gmail/*           Gmail: conectar la cuenta que envía los recordatorios (editores; gmail.js)
import { accesoAbierto, quienLlama } from './acceso.js';
import { correoCuentaServicio, lecturaDeProyecto, modoDrive } from './drive.js';
import {
  borrarCookieDrive, desconectar as desconectarDrive, empezarConexion, entornoDrive, estadoConexion, paginaVuelta,
  politicaVuelta, puedeConectarDrive, RUTA_VUELTA, terminarConexion,
} from './drive-conexion.js';
import {
  borrarCookieCalendario, cancelarEventoGoogle, desconectarCalendario, empezarConexionCalendario, ErrorCalendario, estadoCalendario,
  guardarEventoGoogle, paginaVueltaCalendario, puedeConectarCalendario, RUTA_VUELTA_CALENDARIO, terminarConexionCalendario,
} from './calendario-google.js';
import {
  borrarCookieGmail, desconectarGmail, empezarConexionGmail, estadoGmail, paginaVueltaGmail, puedeConectarGmail, RUTA_VUELTA_GMAIL,
  terminarConexionGmail,
} from './gmail.js';
import { avisarCambio, guardarNovedades, rutaNovedades } from './novedades.js';
import { tareaProgramada } from './programado.js';
import { interesadosEnProyecto, novedadesDeDrive } from '../../../app/src/lib/novedades.js';
import {
  cerrarSesionesGoogle, cookieNonce, borrarNonce, entrarConGoogle, googleActivo, listarSesionesGoogle, nuevoNonce, quienPorGoogle,
} from './google.js';
import { bucketDe } from './almacen-do.js';
import { rutaEquipo } from './equipo.js';
import { archivoDeOtroProducto, rutaArchivos, rutaArchivosV1 } from './archivos.js';
import { participaEn, permisoDelEquipo, personaActiva } from '../../../app/src/lib/operaciones/equipo.js';
import { leerEspacio } from '../../../app/src/lib/espacio.js';
import { avisarEnElChat, rutaChat } from './chat.js';
import { avisarEntrega, avisarPedido, rutaDevoluciones } from './devoluciones.js';
import {
  abrirSesion, cerrarSesion, crearEnlace, enlacesActivos, leerSesion, listarEnlaces, paginaEntrar, politicaEntrar, quienPorSesion, revocarEnlace,
} from './enlaces.js';
import { escribir, leer, leerRespaldo, listarRespaldos } from './datos.js';
import { almacenR2, crearClave, leerClaves, listarClaves, modulos, revocarClave } from './modulos.js';
import { chatDO } from './chat-do.js';
import { listarActividad, rangoDe, registrarActividad } from './actividad.js';
import { aplicarCambios, objetivoDeCambios, resumirCambios, validarCambios } from '../../../app/src/lib/cambios.js';
import { personaPorId, quienEs } from '../../../app/src/lib/identidad.js';
import { autenticadorPorClaves, crearServicio, ErrorServicio } from '../../../app/src/lib/operaciones/servicio.js';
import { ESTADO_POR_CODIGO, leerCuerpo } from '../../../app/src/lib/operaciones/http.js';
import { estadoReporte, leerDelReporte, publicarHojas } from './reporte.js';
import { quitarSecretos } from '../../../app/src/lib/secretos.js';
import { CABECERA_VERSION, versionAlcanza } from '../../../app/src/lib/version-app.js';
import { VERSION_SERVIDA, versionMinima } from './version.js';
import { redactarSnapshot } from '../../../app/src/lib/web-snapshot.js';

// Distingue a quien entró sin decir su correo: la app guarda aparte lo que a
// cada persona le falta enviar (app/src/lib/por-enviar.js).
const CABECERA_QUIEN = 'x-arttracker-quien';
async function marcaDe(correo) {
  const suma = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(correo ?? '').toLowerCase()));
  return [...new Uint8Array(suma)].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('');
}
const CABECERAS = {
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'x-robots-tag': 'noindex',
};

const json = (cuerpo, estado = 200, extra = {}) => new Response(JSON.stringify(cuerpo), {
  status: estado,
  headers: { ...CABECERAS, 'content-type': 'application/json; charset=utf-8', ...extra },
});
const error = (mensaje, estado) => json({ ok: false, error: mensaje }, estado);

// Versión mínima para escribir: ver version.js. (No se exporta desde aquí:
// el módulo principal de un Worker solo puede exportar manejadores y clases;
// exportar un texto impide que el Worker arranque.)
const MENSAJE_VERSION_VIEJA = 'Hay una versión nueva de ArtTracker. Recarga para seguir guardando.';
function versionVieja(request, env) {
  if (versionAlcanza(request.headers.get(CABECERA_VERSION), versionMinima(env))) return null;
  return json({ ok: false, codigo: 'version_vieja', error: MENSAJE_VERSION_VIEJA, errores: [MENSAJE_VERSION_VIEJA], minima: versionMinima(env) }, 426);
}

// Access usa cookie: una página ajena podría disparar un PUT con ella. Las
// escrituras solo se aceptan desde la propia app.
function mismoOrigen(request) {
  const sitio = request.headers.get('sec-fetch-site');
  if (sitio) return sitio === 'same-origin';
  const origen = request.headers.get('origin');
  return !origen || origen === new URL(request.url).origin;
}

async function datosDe(bucket) {
  const leido = await leer(bucket);
  return leido ? { datos: JSON.parse(leido.texto), etag: leido.etag, texto: leido.texto } : null;
}

// La persona del equipo que corresponde a la sesión: se une leyendo los
// datos en cada petición (un cambio de correo en la persona se nota en la
// siguiente). Con acceso abierto no se une a nadie: cualquiera con la
// dirección entra como el primer editor, y firmar con su persona sería falso.
async function identidadDe(env, usuario, datos) {
  if (usuario.abierto) return { correo: usuario.correo ?? null, editor: usuario.editor === true, personaId: null, nombre: null };
  let fuente = datos;
  if (fuente === undefined) {
    try { fuente = (await datosDe(bucketDe(env)))?.datos ?? null; } catch { fuente = null; }
  }
  return quienEs(fuente, usuario);
}
const quienDe = ({ correo, personaId, nombre }) => ({ correo, personaId, nombre });
// Rol de quien llama: «Entrar con Google» lo trae; el resto se deduce de si edita.
const rolDe = (usuario) => usuario.rol ?? (usuario.editor ? 'coordinacion' : 'equipo');

// Cambios de acceso (enlaces, claves) al registro de actividad. No lanza.
async function registrarAcceso(env, usuario, { accion, objetivo, resumen }) {
  try {
    const quien = quienDe(await identidadDe(env, usuario));
    await registrarActividad(bucketDe(env), { quien, canal: 'acceso', accion, objetivo, resumen });
  } catch (e) {
    console.error('No se pudo registrar el cambio de acceso:', e);
  }
}

// Mismo formato de respuesta que la API v1 (operaciones/http.js).
const ESTADOS_SESION = { ...ESTADO_POR_CODIGO, conflicto_version: 412, demasiado_grande: 413 };
const errorV1 = (estado, codigo, mensaje, extra) => json({ ok: false, codigo, errores: [].concat(mensaje) }, estado, extra);
const conVersion = (version) => (version != null ? { etag: `"${version}"` } : {});

// POST /api/operaciones: la app web guarda por operaciones, firmadas con la
// persona de la sesión (nunca con «Mi perfil», que es un ajuste compartido).
async function operacionesDeSesion(request, env, usuario, { delEquipo = false, ctx, fetchImpl } = {}) {
  if (!String(request.headers.get('content-type') ?? '').includes('application/json')) {
    return errorV1(415, 'invalida', 'Las operaciones deben enviarse como JSON.');
  }
  try {
    const cuerpo = await leerCuerpo(request);
    const bucket = bucketDe(env);
    // La primera lectura sirve para saber quién firma y la reusa el servicio
    // (si hay conflicto, los reintentos vuelven a leer).
    let primera = await almacenR2(bucket).leer();
    const yo = await identidadDe(env, usuario, primera.datos);
    const quien = quienDe(yo);
    const base = almacenR2(bucket, { quien });
    // Lo leído por versión: al escribir, la bandeja de novedades compara
    // contra lo que había (novedades.js).
    const leidos = new Map();
    const almacen = {
      leer: async () => {
        const r = primera ?? await base.leer();
        primera = null;
        leidos.set(r.version, r.datos);
        return r;
      },
      escribir: async (pedido) => {
        const r = await base.escribir(pedido);
        await avisarCambio(env, leidos.get(pedido.versionAnterior), pedido.datos, usuario);
        await avisarEnElChat(env, leidos.get(pedido.versionAnterior), pedido.datos, usuario);
        // El correo a coordinación no hace esperar a quien envió su versión o su pedido.
        for (const avisar of [avisarEntrega, avisarPedido]) {
          const correo = avisar(env, leidos.get(pedido.versionAnterior), pedido.datos, usuario, { origen: new URL(request.url).origin, fetchImpl });
          if (ctx?.waitUntil) ctx.waitUntil(correo);
          else await correo; // eslint-disable-line no-await-in-loop
        }
        return r;
      },
    };
    const servicio = crearServicio({ almacen });
    const pedidos = (Array.isArray(cuerpo.operaciones) ? cuerpo.operaciones : [])
      .map((p) => ({ op: p?.op, args: p?.args ?? {}, motivo: p?.motivo }));
    // Lo del equipo (tanda 7): solo la lista corta, cada una sobre lo que le
    // toca a la persona de la sesión, y con la app abierta al equipo.
    if (delEquipo) {
      const datosAhora = primera?.datos ?? null;
      // Con el acceso abierto nadie entra como equipo: no se firma con nadie.
      if (usuario.abierto && rolDe(usuario) !== 'coordinacion') {
        return errorV1(403, 'acceso_abierto', 'Con el acceso abierto la app no se abre al equipo.');
      }
      if (rolDe(usuario) !== 'coordinacion' && !leerEspacio(datosAhora).equipoAbierto) {
        return errorV1(403, 'equipo_cerrado', 'La app todavía no está abierta al equipo.');
      }
      if (!yo.personaId) return errorV1(403, 'no_permitida', 'Tu correo no corresponde a una persona del equipo.');
      for (const { args } of pedidos.filter((p) => p.op === 'equipo.enviar_version')) {
        // eslint-disable-next-line no-await-in-loop
        const ajeno = await archivoDeOtroProducto(bucket, args);
        if (ajeno) return errorV1(409, 'conflicto', ajeno);
      }
    }
    // Lo del equipo se vuelve a autorizar con los datos de cada intento: si
    // coordinación reasignó el producto entre medio, el reintento se niega.
    const autorizar = delEquipo ? (datos) => {
      if (rolDe(usuario) !== 'coordinacion' && !leerEspacio(datos).equipoAbierto) return 'La app todavía no está abierta al equipo.';
      for (const [indice, pedido] of pedidos.entries()) {
        const motivo = permisoDelEquipo(datos, yo.personaId, pedido);
        if (motivo) return `operación ${indice} (${pedido.op}): ${motivo}`;
      }
      return null;
    } : null;
    const vistaPrevia = cuerpo.vistaPrevia === true;
    const ifMatch = request.headers.get('if-match')?.replace(/^W\//, '').replace(/"/g, '') || null;
    const versionEsperada = cuerpo.version != null ? String(cuerpo.version).replace(/"/g, '') : ifMatch;
    const r = await servicio.ejecutar(pedidos, {
      vistaPrevia, autor: yo.nombre ?? yo.correo, autorId: yo.personaId, canal: 'sesion', versionEsperada, autorizar,
    });
    if (!r.ok) {
      return errorV1(ESTADOS_SESION[r.codigo] ?? 400, r.codigo,
        r.indice != null ? r.errores.map((e) => `operación ${r.indice} (${r.op}): ${e}`) : r.errores, conVersion(r.version));
    }
    return json({ ok: true, vista_previa: vistaPrevia, resultados: r.resultados, lineas: r.lineas, version: r.version }, 200, conVersion(r.version));
  } catch (e) {
    if (e instanceof ErrorServicio || ESTADOS_SESION[e?.codigo]) {
      return errorV1(ESTADOS_SESION[e.codigo] ?? 400, e.codigo, e.message, conVersion(e.version));
    }
    throw e;
  }
}

// Un guardado completo (PUT /api/datos) al registro de actividad. La persona
// se une con los datos recién guardados. Nunca hace fallar el guardado.
async function registrarGuardado(env, usuario, texto, crear) {
  try {
    let datos = null;
    try { datos = JSON.parse(texto); } catch { datos = null; }
    const quien = quienDe(await identidadDe(env, usuario, datos));
    const kb = Math.max(1, Math.round(new TextEncoder().encode(texto).length / 1024));
    await registrarActividad(bucketDe(env), {
      quien, canal: 'guardado', accion: 'guardado_completo', objetivo: null,
      resumen: `${crear ? 'Primera subida de los datos' : 'Guardó los datos completos'} (${kb} KB)`,
    });
  } catch (e) {
    console.error('No se pudo registrar el guardado:', e);
  }
}

// POST /api/cambios: la app web guarda por cambios pequeños (app/src/lib/cambios.js)
// calculados contra la versión que leyó (`base`). Si lo vigente sigue siendo
// esa versión se aplican directo; si otro guardó en medio se aplican sobre lo
// vigente (fusión) y se devuelve el resultado para que la app lo adopte. Lo
// que ya no existe (otro lo borró) se descarta y se informa. No migra: guarda
// lo aplicado; la app migra al leer.
const TOPE_CAMBIOS = 4 * 1024 * 1024;
const REINTENTOS_CAMBIOS = 3;
const sinComillas = (etag) => String(etag ?? '').replace(/^W\//, '').replace(/"/g, '');

async function registrarCambios(env, usuario, datos, cambios, descartados) {
  try {
    const quien = quienDe(await identidadDe(env, usuario, datos));
    const resumen = `${resumirCambios(cambios)}${descartados.length ? ` (${descartados.length} sin aplicar: lo que cambiaban ya no existía)` : ''}`;
    await registrarActividad(bucketDe(env), {
      quien, canal: 'guardado', accion: 'cambios', objetivo: objetivoDeCambios(cambios), resumen,
    });
  } catch (e) {
    console.error('No se pudo registrar el guardado por cambios:', e);
  }
}

async function cambiosDeSesion(request, env, usuario) {
  if (!String(request.headers.get('content-type') ?? '').includes('application/json')) {
    return error('Los cambios deben enviarse como JSON.', 415);
  }
  if (Number(request.headers.get('content-length') ?? 0) > TOPE_CAMBIOS) return error('Demasiados cambios en un solo guardado.', 413);
  const texto = await request.text();
  if (new TextEncoder().encode(texto).length > TOPE_CAMBIOS) return error('Demasiados cambios en un solo guardado.', 413);
  let cuerpo;
  try { cuerpo = JSON.parse(texto || '{}'); } catch { return error('JSON no válido.', 400); }
  const problema = validarCambios(cuerpo?.cambios);
  if (problema) return error(problema, 400);
  const { cambios } = cuerpo;
  const base = sinComillas(cuerpo.base);
  const bucket = bucketDe(env);
  for (let intento = 0; intento <= REINTENTOS_CAMBIOS; intento += 1) {
    // eslint-disable-next-line no-await-in-loop
    const leido = await leer(bucket);
    if (!leido) return error('Todavía no hay datos guardados: sube los datos completos primero.', 409);
    const vigente = JSON.parse(leido.texto);
    const fusionado = !base || sinComillas(leido.etag) !== base;
    const { datos, descartados, choques } = aplicarCambios(vigente, cambios);
    const responder = (version) => json({
      ok: true, version, fusionado, descartados, ...(choques.length ? { choques } : {}), ...(fusionado ? { datos } : {}),
    }, 200, { etag: version });
    if (datos === vigente) return responder(leido.etag); // nada que escribir
    // eslint-disable-next-line no-await-in-loop
    const r = await escribir(bucket, JSON.stringify(datos), { etag: leido.etag });
    if (r.ok) {
      // eslint-disable-next-line no-await-in-loop
      await registrarCambios(env, usuario, datos, cambios, descartados);
      // eslint-disable-next-line no-await-in-loop
      await avisarCambio(env, vigente, datos, usuario);
      // eslint-disable-next-line no-await-in-loop
      await avisarEnElChat(env, vigente, datos, usuario);
      return responder(r.etag);
    }
    if (r.estado !== 412) return error(r.error, r.estado);
  }
  return json({ ok: false, codigo: 'conflicto_version', error: 'Hubo muchos guardados a la vez. Se reintentará.' }, 409);
}

async function api(request, env, usuario, ruta, { fetchImpl: fetchDrive, ctx } = {}) {
  const metodo = request.method;
  const soloEditor = () => (usuario.editor ? null : error('Tu acceso puede consultar, pero no editar.', 403));
  { const deEquipo = await rutaEquipo(request, env, usuario, ruta); if (deEquipo) return deEquipo; } // vista del equipo (equipo.js)
  { const deChat = await rutaChat(request, env, usuario, ruta, { ctx, ...(fetchDrive ? { fetchImpl: fetchDrive } : {}) }); if (deChat) return deChat; } // chat del equipo (chat.js)
  { const deDevolucion = await rutaDevoluciones(request, env, usuario, ruta, fetchDrive ? { fetchImpl: fetchDrive } : {}); if (deDevolucion) return deDevolucion; } // correo al devolver (devoluciones.js)
  { const deNovedades = await rutaNovedades(request, env, usuario, ruta); if (deNovedades) return deNovedades; } // bandeja de novedades (novedades.js)
  { // archivos que se entregan con una versión (archivos.js)
    const deArchivos = await rutaArchivos(request, env, usuario, ruta, { mismoOrigen, versionVieja, identidadDe });
    if (deArchivos) return deArchivos;
  }

  if (ruta === '/api/version' && metodo === 'GET') {
    return json({ ok: true, minima: versionMinima(env), servida: VERSION_SERVIDA });
  }

  if (ruta === '/api/yo' && metodo === 'GET') {
    const yo = await identidadDe(env, usuario);
    return json({
      ok: true, correo: usuario.correo, editor: usuario.editor, rol: rolDe(usuario),
      ...(yo.personaId ? { personaId: yo.personaId, nombre: yo.nombre } : {}),
      ...(usuario.abierto ? { abierto: true } : {}),
    });
  }

  // Lo que el equipo puede hacer (tanda 7): la lista corta de
  // operaciones/equipo.js, firmada con su persona. Coordinación también puede
  // usarla (para probar «Ver como equipo»).
  if (ruta === '/api/equipo/operaciones') {
    if (metodo !== 'POST') return errorV1(405, 'metodo', 'Método no permitido.', { allow: 'POST' });
    if (!mismoOrigen(request)) return errorV1(403, 'no_permitida', 'Solo la propia app puede guardar.');
    const vieja = versionVieja(request, env);
    if (vieja) return vieja;
    return operacionesDeSesion(request, env, usuario, { delEquipo: true, ctx, fetchImpl: fetchDrive });
  }

  if (ruta === '/api/operaciones') {
    if (metodo !== 'POST') return errorV1(405, 'metodo', 'Método no permitido.', { allow: 'POST' });
    if (!usuario.editor) return errorV1(403, 'no_permitida', 'Tu acceso puede consultar, pero no editar.');
    if (!mismoOrigen(request)) return errorV1(403, 'no_permitida', 'Solo la propia app puede guardar.');
    const vieja = versionVieja(request, env);
    if (vieja) return vieja;
    return operacionesDeSesion(request, env, usuario);
  }

  if (ruta === '/api/cambios') {
    if (metodo !== 'POST') return error('Método no permitido.', 405);
    const bloqueo = soloEditor();
    if (bloqueo) return bloqueo;
    if (!mismoOrigen(request)) return error('Solo la propia app puede guardar.', 403);
    const vieja = versionVieja(request, env);
    if (vieja) return vieja;
    return cambiosDeSesion(request, env, usuario);
  }

  if (ruta === '/api/actividad') {
    const bloqueo = soloEditor();
    if (bloqueo) return bloqueo;
    if (metodo !== 'GET') return error('Método no permitido.', 405);
    const rango = rangoDe(new URL(request.url).searchParams);
    if (rango.error) return error(rango.error, 400);
    const { actividad, truncado } = await listarActividad(bucketDe(env), rango);
    return json({ ok: true, desde: rango.desde, hasta: rango.hasta, actividad, truncado });
  }

  if (ruta === '/api/datos') {
    const bloqueo = soloEditor();
    if (bloqueo) return bloqueo;
    if (metodo === 'GET') {
      const leido = await leer(bucketDe(env));
      if (!leido) return error('Todavía no hay datos guardados.', 404);
      // La app pregunta cada tanto si hubo cambios: sin cambios, 304 y sin cuerpo.
      const conocida = request.headers.get('if-none-match');
      if (conocida && sinComillas(conocida) === sinComillas(leido.etag)) {
        return new Response(null, { status: 304, headers: { ...CABECERAS, etag: leido.etag } });
      }
      return new Response(leido.texto, {
        headers: { ...CABECERAS, 'content-type': 'application/json; charset=utf-8', etag: leido.etag, [CABECERA_QUIEN]: await marcaDe(usuario.correo) },
      });
    }
    if (metodo === 'PUT') {
      if (!mismoOrigen(request)) return error('Solo la propia app puede guardar.', 403);
      const vieja = versionVieja(request, env);
      if (vieja) return vieja;
      if (!String(request.headers.get('content-type') ?? '').includes('application/json')) {
        return error('Los datos deben enviarse como JSON.', 415);
      }
      const crear = request.headers.get('if-none-match') === '*';
      const etag = request.headers.get('if-match');
      const texto = await request.text();
      // Lo que había, para la bandeja de novedades (solo si es lo que se reemplaza).
      const previo = crear ? null : await leer(bucketDe(env));
      const resultado = await escribir(bucketDe(env), texto, crear ? { crear } : { etag });
      if (!resultado.ok) return error(resultado.error, resultado.estado);
      await registrarGuardado(env, usuario, texto, crear);
      if (previo && sinComillas(previo.etag) === sinComillas(etag)) {
        try {
          const antes = JSON.parse(previo.texto);
          const despues = JSON.parse(texto);
          await avisarCambio(env, antes, despues, usuario);
          await avisarEnElChat(env, antes, despues, usuario);
        } catch (e) { console.error(e); }
      }
      return json({ ok: true }, 200, { etag: resultado.etag });
    }
    return error('Método no permitido.', 405);
  }

  if (ruta === '/api/consulta' && metodo === 'GET') {
    const actual = await datosDe(bucketDe(env));
    return json({ ok: true, datos: actual ? redactarSnapshot(quitarSecretos(actual.datos)) : null });
  }

  if (ruta === '/api/exportar' && metodo === 'GET') {
    const bloqueo = soloEditor();
    if (bloqueo) return bloqueo;
    const actual = await datosDe(bucketDe(env));
    if (!actual) return error('Todavía no hay datos guardados.', 404);
    const fecha = new Date(Date.now() - 5 * 3600000).toISOString().slice(0, 10);
    return new Response(JSON.stringify(quitarSecretos(actual.datos), null, 2), {
      headers: {
        ...CABECERAS,
        'content-type': 'application/json; charset=utf-8',
        'content-disposition': `attachment; filename="arttracker-export-${fecha}.json"`,
      },
    });
  }

  if (ruta === '/api/respaldos' && metodo === 'GET') {
    const bloqueo = soloEditor();
    if (bloqueo) return bloqueo;
    return json({ ok: true, respaldos: await listarRespaldos(bucketDe(env)) });
  }

  const respaldo = ruta.match(/^\/api\/respaldos\/([^/]+)$/);
  if (respaldo && metodo === 'GET') {
    const bloqueo = soloEditor();
    if (bloqueo) return bloqueo;
    const texto = await leerRespaldo(bucketDe(env), decodeURIComponent(respaldo[1]));
    if (!texto) return error('Ese respaldo no existe.', 404);
    return new Response(texto, { headers: { ...CABECERAS, 'content-type': 'application/json; charset=utf-8' } });
  }

  if (ruta.startsWith('/api/reporte/')) {
    const bloqueo = soloEditor();
    if (bloqueo) return bloqueo;
    const desde = new URL(request.url).searchParams.get('desde');
    if (ruta === '/api/reporte/estado' && metodo === 'GET') return json(await estadoReporte(env));
    if (ruta === '/api/reporte/hojas' && metodo === 'PUT') {
      if (!mismoOrigen(request)) return error('Solo la propia app puede publicar.', 403);
      let paquete = {};
      try { paquete = JSON.parse((await request.text()) || '{}'); } catch { return error('JSON no válido.', 400); }
      return json(await publicarHojas(env, paquete));
    }
    if (ruta === '/api/reporte/reportes' && metodo === 'GET') return json(await leerDelReporte(env, 'reportes', desde));
    if (ruta === '/api/reporte/avisos' && metodo === 'GET') return json(await leerDelReporte(env, 'avisos', desde));
    return error('No existe esa ruta.', 404);
  }

  if (ruta === '/api/claves' || ruta.startsWith('/api/claves/')) {
    const bloqueo = soloEditor();
    if (bloqueo) return bloqueo;
    if (metodo !== 'GET' && !mismoOrigen(request)) return error('Solo la propia app puede cambiar claves.', 403);
    if (ruta === '/api/claves' && metodo === 'GET') return json({ ok: true, claves: await listarClaves(bucketDe(env)) });
    if (ruta === '/api/claves' && metodo === 'POST') {
      let cuerpo = {};
      try { cuerpo = JSON.parse((await request.text()) || '{}'); } catch { return error('JSON no válido.', 400); }
      const r = await crearClave(bucketDe(env), { nombre: cuerpo.nombre, alcance: cuerpo.alcance, creadaPor: usuario.correo });
      if (!r.ok) return error(r.error, r.estado);
      await registrarAcceso(env, usuario, {
        accion: 'clave_creada', objetivo: { tipo: 'clave', id: r.datos.id },
        resumen: `Clave de API "${r.datos.nombre}" (${r.datos.alcance.join(', ')})`,
      });
      return json({ ok: true, clave: r.clave, datos: r.datos }, 201);
    }
    const revocar = ruta.match(/^\/api\/claves\/([^/]+)\/revocar$/);
    if (revocar && metodo === 'POST') {
      const r = await revocarClave(bucketDe(env), decodeURIComponent(revocar[1]));
      if (!r.ok) return error(r.error, r.estado);
      await registrarAcceso(env, usuario, { accion: 'clave_revocada', objetivo: { tipo: 'clave', id: r.datos.id }, resumen: `Revocó la clave "${r.datos.nombre}"` });
      return json({ ok: true, datos: r.datos });
    }
    return error('Método no permitido.', 405);
  }

  // Drive (tanda 5): estado de la conexión y lectura de la carpeta de cada
  // proyecto con su mapa. Coordinación todo; el equipo, solo leer (abajo).
  if (ruta === '/api/drive' || ruta.startsWith('/api/drive/')) {
    // El equipo (tanda 7) solo lee la carpeta de un proyecto en que participa,
    // para adjuntar el archivo al enviar una versión. Ni el estado de la
    // conexión ni «Actualizar ahora»: eso sigue siendo de coordinación.
    const lecturaDelEquipo = !usuario.editor && metodo === 'GET' && /^\/api\/drive\/proyectos\/[^/]+$/.test(ruta);
    const bloqueo = lecturaDelEquipo ? null : soloEditor();
    if (bloqueo) return bloqueo;
    // La conexión hecha desde la app (drive-conexion.js) completa el entorno.
    const envD = await entornoDrive(env, bucketDe(env));
    if (ruta === '/api/drive' && metodo === 'GET') {
      const modo = modoDrive(envD);
      return json({
        ok: true, conectado: Boolean(modo), modo, ...(modo === 'cuenta_servicio' ? { correo: correoCuentaServicio(envD) } : {}),
        ...(await estadoConexion(env, bucketDe(env))),
      });
    }
    // «Conectar Drive» y «Desconectar» desde Ajustes (solo coordinación).
    if (ruta === '/api/drive/conectar' || ruta === '/api/drive/desconectar') {
      if (metodo !== 'POST') return error('Método no permitido.', 405);
      if (!mismoOrigen(request)) return error('Solo la propia app puede conectar Drive.', 403);
      if (!puedeConectarDrive(env)) return error('Falta configurar el cliente de Google (GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET).', 409);
      if (ruta === '/api/drive/desconectar') {
        const r = await desconectarDrive(bucketDe(env), fetchDrive ? { fetchImpl: fetchDrive } : {});
        if (r.habia) await registrarAcceso(env, usuario, { accion: 'drive_desconectado', objetivo: { tipo: 'drive', id: r.cuenta ?? 'drive' }, resumen: `Desconectó Drive${r.cuenta ? ` (${r.cuenta})` : ''}` });
        return json({ ok: true });
      }
      const r = await empezarConexion(request, env, bucketDe(env), usuario);
      return json({ ok: true, url: r.url }, 200, { 'set-cookie': r.cookie });
    }
    const m = ruta.match(/^\/api\/drive\/proyectos\/([^/]+)(\/actualizar)?$/);
    if (!m) return error('No existe esa ruta.', 404);
    const forzar = Boolean(m[2]);
    if (forzar ? metodo !== 'POST' : metodo !== 'GET') return error('Método no permitido.', 405);
    if (forzar && !mismoOrigen(request)) return error('Solo la propia app puede pedir una lectura.', 403);
    const actual = await datosDe(bucketDe(env));
    const proyectoId = decodeURIComponent(m[1]);
    const proyecto = (actual?.datos?.proyectos ?? []).find((p) => p.id === proyectoId);
    if (!proyecto) return error('No existe ese proyecto.', 404);
    if (lecturaDelEquipo) {
      if (usuario.abierto || !leerEspacio(actual.datos).equipoAbierto) return error('La app todavía no está abierta al equipo.', 403);
      const yo = await identidadDe(env, usuario, actual.datos);
      if (!personaActiva(actual.datos, yo.personaId) || !participaEn(actual.datos, proyecto, yo.personaId)) {
        return error('Solo ves los archivos de los proyectos en que participas.', 403);
      }
    }
    if (!modoDrive(envD)) return json({ ok: false, codigo: 'sin_configurar', error: 'Drive no está conectado en el servidor.' }, 409);
    const r = await lecturaDeProyecto(bucketDe(env), envD, {
      proyecto, ajustes: actual.datos.ajustes, forzar, ...(fetchDrive ? { fetchImpl: fetchDrive } : {}),
      // Lo que llegó a Drive desde la última lectura va a la bandeja de novedades.
      alRenovar: async (anterior, lectura) => guardarNovedades(bucketDe(env), novedadesDeDrive(anterior, lectura, {
        proyecto, para: interesadosEnProyecto(actual.datos, proyecto.id),
      })),
    });
    if (!r.lectura) return json({ ok: false, codigo: r.error?.codigo ?? 'drive', error: r.error?.mensaje ?? 'No se pudo leer Drive.' }, 502);
    return json({ ok: true, ...r });
  }

  // Google Calendar y Meet (calendario-google.js): conectar la cuenta de
  // coordinación, crear o actualizar el evento con invitados y cancelarlo.
  if (ruta === '/api/calendario' || ruta.startsWith('/api/calendario/')) {
    const bloqueo = soloEditor();
    if (bloqueo) return bloqueo;
    const bucket = bucketDe(env);
    const conFetch = fetchDrive ? { fetchImpl: fetchDrive } : {};
    if (ruta === '/api/calendario') {
      if (metodo !== 'GET') return error('Método no permitido.', 405);
      return json({ ok: true, ...(await estadoCalendario(env, bucket)) });
    }
    if (metodo !== 'POST') return error('Método no permitido.', 405);
    if (!mismoOrigen(request)) return error('Solo la propia app puede usar Google Calendar.', 403);
    if (!puedeConectarCalendario(env)) return error('Falta configurar el cliente de Google (GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET).', 409);
    if (ruta === '/api/calendario/conectar') {
      const r = await empezarConexionCalendario(request, env, bucket, usuario);
      return json({ ok: true, url: r.url }, 200, { 'set-cookie': r.cookie });
    }
    if (ruta === '/api/calendario/desconectar') {
      const r = await desconectarCalendario(bucket, conFetch);
      if (r.habia) await registrarAcceso(env, usuario, { accion: 'calendario_desconectado', objetivo: { tipo: 'calendario', id: r.cuenta ?? 'calendario' }, resumen: `Desconectó Google Calendar${r.cuenta ? ` (${r.cuenta})` : ''}` });
      return json({ ok: true });
    }
    if (ruta === '/api/calendario/eventos' || ruta === '/api/calendario/eventos/cancelar') {
      let cuerpo;
      try { cuerpo = await request.json(); } catch { return error('El cuerpo no es JSON válido.', 400); }
      try {
        if (ruta === '/api/calendario/eventos/cancelar') return json(await cancelarEventoGoogle(env, bucket, cuerpo ?? {}, conFetch));
        const r = await guardarEventoGoogle(env, bucket, cuerpo ?? {}, conFetch);
        return json({ ok: true, ...r });
      } catch (e) {
        if (e instanceof ErrorCalendario) return json({ ok: false, codigo: e.codigo, error: e.message }, e.estado);
        throw e;
      }
    }
    return error('No existe esa ruta.', 404);
  }

  // Gmail (gmail.js): la cuenta de coordinación que envía los recordatorios.
  if (ruta === '/api/gmail' || ruta.startsWith('/api/gmail/')) {
    const bloqueo = soloEditor();
    if (bloqueo) return bloqueo;
    const bucket = bucketDe(env);
    if (ruta === '/api/gmail') {
      if (metodo !== 'GET') return error('Método no permitido.', 405);
      return json({ ok: true, ...(await estadoGmail(env, bucket)) });
    }
    if (ruta !== '/api/gmail/conectar' && ruta !== '/api/gmail/desconectar') return error('No existe esa ruta.', 404);
    if (metodo !== 'POST') return error('Método no permitido.', 405);
    if (!mismoOrigen(request)) return error('Solo la propia app puede conectar Gmail.', 403);
    // Con la web abierta sin sesión, cualquiera podría conectar o quitar la cuenta.
    if (usuario.abierto) return error('Para conectar Gmail hay que entrar con tu cuenta.', 403);
    if (!puedeConectarGmail(env)) return error('Falta configurar el cliente de Google (GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET).', 409);
    if (ruta === '/api/gmail/conectar') {
      const r = await empezarConexionGmail(request, env, bucket, usuario);
      return json({ ok: true, url: r.url }, 200, { 'set-cookie': r.cookie });
    }
    const r = await desconectarGmail(bucket, fetchDrive ? { fetchImpl: fetchDrive } : {});
    if (r.habia) await registrarAcceso(env, usuario, { accion: 'gmail_desconectado', objetivo: { tipo: 'gmail', id: r.cuenta ?? 'gmail' }, resumen: `Desconectó Gmail${r.cuenta ? ` (${r.cuenta})` : ''}` });
    return json({ ok: true });
  }

  // Sesiones abiertas con Google: verlas y cerrarlas (solo coordinación).
  if (ruta === '/api/sesiones' || ruta === '/api/sesiones/cerrar') {
    const bloqueo = soloEditor();
    if (bloqueo) return bloqueo;
    if (!googleActivo(env)) return error('"Entrar con Google" no está configurado.', 404);
    const bucket = bucketDe(env);
    if (ruta === '/api/sesiones' && metodo === 'GET') {
      const datos = (await datosDe(bucket))?.datos ?? null;
      return json({ ok: true, sesiones: await listarSesionesGoogle(bucket, env, datos) });
    }
    if (ruta === '/api/sesiones/cerrar' && metodo === 'POST') {
      if (!mismoOrigen(request)) return error('Solo la propia app puede cerrar sesiones.', 403);
      let cuerpo = {};
      try { cuerpo = JSON.parse((await request.text()) || '{}'); } catch { return error('JSON no válido.', 400); }
      const id = typeof cuerpo.id === 'string' ? cuerpo.id : null;
      const correo = typeof cuerpo.correo === 'string' ? cuerpo.correo : null;
      if (!id && !correo) return error('Di qué sesión cerrar (id) o de quién (correo).', 400);
      const cerradas = await cerrarSesionesGoogle(bucket, { id, correo });
      if (cerradas) {
        await registrarAcceso(env, usuario, {
          accion: 'sesiones_cerradas', objetivo: { tipo: 'sesion', id: id ?? correo },
          resumen: id ? 'Cerró una sesión de Google' : `Cerró ${cerradas === 1 ? 'la sesión' : `las ${cerradas} sesiones`} de ${correo}`,
        });
      }
      return json({ ok: true, cerradas });
    }
    return error('Método no permitido.', 405);
  }

  if (ruta === '/api/enlaces' || ruta.startsWith('/api/enlaces/')) {
    const bloqueo = soloEditor();
    if (bloqueo) return bloqueo;
    if (!enlacesActivos(env)) return error('Los enlaces personales no están configurados.', 404);
    if (metodo !== 'GET' && !mismoOrigen(request)) return error('Solo la propia app puede cambiar enlaces.', 403);
    if (ruta === '/api/enlaces' && metodo === 'GET') return json({ ok: true, enlaces: await listarEnlaces(bucketDe(env)) });
    if (ruta === '/api/enlaces' && metodo === 'POST') {
      let cuerpo = {};
      try { cuerpo = JSON.parse((await request.text()) || '{}'); } catch { return error('JSON no válido.', 400); }
      let persona = {};
      if (cuerpo.personaId != null && cuerpo.personaId !== '') {
        const actual = await datosDe(bucketDe(env));
        const hallada = personaPorId(actual?.datos, String(cuerpo.personaId));
        if (!hallada) return error('Esa persona no está en el equipo (o está retirada).', 400);
        // El correo sale de la persona si no viene otro; el nombre también.
        persona = {
          personaId: hallada.id,
          correo: String(cuerpo.correo ?? '').trim() || hallada.correo || null,
          nombre: String(cuerpo.nombre ?? '').trim() || hallada.nombre,
        };
      }
      const r = await crearEnlace(bucketDe(env), {
        nombre: cuerpo.nombre, correo: cuerpo.correo, editor: cuerpo.editor, ...persona, creadoPor: usuario.correo,
      });
      if (!r.ok) return error(r.error, 400);
      await registrarAcceso(env, usuario, {
        accion: 'enlace_creado', objetivo: { tipo: 'enlace', id: r.enlace.id },
        resumen: `Enlace de ${r.enlace.editor ? 'edición' : 'consulta'} para "${r.enlace.nombre}"`,
      });
      return json({ ok: true, enlace: r.enlace, url: `${new URL(request.url).origin}/entrar#${r.token}` }, 201);
    }
    const revocar = ruta.match(/^\/api\/enlaces\/([^/]+)\/revocar$/);
    if (revocar && metodo === 'POST') {
      const r = await revocarEnlace(bucketDe(env), decodeURIComponent(revocar[1]));
      if (!r.ok) return error(r.error, 404);
      await registrarAcceso(env, usuario, { accion: 'enlace_revocado', objetivo: { tipo: 'enlace', id: r.enlace.id }, resumen: `Revocó el enlace de "${r.enlace.nombre}"` });
      return json({ ok: true, enlace: r.enlace });
    }
    return error('Método no permitido.', 405);
  }

  return error('No existe esa ruta.', 404);
}

// Entrar y salir con enlace personal: antes de tener sesión.
async function sesion(request, env, ruta, { fetchImpl } = {}) {
  if (request.method !== 'POST') return error('Método no permitido.', 405);
  if (!mismoOrigen(request)) return error('Solo la propia app puede abrir sesión.', 403);
  if (ruta === '/api/salir') {
    if (!enlacesActivos(env) && !googleActivo(env)) return error('Los enlaces personales no están configurados.', 404);
    // Salir de una sesión de Google la cierra también en el servidor.
    const carga = await leerSesion(request, env);
    if (googleActivo(env) && typeof carga?.id === 'string' && carga.id.startsWith('g:')) {
      await cerrarSesionesGoogle(bucketDe(env), { id: carga.id.slice(2) });
    }
    return json({ ok: true }, 200, { 'set-cookie': cerrarSesion() });
  }
  if (ruta === '/api/entrar-google') {
    if (!googleActivo(env)) return error('"Entrar con Google" no está configurado.', 404);
    const bucket = bucketDe(env);
    const leerDatos = async () => (await datosDe(bucket))?.datos ?? null;
    const r = await entrarConGoogle(request, env, bucket, leerDatos, fetchImpl ? { fetchImpl } : {});
    if (!r.cookie) {
      if (r.motivo === 'sin_acceso') {
        try {
          await registrarActividad(bucket, { quien: { correo: r.correo }, canal: 'acceso', accion: 'entrada_rechazada', objetivo: { tipo: 'sesion', id: r.correo }, resumen: 'Intentó entrar con Google sin tener acceso' });
        } catch { /* el registro no frena la respuesta */ }
      }
      return error(r.error, r.estado);
    }
    await registrarAcceso(env, r.quien, { accion: 'entrada_google', objetivo: { tipo: 'sesion', id: r.quien.sesionId }, resumen: 'Entró con Google' });
    const cabeceras = new Headers({ ...CABECERAS, 'content-type': 'application/json; charset=utf-8' });
    cabeceras.append('set-cookie', r.cookie);
    cabeceras.append('set-cookie', borrarNonce());
    return new Response(JSON.stringify({ ok: true, correo: r.quien.correo, editor: r.quien.editor, rol: r.quien.rol }), { status: 200, headers: cabeceras });
  }
  if (!enlacesActivos(env)) return error('Los enlaces personales no están configurados.', 404);
  let token;
  try { ({ token } = JSON.parse((await request.text()) || '{}')); } catch { return error('JSON no válido.', 400); }
  const ip = request.headers.get('cf-connecting-ip') ?? 'desconocida';
  const r = await abrirSesion(token, env, bucketDe(env), { ip });
  if (r?.bloqueado) return error('Demasiados intentos. Espera una hora.', 429);
  if (!r) return error('Ese enlace no sirve o fue revocado.', 401);
  return json({ ok: true, correo: r.quien.correo, editor: r.quien.editor }, 200, { 'set-cookie': r.cookie });
}

// Lo que reciben los módulos: leer y escribir los datos con su etag. La
// autorización (qué clave puede leer o escribir) la decide el módulo.
function contextoModulo(env) {
  return {
    env,
    leer: async () => {
      const actual = await datosDe(bucketDe(env));
      return actual ? { datos: actual.datos, etag: actual.etag } : null;
    },
    escribir: (datos, etag) => escribir(bucketDe(env), JSON.stringify(datos), etag ? { etag } : { crear: true }),
  };
}

export function crearWorker({ fetchImpl } = {}) {
  return {
    async fetch(request, env, ctx) {
      const url = new URL(request.url);
      const ruta = url.pathname;
      const esApi = ruta === '/api' || ruta.startsWith('/api/');
      const esMcp = ruta === '/mcp' || ruta.startsWith('/mcp/');
      // Con acceso abierto no hay nada que canjear: directo a la app.
      if (ruta === '/entrar' && accesoAbierto(env)) return Response.redirect(new URL('/', url).href, 302);
      if (ruta === '/entrar') {
        // Con Access delante (la petición trae su JWT) no hay enlace que
        // canjear: Access ya pidió el correo. Sin el JWT se sigue sirviendo la
        // página, para no entrar en un bucle «/» ↔ «/entrar» a medio configurar.
        if (env.ACCESS_EQUIPO && env.ACCESS_AUD && request.headers.get('cf-access-jwt-assertion')) {
          return Response.redirect(new URL('/', url).href, 302);
        }
        const conGoogle = googleActivo(env);
        const nonce = conGoogle ? await nuevoNonce(env) : null;
        const cabeceras = new Headers({
          ...CABECERAS,
          'content-type': 'text/html; charset=utf-8',
          'content-security-policy': politicaEntrar({ google: conGoogle }),
        });
        // El botón de Google abre una ventana propia que debe poder avisar a esta página.
        if (conGoogle) {
          cabeceras.set('cross-origin-opener-policy', 'same-origin-allow-popups');
          cabeceras.append('set-cookie', cookieNonce(nonce));
        }
        return new Response(paginaEntrar({
          google: conGoogle ? { clienteId: String(env.GOOGLE_CLIENT_ID).trim(), nonce } : null,
          enlaces: enlacesActivos(env),
        }), { headers: cabeceras });
      }
      if (!esApi && !esMcp) {
        if (!env.ASSETS) return error('La app no está incluida en este despliegue.', 404);
        return env.ASSETS.fetch(request);
      }
      // API abierta y MCP: los usan agentes, que no pasan por el login de
      // Access (en Access, esas rutas van con política «Bypass»). Se
      // autentican con claves revocables dentro del módulo del frente C.
      // Vaciar el chat del equipo (mensajes, reacciones y lecturas) para
      // empezar de cero. Solo con una clave que pueda escribir y pidiéndolo
      // con todas sus palabras, porque no se puede deshacer.
      if (ruta === '/api/v1/chat/vaciar') return vaciarChat(request, env);
      { // lo que se entrega con cada versión, solo lectura (archivos.js)
        const deArchivos = await rutaArchivosV1(request, env, ruta, { autenticar: autenticadorPorClaves(() => leerClaves(bucketDe(env))) });
        if (deArchivos) return deArchivos;
      }
      if (esMcp || ruta.startsWith('/api/v1/') || ruta === '/api/v1') {
        const manejador = esMcp ? modulos.mcp : modulos.apiV1;
        if (!manejador) return error('Esta conexión todavía no está disponible.', 501);
        return manejador(request, contextoModulo(env));
      }
      try {
        // Vuelta de Google al conectar Drive: llega desde otro sitio, así que
        // la cookie de sesión (SameSite=Strict) no viaja; la autoriza el
        // número de un solo uso que dejó POST /api/drive/conectar.
        if (ruta === RUTA_VUELTA) {
          if (request.method !== 'GET') return error('Método no permitido.', 405);
          if (!puedeConectarDrive(env)) return error('Falta configurar el cliente de Google.', 404);
          const r = await terminarConexion(request, env, bucketDe(env), fetchImpl ? { fetchImpl } : {});
          if (r.ok) {
            await registrarActividad(bucketDe(env), {
              quien: { correo: r.por }, canal: 'acceso', accion: 'drive_conectado', objetivo: { tipo: 'drive', id: r.cuenta ?? 'drive' },
              resumen: `Conectó Drive${r.cuenta ? ` con ${r.cuenta}` : ''}`,
            }).catch(() => {});
          }
          const cabeceras = new Headers({ ...CABECERAS, 'content-type': 'text/html; charset=utf-8', 'content-security-policy': politicaVuelta });
          cabeceras.append('set-cookie', borrarCookieDrive());
          return new Response(paginaVuelta(r), { status: r.ok ? 200 : 400, headers: cabeceras });
        }
        // Vuelta de Google al conectar Calendar: igual que la de Drive.
        if (ruta === RUTA_VUELTA_CALENDARIO) {
          if (request.method !== 'GET') return error('Método no permitido.', 405);
          if (!puedeConectarCalendario(env)) return error('Falta configurar el cliente de Google.', 404);
          const r = await terminarConexionCalendario(request, env, bucketDe(env), fetchImpl ? { fetchImpl } : {});
          if (r.ok) {
            await registrarActividad(bucketDe(env), {
              quien: { correo: r.por }, canal: 'acceso', accion: 'calendario_conectado', objetivo: { tipo: 'calendario', id: r.cuenta ?? 'calendario' },
              resumen: `Conectó Google Calendar${r.cuenta ? ` con ${r.cuenta}` : ''}`,
            }).catch(() => {});
          }
          const cabeceras = new Headers({ ...CABECERAS, 'content-type': 'text/html; charset=utf-8', 'content-security-policy': politicaVuelta });
          cabeceras.append('set-cookie', borrarCookieCalendario());
          return new Response(paginaVueltaCalendario(r), { status: r.ok ? 200 : 400, headers: cabeceras });
        }
        // Vuelta de Google al conectar Gmail: igual que la de Drive.
        if (ruta === RUTA_VUELTA_GMAIL) {
          if (request.method !== 'GET') return error('Método no permitido.', 405);
          if (!puedeConectarGmail(env)) return error('Falta configurar el cliente de Google.', 404);
          const r = await terminarConexionGmail(request, env, bucketDe(env), fetchImpl ? { fetchImpl } : {});
          if (r.ok) {
            await registrarActividad(bucketDe(env), {
              quien: { correo: r.por }, canal: 'acceso', accion: 'gmail_conectado', objetivo: { tipo: 'gmail', id: r.cuenta ?? 'gmail' },
              resumen: `Conectó Gmail${r.cuenta ? ` con ${r.cuenta}` : ''}`,
            }).catch(() => {});
          }
          const cabeceras = new Headers({ ...CABECERAS, 'content-type': 'text/html; charset=utf-8', 'content-security-policy': politicaVuelta });
          cabeceras.append('set-cookie', borrarCookieGmail());
          return new Response(paginaVueltaGmail(r), { status: r.ok ? 200 : 400, headers: cabeceras });
        }
        if (ruta === '/api/entrar' || ruta === '/api/salir' || ruta === '/api/entrar-google') {
          return await sesion(request, env, ruta, { fetchImpl });
        }
        const usuario = await quienLlama(request, env, fetchImpl ? { fetchImpl } : {})
          ?? (googleActivo(env) ? await quienPorGoogle(request, env, bucketDe(env), async () => (await datosDe(bucketDe(env)))?.datos ?? null) : null)
          ?? (enlacesActivos(env) ? await quienPorSesion(request, env, bucketDe(env)) : null);
        if (!usuario) return error('Necesitas iniciar sesión.', 401);
        return await api(request, env, usuario, ruta, { fetchImpl, ctx });
      } catch (e) {
        console.error(e);
        return error('Algo falló en el servidor. Los datos no cambiaron.', 500);
      }
    },
    // Cada 10 minutos (wrangler.toml › triggers): Drive por turnos y el
    // resumen diario por correo (programado.js).
    async scheduled(_controlador, env, ctx) {
      ctx.waitUntil(tareaProgramada(env, fetchImpl ? { fetchImpl } : {}));
    },
  };
}

export default crearWorker();

// La clase del Durable Object tiene que exportarse desde el archivo principal.
export { AlmacenArtTracker } from './almacen-do.js';
export { ChatArtTracker } from './chat-do.js';

const CONFIRMAR_VACIAR_CHAT = 'vaciar el chat';

async function vaciarChat(request, env) {
  const json = (cuerpo, estado = 200) => new Response(JSON.stringify(cuerpo), {
    status: estado, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
  if (request.method !== 'POST') return json({ ok: false, error: 'metodo' }, 405);
  const clave = await autenticadorPorClaves(() => leerClaves(bucketDe(env)))(request);
  if (!clave) return json({ ok: false, error: 'no_autorizado' }, 401);
  if (!(clave.alcance ?? []).includes('escribir')) return json({ ok: false, error: 'sin_permiso' }, 403);
  let cuerpo = {};
  try { cuerpo = await request.json(); } catch { cuerpo = {}; }
  if (cuerpo?.confirmar !== CONFIRMAR_VACIAR_CHAT) {
    return json({ ok: false, error: 'confirmacion', mensaje: `Envía {"confirmar":"${CONFIRMAR_VACIAR_CHAT}"}.` }, 400);
  }
  if (!env.CHAT) return json({ ok: false, error: 'chat_no_disponible' }, 503);
  const r = await chatDO(env.CHAT).pedir({ op: 'vaciar' });
  await registrarActividad(bucketDe(env), {
    quien: { clave: clave.id, nombre: clave.nombre }, canal: 'api', accion: 'chat_vaciado', objetivo: { tipo: 'chat', id: 'chat' },
    resumen: `Vació el chat (${r?.mensajes ?? 0} mensajes)`,
  }).catch(() => {});
  return json({ ok: true, mensajes: r?.mensajes ?? 0 });
}
