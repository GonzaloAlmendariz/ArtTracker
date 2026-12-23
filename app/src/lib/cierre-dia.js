// Cierre del día: al terminar la jornada, el dueño pregunta a cada persona
// cómo va con lo que tiene entre manos —aunque venza en varios días— y deja
// constancia. Las tareas salen del plan (macros y micros en curso) y de la
// bitácora (compromisos abiertos con @persona); el registro es lo único que
// esta capa guarda, en `data.cierresDia`, una fila por día, persona y tarea.
//
// Lectura y registro puros: no tocan el cronograma ni las notas.
import {
  addDays, diasLaborables, esEvento, esFinDeSemana, feriadosSet, horarioEventoTexto, hoyISO, macroTieneMicros,
  rangoMicro, responsablesDeActividad, responsablesMedibles,
} from './domain.js';
import { proyectosEnMarcha } from './coordination.js';
import { compromisosPorResponsable } from './compromisos.js';
import { esperaActiva, esperaVencida } from './esperas.js';
import { momentoValido, vencioAhora } from './momento-dia.js';
import { miPerfil } from './enfoque.js';
import { conservarDesconocidos } from './campos-desconocidos.js';

const lista = (valor) => (Array.isArray(valor) ? valor : []);
const ISO = /^\d{4}-\d{2}-\d{2}$/;

export const ESTADOS_CIERRE = Object.freeze(['bien', 'no']);
export const ESTADO_CIERRE_LABEL = Object.freeze({ bien: 'Va bien', no: 'No va bien' });

// Una tarea vencida hace más de dos semanas sin marcarse en curso ya no se
// pregunta a diario: pertenece a Alertas, no al cierre.
const VENCIDAS_HASTA_DIAS = 14;
// Los compromisos con fecha se preguntan desde una semana antes.
const COMPROMISOS_ANTICIPACION_DIAS = 7;

// Tareas diarias fijas: lo que una persona hace todos los días (o algunos
// días de la semana) sin que sea una actividad del cronograma, como «pasar
// las fichas del día anterior». Días: 1 = lunes … 5 = viernes; el sábado (6)
// solo cuenta para quien trabaja los sábados (ajustes.cierreDia.sabado).
export const DIAS_LABORABLES = Object.freeze([
  { dia: 1, corto: 'Lun', largo: 'lunes' },
  { dia: 2, corto: 'Mar', largo: 'martes' },
  { dia: 3, corto: 'Mié', largo: 'miércoles' },
  { dia: 4, corto: 'Jue', largo: 'jueves' },
  { dia: 5, corto: 'Vie', largo: 'viernes' },
  { dia: 6, corto: 'Sáb', largo: 'sábado' },
]);
const TODOS_LOS_DIAS = [1, 2, 3, 4, 5];
const DIAS_VALIDOS = [1, 2, 3, 4, 5, 6];
export const normalizarDiasFija = (dias) => {
  const validos = [...new Set(lista(dias).map(Number).filter((dia) => DIAS_VALIDOS.includes(dia)))].sort();
  return validos.length ? validos : [...TODOS_LOS_DIAS];
};
export function textoDiasFija(dias) {
  const normales = normalizarDiasFija(dias);
  if (normales.length === 6) return 'De lunes a sábado';
  if (normales.length === 5 && !normales.includes(6)) return 'Todos los días';
  return DIAS_LABORABLES.filter((d) => normales.includes(d.dia)).map((d) => d.corto).join(', ');
}
const diaDeSemana = (iso) => new Date(`${iso}T00:00:00.000Z`).getUTCDay();
// Vigente en una fecha: ya empezó, no se retiró y toca ese día de la semana.
// Una actividad recurrente puede colgar de una macro (`macroId`): entonces
// solo rige mientras la macro está en fechas y no está hecha, como las
// fichas del día que se escanean mientras dura un campo.
export function macroDeFija(data, fija) {
  return fija?.macroId ? lista(data?.macros).find((macro) => macro.id === fija.macroId) ?? null : null;
}
export const fijaVigente = (fija, fecha, data = null) => Boolean(fija?.titulo)
  && fijaEnFechasDeSuMacro(fija, fecha, data)
  && (!fija.desde || fija.desde <= fecha)
  && (!fija.hasta || fecha <= fija.hasta)
  && normalizarDiasFija(fija.dias).includes(diaDeSemana(fecha));
