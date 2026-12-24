// Modelo de dominio y utilidades de fechas/carga de ArtTracker.
// Semana laboral L–V (supuesto A3 del brief). Formatos es-PE.
//
// `compromisos.js` solo depende de `bitacora-format.js`, que tampoco importa
// nada: la cadena no cierra ciclo con este módulo.
import { normalizarAccionesNota } from './bitacora-format.js';
import { camposDesconocidos, conservarDesconocidos } from './campos-desconocidos.js';
import { compromisosDeCartera } from './compromisos.js';
import { feriadosPeruEntre } from './feriados-peru.js';

const FERIADOS_NACIONALES = feriadosPeruEntre('2020-01-01', '2040-12-31').map((f) => [f.fecha, { ...f, nacional: true }]);

export const TIPOS_ENTRADA = ['avance', 'dificultad', 'observacion', 'decision', 'reunion', 'reporte'];
export const TIPO_LABEL = {
  avance: 'Avance',
  dificultad: 'Dificultad',
  observacion: 'Observación',
  // El reporte del día del dueño: su propia organización, no una reunión.
  reporte: 'Reporte del día',
  decision: 'Decisión',
  reunion: 'Reunión',
};
// Cargos del equipo (dueño, 2026-09-26). Especialista es personal de planilla
// permanente; practicantes y consultores son los de mayor rotación.
export const ROL_LABEL = {
  sin_definir: 'Cargo por confirmar',
  practicante: 'Practicante',
  analista: 'Analista',
  consultor: 'Consultor',
  jefe_proyectos: 'Jefe(a) de proyectos',
  especialista: 'Especialista',
};
export const ROLES_DE_ROTACION = Object.freeze(['practicante', 'consultor']);
export const ROLES_EQUIPO = Object.keys(ROL_LABEL);

// Correo de una persona del equipo: base para unir cada sesión web (enlace
// personal o Google) con su persona. Se guarda recortado y en minúsculas;
// vacío equivale a no tener correo (null).
export const normalizarCorreo = (texto) => {
  const limpio = typeof texto === 'string' ? texto.trim().toLowerCase() : '';
  return limpio || null;
};
// Formato mínimo: algo@algo.algo, sin espacios.
export const correoValido = (correo) => typeof correo === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo);
// Dos personas (activas o retiradas) no comparten correo.
export const correoEnUso = (data, correo, exceptoId = null) => {
  const normalizado = normalizarCorreo(correo);
  if (!normalizado) return false;
  return (data?.responsables ?? []).some((persona) => persona?.id !== exceptoId
    && normalizarCorreo(persona?.correo) === normalizado);
};
export const GRUPO_EQUIPO_CUANTITATIVO_ID = 'g-equipo-cuantitativo';
export const GRUPOS_EQUIPO_DEFAULT = [
  { id: 'g-equipo-pulso', nombre: 'Equipo Pulso' },
  { id: GRUPO_EQUIPO_CUANTITATIVO_ID, nombre: 'Equipo cuantitativo' },
];
export const ESTADO_ACTIVIDAD = ['pendiente', 'en_curso', 'hecha'];
export const ESTADO_LABEL = { pendiente: 'Pendiente', en_curso: 'En curso', hecha: 'Hecha' };

// Ciclo del entregable: el trabajo puede estar completado por el equipo y aún
// deber supervisión ("en_revision") o tener conformidad sin entrega formal
// ("aprobado"). Sólo "entregado" cierra el compromiso (y, en lo interno, "aprobado"); el resto sigue abierto
// para las reglas de macro y calendario.
export const ESTADO_ENTREGABLE = ['pendiente', 'en_curso', 'en_revision', 'aprobado', 'entregado'];
export const ESTADO_ENTREGABLE_LABEL = {
  pendiente: 'Pendiente',
  en_curso: 'En curso',
  en_revision: 'En revisión',
  aprobado: 'Con visto bueno',
  entregado: 'Entregado',
};
// Un entregable que ya no aplica (su actividad se cerró como «ya no aplica»)
// conserva su estado y lleva `noAplica: { en, motivo? }`: no cuenta como
// pendiente ni como entregado.
export const entregableNoAplica = (entregable) => Boolean(entregable?.noAplica);
// En qué estado se dice que está: lo que ya no aplica no se lee como pendiente.
export const estadoEntregableDicho = (entregable) => (entregableNoAplica(entregable)
  ? 'Ya no aplica' : ESTADO_ENTREGABLE_LABEL[entregable?.estado] ?? entregable?.estado ?? 'Pendiente');
// Cerrado = ya no pide trabajo: entregado o «ya no aplica».
// «Por definir» (lista «Lo que entregamos»): su fecha guardada es provisional
// y no genera eventos, plazos ni avisos de atraso.
export const entregablePorDefinir = (entregable) => Boolean(entregable?.porDefinir);
// La fecha acordada, o null si sigue por definir.
export const fechaDeEntrega = (entregable) => (entregablePorDefinir(entregable) ? null : entregable?.fecha || null);
export const entregableCerrado = (entregable) => entregable?.estado === 'entregado' || internoTerminado(entregable) || entregableNoAplica(entregable);
// Un documento interno no se envía: termina con el visto bueno (dueño, 24 dic
// 2026: «eso no se envía, es un documento interno»). Vale solo para lo marcado
// como interno: lo que nadie marcó todavía puede ser del cliente.
export const internoTerminado = (entregable) => entregable?.clase === 'interno' && entregable.estado === 'aprobado';
// Entregado de verdad, para contar entregas hechas.
export const entregableEntregado = (entregable) => entregable?.estado === 'entregado' && !entregableNoAplica(entregable);
// Conformidad del cliente: `conformidad: { en, nota? }`, registrada a mano.
// Entregado al cliente sin conformidad = «entregado, esperando conformidad». Uno
// interno termina al entregarlo (dueño, 23 dic 2026: «no es lo mismo tener un
// entregable interno que uno que va a cliente»).
export const entregableConConformidad = (entregable) => Boolean(entregable?.conformidad?.en);
export const entregableEsperandoConformidad = (entregable) => entregable?.clase === 'cliente' && entregableEntregado(entregable) && !entregableConConformidad(entregable);

// Esfuerzo declarado de una actividad, del 1 al 10. La duración dice cuántos
// días ocupa la ventana; el esfuerzo dice cuán pesada es cada jornada. El 5 es
// una jornada normal (cada día cuenta ×1) y cada punto suma o resta una quinta
// parte: 8 → ×1.6, 3 → ×0.6, 10 → ×2, 1 → ×0.2. Sin declarar, una actividad
// pesa 5 (comportamiento histórico).
// Los datos guardados con la escala anterior se leen así: ligero = 3,
// moderado = 5, intenso = 8 (no se reescriben: se traducen al leer).
// Regla estructural: la macro-hoja (sin micros) declara su esfuerzo; cuando
// existen micros, el esfuerzo vive en cada micro y la macro no lo declara.
export const ESFUERZO_MIN = 1;
export const ESFUERZO_MAX = 10;
export const ESFUERZO_NORMAL = 5;
export const ESFUERZO_NIVELES = Array.from({ length: ESFUERZO_MAX }, (_, i) => i + 1);
const ESFUERZO_ANTERIOR = { ligero: 3, moderado: 5, intenso: 8 };
// Nivel 1–10 de un valor guardado (número o nombre de la escala anterior), o
// null si no es válido.
export const nivelDeEsfuerzo = (valor) => {
  if (typeof valor === 'string' && Object.hasOwn(ESFUERZO_ANTERIOR, valor)) return ESFUERZO_ANTERIOR[valor];
  if (valor === null || valor === undefined || valor === '') return null;
  const n = Number(valor);
  return Number.isInteger(n) && n >= ESFUERZO_MIN && n <= ESFUERZO_MAX ? n : null;
};
export const factorDeEsfuerzo = (valor) => (nivelDeEsfuerzo(valor) ?? ESFUERZO_NORMAL) / ESFUERZO_NORMAL;
// Compatibilidad: los nombres anteriores y su peso actual.
export const ESFUERZO_ACTIVIDAD = Object.keys(ESFUERZO_ANTERIOR);
export const ESFUERZO_FACTOR = Object.fromEntries(
  Object.entries(ESFUERZO_ANTERIOR).map(([nombre, nivel]) => [nombre, nivel / ESFUERZO_NORMAL]),
);

// Umbrales del nivel de esfuerzo diario, medidos como actividades por encima de
// la capacidad diaria declarada de cada persona. `margenAlto` es la holgura que
// se tolera antes de marcar "alto"; `margenCritico`, antes de "crítico". Los
// valores por defecto reproducen el criterio histórico (cualquier día sobre la
// capacidad = alto; más de una actividad extra = crítico).
export const AJUSTES_CARGA_DEFAULT = Object.freeze({
  margenAlto: 0, margenCritico: 1, toleranciaGrupoDias: 0, capacidadSemanal: {},
});
const CAMPOS_AJUSTES_CARGA = new Set(['margenAlto', 'margenCritico', 'toleranciaGrupoDias', 'capacidadSemanal']);
export function normalizarAjustesCarga(valor) {
  const altoRaw = Math.round(Number(valor?.margenAlto));
  const margenAlto = Number.isFinite(altoRaw) && altoRaw > 0 ? altoRaw : AJUSTES_CARGA_DEFAULT.margenAlto;
  const criticoRaw = Math.round(Number(valor?.margenCritico));
  const criticoPref = Number.isFinite(criticoRaw) && criticoRaw > 0 ? criticoRaw : AJUSTES_CARGA_DEFAULT.margenCritico;
  // Tolerancia del grupo: días que el equipo puede exceder la capacidad efectiva
  // de una semana antes de marcarla «sobre capacidad». Entero ≥ 0.
  const tolRaw = Math.round(Number(valor?.toleranciaGrupoDias));
  const toleranciaGrupoDias = Number.isFinite(tolRaw) && tolRaw > 0 ? tolRaw : 0;
  // Override de capacidad efectiva por semana (clave = lunes ISO, valor = días > 0).
  // Ausente ⇒ la semana usa la capacidad derivada de la disponibilidad.
  const capacidadSemanal = {};
  const fuente = valor?.capacidadSemanal;
  if (fuente && typeof fuente === 'object') {
    for (const [semana, dias] of Object.entries(fuente)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(semana)) continue;
      const n = Math.round(Number(dias) * 2) / 2; // permite medios días
      if (Number.isFinite(n) && n > 0) capacidadSemanal[semana] = n;
    }
  }
  // Lo que esta versión no conoce pasa sin tocar (lib/campos-desconocidos.js).
  return conservarDesconocidos(valor, CAMPOS_AJUSTES_CARGA, {
    margenAlto, margenCritico: Math.max(margenAlto + 1, criticoPref), toleranciaGrupoDias, capacidadSemanal,
  });
}

