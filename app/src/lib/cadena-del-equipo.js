// Quién va antes y quién sigue en una actividad (dueño, 23 dic), y la fecha que
// tenía antes de un cambio reciente. Funciones puras; sirven con los datos
// completos y con la vista del equipo.
import { addDays, feriadosSet, primerDiaHabil, rangoMicro, responsablesDeActividad } from './domain.js';
import { agruparMovimientosSeguidos } from './historial-actividad.js';
import { diaEnZona } from './operaciones/reloj.js';

const lista = (v) => (Array.isArray(v) ? v : []);
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const rango = (kind, a) => (kind === 'micro' ? rangoMicro(a) : { inicio: a.inicio, fin: a.fin });

function buscar(data, clave) {
  const [kind, id] = String(clave ?? '').split(/:(.*)/s);
  if (kind !== 'macro' && kind !== 'micro') return null;
  const a = lista(data?.[`${kind}s`]).find((x) => x.id === id);
  return a ? { kind, a } : null;
}

const eslabon = ({ kind, a }) => ({
  clave: `${kind}:${a.id}`, nombre: a.nombre, ...rango(kind, a), personas: responsablesDeActividad(a), hecha: a.estado === 'hecha',
});

// Lo que empieza cuando esta termina, por fecha. Si es la última de su macro,
// también lo que sigue a la macro. Con esa cadena cargada; no adivina.
// `porMacro: false`: solo lo que depende de esta misma actividad.
function sucesoras(data, clave, { porMacro = true } = {}) {
  const aqui = buscar(data, clave);
  if (!aqui) return [];
  const de = (k) => ['micro', 'macro'].flatMap((kind) => lista(data[`${kind}s`])
    .filter((a) => a.predecesoraClave === k && !a.noAplica).map((a) => ({ kind, a })));
  let salida = de(clave);
  if (porMacro && !salida.length && aqui.kind === 'micro' && aqui.a.macroId) {
    const fin = rango('micro', aqui.a).fin ?? '';
    const ultima = !lista(data.micros).some((mi) => mi.macroId === aqui.a.macroId && mi.id !== aqui.a.id && !mi.noAplica && mi.estado !== 'hecha' && (rangoMicro(mi).fin ?? '') > fin);
    if (ultima) salida = de(`macro:${aqui.a.macroId}`);
  }
  // De una macro con pasos, quien empieza es quien tiene su primer paso.
  return salida.map((x) => {
    if (x.kind !== 'macro') return x;
    const primera = lista(data.micros).filter((mi) => mi.macroId === x.a.id && !mi.noAplica && mi.estado !== 'hecha')
      .sort((m, n) => String(m.fecha ?? '9999').localeCompare(String(n.fecha ?? '9999')))[0];
    return primera ? { kind: 'micro', a: primera } : x;
  }).map(eslabon).sort((x, y) => String(x.inicio ?? '9999').localeCompare(String(y.inicio ?? '9999')));
}

function anterior(data, clave) {
  const aqui = buscar(data, clave);
  if (!aqui) return null;
  let previa = buscar(data, aqui.a.predecesoraClave);
  // El primer paso de una macro hereda lo que va antes de ella.
  if (!previa && aqui.kind === 'micro' && aqui.a.macroId) {
    const inicio = rango('micro', aqui.a).inicio ?? '9999';
    const primera = !lista(data.micros).some((mi) => mi.macroId === aqui.a.macroId && mi.id !== aqui.a.id && !mi.noAplica && (rangoMicro(mi).inicio ?? '9999') < inicio);
    if (primera) previa = buscar(data, buscar(data, `macro:${aqui.a.macroId}`)?.a.predecesoraClave);
  }
  return previa && !previa.a.noAplica ? eslabon(previa) : null;
}

export function cadenaDeTarea(data, clave) {
  return { antes: anterior(data, clave), sigue: sucesoras(data, clave).find((s) => !s.hecha) ?? null };
}

// Otra persona que empieza hoy o el siguiente día hábil y depende de esta
// actividad: { personaId, nombre, inicio } o null.
export function quienEspera(data, clave, personaId, hoy) {
  const limite = primerDiaHabil(addDays(hoy, 1), feriadosSet(data));
  const s = sucesoras(data, clave).find((x) => !x.hecha && ISO.test(x.inicio ?? '') && x.inicio <= limite && x.personas.some((p) => p !== personaId));
  return s ? { personaId: s.personas.find((p) => p !== personaId), nombre: s.nombre, inicio: s.inicio } : null;
}

// Actividades que ya se pueden empezar porque se cerró la que iba antes. No
// cuenta lo que ya estaba en marcha ni lo que tenía inicio anterior al cierre
// previsto: ahí las dos corrían a la vez.
export function listasParaEmpezar(antes, despues) {
  const salida = [];
  const vistas = new Set();
  for (const kind of ['macro', 'micro']) {
    const previas = new Map(lista(antes?.[`${kind}s`]).map((a) => [a.id, a]));
    for (const a of lista(despues?.[`${kind}s`])) {
      const previa = previas.get(a?.id);
      if (!previa || previa.estado === 'hecha' || a.estado !== 'hecha') continue;
      const fin = rango(kind, a).fin ?? '';
      // Lo que sigue a la macro se avisa cuando se cierra la macro, no su último
      // paso: antes puede quedar otro sin terminar.
      for (const s of sucesoras(despues, `${kind}:${a.id}`, { porMacro: false })) {
        const x = buscar(despues, s.clave).a;
        if (vistas.has(s.clave) || s.hecha || x.estado === 'en_curso' || (s.inicio && s.inicio < fin)) continue;
        vistas.add(s.clave);
        salida.push({ ...s, proyectoId: x.proyectoId, tras: a.nombre, quienes: s.personas.filter((p) => !responsablesDeActividad(a).includes(p)) });
      }
    }
  }
  return salida;
}

// La fecha que tenía antes del último cambio, para quien la hace. `desde`: el
// día en que cambió.
export function fechaCambiada(actividad, kind) {
  const campo = kind === 'micro' ? 'fecha' : 'fin';
  const ultimo = agruparMovimientosSeguidos(actividad?.historial).filter((h) => h.cambios?.some((c) => c.campo === campo)).at(-1);
  const cambio = ultimo?.cambios.find((c) => c.campo === campo);
  if (!cambio || !ISO.test(cambio.de ?? '') || !ISO.test(cambio.a ?? '') || cambio.de === cambio.a) return null;
  const fin = (fecha) => (kind === 'micro' ? rangoMicro({ ...actividad, fecha }).fin : fecha);
  return { de: fin(cambio.de), a: fin(cambio.a), en: ultimo.cuando };
}
// Se muestra el día del cambio y el siguiente.
export const cambioVigente = (cambio, fin, hoy) => {
  const dia = new Date(cambio?.en ?? '');
  return Boolean(cambio && cambio.a === fin && !Number.isNaN(dia.getTime()) && diaEnZona(dia) >= addDays(hoy, -1));
};
