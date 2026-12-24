// Un proyecto nuevo leído de una frase: "Encuesta de satisfacción para la
// Municipalidad, entrega el 26 de marzo" (dueño, 23 dic). Solo se saca lo que
// la frase dice; lo que no se entiende queda en el nombre, a la vista.
import { MES_DE, MES_PATRON } from './fechas-naturales.js';
import { validarIdentidadProyecto } from './project-identity.js';

// Quita las tildes sin cambiar el largo: las posiciones valen en el original.
const sinTildes = (texto) => [...texto].map((c) => c.normalize('NFD')[0]).join('');
const VERBO = '(?:(?:informe|fecha|entrega) final|entrega|se entrega|entregar|termina|terminar|cierra|cierre|vence|hasta|para)';
const DIA = `(\\d{1,2})(?:ro|º)?(?:\\s*(?:de\\s+)?(${MES_PATRON})\\b\\.?|[/-](\\d{1,2})(?!\\d))(?:\\s*(?:del?\\s+|/|-)?\\s*(20\\d{2}))?`;
const CON_VERBO = new RegExp(`[\\s,;.]*(?:\\b(?:y|que|con)\\s+)?\\b${VERBO}:?\\s*(?:es\\s+)?(?:el\\s+|al\\s+)?${DIA}(?=[\\s,.;]|$)`, 'i');
const AL_FINAL = new RegExp(`[\\s,;.]+(?:el|al)\\s+${DIA}[\\s.]*$`, 'i');
const INSTITUCION = 'municipalidad|ministerio|universidad|gobierno|empresa|fundacion|colegio|instituto|ong|banco|hospital|asociacion|camara';
const CLIENTE_CON_MAYUSCULA = /[\s,;]*(?:\bcliente:?\s+(?:es\s+)?|\bpara\s+)((?:(?:el|la|los|las)\s+)?\p{Lu}[^,;]*?)\s*(?=[,;]|$)/u;
const CLIENTE_INSTITUCION = new RegExp(`[\\s,;]*\\bpara\\s+((?:(?:el|la|un|una)\\s+)?(?:${INSTITUCION})\\b[^,;]*?)\\s*(?=[,;]|$)`, 'i');

const conMayuscula = (texto) => (texto ? texto[0].toLocaleUpperCase('es') + texto.slice(1) : '');
const quitar = (texto, m) => `${texto.slice(0, m.index)} ${texto.slice(m.index + m[0].length)}`;

function fechaDe(m, hoy) {
  const dia = Number(m[1]);
  const mes = m[2] ? MES_DE.get(m[2].toLowerCase()) : Number(m[3]);
  const enAnio = (anio) => `${anio}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
  let anio = m[4] ? Number(m[4]) : Number(hoy.slice(0, 4));
  if (!m[4] && enAnio(anio) < hoy) anio += 1;
  const existe = mes >= 1 && mes <= 12 && dia >= 1 && dia <= new Date(Date.UTC(anio, mes, 0)).getUTCDate();
  return existe ? enAnio(anio) : null;
}

export function leerFraseDeProyecto(texto, hoy) {
  let resto = String(texto ?? '').normalize('NFC');
  let deadline = null;
  for (const patron of [CON_VERBO, AL_FINAL]) {
    const m = !deadline && sinTildes(resto).match(patron);
    const fecha = m && fechaDe(m, hoy);
    if (fecha) { deadline = fecha; resto = quitar(resto, m).trim(); }
  }
  let cliente = '';
  // "Para docentes", en minúscula, puede ser a quién se encuesta: se queda.
  const deInstitucion = sinTildes(resto).match(CLIENTE_INSTITUCION);
  const c = resto.match(CLIENTE_CON_MAYUSCULA) ?? deInstitucion;
  if (c) {
    const inicio = c.index + c[0].indexOf(c[1]);
    cliente = conMayuscula(resto.slice(inicio, inicio + c[1].length).replace(/^(el|la|los|las|un|una)\s+/i, '').replace(/[\s.]+$/, ''));
    resto = quitar(resto, c);
  }
  const nombre = resto.replace(/\s+/g, ' ').replace(/\s+([,;.])/g, '$1').replace(/^[\s,;.]+|[\s,;.]+$/g, '');
  return { nombre: conMayuscula(nombre), cliente, deadline };
}

const VACIAS = new Set('de del la el los las y a en para con por un una su sus al e o sobre'.split(' '));
const GENERICAS = new Set('estudio encuesta evaluacion diagnostico proyecto servicio consultoria programa monitoreo linea base'.split(' '));

// Un código corto que ningún otro proyecto usa. Se propone; no se pone solo.
export function codigoSugerido(data, nombre, anio) {
  const palabras = (sinTildes(nombre).toLowerCase().match(/[a-zñ]+/g) ?? []).filter((x) => !VACIAS.has(x));
  const propias = palabras.filter((x) => !GENERICAS.has(x));
  const sigla = nombre.match(/(?<!\p{L})\p{Lu}{3,6}(?!\p{L})/u)?.[0];
  const candidatos = [sigla, propias[0]?.slice(0, 3), palabras.map((x) => x[0]).join('').slice(0, 4), propias[0]?.slice(0, 4), propias[1]?.slice(0, 3), palabras[0]?.slice(0, 3)]
    .filter((x) => x?.length >= 3)
    .map((x) => `${sinTildes(x).toUpperCase()}-${anio}`);
  const libre = (codigo) => !validarIdentidadProyecto(data, { nombre: 'x', codigo }).errores.codigo;
  return candidatos.find(libre) ?? null;
}
