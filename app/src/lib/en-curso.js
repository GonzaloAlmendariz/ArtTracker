// Qué cuenta como «en curso» (decisión L4, 15 dic 2026): la actividad marcada
// en curso y también la abierta cuyas fechas incluyen hoy, aunque nadie la
// haya marcado. Es la base de «Qué te toca hoy» del equipo.
import { rangoMicro } from './domain.js';

export const rangoDeActividad = (actividad, kind = actividad?.macroId ? 'micro' : 'macro') => (
  kind === 'micro' ? rangoMicro(actividad) : { inicio: actividad?.inicio, fin: actividad?.fin }
);

export function actividadEnCurso(actividad, hoy, rango = rangoDeActividad(actividad)) {
  if (!actividad || actividad.estado === 'hecha') return false;
  if (actividad.estado === 'en_curso') return true;
  return Boolean(hoy && rango?.inicio && rango?.fin && rango.inicio <= hoy && hoy <= rango.fin);
}
