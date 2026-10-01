// Entregables en el orden del plan: por fase y, dentro de cada fase, por la
// macro o micro de la que salen (la macro antes que sus micros, cada una en
// su fecha). Las micros de una serie («…, semana 1», «…, semana 2») van
// juntas bajo la serie, como en el cronograma. Lo que no cuelga de ninguna
// actividad va al final, aparte.
import { rangoMicro } from './domain.js';
import { nombreDeSerie, seriesDeMicros } from './serie-entregas.js';

const lista = (valor) => (Array.isArray(valor) ? valor : []);
const porFecha = (a, b) => String(a.fecha ?? '').localeCompare(String(b.fecha ?? ''))
  || String(a.nombre ?? '').localeCompare(String(b.nombre ?? ''), 'es');

export function entregablesPorPlan({ etapas, macros, micros, entregables }) {
  const macroPorId = new Map(lista(macros).map((macro) => [macro.id, macro]));
  const microPorId = new Map(lista(micros).map((micro) => [micro.id, micro]));
  const seriePorMicro = new Map(seriesDeMicros(lista(micros))
    .flatMap((serie) => serie.micros.map((micro) => [micro.id, serie])));
  const grupos = new Map();
  const sueltos = [];
  for (const entregable of lista(entregables)) {
    const micro = entregable.microId ? microPorId.get(entregable.microId) ?? null : null;
    const macro = micro
      ? macroPorId.get(micro.macroId) ?? null
      : entregable.macroId ? macroPorId.get(entregable.macroId) ?? null : null;
    if (!micro && !macro) {
      sueltos.push(entregable);
      continue;
    }
    const serie = micro ? seriePorMicro.get(micro.id) : null;
    const clave = serie ? `serie:${serie.clave}` : micro ? `micro:${micro.id}` : `macro:${macro.id}`;
    if (!grupos.has(clave)) {
      grupos.set(clave, serie
        ? { clave, tipo: 'serie', actividad: { nombre: nombreDeSerie(serie), fecha: serie.micros[0].fecha, dias: 1 }, macro, entregables: [] }
        : { clave, tipo: micro ? 'micro' : 'macro', actividad: micro ?? macro, macro, entregables: [] });
    }
    grupos.get(clave).entregables.push(entregable);
  }

  const ordenEtapa = new Map(lista(etapas).map((etapa, indice) => [etapa.id, indice]));
  const secciones = new Map();
  for (const grupo of grupos.values()) {
    grupo.entregables.sort(porFecha);
    const etapaId = ordenEtapa.has(grupo.macro?.etapaId) ? grupo.macro.etapaId : null;
    if (!secciones.has(etapaId)) {
      secciones.set(etapaId, {
        clave: etapaId ? `etapa:${etapaId}` : 'sin-fase',
        etapa: etapaId ? lista(etapas)[ordenEtapa.get(etapaId)] : null,
        sinActividad: false,
        grupos: [],
      });
    }
    secciones.get(etapaId).grupos.push(grupo);
  }
  // Dentro de la fase: cada macro en su fecha, y sus micros detrás de ella.
  const inicio = (grupo) => (grupo.tipo === 'macro' ? grupo.actividad.inicio : rangoMicro(grupo.actividad).inicio) ?? '';
  const llave = (grupo) => [grupo.macro?.inicio ?? '', grupo.macro?.id ?? '', grupo.tipo === 'macro' ? 0 : 1, inicio(grupo)];
  const comparar = (a, b) => {
    const [x, y] = [llave(a), llave(b)];
    for (let i = 0; i < x.length; i += 1) {
      if (x[i] < y[i]) return -1;
      if (x[i] > y[i]) return 1;
    }
    return 0;
  };
  const ordenadas = [...secciones.values()]
    .map((seccion) => ({ ...seccion, grupos: seccion.grupos.sort(comparar) }))
    .sort((a, b) => (a.etapa ? ordenEtapa.get(a.etapa.id) : Infinity) - (b.etapa ? ordenEtapa.get(b.etapa.id) : Infinity));
  if (sueltos.length) {
    ordenadas.push({
      clave: 'sin-actividad',
      etapa: null,
      sinActividad: true,
      grupos: [{ clave: 'sin-actividad', tipo: 'sin', actividad: null, macro: null, entregables: sueltos.sort(porFecha) }],
    });
  }
  return ordenadas;
}
