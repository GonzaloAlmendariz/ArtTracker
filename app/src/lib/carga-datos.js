// Carga inicial y permiso de guardado. Si los datos guardados no se pueden
// leer, la app muestra un espacio vacío pero NO guarda: el guardado
// automático reemplazaría el archivo dañado (y después su respaldo) por ese
// espacio vacío, y ya no habría nada que recuperar a mano.
import { errorConPaso } from './mensaje-error.js';

export async function cargarDatosIniciales(cargar, { vacio, migrar }) {
  try {
    const datos = await cargar();
    return { data: migrar(datos ?? vacio()), cargaFallida: false, error: null };
  } catch (error) {
    return { data: migrar(vacio()), cargaFallida: true, error };
  }
}

export function guardadoPermitido({ cargado, cargaFallida }) {
  return Boolean(cargado) && !cargaFallida;
}

export function avisoCargaFallida(error) {
  return errorConPaso(
    'No se pudieron leer tus datos guardados.',
    'Para no perderlos, no se guardará nada hasta que los recuperes: usa Más opciones › Historial de recuperación o Importar datos.',
    error,
  );
}
