import { esBorrador } from './evento-borrador.js';

const esCierre = (evento) =>
  ['entregable', 'deadline'].includes(evento?.sourceKind) || Boolean(evento?.esEntregable);

const solapaPeriodo = (evento, inicio, fin) =>
  Boolean(evento?.fechaInicio && evento?.fechaFin && evento.fechaFin >= inicio && evento.fechaInicio <= fin);

const idsEnConflicto = (conflictos = []) => new Set(
  conflictos.flatMap((conflicto) => conflicto?.occurrenceIds ?? []).filter(Boolean)
);

export function prioridadEventoCalendario(evento, conflictoIds = new Set()) {
  if (conflictoIds.has(evento?.id) || (evento?.sourceKind === 'evento' && evento?.horaInicio)) return 0;
  if (esCierre(evento)) return 1;
  if (evento?.sourceKind === 'evento') return 2;
  // Un compromiso es acción con dueño y fecha: pesa como agenda, no como
  // contexto. Al fondo se lo comerían los carriles del mes justo cuando más
  // importa verlo.
  if (evento?.sourceKind === 'compromiso') return 2;
  if (evento?.sourceKind === 'micro') return 3;
  if (evento?.sourceKind === 'macro') return 4;
  if (evento?.sourceKind === 'etapa') return 5;
  return 6;
}

export function ordenarEventosCalendario(eventos = [], conflictos = []) {
  const conflictoIds = idsEnConflicto(conflictos);
  return [...eventos].sort((a, b) =>
    String(a?.fechaInicio ?? '').localeCompare(String(b?.fechaInicio ?? ''))
    || prioridadEventoCalendario(a, conflictoIds) - prioridadEventoCalendario(b, conflictoIds)
    || String(a?.horaInicio ?? '').localeCompare(String(b?.horaInicio ?? ''))
    || String(a?.titulo ?? '').localeCompare(String(b?.titulo ?? ''), 'es')
    || String(a?.id ?? '').localeCompare(String(b?.id ?? ''))
  );
}

// La prioridad decide qué se ve; en su día, lo que se ve va por hora. Solo
// intercambian lugar las reuniones de un mismo día que miden lo mismo.
function enOrdenDeHora(segmentos) {
  const porDia = new Map();
  for (const segmento of segmentos) {
    if (!segmento.evento?.horaInicio || segmento.dias !== 1) continue;
    const clave = `${segmento.columnaInicio}:${segmento.alto}`;
    porDia.set(clave, [...(porDia.get(clave) ?? []), segmento]);
  }
  for (const grupo of porDia.values()) {
    const carriles = grupo.map((segmento) => segmento.carril).sort((a, b) => a - b);
    [...grupo]
      .sort((a, b) => a.evento.horaInicio.localeCompare(b.evento.horaInicio) || a.carril - b.carril)
      .forEach((segmento, i) => { segmento.carril = carriles[i]; });
  }
}

// El tramo más largo de una barra que cabe en los carriles a la vista, contando
// días hábiles; a igual largo, el de más días y luego el que empieza antes. Un
// solo día de una barra más larga no se muestra: no se lee ni el nombre.
function tramoVisible(segmento, maxSemana, libre) {
  const habiles = (desde, hasta) => Math.max(0, Math.min(hasta, 5) - desde + 1);
  const propios = habiles(segmento.columnaInicio, segmento.columnaFin);
  const soloFinDeSemana = propios === 0;
  const minimo = Math.min(2, propios) || 1;
  let mejor = null;
  for (let carril = 0; carril < maxSemana; carril += 1) {
    for (let desde = segmento.columnaInicio; desde <= segmento.columnaFin; desde += 1) {
      let hasta = desde - 1;
      while (hasta < segmento.columnaFin && libre(carril, hasta + 1, hasta + 1)) hasta += 1;
      if (hasta < desde) continue;
      const dias = hasta - desde + 1;
      const valor = soloFinDeSemana ? dias : habiles(desde, hasta);
      if (valor < minimo) continue;
      const ventaja = mejor ? (valor - mejor.valor || dias - mejor.dias || mejor.desde - desde) : 1;
      if (ventaja > 0) mejor = { carril, desde, hasta, valor, dias };
    }
  }
  return mejor;
}

/**
 * Reasigna los carriles geométricos ya calculados para que el contenido más
 * accionable ocupe primero la superficie visible, sin alterar sus fechas ni
 * convertir rangos en ocurrencias diarias. `altoDe(segmento)`: cuántos carriles
 * ocupa (un evento de un día puede llevar dos renglones); los de varios días, uno.
 * `barrasAbajo`: lo de cada día arriba y lo de varios días debajo, en un mismo
 * bloque donde cada barra conserva su lugar al cruzar de semana (dueño, 25 dic
 * 2026). Si la semana no alcanza, las barras suben a los huecos que dejan los días.
 */
