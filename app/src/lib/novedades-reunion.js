// Los avisos de una reunión se juntan en uno por persona, que sale al
// terminarla. Mientras dura, el servidor guarda aquí cómo estaba cada cosa
// antes del primer cambio: al enviar se compara con lo que quedó, y así lo que
// se movió dos veces se dice una y lo que se deshizo no se dice. Lógica pura;
// lo guarda servicios/web/src/novedades-reunion.js.
import { novedadesDelCambio } from './novedades.js';

const lista = (v) => (Array.isArray(v) ? v : []);
const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'set', 'oct', 'nov', 'dic'];
export const TIPOS_DE_REUNION = new Set(['asignado', 'plazo']);
// Si nadie toca "Terminar", la reunión se da por acabada una hora después de su
// última nota. Al terminarla se esperan dos minutos por lo que aún se guarda.
export const ESPERA_SIN_TERMINAR = 60 * 60_000;
export const ESPERA_AL_TERMINAR = 2 * 60_000;

const diaCorto = (iso) => {
  const [a, m, d] = iso.split('-').map(Number);
  return `${DIAS[new Date(Date.UTC(a, m - 1, d)).getUTCDay()]} ${d} ${MESES[m - 1]}`;
};

// La reunión en la que se hizo un guardado: la de las notas que agrega, quita
// o cambia.
export function reunionDelCambio(antes, despues) {
  const texto = (n) => JSON.stringify(n);
  const previas = new Map(lista(antes?.bitacora).map((n) => [n.id, n]));
  const quedan = new Set(lista(despues?.bitacora).map((n) => n.id));
  const nota = lista(despues?.bitacora).find((n) => n?.reunionId && (!previas.has(n.id) || texto(previas.get(n.id)) !== texto(n)))
    ?? lista(antes?.bitacora).find((n) => n?.reunionId && !quedan.has(n.id));
  return nota ? { id: nota.reunionId, fecha: nota.fecha ?? null } : null;
}

// Solo lo que decide un encargo o un cambio de fecha.
const CAMPOS = ['fecha', 'dias', 'inicio', 'fin', 'responsableId', 'responsableIds'];
const corto = (x) => Object.fromEntries(CAMPOS.filter((c) => x[c] !== undefined).map((c) => [c, x[c]]));
const objetosDe = (data) => new Map([
  ...lista(data?.macros).map((x) => [`macro:${x.id}`, x]),
  ...lista(data?.micros).map((x) => [`micro:${x.id}`, x]),
  ...lista(data?.proyectos).flatMap((p) => lista(p.entregables).map((x) => [`entregable:${x.id}`, x])),
]);

// Cómo estaba lo que tocó un guardado; null si no existía.
export function previosDelCambio(antes, despues) {
  const a = objetosDe(antes);
  const salida = {};
  for (const [clave, x] of objetosDe(despues)) {
    const previo = a.get(clave);
    if (!previo) salida[clave] = null;
    else if (JSON.stringify(corto(previo)) !== JSON.stringify(corto(x))) salida[clave] = corto(previo);
  }
  return salida;
}

export const tocaEnviarReunion = (r, ahora) => (r.terminadaEn
  ? ahora - Date.parse(r.terminadaEn) >= ESPERA_AL_TERMINAR
  : ahora - Date.parse(r.ultima) >= ESPERA_SIN_TERMINAR);

const conPrevios = (items, tipo, previos) => lista(items).flatMap((x) => {
  const previo = previos[`${tipo}:${x.id}`];
  if (previo === undefined) return [x];
  if (previo === null) return [];
  const sinCampos = Object.fromEntries(Object.entries(x).filter(([c]) => !CAMPOS.includes(c)));
  return [{ ...sinCampos, ...previo }];
});

const cuenta = (n, uno, varios) => (n ? `${n} ${n === 1 ? uno : varios}` : null);

// Una novedad por persona con lo que cambió para ella en la reunión.
export function novedadesDeReunion(datos, reunion, { id, en }) {
  const previos = reunion.objetos ?? {};
  const antes = {
    ...datos,
    macros: conPrevios(datos.macros, 'macro', previos),
    micros: conPrevios(datos.micros, 'micro', previos),
    proyectos: lista(datos.proyectos).map((p) => ({ ...p, entregables: conPrevios(p.entregables, 'entregable', previos) })),
  };
  const todas = novedadesDelCambio(antes, datos, { autor: reunion.autor ?? {}, en }).filter((n) => TIPOS_DE_REUNION.has(n.tipo));
  // Un producto y la actividad que lo representa son un solo encargo.
  const actividadDe = new Map(lista(datos.proyectos).flatMap((p) => lista(p.entregables)).filter((e) => e.microId).map((e) => [e.microId, e.id]));
  const porPersona = new Map();
  for (const n of todas) porPersona.set(n.para, [...(porPersona.get(n.para) ?? []), n]);
  return [...porPersona].map(([para, suyas]) => {
    const dichas = new Set(suyas.map((n) => `${n.tipo}:${n.objetivo?.id}`));
    const cambios = suyas.filter((n) => !(n.objetivo?.tipo === 'micro' && dichas.has(`${n.tipo}:${actividadDe.get(n.objetivo.id)}`)));
    if (cambios.length === 1) return cambios[0];
    const encargos = cambios.filter((n) => n.tipo === 'asignado').length;
    const proyectos = new Set(cambios.map((n) => n.proyectoId));
    return {
      id: `reunion-${id}-${para}-${Date.parse(en)}`, en, para, tipo: 'reunion', autor: cambios[0].autor,
      texto: reunion.fecha ? `Reunión del ${diaCorto(reunion.fecha)}` : 'Reunión',
      detalle: [cuenta(encargos, 'encargo', 'encargos'), cuenta(cambios.length - encargos, 'fecha cambiada', 'fechas cambiadas')].filter(Boolean).join(', '),
      ...(proyectos.size === 1 ? { proyectoId: cambios[0].proyectoId, proyecto: cambios[0].proyecto } : {}),
      objetivo: { tipo: 'reunion', id },
      cambios: cambios.map(({ texto, detalle, de, a, ruta, proyectoId, proyecto }) => ({ texto, detalle, ...(de ? { de, a } : {}), ruta, proyectoId, proyecto })),
    };
  });
}
