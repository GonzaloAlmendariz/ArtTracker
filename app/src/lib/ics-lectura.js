// Lectura de un calendario externo en formato iCalendar (RFC 5545), para
// mostrar la agenda de Google Calendar como capa de solo lectura (M8). Se lee
// lo que hace falta para ubicar un evento en el calendario: título, fechas y
// horas, eventos de todo el día, repeticiones y fechas excluidas. Lo demás (asistentes, alarmas, adjuntos) se ignora.
//
// Horas: Lima no tiene horario de verano (UTC−5 todo el año). Una hora en UTC
// («Z») o de otra zona (TZID) se pasa a Lima; una flotante se toma como de Lima.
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
  // Una fecha o una hora que no existe: ese evento no se puede ubicar.
  if (new Date(Date.UTC(Number(y), Number(mo) - 1, Number(d))).toISOString().slice(0, 10) !== iso(y, mo, d) || Number(h ?? 0) > 23 || Number(mi ?? 0) > 59) return null;
  if (params.VALUE === 'DATE' || h === undefined) return { fecha: iso(y, mo, d), hora: null };
  if (!z) {
    const zona = params.TZID?.replace(/"/g, '');
    return { fecha: iso(y, mo, d), hora: `${h}:${mi}`, ...(zona && zona !== 'America/Lima' ? { zona } : {}) };
  }
  return enLima(Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi)));
}
function enLima(utc) {
  const lima = new Date(utc + DESFASE_LIMA_MIN * 60000);
  return {
    fecha: iso(lima.getUTCFullYear(), lima.getUTCMonth() + 1, lima.getUTCDate()),
    hora: `${String(lima.getUTCHours()).padStart(2, '0')}:${String(lima.getUTCMinutes()).padStart(2, '0')}`,
  };
}
// La hora de otra zona, vista desde Lima ese día (allá puede haber horario de
// verano). Una zona que el navegador no conoce se deja como está.
function aLima({ fecha, hora, zona }) {
  if (!zona || !hora) return { fecha, hora };
  try {
    const comoUtc = Date.parse(`${fecha}T${hora}:00Z`);
    const partes = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
      timeZone: zona, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
    }).formatToParts(comoUtc).map((x) => [x.type, x.value]));
    const alla = Date.UTC(partes.year, partes.month - 1, partes.day, partes.hour, partes.minute);
    return enLima(comoUtc - (alla - comoUtc));
  } catch {
    return { fecha, hora };
  }
}

function leerRegla(valor) {
  const regla = Object.fromEntries(String(valor).split(';').map((par) => par.split('=')).map(([k, v]) => [k.toUpperCase(), v]));
  return {
    frecuencia: regla.FREQ,
    intervalo: Math.max(1, Number(regla.INTERVAL) || 1),
    hasta: regla.UNTIL ? leerFechaHora(regla.UNTIL)?.fecha ?? null : null,
    cuenta: regla.COUNT ? Number(regla.COUNT) : null,
    // «MO», o «2MO» y «-1FR» (el segundo lunes, el último viernes) en las mensuales.
    dias: regla.BYDAY ? regla.BYDAY.split(',').map((dia) => ({ dia: dia.slice(-2), orden: Number(dia.slice(0, -2)) || 0 })) : null,
    diasDelMes: regla.BYMONTHDAY ? regla.BYMONTHDAY.split(',').map(Number) : null,
    // Outlook dice "el segundo lunes" así: BYDAY=MO;BYSETPOS=2.
    posiciones: regla.BYSETPOS ? regla.BYSETPOS.split(',').map(Number).filter(Boolean) : null,
  };
}

const DIA_MS = 86400000;
const aNumero = (fecha) => Date.parse(`${fecha}T00:00:00Z`) / DIA_MS;
const deNumero = (n) => new Date(n * DIA_MS).toISOString().slice(0, 10);
const resto = (n) => ((n % 7) + 7) % 7;
const diaSemana = (n) => DIAS_SEMANA[resto(n + 4)]; // el día 0 fue jueves
const lunesDe = (n) => n - resto(n + 3);
const diasEntre = (a, b) => aNumero(b) - aNumero(a);

