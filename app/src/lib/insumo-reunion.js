// La reunión semanal hace tres cosas (dueño, 23 dic): ver en resumen lo que pasó
// en la semana, ver lo que viene e ir anotando los acuerdos. Aquí se arman las
// tres por proyecto, y qué le toca a cada persona hasta la siguiente, con lo que
// ya está en el plan y en las notas; no se guarda nada aparte.
import { textoPlano } from './bitacora-format.js';
import { compromisosDeEntrada } from './compromisos.js';
import { addDays, entregableCerrado, ETAPA_ESTUDIO_LABEL, internoTerminado, rangoMicro, responsablesDeActividad, responsablesDeEntregable } from './domain.js';
import { acuerdosAbiertos } from './acuerdos-abiertos.js';
import { quienesPorNombre } from './encargos-de-nota.js';
import { actividadAbierta, loQueEsperoDeOtros, textoEspera } from './esperas.js';
import { calendarioDe } from './notas-plan/desde-datos.js';
import { aIso, conDia, crearCalendario, deIso, enDias } from './notas-plan/dias.js';
import { cambiosDesdeReunion, decisionesDeNota, planEntonces, reunionEnCurso, sinMotivoRepetido } from './notas-plan/reunion.js';
import { SALUD_SEMANAL } from './estado-semanal.js';
import { horaDicha } from './notas-plan/horas.js';
import { momentoLima, RESPUESTA_SEMANA_LABEL, respuestasParaReunion, semanasConAviso, textoSemanasSeguidas } from './pregunta-semanal.js';
import { saludDeProyectos } from './resumen-operativo.js';
import { equipoDeLaReunion, temasDeNotas } from './reunion-estatus.js';
import { proximaReunionDe } from './dia-de-reunion.js';
import { sesionesDeEstatus } from './reuniones.js';
import { cicloDe } from './revision.js';
import { agruparMovimientosSeguidos } from './historial-actividad.js';
import { claveActividadCronograma } from './schedule-critical.js';
import { diaDelRegistro } from './momento-dia.js';

const lista = (v) => (Array.isArray(v) ? v : []);
const SEMANA = 7;

// La reunión que toca: la de hoy si hoy es el día, o la próxima. El día sale de
// la serie del calendario y, si no hay, de Ajustes (lib/dia-de-reunion.js).
export const reunionQueToca = (data, hoy) => proximaReunionDe(data, hoy);

// ── Lo que se entrega ────────────────────────────────────────────────────────
// Los entregables abiertos por fecha. Un proyecto sin entregables cuenta sus
// macros: es lo que tiene fecha.
function entregasDe(data, proyecto, { antes, dif, abiertas }) {
  const corridaDe = (clave, fecha) => {
    const x = antes.get(clave);
    return x && fecha && aIso(x.ahora.b) === fecha && x.b !== x.ahora.b ? dif(x.b, x.ahora.b) : 0;
  };
  const macros = lista(data.macros).filter((m) => m.proyectoId === proyecto.id && m.fin);
  const micros = lista(data.micros).filter((m) => m.proyectoId === proyecto.id);
  const macroDe = (e) => macros.find((m) => m.id === (e.macroId ?? micros.find((x) => x.id === e.microId)?.macroId)) ?? null;
  // Lo que viene después de una actividad sin fecha de cierre puede moverse.
  const dependeDe = (macro, fecha) => abiertas.find((a) => a.id !== macro?.id && fecha > (a.fin ?? '') && macro && macro.inicio >= a.inicio)?.nombre ?? null;
  const entregables = lista(proyecto.entregables).filter((e) => !entregableCerrado(e) && e.fecha && !e.porDefinir);
  const filas = entregables.map((e) => {
    const { fase } = cicloDe(e);
    const macro = macroDe(e);
    return {
      id: e.id, nombre: e.nombre, fecha: e.fecha, quienes: responsablesDeEntregable(e), alCliente: e.clase === 'cliente',
      fase: { listo: 'En revisión', revision: 'En revisión', comentarios: 'En subsanación', visto_bueno: 'Con visto bueno' }[fase] ?? null,
      corrida: corridaDe(e.microId ? claveActividadCronograma('micro', e.microId) : claveActividadCronograma('macro', e.macroId), e.fecha),
      dependeDe: dependeDe(macro, e.fecha),
    };
  });
  const cierres = filas.length ? [] : macros.filter((m) => m.estado !== 'hecha' && !m.horaInicio && !abiertas.some((a) => a.id === m.id)).map((m) => ({
    id: m.id, nombre: m.nombre, fecha: m.fin, quienes: responsablesDeActividad(m), alCliente: false, fase: null,
    corrida: corridaDe(claveActividadCronograma('macro', m.id), m.fin), dependeDe: dependeDe(m, m.fin),
  }));
  return [...filas, ...cierres]
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.nombre.localeCompare(b.nombre, 'es'));
}

