import { addDays, diffDays } from './domain.js';

const compararSegmentos = (a, b) =>
  Number(b.continuaAntes) - Number(a.continuaAntes)
  || a.columnaInicio - b.columnaInicio
  || b.dias - a.dias
  || String(a.evento.titulo ?? '').localeCompare(String(b.evento.titulo ?? ''), 'es')
  || String(a.evento.id).localeCompare(String(b.evento.id));

/**
 * Proyecta eventos sobre las seis semanas de la vista mensual.
 * Un intervalo produce un único segmento por semana, no una copia por día.
 */
export function construirLayoutMes(eventos, dias, { maxCarriles = 3 } = {}) {
  if (!Array.isArray(dias) || dias.length === 0 || dias.length % 7 !== 0) {
    return { segmentos: [], ocultos: [], carriles: 0 };
  }

  const segmentos = [];
  const ocultosPorDia = new Map();
  const carrilAnterior = new Map();

  for (let semana = 0; semana < dias.length / 7; semana += 1) {
    const inicioSemana = dias[semana * 7];
    const finSemana = dias[semana * 7 + 6];
    const finPorCarril = [];

    const candidatos = eventos
      .filter((evento) => evento.fechaFin >= inicioSemana && evento.fechaInicio <= finSemana)
      .map((evento) => {
        const inicio = evento.fechaInicio > inicioSemana ? evento.fechaInicio : inicioSemana;
        const fin = evento.fechaFin < finSemana ? evento.fechaFin : finSemana;
        const columnaInicio = diffDays(inicioSemana, inicio) + 1;
        const columnaFin = diffDays(inicioSemana, fin) + 1;
        return {
          evento,
          semana,
          inicio,
          fin,
          columnaInicio,
          columnaFin,
          dias: columnaFin - columnaInicio + 1,
          continuaAntes: evento.fechaInicio < inicioSemana,
          continuaDespues: evento.fechaFin > finSemana,
        };
      })
      .sort(compararSegmentos);

    for (const segmento of candidatos) {
      const preferido = carrilAnterior.get(segmento.evento.id);
      let carril = Number.isInteger(preferido) && (finPorCarril[preferido] ?? 0) < segmento.columnaInicio
        ? preferido
        : finPorCarril.findIndex((fin) => fin < segmento.columnaInicio);

      if (carril < 0) carril = finPorCarril.length;
      finPorCarril[carril] = segmento.columnaFin;

      if (segmento.continuaDespues) carrilAnterior.set(segmento.evento.id, carril);
      else carrilAnterior.delete(segmento.evento.id);

      const proyectado = { ...segmento, carril };
      if (carril < maxCarriles) {
        segmentos.push(proyectado);
      } else {
        for (let columna = segmento.columnaInicio; columna <= segmento.columnaFin; columna += 1) {
          const fecha = addDays(inicioSemana, columna - 1);
          ocultosPorDia.set(fecha, (ocultosPorDia.get(fecha) ?? 0) + 1);
        }
      }
    }
  }

  return {
    segmentos,
    carriles: segmentos.reduce((maximo, item) => Math.max(maximo, item.carril + 1), 0),
    ocultos: dias
      .map((fecha, indice) => ({
        fecha,
        semana: Math.floor(indice / 7),
        columna: (indice % 7) + 1,
        cantidad: ocultosPorDia.get(fecha) ?? 0,
      }))
      .filter((item) => item.cantidad > 0),
  };
}

// Cuántos carriles de eventos caben en una fila del mes sin que el «+N más»
// tape a ninguno. La fila tiene que alojar el número del día, los carriles y,
// debajo, el botón de los que no entran: si se reserva menos, el botón queda
// encima de un evento. Siempre cabe al menos uno; nunca más del máximo.
export function carrilesQueCaben({ altoFila, altoCabecera, altoCarril, altoMas, maximo = 3 }) {
  if (![altoFila, altoCabecera, altoCarril, altoMas].every((valor) => Number.isFinite(valor) && valor >= 0) || altoCarril <= 0) {
    return maximo;
  }
  const caben = Math.floor((altoFila - altoCabecera - altoMas) / altoCarril);
  return Math.max(1, Math.min(maximo, caben));
}

// Alto de cada semana del mes cuando la ventana es baja (1180×720): con filas
// iguales cabía un solo carril y, bajo una barra de varios días, la celda solo
// decía «+N más» aunque la semana anterior estuviera vacía. Si con filas
// iguales caben menos de dos carriles, las semanas con más eventos reciben más
// alto (peso 2 + carriles que piden, hasta 3) y las vacías se encogen.
// Devuelve { pesos, carriles }: un peso fr y los carriles visibles por semana.
export function altosDeSemanasMes({ demanda, altoTotal, altoCabecera, altoCarril, altoMas, altoMinimo = 0, maximo = 3 }) {
  const semanas = demanda.length;
  if (!semanas) return { pesos: [], carriles: [] };
  const iguales = carrilesQueCaben({ altoFila: altoTotal / semanas, altoCabecera, altoCarril, altoMas, maximo });
  const necesita = demanda.some((d) => d > iguales);
  if (iguales >= 2 || !necesita) {
    return { pesos: demanda.map(() => 1), carriles: demanda.map(() => iguales) };
  }
  const pesos = demanda.map((d) => 2 + Math.min(Math.max(d, 0), maximo));
  const suma = pesos.reduce((a, b) => a + b, 0);
  // Una fila nunca baja de su mínimo (el del tema y, si tiene eventos, la
  // cabecera más un carril); lo que falte se descuenta del resto.
  const minimoBase = Number.isFinite(altoMinimo) ? altoMinimo : 0;
  const minimos = demanda.map((d) => Math.max(minimoBase, d > 0 ? altoCabecera + altoCarril : 0));
  let altos = pesos.map((peso) => (altoTotal * peso) / suma);
  const bajos = altos.map((alto, i) => alto < minimos[i]);
  if (bajos.some(Boolean)) {
    const reservado = minimos.reduce((a, minimo, i) => (bajos[i] ? a + minimo : a), 0);
    const sumaResto = pesos.reduce((a, peso, i) => (bajos[i] ? a : a + peso), 0);
    altos = pesos.map((peso, i) => (bajos[i] ? minimos[i] : ((altoTotal - reservado) * peso) / sumaResto));
  }
  const carriles = altos.map((alto, i) => {
    const caben = carrilesQueCaben({ altoFila: alto, altoCabecera, altoCarril, altoMas, maximo });
    // Si la semana pide justo lo que cabe sin el «+N más», gana un carril.
    const sinMas = carrilesQueCaben({ altoFila: alto, altoCabecera, altoCarril, altoMas: 0, maximo });
    return demanda[i] <= sinMas ? Math.max(caben, Math.min(demanda[i], sinMas)) : caben;
  });
  return { pesos: altos.map((alto) => Math.round(alto * 100) / 100), carriles };
}
