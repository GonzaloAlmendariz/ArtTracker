// Quién puede tomar una actividad de alguien con carga de más (24 dic 2026).
// Solo se propone a quien le cabe en todas las semanas que dura, y primero a
// quien ya está en el proyecto. Lecturas puras; el cambio lo hace `pasarA`.
import { capacidadDisponibleDias } from './capacity-planning.js';
import {
  desdeCuandoCuenta, addDays, feriadosSet, hoyISO, lunesDe, matrizCarga, rangoMicro, responsableIdsOperativosProyecto as formales, responsablesDeActividad, responsablesMedibles,
} from './domain.js';
import { miPerfil } from './enfoque.js';
import { actividadesAbiertasDe, sinTerminarDe } from './equipo-semanas.js';
import { funcionDeActividad, personaConFuncion } from './funciones-plan.js';
import { updMacro, updMicro } from './mutators.js';
import { participaEn } from './operaciones/equipo.js';
import { proyectosEnMarcha } from './que-te-toca.js';

const TOPE = 2;
const redondo = (n) => Math.round(n * 10) / 10;

// La misma actividad con otra persona en lugar de `de`. Quien la compartía
// sigue, y el esfuerzo anotado pasa con ella.
export function cambioDePersona(actividad, de, a) {
  const { [de]: esfuerzo, ...esfuerzos } = actividad.esfuerzoPorResponsable ?? {};
  const actuales = responsablesDeActividad(actividad);
  const responsableIds = actuales.length ? [...new Set(actuales.map((id) => (id === de ? a : id)))] : [a];
  return {
    responsableIds, responsableId: responsableIds[0],
    ...(esfuerzo === undefined ? {} : { esfuerzoPorResponsable: { ...esfuerzos, [a]: esfuerzo } }),
  };
}

const semanasDe = (inicio, fin) => {
  const salida = [];
  for (let s = lunesDe(inicio); s <= fin && salida.length < 52; s = addDays(s, 7)) salida.push(s);
  return salida;
};

// [{ kind, id, nombre, proyecto, inicio, fin, quita, candidatos }], de la que
// más alivia a la que menos. `candidatos`: [{ persona, enProyecto, libres,
// sinTerminar, antes, ahora, capacidad }], con las cifras de `semana`. Una
// actividad sin candidatos también sale: ahí toca mover la fecha. `solo`: si
// se pregunta por una persona en particular.
export function quienLaToma(data, personaId, { semana = null, hoy = hoyISO(), solo = null } = {}) {
  const lunes = semana ?? lunesDe(hoy);
  const feriados = feriadosSet(data);
  const desde = desdeCuandoCuenta(hoy);
  const capacidad = (id, s) => capacidadDisponibleDias(data, id, s, { desde, feriados });
  const dias = (matriz, id, s) => matriz.get(s)?.get(id)?.dias ?? 0;
  const base = matrizCarga(data, [lunes], { desde });
  const tiene = dias(base, personaId, lunes);
  if (tiene <= capacidad(personaId, lunes)) return [];

  const yo = miPerfil(data).yo?.id;
  const personas = responsablesMedibles(data).filter((p) => p.id !== personaId && (solo ? p.id === solo : p.id !== yo && p.rol !== 'jefe_proyectos'));
  const vencidas = new Map(personas.map((p) => [p.id, sinTerminarDe(actividadesAbiertasDe(data, p.id), hoy, feriados).total]));
  const conMicros = new Set(data.micros.filter((m) => m.estado !== 'hecha').map((m) => m.macroId));

  return actividadesAbiertasDe(data, personaId)
    // Lo empezado no se propone pasar, ni una macro cuyo trabajo son sus micros.
    .filter((x) => x.a.estado === 'pendiente' && !(x.kind === 'macro' && conMicros.has(x.a.id))
      && x.inicio <= addDays(lunes, 6) && x.fin >= lunes)
    .map((x) => {
      const clave = `${x.kind}s`;
      const con = (a) => ({ ...data, [clave]: data[clave].map((item) => (item.id === x.a.id ? { ...item, ...cambioDePersona(item, personaId, a) } : item)) });
      const semanas = semanasDe(x.inicio > lunesDe(hoy) ? x.inicio : lunesDe(hoy), x.fin);
      const funcion = funcionDeActividad(x.a.nombre);
      const suya = funcion ? personaConFuncion(data, x.proyecto.id, funcion)?.persona.id : null;
      let queda = tiene;
      const candidatos = personas.filter((p) => !responsablesDeActividad(x.a).includes(p.id)).flatMap((persona) => {
        const matriz = matrizCarga(con(persona.id), [...new Set([lunes, ...semanas])], { desde });
        queda = dias(matriz, personaId, lunes);
        if (semanas.some((s) => dias(matriz, persona.id, s) > capacidad(persona.id, s))) return [];
        const antes = dias(base, persona.id, lunes);
        const cabe = capacidad(persona.id, lunes);
        return [{
          persona, enProyecto: formales(x.proyecto).includes(persona.id) || participaEn(data, x.proyecto, persona.id), libres: redondo(cabe - antes), sinTerminar: vencidas.get(persona.id),
          antes: redondo(antes), ahora: redondo(dias(matriz, persona.id, lunes)), capacidad: cabe,
        }];
      }).sort((a, b) => (b.persona.id === suya) - (a.persona.id === suya) || b.enProyecto - a.enProyecto
        || (a.sinTerminar > 0) - (b.sinTerminar > 0) || b.libres - a.libres || a.persona.nombre.localeCompare(b.persona.nombre, 'es'))
        .slice(0, TOPE);
      return { kind: x.kind, id: x.a.id, nombre: x.a.nombre, proyecto: x.proyecto, inicio: x.inicio, fin: x.fin, tiene: redondo(tiene), queda: redondo(queda), candidatos };
    })
    // Quitar a alguien que la comparte sin bajar su carga no ayuda.
    .filter((x) => !x.candidatos.length || x.queda < x.tiene)
    .sort((a, b) => (b.candidatos.length > 0) - (a.candidatos.length > 0) || a.queda - b.queda
      || (b.candidatos[0]?.enProyecto ?? false) - (a.candidatos[0]?.enProyecto ?? false)
      || a.inicio.localeCompare(b.inicio) || a.nombre.localeCompare(b.nombre, 'es'));
}

