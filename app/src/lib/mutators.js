// Producers inmutables para mutate(fn) del store.
import {
  bloqueoFinalizacionMacro, normalizarAjustes, normalizarAjustesCarga, PALETA_ASIGNABLE, RESPONSABILIDADES_PROYECTO,
  fmtCorto, responsableIdsOperativosProyecto, ROLES_EQUIPO, TIPOS_ENTRADA, uid,
} from './domain.js';
import { anotarEnCompromiso, referenciaComoTexto } from './bitacora-format.js';
import { calcularConflictosParaEvento } from './calendar-conflicts.js';
import { migrarIcono } from './iconos-proyecto.js';
import { ESTADOS_RESOLUCION_COMITE, ESTADO_RESOLUCION_LABEL } from './committee-planning.js';
import { fechaRevisionPlan, planRecuperacion } from './health-actions.js';
import {
  inicialesDe, referenciasOperativasResponsable, responsablesActivos,
} from './team-management.js';
import { normalizarDisponibilidadSemanal } from './availability.js';
import { leerCierreFormalizadoProyecto } from './project-closure.js';
import { validarIdentidadProyecto } from './project-identity.js';
import { validarOportunidad } from './opportunity-validation.js';
import { normalizarRealizacion } from './activity-completion.js';
import {
  ESTADOS_PROYECTO,
  normalizarEstadoProyecto,
  proyectoFinalizado,
  proyectoOperativo as esProyectoOperativo,
} from './project-lifecycle.js';
import {
  ESFUERZO_ACTIVIDAD, ESTADO_ENTREGABLE, ETAPAS_ESTUDIO, macroTieneMicros, normalizarEtapaEstudio,
  bloqueoFinalizacionActividad, rangoMicro,
} from './domain.js';
import { normalizarPresupuestoProyecto } from './project-budget.js';

const patchList = (list, id, patch) => list.map((x) => (x.id === id ? { ...x, ...patch } : x));
const ESTADOS_SALUD = new Set(['estable', 'vigilado', 'comprometido', 'critico']);
const fechaIsoValida = (valor) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor ?? '')) return false;
  const fecha = new Date(`${valor}T00:00:00.000Z`);
  return !Number.isNaN(fecha.getTime()) && fecha.toISOString().slice(0, 10) === valor;
};
const conteoSeguro = (valor, maximo) => Number.isFinite(valor)
  ? Math.min(maximo, Math.max(0, Math.round(valor)))
  : 0;

const proyectoOperativo = (d, proyectoId) => d.proyectos
  .find((proyecto) => proyecto.id === proyectoId && esProyectoOperativo(proyecto));
const horarioEventoValido = ({ horaInicio = '', horaFin = '' }) => {
  return Boolean(horaInicio) === Boolean(horaFin);
};
const macroValida = ({ inicio, fin }) => fechaIsoValida(inicio) && fechaIsoValida(fin) && inicio <= fin;
const microValida = ({ fecha, dias }) => fechaIsoValida(fecha) && [1, 2].includes(Number(dias));
const coleccionActividad = (kind) => kind === 'macro' ? 'macros' : kind === 'micro' ? 'micros' : null;
const limpiarRealizacionSiSeReabre = (patch) => (
  Object.hasOwn(patch, 'estado') && patch.estado !== 'hecha'
    ? { ...patch, realizacion: null }
    : patch
);

const CAMPOS_FICHA_PROYECTO = new Set([
  'nombre', 'codigo', 'cliente', 'deadline', 'confianzaFin', 'categoriaId',
  'icono', 'color', 'propuestaTipo', 'propuesta', 'tipoProyecto',
  'gestionProyecto', 'driveUrl', 'cronogramaUrl', 'avanceManual',
  'fechaAprobacion', 'aprobacionReferencia',
]);

export const actualizarFichaProyecto = (id, patch) => (d) => {
  const actual = d.proyectos.find((proyecto) => proyecto.id === id);
  if (!actual || proyectoFinalizado(actual) || !patch || typeof patch !== 'object') return d;
  const claves = Object.keys(patch);
  if (!claves.length || claves.some((clave) => !CAMPOS_FICHA_PROYECTO.has(clave))) return d;
  if (Object.hasOwn(patch, 'fechaAprobacion') && patch.fechaAprobacion !== '' && !fechaIsoValida(patch.fechaAprobacion)) return d;
  if (Object.hasOwn(patch, 'aprobacionReferencia') && (typeof patch.aprobacionReferencia !== 'string' || patch.aprobacionReferencia.length > 80)) return d;
  const siguiente = { ...actual, ...patch };
  let patchSeguro = patch;
  if (claves.some((clave) => ['nombre', 'codigo'].includes(clave))) {
    const identidad = validarIdentidadProyecto(d, siguiente, { exceptoId: id });
    if (!identidad.valido) return d;
    patchSeguro = { ...patch, nombre: identidad.valor.nombre, codigo: identidad.valor.codigo };
  }
  return { ...d, proyectos: patchList(d.proyectos, id, patchSeguro) };
};

// Compatibilidad deliberadamente estrecha: ya no permite escribir Estado,
// ETAPA, Roles, Presupuesto, Cronograma o Cierre por un patch genérico.
export const updProyecto = actualizarFichaProyecto;

// Umbrales del nivel de esfuerzo diario (alto/crítico). El normalizador acota
// los valores y garantiza que crítico quede por encima de alto.
export const actualizarAjustesCarga = (parcial) => (d) => ({
  ...d,
  ajustesCarga: normalizarAjustesCarga({ ...d.ajustesCarga, ...parcial }),
});

// «Mi perfil»: quién eres (un integrante activo) y cuál es tu equipo (un grupo
// del Equipo). `undefined` deja el valor como está; '' o null lo quita. Un id
// que no existe (o un integrante retirado) no cambia nada.
export const actualizarMiPerfil = ({ responsableId, grupoId } = {}) => (d) => {
  const actual = normalizarAjustes(d.ajustes);
  const siguiente = { ...actual };
  if (responsableId !== undefined) {
    const id = responsableId ?? '';
    if (id && !(d.responsables ?? []).some((persona) => persona.id === id && persona.estado !== 'retirado')) return d;
    siguiente.miResponsableId = id;
  }
  if (grupoId !== undefined) {
    const id = grupoId ?? '';
    if (id && !(d.gruposEquipo ?? []).some((grupo) => grupo.id === id)) return d;
    siguiente.miGrupoId = id;
  }
  if (siguiente.miResponsableId === d.ajustes?.miResponsableId && siguiente.miGrupoId === d.ajustes?.miGrupoId) return d;
  return { ...d, ajustes: siguiente };
};

export const cambiarEstadoProyecto = ({ proyectoId, estado, condicionOperativa, fecha }) => (d) => {
  const proyecto = d.proyectos.find((item) => item.id === proyectoId);
  if (!proyecto || !fechaIsoValida(fecha)) return d;
  const estadoCanonico = normalizarEstadoProyecto(estado);
  if (!ESTADOS_PROYECTO.includes(estadoCanonico)) return d;
  if (estadoCanonico === 'finalizado' && !leerCierreFormalizadoProyecto(proyecto)) return d;
  if (proyectoFinalizado(proyecto) && estadoCanonico !== 'ejecucion') return d;
  const condicion = condicionOperativa === 'pausado' ? 'pausado' : 'operativo';
  if (proyecto.estado === estadoCanonico && proyecto.condicionOperativa === condicion) return d;
  return {
    ...d,
    proyectos: patchList(d.proyectos, proyectoId, { estado: estadoCanonico, condicionOperativa: condicion }),
  };
};

export const cambiarEtapaEstudio = ({ proyectoId, etapaEstudio, fecha }) => (d) => {
  const proyecto = proyectoOperativo(d, proyectoId);
  const etapa = normalizarEtapaEstudio(etapaEstudio);
  if (!proyecto || !etapa || !ETAPAS_ESTUDIO.includes(etapa) || !fechaIsoValida(fecha)) return d;
  if (proyecto.etapaEstudio === etapa && !proyecto.etapaEstudioRevisionPendiente) return d;
  const movimiento = {
    id: uid('etapa'),
    desde: proyecto.etapaEstudio ?? null,
    hacia: etapa,
    fecha,
  };
  return {
    ...d,
    proyectos: patchList(d.proyectos, proyectoId, {
      etapaEstudio: etapa,
      etapaEstudioRevisionPendiente: false,
      etapaEstudioOrigen: 'usuario',
      historialEtapasEstudio: [...(proyecto.historialEtapasEstudio ?? []), movimiento].slice(-100),
    }),
  };
};

// Confirma la etapa que llegó por importación sin fabricar un movimiento ni
// una fecha de permanencia: solo baja la bandera de revisión y marca el origen
// como decisión del usuario. La línea de permanencia sigue arrancando en la
// próxima transición real, igual que antes de confirmar.
export const confirmarEtapaImportada = ({ proyectoId }) => (d) => {
  const proyecto = proyectoOperativo(d, proyectoId);
  if (!proyecto || !proyecto.etapaEstudioRevisionPendiente) return d;
  return {
    ...d,
    proyectos: patchList(d.proyectos, proyectoId, {
      etapaEstudioRevisionPendiente: false,
      etapaEstudioOrigen: 'usuario',
    }),
  };
};

export const actualizarPresupuestoProyecto = ({ proyectoId, presupuesto }) => (d) => {
  const proyecto = proyectoOperativo(d, proyectoId);
  if (!proyecto) return d;
  const normalizado = normalizarPresupuestoProyecto(presupuesto, proyecto.desempeno);
  return { ...d, proyectos: patchList(d.proyectos, proyectoId, { presupuesto: normalizado }) };
};

export const guardarLineaBaseProyecto = ({ proyectoId, cronogramaBaseline }) => (d) => {
  const proyecto = proyectoOperativo(d, proyectoId);
  if (!proyecto || !cronogramaBaseline || typeof cronogramaBaseline !== 'object') return d;
  return { ...d, proyectos: patchList(d.proyectos, proyectoId, { cronogramaBaseline }) };
};

export const aplicarCierreProyecto = ({ proyectoId, proyectoCerrado }) => (d) => {
  const actual = proyectoOperativo(d, proyectoId);
  if (!actual || proyectoCerrado?.id !== proyectoId || !proyectoFinalizado(proyectoCerrado)
    || !leerCierreFormalizadoProyecto(proyectoCerrado)) return d;
  return { ...d, proyectos: d.proyectos.map((item) => item.id === proyectoId ? proyectoCerrado : item) };
};

export const addProyecto = ({ nombre, codigo, cliente, deadline, icono, color }) => (d) => {
  const identidad = validarIdentidadProyecto(d, { nombre, codigo });
  if (!identidad.valido) return d;
  const colorElegido = PALETA_ASIGNABLE.some((c) => c.hex === color)
    ? color
    : PALETA_ASIGNABLE[(d.proyectos.length + 2) % (PALETA_ASIGNABLE.length - 2)].hex;
  const p = {
    id: uid('p'),
    ...identidad.valor, cliente: String(cliente ?? '').trim(), deadline,
    estado: 'iniciado',
    condicionOperativa: 'operativo',
    etapaEstudio: 'inicio',
    historialEtapasEstudio: [],
    etapaEstudioRevisionPendiente: false,
    etapaEstudioOrigen: 'captura',
    etapaPipeline: 'diseno',
    categoriaId: d.catalogos?.categorias?.[0]?.id ?? null,
    color: colorElegido,
    icono: icono === null ? null : (migrarIcono(icono) ?? 'FolderKanban'),
    confianzaFin: 'estimada',
    propuestaTipo: 'otro',
    propuesta: '',
    tipoProyecto: 'externo',
    gestionProyecto: '',
    driveUrl: '',
    cronogramaUrl: '',
    responsableIds: [],
    asignaciones: [],
    etapas: [], insumos: [], entregables: [], riesgos: [],
    controles: [], controlHistorial: [], desempeno: {},
    presupuesto: normalizarPresupuestoProyecto(),
  };
  return { ...d, proyectos: [...d.proyectos, p], _nuevoProyectoId: p.id };
};

