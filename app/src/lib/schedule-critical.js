import { addDays, diffDays, rangoMicro } from './domain.js';

const lista = (valor) => Array.isArray(valor) ? valor : [];
const fechaValida = (valor) => /^\d{4}-\d{2}-\d{2}$/.test(valor ?? '');

export const claveActividadCronograma = (kind, id) => `${kind}:${id}`;

const nodoActividad = (kind, actividad) => {
  const rango = kind === 'micro'
    ? rangoMicro(actividad)
    : { inicio: actividad?.inicio, fin: actividad?.fin };
  if (!actividad?.id || !fechaValida(rango.inicio) || !fechaValida(rango.fin) || rango.inicio > rango.fin) return null;
  return {
    key: claveActividadCronograma(kind, actividad.id),
    kind,
    id: actividad.id,
    estado: actividad.estado,
    inicio: rango.inicio,
    fin: rango.fin,
    duracion: Math.max(1, diffDays(rango.inicio, rango.fin) + 1),
    predecesoraClave: actividad.predecesoraClave ?? null,
  };
};

/**
 * Calcula holgura total de calendario mediante un pase inverso desde el
 * deadline contractual. Las precedencias son explícitas; las actividades sin
 * sucesora se consideran terminales. Una red cíclica se declara no calculable
 * en lugar de producir una falsa ruta crítica.
 */
export function analizarRutaCritica(proyecto, macros = [], micros = []) {
  const nodos = [
    ...lista(macros).map((actividad) => nodoActividad('macro', actividad)),
    ...lista(micros).map((actividad) => nodoActividad('micro', actividad)),
  ].filter(Boolean);
  const porClave = new Map(nodos.map((nodo) => [nodo.key, nodo]));
  const sucesores = new Map(nodos.map((nodo) => [nodo.key, []]));
  const indegree = new Map(nodos.map((nodo) => [nodo.key, 0]));
  const invalidas = new Set();
  let referenciasInvalidas = 0;
  let dependencias = 0;

  for (const nodo of nodos) {
    if (!nodo.predecesoraClave) continue;
    const predecesora = porClave.get(nodo.predecesoraClave);
    if (!predecesora || predecesora.key === nodo.key) {
      referenciasInvalidas += 1;
      invalidas.add(nodo.key);
      continue;
    }
    sucesores.get(predecesora.key).push(nodo.key);
    indegree.set(nodo.key, indegree.get(nodo.key) + 1);
    dependencias += 1;
  }

  const cola = nodos.filter((nodo) => indegree.get(nodo.key) === 0).map((nodo) => nodo.key);
  const orden = [];
  for (let indice = 0; indice < cola.length; indice += 1) {
    const key = cola[indice];
    orden.push(key);
    for (const sucesor of sucesores.get(key)) {
      const restante = indegree.get(sucesor) - 1;
      indegree.set(sucesor, restante);
      if (restante === 0) cola.push(sucesor);
    }
  }
  const noCalculables = new Set(nodos.map((nodo) => nodo.key).filter((key) => !orden.includes(key)));
  const deadline = fechaValida(proyecto?.deadline) ? proyecto.deadline : null;
  const resultados = new Map();

  if (deadline) {
    for (const key of [...orden].reverse()) {
      const nodo = porClave.get(key);
      const sucesoresCalculables = sucesores.get(key).filter((sucesor) => !noCalculables.has(sucesor));
      const finesPermitidos = sucesoresCalculables
        .map((sucesor) => resultados.get(sucesor)?.inicioTardio)
        .filter(Boolean)
        .map((inicioTardio) => addDays(inicioTardio, -1));
      const finTardio = finesPermitidos.length
        ? finesPermitidos.sort()[0]
        : deadline;
      const inicioTardio = addDays(finTardio, -(nodo.duracion - 1));
      const holgura = diffDays(nodo.inicio, inicioTardio);
      const predecesora = porClave.get(nodo.predecesoraClave);
      const conflicto = invalidas.has(key) || (!!predecesora && nodo.inicio <= predecesora.fin);
      resultados.set(key, {
        ...nodo,
        inicioTardio,
        finTardio,
        holgura,
        critica: nodo.estado !== 'hecha' && holgura <= 0,
        ajustada: nodo.estado !== 'hecha' && holgura > 0 && holgura <= 3,
        conflicto,
        sucesores: sucesores.get(key),
      });
    }
  }

  for (const key of noCalculables) {
    resultados.set(key, { ...porClave.get(key), holgura: null, critica: false, ajustada: false, conflicto: true, sucesores: sucesores.get(key) });
  }

  // Dependencia hacia atrás: la actividad empieza antes que la que debe
  // esperar, o termina antes que ella. Se calcula siempre, haya o no fecha final.
  const atras = new Map();
  for (const nodo of nodos) {
    const predecesora = porClave.get(nodo.predecesoraClave);
    if (!predecesora || predecesora.key === nodo.key) continue;
    if (nodo.inicio < predecesora.inicio || nodo.fin < predecesora.fin) atras.set(nodo.key, predecesora.key);
  }

  const items = [...resultados.values()];
  return {
    atras,
    nodos: porClave,
    items: resultados,
    criticas: items.filter((item) => item.critica).length,
    ajustadas: items.filter((item) => item.ajustada).length,
    conflictos: items.filter((item) => item.conflicto).length,
    dependencias,
    referenciasInvalidas,
    ciclos: noCalculables.size,
    calculable: !!deadline && noCalculables.size === 0 && referenciasInvalidas === 0,
  };
}
