// Dataset de DEMO auditable — solo desarrollo/QA.
//
// ArtTracker arranca vacío en producción (ver seed.js). Este módulo construye una
// cartera ficticia rica para poder auditar visualmente la interfaz sin tener
// que registrar datos a mano: proyectos con identidad propia (ícono + color +
// nombre), equipo cuantitativo, y carga deliberadamente desigual (una persona
// sobrecargada, otra ligera) cruzando feriados, para revisar cada escenario.
//
// Se carga en el navegador con `?demo` en la URL (ver store.jsx) y NUNCA toca
// los datos reales del usuario (que viven en Electron). Todo se arma con las
// mismas fábricas del dominio, así que la forma siempre es válida.
//
// Nombres ficticios: la carga mide a las personas del grupo medido (no una
// lista escrita en el código), y la demo nunca usa nombres del equipo real.
import { seedData } from './seed.js';
import { addLeccion } from './lecciones.js';
import { GRUPO_EQUIPO_CUANTITATIVO_ID, addDays, diasLaborables, diffDays, feriadosSet, fmtLargo, hoyISO } from './domain.js';
import { diasHabilesPrevios, tareasDelCierre } from './cierre-dia.js';
import {
  addResponsable, addProyecto, addEtapa, addMacro, addMicro,
  addEntregable, marcarFeriado, cambiarEtapaEstudio, addEntrada, updProyecto,
  actualizarMiPerfil, updSub, updEntrada, setControlProyecto, actualizarAsignacionesProyecto,
  updMacro, updMicro, confirmarActividadRealizada, addEvento, crearSerieDeEntregas, addTareaFija,
} from './mutators.js';
import { fechasDeSerie } from './serie-entregas.js';
import { preguntadosEn, semanaParaReunion } from './pregunta-semanal.js';
import { proximaReunionDe } from './dia-de-reunion.js';
import { leerEspacio } from './espacio.js';
import { proyectosEnMarcha as proyectosEnCurso } from './que-te-toca.js';

// Pipe simple de producers inmutables (data) => data.
const aplicar = (data, ...fns) => fns.reduce((acc, fn) => fn(acc), data);
const ultimoResponsable = (d) => d.responsables.at(-1).id;
const ultimoProyecto = (d) => d.proyectos.at(-1).id;
const ultimaEtapa = (d, pid) => d.proyectos.find((p) => p.id === pid).etapas.at(-1).id;

// El guion se escribió con «hoy» = 22 jul 2026. Al cargarlo, todas sus fechas
// se corren en semanas completas para que ese día caiga en la semana actual:
// la demo siempre se ve en curso, no vencida (los días de la semana se
// conservan). Los feriados no se mueven: son fechas reales.
export const HOY_DEL_GUION = '2026-07-22';
const FECHA_AL_INICIO = /^(\d{4}-\d{2}-\d{2})(.*)$/s;

function correrFechas(valor, dias, clave = '') {
  if (typeof valor === 'string') {
    const partes = FECHA_AL_INICIO.exec(valor);
    return partes ? `${addDays(partes[1], dias)}${partes[2]}` : valor;
  }
  if (Array.isArray(valor)) return valor.map((item) => correrFechas(item, dias, clave));
  if (valor && typeof valor === 'object') {
    if (clave === 'feriados') return valor;
    return Object.fromEntries(Object.entries(valor).map(([k, v]) => [k, k === 'feriados' ? v : correrFechas(v, dias, k)]));
  }
  return valor;
}

// Las marcas de hora que ponen los mutadores (historial, transiciones,
// controles) salen del reloj real; al correr la demo quedaban semanas en el
// futuro y «Qué pasó» nunca las veía. Cada paso que las pone se fecha en el
// guion con `enFecha`.
const RELOJ = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const HORA_FIJADA = 'T15:00:00.000Z';
function fijarReloj(valor, fecha) {
  if (typeof valor === 'string') return RELOJ.test(valor) && !valor.endsWith(HORA_FIJADA) ? `${fecha}${HORA_FIJADA}` : valor;
  if (Array.isArray(valor)) return valor.map((item) => fijarReloj(item, fecha));
  if (valor && typeof valor === 'object') return Object.fromEntries(Object.entries(valor).map(([k, v]) => [k, fijarReloj(v, fecha)]));
  return valor;
}
const enFecha = (fecha, paso) => (d) => fijarReloj(paso(d), fecha);

// Un evento de hoy con un nombre largo, como los que deja un reporte del día:
// el Calendario debe mostrarlo sin pisar al siguiente ni partir una línea en
// el panel del día, Semana, Día y Agenda (U22 del loop de ingreso; lo miden
// qa:bordes y qa:truncados).
function conEventoDeNombreLargo(datos, hoy) {
  const proyecto = datos.proyectos.find((p) => p.codigo === 'CLI-2026');
  if (!proyecto) return datos;
  return addEvento({
    titulo: 'Entregar los documentos con el cuerpo de los correos para los distintos perfiles de egresados, docentes y empleadores',
    tipo: 'bloque_trabajo', fecha: hoy, horaInicio: '09:00', horaFin: '09:30', proyectoId: proyecto.id, responsableIds: [],
  })(datos);
}

// Esperas de otros (U25b del loop de ingreso): sin ellas, Panorama › Esperas
// quedaba vacía en la demo y ningún gate la veía. Una vencida, una en plazo y
// una que ya llegó, en micros pendientes de proyectos distintos.
function conEsperas(datos, hoy) {
  const enCurso = new Set(datos.proyectos.filter((p) => !['finalizado', 'cancelado'].includes(p.estado)).map((p) => p.id));
  const elegidas = [];
  for (const micro of datos.micros) {
    if (micro.estado === 'hecha' || !enCurso.has(micro.proyectoId) || micro.espera) continue;
    if (elegidas.some((m) => m.proyectoId === micro.proyectoId)) continue;
    elegidas.push(micro);
    if (elegidas.length === 3) break;
  }
  const esperas = [
    { de: 'Lucía (Oficina de egresados)', que: 'Autorización para escribir a los estudiantes de noveno', desde: addDays(hoy, -6), hasta: addDays(hoy, -1) },
    { de: 'Equipo investigador del cliente', que: 'Aprobación del instrumento en su versión final', desde: addDays(hoy, -2), hasta: addDays(hoy, 3) },
    { de: 'Marta (Oficina)', que: 'Tabla comparativa de los instrumentos por año', desde: addDays(hoy, -5), hasta: addDays(hoy, -3), llegoEn: addDays(hoy, -2) },
  ];
  const porId = new Map(elegidas.map((micro, i) => [micro.id, esperas[i]]));
  return { ...datos, micros: datos.micros.map((micro) => (porId.has(micro.id) ? { ...micro, espera: porId.get(micro.id) } : micro)) };
}