export const delProyecto = (id) => (d) => {
  if (!proyectoOperativo(d, id)) return d;
  return {
    ...d,
    proyectos: d.proyectos.filter((p) => p.id !== id),
    macros: d.macros.filter((m) => m.proyectoId !== id),
    micros: d.micros.filter((m) => m.proyectoId !== id),
    bitacora: d.bitacora.filter((e) => e.proyectoId !== id),
    eventos: d.eventos.filter((e) => e.proyectoId !== id),
    oportunidades: (d.oportunidades ?? []).map((oportunidad) =>
      oportunidad.proyectoId === id ? { ...oportunidad, proyectoId: null } : oportunidad),
  };
};

// Edición manual confirmada de responsabilidades. Conserva a quienes ya
// participaron como equipo histórico y registra el cambio como decisión.
export const actualizarAsignacionesProyecto = ({ proyectoId, asignaciones, fecha }) => (d) => {
  const proyecto = d.proyectos.find((item) => item.id === proyectoId);
  if (!proyecto || proyectoFinalizado(proyecto) || !fechaIsoValida(fecha) || !Array.isArray(asignaciones)) return d;
  const personas = new Map((d.responsables ?? []).map((persona) => [persona.id, persona]));
  const vistas = new Set();
  const limpias = asignaciones.filter((item) => {
    const recurso = String(item?.recurso ?? '').trim().slice(0, 120);
    const sujetoValido = personas.has(item?.responsableId)
      || (['recopilador', 'procesamiento'].includes(item?.responsabilidad) && recurso);
    const clave = `${item?.responsabilidad ?? ''}:${item?.responsableId ?? recurso}`;
    const valida = RESPONSABILIDADES_PROYECTO.includes(item?.responsabilidad)
      && sujetoValido
      && !vistas.has(clave);
    if (valida) vistas.add(clave);
    return valida;
  }).map(({ responsableId, responsabilidad, recurso }) => ({
    responsabilidad,
    sujetoTipo: responsableId ? 'persona' : 'recurso',
    responsableId: responsableId ?? null,
    recurso: responsableId ? null : String(recurso).trim().slice(0, 120),
  }));
  const actuales = proyecto.asignaciones ?? [];
  const clave = (item) => `${item.responsabilidad}:${item.responsableId ?? item.recurso ?? ''}`;
  const actualesSet = new Set(actuales.map(clave));
  const nuevasSet = new Set(limpias.map(clave));
  const agregadas = limpias.filter((item) => !actualesSet.has(clave(item)));
  const retiradas = actuales.filter((item) => !nuevasSet.has(clave(item)));
  if (!agregadas.length && !retiradas.length) return d;

  const responsableIds = [...new Set([
    ...(proyecto.responsableIds ?? []),
    ...limpias.map((item) => item.responsableId).filter(Boolean),
  ])];
  const describir = (item) => `${item.responsabilidad}: ${personas.get(item.responsableId)?.nombre ?? item.recurso ?? item.responsableId}`;
  const movimientos = [
    agregadas.length && `asignadas ${agregadas.map(describir).join(', ')}`,
    retiradas.length && `retiradas ${retiradas.map(describir).join(', ')}`,
  ].filter(Boolean).join(' · ');
  const autorId = limpias.find((item) => item.responsabilidad === 'coordina')?.responsableId
    ?? actuales.find((item) => item.responsabilidad === 'coordina')?.responsableId
    ?? responsableIds[0]
    ?? d.responsables?.[0]?.id;
  return {
    ...d,
    proyectos: d.proyectos.map((item) => item.id === proyectoId
      ? { ...item, asignaciones: limpias, responsableIds }
      : item),
    bitacora: [...(d.bitacora ?? []), {
      id: uid('b'), proyectoId, tipo: 'decision', fecha, autorId,
      texto: `Responsabilidades del proyecto actualizadas · ${movimientos}.`,
      origenGobernanza: {
        tipo: 'actualizacion-manual',
        agregadas: agregadas.map(clave),
        retiradas: retiradas.map(clave),
      },
    }],
  };
};

// Formalización asistida de funciones: agrega únicamente responsabilidades
// todavía vacantes y personas que ya pertenecen al equipo del proyecto. La
// decisión queda registrada para poder reconstruir quién asumió qué y cuándo.
export const formalizarGobernanzaProyecto = ({ proyectoId, propuestas, fecha }) => (d) => {
  const proyecto = d.proyectos.find((item) => item.id === proyectoId);
  if (!proyecto || proyectoFinalizado(proyecto) || !/^\d{4}-\d{2}-\d{2}$/.test(fecha ?? '') || !Array.isArray(propuestas)) return d;
  const actuales = proyecto.asignaciones ?? [];
  const equipo = new Set(responsableIdsOperativosProyecto(proyecto));
  const cubiertas = new Set(actuales.map((item) => item.responsabilidad));
  const funcionesNuevas = new Set();
  const limpias = propuestas.slice(0, RESPONSABILIDADES_PROYECTO.length).filter((propuesta) => {
    const valida = RESPONSABILIDADES_PROYECTO.includes(propuesta?.responsabilidad)
      && equipo.has(propuesta?.responsableId)
      && !cubiertas.has(propuesta.responsabilidad)
      && !funcionesNuevas.has(propuesta.responsabilidad);
    if (valida) funcionesNuevas.add(propuesta.responsabilidad);
    return valida;
  }).map(({ responsableId, responsabilidad }) => ({ responsableId, responsabilidad }));
  if (!limpias.length) return d;

  const asignaciones = [...actuales, ...limpias];
  const responsableIds = [...new Set([...(proyecto.responsableIds ?? []), ...asignaciones.map((item) => item.responsableId)])];
  const nombres = new Map((d.responsables ?? []).map((persona) => [persona.id, persona.nombre]));
  const detalle = limpias.map((item) => `${item.responsabilidad}: ${nombres.get(item.responsableId) ?? item.responsableId}`).join(' · ');
  const autorId = asignaciones.find((item) => item.responsabilidad === 'coordina')?.responsableId ?? limpias[0].responsableId;
  return {
    ...d,
    proyectos: d.proyectos.map((item) => item.id === proyectoId ? { ...item, asignaciones, responsableIds } : item),
    bitacora: [...(d.bitacora ?? []), {
      id: uid('b'), proyectoId, tipo: 'decision', fecha, autorId,
      texto: `Funciones del proyecto asignadas · ${detalle}.`,
      origenGobernanza: { tipo: 'formalizacion-asistida', funciones: limpias.map((item) => item.responsabilidad) },
    }],
  };
};

// Un único corte por fecha evita ruido intradía; conservar 52 observaciones
// permite comparar un año de revisiones semanales sin crecimiento indefinido.
export const registrarCorteSalud = (corte) => (d) => {
  if (
    !fechaIsoValida(corte?.fecha)
    || !Number.isFinite(corte?.puntaje)
    || corte.puntaje < 0 || corte.puntaje > 100
    || !ESTADOS_SALUD.has(corte?.estado)
    || !Array.isArray(corte?.proyectos) || corte.proyectos.length > 200
  ) return d;
  const proyectos = corte.proyectos.filter((proyecto) =>
    typeof proyecto?.proyectoId === 'string'
    && proyecto.proyectoId.length > 0 && proyecto.proyectoId.length <= 80
    && Number.isFinite(proyecto?.puntaje)
    && proyecto.puntaje >= 0 && proyecto.puntaje <= 100
    && ESTADOS_SALUD.has(proyecto?.estado))
    .map((proyecto) => ({
      proyectoId: proyecto.proyectoId,
      puntaje: Math.round(proyecto.puntaje),
      estado: proyecto.estado,
      factorPrincipal: proyecto.factorPrincipal ? String(proyecto.factorPrincipal).slice(0, 32) : null,
    }));
  if (proyectos.length !== corte.proyectos.length) return d;
  const creadoMs = Date.parse(corte.creadoEn);
  const limpio = {
    version: 1,
    fecha: corte.fecha,
    creadoEn: Number.isFinite(creadoMs) ? new Date(creadoMs).toISOString() : new Date().toISOString(),
    puntaje: Math.round(corte.puntaje),
    estado: corte.estado,
    proyectos,
    gobernanza: {
      completos: conteoSeguro(corte.gobernanza?.completos, 200),
      porFormalizar: conteoSeguro(corte.gobernanza?.porFormalizar, 200),
      conBrechas: conteoSeguro(corte.gobernanza?.conBrechas, 200),
      funcionesFaltantes: conteoSeguro(corte.gobernanza?.funcionesFaltantes, 1_000),
    },
    capacidad: {
      excesoTotal: conteoSeguro(corte.capacidad?.excesoTotal, 100_000),
      celdasSobrecargadas: conteoSeguro(corte.capacidad?.celdasSobrecargadas, 10_000),
    },
  };
  const cortesSalud = [
    ...(d.cortesSalud ?? []).filter((actual) => actual?.fecha !== limpio.fecha),
    limpio,
  ].sort((a, b) => a.fecha.localeCompare(b.fecha)).slice(-52);
  return { ...d, cortesSalud };
};

// Congela la agenda que motivó el comité y vuelve a comprobar disponibilidad
// al persistirla. Así una recomendación obsoleta nunca crea un cruce silencioso.
export const programarComiteCartera = (plan) => (d) => {
  const agendaValida = Array.isArray(plan?.agenda) && plan.agenda.length > 0 && plan.agenda.length <= 6;
  const participantes = [...new Set(Array.isArray(plan?.participantes) ? plan.participantes : [])]
    .filter((id) => typeof id === 'string' && (d.responsables ?? []).some((responsable) => responsable.id === id));
  const horarioValido = /^\d{2}:\d{2}$/.test(plan?.recomendado?.horaInicio ?? '')
    && /^\d{2}:\d{2}$/.test(plan?.recomendado?.horaFin ?? '')
    && plan.recomendado.horaInicio < plan.recomendado.horaFin;
  if (
    !agendaValida || !participantes.length || participantes.length > 20
    || !fechaIsoValida(plan?.preparadoEn) || !fechaIsoValida(plan?.recomendado?.fecha)
    || !horarioValido || typeof plan?.clave !== 'string' || plan.clave.length > 2_000
  ) return d;
  const prioridades = new Set(['critica', 'alta', 'media']);
  const agenda = plan.agenda.map((item) => ({
    itemId: String(item?.itemId ?? '').slice(0, 180),
    tipo: String(item?.tipo ?? '').slice(0, 32),
    prioridad: item?.prioridad,
    proyectoId: item?.proyectoId ? String(item.proyectoId).slice(0, 80) : null,
    responsableIds: [...new Set(Array.isArray(item?.responsableIds) ? item.responsableIds : [])]
      .filter((id) => participantes.includes(id)),
    responsableId: participantes.includes(item?.responsableId) ? item.responsableId : null,
    titulo: String(item?.titulo ?? '').trim().slice(0, 240),
    decision: String(item?.decision ?? '').trim().slice(0, 360),
  }));
  // Una decisión compartida o sin dueño entra sin conductor: la preparación
  // del comité lo marca y se asigna después entre quienes confirmen asistencia.
  if (agenda.some((item) =>
    !item.itemId || !item.titulo || !item.decision || !prioridades.has(item.prioridad)
  )) return d;
  const duplicado = (d.eventos ?? []).some((evento) =>
    evento.estado !== 'cancelado'
    && evento.fecha >= plan.preparadoEn
    && evento.origenComite?.clave === plan.clave);
  if (duplicado) return d;

  const evento = {
    id: uid('ev'), titulo: `Reunión de estatus · ${agenda.length} ${agenda.length === 1 ? 'decisión' : 'decisiones'}`,
    tipo: 'reunion', fecha: plan.recomendado.fecha,
    horaInicio: plan.recomendado.horaInicio, horaFin: plan.recomendado.horaFin,
    proyectoId: null, responsableIds: participantes,
    descripcion: agenda.map((item, indice) => `${indice + 1}. [${item.prioridad.toUpperCase()}] ${item.titulo} — ${item.decision}`).join('\n').slice(0, 3_000),
    ubicacion: '', enlace: '', recurrencia: 'ninguna', recurrenciaHasta: '',
    recordatorioMinutos: 30, estado: 'pendiente',
    origenComite: {
      tipo: 'cartera', clave: plan.clave, preparadoEn: plan.preparadoEn, agenda,
      confirmaciones: participantes.map((responsableId) => ({ responsableId, estado: 'pendiente', actualizadoEn: plan.preparadoEn })),
    },
  };
  if (calcularConflictosParaEvento(d, evento).length) return d;
  return { ...d, eventos: [...(d.eventos ?? []), evento] };
};

