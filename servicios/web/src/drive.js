// Drive y el mapa de carpetas (tanda 5). Solo lectura: nombres, carpetas,
// fechas y enlaces; nunca el contenido de los archivos.
//
// Dos maneras de conseguir el permiso (decisión C1, abierta: depende de TI).
// Se elige con DRIVE_MODO y cambiar de una a otra no toca el código:
//   · «cuenta_servicio» (sugerida): una cuenta de servicio de Google Cloud que
//     es lectora de la unidad compartida. Secreto DRIVE_CUENTA_SERVICIO = el
//     JSON de su llave (client_email, private_key).
//   · «dueno»: la cuenta del dueño con permiso de solo ver nombres y carpetas
//     (drive.metadata.readonly). Secretos DRIVE_CLIENT_ID,
//     DRIVE_CLIENT_SECRET y DRIVE_REFRESH_TOKEN.
// En ambos casos el permiso es drive.metadata.readonly.
//
// Cada proyecto guarda su lectura en drive/proyectos/<id>.json. Se vuelve a
// leer de Drive si tiene más de MINUTOS_FRESCA minutos o con «Actualizar
// ahora». La lectura anterior aporta los identificadores de las carpetas
// (renombrar una carpeta no rompe el mapa; ver app/src/lib/drive-mapa.js).

import { CARPETA, carpetaIdDeUrl, mapaConfigurado, reconocerCarpetas } from '../../../app/src/lib/drive-mapa.js';

export const ALCANCE = 'https://www.googleapis.com/auth/drive.metadata.readonly';
export const URL_TOKEN = 'https://oauth2.googleapis.com/token';
export const URL_ARCHIVOS = 'https://www.googleapis.com/drive/v3/files';
export const PREFIJO_DRIVE = 'drive/proyectos/';
export const MINUTOS_FRESCA = 5;
const PROFUNDIDAD = 4;
const MAX_ELEMENTOS = 3000;

const codificar = new TextEncoder();
const b64url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64urlTexto = (texto) => b64url(codificar.encode(texto));

export function modoDrive(env) {
  const modo = String(env.DRIVE_MODO ?? '').trim().toLowerCase();
  if (modo === 'cuenta_servicio' && cuentaServicio(env)) return 'cuenta_servicio';
  if (modo === 'dueno' && env.DRIVE_CLIENT_ID && env.DRIVE_CLIENT_SECRET && env.DRIVE_REFRESH_TOKEN) return 'dueno';
  return null;
}

function cuentaServicio(env) {
  try {
    const llave = JSON.parse(String(env.DRIVE_CUENTA_SERVICIO ?? ''));
    return typeof llave?.client_email === 'string' && typeof llave?.private_key === 'string' ? llave : null;
  } catch {
    return null;
  }
}

// Correo que hay que agregar como lector de la unidad (modo cuenta de servicio).
export const correoCuentaServicio = (env) => cuentaServicio(env)?.client_email ?? null;

async function llavePrivada(pem) {
  const cuerpo = String(pem).replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const der = Uint8Array.from(atob(cuerpo), (c) => c.charCodeAt(0));
  return crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
}

let cacheToken = { clave: '', token: '', hasta: 0 };
export function _olvidarToken() { cacheToken = { clave: '', token: '', hasta: 0 }; }

