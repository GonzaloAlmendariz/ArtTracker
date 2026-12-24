// Cargar otra vez un Excel no deshace lo que se cambió en ArtTracker. Se comparan
// tres cosas: lo que traía el Excel anterior (`importSource.traia`), lo que trae el
// nuevo y lo que hay en la app. Se aplica solo lo que cambió en el Excel. Si
// cambió en los dos lados, o si no se sabe qué traía el anterior, se pregunta y
// queda elegido lo de ArtTracker.
import { rangoMicro } from './domain.js';
import { compararCronogramaImportado, normalizarTexto, parecidoDeNombres } from './schedule-import.js';

const lista = (v) => (Array.isArray(v) ? v : []);

// Lo que trae la fila, antes de lo que se corrija a mano en la revisión.
export const conLoLeido = (plan) => (!plan ? plan : {
  ...plan,
  activities: lista(plan.activities).map((a) => (a.nueva || a.leido ? a : { ...a, leido: { nombre: a.name, inicio: a.start, fin: a.end, fase: a.phase } })),
});
export const loQueTrae = (a) => ({
  nombre: a.leido?.nombre ?? a.name, inicio: a.leido?.inicio ?? a.start, fin: a.leido?.fin ?? a.end, fase: a.leido?.fase ?? a.phase,
  responsableId: a.responsibleId ?? null,
});

const CAMPOS = [
  { campo: 'nombre', de: (x) => x.nombre, igual: (a, b) => normalizarTexto(a.nombre) === normalizarTexto(b.nombre) },
  { campo: 'fechas', de: (x) => ({ inicio: x.inicio, fin: x.fin }), igual: (a, b) => a.inicio === b.inicio && a.fin === b.fin },
  { campo: 'responsable', de: (x) => x.responsableId, igual: (a, b) => (a.responsableId ?? null) === (b.responsableId ?? null) },
];

// La actividad del plan que podría ser esa fila con otro nombre: se parecen los
// nombres, o están en la misma fila y con las mismas fechas.
function parecida(fila, libres) {
  return libres.map((m) => {
    const nombre = parecidoDeNombres(m.nombre, fila.name);
    const antes = m.importSource?.traia ?? m;
    const mismaFila = m.importSource?.row != null && m.importSource.row === fila.row;
    const mismasFechas = antes.inicio === fila.start && antes.fin === fila.end;
    const cabe = nombre >= 0.5 || (nombre >= 0.25 && (mismaFila || mismasFechas)) || (mismaFila && mismasFechas);
    return { m, puntos: cabe ? nombre + (mismaFila ? 0.2 : 0) + (mismasFechas ? 0.2 : 0) : 0 };
  }).filter((x) => x.puntos).sort((a, b) => b.puntos - a.puntos)[0]?.m ?? null;
}

