// Frentes internos (dueño, 16 dic 2026): el trabajo del área que no sigue la
// lógica de un proyecto con cliente (capacitaciones, herramientas propias,
// procesos, gestión del área). Un frente es un proyecto con
// `naturaleza: 'frente'`: usa el mismo plan, calendario, reporte del día y
// carga, pero no tiene cliente, fecha final, etapa del estudio ni cierre
// formal. Sus macros son iniciativas y sus micros, los pasos o sesiones.
// Contrato puro, sin React.

export const NATURALEZA_FRENTE = 'frente';

export function esFrente(proyecto) {
  return proyecto?.naturaleza === NATURALEZA_FRENTE;
}

export function proyectosConCliente(proyectos) {
  return (Array.isArray(proyectos) ? proyectos : []).filter((p) => p && !esFrente(p));
}

export function frentesInternos(proyectos) {
  return (Array.isArray(proyectos) ? proyectos : []).filter(esFrente);
}

// Secciones del proyecto que no aplican a un frente: no hay estudio con
// etapas, ni funciones del estudio, ni presupuesto con cliente, ni cierre
// formal.
export const SECCIONES_SIN_FRENTE = Object.freeze(['fase-estudio', 'roles', 'presupuesto', 'cierre']);

export function seccionAplica(proyecto, seccionId) {
  return !(esFrente(proyecto) && SECCIONES_SIN_FRENTE.includes(seccionId));
}

// Campos con los que nace un frente: sin cliente ni fecha final, ya en
// marcha (no hay aprobación de un cliente que esperar) y con cronograma
// flexible (sus fechas no son un compromiso con nadie de fuera).
export function camposDeFrente() {
  return {
    naturaleza: NATURALEZA_FRENTE,
    cliente: '',
    deadline: null,
    estado: 'ejecucion',
    tipoProyecto: 'interno',
    tipoCronograma: 'flexible',
    categoriaId: null,
  };
}

// Iniciativas de un frente (sus macros) con su avance contado en pasos.
// El producto se anota al terminar una iniciativa.
export function iniciativasDeFrente(data, frenteId) {
  const macros = (data?.macros ?? []).filter((m) => m.proyectoId === frenteId);
  const micros = data?.micros ?? [];
  return macros.map((m) => {
    const pasos = micros.filter((mi) => mi.macroId === m.id);
    const hechos = pasos.filter((mi) => mi.estado === 'hecha').length;
    return {
      id: m.id,
      nombre: m.nombre,
      estado: m.estado ?? 'pendiente',
      pasos: pasos.length,
      hechos,
      producto: String(m.producto ?? '').trim(),
    };
  });
}

export function resumenDeFrente(data, frenteId) {
  const iniciativas = iniciativasDeFrente(data, frenteId);
  const enCurso = iniciativas.filter((i) => i.estado !== 'hecha').length;
  const terminadas = iniciativas.length - enCurso;
  return { total: iniciativas.length, enCurso, terminadas };
}

export function textoResumenFrente({ enCurso, terminadas }) {
  const partes = [];
  if (enCurso) partes.push(enCurso === 1 ? '1 iniciativa en curso' : `${enCurso} iniciativas en curso`);
  if (terminadas) partes.push(terminadas === 1 ? '1 terminada' : `${terminadas} terminadas`);
  return partes.length ? partes.join(' · ') : 'Sin iniciativas todavía';
}
