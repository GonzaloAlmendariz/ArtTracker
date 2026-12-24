// Reporte del equipo: cada persona cuenta al final del día, desde su propio
// enlace, qué hizo en cada proyecto y cómo le fue en cada tarea. ArtTracker
// publica la «hoja» de cada día en el servicio web (servicios/reporte-equipo/) y trae
// los reportes enviados a `data.reportesDia`, una fila por día y persona.
//
// La hora límite es la misma del aviso del Reporte del día: a esa hora se
// avisa quién envió su reporte y quién no. El reporte es lo que la persona
// cuenta; «Va bien / No va bien» sigue siendo el juicio del dueño.
import {
  ESTADO_ENTREGABLE_LABEL, RESPONSABILIDAD_LABEL, ROL_LABEL, addDays, entregableCerrado, entregablesDeMacro,
  diasLaborables, entregablesDeMicro, fechaDeEntrega, feriadosSet, fmtCorto, hoyISO, responsablesDeActividad,
} from './domain.js';
import { proyectosEnMarcha } from './coordination.js';
import { ajustesCierreDia, esDiaDeCierre, personasDelCierre, tareasDelCierre, textoDiasFija } from './cierre-dia.js';
import { cicloDe, fechaRevision } from './revision.js';
import { cuandoMomento, diaDeTrabajo, textoMomento } from './momento-dia.js';
import { conservarDesconocidos } from './campos-desconocidos.js';
import { esperaActiva } from './esperas.js';
import { pasosDelProducto } from './pasos-del-producto.js';
import { horaDicha } from './notas-plan/horas.js';
import { leerEspacio } from './espacio.js';
import { tareaDelEquipo } from './que-te-toca.js';

const lista = (valor) => (Array.isArray(valor) ? valor : []);
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const TOKEN = /^[a-f0-9]{32}$/;

// `reprogramada` solo lo usa un evento (una macro de un día): no se hizo en su
// día y queda para otra fecha.
export const AVANCES = Object.freeze(['avance', 'terminada', 'trabada', 'nada', 'reprogramada']);
// «En espera» y no «Con impedimento»: que nadie evite marcarlo por miedo a
// que suene a falla. El valor guardado sigue siendo `trabada`.
export const AVANCE_LABEL = Object.freeze({ avance: 'En avance', terminada: 'Completada', trabada: 'En espera', nada: 'Sin avance', reprogramada: 'Reprogramado' });
// El rótulo según la tarea: un evento se «realiza» y una tarea diaria se
// «realiza» o no; lo demás avanza o se completa.
export function etiquetaAvance(tarea, avance) {
  if (tarea?.evento && avance === 'terminada') return 'Realizado';
  if (tarea?.tipo === 'fija') return { terminada: 'Realizada', nada: 'No realizada' }[avance] ?? AVANCE_LABEL[avance];
  return AVANCE_LABEL[avance];
}
// Hora límite con la que se estrena el reporte: el equipo envía antes de las 5:40 p. m.
export const HORA_LIMITE_INICIAL = '17:40';
// Estados de un entregable que la persona puede informar desde su reporte.
// Es información para el dueño: el estado real se cambia en ArtTracker.
export const ESTADOS_ENTREGABLE_INFORMADOS = Object.freeze(['en_curso', 'en_revision', 'entregado']);
// Días que se publican por adelantado: así el sábado hay hoja aunque la Mac
// esté apagada.
export const DIAS_PUBLICADOS = 7;

// Dirección del servicio donde el equipo llena su reporte (Cloudflare). Se
// propone al conectar; no es secreta: el equipo la abre en su navegador.
export const SERVICIO_REPORTE_PREDETERMINADO = 'https://arttracker-reporte.flowtracker-gonzalo.workers.dev';

