import { addDays, diasLaborables, esFinDeSemana, MAX_DIAS_MICRO, rangoMicro } from './domain.js';
import { diasDeMicroExacta } from './convertir-actividad.js';

const ISO_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const rangoMicroFin = (micro) => rangoMicro(micro).fin;

const MONTHS = [
  ['enero', 'ene'], ['febrero', 'feb'], ['marzo', 'mar'], ['abril', 'abr'],
  ['mayo', 'may'], ['junio', 'jun'], ['julio', 'jul'], ['agosto', 'ago'],
  ['setiembre', 'septiembre', 'set', 'sep'], ['octubre', 'oct'],
  ['noviembre', 'nov'], ['diciembre', 'dic'],
];

const MONTH_BY_NAME = new Map(MONTHS.flatMap((names, index) =>
  names.map((name) => [name, index + 1])));

const PHASES = [
  {
    key: 'planificacion', name: 'Planificación e insumos',
    terms: ['aprobacion de la solicitud', 'aprobacion de la propuesta', 'propuesta tecnico', 'coordinacion',
      'plan de trabajo', 'terminos de referencia', 'contrato', 'base de datos', 'bases de datos', 'matriz de preguntas',
      'recepcion de instrumento', 'campana de difusion', 'sensibilizacion'],
  },
  {
    key: 'diseno', name: 'Diseño y validación',
    terms: ['instrumento', 'cuestionario', 'survey monkey', 'kobo', 'piloto', 'diseno muestral',
      'marco muestral', 'muestra', 'protocolo', 'manual de campo', 'hojas de ruta', 'materiales de campo'],
  },
  {
    key: 'campo', name: 'Trabajo de campo',
    terms: ['trabajo de campo', 'pre campo', 'aplicacion de encuesta', 'aplicacion de la encuesta', 'ejecucion de encuesta', 'campo de aplicacion',
      'entrevista', 'grupo focal', 'taller', 'recojo', 'levantamiento', 'supervision', 'monitoreo',
      'convocatoria', 'encuestador', 'visitas a docentes', 'capacitacion', 'rutas', 'cobertura',
      'fotocopias', 'impresiones para campo'],
  },
  {
    key: 'procesamiento', name: 'Procesamiento y sistematización',
    terms: ['procesamiento', 'transcripcion', 'digitacion', 'codificacion', 'limpieza', 'consistencia', 'diccionario de variables',
      'sistematizacion', 'base anonimizada', 'libro de codigos', 'control de calidad de data'],
  },
  {
    key: 'informe', name: 'Análisis e informes',
    terms: ['analisis', 'informe', 'reporte', 'ppt', 'presentacion de resultados', 'tablas', 'graficos',
      'estructura del informe', 'entregable'],
  },
  {
    key: 'cierre', name: 'Cierre y conformidad',
    terms: ['cierre administrativo', 'conformidad final', 'cierre del proyecto'],
  },
];

// Fases estándar que la revisión ofrece siempre, aunque el libro no las use.
export const FASES_IMPORTACION = PHASES.map((phase) => phase.name);

const HEADER_ALIASES = {
  activity: ['actividad', 'actividades', 'subactividad', 'subactividades', 'fases y sub actividades', 'fases y subactividades'],
  responsible: ['responsable', 'responsables'],
  product: ['producto / resultado esperado', 'producto resultado esperado', 'producto', 'resultado esperado'],
  period: ['periodo estimado', 'periodo', 'duracion'],
  start: ['fecha de inicio', 'fecha inicio', 'inicio'],
  end: ['fecha de entrega', 'fecha fin', 'fecha final', 'fin'],
  wbs: ['n°', 'nro', 'numero', 'n'],
};

const MARKERS = new Set(['x', 'a', 'c', '✓', '✔', '●', '■']);
const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

export const MAX_SCHEDULE_FILE_BYTES = 8 * 1024 * 1024;

// Algunos libros guardados por otras herramientas (no Excel) llegan con las
// tildes como referencias («Env&#237;o»): se leen como la letra que son.
const ENTIDADES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
export function decodificarEntidades(texto) {
  const valor = String(texto ?? '');
  if (!valor.includes('&')) return valor;
  return valor.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (entera, cuerpo) => {
    if (cuerpo[0] !== '#') return ENTIDADES[cuerpo.toLowerCase()] ?? entera;
    const n = cuerpo[1].toLowerCase() === 'x' ? parseInt(cuerpo.slice(2), 16) : parseInt(cuerpo.slice(1), 10);
    return Number.isInteger(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : entera;
  });
}

