// Ciclo de revisión de un entregable (docs/plan-trabajo-y-revision.md, §3).
//
// Todo producto que el equipo termina lo revisa el dueño, en rondas: el
// equipo lo marca listo, el dueño lo toma, da el visto bueno o lo devuelve
// con comentarios y un plazo de corrección, y el equipo lo reenvía. Cada
// vuelta es una ronda. El ciclo se guarda en `entregable.rondas` y se apoya
// en los estados de siempre (en_revision, en_curso, aprobado, entregado),
// que siguen registrando `transiciones`.
//
// Un entregable es interno (para el dueño) o al cliente (compromiso con
// fecha). La revisión empieza antes de la fecha: `anticipacionDias` días
// hábiles (interno 1, al cliente 5 si no se dice otra cosa).
import { addDays, esFinDeSemana } from './domain.js';

export const CLASES_ENTREGABLE = Object.freeze(['interno', 'cliente']);
export const CLASE_ENTREGABLE_LABEL = Object.freeze({ interno: 'Interno', cliente: 'Al cliente' });
export const ANTICIPACION_POR_CLASE = Object.freeze({ interno: 1, cliente: 5 });
export const RESULTADOS_RONDA = Object.freeze(['visto_bueno', 'comentarios']);
const ISO = /^\d{4}-\d{2}-\d{2}$/;

const lista = (valor) => (Array.isArray(valor) ? valor : []);
const texto = (valor, max) => String(valor ?? '').trim().slice(0, max);
const instante = (valor) => (typeof valor === 'string' && Number.isFinite(Date.parse(valor)) ? valor : null);

export const claseDe = (entregable) => (CLASES_ENTREGABLE.includes(entregable?.clase) ? entregable.clase : 'interno');

export function anticipacionDe(entregable) {
  const n = Math.round(Number(entregable?.anticipacionDias));
  return Number.isFinite(n) && n >= 0 && n <= 30 ? n : ANTICIPACION_POR_CLASE[claseDe(entregable)];
}

const habil = (iso, feriados) => !esFinDeSemana(iso) && !feriados?.has?.(iso);

// Mueve `dias` días hábiles desde `iso` (negativo = hacia atrás).
export function moverDiasHabiles(iso, dias, feriados = null) {
  if (!ISO.test(iso ?? '')) return null;
  const paso = dias < 0 ? -1 : 1;
  let fecha = iso;
  for (let restantes = Math.abs(dias); restantes > 0;) {
    fecha = addDays(fecha, paso);
    if (habil(fecha, feriados)) restantes -= 1;
  }
  return fecha;
}

// Desde cuándo el dueño espera tenerlo para revisar.
export const fechaRevision = (entregable, feriados = null) =>
  moverDiasHabiles(entregable?.fecha, -anticipacionDe(entregable), feriados);

// Plazo de corrección por defecto: un día hábil después de devolverlo.
export const plazoCorreccionPorDefecto = (fecha, feriados = null) => moverDiasHabiles(fecha, 1, feriados);

// Normaliza las rondas guardadas: numeradas en orden, con fechas válidas.
export function normalizarRondas(valor) {
  return lista(valor)
    .filter((r) => r && instante(r.enviadoEn))
    .map((r, i) => ({
      n: i + 1,
      enviadoEn: r.enviadoEn,
      enviadoPor: typeof r.enviadoPor === 'string' && r.enviadoPor ? r.enviadoPor : null,
      revisionDesde: instante(r.revisionDesde),
      resultado: RESULTADOS_RONDA.includes(r.resultado) ? r.resultado : null,
      comentarios: texto(r.comentarios, 4000),
      plazoCorreccion: ISO.test(r.plazoCorreccion ?? '') ? r.plazoCorreccion : null,
      cerradaEn: instante(r.cerradaEn),
    }));
}

export const rondaAbierta = (entregable) => {
  const ultima = lista(entregable?.rondas).at(-1);
  return ultima && !ultima.resultado ? ultima : null;
};

// Dónde está el producto y de quién es el turno.
export function cicloDe(entregable) {
  const rondas = lista(entregable?.rondas);
  const ultima = rondas.at(-1) ?? null;
  const base = { ronda: rondas.length, comentarios: '', plazo: null };
  if (entregable?.estado === 'entregado') return { ...base, fase: 'entregado', turno: null };
  if (entregable?.estado === 'aprobado') return { ...base, fase: 'visto_bueno', turno: 'dueno' };
  if (ultima && !ultima.resultado) {
    return { ...base, fase: ultima.revisionDesde ? 'revision' : 'listo', turno: 'dueno' };
  }
  if (ultima?.resultado === 'comentarios') {
    return { ...base, fase: 'comentarios', turno: 'equipo', comentarios: ultima.comentarios, plazo: ultima.plazoCorreccion };
  }
  return { ...base, fase: 'elaboracion', turno: 'equipo' };
}
