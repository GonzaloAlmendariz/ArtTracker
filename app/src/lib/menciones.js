// Colaboración en contexto (U11): las notas de la bitácora que mencionan una
// macro, una micro o un entregable (referencias `#` del editor) se leen en el
// detalle de esa pieza, sin ir a buscarlas. Se muestra la línea que la nombra,
// en texto legible, con su fecha y autor; la más reciente primero.
import { expandirSecciones, fragmentosInline } from './bitacora-format.js';
import { esLineaDeDecision } from './decisiones.js';

const PIEZAS_AL_FINAL = /(?:\s*@\[[^\]\n]*\]\((?:macro|micro|entregable):[^)\n]*\))+\s*$/;
const LIMPIAR_LINEA = /^\s*(?:[-*]\s+(?:\[[ xX]\]\s+)?|\d+\.\s+|#{1,3}\s+)/;

function textoLegible(linea) {
  return fragmentosInline(linea.replace(LIMPIAR_LINEA, ''))
    .map((fragmento) => (fragmento.tipo === 'referencia' && fragmento.clase === 'persona' ? `@${fragmento.texto}` : fragmento.texto))
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
}

export function mencionesDe(data, { clase, id }) {
  if (!clase || !id) return [];
  const menciones = [];
  for (const entrada of data?.bitacora ?? []) {
    if (!entrada?.texto) continue;
    const crudo = String(entrada.texto).replace(/\r\n?/g, '\n');
    // Los ítems bajo «### Decisiones» se leen como «Decisión:» (misma línea a
    // misma línea): así una viñeta de esa sección también cuenta como decisión.
    const lineas = expandirSecciones(crudo).split('\n');
    for (const linea of lineas) {
      const nombra = fragmentosInline(linea)
        .some((fragmento) => fragmento.tipo === 'referencia' && fragmento.clase === clase && fragmento.valor === id);
      if (!nombra) continue;
      const autor = (data?.responsables ?? []).find((persona) => persona.id === entrada.autorId) ?? null;
      menciones.push({
        entradaId: entrada.id,
        fecha: entrada.fecha,
        autor: autor?.nombre ?? null,
        texto: textoLegible(esLineaDeDecision(linea) || entrada.tipo === 'decision'
          // En una decisión, la etiqueta y las piezas ligadas al final ya se
          // ven (el chip «Decisión» y la pieza que se está mirando).
          ? linea.replace(/^(\s*(?:[-*]\s+|\d+[.)]\s+)?)(?:\*\*Decisi[oó]n:\*\*|Decisi[oó]n:)\s*/, '$1').replace(PIEZAS_AL_FINAL, '')
          : linea),
        // L8: una decisión que nombra la pieza es lo que la cambia; va primero.
        esDecision: entrada.tipo === 'decision' || esLineaDeDecision(linea),
      });
    }
  }
  return menciones.sort((a, b) => Number(b.esDecision) - Number(a.esDecision)
    || String(b.fecha).localeCompare(String(a.fecha)));
}
