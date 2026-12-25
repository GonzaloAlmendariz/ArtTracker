// El Cronograma vuelve como estaba. Mientras la app sigue abierta se conserva
// todo (escala, vista, filas contraídas, lugar y detalle); al recargar, solo la
// escala y la vista. Vence con el día: a la mañana siguiente abre en hoy.
import { addDays, diffDays, lunesDe } from './domain.js';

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

// Los días que se dibujan, como mucho. Una fecha con el año mal escrito pedía
// miles de columnas y la pantalla dejaba de responder (25 dic 2026). Si no caben
// todos, se muestra desde hace un año; lo de más allá conserva su fila, sin barra.
const DIAS_QUE_SE_DIBUJAN = 5 * 366;
export function acotarVentana({ inicio, fin }, hoy) {
  if (diffDays(inicio, fin) <= DIAS_QUE_SE_DIBUJAN) return { inicio, fin };
  const haceUnAnio = lunesDe(addDays(hoy, -365));
  const desde = inicio < haceUnAnio && fin > haceUnAnio ? haceUnAnio : inicio;
  const hasta = addDays(desde, DIAS_QUE_SE_DIBUJAN);
  return { inicio: desde, fin: fin < hasta ? fin : hasta };
}
