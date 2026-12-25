// Las próximas horas en que varias personas están libres a la vez, según lo que
// hay en ArtTracker: sus eventos con hora, su jornada y los feriados
// (calendario-c6). Sin React: `hoy` y `ahora` ("HH:MM") entran como argumento.
import { addDays, diffDays } from './domain.js';
import { bloquesConHora } from './calendar-conflicts.js';
import { horaDeMinutos } from './calendario-mover.js';
import { entregasDelDia } from './carga-del-dia.js';
import { avisoDiaNoLaborable, jornadaDe } from './jornada.js';

const DIAS_A_MIRAR = 21;
const PASO = 30;
// La hora de almuerzo no se propone.
const ALMUERZO = { inicio: 780, fin: 840 };
const minutos = (hora) => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3));

/**
 * Hasta `n` opciones { fecha, horaInicio, horaFin, entregan: [ids] }, primero las
 * que menos cuestan: cerca, sin entregas ese día, en punto y no al
 * abrir la jornada. Son distintas entre
 * sí: una por la mañana y otra por la tarde, no tres seguidas.
 * `soloEseDia`: la frase ya dice el día. Ahí basta que las separe una hora.
 */
export function horasEnComun(data, eventos, { responsableIds, dura = 60, desde, soloEseDia = false, hoy, ahora = null, n = 3 }) {
  if (!responsableIds?.length || !desde) return [];
  const ocupado = new Map();
  for (const b of bloquesConHora(data)) if (responsableIds.includes(b.responsableId)) ocupado.set(b.fecha, [...(ocupado.get(b.fecha) ?? []), b]);
  const jornadas = responsableIds.map((id) => jornadaDe(data, id));
  const abre = Math.max(...jornadas.map((j) => minutos(j.inicio)));
  const cierra = Math.min(...jornadas.map((j) => minutos(j.fin)));
  const primero = desde < hoy ? hoy : desde;
  const candidatas = [];
  for (let k = 0; k < (soloEseDia ? 1 : DIAS_A_MIRAR); k += 1) {
    const fecha = addDays(primero, k);
    if (avisoDiaNoLaborable(data, fecha, { responsableIds })) continue;
    const entregan = responsableIds.filter((id) => entregasDelDia(eventos, id, fecha) > 0);
    const suyos = ocupado.get(fecha) ?? [];
    for (let inicio = Math.ceil(abre / PASO) * PASO; inicio + dura <= cierra; inicio += PASO) {
      const fin = inicio + dura;
      if (fecha === hoy && ahora && inicio <= minutos(ahora)) continue;
      if (inicio < ALMUERZO.fin && fin > ALMUERZO.inicio) continue;
      if (suyos.some((b) => inicio < b.fin && fin > b.inicio)) continue;
      candidatas.push({ fecha, inicio, fin, entregan, costo: diffDays(primero, fecha) + entregan.length * 2 + (inicio % 60 ? 0.5 : 0) + (inicio === abre ? 0.6 : 0) });
    }
  }
  candidatas.sort((a, b) => a.costo - b.costo || a.inicio - b.inicio);
  const elegidas = [];
  for (const c of candidatas) {
    const delDia = elegidas.filter((e) => e.fecha === c.fecha);
    const parecida = soloEseDia ? delDia.some((e) => Math.abs(e.inicio - c.inicio) < 60)
      : delDia.length >= 2 || delDia.some((e) => (e.inicio < ALMUERZO.inicio) === (c.inicio < ALMUERZO.inicio));
    if (!parecida) elegidas.push(c);
    if (elegidas.length === n) break;
  }
  return elegidas.map(({ fecha, inicio, fin, entregan }) => ({ fecha, horaInicio: horaDeMinutos(inicio), horaFin: horaDeMinutos(fin), entregan }));
}
