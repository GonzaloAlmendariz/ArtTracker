// Producers inmutables para mutate(fn) del store.
import {
  bloqueoFinalizacionMacro, correoEnUso, correoValido, normalizarCorreo, normalizarAjustes, normalizarAjustesCarga, PALETA_ASIGNABLE, colorLibreProyecto, RESPONSABILIDAD_LABEL, RESPONSABILIDADES_PROYECTO,
  entregableCerrado, internoTerminado,
  MAX_DIAS_MICRO, primerDiaHabil, addDays, DIAS_MICRO, DIAS_POR_TERMINAR, diffDays, fechasDeEvento, feriadosSet, fmtCorto, hoyISO, horarioDeEvento, responsableIdsOperativosProyecto, ROLES_EQUIPO, TIPOS_ENTRADA, toISO, uid,
} from './domain.js';
import { anotarEnCompromiso, normalizarAccionesNota, referenciaComoTexto } from './bitacora-format.js';
import { calcularConflictosParaEvento } from './calendar-conflicts.js';
import { migrarIcono } from './iconos-proyecto.js';
import { fechaRevisionPlan, planRecuperacion } from './health-actions.js';
import {
  inicialesUnicas, referenciasOperativasResponsable, responsablesActivos,
} from './team-management.js';
import { HORAS_SEMANA_POR_DEFECTO, diasLibresDe, horasHabituales, normalizarDisponibilidadSemanal } from './availability.js';
import { leerCierreFormalizadoProyecto } from './project-closure.js';
import { codigoLibre, validarIdentidadProyecto } from './project-identity.js';
import { validarOportunidad } from './opportunity-validation.js';
import { MAX_ENTREGAS_SERIE, nombreDeEntrega } from './serie-entregas.js';
import { hayCiclo } from './jerarquia.js';
import { registrarEnColeccion } from './historial-actividad.js';
import { macroSinNadaPendiente } from './cierre-de-macro.js';
import { normalizarEspera } from './esperas.js';
import { diaDeTrabajo, momentoValido } from './momento-dia.js';
import { planDeRonda, siguienteNumero } from './rondas.js';
import { faltaParaEnviar, llevaRevision } from './antes-de-enviar.js';
import { esDeQuienElabora, microHasta, pasoDeEnvio, pasoDeRevision, pasosDelProducto, pasosEnviados, ultimaRevisionHecha } from './pasos-del-producto.js';
import { AVISOS_DEL_CRONOGRAMA, riesgosDeCascada } from './cascada.js';
import { comoSeDijo } from './notas-plan/nombres-aprendidos.js';
import { planDeNotaSeguro } from './plan-de-nota.js';
import { normalizarRealizacion } from './activity-completion.js';
import {
  ESTADOS_PROYECTO,
  normalizarEstadoProyecto,
  proyectoFinalizado,
  proyectoOperativo as esProyectoOperativo,
} from './project-lifecycle.js';
import {
  nivelDeEsfuerzo, ESTADO_ENTREGABLE, ETAPAS_ESTUDIO, macroTieneMicros, normalizarEtapaEstudio,
  bloqueoFinalizacionActividad, rangoMicro, responsablesDeActividad, responsablesDeEntregable,
} from './domain.js';
import { normalizarPresupuestoProyecto, presupuestoConCierre, presupuestoEditado } from './project-budget.js';
import { AJUSTES_CIERRE_DEFAULT, ajustesCierreDia, normalizarDiasFija, personasDelCierre } from './cierre-dia.js';
import { HORA_LIMITE_INICIAL, ajustesReporteEquipo, fusionarReportes, nuevoToken } from './reporte-equipo.js';
import { CLASES_ENTREGABLE, ESTADOS_OBSERVACION, MAX_RESPUESTA, normalizarRondas, plazoCorreccionPorDefecto, rondaAbierta } from './revision.js';
import { limpiarMensaje, observacionesEscritas } from './devolucion.js';
import { textoDeCambios } from './historial-versiones.js';
import { normalizarPropuestaEconomica, propuestaDesdeOportunidad } from './propuesta-economica.js';
import { esDireccionGoogleCalendar } from './ics-lectura.js';
import { camposDesconocidos, conservarDesconocidos } from './campos-desconocidos.js';
import { partirMotivo } from './motivo-cambio.js';
import { MAX_PASOS, normalizarPasos, normalizarPasoTipo, pasosDesdeTextos, textoDePaso } from './pasos.js';
import { normalizarArchivo, normalizarCarpeta, enlaceExterno } from './drive-versiones.js';
import { normalizarConCliente } from './con-el-cliente.js';
import { normalizarPiezas } from './piezas-de-entrega.js';
import { normalizarAdjuntos } from './adjuntos.js';
import { camposDeFrente, NATURALEZA_FRENTE } from './frentes.js';
import { normalizarAprobacionEntregable, normalizarConfigAprobacion, pideConfirmarInicio, requisitoDeActividad } from './aprobacion-final.js';

const patchList = (list, id, patch) => list.map((x) => (x.id === id ? { ...x, ...patch } : x));
// Autor de la sesión (app web): la persona del equipo que el servidor une a
// quien entró (GET /api/yo). Si está fijado, firma el historial en lugar de
// «Mi perfil», que es un ajuste compartido del documento. Electron y el modo
// local no lo fijan y siguen firmando con Mi perfil.
let autorSesion = null;
export const fijarAutorSesion = (id) => {
  autorSesion = typeof id === 'string' && id ? id : null;
};
export const autorDeSesion = () => autorSesion;
// Historial por actividad (U31): quién cambió qué, según la sesión o Mi perfil.
const metaHistorial = (d) => ({ autorId: autorSesion || (typeof d.ajustes?.miResponsableId === 'string' && d.ajustes.miResponsableId) || null });
// `nota`: motivo del cambio o reunión donde se acordó (opcional).
const conHistorial = (d, siguiente, coleccion, id, nota = {}) => registrarEnColeccion(d, siguiente, coleccion, id, { ...metaHistorial(d), ...nota });
// Lo mismo, y la macro acompaña a su micro: al terminar la última se cierra
// sola, y si una se vuelve a abrir, vuelve a estar en curso.
const cerrarMacroSinPendientes = (d, macroId) => {
  const macro = macroId ? d.macros.find((m) => m.id === macroId) : null;
  if (!macro || !macroSinNadaPendiente(d, macroId) || pideConfirmarInicio(d, macro)) return d;
  return conHistorial(d, { ...d, macros: patchList(d.macros, macroId, { estado: 'hecha' }) }, 'macros', macroId);
};
const conHistorialYMacro = (d, siguiente, coleccion, id, nota = {}) => {
  const x = conHistorial(d, siguiente, coleccion, id, nota);
  if (coleccion !== 'micros') return x;
  const antes = d.micros.find((mi) => mi.id === id);
  const ahora = x.micros.find((mi) => mi.id === id);
  if (!ahora?.macroId || antes?.estado === ahora.estado) return x;
  const macro = x.macros.find((m) => m.id === ahora.macroId);
  if (ahora.estado === 'hecha') return cerrarMacroSinPendientes(x, ahora.macroId);
  if (antes?.estado !== 'hecha' || macro?.estado !== 'hecha' || macro.noAplica) return x;
  return conHistorial(x, { ...x, macros: patchList(x.macros, macro.id, { estado: 'en_curso', realizacion: null }) }, 'macros', macro.id);
};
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
const microValida = ({ fecha, dias }) => fechaIsoValida(fecha) && DIAS_MICRO.includes(Number(dias));
// Espera a alguien de fuera (C1): se guarda limpia o no se guarda; `null`
// la quita.
const esperaSegura = (espera) => {
  const limpia = normalizarEspera(espera, hoyISO());
  return limpia ? { espera: limpia } : {};
};
const conEsperaYMomento = (patch) => {
  const conEspera = Object.hasOwn(patch, 'espera')
    ? { ...patch, espera: normalizarEspera(patch.espera, hoyISO()) }
    : patch;
  // Momento del día del plazo (C3): una de tres marcas o ninguna.
  return Object.hasOwn(conEspera, 'momento') ? { ...conEspera, momento: momentoValido(conEspera.momento) } : conEspera;
};
const momentoSeguro = (momento) => (momentoValido(momento) ? { momento } : {});
const coleccionActividad = (kind) => kind === 'macro' ? 'macros' : kind === 'micro' ? 'micros' : null;
const limpiarRealizacionSiSeReabre = (patch) => (
  Object.hasOwn(patch, 'estado') && patch.estado !== 'hecha'
    ? { ...patch, realizacion: null }
    : patch
);

const CAMPOS_FICHA_PROYECTO = new Set([
  'nombre', 'codigo', 'cliente', 'deadline', 'confianzaFin', 'tipoCronograma', 'categoriaId',
  'icono', 'color', 'propuestaTipo', 'propuesta', 'tipoProyecto',
  'gestionProyecto', 'driveUrl', 'cronogramaUrl', 'avanceManual',
  'fechaAprobacion', 'aprobacionReferencia', 'naturaleza',
]);