export function ajustesReporteEquipo(data) {
  const origen = data?.ajustes?.reporteEquipo ?? {};
  const enlaces = {};
  for (const [id, token] of Object.entries(origen.enlaces ?? {})) {
    if (id && TOKEN.test(token ?? '')) enlaces[id] = token;
  }
  // Enlace del equipo: uno solo para todos (p. ej. en el grupo de WhatsApp);
  // al abrirlo, cada quien elige quién es.
  const equipo = TOKEN.test(origen.equipo ?? '') ? origen.equipo : '';
  // Por ahora el reporte no es obligatorio (dueño, 30 set): cada persona puede
  // enviarlo aunque falten tareas. El dueño lo puede exigir desde el diálogo.
  // Lo que esta versión no conoce pasa sin tocar: los mutadores guardan esta
  // lectura de vuelta en ajustes.reporteEquipo. Un enlace con token inválido
  // sí se descarta, a propósito.
  return conservarDesconocidos(origen, ['activo', 'enlaces', 'equipo', 'obligatorio'], {
    activo: origen.activo === true, enlaces, equipo, obligatorio: origen.obligatorio === true,
  });
}

export function nuevoToken() {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const enlaceDePersona = (base, token) => `${String(base ?? '').replace(/\/+$/, '')}/r/${token}`;
export const enlaceDelEquipo = (base, token) => `${String(base ?? '').replace(/\/+$/, '')}/equipo/${token}`;

// El plazo, dicho igual en ArtTracker y en el formulario del equipo.
// Con momento del día, el último día lo dice: «Solo hoy, hasta el mediodía»,
// «Venció hoy al mediodía».
export function textoPlazoTarea(tarea, hoy) {
  if (tarea.tipo === 'fija') return textoDiasFija(tarea.dias);
  const conMomento = (texto) => (tarea.momento && tarea.fin === hoy ? `${texto}, ${textoMomento(tarea.momento)}` : texto);
  const vencio = () => (tarea.fin === hoy && tarea.momento ? `Venció hoy ${cuandoMomento(tarea.momento)}` : `Venció el ${fmtCorto(tarea.fin)}`);
  if (tarea.tipo === 'compromiso') {
    if (!tarea.fin) return 'Sin fecha';
    if (tarea.vencida) return vencio();
    return tarea.fin === hoy ? conMomento('Vence hoy') : `Vence el ${fmtCorto(tarea.fin)}`;
  }
  if (tarea.vencida) return vencio();
  if (tarea.diasTotales === 1) return conMomento('Solo hoy');
  return conMomento(`Día ${tarea.diaActual} de ${tarea.diasTotales}`);
}

// Un acuerdo de reunión que repite una tarea del cronograma («Ulises
// finalizar PPT de casos de burla para 30 set» y la micro «Finalizar PPT de
// casos de burla») se marca con `igualA`: el formulario lo presenta una sola
// vez y registra lo mismo para ambos.
const normal = (texto) => String(texto ?? '').toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9ñ ]+/g, ' ').replace(/\s+/g, ' ').trim();
export function unirRepetidas(tareas) {
  const plan = tareas.filter((t) => t.tipo === 'macro' || t.tipo === 'micro')
    .map((t) => ({ clave: t.clave, titulo: normal(t.titulo) }))
    .filter((t) => t.titulo.length >= 12);
  return tareas.map((tarea) => {
    if (tarea.tipo !== 'compromiso') return tarea;
    const texto = normal(tarea.titulo);
    const igual = plan.find((t) => texto.includes(t.titulo));
    return igual ? { ...tarea, igualA: igual.clave } : tarea;
  });
}

