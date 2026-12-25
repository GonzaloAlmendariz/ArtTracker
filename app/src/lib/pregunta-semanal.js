// Pregunta semanal por proyecto (versión 2, tanda 12): una vez por semana, el
// día y la hora que coordinación configura en Ajustes del espacio (de partida,
// el jueves a las 15:00), la app pregunta a cada persona cómo va su parte en
// cada proyecto en marcha en que participa. Tres respuestas (bien, con dudas,
// trabada) y una línea. Las respuestas llegan juntas al Estado semanal, listas
// para la reunión de estatus.
//
// La pregunta no escribe a nadie: aparece en Tu espacio y en la bandeja de
// Novedades (la app no envía correos, decisión C9). Si el día elegido no es
// laborable (feriado o fuera de la jornada del espacio), sale el día laborable
// anterior de esa semana. Queda abierta hasta la reunión de estatus siguiente.
//
// Guardado: data.respuestasSemana = [{ semana, proyectoId, personaId, estado,
// nota, en }], una por semana, proyecto y persona (responder de nuevo la
// reemplaza). `semana` es el lunes de la semana de la pregunta (AAAA-MM-DD).
//
// Lógica pura: corre igual en la app y en el servidor.
import { addDays, feriadosSet, responsablesDeActividad, responsablesDeEntregable } from './domain.js';
import { proximaReunionDe } from './dia-de-reunion.js';
import { leerEspacio } from './espacio.js';
import { participaEn } from './operaciones/equipo.js';
import { cicloDe } from './revision.js';
import { miDia, proyectosEnMarcha } from './que-te-toca.js';
import { diaEnZona, ZONA_NEGOCIO } from './operaciones/reloj.js';

const lista = (v) => (Array.isArray(v) ? v : []);
const ISO = /^\d{4}-\d{2}-\d{2}$/;

export const RESPUESTAS_SEMANA = Object.freeze(['bien', 'dudas', 'trabada']);
export const RESPUESTA_SEMANA_LABEL = Object.freeze({ bien: 'Bien', dudas: 'Con dudas', trabada: 'Trabada' });
export const MAX_NOTA_SEMANA = 280;
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

const diaDe = (iso) => new Date(`${iso}T12:00:00Z`).getUTCDay();
const horaCorta = (hora) => String(hora ?? '').replace(/^0(\d)/, '$1');

