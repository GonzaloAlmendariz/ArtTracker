// Edición en el lugar de una macro o micro del plan (U9 del loop de
// usabilidad, decisión del dueño 2026-09-25): nombre, fechas y responsable en
// la misma fila, tras una acción explícita. Lectura pura: arma el borrador,
// dice qué falta y devuelve solo los campos que cambiaron.
// U10 del loop de ingreso: también la hora límite, de qué depende y a quién
// se espera, para no tener que abrir el formulario completo. Qué se espera y
// hasta cuándo siguen en «Más opciones».
import { DIAS_MICRO, hoyISO, responsablesDeActividad } from './domain.js';
import { esperaActiva } from './esperas.js';
import { momentoValido } from './momento-dia.js';

export function borradorDeFila(kind, actividad) {
  const responsables = responsablesDeActividad(actividad);
  const extras = {
    momento: momentoValido(actividad.momento) ?? '',
    predecesoraClave: actividad.predecesoraClave ?? '',
    // Una espera que ya llegó es historia: la fila no la ofrece para editar.
    esperaDe: esperaActiva(actividad) ? actividad.espera.de ?? '' : '',
  };
  return kind === 'macro'
    ? { nombre: actividad.nombre ?? '', inicio: actividad.inicio ?? '', fin: actividad.fin ?? '', responsableId: responsables[0] ?? '', varios: responsables.length > 1, ...extras }
    : { nombre: actividad.nombre ?? '', fecha: actividad.fecha ?? '', dias: DIAS_MICRO.includes(Number(actividad.dias)) ? Number(actividad.dias) : 1, responsableId: responsables[0] ?? '', varios: responsables.length > 1, ...extras };
}

// Lo que falta para guardar, en palabras de la interfaz.
export function faltantesDeFila(kind, borrador) {
  const faltan = [];
  if (!borrador.nombre?.trim()) faltan.push('nombre');
  if (kind === 'macro') {
    if (!borrador.inicio) faltan.push('inicio');
    if (!borrador.fin) faltan.push('fin');
    if (borrador.inicio && borrador.fin && borrador.fin < borrador.inicio) faltan.push('un fin posterior al inicio');
  } else if (!borrador.fecha) faltan.push('fecha');
  return faltan;
}

// Solo lo que cambió. Con varias personas asignadas el responsable no se toca
// aquí (se edita en el formulario completo).
// `borrador.alAbrir`: la actividad como estaba al abrir la fila. Sin eso, lo que
// otra persona cambió mientras tanto contaba como cambio propio y se deshacía.
export function cambiosDeFila(kind, actividad, borrador, { hoy = hoyISO() } = {}) {
  const antes = borradorDeFila(kind, borrador.alAbrir ?? actividad);
  const campos = kind === 'macro' ? ['nombre', 'inicio', 'fin'] : ['nombre', 'fecha', 'dias'];
  const patch = {};
  for (const campo of campos) {
    const valor = campo === 'nombre' ? borrador.nombre.trim() : borrador[campo];
    if (valor !== antes[campo]) patch[campo] = valor;
  }
  if (!antes.varios && borrador.responsableId && borrador.responsableId !== antes.responsableId) {
    patch.responsableIds = [borrador.responsableId];
  }
  if ((borrador.momento ?? '') !== antes.momento) patch.momento = momentoValido(borrador.momento);
  if ((borrador.predecesoraClave ?? '') !== antes.predecesoraClave) patch.predecesoraClave = borrador.predecesoraClave || null;
  const de = String(borrador.esperaDe ?? '').replace(/\s+/g, ' ').trim();
  if (de !== antes.esperaDe) {
    if (!de) patch.espera = null;
    else if (esperaActiva(actividad)) patch.espera = { ...actividad.espera, de };
    else patch.espera = { de, que: '', desde: hoy };
  }
  return patch;
}

// El patch que devuelve la actividad a como estaba (para Deshacer).
export function inversoDeFila(actividad, patch) {
  const inverso = {};
  for (const campo of Object.keys(patch)) {
    if (campo === 'responsableIds') inverso.responsableIds = responsablesDeActividad(actividad);
    else inverso[campo] = actividad[campo] ?? null;
  }
  return inverso;
}