// El plazo como lo ve el equipo: sin «Venció» ni juicio, solo la fecha.
export function textoPlazoEquipo(tarea, hoy) {
  if (tarea.tipo === 'fija') return textoDiasFija(tarea.dias);
  const conMomento = (texto) => (tarea.momento && tarea.fin === hoy ? `${texto}, ${textoMomento(tarea.momento)}` : texto);
  if (tarea.tipo === 'compromiso') {
    if (!tarea.fin) return 'Sin fecha';
    return tarea.fin === hoy ? conMomento('Para hoy') : `Fecha prevista: ${fmtCorto(tarea.fin)}`;
  }
  if (tarea.vencida) return `Fecha prevista: ${fmtCorto(tarea.fin)}`;
  // Un evento con hora dice a qué hora es: «Hoy a las 09:00».
  if (tarea.diasTotales === 1) return tarea.horario ? `Hoy ${tarea.horario}` : conMomento('Para hoy');
  return conMomento(`Día ${tarea.diaActual} de ${tarea.diasTotales}`);
}

// Las hojas de hoy y de los próximos días, listas para publicar. Una fecha sin
// nadie que reporte va en `quitar`, para que el servicio borre una hoja vieja.
const proyectosDeHoja = (data) => [...proyectosEnMarcha(data).values()].map((proyecto) => ({
  id: proyecto.id, nombre: proyecto.nombre, codigo: proyecto.codigo ?? '', color: proyecto.color ?? '', icono: proyecto.icono ?? '',
}));

// Las personas de la hoja de un día, cada una con sus tareas y su contexto
// (sin enlace). `incluir(responsableId)` elige a quiénes.
function personasDeHoja(data, fecha, incluir) {
  const nombres = new Map(lista(data?.responsables).map((persona) => [persona.id, persona.nombre]));
  const personasPorId = new Map(lista(data?.responsables).map((persona) => [persona.id, persona]));
  const proyectosPorId = new Map(lista(data?.proyectos).map((proyecto) => [proyecto.id, proyecto]));
  const macros = new Map(lista(data?.macros).map((macro) => [macro.id, macro]));
  const feriados = feriadosSet(data);
  const micros = new Map(lista(data?.micros).map((micro) => [micro.id, micro]));
  // Qué hace cada quien en cada proyecto: sus funciones en las asignaciones.
  const funcionesDe = (responsableId) => {
    const salida = {};
    for (const proyecto of proyectosPorId.values()) {
      const propias = lista(proyecto.asignaciones)
        .filter((a) => a?.sujetoTipo !== 'recurso' && a?.responsableId === responsableId)
        .map((a) => RESPONSABILIDAD_LABEL[a.responsabilidad])
        .filter(Boolean);
      if (propias.length) salida[proyecto.id] = [...new Set(propias)];
    }
    return salida;
  };
  // Contexto de una macro o micro: su fase, con quién la comparte y sus
  // entregables abiertos.
  const contexto = (tarea, responsableId) => {
    const [kind, id] = tarea.clave.split(':');
    // Una actividad recurrente con macro va dentro de su proceso y su fase.
    if (kind === 'fija' && tarea.macroId) {
      const macroFija = macros.get(tarea.macroId);
      const etapaFija = macroFija?.etapaId ? lista(proyectosPorId.get(macroFija.proyectoId)?.etapas).find((e) => e.id === macroFija.etapaId) : null;
      return {
        fase: etapaFija ? { id: etapaFija.id, nombre: etapaFija.nombre } : null,
        macro: macroFija ? { id: macroFija.id, nombre: macroFija.nombre } : null,
      };
    }
    const actividad = kind === 'micro' ? micros.get(id) : kind === 'macro' ? macros.get(id) : null;
    if (!actividad) return {};
    const proyecto = proyectosPorId.get(actividad.proyectoId);
    const macro = kind === 'micro' && actividad.macroId ? macros.get(actividad.macroId) : null;
    // La fase del plan: la de la macro (o la de la macro de la micro).
    const etapaId = (macro ?? (kind === 'macro' ? actividad : null))?.etapaId;
    const etapa = etapaId ? lista(proyecto?.etapas).find((e) => e.id === etapaId) : null;
    const entregables = (kind === 'micro' ? entregablesDeMicro(proyecto, id) : entregablesDeMacro(proyecto, id))
      .filter((e) => !entregableCerrado(e))
      .map((e) => {
        const ciclo = cicloDe(e);
        return {
          id: e.id, nombre: e.nombre, fecha: fechaDeEntrega(e) ?? '', estado: e.estado ?? 'pendiente',
          estadoTexto: ESTADO_ENTREGABLE_LABEL[e.estado] ?? 'Pendiente',
          ciclo: { fase: ciclo.fase, ronda: ciclo.ronda, comentarios: ciclo.comentarios, plazo: ciclo.plazo, fechaRevision: fechaRevision(e, feriados) },
        };
      });
    const companeros = responsablesDeActividad(actividad)
      .filter((otro) => otro !== responsableId)
      .map((otro) => nombres.get(otro))
      .filter(Boolean);
    return {
      fase: etapa ? { id: etapa.id, nombre: etapa.nombre } : null,
      macro: macro ? { id: macro.id, nombre: macro.nombre } : null,
      companeros,
      entregables,
    };
  };
  if (!esDiaDeCierre(data, fecha)) return [];
  return tareasDelCierre(data, fecha)
        .filter((persona) => incluir(persona.responsableId))
        .map((persona) => ({
          responsableId: persona.responsableId,
          nombre: nombres.get(persona.responsableId) ?? '',
          cargo: ROL_LABEL[personasPorId.get(persona.responsableId)?.rol] && personasPorId.get(persona.responsableId)?.rol !== 'sin_definir'
            ? ROL_LABEL[personasPorId.get(persona.responsableId).rol] : '',
          funciones: funcionesDe(persona.responsableId),
          tareas: unirRepetidas(persona.tareas).map((tarea) => ({
            ...contexto(tarea, persona.responsableId),
            clave: tarea.clave,
            tipo: tarea.tipo,
            titulo: tarea.titulo,
            proyectoId: tarea.proyectoId ?? null,
            plazo: textoPlazoEquipo(tarea, fecha),
            fin: tarea.fin ?? '',
            vencida: Boolean(tarea.vencida),
            ...(tarea.evento ? { evento: true } : {}),
            ...(tarea.igualA ? { igualA: tarea.igualA } : {}),
          })),
        }));
}

