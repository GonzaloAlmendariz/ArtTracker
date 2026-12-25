// La carga del equipo semana por semana, lista para dibujar (23 dic 2026): lo
// que suma cada proyecto, cuánto pasa de la capacidad, cuántas personas
// tienen espacio y quién va pasado de la suya. Lectura pura, sin React.
const redondo = (n) => Math.round(n * 10) / 10;

// Lo que suma cada proyecto, del que más ocupa al que menos.
export const partesDe = (porProyecto, proyectos) => proyectos
  .filter((p) => porProyecto?.get(p.id) > 0)
  .map((p) => ({ proyecto: p, dias: redondo(porProyecto.get(p.id)) }));

// Una fila por persona y una celda por semana, con las mismas partes.
export function filasDeCarga({ semanas, matriz, responsables, proyectos, capacidadDe }) {
  return responsables.map((persona) => ({
    persona,
    celdas: semanas.map((semana) => {
      const celda = matriz.get(semana)?.get(persona.id);
      const dias = redondo(celda?.dias ?? 0);
      const capacidad = capacidadDe(persona.id, semana);
      return { semana, dias, capacidad, deMas: Math.max(0, redondo(dias - capacidad)), partes: partesDe(celda?.porProyecto, proyectos) };
    }),
  }));
}

// Quien va más pasado primero, y quien tiene más espacio al final. Se pide con
// un botón: el orden de siempre es donde cada quien se encuentra.
export function porCarga(filas, medidaDe) {
  const orden = new Map(filas.map((f) => [f, medidaDe(f)]));
  return [...filas].sort((a, b) => orden.get(b) - orden.get(a));
}
export const medidaDeFila = ({ celdas }) => celdas.reduce((n, c) => n + c.deMas * 1000 + c.dias, 0);

// Cuántas semanas del final van sin nada para nadie: se dibujan angostas.
export function vaciasAlFinal(columnas) {
  const ultima = columnas.findLastIndex((c) => c.total > 0);
  return ultima < 0 ? 0 : columnas.length - 1 - ultima;
}

// Lo primero que conviene mirar: a quién le sobra más y en qué semana (la más
// cercana si hay empate). Si a nadie le sobra, quien más tiene esta semana.
export function celdaPorMirar(filas, semana = null) {
  const celdas = filas.flatMap((f) => f.celdas.map((c) => ({ personaId: f.persona.id, ...c })))
    .filter((c) => !semana || c.semana === semana)
    .sort((a, b) => a.semana.localeCompare(b.semana));
  const mayor = (de) => celdas.reduce((m, c) => (de(c) > de(m) ? c : m), celdas[0]);
  if (!celdas.length) return null;
  const elegida = celdas.some((c) => c.deMas > 0) ? mayor((c) => c.deMas) : mayor((c) => (c.semana === celdas[0].semana ? c.dias : -1));
  return { personaId: elegida.personaId, semana: elegida.semana };
}

export function semanasDeCarga({ semanas, matriz, responsables, proyectos, capacidad, capacidadDe, sinTerminarDe = () => 0, ordenDe = null }) {
  const porId = new Map(proyectos.map((p) => [p.id, p]));
  const sumaTotal = new Map();
  const columnas = semanas.map((semana) => {
    const porProyecto = new Map();
    const pasados = [];
    // El espacio se mira persona por persona: lo que a una le sobra no llena el
    // de otra. Con algo vencido sin terminar no se sabe si le queda.
    let conEspacio = 0;
    for (const persona of responsables) {
      const celda = matriz.get(semana)?.get(persona.id);
      const cabe = capacidadDe(persona.id, semana);
      if (cabe > (celda?.dias ?? 0) && !(semana === semanas[0] && sinTerminarDe(persona.id))) conEspacio += 1;
      if (!celda) continue;
      if (celda.dias > cabe) pasados.push(persona);
      for (const [id, dias] of celda.porProyecto) porProyecto.set(id, (porProyecto.get(id) ?? 0) + dias);
    }
    for (const [id, dias] of porProyecto) sumaTotal.set(id, (sumaTotal.get(id) ?? 0) + dias);
    const total = redondo([...porProyecto.values()].reduce((n, d) => n + d, 0));
    const cap = capacidad.get(semana);
    const efectiva = cap?.efectiva ?? 0;
    // La tolerancia del grupo decide si se marca; lo que sobra se cuenta entero.
    const deMas = total > (cap?.umbral ?? efectiva) ? redondo(total - efectiva) : 0;
    return { semana, total, capacidad: efectiva, deMas, conEspacio, pasados, porProyecto };
  });
  // El mismo orden en todas las semanas: el proyecto que más ocupa va abajo.
  // `ordenDe`: con una vista previa se conserva el de hoy.
  const orden = ordenDe ?? [...sumaTotal].sort((a, b) => b[1] - a[1]).map(([id]) => porId.get(id)).filter(Boolean);
  return {
    proyectos: orden,
    tope: Math.max(1, ...columnas.map((c) => Math.max(c.total, c.capacidad))),
    columnas: columnas.map(({ porProyecto, ...c }) => ({ ...c, partes: partesDe(porProyecto, orden) })),
  };
}
