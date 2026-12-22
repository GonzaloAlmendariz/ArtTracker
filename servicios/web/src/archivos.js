// Archivos que se entregan por la app (21 dic): quien tiene a cargo un
// producto sube desde su computadora la base, el script o lo que entregue al
// enviar la versión, en vez de pasarlo por un chat externo. Quedan en el
// almacén del servidor y la versión guarda la lista (ronda.adjuntos, ver
// app/src/lib/adjuntos.js); coordinación los descarga desde el producto.
//
//   POST /api/archivos?proyecto=<id>&entregable=<id>
//        cuerpo = los bytes del archivo; cabeceras content-type y
//        x-nombre (el nombre, con encodeURIComponent). Responde { ok, archivo }.
//   GET  /api/archivos/<id>   el archivo, siempre como descarga.
//
// Quién puede: coordinación (quien edita) siempre; alguien del equipo solo con
// la app abierta al equipo y en proyectos en que participa (las mismas reglas
// que la lectura de Drive del equipo).
//
// Guardado: archivos/<id>/datos (lo que se sabe del archivo, JSON) y
// archivos/<id>/contenido (los bytes en base64, que el almacén parte en
// trozos). El tope por archivo cuida la memoria del Worker (128 MB).
import { bucketDe } from './almacen-do.js';
import { leer } from './datos.js';
import { leerEspacio } from '../../../app/src/lib/espacio.js';
import { quienEs } from '../../../app/src/lib/identidad.js';
import { participaEn, personaActiva } from '../../../app/src/lib/operaciones/equipo.js';
import { ID_ADJUNTO, MAX_BYTES_ADJUNTO, nombreDeAdjunto, tamanoLegible } from '../../../app/src/lib/adjuntos.js';
import { registrarActividad } from './actividad.js';

export const PREFIJO_ARCHIVOS = 'archivos/';

const CABECERAS = {
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'x-robots-tag': 'noindex',
};
const json = (cuerpo, estado = 200) => new Response(JSON.stringify(cuerpo), {
  status: estado, headers: { ...CABECERAS, 'content-type': 'application/json; charset=utf-8' },
});
const error = (mensaje, estado, codigo) => json({ ok: false, error: mensaje, ...(codigo ? { codigo } : {}) }, estado);

// base64 sin Buffer (el Worker no tiene nodejs_compat): por tramos, para no
// pasar millones de argumentos a fromCharCode.
export function aBase64(bytes) {
  let texto = '';
  const TRAMO = 0x8000;
  for (let i = 0; i < bytes.length; i += TRAMO) texto += String.fromCharCode(...bytes.subarray(i, i + TRAMO));
  return btoa(texto);
}
export function deBase64(b64) {
  const texto = atob(b64);
  const bytes = new Uint8Array(texto.length);
  for (let i = 0; i < texto.length; i += 1) bytes[i] = texto.charCodeAt(i);
  return bytes;
}

const nuevoId = () => `ad-${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`;

// Lo que se guarda en content-type: un tipo MIME simple o nada.
const tipoLimpio = (valor) => {
  const t = String(valor ?? '').split(';')[0].trim().toLowerCase();
  return /^[a-z0-9.+-]+\/[a-z0-9.+-]+$/.test(t) && t.length <= 120 ? t : 'application/octet-stream';
};

// null si puede; si no, la respuesta de error.
async function permiso(env, usuario, datos, proyectoId, identidadDe) {
  const proyecto = (datos?.proyectos ?? []).find((p) => p.id === proyectoId);
  if (!proyecto) return { problema: error('No existe ese proyecto.', 404) };
  if (usuario.editor) return { proyecto, yo: await identidadDe(env, usuario, datos) };
  if (usuario.abierto || !leerEspacio(datos).equipoAbierto) {
    return { problema: error('La app todavía no está abierta al equipo.', 403, 'equipo_cerrado') };
  }
  const yo = await identidadDe(env, usuario, datos);
  if (!personaActiva(datos, yo.personaId) || !participaEn(datos, proyecto, yo.personaId)) {
    return { problema: error('Solo puedes entregar archivos en los proyectos en que participas.', 403, 'no_permitida') };
  }
  return { proyecto, yo };
}

const identidadSimple = async (_env, usuario, datos) => quienEs(datos, usuario);

