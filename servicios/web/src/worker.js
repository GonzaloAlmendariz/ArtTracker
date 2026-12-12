// ArtTracker en la web (Cloudflare Worker).
//
// Sirve la app (build web en ../../app/dist-nube, como assets estáticos) y una API
// pequeña para sus datos, que viven como un JSON en un Durable Object con
// SQLite (plan gratuito) o en R2 si se configura (ver almacen-do.js). Delante va Cloudflare
// Access: sin login por correo no se llega ni a la app ni a la API.
//
//   GET  /api/yo                 quién soy y si puedo editar
//   GET  /api/datos              datos completos + ETag            (editores)
//   PUT  /api/datos              guardar con If-Match / If-None-Match: *  (editores)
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
//   POST /api/enlaces            crea uno; el enlace se ve una vez (editores)
//   POST /api/enlaces/<id>/revocar                                 (editores)
import { accesoAbierto, quienLlama } from './acceso.js';
import { bucketDe } from './almacen-do.js';
import {
  abrirSesion, cerrarSesion, crearEnlace, enlacesActivos, listarEnlaces, PAGINA_ENTRAR, quienPorSesion, revocarEnlace,
} from './enlaces.js';
import { escribir, leer, leerRespaldo, listarRespaldos } from './datos.js';
import { crearClave, listarClaves, modulos, revocarClave } from './modulos.js';
import { estadoReporte, leerDelReporte, publicarHojas } from './reporte.js';
import { quitarSecretos } from '../../../app/src/lib/secretos.js';
import { redactarSnapshot } from '../../../app/src/lib/web-snapshot.js';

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

async function api(request, env, usuario, ruta) {
  const metodo = request.method;
  const soloEditor = () => (usuario.editor ? null : error('Tu acceso puede consultar, pero no editar.', 403));

  if (ruta === '/api/yo' && metodo === 'GET') return json({ ok: true, correo: usuario.correo, editor: usuario.editor, ...(usuario.abierto ? { abierto: true } : {}) });

  if (ruta === '/api/datos') {
    const bloqueo = soloEditor();
    if (bloqueo) return bloqueo;
    if (metodo === 'GET') {
      const leido = await leer(bucketDe(env));
      if (!leido) return error('Todavía no hay datos guardados.', 404);
      return new Response(leido.texto, {
        headers: { ...CABECERAS, 'content-type': 'application/json; charset=utf-8', etag: leido.etag },
      });
    }
    if (metodo === 'PUT') {
      if (!mismoOrigen(request)) return error('Solo la propia app puede guardar.', 403);
      if (!String(request.headers.get('content-type') ?? '').includes('application/json')) {
        return error('Los datos deben enviarse como JSON.', 415);
      }
      const crear = request.headers.get('if-none-match') === '*';
      const etag = request.headers.get('if-match');
      const resultado = await escribir(bucketDe(env), await request.text(), crear ? { crear } : { etag });
      if (!resultado.ok) return error(resultado.error, resultado.estado);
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
      return r.ok ? json({ ok: true, clave: r.clave, datos: r.datos }, 201) : error(r.error, r.estado);
    }
    const revocar = ruta.match(/^\/api\/claves\/([^/]+)\/revocar$/);
    if (revocar && metodo === 'POST') {
      const r = await revocarClave(bucketDe(env), decodeURIComponent(revocar[1]));
      return r.ok ? json({ ok: true, datos: r.datos }) : error(r.error, r.estado);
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
      const r = await crearEnlace(bucketDe(env), { ...cuerpo, creadoPor: usuario.correo });
      if (!r.ok) return error(r.error, 400);
      return json({ ok: true, enlace: r.enlace, url: `${new URL(request.url).origin}/entrar#${r.token}` }, 201);
    }
    const revocar = ruta.match(/^\/api\/enlaces\/([^/]+)\/revocar$/);
    if (revocar && metodo === 'POST') {
      const r = await revocarEnlace(bucketDe(env), decodeURIComponent(revocar[1]));
      return r.ok ? json({ ok: true, enlace: r.enlace }) : error(r.error, 404);
    }
    return error('Método no permitido.', 405);
  }

  return error('No existe esa ruta.', 404);
}

// Entrar y salir con enlace personal: antes de tener sesión.
async function sesion(request, env, ruta) {
  if (!enlacesActivos(env)) return error('Los enlaces personales no están configurados.', 404);
  if (request.method !== 'POST') return error('Método no permitido.', 405);
  if (!mismoOrigen(request)) return error('Solo la propia app puede abrir sesión.', 403);
  if (ruta === '/api/salir') return json({ ok: true }, 200, { 'set-cookie': cerrarSesion() });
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
    async fetch(request, env) {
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
        return new Response(PAGINA_ENTRAR, {
          headers: {
            ...CABECERAS,
            'content-type': 'text/html; charset=utf-8',
            'content-security-policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'",
          },
        });
      }
      if (!esApi && !esMcp) {
        if (!env.ASSETS) return error('La app no está incluida en este despliegue.', 404);
        return env.ASSETS.fetch(request);
      }
      // API abierta y MCP: los usan agentes, que no pasan por el login de
      // Access (en Access, esas rutas van con política «Bypass»). Se
      // autentican con claves revocables dentro del módulo del frente C.
      if (esMcp || ruta.startsWith('/api/v1/') || ruta === '/api/v1') {
        const manejador = esMcp ? modulos.mcp : modulos.apiV1;
        if (!manejador) return error('Esta conexión todavía no está disponible.', 501);
        return manejador(request, contextoModulo(env));
      }
      try {
        if (ruta === '/api/entrar' || ruta === '/api/salir') return await sesion(request, env, ruta);
        const usuario = await quienLlama(request, env, fetchImpl ? { fetchImpl } : {})
          ?? (enlacesActivos(env) ? await quienPorSesion(request, env, bucketDe(env)) : null);
        if (!usuario) return error('Necesitas iniciar sesión.', 401);
        return await api(request, env, usuario, ruta);
      } catch (e) {
        console.error(e);
        return error('Algo falló en el servidor; tus datos no cambiaron.', 500);
      }
    },
  };
}

export default crearWorker();

// La clase del Durable Object tiene que exportarse desde el archivo principal.
export { AlmacenArtTracker } from './almacen-do.js';
