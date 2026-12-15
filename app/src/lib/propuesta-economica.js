// Propuesta económica del proyecto: lo que se ofertó al cliente y cuándo se
// presentó. Nace en la oportunidad y pasa al proyecto al convertirla; en los
// proyectos convertidos antes se lee de la oportunidad enlazada, sin migrar.
// La «línea económica» pone en fila lo ofertado, lo asignado en el
// presupuesto, lo ejecutado y lo facturado al cierre.
import { resumirPresupuestoProyecto } from './project-budget.js';
import { conservarDesconocidos } from './campos-desconocidos.js';

const FECHA_ISO = /^\d{4}-\d{2}-\d{2}$/;
const fecha = (valor) => (typeof valor === 'string' && FECHA_ISO.test(valor) ? valor : '');

function monto(valor) {
  if (valor === '' || valor == null) return null;
  const numero = Number(valor);
  return Number.isFinite(numero) && numero >= 0 ? numero : null;
}

export function normalizarPropuestaEconomica(valor) {
  const origen = valor && typeof valor === 'object' && !Array.isArray(valor) ? valor : {};
  // Lo que esta versión no conoce pasa sin tocar (lib/campos-desconocidos.js).
  return conservarDesconocidos(origen, ['montoOfertado', 'fechaPresentacion', 'fechaLimitePropuesta'], {
    montoOfertado: monto(origen.montoOfertado),
    fechaPresentacion: fecha(origen.fechaPresentacion),
    fechaLimitePropuesta: fecha(origen.fechaLimitePropuesta),
  });
}

// Lo que el proyecto trae de su oportunidad. Se usa al convertirla.
export function propuestaDesdeOportunidad(oportunidad) {
  return normalizarPropuestaEconomica({
    montoOfertado: oportunidad?.valorEstimado,
    fechaPresentacion: oportunidad?.fechaPresentacion,
    fechaLimitePropuesta: oportunidad?.fechaLimitePropuesta,
  });
}

// Cada dato vale por separado: lo registrado en el proyecto manda y lo que
// falte se completa con la oportunidad enlazada.
export function propuestaEconomicaDeProyecto(data, proyecto) {
  const propia = normalizarPropuestaEconomica(proyecto?.propuestaEconomica);
  const oportunidad = proyecto?.oportunidadId
    ? (data?.oportunidades ?? []).find((item) => item.id === proyecto.oportunidadId)
    : null;
  const heredada = propuestaDesdeOportunidad(oportunidad);
  const campos = ['montoOfertado', 'fechaPresentacion', 'fechaLimitePropuesta'];
  const valor = Object.fromEntries(campos.map((campo) => {
    const vacio = (dato) => dato === null || dato === '';
    return [campo, vacio(propia[campo]) ? heredada[campo] : propia[campo]];
  }));
  return {
    ...valor,
    desdeOportunidad: Boolean(oportunidad) && campos.some((campo) => propia[campo] !== valor[campo]),
    oportunidadNombre: oportunidad?.nombre ?? null,
  };
}

export function lineaEconomica(data, proyecto) {
  const propuesta = propuestaEconomicaDeProyecto(data, proyecto);
  const presupuesto = resumirPresupuestoProyecto(proyecto);
  const facturado = monto(proyecto?.desempeno?.facturaTotal);
  const cobrado = monto(proyecto?.desempeno?.facturaCobrada);
  return {
    moneda: presupuesto.moneda,
    propuesta,
    pasos: [
      { id: 'ofertado', label: 'Ofertado', monto: propuesta.montoOfertado },
      { id: 'asignado', label: 'Asignado', monto: presupuesto.asignado > 0 ? presupuesto.asignado : null },
      { id: 'ejecutado', label: 'Ejecutado', monto: presupuesto.ejecutado > 0 || presupuesto.asignado > 0 ? presupuesto.ejecutado : null },
      { id: 'facturado', label: 'Facturado', monto: facturado, cobrado },
    ],
  };
}
