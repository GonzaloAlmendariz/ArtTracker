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

// Enlace al correo donde se acordó (tanda 4): los cambios al cronograma
// oficial se pactan por correo, así que el campo del motivo pide también el
// enlace, opcional. Viaja en el mismo texto, en su propia línea, para que
// cada formulario que ya guarda el motivo lo lleve sin cambios; al anotarse en
// el historial se separa en `motivo` y `enlace` (partirMotivo).
const ENLACE = /^https?:\/\/[^\s<>"]{3,}$/i;
export const enlaceValido = (valor) => typeof valor === 'string' && valor.length <= 600 && ENLACE.test(valor.trim());

export function leerMotivo(valor = '') {
  const [linea = '', ...resto] = String(valor ?? '').split('\n');
  const enlace = resto.join('').trim();
  const tipo = TIPOS_DE_MOTIVO.find((opcion) => linea === opcion || linea.startsWith(`${opcion}:`)) ?? null;
  return { tipo, detalle: tipo ? linea.slice(tipo.length).replace(/^:\s*/, '') : linea, enlace };
}
export const componerMotivo = (tipo, detalle, enlace = '') => {
  const base = tipo ? `${tipo}${detalle?.trim() ? `: ${detalle.trim()}` : ''}` : '';
  const url = typeof enlace === 'string' ? enlace.trim() : '';
  return base && url ? `${base}\n${url}` : base;
};
// Para guardar hace falta elegir el tipo; si se pegó un enlace, que sea uno.
export const motivoValido = (valor) => {
  const { tipo, enlace } = leerMotivo(valor);
  return Boolean(tipo) && (!enlace || enlaceValido(enlace));
};
// Lo guardado antes del 22 dic citaba con «»: en pantalla se lee con comillas
// rectas.
export const conComillasRectas = (texto) => String(texto ?? '').replace(/[«»]/g, '"');
// Lo que guarda el historial: el motivo en una línea y el enlace aparte, solo
// si es una dirección web. Acepta también un enlace dado por separado.
export function partirMotivo(valor, enlaceAparte = '') {
  const [linea = '', ...resto] = String(valor ?? '').split('\n');
  const candidato = (typeof enlaceAparte === 'string' && enlaceAparte.trim()) || resto.join('').trim();
  return {
    motivo: linea.trim().slice(0, 200),
    enlace: enlaceValido(candidato) ? candidato.trim() : '',
  };
}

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
