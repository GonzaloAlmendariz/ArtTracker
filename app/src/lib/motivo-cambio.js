// Cambiar la fecha de algo oficial (lo pactado con el cliente) pide el motivo,
// con sus opciones (dueño, 1 oct: «si cambio la fecha de un entregable a
// cliente … ha sido un acuerdo con el cliente o una actualización de las
// fechas pactadas en los proyectos flexibles»). Lo interno no lo pide: es
// manejo del equipo. El motivo queda en el historial como «<tipo>: <detalle>».
import { esOficial } from './cronograma-oficial.js';

export const TIPOS_DE_MOTIVO = ['Acuerdo con el cliente', 'Actualización de fechas pactadas'];

// ¿Mover las fechas de esto pide el motivo? Si es oficial, o si es una macro o
// micro que lleva una entrega oficial: moverla mueve esa fecha pactada con el
// cliente, aunque ella sea interna.
const llevaEntregaOficial = (proyecto, item, kind) => ['macro', 'micro'].includes(kind)
  && (proyecto?.entregables ?? []).some((entregable) => entregable[`${kind}Id`] === item.id
    && esOficial(entregable, { proyecto, kind: 'entregable' }));
export const pideMotivoCambio = (proyecto, item = null, kind = null) => Boolean(item)
  && (esOficial(item, { proyecto, kind }) || llevaEntregaOficial(proyecto, item, kind));

export function leerMotivo(valor = '') {
  const texto = String(valor ?? '');
  const tipo = TIPOS_DE_MOTIVO.find((opcion) => texto === opcion || texto.startsWith(`${opcion}:`)) ?? null;
  return { tipo, detalle: tipo ? texto.slice(tipo.length).replace(/^:\s*/, '') : texto };
}
export const componerMotivo = (tipo, detalle) => (tipo ? `${tipo}${detalle?.trim() ? `: ${detalle.trim()}` : ''}` : '');
// Para guardar hace falta elegir el tipo.
export const motivoValido = (valor) => Boolean(leerMotivo(valor).tipo);

// La fecha de un entregable vinculado es el fin de su actividad: moverla pide
// motivo si el entregable es oficial (va al cliente, importado) o si arrastra
// una macro o micro oficial, aunque el entregable sea interno.
export function pideMotivoFechaEntregable(data, proyecto, entregable) {
  if (!entregable) return false;
  if (esOficial(entregable, { proyecto, kind: 'entregable' })) return true;
  const micro = entregable.microId ? (data?.micros ?? []).find((item) => item.id === entregable.microId) : null;
  if (micro) return esOficial(micro, { proyecto, kind: 'micro' });
  const macro = entregable.macroId ? (data?.macros ?? []).find((item) => item.id === entregable.macroId) : null;
  return macro ? esOficial(macro, { proyecto, kind: 'macro' }) : false;
}
