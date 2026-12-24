// Qué mensajes del chat son para una persona (23 dic 2026, Gonzalo: sí a «Número
// rojo solo con lo dirigido a uno»): un directo, su nombre con @, una respuesta a
// un mensaje suyo, un recordatorio o un «/estado» de un proyecto que lleva. Lo
// demás se marca con un punto. Lo usan el servidor (la cuenta de cada
// conversación) y la app. Sin React.
import { personasNombradas, textoLegible } from './chat-piezas.js';
import { esEstado, proyectoDePregunta } from './chat-estado.js';
import { addDays, hoyISO, primerDiaHabil } from './domain.js';

const lista = (v) => (Array.isArray(v) ? v : []);

// `respondeAMio`: si el mensaje citado lo escribió esa persona. `aCargo`: los
// proyectos que lleva. Un nombre escrito sin @ no cuenta: puede solo mencionarla.
export function esParaMi(mensaje, { personaId = null, respondeAMio = false, aCargo = [] } = {}) {
  if (!mensaje || mensaje.borradoEn) return false;
  if (respondeAMio) return true;
  // Un aviso del trabajo nombra a quien hizo algo, no le habla a nadie.
  if (mensaje.aviso || !personaId) return false;
  if (String(mensaje.canal ?? '').startsWith('d:')) return true;
  if (lista(mensaje.recordatorio?.para).includes(personaId)) return true;
  if (esEstado(mensaje.texto)) return lista(aCargo).includes(proyectoDePregunta(mensaje.texto, { canal: mensaje.canal }));
  return personasNombradas(mensaje.texto).includes(personaId);
}

// Un recordatorio leído sigue contando hasta que la persona confirma, se envía lo
// recordado o pasa su fecha. Sin fecha, solo mientras no se lee.
export function esperaConfirmacion(recordatorio, personaId, dia) {
  if (!personaId || !lista(recordatorio?.para).includes(personaId) || recordatorio.confirmaron?.[personaId]) return false;
  return lista(recordatorio.items).some((i) => i.personaId === personaId && !i.enviada && i.fecha && i.fecha >= dia);
}

// Hasta qué fecha se mira un día hábil antes: el viernes entra lo del lunes.
export const hastaElSiguienteHabil = (dia, feriados) => primerDiaHabil(addDays(dia, 1), feriados);

// A quién le falta confirmar un recordatorio que vence hoy o el siguiente día
// hábil. El día en que se envía no se pregunta: recién salió. Es para quien lo
// mandó, que decide si vuelve a avisar.
export function faltanConfirmar(mensaje, { dia, hasta } = {}) {
  const { recordatorio, en, autorId = null } = mensaje ?? {};
  if (!recordatorio || !en || hoyISO(new Date(en)) >= dia) return [];
  return lista(recordatorio.para).filter((id) => id !== autorId && !recordatorio.confirmaron?.[id]
    && lista(recordatorio.items).some((i) => i.personaId === id && !i.enviada && i.fecha && i.fecha >= dia && i.fecha <= hasta));
}
// Se vuelve a avisar una vez por día.
export const yaReavisado = (recordatorio, dia) => Boolean(recordatorio?.reavisadoEn) && hoyISO(new Date(recordatorio.reavisadoEn)) >= dia;

// «Falta confirmar: Ana»; de dos en adelante, cuántas: los nombres no caben en la lista.
export const textoDeFaltan = (nombres) => (nombres.length > 1 ? `${nombres.length} sin confirmar` : `Falta confirmar: ${nombres[0]}`);

// La vista previa de un mensaje que empieza con el nombre de quien lee va sin
// ese nombre: «Hugo, ¿puedes…» se lee «¿Puedes…».
export function sinMiNombre(texto, personaId) {
  const cadena = String(texto ?? '');
  const inicio = cadena.match(/^\s*@\[[^\]\n]*\]\(persona:([^)\n]*)\)\s*[,:.]?\s*/);
  if (!personaId || inicio?.[1] !== personaId) return textoLegible(cadena);
  const resto = textoLegible(cadena.slice(inicio[0].length));
  return resto ? resto.replace(/\p{L}/u, (l) => l.toUpperCase()) : textoLegible(cadena);
}

export const totalParaMi = (canales) => lista(canales).reduce((n, c) => n + (Number(c?.paraMi) || 0), 0);
