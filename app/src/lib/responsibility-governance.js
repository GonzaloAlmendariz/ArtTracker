import { RESPONSABILIDAD_LABEL, RESPONSABILIDADES_PROYECTO, responsableIdsOperativosProyecto } from './domain.js';
import { proyectosConCliente } from './frentes.js';
import { funcionesNecesarias } from './funciones-plan.js';
import { proyectosOperativos } from './project-lifecycle.js';
import { responsablesActivos } from './team-management.js';

const PREFERENCIA_ROL = {
  coordina: ['analista', 'consultor', 'practicante'],
  ejecuta: ['practicante', 'analista', 'consultor'],
  campo: ['consultor', 'practicante', 'analista'],
  cuali: ['consultor', 'analista', 'practicante'],
  informa: ['analista', 'consultor', 'practicante'],
  recopilador: ['practicante', 'analista', 'consultor'],
  procesamiento: ['analista', 'practicante', 'consultor'],
};

const FUNCIONES_POR_COMPUERTA = {
  transferencia: ['coordina', 'informa'],
  planificacion: ['coordina', 'ejecuta'],
  instrumentos: ['ejecuta', 'cuali', 'coordina'],
  campo: ['campo', 'ejecuta', 'coordina'],
  productos: ['informa', 'ejecuta', 'coordina'],
  cierre: ['informa', 'coordina'],
};

// Las que necesita su plan (la misma cuenta de Equipo, Funciones) y las que ya
// tienen a alguien.
function funcionesEsperadas(data, proyecto) {
  const puestas = new Set((proyecto.asignaciones ?? []).map((item) => item.responsabilidad));
  const necesarias = new Set(funcionesNecesarias(data, proyecto));
  return RESPONSABILIDADES_PROYECTO.filter((f) => necesarias.has(f) || puestas.has(f));
}

function cargaAsignaciones(data) {
  const porPersona = new Map();
  for (const proyecto of proyectosOperativos(data.proyectos ?? [])) {
    for (const asignacion of proyecto.asignaciones ?? []) {
      if (!asignacion.responsableId) continue;
      const actual = porPersona.get(asignacion.responsableId) ?? { total: 0, porFuncion: new Map() };
      actual.total += 1;
      actual.porFuncion.set(asignacion.responsabilidad, (actual.porFuncion.get(asignacion.responsabilidad) ?? 0) + 1);
      porPersona.set(asignacion.responsableId, actual);
    }
  }
  return porPersona;
}

function sugerirResponsable(data, proyecto, funcion, carga, provisionales) {
  const equipo = new Set(responsableIdsOperativosProyecto(proyecto));
  const preferencia = PREFERENCIA_ROL[funcion] ?? [];
  return (data.responsables ?? [])
    .filter((persona) => equipo.has(persona.id) && persona.estado !== 'retirado')
    .map((persona) => {
      const ocupacion = carga.get(persona.id) ?? { total: 0, porFuncion: new Map() };
      const rol = preferencia.indexOf(persona.rol);
      return {
        responsableId: persona.id,
        nombre: persona.nombre,
        rol: persona.rol,
        score: (rol < 0 ? 9 : rol) * 100
          + (provisionales.get(persona.id) ?? 0) * 24
          + (ocupacion.porFuncion.get(funcion) ?? 0) * 12
          + ocupacion.total,
      };
    })
    .sort((a, b) => a.score - b.score || a.nombre.localeCompare(b.nombre))[0] ?? null;
}