// El instante en Lima, como día y hora: { dia: 'AAAA-MM-DD', hora: 'HH:MM' }.
export function momentoLima(ahora = new Date(), zona = ZONA_NEGOCIO) {
  const instante = ahora instanceof Date ? ahora : new Date(ahora);
  const partes = new Intl.DateTimeFormat('en-GB', { timeZone: zona, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(instante);
  const valor = (tipo) => partes.find((p) => p.type === tipo)?.value ?? '00';
  return { dia: diaEnZona(instante, zona), hora: `${valor('hour')}:${valor('minute')}` };
}
// Una reunión sin hora vale todo el día.
const FIN_DEL_DIA = '23:59';
const clave = ({ dia, hora }) => `${dia}T${hora}`;

// Lunes de la semana de un día.
export function semanaDe(iso) {
  return addDays(iso, -((diaDe(iso) + 6) % 7));
}

export const ajustesPreguntaSemanal = (data) => leerEspacio(data).preguntaSemanal;

// ¿Se trabaja ese día en el espacio? Días de la jornada y sin feriado.
function laborable(data, iso, feriados) {
  return leerEspacio(data).jornada.dias.includes(diaDe(iso)) && !feriados.has(iso);
}

// Cuándo sale la pregunta de una semana: el día configurado o, si no es
// laborable, el laborable anterior dentro de la misma semana (si no hay, el
// siguiente). Devuelve { dia, hora }.
export function salidaDeLaSemana(data, semana) {
  const { dia, hora } = ajustesPreguntaSemanal(data);
  const feriados = feriadosSet(data);
  const elegido = addDays(semana, (dia + 6) % 7);
  if (laborable(data, elegido, feriados)) return { dia: elegido, hora };
  for (let i = 1; i <= 6; i += 1) {
    const antes = addDays(elegido, -i);
    if (antes < semana) break;
    if (laborable(data, antes, feriados)) return { dia: antes, hora };
  }
  for (let i = 1; i <= 6; i += 1) {
    const despues = addDays(elegido, i);
    if (despues > addDays(semana, 6)) break;
    if (laborable(data, despues, feriados)) return { dia: despues, hora };
  }
  return { dia: elegido, hora };
}

// La reunión de estatus que sigue a un momento (estricto: la misma hora ya
// cuenta como pasada).
export function reunionDespuesDe(data, momento) {
  const { fecha, hora } = proximaReunionDe(data, momento.dia, { vale: (r) => r.fecha > momento.dia || (r.hora ?? FIN_DEL_DIA) > momento.hora });
  return { dia: fecha, hora: hora ?? FIN_DEL_DIA };
}

// La pregunta que corre ahora, si hay: la de esta semana desde que sale, o la
// de la semana pasada mientras no llegue su reunión de estatus.
// { semana, sale, cierra, abierta }.
export function preguntaVigente(data, ahora = new Date()) {
  const ajustes = ajustesPreguntaSemanal(data);
  if (!ajustes.activa) return null;
  const ya = momentoLima(ahora);
  for (const semana of [semanaDe(ya.dia), addDays(semanaDe(ya.dia), -7)]) {
    const sale = salidaDeLaSemana(data, semana);
    const cierra = reunionDespuesDe(data, sale);
    if (clave(sale) <= clave(ya) && clave(ya) < clave(cierra)) return { semana, sale, cierra, abierta: true };
  }
  return null;
}

// La próxima vez que sale la pregunta (para decirlo en pantalla).
export function proximaSalida(data, ahora = new Date()) {
  const ya = momentoLima(ahora);
  for (const semana of [semanaDe(ya.dia), addDays(semanaDe(ya.dia), 7)]) {
    const sale = salidaDeLaSemana(data, semana);
    if (clave(sale) > clave(ya)) return { semana, ...sale };
  }
  return null;
}

// «el jueves 18 de diciembre a las 15:00» → aquí sin mes: «el jueves 18 a las 15:00».
export function textoSalida({ dia, hora }) {
  return `el ${DIAS[diaDe(dia)]} ${Number(dia.slice(8))} a las ${horaCorta(hora)}`;
}

// A quiénes se pregunta en un proyecto: personas activas que participan en
// él, sin la persona de coordinación (su perfil).
export function preguntadosEn(data, proyecto) {
  const coordinacion = data?.ajustes?.miResponsableId ?? null;
  return lista(data?.responsables)
    .filter((r) => r?.id && r.estado !== 'retirado' && r.id !== coordinacion && participaEn(data, proyecto, r.id));
}

// Los proyectos en que se le pregunta a una persona.
export function proyectosDePregunta(data, personaId) {
  if (!personaId || personaId === data?.ajustes?.miResponsableId) return [];
  return proyectosEnMarcha(data).filter((p) => participaEn(data, p, personaId));
}

export const respuestasSemana = (data) => lista(data?.respuestasSemana)
  .filter((r) => r && ISO.test(r.semana ?? '') && r.proyectoId && r.personaId && RESPUESTAS_SEMANA.includes(r.estado));

export function respuestaDe(data, semana, proyectoId, personaId) {
  return respuestasSemana(data).find((r) => r.semana === semana && r.proyectoId === proyectoId && r.personaId === personaId) ?? null;
}

// Lo que ve una persona en Tu espacio: la pregunta vigente con sus proyectos
// y lo que ya respondió, o cuándo sale la próxima.
const enMinuscula = (t) => t.charAt(0).toLowerCase() + t.slice(1);
const queEspera = (x) => `${x.nombre}, ${/^en espera/i.test(x.texto) ? '' : 'en espera '}${enMinuscula(x.texto)}`;
export function preguntaParaPersona(data, personaId, ahora = new Date()) {
  if (!ajustesPreguntaSemanal(data).activa) return null;
  const proyectos = proyectosDePregunta(data, personaId);
  if (!proyectos.length) return null;
  const vigente = preguntaVigente(data, ahora);
  if (!vigente) return { abierta: false, proxima: proximaSalida(data, ahora), proyectos: [] };
  const hoy = momentoLima(ahora).dia;
  const trabajo = trabajoDeLaSemana(data, personaId, hoy, vigente.semana);
  // Con algo en espera de otra persona, «Trabada» llega propuesta.
  const trabada = new Map([...miDia(data, personaId, hoy).grupos.espera].reverse()
    .map((x) => {
      const porque = queEspera(x);
      return [x.proyectoId, { estado: 'trabada', nota: porque.slice(0, MAX_NOTA_SEMANA), porque }];
    }));
  return {
    ...vigente,
    proyectos: proyectos.map((p) => ({
      id: p.id, nombre: p.nombre, codigo: p.codigo ?? '', color: p.color ?? '', icono: p.icono ?? null,
      respuesta: respuestaDe(data, vigente.semana, p.id, personaId),
      // En qué trabajó esa semana: con nada, el proyecto va al final, plegado.
      actividades: trabajo.get(p.id) ?? [],
      propuesta: trabada.get(p.id) ?? null,
      motivos: motivosDe(data, personaId, p.id, { hoy, desde: vigente.semana }),
    })).sort((x, y) => Number(!x.actividades.length) - Number(!y.actividades.length)),
  };
}

// Hasta tres motivos que la app ya conoce, para no escribirlos otra vez (S6, 25
// dic): lo que espera, lo que reportó "En espera", lo suyo devuelto con
// observaciones y lo que ya venció. Solo lo de esa persona en ese proyecto.
const MAX_MOTIVOS = 3;
function motivosDe(data, personaId, proyectoId, { hoy, desde }) {
  const { grupos } = miDia(data, personaId, hoy);
  const suyas = (items, decir) => items.filter((x) => x.proyectoId === proyectoId && x.texto).map(decir);
  const reportadas = lista(data?.reportesDia)
    .filter((r) => r.responsableId === personaId && r.fecha >= desde && r.fecha <= hoy)
    .sort((a, b) => b.fecha.localeCompare(a.fecha))
    .flatMap((r) => lista(r.tareas)).filter((t) => t.proyectoId === proyectoId && t.avance === 'trabada' && t.nota?.trim())
    .map((t) => t.nota.replace(/\s+/g, ' ').trim());
  const devueltos = lista(lista(data?.proyectos).find((p) => p.id === proyectoId)?.entregables)
    .filter((e) => responsablesDeEntregable(e).includes(personaId) && cicloDe(e).fase === 'comentarios')
    .map((e) => `${e.nombre}, con observaciones por corregir`);
  return [...new Set([...suyas(grupos.espera, queEspera), ...reportadas, ...devueltos, ...suyas(grupos.atrasado, (x) => `${x.nombre}, ${enMinuscula(x.texto)}`).filter((t) => !devueltos.some((d) => d.split(', con')[0] === t.split(', ')[0]))])]
    .slice(0, MAX_MOTIVOS).map((t) => t.slice(0, MAX_NOTA_SEMANA));
}

// Lo de la persona en la semana, por proyecto: lo abierto hasta el viernes y lo
// que se cerró en esos días (el lunes, la pregunta sigue siendo de la semana
// que terminó). Map proyectoId → nombres.
function trabajoDeLaSemana(data, personaId, hoy, lunes) {
  const salida = new Map();
  const sumar = (proyectoId, nombre) => {
    const suyas = salida.get(proyectoId) ?? [];
    if (!suyas.includes(nombre)) salida.set(proyectoId, [...suyas, nombre]);
  };
  // «Borrador» o «Revisión» se repiten: de un paso se nombra su macro.
  const macros = new Map(lista(data?.macros).map((m) => [m.id, m.nombre]));
  const { grupos, avisadas } = miDia(data, personaId, hoy);
  const estaSemana = grupos.semana.filter((x) => x.orden <= addDays(lunes, 6));
  for (const x of [...grupos.atrasado, ...grupos.hoy, ...grupos.curso, ...grupos.espera, ...avisadas, ...estaSemana]) sumar(x.proyectoId, x.detalle ?? x.nombre);
  for (const a of [...lista(data?.macros), ...lista(data?.micros)]) {
    const en = a.realizacion?.confirmadoEn;
    if (a.estado === 'hecha' && en && responsablesDeActividad(a).includes(personaId) && diaEnZona(new Date(en)) >= lunes) sumar(a.proyectoId, macros.get(a.macroId) ?? a.nombre);
  }
  return salida;
}

// Productor: guarda (o reemplaza) la respuesta de una persona.
export const guardarRespuestaSemana = ({ semana, proyectoId, personaId, estado, nota = '', en }) => (data) => {
  const resto = lista(data?.respuestasSemana)
    .filter((r) => !(r?.semana === semana && r?.proyectoId === proyectoId && r?.personaId === personaId));
  const limpia = String(nota ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_NOTA_SEMANA);
  return {
    ...data,
    respuestasSemana: [...resto, { id: `${semana}|${proyectoId}|${personaId}`, semana, proyectoId, personaId, estado, ...(limpia ? { nota: limpia } : {}), en }],
  };
};

// La semana cuyas respuestas van a una reunión: la última pregunta que salió
// antes de ella.
export function semanaParaReunion(data, reunion) {
  const momento = { dia: reunion.fecha ?? reunion.dia, hora: reunion.hora ?? FIN_DEL_DIA };
  for (const semana of [semanaDe(momento.dia), addDays(semanaDe(momento.dia), -7)]) {
    const sale = salidaDeLaSemana(data, semana);
    if (clave(sale) < clave(momento)) return { semana, sale };
  }
  return null;
}

// Para el Estado semanal: por proyecto, quién respondió y quién falta. Si la
// pregunta para esa reunión aún no sale, `sale` dice cuándo y `salio` es false.
// `ahora`: un instante o { dia, hora } de Lima.
export function respuestasParaReunion(data, reunion, ahora = new Date()) {
  if (!ajustesPreguntaSemanal(data).activa) return null;
  const objetivo = semanaParaReunion(data, reunion);
  if (!objetivo) return null;
  const ya = ahora?.dia && ahora?.hora ? ahora : momentoLima(ahora);
  const salio = clave(objetivo.sale) <= clave(ya);
  const nombres = new Map(lista(data?.responsables).map((r) => [r.id, r.nombre]));
  const porProyecto = new Map();
  for (const p of proyectosEnMarcha(data)) {
    const preguntados = preguntadosEn(data, p);
    if (!preguntados.length) continue;
    const respuestas = preguntados
      .map((persona) => respuestaDe(data, objetivo.semana, p.id, persona.id))
      .filter(Boolean)
      .map((r) => ({ ...r, nombre: nombres.get(r.personaId) ?? 'Alguien del equipo' }));
    const respondieron = new Set(respuestas.map((r) => r.personaId));
    porProyecto.set(p.id, {
      respuestas: respuestas.sort((a, b) => RESPUESTAS_SEMANA.indexOf(b.estado) - RESPUESTAS_SEMANA.indexOf(a.estado)),
      faltan: preguntados.filter((persona) => !respondieron.has(persona.id)).map((persona) => persona.nombre),
      faltanIds: preguntados.filter((persona) => !respondieron.has(persona.id)).map((persona) => persona.id),
    });
  }
  return { semana: objetivo.semana, sale: objetivo.sale, salio, porProyecto };
}

// Cuántas semanas seguidas lleva una persona con dudas o trabada en un proyecto,
// contando la de esa respuesta. No dice que sea por lo mismo.
export function semanasConAviso(data, { semana, proyectoId, personaId }) {
  let n = 0;
  for (let lunes = semana; ['dudas', 'trabada'].includes(respuestaDe(data, lunes, proyectoId, personaId)?.estado); lunes = addDays(lunes, -7)) n += 1;
  return n;
}
const ORDINALES = ['', 'Primera', 'Segunda', 'Tercera', 'Cuarta', 'Quinta', 'Sexta', 'Séptima', 'Octava', 'Novena', 'Décima'];
export const textoSemanasSeguidas = (n) => (n < 2 ? null : ORDINALES[n] ? `${ORDINALES[n]} semana` : `${n} semanas seguidas`);

export function textoRespuesta(r) {
  return `${r.nombre}: ${RESPUESTA_SEMANA_LABEL[r.estado]}${r.nota ? `. ${r.nota}` : ''}`;
}
