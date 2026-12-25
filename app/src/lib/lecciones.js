// Lecciones aprendidas: lo que un proyecto deja para los siguientes. Cada
// lección se ubica en una etapa del proceso (las mismas del estudio: inicio,
// campo, procesamiento…) y dice si fue algo que funcionó y conviene repetir o
// algo por mejorar. La Bitácora sigue siendo libre; esto es su destilado.
import { addDays, ETAPA_ESTUDIO_LABEL, ETAPAS_ESTUDIO, fmtCorto, hoyISO, uid } from './domain.js';
import { conservarDesconocidos } from './campos-desconocidos.js';
import { agruparMovimientosSeguidos } from './historial-actividad.js';
import { diaDelRegistro } from './momento-dia.js';
import { proyectoFinalizado } from './project-lifecycle.js';

export const TIPOS_LECCION = Object.freeze(['repetir', 'mejorar']);
export const TIPO_LECCION_LABEL = Object.freeze({ repetir: 'Funcionó bien', mejorar: 'Por mejorar' });
// En una nota, el tipo va en el título de la línea: "Lección por mejorar: …". Sin
// él, lo que la frase cuenta dice cuál es más probable.
export const LINEA_DE_LECCION = /^\s*(?:[-*•]\s+)?(?:\*\*)?Lecci[oó]n(?: aprendida)?(?:\s+(que funcion[oó] bien|por mejorar))?:(?:\*\*)?\s*(.+)$/i;
export const TIPO_EN_LA_LINEA = Object.freeze({ repetir: 'que funcionó bien', mejorar: 'por mejorar' });
const SALIO_MAL = /\bno\s+(?:nos\s+|les\s+)?(?:funcion|sirvi|ayud|alcanz|resultó)|\bfalt|\bfall|\bmejorar|\bevitar|\bdemor|\btarde\b|\bdeb(?:imos|emos|ería)|\bpróxima vez/i;
const SALIO_BIEN = /\b(?:funcion(?:ó|aron|o)|sirvi(?:ó|eron)|ayud(?:ó|aron)|result(?:ó|aron)\s+(?:muy\s+)?(?:bien|útil)|sali(?:ó|eron)\s+(?:muy\s+)?bien|(?:buena|gran)\s+idea|repetir)/i;
export function tipoDeLeccionDicha(titulo, texto) {
  if (titulo) return /mejorar/i.test(titulo) ? 'mejorar' : 'repetir';
  return SALIO_BIEN.test(texto) && !SALIO_MAL.test(texto) ? 'repetir' : 'mejorar';
}

// Rótulo del segundo bloque según el tipo: qué conviene repetir o qué cambiar.
export const APRENDIZAJE_LABEL = Object.freeze({ repetir: 'Práctica por repetir', mejorar: 'Cambio propuesto' });

export const LIMITE_TITULO = 140;
export const LIMITE_TEXTO = 2000;
const texto = (valor, limite) => String(valor ?? '').trim().slice(0, limite);
const esFecha = (valor) => typeof valor === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(valor);

// Una lección válida o null. Exige proyecto existente, etapa conocida, tipo y
// título; «qué pasó» y «qué aprendimos» pueden quedar para después.
const CAMPOS_LECCION = Object.freeze(['id', 'proyectoId', 'etapa', 'tipo', 'titulo', 'quepaso', 'aprendizaje', 'fecha', 'autorId', 'actividad']);
export function normalizarLeccion(d, leccion) {
  if (!leccion || typeof leccion !== 'object') return null;
  const proyectoId = leccion.proyectoId;
  if (!proyectoId || !(d.proyectos ?? []).some((proyecto) => proyecto.id === proyectoId)) return null;
  if (!ETAPAS_ESTUDIO.includes(leccion.etapa)) return null;
  if (!TIPOS_LECCION.includes(leccion.tipo)) return null;
  const titulo = texto(leccion.titulo, LIMITE_TITULO);
  if (!titulo) return null;
  const autorId = leccion.autorId && (d.responsables ?? []).some((persona) => persona.id === leccion.autorId)
    ? leccion.autorId
    : null;
  return {
    id: leccion.id ?? uid('lec'),
    proyectoId,
    etapa: leccion.etapa,
    tipo: leccion.tipo,
    titulo,
    quepaso: texto(leccion.quepaso, LIMITE_TEXTO),
    aprendizaje: texto(leccion.aprendizaje, LIMITE_TEXTO),
    fecha: esFecha(leccion.fecha) ? leccion.fecha : hoyISO(),
    autorId,
    // De qué actividad salió, si se registró desde la propuesta.
    ...(/^(macro|micro):./.test(leccion.actividad ?? '') ? { actividad: leccion.actividad } : {}),
  };
}

