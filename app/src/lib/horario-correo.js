// A qué hora salen los correos al equipo (dueño, 22 dic: «enviarlo ahora no
// sería lo correcto; fuera del horario laboral se manda al día siguiente a las
// 8 am»). De 8:00 a. m. a 6:30 p. m. de un día de trabajo salen al momento; a
// otra hora, a las 8:00 a. m. del siguiente día de trabajo. No cuentan los días
// que el espacio no trabaja ni los feriados (los registrados y los nacionales).
import { feriadosSet } from './domain.js';
import { feriadosPeru } from './feriados-peru.js';
import { jornadaDelEspacio, trabajaEl } from './jornada.js';
import { diaEnLima, FUERA_DE_HORARIO, horaEnLima } from './momento-dia.js';
import { fechaLlana } from './novedades.js';
import { DIAS_LARGOS } from './selector-fecha.js';

export const HORA_CORREOS = '08:00';
const DIA = 86_400_000;

export const esFeriado = (data, iso) => feriadosSet(data).has(iso)
  || feriadosPeru(Number(iso.slice(0, 4))).some((f) => f.fecha === iso);
const seTrabaja = (data, iso) => trabajaEl(jornadaDelEspacio(data), iso) && !esFeriado(data, iso);

// El instante (ms) en que puede salir un correo pedido en `ahora`: el mismo si
// es hora de trabajo.
export const salidaDelCorreo = (data, ahora) => salidaEnHorario(data, ahora, HORA_CORREOS);

// Lo mismo con otra hora de inicio: los avisos del teléfono salen desde las 7:00.
export function salidaEnHorario(data, ahora, desde) {
  const hoy = diaEnLima(ahora);
  const hora = horaEnLima(ahora);
  const hoyTrabaja = seTrabaja(data, hoy);
  if (hoyTrabaja && hora >= desde && hora < FUERA_DE_HORARIO.desde) return ahora;
  const primera = Date.parse(`${hoy}T${desde}:00-05:00`);
  if (hoyTrabaja && hora < desde) return primera;
  for (let n = 1; n <= 31; n += 1) {
    if (seTrabaja(data, diaEnLima(primera + n * DIA))) return primera + n * DIA;
  }
  return primera + DIA; // un espacio sin ningún día de trabajo: al día siguiente
}

// «mañana a las 8:00 a. m.», «el lunes 28 de diciembre a las 8:00 a. m.».
export function cuandoSale(salida, ahora) {
  const dia = diaEnLima(salida);
  const cual = dia === diaEnLima(ahora) ? 'hoy'
    : dia === diaEnLima(ahora + DIA) ? 'mañana'
      : `el ${DIAS_LARGOS[new Date(`${dia}T12:00:00Z`).getUTCDay()]} ${fechaLlana(dia)}`;
  return `${cual} a las 8:00\u00a0a.\u00a0m.`; // con espacios que no se cortan al final del renglón
}