// ── Lo que pasó ──────────────────────────────────────────────────────────────
// Lo que no ocurrió en su día: entregas y actividades con la fecha vencida. Lo
// que ya está en revisión se dice con su fase, no como atrasado.
function pendientesDe(entregas, actividades, hoy) {
  const entregasPasadas = entregas.filter((e) => e.fecha < hoy);
  return [
    ...entregasPasadas.map((e) => ({ que: 'vencida', id: e.id, nombre: e.nombre, fecha: e.fecha, fase: e.fase, quienes: e.quienes })),
    ...actividades.filter((a) => a.fecha < hoy).map((a) => ({ que: 'vencida', id: a.id, nombre: a.nombre, fecha: a.fecha, fase: null, quienes: a.quienes })),
  ];
}

// Lo que se acordó en la reunión anterior: sus decisiones y lo que alguien quedó
// en hacer. Lo que ya es una actividad del plan se cuenta ahí.
const suyasDe = (sesion, proyectoId) => lista(sesion?.notas).filter((n) => n.proyectoId === proyectoId);
const encargosDe = (nota) => compromisosDeEntrada(nota).filter((c) => !c.arrastrado)
  .map((c) => ({ que: 'encargo', texto: c.titulo, quienes: c.responsableIds, fecha: c.fecha, hecho: c.completada }));
const sinRepetir = (acuerdos) => acuerdos.filter((a, i) => !a.texto || acuerdos.findIndex((b) => (b.texto ?? b.nombre) === a.texto) === i);
const acuerdosDe = (data, sesion, proyectoId) => sinRepetir(suyasDe(sesion, proyectoId).flatMap((n) => [
  ...decisionesDeNota(n).map((texto) => ({ que: 'decision', texto })),
  ...encargosDe(n),
  ...lista(n.plan).filter((c) => c.que === 'pendiente' && c.nombre && !c.id && c.respuesta !== 'descartado')
    .map((c) => ({ que: 'encargo', texto: c.nombre, quienes: quienesPorNombre(data, c.de), fecha: c.a ?? null, hecho: c.respuesta === 'terminado' || n.seguimientoEstado === 'resuelto' })),
]));

// ── Los acuerdos ─────────────────────────────────────────────────────────────
// Lo que se corrige en la misma reunión se dice una vez, con el último dato: la
// primera fecha de un encargo nunca llegó a valer.
function conLoUltimo(cambios) {
  const salida = [];
  for (const c of cambios) {
    const previo = c.id && ['fecha', 'inicio', 'pendiente'].includes(c.que)
      ? salida.findIndex((x) => x.id === c.id && x.kind === c.kind && (x.que === c.que || (x.que === 'pendiente' && c.que === 'fecha'))) : -1;
    if (previo < 0) { salida.push(c); continue; }
    const { hora: _h, ...antes } = salida[previo];
    salida[previo] = { ...antes, a: c.a, ...(c.hora ? { hora: c.hora } : {}) };
  }
  return salida.filter((c) => !(['fecha', 'inicio'].includes(c.que) && c.de === c.a && !c.hora));
}

// Un encargo que pasó al plan se cuenta como está ahora: quién lo tiene, para
// cuándo y si ya se hizo (R2, 25 dic).
function encargoDeHoy(data, c) {
  const micro = c.id ? lista(data?.micros).find((m) => m.id === c.id) : null;
  return {
    ...c, quienes: micro ? responsablesDeActividad(micro) : quienesPorNombre(data, c.de),
    ...(micro ? { nombre: micro.nombre, a: rangoMicro(micro).fin } : {}), ...(micro?.estado === 'hecha' || c.respuesta === 'terminado' ? { hecho: true } : {}),
  };
}

// Lo anotado en una reunión: lo decidido, los encargos y lo que cambió en el
// plan. De una nota que no dice nada de eso queda su texto.
export function acuerdosDeSesion(data, sesion, proyectoId) {
  const suyas = suyasDe(sesion, proyectoId).flatMap((n) => {
    const delPlan = lista(n.plan).filter((c) => c.que !== 'nombrada' && c.que !== 'decision' && !c.arrastre).map((c) => (c.que === 'pendiente' ? encargoDeHoy(data, c) : c));
    const dichos = [...decisionesDeNota(n).map((texto) => ({ que: 'decision', texto })), ...delPlan, ...encargosDe(n)];
    return dichos.length ? sinRepetir(dichos) : [{ que: 'nota', texto: textoPlano(n.texto, { unaLinea: true }) }];
  });
  return conLoUltimo(suyas);
}

