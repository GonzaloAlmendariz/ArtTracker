import { addDays, diffDays } from './domain.js';

const compararSegmentos = (a, b) =>
  Number(b.continuaAntes) - Number(a.continuaAntes)
  || a.columnaInicio - b.columnaInicio
  || b.dias - a.dias
  || String(a.evento.horaInicio ?? '').localeCompare(String(b.evento.horaInicio ?? ''))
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

// Alto de cada semana del mes según lo que tiene. Con filas iguales, tres
// semanas ya pasadas y vacías se llevaban media pantalla y la semana en curso
// decía «+6 más» (22 dic). Ahora ninguna baja de lo que necesita mientras
// alcance: el espacio sobrante iguala las más bajas y, si no alcanza, ceden
// primero las más altas. Un mes tranquilo sigue con filas iguales.
// Devuelve { pesos, carriles }: un peso fr y los carriles visibles por semana.
export function altosDeSemanasMes({ demanda, altoTotal, altoCabecera, altoCarril, altoMas, altoMinimo = 0 }) {
  if (!demanda.length) return { pesos: [], carriles: [] };
  const minimoBase = Number.isFinite(altoMinimo) ? altoMinimo : 0;
  const pide = demanda.map((d) => Math.max(minimoBase, altoCabecera + d * altoCarril));
  const piso = demanda.map((d, i) => Math.min(pide[i], Math.max(minimoBase, d > 0 ? altoCabecera + altoCarril : 0)));
  const suma = (lista) => lista.reduce((a, b) => a + b, 0);
  const alcanza = suma(pide) <= altoTotal;
  const conNivel = (nivel) => pide.map((alto, i) => (alcanza ? Math.max(alto, nivel) : Math.max(piso[i], Math.min(alto, nivel))));
  // El nivel que hace que las filas sumen justo el alto disponible.
  let bajo = 0;
  let alto = altoTotal;
  for (let paso = 0; paso < 40; paso += 1) {
    const medio = (bajo + alto) / 2;
    if (suma(conNivel(medio)) > altoTotal) alto = medio; else bajo = medio;
  }
  const altos = conNivel(bajo);
  const carriles = altos.map((altoFila, i) => (altoFila >= altoCabecera + demanda[i] * altoCarril - 0.5
    ? Math.max(1, demanda[i])
    : carrilesQueCaben({ altoFila, altoCabecera, altoCarril, altoMas, maximo: demanda[i] })));
  return { pesos: altos.map((valor) => Math.round(valor * 100) / 100), carriles };
}

// Cuántos renglones pide un nombre en ese ancho. `medir(texto)` da su ancho; una
// palabra más ancha que el renglón se parte.
export function renglonesDe(texto, ancho, medir, maximo = 3) {
  if (!(ancho > 0)) return 1;
  let renglones = 1;
  let usado = 0;
  for (const palabra of String(texto ?? '').split(/\s+/).filter(Boolean)) {
    const largo = medir(palabra);
    const con = usado ? usado + medir(' ') + largo : largo;
    if (con <= ancho) { usado = con; continue; }
    if (usado) renglones += 1;
    renglones += Math.max(0, Math.ceil(largo / ancho) - 1);
    usado = largo % ancho || Math.min(largo, ancho);
  }
  return Math.min(maximo, renglones);
}