// Reprogramar no descongela la sesión: agenda, participantes y recordatorio se
// conservan, y cada movimiento queda en un historial acotado dentro del evento.
export const reprogramarComiteCartera = ({ eventoId, fecha, horaInicio, horaFin, fechaCambio }) => (d) => {
  const evento = (d.eventos ?? []).find((item) => item.id === eventoId);
  const horarioValido = /^\d{2}:\d{2}$/.test(horaInicio ?? '')
    && /^\d{2}:\d{2}$/.test(horaFin ?? '') && horaInicio < horaFin;
  if (
    evento?.origenComite?.tipo !== 'cartera' || evento.estado !== 'pendiente'
    || evento.origenComite?.acta || !fechaIsoValida(fecha) || !fechaIsoValida(fechaCambio)
    || fecha < fechaCambio || !horarioValido
  ) return d;
  if (evento.fecha === fecha && evento.horaInicio === horaInicio && evento.horaFin === horaFin) return d;
  const candidato = { ...evento, fecha, horaInicio, horaFin };
  if (calcularConflictosParaEvento(d, candidato).length) return d;
  const movimiento = {
    fechaCambio,
    desde: { fecha: evento.fecha, horaInicio: evento.horaInicio, horaFin: evento.horaFin },
    hasta: { fecha, horaInicio, horaFin },
  };
  return {
    ...d,
    eventos: d.eventos.map((item) => item.id === eventoId ? {
      ...item, fecha, horaInicio, horaFin,
      origenComite: {
        ...item.origenComite,
        reprogramaciones: [...(item.origenComite.reprogramaciones ?? []), movimiento].slice(-20),
      },
    } : item),
  };
};

// La logística puede completarse sin alterar el mandato de la agenda. Cada
// ajuste conserva el valor previo para que ubicación y enlace también formen
// parte de la evidencia del comité.
export const completarLogisticaComite = ({ eventoId, ubicacion, enlace, fechaCambio }) => (d) => {
  const evento = (d.eventos ?? []).find((item) => item.id === eventoId);
  const ubicacionLimpia = String(ubicacion ?? '').trim();
  const enlaceLimpio = String(enlace ?? '').trim();
  let enlaceValido = !enlaceLimpio;
  if (enlaceLimpio) {
    try {
      const url = new URL(enlaceLimpio);
      enlaceValido = ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password;
    } catch {
      enlaceValido = false;
    }
  }
  if (
    evento?.origenComite?.tipo !== 'cartera' || evento.estado !== 'pendiente'
    || evento.origenComite?.acta || !fechaIsoValida(fechaCambio)
    || ubicacionLimpia.length > 200 || enlaceLimpio.length > 500
    || (!ubicacionLimpia && !enlaceLimpio) || !enlaceValido
    || (evento.ubicacion ?? '') === ubicacionLimpia && (evento.enlace ?? '') === enlaceLimpio
  ) return d;
  const cambio = {
    fechaCambio,
    desde: { ubicacion: evento.ubicacion ?? '', enlace: evento.enlace ?? '' },
    hasta: { ubicacion: ubicacionLimpia, enlace: enlaceLimpio },
  };
  return {
    ...d,
    eventos: d.eventos.map((item) => item.id === eventoId ? {
      ...item,
      ubicacion: ubicacionLimpia,
      enlace: enlaceLimpio,
      origenComite: {
        ...item.origenComite,
        logisticaHistorial: [...(item.origenComite.logisticaHistorial ?? []), cambio].slice(-20),
      },
    } : item),
  };
};

export const actualizarConfirmacionComite = ({ eventoId, responsableId, estado, fechaCambio }) => (d) => {
  const evento = (d.eventos ?? []).find((item) => item.id === eventoId);
  const participantes = [...new Set(evento?.responsableIds ?? [])]
    .filter((id) => typeof id === 'string' && (d.responsables ?? []).some((persona) => persona.id === id));
  const estados = new Set(['pendiente', 'confirmada', 'declinada']);
  if (
    evento?.origenComite?.tipo !== 'cartera' || evento.estado !== 'pendiente'
    || evento.origenComite?.acta || !participantes.includes(responsableId)
    || !estados.has(estado) || !fechaIsoValida(fechaCambio)
  ) return d;
  const anteriores = new Map((evento.origenComite.confirmaciones ?? [])
    .filter((item) => participantes.includes(item?.responsableId) && estados.has(item?.estado))
    .map((item) => [item.responsableId, item]));
  const desde = anteriores.get(responsableId)?.estado ?? 'pendiente';
  if (desde === estado) return d;
  const confirmaciones = participantes.map((id) => id === responsableId
    ? { responsableId: id, estado, actualizadoEn: fechaCambio }
    : anteriores.get(id) ?? { responsableId: id, estado: 'pendiente', actualizadoEn: fechaCambio });
  const cambio = { responsableId, desde, hasta: estado, fechaCambio };
  return {
    ...d,
    eventos: d.eventos.map((item) => item.id === eventoId ? {
      ...item,
      origenComite: {
        ...item.origenComite,
        confirmaciones,
        confirmacionesHistorial: [...(item.origenComite.confirmacionesHistorial ?? []), cambio].slice(-80),
      },
    } : item),
  };
};

// La decisión y su contexto permanecen congelados, pero su conducción puede
// transferirse a otra persona que ya confirmó asistencia. El movimiento queda
// separado de la agenda para distinguir gobierno operativo de contenido.
export const reasignarConductorComite = ({ eventoId, itemId, responsableId, fechaCambio }) => (d) => {
  const evento = (d.eventos ?? []).find((item) => item.id === eventoId);
  const agenda = evento?.origenComite?.agenda;
  const participantes = new Set((evento?.responsableIds ?? []).filter((id) =>
    typeof id === 'string' && (d.responsables ?? []).some((persona) => persona.id === id)));
  const confirmadas = new Set((evento?.origenComite?.confirmaciones ?? [])
    .filter((item) => participantes.has(item?.responsableId) && item?.estado === 'confirmada')
    .map((item) => item.responsableId));
  const indice = Array.isArray(agenda) ? agenda.findIndex((item) => item?.itemId === itemId) : -1;
  const actual = indice >= 0 ? agenda[indice] : null;
  if (
    evento?.origenComite?.tipo !== 'cartera' || evento.estado !== 'pendiente'
    || evento.origenComite?.acta || indice < 0 || !confirmadas.has(responsableId)
    || !fechaIsoValida(fechaCambio) || actual?.responsableId === responsableId
  ) return d;
  const cambio = {
    itemId,
    desdeResponsableId: actual?.responsableId ?? null,
    hastaResponsableId: responsableId,
    fechaCambio,
  };
  return {
    ...d,
    eventos: d.eventos.map((item) => item.id === eventoId ? {
      ...item,
      origenComite: {
        ...item.origenComite,
        agenda: item.origenComite.agenda.map((decision, posicion) =>
          posicion === indice ? { ...decision, responsableId } : decision),
        conduccionHistorial: [...(item.origenComite.conduccionHistorial ?? []), cambio].slice(-80),
      },
    } : item),
  };
};

// Cancelar archiva la convocatoria sin borrar la agenda que explica por qué se
// creó. El motivo permite distinguir una decisión de gobernanza de un borrado.
export const cancelarComiteCartera = ({ eventoId, fecha, motivo }) => (d) => {
  const evento = (d.eventos ?? []).find((item) => item.id === eventoId);
  const motivoLimpio = String(motivo ?? '').trim().slice(0, 500);
  if (
    evento?.origenComite?.tipo !== 'cartera' || evento.estado !== 'pendiente'
    || evento.origenComite?.acta || !fechaIsoValida(fecha) || motivoLimpio.length < 8
  ) return d;
  return {
    ...d,
    eventos: d.eventos.map((item) => item.id === eventoId ? {
      ...item,
      estado: 'cancelado',
      origenComite: { ...item.origenComite, cancelacion: { fecha, motivo: motivoLimpio } },
    } : item),
  };
};

// Reconvocar crea otra sesión y mantiene la cancelada como evidencia histórica.
// La relación bidireccional permite recorrer la cadena sin inferirla por título.
export const reconvocarComiteCartera = ({ eventoId, fecha, horaInicio, horaFin, fechaCambio }) => (d) => {
  const evento = (d.eventos ?? []).find((item) => item.id === eventoId);
  const agenda = evento?.origenComite?.agenda;
  const participantes = [...new Set(evento?.responsableIds ?? [])]
    .filter((id) => typeof id === 'string' && (d.responsables ?? []).some((persona) => persona.id === id));
  const horarioValido = /^\d{2}:\d{2}$/.test(horaInicio ?? '')
    && /^\d{2}:\d{2}$/.test(horaFin ?? '') && horaInicio < horaFin;
  const existeSucesora = (d.eventos ?? []).some((item) =>
    item.estado !== 'cancelado' && item.origenComite?.reconvocadaDe === eventoId);
  if (
    evento?.origenComite?.tipo !== 'cartera' || evento.estado !== 'cancelado'
    || !evento.origenComite?.cancelacion || evento.origenComite?.acta
    || evento.origenComite?.reconvocadaComo || existeSucesora
    || !Array.isArray(agenda) || !agenda.length || agenda.length > 6
    || !participantes.length || participantes.length > 20
    || !fechaIsoValida(fecha) || !fechaIsoValida(fechaCambio) || fecha < fechaCambio || !horarioValido
  ) return d;
  const nuevoId = uid('ev');
  const nueva = {
    ...evento,
    id: nuevoId,
    fecha,
    horaInicio,
    horaFin,
    estado: 'pendiente',
    responsableIds: participantes,
    origenComite: {
      tipo: 'cartera',
      clave: evento.origenComite.clave,
      preparadoEn: fechaCambio,
      agenda: agenda.map((item) => ({ ...item })),
      confirmaciones: participantes.map((responsableId) => ({ responsableId, estado: 'pendiente', actualizadoEn: fechaCambio })),
      reconvocadaDe: evento.id,
      raizConvocatoriaId: evento.origenComite.raizConvocatoriaId ?? evento.id,
    },
  };
  if (calcularConflictosParaEvento(d, nueva).length) return d;
  return {
    ...d,
    eventos: [
      ...d.eventos.map((item) => item.id === eventoId ? {
        ...item,
        origenComite: { ...item.origenComite, reconvocadaComo: nuevoId },
      } : item),
      nueva,
    ],
  };
};

