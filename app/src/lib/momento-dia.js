// Momento del día de un plazo (C3 de docs/producto/plan-esperas-plazos-y-rondas.md,
// decisión del dueño 2026-10-02): «hasta el mediodía», «a primera hora», «al
// final del día». Tres marcas, sin hora exacta. La fecha sigue siendo el día
// ISO; el momento va aparte (`momento`) y solo dice a qué hora de ese día
// vence. Las horas son de Lima.
const LIMA_OFFSET = '-05:00';
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
// La misma que trae el Reporte del día (AJUSTES_CIERRE_DEFAULT).
const HORA_FIN_DIA = '17:30';

export const MOMENTOS = Object.freeze([
  { id: 'primera_hora', etiqueta: 'A primera hora', plazo: 'a primera hora', hora: '09:30' },
  { id: 'mediodia', etiqueta: 'Al mediodía', plazo: 'hasta el mediodía', hora: '12:00' },
  { id: 'fin_dia', etiqueta: 'Al final del día', plazo: 'hasta el final del día', hora: null },
]);
const POR_ID = new Map(MOMENTOS.map((momento) => [momento.id, momento]));

export const momentoValido = (valor) => (POR_ID.has(valor) ? valor : null);

// El fin del día es la hora del Reporte del día: lo que vence «hoy al final
// del día» se revisa en ese cierre.
export function horaDeMomento(momento, data = null) {
  const marca = POR_ID.get(momento);
  if (!marca) return null;
  if (marca.hora) return marca.hora;
  const hora = data?.ajustes?.cierreDia?.hora;
  return HORA.test(hora ?? '') ? hora : HORA_FIN_DIA;
}

// «hasta el mediodía»; vacío si no hay momento.
export const textoMomento = (momento) => POR_ID.get(momento)?.plazo ?? '';
// «al mediodía», para decir cuándo venció.
export const cuandoMomento = (momento) => (POR_ID.get(momento)?.etiqueta ?? '').toLowerCase();

// Hora de Lima («HH:MM») de un instante.
export function horaEnLima(ahora = new Date()) {
  const ms = ahora instanceof Date ? ahora.getTime() : Number(ahora);
  if (!Number.isFinite(ms)) return null;
  const lima = new Date(ms + (-5 * 60) * 60000);
  return lima.toISOString().slice(11, 16);
}
export function diaEnLima(ahora = new Date()) {
  const ms = ahora instanceof Date ? ahora.getTime() : Number(ahora);
  if (!Number.isFinite(ms)) return null;
  return new Date(ms + (-5 * 60) * 60000).toISOString().slice(0, 10);
}

// Un envío fuera del horario laboral (dueño, 21 dic: «desde las 6:30 p.m.
// hasta las 6 de la mañana»): cuenta como a tiempo y se dice junto a su hora,
// nada más. Es más laxo que la jornada de cada persona (lib/jornada.js).
export const FUERA_DE_HORARIO = Object.freeze({ desde: '18:30', hasta: '06:00' });
export const TEXTO_FUERA_DE_HORARIO = 'Fuera del horario laboral';
export function fueraDeHorario(instante) {
  const hora = instante ? horaEnLima(new Date(instante)) : null;
  return hora != null && (hora >= FUERA_DE_HORARIO.desde || hora < FUERA_DE_HORARIO.hasta);
}
// El día de trabajo al que pertenece un envío: la madrugada es de la noche
// anterior (dueño, 21 dic: «no importa si se tiene que amanecer»).
export function diaDeTrabajo(instante) {
  const ms = instante ? new Date(instante).getTime() : NaN;
  return Number.isFinite(ms) ? diaEnLima(ms - Number(FUERA_DE_HORARIO.hasta.slice(0, 2)) * 3600000) : null;
}

// El día en que pasó algo ya registrado, para compararlo con hoy o decirlo: lo
// de la noche es de ese día, aunque su instante (en UTC) ya diga el siguiente.
export const diaDelRegistro = (valor) => {
  const texto = typeof valor === 'string' ? valor : '';
  return texto.includes('T') ? diaDeTrabajo(texto) ?? '' : texto.slice(0, 10);
};

// ¿Es la madrugada que todavía cuenta como el día `hoy`? Lo que vence ese día
// está a tiempo hasta las 6:00 a. m.
export const LIMITE_MADRUGADA = 'Hasta las 6:00 a. m.';
export const enSuMadrugada = (hoy, ahora = new Date()) => Boolean(hoy && ahora) && diaDeTrabajo(ahora) === hoy && diaEnLima(ahora) !== hoy;

// ¿Venció? Un día pasado, siempre; el mismo día, solo si ya pasó la hora de
// su momento. `ahora` es opcional: sin él (o si `hoy` no es el día de `ahora`)
// se juzga por día, como siempre.
export function vencioAhora({ fecha, momento = null, hoy, ahora = null, data = null }) {
  if (!fecha || !hoy) return false;
  if (fecha < hoy) return true;
  // Pasada la medianoche sigue siendo el mismo día de trabajo, pero ninguna
  // hora de ese día está por venir.
  if (fecha === hoy && momento && enSuMadrugada(hoy, ahora)) return true;
  if (fecha > hoy || !momento || !ahora || diaEnLima(ahora) !== hoy) return false;
  const hora = horaDeMomento(momento, data);
  return Boolean(hora && horaEnLima(ahora) >= hora);
}

// Instante (ms) en que vence ese día a esa hora; null sin momento.
export function instanteDelMomento(fecha, momento, data = null) {
  const hora = horaDeMomento(momento, data);
  if (!fecha || !hora) return null;
  const ms = Date.parse(`${fecha}T${hora}:00${LIMA_OFFSET}`);
  return Number.isFinite(ms) ? ms : null;
}

// El momento dicho a mano en una nota o un reporte: «hasta el mediodía», «por
// la mañana», «a primera hora», «al final del día». «Mañana» sola es el día
// siguiente y no cuenta aquí.
const sinTildes = (texto) => String(texto ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const PATRONES = [
  ['primera_hora', /\b(a\s+)?primera\s+hora\b/],
  ['mediodia', /\b(medio\s?dia|antes\s+del\s+almuerzo)\b/],
  ['mediodia', /\b(por|en|durante)\s+la\s+manana\b/],
  ['fin_dia', /\b(al\s+)?(final|fin|cierre)\s+del\s+dia\b/],
];
export function momentoDeTexto(texto) {
  const plano = sinTildes(texto);
  for (const [id, patron] of PATRONES) if (patron.test(plano)) return id;
  return null;
}