// Cuántos acuerdos dejó una reunión y cuántos encargos siguen abiertos.
export function cifrasDeSesion(data, sesion) {
  const acuerdos = lista(sesion?.proyectoIds).flatMap((id) => acuerdosDeSesion(data, sesion, id)).filter((c) => c.que !== 'nota');
  const existe = (c) => lista(data[c.kind === 'macro' ? 'macros' : 'micros']).some((x) => x.id === c.id);
  const abierto = (c) => (c.que === 'encargo' ? !c.hecho : c.que === 'pendiente' ? !c.hecho && !c.respuesta && (!c.id || existe(c)) : false);
  return { acuerdos: acuerdos.length, abiertos: acuerdos.filter(abierto).length };
}

// ── Lo que hay que conversar ─────────────────────────────────────────────────
// Los temas anotados y lo que sigue sin resolverse. Lo atrasado no va aquí: ya
// se ve en la fecha de su entrega.
function porConversar(data, proyecto, { temas, acuerdos, abiertas, esperas, cambios, repetidas, respuestas, salud, fecha }) {
  const puntos = temas.map((t) => ({ id: t.id, que: 'tema', texto: t.texto, entradaId: t.entradaId, linea: t.linea }));
  puntos.push(...acuerdos);
  for (const a of abiertas) puntos.push({ id: `abierta:${a.id}`, que: 'abierta', texto: a.nombre, detalle: textoEspera(a.espera), fecha: a.fin ?? null });
  // Lo que ya cambió de fecha varias veces (R13): con lo que sigue abierto, en su
  // misma línea.
  for (const r of repetidas) {
    const suya = puntos.find((p) => p.id === `abierta:${r.id}`);
    if (suya) suya.detalle = [r.detalle, suya.detalle].filter(Boolean).join('. ');
    else puntos.push({ id: `cambios:${r.kind}:${r.id}`, que: 'cambios', texto: r.nombre, detalle: r.detalle });
  }
  for (const e of esperas) {
    if (e.hasta && e.hasta > fecha) continue;
    puntos.push({ id: e.id, que: 'espera', texto: e.que ?? e.destraba, detalle: e.de ? `Lo envía ${e.de}` : null, fecha: e.hasta, tarde: e.vencida });
  }
  // De cada actividad vale lo último que se dijo; `cambios` va por fecha.
  const enPie = new Map();
  for (const c of cambios) {
    const clave = `${c.kind}:${c.id}`;
    if (c.que === 'sin_riesgo') for (const que of ['riesgo', 'quizas']) enPie.delete(`${que}:${clave}`);
    else if (['riesgo', 'quizas'].includes(c.que)) enPie.set(`${c.que}:${clave}`, c);
  }
  const terminada = (c) => lista(data[c.kind === 'macro' ? 'macros' : 'micros']).some((x) => x.id === c.id && x.estado === 'hecha');
  for (const c of enPie.values()) {
    if (terminada(c)) continue;
    puntos.push({ id: `${c.que}:${c.kind}:${c.id}`, que: c.que, texto: c.nombre, detalle: c.frase ?? null, fecha: c.que === 'quizas' ? c.a ?? null : null });
  }
  for (const r of respuestas) {
    if (r.estado === 'bien') continue;
    const estado = RESPUESTA_SEMANA_LABEL[r.estado];
    // El plan dice que va bien y quien lo hace, que no (S2): van los dos juntos.
    const segunPlan = salud?.tono === 'bien' ? salud.texto : null;
    puntos.push({ id: `respuesta:${r.id}`, que: 'respuesta', texto: r.nota || estado, quien: r.personaId, ...(r.nota ? { estado } : {}), ...(segunPlan ? { segunPlan } : {}), detalle: textoSemanasSeguidas(semanasConAviso(data, r)) });
  }
  return puntos;
}