export function evaluarGobernanzaProyecto(data, proyectoId, opciones = {}) {
  const proyecto = (data.proyectos ?? []).find((item) => item.id === proyectoId);
  if (!proyecto) throw new TypeError('El proyecto de gobernanza no existe.');
  const carga = opciones.carga ?? cargaAsignaciones(data);
  const personas = new Map((data.responsables ?? []).map((persona) => [persona.id, persona]));
  const explicitas = proyecto.asignaciones ?? [];
  const modo = explicitas.length ? 'explicito' : 'implicito';
  const provisionales = new Map();
  const esperadas = funcionesEsperadas(data, proyecto).map((funcion) => {
    const asignacionesFuncion = explicitas.filter((asignacion) => asignacion.responsabilidad === funcion);
    const asignados = [...new Set(asignacionesFuncion.map((asignacion) => asignacion.responsableId).filter(Boolean))];
    const recursos = [...new Set(asignacionesFuncion.map((asignacion) => String(asignacion.recurso ?? '').trim()).filter(Boolean))];
    const cubierta = asignados.length > 0 || recursos.length > 0;
    const sugerido = cubierta ? null : sugerirResponsable(data, proyecto, funcion, carga, provisionales);
    if (sugerido) provisionales.set(sugerido.responsableId, (provisionales.get(sugerido.responsableId) ?? 0) + 1);
    return {
      id: funcion,
      label: RESPONSABILIDAD_LABEL[funcion] ?? funcion,
      responsableIds: asignados,
      responsables: asignados.map((id) => personas.get(id)?.nombre ?? 'Responsable no disponible'),
      recursos,
      cubierta,
      sugerido,
    };
  });
  const faltantes = esperadas.filter((funcion) => !funcion.cubierta);
  const coordinadores = esperadas.find((funcion) => funcion.id === 'coordina')?.responsableIds ?? [];
  const huerfanas = explicitas.filter((asignacion) => asignacion.responsableId && !personas.has(asignacion.responsableId));
  const porPersona = new Map();
  for (const asignacion of explicitas) {
    if (!asignacion.responsableId) continue;
    const funciones = porPersona.get(asignacion.responsableId) ?? new Set();
    funciones.add(asignacion.responsabilidad);
    porPersona.set(asignacion.responsableId, funciones);
  }
  const concentradas = [...porPersona.entries()]
    // Coordinar es de quien coordina: no cuenta como función de más.
    .filter(([, funciones]) => funciones.size - (funciones.has('coordina') ? 1 : 0) >= 3)
    .map(([responsableId, funciones]) => ({
      responsableId,
      nombre: personas.get(responsableId)?.nombre ?? 'Responsable no disponible',
      funciones: [...funciones],
    }));
  const tieneEquipo = (proyecto.responsableIds ?? []).length > 0 || explicitas.length > 0;
  const alertas = [
    coordinadores.length > 1 && `${coordinadores.length} coordinaciones simultáneas`,
    huerfanas.length > 0 && `${huerfanas.length} asignaciones sin persona vigente`,
    concentradas.length > 0 && `${concentradas.length} concentraciones de 3 o más funciones`,
  ].filter(Boolean);
  const estado = !tieneEquipo ? 'sin_conduccion'
    : modo === 'implicito' ? 'por_formalizar'
      : alertas.length ? 'revisar'
        : faltantes.length ? 'incompleto' : 'completo';
  const cobertura = modo === 'explicito' && esperadas.length
    ? Math.round((esperadas.length - faltantes.length) / esperadas.length * 100)
    : null;
  return {
    proyectoId, modo, estado, cobertura, esperadas, faltantes,
    coordinadores, huerfanas, concentradas, alertas,
    recomendacion: estado === 'completo' ? 'Funciones esenciales asignadas.'
      : estado === 'por_formalizar' ? 'Asignar las funciones que el equipo histórico ya cumple.'
        : estado === 'sin_conduccion' ? 'Asignar una coordinación antes de comprometer trabajo.'
          : alertas[0] ?? `Completar ${faltantes.map((item) => item.label.toLowerCase()).join(', ')}.`,
  };
}

export function sugerirResponsableCompuerta(data, proyectoId, compuertaId) {
  const proyecto = (data.proyectos ?? []).find((item) => item.id === proyectoId);
  if (!proyecto) throw new TypeError('El proyecto de gobernanza no existe.');
  const prioridades = FUNCIONES_POR_COMPUERTA[compuertaId] ?? ['coordina', 'ejecuta', 'informa'];
  const personas = new Map(responsablesActivos(data).map((persona) => [persona.id, persona]));
  for (const responsabilidad of prioridades) {
    const asignacion = (proyecto.asignaciones ?? []).find((item) =>
      item.responsabilidad === responsabilidad && personas.has(item.responsableId));
    if (!asignacion) continue;
    const persona = personas.get(asignacion.responsableId);
    return {
      responsableId: persona.id,
      nombre: persona.nombre,
      responsabilidad,
      responsabilidadLabel: RESPONSABILIDAD_LABEL[responsabilidad] ?? responsabilidad,
    };
  }
  return null;
}

