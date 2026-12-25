// Reunión de estatus de proyectos: el recorrido semanal (los lunes) por los
// proyectos en marcha. Esta capa solo lee; el recorrido con el plan al lado
// está en `notas-plan/reunion.js`.
import { fragmentosInline, textoPlano } from './bitacora-format.js';
import { addDays, hoyISO, lunesDe, responsableIdsOperativosProyecto, responsablesDeActividad } from './domain.js';
import { miPerfil } from './enfoque.js';
import { aCargoDe, jefeDirecto } from './jerarquia.js';
import { coordinadoresDeProyecto } from './fechas-clave.js';
import { proyectosOperativos } from './project-lifecycle.js';
import { proyectoEnMarcha } from './proyecto-en-marcha.js';

export const TITULO_REUNION_ESTATUS = 'Reunión de estatus de proyectos';

// Quién está en la reunión según la estructura del equipo (U36): preside la
// persona a quien uno responde y participan uno y quienes le responden. Caso
// del dueño: la jefa de proyectos preside y participa el equipo cuantitativo
// (la reunión de la jefa con el cualitativo no le compete). Sin perfil ni
// estructura no hay equipo y la reunión recorre todo, como antes.
export function equipoDeLaReunion(data) {
  const { yo } = miPerfil(data);
  if (!yo) return null;
  const personas = (data?.responsables ?? []).filter((persona) => persona.estado !== 'retirado');
  const presideId = jefeDirecto(data, yo.id);
  const ids = new Set([yo.id, ...aCargoDe(data, yo.id)]);
  if (!presideId && ids.size === 1) return null;
  return {
    preside: personas.find((persona) => persona.id === presideId) ?? null,
    integrantes: personas.filter((persona) => ids.has(persona.id)),
    ids,
  };
}

// Un proyecto es del equipo si alguien del equipo tiene una función en él o
// una macro o micro a su cargo.
// Un proyecto sin nadie asignado (ni funciones ni macros o micros con
// responsable) no es «de otro equipo»: todavía no es de nadie, y se muestra
// con los propios para que no quede escondido en «De otros equipos».
export function proyectoDelEquipo(data, proyecto, ids) {
  const operativos = responsableIdsOperativosProyecto(proyecto);
  if (operativos.some((id) => ids.has(id))) return true;
  const actividades = [...(data?.macros ?? []), ...(data?.micros ?? [])].filter((actividad) => actividad.proyectoId === proyecto.id);
  if (actividades.some((actividad) => responsablesDeActividad(actividad).some((id) => ids.has(id)))) return true;
  return operativos.length === 0 && actividades.every((actividad) => responsablesDeActividad(actividad).length === 0);
}

// Lo que se recorre: los proyectos en marcha. Los que aún no empiezan no se
// pierden; se ofrecen aparte, plegados.
export function proyectosDelRecorrido(data, { equipo = null, hoy = hoyISO() } = {}) {
  const operativos = proyectosOperativos(data?.proyectos);
  const propios = equipo ? operativos.filter((proyecto) => proyectoDelEquipo(data, proyecto, equipo.ids)) : operativos;
  return {
    enMarcha: propios.filter((proyecto) => proyectoEnMarcha(data, proyecto, hoy)),
    porEmpezar: propios.filter((proyecto) => !proyectoEnMarcha(data, proyecto, hoy)),
    otros: equipo ? operativos.filter((proyecto) => !propios.includes(proyecto)) : [],
  };
}