// Desde el tercer cambio de fecha se conversa: "Cambió de fecha 3 veces, 12 días
// en total" (R13). Cuentan los de un día hábil o más; los ajustes seguidos del
// mismo día son uno. Solo lo que se movió desde la reunión anterior: lo que ya se
// conversó no vuelve solo.
const VARIAS_VECES = 3;
function fechasRepetidas(data, proyecto, { desde, dif }) {
  const contar = (kind, x, pasos) => {
    const deVerdad = pasos.filter((c) => c?.de && c.a && Math.abs(dif(deIso(c.de), deIso(c.a))) >= 1);
    if (deVerdad.length < VARIAS_VECES || !(diaDelRegistro(deVerdad.at(-1).cuando) > desde)) return [];
    const total = dif(deIso(deVerdad[0].de), deIso(deVerdad.at(-1).a));
    return [{ kind, id: x.id, nombre: x.nombre, detalle: `Cambió de fecha ${deVerdad.length} veces${total ? `, ${enDias(total)} ${total > 0 ? '' : 'antes '}en total` : ''}` }];
  };
  const delHistorial = (kind, x, campo) => contar(kind, x, agruparMovimientosSeguidos(x.historial).flatMap((h) => h.cambios.filter((c) => c.campo === campo).map((c) => ({ ...c, cuando: h.cuando }))));
  const suyas = (coleccion) => lista(data[coleccion]).filter((x) => x.proyectoId === proyecto.id && x.estado !== 'hecha');
  const macros = suyas('macros').flatMap((m) => delHistorial('macro', m, 'fin'));
  const conMacro = new Set(macros.map((m) => m.id));
  return [
    ...macros,
    // Un paso que se corrió con su macro ya está dicho en ella.
    ...suyas('micros').filter((m) => !conMacro.has(m.macroId)).flatMap((m) => delHistorial('micro', m, 'fecha')),
    ...lista(proyecto.entregables).filter((e) => !entregableCerrado(e) && !e.macroId && !e.microId)
      .flatMap((e) => contar('entregable', e, lista(e.cambiosFecha).map((c) => ({ ...c, cuando: c.fecha })))),
  ];
}

// Lo que pasó en el plan sin que lo dijera una nota: entregas cerradas, las que
// se movieron y no tienen actividad, la etapa e insumos recibidos.
function sinNota(proyecto, desde, cambios, dif) {
  const dichos = new Set(cambios.map((c) => c.nombre));
  const salida = [];
  for (const e of lista(proyecto.entregables)) {
    const cuando = lista(e.transiciones).filter((t) => t.a === 'entregado').at(-1)?.fecha;
    if (e.estado === 'entregado' && cuando && diaDelRegistro(cuando) >= desde && !dichos.has(e.nombre)) salida.push({ que: 'entregado', nombre: e.nombre });
    const visto = internoTerminado(e) ? lista(e.transiciones).filter((t) => t.a === 'aprobado').at(-1)?.fecha : null;
    if (visto && diaDelRegistro(visto) >= desde && !dichos.has(e.nombre)) salida.push({ que: 'hecha', nombre: e.nombre });
    const movida = e.macroId || e.microId ? [] : lista(e.cambiosFecha).filter((c) => c?.de && c.a && diaDelRegistro(c.fecha) >= desde);
    if (movida.length && movida[0].de !== e.fecha && !entregableCerrado(e)) {
      const motivo = movida.at(-1).motivo;
      salida.push({ que: 'fecha', nombre: e.nombre, de: movida[0].de, a: e.fecha, corrida: dif(deIso(movida[0].de), deIso(e.fecha)), deEntrega: true, ...(typeof motivo === 'string' && motivo ? { motivo } : {}) });
    }
  }
  const etapa = lista(proyecto.historialEtapasEstudio).findLast((m) => (diaDelRegistro(m.fecha) || '') >= desde && ETAPA_ESTUDIO_LABEL[m.hacia]);
  if (etapa && etapa.hacia === proyecto.etapaEstudio) salida.push({ que: 'etapa', texto: ETAPA_ESTUDIO_LABEL[etapa.hacia] });
  for (const i of lista(proyecto.insumos)) if (i.estado === 'recibido' && i.llegoEn >= desde && !dichos.has(i.nombre)) salida.push({ que: 'llego', nombre: i.nombre });
  return salida;
}

// ── Lo que le toca a cada persona ────────────────────────────────────────────
// Lo abierto del plan que cae hasta la siguiente reunión, o que ya venció: las
// micros y las macros sin micros. `delEntregable`: es el día de una entrega, que
// ya se cuenta con su nombre.
function actividadesAbiertas(data, { proyectos, hoy, fecha, hasta }) {
  const enJuego = new Map(proyectos.map((p) => [p.id, p]));
  const conMicros = new Set(lista(data.micros).map((m) => m.macroId));
  return [
    ...lista(data.micros).map((m) => ({ kind: 'micro', x: m, macroId: m.macroId, fin: rangoMicro(m).fin })),
    ...lista(data.macros).filter((m) => !conMicros.has(m.id)).map((m) => ({ kind: 'macro', x: m, macroId: m.id, fin: m.fin })),
  ].filter(({ x, fin }) => enJuego.has(x.proyectoId) && x.estado !== 'hecha' && fin && (fin < hoy || fin >= fecha) && fin <= hasta && !(x.espera && !x.espera.llegoEn))
    .map((f) => {
      const proyecto = enJuego.get(f.x.proyectoId);
      const suyas = lista(proyecto.entregables).filter((e) => !entregableCerrado(e) && e.fecha);
      const delEntregable = suyas.some((e) => (f.kind === 'micro' ? e.microId === f.x.id : e.macroId === f.x.id && e.fecha === f.fin));
      return { ...f, proyecto, suyas, delEntregable, id: claveActividadCronograma(f.kind, f.x.id), nombre: f.x.nombre, fecha: f.fin, quienes: responsablesDeActividad(f.x) };
    })
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
}

