import { evaluarSaludCartera } from './project-health.js';
import { evaluarGobernanzaCartera } from './responsibility-governance.js';

const fechaValida = (valor) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor ?? '')) return false;
  const fecha = new Date(`${valor}T00:00:00.000Z`);
  return !Number.isNaN(fecha.getTime()) && fecha.toISOString().slice(0, 10) === valor;
};

const nivelSaludDe = (valor) => valor?.nivelSalud ?? valor?.estado ?? null;

function normalizarProyectoCorte(proyecto) {
  const nivelSalud = nivelSaludDe(proyecto);
  return { ...proyecto, nivelSalud, estado: nivelSalud };
}

function normalizarCorte(corte) {
  const nivelSalud = nivelSaludDe(corte);
  return {
    ...corte,
    nivelSalud,
    estado: nivelSalud,
    proyectos: corte.proyectos.map(normalizarProyectoCorte),
  };
}

export function crearCorteSalud(data, fecha, creadoEn = new Date()) {
  if (!fechaValida(fecha)) throw new TypeError('La fecha del registro de salud no es válida.');
  const salud = evaluarSaludCartera(data, fecha);
  const gobernanza = evaluarGobernanzaCartera(data);
  const momento = creadoEn instanceof Date && !Number.isNaN(creadoEn.getTime())
    ? creadoEn.toISOString()
    : new Date().toISOString();
  return {
    version: 2,
    fecha,
    creadoEn: momento,
    puntaje: salud.puntaje,
    nivelSalud: salud.nivelSalud,
    // Alias para el mutador y los lectores persistidos de la versión 1.
    estado: salud.nivelSalud,
    proyectos: salud.proyectos.map((proyecto) => ({
      proyectoId: proyecto.proyectoId,
      puntaje: proyecto.puntaje,
      nivelSalud: proyecto.nivelSalud,
      estado: proyecto.nivelSalud,
      factorPrincipal: proyecto.principal?.id ?? null,
    })),
    gobernanza: {
      completos: gobernanza.completos,
      porFormalizar: gobernanza.porFormalizar,
      conBrechas: gobernanza.conBrechas,
      funcionesFaltantes: gobernanza.funcionesFaltantes,
    },
    capacidad: { ...salud.planCapacidad },
  };
}

function cortesValidos(data) {
  return (data.cortesSalud ?? []).filter((corte) =>
    fechaValida(corte?.fecha)
    && Number.isFinite(corte?.puntaje)
    && corte.puntaje >= 0
    && corte.puntaje <= 100
    && Array.isArray(corte.proyectos)
    && nivelSaludDe(corte))
    .map(normalizarCorte)
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
}

export function analizarTendenciaSalud(data, saludActual, fecha) {
  const historicos = cortesValidos(data).filter((corte) => corte.fecha <= fecha);
  const ultimo = historicos.at(-1) ?? null;
  const actuales = saludActual.proyectos.map((proyecto) => ({
    proyectoId: proyecto.proyectoId,
    puntaje: proyecto.puntaje,
    nivelSalud: nivelSaludDe(proyecto),
    estado: nivelSaludDe(proyecto),
  }));
  const nivelSaludActual = nivelSaludDe(saludActual);
  const actual = {
    fecha,
    puntaje: saludActual.puntaje,
    nivelSalud: nivelSaludActual,
    estado: nivelSaludActual,
    proyectos: actuales,
  };
  const serie = [...historicos.filter((corte) => corte.fecha !== fecha), actual].slice(-8);
  const anteriorPorProyecto = new Map((ultimo?.proyectos ?? []).map((proyecto) => [proyecto.proyectoId, proyecto.puntaje]));
  const cambiosProyecto = actuales
    .filter((proyecto) => anteriorPorProyecto.has(proyecto.proyectoId))
    .map((proyecto) => ({
      ...proyecto,
      anterior: anteriorPorProyecto.get(proyecto.proyectoId),
      delta: proyecto.puntaje - anteriorPorProyecto.get(proyecto.proyectoId),
    }))
    .filter((proyecto) => proyecto.delta !== 0)
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta) || a.proyectoId.localeCompare(b.proyectoId));
  const delta = ultimo ? saludActual.puntaje - ultimo.puntaje : null;
  return {
    ultimo,
    delta,
    direccion: delta == null || delta === 0 ? 'estable' : delta > 0 ? 'mejora' : 'deterioro',
    serie,
    cambiosProyecto,
    corteHoy: historicos.some((corte) => corte.fecha === fecha),
  };
}
