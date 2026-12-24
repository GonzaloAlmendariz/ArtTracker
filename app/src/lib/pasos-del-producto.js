// Qué actividades del plan acompañan a un producto en su revisión (dueño,
// 21 dic: «la relación entre borrador, revisión, subsanación y envío final
// tiene que estar mejor definida»). Lectura pura; quien las mueve es
// avanzarPlanDelProducto (mutators.js) y devolverYAlargar (ronda-con-plazo.js).
//
// | Paso                      | Actividad                                   |
// | Enviar una versión        | borrador (o subsanación) → hecha            |
// | Retirar el envío          | vuelve a como estaba                        |
// | Empezar la revisión       | revisión → en curso                         |
// | Devolver                  | revisión → hecha; nacen subsanación y la    |
// |                           | revisión siguiente                          |
// | Dar visto bueno           | revisión y lo del equipo → hecho; el envío, |
// |                           | de coordinación → en curso                  |
// | Marcar entregado          | todo lo que quedaba hasta el envío → hecha  |
import { addDays, esFinDeSemana, rangoMicro, responsablesDeActividad, responsablesDeEntregable } from './domain.js';
import { tipoDeMicro } from './tipo-micro.js';

const lista = (valor) => (Array.isArray(valor) ? valor : []);
const claveDe = (micro) => `micro:${micro.id}`;

// Los pasos del producto, en orden, hasta la micro que lo lleva. Con
// dependencias manda la cadena: un «Avance» suelto en la misma macro es otro
// trabajo. Sin ellas, las micros de la macro por fecha, desde el producto
// anterior. Si el producto cuelga de su borrador, siguen las que van después.
export function pasosDelProducto(data, proyectoId, entregable) {
  const micros = lista(data?.micros).filter((mi) => mi.proyectoId === proyectoId);
  const propia = entregable?.microId ? micros.find((mi) => mi.id === entregable.microId) : null;
  if (!propia) return [];
  if (!propia.macroId) return [propia];
  const hermanas = micros
    .map((mi, i) => ({ mi, i }))
    .filter(({ mi }) => mi.macroId === propia.macroId)
    .sort((a, b) => String(a.mi.fecha ?? '').localeCompare(String(b.mi.fecha ?? '')) || a.i - b.i)
    .map(({ mi }) => mi);

  const porClave = new Map(hermanas.map((mi) => [claveDe(mi), mi]));
  const antes = [];
  const vistas = new Set([propia.id]);
  for (let previa = porClave.get(propia.predecesoraClave); previa && !vistas.has(previa.id); previa = porClave.get(previa.predecesoraClave)) {
    vistas.add(previa.id);
    antes.unshift(previa);
  }
  if (antes.length) return [...antes, propia];
  const despues = [];
  for (let sigue = hermanas.find((mi) => mi.predecesoraClave === claveDe(propia)); sigue && !vistas.has(sigue.id);) {
    vistas.add(sigue.id);
    despues.push(sigue);
    const clave = claveDe(sigue);
    sigue = hermanas.find((mi) => mi.predecesoraClave === clave);
  }
  if (despues.length) return [propia, ...despues];

  const deOtro = new Set(lista(lista(data?.proyectos).find((p) => p.id === proyectoId)?.entregables)
    .filter((e) => e.id !== entregable.id && e.microId).map((e) => e.microId));
  const indice = hermanas.indexOf(propia);
  let desde = indice;
  while (desde > 0 && !deOtro.has(hermanas[desde - 1].id)) desde -= 1;
  if (desde < indice) return hermanas.slice(desde, indice + 1);
  let hasta = indice + 1;
  while (hasta < hermanas.length && !deOtro.has(hermanas[hasta].id)) hasta += 1;
  return hermanas.slice(indice, hasta);
}

// El paso con que se entrega. Casi siempre es la micro que lleva el producto;
// si el producto cuelga de su borrador, es el último de los que siguen, cuando
// ese es un envío. null: el plan no tiene un paso de envío.
export function pasoDeEnvio(pasos, entregable) {
  const ultimo = pasos.at(-1) ?? null;
  if (!ultimo || ultimo.id === entregable?.microId) return ultimo;
  return ['envio', 'final'].includes(tipoDeMicro(ultimo.nombre)?.id) ? ultimo : null;
}

