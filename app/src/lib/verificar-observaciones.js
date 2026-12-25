import { marcarObservacion } from './mutators.js';

// Marcar un punto o anotar lo que falta de él, como cambios de datos. Un punto
// puede reunir varias observaciones guardadas: se marcan juntas y lo que falta
// se guarda en la primera.
export const alMarcarPunto = (ids, ronda, punto) => (datos) => punto.ids.reduce((d, observacionId) => (
  marcarObservacion({ ...ids, ronda, observacionId, estado: punto.resuelta ? 'pendiente' : 'resuelta' })(d)), datos);
export const alAnotarFalta = (ids, ronda, punto, falta) => (datos) => punto.ids.reduce((d, observacionId, i) => (
  marcarObservacion({ ...ids, ronda, observacionId, estado: 'pendiente', falta: i ? '' : falta })(d)), datos);