function fijaEnFechasDeSuMacro(fija, fecha, data) {
  if (!fija?.macroId || !data) return true;
  const macro = macroDeFija(data, fija);
  if (!macro) return true;
  return macro.estado !== 'hecha' && Boolean(macro.inicio) && Boolean(macro.fin) && macro.inicio <= fecha && fecha <= macro.fin;
}
export const tareasFijasDe = (data, responsableId) => lista(data?.tareasFijas)
  .filter((fija) => fija.responsableId === responsableId && !fija.hasta)
  .sort((a, b) => a.titulo.localeCompare(b.titulo, 'es'));

// `sabado`: ids de quienes también trabajan los sábados.
export const AJUSTES_CIERRE_DEFAULT = Object.freeze({ hora: '17:30', aviso: true, sabado: [] });
export function ajustesCierreDia(data) {
  const origen = data?.ajustes?.cierreDia ?? {};
  const hora = /^([01]\d|2[0-3]):[0-5]\d$/.test(origen.hora ?? '') ? origen.hora : AJUSTES_CIERRE_DEFAULT.hora;
  const sabado = [...new Set(lista(origen.sabado).filter((id) => typeof id === 'string' && id))];
  // Lo que esta versión no conoce pasa sin tocar: los mutadores guardan esta
  // lectura de vuelta en ajustes.cierreDia (lib/campos-desconocidos.js).
  return conservarDesconocidos(origen, ['hora', 'aviso', 'sabado'], { hora, aviso: origen.aviso !== false, sabado });
}

// Día de cierre: de lunes a viernes, y el sábado si alguien trabaja ese día;
// nunca un feriado ni un domingo.
export function esDiaDeCierre(data, iso) {
  if (feriadosSet(data).has(iso)) return false;
  if (!esFinDeSemana(iso)) return true;
  return diaDeSemana(iso) === 6 && ajustesCierreDia(data).sabado.length > 0;
}
// Si una persona trabaja en esa fecha: días hábiles para todos; el sábado,
// solo para quien lo tiene marcado.
export function trabajaEl(data, responsableId, iso) {
  if (feriadosSet(data).has(iso)) return false;
  if (!esFinDeSemana(iso)) return true;
  return diaDeSemana(iso) === 6 && ajustesCierreDia(data).sabado.includes(responsableId);
}

// Días hábiles previos a `hasta` (sin incluirlo), del más antiguo al más reciente.
export function diasHabilesPrevios(data, hasta, cuantos) {
  const salida = [];
  let dia = addDays(hasta, -1);
  for (let vueltas = 0; salida.length < cuantos && vueltas < cuantos * 4 + 14; vueltas += 1) {
    if (esDiaDeCierre(data, dia)) salida.unshift(dia);
    dia = addDays(dia, -1);
  }
  return salida;
}

const avanceDePlan = (data, inicio, fin, hoy) => {
  const feriados = feriadosSet(data);
  const total = diasLaborables(inicio, fin, feriados).length;
  const hechos = diasLaborables(inicio, hoy < fin ? hoy : fin, feriados).length;
  return { diaActual: Math.max(1, Math.min(hechos, total || 1)), diasTotales: Math.max(1, total) };
};

// Las tareas que se preguntan hoy, por persona del equipo cuantitativo.
// A quién se pregunta: el equipo del dueño según «Mi perfil» (su grupo y
// quienes tiene a cargo); sin perfil, el equipo cuantitativo. El dueño no se
// pregunta a sí mismo y un integrante retirado ya no entra. Con `fecha`, solo
// quienes trabajan ese día (el sábado, quien lo tiene marcado).
export function personasDelCierre(data, fecha = null) {
  const perfil = miPerfil(data);
  const yo = perfil.yo?.id ?? data?.ajustes?.miResponsableId ?? null;
  const base = perfil.grupo || perfil.idsEquipo.size > 1
    ? lista(data?.responsables).filter((persona) => perfil.idsEquipo.has(persona.id))
    : responsablesMedibles(data);
  return base.filter((persona) => persona.estado !== 'retirado' && persona.id !== yo
    && (!fecha || !esFinDeSemana(fecha) || trabajaEl(data, persona.id, fecha)));
}

