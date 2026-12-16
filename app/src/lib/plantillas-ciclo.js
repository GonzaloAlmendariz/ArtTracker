// Plantillas de ciclo de estudio (tanda 5, «Hecho a tu medida»): los pasos
// por los que pasa cada estudio, de la propuesta al cierre. Cada paso es una
// macro con su carpeta de Drive (número del mapa, lib/drive-mapa.js) y, si la
// pieza vive fuera, su enlace; puede traer entregables por defecto y esperar
// a que el entregable de otro paso esté aprobado (lib/aprobacion-final.js).
// Un estudio nuevo nace con su cronograma armado con aplicarPlantilla
// (lib/constructor-cronograma.js).
//
// Se guardan en catalogos.plantillasCiclo y las edita coordinación en
// Ajustes del espacio. Sin plantillas guardadas vale la de partida, que otro
// equipo cambia por la suya. Nada de nombres de personas, clientes ni
// herramientas: los enlaces se ponen en los datos.
//
// Plantilla: { id, nombre, detalle?, pasos: [Paso] }
// Paso: { id, nombre, fase?, dias, evento?, junto?, carpeta?, enlace?,
//         entregables?: [nombre], esperaA?: pasoId, pasos?: [texto] }
// `pasos`: la lista para marcar con que nace la macro (lib/pasos.js).
import { normalizarCarpeta, enlaceExterno } from './drive-versiones.js';
import { MAX_PASOS, textoDePaso } from './pasos.js';