// El acta permanece en el evento que originó la sesión. Los acuerdos vinculados
// a un proyecto también se proyectan a su bitácora para que el seguimiento no
// dependa de volver a abrir el calendario.
export const cerrarComiteCartera = ({ eventoId, fecha, resoluciones }) => (d) => {
  const evento = (d.eventos ?? []).find((item) => item.id === eventoId);
  const agenda = evento?.origenComite?.agenda;
  if (
    !evento || evento.estado !== 'pendiente' || evento.origenComite?.tipo !== 'cartera'
    || !fechaIsoValida(fecha) || fecha < evento.fecha
    || !Array.isArray(agenda) || !Array.isArray(resoluciones)
    || resoluciones.length !== agenda.length || resoluciones.length > 6
  ) return d;
  const permitidos = new Set(ESTADOS_RESOLUCION_COMITE);
  const agendaPorId = new Map(agenda.map((item) => [item.itemId, item]));
  const vistos = new Set();
  const limpias = resoluciones.map((resolucion) => {
    const item = agendaPorId.get(resolucion?.itemId);
    const estado = resolucion?.estado;
    const acuerdo = String(resolucion?.acuerdo ?? '').trim().slice(0, 500);
    const responsableId = (d.responsables ?? []).some((persona) => persona.id === resolucion?.responsableId)
      ? resolucion.responsableId : item?.responsableId ?? null;
    const requiereSeguimiento = ['diferida', 'escalada'].includes(estado);
    const seguimientoFecha = requiereSeguimiento ? resolucion?.seguimientoFecha : null;
    if (
      !item || vistos.has(resolucion.itemId) || !permitidos.has(estado) || !acuerdo
      || !responsableId
      || (requiereSeguimiento && (!fechaIsoValida(seguimientoFecha) || seguimientoFecha < fecha))
    ) return null;
    vistos.add(resolucion.itemId);
    return {
      itemId: item.itemId, estado, acuerdo, responsableId,
      seguimientoFecha: requiereSeguimiento ? seguimientoFecha : null,
    };
  });
  if (limpias.some((resolucion) => !resolucion) || vistos.size !== agenda.length) return d;

  const acta = { version: 1, cerradaEn: fecha, resoluciones: limpias };
  const entradas = limpias.flatMap((resolucion) => {
    const item = agendaPorId.get(resolucion.itemId);
    if (!item.proyectoId || !(d.proyectos ?? []).some((proyecto) => proyecto.id === item.proyectoId)) return [];
    const requiereSeguimiento = resolucion.estado !== 'aprobada';
    return [{
      id: uid('b'), proyectoId: item.proyectoId, tipo: 'decision', fecha,
      autorId: resolucion.responsableId,
      texto: `Reunión de estatus · ${ESTADO_RESOLUCION_LABEL[resolucion.estado]} · ${item.titulo}. Acuerdo: ${resolucion.acuerdo}`,
      seguimientoEstado: requiereSeguimiento ? 'en_seguimiento' : 'registrado',
      seguimientoFecha: resolucion.seguimientoFecha,
      seguimientoResponsableId: requiereSeguimiento ? resolucion.responsableId : null,
      origenComite: { eventoId, itemId: item.itemId, estado: resolucion.estado },
    }];
  });
  return {
    ...d,
    eventos: d.eventos.map((item) => item.id === eventoId
      ? { ...item, estado: 'completado', origenComite: { ...item.origenComite, acta } }
      : item),
    bitacora: [...(d.bitacora ?? []), ...entradas],
  };
};

// Gobierno y control del proyecto. Las compuertas conservan un historial
// compacto para que una aprobación o reapertura no quede como un cambio
// anónimo de estado.
export const setControlProyecto = (pid, controlId, patch, detalle = '') => (d) => {
  if (!proyectoOperativo(d, pid)) return d;
  const actualizadoEn = new Date().toISOString();
  return {
    ...d,
    proyectos: d.proyectos.map((p) => {
      if (p.id !== pid) return p;
      const controles = Array.isArray(p.controles) ? p.controles : [];
      const actual = controles.find((c) => c.id === controlId) ?? { id: controlId };
      const siguiente = { ...actual, ...patch, actualizadoEn };
      const sinActual = controles.filter((c) => c.id !== controlId);
      const historial = [
        ...(Array.isArray(p.controlHistorial) ? p.controlHistorial : []),
        {
          id: uid('hc'),
          controlId,
          fecha: actualizadoEn,
          detalle: detalle || 'Control actualizado',
          estado: siguiente.estado ?? 'pendiente',
          responsableId: siguiente.responsableId ?? null,
        },
      ].slice(-80);
      return { ...p, controles: [...sinActual, siguiente], controlHistorial: historial };
    }),
  };
};

export const addRiesgo = (pid, campos) => (d) => {
  if (!proyectoOperativo(d, pid)) return d;
  return {
    ...d,
    proyectos: d.proyectos.map((p) => (p.id === pid ? {
    ...p,
    riesgos: [...(Array.isArray(p.riesgos) ? p.riesgos : []), {
      id: uid('ri'),
      titulo: '',
      probabilidad: 2,
      impacto: 2,
      nivel: 'medio',
      estado: 'abierto',
      responsableId: null,
      mitigacion: '',
      fechaRevision: '',
      ...campos,
    }],
    } : p)),
  };
};

export const updRiesgo = (pid, riesgoId, patch) => (d) => {
  if (!proyectoOperativo(d, pid)) return d;
  return {
    ...d,
    proyectos: d.proyectos.map((p) => (p.id === pid ? {
    ...p,
    riesgos: patchList(Array.isArray(p.riesgos) ? p.riesgos : [], riesgoId, patch),
    } : p)),
  };
};

export const delRiesgo = (pid, riesgoId) => (d) => {
  if (!proyectoOperativo(d, pid)) return d;
  return {
    ...d,
    proyectos: d.proyectos.map((p) => (p.id === pid ? {
    ...p,
    riesgos: (Array.isArray(p.riesgos) ? p.riesgos : []).filter((r) => r.id !== riesgoId),
    } : p)),
  };
};

export const updDesempenoProyecto = (pid, patch) => (d) => {
  if (!proyectoOperativo(d, pid)) return d;
  return {
    ...d,
    proyectos: d.proyectos.map((p) => (p.id === pid ? {
    ...p,
    desempeno: { ...(p.desempeno ?? {}), ...patch },
    } : p)),
  };
};

// Oportunidades comerciales: existen antes que el proyecto y conservan tanto
// decisiones de no continuar como resultados no ganados para evitar sesgo en
// los indicadores de conversión.
export const addOportunidad = (campos) => (d) => {
  const candidata = {
    id: uid('op'),
    nombre: '',
    cliente: '',
    estado: 'identificada',
    fechaIdentificada: '',
    fechaLimitePropuesta: '',
    fechaPresentacion: '',
    fechaEntregaEstimada: '',
    responsableId: null,
    tipoCliente: 'externo_publico',
    enfoque: 'cuantitativo',
    valorEstimado: '',
    motivoNoPresentada: '',
    motivoResultado: '',
    notas: '',
    ...campos,
  };
  const validacion = validarOportunidad(candidata);
  if (!validacion.valido) return d;
  return {
    ...d,
    oportunidades: [...(Array.isArray(d.oportunidades) ? d.oportunidades : []), validacion.valor],
  };
};

export const updOportunidad = (id, patch) => (d) => {
  const actual = (d.oportunidades ?? []).find((item) => item.id === id);
  if (!actual || !patch || typeof patch !== 'object') return d;
  const validacion = validarOportunidad({ ...actual, ...patch });
  if (!validacion.valido) return d;
  return {
    ...d,
    oportunidades: patchList(d.oportunidades, id, validacion.valor),
  };
};

export const delOportunidad = (id) => (d) => {
  const oportunidad = (d.oportunidades ?? []).find((item) => item.id === id);
  const vinculada = oportunidad?.proyectoId
    || d.proyectos.some((proyecto) => proyecto.oportunidadId === id);
  if (!oportunidad || vinculada) return d;
  return {
    ...d,
    oportunidades: d.oportunidades.filter((item) => item.id !== id),
  };
};

export const convertirOportunidadEnProyecto = (oportunidadId, proyectoId) => (d) => {
  const oportunidad = (d.oportunidades ?? []).find((o) => o.id === oportunidadId);
  const oportunidadValida = validarOportunidad(oportunidad);
  const identidad = validarIdentidadProyecto(d, {
    id: proyectoId,
    nombre: oportunidadValida.valor.nombre,
    codigo: oportunidad?.codigoProyecto || `PROY-${new Date().getFullYear()}`,
  });
  if (
    !oportunidad
    || !oportunidadValida.valido
    || !identidad.valido
    || oportunidad.estado !== 'ganada'
    || !oportunidad.fechaEntregaEstimada
    || oportunidad.proyectoId
    || d.proyectos.some((p) => p.id === proyectoId)
  ) return d;
  const proyecto = {
    id: proyectoId,
    ...identidad.valor,
    cliente: oportunidadValida.valor.cliente,
    deadline: oportunidad.fechaEntregaEstimada,
    estado: 'iniciado',
    condicionOperativa: 'operativo',
    etapaEstudio: 'inicio',
    historialEtapasEstudio: [],
    etapaEstudioRevisionPendiente: false,
    etapaEstudioOrigen: 'captura',
    etapaPipeline: 'diseno',
    categoriaId: d.catalogos?.categorias?.[0]?.id ?? null,
    color: PALETA_ASIGNABLE[(d.proyectos.length + 2) % (PALETA_ASIGNABLE.length - 2)].hex,
    icono: 'FolderKanban',
    confianzaFin: 'estimada',
    propuestaTipo: oportunidad.enfoque === 'cualitativo' ? 'cualitativa' : oportunidad.enfoque === 'mixto' ? 'mixto' : 'otro',
    propuesta: oportunidad.notas || '',
    tipoProyecto: oportunidad.tipoCliente?.startsWith('interno') ? 'interno' : 'externo',
    gestionProyecto: '',
    driveUrl: '', cronogramaUrl: '',
    responsableIds: oportunidad.responsableId ? [oportunidad.responsableId] : [],
    asignaciones: oportunidad.responsableId ? [{ responsableId: oportunidad.responsableId, responsabilidad: 'coordina' }] : [],
    etapas: [], insumos: [], entregables: [], riesgos: [], controles: [], controlHistorial: [], desempeno: {},
    presupuesto: normalizarPresupuestoProyecto(),
    oportunidadId,
  };
  return {
    ...d,
    proyectos: [...d.proyectos, proyecto],
    oportunidades: d.oportunidades.map((o) => o.id === oportunidadId ? {
      ...o, estado: 'ganada', resultado: 'ganada', proyectoId,
    } : o),
  };
};

// Sub-listas del proyecto (etapas, insumos, entregables)
const SUBLISTAS_PROYECTO = new Set(['etapas', 'insumos', 'entregables']);
const ESTADOS_INSUMO = new Set(['pendiente', 'recibido']);
const ESTADOS_ENTREGABLE = new Set(ESTADO_ENTREGABLE);
const nombreSubValido = (nombre) => String(nombre ?? '').trim();
const normalizarSub = (key, item) => {
  const nombre = nombreSubValido(item?.nombre);
  if (!nombre || !SUBLISTAS_PROYECTO.has(key)) return null;
  if (key === 'etapas') {
    if (!fechaIsoValida(item.inicio) || !fechaIsoValida(item.fin) || item.inicio > item.fin) return null;
    return { id: item.id, nombre, inicio: item.inicio, fin: item.fin };
  }
  if (key === 'insumos') {
    if (!ESTADOS_INSUMO.has(item.estado)) return null;
    return { id: item.id, nombre, estado: item.estado };
  }
  if (!fechaIsoValida(item.fecha) || !ESTADOS_ENTREGABLE.has(item.estado)) return null;
  // El historial de transiciones de estado hace medible el ciclo de revisión
  // (cuántas veces volvió a revisión, cuánto tardó cada paso). Solo se
  // conservan entradas canónicas; nunca se inventa historia previa.
  const transiciones = (Array.isArray(item.transiciones) ? item.transiciones : [])
    .filter((paso) => ESTADOS_ENTREGABLE.has(paso?.de) && ESTADOS_ENTREGABLE.has(paso?.a) && typeof paso?.fecha === 'string');
  // Dueños del entregable: `responsableIds` es el equipo que lo trabaja y
  // `encargadoEntregaId` quien lo envía. `responsableId` legacy se sincroniza
  // como primero del equipo (compatibilidad). Un entregable cuelga de una macro
  // O de una micro (excluyente): el llamador garantiza la exclusividad.
  const responsableIds = Array.isArray(item.responsableIds)
    ? [...new Set(item.responsableIds.filter((id) => typeof id === 'string' && id))]
    : (item.responsableId ? [item.responsableId] : []);
  const encargadoEntregaId = typeof item.encargadoEntregaId === 'string' && item.encargadoEntregaId
    ? item.encargadoEntregaId : null;
  return {
    id: item.id,
    nombre,
    fecha: item.fecha,
    estado: item.estado,
    ...(item.microId ? { microId: item.microId } : item.macroId ? { macroId: item.macroId } : {}),
    ...(responsableIds.length ? { responsableIds, responsableId: responsableIds[0] } : {}),
    ...(encargadoEntregaId ? { encargadoEntregaId } : {}),
    ...(item.importSource ? { importSource: item.importSource } : {}),
    ...(transiciones.length ? { transiciones } : {}),
  };
};
const agregarSub = (pid, key, item) => (d) => {
  if (!proyectoOperativo(d, pid)) return d;
  const limpio = normalizarSub(key, item);
  if (!limpio) return d;
  return {
    ...d,
    proyectos: d.proyectos.map((proyecto) => proyecto.id === pid
      ? { ...proyecto, [key]: [...(proyecto[key] ?? []), limpio] } : proyecto),
  };
};
export const addEtapa = (pid, { nombre, inicio, fin }) =>
  agregarSub(pid, 'etapas', { id: uid('e'), nombre, inicio, fin });
