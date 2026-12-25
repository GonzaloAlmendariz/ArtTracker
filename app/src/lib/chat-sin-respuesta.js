// Preguntas del chat sin respuesta (25 dic 2026, CH8): un mensaje propio con signo
// de pregunta y una persona nombrada (o en un directo de dos), que en un día hábil
// no contestó, no reaccionó ni escribió después ahí. Solo lo ve quien preguntó.
// Sin React.
import { personasNombradas } from './chat-piezas.js';
import { esEstado } from './chat-estado.js';
import { esTarea } from './chat-tareas.js';
import { addDays, diaDeTrabajo, primerDiaHabil } from './domain.js';

// Más atrás ya no se recuerda.
export const DIAS_DE_PREGUNTA = 14;
const DIA_MS = 86400000;

// El signo cierra una palabra: el "?" de un enlace no pregunta nada.
export const esPregunta = (texto) => !esEstado(texto) && !esTarea(texto) && /[^\s?]\s?\?+(?=$|[\s!.,;:)"'\]])/.test(String(texto ?? '').replace(/https?:\/\/\S+/g, ''));

// Cuándo se cumple un día hábil: a la misma hora del siguiente. Lo escrito en fin
// de semana o feriado empieza a contar el primer día hábil.
export function cuandoFalta(en, feriados = null) {
  const dia = diaDeTrabajo(en);
  const siguiente = primerDiaHabil(addDays(primerDiaHabil(dia, feriados), 1), feriados);
  return Number(new Date(en)) + Math.round((Date.parse(siguiente) - Date.parse(dia)) / DIA_MS) * DIA_MS;
}

// Las personas que deben esa respuesta. `contestaron`: quienes escribieron
// después en ese canal o reaccionaron al mensaje.
export function faltanResponder({ canal, texto, en, autorId = null }, { miembros = null, contestaron = new Set(), activos = [], feriados = null, ahora = Date.now() } = {}) {
  if (!esPregunta(texto) || cuandoFalta(en, feriados) > ahora) return [];
  const nombradas = personasNombradas(texto);
  const aQuien = nombradas.length ? nombradas : miembros?.length === 2 && String(canal).startsWith('d:') ? miembros : [];
  return aQuien.filter((id) => id !== autorId && activos.includes(id) && !contestaron.has(id));
}