const texto = (v, max) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
const lista = (v) => (Array.isArray(v) ? v : []);
const ID = /^[\w-]{1,40}$/;
const idDe = (nombre) => texto(nombre, 40).toLocaleLowerCase('es').normalize('NFD').replace(/\p{M}/gu, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const MAX_PASOS_CICLO = 30;
export const MAX_PLANTILLAS_CICLO = 12;
export const MAX_DIAS_PASO = 120;

// La plantilla de partida: nueve pasos, las carpetas 1 a 5 del mapa de
// partida, tres entregables y campo esperando al instrumento.
export const PLANTILLA_CICLO_POR_DEFECTO = Object.freeze({
  id: 'ciclo-estudio',
  nombre: 'Ciclo de estudio',
  detalle: 'Nueve pasos de la propuesta al cierre, cada uno con su carpeta.',
  pasos: Object.freeze([
    { id: 'propuesta', nombre: 'Propuesta', fase: 'Diseño', dias: 5, carpeta: 1 },
    { id: 'instrumento', nombre: 'Instrumento', fase: 'Diseño', dias: 10, carpeta: 2, entregables: ['Instrumento aprobado'] },
    { id: 'listado', nombre: 'Listado', fase: 'Diseño', dias: 5, carpeta: 1 },
    { id: 'bases', nombre: 'Bases', fase: 'Preparación del campo', dias: 5, carpeta: 3 },
    { id: 'capacitacion', nombre: 'Capacitación', fase: 'Preparación del campo', dias: 2, carpeta: 3 },
    { id: 'campo', nombre: 'Campo', fase: 'Trabajo de campo', dias: 15, carpeta: 3, esperaA: 'instrumento' },
    { id: 'limpieza', nombre: 'Limpieza', fase: 'Procesamiento', dias: 8, carpeta: 4, entregables: ['Base final'] },
    { id: 'entregables', nombre: 'Entregables', fase: 'Informe y cierre', dias: 10, carpeta: 5, entregables: ['Informe final'] },
    { id: 'cierre', nombre: 'Cierre', fase: 'Informe y cierre', dias: 2 },
  ].map((paso) => Object.freeze(paso))),
});

function normalizarPaso(paso, vistos) {
  const nombre = texto(paso?.nombre, 120);
  if (!nombre) return null;
  let id = typeof paso?.id === 'string' && ID.test(paso.id) ? paso.id : idDe(nombre) || 'paso';
  for (let n = 2; vistos.has(id); n += 1) id = `${id.replace(/-\d+$/, '')}-${n}`;
  vistos.add(id);
  const dias = Math.round(Number(paso?.dias));
  const carpeta = normalizarCarpeta(paso?.carpeta);
  const enlace = enlaceExterno(paso?.enlace);
  const fase = texto(paso?.fase, 80);
  const entregables = lista(paso?.entregables).map((e) => texto(e, 120)).filter(Boolean).slice(0, 5);
  const marcables = lista(paso?.pasos).map(textoDePaso).filter(Boolean).slice(0, MAX_PASOS);
  return {
    id,
    nombre,
    ...(fase ? { fase } : {}),
    dias: Number.isFinite(dias) ? Math.min(MAX_DIAS_PASO, Math.max(1, dias)) : 5,
    ...(paso?.evento === true ? { evento: true } : {}),
    ...(paso?.junto === true ? { junto: true } : {}),
    ...(carpeta != null ? { carpeta } : {}),
    ...(enlace ? { enlace } : {}),
    ...(entregables.length ? { entregables } : {}),
    ...(typeof paso?.esperaA === 'string' && paso.esperaA ? { esperaA: paso.esperaA } : {}),
    ...(marcables.length ? { pasos: marcables } : {}),
  };
}

// Una plantilla limpia, o null si no tiene nombre ni pasos. `esperaA` solo
// vale hacia un paso anterior que traiga entregables.
export function normalizarPlantillaCiclo(plantilla) {
  const nombre = texto(plantilla?.nombre, 80);
  if (!nombre) return null;
  const vistos = new Set();
  const pasos = lista(plantilla?.pasos).slice(0, MAX_PASOS_CICLO).map((p) => normalizarPaso(p, vistos)).filter(Boolean);
  if (!pasos.length) return null;
  const anteriores = new Map();
  for (const paso of pasos) {
    if (paso.esperaA && !anteriores.get(paso.esperaA)?.entregables?.length) delete paso.esperaA;
    anteriores.set(paso.id, paso);
  }
  const id = typeof plantilla?.id === 'string' && ID.test(plantilla.id) ? plantilla.id : idDe(nombre) || 'ciclo';
  const detalle = texto(plantilla?.detalle, 200);
  return { id, nombre, ...(detalle ? { detalle } : {}), pasos };
}

// Las plantillas del espacio; sin ninguna guardada, la de partida.
export function plantillasCicloDe(data) {
  const guardadas = data?.catalogos?.plantillasCiclo;
  if (!Array.isArray(guardadas)) return [normalizarPlantillaCiclo(PLANTILLA_CICLO_POR_DEFECTO)];
  const vistos = new Set();
  return guardadas.map(normalizarPlantillaCiclo).filter((p) => p && !vistos.has(p.id) && vistos.add(p.id));
}

// La plantilla de ciclo en el formato de las plantillas de cronograma: los
// pasos seguidos con la misma fase forman una fase; un paso sin fase va en
// la fase del anterior (o en una con el nombre de la plantilla).
export function cicloComoPlantilla(ciclo) {
  const limpio = normalizarPlantillaCiclo(ciclo);
  if (!limpio) return null;
  const fases = [];
  for (const paso of limpio.pasos) {
    const nombreFase = paso.fase ?? fases.at(-1)?.nombre ?? limpio.nombre;
    if (fases.at(-1)?.nombre !== nombreFase) fases.push({ nombre: nombreFase, macros: [] });
    fases.at(-1).macros.push({
      pasoId: paso.id,
      nombre: paso.nombre,
      dias: paso.dias,
      ...(paso.evento ? { evento: true } : {}),
      ...(paso.junto && fases.at(-1).macros.length ? { junto: true } : {}),
      ...(paso.carpeta != null ? { carpeta: paso.carpeta } : {}),
      ...(paso.enlace ? { enlace: paso.enlace } : {}),
      ...(paso.entregables ? { entregables: paso.entregables } : {}),
      ...(paso.esperaA ? { esperaA: paso.esperaA } : {}),
      ...(paso.pasos ? { pasos: paso.pasos } : {}),
    });
  }
  return { id: `ciclo:${limpio.id}`, nombre: limpio.nombre, detalle: limpio.detalle ?? '', fases };
}

// ── Guardar en el catálogo (productores data => data) ────────────────────
const conPlantillas = (d, cambiar) => {
  const actuales = Array.isArray(d?.catalogos?.plantillasCiclo)
    ? d.catalogos.plantillasCiclo
    : [normalizarPlantillaCiclo(PLANTILLA_CICLO_POR_DEFECTO)];
  const siguientes = cambiar(actuales);
  return siguientes === actuales ? d : { ...d, catalogos: { ...d?.catalogos, plantillasCiclo: siguientes } };
};

// Crea o reemplaza (por id) una plantilla.
export const guardarPlantillaCiclo = (plantilla) => (d) => {
  const limpia = normalizarPlantillaCiclo(plantilla);
  if (!limpia) return d;
  return conPlantillas(d, (actuales) => {
    const existe = actuales.some((p) => p?.id === limpia.id);
    if (!existe && actuales.length >= MAX_PLANTILLAS_CICLO) return actuales;
    return existe ? actuales.map((p) => (p?.id === limpia.id ? limpia : p)) : [...actuales, limpia];
  });
};

// Quitar una plantilla no toca los proyectos que nacieron de ella.
export const quitarPlantillaCiclo = (id) => (d) => conPlantillas(d, (actuales) => (
  actuales.some((p) => p?.id === id) ? actuales.filter((p) => p?.id !== id) : actuales
));