export const addInsumo = (pid, nombre) =>
  agregarSub(pid, 'insumos', { id: uid('i'), nombre, estado: 'pendiente' });
export const addEntregable = (pid, { nombre, fecha, macroId = null, microId = null, responsableIds, responsableId, encargadoEntregaId = null }) => (d) => {
  const proyecto = proyectoOperativo(d, pid);
  // Excluyente: si viene micro, manda micro; si no, macro. La fecha sigue el fin
  // del padre (fin de la macro o último día laborable de la micro).
  const micro = microId ? d.micros.find((item) => item.id === microId && item.proyectoId === pid) : null;
  const macro = !micro && macroId ? d.macros.find((item) => item.id === macroId && item.proyectoId === pid) : null;
  if (!proyecto || (macroId && !micro && !macro) || (microId && !micro)) return d;
  // Regla estricta: la macro con micros no recibe entregables directos; deben
  // colgar de una micro. Solo la macro-hoja los acepta a su nivel.
  if (macro && macroTieneMicros(d, macro.id)) return d;
  const fechaPadre = micro ? rangoMicro(micro).fin : macro?.fin;
  const equipo = responsablesSeguros(d, Array.isArray(responsableIds)
    ? responsableIds : (responsableId ? [responsableId] : []));
  const encargado = encargadoEntregaId && responsablesSeguros(d, [encargadoEntregaId]).length ? encargadoEntregaId : null;
  const limpio = normalizarSub('entregables', {
    id: uid('d'), nombre, fecha: fechaPadre ?? fecha, estado: 'pendiente',
    ...(micro ? { microId: micro.id } : macro ? { macroId: macro.id } : {}),
    ...(equipo.length ? { responsableIds: equipo } : {}),
    ...(encargado ? { encargadoEntregaId: encargado } : {}),
  });
  if (!limpio) return d;
  return {
    ...d,
    proyectos: d.proyectos.map((item) => item.id === pid
      ? { ...item, entregables: [...(item.entregables ?? []), limpio] }
      : item),
  };
};

export const updSub = (pid, key, id, patch) => (d) => {
  const proyecto = proyectoOperativo(d, pid);
  const actual = SUBLISTAS_PROYECTO.has(key) ? proyecto?.[key]?.find((item) => item.id === id) : null;
  const candidata = actual ? { ...actual, ...patch, id } : null;
  // Padre del entregable (macro o micro, excluyente). Un patch que fija uno
  // limpia el otro; la fecha sigue el fin del padre vigente.
  let vinculoEntregable = {};
  if (key === 'entregables' && candidata) {
    let macroId = candidata.macroId ?? null;
    let microId = candidata.microId ?? null;
    if (Object.hasOwn(patch, 'macroId')) { macroId = patch.macroId ?? null; if (macroId) microId = null; }
    if (Object.hasOwn(patch, 'microId')) { microId = patch.microId ?? null; if (microId) macroId = null; }
    const macro = macroId ? d.macros.find((item) => item.id === macroId && item.proyectoId === pid) : null;
    const micro = microId ? d.micros.find((item) => item.id === microId && item.proyectoId === pid) : null;
    if ((macroId && !macro) || (microId && !micro)) return d;
    // Regla estricta: un entregable no puede repuntar a una macro con micros;
    // su hogar válido es una micro (o una macro-hoja).
    if (macro && macroTieneMicros(d, macro.id)) return d;
    vinculoEntregable = micro
      ? { microId: micro.id, macroId: null, fecha: rangoMicro(micro).fin }
      : macro
        ? { macroId: macro.id, microId: null, fecha: macro.fin }
        : { macroId: null, microId: null };
    if (Object.hasOwn(patch, 'responsableIds') || Object.hasOwn(patch, 'responsableId')) {
      const equipo = responsablesSeguros(d, Array.isArray(candidata.responsableIds)
        ? candidata.responsableIds : (candidata.responsableId ? [candidata.responsableId] : []));
      vinculoEntregable = { ...vinculoEntregable, responsableIds: equipo, responsableId: equipo[0] ?? null };
    }
    if (Object.hasOwn(patch, 'encargadoEntregaId')) {
      vinculoEntregable = {
        ...vinculoEntregable,
        encargadoEntregaId: patch.encargadoEntregaId && responsablesSeguros(d, [patch.encargadoEntregaId]).length
          ? patch.encargadoEntregaId : null,
      };
    }
  }
  const cambiaEstadoEntregable = key === 'entregables' && candidata
    && typeof patch?.estado === 'string' && patch.estado !== actual?.estado;
  const limpio = candidata ? normalizarSub(key, {
    ...candidata,
    ...vinculoEntregable,
    ...(actual?.importSource ? { importSource: actual.importSource } : {}),
    ...(cambiaEstadoEntregable ? {
      transiciones: [
        ...(Array.isArray(actual.transiciones) ? actual.transiciones : []),
        { de: actual.estado, a: patch.estado, fecha: new Date().toISOString() },
      ],
    } : {}),
  }) : null;
  if (!proyecto || !actual || !limpio) return d;
  // El vínculo de un entregable es excluyente: al repuntar de macro a micro
  // (o al soltarlo) hay que sobreescribir el padre anterior con null, porque
  // patchList fusiona y normalizarSub omite el campo ausente.
  const limpioFinal = key === 'entregables'
    ? { ...limpio, macroId: limpio.macroId ?? null, microId: limpio.microId ?? null }
    : limpio;
  return {
    ...d,
    proyectos: d.proyectos.map((item) => item.id === pid
      ? { ...item, [key]: patchList(item[key], id, limpioFinal) } : item),
  };
};

// Confirma como entregado lo que una nota dijo que se envió. Es la acción
// explícita que cierra el circuito reunión → entregable: el paso queda con la
// fecha en que se dijo (no la del clic) y con la nota que lo respalda. Sin una
// nota del proyecto que lo nombre, no hace nada.
export const marcarEntregadoSegunNota = ({ proyectoId, entregableId, entradaId }) => (d) => {
  const nota = (d.bitacora ?? []).find((entrada) => entrada.id === entradaId && entrada.proyectoId === proyectoId);
  const proyecto = (d.proyectos ?? []).find((item) => item.id === proyectoId);
  const entregable = proyecto?.entregables?.find((item) => item.id === entregableId);
  if (!nota || !entregable || entregable.estado === 'entregado'
    || !String(nota.texto).includes(`(entregable:${entregableId})`)) return d;
  const siguiente = updSub(proyectoId, 'entregables', entregableId, { estado: 'entregado' })(d);
  if (siguiente === d) return d;
  return {
    ...siguiente,
    proyectos: siguiente.proyectos.map((item) => (item.id !== proyectoId ? item : {
      ...item,
      entregables: item.entregables.map((sub) => {
        if (sub.id !== entregableId || !Array.isArray(sub.transiciones)) return sub;
        const transiciones = [...sub.transiciones];
        transiciones[transiciones.length - 1] = {
          ...transiciones.at(-1), fecha: `${nota.fecha}T12:00:00.000Z`, origenEntradaId: nota.id,
        };
        return { ...sub, transiciones };
      }),
    })),
  };
};
export const delSub = (pid, key, id) => (d) => {
  const proyecto = proyectoOperativo(d, pid);
  if (!proyecto || !SUBLISTAS_PROYECTO.has(key) || !proyecto[key]?.some((item) => item.id === id)) return d;
  return {
    ...d,
    proyectos: d.proyectos.map((item) => item.id === pid
      ? { ...item, [key]: item[key].filter((sub) => sub.id !== id) } : item),
  };
};

// Macros y micros. La precedencia usa una clave tipada (macro:id | micro:id)
// para que el vínculo sobreviva a cambios de nombre y nunca cruce proyectos.
const claveActividadCronograma = (kind, id) => `${kind}:${id}`;
const actividadPorClave = (d, clave) => {
  const [kind, id, extra] = String(clave ?? '').split(':');
  if (extra || !id) return null;
  if (kind === 'macro') return d.macros.find((item) => item.id === id) ?? null;
  if (kind === 'micro') return d.micros.find((item) => item.id === id) ?? null;
  return null;
};
const predecesoraSegura = (d, proyectoId, propiaClave, candidata) => {
  if (!candidata) return null;
  const visitadas = new Set();
  let cursor = candidata;
  while (cursor) {
    if (cursor === propiaClave || visitadas.has(cursor)) return null;
    visitadas.add(cursor);
    const actividad = actividadPorClave(d, cursor);
    if (!actividad || actividad.proyectoId !== proyectoId) return null;
    cursor = actividad.predecesoraClave ?? null;
  }
  return candidata;
};
const limpiarPredecesoraEliminada = (lista, clave) => lista.map((item) =>
  item.predecesoraClave === clave ? { ...item, predecesoraClave: null } : item);

// Esfuerzo declarado: sólo valores canónicos o ausencia.
const esfuerzoSeguro = (valor) => (ESFUERZO_ACTIVIDAD.includes(valor) ? valor : null);
// Esfuerzo por persona: se conservan sólo entradas de responsables activos con
// un nivel válido. Un mapa vacío colapsa a null (la actividad cae al fallback).
const esfuerzoPorResponsableSeguro = (d, mapa) => {
  if (!mapa || typeof mapa !== 'object' || Array.isArray(mapa)) return null;
  const activos = new Set((d.responsables ?? [])
    .filter((responsable) => responsable?.id && responsable.estado !== 'retirado')
    .map((responsable) => responsable.id));
  const salida = {};
  for (const [id, nivel] of Object.entries(mapa)) {
    if (activos.has(id) && ESFUERZO_ACTIVIDAD.includes(nivel)) salida[id] = nivel;
  }
  return Object.keys(salida).length ? salida : null;
};
// Responsables múltiples: `responsableIds` es la fuente y `responsableId` se
// sincroniza como primero de la lista (compatibilidad). Un patch legacy que
// sólo trae `responsableId` reescribe la lista para que no quede desfasada.
const responsablesSeguros = (d, ids) => {
  const activos = new Set((d.responsables ?? [])
    .filter((responsable) => responsable?.id && responsable.estado !== 'retirado')
    .map((responsable) => responsable.id));
  return [...new Set((Array.isArray(ids) ? ids : []).filter((id) => activos.has(id)))];
};
const patchResponsablesActividad = (d, patch) => {
  if (Object.hasOwn(patch, 'responsableIds')) {
    const ids = responsablesSeguros(d, patch.responsableIds);
    return { ...patch, responsableIds: ids, responsableId: ids[0] ?? null };
  }
  if (Object.hasOwn(patch, 'responsableId')) {
    return { ...patch, responsableIds: patch.responsableId ? [patch.responsableId] : [] };
  }
  return patch;
};

