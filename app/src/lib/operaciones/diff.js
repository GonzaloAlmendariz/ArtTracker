// Diferencia entre dos estados de la cartera, legible por una persona y por un
// agente: qué se crea, qué cambia (campo por campo) y qué se elimina, por
// colección. Las sublistas del proyecto (fases, entregables, insumos) se
// tratan como colecciones propias con su `proyectoId`.

const COLECCIONES = ['proyectos', 'macros', 'micros', 'bitacora', 'eventos', 'responsables', 'feriados', 'periodos', 'lecciones', 'oportunidades', 'reportesDia', 'respuestasSemana', 'cierresDia', 'tareasFijas', 'disponibilidades', 'gruposEquipo', 'historialSistema', 'propuestas'];
export const SUBLISTAS = ['etapas', 'entregables', 'insumos', 'riesgos', 'controles', 'controlHistorial', 'cronogramaImportaciones', 'campoRegistros'];
// Registro que el dominio lleva solo; no se muestra como cambio de campo.
const CAMPOS_DE_REGISTRO = new Set(['historial', 'transiciones', 'cambiosFecha']);

const igual = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);
const clave = (item, i) => (item && typeof item === 'object' && item.id != null ? String(item.id) : item?.fecha ?? `#${i}`);
const etiqueta = (item) => item?.nombre ?? item?.titulo ?? (typeof item?.texto === 'string' ? item.texto.slice(0, 80) : undefined) ?? item?.fecha ?? null;

function compararCampos(antes, despues, omitir = new Set()) {
  const campos = [];
  const nombres = new Set([...Object.keys(antes ?? {}), ...Object.keys(despues ?? {})]);
  for (const campo of nombres) {
    if (omitir.has(campo) || CAMPOS_DE_REGISTRO.has(campo)) continue;
    if (!igual(antes?.[campo], despues?.[campo])) campos.push({ campo, antes: antes?.[campo] ?? null, despues: despues?.[campo] ?? null });
  }
  return campos;
}

function compararLista(antes = [], despues = [], extra = {}, omitir) {
  const previos = new Map((Array.isArray(antes) ? antes : []).map((item, i) => [clave(item, i), item]));
  const nuevos = new Map((Array.isArray(despues) ? despues : []).map((item, i) => [clave(item, i), item]));
  const creados = [];
  const modificados = [];
  const eliminados = [];
  for (const [id, item] of nuevos) {
    const previo = previos.get(id);
    if (!previo) { creados.push({ id, nombre: etiqueta(item), ...extra, valor: item }); continue; }
    if (previo === item) continue;
    const campos = compararCampos(previo, item, omitir);
    const soloRegistro = !campos.length && !igual(previo, item);
    if (campos.length || soloRegistro) modificados.push({ id, nombre: etiqueta(item) ?? etiqueta(previo), ...extra, campos });
  }
  for (const [id, item] of previos) {
    if (!nuevos.has(id)) eliminados.push({ id, nombre: etiqueta(item), ...extra });
  }
  return { creados, modificados, eliminados };
}

const vacio = (c) => !c.creados.length && !c.modificados.length && !c.eliminados.length;

function sumar(destino, nombre, parte) {
  if (vacio(parte)) return;
  const actual = destino[nombre] ?? { creados: [], modificados: [], eliminados: [] };
  destino[nombre] = {
    creados: [...actual.creados, ...parte.creados],
    modificados: [...actual.modificados, ...parte.modificados],
    eliminados: [...actual.eliminados, ...parte.eliminados],
  };
}

export function diferencia(antes, despues) {
  const colecciones = {};
  const otros = [];
  if (antes === despues) return { colecciones, otros, vacio: true };
  const sublistas = new Set(SUBLISTAS);
  for (const nombre of COLECCIONES) {
    if (antes?.[nombre] === despues?.[nombre]) continue;
    sumar(colecciones, nombre, compararLista(antes?.[nombre], despues?.[nombre], {}, nombre === 'proyectos' ? sublistas : undefined));
  }
  // Sublistas de cada proyecto.
  if (antes?.proyectos !== despues?.proyectos) {
    const previos = new Map((antes?.proyectos ?? []).map((p) => [p.id, p]));
    for (const proyecto of despues?.proyectos ?? []) {
      const previo = previos.get(proyecto.id);
      for (const sub of SUBLISTAS) {
        if (previo?.[sub] === proyecto[sub]) continue;
        sumar(colecciones, sub, compararLista(previo?.[sub], proyecto[sub], { proyectoId: proyecto.id }));
      }
    }
    // Un proyecto eliminado se lleva sus sublistas; ya figura en proyectos.
    if (colecciones.proyectos?.modificados) {
      colecciones.proyectos.modificados = colecciones.proyectos.modificados.filter((m) => m.campos.length);
      if (vacio(colecciones.proyectos)) delete colecciones.proyectos;
    }
  }
  for (const campo of new Set([...Object.keys(antes ?? {}), ...Object.keys(despues ?? {})])) {
    if (COLECCIONES.includes(campo)) continue;
    if (!igual(antes?.[campo], despues?.[campo])) otros.push(campo);
  }
  return { colecciones, otros, vacio: !Object.keys(colecciones).length && !otros.length };
}

const NOMBRE_COLECCION = {
  proyectos: ['proyecto', 'proyectos'], macros: ['macro', 'macros'], micros: ['micro', 'micros'],
  bitacora: ['nota', 'notas'], eventos: ['evento', 'eventos'], entregables: ['entregable', 'entregables'],
  insumos: ['insumo', 'insumos'], etapas: ['fase', 'fases'],
  campoRegistros: ['registro de campo', 'registros de campo'],
};
const nombreDe = (coleccion) => NOMBRE_COLECCION[coleccion]?.[0] ?? coleccion;
const valorLegible = (v) => (v == null || v === '' ? '—' : typeof v === 'object' ? JSON.stringify(v) : String(v));

// Líneas en lenguaje claro para la vista previa («esto voy a hacer»).
export function lineasDeCambios(diff) {
  const lineas = [];
  for (const [coleccion, cambios] of Object.entries(diff?.colecciones ?? {})) {
    const nombre = nombreDe(coleccion);
    for (const item of cambios.creados) lineas.push(`Crea ${nombre} "${item.nombre ?? item.id}"`);
    for (const item of cambios.modificados) {
      const detalle = item.campos.map((c) => `${c.campo}: ${valorLegible(c.antes)} → ${valorLegible(c.despues)}`).join('; ');
      lineas.push(`Cambia ${nombre} "${item.nombre ?? item.id}"${detalle ? ` (${detalle})` : ''}`);
    }
    for (const item of cambios.eliminados) lineas.push(`Elimina ${nombre} "${item.nombre ?? item.id}"`);
  }
  return lineas;
}

// Lo creado, para devolver ids a quien llamó (los mutadores no los devuelven).
export function creadosDe(diff) {
  return Object.entries(diff?.colecciones ?? {}).flatMap(([coleccion, cambios]) =>
    cambios.creados.map((item) => {
      const proyectoId = item.proyectoId ?? item.valor?.proyectoId ?? null;
      return { coleccion, id: item.id, ...(proyectoId ? { proyectoId } : {}) };
    }));
}