// Ajustes generales. «Mi perfil» (F5, decisión «tú + un grupo»): quién es el
// dueño entre los integrantes y cuál es su equipo. Vacíos por defecto; la app
// funciona igual sin ellos. Los ids que ya no existan se ignoran al leerlos
// (ver lib/enfoque.js) en lugar de borrarse aquí.
export const AJUSTES_DEFAULT = Object.freeze({ miResponsableId: '', miGrupoId: '' });
export function normalizarAjustes(valor) {
  const origen = valor && typeof valor === 'object' ? valor : {};
  const id = (v) => (typeof v === 'string' ? v.trim() : '');
  // Proyectos fijados (U23): ids únicos, en el orden en que se fijaron; el
  // campo solo existe si hay alguno.
  const { proyectosFijados: fijadosRaw, accionesNota: accionesRaw, ...resto } = origen;
  const fijados = [...new Set((Array.isArray(fijadosRaw) ? fijadosRaw : []).map(id).filter(Boolean))];
  // Verbos de acción: el campo solo existe si el dueño editó la lista; si no,
  // se usa la de partida (accionesDeNota en bitacora-format.js).
  const acciones = Array.isArray(accionesRaw) && accionesRaw.length ? normalizarAccionesNota(accionesRaw) : null;
  return {
    ...resto, miResponsableId: id(origen.miResponsableId), miGrupoId: id(origen.miGrupoId),
    ...(fijados.length ? { proyectosFijados: fijados } : {}),
    ...(acciones ? { accionesNota: acciones } : {}),
  };
}
export const esfuerzoDeActividad = (actividad) => nivelDeEsfuerzo(actividad?.esfuerzo) ?? ESFUERZO_NORMAL;
// Esfuerzo declarado POR PERSONA. Cada responsable puede cargar una intensidad
// distinta en la misma actividad; el mapa `esfuerzoPorResponsable` es la fuente.
// Si una persona no lo declara, cae al esfuerzo escalar legacy de la actividad
// (o 5), preservando la carga histórica.
export const esfuerzoDeActividadPersona = (actividad, responsableId) => {
  return nivelDeEsfuerzo(actividad?.esfuerzoPorResponsable?.[responsableId]) ?? esfuerzoDeActividad(actividad);
};
export const macroTieneMicros = (data, macroId) =>
  (data?.micros ?? []).some((micro) => micro.macroId === macroId);

// Responsables de una actividad: varias personas pueden hacerla juntas
// (Kamila y Renzo, Ulises con Kamila). `responsableIds` es la fuente;
// `responsableId` se conserva como primero de la lista por compatibilidad.
// Regla de carga: cada persona asignada carga el esfuerzo completo de la
// actividad (dos personas en campo ocupan ambas sus días).
export const responsablesDeActividad = (actividad) => {
  const ids = Array.isArray(actividad?.responsableIds)
    ? [...new Set(actividad.responsableIds.filter(Boolean))]
    : [];
  if (ids.length) return ids;
  return actividad?.responsableId ? [actividad.responsableId] : [];
};

// Lectura de resumen del esfuerzo para la UI (chip del Plan, inspector): el
// nivel común de todos los responsables, o `mixto` cuando difieren. Sin
// responsables, cae al escalar declarado de la actividad.
export const esfuerzoResumenActividad = (actividad) => {
  const ids = responsablesDeActividad(actividad);
  if (!ids.length) return { nivel: esfuerzoDeActividad(actividad), mixto: false };
  const niveles = new Set(ids.map((id) => esfuerzoDeActividadPersona(actividad, id)));
  if (niveles.size === 1) return { nivel: [...niveles][0], mixto: false };
  return { nivel: null, mixto: true };
};

// Responsables de un entregable: `responsableIds` es el equipo que lo trabaja y
// `encargadoEntregaId` es quien lo envía/lo lleva a Entregado. Para proyección
// (calendario, avisos) cuenta la unión de ambos. `responsableId` legacy se
// respeta como equipo de una sola persona.
export const responsablesDeEntregable = (entregable) => {
  const equipo = Array.isArray(entregable?.responsableIds)
    ? entregable.responsableIds.filter(Boolean)
    : (entregable?.responsableId ? [entregable.responsableId] : []);
  const conEncargado = entregable?.encargadoEntregaId
    ? [...equipo, entregable.encargadoEntregaId]
    : equipo;
  return [...new Set(conEncargado)];
};

