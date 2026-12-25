// Un atraso contado en el reporte y repetido en la reunión no se suma dos veces.
// Si hace poco una nota ya movió esa actividad los mismos días, se pregunta.
import { raizDe, VACIAS } from './actividades.js';
import { diaDelRegistro } from '../momento-dia.js';
import { deIso } from './dias.js';
import { nor } from './palabras.js';
import { formas } from './verbos.js';

const HACE_POCO = 10;
const ISO = /^\d{4}-\d{2}-\d{2}/;
const FIN = { macro: 'fin', micro: 'fecha' };

// Los cambios de fecha que otra nota dejó hace poco y siguen en pie: [{ de, a }].
export function movidaPorNotas(kind, actividad, hoy) {
  const campo = FIN[kind];
  const ahora = actividad?.[campo];
  if (!ISO.test(ahora ?? '')) return [];
  return (Array.isArray(actividad.historial) ? actividad.historial : []).flatMap((h) => {
    if (!h?.origen?.entradaId || !ISO.test(h.cuando ?? '') || hoy - deIso(diaDelRegistro(h.cuando)) > HACE_POCO) return [];
    const c = (h.cambios ?? []).find((x) => x.campo === campo);
    if (!ISO.test(c?.de ?? '') || !ISO.test(c?.a ?? '')) return [];
    const enPie = c.a > c.de ? ahora >= c.a : ahora <= c.a;
    return enPie ? [{ de: deIso(c.de), a: deIso(c.a) }] : [];
  });
}

// "Se atrasa tres días más", "otra vez": está dicho que se suma.
const SE_SUMA = /\b(?:mas|adicional(?:es)?|otr[oa]s?|de nuevo|nuevamente|vuelven?|volvio)\b/;

// Cuántos días mueve la frase, si no dice un día del calendario.
function dias(x, t, { dif, mas }) {
  if (x.op.o === 'mover') return x.op.k || 0;
  if (x.op.o !== 'fin' || x.f || x.op.dura || x.op.v === t.b) return 0;
  const k = dif(t.b, x.op.v);
  return mas(t.b, k) === x.op.v ? k : 0;
}

export function preguntarSiYaSeDijo(x, { plan, texto, anclas, taller }) {
  if (taller.repetidos === false || !['mover', 'fin'].includes(x.op.o)) return x;
  const t = plan.t.find((y) => y.id === x.op.t);
  if (!t?.movidas?.length) return x;
  const k = dias(x, t, taller);
  if (!k || !t.movidas.some((m) => taller.dif(m.de, m.a) === k) || SE_SUMA.test(nor(texto.slice(x.ini, x.fin)))) return x;
  const mismo = { o: 'sobre', t: t.id, igual: true, ya: 'mismo', k };
  const dicho = anclas.find((a) => a.k === 'si' && a.ya && a.t === t.id && a.i >= x.ini && a.i < x.fin)?.ya;
  if (dicho) return { ...x, elegida: true, op: dicho === 'mismo' ? mismo : x.op };
  return { ...x, op: { o: 'duda', t: t.id, c: mismo }, opciones: [mismo, { ...x.op, ya: 'suma', k }], leidaComo: x.op.o };
}

// "Bruno llama a la imprenta", dicho en la reunión y otra vez en el reporte: el
// encargo ya está anotado y no se crea ni se pregunta de nuevo. Los que tienen
// fecha están en el plan y los reconoce el lector.
export function siYaEstaAnotado(x, { plan }) {
  const { o, q, v, r } = x.op;
  if (o !== 'pend' || !q) return x;
  const suyo = (y) => !y.fin && nor(y.n) === nor(q) && (v == null || y.v === v) && [].concat(r ?? []).every((n) => y.rs?.includes(n));
  return [...plan.p, ...(plan.notas ?? [])].some(suyo) ? { ...x, op: { o: 'sobre', igual: true, anotado: q } } : x;
}

// Uno parecido, "Revisar las encuestas rechazadas" y "Revisar las encuestas
// rechazadas de Lima": puede ser el mismo o ser otro, y se pregunta (R38, 25 dic).
const palabrasDeEncargo = (q) => new Set((nor(q).match(/[a-zñ]{4,}/g) ?? []).filter((w) => !VACIAS.has(w) && !formas(w).some((f) => f.t === 'i')).map(raizDe));
function sonParecidos(a, b) {
  const [x, y] = [palabrasDeEncargo(a), palabrasDeEncargo(b)];
  const iguales = [...x].filter((w) => y.has(w)).length;
  return iguales > 1 && iguales / Math.max(x.size, y.size) >= 2 / 3;
}
export function preguntarSiEsElMismo(x, { plan, anclas }) {
  const { o, q, r } = x.op;
  if (o !== 'pend' || !q) return x;
  const quienes = [].concat(r ?? []).filter(Boolean);
  const suyo = [...(plan.notas ?? []), ...plan.p].find((y) => !y.fin && (!quienes.length || !y.rs?.length || quienes.some((n) => y.rs.includes(n))) && sonParecidos(q, y.n));
  if (!suyo) return x;
  const mismo = { o: 'sobre', igual: true, anotado: suyo.n, ya: 'anotado' };
  const dicho = anclas.findLast((a) => a.i >= x.ini && a.i < x.fin && (a.ya === 'anotado' || a.ya === 'otro' || (a.k === 'solo' && a.o === 'sobre')));
  if (dicho) return { ...x, elegida: true, op: dicho.k === 'solo' ? { o: 'sobre' } : dicho.ya === 'otro' ? x.op : mismo };
  return { ...x, op: { o: 'duda', id: x.op.id, c: mismo }, opciones: [mismo, { ...x.op, ya: 'otro' }] };
}
