// Cambiar la fecha de algo oficial (lo pactado con el cliente) pide el motivo,
// con sus opciones (dueño, 1 oct: «si cambio la fecha de un entregable a
// cliente … ha sido un acuerdo con el cliente o una actualización de las
// fechas pactadas en los proyectos flexibles»). Lo interno no lo pide: es
// manejo del equipo. El motivo queda en el historial como «<tipo>: <detalle>».
import { esOficial } from './cronograma-oficial.js';

export const TIPOS_DE_MOTIVO = ['Acuerdo con el cliente', 'Actualización de fechas pactadas'];

// ¿Mover las fechas de esto pide el motivo? Solo si es oficial.
export const pideMotivoCambio = (proyecto, item = null, kind = null) => Boolean(item)
  && esOficial(item, { proyecto, kind });

export function leerMotivo(valor = '') {
  const texto = String(valor ?? '');
  const tipo = TIPOS_DE_MOTIVO.find((opcion) => texto === opcion || texto.startsWith(`${opcion}:`)) ?? null;
  return { tipo, detalle: tipo ? texto.slice(tipo.length).replace(/^:\s*/, '') : texto };
}
export const componerMotivo = (tipo, detalle) => (tipo ? `${tipo}${detalle?.trim() ? `: ${detalle.trim()}` : ''}` : '');
// Para guardar hace falta elegir el tipo.
export const motivoValido = (valor) => Boolean(leerMotivo(valor).tipo);