export function hojasDelEquipo(data, desde = hoyISO(), dias = DIAS_PUBLICADOS) {
  const { enlaces, equipo, obligatorio } = ajustesReporteEquipo(data);
  const { hora } = ajustesCierreDia(data);
  const proyectos = proyectosDeHoja(data);
  const hojas = [];
  const quitar = [];
  for (let i = 0; i < dias; i += 1) {
    const fecha = addDays(desde, i);
    const personas = personasDeHoja(data, fecha, (id) => enlaces[id])
      .map((persona) => ({ token: enlaces[persona.responsableId], ...persona }));
    if (personas.length) hojas.push({ fecha, horaLimite: hora, equipo, obligatorio, proyectos, personas });
    else quitar.push(fecha);
  }
  return { hojas, quitar };
}

// ── Reportes recibidos ──────────────────────────────────────────────────────
const texto = (valor, max) => String(valor ?? '').trim().slice(0, max);
// Un evento reprogramado lleva su fecha aparte del motivo.
const fechaNueva = (t) => (t.avance === 'reprogramada' && ISO.test(t.nuevaFecha ?? '') ? { nuevaFecha: t.nuevaFecha } : {});
function limpiarReporte(reporte) {
  if (!reporte || !ISO.test(reporte.fecha ?? '') || !reporte.responsableId || !reporte.enviadoEn) return null;
  if (!Number.isFinite(Date.parse(reporte.enviadoEn))) return null;
  return {
    fecha: reporte.fecha,
    responsableId: String(reporte.responsableId),
    enviadoEn: reporte.enviadoEn,
    primeroEn: reporte.primeroEn ?? reporte.enviadoEn,
    envios: Math.max(1, Number(reporte.envios) || 1),
    aTiempo: reporte.aTiempo !== false,
    ...(reporte.enApp === true ? { enApp: true } : {}),
    proyectos: lista(reporte.proyectos).filter((id) => typeof id === 'string'),
    tareas: lista(reporte.tareas)
      .filter((t) => t?.clave && AVANCES.includes(t.avance))
      .map((t) => ({ clave: String(t.clave), titulo: texto(t.titulo, 400), tipo: texto(t.tipo, 20), proyectoId: t.proyectoId ?? null, avance: t.avance, nota: texto(t.nota, 1000), ...fechaNueva(t) })),
    entregables: lista(reporte.entregables)
      .filter((e) => e?.id && ESTADOS_ENTREGABLE_INFORMADOS.includes(e.estado))
      .map((e) => ({ id: String(e.id), nombre: texto(e.nombre, 200), tareaClave: String(e.tareaClave ?? ''), estado: e.estado })),
    extras: lista(reporte.extras)
      .map((x) => ({ proyectoId: x?.proyectoId ?? null, nota: texto(x?.nota, 1500) }))
      .filter((x) => x.nota),
    general: texto(reporte.general, 2000),
  };
}
const llave = (reporte) => `${reporte.fecha}|${reporte.responsableId}`;

