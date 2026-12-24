// Almacén sin tarjeta: un Durable Object con SQLite (plan gratuito de
// Workers) que imita lo poco de R2 que usa el Worker: get/head/put con
// If-Match / If-None-Match: * y list por prefijo. Así datos.js y modulos.js
// no cambian, y pasar a R2 más adelante es agregar el binding DATOS
// (bucketDe lo prefiere si existe) y subir los datos una vez.
//
// Un solo objeto (idFromName('arttracker')) es el único escritor: cada
// petición corre sola, así que comprobar el etag y escribir es atómico.
//
// SQLite en Durable Objects limita cada valor a 2 MB: el texto se parte en
// trozos de 512 K caracteres (≤ 2 MB aun en UTF-8 de 4 bytes).

const TROZO = 512 * 1024;
const DIA = 86400000;
// Lo que en R2 harían las reglas de ciclo de vida (y un tope para no
// acercarse a los 5 GB del plan gratuito).
export const RETENCION = [
  { prefijo: 'respaldos/', dias: 90, maximo: 400 },
  { prefijo: 'operaciones/', dias: 180, maximo: 20000 }, // viejo: ya no se escribe
  { prefijo: 'actividad/', dias: 365, maximo: 50000 },
  { prefijo: 'accesos/intentos/', dias: 2, maximo: 100 },
  // Nonces de «Entrar con Google» ya gastados: viven 10 minutos (google.js).
  { prefijo: 'accesos/nonces-usados/', dias: 1, maximo: 20000 },
  // Idas a Google de «Conectar Drive» y su marca de uso (drive-conexion.js).
  { prefijo: 'accesos/drive-pendiente/', dias: 1, maximo: 200 },
  // Marcas de la primera visita del día de cada persona (equipo.js).
  { prefijo: 'visitas/', dias: 3, maximo: 5000 },
];

