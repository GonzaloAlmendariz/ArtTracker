// Lo que una nota dijo del plan cuando se guardó: una lista corta de cambios
// ("Codificación: del 25 al 27 de enero"). Sirve para mostrarlo bajo la nota y
// para encontrar, desde una actividad, las notas que la movieron. El plan
// manda: esto cuenta lo que pasó ese día y no se edita.
//
//   { que, kind, id, nombre, de, a, hora, frase, dicho }
//
// que: fecha (cambió su fin), inicio, hecha, empezo, responsable, riesgo,
// sin_riesgo, quizas (se dijo con duda y no cambió nada), nombrada, espera,
// llego, pendiente, decision, abierta (sigue hasta que se cumpla `a`) y
// en_espera (no avanza hasta tener `a`, que debe `de`; `delEquipo` si es de la casa) y sin_cambios (se dijo que
// sigue como estaba; sin nombre, todo el plan). ausencia (`nombre` no trabaja de `de`
// a `a`, en Horarios) y reunion (el día `a`, en el Calendario). `hora` ("17:00") va con su fecha.
// `kind` e `id` faltan en lo que no es del plan.
import { horaValida } from './notas-plan/horas.js';

export const QUE_CAMBIA = Object.freeze([
  'fecha', 'inicio', 'hecha', 'empezo', 'responsable', 'riesgo', 'sin_riesgo', 'quizas', 'nombrada', 'espera', 'llego', 'pendiente', 'decision', 'abierta', 'en_espera', 'sin_cambios', 'ausencia', 'reunion',
]);
export const MAX_CAMBIOS_DE_NOTA = 60;
const CLASES = new Set(['macro', 'micro', 'insumo']);
const texto = (v, tope) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, tope) : '');

export function planDeNotaSeguro(plan) {
  if (!Array.isArray(plan)) return {};
  const limpio = plan
    .filter((x) => x && QUE_CAMBIA.includes(x.que))
    .slice(0, MAX_CAMBIOS_DE_NOTA)
    .map((x) => {
      const de = texto(x.de, 120);
      const a = texto(x.a, 120);
      const nombre = texto(x.nombre, 200);
      const frase = texto(x.frase, 300);
      const dicho = texto(x.dicho, 60);
      return {
        que: x.que,
        ...(CLASES.has(x.kind) && typeof x.id === 'string' ? { kind: x.kind, id: x.id } : {}),
        ...(nombre ? { nombre } : {}),
        ...(de ? { de } : {}),
        ...(a ? { a } : {}),
        ...(horaValida(x.hora) ? { hora: x.hora } : {}),
        ...(frase ? { frase } : {}),
        // Cómo se le dijo a la actividad (notas-plan/nombres-aprendidos.js).
        ...(dicho ? { dicho } : {}),
        // Lo debe alguien del equipo y no alguien de fuera.
        ...(x.delEquipo === true ? { delEquipo: true } : {}),
        // Se movió porque otra se movió antes.
        ...(x.arrastre === true ? { arrastre: true } : {}),
      };
    });
  return limpio.length ? { plan: limpio } : {};
}

// Las notas que cambiaron una actividad, de la más nueva a la más antigua, con
// la frase que lo hizo.
export function notasDeActividad(data, kind, id) {
  const notas = Array.isArray(data?.bitacora) ? data.bitacora : [];
  return notas
    .filter((n) => Array.isArray(n?.plan))
    .flatMap((n) => {
      const cambios = n.plan.filter((c) => c.kind === kind && c.id === id);
      return cambios.length ? [{ nota: n, cambios }] : [];
    })
    .sort((x, y) => String(y.nota.fecha).localeCompare(String(x.nota.fecha)));
}