export function evaluarGobernanzaCartera(data) {
  const proyectos = proyectosConCliente(proyectosOperativos(data.proyectos ?? []));
  const carga = cargaAsignaciones(data);
  const evaluados = proyectos.map((proyecto) => evaluarGobernanzaProyecto(data, proyecto.id, { carga }))
    .sort((a, b) => {
      const orden = { sin_conduccion: 0, revisar: 1, incompleto: 2, por_formalizar: 3, completo: 4 };
      return (orden[a.estado] ?? 9) - (orden[b.estado] ?? 9) || a.proyectoId.localeCompare(b.proyectoId);
    });
  return {
    proyectos: evaluados,
    explicitos: evaluados.filter((item) => item.modo === 'explicito').length,
    completos: evaluados.filter((item) => item.estado === 'completo').length,
    porFormalizar: evaluados.filter((item) => item.estado === 'por_formalizar').length,
    conBrechas: evaluados.filter((item) => ['sin_conduccion', 'revisar', 'incompleto'].includes(item.estado)).length,
    funcionesFaltantes: evaluados.reduce((total, item) => total + (item.estado === 'por_formalizar' ? 0 : item.faltantes.length), 0),
    funcionesPorFormalizar: evaluados.reduce((total, item) => total + (item.estado === 'por_formalizar' ? item.faltantes.length : 0), 0),
    alertas: evaluados.reduce((total, item) => total + item.alertas.length, 0),
  };
}

export function construirMatrizResponsabilidades(data) {
  const personas = new Map((data.responsables ?? []).map((persona) => [persona.id, persona]));
  const proyectos = proyectosConCliente(proyectosOperativos(data.proyectos ?? []))
    .sort((a, b) => (a.codigo ?? a.nombre ?? '').localeCompare(b.codigo ?? b.nombre ?? ''));
  const filas = new Map();
  const asegurarFila = (responsableId) => {
    if (!personas.has(responsableId)) return null;
    if (!filas.has(responsableId)) filas.set(responsableId, {
      responsableId, nombre: personas.get(responsableId).nombre, rol: personas.get(responsableId).rol,
      celdas: new Map(), proyectos: 0, funciones: 0, coordinaciones: 0, historicas: 0,
    });
    return filas.get(responsableId);
  };

  let historicas = 0;
  let proyectosSinCoordinacion = 0;
  for (const proyecto of proyectos) {
    const asignaciones = proyecto.asignaciones ?? [];
    const porPersona = new Map();
    for (const asignacion of asignaciones) {
      if (!personas.has(asignacion.responsableId)) continue;
      const funciones = porPersona.get(asignacion.responsableId) ?? new Set();
      funciones.add(asignacion.responsabilidad);
      porPersona.set(asignacion.responsableId, funciones);
    }
    if (!asignaciones.some((asignacion) => asignacion.responsabilidad === 'coordina')) proyectosSinCoordinacion += 1;
    for (const [responsableId, funciones] of porPersona) {
      const fila = asegurarFila(responsableId);
      const lista = [...funciones].sort();
      fila.celdas.set(proyecto.id, { tipo: 'explicita', funciones: lista });
      fila.proyectos += 1;
      fila.funciones += lista.length;
      fila.coordinaciones += lista.includes('coordina') ? 1 : 0;
    }
    const equipo = new Set([...(proyecto.responsableIds ?? []), ...porPersona.keys()]);
    for (const responsableId of equipo) {
      if (porPersona.has(responsableId)) continue;
      const fila = asegurarFila(responsableId);
      if (!fila) continue;
      fila.celdas.set(proyecto.id, { tipo: 'historica', funciones: [] });
      fila.proyectos += 1;
      fila.historicas += 1;
      historicas += 1;
    }
  }

  const resultado = [...filas.values()].map((fila) => {
    // Coordinar varios proyectos es el trabajo de quien coordina: solo cuentan
    // las demás funciones.
    const otras = [...fila.celdas.values()].map((c) => c.funciones.filter((f) => f !== 'coordina').length);
    const estado = otras.some((n) => n >= 3) ? 'concentrada' : fila.funciones - fila.coordinaciones >= 6 ? 'vigilada' : 'distribuida';
    return { ...fila, estado };
  }).sort((a, b) => {
    const orden = { concentrada: 0, vigilada: 1, distribuida: 2 };
    return orden[a.estado] - orden[b.estado]
      || b.coordinaciones - a.coordinaciones
      || b.funciones - a.funciones
      || a.nombre.localeCompare(b.nombre);
  });
  return {
    proyectos,
    filas: resultado,
    historicas,
    proyectosSinCoordinacion,
    concentradas: resultado.filter((fila) => fila.estado === 'concentrada').length,
    funciones: resultado.reduce((total, fila) => total + fila.funciones, 0),
  };
}