export function normalizarTexto(value) {
  return decodificarEntidades(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[“”"']/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function text(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return toIso(value);
  return decodificarEntidades(value).replace(/\s+/g, ' ').trim();
}

function toIso(date) {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function validIso(year, month, day) {
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return toIso(date);
}

function excelSerialToIso(value) {
  if (!Number.isFinite(value) || value < 20000 || value > 80000) return null;
  return toIso(new Date(Date.UTC(1899, 11, 30) + Math.floor(value) * 86400000));
}

function dateValue(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return toIso(value);
  if (typeof value === 'number') return excelSerialToIso(value);
  if (ISO_RE.test(String(value ?? ''))) return String(value);
  // Escrita a mano como texto: «15/12/2026» o «5-1-27».
  const escrita = /^(\d{1,2})([/.-])(\d{1,2})\2(\d{4}|\d{2})$/.exec(String(value ?? '').trim());
  if (escrita) return validIso(Number(escrita[4]) + (escrita[4].length === 2 ? 2000 : 0), Number(escrita[3]), Number(escrita[1]));
  return null;
}

function rowWidth(rows) {
  return Math.max(0, ...rows.map((row) => row.length));
}

function matchesAlias(value, aliases) {
  const normalized = normalizarTexto(value).replace(/[:*]+$/g, '').trim();
  return aliases.some((alias) => normalized === alias || normalized.startsWith(`${alias} `));
}

function findAlias(row, aliases) {
  return row.findIndex((value) => matchesAlias(value, aliases));
}

function headerForRows(rows) {
  let best = null;
  for (let rowIndex = 0; rowIndex < Math.min(rows.length, 22); rowIndex += 1) {
    const row = rows[rowIndex] ?? [];
    const activityCol = findAlias(row, HEADER_ALIASES.activity);
    const responsibleCol = findAlias(row, HEADER_ALIASES.responsible);
    const productCol = findAlias(row, HEADER_ALIASES.product);
    const periodCol = findAlias(row, HEADER_ALIASES.period);
    const startCol = findAlias(row, HEADER_ALIASES.start);
    const endCol = findAlias(row, HEADER_ALIASES.end);
    const wbsCol = findAlias(row, HEADER_ALIASES.wbs);
    let score = activityCol >= 0 ? 22 : 0;
    if (responsibleCol >= 0) score += 18;
    if (productCol >= 0) score += 8;
    if (periodCol >= 0) score += 5;
    if (startCol >= 0 && endCol >= 0) score += 28;
    if (wbsCol >= 0) score += 4;
    if (!best || score > best.score) {
      best = { rowIndex, activityCol, responsibleCol, productCol, periodCol, startCol, endCol, wbsCol, score };
    }
  }
  return best?.activityCol >= 0 ? best : null;
}

function monthFromCell(value) {
  const normalized = normalizarTexto(value);
  if (!normalized) return null;
  for (const [name, month] of MONTH_BY_NAME) {
    if (new RegExp(`(?:^|[^a-z])${name}(?:[^a-z]|$)`, 'i').test(normalized)) return month;
  }
  return null;
}

function dayFromCell(value) {
  if (typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 31) return value;
  const raw = String(value ?? '').trim();
  const combined = raw.match(/(?:^|\n|\s)(\d{1,2})(?:\s|$)/);
  if (!combined) return null;
  const day = Number(combined[1]);
  return day >= 1 && day <= 31 ? day : null;
}

function sourceYears(rows, fileName, defaultYear) {
  const years = new Set();
  const inspect = (value) => {
    if (value instanceof Date && !Number.isNaN(value.getTime())) years.add(value.getUTCFullYear());
    // Sin \b: en «Estudio 2026_15_07» el guion bajo cuenta como letra y ocultaría el año.
    for (const match of String(value ?? '').matchAll(/(?<!\d)(20\d{2})(?!\d)/g)) years.add(Number(match[1]));
  };
  rows.forEach((row) => row.forEach(inspect));
  inspect(fileName);
  if (years.size === 0) years.add(defaultYear);
  return [...years].filter((year) => year >= 2000 && year <= 2100).sort((a, b) => a - b);
}

function updatedContext(rows) {
  for (const row of rows) {
    for (const value of row) {
      const match = String(value ?? '').match(/actualizado al\s+(\d{1,2})[/.](\d{1,2})[/.](\d{2,4})/i);
      if (!match) continue;
      const year = match[3].length === 2 ? Number(`20${match[3]}`) : Number(match[3]);
      const iso = validIso(year, Number(match[2]), Number(match[1]));
      if (iso) return { day: Number(match[1]), month: Number(match[2]), year, iso };
    }
  }
  return null;
}

// Filas que pueden llevar el eje de fechas: todo lo que está encima del
// encabezado y las filas pegadas debajo que aún no nombran una actividad
// (p. ej. «Actividades» combinada en dos filas, con los números de día abajo).
function axisRowLimit(rows, header) {
  let limit = header.rowIndex;
  for (let rowIndex = header.rowIndex + 1; rowIndex <= header.rowIndex + 3 && rowIndex < rows.length; rowIndex += 1) {
    if (text(rows[rowIndex]?.[header.activityCol])) break;
    limit = rowIndex;
  }
  return limit;
}

// Los meses suelen venir en celdas combinadas: la librería solo entrega el
// nombre en la primera columna. Se arrastra hacia la derecha en cada fila.
function monthHints(rows, lastRow) {
  const hints = [];
  for (let rowIndex = 0; rowIndex <= lastRow; rowIndex += 1) {
    const row = rows[rowIndex] ?? [];
    const own = row.map(monthFromCell);
    const hasMonth = own.some(Boolean);
    let carried = null;
    hints.push(own.map((month, col) => {
      if (month) carried = month;
      else if (hasMonth && text(row[col])) carried = null;
      return month ?? carried;
    }));
  }
  return hints;
}

function dateAxis(rows, header, fileName, defaultYear) {
  if (!header) return null;
  const semanticCols = [header.activityCol, header.responsibleCol, header.productCol, header.periodCol]
    .filter((value) => value >= 0);
  const minCol = Math.max(...semanticCols, -1) + 1;
  const maxCol = rowWidth(rows) - 1;
  const lastRow = axisRowLimit(rows, header);
  const hints = monthHints(rows, lastRow);
  const hintAt = (col) => {
    for (let rowIndex = 0; rowIndex <= lastRow; rowIndex += 1) {
      if (hints[rowIndex][col]) return hints[rowIndex][col];
    }
    return null;
  };
  let best = null;
  for (let rowIndex = 0; rowIndex <= lastRow; rowIndex += 1) {
    const row = rows[rowIndex] ?? [];
    let days = 0;
    let nonEmpty = 0;
    let first = null;
    let last = null;
    for (let col = minCol; col <= maxCol; col += 1) {
      if (row[col] !== null && row[col] !== undefined && text(row[col])) nonEmpty += 1;
      if (dayFromCell(row[col]) !== null) {
        days += 1;
        if (first === null) first = col;
        last = col;
      }
    }
    const coverage = days / Math.max(1, nonEmpty);
    const score = days * 2 + coverage * 20;
    if (days >= 3 && (!best || score > best.score)) best = { rowIndex, first, last, days, score };
  }
  if (!best) return null;

  const years = sourceYears(rows, fileName, defaultYear);
  let firstMonthHint = (() => {
    for (let col = best.first; col <= best.last; col += 1) {
      const hint = hintAt(col);
      if (hint) return hint;
    }
    return null;
  })();
  const update = updatedContext(rows);
  let inferredMonth = false;
  if (!firstMonthHint && update) {
    const firstDay = dayFromCell(rows[best.rowIndex]?.[best.first]);
    firstMonthHint = update.month + (firstDay !== null && firstDay < update.day ? 1 : 0);
    if (firstMonthHint === 13) firstMonthHint = 1;
    inferredMonth = true;
  }
  if (!firstMonthHint) return null;

  let currentMonth = firstMonthHint;
  let currentYear = inferredMonth
    ? update.year + (update.month === 12 && firstMonthHint === 1 ? 1 : 0)
    : years.length > 1 && firstMonthHint >= 7 ? years[0] : years.at(-1);
  let previousDay = null;
  const columns = new Map();
  for (let col = best.first; col <= best.last; col += 1) {
    const day = dayFromCell(rows[best.rowIndex]?.[col]);
    if (day === null) continue;
    const explicitMonth = monthFromCell(rows[best.rowIndex]?.[col]) ?? hintAt(col);
    if (explicitMonth && explicitMonth !== currentMonth) {
      if (explicitMonth < currentMonth) currentYear += 1;
      currentMonth = explicitMonth;
    } else if (previousDay !== null && day < previousDay) {
      // Un día menor al anterior dentro del mismo mes solo puede ser el mes
      // siguiente, aunque la celda combinada del mes siga diciendo el anterior.
      currentMonth += 1;
      if (currentMonth === 13) {
        currentMonth = 1;
        currentYear += 1;
      }
    }
    const iso = validIso(currentYear, currentMonth, day);
    if (iso) columns.set(col, iso);
    previousDay = day;
  }
  if (columns.size < 3) return null;
  return {
    rowIndex: best.rowIndex,
    firstCol: best.first,
    lastCol: best.last,
    columns,
    // Solo se avisa si ningún texto del libro ni el nombre del archivo trae el año.
    inferredYear: sourceYears(rows, fileName, null).length === 0,
    inferredMonth,
    years,
  };
}

// Días que el Excel marca como «Feriado» en su grilla. No son la fuente de
// verdad (lo es el calendario peruano): solo sirven para contrastar.
function feriadosDelExcel(rows, axis) {
  if (!axis) return [];
  const fechas = new Set();
  for (const row of rows) {
    for (const [col, date] of axis.columns) {
      if (/^feriado\b/.test(normalizarTexto(row?.[col]))) fechas.add(date);
    }
  }
  return [...fechas].sort();
}

function marker(value) {
  return MARKERS.has(normalizarTexto(value));
}

function markedRange(row, axis) {
  if (!axis) return null;
  const dates = [];
  const kinds = new Set();
  for (const [col, date] of axis.columns) {
    if (marker(row[col])) {
      dates.push(date);
      kinds.add(normalizarTexto(row[col]).toUpperCase());
    }
  }
  if (dates.length === 0) return null;
  const serie = serieDeMarcas(dates);
  return { start: dates[0], end: dates.at(-1), evidence: 'grid', markers: [...kinds], confidence: 0.96, ...(serie ? { serie } : {}) };
}

// Días hábiles (lunes a viernes) después de `desde` y hasta `hasta`.
function diasHabilesEntre(desde, hasta) {
  let n = 0;
  const fin = Date.parse(`${hasta}T00:00:00Z`);
  for (let t = Date.parse(`${desde}T00:00:00Z`) + 86400000; t <= fin; t += 86400000) {
    const dia = new Date(t).getUTCDay();
    if (dia !== 0 && dia !== 6) n += 1;
  }
  return n;
}

// Una fila con marcas sueltas y regulares es una serie de entregas: «Envío de
// reporte del trabajo de campo» los viernes 11, 18 y 25 set y 2 oct. Cada
// marca será una micro de un día con su entregable, en vez de una macro que
// cubre todo el mes. Las marcas seguidas (lunes a viernes, con el fin de
// semana en medio) no son una serie: son una actividad de varios días.
export const SERIE_MIN_ENTREGAS = 3;
const SERIE_HUECO_MIN = 5;
const SERIE_HUECO_MAX = 10;
export function serieDeMarcas(fechas) {
  if (!Array.isArray(fechas) || fechas.length < SERIE_MIN_ENTREGAS) return null;
  const huecos = fechas.slice(1).map((fecha, i) => diasHabilesEntre(fechas[i], fecha));
  if (huecos.some((hueco) => hueco < SERIE_HUECO_MIN || hueco > SERIE_HUECO_MAX)) return null;
  // Semanal si ninguna entrega está a más de una semana y media de la anterior.
  return { fechas: [...fechas], semanal: huecos.every((hueco) => hueco <= 7) };
}

function parsePeriod(value, yearHint) {
  const exact = dateValue(value);
  if (exact) return { start: exact, end: exact, evidence: 'period', confidence: 0.82 };
  const normalized = normalizarTexto(value).replace(/[–—]/g, '-');
  if (!normalized || /a definir|por definir|referencial/.test(normalized)) return null;
  const pieces = [...normalized.matchAll(/(\d{1,2})\s*(?:de\s*)?([a-z]+)?\s*(20\d{2})?/g)]
    .map((match) => ({ day: Number(match[1]), month: match[2] ? MONTH_BY_NAME.get(match[2]) : null, year: Number(match[3]) || null }))
    .filter((item) => item.day >= 1 && item.day <= 31);
  if (pieces.length === 0) return null;
  const first = pieces[0];
  const last = pieces.at(-1);
  const fallbackMonth = first.month ?? last.month;
  if (!fallbackMonth) return null;
  first.month ??= fallbackMonth;
  last.month ??= fallbackMonth;
  first.year ??= yearHint;
  last.year ??= first.year + (last.month < first.month ? 1 : 0);
  const start = validIso(first.year, first.month, first.day);
  const end = validIso(last.year, last.month, last.day);
  if (!start || !end || end < start) return null;
  return { start, end, evidence: 'period', confidence: 0.76 };
}

function explicitRange(row, header) {
  if (header.startCol < 0 || header.endCol < 0) return null;
  const start = dateValue(row[header.startCol]);
  const end = dateValue(row[header.endCol]);
  if (!start || !end || end < start) return null;
  return { start, end, evidence: 'columns', confidence: 0.99 };
}

function cleanPhaseName(value) {
  let result = text(value)
    .replace(/^[IVXLCDM]+\.\s*/i, '')
    .replace(/\s*\([^)]*20\d{2}[^)]*\)\s*$/i, '')
    .trim();
  if (result && result === result.toUpperCase()) {
    result = result.toLocaleLowerCase('es');
    result = result.charAt(0).toLocaleUpperCase('es') + result.slice(1);
  }
  return result;
}

// Recupera del texto original el fragmento que coincide con un término ya
// normalizado (sin tildes ni mayúsculas), para mostrarlo tal como se escribió.
export function fragmentoOriginal(texto, termino) {
  const original = String(texto ?? '');
  let plano = '';
  const origen = [];
  for (let i = 0; i < original.length; i += 1) {
    const letra = normalizarTexto(original[i]) || (/\s/.test(original[i]) ? ' ' : '');
    for (const c of letra) { plano += c; origen.push(i); }
  }
  const inicio = plano.indexOf(termino);
  if (!termino || inicio < 0) return termino || null;
  return original.slice(origen[inicio], origen[inicio + termino.length - 1] + 1);
}

// Devuelve la fase y la palabra que la decidió (`term`), o la primera fase con
// `term: null` si el nombre no da ninguna pista: la revisión lo explica.
function semanticPhase(name) {
  const normalized = normalizarTexto(name);
  // Cierre e informe deben evaluarse antes que términos genéricos como “entrega”.
  for (const phase of [...PHASES].reverse()) {
    const term = phase.terms.find((candidate) => normalized.includes(candidate));
    if (term) return { ...phase, term };
  }
  return { ...PHASES[0], term: null };
}

// Clave con la que se recuerda la fase que la persona eligió para una
// actividad: el nombre sin tildes, mayúsculas, signos ni espacios dobles.
export function claveFaseAprendida(name) {
  return normalizarTexto(name).replace(/[^a-z0-9]+/g, ' ').trim();
}

function mapaFasesAprendidas(lista) {
  const mapa = new Map();
  for (const item of Array.isArray(lista) ? lista : []) {
    if (item?.clave && item?.fase) mapa.set(item.clave, item.fase);
  }
  return mapa;
}

// Guarda (o actualiza) la fase de cada actividad que la persona corrigió a mano
// en la revisión. Lo más reciente va primero y la lista no crece sin límite.
export const MAX_FASES_APRENDIDAS = 400;
export function recordarFasesElegidas(lista, activities, fecha) {
  const elegidas = (activities ?? []).filter((activity) =>
    activity.include !== false && activity.phaseManual && activity.phase && claveFaseAprendida(activity.name));
  if (elegidas.length === 0) return Array.isArray(lista) ? lista : [];
  const nuevas = new Map();
  for (const activity of elegidas) {
    const clave = claveFaseAprendida(activity.name);
    nuevas.set(clave, { clave, nombre: activity.name.trim(), fase: activity.phase, fecha });
  }
  const resto = (Array.isArray(lista) ? lista : []).filter((item) => !nuevas.has(item?.clave));
  return [...nuevas.values(), ...resto].slice(0, MAX_FASES_APRENDIDAS);
}

function dias(iso) {
  return new Date(`${iso}T00:00:00Z`).getTime() / 86400000;
}

// Una actividad cuyo nombre no da pista toma la fase de sus vecinas en el
// cronograma: si la anterior y la siguiente coinciden, esa; si no, la de la
// vecina que empieza más cerca en el tiempo.
function faseDeVecinas(activities) {
  const conPista = (activity) => ['excel', 'aprendida', 'palabra'].includes(activity.phaseSource);
  activities.forEach((activity, index) => {
    if (activity.phaseSource !== 'defecto') return;
    let previa = null;
    for (let i = index - 1; i >= 0; i -= 1) if (conPista(activities[i])) { previa = activities[i]; break; }
    let siguiente = null;
    for (let i = index + 1; i < activities.length; i += 1) if (conPista(activities[i])) { siguiente = activities[i]; break; }
    let vecina = previa ?? siguiente;
    if (previa && siguiente && previa.phase !== siguiente.phase) {
      const distancia = (other) => Math.abs(dias(other.start) - dias(activity.start));
      vecina = distancia(siguiente) < distancia(previa) ? siguiente : previa;
    }
    if (!vecina) return;
    activity.phase = vecina.phase;
    activity.phaseSource = 'vecinas';
    activity.phaseNeighbor = vecina.name;
    activity.signature = `${normalizarTexto(activity.group || activity.phase)}|${normalizarTexto(activity.name)}`;
  });
}

function responsibilityType(value) {
  const normalized = normalizarTexto(value);
  const pulso = /pulso|equipo tecnico pucp|jefe de equipo|coordinadora de campo|analista estadistico|especialista/.test(normalized);
  const external = /giz|acnur|unsa|fci|daa|carrera|facultad|biblioteca|equipo investigador|comite|cliente|contraparte|unidad solicitante/.test(normalized);
  if (pulso && external) return 'shared';
  if (external) return 'external';
  if (pulso) return 'internal';
  return normalized ? 'unclassified' : 'unassigned';
}

function isGate(name, responsible) {
  const normalized = normalizarTexto(`${name} ${responsible}`);
  return /aprobacion|revision|observacion|validacion|permiso|entrega de base|envio|insumo|comentarios|retroalimentacion/.test(normalized)
    && ['external', 'shared'].includes(responsibilityType(responsible));
}

function isDeliverable(name, product, start, end) {
  const normalized = normalizarTexto(`${name} ${product}`);
  const duration = Math.round((new Date(`${end}T00:00:00Z`) - new Date(`${start}T00:00:00Z`)) / 86400000) + 1;
  return duration <= 5 && /entrega|entregable|informe final|base final|conformidad|presentacion de resultados|ppt/.test(normalized);
}

function sourceVersion(rows, fileName) {
  const values = rows.flatMap((row) => row.map(text));
  const updated = values.find((value) => /actualizado al\s+\d{1,2}[/.]\d{1,2}[/.]\d{2,4}/i.test(value));
  const from = updated ?? fileName;
  const match = String(from).match(/(\d{1,2})[./_-](\d{1,2})[./_-](\d{2,4})/);
  if (!match) return null;
  const year = match[3].length === 2 ? Number(`20${match[3]}`) : Number(match[3]);
  return validIso(year, Number(match[2]), Number(match[1]));
}

function phaseId(name) {
  return normalizarTexto(name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'fase';
}

function analyzeSheet(sheet, fileName, defaultYear, aprendidas = new Map()) {
  const rows = Array.isArray(sheet?.data) ? sheet.data : [];
  const header = headerForRows(rows);
  const axis = dateAxis(rows, header, fileName, defaultYear);
  const explicit = !!header && header.startCol >= 0 && header.endCol >= 0;
  const markers = rows.reduce((count, row) => count + row.filter(marker).length, 0);
  let candidateScore = header?.score ?? 0;
  if (axis) candidateScore += 24;
  if (markers >= 3) candidateScore += Math.min(20, Math.round(markers / 5));
  if (explicit) candidateScore += 18;
  if (rowWidth(rows) >= 8) candidateScore += 4;

  if (!header || candidateScore < 45) {
    return {
      sheet: sheet?.sheet ?? 'Hoja', rows: rows.length, columns: rowWidth(rows), candidateScore,
      format: 'support', activities: [], phases: [], unresolved: [], notes: [], warnings: [],
    };
  }

  const years = sourceYears(rows, fileName, defaultYear);
  const yearHint = axis ? Number(axis.columns.values().next().value.slice(0, 4)) : years.at(-1);
  const activities = [];
  const unresolved = [];
  const notes = [];
  const explicitPhases = new Map();
  let currentPhase = null;
  let currentGroup = null;

  for (let rowIndex = 0; rowIndex < rows.length; rowIndex += 1) {
    const row = rows[rowIndex] ?? [];
    const name = text(row[header.activityCol]);
    if (!name) continue;
    // Solo se salta el encabezado mismo: «Actividades pre campo: …» es una actividad.
    if (HEADER_ALIASES.activity.includes(normalizarTexto(name).replace(/[:*]+$/g, '').trim())) continue;
    const responsible = header.responsibleCol >= 0 ? text(row[header.responsibleCol]) : '';
    const product = header.productCol >= 0 ? text(row[header.productCol]) : '';
    const wbs = header.wbsCol >= 0 ? text(row[header.wbsCol]) : '';
    const range = explicitRange(row, header)
      ?? markedRange(row, axis)
      ?? (header.periodCol >= 0 ? parsePeriod(row[header.periodCol], yearHint) : null);
    const romanPhase = /^[IVXLCDM]+\.\s+/i.test(name) && !responsible && !range;
    const topWbsPhase = explicit && /^\d+$/.test(wbs) && !responsible;
    const groupWbs = explicit && /^\d+\.\d+$/.test(wbs) && !responsible;

    if (romanPhase || topWbsPhase) {
      currentPhase = cleanPhaseName(name);
      currentGroup = null;
      explicitPhases.set(currentPhase, range ? { start: range.start, end: range.end } : null);
      continue;
    }
    // Con fechas propias es una macro, aunque no diga quién la lleva.
    if (groupWbs && !range) {
      currentGroup = name;
      continue;
    }
    if (/^\*|^nota\b/i.test(name) || (!responsible && !range && name.length > 60)) {
      notes.push(name);
      continue;
    }
    if (!range) {
      if (responsible || product) unresolved.push({ row: rowIndex + 1, name, responsible, product, reason: 'missing_dates' });
      continue;
    }

    const semantic = semanticPhase(name);
    const learned = currentPhase ? null : aprendidas.get(claveFaseAprendida(name)) ?? null;
    const phase = currentPhase || learned || semantic.name;
    const phaseSource = currentPhase ? 'excel' : learned ? 'aprendida' : semantic.term ? 'palabra' : 'defecto';
    const signature = `${normalizarTexto(currentGroup || phase)}|${normalizarTexto(name)}`;
    activities.push({
      key: `${sheet.sheet}:${rowIndex + 1}`,
      signature,
      row: rowIndex + 1,
      wbs: wbs || null,
      name,
      group: currentGroup,
      phase,
      phaseInferred: !currentPhase && !learned,
      phaseSource,
      phaseTerm: phaseSource === 'palabra' ? fragmentoOriginal(name, semantic.term) : null,
      start: range.start,
      end: range.end,
      dateEvidence: range.evidence,
      dateConfidence: range.confidence,
      markers: range.markers ?? [],
      ...(range.serie ? { serie: range.serie } : {}),
      responsibleRaw: responsible,
      responsibilityType: responsibilityType(responsible),
      responsibleId: null,
      product: product || null,
      externalGate: isGate(name, responsible),
      deliverableCandidate: isDeliverable(name, product, range.start, range.end),
      include: true,
    });
  }

  faseDeVecinas(activities);

  const phaseNames = [...new Set([
    ...explicitPhases.keys(),
    ...activities.map((activity) => activity.phase),
  ])];
  const phases = phaseNames.map((name) => {
    const items = activities.filter((activity) => activity.phase === name);
    const explicitRange = explicitPhases.get(name);
    return {
      id: phaseId(name), name,
      start: items.map((item) => item.start).sort()[0] ?? explicitRange?.start ?? null,
      end: items.map((item) => item.end).sort().at(-1) ?? explicitRange?.end ?? null,
      inferred: items.length > 0 && items.every((item) => item.phaseInferred),
      activityCount: items.length,
    };
  }).filter((phase) => phase.start && phase.end);

  const warnings = [];
  if (unresolved.length > 0) warnings.push(`${unresolved.length} ${unresolved.length === 1 ? 'fila no tiene' : 'filas no tienen'} fechas utilizables.`);
  const emptyPhaseHeadings = [...explicitPhases.entries()].filter(([name, range]) =>
    !range && !activities.some((activity) => activity.phase === name));
  if (emptyPhaseHeadings.length > 0) {
    warnings.push(emptyPhaseHeadings.length === 1
      ? '1 fase declarada no tiene macros ni micros con fechas y no será importada.'
      : `${emptyPhaseHeadings.length} fases declaradas no tienen actividades con fechas y no serán importadas.`);
  }
  if (axis?.inferredYear) warnings.push(`El año ${yearHint} se dedujo del contexto. Confírmalo.`);
  if (axis?.inferredMonth) warnings.push('El mes inicial se dedujo de la fecha de actualización. Confírmalo.');
  const average = activities.length
    ? activities.reduce((sum, activity) => sum + activity.dateConfidence, 0) / activities.length
    : 0;
  const confidenceScore = Math.max(0, Math.min(1, average - Math.min(0.25, unresolved.length / Math.max(1, activities.length) * 0.08)));
  const confidence = confidenceScore >= 0.92 ? 'high' : confidenceScore >= 0.78 ? 'medium' : 'low';
  const horizon = activities.length ? {
    start: activities.map((item) => item.start).sort()[0],
    end: activities.map((item) => item.end).sort().at(-1),
  } : null;

  return {
    sheet: sheet.sheet,
    rows: rows.length,
    columns: rowWidth(rows),
    candidateScore,
    format: explicit ? 'structured' : 'daily-grid',
    activities,
    phases,
    unresolved,
    notes,
    warnings,
    horizon,
    feriadosExcel: feriadosDelExcel(rows, axis),
    confidence,
    confidenceScore,
    version: sourceVersion(rows, fileName),
    stats: {
      activities: activities.length,
      phases: phases.length,
      externalGates: activities.filter((item) => item.externalGate).length,
      deliverables: activities.filter((item) => item.deliverableCandidate).length,
      series: activities.filter((item) => item.serie).length,
      unresolved: unresolved.length,
    },
  };
}

export function analizarLibroCronograma({ sheets, fileName, defaultYear = new Date().getFullYear(), fasesAprendidas = [] }) {
  if (!Array.isArray(sheets) || sheets.length === 0) throw new TypeError('El archivo no tiene hojas que se puedan leer. Ábrelo en Excel, revisa que tenga el cronograma y vuelve a guardarlo como .xlsx.');
  const aprendidas = mapaFasesAprendidas(fasesAprendidas);
  const analyzed = sheets.map((sheet) => analyzeSheet(sheet, fileName, defaultYear, aprendidas));
  const candidates = analyzed.filter((sheet) => sheet.activities.length > 0)
    .sort((a, b) => b.candidateScore - a.candidateScore || b.activities.length - a.activities.length);
  if (candidates.length === 0) {
    throw new TypeError('No se encontró una hoja con macros o micros, responsables y fechas de cronograma. Revisa que sea el archivo del cronograma y que tenga columnas de actividad, responsable y fechas.');
  }
  const selected = { ...candidates[0], activities: sugerirMicros(candidates[0].activities) };
  const warnings = [...selected.warnings];
  const supporting = analyzed.filter((sheet) => sheet.sheet !== selected.sheet && sheet.candidateScore < 45);
  if (supporting.length > 0) warnings.push(`${supporting.length} ${supporting.length === 1 ? 'hoja auxiliar fue excluida' : 'hojas auxiliares fueron excluidas'} del cronograma.`);
  return {
    ...selected,
    fileName,
    warnings,
    sheets: analyzed.map((sheet) => ({
      name: sheet.sheet,
      score: sheet.candidateScore,
      activities: sheet.activities.length,
      format: sheet.format,
      selected: sheet.sheet === selected.sheet,
    })),
  };
}

// L5 (15 dic 2026): una fila corta (1 o 2 días hábiles) entra como micro de
// la fila anterior más cercana que la contiene en fechas y que no es corta.
// Es una sugerencia: la tabla del importador deja volverla macro.
export const MAX_DIAS_FILA_MICRO = 2;
const diasHabiles = (a) => (ISO_FECHA.test(a.start ?? '') && ISO_FECHA.test(a.end ?? '') && a.end >= a.start
  ? Math.max(1, diasLaborables(a.start, a.end).length) : null);
export const filaCorta = (a) => !a.serie?.fechas?.length && (diasHabiles(a) ?? Infinity) <= MAX_DIAS_FILA_MICRO;
// Sugerible como micro: corta y con inicio y fin hábiles, para que la micro
// conserve las fechas del archivo.
const filaMicroExacta = (a) => filaCorta(a) && Boolean(diasDeMicroExacta(a.start, a.end));
const contiene = (padre, hija) => padre.start <= hija.start && hija.end <= padre.end;

export function macroQueContiene(activities, key) {
  const i = activities.findIndex((a) => a.key === key);
  const hija = activities[i];
  if (!hija || !filaMicroExacta(hija)) return null;
  for (let j = i - 1; j >= 0; j--) {
    const padre = activities[j];
    if (padre.include === false || filaCorta(padre) || padre.serie?.fechas?.length) continue;
    if (diasHabiles(padre) && contiene(padre, hija)) return padre;
  }
  return null;
}

// Si el archivo numera sus niveles ("1", "1.1"), el número dice qué va dentro de
// qué: la fila es micro de la que tiene su número sin la última parte. La que
// tiene filas dentro es macro.
const numeroDe = (a) => String(a.wbs ?? '').trim().replace(/\.+$/, '');
const numeroPadre = (numero) => (/^\d+(?:\.\d+)+$/.test(numero) ? numero.slice(0, numero.lastIndexOf('.')) : null);
function microsPorNumero(activities) {
  if (!activities.some((a) => numeroPadre(numeroDe(a)))) return null;
  const vistas = new Map();
  const padreDe = new Map();
  for (const a of activities) {
    const numero = numeroDe(a);
    const padre = vistas.get(numeroPadre(numero));
    if (padre) padreDe.set(a.key, padre.key);
    if (numero) vistas.set(numero, a);
  }
  if (!padreDe.size) return null;
  const conHijas = new Set(padreDe.values());
  return activities.map((a) => {
    if (conHijas.has(a.key) || a.serie?.fechas?.length || demasiadoLargaParaMicro(a) || !padreDe.has(a.key)) return a;
    return { ...a, microDe: padreDe.get(a.key), microManual: true };
  });
}

// El responsable escrito en el Excel, si es una sola persona del equipo: su
// nombre completo, o solo su nombre ("Carla") cuando nadie más se llama así.
export function personaDelExcel(dicho, personas = []) {
  const escritas = normalizarTexto(dicho).split(/[^a-z0-9ñ]+/).filter(Boolean);
  if (!escritas.length) return null;
  const partes = (p) => normalizarTexto(p.nombre).split(/\s+/).filter(Boolean);
  const unica = (lista) => (lista.length === 1 ? lista[0] : null);
  const completa = personas.filter((p) => partes(p).length && partes(p).every((x) => escritas.includes(x)));
  if (completa.length) return completa.sort((a, b) => partes(b).length - partes(a).length)[0];
  return unica(personas.filter((p) => partes(p)[0] === escritas[0] && escritas.every((x) => partes(p).includes(x))));
}

// Sin números, una fila de 3 o 4 días también es micro cuando repite el nombre
// de la macro que la contiene ("Ajustes de diseño muestral").
function macroNombrada(activities, fila) {
  if (!fila.name || fila.serie?.fechas?.length || demasiadoLargaParaMicro(fila) || !diasHabiles(fila)) return null;
  const nombre = normalizarTexto(fila.name);
  const antes = activities.slice(0, activities.indexOf(fila)).reverse();
  return antes.find((padre) => {
    const suyo = normalizarTexto(padre.name ?? '');
    return suyo.length >= 8 && suyo !== nombre && nombre.includes(suyo) && demasiadoLargaParaMicro(padre) && contiene(padre, fila);
  }) ?? null;
}

export function sugerirMicros(activities) {
  const numeradas = microsPorNumero(activities);
  if (numeradas) return numeradas;
  return activities.map((a) => {
    const padre = macroQueContiene(activities, a.key);
    if (padre) return { ...a, microDe: padre.key };
    const nombrada = macroNombrada(activities, a);
    return nombrada ? { ...a, microDe: nombrada.key, microManual: true } : a;
  });
}

// La macro que recibirá la fila como micro, solo si sigue siendo válida
// (después de editar fechas o excluir filas en la tabla).
export function padreDeMicro(activities, activity, profundidad = 0) {
  if (!activity?.microDe) return null;
  // Elegida a mano en «Ordenar»: vale cualquier macro incluida que no sea
  // micro ella misma (según su padre efectivo, no una sugerencia que ya no
  // aplica); las fechas se ajustan después.
  if (activity.microManual) {
    const padre = activities.find((a) => a.key === activity.microDe);
    if (!padre || padre.key === activity.key || padre.include === false || profundidad > 2 || demasiadoLargaParaMicro(activity)) return null;
    return padreDeMicro(activities, padre, profundidad + 1) ? null : padre;
  }
  // Sugerida: vale si la macro que la contiene sigue siendo esa y no pasó a
  // ser micro ella misma (si no, la fila se muestra y se importa como macro).
  const padre = macroQueContiene(activities, activity.key);
  if (padre?.key !== activity.microDe || profundidad > 2) return null;
  return padreDeMicro(activities, padre, profundidad + 1) ? null : padre;
}

// ---- «Ordenar» (L5, dueño 15 dic): elegir qué es macro y qué es micro,
// agregar una macro y arrastrar micros dentro de macros antes de las fechas.

// Macros con sus micros, en el orden del archivo. Solo filas incluidas.
export function ordenDeMacros(activities) {
  const incluidas = activities.filter((a) => a.include !== false);
  const padreDe = new Map(incluidas.map((a) => [a.key, padreDeMicro(incluidas, a)?.key ?? null]));
  return incluidas
    .filter((a) => !padreDe.get(a.key))
    .map((macro) => ({ macro, micros: incluidas.filter((a) => padreDe.get(a.key) === macro.key) }));
}

// Mover una fila: dentro de una macro (padreKey) o de vuelta a macro (null).
// Una fila con micros (o una serie, que se vuelve micros propias) no entra en
// otra: primero se sacan sus micros.
// Una micro dura de 1 a MAX_DIAS_MICRO días hábiles: una fila más larga queda como macro.
export function demasiadoLargaParaMicro(fila) {
  if (!fila?.start || !fila?.end) return false;
  const inicio = primerDiaHabil(fila.start);
  return diasLaborables(inicio, fila.end > inicio ? fila.end : inicio).length > MAX_DIAS_MICRO;
}

// Al reimportar, una fila que coincide con una macro que ya tiene micros
// propias (no del archivo) o tareas que se repiten no puede pasar a micro:
// la conversión no la haría. Devuelve las claves de esas filas.
export function filasQueSiguenComoMacro(data, projectId, plan) {
  if (!data || !projectId || !plan?.activities?.length) return new Set();
  // Solo las filas confirmadas: una excluida no rehace su micro al aplicar.
  const { items } = compararCronogramaImportado(data, projectId, { ...plan, activities: plan.activities.filter((a) => a.include !== false) });
  const usadas = new Set(items.map((item) => item.existingId).filter(Boolean));
  const macros = new Set((data.macros ?? []).filter((m) => m.proyectoId === projectId).map((m) => m.id));
  const conHijas = new Set([
    ...(data.micros ?? []).filter((mi) => macros.has(mi.macroId) && !usadas.has(mi.id)).map((mi) => mi.macroId),
    ...(data.tareasFijas ?? []).filter((t) => macros.has(t?.macroId)).map((t) => t.macroId),
  ]);
  return new Set(items.filter((item) => conHijas.has(item.existingId)).map((item) => item.key));
}

// Quita la marca de micro a las filas que no pueden serlo (vista y aplicación coinciden).
export function sinMicrosBloqueadas(activities, bloqueadas) {
  if (!bloqueadas?.size) return activities;
  return activities.map((a) => (bloqueadas.has(a.key) && a.microDe ? { ...a, microDe: null, microManual: false } : a));
}

export function puedeSerMicro(activities, key, bloqueadas = null) {
  const fila = activities.find((a) => a.key === key);
  if (!fila || fila.nueva || fila.serie || demasiadoLargaParaMicro(fila) || bloqueadas?.has(key)) return false;
  return !ordenDeMacros(activities).some((g) => g.macro.key === key && g.micros.length);
}

export function moverFila(activities, key, padreKey, bloqueadas = null) {
  if (key === padreKey) return activities;
  if (padreKey) {
    const padre = activities.find((a) => a.key === padreKey);
    if (!padre || padre.include === false || padreDeMicro(activities, padre) || !puedeSerMicro(activities, key, bloqueadas)) return activities;
  }
  return activities.map((a) => (a.key === key ? { ...a, microDe: padreKey ?? null, microManual: true } : a));
}

let secuenciaNueva = 0;
export function agregarMacroNueva(activities, { name, phase }) {
  const nombre = String(name ?? '').replace(/\s+/g, ' ').trim();
  if (!nombre || !phase) return activities;
  secuenciaNueva += 1;
  return [...activities, {
    key: `nueva:${Date.now().toString(36)}${secuenciaNueva}`, nueva: true, include: true,
    name: nombre, phase, phaseManual: true, start: '', end: '', row: null,
    signature: `${normalizarTexto(phase)}|${normalizarTexto(nombre)}`,
    responsibleRaw: '', responsibilityType: 'internal', dateEvidence: 'manual', dateConfidence: 1,
    deliverableCandidate: false, externalGate: false, markers: [],
  }];
}

// Una macro agregada sin micros se puede quitar.
export function quitarMacroNueva(activities, key) {
  if (activities.some((a) => a.microDe === key && a.include !== false)) return activities;
  return activities.filter((a) => !(a.key === key && a.nueva));
}

// Fechas después de ordenar. Primero se fija lo que la pantalla muestra (cada
// micro queda unida a su macro, para que estirar otra macro no cambie a quién
// «contiene»). Una micro elegida a mano que cae en fin de semana empieza el
// primer día hábil; una macro agregada toma el rango de sus micros (sin micros
// no se importa) y una macro del archivo que recibió micros a mano se estira
// para contenerlas. Las fechas finas se ajustan en el cronograma.
function primerDiaHabil(fecha) {
  let f = fecha;
  for (let i = 0; i < 7 && f && esFinDeSemana(f); i++) f = addDays(f, 1);
  return f;
}

export function conFechasDeMacrosOrdenadas(activities) {
  const padreDe = new Map(activities.map((a) => [a.key, a.include === false ? null : padreDeMicro(activities, a)?.key ?? null]));
  const fijas = activities.map((a) => {
    const padre = padreDe.get(a.key);
    if (!padre) return a.microDe ? { ...a, microDe: null, microManual: false } : a;
    if (!a.microManual) return { ...a, microManual: true };
    if (!a.start) return a;
    const start = primerDiaHabil(a.start);
    return start === a.start ? a : { ...a, start, end: a.end && a.end > start ? a.end : start };
  });
  return fijas.map((a) => {
    if (a.microDe) return a;
    const hijas = fijas.filter((h) => h.include !== false && h.microDe === a.key && h.start && h.end);
    if (a.nueva && !hijas.length) return { ...a, include: false };
    if (!hijas.length) return a;
    const inicios = [...hijas.map((h) => h.start), ...(a.nueva ? [] : [a.start])].filter(Boolean).sort();
    const fines = [...hijas.map((h) => h.end), ...(a.nueva ? [] : [a.end])].filter(Boolean).sort();
    return { ...a, start: inicios[0], end: fines.at(-1) };
  });
}

export function parecidoDeNombres(a, b) {
  const left = new Set(normalizarTexto(a).split(/[^a-z0-9]+/).filter((token) => token.length > 2));
  const right = new Set(normalizarTexto(b).split(/[^a-z0-9]+/).filter((token) => token.length > 2));
  if (left.size === 0 || right.size === 0) return 0;
  const intersection = [...left].filter((token) => right.has(token)).length;
  return intersection / new Set([...left, ...right]).size;
}

export function compararCronogramaImportado(data, projectId, plan) {
  // Una fila que entró como micro (L5) se reconoce al volver a importar.
  const microsImportadas = (data.micros ?? [])
    .filter((item) => item.proyectoId === projectId && item.importSource?.key)
    .map((item) => ({ ...item, inicio: item.fecha, fin: rangoMicroFin(item) }));
  const existing = [...(data.macros ?? []).filter((item) => item.proyectoId === projectId), ...microsImportadas];
  const esMicroImportada = new Set(microsImportadas.map((item) => item.id));
  const unused = new Set(existing.map((item) => item.id));
  // Primero lo seguro para todas las filas: una fila de nombre parecido no se
  // lleva la actividad que otra fila nombra tal cual. `existingId` ya elegido
  // (schedule-import-conciliar.js) manda; `null` es una actividad nueva.
  const parejas = new Map();
  const emparejar = (buscar) => {
    for (const activity of plan.activities) {
      if (parejas.has(activity.key) || activity.existingId === null) continue;
      const match = buscar(activity, existing.filter((item) => unused.has(item.id)));
      if (!match) continue;
      parejas.set(activity.key, match);
      unused.delete(match.id);
    }
  };
  emparejar((activity, libres) => activity.existingId && libres.find((item) => item.id === activity.existingId));
  emparejar((activity, libres) => libres.find((item) => item.importSource?.signature === activity.signature));
  emparejar((activity, libres) => libres.find((item) => normalizarTexto(item.nombre) === normalizarTexto(activity.name)));
  emparejar((activity, libres) => libres
    .map((item) => ({ item, score: parecidoDeNombres(item.nombre, activity.name) }))
    .filter((candidate) => candidate.score >= 0.76)
    .sort((a, b) => b.score - a.score)[0]?.item);
  const items = plan.activities.map((activity) => {
    const match = parejas.get(activity.key);
    if (!match) return { ...activity, status: 'new', existingId: null, changes: [] };
    const changes = [];
    if (match.inicio !== activity.start) changes.push('start');
    if (match.fin !== activity.end) changes.push('end');
    if (activity.responsibleId && match.responsableId !== activity.responsibleId) changes.push('responsible');
    // L5: pasar de macro a micro (o al revés) también es un cambio.
    if (Boolean(padreDeMicro(plan.activities, activity)) !== esMicroImportada.has(match.id)) changes.push('kind');
    return { ...activity, status: changes.length ? 'changed' : 'unchanged', existingId: match.id, changes };
  });
  // Lo que no vino en el archivo: macros y también micros que entraron por
  // una fila (L5), para que la reimportación las muestre y pueda cerrarlas.
  const sinUsar = [...unused];
  return {
    items,
    newCount: items.filter((item) => item.status === 'new').length,
    changedCount: items.filter((item) => item.status === 'changed').length,
    unchangedCount: items.filter((item) => item.status === 'unchanged').length,
    retainedCount: sinUsar.length,
    unmatchedExistingIds: sinUsar,
  };
}
