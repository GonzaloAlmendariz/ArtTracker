// Las funciones puestas a trabajar en el plan: a quién proponer al crear una
// actividad y qué pendientes pasan cuando una función cambia de persona.
// Contrato puro, sin React.
import {
  asignacionesDe, entregableCerrado, rangoMicro, RESPONSABILIDADES_PROYECTO, responsablesDeActividad, responsablesDeEntregable,
} from './domain.js';
import { claveFuncion } from './funciones-equipo.js';
import { updMacro, updMicro, updSub } from './mutators.js';
import { actividadAvisada } from './que-te-toca.js';
import { responsablesActivos } from './team-management.js';

// Qué función hace una actividad, por las palabras de su nombre. Manda la
// primera que coincide: "Informe de campo" es informar, no salir a campo.
const PALABRAS = [
  ['informa', /\b(informes?|reportes?|presentacion(es)?|resultados|diapositivas|ppt|infografias?|resumen ejecutivo)\b/],
  ['procesamiento', /\b(procesamiento|procesar|bases? de datos|base (limpia|final|codificada|depurada)|limpieza|depuracion|codificacion|codificar|tabulacion|tabulados?|tablas|sintaxis|ponderacion|ponderadores|transcripcion(es)?|transcribir)\b/],
  ['cuali', /\b(cualitativ[oa]s?|entrevistas?|grupos? focal(es)?|focus|etnografi[a-z]*)\b/],
  ['recopilador', /\b(kobo|surveycto|programacion del? (cuestionario|instrumento|formulario|encuesta)|programar (el|la) (cuestionario|instrumento|formulario|encuesta))\b/],
  ['campo', /\b(campo|encuestador(es|as)?|supervision|supervisor(es|as)?|pilotos?|recojo|levantamiento|empadronamiento)\b/],
  ['coordina', /\b(kickoff|kick off|plan de trabajo|cronograma|contraparte|coordinacion)\b/],
];
const llano = (texto) => String(texto ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const funcionDeActividad = (nombre) => PALABRAS.find(([, patron]) => patron.test(llano(nombre)))?.[0] ?? null;

// Quién hace una actividad nueva según su función en el proyecto. null si su
// nombre no lo dice o si nadie tiene esa función.
export function responsablePorFuncion(data, proyectoId, nombre) {
  const funcion = funcionDeActividad(nombre);
  return funcion ? personaConFuncion(data, proyectoId, funcion) : null;
}
export function personaConFuncion(data, proyectoId, funcion) {
  const activas = new Map(responsablesActivos(data).map((p) => [p.id, p]));
  const persona = asignacionesDe(data, proyectoId)
    .filter((x) => x.responsabilidad === funcion).map((x) => activas.get(x.responsableId)).find(Boolean);
  return persona ? { funcion, persona } : null;
}

// De quién a quién pasa cada función: [{ de, a, funciones }]. Quitar a alguien
// sin poner a nadie, o sumar a alguien, no es un cambio de persona.
export function relevosDeFuncion(antes, despues) {
  const eran = new Set(antes.map(claveFuncion));
  const son = new Set(despues.map(claveFuncion));
  const relevos = new Map();
  for (const funcion of RESPONSABILIDADES_PROYECTO) {
    const suyas = (lista, otra) => lista
      .filter((x) => x.responsabilidad === funcion && x.responsableId && !otra.has(claveFuncion(x))).map((x) => x.responsableId);
    const salen = suyas(antes, son);
    const entran = suyas(despues, eran);
    if (!entran.length) continue;
    salen.forEach((de, i) => {
      const a = entran[i] ?? entran[0];
      const clave = `${de}>${a}`;
      if (!relevos.has(clave)) relevos.set(clave, { de, a, funciones: [] });
      relevos.get(clave).funciones.push(funcion);
    });
  }
  return [...relevos.values()];
}

const COLECCION = { macro: 'macros', micro: 'micros' };
const abierta = (a) => a.estado !== 'hecha' && !a.noAplica && !actividadAvisada(a);

// Lo que cada persona que sale tiene pendiente en el proyecto, junto a quien
// entra. Viene marcado lo de esa función; si ya no le queda ninguna, todo.
export function pendientesDelRelevo(data, proyectoId, antes, despues) {
  const relevos = relevosDeFuncion(antes, despues);
  const proyecto = (data.proyectos ?? []).find((p) => p.id === proyectoId);
  if (!proyecto) return [];
  const grupos = new Map(relevos.map((r) => [r, []]));
  for (const de of new Set(relevos.map((r) => r.de))) {
    const suyos = relevos.filter((r) => r.de === de);
    const sigue = despues.some((x) => x.responsableId === de);
    const poner = (item) => {
      const funcion = funcionDeActividad(item.nombre) ?? 'ejecuta';
      const relevo = suyos.find((r) => r.funciones.includes(funcion));
      grupos.get(relevo ?? suyos[0]).push({ ...item, clave: `${item.tipo}:${item.id}`, marcado: Boolean(relevo) || !sigue });
    };
    const tomadas = new Set();
    for (const [tipo, coleccion] of Object.entries(COLECCION)) {
      for (const x of data[coleccion] ?? []) {
        if (x.proyectoId !== proyectoId || !abierta(x) || !responsablesDeActividad(x).includes(de)) continue;
        tomadas.add(x.id);
        poner({ tipo, id: x.id, nombre: x.nombre, fecha: tipo === 'micro' ? rangoMicro(x).fin : x.fin });
      }
    }
    const cerradas = new Set([...(data.macros ?? []), ...(data.micros ?? [])].filter((x) => !abierta(x)).map((x) => x.id));
    for (const e of proyecto.entregables ?? []) {
      const padre = e.microId ?? e.macroId;
      if (entregableCerrado(e) || e.estado === 'aprobado' || tomadas.has(padre) || cerradas.has(padre)) continue;
      if (responsablesDeEntregable(e).includes(de)) poner({ tipo: 'entregable', id: e.id, nombre: e.nombre, fecha: e.porDefinir ? null : e.fecha });
    }
  }
  return [...grupos].filter(([, items]) => items.length).map(([relevo, items]) => ({
    ...relevo, items: items.sort((a, b) => (a.fecha ?? '9').localeCompare(b.fecha ?? '9') || a.nombre.localeCompare(b.nombre)),
  }));
}

const cambiarId = (ids, de, a) => [...new Set(ids.map((id) => (id === de ? a : id)))];
const mismos = (x, y) => x.length === y.length && x.every((id) => y.includes(id));

// El trabajo cambia de manos: la actividad, el esfuerzo que se le había puesto
// y los entregables que salen de ella. Quien la compartía sigue en ella.
export const pasarPendientes = ({ proyectoId, relevos }) => (d) => {
  let siguiente = d;
  const nombreDe = (id) => d.responsables.find((p) => p.id === id)?.nombre ?? 'otra persona';
  const pasarEntregable = (e, de, a, nota) => {
    if (entregableCerrado(e) || !responsablesDeEntregable(e).includes(de)) return;
    const equipo = Array.isArray(e.responsableIds) ? e.responsableIds : [e.responsableId].filter(Boolean);
    siguiente = updSub(proyectoId, 'entregables', e.id, {
      ...(equipo.includes(de) ? { responsableIds: cambiarId(equipo, de, a) } : {}),
      ...(e.encargadoEntregaId === de ? { encargadoEntregaId: a } : {}),
    }, nota)(siguiente);
  };
  for (const { de, a, items } of relevos) {
    const nota = { motivo: `Pasó de ${nombreDe(de)} a ${nombreDe(a)}` };
    for (const { tipo, id } of items) {
      const entregables = siguiente.proyectos.find((p) => p.id === proyectoId)?.entregables ?? [];
      if (tipo === 'entregable') {
        entregables.filter((e) => e.id === id).forEach((e) => pasarEntregable(e, de, a, nota));
        continue;
      }
      const actual = siguiente[COLECCION[tipo]].find((x) => x.id === id);
      // Entre abrir y guardar pudo cerrarse o cambiar de manos.
      if (!actual || !abierta(actual) || !responsablesDeActividad(actual).includes(de)) continue;
      const { [de]: esfuerzo, ...resto } = actual.esfuerzoPorResponsable ?? {};
      siguiente = (tipo === 'macro' ? updMacro : updMicro)(id, {
        responsableIds: cambiarId(responsablesDeActividad(actual), de, a),
        ...(esfuerzo === undefined ? {} : { esfuerzoPorResponsable: { [a]: esfuerzo, ...resto } }),
      }, nota)(siguiente);
      entregables.filter((e) => e[`${tipo}Id`] === id).forEach((e) => pasarEntregable(e, de, a, nota));
    }
  }
  return siguiente;
};

// El esfuerzo al devolver: el de cada quien se queda como está ahora. Quien
// recupera la actividad toma el que tenía, o el que le puso quien la recibió.
function esfuerzoDevuelto({ antes, luego, ahora, de, a }) {
  const [era, quedo, hoy] = [antes, luego, ahora].map((x) => x.esfuerzoPorResponsable ?? {});
  const mapa = { ...hoy };
  const cambiado = hoy[a] !== quedo[a];
  if (!responsablesDeActividad(antes).includes(a)) delete mapa[a];
  const suyo = cambiado && !responsablesDeActividad(antes).includes(a) ? hoy[a] : era[de];
  if (suyo !== undefined) mapa[de] = suyo;
  return Object.keys(mapa).length || Object.keys(hoy).length ? { esfuerzoPorResponsable: mapa } : {};
}

// Deshacer cuando el proyecto ya cambió: devuelve solo lo que sigue en manos
// de quien lo recibió, con las personas y el esfuerzo que tenía.
export const devolverPendientes = ({ proyectoId, relevos, previo }) => (d) => {
  const hecho = pasarPendientes({ proyectoId, relevos })(previo);
  let siguiente = d;
  for (const { de, a, items } of relevos) for (const { tipo, id } of items) {
    if (tipo === 'entregable') continue;
    const buscar = (x) => x[COLECCION[tipo]].find((y) => y.id === id);
    const [antes, luego, ahora] = [previo, hecho, siguiente].map(buscar);
    if (!antes || !luego || !ahora || antes === luego || !mismos(responsablesDeActividad(luego), responsablesDeActividad(ahora))) continue;
    siguiente = (tipo === 'macro' ? updMacro : updMicro)(id, {
      responsableIds: responsablesDeActividad(antes),
      ...esfuerzoDevuelto({ antes, luego, ahora, de, a }),
    })(siguiente);
  }
  const lista = (x) => new Map((x.proyectos.find((p) => p.id === proyectoId)?.entregables ?? []).map((e) => [e.id, e]));
  const [antes, luego] = [lista(previo), lista(hecho)];
  for (const [id, e] of antes) {
    const pasado = luego.get(id);
    const ahora = lista(siguiente).get(id);
    if (!pasado || pasado === e || !ahora || !mismos(responsablesDeEntregable(pasado), responsablesDeEntregable(ahora))) continue;
    siguiente = updSub(proyectoId, 'entregables', id, {
      responsableIds: Array.isArray(e.responsableIds) ? e.responsableIds : [e.responsableId].filter(Boolean),
      encargadoEntregaId: e.encargadoEntregaId ?? null,
    })(siguiente);
  }
  return siguiente;
};
