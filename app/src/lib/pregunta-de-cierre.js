// "¿Se hizo?" y "¿Ya se entregó?": lo vencido se confirma en su propia fila,
// con el día en que de verdad ocurrió. La app nunca lo marca sola. Vale para el
// plan del Resumen y para la lista de proyectos (dueño, 25 dic 2026).
import { bloqueoFinalizacionActividad, rangoMicro } from './domain.js';
import { momentoDelDia } from './cierre-de-un-toque.js';
import { esperaActiva } from './esperas.js';
import { fecharCierre } from './hoy.js';
import { aplicarLote } from './operaciones/index.js';
import { entregableVencido, plazoVigente } from './revision.js';

const lista = (valor) => (Array.isArray(valor) ? valor : []);
const CTX = { canal: 'interfaz' };

const deEntrega = (proyecto, e) => ({
  tipo: 'entregable', id: e.id, proyectoId: proyecto.id, nombre: e.nombre, fecha: plazoVigente(e)?.fecha ?? e.fecha,
  pregunta: `¿Ya se entregó "${e.nombre}"?`,
  pedidos: [{ op: 'entregable.cambiar_estado', args: { proyectoId: proyecto.id, entregableId: e.id, estado: e.clase === 'interno' ? 'aprobado' : 'entregado' } }],
});
const deActividad = (tipo, a, fin) => ({
  tipo, id: a.id, proyectoId: a.proyectoId, nombre: a.nombre, fecha: fin,
  pregunta: '¿Se hizo?',
  pedidos: [{ op: 'actividad.marcar_hecha', args: { tipo, id: a.id } }],
});

// La clave lleva la fecha: si la actividad se mueve, se vuelve a preguntar.
export const claveDePregunta = (p) => `${p.tipo}:${p.id}|${p.fecha}`;

// Solo se pregunta lo que un "Sí" puede guardar. Sin borrador ni visto bueno,
// por ejemplo, una entrega no se puede dar por enviada.
const sePuede = (data, p) => aplicarLote(data, p.pedidos, CTX).ok;

export const responderCierre = (p, dia, hoy) => (data) => {
  const lote = aplicarLote(data, p.pedidos, { ...CTX, ahora: momentoDelDia(dia, hoy) });
  if (!lote.ok) return data;
  return p.tipo === 'entregable' && dia < hoy
    ? fecharCierre(lote.datos, { lote: { tipo: 'entregable', proyectoId: p.proyectoId, entregableId: p.id } }, dia) : lote.datos;
};

// Una entrega vencida de la que el plan ya siguió: alguna actividad que
// empezaba después de esa fecha está hecha.
export function entregaPorConfirmar(data, proyecto, hoy, descartadas = []) {
  const hechas = [...lista(data.macros), ...lista(data.micros)]
    .filter((a) => a.proyectoId === proyecto.id && a.estado === 'hecha' && !a.noAplica);
  return lista(proyecto.entregables)
    .filter((e) => entregableVencido(e, hoy) && !['en_revision', 'aprobado'].includes(e.estado))
    .map((e) => deEntrega(proyecto, e))
    .filter((p) => hechas.some((a) => (a.inicio ?? a.fecha) > p.fecha) && !descartadas.includes(claveDePregunta(p)))
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
    .find((p) => sePuede(data, p)) ?? null;
}

// Lo que se pregunta en la fila de una macro: su paso vencido más antiguo y, si
// no le quedan pasos, ella misma. Lo que cierra una entrega pregunta por ella.
export function preguntaDeMacro(data, proyecto, macroId, hoy, descartadas = []) {
  const macro = lista(data.macros).find((m) => m.id === macroId);
  if (!macro || macro.estado === 'hecha') return null;
  const pasos = lista(data.micros).filter((mi) => mi.macroId === macroId && mi.estado !== 'hecha');
  const vencidas = (pasos.length ? pasos.map((mi) => ['micro', mi, mi.fecha ? rangoMicro(mi).fin : null]) : [['macro', macro, macro.fin]])
    .filter(([, a, fin]) => fin && fin < hoy && !esperaActiva(a))
    .sort((x, y) => x[2].localeCompare(y[2]));
  for (const [tipo, a, fin] of vencidas) {
    const { pendientes } = bloqueoFinalizacionActividad(data, tipo, a.id);
    const p = pendientes.length ? pendientes.length === 1 && deEntrega(proyecto, pendientes[0])
      : { ...deActividad(tipo, a, fin), ...(tipo === 'micro' ? { pregunta: `¿Se hizo "${a.nombre}"?` } : {}) };
    if (p && p.fecha < hoy && !descartadas.includes(claveDePregunta(p)) && sePuede(data, p)) return p;
  }
  return null;
}
