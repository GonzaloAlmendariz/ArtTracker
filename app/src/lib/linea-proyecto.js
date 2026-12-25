// El plan de un proyecto como una línea de tiempo: sus tramos de trabajo, sus
// entregas y su fecha final, sobre una escala que comparten todos los
// proyectos a la vista. Solo lee; la dibuja components/LineaProyecto.jsx.
import { addDays, diffDays, entregableCerrado, fmtCorto, hoyISO, macrosDe, responsablesDeEntregable } from './domain.js';
import { esperaActiva } from './esperas.js';
import { entregableVencido } from './revision.js';

const lista = (valor) => (Array.isArray(valor) ? valor : []);
// Lo pasado que se deja a la vista: suficiente para ver de dónde viene lo que
// corre hoy, sin que un proyecto antiguo encoja todo lo que falta.
const PASADO = 21;
const FUTURO = 240;
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'set', 'oct', 'nov', 'dic'];

// Lo que espera a alguien de fuera, o sigue hasta completar algo, no va tarde.
export const estadoDeTramo = (actividad, inicio, fin, hoy) => (actividad.estado === 'hecha' ? 'hecha'
  : inicio > hoy ? 'por-venir'
    : fin < hoy && !esperaActiva(actividad) ? 'atrasada' : 'en-curso');

// Macros con fechas, en orden.
export function tramosDeProyecto(data, proyecto, hoy = hoyISO()) {
  return macrosDe(data, proyecto.id)
    .filter((m) => (m.inicio || m.fin) && !m.noAplica)
    .map((m) => {
      const inicio = m.inicio ?? m.fin;
      const fin = m.fin && m.fin >= inicio ? m.fin : inicio;
      return {
        id: m.id, nombre: m.nombre, inicio, fin,
        responsableIds: lista(m.responsableIds).length ? m.responsableIds : [m.responsableId].filter(Boolean),
        estado: estadoDeTramo(m, inicio, fin, hoy),
      };
    })
    .sort((a, b) => a.inicio.localeCompare(b.inicio) || a.fin.localeCompare(b.fin));
}

// Un proyecto que solo tiene fases dibuja sus fases.
function tramosDeFases(proyecto, hoy) {
  return lista(proyecto.etapas)
    .filter((fase) => fase?.inicio && fase?.fin)
    .map((fase) => ({
      id: fase.id, nombre: fase.nombre, inicio: fase.inicio, fin: fase.fin, responsableIds: [], fase: true,
      estado: fase.fin < hoy ? 'hecha' : fase.inicio <= hoy ? 'en-curso' : 'por-venir',
    }))
    .sort((a, b) => a.inicio.localeCompare(b.inicio) || a.fin.localeCompare(b.fin));
}

export function lineaDeProyecto(data, proyecto, hoy = hoyISO()) {
  const macros = tramosDeProyecto(data, proyecto, hoy);
  const tramos = macros.length ? macros : tramosDeFases(proyecto, hoy);
  const entregas = lista(proyecto.entregables)
    .filter((e) => e?.fecha && !e.porDefinir && !e.noAplica)
    .map((e) => ({
      id: e.id, nombre: e.nombre, fecha: e.fecha, responsableIds: responsablesDeEntregable(e),
      estado: entregableCerrado(e) ? 'hecha' : entregableVencido(e, hoy) ? 'atrasada' : 'por-venir',
    }))
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
  const fechas = [...tramos.flatMap((t) => [t.inicio, t.fin]), ...entregas.map((e) => e.fecha), proyecto.deadline].filter(Boolean).sort();
  return {
    tramos, entregas, final: proyecto.deadline ?? null,
    inicio: fechas[0] ?? null, fin: fechas.at(-1) ?? null,
    siguiente: entregas.find((e) => e.estado !== 'hecha') ?? null,
  };
}

