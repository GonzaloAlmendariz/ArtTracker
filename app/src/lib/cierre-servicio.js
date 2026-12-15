// «Dar por cerrado un servicio» (tanda 3): los pasos de la plantilla de cierre
// de Ajustes del espacio, marcables en cada proyecto. Cada marca guarda el día
// en `proyecto.cierrePasos` ({ texto del paso: AAAA-MM-DD }). Un paso que sale
// de la plantilla no borra su marca: si vuelve, vuelve marcado.
import { leerEspacio } from './espacio.js';

const objeto = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const ISO = /^\d{4}-\d{2}-\d{2}$/;

export function pasosDeCierre(data, proyecto) {
  const marcas = objeto(proyecto?.cierrePasos);
  return leerEspacio(data).plantillaCierre.map((texto) => ({
    texto,
    hecho: ISO.test(marcas[texto] ?? ''),
    fecha: ISO.test(marcas[texto] ?? '') ? marcas[texto] : null,
  }));
}

export const marcarPasoCierre = ({ proyectoId, texto, hecho, fecha }) => (data) => {
  const proyectos = Array.isArray(data?.proyectos) ? data.proyectos : [];
  const proyecto = proyectos.find((p) => p.id === proyectoId);
  if (!proyecto || typeof texto !== 'string' || !texto) return data;
  if (hecho && !ISO.test(fecha ?? '')) return data;
  const { [texto]: _previa, ...resto } = objeto(proyecto.cierrePasos);
  const cierrePasos = hecho ? { ...resto, [texto]: fecha } : resto;
  return { ...data, proyectos: proyectos.map((p) => (p.id === proyectoId ? { ...p, cierrePasos } : p)) };
};
