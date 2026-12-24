// Las próximas semanas de quien recibe pendientes, contando lo que se le pasa
// (24 dic 2026). Solo informa. null si a esa persona no se le mide la carga.
import { capacidadDisponibleDias } from './capacity-planning.js';
import { filasDeCarga } from './carga-semanas.js';
import { desdeCuandoCuenta, addDays, hoyISO, lunesDe, matrizCarga, responsablesMedibles } from './domain.js';
import { pasarPendientes } from './funciones-plan.js';

export function cargaAlRecibir(data, { proyectoId, relevos, a, hoy = hoyISO(), semanas = 4 }) {
  const persona = responsablesMedibles(data).find((p) => p.id === a);
  if (!persona) return null;
  const lunes = Array.from({ length: semanas }, (_, i) => addDays(lunesDe(hoy), i * 7));
  const desde = desdeCuandoCuenta(hoy);
  const [fila] = filasDeCarga({
    semanas: lunes, responsables: [persona], proyectos: data.proyectos,
    matriz: matrizCarga(pasarPendientes({ proyectoId, relevos })(data), lunes, { desde }),
    capacidadDe: (id, s) => capacidadDisponibleDias(data, id, s, { desde }),
  });
  return fila.celdas;
}
