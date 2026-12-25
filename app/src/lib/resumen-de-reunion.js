// Lo que se lleva cada persona de una reunión (R31, 25 dic): sus encargos, las
// fechas suyas que cambiaron y lo que quedó sin día, que se completa ahí mismo.
import { responsablesDeActividad } from './domain.js';
import { acuerdosDeSesion } from './insumo-reunion.js';
import { conDia, deIso } from './notas-plan/dias.js';
import { pendientesSinDia } from './plan-de-nota.js';

const lista = (v) => (Array.isArray(v) ? v : []);
const COLECCION = { macro: 'macros', micro: 'micros' };

// Las fechas movidas en la reunión, también las que se corrieron con otra. De lo
// que se movió dos veces vale de dónde salió y dónde quedó.
function fechasDe(data, notas) {
  const movidas = new Map();
  for (const c of notas.flatMap((n) => lista(n.plan))) {
    if (!['fecha', 'inicio'].includes(c.que) || !COLECCION[c.kind] || !c.a) continue;
    const clave = `${c.que}:${c.kind}:${c.id}`;
    movidas.set(clave, { id: clave, que: c.que, kind: c.kind, ref: c.id, nombre: c.nombre, de: movidas.get(clave)?.de ?? c.de, a: c.a });
  }
  return [...movidas.values()].filter((c) => c.de !== c.a).flatMap((c) => {
    const actividad = lista(data[COLECCION[c.kind]]).find((x) => x.id === c.ref);
    return actividad ? [{ ...c, quienes: responsablesDeActividad(actividad) }] : [];
  });
}

function encargosDe(data, sesion, proyectoId) {
  const notas = sesion.notas.filter((n) => n.proyectoId === proyectoId);
  return acuerdosDeSesion(data, sesion, proyectoId).filter((c) => ['pendiente', 'encargo'].includes(c.que) && !c.hecho && c.respuesta !== 'descartado').map((c, i) => {
    const texto = c.nombre ?? c.texto;
    const fecha = (c.que === 'pendiente' ? c.a : c.fecha) ?? null;
    const micro = c.id ? lista(data.micros).find((m) => m.id === c.id) : null;
    const nota = !fecha && notas.find((n) => pendientesSinDia(n).some((x) => x.nombre === texto));
    return {
      id: `${proyectoId}:${c.id ?? i}`, texto, fecha, quienes: lista(c.quienes),
      en: lista(data.macros).find((m) => m.id === micro?.macroId)?.nombre ?? null,
      // Con esto se le pone fecha o se cierra desde aquí.
      punto: nota ? { clase: 'encargo', entradaId: nota.id, nombre: texto, texto, quienes: lista(c.quienes), fecha: null } : null,
    };
  });
}

// [{ persona, encargos, fechas }], en el orden del equipo. `persona`: null, lo que
// quedó sin responsable.
export function resumenPorPersona(data, sesion) {
  if (!sesion) return [];
  const proyectos = new Map(lista(data.proyectos).map((p) => [p.id, p]));
  const de = (hacer) => lista(sesion.proyectoIds).filter((id) => proyectos.has(id)).flatMap((id) => hacer(id).map((x) => ({ ...x, proyecto: proyectos.get(id) })));
  const encargos = de((id) => encargosDe(data, sesion, id));
  const fechas = de((id) => fechasDe(data, sesion.notas.filter((n) => n.proyectoId === id)));
  const suyo = (id) => (x) => x.quienes.includes(id);
  const porFecha = (a, b) => (a.fecha ?? '9999').localeCompare(b.fecha ?? '9999');
  return [
    ...lista(data.responsables).map((persona) => ({ persona, encargos: encargos.filter(suyo(persona.id)).sort(porFecha), fechas: fechas.filter(suyo(persona.id)) })),
    { persona: null, encargos: encargos.filter((x) => !x.quienes.length).sort(porFecha), fechas: [] },
  ].filter((p) => p.encargos.length || p.fechas.length);
}

export function resumenEnTexto({ encargos, fechas }, sesion) {
  const dia = (iso) => conDia(deIso(iso));
  const deProyecto = (x) => `(${x.proyecto.nombre})`;
  return [
    `Reunión del ${dia(sesion.fecha)}`,
    ...(encargos.length ? ['', 'Encargos', ...encargos.map((x) => `- ${x.texto}${x.fecha ? `, para el ${dia(x.fecha)}` : ', sin fecha'} ${deProyecto(x)}`)] : []),
    ...(fechas.length ? ['', 'Fechas cambiadas', ...fechas.map((x) => `- ${x.nombre}: ${x.que === 'inicio' ? 'empieza' : 'termina'} el ${dia(x.a)}, antes el ${dia(x.de)} ${deProyecto(x)}`)] : []),
  ].join('\n');
}