export const addMacro = ({ proyectoId, etapaId, nombre, inicio, fin, responsableId, responsableIds, esfuerzo, esfuerzoPorResponsable, predecesoraClave }) => (d) => {
  if (!proyectoOperativo(d, proyectoId) || !macroValida({ inicio, fin })) return d;
  const id = uid('m');
  const propiaClave = claveActividadCronograma('macro', id);
  const responsables = patchResponsablesActividad(d, { responsableId, ...(responsableIds ? { responsableIds } : {}) });
  const epr = esfuerzoPorResponsableSeguro(d, esfuerzoPorResponsable);
  return {
    ...d,
    macros: [...d.macros, {
      id, proyectoId, etapaId, nombre, inicio, fin, estado: 'pendiente',
      responsableId: responsables.responsableId ?? null,
      responsableIds: responsables.responsableIds ?? [],
      // Una macro recién creada es hoja: puede declarar esfuerzo (por persona,
      // y el escalar como fallback compartido).
      ...(esfuerzoSeguro(esfuerzo) ? { esfuerzo: esfuerzoSeguro(esfuerzo) } : {}),
      ...(epr ? { esfuerzoPorResponsable: epr } : {}),
      predecesoraClave: predecesoraSegura(d, proyectoId, propiaClave, predecesoraClave),
    }],
  };
};
export const updMacro = (id, patch) => (d) => {
  const actual = d.macros.find((item) => item.id === id);
  if (!actual || !proyectoOperativo(d, actual.proyectoId) || !macroValida({ ...actual, ...patch })) return d;
  if (patch.estado === 'hecha' && bloqueoFinalizacionMacro(d, id).bloqueada) return d;
  // Regla estructural del esfuerzo: la macro con micros no lo declara — el
  // esfuerzo vive en cada micro. Sólo la macro-hoja acepta el campo.
  let patchConReglas = patchResponsablesActividad(d, patch);
  if (Object.hasOwn(patchConReglas, 'esfuerzo')) {
    patchConReglas = macroTieneMicros(d, id)
      ? (({ esfuerzo: _ignorado, ...resto }) => resto)(patchConReglas)
      : { ...patchConReglas, esfuerzo: esfuerzoSeguro(patchConReglas.esfuerzo) };
  }
  if (Object.hasOwn(patchConReglas, 'esfuerzoPorResponsable')) {
    patchConReglas = macroTieneMicros(d, id)
      ? (({ esfuerzoPorResponsable: _ignoradoEpr, ...resto }) => resto)(patchConReglas)
      : { ...patchConReglas, esfuerzoPorResponsable: esfuerzoPorResponsableSeguro(d, patchConReglas.esfuerzoPorResponsable) };
  }
  const patchEstadoSeguro = limpiarRealizacionSiSeReabre(patchConReglas);
  const limpio = Object.hasOwn(patchEstadoSeguro, 'predecesoraClave') ? {
    ...patchEstadoSeguro,
    predecesoraClave: predecesoraSegura(
      d, actual.proyectoId, claveActividadCronograma('macro', id), patchEstadoSeguro.predecesoraClave
    ),
  } : patchEstadoSeguro;
  const macros = patchList(d.macros, id, limpio);
  const fin = limpio.fin ?? actual.fin;
  const proyectos = fin === actual.fin ? d.proyectos : d.proyectos.map((proyecto) => (
    proyecto.id === actual.proyectoId
      ? {
        ...proyecto,
        entregables: (proyecto.entregables ?? []).map((entregable) =>
          entregable.macroId === id ? { ...entregable, fecha: fin } : entregable),
      }
      : proyecto
  ));
  return { ...d, macros, proyectos };
};
export const delMacro = (id) => (d) => {
  const actual = d.macros.find((item) => item.id === id);
  if (!actual || !proyectoOperativo(d, actual.proyectoId)) return d;
  return {
    ...d,
    proyectos: d.proyectos.map((proyecto) => proyecto.id === actual.proyectoId
      ? {
        ...proyecto,
        entregables: (proyecto.entregables ?? []).map((entregable) =>
          entregable.macroId === id ? { ...entregable, macroId: null, fecha: actual.fin } : entregable),
      }
      : proyecto),
    macros: limpiarPredecesoraEliminada(d.macros.filter((m) => m.id !== id), claveActividadCronograma('macro', id)),
    micros: limpiarPredecesoraEliminada(
      d.micros.map((mi) => (mi.macroId === id ? { ...mi, macroId: null } : mi)),
      claveActividadCronograma('macro', id)
    ),
  };
};

// ---- reordenamiento por arrastre (Plan de trabajo) ----
// Reacomoda el subconjunto de `lista` que cumple `pertenece` según `ordenIds`,
// preservando las posiciones de los elementos ajenos: los slots del subconjunto
// se rellenan en el nuevo orden. Si `ordenIds` no cubre exactamente ese
// subconjunto, devuelve la lista original sin cambios (referencia intacta).
function reordenarSubconjunto(lista, pertenece, ordenIds) {
  const seleccion = lista.filter(pertenece);
  if (seleccion.length !== ordenIds.length) return lista;
  if (new Set(ordenIds).size !== ordenIds.length) return lista;
  const porId = new Map(seleccion.map((item) => [item.id, item]));
  if (ordenIds.some((id) => !porId.has(id))) return lista;
  const cola = ordenIds.map((id) => porId.get(id));
  let cursor = 0;
  return lista.map((item) => (pertenece(item) ? cola[cursor++] : item));
}

export const reordenarEtapas = (pid, ordenIds) => (d) => {
  const proyecto = proyectoOperativo(d, pid);
  if (!proyecto) return d;
  const etapas = reordenarSubconjunto(proyecto.etapas ?? [], () => true, ordenIds);
  if (etapas === (proyecto.etapas ?? [])) return d;
  return {
    ...d,
    proyectos: d.proyectos.map((item) => (item.id === pid ? { ...item, etapas } : item)),
  };
};

export const reordenarMacros = (pid, etapaId, ordenIds) => (d) => {
  if (!proyectoOperativo(d, pid)) return d;
  const macros = reordenarSubconjunto(d.macros, (m) => m.proyectoId === pid && m.etapaId === etapaId, ordenIds);
  return macros === d.macros ? d : { ...d, macros };
};

export const reordenarMicros = (pid, macroId, ordenIds) => (d) => {
  if (!proyectoOperativo(d, pid)) return d;
  const micros = reordenarSubconjunto(d.micros, (mi) => mi.proyectoId === pid && mi.macroId === macroId, ordenIds);
  return micros === d.micros ? d : { ...d, micros };
};

export const addMicro = ({ proyectoId, macroId, nombre, fecha, dias, responsableId, responsableIds, esfuerzo, esfuerzoPorResponsable, predecesoraClave }) => (d) => {
  if (!proyectoOperativo(d, proyectoId) || !microValida({ fecha, dias })) return d;
  const id = uid('mi');
  const propiaClave = claveActividadCronograma('micro', id);
  const responsables = patchResponsablesActividad(d, { responsableId, ...(responsableIds ? { responsableIds } : {}) });
  const epr = esfuerzoPorResponsableSeguro(d, esfuerzoPorResponsable);
  // Al nacer la primera micro, el esfuerzo declarado en la macro deja de
  // aplicar (pasa a vivir en las micros): se limpia de forma trazable, tanto el
  // escalar legacy como el mapa por persona.
  const macros = macroId && d.macros.some((m) => m.id === macroId && (m.esfuerzo || m.esfuerzoPorResponsable))
    ? d.macros.map((m) => (m.id === macroId
      ? (({ esfuerzo: _retirado, esfuerzoPorResponsable: _retiradoEpr, ...resto }) => resto)(m)
      : m))
    : d.macros;
  return {
    ...d,
    macros,
    micros: [...d.micros, {
      id, proyectoId, macroId: macroId ?? null, nombre, fecha, dias, estado: 'pendiente',
      responsableId: responsables.responsableId ?? null,
      responsableIds: responsables.responsableIds ?? [],
      ...(esfuerzoSeguro(esfuerzo) ? { esfuerzo: esfuerzoSeguro(esfuerzo) } : {}),
      ...(epr ? { esfuerzoPorResponsable: epr } : {}),
      predecesoraClave: predecesoraSegura(d, proyectoId, propiaClave, predecesoraClave),
    }],
  };
};
export const updMicro = (id, patch) => (d) => {
  const actual = d.micros.find((item) => item.id === id);
  if (!actual || !proyectoOperativo(d, actual.proyectoId) || !microValida({ ...actual, ...patch })) return d;
  if (patch.estado === 'hecha' && bloqueoFinalizacionActividad(d, 'micro', id).bloqueada) return d;
  let patchConReglas = patchResponsablesActividad(d, patch);
  if (Object.hasOwn(patchConReglas, 'esfuerzo')) {
    patchConReglas = { ...patchConReglas, esfuerzo: esfuerzoSeguro(patchConReglas.esfuerzo) };
  }
  if (Object.hasOwn(patchConReglas, 'esfuerzoPorResponsable')) {
    patchConReglas = { ...patchConReglas, esfuerzoPorResponsable: esfuerzoPorResponsableSeguro(d, patchConReglas.esfuerzoPorResponsable) };
  }
  const patchEstadoSeguro = limpiarRealizacionSiSeReabre(patchConReglas);
  const limpio = Object.hasOwn(patchEstadoSeguro, 'predecesoraClave') ? {
    ...patchEstadoSeguro,
    predecesoraClave: predecesoraSegura(
      d, actual.proyectoId, claveActividadCronograma('micro', id), patchEstadoSeguro.predecesoraClave
    ),
  } : patchEstadoSeguro;
  const micros = patchList(d.micros, id, limpio);
  // Si la reprogramación mueve el fin de la micro, sus entregables siguen esa
  // fecha (espejo de la macro).
  const microActualizada = micros.find((mi) => mi.id === id);
  const finNuevo = microActualizada ? rangoMicro(microActualizada).fin : null;
  const finPrevio = rangoMicro(actual).fin;
  const proyectos = !finNuevo || finNuevo === finPrevio ? d.proyectos : d.proyectos.map((proyecto) => (
    proyecto.id === actual.proyectoId
      ? {
        ...proyecto,
        entregables: (proyecto.entregables ?? []).map((entregable) =>
          entregable.microId === id ? { ...entregable, fecha: finNuevo } : entregable),
      }
      : proyecto
  ));
  return { ...d, micros, proyectos };
};

export const confirmarActividadRealizada = ({ kind, id, ...realizacion }) => (d) => {
  const coleccion = coleccionActividad(kind);
  const actual = coleccion ? d[coleccion]?.find((item) => item.id === id) : null;
  if (!actual || !proyectoOperativo(d, actual.proyectoId)) return d;
  if (bloqueoFinalizacionActividad(d, kind, id).bloqueada) return d;

  const responsablesPermitidos = new Set(
    (d.responsables ?? [])
      .filter((responsable) => responsable?.id && responsable.estado !== 'retirado')
      .map((responsable) => responsable.id)
  );
  const registro = normalizarRealizacion(realizacion, { responsablesPermitidos });
  if (!registro) return d;

  return {
    ...d,
    [coleccion]: patchList(d[coleccion], id, { estado: 'hecha', realizacion: registro }),
  };
};

export const reabrirActividadRealizada = ({ kind, id }) => (d) => {
  const coleccion = coleccionActividad(kind);
  const actual = coleccion ? d[coleccion]?.find((item) => item.id === id) : null;
  if (!actual || actual.estado !== 'hecha' || !proyectoOperativo(d, actual.proyectoId)) return d;
  return { ...d, [coleccion]: patchList(d[coleccion], id, { estado: 'pendiente', realizacion: null }) };
};

export const cambiarEstadoActividadAbierta = ({ kind, id, estado }) => (d) => {
  const coleccion = coleccionActividad(kind);
  const actual = coleccion ? d[coleccion]?.find((item) => item.id === id) : null;
  if (
    !actual
    || actual.estado === 'hecha'
    || !['pendiente', 'en_curso'].includes(estado)
    || !proyectoOperativo(d, actual.proyectoId)
  ) return d;
  return { ...d, [coleccion]: patchList(d[coleccion], id, { estado, realizacion: null }) };
};
export const delMicro = (id) => (d) => {
  const actual = d.micros.find((item) => item.id === id);
  if (!actual || !proyectoOperativo(d, actual.proyectoId)) return d;
  const finMicro = rangoMicro(actual).fin;
  return {
    ...d,
    // Espejo del borrado de macro: los entregables que colgaban del micro pasan
    // a compromiso externo con su última fecha, sin quedar con puntero muerto.
    proyectos: d.proyectos.map((proyecto) => proyecto.id === actual.proyectoId
      ? {
        ...proyecto,
        entregables: (proyecto.entregables ?? []).map((entregable) =>
          entregable.microId === id ? { ...entregable, microId: null, fecha: finMicro } : entregable),
      }
      : proyecto),
    macros: limpiarPredecesoraEliminada(d.macros, claveActividadCronograma('micro', id)),
    micros: limpiarPredecesoraEliminada(
      d.micros.filter((m) => m.id !== id), claveActividadCronograma('micro', id)
    ),
  };
};

