// Nombres cortos para el teléfono (dueño, 13 dic 2026): las pestañas y los
// modos son un control segmentado de partes iguales, y en 390 px una parte
// mide 90 a 180 px. Lo que no cabe entero lleva aquí su forma corta; el
// nombre completo queda en el título del botón y en iPad y PC.
const CORTAS = Object.freeze({
  'Todos los proyectos': 'Todos',
  'Cronograma general': 'Cronograma',
  'Estado semanal': 'Semana',
  'Lecciones aprendidas': 'Lecciones',
  'Funciones por proyecto': 'Funciones',
  'Insumos y entregables': 'Entregables',
  // Modos de Carga (vistas por rol, 16 dic).
  'Esta semana': 'Semana',
  'Próximas semanas': 'Próximas',
  // Pestañas de Hoy en 390 px: «Cierre del día» perdía su última letra.
  'Cierre del día': 'Cierre',
});

export function etiquetaCorta(texto) {
  if (typeof texto !== 'string') return null;
  const corta = CORTAS[texto];
  return corta && corta !== texto ? corta : null;
}

// Hasta cuatro partes caben a lo ancho con su nombre; con más, la tira se
// desliza de lado y cada parte mide lo que su nombre.
export const MAXIMO_SEGMENTOS = 4;

// Cuatro partes iguales dejan unas 12 letras a cada una: con «Datos de
// indicadores» al lado de otras tres se leía «tos de indicador».
const LETRAS_POR_CUARTO = 12;
export function seDesliza(etiquetas) {
  if (etiquetas.length !== MAXIMO_SEGMENTOS) return etiquetas.length > MAXIMO_SEGMENTOS;
  return etiquetas.some((texto) => (etiquetaCorta(texto) ?? texto ?? '').length > LETRAS_POR_CUARTO);
}
