// El aviso antes de un evento ("15 minutos antes") en la web, mientras
// ArtTracker está abierto. En la app de escritorio lo da el sistema
// (reminders.js). Solo a quien participa. Sin React.
import { fechasDeEvento } from './domain.js';
import { proyectoFinalizado } from './project-lifecycle.js';

const LIMA = '-05:00';
const MINUTO = 60000;

// Lo que toca avisar ahora: [{ clave, evento, fecha, faltan }], primero lo más
// próximo. `vistos`: las claves ya avisadas en este equipo.
export function reunionesPorAvisar(data, { ahora = Date.now(), vistos = [] } = {}) {
  const yo = data?.ajustes?.miResponsableId;
  if (!yo) return [];
  const dichas = new Set(vistos);
  const dia = new Date(ahora - 5 * 60 * MINUTO).toISOString().slice(0, 10);
  const terminados = new Set((data.proyectos ?? []).filter(proyectoFinalizado).map((p) => p.id));
  const salida = [];
  for (const evento of data.eventos ?? []) {
    const antes = Number(evento.recordatorioMinutos);
    if (!(antes > 0) || !evento.horaInicio || ['cancelado', 'completado'].includes(evento.estado)) continue;
    if (!(evento.responsableIds ?? []).includes(yo) || terminados.has(evento.proyectoId)) continue;
    for (const fecha of fechasDeEvento(evento)) {
      if (fecha < dia) continue;
      const inicio = Date.parse(`${fecha}T${evento.horaInicio}:00${LIMA}`);
      if (inicio - antes * MINUTO > ahora) break;
      if (inicio <= ahora) continue;
      const clave = `${evento.id}:${fecha}:${evento.horaInicio}`;
      if (!dichas.has(clave)) salida.push({ clave, evento, fecha, faltan: Math.ceil((inicio - ahora) / MINUTO) });
    }
  }
  return salida.sort((a, b) => a.faltan - b.faltan);
}

// ¿Sigue por empezar la reunión de un aviso que está en pantalla? `clave` es
// la que dio `reunionesPorAvisar`.
export const reunionPorEmpezar = (data, clave, { ahora = Date.now() } = {}) => (
  reunionesPorAvisar(data, { ahora }).some((r) => r.clave === clave)
);

export const cuantoFalta = (minutos) => (minutos < 60 ? `En ${minutos} ${minutos === 1 ? 'minuto' : 'minutos'}`
  : minutos < 720 ? `En ${Math.round(minutos / 60)} ${Math.round(minutos / 60) === 1 ? 'hora' : 'horas'}` : 'Mañana');