// Al revés: qué podría tomar alguien con espacio. Lo que no tiene responsable
// y le cabe, y lo de quien está con carga de más en las próximas semanas.
// [{ kind, id, nombre, proyecto, inicio, fin, de, semana, tiene, enProyecto }]
export function trabajoParaTomar(data, personaId, { hoy = hoyISO(), semanas = 4, tope = 3 } = {}) {
  const persona = responsablesMedibles(data).find((p) => p.id === personaId);
  if (!persona) return [];
  const salida = new Map();
  const lunes = lunesDe(hoy);
  const desde = desdeCuandoCuenta(hoy);
  const fin = addDays(lunes, semanas * 7 - 1);
  const suyo = (proyecto) => formales(proyecto).includes(personaId) || participaEn(data, proyecto, personaId);
  const enMarcha = new Map(proyectosEnMarcha(data).map((p) => [p.id, p]));
  const conMicros = new Set(data.micros.filter((m) => m.estado !== 'hecha').map((m) => m.macroId));
  for (const [kind, x] of [...data.macros.map((m) => ['macro', m]), ...data.micros.map((m) => ['micro', m])]) {
    const proyecto = enMarcha.get(x.proyectoId);
    const { inicio, fin: hasta } = kind === 'micro' ? rangoMicro(x) : x;
    if (!proyecto || x.estado !== 'pendiente' || x.noAplica || responsablesDeActividad(x).length || (kind === 'macro' && conMicros.has(x.id))
      || !inicio || !hasta || inicio > fin || hasta < hoy) continue;
    const clave = `${kind}s`;
    const matriz = matrizCarga({ ...data, [clave]: data[clave].map((y) => (y.id === x.id ? { ...y, ...cambioDePersona(y, null, personaId) } : y)) }, semanasDe(inicio > lunes ? inicio : lunes, hasta), { desde });
    if ([...matriz].some(([s, fila]) => (fila.get(personaId)?.dias ?? 0) > capacidadDisponibleDias(data, personaId, s, { desde }))) continue;
    salida.set(x.id, { kind, id: x.id, nombre: x.nombre, proyecto, inicio, fin: hasta, de: null, enProyecto: suyo(proyecto) });
  }
  for (const otra of responsablesMedibles(data)) {
    if (otra.id === personaId) continue;
    for (let i = 0; i < semanas; i += 1) {
      const semana = addDays(lunes, i * 7);
      for (const x of quienLaToma(data, otra.id, { semana, hoy, solo: personaId })) {
        if (!x.candidatos.length || salida.has(x.id)) continue;
        salida.set(x.id, { kind: x.kind, id: x.id, nombre: x.nombre, proyecto: x.proyecto, inicio: x.inicio, fin: x.fin, de: otra, semana, tiene: x.tiene, enProyecto: x.candidatos[0].enProyecto });
      }
    }
  }
  return [...salida.values()].sort((a, b) => (a.de === null ? 0 : 1) - (b.de === null ? 0 : 1) || b.enProyecto - a.enProyecto
    || a.inicio.localeCompare(b.inicio) || a.nombre.localeCompare(b.nombre, 'es')).slice(0, tope);
}

// Solo si la actividad sigue como cuando se propuso. `de` va en null cuando
// no tenía responsable.
export const pasarA = ({ kind, id, inicio, fin }, de, a, motivo) => (d) => {
  const actual = d[`${kind}s`].find((x) => x.id === id);
  if (!actual || actual.estado !== 'pendiente' || (de ? !responsablesDeActividad(actual).includes(de) : responsablesDeActividad(actual).length > 0)
    || !d.responsables.some((p) => p.id === a && p.estado !== 'retirado')) return d;
  const vigente = kind === 'macro' ? actual : rangoMicro(actual);
  if (vigente.inicio !== inicio || vigente.fin !== fin) return d;
  return (kind === 'macro' ? updMacro : updMicro)(id, cambioDePersona(actual, de, a), { motivo })(d);
};
