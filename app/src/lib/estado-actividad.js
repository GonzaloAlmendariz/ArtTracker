// Cómo está una macro o una micro, dicho igual en el Plan, el Cronograma y el
// Calendario. Lo que espera a alguien de fuera no está vencido: no puede avanzar.
import { ESTADO_LABEL } from './domain.js';
import { deQuien, esperaActiva, esperaVencida, textoEspera } from './esperas.js';

// `fin`: su último día. `hoy`: el día de trabajo (hasta las 6:00 a. m. sigue
// siendo el anterior).
export const estaVencida = (actividad, fin, hoy) => Boolean(fin && hoy && fin < hoy)
  && actividad.estado !== 'hecha' && !esperaActiva(actividad);

export function estadoDeActividad(actividad, { fin, hoy }) {
  if (esperaActiva(actividad)) {
    const { espera } = actividad;
    const tarde = esperaVencida(espera, hoy);
    const quien = String(espera.de ?? '').split(' (')[0];
    return { clave: tarde ? 'sin-respuesta' : 'espera', tono: 'espera', texto: tarde ? `Sin respuesta${quien ? ` ${deQuien({ de: quien })}` : ''}` : textoEspera(espera) };
  }
  if (estaVencida(actividad, fin, hoy)) return { clave: 'vencida', tono: 'vencido', texto: 'Vencida' };
  return {
    clave: actividad.estado, texto: ESTADO_LABEL[actividad.estado] ?? 'Pendiente',
    tono: actividad.estado === 'hecha' ? 'hecho' : actividad.estado === 'en_curso' ? 'curso' : 'pendiente',
  };
}
