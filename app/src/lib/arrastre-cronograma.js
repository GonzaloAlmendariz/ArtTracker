// Las cuentas de arrastrar una barra del cronograma. La barra va con el puntero,
// píxel a píxel; las fechas se cuentan aparte, en días. Sin React.
import { addDays, diasLaborables, MAX_DIAS_MICRO } from './domain.js';

// Los días que se corre, según lo que avanzó el puntero sobre el cronograma. Una
// micro se alarga por días de trabajo: hasta el lunes, desde el viernes, es uno más.
export function diasDeArrastre(fila, modo, avance, diaW) {
  const dias = Math.round(avance / diaW) || 0;
  if (fila.kind !== 'micro' || modo !== 'der' || !dias) return dias;
  const dura = fila.dias ?? 1;
  const nueva = diasLaborables(fila.fecha, addDays(fila.fin, dias)).length;
  return Math.max(1, Math.min(MAX_DIAS_MICRO, nueva)) - dura;
}

// Cuánto se corre cada lado de la barra, en píxeles. No sale de las fechas que se
// ven ni se achica a menos de un día. `ini` y `fin`: sus columnas; `tope`: la
// última a la que puede llegar su final. La que ya empieza antes de esas fechas, o
// `sigue` después, puede salirse mientras quede un día a la vista.
export function correrBarra({ modo, avance, ini, fin, sigue = false, tope = null, totalDias, diaW }) {
  const entre = (minimo, maximo) => Math.max(minimo, Math.min(maximo, avance));
  const alInicio = -(ini < 0 ? fin : ini) * diaW;
  const alFinal = (totalDias - 1 - fin) * diaW;
  const ancho = (fin - ini) * diaW;
  if (modo === 'izq') return { izq: entre(alInicio, ancho), der: 0 };
  if (modo === 'der') return { izq: 0, der: entre(-ancho, tope === null ? alFinal : Math.min(alFinal, (tope - fin) * diaW)) };
  const los2 = entre(alInicio, sigue ? (totalDias - 1 - ini) * diaW : alFinal);
  return { izq: los2, der: los2 };
}

// Cerca de un borde el cronograma avanza solo, más rápido cuanto más cerca, en
// píxeles por segundo. Solo hacia donde va el gesto: una barra que ya estaba
// junto al borde no lo echa a andar al tocarla.
const ORILLA = 48;
const LENTO = 90;
const RAPIDO = 480;
export function velocidadDeBorde({ x, desde, izquierda, derecha }) {
  const orilla = Math.min(ORILLA, (derecha - izquierda) / 5);
  const hondo = (d) => LENTO + (RAPIDO - LENTO) * Math.min(1, d / orilla) ** 2;
  if (x > derecha - orilla && x > desde + 8) return hondo(x - (derecha - orilla));
  if (x < izquierda + orilla && x < desde - 8) return -hondo(izquierda + orilla - x);
  return 0;
}
