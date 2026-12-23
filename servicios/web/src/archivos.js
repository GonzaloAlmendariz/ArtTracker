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
//   GET  /api/archivos/zip?ids=<id>,<id>&nombre=<nombre>   varios en un .zip.
//
// Con clave de API que pueda leer (solo lectura; ver docs/tecnico/api.md):
//   GET  /api/v1/entregas?proyecto=<id>   las versiones que traen archivos.
//   GET  /api/v1/archivos/<id> y /api/v1/archivos/zip?…   como arriba.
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
import { ID_ADJUNTO, MAX_ADJUNTOS, MAX_BYTES_ADJUNTO, nombreDeAdjunto, tamanoLegible, urlDeZip } from '../../../app/src/lib/adjuntos.js';
import { normalizarRondas } from '../../../app/src/lib/revision.js';
import { nombreDeZip, nombresUnicos, pedazosDeZip, tamanoDeZip } from '../../../app/src/lib/zip.js';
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

  if (request.method !== 'GET') return error('Método no permitido.', 405);
  const permitir = async (archivo) => (await permiso(env, usuario, datos, archivo.proyectoId, identidadDe)).problema ?? null;
  return bajar(bucket, new URL(request.url), ruta.slice('/api/archivos/'.length), permitir);
}

// ── Descargas ──────────────────────────────────────────────────────────────
const datosDeArchivo = async (bucket, id) => {
  const meta = ID_ADJUNTO.test(id) ? await bucket.get(`${PREFIJO_ARCHIVOS}${id}/datos`) : null;
  return meta ? JSON.parse(await meta.text()) : null;
};
// Un archivo se entrega en el producto para el que se subió: null si todos son
// del suyo; si no, qué decirle a quien envía.
export async function archivoDeOtroProducto(bucket, { entregableId, adjuntos }) {
  for (const { id, nombre } of (Array.isArray(adjuntos) ? adjuntos : []).filter(Boolean)) {
    // eslint-disable-next-line no-await-in-loop
    const archivo = await datosDeArchivo(bucket, String(id ?? ''));
    if (archivo && archivo.entregableId !== entregableId) {
      return `"${nombreDeAdjunto(nombre) || 'Un archivo'}" se subió para otro producto. Quítalo de la lista y vuelve a subirlo aquí.`;
    }
  }
  return null;
}
async function bytesDe(bucket, id) {
  const contenido = await bucket.get(`${PREFIJO_ARCHIVOS}${id}/contenido`);
  return contenido ? deBase64(await contenido.text()) : null;
}

// Siempre como descarga y nunca interpretado en la página: un HTML subido no
// corre con la sesión de la app.
function descarga(cuerpo, nombre, largo) {
  const ascii = nombre.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
  return new Response(cuerpo, {
    status: 200,
    headers: {
      ...CABECERAS,
      'content-type': 'application/octet-stream',
      'content-disposition': `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(nombre)}`,
      'content-security-policy': "default-src 'none'; sandbox",
      'content-length': String(largo),
    },
  });
}

// que: el id de un archivo o «zip». permitir(archivo): null si puede bajarlo;
// si no, la respuesta de error.
async function bajar(bucket, url, que, permitir) {
  const enZip = que === 'zip';
  const ids = enZip ? [...new Set((url.searchParams.get('ids') ?? '').split(',').filter(Boolean))] : [que];
  if (!ids.length) return error('Faltan los archivos (ids).', 400);
  if (ids.length > MAX_ADJUNTOS) return error(`Se pueden bajar hasta ${MAX_ADJUNTOS} archivos a la vez.`, 400);
  const archivos = [];
  for (const id of ids) {
    // eslint-disable-next-line no-await-in-loop
    const archivo = await datosDeArchivo(bucket, id);
    if (!archivo) return error('No existe ese archivo.', 404);
    // eslint-disable-next-line no-await-in-loop
    const problema = await permitir(archivo);
    if (problema) return problema;
    archivos.push(archivo);
  }
  if (!enZip) {
    const bytes = await bytesDe(bucket, archivos[0].id);
    if (!bytes) return error('El archivo ya no está en el servidor.', 404);
    return descarga(bytes, archivos[0].nombre, bytes.length);
  }
  const nombres = nombresUnicos(archivos.map((a) => a.nombre));
  const entradas = archivos.map((a, i) => ({ id: a.id, nombre: nombres[i], bytes: a.bytes, fecha: a.subidoEn }));
  const largo = tamanoDeZip(entradas);
  return descarga(enFlujo(pedazosDeZip(entradas, async (e) => {
    const bytes = await bytesDe(bucket, e.id);
    if (!bytes) throw new Error(`"${e.nombre}" ya no está en el servidor`);
    return bytes;
  }), largo), nombreDeZip(url.searchParams.get('nombre')), largo);
}

