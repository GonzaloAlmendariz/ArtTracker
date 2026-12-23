// Reimportar un cronograma (Excel) sobre un proyecto que ya lo tiene.
//
// El caso real: el cliente manda una versión nueva del cronograma y el plan de
// la app queda viejo. Reimportar no debe duplicar: cada fila se empareja con
// la macro que ya existe (por la firma de la importación anterior, por nombre
// o por nombre parecido; ver compararCronogramaImportado), se actualizan sus
// fechas y se conserva su estado, su historial y sus micros. Antes de aplicar
// se muestra la diferencia completa:
//   - nuevas: filas que no estaban;
//   - cambian: macros que ya existen y cambian de fechas, nombre o
//     responsable (con antes y después);
//   - desaparecidas: macros del proyecto que la nueva versión ya no trae.
//     Las que venían de una importación anterior se pueden cerrar como «ya no
//     aplica» (sin borrar); las creadas a mano se conservan siempre.
// Aplicar usa aplicarImportacionCronograma en modo «integrate» (con su
// deshacer: revertirImportacionCronograma).
import { bloqueoFinalizacionActividad, rangoMicro } from '../domain.js';
import { compararCronogramaImportado, padreDeMicro } from '../schedule-import.js';
import { conciliarConElExcel } from '../schedule-import-conciliar.js';
import { aplicarImportacionCronograma } from '../schedule-import-apply.js';
import { planResolucion } from './vencidos.js';

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const lista = (x) => (Array.isArray(x) ? x : []);

// Las mismas filas que aplicarImportacionCronograma acepta.
export const filasConfirmadas = (plan) => lista(plan?.activities).filter((a) => a.include !== false
  && a.name && a.phase && ISO.test(a.start ?? '') && ISO.test(a.end ?? '') && a.end >= a.start);

