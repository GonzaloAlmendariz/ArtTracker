// Lo que el plan dice de las funciones (25 dic 2026): a quién proponer para una
// función sin nadie, qué tiene pendiente quien la tiene y cuándo la hace otra
// persona. Contrato puro, sin React. Aquí nada se guarda solo.
import { asignacionesDe, entregableCerrado, rangoMicro, RESPONSABILIDAD_LABEL, responsablesDeActividad, responsablesDeEntregable } from './domain.js';
import { vecesConFuncion } from './funciones-equipo.js';
import { agruparPendientes, funcionDeActividad, funcionDeTrabajo, personaConFuncion, responsablePorFuncion } from './funciones-plan.js';
import { actividadAvisada } from './que-te-toca.js';
import { cicloDe } from './revision.js';
import { responsablesActivos } from './team-management.js';

const lista = (v) => (Array.isArray(v) ? v : []);
const DOS_TERCIOS = 2 / 3;
const abierta = (x) => x.estado !== 'hecha' && !actividadAvisada(x);

// El trabajo del proyecto por función. Una actividad con pasos cuenta por sus
// pasos: si no, el mismo trabajo sumaría dos veces.
export function trabajoPorFuncion(data, proyectoId) {
  const suyo = (x) => x.proyectoId === proyectoId && !x.noAplica;
  const micros = lista(data.micros).filter(suyo);
  const conPasos = new Set(micros.map((x) => x.macroId));
  const hojas = [
    ...lista(data.macros).filter((x) => suyo(x) && !conPasos.has(x.id)).map((x) => ({ tipo: 'macro', x, fecha: x.fin })),
    ...micros.map((x) => ({ tipo: 'micro', x, fecha: rangoMicro(x).fin })),
  ];
  const porFuncion = new Map();
  for (const { tipo, x, fecha } of hojas) {
    const funcion = funcionDeTrabajo(data, x) ?? 'ejecuta';
    if (!porFuncion.has(funcion)) porFuncion.set(funcion, []);
    porFuncion.get(funcion).push({
      tipo, id: x.id, clave: `${tipo}:${x.id}`, nombre: x.nombre, macroId: x.macroId ?? null, fecha,
      abierta: abierta(x), personaIds: responsablesDeActividad(x),
    });
  }
  return porFuncion;
}

const contarPorPersona = (items) => {
  const cuenta = new Map();
  for (const x of items) for (const id of x.personaIds) cuenta.set(id, (cuenta.get(id) ?? 0) + 1);
  return [...cuenta].sort((a, b) => b[1] - a[1]);
};

// A quién proponer para una función sin nadie: { personaId, motivo } o null si
// el plan no lo dice con claridad. Coordina sale de los otros proyectos.
export function propuestaDeFuncion(data, proyectoId, funcion) {
  const activas = new Set(responsablesActivos(data).map((p) => p.id));
  if (funcion === 'coordina') {
    const [uno, otro] = [...vecesConFuncion(data, proyectoId, 'coordina')].filter(([id]) => activas.has(id)).sort((a, b) => b[1] - a[1]);
    if (!uno || otro?.[1] === uno[1]) return null;
    return { personaId: uno[0], motivo: uno[1] === 1 ? 'Coordina otro proyecto' : `Coordina otros\u00a0${uno[1]}` };
  }
  const suyas = trabajoPorFuncion(data, proyectoId).get(funcion) ?? [];
  const [uno, otro] = contarPorPersona(suyas).filter(([id]) => activas.has(id));
  if (!uno || uno[1] < 2 || otro?.[1] === uno[1]) return null;
  // Ejecuta es de quien más hace; las demás piden que haga casi todas.
  if (funcion !== 'ejecuta' && uno[1] / suyas.length < DOS_TERCIOS) return null;
  return { personaId: uno[0], motivo: uno[1] === suyas.length ? `Hace las ${uno[1]}` : `Hace ${uno[1]} de ${suyas.length}` };
}

// Las propuestas de las funciones que faltan: { campo: { personaId, motivo } }.
export const propuestasDeFunciones = (data, proyectoId, faltan) => Object.fromEntries(
  faltan.map((funcion) => [funcion, propuestaDeFuncion(data, proyectoId, funcion)]).filter(([, p]) => p),
);