// «Tema para reunión» (plan de notas): lo que en una reunión anterior se dejó
// para conversar después. Aparece cuando llega su fecha (o siempre, si no la
// tiene), durante 60 días; más viejo ya no es un tema, es historia.
const LINEA_TEMA = /^\s*(?:[-*]\s+)?\*\*Tema para reuni[oó]n:\*\*\s*(.*)$/;
export function temasDeNotas(data, hoy = hoyISO()) {
  const porProyecto = new Map();
  const desde = addDays(hoy, -60);
  // Lo anotado el mismo día, antes de la reunión, también se conversa en ella.
  const despues = (otra, entrada) => otra.fecha > entrada.fecha || (otra.fecha === entrada.fecha && Boolean(otra.reunionId) && !entrada.reunionId);
  for (const entrada of data?.bitacora ?? []) {
    if (!entrada?.proyectoId || !entrada.texto || !entrada.fecha || entrada.fecha > hoy || entrada.fecha < desde) continue;
    if (entrada.fecha === hoy && entrada.reunionId) continue;
    // "Vemos el presupuesto en la siguiente reunión", dicho y confirmado en una nota.
    (Array.isArray(entrada.plan) ? entrada.plan : []).filter((c) => c.que === 'tema' && c.nombre).forEach((c, indice) => {
      if ((data.bitacora ?? []).some((otra) => otra.proyectoId === entrada.proyectoId && despues(otra, entrada) && textoPlano(otra.texto ?? '').includes(c.nombre))) return;
      porProyecto.set(entrada.proyectoId, [...(porProyecto.get(entrada.proyectoId) ?? []), { id: `tema:${entrada.id}:p${indice}`, texto: c.nombre, fecha: null, entradaId: entrada.id }]);
    });
    String(entrada.texto).split('\n').forEach((linea, indice) => {
      const resto = linea.match(LINEA_TEMA)?.[1];
      if (!resto?.trim()) return;
      const fecha = fragmentosInline(resto).find((f) => f.tipo === 'referencia' && f.clase === 'fecha')?.valor?.slice(0, 10) ?? null;
      if (fecha && fecha > hoy) return;
      const texto = textoPlano(resto, { unaLinea: true });
      // Ya conversado: una nota posterior del mismo proyecto lo recoge.
      const conversado = (data.bitacora ?? []).some((otra) => otra.proyectoId === entrada.proyectoId
        && despues(otra, entrada) && textoPlano(otra.texto ?? '').includes(texto));
      if (conversado) return;
      const lista = porProyecto.get(entrada.proyectoId) ?? [];
      lista.push({ id: `tema:${entrada.id}:${indice}`, texto, fecha, entradaId: entrada.id, linea: indice });
      porProyecto.set(entrada.proyectoId, lista);
    });
  }
  return porProyecto;
}

// ── Evento semanal ───────────────────────────────────────────────────────
// La reunión se hace los lunes. Si hoy es lunes, empieza hoy.
export function proximoLunes(hoy = hoyISO()) {
  const lunes = lunesDe(hoy);
  return lunes === hoy ? hoy : addDays(lunes, 7);
}

// La serie ya programada, si existe: mismo título y repetición semanal. Las
// reuniones de estatus que armaba el comité (con agenda propia) no cuentan.
export function eventoEstatusSemanal(data) {
  const normalizar = (valor) => String(valor ?? '').trim().toLocaleLowerCase('es');
  const titulo = normalizar(TITULO_REUNION_ESTATUS);
  // Si desde una fecha pasó a otro día quedan dos series: vale la que sigue.
  return (data?.eventos ?? []).filter((evento) => (
    normalizar(evento?.titulo) === titulo
    && evento.recurrencia === 'semanal'
    && evento.estado !== 'cancelado'
    && !evento.origenComite
  )).sort((a, b) => String(b.recurrenciaHasta ?? '').localeCompare(String(a.recurrenciaHasta ?? '')))[0] ?? null;
}

const DIAS_PLURAL = ['domingos', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábados'];

// «Programada los lunes 09:00»: lo que la sección muestra en vez de volver a
// ofrecer programarla.
export function etiquetaProgramacion(evento) {
  if (!evento?.fecha) return '';
  const [anio, mes, dia] = evento.fecha.split('-').map(Number);
  const nombre = DIAS_PLURAL[new Date(anio, mes - 1, dia).getDay()];
  return `Programada los ${nombre}${evento.horaInicio ? ` ${evento.horaInicio}` : ''}`;
}

// Participantes que se proponen: quienes coordinan proyectos en marcha, si esa
// función está asignada. Sin funciones formales no se adivina a nadie.
export function participantesSugeridos(data) {
  const activos = new Set((data?.responsables ?? [])
    .filter((persona) => persona?.estado !== 'retirado')
    .map((persona) => persona.id));
  // Con estructura (U36): quien preside y el equipo; sin ella, los
  // coordinadores de los proyectos en marcha, como antes.
  const equipo = equipoDeLaReunion(data);
  if (equipo) return [...new Set([equipo.preside?.id, ...equipo.integrantes.map((persona) => persona.id)].filter((id) => id && activos.has(id)))];
  const { enMarcha } = proyectosDelRecorrido(data);
  return [...new Set(enMarcha.flatMap(coordinadoresDeProyecto))].filter((id) => activos.has(id));
}

// Campos del evento recurrente para `addEvento`. La serie dura un año: sin
// fecha de fin la repetición no se proyecta en el calendario.
export function camposEventoEstatus({ fecha, horaInicio = '09:00', horaFin = '10:00', responsableIds = [] }) {
  return {
    titulo: TITULO_REUNION_ESTATUS,
    tipo: 'reunion',
    fecha,
    horaInicio,
    horaFin,
    proyectoId: null,
    responsableIds: [...new Set(responsableIds)],
    recurrencia: 'semanal',
    recurrenciaHasta: addDays(fecha, 364),
    descripcion: 'Recorrido semanal por los proyectos en marcha: estado, decisiones y próximos pasos. Las notas se registran en Notas › Reuniones.',
  };
}
