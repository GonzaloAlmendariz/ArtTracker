// Marca de la bandeja en la navegación (U4, decisión del dueño: avisos solo
// dentro de la app). Cuenta lo que hay que atender hoy (prioridad crítica) de
// su equipo, o de toda la cartera si aún no eligió «Mi perfil». Lo rutinario
// no suma: la marca solo aparece cuando hay algo urgente.
import { calcularAtenciones } from './attention.js';
import { alcanceEfectivo, filtrarPorEnfoque } from './enfoque.js';
import { hoyISO } from './domain.js';

export function urgentesDeMiEquipo(data, hoy = hoyISO()) {
  const alcance = alcanceEfectivo(data, 'mi-equipo');
  const criticas = filtrarPorEnfoque(calcularAtenciones(data, hoy), data, { alcance })
    .filter((item) => item.prioridad === 'critica');
  return { alcance, total: criticas.length };
}
