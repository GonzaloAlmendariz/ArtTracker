// De qué proyecto es una frase que no lo dice (D3, 25 dic): se compara con las
// palabras de cada plan. Pesa más la palabra que está en pocos proyectos, y suma
// que la persona nombrada trabaje ahí. Da un orden y, solo si el primero saca
// clara ventaja, el más probable; siempre se pregunta.
import { raizDe, VACIAS } from './notas-plan/actividades.js';
import { nor } from './notas-plan/palabras.js';
import { formas } from './notas-plan/verbos.js';

const VENTAJA = 1.6;
const MINIMO = 1;
const palabras = (t) => (nor(String(t ?? '')).match(/[a-zñ]{4,}/g) ?? []).filter((w) => !VACIAS.has(w)).map(raizDe);

function delPlan({ base }) {
  const abiertas = new Set([...base.t, ...base.p].filter((t) => !t.hecho && !t.fin).flatMap((t) => palabras(t.n)));
  const resto = new Set([base.n, base.cliente, ...base.t.map((t) => t.n), ...(base.ent ?? []).map((e) => e.n), ...base.e.flatMap((e) => [e.n, e.de]), ...(base.notas ?? []).map((n) => n.n)].flatMap(palabras));
  const gente = new Set(base.t.filter((t) => !t.hecho).flatMap((t) => t.rs));
  return { abiertas, resto, gente };
}

// { orden: [id], probable: id | null }
export function proyectosProbables(frase, taller) {
  const planes = taller.proyectos.map(({ id }) => ({ id, obra: taller.de(id) })).filter((p) => p.obra).map((p) => ({ ...p, ...delPlan(p.obra) }));
  const dichas = [...new Set((nor(frase).match(/[a-zñ]{4,}/g) ?? []).filter((w) => !VACIAS.has(w) && !formas(w).length).map(raizDe))];
  const peso = (w) => { const en = planes.filter((p) => p.abiertas.has(w) || p.resto.has(w)).length; return en ? Math.log(1 + planes.length / en) : 0; };
  const personas = new Set(planes.flatMap(({ obra }) => obra.lector.piezas(obra.base, frase, obra.base).filter((x) => x.k === 'per').map((x) => x.v)));
  const puntos = planes.map((p, lugar) => ({
    id: p.id, lugar,
    n: dichas.reduce((s, w) => s + (p.abiertas.has(w) ? peso(w) : p.resto.has(w) ? peso(w) * 0.6 : 0), 0)
      + [...personas].filter((n) => p.gente.has(n)).length * 0.5,
  })).sort((a, b) => b.n - a.n || a.lugar - b.lugar);
  const [a, b] = puntos;
  return { orden: puntos.map((p) => p.id), probable: a && a.n >= MINIMO && a.n >= (b?.n ?? 0) * VENTAJA ? a.id : null };
}