const sinComillas = (etag) => String(etag ?? '').replace(/^W\//, '').replace(/"/g, '');

// Los trozos de un texto, sin partir en dos un emoji: cada mitad suelta se
// guardaría como un signo ilegible.
export function enTrozos(texto, largo = TROZO) {
  const trozos = [];
  for (let i = 0; i < texto.length;) {
    let fin = Math.min(i + largo, texto.length);
    if (fin < texto.length && /[\uD800-\uDBFF]/.test(texto[fin - 1])) fin -= 1;
    trozos.push(texto.slice(i, fin));
    i = fin;
  }
  return trozos.length ? trozos : [''];
}

// El núcleo recibe `sql` con la forma de ctx.storage.sql: exec(q, ...v) → cursor con toArray().
export function nucleoAlmacen(sql, { ahora = () => Date.now() } = {}) {
  sql.exec(`CREATE TABLE IF NOT EXISTS objetos (
    clave TEXT PRIMARY KEY, etag TEXT NOT NULL, bytes INTEGER NOT NULL,
    subido INTEGER NOT NULL, partes INTEGER NOT NULL)`);
  sql.exec(`CREATE TABLE IF NOT EXISTS partes (
    clave TEXT NOT NULL, n INTEGER NOT NULL, contenido TEXT NOT NULL,
    PRIMARY KEY (clave, n))`);

  const fila = (clave) => sql.exec('SELECT clave, etag, bytes, subido, partes FROM objetos WHERE clave = ?', clave).toArray()[0] ?? null;
  const borrar = (clave) => {
    sql.exec('DELETE FROM partes WHERE clave = ?', clave);
    sql.exec('DELETE FROM objetos WHERE clave = ?', clave);
  };
  const podar = () => {
    for (const { prefijo, dias, maximo } of RETENCION) {
      const viejos = sql.exec(
        `SELECT clave FROM objetos WHERE substr(clave, 1, ?) = ? AND (subido < ? OR clave NOT IN (
           SELECT clave FROM objetos WHERE substr(clave, 1, ?) = ? ORDER BY subido DESC, clave DESC LIMIT ?))`,
        prefijo.length, prefijo, ahora() - dias * DIA, prefijo.length, prefijo, maximo,
      ).toArray();
      for (const { clave } of viejos) borrar(clave);
    }
  };

  return {
    head(clave) {
      const f = fila(clave);
      return f ? { clave, etag: `"${f.etag}"`, bytes: f.bytes } : null;
    },
    get(clave) {
      const f = fila(clave);
      if (!f) return null;
      const trozos = sql.exec('SELECT contenido FROM partes WHERE clave = ? ORDER BY n', clave).toArray();
      return { clave, etag: `"${f.etag}"`, bytes: f.bytes, texto: trozos.map((t) => t.contenido).join('') };
    },
    put(clave, texto, { siCoincide, siNoExiste } = {}) {
      const actual = fila(clave);
      if (siNoExiste && actual) return null;
      if (siCoincide && (!actual || sinComillas(siCoincide) !== actual.etag)) return null;
      const etag = crypto.randomUUID().replace(/-/g, '');
      const trozos = enTrozos(texto);
      sql.exec('DELETE FROM partes WHERE clave = ?', clave);
      for (const [n, trozo] of trozos.entries()) sql.exec('INSERT INTO partes (clave, n, contenido) VALUES (?, ?, ?)', clave, n, trozo);
      sql.exec(
        'INSERT OR REPLACE INTO objetos (clave, etag, bytes, subido, partes) VALUES (?, ?, ?, ?, ?)',
        clave, etag, new TextEncoder().encode(texto).length, ahora(), trozos.length,
      );
      if (RETENCION.some(({ prefijo }) => clave.startsWith(prefijo))) podar();
      return { clave, etag: `"${etag}"` };
    },
    list({ prefijo = '', desde = '', limite = 1000 } = {}) {
      const filas = sql.exec(
        'SELECT clave, bytes FROM objetos WHERE substr(clave, 1, ?) = ? AND clave > ? ORDER BY clave LIMIT ?',
        prefijo.length, prefijo, desde, limite + 1,
      ).toArray();
      const pagina = filas.slice(0, limite);
      return { objetos: pagina, siguiente: filas.length > limite ? pagina.at(-1).clave : null };
    },
  };
}

// El Durable Object: recibe una operación por fetch (sin RPC, para que el
// Worker se pueda probar en Node sin el runtime de Cloudflare).
export class AlmacenArtTracker {
  constructor(ctx) {
    this.nucleo = nucleoAlmacen(ctx.storage.sql);
  }

  async fetch(request) {
    const { op, clave, texto, condicion, prefijo, desde } = await request.json();
    const r = op === 'get' ? this.nucleo.get(clave)
      : op === 'head' ? this.nucleo.head(clave)
      : op === 'put' ? this.nucleo.put(clave, texto, condicion)
      : op === 'list' ? this.nucleo.list({ prefijo, desde })
      : undefined;
    if (r === undefined) return new Response('operación desconocida', { status: 400 });
    return Response.json({ r });
  }
}

// Desde el Worker: un objeto con la forma de un bucket de R2 (lo que usan
// datos.js y modulos.js) que habla con el Durable Object.
export function bucketDO(espacio) {
  const stub = espacio.get(espacio.idFromName('arttracker'));
  const pedir = async (cuerpo) => {
    const respuesta = await stub.fetch('https://almacen/op', { method: 'POST', body: JSON.stringify(cuerpo) });
    if (!respuesta.ok) throw new Error(`Almacén: ${respuesta.status} ${await respuesta.text()}`);
    return (await respuesta.json()).r;
  };
  const comoObjeto = (o) => (o ? { key: o.clave, size: o.bytes, httpEtag: o.etag, text: async () => o.texto } : null);
  return {
    async get(clave) { return comoObjeto(await pedir({ op: 'get', clave })); },
    async head(clave) { return comoObjeto(await pedir({ op: 'head', clave })); },
    async put(clave, texto, { onlyIf } = {}) {
      const condicion = {
        siCoincide: onlyIf?.get?.('if-match') ?? undefined,
        siNoExiste: onlyIf?.get?.('if-none-match') === '*',
      };
      const r = await pedir({ op: 'put', clave, texto: String(texto), condicion });
      return r ? { key: r.clave, httpEtag: r.etag } : null;
    },
    async list({ prefix = '', cursor } = {}) {
      const r = await pedir({ op: 'list', prefijo: prefix, desde: cursor ?? '' });
      return {
        objects: r.objetos.map((o) => ({ key: o.clave, size: o.bytes })),
        truncated: Boolean(r.siguiente),
        cursor: r.siguiente ?? undefined,
      };
    },
  };
}

// R2 si está configurado (binding DATOS); si no, el Durable Object (ALMACEN).
export function bucketDe(env) {
  if (env.DATOS) return env.DATOS;
  if (env.ALMACEN) return bucketDO(env.ALMACEN);
  return undefined;
}