// Token de acceso de corta vida para leer Drive.
export async function tokenDrive(env, { fetchImpl = fetch, ahora = Date.now() } = {}) {
  const modo = modoDrive(env);
  if (!modo) throw new ErrorDrive('sin_configurar', 'Drive no está conectado.');
  const clave = modo === 'dueno' ? `dueno:${env.DRIVE_CLIENT_ID}` : `sa:${correoCuentaServicio(env)}`;
  if (cacheToken.clave === clave && cacheToken.hasta > ahora + 60_000) return cacheToken.token;
  let cuerpo;
  if (modo === 'cuenta_servicio') {
    const llave = cuentaServicio(env);
    const iat = Math.floor(ahora / 1000);
    const sinFirma = `${b64urlTexto(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${b64urlTexto(JSON.stringify({
      iss: llave.client_email, scope: ALCANCE, aud: URL_TOKEN, iat, exp: iat + 3600,
    }))}`;
    let firma;
    try {
      firma = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', await llavePrivada(llave.private_key), codificar.encode(sinFirma));
    } catch {
      throw new ErrorDrive('credencial', 'La llave de la cuenta de servicio no se pudo leer.');
    }
    cuerpo = new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${sinFirma}.${b64url(firma)}` });
  } else {
    cuerpo = new URLSearchParams({
      grant_type: 'refresh_token', client_id: env.DRIVE_CLIENT_ID, client_secret: env.DRIVE_CLIENT_SECRET, refresh_token: env.DRIVE_REFRESH_TOKEN,
    });
  }
  const r = await fetchImpl(URL_TOKEN, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: cuerpo });
  const datos = await r.json().catch(() => ({}));
  if (!r.ok || typeof datos.access_token !== 'string') {
    throw new ErrorDrive('credencial', 'Google no aceptó el permiso de Drive. Revisa la conexión en el servidor.');
  }
  cacheToken = { clave, token: datos.access_token, hasta: ahora + (Number(datos.expires_in) || 3600) * 1000 };
  return datos.access_token;
}

export class ErrorDrive extends Error {
  constructor(codigo, mensaje) {
    super(mensaje);
    this.codigo = codigo;
  }
}

const comoElemento = (f) => ({
  id: f.id, nombre: f.name, tipo: f.mimeType, modificado: f.modifiedTime ?? null, enlace: f.webViewLink ?? null,
});

// Lo que hay directamente dentro de una carpeta (todas las páginas, hasta
// MAX_ELEMENTOS). `cuenta.truncado` queda en true si Drive tenía más.
async function hijosDe(carpetaId, token, fetchImpl, cuenta = {}) {
  const elementos = [];
  let pagina = '';
  do {
    const url = new URL(URL_ARCHIVOS);
    url.searchParams.set('q', `'${carpetaId.replace(/'/g, '')}' in parents and trashed = false`);
    url.searchParams.set('fields', 'nextPageToken, files(id, name, mimeType, modifiedTime, webViewLink)');
    url.searchParams.set('pageSize', '1000');
    url.searchParams.set('supportsAllDrives', 'true');
    url.searchParams.set('includeItemsFromAllDrives', 'true');
    url.searchParams.set('orderBy', 'folder,name');
    if (pagina) url.searchParams.set('pageToken', pagina);
    // eslint-disable-next-line no-await-in-loop
    const r = await fetchImpl(url.href, { headers: { authorization: `Bearer ${token}` } });
    if (r.status === 404) throw new ErrorDrive('sin_permiso', 'La cuenta conectada no ve esa carpeta. Compártela con ella como lectora.');
    if (r.status === 401 || r.status === 403) throw new ErrorDrive('sin_permiso', 'Drive no dejó leer la carpeta: falta compartirla con la cuenta conectada.');
    if (!r.ok) throw new ErrorDrive('drive', `Drive respondió ${r.status}.`);
    // eslint-disable-next-line no-await-in-loop
    const datos = await r.json();
    elementos.push(...(datos.files ?? []).map(comoElemento));
    pagina = datos.nextPageToken ?? '';
  } while (pagina && elementos.length < MAX_ELEMENTOS);
  if (pagina) cuenta.truncado = true;
  return elementos;
}

// Archivos dentro de una carpeta y sus subcarpetas (hasta PROFUNDIDAD), con
// la ruta de subcarpetas desde ella.
async function archivosBajo(carpetaId, token, fetchImpl, { ruta = [], nivel = 1, cuenta = { n: 0 } } = {}) {
  const archivos = [];
  for (const h of await hijosDe(carpetaId, token, fetchImpl, cuenta)) {
    cuenta.n += 1;
    if (cuenta.n > MAX_ELEMENTOS) { cuenta.truncado = true; break; }
    if (h.tipo === CARPETA) {
      if (nivel < PROFUNDIDAD) {
        // eslint-disable-next-line no-await-in-loop
        archivos.push(...await archivosBajo(h.id, token, fetchImpl, { ruta: [...ruta, h.nombre], nivel: nivel + 1, cuenta }));
      } else {
        cuenta.truncado = true; // una carpeta más honda queda sin leer
      }
    } else {
      archivos.push({ ...h, ruta });
    }
  }
  return archivos;
}

