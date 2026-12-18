// Periodos y fechas para tener presentes (dueño, 18 dic 2026): «del 21 de
// diciembre al 10 de enero es el periodo de baja carga; el 11 volvemos».
// Se marcan una vez y se ven, con un sombreado tenue, en el Calendario, el
// Cronograma y las Ramas. Un periodo de un solo día es una fecha marcada.
// No cambian días laborables ni plazos: para eso están los feriados.
// Contrato puro, sin React.

const DIA = /^\d{4}-\d{2}-\d{2}$/;

export function normalizarPeriodo(p) {
  if (!p || typeof p !== 'object' || !DIA.test(p.inicio ?? '')) return null;
  const fin = DIA.test(p.fin ?? '') && p.fin >= p.inicio ? p.fin : p.inicio;
  const nombre = String(p.nombre ?? '').trim();
  if (!nombre) return null;
  return { ...p, id: String(p.id ?? `periodo-${p.inicio}`), nombre, inicio: p.inicio, fin, nota: String(p.nota ?? '').trim() };
}

export function periodosDe(data) {
  return (Array.isArray(data?.periodos) ? data.periodos : [])
    .map(normalizarPeriodo)
    .filter(Boolean)
    .sort((a, b) => (a.inicio === b.inicio ? (a.fin < b.fin ? 1 : -1) : (a.inicio < b.inicio ? -1 : 1)));
}

export const esFechaMarcada = (p) => p.inicio === p.fin;

// Periodos que tocan [desde, hasta] (inclusive).
export function periodosEnRango(data, desde, hasta) {
  return periodosDe(data).filter((p) => p.inicio <= hasta && p.fin >= desde);
}

// Periodos que incluyen `fecha`, los más cortos primero (una fecha marcada
// dentro de un periodo largo se lee antes).
export function periodosDelDia(data, fecha) {
  return periodosDe(data)
    .filter((p) => p.inicio <= fecha && p.fin >= fecha)
    .sort((a, b) => (a.fin < b.fin ? -1 : 1));
}

// Índice por día para pintar una cuadrícula sin recorrer la lista por celda.
export function mapaDePeriodos(data, dias) {
  const lista = periodosDe(data);
  const mapa = new Map();
  for (const fecha of dias) {
    const del = lista.filter((p) => p.inicio <= fecha && p.fin >= fecha);
    if (del.length) mapa.set(fecha, del);
  }
  return mapa;
}

export function textoDePeriodo(p, fmt) {
  return esFechaMarcada(p) ? fmt(p.inicio) : `${fmt(p.inicio)} al ${fmt(p.fin)}`;
}
