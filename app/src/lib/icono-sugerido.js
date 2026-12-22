// Icono de un proyecto que no eligió uno. Antes todos nacían con la misma
// carpeta y en el chat, el menú de proyectos o Cómo van no se distinguían
// (Gonzalo, 18 dic: «cada proyecto debería tener su propio icono»). Se sugiere
// por el tema que dice el nombre (solo el nombre: varias vistas reciben el
// proyecto sin su cliente y el icono debe ser el mismo en todas); si no dice nada reconocible, se
// toma uno neutro según el nombre, para que dos proyectos no queden iguales.
// Solo iconos de la selección base: se pintan sin cargar el catálogo entero.
import { ICONOS_PROYECTO_BASE } from './iconos-proyecto-base.js';

export const ICONO_GENERICO = 'FolderKanban';

// El orden importa: lo más específico primero («Medios institucionales» es de
// medios, no de una institución).
const TEMAS = [
  [/\b(acnur|refugiad|migra|desplazad|asilo)/, 'HeartHandshake'],
  [/\b(hostigamiento|acoso|violencia|genero|proteccion|seguridad|denuncia)/, 'Shield'],
  [/\b(medios|prensa|comunicacion|noticia|periodis|radio|television)/, 'Megaphone'],
  [/\b(acreditacion|universi|educa|escuela|colegio|docente|estudiante|aprendizaje)/, 'GraduationCap'],
  [/\b(salud|hospital|clinic|medic|nutricion|vacuna)/, 'Stethoscope'],
  [/\b(nin[oa]s?|ninez|infancia|infantil|adolescen)/, 'Baby'],
  [/\b(transporte|movilidad|transito|vial)/, 'Bus'],
  [/\b(miner)/, 'Pickaxe'],
  [/\b(agro|agricult|rural|cosecha|ganader)/, 'Wheat'],
  [/\b(pesca|pesquer)/, 'Fish'],
  [/\b(agua|saneamiento|rio|cuenca)/, 'Waves'],
  [/\b(ambient|forest|bosque|clima(?! laboral))/, 'TreePine'],
  [/\b(financ|credito|ahorro|dinero|efectivo|transferencia|cbi|pago)/, 'Coins'],
  [/\b(vot|elector|electoral)/, 'Vote'],
  [/\b(justicia|judicial|legal|ley)/, 'Scale'],
  [/\b(mercado|comerci|tienda|consumo|marca)/, 'Store'],
  [/\b(vivienda|hogar|hogares|barrio)/, 'Home'],
  [/\b(telefon|llamada|call|contact center)/, 'Phone'],
  [/\b(digital|internet|tecnolog|telecom)/, 'Radio'],
  [/\b(laboral|empleo|trabajador|empresa|corporacion)/, 'Building2'],
  [/\b(satisfaccion|encuesta|opinion)/, 'ClipboardList'],
  [/\b(evaluacion|impacto|monitoreo|linea base)/, 'ChartNoAxesCombined'],
  [/\b(capacitacion|formacion|curso|taller)/, 'BookOpen'],
  [/\b(herramienta|plantilla|proceso|mejora)/, 'Wrench'],
  [/\b(municip|gobierno|ministerio|institucion|estado|public)/, 'Landmark'],
];

const NEUTROS = ['ClipboardList', 'ChartPie', 'BarChart3', 'Microscope', 'Compass', 'ChartNoAxesCombined', 'Globe', 'MapPinned'];

const normalizar = (texto) => String(texto ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

function hash(texto) {
  let h = 0;
  for (const c of texto) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

export function sugerirIcono({ nombre = '' } = {}) {
  const texto = normalizar(nombre);
  for (const [patron, icono] of TEMAS) {
    if (patron.test(texto) && ICONOS_PROYECTO_BASE[icono]) return icono;
  }
  return NEUTROS[hash(normalizar(nombre)) % NEUTROS.length];
}

// Icono que se pinta: el elegido; si quedó la carpeta genérica (o no hay
// ninguno guardado), el sugerido. `null` explícito es «solo el punto».
export function iconoDeProyecto(proyecto) {
  if (!proyecto) return null;
  const { icono } = proyecto;
  if (icono === null) return null;
  if (icono && icono !== ICONO_GENERICO) return icono;
  if (!proyecto.nombre) return icono ?? null;
  return sugerirIcono(proyecto);
}
