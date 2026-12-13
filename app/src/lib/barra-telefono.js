// Navegación del teléfono tipo Drive (dueño, 13 dic 2026): abajo, una sola
// cápsula de vidrio con los grupos del riel como pestañas (Hoy, Proyectos,
// Notas, Calendario y Equipo) y una burbuja que viaja a la activa, como la
// barra de Apple Music; arriba, el buscador con el botón del panel lateral,
// que lista las secciones de cada grupo. Contrato puro, sin React.

// Más de cinco no caben a 390 px con nombre legible.
export const MAXIMO_PESTANAS = 5;

// Pestañas de la barra de abajo a partir de los grupos del riel (los mismos
// objetos que arma App: id, titulo, corto, path, conAviso).
export function pestanasDeBarra(grupos = [], grupoActivoId = null, aviso = null) {
  return grupos
    .filter((g) => g && g.path)
    .slice(0, MAXIMO_PESTANAS)
    .map((g) => ({
      id: g.id,
      titulo: g.corto ?? g.titulo,
      to: g.path,
      activo: g.id === grupoActivoId,
      aviso: g.conAviso && aviso?.total > 0 ? aviso : null,
    }));
}

// Secciones del panel lateral: cada grupo con sus lugares, sin los modos que
// viven como pestaña de otra vista ni los que piden un proyecto sin haberlo.
export function seccionesDelPanel(grupos = [], seccionActivaId = null) {
  return grupos
    .map((g) => ({
      id: g.id,
      titulo: g.titulo,
      items: (g.secciones ?? [])
        .filter((s) => s.to && !s.soloPestana)
        .map((s) => ({ id: s.id, titulo: s.titulo, to: s.to, deProyecto: Boolean(s.deProyecto), activo: s.id === seccionActivaId })),
    }))
    .filter((g) => g.items.length > 0);
}

// Ruta de «Escribir nota»: la misma que usa la paleta (⌘K).
export const RUTA_ESCRIBIR_NOTA = '/gestion-area/bitacora?modo=diario&escribir=1';
