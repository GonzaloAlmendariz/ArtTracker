// Una frase escrita en la ficha de una persona: "Hugo toma el diseño de
// instrumento". En Notas primero se elige el proyecto; aquí el proyecto sale de
// la actividad que nombra la frase. Si puede ser de varios, se devuelven todos y
// quien escribe elige.
import { rangoMicro, responsablesDeActividad } from './domain.js';
import { fijasDe, leerDocumento } from './notas-plan/documento.js';
import { pedidosDeNota } from './notas-plan/guardar.js';
import { leerNota } from './notas-plan/nota.js';
import { nor } from './notas-plan/palabras.js';

const lista = (v) => (Array.isArray(v) ? v : []);
// Lo que se dijo sin que cambie nada en el plan.
const SIN_CAMBIO = new Set(['nombrada', 'quizas', 'sin_cambios', 'decision']);
const actividadDe = (data, kind, id) => lista(kind === 'macro' ? data.macros : data.micros).find((x) => x.id === id) ?? null;
const abierta = (x, pid) => x?.proyectoId === pid && x.estado !== 'hecha';
const esSuya = (data, kind, id, personaId) => responsablesDeActividad(actividadDe(data, kind, id) ?? {}).includes(personaId);

// Los proyectos donde se busca: primero aquellos en los que la persona tiene
// algo por hacer.
export function proyectosDePersona(data, taller, personaId) {
  const suyos = new Set([...lista(data.macros), ...lista(data.micros)]
    .filter((x) => x.estado !== 'hecha' && responsablesDeActividad(x).includes(personaId)).map((x) => x.proyectoId));
  const ids = taller.proyectos.map((p) => p.id);
  return { suyos: ids.filter((id) => suyos.has(id)), otros: ids.filter((id) => !suyos.has(id)) };
}

// La frase leída en un proyecto: { pid, nota, dudas, pedidos, fuera, error,
// datos, notas, cambios }. `cambios`: los que mueven el plan de ese proyecto.
export function leerEnProyecto({ data, taller, doc, pid, hoy, anclas = [] }) {
  const documento = leerDocumento(doc);
  const nota = leerNota(taller, documento.texto, { base: pid, anclas, fijas: fijasDe(documento) });
  const r = pedidosDeNota({ data, taller, doc, documento, nota, hoy });
  const cambios = r.pedidos.filter((p) => p.op === 'nota.anotar_plan').flatMap((p) => p.args.plan)
    .filter((c) => !SIN_CAMBIO.has(c.que));
  return { pid, nota, dudas: nota.lecturas.filter((x) => x.op.o === 'duda'), pedidos: r.pedidos, fuera: r.fuera, error: r.error ?? null, datos: r.datos, notas: r.notas, cambios };
}

// Cuánto habla la frase de este proyecto y de esta persona: 4, cambia algo que
// tiene; 3, algo que recibe; 2, puede ser algo suyo, por confirmar; 1, cambia
// algo de otra persona; 0, nada.
function peso(data, taller, leida, personaId) {
  const directos = leida.cambios.filter((c) => c.kind && !c.arrastre && abierta(actividadDe(data, c.kind, c.id), leida.pid));
  if (directos.some((c) => esSuya(data, c.kind, c.id, personaId))) return 4;
  if (directos.some((c) => esSuya(leida.datos, c.kind, c.id, personaId))) return 3;
  const porId = new Map(taller.de(leida.pid).base.t.map((t) => [t.id, t]));
  const dudosas = leida.dudas.filter((x) => x.pid === leida.pid).flatMap((x) => lista(x.opciones)).map((o) => porId.get(o.t)).filter(Boolean);
  if (dudosas.some((t) => esSuya(data, t.kind, t.ref, personaId))) return 2;
  return directos.length || dudosas.length ? 1 : 0;
}

// Si la frase dice el nombre completo de una actividad que cambia.
const nombraEntera = (data, { cambios, nota, pid }) => cambios.some((c) => {
  const x = c.kind && !c.arrastre && actividadDe(data, c.kind, c.id);
  return abierta(x, pid) && nor(nota.texto).includes(nor(x.nombre));
});

// Los proyectos de los que puede hablar la frase. Uno: es ese. Varios: se
// pregunta. Ninguno: no nombra una actividad.
export function proyectosDeFrase({ data, taller, doc, personaId, hoy }) {
  if (!leerDocumento(doc).texto.trim()) return [];
  const { suyos, otros } = proyectosDePersona(data, taller, personaId);
  const pesar = (ids) => ids.map((pid) => leerEnProyecto({ data, taller, doc, pid, hoy })).map((leida) => ({ leida, vale: peso(data, taller, leida, personaId) }));
  let vistos = pesar(suyos);
  // Lo de otra persona solo se mira si no habla de lo que esta tiene.
  if (!vistos.some((x) => x.vale === 4)) vistos = [...vistos, ...pesar(otros)];
  const tope = Math.max(0, ...vistos.map((x) => x.vale));
  if (!tope) return [];
  const mejores = vistos.filter((x) => x.vale === tope).map((x) => x.leida);
  const enteras = mejores.filter((x) => nombraEntera(data, x));
  return (enteras.length ? enteras : mejores).map((x) => x.pid);
}

// Lo que se dibuja mientras se escribe: { datos, previa }. Si pasa a otra
// persona una sola actividad, su barra se ve punteada en manos de quien la toma.
export function vistaDeFrase(data, leida, personaId) {
  if (!leida?.cambios.length) return null;
  const pasan = leida.cambios.filter((c) => c.que === 'responsable' && esSuya(data, c.kind, c.id, personaId) && !esSuya(leida.datos, c.kind, c.id, personaId));
  const [c] = pasan;
  if (pasan.length !== 1 || leida.cambios.some((x) => x !== c && x.id !== c.id)) return { datos: leida.datos, previa: null };
  const x = actividadDe(leida.datos, c.kind, c.id);
  const persona = lista(data.responsables).find((r) => r.id === responsablesDeActividad(x)[0]);
  const proyecto = lista(data.proyectos).find((p) => p.id === x.proyectoId);
  const { inicio, fin } = c.kind === 'macro' ? x : rangoMicro(x);
  return { datos: data, previa: { actividad: { kind: c.kind, id: x.id, nombre: x.nombre, inicio, fin, proyecto }, persona } };
}
