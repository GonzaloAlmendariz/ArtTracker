// Redacción del snapshot para el visor web público. Lógica pura reutilizada por
// el script CLI (scripts/publicar-web.mjs) y por el botón "Actualizar
// publicación" de la app. El Gantt solo lee fases/macros/micros/entregables +
// responsables; el resto no debe salir a un sitio público.

// Campos de proyecto que NUNCA se publican: internos, sensibles o ajenos al
// gráfico. (Los nombres de cliente SÍ se conservan por decisión del usuario.)
export const CAMPOS_PROYECTO_FUERA = [
  'presupuesto', 'desempeno', 'controles', 'controlHistorial', 'riesgos',
  'propuesta', 'driveUrl', 'cronogramaUrl', 'gestionProyecto', 'insumos',
];

export function redactarSnapshot(data = {}) {
  const responsables = (data.responsables ?? []).map((r) => ({
    id: r.id, nombre: r.nombre, iniciales: r.iniciales, grupoId: r.grupoId ?? null,
  }));
  const proyectos = (data.proyectos ?? []).map((p) => {
    const limpio = { ...p };
    for (const campo of CAMPOS_PROYECTO_FUERA) delete limpio[campo];
    return limpio;
  });
  return {
    version: data.version,
    proyectos,
    macros: data.macros ?? [],
    micros: data.micros ?? [],
    responsables,
    gruposEquipo: data.gruposEquipo ?? [],
    feriados: data.feriados ?? [],
    catalogos: data.catalogos ?? undefined,
    // Se descartan por completo: bitacora, eventos, oportunidades.
  };
}