// Medición acotada: solo el Equipo cuantitativo se mide (carga, tiempos de
// resolución, proyección). Los demás integrantes participan y aparecen, pero
// no reciben métricas de desempeño.
// El grupo que se mide: la demo y las instalaciones antiguas usan un id fijo;
// quien creó sus grupos en la app tiene el suyo, y se reconoce por su nombre
// («Equipo cuantitativo»).
const nombreDeGrupo = (texto) => String(texto ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
export function grupoMedidoId(data) {
  const grupos = Array.isArray(data?.gruposEquipo) ? data.gruposEquipo : [];
  if (grupos.some((grupo) => grupo?.id === GRUPO_EQUIPO_CUANTITATIVO_ID)) return GRUPO_EQUIPO_CUANTITATIVO_ID;
  // 18 dic: un espacio que llamó a su grupo «Cuantitativo» a secas, o que
  // tiene un solo grupo, quedaba sin nadie que medir (Cierre del día y Carga
  // vacíos con el equipo cargado). Se aceptan ambos.
  return grupos.find((grupo) => ['equipo cuantitativo', 'cuantitativo'].includes(nombreDeGrupo(grupo?.nombre)))?.id
    ?? (grupos.length === 1 && grupos[0]?.id ? grupos[0].id : GRUPO_EQUIPO_CUANTITATIVO_ID);
}
export const responsableMedible = (responsable, grupoId = GRUPO_EQUIPO_CUANTITATIVO_ID) =>
  Boolean(responsable) && responsable.estado !== 'retirado'
  && responsable.grupoId === grupoId;
export const responsablesMedibles = (data) => {
  const grupoId = grupoMedidoId(data);
  return (data?.responsables ?? []).filter((responsable) => responsableMedible(responsable, grupoId));
};

// Vocabulario oficial: ESTADO (ciclo) y ETAPA (momento del estudio) son ejes
// independientes. `PIPELINE` se conserva solo como alias de lectura legacy
// mientras los cronogramas históricos siguen usando `etapaPipeline`.
export const ESTADO_PROYECTO_LABEL = {
  iniciado: 'Iniciado',
  planificacion: 'Planificación',
  ejecucion: 'Ejecución',
  finalizado: 'Finalizado',
};
export const ETAPAS_ESTUDIO = Object.freeze([
  'inicio', 'planificacion', 'precampo', 'campo', 'supervision',
  'preprocesamiento', 'procesamiento', 'entregables', 'revision', 'cierre',
]);
export const ETAPA_ESTUDIO_LABEL = Object.freeze({
  inicio: 'Inicio',
  planificacion: 'Planificación',
  precampo: 'Precampo',
  campo: 'Campo',
  supervision: 'Supervisión',
  preprocesamiento: 'Preprocesamiento',
  procesamiento: 'Procesamiento',
  entregables: 'Entregables',
  revision: 'Revisión',
  cierre: 'Cierre',
});
export const PIPELINE = ['diseno', 'campo', 'procesamiento', 'analisis', 'informe', 'cierre'];
export const PIPELINE_LABEL = {
  diseno: 'Diseño',
  campo: 'Campo',
  procesamiento: 'Procesamiento',
  analisis: 'Análisis',
  informe: 'Informe',
  cierre: 'Cierre',
};
export const CONFIANZA_LABEL = { estimada: 'Estimada', confirmada: 'Confirmada' };
// Qué tan fijo es el cronograma. Todo proyecto tiene su cronograma completo;
// esto solo cambia cómo se leen los cambios de fecha. Estricto: se sigue al
// pie de la letra y mover una fecha es una desviación frente al plan
// aprobado. Flexible: el plan se va ajustando (a menudo en reuniones) y mover
// una fecha es un ajuste normal; la fecha final sigue siendo compromiso.
export const TIPO_CRONOGRAMA = ['estricto', 'flexible'];
export const TIPO_CRONOGRAMA_LABEL = { estricto: 'Estricto', flexible: 'Flexible' };
export const TIPO_CRONOGRAMA_DETALLE = {
  estricto: 'Se sigue al pie de la letra: mover una fecha es una desviación del plan aprobado.',
  flexible: 'Se va ajustando, a menudo en reuniones: mover una fecha es un ajuste normal. La fecha final sigue siendo compromiso.',
};
export const cronogramaFlexible = (proyecto) => proyecto?.tipoCronograma === 'flexible';

export const OPORTUNIDAD_ESTADOS = [
  'identificada', 'evaluacion', 'expediente', 'presentada', 'ganada', 'no_continuar', 'no_ganada',
];
export const OPORTUNIDAD_ESTADO_LABEL = {
  identificada: 'Identificada',
  evaluacion: 'Evaluación',
  // «Expediente» era jerga administrativa (vetada en qa:jerga): es la etapa
  // en que se arma la propuesta.
  expediente: 'Propuesta en preparación',
  presentada: 'Presentada',
  ganada: 'Ganada',
  no_continuar: 'No continuar',
  no_ganada: 'No ganada',
};

// Funciones oficiales. Recopilador y Procesamiento aceptan una persona o un
// recurso técnico; los vacíos se representan explícitamente con “–” en UI.
export const RESPONSABILIDADES_PROYECTO = ['coordina', 'ejecuta', 'campo', 'cuali', 'informa', 'recopilador', 'procesamiento'];
export const RESPONSABILIDAD_LABEL = {
  coordina: 'Coordina',
  ejecuta: 'Ejecuta',
  campo: 'Campo',
  cuali: 'Cualitativo',
  informa: 'Informa',
  recopilador: 'Recopilador',
  procesamiento: 'Procesamiento',
};

export const TIPOS_EVENTO = ['reunion', 'recordatorio', 'hito', 'bloque_trabajo'];
export const RECURRENCIAS_EVENTO = ['ninguna', 'diaria', 'dias', 'semanal', 'quincenal', 'mensual'];
export const RECURRENCIA_EVENTO_LABEL = {
  ninguna: 'No se repite',
  diaria: 'Días seguidos',
  dias: 'Varios días de la semana',
  semanal: 'Cada semana',
  quincenal: 'Cada dos semanas',
  mensual: 'Cada mes',
};
export const TIPO_EVENTO_LABEL = {
  reunion: 'Reunión',
  recordatorio: 'Recordatorio',
  hito: 'Hito',
  bloque_trabajo: 'Bloque de trabajo',
  etapa: 'Fase',
  actividad: 'Actividad',
  entregable: 'Entregable',
  deadline: 'Fecha límite',
};

// Tipo de propuesta técnica: el modo de recojo/estudio comprometido con el
// cliente. Tiñe el encabezado de la propuesta en la Ficha.
export const PROPUESTA_TIPOS = ['presencial', 'telefonica', 'web', 'mixta', 'cualitativa', 'mixto', 'otro'];
export const PROPUESTA_TIPO_LABEL = {
  presencial: 'Encuesta presencial',
  telefonica: 'Encuesta telefónica',
  web: 'Encuesta web',
  mixta: 'Encuesta mixta',
  cualitativa: 'Estudio cualitativo',
  mixto: 'Mixto (cuali + cuanti)',
  otro: 'Otro',
};

// Paleta profesional asignable (identity v1.0.4, extensions.arttracker.paleta_asignable):
// tonos media-oscura AA sobre soft claro; tiñen chips de categorías/estados
// editables, jamás semánticos ni acentos de módulo.
export const PALETA_ASIGNABLE = [
  { id: 'petroleo', nombre: 'Petróleo', hex: '#134E4A' },
  { id: 'marea', nombre: 'Marea', hex: '#0E7490' },
  { id: 'carta', nombre: 'Azul Carta', hex: '#2563EB' },
  { id: 'indigo', nombre: 'Índigo', hex: '#4338CA' },
  { id: 'violeta', nombre: 'Violeta', hex: '#7C3AED' },
  { id: 'mora', nombre: 'Mora', hex: '#86198F' },
  { id: 'ambar', nombre: 'Ámbar', hex: '#A16207' },
  { id: 'terracota', nombre: 'Terracota', hex: '#C2410C' },
  { id: 'oliva', nombre: 'Oliva', hex: '#4D7C0F' },
  { id: 'pizarra', nombre: 'Pizarra', hex: '#475569' },
  { id: 'niebla', nombre: 'Niebla', hex: '#6B7280' },
];

// Orden en que se reparte color a los proyectos que no lo eligieron: salta de
// familia en cada paso (azul, naranja, verde, violeta…) para que dos proyectos
// seguidos no queden en tonos vecinos como azul e índigo, que en el calendario
// se confunden. La paleta y su orden en el selector no cambian.
const ORDEN_REPARTO = ['carta', 'terracota', 'oliva', 'violeta', 'ambar', 'marea', 'mora', 'indigo', 'petroleo'];
export const colorPorOrden = (i) => {
  const id = ORDEN_REPARTO[((Number(i) || 0) % ORDEN_REPARTO.length + ORDEN_REPARTO.length) % ORDEN_REPARTO.length];
  return PALETA_ASIGNABLE.find((color) => color.id === id).hex;
};
// Para un proyecto nuevo: el primer color del reparto que nadie usa todavía;
// si ya están todos, el que menos se repite.
export const colorLibreProyecto = (proyectos = []) => {
  const usos = new Map(ORDEN_REPARTO.map((id) => [PALETA_ASIGNABLE.find((c) => c.id === id).hex, 0]));
  for (const proyecto of proyectos) if (usos.has(proyecto?.color)) usos.set(proyecto.color, usos.get(proyecto.color) + 1);
  const menor = Math.min(...usos.values());
  return [...usos].find(([, n]) => n === menor)[0];
};

export const CATALOGOS_DEFAULT = {
  categorias: [
    { id: 'c-encuesta', nombre: 'Encuesta', color: '#2563EB' },
    { id: 'c-acreditacion', nombre: 'Acreditación', color: '#7C3AED' },
    { id: 'c-linea-base', nombre: 'Línea de base', color: '#0E7490' },
    { id: 'c-cualitativo', nombre: 'Cualitativo', color: '#A16207' },
  ],
  estadosProyecto: [
    { id: 'iniciado', nombre: 'Iniciado', color: '#475569' },
    { id: 'planificacion', nombre: 'Planificación', color: '#0E7490' },
    { id: 'ejecucion', nombre: 'Ejecución', color: '#134E4A' },
    { id: 'finalizado', nombre: 'Finalizado', color: '#6B7280' },
  ],
};

import { migrarIcono } from './iconos-proyecto.js';
import { diasSinVenir, normalizarDisponibilidadesSemanales } from './availability.js';
import { migrarHistorialCierreProyecto } from './project-closure.js';
import {
  normalizarEstadoProyecto,
  proyectoEnPausa,
  proyectoFinalizado,
  proyectoOperativo,
  proyectosOperativos,
} from './project-lifecycle.js';
import { normalizarPresupuestoProyecto } from './project-budget.js';

export { proyectoFinalizado, proyectoOperativo, proyectosOperativos };

const lista = (valor) => (Array.isArray(valor) ? valor : []);
const clonar = (valor) => structuredClone(valor);
const unirPor = (actuales, nuevos, clave) => {
  const salida = [...lista(actuales)];
  const vistos = new Set(salida.map(clave));
  for (const item of lista(nuevos)) {
    if (!vistos.has(clave(item))) {
      salida.push(clonar(item));
      vistos.add(clave(item));
    }
  }
  return salida;
};

const normalizarClaveVocabulario = (valor) => String(valor ?? '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .trim()
  .toLocaleLowerCase('es')
  .replace(/[\s_-]+/g, '');

const ESTADO_FUENTE_A_ID = Object.freeze({
  iniciado: 'iniciado',
  planificacion: 'planificacion',
  ejecucion: 'ejecucion',
  finalizado: 'finalizado',
});

const ETAPA_FUENTE_A_ID = Object.freeze(Object.fromEntries(
  ETAPAS_ESTUDIO.map((id) => [normalizarClaveVocabulario(ETAPA_ESTUDIO_LABEL[id]), id])
));

export function normalizarEtapaEstudio(valor) {
  if (ETAPAS_ESTUDIO.includes(valor)) return valor;
  return ETAPA_FUENTE_A_ID[normalizarClaveVocabulario(valor)] ?? null;
}

// El catálogo de estados es canónico: sus ids y rótulos salen del código
// (los estados ajenos o legacy se pliegan al suyo a propósito). De lo guardado
// se conserva el color y, del primer estado de cada id, los campos que esta
// versión no conoce.
function migrarCatalogoEstados(estados) {
  const colorPorEstado = new Map();
  const extrasPorEstado = new Map();
  for (const item of lista(estados)) {
    const id = normalizarEstadoProyecto(item?.id);
    if (!colorPorEstado.has(id) && item?.color) colorPorEstado.set(id, item.color);
    if (!extrasPorEstado.has(id) && item?.id === id) extrasPorEstado.set(id, item);
  }
  return CATALOGOS_DEFAULT.estadosProyecto.map((item) => ({
    ...camposDesconocidos(extrasPorEstado.get(item.id), [...Object.keys(item), 'color']),
    ...item,
    color: colorPorEstado.get(item.id) ?? item.color,
  }));
}

const CAMPOS_ASIGNACION = Object.freeze(['responsabilidad', 'sujetoTipo', 'responsableId', 'recurso']);

const normalizarProyecto = (p, i = 0) => {
  const asignacionesOrigen = lista(p.asignaciones);
  const asignaciones = asignacionesOrigen.filter((asignacion) => (
    RESPONSABILIDADES_PROYECTO.includes(asignacion?.responsabilidad)
    && (
      asignacion?.responsableId
      || (['recopilador', 'procesamiento'].includes(asignacion.responsabilidad) && String(asignacion?.recurso ?? '').trim())
    )
  )).map((asignacion) => conservarDesconocidos(asignacion, CAMPOS_ASIGNACION, {
    responsabilidad: asignacion.responsabilidad,
    sujetoTipo: asignacion.responsableId ? 'persona' : 'recurso',
    responsableId: asignacion.responsableId ?? null,
    recurso: asignacion.responsableId ? null : String(asignacion.recurso).trim().slice(0, 120),
  }));
  const responsableIds = [...new Set([
    ...lista(p.responsableIds),
    ...asignacionesOrigen.map((a) => a?.responsableId),
  ].filter(Boolean))];
  const estadoFuente = ESTADO_FUENTE_A_ID[normalizarClaveVocabulario(p.estadoFuente)];
  const estado = estadoFuente ?? normalizarEstadoProyecto(p.estado);
  const etapaFuente = normalizarEtapaEstudio(p.etapaFuente);
  const etapaPersistida = normalizarEtapaEstudio(p.etapaEstudio);
  const etapaEstudio = etapaPersistida ?? etapaFuente ?? 'inicio';
  const etapaEstudioRevisionPendiente = Boolean(
    p.etapaEstudioRevisionPendiente
    || (!etapaPersistida && !etapaFuente)
  );
  return migrarHistorialCierreProyecto({
    estado: 'iniciado',
    condicionOperativa: 'operativo',
    etapaEstudio: 'inicio',
    historialEtapasEstudio: [],
    etapaEstudioRevisionPendiente: false,
    etapaEstudioOrigen: 'captura',
    etapaPipeline: 'diseno',
    categoriaId: 'c-encuesta',
    icono: 'FolderKanban',
    color: colorPorOrden(i),
    confianzaFin: 'estimada',
    tipoCronograma: 'estricto',
    // Aprobación (orden de servicio o contrato): desde esta fecha el proyecto
    // entra en el foco de seguimiento. Vacía = aún no aprobado.
    fechaAprobacion: '',
    aprobacionReferencia: '',
    propuestaTipo: 'otro',
    propuesta: '',
    tipoProyecto: 'externo',
    gestionProyecto: '',
    driveUrl: '',
    cronogramaUrl: '',
    etapas: [],
    insumos: [],
    entregables: [],
    riesgos: [],
    controles: [],
    controlHistorial: [],
    desempeno: {},
    presupuesto: normalizarPresupuestoProyecto(),
    ...p,
    estado,
    condicionOperativa: p.estado === 'pausado' ? 'pausado' : p.condicionOperativa === 'pausado' ? 'pausado' : 'operativo',
    estadoOrigen: estadoFuente ? 'fuente' : p.estado && !ESTADO_PROYECTO_LABEL[p.estado] ? 'legacy' : p.estadoOrigen ?? 'captura',
    etapaEstudio,
    historialEtapasEstudio: lista(p.historialEtapasEstudio),
    etapaEstudioRevisionPendiente,
    etapaEstudioOrigen: etapaPersistida ? p.etapaEstudioOrigen ?? 'captura' : etapaFuente ? 'fuente' : 'default-revision',
    icono: migrarIcono(p.icono ?? 'FolderKanban'),
    tipoCronograma: p.tipoCronograma === 'flexible' ? 'flexible' : 'estricto',
    etapas: lista(p.etapas),
    insumos: lista(p.insumos),
    entregables: lista(p.entregables),
    riesgos: lista(p.riesgos),
    controles: lista(p.controles),
    controlHistorial: lista(p.controlHistorial),
    desempeno: p.desempeno && typeof p.desempeno === 'object' ? p.desempeno : {},
    presupuesto: normalizarPresupuestoProyecto(p.presupuesto, p.desempeno),
    asignaciones,
    responsableIds,
  });
};

// Antes, un dataset sin versión o anterior a la 3 se reemplazaba entero por una
// cartera de referencia empaquetada con la app. Ese dataset tenía datos reales
// y salió del código: ahora la migración conserva lo que trae el usuario (sus
// proyectos ya vienen normalizados en `base`) y solo sube la versión.
function reemplazarPorReferenciasCanonicas(base) {
  return { ...base, version: 3 };
}

const gruposEquipoUnicos = (grupos) => {
  const ids = new Set();
  return lista(grupos).filter((grupo) => {
    if (!grupo?.id || !String(grupo.nombre ?? '').trim() || ids.has(grupo.id)) return false;
    ids.add(grupo.id);
    return true;
  }).map((grupo) => conservarDesconocidos(grupo, ['id', 'nombre', 'jefeId'], {
    id: grupo.id, nombre: String(grupo.nombre).trim(),
    // Quién dirige el grupo (U33): se conserva si viene.
    ...(typeof grupo.jefeId === 'string' && grupo.jefeId ? { jefeId: grupo.jefeId } : {}),
  }));
};

const vieneDelLibroCuantitativo = (responsable) =>
  String(responsable?.fuente?.archivo ?? '').toLocaleLowerCase('es')
    .includes('proyectos cuantitativos');

function migrarGruposEquipo(base) {
  const actualizaAV4 = base.version < 4;
  const gruposPrevios = gruposEquipoUnicos(base.gruposEquipo);
  const gruposEquipo = actualizaAV4
    ? gruposEquipoUnicos(unirPor(gruposPrevios, GRUPOS_EQUIPO_DEFAULT, (grupo) => grupo.id))
    : gruposPrevios;
  const idsGrupo = new Set(gruposEquipo.map((grupo) => grupo.id));
  const responsables = lista(base.responsables).map((responsable) => {
    const rol = ROLES_EQUIPO.includes(responsable?.rol) ? responsable.rol : 'sin_definir';
    const grupoExistente = idsGrupo.has(responsable?.grupoId) ? responsable.grupoId : null;
    const grupoId = grupoExistente
      ?? (actualizaAV4 && vieneDelLibroCuantitativo(responsable) && idsGrupo.has(GRUPO_EQUIPO_CUANTITATIVO_ID)
        ? GRUPO_EQUIPO_CUANTITATIVO_ID
        : null);
    return { ...responsable, rol, grupoId };
  });
  return { ...base, version: 4, gruposEquipo, responsables };
}

function migrarDisponibilidadEquipo(base) {
  const responsables = new Set(lista(base.responsables).map((responsable) => responsable.id));
  const disponibilidades = normalizarDisponibilidadesSemanales(base.disponibilidades)
    .filter((registro) => responsables.has(registro.responsableId));
  return { ...base, version: 5, disponibilidades };
}

function migrarEstadoEquipo(base) {
  const responsables = lista(base.responsables).map((responsable) => {
    const estado = responsable?.estado === 'retirado' ? 'retirado' : 'activo';
    // El correo se conserva normalizado; vacío o no texto = sin campo.
    const { correo: correoPrevio, ...resto } = responsable ?? {};
    const correo = normalizarCorreo(correoPrevio);
    return {
      ...resto,
      ...(correo ? { correo } : {}),
      estado,
      retiradoEn: estado === 'retirado' && typeof responsable?.retiradoEn === 'string'
        ? responsable.retiradoEn : null,
    };
  });
  return { ...base, version: 6, responsables };
}

function migrarContratoProyectoV7(base) {
  return {
    ...base,
    version: 7,
    proyectos: lista(base.proyectos).map(normalizarProyecto),
    catalogos: {
      ...base.catalogos,
      estadosProyecto: migrarCatalogoEstados(base.catalogos?.estadosProyecto),
    },
  };
}

// La v8 introduce el esfuerzo por persona: siembra `esfuerzoPorResponsable` en
// cada macro/micro que tenía un esfuerzo escalar, replicándolo a sus
// responsables actuales. Así la carga tras el upgrade queda idéntica y el
// escalar se conserva como fallback. Es idempotente: no pisa mapas ya escritos.
function migrarEsfuerzoPorPersonaV8(base) {
  const sembrar = (actividad) => {
    if (actividad?.esfuerzoPorResponsable) return actividad;
    const ids = responsablesDeActividad(actividad);
    const escalar = ESFUERZO_ACTIVIDAD.includes(actividad?.esfuerzo) ? actividad.esfuerzo : null;
    if (!escalar || !ids.length) return actividad;
    return { ...actividad, esfuerzoPorResponsable: Object.fromEntries(ids.map((id) => [id, escalar])) };
  };
  return {
    ...base,
    version: 8,
    macros: lista(base.macros).map(sembrar),
    micros: lista(base.micros).map(sembrar),
  };
}

// La v3 hace una limpieza deliberada y única: reemplaza todas las colecciones
// operativas previas por el dataset proveniente de las dos fuentes canónicas.
// La v4 agrega grupos configurables. Solo en ese salto asigna como cuantitativas
// a las personas cuya propia procedencia declara el libro cuantitativo. La v5
// incorpora disponibilidad semanal normalizada sin inventar excepciones: una
// persona sin registro conserva el contrato de 40 horas.
export function migrarDatos(d) {
  const origen = d && typeof d === 'object' ? d : {};
  const base = {
    ...origen,
    version: Number(origen.version) || 1,
    gruposEquipo: lista(origen.gruposEquipo),
    disponibilidades: lista(origen.disponibilidades),
    responsables: lista(origen.responsables),
    proyectos: lista(origen.proyectos).map(normalizarProyecto),
    macros: lista(origen.macros),
    micros: lista(origen.micros),
    bitacora: lista(origen.bitacora),
    lecciones: lista(origen.lecciones),
    eventos: lista(origen.eventos),
    // Cierre del día: lo registrado al preguntar cómo va cada tarea (lib/cierre-dia.js).
    cierresDia: lista(origen.cierresDia),
    // Reporte del equipo: lo que cada persona envió desde su enlace (lib/reporte-equipo.js).
    reportesDia: lista(origen.reportesDia),
    tareasFijas: lista(origen.tareasFijas),
    feriados: lista(origen.feriados)
      .map((f) => conservarDesconocidos(f, ['fecha', 'nombre'], { fecha: f?.fecha, nombre: String(f?.nombre ?? '').trim() }))
      .filter((f) => typeof f.fecha === 'string' && f.fecha),
    ajustesCarga: normalizarAjustesCarga(origen.ajustesCarga),
    ajustes: normalizarAjustes(origen.ajustes),
    oportunidades: lista(origen.oportunidades).map((o) => ({
      estado: 'identificada',
      fechaIdentificada: hoyISO(),
      cliente: '',
      tipoCliente: 'externo_publico',
      enfoque: 'cuantitativo',
      responsableId: null,
      valorEstimado: '',
      fechaLimitePropuesta: '',
      fechaPresentacion: '',
      fechaEntregaEstimada: '',
      motivoNoPresentada: '',
      motivoResultado: '',
      notas: '',
      ...o,
    })),
    catalogos: {
      // Otros catálogos que esta versión no conoce pasan sin tocar.
      ...(origen.catalogos && typeof origen.catalogos === 'object' ? origen.catalogos : {}),
      categorias: unirPor(origen.catalogos?.categorias, CATALOGOS_DEFAULT.categorias, (c) => c.id),
      estadosProyecto: migrarCatalogoEstados(origen.catalogos?.estadosProyecto),
    },
  };
  const datosCanonicos = base.version < 3 ? reemplazarPorReferenciasCanonicas(base) : base;
  return migrarEsfuerzoPorPersonaV8(
    migrarContratoProyectoV7(migrarEstadoEquipo(migrarDisponibilidadEquipo(migrarGruposEquipo(datosCanonicos))))
  );
}

// Detección del estado real del proyecto a partir de sus fechas y actividades.
// Devuelve sugerencias { estado?, pipeline? } SOLO cuando difieren de lo actual.
// `pipeline` es una señal legacy del cronograma; nunca cambia ETAPA.
// La capacitación del equipo de campo es de Campo, como en el importador
// (schedule-import.js): sin ella no se sale a campo.
const PIPELINE_PATRONES = [
  ['campo', /campo|levantamiento|despliegue|encuesta|recolec|capacitaci/i],
  ['procesamiento', /proces|consistencia|depuraci|digitaci|codificaci/i],
  ['analisis', /an[aá]lisis|tabulad|comparativ/i],
  ['informe', /informe|reporte|redacci|presentaci/i],
  ['cierre', /cierre|entrega final/i],
  ['diseno', /dise[ñn]|instrument|ajuste|piloto|metodol|muestral/i],
];
export function detectarProyecto(data, p, hoy = hoyISO()) {
  const sugerencia = {};
  const acts = [...macrosDe(data, p.id), ...microsDe(data, p.id)];

  // Pipeline: la etapa que contiene a hoy manda; su nombre se clasifica.
  // Las fases van en el orden que se les dio en el Plan, no siempre por fecha.
  const inicios = p.etapas.map((e) => e.inicio).filter(Boolean).sort();
  const fines = p.etapas.map((e) => e.fin).filter(Boolean).sort();
  const etapaHoy = p.etapas.find((e) => e.inicio <= hoy && hoy <= e.fin);
  let pipeline = null;
  if (etapaHoy) {
    for (const [slug, re] of PIPELINE_PATRONES) {
      if (re.test(etapaHoy.nombre)) { pipeline = slug; break; }
    }
  } else if (fines.length > 0 && hoy > fines.at(-1)) {
    pipeline = 'cierre';
  } else if (inicios.length > 0 && hoy < inicios[0]) {
    pipeline = 'diseno';
  }
  if (pipeline && pipeline !== p.etapaPipeline) sugerencia.pipeline = pipeline;

  // Completar el plan no formaliza el cierre. Mientras la transacción de cierre
  // no ocurra, únicamente se detecta el inicio de la operación.
  if (
    ['iniciado', 'planificacion', 'planificado'].includes(p.estado) &&
    (acts.some((a) => a.estado !== 'pendiente') ||
      (inicios.length > 0 && hoy >= inicios[0]))
  ) {
    sugerencia.estado = 'ejecucion';
  }
  return sugerencia;
}
export const categoriaDe = (data, proyecto) =>
  data.catalogos?.categorias.find((c) => c.id === proyecto.categoriaId) ?? null;
export const estadoCatalogo = (data, estadoId) =>
  data.catalogos?.estadosProyecto.find((e) => e.id === estadoId) ?? null;

// Ids: prefijo, instante (para que ordenen por creación) y una parte aleatoria.
// Con un solo contador por proceso, dos dispositivos (Mac, iPhone, servidor)
// podían crear el mismo id en el mismo milisegundo; con la parte aleatoria no.
let seq = 0;
const parteAleatoria = () => {
  const aleatorio = globalThis.crypto?.randomUUID?.();
  return aleatorio ? aleatorio.replaceAll('-', '').slice(0, 10) : (seq++).toString(36);
};
export const uid = (p = 'id') => `${p}-${Date.now().toString(36)}-${parteAleatoria()}`;

// ---- fechas (ISO 'YYYY-MM-DD' como representación canónica) ----
export const parseISO = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const toISO = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
// «Hoy» es el día en Lima, donde trabaja el equipo, sin importar la zona del
// equipo que ejecuta el código: un servidor en UTC daba mañana desde las 19:00.
export const ZONA_HORARIA = 'America/Lima';
const formatoDiaZona = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONA_HORARIA, year: 'numeric', month: '2-digit', day: '2-digit',
});
// Sin argumento, el día de trabajo: hasta las 6:00 a. m. sigue siendo el de la
// noche anterior, la misma regla de las entregas (dueño, 21 y 23 dic 2026).
// Con un instante, el día del calendario en que cayó.
const MADRUGADA_MS = 6 * 3600000;
export const hoyISO = (ahora) => formatoDiaZona.format(ahora ?? new Date(Date.now() - MADRUGADA_MS));
// El día de trabajo en que cayó un instante: comparable con hoyISO().
export const diaDeTrabajo = (instante) => formatoDiaZona.format(new Date(new Date(instante).getTime() - MADRUGADA_MS));
export const addDays = (iso, n) => {
  const d = parseISO(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
};
export const diffDays = (a, b) => Math.round((parseISO(b) - parseISO(a)) / 86400000);
export const esFinDeSemana = (iso) => {
  const dow = parseISO(iso).getDay();
  return dow === 0 || dow === 6;
};
export const lunesDe = (iso) => {
  const d = parseISO(iso);
  const dow = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - dow);
  return toISO(d);
};

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'set', 'oct', 'nov', 'dic'];
const DIAS = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
// «1 proyecto», «2 proyectos»: un conteo con su sustantivo en número.
export const contar = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
// "1 hecha, 2 en curso, 3 pendientes", sin lo que está en cero.
export const conteoDeEstados = ({ hecha = 0, enCurso = 0, pendiente = 0 }) => [
  hecha > 0 && contar(hecha, 'hecha', 'hechas'), enCurso > 0 && `${enCurso} en curso`, pendiente > 0 && contar(pendiente, 'pendiente', 'pendientes'),
].filter(Boolean).join(', ');

