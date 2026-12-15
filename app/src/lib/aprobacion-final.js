// Aprobación final y pasos que esperan una aprobación (tanda 4, «Hecho a tu
// medida»). Nada lleva nombres fijos: quién aprueba se elige en cada proyecto.
//
// proyecto.aprobacionFinal: { aprobadorId?, aprobadorNombre?, alcance }
//   Si el proyecto lo lleva, quién da la aprobación final: una persona del
//   equipo (aprobadorId) o alguien sin cuenta (aprobadorNombre), cuya fecha
//   anota coordinación. `alcance`: 'cliente' (solo lo que va al cliente, por
//   defecto) o 'todos'.
// entregable.aprobacionFinal: { lleva?, en?, porId?, porNombre?, anotadaPor?, nota? }
//   `lleva` (true/false) manda sobre el alcance del proyecto; `en` es el día
//   en que se dio la aprobación final.
//
// actividad.esperaAprobacion: { entregableId }
//   Una macro o micro que no debería empezar sin que un entregable esté
//   aprobado (p. ej., campo espera al instrumento). Avisa «Falta aprobar …» y
//   se puede empezar igual confirmándolo: queda en `inicioSinAprobacion`
//   ({ entregableId, autorId, cuando }) quién confirmó y cuándo.
import { entregableNoAplica } from './domain.js';
import { conservarDesconocidos } from './campos-desconocidos.js';

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const lista = (valor) => (Array.isArray(valor) ? valor : []);
const dia = (valor) => (typeof valor === 'string' && ISO.test(valor) ? valor : null);
const texto = (valor, tope) => (typeof valor === 'string' ? valor.replace(/\s+/g, ' ').trim().slice(0, tope) : '');
const id = (valor) => (typeof valor === 'string' && valor ? valor : null);

export const ALCANCES_APROBACION = Object.freeze(['cliente', 'todos']);

export function normalizarConfigAprobacion(config) {
  if (!config || typeof config !== 'object') return null;
  const aprobadorId = id(config.aprobadorId);
  const aprobadorNombre = aprobadorId ? '' : texto(config.aprobadorNombre, 80);
  if (!aprobadorId && !aprobadorNombre) return null;
  const alcance = ALCANCES_APROBACION.includes(config.alcance) ? config.alcance : 'cliente';
  return conservarDesconocidos(config, ['aprobadorId', 'aprobadorNombre', 'alcance'], {
    ...(aprobadorId ? { aprobadorId } : { aprobadorNombre }),
    alcance,
  });
}

export function normalizarAprobacionEntregable(valor) {
  if (!valor || typeof valor !== 'object') return null;
  const en = dia(valor.en);
  const lleva = typeof valor.lleva === 'boolean' ? valor.lleva : null;
  const porId = en ? id(valor.porId) : null;
  const porNombre = en && !porId ? texto(valor.porNombre, 80) : '';
  const anotadaPor = en ? id(valor.anotadaPor) : null;
  const nota = en ? texto(valor.nota, 300) : '';
  if (lleva === null && !en) return null;
  return conservarDesconocidos(valor, ['lleva', 'en', 'porId', 'porNombre', 'anotadaPor', 'nota'], {
    ...(lleva !== null ? { lleva } : {}),
    ...(en ? { en } : {}),
    ...(porId ? { porId } : {}),
    ...(porNombre ? { porNombre } : {}),
    ...(anotadaPor ? { anotadaPor } : {}),
    ...(nota ? { nota } : {}),
  });
}

export const configAprobacion = (proyecto) => normalizarConfigAprobacion(proyecto?.aprobacionFinal);

// ¿Este entregable lleva aprobación final? Solo si el proyecto dice quién
// aprueba. La marca del entregable manda sobre el alcance del proyecto.
export function llevaAprobacionFinal(proyecto, entregable) {
  const config = configAprobacion(proyecto);
  if (!config || !entregable) return false;
  const marca = entregable.aprobacionFinal?.lleva;
  if (typeof marca === 'boolean') return marca;
  return config.alcance === 'todos' || entregable.clase === 'cliente';
}

export const aprobacionFinalDada = (entregable) => Boolean(dia(entregable?.aprobacionFinal?.en));

export const aprobacionFinalPendiente = (proyecto, entregable) => llevaAprobacionFinal(proyecto, entregable)
  && !aprobacionFinalDada(entregable) && !entregableNoAplica(entregable);

// ¿Está aprobado? Con aprobación final, cuando se dio; sin ella, cuando su
// estado es aprobado o entregado.
export function entregableAprobado(proyecto, entregable) {
  if (!entregable) return false;
  if (llevaAprobacionFinal(proyecto, entregable)) return aprobacionFinalDada(entregable);
  return entregable.estado === 'aprobado' || entregable.estado === 'entregado';
}

// Quién aprueba, dicho para leer.
export function quienAprueba(data, proyecto) {
  const config = configAprobacion(proyecto);
  if (!config) return null;
  if (config.aprobadorId) {
    const persona = lista(data?.responsables).find((r) => r.id === config.aprobadorId);
    return { id: config.aprobadorId, nombre: persona?.nombre ?? 'Persona retirada', conCuenta: true };
  }
  return { id: null, nombre: config.aprobadorNombre, conCuenta: false };
}

// El requisito de una macro o micro: qué entregable espera y si ya está.
export function requisitoDeActividad(data, actividad) {
  const entregableId = id(actividad?.esperaAprobacion?.entregableId);
  if (!entregableId) return null;
  const proyecto = lista(data?.proyectos).find((p) => p.id === actividad.proyectoId);
  const entregable = lista(proyecto?.entregables).find((e) => e.id === entregableId) ?? null;
  if (!entregable || entregableNoAplica(entregable)) return null;
  const aprobado = entregableAprobado(proyecto, entregable);
  const confirmacion = actividad.inicioSinAprobacion?.entregableId === entregableId ? actividad.inicioSinAprobacion : null;
  return {
    entregable,
    aprobado,
    confirmacion,
    // Pendiente: sin aprobar y nadie confirmó empezar igual.
    pendiente: !aprobado && !confirmacion,
    aviso: aprobado ? null : `Falta aprobar «${entregable.nombre}»`,
  };
}

// ¿Empezar (o terminar) esta actividad pide confirmar? Solo si aún no empezó.
export const pideConfirmarInicio = (data, actividad) => Boolean(actividad)
  && actividad.estado === 'pendiente' && Boolean(requisitoDeActividad(data, actividad)?.pendiente);
