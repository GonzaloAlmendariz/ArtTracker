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
//     DRIVE_CLIENT_SECRET y DRIVE_REFRESH_TOKEN; o, más simple, «Conectar
//     Drive» en Ajustes (drive-conexion.js), que arma ese mismo modo.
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
  // La clave lleva el token de refresco: al cambiar de cuenta desde la app,
  // cada isolate nota el cambio aunque no haya pasado por _olvidarToken().
  const clave = modo === 'dueno' ? `dueno:${env.DRIVE_CLIENT_ID}:${env.DRIVE_REFRESH_TOKEN}` : `sa:${correoCuentaServicio(env)}`;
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
    if (modo === 'dueno' && datos.error === 'invalid_grant') {
      throw new ErrorDrive('credencial', 'El permiso de Drive venció o se retiró. Vuelve a conectarlo en Ajustes › Accesos › Google Drive.');
    }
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
  // Quién lo cambió por última vez: lo dice la bandeja de novedades (tanda 10).
  ...(f.lastModifyingUser?.displayName ? { modificadoPor: String(f.lastModifyingUser.displayName).slice(0, 80) } : {}),
});

// Presupuesto de peticiones a Google por lectura. Un Worker del plan gratis
// tiene 50 subpeticiones por petición (las del almacén también cuentan), así
// que la lectura se hace por niveles, pidiendo varias carpetas a la vez, y
// para antes de gastar el presupuesto, marcando la lectura como incompleta.
export const MAX_PETICIONES = 30;
const PADRES_POR_PETICION = 25;

async function pedirDrive(url, token, fetchImpl, cuenta) {
  if (cuenta.peticiones >= MAX_PETICIONES) {
    cuenta.truncado = true;
    return null;
  }
  cuenta.peticiones += 1;
  const r = await fetchImpl(url.href, { headers: { authorization: `Bearer ${token}` } });
  if (r.status === 404) throw new ErrorDrive('sin_permiso', 'La cuenta conectada no ve esa carpeta. Compártela con ella como lectora.');
  if (r.status === 401 || r.status === 403) throw new ErrorDrive('sin_permiso', 'Drive no dejó leer la carpeta: falta compartirla con la cuenta conectada.');
  if (!r.ok) throw new ErrorDrive('drive', `Drive respondió ${r.status}.`);
  return r.json();
}

// La carpeta raíz existe y la cuenta la ve (si no, Drive responde 404).
async function comprobarRaiz(raizId, token, fetchImpl, cuenta) {
  const url = new URL(`${URL_ARCHIVOS}/${encodeURIComponent(raizId)}`);
  url.searchParams.set('fields', 'id, mimeType');
  url.searchParams.set('supportsAllDrives', 'true');
  const datos = await pedirDrive(url, token, fetchImpl, cuenta);
  if (datos && datos.mimeType && datos.mimeType !== CARPETA) throw new ErrorDrive('sin_carpeta', 'El enlace del proyecto no es una carpeta de Drive.');
}

// Lo que hay directamente dentro de varias carpetas a la vez (todas las
// páginas). Cada elemento trae `padre`. Respeta el presupuesto y el tope de
// elementos; si queda algo sin leer, marca `cuenta.truncado`.
async function hijosDeVarias(padres, token, fetchImpl, cuenta) {
  const elementos = [];
  const conjunto = new Set(padres);
  for (let i = 0; i < padres.length; i += PADRES_POR_PETICION) {
    const grupo = padres.slice(i, i + PADRES_POR_PETICION);
    const consulta = `(${grupo.map((id) => `'${id.replace(/'/g, '')}' in parents`).join(' or ')}) and trashed = false`;
    let pagina = '';
    do {
      if (cuenta.n >= MAX_ELEMENTOS) { cuenta.truncado = true; return elementos; }
      const url = new URL(URL_ARCHIVOS);
      url.searchParams.set('q', consulta);
      url.searchParams.set('fields', 'nextPageToken, files(id, name, mimeType, modifiedTime, webViewLink, parents, lastModifyingUser(displayName))');
      url.searchParams.set('pageSize', '1000');
      url.searchParams.set('supportsAllDrives', 'true');
      url.searchParams.set('includeItemsFromAllDrives', 'true');
      url.searchParams.set('orderBy', 'folder,name');
      if (pagina) url.searchParams.set('pageToken', pagina);
      // eslint-disable-next-line no-await-in-loop
      const datos = await pedirDrive(url, token, fetchImpl, cuenta);
      if (!datos) return elementos;
      for (const f of datos.files ?? []) {
        if (cuenta.n >= MAX_ELEMENTOS) { cuenta.truncado = true; return elementos; }
        cuenta.n += 1;
        elementos.push({ ...comoElemento(f), padre: (f.parents ?? []).find((id) => conjunto.has(id)) ?? grupo[0] });
      }
      pagina = datos.nextPageToken ?? '';
    } while (pagina);
  }
  return elementos;
}

