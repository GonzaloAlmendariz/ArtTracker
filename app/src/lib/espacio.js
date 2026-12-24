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
    'Accesos a bases revocados',
    'Cierre administrativo',
  ]),
  // El equipo puede abrir su vista. Apagado hasta la prueba con el equipo.
  equipoAbierto: false,
  // Quiénes prueban primero (decisión C4): ids de personas del equipo. Sus
  // medidas salen en Equipo › Prueba con el equipo.
  personasPrueba: Object.freeze([]),
  // Días y horario de trabajo de quien no tiene los suyos (tanda 6,
  // lib/jornada.js). Los días van de 0 (domingo) a 6 (sábado).
  jornada: Object.freeze({ dias: Object.freeze([1, 2, 3, 4, 5]), inicio: '08:00', fin: '17:00' }),
  // Para cuándo se arma el Estado semanal: el día y la hora de la reunión de
  // estatus (lib/estado-semanal.js).
  estadoSemanal: Object.freeze({ dia: 1, hora: '10:00' }),
  // Pregunta semanal por proyecto (versión 2, tanda 12; lib/pregunta-semanal.js):
  // el día y la hora en que sale, con margen antes de la reunión de estatus.
  preguntaSemanal: Object.freeze({ activa: true, dia: 4, hora: '15:00' }),
  // Recordatorio del reporte del día, dentro de la app y solo para
  // coordinación (dueño, 23 dic: «normalmente lo lleno a las 4:30»).
  reporteDia: Object.freeze({ aviso: true, hora: '16:30' }),
  // Borrador del reporte de avance al cliente (tanda 7, lib/reporte-cliente.js):
  // el día para el que se arma y la plantilla con el tono y el cierre. Una
  // plantilla vacía toma la de partida.
  reporteCliente: Object.freeze({ dia: 5, plantilla: '' }),
  // Plantilla con que se exportan las observaciones de una ronda
  // (lib/exportar-observaciones.js): encabezado y columnas en orden.
  plantillaObservaciones: Object.freeze({
    encabezado: 'Observaciones a {entregable}\n{proyecto}, Ronda {ronda}, {fecha}',
    columnas: Object.freeze(['numero', 'punto', 'ubicacion', 'observacion', 'estado']),
  }),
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

// Hora «HH:MM» de 00:00 a 23:59, o null.
export const horaValida = (valor) => (typeof valor === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(valor) ? valor : null);

