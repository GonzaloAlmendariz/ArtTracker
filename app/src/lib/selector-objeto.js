// Selector de objeto (nivel 2 del contrato de interfaz): qué proyecto se está
// mirando. Lógica pura para que el orden, la búsqueda y los recientes se
// validen con Node sin montar React.
import { estadoCicloProyecto } from './project-lifecycle.js';

export const MAX_RECIENTES = 3;

// Orden de lectura del buscador: lo que está en marcha arriba y el histórico
// al final, como pide la guía (§8.1: selector de contexto en el sidebar).
const GRUPOS_POR_ESTADO = Object.freeze([
  Object.freeze({ id: 'ejecucion', label: 'En ejecución' }),
  Object.freeze({ id: 'planificacion', label: 'En planificación' }),
  Object.freeze({ id: 'iniciado', label: 'Iniciados' }),
  Object.freeze({ id: 'finalizado', label: 'Histórico' }),
]);

export function normalizarBusqueda(texto) {
  return String(texto ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

// Coincide por código, nombre o cliente; cada palabra de la consulta debe
// aparecer en alguno de esos campos («sat lima» encuentra SAT-2026 · Lima).
export function coincideConConsulta(proyecto, consulta) {
  const palabras = normalizarBusqueda(consulta).split(/\s+/).filter(Boolean);
  if (palabras.length === 0) return true;
  const campos = normalizarBusqueda([proyecto.codigo, proyecto.nombre, proyecto.cliente].filter(Boolean).join(' '));
  return palabras.every((palabra) => campos.includes(palabra));
}

// Mueve un id al frente de la lista de recientes, sin duplicados.
export function registrarReciente(recientes, id, max = MAX_RECIENTES + 2) {
  if (!id) return Array.isArray(recientes) ? recientes : [];
  const previos = (Array.isArray(recientes) ? recientes : []).filter((item) => item !== id);
  return [id, ...previos].slice(0, max);
}

// Grupos del listbox. Sin consulta, los recientes operativos encabezan la
// lista y no se repiten en su grupo de estado. Con consulta, solo se agrupa
// por estado para que la coincidencia se lea en su contexto.
// Los fijados (U23) van primero, siempre que no se esté buscando, y no se
// repiten en recientes ni en su grupo de estado.
export function gruposDelSelector(proyectos, { recientes = [], fijados = [], consulta = '' } = {}) {
  const lista = (Array.isArray(proyectos) ? proyectos : []).filter((proyecto) => coincideConConsulta(proyecto, consulta));
  const porId = new Map(lista.map((proyecto) => [proyecto.id, proyecto]));
  const buscando = normalizarBusqueda(consulta).length > 0;
  const idsFijados = buscando ? [] : fijados.filter((id) => porId.has(id));
  const conFijados = new Set(idsFijados);
  const idsRecientes = buscando
    ? []
    : recientes
      .filter((id) => !conFijados.has(id))
      .map((id) => porId.get(id))
      .filter((proyecto) => proyecto && estadoCicloProyecto(proyecto.estado).id !== 'finalizado')
      .slice(0, MAX_RECIENTES)
      .map((proyecto) => proyecto.id);
  const enRecientes = new Set([...idsRecientes, ...idsFijados]);

  const grupos = [];
  if (idsFijados.length) {
    grupos.push({ id: 'fijados', label: 'Fijados', proyectos: idsFijados.map((id) => porId.get(id)) });
  }
  if (idsRecientes.length) {
    grupos.push({ id: 'recientes', label: 'Recientes', proyectos: idsRecientes.map((id) => porId.get(id)) });
  }
  for (const grupo of GRUPOS_POR_ESTADO) {
    const proyectosDelGrupo = lista
      .filter((proyecto) => estadoCicloProyecto(proyecto.estado).id === grupo.id && !enRecientes.has(proyecto.id))
      .sort((a, b) => String(a.codigo ?? '').localeCompare(String(b.codigo ?? ''), 'es')
        || String(a.nombre ?? '').localeCompare(String(b.nombre ?? ''), 'es'));
    if (proyectosDelGrupo.length) grupos.push({ id: grupo.id, label: grupo.label, proyectos: proyectosDelGrupo });
  }
  return grupos;
}

// Lista plana en el orden visible: la usa el teclado (flechas, Inicio, Fin).
export function opcionesEnOrden(grupos) {
  return grupos.flatMap((grupo) => grupo.proyectos);
}
