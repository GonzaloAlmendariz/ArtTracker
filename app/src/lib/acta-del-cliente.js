// El acta que se manda al cliente (R37, 25 dic): solo decisiones, lo que se
// espera de él y las próximas entregas. Nunca el texto de la nota, a quién del
// equipo le toca ni nombres de actividades internas. Se revisa, se copia y se
// envía aparte; cada acta es de un solo proyecto, así no se mezclan clientes.
import { textoPlano } from './bitacora-format.js';
import { entregableCerrado } from './domain.js';
import { loQueEsperoDeOtros } from './esperas.js';
import { proyectosConCliente } from './frentes.js';
import { conDia, deIso } from './notas-plan/dias.js';
import { nor } from './notas-plan/palabras.js';
import { decisionesDeNota } from './notas-plan/reunion.js';

const lista = (v) => (Array.isArray(v) ? v : []);
const ENTREGAS = 5;

// Los proyectos de la reunión que tienen cliente.
export const proyectosDelActa = (data, sesion) => proyectosConCliente(lista(data?.proyectos)).filter((p) => lista(sesion?.proyectoIds).includes(p.id));

const nombraAlEquipo = (data) => {
  const nombres = lista(data?.responsables).flatMap((r) => nor(r.nombre ?? '').split(/\s+/).slice(0, 1)).filter((n) => n.length > 2);
  return (texto) => { const dicho = nor(texto).split(/[^a-zñ]+/); return nombres.some((n) => dicho.includes(n)); };
};

// [{ clave, titulo, items: [{ id, texto, fecha, de }] }], sin las vacías. `de` se
// muestra al revisar y no se copia.
export function actaDelCliente(data, sesion, proyectoId, { hoy }) {
  const proyecto = lista(data?.proyectos).find((p) => p.id === proyectoId);
  if (!proyecto || !sesion) return [];
  const delEquipo = nombraAlEquipo(data);
  const acuerdos = [...new Set(lista(sesion.notas).filter((n) => n.proyectoId === proyectoId).flatMap(decisionesDeNota).map((t) => textoPlano(t, { unaLinea: true }).trim()))]
    .filter((t) => t && !delEquipo(t)).map((texto) => ({ id: `acuerdo:${texto}`, texto, fecha: null }));
  const envios = loQueEsperoDeOtros(data, hoy)
    .filter((e) => e.proyectoId === proyectoId && e.kind !== 'compromiso' && e.que && !(e.de && delEquipo(e.de)))
    .map((e) => ({ id: e.id, texto: e.que, fecha: e.hasta, de: e.de }));
  const entregas = lista(proyecto.entregables)
    .filter((e) => e.clase === 'cliente' && !entregableCerrado(e) && e.nombre && e.fecha >= hoy && !e.porDefinir)
    .sort((a, b) => a.fecha.localeCompare(b.fecha)).slice(0, ENTREGAS).map((e) => ({ id: `entrega:${e.id}`, texto: e.nombre, fecha: e.fecha }));
  return [
    { clave: 'acuerdos', titulo: 'Acuerdos', items: acuerdos },
    { clave: 'envios', titulo: 'Envíos del cliente', items: envios },
    { clave: 'entregas', titulo: 'Próximas entregas', items: entregas },
  ].filter((p) => p.items.length);
}

export function actaEnTexto(partes, { proyecto, sesion, quitados = new Set() }) {
  const dia = (iso) => conDia(deIso(iso));
  return [
    `${proyecto.nombre}\nReunión del ${dia(sesion.fecha)}`,
    ...partes.map((p) => ({ ...p, items: p.items.filter((x) => !quitados.has(x.id)) })).filter((p) => p.items.length)
      .map((p) => [p.titulo, ...p.items.map((x) => `- ${x.texto}${x.fecha ? `: ${dia(x.fecha)}` : ''}`)].join('\n')),
  ].join('\n\n');
}