export function normalizarReportesDia(valor) {
  const porLlave = new Map();
  for (const crudo of lista(valor)) {
    const reporte = limpiarReporte(crudo);
    if (!reporte) continue;
    const previo = porLlave.get(llave(reporte));
    if (!previo || previo.enviadoEn < reporte.enviadoEn) porLlave.set(llave(reporte), reporte);
  }
  return [...porLlave.values()];
}

// Suma lo que llegó del servicio. Devuelve los mismos datos si no hay nada
// nuevo, para no guardar ni avisar de gusto.
export function fusionarReportes(data, recibidos) {
  const actuales = new Map(lista(data?.reportesDia).map((reporte) => [llave(reporte), reporte]));
  let cambios = 0;
  let conAvisos = data;
  for (const reporte of normalizarReportesDia(recibidos)) {
    const previo = actuales.get(llave(reporte));
    if (previo && previo.enviadoEn >= reporte.enviadoEn) continue;
    actuales.set(llave(reporte), reporte);
    conAvisos = avisarCompletadas(conAvisos, reporte);
    cambios += 1;
  }
  return cambios ? { ...conAvisos, reportesDia: [...actuales.values()] } : data;
}

export function reporteDe(data, fecha, responsableId) {
  return lista(data?.reportesDia).find((reporte) => reporte.fecha === fecha && reporte.responsableId === responsableId) ?? null;
}

// Quién debía reportar ese día y quién lo hizo. Deben reportar todas las
// personas del cierre que trabajan ese día y tienen enlace o entran a la app
// con su cuenta, tengan o no tareas: también cuenta lo que hicieron fuera de
// la lista.
export function estadoReportesDelDia(data, fecha = hoyISO()) {
  const { activo, enlaces } = ajustesReporteEquipo(data);
  if (!activo || !esDiaDeCierre(data, fecha)) return { activo, personas: [], enviaron: [], faltan: [] };
  const personas = personasDelCierre(data, fecha)
    .filter((persona) => enlaces[persona.id] || reportaEnApp(data, persona))
    .map((persona) => ({ persona, reporte: reporteDe(data, fecha, persona.id) }));
  return {
    activo,
    personas,
    enviaron: personas.filter((p) => p.reporte).map((p) => p.persona),
    faltan: personas.filter((p) => !p.reporte).map((p) => p.persona),
  };
}

export function textoAvisoReportes({ enviaron, faltan }) {
  const nombres = (personas) => personas.map((persona) => persona.nombre).join(', ');
  if (!enviaron.length && !faltan.length) return '';
  if (!faltan.length) return `Reportes completos: ${nombres(enviaron)}.`;
  if (!enviaron.length) return `Ningún reporte recibido. Pendientes: ${nombres(faltan)}.`;
  return `Recibidos: ${nombres(enviaron)}. Pendientes: ${nombres(faltan)}.`;
}

