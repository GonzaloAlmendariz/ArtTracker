// «Mañana subo la base», leído otro día, no dice qué día era (23 dic 2026): junto
// a la palabra va su fecha en gris. El mensaje guardado no cambia. Solo con «hoy»,
// «mañana» y «pasado mañana» sueltos: «en la mañana» habla de la hora y «el
// viernes» puede ser el pasado o el que viene. Sin React.
import { addDays, fmtCorto, hoyISO } from './domain.js';

const DICHO = /(?<![\p{L}\p{N}])(pasado\s+mañana|mañana|hoy)(?![\p{L}\p{N}])/giu;
// Antes de «mañana»: la mañana, esta mañana, buena mañana.
const DE_LA_HORA = /(?:^|[^\p{L}])(?:las?|una?|esta|cada|toda|media|misma|buena|primera|ayer|de)\s+$/iu;
// Después: «hoy en día», o ya trae su fecha («mañana 22 dic», «mañana (22 dic)»).
const YA_DICHO = /^\s*(?:en\s+día|\(?\d)/iu;

const horaEnLima = (iso) => Number(new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone: 'America/Lima' }).format(new Date(iso)));

// Tramos del texto: { texto } y { fecha } para dibujar en gris.
export function conDiasDichos(texto, en, hoy) {
  const cadena = String(texto ?? '');
  const fecha = new Date(en ?? '');
  if (Number.isNaN(fecha.getTime())) return [{ texto: cadena }];
  const dia = hoyISO(fecha);
  // De madrugada, «mañana» puede ser el día que empieza o el siguiente.
  if (dia === hoy || horaEnLima(fecha) < 6) return [{ texto: cadena }];
  const tramos = [];
  let desde = 0;
  for (const m of cadena.matchAll(DICHO)) {
    const palabra = m[1].toLowerCase();
    const fin = m.index + m[0].length;
    if (YA_DICHO.test(cadena.slice(fin)) || (palabra === 'mañana' && DE_LA_HORA.test(cadena.slice(0, m.index)))) continue;
    tramos.push({ texto: cadena.slice(desde, fin) }, { fecha: fmtCorto(addDays(dia, palabra === 'hoy' ? 0 : palabra === 'mañana' ? 1 : 2)) });
    desde = fin;
  }
  tramos.push({ texto: cadena.slice(desde) });
  return tramos.filter((t) => t.fecha || t.texto);
}