export function jornadaNormalizada(valor, base = ESPACIO_POR_DEFECTO.jornada) {
  const j = objeto(valor);
  const dias = Array.isArray(j.dias)
    ? [...new Set(j.dias.map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort((a, b) => a - b)
    : [...base.dias];
  const inicio = horaValida(j.inicio) ?? base.inicio;
  const fin = horaValida(j.fin) ?? base.fin;
  return { dias, inicio, fin: fin > inicio ? fin : base.fin > inicio ? base.fin : inicio };
}

function estadoSemanalDe(valor) {
  const e = objeto(valor);
  const dia = Number(e.dia);
  return {
    dia: Number.isInteger(dia) && dia >= 0 && dia <= 6 ? dia : ESPACIO_POR_DEFECTO.estadoSemanal.dia,
    hora: horaValida(e.hora) ?? ESPACIO_POR_DEFECTO.estadoSemanal.hora,
  };
}

function preguntaSemanalDe(valor) {
  const p = objeto(valor);
  const base = ESPACIO_POR_DEFECTO.preguntaSemanal;
  const dia = Number(p.dia);
  return {
    activa: p.activa !== false,
    dia: Number.isInteger(dia) && dia >= 0 && dia <= 6 ? dia : base.dia,
    hora: horaValida(p.hora) ?? base.hora,
  };
}

const reporteDiaDe = (valor) => ({
  aviso: objeto(valor).aviso !== false,
  hora: horaValida(objeto(valor).hora) ?? ESPACIO_POR_DEFECTO.reporteDia.hora,
});

function reporteClienteDe(valor) {
  const r = objeto(valor);
  const dia = Number(r.dia);
  return {
    dia: Number.isInteger(dia) && dia >= 0 && dia <= 6 ? dia : ESPACIO_POR_DEFECTO.reporteCliente.dia,
    plantilla: typeof r.plantilla === 'string' ? r.plantilla.slice(0, 2000) : '',
  };
}

// Columnas que sabe llenar la exportación de observaciones.
export const COLUMNAS_OBSERVACIONES = Object.freeze([
  Object.freeze({ id: 'numero', nombre: 'N.°' }),
  Object.freeze({ id: 'punto', nombre: 'Punto de la pauta' }),
  Object.freeze({ id: 'ubicacion', nombre: 'Ubicación' }),
  Object.freeze({ id: 'observacion', nombre: 'Observación' }),
  Object.freeze({ id: 'estado', nombre: 'Estado' }),
  Object.freeze({ id: 'ronda', nombre: 'Ronda' }),
  Object.freeze({ id: 'fecha', nombre: 'Fecha' }),
  Object.freeze({ id: 'entregable', nombre: 'Producto' }),
  Object.freeze({ id: 'proyecto', nombre: 'Proyecto' }),
]);
const IDS_COLUMNAS = new Set(COLUMNAS_OBSERVACIONES.map((c) => c.id));

function plantillaObservacionesDe(valor) {
  const p = objeto(valor);
  const base = ESPACIO_POR_DEFECTO.plantillaObservaciones;
  const columnas = Array.isArray(p.columnas)
    ? [...new Set(p.columnas.filter((c) => IDS_COLUMNAS.has(c)))]
    : [...base.columnas];
  return {
    encabezado: typeof p.encabezado === 'string' ? p.encabezado.slice(0, 400) : base.encabezado,
    columnas: columnas.includes('observacion') ? columnas : [...columnas, 'observacion'],
  };
}

function pasosDe(valor) {
  if (!Array.isArray(valor)) return [...ESPACIO_POR_DEFECTO.plantillaCierre];
  return valor.map((p) => texto(p, 120)).filter(Boolean).slice(0, 20);
}

const idsDe = (valor) => [...new Set(lista(valor).map((id) => texto(id, 80)).filter(Boolean))].slice(0, 20);

// La reunión semanal que cayó en un día sin trabajo: su fecha → la nueva, o
// null si esa semana se saltó (lib/dia-de-reunion.js).
const DIA_ISO = /^\d{4}-\d{2}-\d{2}$/;
const reunionesMovidasDe = (v) => Object.fromEntries(Object.entries(objeto(v))
  .filter(([original, fecha]) => DIA_ISO.test(original) && (fecha === null || DIA_ISO.test(fecha))));

export function leerEspacio(data) {
  const guardado = objeto(objeto(data?.ajustes).espacio);
  return {
    organizacion: texto(guardado.organizacion) || ESPACIO_POR_DEFECTO.organizacion,
    metodologia: texto(guardado.metodologia) || ESPACIO_POR_DEFECTO.metodologia,
    tiposCliente: tiposClienteDe(guardado.tiposCliente),
    tiposEntregable: tiposEntregableDe(guardado.tiposEntregable),
    plantillaCierre: pasosDe(guardado.plantillaCierre),
    equipoAbierto: guardado.equipoAbierto === true,
    personasPrueba: idsDe(guardado.personasPrueba),
    jornada: jornadaNormalizada(guardado.jornada),
    estadoSemanal: estadoSemanalDe(guardado.estadoSemanal),
    reunionesMovidas: reunionesMovidasDe(guardado.reunionesMovidas),
    preguntaSemanal: preguntaSemanalDe(guardado.preguntaSemanal),
    reporteDia: reporteDiaDe(guardado.reporteDia),
    reporteCliente: reporteClienteDe(guardado.reporteCliente),
    plantillaObservaciones: plantillaObservacionesDe(guardado.plantillaObservaciones),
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
  if ('personasPrueba' in c) siguiente.personasPrueba = idsDe(c.personasPrueba);
  if ('jornada' in c) siguiente.jornada = jornadaNormalizada(c.jornada);
  if ('reunionesMovidas' in c) siguiente.reunionesMovidas = reunionesMovidasDe(c.reunionesMovidas);
  if ('estadoSemanal' in c) siguiente.estadoSemanal = estadoSemanalDe(c.estadoSemanal);
  if ('preguntaSemanal' in c) siguiente.preguntaSemanal = preguntaSemanalDe(c.preguntaSemanal);
  if ('reporteDia' in c) siguiente.reporteDia = reporteDiaDe(c.reporteDia);
  if ('reporteCliente' in c) siguiente.reporteCliente = reporteClienteDe(c.reporteCliente);
  if ('plantillaObservaciones' in c) siguiente.plantillaObservaciones = plantillaObservacionesDe(c.plantillaObservaciones);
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