export function planReimportacion(datos, proyectoId, planLeido, { hoy, elecciones } = {}) {
  const proyecto = lista(datos.proyectos).find((p) => p.id === proyectoId);
  if (!proyecto) throw new TypeError('El proyecto de destino no existe.');
  const { plan, cambios, conservadas } = conciliarConElExcel(datos, proyectoId, { ...planLeido, activities: filasConfirmadas(planLeido) }, elecciones);
  const filas = plan.activities;
  const comparacion = compararCronogramaImportado(datos, proyectoId, { activities: filas });
  const macros = new Map(lista(datos.macros).filter((m) => m.proyectoId === proyectoId).map((m) => [m.id, m]));
  // Filas que entraron como micro (L5): se comparan con sus fechas de micro.
  const microsImportadas = new Map(lista(datos.micros)
    .filter((m) => m.proyectoId === proyectoId && m.importSource?.key)
    .map((m) => [m.id, { ...m, inicio: m.fecha, fin: rangoMicro(m).fin, etapaId: macros.get(m.macroId)?.etapaId ?? null }]));
  const tipoFila = (item) => (padreDeMicro(filas, item) ? 'micro' : 'macro');
  const fase = (id) => lista(proyecto.etapas).find((e) => e.id === id)?.nombre ?? null;

  const nuevas = [];
  const cambian = [];
  let iguales = 0;
  for (const item of comparacion.items) {
    if (item.status === 'new') {
      nuevas.push({ clave: item.key, nombre: item.name, fase: item.phase, inicio: item.start, fin: item.end });
      continue;
    }
    const m = macros.get(item.existingId) ?? microsImportadas.get(item.existingId);
    if (!m) continue;
    const antes = { nombre: m.nombre, inicio: m.inicio, fin: m.fin, responsableId: m.responsableId ?? null, tipo: microsImportadas.has(m.id) ? 'micro' : 'macro' };
    const despues = { nombre: item.name, inicio: item.start, fin: item.end, responsableId: item.responsibleId ?? null, tipo: tipoFila(item) };
    const campos = Object.keys(antes).filter((k) => antes[k] !== despues[k]);
    if (!campos.length) { iguales += 1; continue; }
    cambian.push({
      id: m.id,
      clave: item.key,
      fase: fase(m.etapaId),
      estado: m.estado,
      campos,
      antes,
      despues,
      // Una macro cerrada que cambia de fechas sigue cerrada: conviene mirarla.
      cerradaYCambia: m.estado === 'hecha' && (campos.includes('inicio') || campos.includes('fin')) ? true : undefined,
      diasCorrida: antes.fin !== despues.fin ? Math.round((Date.parse(despues.fin) - Date.parse(antes.fin)) / 86400000) : 0,
    });
  }
  const desaparecidas = comparacion.unmatchedExistingIds
    .map((id) => (macros.has(id) ? { m: macros.get(id), tipo: 'macro' } : { m: microsImportadas.get(id), tipo: 'micro' }))
    .filter(({ m }) => m)
    .map(({ m, tipo }) => ({
    id: m.id,
    tipo,
    nombre: m.nombre,
    fase: fase(m.etapaId),
    inicio: m.inicio,
    fin: m.fin,
    estado: m.estado,
    deImportacion: Boolean(m.importSource?.importId),
    vencida: m.estado !== 'hecha' && hoy ? m.fin < hoy : undefined,
    // Con entregables sin entregar no se cierra como «ya no aplica».
    entregablesPendientes: bloqueoFinalizacionActividad(datos, tipo, m.id).pendientes.length || undefined,
  })).sort((a, b) => a.inicio.localeCompare(b.inicio));

  const lineas = [
    ...nuevas.map((n) => `Nueva: "${n.nombre}" (${n.fase}), del ${n.inicio} al ${n.fin}`),
    ...cambian.map((c) => `Cambia "${c.antes.nombre}": ${c.campos.map((k) => `${k} ${c.antes[k] ?? '—'} → ${c.despues[k] ?? '—'}`).join('; ')}${c.cerradaYCambia ? ' (ya estaba hecha)' : ''}`),
    ...desaparecidas.map((x) => `Ya no está: "${x.nombre}"${x.estado === 'hecha' ? ' (hecha)' : !x.deImportacion ? ' (creada a mano: se conserva)' : x.entregablesPendientes ? ' (tiene entregables sin entregar: queda abierta)' : ''}`),
  ];
  // Lo distinto que se quedó como está en ArtTracker, para que la vista previa lo diga.
  const seConservan = [...new Set([
    ...conservadas.map((c) => c.nombre),
    ...cambios.filter((c) => c.campos.some((x) => x.pregunta && x.elegido === 'app')).map((c) => c.nombre),
  ])];
  lineas.push(...seConservan.map((nombre) => `Se conserva lo cambiado en ArtTracker: "${nombre}"`));
  return {
    proyectoId,
    archivo: plan?.fileName ?? null,
    filas: filas.length,
    nuevas,
    cambian,
    iguales,
    desaparecidas,
    totales: { nuevas: nuevas.length, cambian: cambian.length, iguales, desaparecidas: desaparecidas.length },
    lineas,
  };
}

// desaparecidas: 'conservar' (por omisión) o 'no_aplica': cierra como «ya no
// aplica» las abiertas que venían de una importación anterior. Las que tienen
// entregables sin entregar quedan abiertas (nunca se da por entregado lo que
// no se entregó) y se devuelven en `sinCerrar`.
export function aplicarReimportacion(datos, {
  proyectoId, plan, elecciones, desaparecidas = 'conservar', hoy, ahora = new Date().toISOString(), ...opciones
}) {
  const previo = planReimportacion(datos, proyectoId, plan, { hoy, elecciones });
  const resuelto = conciliarConElExcel(datos, proyectoId, { ...plan, activities: filasConfirmadas(plan) }, elecciones).plan;
  let siguiente = aplicarImportacionCronograma(datos, { ...opciones, projectId: proyectoId, plan: resuelto, mode: 'integrate', appliedAt: ahora });
  const cerradas = [];
  const sinCerrar = [];
  if (desaparecidas === 'no_aplica') {
    const motivo = `Ya no está en el cronograma${plan?.fileName ? ` "${plan.fileName}"` : ''}`.slice(0, 200);
    for (const x of previo.desaparecidas.filter((d) => d.deImportacion && d.estado !== 'hecha')) {
      const r = planResolucion(siguiente, { items: [{ tipo: x.tipo, id: x.id, accion: 'no_aplica', motivo }] }, { hoy, ahora });
      if (r.problemas.length) { sinCerrar.push({ id: x.id, nombre: x.nombre, motivo: r.problemas[0] }); continue; }
      siguiente = r.producir(siguiente);
      cerradas.push(x.id);
    }
  }
  return { datos: siguiente, plan: previo, cerradas, sinCerrar };
}
