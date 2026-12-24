// Lecciones aprendidas: lo que un proyecto deja para los siguientes. Cada
// lección se ubica en una etapa del proceso (las mismas del estudio: inicio,
// campo, procesamiento…) y dice si fue algo que funcionó y conviene repetir o
// algo por mejorar. La Bitácora sigue siendo libre; esto es su destilado.
import { ETAPA_ESTUDIO_LABEL, ETAPAS_ESTUDIO, hoyISO, uid } from './domain.js';
import { conservarDesconocidos } from './campos-desconocidos.js';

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
const CAMPOS_LECCION = Object.freeze(['id', 'proyectoId', 'etapa', 'tipo', 'titulo', 'quepaso', 'aprendizaje', 'fecha', 'autorId']);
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
