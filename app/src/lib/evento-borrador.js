// Un evento mientras se escribe: lo que dice la frase, sobre lo que ya estaba
// elegido (el día que se miraba, la hora que se tocó). Lo que se escribe manda.
// Sin React: lo usan el renglón del Calendario y el formulario.
import { esFinDeSemana, feriadosSet } from './domain.js';
import { horaDeMinutos } from './calendario-mover.js';
import { leerTituloDeEvento } from './evento-escrito.js';
import { finPropuesto, primerDiaDeSerie } from './repeticion.js';

// El que todavía no se guarda: se dibuja con los demás, con el borde punteado.
export const ID_BORRADOR = '__borrador__';
export const esBorrador = (evento) => evento?.sourceKind === 'evento' && evento.sourceId === ID_BORRADOR;

// Solo lo que cambiaría algo del formulario; null si no hay nada que proponer.
export function propuestaDeTitulo(form, { hoy, ahora = null, data, responsables, proyectos, elecciones = null }) {
  const feriados = feriadosSet(data);
  const leido = leerTituloDeEvento(form.titulo, { hoy, ahora, responsables, proyectos, elecciones, esHabil: (iso) => !esFinDeSemana(iso) && !feriados.has(iso) });
  if (!leido) return null;
  const cambios = {};
  if (leido.fecha && leido.fecha !== form.fecha) cambios.fecha = leido.fecha;
  if (leido.horaInicio && (leido.horaInicio !== form.horaInicio || leido.horaFin !== form.horaFin)) Object.assign(cambios, { horaInicio: leido.horaInicio, horaFin: leido.horaFin });
  // "Taller 3 horas", sin decir a qué hora: dura eso desde la que está puesta.
  if (leido.duracion && !leido.todoElDia && form.horaInicio) {
    const [h, m] = form.horaInicio.split(':').map(Number);
    const horaFin = horaDeMinutos(Math.min(1425, h * 60 + m + leido.duracion));
    if (horaFin !== form.horaFin) cambios.horaFin = horaFin;
  }
  if (leido.todoElDia && form.horaInicio) Object.assign(cambios, { horaInicio: '', horaFin: '' });
  if (leido.recurrencia) {
    const serie = { recurrencia: leido.recurrencia, recurrenciaDias: leido.recurrenciaDias ?? [] };
    const fecha = primerDiaDeSerie({ ...serie, fecha: leido.fecha ?? form.fecha });
    if (fecha !== form.fecha) cambios.fecha = fecha;
    Object.assign(cambios, serie, { recurrenciaHasta: leido.recurrenciaHasta ?? finPropuesto(leido.recurrencia, fecha) });
    // "Visita del 11 al 13" va todo el día, salvo que se diga la hora.
    if (leido.recurrencia === 'diaria' && !leido.horaInicio) Object.assign(cambios, { horaInicio: '', horaFin: '' });
  }
  const nuevos = leido.responsableIds.filter((id) => !form.responsableIds.includes(id));
  if (nuevos.length) cambios.responsableIds = [...form.responsableIds, ...nuevos];
  if (leido.proyectoId && leido.proyectoId !== form.proyectoId) cambios.proyectoId = leido.proyectoId;
  // Aunque la fecha ya coincida, aceptar deja limpio el título.
  if (leido.titulo !== form.titulo.trim()) cambios.titulo = leido.titulo;
  return Object.keys(cambios).length || leido.noExiste || leido.marcas?.length ? { cambios, leido, nuevos } : null;
}

/**
 * Los campos del evento tal como quedaría si se guardara ahora.
 * `elegida`: el día que se tocó cuando la frase deja dos ("martes o jueves").
 */
export function camposEscritos({ texto, base, elegida = null, elecciones = {} }, contexto) {
  const propuesta = propuestaDeTitulo({ ...base, titulo: texto }, { ...contexto, elecciones });
  const cambios = { ...propuesta?.cambios };
  const opciones = propuesta?.leido.opciones ?? null;
  if (opciones?.includes(elegida)) cambios.fecha = elegida;
  const campos = { ...base, ...cambios, titulo: cambios.titulo ?? texto.trim() };
  return {
    campos: { ...campos, fecha: primerDiaDeSerie(campos) },
    opciones: opciones && !opciones.includes(elegida) ? opciones : null,
    noExiste: propuesta?.leido.noExiste ?? null,
    marcas: propuesta?.leido.marcas ?? [],
    dijo: { fecha: Boolean(propuesta?.leido.fecha), hora: Boolean(propuesta?.leido.horaInicio || propuesta?.leido.todoElDia) },
  };
}