// ¿Cae la serie en ese día? `n` e `inicio` son números de día.
function crearRegla(inicio, { frecuencia, intervalo, dias, diasDelMes, posiciones }) {
  const partes = (n) => { const f = new Date(n * DIA_MS); return { a: f.getUTCFullYear(), m: f.getUTCMonth(), d: f.getUTCDate() }; };
  const primero = partes(inicio);
  const enElMes = (n, x) => {
    if (!caeEnElMes(n, x)) return false;
    if (!posiciones) return true;
    const ultimo = new Date(Date.UTC(x.a, x.m + 1, 0)).getUTCDate();
    const delMes = Array.from({ length: ultimo }, (_, i) => i + 1).filter((d) => caeEnElMes(n - x.d + d, { ...x, d }));
    return posiciones.some((p) => delMes.at(p > 0 ? p - 1 : p) === x.d);
  };
  const caeEnElMes = (n, { a, m, d }) => {
    const ultimo = new Date(Date.UTC(a, m + 1, 0)).getUTCDate();
    if (diasDelMes) return diasDelMes.some((x) => (x < 0 ? ultimo + 1 + x : x) === d);
    if (!dias) return d === primero.d;
    return dias.some(({ dia, orden }) => dia === diaSemana(n) && (!orden
      || (orden > 0 ? Math.ceil(d / 7) === orden : Math.ceil((ultimo - d + 1) / 7) === -orden)));
  };
  // "Todos los días laborables" viene como DAILY con sus días.
  if (frecuencia === 'DAILY') return (n) => (n - inicio) % intervalo === 0 && (!dias || dias.some(({ dia }) => dia === diaSemana(n)));
  if (frecuencia === 'WEEKLY') {
    const suyos = dias?.map((x) => x.dia) ?? [diaSemana(inicio)];
    return (n) => ((lunesDe(n) - lunesDe(inicio)) / 7) % intervalo === 0 && suyos.includes(diaSemana(n));
  }
  if (frecuencia === 'MONTHLY') return (n) => { const x = partes(n); return ((x.a - primero.a) * 12 + x.m - primero.m) % intervalo === 0 && enElMes(n, x); };
  if (frecuencia === 'YEARLY') return (n) => { const x = partes(n); return (x.a - primero.a) % intervalo === 0 && x.m === primero.m && enElMes(n, x); };
  return null;
}

// Fechas de inicio de cada repetición entre `desde` (número de día) y `hasta`. Las anteriores a
// `desde` solo se recorren si la serie dice cuántas veces se repite.
function repeticiones(inicio, regla, desde, hasta) {
  const cae = regla && crearRegla(aNumero(inicio), regla);
  if (!cae) return [inicio];
  const limite = aNumero(regla.hasta && regla.hasta < hasta ? regla.hasta : hasta);
  const primero = Math.max(aNumero(inicio), desde);
  const fechas = [];
  let veces = 0;
  for (let n = regla.cuenta ? aNumero(inicio) : primero; n <= limite && fechas.length < MAX_REPETICIONES; n += 1) {
    if (!cae(n)) continue;
    veces += 1;
    if (regla.cuenta && veces > regla.cuenta) break;
    if (n >= primero) fechas.push(deNumero(n));
  }
  return fechas;
}

// `desde` y `hasta` (ISO, inclusive) acotan lo que se devuelve y hasta dónde se
// desdoblan las repeticiones. Los eventos cancelados no se muestran.
export function leerIcs(texto, { desde = '0000-01-01', hasta = '9999-12-31' } = {}) {
  const eventos = [];
  let actual = null;
  let enAlarma = false; // un recordatorio trae su propio título
  for (const linea of desplegar(texto)) {
    if (linea === 'BEGIN:VEVENT') { actual = { excluidas: new Set() }; continue; }
    if (linea === 'END:VEVENT') {
      if (actual?.inicio) eventos.push(actual);
      actual = null;
      continue;
    }
    if (linea === 'BEGIN:VALARM' || linea === 'END:VALARM') { enAlarma = linea === 'BEGIN:VALARM'; continue; }
    if (!actual || enAlarma) continue;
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

  // Una ocurrencia editada o cancelada (RECURRENCE-ID) reemplaza a la de la serie ese día.
  const reemplazos = new Set(eventos.filter((e) => e.reemplaza).map((e) => `${e.uid}|${e.reemplaza}`));
  const salida = [];
  // Lo de otra zona puede caer un día antes en Lima: se busca un día más.
  const hastaAlla = hasta < '9999-12-31' ? addDays(hasta, 1) : hasta;
  for (const evento of eventos) {
    if (evento.estado === 'CANCELLED') continue;
    const todoElDia = !evento.inicio.hora;
    // En todo el día, DTEND es exclusivo: el último día es el anterior.
    let duracion = 0;
    if (evento.fin) duracion = Math.max(0, diasEntre(evento.inicio.fecha, evento.fin.fecha) - (todoElDia ? 1 : 0));
    const fechas = evento.reemplaza ? [evento.inicio.fecha] : repeticiones(evento.inicio.fecha, evento.regla, aNumero(desde) - duracion - 1, hastaAlla);
    for (const fecha of fechas) {
      if (evento.excluidas.has(fecha)) continue;
      if (!evento.reemplaza && reemplazos.has(`${evento.uid}|${fecha}`)) continue;
      const inicio = aLima({ ...evento.inicio, fecha });
      // Sin final, termina el día en que empieza en Lima.
      const fin = evento.fin ? aLima({ ...evento.fin, fecha: addDays(fecha, duracion) }) : { fecha: inicio.fecha, hora: null };
      if (fin.fecha < desde || inicio.fecha > hasta) continue;
      salida.push({
        id: `externo-${evento.uid ?? evento.titulo}-${fecha}`,
        titulo: evento.titulo || 'Sin título',
        fechaInicio: inicio.fecha,
        fechaFin: fin.fecha,
        horaInicio: inicio.hora,
        horaFin: todoElDia ? null : fin.hora,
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
