// API REST /api/v1 como manejador estándar fetch(Request) → Response. Corre
// en un Worker, en Node 18+ o en cualquier servidor con la API Fetch. El
// frente web lo monta; aquí no hay nada de Cloudflare.
//
//   const api = crearManejadorApi({ almacen, autenticar: autenticadorPorClaves(claves) });
//   if (url.pathname.startsWith('/api/v1')) return api(request);
//
// Todo es opcional para la app: si nadie monta esto, la app sigue igual.
import { alcancePermite, crearServicio, ErrorServicio } from './servicio.js';
import { anotar } from './anotador.js';
import { propuestasDeCorreo } from './correo.js';
import { documentoOpenApi } from './openapi.js';

const TOPE_CUERPO = 256 * 1024;

export const ESTADO_POR_CODIGO = {
  invalida: 422, sin_efecto: 422, no_encontrado: 404, desconocida: 404,
  no_permitida: 403, conflicto: 409, version_distinta: 412,
};

const json = (cuerpo, estado = 200, extra = {}) => new Response(JSON.stringify(cuerpo), {
  status: estado,
  headers: {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    ...extra,
  },
});
const error = (estado, codigo, mensaje, extra) => json({ ok: false, codigo, errores: [].concat(mensaje) }, estado, extra);

export async function leerCuerpo(request) {
  const largo = Number(request.headers.get('content-length') ?? 0);
  if (largo > TOPE_CUERPO) throw new ErrorServicio('Cuerpo demasiado grande', 'demasiado_grande');
  const texto = await request.text();
  if (texto.length > TOPE_CUERPO) throw new ErrorServicio('Cuerpo demasiado grande', 'demasiado_grande');
  if (!texto) return {};
  try { return JSON.parse(texto); } catch { throw new ErrorServicio('JSON no válido', 'invalida'); }
}