// Responde las rutas /api/archivos*; null si la ruta no es suya.
export async function rutaArchivos(request, env, usuario, ruta, {
  mismoOrigen, versionVieja, identidadDe = identidadSimple, ahora = () => new Date(),
} = {}) {
  if (ruta !== '/api/archivos' && !ruta.startsWith('/api/archivos/')) return null;
  const bucket = bucketDe(env);
  const leido = await leer(bucket);
  const datos = leido ? JSON.parse(leido.texto) : null;
  if (!datos) return error('Todavía no hay datos guardados.', 409);

  if (ruta === '/api/archivos') {
    if (request.method !== 'POST') return error('Método no permitido.', 405);
    if (mismoOrigen && !mismoOrigen(request)) return error('Solo la propia app puede subir archivos.', 403, 'no_permitida');
    const vieja = versionVieja?.(request, env);
    if (vieja) return vieja;
    const url = new URL(request.url);
    const proyectoId = url.searchParams.get('proyecto') ?? '';
    const entregableId = url.searchParams.get('entregable') ?? '';
    const { problema, proyecto, yo } = await permiso(env, usuario, datos, proyectoId, identidadDe);
    if (problema) return problema;
    if (!(proyecto.entregables ?? []).some((e) => e.id === entregableId)) return error('No existe ese producto.', 404);
    let nombre = '';
    try { nombre = decodeURIComponent(request.headers.get('x-nombre') ?? ''); } catch { nombre = ''; }
    nombre = nombreDeAdjunto(nombre);
    if (!nombre) return error('Falta el nombre del archivo.', 400);
    const anunciado = Number(request.headers.get('content-length') ?? 0);
    const demasiado = () => error(`"${nombre}" pesa más de ${tamanoLegible(MAX_BYTES_ADJUNTO)}. Súbelo a Drive y elígelo de la lista.`, 413, 'muy_grande');
    if (anunciado > MAX_BYTES_ADJUNTO) return demasiado();
    const bytes = new Uint8Array(await request.arrayBuffer());
    if (bytes.length > MAX_BYTES_ADJUNTO) return demasiado();
    if (!bytes.length) return error(`"${nombre}" está vacío.`, 400);
    const archivo = {
      id: nuevoId(),
      nombre,
      tipo: tipoLimpio(request.headers.get('content-type')),
      bytes: bytes.length,
      subidoEn: ahora().toISOString(),
      ...(yo?.personaId ? { subidoPor: yo.personaId } : {}),
    };
    const clave = `${PREFIJO_ARCHIVOS}${archivo.id}/`;
    await bucket.put(`${clave}contenido`, aBase64(bytes));
    await bucket.put(`${clave}datos`, JSON.stringify({ ...archivo, proyectoId, entregableId }));
    await registrarActividad(bucket, {
      quien: { correo: yo?.correo ?? usuario.correo ?? null, personaId: yo?.personaId ?? null, nombre: yo?.nombre ?? null },
      canal: 'sesion', accion: 'archivo_subido', objetivo: { tipo: 'entregable', id: entregableId },
      resumen: `Subió "${nombre}" (${tamanoLegible(bytes.length)})`,
    }).catch(() => {});
    return json({ ok: true, archivo });
  }

  const m = ruta.match(/^\/api\/archivos\/([^/]+)$/);
  if (!m || !ID_ADJUNTO.test(m[1])) return error('No existe ese archivo.', 404);
  if (request.method !== 'GET') return error('Método no permitido.', 405);
  const meta = await bucket.get(`${PREFIJO_ARCHIVOS}${m[1]}/datos`);
  if (!meta) return error('No existe ese archivo.', 404);
  const archivo = JSON.parse(await meta.text());
  const { problema } = await permiso(env, usuario, datos, archivo.proyectoId, identidadDe);
  if (problema) return problema;
  const contenido = await bucket.get(`${PREFIJO_ARCHIVOS}${m[1]}/contenido`);
  if (!contenido) return error('El archivo ya no está en el servidor.', 404);
  const bytes = deBase64(await contenido.text());
  const ascii = archivo.nombre.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
  return new Response(bytes, {
    status: 200,
    headers: {
      ...CABECERAS,
      // Siempre como descarga y nunca interpretado en la página: un HTML
      // subido no corre con la sesión de la app.
      'content-type': 'application/octet-stream',
      'content-disposition': `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(archivo.nombre)}`,
      'content-security-policy': "default-src 'none'; sandbox",
      'content-length': String(bytes.length),
    },
  });
}
