// La misma entrega cada semana ("Reporte de avance, semana 1", "…, semana 2")
// ocupa una fila, con sus fechas como puntos. La semana con atraso o con
// observaciones sale en su propia fila: no se esconde en la serie.
import { entregableCerrado, entregablePorDefinir, internoTerminado } from './domain.js';
import { cicloDe, entregableVencido } from './revision.js';

const ENTREGA = /^(.*\S),\s*(semana|entrega|quincena|mes)\s+(\d+)$/i;
const TANDA = 6;

export function parteDeSerie(nombre) {
  const m = ENTREGA.exec(String(nombre ?? '').trim());
  return m ? { base: m[1], unidad: m[2].toLowerCase(), n: Number(m[3]) } : null;
}

const pideAtencion = (e, hoy) => cicloDe(e).fase === 'comentarios' || (!entregableCerrado(e) && entregableVencido(e, hoy));

// 'entregado' | 'revision' | 'visto_bueno' | 'pendiente', para el punto.
export function puntoDe(entregable) {
  if (entregableCerrado(entregable) && !internoTerminado(entregable)) return 'entregado';
  const { fase } = cicloDe(entregable);
  return fase === 'listo' || fase === 'revision' ? 'revision' : fase === 'visto_bueno' ? 'visto_bueno' : 'pendiente';
}

// Filas de una lista de entregables ya ordenada:
//   { tipo: 'uno', entregable }
//   { tipo: 'serie', clave, base, unidad, entregables, total }
// `total` cuenta también las semanas que salieron aparte.
export function filasDeEntregables(entregables, hoy) {
  const series = new Map();
  for (const e of entregables) {
    const parte = entregablePorDefinir(e) ? null : parteDeSerie(e.nombre);
    if (!parte) continue;
    const clave = `${parte.base.toLocaleLowerCase('es')}|${parte.unidad}`;
    const serie = series.get(clave) ?? { tipo: 'serie', clave, base: parte.base, unidad: parte.unidad, entregables: [], total: 0 };
    serie.total += 1;
    if (!pideAtencion(e, hoy)) serie.entregables.push(e);
    series.set(clave, serie);
  }
  const deSerie = new Map([...series.values()].filter((s) => s.entregables.length > 1)
    .flatMap((s) => s.entregables.map((e) => [e.id, s])));
  const puestas = new Set();
  return entregables.flatMap((entregable) => {
    const serie = deSerie.get(entregable.id);
    if (!serie) return [{ tipo: 'uno', entregable }];
    if (puestas.has(serie)) return [];
    puestas.add(serie);
    return [serie];
  });
}

// El que la fila muestra: el elegido, o el que espera revisión, o el que sigue.
export function alFrente(serie, elegidoId) {
  const { entregables } = serie;
  return entregables.find((e) => e.id === elegidoId)
    ?? entregables.find((e) => puntoDe(e) === 'revision')
    ?? entregables.find((e) => !entregableCerrado(e))
    ?? entregables.at(-1);
}

// Con muchas fechas se ven las cercanas a la que está al frente.
export function puntosALaVista(serie, frente, todas = false) {
  const { entregables } = serie;
  if (todas || entregables.length <= TANDA) return entregables;
  const i = entregables.indexOf(frente);
  const desde = Math.max(0, Math.min(i - 1, entregables.length - TANDA));
  return entregables.slice(desde, desde + TANDA);
}

// Los avances van debajo de su producto final, aunque salgan de otra actividad.
// Recibe y devuelve las secciones de `entregablesPorPlan`; lo movido lleva su
// id en `avances`.
export function conSusAvances(secciones) {
  const todos = secciones.flatMap((s) => s.grupos.flatMap((g) => g.entregables));
  const ids = new Set(todos.map((e) => e.id));
  const avances = new Map();
  for (const e of todos) {
    if (!e.avanceDe || e.avanceDe === e.id || !ids.has(e.avanceDe)) continue;
    avances.set(e.avanceDe, [...(avances.get(e.avanceDe) ?? []), e]);
  }
  // Un avance que a su vez es producto de otro no se mueve: no hay dos niveles.
  for (const [formal, suyos] of avances) avances.set(formal, suyos.filter((e) => !avances.has(e.id)));
  const movidos = new Set([...avances.values()].flat().map((e) => e.id));
  if (!movidos.size) return { secciones, avances: movidos };
  return {
    avances: movidos,
    secciones: secciones.map((s) => ({
      ...s,
      grupos: s.grupos.map((g) => ({ ...g, entregables: g.entregables.filter((e) => !movidos.has(e.id)).flatMap((e) => [e, ...(avances.get(e.id) ?? [])]) }))
        .filter((g) => g.entregables.length),
    })).filter((s) => s.grupos.length),
  };
}

// Lo mismo para la lista de una persona: { clave, base, unidad, items } en el
// sitio del primero, y lo demás tal cual.
export function juntarSeries(items) {
  const claveDe = (x) => { const parte = x.tipo === 'producto' ? parteDeSerie(x.nombre) : null; return parte && `${x.proyectoId}|${parte.base.toLocaleLowerCase('es')}|${parte.unidad}`; };
  const series = new Map();
  for (const x of items) { const clave = claveDe(x); if (clave) series.set(clave, [...(series.get(clave) ?? []), x]); }
  return items.flatMap((x) => {
    const clave = claveDe(x);
    const suyos = series.get(clave);
    if (!clave || suyos.length < 2) return [x];
    if (suyos[0] !== x) return [];
    const { base, unidad } = parteDeSerie(x.nombre);
    return [{ clave: `serie:${clave}`, base, unidad, items: suyos }];
  });
}