// Hora del envío en Lima, "5:12 p. m.".
export function horaDeEnvio(iso) {
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? horaDicha(new Date(ms - 5 * 3600000).toISOString().slice(11, 16)) : '';
}

// ── El reporte dentro de la app (versión 2, tanda 12) ──────────────────────
// Con la app abierta al equipo, cada persona con correo llena su reporte en Tu
// espacio, con el mismo inicio de sesión: sin enlace suelto. Lo que envía va
// directo a `data.reportesDia`, igual que lo que trae el servicio externo, y
// coordinación lo ve en el Reporte del día.
export const reportaEnApp = (data, persona) => Boolean(leerEspacio(data).equipoAbierto && persona?.correo && persona.estado !== 'retirado');

// Instante límite del día en Lima (UTC-5, sin horario de verano).
const instanteLimite = (fecha, hora) => Date.parse(`${fecha}T${hora}:00-05:00`);

// La respuesta que la app ya puede proponer, con el hecho que la sostiene
// (dueño, 23 dic). Solo con algo registrado ese día: que no haya registro no
// quiere decir que no se trabajó. Completada, nunca por pasos marcados: solo
// por un aviso o un envío.
// { avance, porque, nota? } o null.
function respuestaPropuesta(data, personaId, tarea, fecha) {
  const [kind, id] = String(tarea.clave ?? '').split(/:(.*)/s);
  if (kind !== 'macro' && kind !== 'micro') return null;
  const actividad = lista(data?.[`${kind}s`]).find((a) => a.id === id);
  if (!actividad) return null;
  const esHoy = (instante) => Boolean(instante) && !Number.isNaN(Date.parse(instante)) && diaEnZona(new Date(instante)) === fecha;
  if (actividad.avisoListo?.por === personaId && esHoy(actividad.avisoListo.en)) {
    return { avance: 'terminada', porque: `Avisaste a las ${horaDeEnvio(actividad.avisoListo.en)}` };
  }
  const proyecto = lista(data?.proyectos).find((p) => p.id === actividad.proyectoId);
  for (const e of lista(proyecto?.entregables)) {
    const ronda = lista(e.rondas).at(-1);
    if (ronda?.enviadoPor !== personaId || !esHoy(ronda.enviadoEn)) continue;
    const suya = e[`${kind}Id`] === id || (kind === 'micro' && pasosDelProducto(data, proyecto.id, e).some((mi) => mi.id === id));
    if (suya) return { avance: 'terminada', porque: `Enviaste la versión ${ronda.n} a las ${horaDeEnvio(ronda.enviadoEn)}` };
  }
  if (esperaActiva(actividad) && !actividad.espera.abierta && actividad.espera.de) {
    return { avance: 'trabada', porque: `En espera de ${actividad.espera.de}`, nota: [`Respuesta de ${actividad.espera.de}`, actividad.espera.que].filter(Boolean).join(': ') };
  }
  const pasos = lista(actividad.pasos);
  const hoyHechos = pasos.filter((p) => p.hecho && esHoy(p.hechoEn)).length;
  if (hoyHechos) return { avance: 'avance', porque: `${hoyHechos} de ${pasos.length} ${pasos.length === 1 ? 'paso marcado' : 'pasos marcados'} hoy` };
  if (actividad.enEllo?.por === personaId && esHoy(actividad.enEllo.en)) return { avance: 'avance', porque: `Empezaste a las ${horaDeEnvio(actividad.enEllo.en)}` };
  return null;
}

