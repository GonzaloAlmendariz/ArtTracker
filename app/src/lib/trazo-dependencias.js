// Trazo de las flechas de dependencia del cronograma, al estilo de los
// planificadores profesionales: nace bajo el final de la predecesora (así no
// toca el nombre que va a su costado), baja hasta la fila de la sucesora y
// entra por su izquierda con un tramo horizontal. Si la sucesora empieza antes
// (conflicto), el trazo rodea por el borde entre filas en lugar de cruzar las
// barras. Las esquinas van redondeadas.

export const RETRANQUEO = 8; // cuánto antes del final de la barra nace la flecha
export const SALIDA = 12; // tramo horizontal desde el fin, cuando van en la misma fila
export const ENTRADA = 14; // tramo horizontal que llega a la sucesora (incluye la punta)
export const ENTRADA_MINIMA = 9; // tramo más corto que aún deja ver la punta
const RESPIRO = 3; // separación entre la flecha y las barras

// o = { izq, der, y, arriba, abajo, alto, bajo }: barra de origen (bordes de la
// barra y de su fila). d = lo mismo para la sucesora.
export function puntosDependencia(o, d) {
  const llegada = [d.izq - RESPIRO, d.y];
  if (Math.abs(o.y - d.y) < 1) {
    const salida = [o.der + RESPIRO, o.y];
    if (llegada[0] - salida[0] >= SALIDA) return [salida, llegada];
    // Misma fila y hacia atrás: rodea por debajo de la fila.
    return [salida, [salida[0] + SALIDA, o.y], [salida[0] + SALIDA, o.bajo],
      [llegada[0] - ENTRADA, o.bajo], [llegada[0] - ENTRADA, d.y], llegada];
  }
  const baja = d.y > o.y;
  const x = Math.max(o.izq + (o.der - o.izq) / 2, o.der - RETRANQUEO);
  const nace = [x, baja ? o.abajo + RESPIRO : o.arriba - RESPIRO];
  if (llegada[0] - ENTRADA >= x) {
    // Hacia adelante: baja (o sube) desde la barra y corre por la fila de la sucesora.
    return [nace, [x, d.y], llegada];
  }
  // Sucesora pegada a la predecesora (una micro al día siguiente de otra): la
  // flecha nace más atrás bajo la misma barra y entra con un tramo corto, en
  // forma de L limpia, en vez de rodear por el borde entre filas (18 dic).
  const xCorto = Math.max(o.izq + 2, Math.min(x, llegada[0] - ENTRADA));
  if (d.izq >= o.der - 1 && llegada[0] - xCorto >= ENTRADA_MINIMA) {
    return [[xCorto, nace[1]], [xCorto, d.y], llegada];
  }
  // Hacia atrás: el tramo horizontal va por el borde entre filas, junto a la sucesora.
  const yBorde = baja ? d.alto : d.bajo;
  return [nace, [x, yBorde], [llegada[0] - ENTRADA, yBorde], [llegada[0] - ENTRADA, d.y], llegada];
}

// Convierte una poligonal en un trazo SVG con esquinas redondeadas.
export function trazoRedondeado(puntos, radio = 7) {
  const limpios = puntos.filter((p, i) => i === 0 || p[0] !== puntos[i - 1][0] || p[1] !== puntos[i - 1][1]);
  if (limpios.length < 2) return '';
  const r2 = (n) => Math.round(n * 2) / 2;
  let d = `M ${r2(limpios[0][0])} ${r2(limpios[0][1])}`;
  for (let i = 1; i < limpios.length - 1; i += 1) {
    const [ax, ay] = limpios[i - 1];
    const [bx, by] = limpios[i];
    const [cx, cy] = limpios[i + 1];
    const largoAntes = Math.hypot(bx - ax, by - ay);
    const largoDespues = Math.hypot(cx - bx, cy - by);
    const r = Math.min(radio, largoAntes / 2, largoDespues / 2);
    const entrada = [bx - ((bx - ax) / largoAntes) * r, by - ((by - ay) / largoAntes) * r];
    const salida = [bx + ((cx - bx) / largoDespues) * r, by + ((cy - by) / largoDespues) * r];
    d += ` L ${r2(entrada[0])} ${r2(entrada[1])} Q ${r2(bx)} ${r2(by)} ${r2(salida[0])} ${r2(salida[1])}`;
  }
  const ultimo = limpios.at(-1);
  return `${d} L ${r2(ultimo[0])} ${r2(ultimo[1])}`;
}
