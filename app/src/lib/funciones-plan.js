// Las funciones puestas a trabajar en el plan: a quién proponer al crear una
// actividad y qué pendientes pasan cuando una función cambia de persona.
// Contrato puro, sin React.
import {
  asignacionesDe, entregableCerrado, rangoMicro, RESPONSABILIDADES_PROYECTO, responsablesDeActividad, responsablesDeEntregable,
} from './domain.js';
import { esFrente } from './frentes.js';
import { claveFuncion, FUNCIONES_BASICAS } from './funciones-equipo.js';
import { updMacro, updMicro, updSub } from './mutators.js';
import { actividadAvisada } from './que-te-toca.js';
import { responsablesActivos } from './team-management.js';

// Qué función hace una actividad, por las palabras de su nombre. Manda la
// primera que coincide: "Informe de campo" es informar, no salir a campo.
const PALABRAS = [
  // "Tablas de resultados" es procesar; el informe viene después.
  ['procesamiento', /\b(tablas|cuadros) de\b/],
  ['informa', /\b(informes?|reportes?|presentacion(es)?|resultados|diapositivas|ppt|infografias?|resumen ejecutivo)\b/],
  ['procesamiento', /\b(procesamiento|procesar|bases? de datos|base (limpia|final|codificada|depurada)|limpieza|depuracion|codificacion|codificar|tabulacion|tabulados?|tablas|sintaxis|ponderacion|ponderadores|transcripcion(es)?|transcribir)\b/],
  ['cuali', /\b(cualitativ[oa]s?|entrevistas?|grupos? focal(es)?|focus|etnografi[a-z]*)\b/],
  ['recopilador', /\b(kobo|surveycto|programacion del? (cuestionario|instrumento|formulario|encuesta)|programar (el|la) (cuestionario|instrumento|formulario|encuesta))\b/],
  ['campo', /\b(campo|encuestador(es|as)?|supervision|supervisor(es|as)?|pilotos?|recojo|levantamiento(?! de (las |los )?(observaciones|comentarios))|empadronamiento)\b/],
  ['coordina', /\b(kickoff|kick off|plan de trabajo|cronograma|contraparte|coordinacion)\b/],
];
const llano = (texto) => String(texto ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const funcionDeActividad = (nombre) => PALABRAS.find(([, patron]) => patron.test(llano(nombre)))?.[0] ?? null;

// Revisar, enviar y seguir los comentarios es de quien coordina, pero solo si en
// la misma actividad otro paso hace lo que se revisa: hay "Borrador de la base"
// y luego "Revisión de la base". La palabra sola no basta: "Revisión de
// literatura" o "Envío de la encuesta a los docentes" son trabajo del equipo.
const COORDINA_EL_PASO = /^(revision|revisar|envio|enviar|comentarios|visto bueno|aprobacion|conformidad)\b/;
const A_QUIEN_RESPONDE = /\b(a|para) (los|las) \w+/;
const PRODUCE = /^(borrador|elaboracion|elaborar|redaccion|redactar|version|preparacion|preparar|diseno|disenar|propuesta|primera version)\b/;
const VACIAS = new Set(['borrador', 'version', 'primera', 'segunda', 'final', 'cliente', 'contraparte', 'para', 'interna', 'interno', 'preliminar', 'parte', 'sobre']);
const raices = (texto) => texto.split(/[^a-zñ0-9]+/).filter((p) => p.length > 3 && !VACIAS.has(p)).map((p) => p.slice(0, 5));
export function esPasoDeCoordinacion(data, { id = null, nombre, macroId }) {
  const texto = llano(nombre).trim();
  const accion = COORDINA_EL_PASO.exec(texto)?.[0];
  if (!macroId || !accion || (/^envi/.test(accion) && A_QUIEN_RESPONDE.test(texto))) return false;
  const objeto = raices(texto.slice(accion.length));
  const macro = (data.macros ?? []).find((m) => m.id === macroId);
  const mismaMacro = raices(llano(macro?.nombre));
  return (data.micros ?? []).some((x) => {
    const otro = llano(x.nombre).trim();
    if (x.macroId !== macroId || x.id === id || COORDINA_EL_PASO.test(otro)) return false;
    const suyas = raices(otro);
    if (!objeto.length) return PRODUCE.test(otro);
    if (objeto.some((r) => suyas.includes(r))) return true;
    // "Borrador" a secas: lo que se hace lo dice la actividad.
    return PRODUCE.test(otro) && objeto.some((r) => mismaMacro.includes(r));
  });
}

// La función de un trabajo del plan: un paso es de la función de su actividad,
// salvo que lo que haga sea revisar o enviar.
export function funcionDeTrabajo(data, item) {
  if (esPasoDeCoordinacion(data, item)) return 'coordina';
  const macro = item.macroId && (data.macros ?? []).find((m) => m.id === item.macroId);
  return (macro && funcionDeActividad(macro.nombre)) || funcionDeActividad(item.nombre);
}

// Las funciones que un proyecto necesita: Coordina y Ejecuta siempre; las demás,
// si queda trabajo de ese tipo en su plan. El trabajo interno no lleva ninguna.
// Es la misma cuenta en Funciones, en el proyecto y en Salud.
export function funcionesNecesarias(data, proyecto) {
  if (!proyecto || esFrente(proyecto)) return [];
  const pide = new Set(FUNCIONES_BASICAS);
  const suyas = (coleccion) => (data[coleccion] ?? []).filter((x) => x.proyectoId === proyecto.id && x.estado !== 'hecha' && !x.noAplica);
  for (const x of [...suyas('macros'), ...suyas('micros')]) {
    const funcion = funcionDeTrabajo(data, x);
    if (funcion) pide.add(funcion);
  }
  return RESPONSABILIDADES_PROYECTO.filter((f) => pide.has(f));
}

// Quién hace una actividad nueva según su función en el proyecto. null si su
// nombre no lo dice o si nadie tiene esa función.
// Un paso (con `macroId`) que no es de coordinación lo hace la persona de su
// actividad: `funcion` queda en null.
export function responsablePorFuncion(data, proyectoId, nombre, { macroId = null, id = null } = {}) {
  if (macroId) {
    const coordina = esPasoDeCoordinacion(data, { id, nombre, macroId }) && personaConFuncion(data, proyectoId, 'coordina');
    if (coordina) return coordina;
    const activas = new Map(responsablesActivos(data).map((p) => [p.id, p]));
    const macro = (data.macros ?? []).find((m) => m.id === macroId);
    const persona = responsablesDeActividad(macro).map((x) => activas.get(x)).find(Boolean);
    if (persona) return { funcion: null, persona };
  }
  const funcion = funcionDeActividad(nombre);
  return funcion ? personaConFuncion(data, proyectoId, funcion) : null;
}
export function personaConFuncion(data, proyectoId, funcion) {
  const activas = new Map(responsablesActivos(data).map((p) => [p.id, p]));
  const persona = asignacionesDe(data, proyectoId)
    .filter((x) => x.responsabilidad === funcion).map((x) => activas.get(x.responsableId)).find(Boolean);
  return persona ? { funcion, persona } : null;
}

// De quién a quién pasa cada función: [{ de, a, funciones }]. Si alguien sale y
// no entra nadie, `a` es null: se pregunta. Sumar a alguien no es un relevo.
export function relevosDeFuncion(antes, despues) {
  const eran = new Set(antes.map(claveFuncion));
  const son = new Set(despues.map(claveFuncion));
  const relevos = new Map();
  for (const funcion of RESPONSABILIDADES_PROYECTO) {
    const suyas = (lista, otra) => lista
      .filter((x) => x.responsabilidad === funcion && x.responsableId && !otra.has(claveFuncion(x))).map((x) => x.responsableId);
    const salen = suyas(antes, son);
    const entran = suyas(despues, eran);
    salen.forEach((de, i) => {
      const a = entran[i] ?? entran[0] ?? null;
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
    const conPersona = suyos.find((r) => r.a);
    const poner = (item) => {
      const funcion = funcionDeTrabajo(data, item) ?? 'ejecuta';
      const relevo = suyos.find((r) => r.funciones.includes(funcion));
      // Si nadie entra y sigue en el proyecto, lo que no era de esa función es suyo.
      if (!relevo && !conPersona && sigue) return;
      grupos.get(relevo ?? conPersona ?? suyos[0]).push({ ...item, clave: `${item.tipo}:${item.id}`, marcado: Boolean(relevo) || !sigue });
    };
    const tomadas = new Set();
    for (const [tipo, coleccion] of Object.entries(COLECCION)) {
      for (const x of data[coleccion] ?? []) {
        if (x.proyectoId !== proyectoId || !abierta(x) || !responsablesDeActividad(x).includes(de)) continue;
        tomadas.add(x.id);
        poner({ tipo, id: x.id, nombre: x.nombre, macroId: x.macroId ?? null, fecha: tipo === 'micro' ? rangoMicro(x).fin : x.fin });
      }
    }
    const cerradas = new Set([...(data.macros ?? []), ...(data.micros ?? [])].filter((x) => !abierta(x)).map((x) => x.id));
    for (const e of proyecto.entregables ?? []) {
      const padre = e.microId ?? e.macroId;
      if (entregableCerrado(e) || e.estado === 'aprobado' || tomadas.has(padre) || cerradas.has(padre)) continue;
      if (responsablesDeEntregable(e).includes(de)) poner({ tipo: 'entregable', id: e.id, nombre: e.nombre, serie: e.serie ?? null, fecha: e.porDefinir ? null : e.fecha });
    }
  }
  return [...grupos].filter(([, items]) => items.length).map(([relevo, items]) => ({
    ...relevo, items: items.sort((a, b) => (a.fecha ?? '9').localeCompare(b.fecha ?? '9') || a.nombre.localeCompare(b.nombre)),
  }));
}

// Los mismos pendientes, una fila por actividad con sus pasos, y una por cada
// entrega que se repite. [{ clave, nombre, fecha, items, pasos, entregas }]
export function agruparPendientes(data, items) {
  const macros = new Map((data.macros ?? []).map((m) => [m.id, m]));
  const grupos = new Map();
  for (const x of items) {
    const clave = x.tipo === 'macro' ? `macro:${x.id}` : x.macroId && macros.has(x.macroId) ? `macro:${x.macroId}` : x.serie ? `serie:${x.serie}` : x.clave;
    if (!grupos.has(clave)) grupos.set(clave, []);
    grupos.get(clave).push(x);
  }
  return [...grupos].map(([clave, suyos]) => {
    const pasos = suyos.filter((x) => x.tipo === 'micro').length;
    const [uno] = suyos;
    return {
      clave, items: suyos, pasos,
      entregas: suyos.length > 1 && !pasos ? suyos.length : 0,
      nombre: suyos.length > 1 && clave.startsWith('macro:') ? macros.get(clave.slice(6)).nombre : uno.nombre,
      fecha: suyos.reduce((f, x) => (x.fecha && x.fecha > (f ?? '') ? x.fecha : f), null),
    };
  }).sort((a, b) => (a.fecha ?? '9').localeCompare(b.fecha ?? '9') || a.nombre.localeCompare(b.nombre));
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
    if (!a) continue;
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