// Lo que ve la persona en Tu espacio: su hoja de hoy y lo que ya envió.
// null si el reporte no está encendido.
export function reporteParaPersona(data, personaId, ahora = new Date()) {
  const { activo, obligatorio } = ajustesReporteEquipo(data);
  if (!activo || !personaId) return null;
  // Pasada la medianoche sigue siendo el de la noche anterior, como el aviso
  // que lo recuerda (lib/recordatorio-reporte.js).
  const fecha = diaDeTrabajo(ahora);
  const { hora } = ajustesCierreDia(data);
  const persona = personasDeHoja(data, fecha, (id) => id === personaId)[0] ?? null;
  const enviado = reporteDe(data, fecha, personaId);
  // Lo que contó de cada tarea en su reporte anterior: continuidad.
  const anterior = lista(data?.reportesDia)
    .filter((r) => r.responsableId === personaId && r.fecha < fecha)
    .sort((a, b) => b.fecha.localeCompare(a.fecha))[0] ?? null;
  const tareas = (persona?.tareas ?? []).map((tarea) => {
    const previo = anterior?.tareas?.find((t) => t.clave === tarea.clave);
    const propuesta = respuestaPropuesta(data, personaId, tarea, fecha);
    return {
      ...tarea,
      ...(previo ? { anterior: { fecha: anterior.fecha, avance: previo.avance, nota: previo.nota } } : {}),
      ...(propuesta ? { propuesta } : {}),
    };
  });
  const conTareas = new Set(tareas.map((t) => t.proyectoId).filter(Boolean));
  return {
    fecha,
    horaLimite: hora,
    // Los días hábiles que siguen, para reprogramar un evento de un toque.
    proximosDias: diasLaborables(addDays(fecha, 1), addDays(fecha, 14), feriadosSet(data)).slice(0, 3),
    obligatorio,
    toca: Boolean(persona),
    tareas,
    proyectos: proyectosDeHoja(data).sort((a, b) => Number(conTareas.has(b.id)) - Number(conTareas.has(a.id)) || a.nombre.localeCompare(b.nombre, 'es')),
    enviado,
  };
}

// Qué le falta a una tarea del reporte. La fecha de lo reprogramado la pide el
// formulario; un reporte de una versión anterior puede llegar sin ella.
export const faltaEnReporte = (tarea) => `${tarea.avance === 'reprogramada' ? 'Falta el motivo' : 'Falta decir qué se espera'} en "${tarea.titulo}".`;

