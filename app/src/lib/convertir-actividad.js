// Convertir una micro en macro, y al revés (decisión L6, 15 dic 2026).
//
//   micro → macro   siempre. Conserva sus fechas (inicio y fin de la micro) y
//                   queda en la fase de la macro que la contenía.
//   macro → micro   solo si no tiene micros y dura 2 días hábiles o menos.
//                   Pasa a ser micro de la macro del mismo proyecto que la
//                   contiene en fechas (la de su misma fase primero).
//
// La actividad conserva su id, estado, responsables, historial, pasos y
// demás; sus entregables y las dependencias que apuntaban a ella siguen
// apuntando a ella con su nuevo tipo. Lógica pura: (data) => data.
import { diasLaborables, esFinDeSemana, MAX_DIAS_MICRO, rangoMicro } from './domain.js';
import { claveActividadCronograma } from './schedule-critical.js';

const lista = (v) => (Array.isArray(v) ? v : []);
export const MAX_DIAS_MACRO_A_MICRO = 2;
// Una tarea que se repite unida a una macro vive dentro de sus fechas
// (cierre-dia.js): esa macro no se convierte mientras tenga alguna.
const tieneTareasFijas = (d, macroId) => lista(d?.tareasFijas).some((t) => t?.macroId === macroId);

// Días de la micro que reproduce exactamente el rango (inicio y fin hábiles);
// null si una micro no puede representarlo sin mover una fecha.
export function diasDeMicroExacta(inicio, fin) {
  if (!inicio || !fin || fin < inicio || esFinDeSemana(inicio) || esFinDeSemana(fin)) return null;
  const dias = diasLaborables(inicio, fin).length;
  return dias >= 1 && rangoMicro({ fecha: inicio, dias }).fin === fin ? dias : null;
}

const SOLO_MACRO = ['etapaId', 'inicio', 'fin', 'evento', 'horaInicio', 'horaFin'];
const SOLO_MICRO = ['macroId', 'fecha', 'dias'];
const sin = (objeto, campos) => Object.fromEntries(Object.entries(objeto).filter(([k]) => !campos.includes(k)));

const proyectoAbierto = (d, proyectoId) => {
  const p = lista(d?.proyectos).find((x) => x.id === proyectoId);
  return p && p.estado !== 'finalizado' ? p : null;
};

// Cambia la clave de dependencia vieja por la nueva en macros y micros.
const moverDependencias = (d, vieja, nueva) => {
  const cambiar = (a) => (a.predecesoraClave === vieja ? { ...a, predecesoraClave: nueva } : a);
  return { ...d, macros: lista(d.macros).map(cambiar), micros: lista(d.micros).map(cambiar) };
};

// El plan aprobado (línea base) nombra la actividad por tipo e id: al cambiar
// de tipo, su renglón cambia de tipo y conserva las fechas aprobadas.
const moverEnLineaBase = (d, proyectoId, id, de, a) => ({
  ...d,
  proyectos: lista(d.proyectos).map((p) => (p.id !== proyectoId || !lista(p.cronogramaBaseline?.items).length ? p : {
    ...p,
    cronogramaBaseline: {
      ...p.cronogramaBaseline,
      items: p.cronogramaBaseline.items.map((item) => (item?.kind === de && item.id === id ? { ...item, kind: a } : item)),
    },
  })),
});

const moverEntregables = (d, proyectoId, de, a, fecha) => ({
  ...d,
  proyectos: lista(d.proyectos).map((p) => (p.id !== proyectoId ? p : {
    ...p,
    entregables: lista(p.entregables).map((e) => {
      if (e[de.campo] !== de.id) return e;
      const { [de.campo]: _viejo, ...resto } = e;
      return { ...resto, [de.campo]: null, [a.campo]: a.id, fecha };
    }),
  })),
});

// Las notas la siguen encontrando: sus menciones en el texto (y en lo que se
// decidió) y lo que quedó anotado del plan llevan el tipo nuevo.
const moverEnNotas = (d, id, de, a) => {
  const vieja = `](${de}:${id})`;
  const esSuya = (c) => c?.kind === de && c.id === id;
  if (!lista(d.bitacora).some((n) => String(n?.texto ?? '').includes(vieja) || lista(n?.plan).some(esSuya))) return d;
  return {
    ...d,
    bitacora: d.bitacora.map((n) => {
      const enTexto = String(n?.texto ?? '').includes(vieja);
      const enPlan = lista(n?.plan).some(esSuya);
      return !enTexto && !enPlan ? n : {
        ...n,
        ...(enTexto ? { texto: n.texto.replaceAll(vieja, `](${a}:${id})`) } : {}),
        ...(enPlan ? { plan: n.plan.map((c) => (esSuya(c) ? { ...c, kind: a } : c)) } : {}),
      };
    }),
  };
};

export function puedeSerMacro(d, microId) {
  const micro = lista(d?.micros).find((m) => m.id === microId);
  return Boolean(micro && proyectoAbierto(d, micro.proyectoId));
}

