// Un día como número (días desde el 1 de enero de 1970): sumar, restar y
// comparar fechas del plan sin husos horarios.
const DIA = 864e5;
export const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];
export const DOW = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
const DC = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

export const deIso = (iso) => {
  const [a, m, d] = iso.split('-').map(Number);
  return Date.UTC(a, m - 1, d) / DIA;
};
export const aIso = (n) => new Date(n * DIA).toISOString().slice(0, 10);
export const deFecha = (anio, mes, d) => Date.UTC(anio, mes, d) / DIA;
export const dia = (n) => new Date(n * DIA);
export const dow = (n) => dia(n).getUTCDay();
export const corta = (n) => `${dia(n).getUTCDate()} ${MES[dia(n).getUTCMonth()]}`;
export const conDia = (n) => `${DC[dow(n)]} ${corta(n)}`;
export const enDias = (k) => `${Math.abs(k)} ${Math.abs(k) === 1 ? 'día' : 'días'}`;

// Un paso toma de 1 a 4 días de lunes a viernes, y un feriado en medio cuenta
// como uno de ellos (rangoMicro).
export const diasDeSemana = (a, b) => {
  let k = 0;
  for (let x = a; x <= b; x += 1) if (![0, 6].includes(dow(x))) k += 1;
  return k;
};
// Desde cuándo va un paso de `dias` para terminar el día `fin`. Si empezaría en
// feriado, empieza antes y toma un día más.
export function pasoHasta(fin, dias, esHabil) {
  const desde = (n) => {
    let x = fin;
    for (let k = 1; k < n;) { x -= 1; if (![0, 6].includes(dow(x))) k += 1; }
    return x;
  };
  for (let n = dias; n <= 4; n += 1) if (esHabil(desde(n))) return { a: desde(n), dias: n };
  return { a: desde(dias), dias };
}

// Hasta cuándo va un paso de `dias` que empieza el día `inicio`: si terminaría
// en feriado, toma un día más.
export function pasoDesde(inicio, dias, esHabil) {
  const hasta = (n) => {
    let x = inicio;
    for (let k = 1; k < n;) { x += 1; if (![0, 6].includes(dow(x))) k += 1; }
    return x;
  };
  for (let n = dias; n <= 4; n += 1) if (esHabil(hasta(n))) return hasta(n);
  return hasta(dias);
}

// Días hábiles según el calendario del equipo (fines de semana y feriados).
export function crearCalendario(esHabil) {
  const habil = (n) => esHabil(n);
  const sig = (n) => {
    let x = n;
    while (!habil(x)) x += 1;
    return x;
  };
  const ant = (n) => {
    let x = n;
    while (!habil(x)) x -= 1;
    return x;
  };
  const mas = (n, k) => {
    const paso = Math.sign(k);
    let x = n;
    for (let i = Math.abs(k); i > 0;) {
      x += paso;
      if (habil(x)) i -= 1;
    }
    return x;
  };
  const dif = (a, b) => {
    const paso = Math.sign(b - a);
    let k = 0;
    for (let x = a; x !== b;) {
      x += paso;
      if (habil(x)) k += paso;
    }
    return k;
  };
  return { habil, sig, ant, mas, dif };
}