// Una macro con micros se pregunta por sus micros; sin micros, por sí misma.
export function tareasDelCierre(data, hoy = hoyISO()) {
  // Un plazo «hasta el mediodía» vence a esa hora si el cierre es de hoy.
  const ahora = hoy === hoyISO() ? new Date() : null;
  const activos = proyectosEnMarcha(data);
  const personas = personasDelCierre(data, hoy);
  const porPersona = new Map(personas.map((persona) => [persona.id, []]));
  const agregar = (ids, tarea) => {
    for (const id of ids) porPersona.get(id)?.push({ ...tarea, responsableId: id });
  };

  const actividad = (item, kind, rango) => {
    if (item.estado === 'hecha' || !activos.has(item.proyectoId) || !rango.inicio || !rango.fin) return;
    if (rango.inicio > hoy) return;
    // En espera de alguien de fuera no es atraso: se pregunta si llegó.
    const enEspera = esperaActiva(item);
    const vencida = !enEspera && vencioAhora({ fecha: rango.fin, momento: item.momento, hoy, ahora, data });
    if (vencida && item.estado !== 'en_curso' && diasLaborables(rango.fin, hoy).length > VENCIDAS_HASTA_DIAS) return;
    agregar(responsablesDeActividad(item), {
      clave: `${kind}:${item.id}`,
      tipo: kind,
      titulo: item.nombre,
      proyectoId: item.proyectoId,
      inicio: rango.inicio,
      fin: rango.fin,
      vencida,
      ...(momentoValido(item.momento) ? { momento: item.momento } : {}),
      ...(enEspera ? { espera: { de: item.espera.de || null, que: item.espera.que || null, ...(item.espera.abierta ? { abierta: true } : {}), hasta: item.espera.hasta ?? null, tarde: esperaVencida(item.espera, hoy) } } : {}),
      ...(kind === 'macro' && esEvento(item) ? { evento: true, ...(horarioEventoTexto(item) ? { horario: horarioEventoTexto(item) } : {}) } : {}),
      ...avanceDePlan(data, rango.inicio, rango.fin, hoy),
    });
  };
  for (const macro of lista(data?.macros)) {
    if (!macroTieneMicros(data, macro.id)) actividad(macro, 'macro', { inicio: macro.inicio, fin: macro.fin });
  }
  for (const micro of lista(data?.micros)) actividad(micro, 'micro', rangoMicro(micro));

  for (const fija of lista(data?.tareasFijas)) {
    if (!fijaVigente(fija, hoy, data)) continue;
    const macroFija = macroDeFija(data, fija);
    const proyectoFija = fija.proyectoId ?? macroFija?.proyectoId ?? null;
    if (proyectoFija && !activos.has(proyectoFija)) continue;
    agregar([fija.responsableId], {
      clave: `fija:${fija.id}`,
      tipo: 'fija',
      titulo: fija.titulo,
      proyectoId: proyectoFija,
      ...(macroFija ? { macroId: macroFija.id } : {}),
      dias: normalizarDiasFija(fija.dias),
      vencida: false,
    });
  }

  const limite = addDays(hoy, COMPROMISOS_ANTICIPACION_DIAS);
  for (const [responsableId, compromisos] of compromisosPorResponsable(data)) {
    if (!porPersona.has(responsableId)) continue;
    // La misma línea copiada de una reunión a otra se pregunta una vez: la
    // de la nota más reciente.
    const vistos = new Set();
    const recientes = [...compromisos].sort((a, b) => (b.fechaEntrada ?? '').localeCompare(a.fechaEntrada ?? ''));
    for (const compromiso of recientes) {
      if (compromiso.proyectoId && !activos.has(compromiso.proyectoId)) continue;
      if (compromiso.fecha && compromiso.fecha > limite) continue;
      // Se lee la línea entera, con sus fechas y nombres: el título corto
      // deja huecos donde iban las referencias («para el — .»).
      // Sin la marca de estado: la fila lo dice aparte, en el idioma de las micros.
      const texto = compromiso.etiquetaSinEstado || compromiso.etiqueta || compromiso.titulo;
      const llave = texto.toLocaleLowerCase('es').replace(/\s+/g, ' ').trim();
      if (vistos.has(llave)) continue;
      vistos.add(llave);
      agregar([responsableId], {
        clave: compromiso.id,
        tipo: 'compromiso',
        titulo: texto.charAt(0).toUpperCase() + texto.slice(1),
        proyectoId: compromiso.proyectoId,
        entradaId: compromiso.entradaId,
        linea: compromiso.linea,
        // En el idioma de las micros: pendiente, en curso o en espera.
        estado: compromiso.estado,
        fin: compromiso.fecha,
        ...(compromiso.momento ? { momento: compromiso.momento } : {}),
        vencida: vencioAhora({ fecha: compromiso.fecha, momento: compromiso.momento, hoy, ahora, data }),
      });
    }
  }

  // Primero lo de todos los días, luego el plan y al final los compromisos.
  const ORDEN_TIPO = { fija: 0, micro: 1, macro: 1, compromiso: 2 };
  return personas.map((persona) => ({
    responsableId: persona.id,
    tareas: porPersona.get(persona.id).sort((a, b) => ORDEN_TIPO[a.tipo] - ORDEN_TIPO[b.tipo]
      || (a.fin ?? '9999-12-31').localeCompare(b.fin ?? '9999-12-31')
      || a.titulo.localeCompare(b.titulo, 'es')),
  }));
}

