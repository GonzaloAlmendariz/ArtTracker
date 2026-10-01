// Cronograma oficial e interno (dueño, 1 oct: «por un lado está el cronograma
// oficial del cual importamos, pero en esta app al ser un manejo del equipo
// vamos a hacer varios cambios a nivel de cosas internas… hay que diferenciar
// bien ello»). Oficial es lo pactado con el cliente: lo que vino de su
// cronograma importado, las entregas al cliente y lo que quedó en el plan
// aprobado (la línea base). Interno es lo que se agrega en ArtTracker después
// (las macros que nacen de acuerdos, sus avances). El dueño puede marcarlo a
// mano (`oficial: true|false`), y eso manda.
import { fmtCorto } from './domain.js';

const lista = (valor) => (Array.isArray(valor) ? valor : []);

const enPlanAprobado = (proyecto, kind, id) => Boolean(kind && id && lista(proyecto?.cronogramaBaseline?.items)
  .some((base) => base.kind === kind && base.id === id));

// `contexto` ({ proyecto, kind }) deja reconocer lo que está en el plan
// aprobado; sin él, solo cuenta lo importado, lo marcado y lo que va al cliente.
export function esOficial(item, { proyecto = null, kind = null } = {}) {
  if (typeof item?.oficial === 'boolean') return item.oficial;
  if (item?.importSource?.importId) return true;
  if (item?.clase === 'cliente') return true;
  return enPlanAprobado(proyecto, kind, item?.id);
}

// ¿El proyecto tiene un cronograma oficial? Lo tiene si se importó el del
// cliente, si hay un plan aprobado (línea base) o si algo se marcó a mano como
// oficial. Una entrega al cliente sola no basta: el plan cargado a mano sin
// aprobar sigue siendo el del equipo, y no hace falta marcar nada como interno.
export function tieneCronogramaOficial(data, proyectoId) {
  const proyecto = lista(data?.proyectos).find((item) => item.id === proyectoId);
  if (!proyecto) return false;
  if (lista(proyecto.cronogramaImportaciones).length || lista(proyecto.cronogramaBaseline?.items).length) return true;
  return [
    ...lista(data?.macros).filter((item) => item.proyectoId === proyectoId),
    ...lista(data?.micros).filter((item) => item.proyectoId === proyectoId),
    ...lista(proyecto.entregables),
  ].some((item) => item?.importSource?.importId || item?.oficial === true);
}

// ¿Se marca como interno? Solo en un proyecto con cronograma oficial.
export const esInternaEn = (data, proyecto, item, kind) => Boolean(proyecto)
  && tieneCronogramaOficial(data, proyecto.id) && !esOficial(item, { proyecto, kind });

// De dónde viene, dicho para el detalle: { oficial, titulo, detalle }.
export function origenDe(data, item, { proyecto = null, kind = null } = {}) {
  const oficial = esOficial(item, { proyecto, kind });
  if (typeof item?.oficial === 'boolean') {
    return { oficial, titulo: oficial ? 'Oficial' : 'Interna', detalle: oficial ? 'Marcada como parte del cronograma oficial' : 'Marcada como interna' };
  }
  if (item?.importSource?.importId) return { oficial, titulo: 'Oficial', detalle: 'Viene del cronograma del cliente' };
  if (item?.clase === 'cliente') return { oficial, titulo: 'Oficial', detalle: 'Entrega al cliente' };
  if (oficial) return { oficial, titulo: 'Oficial', detalle: 'Parte del plan aprobado' };
  const nota = item?.origen?.entradaId ? lista(data?.bitacora).find((entrada) => entrada.id === item.origen.entradaId) : null;
  if (nota) {
    const dondeSeDijo = nota.tipo === 'reunion' || nota.reunionId ? 'la reunión' : 'la nota';
    return { oficial, titulo: 'Interna', detalle: `Acordada en ${dondeSeDijo} del ${fmtCorto(nota.fecha)}` };
  }
  return { oficial, titulo: 'Interna', detalle: 'Agregada en ArtTracker' };
}
