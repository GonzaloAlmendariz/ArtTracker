// Validador mínimo de JSON Schema para las operaciones (sin dependencias, para
// que corra igual en la app, en Node y en un Worker de Cloudflare). Cubre el
// subconjunto que usa el catálogo: type, required, properties,
// additionalProperties, enum, const, pattern, format (date, time, date-time),
// minLength, maxLength, minimum, maximum, minItems, maxItems, items y default.
// Devuelve la lista de errores en español, con la ruta del campo.

const ISO_DIA = /^\d{4}-\d{2}-\d{2}$/;
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

export function diaValido(valor) {
  if (typeof valor !== 'string' || !ISO_DIA.test(valor)) return false;
  const fecha = new Date(`${valor}T00:00:00.000Z`);
  return !Number.isNaN(fecha.getTime()) && fecha.toISOString().slice(0, 10) === valor;
}

const FORMATOS = {
  date: (v) => diaValido(v),
  time: (v) => HORA.test(v),
  'date-time': (v) => !Number.isNaN(new Date(v).getTime()) && /T/.test(v),
  uri: (v) => /^https?:\/\/[^\s]+$/i.test(v),
};

const tipoDe = (valor) => {
  if (valor === null) return 'null';
  if (Array.isArray(valor)) return 'array';
  if (Number.isInteger(valor)) return 'integer';
  return typeof valor;
};

const coincideTipo = (esperado, valor) => {
  const real = tipoDe(valor);
  const lista = Array.isArray(esperado) ? esperado : [esperado];
  return lista.some((tipo) => tipo === real || (tipo === 'number' && real === 'integer'));
};

const nombreRuta = (ruta) => ruta || 'entrada';

export function validarEsquema(esquema, valor, ruta = '') {
  const errores = [];
  if (!esquema || typeof esquema !== 'object') return errores;
  if (esquema.type && !coincideTipo(esquema.type, valor)) {
    errores.push(`${nombreRuta(ruta)}: se esperaba ${[].concat(esquema.type).join(' o ')}`);
    return errores;
  }
  if (Object.hasOwn(esquema, 'const') && valor !== esquema.const) {
    errores.push(`${nombreRuta(ruta)}: debe ser ${JSON.stringify(esquema.const)}`);
  }
  if (esquema.enum && !esquema.enum.includes(valor)) {
    errores.push(`${nombreRuta(ruta)}: debe ser uno de ${esquema.enum.map((v) => JSON.stringify(v)).join(', ')}`);
  }
  if (typeof valor === 'string') {
    if (esquema.minLength != null && valor.trim().length < esquema.minLength) errores.push(`${nombreRuta(ruta)}: no puede estar vacío`);
    if (esquema.maxLength != null && valor.length > esquema.maxLength) errores.push(`${nombreRuta(ruta)}: máximo ${esquema.maxLength} caracteres`);
    if (esquema.pattern && !new RegExp(esquema.pattern).test(valor)) errores.push(`${nombreRuta(ruta)}: formato no válido`);
    if (esquema.format && FORMATOS[esquema.format] && !FORMATOS[esquema.format](valor)) {
      errores.push(`${nombreRuta(ruta)}: ${esquema.format === 'date' ? 'fecha no válida (AAAA-MM-DD)' : esquema.format === 'time' ? 'hora no válida (HH:MM)' : `formato ${esquema.format} no válido`}`);
    }
  }
  if (typeof valor === 'number') {
    if (esquema.minimum != null && valor < esquema.minimum) errores.push(`${nombreRuta(ruta)}: mínimo ${esquema.minimum}`);
    if (esquema.maximum != null && valor > esquema.maximum) errores.push(`${nombreRuta(ruta)}: máximo ${esquema.maximum}`);
  }
  if (Array.isArray(valor)) {
    if (esquema.minItems != null && valor.length < esquema.minItems) errores.push(`${nombreRuta(ruta)}: al menos ${esquema.minItems} elemento(s)`);
    if (esquema.maxItems != null && valor.length > esquema.maxItems) errores.push(`${nombreRuta(ruta)}: máximo ${esquema.maxItems} elementos`);
    if (esquema.items) valor.forEach((item, i) => errores.push(...validarEsquema(esquema.items, item, `${ruta}[${i}]`)));
  }
  if (tipoDe(valor) === 'object') {
    for (const campo of esquema.required ?? []) {
      if (valor[campo] === undefined) errores.push(`${ruta ? `${ruta}.` : ''}${campo}: es obligatorio`);
    }
    const propiedades = esquema.properties ?? {};
    for (const [campo, sub] of Object.entries(valor)) {
      const rutaCampo = ruta ? `${ruta}.${campo}` : campo;
      if (propiedades[campo]) {
        if (sub === undefined) continue;
        errores.push(...validarEsquema(propiedades[campo], sub, rutaCampo));
      } else if (esquema.additionalProperties === false) {
        errores.push(`${rutaCampo}: campo no permitido`);
      }
    }
  }
  return errores;
}

// Completa los valores por omisión declarados en el esquema (solo primer
// nivel; no inventa nada que el esquema no diga).
export function conDefectos(esquema, valor) {
  if (!valor || typeof valor !== 'object' || Array.isArray(valor)) return valor;
  const salida = { ...valor };
  for (const [campo, sub] of Object.entries(esquema?.properties ?? {})) {
    if (salida[campo] === undefined && Object.hasOwn(sub, 'default')) salida[campo] = structuredClone(sub.default);
  }
  return salida;
}
