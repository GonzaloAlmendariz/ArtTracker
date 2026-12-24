// El Cronograma vuelve como estaba. Mientras la app sigue abierta se conserva
// todo (escala, vista, filas contraídas, lugar y detalle); al recargar, solo la
// escala y la vista. Vence con el día: a la mañana siguiente abre en hoy.
const CLAVE = 'arttracker:vista-cronograma';
const enMemoria = new Map();

const almacenPorDefecto = () => { try { return globalThis.localStorage ?? null; } catch { return null; } };
const leerAlmacen = (almacen) => {
  try {
    const valor = JSON.parse(almacen?.getItem(CLAVE) ?? 'null');
    return valor && typeof valor === 'object' && valor.vistas ? valor : null;
  } catch { return null; }
};

export function guardarVistaCronograma(clave, vista, hoy, almacen = almacenPorDefecto()) {
  const previa = enMemoria.get(clave);
  enMemoria.set(clave, { ...(previa?.dia === hoy ? previa : {}), ...vista, dia: hoy });
  if (!('zoom' in vista) && !('nivel' in vista)) return;
  const guardado = leerAlmacen(almacen);
  const vistas = guardado?.dia === hoy ? guardado.vistas : {};
  const { zoom, nivel } = enMemoria.get(clave);
  try { almacen?.setItem(CLAVE, JSON.stringify({ dia: hoy, vistas: { ...vistas, [clave]: { zoom, nivel } } })); } catch { /* sin almacenamiento */ }
}

export function leerVistaCronograma(clave, hoy, almacen = almacenPorDefecto()) {
  const viva = enMemoria.get(clave);
  if (viva) return viva.dia === hoy ? viva : null;
  const guardado = leerAlmacen(almacen);
  return guardado?.dia === hoy ? guardado.vistas[clave] ?? null : null;
}

// Para las pruebas: lo mismo que recargar la página.
export const olvidarVistasEnMemoria = () => enMemoria.clear();
