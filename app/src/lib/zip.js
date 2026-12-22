// Un .zip con los archivos de una entrega, sin librerías. Van sin comprimir
// (método «store»): casi todo lo que se entrega (xlsx, docx, pdf) ya viene
// comprimido, y así el tamaño total se sabe antes de leer el primer archivo y
// el servidor puede armarlo de a uno, sin tenerlos todos en memoria.
//
// Lógica pura, compartida por la app (demo) y el Worker (archivos.js).

const TABLA = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

export function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) c = TABLA[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

// Dos archivos con el mismo nombre se pisarían al abrir el zip: el segundo
// pasa a «base (2).xlsx». Sin distinguir mayúsculas, como en Mac y Windows.
export function nombresUnicos(nombres) {
  const usados = new Set();
  return nombres.map((nombre) => {
    const limpio = /^\.*$/.test(nombre ?? '') ? 'archivo' : nombre;
    const punto = limpio.lastIndexOf('.');
    const [base, ext] = punto > 0 ? [limpio.slice(0, punto), limpio.slice(punto)] : [limpio, ''];
    let unico = limpio;
    for (let n = 2; usados.has(unico.toLowerCase()); n += 1) unico = `${base} (${n})${ext}`;
    usados.add(unico.toLowerCase());
    return unico;
  });
}

// El nombre del .zip a partir del nombre del producto: sin los caracteres que
// Windows o Mac no aceptan en un archivo.
export function nombreDeZip(valor) {
  const limpio = String(valor ?? '')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/\.zip$/i, '')
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[. ]+|[. ]+$/g, '');
  // Por caracteres y no por unidades: un emoji no queda partido.
  return `${[...limpio].slice(0, 100).join('').trim() || 'Entrega'}.zip`;
}

// Fecha y hora en el formato del zip, en hora de Lima (UTC-5, sin horario de
// verano), que es la que se ve al abrirlo.
function fechaDos(iso) {
  const ms = Date.parse(iso ?? '');
  const d = new Date((Number.isFinite(ms) ? ms : Date.UTC(1980, 0, 1, 5)) - 5 * 3600000);
  const anio = Math.max(0, d.getUTCFullYear() - 1980);
  return {
    fecha: (anio << 9) | ((d.getUTCMonth() + 1) << 5) | d.getUTCDate(),
    hora: (d.getUTCHours() << 11) | (d.getUTCMinutes() << 5) | (d.getUTCSeconds() >> 1),
  };
}

const codificar = (texto) => new TextEncoder().encode(texto);
const UTF8 = 0x0800; // el nombre va en UTF-8

function cabecera(tamano, campos) {
  const bytes = new Uint8Array(tamano);
  const vista = new DataView(bytes.buffer);
  let en = 0;
  for (const [ancho, valor] of campos) {
    if (ancho === 4) vista.setUint32(en, valor, true); else vista.setUint16(en, valor, true);
    en += ancho;
  }
  return bytes;
}

// entradas: [{ nombre, bytes (tamaño), fecha? }]
export function tamanoDeZip(entradas) {
  return entradas.reduce((suma, e) => suma + 30 + 46 + 2 * codificar(e.nombre).length + e.bytes, 22);
}

// Va entregando los pedazos del zip. `leer(entrada)` da los bytes de cada una
// recién cuando le toca.
export async function* pedazosDeZip(entradas, leer) {
  const centrales = [];
  let posicion = 0;
  for (const entrada of entradas) {
    // eslint-disable-next-line no-await-in-loop
    const datos = await leer(entrada);
    // El tamaño ya se anunció: si no coincide, mejor cortar que dar un zip roto.
    if (datos.length !== entrada.bytes) throw new Error(`"${entrada.nombre}" no tiene el tamaño esperado`);
    const nombre = codificar(entrada.nombre);
    const { fecha, hora } = fechaDos(entrada.fecha);
    const comun = [[2, 20], [2, UTF8], [2, 0], [2, hora], [2, fecha], [4, crc32(datos)], [4, datos.length], [4, datos.length], [2, nombre.length], [2, 0]];
    centrales.push(cabecera(46, [[4, 0x02014b50], [2, 20], ...comun, [2, 0], [2, 0], [2, 0], [4, 0], [4, posicion]]), nombre);
    yield cabecera(30, [[4, 0x04034b50], ...comun]);
    yield nombre;
    yield datos;
    posicion += 30 + nombre.length + datos.length;
  }
  const largo = centrales.reduce((n, b) => n + b.length, 0);
  yield* centrales;
  yield cabecera(22, [[4, 0x06054b50], [2, 0], [2, 0], [2, entradas.length], [2, entradas.length], [4, largo], [4, posicion], [2, 0]]);
}