export const microAMacro = (microId) => (d) => {
  const micro = lista(d?.micros).find((m) => m.id === microId);
  if (!micro || !proyectoAbierto(d, micro.proyectoId)) return d;
  const { inicio, fin } = rangoMicro(micro);
  const padre = lista(d.macros).find((m) => m.id === micro.macroId);
  const macro = { ...sin(micro, SOLO_MICRO), etapaId: padre?.etapaId ?? null, inicio, fin };
  let siguiente = {
    ...d,
    micros: lista(d.micros).filter((m) => m.id !== microId),
    macros: [...lista(d.macros), macro],
  };
  siguiente = moverEntregables(siguiente, micro.proyectoId, { campo: 'microId', id: microId }, { campo: 'macroId', id: microId }, fin);
  siguiente = moverEnLineaBase(siguiente, micro.proyectoId, microId, 'micro', 'macro');
  siguiente = moverEnNotas(siguiente, microId, 'micro', 'macro');
  return moverDependencias(siguiente, claveActividadCronograma('micro', microId), claveActividadCronograma('macro', microId));
};

// La macro que recibiría a esta como micro, o el motivo por el que no se puede.
export function destinoMacroAMicro(d, macroId) {
  const macro = lista(d?.macros).find((m) => m.id === macroId);
  if (!macro || !proyectoAbierto(d, macro.proyectoId)) return { motivo: 'El proyecto no se puede editar.' };
  if (lista(d.micros).some((mi) => mi.macroId === macroId)) return { motivo: 'Tiene micros: primero muévelas o conviértelas.' };
  if (tieneTareasFijas(d, macroId)) return { motivo: 'Tiene tareas que se repiten unidas a ella: primero desúnelas.' };
  const dias = diasDeMicroExacta(macro.inicio, macro.fin);
  if (!dias) return { motivo: 'Empieza o termina en fin de semana: como micro cambiaría sus fechas.' };
  if (dias > MAX_DIAS_MACRO_A_MICRO) return { motivo: `Dura ${dias} días hábiles. Una micro convertida dura ${MAX_DIAS_MACRO_A_MICRO} o menos.` };
  const contienen = lista(d.macros).filter((m) => m.id !== macroId && m.proyectoId === macro.proyectoId
    && m.inicio <= macro.inicio && macro.fin <= m.fin);
  const padre = contienen.find((m) => m.etapaId === macro.etapaId) ?? contienen[0];
  if (!padre) return { motivo: 'Ninguna otra macro del proyecto la contiene en fechas.' };
  return { padre, dias };
}

// padreId: el importador (L5) ya eligió la macro que la recibe.
// Con ajustarFechas (la persona la eligió como micro al importar): si una micro
// no reproduce el rango exacto, empieza el primer día hábil y dura los días
// hábiles del rango. Las fechas se afinan después en el cronograma.
function primerHabil(fecha) {
  let f = fecha;
  for (let i = 0; i < 7 && esFinDeSemana(f); i++) {
    const siguiente = new Date(`${f}T12:00:00Z`);
    siguiente.setUTCDate(siguiente.getUTCDate() + 1);
    f = siguiente.toISOString().slice(0, 10);
  }
  return f;
}

function destinoElegido(d, macro, padreId, ajustarFechas = false) {
  const padre = lista(d?.macros).find((m) => m.id === padreId && m.id !== macro?.id && m.proyectoId === macro?.proyectoId);
  if (!macro || !padre || !proyectoAbierto(d, macro.proyectoId)) return {};
  if (lista(d.micros).some((mi) => mi.macroId === macro.id) || tieneTareasFijas(d, macro.id)) return {};
  const dias = diasDeMicroExacta(macro.inicio, macro.fin);
  if (dias) return { padre, dias };
  if (!ajustarFechas) return {};
  const fecha = primerHabil(macro.inicio);
  const diasHabiles = Math.max(1, diasLaborables(fecha, macro.fin > fecha ? macro.fin : fecha).length);
  // Una micro dura de 1 a MAX_DIAS_MICRO días: más larga, queda como macro.
  return diasHabiles > MAX_DIAS_MICRO ? {} : { padre, fecha, dias: diasHabiles };
}

export const macroAMicro = (macroId, { padreId = null, ajustarFechas = false } = {}) => (d) => {
  const macro = lista(d?.macros).find((m) => m.id === macroId);
  const destino = padreId ? destinoElegido(d, macro, padreId, ajustarFechas) : destinoMacroAMicro(d, macroId);
  const { padre, dias } = destino;
  if (!padre) return d;
  const micro = { ...sin(macro, SOLO_MACRO), macroId: padre.id, fecha: destino.fecha ?? macro.inicio, dias };
  // La macro que recibe su primera micro deja de declarar esfuerzo (vive en las micros).
  const macros = lista(d.macros)
    .filter((m) => m.id !== macroId)
    .map((m) => {
      if (m.id !== padre.id) return m;
      const recibe = sin(m, ['esfuerzo', 'esfuerzoPorResponsable']);
      if (!destino.fecha) return recibe;
      // Elegida a mano: la macro se estira si la micro cae fuera de sus fechas.
      const { inicio, fin } = rangoMicro(micro);
      return { ...recibe, inicio: inicio < m.inicio ? inicio : m.inicio, fin: fin > m.fin ? fin : m.fin };
    });
  let siguiente = { ...d, macros, micros: [...lista(d.micros), micro] };
  siguiente = moverEntregables(siguiente, macro.proyectoId, { campo: 'macroId', id: macroId }, { campo: 'microId', id: macroId }, rangoMicro(micro).fin);
  siguiente = moverEnLineaBase(siguiente, macro.proyectoId, macroId, 'macro', 'micro');
  siguiente = moverEnNotas(siguiente, macroId, 'macro', 'micro');
  return moverDependencias(siguiente, claveActividadCronograma('macro', macroId), claveActividadCronograma('micro', macroId));
};
