// Navegación del teléfono tipo Drive (dueño, 13 dic 2026): abajo, una sola
// cápsula de vidrio con los grupos del riel como pestañas (Hoy, Proyectos,
// Notas, Calendario y Equipo) y una burbuja que viaja a la activa, como la
// barra de Apple Music; arriba, el buscador con el botón del panel lateral,
// que lleva lo que no tiene otro camino. Contrato puro, sin React.
import { proyectoOperativo } from './project-lifecycle.js';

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

// Panel lateral (dueño, 13 dic 2026): no repite nada. Los cinco grupos ya
// están abajo y sus secciones, arriba como pestañas; el panel lleva solo lo
// que en el teléfono no tiene otro camino, como el cajón de FlowTracker: los
// proyectos para saltar de uno a otro (lo que en escritorio lista la C) y las
// herramientas del menú «Más» del riel.

// Proyectos del panel y de la C: los fijados y, después, los activos más
// recientes, con un tope (el resto está en «Todos los proyectos»). El
// abierto siempre está.
export const TOPE_PROYECTOS = 6;
export function proyectosDelPanel(objeto = {}) {
  const todos = objeto.proyectos ?? [];
  const idsFijados = (objeto.fijados ?? []).filter((id) => todos.some((p) => p.id === id));
  const fijados = idsFijados.map((id) => todos.find((p) => p.id === id));
  const recientes = (objeto.recientes ?? []).map((r) => (typeof r === 'string' ? r : r?.id));
  const orden = (p) => { const i = recientes.indexOf(p.id); return i < 0 ? recientes.length : i; };
  const resto = todos.filter((p) => proyectoOperativo(p) && !idsFijados.includes(p.id))
    .sort((a, b) => orden(a) - orden(b) || String(a.nombre).localeCompare(String(b.nombre), 'es'));
  let activos = resto.slice(0, Math.max(0, TOPE_PROYECTOS - fijados.length));
  const abierto = objeto.proyecto;
  if (abierto && !idsFijados.includes(abierto.id) && !activos.some((p) => p.id === abierto.id)) {
    activos = [abierto, ...activos].slice(0, Math.max(1, TOPE_PROYECTOS - fijados.length));
  }
  return { fijados, activos };
}

// Herramientas del panel: lo del menú «Más» del riel que sirve para
// consultar en el teléfono. Ajustes no va (tiene su botón arriba). Importar,
// exportar, recuperar copias y los atajos de teclado se quedan en el iPad y
// el computador: en el iPhone el toque es delicado (dueño, 13 dic 2026).
// Catálogos tampoco: cambiar una categoría o un estado toca todos los
// proyectos, así que vive dentro de Ajustes y solo en iPad y PC (dueño, 13 dic:
// «no debería ser tan fácil modificar esto»).
export function herramientasDelPanel({ conPersonas = false } = {}) {
  return [
    conPersonas && { id: 'personas', titulo: 'Personas del equipo' },
  ].filter(Boolean);
}

// Ruta de «Escribir nota»: la misma que usa la paleta (⌘K).
export const RUTA_ESCRIBIR_NOTA = '/gestion-area/bitacora?modo=diario&escribir=1';
