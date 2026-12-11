// Los datos de ArtTracker como un solo JSON en R2, con control de concurrencia
// por etag: guardar exige el etag que se leyó; si otro dispositivo guardó en
// medio, R2 rechaza la escritura (412) y nada se pisa.
//
// Claves en el bucket:
//   datos/arttracker-data.json          el estado vigente
//   respaldos/<AAAA-MM-DD>T<HH>.json    el estado anterior al primer guardado
//                                       de cada hora (hora de Lima)
export const CLAVE_DATOS = 'datos/arttracker-data.json';
export const PREFIJO_RESPALDOS = 'respaldos/';
export const MAX_BYTES = 25 * 1024 * 1024;
const RESPALDO = /^\d{4}-\d{2}-\d{2}T\d{2}$/;

// Hora de Lima (UTC−5, sin horario de verano) para nombrar respaldos.
export const horaLima = (ms = Date.now()) => new Date(ms - 5 * 3600000).toISOString().slice(0, 13);

export function validarDatos(crudo) {
  if (typeof crudo !== 'string' || !crudo.length) return { ok: false, error: 'No llegaron datos.' };
  if (new TextEncoder().encode(crudo).length > MAX_BYTES) return { ok: false, error: 'Los datos superan el máximo permitido.' };
  let datos;
  try {
    datos = JSON.parse(crudo);
  } catch {
    return { ok: false, error: 'Los datos no son JSON válido.' };
  }
  if (!datos || typeof datos !== 'object' || Array.isArray(datos) || !Array.isArray(datos.proyectos)) {
    return { ok: false, error: 'Eso no parece un archivo de datos de ArtTracker.' };
  }
  return { ok: true, datos };
}

export async function leer(bucket) {
  const objeto = await bucket.get(CLAVE_DATOS);
  if (!objeto) return null;
  return { texto: await objeto.text(), etag: objeto.httpEtag };
}

// El respaldo guarda lo que este guardado va a reemplazar, y solo si de
// verdad lo va a reemplazar (su etag es el que se leyó). Se crea con
// If-None-Match: * para que dos guardados simultáneos no se pisen el
// respaldo de la hora.
async function respaldarSiToca(bucket, etagLeido, ahora) {
  const clave = `${PREFIJO_RESPALDOS}${horaLima(ahora)}.json`;
  if (await bucket.head(clave)) return null;
  const vigente = await bucket.get(CLAVE_DATOS);
  if (!vigente || vigente.httpEtag !== etagLeido) return null;
  const soloSiNoExiste = new Headers({ 'if-none-match': '*' });
  const creado = await bucket.put(clave, await vigente.text(), {
    onlyIf: soloSiNoExiste, httpMetadata: { contentType: 'application/json' },
  });
  return creado ? clave : null;
}

// condicion: { etag } para reemplazar lo leído, o { crear: true } si no había datos.
export async function escribir(bucket, texto, condicion, { ahora = Date.now() } = {}) {
  const validado = validarDatos(texto);
  if (!validado.ok) return { ok: false, estado: 400, error: validado.error };
  const onlyIf = new Headers();
  if (condicion?.crear) onlyIf.set('if-none-match', '*');
  else if (condicion?.etag) onlyIf.set('if-match', condicion.etag);
  else return { ok: false, estado: 428, error: 'Falta el etag de lo que se leyó (If-Match).' };
  if (!condicion.crear) await respaldarSiToca(bucket, condicion.etag, ahora);
  const resultado = await bucket.put(CLAVE_DATOS, texto, {
    onlyIf,
    httpMetadata: { contentType: 'application/json' },
  });
  if (!resultado) {
    return { ok: false, estado: 412, error: 'Otro dispositivo guardó cambios antes. Recarga para verlos.' };
  }
  return { ok: true, etag: resultado.httpEtag };
}

export async function listarRespaldos(bucket) {
  const ids = [];
  let cursor;
  do {
    // eslint-disable-next-line no-await-in-loop
    const pagina = await bucket.list({ prefix: PREFIJO_RESPALDOS, cursor });
    for (const objeto of pagina.objects) {
      const id = objeto.key.slice(PREFIJO_RESPALDOS.length).replace(/\.json$/, '');
      if (RESPALDO.test(id)) ids.push({ id, bytes: objeto.size });
    }
    cursor = pagina.truncated ? pagina.cursor : undefined;
  } while (cursor);
  return ids.sort((a, b) => b.id.localeCompare(a.id));
}

export async function leerRespaldo(bucket, id) {
  if (!RESPALDO.test(String(id ?? ''))) return null;
  const objeto = await bucket.get(`${PREFIJO_RESPALDOS}${id}.json`);
  return objeto ? objeto.text() : null;
}