// Sin fecha (null, '') no hay texto: una fecha que falta no debe romper la vista.
const fechaFalta = (iso) => typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}/.test(iso);
export const fmtCorto = (iso) => {
  if (fechaFalta(iso)) return '';
  const d = parseISO(iso);
  return `${d.getDate()} ${MESES[d.getMonth()]}`;
};
export const fmtLargo = (iso) => {
  if (fechaFalta(iso)) return '';
  const d = parseISO(iso);
  return `${d.getDate()} ${MESES[d.getMonth()]} ${d.getFullYear()}`;
};
// Fecha con año solo si no es el del día de referencia («23 dic» este año,
// «6 ene 2027» el siguiente): repetir el año en curso en cada fila es ruido.
export const fmtSegunAnio = (iso, hoy) => {
  if (!hoy) return fmtLargo(iso);
  return parseISO(iso).getFullYear() === parseISO(hoy).getFullYear() ? fmtCorto(iso) : fmtLargo(iso);
};
export const fmtDiaSemana = (iso) => DIAS[parseISO(iso).getDay()];
// Fecha con hora con el mismo día y mes que fmtCorto («26 set, 02:30 p. m.»):
// Intl escribía «26-set.» o «26 set.» según las opciones.
const FORMATO_HORA = new Intl.DateTimeFormat('es-PE', { hour: '2-digit', minute: '2-digit' });
export const fmtFechaHora = (valor, { conAnio = false } = {}) => {
  const d = valor instanceof Date ? valor : new Date(valor);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getDate()} ${MESES[d.getMonth()]}${conAnio ? ` ${d.getFullYear()}` : ''}, ${FORMATO_HORA.format(d)}`;
};
export const fmtNumero = (n) => n.toLocaleString('es-PE');

// Días laborables (L–V) de un rango inclusivo. `feriados` (Set de ISO) es
// opcional: cuando se pasa, los feriados dejan de contar como día laborable.
// Los llamadores de geometría del cronograma (duración de macros/micros) lo
// omiten a propósito para que un feriado NO empuje ni alargue una actividad;
// solo los llamadores de contabilidad de carga pasan el set.
export function diasLaborables(inicioISO, finISO, feriados = null) {
  const out = [];
  for (let d = inicioISO; d <= finISO; d = addDays(d, 1)) {
    if (esFinDeSemana(d)) continue;
    if (feriados && feriados.has(d)) continue;
    out.push(d);
  }
  return out;
}

// ---- feriados: capa superficial "este día no se avanza" ----
// No alteran la geometría del cronograma (spans, duraciones, deadlines);
// neutralizan la carga, se marcan en calendario y Gantt, y ninguna fecha
// propuesta cae en ellos. Son los nacionales, que valen sin cargarlos (dueño,
// 23 dic 2026), y los días que el equipo marcó, como el 24 y el 31.
const memoFeriados = new WeakMap();
function mapaFeriados(data) {
  const propios = data?.feriados;
  const guardar = Array.isArray(propios);
  if (guardar && memoFeriados.has(propios)) return memoFeriados.get(propios);
  const mapa = new Map(FERIADOS_NACIONALES);
  for (const f of lista(propios)) {
    if (f?.fecha) mapa.set(f.fecha, { ...f, nombre: f.nombre || mapa.get(f.fecha)?.nombre || '' });
  }
  if (guardar) memoFeriados.set(propios, mapa);
  return mapa;
}
export const feriadosSet = (data) => new Set(mapaFeriados(data).keys());
export const nombresDeFeriados = (data) => new Map([...mapaFeriados(data)].map(([fecha, f]) => [fecha, f.nombre]));
// ¿Se trabaja ese día? Sin el conjunto del equipo, cuentan los nacionales.
const NACIONALES = new Set(FERIADOS_NACIONALES.map(([fecha]) => fecha));
export const esDiaHabil = (iso, feriados = NACIONALES) => !esFinDeSemana(iso) && !feriados?.has?.(iso);
// El mismo día si se trabaja; si no, el siguiente que sí.
export const primerDiaHabil = (iso, feriados = NACIONALES) => {
  let dia = iso;
  while (!esDiaHabil(dia, feriados)) dia = addDays(dia, 1);
  return dia;
};
export const esFeriado = (data, iso) => mapaFeriados(data).has(iso);
export const feriadoDe = (data, iso) => mapaFeriados(data).get(iso) ?? null;

// ---- derivaciones de proyecto ----
export function macrosDe(data, proyectoId) {
  return data.macros.filter((m) => m.proyectoId === proyectoId);
}
export function microsDe(data, proyectoId) {
  return data.micros.filter((m) => m.proyectoId === proyectoId);
}
export function entradasDe(data, proyectoId) {
  return data.bitacora
    .filter((e) => e.proyectoId === proyectoId)
    .sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
}
export function progresoProyecto(data, proyectoId) {
  const acts = [...macrosDe(data, proyectoId), ...microsDe(data, proyectoId)];
  if (!acts.length) {
    // Sin actividades planificadas, vale el avance manual (proyectos
    // importados del vault, que registra un % estimado a mano).
    const p = data.proyectos.find((x) => x.id === proyectoId);
    return Math.max(0, Math.min(100, Math.round(p?.avanceManual ?? 0)));
  }
  const pts = acts.reduce((s, a) => s + (a.estado === 'hecha' ? 1 : a.estado === 'en_curso' ? 0.5 : 0), 0);
  return Math.round((pts / acts.length) * 100);
}
export function diasAlDeadline(proyecto, hoy = hoyISO()) {
  if (!proyecto?.deadline) return null;
  return diffDays(hoy, proyecto.deadline);
}
export function rangoProyecto(data, proyecto) {
  const fechas = [];
  for (const e of proyecto.etapas) { fechas.push(e.inicio, e.fin); }
  for (const m of macrosDe(data, proyecto.id)) { fechas.push(m.inicio, m.fin); }
  for (const mi of microsDe(data, proyecto.id)) {
    const { inicio, fin } = rangoMicro(mi);
    if (inicio) fechas.push(inicio, fin);
  }
  // Un frente interno no tiene fecha final: sin ella, el rango es su plan.
  if (proyecto.deadline) fechas.push(proyecto.deadline);
  const validas = fechas.filter(Boolean).sort();
  return { inicio: validas[0], fin: validas[validas.length - 1] };
}

// Rango de fechas (micro respeta su duración en días laborables)
// Una micro es una tarea específica: de uno a cuatro días laborables (el
// dueño: «suele tardar entre uno, dos, tres, hasta cuatro días»).
export const DIAS_MICRO = Object.freeze([1, 2, 3, 4]);
export const MAX_DIAS_MICRO = DIAS_MICRO.at(-1);
export const OPCIONES_DIAS_MICRO = Object.freeze(DIAS_MICRO.map((n) => ({ value: String(n), label: n === 1 ? '1 día' : `${n} días` })));
// Un evento es una macro de un solo día que habilita lo siguiente (la
// capacitación de encuestadores: sin ella no se sale a campo). La bandera solo
// vale mientras la macro dure un día.
export const esEvento = (macro) => Boolean(macro?.evento) && Boolean(macro.inicio) && macro.inicio === macro.fin;
// La hora de un evento es opcional: la de inicio y, si se dio, una de fin
// posterior. Solo un evento la tiene; a una macro de varios días no se le
// inventa.
const HORA_RELOJ = /^([01]\d|2[0-3]):[0-5]\d$/;
export function horarioDeEvento(macro) {
  if (!esEvento(macro) || !HORA_RELOJ.test(macro.horaInicio ?? '')) return null;
  const conFin = HORA_RELOJ.test(macro.horaFin ?? '') && macro.horaFin > macro.horaInicio;
  return { horaInicio: macro.horaInicio, horaFin: conFin ? macro.horaFin : null };
}
export function horarioEventoTexto(macro) {
  const horario = horarioDeEvento(macro);
  if (!horario) return '';
  return horario.horaFin ? `de ${horario.horaInicio} a ${horario.horaFin}` : `a las ${horario.horaInicio}`;
}
export function rangoMicro(micro) {
  const dias = micro.dias ?? 1;
  let fin = micro.fecha;
  let restantes = dias - 1;
  while (restantes > 0) {
    fin = addDays(fin, 1);
    if (!esFinDeSemana(fin)) restantes--;
  }
  return { inicio: micro.fecha, fin };
}

export function asignacionesDe(data, proyectoId) {
  const proyecto = data.proyectos.find((p) => p.id === proyectoId);
  if (!proyecto) return [];
  return lista(proyecto.asignaciones);
}

// `responsableIds` conserva participación histórica. Desde que hay funciones
// formales, solo sus titulares siguen siendo elegibles para trabajo operativo.
export function responsableIdsOperativosProyecto(proyecto) {
  const formales = lista(proyecto?.asignaciones)
    .map((asignacion) => asignacion?.responsableId)
    .filter(Boolean);
  const fuente = formales.length ? formales : lista(proyecto?.responsableIds).filter(Boolean);
  return [...new Set(fuente)];
}

// Expande una serie editable sin duplicarla en persistencia. El tope evita que
// un dato importado con una fecha extrema bloquee el render o una exportación.
// `excepciones`: { fecha: otra fecha | null }, el día de la serie que se pasó a
// otro o que se saltó.
// `fechasOmitidas`: las que se eliminaron o se pasaron a otro día por separado.
// `recurrenciaDias`: los días de la semana (0 es domingo) de la que va varios.
export function fechasDeEvento(evento, limite = ['diaria', 'dias'].includes(evento?.recurrencia) ? 400 : 120) {
  const fechas = fechasDeSerie(evento, limite);
  const cambios = evento?.excepciones;
  if (!cambios || !evento.recurrencia || evento.recurrencia === 'ninguna') return fechas;
  return [...new Set(fechas.map((f) => (f in cambios ? cambios[f] : f)).filter((f) => f && !lista(evento.fechasOmitidas).includes(f)))].sort();
}

function fechasDeSerie(evento, limite) {
  if (!evento?.fecha) return [];
  const recurrencia = RECURRENCIAS_EVENTO.includes(evento.recurrencia)
    ? evento.recurrencia : 'ninguna';
  const hasta = evento.recurrenciaHasta || evento.fecha;
  const fechas = [evento.fecha];
  if (recurrencia === 'ninguna' || hasta <= evento.fecha) return fechas;
  const omitidas = new Set(lista(evento.fechasOmitidas));

  if (recurrencia === 'diaria' || recurrencia === 'dias') {
    const suyos = new Set(recurrencia === 'dias' ? lista(evento.recurrenciaDias).map(Number) : [0, 1, 2, 3, 4, 5, 6]);
    for (let fecha = addDays(evento.fecha, 1), i = 0; fecha <= hasta && i < limite; fecha = addDays(fecha, 1), i += 1) {
      if (suyos.has(parseISO(fecha).getDay())) fechas.push(fecha);
    }
    return fechas.filter((fecha) => !omitidas.has(fecha));
  }

  const origen = parseISO(evento.fecha);
  for (let i = 1; i < limite; i += 1) {
    let siguiente;
    if (recurrencia === 'mensual') {
      const primero = new Date(origen.getFullYear(), origen.getMonth() + i, 1);
      const ultimoDia = new Date(primero.getFullYear(), primero.getMonth() + 1, 0).getDate();
      siguiente = toISO(new Date(primero.getFullYear(), primero.getMonth(), Math.min(origen.getDate(), ultimoDia)));
    } else {
      siguiente = addDays(evento.fecha, i * (recurrencia === 'quincenal' ? 14 : 7));
    }
    if (siguiente > hasta) break;
    fechas.push(siguiente);
  }
  return omitidas.size ? fechas.filter((fecha) => !omitidas.has(fecha)) : fechas;
}

// Lo que se dibuja: un día por fecha, salvo los días seguidos sin hora ("Visita
// del 11 al 13"), que son una sola barra. [[desde, hasta]].
export const esTramoDeDias = (evento) => evento?.recurrencia === 'diaria' && !evento.horaInicio;
export function tramosDeEvento(evento) {
  const fechas = fechasDeEvento(evento);
  if (!esTramoDeDias(evento)) return fechas.map((fecha) => [fecha, fecha]);
  const tramos = [];
  for (const fecha of fechas) {
    const ultimo = tramos.at(-1);
    if (ultimo && addDays(ultimo[1], 1) === fecha) ultimo[1] = fecha;
    else tramos.push([fecha, fecha]);
  }
  return tramos;
}

// Un entregable vinculado es el resultado de una macro: conserva su estado
// propio, pero toma la fecha de cierre y la compuerta de finalización de ella.
export function entregablesDeMacro(proyecto, macroId) {
  if (!macroId) return [];
  return lista(proyecto?.entregables).filter((entregable) => entregable.macroId === macroId);
}

// Un entregable puede colgar de una micro (subactividad) igual que de una macro:
// conserva su estado propio pero toma la fecha de cierre de la micro.
export function entregablesDeMicro(proyecto, microId) {
  if (!microId) return [];
  return lista(proyecto?.entregables).filter((entregable) => entregable.microId === microId);
}

// Regla estructural (espejo del esfuerzo): un entregable se sujeta a una
// macro-hoja completa o a cada micro. La macro con micros NO recibe entregables
// directos —sus resultados viven en las micros—; solo la macro sin micros los
// acepta a su propio nivel.
export function macroAceptaEntregables(data, macroId) {
  return Boolean(macroId) && !macroTieneMicros(data, macroId);
}

// Un entregable colgado de una macro que ya tiene micros quedó fuera de la
// regla (la macro dejó de ser hoja): debe reasignarse a una de sus micros.
export function entregableRequiereReasignacion(data, entregable) {
  return Boolean(entregable?.macroId) && macroTieneMicros(data, entregable.macroId);
}

// Bloqueo de cierre por entregables abiertos, para macro o micro indistintamente.
export function bloqueoFinalizacionActividad(data, kind, id) {
  const coleccion = kind === 'micro' ? 'micros' : 'macros';
  const actividad = lista(data?.[coleccion]).find((item) => item.id === id);
  const proyecto = actividad
    ? lista(data?.proyectos).find((item) => item.id === actividad.proyectoId)
    : null;
  const entregables = kind === 'micro'
    ? entregablesDeMicro(proyecto, id)
    : entregablesDeMacro(proyecto, id);
  const pendientes = entregables.filter((entregable) => !entregableCerrado(entregable));
  return {
    bloqueada: pendientes.length > 0,
    entregables,
    pendientes,
  };
}
export function bloqueoFinalizacionMacro(data, macroId) {
  return bloqueoFinalizacionActividad(data, 'macro', macroId);
}

// El calendario no duplica el cronograma: compone una proyección de etapas,
// actividades, entregables y deadlines junto con los eventos editables.
export function derivarEventosCalendario(data) {
  const proyectos = new Map(data.proyectos.map((p) => [p.id, p]));
  const proyectosFinalizados = new Set(data.proyectos
    .filter(proyectoFinalizado)
    .map((proyecto) => proyecto.id));
  const colorProyecto = (proyectoId) => proyectos.get(proyectoId)?.color ?? '#475569';
  const macroIds = new Set(lista(data.macros).map((macro) => macro.id));
  const microIds = new Set(lista(data.micros).map((micro) => micro.id));
  // Entregables agendados como evento con hora («Agendar con hora», 29 sep):
  // el evento los representa y no se repiten como ítem de todo el día.
  const entregablesAgendados = new Set(lista(data.eventos)
    .filter((evento) => evento?.origenEntregable?.entregableId && evento.estado !== 'cancelado')
    .map((evento) => evento.origenEntregable.entregableId));
  const todosAgendados = (entregables) => entregables.length > 0 && entregables.every((item) => entregablesAgendados.has(item.id));
  const entregablesPorMacro = new Map();
  const entregablesPorMicro = new Map();
  for (const proyecto of lista(data.proyectos)) {
    for (const entregable of lista(proyecto.entregables)) {
      if (entregable.macroId && macroIds.has(entregable.macroId)) {
        const vinculados = entregablesPorMacro.get(entregable.macroId) ?? [];
        vinculados.push(entregable);
        entregablesPorMacro.set(entregable.macroId, vinculados);
      } else if (entregable.microId && microIds.has(entregable.microId)) {
        const vinculados = entregablesPorMicro.get(entregable.microId) ?? [];
        vinculados.push(entregable);
        entregablesPorMicro.set(entregable.microId, vinculados);
      }
    }
  }
  const salida = [];

  for (const evento of lista(data.eventos)) {
    if (proyectosFinalizados.has(evento.proyectoId)) continue;
    for (const [fecha, fin] of tramosDeEvento(evento)) {
      salida.push({
        id: fecha === evento.fecha ? `evento:${evento.id}` : `evento:${evento.id}:${fecha}`,
        sourceId: evento.id,
        sourceKind: 'evento',
        titulo: evento.titulo,
        tipo: evento.tipo ?? 'reunion',
        fechaInicio: fecha,
        fechaFin: fin,
        horaInicio: evento.horaInicio ?? '',
        horaFin: evento.horaFin ?? '',
        todoElDia: !evento.horaInicio,
        proyectoId: evento.proyectoId ?? null,
        responsableIds: lista(evento.responsableIds),
        descripcion: evento.descripcion ?? '',
        ubicacion: evento.ubicacion ?? '',
        enlace: evento.enlace ?? '',
        color: evento.color ?? colorProyecto(evento.proyectoId),
        estado: evento.estado ?? 'pendiente',
        esComite: evento.origenComite?.tipo === 'cartera',
        estadoComite: evento.origenComite?.tipo === 'cartera'
          ? (evento.estado === 'cancelado' ? 'cancelado' : evento.origenComite?.acta?.cerradaEn ? 'cerrado' : 'programado')
          : null,
        esReconvocatoria: Boolean(evento.origenComite?.reconvocadaDe),
        recurrencia: evento.recurrencia ?? 'ninguna',
        recurrenciaHasta: evento.recurrenciaHasta ?? '',
        recurrenciaDias: lista(evento.recurrenciaDias),
        recordatorioMinutos: Number(evento.recordatorioMinutos) || 0,
        origenEntregable: evento.origenEntregable ?? null,
        // Reunión agendada: con quién, sobre qué y la agenda, por separado.
        reunionParticular: evento.reunionParticular ?? null,
        esRecurrencia: fecha !== evento.fecha,
      });
    }
  }

  // Compromisos de la bitácora anclados a un día. No son una entidad nueva: se
  // leen de la nota donde se escribieron, igual que el calendario ya deriva
  // etapas y entregables del cronograma. Solo los abiertos: uno cumplido ya no
  // es algo por hacer, y dejarlos llenaría la agenda de pasado.
  for (const compromiso of compromisosDeCartera(data, { soloAbiertos: true, conFecha: true })) {
    if (proyectosFinalizados.has(compromiso.proyectoId)) continue;
    salida.push({
      id: compromiso.id,
      sourceId: compromiso.entradaId,
      sourceKind: 'compromiso',
      titulo: compromiso.titulo,
      tipo: 'compromiso',
      fechaInicio: compromiso.fecha,
      fechaFin: compromiso.fecha,
      todoElDia: true,
      proyectoId: compromiso.proyectoId,
      responsableIds: compromiso.responsableIds,
      descripcion: '',
      color: colorProyecto(compromiso.proyectoId),
      // Su estado, en el idioma de las micros: pendiente, en curso o en espera.
      estado: compromiso.estado,
      // Índice dentro de su entrada: es lo que permite marcarlo como hecho
      // desde el calendario sin volver a buscar la línea en el texto.
      compromisoIndice: compromiso.indice,
    });
  }

  for (const proyecto of data.proyectos) {
    if (proyectoFinalizado(proyecto)) continue;
    for (const etapa of lista(proyecto.etapas)) {
      salida.push({
        id: `etapa:${proyecto.id}:${etapa.id}`,
        sourceId: etapa.id,
        sourceKind: 'etapa',
        titulo: etapa.nombre,
        tipo: 'etapa',
        fechaInicio: etapa.inicio,
        fechaFin: etapa.fin,
        todoElDia: true,
        proyectoId: proyecto.id,
        responsableIds: [],
        descripcion: `Fase del proyecto ${proyecto.nombre}`,
        color: proyecto.color,
        estado: proyecto.estado,
      });
    }
    for (const entregable of lista(proyecto.entregables)) {
      if (entregablesAgendados.has(entregable.id) || entregablePorDefinir(entregable)) continue;
      if (entregable.macroId && entregablesPorMacro.has(entregable.macroId)) continue;
      if (entregable.microId && entregablesPorMicro.has(entregable.microId)) continue;
      salida.push({
        id: `entregable:${proyecto.id}:${entregable.id}`,
        sourceId: entregable.id,
        sourceKind: 'entregable',
        titulo: entregable.nombre,
        tipo: 'entregable',
        fechaInicio: entregable.fecha,
        fechaFin: entregable.fecha,
        todoElDia: true,
        proyectoId: proyecto.id,
        responsableIds: responsablesDeEntregable(entregable),
        descripcion: `Entregable de ${proyecto.nombre}`,
        color: proyecto.color,
        estado: entregable.estado,
        ...(entregable.clase === 'cliente' ? { alCliente: true } : {}),
      });
    }
    if (proyecto.deadline) salida.push({
      id: `deadline:${proyecto.id}`,
      sourceId: proyecto.id,
      sourceKind: 'deadline',
      titulo: `Fecha final de ${proyecto.nombre}`,
      // En una celda de mes el rombo ya dice «fecha final»: el nombre del
      // proyecto es lo que tiene que caber.
      tituloCorto: proyecto.nombre,
      tipo: 'deadline',
      fechaInicio: proyecto.deadline,
      fechaFin: proyecto.deadline,
      todoElDia: true,
      proyectoId: proyecto.id,
      responsableIds: [],
      descripcion: proyecto.propuesta ?? '',
      color: proyecto.color,
      estado: proyecto.estado,
    });
  }

  // Quién hace cada tramo, por su primer nombre, para leerlo en la píldora.
  const primerNombre = new Map(lista(data.responsables).map((r) => [r.id, String(r.nombre ?? '').trim().split(/\s+/)[0]]));
  const quienes = (ids) => ids.map((id) => primerNombre.get(id)).filter(Boolean);
  const nombreMacro = new Map(lista(data.macros).map((macro) => [macro.id, macro.nombre]));
  for (const macro of data.macros) {
    if (proyectosFinalizados.has(macro.proyectoId)) continue;
    const entregables = entregablesPorMacro.get(macro.id) ?? [];
    // Una macro corta (hasta dos días) cuyos entregables ya tienen evento: la
    // cita es lo que se ve. Una macro larga sigue: es un rango de trabajo.
    if (todosAgendados(entregables) && macro.inicio && macro.fin && diffDays(macro.inicio, macro.fin) <= 1) continue;
    // Un evento con hora ocupa su franja en Semana y Día, como una reunión.
    const horario = horarioDeEvento(macro);
    salida.push({
      id: `macro:${macro.id}`,
      sourceId: macro.id,
      sourceKind: 'macro',
      titulo: macro.nombre,
      nota: macro.nota ?? '',
      quienes: quienes(responsablesDeActividad(macro)),
      quienesIds: responsablesDeActividad(macro).filter((id) => primerNombre.has(id)),
      tipo: 'actividad',
      fechaInicio: macro.inicio,
      fechaFin: macro.fin,
      ...(horario ? { horaInicio: horario.horaInicio, horaFin: horario.horaFin ?? '' } : {}),
      todoElDia: !horario,
      // Un evento de un día (una capacitación) es agenda, no solo plan.
      ...(esEvento(macro) ? { eventoDelPlan: true } : {}),
      proyectoId: macro.proyectoId,
      responsableIds: responsablesDeActividad(macro),
      descripcion: entregables.length
        ? `Macro del cronograma, ${entregables.length} ${entregables.length === 1 ? 'entregable vinculado' : 'entregables vinculados'}`
        : 'Macro del cronograma',
      color: colorProyecto(macro.proyectoId),
      estado: macro.estado,
      esEntregable: entregables.length > 0,
      entregableId: entregables[0]?.id ?? null,
      entregableIds: entregables.map((entregable) => entregable.id),
      entregablesCount: entregables.length,
      ...(entregables.some((entregable) => entregable.clase === 'cliente') ? { alCliente: true } : {}),
    });
  }
  for (const micro of data.micros) {
    if (proyectosFinalizados.has(micro.proyectoId)) continue;
    const rango = rangoMicro(micro);
    const entregables = entregablesPorMicro.get(micro.id) ?? [];
    if (todosAgendados(entregables)) continue;
    salida.push({
      id: `micro:${micro.id}`,
      sourceId: micro.id,
      sourceKind: 'micro',
      titulo: micro.nombre,
      // «Entrega final» sola no dice de qué es (dueño, 18 dic): la macro va
      // delante en el calendario y en el detalle.
      macroNombre: nombreMacro.get(micro.macroId) ?? '',
      nota: micro.nota ?? '',
      quienes: quienes(responsablesDeActividad(micro)),
      quienesIds: responsablesDeActividad(micro).filter((id) => primerNombre.has(id)),
      tipo: 'actividad',
      fechaInicio: rango.inicio,
      fechaFin: rango.fin,
      todoElDia: true,
      proyectoId: micro.proyectoId,
      responsableIds: responsablesDeActividad(micro),
      descripcion: entregables.length
        ? `Micro del cronograma, ${entregables.length} ${entregables.length === 1 ? 'entregable vinculado' : 'entregables vinculados'}`
        : 'Micro del cronograma',
      color: colorProyecto(micro.proyectoId),
      estado: micro.estado,
      esEntregable: entregables.length > 0,
      entregableId: entregables[0]?.id ?? null,
      entregableIds: entregables.map((entregable) => entregable.id),
      entregablesCount: entregables.length,
      ...(entregables.some((entregable) => entregable.clase === 'cliente') ? { alCliente: true } : {}),
    });
  }

  return salida.sort((a, b) =>
    `${a.fechaInicio} ${a.horaInicio ?? ''}`.localeCompare(`${b.fechaInicio} ${b.horaInicio ?? ''}`));
}

// ---- carga: días-persona por semana y responsable ----
// Devuelve Map<lunesISO, Map<responsableId, {dias, detalle: [{proyectoId, dias}]}>>
export function matrizCarga(data, semanas, { desde = null } = {}) {
  return matrizDesdeAportes(semanas, aportesCarga(data, semanas, { desde }));
}

// En espera de alguien de fuera (lib/esperas.js): no ocupa a quien la lleva. La
// que sigue abierta "hasta completar las cuotas" sí es trabajo.
export const enEsperaDeOtro = (actividad) => Boolean(
  actividad?.espera && !actividad.espera.llegoEn && actividad.espera.abierta !== true
  && actividad.estado !== 'hecha' && (actividad.espera.de || actividad.espera.que),
);

// Lo que falta de una actividad vencida, dicho por quien la sigue:
// `porTerminar: { dias, desde }`. Ocupa los días hábiles desde que se dijo; el
// último puede ir a medias. Sin respuesta no se inventa ninguno.
export const DIAS_POR_TERMINAR = Object.freeze([0.5, 1, 2, 5]);
export function diasPorTerminar(actividad, feriados = null) {
  const { dias, desde } = actividad?.porTerminar ?? {};
  if (!(dias > 0) || !desde) return [];
  const salida = [];
  for (let quedan = Math.min(dias, 10), d = desde, i = 0; quedan > 0 && i < 60; d = addDays(d, 1), i += 1) {
    if (esFinDeSemana(d) || feriados?.has(d)) continue;
    salida.push([d, Math.min(1, quedan)]);
    quedan -= 1;
  }
  return salida;
}
// La respuesta vale hasta que se cumple el plazo: después se vuelve a preguntar.
export const porTerminarVigente = (actividad, hoy, feriados = null) => (diasPorTerminar(actividad, feriados).at(-1)?.[0] ?? '') >= hoy;

// Desde el martes, de la semana en curso cuenta lo que queda (24 dic 2026):
// los días que ya pasaron no se pueden usar. El lunes y el fin de semana se
// mide entera, y entonces es null.
export const desdeCuandoCuenta = (hoy) => (hoy > lunesDe(hoy) && !esFinDeSemana(hoy) ? hoy : null);

// Lo caro de la carga (fechas, días laborables, esfuerzo) separado de la suma:
// un aporte por actividad, en el orden de las colecciones, con sus
// [semana, responsableId, proyectoId, peso] en orden de día y de responsable.
// Simular un cambio en una sola actividad solo recalcula su aporte y vuelve a
// sumar en el mismo orden (el resultado es idéntico al cálculo completo).
export function aportesCarga(data, semanas, { desde = null } = {}) {
  const enRango = new Set(semanas);
  // Un feriado no suma carga: nadie avanza ese día aunque la actividad lo cruce.
  const feriados = feriadosSet(data);
  // La pausa es una condición operativa; Finalizado es el único estado que
  // archiva al proyecto y ambos dejan de cargar la semana de alguien.
  const proyectoActivo = new Map(
    data.proyectos.map((p) => [p.id, proyectoOperativo(p) && !proyectoEnPausa(p)])
  );
  // Cada día-persona pesa según el esfuerzo que ESA persona declara en la
  // actividad (mapa `esfuerzoPorResponsable`, con fallback al escalar legacy) y
  // cada responsable asignado carga la actividad completa (regla multi-persona).
  // Un día que la persona no viene tampoco suma, si la actividad tiene otro día
  // en que la puede hacer. Si cae entera en días que no viene, sí: no cabe.
  const sinVenir = new Map();
  const noViene = (respId, dia) => {
    const clave = `${respId}|${lunesDe(dia)}`;
    if (!sinVenir.has(clave)) sinVenir.set(clave, diasSinVenir(data, respId, dia));
    return sinVenir.get(clave).has(dia);
  };
  const aporte = (actividad, inicio, fin) => {
    const filas = [];
    if (actividad.estado === 'hecha' || enEsperaDeOtro(actividad) || proyectoActivo.get(actividad.proyectoId) === false) return filas;
    const asignados = responsablesDeActividad(actividad);
    if (!asignados.length) return filas;
    const laborables = diasLaborables(inicio, fin, feriados);
    const conDias = new Set(asignados.filter((respId) => laborables.some((d) => !noViene(respId, d))));
    for (const d of laborables) {
      const semana = lunesDe(d);
      if (!enRango.has(semana) || (desde && d < desde)) continue;
      for (const respId of asignados) {
        if (conDias.has(respId) && noViene(respId, d)) continue;
        filas.push([semana, respId, actividad.proyectoId, factorDeEsfuerzo(esfuerzoDeActividadPersona(actividad, respId)), d]);
      }
    }
    for (const [d, peso] of diasPorTerminar(actividad, feriados)) {
      const semana = lunesDe(d);
      if (d <= fin || !enRango.has(semana) || (desde && d < desde)) continue;
      for (const respId of asignados) filas.push([semana, respId, actividad.proyectoId, peso, d]);
    }
    return filas;
  };
  const micros = data.micros.map((mi) => {
    const { inicio, fin } = rangoMicro(mi);
    return { kind: 'micro', id: mi.id, macroId: mi.macroId ?? null, filas: aporte(mi, inicio, fin) };
  });
  // Quien lleva una macro y una de sus micros el mismo día hace un solo
  // trabajo: cuenta la micro, que dice qué se hace ese día.
  const conMicro = new Set(micros.filter((x) => x.macroId)
    .flatMap((x) => x.filas.map(([, persona, , , dia]) => `${x.macroId}|${persona}|${dia}`)));
  return [
    ...data.macros.map((m) => ({
      kind: 'macro', id: m.id,
      filas: aporte(m, m.inicio, m.fin).filter(([, persona, , , dia]) => !conMicro.has(`${m.id}|${persona}|${dia}`)),
    })),
    ...micros.map(({ kind, id, filas }) => ({ kind, id, filas })),
  ];
}

export function matrizDesdeAportes(semanas, aportes) {
  const mapa = new Map(semanas.map((s) => [s, new Map()]));
  for (const { filas } of aportes) {
    for (const [semana, respId, proyectoId, peso] of filas) {
      const porResp = mapa.get(semana);
      if (!porResp) continue;
      if (!porResp.has(respId)) porResp.set(respId, { dias: 0, porProyecto: new Map() });
      const celda = porResp.get(respId);
      celda.dias += peso;
      celda.porProyecto.set(proyectoId, (celda.porProyecto.get(proyectoId) ?? 0) + peso);
    }
  }
  return mapa;
}

export const SOBRECARGA_DIAS = 5;