// Las propuestas de capacidad son optimistas: solo se aplican si las fechas
// originales siguen vigentes. La misma transacción deja la decisión en la
// bitácora para que una reprogramación nunca sea un cambio anónimo.
export const aplicarReprogramacionCarga = (sugerencia, fecha) => (d) => {
  const lista = sugerencia?.kind === 'macro' ? d.macros : sugerencia?.kind === 'micro' ? d.micros : null;
  const tarea = lista?.find((item) => item.id === sugerencia.tareaId);
  const proyecto = d.proyectos.find((item) => item.id === sugerencia?.proyectoId);
  const esReasignacion = sugerencia?.tipoAjuste === 'reasignar';
  const fechasValidas = /^\d{4}-\d{2}-\d{2}$/.test(sugerencia?.propuesta?.inicio ?? '')
    && /^\d{4}-\d{2}-\d{2}$/.test(sugerencia?.propuesta?.fin ?? '')
    && sugerencia.propuesta.inicio <= sugerencia.propuesta.fin
    && (!proyecto?.deadline || sugerencia.propuesta.fin <= proyecto.deadline);
  const fechasVigentes = sugerencia?.kind === 'macro'
    ? tarea?.inicio === sugerencia.original?.inicio && tarea?.fin === sugerencia.original?.fin
    : tarea?.fecha === sugerencia?.original?.inicio;
  const responsableDestino = esReasignacion
    ? d.responsables.find((item) => item.id === sugerencia.responsableDestinoId) : null;
  const responsableOrigen = d.responsables.find((item) => item.id === tarea?.responsableId);
  const equipoIds = new Set([
    ...(proyecto?.responsableIds ?? []),
    ...(proyecto?.asignaciones ?? []).map((item) => item.responsableId),
  ]);
  const reasignacionValida = !esReasignacion || (
    responsableDestino
    && responsableOrigen?.rol
    && responsableDestino.rol === responsableOrigen.rol
    && equipoIds.has(responsableDestino.id)
  );
  if (
    !tarea || !proyecto || !fechasValidas || !fechasVigentes || !reasignacionValida
    || tarea.proyectoId !== proyecto.id || tarea.responsableId !== sugerencia.responsableId
  ) return d;

  const patch = esReasignacion ? { responsableId: responsableDestino.id }
    : sugerencia.kind === 'macro'
      ? { inicio: sugerencia.propuesta.inicio, fin: sugerencia.propuesta.fin }
      : { fecha: sugerencia.propuesta.inicio };
  const actualizadas = patchList(lista, tarea.id, patch);
  const accion = esReasignacion
    ? `se reasignó de ${responsableOrigen.nombre} a ${responsableDestino.nombre}, conservando sus fechas ${sugerencia.original.inicio}–${sugerencia.original.fin}`
    : `se movió de ${sugerencia.original.inicio}–${sugerencia.original.fin} a ${sugerencia.propuesta.inicio}–${sugerencia.propuesta.fin} (+${sugerencia.desplazamientoDias} días)`;
  const texto = `Ajuste por capacidad: “${tarea.nombre}” ${accion}. La decisión reduce el exceso estimado de ${sugerencia.excesoPortafolioAntes} a ${sugerencia.excesoPortafolioDespues} días-persona${sugerencia.lineaBaseAfectada ? ' y modifica la comparación con la línea base' : ''}.`;
  return {
    ...d,
    ...(sugerencia.kind === 'macro' ? {
      macros: actualizadas,
      proyectos: d.proyectos.map((item) => item.id === proyecto.id
        ? {
          ...item,
          entregables: (item.entregables ?? []).map((entregable) =>
            entregable.macroId === tarea.id
              ? { ...entregable, fecha: patch.fin ?? tarea.fin }
              : entregable),
        }
        : item),
    } : { micros: actualizadas }),
    bitacora: [...d.bitacora, {
      id: uid('b'), proyectoId: proyecto.id, tipo: 'decision', texto,
      autorId: tarea.responsableId ?? null, fecha,
    }],
  };
};

// Bitácora
export const entradaBitacoraEditable = (entrada) => Boolean(
  entrada && typeof entrada === 'object'
  && !Object.keys(entrada).some((clave) => clave.startsWith('origen'))
);

const normalizarEntradaManual = (d, entrada, { autorSinCambios = false } = {}) => {
  const tipo = TIPOS_ENTRADA.includes(entrada?.tipo)
    ? entrada.tipo : null;
  const texto = String(entrada?.texto ?? '').trim().slice(0, 3_000);
  const autorValido = entrada?.autorId == null
    || (autorSinCambios && (d.responsables ?? []).some((persona) => persona.id === entrada.autorId))
    || responsablesActivos(d).some((persona) => persona.id === entrada.autorId);
  if (!proyectoOperativo(d, entrada?.proyectoId) || !tipo || !texto || !fechaIsoValida(entrada?.fecha) || !autorValido) return null;
  return {
    id: entrada.id,
    proyectoId: entrada.proyectoId,
    tipo,
    texto,
    autorId: entrada.autorId ?? null,
    fecha: entrada.fecha,
    // El vínculo con la sesión de reunión es metadata: no se edita desde la
    // bitácora, pero editar la nota no debe desprenderla de su reunión.
    ...(entrada.reunionId ? { reunionId: entrada.reunionId } : {}),
    // Reunión particular: su título y el texto pegado del que salió la nota
    // (transcripción o resumen). También son metadata de la sesión.
    ...(entrada.reunionId && String(entrada.titulo ?? '').trim()
      ? { titulo: String(entrada.titulo).replace(/\s+/g, ' ').trim().slice(0, 160) } : {}),
    ...(entrada.reunionId && String(entrada.fuente ?? '').trim()
      ? { fuente: String(entrada.fuente).trim().slice(0, 60_000) } : {}),
  };
};

export const addEntrada = ({ proyectoId, tipo, texto, autorId, fecha }) => (d) => {
  const entrada = normalizarEntradaManual(d, { id: uid('b'), proyectoId, tipo, texto, autorId, fecha });
  return entrada ? { ...d, bitacora: [...d.bitacora, entrada] } : d;
};
// Reunión interna: una sola sesión deja memoria en varios proyectos a la vez.
// Todas las notas comparten `reunionId`, que es lo que convierte un puñado de
// entradas sueltas en una sesión legible como unidad. Se pliega en una única
// transición para que el guardado sea atómico y los proyectos sin nota no
// ensucien la bitácora.
// `reunionId` llega solo al completar una sesión ya registrada; en ese caso los
// proyectos que ya tienen nota en esa reunión se ignoran, para que completar no
// pueda duplicar la memoria de un proyecto.
// `arrastres`: pendientes de la sesión anterior que se trajeron a esta
// ({ entradaId, indice, texto }). El original queda «Arrastrado · fecha» para
// que no se cuente dos veces, pero solo si su texto sigue en la nota nueva del
// mismo proyecto: si se borró al redactar, el pendiente sigue donde estaba.
// `titulo` y `fuente` solo los trae una reunión particular (F4c): con título,
// la sesión se lee como «Reunión particular · <título>» y no cuenta como
// reunión de estatus.
export const addEntradasReunion = ({ fecha, autorId, notas, reunionId = null, arrastres = [], titulo = '', fuente = '' }) => (d) => {
  if (!Array.isArray(notas)) return d;
  const sesionId = reunionId ?? uid('reu');
  const yaCubiertos = new Set(reunionId
    ? d.bitacora.filter((entrada) => entrada.reunionId === reunionId).map((entrada) => entrada.proyectoId)
    : []);
  const entradas = notas
    .filter((nota) => !yaCubiertos.has(nota?.proyectoId))
    .map((nota) => normalizarEntradaManual(d, {
      id: uid('b'),
      proyectoId: nota?.proyectoId,
      tipo: 'reunion',
      texto: nota?.texto,
      autorId,
      fecha,
      reunionId: sesionId,
      titulo,
      fuente,
    }))
    .filter(Boolean);
  if (!entradas.length) return d;
  const textoNuevoPorProyecto = new Map(entradas.map((entrada) => [entrada.proyectoId, entrada.texto]));
  const pieza = referenciaComoTexto('estado', `arrastrado@${fecha}`, `Arrastrado · ${fmtCorto(fecha)}`);
  const porEntrada = new Map();
  for (const arrastre of Array.isArray(arrastres) ? arrastres : []) {
    const original = d.bitacora.find((entrada) => entrada.id === arrastre?.entradaId);
    const nuevo = original && textoNuevoPorProyecto.get(original.proyectoId);
    if (!nuevo || !entradaBitacoraEditable(original) || !String(nuevo).includes(String(arrastre.texto).trim())) continue;
    if (!porEntrada.has(original.id)) porEntrada.set(original.id, []);
    porEntrada.get(original.id).push(Number(arrastre.indice));
  }
  const bitacora = d.bitacora.map((entrada) => {
    const indices = porEntrada.get(entrada.id);
    if (!indices) return entrada;
    const texto = indices.reduce((acumulado, indice) => anotarEnCompromiso(acumulado, indice, pieza), entrada.texto);
    return texto === entrada.texto ? entrada : { ...entrada, texto };
  });
  return { ...d, bitacora: [...bitacora, ...entradas] };
};

// El seguimiento de un asunto (estado, dueño, próxima revisión) es gestión, no
// contenido: se puede mover aunque la entrada sea derivada y su texto no se
// pueda tocar —un plan de recuperación se resuelve, no se reescribe—. Por eso
// viaja en un cambio propio y nunca mezclado con edición del texto.
const CAMPOS_SEGUIMIENTO = new Set(['seguimientoEstado', 'seguimientoResponsableId', 'seguimientoFecha']);
const ESTADOS_SEGUIMIENTO = new Set(['requiere_accion', 'en_seguimiento', 'resuelto', 'registrado']);

const seguimientoValido = (d, patch) => {
  if (Object.hasOwn(patch, 'seguimientoEstado') && !ESTADOS_SEGUIMIENTO.has(patch.seguimientoEstado)) return false;
  if (Object.hasOwn(patch, 'seguimientoResponsableId') && patch.seguimientoResponsableId !== null
    && !responsablesActivos(d).some((persona) => persona.id === patch.seguimientoResponsableId)) return false;
  if (Object.hasOwn(patch, 'seguimientoFecha') && patch.seguimientoFecha !== null
    && !fechaIsoValida(patch.seguimientoFecha)) return false;
  return true;
};

export const updEntrada = (id, patch) => (d) => {
  const actual = d.bitacora.find((entrada) => entrada.id === id);
  if (!actual || !patch || typeof patch !== 'object') return d;
  const claves = Object.keys(patch);
  if (claves.length && claves.every((clave) => CAMPOS_SEGUIMIENTO.has(clave))) {
    if (!proyectoOperativo(d, actual.proyectoId) || !seguimientoValido(d, patch)) return d;
    return { ...d, bitacora: patchList(d.bitacora, id, patch) };
  }
  if (!entradaBitacoraEditable(actual)) return d;
  const permitidas = new Set(['proyectoId', 'tipo', 'texto', 'autorId', 'fecha']);
  if (Object.keys(patch).some((clave) => !permitidas.has(clave))) return d;
  const entrada = normalizarEntradaManual(d, { ...actual, ...patch }, {
    autorSinCambios: !Object.hasOwn(patch, 'autorId'),
  });
  return entrada ? { ...d, bitacora: patchList(d.bitacora, id, entrada) } : d;
};
export const delEntrada = (id) => (d) => {
  const actual = d.bitacora.find((entrada) => entrada.id === id);
  if (!entradaBitacoraEditable(actual) || !proyectoOperativo(d, actual?.proyectoId)) return d;
  return { ...d, bitacora: d.bitacora.filter((entrada) => entrada.id !== id) };
};