const claveRegistro = (fecha, responsableId, clave) => `${fecha}|${responsableId}|${clave}`;

// Índice de lo registrado: «fecha|persona|tarea» → registro.
export function indiceDeCierres(data) {
  return new Map(lista(data?.cierresDia).map((registro) => [
    claveRegistro(registro.fecha, registro.responsableId, registro.clave), registro,
  ]));
}

export const registroDe = (indice, fecha, responsableId, clave) =>
  indice.get(claveRegistro(fecha, responsableId, clave)) ?? null;

// Resumen del día: cuántas tareas hay y cuántas ya se revisaron.
export function resumenDelCierre(data, hoy = hoyISO(), personas = tareasDelCierre(data, hoy)) {
  const indice = indiceDeCierres(data);
  let total = 0;
  let revisadas = 0;
  let conProblema = 0;
  let personasPendientes = 0;
  for (const { responsableId, tareas } of personas) {
    let faltan = 0;
    for (const tarea of tareas) {
      total += 1;
      const registro = registroDe(indice, hoy, responsableId, tarea.clave);
      if (registro) {
        revisadas += 1;
        if (registro.estado === 'no') conProblema += 1;
      } else faltan += 1;
    }
    if (faltan) personasPendientes += 1;
  }
  return { total, revisadas, faltan: total - revisadas, conProblema, personasPendientes };
}

// Los últimos días hábiles de una tarea para una persona: estado o null.
export function historialDeTarea(data, responsableId, clave, hoy = hoyISO(), dias = 5, indice = indiceDeCierres(data)) {
  return diasHabilesPrevios(data, hoy, dias).map((fecha) => ({
    fecha,
    registro: registroDe(indice, fecha, responsableId, clave),
  }));
}

// El último registro anterior a hoy: lo que se dijo la vez pasada.
export function ultimoRegistroPrevio(data, responsableId, clave, hoy = hoyISO()) {
  return lista(data?.cierresDia)
    .filter((registro) => registro.responsableId === responsableId && registro.clave === clave && registro.fecha < hoy)
    .sort((a, b) => b.fecha.localeCompare(a.fecha))[0] ?? null;
}

export function normalizarCierresDia(valor) {
  const vistos = new Set();
  const salida = [];
  for (const registro of lista(valor)) {
    if (!registro || !ISO.test(registro.fecha ?? '') || !registro.responsableId || !registro.clave) continue;
    if (!ESTADOS_CIERRE.includes(registro.estado)) continue;
    const llave = claveRegistro(registro.fecha, registro.responsableId, registro.clave);
    if (vistos.has(llave)) continue;
    vistos.add(llave);
    salida.push({
      ...registro,
      motivo: registro.estado === 'no' ? String(registro.motivo ?? '').trim().slice(0, 500) : '',
    });
  }
  return salida;
}
