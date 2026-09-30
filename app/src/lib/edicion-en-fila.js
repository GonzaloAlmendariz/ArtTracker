// Edición en el lugar de una macro o micro del plan (U9 del loop de
// usabilidad, decisión del dueño 2026-09-25): nombre, fechas y responsable en
// la misma fila, tras una acción explícita. Lectura pura: arma el borrador,
// dice qué falta y devuelve solo los campos que cambiaron.
import { DIAS_MICRO, responsablesDeActividad } from './domain.js';

export function borradorDeFila(kind, actividad) {
  const responsables = responsablesDeActividad(actividad);
  return kind === 'macro'
    ? { nombre: actividad.nombre ?? '', inicio: actividad.inicio ?? '', fin: actividad.fin ?? '', responsableId: responsables[0] ?? '', varios: responsables.length > 1 }
    : { nombre: actividad.nombre ?? '', fecha: actividad.fecha ?? '', dias: DIAS_MICRO.includes(Number(actividad.dias)) ? Number(actividad.dias) : 1, responsableId: responsables[0] ?? '', varios: responsables.length > 1 };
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
export function cambiosDeFila(kind, actividad, borrador) {
  const antes = borradorDeFila(kind, actividad);
  const campos = kind === 'macro' ? ['nombre', 'inicio', 'fin'] : ['nombre', 'fecha', 'dias'];
  const patch = {};
  for (const campo of campos) {
    const valor = campo === 'nombre' ? borrador.nombre.trim() : borrador[campo];
    if (valor !== antes[campo]) patch[campo] = valor;
  }
  if (!antes.varios && borrador.responsableId && borrador.responsableId !== antes.responsableId) {
    patch.responsableIds = [borrador.responsableId];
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
