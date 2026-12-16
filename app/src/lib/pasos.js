// Pasos marcables (tanda 4, «Hecho a tu medida»): una macro o micro puede
// llevar instrucciones paso a paso que quien la hace va marcando. Coordinación
// guarda «pasos tipo» (una lista con nombre, como «Armar base de barrido»)
// para reusarlos en otras tareas. Nada de esto lleva nombres fijos: los pasos
// tipo viven en los datos, en `catalogos.pasosTipo`.
//
//   actividad.pasos: [{ id, texto, hecho, hechoEn?, hechoPor? }]
//   catalogos.pasosTipo: [{ id, nombre, pasos: [texto] }]
//
// Sin pasos tipo guardados valen los de partida (PASOS_TIPO_POR_DEFECTO), que
// coordinación cambia o quita en Ajustes del espacio.
import { uid } from './domain.js';
import { conservarDesconocidos } from './campos-desconocidos.js';

export const MAX_PASOS = 40;
export const MAX_TEXTO_PASO = 200;
export const MAX_PASOS_TIPO = 60;

const lista = (valor) => (Array.isArray(valor) ? valor : []);
export const textoDePaso = (valor) => (typeof valor === 'string'
  ? valor.replace(/\s+/g, ' ').trim().slice(0, MAX_TEXTO_PASO)
  : '');
const momento = (valor) => (typeof valor === 'string' && !Number.isNaN(Date.parse(valor)) ? valor : null);

// Lo que se guarda: pasos con texto, sin ids repetidos, a lo más MAX_PASOS.
export function normalizarPasos(pasos) {
  const vistos = new Set();
  const salida = [];
  for (const paso of lista(pasos)) {
    const texto = textoDePaso(paso?.texto);
    if (!texto) continue;
    const id = typeof paso.id === 'string' && paso.id && !vistos.has(paso.id) ? paso.id : uid('paso');
    vistos.add(id);
    const hecho = paso.hecho === true;
    const hechoEn = hecho ? momento(paso.hechoEn) : null;
    const hechoPor = hecho && typeof paso.hechoPor === 'string' && paso.hechoPor ? paso.hechoPor : null;
    salida.push(conservarDesconocidos(paso, ['id', 'texto', 'hecho', 'hechoEn', 'hechoPor'], {
      id, texto, hecho,
      ...(hechoEn ? { hechoEn } : {}),
      ...(hechoPor ? { hechoPor } : {}),
    }));
    if (salida.length >= MAX_PASOS) break;
  }
  return salida;
}

// Textos nuevos (pegados como lista, una línea por paso) a pasos sin marcar.
export function pasosDesdeTextos(textos) {
  const lineas = Array.isArray(textos) ? textos : String(textos ?? '').split('\n');
  return lineas
    .map((linea) => textoDePaso(String(linea ?? '').replace(/^\s*(?:[-*•·]|\d+[.)]|\[[ xX]?\])\s*/, '')))
    .filter(Boolean)
    .map((texto) => ({ id: uid('paso'), texto, hecho: false }));
}

export function progresoPasos(actividad) {
  const pasos = lista(actividad?.pasos);
  const hechos = pasos.filter((paso) => paso?.hecho === true).length;
  return { hechos, total: pasos.length, completos: pasos.length > 0 && hechos === pasos.length };
}

export const textoProgresoPasos = (actividad) => {
  const { hechos, total } = progresoPasos(actividad);
  return total ? `${hechos} de ${total} ${total === 1 ? 'paso' : 'pasos'}` : '';
};

// Pasos tipo: nombre y lista de textos. Sin nombre o sin pasos no se guarda.
export function normalizarPasoTipo(item) {
  const nombre = textoDePaso(item?.nombre).slice(0, 80);
  const pasos = lista(item?.pasos).map((paso) => textoDePaso(typeof paso === 'string' ? paso : paso?.texto)).filter(Boolean).slice(0, MAX_PASOS);
  if (!nombre || !pasos.length) return null;
  const id = typeof item.id === 'string' && item.id ? item.id : uid('pt');
  return conservarDesconocidos(item, ['id', 'nombre', 'pasos'], { id, nombre, pasos });
}

const pasoTipo = (id, nombre, pasos) => Object.freeze({ id, nombre, pasos: Object.freeze(pasos) });
export const PASOS_TIPO_POR_DEFECTO = Object.freeze([
  pasoTipo('pt-validar-base', 'Validar la base del cliente', [
    'Pedir la base con la lista de variables necesarias',
    'Revisar casos, variables y valores fuera de rango',
    'Enviar las observaciones al cliente',
    'Recibir la base corregida y darla por validada',
  ]),
  pasoTipo('pt-base-barrido', 'Armar base de barrido', [
    'Definir las variables de control',
    'Cargar la muestra asignada',
    'Compartir la base con quien hace el campo',
    'Revisar el avance cada día',
  ]),
  pasoTipo('pt-probar-encuesta', 'Probar la encuesta en la plataforma', [
    'Llenar la encuesta con datos de ensayo',
    'Revisar saltos, filtros y validaciones',
    'Descargar la base de ensayo y revisar las variables',
    'Borrar los datos de ensayo',
  ]),
  pasoTipo('pt-piloto', 'Piloto con retroalimentación', [
    'Aplicar el piloto',
    'Anotar dudas, tiempos y preguntas difíciles',
    'Reunión de retroalimentación con quienes aplicaron',
    'Ajustar el instrumento',
  ]),
  pasoTipo('pt-supervision-audios', 'Supervisión de audios', [
    'Elegir al azar los audios a escuchar',
    'Revisar lectura de preguntas y registro de respuestas',
    'Anotar los casos observados',
    'Reponer o anular los casos observados',
  ]),
  pasoTipo('pt-supervision-telefonica', 'Supervisión telefónica', [
    'Elegir al azar los casos a llamar',
    'Confirmar que la entrevista se hizo',
    'Anotar los casos que no se confirman',
  ]),
  pasoTipo('pt-convocatoria', 'Convocatoria de personal de campo', [
    'Publicar la convocatoria con el perfil',
    'Revisar postulaciones',
    'Entrevistar y elegir',
    'Confirmar contratos y fechas de capacitación',
  ]),
  pasoTipo('pt-limpiar-base', 'Limpieza de la base', [
    'Quitar duplicados y casos de prueba',
    'Codificar los valores perdidos de forma uniforme',
    'Recodificar «Otros» en categorías',
    'Revisar consistencia entre preguntas',
    'Actualizar el libro de códigos',
  ]),
  pasoTipo('pt-datos-personales', 'Datos personales en campo', [
    'Pedir el consentimiento de cada participante',
    'Guardar los datos personales separados de las respuestas',
    'Compartir bases sin datos personales',
    'Revocar los accesos al terminar el campo',
  ]),
]);

// Lo guardado en el catálogo o, si nunca se guardó nada, los de partida.
export const pasosTipoGuardados = (data) => (Array.isArray(data?.catalogos?.pasosTipo)
  ? data.catalogos.pasosTipo
  : PASOS_TIPO_POR_DEFECTO);

export const pasosTipoDe = (data) => lista(pasosTipoGuardados(data))
  .map(normalizarPasoTipo)
  .filter(Boolean);
