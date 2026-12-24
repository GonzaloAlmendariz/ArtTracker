const lista = (valor) => (Array.isArray(valor) ? valor : []);
import { proyectoFinalizado } from './project-lifecycle.js';
import { compromisosDeEntrada } from './compromisos.js';
import { entregableCerrado, fechasDeEvento, hoyISO, responsablesDeActividad, responsablesDeEntregable } from './domain.js';

export const FILTRO_EQUIPO_TODOS = 'todos-los-equipos';
export const FILTRO_EQUIPO_SIN_GRUPO = 'sin-grupo';

const contieneResponsable = (valor, responsableId) => lista(valor).some((item) => {
  if (typeof item === 'string') return item === responsableId;
  if (!item || typeof item !== 'object') return false;
  return item.responsableId === responsableId
    || item.autorId === responsableId
    || item.seguimientoResponsableId === responsableId
    || item.desdeResponsableId === responsableId
    || item.hastaResponsableId === responsableId;
});

function proyectoUsaResponsable(proyecto, responsableId) {
  return contieneResponsable(proyecto?.responsableIds, responsableId)
    || contieneResponsable(proyecto?.asignaciones, responsableId)
    || contieneResponsable(proyecto?.controles, responsableId)
    || contieneResponsable(proyecto?.riesgos, responsableId)
    || contieneResponsable(proyecto?.entregables, responsableId)
    || contieneResponsable(proyecto?.controlHistorial, responsableId);
}

function eventoUsaResponsable(evento, responsableId) {
  const origen = evento?.origenComite ?? {};
  return contieneResponsable(evento?.responsableIds, responsableId)
    || contieneResponsable(origen.agenda, responsableId)
    || contieneResponsable(origen.confirmaciones, responsableId)
    || contieneResponsable(origen.resoluciones, responsableId)
    || contieneResponsable(origen.logisticaHistorial, responsableId);
}

// Una reunión que ya pasó no es trabajo por pasar a otra persona.
export const eventoPorVenir = (evento, hoy = hoyISO()) => !['cancelado', 'completado'].includes(evento?.estado)
  && (!evento?.fecha || evento.fecha >= hoy || (fechasDeEvento(evento).at(-1) ?? '') >= hoy);

const TERMINALES_OPORTUNIDAD = new Set(['ganada', 'no_continuar', 'no_ganada']);
const ABIERTOS_SEGUIMIENTO = new Set(['requiere_accion', 'en_seguimiento']);

// Compromisos mencionados dentro de una nota (`- [ ] … @[Ana](persona:r-1)`).
// No pasan por `seguimientoResponsableId`, así que la cuenta de bitácora no los
// ve: sin esto, alguien con compromisos abiertos figuraba como retirable.
function compromisosDeResponsable(data, responsableId, { cumplidos }) {
  return lista(data?.bitacora)
    .flatMap((entrada) => compromisosDeEntrada(entrada))
    .filter((compromiso) => compromiso.responsableIds.includes(responsableId)
      && compromiso.completada === cumplidos && (cumplidos || !compromiso.arrastrado)).length;
}

// Lo que esa persona trabaja o envía, también cuando lo comparte.
const entregasDe = (data, responsableId, cuenta) => lista(data?.proyectos).reduce((total, proyecto) => total
  + lista(proyecto?.entregables).filter((e) => e && cuenta(proyecto, e) && responsablesDeEntregable(e).includes(responsableId)).length, 0);

const resumir = ({ proyectos, actividades, entregas, agenda, oportunidades, bitacora, compromisos }) => {
  const total = proyectos + actividades + entregas + agenda + oportunidades + bitacora + compromisos;
  return { proyectos, actividades, entregas, agenda, oportunidades, bitacora, compromisos, total };
};

// Proyectos abiertos donde la persona trabaja hoy: tiene una función asignada
// o alguna macro o micro sin terminar (también compartida). Ordenados por
// cuántas actividades abiertas tiene en cada uno.
export function proyectosDeTrabajo(data, responsableId) {
  const abiertas = new Map();
  for (const item of [...lista(data?.macros), ...lista(data?.micros)]) {
    if (item.estado === 'hecha' || !responsablesDeActividad(item).includes(responsableId)) continue;
    abiertas.set(item.proyectoId, (abiertas.get(item.proyectoId) ?? 0) + 1);
  }
  return lista(data?.proyectos)
    .filter((proyecto) => !proyectoFinalizado(proyecto)
      && (abiertas.has(proyecto.id) || contieneResponsable(proyecto?.asignaciones, responsableId)))
    .map((proyecto) => ({ proyecto, actividades: abiertas.get(proyecto.id) ?? 0 }))
    .sort((a, b) => b.actividades - a.actividades || a.proyecto.nombre.localeCompare(b.proyecto.nombre, 'es'));
}