const conVersion = (version) => (version != null ? { etag: `"${version}"` } : {});
const versionDeIfMatch = (request) => request.headers.get('if-match')?.replace(/^W\//, '').replace(/"/g, '') || null;

export function crearManejadorApi({ almacen, autenticar, base = '/api/v1', reloj, anotador: anotadorPropio } = {}) {
  // Por omisión, el anotador por reglas; `anotador: null` lo apaga.
  const anotador = anotadorPropio === undefined
    ? (datos, entrada) => anotar(datos, { ...entrada, texto: String(entrada?.texto ?? '') }, { ahora: (reloj?.() ?? new Date()).toISOString() })
    : anotadorPropio;
  if (typeof autenticar !== 'function') throw new Error('crearManejadorApi necesita autenticar(request)');
  const servicio = crearServicio({ almacen, reloj });

  return async function manejar(request) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith(base)) return error(404, 'no_encontrado', 'Ruta desconocida');
    const ruta = url.pathname.slice(base.length).replace(/\/+$/, '') || '/';
    const metodo = request.method.toUpperCase();

    // El contrato es público: no revela datos.
    if (metodo === 'GET' && ruta === '/openapi.json') {
      return json(documentoOpenApi({ servidor: `${url.origin}${base}` }));
    }

    const quien = await autenticar(request);
    if (!quien) return error(401, 'sin_clave', 'Falta una clave válida (Authorization: Bearer at_…)', { 'www-authenticate': 'Bearer' });
    const puede = (permiso) => (quien.alcance ?? []).includes(permiso);

    try {
      if (metodo === 'GET') {
        if (!puede('leer')) return error(403, 'no_permitida', 'La clave no permite leer');
        const q = Object.fromEntries(url.searchParams);
        const consultas = {
          '/': () => ({ resultado: { nombre: 'ArtTracker API', version: 1, rutas: ['/manana', '/hoy', '/proyectos', '/proyectos/{id}', '/agenda', '/notas', '/buscar', '/equipo', '/vencidos', '/conformidad', '/campo', '/propuestas', '/entregas', '/archivos/{id}', '/archivos/zip', '/operaciones', '/openapi.json', 'POST /operaciones/{nombre}', 'POST /lote', 'POST /anotador', 'POST /correo'] } }),
          '/hoy': () => servicio.consultar('hoy', q),
          '/manana': () => servicio.consultar('manana'),
          '/proyectos': () => servicio.consultar('proyectos', { incluirCerrados: q.cerrados === '1' }),
          '/agenda': () => servicio.consultar('agenda', q),
          '/notas': () => servicio.consultar('notas', { proyectoId: q.proyecto, desde: q.desde, limite: q.limite }),
          '/buscar': () => servicio.consultar('buscar', q),
          '/equipo': () => servicio.consultar('equipo'),
          '/vencidos': () => servicio.consultar('vencidos', { proyectoId: q.proyecto }),
          '/campo': () => servicio.consultar('campo', { proyectoId: q.proyecto }),
          '/propuestas': () => servicio.consultar('propuestas', { proyectoId: q.proyecto }),
          '/conformidad': () => servicio.consultar('conformidad', { proyectoId: q.proyecto }),
          '/operaciones': () => servicio.consultar('operaciones'),
        };
        const proyecto = ruta.match(/^\/proyectos\/([^/]+)$/);
        const hacer = proyecto ? () => servicio.consultar('proyecto', { id: decodeURIComponent(proyecto[1]) }) : consultas[ruta];
        if (!hacer) return error(404, 'no_encontrado', 'Ruta desconocida');
        const { resultado, version } = await hacer();
        return json(resultado, 200, conVersion(version));
      }

      if (metodo === 'POST') {
        const cuerpo = await leerCuerpo(request);
        const vistaPrevia = url.searchParams.get('vista_previa') === '1' || cuerpo.vista_previa === true;
        const una = ruta.match(/^\/operaciones\/([a-z]+\.[a-z_]+)$/);
        const pedidas = una ? [una[1]]
          : ruta === '/lote' && Array.isArray(cuerpo.operaciones) ? cuerpo.operaciones.map((p) => p?.op) : [];
        if (ruta !== '/anotador' && ruta !== '/correo' && !alcancePermite(quien.alcance, pedidas) && !(vistaPrevia && puede('leer'))) {
          return error(403, 'no_permitida', puede('proponer')
            ? 'La clave solo permite dejar propuestas (propuestas.crear)'
            : 'La clave es de solo lectura');
        }
        const opciones = { vistaPrevia, autor: quien.nombre ?? quien.id, canal: 'api', versionEsperada: versionDeIfMatch(request) };

        if (una) {
          const r = await servicio.ejecutar([{ op: una[1], args: cuerpo.args ?? {}, motivo: cuerpo.motivo }], opciones);
          if (!r.ok) return error(ESTADO_POR_CODIGO[r.codigo] ?? 400, r.codigo, r.errores);
          return json(vistaPrevia
            ? { ok: true, vista_previa: true, ...r.resultados[0], lineas: r.lineas }
            : { ok: true, ...r.resultados[0], version: r.version }, 200, conVersion(r.version));
        }
        if (ruta === '/lote') {
          const pedidos = Array.isArray(cuerpo.operaciones) ? cuerpo.operaciones : [];
          const r = await servicio.ejecutar(pedidos.map((p) => ({ op: p?.op, args: p?.args ?? {}, motivo: p?.motivo })), opciones);
          if (!r.ok) return error(ESTADO_POR_CODIGO[r.codigo] ?? 400, r.codigo, r.indice != null ? r.errores.map((e) => `operación ${r.indice} (${r.op}): ${e}`) : r.errores);
          return json({ ok: true, vista_previa: vistaPrevia, resultados: r.resultados, lineas: r.lineas, version: r.version }, 200, conVersion(r.version));
        }
        if (ruta === '/anotador' && anotador) {
          if (!puede('leer')) return error(403, 'no_permitida', 'La clave no permite leer');
          const { datos } = await almacen.leer();
          return json(await anotador(datos, cuerpo));
        }
        // Correo → propuestas para la bandeja (no guarda; se dejan con
        // propuestas.crear o POST /lote).
        if (ruta === '/correo') {
          if (!puede('leer')) return error(403, 'no_permitida', 'La clave no permite leer');
          const { datos } = await almacen.leer();
          return json({ propuestas: propuestasDeCorreo(datos, cuerpo, { ahora: (reloj?.() ?? new Date()).toISOString() }) });
        }
        return error(404, 'no_encontrado', 'Ruta desconocida');
      }
      return error(405, 'metodo', 'Método no permitido', { allow: 'GET, POST' });
    } catch (e) {
      if (e instanceof ErrorServicio) {
        if (e.codigo === 'demasiado_grande') return error(413, e.codigo, e.message);
        return error(ESTADO_POR_CODIGO[e.codigo] ?? 400, e.codigo, e.message, conVersion(e.version));
      }
      return error(500, 'interno', 'Error interno');
    }
  };
}