// Convierte una señal de salud en un circuito de gestión completo. La entrada
// de bitácora es la fuente de seguimiento; el evento únicamente reserva el
// punto de control en agenda y conserva el vínculo para evitar duplicados.
export const activarPlanRecuperacion = ({ proyectoId, factorId, puntaje, accion, fecha }) => (d) => {
  const proyecto = d.proyectos.find((item) => item.id === proyectoId);
  const plan = planRecuperacion(factorId);
  if (!proyecto || proyectoFinalizado(proyecto) || !plan || !/^\d{4}-\d{2}-\d{2}$/.test(fecha ?? '')) return d;
  const clave = `salud:${proyectoId}:${factorId}`;
  const abierto = (d.bitacora ?? []).some((entrada) =>
    entrada.origenSalud?.clave === clave
    && ['requiere_accion', 'en_seguimiento'].includes(entrada.seguimientoEstado));
  if (abierto) return d;

  const responsableId = proyecto.asignaciones?.find((item) => item.responsabilidad === 'coordina')?.responsableId
    ?? proyecto.responsableIds?.[0]
    ?? null;
  const accionLimpia = String(accion ?? plan.accion).trim().slice(0, 360) || plan.accion;
  const revision = fechaRevisionPlan(factorId, fecha);
  const bitacoraId = uid('b');
  const eventoId = uid('ev');
  const origenSalud = {
    tipo: 'salud-proyecto', clave, factorId,
    puntaje: Math.max(0, Math.min(100, Math.round(Number(puntaje) || 0))),
    creadoEn: fecha,
  };
  return {
    ...d,
    bitacora: [...(d.bitacora ?? []), {
      id: bitacoraId, proyectoId, tipo: 'decision', fecha, autorId: responsableId,
      texto: `Plan de recuperación activado · ${plan.label}: ${accionLimpia}`,
      seguimientoEstado: 'en_seguimiento', seguimientoFecha: revision,
      seguimientoResponsableId: responsableId, origenSalud,
    }],
    eventos: [...(d.eventos ?? []), {
      id: eventoId, titulo: `Control de recuperación · ${proyecto.codigo || proyecto.nombre}`,
      tipo: 'recordatorio', fecha: revision, horaInicio: '', horaFin: '', proyectoId,
      responsableIds: responsableId ? [responsableId] : [], descripcion: accionLimpia,
      ubicacion: '', enlace: '', recurrencia: 'ninguna', recurrenciaHasta: '',
      recordatorioMinutos: 60, estado: 'pendiente',
      origenSalud: { ...origenSalud, bitacoraId },
    }],
  };
};

// Eventos editables. El resto del calendario se deriva automáticamente del
// cronograma y, por ello, se edita desde la ficha del proyecto.
export const addEvento = (campos) => (d) => {
  if (!horarioEventoValido(campos ?? {})) return d;
  if (campos?.proyectoId && !proyectoOperativo(d, campos.proyectoId)) return d;
  return {
    ...d,
    eventos: [...d.eventos, {
    id: uid('ev'),
    titulo: '',
    tipo: 'reunion',
    fecha: '',
    horaInicio: '',
    horaFin: '',
    proyectoId: null,
    responsableIds: [],
    descripcion: '',
    ubicacion: '',
    enlace: '',
    recurrencia: 'ninguna',
    recurrenciaHasta: '',
    recordatorioMinutos: 0,
    estado: 'pendiente',
      ...campos,
    }],
  };
};
// Lleva al calendario una reunión que quedó acordada en un acta. El evento
// guarda de qué nota y línea vino (`origenReunion`) para no agendarla dos
// veces. Sin fecha, o sin la nota que la respalda, no hace nada.
export const agendarReunionAcordada = ({ proyectoId, entradaId, clave, titulo, fecha, responsableIds = [] }) => (d) => {
  const nota = (d.bitacora ?? []).find((entrada) => entrada.id === entradaId && entrada.proyectoId === proyectoId);
  const [, indice] = String(clave ?? '').split(':');
  const linea = nota ? String(nota.texto).split('\n')[Number(indice)] ?? '' : '';
  if (!nota || clave !== `${entradaId}:${indice}` || !/^\*\*Reuni[oó]n(?: acordada)?:\*\*/.test(linea)) return d;
  if (!fechaIsoValida(fecha) || (d.eventos ?? []).some((evento) => evento.origenReunion?.clave === clave)) return d;
  const siguiente = addEvento({
    titulo: String(titulo ?? '').trim().slice(0, 160) || 'Reunión acordada',
    tipo: 'reunion',
    fecha,
    proyectoId,
    responsableIds: responsablesSeguros(d, responsableIds),
    descripcion: `Acordada en la reunión del ${nota.fecha}.`,
    origenReunion: { entradaId, clave },
  })(d);
  return siguiente;
};
export const updEvento = (id, patch) => (d) => {
  const actual = d.eventos.find((evento) => evento.id === id);
  if (!actual || actual.origenComite?.tipo === 'cartera') return d;
  const siguiente = { ...actual, ...patch };
  if (!horarioEventoValido(siguiente)) return d;
  if (siguiente.proyectoId && !proyectoOperativo(d, siguiente.proyectoId)) return d;
  return { ...d, eventos: patchList(d.eventos, id, patch) };
};
export const delEvento = (id) => (d) =>
  d.eventos.some((evento) => evento.id === id && (
    evento.origenComite?.tipo === 'cartera'
    || (evento.proyectoId && !proyectoOperativo(d, evento.proyectoId))
  )) ? d : { ...d, eventos: d.eventos.filter((e) => e.id !== id) };

// Feriados: marcar un día como no laborable (capa superficial "no se avanza").
// Idempotente por fecha; si la fecha ya existe, solo actualiza el nombre.
export const marcarFeriado = ({ fecha, nombre = '' } = {}) => (d) => {
  if (typeof fecha !== 'string' || !fecha) return d;
  const nombreLimpio = String(nombre).trim();
  const previos = d.feriados ?? [];
  const existe = previos.some((f) => f.fecha === fecha);
  const feriados = existe
    ? previos.map((f) => (f.fecha === fecha ? { ...f, nombre: nombreLimpio } : f))
    : [...previos, { fecha, nombre: nombreLimpio }].sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
  return { ...d, feriados };
};
export const quitarFeriado = (fecha) => (d) => ({
  ...d,
  feriados: (d.feriados ?? []).filter((f) => f.fecha !== fecha),
});

// Responsables y grupos configurables de equipo.
const grupoEquipoValido = (d, grupoId) => grupoId
  && (d.gruposEquipo ?? []).some((grupo) => grupo.id === grupoId)
  ? grupoId
  : null;

export const addResponsable = ({ nombre, rol, grupoId }) => (d) => {
  const nombreLimpio = String(nombre ?? '').trim();
  const rolSeguro = ROLES_EQUIPO.includes(rol) ? rol : 'sin_definir';
  if (!nombreLimpio) return d;
  return {
    ...d,
    responsables: [...d.responsables, {
      id: uid('r'), nombre: nombreLimpio, rol: rolSeguro,
      grupoId: grupoEquipoValido(d, grupoId), iniciales: inicialesDe(nombreLimpio),
      estado: 'activo', retiradoEn: null,
    }],
  };
};

export const updResponsable = (id, patch) => (d) => {
  const actual = d.responsables.find((item) => item.id === id);
  if (!actual || actual.estado === 'retirado') return d;
  const nombre = patch.nombre === undefined ? actual.nombre : String(patch.nombre ?? '').trim();
  const rol = patch.rol === undefined || !ROLES_EQUIPO.includes(patch.rol)
    ? actual.rol : patch.rol;
  const grupoId = patch.grupoId === undefined ? actual.grupoId ?? null : grupoEquipoValido(d, patch.grupoId);
  if (!nombre) return d;
  return {
    ...d,
    responsables: patchList(d.responsables, id, { nombre, rol, grupoId, iniciales: inicialesDe(nombre) }),
  };
};

const timestampRetiroValido = (valor) => typeof valor === 'string' && Number.isFinite(Date.parse(valor));

export const retirarResponsable = (id, retiradoEn) => (d) => {
  const actual = d.responsables.find((item) => item.id === id);
  if (
    !actual || actual.estado === 'retirado'
    || !timestampRetiroValido(retiradoEn)
    || referenciasOperativasResponsable(d, id).total > 0
  ) return d;
  return {
    ...d,
    responsables: d.responsables.map((item) => item.id === id ? {
      ...item, estado: 'retirado', retiradoEn: new Date(retiradoEn).toISOString(),
    } : item),
    disponibilidades: (d.disponibilidades ?? []).filter((item) => item.responsableId !== id),
  };
};

export const reactivarResponsable = (id) => (d) => {
  const actual = d.responsables.find((item) => item.id === id);
  if (!actual || actual.estado !== 'retirado') return d;
  return {
    ...d,
    responsables: d.responsables.map((item) => item.id === id
      ? { ...item, estado: 'activo', retiradoEn: null } : item),
  };
};

// Compatibilidad temporal con la acción de UI existente: retirar nunca borra
// la identidad que necesitan los proyectos y registros históricos.
export const delResponsable = (id) => retirarResponsable(id, new Date().toISOString());

export const setDisponibilidadSemanal = (registro) => (d) => {
  const normalizada = normalizarDisponibilidadSemanal(registro);
  if (!normalizada || !responsablesActivos(d).some((persona) => persona.id === normalizada.responsableId)) return d;
  const clave = (item) => `${item.responsableId}:${item.semana}`;
  const objetivo = clave(normalizada);
  const anteriores = (d.disponibilidades ?? []).filter((item) => clave(item) !== objetivo);
  return { ...d, disponibilidades: [...anteriores, normalizada] };
};

export const clearDisponibilidadSemanal = ({ responsableId, semana }) => (d) => {
  const normalizada = normalizarDisponibilidadSemanal({ responsableId, semana });
  if (!normalizada) return d;
  const restantes = (d.disponibilidades ?? []).filter((item) => !(
    item.responsableId === normalizada.responsableId && item.semana === normalizada.semana
  ));
  return restantes.length === (d.disponibilidades ?? []).length
    ? d
    : { ...d, disponibilidades: restantes };
};

export const addGrupoEquipo = ({ nombre }) => (d) => {
  const nombreLimpio = String(nombre ?? '').trim();
  const existe = (d.gruposEquipo ?? []).some((grupo) =>
    grupo.nombre.localeCompare(nombreLimpio, 'es', { sensitivity: 'base' }) === 0);
  if (!nombreLimpio || existe) return d;
  return { ...d, gruposEquipo: [...(d.gruposEquipo ?? []), { id: uid('ge'), nombre: nombreLimpio }] };
};

export const updGrupoEquipo = (id, { nombre }) => (d) => {
  const nombreLimpio = String(nombre ?? '').trim();
  const existe = (d.gruposEquipo ?? []).some((grupo) => grupo.id !== id
    && grupo.nombre.localeCompare(nombreLimpio, 'es', { sensitivity: 'base' }) === 0);
  if (!nombreLimpio || existe || !(d.gruposEquipo ?? []).some((grupo) => grupo.id === id)) return d;
  return { ...d, gruposEquipo: patchList(d.gruposEquipo, id, { nombre: nombreLimpio }) };
};

export const delGrupoEquipo = (id) => (d) => {
  if (!(d.gruposEquipo ?? []).some((grupo) => grupo.id === id)) return d;
  return {
    ...d,
    gruposEquipo: d.gruposEquipo.filter((grupo) => grupo.id !== id),
    responsables: d.responsables.map((responsable) =>
      responsable.grupoId === id ? { ...responsable, grupoId: null } : responsable),
  };
};

export const SIGUIENTE_ESTADO = { pendiente: 'en_curso', en_curso: 'hecha', hecha: 'pendiente' };

// Catálogos editables (categorías y estados con color de la paleta asignable)
export const addCategoria = ({ nombre, color }) => (d) => ({
  ...d,
  catalogos: {
    ...d.catalogos,
    categorias: [...d.catalogos.categorias, { id: uid('c'), nombre, color }],
  },
});
export const updCategoria = (id, patch) => (d) => ({
  ...d,
  catalogos: { ...d.catalogos, categorias: patchList(d.catalogos.categorias, id, patch) },
});
export const delCategoria = (id) => (d) => ({
  ...d,
  catalogos: { ...d.catalogos, categorias: d.catalogos.categorias.filter((c) => c.id !== id) },
  proyectos: d.proyectos.map((p) => (p.categoriaId === id ? { ...p, categoriaId: null } : p)),
});
export const updEstadoCatalogo = (id, patch) => (d) => ({
  ...d,
  catalogos: { ...d.catalogos, estadosProyecto: patchList(d.catalogos.estadosProyecto, id, patch) },
});