export const addLeccion = (campos) => (d) => {
  const leccion = normalizarLeccion(d, { ...campos, id: uid('lec') });
  return leccion ? { ...d, lecciones: [...(d.lecciones ?? []), leccion] } : d;
};

export const updLeccion = (id, patch) => (d) => {
  const lista = d.lecciones ?? [];
  const actual = lista.find((leccion) => leccion.id === id);
  if (!actual || !patch || typeof patch !== 'object') return d;
  // Lo que esta versión no conoce de la lección guardada pasa sin tocar (lib/
  // campos-desconocidos.js). Solo del original: un campo ajeno del patch no se guarda.
  const leccion = conservarDesconocidos(actual, CAMPOS_LECCION, normalizarLeccion(d, { ...actual, ...patch, id }));
  return leccion ? { ...d, lecciones: lista.map((item) => (item.id === id ? leccion : item)) } : d;
};

export const delLeccion = (id) => (d) => {
  const lista = d.lecciones ?? [];
  return lista.some((leccion) => leccion.id === id)
    ? { ...d, lecciones: lista.filter((leccion) => leccion.id !== id) }
    : d;
};

// Lecciones filtradas y agrupadas por etapa, en el orden del proceso; dentro
// de cada etapa, las más recientes primero. `conteos` cuenta por etapa sin el
// filtro de etapa, para que los chips digan cuántas hay en cada una.
export function leccionesPorEtapa(lecciones, { etapa = 'todas', tipo = 'todos', proyectoId = 'todos' } = {}) {
  const base = (Array.isArray(lecciones) ? lecciones : [])
    .filter((leccion) => tipo === 'todos' || leccion.tipo === tipo)
    .filter((leccion) => proyectoId === 'todos' || leccion.proyectoId === proyectoId);
  const conteos = Object.fromEntries(ETAPAS_ESTUDIO.map((clave) => [clave, 0]));
  for (const leccion of base) conteos[leccion.etapa] = (conteos[leccion.etapa] ?? 0) + 1;
  const grupos = ETAPAS_ESTUDIO
    .filter((clave) => etapa === 'todas' || clave === etapa)
    .map((clave) => ({
      etapa: clave,
      nombre: ETAPA_ESTUDIO_LABEL[clave],
      numero: ETAPAS_ESTUDIO.indexOf(clave) + 1,
      lecciones: base
        .filter((leccion) => leccion.etapa === clave)
        .sort((a, b) => (b.fecha ?? '').localeCompare(a.fecha ?? '')),
    }))
    .filter((grupo) => grupo.lecciones.length > 0);
  return { grupos, conteos, total: base.length };
}

// ── Lecciones por registrar ──────────────────────────────────────────────────
// Una actividad que terminó después de cambiar de fecha dos veces o más deja algo
// que contar. La situación sale de su historial; lo aprendido lo escribe la
// persona. Se propone un mes y, si se descarta, no vuelve.
const CAMBIOS_QUE_CUENTAN = 2;
const DIAS_QUE_SE_PROPONE = 30;
const DE_LA_APP = new Set(['Se corrigió la nota', 'Se eliminó la nota']);
const COLECCION_DE = { macro: 'macros', micro: 'micros' };
const enFrase = (motivo) => { const t = motivo.trim().replace(/[\s.]+$/, ''); return `${t.charAt(0).toLocaleUpperCase('es')}${t.slice(1)}.`; };

