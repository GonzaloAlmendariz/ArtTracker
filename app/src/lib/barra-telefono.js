// Navegación del teléfono tipo Drive (dueño, 13 dic 2026): abajo, una sola
// cápsula de vidrio con los grupos del riel como pestañas (Hoy, Proyectos,
// Notas, Calendario y Equipo) y una burbuja que viaja a la activa, como la
// barra de Apple Music; arriba, el buscador con el botón del panel lateral,
// que lleva lo que no tiene otro camino. Contrato puro, sin React.
import { proyectoOperativo } from './project-lifecycle.js';
import { avisoDeGrupo } from './chat.js';
import { esFrente } from './frentes.js';

// Más de cinco no caben a 390 px con nombre legible.
export const MAXIMO_PESTANAS = 5;

// Pestañas de la barra de abajo a partir de los grupos del riel (los mismos
// objetos que arma App: id, titulo, corto, path, conAviso).
export function pestanasDeBarra(grupos = [], grupoActivoId = null, aviso = null, noLeidosChat = 0) {
  return grupos
    .filter((g) => g && g.path)
    .slice(0, MAXIMO_PESTANAS)
    .map((g) => ({
      id: g.id,
      titulo: g.corto ?? g.titulo,
      to: g.path,
      activo: g.id === grupoActivoId,
      aviso: avisoDeGrupo(g, { urgentes: aviso, noLeidosChat }),
    }));
}

// Los grupos que no caben abajo (hoy Equipo, desde que Chat tiene su pestaña)
// van en el panel: sin esto, en el teléfono solo se llegaba a ellos buscando.
export function gruposFueraDeBarra(grupos = [], grupoActivoId = null) {
  return grupos
    .filter((g) => g && g.path)
    .slice(MAXIMO_PESTANAS)
    .map((g) => ({ id: g.id, titulo: g.titulo, to: g.path, activo: g.id === grupoActivoId }));
}

// Panel lateral (dueño, 13 dic 2026): no repite nada. Los cinco grupos ya
// están abajo y sus secciones, arriba como pestañas; el panel lleva solo lo
// que en el teléfono no tiene otro camino, como el cajón de FlowTracker: los
// proyectos para saltar de uno a otro (lo que en escritorio lista la C) y las
// herramientas del menú «Más» del riel.

// Proyectos del panel y de la C: los fijados y, después, los activos más
// recientes, con un tope (el resto está en «Todos los proyectos»). El
// abierto siempre está, y los que tienen algo vencido (`conAtraso`) toman el
// lugar de los menos recientes. `masProyectos`: cuántos activos quedaron fuera.
export const TOPE_PROYECTOS = 6;
export function proyectosDelPanel(objeto = {}) {
  const todos = objeto.proyectos ?? [];
  const idsFijados = (objeto.fijados ?? []).filter((id) => todos.some((p) => p.id === id));
  const fijados = idsFijados.map((id) => todos.find((p) => p.id === id));
  const recientes = (objeto.recientes ?? []).map((r) => (typeof r === 'string' ? r : r?.id));
  const orden = (p) => { const i = recientes.indexOf(p.id); return i < 0 ? recientes.length : i; };
  const resto = todos.filter((p) => proyectoOperativo(p) && !idsFijados.includes(p.id) && !esFrente(p))
    .sort((a, b) => orden(a) - orden(b) || String(a.nombre).localeCompare(String(b.nombre), 'es'));
  const lugares = Math.max(0, TOPE_PROYECTOS - fijados.length);
  const conAtraso = resto.filter((p) => objeto.conAtraso?.has(p.id)).slice(0, lugares);
  const recientesAlDia = resto.filter((p) => !conAtraso.includes(p)).slice(0, lugares - conAtraso.length);
  let activos = resto.filter((p) => conAtraso.includes(p) || recientesAlDia.includes(p));
  const abierto = objeto.proyecto;
  if (abierto && !esFrente(abierto) && !idsFijados.includes(abierto.id) && !activos.some((p) => p.id === abierto.id)) {
    activos = [abierto, ...activos].slice(0, Math.max(1, TOPE_PROYECTOS - fijados.length));
  }
  // Frentes internos (16 dic 2026): pocos y de todo el año, van aparte y
  // completos, por nombre, después de los proyectos con cliente.
  const frentes = todos.filter((p) => esFrente(p) && proyectoOperativo(p) && !idsFijados.includes(p.id))
    .sort((a, b) => String(a.nombre).localeCompare(String(b.nombre), 'es'));
  const visibles = [...idsFijados, ...activos.map((p) => p.id)];
  const masProyectos = resto.filter((p) => !visibles.includes(p.id)).length;
  return { fijados, activos, frentes, masProyectos };
}

