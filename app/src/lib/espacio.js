// Ajustes del espacio: lo que hace que la app hable de una organización sin
// escribir su nombre en el código. Viven en `ajustes.espacio` y los edita solo
// coordinación (pantalla «Ajustes del espacio»). Cada tanda del plan del equipo
// suma aquí sus ajustes; un campo que falta toma su valor por defecto.
//
// Lógica pura: leer con valores por defecto, actualizar como productor
// (data) => data y la parte que puede ver el equipo.

const texto = (v, max = 80) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const lista = (v) => (Array.isArray(v) ? v : []);
const objeto = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});

// Valores de partida: los de la organización que estrenó la app. Otro equipo
// los cambia en Ajustes del espacio; los datos guardados no se tocan.
export const ESPACIO_POR_DEFECTO = Object.freeze({
  organizacion: 'Pulso',
  metodologia: 'Pulso',
  // Etiqueta de tipo de cliente que lleva cada proyecto (filtro y vista del equipo).
  tiposCliente: Object.freeze([
    Object.freeze({ id: 'interno', nombre: 'Interno' }),
    Object.freeze({ id: 'externo', nombre: 'Externo' }),
  ]),
  // Tipos de producto de la lista «Lo que entregamos».
  tiposEntregable: Object.freeze([
    Object.freeze({ id: 'instrumento', nombre: 'Instrumento' }),
    Object.freeze({ id: 'base-de-datos', nombre: 'Base de datos' }),
    Object.freeze({ id: 'informe', nombre: 'Informe' }),
    Object.freeze({ id: 'reporte-de-avance', nombre: 'Reporte de avance' }),
    Object.freeze({ id: 'presentacion', nombre: 'Presentación' }),
    Object.freeze({ id: 'otro', nombre: 'Otro' }),
  ]),
  // Pasos de «Dar por cerrado un servicio».
  plantillaCierre: Object.freeze([
    'Reunión de cierre',
    'Lecciones aprendidas',
    'Versión final de cada entregable',
    'Cierre administrativo',
  ]),
  // El equipo puede abrir su vista. Apagado hasta la prueba con el equipo.
  equipoAbierto: false,
});

const idDe = (nombre) => texto(nombre).toLocaleLowerCase('es').normalize('NFD').replace(/\p{M}/gu, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function tiposDe(valor, porDefecto, max = 12) {
  if (!Array.isArray(valor)) return porDefecto.map((t) => ({ ...t }));
  const vistos = new Set();
  return valor.flatMap((t) => {
    const nombre = texto(typeof t === 'string' ? t : t?.nombre, 40);
    const id = texto(t?.id, 40) || idDe(nombre);
    if (!nombre || !id || vistos.has(id)) return [];
    vistos.add(id);
    return [{ id, nombre }];
  }).slice(0, max);
}
const tiposClienteDe = (valor) => tiposDe(valor, ESPACIO_POR_DEFECTO.tiposCliente);
const tiposEntregableDe = (valor) => tiposDe(valor, ESPACIO_POR_DEFECTO.tiposEntregable, 20);

function pasosDe(valor) {
  if (!Array.isArray(valor)) return [...ESPACIO_POR_DEFECTO.plantillaCierre];
  return valor.map((p) => texto(p, 120)).filter(Boolean).slice(0, 20);
}

export function leerEspacio(data) {
  const guardado = objeto(objeto(data?.ajustes).espacio);
  return {
    organizacion: texto(guardado.organizacion) || ESPACIO_POR_DEFECTO.organizacion,
    metodologia: texto(guardado.metodologia) || ESPACIO_POR_DEFECTO.metodologia,
    tiposCliente: tiposClienteDe(guardado.tiposCliente),
    tiposEntregable: tiposEntregableDe(guardado.tiposEntregable),
    plantillaCierre: pasosDe(guardado.plantillaCierre),
    equipoAbierto: guardado.equipoAbierto === true,
  };
}

// Guarda solo lo que cambia, normalizado; lo que el espacio no conoce se conserva.
export const actualizarEspacio = (cambios) => (data) => {
  const ajustes = objeto(data?.ajustes);
  const previo = objeto(ajustes.espacio);
  const siguiente = { ...previo };
  const c = objeto(cambios);
  if ('organizacion' in c) siguiente.organizacion = texto(c.organizacion);
  if ('metodologia' in c) siguiente.metodologia = texto(c.metodologia);
  if ('tiposCliente' in c) siguiente.tiposCliente = tiposClienteDe(lista(c.tiposCliente));
  if ('tiposEntregable' in c) siguiente.tiposEntregable = tiposEntregableDe(lista(c.tiposEntregable));
  if ('plantillaCierre' in c) siguiente.plantillaCierre = pasosDe(lista(c.plantillaCierre));
  if ('equipoAbierto' in c) siguiente.equipoAbierto = c.equipoAbierto === true;
  return { ...data, ajustes: { ...ajustes, espacio: siguiente } };
};

// Nombre del tipo de cliente de un proyecto (campo `tipoProyecto`, cuyos
// valores de siempre, interno y externo, son los tipos de partida). Un tipo
// que ya no está en la lista se muestra tal cual, sin perderlo.
export function nombreTipoCliente(data, id) {
  if (!id) return '';
  const tipo = leerEspacio(data).tiposCliente.find((t) => t.id === id);
  return tipo?.nombre ?? String(id).charAt(0).toUpperCase() + String(id).slice(1);
}

// Opciones para elegir el tipo de cliente; incluye el actual aunque ya no esté.
export function opcionesTipoCliente(data, actual = null) {
  const tipos = leerEspacio(data).tiposCliente;
  return actual && !tipos.some((t) => t.id === actual) ? [...tipos, { id: actual, nombre: nombreTipoCliente(data, actual) }] : tipos;
}

// Lo que el equipo puede leer del espacio: nombres y etiquetas, nunca la
// plantilla de cierre ni el interruptor.
export function espacioPublico(data) {
  const { organizacion, metodologia, tiposCliente, tiposEntregable } = leerEspacio(data);
  return { organizacion, metodologia, tiposCliente, tiposEntregable };
}
