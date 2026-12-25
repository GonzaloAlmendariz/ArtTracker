// Lo que trae un Excel que se va a enviar: cuántos casos, columnas y hojas, si
// alguna columna identifica a las personas y si hay códigos repetidos (dueño, 25
// dic 2026). Se lee en el equipo de quien envía. De aquí salen solo cifras y
// nombres de columnas, nunca lo que dice una celda.
import { extensionDe, normalizarExcel } from './adjuntos.js';

// Más grande tarda demasiado en el teléfono: se envía sin leerlo.
export const MAX_BYTES_LECTURA = 8 * 1024 * 1024;

const lista = (v) => (Array.isArray(v) ? v : []);
// Los libros que escribe un programa traen las tildes como "&#243;".
const rotuloDe = (v) => String(v).replace(/&#(x[\da-f]+|\d+);/gi, (_, n) => String.fromCodePoint(/^x/i.test(n) ? parseInt(n.slice(1), 16) : Number(n)))
  .replace(/&(amp|quot|apos|lt|gt);/g, (_, n) => ({ amp: '&', quot: '"', apos: "'", lt: '<', gt: '>' })[n]).trim();
const llano = (v) => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[_./°º-]+/g, ' ').replace(/\s+/g, ' ').trim();
const lleno = (v) => v !== null && v !== undefined && String(v).trim() !== '';

// Un rótulo corto que nombra el dato. Una pregunta de la encuesta que lo
// menciona ("¿Usa correo electrónico?") no cuenta.
const PERSONALES = [
  /^(\d+ )?(primer |segundo )?(nombres?|apellidos?)( (paterno|materno|completos?))?( y apellidos?| y nombres?)?$/,
  /^(nombres?|apellidos?|telefono|celular|correo|direccion|dni|documento)( y apellidos?)? (completos? )?del? (la |el )?(encuestad|entrevistad|participante|informante|persona|titular|contacto|jefe|alumn|estudiante|docente|benefici)/,
  /^((n|no|nro|num|numero)( de)? )?(dni|documento( de identidad)?|carnet de extranjeria|pasaporte)$/,
  /^((n|no|nro|num|numero)( de)? )?(telefonos?|celular(es)?|movil|whatsapp)( \d| de contacto| fijo| celular)?$/,
  /^(correos?|e ?mails?|mails?)( electronicos?)?( de contacto)?$/,
  /^(direccion|domicilio)( exacta| de domicilio| de la vivienda| del hogar)?$/,
];
const esPersonal = (rotulo) => rotulo.length <= 60 && !/[?¿]/.test(rotulo) && PERSONALES.some((p) => p.test(llano(rotulo)));
const esCodigo = (rotulo) => rotulo.length <= 40 && /^((id|codigo|cod|folio|uuid|key|n|no|nro|numero)\b.*|.* (id|codigo|folio))$/.test(llano(rotulo));

// `hojas`: [{ filas: [[celda]] }]. Los casos son los de la hoja con más filas;
// la primera fila escrita lleva los nombres de las columnas.
export function resumenDeHojas(hojas) {
  const leidas = lista(hojas).map((h) => lista(h?.filas).filter((fila) => lista(fila).some(lleno))).filter((filas) => filas.length);
  if (!leidas.length) return null;
  const mayor = leidas.reduce((a, b) => (b.length > a.length ? b : a));
  const [cabecera, ...casos] = mayor;
  const columnas = cabecera.map((rotulo, i) => ({ rotulo: lleno(rotulo) ? rotuloDe(rotulo) : '', i })).filter((c) => c.rotulo);
  const conDatos = (c) => casos.some((fila) => lleno(fila[c.i]));
  const personales = leidas.flatMap((filas) => {
    const datos = filas.slice(1);
    return filas[0].map((rotulo, i) => ({ rotulo: lleno(rotulo) ? rotuloDe(rotulo) : '', i }))
      .filter((c) => c.rotulo && esPersonal(c.rotulo) && datos.some((fila) => lleno(fila[c.i]))).map((c) => c.rotulo);
  });
  const primera = columnas[0];
  let repetidos = 0;
  if (primera && esCodigo(primera.rotulo) && conDatos(primera)) {
    const vistos = new Set();
    const dos = new Set();
    for (const fila of casos) {
      if (!lleno(fila[primera.i])) continue;
      const valor = String(fila[primera.i]).trim();
      (vistos.has(valor) ? dos : vistos).add(valor);
    }
    repetidos = dos.size;
  }
  return normalizarExcel({ casos: casos.length, columnas: columnas.length, hojas: leidas.length, personales: [...new Set(personales)], repetidos });
}

export const tieneAvisos = (excel) => Boolean(excel?.personales?.length || excel?.repetidos);

// Nunca falla: un libro que no se puede leer se envía igual, sin cifras.
export async function leerExcelEnviado(archivo, leer = null) {
  if (extensionDe(archivo?.name) !== 'XLSX' || !archivo.size || archivo.size > MAX_BYTES_LECTURA) return null;
  try {
    const leerLibro = leer ?? (await import('read-excel-file/browser')).default;
    const libro = await leerLibro(archivo);
    // Según la versión de la librería llega una hoja o todas.
    const hojas = Array.isArray(libro?.[0]) ? [{ filas: libro }] : lista(libro).map((h) => ({ filas: h.data ?? h.rows ?? h.filas }));
    return resumenDeHojas(hojas);
  } catch {
    return null;
  }
}