// Lo pendiente de una persona en una función del proyecto. Lo que no dice de
// qué función es cuenta en Ejecuta. En Coordina, además, lo que espera revisión.
// { grupos, siguiente, atrasados, porRevisar: [entregable] }
export function pendientesDeFuncion(data, proyecto, funcion, personaId, hoy) {
  const items = (trabajoPorFuncion(data, proyecto.id).get(funcion) ?? []).filter((x) => x.abierta && x.personaIds.includes(personaId));
  // Un entregable suelto, sin actividad de la que salga.
  for (const e of lista(proyecto.entregables)) {
    if (e.macroId || e.microId || entregableCerrado(e) || e.estado === 'aprobado' || !responsablesDeEntregable(e).includes(personaId)) continue;
    if ((funcionDeTrabajo(data, e) ?? 'ejecuta') !== funcion || ['listo', 'revision'].includes(cicloDe(e).fase)) continue;
    items.push({ tipo: 'entregable', id: e.id, clave: `entregable:${e.id}`, nombre: e.nombre, serie: e.serie ?? null, fecha: e.porDefinir ? null : e.fecha });
  }
  const fechas = items.map((x) => x.fecha).filter(Boolean).sort();
  const grupos = agruparPendientes(data, items);
  return {
    grupos,
    siguiente: fechas.find((f) => f >= hoy) ?? null,
    atrasados: grupos.filter((g) => g.items.some((x) => x.fecha && x.fecha < hoy)).length,
    porRevisar: funcion !== 'coordina' ? [] : lista(proyecto.entregables)
      .filter((e) => !entregableCerrado(e) && ['listo', 'revision'].includes(cicloDe(e).fase)),
  };
}

// Cuando alguien sin la función hace casi todo lo que queda de ella: quién,
// cuántas de cuántas y cuáles. null si no pasa.
export function quienHaceLaFuncion(data, proyectoId, funcion) {
  const tienen = new Set(asignacionesDe(data, proyectoId).filter((x) => x.responsabilidad === funcion && x.responsableId).map((x) => x.responsableId));
  if (!tienen.size) return null;
  const activas = new Set(responsablesActivos(data).map((p) => p.id));
  const quedan = (trabajoPorFuncion(data, proyectoId).get(funcion) ?? []).filter((x) => x.abierta);
  const ajenas = quedan.filter((x) => !x.personaIds.some((id) => tienen.has(id)));
  const [uno] = contarPorPersona(ajenas).filter(([id]) => activas.has(id));
  if (!uno || uno[1] < 3 || uno[1] / quedan.length < DOS_TERCIOS) return null;
  return { personaId: uno[0], cuantas: uno[1], de: quedan.length, items: ajenas.filter((x) => x.personaIds.includes(uno[0])) };
}

// Quién haría una actividad nueva. Seguro: { segura: { persona, funcion } }. Con
// duda (dos personas comparten la función, o quien la tiene no es quien la viene
// haciendo): { dudas: [{ persona, motivo }] }, dos como mucho y primero la más
// probable. Sin pistas: {}.
export function quienHariaLaActividad(data, proyectoId, nombre, { macroId = null, id = null } = {}) {
  const porFuncion = responsablePorFuncion(data, proyectoId, nombre, { macroId, id });
  // Un paso es de quien hace su actividad o, si es revisar o enviar, de coordinación.
  if (macroId && porFuncion) return { segura: porFuncion };
  const funcion = funcionDeActividad(nombre);
  if (!funcion) return {};
  const activas = new Map(responsablesActivos(data).map((p) => [p.id, p]));
  const cuantas = new Map(contarPorPersona(trabajoPorFuncion(data, proyectoId).get(funcion) ?? []).filter(([x]) => activas.has(x)));
  const tienen = [...new Set(asignacionesDe(data, proyectoId).filter((x) => x.responsabilidad === funcion && activas.has(x.responsableId)).map((x) => x.responsableId))];
  const [primera] = cuantas.keys();
  const laViene = cuantas.get(primera) >= 2 ? primera : null;
  if (tienen.length === 1 && (!laViene || laViene === tienen[0])) return { segura: { funcion, persona: activas.get(tienen[0]) } };
  const ejecuta = tienen.length ? null : personaConFuncion(data, proyectoId, 'ejecuta')?.persona.id ?? null;
  if (!tienen.length && !laViene) return {};
  const nombreFuncion = RESPONSABILIDAD_LABEL[funcion];
  const motivo = (x) => (cuantas.get(x) >= 2 ? `Hace ${cuantas.get(x)} de ${nombreFuncion}` : tienen.includes(x) ? nombreFuncion : 'Ejecuta');
  const orden = [...new Set([laViene, ...tienen.sort((a, b) => (cuantas.get(b) ?? 0) - (cuantas.get(a) ?? 0)), ejecuta].filter(Boolean))];
  return { dudas: orden.slice(0, 2).map((x) => ({ persona: activas.get(x), motivo: motivo(x) })) };
}

// Una lista de actividades por crear, cada una con quien tiene su función en el
// proyecto. Las que no lo dicen quedan sin asignar: { clave: personaId }.
export const repartoPorFuncion = (data, proyectoId, actividades) => Object.fromEntries(actividades
  .map(({ clave, nombre }) => [clave, responsablePorFuncion(data, proyectoId, nombre)?.persona.id])
  .filter(([, id]) => id));
