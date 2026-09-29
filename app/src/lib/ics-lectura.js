// Lectura de un calendario externo en formato iCalendar (RFC 5545), para
// mostrar la agenda de Google Calendar como capa de solo lectura (M8). Se lee
// lo que hace falta para ubicar un evento en el calendario: título, fechas y
// horas, eventos de todo el día, repeticiones semanales o diarias simples y
// fechas excluidas. Lo demás (asistentes, alarmas, adjuntos) se ignora.
//
// Horas: Lima no tiene horario de verano (UTC−5 todo el año). Una hora en UTC
// («Z») se pasa a Lima; una hora con TZID o flotante se toma como hora local.
import { addDays } from './domain.js';

const DESFASE_LIMA_MIN = -5 * 60;
const DIAS_SEMANA = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const MAX_REPETICIONES = 400;

// Las líneas largas llegan plegadas: una línea que empieza con espacio o
// tabulación continúa la anterior.
function desplegar(texto) {
  return String(texto ?? '').replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '').split('\n');
}

function propiedad(linea) {
  const dosPuntos = linea.indexOf(':');
  if (dosPuntos < 0) return null;
  const [nombre, ...parametros] = linea.slice(0, dosPuntos).split(';');
  const params = Object.fromEntries(parametros.map((p) => {
    const [clave, ...valor] = p.split('=');
    return [clave.toUpperCase(), valor.join('=')];
  }));
  return { nombre: nombre.toUpperCase(), params, valor: linea.slice(dosPuntos + 1) };
}

const desescapar = (valor = '') => valor
  .replace(/\\n/gi, '\n').replace(/\\,/g, ',').replace(/\\;/g, ';').replace(/\\\\/g, '\\');

const iso = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

// «20261005» o «20261005T143000» o «20261005T193000Z» → { fecha, hora|null }.
function leerFechaHora(valor, params = {}) {
  const m = String(valor).trim().match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/);
  if (!m) return null;
  const [, y, mo, d, h, mi, , z] = m;
  if (params.VALUE === 'DATE' || h === undefined) return { fecha: iso(y, mo, d), hora: null };
  if (!z) return { fecha: iso(y, mo, d), hora: `${h}:${mi}` };
  const utc = Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi));
  const lima = new Date(utc + DESFASE_LIMA_MIN * 60000);
  return {
    fecha: iso(lima.getUTCFullYear(), lima.getUTCMonth() + 1, lima.getUTCDate()),
    hora: `${String(lima.getUTCHours()).padStart(2, '0')}:${String(lima.getUTCMinutes()).padStart(2, '0')}`,
  };
}

function leerRegla(valor) {
  const regla = Object.fromEntries(String(valor).split(';').map((par) => par.split('=')).map(([k, v]) => [k.toUpperCase(), v]));
  return {
    frecuencia: regla.FREQ,
    intervalo: Math.max(1, Number(regla.INTERVAL) || 1),
    hasta: regla.UNTIL ? leerFechaHora(regla.UNTIL)?.fecha ?? null : null,
    cuenta: regla.COUNT ? Number(regla.COUNT) : null,
    dias: regla.BYDAY ? regla.BYDAY.split(',').map((dia) => dia.slice(-2)) : null,
  };
}

const diaSemana = (fecha) => DIAS_SEMANA[new Date(`${fecha}T12:00:00Z`).getUTCDay()];
const diasEntre = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);

// Fechas de inicio de cada repetición (DAILY y WEEKLY; lo demás, solo la primera).
function repeticiones(inicio, regla, hasta) {
  if (!regla || !['DAILY', 'WEEKLY'].includes(regla.frecuencia)) return [inicio];
  const limite = regla.hasta && regla.hasta < hasta ? regla.hasta : hasta;
  const dias = regla.frecuencia === 'WEEKLY' ? (regla.dias ?? [diaSemana(inicio)]) : null;
  const fechas = [];
  for (let fecha = inicio, paso = 0; fecha <= limite && fechas.length < MAX_REPETICIONES; fecha = addDays(fecha, 1), paso += 1) {
    if (regla.cuenta && fechas.length >= regla.cuenta) break;
    if (regla.frecuencia === 'DAILY') {
      if (paso % regla.intervalo === 0) fechas.push(fecha);
    } else {
      const semana = Math.floor(diasEntre(inicio, fecha) / 7);
      if (semana % regla.intervalo === 0 && dias.includes(diaSemana(fecha))) fechas.push(fecha);
    }
  }
  return fechas;
}