// Lee la carpeta del proyecto en Drive y arma su mapa.
export async function leerProyectoDeDrive(proyecto, env, { anterior = null, ajustes = null, fetchImpl = fetch, ahora = Date.now() } = {}) {
  const raizId = carpetaIdDeUrl(proyecto?.driveUrl);
  if (!raizId) throw new ErrorDrive('sin_carpeta', 'El proyecto no tiene un enlace a una carpeta de Drive.');
  const token = await tokenDrive(env, { fetchImpl, ahora });
  const cuenta = { n: 0, truncado: false };
  const hijos = await hijosDe(raizId, token, fetchImpl, cuenta);
  cuenta.n = hijos.length;
  const mapa = mapaConfigurado(ajustes);
  const previas = anterior?.raizId === raizId ? anterior.carpetas : [];
  const { carpetas, faltantes, sueltos } = reconocerCarpetas(hijos, { anterior: previas, mapa });
  for (const carpeta of carpetas) {
    // eslint-disable-next-line no-await-in-loop
    carpeta.archivos = await archivosBajo(carpeta.id, token, fetchImpl, { cuenta });
  }
  // Fuera del mapa: archivos sueltos en la raíz y lo que hay en carpetas sin número.
  const fueraDelMapa = [];
  for (const s of sueltos) {
    if (s.tipo === CARPETA) {
      // eslint-disable-next-line no-await-in-loop
      fueraDelMapa.push(...await archivosBajo(s.id, token, fetchImpl, { ruta: [s.nombre], cuenta }));
    } else {
      fueraDelMapa.push({ ...s, ruta: [] });
    }
  }
  return {
    proyectoId: proyecto.id,
    raizId,
    actualizado: new Date(ahora).toISOString(),
    carpetas,
    faltantes,
    fueraDelMapa,
    incompleto: cuenta.truncado || cuenta.n > MAX_ELEMENTOS,
  };
}

const claveDe = (proyectoId) => `${PREFIJO_DRIVE}${encodeURIComponent(proyectoId)}.json`;

export async function lecturaGuardada(bucket, proyectoId) {
  const objeto = await bucket.get(claveDe(proyectoId));
  if (!objeto) return null;
  try { return JSON.parse(await objeto.text()); } catch { return null; }
}

// La lectura del proyecto: la guardada si está fresca; si no (o con
// `forzar`), vuelve a leer Drive y la guarda. Si Drive falla y hay una
// guardada, la devuelve con el error para que la app diga desde cuándo es.
export async function lecturaDeProyecto(bucket, env, { proyecto, ajustes, forzar = false, fetchImpl = fetch, ahora = Date.now() }) {
  const guardadaCualquiera = await lecturaGuardada(bucket, proyecto.id);
  // Solo vale la lectura de la carpeta que el proyecto tiene hoy.
  const guardada = guardadaCualquiera && guardadaCualquiera.raizId === carpetaIdDeUrl(proyecto.driveUrl) ? guardadaCualquiera : null;
  const fresca = guardada
    && Date.parse(guardada.actualizado) + MINUTOS_FRESCA * 60_000 > ahora;
  if (fresca && !forzar) return { lectura: guardada, desdeCopia: true };
  let lectura;
  try {
    lectura = await leerProyectoDeDrive(proyecto, env, { anterior: guardadaCualquiera, ajustes, fetchImpl, ahora });
  } catch (e) {
    // Un corte de red (fetch que falla) cuenta como error de Drive: se
    // devuelve la última lectura igual que con una respuesta de error.
    const falla = e instanceof ErrorDrive ? e : new ErrorDrive('red', 'No se pudo llegar a Drive. Se muestra la última lectura.');
    if (!(e instanceof ErrorDrive)) console.error('Drive:', e);
    return { lectura: guardada, desdeCopia: true, error: { codigo: falla.codigo, mensaje: falla.message } };
  }
  await bucket.put(claveDe(proyecto.id), JSON.stringify(lectura), { httpMetadata: { contentType: 'application/json' } });
  return { lectura, desdeCopia: false };
}