// Lo de cada quien y la entrega para la que sirve: "Borrador, lun 4 ene, para la
// entrega del vie 8 ene".
function tareasDelEquipo(data, { actividades, integrantes, hoy }) {
  const entregaDe = ({ macroId, fin, suyas, delEntregable }) => {
    if (delEntregable) return null;
    const micros = new Set(lista(data.micros).filter((m) => m.macroId === macroId).map((m) => m.id));
    return suyas.filter((e) => (e.macroId === macroId || micros.has(e.microId)) && e.fecha >= fin).sort((a, b) => a.fecha.localeCompare(b.fecha))[0] ?? null;
  };
  // Uno mismo va al final: en la reunión se coordina lo de los demás.
  const yo = data.ajustes?.miResponsableId;
  const personas = [...(integrantes ?? lista(data.responsables).filter((r) => r.estado !== 'retirado'))].sort((a, b) => (a.id === yo) - (b.id === yo));
  return personas.map((persona) => ({
    persona,
    tareas: actividades.filter((a) => a.quienes.includes(persona.id)).map((a) => {
      const entrega = entregaDe(a);
      return { id: a.id, nombre: a.nombre, fecha: a.fecha, tarde: a.fecha < hoy, proyecto: a.proyecto, para: entrega ? { nombre: entrega.nombre, fecha: entrega.fecha } : null };
    }),
  })).filter((p) => p.tareas.length);
}

// ── Lo que se repite, una vez ────────────────────────────────────────────────
// "Reporte de avance, semana 1", 2, 3 y 4, las cuatro un día antes: una línea,
// "Reporte de avance, semanas 1 a 4". Solo se junta lo que se llama igual salvo
// el número del final y se movió los mismos días.
// Y lo que se movió junto, en un mismo guardado: "3 actividades".
const CON_NUMERO = /^(.*\S)(\s+)(\d{1,3})$/;
const PARA_JUNTAR = 3;
// Se cuenta la cosa, no lo que la acompaña: "Reportes de campo", y en "Reporte de
// avance, semana" lo que se numera es la semana.
const enPlural = (nombre) => {
  const desde = nombre.lastIndexOf(',') + 1;
  const [palabra] = nombre.slice(desde).split(/\s(?:de|del|para|con)\s/);
  const hasta = desde + palabra.length;
  const plural = palabra.replace(/ión$/i, 'ion').replace(/([aeiouáéó])$|([lrdn])$/i, (letra, vocal) => (vocal ? `${letra}s` : `${letra}es`));
  return nombre.slice(0, desde) + plural + nombre.slice(hasta);
};
function losNumeros(numeros) {
  const n = [...numeros].sort((a, b) => a - b);
  if (n.length > 2 && n.every((x, i) => !i || x === n[i - 1] + 1)) return `${n[0]} a ${n.at(-1)}`;
  return `${n.slice(0, -1).join(', ')} y ${n.at(-1)}`;
}
export function juntarRepetidos(cambios) {
  return juntarCadenas(juntarNumeradas(cambios));
}
function juntarCadenas(cambios) {
  const claveDe = (c) => (c.que === 'fecha' && c.corrida && c.guardado && !c.motivo && !c.deEntrega ? `${c.guardado}|${c.corrida}` : null);
  const grupos = new Map();
  for (const c of cambios) { const k = claveDe(c); if (k) grupos.set(k, [...(grupos.get(k) ?? []), c]); }
  return cambios.flatMap((c) => {
    const suyos = grupos.get(claveDe(c));
    if (!suyos || suyos.length < PARA_JUNTAR) return [c];
    return suyos[0] === c ? [{ que: 'juntas', nombre: `${suyos.length} actividades`, corrida: c.corrida, items: suyos }] : [];
  });
}
function juntarNumeradas(cambios) {
  const claveDe = (c) => {
    const m = c.que === 'fecha' && c.corrida && !c.motivo ? String(c.nombre ?? '').match(CON_NUMERO) : null;
    return m ? `${m[1].toLocaleLowerCase('es')}|${c.corrida}` : null;
  };
  const grupos = new Map();
  for (const c of cambios) { const k = claveDe(c); if (k) grupos.set(k, [...(grupos.get(k) ?? []), c]); }
  return cambios.flatMap((c) => {
    const suyos = grupos.get(claveDe(c));
    if (!suyos || suyos.length < 2) return [c];
    if (suyos[0] !== c) return [];
    const numeros = new Set(suyos.map((x) => Number(x.nombre.match(CON_NUMERO)[3])));
    if (numeros.size !== suyos.length) return suyos;
    return [{ que: 'juntas', nombre: `${enPlural(c.nombre.match(CON_NUMERO)[1])} ${losNumeros(numeros)}`, corrida: c.corrida, items: suyos.toSorted((a, b) => a.nombre.localeCompare(b.nombre, 'es', { numeric: true })) }];
  });
}

