// Hasta tres puntos para la agenda de una reunión, sacados de su proyecto: lo que
// vence antes de la siguiente, lo que se espera de alguien de fuera y los
// acuerdos abiertos (calendario-c10). Solo se proponen: se guardan al tocarlos.
// Sin React y sin el Calendario: recibe la reunión y los datos.
import { addDays, entregableCerrado, esDiaHabil, fechaDeEntrega, fechasDeEvento, feriadosSet, fmtCorto } from './domain.js';
import { compromisosDeCartera } from './compromisos.js';
import { deQuien, loQueEsperoDeOtros } from './esperas.js';
import { descripcionDeAgenda, LIMITE_PUNTO, LIMITE_PUNTOS, proyectosDeAgendada, puntosLimpios } from './reuniones-agendadas.js';

const TOPE = 3;
const lista = (valor) => (Array.isArray(valor) ? valor : []);
const clave = (texto) => String(texto ?? '').replace(/\s+/g, ' ').trim().toLocaleLowerCase('es');

// El detalle de un evento común, por renglones: es el campo "Propósito o agenda".
// Null si alguno no cabe como punto; ahí el texto se deja como está.
function puntosEscritos(evento) {
  if (evento.reunionParticular) return lista(evento.reunionParticular.agenda).map((p) => p.titulo);
  const renglones = String(evento.descripcion ?? '').split('\n').map((r) => r.replace(/^\s*(?:[-*•]|\d{1,2}[.)])\s+/, '').trim()).filter(Boolean);
  return renglones.length < LIMITE_PUNTOS && renglones.every((r) => r.length <= LIMITE_PUNTO) ? renglones : null;
}

// La agenda se llena en una reunión de un día, de un proyecto y sin su nota. La
// que se repite tiene una agenda por fecha, y esa se arma en Reuniones.
export const admitePuntos = (evento) => Boolean(evento) && (evento.tipo ?? 'reunion') === 'reunion' && evento.estado === 'pendiente'
  && (evento.recurrencia ?? 'ninguna') === 'ninguna' && !evento.origenComite && !evento.origenEntregable
  && !evento.reunionParticular?.reunionId && proyectosDeAgendada(evento).length > 0 && puntosEscritos(evento) !== null;

// La siguiente reunión del proyecto; sin otra programada, una semana después.
function siguienteReunion(data, evento, proyectoIds) {
  const fechas = lista(data?.eventos)
    .filter((e) => e.id !== evento.id && (e.tipo ?? 'reunion') === 'reunion' && e.estado === 'pendiente' && proyectoIds.includes(e.proyectoId))
    .flatMap((e) => fechasDeEvento(e)).filter((fecha) => fecha > evento.fecha).sort();
  return fechas[0] ?? addDays(evento.fecha, 7);
}

/** [{ id, texto, detalle }], uno de cada clase antes de repetir alguna. */
export function puntosPropuestos(data, evento, { hoy }) {
  if (!admitePuntos(evento) || evento.fecha < hoy) return [];
  // Desde el día de trabajo anterior: el lunes se prepara el viernes.
  const feriados = feriadosSet(data);
  let desde = addDays(evento.fecha, -1);
  while (!esDiaHabil(desde, feriados)) desde = addDays(desde, -1);
  if (hoy < desde) return [];

  const proyectoIds = proyectosDeAgendada(evento);
  const siguiente = siguienteReunion(data, evento, proyectoIds);
  const vencen = lista(data?.proyectos).filter((p) => proyectoIds.includes(p.id)).flatMap((p) => lista(p.entregables))
    .filter((e) => !entregableCerrado(e) && fechaDeEntrega(e) && e.fecha >= hoy && e.fecha <= siguiente)
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
    .map((e) => ({ id: `entregable:${e.id}`, texto: e.nombre, detalle: `Vence el ${fmtCorto(e.fecha)}` }));
  const esperan = loQueEsperoDeOtros(data, hoy).filter((x) => proyectoIds.includes(x.proyectoId))
    .map((x) => ({ id: x.id, texto: x.que || x.destraba, detalle: `Se espera${x.de ? ` ${deQuien(x)}` : ''}${x.desde ? ` desde el ${fmtCorto(x.desde)}` : ''}` }));
  const acuerdos = compromisosDeCartera(data, { soloAbiertos: true })
    .filter((c) => proyectoIds.includes(c.proyectoId) && c.estado !== 'en_espera')
    .sort((a, b) => (a.fecha ?? '9999').localeCompare(b.fecha ?? '9999'))
    .map((c) => ({ id: c.id, texto: c.titulo, detalle: c.fechaEntrada ? `Acuerdo del ${fmtCorto(c.fechaEntrada)}` : 'Acuerdo abierto' }));

  const vistos = new Set(puntosEscritos(evento).map(clave));
  const clases = [vencen, esperan, acuerdos].map((puntos) => puntos.filter((p) => {
    const suya = clave(p.texto).slice(0, LIMITE_PUNTO);
    if (!suya || vistos.has(suya)) return false;
    vistos.add(suya);
    return true;
  }));
  const salida = [];
  for (let vuelta = 0; salida.length < TOPE && clases.some((c) => c.length > vuelta); vuelta += 1) {
    for (const c of clases) if (c[vuelta] && salida.length < TOPE) salida.push(c[vuelta]);
  }
  return salida;
}

// Lo que cambia en el evento al agregar un punto: queda en la agenda, que es la
// que abre la nota de la reunión.
export function conPunto(evento, texto) {
  const previa = evento.reunionParticular ?? { contraparte: '', vinculo: null, reunionId: null };
  const agenda = puntosLimpios([...(evento.reunionParticular ? lista(previa.agenda) : puntosEscritos(evento) ?? []), { id: `p${Date.now().toString(36)}`, titulo: texto }]);
  return { descripcion: descripcionDeAgenda({ ...previa, agenda }), reunionParticular: { ...previa, agenda } };
}
