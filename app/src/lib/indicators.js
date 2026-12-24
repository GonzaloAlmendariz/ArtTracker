import { contar, diffDays } from './domain.js';
import { proyectoFinalizado } from './project-lifecycle.js';
import { resumirPresupuestoProyecto } from './project-budget.js';
import { proyectosConCliente } from './frentes.js';

export const INDICADORES_PULSO = [
  [1, 'comercial', 'N.º de oportunidades identificadas'],
  [2, 'comercial', '% de oportunidades no presentadas por plazo de propuesta'],
  [3, 'comercial', '% de oportunidades no presentadas por experiencia presupuestal'],
  [4, 'comercial', '% de oportunidades no presentadas por equipo consultor'],
  [5, 'comercial', '% de oportunidades no presentadas por alcance'],
  [6, 'comercial', 'N.º de propuestas técnicas-económicas presentadas'],
  [7, 'comercial', '% de propuestas no ganadas por aspecto presupuestal'],
  [8, 'comercial', '% de propuestas no ganadas por aspecto técnico'],
  [9, 'comercial', 'Tiempo promedio de elaboración de propuesta técnica-económica'],
  [10, 'comercial', 'N.º de proyectos ganados'],
  [11, 'comercial', '% de conversión de oportunidades en proyectos ganados'],
  [12, 'comercial', '% de conversión de propuestas en proyectos ganados'],
  [13, 'ejecucion', 'N.º de proyectos concluidos'],
  [14, 'ejecucion', '% de proyectos concluidos en los plazos del contrato inicial'],
  [15, 'ejecucion', '% de proyectos concluidos sin uso de imprevistos'],
  [16, 'financiero', '% de proyectos concluidos con ahorros'],
  [17, 'ejecucion', '% de proyectos concluidos con formulación de adendas'],
  [18, 'ejecucion', '% de proyectos concluidos con adendas por alcance'],
  [19, 'ejecucion', '% de proyectos concluidos con adendas por plazos'],
  [20, 'financiero', '% de proyectos concluidos con adendas por presupuesto'],
  [21, 'ejecucion', '% de proyectos concluidos con adendas por equipo consultor'],
  [22, 'calidad', '% de proyectos concluidos con la calificación más alta de conformidad'],
  [23, 'financiero', '% de proyectos concluidos con la facturación total pagada'],
  [24, 'financiero', '% de proyectos concluidos con cobranza de facturas en el plazo establecido'],
  [25, 'eficiencia', 'Tiempo promedio de un proyecto concluido'],
  [26, 'financiero', '% promedio de presupuesto usado en proyectos concluidos'],
].map(([id, grupo, nombre]) => ({ id, grupo, nombre }));

const porcentaje = (n, d) => (d ? (n / d) * 100 : null);
// Un campo vacío no es un cero: "Sin calificar" no cuenta como calificado.
const dineroValido = (v) => v !== '' && v != null && Number.isFinite(Number(v)) && Number(v) >= 0;
const promedio = (valores) => valores.length ? valores.reduce((a, b) => a + b, 0) / valores.length : null;
const fmtPct = (v) => v == null ? '—' : `${Math.round(v * 10) / 10}%`;
const fmtDias = (v) => v == null ? '—' : contar(Math.round(v), 'día', 'días');

function medicion(valor, formato, cobertura, universo, fuente) {
  const completitud = universo > 0 ? Math.round((cobertura / universo) * 100) : (cobertura > 0 ? 100 : 0);
  return {
    valor,
    display: valor == null ? 'Sin datos' : formato(valor),
    cobertura,
    universo,
    completitud,
    estado: completitud === 100 ? 'medido' : completitud > 0 ? 'parcial' : 'instrumentar',
    fuente,
  };
}