export function referenciasOperativasResponsable(data, responsableId) {
  const proyectosAbiertos = new Set(lista(data?.proyectos)
    .filter((proyecto) => !proyectoFinalizado(proyecto))
    .map((proyecto) => proyecto.id));
  const proyectos = lista(data?.proyectos).filter((proyecto) =>
    !proyectoFinalizado(proyecto)
    && contieneResponsable(proyecto?.asignaciones, responsableId)).length;
  const actividades = [...lista(data?.macros), ...lista(data?.micros)]
    .filter((item) => responsablesDeActividad(item).includes(responsableId)
      && item.estado !== 'hecha' && proyectosAbiertos.has(item.proyectoId)).length;
  const entregas = entregasDe(data, responsableId, (proyecto, e) => proyectosAbiertos.has(proyecto.id) && !entregableCerrado(e));
  const agenda = lista(data?.eventos).filter((evento) =>
    eventoPorVenir(evento) && eventoUsaResponsable(evento, responsableId)).length;
  const oportunidades = lista(data?.oportunidades).filter((item) =>
    item.responsableId === responsableId && !TERMINALES_OPORTUNIDAD.has(item.estado)).length;
  const bitacora = lista(data?.bitacora).filter((item) =>
    item.seguimientoResponsableId === responsableId
    && ABIERTOS_SEGUIMIENTO.has(item.seguimientoEstado ?? (item.tipo === 'dificultad' ? 'requiere_accion' : 'registrado'))
  ).length;
  const compromisos = compromisosDeResponsable(data, responsableId, { cumplidos: false });
  return resumir({ proyectos, actividades, entregas, agenda, oportunidades, bitacora, compromisos });
}

export function referenciasHistoricasResponsable(data, responsableId) {
  const proyectosAbiertos = new Set(lista(data?.proyectos)
    .filter((proyecto) => !proyectoFinalizado(proyecto))
    .map((proyecto) => proyecto.id));
  const proyectos = lista(data?.proyectos).filter((proyecto) =>
    proyectoUsaResponsable(proyecto, responsableId)
    && (proyectoFinalizado(proyecto) || !contieneResponsable(proyecto.asignaciones, responsableId))).length;
  const actividades = [...lista(data?.macros), ...lista(data?.micros)]
    .filter((item) => responsablesDeActividad(item).includes(responsableId)
      && (item.estado === 'hecha' || !proyectosAbiertos.has(item.proyectoId))).length;
  const entregas = entregasDe(data, responsableId, (proyecto, e) => !proyectosAbiertos.has(proyecto.id) || entregableCerrado(e));
  const agenda = lista(data?.eventos).filter((evento) =>
    !eventoPorVenir(evento) && eventoUsaResponsable(evento, responsableId)).length;
  const oportunidades = lista(data?.oportunidades).filter((item) =>
    item.responsableId === responsableId && TERMINALES_OPORTUNIDAD.has(item.estado)).length;
  const bitacora = lista(data?.bitacora).filter((item) =>
    item.autorId === responsableId
    || (item.seguimientoResponsableId === responsableId
      && !ABIERTOS_SEGUIMIENTO.has(item.seguimientoEstado ?? (item.tipo === 'dificultad' ? 'requiere_accion' : 'registrado')))
  ).length;
  // Un compromiso ya cumplido es memoria, no una obligación que bloquee.
  const compromisos = compromisosDeResponsable(data, responsableId, { cumplidos: true });
  return resumir({ proyectos, actividades, entregas, agenda, oportunidades, bitacora, compromisos });
}

export function referenciasResponsable(data, responsableId) {
  const operativas = referenciasOperativasResponsable(data, responsableId);
  const historicas = referenciasHistoricasResponsable(data, responsableId);
  return resumir({
    proyectos: operativas.proyectos + historicas.proyectos,
    actividades: operativas.actividades + historicas.actividades,
    entregas: operativas.entregas + historicas.entregas,
    agenda: operativas.agenda + historicas.agenda,
    oportunidades: operativas.oportunidades + historicas.oportunidades,
    bitacora: operativas.bitacora + historicas.bitacora,
    compromisos: operativas.compromisos + historicas.compromisos,
  });
}