// Quién elabora: quien envió la última versión y, si no se sabe (llegó por
// correo) o no tiene actividades aquí, quienes están a cargo del producto.
export function elaboranProducto(entregable, pasos) {
  const envio = lista(entregable?.rondas).at(-1)?.enviadoPor ?? null;
  const esSuyo = (ids) => pasos.some((mi) => responsablesDeActividad(mi).some((id) => ids.includes(id)));
  return envio && esSuyo([envio]) ? [envio] : responsablesDeEntregable(entregable);
}

const abierta = (mi) => mi.estado !== 'hecha';
const esDe = (mi, ids) => responsablesDeActividad(mi).some((id) => ids.includes(id));

export const esDeQuienElabora = (mi, pasos, entregable) => esDe(mi, elaboranProducto(entregable, pasos));

// Lo que queda hecho al enviar: las actividades abiertas de quien elabora
// hasta la primera de otra persona. La micro que lleva el producto no: esa se
// cierra al entregarlo.
export function pasosEnviados(pasos, entregable) {
  const quienes = elaboranProducto(entregable, pasos);
  const hechas = [];
  for (const mi of pasos) {
    if (!abierta(mi) || mi.id === entregable.microId) continue;
    if (!esDe(mi, quienes)) break;
    hechas.push(mi);
  }
  return hechas;
}

// La actividad de la revisión en curso: la primera abierta que no es de quien
// elabora. null si el plan no tiene un paso de revisión.
export function pasoDeRevision(pasos, entregable) {
  const quienes = elaboranProducto(entregable, pasos);
  return pasos.find((mi) => abierta(mi) && mi.id !== entregable.microId && !esDe(mi, quienes)) ?? null;
}

// La última revisión que se cerró, para un visto bueno que no guardó qué pasos
// movió (los de antes del 24 dic). Un paso sin nadie a cargo cuenta solo si se
// llama revisión: podría ser del equipo.
export function ultimaRevisionHecha(pasos, entregable) {
  const quienes = elaboranProducto(entregable, pasos);
  return pasos.findLast((mi) => !abierta(mi) && mi.id !== entregable.microId && !esDe(mi, quienes)
    && (responsablesDeActividad(mi).length > 0 || /^revis/i.test(String(mi.nombre ?? '').trim()))) ?? null;
}

// «Revisión 2 de la base codificada» → «de la base codificada».
const temaDe = (nombre) => /^revisi[oó]n(?:\s+\d+)?\s+(del?\s.+)$/i.exec(String(nombre ?? '').trim())?.[1] ?? '';
const conTema = (nombre, tema) => (tema ? `${nombre} ${tema}` : nombre);
export const nombreSubsanacion = (revision, ronda) => conTema(ronda > 1 ? `Subsanación ${ronda}` : 'Subsanación', temaDe(revision?.nombre));
export const nombreRevision = (revision, ronda) => conTema(`Revisión ${ronda}`, temaDe(revision?.nombre));

// Las fechas de una micro que termina en `fin` y empieza, si cabe, en
// `desde`. Una micro dura de 1 a `max` días hábiles y no empieza en feriado.
export function fechasHasta(desde, fin, max = 4, feriados = new Set()) {
  let fecha = fin;
  let dias = 1;
  let contados = 1;
  for (let dia = addDays(fin, -1); dia >= desde && contados < max; dia = addDays(dia, -1)) {
    if (esFinDeSemana(dia)) continue;
    contados += 1;
    if (feriados.has(dia)) continue;
    fecha = dia;
    dias = contados;
  }
  // Un fin en sábado o domingo no se alcanza contando días hábiles.
  return rangoMicro({ fecha, dias }).fin === fin ? { fecha, dias } : { fecha: fin, dias: 1 };
}

// La misma micro, corrida para terminar en `fin` con los mismos días de trabajo.
// rangoMicro cuenta de lunes a viernes: si en medio cae un feriado, toma uno más.
export function microHasta(micro, fin, max = 4, feriados = new Set()) {
  const { inicio, fin: termina } = rangoMicro(micro);
  let faltan = 0;
  for (let dia = inicio; dia <= termina; dia = addDays(dia, 1)) if (!esFinDeSemana(dia) && !feriados.has(dia)) faltan += 1;
  let fecha = fin;
  let dias = 1;
  faltan -= 1;
  for (let dia = addDays(fin, -1), contados = 1; faltan > 0 && contados < max; dia = addDays(dia, -1)) {
    if (esFinDeSemana(dia)) continue;
    contados += 1;
    if (feriados.has(dia)) continue;
    fecha = dia;
    dias = contados;
    faltan -= 1;
  }
  return rangoMicro({ fecha, dias }).fin === fin ? { fecha, dias } : { fecha: fin, dias: 1 };
}