// [{ clave, proyectoId, nombre, cambios, de, a, motivos }], lo más reciente primero.
export function leccionesPorRegistrar(d, { hoy = hoyISO(), proyectoId = null } = {}) {
  const yaEsta = new Set((d.lecciones ?? []).map((l) => l.actividad).filter(Boolean));
  const vistas = Object.entries(COLECCION_DE).flatMap(([kind, coleccion]) => (d[coleccion] ?? []).flatMap((x) => {
    const clave = `${kind}:${x.id}`;
    if (x.estado !== 'hecha' || x.sinLeccion || yaEsta.has(clave) || (proyectoId && x.proyectoId !== proyectoId)) return [];
    const historial = agruparMovimientosSeguidos(x.historial);
    const termino = x.realizacion?.confirmadoEn ?? historial.findLast((h) => h.cambios.some((c) => c.campo === 'estado' && c.a === 'hecha'))?.cuando;
    if (!termino || diaDelRegistro(termino) < addDays(hoy, -DIAS_QUE_SE_PROPONE)) return [];
    const campo = kind === 'macro' ? 'fin' : 'fecha';
    const pasos = historial.flatMap((h) => h.cambios.filter((c) => c.campo === campo && c.de && c.a).map((c) => ({ ...c, motivo: h.motivo })));
    if (pasos.length < CAMBIOS_QUE_CUENTAN) return [];
    const motivos = [...new Set(pasos.map((p) => p.motivo).filter((m) => m?.trim() && !DE_LA_APP.has(m)).map(enFrase))];
    return [{ clave, proyectoId: x.proyectoId, nombre: x.nombre, cambios: pasos.length, de: pasos[0].de, a: pasos.at(-1).a, motivos, termino }];
  }));
  return vistas.sort((a, b) => b.termino.localeCompare(a.termino));
}

export const tramoDeCambios = ({ cambios, de, a }) => `${cambios} cambios de fecha${de === a ? '' : `, del ${fmtCorto(de)} al ${fmtCorto(a)}`}`;
export const leccionDeActividad = (propuesta) => ({
  proyectoId: propuesta.proyectoId,
  actividad: propuesta.clave,
  tipo: 'mejorar',
  titulo: texto(`${propuesta.nombre} con ${propuesta.cambios} cambios de fecha`, LIMITE_TITULO),
  quepaso: texto([`${propuesta.nombre}: ${tramoDeCambios(propuesta)}.`, ...propuesta.motivos].join(' '), LIMITE_TEXTO),
});

export const descartarLeccionDe = (clave) => (d) => {
  const [kind, id] = clave.split(/:(.*)/);
  const coleccion = COLECCION_DE[kind];
  return { ...d, [coleccion]: d[coleccion].map((x) => (x.id === id ? { ...x, sinLeccion: true } : x)) };
};

// ── A quién le sirve ─────────────────────────────────────────────────────────
// Una lección es de una etapa: le sirve a los estudios que están en esa etapa o
// en la anterior. El trabajo interno del equipo no tiene etapas de estudio.
const DIAS_TRAS_CAMBIAR = 14;
const LECCIONES_POR_PROYECTO = 2;
function faltanEtapas(leccion, proyecto) {
  if (proyecto.id === leccion.proyectoId || proyecto.naturaleza === 'frente' || proyectoFinalizado(proyecto)) return null;
  if (proyecto.etapaEstudioRevisionPendiente || (proyecto.leccionesNoAplican ?? []).includes(leccion.id)) return null;
  const faltan = ETAPAS_ESTUDIO.indexOf(leccion.etapa) - ETAPAS_ESTUDIO.indexOf(proyecto.etapaEstudio);
  return faltan === 0 || faltan === 1 ? faltan : null;
}
export const proyectosDeLeccion = (d, leccion) => (d.proyectos ?? []).filter((p) => faltanEtapas(leccion, p) != null);

// Las de otros estudios que ve un proyecto cuando acaba de cambiar de etapa: dos
// como máximo, primero las de la etapa que empieza.
export function leccionesParaElProyecto(d, proyecto, hoy = hoyISO()) {
  const cambio = (proyecto.historialEtapasEstudio ?? []).at(-1);
  if (!cambio || cambio.hacia !== proyecto.etapaEstudio || diaDelRegistro(cambio.fecha) < addDays(hoy, -DIAS_TRAS_CAMBIAR)) return [];
  return (d.lecciones ?? []).map((leccion) => ({ leccion, faltan: faltanEtapas(leccion, proyecto) })).filter((x) => x.faltan != null)
    .sort((a, b) => a.faltan - b.faltan || String(b.leccion.fecha).localeCompare(String(a.leccion.fecha)))
    .slice(0, LECCIONES_POR_PROYECTO).map((x) => x.leccion);
}

export const leccionNoAplica = (proyectoId, leccionId) => (d) => ({
  ...d,
  proyectos: d.proyectos.map((p) => (p.id === proyectoId ? { ...p, leccionesNoAplican: [...new Set([...(p.leccionesNoAplican ?? []), leccionId])] } : p)),
});
