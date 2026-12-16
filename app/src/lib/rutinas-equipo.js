// Las rutinas de cada persona del equipo (versión 2, tanda 12): el reporte
// del día y la pregunta semanal, tal como las ve en Tu espacio. El servidor
// las arma con los datos completos (GET /api/equipo/mio), porque la vista del
// equipo no lleva los reportes ni las respuestas de nadie; la app de
// coordinación y la demo las arman igual, en el navegador.
import { reporteParaPersona } from './reporte-equipo.js';
import { preguntaParaPersona } from './pregunta-semanal.js';

export function rutinasDePersona(data, personaId, ahora = new Date()) {
  if (!personaId) return { reporte: null, pregunta: null };
  return {
    reporte: reporteParaPersona(data, personaId, ahora),
    pregunta: preguntaParaPersona(data, personaId, ahora),
  };
}
