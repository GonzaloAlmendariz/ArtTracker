// Módulos opcionales (núcleo simple, dic 2026). El núcleo de ArtTracker es
// el seguimiento de proyectos: plan, entregables, notas y calendario. Lo demás
// se enciende en Ajustes › Módulos y, apagado, no tiene entrada en el menú ni
// alertas propias. Apagar un módulo nunca toca sus datos: solo los oculta.
//
// La preferencia vive en `data.ajustes.modulos` como { [id]: true }. Lo que no
// está en el mapa cuenta como apagado: así nace una instalación nueva. La
// excepción es un módulo con `porDefecto: true` (Equipo, pedido del dueño el
// 12 dic 2026: «equipo sí es algo que hacemos todo el tiempo»): nace
// encendido y apagarlo se guarda como { [id]: false }.

export const MODULOS_OPCIONALES = Object.freeze([
  Object.freeze({
    id: 'presupuesto',
    titulo: 'Presupuesto y propuesta económica',
    descripcion: 'Monto ofertado, partidas, horas planificadas y reales, y la propuesta económica en la ficha.',
    secciones: Object.freeze(['proyectos:presupuesto']),
    alertas: Object.freeze([]),
  }),
  Object.freeze({
    id: 'riesgos',
    titulo: 'Riesgos y controles',
    descripcion: 'Controles por etapa, matriz de riesgos y datos de cierre del proyecto.',
    secciones: Object.freeze(['proyectos:control-riesgos']),
    alertas: Object.freeze(['control', 'riesgo']),
  }),
  Object.freeze({
    id: 'indicadores',
    titulo: 'Indicadores y oportunidades',
    descripcion: 'Indicadores de la cartera, oportunidades y los datos que les faltan.',
    secciones: Object.freeze(['panorama:indicadores', 'gestion-area:cobertura-datos']),
    alertas: Object.freeze(['oportunidad']),
  }),
  Object.freeze({
    id: 'equipo',
    porDefecto: true,
    titulo: 'Equipo y carga',
    descripcion: 'Carga de cada persona, disponibilidad, proyección, funciones por proyecto y coordinación del equipo.',
    secciones: Object.freeze([
      'panorama:coordinacion',
      'proyectos:roles',
      'equipo:carga-actual',
      'equipo:cobertura',
      'equipo:disponibilidad',
      'equipo:proyeccion-carga',
    ]),
    alertas: Object.freeze(['carga', 'capacidad-futura', 'gobernanza']),
  }),
  Object.freeze({
    // Uso real (dic 2026): se usó una sola vez. Sus registros quedan intactos.
    id: 'cierre-dia',
    titulo: 'Cierre del día del equipo',
    descripcion: 'Al final del día, cada persona marca qué hizo de lo que tenía en curso.',
    secciones: Object.freeze(['panorama:cierre-dia']),
    alertas: Object.freeze([]),
  }),
  Object.freeze({
    id: 'cierre',
    titulo: 'Cierre formal y actas del año',
    descripcion: 'Acta de cierre con resultado y aprendizajes, y el libro de actas del año.',
    secciones: Object.freeze(['gestion-area:cierres-anio']),
    // Finalizar un proyecto sigue pidiendo el acta: la sección no sale en el
    // menú, pero el paso «Finalizado» de la ficha la abre.
    soloMenu: Object.freeze(['proyectos:cierre']),
    alertas: Object.freeze([]),
  }),
]);

const POR_ID = new Map(MODULOS_OPCIONALES.map((modulo) => [modulo.id, modulo]));

const MODULO_DE_SECCION = new Map(MODULOS_OPCIONALES.flatMap((modulo) => (
  modulo.secciones.map((clave) => [clave, modulo.id])
)));

const MODULO_DE_SECCION_EN_MENU = new Map(MODULOS_OPCIONALES.flatMap((modulo) => (
  [...modulo.secciones, ...(modulo.soloMenu ?? [])].map((clave) => [clave, modulo.id])
)));

const MODULO_DE_ALERTA = new Map(MODULOS_OPCIONALES.flatMap((modulo) => (
  modulo.alertas.map((tipo) => [tipo, modulo.id])
)));

export function moduloOpcional(id) {
  return POR_ID.get(id) ?? null;
}

// ¿Está encendido el módulo? Un id que no es opcional siempre lo está.
export function moduloActivo(ajustes, id) {
  if (!POR_ID.has(id)) return true;
  const valor = ajustes?.modulos?.[id];
  if (POR_ID.get(id).porDefecto) return valor !== false;
  return valor === true;
}

export function modulosActivos(ajustes) {
  return new Set(MODULOS_OPCIONALES.filter((modulo) => moduloActivo(ajustes, modulo.id)).map((modulo) => modulo.id));
}

// Módulo opcional al que pertenece una sección de navigation.js, o null si la
// sección es parte del núcleo.
export function moduloDeSeccion(moduleId, sectionId) {
  return MODULO_DE_SECCION.get(`${moduleId}:${sectionId}`) ?? null;
}

export function seccionDisponible(ajustes, moduleId, sectionId) {
  const modulo = moduloDeSeccion(moduleId, sectionId);
  return !modulo || moduloActivo(ajustes, modulo);
}

// ¿Sale la sección en el menú y en la búsqueda? Más estricto que
// seccionDisponible: algunas secciones se abren desde otra vista aunque su
// módulo esté apagado.
export function seccionEnMenu(ajustes, moduleId, sectionId) {
  const modulo = MODULO_DE_SECCION_EN_MENU.get(`${moduleId}:${sectionId}`) ?? null;
  return !modulo || moduloActivo(ajustes, modulo);
}

export function moduloDeAlerta(tipo) {
  return MODULO_DE_ALERTA.get(tipo) ?? null;
}

// Quita las alertas de los módulos apagados. Lo usa calcularAtenciones, así
// la bandeja, el resumen operativo y los informes cuentan lo mismo.
export function filtrarAlertasPorModulos(items, ajustes) {
  return items.filter((item) => {
    const modulo = moduloDeAlerta(item?.tipo);
    return !modulo || moduloActivo(ajustes, modulo);
  });
}

// Producer para `mutate`: enciende o apaga un módulo sin tocar nada más.
export function cambiarModulo(id, activo) {
  return (data) => {
    if (!POR_ID.has(id)) return data;
    const actuales = { ...(data.ajustes?.modulos ?? {}) };
    const porDefecto = POR_ID.get(id).porDefecto === true;
    if (activo === porDefecto) delete actuales[id];
    else actuales[id] = activo;
    return { ...data, ajustes: { ...(data.ajustes ?? {}), modulos: actuales } };
  };
}
