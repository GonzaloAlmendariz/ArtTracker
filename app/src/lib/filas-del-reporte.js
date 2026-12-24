// Las filas del reporte del día: qué respuesta muestra cada tarea y de dónde
// sale. Manda lo que la persona tocó; después su frase, lo que ya envió y, al
// final, lo que la app propone por lo registrado hoy.
import { nor } from './notas-plan/palabras.js';

const lista = (v) => (Array.isArray(v) ? v : []);

export const formVacio = (enviado = null) => ({
  frase: '', elegidos: {}, tareas: {}, general: enviado?.general ?? '',
  extras: lista(enviado?.extras).map((x, i) => ({ id: `x${i}`, proyectoId: x.proyectoId ?? '', nota: x.nota })),
});

// { avance, nota, nuevaFecha, origen, antes } de una tarea. `antes`: lo
// registrado, cuando la frase dice otra cosa. `nuevaFecha`: la de un evento que
// se reprogramó.
export function respuestaDe(tarea, { form, lectura, enviado }) {
  // Un evento ocurre, espera o pasa a otro día: "en avance" no le toca.
  const paraEvento = (r) => (tarea.evento && r?.avance === 'avance' ? { ...r, avance: /reprogram|posterg/i.test(r.nota ?? '') ? 'reprogramada' : null } : r);
  const propuesta = paraEvento(tarea.propuesta)?.avance ? tarea.propuesta : null;
  const mano = form.tareas[tarea.clave];
  if (mano) return { avance: mano.avance ?? null, nota: mano.nota ?? '', nuevaFecha: mano.nuevaFecha ?? null, origen: 'mano' };
  const previa = lista(enviado?.tareas).find((t) => t.clave === tarea.clave) ?? null;
  const dicha = paraEvento(lectura.respuestas.get(tarea.clave));
  if (dicha) {
    const avance = dicha.avance ?? previa?.avance ?? propuesta?.avance ?? null;
    return { avance, nota: dicha.nota, origen: 'frase', ...(propuesta && propuesta.avance !== avance ? { antes: propuesta.porque } : {}) };
  }
  if (previa) return { avance: previa.avance, nota: previa.nota ?? '', nuevaFecha: previa.nuevaFecha ?? null, origen: 'enviado' };
  if (propuesta) return { avance: propuesta.avance, nota: propuesta.nota ?? '', origen: 'propuesta', porque: propuesta.porque };
  return { avance: null, nota: '', origen: null };
}

// Los proyectos con sus filas: primero lo que nombra la frase, luego lo que ya
// tiene respuesta y al final lo que falta. `tocado`: la frase habla de él.
export function gruposDelReporte(reporte, form, lectura) {
  const nombradas = [...lectura.respuestas.keys()];
  const grupos = new Map();
  for (const tarea of lista(reporte.tareas)) {
    if (tarea.igualA) continue;
    const id = tarea.proyectoId ?? '';
    if (!grupos.has(id)) grupos.set(id, []);
    grupos.get(id).push({ tarea, respuesta: respuestaDe(tarea, { form, lectura, enviado: reporte.enviado }) });
  }
  // Elegir una respuesta a mano no cambia la fila de lugar.
  const lugar = ({ tarea }) => {
    const dicha = nombradas.indexOf(tarea.clave);
    if (dicha >= 0) return dicha - nombradas.length;
    return lista(reporte.enviado?.tareas).some((t) => t.clave === tarea.clave) || tarea.propuesta ? 1 : 2;
  };
  return [...grupos].map(([proyectoId, filas]) => {
    const orden = [...filas].sort((a, b) => lugar(a) - lugar(b));
    return { proyectoId, filas: orden, tocado: orden.some((f) => lugar(f) < 0), lugar: Math.min(...orden.map(lugar)) };
  }).sort((a, b) => a.lugar - b.lugar || Number(a.proyectoId === '') - Number(b.proyectoId === ''));
}