// `desde` y `hasta` (ISO, inclusive) acotan lo que se devuelve y hasta dónde se
// desdoblan las repeticiones. Los eventos cancelados no se muestran.
export function leerIcs(texto, { desde = '0000-01-01', hasta = '9999-12-31' } = {}) {
  const eventos = [];
  let actual = null;
  for (const linea of desplegar(texto)) {
    if (linea === 'BEGIN:VEVENT') { actual = { excluidas: new Set() }; continue; }
    if (linea === 'END:VEVENT') {
      if (actual?.inicio && actual.estado !== 'CANCELLED') eventos.push(actual);
      actual = null;
      continue;
    }
    if (!actual) continue;
    const p = propiedad(linea);
    if (!p) continue;
    if (p.nombre === 'UID') actual.uid = p.valor.trim();
    else if (p.nombre === 'SUMMARY') actual.titulo = desescapar(p.valor).trim();
    else if (p.nombre === 'LOCATION') actual.ubicacion = desescapar(p.valor).trim();
    else if (p.nombre === 'STATUS') actual.estado = p.valor.trim().toUpperCase();
    else if (p.nombre === 'DTSTART') actual.inicio = leerFechaHora(p.valor, p.params);
    else if (p.nombre === 'DTEND') actual.fin = leerFechaHora(p.valor, p.params);
    else if (p.nombre === 'RRULE') actual.regla = leerRegla(p.valor);
    else if (p.nombre === 'EXDATE') p.valor.split(',').forEach((v) => { const f = leerFechaHora(v, p.params); if (f) actual.excluidas.add(f.fecha); });
    else if (p.nombre === 'RECURRENCE-ID') actual.reemplaza = leerFechaHora(p.valor, p.params)?.fecha ?? null;
  }

  // Una ocurrencia editada (RECURRENCE-ID) reemplaza a la de la serie ese día.
  const reemplazos = new Set(eventos.filter((e) => e.reemplaza).map((e) => `${e.uid}|${e.reemplaza}`));
  const salida = [];
  for (const evento of eventos) {
    const todoElDia = !evento.inicio.hora;
    // En todo el día, DTEND es exclusivo: el último día es el anterior.
    let duracion = 0;
    if (evento.fin) duracion = Math.max(0, diasEntre(evento.inicio.fecha, evento.fin.fecha) - (todoElDia ? 1 : 0));
    const fechas = evento.reemplaza ? [evento.inicio.fecha] : repeticiones(evento.inicio.fecha, evento.regla, hasta);
    for (const fecha of fechas) {
      if (evento.excluidas.has(fecha)) continue;
      if (!evento.reemplaza && reemplazos.has(`${evento.uid}|${fecha}`)) continue;
      const fechaFin = addDays(fecha, duracion);
      if (fechaFin < desde || fecha > hasta) continue;
      salida.push({
        id: `externo-${evento.uid ?? evento.titulo}-${fecha}`,
        titulo: evento.titulo || 'Sin título',
        fechaInicio: fecha,
        fechaFin,
        horaInicio: evento.inicio.hora,
        horaFin: todoElDia ? null : (evento.fin?.hora ?? null),
        todoElDia,
        ubicacion: evento.ubicacion ?? '',
      });
    }
  }
  return salida.sort((a, b) => (a.fechaInicio + (a.horaInicio ?? '')).localeCompare(b.fechaInicio + (b.horaInicio ?? '')));
}

// Solo se aceptan direcciones iCal de Google Calendar por https: la app no
// pide nada a otros servidores.
export function esDireccionGoogleCalendar(url) {
  try {
    const u = new URL(String(url).trim());
    return u.protocol === 'https:' && u.hostname === 'calendar.google.com' && u.pathname.startsWith('/calendar/ical/') && u.pathname.endsWith('.ics');
  } catch {
    return false;
  }
}

// La dirección secreta nunca se muestra entera.
export function direccionOculta(url) {
  if (!esDireccionGoogleCalendar(url)) return '';
  const u = new URL(url);
  const partes = u.pathname.split('/');
  const cuenta = decodeURIComponent(partes[3] ?? '');
  return `Google Calendar de ${cuenta.includes('@') ? cuenta : 'tu cuenta'}`;
}
