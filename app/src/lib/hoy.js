// «Hoy» (núcleo simple, dic 2026): lo que hay que atender en el día, en un
// solo lugar. Reúne lo que antes repartían Revisión de productos, Esperas y
// Fechas clave, y lo dice en una frase. Función pura: la misma lectura sirve a
// la pantalla y, más adelante, a la API o a un resumen de la mañana.
import { addDays, diffDays, entregableCerrado, fmtCorto, hoyISO } from './domain.js';
import { bandejaRevision } from './revision.js';
import { loQueEsperoDeOtros } from './esperas.js';
import { proyectosOperativos } from './project-lifecycle.js';

const lista = (valor) => (Array.isArray(valor) ? valor : []);

function contar(n, singular, plural) {
  return `${n} ${n === 1 ? singular : plural}`;
}

// Entregables al cliente de los próximos `dias` (incluye hoy) y los ya
// vencidos sin entregar, de los proyectos en marcha.
export function entregasDeLaSemana(data, hoy = hoyISO(), dias = 7) {
  const limite = addDays(hoy, dias - 1);
  const items = [];
  for (const proyecto of proyectosOperativos(lista(data?.proyectos))) {
    for (const entregable of lista(proyecto.entregables)) {
      if (entregableCerrado(entregable) || !entregable?.fecha || entregable.fecha > limite) continue;
      items.push({
        id: `${proyecto.id}:${entregable.id}`,
        proyecto: { id: proyecto.id, nombre: proyecto.nombre, codigo: proyecto.codigo, color: proyecto.color ?? '', icono: proyecto.icono },
        entregableId: entregable.id,
        nombre: entregable.nombre,
        fecha: entregable.fecha,
        dias: diffDays(hoy, entregable.fecha),
        vencida: entregable.fecha < hoy,
      });
    }
  }
  return items.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.nombre.localeCompare(b.nombre));
}

export function resumenDeHoy(data, hoy = hoyISO()) {
  const bandeja = bandejaRevision(data, hoy);
  const porRevisar = [...bandeja.esperando, ...bandeja.revisando];
  const correccionesVencidas = bandeja.vencidas;
  const esperas = loQueEsperoDeOtros(data, hoy);
  const esperasVencidas = esperas.filter((item) => item.vencida);
  const entregas = entregasDeLaSemana(data, hoy);
  const entregasAtrasadas = entregas.filter((item) => item.vencida);

  const partes = [];
  if (porRevisar.length) partes.push(contar(porRevisar.length, 'producto por revisar', 'productos por revisar'));
  if (correccionesVencidas.length) partes.push(contar(correccionesVencidas.length, 'corrección con plazo vencido', 'correcciones con plazo vencido'));
  if (esperasVencidas.length) partes.push(contar(esperasVencidas.length, 'espera sin respuesta a tiempo', 'esperas sin respuesta a tiempo'));
  const proximas = entregas.length - entregasAtrasadas.length;
  if (entregasAtrasadas.length) partes.push(contar(entregasAtrasadas.length, 'entrega atrasada', 'entregas atrasadas'));
  if (proximas) partes.push(contar(proximas, 'entrega esta semana', 'entregas esta semana'));

  const frase = partes.length
    ? `${partes.slice(0, -1).join(', ')}${partes.length > 1 ? ' y ' : ''}${partes.at(-1)}.`
    : 'Nada urgente: no hay productos por revisar, esperas vencidas ni entregas esta semana.';

  return {
    hoy,
    fecha: fmtCorto(hoy),
    frase,
    porRevisar,
    correccionesVencidas,
    esperas,
    esperasVencidas,
    entregas,
    total: porRevisar.length + correccionesVencidas.length + esperasVencidas.length + entregas.length,
  };
}