export function priorizarLayoutCalendario(layout, dias = [], conflictos = [], { maxCarriles = 3, altoDe = () => 1, barrasAbajo = false } = {}) {
  if (!layout?.segmentos?.length || !Array.isArray(dias) || dias.length === 0) {
    return { segmentos: [], ocultos: [], carriles: 0 };
  }
  const conflictoIds = idsEnConflicto(conflictos);
  // maxCarriles puede ser un número o una función (semana) → número: en el
  // mes cada semana puede medir distinto y caber más o menos carriles.
  const maxDe = typeof maxCarriles === 'function' ? maxCarriles : () => maxCarriles;
  const porSemana = new Map();
  for (const segmento of layout.segmentos) {
    if (!porSemana.has(segmento.semana)) porSemana.set(segmento.semana, []);
    porSemana.get(segmento.semana).push(segmento);
  }

  const carrilAnterior = new Map();
  // Lo que se vio la semana anterior y sigue en esta conserva su lugar arriba
  // (dueño, 20 dic: una barra que cruza de semana «se parte y pareciera que
  // fueran 2 eventos»). Sin esto, las micros de la semana nueva le ganaban el
  // carril y la continuación se iba al «+N más».
  const vistoAntes = new Set();
  const ocultosPorDia = new Map();
  const segmentos = [];
  let totalCarriles = 0;

  for (const semana of [...porSemana.keys()].sort((a, b) => a - b)) {
    // Ocupación real por carril y columna (D12): al ordenar por prioridad, un
    // evento del lunes puede llegar después de uno del jueves; mirar solo el
    // último fin del carril lo mandaba a un carril oculto aunque el lunes del
    // carril 0 estuviera libre, y la celda quedaba con «+1 más» y sin nada.
    const ocupado = [];
    const libre = (carril, desde, hasta, alto = 1) => {
      for (let fila = carril; fila < carril + alto; fila += 1) {
        for (let columna = desde; columna <= hasta; columna += 1) if (ocupado[fila]?.[columna]) return false;
      }
      return true;
    };
    const sigue = (segmento) => (segmento.continuaAntes && vistoAntes.has(segmento.evento.id) ? 1 : 0);
    const esBarra = (segmento) => barrasAbajo && segmento.evento.fechaInicio !== segmento.evento.fechaFin;
    const candidatos = porSemana.get(semana).sort((a, b) =>
      // El que se está escribiendo se ve siempre.
      Number(esBorrador(b.evento)) - Number(esBorrador(a.evento))
      || Number(esBarra(a)) - Number(esBarra(b))
      || sigue(b) - sigue(a)
      || prioridadEventoCalendario(a.evento, conflictoIds) - prioridadEventoCalendario(b.evento, conflictoIds)
      || Number(b.continuaAntes) - Number(a.continuaAntes)
      || a.columnaInicio - b.columnaInicio
      || b.dias - a.dias
      || String(a.evento?.horaInicio ?? '').localeCompare(String(b.evento?.horaInicio ?? ''))
      || String(a.evento?.titulo ?? '').localeCompare(String(b.evento?.titulo ?? ''), 'es')
    );

    const maxSemana = maxDe(semana);
    // Dónde empieza el bloque de barras: debajo de lo de cada día, si caben todas.
    let base = 0;
    let baseLista = !barrasAbajo;
    const baseDeBarras = () => {
      const debajo = ocupado.length;
      const prueba = [];
      for (const barra of candidatos.filter(esBarra)) {
        const { columnaInicio, columnaFin } = barra;
        let fila = prueba.findIndex((fin) => fin < columnaInicio);
        if (fila < 0) fila = prueba.length;
        prueba[fila] = columnaFin;
      }
      return debajo + prueba.length <= maxSemana ? debajo : 0;
    };
    for (const segmento of candidatos) {
      const alto = altoDe(segmento);
      if (!baseLista && esBarra(segmento)) { base = baseDeBarras(); baseLista = true; }
      const piso = esBarra(segmento) ? base : 0;
      const anterior = carrilAnterior.get(segmento.evento.id);
      const preferido = Number.isInteger(anterior) ? anterior + piso : null;
      let carril = Number.isInteger(preferido) && libre(preferido, segmento.columnaInicio, segmento.columnaFin, alto) ? preferido : -1;
      for (let intento = piso; carril < 0; intento += 1) {
        if (libre(intento, segmento.columnaInicio, segmento.columnaFin, alto)) carril = intento;
      }
      for (let fila = carril; fila < carril + alto; fila += 1) {
        ocupado[fila] ??= [];
        for (let columna = segmento.columnaInicio; columna <= segmento.columnaFin; columna += 1) ocupado[fila][columna] = true;
      }

      if (segmento.continuaDespues) carrilAnterior.set(segmento.evento.id, carril - piso);
      else carrilAnterior.delete(segmento.evento.id);

      const cabe = carril + alto <= maxSemana;
      if (segmento.continuaDespues && cabe) vistoAntes.add(segmento.evento.id);
      else vistoAntes.delete(segmento.evento.id);

      // Una barra de varios días que no cabe entera se muestra en su tramo más
      // largo de días hábiles, con ‹ y › donde sigue (antes quedaba oculta y los
      // días decían «+3 más» sobre una celda vacía). Un pedazo de un día, o solo en
      // sábado y domingo, no se muestra: eran barras de dos letras.
      const tramo = carril >= maxSemana && segmento.columnaFin > segmento.columnaInicio
        ? tramoVisible(segmento, maxSemana, libre) : null;
      if (tramo) {
        ocupado[tramo.carril] ??= [];
        for (let columna = tramo.desde; columna <= tramo.hasta; columna += 1) ocupado[tramo.carril][columna] = true;
      }

      if (cabe) segmentos.push({ ...segmento, carril, alto });
      // De dos renglones solo entra uno: se ve en uno.
      else if (alto > 1 && carril < maxSemana) segmentos.push({ ...segmento, carril, alto: 1 });
      else if (tramo) {
        const { desde, hasta } = tramo;
        segmentos.push({
          ...segmento, carril: tramo.carril, alto: 1, columnaInicio: desde, columnaFin: hasta, dias: hasta - desde + 1,
          inicio: dias[semana * 7 + desde - 1] ?? segmento.inicio, fin: dias[semana * 7 + hasta - 1] ?? segmento.fin,
          continuaAntes: segmento.continuaAntes || desde > segmento.columnaInicio,
          continuaDespues: segmento.continuaDespues || hasta < segmento.columnaFin,
          recortado: true,
        });
        for (let columna = segmento.columnaInicio; columna <= segmento.columnaFin; columna += 1) {
          if (columna >= desde && columna <= hasta) continue;
          const fecha = dias[semana * 7 + columna - 1];
          if (fecha) ocultosPorDia.set(fecha, (ocultosPorDia.get(fecha) ?? 0) + 1);
        }
      } else {
        for (let columna = segmento.columnaInicio; columna <= segmento.columnaFin; columna += 1) {
          const fecha = dias[semana * 7 + columna - 1];
          if (fecha) ocultosPorDia.set(fecha, (ocultosPorDia.get(fecha) ?? 0) + 1);
        }
      }
    }
    enOrdenDeHora(segmentos.filter((segmento) => segmento.semana === semana));
    totalCarriles = Math.max(totalCarriles, Math.min(ocupado.length, maxSemana));
  }

  return {
    segmentos,
    carriles: totalCarriles,
    ocultos: dias.map((fecha, indice) => ({
      fecha,
      semana: Math.floor(indice / 7),
      columna: (indice % 7) + 1,
      cantidad: ocultosPorDia.get(fecha) ?? 0,
    })).filter((item) => item.cantidad > 0),
  };
}

/**
 * Resume exactamente el periodo que una vista declara y exporta.
 * `eventos` representa la agenda ya filtrada; el total conserva ese alcance
 * global para poder distinguirlo de los compromisos que solapan el periodo.
 */
export function resumirPeriodoCalendario(eventos = [], inicio, fin, conflictos = []) {
  const agendaFiltrada = Array.isArray(eventos) ? eventos : [];
  const visibles = ordenarEventosCalendario(
    agendaFiltrada.filter((evento) => solapaPeriodo(evento, inicio, fin)),
    conflictos
  );
  const visiblesIds = new Set(visibles.map((evento) => evento.id));
  const cruces = conflictos.filter((conflicto) =>
    conflicto?.fecha >= inicio
    && conflicto?.fecha <= fin
    && (conflicto.occurrenceIds ?? []).some((id) => visiblesIds.has(id))
  ).length;

  return {
    eventos: visibles,
    compromisos: visibles.length,
    totalFiltrado: agendaFiltrada.length,
    cierres: visibles.filter(esCierre).length,
    personas: new Set(visibles.flatMap((evento) => evento.responsableIds ?? []).filter(Boolean)).size,
    cruces,
  };
}
