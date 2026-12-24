// La vista de árbol en grupos: lo que coincide en el tiempo va junto y los días
// sin actividades entre un grupo y otro se cuentan en vez de ocupar su alto.
import { addDays, diffDays } from './domain.js';
import { arbolDelProyecto } from './ramas.js';

export const DIAS_PARA_FRANJA = 3;

const porInicio = (a, b) => (a.inicio === b.inicio ? (a.fin < b.fin ? -1 : a.fin > b.fin ? 1 : 0) : a.inicio < b.inicio ? -1 : 1);

// Dos columnas parejas: cada rama va al lado más corto, contando sus filas.
function repartir(piezas, conMicros) {
  const alto = [0, 0];
  return piezas.map((pieza) => {
    const lado = alto[1] <= alto[0] ? 1 : 0;
    alto[lado] += 2 + (conMicros && pieza.estado !== 'hecha' ? (pieza.hojas?.length ?? 0) : 0);
    return { ...pieza, lado: lado ? 'derecha' : 'izquierda' };
  });
}

// Grupos del más reciente al más antiguo (el árbol crece hacia arriba). Cada uno
// trae los días vacíos que lo separan del anterior en el tiempo, si son tres o más.
export function arbolEnGrupos(data, proyectoId, { hoy, conMicros = true } = {}) {
  const arbol = arbolDelProyecto(data, proyectoId, { hoy, nombresMicros: true });
  if (!arbol || arbol.vacio) return arbol;
  const etapaDe = new Map((data.macros ?? []).map((m) => [m.id, m.etapaId ?? null]));
  const ordenar = (hojas) => [...(hojas ?? [])].sort(porInicio).reverse();
  const piezas = [
    ...arbol.ramas.map((r) => ({ ...r, hojas: ordenar(r.hojas) })),
    ...arbol.hojasDelTronco,
  ].sort(porInicio);
  if (!piezas.length) return { ...arbol, vacio: true };

  const grupos = [];
  for (const pieza of piezas) {
    const actual = grupos.at(-1);
    if (actual && pieza.inicio <= actual.hasta) {
      actual.piezas.push(pieza);
      if (pieza.fin > actual.hasta) actual.hasta = pieza.fin;
    } else grupos.push({ desde: pieza.inicio, hasta: pieza.fin, piezas: [pieza] });
  }

  // Cada fase se nombra una vez, donde empieza su primera macro.
  const pendientes = new Map((arbol.proyecto.etapas ?? []).map((e) => [e.id, e]));
  const conDatos = grupos.map((g, i) => {
    const anterior = grupos[i - 1];
    const dias = anterior ? diffDays(anterior.hasta, g.desde) - 1 : 0;
    const vacio = dias >= DIAS_PARA_FRANJA ? { dias, desde: addDays(anterior.hasta, 1), hasta: addDays(g.desde, -1) } : null;
    const fases = [];
    for (const p of g.piezas) {
      const fase = pendientes.get(etapaDe.get(p.id));
      if (fase && p.kind === 'macro') { fases.push(fase); pendientes.delete(fase.id); }
    }
    return {
      clave: g.piezas[0].id, desde: g.desde, hasta: g.hasta, fases, vacio,
      conHoy: hoy >= g.desde && hoy <= g.hasta,
      hoyAntes: Boolean(anterior) && hoy > anterior.hasta && hoy < g.desde,
      piezas: repartir(g.piezas, conMicros).reverse(),
    };
  });
  return { proyecto: arbol.proyecto, vacio: false, ramas: arbol.ramas, sueltas: arbol.hojasDelTronco, fases: arbol.tramos, final: arbol.proyecto.deadline ?? null, grupos: conDatos.reverse() };
}
