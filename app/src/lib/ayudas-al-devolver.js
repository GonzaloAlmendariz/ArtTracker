// Lo que ayuda a escribir una devolución (propuestas del 23 dic 2026): el plazo
// según la hora en que sale el correo, los puntos de la pauta sin marcar, el
// nombre que se termina con Tab y una observación que pasa a detalle de otra.
import { feriadosSet } from './domain.js';
import { plazoCorreccionPorDefecto } from './revision.js';
import { cuandoSale, salidaDelCorreo } from './horario-correo.js';
import { diaEnLima } from './momento-dia.js';
import { crearCompletar, valeOfrecer } from './notas-plan/completar.js';
import { normalizarPautaMarcada } from './pautas-revision.js';
import { MAX_DETALLE } from './devolucion.js';

const lista = (v) => (Array.isArray(v) ? v : []);

// Devuelta de noche, el correo sale el siguiente día de trabajo: el plazo que se
// propone es ese día, no uno que ya venció al leerlo. `cuando`: «mañana a las
// 8:00 a. m.»; null si el correo sale al momento o no hay correo.
export function plazoAlDevolver(data, { ahora = Date.now(), conCorreo = true } = {}) {
  const base = plazoCorreccionPorDefecto(diaEnLima(ahora), feriadosSet(data));
  const salida = conCorreo ? salidaDelCorreo(data, ahora) : ahora;
  if (salida <= ahora) return { plazo: base, cuando: null };
  const dia = diaEnLima(salida);
  return { plazo: dia > base ? dia : base, cuando: cuandoSale(salida, ahora) };
}

export const puntosSinMarcar = (ronda) => normalizarPautaMarcada(ronda?.pauta).filter((p) => !p.ok).map((p) => p.texto);

// Agrega observaciones a lo escrito, sin repetir las que ya están.
export function agregarObservaciones(devolucion, textos) {
  const escritas = devolucion.observaciones.filter((o) => o.texto.trim() || o.detalle.trim());
  const nuevas = lista(textos).filter((t) => !escritas.some((o) => o.texto.trim() === t)).map((texto) => ({ texto, detalle: '' }));
  return nuevas.length ? { ...devolucion, observaciones: [...escritas, ...nuevas] } : devolucion;
}

// La observación `indice` pasa a ser una viñeta del detalle de la anterior. null
// si no cabe o no hay anterior.
export function pasarADetalle(observaciones, indice) {
  const [previa, esta] = [observaciones[indice - 1], observaciones[indice]];
  if (!previa?.texto.trim() || !esta?.texto.trim()) return null;
  const detalle = [previa.detalle, `- ${esta.texto.trim()}`, esta.detalle].filter((t) => t?.trim()).join('\n');
  if (detalle.length > MAX_DETALLE) return null;
  return observaciones.flatMap((o, i) => (i === indice ? [] : i === indice - 1 ? [{ ...o, detalle }] : [o]));
}

// Lo que falta del nombre empezado: actividades del plan, archivos de la versión
// y personas. Nunca propone la observación.
export function crearTerminar(data, proyecto, ronda, hoy) {
  const actividades = [...lista(data?.macros), ...lista(data?.micros)].filter((a) => a.proyectoId === proyecto?.id).map((a) => ({ n: a.nombre }));
  const archivos = [...lista(ronda?.adjuntos).map((a) => a.nombre), ronda?.archivo?.nombre].filter(Boolean);
  const personas = lista(data?.responsables).filter((r) => r.estado !== 'retirado').map((r) => r.nombre);
  const { sigue } = crearCompletar({ hoy: Math.floor(Date.parse(hoy) / 864e5), lector: { quienes: () => [...personas, ...archivos] } });
  const plan = { t: actividades, e: [], p: [] };
  return (texto) => {
    const resto = texto ? sigue(plan, texto) : '';
    return valeOfrecer(resto) ? resto : '';
  };
}