// Arma el reporte que envía la persona desde la app, validado contra su hoja
// del día. Devuelve { reporte } o { error }.
export function armarReporteEnApp(data, personaId, entrada = {}, ahora = new Date()) {
  const hoja = reporteParaPersona(data, personaId, ahora);
  if (!hoja) return { error: 'El reporte diario no está encendido.' };
  if (!hoja.toca) return { error: 'Hoy no te toca enviar el reporte.' };
  const porClave = new Map(hoja.tareas.map((t) => [t.clave, t]));
  const proyectosValidos = new Set(hoja.proyectos.map((p) => p.id));
  const vistas = new Set();
  const tareas = lista(entrada.tareas).slice(0, 80).flatMap((t) => {
    const tarea = porClave.get(t?.clave);
    // Un acuerdo unido a una tarea del plan no se responde aparte: toma
    // siempre la respuesta actual de esa tarea (abajo).
    if (!tarea || tarea.igualA || vistas.has(tarea.clave) || !AVANCES.includes(t.avance)) return [];
    if (t.avance === 'reprogramada' && !tarea.evento) return [];
    vistas.add(tarea.clave);
    return [{ clave: tarea.clave, titulo: tarea.titulo, tipo: tarea.tipo, proyectoId: tarea.proyectoId ?? null, avance: t.avance, nota: texto(t.nota, 1000), ...(t.nuevaFecha > hoja.fecha ? fechaNueva(t) : {}) }];
  });
  // Un acuerdo de reunión que repite una tarea del plan (`igualA`) se
  // presenta una vez y recibe la misma respuesta, como en el formulario
  // externo: el Reporte del día busca cada tarea por su propia clave.
  for (const tarea of hoja.tareas) {
    if (!tarea.igualA) continue;
    const original = tareas.find((t) => t.clave === tarea.igualA);
    if (!original) continue;
    vistas.add(tarea.clave);
    tareas.push({ ...original, clave: tarea.clave, titulo: tarea.titulo, tipo: tarea.tipo, proyectoId: tarea.proyectoId ?? null });
  }
  const sinMotivo = tareas.find((t) => (t.avance === 'trabada' || t.avance === 'reprogramada') && !t.nota);
  if (sinMotivo) return { error: faltaEnReporte(sinMotivo) };
  if (hoja.obligatorio) {
    const falta = hoja.tareas.find((t) => !vistas.has(t.clave) && !t.igualA);
    if (falta) return { error: `Falta el estado de "${falta.titulo}".` };
  }
  const extras = lista(entrada.extras).slice(0, 40)
    .map((x) => ({ proyectoId: proyectosValidos.has(x?.proyectoId) ? x.proyectoId : null, nota: texto(x?.nota, 1500) }))
    .filter((x) => x.nota);
  const general = texto(entrada.general, 2000);
  if (!tareas.length && !extras.length && !general) return { error: 'El reporte está vacío.' };
  const proyectos = [...new Set([
    ...lista(entrada.proyectos).filter((id) => proyectosValidos.has(id)),
    ...tareas.map((t) => t.proyectoId).filter((id) => proyectosValidos.has(id)),
    ...extras.map((x) => x.proyectoId).filter(Boolean),
  ])];
  const instante = ahora instanceof Date ? ahora : new Date(ahora);
  const enviadoEn = instante.toISOString();
  const previo = hoja.enviado;
  return {
    reporte: {
      fecha: hoja.fecha,
      responsableId: personaId,
      enviadoEn,
      primeroEn: previo?.primeroEn ?? previo?.enviadoEn ?? enviadoEn,
      envios: (previo?.envios ?? 0) + 1,
      aTiempo: instante.getTime() <= instanteLimite(hoja.fecha, hoja.horaLimite),
      enApp: true,
      proyectos,
      tareas,
      entregables: [],
      extras,
      general,
    },
  };
}

// "Completada" en el reporte es el mismo aviso que "Avisar que terminaste": la
// actividad queda por cerrar para coordinación. Si al corregir el reporte del
// día deja de estar completada, el aviso que puso ese reporte se retira.
function avisarCompletadas(data, reporte) {
  const completadas = (r) => new Set(lista(r?.tareas).filter((t) => t.avance === 'terminada').map((t) => t.clave));
  const ahora = completadas(reporte);
  const antes = completadas(reporteDe(data, reporte.fecha, reporte.responsableId));
  const cambios = new Map();
  for (const clave of ahora) {
    if (!antes.has(clave) && tareaDelEquipo(data, reporte.responsableId, clave)?.puedeAvisar) {
      cambios.set(clave, { por: reporte.responsableId, en: reporte.enviadoEn, reporte: reporte.fecha });
    }
  }
  for (const clave of antes) if (!ahora.has(clave)) cambios.set(clave, null);
  if (!cambios.size) return data;
  const aplicar = (items, tipo) => lista(items).map((x) => {
    const aviso = cambios.get(`${tipo}:${x.id}`);
    if (aviso) return { ...x, avisoListo: aviso };
    if (aviso === null && x.avisoListo?.por === reporte.responsableId && x.avisoListo.reporte === reporte.fecha) {
      const { avisoListo: _retirado, ...resto } = x;
      return resto;
    }
    return x;
  });
  return { ...data, macros: aplicar(data.macros, 'macro'), micros: aplicar(data.micros, 'micro') };
}

// Productor: deja (o reemplaza) el reporte del día de una persona.
export const guardarReporteDia = (reporte) => (data) => ({
  ...avisarCompletadas(data, reporte),
  reportesDia: [...lista(data?.reportesDia).filter((r) => llave(r) !== llave(reporte)), reporte],
});
