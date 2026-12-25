// Constructor del cronograma (modo «Construir» del Gantt): lo que se escribe,
// se dibuja o se une sobre el cronograma pasa por aquí antes de llegar a los
// mutadores. Sin React: fechas, lectura de lo escrito, plantillas y vínculos.
import { addDays, diffDays, esDiaHabil, feriadosSet, primerDiaHabil, rangoMicro, MAX_DIAS_MICRO } from './domain.js';
import { fechaParaNuevaMicro } from './sugerencias-plan.js';
import { crearLectorDeMicro } from './linea-de-micro.js';
import { claveActividadCronograma } from './schedule-critical.js';
import {
  addEntregable, addEtapa, addMacro, addMicro, fijarCarpetaActividad, fijarCarpetaEntregable, fijarEsperaAprobacion,
  updMacro, updMicro, updSub,
} from './mutators.js';

// Duración que se propone cuando no se escribe ni se dibuja: una semana hábil
// para una macro y dos para una fase.
export const DIAS_MACRO_SUGERIDOS = 5;
export const DIAS_FASE_SUGERIDOS = 10;

// ---------- días hábiles ----------
// `feriados`: los del equipo (feriadosSet). Sin él cuentan los nacionales. Con
// `null` no se saltan: así mide su duración una micro (rangoMicro).
export const siguienteHabil = primerDiaHabil;
// Último día de un tramo de `dias` días hábiles que empieza en `inicio`.
export const finHabil = (inicio, dias, feriados) => {
  let fin = siguienteHabil(inicio, feriados);
  let restantes = Math.max(1, dias) - 1;
  while (restantes > 0) {
    fin = addDays(fin, 1);
    if (esDiaHabil(fin, feriados)) restantes -= 1;
  }
  return fin;
};
export const diasHabiles = (inicio, fin, feriados) => {
  let total = 0;
  for (let dia = inicio; dia <= fin; dia = addDays(dia, 1)) if (esDiaHabil(dia, feriados)) total += 1;
  return Math.max(1, total);
};
const finDeActividad = (kind, actividad) => (kind === 'macro' ? actividad.fin : rangoMicro(actividad).fin);
const inicioDeActividad = (kind, actividad) => (kind === 'macro' ? actividad.inicio : actividad.fecha);