export const responsablesActivos = (data) => lista(data?.responsables)
  .filter((responsable) => responsable?.estado !== 'retirado');

export function inicialesDe(nombre) {
  return String(nombre ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((palabra) => palabra[0]?.toUpperCase() ?? '')
    .join('');
}

// Iniciales que no repiten las de otra persona activa: «GA» para dos
// personas confunde en el cronograma y en el chat. Prueba primero las dos
// iniciales clásicas, luego nombre con dos letras («GO»), luego tres letras.
export function inicialesUnicas(nombre, responsables = [], exceptoId = null) {
  const base = inicialesDe(nombre);
  const usadas = new Set(lista(responsables)
    .filter((item) => item && item.id !== exceptoId && item.estado !== 'retirado')
    .map((item) => String(item.iniciales ?? '').toUpperCase()));
  if (!base || !usadas.has(base)) return base;
  const palabras = String(nombre ?? '').trim().split(/\s+/).filter(Boolean);
  const [primera = '', segunda = ''] = palabras;
  const candidatas = [
    primera.slice(0, 2),
    `${primera[0] ?? ''}${segunda.slice(0, 2)}`,
    `${primera.slice(0, 2)}${segunda[0] ?? ''}`,
    primera.slice(0, 3),
  ].map((texto) => texto.toUpperCase()).filter((texto) => texto.length >= 2);
  return candidatas.find((texto) => !usadas.has(texto)) ?? base;
}

// Nombre corto para mostrar a una persona donde no cabe el nombre completo
// (cronograma): el primer nombre; si otra persona activa comparte ese primer
// nombre, se suma la inicial del apellido («Gabriel A.»).
export function nombreCorto(responsable, responsables = []) {
  const palabras = String(responsable?.nombre ?? '').trim().split(/\s+/).filter(Boolean);
  if (!palabras.length) return '';
  const primero = palabras[0];
  const repetido = lista(responsables).some((otro) => otro && otro.id !== responsable.id
    && otro.estado !== 'retirado'
    && String(otro.nombre ?? '').trim().split(/\s+/)[0]?.toLowerCase() === primero.toLowerCase());
  return repetido && palabras[1] ? `${primero} ${palabras[1][0].toUpperCase()}.` : primero;
}

// Varias personas en una sola etiqueta: "Ana y Hugo", "Ana y 2 más". Con una
// sola, ella misma.
export function personasJuntas(personas) {
  const [primera, ...otras] = lista(personas).filter(Boolean);
  if (!primera || !otras.length) return primera ?? null;
  return {
    ...primera, otras, nombre: [primera, ...otras].map((p) => p.nombre).join(', '),
    corto: otras.length === 1 ? `${primera.corto} y ${otras[0].corto}` : `${primera.corto} y ${otras.length} más`,
  };
}

export function responsablesPorGrupo(data, filtroGrupoId) {
  const responsables = responsablesActivos(data);
  if (!filtroGrupoId || filtroGrupoId === FILTRO_EQUIPO_TODOS) return responsables;
  if (filtroGrupoId === FILTRO_EQUIPO_SIN_GRUPO) {
    return responsables.filter((responsable) => !responsable.grupoId);
  }
  return responsables.filter((responsable) => responsable.grupoId === filtroGrupoId);
}

// Proyección inmutable para que Carga calcule matriz, capacidad y sugerencias
// con el mismo conjunto de personas que muestra el filtro.
export function datosCargaPorGrupo(data, filtroGrupoId) {
  const responsables = responsablesPorGrupo(data, filtroGrupoId);
  if (!filtroGrupoId || filtroGrupoId === FILTRO_EQUIPO_TODOS) return data;
  const ids = new Set(responsables.map((responsable) => responsable.id));
  return {
    ...data,
    responsables,
    macros: lista(data?.macros).filter((actividad) => responsablesDeActividad(actividad).some((id) => ids.has(id))),
    micros: lista(data?.micros).filter((actividad) => responsablesDeActividad(actividad).some((id) => ids.has(id))),
  };
}