// El zip sale de a un archivo, sin juntarlos en memoria (12 de 20 MB no caben
// en el Worker). Si algo falla a mitad, la descarga se corta y el navegador la
// da por fallida, porque el tamaño ya se anunció.
function enFlujo(pedazos, largo) {
  const flujo = new ReadableStream({
    async pull(control) {
      try {
        const { value, done } = await pedazos.next();
        if (done) control.close(); else control.enqueue(value);
      } catch (e) {
        console.error('No se pudo armar el zip:', e);
        control.error(e);
      }
    },
    async cancel() { await pedazos.return(); },
  });
  // Cloudflare solo respeta content-length en un flujo de largo fijo.
  if (typeof FixedLengthStream === 'undefined') return flujo;
  const fijo = new FixedLengthStream(largo);
  flujo.pipeTo(fijo.writable).catch(() => {});
  return fijo.readable;
}

// ── Con clave de API ───────────────────────────────────────────────────────
// Las versiones que traen archivos, la más reciente primero.
export function entregasConArchivos(datos, { proyectoId = null, base = '/api/v1' } = {}) {
  const nombreDe = new Map((datos?.responsables ?? []).map((r) => [r.id, r.nombre]));
  const entregas = [];
  for (const p of datos?.proyectos ?? []) {
    if (proyectoId && p.id !== proyectoId) continue;
    for (const e of p.entregables ?? []) {
      for (const r of normalizarRondas(e.rondas)) {
        if (!r.adjuntos?.length) continue;
        entregas.push({
          proyectoId: p.id, proyecto: p.nombre, entregableId: e.id, entregable: e.nombre, version: r.n,
          enviadoEn: r.enviadoEn ?? null, enviadoPor: nombreDe.get(r.enviadoPor) ?? null,
          resultado: r.resultado ?? null, descripcion: r.cambios ?? '',
          archivos: r.adjuntos.map(({ id, nombre, bytes }) => ({ id, nombre, bytes, url: `${base}/archivos/${id}` })),
          zip: urlDeZip(r.adjuntos, e.nombre).replace('/api', base),
        });
      }
    }
  }
  return entregas.sort((a, b) => String(b.enviadoEn ?? '').localeCompare(String(a.enviadoEn ?? '')));
}

// null si la ruta no es suya. Solo lectura: con clave no se sube nada.
export async function rutaArchivosV1(request, env, ruta, { autenticar }) {
  const deArchivo = ruta.match(/^\/api\/v1\/archivos\/([^/]+)$/);
  if (ruta !== '/api/v1/entregas' && !deArchivo) return null;
  const fallo = (estado, codigo, mensaje) => json({ ok: false, codigo, errores: [mensaje] }, estado);
  const clave = await autenticar(request);
  if (!clave) return fallo(401, 'sin_clave', 'Falta una clave válida (Authorization: Bearer at_…)');
  if (request.method !== 'GET') return fallo(405, 'metodo', 'Método no permitido');
  if (!(clave.alcance ?? []).includes('leer')) return fallo(403, 'no_permitida', 'La clave no permite leer');
  const bucket = bucketDe(env);
  const url = new URL(request.url);
  if (!deArchivo) {
    const leido = await leer(bucket);
    return json(entregasConArchivos(leido ? JSON.parse(leido.texto) : null, { proyectoId: url.searchParams.get('proyecto') }));
  }
  const bajados = [];
  const respuesta = await bajar(bucket, url, deArchivo[1], async (archivo) => { bajados.push(archivo); return null; });
  // Queda registrado qué clave bajó qué.
  if (respuesta.ok) {
    await registrarActividad(bucket, {
      quien: { nombre: clave.nombre }, canal: 'api', accion: 'archivo_descargado',
      objetivo: { tipo: 'entregable', id: bajados[0].entregableId },
      resumen: `Descargó ${bajados.map((a) => `"${a.nombre}"`).join(', ')}`,
    }).catch(() => {});
  }
  return respuesta;
}
