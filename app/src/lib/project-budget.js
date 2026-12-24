import { conservarDesconocidos } from './campos-desconocidos.js';
export const VERSION_PRESUPUESTO_PROYECTO = 1;
export const MONEDAS_PRESUPUESTO = Object.freeze(['PEN', 'USD', 'EUR']);
export const CATEGORIAS_PARTIDA = Object.freeze(['campo', 'procesamiento', 'personal', 'otro']);

const numeroNoNegativo = (valor) => {
  const numero = Number(valor);
  return Number.isFinite(numero) && numero >= 0 ? numero : 0;
};

const texto = (valor, limite = 160) => String(valor ?? '').trim().slice(0, limite);
const lista = (valor) => (Array.isArray(valor) ? valor : []);

const CAMPOS_PRESUPUESTO = Object.freeze(['version', 'moneda', 'asignado', 'partidas', 'horas']);
const CAMPOS_PARTIDA = Object.freeze(['id', 'categoria', 'concepto', 'planificado', 'ejecutado']);
const CAMPOS_HORAS = Object.freeze(['id', 'personaId', 'actividadClave', 'planificadas', 'reales']);

export function normalizarPresupuestoProyecto(presupuesto, desempenoLegacy = {}) {
  const origen = presupuesto && typeof presupuesto === 'object' && !Array.isArray(presupuesto)
    ? presupuesto : {};
  // Lo escrito en "Datos de cierre" hace de partida mientras no hay propias.
  // `sinHistorico`: se eliminó esa partida, y no vuelve sola.
  const historico = origen.sinHistorico ? null : desempenoLegacy;
  const planLegacy = numeroNoNegativo(historico?.presupuestoPlan);
  const usadoLegacy = numeroNoNegativo(historico?.presupuestoUsado);
  const partidasOrigen = lista(origen.partidas);
  // Lo que esta versión no conoce pasa sin tocar (lib/campos-desconocidos.js),
  // en el presupuesto, en cada partida y en cada registro de horas.
  const partidas = partidasOrigen.map((partida, indice) => conservarDesconocidos(partida, CAMPOS_PARTIDA, {
    id: texto(partida?.id, 80) || `partida-${indice + 1}`,
    categoria: CATEGORIAS_PARTIDA.includes(partida?.categoria) ? partida.categoria : 'otro',
    concepto: texto(partida?.concepto) || 'Partida sin nombre',
    planificado: numeroNoNegativo(partida?.planificado),
    ejecutado: numeroNoNegativo(partida?.ejecutado),
  }));
  if (!partidas.length && (planLegacy > 0 || usadoLegacy > 0)) {
    partidas.push({
      id: 'partida-legacy',
      categoria: 'otro',
      concepto: 'Presupuesto histórico',
      planificado: planLegacy,
      ejecutado: usadoLegacy,
    });
  }
  const horas = lista(origen.horas).map((registro, indice) => conservarDesconocidos(registro, CAMPOS_HORAS, {
    id: texto(registro?.id, 80) || `horas-${indice + 1}`,
    personaId: texto(registro?.personaId, 80) || null,
    actividadClave: texto(registro?.actividadClave, 160) || null,
    planificadas: numeroNoNegativo(registro?.planificadas),
    reales: numeroNoNegativo(registro?.reales),
  }));
  const totalPartidas = partidas.reduce((total, partida) => total + partida.planificado, 0);
  return conservarDesconocidos(origen, CAMPOS_PRESUPUESTO, {
    version: VERSION_PRESUPUESTO_PROYECTO,
    moneda: MONEDAS_PRESUPUESTO.includes(origen.moneda) ? origen.moneda : 'PEN',
    asignado: Math.max(numeroNoNegativo(origen.asignado), totalPartidas, planLegacy),
    partidas,
    horas,
  });
}

export function resumirPresupuestoProyecto(proyecto) {
  const presupuesto = normalizarPresupuestoProyecto(proyecto?.presupuesto, proyecto?.desempeno);
  const ejecutado = presupuesto.partidas.reduce((total, partida) => total + numeroNoNegativo(partida.ejecutado), 0);
  const planificadoPartidas = presupuesto.partidas.reduce((total, partida) => total + numeroNoNegativo(partida.planificado), 0);
  const asignado = Math.max(presupuesto.asignado, planificadoPartidas);
  const disponible = asignado - ejecutado;
  const horasPlanificadas = presupuesto.horas.reduce((total, registro) => total + numeroNoNegativo(registro.planificadas), 0);
  const horasReales = presupuesto.horas.reduce((total, registro) => total + numeroNoNegativo(registro.reales), 0);
  return {
    moneda: presupuesto.moneda,
    asignado,
    ejecutado,
    disponible,
    porcentajeEjecutado: asignado > 0 ? Math.round((ejecutado / asignado) * 100) : 0,
    horasPlanificadas,
    horasReales,
    desviacionHoras: horasReales - horasPlanificadas,
    partidas: presupuesto.partidas,
    horas: presupuesto.horas,
  };
}

export function resumirPresupuestoCartera(proyectos) {
  const resumenes = lista(proyectos).map(resumirPresupuestoProyecto);
  return resumenes.reduce((total, actual) => ({
    moneda: total.moneda === actual.moneda ? total.moneda : 'MULTI',
    asignado: total.asignado + actual.asignado,
    ejecutado: total.ejecutado + actual.ejecutado,
    disponible: total.disponible + actual.disponible,
    horasPlanificadas: total.horasPlanificadas + actual.horasPlanificadas,
    horasReales: total.horasReales + actual.horasReales,
  }), { moneda: resumenes[0]?.moneda ?? 'PEN', asignado: 0, ejecutado: 0, disponible: 0, horasPlanificadas: 0, horasReales: 0 });
}

// Lo asignado sigue a la suma de las partidas, también cuando baja. Solo se
// queda quieto si era un monto propio, mayor que esa suma.
export function presupuestoEditado(anterior, siguiente, desempeno) {
  const antes = normalizarPresupuestoProyecto(anterior, desempeno);
  const suma = antes.partidas.reduce((total, partida) => total + partida.planificado, 0);
  const seguia = antes.asignado <= suma && numeroNoNegativo(siguiente?.asignado) === antes.asignado;
  const editado = { ...siguiente, ...(seguia ? { asignado: 0 } : {}) };
  if (antes.partidas.length && !lista(siguiente?.partidas).length) editado.sinHistorico = true;
  return normalizarPresupuestoProyecto(editado, desempeno);
}

// Al cambiar los montos de "Datos de cierre", la partida que salió de ellos y
// nadie tocó se vuelve a armar con los nuevos.
export function presupuestoConCierre(presupuesto, antes, despues) {
  const montos = (d) => [numeroNoNegativo(d?.presupuestoPlan), numeroNoNegativo(d?.presupuestoUsado)];
  const [plan, usado] = montos(antes);
  if (!presupuesto || montos(despues).join() === [plan, usado].join()) return presupuesto;
  const { sinHistorico, ...actual } = presupuesto;
  const partidas = lista(actual.partidas);
  const intacta = partidas.length === 1 && partidas[0].id === 'partida-legacy'
    && partidas[0].planificado === plan && partidas[0].ejecutado === usado;
  if (!intacta) return partidas.length ? presupuesto : actual;
  return { ...actual, partidas: [], asignado: actual.asignado === plan ? 0 : actual.asignado };
}
