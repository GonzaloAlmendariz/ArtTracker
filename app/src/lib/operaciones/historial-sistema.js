// Historial aparte para lo que la app anota sola en la bitácora.
//
// La importación del cronograma («Se actualizó el cronograma desde…») y el
// registro de funciones del equipo («Funciones del proyecto asignadas…») se
// guardan como notas de tipo «decisión» y llenan la bitácora de cosas que
// nadie escribió. Aquí se pasan a `historialSistema` (una colección aparte,
// que la bitácora no muestra) sin borrar nada, y se pueden devolver.
const lista = (v) => (Array.isArray(v) ? v : []);

// Por qué una entrada es automática (o null si la escribió una persona).
export function origenAutomatico(entrada) {
  if (!entrada || typeof entrada !== 'object') return null;
  if (entrada.importSource?.importId) return 'cronograma';
  if (entrada.origenGobernanza) return 'funciones';
  const texto = String(entrada.texto ?? '');
  if (/^Se (?:creó|actualizó|reemplazó) el cronograma desde [«"]/.test(texto) || /^Se revirtió la importación de cronograma [«"]/.test(texto)) return 'cronograma';
  if (/^Funciones del proyecto (?:asignadas|actualizadas)\./.test(texto)) return 'funciones';
  return null;
}

export const ETIQUETA_ORIGEN = { cronograma: 'importación del cronograma', funciones: 'funciones del equipo' };

// Qué se movería: entradas automáticas de la bitácora (de un proyecto, o de
// todos), contadas por origen.
export function automaticasEnBitacora(datos, { proyectoId = null } = {}) {
  const items = lista(datos.bitacora)
    .filter((e) => !proyectoId || e.proyectoId === proyectoId)
    .map((e) => ({ entrada: e, origen: origenAutomatico(e) }))
    .filter((x) => x.origen);
  const porOrigen = {};
  for (const x of items) porOrigen[x.origen] = (porOrigen[x.origen] ?? 0) + 1;
  return { total: items.length, porOrigen, ids: items.map((x) => x.entrada.id) };
}

// separar: bitácora → historialSistema. devolver: al revés. Pura.
export const separarAutomaticas = ({ proyectoId = null, ahora } = {}) => (d) => {
  const { ids } = automaticasEnBitacora(d, { proyectoId });
  if (!ids.length) return d;
  const mover = new Set(ids);
  return {
    ...d,
    bitacora: lista(d.bitacora).filter((e) => !mover.has(e.id)),
    historialSistema: [
      ...lista(d.historialSistema),
      ...lista(d.bitacora).filter((e) => mover.has(e.id)).map((e) => ({ ...e, separadaEn: ahora ?? null })),
    ],
  };
};

// `ids`: devolver solo esas (deshacer una separación sin tocar lo que ya
// estaba en el historial ni lo que se escribió después).
export const devolverAutomaticas = ({ proyectoId = null, ids: soloIds = null } = {}) => (d) => {
  const solo = soloIds ? new Set(soloIds) : null;
  const vuelven = lista(d.historialSistema)
    .filter((e) => !proyectoId || e.proyectoId === proyectoId)
    .filter((e) => !solo || (solo.has(e.id) && !lista(d.bitacora).some((b) => b.id === e.id)));
  if (!vuelven.length) return d;
  const ids = new Set(vuelven.map((e) => e.id));
  return {
    ...d,
    bitacora: [...lista(d.bitacora), ...vuelven.map(({ separadaEn: _s, ...e }) => e)],
    historialSistema: lista(d.historialSistema).filter((e) => !ids.has(e.id)),
  };
};