// Insumos por recibir (U25d del loop de ingreso): sin ellos, Insumos y
// entregables no mostraba ninguno y la ronda por llegada de datos no se veía.
// Uno con de quién y fecha esperada, otro que llega cuando llega.
function conInsumos(datos, hoy) {
  const cliente = datos.proyectos.find((p) => p.codigo === 'CLI-2026');
  const sat = datos.proyectos.find((p) => p.codigo === 'SAT-2026');
  const insumo = (id, nombre, extra) => ({ id, nombre, estado: 'pendiente', de: '', esperadoPara: null, ...extra });
  const con = {
    ...(cliente ? { [cliente.id]: [insumo('i-demo-rrhh', 'Base de datos de la encuesta de clima', { de: 'Oficina de recursos humanos', esperadoPara: addDays(hoy, 3) })] } : {}),
    ...(sat ? { [sat.id]: [insumo('i-demo-campo', 'Encuestas del segundo bloque de campo', { de: 'Equipo de campo de Cusco' })] } : {}),
  };
  return { ...datos, proyectos: datos.proyectos.map((p) => (con[p.id] ? { ...p, insumos: [...(p.insumos ?? []), ...con[p.id]] } : p)) };
}

// Un producto en revisión con su ciclo completo (dueño, 2 oct 2026: «si voy a
// revisión se abre algo profesional abajo»): Carla lo envió, volvió con tres
// observaciones y lo reenvió; ahora está en tu revisión, ronda 2. Antes el
// estado decía «En revisión» sin ninguna ronda detrás.
function conRevisionEnCurso(datos, hoy) {
  const sat = datos.proyectos.find((p) => p.codigo === 'SAT-2026');
  const kamila = datos.responsables.find((r) => r.nombre.startsWith('Carla'));
  if (!sat || !kamila) return datos;
  const a = (dias, hora) => new Date(`${addDays(hoy, dias)}T${hora}:00-05:00`).toISOString();
  const rondas = [
    { n: 1, enviadoEn: a(-3, '16:00'), enviadoPor: kamila.id, revisionDesde: a(-2, '09:00'), resultado: 'comentarios',
      comentarios: 'Separar los rechazos por motivo\nAgregar el plan de supervisión de la segunda semana\nRevisar el n de Lima Sur, no cuadra con la base',
      observaciones: [
        { id: 'o1', texto: 'Separar los rechazos por motivo', estado: 'pendiente', atendidaEn: a(-1, '16:40'), atendidaPor: kamila.id, respuesta: 'Van en una tabla nueva, con el motivo por distrito' },
        { id: 'o2', texto: 'Agregar el plan de supervisión de la segunda semana', estado: 'pendiente', atendidaEn: a(-1, '16:52'), atendidaPor: kamila.id },
        { id: 'o3', texto: 'Revisar el n de Lima Sur, no cuadra con la base', estado: 'pendiente' },
      ],
      plazoCorreccion: addDays(hoy, -1), cerradaEn: a(-2, '11:30'),
      adjuntos: [
        { id: 'ad-demorechazos00', nombre: 'Rechazos por motivo_v1.xlsx', tipo: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', bytes: 121000, subidoEn: a(-3, '15:52') },
        { id: 'ad-demodistritos0', nombre: 'Cuadro por distrito.xlsx', tipo: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', bytes: 64000, subidoEn: a(-3, '15:53') },
      ] },
    { n: 2, enviadoEn: a(-1, '17:10'), enviadoPor: kamila.id, revisionDesde: a(0, '09:00'), resultado: null, comentarios: '', plazoCorreccion: null, cerradaEn: null,
      // Lo que trae la versión 2 (historial de versiones, tanda 11).
      cambios: 'Rechazos separados por motivo\nPlan de supervisión de la segunda semana',
      // Un archivo de demostración: el visor lo pide a Drive, que dirá que no existe.
      archivo: { id: 'demo-reporte-calidad-v2', nombre: 'Reporte de control de calidad v2.docx', modificado: a(-1, '17:00') },
      // Archivos entregados por la app (lib/adjuntos.js); en la demo se bajan como texto de ejemplo.
      adjuntos: [
        { id: 'ad-demorechazos01', nombre: 'Rechazos por motivo.xlsx', tipo: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', bytes: 186000, subidoEn: a(-1, '17:05'), excel: { casos: 1240, columnas: 18, hojas: 2 } },
        { id: 'ad-demosupervision', nombre: 'Plan de supervisión semana 2.pdf', tipo: 'application/pdf', bytes: 412000, subidoEn: a(-1, '17:06') },
      ] },
  ];
  // Y uno devuelto en su primera ronda, escrito de corrido como antes de
  // separar el mensaje de la lista: Por revisar reconoce cada parte.
  const devueltas = [
    'Hola, Carla. Muy buen trabajo con la limpieza. Están todos los casos y no hay duplicados.',
    'Lo que falta es básicamente completar la codificación. Considero que lo mejor sería tomar en cuenta los códigos que ya usamos en la ronda anterior y aplicar ese criterio también en las preguntas nuevas.',
    'Hay algunas preguntas que solo tienen una o dos respuestas. Ahí creo que no hace falta crear códigos nuevos, se puede usar una opción que ya exista.',
    'También hay algunas respuestas que creo que sería mejor cambiar:',
    'En el caso 1015, la relación con el titular quedaría mejor como "Otro pariente"',
    'En el caso 1080, considero que sería "Esposa", porque el comentario dice que respondió ella',
    'Por último, faltaría quitar los nombres y teléfonos de la base.',
    'Cuando termines, me mandas la base corregida. Si tuvieras alguna duda me avisas.',
  ];
  const devuelto = {
    id: 'demo-base-codificada', nombre: 'Base limpia y codificada con su libro de códigos', fecha: addDays(hoy, 3),
    estado: 'en_curso', responsableIds: [kamila.id],
    rondas: [{
      n: 1, enviadoEn: a(-1, '16:20'), enviadoPor: kamila.id, revisionDesde: a(0, '08:30'), resultado: 'comentarios',
      comentarios: devueltas.join('\n'), observaciones: devueltas.map((texto, i) => ({ id: `o${i + 1}`, texto, estado: 'pendiente' })),
      plazoCorreccion: addDays(hoy, 1), cerradaEn: a(0, '09:40'),
      adjuntos: [{ id: 'ad-demobaselimpia1', nombre: 'Base limpia.xlsx', tipo: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', bytes: 240000, subidoEn: a(-1, '16:18') }],
    }],
  };
  return {
    ...datos,
    proyectos: datos.proyectos.map((p) => (p.id !== sat.id ? p : {
      ...p,
      entregables: [...(p.entregables ?? []).map((e) => (/^Reporte de control de calidad/.test(e.nombre) ? { ...e, estado: 'en_revision', rondas } : e)), devuelto],
    })),
  };
}

// D9: un compromiso abierto con persona y plazo en la entrada que ya está en
// seguimiento, para que Seguimiento › Compromisos tenga qué mostrar y cumplir. Se agrega
// después de correr las fechas: la fecha va dentro del texto de la nota y el
// corrimiento solo mueve las que empiezan un campo.
function conCompromisoAbierto(datos, hoy) {
  const kamila = datos.responsables.find((r) => r.nombre.startsWith('Carla'));
  // Seguimiento solo junta los compromisos de las entradas que sigue.
  const entrada = datos.bitacora.find((e) => e.seguimientoEstado === 'en_seguimiento');
  if (!kamila || !entrada) return datos;
  // Escrito como lo escribe el dueño, sin rayas entre las piezas, y con el
  // plazo en un día hábil (U25c del loop de ingreso).
  const enDos = addDays(hoy, 2);
  const dia = new Date(`${enDos}T12:00:00`).getDay();
  const plazo = dia === 6 ? addDays(enDos, 2) : dia === 0 ? addDays(enDos, 1) : enDos;
  const linea = `- [ ] @[${kamila.nombre}](persona:${kamila.id}) envía la base corregida el @[${fmtLargo(plazo)}](fecha:${plazo})`;
  return {
    ...datos,
    bitacora: datos.bitacora.map((e) => (e.id === entrada.id ? { ...e, texto: `${e.texto}\n\n${linea}` } : e)),
  };
}

// ?demo=reporte: el reporte del equipo encendido, con envíos de hoy. Carla
// envió en plazo y reporta un impedimento; Bruno, fuera de plazo; Diana solo
// dejó observaciones; Hugo no envió. Así el QA ve cada estado sin el servicio.
function conReporteDelEquipo(datos, hoy) {
  const personas = tareasDelCierre(datos, hoy);
  const nombre = (id) => datos.responsables.find((r) => r.id === id)?.nombre ?? '';
  const de = (inicio) => personas.find((p) => nombre(p.responsableId).startsWith(inicio));
  const enlaces = Object.fromEntries(personas.map((p, i) => [p.responsableId, String(i + 1).repeat(32).slice(0, 32)]));
  const a = (hora) => new Date(Date.parse(`${hoy}T${hora}:00-05:00`)).toISOString();
  const reporte = (persona, hora, aTiempo, tareas, extras = [], general = '') => (persona ? {
    fecha: hoy, responsableId: persona.responsableId, enviadoEn: a(hora), primeroEn: a(hora), envios: 1, aTiempo,
    proyectos: [...new Set(persona.tareas.map((t) => t.proyectoId).filter(Boolean))],
    tareas: tareas.map(([i, avance, nota]) => persona.tareas[i] && ({
      clave: persona.tareas[i].clave, titulo: persona.tareas[i].titulo, tipo: persona.tareas[i].tipo,
      proyectoId: persona.tareas[i].proyectoId ?? null, avance, nota,
    })).filter(Boolean),
    extras, general, entregables: [],
  } : null);
  const kamila = de('Carla');
  const renzo = de('Bruno');
  const diana = de('Diana');
  // Un entregable al cliente con dos rondas: la primera volvió con
  // comentarios y la segunda está en revisión del dueño.
  const conCiclo = (proyectos) => {
    let hecho = false;
    return proyectos.map((proyecto) => ({
      ...proyecto,
      entregables: (proyecto.entregables ?? []).map((e) => {
        if (hecho || e.estado === 'entregado') return e;
        hecho = true;
        return {
          ...e, estado: 'en_revision', clase: 'cliente', anticipacionDias: 5,
          rondas: [
            { n: 1, enviadoEn: a('10:00').replace(hoy, addDays(hoy, -2)), enviadoPor: renzo?.responsableId ?? null, revisionDesde: a('15:00').replace(hoy, addDays(hoy, -2)),
              resultado: 'comentarios', comentarios: 'Unificar el formato de las tablas y revisar la redacción de la sección 3.', plazoCorreccion: addDays(hoy, -1), cerradaEn: a('17:00').replace(hoy, addDays(hoy, -2)) },
            { n: 2, enviadoEn: a('09:30'), enviadoPor: renzo?.responsableId ?? null, revisionDesde: null, resultado: null, comentarios: '', plazoCorreccion: null, cerradaEn: null },
          ],
        };
      }),
    }));
  };
  // Un producto interno colgado de la primera micro de Carla: con él se
  // prueba el aviso «listo para revisión» desde el formulario del equipo.
  const microKamila = kamila?.tareas.find((t) => t.tipo === 'micro');
  const conProductoDeKamila = (proyectos) => proyectos.map((proyecto) => (microKamila && proyecto.id === microKamila.proyectoId
    ? { ...proyecto, entregables: [...(proyecto.entregables ?? []), {
      id: 'demo-producto-kamila', nombre: 'Cuestionario con preguntas filtro ajustadas', fecha: addDays(hoy, 1),
      estado: 'en_curso', microId: microKamila.clave.split(':')[1], responsableIds: [kamila.responsableId],
    }, {
      // Lo que entrega la otra semana: el Reporte del día lo anuncia aparte.
      id: 'demo-proxima-kamila', nombre: 'Informe, primer avance (introducción y metodología)', fecha: addDays(hoy, 5),
      estado: 'pendiente', responsableIds: [kamila.responsableId],
    }] }
    : proyecto));
  // Un evento de hoy (macro de un día) que Bruno informa como reprogramado.
  const proyectoEvento = datos.proyectos.find((p) => p.id === renzo?.tareas[0]?.proyectoId);
  const etapaEvento = proyectoEvento?.etapas?.find((e) => /campo/i.test(e.nombre)) ?? proyectoEvento?.etapas?.[0];
  const eventoHoy = proyectoEvento ? {
    id: 'demo-evento-capacitacion', proyectoId: proyectoEvento.id, etapaId: etapaEvento?.id ?? null,
    nombre: 'Capacitación de supervisores de campo', inicio: hoy, fin: hoy, estado: 'pendiente', evento: true,
    responsableId: renzo.responsableId, responsableIds: [renzo.responsableId], predecesoraClave: null,
  } : null;
  const eventoReprogramado = eventoHoy ? [{
    clave: `macro:${eventoHoy.id}`, titulo: eventoHoy.nombre, tipo: 'macro', proyectoId: eventoHoy.proyectoId,
    avance: 'reprogramada', nota: 'El local no estuvo disponible.', nuevaFecha: diasLaborables(addDays(hoy, 1), addDays(hoy, 14), feriadosSet(datos))[1],
  }] : [];
  // Los días anteriores: la espera de Carla sigue igual desde hace cuatro días, y
  // a uno de ellos le falta el reporte.
  const previos = diasHabilesPrevios(datos, hoy, 4);
  const enOtroDia = (r, dia) => r && ({ ...r, fecha: dia, enviadoEn: r.enviadoEn.replace(hoy, dia), primeroEn: r.primeroEn.replace(hoy, dia) });
  const deAntes = previos.flatMap((dia) => [
    enOtroDia(reporte(kamila, '17:20', true, [[1, 'trabada', 'Pendiente la confirmación de la muestra final por el cliente.']]), dia),
    enOtroDia(reporte(renzo, '17:05', true, [[0, 'avance', 'Preparación de materiales para la capacitación.'], [1, 'avance', 'Definición de rutas del piloto.']]), dia),
  ].filter(Boolean));
  const notasDeAntes = previos.filter((_, i) => i !== 2).flatMap((dia, i) => datos.proyectos.slice(0, 2).map((p, j) => ({
    id: `demo-reporte-${i}-${j}`, proyectoId: p.id, fecha: dia, tipo: 'reporte', autorId: null,
    texto: j ? 'Se revisó el cuestionario con el equipo.' : 'El equipo preparó los materiales de la capacitación.',
  })));
  return {
    ...datos,
    bitacora: [...datos.bitacora, ...notasDeAntes],
    macros: eventoHoy ? [...datos.macros, eventoHoy] : datos.macros,
    proyectos: conProductoDeKamila(conCiclo(datos.proyectos)),
    ajustes: { ...datos.ajustes, cierreDia: { ...(datos.ajustes?.cierreDia ?? {}), hora: '17:40' }, reporteEquipo: { activo: true, enlaces, equipo: 'e'.repeat(32) } },
    reportesDia: [...deAntes, ...[
      reporte(kamila, '17:12', true, [
        [0, 'avance', 'Ajuste de saltos de P12 a P18; prueba con 10 casos.'],
        [1, 'trabada', 'Pendiente la confirmación de la muestra final por el cliente.'],
      ], [{ proyectoId: kamila?.tareas[0]?.proyectoId ?? null, nota: 'Revisión del diccionario de variables con Bruno.' }], 'Se requiere una reunión breve para revisar la base.'),
      reporte(renzo, '18:05', false, [
        [0, 'terminada', 'Capacitación realizada a 12 encuestadores.'],
        [1, 'avance', 'Coordinación de rutas del piloto con el equipo de campo.'],
        [2, 'nada', 'Prioridad asignada al piloto.'],
      ]),
      reporte(diana, '16:50', true, [], [], 'Apoyo en la revisión de cuestionarios de otro equipo.'),
    ].filter(Boolean).map((r) => (r.responsableId === renzo?.responsableId ? { ...r, tareas: [...r.tareas, ...eventoReprogramado] } : r))
      .map((r) => (r.responsableId === kamila?.responsableId && kamila.tareas[0]
      ? { ...r, entregables: [{ id: 'demo-entregable', nombre: 'Cuestionario final validado', tareaClave: kamila.tareas[0].clave, estado: 'en_revision' }] }
      : r))],
  };
}

// Pregunta semanal (tanda 12): algunas respuestas para la próxima reunión de
// estatus, para que el Estado semanal muestre cómo dice el equipo que va.
// Cada proyecto deja al menos a una persona sin responder.
function conRespuestasSemana(datos, hoy) {
  const reunion = proximaReunionDe(datos, hoy);
  const objetivo = semanaParaReunion(datos, reunion);
  if (!objetivo) return datos;
  const guion = [['bien', ''], ['dudas', 'Falta confirmar la muestra con el cliente'], ['trabada', 'Esperamos la base del cliente desde el lunes']];
  const respuestas = proyectosEnCurso(datos).slice(0, 3).flatMap((p, i) => {
    const [persona] = preguntadosEn(datos, p);
    if (!persona) return [];
    const [estado, nota] = guion[i % guion.length];
    return [{ id: `${objetivo.semana}|${p.id}|${persona.id}`, semana: objetivo.semana, proyectoId: p.id, personaId: persona.id, estado, ...(nota ? { nota } : {}), en: `${objetivo.sale.dia}T21:00:00.000Z` }];
  });
  return { ...datos, respuestasSemana: respuestas };
}

// Con el reporte encendido, lo que se anotó hoy en una reunión.
function conReunionDeHoy(datos, hoy) {
  const proyectoId = datos.proyectos.find((p) => p.codigo === 'SAT-2026')?.id;
  const campo = datos.macros.find((m) => m.proyectoId === proyectoId && m.nombre === 'Trabajo de campo');
  const nota = {
    id: 'b-demo-reunion-hoy', tipo: 'reunion', reunionId: 'reunion-demo-hoy', proyectoId, fecha: hoy, autorId: datos.ajustes?.miResponsableId ?? null,
    texto: 'Bruno coordina el local del piloto. Carla prepara la lista de reemplazos. El trabajo de campo está en riesgo por falta de encuestadores.',
    plan: [
      { que: 'pendiente', nombre: 'Coordinar el local del piloto', de: 'Bruno' },
      { que: 'pendiente', nombre: 'Preparar la lista de reemplazos', de: 'Carla' },
      { que: 'riesgo', id: campo?.id, kind: 'macro', nombre: 'Trabajo de campo', frase: 'Falta de encuestadores' },
    ],
  };
  return { ...datos, bitacora: [...datos.bitacora, nota] };
}

// `conReunion` (?demo=reunion): la misma cartera con una reunión de estatus
// hace 5 días que dejó estado en SAT y CLI. La demo por defecto no la trae
// (así se ve «Aún no hay reuniones…»); esta variante deja que el QA recorra
// el camino con reunión («Lo conversado», «Desde la última reunión»).
// Un pedido de fecha por responder y otro que ya tiene la fecha pedida, que no
// sale en Hoy (30 dic).
function conPedidosDeFecha(datos, hoy) {
  const proyecto = datos.proyectos.find((p) => (p.entregables ?? []).some((e) => e.id === 'demo-base-codificada'));
  const base = proyecto?.entregables.find((e) => e.id === 'demo-base-codificada');
  if (!base) return datos;
  const quien = base.responsableIds[0];
  const plazo = base.rondas[0].plazoCorreccion;
  const pedido = (id, fecha, antes, motivo) => ({
    id, origen: 'nota', tipo: 'operaciones', creadaEn: `${hoy}T14:00:00.000Z`, resumen: `Pide mover la corrección de "${base.nombre}" al ${fecha}`, proyectoId: proyecto.id,
    operaciones: [{ op: 'entregable.mover_correccion', args: { proyectoId: proyecto.id, entregableId: base.id, ronda: 1, fecha, motivo } }],
    plazo: { tipo: 'entregable', id: base.id, proyectoId: proyecto.id, fecha, antes, correccion: true }, evidencia: {}, estado: 'pendiente', autorId: quien, canal: 'sesion',
  });
  return { ...datos, propuestas: [
    ...(datos.propuestas ?? []),
    { ...pedido('demo-pedido-atendido', plazo, hoy, 'Falta una base'), autorId: datos.responsables.find((r) => r.id !== quien).id },
    pedido('demo-pedido', addDays(plazo, 4), plazo, 'El cliente mandó hoy las respuestas que faltaban'),
  ] };
}

export function demoDataset({ hoy = hoyISO(), conReunion = false, conReporte = false } = {}) {
  const semanas = Math.round(diffDays(HOY_DEL_GUION, hoy) / 7);
  const corridos = semanas ? correrFechas(guionDemo(), semanas * 7) : guionDemo();
  const conCompromiso = conPedidosDeFecha(conRevisionEnCurso(conInsumos(conEsperas(conEventoDeNombreLargo(conCompromisoAbierto(corridos, hoy), hoy), hoy), hoy), hoy), hoy);
  const datos = conRespuestasSemana(conReporte ? conReunionDeHoy(conReporteDelEquipo(conCompromiso, hoy), hoy) : conCompromiso, hoy);
  if (!conReunion) return datos;
  const fecha = addDays(hoy, -5);
  const autorId = datos.ajustes?.miResponsableId ?? null;
  const proyecto = (codigo) => datos.proyectos.find((p) => p.codigo === codigo)?.id;
  const nota = (codigo, estado, acuerdos) => ({
    id: `b-demo-reunion-${codigo}`, tipo: 'reunion', reunionId: 'reunion-demo', proyectoId: proyecto(codigo),
    fecha, autorId, texto: [`**Estado:** ${estado}`, ...acuerdos].join('\n'),
  });
  const persona = (nombre) => datos.responsables.find((r) => r.nombre.startsWith(nombre))?.id ?? null;
  const de = (nombre) => `@[${datos.responsables.find((r) => r.id === persona(nombre))?.nombre ?? nombre}](persona:${persona(nombre)})`;
  // La siguiente reunión de estatus, ya programada en el calendario con su
  // agenda: así el QA ve su panel (agenda, reprogramar, lugar y enlace).
  const siguiente = {
    id: 'ev-demo-estatus', titulo: 'Reunión de estatus de cartera', tipo: 'reunion',
    fecha: addDays(hoy, 2), horaInicio: '09:00', horaFin: '10:00',
    proyectoId: null, responsableIds: [autorId, persona('Bruno'), persona('Carla')].filter(Boolean),
    descripcion: '', ubicacion: 'Sala de reuniones', enlace: '', recurrencia: 'ninguna', recurrenciaHasta: '',
    recordatorioMinutos: 15, estado: 'pendiente',
    origenComite: {
      tipo: 'cartera',
      agenda: [
        { itemId: 'demo:sat-campo', prioridad: 'alta', proyectoId: proyecto('SAT-2026'), responsableId: persona('Bruno'),
          titulo: 'Retraso del campo en Lima Sur', decision: 'Decidir si se refuerza el equipo o se mueve el cierre.' },
        { itemId: 'demo:cli-plan', prioridad: 'media', proyectoId: proyecto('CLI-2026'), responsableId: persona('Carla'),
          titulo: 'Plan de trabajo sin validar', decision: 'Acordar una fecha límite con la contraparte.' },
      ],
    },
  };
  // Y una con el cliente, hoy, sobre dos proyectos.
  const conCliente = {
    id: 'ev-demo-cliente', titulo: 'Avances con la contraparte', tipo: 'reunion', fecha: hoy, horaInicio: '15:00', horaFin: '16:00',
    proyectoId: proyecto('DIG-2026'), responsableIds: [autorId, persona('Bruno')].filter(Boolean),
    descripcion: '', ubicacion: '', enlace: '', recurrencia: 'ninguna', recurrenciaHasta: '', recordatorioMinutos: 0, estado: 'pendiente',
    reunionParticular: {
      contraparte: 'Oficina de estudios', vinculo: null, reunionId: null, proyectoIds: [proyecto('DIG-2026'), proyecto('SOC-2026')],
      agenda: [{ id: 'a1', titulo: 'Fecha del primer borrador' }, { id: 'a2', titulo: 'Base de contactos de las sedes' }],
    },
  };
  // Desde esa reunión el campo se corrió: es lo que la siguiente recorre.
  const sat = proyecto('SAT-2026');
  const campo = datos.macros.find((m) => m.proyectoId === sat && m.nombre === 'Trabajo de campo');
  const corrido = !campo ? datos
    : enFecha(addDays(hoy, -2), updMacro(campo.id, {
      fin: addDays(campo.fin, 5),
      espera: { de: '', que: 'completar las cuotas de Lima Sur', desde: addDays(hoy, -2), abierta: true },
    }, { motivo: 'El campo se atrasa porque faltan encuestadores en Lima Sur' }))(datos);
  // Una semana con muchos cambios: la lista de la reunión no cabe entera.
  const conReportes = datos.micros
    .filter((m) => m.proyectoId === sat && m.nombre.startsWith('Reporte de avance del campo'))
    .reduce((d, m) => enFecha(addDays(hoy, -1), updMicro(m.id, { fecha: addDays(m.fecha, -1) }))(d), corrido);
  // Lo que alguien anotó para conversar en la reunión que viene.
  const punto = (codigo, n, texto) => ({
    id: `b-demo-punto-${n}`, tipo: 'observacion', proyectoId: proyecto(codigo), fecha: addDays(hoy, -1), autorId, texto: `**Tema para reunión:** ${texto}`,
  });
  // Una actividad que terminó después de moverse tres veces: deja una lección.
  const conCambios = (m) => {
    if (m.estado !== 'hecha' || !m.nombre.startsWith('Sesión 1')) return m;
    const paso = (dias, de, a, motivo) => ({ cuando: `${addDays(hoy, dias)}T15:00:00.000Z`, autorId, cambios: [{ campo: 'fecha', de: addDays(m.fecha, de), a: addDays(m.fecha, a) }], motivo });
    return { ...m, historial: [
      paso(-20, -14, -9, 'la sala no estaba disponible'), paso(-14, -9, -5, 'el equipo estuvo en campo'), paso(-9, -5, 0, 'faltaba instalar el programa'),
      { cuando: `${addDays(hoy, -1)}T15:00:00.000Z`, autorId, cambios: [{ campo: 'estado', de: 'pendiente', a: 'hecha' }] },
    ] };
  };
  return {
    ...conReportes,
    micros: conReportes.micros.map(conCambios),
    eventos: [...(datos.eventos ?? []), siguiente, conCliente],
    bitacora: [
      ...datos.bitacora,
      nota('SAT-2026', 'El campo arrancó con dos días de retraso por la capacitación; se acordó reforzar Lima Sur.', [
        '**Decisión:** Lima Sur se refuerza con dos encuestadores',
        `- [x] ${de('Bruno')} Pedir los reemplazos a la empresa de campo`,
        `- [ ] ${de('Carla')} Revisar las encuestas rechazadas`,
      ]),
      // Encargos sin fecha que nadie ha cerrado: de una reunión anterior y de un reporte.
      {
        id: 'b-demo-reunion-previa', tipo: 'reunion', reunionId: 'reunion-demo-previa', proyectoId: proyecto('SAT-2026'), fecha: addDays(hoy, -19), autorId,
        texto: 'Bruno escribe al municipio por los permisos.', seguimientoEstado: 'requiere_accion', seguimientoResponsableId: persona('Bruno'),
        plan: [{ que: 'pendiente', nombre: 'Escribir al municipio por los permisos', de: 'Bruno' }],
      },
      {
        id: 'b-demo-reporte-previo', tipo: 'reporte', proyectoId: proyecto('DIG-2026'), fecha: addDays(hoy, -3), autorId,
        texto: 'Carla prepara la presentación de avances.', seguimientoEstado: 'requiere_accion', seguimientoResponsableId: persona('Carla'),
        plan: [{ que: 'pendiente', nombre: 'Preparar la presentación de avances', de: 'Carla' }],
      },
      nota('CLI-2026', 'La contraparte aún no valida el plan de trabajo; se pidió respuesta para el viernes.', [
        '**Decisión:** Sin respuesta hasta el viernes, el plan de trabajo queda como está',
      ]),
      punto('SAT-2026', 1, 'Reforzar Lima Sur con dos encuestadores o mover el cierre'),
      punto('DIG-2026', 2, 'Quién presenta los avances al cliente'),
    ],
  };
}

function guionDemo() {
  // El grupo debe existir antes de crear responsables (addResponsable valida
  // grupoId contra gruposEquipo).
  let d = {
    ...seedData(),
    gruposEquipo: [{ id: GRUPO_EQUIPO_CUANTITATIVO_ID, nombre: 'Equipo cuantitativo' }],
  };
  const cuant = GRUPO_EQUIPO_CUANTITATIVO_ID;

  // --- Equipo (los tres primeros nombres alimentan el mapa de carga) ---
  d = addResponsable({ nombre: 'Bruno', rol: 'practicante', grupoId: cuant })(d);
  const renzo = ultimoResponsable(d);
  d = addResponsable({ nombre: 'Carla', rol: 'practicante', grupoId: cuant })(d);
  const kamila = ultimoResponsable(d);
  d = addResponsable({ nombre: 'Hugo', rol: 'practicante', grupoId: cuant })(d);
  const ulises = ultimoResponsable(d);
  d = addResponsable({ nombre: 'Andrés', rol: 'coordinador', grupoId: cuant })(d);
  const gonzalo = ultimoResponsable(d);
  d = addResponsable({ nombre: 'Diana Rivas', rol: 'analista', grupoId: cuant })(d);
  // «Mi perfil» (F5): el dueño es Andrés y su equipo, el cuantitativo.
  d = actualizarMiPerfil({ responsableId: gonzalo, grupoId: cuant })(d);

  // --- Proyectos con identidad distinta, en diferentes etapas de estudio.
  // Cada uno cierra en su fecha, según lo avanzado: el más adelantado primero
  // (con una sola fecha para todos, «Fecha final» no ordenaba nada). ---
  const proyectos = [
    { nombre: 'Encuesta de satisfacción ciudadana', codigo: 'SAT-2026', cliente: 'Municipalidad de Lima', icono: 'FlaskConical', etapa: 'campo', deadline: '2026-09-25' },
    { nombre: 'Estudio de hábitos digitales', codigo: 'DIG-2026', cliente: 'Telecom Andina', icono: 'ChartPie', etapa: 'planificacion', deadline: '2026-10-09' },
    { nombre: 'Evaluación de programa social', codigo: 'SOC-2026', cliente: 'Ministerio de Desarrollo', icono: 'ClipboardList', etapa: 'procesamiento', deadline: '2026-09-11' },
    { nombre: 'Diagnóstico de clima laboral', codigo: 'CLI-2026', cliente: 'Corporación Volar', icono: 'Compass', etapa: 'inicio', deadline: '2026-11-13' },
  ];
  const pid = {};
  for (const p of proyectos) {
    d = addProyecto({ nombre: p.nombre, codigo: p.codigo, cliente: p.cliente, deadline: p.deadline, icono: p.icono })(d);
    pid[p.codigo] = ultimoProyecto(d);
    // DIG entró a Planificación el lunes previo: un cambio de etapa en «Qué pasó».
    d = cambiarEtapaEstudio({ proyectoId: pid[p.codigo], etapaEstudio: p.etapa, fecha: p.codigo === 'DIG-2026' ? '2026-07-20' : '2026-07-01' })(d);
    // Tres aprobados y el de «inicio» sin aprobar: el foco distingue ambos.
    if (p.etapa !== 'inicio') d = updProyecto(pid[p.codigo], { fechaAprobacion: '2026-06-24', aprobacionReferencia: `OS ${p.codigo}` })(d);
    d = addEtapa(pid[p.codigo], { nombre: 'Ejecución', inicio: '2026-07-20', fin: '2026-09-11' })(d);
  }

  // --- Funciones: los aprobados tienen quién coordina y quién ejecuta; el de
  // «inicio» aún no (su conducción sin asignar es real). La salud queda
  // variada: uno bien, otros en observación o en riesgo. ---
  const otrasFunciones = {
    'SAT-2026': [{ responsabilidad: 'campo', responsableId: kamila }, { responsabilidad: 'recopilador', recurso: 'Kobo' }],
    'SOC-2026': [{ responsabilidad: 'procesamiento', responsableId: renzo }],
  };
  for (const [codigo, ejecuta] of [['SAT-2026', renzo], ['DIG-2026', ulises], ['SOC-2026', kamila]]) {
    d = actualizarAsignacionesProyecto({
      proyectoId: pid[codigo], fecha: '2026-06-24',
      asignaciones: [{ responsabilidad: 'coordina', responsableId: gonzalo }, { responsabilidad: 'ejecuta', responsableId: ejecuta }, ...(otrasFunciones[codigo] ?? [])],
    })(d);
  }

  // --- Macros: carga deliberadamente desigual (hoy ≈ 2026-07-22) ---
  // Bruno SOBRECARGADO: tres macros solapadas cruzando los feriados 28-29 jul.
  const macros = [
    { p: 'SAT-2026', nombre: 'Trabajo de campo', inicio: '2026-07-20', fin: '2026-08-14', resp: renzo },
    { p: 'DIG-2026', nombre: 'Diseño de instrumento', inicio: '2026-07-20', fin: '2026-08-07', resp: renzo },
    { p: 'SOC-2026', nombre: 'Procesamiento de datos', inicio: '2026-07-27', fin: '2026-08-21', resp: renzo },
    // Carla: carga media.
    { p: 'SAT-2026', nombre: 'Supervisión de campo', inicio: '2026-07-24', fin: '2026-08-20', resp: kamila },
    { p: 'CLI-2026', nombre: 'Kickoff y plan de trabajo', inicio: '2026-08-03', fin: '2026-08-14', resp: kamila },
    // Hugo: carga ligera (una sola macro).
    { p: 'DIG-2026', nombre: 'Revisión de literatura', inicio: '2026-08-10', fin: '2026-08-21', resp: ulises },
    // Andrés: coordinación puntual.
    { p: 'SOC-2026', nombre: 'Revisión de instrumentos', inicio: '2026-07-20', fin: '2026-07-24', resp: gonzalo },
  ];
  for (const m of macros) {
    d = addMacro({
      proyectoId: pid[m.p], etapaId: ultimaEtapa(d, pid[m.p]),
      nombre: m.nombre, inicio: m.inicio, fin: m.fin, responsableId: m.resp,
    })(d);
  }

  // --- Jerarquía para QA de macros y micros: SAT-2026 tiene dos fases, y sus
  // macros micros suficientes para arrastrar entre macros y entre fases. ---
  const macroDe = (codigo, nombre) => d.macros.find((m) => m.proyectoId === pid[codigo] && m.nombre === nombre)?.id;
  d = addEtapa(pid['SAT-2026'], { nombre: 'Planificación e insumos', inicio: '2026-07-06', fin: '2026-07-17' })(d);
  d = addMacro({
    proyectoId: pid['SAT-2026'], etapaId: ultimaEtapa(d, pid['SAT-2026']),
    nombre: 'Revisión del instrumento', inicio: '2026-07-06', fin: '2026-07-15', responsableId: kamila,
  })(d);
  for (const [macro, nombre, fecha, dias, resp] of [
    ['Trabajo de campo', 'Capacitación de encuestadores', '2026-07-20', 1, renzo],
    ['Trabajo de campo', 'Piloto en Lima Norte', '2026-07-21', 2, renzo],
    ['Trabajo de campo', 'Cierre de cuotas en Lima Sur', '2026-08-03', 2, renzo],
    ['Supervisión de campo', 'Control de calidad de la primera semana', '2026-07-24', 1, kamila],
    ['Revisión del instrumento', 'Ajuste de preguntas filtro', '2026-07-08', 2, kamila],
  ]) {
    d = addMicro({ proyectoId: pid['SAT-2026'], macroId: macroDe('SAT-2026', macro), nombre, fecha, dias, responsableId: resp })(d);
  }

  // --- Dependencias (D6): para revisar la capa «Resaltar fechas críticas».
  // Dos vínculos consistentes y uno por revisar (la supervisión empieza antes
  // de que termine el campo). Directo en los datos: sin historial de cambios,
  // para no mover «Qué pasó» del Resumen operativo. ---
  const microDe = (codigo, nombre) => d.micros.find((m) => m.proyectoId === pid[codigo] && m.nombre === nombre)?.id;
  const vinculos = new Map([
    [`macro:${macroDe('SAT-2026', 'Trabajo de campo')}`, `macro:${macroDe('SAT-2026', 'Revisión del instrumento')}`],
    [`macro:${macroDe('SAT-2026', 'Supervisión de campo')}`, `macro:${macroDe('SAT-2026', 'Trabajo de campo')}`],
    [`micro:${microDe('SAT-2026', 'Piloto en Lima Norte')}`, `micro:${microDe('SAT-2026', 'Capacitación de encuestadores')}`],
  ]);
  d = {
    ...d,
    macros: d.macros.map((m) => (vinculos.has(`macro:${m.id}`) ? { ...m, predecesoraClave: vinculos.get(`macro:${m.id}`) } : m)),
    micros: d.micros.map((m) => (vinculos.has(`micro:${m.id}`) ? { ...m, predecesoraClave: vinculos.get(`micro:${m.id}`) } : m)),
  };

  // --- Micros: esfuerzo adicional que se apila sobre las macros ---
  d = addMicro({ proyectoId: pid['SAT-2026'], macroId: null, nombre: 'Piloto de campo', fecha: '2026-07-23', dias: 2, responsableId: renzo })(d);
  d = addMicro({ proyectoId: pid['SOC-2026'], macroId: null, nombre: 'Sintaxis de limpieza', fecha: '2026-08-04', dias: 2, responsableId: kamila })(d);
  // Una micro todavía sin responsable (29 sep): el estado «Sin responsable» se
  // ve y se asigna desde el detalle del cronograma.
  d = addMicro({ proyectoId: pid['CLI-2026'], macroId: macroDe('CLI-2026', 'Kickoff y plan de trabajo'), nombre: 'Validar el plan con la contraparte', fecha: '2026-08-12', dias: 1, responsableId: null })(d);

  // --- Eventos con hora (D20): para ver en el mes la hora a la derecha del
  // título, como en la referencia del dueño (Calendario de macOS). ---
  d = addEvento({ titulo: 'Reunión con el cliente', tipo: 'reunion', fecha: '2026-07-23', horaInicio: '10:00', horaFin: '11:00', proyectoId: pid['SAT-2026'], responsableIds: [renzo] })(d);
  d = addEvento({ titulo: 'Revisión de tablas', tipo: 'reunion', fecha: '2026-07-24', horaInicio: '15:30', horaFin: '16:30', proyectoId: pid['DIG-2026'], responsableIds: [kamila] })(d);

  // --- Entregables: cada uno dentro de la macro que lo produce, como en el
  // modelo del dueño (docs/producto/plan-trabajo-y-revision.md). ---
  const etapaCampo = d.macros.find((m) => m.id === macroDe('SAT-2026', 'Trabajo de campo'))?.etapaId ?? null;
  d = addMacro({ proyectoId: pid['SAT-2026'], etapaId: etapaCampo, nombre: 'Redacción del informe de campo', inicio: '2026-08-17', fin: '2026-08-18', responsableId: renzo })(d);
  d = addEntregable(pid['SAT-2026'], { nombre: 'Informe de trabajo de campo', macroId: macroDe('SAT-2026', 'Redacción del informe de campo'), responsableIds: [renzo] })(d);
  d = addEntregable(pid['SOC-2026'], { nombre: 'Base de datos final', macroId: macroDe('SOC-2026', 'Procesamiento de datos'), responsableIds: [kamila] })(d);
  // Un nombre largo colgado de una micro, como los del dueño: el cronograma
  // debe leerlo entero en su columna, sin cortarlo junto al rombo.
  d = addEntregable(pid['SAT-2026'], { nombre: 'Reporte de control de calidad: rechazos por encuestador, causas y plan de supervisión', microId: microDe('SAT-2026', 'Control de calidad de la primera semana'), responsableIds: [kamila] })(d);

  // --- Por revisar (F5): un entregable y un control Pulso en revisión ---
  const informeCampo = d.proyectos.find((p) => p.id === pid['SAT-2026']).entregables.at(-1).id;
  d = enFecha('2026-07-20', updSub(pid['SAT-2026'], 'entregables', informeCampo, { estado: 'en_revision' }))(d);
  d = enFecha('2026-07-20', setControlProyecto(pid['SOC-2026'], 'productos', {
    estado: 'en_revision', responsableId: gonzalo, fechaObjetivo: '2026-09-29',
  }, 'Productos enviados para revisión'))(d);

  // --- Qué pasó en la última semana (Resumen operativo): una fecha movida con
  // su motivo y una macro terminada. El «hoy» del guion es miércoles: solo el
  // viernes y el lunes previos caen en la última semana sea cual sea el día real. ---
  const supervision = macroDe('SAT-2026', 'Supervisión de campo');
  d = enFecha('2026-07-17', updMacro(supervision, { fin: '2026-08-21' }, { motivo: 'El cliente amplió la muestra en Lima Sur' }))(d);
  d = enFecha('2026-07-17', updMacro(macroDe('CLI-2026', 'Kickoff y plan de trabajo'), { fin: '2026-08-18' }, { motivo: 'La contraparte pidió dos días más para revisar el plan de trabajo' }))(d);
  d = enFecha('2026-07-20', confirmarActividadRealizada({
    kind: 'macro', id: macroDe('SOC-2026', 'Revisión de instrumentos'),
    ejecutor: 'pulso', responsableIds: [gonzalo], confirmadoEn: '2026-07-20T15:00:00.000Z',
  }))(d);

  // --- El resto del modelo (30 set): una serie de reportes semanales, cada
  // viernes dentro de «Supervisión de campo» y con su entregable, y una
  // actividad diaria que dura lo que dura el campo. Fechadas antes de la
  // última semana para no aparecer en «Qué pasó». ---
  d = enFecha('2026-07-10', crearSerieDeEntregas({
    proyectoId: pid['SAT-2026'], macroId: macroDe('SAT-2026', 'Supervisión de campo'), nombre: 'Reporte de avance del campo',
    fechas: fechasDeSerie({ desde: '2026-07-31', hasta: '2026-08-21' }), responsableIds: [kamila],
  }))(d);
  // Los reportes van al cliente, con un día hábil para revisarlos.
  for (const e of d.proyectos.find((p) => p.id === pid['SAT-2026']).entregables.filter((item) => item.nombre.startsWith('Reporte de avance del campo'))) {
    d = updSub(pid['SAT-2026'], 'entregables', e.id, { clase: 'cliente', anticipacionDias: 1 })(d);
  }
  d = addTareaFija({ responsableId: ulises, titulo: 'Digitación de las fichas del día', dias: [1, 2, 3, 4, 5], macroId: macroDe('SAT-2026', 'Trabajo de campo'), desde: '2026-07-20' })(d);

  // --- Bitácora: entradas de distintos tipos y proyectos ---
  d = addEntrada({ proyectoId: pid['SAT-2026'], tipo: 'avance', texto: 'Piloto de campo completado en dos distritos; sin incidencias mayores.', autorId: renzo, fecha: '2026-07-21' })(d);
  d = addEntrada({ proyectoId: pid['SOC-2026'], tipo: 'dificultad', texto: 'Retraso en la entrega de la base administrativa por parte del cliente.', autorId: kamila, fecha: '2026-07-20' })(d);
  d = addEntrada({ proyectoId: pid['DIG-2026'], tipo: 'decision', texto: 'Se aprueba ampliar la muestra a 1200 casos para mayor precisión.', autorId: gonzalo, fecha: '2026-07-18' })(d);
  // La decisión queda en seguimiento de Andrés (Por revisar · Yo).
  d = updEntrada(d.bitacora.at(-1).id, { seguimientoEstado: 'en_seguimiento', seguimientoResponsableId: gonzalo, seguimientoFecha: '2026-10-02' })(d);
  d = addEntrada({ proyectoId: pid['CLI-2026'], tipo: 'reunion', texto: 'Kickoff con contraparte; se acordó el cronograma preliminar.', autorId: kamila, fecha: '2026-07-15' })(d);

  // --- Lecciones aprendidas: una que funcionó y otras por mejorar ---
  d = addLeccion({ proyectoId: pid['SAT-2026'], etapa: 'campo', tipo: 'repetir', titulo: 'Piloto en dos distritos antes del despliegue', quepaso: 'El piloto en Lima Norte y Lima Sur mostró dos preguntas filtro confusas antes de salir a campo completo.', aprendizaje: 'Hacer siempre un piloto corto en al menos dos zonas distintas y ajustar el instrumento antes del despliegue.', autorId: gonzalo, fecha: '2026-07-17' })(d);
  d = addLeccion({ proyectoId: pid['SOC-2026'], etapa: 'preprocesamiento', tipo: 'mejorar', titulo: 'La base administrativa llegó tarde', quepaso: 'El cliente entregó la base con dos semanas de retraso y se comprimió la limpieza.', aprendizaje: 'Pedir la base en el acta de inicio con fecha comprometida y un responsable del lado del cliente.', autorId: kamila, fecha: '2026-07-10' })(d);
  d = addLeccion({ proyectoId: pid['SAT-2026'], etapa: 'planificacion', tipo: 'mejorar', titulo: 'Cuotas por distrito sin holgura', quepaso: 'Las cuotas de Lima Sur se cerraron al límite porque el plan no dejaba días de reserva.', aprendizaje: 'Reservar uno o dos días de holgura por zona en el plan de campo.', autorId: gonzalo, fecha: '2026-06-26' })(d);

  // --- Trabajo interno (16 dic 2026): un frente sin cliente ni fecha final,
  // con una iniciativa en curso (una serie de sesiones) y otra terminada que
  // anota su producto. ---
  d = addProyecto({ nombre: 'Herramientas del equipo', codigo: 'HERR', icono: 'Wrench', naturaleza: 'frente' })(d);
  const frente = ultimoProyecto(d);
  d = addMacro({ proyectoId: frente, etapaId: null, nombre: 'Capacitación en entregables', inicio: '2026-06-01', fin: '2026-06-12', responsableId: gonzalo })(d);
  d = updMacro(d.macros.at(-1).id, { estado: 'hecha', producto: 'Guía de entregables para el equipo' })(d);
  d = addMacro({ proyectoId: frente, etapaId: null, nombre: 'Guía de uso de la herramienta de campo', inicio: '2026-07-20', fin: '2026-07-31', responsableId: gonzalo })(d);
  const guia = d.macros.at(-1).id;
  for (const [nombre, fecha] of [['Sesión 1: editor de formularios', '2026-07-20'], ['Sesión 2: materiales de campo', '2026-07-23'], ['Sesión 3: monitoreo de campo', '2026-07-27'], ['Sesión 4: gráficos y tablero', '2026-07-30']]) {
    d = addMicro({ proyectoId: frente, macroId: guia, nombre, fecha, dias: 1, responsableId: gonzalo })(d);
  }
  // La primera sesión ya se dio; la guía está en curso.
  d = updMacro(guia, { estado: 'en_curso' })(d);
  d = updMicro(d.micros.find((mi) => mi.macroId === guia).id, { estado: 'hecha' })(d);

  // --- Feriados: Fiestas Patrias (días hábiles que cruzan las macros) ---
  d = marcarFeriado({ fecha: '2026-07-28', nombre: 'Fiestas Patrias' })(d);
  d = marcarFeriado({ fecha: '2026-07-29', nombre: 'Fiestas Patrias' })(d);

  return d;
}
