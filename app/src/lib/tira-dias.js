// La tira de días de Hoy y Mi día (22 dic 2026): cuánto hay atrasado, hoy, en
// cada día que viene y sin fecha. Función pura sobre los mismos grupos de la
// lista: cada fila cae en una sola celda. Los fines de semana solo salen si
// tienen algo; un feriado se dice.
import { addDays, esFinDeSemana } from './domain.js';

const DIA_CORTO = new Intl.DateTimeFormat('es-PE', { weekday: 'short', timeZone: 'UTC' });
const DIA_LARGO = new Intl.DateTimeFormat('es-PE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const mayuscula = (texto) => texto.replace(/^./, (c) => c.toUpperCase());
const deISO = (iso) => new Date(`${iso}T12:00:00Z`);
const rotuloDia = (iso) => `${mayuscula(DIA_CORTO.format(deISO(iso)).replace('.', ''))} ${Number(iso.slice(8, 10))}`;

// `tonoAtraso`: ante el equipo el atraso va en ámbar, sin rojo.
// `fechaDe`: el día por el que se ordena cada fila (en Mi día, `orden`).
export function celdaDe(item, grupo, fechaDe = (i) => i.fecha) {
  if (grupo === 'semana') return fechaDe(item) ?? 'sinFecha';
  return grupo;
}

export function tiraDeDias(grupos, { hoy, feriados = new Map(), fechaDe, dias = 6, tonoAtraso = 'danger' }) {
  const porCelda = new Map();
  for (const [grupo, items] of Object.entries(grupos ?? {})) {
    for (const item of items) {
      const id = celdaDe(item, grupo, fechaDe);
      if (!porCelda.has(id)) porCelda.set(id, []);
      porCelda.get(id).push(item);
    }
  }
  const celda = (id, etiqueta, titulo, extra = {}) => {
    const items = porCelda.get(id) ?? [];
    return { id, etiqueta, titulo, valor: items.length, proyectos: [...new Set(items.map((i) => i.proyectoId).filter(Boolean))], ...extra };
  };
  const celdas = [];
  if (porCelda.has('atrasado')) celdas.push(celda('atrasado', 'Atrasado', 'Atrasado', { tono: tonoAtraso }));
  celdas.push(celda('hoy', 'Hoy', 'Hoy'));
  // Lo que sigue en curso lleva su propia cifra: sumado a Hoy, la tira decía
  // más que la lista (M8, 23 dic).
  if (porCelda.has('curso')) celdas.push(celda('curso', 'En curso', 'En curso'));
  for (let i = 1; i <= dias; i += 1) {
    const dia = addDays(hoy, i);
    if (esFinDeSemana(dia) && !porCelda.has(dia)) continue;
    celdas.push(celda(dia, rotuloDia(dia), mayuscula(DIA_LARGO.format(deISO(dia)).replace(', ', ' ')), { feriado: feriados.has(dia) ? feriados.get(dia) || 'Feriado' : null }));
  }
  if (porCelda.has('despues')) celdas.push(celda('despues', 'Más adelante', 'Más adelante'));
  if (porCelda.has('espera')) celdas.push(celda('espera', 'En espera', 'En espera'));
  if (porCelda.has('sinFecha')) celdas.push(celda('sinFecha', 'Sin fecha', 'Sin fecha'));
  return celdas;
}

// Los grupos con solo lo de la celda elegida; sin elección, tal cual.
export function gruposDeCelda(grupos, celda, fechaDe) {
  if (!celda) return grupos;
  return Object.fromEntries(Object.entries(grupos).map(([g, items]) => [g, items.filter((i) => celdaDe(i, g, fechaDe) === celda)]));
}