export function calcularIndicadores(data) {
  // Indicadores de la cartera con clientes: un frente interno no tiene
  // fecha final, presupuesto ni cierre que medir.
  const proyectos = proyectosConCliente(Array.isArray(data.proyectos) ? data.proyectos : []);
  const cerrados = proyectos.filter(proyectoFinalizado);
  const oportunidades = Array.isArray(data.oportunidades) ? data.oportunidades : null;
  // Cuenta el estado de hoy: una que se marcó ganada y volvió a evaluación
  // guarda la marca vieja, y el motivo se elige al cambiar el estado a mano.
  const presentadas = oportunidades?.filter((o) => ['presentada', 'ganada', 'no_ganada'].includes(o.estado)) ?? [];
  const ganadas = oportunidades?.filter((o) => o.estado === 'ganada') ?? [];
  const medidas = new Map();

  medidas.set(1, medicion(oportunidades?.length ?? null, (v) => String(v), oportunidades ? oportunidades.length || 1 : 0, oportunidades ? oportunidades.length || 1 : 0, 'Registro de oportunidades'));
  for (const [id, motivo] of [[2, 'plazo'], [3, 'experiencia_presupuestal'], [4, 'equipo_consultor'], [5, 'alcance']]) {
    medidas.set(id, medicion(
      oportunidades ? porcentaje(oportunidades.filter((o) => o.estado === 'no_continuar' && o.motivoNoPresentada === motivo).length, oportunidades.length) : null,
      fmtPct, oportunidades?.length ?? 0, oportunidades?.length ?? 0, 'Evaluación de oportunidades'
    ));
  }
  medidas.set(6, medicion(oportunidades ? presentadas.length : null, (v) => String(v), oportunidades ? 1 : 0, oportunidades ? 1 : 0, 'Propuestas presentadas'));
  for (const [id, motivo] of [[7, 'presupuestal'], [8, 'tecnico']]) {
    medidas.set(id, medicion(
      oportunidades ? porcentaje(presentadas.filter((o) => o.estado === 'no_ganada' && o.motivoResultado === motivo).length, presentadas.length) : null,
      fmtPct, presentadas.length, presentadas.length, 'Resultado de propuestas'
    ));
  }
  const tiemposPropuesta = presentadas.filter((o) => o.fechaIdentificada && o.fechaPresentacion)
    .map((o) => diffDays(o.fechaIdentificada, o.fechaPresentacion) + 1);
  medidas.set(9, medicion(promedio(tiemposPropuesta), fmtDias, tiemposPropuesta.length, presentadas.length, 'Fechas de oportunidad y presentación'));
  medidas.set(10, medicion(oportunidades ? ganadas.length : null, (v) => String(v), oportunidades ? 1 : 0, oportunidades ? 1 : 0, 'Resultado de concursos'));
  medidas.set(11, medicion(oportunidades ? porcentaje(ganadas.length, oportunidades.length) : null, fmtPct, oportunidades?.length ?? 0, oportunidades?.length ?? 0, 'Embudo comercial'));
  medidas.set(12, medicion(oportunidades ? porcentaje(ganadas.length, presentadas.length) : null, fmtPct, presentadas.length, presentadas.length, 'Embudo comercial'));

  medidas.set(13, medicion(cerrados.length, (v) => String(v), proyectos.length ? proyectos.length : 1, proyectos.length ? proyectos.length : 1, 'Estado del proyecto'));

  const conDato = (campo, predicado = (v) => v !== '' && v != null) => cerrados.filter((p) => predicado(p.desempeno?.[campo]));
  const cierreConFecha = conDato('fechaCierreReal');
  // Sin fecha final no hay plazo que comparar: no cuenta como tarde.
  const conPlazo = cierreConFecha.filter((p) => p.deadline);
  medidas.set(14, medicion(porcentaje(conPlazo.filter((p) => p.desempeno.fechaCierreReal <= p.deadline).length, conPlazo.length), fmtPct, conPlazo.length, cerrados.length, 'Fecha de cierre real frente a la fecha final del contrato'));
  const imprevistos = conDato('usoImprevistos');
  medidas.set(15, medicion(porcentaje(imprevistos.filter((p) => p.desempeno.usoImprevistos === 'no').length, imprevistos.length), fmtPct, imprevistos.length, cerrados.length, 'Ficha contractual de cierre'));
  const presupuestados = cerrados.map((proyecto) => ({ proyecto, resumen: resumirPresupuestoProyecto(proyecto) }))
    .filter(({ resumen }) => resumen.asignado > 0);
  medidas.set(16, medicion(porcentaje(presupuestados.filter(({ resumen }) => resumen.disponible > 0).length, presupuestados.length), fmtPct, presupuestados.length, cerrados.length, 'Presupuesto del proyecto'));
  const conAdenda = conDato('adendaMotivo');
  medidas.set(17, medicion(porcentaje(conAdenda.filter((p) => p.desempeno.adendaMotivo !== 'ninguna').length, conAdenda.length), fmtPct, conAdenda.length, cerrados.length, 'Registro de adendas'));
  for (const [id, motivo] of [[18, 'alcance'], [19, 'plazo'], [20, 'presupuesto'], [21, 'equipo']]) {
    medidas.set(id, medicion(porcentaje(conAdenda.filter((p) => p.desempeno.adendaMotivo === motivo).length, conAdenda.length), fmtPct, conAdenda.length, cerrados.length, 'Motivo principal de adenda'));
  }
  const conformidad = conDato('conformidadCalificacion', dineroValido);
  medidas.set(22, medicion(porcentaje(conformidad.filter((p) => Number(p.desempeno.conformidadCalificacion) === 5).length, conformidad.length), fmtPct, conformidad.length, cerrados.length, 'Calificación de conformidad'));
  const facturados = cerrados.filter((p) => dineroValido(p.desempeno?.facturaTotal) && Number(p.desempeno.facturaTotal) > 0 && dineroValido(p.desempeno?.facturaCobrada));
  medidas.set(23, medicion(porcentaje(facturados.filter((p) => Number(p.desempeno.facturaCobrada) >= Number(p.desempeno.facturaTotal)).length, facturados.length), fmtPct, facturados.length, cerrados.length, 'Facturación y cobranza'));
  const cobros = conDato('cobroEnPlazo');
  medidas.set(24, medicion(porcentaje(cobros.filter((p) => p.desempeno.cobroEnPlazo === 'si').length, cobros.length), fmtPct, cobros.length, cerrados.length, 'Fecha de vencimiento y cobranza'));
  const duraciones = cierreConFecha.map((p) => {
    const inicios = p.etapas.map((e) => e.inicio).filter(Boolean).sort();
    return inicios.length ? diffDays(inicios[0], p.desempeno.fechaCierreReal) + 1 : null;
  }).filter((v) => v != null && v >= 0);
  medidas.set(25, medicion(promedio(duraciones), fmtDias, duraciones.length, cerrados.length, 'Primera fase frente al cierre real'));
  const usos = presupuestados.map(({ resumen }) => resumen.porcentajeEjecutado);
  medidas.set(26, medicion(promedio(usos), fmtPct, usos.length, cerrados.length, 'Presupuesto del proyecto'));

  return INDICADORES_PULSO.map((indicador) => ({ ...indicador, ...medidas.get(indicador.id) }));
}