// `elecciones`: { '<clave>:<campo>': 'app' | 'excel', '<clave>:misma': 'si' | 'no' }.
// Devuelve el plan ya resuelto y qué se muestra de cada fila.
export function conciliarConElExcel(data, projectId, plan, elecciones = {}) {
  const activas = lista(plan?.activities).filter((a) => a.include !== false);
  const { items, unmatchedExistingIds } = compararCronogramaImportado(data, projectId, { ...plan, activities: activas });
  const macros = lista(data.macros).filter((m) => m.proyectoId === projectId);
  const micros = lista(data.micros).filter((m) => m.proyectoId === projectId).map((m) => ({ ...m, inicio: m.fecha, fin: rangoMicro(m).fin }));
  const deLaApp = new Map([...micros, ...macros].map((m) => [m.id, m]));
  const faseDe = (m) => {
    const etapaId = m.etapaId ?? macros.find((x) => x.id === m.macroId)?.etapaId;
    return lista(data.proyectos.find((p) => p.id === projectId)?.etapas).find((e) => e.id === etapaId)?.nombre ?? null;
  };
  // Lo creado a mano no viene de ningún Excel: no se propone como la misma.
  const libres = new Map(unmatchedExistingIds.map((id) => deLaApp.get(id)).filter((m) => m?.importSource).map((m) => [m.id, m]));

  const cambios = [];
  const resueltas = new Map();
  for (const item of items) {
    const { status: _s, existingId, changes: _c, ...fila } = item;
    let app = existingId ? deLaApp.get(existingId) : null;
    let misma = null;
    if (!app && !fila.nueva) {
      const otra = parecida(fila, [...libres.values()]);
      if (otra) {
        libres.delete(otra.id);
        const elegido = elecciones[`${fila.key}:misma`] ?? 'si';
        misma = { id: otra.id, nombre: otra.nombre, elegido };
        if (elegido === 'si') app = otra;
      }
    }
    if (!app) {
      resueltas.set(fila.key, { ...fila, existingId: null });
      if (!fila.nueva) cambios.push({ clave: fila.key, id: null, nombre: fila.name, inicio: fila.start, fin: fila.end, nueva: true, misma, campos: [] });
      continue;
    }
    const traia = app.importSource?.traia ?? null;
    const trae = loQueTrae(fila);
    const propuesta = { nombre: fila.name, inicio: fila.start, fin: fila.end, responsableId: fila.responsibleId ?? null };
    const campos = [];
    const queda = { nombre: app.nombre, inicio: app.inicio, fin: app.fin, responsableId: app.responsableId ?? null };
    for (const { campo, de, igual } of CAMPOS) {
      if (igual(propuesta, app)) continue;
      const aMano = fila.aMano?.includes(campo);
      // El Excel no dice quién, o esa persona no se reconoció: queda quien estaba,
      // salvo que se haya elegido dejarla sin asignar.
      if (campo === 'responsable' && !propuesta.responsableId && !aMano) continue;
      const cambioElExcel = !traia || !igual(trae, traia);
      if (!aMano && !cambioElExcel) { campos.push({ campo, app: de(app), excel: de(propuesta), elegido: 'app' }); continue; }
      const pregunta = !aMano && (!traia || !igual(app, traia)) && !(campo === 'nombre' && misma);
      const elegido = pregunta ? elecciones[`${fila.key}:${campo}`] ?? 'app' : 'excel';
      campos.push({ campo, app: de(app), excel: de(propuesta), elegido, ...(pregunta ? { pregunta: true } : {}) });
      if (elegido === 'excel') Object.assign(queda, campo === 'fechas' ? { inicio: propuesta.inicio, fin: propuesta.fin } : campo === 'nombre' ? { nombre: propuesta.nombre } : { responsableId: propuesta.responsableId });
    }
    const fase = faseDe(app);
    const cambioLaFase = fila.phaseManual || (traia?.fase && trae.fase !== traia.fase);
    resueltas.set(fila.key, {
      ...fila, existingId: app.id, traia: trae, name: queda.nombre, start: queda.inicio, end: queda.fin, responsibleId: queda.responsableId,
      phase: cambioLaFase || !fase ? fila.phase : fase,
    });
    if (campos.length || misma) cambios.push({ clave: fila.key, id: app.id, nombre: queda.nombre, inicio: queda.inicio, fin: queda.fin, nueva: false, misma, campos });
  }
  return {
    plan: { ...plan, activities: lista(plan?.activities).map((a) => resueltas.get(a.key) ?? a) },
    // Lo que cambió solo en ArtTracker se conserva sin preguntar.
    cambios: cambios.filter((c) => c.nueva || c.misma || c.campos.some((x) => x.pregunta || x.elegido === 'excel')),
    conservadas: cambios.filter((c) => !c.nueva && c.campos.some((x) => !x.pregunta && x.elegido === 'app')).map((c) => ({
      id: c.id, nombre: c.nombre, campos: c.campos.filter((x) => !x.pregunta && x.elegido === 'app').map((x) => x.campo),
    })),
  };
}