// ---------- lo escrito ----------
const sinTildes = (texto) => String(texto ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const DURACION = /(?:^|\s)(\d{1,3})\s*(d|dia|dias|día|días|s|sem|semana|semanas)\.?\s*$/i;
const PERSONA = /(?:^|\s)@([\p{L}][\p{L}.'-]*)/u;

function personaPorMencion(mencion, responsables) {
  const buscado = sinTildes(mencion).replace(/[.'-]+$/, '');
  if (!buscado) return null;
  const candidatas = responsables.filter((persona) => {
    const palabras = sinTildes(persona.nombre).split(/\s+/);
    return palabras.some((palabra) => palabra.startsWith(buscado)) || sinTildes(persona.iniciales) === buscado;
  });
  // Primero quien se llama así; si no, la primera coincidencia parcial.
  return candidatas.find((persona) => sinTildes(persona.nombre).split(/\s+/)[0] === buscado) ?? candidatas[0] ?? null;
}

// «Piloto en Lima Norte 3d @renzo» → nombre, duración en días hábiles y
// responsable. Una mención que no corresponde a nadie sale del nombre y queda en
// `mencionSinPersona`, para elegir a la persona.
export function interpretarEntrada(texto, responsables = []) {
  let resto = String(texto ?? '').replace(/\s+/g, ' ').trim();
  let responsable = null;
  let mencionSinPersona = null;
  const mencion = resto.match(PERSONA);
  if (mencion) {
    responsable = personaPorMencion(mencion[1], responsables);
    resto = `${resto.slice(0, mencion.index)} ${resto.slice(mencion.index + mencion[0].length)}`.replace(/\s+/g, ' ').trim();
    if (!responsable) mencionSinPersona = mencion[1];
  }
  let duracion = null;
  const tramo = resto.match(DURACION);
  if (tramo && tramo.index > 0) {
    const cantidad = Number(tramo[1]);
    const enSemanas = /^s/i.test(tramo[2]);
    if (cantidad > 0) {
      duracion = { dias: enSemanas ? cantidad * 5 : cantidad, texto: enSemanas ? `${cantidad} ${cantidad === 1 ? 'semana' : 'semanas'}` : `${cantidad} ${cantidad === 1 ? 'día' : 'días'}` };
      resto = resto.slice(0, tramo.index).trim();
    }
  }
  return { nombre: resto, duracion, responsable, mencionSinPersona };
}

// La misma línea con fechas y personas dichas como en Notas (dueño, 25 dic 2026):
// "Informe final, 18 a 22 ene, Andrés". Lo que no se entiende queda en el nombre.
export function crearLectorDeEntrada(data, proyectoId, hoy, responsables) {
  const leer = crearLectorDeMicro(data, proyectoId, hoy);
  return (texto) => {
    const entrada = interpretarEntrada(texto, responsables);
    const leida = leer(entrada.nombre);
    const responsable = entrada.responsable ?? responsables.find((r) => leida.responsableIds.includes(r.id)) ?? null;
    if (!leida.fecha && !leida.responsableIds.length) return { ...entrada, escrita: null };
    const dicho = entrada.nombre.slice(leida.nombre.length);
    const escrita = !leida.fecha ? null
      : leida.dias > 1 ? { inicio: leida.fecha, fin: finHabil(leida.fecha, leida.dias, null) }
        : /\bhasta\b/i.test(dicho) ? { hasta: leida.fecha } : { inicio: leida.fecha };
    return { ...entrada, nombre: leida.nombre, responsable, escrita };
  };
}

// Las fechas de lo nuevo con lo que se escribió: manda sobre lo dibujado. "Hasta
// el 22" fija el final y deja el inicio sugerido, si cabe.
export function fechasConLoEscrito(escrita, dibujo, calcular) {
  if (!escrita) return calcular(dibujo);
  if (!escrita.hasta) return calcular(escrita);
  const sugeridas = calcular(null);
  return calcular({ inicio: sugeridas && sugeridas.inicio <= escrita.hasta ? sugeridas.inicio : escrita.hasta, fin: escrita.hasta });
}

// El texto con la persona elegida en lugar de la mención que no se reconoció.
export function conPersonaElegida(texto, persona, responsables) {
  const nombre = persona.nombre.split(/\s+/)[0];
  const mencion = personaPorMencion(nombre, responsables)?.id === persona.id ? nombre : persona.iniciales;
  return String(texto).replace(PERSONA, (todo) => `${/^\s/.test(todo) ? ' ' : ''}@${mencion}`);
}

// ---------- fechas de lo que se va a crear ----------
// Como al mover una barra, no empieza ni termina en un día que no se trabaja.
function enHabiles(dibujo, feriados) {
  const inicio = siguienteHabil(dibujo.inicio, feriados);
  let { fin } = dibujo;
  while (fin > inicio && !esDiaHabil(fin, feriados)) fin = addDays(fin, -1);
  return { inicio, fin: fin < inicio ? inicio : fin };
}

// `dibujo` = { inicio, fin? }: lo marcado sobre los días. Sin fin, el inicio
// queda fijo y la duración sale de lo escrito o de la sugerencia.
// Con `hoy`, lo sugerido nunca empieza en un día que ya pasó.
export function fechasNuevaMacro({ etapa, macrosEtapa = [], duracion = null, dibujo = null, hoy = null, feriados }) {
  if (dibujo?.inicio && dibujo?.fin && !duracion) return enHabiles(dibujo, feriados);
  const ultimoFin = macrosEtapa.map((macro) => macro.fin).filter(Boolean).sort().pop();
  let base = ultimoFin ? addDays(ultimoFin, 1) : etapa?.inicio;
  if (base && hoy && base < hoy) base = hoy;
  if (!dibujo?.inicio && !base) return null;
  const inicio = siguienteHabil(dibujo?.inicio ?? base, feriados);
  return { inicio, fin: finHabil(inicio, duracion?.dias ?? DIAS_MACRO_SUGERIDOS, feriados) };
}

export function fechasNuevaMicro({ macro, microsMacro = [], duracion = null, dibujo = null, hoy = null, feriados }) {
  const propuesta = dibujo?.inicio ?? fechaParaNuevaMicro(macro, microsMacro, hoy, feriados) ?? macro?.inicio;
  if (!propuesta) return null;
  const fecha = siguienteHabil(propuesta, dibujo?.inicio ? null : feriados);
  const pedidos = duracion?.dias ?? (dibujo?.fin ? diasHabiles(fecha, dibujo.fin, null) : 1);
  const dias = Math.min(MAX_DIAS_MICRO, Math.max(1, pedidos));
  return { fecha, dias, inicio: fecha, fin: finHabil(fecha, dias, null), recortada: pedidos > MAX_DIAS_MICRO };
}

// La misma micro sin pasar del último día de su macro, para dejar la entrega
// donde estaba (la entrega cae el día que termina la macro): empieza antes y, si
// la macro es muy corta, dura menos.
export function fechasSinAlargar(macro, dias) {
  const habil = (dia) => esDiaHabil(dia, null);
  let fin = macro.fin;
  while (fin > macro.inicio && !habil(fin)) fin = addDays(fin, -1);
  let fecha = fin;
  let cuenta = 1;
  for (let dia = addDays(fin, -1); cuenta < dias && dia >= macro.inicio; dia = addDays(dia, -1)) {
    if (habil(dia)) { fecha = dia; cuenta += 1; }
  }
  return { fecha, dias: cuenta, inicio: fecha, fin };
}

// `paralelaA`: la fase con la que empieza a la vez (las fases pueden ir en
// paralelo); sin ella, empieza al terminar la última.
export function fechasNuevaFase({ etapas = [], duracion = null, dibujo = null, hoy, paralelaA = null, feriados }) {
  if (dibujo?.inicio && dibujo?.fin && !duracion) return enHabiles(dibujo, feriados);
  const companera = paralelaA ? etapas.find((etapa) => etapa.id === paralelaA) : null;
  if (companera && !dibujo?.inicio) {
    return { inicio: companera.inicio, fin: duracion ? finHabil(companera.inicio, duracion.dias, feriados) : companera.fin };
  }
  const ultimoFin = etapas.map((etapa) => etapa.fin).filter(Boolean).sort().pop();
  const despues = ultimoFin ? addDays(ultimoFin, 1) : hoy;
  const inicio = siguienteHabil(dibujo?.inicio ?? (hoy && despues < hoy ? hoy : despues), feriados);
  return { inicio, fin: finHabil(inicio, duracion?.dias ?? DIAS_FASE_SUGERIDOS, feriados) };
}

// ---------- crear ----------
// Lo creado nunca queda fuera de su contenedor: si la macro sale de su fase,
// la fase se alarga; si la micro sale de su macro, la macro se alarga.
const extenderFase = (proyectoId, etapaId, inicio, fin) => (d) => {
  const etapa = d.proyectos.find((p) => p.id === proyectoId)?.etapas?.find((item) => item.id === etapaId);
  if (!etapa || (inicio >= etapa.inicio && fin <= etapa.fin)) return d;
  return updSub(proyectoId, 'etapas', etapaId, {
    inicio: inicio < etapa.inicio ? inicio : etapa.inicio,
    fin: fin > etapa.fin ? fin : etapa.fin,
  })(d);
};
const extenderMacro = (macroId, inicio, fin) => (d) => {
  const macro = d.macros.find((item) => item.id === macroId);
  if (!macro || (inicio >= macro.inicio && fin <= macro.fin)) return d;
  const nuevoInicio = inicio < macro.inicio ? inicio : macro.inicio;
  const nuevoFin = fin > macro.fin ? fin : macro.fin;
  const conMacro = updMacro(macroId, { inicio: nuevoInicio, fin: nuevoFin }, { motivo: 'Se alargó para incluir una micro nueva' })(d);
  return macro.etapaId ? extenderFase(macro.proyectoId, macro.etapaId, nuevoInicio, nuevoFin)(conMacro) : conMacro;
};

// tipo: 'macro' | 'micro' | 'fase'. Devuelve un mutador.
export const crearEnCronograma = ({ tipo, proyectoId, etapaId = null, macroId = null, nombre, responsableIds = [], fechas }) => (d) => {
  const limpio = String(nombre ?? '').trim();
  if (!limpio || !fechas) return d;
  if (tipo === 'fase') return addEtapa(proyectoId, { nombre: limpio, inicio: fechas.inicio, fin: fechas.fin })(d);
  if (tipo === 'macro') {
    const siguiente = addMacro({ proyectoId, etapaId, nombre: limpio, inicio: fechas.inicio, fin: fechas.fin, responsableIds })(d);
    return siguiente === d ? d : extenderFase(proyectoId, etapaId, fechas.inicio, fechas.fin)(siguiente);
  }
  const macro = d.macros.find((item) => item.id === macroId);
  const equipo = responsableIds.length ? responsableIds : (macro?.responsableIds ?? (macro?.responsableId ? [macro.responsableId] : []));
  const siguiente = addMicro({ proyectoId, macroId, nombre: limpio, fecha: fechas.fecha, dias: fechas.dias, responsableIds: equipo })(d);
  return siguiente === d ? d : extenderMacro(macroId, fechas.inicio, fechas.fin)(siguiente);
};

// Mueve una fase entera con sus macros y micros `dias` días (las micros que
// caen en un día que no se trabaja pasan al siguiente, y su macro y la fase las
// siguen cubriendo). Sirve para ponerla en paralelo.
export const moverFase = (proyectoId, etapaId, dias) => (d) => {
  const etapa = d.proyectos.find((p) => p.id === proyectoId)?.etapas?.find((item) => item.id === etapaId);
  if (!etapa || !dias) return d;
  const feriados = feriadosSet(d);
  const nota = { motivo: `Se movió la fase "${etapa.nombre}"` };
  let siguiente = d;
  let ultimo = addDays(etapa.fin, dias);
  for (const macro of d.macros.filter((m) => m.proyectoId === proyectoId && m.etapaId === etapaId)) {
    const suyas = d.micros.filter((mi) => mi.macroId === macro.id).map((mi) => ({ ...mi, fecha: siguienteHabil(addDays(mi.fecha, dias), feriados) }));
    const inicio = addDays(macro.inicio, dias);
    const dentro = suyas.filter((mi) => rangoMicro(d.micros.find((x) => x.id === mi.id)).fin <= macro.fin).map((mi) => rangoMicro(mi).fin);
    const fin = [addDays(macro.fin, dias), ...dentro].sort().at(-1);
    if (macro.fin <= etapa.fin && fin > ultimo) ultimo = fin;
    siguiente = updMacro(macro.id, { inicio, fin }, nota)(siguiente);
    for (const micro of suyas) siguiente = updMicro(micro.id, { fecha: micro.fecha }, nota)(siguiente);
  }
  return updSub(proyectoId, 'etapas', etapaId, { inicio: addDays(etapa.inicio, dias), fin: ultimo })(siguiente);
};

// ---------- vínculos (lo que va después de qué) ----------
const actividadDe = (d, { kind, id }) => (kind === 'macro' ? d.macros : kind === 'micro' ? d.micros : [])
  .find((item) => item.id === id) ?? null;
const porClave = (d, clave) => {
  const [kind, id] = String(clave ?? '').split(':');
  return actividadDe(d, { kind, id });
};

// Por qué no se puede unir, o null si se puede.
export function motivoVinculoInvalido(d, origen, destino) {
  if (!origen || !destino) return 'Suelta el vínculo sobre otra barra.';
  if (origen.kind === destino.kind && origen.id === destino.id) return 'Una actividad no puede ir después de sí misma.';
  const a = actividadDe(d, origen);
  const b = actividadDe(d, destino);
  if (!a || !b) return 'Suelta el vínculo sobre una macro o una micro.';
  if (a.proyectoId !== b.proyectoId) return 'Solo se unen actividades del mismo proyecto.';
  // Si el origen ya depende (directa o indirectamente) del destino, se cerraría un círculo.
  const claveDestino = claveActividadCronograma(destino.kind, destino.id);
  const visitadas = new Set();
  let cursor = a.predecesoraClave ?? null;
  while (cursor && !visitadas.has(cursor)) {
    if (cursor === claveDestino) return `"${a.nombre}" ya va después de "${b.nombre}".`;
    visitadas.add(cursor);
    cursor = porClave(d, cursor)?.predecesoraClave ?? null;
  }
  return null;
}

export const vincularEnCronograma = ({ origen, destino }) => (d) => {
  if (motivoVinculoInvalido(d, origen, destino)) return d;
  const patch = { predecesoraClave: claveActividadCronograma(origen.kind, origen.id) };
  return destino.kind === 'macro' ? updMacro(destino.id, patch)(d) : updMicro(destino.id, patch)(d);
};

export const quitarVinculo = (destino) => (d) => (destino.kind === 'macro'
  ? updMacro(destino.id, { predecesoraClave: null })(d)
  : updMicro(destino.id, { predecesoraClave: null })(d));

// El destino empieza antes de que termine el origen.
export function vinculoEnConflicto(d, origen, destino) {
  const a = actividadDe(d, origen);
  const b = actividadDe(d, destino);
  if (!a || !b) return false;
  return inicioDeActividad(destino.kind, b) <= finDeActividad(origen.kind, a);
}

// Mueve el destino al día hábil siguiente al fin del origen, con su duración en
// días hábiles. Una macro lleva sus micros abiertas, cada una en su mismo lugar.
export const moverAContinuacion = ({ origen, destino }) => (d) => {
  const a = actividadDe(d, origen);
  const b = actividadDe(d, destino);
  if (!a || !b) return d;
  const feriados = feriadosSet(d);
  const inicio = siguienteHabil(addDays(finDeActividad(origen.kind, a), 1), feriados);
  if (destino.kind === 'macro') {
    const fin = finHabil(inicio, diasHabiles(b.inicio, b.fin, feriados), feriados);
    let movida = updMacro(b.id, { inicio, fin })(d);
    if (movida === d) return d;
    for (const micro of d.micros.filter((mi) => mi.macroId === b.id && mi.fecha && mi.estado !== 'hecha')) {
      const fecha = finHabil(inicio, diasHabiles(b.inicio, micro.fecha, feriados), feriados);
      movida = updMicro(micro.id, { fecha }, { motivo: `Se movió la macro "${b.nombre}"` })(movida);
      movida = extenderMacro(b.id, fecha, finHabil(fecha, micro.dias ?? 1, null))(movida);
    }
    return b.etapaId ? extenderFase(b.proyectoId, b.etapaId, inicio, fin)(movida) : movida;
  }
  const movida = updMicro(b.id, { fecha: inicio })(d);
  return b.macroId ? extenderMacro(b.macroId, inicio, finHabil(inicio, b.dias ?? 1, null))(movida) : movida;
};

// ---------- plantillas ----------
// Cada macro dura `dias` hábiles y empieza al terminar la anterior; `junto`
// la pone en paralelo con la macro anterior (mismas fechas y misma
// predecesora). `evento`: un día que habilita lo siguiente.
export const PLANTILLAS_CRONOGRAMA = Object.freeze([
  {
    id: 'encuesta',
    nombre: 'Estudio por encuesta',
    detalle: 'Cuatro fases con sus macros, dependencias y tres entregables.',
    fases: [
      { nombre: 'Planificación e insumos', macros: [
        { nombre: 'Reunión de inicio con el cliente', dias: 1, evento: true },
        { nombre: 'Diseño del instrumento', dias: 8 },
        { nombre: 'Revisión del instrumento con el cliente', dias: 5, entregable: 'Instrumento aprobado' },
        { nombre: 'Programación del cuestionario', dias: 4 },
      ] },
      { nombre: 'Trabajo de campo', macros: [
        { nombre: 'Capacitación de encuestadores', dias: 1, evento: true },
        { nombre: 'Piloto', dias: 3 },
        { nombre: 'Trabajo de campo', dias: 20 },
        { nombre: 'Supervisión de campo', junto: true },
      ] },
      { nombre: 'Procesamiento', macros: [
        { nombre: 'Limpieza y validación de la base', dias: 5, entregable: 'Base de datos final' },
        { nombre: 'Codificación de preguntas abiertas', junto: true },
        { nombre: 'Tablas de resultados', dias: 5 },
      ] },
      { nombre: 'Informe y cierre', macros: [
        { nombre: 'Redacción del informe', dias: 10 },
        { nombre: 'Revisión y ajustes del informe', dias: 5, entregable: 'Informe final' },
        { nombre: 'Presentación de resultados', dias: 1, evento: true },
      ] },
    ],
  },
  {
    id: 'fases',
    nombre: 'Solo las fases',
    detalle: 'Las cuatro fases de una encuesta, vacías, para llenarlas a tu manera.',
    fases: [
      { nombre: 'Planificación e insumos', dias: 15 },
      { nombre: 'Trabajo de campo', dias: 25 },
      { nombre: 'Procesamiento', dias: 10 },
      { nombre: 'Informe y cierre', dias: 15 },
    ],
  },
]);

// Calcula las fechas de una plantilla desde `inicio`, sin tocar los datos.
// Cada macro lleva `indice` (su lugar en la plantilla) y `despuesDe` (el
// índice de su predecesora, que puede estar en otra fase).
// Con `hasta` (la fecha final del proyecto), si la plantilla no cabe, cada
// duración se acorta en la misma proporción (los eventos siguen de un día).
// `plantillaId` puede ser también la plantilla misma (p. ej. una plantilla de
// ciclo convertida por lib/plantillas-ciclo.js).
export function planDePlantilla(plantillaId, inicio, { hasta = null, feriados } = {}) {
  const plantilla = plantillaId && typeof plantillaId === 'object'
    ? plantillaId : PLANTILLAS_CRONOGRAMA.find((item) => item.id === plantillaId);
  if (!plantilla || !inicio) return null;
  const completo = calcularPlantilla(plantilla, inicio, 1, feriados);
  if (!hasta || hasta >= completo.fin || hasta < completo.inicio) return completo;
  const factor = diasHabiles(completo.inicio, hasta, feriados) / diasHabiles(completo.inicio, completo.fin, feriados);
  return { ...calcularPlantilla(plantilla, inicio, factor, feriados), encajado: true };
}

function calcularPlantilla(plantilla, inicio, factor, feriados) {
  const duracion = (dias) => Math.max(1, Math.floor(dias * factor));
  let cursor = siguienteHabil(inicio, feriados);
  let anterior = null;
  const fases = plantilla.fases.map((fase, f) => {
    if (!fase.macros) {
      const fin = finHabil(cursor, duracion(fase.dias), feriados);
      const resultado = { nombre: fase.nombre, inicio: cursor, fin, macros: [] };
      cursor = siguienteHabil(addDays(fin, 1), feriados);
      return resultado;
    }
    const macros = [];
    fase.macros.forEach((macro, m) => {
      const indice = `${f}.${m}`;
      if (macro.junto && anterior) {
        macros.push({ ...macro, indice, inicio: anterior.inicio, fin: anterior.fin, despuesDe: anterior.despuesDe });
        return;
      }
      const fin = finHabil(cursor, macro.evento ? 1 : duracion(macro.dias), feriados);
      const resultado = { ...macro, indice, inicio: cursor, fin, despuesDe: anterior?.indice ?? null };
      macros.push(resultado);
      anterior = resultado;
      cursor = siguienteHabil(addDays(fin, 1), feriados);
    });
    return {
      nombre: fase.nombre,
      inicio: macros.map((m) => m.inicio).sort()[0],
      fin: macros.map((m) => m.fin).sort().pop(),
      macros,
    };
  });
  return {
    plantilla,
    fases,
    inicio: fases[0]?.inicio ?? null,
    fin: fases.map((fase) => fase.fin).sort().pop() ?? null,
    macros: fases.reduce((total, fase) => total + fase.macros.length, 0),
    entregables: fases.reduce((total, fase) => total + fase.macros.reduce((suma, m) => suma + entregablesDeMacro(m).length, 0), 0),
  };
}

// Entregables que trae una macro de la plantilla: `entregable` (uno, las
// plantillas de cronograma) o `entregables` (varios, las de ciclo). Cada uno
// con una clave para poder quitarlo antes de aplicar.
export function entregablesDeMacro(macro) {
  const nombres = Array.isArray(macro?.entregables) ? macro.entregables : macro?.entregable ? [macro.entregable] : [];
  const base = macro?.pasoId ?? macro?.indice;
  return nombres
    .map((nombre, i) => ({ clave: `${base}:${i}`, nombre: String(nombre ?? '').trim() }))
    .filter((item) => item.nombre);
}

// Aplica la plantilla al proyecto: fases, macros con su predecesora y los
// entregables de la plantilla. Devuelve un mutador.
// `plantilla`: en lugar de `plantillaId`, una plantilla ya armada.
// `reparto`: { indice de la macro: personaId }, para que cada una nazca con quien
// la hará; las que no están quedan sin asignar. Sin él, `responsableIds` en todas.
// `sinEntregables`: claves (entregablesDeMacro) de los que no van.
// Las macros de una plantilla de ciclo traen además su carpeta de Drive, su
// enlace y `esperaA`: el paso cuyo entregable debe estar aprobado antes.
export const aplicarPlantilla = ({ plantillaId, plantilla = null, proyectoId, inicio, hasta = null, responsableIds = [], reparto = null, sinEntregables = [] }) => (d) => {
  const plan = planDePlantilla(plantilla ?? plantillaId, inicio, { hasta, feriados: feriadosSet(d) });
  if (!plan) return d;
  const quitar = new Set(sinEntregables);
  let siguiente = d;
  const idPorIndice = new Map();
  const entregablePorPaso = new Map();
  const esperas = [];
  for (const fase of plan.fases) {
    const antes = siguiente;
    siguiente = addEtapa(proyectoId, { nombre: fase.nombre, inicio: fase.inicio, fin: fase.fin })(siguiente);
    if (siguiente === antes) return d;
    const etapaId = siguiente.proyectos.find((p) => p.id === proyectoId).etapas.at(-1).id;
    for (const macro of fase.macros) {
      const quienes = reparto ? [reparto[macro.indice]].filter(Boolean) : responsableIds;
      const predecesora = macro.despuesDe ? idPorIndice.get(macro.despuesDe) : null;
      siguiente = addMacro({
        proyectoId, etapaId, nombre: macro.nombre, inicio: macro.inicio, fin: macro.fin, responsableIds: quienes,
        evento: macro.evento === true,
        predecesoraClave: predecesora ? claveActividadCronograma('macro', predecesora) : null,
      })(siguiente);
      const creada = siguiente.macros.at(-1);
      idPorIndice.set(macro.indice, creada.id);
      if (macro.carpeta != null || macro.enlace) {
        siguiente = fijarCarpetaActividad({ kind: 'macro', id: creada.id, carpeta: macro.carpeta ?? null, enlace: macro.enlace ?? null })(siguiente);
      }
      if (macro.esperaA) esperas.push({ macroId: creada.id, pasoId: macro.esperaA });
      entregablesDeMacro(macro).forEach(({ clave, nombre }, i) => {
        if (quitar.has(clave)) return;
        siguiente = addEntregable(proyectoId, { nombre, fecha: macro.fin, macroId: creada.id, responsableIds: quienes })(siguiente);
        const entregable = siguiente.proyectos.find((p) => p.id === proyectoId).entregables.at(-1);
        if (macro.carpeta != null) siguiente = fijarCarpetaEntregable({ proyectoId, entregableId: entregable.id, carpeta: macro.carpeta })(siguiente);
        // La espera va al primer entregable del paso; si se quitó, no se
        // pasa a otro.
        if (macro.pasoId && i === 0) entregablePorPaso.set(macro.pasoId, entregable.id);
      });
    }
  }
  // Un paso que espera a otro: espera la aprobación del primer entregable de
  // ese paso. Si se quitó ese entregable, no espera nada.
  for (const { macroId, pasoId } of esperas) {
    const entregableId = entregablePorPaso.get(pasoId);
    if (entregableId) siguiente = fijarEsperaAprobacion({ kind: 'macro', id: macroId, entregableId })(siguiente);
  }
  return siguiente;
};
