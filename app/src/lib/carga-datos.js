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

// En modo consulta (app web sin permiso de edición) nunca se guarda: ni el
// guardado diferido, ni el de pagehide, ni tras importar.
export function guardadoPermitido({ cargado, cargaFallida, soloLectura = false }) {
  return Boolean(cargado) && !cargaFallida && !soloLectura;
}

export function avisoCargaFallida(error) {
  // App web sin conexión: los datos están a salvo en el servidor; no hay
  // nada que recuperar, solo volver a intentar.
  if (error?.sinConexion) {
    return errorConPaso(
      'Sin conexión: no se pudieron traer tus datos.',
      'Tus datos están a salvo en el servidor. Recarga cuando vuelva la conexión; mientras tanto no se guardará nada.',
      error,
    );
  }
  return errorConPaso(
    'No se pudieron leer tus datos guardados.',
    'Para no perderlos, no se guardará nada hasta que los recuperes: usa Más opciones › Historial de recuperación o Importar datos.',
    error,
  );
}
