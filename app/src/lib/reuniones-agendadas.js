// Reuniones agendadas: una reunión particular que se prepara antes de que
// suceda. Se guarda como un evento del calendario que además lleva
// `reunionParticular`: con quién es, qué entregable o compromiso trata y los
// puntos de agenda. Al abrirla, cada punto de agenda es una sección de la nota
// en vivo, así los comentarios quedan anotados por tema.
//
// Lectura pura, salvo los campos que se entregan a `addEvento`.
import { referenciaComoTexto } from './bitacora-format.js';
import { compromisosDeCartera } from './compromisos.js';
import { entregableCerrado, fechaDeEntrega, fmtCorto } from './domain.js';
import { proyectoOperativo } from './project-lifecycle.js';

export const LIMITE_PUNTOS = 15;
export const LIMITE_PUNTO = 140;

const lista = (valor) => (Array.isArray(valor) ? valor : []);
const unaLinea = (texto) => String(texto ?? '').replace(/\s+/g, ' ').trim();

// Los puntos escritos, sin vacíos, sin repetidos y con el largo permitido.
export function puntosLimpios(puntos) {
  const vistos = new Set();
  const salida = [];
  for (const punto of lista(puntos)) {
    const titulo = unaLinea(typeof punto === 'string' ? punto : punto?.titulo).slice(0, LIMITE_PUNTO);
    const clave = titulo.toLocaleLowerCase('es');
    if (!titulo || vistos.has(clave)) continue;
    vistos.add(clave);
    salida.push({ id: (typeof punto === 'object' && punto?.id) || `p${salida.length + 1}`, titulo });
    if (salida.length === LIMITE_PUNTOS) break;
  }
  return salida;
}

// Lo que la reunión puede tratar dentro de un proyecto: sus entregables aún no
// entregados y sus compromisos abiertos.
// `guardado`: el vínculo que ya tiene la reunión. Sigue entre las opciones aunque
// se haya cerrado; si no, guardar otro cambio de la reunión lo quitaría.
export function vinculosDeProyecto(data, proyectoId, guardado = null) {
  if (!proyectoId) return [];
  const proyecto = lista(data?.proyectos).find((item) => item.id === proyectoId);
  const entregables = lista(proyecto?.entregables)
    .filter((entregable) => !entregableCerrado(entregable))
    .map((entregable) => ({
      value: `entregable:${entregable.id}`,
      clase: 'entregable',
      id: entregable.id,
      label: entregable.nombre,
      detalle: fechaDeEntrega(entregable) ? `Entregable para el ${fmtCorto(entregable.fecha)}` : 'Entregable sin fecha',
    }));
  const compromisos = compromisosDeCartera(data, { soloAbiertos: true })
    .filter((compromiso) => compromiso.proyectoId === proyectoId)
    .map((compromiso) => ({
      value: compromiso.id,
      clase: 'compromiso',
      id: compromiso.id,
      entradaId: compromiso.entradaId,
      indice: compromiso.indice,
      label: compromiso.titulo,
      detalle: compromiso.fecha ? `Compromiso para el ${fmtCorto(compromiso.fecha)}` : 'Compromiso sin fecha',
    }));
  const opciones = [...entregables, ...compromisos];
  if (!guardado || opciones.some((opcion) => esVinculo(opcion, guardado))) return opciones;
  const nombre = guardado.clase === 'entregable' ? lista(proyecto?.entregables).find((item) => item.id === guardado.entregableId)?.nombre : null;
  return [...opciones, {
    value: `guardado:${guardado.entregableId ?? `${guardado.entradaId}:${guardado.indice}`}`,
    clase: guardado.clase,
    id: guardado.entregableId ?? null,
    ...(guardado.clase === 'compromiso' ? { entradaId: guardado.entradaId, indice: guardado.indice } : {}),
    label: nombre || guardado.etiqueta || 'Vínculo guardado',
    detalle: 'Ya no está pendiente',
  }];
}

// ¿Esta opción es el vínculo guardado en la reunión?
export const esVinculo = (opcion, guardado) => opcion.clase === guardado?.clase && (guardado.clase === 'entregable'
  ? opcion.id === guardado.entregableId
  : opcion.entradaId === guardado.entradaId && opcion.indice === guardado.indice);

// El vínculo guardado en el evento: lo mínimo para volver a encontrarlo y su
// nombre de ese momento, por si luego cambia o se cumple.
export function vinculoParaGuardar(opcion) {
  if (!opcion) return null;
  return opcion.clase === 'entregable'
    ? { clase: 'entregable', entregableId: opcion.id, etiqueta: opcion.label }
    : { clase: 'compromiso', entradaId: opcion.entradaId, indice: opcion.indice, etiqueta: opcion.label };
}

// Nombre vigente del vínculo: el entregable o el compromiso tal como están hoy.
export function etiquetaDeVinculo(data, evento) {
  const vinculo = evento?.reunionParticular?.vinculo;
  if (!vinculo) return '';
  if (vinculo.clase === 'entregable') {
    const proyecto = lista(data?.proyectos).find((item) => item.id === evento.proyectoId);
    const entregable = lista(proyecto?.entregables).find((item) => item.id === vinculo.entregableId);
    return entregable?.nombre ?? vinculo.etiqueta ?? '';
  }
  return vinculo.etiqueta ?? '';
}