export const actualizarFichaProyecto = (id, patch) => (d) => {
  const actual = d.proyectos.find((proyecto) => proyecto.id === id);
  if (!actual || proyectoFinalizado(actual) || !patch || typeof patch !== 'object') return d;
  const claves = Object.keys(patch);
  if (!claves.length || claves.some((clave) => !CAMPOS_FICHA_PROYECTO.has(clave))) return d;
  if (Object.hasOwn(patch, 'fechaAprobacion') && patch.fechaAprobacion !== '' && !fechaIsoValida(patch.fechaAprobacion)) return d;
  if (Object.hasOwn(patch, 'tipoCronograma') && !['estricto', 'flexible'].includes(patch.tipoCronograma)) return d;
  if (Object.hasOwn(patch, 'naturaleza') && ![NATURALEZA_FRENTE, null].includes(patch.naturaleza)) return d;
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
// Fijar o soltar un proyecto (U23): sale primero en el selector y en ⌘K.
export const alternarProyectoFijado = (proyectoId) => (d) => {
  if (!(d.proyectos ?? []).some((proyecto) => proyecto.id === proyectoId)) return d;
  const actual = normalizarAjustes(d.ajustes);
  const previos = actual.proyectosFijados ?? [];
  const fijados = previos.includes(proyectoId) ? previos.filter((id) => id !== proyectoId) : [...previos, proyectoId];
  return { ...d, ajustes: normalizarAjustes({ ...actual, proyectosFijados: fijados }) };
};

// «Mi orden» del resumen para reuniones: ids de proyectos existentes, sin
// repetir, en el orden en que el dueño los acomodó.
export const guardarOrdenResumenOperativo = (ids) => (d) => {
  const existentes = new Set((d.proyectos ?? []).map((proyecto) => proyecto.id));
  const orden = [...new Set((Array.isArray(ids) ? ids : []).filter((id) => existentes.has(id)))];
  return { ...d, ajustes: normalizarAjustes({ ...normalizarAjustes(d.ajustes), ordenResumenOperativo: orden }) };
};

// M8b: dirección iCal privada de Google Calendar para la capa de solo lectura
// del Calendario. Solo se guarda si es una dirección de calendar.google.com;
// vacía o inválida, se quita. Vive en los ajustes locales (no se publica).
export const guardarCalendarioExterno = (url) => (d) => {
  const { calendarioExternoUrl: _anterior, ...resto } = normalizarAjustes(d.ajustes);
  const limpia = esDireccionGoogleCalendar(url) ? String(url).trim() : '';
  return { ...d, ajustes: limpia ? { ...resto, calendarioExternoUrl: limpia } : resto };
};

// Tareas diarias fijas de una persona (lib/cierre-dia.js). Empiezan a
// preguntarse desde `desde`; al quitarlas se retiran con `hasta` para que lo
// registrado en días anteriores conserve su título y su historia.
const limpiarFija = ({ titulo, dias, proyectoId, macroId }) => ({
  titulo: String(titulo ?? '').trim().slice(0, 160),
  dias: normalizarDiasFija(dias),
  proyectoId: proyectoId || null,
  // La macro durante la que se hace (opcional): solo se pide en sus fechas.
  macroId: macroId || null,
});
export const addTareaFija = ({ responsableId, titulo, dias, proyectoId = null, macroId = null, desde }) => (d) => {
  const macro = macroId ? (d.macros ?? []).find((item) => item.id === macroId) : null;
  const limpia = limpiarFija({ titulo, dias, proyectoId: macro?.proyectoId ?? proyectoId, macroId: macro?.id ?? null });
  if (!responsableId || !limpia.titulo || !desde) return d;
  return { ...d, tareasFijas: [...(d.tareasFijas ?? []), { id: uid('fija'), responsableId, ...limpia, desde }] };
};
export const updTareaFija = (id, patch) => (d) => ({
  ...d,
  tareasFijas: (d.tareasFijas ?? []).map((fija) => {
    if (fija.id !== id) return fija;
    const combinada = { ...fija, ...patch };
    // Con macro, el proyecto es el de la macro.
    const macro = combinada.macroId ? (d.macros ?? []).find((item) => item.id === combinada.macroId) : null;
    const limpia = limpiarFija({ ...combinada, macroId: macro?.id ?? null, proyectoId: macro?.proyectoId ?? combinada.proyectoId });
    return limpia.titulo ? { ...fija, ...limpia } : fija;
  }),
});
// Quitar: si nunca se registró nada, desaparece; si ya tiene historia, se
// retira desde `fecha` (deja de preguntarse ese mismo día).
export const retirarTareaFija = (id, fecha) => (d) => {
  const clave = `fija:${id}`;
  const conHistoria = (d.cierresDia ?? []).some((registro) => registro.clave === clave && registro.fecha < fecha)
    || (d.reportesDia ?? []).some((r) => r.fecha < fecha && (r.tareas ?? []).some((t) => t.clave === clave));
  const sinHoy = (d.cierresDia ?? []).filter((registro) => !(registro.clave === `fija:${id}` && registro.fecha >= fecha));
  if (!conHistoria) {
    return { ...d, cierresDia: sinHoy, tareasFijas: (d.tareasFijas ?? []).filter((fija) => fija.id !== id) };
  }
  const ayer = addDays(fecha, -1);
  return {
    ...d,
    cierresDia: sinHoy,
    tareasFijas: (d.tareasFijas ?? []).map((fija) => (fija.id === id ? { ...fija, hasta: ayer } : fija)),
  };
};

// Hora del reporte del día y si se avisa o no.
export const actualizarAjustesCierreDia = (parcial) => (d) => {
  const actual = normalizarAjustes(d.ajustes);
  const cierreDia = { ...AJUSTES_CIERRE_DEFAULT, ...ajustesCierreDia(d), ...parcial };
  return { ...d, ajustes: normalizarAjustes({ ...actual, cierreDia: ajustesCierreDia({ ajustes: { cierreDia } }) }) };
};

// Quién trabaja los sábados: entra al cierre y al reporte de ese día.
export const marcarTrabajaSabado = (responsableId, trabaja) => (d) => {
  const { sabado } = ajustesCierreDia(d);
  const siguiente = trabaja ? [...new Set([...sabado, responsableId])] : sabado.filter((id) => id !== responsableId);
  return actualizarAjustesCierreDia({ sabado: siguiente })(d);
};

// Reporte del equipo (lib/reporte-equipo.js). Al encenderlo, cada persona del
// cierre recibe su enlace; la primera vez la hora límite pasa a 5:40 p. m. si
// el dueño nunca había elegido otra.
const conReporte = (d, reporteEquipo) => ({ ...d, ajustes: normalizarAjustes({ ...normalizarAjustes(d.ajustes), reporteEquipo }) });
export const activarReporteEquipo = (activo) => (d) => {
  const actual = ajustesReporteEquipo(d);
  const enlaces = { ...actual.enlaces };
  if (activo) for (const persona of personasDelCierre(d)) enlaces[persona.id] ??= nuevoToken();
  const siguiente = conReporte(d, { ...actual, activo: Boolean(activo), enlaces, equipo: actual.equipo || (activo ? nuevoToken() : '') });
  const nuncaEligioHora = !d.ajustes?.cierreDia?.hora;
  return activo && nuncaEligioHora ? actualizarAjustesCierreDia({ hora: HORA_LIMITE_INICIAL })(siguiente) : siguiente;
};
// Enlace nuevo para una persona: el anterior deja de funcionar al publicar.
export const renovarEnlaceReporte = (responsableId) => (d) => {
  const actual = ajustesReporteEquipo(d);
  return conReporte(d, { ...actual, enlaces: { ...actual.enlaces, [responsableId]: nuevoToken() } });
};
// Enlace del equipo nuevo: el anterior deja de funcionar al publicar.
export const renovarEnlaceEquipo = () => (d) => conReporte(d, { ...ajustesReporteEquipo(d), equipo: nuevoToken() });
// Exigir que cada persona registre todas sus tareas antes de enviar.
export const exigirReporteCompleto = (obligatorio) => (d) => conReporte(d, { ...ajustesReporteEquipo(d), obligatorio: obligatorio === true });
// Reportes traídos del servicio; sin novedades, los datos no cambian.
export const guardarReportesEquipo = (recibidos) => (d) => fusionarReportes(d, recibidos);

// Verbos de acción de las notas (U0 del plan de notas): reemplaza la lista
// entera; una lista vacía o inválida vuelve a la de partida.
export const actualizarAccionesNota = (lista) => (d) => {
  const actual = normalizarAjustes(d.ajustes);
  const acciones = normalizarAccionesNota(lista);
  return { ...d, ajustes: normalizarAjustes({ ...actual, accionesNota: acciones }) };
};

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

// `sinActa`: con el módulo de cierre formal apagado (Ajustes › Módulos) se
// finaliza sin acta; el resto del ciclo no cambia.
export const cambiarEstadoProyecto = ({ proyectoId, estado, condicionOperativa, fecha, sinActa = false }) => (d) => {
  const proyecto = d.proyectos.find((item) => item.id === proyectoId);
  if (!proyecto || !fechaIsoValida(fecha)) return d;
  const estadoCanonico = normalizarEstadoProyecto(estado);
  if (!ESTADOS_PROYECTO.includes(estadoCanonico)) return d;
  if (estadoCanonico === 'finalizado' && !sinActa && !leerCierreFormalizadoProyecto(proyecto)) return d;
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
  const normalizado = presupuestoEditado(proyecto.presupuesto, presupuesto, proyecto.desempeno);
  return { ...d, proyectos: patchList(d.proyectos, proyectoId, { presupuesto: normalizado }) };
};

// Monto ofertado y fechas de la propuesta. Un campo vacío vuelve a leerse de
// la oportunidad enlazada; un valor inválido no se guarda.
export const actualizarPropuestaEconomica = ({ proyectoId, patch }) => (d) => {
  const proyecto = proyectoOperativo(d, proyectoId);
  if (!proyecto || !patch || typeof patch !== 'object') return d;
  const actual = normalizarPropuestaEconomica(proyecto.propuestaEconomica);
  const campos = ['montoOfertado', 'fechaPresentacion', 'fechaLimitePropuesta'].filter((campo) => campo in patch);
  if (!campos.length) return d;
  const siguiente = normalizarPropuestaEconomica({ ...actual, ...patch });
  const invalido = campos.some((campo) => patch[campo] !== '' && patch[campo] != null && siguiente[campo] === (campo === 'montoOfertado' ? null : ''));
  if (invalido) return d;
  return { ...d, proyectos: patchList(d.proyectos, proyectoId, { propuestaEconomica: siguiente }) };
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

// El color que recibe un proyecto nuevo si no se elige otro. El diálogo de
// creación lo muestra marcado desde el inicio.
export const colorSugeridoProyecto = (d) => colorLibreProyecto(d.proyectos);

export const addProyecto = ({ nombre, codigo, cliente, deadline, icono, color, naturaleza }) => (d) => {
  const identidad = validarIdentidadProyecto(d, { nombre, codigo });
  if (!identidad.valido) return d;
  const colorElegido = PALETA_ASIGNABLE.some((c) => c.hex === color)
    ? color
    : colorSugeridoProyecto(d);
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
    tipoCronograma: 'estricto',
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
    // Frente interno: sin cliente ni fecha final, ya en marcha.
    ...(naturaleza === NATURALEZA_FRENTE ? camposDeFrente() : {}),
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
const CAMPOS_ASIGNACION = Object.freeze(['responsabilidad', 'sujetoTipo', 'responsableId', 'recurso']);
const claveAsignacion = (item) => `${item.responsabilidad}:${item.responsableId ?? item.recurso ?? ''}`;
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
  }).map((item) => {
    const { responsableId, responsabilidad, recurso } = item;
    // Lo que esta versión no conoce pasa sin tocar: el de la asignación
    // guardada y, encima, el del borrador que la trae.
    const guardada = (proyecto.asignaciones ?? []).find((actual) => claveAsignacion(actual) === claveAsignacion({ responsabilidad, responsableId, recurso: String(recurso ?? '').trim().slice(0, 120) }));
    return {
      ...camposDesconocidos(guardada, CAMPOS_ASIGNACION),
      ...camposDesconocidos(item, CAMPOS_ASIGNACION),
      responsabilidad,
      sujetoTipo: responsableId ? 'persona' : 'recurso',
      responsableId: responsableId ?? null,
      recurso: responsableId ? null : String(recurso).trim().slice(0, 120),
    };
  });
  const actuales = proyecto.asignaciones ?? [];
  const actualesSet = new Set(actuales.map(claveAsignacion));
  const nuevasSet = new Set(limpias.map(claveAsignacion));
  const agregadas = limpias.filter((item) => !actualesSet.has(claveAsignacion(item)));
  const retiradas = actuales.filter((item) => !nuevasSet.has(claveAsignacion(item)));
  if (!agregadas.length && !retiradas.length) return d;

  const responsableIds = [...new Set([
    ...(proyecto.responsableIds ?? []),
    ...limpias.map((item) => item.responsableId).filter(Boolean),
  ])];
  // Una línea por movimiento, con el nombre de la función como se lee en la
  // app («Coordina»), no su clave interna, y sin «·» de separador.
  const quien = (item) => personas.get(item.responsableId)?.nombre ?? item.recurso ?? item.responsableId;
  const funcion = (item) => RESPONSABILIDAD_LABEL[item.responsabilidad] ?? item.responsabilidad;
  const movimientos = [
    ...agregadas.map((item) => `- Asignada: ${funcion(item)}, ${quien(item)}`),
    ...retiradas.map((item) => `- Retirada: ${funcion(item)}, ${quien(item)}`),
  ].join('\n');
  const autorId = limpias.find((item) => item.responsabilidad === 'coordina')?.responsableId
    ?? actuales.find((item) => item.responsabilidad === 'coordina')?.responsableId
    ?? responsableIds[0]
    ?? d.responsables?.[0]?.id;
  return {
    ...d,
    proyectos: d.proyectos.map((item) => item.id === proyectoId
      ? { ...item, asignaciones: limpias, responsableIds }
      : item),
    // Registro automático: va al historial aparte, no a la bitácora.
    historialSistema: [...(d.historialSistema ?? []), {
      id: uid('b'), proyectoId, tipo: 'decision', fecha, autorId,
      texto: `Funciones del proyecto actualizadas.\n\n${movimientos}`,
      origenGobernanza: {
        tipo: 'actualizacion-manual',
        agregadas: agregadas.map(claveAsignacion),
        retiradas: retiradas.map(claveAsignacion),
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
  const detalle = limpias
    .map((item) => `- ${RESPONSABILIDAD_LABEL[item.responsabilidad] ?? item.responsabilidad}, ${nombres.get(item.responsableId) ?? item.responsableId}`)
    .join('\n');
  const autorId = asignaciones.find((item) => item.responsabilidad === 'coordina')?.responsableId ?? limpias[0].responsableId;
  return {
    ...d,
    proyectos: d.proyectos.map((item) => item.id === proyectoId ? { ...item, asignaciones, responsableIds } : item),
    // Registro automático: va al historial aparte, no a la bitácora.
    historialSistema: [...(d.historialSistema ?? []), {
      id: uid('b'), proyectoId, tipo: 'decision', fecha, autorId,
      texto: `Funciones del proyecto asignadas.\n\n${detalle}`,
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
      presupuesto: presupuestoConCierre(p.presupuesto, p.desempeno, { ...(p.desempeno ?? {}), ...patch }),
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
    codigo: codigoLibre(d, oportunidad?.codigoProyecto || `PROY-${new Date().getFullYear()}`),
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
    color: colorLibreProyecto(d.proyectos),
    icono: 'FolderKanban',
    confianzaFin: 'estimada',
    tipoCronograma: 'estricto',
    propuestaTipo: oportunidad.enfoque === 'cualitativo' ? 'cualitativa' : oportunidad.enfoque === 'mixto' ? 'mixto' : 'otro',
    propuesta: oportunidad.notas || '',
    tipoProyecto: oportunidad.tipoCliente?.startsWith('interno') ? 'interno' : 'externo',
    gestionProyecto: '',
    driveUrl: '', cronogramaUrl: '',
    responsableIds: oportunidad.responsableId ? [oportunidad.responsableId] : [],
    asignaciones: oportunidad.responsableId ? [{ responsableId: oportunidad.responsableId, responsabilidad: 'coordina' }] : [],
    etapas: [], insumos: [], entregables: [], riesgos: [], controles: [], controlHistorial: [], desempeno: {},
    presupuesto: normalizarPresupuestoProyecto(),
    propuestaEconomica: propuestaDesdeOportunidad(oportunidad),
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
// Campos que esta versión conoce de cada sublista. Todo lo demás que traiga el
// elemento guardado pasa sin tocar (lib/campos-desconocidos.js); los conocidos
// se limpian como siempre, así que uno omitido a propósito sigue omitido.
const CAMPOS_SUBLISTA = Object.freeze({
  etapas: Object.freeze(['id', 'nombre', 'inicio', 'fin']),
  insumos: Object.freeze(['id', 'nombre', 'estado', 'de', 'esperadoPara', 'llegoEn', 'rondaMacroId', 'actividadClave', 'seMantiene']),
  entregables: Object.freeze([
    'id', 'nombre', 'fecha', 'estado', 'microId', 'macroId', 'responsableIds', 'responsableId', 'encargadoEntregaId',
    'importSource', 'transiciones', 'clase', 'anticipacionDias', 'rondas', 'cambiosFecha', 'avanceDe', 'conformidad',
    // `noAplica` es conocido: si no trae fecha válida (o un patch lo quita al
    // reabrir) se descarta a propósito, aunque el original lo tuviera.
    'noAplica', 'aprobacionFinal', 'carpeta', 'incluye', 'conCliente', 'fechaComprometida',
  ]),
});
// `desconocidosDe`: de dónde salen los campos desconocidos. Al editar es el
// elemento guardado, no el patch: un campo ajeno que mande la interfaz no se
// guarda, como antes.
const normalizarSub = (key, item, { desconocidosDe = item } = {}) => {
  const limpio = normalizarSubConocidos(key, item);
  return limpio ? conservarDesconocidos(desconocidosDe, CAMPOS_SUBLISTA[key], limpio) : null;
};
const normalizarSubConocidos = (key, item) => {
  const nombre = nombreSubValido(item?.nombre);
  if (!nombre || !SUBLISTAS_PROYECTO.has(key)) return null;
  if (key === 'etapas') {
    if (!fechaIsoValida(item.inicio) || !fechaIsoValida(item.fin) || item.inicio > item.fin) return null;
    return { id: item.id, nombre, inicio: item.inicio, fin: item.fin };
  }
  if (key === 'insumos') {
    if (!ESTADOS_INSUMO.has(item.estado)) return null;
    // De quién llega, para cuándo se espera (puede no tener fecha), cuándo
    // llegó y la ronda que abrió (C4).
    const de = typeof item.de === 'string' ? item.de.replace(/\s+/g, ' ').trim().slice(0, 80) : '';
    const recibido = item.estado === 'recibido';
    return {
      id: item.id, nombre, estado: item.estado,
      ...(de ? { de } : {}),
      ...(fechaIsoValida(item.esperadoPara) ? { esperadoPara: item.esperadoPara } : {}),
      ...(recibido && fechaIsoValida(item.llegoEn) ? { llegoEn: item.llegoEn } : {}),
      ...(recibido && typeof item.rondaMacroId === 'string' && item.rondaMacroId ? { rondaMacroId: item.rondaMacroId } : {}),
      // La actividad que lo necesita para empezar (lib/insumo-que-mueve.js).
      ...(typeof item.actividadClave === 'string' && /^(macro|micro):.+/.test(item.actividadClave) ? { actividadClave: item.actividadClave } : {}),
      // Sin margen, se decidió no mover la actividad que empieza ese día.
      ...(fechaIsoValida(item.seMantiene) ? { seMantiene: item.seMantiene } : {}),
    };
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
  // Ciclo de revisión (lib/revision.js): clase, anticipación y rondas. Solo
  // se guardan si existen; un entregable antiguo queda interno y sin rondas.
  const clase = CLASES_ENTREGABLE.includes(item.clase) ? item.clase : null;
  const anticipacion = Math.round(Number(item.anticipacionDias));
  const anticipacionDias = item.anticipacionDias != null && Number.isFinite(anticipacion) && anticipacion >= 0 && anticipacion <= 30
    ? anticipacion : null;
  const rondas = normalizarRondas(item.rondas);
  // Cambios de fecha de un entregable sin actividad (U5): de, a, cuándo y,
  // si es oficial, el motivo. El vinculado los guarda en su macro o micro.
  const cambiosFecha = (Array.isArray(item.cambiosFecha) ? item.cambiosFecha : [])
    .filter((cambio) => fechaIsoValida(cambio?.de) && fechaIsoValida(cambio?.a) && typeof cambio?.fecha === 'string')
    .map((cambio) => {
      const { motivo, enlace } = partirMotivo(typeof cambio.motivo === 'string' ? cambio.motivo : '', cambio.enlace);
      return conservarDesconocidos(cambio, ['de', 'a', 'fecha', 'motivo', 'enlace'], {
        de: cambio.de, a: cambio.a, fecha: cambio.fecha,
        ...(motivo ? { motivo } : {}),
        ...(enlace ? { enlace } : {}),
      });
    })
    .slice(-50);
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
    ...(clase ? { clase } : {}),
    ...(anticipacionDias != null ? { anticipacionDias } : {}),
    ...(rondas.length ? { rondas } : {}),
    ...(cambiosFecha.length ? { cambiosFecha } : {}),
    // Avance de un entregable formal (dueño, 1 oct): el id del entregable que
    // adelanta. Opcional; el llamador valida que exista en el proyecto.
    ...(typeof item.avanceDe === 'string' && item.avanceDe && item.avanceDe !== item.id ? { avanceDe: item.avanceDe } : {}),
    // Conformidad del cliente (12 dic, aprobado por Gonzalo): el día en que
    // el cliente la dio y, si se anotó, de dónde salió. Solo la registra una
    // persona (entregable.registrar_conformidad); nunca se infiere.
    ...(item.conformidad && fechaIsoValida(item.conformidad.en) ? {
      conformidad: {
        ...camposDesconocidos(item.conformidad, ['en', 'nota']),
        en: item.conformidad.en,
        ...(typeof item.conformidad.nota === 'string' && item.conformidad.nota.trim() ? { nota: item.conformidad.nota.trim().slice(0, 300) } : {}),
      },
    } : {}),
    // Aprobación final (tanda 4, lib/aprobacion-final.js): si lo lleva y, al
    // darse, el día y quién.
    ...(normalizarAprobacionEntregable(item.aprobacionFinal) ? { aprobacionFinal: normalizarAprobacionEntregable(item.aprobacionFinal) } : {}),
    // Carpeta del mapa de Drive donde va (tanda 5, lib/drive-versiones.js).
    ...(normalizarCarpeta(item.carpeta) != null ? { carpeta: normalizarCarpeta(item.carpeta) } : {}),
    // Lo que pasa después de enviarlo al cliente (lib/con-el-cliente.js).
    ...(normalizarConCliente(item.conCliente) ? { conCliente: normalizarConCliente(item.conCliente) } : {}),
    // La fecha acordada con el cliente (lib/fecha-acordada.js).
    ...(fechaIsoValida(item.fechaComprometida) ? { fechaComprometida: item.fechaComprometida } : {}),
    // Lo que incluye la entrega (lib/piezas-de-entrega.js). Vacía también dice algo:
    // nada en particular. Sin el campo, sale de su nombre.
    ...(Array.isArray(item.incluye) ? { incluye: normalizarPiezas(item.incluye) } : {}),
    // «Ya no aplica» (operaciones/vencidos.js): el día y, si se dijo, por qué.
    // Conserva su estado; no cuenta como pendiente ni como entregado.
    ...(item.noAplica && fechaIsoValida(item.noAplica.en) ? {
      noAplica: {
        ...camposDesconocidos(item.noAplica, ['en', 'motivo']),
        en: item.noAplica.en,
        ...(typeof item.noAplica.motivo === 'string' && item.noAplica.motivo.trim() ? { motivo: item.noAplica.motivo.trim().slice(0, 200) } : {}),
      },
    } : {}),
  };
};
// ¿Es un entregable de este proyecto, distinto del propio? (para `avanceDe`)
const avanceValido = (proyecto, id, propio = null) => (typeof id === 'string' && id && id !== propio
  && (proyecto?.entregables ?? []).some((item) => item.id === id) ? id : null);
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
export const addInsumo = (pid, nombre, { de = '', esperadoPara = null } = {}) =>
  agregarSub(pid, 'insumos', { id: uid('i'), nombre, estado: 'pendiente', de, esperadoPara });

// Abrir la ronda (C4): llegó el insumo y se copia la ronda anterior con
// fechas desde el día de llegada. Una macro nueva con sus micros, la marca de
// ronda y el insumo recibido, en un solo cambio que se puede deshacer.
export const abrirRonda = ({ proyectoId, macroBaseId, nombre, llegada, insumoId = null }) => (d) => {
  if (!proyectoOperativo(d, proyectoId) || !fechaIsoValida(llegada)) return d;
  const plan = planDeRonda(d, macroBaseId, llegada);
  const nombreLimpio = String(nombre ?? '').trim();
  if (!plan || plan.base.proyectoId !== proyectoId || !nombreLimpio) return d;
  const numero = siguienteNumero(d, proyectoId);
  let siguiente = addMacro({
    proyectoId, etapaId: plan.etapaId, nombre: nombreLimpio, inicio: plan.inicio, fin: plan.fin,
    responsableIds: plan.responsableIds,
    ...(plan.micros.length ? {} : { esfuerzoPorResponsable: plan.base.esfuerzoPorResponsable }),
  })(d);
  if (siguiente === d) return d;
  const macro = siguiente.macros[siguiente.macros.length - 1];
  siguiente = {
    ...siguiente,
    macros: patchList(siguiente.macros, macro.id, { ronda: { numero, desdeId: plan.base.id, ...(insumoId ? { insumoId } : {}) } }),
  };
  for (const micro of plan.micros) {
    siguiente = addMicro({
      proyectoId, macroId: macro.id, nombre: micro.nombre, fecha: micro.fecha, dias: micro.dias,
      responsableIds: micro.responsableIds, esfuerzoPorResponsable: micro.esfuerzoPorResponsable, momento: micro.momento,
    })(siguiente);
  }
  if (insumoId) {
    siguiente = updSub(proyectoId, 'insumos', insumoId, { estado: 'recibido', llegoEn: llegada, rondaMacroId: macro.id })(siguiente);
  }
  return siguiente;
};
export const addEntregable = (pid, { nombre, fecha, macroId = null, microId = null, responsableIds, responsableId, encargadoEntregaId = null, avanceDe = null, clase = null, tipo = null }) => (d) => {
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
    id: uid('d'), nombre, fecha: fechaPadre ?? fecha, estado: 'pendiente', ...(clase ? { clase } : {}),
    ...(micro ? { microId: micro.id } : macro ? { macroId: macro.id } : {}),
    ...(equipo.length ? { responsableIds: equipo } : {}),
    ...(encargado ? { encargadoEntregaId: encargado } : {}),
    ...(avanceValido(proyecto, avanceDe) ? { avanceDe } : {}),
    ...(typeof tipo === 'string' && tipo ? { tipo } : {}),
  });
  if (!limpio) return d;
  return {
    ...d,
    proyectos: d.proyectos.map((item) => item.id === pid
      ? { ...item, entregables: [...(item.entregables ?? []), limpio] }
      : item),
  };
};

// Qué entregas van al cliente, una vez por proyecto (dueño, 24 dic 2026): las
// de `ids`; las demás abiertas quedan internas. Lo ya entregado no se toca.
export const marcarEntregasAlCliente = ({ proyectoId, ids }) => (d) => {
  if (!proyectoOperativo(d, proyectoId)) return d;
  const elegidas = new Set(ids);
  let cambio = false;
  const proyectos = d.proyectos.map((p) => (p.id !== proyectoId ? p : {
    ...p,
    entregables: (p.entregables ?? []).map((e) => {
      const clase = elegidas.has(e.id) ? 'cliente' : 'interno';
      if (e.noAplica || e.estado === 'entregado' || e.clase === clase) return e;
      cambio = true;
      return { ...e, clase };
    }),
  }));
  if (!cambio) return d;
  const terminados = proyectos.find((p) => p.id === proyectoId).entregables
    .filter((e) => internoTerminado(e) && !internoTerminado(entregableDe(d, proyectoId, e.id)));
  return terminados.reduce((x, e) => terminarPlanDelInterno(x, proyectoId, e.id), { ...d, proyectos });
};

// La fecha de un entregable vinculado es el fin de su actividad (dueño, 29 sep:
// «no me deja cambiar la fecha»): cambiarla mueve ese fin y el entregable la
// sigue. Devuelve el mismo estado si el plan no deja moverla (fase, reglas).
// `motivo` (U5): por qué cambió una fecha oficial; queda en el historial.
export const moverFinDeActividadDeEntregable = (proyectoId, entregableId, fecha, motivoCambio = '') => (d) => {
  const proyecto = (d.proyectos ?? []).find((item) => item.id === proyectoId);
  const entregable = proyecto?.entregables?.find((item) => item.id === entregableId);
  if (!entregable || !fechaIsoValida(fecha)) return d;
  const micro = entregable.microId ? d.micros.find((item) => item.id === entregable.microId) : null;
  const macro = entregable.macroId ? d.macros.find((item) => item.id === entregable.macroId) : null;
  const motivo = { motivo: motivoCambio?.trim() || `Fecha del entregable "${entregable.nombre}"` };
  if (micro) {
    const fin = rangoMicro(micro).fin;
    return fin === fecha ? d : updMicro(micro.id, microHasta(micro, fecha, MAX_DIAS_MICRO, feriadosSet(d)), motivo)(d);
  }
  if (macro) {
    if (macro.fin === fecha) return d;
    // Antes de su inicio: la macro se mueve entera, con la misma duración
    // (pasar la reunión del viernes al jueves). Si no, se ajusta solo el fin.
    if (fecha < macro.inicio) {
      const corrimiento = diffDays(macro.fin, fecha);
      const inicio = primerDiaHabil(addDays(macro.inicio, corrimiento), feriadosSet(d));
      return updMacro(macro.id, { inicio: inicio < fecha ? inicio : fecha, fin: fecha }, motivo)(d);
    }
    return updMacro(macro.id, { fin: fecha }, motivo)(d);
  }
  return d;
};

export const updSub = (pid, key, id, patch, nota = {}) => (d) => {
  const proyecto = proyectoOperativo(d, pid);
  const actual = SUBLISTAS_PROYECTO.has(key) ? proyecto?.[key]?.find((item) => item.id === id) : null;
  let candidata = actual ? { ...actual, ...patch, id } : null;
  // Un insumo que llega guarda el día; si vuelve a pendiente, lo olvida.
  if (key === 'insumos' && candidata?.estado === 'recibido' && !candidata.llegoEn) candidata = { ...candidata, llegoEn: hoyISO() };
  // Padre del entregable (macro o micro, excluyente). Un patch que fija uno
  // limpia el otro; la fecha sigue el fin del padre vigente.
  let vinculoEntregable = {};
  if (key === 'entregables' && candidata) {
    // Si su actividad ya no existe, queda suelto: un vínculo roto no puede
    // impedir que se renombre, se entregue o se reasigne.
    let macroId = d.macros.some((item) => item.id === candidata.macroId) || Object.hasOwn(patch, 'macroId') ? candidata.macroId ?? null : null;
    let microId = d.micros.some((item) => item.id === candidata.microId) || Object.hasOwn(patch, 'microId') ? candidata.microId ?? null : null;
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
    if (Object.hasOwn(patch, 'avanceDe')) {
      vinculoEntregable = { ...vinculoEntregable, avanceDe: avanceValido(proyecto, patch.avanceDe, id) };
    }
  }
  const cambiaEstadoEntregable = key === 'entregables' && candidata
    && typeof patch?.estado === 'string' && patch.estado !== actual?.estado;
  // Sin actividad, el entregable guarda su propio cambio de fecha (U5).
  const fechaSuelta = key === 'entregables' && candidata && !vinculoEntregable.macroId && !vinculoEntregable.microId
    && fechaIsoValida(candidata.fecha) && candidata.fecha !== actual?.fecha ? candidata.fecha : null;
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
    ...(fechaSuelta ? {
      cambiosFecha: [
        ...(Array.isArray(actual.cambiosFecha) ? actual.cambiosFecha : []),
        { de: actual.fecha, a: fechaSuelta, fecha: new Date().toISOString(), ...(nota?.motivo ? { motivo: nota.motivo } : {}), ...(nota?.enlace ? { enlace: nota.enlace } : {}) },
      ],
    } : {}),
  }, { desconocidosDe: actual }) : null;
  if (!proyecto || !actual || !limpio) return d;
  // El vínculo de un entregable es excluyente: al repuntar de macro a micro
  // (o al soltarlo) hay que sobreescribir el padre anterior con null, porque
  // patchList fusiona y normalizarSub omite el campo ausente.
  const limpioFinal = key === 'entregables'
    ? {
      ...limpio, macroId: limpio.macroId ?? null, microId: limpio.microId ?? null,
      // Quitar el vínculo de avance también tiene que sobreescribir el anterior.
      ...(Object.hasOwn(patch, 'avanceDe') ? { avanceDe: limpio.avanceDe ?? null } : {}),
      // Igual con «ya no aplica»: al reabrir, la marca se quita de verdad.
      ...(Object.hasOwn(patch, 'noAplica') ? { noAplica: limpio.noAplica ?? null } : {}),
      ...(Object.hasOwn(patch, 'conformidad') ? { conformidad: limpio.conformidad ?? null } : {}),
      ...(Object.hasOwn(patch, 'fechaComprometida') ? { fechaComprometida: limpio.fechaComprometida ?? null } : {}),
      ...(Object.hasOwn(patch, 'conCliente') ? { conCliente: limpio.conCliente ?? null } : {}),
      ...(Object.hasOwn(patch, 'aprobacionFinal') ? { aprobacionFinal: limpio.aprobacionFinal ?? null } : {}),
      // «Por definir» (Lo que entregamos) termina al darle fecha o actividad.
      ...(actual.porDefinir && (limpio.macroId || limpio.microId || limpio.fecha !== actual.fecha || patch.porDefinir === false) ? { porDefinir: undefined } : {}),
    }
    : limpio;
  const siguiente = {
    ...d,
    // Un insumo se reemplaza entero: normalizarSub ya conserva lo que vale, y
    // un campo que se va (la llegada, al volver a pendiente) se va de verdad.
    proyectos: d.proyectos.map((item) => item.id === pid
      ? { ...item, [key]: key === 'insumos' ? item[key].map((x) => (x.id === id ? limpioFinal : x)) : patchList(item[key], id, limpioFinal) } : item),
  };
  // Con el producto entregado, su envío y lo que faltaba antes quedan hechos.
  // Si se reabre, el envío de coordinación vuelve a estar en curso.
  // Quien indica que ya se envió cierra también el paso que lo lleva, aunque
  // el producto no haya pasado por versiones (dueño, 23 dic).
  if (key === 'entregables' && internoTerminado(limpioFinal) && !internoTerminado(actual)) return terminarPlanDelInterno(siguiente, pid, id);
  const reabreInterno = key === 'entregables' && internoTerminado(actual) && !entregableCerrado(limpioFinal);
  if (!cambiaEstadoEntregable && !reabreInterno) return siguiente;
  if (!limpioFinal.rondas?.length && !(patch.estado === 'entregado' && llevaRevision(d, pid, limpioFinal))) {
    const lleva = patch.estado === 'entregado' && limpioFinal.microId ? d.micros.find((mi) => mi.id === limpioFinal.microId) : null;
    if (!lleva) return siguiente;
    return lleva.estado === 'hecha' ? cerrarMacroSinPendientes(siguiente, lleva.macroId) : updMicro(lleva.id, { estado: 'hecha' })(siguiente);
  }
  if (patch.estado === 'entregado') {
    // Si su paso ya había quedado hecho con el visto bueno, lo que cierra la
    // macro es esta entrega.
    const entregado = avanzarPlanDelProducto(siguiente, pid, id, 'entregado');
    return cerrarMacroSinPendientes(entregado, entregado.micros.find((mi) => mi.id === limpioFinal.microId)?.macroId);
  }
  const envio = (actual.estado === 'entregado' || reabreInterno) && limpioFinal.microId ? d.micros.find((mi) => mi.id === limpioFinal.microId) : null;
  return envio?.estado === 'hecha' && !esDeQuienElabora(envio, pasosDelProducto(d, pid, limpioFinal), limpioFinal) ? updMicro(envio.id, { estado: 'en_curso' })(siguiente) : siguiente;
};

// Confirma como entregado lo que una nota dijo que se envió. Es la acción
// explícita que cierra el circuito reunión → entregable: el paso queda con la
// fecha en que se dijo (no la del clic) y con la nota que lo respalda. Sin una
// nota del proyecto que lo nombre, no hace nada.
export const marcarEntregadoSegunNota = ({ proyectoId, entregableId, entradaId }) => (d) => {
  const nota = (d.bitacora ?? []).find((entrada) => entrada.id === entradaId && entrada.proyectoId === proyectoId);
  const proyecto = (d.proyectos ?? []).find((item) => item.id === proyectoId);
  const entregable = proyecto?.entregables?.find((item) => item.id === entregableId);
  if (!nota || !entregable || entregable.estado === 'entregado' || faltaParaEnviar(d, proyectoId, entregable).length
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
// ── Ciclo de revisión de un entregable (lib/revision.js) ───────────────────
// Cada paso cambia las rondas y, cuando corresponde, el estado por updSub:
// así se siguen registrando las transiciones que miden el ciclo.
const entregableDe = (d, pid, id) => d.proyectos.find((p) => p.id === pid)?.entregables?.find((e) => e.id === id) ?? null;
const conRondas = (rondas, cambio) => rondas.map((r, i) => (i === rondas.length - 1 ? { ...r, ...cambio } : r));

// El equipo avisa que el producto está listo (o corregido): abre una ronda.
// `archivo` (opcional): el archivo de Drive que se envía, con la fecha de su
// último cambio (lib/drive-versiones.js); si después cambia, la app avisa.
// `cambios` (opcional): qué trae esta versión, en palabras de quien la envía.
// El plan acompaña la revisión (dueño, 21 dic: «¿por qué sale pendiente si
// ya lo recibí y lo estoy revisando?»). Qué actividad mueve cada paso está en
// lib/pasos-del-producto.js. Usa updMicro, así que respeta sus bloqueos (p. ej.
// una micro con su propio entregable abierto).
function avanzarPlanDelProducto(d, proyectoId, entregableId, paso) {
  const e = entregableDe(d, proyectoId, entregableId);
  const pasos = e ? pasosDelProducto(d, proyectoId, e) : [];
  if (!pasos.length) return d;
  const marcar = (micros, estado) => (x) => micros.reduce((y, mi) => (mi.estado === estado ? y : updMicro(mi.id, { estado })(y)), x);
  if (paso === 'enviado') {
    const hechos = pasosEnviados(pasos, e);
    if (!hechos.length) return d;
    // Cómo estaban, para devolverlos así si se retira el envío.
    const planAntes = hechos.map((mi) => ({ id: mi.id, estado: mi.estado }));
    return marcar(hechos, 'hecha')(updSub(proyectoId, 'entregables', entregableId, { rondas: conRondas(e.rondas, { planAntes }) })(d));
  }
  if (paso === 'entregado') {
    const hasta = pasos.findIndex((mi) => mi.id === e.microId);
    return marcar(pasos.slice(0, hasta + 1), 'hecha')(d);
  }
  const revision = pasoDeRevision(pasos, e);
  const propia = pasos.find((mi) => mi.id === e.microId);
  if (paso === 'revision') {
    const toca = revision ?? propia;
    return toca.estado === 'pendiente' ? marcar([toca], 'en_curso')(d) : d;
  }
  // Visto bueno: hecha la revisión y lo anterior. El equipo ya no debe nada
  // (dueño, 21 dic: «yo suelo enviar las cosas al cliente; ellos se encargan
  // de tenerlas listas y resolver mis comentarios»): también quedan hechos sus
  // pasos hasta el producto, y el envío, de coordinación, pasa a en curso.
  const hasta = pasos.slice(0, pasos.indexOf(propia) + 1);
  const deCoordinacion = (mi) => !esDeQuienElabora(mi, pasos, e);
  const corte = revision ? pasos.indexOf(revision) : -1;
  const cerrados = marcar([...pasos.slice(0, corte + 1), ...hasta.slice(corte + 1).filter((mi) => !deCoordinacion(mi))]
    .filter((mi) => mi !== propia), 'hecha')(d);
  // Si el producto cuelga de un paso del equipo («Entrega final»), ese paso
  // termina aquí aunque falte enviarlo: enviar no es suyo.
  if (revision && corte < pasos.indexOf(propia) && !deCoordinacion(propia)) {
    return conHistorialYMacro(cerrados, { ...cerrados, micros: patchList(cerrados.micros, propia.id, { estado: 'hecha' }) }, 'micros', propia.id);
  }
  const sigue = pasos.slice(corte + 1).find((mi) => mi.estado !== 'hecha' && deCoordinacion(mi));
  return sigue?.estado === 'pendiente' ? marcar([sigue], 'en_curso')(cerrados) : cerrados;
}

// Un documento interno termina con el visto bueno: sus pasos, también el de
// entrega si el plan lo tiene, quedan hechos y no hay envío que esperar.
function terminarPlanDelInterno(d, proyectoId, entregableId) {
  const e = entregableDe(d, proyectoId, entregableId);
  const pasos = pasosDelProducto(d, proyectoId, e);
  const propia = pasos.find((mi) => mi.id === e.microId);
  if (!propia) return d;
  const hasta = Math.max(...[propia, pasoDeRevision(pasos, e), pasoDeEnvio(pasos, e)].map((mi) => pasos.indexOf(mi)));
  const hechos = pasos.slice(0, hasta + 1).reduce((x, mi) => (mi.estado === 'hecha' ? x : updMicro(mi.id, { estado: 'hecha' })(x)), d);
  return cerrarMacroSinPendientes(hechos, propia.macroId);
}

export const marcarListoParaRevision = ({ proyectoId, entregableId, enviadoPor = null, fecha = new Date().toISOString(), archivo = null, cambios = '', adjuntos = null }) => (d) => {
  const e = entregableDe(d, proyectoId, entregableId);
  if (!e || e.estado === 'entregado' || e.estado === 'aprobado' || rondaAbierta(e)) return d;
  const archivoLimpio = normalizarArchivo(archivo);
  const adjuntosLimpios = normalizarAdjuntos(adjuntos);
  const nota = textoDeCambios(cambios);
  const rondas = [...(e.rondas ?? []), {
    enviadoEn: fecha, enviadoPor, ...(archivoLimpio ? { archivo: archivoLimpio } : {}),
    ...(adjuntosLimpios.length ? { adjuntos: adjuntosLimpios } : {}), ...(nota ? { cambios: nota } : {}),
  }];
  return avanzarPlanDelProducto(updSub(proyectoId, 'entregables', entregableId, { rondas, estado: 'en_revision' })(d), proyectoId, entregableId, 'enviado');
};
export const reenviarCorregido = marcarListoParaRevision;

// Un aviso «listo para revisión» que llegó del reporte del equipo. Se aplica
// una sola vez: si ya hay una ronda con ese mismo envío, no se repite aunque
// el aviso vuelva a leerse después de cerrada la ronda.
export const registrarAvisoListo = (aviso) => (d) => {
  const proyecto = d.proyectos.find((p) => p.id === aviso?.proyectoId && (p.entregables ?? []).some((e) => e.id === aviso.entregableId))
    ?? d.proyectos.find((p) => (p.entregables ?? []).some((e) => e.id === aviso?.entregableId));
  const e = proyecto?.entregables.find((item) => item.id === aviso.entregableId);
  if (!e || (e.rondas ?? []).some((r) => r.enviadoEn === aviso.enviadoEn)) return d;
  return marcarListoParaRevision({ proyectoId: proyecto.id, entregableId: e.id, enviadoPor: aviso.responsableId ?? null, fecha: aviso.enviadoEn })(d);
};

// El dueño toma el producto: queda en sus manos.
export const empezarRevision = ({ proyectoId, entregableId, fecha = new Date().toISOString() }) => (d) => {
  const e = entregableDe(d, proyectoId, entregableId);
  const abierta = e && rondaAbierta(e);
  if (!abierta || abierta.revisionDesde) return d;
  return avanzarPlanDelProducto(updSub(proyectoId, 'entregables', entregableId, { rondas: conRondas(e.rondas, { revisionDesde: fecha }) })(d), proyectoId, entregableId, 'revision');
};

// Un producto que llegó fuera del formulario (por correo o en persona): el
// dueño lo registra y lo toma en el mismo paso, en una ronda nueva sin
// remitente cuya revisión empieza al recibirlo.
// `llegoEl` (día ISO) dice cuándo lo entregaron si fue antes de registrarlo
// (dueño, 3 oct: «la persona cumplió con el plazo», lo registró al día
// siguiente): la ronda llega ese día y la revisión empieza al registrarla.
export const recibirParaRevision = ({ proyectoId, entregableId, fecha = new Date().toISOString(), llegoEl = null, llegoA = null, archivo = null, cambios = '' }) => (d) => {
  const llegada = instanteDeLlegada(llegoEl, fecha, llegoA);
  const abierto = marcarListoParaRevision({ proyectoId, entregableId, enviadoPor: null, fecha: llegada.instante, archivo, cambios })(d);
  if (abierto === d) return d;
  const conHora = llegada.sinHora ? marcarRondaSinHora(abierto, proyectoId, entregableId) : abierto;
  return empezarRevision({ proyectoId, entregableId, fecha })(conHora);
};

const marcarRondaSinHora = (d, proyectoId, entregableId) => {
  const e = entregableDe(d, proyectoId, entregableId);
  return updSub(proyectoId, 'entregables', entregableId, { rondas: conRondas(e.rondas, { llegoSinHora: true }) })(d);
};

// El instante de una llegada dicha por día y, si se sabe, por hora
// («ayer a las 6 p. m.»). Sin hora: el mediodía de ese día, marcado como
// llegada sin hora para no inventarla; el mismo día sin hora es el momento
// de registrarla. Nunca después de registrarla.
function instanteDeLlegada(dia, registro, hora = null) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dia ?? '')) return { instante: registro, sinHora: false };
  const conHora = /^\d{2}:\d{2}$/.test(hora ?? '');
  const momento = new Date(`${dia}T${conHora ? hora : '12:00'}:00`);
  if (Number.isNaN(momento.getTime())) return { instante: registro, sinHora: false };
  if (!conHora && diaDeTrabajo(registro) === dia) return { instante: registro, sinHora: false };
  if (momento.toISOString() > registro) return { instante: registro, sinHora: false };
  return { instante: momento.toISOString(), sinHora: !conHora };
}

// Corrige el día en que llegó una ronda registrada a mano. No puede quedar
// antes de que se devolviera la ronda anterior ni después de que empezara su
// revisión (o se cerrara).
export const fijarLlegadaRonda = ({ proyectoId, entregableId, ronda, dia, hora = null }) => (d) => {
  const e = entregableDe(d, proyectoId, entregableId);
  const rondas = e?.rondas ?? [];
  const indice = Number(ronda) - 1;
  const objetivo = rondas[indice];
  if (!objetivo || objetivo.enviadoPor) return d;
  const tope = objetivo.revisionDesde ?? objetivo.cerradaEn ?? new Date().toISOString();
  const { instante: enviadoEn, sinHora } = instanteDeLlegada(dia, tope, hora);
  const piso = rondas[indice - 1]?.cerradaEn ?? null;
  if ((enviadoEn === objetivo.enviadoEn && sinHora === Boolean(objetivo.llegoSinHora)) || (piso && enviadoEn < piso)) return d;
  return updSub(proyectoId, 'entregables', entregableId, {
    rondas: rondas.map((r, i) => {
      if (i !== indice) return r;
      const { llegoSinHora: _previo, ...resto } = r;
      return { ...resto, enviadoEn, ...(sinHora ? { llegoSinHora: true } : {}) };
    }),
  })(d);
};

export const darVistoBueno = ({ proyectoId, entregableId, fecha = new Date().toISOString() }) => (d) => {
  const e = entregableDe(d, proyectoId, entregableId);
  const abierta = e && rondaAbierta(e);
  if (!abierta) return d;
  const rondas = conRondas(e.rondas, { revisionDesde: abierta.revisionDesde ?? fecha, resultado: 'visto_bueno', cerradaEn: fecha });
  // En lo interno, updSub ya terminó el plan.
  const aprobado = updSub(proyectoId, 'entregables', entregableId, { rondas, estado: 'aprobado' })(d);
  const siguiente = internoTerminado(entregableDe(aprobado, proyectoId, entregableId)) ? aprobado
    : avanzarPlanDelProducto(aprobado, proyectoId, entregableId, 'visto_bueno');
  // Los pasos del plan que movió, para dejarlos igual si se retira.
  const antes = new Map((d.micros ?? []).map((mi) => [mi.id, mi.estado]));
  const planVisto = (siguiente.micros ?? [])
    .filter((mi) => antes.has(mi.id) && antes.get(mi.id) !== mi.estado)
    .map((mi) => ({ id: mi.id, de: antes.get(mi.id), a: mi.estado }));
  // Sin actividades detrás no hay nada que recordar; si las hay y ninguna se
  // movió, la lista vacía lo dice.
  if (!planVisto.length && !entregableDe(d, proyectoId, entregableId)?.microId) return siguiente;
  return updSub(proyectoId, 'entregables', entregableId, { rondas: conRondas(entregableDe(siguiente, proyectoId, entregableId).rondas, { planVisto }) })(siguiente);
};

// Los pasos del plan que vuelven a abrirse al retirar el visto bueno: los que
// cerró y siguen cerrados. Sin ese registro (versiones de antes), el de la revisión.
export function pasosQueReabre(d, proyectoId, entregable) {
  const ultima = entregable?.rondas?.at(-1);
  if (ultima?.resultado !== 'visto_bueno') return [];
  const porId = new Map((d.micros ?? []).map((mi) => [mi.id, mi]));
  if (Array.isArray(ultima.planVisto)) {
    return ultima.planVisto.filter((p) => porId.get(p?.id)?.estado === p?.a).map((p) => ({ micro: porId.get(p.id), estado: p.de }));
  }
  const revision = ultimaRevisionHecha(pasosDelProducto(d, proyectoId, entregable), entregable);
  return revision ? [{ micro: revision, estado: 'en_curso' }] : [];
}

// Retira el visto bueno: la misma versión vuelve a revisión, con sus archivos y
// observaciones, sin abrir una nueva (23 dic).
export const retirarVistoBueno = ({ proyectoId, entregableId, extra = {} }) => (d) => {
  const e = entregableDe(d, proyectoId, entregableId);
  const ultima = e?.rondas?.at(-1);
  if (ultima?.resultado !== 'visto_bueno') return d;
  const reabre = pasosQueReabre(d, proyectoId, e);
  const { planVisto: _p, ...ronda } = ultima;
  const rondas = [...e.rondas.slice(0, -1), { ...ronda, resultado: null, cerradaEn: null }];
  const abierto = updSub(proyectoId, 'entregables', entregableId, { ...extra, rondas, estado: 'en_revision' })(d);
  return reabre.reduce((x, { micro, estado }) => updMicro(micro.id, { estado })(x), abierto);
};

// Cambiar el estado de un producto desde el Plan o por la API sigue el mismo
// ciclo que Por revisar: «en revisión» abre una ronda y «aprobado» le da el
// visto bueno a la que esté abierta, en vez de dejarla a medias.
export const pasarEntregableA = ({ proyectoId, entregableId, estado, fecha = new Date().toISOString(), extra = {} }) => (d) => {
  const abierta = rondaAbierta(entregableDe(d, proyectoId, entregableId));
  if (estado === 'en_revision' && !abierta) {
    const retirado = retirarVistoBueno({ proyectoId, entregableId, extra })(d);
    if (retirado !== d) return retirado;
    const recibido = recibirParaRevision({ proyectoId, entregableId, fecha })(d);
    if (recibido !== d) return recibido;
  }
  if (estado === 'aprobado' && abierta) return darVistoBueno({ proyectoId, entregableId, fecha })(d);
  const siguiente = updSub(proyectoId, 'entregables', entregableId, { estado, ...extra })(d);
  // Visto bueno sin versiones: si el plan tiene borrador y revisión, quedan
  // hechos y el envío pasa a en curso, como con versiones.
  const e = entregableDe(siguiente, proyectoId, entregableId);
  return estado === 'aprobado' && siguiente !== d && e && !internoTerminado(e) && llevaRevision(siguiente, proyectoId, e)
    ? avanzarPlanDelProducto(siguiente, proyectoId, entregableId, 'visto_bueno') : siguiente;
};

// Vuelve a manos del equipo con comentarios y un plazo (el mismo día si no
// se indica otro). Con `observaciones` (una por punto) cada una queda
// pendiente, para verificarla en la ronda siguiente; el comentario de siempre
// se arma con ellas, una por línea.
export const devolverConComentarios = ({ proyectoId, entregableId, comentarios = '', mensaje = '', observaciones = null, plazo = null, fecha = new Date().toISOString() }) => (d) => {
  const e = entregableDe(d, proyectoId, entregableId);
  const abierta = e && rondaAbierta(e);
  const lista = observacionesEscritas(observaciones).map((o, i) => ({ id: `o${i + 1}`, ...o, estado: 'pendiente' }));
  const saludo = limpiarMensaje(mensaje);
  const texto = String(comentarios ?? '').trim() || lista.map((o) => o.texto).join('\n');
  if (!abierta || !texto) return d;
  const plazoCorreccion = plazo || plazoCorreccionPorDefecto(hoyISO(new Date(fecha)), feriadosSet(d));
  const rondas = conRondas(e.rondas, {
    revisionDesde: abierta.revisionDesde ?? fecha, resultado: 'comentarios', comentarios: texto, plazoCorreccion, cerradaEn: fecha,
    ...(lista.length ? { observaciones: lista } : {}),
    ...(saludo ? { mensaje: saludo } : {}),
  });
  return updSub(proyectoId, 'entregables', entregableId, { rondas, estado: 'en_curso' })(d);
};

// El dueño verifica una observación de una ronda devuelta: resuelta o
// pendiente todavía. `falta`: lo que queda de una resuelta en parte; null no
// lo toca y vacío lo quita. Marcarla resuelta lo conserva, por si fue un error.
export const marcarObservacion = ({ proyectoId, entregableId, ronda, observacionId, estado, falta = null }) => (d) => {
  const e = entregableDe(d, proyectoId, entregableId);
  if (!e || !ESTADOS_OBSERVACION.includes(estado)) return d;
  const rondas = e.rondas ?? [];
  const indice = Number(ronda) - 1;
  const objetivo = rondas[indice];
  const dicho = falta === null ? null : String(falta).trim().slice(0, MAX_RESPUESTA);
  if (!objetivo?.observaciones?.some((o) => o.id === observacionId && (o.estado !== estado || (dicho !== null && dicho !== (o.falta ?? ''))))) return d;
  const observaciones = objetivo.observaciones.map((o) => {
    if (o.id !== observacionId) return o;
    const { falta: antes, ...resto } = o;
    const queda = dicho ?? antes;
    return { ...resto, estado, ...(queda ? { falta: queda } : {}) };
  });
  return updSub(proyectoId, 'entregables', entregableId, {
    rondas: rondas.map((r, i) => (i === indice ? { ...r, observaciones } : r)),
  })(d);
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

// Esfuerzo declarado: un nivel del 1 al 10 o ausencia. Los nombres de la
// escala anterior se guardan ya como número.
const esfuerzoSeguro = (valor) => nivelDeEsfuerzo(valor);
// Esfuerzo por persona: se conservan sólo entradas de responsables activos con
// un nivel válido. Un mapa vacío colapsa a null (la actividad cae al fallback).
const esfuerzoPorResponsableSeguro = (d, mapa) => {
  if (!mapa || typeof mapa !== 'object' || Array.isArray(mapa)) return null;
  const activos = new Set((d.responsables ?? [])
    .filter((responsable) => responsable?.id && responsable.estado !== 'retirado')
    .map((responsable) => responsable.id));
  const salida = {};
  for (const [id, nivel] of Object.entries(mapa)) {
    if (activos.has(id) && nivelDeEsfuerzo(nivel) !== null) salida[id] = nivelDeEsfuerzo(nivel);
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

// De dónde salió una actividad creada desde lo acordado en una reunión: la
// sesión, la nota y la línea. Es trazabilidad, no se edita.
const origenSeguro = (origen) => (origen && typeof origen.entradaId === 'string'
  ? {
    origen: {
      reunionId: typeof origen.reunionId === 'string' ? origen.reunionId : null,
      entradaId: origen.entradaId,
      linea: Number.isInteger(origen.linea) ? origen.linea : null,
    },
  }
  : {});

export const addMacro = ({ proyectoId, etapaId, nombre, inicio, fin, responsableId, responsableIds, esfuerzo, esfuerzoPorResponsable, predecesoraClave, origen, evento, horaInicio, horaFin, espera, momento }) => (d) => {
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
      ...origenSeguro(origen),
      // Evento: solo una macro de un día puede serlo, y solo él lleva hora.
      ...(evento === true && inicio === fin ? { evento: true } : {}),
      ...horarioDeEvento({ evento, inicio, fin, horaInicio, horaFin }),
      ...esperaSegura(espera),
      ...momentoSeguro(momento),
    }],
  };
};
// Motivo agregado después de mover una fecha (desde el aviso del arrastre):
// se anota en el último cambio de la actividad, sin crear un cambio nuevo.
export const anotarMotivoUltimoCambio = ({ kind, id, motivo }) => (d) => {
  const coleccion = kind === 'macro' ? 'macros' : kind === 'micro' ? 'micros' : null;
  const { motivo: texto, enlace } = partirMotivo(typeof motivo === 'string' ? motivo : '');
  const actual = coleccion ? d[coleccion]?.find((item) => item.id === id) : null;
  const historial = Array.isArray(actual?.historial) ? actual.historial : [];
  // El último cambio de fechas: si después se cambió otra cosa (responsable,
  // estado), el motivo sigue yendo al movimiento.
  const indice = historial.findLastIndex((entrada) => entrada.cambios?.some((c) => ['inicio', 'fin', 'fecha', 'dias'].includes(c.campo)));
  if (!texto || indice < 0) return d;
  const siguiente = historial.map((entrada, i) => (i === indice ? { ...entrada, motivo: texto, ...(enlace ? { enlace } : {}) } : entrada));
  return { ...d, [coleccion]: patchList(d[coleccion], id, { historial: siguiente }) };
};
export const updMacro = (id, patch, nota = {}) => (d) => {
  const actual = d.macros.find((item) => item.id === id);
  if (['en_curso', 'hecha'].includes(patch?.estado) && pideConfirmarInicio(d, actual)) return d;
  if (!actual || !proyectoOperativo(d, actual.proyectoId) || !macroValida({ ...actual, ...patch })) return d;
  if (patch.estado === 'hecha' && bloqueoFinalizacionMacro(d, id).bloqueada) return d;
  // Regla estructural del esfuerzo: la macro con micros no lo declara — el
  // esfuerzo vive en cada micro. Sólo la macro-hoja acepta el campo.
  let patchConReglas = conEsperaYMomento(patchResponsablesActividad(d, patch));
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
  // Evento: se marca solo en una macro de un día; si la macro se alarga, deja
  // de serlo.
  const inicioNuevo = patchConReglas.inicio ?? actual.inicio;
  const finNuevo = patchConReglas.fin ?? actual.fin;
  if (Object.hasOwn(patchConReglas, 'evento') || actual.evento) {
    patchConReglas = { ...patchConReglas, evento: (patchConReglas.evento ?? actual.evento) === true && inicioNuevo === finNuevo };
  }
  // La hora va con el evento: si deja de serlo, o la hora no es válida, se quita.
  if (['evento', 'horaInicio', 'horaFin'].some((campo) => Object.hasOwn(patchConReglas, campo)) || actual.horaInicio) {
    const horario = horarioDeEvento({ ...actual, ...patchConReglas, inicio: inicioNuevo, fin: finNuevo });
    patchConReglas = { ...patchConReglas, horaInicio: horario?.horaInicio ?? null, horaFin: horario?.horaFin ?? null };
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
  return conHistorial(d, { ...d, macros, proyectos }, 'macros', id, nota);
};
// `conMicros`: sus micros se van con ella; sus entregables se conservan.
export const delMacro = (id, { conMicros = false } = {}) => (datos) => {
  const actual = datos.macros.find((item) => item.id === id);
  if (!actual || !proyectoOperativo(datos, actual.proyectoId)) return datos;
  const d = conMicros ? datos.micros.filter((mi) => mi.macroId === id).reduce((previo, mi) => delMicro(mi.id)(previo), datos) : datos;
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

// Lleva una macro (con sus micros, que cuelgan de ella) a otra fase del mismo
// proyecto. Queda antes de `antesDeId` si es una macro de la fase destino; si
// no, al final de esa fase. Fechas, responsables y avance no cambian.
export const moverMacroAFase = (pid, macroId, etapaDestinoId, antesDeId = null) => (d) => {
  const proyecto = proyectoOperativo(d, pid);
  if (!proyecto || !(proyecto.etapas ?? []).some((e) => e.id === etapaDestinoId)) return d;
  const macro = d.macros.find((m) => m.id === macroId && m.proyectoId === pid);
  if (!macro || macroId === antesDeId) return d;
  const movida = { ...macro, etapaId: etapaDestinoId };
  const resto = d.macros.filter((m) => m.id !== macroId);
  const esDestino = (m) => m.proyectoId === pid && m.etapaId === etapaDestinoId;
  let indice = antesDeId ? resto.findIndex((m) => m.id === antesDeId && esDestino(m)) : -1;
  if (indice < 0) {
    const ultimo = resto.reduce((acc, m, i) => (esDestino(m) ? i : acc), -1);
    indice = ultimo >= 0 ? ultimo + 1 : resto.length;
  }
  if (macro.etapaId === etapaDestinoId && d.macros.indexOf(macro) === indice) return d;
  return { ...d, macros: [...resto.slice(0, indice), movida, ...resto.slice(indice)] };
};

export const reordenarMicros = (pid, macroId, ordenIds) => (d) => {
  if (!proyectoOperativo(d, pid)) return d;
  const micros = reordenarSubconjunto(d.micros, (mi) => mi.proyectoId === pid && mi.macroId === macroId, ordenIds);
  return micros === d.micros ? d : { ...d, micros };
};

// Lleva una micro a otra macro del mismo proyecto: antes de `antesDeId` si es
// una micro de la macro destino; si no, al final de ella. Como en addMicro, si
// la macro destino recibe su primera micro, su esfuerzo declarado se retira
// (pasa a vivir en las micros). Fechas, responsables, avance y entregables de
// la micro no cambian.
export const moverMicroAMacro = (pid, microId, macroDestinoId, antesDeId = null) => (d) => {
  if (!proyectoOperativo(d, pid) || microId === antesDeId) return d;
  const micro = d.micros.find((mi) => mi.id === microId && mi.proyectoId === pid);
  const destino = d.macros.find((m) => m.id === macroDestinoId && m.proyectoId === pid);
  if (!micro || !destino) return d;
  const movida = { ...micro, macroId: macroDestinoId };
  const resto = d.micros.filter((mi) => mi.id !== microId);
  const esDestino = (mi) => mi.proyectoId === pid && mi.macroId === macroDestinoId;
  let indice = antesDeId ? resto.findIndex((mi) => mi.id === antesDeId && esDestino(mi)) : -1;
  if (indice < 0) {
    const ultimo = resto.reduce((acc, mi, i) => (esDestino(mi) ? i : acc), -1);
    indice = ultimo >= 0 ? ultimo + 1 : resto.length;
  }
  if (micro.macroId === macroDestinoId && d.micros.indexOf(micro) === indice) return d;
  const destinoEraHoja = !resto.some(esDestino);
  const macros = destinoEraHoja && (destino.esfuerzo || destino.esfuerzoPorResponsable)
    ? d.macros.map((m) => (m.id === macroDestinoId
      ? (({ esfuerzo: _retirado, esfuerzoPorResponsable: _retiradoEpr, ...restoMacro }) => restoMacro)(m)
      : m))
    : d.macros;
  return { ...d, macros, micros: [...resto.slice(0, indice), movida, ...resto.slice(indice)] };
};

export const addMicro = ({ proyectoId, macroId, nombre, fecha, dias, responsableId, responsableIds, esfuerzo, esfuerzoPorResponsable, predecesoraClave, origen, espera, momento, pasos = null }) => (d) => {
  if (!proyectoOperativo(d, proyectoId) || !microValida({ fecha, dias })) return d;
  const pasosNuevos = pasosDesdeTextos(pasos).slice(0, MAX_PASOS);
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
      ...origenSeguro(origen),
      ...esperaSegura(espera),
      ...momentoSeguro(momento),
      // Opcionales: sin pasos, a quien la hace no se le pide marcar nada.
      ...(pasosNuevos.length ? { pasos: pasosNuevos } : {}),
    }],
  };
};
// Serie de entregas (reportes semanales), en un solo cambio: una micro de un
// día por fecha dentro de la macro y, si se pide, un entregable por micro.
export const crearSerieDeEntregas = ({ proyectoId, macroId, nombre, fechas, responsableIds = [], conEntregable = true, semanal = true, pasos = null }) => (d) => {
  const macro = d.macros.find((item) => item.id === macroId && item.proyectoId === proyectoId);
  const base = String(nombre ?? '').trim();
  const lista = [...new Set(Array.isArray(fechas) ? fechas : [])].filter(fechaIsoValida).sort().slice(0, MAX_ENTREGAS_SERIE);
  if (!macro || !proyectoOperativo(d, proyectoId) || !base || lista.length === 0) return d;
  let siguiente = d;
  lista.forEach((fecha, i) => {
    const antes = siguiente;
    siguiente = addMicro({ proyectoId, macroId, nombre: nombreDeEntrega(base, i + 1, semanal), fecha, dias: 1, responsableIds, pasos })(siguiente);
    if (siguiente === antes || !conEntregable) return;
    const micro = siguiente.micros.at(-1);
    siguiente = addEntregable(proyectoId, { nombre: micro.nombre, microId: micro.id, responsableIds })(siguiente);
  });
  return siguiente;
};
// Duplicar una micro o una macro sin micros (U20): copia nombre, fechas,
// responsables y esfuerzo; nace pendiente, sin predecesora ni entregables, y
// queda justo debajo de la original. Una macro con micros no se duplica aquí.
export const duplicarActividad = (kind, id) => (d) => {
  const coleccion = kind === 'macro' ? 'macros' : kind === 'micro' ? 'micros' : null;
  const original = coleccion ? (d[coleccion] ?? []).find((item) => item.id === id) : null;
  if (!original) return d;
  if (kind === 'macro' && (d.micros ?? []).some((mi) => mi.macroId === id)) return d;
  const comun = {
    proyectoId: original.proyectoId,
    nombre: `${original.nombre} (copia)`,
    responsableId: original.responsableId ?? null,
    responsableIds: original.responsableIds ?? [],
    esfuerzo: original.esfuerzo,
    esfuerzoPorResponsable: original.esfuerzoPorResponsable,
    predecesoraClave: null,
  };
  const siguiente = kind === 'macro'
    ? addMacro({ ...comun, etapaId: original.etapaId, inicio: original.inicio, fin: original.fin, evento: original.evento, horaInicio: original.horaInicio, horaFin: original.horaFin })(d)
    : addMicro({ ...comun, macroId: original.macroId, fecha: original.fecha, dias: original.dias ?? 1 })(d);
  if (siguiente === d) return d;
  const lista = siguiente[coleccion];
  const copia = lista[lista.length - 1];
  const resto = lista.slice(0, -1);
  const posicion = resto.findIndex((item) => item.id === id) + 1;
  return { ...siguiente, [coleccion]: [...resto.slice(0, posicion), copia, ...resto.slice(posicion)] };
};
export const updMicro = (id, patch, nota = {}) => (d) => {
  const actual = d.micros.find((item) => item.id === id);
  if (['en_curso', 'hecha'].includes(patch?.estado) && pideConfirmarInicio(d, actual)) return d;
  if (!actual || !proyectoOperativo(d, actual.proyectoId) || !microValida({ ...actual, ...patch })) return d;
  if (patch.estado === 'hecha' && bloqueoFinalizacionActividad(d, 'micro', id).bloqueada) return d;
  let patchConReglas = conEsperaYMomento(patchResponsablesActividad(d, patch));
  // El plazo de una respuesta que vence con la micro se mueve con ella.
  if (actual.espera?.hasta && !actual.espera.llegoEn && !Object.hasOwn(patch, 'espera') && actual.espera.hasta === rangoMicro(actual).fin) {
    const hasta = rangoMicro({ ...actual, ...patch }).fin;
    if (hasta !== actual.espera.hasta) patchConReglas = { ...patchConReglas, espera: { ...actual.espera, hasta } };
  }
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
  // Cambiar de macro desde el formulario sigue la misma regla que addMicro y
  // moverMicroAMacro: si la macro destino recibe su primera micro, su esfuerzo
  // declarado se retira (pasa a vivir en las micros).
  const macroDestinoId = Object.hasOwn(limpio, 'macroId') && limpio.macroId !== actual.macroId ? limpio.macroId : null;
  const destinoEraHoja = macroDestinoId && !d.micros.some((mi) => mi.macroId === macroDestinoId);
  const macros = destinoEraHoja
    ? d.macros.map((m) => (m.id === macroDestinoId && (m.esfuerzo || m.esfuerzoPorResponsable)
      ? (({ esfuerzo: _retirado, esfuerzoPorResponsable: _retiradoEpr, ...restoMacro }) => restoMacro)(m)
      : m))
    : d.macros;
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
  return conHistorialYMacro(d, { ...d, macros, micros, proyectos }, 'micros', id, nota);
};

// «Mover a continuación» (C2): lo interno de una cadena atrasada pasa a sus
// fechas probables, con la misma duración. Lo oficial no se mueve aquí (pide
// motivo) ni una macro con micros (se mueve en el cronograma).
export const moverCadenaAContinuacion = ({ proyectoId, clave, hoy = hoyISO() }) => (d) => {
  const riesgo = riesgosDeCascada(d, proyectoId, hoy).find((item) => item.clave === clave);
  if (!riesgo) return d;
  let siguiente = d;
  for (const paso of riesgo.porMover) {
    if (paso.oficial) continue;
    if (paso.kind === 'micro') siguiente = updMicro(paso.id, paso.mover)(siguiente);
    else if (!macroTieneMicros(siguiente, paso.id)) siguiente = updMacro(paso.id, { inicio: paso.inicio, fin: paso.fin })(siguiente);
  }
  return siguiente;
};

// "Dejar la fecha" y "Está bien así": el aviso del cronograma no vuelve a salir
// hasta que cambie su causa. No cambia fechas ni el historial. `dejar: false`
// lo vuelve a mostrar.
export const dejarAvisoDelCronograma = ({ kind, id, aviso, dejar = true, hoy = hoyISO() }) => (d) => {
  const coleccion = coleccionActividad(kind);
  const actual = coleccion ? d[coleccion].find((item) => item.id === id) : null;
  if (!actual || !AVISOS_DEL_CRONOGRAMA[aviso] || !proyectoOperativo(d, actual.proyectoId)) return d;
  const { [aviso]: previo, ...otros } = actual.avisosDejados ?? {};
  const firma = dejar ? AVISOS_DEL_CRONOGRAMA[aviso](d, actual.proyectoId, hoy).get(`${kind}:${id}`)?.firma : null;
  if (dejar ? !firma || firma === previo : !previo) return d;
  return { ...d, [coleccion]: patchList(d[coleccion], id, { avisosDejados: firma ? { ...otros, [aviso]: firma } : otros }) };
};

// «Llegó la respuesta»: la espera queda cerrada con su día de llegada (se
// conserva para saber cuánto tardó) y la actividad sigue como estaba.
export const llegoLaRespuesta = ({ kind, id, fecha = hoyISO() }) => (d) => {
  const coleccion = coleccionActividad(kind);
  const actual = coleccion ? d[coleccion]?.find((item) => item.id === id) : null;
  if (!actual?.espera || actual.espera.llegoEn || !fechaIsoValida(fecha)) return d;
  const espera = { ...actual.espera, llegoEn: fecha };
  return kind === 'macro' ? updMacro(id, { espera })(d) : updMicro(id, { espera })(d);
};

export const confirmarActividadRealizada = ({ kind, id, ...realizacion }) => (d) => {
  const coleccion = coleccionActividad(kind);
  const actual = coleccion ? d[coleccion]?.find((item) => item.id === id) : null;
  if (!actual || !proyectoOperativo(d, actual.proyectoId)) return d;
  // Espera una aprobación que falta (tanda 4): primero «Empezar igual».
  if (pideConfirmarInicio(d, actual)) return d;
  if (bloqueoFinalizacionActividad(d, kind, id).bloqueada) return d;

  const responsablesPermitidos = new Set(
    (d.responsables ?? [])
      .filter((responsable) => responsable?.id && responsable.estado !== 'retirado')
      .map((responsable) => responsable.id)
  );
  const registro = normalizarRealizacion(realizacion, { responsablesPermitidos });
  if (!registro) return d;

  return conHistorialYMacro(d, {
    ...d,
    [coleccion]: patchList(d[coleccion], id, { estado: 'hecha', realizacion: registro }),
  }, coleccion, id);
};

// «Todavía falta»: coordinación la devuelve con lo que falta (`texto`,
// opcional), quién lo dijo y cuándo; queda en `devuelta`.
export const devolverActividadAvisada = ({ kind, id, por = null, texto = '', en }) => (d) => {
  const coleccion = coleccionActividad(kind);
  const actual = coleccion ? d[coleccion]?.find((item) => item.id === id) : null;
  if (!actual?.avisoListo || actual.estado === 'hecha' || !proyectoOperativo(d, actual.proyectoId)) return d;
  const { avisoListo: _retirado, ...resto } = actual;
  const falta = String(texto ?? '').replace(/\s+/g, ' ').trim();
  const devuelta = { ...(por ? { por } : {}), ...(falta ? { texto: falta } : {}), en };
  return { ...d, [coleccion]: d[coleccion].map((item) => (item.id === id ? { ...resto, devuelta } : item)) };
};

// Cuánto falta de algo vencido, dicho por quien lo sigue: suma esos días a la
// carga desde hoy. `dias: null` lo quita.
export const decirCuantoFalta = ({ kind, id, dias, hoy = hoyISO() }) => (d) => {
  const coleccion = coleccionActividad(kind);
  const actual = coleccion ? d[coleccion]?.find((item) => item.id === id) : null;
  if (!actual || actual.estado === 'hecha' || !proyectoOperativo(d, actual.proyectoId)) return d;
  if (dias == null) {
    const { porTerminar: _quitado, ...resto } = actual;
    return { ...d, [coleccion]: d[coleccion].map((item) => (item.id === id ? resto : item)) };
  }
  if (!DIAS_POR_TERMINAR.includes(dias) || !fechaIsoValida(hoy)) return d;
  return { ...d, [coleccion]: patchList(d[coleccion], id, { porTerminar: { dias, desde: hoy } }) };
};

// «Terminé» de quien la hace: { por, en }. La actividad sigue abierta hasta
// que coordinación la cierre; null retira el aviso.
export const avisarActividadLista = ({ kind, id, aviso }) => (d) => {
  const coleccion = coleccionActividad(kind);
  const actual = coleccion ? d[coleccion]?.find((item) => item.id === id) : null;
  if (!actual || actual.estado === 'hecha' || !proyectoOperativo(d, actual.proyectoId)) return d;
  if (!aviso) {
    const { avisoListo: _retirado, ...resto } = actual;
    return { ...d, [coleccion]: d[coleccion].map((item) => (item.id === id ? resto : item)) };
  }
  return { ...d, [coleccion]: patchList(d[coleccion], id, { avisoListo: { por: aviso.por, en: aviso.en } }) };
};

// «Ando en ello» y «Pedir apoyo» (dueño, 23 dic): quién y cuándo, en
// `enEllo` y `apoyo`. Lo primero pone en curso la actividad y el producto que
// se entrega con ella; ninguno mueve fechas ni la cierra.
export const marcarEnEllo = ({ kind, id, por, en, producto = null }) => (d) => {
  const coleccion = coleccionActividad(kind);
  const actual = coleccion ? d[coleccion]?.find((item) => item.id === id) : null;
  if (!actual || actual.estado === 'hecha' || !proyectoOperativo(d, actual.proyectoId)) return d;
  const siguiente = (kind === 'micro' ? updMicro : updMacro)(id, { estado: 'en_curso', enEllo: { por, en } })(d);
  if (siguiente === d) return d;
  return producto?.estado === 'pendiente' ? updSub(actual.proyectoId, 'entregables', producto.id, { estado: 'en_curso' })(siguiente) : siguiente;
};
export const anotarApoyo = ({ kind, id, por, en }) => (d) => {
  const coleccion = coleccionActividad(kind);
  const actual = coleccion ? d[coleccion]?.find((item) => item.id === id) : null;
  if (!actual || !proyectoOperativo(d, actual.proyectoId)) return d;
  return { ...d, [coleccion]: patchList(d[coleccion], id, { apoyo: { por, en } }) };
};

export const reabrirActividadRealizada = ({ kind, id }) => (d) => {
  const coleccion = coleccionActividad(kind);
  const actual = coleccion ? d[coleccion]?.find((item) => item.id === id) : null;
  if (!actual || actual.estado !== 'hecha' || !proyectoOperativo(d, actual.proyectoId)) return d;
  return conHistorialYMacro(d, { ...d, [coleccion]: patchList(d[coleccion], id, { estado: 'pendiente', realizacion: null, avisoListo: undefined }) }, coleccion, id);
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
  if (estado === 'en_curso' && pideConfirmarInicio(d, actual)) return d;
  return conHistorial(d, { ...d, [coleccion]: patchList(d[coleccion], id, { estado, realizacion: null }) }, coleccion, id);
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
const enDecimas = (n) => String(Math.round(n * 10) / 10).replace('.', ',');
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
  // Puede compartirse con alguien que no se mide: el origen es quien dice la
  // sugerencia, no siempre el primero de la lista.
  const responsableOrigen = d.responsables.find((item) => item.id === sugerencia?.responsableId);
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
  // Al correr una macro van sus micros: si alguna ya cambió, la propuesta es vieja.
  const tambien = new Map((esReasignacion ? [] : sugerencia?.tambien ?? []).map((x) => [x.id, x]));
  const microsVigentes = [...tambien].every(([id, x]) => d.micros.some((m) => m.id === id && m.macroId === tarea?.id
    && m.fecha === x.fecha && m.estado === 'pendiente'));
  if (
    !tarea || !proyecto || !fechasValidas || !fechasVigentes || !microsVigentes || !reasignacionValida
    || tarea.proyectoId !== proyecto.id || !responsablesDeActividad(tarea).includes(sugerencia.responsableId)
  ) return d;

  const { [sugerencia.responsableId]: esfuerzoOrigen, ...esfuerzos } = tarea.esfuerzoPorResponsable ?? {};
  const patch = esReasignacion
    ? {
      ...patchResponsablesActividad(d, {
        responsableIds: responsablesDeActividad(tarea).map((id) => (id === sugerencia.responsableId ? responsableDestino.id : id)),
      }),
      ...(esfuerzoOrigen === undefined ? {} : { esfuerzoPorResponsable: { ...esfuerzos, [responsableDestino.id]: esfuerzoOrigen } }),
    }
    : sugerencia.kind === 'macro'
      ? { inicio: sugerencia.propuesta.inicio, fin: sugerencia.propuesta.fin }
      : { fecha: sugerencia.propuesta.inicio };
  const actualizadas = patchList(lista, tarea.id, patch);
  const microsMovidas = d.micros.map((m) => (tambien.has(m.id) ? { ...m, fecha: addDays(m.fecha, sugerencia.desplazamientoDias) } : m));
  const finMicro = new Map(microsMovidas.filter((m) => tambien.has(m.id)).map((m) => [m.id, rangoMicro(m).fin]));
  const accion = esReasignacion
    ? `se reasignó de ${responsableOrigen.nombre} a ${responsableDestino.nombre}, conservando sus fechas, del ${fmtCorto(sugerencia.original.inicio)} al ${fmtCorto(sugerencia.original.fin)}`
    : `cambió de fechas, antes del ${fmtCorto(sugerencia.original.inicio)} al ${fmtCorto(sugerencia.original.fin)} y ahora del ${fmtCorto(sugerencia.propuesta.inicio)} al ${fmtCorto(sugerencia.propuesta.fin)} (${sugerencia.desplazamientoDias} días después${tambien.size ? `, con ${tambien.size === 1 ? 'su micro' : `sus ${tambien.size} micros`}` : ''})`;
  const texto = `Ajuste por capacidad: "${tarea.nombre}" ${accion}. La decisión reduce el exceso estimado de ${enDecimas(sugerencia.excesoPortafolioAntes)} a ${enDecimas(sugerencia.excesoPortafolioDespues)} días de carga${sugerencia.lineaBaseAfectada ? ' y cambia fechas del plan aprobado' : ''}.`;
  return {
    ...d,
    ...(sugerencia.kind === 'macro' ? {
      macros: actualizadas,
      ...(tambien.size ? { micros: microsMovidas } : {}),
      proyectos: d.proyectos.map((item) => item.id === proyecto.id
        ? {
          ...item,
          entregables: (item.entregables ?? []).map((entregable) =>
            entregable.macroId === tarea.id
              ? { ...entregable, fecha: patch.fin ?? tarea.fin }
              : finMicro.has(entregable.microId) ? { ...entregable, fecha: finMicro.get(entregable.microId) } : entregable),
        }
        : item),
    } : { micros: actualizadas }),
    bitacora: [...d.bitacora, {
      id: uid('b'), proyectoId: proyecto.id, tipo: 'decision', texto,
      autorId: sugerencia.responsableId ?? null, fecha,
    }],
  };
};

// Bitácora
export const entradaBitacoraEditable = (entrada) => Boolean(
  entrada && typeof entrada === 'object'
  && !Object.keys(entrada).some((clave) => clave.startsWith('origen'))
);

// Largo máximo del texto de una nota de la bitácora.
export const MAX_TEXTO_ENTRADA = 3_000;

const normalizarEntradaManual = (d, entrada, { autorSinCambios = false } = {}) => {
  const tipo = TIPOS_ENTRADA.includes(entrada?.tipo)
    ? entrada.tipo : null;
  const texto = String(entrada?.texto ?? '').trim().slice(0, MAX_TEXTO_ENTRADA);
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
    // Lo que la nota cambió en el plan al guardarse: también es metadata.
    ...(entrada.plan ? planDeNotaSeguro(entrada.plan) : {}),
  };
};
// Quita de las notas de un proyecto lo aprendido con esas palabras; lo demás queda.
export const olvidarNombreDeActividad = (proyectoId, dicho) => (d) => ({
  ...d,
  bitacora: d.bitacora.map((n) => (n.proyectoId !== proyectoId || !n.plan?.some((c) => c.dicho && comoSeDijo(c.dicho) === dicho) ? n
    : { ...n, plan: n.plan.map((c) => { const { dicho: suyo, ...resto } = c; return suyo && comoSeDijo(suyo) === dicho ? resto : c; }) })),
});
export const anotarPlanDeEntrada = (id, plan) => (d) => {
  const limpio = planDeNotaSeguro(plan);
  return limpio.plan ? { ...d, bitacora: patchList(d.bitacora, id, limpio) } : d;
};

// `reunionId`: la reunión de estatus en la que se escribió (solo tipo `reunion`).
// `titulo`: el de una reunión particular.
export const addEntrada = ({ proyectoId, tipo, texto, autorId, fecha, reunionId = null, titulo = '' }) => (d) => {
  const entrada = normalizarEntradaManual(d, { id: uid('b'), proyectoId, tipo, texto, autorId, fecha, ...(tipo === 'reunion' && reunionId ? { reunionId, titulo } : {}) });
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
  const pieza = referenciaComoTexto('estado', `arrastrado@${fecha}`, `Arrastrado, ${fmtCorto(fecha)}`);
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
      texto: `Plan de recuperación activado (${plan.label}): ${accionLimpia}`,
      seguimientoEstado: 'en_seguimiento', seguimientoFecha: revision,
      seguimientoResponsableId: responsableId, origenSalud,
    }],
    eventos: [...(d.eventos ?? []), {
      id: eventoId, titulo: `Control de recuperación: ${proyecto.codigo || proyecto.nombre}`,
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
export const agendarReunionAcordada = ({ proyectoId, entradaId, clave, titulo, fecha, hora = null, responsableIds = [] }) => (d) => {
  const nota = (d.bitacora ?? []).find((entrada) => entrada.id === entradaId && entrada.proyectoId === proyectoId);
  const [, indice] = String(clave ?? '').split(':');
  const linea = nota ? String(nota.texto).split('\n')[Number(indice)] ?? '' : '';
  if (!nota || clave !== `${entradaId}:${indice}` || !/^\*\*Reuni[oó]n(?: acordada)?:\*\*/.test(linea)) return d;
  if (!fechaIsoValida(fecha) || (d.eventos ?? []).some((evento) => evento.origenReunion?.clave === clave)) return d;
  const siguiente = addEvento({
    titulo: String(titulo ?? '').trim().slice(0, 160) || 'Reunión acordada',
    tipo: 'reunion',
    fecha,
    // Con la hora dicha en la nota, el evento dura una hora desde ahí.
    ...(/^\d{2}:\d{2}$/.test(hora ?? '') && hora < '23:00'
      ? { horaInicio: hora, horaFin: `${String(Number(hora.slice(0, 2)) + 1).padStart(2, '0')}:${hora.slice(3)}` }
      : {}),
    proyectoId,
    responsableIds: responsablesSeguros(d, responsableIds),
    descripcion: `Acordada en la reunión del ${nota.fecha}.`,
    origenReunion: { entradaId, clave },
  })(d);
  return siguiente;
};
const excepcionesCorridas = (excepciones, dias) => Object.fromEntries(
  Object.entries(excepciones).map(([de, a]) => [addDays(de, dias), a && addDays(a, dias)]),
);
export const updEvento = (id, patch) => (d) => {
  const actual = d.eventos.find((evento) => evento.id === id);
  if (!actual || actual.origenComite?.tipo === 'cartera') return d;
  const siguiente = { ...actual, ...patch };
  if (!horarioEventoValido(siguiente)) return d;
  if (siguiente.proyectoId && !proyectoOperativo(d, siguiente.proyectoId)) return d;
  // Las fechas eliminadas de una serie, y las que se pasaron a otro día, se corren con ella.
  const dias = patch.fecha ? diffDays(actual.fecha, patch.fecha) : 0;
  const omitidas = dias && actual.fechasOmitidas?.length ? { fechasOmitidas: actual.fechasOmitidas.map((fecha) => addDays(fecha, dias)) } : {};
  const pasadas = dias && actual.excepciones ? { excepciones: excepcionesCorridas(actual.excepciones, dias) } : {};
  return { ...d, eventos: patchList(d.eventos, id, { ...patch, ...omitidas, ...pasadas }) };
};
// Quita una sola fecha de un evento que se repite. Con la última se va el evento.
export const omitirFechaDeEvento = (id, fecha) => (d) => {
  const evento = d.eventos.find((e) => e.id === id);
  const fechas = fechasDeEvento(evento);
  if (!fechas.includes(fecha)) return d;
  if (fechas.length === 1) return delEvento(id)(d);
  if (evento.origenComite?.tipo === 'cartera' || (evento.proyectoId && !proyectoOperativo(d, evento.proyectoId))) return d;
  return { ...d, eventos: patchList(d.eventos, id, { fechasOmitidas: [...(evento.fechasOmitidas ?? []), fecha].sort() }) };
};
// Pasa a otro día (u hora) una fecha de un evento que se repite. `alcance`:
// "esta" la saca de la serie y la deja sola en su día nuevo; "siguientes" corta
// la serie ahí y la sigue desde el día nuevo. Lo anterior no cambia.
export const pasarFechaDeEvento = (id, de, { fecha, horaInicio, horaFin, alcance = 'esta' }) => (d) => {
  const evento = d.eventos.find((e) => e.id === id);
  const fechas = fechasDeEvento(evento);
  if (!fechas.includes(de) || !fechaIsoValida(fecha)) return d;
  const horas = horaInicio === undefined ? {} : { horaInicio, horaFin: horaFin ?? '' };
  const dias = diffDays(de, fecha);
  const corridos = alcance === 'siguientes' ? {
    recurrenciaHasta: evento.recurrenciaHasta ? addDays(evento.recurrenciaHasta, dias) : '',
    ...(evento.recurrenciaDias?.length ? { recurrenciaDias: evento.recurrenciaDias.map((dia) => (((dia + dias) % 7) + 7) % 7) } : {}),
  } : null;
  // Si solo queda esa fecha, ya no se repite: moverla no trae de vuelta las que se quitaron.
  const suelta = { recurrencia: 'ninguna', recurrenciaHasta: '', recurrenciaDias: [] };
  if (fechas.length === 1) return updEvento(id, { fecha, ...horas, ...(evento.recurrencia && evento.recurrencia !== 'ninguna' ? suelta : {}) })(d);
  if (corridos && de === fechas[0]) return updEvento(id, { fecha: addDays(evento.fecha, dias), ...horas, ...corridos })(d);
  const { id: _id, google: _google, origenReunion: _origen, fechasOmitidas = [], excepciones, ...copia } = evento;
  const conCopia = addEvento({
    ...copia, fecha, ...horas,
    ...(corridos ? { ...corridos, fechasOmitidas: fechasOmitidas.filter((f) => f > de).map((f) => addDays(f, dias)), ...(excepciones ? { excepciones: excepcionesCorridas(excepciones, dias) } : {}) }
      : suelta),
  })(d);
  if (conCopia === d) return d;
  return corridos ? updEvento(id, { recurrenciaHasta: addDays(de, -1), fechasOmitidas: fechasOmitidas.filter((f) => f < de) })(conCopia) : omitirFechaDeEvento(id, de)(conCopia);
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

// Correo opcional: vacío = sin correo; formato inválido o ya usado por otra
// persona (activa o retirada) = no se guarda nada, igual que un nombre vacío.
const correoAceptable = (d, correo, exceptoId = null) =>
  correo === null || (correoValido(correo) && !correoEnUso(d, correo, exceptoId));

export const addResponsable = ({ nombre, rol, grupoId, correo }) => (d) => {
  const nombreLimpio = String(nombre ?? '').trim();
  const rolSeguro = ROLES_EQUIPO.includes(rol) ? rol : 'sin_definir';
  const correoLimpio = normalizarCorreo(correo);
  if (!nombreLimpio || !correoAceptable(d, correoLimpio)) return d;
  return {
    ...d,
    responsables: [...d.responsables, {
      id: uid('r'), nombre: nombreLimpio, rol: rolSeguro,
      grupoId: grupoEquipoValido(d, grupoId), iniciales: inicialesUnicas(nombreLimpio, d.responsables),
      ...(correoLimpio ? { correo: correoLimpio } : {}),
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
  // Si el nombre no cambió se conservan sus iniciales: así no le cambian a
  // alguien las suyas por editar su rol.
  const iniciales = nombre === actual.nombre && actual.iniciales
    ? actual.iniciales : inicialesUnicas(nombre, d.responsables, id);
  const cambios = { nombre, rol, grupoId, iniciales };
  if (patch.correo === undefined) {
    return { ...d, responsables: patchList(d.responsables, id, cambios) };
  }
  const correo = normalizarCorreo(patch.correo);
  if (!correoAceptable(d, correo, id)) return d;
  return {
    ...d,
    responsables: d.responsables.map((item) => {
      if (item.id !== id) return item;
      const { correo: _anterior, ...resto } = item;
      return { ...resto, ...cambios, ...(correo ? { correo } : {}) };
    }),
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

// Las horas de siempre de una persona; las 40 no se anotan.
// `diasLibres`: los días que nunca trabaja, de 1 (lunes) a 5.
export const setHorasHabituales = (responsableId, horas, diasLibres = null) => (d) => {
  if (!responsablesActivos(d).some((persona) => persona.id === responsableId)) return d;
  const valor = horasHabituales([{ id: responsableId, horasSemana: horas }], responsableId);
  return {
    ...d,
    responsables: d.responsables.map((item) => {
      if (item.id !== responsableId) return item;
      const { horasSemana: _anterior, diasLibres: previos, ...resto } = item;
      const libres = valor > 0 ? diasLibresDe([{ id: responsableId, diasLibres: diasLibres ?? previos }], responsableId) : [];
      return { ...resto, ...(valor === HORAS_SEMANA_POR_DEFECTO ? {} : { horasSemana: valor }), ...(libres.length ? { diasLibres: libres } : {}) };
    }),
  };
};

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

// Jerarquía del equipo (U33): a quién reporta una persona y quién dirige un
// grupo. `null` quita la jefatura. Se rechaza lo que crearía un ciclo o apunta
// a alguien que no está activo.
const jefeValido = (d, jefeId) => jefeId === null
  || (d.responsables ?? []).some((persona) => persona.id === jefeId && persona.estado !== 'retirado');
export const asignarJefe = (personaId, jefeId) => (d) => {
  const persona = (d.responsables ?? []).find((item) => item.id === personaId);
  if (!persona || personaId === jefeId || !jefeValido(d, jefeId ?? null)) return d;
  if ((persona.jefeId ?? null) === (jefeId ?? null)) return d;
  const siguiente = {
    ...d,
    responsables: d.responsables.map((item) => {
      if (item.id !== personaId) return item;
      const { jefeId: _anterior, ...resto } = item;
      return jefeId ? { ...resto, jefeId } : resto;
    }),
  };
  return hayCiclo(siguiente) ? d : siguiente;
};
export const asignarJefeDeGrupo = (grupoId, jefeId) => (d) => {
  const grupo = (d.gruposEquipo ?? []).find((item) => item.id === grupoId);
  if (!grupo || !jefeValido(d, jefeId ?? null) || (grupo.jefeId ?? null) === (jefeId ?? null)) return d;
  const siguiente = {
    ...d,
    gruposEquipo: d.gruposEquipo.map((item) => {
      if (item.id !== grupoId) return item;
      const { jefeId: _anterior, ...resto } = item;
      return jefeId ? { ...resto, jefeId } : resto;
    }),
  };
  return hayCiclo(siguiente) ? d : siguiente;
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

// ── Tanda 4: pasos marcables, aprobación final y pasos que esperan ─────────
// (lib/pasos.js y lib/aprobacion-final.js). Cambios pequeños sobre una macro
// o micro abierta de un proyecto en curso; no tocan fechas ni estado.
const actividadAbierta = (d, kind, id) => {
  const coleccion = coleccionActividad(kind);
  const actual = coleccion ? d[coleccion]?.find((item) => item.id === id) : null;
  return actual && proyectoOperativo(d, actual.proyectoId) ? { coleccion, actual } : null;
};
// Una tarea hecha deja sus pasos como quedaron: para cambiarlos, se reabre.
const conPasos = (d, kind, id, cambiar) => {
  const hallada = actividadAbierta(d, kind, id);
  if (!hallada || hallada.actual.estado === 'hecha') return d;
  const pasos = normalizarPasos(cambiar(Array.isArray(hallada.actual.pasos) ? hallada.actual.pasos : []));
  return { ...d, [hallada.coleccion]: patchList(d[hallada.coleccion], id, { pasos }) };
};

// Suma pasos al final: textos sueltos (o una lista pegada, una línea por paso).
// Si no caben todos (MAX_PASOS), no se agrega ninguno: nada se pierde a medias.
export const agregarPasos = ({ kind, id, textos }) => (d) => {
  const nuevos = pasosDesdeTextos(textos);
  const actual = actividadAbierta(d, kind, id)?.actual;
  if (!nuevos.length || !actual || (actual.pasos?.length ?? 0) + nuevos.length > MAX_PASOS) return d;
  return conPasos(d, kind, id, (pasos) => [...pasos, ...nuevos]);
};
// Copia los pasos de un paso tipo a la tarea.
export const aplicarPasoTipo = ({ kind, id, pasoTipoId }) => (d) => {
  const tipo = (d.catalogos?.pasosTipo ?? []).map(normalizarPasoTipo).find((item) => item?.id === pasoTipoId);
  return tipo ? agregarPasos({ kind, id, textos: tipo.pasos })(d) : d;
};
// Marcar o desmarcar: queda quién y cuándo.
export const marcarPaso = ({ kind, id, pasoId, hecho, cuando = new Date().toISOString(), autorId: autor = undefined }) => (d) => {
  const autorId = autor === undefined ? metaHistorial(d).autorId : autor;
  return conPasos(d, kind, id, (pasos) => pasos.map((paso) => {
    if (paso.id !== pasoId) return paso;
    if (!hecho) {
      const { hechoEn: _en, hechoPor: _por, ...resto } = paso;
      return { ...resto, hecho: false };
    }
    return { ...paso, hecho: true, hechoEn: cuando, ...(autorId ? { hechoPor: autorId } : {}) };
  }));
};
export const editarPaso = ({ kind, id, pasoId, texto }) => (d) => {
  const limpio = textoDePaso(texto);
  return limpio ? conPasos(d, kind, id, (pasos) => pasos.map((paso) => (paso.id === pasoId ? { ...paso, texto: limpio } : paso))) : d;
};
export const quitarPaso = ({ kind, id, pasoId }) => (d) => conPasos(d, kind, id, (pasos) => pasos.filter((paso) => paso.id !== pasoId));
// El orden completo, tras arrastrar un paso: los que no se nombran quedan al
// final, para no perder uno agregado mientras tanto.
export const ordenarPasos = ({ kind, id, orden }) => (d) => conPasos(d, kind, id, (pasos) => [
  ...orden.map((pasoId) => pasos.find((paso) => paso.id === pasoId)).filter(Boolean),
  ...pasos.filter((paso) => !orden.includes(paso.id)),
]);
export const moverPaso = ({ kind, id, pasoId, hacia }) => (d) => conPasos(d, kind, id, (pasos) => {
  const i = pasos.findIndex((paso) => paso.id === pasoId);
  const j = i + (hacia === 'arriba' ? -1 : 1);
  if (i < 0 || j < 0 || j >= pasos.length) return pasos;
  const copia = [...pasos];
  [copia[i], copia[j]] = [copia[j], copia[i]];
  return copia;
});

// Pasos tipo: una lista con nombre para reusar (catalogos.pasosTipo).
const conPasosTipo = (d, cambiar) => ({
  ...d,
  catalogos: { ...d.catalogos, pasosTipo: cambiar(Array.isArray(d.catalogos?.pasosTipo) ? d.catalogos.pasosTipo : []) },
});
export const guardarPasoTipo = ({ id = null, nombre, pasos }) => (d) => {
  const existente = id ? (d.catalogos?.pasosTipo ?? []).find((item) => item.id === id) : null;
  const limpio = normalizarPasoTipo({ ...(existente ?? {}), id: existente ? id : uid('pt'), nombre, pasos });
  if (!limpio) return d;
  return conPasosTipo(d, (lista) => (existente
    ? lista.map((item) => (item.id === id ? limpio : item))
    : [...lista, limpio]));
};
export const quitarPasoTipo = (id) => (d) => conPasosTipo(d, (lista) => lista.filter((item) => item.id !== id));

// Aprobación final del proyecto: quién la da y a qué alcanza; `null` la quita.
export const fijarAprobacionFinalProyecto = (proyectoId, config) => (d) => {
  if (!proyectoOperativo(d, proyectoId)) return d;
  const limpio = config === null ? null : normalizarConfigAprobacion(config);
  if (config !== null && !limpio) return d;
  if (limpio?.aprobadorId && !responsablesSeguros(d, [limpio.aprobadorId]).length) return d;
  return { ...d, proyectos: patchList(d.proyectos, proyectoId, { aprobacionFinal: limpio }) };
};
const aprobacionDe = (d, proyectoId, entregableId) => d.proyectos
  .find((p) => p.id === proyectoId)?.entregables?.find((e) => e.id === entregableId)?.aprobacionFinal ?? null;
// Este entregable sí o no lleva aprobación final (`null` vuelve al alcance del proyecto).
export const marcarLlevaAprobacionFinal = (proyectoId, entregableId, lleva) => (d) => {
  const { lleva: _previo, ...resto } = aprobacionDe(d, proyectoId, entregableId) ?? {};
  const siguiente = typeof lleva === 'boolean' ? { ...resto, lleva } : resto;
  return updSub(proyectoId, 'entregables', entregableId, { aprobacionFinal: Object.keys(siguiente).length ? siguiente : null })(d);
};
// Registrar la aprobación final: el día, quién la dio y quién la anotó.
export const registrarAprobacionFinal = (proyectoId, entregableId, { en, porId = null, porNombre = '', nota = '', anotadaPor = undefined }) => (d) => {
  const quienAnota = anotadaPor === undefined ? metaHistorial(d).autorId : anotadaPor;
  if (!fechaIsoValida(en)) return d;
  const previa = aprobacionDe(d, proyectoId, entregableId) ?? {};
  const persona = porId && responsablesSeguros(d, [porId]).length ? porId : null;
  const registro = {
    ...(typeof previa.lleva === 'boolean' ? { lleva: previa.lleva } : {}),
    en,
    ...(persona ? { porId: persona } : { porNombre }),
    ...(quienAnota ? { anotadaPor: quienAnota } : {}),
    ...(nota ? { nota } : {}),
  };
  return updSub(proyectoId, 'entregables', entregableId, { aprobacionFinal: registro })(d);
};
export const quitarAprobacionFinal = (proyectoId, entregableId) => (d) => {
  const previa = aprobacionDe(d, proyectoId, entregableId);
  if (!previa?.en) return d;
  return updSub(proyectoId, 'entregables', entregableId, {
    aprobacionFinal: typeof previa.lleva === 'boolean' ? { lleva: previa.lleva } : null,
  })(d);
};

// Una macro o micro que espera la aprobación de un entregable del mismo
// proyecto; `entregableId` null la quita.
export const fijarEsperaAprobacion = ({ kind, id, entregableId }) => (d) => {
  const hallada = actividadAbierta(d, kind, id);
  if (!hallada) return d;
  if (!entregableId) return { ...d, [hallada.coleccion]: patchList(d[hallada.coleccion], id, { esperaAprobacion: null, inicioSinAprobacion: null }) };
  const proyecto = d.proyectos.find((p) => p.id === hallada.actual.proyectoId);
  if (!(proyecto?.entregables ?? []).some((e) => e.id === entregableId)) return d;
  return { ...d, [hallada.coleccion]: patchList(d[hallada.coleccion], id, { esperaAprobacion: { entregableId } }) };
};
// Empezar igual, sin la aprobación: pasa a en curso y queda quién lo confirmó.
export const empezarSinAprobacion = ({ kind, id, cuando = new Date().toISOString(), autorId = undefined }) => (d) => {
  const hallada = actividadAbierta(d, kind, id);
  if (!hallada || !pideConfirmarInicio(d, hallada.actual)) return d;
  const { entregable } = requisitoDeActividad(d, hallada.actual);
  const confirmada = {
    ...d,
    [hallada.coleccion]: patchList(d[hallada.coleccion], id, {
      inicioSinAprobacion: { entregableId: entregable.id, autorId: autorId === undefined ? metaHistorial(d).autorId : autorId, cuando },
    }),
  };
  return cambiarEstadoActividadAbierta({ kind, id, estado: 'en_curso' })(confirmada);
};

// ── Drive: carpeta de cada entregable y de cada paso (tanda 5) ─────────────
// Número de la carpeta del mapa (lib/drive-mapa.js); null la quita.
export const fijarCarpetaEntregable = ({ proyectoId, entregableId, carpeta }) => (d) => {
  const e = entregableDe(d, proyectoId, entregableId);
  if (!e) return d;
  const numero = normalizarCarpeta(carpeta);
  if ((carpeta !== null && carpeta !== undefined && carpeta !== '' && numero == null) || (e.carpeta ?? null) === numero) return d;
  if (numero != null) return updSub(proyectoId, 'entregables', entregableId, { carpeta: numero })(d);
  // Quitarla: updSub fusiona, así que el campo se saca a mano.
  if (!proyectoOperativo(d, proyectoId)) return d;
  return {
    ...d,
    proyectos: d.proyectos.map((p) => (p.id !== proyectoId ? p : {
      ...p,
      entregables: p.entregables.map((item) => {
        if (item.id !== entregableId) return item;
        const { carpeta: _quitada, ...resto } = item;
        return resto;
      }),
    })),
  };
};
// Una macro o micro (un paso del ciclo) con su carpeta y, si la pieza vive
// fuera de Drive, su enlace https. null quita cada uno.
export const fijarCarpetaActividad = ({ kind, id, carpeta, enlace }) => (d) => {
  const coleccion = kind === 'macro' ? 'macros' : kind === 'micro' ? 'micros' : null;
  const actual = coleccion ? d[coleccion].find((item) => item.id === id) : null;
  if (!actual || !proyectoOperativo(d, actual.proyectoId)) return d;
  const patch = {};
  if (carpeta !== undefined) {
    const numero = normalizarCarpeta(carpeta);
    if (carpeta !== null && carpeta !== '' && numero == null) return d;
    patch.carpeta = numero;
  }
  if (enlace !== undefined) {
    const limpio = enlaceExterno(enlace);
    if (enlace !== null && enlace !== '' && !limpio) return d;
    patch.enlace = limpio;
  }
  if (!Object.keys(patch).length) return d;
  return { ...d, [coleccion]: patchList(d[coleccion], id, patch) };
};
