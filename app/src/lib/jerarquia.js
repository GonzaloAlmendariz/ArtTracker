// Jerarquía del equipo (U33, pedido del dueño 2026-09-26): quién es jefe(a)
// de quién. Cada grupo puede tener quien lo dirige y cada persona puede
// reportar a alguien. La jefatura directa de una persona es la suya propia
// (`jefeId`) o, si no la tiene, la de su grupo. Seguir la cadena da la
// jefatura indirecta: la jefa de proyectos dirige al analista, el analista
// dirige el equipo cuantitativo, así que la jefa es jefa indirecta del
// equipo cuantitativo. Lectura pura; los mutadores validan que no haya ciclos.
const lista = (valor) => (Array.isArray(valor) ? valor : []);
const activos = (data) => lista(data?.responsables).filter((persona) => persona?.id && persona.estado !== 'retirado');

export function jefeDirecto(data, personaId) {
  const personas = new Map(activos(data).map((persona) => [persona.id, persona]));
  const persona = personas.get(personaId);
  if (!persona) return null;
  if (persona.jefeId && persona.jefeId !== personaId && personas.has(persona.jefeId)) return persona.jefeId;
  const grupo = lista(data?.gruposEquipo).find((item) => item.id === persona.grupoId);
  if (grupo?.jefeId && grupo.jefeId !== personaId && personas.has(grupo.jefeId)) return grupo.jefeId;
  return null;
}

// Jefaturas hacia arriba, de la directa a la más alta. Corta si hay un ciclo.
export function cadenaDeMando(data, personaId) {
  const cadena = [];
  const vistos = new Set([personaId]);
  let actual = jefeDirecto(data, personaId);
  while (actual && !vistos.has(actual)) {
    cadena.push(actual);
    vistos.add(actual);
    actual = jefeDirecto(data, actual);
  }
  return cadena;
}

export const hayCiclo = (data) => activos(data).some((persona) => {
  const vistos = new Set([persona.id]);
  let actual = jefeDirecto(data, persona.id);
  while (actual) {
    if (vistos.has(actual)) return true;
    vistos.add(actual);
    actual = jefeDirecto(data, actual);
  }
  return false;
});

export const directos = (data, jefeId) => activos(data)
  .filter((persona) => jefeDirecto(data, persona.id) === jefeId)
  .map((persona) => persona.id);

// Todas las personas a cargo, directas e indirectas.
export function aCargoDe(data, jefeId) {
  const salida = new Set();
  const pendientes = [jefeId];
  while (pendientes.length) {
    const actual = pendientes.shift();
    for (const id of directos(data, actual)) {
      if (id === jefeId || salida.has(id)) continue;
      salida.add(id);
      pendientes.push(id);
    }
  }
  return salida;
}

// ¿Puede `personaId` reportar a `jefeId` sin crear un ciclo?
export const puedeReportarA = (data, personaId, jefeId) => !jefeId
  || (jefeId !== personaId && !aCargoDe(data, personaId).has(jefeId));

// Árbol para la vista: raíces = personas sin jefatura. Cada nodo lleva los
// grupos que dirige (con sus integrantes que dependen de él por el grupo) y a
// quienes le reportan directamente fuera de esos grupos.
export function arbolEquipo(data) {
  const personas = activos(data);
  const grupos = lista(data?.gruposEquipo);
  const nodo = (persona, camino) => {
    const siguiente = new Set(camino).add(persona.id);
    const hijos = directos(data, persona.id).filter((id) => !siguiente.has(id));
    const dirigidos = grupos.filter((grupo) => grupo.jefeId === persona.id);
    const porGrupo = dirigidos.map((grupo) => ({
      grupo,
      integrantes: hijos
        .map((id) => personas.find((p) => p.id === id))
        .filter((p) => p.grupoId === grupo.id && !p.jefeId)
        .map((p) => nodo(p, siguiente)),
    }));
    const enGrupos = new Set(porGrupo.flatMap((g) => g.integrantes.map((n) => n.persona.id)));
    return {
      persona,
      grupos: porGrupo,
      reportes: hijos.filter((id) => !enGrupos.has(id)).map((id) => nodo(personas.find((p) => p.id === id), siguiente)),
    };
  };
  return personas.filter((persona) => !jefeDirecto(data, persona.id)).map((persona) => nodo(persona, new Set()));
}