// El texto del evento en el calendario: con quién y la agenda numerada.
export function descripcionDeAgenda({ contraparte = '', vinculo = null, agenda = [] }) {
  const partes = [];
  if (unaLinea(contraparte)) partes.push(`Con ${unaLinea(contraparte)}.`);
  if (vinculo?.etiqueta) partes.push(`Sobre ${vinculo.clase === 'entregable' ? 'el entregable' : 'el compromiso'}: ${vinculo.etiqueta}.`);
  if (agenda.length) partes.push(['Agenda:', ...agenda.map((punto, indice) => `${indice + 1}. ${punto.titulo}`)].join('\n'));
  return partes.join('\n\n');
}

export function camposReunionAgendada({
  titulo, contraparte = '', fecha, horaInicio = '', horaFin = '', proyectoId,
  responsableIds = [], enlace = '', ubicacion = '', agenda = [], vinculo = null, proyectoIds = [],
}) {
  const puntos = puntosLimpios(agenda);
  return {
    titulo: unaLinea(titulo).slice(0, 160),
    tipo: 'reunion',
    fecha,
    horaInicio,
    horaFin,
    proyectoId: proyectoId ?? null,
    responsableIds: lista(responsableIds),
    enlace: String(enlace ?? '').trim(),
    ubicacion: unaLinea(ubicacion),
    descripcion: descripcionDeAgenda({ contraparte, vinculo, agenda: puntos }),
    reunionParticular: {
      contraparte: unaLinea(contraparte).slice(0, 160),
      agenda: puntos,
      vinculo,
      reunionId: null,
      // Si se habla de varios proyectos, todos; `proyectoId` es el primero.
      ...(lista(proyectoIds).length > 1 ? { proyectoIds: [...new Set(proyectoIds)] } : {}),
    },
  };
}

// La reunión que se lleva a partir de lo agendado. Se anota con la fecha en que
// fue; si se abre antes de su día, con la de hoy.
export const idDeSesion = (evento) => `reu-${evento.id}`;
export const eventoDeSesion = (data, id) => lista(data?.eventos).find((e) => e.reunionParticular && (idDeSesion(e) === id || e.reunionParticular.reunionId === id)) ?? null;
export const proyectosDeAgendada = (evento) => (lista(evento?.reunionParticular?.proyectoIds).length ? evento.reunionParticular.proyectoIds : [evento?.proyectoId].filter(Boolean));
export const propuestaDeAgendada = (evento, hoy) => ({ titulo: evento.titulo, fecha: evento.fecha < hoy ? evento.fecha : hoy, proyectoIds: proyectosDeAgendada(evento) });
// Los puntos de la agenda que todavía no tienen nada escrito, como los que se
// conversan en la reunión semanal.
export const puntosDeAgenda = (evento, escrito = '') => lista(evento?.reunionParticular?.agenda)
  .filter((p) => !escrito.includes(p.titulo)).map((p) => ({ id: `agenda:${p.id}`, que: 'tema', texto: p.titulo }));

export const esReunionAgendada = (evento) => Boolean(evento?.reunionParticular);

// Las reuniones agendadas que todavía no se registran, de la más próxima a la
// más lejana. Las que ya pasaron sin registrar siguen aquí: su nota falta.
export function reunionesAgendadas(data) {
  const conNotas = new Set(lista(data?.bitacora).map((n) => n.reunionId).filter(Boolean));
  const proyectosVigentes = new Set(lista(data?.proyectos).filter(proyectoOperativo).map((proyecto) => proyecto.id));
  return lista(data?.eventos)
    .filter((evento) => esReunionAgendada(evento)
      && !evento.reunionParticular.reunionId && !conNotas.has(idDeSesion(evento))
      && evento.estado !== 'cancelado'
      && (!evento.proyectoId || proyectosVigentes.has(evento.proyectoId)))
    .sort((a, b) => `${a.fecha} ${a.horaInicio ?? ''}`.localeCompare(`${b.fecha} ${b.horaInicio ?? ''}`));
}

// La nota que se registra: a qué responde, con quién, y un apartado por cada
// punto de agenda con lo que se dijo. Los puntos sin comentarios no se
// escriben; lo que se habló fuera de la agenda va al final en «Otros temas».
export const TITULO_OTROS_TEMAS = 'Otros temas';
export function notaDeAgenda(evento, porPunto = {}, otros = '') {
  const reunion = evento?.reunionParticular;
  if (!reunion) return String(otros ?? '').trim();
  const cuerpo = [];
  for (const punto of lista(reunion.agenda)) {
    const texto = String(porPunto?.[punto.id] ?? '').trim();
    if (texto) cuerpo.push(`## ${punto.titulo}\n\n${texto}`);
  }
  const extra = String(otros ?? '').trim();
  if (extra) cuerpo.push(cuerpo.length ? `## ${TITULO_OTROS_TEMAS}\n\n${extra}` : extra);
  if (!cuerpo.length) return '';
  const contexto = [];
  const vinculo = reunion.vinculo;
  if (vinculo?.clase === 'entregable' && vinculo.entregableId) {
    contexto.push(`Sobre el entregable ${referenciaComoTexto('entregable', vinculo.entregableId, vinculo.etiqueta || 'entregable')}`);
  } else if (vinculo?.clase === 'compromiso' && vinculo.etiqueta) {
    contexto.push(`Sobre el compromiso: ${vinculo.etiqueta}`);
  }
  if (reunion.contraparte) contexto.push(`Con ${reunion.contraparte}`);
  return [...contexto, ...cuerpo].join('\n\n');
}

// Puntos de agenda que todavía no tienen comentarios.
export function puntosSinComentar(agenda, porPunto = {}) {
  return lista(agenda).filter((punto) => !String(porPunto?.[punto.id] ?? '').trim()).map((punto) => punto.id);
}