// ── En qué orden se conversan ────────────────────────────────────────────────
// Primero lo atrasado o por conversar, luego lo que se entrega hasta la
// siguiente reunión y al final lo demás. `sinPendientes`: no hay nada que contar.
const lugarDe = (fila, hasta) => {
  if (fila.puntos.length || fila.paso.some((c) => c.que === 'vencida' && !c.fase)) return 0;
  return fila.viene.some((e) => e.fecha <= hasta) || fila.paso.some((c) => c.que === 'vencida') ? 1 : 2;
};
export const sinPendientes = (fila) => fila.lugar === 2 && !fila.paso.length && !fila.acuerdos.length && !fila.conNota && !fila.sePasa && fila.salud?.tono !== 'riesgo';

// `fecha`: la de la reunión si ya se está llevando, aunque no sea su día.
export function insumoDeReunion(data, { hoy, fecha: suya = null }) {
  const toca = reunionQueToca(data, hoy);
  const fecha = suya ?? toca.fecha;
  const { hora } = toca;
  const sesiones = sesionesDeEstatus(data);
  const deHoy = sesiones.find((s) => s.fecha === (suya ?? hoy)) ?? null;
  const ultima = sesiones.find((s) => s !== deHoy && s.fecha < fecha) ?? null;
  // Sin reunión anterior se cuenta la última semana.
  const base = ultima ?? { id: null, fecha: addDays(fecha, -SEMANA) < hoy ? addDays(fecha, -SEMANA) : addDays(hoy, -SEMANA), notas: [] };
  const hasta = addDays(fecha, SEMANA);
  const { dif } = crearCalendario(calendarioDe(data));
  const { enMarcha } = reunionEnCurso(data, { hoy });
  const temas = temasDeNotas(data, fecha);
  const esperas = loQueEsperoDeOtros(data, hoy);
  const acuerdos = acuerdosAbiertos(data, { hoy, fecha, sin: deHoy });
  const pregunta = respuestasParaReunion(data, { fecha, hora: hora ?? '23:59' }, { dia: hoy, hora: momentoLima().hora });
  // Sin ninguna respuesta, quién falta se dice una vez y no en cada proyecto.
  const delEquipo = pregunta?.salio ? [...pregunta.porProyecto.values()] : [];
  const respondieron = delEquipo.some((p) => p.respuestas.length);
  const saludes = saludDeProyectos(data, hoy);
  const equipo = equipoDeLaReunion(data);
  const proyectos = enMarcha.map((id) => data.proyectos.find((p) => p.id === id));
  const actividades = actividadesAbiertas(data, { proyectos, hoy, fecha, hasta });
  const filas = proyectos.map((proyecto) => {
    const { id } = proyecto;
    const antes = planEntonces(data, id, base);
    const plan = cambiosDesdeReunion(data, id, base, { aIso, dif });
    const abiertas = [
      ...lista(data.macros),
      ...lista(data.micros).map((m) => ({ ...m, ...rangoMicro(m) })),
    ].filter((x) => x.proyectoId === id && actividadAbierta(x));
    const previo = deHoy ? cambiosDesdeReunion(data, id, base, { aIso, dif, sin: deHoy }) : plan;
    // Mover una actividad que es una entrega importa más que mover otra.
    const conEntrega = new Set(lista(proyecto.entregables).map((e) => e.microId ?? e.macroId).filter(Boolean));
    const cambios = [...previo.cambios.map((c) => (c.que === 'fecha' && conEntrega.has(c.id) ? { ...c, deEntrega: true } : c)), ...sinNota(proyecto, base.fecha, previo.cambios, dif)];
    const del = (...que) => cambios.filter((c) => que.includes(c.que));
    const suyo = respondieron ? pregunta.porProyecto.get(id) : null;
    const salud = saludes.get(id);
    const entregas = entregasDe(data, proyecto, { antes, dif, abiertas });
    const enEntregas = new Set(entregas.map((e) => e.id));
    const suyas = actividades.filter((a) => a.x.proyectoId === id && !a.delEntregable && !enEntregas.has(a.x.id));
    const vencidas = pendientesDe(entregas, suyas, hoy);
    const final = proyecto.deadline ? deIso(proyecto.deadline) : null;
    const suSalud = salud ? { ...(SALUD_SEMANAL[salud.nivel] ?? SALUD_SEMANAL.vigilado), principal: salud.principal } : null;
    const susAcuerdos = acuerdos.get(id) ?? [];
    const porResponder = new Set(susAcuerdos.flatMap((a) => [a.texto, a.nombre]));
    return {
      id, proyecto,
      salud: suSalud,
      equipo: suyo ? { respuestas: suyo.respuestas.map(({ personaId, estado }) => ({ personaId, estado })), faltan: suyo.faltanIds } : null,
      conNota: Boolean(deHoy?.proyectoIds.includes(id)),
      termina: plan.fin, corrida: plan.corrida, final,
      sePasa: plan.fin != null && final != null && plan.fin > final ? dif(final, plan.fin) : 0,
      paso: sinMotivoRepetido([
        // Por importancia: las entregas, lo atrasado, lo terminado y lo demás.
        ...del('entregado'),
        ...vencidas,
        ...del('fecha').filter((c) => c.deEntrega),
        ...del('hecha', 'llego'),
        ...del('etapa'),
        ...del('fecha', 'inicio').filter((c) => !c.deEntrega),
        // Lo que sigue abierto se responde en "Por conversar".
        ...acuerdosDe(data, ultima, id).filter((c) => c.que !== 'encargo' || c.hecho || !porResponder.has(c.texto)),
        ...del('decision'),
      ]),
      viene: entregas.filter((e) => e.fecha >= hoy),
      actividades: suyas.filter((a) => a.fecha >= hoy).map(({ id: clave, nombre, fecha: dia, quienes }) => ({ id: clave, nombre, fecha: dia, quienes })),
      acuerdos: acuerdosDeSesion(data, deHoy, id),
      puntos: porConversar(data, proyecto, {
        temas: temas.get(id) ?? [], acuerdos: susAcuerdos, salud: suSalud, repetidas: fechasRepetidas(data, proyecto, { desde: base.fecha, dif }), abiertas, esperas: esperas.filter((e) => e.proyectoId === id), cambios: plan.cambios, fecha,
        respuestas: pregunta?.salio ? pregunta.porProyecto.get(id)?.respuestas ?? [] : [],
      }),
    };
  });
  for (const fila of filas) fila.lugar = lugarDe(fila, hasta);
  filas.sort((a, b) => a.lugar - b.lugar || sinPendientes(a) - sinPendientes(b));
  return {
    fecha, hora, toca: suya ? null : toca, deHoy, ultima, desde: base.fecha, hasta,
    preside: equipo?.preside ?? null,
    // Cuántas personas no han respondido cómo va su parte.
    sinResponder: new Set(delEquipo.flatMap((p) => p.faltanIds)).size,
    proyectos: filas,
    equipo: tareasDelEquipo(data, { actividades, integrantes: equipo?.integrantes ?? null, hoy }),
  };
}