// Con un proyecto abierto, la lista se parte en dos (Gonzalo eligió la opción A
// el 22 dic 2026): arriba el abierto y, bajo «Cambiar a», los demás. El que se
// acaba de dejar queda primero, así ir y volver entre dos proyectos es siempre
// el mismo lugar; el resto conserva su orden (recientes, fijados, activos y
// trabajo interno). Sin proyecto abierto, `abierto` es null y valen los grupos.
export function cambiarDeProyecto(objeto = {}) {
  const { fijados, activos, frentes } = proyectosDelPanel(objeto);
  const abierto = objeto.proyecto ?? null;
  const lista = [...fijados, ...activos, ...frentes];
  if (!abierto) return { abierto: null, otros: lista };
  const recientes = (objeto.recientes ?? []).map((r) => (typeof r === 'string' ? r : r?.id));
  const lugar = (p) => { const i = recientes.indexOf(p.id); return i < 0 ? recientes.length : i; };
  return {
    abierto,
    otros: lista.filter((p) => p.id !== abierto.id).sort((a, b) => lugar(a) - lugar(b)),
  };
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
export const RUTA_ESCRIBIR_NOTA = '/gestion-area/bitacora?modo=escribir';

// Panel más completo (dueño, 13 dic 2026: «el panel lateral puede tener más
// elementos»). Como el cajón de FlowTracker: arriba dos cifras que se leen
// de un vistazo, cada proyecto con una línea de detalle (su código y cuánto
// falta para su entrega) y un atajo para escribir una nota. Sigue sin
// repetir la barra de abajo ni las pestañas de arriba.
const DIA_MS = 24 * 60 * 60 * 1000;
const diasEntre = (desde, hasta) => {
  const a = Date.parse(`${String(desde).slice(0, 10)}T00:00:00Z`);
  const b = Date.parse(`${String(hasta).slice(0, 10)}T00:00:00Z`);
  return Number.isFinite(a) && Number.isFinite(b) ? Math.round((b - a) / DIA_MS) : null;
};

export function plazoDeProyecto(deadline, hoy) {
  if (!deadline || !hoy) return null;
  const dias = diasEntre(hoy, deadline);
  if (dias === null) return null;
  if (dias < 0) return dias === -1 ? 'fecha final vencida ayer' : `fecha final vencida hace ${-dias} días`;
  if (dias === 0) return 'fecha final hoy';
  if (dias === 1) return 'fecha final mañana';
  return `fecha final en ${dias} días`;
}

export function detalleDeProyecto(proyecto, hoy) {
  if (!proyecto) return null;
  if (esFrente(proyecto)) return 'Trabajo interno';
  const partes = [proyecto.codigo, plazoDeProyecto(proyecto.deadline, hoy)].filter(Boolean);
  return partes.length ? partes.join(', ') : null;
}

// Cifras de la cabeza del panel: proyectos en curso y esperas abiertas.
export function cifrasDelPanel({ proyectos = [], esperas = 0 } = {}) {
  const activos = proyectos.filter((p) => proyectoOperativo(p) && !esFrente(p)).length;
  return [
    { id: 'activos', valor: activos, texto: activos === 1 ? 'proyecto activo' : 'proyectos activos' },
    { id: 'esperas', valor: esperas, texto: esperas === 1 ? 'espera abierta' : 'esperas abiertas' },
  ];
}

// Atajos del panel: lo rápido que se hace desde el teléfono sin buscar dónde.
export function atajosDelPanel({ soloLectura = false } = {}) {
  return soloLectura ? [] : [
    { id: 'nota', titulo: 'Escribir nota', detalle: 'Queda en la bitácora', to: RUTA_ESCRIBIR_NOTA },
  ];
}