// Archivos bajo varias carpetas de arranque, por niveles (hasta PROFUNDIDAD).
// inicio: Map(id → { grupo, ruta }). Devuelve Map(grupo → [archivo con ruta]).
async function archivosPorNiveles(inicio, token, fetchImpl, cuenta) {
  const porGrupo = new Map();
  let frente = new Map(inicio);
  for (let nivel = 1; frente.size; nivel += 1) {
    if (nivel > PROFUNDIDAD) { cuenta.truncado = true; break; }
    // eslint-disable-next-line no-await-in-loop
    const hijos = await hijosDeVarias([...frente.keys()], token, fetchImpl, cuenta);
    const siguiente = new Map();
    for (const h of hijos) {
      const origen = frente.get(h.padre);
      if (!origen) continue;
      const { padre: _padre, ...limpio } = h;
      if (h.tipo === CARPETA) {
        siguiente.set(h.id, { grupo: origen.grupo, ruta: [...origen.ruta, h.nombre] });
      } else {
        if (!porGrupo.has(origen.grupo)) porGrupo.set(origen.grupo, []);
        porGrupo.get(origen.grupo).push({ ...limpio, ruta: origen.ruta });
      }
    }
    if (cuenta.truncado) break;
    frente = siguiente;
  }
  return porGrupo;
}

// Lee la carpeta del proyecto en Drive y arma su mapa.
export async function leerProyectoDeDrive(proyecto, env, { anterior = null, ajustes = null, fetchImpl = fetch, ahora = Date.now() } = {}) {
  const raizId = carpetaIdDeUrl(proyecto?.driveUrl);
  if (!raizId) throw new ErrorDrive('sin_carpeta', 'El proyecto no tiene un enlace a una carpeta de Drive.');
  const token = await tokenDrive(env, { fetchImpl, ahora });
  const cuenta = { n: 0, peticiones: 0, truncado: false };
  await comprobarRaiz(raizId, token, fetchImpl, cuenta);
  const hijos = (await hijosDeVarias([raizId], token, fetchImpl, cuenta)).map(({ padre: _padre, ...h }) => h);
  const mapa = mapaConfigurado(ajustes);
  const previas = anterior?.raizId === raizId ? anterior.carpetas : [];
  const { carpetas, faltantes, sueltos } = reconocerCarpetas(hijos, { anterior: previas, mapa });
  // Se recorren juntas las carpetas del mapa y las carpetas sueltas.
  const inicio = new Map();
  for (const c of carpetas) inicio.set(c.id, { grupo: `n${c.numero}`, ruta: [] });
  for (const s of sueltos) if (s.tipo === CARPETA) inicio.set(s.id, { grupo: 'fuera', ruta: [s.nombre] });
  const porGrupo = cuenta.truncado ? new Map() : await archivosPorNiveles(inicio, token, fetchImpl, cuenta);
  for (const c of carpetas) c.archivos = porGrupo.get(`n${c.numero}`) ?? [];
  // Fuera del mapa: lo que hay en carpetas sin número y los archivos sueltos en la raíz.
  const fueraDelMapa = [
    ...(porGrupo.get('fuera') ?? []),
    ...sueltos.filter((s) => s.tipo !== CARPETA).map((s) => ({ ...s, ruta: [] })),
  ];
  return {
    proyectoId: proyecto.id,
    raizId,
    actualizado: new Date(ahora).toISOString(),
    carpetas,
    faltantes,
    fueraDelMapa,
    incompleto: cuenta.truncado,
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
// `alRenovar(anterior, lectura)`: se llama tras guardar una lectura nueva de
// Drive (la bandeja de novedades compara ahí qué archivos llegaron). Nunca
// hace fallar la lectura.
export async function lecturaDeProyecto(bucket, env, {
  proyecto, ajustes, forzar = false, fetchImpl = fetch, ahora = Date.now(), alRenovar = null,
}) {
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
    const falla = e instanceof ErrorDrive ? e : new ErrorDrive('red', 'No se pudo llegar a Drive. Inténtalo de nuevo en un momento.');
    if (!(e instanceof ErrorDrive)) console.error('Drive:', e);
    return { lectura: guardada, desdeCopia: true, error: { codigo: falla.codigo, mensaje: falla.message } };
  }
  await bucket.put(claveDe(proyecto.id), JSON.stringify(lectura), { httpMetadata: { contentType: 'application/json' } });
  if (alRenovar) {
    try { await alRenovar(guardadaCualquiera, lectura); } catch (e) { console.error('Novedades de Drive:', e); }
  }
  return { lectura, desdeCopia: false };
}