// Cómo se llama lo que pasó: la reunión es cada semana; si la última fue hace
// más, o hace muy poco, se dice desde cuándo.
export function tituloDePaso({ fecha, desde }) {
  const dias = deIso(fecha) - deIso(desde);
  return dias >= 5 && dias <= 10 ? 'Semana pasada' : `Desde el ${conDia(deIso(desde))}`;
}

// Lo que viene de un proyecto hasta la siguiente reunión: entregas y
// actividades juntas, por fecha. Si no se entrega nada en esos días, se agrega
// la próxima entrega.
export function vieneHasta(fila, hasta) {
  const entregas = fila.viene.filter((e) => e.fecha <= hasta);
  const proxima = entregas.length ? [] : fila.viene.slice(0, 1);
  return [...entregas, ...fila.actividades, ...proxima].sort((a, b) => a.fecha.localeCompare(b.fecha));
}

// ── Para llevarlo fuera de la app ────────────────────────────────────────────
const dia = (iso) => conDia(deIso(iso));
const conCorrida = (k) => (k ? ` (${enDias(k)} ${k > 0 ? 'después' : 'antes'})` : '');

// Cómo se dice cada cambio en una línea.
const encargoEnTexto = (c, persona) => {
  const quienes = lista(c.quienes).map((id) => persona(id)?.nombre).filter(Boolean).join(' y ');
  const cuando = c.fecha ?? (c.que === 'pendiente' ? c.a : null);
  return `${quienes ? `${quienes}: ` : ''}${c.texto ?? c.nombre}${c.hecho ? ' (terminado)' : cuando ? `, para el ${dia(cuando)}` : ''}`;
};
export function cambioEnTexto(c, { persona = () => null } = {}) {
  switch (c.que) {
    case 'fecha': return `${c.nombre}: del ${dia(c.de)} al ${dia(c.a)}${c.motivo ? `. ${c.motivo}` : ''}`;
    case 'juntas': return `${c.nombre}: ${enDias(c.corrida)} ${c.corrida > 0 ? 'después' : 'antes'}`;
    case 'inicio': return `${c.nombre}: empieza el ${dia(c.a)}`;
    case 'hecha': return `${c.nombre}: terminado`;
    case 'entregado': return `${c.nombre}: entregado`;
    case 'llego': return `${c.nombre}: recibido`;
    case 'vencida': return `${c.nombre}: ${c.fase ? c.fase.toLocaleLowerCase('es') : 'pendiente'}, era para el ${dia(c.fecha)}`;
    case 'decision': return `Acuerdo: ${c.texto}`;
    case 'etapa': return `Etapa: ${c.texto}`;
    case 'encargo': case 'pendiente': return encargoEnTexto(c, persona);
    case 'responsable': return `${c.nombre}: a cargo de ${c.a}`;
    case 'en_espera': return `${c.nombre}: en espera${c.a ? ` de ${c.a}` : ''}${c.de ? `, de ${c.de}` : ''}`;
    case 'riesgo': return `${c.nombre}: problema`;
    case 'sin_riesgo': return `${c.nombre}: resuelto`;
    case 'empezo': return `${c.nombre}: en marcha`;
    case 'abierta': return `${c.nombre}${c.a ? `: sigue hasta ${c.a}` : ''}`;
    case 'quizas': return `${c.nombre}${c.a ? `: puede pasar al ${dia(c.a)}` : ''}`;
    case 'sin_cambios': return `${c.nombre ?? 'Todo'}: sin cambios`;
    case 'visto_bueno': return `${c.nombre}: visto bueno${c.de ? ' del cliente' : ''}`;
    case 'cita': return `${c.nombre}: ${dia(c.a)}${c.hora ? `, ${horaDicha(c.hora)}` : ''}`;
    case 'tema': return `Para la siguiente reunión: ${c.nombre}`;
    case 'espera': return `En espera de ${c.nombre}${c.de ? `, de ${c.de}` : ''}${c.a ? `, para el ${dia(c.a)}` : ''}`;
    default: return c.nombre ?? c.texto ?? '';
  }
}