// Lo que se envía: todo lo que está a la vista con una respuesta.
export function envioDelReporte(reporte, form, lectura) {
  const tareas = gruposDelReporte(reporte, form, lectura).flatMap((g) => g.filas)
    .filter((f) => f.respuesta.avance)
    .map(({ tarea, respuesta }) => ({ clave: tarea.clave, avance: respuesta.avance, nota: respuesta.nota.trim(), ...(respuesta.avance === 'reprogramada' && respuesta.nuevaFecha ? { nuevaFecha: respuesta.nuevaFecha } : {}) }));
  const extras = [...form.extras, ...lectura.extras].map((x) => ({ proyectoId: x.proyectoId || null, nota: x.nota.trim() })).filter((x) => x.nota);
  const sinLugar = lectura.dudas.map((d) => d.texto.trim());
  const general = [form.general.trim(), ...lectura.notas, ...sinLugar].filter(Boolean).map((t) => t.replace(/[.\s]+$/, '')).join('. ');
  return { tareas, extras, general };
}

// Las actividades del plan que no están en su hoja, para reconocer a qué se apoyó.
export function otrasActividades(data, reporte) {
  const suyas = new Set(lista(reporte.tareas).map((t) => t.clave));
  const proyectos = new Set(lista(reporte.proyectos).map((p) => p.id));
  return [['macro', data?.macros], ['micro', data?.micros]].flatMap(([tipo, items]) => lista(items)
    .filter((a) => proyectos.has(a.proyectoId) && a.estado !== 'hecha' && !suyas.has(`${tipo}:${a.id}`))
    .map((a) => ({ titulo: a.nombre, proyectoId: a.proyectoId, responsableIds: lista(a.responsableIds).length ? a.responsableIds : [a.responsableId].filter(Boolean) })));
}

// "Piloto de campo: apoyo a Hugo" se lee en dos renglones.
export function partesDelExtra(nota) {
  const m = String(nota ?? '').match(/^([^:]{3,120}): (apoyo a .+)$/is);
  return m ? { titulo: m[1], detalle: m[2].charAt(0).toUpperCase() + m[2].slice(1) } : { titulo: String(nota ?? ''), detalle: '' };
}

// Quita un pedazo de la frase, con la coma o el punto que lo seguía.
export function sinPedazo(texto, { ini, fin }) {
  const antes = texto.slice(0, ini).replace(/(?:[\s,]|\s(?:y|e|pero))+$/iu, '');
  const despues = texto.slice(fin).replace(/^[\s,.;]+/, '');
  if (!antes || !despues) return antes || despues;
  return `${antes}${/[.;]$/.test(antes) ? ' ' : '. '}${despues.charAt(0).toUpperCase()}${despues.slice(1)}`;
}

// ── Lo que recibe coordinación ──────────────────────────────────────────────
export const GRUPOS_RECIBIDOS = Object.freeze([
  { avance: 'trabada', titulo: 'En espera', tono: 'warn' },
  { avance: 'reprogramada', titulo: 'Reprogramadas', tono: 'warn' },
  { avance: 'terminada', titulo: 'Completadas' },
  { avance: 'avance', titulo: 'En avance' },
  { avance: 'nada', titulo: 'Sin avance' },
]);

// Lo reportado, por estado. Un acuerdo que repite una tarea del plan va una vez.
export function reporteRecibido(reporte) {
  const vistas = [];
  for (const t of lista(reporte?.tareas)) {
    const repetida = vistas.find((v) => v.avance === t.avance && v.proyectoId === t.proyectoId && (nor(t.titulo).includes(nor(v.titulo)) || nor(v.titulo).includes(nor(t.titulo))));
    if (!repetida) vistas.push(t);
    else if (repetida.tipo === 'compromiso') vistas.splice(vistas.indexOf(repetida), 1, t);
  }
  return GRUPOS_RECIBIDOS.map((g) => ({ ...g, tareas: vistas.filter((t) => t.avance === g.avance) })).filter((g) => g.tareas.length);
}

// Los reportes del último día en que llegó alguno, hasta tres días atrás.
export function ultimosReportes(data, hoy, desde) {
  const recientes = lista(data?.reportesDia).filter((r) => r.fecha >= desde && r.fecha <= hoy);
  const fecha = recientes.reduce((m, r) => (r.fecha > m ? r.fecha : m), '');
  const personas = new Map(lista(data?.responsables).map((p) => [p.id, p]));
  return { fecha, reportes: recientes.filter((r) => r.fecha === fecha && personas.has(r.responsableId))
    .map((reporte) => ({ reporte, persona: personas.get(reporte.responsableId) }))
    .sort((a, b) => a.persona.nombre.localeCompare(b.persona.nombre, 'es')) };
}
