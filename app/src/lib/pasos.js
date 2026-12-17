// Pasos marcables (tanda 4, «Hecho a tu medida»): una macro o micro puede
// llevar instrucciones paso a paso que quien la hace va marcando. Coordinación
// guarda «pasos tipo» (una lista con nombre, como «Armar base de barrido»)
// para reusarlos en otras tareas. Nada de esto lleva nombres fijos: los pasos
// tipo viven en los datos, en `catalogos.pasosTipo`.
//
//   actividad.pasos: [{ id, texto, hecho, hechoEn?, hechoPor? }]
//   catalogos.pasosTipo: [{ id, nombre, pasos: [texto] }]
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

export const pasosTipoDe = (data) => lista(data?.catalogos?.pasosTipo)
  .map(normalizarPasoTipo)
  .filter(Boolean);