export function puntoEnTexto(p, { persona = () => null } = {}) {
  const quien = [p.quien, ...lista(p.quienes)].map((id) => id && persona(id)?.nombre).filter(Boolean).join(' y ');
  const cuando = p.fecha ? `${{ acuerdo: p.tarde ? 'era para el' : 'para el', abierta: 'previsto para el', espera: p.tarde ? 'debía llegar el' : 'llega el', quizas: 'puede pasar al' }[p.que] ?? 'para el'} ${dia(p.fecha)}` : '';
  const dicho = [p.segunPlan && `${p.segunPlan.toLocaleLowerCase('es')}, según el plan`, p.estado?.toLocaleLowerCase('es'), p.que === 'respuesta' ? p.detalle?.toLocaleLowerCase('es') : p.detalle, cuando].filter(Boolean).join(', ');
  return `${quien ? `${quien}: ` : ''}${p.texto}${dicho ? ` (${dicho})` : ''}`;
}

export function insumoEnTexto(insumo, { persona } = {}) {
  const lineas = [`Reunión del ${dia(insumo.fecha)}`];
  const grupo = (titulo, items) => { if (items.length) lineas.push(titulo, ...items.map((t) => `• ${t}`)); };
  for (const p of insumo.proyectos) {
    lineas.push('', p.proyecto.nombre.toLocaleUpperCase('es'));
    if (p.salud) lineas.push(`Estado: ${p.salud.texto}`);
    if (p.termina != null) lineas.push(`Termina el ${conDia(p.termina)}${conCorrida(p.corrida)}${p.sePasa ? `, ${enDias(p.sePasa)} después de la fecha final` : ''}`);
    grupo(tituloDePaso(insumo), juntarRepetidos(p.paso).map((c) => cambioEnTexto(c, { persona })));
    grupo('Lo que viene', p.viene.map((e) => `${dia(e.fecha)}: ${e.nombre}${conCorrida(e.corrida)}${e.fase ? `, ${e.fase.toLocaleLowerCase('es')}` : ''}${e.dependeDe ? `, depende de ${e.dependeDe}` : ''}`));
    grupo('Por conversar', p.puntos.map((x) => puntoEnTexto(x, { persona })));
    grupo('Acuerdos', p.acuerdos.map((c) => cambioEnTexto(c, { persona })));
  }
  if (insumo.equipo.length) {
    lineas.push('', `EQUIPO, HASTA EL ${dia(insumo.hasta).toLocaleUpperCase('es')}`);
    for (const { persona: quien, tareas } of insumo.equipo) {
      grupo(quien.nombre, tareas.map((t) => `${dia(t.fecha)}: ${t.nombre}, ${t.proyecto.nombre}${t.para ? ` (se entrega el ${dia(t.para.fecha)})` : ''}`));
    }
  }
  return `${lineas.join('\n').trim()}\n`;
}
