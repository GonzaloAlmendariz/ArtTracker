// Funciones del equipo: quién hace qué en cada proyecto en marcha. Arma lo que
// muestra Equipo › Funciones y guarda lo que se cambia desde ahí o desde el
// proyecto. Contrato puro, sin React.
import { asignacionesDe, RESPONSABILIDADES_PROYECTO } from './domain.js';
import { proyectosConCliente } from './frentes.js';
import { funcionesNecesarias } from './funciones-plan.js';
import { actualizarAsignacionesProyecto } from './mutators.js';
import { proyectosOperativos } from './project-lifecycle.js';
import { responsablesActivos } from './team-management.js';

export const DETALLE_FUNCION = Object.freeze({
  coordina: 'Plan, riesgos y decisiones',
  ejecuta: 'Trabajo del día a día',
  campo: 'Recojo y supervisión',
  cuali: 'Entrevistas y grupos',
  informa: 'Cliente y entregables',
  recopilador: 'Con qué se recogen los datos',
  procesamiento: 'Con qué se procesan los datos',
});

// Las dos que todo proyecto necesita; las demás, según su plan (funcionesNecesarias).
export const FUNCIONES_BASICAS = Object.freeze(['coordina', 'ejecuta']);
export const FUNCIONES_CON_HERRAMIENTA = Object.freeze(['recopilador', 'procesamiento']);

export const herramientaLimpia = (valor) => String(valor ?? '').trim().slice(0, 120);
export const claveFuncion = (item) => `${item.responsabilidad}:${item.responsableId
  ? `persona:${item.responsableId}`
  : `herramienta:${herramientaLimpia(item.recurso)}`}`;

// Quién tiene cada función de un proyecto: { coordina: [{ clave, persona | herramienta, item }] }.
export function funcionesDeProyecto(data, proyectoId) {
  const personas = new Map((data.responsables ?? []).map((p) => [p.id, p]));
  const celdas = Object.fromEntries(RESPONSABILIDADES_PROYECTO.map((id) => [id, []]));
  const vistas = new Set();
  for (const item of asignacionesDe(data, proyectoId)) {
    const clave = claveFuncion(item);
    const persona = item.responsableId ? personas.get(item.responsableId) : null;
    const herramienta = item.responsableId ? '' : herramientaLimpia(item.recurso);
    if (!celdas[item.responsabilidad] || vistas.has(clave) || !(persona || herramienta)) continue;
    vistas.add(clave);
    celdas[item.responsabilidad].push({ clave, item, persona, herramienta });
  }
  return celdas;
}

export function tableroFunciones(data) {
  const activas = responsablesActivos(data);
  const porId = new Map(activas.map((p) => [p.id, p]));
  const cuenta = new Map(activas.map((p) => [p.id, 0]));
  const usadas = new Set(FUNCIONES_BASICAS);
  // El trabajo interno no lleva funciones: ahí no falta quien coordine.
  const filas = proyectosConCliente(proyectosOperativos(data.proyectos ?? []))
    .sort((a, b) => (a.codigo ?? a.nombre ?? '').localeCompare(b.codigo ?? b.nombre ?? ''))
    .map((proyecto) => {
      const celdas = funcionesDeProyecto(data, proyecto.id);
      const ocupadas = Object.entries(celdas).filter(([, lista]) => lista.length);
      ocupadas.forEach(([id]) => usadas.add(id));
      // Sin funciones puestas, quien figura en el proyecto participa en él. Con
      // funciones, esa lista guarda a quien ya salió y no se muestra.
      const participan = ocupadas.length ? []
        : (proyecto.responsableIds ?? []).map((id) => porId.get(id)).filter(Boolean);
      const personaIds = new Set([
        ...ocupadas.flatMap(([, lista]) => lista.map((x) => x.persona?.id).filter(Boolean)),
        ...participan.map((p) => p.id),
      ]);
      for (const id of new Set(ocupadas.flatMap(([, lista]) => lista.map((x) => x.persona?.id)))) {
        if (cuenta.has(id)) cuenta.set(id, cuenta.get(id) + 1);
      }
      // Las que su plan pide y nadie tiene: la misma cuenta que Salud.
      const faltan = funcionesNecesarias(data, proyecto).filter((id) => !celdas[id].length);
      faltan.forEach((id) => usadas.add(id));
      return { proyecto, celdas, participan, personaIds, faltan };
    });
  return {
    funciones: RESPONSABILIDADES_PROYECTO.filter((id) => usadas.has(id)),
    filas,
    hayParticipantes: filas.some((f) => f.participan.length > 0),
    sinCoordinador: filas.filter((f) => !f.celdas.coordina.length).length,
    // En el orden del equipo, el mismo de Personas: al asignar, nadie cambia de sitio.
    personas: activas.map((persona) => ({ persona, proyectos: cuenta.get(persona.id) })),
  };
}

// En cuántos otros proyectos en marcha tiene alguien esa función: Map(id → n).
export function vecesConFuncion(data, proyectoId, funcion) {
  const veces = new Map();
  for (const p of proyectosConCliente(proyectosOperativos(data.proyectos ?? []))) {
    if (p.id === proyectoId) continue;
    const suyos = asignacionesDe(data, p.id).filter((x) => x.responsabilidad === funcion && x.responsableId).map((x) => x.responsableId);
    for (const id of new Set(suyos)) veces.set(id, (veces.get(id) ?? 0) + 1);
  }
  return veces;
}

// A quién se le puede dar una función: primero quien ya la tiene en otros
// proyectos, y luego quien ya trabaja en este.
export function candidatosDeFuncion(data, proyectoId, ocupados = [], funcion = null) {
  const veces = funcion ? vecesConFuncion(data, proyectoId, funcion) : new Map();
  const fuera = new Set(ocupados);
  const cerca = new Set([
    ...asignacionesDe(data, proyectoId).map((x) => x.responsableId),
    ...[...(data.macros ?? []), ...(data.micros ?? [])]
      .filter((a) => a.proyectoId === proyectoId && a.estado !== 'hecha').map((a) => a.responsableId),
  ]);
  return responsablesActivos(data).filter((p) => !fuera.has(p.id))
    .sort((a, b) => veces.has(b.id) - veces.has(a.id) || cerca.has(b.id) - cerca.has(a.id) || (veces.get(b.id) ?? 0) - (veces.get(a.id) ?? 0) || a.nombre.localeCompare(b.nombre));
}

// Guarda solo lo que se cambió, sobre lo que haya en ese momento: si alguien
// tocó otra función mientras el editor estaba abierto, eso se conserva.
export function cambiarFunciones({ proyectoId, antes, despues, fecha }) {
  const eran = new Set(antes.map(claveFuncion));
  const son = new Set(despues.map(claveFuncion));
  const nuevas = despues.filter((x) => !eran.has(claveFuncion(x)));
  const quitadas = new Set([...eran].filter((clave) => !son.has(clave)));
  return (d) => actualizarAsignacionesProyecto({
    proyectoId,
    fecha,
    asignaciones: [...asignacionesDe(d, proyectoId).filter((x) => !quitadas.has(claveFuncion(x))), ...nuevas],
  })(d);
}
