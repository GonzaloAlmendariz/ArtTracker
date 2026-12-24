// Calendario de feriados nacionales del Perú: la fuente de verdad para
// proponer feriados. No incluye los «días no laborables» que el Ejecutivo
// decreta cada año para el sector público, porque no son feriados.

// `desde`: primer año en que rige el feriado por ley.
const FIJOS = [
  { mes: 1, dia: 1, nombre: 'Año Nuevo' },
  { mes: 5, dia: 1, nombre: 'Día del Trabajo', corto: 'Trabajo' },
  { mes: 6, dia: 7, nombre: 'Batalla de Arica y Día de la Bandera', corto: 'Bandera', desde: 2023 },
  { mes: 6, dia: 29, nombre: 'San Pedro y San Pablo', corto: 'San Pedro' },
  { mes: 7, dia: 23, nombre: 'Día de la Fuerza Aérea del Perú', corto: 'Fuerza Aérea', desde: 2024 },
  { mes: 7, dia: 28, nombre: 'Fiestas Patrias' },
  { mes: 7, dia: 29, nombre: 'Fiestas Patrias' },
  { mes: 8, dia: 6, nombre: 'Batalla de Junín', corto: 'Junín', desde: 2024 },
  { mes: 8, dia: 30, nombre: 'Santa Rosa de Lima', corto: 'Santa Rosa' },
  { mes: 10, dia: 8, nombre: 'Combate de Angamos', corto: 'Angamos' },
  { mes: 11, dia: 1, nombre: 'Día de Todos los Santos', corto: 'Los Santos' },
  { mes: 12, dia: 8, nombre: 'Inmaculada Concepción', corto: 'Inmaculada' },
  { mes: 12, dia: 9, nombre: 'Batalla de Ayacucho', corto: 'Ayacucho', desde: 2022 },
  { mes: 12, dia: 25, nombre: 'Navidad' },
];

const iso = (year, month, day) =>
  `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

// Domingo de Pascua (algoritmo gregoriano anónimo).
function pascua(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(year, month - 1, day));
}

const CORTOS = new Map(FIJOS.filter((f) => f.corto).map((f) => [f.nombre, f.corto]));
// Para un espacio angosto, como la tira de días: "Angamos".
export const nombreCortoFeriado = (nombre) => CORTOS.get(nombre) ?? nombre;

function antesDePascua(year, dias) {
  const fecha = pascua(year);
  fecha.setUTCDate(fecha.getUTCDate() - dias);
  return iso(fecha.getUTCFullYear(), fecha.getUTCMonth() + 1, fecha.getUTCDate());
}

export function feriadosPeru(year) {
  return [
    ...FIJOS.filter((item) => !item.desde || year >= item.desde)
      .map((item) => ({ fecha: iso(year, item.mes, item.dia), nombre: item.nombre })),
    { fecha: antesDePascua(year, 3), nombre: 'Jueves Santo' },
    { fecha: antesDePascua(year, 2), nombre: 'Viernes Santo' },
  ].sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
}

// Feriados nacionales entre dos fechas ISO, ambas incluidas.
export function feriadosPeruEntre(inicio, fin) {
  if (!inicio || !fin || fin < inicio) return [];
  const desde = Number(inicio.slice(0, 4));
  const hasta = Number(fin.slice(0, 4));
  const lista = [];
  for (let year = desde; year <= hasta; year += 1) lista.push(...feriadosPeru(year));
  return lista.filter((item) => item.fecha >= inicio && item.fecha <= fin);
}