// La escala común: desde lo que corre (hasta tres semanas atrás) hasta la
// última fecha, con aire al final. Cada mes se rotula al centro
// de lo que se ve de él.
// `entera`: un plan ya terminado se ve completo, de su primer día al último.
export function ventanaDeLineas(lineas, hoy = hoyISO(), { entera = false } = {}) {
  const inicios = lineas.map((l) => l.inicio).filter(Boolean);
  const fines = lineas.map((l) => l.fin).filter(Boolean);
  if (!inicios.length) return null;
  const minimo = [...(entera ? [] : [hoy]), ...inicios].sort()[0];
  const tope = addDays(hoy, -PASADO);
  const primero = !entera && minimo < tope ? tope : minimo;
  const ultimo = [...(entera ? [] : [hoy]), ...fines].sort().at(-1);
  const lejos = addDays(hoy, FUTURO);
  const fin = !entera && ultimo > lejos ? lejos : ultimo;
  const aire = Math.max(2, Math.round(diffDays(primero, fin) * 0.04));
  const desde = addDays(primero, -aire);
  const hasta = addDays(fin, aire + 1);
  const meses = [];
  let [anio, mes] = desde.split('-').map(Number);
  const rotular = (dia, m) => {
    const siguiente = m === 12 ? `${Number(dia.slice(0, 4)) + 1}-01-01` : `${dia.slice(0, 4)}-${String(m + 1).padStart(2, '0')}-01`;
    const a = dia < desde ? desde : dia;
    const b = siguiente > hasta ? hasta : siguiente;
    return { dia, etiqueta: MESES[m - 1], desde: a, dias: diffDays(a, b), empieza: dia >= desde };
  };
  meses.push(rotular(`${desde.slice(0, 7)}-01`, mes));
  for (;;) {
    mes += 1;
    if (mes > 12) { mes = 1; anio += 1; }
    const dia = `${anio}-${String(mes).padStart(2, '0')}-01`;
    if (dia >= hasta) break;
    meses.push(rotular(dia, mes));
  }
  return { desde, hasta, total: Math.max(1, diffDays(desde, hasta)), meses };
}

// Lugar de un día en la escala, en porcentaje y sin salirse de ella.
export const lugarEn = (ventana, dia) => Math.min(100, Math.max(0, (diffDays(ventana.desde, dia) / ventana.total) * 100));

// Lo que se ve en la línea, dicho para quien no la ve.
export function lineaEnTexto(linea) {
  const abiertas = linea.entregas.filter((e) => e.estado !== 'hecha');
  if (!abiertas.length) return linea.final ? `Fecha final: ${fmtCorto(linea.final)}` : 'Sin entregas con fecha';
  return `Entregas: ${abiertas.map((e) => `${e.nombre}, ${fmtCorto(e.fecha)}`).join('; ')}`;
}

// Las macros con lo que cada una entrega. Una entrega vinculada a una micro va
// en la fila de su macro; la que no tiene actividad, en la que corre ese día.
// Si ninguna corre, tiene su propia fila (`suelta`), y también las `aparte`: las
// fechas que no son del plan, como los controles.
export function planPorMacro(linea, proyecto, micros = [], aparte = []) {
  const macroDeMicro = new Map(micros.map((m) => [m.id, m.macroId]));
  const vinculo = new Map(lista(proyecto.entregables).map((e) => [e.id, e.macroId ?? macroDeMicro.get(e.microId) ?? null]));
  const ids = new Set(linea.tramos.map((t) => t.id));
  const filaDe = (e) => {
    const directa = vinculo.get(e.id);
    if (ids.has(directa)) return directa;
    return linea.tramos.filter((t) => t.inicio <= e.fecha && t.fin >= e.fecha).at(-1)?.id ?? null;
  };
  const filas = linea.tramos.map((t) => ({ ...t, entregas: linea.entregas.filter((e) => filaDe(e) === t.id) }));
  const sueltas = linea.entregas.filter((e) => !filaDe(e)).map((e) => ({
    id: `entregable:${e.id}`, nombre: e.nombre, inicio: e.fecha, fin: e.fecha, estado: e.estado,
    responsableIds: e.responsableIds, entregas: [e], suelta: 'entregable', refId: e.id,
  }));
  if (!sueltas.length && !aparte.length) return filas;
  return [...filas, ...sueltas, ...aparte].sort((a, b) => a.inicio.localeCompare(b.inicio) || a.fin.localeCompare(b.fin));
}

// Qué se entrega en una fila, en pocas palabras. Con una, su nombre; con varias,
// cuántas faltan y cuándo es la próxima. Si la fila ya lo dice, nada.
export function entregaDeFila(fila) {
  if (fila.suelta) return null;
  const abiertas = fila.entregas.filter((e) => e.estado !== 'hecha');
  const suyas = abiertas.length ? abiertas : fila.entregas;
  if (!suyas.length) return null;
  if (suyas.length > 1) return abiertas.length ? `${suyas.length} entregas, la próxima el ${fmtCorto(suyas[0].fecha)}` : `${suyas.length} entregas hechas`;
  const [e] = suyas;
  const mismoNombre = e.nombre.trim().toLocaleLowerCase('es') === fila.nombre.trim().toLocaleLowerCase('es');
  if (mismoNombre) return e.fecha === fila.fin ? 'Entrega' : `Entrega el ${fmtCorto(e.fecha)}`;
  return e.fecha === fila.fin ? `Entrega: ${e.nombre}` : `Entrega: ${e.nombre}, ${fmtCorto(e.fecha)}`;
}
