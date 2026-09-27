// Aviso de error en tres partes: qué pasó, qué hacer y el detalle técnico
// (para anotarlo si se repite). Un texto suelto conserva el aviso de siempre:
// «Algo salió mal» + reintentar + el texto como detalle.

const PASO_GENERICO = 'Vuelve a intentarlo; si se repite, anota este detalle:';

function detalleDe(error) {
  if (error == null || error === '') return '';
  return String(error?.message ?? error);
}

export function errorConPaso(mensaje, paso, error) {
  return { mensaje, paso, detalle: detalleDe(error) };
}

export function avisoDeError(entrada) {
  if (entrada == null || entrada === '') return null;
  if (typeof entrada === 'object' && typeof entrada.mensaje === 'string') {
    return {
      mensaje: entrada.mensaje,
      paso: entrada.paso ?? '',
      detalle: entrada.detalle ?? '',
    };
  }
  return { mensaje: 'Algo salió mal.', paso: PASO_GENERICO, detalle: detalleDe(entrada) };
}
