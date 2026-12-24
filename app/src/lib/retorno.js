// Ir y volver (R1 del loop de proyectos). Cuando un botón lleva a un
// lugar concreto de otra sección («Ir al cronograma», «Ver entregable»), se
// guarda de dónde se vino para poder volver con un clic. Cambiar de sección
// por cuenta propia (riel, menú, pestañas, selector de proyecto) no es un
// salto: vacía la pila. Aquí solo la lógica pura; el Shell la conecta.
import { findNavigationModule, findNavigationSection } from '../app/navigation.js';

export const TOPE_RETORNO = 5;
export const CLAVE_RETORNO = 'arttracker:retorno';

// «/proyectos/p-1/cronograma?x=1» → { moduleId, sectionId, projectId }.
export function seccionDeRuta(ruta = '') {
  const pathname = String(ruta).split('?')[0].split('#')[0];
  const segmentos = pathname.split('/').filter(Boolean);
  const moduleId = segmentos[0];
  if (!findNavigationModule(moduleId)) return null;
  const projectId = moduleId === 'proyectos' && segmentos[1] ? decodeURIComponent(segmentos[1]) : null;
  const sectionId = moduleId === 'proyectos' ? segmentos[2] : segmentos[1];
  const seccion = findNavigationSection(moduleId, sectionId);
  return seccion ? { moduleId, sectionId, projectId, label: seccion.label } : null;
}

// La sección como lugar: el mismo lugar aunque cambie un filtro de la URL.
export function lugarDeRuta(ruta = '') {
  const seccion = seccionDeRuta(ruta);
  if (!seccion) return String(ruta).split('?')[0];
  return [seccion.moduleId, seccion.projectId, seccion.sectionId].filter(Boolean).join('/');
}

// Cómo se nombra el lugar al que se vuelve: «Todos los proyectos»,
// «Cronograma de SAT-2026». `nombres`: los de la vista del equipo («Mi día»).
export function etiquetaDeRuta(ruta, proyectos = [], nombres = {}) {
  const seccion = seccionDeRuta(ruta);
  if (!seccion) return 'la vista anterior';
  const label = nombres[`${seccion.moduleId}:${seccion.sectionId}`] ?? seccion.label;
  if (!seccion.projectId) return label;
  const proyecto = proyectos.find((item) => item.id === seccion.projectId);
  const nombre = proyecto?.codigo || proyecto?.nombre;
  return nombre ? `${label} de ${nombre}` : label;
}

// Un salto: se apila de dónde se vino y a qué lugar se fue.
export function apilar(pila, { origen, etiqueta, scroll = [], destino }) {
  const entrada = { origen, etiqueta, scroll, lugarDestino: lugarDeRuta(destino) };
  return [...(Array.isArray(pila) ? pila : []), entrada].slice(-TOPE_RETORNO);
}

// Al llegar a un lugar: si es el destino del último salto, la pila sigue; si
// es otro (cambio voluntario de sección), se vacía. Filtros y modos dentro del
// mismo lugar no cuentan como cambio.
//
// Un salto que el destino corrige al llegar (una sección que no aplica al
// proyecto lo manda a otra, con el mismo estado de salto) mueve el destino del
// último salto: si no, el primer filtro que se tocara allí vaciaría la pila.
export function pilaAlLlegar(pila, ruta, { esSalto = false, esRetorno = false } = {}) {
  const lista = Array.isArray(pila) ? pila : [];
  if (esSalto && lista.length) {
    const ultimo = lista.at(-1);
    const lugar = lugarDeRuta(ruta);
    return ultimo.lugarDestino === lugar || lugarDeRuta(ultimo.origen) === lugar
      ? lista
      : [...lista.slice(0, -1), { ...ultimo, lugarDestino: lugar }];
  }
  if (esRetorno || !lista.length) return lista;
  return lista.at(-1).lugarDestino === lugarDeRuta(ruta) ? lista : [];
}

export function leerPila(almacen = globalThis.sessionStorage) {
  try {
    const valor = JSON.parse(almacen?.getItem(CLAVE_RETORNO) ?? '[]');
    return Array.isArray(valor)
      ? valor.filter((e) => e && typeof e.origen === 'string' && typeof e.etiqueta === 'string').slice(-TOPE_RETORNO)
      : [];
  } catch {
    return [];
  }
}

export function guardarPila(pila, almacen = globalThis.sessionStorage) {
  try {
    almacen?.setItem(CLAVE_RETORNO, JSON.stringify(pila));
  } catch {
    // Sin almacenamiento de sesión: el retorno dura solo mientras la vista.
  }
}

// Qué señalar al llegar, leído de la dirección del enlace: la mayoría ya dice
// su elemento (?entregable=, ?control=, ?actividad=macro:id…). Así cada enlace
// migrado a irA señala sin código extra.
const PARAMETRO_DESTACABLE = {
  entregable: 'entregable',
  control: 'control',
  riesgo: 'riesgo',
  entrada: 'entrada',
  evento: 'evento',
  persona: 'persona',
  oportunidad: 'oportunidad',
};
export function destacarDeRuta(ruta = '', nombre = null) {
  const consulta = String(ruta).split('?')[1];
  if (!consulta) return null;
  const params = new URLSearchParams(consulta.split('#')[0]);
  const actividad = params.get('actividad');
  if (actividad && /^(macro|micro):./.test(actividad)) {
    const [tipo, ...resto] = actividad.split(':');
    return { tipo, id: resto.join(':'), nombre };
  }
  for (const [param, tipo] of Object.entries(PARAMETRO_DESTACABLE)) {
    const id = params.get(param);
    if (id) return { tipo, id, nombre };
  }
  return null;
}
